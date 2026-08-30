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

Determine if this is a live person or a spoof/deepfake. Classify the specific attack type.

Return ONLY valid JSON in this exact format. Score strictly based on the ACTUAL image content — do NOT copy these example numbers:
{local_analysis_hint}
{{
  "is_real_face": true,
  "confidence": <0-100>,
  "liveness_score": <0-100>,
  "deepfake_authenticity_score": <0-100>,
  "attack_type": "<none|2d_screen_replay|2d_printed_photo|3d_mask|3d_ai_generated>",
  "flags": [],
  "explanation": "Explain why it is or isn't a deepfake, and what specific attack type if any."
}}

Rules:
- CRITICAL: Scores MUST vary based on actual image analysis. Do NOT return the same scores for every request.
- is_real_face: true if the face appears to be a live human, false if synthetic/spoofed/printed
- confidence: 0-100, your overall certainty
- liveness_score: 0-100, how much live natural behavior is shown vs a static image
- deepfake_authenticity_score: 0-100, how likely it is NOT a deepfake (100 = definitely authentic, 0 = definitely deepfake)
- attack_type classification:
  - "none": live person, no spoof detected
  - "2d_screen_replay": someone holding a phone/tablet/laptop showing the face. Look for: screen bezel edges, blue-light glow on surrounding surfaces, moiré pixel patterns, screen reflection in eyes/glasses, flat lighting from display
  - "2d_printed_photo": printed photo held to camera. Look for: paper edges, unnatural flatness, fold lines/creases, uniform print texture, no depth variation
  - "3d_mask": silicone/rubber/paper mask worn on face. Look for: mask seams around hairline/jawline/ears, plastic/silicone sheen, lack of micro-expressions, uniform skin pores, visible molding lines, unnatural specular highlights
  - "3d_ai_generated": AI-generated or deepfake face. Look for: asymmetric ears, teeth irregularities, hair strand inconsistency, background blending artifacts, inconsistent eye reflections
- flags: subset of ["PRINTED_PHOTO", "SCREEN_REPLAY", "SCREEN_MOIRE", "SCREEN_BEZEL",
  "DEEPFAKE_ARTIFACTS", "AI_GENERATED", "AI_TEETH", "AI_HAIR",
  "MASK_SEAM", "MASK_SHEEN", "FACE_MASK", "FLAT_LIGHTING",
  "LOW_QUALITY", "POOR_LIGHTING", "NO_FACE_DETECTED", "STATIC_FRAMES"]
- If no face detected: is_real_face false, add "NO_FACE_DETECTED"
"""

CHALLENGE_PROMPT_TEMPLATE = """
You are a biometric security AI verifying a head-pose liveness challenge.

You will receive {n} selfie frames from the front camera (mirrored). They are provided in this exact order:

{frame_list}
{gallery_hint}
{local_analysis_hint}
Your job is to produce TWO scores, an attack classification, plus per-pose verdicts.

1) authenticity_score (0-100): how authentic the images look — high means they appear to be a real person photographed live; low means likely a deepfake, AI-generated face, printed photo, screen replay, mask, or other spoof.

2) liveness_score (0-100): how live the subject is — combining head-pose challenge correctness AND signs of a live human (small natural movements, consistent identity across frames, plausible lighting changes when the head turns).

3) attack_type: classify the specific attack if detected:
  - "none": live person, no spoof
  - "2d_screen_replay": phone/laptop screen showing the face. Look for: screen bezel, blue-light glow, moiré pixel patterns, screen reflection in eyes/glasses, flat uniform lighting from display
  - "2d_printed_photo": printed photo held to camera. Look for: paper edges, fold creases, uniform print texture, no depth variation, flat lighting
  - "3d_mask": silicone/rubber/paper mask. Look for: mask seams at hairline/jawline/ears, plastic sheen, lack of micro-expressions, uniform pores, molding lines, unnatural specular highlights
  - "3d_ai_generated": AI-generated or deepfake. Look for: asymmetric ears, teeth irregularities, hair strand issues, background blending artifacts, inconsistent eye reflections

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
  "attack_type": "<none|2d_screen_replay|2d_printed_photo|3d_mask|3d_ai_generated>",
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
  "explanation": "One paragraph explaining the verdict and attack type if any."
}}

Rules:
- CRITICAL: Scores MUST vary based on actual image analysis. Do NOT return the same scores for every request.
- authenticity_score, liveness_score, confidence: 0-100 integers.
- yaw_deg, pitch_deg: -90..+90 integers.
- steps must contain one object per non-center frame, in the same order as listed above. Do NOT include the center frame in steps.
- frame_index is 1-based, matching the list above (frame 0 is center, frame 1+ are pose frames).
- identity_consistent: true if the same person appears across all frames.
- face_present_all_frames: true if a clear human face is visible in every frame.
- flags: subset of ["PRINTED_PHOTO", "SCREEN_REPLAY", "SCREEN_MOIRE", "SCREEN_BEZEL",
  "DEEPFAKE_ARTIFACTS", "AI_GENERATED", "AI_TEETH", "AI_HAIR",
  "MASK_SEAM", "MASK_SHEEN", "FACE_MASK", "FLAT_LIGHTING",
  "LOW_QUALITY", "POOR_LIGHTING", "NO_FACE_DETECTED", "STATIC_FRAMES",
  "IDENTITY_MISMATCH", "POSE_NOT_PERFORMED", "AI_WATERMARK", "GALLERY_UPLOAD"]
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
    prompt_text = LIVENESS_PROMPT.replace("{local_analysis_hint}", "")
    text_part = genai_types.Part.from_text(text=prompt_text)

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
