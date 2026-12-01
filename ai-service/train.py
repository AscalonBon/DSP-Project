from __future__ import annotations

import argparse
import json
import random
from collections import Counter, defaultdict
from pathlib import Path
from typing import Iterable

import numpy as np
import torch
from torch import nn
from torch.utils.data import DataLoader, Subset, WeightedRandomSampler
from torchvision import datasets, transforms

from app.model import (
    ARCHITECTURE,
    IMAGE_SIZE,
    MODEL_VERSION,
    build_model,
)
from app.preprocessing import IMAGENET_MEAN, IMAGENET_STD


def find_splits(data_root: Path) -> tuple[Path, Path]:
    candidates = [data_root / "train"]
    candidates.extend(path for path in data_root.rglob("train") if path.is_dir())
    for train_dir in candidates:
        test_dir = train_dir.parent / "test"
        if train_dir.is_dir() and test_dir.is_dir():
            return train_dir, test_dir
    raise FileNotFoundError(
        f"Could not find sibling train/ and test/ class folders under {data_root}."
    )


def stratified_indices(
    targets: Iterable[int], validation_fraction: float, seed: int
) -> tuple[list[int], list[int]]:
    grouped: dict[int, list[int]] = defaultdict(list)
    for index, target in enumerate(targets):
        grouped[int(target)].append(index)

    rng = random.Random(seed)
    training_indices: list[int] = []
    validation_indices: list[int] = []
    for label, indices in sorted(grouped.items()):
        if len(indices) < 2:
            raise ValueError(
                f"Class index {label} has fewer than two training images; "
                "a stratified validation split is not possible."
            )
        rng.shuffle(indices)
        validation_count = max(1, round(len(indices) * validation_fraction))
        validation_count = min(validation_count, len(indices) - 1)
        validation_indices.extend(indices[:validation_count])
        training_indices.extend(indices[validation_count:])
    return training_indices, validation_indices


