// SOVA DeepMind - Seedance video uretim sunucusu
// API anahtari sunucuda kalir; tarayiciya hicbir anahtar gonderilmez.

import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const PORT = Number(process.env.PORT || 3000);

// Saglayici tanimlari: taban adresler sunucuda sabittir (SSRF onlemi).
const PROVIDERS = {
  "ark-intl": {
    label: "BytePlus ModelArk (Global)",
    base: process.env.SEEDANCE_API_BASE || "https://ark.ap-southeast.bytepluses.com/api/v3",
    defaultModel: "seedance-1-0-pro-250528",
    kind: "ark",
  },
  "ark-cn": {
    label: "Volcengine Ark (Cin)",
    base: "https://ark.cn-beijing.volces.com/api/v3",
    defaultModel: "doubao-seedance-1-0-pro-250528",
    kind: "ark",
  },
  fal: {
    label: "fal.ai",
    base: "https://queue.fal.run",
    defaultModel: "fal-ai/bytedance/seedance/v1/pro",
    kind: "fal",
  },
};

const RATIOS = new Set(["16:9", "9:16", "1:1", "4:3", "3:4", "21:9", "adaptive"]);
const RESOLUTIONS = new Set(["480p", "720p", "1080p"]);

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "12mb" }));
app.use(express.static(path.join(__dirname, "public"), { maxAge: "1h", index: "index.html" }));

// ---- Yardimcilar ---------------------------------------------------------

function pickConfig(req) {
  const providerId = String(req.get("x-provider") || process.env.SEEDANCE_PROVIDER || "ark-intl");
  const provider = PROVIDERS[providerId];
  const apiKey = String(req.get("x-api-key") || process.env.SEEDANCE_API_KEY || "").trim();
  let model = String(req.get("x-model") || process.env.SEEDANCE_MODEL || "").trim();
  if (!model && provider) model = provider.defaultModel;
  return { providerId, provider, apiKey, model };
}

function bad(res, status, code, message) {
  return res.status(status).json({ error: { code, message } });
}

function encodeToken(obj) {
  return Buffer.from(JSON.stringify(obj)).toString("base64url");
}

function decodeToken(token) {
  try {
    return JSON.parse(Buffer.from(String(token), "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

async function upstream(url, options = {}, timeoutMs = 45000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, { ...options, signal: controller.signal });
    const text = await resp.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      /* JSON degil */
    }
    return { ok: resp.ok, status: resp.status, json, text };
  } finally {
    clearTimeout(timer);
  }
}

function upstreamErrorMessage(result) {
  if (result.json) {
    const e = result.json.error;
    if (e && e.message) return `${e.code ? e.code + ": " : ""}${e.message}`;
    if (result.json.detail) return JSON.stringify(result.json.detail);
    if (result.json.message) return String(result.json.message);
  }
  return result.text ? result.text.slice(0, 300) : `HTTP ${result.status}`;
}

// ---- Ark (BytePlus / Volcengine) adaptoru --------------------------------

function arkPromptWithFlags(prompt, p) {
  const flags = [
    `--resolution ${p.resolution}`,
    `--duration ${p.duration}`,
    `--ratio ${p.ratio}`,
    `--watermark ${p.watermark ? "true" : "false"}`,
    `--camerafixed ${p.cameraFixed ? "true" : "false"}`,
  ];
  if (Number.isInteger(p.seed)) flags.push(`--seed ${p.seed}`);
  return `${prompt} ${flags.join(" ")}`;
}

async function arkCreate({ provider, apiKey, model, params }) {
  const content = [{ type: "text", text: arkPromptWithFlags(params.prompt, params) }];
  if (params.imageUrl) {
    content.push({ type: "image_url", image_url: { url: params.imageUrl }, role: "first_frame" });
  }
  const result = await upstream(`${provider.base}/contents/generations/tasks`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ model, content }),
  });
  if (!result.ok || !result.json?.id) {
    const err = new Error(upstreamErrorMessage(result));
    err.status = result.status;
    throw err;
  }
  return { id: result.json.id };
}

