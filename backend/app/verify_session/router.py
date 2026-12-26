import os
import json
import tempfile
import subprocess
import time
import uuid
from typing import Any, Dict, Optional
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel

router = APIRouter(prefix="/verify-session", tags=["VerifySession"])

# In-memory session store. Single-process runtime, lost on restart.
SESSIONS: Dict[str, Dict[str, Any]] = {}
TTL_SECONDS = 1800


def _get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    if request.client:
        return request.client.host
    return "unknown"


def _record_ip(sess: dict, ip: str, event: str, device_fp: Optional[Dict[str, Any]] = None) -> None:
    """Record an IP access event and detect IP changes within a session."""
    history = sess.setdefault("ip_history", [])
    entry = {"ip": ip, "ts": time.time(), "event": event}
    if device_fp:
        entry["device_id"] = device_fp.get("deviceId", "unknown")
    history.append(entry)

    created_ip = sess.get("created_ip")
    if created_ip and ip != created_ip and not sess.get("ip_alert"):
        sess["ip_alert"] = {
            "type": "ip_changed",
            "original_ip": created_ip,
            "new_ip": ip,
            "detected_at": time.time(),
            "event": event,
        }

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
    deviceFingerprint: Optional[Dict[str, Any]] = None


class RejectRequest(BaseModel):
    sessionId: str
    reason: str
    code: str  # "underage" | "no_credential" | "user_cancelled" | "error"
    deviceFingerprint: Optional[Dict[str, Any]] = None


class StageRequest(BaseModel):
    sessionId: str
    stage: str
    meta: Optional[Dict[str, Any]] = None
    deviceFingerprint: Optional[Dict[str, Any]] = None


class FacePassedRequest(BaseModel):
    sessionId: str
    scores: Optional[Dict[str, float]] = None
    deviceFingerprint: Optional[Dict[str, Any]] = None


@router.post("/create", response_model=CreateResponse)
def create_session(req: CreateRequest, request: Request):
    _gc()
    flow = req.flow if req.flow in INITIAL_STAGE else "age_only"
    sid = uuid.uuid4().hex[:16]
    initial_stage = INITIAL_STAGE[flow]
    ip = _get_client_ip(request)
    SESSIONS[sid] = {
        "created_at": time.time(),
        "verifier": req.verifier,
        "require": req.require,
        "flow": flow,
        "stage": initial_stage,
        "status": "pending",
        "result": None,
        "meta": {},
        "created_ip": ip,
        "ip_history": [{"ip": ip, "ts": time.time(), "event": "session_created"}],
        "ip_alert": None,
    }
    return CreateResponse(sessionId=sid, flow=flow, stage=initial_stage)


@router.post("/stage")
def set_stage(req: StageRequest, request: Request):
    _gc()
    sess = SESSIONS.get(req.sessionId)
    if not sess:
        raise HTTPException(status_code=404, detail="session not found")
    ip = _get_client_ip(request)
    _record_ip(sess, ip, f"stage:{req.stage}", req.deviceFingerprint)
    sess["stage"] = req.stage
    if req.meta:
        sess.setdefault("meta", {}).update(req.meta)
    return {"ok": True, "stage": sess["stage"]}


@router.post("/face-passed")
def face_passed(req: FacePassedRequest, request: Request):
    """Mobile reports liveness analysis succeeded. Verifier sees only a 'Face Verified' bit —
    no scores, no flags, no explanation. Scores stay on the device."""
    _gc()
    sess = SESSIONS.get(req.sessionId)
    if not sess:
        raise HTTPException(status_code=404, detail="session not found")
    ip = _get_client_ip(request)
    _record_ip(sess, ip, "face_passed", req.deviceFingerprint)
    sess["stage"] = "face_passed"
    return {"ok": True}


@router.post("/submit")
def submit_proof(req: SubmitRequest, request: Request):
    _gc()
    sess = SESSIONS.get(req.sessionId)
    if not sess:
        raise HTTPException(status_code=404, detail="session not found or expired")

    ip = _get_client_ip(request)
    _record_ip(sess, ip, "submit_proof", req.deviceFingerprint)

    # Simplified validation step: validate proof shape and trust the structure.
    # Real implementation would call snarkjs verify with verification_key.json.
    if not isinstance(req.proof, dict) or not isinstance(req.publicSignals, list):
        sess["status"] = "failed"
        sess["stage"] = "failed"
        sess["result"] = {"reason": "malformed proof"}
        return {"ok": False, "reason": "malformed proof"}

    # Actual SNARKjs Groth16 Verification
    try:
        app_dir = os.path.dirname(os.path.dirname(__file__))
        vkey_path = os.path.join(app_dir, "zk_assets", "verification_key.json")
        repo_root = os.path.dirname(os.path.dirname(app_dir))
        snarkjs_cli = os.path.join(repo_root, "circuits", "node_modules", "snarkjs", "build", "cli.cjs")

        with tempfile.TemporaryDirectory() as tmpdir:
            proof_path = os.path.join(tmpdir, "proof.json")
            public_path = os.path.join(tmpdir, "public.json")

            with open(proof_path, "w") as f:
                json.dump(req.proof, f)
            with open(public_path, "w") as f:
                json.dump(req.publicSignals, f)

            if os.path.isfile(snarkjs_cli):
                verify_cmd = subprocess.run(
                    ["node", snarkjs_cli, "groth16", "verify", vkey_path, public_path, proof_path],
                    capture_output=True,
                    text=True,
                    stdin=subprocess.DEVNULL,
                    timeout=15,
                )
            else:
                verify_cmd = subprocess.run(
                    ["npx", "--no-install", "snarkjs", "groth16", "verify", vkey_path, public_path, proof_path],
                    capture_output=True,
                    text=True,
                    shell=True,
                    stdin=subprocess.DEVNULL,
                    timeout=15,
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
def reject_session(req: RejectRequest, request: Request):
    _gc()
    sess = SESSIONS.get(req.sessionId)
    if not sess:
        raise HTTPException(status_code=404, detail="session not found or expired")

    ip = _get_client_ip(request)
    _record_ip(sess, ip, "reject", req.deviceFingerprint)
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
        "ip_alert": sess.get("ip_alert"),
        "ip_count": len(sess.get("ip_history", [])),
    }
