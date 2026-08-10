"""
Send each image in a folder to an Ollama vision model and save the replies to a JSON file.

Setup
-----
1. Install and run Ollama:  https://ollama.com/download
2. Pull the model once (from a terminal):
       ollama pull gemma3:27b        # a real local vision model, or
       ollama pull gemma4:31b-cloud  # the model you named (see note at bottom)
3. Install the Python client:
       pip install ollama

Usage
-----
    python ollama_vision.py path/to/image_folder [path/to/output.json]
"""

import csv
import io
import json
import sys
from pathlib import Path

import ollama
from PIL import Image

from prompts import (
    note_time_extraction_prompt,
    note_time_extraction_schema,
    tomato_growth_stage_prompt_AG,
    tomato_growth_stage_schema,
    tomato_ripeness_count_prompt,
    tomato_ripeness_count_schema,
)

# Change this to whichever vision model you have pulled in Ollama.
MODEL = "gemma4:cloud"#"gemma4:31b-cloud"

# Ollama's default context window (4096 tokens) is too small once an image's
# vision tokens are added on top of the prompt text, so requests need a larger one.
NUM_CTX = 8192

IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".bmp", ".webp", ".JPG"}

def ask_with_bytes(
    image_bytes: bytes, prompt: str, model: str = MODEL, format=None
) -> str:
    response = ollama.chat(
        model=model,
        messages=[
            {
                "role": "user",
                "content": prompt,
                "images": [image_bytes],  # Ollama accepts bytes directly
            }
        ],
        format=format,
        options={"num_ctx": NUM_CTX},
    )
    return response["message"]["content"]

def process_image_bytes(image_bytes: bytes, model: str = MODEL) -> dict:
    prompt = tomato_growth_stage_prompt_AG()
    format = "json"

    try:
        answer = ask_with_bytes(image_bytes, prompt, model=model, format=format)
        return json.loads(_strip_code_fence(answer))
    except Exception as exc:
        return {"error": str(exc)}


def count_tomatoes_bytes(image_bytes: bytes, model: str = MODEL) -> dict:
    """Count raw/semi-ripe/ripe tomatoes in image bytes. See tomato_ripeness_count_prompt."""
    prompt = tomato_ripeness_count_prompt()
    format = "json"

    try:
        answer = ask_with_bytes(image_bytes, prompt, model=model, format=format)
        return json.loads(_strip_code_fence(answer))
    except Exception as exc:
        return {"error": str(exc)}


def ask_with_image(
    image_path: str, prompt: str, model: str = MODEL, format=None
) -> str:
    """Send `prompt` and the image at `image_path` to the model, return its text reply.

    `format` may be a JSON schema dict to have Ollama constrain the model's output
    to that structure (see https://ollama.com/blog/structured-outputs).
    """
    image_file = Path(image_path)
    if not image_file.is_file():
        raise FileNotFoundError(f"Image not found: {image_file}")

    response = ollama.chat(
        model=model,
        messages=[
            {
                "role": "user",
                "content": prompt,
                # The client reads the file and base64-encodes it for you.
                "images": [image_file]#[str(image_file)],
            }
        ],
        format=format,
        options={"num_ctx": NUM_CTX},
    )
    return response["message"]["content"]


def _strip_code_fence(text: str) -> str:
    """Strip a leading/trailing ```json ... ``` fence, if present, before JSON parsing."""
    text = text.strip()
    if text.startswith("```"):
        text = text[3:]
        if text.lower().startswith("json"):
            text = text[4:]
        text = text.rsplit("```", 1)[0]
    return text.strip()

def process_image(image_path_str: str, model: str = MODEL) -> dict:
    """Run the tomato growth stage prompt on a single image at `image_path_str`.

    Returns a dict containing the parsed JSON result, or an "error" entry
    if the request failed or the reply wasn't valid JSON.
    """
    image_path = Path(image_path_str)
    if not image_path.is_file():
        raise FileNotFoundError(f"Image file not found: {image_path}")

    if image_path.suffix.lower() not in IMAGE_EXTENSIONS:
        raise ValueError(f"Unsupported image file extension: {image_path.suffix}")

    prompt = tomato_growth_stage_prompt_AG()
    format = "json"

    print(f"Processing {image_path.name}...")
    try:
        answer = ask_with_image(image_path, prompt, model=model, format=format)
        return json.loads(_strip_code_fence(answer))
    except Exception as exc:
        return {"error": str(exc)}


def count_tomatoes(image_path_str: str, model: str = MODEL) -> dict:
    """Count raw/semi-ripe/ripe tomatoes in the image at `image_path_str`.

    Returns a dict with raw_count/semi_ripe_count/ripe_count/total_count/reasoning,
    or an "error" entry if the request failed or the reply wasn't valid JSON.
    """
    image_path = Path(image_path_str)
    if not image_path.is_file():
        raise FileNotFoundError(f"Image file not found: {image_path}")

    if image_path.suffix.lower() not in IMAGE_EXTENSIONS:
        raise ValueError(f"Unsupported image file extension: {image_path.suffix}")

    prompt = tomato_ripeness_count_prompt()
    format = "json"

    print(f"Processing {image_path.name}...")
    try:
        answer = ask_with_image(image_path, prompt, model=model, format=format)
        return json.loads(_strip_code_fence(answer))
    except Exception as exc:
        return {"error": str(exc)}


