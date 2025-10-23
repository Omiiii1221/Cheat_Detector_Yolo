// quiz.js - Complete Proctoring Quiz System with Backend Integration

// ===== CONFIGURATION =====
const CONFIG = {
  TOTAL_QUESTIONS: 5,
  TIME_LIMIT_MINUTES: 8,
  PASSING_SCORE: 0.6,
  FRAME_SEND_INTERVAL: 100,  // Send frame every 100ms for faster mobile detection
  RESULT_CHECK_INTERVAL: 150, // Check results every 150ms
  WARNING_PERSISTENCE_MS: 3000,
  MAX_CONSECUTIVE_ALERTS: 2,  // Reduced for faster flagging
  BACKEND_URL: 'http://127.0.0.1:5000'
};

// ===== CORRECT ANSWERS =====
const correctAnswers = {
  q1: 'a',  // Supervised learning with labeled data
  q2: 'b',  // CNN for image classification
  q3: 'b',  // Overfitting definition
  q4: 'a',  // NLP for human language
  q5: 'b'   // Transfer learning
};

// ===== STATE MANAGEMENT =====
let quizState = {
  isRunning: false,
  currentQuestion: 0,
  answers: {},
  startTime: null,
  timeRemaining: CONFIG.TIME_LIMIT_MINUTES * 60,
  timerInterval: null
};

let proctoringState = {
  stream: null,
  isActive: false,
  warnings: [],
  violationCount: 0,
  lastAlert: null,
  frameInterval: null,
  resultInterval: null,
  consecutiveAlerts: {
    noFace: 0,
    multiPerson: 0,
    phone: 0
  },
  stats: {
    totalFramesSent: 0,
    totalWarnings: 0,
    noFaceCount: 0,
    multiPersonCount: 0,
    phoneCount: 0
  }
};

// ===== DOM ELEMENTS =====
const $ = id => document.getElementById(id);

const elements = {
  startBtn: $('startBtn'),
  stopBtn: $('stopBtn'),
  prevBtn: $('prevBtn'),
  nextBtn: $('nextBtn'),
  submitBtn: $('submitBtn'),
  introPanel: $('introPanel'),
  quizPanel: $('quizPanel'),
  resultsPanel: $('resultsPanel'),
  localVideo: $('localVideo'),
  annotatedPreview: $('annotatedPreview'),
  videoStatus: $('videoStatus'),
  proctorStatusText: $('proctorStatusText'),
  alertBanner: $('alertBanner'),
  warningsList: $('warningsList'),
  warningCount: $('warningCount'),
  timerDisplay: $('timerDisplay'),
  progressDisplay: $('progressDisplay')
};

// ===== INITIALIZATION =====
document.addEventListener('DOMContentLoaded', () => {
  console.log('[INIT] Quiz application starting...');
  initializeQuiz();
  setupEventListeners();
  checkBackendHealth();
});

function initializeQuiz() {
  showPanel('intro');
  updateProgress();
  updateTimer();
  console.log('[INIT] Quiz initialized');
}

function setupEventListeners() {
  elements.startBtn.addEventListener('click', startQuiz);
  elements.stopBtn.addEventListener('click', stopQuiz);
  elements.prevBtn.addEventListener('click', previousQuestion);
  elements.nextBtn.addEventListener('click', nextQuestion);
  elements.submitBtn.addEventListener('click', submitQuiz);
  
  // Radio button listeners
  const radioButtons = document.querySelectorAll('input[type="radio"]');
  radioButtons.forEach(radio => {
    radio.addEventListener('change', handleAnswerChange);
  });

  // Results buttons
  const reviewBtn = $('reviewBtn');
  const retakeBtn = $('retakeBtn');
  if (reviewBtn) reviewBtn.addEventListener('click', reviewAnswers);
  if (retakeBtn) retakeBtn.addEventListener('click', retakeQuiz);

  // Anti-cheating measures
  setupAntiCheating();
  
  console.log('[INIT] Event listeners setup complete');
}

// ===== BACKEND HEALTH CHECK =====
async function checkBackendHealth() {
  try {
    const response = await fetch(`${CONFIG.BACKEND_URL}/health`);
    const data = await response.json();
    console.log('[BACKEND] Health check:', data);
    
    if (!data.detector_ready) {
      console.warn('[BACKEND] Detector not ready!');
      showAlert('Warning: Detection system initializing...', 'warning');
    }
  } catch (error) {
    console.error('[BACKEND] Health check failed:', error);
    showAlert('Warning: Cannot connect to proctoring server', 'danger');
  }
}

