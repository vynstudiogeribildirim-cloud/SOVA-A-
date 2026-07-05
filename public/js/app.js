// SOVA DeepMind arayuz mantigi: uretim istegi, durum takibi, gecmis, anahtar yonetimi

const $ = (id) => document.getElementById(id);

const els = {
  tabT2v: $("tabT2v"),
  tabI2v: $("tabI2v"),
  form: $("genForm"),
  prompt: $("prompt"),
  imgField: $("imgField"),
  imgUrl: $("imgUrl"),
  imgFile: $("imgFile"),
  imgPreview: $("imgPreview"),
  imgThumb: $("imgThumb"),
  imgClear: $("imgClear"),
  ratioAuto: $("ratioAuto"),
  cameraFixed: $("cameraFixed"),
  btnGen: $("btnGen"),
  statusBox: $("statusBox"),
  statusText: $("statusText"),
  statusTime: $("statusTime"),
  errBox: $("errBox"),
  errText: $("errText"),
  resultBox: $("resultBox"),
  resultVideo: $("resultVideo"),
  dlLink: $("dlLink"),
  histGrid: $("histGrid"),
  histEmpty: $("histEmpty"),
  btnClearHist: $("btnClearHist"),
  btnKey: $("btnKey"),
  keyDot: $("keyDot"),
  keyDialog: $("keyDialog"),
  keyForm: $("keyForm"),
  provider: $("provider"),
  apiKey: $("apiKey"),
  model: $("model"),
  serverKeyNote: $("serverKeyNote"),
  btnKeyCancel: $("btnKeyCancel"),
  year: $("year"),
};

const SETTINGS_KEY = "sova.settings";
const HISTORY_KEY = "sova.history";
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const POLL_MS = 5000;
const POLL_TIMEOUT_MS = 15 * 60 * 1000;

const state = {
  mode: "t2v",
  imageData: null, // dosyadan gelen data URI
  polling: false,
  serverHasKey: false,
};

// --- Ayarlar ---------------------------------------------------------------

function loadSettings() {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {};
  } catch {
    return {};
  }
}

function saveSettings(s) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

function apiHeaders() {
  const s = loadSettings();
  const h = { "Content-Type": "application/json" };
  if (s.provider) h["x-provider"] = s.provider;
  if (s.apiKey) h["x-api-key"] = s.apiKey;
  if (s.model) h["x-model"] = s.model;
  return h;
}

function keyReady() {
  return state.serverHasKey || Boolean(loadSettings().apiKey);
}

function refreshKeyDot() {
  els.keyDot.classList.toggle("is-ok", keyReady());
}

// --- Gecmis ------------------------------------------------------------------

function loadHistory() {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY)) || [];
  } catch {
    return [];
  }
}

function saveHistory(items) {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(items.slice(0, 60)));
}

function renderHistory() {
  const items = loadHistory();
  els.histGrid.textContent = "";
  els.histEmpty.hidden = items.length > 0;
  els.btnClearHist.hidden = items.length === 0;

  for (const item of items) {
    const card = document.createElement("article");
    card.className = "card";

    if (item.videoUrl) {
      const video = document.createElement("video");
      video.src = item.videoUrl;
      video.controls = true;
      video.preload = "none";
      video.playsInline = true;
      card.appendChild(video);
    }

    const body = document.createElement("div");
    body.className = "card-body";

    const prompt = document.createElement("p");
    prompt.className = "card-prompt";
    prompt.textContent = item.prompt;
    body.appendChild(prompt);

    const meta = document.createElement("p");
    meta.className = "card-meta";
    meta.textContent = `${item.date} · ${item.duration} SN · ${item.resolution.toUpperCase()} · ${item.ratio.toUpperCase()}`;
    body.appendChild(meta);

    const row = document.createElement("div");
    row.className = "card-row";

    const badge = document.createElement("span");
    badge.className = "badge" + (item.status === "failed" ? " is-fail" : "");
    badge.textContent = item.status === "failed" ? "BAŞARISIZ" : item.mode === "i2v" ? "GÖRSELDEN" : "METİNDEN";
    row.appendChild(badge);

    const del = document.createElement("button");
    del.type = "button";
    del.className = "ghostbtn";
    del.textContent = "Sil";
    del.addEventListener("click", () => {
      saveHistory(loadHistory().filter((x) => x.id !== item.id));
      renderHistory();
    });
    row.appendChild(del);

    body.appendChild(row);
    card.appendChild(body);
    els.histGrid.appendChild(card);
  }
}

