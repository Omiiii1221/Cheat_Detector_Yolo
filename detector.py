# detector.py
# Cheat Detection for Quiz App - Face Detection, Mobile Detection, Person Counting

import cv2
import mediapipe as mp
import numpy as np
from ultralytics import YOLO
import base64
import threading
import time
from collections import deque
from io import BytesIO
from PIL import Image

class DetectorWorker:
    def __init__(self, yolo_weights='yolov8n.pt', min_det_conf=0.4):
        self.min_det_conf = min_det_conf
        self.frame_q = deque(maxlen=1)
        self.result_q = deque(maxlen=1)
        self._stop = threading.Event()
        self.last_process_time = 0
        self.process_interval = 0.05  # Process every 50ms for faster detection

        print("[INFO] Loading YOLO model for person/phone detection...")
        try:
            self.model = YOLO(yolo_weights)
            # Warm up the model with optimized settings
            dummy = np.zeros((640, 640, 3), dtype=np.uint8)
            self.model.predict(dummy, verbose=False, device='cpu', half=False)
            print("[INFO] YOLO model loaded and warmed up successfully.")
        except Exception as e:
            print(f"[ERROR] YOLO model loading failed: {e}")
            raise

        print("[INFO] Loading MediaPipe for face detection...")
        try:
            mp_face = mp.solutions.face_detection
            self.face_detection = mp_face.FaceDetection(
                model_selection=0,  # 0 for short-range (2m), 1 for full-range (5m)
                min_detection_confidence=0.5
            )
            print("[INFO] MediaPipe face detection loaded successfully.")
        except Exception as e:
            print(f"[ERROR] MediaPipe loading failed: {e}")
            raise

        # Start detection thread
        self.thread = threading.Thread(target=self._run, daemon=True)
        self.thread.start()
        print("[INFO] Detection thread started.")
        print("[INFO] Cheat detection system ready - monitoring for:")
        print("[INFO]   • Mobile phones (class 67)")
        print("[INFO]   • Multiple persons")
        print("[INFO]   • Face detection")
        print("[INFO] Detection confidence: {:.1f}%".format(self.min_det_conf * 100))
        print("[INFO] Mobile confidence: {:.1f}%".format(self.min_det_conf * 0.8 * 100))

    def enqueue_frame_base64(self, b64_jpeg):
        """Push a base64-encoded frame from the client (latest frame replaces old)."""
        try:
            self.frame_q.clear()
            self.frame_q.append(b64_jpeg)
        except Exception as e:
            print(f"[ERROR] Frame enqueue failed: {e}")

    def _decode_b64_to_bgr(self, b64str):
        """Decode base64 string to BGR image."""
        try:
            # Handle data URL format
            if ',' in b64str:
                b64str = b64str.split(",", 1)[-1]
            
            img_bytes = base64.b64decode(b64str)
            img = Image.open(BytesIO(img_bytes)).convert('RGB')
            bgr = cv2.cvtColor(np.array(img), cv2.COLOR_RGB2BGR)
            return bgr
        except Exception as e:
            print(f"[ERROR] Frame decode failed: {e}")
            return None

    def _encode_bgr_to_b64jpg(self, bgr, quality=75):
        """Encode BGR image to base64 JPEG string."""
        try:
            rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
            pil_img = Image.fromarray(rgb)
            buf = BytesIO()
            pil_img.save(buf, format='JPEG', quality=quality, optimize=True)
            b64_str = base64.b64encode(buf.getvalue()).decode('ascii')
            return f"data:image/jpeg;base64,{b64_str}"
        except Exception as e:
            print(f"[ERROR] Frame encode failed: {e}")
            return None

    def _run(self):
        """Main detection loop."""
        print("[INFO] Detection loop started.")
        
        while not self._stop.is_set():
            try:
                # Rate limiting
                current_time = time.time()
                if current_time - self.last_process_time < self.process_interval:
                    time.sleep(0.01)
                    continue

                if not self.frame_q:
                    time.sleep(0.03)
                    continue

                self.last_process_time = current_time
                b64 = self.frame_q.pop()
                frame = self._decode_b64_to_bgr(b64)
                
                if frame is None:
                    continue

                h, w = frame.shape[:2]
                rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)

                # --- YOLO DETECTION: Person and Mobile Phone Detection ---
                person_count = 0
                phone_count = 0
                print(f"[DETECT] Processing frame {time.time():.2f}")
                
                try:
                    results = self.model.predict(
                        rgb, 
                        conf=self.min_det_conf,
                        iou=0.45,  # Lower IoU for better mobile detection
                        verbose=False,
                        device='cpu',
                        half=False,
                        max_det=10,  # Limit detections for speed
                        classes=[0, 67]  # Only detect person (0) and cell phone (67)
                    )
                    
                    if results and len(results) > 0:
                        detections = results[0].boxes
                        
                        for box in detections:
                            try:
                                cls_id = int(box.cls[0])
                                conf = float(box.conf[0])
                                
                                if conf < self.min_det_conf:
                                    continue

                                label = results[0].names[cls_id].lower()
                                x1, y1, x2, y2 = map(int, box.xyxy[0].tolist())
                                
                                # Ensure coordinates are within frame bounds
                                x1, y1 = max(0, x1), max(0, y1)
                                x2, y2 = min(w, x2), min(h, y2)

                                # Count persons and mobile phones only
                                if label == "person":
                                    person_count += 1
                                    color = (0, 255, 255)  # Yellow
                                    display_label = f"Person {conf:.2f}"
                                    print(f"[DETECT] Person detected: {conf:.2f} confidence")
                                elif "cell phone" in label or "phone" in label or cls_id == 67:
                                    # Enhanced mobile detection with size and confidence filtering
                                    box_area = (x2 - x1) * (y2 - y1)
                                    frame_area = w * h
                                    relative_size = box_area / frame_area
                                    
                                    # Boost confidence for mobile phones (they're critical for cheating detection)
                                    mobile_conf_threshold = self.min_det_conf * 0.8  # 20% lower threshold for mobile
                                    
                                    # Filter out very small detections and low confidence
                                    if relative_size > 0.001 and conf >= mobile_conf_threshold:
                                        phone_count += 1
                                        color = (0, 0, 255)  # Red
                                        display_label = f"Mobile {conf:.2f}"
                                        print(f"[DETECT] MOBILE PHONE DETECTED: {conf:.2f} confidence, size: {relative_size:.3f}")
                                    else:
                                        print(f"[DETECT] Mobile detection filtered: conf={conf:.2f}, size={relative_size:.3f}")
                                        continue
                                else:
                                    continue

                                # Draw bounding box and label
                                cv2.rectangle(frame, (x1, y1), (x2, y2), color, 3)
                                text_size = cv2.getTextSize(display_label, cv2.FONT_HERSHEY_SIMPLEX, 0.7, 2)[0]
                                cv2.rectangle(frame, (x1, y1 - text_size[1] - 10), 
                                            (x1 + text_size[0], y1), color, -1)
                                cv2.putText(frame, display_label, (x1, y1 - 5),
                                          cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 0, 0), 2)
                                          
                            except Exception as e:
                                print(f"[WARN] Box processing error: {e}")
                                continue
                                
                except Exception as e:
                    print(f"[ERROR] YOLO detection failed: {e}")

                # --- FACE DETECTION: Check if student's face is visible ---
                face_count = 0
                face_missing = True
                
                try:
                    results_face = self.face_detection.process(rgb)
                    
                    if results_face.detections:
                        face_count = len(results_face.detections)
                        face_missing = False
                        print(f"[DETECT] Face detected: {face_count} face(s)")
                        
                        # Draw face bounding boxes
                        for detection in results_face.detections:
                            bbox = detection.location_data.relative_bounding_box
                            x = int(bbox.xmin * w)
                            y = int(bbox.ymin * h)
                            w_box = int(bbox.width * w)
                            h_box = int(bbox.height * h)
                            
                            # Ensure coordinates are within bounds
                            x = max(0, x)
                            y = max(0, y)
                            w_box = min(w - x, w_box)
                            h_box = min(h - y, h_box)
                            
                            # Draw green box for detected face
                            cv2.rectangle(frame, (x, y), (x + w_box, y + h_box), (0, 255, 0), 3)
                            
                            # Add label
                            label = "Face"
                            text_size = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.6, 2)[0]
                            cv2.rectangle(frame, (x, y - text_size[1] - 10), 
                                        (x + text_size[0], y), (0, 255, 0), -1)
                            cv2.putText(frame, label, (x, y - 5),
                                      cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 0, 0), 2)
                    
                except Exception as e:
                    print(f"[ERROR] Face detection failed: {e}")
                    face_missing = True
                
                if face_missing:
                    print(f"[DETECT] NO FACE DETECTED")

                # --- CHEAT DETECTION ALERTS ---
                alert = None
                
                # Flag if more than 1 person (potential cheating with help)
                if person_count > 1:
                    alert = "MULTIPLE PERSONS DETECTED"
                    print(f"[ALERT] MULTIPLE PERSONS: {person_count} people detected")
                # Flag if mobile phone detected (potential cheating)
                elif phone_count > 0:
                    alert = "MOBILE PHONE DETECTED"
                    print(f"[ALERT] MOBILE PHONE: {phone_count} phone(s) detected")
                # Flag if no face detected (student not visible)
                elif face_missing:
                    alert = "NO FACE DETECTED"
                    print(f"[ALERT] NO FACE: Student not visible")
                
                # Log detection summary
                print(f"[SUMMARY] Persons: {person_count}, Phones: {phone_count}, Faces: {face_count}, Alert: {alert or 'None'}")

                # Draw alert banner on frame
                if alert:
                    overlay = frame.copy()
                    cv2.rectangle(overlay, (0, 0), (w, 70), (0, 0, 255), -1)
                    frame = cv2.addWeighted(overlay, 0.7, frame, 0.3, 0)
                    
                    cv2.putText(frame, f"{alert}", (20, 45),
                              cv2.FONT_HERSHEY_SIMPLEX, 1.0, (255, 255, 255), 3)

                # --- ENCODE FOR STREAM PREVIEW ---
                # Resize for efficient transmission and faster processing
                max_width = 480  # Smaller for faster processing
                if w > max_width:
                    scale = max_width / w
                    new_h = int(h * scale)
                    preview = cv2.resize(frame, (max_width, new_h), interpolation=cv2.INTER_LINEAR)
                else:
                    preview = frame.copy()

                b64_preview = self._encode_bgr_to_b64jpg(preview, quality=70)
                
                if b64_preview is None:
                    print("[ERROR] Failed to encode preview frame")
                    continue

                # Store detection result
                self.result_q.clear()
                self.result_q.append({
                    'alert': alert,
                    'person_count': person_count,
                    'phone_count': phone_count,
                    'face_missing': face_missing,
                    'preview': b64_preview
                })

            except Exception as e:
                print(f"[ERROR] Detection loop error: {e}")
                import traceback
                traceback.print_exc()
                time.sleep(0.1)

    def get_latest_result(self):
        """Get the most recent detection result."""
        return self.result_q[-1] if self.result_q else None

    def stop(self):
        """Stop the detection thread."""
        print("[INFO] Stopping detector...")
        self._stop.set()
        if self.thread.is_alive():
            self.thread.join(timeout=2)
        print("[INFO] Detector stopped.")