// ===== QUIZ FLOW =====
async function startQuiz() {
  try {
    console.log('[QUIZ] Starting quiz...');
    
    // Request camera access
    elements.videoStatus.textContent = 'Requesting camera access...';
    proctoringState.stream = await navigator.mediaDevices.getUserMedia({ 
      video: { 
        width: { ideal: 640 },
        height: { ideal: 480 },
        facingMode: 'user'
      } 
    });
    
    elements.localVideo.srcObject = proctoringState.stream;
    elements.videoStatus.textContent = 'Camera active';
    elements.videoStatus.style.color = '#28a745';
    
    // Update UI
    showPanel('quiz');
    elements.startBtn.disabled = true;
    elements.stopBtn.disabled = false;
    
    // Initialize quiz state
    quizState.isRunning = true;
    quizState.startTime = Date.now();
    quizState.currentQuestion = 0;
    quizState.answers = {};
    
    // Enable controls and show first question
    enableQuizControls();
    showQuestion(0);
    
    // Start timer
    startTimer();
    
    // Start proctoring
    await startProctoring();
    
    updateProctoringStatus('🟢 Active - Monitoring in progress', 'success');
    console.log('[QUIZ] Quiz started successfully');
    
  } catch (error) {
    console.error('[QUIZ] Start error:', error);
    showAlert('Camera access denied. Please enable camera to start the quiz.', 'danger');
    updateProctoringStatus('🔴 Camera Error', 'danger');
    elements.videoStatus.textContent = 'Camera access denied';
    elements.videoStatus.style.color = '#dc3545';
  }
}

function stopQuiz() {
  if (confirm('Are you sure you want to stop the quiz? Your progress will be lost.')) {
    console.log('[QUIZ] Quiz stopped by user');
    endQuiz(false);
  }
}

function endQuiz(submitted = false) {
  console.log('[QUIZ] Ending quiz, submitted:', submitted);
  quizState.isRunning = false;
  
  // Stop timer
  if (quizState.timerInterval) {
    clearInterval(quizState.timerInterval);
    quizState.timerInterval = null;
  }
  
  // Stop proctoring
  stopProctoring();
  
  // Stop camera
  if (proctoringState.stream) {
    proctoringState.stream.getTracks().forEach(track => track.stop());
    elements.localVideo.srcObject = null;
    proctoringState.stream = null;
  }
  
  // Update UI
  elements.startBtn.disabled = false;
  elements.stopBtn.disabled = true;
  disableQuizControls();
  elements.videoStatus.textContent = 'Camera stopped';
  elements.videoStatus.style.color = '#6c757d';
  
  if (submitted) {
    updateProctoringStatus('✅ Quiz Completed', 'success');
  } else {
    updateProctoringStatus('⚫ Quiz Stopped', 'warning');
    showPanel('intro');
  }
}

// ===== PROCTORING SYSTEM =====
async function startProctoring() {
  console.log('[PROCTOR] Starting proctoring system...');
  proctoringState.isActive = true;
  
  // Wait for video to be ready
  await new Promise(resolve => {
    if (elements.localVideo.readyState >= 2) {
      resolve();
    } else {
      elements.localVideo.onloadeddata = resolve;
    }
  });
  
  // Start sending frames to backend
  proctoringState.frameInterval = setInterval(() => {
    sendFrameToBackend();
  }, CONFIG.FRAME_SEND_INTERVAL);
  
  // Start checking results from backend
  proctoringState.resultInterval = setInterval(() => {
    checkDetectionResults();
  }, CONFIG.RESULT_CHECK_INTERVAL);
  
  // Health check not needed since we're showing live video directly
  
  console.log('[PROCTOR] Proctoring system active');
}

function stopProctoring() {
  console.log('[PROCTOR] Stopping proctoring...');
  proctoringState.isActive = false;
  
  if (proctoringState.frameInterval) {
    clearInterval(proctoringState.frameInterval);
    proctoringState.frameInterval = null;
  }
  
  if (proctoringState.resultInterval) {
    clearInterval(proctoringState.resultInterval);
    proctoringState.resultInterval = null;
  }
  
  // Health check interval not used anymore
  
  // Reset video display to show live feed
  showLiveVideo();
  
  console.log('[PROCTOR] Proctoring stopped');
}

