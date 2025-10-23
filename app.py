# app.py
# Quiz Proctoring Server - Cheat Detection System

from flask import Flask, render_template, request, jsonify
from detector import DetectorWorker
from flask_cors import CORS
import atexit
import traceback

app = Flask(__name__)
CORS(app)

# --- Initialize Cheat Detection System ---
try:
    detector = DetectorWorker(yolo_weights="yolov8n.pt", min_det_conf=0.4)
    print("[INFO] Optimized cheat detection system initialized successfully.")
except Exception as e:
    print("[ERROR] Detection system initialization failed:", e)
    traceback.print_exc()
    detector = None

# --- Graceful shutdown ---
def shutdown():
    if detector:
        try:
            detector.stop()
            print("[INFO] Detector stopped successfully.")
        except Exception as e:
            print("[WARN] Detector shutdown issue:", e)

atexit.register(shutdown)

# --- Quiz Proctoring Routes ---
@app.route("/")
def home():
    """Serve quiz page with proctoring system."""
    return render_template("quiz.html")

@app.route("/frame", methods=["POST"])
def receive_frame():
    """Receive webcam frame for cheat detection."""
    if not detector:
        print("[API] Frame request rejected - detector not ready")
        return jsonify({"error": "Detection system not ready"}), 500

    data = request.get_json(silent=True)
    if not data or "b64" not in data:
        print("[API] Frame request rejected - invalid data")
        return jsonify({"error": "Invalid request"}), 400

    detector.enqueue_frame_base64(data["b64"])
    print("[API] Frame received and queued for processing")
    return ("", 204)

@app.route("/result", methods=["GET"])
def get_result():
    """Get latest cheat detection results."""
    if not detector:
        print("[API] Result request rejected - detector not initialized")
        return jsonify({"ready": False, "error": "Detection system not initialized"})

    res = detector.get_latest_result()
    if not res:
        print("[API] Result request - no data available")
        return jsonify({"ready": False})

    # Log result data
    alert = res.get("alert")
    if alert:
        print(f"[API] Result sent with ALERT: {alert}")
    else:
        print(f"[API] Result sent - Persons: {res.get('person_count')}, Phones: {res.get('phone_count')}, Face: {'Missing' if res.get('face_missing') else 'Detected'}")

    return jsonify({
        "ready": True,
        "alert": alert,
        "person_count": res.get("person_count"),
        "phone_count": res.get("phone_count"),
        "face_missing": res.get("face_missing"),
        "preview": res.get("preview")
    })

# --- Start Quiz Proctoring Server ---
if __name__ == "__main__":
    print("[INFO] Quiz Proctoring Server starting at http://127.0.0.1:5000")
    app.run(host="0.0.0.0", port=5000, threaded=True)
