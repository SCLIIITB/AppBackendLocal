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
sunflower_collection = db['sunflowers']\

@app.route('/download-sunflower', methods=['GET'])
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

# Pre-calculate reference image width if available
ref_width = 100.0
try:
    ref_img_path = None
    for name in ['ref_image.JPG', 'ref_image.jpg', 'ref_image.png']:
        if os.path.exists(name):
            ref_img_path = name
            break

    if ref_img_path and yolo_model:
        ref_img = cv2.imread(ref_img_path)
        if ref_img is not None:
            ref_res = yolo_model(ref_img)
            if len(ref_res[0].boxes.xyxy) > 0:
                ref_x1, ref_y1, ref_x2, ref_y2 = ref_res[0].boxes.xyxy[0, :]
                ref_width = float(ref_x2 - ref_x1)
                print(f"Calculated reference width: {ref_width}")
except Exception as e:
    print(f"Error calculating reference width: {e}")

@app.route('/')
def hello_world():
    return 'Hello, world!'

@app.route('/process_image', methods=['POST'])
def process_image():
    try:
        raw_bytes = None

        # 1. Handle multipart/form-data file upload
        if request.files:
            file_key = 'image' if 'image' in request.files else ('file' if 'file' in request.files else list(request.files.keys())[0])
            file = request.files[file_key]
            raw_bytes = file.read()

        # 2. Handle JSON or form payload
        if raw_bytes is None:
            data = request.get_json(force=True, silent=True) or request.form
            if data is not None and ('image' in data or 'file' in data or 'img' in data):
                base64_str = data.get('image') or data.get('file') or data.get('img')
                if not isinstance(base64_str, str) or not base64_str.strip():
                    return jsonify({"error": "No valid base64 image data found in JSON payload"}), 400

                print(f"DEBUG: Received base64_str of length {len(base64_str)}.")
                #print(f"DEBUG: base64_str snippet: {base64_str[:100]}")
                if ',' in base64_str:
                    base64_str = base64_str.split(',', 1)[1]
                # Remove all newlines, carriage returns, and spaces
                base64_str = base64_str.replace('\n', '').replace('\r', '').replace(' ', '+')
                missing_padding = len(base64_str) % 4
                if missing_padding:
                    base64_str += '=' * (4 - missing_padding)
                try:
                    raw_bytes = base64.b64decode(base64_str, validate=False)
                    print(f"DEBUG: b64decode successful. raw_bytes length: {len(raw_bytes)}")
                except Exception as b64_err:
                    print(f"Base64 decoding failed: {b64_err}")
                    return jsonify({"error": f"Invalid base64 encoding: "}), 400

        # 3. Handle raw binary POST body
        if raw_bytes is None and not request.is_json and request.data:
            raw_bytes = request.data
            print(f"DEBUG: Received raw binary request.data of length: {len(raw_bytes)}")

        if not raw_bytes or len(raw_bytes) == 0:
            print("Error in process_image: No valid image data provided.")
            return jsonify({"error": "No valid image data or file provided in request"}), 400
        else:
            print(f"DEBUG: Final raw_bytes snippet:")

        # Decode image using PIL with OpenCV fallback
        image = None
        try:
            image_stream = io.BytesIO(raw_bytes)
            img_pil = Image.open(image_stream)
            img_pil = ImageOps.exif_transpose(img_pil)  # Auto-rotate based on EXIF tag
            image = img_pil.convert("RGB")
        except Exception as pil_err:
            print(f"PIL Image.open failed: {pil_err}. Trying OpenCV fallback...")
            try:
                nparr = np.frombuffer(raw_bytes, np.uint8)
                cv_img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
                if cv_img is not None:
                    cv_img_rgb = cv2.cvtColor(cv_img, cv2.COLOR_BGR2RGB)
                    image = Image.fromarray(cv_img_rgb)
            except Exception as cv_err:
                print(f"OpenCV decoding failed: {cv_err}")

        if image is None:
            # Print the first 20 bytes in hex for debugging
            if raw_bytes:
                hex_dump = ' '.join(f'{b:02x}' for b in raw_bytes[:20])
                print(f"Error in process_image: Cannot identify image file. First 20 bytes: {hex_dump}")
            else:
                print("Error in process_image: Cannot identify image file from input bytes (raw_bytes is empty).")

            # Dump the failing bytes to disk for inspection
            try:
                with open("debug_failed_image.bin", "wb") as f:
                    f.write(raw_bytes)
                print("DEBUG: Dumped raw_bytes to debug_failed_image.bin")
            except Exception as e:
                print("DEBUG: Failed to write debug_failed_image.bin:", e)

            return jsonify({"error": "Cannot identify image file. Please provide a valid image (JPEG/PNG)."}), 400

        # Resize image to 400x400 pixels before processing
        image = image.resize((400, 400))

        img = np.array(image)

        # Ensure proper channel order for OpenCV (RGB -> BGR)
        img_cv = cv2.cvtColor(img, cv2.COLOR_RGB2BGR)

        global yolo_model
        if yolo_model is None:
            if os.path.exists('best.pt'):
                yolo_model = YOLO('best.pt')
            else:
                return jsonify({"error": "YOLO model best.pt not found on server."}), 500

        result = yolo_model(img_cv)

        x1, y1, x2, y2 = 0, 0, image.width, image.height
        distance = 0.0
        boxes_detected = []

        if len(result[0].boxes) > 0:
            draw = ImageDraw.Draw(image)
            for box in result[0].boxes:
                coords = box.xyxy[0].tolist()
                bx1, by1, bx2, by2 = int(coords[0]), int(coords[1]), int(coords[2]), int(coords[3])
                conf = float(box.conf[0]) if hasattr(box, 'conf') and len(box.conf) > 0 else 1.0

                # Draw thick red bounding box rectangle
                draw.rectangle([(bx1, by1), (bx2, by2)], outline='red', width=5)
                boxes_detected.append({
                    "coordinate1": [bx1, by1],
                    "coordinate2": [bx2, by2],
                    "confidence": round(conf, 2)
                })

            # Primary bounding box used for focal distance calculation
            # x1_b, y1_b, x2_b, y2_b = result[0].boxes.xyxy[0, :]
            # x1, y1, x2, y2 = float(x1_b), float(y1_b), float(x2_b), float(y2_b)
            # w = x2 - x1
            # if w > 0:
                #focal_len_image = Focal_Length_Finder(Known_distance_front, Known_width_front, ref_width)
                #distance = float(Distance_finder(focal_len_image, Known_width_front, w))
                #print(f"Detected {len(boxes_detected)} bounding box(es). Distance: {distance} cm")

            # Call Ollama process_image
            try:
                # with tempfile.NamedTemporaryFile(suffix=".jpg", delete=False) as temp_img:
                #     temp_img_path = temp_img.name
                # image.save(temp_img_path, format="JPEG")
                #base64_string = base64.b64encode(raw_bytes).decode("utf-8")
                ollama_byte_array = io.BytesIO()
                image.save(ollama_byte_array, format='JPEG') # Reduce quality slightly for speed
                resized_bytes = ollama_byte_array.getvalue()
                ollama_response = ollama_process_image_bytes(resized_bytes)
                #ollama_response = ollama_process_image(base64_string)#temp_img_path)
                print("#########", ollama_response)
                if "error" in ollama_response:
                    raise Exception(ollama_response["error"])

                stages = ollama_response.get('growth_stages', [])
                if len(stages) > 1:
                    stage_name = stages[0].get('growth_stage_name', '') + ", " + stages[1].get('growth_stage_name', '')
                elif len(stages) == 1:
                    stage_name = stages[0].get('growth_stage_name', '')
                else:
                    stage_name = "Unknown"

                final_ollama_result = stage_name

                try:
                    tomato_counts = ollama_count_tomatoes_bytes(resized_bytes)
                    if "error" in tomato_counts:
                        raise Exception(tomato_counts["error"])

                    tomato_count_result = (
                        f"\nRaw: {tomato_counts.get('raw_count', 0)} \n"
                        f"Semi-ripe: {tomato_counts.get('semi_ripe_count', 0)} \n"
                        f"Ripe: {tomato_counts.get('ripe_count', 0)} \n"
                        f"Total: {tomato_counts.get('total_count', 0)}"
                    )

                    try:
                        ripe_and_semi_ripe_count = (
                            tomato_counts.get('semi_ripe_count', 0) + tomato_counts.get('ripe_count', 0)
                        )
                        if ripe_and_semi_ripe_count >0:
                            estimated_weight = float(tomatoWeightEstimation(ripe_and_semi_ripe_count))
                        else:
                            estimated_weight = 0.1
                    except Exception as e:
                        print(f"Error calling tomatoWeightEstimation: {e}")
                        estimated_weight = None
                except Exception as e:
                    print(f"Error calling Ollama count_tomatoes: ")
                    tomato_count_result = None
                    estimated_weight = None

            except Exception as e:
                print(f"Error calling Ollama process_image: ")
                final_ollama_result = None
                tomato_count_result = None
                estimated_weight = None
            # finally:
            #     if 'temp_img_path' in locals() and os.path.exists(temp_img_path):
            #         os.remove(temp_img_path)
        else:
            print("No bounding boxes detected by YOLO model for this image.")
            final_ollama_result = None
            tomato_count_result = None
            estimated_weight = None

        img_byte_array = io.BytesIO()
        image.save(img_byte_array, format='JPEG')
        encoded_img_data = base64.b64encode(img_byte_array.getvalue()).decode()

        return jsonify({
            "image": encoded_img_data,
            "coordinate1": [float(x1), float(y1)],
            "coordinate2": [float(x2), float(y2)],
            "distance": round(float(distance), 2),
            "box_count": len(boxes_detected),
            "boxes": boxes_detected,
            "ollama_result": final_ollama_result,
            "tomato_count": tomato_count_result,
            "estimated_weight": round(estimated_weight,2)
        })

    except Exception as e:
        print(f"Error in process_image: {e}")
        return jsonify({"error": str(e)}), 500


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
