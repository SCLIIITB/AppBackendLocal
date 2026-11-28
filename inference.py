from flask import Flask, request, jsonify,send_file
from torchvision import transforms
from PIL import Image, ImageDraw, ImageOps, ExifTags
from ultralytics import YOLO
import io
import numpy as np
import cv2 as cv2
import base64
from flask_cors import CORS
from pymongo import MongoClient
import os
from dotenv import load_dotenv

load_dotenv()
import zipfile
import json
import cv2
import base64
import tempfile
import datetime
import functools
import hashlib
import hmac
import time
from bson import ObjectId
from Ollama import process_image_bytes as ollama_process_image_bytes
from Ollama import count_tomatoes_bytes as ollama_count_tomatoes_bytes
from estimateWeight import tomatoWeightEstimation
Known_distance_front = 75
Known_width_front = 15

def Focal_Length_Finder(measured_distance, real_width, width_in_rf_image):
    focal_length = (width_in_rf_image * measured_distance) / real_width
    return focal_length


def Distance_finder(Focal_Length, real_face_width, face_width_in_frame):
    distance = (real_face_width * Focal_Length)/face_width_in_frame
    return distance

app = Flask(__name__)
CORS(app)
MAX_DIMENSION = 200
client = MongoClient(os.getenv('MONGO_URI'))
db = client['test']
maize_collection = db['maizes']
tomato_collection = db['tomatoes']
sunflower_collection = db['sunflowers']

# ---------- Login check ----------
# The Node API signs logins as HS256 JWTs with JWT_SECRET_KEY; verify them the same
# way here (standard library only). The admin login carries role "admin".

def _b64url_decode(part):
    return base64.urlsafe_b64decode(part + '=' * (-len(part) % 4))


def verify_token(token):
    """Returns the token's payload if it is valid and not expired, otherwise None."""
    secret = (os.getenv('JWT_SECRET_KEY') or '').strip().encode()
    if not secret or not token:
        return None
    try:
        header_b64, payload_b64, signature_b64 = token.split('.')
        header = json.loads(_b64url_decode(header_b64))
        if header.get('alg') != 'HS256':
            return None
        expected = hmac.new(secret, f'{header_b64}.{payload_b64}'.encode(), hashlib.sha256).digest()
        if not hmac.compare_digest(expected, _b64url_decode(signature_b64)):
            return None
        payload = json.loads(_b64url_decode(payload_b64))
        if 'exp' in payload and time.time() > float(payload['exp']):
            return None
        return payload
    except Exception:
        return None


def current_login():
    auth = request.headers.get('Authorization', '')
    return verify_token(auth[7:]) if auth.startswith('Bearer ') else None


def require_login(admin_only=False):
    def decorator(view):
        @functools.wraps(view)
        def wrapper(*args, **kwargs):
            login = current_login()
            if login is None:
                return jsonify({'error': 'Authentication required'}), 401
            if admin_only and login.get('role') != 'admin':
                return jsonify({'error': 'Admin access only'}), 403
            return view(*args, **kwargs)
        return wrapper
    return decorator



@app.route('/download-sunflower', methods=['GET'])
@require_login(admin_only=True)
def download_sunflower_folder():
    try:
        temp_dir = 'temp_sunflower_folder'
        if not os.path.exists(temp_dir):
            os.makedirs(temp_dir)

        sunflower_records = sunflower_collection.find()


        for record in sunflower_records:
            sample_id = str(record.get('sampleid', 'unknown_sample'))
            sample_folder = os.path.join(temp_dir, sample_id)
            os.makedirs(sample_folder, exist_ok=True)


            growth_stages = ['vegetative', 'flowerinitiation', 'grainfillinig', 'harvest', 'physiological']


            record_copy = {key: value for key, value in record.items() if key not in growth_stages}
            for stage in growth_stages:
                if stage in record:
                    stage_data = record[stage]


                    images = ['image1Url', 'image2Url', 'image3Url']
                    for img_key in images:
                        if img_key in stage_data:
                            img_data = stage_data[img_key]
                            if img_data:
                                image_data_decoded = base64.b64decode(img_data)
                                image_path = os.path.join(sample_folder, f"{stage}_{img_key}.jpg")
                                with open(image_path, 'wb') as img_file:
                                    img_file.write(image_data_decoded)


                    for img_key in images:
                        stage_data.pop(img_key, None)


            json_file_path = os.path.join(sample_folder, f"{sample_id}.json")
            with open(json_file_path, 'w') as json_file:
                json.dump(record_copy, json_file, default=str, indent=4)


        zip_path = f"{temp_dir}.zip"
        with zipfile.ZipFile(zip_path, 'w') as zipf:
            for root, dirs, files in os.walk(temp_dir):
                for file in files:
                    file_path = os.path.join(root, file)
                    zipf.write(file_path, arcname=os.path.relpath(file_path, temp_dir))


        for root, dirs, files in os.walk(temp_dir, topdown=False):
            for file in files:
                os.remove(os.path.join(root, file))
            for dir in dirs:
                os.rmdir(os.path.join(root, dir))
        os.rmdir(temp_dir)

        return send_file(zip_path, as_attachment=True, download_name='sunflower_folder.zip')

    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/download-maize', methods=['GET'])
