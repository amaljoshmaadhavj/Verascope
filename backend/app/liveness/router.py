from fastapi import APIRouter, UploadFile, File, Request
from fastapi.responses import JSONResponse
from .pipeline import fused_liveness_check, challenge_liveness_check
import typing

router = APIRouter(prefix="/liveness", tags=["Liveness"])

VALID_POSES = {"LEFT", "RIGHT", "UP", "DOWN"}

@router.post("/analyze")
async def analyze_liveness(request: Request):
    form = await request.form()
    frames = []
    
    # Extract frames from the form data
    for key, value in form.items():
        if key.startswith("frame_"):
            upload = value if isinstance(value, UploadFile) else None
            if upload is None and hasattr(value, "filename"):
                upload = value
            if upload is not None:
                frames.append(await upload.read())
            
    if not frames:
        return JSONResponse(status_code=400, content={"detail": "No frames provided."})

    try:
        result = await fused_liveness_check(frames)
        return result
    except Exception as e:
        import traceback
        traceback.print_exc()
        return JSONResponse(status_code=500, content={"detail": str(e)})


@router.post("/challenge")
async def challenge_liveness(request: Request):
    """
    Multipart form fields:
      - sequence: comma-separated poses, e.g. "LEFT,RIGHT"
      - center: center/baseline frame (image)
      - pose_0, pose_1, ...: frame captured for each prompt, in order
    """
    import time
    t_req_start = time.perf_counter()

    form = await request.form()
    t_form = time.perf_counter()
    print(f"[timing] form_parse     {(t_form - t_req_start) * 1000:7.1f} ms")

    sequence_raw = form.get("sequence")
    if not sequence_raw or not isinstance(sequence_raw, str):
        return JSONResponse(status_code=400, content={"detail": "Missing 'sequence' field."})

    expected_sequence = [s.strip().upper() for s in sequence_raw.split(",") if s.strip()]
    if not expected_sequence or any(p not in VALID_POSES for p in expected_sequence):
        return JSONResponse(
            status_code=400,
            content={"detail": f"Invalid sequence. Each pose must be one of {sorted(VALID_POSES)}."},
        )

    def _as_upload(value):
        if isinstance(value, UploadFile):
            return value
        if value is not None and hasattr(value, "read") and hasattr(value, "filename"):
            return value
        return None

    center_upload = _as_upload(form.get("center"))
    if center_upload is None:
        return JSONResponse(status_code=400, content={"detail": "Missing 'center' frame."})
    center_bytes = await center_upload.read()

    pose_frames: list[bytes] = []
    for i in range(len(expected_sequence)):
        upload = _as_upload(form.get(f"pose_{i}"))
        if upload is None:
            return JSONResponse(
                status_code=400,
                content={"detail": f"Missing pose frame 'pose_{i}'."},
            )
        pose_frames.append(await upload.read())

    from_gallery_raw = form.get("from_gallery")
    from_gallery = isinstance(from_gallery_raw, str) and from_gallery_raw.lower() in ("1", "true", "yes")
    t_uploads = time.perf_counter()
    print(
        f"[timing] uploads_read   {(t_uploads - t_form) * 1000:7.1f} ms  "
        f"center={len(center_bytes):,}B poses={[len(b) for b in pose_frames]} "
        f"sequence={expected_sequence} from_gallery={from_gallery}"
    )

    try:
        result = await challenge_liveness_check(
            center_bytes, pose_frames, expected_sequence, from_gallery=from_gallery
        )
        t_done = time.perf_counter()
        print(f"[timing] TOTAL          {(t_done - t_req_start) * 1000:7.1f} ms\n")
        return result
    except Exception as e:
        import traceback
        traceback.print_exc()
        return JSONResponse(status_code=500, content={"detail": str(e)})
