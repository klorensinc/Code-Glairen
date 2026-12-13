import { runAgentLoop } from "./agent.js";
import { getVFS, getFile } from "./tools/fsTools.js";
import { loadConfig, storageSet } from "./config.js";

const terminalOutput = document.getElementById("terminal-output");
const promptForm = document.getElementById("prompt-form");
const promptInput = document.getElementById("prompt-input");
const submitBtn = promptForm.querySelector("button[type=submit]");
const fileListEl = document.getElementById("file-list");
const settingsPanel = document.getElementById("settings-panel");

const previewPanel = document.getElementById("preview-panel");
const previewFrame = document.getElementById("preview-frame");
const previewTitle = document.getElementById("preview-title");
const previewStatus = document.getElementById("preview-status");
const previewDownloadBtn = document.getElementById("preview-download");
const previewPngBtn = document.getElementById("preview-png");
const previewRecordBtn = document.getElementById("preview-record");
const previewCloseBtn = document.getElementById("preview-close");
const recordSecondsWrap = document.getElementById("record-seconds-wrap");
const recordSecondsInput = document.getElementById("record-seconds");

let chatHistory = [];
let busy = false;
let imageCount = 0;
let currentPreview = null; // { name, content }
let recording = false;
let recordTimer = null;

const PREVIEWABLE = /\.(html?|svg)$/i;
const isSvg = (name) => /\.svg$/i.test(name);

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

/* ---------- Fayl siyahısı ---------- */

function renderFiles() {
  const vfs = getVFS();
  fileListEl.innerHTML = "";
  Object.keys(vfs).forEach((name) => {
    const li = document.createElement("li");
    const previewable = PREVIEWABLE.test(name);
    li.textContent = `${previewable ? "🖼️" : "📄"} ${name}`;
    li.onclick = () =>
      previewable ? openPreview(name) : appendLog("system", `--- ${name} ---\n${vfs[name]}`);
    fileListEl.appendChild(li);
  });
}

/* ---------- Önbaxış, PNG və video ---------- */

// Önbaxış iframe-i sandbox-dadır (allow-same-origin YOXDUR): model yazan kod
// əsas səhifənin localStorage-inə, yəni API açarına çata bilmir. Video/PNG
// üçün iframe-in içinə kiçik köməkçi skript əlavə olunur və nəticəni
// postMessage ilə əsas səhifəyə qaytarır.
const PREVIEW_HELPER = `<script>
(function () {
  function fail(message) { parent.postMessage({ type: "glairen-error", message: message }, "*"); }
  addEventListener("message", function (e) {
    if (e.source !== parent) return;
    var d = e.data || {};
    var canvas = document.querySelector("canvas");
    if (d.type === "glairen-snapshot") {
      if (!canvas) return fail("Səhifədə <canvas> tapılmadı.");
      try {
        canvas.toBlob(function (blob) {
          if (blob) parent.postMessage({ type: "glairen-png", blob: blob }, "*");
          else fail("PNG yaradıla bilmədi.");
        }, "image/png");
      } catch (err) { fail("PNG yaradıla bilmədi: " + err.message); }
      return;
    }
    if (d.type === "glairen-record") {
      if (!canvas) return fail("Səhifədə <canvas> tapılmadı.");
      if (typeof MediaRecorder === "undefined" || !canvas.captureStream) return fail("Bu brauzer video yazmanı dəstəkləmir.");
      var seconds = Math.min(60, Math.max(1, Number(d.seconds) || 5));
      var types = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm", "video/mp4"];
      var mime = types.filter(function (t) { return MediaRecorder.isTypeSupported(t); })[0];
      try {
        var rec = new MediaRecorder(canvas.captureStream(30), mime ? { mimeType: mime, videoBitsPerSecond: 5000000 } : undefined);
        var chunks = [];
        rec.ondataavailable = function (ev) { if (ev.data && ev.data.size) chunks.push(ev.data); };
        rec.onstop = function () {
          parent.postMessage({ type: "glairen-video", blob: new Blob(chunks, { type: rec.mimeType || mime || "video/webm" }) }, "*");
        };
        rec.onerror = function () { fail("Video yazarkən xəta baş verdi."); };
        rec.start();
        setTimeout(function () { if (rec.state !== "inactive") rec.stop(); }, seconds * 1000);
      } catch (err) { fail("Video yazmaq olmadı: " + err.message); }
    }
  });
})();
<\/script>`;

