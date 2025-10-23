# Quiz Cheat Detection System

A real-time AI-powered proctoring system that detects cheating during online quizzes using computer vision and machine learning.

## 🚀 Quick Setup (5 Minutes)

**For users who just want to run the app quickly:**

1. **Download Python** from https://www.python.org/downloads/ (check "Add to PATH")
2. **Download this project** as a ZIP file and extract it
3. **Open Command Prompt** in the project folder
4. **Run**: `pip install -r requirements.txt`
5. **Run**: `python app.py`
6. **Open browser**: Go to `http://127.0.0.1:5000`

**That's it!** The detailed guide below covers troubleshooting and advanced setup.

## 🚀 Features

- **📱 Mobile Phone Detection**: Detects mobile phones and devices in real-time
- **👥 Multiple Person Detection**: Flags when more than one person is present
- **👤 Face Detection**: Ensures student's face is visible during the quiz
- **⚡ Fast & Accurate**: Optimized YOLO model for quick detection
- **🔍 Stealth Monitoring**: Detection runs in background without visual indicators
- **📊 Real-time Logging**: Comprehensive terminal logs for monitoring
- **🎨 Clean Interface**: Modern quiz interface with proctoring panel

## 📋 Prerequisites

- **Python 3.8 or higher** (Installation guide below)
- Webcam/Camera access
- Modern web browser (Chrome, Firefox, Safari, Edge)
- Internet connection (for downloading dependencies)

## 🛠️ Complete Installation Guide

### Step 1: Install Python (If Not Already Installed)

#### For Windows:
1. **Download Python**:
   - Go to https://www.python.org/downloads/
   - Click "Download Python 3.11.x" (latest version)
   - Run the downloaded `.exe` file

2. **Install Python**:
   - ✅ **IMPORTANT**: Check "Add Python to PATH" during installation
   - Click "Install Now"
   - Wait for installation to complete

3. **Verify Installation**:
   - Open Command Prompt (Press `Win + R`, type `cmd`, press Enter)
   - Type: `python --version`
   - You should see: `Python 3.11.x`

#### For Mac:
1. **Download Python**:
   - Go to https://www.python.org/downloads/
   - Download the latest Python version
   - Run the downloaded `.pkg` file

2. **Install Python**:
   - Follow the installation wizard
   - Python will be added to your system automatically

3. **Verify Installation**:
   - Open Terminal
   - Type: `python3 --version`
   - You should see: `Python 3.11.x`

#### For Linux (Ubuntu/Debian):
```bash
sudo apt update
sudo apt install python3 python3-pip
python3 --version
```

### Step 2: Download the Project

1. **Download the ZIP file** of this project
2. **Extract the ZIP** to a folder (e.g., `Cheat_Detector`)
3. **Open Command Prompt/Terminal** in the project folder:
   - **Windows**: Right-click in the folder → "Open in Terminal" or "Open Command Prompt here"
   - **Mac**: Right-click in the folder → "Services" → "New Terminal at Folder"
   - **Linux**: Right-click in the folder → "Open Terminal Here"

### Step 3: Install Dependencies

In the Command Prompt/Terminal, run:
```bash
# For Windows/Mac/Linux
pip install -r requirements.txt

# If pip doesn't work, try:
python -m pip install -r requirements.txt

# For Mac/Linux, if you get permission errors:
pip3 install -r requirements.txt
```

**Expected Output:**
```
Collecting flask
  Downloading flask-2.3.3-py3-none-any.whl (96 kB)
Collecting opencv-python
  Downloading opencv_python-4.8.1.78-cp311-cp311-win_amd64.whl (38.2 MB)
...
Successfully installed flask-2.3.3 opencv-python-4.8.1.78 ...
```

### Step 4: Verify Installation

The YOLO model (`yolov8n.pt`) will be downloaded automatically when you first run the app. No manual download needed!

## 🚀 Quick Start (If Python is Already Installed)

If you already have Python installed, you can get started quickly:

1. **Download and extract** the project ZIP file
2. **Open Command Prompt/Terminal** in the project folder
3. **Install dependencies**: `pip install -r requirements.txt`
4. **Run the app**: `python app.py`
5. **Open browser**: Go to `http://127.0.0.1:5000`

## 🚀 Running the Application

### 1. Start the Server

In the Command Prompt/Terminal (in the project folder), run:
```bash
python app.py
```

**For Mac/Linux users, if `python` doesn't work, try:**
```bash
python3 app.py
```

You should see output like:
```
[INFO] Loading YOLO model for person/phone detection...
[INFO] YOLO model loaded and warmed up successfully.
[INFO] Loading MediaPipe for face detection...
[INFO] MediaPipe face detection loaded successfully.
[INFO] Detection thread started.
[INFO] Cheat detection system ready - monitoring for:
[INFO]   • Mobile phones (class 67)
[INFO]   • Multiple persons
[INFO]   • Face detection
[INFO] Detection confidence: 40.0%
[INFO] Mobile confidence: 32.0%
[INFO] Optimized cheat detection system initialized successfully.
[INFO] Quiz Proctoring Server starting at http://127.0.0.1:5000
 * Running on http://127.0.0.1:5000
```

