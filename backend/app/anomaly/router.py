import time
import uuid
from collections import defaultdict
from typing import Dict, List, Optional, Set, Tuple

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

router = APIRouter(prefix="/anomaly", tags=["Anomaly"])

EVENT_TTL_SECONDS = 3600
WINDOW_SECONDS = 900
RING_THRESHOLD = 5
SHARED_THRESHOLD = 3


class DeviceFingerprint(BaseModel):
    deviceId: str
    deviceName: str
    osVersion: str
    appVersion: str
    networkType: str


class IngestRequest(BaseModel):
    userId: str
    deviceFingerprint: DeviceFingerprint
    fingerprintHash: str
    source: str = "mobile"
    userAgent: Optional[str] = None
    overrideIp: Optional[str] = None


class SeedRequest(BaseModel):
    count: int = Field(default=5, ge=2, le=25)
    ip: str = "192.168.1.42"
    fingerprintHash: str = "a83f9c109"


class GraphResponse(BaseModel):
    nodes: List[Dict[str, object]]
    links: List[Dict[str, object]]
    windowSeconds: int


class SummaryResponse(BaseModel):
    flaggedIntents: int
    ringsDetected: int
    avgAnomalyScore: float


EVENTS: List[Dict[str, object]] = []


def _now() -> float:
    return time.time()


def _gc() -> None:
    cutoff = _now() - EVENT_TTL_SECONDS
    while EVENTS and float(EVENTS[0]["created_at"]) < cutoff:
        EVENTS.pop(0)


def _get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    if request.client:
        return request.client.host
    return "unknown"


def _add_event(
    user_id: str,
    fingerprint_hash: str,
    ip: str,
    device_fp: Dict[str, object],
    user_agent: Optional[str],
    source: str,
) -> Dict[str, object]:
    event = {
        "id": uuid.uuid4().hex,
        "user_id": user_id,
        "fingerprint_hash": fingerprint_hash,
        "ip": ip,
        "device_fp": device_fp,
        "user_agent": user_agent,
        "source": source,
        "created_at": _now(),
    }
    EVENTS.append(event)
    return event


def _recent_events() -> List[Dict[str, object]]:
    cutoff = _now() - WINDOW_SECONDS
    return [event for event in EVENTS if float(event["created_at"]) >= cutoff]


def _group_events(events: List[Dict[str, object]]) -> Tuple[Dict[str, Set[str]], Dict[str, Set[str]]]:
    ip_to_users: Dict[str, Set[str]] = defaultdict(set)
    fp_to_users: Dict[str, Set[str]] = defaultdict(set)
    for event in events:
        user_id = str(event["user_id"])
        ip_to_users[str(event["ip"])].add(user_id)
        fp_to_users[str(event["fingerprint_hash"])].add(user_id)
    return ip_to_users, fp_to_users


def _velocity_ring_count(events: List[Dict[str, object]]) -> int:
    if not events:
        return 0
    sorted_events = sorted(events, key=lambda e: float(e["created_at"]))
    ring_count = 0
    start = 0
    for end in range(len(sorted_events)):
        while float(sorted_events[end]["created_at"]) - float(sorted_events[start]["created_at"]) > 90:
            start += 1
        window_users = {str(e["user_id"]) for e in sorted_events[start : end + 1]}
        if len(window_users) >= RING_THRESHOLD:
            ring_count = 1
            break
    return ring_count


def _score_users(
    ip_to_users: Dict[str, Set[str]],
    fp_to_users: Dict[str, Set[str]],
) -> Dict[str, float]:
    scores: Dict[str, float] = defaultdict(float)
    for ip, users in ip_to_users.items():
        if len(users) >= SHARED_THRESHOLD:
            for user_id in users:
                scores[user_id] += 0.5
    for fp, users in fp_to_users.items():
        if len(users) >= SHARED_THRESHOLD:
            for user_id in users:
                scores[user_id] += 0.5
    return scores


