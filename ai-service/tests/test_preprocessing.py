from io import BytesIO

import numpy as np
import pytest
from PIL import Image

from app.preprocessing import inspect_image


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