### 2. Access the Quiz
Open your web browser and go to:
```
http://127.0.0.1:5000
```

### 3. Start the Quiz
1. Click "Start Quiz" button
2. Allow camera access when prompted
3. Answer the quiz questions
4. The system will monitor for cheating in the background

## Monitoring & Logs

The terminal will show real-time detection logs:

```
[DETECT] Processing frame 1698061234.56
[DETECT] Person detected: 0.85 confidence
[DETECT] Face detected: 1 face(s)
[SUMMARY] Persons: 1, Phones: 0, Faces: 1, Alert: None

[DETECT] MOBILE PHONE DETECTED: 0.75 confidence, size: 0.025
[ALERT] MOBILE PHONE: 1 phone(s) detected
[API] Result sent with ALERT: MOBILE PHONE DETECTED
```

## Detection Capabilities

### Mobile Phone Detection
- **Confidence Threshold**: 32% (optimized for accuracy)
- **Size Filtering**: Filters out tiny false positives
- **Real-time**: Detects phones within 100ms

### Multiple Person Detection
- **Immediate Flagging**: Flags when 2+ people detected
- **Collaboration Prevention**: Prevents group cheating

### Face Detection
- **Visibility Check**: Ensures student is present
- **MediaPipe Integration**: Fast and accurate face detection

## ⚙️ Configuration

### Detection Settings
Edit `app.py` to adjust detection confidence:
```python
detector = DetectorWorker(yolo_weights="yolov8n.pt", min_det_conf=0.4)
```

### Frontend Settings
Edit `static/quiz.js` to adjust frame rates:
```javascript
const CONFIG = {
  FRAME_SEND_INTERVAL: 100,  // Send frame every 100ms
  RESULT_CHECK_INTERVAL: 150, // Check results every 150ms
  // ... other settings
};
```

## 📁 Project Structure

```
quiz-cheat-detector/
├── app.py              # Flask server
├── detector.py         # AI detection engine
├── requirements.txt    # Python dependencies
├── yolov8n.pt         # YOLO model (auto-downloaded)
├── templates/
│   └── quiz.html      # Quiz interface
└── static/
    ├── quiz.js        # Frontend logic
    └── styles.css     # Styling
```

## 🔧 Troubleshooting

### Common Issues

**1. Python Not Found / Command Not Recognized**
```bash
# Windows - Python not in PATH
# Solution: Reinstall Python and check "Add Python to PATH"

# Mac/Linux - Use python3 instead
python3 app.py
pip3 install -r requirements.txt

# Check if Python is installed
python --version
# or
python3 --version
```

**2. pip Command Not Found**
```bash
# Windows
python -m pip install -r requirements.txt

# Mac/Linux
python3 -m pip install -r requirements.txt

# Or install pip first
python -m ensurepip --upgrade
```

**3. Permission Errors (Mac/Linux)**
```bash
# Use --user flag
pip3 install --user -r requirements.txt

# Or use virtual environment
python3 -m venv venv
source venv/bin/activate  # On Mac/Linux
pip install -r requirements.txt
```

**4. Camera Access Denied**
- Ensure browser has camera permissions
- Try refreshing the page
- Check browser settings for camera access

**5. YOLO Model Download Issues**
- Check internet connection
- The model downloads automatically on first run
- File size: ~6.2MB

**6. Detection Not Working**
- Check terminal logs for errors
- Ensure camera is working in other applications
- Verify all dependencies are installed

**7. Performance Issues**
- Close other applications using the camera
- Reduce frame rate in `quiz.js` if needed
- Ensure good lighting for better detection

### Dependencies Issues
```bash
# If you get import errors, reinstall dependencies:
pip install --upgrade -r requirements.txt

# For specific packages:
pip install opencv-python mediapipe ultralytics numpy pillow flask flask-cors
```

## 📱 Browser Compatibility

- ✅ Chrome (Recommended)
- ✅ Firefox
- ✅ Safari
- ✅ Edge
- ❌ Internet Explorer (Not supported)

## 🛡️ Security Notes

- The system runs locally on your machine
- No data is sent to external servers
- Camera feed is processed locally
- Detection results are logged locally

## 📈 Performance

- **Detection Speed**: ~50ms per frame
- **Frame Rate**: 10 FPS (100ms intervals)
- **Memory Usage**: ~200-300MB
- **CPU Usage**: Moderate (depends on system)

## 🤝 Support

If you encounter issues:

1. Check the terminal logs for error messages
2. Ensure all dependencies are installed correctly
3. Verify camera permissions in your browser
4. Check that no other applications are using the camera

## 📄 License

This project is for educational and research purposes. Please ensure compliance with local privacy laws when using for actual proctoring.

---

**🎓 Happy Quizzing with AI-Powered Proctoring!**