async function sendFrameToBackend() {
  if (!proctoringState.isActive || !elements.localVideo.srcObject) {
    return;
  }
  
  try {
    // Capture frame from video
    const canvas = document.createElement('canvas');
    canvas.width = elements.localVideo.videoWidth;
    canvas.height = elements.localVideo.videoHeight;
    
    if (canvas.width === 0 || canvas.height === 0) {
      return; // Video not ready yet
    }
    
    const ctx = canvas.getContext('2d');
    ctx.drawImage(elements.localVideo, 0, 0);
    
    // Convert to base64 with higher quality for better mobile detection
    const b64 = canvas.toDataURL('image/jpeg', 0.9);
    
    // Send to backend
    await fetch(`${CONFIG.BACKEND_URL}/frame`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ b64 })
    });
    
    proctoringState.stats.totalFramesSent++;
    
    // Log every 10th frame to avoid spam
    if (proctoringState.stats.totalFramesSent % 10 === 0) {
      console.log(`[PROCTOR] Frames sent: ${proctoringState.stats.totalFramesSent}`);
    }
    
  } catch (error) {
    console.error('[PROCTOR] Frame send error:', error);
  }
}

async function checkDetectionResults() {
  if (!proctoringState.isActive) return;
  
  try {
    const response = await fetch(`${CONFIG.BACKEND_URL}/result`);
    
    if (!response.ok) {
      console.error('[PROCTOR] Result fetch failed:', response.status);
      return;
    }
    
    const data = await response.json();
    
    if (!data.ready) {
      console.log('[PROCTOR] Backend not ready yet');
      return;
    }
    
    // Log received data for debugging (only when there's an alert to reduce spam)
    if (data.alert) {
      console.log('[PROCTOR] ALERT RECEIVED:', {
        alert: data.alert,
        personCount: data.person_count,
        phoneCount: data.phone_count,
        faceMissing: data.face_missing
      });
    }
    
    // Always show clean live video feed - no detection boxes visible to user
    // Detection runs in background and flags are logged in warnings panel
    showLiveVideo();
    
    // Process alerts
    processDetectionAlert(data);
    
  } catch (error) {
    console.error('[PROCTOR] Result check error:', error);
  }
}

function processDetectionAlert(data) {
  const { alert, person_count, phone_count, face_missing } = data;
  
  // Update consecutive alert counters
  if (alert) {
    if (alert.includes('MULTIPLE PERSONS')) {
      proctoringState.consecutiveAlerts.multiPerson++;
      proctoringState.consecutiveAlerts.noFace = 0;
      proctoringState.consecutiveAlerts.phone = 0;
    } else if (alert.includes('PHONE')) {
      proctoringState.consecutiveAlerts.phone++;
      proctoringState.consecutiveAlerts.noFace = 0;
      proctoringState.consecutiveAlerts.multiPerson = 0;
    } else if (alert.includes('NO FACE')) {
      proctoringState.consecutiveAlerts.noFace++;
      proctoringState.consecutiveAlerts.multiPerson = 0;
      proctoringState.consecutiveAlerts.phone = 0;
    }
    
    // Faster flagging for mobile detection (reduced thresholds)
    const shouldLog = 
      proctoringState.consecutiveAlerts.multiPerson >= 1 ||
      proctoringState.consecutiveAlerts.phone >= 1 ||  // Immediate flagging for mobile
      proctoringState.consecutiveAlerts.noFace >= 3;
    
    if (shouldLog && alert !== proctoringState.lastAlert) {
      logWarning(alert);
      proctoringState.lastAlert = alert;
      
      // Reset counter after logging
      proctoringState.consecutiveAlerts = {
        noFace: 0,
        multiPerson: 0,
        phone: 0
      };
    }
    
    // Show active alert banner
    showAlertBanner(alert);
    
  } else {
    // Reset consecutive counters when no alert
    proctoringState.consecutiveAlerts = {
      noFace: 0,
      multiPerson: 0,
      phone: 0
    };
    hideAlertBanner();
    proctoringState.lastAlert = null;
  }
}

