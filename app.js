import { runAgentLoop } from "./agent.js";

const terminalOutput = document.getElementById("terminal-output");
const promptForm = document.getElementById("prompt-form");
const promptInput = document.getElementById("prompt-input");
const fileListEl = document.getElementById("file-list");
const settingsPanel = document.getElementById("settings-panel");

let chatHistory = [];

function loadConfig() {
  return {
    apiUrl: localStorage.getItem("glairen_api_url") || "https://api.openai.com/v1",
    apiKey: localStorage.getItem("glairen_api_key") || "",
    model: localStorage.getItem("glairen_model") || "gpt-4o-mini"
  };
}

function appendLog(type, text) {
  const div = document.createElement("div");
  div.className = `msg ${type}`;
  div.textContent = text;
  terminalOutput.appendChild(div);
  terminalOutput.scrollTop = terminalOutput.scrollHeight;
}

function renderFiles() {
  const vfs = JSON.parse(localStorage.getItem("glairen_vfs_files") || "{}");
  fileListEl.innerHTML = "";
  Object.keys(vfs).forEach((name) => {
    const li = document.createElement("li");
    li.textContent = `📄 ${name}`;
    li.onclick = () => appendLog("system", `--- ${name} ---
${vfs[name]}`);
    fileListEl.appendChild(li);
  });
}

document.getElementById("toggle-settings").onclick = () => {
  settingsPanel.classList.toggle("hidden");
  const cfg = loadConfig();
  document.getElementById("api-url").value = cfg.apiUrl;
  document.getElementById("api-key").value = cfg.apiKey;
  document.getElementById("model-name").value = cfg.model;
};

document.getElementById("save-settings").onclick = () => {
  localStorage.setItem("glairen_api_url", document.getElementById("api-url").value.trim());
  localStorage.setItem("glairen_api_key", document.getElementById("api-key").value.trim());
  localStorage.setItem("glairen_model", document.getElementById("model-name").value.trim());
  settingsPanel.classList.add("hidden");
  appendLog("system", "✅ Ayarlar yadda saxlanıldı.");
};

document.getElementById("clear-chat").onclick = () => {
  chatHistory = [];
  terminalOutput.innerHTML = "";
  appendLog("system", "Terminal təmizləndi.");
};

promptForm.onsubmit = async (e) => {
  e.preventDefault();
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

  chatHistory.push({ role: "user", content: text });

  try {
    const reply = await runAgentLoop({
      messages: chatHistory,
      config,
      onLog: appendLog
    });
    chatHistory.push({ role: "assistant", content: reply });
    appendLog("agent", reply);
  } catch (err) {
    appendLog("system", `❌ Xəta: ${err.message}`);
  }
};

window.addEventListener("vfs-updated", renderFiles);
renderFiles();
