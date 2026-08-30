import json
from fastapi import APIRouter, UploadFile, File, HTTPException, status
from google.genai import types as genai_types
from app.utils.gemini import generate_with_fallback, GeminiConfigError

router = APIRouter(prefix="/liveness", tags=["Liveness"])

GALLERY_HINT = """
GALLERY UPLOAD — MANDATORY WATERMARK CHECK: These frames were uploaded from the device gallery. You MUST scan the LOWER-RIGHT QUADRANT of EVERY frame (zoom in mentally, examine pixels carefully) for the Google Gemini watermark. The watermark is a SMALL WHITE FOUR-POINTED STAR / SPARKLE / DIAMOND shape resembling "✦" — concave-sided diamond, often translucent or with a soft glow, typically 30-120 pixels across. It can appear on clothing, skin, or background — anywhere in the lower-right region of the frame. Do NOT dismiss it as a shirt logo or jewelry. If you see this sparkle in ANY frame, OR the facial features (eyes, jawline, ears, teeth) look abnormal/asymmetric/AI-generated: set is_real_face=false, set authenticity_score BELOW 20, and add "AI_WATERMARK" to flags. If no Gemini sparkle is visible AND facial features look natural, treat the frames as regular selfie photos and score them normally — do NOT penalize them for being uploaded.
"""

LIVENESS_PROMPT = """
You are a biometric security AI analyzing face images for a KYC liveness check.

Determine if this is a live person or a spoof/deepfake.
- Look for deepfake artifacts (unnatural lighting, glitching edges, weird blinking).

Return ONLY valid JSON in this exact format. Score strictly based on the ACTUAL image content — do NOT copy these example numbers:
{
  "is_real_face": true,
  "confidence": <0-100>,
  "liveness_score": <0-100>,
  "deepfake_authenticity_score": <0-100>,
  "flags": [],
  "explanation": "Explain why it is or isn't a deepfake."
}

Rules:
- CRITICAL: Scores MUST vary based on actual image analysis. Do NOT return the same scores for every request. A real person's scores depend on lighting, movement, and camera quality.
- is_real_face: true if the face appears to be a live human, false if synthetic/spoofed/printed
- confidence: 0-100, your overall certainty
- liveness_score: 0-100, how much live natural behavior is shown vs a static image (higher means more live)
- deepfake_authenticity_score: 0-100, how likely it is NOT a deepfake (100 = definitely authentic/real, 0 = definitely deepfake)
- flags: list any concerns from ["PRINTED_PHOTO", "SCREEN_REPLAY", "DEEPFAKE_ARTIFACTS",
          "FACE_MASK", "LOW_QUALITY", "POOR_LIGHTING", "NO_FACE_DETECTED", "STATIC_FRAMES"]
- explanation: Detailed reasoning why it is considered real or deepfake.
- If no face is detected, set is_real_face: false and add "NO_FACE_DETECTED" to flags.
"""

CHALLENGE_PROMPT_TEMPLATE = """
You are a biometric security AI verifying a head-pose liveness challenge.

You will receive {n} selfie frames from the front camera (mirrored). They are provided in this exact order:

{frame_list}
{gallery_hint}
Your job is to produce TWO scores plus per-pose verdicts.

1) authenticity_score (0-100): how authentic the images look — high means they appear to be a real person photographed live; low means likely a deepfake, AI-generated face, printed photo, screen replay, mask, or other spoof. Look for deepfake artifacts, unnatural lighting, glitching edges, frozen/static skin texture, paper/screen reflections, identical pixels reused across frames, etc.

2) liveness_score (0-100): how live the subject is — combining head-pose challenge correctness AND signs of a live human (small natural movements, consistent identity across frames, plausible lighting changes when the head turns). Penalize when the subject did not actually turn their head as instructed, or when all frames look identical (replay).

Head-pose reference (SUBJECT's perspective — ignore the mirror flip, report what the subject intended):
- LEFT: yaw_deg negative, |yaw_deg| >= 18
- RIGHT: yaw_deg positive, |yaw_deg| >= 18
- UP: pitch_deg positive, |pitch_deg| >= 12
- DOWN: pitch_deg negative, |pitch_deg| >= 12
- CENTER: both yaw and pitch within ~12 degrees

For each non-center frame, decide whether the observed head_direction matches the EXPECTED direction listed above. A step `passed` is true only if face_present is true, head_direction matches expected, and confidence >= 60.

Return ONLY valid JSON in this exact shape (no markdown, no commentary). Score strictly based on the ACTUAL image content — do NOT copy these example numbers:
{{
  "is_real_face": true,
  "authenticity_score": <0-100 based on real analysis>,
  "liveness_score": <0-100 based on real analysis>,
  "identity_consistent": true,
  "face_present_all_frames": true,
  "steps": [
    {{
      "frame_index": 1,
      "expected": "LEFT",
      "observed": "LEFT",
      "yaw_deg": -28,
      "pitch_deg": 2,
      "confidence": 86,
      "face_present": true,
      "passed": true
    }}
  ],
  "flags": [],
  "explanation": "One paragraph explaining the verdict."
}}

Rules:
- CRITICAL: Scores MUST vary based on actual image analysis. Do NOT return the same scores for every request. A real person's scores depend on lighting, movement, and camera quality.
- authenticity_score, liveness_score, confidence: 0-100 integers.
- yaw_deg, pitch_deg: -90..+90 integers.
- steps must contain one object per non-center frame, in the same order as listed above. Do NOT include the center frame in steps.
- frame_index is 1-based, matching the list above (frame 0 is center, frame 1+ are pose frames).
- identity_consistent: true if the same person appears across all frames.
- face_present_all_frames: true if a clear human face is visible in every frame.
- flags: subset of ["PRINTED_PHOTO", "SCREEN_REPLAY", "DEEPFAKE_ARTIFACTS", "AI_GENERATED",
  "AI_WATERMARK", "GALLERY_UPLOAD", "FACE_MASK", "LOW_QUALITY", "POOR_LIGHTING",
  "NO_FACE_DETECTED", "STATIC_FRAMES", "IDENTITY_MISMATCH", "POSE_NOT_PERFORMED"].
- If a face is missing in any frame: is_real_face false, add "NO_FACE_DETECTED", set face_present_all_frames false, scores low.
- If frames look identical or static: add "STATIC_FRAMES" and lower liveness_score.
- If the same person is not consistent across frames: add "IDENTITY_MISMATCH".
- Be strict: a real human turning their head produces visible perspective change — punish flat/static frames.
"""

@router.post("/gemini-analyze")
async def gemini_liveness(
    file: UploadFile = File(..., description="Face frame — JPEG or PNG, max 20 MB"),
):
    if file.content_type not in ("image/jpeg", "image/png", "image/webp"):
        raise HTTPException(status_code=400, detail="Only JPEG, PNG, or WebP accepted.")

    raw = await file.read()
    if len(raw) > 20 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Image must be under 20 MB.")

    parts = [genai_types.Part.from_bytes(data=raw, mime_type=file.content_type)]
    text_part  = genai_types.Part.from_text(text=LIVENESS_PROMPT)

    try:
        response = await generate_with_fallback(
            contents=[genai_types.Content(role="user", parts=[*parts, text_part])],
            config=genai_types.GenerateContentConfig(
                temperature=0.3,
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
