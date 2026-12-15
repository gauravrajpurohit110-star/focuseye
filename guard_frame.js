import { FilesetResolver, FaceLandmarker } from "./vendor/vision_bundle.mjs";

const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
const CHANNEL_TOKEN = hashParams.get("token") || "";

const dot = document.getElementById("dot");
const statusShort = document.getElementById("statusShort");
const detailText = document.getElementById("detailText");
const toggleBtn = document.getElementById("toggleBtn");
const gearBtn = document.getElementById("gearBtn");
const drawer = document.getElementById("drawer");

const soundToggle = document.getElementById("soundToggle");
const reminderToggle = document.getElementById("reminderToggle");
const autoResumeToggle = document.getElementById("autoResumeToggle");
const previewToggle = document.getElementById("previewToggle");
const graceSlider = document.getElementById("graceSlider");
const graceVal = document.getElementById("graceVal");
const motivSlider = document.getElementById("motivSlider");
const motivVal = document.getElementById("motivVal");
const fpsSelect = document.getElementById("fpsSelect");
const testSoundBtn = document.getElementById("testSoundBtn");
const hidePillBtn = document.getElementById("hidePillBtn");
const uploadClipBtn = document.getElementById("uploadClipBtn");
const clearClipBtn = document.getElementById("clearClipBtn");
const clipFileInput = document.getElementById("clipFileInput");
const clipNameEl = document.getElementById("clipName");
const previewWrap = document.getElementById("previewWrap");
const camVideo = document.getElementById("camVideo");

let drawerOpen = false;
let guardEnabled = false;
let ytPlaying = false;
let ytPausedByGuard = false;
let ytHidden = false;
let ytInPiP = false;

let faceDetector = null;
let detectorLoading = false;
let detectorError = null;
let permissionBlocked = false;
let stream = null;
let detectTimer = null;

let awayStartMs = null;
let focusedFrames = 0;
let lastActionMs = 0;
let pausedAtMs = 0;
let motivationPlayed = false;
let lastTimestampMs = 0;
let lifecycleQueue = Promise.resolve();
let permissionVerified = false;
let customClipDataUrl = "";
let activeClipAudio = null;

function playMotivationSound() {
  if (customClipDataUrl) {
    try {
      if (activeClipAudio) {
        activeClipAudio.pause();
        activeClipAudio = null;
      }
      const audio = new Audio(customClipDataUrl);
      audio.volume = 0.9;
      activeClipAudio = audio;
      audio.play().catch(() => {
        sendToParent({ type: "PLAY_CUE", cue: "reminder" });
      });
      return;
    } catch {
      // Fallback to gentle chime
    }
  }
  sendToParent({ type: "PLAY_CUE", cue: "reminder" });
}

function sendToParent(payload) {
  window.parent.postMessage({ ...payload, token: CHANNEL_TOKEN }, "*");
}

function setStatus(shortLabel, cls, detail) {
  statusShort.textContent = shortLabel;
  dot.className = "dot" + (cls ? ` ${cls}` : "");
  if (detail) detailText.textContent = detail;
}

function updatePanelSize() {
  const height = drawerOpen ? (previewToggle.checked ? 500 : 405) : 32;
  const width = drawerOpen ? 275 : 186;
  sendToParent({ type: "RESIZE_PANEL", width, height, open: drawerOpen });
}

function saveSettings() {
  chrome.storage.local.set({
    guardEnabled,
    soundEnabled: soundToggle.checked,
    reminderEnabled: reminderToggle.checked,
    autoResume: autoResumeToggle.checked,
    graceSec: parseFloat(graceSlider.value),
    motivationSec: parseInt(motivSlider.value, 10),
    fps: parseInt(fpsSelect.value, 10)
  });
  sendToParent({ type: "SYNC_SOUND_PREF", soundEnabled: soundToggle.checked });
}

