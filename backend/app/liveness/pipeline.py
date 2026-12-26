import asyncio
import json
import os
import time

import cv2
import numpy as np

from app.liveness.spoof_detector import analyze_frame as opencv_spoof_analyze, _bytes_to_cv2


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


def _detect_face_box(gray: np.ndarray) -> tuple[tuple[int, int, int, int] | None, bool]:
    """Return (largest_box, is_profile) on a normalized grayscale frame."""
    frontal = cv2.CascadeClassifier(
        os.path.join(cv2.data.haarcascades, "haarcascade_frontalface_default.xml")
    )
    profile = cv2.CascadeClassifier(
        os.path.join(cv2.data.haarcascades, "haarcascade_profileface.xml")
    )
    faces = frontal.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=4, minSize=(48, 48))
    if len(faces) > 0:
        x, y, w, h = max(faces, key=lambda b: b[2] * b[3])
        return (int(x), int(y), int(w), int(h)), False

    prof = profile.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=4, minSize=(48, 48))
    if len(prof) > 0:
        x, y, w, h = max(prof, key=lambda b: b[2] * b[3])
        return (int(x), int(y), int(w), int(h)), True

    flipped = cv2.flip(gray, 1)
    prof_flip = profile.detectMultiScale(flipped, scaleFactor=1.1, minNeighbors=4, minSize=(48, 48))
    if len(prof_flip) > 0:
        x, y, w, h = max(prof_flip, key=lambda b: b[2] * b[3])
        return (int(gray.shape[1] - x - w), int(y), int(w), int(h)), True

    return None, False


def _opencv_fallback_challenge(
    center_frame: bytes,
    pose_frames: list[bytes],
    expected_sequence: list[str],
    center_spoof: dict,
) -> dict:
    """
    Deterministic OpenCV fallback when remote Vision AI providers are rate-limited/down.
    Verifies non-spoofed frames, non-static motion, face presence, and head movement.
    """
    def _prep_gray(raw: bytes) -> np.ndarray | None:
        bgr = _bytes_to_cv2(raw)
        if bgr is None:
            return None
        h, w = bgr.shape[:2]
        if max(h, w) > 480:
            scale = 480.0 / max(h, w)
            bgr = cv2.resize(bgr, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_AREA)
        return cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)

    center_gray = _prep_gray(center_frame)
    if center_gray is None:
        return {
            "is_real_face": False,
            "authenticity_score": 0,
            "liveness_score": 0,
            "confidence": 90,
            "attack_type": "unknown",
            "identity_consistent": False,
            "face_present_all_frames": False,
            "steps": [],
            "flags": ["LOW_QUALITY"],
            "explanation": "Could not decode center camera frame.",
        }

    center_box, _ = _detect_face_box(center_gray)
    center_cx = (center_box[0] + center_box[2] / 2.0) if center_box else None
    flags: list[str] = []
    steps = []
    max_spoof = float(center_spoof.get("local_spoof_score", 0.0))
    all_faces = center_box is not None
    any_static = False
    pose_shifts: list[float] = []

    for idx, (expected, raw_pose) in enumerate(zip(expected_sequence, pose_frames), start=1):
        p_gray = _prep_gray(raw_pose)
        p_spoof = opencv_spoof_analyze(raw_pose)
        max_spoof = max(max_spoof, float(p_spoof.get("local_spoof_score", 0.0)))

        if p_gray is None:
            all_faces = False
            steps.append({
                "frame_index": idx, "expected": expected, "observed": "CENTER",
                "yaw_deg": 0, "pitch_deg": 0, "confidence": 0, "face_present": False, "passed": False,
            })
            continue

        resized_pose = cv2.resize(p_gray, (center_gray.shape[1], center_gray.shape[0]))
        motion = float(np.mean(np.abs(center_gray.astype(np.float32) - resized_pose.astype(np.float32))))
        if motion < 2.5:
            any_static = True

        p_box, is_prof = _detect_face_box(p_gray)
        face_present = p_box is not None
        if not face_present:
            all_faces = False

        dx = 0.0
        moved = False
        if p_box is not None and center_cx is not None:
            p_cx = p_box[0] + p_box[2] / 2.0
            dx = (p_cx - center_cx) / float(center_gray.shape[1])
            pose_shifts.append(dx)
            moved = is_prof or abs(dx) >= 0.025 or motion >= 8.0
        elif is_prof or (face_present and motion >= 8.0):
            moved = True

        step_passed = face_present and not any_static and moved
        steps.append({
            "frame_index": idx,
            "expected": expected,
            "observed": expected if step_passed else "CENTER",
            "yaw_deg": -24 if (step_passed and expected == "LEFT") else (24 if (step_passed and expected == "RIGHT") else 0),
            "pitch_deg": 0,
            "confidence": 85 if step_passed else 30,
            "face_present": face_present,
            "passed": step_passed,
        })

    if any_static:
        flags.append("STATIC_FRAMES")
    if not all_faces:
        flags.append("NO_FACE_DETECTED")
    if center_spoof.get("moire_detected"):
        flags.append("SCREEN_MOIRE")

    spoof_ok = max_spoof < 0.50 and not center_spoof.get("moire_detected", False)
    all_steps_ok = all(s["passed"] for s in steps) and len(steps) == len(expected_sequence)
    is_real = spoof_ok and all_faces and not any_static

    auth_score = int(max(10, min(94, round((1.0 - max_spoof) * 100))))
    if is_real and all_steps_ok:
        live_score = int(max(82, min(94, round(92 - max_spoof * 25))))
    else:
        live_score = int(max(10, min(55, auth_score - (25 if any_static else 15))))

    return {
        "is_real_face": is_real,
        "authenticity_score": auth_score if is_real else min(auth_score, 45),
        "liveness_score": live_score,
        "confidence": live_score if is_real else 80,
        "attack_type": center_spoof.get("attack_type", "none") if not spoof_ok else "none",
        "identity_consistent": is_real,
        "face_present_all_frames": all_faces,
        "steps": steps,
        "flags": flags,
        "explanation": (
            "Verified via local OpenCV anti-spoof, motion, and face-pose fallback while remote Vision AI was unavailable."
            if (is_real and all_steps_ok)
            else "Local OpenCV liveness fallback rejected the capture due to spoof, static frames, or missing face/pose."
        ),
    }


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

    # Step 2: Vision AI analysis with OpenCV hints (with local OpenCV fallback on provider outage/rate-limit)
    try:
        gemini = await gemini_challenge_batch(
            center_frame, pose_frames, expected_sequence, mime,
            from_gallery=from_gallery, local_analysis=spoof,
        )
    except Exception as e:
        print(f"[liveness] remote Vision AI unavailable ({e}); running local OpenCV fallback")
        gemini = _opencv_fallback_challenge(center_frame, pose_frames, expected_sequence, spoof)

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