function injectHelper(html) {
  const idx = html.toLowerCase().lastIndexOf("</body>");
  return idx === -1 ? html + PREVIEW_HELPER : html.slice(0, idx) + PREVIEW_HELPER + html.slice(idx);
}

function buildPreviewDoc(name, content) {
  if (isSvg(name)) {
    return injectHelper(
      `<!DOCTYPE html><html><head><meta charset="UTF-8"><style>html,body{margin:0;height:100%;background:#fff}body{display:flex;align-items:center;justify-content:center}svg{max-width:100%;max-height:100%}</style></head><body>${content}</body></html>`
    );
  }
  return injectHelper(content);
}

function baseName(name) {
  return name.replace(/\.[^.]+$/, "").replace(/[^\w.-]+/g, "_") || "glairen";
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

function setPreviewStatus(text) {
  previewStatus.textContent = text || "";
}

function resetRecordButton() {
  recording = false;
  clearTimeout(recordTimer);
  previewRecordBtn.disabled = false;
  previewRecordBtn.textContent = "⏺ Video yaz";
}

function openPreview(name) {
  const content = typeof name === "string" ? getFile(name) : null;
  if (content === null || !PREVIEWABLE.test(name)) {
    appendLog("system", `⚠️ Önbaxış üçün fayl tapılmadı: ${name}`);
    return;
  }
  currentPreview = { name, content };
  previewTitle.textContent = name;
  const canvasTools = !isSvg(name); // PNG və video yalnız .html (canvas) üçündür
  previewPngBtn.classList.toggle("hidden", !canvasTools);
  previewRecordBtn.classList.toggle("hidden", !canvasTools);
  recordSecondsWrap.classList.toggle("hidden", !canvasTools);
  resetRecordButton();
  setPreviewStatus("");
  previewFrame.srcdoc = buildPreviewDoc(name, content);
  previewPanel.classList.remove("hidden");
}

function closePreview() {
  previewPanel.classList.add("hidden");
  previewFrame.srcdoc = "";
  currentPreview = null;
  resetRecordButton();
  setPreviewStatus("");
}

previewCloseBtn.onclick = closePreview;
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && currentPreview) closePreview();
});

previewDownloadBtn.onclick = () => {
  if (!currentPreview) return;
  const { name, content } = currentPreview;
  downloadBlob(new Blob([content], { type: isSvg(name) ? "image/svg+xml" : "text/html" }), name);
};

previewPngBtn.onclick = () => {
  if (!currentPreview) return;
  setPreviewStatus("PNG hazırlanır...");
  previewFrame.contentWindow.postMessage({ type: "glairen-snapshot" }, "*");
};

previewRecordBtn.onclick = () => {
  if (!currentPreview || recording) return;
  const seconds = Math.min(60, Math.max(1, Number(recordSecondsInput.value) || 5));
  recording = true;
  previewRecordBtn.disabled = true;
  previewRecordBtn.textContent = `⏺ Yazılır (${seconds}s)...`;
  setPreviewStatus("Video yazılır, bu pəncərəni bağlama...");
  previewFrame.contentWindow.postMessage({ type: "glairen-record", seconds }, "*");
  clearTimeout(recordTimer);
  recordTimer = setTimeout(() => {
    if (!recording) return;
    resetRecordButton();
    setPreviewStatus("⚠️ Video yazma cavab vermədi. Səhifədə <canvas> animasiyası olduğundan əmin ol.");
  }, (seconds + 15) * 1000);
};

