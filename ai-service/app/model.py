from __future__ import annotations

from pathlib import Path
from typing import Any

import torch
from torch import nn
from torchvision.models import MobileNet_V3_Small_Weights, mobilenet_v3_small

IMAGE_SIZE = 224
ARCHITECTURE = "mobilenet_v3_small"
MODEL_VERSION = "skin-finding-mobilenet-v3-small-v1"


def build_model(num_classes: int, pretrained: bool = False) -> nn.Module:
    if num_classes < 2:
        raise ValueError("The classifier requires at least two classes.")

    weights = MobileNet_V3_Small_Weights.DEFAULT if pretrained else None
    model = mobilenet_v3_small(weights=weights)
    final_layer = model.classifier[-1]
    if not isinstance(final_layer, nn.Linear):
        raise TypeError("Unexpected MobileNetV3-Small classifier layout.")
    model.classifier[-1] = nn.Linear(final_layer.in_features, num_classes)
    return model


def load_bundle(path: Path, device: torch.device) -> tuple[nn.Module, list[str], str]:
    if not path.is_file():
        raise FileNotFoundError(
            f"Model checkpoint not found at {path}. Train a model before starting inference."
        )

    checkpoint: dict[str, Any] = torch.load(path, map_location=device, weights_only=True)
    classes = checkpoint.get("classes")
    if not isinstance(classes, list) or len(classes) < 2 or not all(
        isinstance(label, str) for label in classes
    ):
        raise ValueError("Checkpoint is missing a valid class list.")
    if checkpoint.get("architecture") != ARCHITECTURE:
        raise ValueError("Checkpoint architecture is not supported.")

    model = build_model(len(classes))
    model.load_state_dict(checkpoint["state_dict"], strict=True)
    model.to(device)
    model.eval()
    version = checkpoint.get("model_version", MODEL_VERSION)
    return model, classes, str(version)