async function arkStatus({ provider, apiKey, taskId }) {
  if (!/^[A-Za-z0-9._-]+$/.test(taskId)) {
    const err = new Error("Gecersiz gorev kimligi.");
    err.status = 400;
    throw err;
  }
  const result = await upstream(`${provider.base}/contents/generations/tasks/${taskId}`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  if (!result.ok || !result.json) {
    const err = new Error(upstreamErrorMessage(result));
    err.status = result.status;
    throw err;
  }
  const t = result.json;
  const map = { queued: "queued", running: "running", succeeded: "succeeded", failed: "failed", cancelled: "failed" };
  return {
    status: map[t.status] || "running",
    videoUrl: t.content?.video_url || null,
    error: t.error ? `${t.error.code || ""} ${t.error.message || ""}`.trim() : null,
  };
}

// ---- fal.ai adaptoru ------------------------------------------------------

const FAL_URL_PREFIX = "https://queue.fal.run/";

function falModelPath(model) {
  // "fal-ai/bytedance/seedance/v1/pro" gibi bir yol bekliyoruz.
  if (!/^fal-ai\/[a-z0-9/._-]+$/i.test(model)) {
    const err = new Error("Gecersiz fal.ai model yolu. Ornek: fal-ai/bytedance/seedance/v1/pro");
    err.status = 400;
    throw err;
  }
  return model.replace(/\/+$/, "");
}

async function falCreate({ apiKey, model, params }) {
  const base = falModelPath(model);
  const endpoint = params.imageUrl ? `${base}/image-to-video` : `${base}/text-to-video`;
  const body = {
    prompt: params.prompt,
    resolution: params.resolution,
    duration: params.duration,
    camera_fixed: Boolean(params.cameraFixed),
  };
  if (params.imageUrl) body.image_url = params.imageUrl;
  else body.aspect_ratio = params.ratio === "adaptive" ? "16:9" : params.ratio;
  if (Number.isInteger(params.seed)) body.seed = params.seed;

  const result = await upstream(`${FAL_URL_PREFIX}${endpoint}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Key ${apiKey}`,
    },
    body: JSON.stringify(body),
  });
  if (!result.ok || !result.json?.request_id) {
    const err = new Error(upstreamErrorMessage(result));
    err.status = result.status;
    throw err;
  }
  return {
    id: result.json.request_id,
    statusUrl: result.json.status_url,
    responseUrl: result.json.response_url,
  };
}

function assertFalUrl(url) {
  if (typeof url !== "string" || !url.startsWith(FAL_URL_PREFIX)) {
    const err = new Error("Gecersiz gorev adresi.");
    err.status = 400;
    throw err;
  }
  return url;
}

async function falStatus({ apiKey, statusUrl, responseUrl }) {
  const su = assertFalUrl(statusUrl);
  const result = await upstream(su, { headers: { Authorization: `Key ${apiKey}` } });
  if (!result.ok || !result.json) {
    const err = new Error(upstreamErrorMessage(result));
    err.status = result.status;
    throw err;
  }
  const s = result.json.status;
  if (s === "IN_QUEUE") return { status: "queued", videoUrl: null, error: null };
  if (s === "IN_PROGRESS") return { status: "running", videoUrl: null, error: null };
  if (s === "COMPLETED") {
    const ru = assertFalUrl(responseUrl);
    const done = await upstream(ru, { headers: { Authorization: `Key ${apiKey}` } });
    if (!done.ok || !done.json) {
      return { status: "failed", videoUrl: null, error: upstreamErrorMessage(done) };
    }
    const videoUrl = done.json.video?.url || done.json.video_url || null;
    if (!videoUrl) return { status: "failed", videoUrl: null, error: "Video adresi bulunamadi." };
    return { status: "succeeded", videoUrl, error: null };
  }
  return { status: "running", videoUrl: null, error: null };
}

// ---- API uclari ------------------------------------------------------------

app.get("/api/config", (req, res) => {
  const { providerId, provider, apiKey, model } = pickConfig(req);
  res.json({
    provider: provider ? providerId : null,
    providerLabel: provider?.label || null,
    model,
    hasServerKey: Boolean(process.env.SEEDANCE_API_KEY),
    keyReady: Boolean(apiKey),
    providers: Object.fromEntries(
      Object.entries(PROVIDERS).map(([id, p]) => [id, { label: p.label, defaultModel: p.defaultModel }])
    ),
  });
});