function logWarning(message) {
  const timestamp = new Date().toLocaleTimeString();
  
  proctoringState.warnings.push({
    message,
    timestamp,
    time: Date.now()
  });
  
  proctoringState.stats.totalWarnings++;
  proctoringState.violationCount++;
  
  // Update stats
  if (message.includes('PHONE')) {
    proctoringState.stats.phoneCount++;
  } else if (message.includes('MULTIPLE')) {
    proctoringState.stats.multiPersonCount++;
  } else if (message.includes('NO FACE')) {
    proctoringState.stats.noFaceCount++;
  }
  
  // Add to warnings list
  addWarningToList(message, timestamp);
  
  // Update warning counter
  elements.warningCount.textContent = proctoringState.stats.totalWarnings;
  
  // Update status
  updateProctoringStatus(
    `🟡 Active (${proctoringState.stats.totalWarnings} warnings)`, 
    'warning'
  );
  
  console.log(`[WARNING] CHEATING DETECTED: ${message} at ${timestamp}`);
  console.log(`[STATS] Total warnings: ${proctoringState.stats.totalWarnings}, Phones: ${proctoringState.stats.phoneCount}, Multiple persons: ${proctoringState.stats.multiPersonCount}, No face: ${proctoringState.stats.noFaceCount}`);
}

function addWarningToList(message, timestamp) {
  const listContainer = elements.warningsList;
  
  // Remove "no warnings" message if it exists
  const noWarnings = listContainer.querySelector('.no-warnings');
  if (noWarnings) {
    noWarnings.remove();
  }
  
  // Create warning item
  const warningItem = document.createElement('div');
  warningItem.className = 'warning-item';
  
  const icon = message.includes('PHONE') ? '📱' :
               message.includes('MULTIPLE') ? '👥' : '⚠️';
  
  warningItem.innerHTML = `
    <span class="warning-icon">${icon}</span>
    <div class="warning-details">
      <div class="warning-message">${message}</div>
      <div class="warning-time">${timestamp}</div>
    </div>
  `;
  
  // Add to top of list
  listContainer.insertBefore(warningItem, listContainer.firstChild);
  
  // Limit to 10 visible warnings
  while (listContainer.children.length > 10) {
    listContainer.removeChild(listContainer.lastChild);
  }
  
  // Scroll to top
  listContainer.scrollTop = 0;
}

function showAlertBanner(message) {
  elements.alertBanner.textContent = `${message}`;
  elements.alertBanner.className = 'alert alert-danger';
  elements.alertBanner.classList.remove('hidden');
}

function hideAlertBanner() {
  elements.alertBanner.classList.add('hidden');
}

function showLiveVideo() {
  // Show live video and hide annotated preview
  elements.localVideo.style.display = 'block';
  elements.localVideo.style.position = 'relative';
  elements.localVideo.style.zIndex = '1';
  
  elements.annotatedPreview.style.display = 'none';
  
  console.log('[PROCTOR] Showing live video feed');
}

// Health check function removed - not needed for clean video feed

// ===== QUIZ CONTROLS =====
function enableQuizControls() {
  document.querySelectorAll('input[type="radio"]').forEach(radio => {
    radio.disabled = false;
  });
  elements.prevBtn.disabled = false;
  elements.nextBtn.disabled = false;
}

function disableQuizControls() {
  document.querySelectorAll('input[type="radio"]').forEach(radio => {
    radio.disabled = true;
  });
  elements.prevBtn.disabled = true;
  elements.nextBtn.disabled = true;
  elements.submitBtn.disabled = true;
}

function showQuestion(index) {
  const questions = document.querySelectorAll('.question-block');
  questions.forEach((q, i) => {
    q.style.display = i === index ? 'block' : 'none';
  });
  
  quizState.currentQuestion = index;
  
  // Update navigation
  elements.prevBtn.disabled = index === 0;
  elements.nextBtn.style.display = index === CONFIG.TOTAL_QUESTIONS - 1 ? 'none' : 'inline-block';
  elements.submitBtn.style.display = index === CONFIG.TOTAL_QUESTIONS - 1 ? 'inline-block' : 'none';
  
  // Enable submit if all answered
  const allAnswered = Object.keys(quizState.answers).length === CONFIG.TOTAL_QUESTIONS;
  elements.submitBtn.disabled = !allAnswered;
  
  updateProgress();
}

function previousQuestion() {
  if (quizState.currentQuestion > 0) {
    showQuestion(quizState.currentQuestion - 1);
  }
}

function nextQuestion() {
  if (quizState.currentQuestion < CONFIG.TOTAL_QUESTIONS - 1) {
    showQuestion(quizState.currentQuestion + 1);
  }
}

