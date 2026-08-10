from pathlib import Path
import base64
import tempfile

import cv2
import torch
import torchvision.ops as ops
import groundingdino

from groundingdino.util.inference import (
    load_model,
    load_image,
    predict,
)


GROUNDING_CONFIG = str(
    Path(groundingdino.__file__).parent
    / "config"
    / "GroundingDINO_SwinT_OGC.py"
)

GROUNDING_WEIGHTS = "weights/groundingdino_swint_ogc.pth"

MODEL = load_model(
    GROUNDING_CONFIG,
    GROUNDING_WEIGHTS,
    device="cpu",
)

TEXT_PROMPT = "red ripe tomato"

BOX_THRESHOLD = 0.35
TEXT_THRESHOLD = 0.25
NMS_THRESHOLD = 0.45


def detect_tomatoes(image_path):

    output = cv2.imread(image_path)

    if output is None:
        raise ValueError(f"Could not read image: {image_path}")

    output = cv2.resize(
        output,
        (400, 400),
        interpolation=cv2.INTER_AREA,
    )

    with tempfile.NamedTemporaryFile(suffix=".jpg", delete=False) as f:
        temp_path = f.name

    cv2.imwrite(temp_path, output)

    _, image = load_image(temp_path)

    boxes, logits, _ = predict(
        model=MODEL,
        image=image,
        caption=TEXT_PROMPT,
        box_threshold=BOX_THRESHOLD,
        text_threshold=TEXT_THRESHOLD,
        device="cpu",
    )

    H, W = 400, 400

    boxes_xyxy = []

    for box in boxes:

        cx, cy, bw, bh = box.tolist()

        x1 = (cx - bw / 2) * W
        y1 = (cy - bh / 2) * H
        x2 = (cx + bw / 2) * W
        y2 = (cy + bh / 2) * H

        boxes_xyxy.append([x1, y1, x2, y2])

    if len(boxes_xyxy) == 0:

        cv2.putText(
            output,
            f"Tomatoes: {0}",
            (20, 40),
            cv2.FONT_HERSHEY_SIMPLEX,
            1,
            (255, 0, 0),
            2,
        )

        success, buffer = cv2.imencode(".jpg", output)

        if not success:
            raise RuntimeError("Failed to encode image.")

        encoded = base64.b64encode(buffer).decode("utf-8")

        return {
            "image": encoded,
            "boxes": [],
            "box_count": 0,
        }

    boxes_xyxy = torch.tensor(boxes_xyxy, dtype=torch.float32)

    keep = ops.nms(
        boxes_xyxy,
        logits,
        NMS_THRESHOLD,
    )

    boxes_xyxy = boxes_xyxy[keep]
    logits = logits[keep]

    boxes_detected = []

    for i, (box, score) in enumerate(zip(boxes_xyxy, logits), start=1):

        x1, y1, x2, y2 = box.tolist()

        boxes_detected.append({
            "id": i,
            "confidence": float(score),
            "coordinate1": [float(x1), float(y1)],
            "coordinate2": [float(x2), float(y2)],
        })

        cv2.rectangle(
            output,
            (int(x1), int(y1)),
            (int(x2), int(y2)),
            (0, 255, 0),
            2,
        )

        cv2.putText(
            output,
            str(i),
            (int(x1), max(25, int(y1) - 5)),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.8,
            (0, 0, 255),
            2,
        )

    cv2.putText(
        output,
        f"Tomatoes: {len(boxes_detected)}",
        (20, 40),
        cv2.FONT_HERSHEY_SIMPLEX,
        1,
        (255, 0, 0),
        2,
    )

    success, buffer = cv2.imencode(".jpg", output)

    if not success:
        raise RuntimeError("Failed to encode image.")

    encoded = base64.b64encode(buffer).decode("utf-8")

    return {
        "image": encoded,
        "boxes": boxes_detected,
        "box_count": len(boxes_detected),
    }


if __name__ == "__main__":

    import sys
    import numpy as np
    import os

    image_dir_path = sys.argv[1]
    out_dir_path = "out"

    for file in os.listdir(out_dir_path):
        os.remove(os.path.join(out_dir_path, file)) 

    for image_path in os.listdir(image_dir_path):
        
        print("Detecting tomatoes in image:", image_path)

        result = detect_tomatoes(image_path=os.path.join(image_dir_path, image_path))

        img_bytes = base64.b64decode(result["image"])
        img = cv2.imdecode(
            np.frombuffer(img_bytes, np.uint8),
            cv2.IMREAD_COLOR,
        )

        cv2.imwrite(os.path.join(out_dir_path, image_path), img)