// --- Mod sekmeleri ------------------------------------------------------------

function setMode(mode) {
  state.mode = mode;
  const isI2v = mode === "i2v";
  els.tabT2v.classList.toggle("is-active", !isI2v);
  els.tabI2v.classList.toggle("is-active", isI2v);
  els.tabT2v.setAttribute("aria-selected", String(!isI2v));
  els.tabI2v.setAttribute("aria-selected", String(isI2v));
  els.imgField.hidden = !isI2v;
  els.ratioAuto.hidden = !isI2v;
  if (!isI2v && els.ratioAuto.classList.contains("is-on")) {
    selectSeg("ratio", "16:9");
  }
}

els.tabT2v.addEventListener("click", () => setMode("t2v"));
els.tabI2v.addEventListener("click", () => setMode("i2v"));

// --- Parametre gruplari ---------------------------------------------------------

function segValue(name) {
  const on = document.querySelector(`.seg[data-name="${name}"] button.is-on`);
  return on ? on.dataset.value : null;
}

function selectSeg(name, value) {
  document.querySelectorAll(`.seg[data-name="${name}"] button`).forEach((b) => {
    b.classList.toggle("is-on", b.dataset.value === value);
  });
}

document.querySelectorAll(".seg").forEach((seg) => {
  seg.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-value]");
    if (!btn) return;
    selectSeg(seg.dataset.name, btn.dataset.value);
  });
});

// --- Gorsel secimi ---------------------------------------------------------------

els.imgFile.addEventListener("change", () => {
  const file = els.imgFile.files && els.imgFile.files[0];
  if (!file) return;
  if (file.size > MAX_IMAGE_BYTES) {
    showError("Görsel çok büyük. En fazla 8 MB olabilir.");
    els.imgFile.value = "";
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    state.imageData = String(reader.result);
    els.imgThumb.src = state.imageData;
    els.imgPreview.hidden = false;
    els.imgUrl.value = "";
    hideError();
  };
  reader.readAsDataURL(file);
});

els.imgClear.addEventListener("click", () => {
  state.imageData = null;
  els.imgFile.value = "";
  els.imgThumb.removeAttribute("src");
  els.imgPreview.hidden = true;
});

// --- Durum gosterimi ---------------------------------------------------------------

let timerId = 0;
let startedAt = 0;

function showStatus(text) {
  els.statusBox.hidden = false;
  els.statusText.textContent = text;
}

function startTimer() {
  startedAt = Date.now();
  els.statusTime.textContent = "00:00";
  clearInterval(timerId);
  timerId = setInterval(() => {
    const s = Math.floor((Date.now() - startedAt) / 1000);
    const mm = String(Math.floor(s / 60)).padStart(2, "0");
    const ss = String(s % 60).padStart(2, "0");
    els.statusTime.textContent = `${mm}:${ss}`;
  }, 1000);
}

function stopStatus() {
  clearInterval(timerId);
  els.statusBox.hidden = true;
}

function showError(msg) {
  els.errText.textContent = msg;
  els.errBox.hidden = false;
}

function hideError() {
  els.errBox.hidden = true;
}

// --- Uretim akisi ------------------------------------------------------------------

const STATUS_TR = {
  queued: "Sırada bekliyor",
  running: "Video oluşturuluyor",
};

async function api(path, options) {
  const resp = await fetch(path, options);
  let data = null;
  try {
    data = await resp.json();
  } catch {
    /* bos govde */
  }
  if (!resp.ok) {
    const msg = data?.error?.message || `Sunucu hatası (HTTP ${resp.status})`;
    const err = new Error(msg);
    err.code = data?.error?.code;
    throw err;
  }
  return data;
}

function currentParams() {
  return {
    prompt: els.prompt.value.trim(),
    duration: Number(segValue("duration") || 5),
    resolution: segValue("resolution") || "720p",
    ratio: segValue("ratio") || "16:9",
    cameraFixed: els.cameraFixed.checked,
  };
}

