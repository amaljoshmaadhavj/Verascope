import asyncio
import base64
import io
import os
import time
from collections import deque
from dataclasses import dataclass

import httpx
from dotenv import load_dotenv
from google import genai
from google.genai import errors as genai_errors
from PIL import Image


GEMINI_FLASH_MODEL = os.getenv("GEMINI_FLASH_MODEL", "gemini-3.1-flash-lite-preview").strip()
OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"
DEFAULT_OPENROUTER_MODEL = "openrouter/free"
DEFAULT_OPENROUTER_FALLBACKS = (
    "google/gemma-4-26b-a4b-it:free,"
    "google/gemma-4-31b-it:free,"
    "particle-ai/particle-1:free"
)
OPENROUTER_MAX_IMAGE_DIM = int(os.getenv("OPENROUTER_MAX_IMAGE_DIM", "512"))
OPENROUTER_TIMEOUT_SECONDS = float(os.getenv("OPENROUTER_TIMEOUT_SECONDS", "25.0"))

# Per-key rate limits
RPM_LIMIT = int(os.getenv("GEMINI_RPM_LIMIT", "15"))
RPD_LIMIT = int(os.getenv("GEMINI_RPD_LIMIT", "500"))


class GeminiConfigError(RuntimeError):
    pass


@dataclass
class _TextResponse:
    """Minimal response wrapper exposing `.text` to match google-genai."""

    text: str


def _is_real_key(val: str) -> bool:
    v = val.strip()
    return bool(v) and not v.startswith("your_") and not v.startswith("<")


class _KeyState:
    __slots__ = ("key", "client", "rpm_window", "rpd_date", "rpd_count", "disabled")

    def __init__(self, api_key: str, create_genai_client: bool = True):
        self.key = api_key
        self.client = genai.Client(api_key=api_key) if create_genai_client else None
        self.rpm_window: deque[float] = deque()
        self.rpd_date: str = self._today()
        self.rpd_count: int = 0
        self.disabled: bool = False  # set True on 400/401/403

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


class _BaseKeyRotator:
    """Rotates across N API keys, skipping any that are rate-limited or disabled."""

    def __init__(self, keys: list[str], create_genai_client: bool) -> None:
        self._states = [_KeyState(k, create_genai_client=create_genai_client) for k in keys]
        self._index = 0
        self._lock = asyncio.Lock()

    async def next_state(self) -> _KeyState:
        async with self._lock:
            now = time.time()
            n = len(self._states)
            for _ in range(n):
                state = self._states[self._index]
                self._index = (self._index + 1) % n
                if state.is_available(now):
                    state.record(now)
                    return state
            active = [s for s in self._states if not s.disabled] or self._states
            best = min(active, key=lambda s: len(s.rpm_window))
            best.record(now)
            return best

    def disable_state(self, state: _KeyState, label: str) -> None:
        state.disabled = True
        print(f"[{label}] disabled key ...{state.key[-6:]} (invalid/perm-denied)")


def _load_openrouter_keys() -> list[str]:
    keys: list[str] = []
    for i in range(1, 5):
        val = os.getenv(f"OPENROUTER_API_KEY{i}", "")
        if _is_real_key(val):
            keys.append(val.strip())
    if not keys:
        single = os.getenv("OPENROUTER_API_KEY", "")
        if _is_real_key(single):
            keys.append(single.strip())
    return keys


def _load_gemini_keys() -> list[str]:
    keys: list[str] = []
    for i in range(1, 6):
        val = os.getenv(f"GEMINI_API_KEY{i}", "")
        if _is_real_key(val) and val.strip().startswith("AIza"):
            keys.append(val.strip())
    if not keys:
        single = os.getenv("GEMINI_API_KEY", "")
        if _is_real_key(single) and single.strip().startswith("AIza"):
            keys.append(single.strip())
    return keys


