from functools import lru_cache
from google import genai
import os


GEMINI_FLASH_MODEL = os.getenv("GEMINI_FLASH_MODEL", "gemini-3.1-flash-lite-preview").strip()


class GeminiConfigError(RuntimeError):
    pass


@lru_cache(maxsize=1)
def get_gemini_client() -> genai.Client:
    api_key = os.getenv("GEMINI_API_KEY", "")
    if not api_key:
        raise GeminiConfigError("GEMINI_API_KEY not set in .env")
    return genai.Client(api_key=api_key)


async def generate_with_fallback(contents, config=None):
    """Direct call to Gemini Flash. (Pro fallback removed — was adding 30-40s wasted retry.)"""
    client = get_gemini_client()
    return await client.aio.models.generate_content(
        model=GEMINI_FLASH_MODEL,
        contents=contents,
        config=config,
    )
