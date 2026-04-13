(() => {
  const token = window.location.pathname.split("/").pop();
  const cameraEl = document.getElementById("camera");
  const candidateLabel = document.getElementById("candidateLabel");
  const qIndex = document.getElementById("qIndex");
  const qTotal = document.getElementById("qTotal");
  const questionText = document.getElementById("questionText");
  const answerInput = document.getElementById("answerInput");
  const submitBtn = document.getElementById("submitBtn");
  const speakBtn = document.getElementById("speakBtn");
  const micBtn = document.getElementById("micBtn");
  const faceMetric = document.getElementById("faceMetric");
  const voiceMetric = document.getElementById("voiceMetric");
  const statusBar = document.getElementById("statusBar");

  let faceVisible = false;
  let voiceEnergy = 0.0;
  let speechEnabled = true;
  let currentQuestion = "";
  let mediaRecorder = null;
  let recordingChunks = [];
  let answering = false;
  let speechPoll = null;
  let silenceMs = 0;
  let transcriptSinceQuestion = "";
  const SILENCE_ADVANCE_MS = 2600;
  const MAX_ANSWER_MS = 28000;
  let answerStartedAt = 0;

  const setStatus = (txt) => { statusBar.textContent = txt; };
  const parseJsonSafe = async (res) => {
    const raw = await res.text();
    try {
      return JSON.parse(raw);
    } catch (_) {
      return { success: false, detail: raw || `HTTP ${res.status}` };
    }
  };
  const speakQuestion = async (text) => {
    if (!speechEnabled || !text) return;
    try {
      setStatus("AI interviewer is speaking...");
      const res = await fetch(`/api/v1/interview/${token}/tts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (!res.ok) {
        const err = await parseJsonSafe(res);
        throw new Error(err.detail || "TTS failed");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      await audio.play();
      audio.onended = () => {
        URL.revokeObjectURL(url);
        setStatus("Your turn. Speak now...");
        startAutoAnswerCapture();
      };
    } catch (e) {
      setStatus(e.message || "TTS unavailable. Please read question on screen.");
    }
  };

  async function startInterview() {
    const res = await fetch(`/api/v1/interview/${token}/start`, { method: "POST" });
    const data = await parseJsonSafe(res);
    if (!res.ok || !data.success) throw new Error(data.detail || "Failed to start interview");
    candidateLabel.textContent = `Candidate: ${data.candidate_name || "Interviewee"}`;
    qIndex.textContent = `Question ${data.question_index + 1}`;
    qTotal.textContent = `/ ${data.total_questions}`;
    currentQuestion = data.question || "";
    questionText.textContent = currentQuestion;
    await speakQuestion(data.question);
    setStatus("Interview started. Speak naturally.");
  }

  async function sendMetrics() {
    try {
      await fetch(`/api/v1/interview/${token}/metrics`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ face_visible: faceVisible, voice_energy: voiceEnergy }),
      });
    } catch (_) {
      // Keep UI responsive even if network blips.
    }
  }

  async function submitAnswer() {
    const answer = answerInput.value.trim();
    if (!answer) {
      setStatus("Please enter an answer first.");
      return;
    }

    submitBtn.disabled = true;
    try {
      stopAutoAnswerCapture();
      const res = await fetch(`/api/v1/interview/${token}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answer }),
      });
      const data = await parseJsonSafe(res);
      if (!res.ok || !data.success) throw new Error(data.detail || "Answer submission failed");

      if (data.completed) {
        qIndex.textContent = "Completed";
        questionText.textContent = "Interview completed. Thank you.";
        answerInput.value = "";
        answerInput.disabled = true;
        submitBtn.disabled = true;
        micBtn.disabled = true;
        speakBtn.disabled = true;
        setStatus("Interview completed successfully.");
        await speakQuestion("Thank you. Your interview is now completed.");
        return;
      }

      qIndex.textContent = `Question ${data.question_index + 1}`;
      qTotal.textContent = `/ ${data.total_questions}`;
      currentQuestion = data.question || "";
      questionText.textContent = currentQuestion;
      await speakQuestion(data.question);
      answerInput.value = "";
      transcriptSinceQuestion = "";
      setStatus("Next question started. Speak your answer.");
    } catch (err) {
      setStatus(err.message);
    } finally {
      if (!answerInput.disabled) submitBtn.disabled = false;
    }
  }

  async function initCameraAndFaceDetection() {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    cameraEl.srcObject = stream;

    const FaceDetectionCtor =
      (window.FaceDetection && window.FaceDetection.FaceDetection)
      || window.FaceDetection;
    if (!FaceDetectionCtor) {
      throw new Error("MediaPipe FaceDetection not loaded");
    }

    const faceDetection = new FaceDetectionCtor({
      locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_detection/${file}`,
    });
    faceDetection.setOptions({
      model: "short",
      minDetectionConfidence: 0.5,
    });
    faceDetection.onResults((results) => {
      faceVisible = (results.detections || []).length > 0;
      faceMetric.textContent = faceVisible ? "Visible" : "Not visible";
    });

    const camera = new Camera(cameraEl, {
      onFrame: async () => {
        await faceDetection.send({ image: cameraEl });
      },
      width: 640,
      height: 480,
    });
    camera.start();
  }

  async function initVoiceEnergyMeter() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const source = audioCtx.createMediaStreamSource(stream);
    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 512;
    source.connect(analyser);
    const data = new Uint8Array(analyser.frequencyBinCount);

    setInterval(() => {
      analyser.getByteFrequencyData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i += 1) sum += data[i];
      voiceEnergy = (sum / data.length) / 255;
      voiceMetric.textContent = voiceEnergy.toFixed(2);
    }, 500);
  }

  async function sendAudioForTranscription(blob) {
    const form = new FormData();
    form.append("audio", blob, "answer.webm");
    const res = await fetch(`/api/v1/interview/${token}/stt`, {
      method: "POST",
      body: form,
    });
    const data = await parseJsonSafe(res);
    if (!res.ok || !data.success) throw new Error(data.detail || "Transcription failed");
    if (data.text) {
      transcriptSinceQuestion += (transcriptSinceQuestion ? " " : "") + data.text;
      answerInput.value = transcriptSinceQuestion.trim();
      silenceMs = 0;
    }
  }

  async function initRecorder() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      micBtn.disabled = true;
      micBtn.textContent = "Mic Unavailable";
      return;
    }
    const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    mediaRecorder = new MediaRecorder(micStream, { mimeType: "audio/webm" });
    mediaRecorder.ondataavailable = (evt) => {
      if (evt.data && evt.data.size > 0) recordingChunks.push(evt.data);
    };
    mediaRecorder.onstop = async () => {
      micBtn.dataset.state = "off";
      micBtn.textContent = "Recording Off";
      try {
        const blob = new Blob(recordingChunks, { type: "audio/webm" });
        recordingChunks = [];
        if (blob.size > 2500) {
          await sendAudioForTranscription(blob);
        } else {
          silenceMs += 1500;
        }
      } catch (e) {
        setStatus(e.message || "STT failed.");
      }
    };
  }

  function startAutoAnswerCapture() {
    if (!mediaRecorder || answering) return;
    answering = true;
    silenceMs = 0;
    answerStartedAt = Date.now();
    micBtn.dataset.state = "on";
    micBtn.textContent = "Listening...";
    setStatus("Listening... answer naturally.");

    speechPoll = setInterval(async () => {
      if (!answering || !mediaRecorder) return;
      try {
        recordingChunks = [];
        mediaRecorder.start();
        setTimeout(() => {
          if (mediaRecorder.state === "recording") mediaRecorder.stop();
        }, 1400);
      } catch (_) {
        // ignore recorder state races
      }

      const elapsed = Date.now() - answerStartedAt;
      const longEnough = answerInput.value.trim().length > 18;
      if ((silenceMs >= SILENCE_ADVANCE_MS && longEnough) || elapsed >= MAX_ANSWER_MS) {
        stopAutoAnswerCapture();
        if (answerInput.value.trim().length > 0) {
          submitAnswer();
        } else {
          setStatus("Could not detect answer clearly. Please speak again.");
          startAutoAnswerCapture();
        }
      }
    }, 1700);
  }

  function stopAutoAnswerCapture() {
    answering = false;
    if (speechPoll) {
      clearInterval(speechPoll);
      speechPoll = null;
    }
    micBtn.dataset.state = "off";
    micBtn.textContent = "Recording Off";
  }

  function wireUI() {
    submitBtn.addEventListener("click", submitAnswer);
    if (speakBtn) {
      speakBtn.addEventListener("click", async () => {
        if (!currentQuestion) {
          setStatus("No question available to speak yet.");
          return;
        }
        await speakQuestion(currentQuestion);
      });
    }
    micBtn.addEventListener("click", async () => {
      if (!mediaRecorder) return;
      if (answering) {
        stopAutoAnswerCapture();
        setStatus("Auto listening paused.");
      } else {
        startAutoAnswerCapture();
      }
    });
  }

  async function boot() {
    try {
      await startInterview();
      await initCameraAndFaceDetection();
      await initVoiceEnergyMeter();
      await initRecorder();
      wireUI();
      setInterval(sendMetrics, 2500);
    } catch (err) {
      setStatus(`Failed to initialize interview: ${err.message}`);
    }
  }

  boot();
})();
