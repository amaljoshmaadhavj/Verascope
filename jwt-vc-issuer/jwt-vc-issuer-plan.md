# W3C JWT-VC Issuer Implementation Plan

## 1. Objective
Build an Issuer API that generates a W3C-compliant Verifiable Credential (VC) in JWT format. The credential will assert the user's `birth_year` (needed for the ZK age check) and will be cryptographically signed using an Ed25519 `did:key`.

As per the project instructions, the Backend/Identity stack uses **Python 3.11 with FastAPI**, utilizing `pyjwt` and `cryptography`.

## 2. Tech Stack & Libraries
- **Framework:** FastAPI (Python)
- **Crypto:** `cryptography` (for Ed25519 key pair generation)
- **JWT:** `PyJWT` (specifically `PyJWT[crypto]` for `EdDSA` signing)
- **Encoding:** `base58` (for deriving the `did:key` representation of the public key)

## 3. Phase 1: Environment & Key Setup
- Initialize a Python virtual environment (`venv`).
- Install dependencies: `pip install fastapi uvicorn pyjwt cryptography base58`.
- Write a utility function to generate an Ed25519 private/public key pair.
- Implement a `did:key` derivation algorithm: 
  - Prefix the public key bytes with the Ed25519 multicodec identifier (`0xed01`).
  - Encode the resulting bytes using Base58-btc.
  - Prepend `did:key:` to the encoded string.

## 4. Phase 2: W3C VC Payload Construction
Design the standard JWT claims payload adhering to the W3C VC Data Model.
**Required JWT Claims:**
- `iss`: The issuer's `did:key`.
- `sub`: The subject's DID (can be a mock `did:key` for the user).
- `jti`: A unique UUID for the credential.
- `nbf`: Issuance timestamp.

**Required `vc` Object (inside the JWT):**
- `@context`: `["https://www.w3.org/2018/credentials/v1"]`
- `type`: `["VerifiableCredential", "AgeCredential"]`
- `credentialSubject`: `{"birth_year": 1998}` (This is the critical variable Dev A's ZK app will extract).

## 5. Phase 3: JWT Signing (`EdDSA`)
- Construct the JWT header specifying `alg: "EdDSA"` and `kid: "did:key:...#<key-id>"`.
- Use `jwt.encode()` from `pyjwt` to sign the constructed payload using the Ed25519 private key.

## 6. Phase 4: FastAPI Endpoint Creation
- Scaffold a simple FastAPI app.
- Create a `POST /issue-vc` endpoint.
- **Request:** Takes user details (e.g., successful liveness check data from Dev B's miniFASNet model).
- **Response:** Returns the signed JWT string.
- *Hackathon Shortcut:* Hardcode a static Issuer keypair locally upon server start so the signature remains consistent across demo runs.

## 7. Phase 5: Integration & Verification
- Spin up the FastAPI server via `uvicorn`.
- Hit the endpoint using `curl` or Postman.
- Decode the resulting JWT on `jwt.io` to visually prove to the judges that the W3C structure and EdDSA signature are perfectly formed.
- Send the endpoint URL and payload structure to **Dev A** so they can securely store the credential in the mobile app.