async function loadSettings() {
  const data = await chrome.storage.local.get({
    guardEnabled: false,
    soundEnabled: true,
    reminderEnabled: true,
    autoResume: true,
    graceSec: 2.0,
    motivationSec: 10,
    fps: 3,
    customClipName: "",
    customClipDataUrl: ""
  });
  guardEnabled = Boolean(data.guardEnabled);
  soundToggle.checked = data.soundEnabled;
  reminderToggle.checked = data.reminderEnabled;
  autoResumeToggle.checked = data.autoResume;
  graceSlider.value = String(data.graceSec);
  graceVal.textContent = `${Number(data.graceSec).toFixed(1)}s`;
  motivSlider.value = String(data.motivationSec);
  motivVal.textContent = `${Number(data.motivationSec)}s`;
  fpsSelect.value = String(data.fps);
  customClipDataUrl = data.customClipDataUrl || "";
  clipNameEl.textContent = data.customClipName || "Default Chime";

  toggleBtn.textContent = guardEnabled ? "Off" : "Enable";
  toggleBtn.className = guardEnabled ? "btn-off" : "btn-on";
  sendToParent({ type: "SYNC_SOUND_PREF", soundEnabled: soundToggle.checked });
  sendToParent({ type: "SYNC_GUARD_STATE", enabled: guardEnabled });
}

async function ensureDetector() {
  if (faceDetector || detectorLoading) return;
  detectorLoading = true;
  detectorError = null;
  setStatus("Loading AI...", "paused", "Loading local MediaPipe face detector...");
  try {
    const loadPromise = (async () => {
      const vision = await FilesetResolver.forVisionTasks("./vendor/wasm");
      return await FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: "./vendor/face_landmarker.task"
        },
        runningMode: "VIDEO",
        numFaces: 1,
        minFaceDetectionConfidence: 0.65,
        minFacePresenceConfidence: 0.65,
        minTrackingConfidence: 0.65,
        outputFaceBlendshapes: true
      });
    })();

    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error("AI model load timed out (12s)")), 12000)
    );

    faceDetector = await Promise.race([loadPromise, timeoutPromise]);
  } catch (err) {
    detectorError = err?.message || String(err);
    setStatus("AI Error", "away", `Model load error: ${detectorError}`);
  } finally {
    detectorLoading = false;
  }
}

async function startCamera() {
  if (permissionBlocked) return false;
  if (stream) {
    const track = stream.getVideoTracks()[0];
    if (track && track.readyState === "live") return true;
    stopCamera();
  }

  try {
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 320 }, height: { ideal: 240 } },
        audio: false
      });
    } catch (constraintErr) {
      if (constraintErr.name === "OverconstrainedError") {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      } else {
        throw constraintErr;
      }
    }

    camVideo.srcObject = stream;
    await camVideo.play();
    const track = stream.getVideoTracks()[0];
    if (!track || track.readyState === "ended") {
      throw new Error(`Camera track ended (${track?.readyState})`);
    }
    permissionBlocked = false;
    permissionVerified = true;
    return true;
  } catch (err) {
    stopCamera();
    if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
      permissionBlocked = true;
      drawerOpen = true;
      drawer.classList.add("open");
      updatePanelSize();
      setStatus(
        "Allow Cam",
        "away",
        "Camera blocked on youtube.com. Click the camera/lock icon in Brave's address bar, set Camera to Allow, then click Enable."
      );
    } else {
      setStatus("Cam Error", "away", `Camera error (${err.name}): ${err.message}`);
    }
    return false;
  }
}

function stopCamera() {
  focusedFrames = 0;
  if (detectTimer) {
    clearTimeout(detectTimer);
    detectTimer = null;
  }
  if (stream) {
    stream.getTracks().forEach((t) => t.stop());
    stream = null;
  }
  camVideo.srcObject = null;
}