def evaluate(
    model: nn.Module, loader: DataLoader, device: torch.device, class_count: int
) -> dict[str, float]:
    model.eval()
    confusion = torch.zeros((class_count, class_count), dtype=torch.long)
    with torch.inference_mode():
        for images, labels in loader:
            predictions = model(images.to(device)).argmax(dim=1).cpu()
            for expected, predicted in zip(labels, predictions, strict=True):
                confusion[int(expected), int(predicted)] += 1

    total = int(confusion.sum())
    if not total:
        raise ValueError("Cannot evaluate an empty dataset.")
    recalls = []
    for class_index in range(class_count):
        support = int(confusion[class_index].sum())
        if support:
            recalls.append(
                float(confusion[class_index, class_index]) / support
            )
    return {
        "accuracy": float(confusion.diag().sum()) / total,
        "macro_recall": sum(recalls) / len(recalls),
        "samples": float(total),
    }


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Train a small, experimental skin-image classifier."
    )
    parser.add_argument("--data-dir", type=Path, required=True)
    parser.add_argument(
        "--output",
        type=Path,
        default=Path("artifacts/skin_finding_mobilenet_v3_small.pth"),
    )
    parser.add_argument("--epochs", type=int, default=5)
    parser.add_argument("--batch-size", type=int, default=32)
    parser.add_argument("--learning-rate", type=float, default=0.0001)
    parser.add_argument("--workers", type=int, default=0)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--scratch", action="store_true")
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    if args.epochs < 1 or args.batch_size < 1 or args.workers < 0:
        raise ValueError("Epochs and batch size must be positive; workers cannot be negative.")
    random.seed(args.seed)
    np.random.seed(args.seed)
    torch.manual_seed(args.seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(args.seed)

    train_dir, test_dir = find_splits(args.data_dir)
    train_transform = transforms.Compose(
        [
            transforms.Resize((IMAGE_SIZE, IMAGE_SIZE)),
            transforms.RandomHorizontalFlip(),
            transforms.RandomRotation(10),
            transforms.ToTensor(),
            transforms.Normalize(IMAGENET_MEAN, IMAGENET_STD),
        ]
    )
    evaluation_transform = transforms.Compose(
        [
            transforms.Resize((IMAGE_SIZE, IMAGE_SIZE)),
            transforms.ToTensor(),
            transforms.Normalize(IMAGENET_MEAN, IMAGENET_STD),
        ]
    )
    training_data = datasets.ImageFolder(train_dir, transform=train_transform)
    validation_data = datasets.ImageFolder(train_dir, transform=evaluation_transform)
    test_data = datasets.ImageFolder(test_dir, transform=evaluation_transform)
    if training_data.class_to_idx != test_data.class_to_idx:
        raise ValueError("Train and test folders do not contain the same class names.")
    if len(training_data.classes) < 2:
        raise ValueError("The dataset must contain at least two class folders.")

    train_indices, validation_indices = stratified_indices(
        training_data.targets, validation_fraction=0.15, seed=args.seed
    )
    class_counts = Counter(training_data.targets[index] for index in train_indices)
    sample_weights = [
        1.0 / class_counts[training_data.targets[index]] for index in train_indices
    ]
    sampler = WeightedRandomSampler(
        sample_weights, num_samples=len(sample_weights), replacement=True
    )
    train_loader = DataLoader(
        Subset(training_data, train_indices),
        batch_size=args.batch_size,
        sampler=sampler,
        num_workers=args.workers,
    )
    validation_loader = DataLoader(
        Subset(validation_data, validation_indices),
        batch_size=args.batch_size,
        shuffle=False,
        num_workers=args.workers,
    )
    test_loader = DataLoader(
        test_data,
        batch_size=args.batch_size,
        shuffle=False,
        num_workers=args.workers,
    )

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model = build_model(len(training_data.classes), pretrained=not args.scratch).to(device)
    optimizer = torch.optim.AdamW(
        model.parameters(), lr=args.learning_rate, weight_decay=0.0001
    )
    criterion = nn.CrossEntropyLoss()
    best_accuracy = -1.0
    args.output.parent.mkdir(parents=True, exist_ok=True)

    for epoch in range(1, args.epochs + 1):
        model.train()
        running_loss = 0.0
        samples = 0
        for images, labels in train_loader:
            images, labels = images.to(device), labels.to(device)
            optimizer.zero_grad(set_to_none=True)
            loss = criterion(model(images), labels)
            loss.backward()
            optimizer.step()
            running_loss += loss.item() * labels.size(0)
            samples += labels.size(0)

        validation_metrics = evaluate(
            model, validation_loader, device, len(training_data.classes)
        )
        print(
            f"epoch={epoch}/{args.epochs} "
            f"train_loss={running_loss / samples:.4f} "
            f"validation_accuracy={validation_metrics['accuracy']:.4f} "
            f"validation_macro_recall={validation_metrics['macro_recall']:.4f}"
        )
        if validation_metrics["accuracy"] > best_accuracy:
            best_accuracy = validation_metrics["accuracy"]
            torch.save(
                {
                    "architecture": ARCHITECTURE,
                    "model_version": MODEL_VERSION,
                    "image_size": IMAGE_SIZE,
                    "classes": training_data.classes,
                    "state_dict": model.state_dict(),
                },
                args.output,
            )

    checkpoint = torch.load(args.output, map_location=device, weights_only=True)
    model.load_state_dict(checkpoint["state_dict"], strict=True)
    test_metrics = evaluate(model, test_loader, device, len(training_data.classes))
    metrics_path = args.output.with_suffix(".metrics.json")
    metrics_path.write_text(
        json.dumps(
            {
                "model_version": MODEL_VERSION,
                "classes": training_data.classes,
                "validation_accuracy": best_accuracy,
                "test": test_metrics,
            },
            indent=2,
        ),
        encoding="utf-8",
    )
    print(f"saved_model={args.output}")
    print(f"test_metrics={json.dumps(test_metrics)}")


if __name__ == "__main__":
    main()
