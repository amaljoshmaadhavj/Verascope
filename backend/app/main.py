import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from app.liveness.gemini_layer import router as gemini_liveness_router
from app.liveness.router import router as liveness_router
from app.issuer.router import router as issuer_router
from app.anomaly.router import router as anomaly_router
from app.verify_session.router import router as verify_session_router
from app.face.router import router as face_router
from dotenv import load_dotenv

load_dotenv()

app = FastAPI(title="Verascope Backend")

# Allow CORS for mobile app and web frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(gemini_liveness_router)
app.include_router(liveness_router)
app.include_router(issuer_router)
app.include_router(anomaly_router)
app.include_router(verify_session_router)
app.include_router(face_router)

ZK_ASSETS_DIR = os.path.join(os.path.dirname(__file__), "zk_assets")
if os.path.isdir(ZK_ASSETS_DIR):
    app.mount("/zk", StaticFiles(directory=ZK_ASSETS_DIR), name="zk")

@app.get("/")
def read_root():
    return {"message": "Verascope backend running"}
