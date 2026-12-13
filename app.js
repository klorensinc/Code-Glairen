import { runAgentLoop } from "./agent.js";
import { getVFS } from "./tools/fsTools.js";

const terminalOutput = document.getElementById("terminal-output");
const promptForm = document.getElementById("prompt-form");
const promptInput = document.getElementById("prompt-input");
const submitBtn = promptForm.querySelector("button[type=submit]");
const fileListEl = document.getElementById("file-list");
const settingsPanel = document.getElementById("settings-panel");

let chatHistory = [];
let busy = false;

function storageGet(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function storageSet(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function loadConfig() {
  return {
    apiUrl: storageGet("glairen_api_url") || "https://api.openai.com/v1",
    apiKey: storageGet("glairen_api_key") || "",
    model: storageGet("glairen_model") || "gpt-4o-mini"
  };
}

function appendLog(type, text) {
  const div = document.createElement("div");
  div.className = `msg ${type}`;
  div.textContent = text;
  terminalOutput.appendChild(div);
  terminalOutput.scrollTop = terminalOutput.scrollHeight;
  return div;
}

function setBusy(value) {
  busy = value;
  promptInput.disabled = value;
  submitBtn.disabled = value;
}

function renderFiles() {
  const vfs = getVFS();
  fileListEl.innerHTML = "";
  Object.keys(vfs).forEach((name) => {
    const li = document.createElement("li");
    li.textContent = `📄 ${name}`;
    li.onclick = () => appendLog("system", `--- ${name} ---\n${vfs[name]}`);
    fileListEl.appendChild(li);
  });
}

document.getElementById("toggle-settings").onclick = () => {
  const opening = settingsPanel.classList.contains("hidden");
  settingsPanel.classList.toggle("hidden");
  // Yalnız açılanda doldur ki, yazılmış amma saxlanmamış dəyərlər silinməsin.
  if (opening) {
    const cfg = loadConfig();
    document.getElementById("api-url").value = cfg.apiUrl;
    document.getElementById("api-key").value = cfg.apiKey;
    document.getElementById("model-name").value = cfg.model;
  }
};

document.getElementById("save-settings").onclick = () => {
  const ok =
    storageSet("glairen_api_url", document.getElementById("api-url").value.trim()) &&
    storageSet("glairen_api_key", document.getElementById("api-key").value.trim()) &&
    storageSet("glairen_model", document.getElementById("model-name").value.trim());
  settingsPanel.classList.add("hidden");
  appendLog(
    "system",
    ok
      ? "✅ Ayarlar yadda saxlanıldı."
      : "⚠️ Ayarlar saxlanıla bilmədi (brauzer yaddaşı bloklanıb ola bilər)."
  );
};

document.getElementById("clear-chat").onclick = () => {
  if (busy) return;
  chatHistory = [];
  terminalOutput.innerHTML = "";
  appendLog("system", "Terminal təmizləndi.");
};

promptForm.onsubmit = async (e) => {
  e.preventDefault();
  if (busy) return;

  const text = promptInput.value.trim();
  if (!text) return;
  promptInput.value = "";

  if (text === "/help") {
    appendLog("system", "Komandalar: /help | İstənilən tapşırığı yazın, Glairen Code tool-larla icra edəcək.");
    return;
  }

  appendLog("user", `❯ ${text}`);
  const config = loadConfig();

  if (!config.apiKey) {
    appendLog("system", "⚠️ Zəhmət olmasa yuxarıdan 'API / Model' bölməsinə API açarınızı daxil edin.");
    return;
  }

  const userMessage = { role: "user", content: text };
  chatHistory.push(userMessage);
  setBusy(true);
  const pending = appendLog("system", "⏳ Düşünür...");

  try {
    const reply = await runAgentLoop({
      messages: chatHistory,
      config,
      onLog: appendLog
    });
    chatHistory.push({ role: "assistant", content: reply });
    appendLog("agent", reply);
  } catch (err) {
    // Xəta olsa istifadəçi mesajını tarixçədən çıxar ki, növbəti sorğuda
    // ard-arda iki "user" mesajı getməsin.
    const idx = chatHistory.lastIndexOf(userMessage);
    if (idx !== -1) chatHistory.splice(idx, 1);
    appendLog("system", `❌ Xəta: ${err.message}`);
  } finally {
    pending.remove();
    setBusy(false);
    promptInput.focus();
  }
};

window.addEventListener("vfs-updated", renderFiles);
renderFiles();