@require_login(admin_only=True)
def download_maize_folder():
    try:
        temp_dir = 'temp_maize_folder'
        if not os.path.exists(temp_dir):
            os.makedirs(temp_dir)

        maize_records = maize_collection.find()

        for record in maize_records:
            sample_id = record.get('sampleid', 'unknown_sample')
            sample_folder = os.path.join(temp_dir, sample_id)
            os.makedirs(sample_folder, exist_ok=True)
            record_copy = {key: value for key, value in record.items()}
            stages = ['kneeheight', 'tassellingstage', 'grainfilling', 'harvest', 'physiological']
            for stage in stages:
                if stage in record and 'image3Url' in record[stage]:
                    stage_images = record[stage]['image3Url']
                    for idx, image_data in enumerate(stage_images, start=1):
                        image_data_decoded = base64.b64decode(image_data)
                        image_path = os.path.join(sample_folder, f"{stage}_{idx}.jpg")
                        with open(image_path, 'wb') as img_file:
                            img_file.write(image_data_decoded)

                    record_copy[stage].pop('image3Url', None)


            json_file_path = os.path.join(sample_folder, f"{sample_id}.json")
            with open(json_file_path, 'w') as json_file:
                json.dump(record_copy, json_file, default=str, indent=4)


        zip_path = f"{temp_dir}.zip"
        with zipfile.ZipFile(zip_path, 'w') as zipf:
            for root, dirs, files in os.walk(temp_dir):
                for file in files:
                    file_path = os.path.join(root, file)
                    zipf.write(file_path, arcname=os.path.relpath(file_path, temp_dir))

        for root, dirs, files in os.walk(temp_dir, topdown=False):
            for file in files:
                os.remove(os.path.join(root, file))
            for dir in dirs:
                os.rmdir(os.path.join(root, dir))
        os.rmdir(temp_dir)
        return send_file(zip_path, as_attachment=True, download_name='maize_folder.zip')

    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/download-tomato', methods=['GET'])
@require_login(admin_only=True)
def download_tomato_folder():
    try:
        temp_dir = 'temp_tomato_folder'
        if not os.path.exists(temp_dir):
            os.makedirs(temp_dir)

        tomato_records = tomato_collection.find()

        for record in tomato_records:
            sample_id = str(record.get('sampleid', 'unknown_sample'))
            dap_data = record.get('dapData', [])

            for dap_entry in dap_data:
                selectedgp = str(dap_entry.get('selectedgp', 'unknown_gp'))
                selectedgp_folder = os.path.join(temp_dir, selectedgp)
                os.makedirs(selectedgp_folder, exist_ok=True)

                sample_folder = os.path.join(selectedgp_folder, sample_id)
                os.makedirs(sample_folder, exist_ok=True)


                images = ['image1Url', 'image2Url', 'image3Url']
                for img_key in images:
                    if img_key in dap_entry:
                        img_data = dap_entry[img_key]
                        if img_data:
                            image_data_decoded = base64.b64decode(img_data)
                            image_path = os.path.join(sample_folder, f"{img_key}.jpg")
                            with open(image_path, 'wb') as img_file:
                                img_file.write(image_data_decoded)

                # Save JSON excluding image data
                dap_entry_copy = {key: value for key, value in dap_entry.items() if key not in images}
                json_file_path = os.path.join(sample_folder, f"{sample_id}_{selectedgp}.json")
                with open(json_file_path, 'w') as json_file:
                    json.dump(dap_entry_copy, json_file, default=str, indent=4)

        zip_path = f"{temp_dir}.zip"
        with zipfile.ZipFile(zip_path, 'w') as zipf:
            for root, dirs, files in os.walk(temp_dir):
                for file in files:
                    file_path = os.path.join(root, file)
                    zipf.write(file_path, arcname=os.path.relpath(file_path, temp_dir))

        for root, dirs, files in os.walk(temp_dir, topdown=False):
            for file in files:
                os.remove(os.path.join(root, file))
            for dir in dirs:
                os.rmdir(os.path.join(root, dir))
        os.rmdir(temp_dir)

        return send_file(zip_path, as_attachment=True, download_name='tomato_folder.zip')

    except Exception as e:
        return jsonify({'error': str(e)}), 500

