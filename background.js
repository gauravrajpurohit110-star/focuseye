function isYouTubeUrl(url) {
  return typeof url === "string" && /^https:\/\/([^.]+\.)?youtube\.com\//i.test(url);
}

async function ensureInjectedOnYouTubeTabs() {
  try {
    const tabs = await chrome.tabs.query({ url: "*://*.youtube.com/*" });
    for (const tab of tabs) {
      try {
        await chrome.tabs.sendMessage(tab.id, { type: "QUERY_VIDEO_STATE" });
      } catch {
        await chrome.scripting
          .executeScript({
            target: { tabId: tab.id },
            files: ["audio_cues_classic.js", "content.js"]
          })
          .catch(() => {});
      }
    }
  } catch {
    // Ignore tab query errors
  }
}

chrome.runtime.onInstalled.addListener(() => {
  ensureInjectedOnYouTubeTabs();
});

chrome.runtime.onStartup.addListener(() => {
  ensureInjectedOnYouTubeTabs();
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === "ENSURE_ACTIVE_TAB_INJECTED") {
    (async () => {
      const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
      if (!tab || !isYouTubeUrl(tab.url)) {
        sendResponse({ onYouTube: false });
        return;
      }
      try {
        const res = await chrome.tabs.sendMessage(tab.id, { type: "QUERY_VIDEO_STATE" });
        sendResponse({ onYouTube: true, tabId: tab.id, ...res });
      } catch {
        try {
          await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            files: ["audio_cues_classic.js", "content.js"]
          });
          const res = await chrome.tabs.sendMessage(tab.id, { type: "QUERY_VIDEO_STATE" });
          sendResponse({ onYouTube: true, tabId: tab.id, ...res });
        } catch (err) {
          sendResponse({ onYouTube: true, error: err?.message || "Injection failed" });
        }
      }
    })();
    return true;
  }
  return false;
});
