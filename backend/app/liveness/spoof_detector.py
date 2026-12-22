"""
Lightweight OpenCV-based spoof detection pre-check.

Analyzes a single face frame for known 2D/3D attack signatures:
- 2D screen replay: moiré patterns, screen glow, pixel grid
- 2D printed photo: sharp edges, flat lighting, paper texture
- 3D mask: uniform skin texture, unnatural specular highlights

Runs BEFORE the Gemini API call as a local signal.
No new dependencies — uses opencv-python (already installed).
"""

import io
import math
from typing import Optional

import cv2
import numpy as np
from PIL import Image


def _bytes_to_cv2(data: bytes) -> Optional[np.ndarray]:
    """Convert raw image bytes to an OpenCV BGR numpy array."""
    try:
        img = Image.open(io.BytesIO(data)).convert("RGB")
        return cv2.cvtColor(np.array(img), cv2.COLOR_RGB2BGR)
    except Exception:
        return None


def _detect_moire(gray: np.ndarray) -> float:
    """
    Detect moiré patterns via FFT frequency analysis.
    Screen displays produce distinct periodic frequency peaks
    that don't appear in natural photos of real faces.

    Returns 0.0 (no moiré) to 1.0 (strong moiré detected).
    """
    h, w = gray.shape
    # Use center crop (face region likely here)
    cy, cx = h // 2, w // 2
    crop_size = min(h, w) // 2
    roi = gray[cy - crop_size : cy + crop_size, cx - crop_size : cx + crop_size]
    if roi.size == 0:
        return 0.0

    # Resize to power of 2 for efficient FFT
    size = 256
    roi_resized = cv2.resize(roi, (size, size))

    # Apply FFT
    f_transform = np.fft.fft2(roi_resized.astype(np.float32))
    f_shift = np.fft.fftshift(f_transform)
    magnitude = np.log1p(np.abs(f_shift))

    # Mask out DC component (center)
    center = size // 2
    mask_radius = 8
    y, x = np.ogrid[:size, :size]
    dc_mask = (x - center) ** 2 + (y - center) ** 2 > mask_radius**2
    magnitude_masked = magnitude * dc_mask

    # Look for strong periodic peaks (moiré signature)
    # Natural images have smooth frequency decay; moiré has sharp peaks
    if magnitude_masked.max() == 0:
        return 0.0

    # Normalize and threshold
    mag_norm = magnitude_masked / magnitude_masked.max()

    # Count pixels with high frequency energy (above 0.6 threshold)
    high_freq_ratio = np.mean(mag_norm > 0.6)

    # Strong periodic peaks indicate moiré
    # Natural faces: high_freq_ratio typically < 0.05
    # Screen captures: high_freq_ratio typically > 0.15
    score = min(1.0, max(0.0, (high_freq_ratio - 0.05) / 0.15))
    return round(float(score), 3)


