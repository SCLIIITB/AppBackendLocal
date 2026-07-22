from flask import Flask, request, jsonify,send_file
from torchvision import transforms
from PIL import Image, ImageDraw, ExifTags
from ultralytics import YOLO
import io
import numpy as np
import cv2 as cv2
import base64
from flask_cors import CORS
from pymongo import MongoClient
import os
import zipfile
import json
import cv2 
import base64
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
client = MongoClient('mongodb://localhost:27017/')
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
     
@app.route('/')
def hello_world():
    return 'Hello, world!'

@app.route('/process_image', methods=['POST'])
def process_image():
    try:        
        data = request.json
        base64Image = data['image']
        image_bytes = io.BytesIO(base64.b64decode(base64Image))
        image = Image.open(image_bytes)        
        img = np.array(image)  # Convert PIL image to NumPy array

        # Ensure proper channel order for OpenCV (RGB -> BGR)
        img_cv = cv2.cvtColor(img, cv2.COLOR_RGB2BGR)

        model = YOLO('best.pt')
        result = model(img_cv)

        x1, y1, x2, y2 = 0, 0, image.width, image.height
        ref_image = cv2.imread('ref_image.jpg')
        ref_result = model(ref_image)
        ref_x1, ref_y1, ref_x2, ref_y2 = ref_result[0].boxes.xyxy[0, :]
        ref_width = ref_x2 - ref_x1

        if len(result[0].boxes.xyxy) != 0:
            x1, y1, x2, y2 = result[0].boxes.xyxy[0, :]

            # Draw rectangle directly using OpenCV on the NumPy array
            draw = ImageDraw.Draw(image)
            draw.rectangle([(int(x1), int(y1)), (int(x2), int(y2))], outline='red', width=2)

            # Calculate the distance
            w = x2 - x1
            focal_len_image = Focal_Length_Finder(Known_distance_front, Known_width_front, ref_width)
            distance = Distance_finder(focal_len_image, Known_width_front, w)
            print("Distance from camera to object is ", distance, " cm")
        width, height = image.size
        if width > height:
            new_width = MAX_DIMENSION
            new_height = int((MAX_DIMENSION / width) * height)
        else:
            new_height = MAX_DIMENSION
            new_width = int((MAX_DIMENSION / height) * width)
        
        resized_image = image
        img_byte_array = io.BytesIO()  
        resized_image.save(img_byte_array, format='JPEG')
        encoded_img_data = base64.b64encode(img_byte_array.getvalue()).decode()
        json_return = jsonify({
            "image": encoded_img_data,
            "coordinate1": [x1.item(), y1.item()], 
            "coordinate2": [x2.item(), y2.item()],
            "distance": float(distance)
        })

        return json_return

    except Exception as e:
        return jsonify({"error": str(e)}), 500
   

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