function isFaceAttentive(result) {
  const landmarksList = result?.faceLandmarks;
  if (!landmarksList || landmarksList.length === 0) {
    return { attentive: false, reason: "No face", yaw: 90 };
  }

  const lm = landmarksList[0];
  if (!lm || lm.length < 468) {
    return { attentive: false, reason: "Partial face", yaw: 90 };
  }

  // 3D landmarks: 33=rightEyeOuter, 263=leftEyeOuter, 1=noseTip, 234=rightCheek, 454=leftCheek
  const rightEye = lm[33];
  const leftEye = lm[263];
  const nose = lm[1];
  const rightCheek = lm[234];
  const leftCheek = lm[454];

  const eyeSpan = Math.hypot(leftEye.x - rightEye.x, leftEye.y - rightEye.y);
  if (eyeSpan < 0.04) {
    return { attentive: false, reason: "Too far / profile", yaw: 90 };
  }

  // True 3D head yaw angle (degrees) from left-to-right cheek depth vector
  const dxCheek = leftCheek.x - rightCheek.x;
  const dzCheek = leftCheek.z - rightCheek.z;
  const yawDeg = Math.abs((Math.atan2(dzCheek, Math.max(1e-4, Math.abs(dxCheek))) * 180) / Math.PI);
  if (yawDeg > 28) {
    return { attentive: false, reason: "Turned away", yaw: yawDeg };
  }

  // 2D horizontal eye-nose symmetry backup
  const midEyeX = (leftEye.x + rightEye.x) * 0.5;
  const midEyeY = (leftEye.y + rightEye.y) * 0.5;
  const yaw2D = Math.abs(nose.x - midEyeX) / eyeSpan;
  if (yaw2D > 0.25) {
    return { attentive: false, reason: "Turned away", yaw: Math.max(yawDeg, yaw2D * 90) };
  }

  // Looking sharply down (e.g. at phone)
  const eyeToNoseY = nose.y - midEyeY;
  if (eyeToNoseY / eyeSpan < 0.12) {
    return { attentive: false, reason: "Looking down", yaw: yawDeg };
  }

  // Eyes closed check via blendshapes
  const cats = result?.faceBlendshapes?.[0]?.categories;
  if (cats && cats.length > 0) {
    let blinkL = 0;
    let blinkR = 0;
    for (const c of cats) {
      if (c.categoryName === "eyeBlinkLeft") blinkL = c.score;
      else if (c.categoryName === "eyeBlinkRight") blinkR = c.score;
    }
    if (blinkL > 0.65 && blinkR > 0.65) {
      return { attentive: false, reason: "Eyes closed", yaw: yawDeg };
    }
  }

  return { attentive: true, reason: "Focused", yaw: yawDeg };
}

/**
 * Stricter second-stage verification used ONLY when auto-paused before resuming:
 * confirms head is squarely forward AND both eyes are open and looking at the screen.
 */
function areBothEyesReadyToResume(result) {
  const lm = result?.faceLandmarks?.[0];
  if (!lm || lm.length < 468) {
    return { ready: false, reason: "Need both eyes" };
  }

  // Right eye: outer=33, inner=133, top=159, bottom=145
  // Left eye:  inner=362, outer=263, top=386, bottom=374
  const rW = Math.hypot(lm[133].x - lm[33].x, lm[133].y - lm[33].y);
  const lW = Math.hypot(lm[263].x - lm[362].x, lm[263].y - lm[362].y);
  const maxW = Math.max(rW, lW);
  const minW = Math.min(rW, lW);
  if (maxW < 0.015 || minW / maxW < 0.62) {
    return { ready: false, reason: "Turn both eyes to screen" };
  }

  // Both eyelids must be open
  const rOpen = Math.abs(lm[145].y - lm[159].y) / rW;
  const lOpen = Math.abs(lm[374].y - lm[386].y) / lW;
  if (rOpen < 0.15 || lOpen < 0.15) {
    return { ready: false, reason: "Open both eyes" };
  }

  // Check blendshapes for blink & eye gaze direction (not looking sideways/down)
  const cats = result?.faceBlendshapes?.[0]?.categories;
  if (cats && cats.length > 0) {
    const scores = {};
    for (const c of cats) scores[c.categoryName] = c.score;

    if ((scores.eyeBlinkLeft || 0) > 0.45 || (scores.eyeBlinkRight || 0) > 0.45) {
      return { ready: false, reason: "Open both eyes" };
    }
    if (
      (scores.eyeLookOutLeft || 0) > 0.48 ||
      (scores.eyeLookOutRight || 0) > 0.48 ||
      (scores.eyeLookInLeft || 0) > 0.48 ||
      (scores.eyeLookInRight || 0) > 0.48 ||
      (scores.eyeLookDownLeft || 0) > 0.55 ||
      (scores.eyeLookDownRight || 0) > 0.55
    ) {
      return { ready: false, reason: "Look at screen" };
    }
  }

  return { ready: true, reason: "Both eyes focused" };
}

