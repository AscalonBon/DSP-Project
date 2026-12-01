from __future__ import annotations

import base64
import hmac
import os
from contextlib import asynccontextmanager
from typing import AsyncIterator

from fastapi import FastAPI, File, Header, HTTPException, UploadFile
from groq import AsyncGroq, GroqError

from .preprocessing import inspect_image
from .vision import encode_vision_image, parse_vision_label

MAX_UPLOAD_BYTES = 15 * 1024 * 1024
SERVICE_KEY = os.getenv("AI_SERVICE_API_KEY")
GROQ_API_KEY = os.getenv("GROQ_API_KEY")
GROQ_MODEL = os.getenv("GROQ_MODEL", "qwen/qwen3.8-27b")


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    if not SERVICE_KEY:
        raise RuntimeError("AI_SERVICE_API_KEY must be configured.")
    if not GROQ_API_KEY:
        raise RuntimeError("GROQ_API_KEY must be configured.")

    client = AsyncGroq(api_key=GROQ_API_KEY)
    app.state.groq_client = client
    try:
        yield
    finally:
        await client.close()


app = FastAPI(
    title="DermaCare AI Service",
    version="1.0.0",
    description="Research-only visual skin feature description. Not a diagnostic service.",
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

    encoded_image = base64.b64encode(encode_vision_image(decoded)).decode("ascii")
    try:
        completion = await app.state.groq_client.chat.completions.create(
            model=GROQ_MODEL,
            messages=[
                {
                    "role": "system",
                    "content": (
                        "You are describing visible skin features for an informational "
                        "website, not diagnosing. Choose exactly one allowed label based "
                        "only on visible appearance. Do not name diseases, infer causes, "
                        "estimate risk, or recommend treatment. If the image is not a "
                        "clear view of skin, choose unable_to_assess. Return a JSON object "
                        'with one string field, "label". Allowed labels: small_bumps, '
                        "red_or_irritated_area, dry_or_scaly_area, pigmented_spot, "
                        "light_or_dark_patch, other_visible_skin_change, unable_to_assess."
                    ),
                },
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "text",
                            "text": "Select the single best allowed visual label for this image.",
                        },
                        {
                            "type": "image_url",
                            "image_url": {"url": f"data:image/jpeg;base64,{encoded_image}"},
                        },
                    ],
                },
            ],
            temperature=0,
            max_completion_tokens=100,
            response_format={"type": "json_object"},
        )
    except GroqError as exc:
        raise HTTPException(
            status_code=502, detail="The vision analysis provider request failed."
        ) from exc

    message = completion.choices[0].message.content if completion.choices else None
    try:
        label = parse_vision_label(message)
    except ValueError as exc:
        raise HTTPException(
            status_code=502, detail="The vision provider returned an invalid response."
        ) from exc

    return {
        "label": label,
        "confidence": None,
        "uncertain": True,
        "qualityWarnings": quality_warnings,
        "topPredictions": [],
        "modelVersion": f"groq:{GROQ_MODEL}",
        "disclaimer": (
            "Experimental visual description only; this is not a diagnosis. "
            "The result is inconclusive and must not guide treatment decisions."
        ),
    }
