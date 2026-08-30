"""
Face comparison API endpoint.
POST /face/compare — compare a selfie against a stored Aadhaar photo.
"""

import os
from typing import Optional

from fastapi import APIRouter, File, Form, UploadFile, HTTPException

from ..issuer.router import MOCK_DIGILOCKER_DB
from .compare import compare_faces

router = APIRouter(prefix="/face", tags=["Face"])

# Aadhaar photos directory (relative to this file's package)
_AADHAAR_PHOTOS_DIR = os.path.join(
    os.path.dirname(os.path.dirname(__file__)), "issuer", "aadhaar_photos"
)


def _load_aadhaar_photo(aadhaar_number: str) -> Optional[bytes]:
    """Load the Aadhaar photo for a given Aadhaar number from the mock DB."""
    user_data = MOCK_DIGILOCKER_DB.get(aadhaar_number)
    if not user_data:
        return None
    filename = user_data.get("aadhaar_photo")
    if not filename:
        return None
    photo_path = os.path.join(_AADHAAR_PHOTOS_DIR, filename)
    if not os.path.isfile(photo_path):
        return None
    with open(photo_path, "rb") as f:
        return f.read()


@router.post("/compare")
async def compare_face(
    center: UploadFile = File(...),
    aadhaar_number: str = Form(...),
):
    """
    Compare the user's selfie (center frame from liveness capture)
    against the stored Aadhaar photo for the given Aadhaar number.

    Returns:
        { matched: bool, similarity: float, threshold: float, distance: float }
    """
    # Validate upload
    if not center.content_type or not center.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="center must be an image file")

    # Read selfie bytes
    selfie_bytes = await center.read()
    if len(selfie_bytes) < 1000:
        raise HTTPException(status_code=400, detail="center image too small or corrupt")

    # Load Aadhaar photo
    aadhaar_bytes = _load_aadhaar_photo(aadhaar_number)
    if aadhaar_bytes is None:
        raise HTTPException(
            status_code=404,
            detail="Aadhaar photo not found for this number",
        )

    # Run face comparison
    try:
        result = compare_faces(selfie_bytes, aadhaar_bytes)
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Face comparison failed: {str(e)}",
        )

    return result


@router.post("/aadhaar-photo")
async def get_aadhaar_photo(aadhaar_number: str = Form(...)):
    """
    Return the stored Aadhaar photo for a given Aadhaar number.
    Used for debugging / preview in the mobile app.
    """
    photo_bytes = _load_aadhaar_photo(aadhaar_number)
    if photo_bytes is None:
        raise HTTPException(status_code=404, detail="Aadhaar photo not found")
    from fastapi.responses import Response
    return Response(content=photo_bytes, media_type="image/jpeg")
