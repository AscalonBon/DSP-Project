from __future__ import annotations

import hmac
import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import AsyncIterator

import torch
from fastapi import FastAPI, File, Header, HTTPException, UploadFile
from PIL import Image

from .model import load_bundle
from .preprocessing import image_transform, inspect_image

MAX_UPLOAD_BYTES = 15 * 1024 * 1024
UNCERTAIN_THRESHOLD = 0.60
MODEL_PATH = Path(os.getenv("MODEL_PATH", "artifacts/skin_finding_mobilenet_v3_small.pth"))
SERVICE_KEY = os.getenv("AI_SERVICE_API_KEY")
DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    if not SERVICE_KEY:
        raise RuntimeError("AI_SERVICE_API_KEY must be configured.")
    model, classes, version = load_bundle(MODEL_PATH, DEVICE)
    app.state.model = model
    app.state.classes = classes
    app.state.model_version = version
    app.state.transform = image_transform()
    app.state.device = DEVICE
    yield


app = FastAPI(
    title="DermaCare AI Service",
    version="1.0.0",
    description="Research-only skin-image classification. Not a diagnostic service.",
    lifespan=lifespan,
)


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "healthy"}


@app.post("/predict")
async def predict(
    image: UploadFile = File(...),
    x_ai_service_key: str | None = Header(default=None),
) -> dict[str, object]:
    if not SERVICE_KEY or not x_ai_service_key or not hmac.compare_digest(
        SERVICE_KEY, x_ai_service_key
    ):
        raise HTTPException(status_code=401, detail="Invalid AI service credentials.")

    payload = await image.read(MAX_UPLOAD_BYTES + 1)
    await image.close()
    if not payload:
        raise HTTPException(status_code=400, detail="The uploaded image is empty.")
    if len(payload) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Image exceeds the 15 MB limit.")

    try:
        decoded, quality_warnings = inspect_image(payload)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    tensor = app.state.transform(decoded).unsqueeze(0).to(app.state.device)
    with torch.inference_mode():
        probabilities = torch.softmax(app.state.model(tensor), dim=1)[0]
    count = min(3, len(app.state.classes))
    scores, indices = torch.topk(probabilities, k=count)
    top_predictions = [
        {"label": app.state.classes[int(index)], "confidence": float(score)}
        for score, index in zip(scores.cpu(), indices.cpu(), strict=True)
    ]
    confidence = top_predictions[0]["confidence"]
    return {
        "label": top_predictions[0]["label"],
        "confidence": confidence,
        "uncertain": confidence < UNCERTAIN_THRESHOLD or bool(quality_warnings),
        "qualityWarnings": quality_warnings,
        "topPredictions": top_predictions,
        "modelVersion": app.state.model_version,
        "disclaimer": "Experimental image classification only; this is not a diagnosis.",
    }
