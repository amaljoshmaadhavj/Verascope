import asyncio
import os
import time
from collections import deque
from google import genai
from google.genai import errors as genai_errors


GEMINI_FLASH_MODEL = os.getenv("GEMINI_FLASH_MODEL", "gemini-3.1-flash-lite-preview").strip()

# Per-key rate limits (from ratelimits.txt)
# Gemini 3.1 Flash Lite: 15 RPM, 500 RPD
# Gemini 2.5 Flash: 5 RPM, 20 RPD
RPM_LIMIT = int(os.getenv("GEMINI_RPM_LIMIT", "15"))
RPD_LIMIT = int(os.getenv("GEMINI_RPD_LIMIT", "500"))


class GeminiConfigError(RuntimeError):
    pass


class _KeyState:
    __slots__ = ("key", "client", "rpm_window", "rpd_date", "rpd_count", "disabled")

    def __init__(self, api_key: str):
        self.key = api_key
        self.client = genai.Client(api_key=api_key)
        self.rpm_window: deque[float] = deque()
        self.rpd_date: str = self._today()
        self.rpd_count: int = 0
        self.disabled: bool = False  # set True on 400/403

    @staticmethod
    def _today() -> str:
        return time.strftime("%Y-%m-%d", time.gmtime())

    def _clean_rpm(self, now: float) -> None:
        cutoff = now - 60
        while self.rpm_window and self.rpm_window[0] < cutoff:
            self.rpm_window.popleft()

    def _reset_rpd_if_needed(self, now: float) -> None:
        today = self._today()
        if today != self.rpd_date:
            self.rpd_date = today
            self.rpd_count = 0

    def is_available(self, now: float | None = None) -> bool:
        if self.disabled:
            return False
        if now is None:
            now = time.time()
        self._reset_rpd_if_needed(now)
        self._clean_rpm(now)
        return len(self.rpm_window) < RPM_LIMIT and self.rpd_count < RPD_LIMIT

    def record(self, now: float | None = None) -> None:
        if now is None:
            now = time.time()
        self._reset_rpd_if_needed(now)
        self.rpm_window.append(now)
        self.rpd_count += 1


class GeminiKeyRotator:
    """Rotates across N API keys, skipping any that are rate-limited or disabled."""

    def __init__(self) -> None:
        keys = self._load_keys()
        if not keys:
            raise GeminiConfigError(
                "No Gemini API keys found. Set GEMINI_API_KEY1..GEMINI_API_KEY5 in .env"
            )
        self._states = [_KeyState(k) for k in keys]
        self._index = 0
        self._lock = asyncio.Lock()

    @staticmethod
    def _load_keys() -> list[str]:
        keys: list[str] = []
        for i in range(1, 6):
            val = os.getenv(f"GEMINI_API_KEY{i}", "").strip()
            if val:
                keys.append(val)
        if not keys:
            single = os.getenv("GEMINI_API_KEY", "").strip()
            if single:
                keys.append(single)
        return keys

    async def get_client(self) -> genai.Client:
        async with self._lock:
            now = time.time()
            n = len(self._states)
            for _ in range(n):
                state = self._states[self._index]
                self._index = (self._index + 1) % n
                if state.is_available(now):
                    state.record(now)
                    return state.client
            # All exhausted — use the one with the most RPM headroom
            best = min(self._states, key=lambda s: len(s.rpm_window))
            best.record(now)
            return best.client

    def disable_key(self, client: genai.Client) -> None:
        """Mark a key as disabled (invalid/perm-denied) so it's never reused."""
        for state in self._states:
            if state.client is client:
                state.disabled = True
                print(f"[gemini] disabled key ...{state.key[-6:]} (invalid/perm-denied)")
                break


_rotator: GeminiKeyRotator | None = None


def _get_rotator() -> GeminiKeyRotator:
    global _rotator
    if _rotator is None:
        _rotator = GeminiKeyRotator()
    return _rotator


async def generate_with_fallback(contents, config=None):
    """Call Gemini with automatic key rotation and retry on invalid keys."""
    rotator = _get_rotator()
    n_keys = len(rotator._states)
    last_error = None

    for attempt in range(n_keys):
        client = await rotator.get_client()
        try:
            return await client.aio.models.generate_content(
                model=GEMINI_FLASH_MODEL,
                contents=contents,
                config=config,
            )
        except genai_errors.ServerError as e:
            # 503/500 — transient, try next key
            last_error = e
            print(f"[gemini] server error attempt {attempt+1}/{n_keys}: {e}")
            continue
        except genai_errors.ClientError as e:
            status = getattr(e, "status_code", None)
            if status in (400, 403):
                rotator.disable_key(client)
                last_error = e
                print(f"[gemini] key attempt {attempt+1}/{n_keys} disabled: {e}")
                continue
            raise
    raise last_error