# Global YOLO model initialization (loaded once at startup)
yolo_model = None
try:
    if os.path.exists('best.pt'):
        yolo_model = YOLO('best.pt')
        print("YOLO model loaded successfully.")
    else:
        print("Warning: best.pt model file not found!")
except Exception as e:
    print(f"Error loading YOLO model: {e}")


def get_yolo():
    global yolo_model
    if yolo_model is None and os.path.exists('best.pt'):
        yolo_model = YOLO('best.pt')
    return yolo_model


# ---------- Image helpers ----------

def decode_base64_image(base64_str):
    """Base64 text (optionally a data: URI) -> raw bytes, or None if it can't be decoded."""
    if not isinstance(base64_str, str) or not base64_str.strip():
        return None
    if ',' in base64_str:
        base64_str = base64_str.split(',', 1)[1]
    base64_str = base64_str.replace('\n', '').replace('\r', '').replace(' ', '+')
    base64_str += '=' * (-len(base64_str) % 4)
    try:
        return base64.b64decode(base64_str, validate=False)
    except Exception as err:
        print(f"Base64 decoding failed: {err}")
        return None


def open_image(raw_bytes):
    """Raw bytes -> RGB PIL image (EXIF rotation applied), or None."""
    if not raw_bytes:
        return None
    try:
        img_pil = Image.open(io.BytesIO(raw_bytes))
        img_pil = ImageOps.exif_transpose(img_pil)
        return img_pil.convert("RGB")
    except Exception as pil_err:
        print(f"PIL Image.open failed: {pil_err}. Trying OpenCV fallback...")
    try:
        cv_img = cv2.imdecode(np.frombuffer(raw_bytes, np.uint8), cv2.IMREAD_COLOR)
        if cv_img is not None:
            return Image.fromarray(cv2.cvtColor(cv_img, cv2.COLOR_BGR2RGB))
    except Exception as cv_err:
        print(f"OpenCV decoding failed: {cv_err}")
    return None


def detect_plants(image):
    """Runs YOLO on a 400x400 RGB image. Returns the list of boxes found."""
    model = get_yolo()
    if model is None:
        raise RuntimeError("YOLO model best.pt not found on server.")
    result = model(cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR))
    boxes = []
    for box in result[0].boxes:
        x1, y1, x2, y2 = (int(c) for c in box.xyxy[0].tolist())
        conf = float(box.conf[0]) if hasattr(box, 'conf') and len(box.conf) > 0 else 1.0
        boxes.append({"coordinate1": [x1, y1], "coordinate2": [x2, y2], "confidence": round(conf, 2)})
    return boxes


def to_jpeg(image):
    buf = io.BytesIO()
    image.save(buf, format='JPEG')
    return buf.getvalue()


@app.route('/')
def hello_world():
    return 'Hello, world!'