def _detect_edge_regularity(gray: np.ndarray) -> float:
    """
    Detect unnaturally straight edges (printed photo borders).

    Real faces have organic, irregular contours.
    Printed photos have sharp, straight edges from the paper border.

    Returns 0.0 (organic edges) to 1.0 (suspiciously regular edges).
    """
    h, w = gray.shape
    # Edge detection
    edges = cv2.Canny(gray, 50, 150)

    # Dilate to connect edge segments
    kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (3, 3))
    edges_dilated = cv2.dilate(edges, kernel, iterations=1)

    # Find contours
    contours, _ = cv2.findContours(edges_dilated, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not contours:
        return 0.0

    # Analyze the largest contour (likely the photo border if printed)
    largest = max(contours, key=cv2.contourArea)
    area = cv2.contourArea(largest)
    perimeter = cv2.arcLength(largest, True)

    if perimeter == 0:
        return 0.0

    # Circularity and convexity analysis
    circularity = 4 * math.pi * area / (perimeter * perimeter) if perimeter > 0 else 0
    hull = cv2.convexHull(largest)
    hull_area = cv2.contourArea(hull)
    convexity = area / hull_area if hull_area > 0 else 0

    # Approximate the contour to polygons
    epsilon = 0.02 * perimeter
    approx = cv2.approxPolyDP(largest, epsilon, True)

    # Printed photos tend to have:
    # - High convexity (convex shape)
    # - Few vertices (rectangle-like)
    # - Straight line segments
    vertex_score = 0.0
    if len(approx) <= 8:  # Rectangle-ish
        vertex_score = 0.4
    elif len(approx) <= 12:
        vertex_score = 0.2

    convexity_score = max(0.0, (convexity - 0.8) / 0.2) * 0.3

    # Check for straight line segments
    line_score = 0.0
    for i in range(len(approx)):
        p1 = approx[i][0]
        p2 = approx[(i + 1) % len(approx)][0]
        dist = np.linalg.norm(p2 - p1)
        if dist > perimeter * 0.15:  # Long straight segment
            line_score += 0.15

    score = min(1.0, vertex_score + convexity_score + min(line_score, 0.4))
    return round(float(score), 3)


def _detect_color_anomaly(bgr: np.ndarray) -> float:
    """
    Detect unnatural color distributions from screen glow or print.

    Real faces have warm, varied skin tones.
    Screens produce cooler, more uniform color distributions with blue tint.
    Prints may have shifted color profiles.

    Returns 0.0 (natural) to 1.0 (suspicious color distribution).
    """
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)
    h, s, v = cv2.split(hsv)

    # Hue distribution analysis
    # Real skin: hue集中在 0-25 (orange-red range) with natural variance
    # Screens: hue more spread, often shifted toward blue
    skin_mask = (h < 25) & (s > 40) & (v > 60)
    skin_ratio = np.mean(skin_mask)

    # Low skin ratio suggests the "face" might be a screen or print
    skin_score = max(0.0, (0.5 - skin_ratio) / 0.3) * 0.3

    # Saturation uniformity
    # Real skin has varied saturation; screens are more uniform
    s_std = np.std(s[skin_mask]) if np.any(skin_mask) else 0
    saturation_score = max(0.0, (15 - s_std) / 15) * 0.3

    # Value (brightness) analysis
    # Screens often have uniform brightness; real faces have shadows/highlights
    v_std = np.std(v[skin_mask]) if np.any(skin_mask) else 0
    brightness_score = max(0.0, (20 - v_std) / 20) * 0.2

    # Blue channel dominance (screen glow)
    b, g, r = cv2.split(bgr)
    blue_dominance = np.mean(b > r) * np.mean(b > g)
    blue_score = max(0.0, (blue_dominance - 0.3) / 0.3) * 0.2

    score = min(1.0, skin_score + saturation_score + brightness_score + blue_score)
    return round(float(score), 3)


def _detect_texture_uniformity(gray: np.ndarray) -> float:
    """
    Detect overly uniform texture (mask, printed photo, or screen).

    Real skin has micro-texture variation: pores, fine lines, blemishes.
    Masks (silicone, rubber, paper) are overly smooth or have repetitive texture.
    Screens show pixel grid patterns.

    Returns 0.0 (natural texture) to 1.0 (uniform/suspicious texture).
    """
    h, w = gray.shape
    # Local Binary Pattern (simplified) — texture complexity measure
    # Compute local variance in small patches
    patch_size = 16
    variances = []
    for y in range(0, h - patch_size, patch_size):
        for x in range(0, w - patch_size, patch_size):
            patch = gray[y : y + patch_size, x : x + patch_size].astype(np.float32)
            variances.append(np.var(patch))

    if not variances:
        return 0.0

    var_array = np.array(variances)
    mean_var = np.mean(var_array)
    std_var = np.std(var_array)

    # Real faces: moderate variance with good spread (mean > 200, std > 50)
    # Masks/screens: low variance or very uniform (mean < 100 or std < 20)
    uniformity_score = 0.0
    if mean_var < 200:
        uniformity_score += max(0.0, (200 - mean_var) / 200) * 0.4
    if std_var < 50:
        uniformity_score += max(0.0, (50 - std_var) / 50) * 0.3

    # Detect pixel grid (screen capture signature)
    # Look for regular horizontal/vertical patterns
    sobelx = cv2.Sobel(gray, cv2.CV_64F, 1, 0, ksize=3)
    sobely = cv2.Sobel(gray, cv2.CV_64F, 0, 1, ksize=3)
    gradient_mag = np.sqrt(sobelx**2 + sobely**2)

    # Check for periodic gradient patterns
    gradient_std = np.std(gradient_mag)
    if gradient_std < 10:
        uniformity_score += 0.3  # Very flat — suspicious

    score = min(1.0, uniformity_score)
    return round(float(score), 3)


