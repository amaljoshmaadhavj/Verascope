# Gemini Vision Integration Guide

This guide covers setting up and using Google Gemini Vision in the VerifyX-AI backend for AI-powered image analysis — deepfake detection assist, liveness scoring, and document inspection.

---

## Why Gemini Vision Here


Gemini Vision (`gemini-2.5-pro`) can serve as a analysis and it accepts raw image bytes, understands face context semantically, and returns structured JSON describing what it sees. Useful for: anomaly explanation, document OCR for KYC, and stage-demo narration of why an image was flagged.

---

## 1. Get an API Key

1. Go to [Google AI Studio](https://aistudio.google.com/app/apikey)
2. Sign in with a Google account
3. Click **Create API key**
4. Copy the key — it starts with `AIza...`

Free tier: 15 requests/min, 1M tokens/day on `gemini-2.0-flash`. No credit card required.

---

## 2. Environment Setup

### Backend (`backend/.env`)

```bash
# Copy the example first
cp backend/.env.example backend/.env
```

Add to `backend/.env`:

```env
# Gemini Vision
GEMINI_API_KEY=AIzaSy...your_key_here

# Optional: override model (defaults to gemini-2.5-pro)
GEMINI_PRO_MODEL=gemini-2.5-pro
GEMINI_FLASH_MODEL=gemini-2.0-flash
```

Create `backend/.env.example` (commit this, not the actual `.env`):

```env
GEMINI_API_KEY=
GEMINI_PRO_MODEL=gemini-2.5-pro
GEMINI_FLASH_MODEL=gemini-2.0-flash
```

### Mobile (`mobile/.env`)

Mobile does **not** call Gemini directly. All vision calls go through the FastAPI backend. No Gemini key needed in `mobile/.env`.

---

## 3. Install the SDK

```bash
cd backend
pip install google-genai
```

Or if using `uv`:

```bash
uv pip install google-genai
```

The package is `google-genai` (the unified new SDK). Do **not** install the deprecated `google-generativeai`.

---

## 4. Client Setup (`backend/app/utils/gemini.py`)

```python
from functools import lru_cache
from google import genai
from google.genai import types
import os

GEMINI_PRO_MODEL   = os.getenv("GEMINI_PRO_MODEL",   "gemini-2.5-pro")
GEMINI_FLASH_MODEL = os.getenv("GEMINI_FLASH_MODEL",  "gemini-2.0-flash")


class GeminiConfigError(RuntimeError):
    pass


@lru_cache(maxsize=1)
def get_gemini_client() -> genai.Client:
    api_key = os.getenv("GEMINI_API_KEY", "")
    if not api_key:
        raise GeminiConfigError("GEMINI_API_KEY not set in .env")
    return genai.Client(api_key=api_key)


def _is_rate_limit(exc: Exception) -> bool:
    msg = str(exc).upper()
    return any(x in msg for x in ("429", "RESOURCE_EXHAUSTED", "QUOTA_EXCEEDED", "RATE_LIMIT"))


def _is_not_found(exc: Exception) -> bool:
    msg = str(exc).upper()
    return "404" in msg or "NOT_FOUND" in msg


async def generate_with_fallback(contents, config=None):
    """Call Pro first; auto-fall back to Flash on rate limits."""
    client = get_gemini_client()
    for model in (GEMINI_PRO_MODEL, GEMINI_FLASH_MODEL):
        try:
            return await client.aio.models.generate_content(
                model=model,
                contents=contents,
                config=config,
            )
        except Exception as exc:
            if model == GEMINI_PRO_MODEL and (_is_rate_limit(exc) or _is_not_found(exc)):
                continue
            raise
    raise RuntimeError("Both Gemini Pro and Flash failed")
```

---

## 5. Sending an Image (Core Pattern)

Gemini Vision accepts images as **inline bytes**. You do not need to upload to a file store first.

```python
from google.genai import types as genai_types
from app.utils.gemini import generate_with_fallback

async def analyze_image(image_bytes: bytes, mime_type: str, prompt: str) -> str:
    image_part = genai_types.Part.from_bytes(data=image_bytes, mime_type=mime_type)
    text_part  = genai_types.Part.from_text(text=prompt)

    response = await generate_with_fallback(
        contents=[genai_types.Content(role="user", parts=[image_part, text_part])],
        config=genai_types.GenerateContentConfig(
            temperature=0.2,
            response_mime_type="application/json",
        ),
    )
    return response.text.strip()
```

Supported `mime_type` values: `image/jpeg`, `image/png`, `image/webp`.  
Max image size: **20 MB** inline.

---

## 6. Liveness Analysis Endpoint

Add a Gemini-powered deepfake/liveness analysis to the FastAPI backend.

### Prompt

```python
LIVENESS_PROMPT = """
You are a biometric security AI analyzing a face image for a KYC liveness check.

Return ONLY valid JSON in this exact format:
{
  "is_real_face": true,
  "confidence": 94,
  "flags": [],
  "explanation": "Natural skin texture, consistent lighting, micro-expressions detected."
}

Rules:
- is_real_face: true if the face appears to be a live human, false if synthetic/spoofed/printed
- confidence: 0-100, your certainty
- flags: list any concerns from ["PRINTED_PHOTO", "SCREEN_REPLAY", "DEEPFAKE_ARTIFACTS",
          "FACE_MASK", "LOW_QUALITY", "POOR_LIGHTING", "NO_FACE_DETECTED"]
- explanation: 1-2 sentence reasoning
- If no face is detected, set is_real_face: false and add "NO_FACE_DETECTED" to flags
"""
```

### Endpoint (`backend/app/liveness/gemini_layer.py`)

```python
import json
from fastapi import APIRouter, UploadFile, File, HTTPException, status
from google.genai import types as genai_types
from app.utils.gemini import generate_with_fallback, GeminiConfigError

router = APIRouter(prefix="/liveness", tags=["Liveness"])

LIVENESS_PROMPT = """..."""  # paste prompt from above


@router.post("/gemini-analyze")
async def gemini_liveness(
    file: UploadFile = File(..., description="Face frame — JPEG or PNG, max 20 MB"),
):
    if file.content_type not in ("image/jpeg", "image/png", "image/webp"):
        raise HTTPException(status_code=400, detail="Only JPEG, PNG, or WebP accepted.")

    raw = await file.read()
    if len(raw) > 20 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Image must be under 20 MB.")

    image_part = genai_types.Part.from_bytes(data=raw, mime_type=file.content_type)
    text_part  = genai_types.Part.from_text(text=LIVENESS_PROMPT)

    try:
        response = await generate_with_fallback(
            contents=[genai_types.Content(role="user", parts=[image_part, text_part])],
            config=genai_types.GenerateContentConfig(
                temperature=0.1,
                response_mime_type="application/json",
            ),
        )
        result = response.text.strip()
        if result.startswith("```"):
            result = result.split("```")[1]
            if result.startswith("json"):
                result = result[4:]
        return json.loads(result)

    except json.JSONDecodeError:
        raise HTTPException(status_code=502, detail="Gemini returned unexpected response.")
    except GeminiConfigError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Gemini Vision error: {e}")
```

### Register in `main.py`

```python
from app.liveness.gemini_layer import router as gemini_liveness_router
app.include_router(gemini_liveness_router)
```

---

## 7. Calling from the Mobile App (`mobile/lib/api.ts`)

```typescript
export interface GeminiLivenessResult {
  is_real_face: boolean;
  confidence: number;
  flags: string[];
  explanation: string;
}

async analyzeWithGemini(frame: Blob): Promise<GeminiLivenessResult> {
  const formData = new FormData();
  formData.append('file', frame, 'frame.jpg');

  const response = await fetch(`${this.baseUrl}/liveness/gemini-analyze`, {
    method: 'POST',
    body: formData as any,
  });

  if (!response.ok) {
    throw new Error(`Gemini liveness failed: ${response.statusText}`);
  }

  return response.json() as Promise<GeminiLivenessResult>;
}
```

---

## 8. Multi-Frame Fusion (Integrate with Existing Pipeline)

In `backend/app/liveness/pipeline.py`, add Gemini as third-layer vote:

```python
async def fused_liveness_check(frames: list[bytes], mime: str = "image/jpeg") -> dict:
    # Existing: silent_face score, deepfake_hf score
    silent_face_score = await run_silent_face(frames)
    deepfake_score    = await run_deepfake_hf(frames)

    # Gemini: analyze middle frame only (save quota)
    gemini_result = await gemini_analyze_frame(frames[len(frames) // 2], mime)
    gemini_pass   = gemini_result["is_real_face"] and gemini_result["confidence"] >= 70

    # All three must agree
    passed = (
        silent_face_score > 0.85
        and deepfake_score > 0.70
        and gemini_pass
    )

    return {
        "passed": passed,
        "scores": {
            "silent_face":  silent_face_score,
            "deepfake_hf":  deepfake_score,
            "gemini":        gemini_result["confidence"] / 100,
        },
        "gemini_flags":       gemini_result["flags"],
        "gemini_explanation": gemini_result["explanation"],
    }
```

---

## 9. Model Reference

| Model | Use case | Rate limit (free) |
|-------|----------|-------------------|
| `gemini-2.5-pro` | Primary — best accuracy, slower | 5 req/min |
| `gemini-2.0-flash` | Fallback — fast, good accuracy | 15 req/min |

The `generate_with_fallback()` helper in step 4 handles the Pro → Flash fallback automatically.

---

## 10. Security Notes

- **Never commit `.env`** — it's in `.gitignore`.
- **Never call Gemini from mobile directly** — the API key would be exposed in the app bundle. All vision calls must go through the FastAPI backend.
- Gemini does not store submitted images beyond the request scope.
- For the hackathon demo: rotate the API key after the event if it was exposed to audience screens.

---

## 11. Quick Test (curl)

```bash
# Test the endpoint with any JPEG
curl -X POST http://localhost:8000/liveness/gemini-analyze \
  -F "file=@/path/to/face.jpg"
```

Expected response:
```json
{
  "is_real_face": true,
  "confidence": 91,
  "flags": [],
  "explanation": "Natural facial features with consistent lighting and micro-texture. No artifacts detected."
}
```
