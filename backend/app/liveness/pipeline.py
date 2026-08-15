import asyncio

# Mocking the other layers for now as they might be implemented in Phase 2 or separately
async def run_silent_face(frames: list[bytes]) -> float:
    # Placeholder for minivision-ai/Silent-Face-Anti-Spoofing
    return 0.95

async def run_deepfake_hf(frames: list[bytes]) -> float:
    # Placeholder for prithivMLmods/deepfake-detector-model-v1
    return 0.90

async def gemini_analyze_frames(frames: list[bytes], mime: str = "image/jpeg") -> dict:
    from app.liveness.gemini_layer import LIVENESS_PROMPT
    from google.genai import types as genai_types
    from app.utils.gemini import generate_with_fallback
    import json

    parts = [genai_types.Part.from_bytes(data=f, mime_type=mime) for f in frames]
    text_part  = genai_types.Part.from_text(text=LIVENESS_PROMPT)

    response = await generate_with_fallback(
        contents=[genai_types.Content(role="user", parts=[*parts, text_part])],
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


async def gemini_challenge_batch(
    center_frame: bytes,
    pose_frames: list[bytes],
    expected_sequence: list[str],
    mime: str = "image/jpeg",
    from_gallery: bool = False,
) -> dict:
    from app.liveness.gemini_layer import CHALLENGE_PROMPT_TEMPLATE, GALLERY_HINT
    from google.genai import types as genai_types
    from app.utils.gemini import generate_with_fallback, GEMINI_FLASH_MODEL
    import json
    import time

    t_start = time.perf_counter()

    all_frames = [center_frame] + list(pose_frames)
    total_bytes = sum(len(f) for f in all_frames)
    image_parts = [
        genai_types.Part.from_bytes(data=f, mime_type=mime) for f in all_frames
    ]

    frame_list_lines = ["- Frame 0: CENTER (baseline, subject facing camera)"]
    for i, expected in enumerate(expected_sequence, start=1):
        frame_list_lines.append(f"- Frame {i}: subject was instructed to turn {expected}")
    frame_list = "\n".join(frame_list_lines)

    prompt = CHALLENGE_PROMPT_TEMPLATE.format(
        n=len(all_frames),
        frame_list=frame_list,
        gallery_hint=GALLERY_HINT if from_gallery else "",
    )
    text_part = genai_types.Part.from_text(text=prompt)

    t_prep = time.perf_counter()
    print(
        f"[timing] prep            {(t_prep - t_start) * 1000:7.1f} ms  "
        f"frames={len(all_frames)} bytes={total_bytes:,} prompt_chars={len(prompt)} "
        f"model={GEMINI_FLASH_MODEL} gallery={from_gallery}"
    )

    t_call_start = time.perf_counter()
    response = await generate_with_fallback(
        contents=[genai_types.Content(role="user", parts=[*image_parts, text_part])],
        config=genai_types.GenerateContentConfig(
            temperature=0.1,
            response_mime_type="application/json",
        ),
    )
    t_call_end = time.perf_counter()
    print(
        f"[timing] gemini_call     {(t_call_end - t_call_start) * 1000:7.1f} ms  "
        f"response_chars={len(response.text or '')}"
    )

    result = response.text.strip()
    if result.startswith("```"):
        result = result.split("```")[1]
        if result.startswith("json"):
            result = result[4:]
    parsed = json.loads(result)

    t_end = time.perf_counter()
    print(f"[timing] gemini_total   {(t_end - t_start) * 1000:7.1f} ms")
    return parsed


async def challenge_liveness_check(
    center_frame: bytes,
    pose_frames: list[bytes],
    expected_sequence: list[str],
    mime: str = "image/jpeg",
    from_gallery: bool = False,
) -> dict:
    """
    Liveness with explicit head-pose challenges.

    Single batched Gemini call: sends center + all pose frames with the
    expected sequence as context. Returns two scores (authenticity, liveness)
    and per-pose verdicts.
    """
    if len(pose_frames) != len(expected_sequence):
        raise ValueError("pose_frames length must match expected_sequence length")

    gemini = await gemini_challenge_batch(
        center_frame, pose_frames, expected_sequence, mime, from_gallery=from_gallery
    )

    authenticity_score = gemini.get("authenticity_score", 0) / 100.0
    liveness_score = gemini.get("liveness_score", 0) / 100.0
    is_real_face = bool(gemini.get("is_real_face", False))

    raw_steps = gemini.get("steps", []) or []
    steps = []
    pose_pass = len(raw_steps) == len(expected_sequence)
    for expected, observed in zip(expected_sequence, raw_steps):
        observed_dir = observed.get("observed", "CENTER")
        face_present = bool(observed.get("face_present", False))
        conf = observed.get("confidence", 0)
        step_passed = bool(observed.get("passed", False)) and observed_dir == expected
        if not step_passed:
            pose_pass = False
        steps.append({
            "expected": expected,
            "observed": observed_dir,
            "yaw_deg": observed.get("yaw_deg"),
            "pitch_deg": observed.get("pitch_deg"),
            "confidence": (conf / 100.0) if isinstance(conf, (int, float)) else 0.0,
            "face_present": face_present,
            "passed": step_passed,
        })

    passed = (
        is_real_face
        and authenticity_score >= 0.70
        and liveness_score >= 0.70
        and pose_pass
    )

    return {
        "passed": passed,
        "scores": {
            "authenticity": authenticity_score,
            "liveness": liveness_score,
        },
        "breakdown": {
            "authenticity_score": authenticity_score,
            "liveness_score": liveness_score,
            "is_real_face": is_real_face,
            "identity_consistent": bool(gemini.get("identity_consistent", False)),
            "face_present_all_frames": bool(gemini.get("face_present_all_frames", False)),
            "challenge_pass": pose_pass,
        },
        "challenge": {
            "expected_sequence": expected_sequence,
            "steps": steps,
            "passed": pose_pass,
        },
        "gemini_flags": gemini.get("flags", []) or [],
        "gemini_explanation": gemini.get("explanation", "") or "",
    }


async def fused_liveness_check(frames: list[bytes], mime: str = "image/jpeg") -> dict:
    # Send all frames to Gemini 2.5 Flash
    gemini_result = await gemini_analyze_frames(frames, mime)
    gemini_pass   = gemini_result.get("is_real_face", False) and gemini_result.get("confidence", 0) >= 70

    silent_face_score = gemini_result.get("liveness_score", 0) / 100.0
    deepfake_score    = gemini_result.get("deepfake_authenticity_score", 0) / 100.0

    # Verification threshold check
    passed = (
        silent_face_score >= 0.85
        and deepfake_score >= 0.70
        and gemini_pass
    )

    return {
        "passed": passed,
        "scores": {
            "liveness":  silent_face_score,
            "authenticity":  deepfake_score,
            "confidence":       gemini_result.get("confidence", 0) / 100.0,
        },
        "breakdown": {
            "liveness_score": silent_face_score,
            "authenticity_score": deepfake_score,
            "confidence_score": gemini_result.get("confidence", 0) / 100.0
        },
        "flags":       gemini_result.get("flags", []),
        "explanation": gemini_result.get("explanation", ""),
    }
