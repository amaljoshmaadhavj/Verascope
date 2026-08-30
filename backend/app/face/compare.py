"""
Face comparison utility using deepface with ArcFace backend.
Compares a selfie against a stored Aadhaar photo.
"""

import io
import os
import tempfile
from typing import Optional

from PIL import Image

# deepface model — downloaded once on first use (~150MB for ArcFace)
_MODEL_NAME = "ArcFace"
_DETECTOR = "opencv"  # uses haarcascade for face detection
_THRESHOLD = 0.6  # cosine similarity threshold for a match


def _bytes_to_temp_image(data: bytes, suffix: str = ".jpg") -> str:
    """Write raw bytes to a temp file and return the path."""
    tmp = tempfile.NamedTemporaryFile(delete=False, suffix=suffix)
    tmp.write(data)
    tmp.close()
    return tmp.name


def compare_faces(
    image_bytes_1: bytes,
    image_bytes_2: bytes,
    threshold: float = _THRESHOLD,
) -> dict:
    """
    Compare two face images using ArcFace embeddings.

    Args:
        image_bytes_1: First image as raw bytes (e.g. selfie).
        image_bytes_2: Second image as raw bytes (e.g. Aadhaar photo).
        threshold: Cosine similarity threshold (default 0.6).

    Returns:
        {
            "matched": bool,
            "similarity": float,  # 0.0 – 1.0
            "threshold": float,
            "distance": float,    # Euclidean distance (lower = more similar)
        }
    """
    from deepface import DeepFace

    path1 = _bytes_to_temp_image(image_bytes_1)
    path2 = _bytes_to_temp_image(image_bytes_2)
    try:
        result = DeepFace.verify(
            img1_path=path1,
            img2_path=path2,
            model_name=_MODEL_NAME,
            detector_backend=_DETECTOR,
            enforce_detection=True,
            silent=True,
        )
        distance = result.get("distance", 1.0)
        # deepface returns a distance; convert to similarity for the API
        similarity = max(0.0, 1.0 - distance)
        return {
            "matched": result.get("verified", False) or similarity >= threshold,
            "similarity": round(similarity, 4),
            "threshold": threshold,
            "distance": round(distance, 4),
        }
    finally:
        os.unlink(path1)
        os.unlink(path2)


def extract_face_embedding(image_bytes: bytes) -> Optional[list]:
    """
    Extract a face embedding vector from an image.
    Returns a list of floats, or None if no face detected.
    """
    from deepface import DeepFace

    path = _bytes_to_temp_image(image_bytes)
    try:
        embeddings = DeepFace.represent(
            img_path=path,
            model_name=_MODEL_NAME,
            detector_backend=_DETECTOR,
            enforce_detection=True,
            silent=True,
        )
        if embeddings and len(embeddings) > 0:
            return embeddings[0].get("embedding", None)
        return None
    except Exception:
        return None
    finally:
        os.unlink(path)