def _get_openrouter_models() -> list[str]:
    primary = os.getenv("OPENROUTER_MODEL", DEFAULT_OPENROUTER_MODEL).strip() or DEFAULT_OPENROUTER_MODEL
    fallbacks_raw = os.getenv("OPENROUTER_FALLBACK_MODELS", DEFAULT_OPENROUTER_FALLBACKS)
    models = [primary]
    for m in fallbacks_raw.split(","):
        m = m.strip()
        if m and m not in models:
            models.append(m)
    return models


_openrouter_rotator: _BaseKeyRotator | None = None
_gemini_rotator: _BaseKeyRotator | None = None


def _get_rotators() -> tuple[_BaseKeyRotator | None, _BaseKeyRotator | None]:
    global _openrouter_rotator, _gemini_rotator
    load_dotenv()
    if _openrouter_rotator is None:
        or_keys = _load_openrouter_keys()
        if or_keys:
            _openrouter_rotator = _BaseKeyRotator(or_keys, create_genai_client=False)
    if _gemini_rotator is None:
        g_keys = _load_gemini_keys()
        if g_keys:
            _gemini_rotator = _BaseKeyRotator(g_keys, create_genai_client=True)
    if _openrouter_rotator is None and _gemini_rotator is None:
        raise GeminiConfigError(
            "No Vision API keys found. Set OPENROUTER_API_KEY1..OPENROUTER_API_KEY4 "
            "or GEMINI_API_KEY1..GEMINI_API_KEY5 in .env"
        )
    return _openrouter_rotator, _gemini_rotator


def _resize_image_for_openrouter(raw_bytes: bytes, mime: str) -> tuple[bytes, str]:
    """Downscale large camera frames so free vision models respond fast without 504/429 spikes."""
    try:
        img = Image.open(io.BytesIO(raw_bytes)).convert("RGB")
        if max(img.size) > OPENROUTER_MAX_IMAGE_DIM:
            img.thumbnail((OPENROUTER_MAX_IMAGE_DIM, OPENROUTER_MAX_IMAGE_DIM), Image.Resampling.LANCZOS)
        buf = io.BytesIO()
        img.save(buf, format="JPEG", quality=82, optimize=True)
        return buf.getvalue(), "image/jpeg"
    except Exception:
        return raw_bytes, mime


def _contents_to_openrouter_messages(contents) -> list[dict]:
    messages: list[dict] = []
    for item in contents:
        role = getattr(item, "role", None) or "user"
        parts_payload: list[dict] = []
        for part in getattr(item, "parts", []) or []:
            inline = getattr(part, "inline_data", None)
            if inline is not None and getattr(inline, "data", None):
                mime = getattr(inline, "mime_type", None) or "image/jpeg"
                raw_bytes = inline.data
                if isinstance(raw_bytes, (bytes, bytearray)):
                    resized_bytes, mime = _resize_image_for_openrouter(bytes(raw_bytes), mime)
                    b64 = base64.b64encode(resized_bytes).decode("ascii")
                else:
                    b64 = str(raw_bytes)
                parts_payload.append({
                    "type": "image_url",
                    "image_url": {"url": f"data:{mime};base64,{b64}"},
                })
            elif getattr(part, "text", None):
                parts_payload.append({"type": "text", "text": part.text})
        messages.append({"role": role, "content": parts_payload})
    return messages


def _extract_openrouter_text(data: dict) -> str:
    choices = data.get("choices") or []
    if not choices:
        return ""
    content = (choices[0].get("message") or {}).get("content", "")
    if isinstance(content, list):
        content = "".join(c.get("text", "") for c in content if isinstance(c, dict))
    return str(content or "").strip()