function handleAnswerChange(event) {
  quizState.answers[event.target.name] = event.target.value;
  updateProgress();
  
  // Enable submit if on last question and all answered
  if (quizState.currentQuestion === CONFIG.TOTAL_QUESTIONS - 1) {
    const allAnswered = Object.keys(quizState.answers).length === CONFIG.TOTAL_QUESTIONS;
    elements.submitBtn.disabled = !allAnswered;
  }
}

// ===== QUIZ SUBMISSION =====
function submitQuiz() {
  const answeredCount = Object.keys(quizState.answers).length;
  
  if (answeredCount < CONFIG.TOTAL_QUESTIONS) {
    const unanswered = CONFIG.TOTAL_QUESTIONS - answeredCount;
    if (!confirm(`You have ${unanswered} unanswered question(s). Submit anyway?`)) {
      return;
    }
  }
  
  const results = calculateScore();
  displayResults(results);
  endQuiz(true);
}

function calculateScore() {
  let correct = 0;
  const breakdown = [];
  
  for (let i = 1; i <= CONFIG.TOTAL_QUESTIONS; i++) {
    const questionId = `q${i}`;
    const userAnswer = quizState.answers[questionId];
    const correctAnswer = correctAnswers[questionId];
    const isCorrect = userAnswer === correctAnswer;
    
    if (isCorrect) correct++;
    
    breakdown.push({
      question: i,
      correct: isCorrect,
      userAnswer: userAnswer || 'Not answered',
      correctAnswer
    });
  }
  
  const percentage = Math.round((correct / CONFIG.TOTAL_QUESTIONS) * 100);
  const passed = percentage >= (CONFIG.PASSING_SCORE * 100);
  
  return { correct, total: CONFIG.TOTAL_QUESTIONS, percentage, passed, breakdown };
}

function displayResults(results) {
  showPanel('results');
  
  $('scorePercentage').textContent = `${results.percentage}%`;
  $('scoreText').textContent = `${results.correct} / ${results.total} Correct`;
  
  const statusDiv = document.querySelector('.score-status');
  const statusHeader = $('passFailStatus');
  const statusMessage = $('statusMessage');
  
  if (results.passed) {
    statusDiv.classList.add('pass');
    statusDiv.classList.remove('fail');
    statusHeader.textContent = '✓ PASSED';
    statusMessage.textContent = 'Congratulations! You passed the quiz.';
  } else {
    statusDiv.classList.add('fail');
    statusDiv.classList.remove('pass');
    statusHeader.textContent = '✗ FAILED';
    statusMessage.textContent = 'Keep learning and try again!';
  }
  
  // Question breakdown
  const resultsContainer = $('questionResults');
  resultsContainer.innerHTML = '';
  
  results.breakdown.forEach(item => {
    const div = document.createElement('div');
    div.className = `result-item ${item.correct ? 'correct' : 'incorrect'}`;
    div.innerHTML = `
      <span class="result-item-label">Question ${item.question}</span>
      <span class="result-item-status">${item.correct ? '✓ Correct' : '✗ Incorrect'}</span>
    `;
    resultsContainer.appendChild(div);
  });
  
  // Proctoring summary
  $('totalWarnings').textContent = proctoringState.stats.totalWarnings;
  $('violationCount').textContent = proctoringState.violationCount;
  
  const finalStatus = $('finalProctoringStatus');
  if (proctoringState.stats.totalWarnings === 0) {
    finalStatus.textContent = 'No issues detected';
    finalStatus.style.color = '#28a745';
  } else if (proctoringState.stats.totalWarnings <= 3) {
    finalStatus.textContent = `${proctoringState.stats.totalWarnings} minor warnings`;
    finalStatus.style.color = '#ffc107';
  } else {
    finalStatus.textContent = `${proctoringState.stats.totalWarnings} warnings - Review required`;
    finalStatus.style.color = '#dc3545';
  }
}

function reviewAnswers() {
  showPanel('quiz');
  disableQuizControls();
  showQuestion(0);
  
  for (let i = 1; i <= CONFIG.TOTAL_QUESTIONS; i++) {
    const questionId = `q${i}`;
    const userAnswer = quizState.answers[questionId];
    const correctAnswer = correctAnswers[questionId];
    
    const questionBlock = document.querySelector(`[data-question-id="${questionId}"]`);
    const radios = questionBlock.querySelectorAll('input[type="radio"]');
    
    radios.forEach(radio => {
      const label = radio.nextElementSibling;
      if (radio.value === correctAnswer) {
        label.style.color = '#28a745';
        label.style.fontWeight = 'bold';
      }
      if (radio.value === userAnswer && userAnswer !== correctAnswer) {
        label.style.color = '#dc3545';
        label.style.fontWeight = 'bold';
      }
    });
  }
}

