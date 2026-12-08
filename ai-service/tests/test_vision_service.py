from __future__ import annotations

from io import BytesIO
from types import SimpleNamespace
from unittest.mock import AsyncMock

from fastapi.testclient import TestClient
from PIL import Image

from app import main


def encode_test_image() -> bytes:
    output = BytesIO()
    Image.new("RGB", (300, 300), (120, 80, 60)).save(output, format="JPEG")
    return output.getvalue()


def test_predict_sends_image_to_groq_and_returns_inconclusive_result(
    monkeypatch,
) -> None:
    monkeypatch.setattr(main, "SERVICE_KEY", "service-secret")
    monkeypatch.setattr(main, "GROQ_API_KEY", "groq-secret")
    create_completion = AsyncMock(
        return_value=SimpleNamespace(
            choices=[
                SimpleNamespace(
                    message=SimpleNamespace(content='{"label":"pigmented_spot"}')
                )
            ]
        )
    )
    fake_client = SimpleNamespace(
        chat=SimpleNamespace(
            completions=SimpleNamespace(create=create_completion),
        )
    )

    with TestClient(main.app) as client:
        main.app.state.groq_client = fake_client
        response = client.post(
            "/predict",
            headers={"X-AI-Service-Key": "service-secret"},
            files={"image": ("skin.jpg", encode_test_image(), "image/jpeg")},
        )

    assert response.status_code == 200
    result = response.json()
    assert result["label"] == "pigmented_spot"
    assert result["confidence"] is None
    assert result["uncertain"] is True
    assert result["topPredictions"] == []
    assert result["modelVersion"] == f"groq:{main.GROQ_MODEL}"

    request = create_completion.await_args.kwargs
    assert request["model"] == main.GROQ_MODEL
    image_url = request["messages"][1]["content"][1]["image_url"]["url"]
    assert image_url.startswith("data:image/jpeg;base64,")
