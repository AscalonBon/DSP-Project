from __future__ import annotations

from io import BytesIO

import cv2
import numpy as np
from PIL import Image, ImageOps, UnidentifiedImageError
from torchvision import transforms

from .model import IMAGE_SIZE

MAX_IMAGE_PIXELS = 40_000_000
MIN_IMAGE_SIDE = 224
IMAGENET_MEAN = (0.485, 0.456, 0.406)
IMAGENET_STD = (0.229, 0.224, 0.225)


def image_transform() -> transforms.Compose:
    return transforms.Compose(
        [
            transforms.Resize((IMAGE_SIZE, IMAGE_SIZE)),
            transforms.ToTensor(),
            transforms.Normalize(IMAGENET_MEAN, IMAGENET_STD),
        ]
    )


def inspect_image(payload: bytes) -> tuple[Image.Image, list[str]]:
    try:
        with Image.open(BytesIO(payload)) as source:
            width, height = source.size
            if width <= 0 or height <= 0 or width * height > MAX_IMAGE_PIXELS:
                raise ValueError("Image dimensions are too large to process.")
            if min(width, height) < MIN_IMAGE_SIDE:
                raise ValueError(
                    f"Image is too small. Each side must be at least {MIN_IMAGE_SIDE}px."
                )
            image = ImageOps.exif_transpose(source).convert("RGB")
    except UnidentifiedImageError as exc:
        raise ValueError("The uploaded file is not a supported image.") from exc
    except OSError as exc:
        raise ValueError("The uploaded image could not be decoded.") from exc

    rgb = np.asarray(image)
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    scale = 256 / max(gray.shape)
    resized = cv2.resize(
        gray,
        (max(8, round(gray.shape[1] * scale)), max(8, round(gray.shape[0] * scale))),
        interpolation=cv2.INTER_AREA,
    )
    brightness = float(np.mean(resized))
    sharpness = float(cv2.Laplacian(resized, cv2.CV_32F).var())

    warnings = []
    if brightness < 60:
        warnings.append("The photo is quite dark.")
    elif brightness > 220:
        warnings.append("The photo may be overexposed.")
    if sharpness < 15:
        warnings.append("The photo may be out of focus.")
    return image, warnings
