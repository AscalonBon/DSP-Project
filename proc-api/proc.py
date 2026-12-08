import hmac
import json
import os
import random

from fastapi import FastAPI, Header, HTTPException


RESPONSES = [
    {
        "topic": "Acne",
        "response": (
            "Acne is a common skin condition that can cause blackheads, whiteheads, "
            "and inflamed blemishes. It often develops when hair follicles become "
            "clogged with oil and dead skin cells."
        ),
    },
    {
        "topic": "Eczema",
        "response": (
            "Eczema describes a group of conditions that can cause dry, itchy, or "
            "inflamed skin. Symptoms and triggers vary from person to person."
        ),
    },
    {
        "topic": "Contact dermatitis",
        "response": (
            "Contact dermatitis is skin irritation that can occur after contact with "
            "an irritant or allergen. It may cause redness, itching, or swelling."
        ),
    },
    {
        "topic": "Rosacea",
        "response": (
            "Rosacea is a long-term skin condition often associated with facial "
            "redness, visible blood vessels, or bumps. Its pattern can vary."
        ),
    },
    {
        "topic": "Psoriasis",
        "response": (
            "Psoriasis is a chronic inflammatory skin condition that can cause "
            "raised, scaly patches. It may affect different areas and vary over time."
        ),
    },
    {
        "topic": "Hives",
        "response": (
            "Hives, also called urticaria, are raised, often itchy welts that can "
            "appear on the skin. They can have many triggers, and episodes vary."
        ),
    },
    {
        "topic": "Folliculitis",
        "response": (
            "Folliculitis is inflammation of hair follicles. It can appear as small "
            "bumps and may be associated with irritation, bacteria, or other factors."
        ),
    },
    {
        "topic": "Dry skin",
        "response": (
            "Dry skin may feel rough, tight, or flaky. Weather, frequent washing, "
            "and some skincare products can contribute."
        ),
    },
]

DEMO_PROCESSOR_API_KEY = os.getenv("DEMO_PROCESSOR_API_KEY")
app = FastAPI(title="DermaCare Demo Analyzer", docs_url=None, redoc_url=None)


def random_response():
    selected = random.SystemRandom().choice(RESPONSES)
    return {
        "label": "unable_to_assess",
        "confidence": None,
        "uncertain": True,
        "qualityWarnings": ["Demo mode: the uploaded image was not analyzed."],
        "topPredictions": [],
        "modelVersion": "demo-random-v1",
        "demoTopic": selected["topic"],
        "demoResponse": selected["response"],
    }


@app.get("/health")
async def health():
    return {"status": "healthy"}


@app.post("/predict")
async def predict(
    processor_key: str | None = Header(default=None, alias="X-Demo-Processor-Key"),
):
    if not DEMO_PROCESSOR_API_KEY or not processor_key or not hmac.compare_digest(
        DEMO_PROCESSOR_API_KEY, processor_key
    ):
        raise HTTPException(status_code=401, detail="Invalid demo processor credentials.")
    return random_response()


if __name__ == "__main__":
    print(json.dumps(random_response()))