async function pollUntilDone(token) {
  const deadline = Date.now() + POLL_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const out = await api(`/api/task/${encodeURIComponent(token)}`, { headers: apiHeaders() });
    if (out.status === "succeeded") return out;
    if (out.status === "failed") {
      throw new Error(out.error || "Üretim başarısız oldu.");
    }
    showStatus(STATUS_TR[out.status] || "Video oluşturuluyor");
    await new Promise((r) => setTimeout(r, POLL_MS));
  }
  throw new Error("Zaman aşımı: üretim 15 dakikada tamamlanmadı. Geçmişe daha sonra tekrar bak.");
}

els.form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (state.polling) return;

  hideError();
  els.resultBox.hidden = true;

  const p = currentParams();
  if (!p.prompt) {
    showError("Önce bir sahne açıklaması yaz.");
    els.prompt.focus();
    return;
  }
  if (!keyReady()) {
    showError("Başlamak için Seedance API anahtarını ekle.");
    els.keyDialog.showModal();
    return;
  }

  const body = { ...p };
  if (state.mode === "i2v") {
    const url = els.imgUrl.value.trim();
    body.imageUrl = state.imageData || url || null;
    if (!body.imageUrl) {
      showError("Görselden video için bir görsel adresi gir veya dosya seç.");
      return;
    }
  }

  state.polling = true;
  els.btnGen.disabled = true;
  showStatus("Görev gönderiliyor");
  startTimer();

  try {
    const created = await api("/api/generate", {
      method: "POST",
      headers: apiHeaders(),
      body: JSON.stringify(body),
    });
    showStatus(STATUS_TR.queued);
    const done = await pollUntilDone(created.token);

    stopStatus();
    els.resultVideo.src = done.videoUrl;
    els.dlLink.href = done.videoUrl;
    els.resultBox.hidden = false;

    const items = loadHistory();
    items.unshift({
      id: created.id,
      prompt: p.prompt,
      mode: state.mode,
      duration: p.duration,
      resolution: p.resolution,
      ratio: p.ratio,
      videoUrl: done.videoUrl,
      status: "succeeded",
      date: new Date().toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" }),
    });
    saveHistory(items);
    renderHistory();
  } catch (err) {
    stopStatus();
    showError(err.message || "Beklenmeyen bir hata oluştu.");
  } finally {
    state.polling = false;
    els.btnGen.disabled = false;
  }
});

// --- Anahtar penceresi ------------------------------------------------------------

const MODEL_PLACEHOLDERS = {
  "ark-intl": "seedance-1-0-pro-250528",
  "ark-cn": "doubao-seedance-1-0-pro-250528",
  fal: "fal-ai/bytedance/seedance/v1/pro",
};

function syncModelPlaceholder() {
  els.model.placeholder = MODEL_PLACEHOLDERS[els.provider.value] || "";
}

els.provider.addEventListener("change", syncModelPlaceholder);

els.btnKey.addEventListener("click", () => {
  const s = loadSettings();
  els.provider.value = s.provider || "ark-intl";
  els.apiKey.value = s.apiKey || "";
  els.model.value = s.model || "";
  els.serverKeyNote.hidden = !state.serverHasKey;
  syncModelPlaceholder();
  els.keyDialog.showModal();
});

els.btnKeyCancel.addEventListener("click", () => els.keyDialog.close());

els.keyForm.addEventListener("submit", () => {
  saveSettings({
    provider: els.provider.value,
    apiKey: els.apiKey.value.trim(),
    model: els.model.value.trim(),
  });
  refreshKeyDot();
});

// --- Gecmisi temizle ---------------------------------------------------------------

els.btnClearHist.addEventListener("click", () => {
  if (confirm("Tüm geçmiş silinsin mi?")) {
    saveHistory([]);
    renderHistory();
  }
});

// --- Baslangic -----------------------------------------------------------------------

els.year.textContent = String(new Date().getFullYear());
renderHistory();
setMode("t2v");
refreshKeyDot();

fetch("/api/config")
  .then((r) => r.json())
  .then((cfg) => {
    state.serverHasKey = Boolean(cfg.hasServerKey);
    refreshKeyDot();
  })
  .catch(() => {});
