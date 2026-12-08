from io import BytesIO

import numpy as np
import pytest
from PIL import Image

from app.preprocessing import inspect_image
from app.vision import encode_vision_image, parse_vision_label


def encode_image(size: tuple[int, int], color: tuple[int, int, int]) -> bytes:
    output = BytesIO()
    Image.new("RGB", size, color).save(output, format="JPEG")
    return output.getvalue()


def test_inspect_image_reports_small_or_blurred_photo() -> None:
    decoded, warnings = inspect_image(encode_image((300, 300), (120, 120, 120)))

    assert decoded.size == (300, 300)
    assert "The photo may be out of focus." in warnings


def test_inspect_image_rejects_too_small_photo() -> None:
    with pytest.raises(ValueError, match="at least 224px"):
        inspect_image(encode_image((200, 300), (120, 120, 120)))


def test_inspect_image_rejects_corrupt_bytes() -> None:
    with pytest.raises(ValueError, match="not a supported image"):
        inspect_image(b"not an image")


def test_inspect_image_flags_dark_photo() -> None:
    pixels = np.zeros((300, 300, 3), dtype=np.uint8)
    output = BytesIO()
    Image.fromarray(pixels).save(output, format="PNG")

    _, warnings = inspect_image(output.getvalue())

    assert "The photo is quite dark." in warnings


def test_encode_vision_image_resizes_and_returns_jpeg() -> None:
    image = Image.new("RGB", (3000, 1500), (120, 120, 120))

    encoded = encode_vision_image(image)

    with Image.open(BytesIO(encoded)) as decoded:
        assert decoded.format == "JPEG"
        assert decoded.size == (2048, 1024)


def test_parse_vision_label_accepts_only_allowed_labels() -> None:
    assert parse_vision_label('{"label":"pigmented_spot"}') == "pigmented_spot"

    with pytest.raises(ValueError, match="unsupported label"):
        parse_vision_label('{"label":"melanoma"}')


def test_parse_vision_label_rejects_non_object_response() -> None:
    with pytest.raises(ValueError, match="JSON object"):
        parse_vision_label('["unable_to_assess"]')