async def _call_openrouter(rotator: _BaseKeyRotator, contents, config=None) -> _TextResponse:
    models = _get_openrouter_models()
    messages = _contents_to_openrouter_messages(contents)

    base_body: dict = {"messages": messages}
    want_json = False
    if config is not None:
        temp = getattr(config, "temperature", None)
        if temp is not None:
            base_body["temperature"] = temp
        if getattr(config, "response_mime_type", None) == "application/json":
            want_json = True

    n_keys = len(rotator._states)
    last_error: Exception | None = None

    async with httpx.AsyncClient(timeout=OPENROUTER_TIMEOUT_SECONDS) as client:
        for model in models:
            is_auto_router = model == "openrouter/free"
            max_attempts = n_keys if is_auto_router else min(n_keys, 2)
            for attempt in range(max_attempts):
                state = await rotator.next_state()
                if state.disabled:
                    continue
                headers = {
                    "Authorization": f"Bearer {state.key}",
                    "Content-Type": "application/json",
                    "HTTP-Referer": "https://verascope.local",
                    "X-Title": "Verascope Liveness",
                }
                body = {**base_body, "model": model}
                if want_json:
                    body["response_format"] = {"type": "json_object"}

                try:
                    resp = await client.post(OPENROUTER_URL, headers=headers, json=body)
                    if resp.status_code == 400 and want_json and "response_format" in resp.text:
                        body.pop("response_format", None)
                        resp = await client.post(OPENROUTER_URL, headers=headers, json=body)
                except httpx.RequestError as e:
                    last_error = e
                    print(f"[openrouter] network error ({model}) attempt {attempt + 1}/{max_attempts}: {e}")
                    if not is_auto_router:
                        break  # pinned model hung/timed out — move straight to next model
                    continue

                if resp.status_code == 200:
                    text = _extract_openrouter_text(resp.json())
                    if text:
                        print(f"[openrouter] success model={model}")
                        return _TextResponse(text=text)
                    last_error = RuntimeError(f"OpenRouter ({model}) returned empty content")
                    print(f"[openrouter] empty response ({model}) attempt {attempt + 1}/{max_attempts}")
                    continue

                err_msg = f"OpenRouter {resp.status_code} ({model}): {resp.text[:300]}"
                last_error = RuntimeError(err_msg)
                print(f"[openrouter] attempt {attempt + 1}/{max_attempts} failed: {err_msg}")
                if resp.status_code in (401, 403):
                    rotator.disable_state(state, "openrouter")
                    continue
                if resp.status_code == 404 or (resp.status_code == 503 and not is_auto_router):
                    break  # model unavailable or pinned provider outage — switch model immediately
                if resp.status_code in (429, 503):
                    if not is_auto_router and "rate-limited upstream" in resp.text:
                        break  # shared upstream pool saturated — switch model immediately
                    await asyncio.sleep(0.5)

    raise last_error or RuntimeError("All OpenRouter models and API keys failed")


async def _call_gemini(rotator: _BaseKeyRotator, contents, config=None):
    model = os.getenv("GEMINI_FLASH_MODEL", GEMINI_FLASH_MODEL).strip() or GEMINI_FLASH_MODEL
    n_keys = len(rotator._states)
    last_error: Exception | None = None

    for attempt in range(n_keys):
        state = await rotator.next_state()
        try:
            return await state.client.aio.models.generate_content(
                model=model,
                contents=contents,
                config=config,
            )
        except genai_errors.ServerError as e:
            last_error = e
            print(f"[gemini] server error attempt {attempt + 1}/{n_keys}: {e}")
            continue
        except genai_errors.ClientError as e:
            status = getattr(e, "status_code", None)
            if status in (400, 401, 403):
                rotator.disable_state(state, "gemini")
                last_error = e
                print(f"[gemini] key attempt {attempt + 1}/{n_keys} disabled: {e}")
                continue
            if status == 429:
                last_error = e
                print(f"[gemini] rate limited attempt {attempt + 1}/{n_keys}: {e}")
                continue
            raise
    raise last_error or RuntimeError("All Gemini API keys failed")


async def generate_with_fallback(contents, config=None):
    """Call Vision AI with automatic key rotation (OpenRouter first if configured, else Gemini)."""
    or_rotator, g_rotator = _get_rotators()

    if or_rotator is not None:
        try:
            return await _call_openrouter(or_rotator, contents, config=config)
        except Exception as e:
            if g_rotator is None:
                raise
            print(f"[openrouter] all keys/models failed ({e}); falling back to Gemini")

    assert g_rotator is not None
    return await _call_gemini(g_rotator, contents, config=config)