def _estimate_depth_consistency(gray: np.ndarray) -> float:
    """
    Estimate depth consistency from a single image.

    Real faces have consistent depth gradient: nose is closest, ears are farthest.
    Flat images (printed/screen) have no depth gradient.

    Uses a simple gradient magnitude as a proxy for depth variation.

    Returns 0.0 (flat/no depth) to 1.0 (natural depth variation).
    """
    # Compute gradient magnitude (proxy for depth edges)
    sobelx = cv2.Sobel(gray, cv2.CV_64F, 1, 0, ksize=5)
    sobely = cv2.Sobel(gray, cv2.CV_64F, 0, 1, ksize=5)
    gradient_mag = np.sqrt(sobelx**2 + sobely**2)

    # Real faces: gradient concentrated around nose/eye/cheek contours
    # Flat images: gradient is uniform or very low
    h, w = gray.shape
    cy, cx = h // 2, w // 2

    # Center region (nose area) should have moderate gradient
    center_region = gradient_mag[cy - h // 6 : cy + h // 6, cx - w // 6 : cx + w // 6]
    outer_region = gradient_mag.copy()
    outer_region[cy - h // 4 : cy + h // 4, cx - w // 4 : cx + w // 4] = 0

    center_grad = np.mean(center_region) if center_region.size > 0 else 0
    outer_grad = np.mean(outer_region) if np.any(outer_region > 0) else 0.001

    # Real face: center has different gradient than periphery
    # Flat image: gradient is uniform everywhere
    ratio = center_grad / (outer_grad + 0.001)

    # For a real face, ratio is typically 1.5-3.0 (nose area has more detail)
    # For flat images, ratio is close to 1.0
    if ratio > 1.3:
        depth_score = min(1.0, (ratio - 1.0) / 2.0)
    else:
        depth_score = max(0.0, (ratio - 0.5) / 0.5) * 0.5

    return round(float(depth_score), 3)


def analyze_frame(image_bytes: bytes) -> dict:
    """
    Run all spoof detection checks on a single frame.

    Args:
        image_bytes: Raw image bytes (JPEG/PNG).

    Returns:
        dict with individual scores and combined spoof_analysis.
    """
    bgr = _bytes_to_cv2(image_bytes)
    if bgr is None:
        return {
            "moire_detected": False,
            "edge_regularity": 0.0,
            "texture_uniformity": 0.0,
            "color_anomaly": 0.0,
            "depth_consistency": 0.5,
            "local_spoof_score": 0.5,
            "attack_type": "unknown",
            "error": "Failed to decode image",
        }

    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)

    moire_score = _detect_moire(gray)
    edge_score = _detect_edge_regularity(gray)
    texture_score = _detect_texture_uniformity(gray)
    color_score = _detect_color_anomaly(bgr)
    depth_score = _estimate_depth_consistency(gray)

    # Combined spoof score (weighted average)
    # Higher = more suspicious
    local_spoof_score = (
        moire_score * 0.30      # Screen replay is common
        + edge_score * 0.15     # Printed photo
        + texture_score * 0.25  # Mask/screen texture
        + color_score * 0.15    # Screen glow / color shift
        + (1.0 - depth_score) * 0.15  # Flat = suspicious
    )
    local_spoof_score = round(float(min(1.0, max(0.0, local_spoof_score))), 3)

    # Classify attack type
    attack_type = "none"
    if local_spoof_score < 0.3:
        attack_type = "none"
    elif moire_score > 0.5:
        attack_type = "2d_screen"
    elif edge_score > 0.5:
        attack_type = "2d_printed"
    elif texture_score > 0.6 and depth_score < 0.3:
        attack_type = "3d_mask"
    elif local_spoof_score > 0.4:
        attack_type = "unknown"

    return {
        "moire_detected": bool(moire_score > 0.5),
        "edge_regularity": float(edge_score),
        "texture_uniformity": float(texture_score),
        "color_anomaly": float(color_score),
        "depth_consistency": float(depth_score),
        "local_spoof_score": float(local_spoof_score),
        "attack_type": attack_type,
    }
