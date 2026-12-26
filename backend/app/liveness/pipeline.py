import asyncio
import json
import time

from app.liveness.spoof_detector import analyze_frame as opencv_spoof_analyze


def _build_local_analysis_hint(spoof: dict) -> str:
    """Build a prompt hint from OpenCV local analysis results."""
    if not spoof or spoof.get("error"):
        return ""

    lines = ["[LOCAL ANALYSIS — OpenCV texture/depth pre-check]"]
    lines.append(f"moiré detected: {spoof.get('moire_detected', False)}")
    lines.append(f"edge regularity (printed-photo proxy): {spoof.get('edge_regularity', 0):.2f}")
    lines.append(f"texture uniformity (mask/screen proxy): {spoof.get('texture_uniformity', 0):.2f}")
    lines.append(f"color anomaly (screen glow proxy): {spoof.get('color_anomaly', 0):.2f}")
    lines.append(f"depth consistency (flat-image proxy): {spoof.get('depth_consistency', 0):.2f}")
    lines.append(f"combined local spoof score: {spoof.get('local_spoof_score', 0):.2f}")
    lines.append(f"local attack classification: {spoof.get('attack_type', 'none')}")
    lines.append(
        "Use these hints only as supporting context alongside your own visual analysis. "
        "If local score >= 0.6, check carefully for the corresponding attack type. "
        "Otherwise judge independently from the facial cues and head-pose motion."
    )
    return "\n".join(lines)


def _combine_scores(gemini_scores: dict, spoof: dict) -> dict:
    """
    Combine Gemini vision scores with OpenCV local analysis scores.

    Returns updated scores, flags, and attack_type.
    """
    auth_score = gemini_scores.get("authenticity_score", 0)
    live_score = gemini_scores.get("liveness_score", 0)
    gemini_attack = gemini_scores.get("attack_type", "none")
    flags = list(gemini_scores.get("flags", []) or [])

    local_spoof = spoof.get("local_spoof_score", 0) if spoof else 0
    local_attack = spoof.get("attack_type", "none") if spoof else "none"

    # Dissent penalty: strong OpenCV spoof signal disagrees with high Gemini score
    penalty = 0.0
    if local_spoof > 0.6 and auth_score >= 70:
        penalty = local_spoof * 0.15  # up to 15% reduction
    if local_spoof > 0.75 and live_score >= 70:
        penalty += local_spoof * 0.10  # up to 10% more

    auth_score = max(0, int(auth_score * (1 - penalty)))
    live_score = max(0, int(live_score * (1 - penalty)))

    # Boost confidence when both agree it's a spoof
    if local_spoof > 0.5 and gemini_attack != "none":
        auth_score = max(0, auth_score - 5)
        live_score = max(0, live_score - 5)

    # Merge attack type: prefer Gemini's classification, fall back to OpenCV
    attack_type = gemini_attack if gemini_attack != "none" else local_attack

    # Add OpenCV-specific flags
    if spoof:
        if spoof.get("moire_detected"):
            if "SCREEN_MOIRE" not in flags:
                flags.append("SCREEN_MOIRE")
        if spoof.get("edge_regularity", 0) > 0.5:
            if "PRINTED_PHOTO" not in flags:
                flags.append("PRINTED_PHOTO")
        if spoof.get("texture_uniformity", 0) > 0.6:
            if "MASK_SHEEN" not in flags and "FACE_MASK" not in flags:
                flags.append("MASK_SHEEN")
        if spoof.get("color_anomaly", 0) > 0.5:
            if "SCREEN_REPLAY" not in flags:
                flags.append("SCREEN_REPLAY")
        if spoof.get("depth_consistency", 0) < 0.25:
            if "FLAT_LIGHTING" not in flags:
                flags.append("FLAT_LIGHTING")

    return {
        "authenticity_score": auth_score,
        "liveness_score": live_score,
        "attack_type": attack_type,
        "flags": flags,
        "penalty_applied": round(penalty, 3),
    }


async def gemini_analyze_frames(
    frames: list[bytes],
    mime: str = "image/jpeg",
    local_analysis: dict | None = None,
) -> dict:
    from app.liveness.gemini_layer import LIVENESS_PROMPT
    from google.genai import types as genai_types
    from app.utils.gemini import generate_with_fallback

    hint = _build_local_analysis_hint(local_analysis)
    prompt_text = LIVENESS_PROMPT.replace("{local_analysis_hint}", hint)

    parts = [genai_types.Part.from_bytes(data=f, mime_type=mime) for f in frames]
    text_part = genai_types.Part.from_text(text=prompt_text)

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
    elif not result.startswith("{") and "{" in result and "}" in result:
        result = result[result.find("{") : result.rfind("}") + 1]
    return json.loads(result)