def _build_graph(events: List[Dict[str, object]]) -> GraphResponse:
    ip_to_users, fp_to_users = _group_events(events)
    scores = _score_users(ip_to_users, fp_to_users)

    nodes: List[Dict[str, object]] = []
    links: List[Dict[str, object]] = []

    seen_users: Set[str] = set()
    for event in events:
        user_id = str(event["user_id"])
        if user_id not in seen_users:
            score = scores.get(user_id, 0.0)
            group = "fraud" if score >= 0.75 else "legit"
            nodes.append(
                {
                    "id": user_id,
                    "label": f"User {user_id}",
                    "group": group,
                    "val": 5 if group == "fraud" else 3,
                    "score": round(score, 2),
                }
            )
            seen_users.add(user_id)

        ip_id = f"ip:{event['ip']}"
        fp_id = f"fp:{event['fingerprint_hash']}"

        if not any(node["id"] == ip_id for node in nodes):
            ip_group = "ip_flagged" if len(ip_to_users[str(event["ip"])]) >= SHARED_THRESHOLD else "ip"
            nodes.append(
                {
                    "id": ip_id,
                    "label": f"IP: {event['ip']}",
                    "group": ip_group,
                    "val": 6 if ip_group == "ip_flagged" else 2,
                }
            )

        if not any(node["id"] == fp_id for node in nodes):
            fp_group = (
                "device_flagged"
                if len(fp_to_users[str(event["fingerprint_hash"])]) >= SHARED_THRESHOLD
                else "device"
            )
            nodes.append(
                {
                    "id": fp_id,
                    "label": f"Device: {event['fingerprint_hash']}",
                    "group": fp_group,
                    "val": 6 if fp_group == "device_flagged" else 2,
                }
            )

        links.append({"source": user_id, "target": ip_id, "value": 2})
        links.append({"source": user_id, "target": fp_id, "value": 2})

    return GraphResponse(nodes=nodes, links=links, windowSeconds=WINDOW_SECONDS)


@router.post("/ingest")
async def ingest_event(req: IngestRequest, request: Request):
    _gc()
    ip = req.overrideIp or _get_client_ip(request)
    event = _add_event(
        user_id=req.userId,
        fingerprint_hash=req.fingerprintHash,
        ip=ip,
        device_fp=req.deviceFingerprint.model_dump(),
        user_agent=req.userAgent,
        source=req.source,
    )
    return {"ok": True, "eventId": event["id"], "ip": ip}


@router.post("/reset")
async def reset_events():
    global EVENTS
    EVENTS = []
    return {"ok": True}


@router.post("/seed")
async def seed_ring(req: SeedRequest):
    _gc()
    now = _now()
    for idx in range(req.count):
        EVENTS.append(
            {
                "id": uuid.uuid4().hex,
                "user_id": f"U{idx + 1}",
                "fingerprint_hash": req.fingerprintHash,
                "ip": req.ip,
                "device_fp": {
                    "deviceId": "seeded",
                    "deviceName": "Seeded Device",
                    "osVersion": "17",
                    "appVersion": "1.0",
                    "networkType": "wifi",
                },
                "user_agent": "seed-script",
                "source": "seed",
                "created_at": now + idx,
            }
        )
    return {"ok": True, "seeded": req.count}


@router.get("/graph", response_model=GraphResponse)
async def graph():
    _gc()
    events = _recent_events()
    return _build_graph(events)


@router.get("/summary", response_model=SummaryResponse)
async def summary():
    _gc()
    events = _recent_events()
    ip_to_users, fp_to_users = _group_events(events)
    scores = _score_users(ip_to_users, fp_to_users)
    flagged = sum(1 for score in scores.values() if score >= 0.75)
    rings = _velocity_ring_count(events)
    avg_score = 0.0
    if scores:
        avg_score = sum(scores.values()) / len(scores)
    return SummaryResponse(
        flaggedIntents=flagged,
        ringsDetected=rings,
        avgAnomalyScore=round(avg_score * 100, 1),
    )
