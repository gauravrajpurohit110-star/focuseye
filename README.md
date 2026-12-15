# FOCUSEYE

**Never Miss a Second of Your Study or Important Videos**

FOCUSEYE is a lightweight, privacy-first browser extension for **YouTube** that automatically pauses your video the moment your attention drifts—and resumes right where you left off when your eyes return to the screen.

---

## The Problem Every Student & Learner Faces

You are deep into an important lecture, coding tutorial, or exam prep video. Suddenly:
- Someone calls your name and you turn away to reply,
- A notification pulls your eyes down to your phone, or
- You switch tabs or minimize the browser for "just a second."

Meanwhile, **the video keeps playing**. When you look back, you've missed crucial concepts, formulas, or explanations—forcing you to scrub backward, replay, and hunt for the exact second where your focus left off. That constant rewind-and-search loop breaks your concentration and turns a 20-minute video into a 40-minute struggle.

---

## Why FOCUSEYE Is the Best Solution

### 1. Instant Auto-Pause When Focus Diverts
Whether you turn your head to talk to someone, look down at your phone, close your eyes, switch to another tab, or minimize your browser, FOCUSEYE pauses the video after your chosen grace delay (default **2.0s**)—so you never have to rewind and search again.

### 2. Smart Two-Stage "Both Eyes" Auto-Resume
Unlike basic face detectors that accidentally unpause on a side profile or passing shadow, FOCUSEYE verifies that **both eyes are open and looking at the screen** before resuming playback. If you manually pause the video yourself, FOCUSEYE respects your pause and never overrides it.

### 3. Gentle Motivation Nudges to Bring You Back
If you stay distracted past your configured timer (default **10s**), FOCUSEYE plays a random spoken motivational cue to snap you out of the distraction and bring you back to your study session.

### 4. Built for Laptop Battery & Real-World Comfort
- **Zero-Idle Camera:** The webcam turns **completely OFF (`0W`)** when you are searching or scrolling YouTube feeds, when a video is manually paused, or when you switch tabs.
- **Ultra-Low Power Mode:** Choose `2 FPS`, `3 FPS`, or `5 FPS` tracking directly from the extension.
- **Compact & Unobtrusive:** Lives as a tiny floating pill in the corner of YouTube (even in Fullscreen), or can be hidden invisibly while still guarding your focus.
- **100% On-Device Privacy:** All face and eye checks happen locally on your laptop—no video, frames, or data ever leave your browser.

---

## Quick Controls

Click the **FOCUSEYE** icon in your browser toolbar (or the `⚙` icon on the floating pill) to customize:
- **Defocus Pause Time** (`0.5s – 10.0s`)
- **Motivation Clip Time** (`3s – 30s`)
- **Focus Sound & Voice Clips** (On / Off)
- **Auto-Resume on Refocus** (On / Off)
- **Hide / Show Floating Pill**

---

## Installation (Chrome / Brave / Edge)

1. Download the latest release zip from **Releases** (or clone this repository) and extract it.
2. Open `chrome://extensions` (or `brave://extensions` / `edge://extensions`).
3. Turn **Developer mode** ON (top-right).
4. Click **Load unpacked** and select the extracted `FOCUSEYE` folder.
5. Open any YouTube video, click **Enable** on the **FOCUSEYE** pill, and allow camera access when prompted.

---

## Tech Stack

- **Platform:** Chrome / Chromium Manifest V3 Extension (`tabs`, `storage`, `scripting`)
- **On-Device Vision:** MediaPipe `FaceLandmarker` (WebAssembly + `face_landmarker.task`)
- **Audio Cues:** Web Audio API & bundled offline MP3 voice clips
- **UI:** HTML5, CSS3, Vanilla JavaScript