function scheduleNextFrame() {
  if (!guardEnabled || !stream) return;
  const fps = parseInt(fpsSelect.value, 10) || 3;
  const intervalMs = ytPausedByGuard ? Math.min(200, Math.round(1000 / fps)) : Math.round(1000 / fps);
  detectTimer = setTimeout(runDetectionTick, intervalMs);
}

function runDetectionTick() {
  if (!guardEnabled || !stream) return;

  const track = stream.getVideoTracks()[0];
  if (!track || track.readyState !== "live") {
    stopCamera();
    setStatus("Cam Off", "away", "Camera track ended unexpectedly.");
    return;
  }

  if (!faceDetector || camVideo.readyState < 2 || camVideo.videoWidth === 0) {
    const waitReason = !faceDetector
      ? detectorError
        ? `Model error: ${detectorError}`
        : "Loading AI model..."
      : `Waiting camera frame (rs=${camVideo.readyState}, w=${camVideo.videoWidth})`;
    setStatus("Starting...", "paused", waitReason);
    scheduleNextFrame();
    return;
  }

  const now = performance.now();
  const ts = Math.max(lastTimestampMs + 1, Math.floor(now));
  lastTimestampMs = ts;
  let result = null;
  try {
    result = faceDetector.detectForVideo(camVideo, ts);
  } catch {
    scheduleNextFrame();
    return;
  }

  const { attentive, reason, yaw } = isFaceAttentive(result);
  const graceMs = parseFloat(graceSlider.value) * 1000;

  if (ytPausedByGuard) {
    // Stage 1 (previous check: attentive && yaw <= 24) + Stage 2 (both eyes open & looking at screen)
    const eyeCheck = attentive && yaw <= 24 ? areBothEyesReadyToResume(result) : { ready: false, reason };
    if (eyeCheck.ready) {
      awayStartMs = null;
      focusedFrames++;
      if (autoResumeToggle.checked && !ytPlaying && focusedFrames >= 2 && now - lastActionMs > 1000) {
        ytPausedByGuard = false;
        motivationPlayed = false;
        lastActionMs = now;
        sendToParent({ type: "PLAY_VIDEO" });
        if (soundToggle.checked) sendToParent({ type: "PLAY_CUE", cue: "resume" });
        setStatus(`Focused (${fpsSelect.value}fps)`, "active", `Focused • Resumed on both eyes`);
      } else {
        setStatus("Refocusing...", "active", "Both eyes detected • Confirming resume...");
      }
    } else {
      focusedFrames = 0;
      const awaySincePauseSec = Math.floor((now - pausedAtMs) / 1000);
      const motivationDelayMs = (parseInt(motivSlider.value, 10) || 10) * 1000;
      setStatus(
        motivationPlayed ? "Refocus!" : `Auto-Paused (${awaySincePauseSec}s)`,
        "paused",
        `${eyeCheck.reason} • Look with both eyes to resume`
      );

      if (reminderToggle.checked && !motivationPlayed && now - pausedAtMs >= motivationDelayMs) {
        motivationPlayed = true;
        if (soundToggle.checked) playMotivationSound();
      }

      if (now - pausedAtMs >= 120000) {
        stopCamera();
        setStatus("Sleeping", "paused", "Camera slept after 2m away. Press Play when back.");
        return;
      }
    }
  } else if (attentive) {
    awayStartMs = null;
    focusedFrames++;
    setStatus(
      ytPlaying ? `Focused (${fpsSelect.value}fps)` : "Focused",
      "active",
      ytPlaying
        ? `Focused • ${fpsSelect.value} FPS • yaw ${yaw.toFixed(0)}°`
        : "Focused • Waiting for YouTube playback"
    );
  } else {
    focusedFrames = 0;
    if (awayStartMs === null) awayStartMs = now;
    const elapsedAway = now - awayStartMs;

    if (ytPlaying && elapsedAway >= graceMs && now - lastActionMs > 1200) {
      ytPausedByGuard = true;
      lastActionMs = now;
      pausedAtMs = now;
      motivationPlayed = false;
      sendToParent({ type: "PAUSE_VIDEO" });
      if (soundToggle.checked) sendToParent({ type: "PLAY_CUE", cue: "distracted" });
    } else if (ytPlaying) {
      const remain = Math.max(0, (graceMs - elapsedAway) / 1000).toFixed(1);
      setStatus(`${reason} ${remain}s`, "away", `${reason} • Pausing in ${remain}s...`);
    }
  }

  scheduleNextFrame();
}

