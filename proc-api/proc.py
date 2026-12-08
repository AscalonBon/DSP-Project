import hmac
import json
import os
import random

from fastapi import FastAPI, Header, HTTPException


RESPONSES = [
    {
        "topic": "Acne",
        "response": (
            "Acne is a common skin concern involving clogged pores and blemishes. "
            "Many different concerns can look similar; this demo cannot tell whether "
            "a person has acne."
        ),
    },
    {
        "topic": "Eczema",
        "response": (
            "Eczema is a group of conditions that can involve dry, itchy or inflamed "
            "skin. A clinician can assess a specific skin concern; this demo cannot."
        ),
    },
    {
        "topic": "Contact dermatitis",
        "response": (
            "Contact dermatitis can occur after skin touches an irritant or allergen, "
            "but similar-looking changes can have other causes. This demo cannot "
            "identify the cause of a skin concern."
        ),
    },
    {
        "topic": "Rosacea",
        "response": (
            "Rosacea is a skin condition that may involve facial redness or bumps. "
            "Other concerns can look similar, so this random demo response cannot "
            "identify rosacea."
        ),
    },
    {
        "topic": "Psoriasis",
        "response": (
            "Psoriasis is a long-term skin condition that may cause raised, scaly "
            "patches. Its appearance varies; this demo cannot determine whether "
            "someone has psoriasis."
        ),
    },
    {
        "topic": "Hives",
        "response": (
            "Hives are raised areas that may itch and can have many possible triggers. "
            "This demo cannot identify a rash or its cause."
        ),
    },
    {
        "topic": "Folliculitis",
        "response": (
            "Folliculitis describes inflammation around hair follicles and can have "
            "different causes. This demo cannot tell whether a skin concern is "
            "folliculitis."
        ),
    },
    {
        "topic": "Dry skin",
        "response": (
            "Dry skin can feel rough, tight or flaky and may have many causes. "
            "This randomly selected demo response does not assess anyone's skin."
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
        "disclaimer": (
            "SIMULATED DEMO ONLY: this topic was selected at random and is not based "
            "on the uploaded photo. It is not a diagnosis or personalized health advice."
        ),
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
