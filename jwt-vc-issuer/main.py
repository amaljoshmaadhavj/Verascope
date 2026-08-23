import base58
import jwt
import uuid
import time
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from cryptography.hazmat.primitives.asymmetric import ed25519
from cryptography.hazmat.primitives import serialization

# Initialize FastAPI App
app = FastAPI(title="Verascope Mock W3C JWT-VC Issuer")

# ---------------------------------------------------------
# HACKATHON SHORTCUT: Generate a static keypair on startup
# In a real app, this is securely loaded from a KMS/Vault.
# ---------------------------------------------------------
print("Generating static Ed25519 Issuer keypair for Demo...")
PRIVATE_KEY = ed25519.Ed25519PrivateKey.generate()
PUBLIC_KEY = PRIVATE_KEY.public_key()

# Derive did:key (Ed25519 multicodec prefix: 0xed01)
raw_pub_bytes = PUBLIC_KEY.public_bytes(
    encoding=serialization.Encoding.Raw,
    format=serialization.PublicFormat.Raw
)
multicodec_pub_key = b'\xed\x01' + raw_pub_bytes
ISSUER_DID_KEY = f"did:key:z{base58.b58encode(multicodec_pub_key).decode('utf-8')}"
print(f"Issuer DID: {ISSUER_DID_KEY}")

# Prepare the PEM format required by PyJWT for signing
PRIVATE_KEY_PEM = PRIVATE_KEY.private_bytes(
    encoding=serialization.Encoding.PEM,
    format=serialization.PrivateFormat.PKCS8,
    encryption_algorithm=serialization.NoEncryption()
)

# ---------------------------------------------------------
# API Models
# ---------------------------------------------------------
class IssuanceRequest(BaseModel):
    user_did: str = "did:key:zMockUserKey12345"  # Mock DID for the user
    birth_year: int
    name: str = "John Doe"

# ---------------------------------------------------------
# Endpoints
# ---------------------------------------------------------
@app.post("/issue-vc")
async def issue_verifiable_credential(req: IssuanceRequest):
    """
    Issues a W3C-compliant Verifiable Credential in JWT format.
    Contains the user's birth_year, signed by the Verascope Issuer did:key.
    """
    now = int(time.time())
    
    # 1. Construct the W3C VC Payload
    vc_payload = {
        "iss": ISSUER_DID_KEY,
        "sub": req.user_did,
        "jti": f"urn:uuid:{uuid.uuid4()}",
        "nbf": now,
        "exp": now + 31536000, # Expires in 1 year
        "vc": {
            "@context": [
                "https://www.w3.org/2018/credentials/v1"
            ],
            "type": [
                "VerifiableCredential",
                "AgeCredential"
            ],
            "credentialSubject": {
                "id": req.user_did,
                "name": req.name,
                "birth_year": req.birth_year
            }
        }
    }

    # 2. Construct JWT Headers (EdDSA for did:key)
    headers = {
        "alg": "EdDSA",
        "typ": "JWT",
        "kid": f"{ISSUER_DID_KEY}#{ISSUER_DID_KEY.split(':')[-1]}"
    }

    # 3. Sign the JWT using the generated Ed25519 private key
    try:
        signed_jwt = jwt.encode(
            payload=vc_payload,
            key=PRIVATE_KEY_PEM,
            algorithm="EdDSA",
            headers=headers
        )
        
        return {
            "status": "success",
            "issuer_did": ISSUER_DID_KEY,
            "credential": signed_jwt,
            "decoded_payload": vc_payload # Returning decoded payload for demo visibility
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to sign VC: {str(e)}")

# For sanity checking to see if API is alive
@app.get("/")
def health_check():
    return {"status": "Verascope Issuer API is running", "did": ISSUER_DID_KEY}