async def gemini_challenge_batch(
    center_frame: bytes,
    pose_frames: list[bytes],
    expected_sequence: list[str],
    mime: str = "image/jpeg",
    from_gallery: bool = False,
    local_analysis: dict | None = None,
) -> dict:
    from app.liveness.gemini_layer import CHALLENGE_PROMPT_TEMPLATE, GALLERY_HINT
    from google.genai import types as genai_types
    from app.utils.gemini import generate_with_fallback, GEMINI_FLASH_MODEL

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

    hint = _build_local_analysis_hint(local_analysis)
    prompt = CHALLENGE_PROMPT_TEMPLATE.format(
        n=len(all_frames),
        frame_list=frame_list,
        gallery_hint=GALLERY_HINT if from_gallery else "",
        local_analysis_hint=hint,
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
            temperature=0.3,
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
    elif not result.startswith("{") and "{" in result and "}" in result:
        result = result[result.find("{") : result.rfind("}") + 1]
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

    Pipeline:
      1. OpenCV spoof pre-check on center frame (local, no API cost)
      2. Gemini vision analysis with OpenCV hints
      3. Combined scoring with dissent penalty
    """
    if len(pose_frames) != len(expected_sequence):
        raise ValueError("pose_frames length must match expected_sequence length")

    # Step 1: OpenCV local analysis on center frame
    spoof = opencv_spoof_analyze(center_frame)
    print(f"[spoof] local_spoof_score={spoof.get('local_spoof_score', 0):.3f}  "
          f"attack_type={spoof.get('attack_type', 'none')}  "
          f"moire={spoof.get('moire_detected', False)}")

    # Step 2: Gemini analysis with OpenCV hints
    gemini = await gemini_challenge_batch(
        center_frame, pose_frames, expected_sequence, mime,
        from_gallery=from_gallery, local_analysis=spoof,
    )

    # Step 3: Combine scores
    combined = _combine_scores(gemini, spoof)

    authenticity_score = combined["authenticity_score"] / 100.0
    liveness_score = combined["liveness_score"] / 100.0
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

    raw_conf = gemini.get("confidence")
    confidence_score = (
        raw_conf / 100.0
        if isinstance(raw_conf, (int, float))
        else round((authenticity_score + liveness_score) / 2.0, 4)
    )

    return {
        "passed": passed,
        "scores": {
            "authenticity": authenticity_score,
            "liveness": liveness_score,
            "confidence": confidence_score,
        },
        "breakdown": {
            "authenticity_score": authenticity_score,
            "liveness_score": liveness_score,
            "is_real_face": is_real_face,
            "identity_consistent": bool(gemini.get("identity_consistent", False)),
            "face_present_all_frames": bool(gemini.get("face_present_all_frames", False)),
            "challenge_pass": pose_pass,
            "attack_type": combined["attack_type"],
            "spoof_analysis": spoof,
            "score_penalty": combined["penalty_applied"],
        },
        "challenge": {
            "expected_sequence": expected_sequence,
            "steps": steps,
            "passed": pose_pass,
        },
        "gemini_flags": combined["flags"],
        "gemini_explanation": gemini.get("explanation", "") or "",
    }


async def fused_liveness_check(frames: list[bytes], mime: str = "image/jpeg") -> dict:
    """
    Multi-frame liveness check with OpenCV pre-check.

    Pipeline:
      1. OpenCV spoof pre-check on first frame
      2. Gemini vision analysis with OpenCV hints
      3. Combined scoring
    """
    # Step 1: OpenCV on first frame
    spoof = opencv_spoof_analyze(frames[0]) if frames else {}
    print(f"[spoof] fused local_spoof_score={spoof.get('local_spoof_score', 0):.3f}  "
          f"attack_type={spoof.get('attack_type', 'none')}")

    # Step 2: Gemini analysis with hints
    gemini_result = await gemini_analyze_frames(frames, mime, local_analysis=spoof)

    # Step 3: Combine scores
    combined = _combine_scores(gemini_result, spoof)

    silent_face_score = combined["liveness_score"] / 100.0
    deepfake_score = combined["authenticity_score"] / 100.0
    gemini_pass = gemini_result.get("is_real_face", False) and gemini_result.get("confidence", 0) >= 70

    passed = (
        silent_face_score >= 0.85
        and deepfake_score >= 0.70
        and gemini_pass
    )

    return {
        "passed": passed,
        "scores": {
            "liveness": silent_face_score,
            "authenticity": deepfake_score,
            "confidence": gemini_result.get("confidence", 0) / 100.0,
        },
        "breakdown": {
            "liveness_score": silent_face_score,
            "authenticity_score": deepfake_score,
            "confidence_score": gemini_result.get("confidence", 0) / 100.0,
            "attack_type": combined["attack_type"],
            "spoof_analysis": spoof,
            "score_penalty": combined["penalty_applied"],
        },
        "flags": combined["flags"],
        "explanation": gemini_result.get("explanation", ""),
    }
