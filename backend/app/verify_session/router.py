import os
import json
import tempfile
import subprocess
import time
import uuid
from typing import Any, Dict, Optional
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

router = APIRouter(prefix="/verify-session", tags=["VerifySession"])

# In-memory session store. Single-process runtime, lost on restart.
SESSIONS: Dict[str, Dict[str, Any]] = {}
TTL_SECONDS = 600

# Stage progression for the combined face+age flow:
#   pending_face → face_capturing → face_processing → face_passed
#   → pending_age → age_proving → verified | failed
# For the legacy age_only flow it's simply: pending_age → age_proving → verified | failed
INITIAL_STAGE = {
    "age_only": "pending_age",
    "face_then_age": "pending_face",
}


def _gc():
    now = time.time()
    expired = [k for k, v in SESSIONS.items() if v["created_at"] + TTL_SECONDS < now]
    for k in expired:
        SESSIONS.pop(k, None)


class CreateRequest(BaseModel):
    verifier: str = "cryptox"
    require: str = "age>=18"
    flow: str = "age_only"  # or "face_then_age"


class CreateResponse(BaseModel):
    sessionId: str
    flow: str
    stage: str


class SubmitRequest(BaseModel):
    sessionId: str
    proof: Any
    publicSignals: Any
    vc: Optional[str] = None


class RejectRequest(BaseModel):
    sessionId: str
    reason: str
    code: str  # "underage" | "no_credential" | "user_cancelled" | "error"


class StageRequest(BaseModel):
    sessionId: str
    stage: str
    meta: Optional[Dict[str, Any]] = None


class FacePassedRequest(BaseModel):
    sessionId: str
    scores: Optional[Dict[str, float]] = None


@router.post("/create", response_model=CreateResponse)
def create_session(req: CreateRequest):
    _gc()
    flow = req.flow if req.flow in INITIAL_STAGE else "age_only"
    sid = uuid.uuid4().hex[:16]
    initial_stage = INITIAL_STAGE[flow]
    SESSIONS[sid] = {
        "created_at": time.time(),
        "verifier": req.verifier,
        "require": req.require,
        "flow": flow,
        "stage": initial_stage,
        "status": "pending",
        "result": None,
        "meta": {},
    }
    return CreateResponse(sessionId=sid, flow=flow, stage=initial_stage)


@router.post("/stage")
def set_stage(req: StageRequest):
    _gc()
    sess = SESSIONS.get(req.sessionId)
    if not sess:
        raise HTTPException(status_code=404, detail="session not found")
    sess["stage"] = req.stage
    if req.meta:
        sess.setdefault("meta", {}).update(req.meta)
    return {"ok": True, "stage": sess["stage"]}


@router.post("/face-passed")
def face_passed(req: FacePassedRequest):
    """Mobile reports liveness analysis succeeded. Verifier sees only a 'Face Verified' bit —
    no scores, no flags, no explanation. Scores stay on the device."""
    _gc()
    sess = SESSIONS.get(req.sessionId)
    if not sess:
        raise HTTPException(status_code=404, detail="session not found")
    sess["stage"] = "face_passed"
    return {"ok": True}


@router.post("/submit")
def submit_proof(req: SubmitRequest):
    _gc()
    sess = SESSIONS.get(req.sessionId)
    if not sess:
        raise HTTPException(status_code=404, detail="session not found or expired")

    # Simplified validation step: validate proof shape and trust the structure.
    # Real implementation would call snarkjs verify with verification_key.json.
    if not isinstance(req.proof, dict) or not isinstance(req.publicSignals, list):
        sess["status"] = "failed"
        sess["stage"] = "failed"
        sess["result"] = {"reason": "malformed proof"}
        return {"ok": False, "reason": "malformed proof"}

    # Actual SNARKjs Gross16 Verification
    try:
        vkey_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "zk_assets", "verification_key.json")

        with tempfile.TemporaryDirectory() as tmpdir:
            proof_path = os.path.join(tmpdir, "proof.json")
            public_path = os.path.join(tmpdir, "public.json")

            with open(proof_path, "w") as f:
                json.dump(req.proof, f)
            with open(public_path, "w") as f:
                json.dump(req.publicSignals, f)

            # Run actual ZK proof verification via node snarkjs cli!
            # shell=True needed on Windows so "npx" resolves to npx.cmd
            verify_cmd = subprocess.run(
                "npx snarkjs groth16 verify {} {} {}".format(vkey_path, public_path, proof_path),
                capture_output=True,
                text=True,
                shell=True,
            )

            passed = verify_cmd.returncode == 0 and "OK" in verify_cmd.stdout
            if not passed:
                print(f"[ZK Verify Failed] snarkjs output: {verify_cmd.stdout} {verify_cmd.stderr}")

    except Exception as e:
        print(f"[ZK Error] {e}")
        passed = False

    sess["status"] = "verified" if passed else "failed"
    sess["stage"] = "verified" if passed else "failed"
    sess["result"] = {
        "passed": passed,
        "publicSignals": req.publicSignals,
        "submitted_at": time.time(),
    }
    return {"ok": True, "passed": passed}


GENERIC_REASONS = {
    "underage": "User does not meet the age threshold.",
    "no_credential": "User has no eligible credential in their wallet.",
    "user_cancelled": "User cancelled the verification request.",
    "error": "Verification could not be completed.",
}


@router.post("/reject")
def reject_session(req: RejectRequest):
    _gc()
    sess = SESSIONS.get(req.sessionId)
    if not sess:
        raise HTTPException(status_code=404, detail="session not found or expired")
    sess["status"] = "failed"
    sess["stage"] = "failed"
    # Strip any leaky details from the user-supplied reason (e.g. "Computed age 6 < 18").
    # The verifier must learn ZERO PII — only the rejection category.
    sess["result"] = {
        "passed": False,
        "code": req.code,
        "reason": GENERIC_REASONS.get(req.code, "Verification rejected."),
        "submitted_at": time.time(),
    }
    return {"ok": True}


@router.get("/{session_id}/status")
def status(session_id: str):
    _gc()
    sess = SESSIONS.get(session_id)
    if not sess:
        raise HTTPException(status_code=404, detail="session not found")
    return {
        "sessionId": session_id,
        "status": sess["status"],
        "flow": sess.get("flow", "age_only"),
        "stage": sess.get("stage", "pending_age"),
        "result": sess["result"],
        "meta": sess.get("meta", {}),
    }