# Plant detection for data collection: YOLO only, for every logged-in user.
# The other models (growth stage, fruit count, weight) run only from /admin/analyze.
@app.route('/process_image', methods=['POST'])
@require_login()
def process_image():
    try:
        raw_bytes = None

        # 1. multipart/form-data file upload
        if request.files:
            file_key = 'image' if 'image' in request.files else ('file' if 'file' in request.files else list(request.files.keys())[0])
            raw_bytes = request.files[file_key].read()

        # 2. JSON or form payload with base64 text
        if raw_bytes is None:
            data = request.get_json(force=True, silent=True) or request.form
            if data is not None and ('image' in data or 'file' in data or 'img' in data):
                raw_bytes = decode_base64_image(data.get('image') or data.get('file') or data.get('img'))
                if raw_bytes is None:
                    return jsonify({"error": "No valid base64 image data found in JSON payload"}), 400

        # 3. raw binary body
        if raw_bytes is None and not request.is_json and request.data:
            raw_bytes = request.data

        if not raw_bytes:
            return jsonify({"error": "No valid image data or file provided in request"}), 400

        image = open_image(raw_bytes)
        if image is None:
            return jsonify({"error": "Cannot identify image file. Please provide a valid image (JPEG/PNG)."}), 400

        image = image.resize((400, 400))
        boxes = detect_plants(image)

        if boxes:
            draw = ImageDraw.Draw(image)
            for b in boxes:
                draw.rectangle([tuple(b["coordinate1"]), tuple(b["coordinate2"])], outline='red', width=5)
        else:
            print("No bounding boxes detected by YOLO model for this image.")

        return jsonify({
            "image": base64.b64encode(to_jpeg(image)).decode(),
            "coordinate1": [0.0, 0.0],
            "coordinate2": [float(image.width), float(image.height)],
            "distance": 0.0,
            "box_count": len(boxes),
            "boxes": boxes,
            # Kept for older app versions; these models now run only for the admin.
            "ollama_result": None,
            "tomato_count": None,
            "estimated_weight": None,
        })

    except Exception as e:
        print(f"Error in process_image: {e}")
        return jsonify({"error": str(e)}), 500


# ---------- Admin: yield models ----------

def count_on_photo(index, base64_str, plants_detected):
    """Fruit counting on one stored photo. Never raises; errors are reported in the dict.

    YOLO is not run here: plant detection happens in the app when the photo is taken,
    and `plants_detected` is that saved result. Photos with no plant, or with no saved
    result (taken before detection was required), are skipped."""
    result = {"image": index, "plantsDetected": plants_detected, "totalCount": 0, "error": None}
    if plants_detected is None:
        result["error"] = "No plant detection saved for this photo"
        return result
    if plants_detected <= 0:
        result["error"] = "No plant detected when the photo was taken"
        return result
    image = open_image(decode_base64_image(base64_str))
    if image is None:
        result["error"] = "Could not read photo"
        return result
    image = image.resize((400, 400))

    jpeg = to_jpeg(image)
    counts = ollama_count_tomatoes_bytes(jpeg)
    if "error" in counts:
        result["error"] = f"Fruit counting failed: {counts['error']}"
        return result
    to_int = lambda v: max(0, int(v or 0))
    result.update({
        "rawCount": to_int(counts.get('raw_count')),
        "semiRipeCount": to_int(counts.get('semi_ripe_count')),
        "ripeCount": to_int(counts.get('ripe_count')),
        "totalCount": to_int(counts.get('total_count')),
        "_jpeg": jpeg,
    })
    return result


def growth_stage_of(jpeg):
    response = ollama_process_image_bytes(jpeg)
    if "error" in response:
        print(f"Growth stage failed: {response['error']}")
        return None
    names = [s.get('growth_stage_name', '') for s in response.get('growth_stages', [])[:2] if s.get('growth_stage_name')]
    return ", ".join(names) if names else None