window.addEventListener("message", (e) => {
  if (!currentPreview || e.source !== previewFrame.contentWindow) return;
  const d = e.data || {};
  if (d.type === "glairen-video" && d.blob instanceof Blob) {
    resetRecordButton();
    if (d.blob.size === 0) {
      setPreviewStatus("⚠️ Video boş çıxdı (canvas çəkilmirdi?).");
      return;
    }
    const ext = d.blob.type.includes("mp4") ? "mp4" : "webm";
    downloadBlob(d.blob, `${baseName(currentPreview.name)}.${ext}`);
    setPreviewStatus(`✅ Video yükləndi: ${baseName(currentPreview.name)}.${ext}`);
  } else if (d.type === "glairen-png" && d.blob instanceof Blob) {
    downloadBlob(d.blob, `${baseName(currentPreview.name)}.png`);
    setPreviewStatus(`✅ PNG yükləndi: ${baseName(currentPreview.name)}.png`);
  } else if (d.type === "glairen-error") {
    resetRecordButton();
    setPreviewStatus(`⚠️ ${String(d.message).slice(0, 200)}`);
  }
});

/* ---------- Tool-lardan gələn hadisələr ---------- */

function appendImage({ src, prompt }) {
  if (typeof src !== "string" || !/^(data:image\/|https?:\/\/)/i.test(src)) return;
  const box = document.createElement("div");
  box.className = "msg agent";

  const img = document.createElement("img");
  img.className = "gen-image";
  img.src = src;
  img.alt = prompt || "Generasiya olunmuş şəkil";

  const caption = document.createElement("div");
  caption.className = "caption";
  caption.textContent = prompt || "";

  const link = document.createElement("a");
  link.href = src;
  link.download = `glairen-image-${++imageCount}.png`;
  link.target = "_blank";
  link.rel = "noopener";
  link.textContent = "⬇️ Yüklə";

  box.append(img, caption, link);
  terminalOutput.appendChild(box);
  terminalOutput.scrollTop = terminalOutput.scrollHeight;
}

function appendPreviewLink(name) {
  if (typeof name !== "string") return;
  const box = document.createElement("div");
  box.className = "msg tool";
  box.append(`🖼️ Önbaxış hazırdır: ${name}`);
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "btn btn-primary";
  btn.textContent = "▶ Aç";
  btn.onclick = () => openPreview(name);
  box.appendChild(btn);
  terminalOutput.appendChild(box);
  terminalOutput.scrollTop = terminalOutput.scrollHeight;
}

window.addEventListener("glairen-image", (e) => appendImage(e.detail || {}));
window.addEventListener("glairen-preview", (e) => appendPreviewLink(e.detail?.filename));

/* ---------- Ayarlar ---------- */

document.getElementById("toggle-settings").onclick = () => {
  const opening = settingsPanel.classList.contains("hidden");
  settingsPanel.classList.toggle("hidden");
  // Yalnız açılanda doldur ki, yazılmış amma saxlanmamış dəyərlər silinməsin.
  if (opening) {
    const cfg = loadConfig();
    document.getElementById("api-url").value = cfg.apiUrl;
    document.getElementById("api-key").value = cfg.apiKey;
    document.getElementById("model-name").value = cfg.model;
    document.getElementById("image-model").value = cfg.imageModel;
  }
};

document.getElementById("save-settings").onclick = () => {
  const ok =
    storageSet("glairen_api_url", document.getElementById("api-url").value.trim()) &&
    storageSet("glairen_api_key", document.getElementById("api-key").value.trim()) &&
    storageSet("glairen_model", document.getElementById("model-name").value.trim()) &&
    storageSet("glairen_image_model", document.getElementById("image-model").value.trim());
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

/* ---------- Göndərmə ---------- */

promptForm.onsubmit = async (e) => {
  e.preventDefault();
  if (busy) return;

  const text = promptInput.value.trim();
  if (!text) return;
  promptInput.value = "";

  if (text === "/help") {
    appendLog("system", "Komandalar: /help | İstənilən tapşırığı yazın, Glairen Code tool-larla icra edəcək. Şəkil/animasiya üçün: \"canvas animasiyası düzəlt və önbaxış göstər\".");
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
