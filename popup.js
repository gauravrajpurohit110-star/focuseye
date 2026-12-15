const info = document.getElementById("info");
const enableBtn = document.getElementById("enableBtn");
const disableBtn = document.getElementById("disableBtn");
const pillBtn = document.getElementById("pillBtn");
const openYtBtn = document.getElementById("openYtBtn");

const graceSlider = document.getElementById("graceSlider");
const graceVal = document.getElementById("graceVal");
const motivSlider = document.getElementById("motivSlider");
const motivVal = document.getElementById("motivVal");
const soundToggle = document.getElementById("soundToggle");
const reminderToggle = document.getElementById("reminderToggle");
const autoResumeToggle = document.getElementById("autoResumeToggle");
const clipNameEl = document.getElementById("clipName");
const uploadClipBtn = document.getElementById("uploadClipBtn");
const clearClipBtn = document.getElementById("clearClipBtn");
const clipFileInput = document.getElementById("clipFileInput");

let activeTabId = null;

async function loadSettings() {
  const data = await chrome.storage.local.get({
    guardEnabled: false,
    graceSec: 2.0,
    motivationSec: 10,
    soundEnabled: true,
    reminderEnabled: true,
    autoResume: true,
    customClipName: ""
  });
  graceSlider.value = String(data.graceSec);
  graceVal.textContent = `${Number(data.graceSec).toFixed(1)}s`;
  motivSlider.value = String(data.motivationSec);
  motivVal.textContent = `${Number(data.motivationSec)}s`;
  soundToggle.checked = Boolean(data.soundEnabled);
  reminderToggle.checked = Boolean(data.reminderEnabled);
  autoResumeToggle.checked = Boolean(data.autoResume);
  clipNameEl.textContent = data.customClipName || "Default Chime";
  return data;
}

function saveSettings() {
  chrome.storage.local.set({
    graceSec: parseFloat(graceSlider.value),
    motivationSec: parseInt(motivSlider.value, 10),
    soundEnabled: soundToggle.checked,
    reminderEnabled: reminderToggle.checked,
    autoResume: autoResumeToggle.checked
  });
}

graceSlider.addEventListener("input", () => {
  graceVal.textContent = `${parseFloat(graceSlider.value).toFixed(1)}s`;
  saveSettings();
});

motivSlider.addEventListener("input", () => {
  motivVal.textContent = `${parseInt(motivSlider.value, 10)}s`;
  saveSettings();
});

[soundToggle, reminderToggle, autoResumeToggle].forEach((el) => {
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
    clipNameEl.textContent = file.name;
    chrome.storage.local.set({ customClipName: file.name, customClipDataUrl: dataUrl });
  };
  reader.readAsDataURL(file);
  clipFileInput.value = "";
});

clearClipBtn.addEventListener("click", () => {
  clipNameEl.textContent = "Default Chime";
  chrome.storage.local.remove(["customClipName", "customClipDataUrl"]);
});

async function init() {
  const data = await loadSettings();
  const res = await chrome.runtime.sendMessage({ type: "ENSURE_ACTIVE_TAB_INJECTED" }).catch(() => null);
  if (!res || !res.onYouTube) {
    info.textContent = "Settings saved! Open any YouTube video to use FOCUSEYE.";
    openYtBtn.classList.remove("hidden");
    return;
  }

  activeTabId = res.tabId;
  info.textContent = res.playing
    ? "Connected to playing YouTube video."
    : "Connected to YouTube tab.";
  if (data.guardEnabled) {
    disableBtn.classList.remove("hidden");
  } else {
    enableBtn.classList.remove("hidden");
  }
  pillBtn.textContent = res.pillVisible === false ? "Show Floating Pill" : "Hide Floating Pill";
  pillBtn.classList.remove("hidden");
}

enableBtn.addEventListener("click", async () => {
  if (!activeTabId) return;
  await chrome.storage.local.set({ guardEnabled: true });
  await chrome.tabs.sendMessage(activeTabId, { type: "SET_GUARD_ENABLED", enabled: true }).catch(() => {});
  window.close();
});

disableBtn.addEventListener("click", async () => {
  if (!activeTabId) return;
  await chrome.storage.local.set({ guardEnabled: false });
  await chrome.tabs.sendMessage(activeTabId, { type: "SET_GUARD_ENABLED", enabled: false }).catch(() => {});
  window.close();
});

pillBtn.addEventListener("click", async () => {
  if (!activeTabId) return;
  await chrome.tabs.sendMessage(activeTabId, { type: "TOGGLE_PILL" }).catch(() => {});
  window.close();
});

openYtBtn.addEventListener("click", () => {
  chrome.tabs.create({ url: "https://www.youtube.com" });
  window.close();
});

init();