@app.route('/admin/detect', methods=['POST'])
@require_login(admin_only=True)
def admin_detect():
    """Runs plant detection (YOLO) for one plant's photos that the user took with plant
    detection turned off, and saves each count on its entry (plantsDetected1/2/3), the
    same field the app fills when detection runs at capture. Photos that already have a
    count are left alone."""
    try:
        data = request.get_json(silent=True) or {}
        plant_id = str(data.get('plant_id', ''))
        if not ObjectId.is_valid(plant_id):
            return jsonify({"error": "Invalid plant id"}), 400
        pid = ObjectId(plant_id)
        doc = tomato_collection.find_one({'_id': pid})
        if not doc:
            if maize_collection.find_one({'_id': pid}, {'_id': 1}) or sunflower_collection.find_one({'_id': pid}, {'_id': 1}):
                return jsonify({"error": "No plant detection model for this crop"}), 400
            return jsonify({"error": "Plant not found"}), 404

        detected, errors = [], []
        for entry in doc.get('dapData', []):
            for n in (1, 2, 3):
                photo = entry.get(f'image{n}Url')
                if not photo or not entry.get(f'detectionSkipped{n}') or isinstance(entry.get(f'plantsDetected{n}'), (int, float)):
                    continue
                image = open_image(decode_base64_image(photo))
                if image is None:
                    errors.append({"entry_id": str(entry['_id']), "image": n, "error": "Could not read photo"})
                    continue
                try:
                    count = len(detect_plants(image.resize((400, 400))))
                except Exception as e:
                    errors.append({"entry_id": str(entry['_id']), "image": n, "error": f"Plant detection failed: {e}"})
                    continue
                tomato_collection.update_one({'_id': pid, 'dapData._id': entry['_id']}, {'$set': {f'dapData.$.plantsDetected{n}': count}})
                detected.append({"entry_id": str(entry['_id']), "dap": entry.get('selectedgp'), "image": n, "plantsDetected": count})

        return jsonify({"success": True, "detected": detected, "errors": errors})
    except Exception as e:
        print(f"Error in admin_detect: {e}")
        return jsonify({"error": str(e)}), 500


@app.route('/admin/analyze', methods=['POST'])
@require_login(admin_only=True)
def admin_analyze():
    """Runs the yield models on one tomato growth entry's photos and saves the results
    on that entry (dapData.$.modelResults). Plant detection (YOLO) is not run: the plant
    counts saved when the user took each photo are reused. Fruit counts come from the
    photo with the highest total; the growth stage and weight estimate use that photo."""
    try:
        data = request.get_json(silent=True) or {}
        plant_id, entry_id = str(data.get('plant_id', '')), str(data.get('entry_id', ''))
        if not ObjectId.is_valid(plant_id) or not ObjectId.is_valid(entry_id):
            return jsonify({"error": "Invalid plant or entry id"}), 400
        pid, eid = ObjectId(plant_id), ObjectId(entry_id)

        doc = tomato_collection.find_one({'_id': pid, 'dapData._id': eid}, {'dapData.$': 1})
        if not doc:
            if maize_collection.find_one({'_id': pid}, {'_id': 1}) or sunflower_collection.find_one({'_id': pid}, {'_id': 1}):
                return jsonify({"error": "No models yet for this crop"}), 400
            return jsonify({"error": "Growth entry not found"}), 404
        entry = doc['dapData'][0]

        def saved_count(i):
            v = entry.get(f'plantsDetected{i}')
            return int(v) if isinstance(v, (int, float)) else None

        per_image = [count_on_photo(i, entry.get(key), saved_count(i))
                     for i, key in enumerate(['image1Url', 'image2Url', 'image3Url'], 1) if entry.get(key)]
        if not per_image:
            return jsonify({"error": "This entry has no photos"}), 400

        ok = [r for r in per_image if r["error"] is None]
        results = {
            "perImage": [{k: r.get(k) for k in ("image", "plantsDetected", "totalCount", "error")} for r in per_image],
            "runAt": datetime.datetime.utcnow(),
        }
        if not ok:
            results["error"] = per_image[0]["error"]
        else:
            best = max(ok, key=lambda r: (r["totalCount"], r["ripeCount"] + r["semiRipeCount"]))
            ripe_and_semi = best["ripeCount"] + best["semiRipeCount"]
            try:
                weight = max(0.0, float(tomatoWeightEstimation(ripe_and_semi))) if ripe_and_semi > 0 else 0.0
            except Exception as e:
                print(f"Error calling tomatoWeightEstimation: {e}")
                weight = None
            results.update({
                "growthStage": growth_stage_of(best["_jpeg"]),
                "rawCount": best["rawCount"],
                "semiRipeCount": best["semiRipeCount"],
                "ripeCount": best["ripeCount"],
                "totalCount": best["totalCount"],
                "estimatedWeight": round(weight, 2) if weight is not None else None,
                "bestImage": best["image"],
                "error": None if weight is not None else "Weight estimation failed",
            })

        tomato_collection.update_one({'_id': pid, 'dapData._id': eid}, {'$set': {'dapData.$.modelResults': results}})
        results["runAt"] = results["runAt"].isoformat() + 'Z'
        return jsonify({"success": True, "results": results})

    except Exception as e:
        print(f"Error in admin_analyze: {e}")
        return jsonify({"error": str(e)}), 500



if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
