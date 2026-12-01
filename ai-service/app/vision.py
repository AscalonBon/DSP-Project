from __future__ import annotations

import json
from io import BytesIO

from PIL import Image

MAX_VISION_IMAGE_SIDE = 2048
ALLOWED_LABELS = {
    "small_bumps",
    "red_or_irritated_area",
    "dry_or_scaly_area",
    "pigmented_spot",
    "light_or_dark_patch",
    "other_visible_skin_change",
    "unable_to_assess",
}


def encode_vision_image(image: Image.Image) -> bytes:
    image = image.copy()
    image.thumbnail(
        (MAX_VISION_IMAGE_SIDE, MAX_VISION_IMAGE_SIDE),
        Image.Resampling.LANCZOS,
    )
    output = BytesIO()
    image.save(output, format="JPEG", quality=90, optimize=True)
    return output.getvalue()


def parse_vision_label(content: str | None) -> str:
    if not content:
        raise ValueError("Vision provider returned no content.")
    try:
        result = json.loads(content)
    except json.JSONDecodeError as exc:
        raise ValueError("Vision provider returned invalid JSON.") from exc
    if not isinstance(result, dict):
        raise ValueError("Vision provider response must be a JSON object.")

    label = result.get("label")
    if not isinstance(label, str) or label not in ALLOWED_LABELS:
        raise ValueError("Vision provider returned an unsupported label.")
    return label
