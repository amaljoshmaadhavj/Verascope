import os
import base58
import jwt
import uuid
import time
from datetime import date
from typing import Optional
from fastapi import APIRouter, HTTPException, UploadFile, File, Form
from pydantic import BaseModel, field_validator
from cryptography.hazmat.primitives.asymmetric import ed25519
from cryptography.hazmat.primitives import serialization

router = APIRouter(prefix="", tags=["Issuer"])

PRIVATE_KEY = ed25519.Ed25519PrivateKey.generate()
PUBLIC_KEY = PRIVATE_KEY.public_key()

raw_pub_bytes = PUBLIC_KEY.public_bytes(
    encoding=serialization.Encoding.Raw,
    format=serialization.PublicFormat.Raw,
)
multicodec_pub_key = b"\xed\x01" + raw_pub_bytes
ISSUER_DID_KEY = f"did:key:z{base58.b58encode(multicodec_pub_key).decode('utf-8')}"

PRIVATE_KEY_PEM = PRIVATE_KEY.private_bytes(
    encoding=serialization.Encoding.PEM,
    format=serialization.PrivateFormat.PKCS8,
    encryption_algorithm=serialization.NoEncryption(),
)


class IssuanceRequest(BaseModel):
    user_did: str = "did:key:zMockUserKey12345"
    name: str = "Verascope User"
    dob: Optional[str] = None  # YYYY-MM-DD preferred
    birth_year: Optional[int] = None  # back-compat fallback

    @field_validator("dob")
    @classmethod
    def _check_dob(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return v
        try:
            date.fromisoformat(v)
        except ValueError:
            raise ValueError("dob must be YYYY-MM-DD")
        return v


class DigiLockerIssuanceRequest(BaseModel):
    aadhaar_number: str
    otp: str
    user_did: str = "did:key:zMockUserKey12345"


# Mock DigiLocker Database
MOCK_DIGILOCKER_DB = {
    "696288304976": {"name": "Amaljosh Maadhav J", "dob": "2006-03-19", "aadhaar_photo": "amaljosh.jpg"},
    "520202919056": {"name": "Santhosh Kumar R", "dob": "2006-03-29", "aadhaar_photo": "santhosh.jpg"},
}


@router.post("/digilocker/issue-vc")
async def issue_from_digilocker(req: DigiLockerIssuanceRequest):
    # Verify Mock OTP
    if req.otp != "123456":
        raise HTTPException(status_code=400, detail="Invalid OTP")
        
    # Check Aadhaar in Mock DB
    user_data = MOCK_DIGILOCKER_DB.get(req.aadhaar_number.replace(" ", ""))
    if not user_data:
        raise HTTPException(status_code=404, detail="Aadhaar number not found in DigiLocker")
        
    # Reuse issuance logic
    issuance_req = IssuanceRequest(
        user_did=req.user_did,
        name=user_data["name"],
        dob=user_data["dob"]
    )
    return await issue_verifiable_credential(issuance_req)


_AADHAAR_PHOTOS_DIR = os.path.join(
    os.path.dirname(os.path.dirname(__file__)), "issuer", "aadhaar_photos"
)


@router.post("/digilocker/verify-and-issue")
async def verify_face_and_issue_vc(
    center: UploadFile = File(...),
    aadhaar_number: str = Form(...),
    otp: str = Form(...),
    user_did: str = Form(default="did:key:zMockUserKey12345"),
):
    """
    Server-side face verification + VC issuance.
    Receives the selfie + Aadhaar number + OTP.
    Compares selfie against stored Aadhaar photo.
    Issues VC only if face matches.
    """
    from ..face.compare import compare_faces

    # 1. Verify OTP
    if otp != "123456":
        raise HTTPException(status_code=400, detail="Invalid OTP")

    # 2. Look up Aadhaar in mock DB
    clean_aadhaar = aadhaar_number.replace(" ", "")
    user_data = MOCK_DIGILOCKER_DB.get(clean_aadhaar)
    if not user_data:
        raise HTTPException(status_code=404, detail="Aadhaar number not found in DigiLocker")

    # 3. Load stored Aadhaar photo
    photo_filename = user_data.get("aadhaar_photo")
    if not photo_filename:
        raise HTTPException(status_code=500, detail="No Aadhaar photo on file")
    photo_path = os.path.join(_AADHAAR_PHOTOS_DIR, photo_filename)
    if not os.path.isfile(photo_path):
        raise HTTPException(status_code=500, detail=f"Aadhaar photo file missing: {photo_filename}")
    with open(photo_path, "rb") as f:
        aadhaar_photo_bytes = f.read()

    # 4. Read selfie bytes
    selfie_bytes = await center.read()
    if len(selfie_bytes) < 1000:
        raise HTTPException(status_code=400, detail="Selfie image too small or corrupt")

    # 5. Face comparison — server-side enforcement
    try:
        face_result = compare_faces(selfie_bytes, aadhaar_photo_bytes)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Face comparison failed: {str(e)}")

    if not face_result["matched"]:
        raise HTTPException(
            status_code=403,
            detail={
                "error": "face_mismatch",
                "message": "Selfie does not match Aadhaar photo",
                "similarity": face_result["similarity"],
                "threshold": face_result["threshold"],
            },
        )

    # 6. Face matched — issue VC
    issuance_req = IssuanceRequest(
        user_did=user_did,
        name=user_data["name"],
        dob=user_data["dob"],
    )
    return await issue_verifiable_credential(issuance_req)

@router.post("/issue-vc")
async def issue_verifiable_credential(req: IssuanceRequest):
    if not req.dob and not req.birth_year:
        raise HTTPException(status_code=400, detail="dob or birth_year required")

    if req.dob:
        dob_iso = req.dob
        birth_year = date.fromisoformat(req.dob).year
    else:
        birth_year = int(req.birth_year)  # type: ignore[arg-type]
        dob_iso = f"{birth_year}-01-01"

    now = int(time.time())
    vc_payload = {
        "iss": ISSUER_DID_KEY,
        "sub": req.user_did,
        "jti": f"urn:uuid:{uuid.uuid4()}",
        "iat": now,
        "nbf": now,
        "exp": now + 31536000,
        "vc": {
            "@context": ["https://www.w3.org/2018/credentials/v1"],
            "type": ["VerifiableCredential", "AgeCredential"],
            "credentialSubject": {
                "id": req.user_did,
                "name": req.name,
                "birth_year": birth_year,
                "dob": dob_iso,
            },
        },
    }
    headers = {
        "alg": "EdDSA",
        "typ": "JWT",
        "kid": f"{ISSUER_DID_KEY}#{ISSUER_DID_KEY.split(':')[-1]}",
    }
    try:
        signed_jwt = jwt.encode(
            payload=vc_payload,
            key=PRIVATE_KEY_PEM,
            algorithm="EdDSA",
            headers=headers,
        )
        return {
            "status": "success",
            "issuer_did": ISSUER_DID_KEY,
            "credential": signed_jwt,
            "decoded_payload": vc_payload,
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to sign VC: {str(e)}")


@router.get("/issuer/info")
def issuer_info():
    return {"status": "ok", "did": ISSUER_DID_KEY}
