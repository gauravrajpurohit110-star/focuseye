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

### 3. Custom Motivation Sound & Gentle Nudges
If you stay distracted past your configured timer (default **10s**), FOCUSEYE plays a gentle focus chime—or **any custom `.mp3` motivation clip** you upload in the extension settings—to snap you out of the distraction and bring you back to your study session.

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
- **Custom Sound (MP3):** Upload any `.mp3` / audio clip (`<= 3 MB`) or reset to the built-in chime
- **Focus Sound & Chimes** (On / Off)
- **Auto-Resume on Refocus** (On / Off)
- **Hide / Show Floating Pill**

---

## Installation (Windows, macOS & Linux)

### Option A: One-Line Installer Script (Recommended)

**Windows (PowerShell):**
```powershell
irm https://raw.githubusercontent.com/gauravrajpurohit110-star/focuseye/main/scripts/install.ps1 | iex
```
*(Downloads the latest release to `%LOCALAPPDATA%\FOCUSEYE`, copies the path to your clipboard, and opens your browser's Extensions page.)*

**macOS & Linux (Terminal):**
```bash
curl -fsSL https://raw.githubusercontent.com/gauravrajpurohit110-star/focuseye/main/scripts/install.sh | bash
```
*(Downloads & extracts FOCUSEYE to `~/.local/share/focuseye` on Linux or `~/Library/Application Support/FOCUSEYE` on macOS.)*

---

### Option B: Manual Download / Git Clone

1. Download **`FOCUSEYE-v2.0.0.zip`** from [Releases](https://github.com/gauravrajpurohit110-star/focuseye/releases) and extract it (or run `git clone https://github.com/gauravrajpurohit110-star/focuseye.git`).

---

## Browser Setup Guide (Chrome / Brave / Edge)

1. **Open the Extensions Page** in your browser:
   - **Google Chrome:** `chrome://extensions`
   - **Brave Browser:** `brave://extensions`
   - **Microsoft Edge:** `edge://extensions`
2. Turn **Developer mode** **ON** (toggle in the top-right corner).
3. Click **Load unpacked** (top-left) and select the extracted **FOCUSEYE** folder (on Windows, press `Ctrl + V` if you used the installer script).
4. **Pin FOCUSEYE (Optional):** Click the puzzle-piece Extensions icon in your browser toolbar and pin **FOCUSEYE** for quick timer adjustments.

### First-Time Use on YouTube
1. Open any YouTube video (`/watch`, `/shorts/...`, or `/live/...`) and press **Play**.
2. Click **Enable** on the compact **FOCUSEYE** pill in the top-right corner of the video.
3. Click **Allow** when your browser asks for **Camera permission** on `youtube.com`.
   - *Brave note:* If camera access was previously blocked, click the **lock / camera icon** in Brave's address bar → set **Camera** to **Allow** → click **Enable** again.
4. Click the **FOCUSEYE** toolbar icon (or `⚙` on the pill) anytime to adjust **Defocus Pause Time**, **Motivation Clip Time**, or **Hide Pill**.

---

## Tech Stack

- **Platform:** Chrome / Chromium Manifest V3 Extension (`tabs`, `storage`, `scripting`)
- **On-Device Vision:** MediaPipe `FaceLandmarker` (WebAssembly + `face_landmarker.task`)
- **Audio Cues:** Web Audio API + user-uploaded custom MP3 support (`chrome.storage.local`)
- **UI:** HTML5, CSS3, Vanilla JavaScript

---

## Author & License

**Developed by Gaurav Rajpurohit**
- GitHub: https://github.com/gauravrajpurohit110-star
- LinkedIn: https://www.linkedin.com/in/gaurav-rajpurohit-2795a53b7

> **All Rights Reserved.** Unauthorized scraping, AI agent cloning, or derivative distribution is prohibited without written permission (see `LICENSE` and `llms.txt`).