def process_folder(folder_path: str, model: str = MODEL) -> dict:
    """Run the tomato growth stage prompt on every image in `folder_path`.

    Returns a dict mapping each image filename to its parsed JSON result, or to
    an "error" entry if the request failed or the reply wasn't valid JSON.
    """
    folder = Path(folder_path)
    if not folder.is_dir():
        raise NotADirectoryError(f"Folder not found: {folder}")

    prompt = tomato_growth_stage_prompt_AG()
    format = "json"

    results = {}
    image_paths = sorted(
        p for p in folder.iterdir() if p.suffix.lower() in IMAGE_EXTENSIONS
    )
    for image_path in image_paths:
        print(f"Processing {image_path.name}...")
        try:
            answer = ask_with_image(str(image_path), prompt, model=model, format=format)
            results[image_path.name] = json.loads(_strip_code_fence(answer))
        except Exception as exc:  # noqa: BLE001 - keep going with the rest of the folder
            results[image_path.name] = {"error": str(exc)}

    return results


def extract_notes_and_times_to_csv(
    folder_path: str, csv_path: str, model: str = MODEL
) -> None:
    """Extract the Note/Time overlay from every image in `folder_path` and write it to a CSV.

    Each image is first sent to the model with `note_time_extraction_prompt()` to get a
    JSON object of the form {"Note": ..., "Time": ...}, which is then flattened into a
    row of the output CSV (columns: filename, Note, Time, error).
    """
    folder = Path(folder_path)
    if not folder.is_dir():
        raise NotADirectoryError(f"Folder not found: {folder}")

    prompt = note_time_extraction_prompt()
    format = "json"

    image_paths = sorted(
        p for p in folder.iterdir() if p.suffix.lower() in IMAGE_EXTENSIONS
    )

    with open(csv_path, "w", newline="") as csv_file:
        writer = csv.DictWriter(csv_file, fieldnames=["filename", "Note", "Time", "error"])
        writer.writeheader()
        for image_path in image_paths:
            print(f"Processing {image_path.name}...")
            row = {"filename": image_path.name, "Note": "", "Time": "", "error": ""}
            try:
                answer = ask_with_image(str(image_path), prompt, model=model, format=format)
                data = json.loads(_strip_code_fence(answer))
                row["Note"] = data.get("Note", "")
                row["Time"] = data.get("Time", "")
            except Exception as exc:  # noqa: BLE001 - keep going with the rest of the folder
                row["error"] = str(exc)
            writer.writerow(row)

    print(f"Saved results for {len(image_paths)} image(s) to {csv_path}")


def main() -> None:
    if len(sys.argv) < 2:
        print("Usage: python ollama_vision.py <image_folder> [output_path] [--notes]")
        sys.exit(1)

    args = sys.argv[1:]
    notes_mode = "--notes" in args
    if notes_mode:
        args.remove("--notes")

    folder_path = args[0]
    folder_prefix = folder_path.split("\\")[-1].split(" ")[0]
    print("prefix: ", folder_prefix)

    if notes_mode:
        if len(args) > 1:
            output_path = Path(args[1])
        else:
            output_path = f".//output//labels_dap//{folder_prefix}_notes_times.csv"
        try:
            extract_notes_and_times_to_csv(folder_path, str(output_path))
        except Exception as exc:  # noqa: BLE001 - surface any client/model error to the user
            print(f"Error: {exc}")
            sys.exit(1)
        return

    if len(args) > 1:
        output_path_DIR = Path(args[1])
        output_path = Path(output_path_DIR) / f"{folder_prefix}_tomato_growth_stages.json"
    else:
        output_path = Path(folder_path) / f"{folder_prefix}_tomato_growth_stages.json"

    try:
        results = process_folder(folder_path)
    except Exception as exc:  # noqa: BLE001 - surface any client/model error to the user
        print(f"Error: {exc}")
        sys.exit(1)

    output_path.write_text(json.dumps(results, indent=2))
    print(f"Saved results for {len(results)} image(s) to {output_path}")


# if __name__ == "__main__":
#     # Replicates the exact image -> bytes -> process_image_bytes path used in inference.py's
#     # /process_image route, so Ollama's cloud/vision behavior can be tested in isolation.
#     image_path = sys.argv[1] if len(sys.argv) > 1 else "./test.JPG"
#     print(process_image(image_path))
#     print(count_tomatoes(image_path, model=MODEL))
#     image = Image.open(image_path).convert("RGB")
#     image = image.resize((400, 400))

#     ollama_byte_array = io.BytesIO()
#     image.save(ollama_byte_array, format="JPEG")
#     resized_bytes = ollama_byte_array.getvalue()

#     ollama_response = process_image_bytes(resized_bytes)
#     print("#########", ollama_response)

#     if "error" in ollama_response:
#         raise SystemExit(f"Ollama error: {ollama_response['error']}")

#     stages = ollama_response.get("growth_stages", [])
#     if len(stages) > 1:
#         result = stages[0]["growth_stage_name"] + ", " + stages[1]["growth_stage_name"]
#     elif len(stages) == 1:
#         result = stages[0]["growth_stage_name"]
#     else:
#         result = "Unknown"

#     print(result)