app.post("/api/generate", async (req, res) => {
  const { providerId, provider, apiKey, model } = pickConfig(req);
  if (!provider) return bad(res, 400, "bad_provider", "Bilinmeyen saglayici. Gecerli: ark-intl, ark-cn, fal.");
  if (!apiKey) {
    return bad(
      res,
      401,
      "no_key",
      "Seedance API anahtari ayarlanmamis. Sag ustteki API Anahtari penceresinden anahtarinizi girin veya sunucuda SEEDANCE_API_KEY tanimlayin."
    );
  }

  const b = req.body || {};
  const prompt = String(b.prompt || "").trim();
  if (!prompt) return bad(res, 400, "no_prompt", "Video icin bir sahne aciklamasi yazin.");
  if (prompt.length > 2500) return bad(res, 400, "long_prompt", "Aciklama cok uzun (en fazla 2500 karakter).");

  const duration = Number(b.duration) || 5;
  if (duration < 3 || duration > 12) return bad(res, 400, "bad_duration", "Sure 3 ile 12 saniye arasinda olmali.");

  const resolution = String(b.resolution || "720p");
  if (!RESOLUTIONS.has(resolution)) return bad(res, 400, "bad_resolution", "Cozunurluk 480p, 720p veya 1080p olmali.");

  const ratio = String(b.ratio || "16:9");
  if (!RATIOS.has(ratio)) return bad(res, 400, "bad_ratio", "Gecersiz en-boy orani.");

  let imageUrl = null;
  if (b.imageUrl) {
    imageUrl = String(b.imageUrl);
    const isHttp = /^https:\/\/.+/i.test(imageUrl);
    const isData = /^data:image\/(png|jpe?g|webp);base64,/i.test(imageUrl);
    if (!isHttp && !isData) {
      return bad(res, 400, "bad_image", "Gorsel https adresi veya PNG/JPEG/WebP dosyasi olmali.");
    }
    if (imageUrl.length > 11 * 1024 * 1024) {
      return bad(res, 400, "big_image", "Gorsel cok buyuk (en fazla ~8 MB dosya).");
    }
  }

  const params = {
    prompt,
    duration,
    resolution,
    ratio,
    imageUrl,
    watermark: Boolean(b.watermark),
    cameraFixed: Boolean(b.cameraFixed),
    seed: Number.isInteger(b.seed) ? b.seed : undefined,
  };

  try {
    if (provider.kind === "ark") {
      const { id } = await arkCreate({ provider, apiKey, model, params });
      const token = encodeToken({ p: providerId, id });
      return res.json({ token, id, status: "queued" });
    }
    const created = await falCreate({ apiKey, model, params });
    const token = encodeToken({ p: "fal", id: created.id, su: created.statusUrl, ru: created.responseUrl });
    return res.json({ token, id: created.id, status: "queued" });
  } catch (err) {
    const status = err.status && err.status >= 400 && err.status < 600 ? err.status : 502;
    return bad(res, status, "upstream_error", `Saglayici hatasi: ${err.message}`);
  }
});

app.get("/api/task/:token", async (req, res) => {
  const data = decodeToken(req.params.token);
  if (!data || !data.p) return bad(res, 400, "bad_token", "Gecersiz gorev anahtari.");

  const { apiKey } = pickConfig(req);
  if (!apiKey) return bad(res, 401, "no_key", "API anahtari bulunamadi.");

  try {
    if (data.p === "fal") {
      const out = await falStatus({ apiKey, statusUrl: data.su, responseUrl: data.ru });
      return res.json(out);
    }
    const provider = PROVIDERS[data.p];
    if (!provider || provider.kind !== "ark") return bad(res, 400, "bad_token", "Gecersiz gorev anahtari.");
    const out = await arkStatus({ provider, apiKey, taskId: data.id });
    return res.json(out);
  } catch (err) {
    const status = err.status && err.status >= 400 && err.status < 600 ? err.status : 502;
    return bad(res, status, "upstream_error", `Saglayici hatasi: ${err.message}`);
  }
});

app.use((req, res, next) => {
  if (req.path.startsWith("/api/")) return bad(res, 404, "not_found", "Boyle bir uc yok.");
  next();
});

app.listen(PORT, () => {
  console.log(`SOVA DeepMind hazir: http://localhost:${PORT}`);
});
