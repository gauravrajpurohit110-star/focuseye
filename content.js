(() => {
  if (typeof window.__ytFocusGuardCleanup === "function") {
    try {
      window.__ytFocusGuardCleanup();
    } catch {
      // Ignore cleanup errors from prior context
    }
  }

  const EXT_ORIGIN = new URL(chrome.runtime.getURL("")).origin;
  const CHANNEL_TOKEN = Math.random().toString(36).slice(2) + Date.now().toString(36);

  let trackedVideo = null;
  let guardPausedThisVideo = false;
  let guardPauseUntilMs = 0;
  let frameHost = null;
  let guardIframe = null;
  let frameReady = false;
  let pendingEnable = null;
  let guardEnabled = false;
  let pillVisible = true;
  let panelWidth = 186;
  let panelHeight = 32;
  let panelOpen = false;
  let soundEnabled = true;

  const audio = window.__ytFocusAudio || null;

  function isPlaybackPage() {
    const p = window.location?.pathname || "";
    return p === "/watch" || p.startsWith("/shorts/") || p.startsWith("/live/");
  }

  function isHoverOrMiniPreview(video) {
    return Boolean(
      video?.closest?.("ytd-video-preview, ytd-moving-thumbnail-renderer, ytd-miniplayer")
    );
  }

  function findMainVideo() {
    if (!isPlaybackPage()) return null;
    const videos = Array.from(document.querySelectorAll("video")).filter(
      (v) => !isHoverOrMiniPreview(v)
    );
    if (videos.length === 0) return null;

    const area = (v) => {
      const r = v.getBoundingClientRect();
      return (r.width || 300) * r.height;
    };

    const playingVisible = videos
      .filter((v) => !v.paused && !v.ended && v.getBoundingClientRect().height > 0)
      .sort((a, b) => area(b) - area(a))[0];
    if (playingVisible) return playingVisible;

    const mainVisible = videos
      .filter((v) => v.classList.contains("html5-main-video") && v.getBoundingClientRect().height > 0)
      .sort((a, b) => area(b) - area(a))[0];
    return mainVisible || document.querySelector("#movie_player video.html5-main-video, #shorts-player video.html5-main-video") || videos[0];
  }

  function postToFrame(payload) {
    if (!guardIframe?.contentWindow) return;
    guardIframe.contentWindow.postMessage({ ...payload, token: CHANNEL_TOKEN }, EXT_ORIGIN);
  }

  function getVideoStatePayload(reason = "") {
    if (!isPlaybackPage()) {
      guardPausedThisVideo = false;
      guardPauseUntilMs = 0;
      return {
        type: "VIDEO_STATE",
        playing: false,
        pausedByGuard: false,
        hidden: document.hidden,
        reason: "browsing"
      };
    }

    const video = findMainVideo() || trackedVideo;
    if (!video || document.hidden) {
      return {
        type: "VIDEO_STATE",
        playing: false,
        pausedByGuard: guardPausedThisVideo && (!document.hidden || !Boolean(document.pictureInPictureElement)),
        hidden: document.hidden,
        inPiP: Boolean(document.pictureInPictureElement),
        reason: document.hidden ? "tab_hidden" : "no_video"
      };
    }

    const playing = !video.paused && !video.ended;
    return {
      type: "VIDEO_STATE",
      playing,
      pausedByGuard: guardPausedThisVideo,
      hidden: false,
      inPiP: Boolean(document.pictureInPictureElement),
      reason
    };
  }

  function reportState(reason = "") {
    const payload = getVideoStatePayload(reason);
    postToFrame(payload);
    if (chrome.runtime?.id) {
      chrome.runtime.sendMessage(payload).catch(() => {});
    }
  }

  function applyHostLayout() {
    if (!frameHost) return;
    if (pillVisible) {
      frameHost.style.top = "68px";
      frameHost.style.right = "18px";
      frameHost.style.left = "auto";
      frameHost.style.width = `${panelWidth}px`;
      frameHost.style.height = `${panelHeight}px`;
      frameHost.style.borderRadius = panelOpen ? "14px" : "999px";
      frameHost.style.opacity = "1";
      frameHost.style.pointerEvents = "auto";
    } else {
      // Keep iframe in-viewport at 2x2px & opacity 0.01 so Chromium never stalls video decoding
      frameHost.style.top = "0px";
      frameHost.style.right = "0px";
      frameHost.style.left = "auto";
      frameHost.style.width = "2px";
      frameHost.style.height = "2px";
      frameHost.style.opacity = "0.01";
      frameHost.style.pointerEvents = "none";
    }
  }

  function mountGuardFrame() {
    if (frameHost && document.contains(frameHost)) return;
    const stale = document.getElementById("yt-focusguard-host");
    if (stale) stale.remove();

    const host = document.createElement("div");
    host.id = "yt-focusguard-host";
    host.style.position = "fixed";
    host.style.zIndex = "2147483647";
    host.style.overflow = "hidden";
    host.style.boxShadow = "0 6px 22px rgba(0, 0, 0, 0.45)";
    host.style.border = "1px solid rgba(48, 54, 61, 0.9)";
    host.style.background = "#0d1117";
    host.style.transition = "width 0.15s ease, height 0.15s ease";

    const iframe = document.createElement("iframe");
    iframe.src = chrome.runtime.getURL(`guard_frame.html#token=${encodeURIComponent(CHANNEL_TOKEN)}`);
    iframe.allow = "camera *; autoplay *";
    iframe.style.width = "100%";
    iframe.style.height = "100%";
    iframe.style.border = "none";
    iframe.style.display = "block";
    iframe.style.background = "transparent";

    host.appendChild(iframe);
    const parent = document.fullscreenElement || document.documentElement;
    parent.appendChild(host);

    frameHost = host;
    guardIframe = iframe;
    frameReady = false;
    applyHostLayout();
  }

  function reparentForFullscreen() {
    if (!frameHost) return;
    const targetParent = document.fullscreenElement || document.documentElement;
    if (frameHost.parentNode !== targetParent) {
      frameReady = false;
      targetParent.appendChild(frameHost);
    }
  }

  function onPlay(e) {
    if (!isPlaybackPage() || isHoverOrMiniPreview(e?.target)) return;
    if (e?.target && e.target !== trackedVideo) {
      attachVideo(e.target);
    }
    guardPausedThisVideo = false;
    guardPauseUntilMs = 0;
    reportState("play");
  }

  function onPause(e) {
    if (Date.now() < guardPauseUntilMs) {
      reportState("guard_pause");
      return;
    }
    if (e?.target && trackedVideo && e.target !== trackedVideo) {
      return;
    }
    guardPausedThisVideo = false;
    reportState("manual_pause");
  }

  function onEnded() {
    guardPausedThisVideo = false;
    guardPauseUntilMs = 0;
    reportState("ended");
  }

  function attachVideo(video) {
    if (trackedVideo === video) return;
    if (trackedVideo) {
      trackedVideo.removeEventListener("play", onPlay);
      trackedVideo.removeEventListener("playing", onPlay);
      trackedVideo.removeEventListener("pause", onPause);
      trackedVideo.removeEventListener("ended", onEnded);
    }
    trackedVideo = video;
    guardPausedThisVideo = false;
    if (video) {
      video.addEventListener("play", onPlay);
      video.addEventListener("playing", onPlay);
      video.addEventListener("pause", onPause);
      video.addEventListener("ended", onEnded);
    }
    reportState("attach");
  }

  function scanForVideo() {
    const v = findMainVideo();
    if (v && v !== trackedVideo) {
      attachVideo(v);
    } else if (!v && trackedVideo) {
      attachVideo(null);
    }
  }

  function clickYouTubeToggle(wantPause) {
    const watchPlayer = document.querySelector("#movie_player");
    if (watchPlayer) {
      const isPlayingMode = watchPlayer.classList.contains("playing-mode");
      const isPausedMode = watchPlayer.classList.contains("paused-mode");
      const btn = watchPlayer.querySelector(".ytp-play-button");
      if (btn && ((wantPause && isPlayingMode) || (!wantPause && isPausedMode))) {
        btn.click();
        return true;
      }
    }

    const shortsPlayer = document.querySelector("#shorts-player");
    if (shortsPlayer) {
      const isPlayingMode = shortsPlayer.classList.contains("playing-mode");
      const isPausedMode = shortsPlayer.classList.contains("paused-mode");
      const btn =
        shortsPlayer.querySelector(".ytp-play-button") ||
        document.querySelector(
          wantPause
            ? "ytd-reel-video-renderer[is-active] button[aria-label*='Pause' i]"
            : "ytd-reel-video-renderer[is-active] button[aria-label*='Play' i]"
        );
      if (btn && ((wantPause && isPlayingMode) || (!wantPause && isPausedMode) || !shortsPlayer.classList.length)) {
        btn.click();
        return true;
      }
    }
    return false;
  }

  function pauseAllPlayingVideos() {
    if (!isPlaybackPage()) return;
    const videos = Array.from(document.querySelectorAll("video")).filter(
      (v) => !isHoverOrMiniPreview(v)
    );
    const playingVideos = videos.filter((v) => !v.paused && !v.ended);
    const primary = findMainVideo();
    if (primary && primary !== trackedVideo) {
      attachVideo(primary);
    }

    if (playingVideos.length === 0) return;

    guardPausedThisVideo = true;
    guardPauseUntilMs = Date.now() + 800;

    for (const v of playingVideos) {
      try {
        v.pause();
      } catch {
        // Ignore individual video pause errors
      }
    }

    // Fallback: if YouTube player immediately resists direct .pause(), click native pause button
    setTimeout(() => {
      if (!guardPausedThisVideo) return;
      const stillPlaying = Array.from(document.querySelectorAll("video")).some(
        (v) => !v.paused && !v.ended && v.getBoundingClientRect().height > 0
      );
      if (stillPlaying) {
        guardPauseUntilMs = Date.now() + 800;
        clickYouTubeToggle(true);
      }
    }, 80);
  }

  function resumeGuardPausedVideo() {
    if (!isPlaybackPage() || !guardPausedThisVideo || document.hidden) return;
    const video = findMainVideo() || trackedVideo;
    if (!video || video.ended) return;

    guardPausedThisVideo = false;
    guardPauseUntilMs = 0;

    if (video.paused) {
      video.play().catch(() => {
        clickYouTubeToggle(false);
      });
    }
  }

  function handleGuardCommand(msg) {
    if (msg.type === "FRAME_READY") {
      frameReady = true;
      reportState("frame_ready");
      if (pendingEnable !== null) {
        postToFrame({ type: "SET_GUARD_ENABLED", enabled: pendingEnable });
        pendingEnable = null;
      }
      return;
    }
    if (msg.type === "RESIZE_PANEL") {
      panelWidth = Math.max(176, Math.min(340, msg.width || 186));
      panelHeight = Math.max(30, Math.min(500, msg.height || 32));
      panelOpen = Boolean(msg.open);
      applyHostLayout();
      return;
    }
    if (msg.type === "HIDE_PILL") {
      pillVisible = false;
      applyHostLayout();
      return;
    }
    if (msg.type === "SYNC_SOUND_PREF") {
      soundEnabled = Boolean(msg.soundEnabled);
      return;
    }
    if (msg.type === "SYNC_GUARD_STATE") {
      guardEnabled = Boolean(msg.enabled);
      return;
    }
    if (msg.type === "PLAY_CUE") {
      if (!soundEnabled || !audio) return;
      if (msg.cue === "distracted") audio.playDistractedChime();
      else if (msg.cue === "reminder") audio.playReminderPing();
      else if (msg.cue === "resume") audio.playResumeChime();
      return;
    }
    if (msg.type === "PLAY_MOTIVATION_FALLBACK") {
      if (!soundEnabled || !audio) return;
      audio.speakFallback(msg.index || 0);
      return;
    }
    if (msg.type === "UNLOCK_AUDIO") {
      audio?.ensureContext();
      return;
    }
    if (msg.type === "PAUSE_VIDEO") {
      pauseAllPlayingVideos();
      return;
    }
    if (msg.type === "PLAY_VIDEO") {
      resumeGuardPausedVideo();
    }
  }

  const onWindowMessage = (event) => {
    if (event.origin !== EXT_ORIGIN) return;
    if (event.source !== guardIframe?.contentWindow) return;
    if (event.data?.token !== CHANNEL_TOKEN) return;
    handleGuardCommand(event.data);
  };
  const onDocPlay = (e) => {
    if (!isPlaybackPage()) return;
    if (e.target instanceof HTMLVideoElement && !isHoverOrMiniPreview(e.target) && e.target !== trackedVideo) {
      attachVideo(e.target);
    }
  };
  const onVisibility = () => {
    if (document.hidden && guardEnabled && isPlaybackPage() && !document.pictureInPictureElement) {
      pauseAllPlayingVideos();
    }
    reportState("visibility");
  };
  const onPiPChange = () => reportState("pip");
  const onNavigate = () => {
    setTimeout(() => {
      mountGuardFrame();
      scanForVideo();
      reportState("navigate");
    }, 200);
  };

  window.addEventListener("message", onWindowMessage);
  document.addEventListener("play", onDocPlay, true);
  document.addEventListener("visibilitychange", onVisibility);
  document.addEventListener("enterpictureinpicture", onPiPChange, true);
  document.addEventListener("leavepictureinpicture", onPiPChange, true);
  document.addEventListener("fullscreenchange", reparentForFullscreen);
  window.addEventListener("yt-navigate-finish", onNavigate);
  window.addEventListener("popstate", onNavigate);

  const observer = new MutationObserver(() => {
    if (!frameHost || !document.contains(frameHost)) {
      mountGuardFrame();
    }
    if (!trackedVideo || !document.contains(trackedVideo)) {
      scanForVideo();
    }
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });

  const onRuntimeMessage = (msg, _sender, sendResponse) => {
    if (msg?.type === "QUERY_VIDEO_STATE") {
      mountGuardFrame();
      scanForVideo();
      const state = getVideoStatePayload("query");
      postToFrame(state);
      sendResponse({ ...state, pillVisible });
      return true;
    }
    if (msg?.type === "TOGGLE_PILL") {
      pillVisible = typeof msg.visible === "boolean" ? msg.visible : !pillVisible;
      if (!frameHost) mountGuardFrame();
      applyHostLayout();
      chrome.storage?.local?.set({ pillVisible }).catch?.(() => {});
      sendResponse({ pillVisible });
      return true;
    }
    if (msg?.type === "SET_GUARD_ENABLED") {
      mountGuardFrame();
      pillVisible = true;
      applyHostLayout();
      chrome.storage?.local?.set({ pillVisible: true }).catch?.(() => {});
      if (frameReady) {
        postToFrame({ type: "SET_GUARD_ENABLED", enabled: Boolean(msg.enabled) });
      } else {
        pendingEnable = Boolean(msg.enabled);
      }
      sendResponse({ ok: true });
      return true;
    }
    return false;
  };
  chrome.runtime.onMessage.addListener(onRuntimeMessage);

  window.__ytFocusGuardCleanup = () => {
    observer.disconnect();
    window.removeEventListener("message", onWindowMessage);
    document.removeEventListener("play", onDocPlay, true);
    document.removeEventListener("visibilitychange", onVisibility);
    document.removeEventListener("enterpictureinpicture", onPiPChange, true);
    document.removeEventListener("leavepictureinpicture", onPiPChange, true);
    document.removeEventListener("fullscreenchange", reparentForFullscreen);
    window.removeEventListener("yt-navigate-finish", onNavigate);
    window.removeEventListener("popstate", onNavigate);
    try {
      chrome.runtime.onMessage.removeListener(onRuntimeMessage);
    } catch {
      // Ignore invalidated extension context
    }
    attachVideo(null);
    if (frameHost) frameHost.remove();
    frameHost = null;
    guardIframe = null;
  };

  chrome.storage?.local?.get({ pillVisible: true, guardEnabled: false }, (data) => {
    pillVisible = data?.pillVisible !== false;
    guardEnabled = Boolean(data?.guardEnabled);
    applyHostLayout();
  });

  mountGuardFrame();
  scanForVideo();
})();
