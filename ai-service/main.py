import os
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from classifier import classify_incident
from duplicate_detector import detect_duplicates
from priority_engine import compute_priority
from schemas import (
    ClassifyRequest,
    ClassifyResponse,
    DuplicateCheckRequest,
    DuplicateCheckResponse,
    PriorityRequest,
    PriorityResponse,
)

load_dotenv()

app = FastAPI(
    title="EcoTrack AI Microservice",
    description="Multimodal Gemini environmental classification, duplicate detection, and deterministic priority engine.",
    version="1.0.0",
)

allowed_origins = [
    origin.strip()
    for origin in (os.getenv("ALLOWED_ORIGINS") or "http://localhost:3000,http://localhost:5000").split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)


@app.get("/health")
def health_check():
    gemini_configured = bool(
        (os.getenv("GEMINI_API_KEY") or "").strip()
        and os.getenv("GEMINI_API_KEY") != "MY_GEMINI_API_KEY"
    )
    return {
        "status": "ok",
        "service": "ecotrack-ai-service",
        "gemini_configured": gemini_configured,
        "model": os.getenv("GEMINI_MODEL", "gemini-4-hydrogen"),
    }


@app.post("/ai/classify", response_model=ClassifyResponse)
def ai_classify(payload: ClassifyRequest) -> ClassifyResponse:
    return classify_incident(payload)


@app.post("/ai/duplicates", response_model=DuplicateCheckResponse)
def ai_duplicates(payload: DuplicateCheckRequest) -> DuplicateCheckResponse:
    return detect_duplicates(payload)


@app.post("/ai/priority", response_model=PriorityResponse)
def ai_priority(payload: PriorityRequest) -> PriorityResponse:
    return compute_priority(payload)