function retakeQuiz() {
  quizState = {
    isRunning: false,
    currentQuestion: 0,
    answers: {},
    startTime: null,
    timeRemaining: CONFIG.TIME_LIMIT_MINUTES * 60,
    timerInterval: null
  };
  
  proctoringState.warnings = [];
  proctoringState.violationCount = 0;
  proctoringState.stats = {
    totalFramesSent: 0,
    totalWarnings: 0,
    noFaceCount: 0,
    multiPersonCount: 0,
    phoneCount: 0
  };
  
  document.querySelectorAll('input[type="radio"]').forEach(radio => {
    radio.checked = false;
    radio.nextElementSibling.style.color = '';
    radio.nextElementSibling.style.fontWeight = '';
  });
  
  // Reset warnings list
  elements.warningsList.innerHTML = '<p class="no-warnings">No warnings yet. Keep your face visible!</p>';
  elements.warningCount.textContent = '0';
  
  showPanel('intro');
  updateProgress();
  updateTimer();
}

// ===== TIMER =====
function startTimer() {
  quizState.timerInterval = setInterval(() => {
    quizState.timeRemaining--;
    updateTimer();
    
    if (quizState.timeRemaining <= 0) {
      showAlert('⏰ Time is up! Quiz will be auto-submitted.', 'danger');
      setTimeout(() => submitQuiz(), 2000);
    } else if (quizState.timeRemaining === 60) {
      showAlert('Only 1 minute remaining!', 'warning');
    } else if (quizState.timeRemaining === 180) {
      showAlert('⏰ 3 minutes remaining', 'warning');
    }
  }, 1000);
}

function updateTimer() {
  const minutes = Math.floor(quizState.timeRemaining / 60);
  const seconds = quizState.timeRemaining % 60;
  elements.timerDisplay.textContent = 
    `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  
  if (quizState.timeRemaining <= 60) {
    elements.timerDisplay.style.color = '#dc3545';
  } else if (quizState.timeRemaining <= 180) {
    elements.timerDisplay.style.color = '#ffc107';
  } else {
    elements.timerDisplay.style.color = 'white';
  }
}

function updateProgress() {
  const answered = Object.keys(quizState.answers).length;
  elements.progressDisplay.textContent = `${answered} / ${CONFIG.TOTAL_QUESTIONS}`;
}

// ===== UI HELPERS =====
function showPanel(panel) {
  elements.introPanel.style.display = panel === 'intro' ? 'block' : 'none';
  elements.quizPanel.style.display = panel === 'quiz' ? 'block' : 'none';
  elements.resultsPanel.style.display = panel === 'results' ? 'block' : 'none';
}

function showAlert(message, type) {
  elements.alertBanner.textContent = message;
  elements.alertBanner.className = `alert alert-${type}`;
  elements.alertBanner.classList.remove('hidden');
  
  setTimeout(() => {
    elements.alertBanner.classList.add('hidden');
  }, 5000);
}

function updateProctoringStatus(text, type) {
  elements.proctorStatusText.innerHTML = `<span class="status-indicator"></span> ${text}`;
}

// ===== ANTI-CHEATING =====
function setupAntiCheating() {
  // Disable right-click during quiz
  document.addEventListener('contextmenu', e => {
    if (quizState.isRunning) {
      e.preventDefault();
      showAlert('Right-click disabled during quiz', 'warning');
    }
  });

  // Prevent developer tools shortcuts
  document.addEventListener('keydown', e => {
    if (quizState.isRunning) {
      if (e.key === 'F12' || 
          (e.ctrlKey && e.shiftKey && ['I', 'J', 'C'].includes(e.key)) ||
          (e.ctrlKey && e.key === 'u')) {
        e.preventDefault();
        showAlert('This action is not allowed!', 'danger');
      }
    }
  });

  // Warn before leaving page
  window.addEventListener('beforeunload', e => {
    if (quizState.isRunning) {
      e.preventDefault();
      e.returnValue = 'Quiz in progress. Are you sure you want to leave?';
      return e.returnValue;
    }
  });
}

console.log('[INIT] Quiz system loaded successfully');