function syncCameraLifecycle() {
  lifecycleQueue = lifecycleQueue.then(runLifecycleSync).catch(() => {});
  return lifecycleQueue;
}

async function runLifecycleSync() {
  if (!guardEnabled) {
    stopCamera();
    setStatus("FOCUSEYE", "", "Off (0% CPU & 0W camera). Click Enable when ready.");
    return;
  }

  if (permissionBlocked) {
    stopCamera();
    return;
  }

  const shouldWatch = (ytPlaying || ytPausedByGuard) && !ytHidden;
  if (!shouldWatch) {
    // Request camera permission once on Enable click even if YouTube is idle, then release immediately
    if (!permissionVerified) {
      const ok = await startCamera();
      if (ok) stopCamera();
      if (permissionBlocked) return;
    } else {
      stopCamera();
    }
    const idleLabel = ytHidden ? (ytInPiP ? "PiP (0W)" : "Paused (0W)") : "Idle (0W)";
    const idleDetail = ytHidden
      ? ytInPiP
        ? "PiP active in another tab (camera OFF)."
        : "Tab hidden/minimized (video & camera paused)."
      : "Only active while playing a video (camera OFF).";
    setStatus(idleLabel, "", idleDetail);
    return;
  }

  await ensureDetector();
  if (detectorError || !guardEnabled || ytHidden || !(ytPlaying || ytPausedByGuard)) {
    if (!detectorError) stopCamera();
    return;
  }

  const camOk = await startCamera();
  if (!guardEnabled || ytHidden || !(ytPlaying || ytPausedByGuard)) {
    stopCamera();
    return;
  }

  if (camOk && !detectTimer) {
    awayStartMs = null;
    scheduleNextFrame();
  }
}

async function setGuardEnabled(enabled) {
  guardEnabled = enabled;
  permissionBlocked = false;
  toggleBtn.textContent = guardEnabled ? "Off" : "Enable";
  toggleBtn.className = guardEnabled ? "btn-off" : "btn-on";
  saveSettings();
  sendToParent({ type: "SYNC_GUARD_STATE", enabled: guardEnabled });

  if (guardEnabled) {
    sendToParent({ type: "UNLOCK_AUDIO" });
  } else {
    ytPausedByGuard = false;
    awayStartMs = null;
  }
  await syncCameraLifecycle();
}

toggleBtn.addEventListener("click", () => {
  setGuardEnabled(!guardEnabled);
});

gearBtn.addEventListener("click", () => {
  drawerOpen = !drawerOpen;
  drawer.classList.toggle("open", drawerOpen);
  updatePanelSize();
});

previewToggle.addEventListener("change", () => {
  previewWrap.classList.toggle("visible", previewToggle.checked);
  updatePanelSize();
});

