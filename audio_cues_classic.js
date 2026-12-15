(() => {
  if (window.__ytFocusAudioLoaded) return;
  window.__ytFocusAudioLoaded = true;

  const FALLBACK_LINES = [
    "Hey! Eyes back on the screen. Your goals are waiting for you, lock back in!",
    "Focus check! Do not trade real progress for a distraction. Come back and finish strong.",
    "Stay sharp! Ten minutes of deep focus beats an hour of drifting. Back to work!",
    "Discipline builds momentum. Take a breath, look back at the screen, and keep going!",
    "Quick reminder: future you will thank you for staying locked in right now.",
    "You paused because your attention drifted. Bring your focus back and own this session!"
  ];

  class FocusAudioCues {
    constructor() {
      this.ctx = null;
      this.lastClipIndex = -1;
      this.activeAudio = null;
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    playTone(freq, startOffset, duration, peakGain = 0.12, type = "sine") {
      try {
        const ctx = this.ensureContext();
        if (!ctx) return;
        const now = ctx.currentTime + startOffset;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now);
        osc.stop(now + duration + 0.02);
      } catch {
        // Ignore audio context errors if page hasn't had user gesture yet
      }
    }

    playDistractedChime() {
      this.playTone(528, 0.0, 0.35, 0.11, "sine");
      this.playTone(396, 0.14, 0.45, 0.10, "sine");
    }

    playReminderPing() {
      this.playTone(587.33, 0.0, 0.18, 0.08, "triangle");
      this.playTone(587.33, 0.22, 0.22, 0.08, "triangle");
    }

    playResumeChime() {
      this.playTone(440, 0.0, 0.18, 0.08, "sine");
      this.playTone(659.25, 0.1, 0.28, 0.09, "sine");
    }

    playMotivationClip(clipUrls = []) {
      const count = clipUrls.length > 0 ? clipUrls.length : FALLBACK_LINES.length;
      let idx = Math.floor(Math.random() * count);
      if (count > 1 && idx === this.lastClipIndex) {
        idx = (idx + 1 + Math.floor(Math.random() * (count - 1))) % count;
      }
      this.lastClipIndex = idx;

      this.playTone(523.25, 0.0, 0.18, 0.08, "sine");

      if (clipUrls.length > 0) {
        try {
          if (this.activeAudio) {
            this.activeAudio.pause();
            this.activeAudio = null;
          }
          const clip = new Audio(clipUrls[idx]);
          clip.volume = 0.9;
          this.activeAudio = clip;
          clip.play().catch(() => this.speakFallback(idx));
          return;
        } catch {
          // Fall through to speechSynthesis
        }
      }
      this.speakFallback(idx);
    }

    speakFallback(idx) {
      try {
        if (!window.speechSynthesis) return;
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(
          FALLBACK_LINES[idx % FALLBACK_LINES.length]
        );
        utter.rate = 1.05;
        utter.volume = 0.9;
        window.speechSynthesis.speak(utter);
      } catch {
        // Ignore TTS errors
      }
    }
  }

  window.__ytFocusAudio = new FocusAudioCues();
})();