graceSlider.addEventListener("input", () => {
  graceVal.textContent = `${parseFloat(graceSlider.value).toFixed(1)}s`;
  saveSettings();
});

motivSlider.addEventListener("input", () => {
  motivVal.textContent = `${parseInt(motivSlider.value, 10)}s`;
  saveSettings();
});

[soundToggle, reminderToggle, autoResumeToggle, fpsSelect].forEach((el) => {
  el.addEventListener("change", saveSettings);
});

uploadClipBtn.addEventListener("click", () => {
  clipFileInput.click();
});

clipFileInput.addEventListener("change", () => {
  const file = clipFileInput.files?.[0];
  if (!file) return;
  if (file.size > 3 * 1024 * 1024) {
    clipNameEl.textContent = "Max 3MB!";
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    const dataUrl = String(reader.result || "");
    customClipDataUrl = dataUrl;
    clipNameEl.textContent = file.name;
    chrome.storage.local.set({ customClipName: file.name, customClipDataUrl: dataUrl });
  };
  reader.readAsDataURL(file);
  clipFileInput.value = "";
});

clearClipBtn.addEventListener("click", () => {
  customClipDataUrl = "";
  clipNameEl.textContent = "Default Chime";
  chrome.storage.local.remove(["customClipName", "customClipDataUrl"]);
});

// Live-sync changes made from the extension toolbar popup
chrome.storage?.onChanged?.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes.customClipDataUrl) {
    customClipDataUrl = changes.customClipDataUrl.newValue || "";
  }
  if (changes.customClipName) {
    clipNameEl.textContent = changes.customClipName.newValue || "Default Chime";
  }
  if (changes.graceSec) {
    graceSlider.value = String(changes.graceSec.newValue);
    graceVal.textContent = `${Number(changes.graceSec.newValue).toFixed(1)}s`;
  }
  if (changes.motivationSec) {
    motivSlider.value = String(changes.motivationSec.newValue);
    motivVal.textContent = `${Number(changes.motivationSec.newValue)}s`;
  }
  if (changes.soundEnabled) {
    soundToggle.checked = Boolean(changes.soundEnabled.newValue);
    sendToParent({ type: "SYNC_SOUND_PREF", soundEnabled: soundToggle.checked });
  }
  if (changes.reminderEnabled) {
    reminderToggle.checked = Boolean(changes.reminderEnabled.newValue);
  }
  if (changes.autoResume) {
    autoResumeToggle.checked = Boolean(changes.autoResume.newValue);
  }
});

testSoundBtn.addEventListener("click", () => {
  sendToParent({ type: "UNLOCK_AUDIO" });
  playMotivationSound();
});

hidePillBtn.addEventListener("click", () => {
  drawerOpen = false;
  drawer.classList.remove("open");
  updatePanelSize();
  chrome.storage.local.set({ pillVisible: false });
  sendToParent({ type: "HIDE_PILL" });
});

window.addEventListener("message", (event) => {
  if (event.source !== window.parent) return;
  if (event.data?.token !== CHANNEL_TOKEN) return;

  if (event.data.type === "VIDEO_STATE") {
    ytPlaying = Boolean(event.data.playing);
    ytHidden = Boolean(event.data.hidden);
    ytInPiP = Boolean(event.data.inPiP);
    const reason = event.data.reason || "";
    if (event.data.pausedByGuard) {
      ytPausedByGuard = true;
      if (pausedAtMs === 0) pausedAtMs = performance.now();
    } else if (
      !ytPlaying &&
      !ytHidden &&
      (reason === "manual_pause" || reason === "ended" || reason === "no_video" || reason === "browsing")
    ) {
      ytPausedByGuard = false;
      awayStartMs = null;
      motivationPlayed = false;
    }
    syncCameraLifecycle();
  } else if (event.data.type === "SET_GUARD_ENABLED") {
    setGuardEnabled(Boolean(event.data.enabled));
  }
});

loadSettings().then(() => {
  sendToParent({ type: "FRAME_READY" });
});
