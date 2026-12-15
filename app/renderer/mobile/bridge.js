// Turon Gold — telefon (Android / iPhone) ko'prigi.
// Kompyuterda window.turon ni Electron (preload.js + main.js) beradi. Telefonda shu fayl xuddi o'sha funksiyalarni
// Capacitor orqali beradi: loyihalar va fayllar telefon xotirasida, AI so'rovlari to'g'ridan-to'g'ri xizmatlarga,
// MP4 eksport telefonning o'zida (WebCodecs), tayyor video «Ulashish» oynasi orqali Galereya/Telegram'ga saqlanadi.
// Telefonda yo'q narsalar: Flow'ni Chrome orqali avtomatik boshqarish (faqat kompyuterda) va Vosk/Java audio kesish
// (o'rniga Gemini ovozni tinglab vaqtlarini topadi).
import { DEFAULT_MODELS } from "../js/data.js";

const Cap = window.Capacitor;
const plugin = n => Cap?.registerPlugin ? Cap.registerPlugin(n) : null;
const FS = plugin("Filesystem"), Share = plugin("Share"), Browser = plugin("Browser"), AppP = plugin("App");
const Gallery = Cap?.getPlatform?.() === "android" ? plugin("GallerySaver") : null;   // mobile/native/android-src/GallerySaverPlugin.java
const Installer = Cap?.getPlatform?.() === "android" ? plugin("ApkInstaller") : null; // mobile/native/android-src/ApkInstaller.java
const DIR = "DATA";
const VERSION = window.TURON_VERSION || "2.0.0";
const UPDATE_REPO = "kanal56111-ux/turon-gold-update";

/* ---------------- yordamchilar ---------------- */
const enc = new TextEncoder();
function b64(buf) {
  const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
}
function unb64(s) { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
const safeId = id => /^[a-z0-9-]{8,64}$/i.test(id || "") ? id : null;
const safeName = n => String(n).replace(/[^\w.\-]+/g, "_").slice(0, 60);
const uniq = name => { const i = name.lastIndexOf("."), ext = i > 0 ? name.slice(i) : "", base = i > 0 ? name.slice(0, i) : name; return `${base}-${Date.now().toString(36)}${Math.random().toString(16).slice(2, 6)}${ext}`; };
const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const lsSet = (k, v) => localStorage.setItem(k, JSON.stringify(v));

let BASE = null;   // projects papkasining webview manzili
async function base() {
  if (BASE) return BASE;
  await FS.mkdir({ path: "projects", directory: DIR, recursive: true }).catch(() => {});
  const { uri } = await FS.getUri({ path: "projects", directory: DIR });
  return BASE = Cap.convertFileSrc(uri).replace(/\/$/, "");
}
// iPhone'da ilova yangilanganda papka manzili o'zgaradi — saqlangan manzillar shu yerda yangisiga almashtiriladi
const fixUrls = (text, b) => text.replace(/(?:capacitor|https?):\/\/localhost\/_capacitor_file_\/[^"]*?\/projects\//g, b + "/");
const relOf = async url => { const b = await base(); return url.startsWith(b + "/") ? "projects/" + decodeURIComponent(url.slice(b.length + 1)) : null; };
// writeBlob faqat veb-versiyadagi (iPhone) o'zimizning fayl tizimida bor. Android'da Capacitor plagini istalgan nomga
// funksiya qaytaradi (FS.writeBlob ham «bor» ko'rinadi), lekin chaqirilganda «not implemented on android» xatosi beradi —
// shu sabab Androidda fayl yozish (rasm, ovoz, tayyor video) to'xtab qolgan edi. Endi platforma aniq tekshiriladi.
const WEB_FS = () => Cap?.getPlatform?.() === "web" && typeof FS?.writeBlob === "function";
async function writeBytes(path, bytes) {
  const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), CH = 3 * 1024 * 1024;   // 3 ga karrali — base64 bo'laklari to'g'ri ulanadi
  // Veb-versiya (iPhone): bir martada, base64siz. Bo'laklab qo'shish har safar butun faylni qayta yozardi — katta audio/videoda dastur qotardi
  if (WEB_FS()) { await FS.writeBlob({ path, blob: new Blob([u]) }); return; }
  await FS.writeFile({ path, data: b64(u.subarray(0, CH)), directory: DIR, recursive: true });
  for (let o = CH; o < u.length; o += CH) await FS.appendFile({ path, data: b64(u.subarray(o, o + CH)), directory: DIR });
}
async function mediaPath(projectId, name) {
  const id = safeId(projectId); if (!id) throw new Error("Loyiha topilmadi.");
  return `projects/${id}/media/${uniq(safeName(name))}`;
}
async function urlFor(rel) { const b = await base(); return b + "/" + rel.replace(/^projects\//, "").split("/").map(encodeURIComponent).join("/"); }
async function saveMedia(projectId, name, bytes) { const rel = await mediaPath(projectId, name); await writeBytes(rel, bytes); return urlFor(rel); }
async function bytesOf(url) { const r = await fetch(url); if (!r.ok) throw new Error("Fayl topilmadi."); return new Uint8Array(await r.arrayBuffer()); }
const mimeOf = url => /\.png(\?|$)/i.test(url) ? "image/png" : /\.webp(\?|$)/i.test(url) ? "image/webp" : "image/jpeg";

// Fayl tanlash oynasi (galereya / fayllar). Chaqiruv bosilgan tugma ichida sinxron boshlanadi — iPhone shuni talab qiladi.
function pickFiles(accept, multiple) {
  return new Promise(ok => {
    const i = document.createElement("input");
    i.type = "file"; i.accept = accept; i.multiple = !!multiple;
    i.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0";
    let done = false;
    const finish = files => { if (done) return; done = true; i.remove(); ok(files); };
    i.onchange = () => finish([...(i.files || [])]);
    i.addEventListener("cancel", () => finish([]));
    window.addEventListener("focus", function f() { window.removeEventListener("focus", f); setTimeout(() => { if (!i.files?.length) finish([]); }, 1500); });
    document.body.appendChild(i); i.click();
  });
}
const ACCEPT = { image: "image/*", audio: "audio/*", visual: "image/*,video/*" };

/* ---------------- sozlamalar va kalitlar ---------------- */
const settings = () => lsGet("tg-settings", {});
const PROVIDERS = {
  gemini: { name: "Gemini", test: k => ["https://generativelanguage.googleapis.com/v1beta/models?pageSize=1", { headers: { "x-goog-api-key": k } }] },
  openai: { name: "OpenAI", test: k => ["https://api.openai.com/v1/models", { headers: { Authorization: "Bearer " + k } }] },
  anthropic: { name: "Claude", test: k => ["https://api.anthropic.com/v1/models?limit=1", { headers: { "x-api-key": k, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" } }] },
  elevenlabs: { name: "ElevenLabs", test: k => ["https://api.elevenlabs.io/v1/user", { headers: { "xi-api-key": k } }] },
  pixabay: { name: "Pixabay", test: k => ["https://pixabay.com/api/?per_page=3&q=car&key=" + encodeURIComponent(k), {}] },
  pexels: { name: "Pexels", test: k => ["https://api.pexels.com/v1/search?per_page=1&query=car", { headers: { Authorization: k } }] }
};
const allKeys = () => lsGet("tg-keys", []);
const mask = k => k.length > 10 ? k.slice(0, 4) + "…" + k.slice(-4) : "••••";
const publicKey = k => ({ id: k.id, provider: k.provider, label: k.label, status: k.status || "unknown", checked: k.checked || 0 });
async function keyVerdict(r) {
  if (!r) return "offline";
  if (r.ok) return "ok";
  const body = await r.text().catch(() => "");
  if (/missing_permissions/i.test(body)) return "ok";      // ElevenLabs: kalit to'g'ri, faqat tekshiruv so'roviga ruxsat yo'q
  if (r.status === 429 || r.status >= 500) return "ok";
  return "bad";
}
function keysOf(provider) {
  const all = allKeys().filter(k => k.provider === provider), good = all.filter(k => k.status !== "bad");
  const keys = good.length ? good : all;
  if (!keys.length) throw new Error(`${PROVIDERS[provider]?.name || provider} kaliti kiritilmagan. Sozlamalar → API kalitlar bo'limida qo'shing.`);
  return keys.map(k => k.secret);
}
// Tashqi so'rov: CORS ruxsat bermagan saytlar uchun telefonning o'z HTTP'si (CapacitorHttp)
async function xfetch(url, opts = {}) {
  try { return await fetch(url, opts); }
  catch (er) {
    const H = Cap?.Plugins?.CapacitorHttp; if (!H) throw er;
    const r = await H.request({ url, method: opts.method || "GET", headers: opts.headers || {}, data: opts.body ? JSON.parse(opts.body) : undefined, responseType: opts.responseType || "json" });
    const body = typeof r.data === "string" ? r.data : JSON.stringify(r.data);
    return new Response(body, { status: r.status, headers: r.headers });
  }
}
async function withKeys(provider, call, opts = {}) {
  let last = "";
  for (const key of keysOf(provider)) {
    let r;
    try { r = await call(key); } catch (e) { throw new Error(e?.name === "TimeoutError" || e?.name === "AbortError" ? (opts.timeoutMsg || "Xizmat javob bermadi (vaqt tugadi).") : "Internetga ulanib bo'lmadi. Aloqani tekshiring."); }
    if (r.ok) return r;
    const text = await r.text();
    let msg = text; try { const j = JSON.parse(text); msg = j.error?.message || j.message || j.detail?.message || text; } catch {}
    last = `${PROVIDERS[provider].name} xatosi (${r.status}): ${msg}`.slice(0, 1000);
    if (![401, 403, 429, 500, 503].includes(r.status)) break;
  }
  throw new Error(last || "Javob kelmadi.");
}

/* ---------------- ElevenLabs ---------------- */
const EL_MODELS = ["eleven_v4", "eleven_v3"];
const EL_LANG = { uz: "uz", "uz-Cyrl": "uz", kaa: "uz", ru: "ru", en: "en", kk: "kk", ky: "ky", tg: "tg", tk: "tk", de: "de", fr: "fr", pt: "pt", es: "es", tr: "tr", az: "az" };
// Brauzer so'rovi CORS sabab o'tmasa — Capacitor'ning ichki HTTP'si orqali (audio base64 bo'lib keladi)
async function elFetch(url, opts = {}) {
  try { return await fetch(url, opts); }
  catch (er) {
    const H = Cap?.Plugins?.CapacitorHttp; if (!H) throw er;
    const r = await H.request({ url, method: opts.method || "GET", headers: opts.headers || {}, data: opts.body ? JSON.parse(opts.body) : undefined, responseType: "arraybuffer" });
    const d = r.data, bytes = typeof d === "string" ? unb64(d) : new TextEncoder().encode(JSON.stringify(d));
    return new Response(bytes, { status: r.status });
  }
}

/* ---------------- Gemini ---------------- */
const GEMINI_FALLBACK = {
  text: ["gemini-3.8-flash", "gemini-flash-latest", "gemini-3.5-flash", "gemini-3.1-flash-lite", "gemini-flash-lite-latest"],
  tts: ["gemini-3.8-flash-tts", "gemini-3.1-flash-tts-preview", "gemini-3.8-flash-lite-tts"],
  image: ["gemini-3.1-flash-image", "gemini-3.1-flash-image-preview", "gemini-3-pro-image"]
};
const geminiKind = m => /tts/i.test(m) ? "tts" : /image|banana/i.test(m) ? "image" : "text";
// Har bir so'rovga vaqt chegarasi: Google javob bermay qolsa, dastur abadiy kutib qotib qolmaydi
const GEMINI_TIMEOUT = { tts: 90000, image: 180000, text: 180000 };
const GEMINI_SPENT = new Map();
// Google limiti sabab kutilayotganini oynaga bildirish (aks holda tugma «qotib qolgandek» ko'rinadi)
const aiWait = secs => { try { window.dispatchEvent(new CustomEvent("turon:aiwait", { detail: { secs } })); } catch {} };
async function gemini(model, body) {
  const kind = geminiKind(model), all = [model, ...GEMINI_FALLBACK[kind].filter(x => x !== model)];
  // Kunlik limiti tugagan modellar shu kun davomida o'tkazib yuboriladi (har safar behuda urinmaslik uchun)
  const chain = all.filter(m => !(GEMINI_SPENT.get(m) > Date.now())); if (!chain.length) chain.push(...all);
  let lastErr = null;
  for (const m of chain) {
    for (let attempt = 0, waits = 0; attempt < 2; attempt++) {
      try {
        const r = await withKeys("gemini", key => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent`, {
          method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: JSON.stringify(typeof body === "function" ? body(m) : body),
          signal: AbortSignal.timeout(GEMINI_TIMEOUT[kind]) }), { timeoutMsg: `Gemini ${Math.round(GEMINI_TIMEOUT[kind] / 1000)} soniya ichida javob bermadi.` });
        return r.json();
      } catch (e) {
        lastErr = e; const s = String(e.message || e);
        if (/\((404|400)\)/.test(s) && /not found|no longer available|not supported|is not found|unsupported/i.test(s)) break;
        // Bepul tarif: daqiqasiga so'rov limiti (ovozda — 3 ta) → Google aytgan vaqtcha kutib, o'sha modelda davom etamiz
        const wait = /\(429\)/.test(s) && /per minute|PerMinute/i.test(s) ? +(/retry in ([\d.]+)\s*s/i.exec(s)?.[1] || 0) : 0;
        if (wait > 0 && wait <= 65 && waits < 4) { waits++; attempt--; aiWait(Math.ceil(wait + 1)); await new Promise(ok => setTimeout(ok, (wait + 1) * 1000)); aiWait(0); continue; }
        if (/\(429\)/.test(s) && /per day|PerDay/i.test(s)) { GEMINI_SPENT.set(m, Date.now() + 3600e3); break; }   // kunlik limit tugadi → keyingi model
        if (/\((503|500|429)\)|javob bermadi/.test(s)) { if (attempt === 0) { await new Promise(ok => setTimeout(ok, 2000)); continue; } break; }
        throw e;
      }
    }
  }
  throw lastErr || new Error("Gemini javob bermadi.");
}
const textOf = res => (res?.candidates?.[0]?.content?.parts || []).map(p => p.text || "").join("").trim();
const textModel = () => settings().models?.text || DEFAULT_MODELS.text;

/* ---------------- audio: Gemini'ga yuborish uchun 16 kHz mono WAV ---------------- */
function wavBytes(int16, rate) {
  const n = int16.length * 2, b = new ArrayBuffer(44 + n), v = new DataView(b);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, "RIFF"); v.setUint32(4, 36 + n, true); w(8, "WAVE"); w(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n, true);
  new Int16Array(b, 44).set(int16); return new Uint8Array(b);
}
async function smallWav(url) {
  const data = await bytesOf(url);
  const ac = new (window.AudioContext || window.webkitAudioContext)();
  const buf = await ac.decodeAudioData(data.buffer.slice(0)); ac.close?.();
  const rate = 16000, len = Math.ceil(buf.duration * rate);
  const off = new OfflineAudioContext(1, len, rate), src = off.createBufferSource(); src.buffer = buf; src.connect(off.destination); src.start();
  const r = await off.startRendering(), f = r.getChannelData(0), out = new Int16Array(f.length);
  for (let i = 0; i < f.length; i++) out[i] = Math.max(-32767, Math.min(32767, Math.round(f[i] * 32767)));
  if (out.length * 2 > 18 * 1024 * 1024) throw new Error("Audio juda uzun (telefonda ~9 daqiqagacha).");
  return { wav: wavBytes(out, rate), total: buf.duration };
}
const pcmLevel = pcm => { let s = 0, hi = 0; for (let i = 0; i < pcm.length; i++) { const v = pcm[i] / 32768; s += v * v; if (Math.abs(v) > .02) hi++; } return { rms: Math.sqrt(s / Math.max(1, pcm.length)), voiced: hi / Math.max(1, pcm.length) }; };
function normalize(pcm, target = .085) { const { rms } = pcmLevel(pcm); if (!rms) return pcm; const g = Math.min(4, target / rms), out = new Int16Array(pcm.length); for (let i = 0; i < pcm.length; i++) out[i] = Math.max(-32767, Math.min(32767, Math.round(pcm[i] * g))); return out; }
// Gemini TTS so'rovi. 3.8 modellar "text"ni so'zma-so'z o'qiydi — ohang ko'rsatmasi alohida speech_metadata'da beriladi
// (aks holda inglizcha ko'rsatmalar ham ovoz chiqarib o'qiladi). Eski (3.1 preview) modellar uchun — "ko'rsatma: matn".
const verbatimTts = m => /3\.8|flash-lite-tts/i.test(m);
// text — satr yoki model bo'yicha matn beradigan funksiya (bir nechta qator bitta so'rovda o'qitilganda)
function ttsBody(text0, voice, style, plain) {
  return m => { const text = typeof text0 === "function" ? text0(m) : text0; return { contents: [{ parts: [plain ? { text } : verbatimTts(m) ? { text, speech_metadata: { style } } : { text: style + ": " + text }] }],
    generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } } }; };
}
// Quiz: bir nechta qator bitta so'rovda. 3.8 modellar [long pause] belgisini o'qimaydi, qatorlar orasida ~1-2 s jimlik qiladi
// (haqiqiy Gemini'da tekshirilgan). Eski modelga belgi berilmaydi — u holda pauza aniq bo'lmaydi va dastur qatorma-qatorga o'tadi.
const TTS_LINE_PAUSE = "\n\n[long pause]\n\n";
const ttsLinesText = lines => m => lines.join(verbatimTts(m) ? TTS_LINE_PAUSE : "\n\n");
// Gemini 3.8 TTS javobi — sarlavhali WAV (audio/wav); eski modellar — sarlavhasiz PCM. Ikkalasidan ham 16-bit mono PCM.
function ttsPcm(inline) {
  const raw = unb64(inline.data || ""), dv = new DataView(raw.buffer, raw.byteOffset, raw.byteLength), str = (o, n) => String.fromCharCode(...raw.subarray(o, o + n));
  if (raw.length > 44 && str(0, 4) === "RIFF" && str(8, 4) === "WAVE") {
    let o = 12, rate = 24000, ch = 1, bits = 16;
    while (o + 8 <= raw.length) {
      const id = str(o, 4), size = dv.getUint32(o + 4, true);
      if (id === "fmt ") { ch = dv.getUint16(o + 10, true); rate = dv.getUint32(o + 12, true); bits = dv.getUint16(o + 22, true); }
      if (id === "data") {
        if (bits !== 16) throw new Error("Gemini ovozi kutilmagan formatda (" + bits + "-bit).");
        const n = Math.floor(Math.min(size, raw.length - o - 8) / (2 * ch)), pcm = new Int16Array(n);
        for (let i = 0; i < n; i++) pcm[i] = dv.getInt16(o + 8 + i * 2 * ch, true);
        return { pcm, rate };
      }
      o += 8 + size + (size & 1);
    }
  }
  return { pcm: new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength >> 1), rate: Number(/rate=(\d+)/.exec(inline.mimeType || "")?.[1] || 24000) };
}
const ttsTooLong = (text, sec) => sec > String(text).length / 5 + 4;
const NO_WHISPER = "Read aloud in a clear, full, confident voice at normal speaking volume, like a professional narrator. Never whisper, never murmur, no breathy or hushed voice, no ASMR, even for quiet or mysterious lines";

/* ---------------- loyihalar ---------------- */
async function readJson(path) { try { const r = await FS.readFile({ path, directory: DIR, encoding: "utf8" }); return JSON.parse(fixUrls(r.data, await base())); } catch { return null; } }
async function writeJson(path, value) { await FS.writeFile({ path, data: JSON.stringify(value), directory: DIR, encoding: "utf8", recursive: true }); }

/* ---------------- Flow va tashqi sahifalar ---------------- */
const MOBILE_FLOW = "Flow'ni avtomatik boshqarish faqat kompyuter versiyasida ishlaydi. Telefonda rasmlarni «API bilan yaratish» yoki galereyadan yuklash orqali qo'ying.";
const noop = () => () => {};

/* ---------------- window.turon ---------------- */
window.turon = {
  platform: "mobile",
  version: async () => VERSION,
  update: () => checkUpdate(true),
  settings: { get: async () => settings(), set: async patch => { const next = { ...settings(), ...patch }; lsSet("tg-settings", next); return next; } },
  keys: {
    list: async () => allKeys().map(publicKey),
    add: async (provider, key) => {
      key = String(key || "").trim();
      if (key.length < 20) throw new Error("Kalit juda qisqa.");
      const list = allKeys();
      if (list.some(k => k.provider === provider && k.secret === key)) throw new Error("Bu kalit allaqachon qo'shilgan.");
      const item = { id: crypto.randomUUID(), provider, label: mask(key), secret: key, status: "unknown" };
      list.push(item); lsSet("tg-keys", list); return publicKey(item);
    },
    remove: async id => { lsSet("tg-keys", allKeys().filter(k => k.id !== id)); return true; },
    test: async id => {
      const list = allKeys(), k = list.find(x => x.id === id); if (!k) throw new Error("Kalit topilmadi.");
      const pv = PROVIDERS[k.provider]; if (!pv) throw new Error("Noma'lum xizmat.");
      const [url, opts] = pv.test(k.secret);
      const r = await xfetch(url, opts).catch(() => null);
      k.status = await keyVerdict(r); k.checked = Date.now(); lsSet("tg-keys", list); return publicKey(k);
    }
  },
  ai: {
    generate: (model, body) => gemini(model, body),
    text: async ({ provider, model, prompt, json, schema, temperature = 0.9 }) => {
      if (provider === "openai") {
        const r = await withKeys("openai", key => fetch("https://api.openai.com/v1/chat/completions", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
          body: JSON.stringify({ model, temperature, messages: [{ role: "user", content: prompt }], ...(json ? { response_format: { type: "json_object" } } : {}) }) }));
        return (await r.json()).choices?.[0]?.message?.content || "";
      }
      if (provider === "anthropic") {
        const r = await withKeys("anthropic", key => fetch("https://api.anthropic.com/v1/messages", { method: "POST",
          headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" },
          body: JSON.stringify({ model, max_tokens: 8000, temperature, messages: [{ role: "user", content: prompt + (json ? "\n\nFaqat JSON qaytar, boshqa matn yozma." : "") }] }) }));
        return (await r.json()).content?.filter(c => c.type === "text").map(c => c.text).join("") || "";
      }
      const res = await gemini(model, { contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { temperature, ...(json ? { responseMimeType: "application/json", ...(schema ? { responseSchema: schema } : {}) } : {}) } });
      return textOf(res);
    },
    findLogo: async ({ model, url }) => {
      const res = await gemini(model, { contents: [{ parts: [{ inlineData: { mimeType: mimeOf(url), data: b64(await bytesOf(url)) } },
        { text: 'Find the main brand logo or emblem (car badge, company logo) in this image. Return JSON {"found":true,"box_2d":[ymin,xmin,ymax,xmax]} with coordinates normalized to 0-1000, or {"found":false}.' }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0 } });
      let j = {}; try { j = JSON.parse(textOf(res).match(/\{[\s\S]*\}/)?.[0] || "{}"); } catch {}
      if (!j.found || !Array.isArray(j.box_2d)) return null;
      const [y0, x0, y1, x1] = j.box_2d.map(Number);
      return { cx: (x0 + x1) / 2000, cy: (y0 + y1) / 2000, size: Math.max(.04, Math.max(x1 - x0, y1 - y0) / 1000 * 1.25) };
    },
    describe: async ({ model, url, style }) => {
      const res = await gemini(model, { contents: [{ parts: [{ inlineData: { mimeType: mimeOf(url), data: b64(await bytesOf(url)) } },
        { text: "Describe the main character in this picture as a reusable CHARACTER PASSPORT for an image generator, in English, one paragraph, 35-60 words: body type/proportions, face, hair, skin tone, clothing with colors, accessories, art style details. No background, no story, no names." + (style ? " The video visual style is: " + style : "") }] }],
        generationConfig: { temperature: .3 } });
      const text = textOf(res); if (!text) throw new Error("Rasmni tasvirlab bo'lmadi. Boshqa rasm tanlab ko'ring.");
      return text.replace(/^["']|["']$/g, "");
    },
    tts: async ({ model, text, lines, voice, style, projectId, name }) => {
      let best = null, lastErr = null;
      const said = Array.isArray(lines) && lines.length > 1 ? ttsLinesText(lines) : text, plainText = typeof said === "function" ? lines.join("\n\n") : text, pauses = typeof said === "function" ? (lines.length - 1) * 2.5 : 0;
      for (let attempt = 0; attempt < 3; attempt++) {
        const plain = attempt > 0 && (!best || best.long), st = [style, NO_WHISPER, attempt ? "speak LOUDER and fully voiced, absolutely no whisper" : ""].filter(Boolean).join(". ");
        let res;
        try { res = await gemini(model, ttsBody(said, voice, st, plain)); }
        catch (er) { lastErr = er; if (!plain && /speech_metadata|Unknown name|Invalid JSON payload/i.test(er.message || "")) continue; throw er; }
        const part = res?.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
        if (!part) { if (best) break; continue; }
        const { pcm, rate } = ttsPcm(part.inlineData), lv = pcmLevel(pcm);
        const sec = pcm.length / rate, long = ttsTooLong(plainText, sec - pauses);
        if (pauses) lv.rms /= Math.sqrt(Math.max(.3, 1 - pauses * .6 / Math.max(1, sec)));   // qatorlar orasidagi jimlik ovoz balandligini past ko'rsatmasin
        const score = (long ? 0 : 10) + lv.rms;
        if (!best || score > best.score) best = { pcm, rate, lv, long, score };
        if (!long && lv.rms >= .045) break;
      }
      if (!best) throw lastErr || new Error("Gemini ovoz qaytarmadi. Matnni qisqartirib qayta urinib ko'ring.");
      if (best.long) throw new Error("Gemini matndan ortiqcha narsa o'qidi. «Qayta yaratish» tugmasini bosing yoki boshqa ovoz tanlang.");
      // Guruh ovozida jimlik ko'p: balandlik faqat gap qismiga qarab tenglashtiriladi
      const pcm = normalize(best.pcm, pauses ? .085 * Math.sqrt(Math.max(.3, 1 - pauses * .6 / Math.max(1, best.pcm.length / best.rate))) : .085);
      const url = await saveMedia(projectId, safeName(name || "ovoz") + ".wav", wavBytes(pcm, best.rate));
      return { url, duration: pcm.length / best.rate, whisper: best.lv.rms < .045 };
    },
    freeImage: async ({ prompt, ratio, projectId, name }) => {
      const [w, h] = ratio === "9:16" ? [768, 1344] : [1344, 768];
      const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(String(prompt || "").slice(0, 1500))}?width=${w}&height=${h}&model=flux&nologo=true&seed=${Math.floor(Math.random() * 1e9)}`;
      let r; try { r = await fetch(url); } catch { throw new Error("Internetga ulanib bo'lmadi. Aloqani tekshiring."); }
      const type = r.headers.get("content-type") || "";
      if (!r.ok || !/^image\//.test(type)) {
        const t = await r.text().catch(() => "");
        if (r.status === 402 || r.status === 429 || /limit/i.test(t)) return { retry: +(/retry after (\d+)/i.exec(t)?.[1] || 45) };
        throw new Error(`Bepul rasm xizmati javob bermadi (${r.status}).`);
      }
      return { url: await saveMedia(projectId, safeName(name || "rasm") + (type.includes("png") ? ".png" : ".jpg"), new Uint8Array(await r.arrayBuffer())) };
    },
    onWait: fn => { const h = e => fn(e.detail); window.addEventListener("turon:aiwait", h); return () => window.removeEventListener("turon:aiwait", h); },
    elevenVoices: async () => {
      const r = await withKeys("elevenlabs", key => elFetch("https://api.elevenlabs.io/v1/voices", { headers: { "xi-api-key": key } }));
      const j = JSON.parse(new TextDecoder().decode(new Uint8Array(await r.arrayBuffer())) || "{}");
      return (j.voices || []).map(v => ({ id: v.voice_id, name: v.name, info: [v.labels?.gender, v.labels?.age, v.labels?.accent, v.category].filter(Boolean).join(" · "), preview: v.preview_url || "" }));
    },
    elevenTts: async ({ voiceId, text, lang, model, projectId, name }) => {
      if (!voiceId) throw new Error("ElevenLabs ovozini tanlang.");
      const models = [...new Set([model, ...EL_MODELS].filter(Boolean))], lc = EL_LANG[lang];
      let last;
      for (const m of models) for (const withLang of lc ? [true, false] : [false]) {
        try {
          const r = await withKeys("elevenlabs", key => elFetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`, {
            method: "POST", headers: { "xi-api-key": key, "Content-Type": "application/json", Accept: "audio/mpeg" },
            body: JSON.stringify({ text, model_id: m, ...(withLang ? { language_code: lc } : {}) }) }));
          const bytes = new Uint8Array(await r.arrayBuffer());
          if (bytes.length < 200) throw new Error("ElevenLabs bo'sh audio qaytardi.");
          return { url: await saveMedia(projectId, safeName(name || "ovoz") + ".mp3", bytes), model: m };
        } catch (er) { last = er; if (!/\((400|404|422)\)/.test(er.message || "")) throw er; }
      }
      throw last;
    },
    image: async ({ provider, model, prompt, ratio, projectId, name }) => {
      let data, ext = "png";
      if (provider === "openai") {
        const size = ratio === "9:16" ? "1024x1536" : "1536x1024";
        const r = await withKeys("openai", key => fetch("https://api.openai.com/v1/images/generations", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + key }, body: JSON.stringify({ model, prompt, size, n: 1 }) }));
        const j = await r.json(); data = j.data?.[0]?.b64_json;
        if (!data && j.data?.[0]?.url) data = b64(await bytesOf(j.data[0].url));
      } else {
        const res = await gemini(model, { contents: [{ parts: [{ text: prompt + (ratio === "9:16" ? "\nVertical 9:16 composition." : "\nWide 16:9 composition.") }] }],
          generationConfig: { responseModalities: ["IMAGE", "TEXT"], ...(model.includes("image") ? { imageConfig: { aspectRatio: ratio === "9:16" ? "9:16" : "16:9" } } : {}) } });
        const part = res?.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
        data = part?.inlineData?.data; if (part?.inlineData?.mimeType?.includes("jpeg")) ext = "jpg";
      }
      if (!data) throw new Error("Rasm yaratilmadi. Promptni o'zgartirib qayta urinib ko'ring yoki boshqa modelni tanlang.");
      return { url: await saveMedia(projectId, safeName(name || "ai-rasm") + "." + ext, unb64(data)) };
    },
    video: async ({ model, prompt, imageUrl, ratio, projectId, name }) => {
      const inst = { prompt: String(prompt || "").slice(0, 1800) };
      if (imageUrl) inst.image = { bytesBase64Encoded: b64(await bytesOf(imageUrl)), mimeType: mimeOf(imageUrl) };
      const body = JSON.stringify({ instances: [inst], parameters: { aspectRatio: ratio === "9:16" ? "9:16" : "16:9" } });
      let key = null;
      const r = await withKeys("gemini", k => { key = k; return fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:predictLongRunning`, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": k }, body }); });
      let op = await r.json(); const t0 = Date.now();
      while (!op.done) {
        if (Date.now() - t0 > 6 * 60 * 1000) throw new Error("Video juda uzoq tayyorlanmoqda. Keyinroq qayta urinib ko'ring.");
        await new Promise(ok => setTimeout(ok, 8000));
        op = await (await fetch(`https://generativelanguage.googleapis.com/v1beta/${op.name}`, { headers: { "x-goog-api-key": key } })).json();
        if (op.error) throw new Error("Veo xatosi: " + (op.error.message || "noma'lum"));
      }
      const res = op.response || {}, sample = res.generateVideoResponse?.generatedSamples?.[0] || res.generatedVideos?.[0] || res.videos?.[0];
      const uri = sample?.video?.uri || sample?.uri, vb = sample?.video?.bytesBase64Encoded || sample?.bytesBase64Encoded;
      let bytes;
      if (vb) bytes = unb64(vb);
      else if (uri) { const dl = await xfetch(uri, { headers: { "x-goog-api-key": key }, responseType: "blob" }); if (!dl.ok) throw new Error("Video yuklab olinmadi (" + dl.status + ")"); bytes = new Uint8Array(await dl.arrayBuffer()); }
      else throw new Error("Veo video qaytarmadi (mazmun cheklovi bo'lishi mumkin). Promptni o'zgartirib ko'ring.");
      return { url: await saveMedia(projectId, safeName(name || "video") + ".mp4", bytes) };
    }
  },
  stock: {
    search: async ({ provider, query, ratio, page = 1 }) => {
      const q = encodeURIComponent(String(query || "").slice(0, 100));
      if (provider === "pexels") {
        const r = await withKeys("pexels", key => xfetch(`https://api.pexels.com/v1/search?per_page=24&page=${page}&orientation=${ratio === "9:16" ? "portrait" : "landscape"}&query=${q}`, { headers: { Authorization: key } }));
        return ((await r.json()).photos || []).map(p => ({ thumb: p.src.medium, full: p.src.large2x || p.src.large, by: p.photographer, source: "Pexels" }));
      }
      const r = await withKeys("pixabay", key => xfetch(`https://pixabay.com/api/?key=${encodeURIComponent(key)}&q=${q}&image_type=photo&per_page=24&page=${page}&safesearch=true&orientation=${ratio === "9:16" ? "vertical" : "horizontal"}`));
      return ((await r.json()).hits || []).map(h => ({ thumb: h.webformatURL, full: h.largeImageURL, by: h.user, source: "Pixabay" }));
    }
  },
  flow: {
    open: async () => true, target: async () => true,
    status: async () => ({ mobile: true, unavailable: MOBILE_FLOW, page: {}, state: {}, browser: null }),
    start: async () => { throw new Error(MOBILE_FLOW); }, stop: async () => {}, retry: async () => { throw new Error(MOBILE_FLOW); },
    signIn: async () => { throw new Error(MOBILE_FLOW); }, signInDone: async () => ({ ok: false }), openWindow: async () => { throw new Error(MOBILE_FLOW); },
    openExtension: async () => { throw new Error(MOBILE_FLOW); }, stopExtensionWatcher: async () => ({ ok: true }),
    copyPrompts: async frames => { const t = (frames || []).map((f, i) => `${i + 1}. ${f.prompt || ""}`).join("\n\n"); try { await navigator.clipboard.writeText(t); } catch {} return { ok: true, count: (frames || []).length }; },
    getLatestBatch: async () => null, importLatestBatch: async () => { throw new Error(MOBILE_FLOW); }, front: async () => false,
    onState: noop, onFrameDone: noop, onImageUrl: noop, onImage: noop
  },
  speech: {
    getModel: async () => true,
    onProgress: noop,
    // Gemini ovozni tinglab, har bir qator qayerdan boshlanishini topadi (telefonda Vosk yo'q)
    align: async ({ url, lines }) => {
      try {
        const { wav, total } = await smallWav(url);
        const res = await gemini(textModel(), { contents: [{ parts: [{ inlineData: { mimeType: "audio/wav", data: b64(wav) } },
          { text: `This narration audio (${total.toFixed(1)} s) reads the following ${lines.length} numbered script lines in order. For each line give the time in seconds when it starts being spoken. Return JSON {"starts":[number, ...]} with exactly ${lines.length} increasing numbers, the first one close to the start of speech.\n\n` + lines.map((l, i) => `${i + 1}. ${String(l).replace(/\s+/g, " ").trim()}`).join("\n") }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0 } });
        const j = JSON.parse(textOf(res).match(/\{[\s\S]*\}/)?.[0] || "{}");
        let starts = (j.starts || []).map(Number).filter(x => isFinite(x));
        if (starts.length !== lines.length) return { unavailable: "Gemini qatorlar vaqtini topa olmadi" };
        starts = starts.map((s, i) => Math.max(0, Math.min(total - .2, s)));
        for (let i = 1; i < starts.length; i++) if (starts[i] <= starts[i - 1]) starts[i] = Math.min(total - .1, starts[i - 1] + .2);
        starts[0] = Math.min(starts[0], .3);
        return { starts, sure: starts.map(() => .7), total };
      } catch (er) { return { unavailable: er.message || String(er) }; }
    },
    words: async ({ url }) => {
      try {
        const { wav, total } = await smallWav(url);
        const res = await gemini(textModel(), { contents: [{ parts: [{ inlineData: { mimeType: "audio/wav", data: b64(wav) } },
          { text: `Transcribe this narration (${total.toFixed(1)} s) word by word in its original language with timestamps. Return JSON {"words":[{"w":"word","s":start_seconds,"e":end_seconds}, ...]}.` }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0 } });
        const j = JSON.parse(textOf(res).match(/\{[\s\S]*\}/)?.[0] || "{}");
        const words = (j.words || []).filter(x => x && x.w).map(x => ({ w: String(x.w), s: +x.s || 0, e: +x.e || +x.s || 0 }));
        return words.length ? { words, total } : { unavailable: "Audioda nutq topilmadi" };
      } catch (er) { return { unavailable: er.message || String(er) }; }
    },
    geminiText: async ({ url, lang, model }) => {
      const { wav } = await smallWav(url);
      const res = await gemini(model, { contents: [{ parts: [{ inlineData: { mimeType: "audio/wav", data: b64(wav) } },
        { text: "Transcribe this narration word for word in its original language (" + (lang || "auto") + "), with correct punctuation and capital letters. Do not translate, do not summarize, do not add anything. Return only the plain transcript text." }] }],
        generationConfig: { temperature: 0 } });
      const text = textOf(res); if (!text) throw new Error("Gemini matnni eshitmadi."); return text;
    }
  },
  projects: {
    list: async () => {
      await base();
      const d = await FS.readdir({ path: "projects", directory: DIR }).catch(() => ({ files: [] }));
      const out = [];
      for (const f of d.files || []) {
        const name = typeof f === "string" ? f : f.name; if ((f.type && f.type !== "directory") || !safeId(name)) continue;
        const p = await readJson(`projects/${name}/project.json`);
        if (p) out.push({ id: p.id, name: p.name, template: p.template, topic: p.topic, cover: (p.questions || []).find(q => q.image)?.image || (p.scenes || []).flatMap(s => s.lines || []).find(l => l.image)?.image || (p.items || []).find(x => x.image)?.image || null, updated: p.updated, step: p.step });
      }
      return out.sort((a, b) => (b.updated || 0) - (a.updated || 0));
    },
    load: async id => { id = safeId(id); if (!id) throw new Error("Loyiha topilmadi."); const p = await readJson(`projects/${id}/project.json`); if (!p) throw new Error("Loyiha fayli ochilmadi."); return p; },
    save: async project => { const id = safeId(project?.id); if (!id) throw new Error("Loyiha ID noto'g'ri."); project.updated = Date.now(); await writeJson(`projects/${id}/project.json`, project); return project.updated; },
    remove: async id => { id = safeId(id); if (!id) return false; await FS.rmdir({ path: `projects/${id}`, directory: DIR, recursive: true }).catch(() => {}); return true; }
  },
  media: {
    import: async (projectId, kind, multiple) => {
      const files = await pickFiles(ACCEPT[kind] || ACCEPT.image, multiple);
      const out = [];
      for (const f of files) {
        if (f.size > 200 * 1024 * 1024) throw new Error(f.name + ": fayl 200 MB dan katta.");
        const m = /(\d+)/.exec(f.name);
        out.push({ url: await saveMedia(projectId, f.name, new Uint8Array(await f.arrayBuffer())), name: f.name, n: m ? +m[1] : 0 });
      }
      return out;
    },
    save: async (projectId, name, buffer) => ({ url: await saveMedia(projectId, name, buffer), name }),
    fromUrl: async (projectId, url) => {
      if (!/^https?:\/\//i.test(url || "")) throw new Error("Havola noto'g'ri.");
      let bytes, type = "";
      try { const r = await fetch(url); if (!r.ok) throw 0; type = r.headers.get("content-type") || ""; bytes = new Uint8Array(await r.arrayBuffer()); }
      catch {
        const H = Cap?.Plugins?.CapacitorHttp; if (!H) throw new Error("Rasmni yuklab bo'lmadi.");
        const r = await H.request({ url, method: "GET", responseType: "blob", headers: { "User-Agent": "Mozilla/5.0 TuronGold" } });
        if (r.status >= 400) throw new Error("Rasmni yuklab bo'lmadi.");
        type = r.headers?.["Content-Type"] || r.headers?.["content-type"] || ""; bytes = unb64(String(r.data).replace(/^data:[^,]*,/, ""));
      }
      if (type && !/^image\//.test(type)) throw new Error("Bu havola rasm emas. Rasmning o'zini nusxalang.");
      if (bytes.length > 30 * 1024 * 1024) throw new Error("Rasm juda katta.");
      const ext = type.includes("png") ? "png" : type.includes("webp") ? "webp" : type.includes("gif") ? "gif" : "jpg";
      return { url: await saveMedia(projectId, "rasm." + ext, bytes) };
    },
    // Telefonda papka tanlab bo'lmaydi — bir nechta faylni birdan tanlash
    folder: async (projectId, kind) => {
      const files = await pickFiles(kind === "visual" ? ACCEPT.visual : ACCEPT.image, true);
      const num = f => { const m = /(\d+)/.exec(f.name); return m ? +m[1] : 1e9; };
      files.sort((a, b) => num(a) - num(b) || a.name.localeCompare(b.name));
      const out = [];
      for (const f of files.slice(0, 200)) out.push({ url: await saveMedia(projectId, f.name, new Uint8Array(await f.arrayBuffer())), name: f.name, n: num(f) });
      return out;
    }
  },
  export: {
    // Telefonda «Saqlash» oynasi yo'q: video avval ilova ichida yoziladi, keyin «Ulashish» orqali Galereya/Telegram'ga
    pick: async name => safeName(name || "turon-video") + ".mp4",
    mux: async () => { throw new Error("Telefonda video export.saveMobile orqali saqlanadi."); },
    // export.js telefonda tayyor MP4 (ovozi bilan) ni shu yerga beradi
    saveMobile: async (name, bytes) => {
      const rel = "exports/" + uniq(safeName(name || "turon-video.mp4"));
      if (bytes instanceof Blob) {
        // Veb-versiya (iPhone): Blob bir martada saqlanadi. Avval 3 MB bo'laklab base64 orqali qayta-qayta yozilardi —
        // katta videoda xotira tugab, sahifa qorayib yopilib qolardi.
        if (WEB_FS()) await FS.writeBlob({ path: rel, blob: bytes });
        else await writeBytes(rel, new Uint8Array(await bytes.arrayBuffer()));
      } else await writeBytes(rel, bytes);
      const { uri } = await FS.getUri({ path: rel, directory: DIR });
      // Android: video ilovaning yopiq papkasida qolib, Galereyada ko'rinmasdi — endi o'zi Galereyaga (Movies/Videora Pro) saqlanadi.
      let shown = uri;
      if (Cap?.getPlatform?.() === "android" && Gallery) {
        const file = rel.split("/").pop();
        try { const g = await Gallery.saveVideo({ path: uri, name: file }); shown = `Galereyaga saqlandi: ${g?.folder || "Movies/Videora Pro"}/${file}`; }
        catch (er) { console.warn("gallery:", er); shown = `Galereyaga saqlab bo'lmadi (${er?.message || er}). Keyingi oynada «Saqlash» ni tanlang.`; }
      }
      try { await Share.share({ title: "Videora Pro video", files: [uri], dialogTitle: "Videoni saqlash yoki yuborish" }); }
      catch (er) { if (!/cancel/i.test(String(er?.message || er))) console.warn("share:", er); }
      return shown;
    }
  },
  shell: {
    open: async url => { if (!/^https?:\/\//.test(url)) return; if (Browser) await Browser.open({ url }).catch(() => window.open(url, "_blank")); else window.open(url, "_blank"); },
    show: async () => {},
    // ChatGPT / Claude / Gemini: Androidda o'z ilovasi ochilsin (o'rnatilmagan bo'lsa — brauzer).
    // Browser.open ichki brauzer (Custom Tab) ochadi va ilovaga o'tmaydi; oddiy havola bosilganda esa Capacitor
    // tashqi manzilni Android'ga (ACTION_VIEW) beradi — Android uni ilovasi bo'lsa ilovada ochadi.
    openApp: async url => {
      if (!/^https?:\/\//.test(url)) return;
      if (Cap?.getPlatform?.() !== "android") return window.turon.shell.open(url);
      const a = document.createElement("a"); a.href = url; a.rel = "noopener"; a.style.display = "none";
      document.body.appendChild(a); a.click(); a.remove();
    }
  }
};

/* ---------------- <webview> (Flow / Pinterest panellari) telefonda tashqi brauzerda ochiladi ---------------- */
new MutationObserver(ms => {
  for (const m of ms) for (const n of m.addedNodes) {
    const wvs = n.nodeType === 1 ? (n.matches?.("webview") ? [n] : [...n.querySelectorAll?.("webview") || []]) : [];
    for (const wv of wvs) {
      const src = wv.getAttribute("src") || "", flow = /labs\.google/.test(src);
      const card = document.createElement("div");
      card.className = "mobile-web";
      card.style.cssText = "display:flex;flex-direction:column;gap:12px;align-items:center;justify-content:center;text-align:center;padding:24px;height:100%;min-height:240px";
      card.innerHTML = `<p style="margin:0;max-width:360px">${flow ? "Google Flow" : "Pinterest"} telefon brauzerida ochiladi. Rasmni telefoningizga saqlab, keyin «Rasmlarni yuklash» bilan qo'ying.</p>
        <button class="btn gold" type="button">${flow ? "Flow" : "Pinterest"}ni ochish</button>`;
      card.querySelector("button").onclick = () => window.turon.shell.open(src);
      wv.replaceWith(card);
    }
  }
}).observe(document.documentElement, { childList: true, subtree: true });

/* ---------------- Android: orqaga tugmasi ---------------- */
// Avval tugma tanlagichi hech bir bo'limdagi «Orqaga» / «Bosh sahifa» tugmasiga mos kelmasdi — shuning uchun
// har doim ilovadan chiqib ketardi. Endi: oyna → yon panel → bo'limdagi «Orqaga» → «Bosh sahifa» / «Shablonlar» →
// bosh sahifa; bosh sahifada esa ikki marta bosilsa chiqadi.
let exitAsk = 0;
AppP?.addListener?.("backButton", () => {
  const modal = document.getElementById("modal");
  if (modal && !modal.hidden) { modal.click(); return; }   // oynani odatdagidek yopadi (natija: bekor)
  const vis = el => !!el && el.offsetParent !== null && !el.disabled;
  const pick = sel => [...document.querySelectorAll(sel)].find(vis);
  const close = pick(".webpanel [data-wclose], .save-ov [data-close], [data-ovclose]"); if (close) return close.click();
  const back = pick(".qfoot [data-nav], .qfoot [data-go2], .qfoot [data-back]")
    || pick("#qBack, #sBack, #mBack, #mjBack, .back-row [data-go], [data-back], #backBtn");
  if (back) return back.click();
  if (!document.getElementById("hero")) { const home = pick('[data-go="home"]'); if (home) return home.click(); }
  if (Date.now() - exitAsk < 2000) return AppP.exitApp?.();
  exitAsk = Date.now();
  const t = document.getElementById("toast");
  if (t) { t.textContent = "Chiqish uchun yana bir marta bosing"; t.classList.remove("bad"); t.hidden = false; setTimeout(() => { t.hidden = true; }, 2000); }
});

/* ---------------- yangilanish (Android: yangi APK; iPhone: xabar) ---------------- */
const isAndroid = () => Cap?.getPlatform?.() === "android";
const verNum = v => String(v || "").replace(/^v/, "").split(".").map(n => +n || 0).reduce((s, n) => s * 10000 + n, 0);
async function checkUpdate(manual) {
  if (Cap?.getPlatform?.() === "web") {   // veb-ilova (iPhone): yangi versiya sayt orqali o'zi keladi
    try { const reg = await navigator.serviceWorker?.getRegistration(); await reg?.update(); } catch {}
    return "Veb-versiya o'zi yangilanadi: ilovani yopib qayta ochsangiz, eng yangi versiya ochiladi.";
  }
  try {
    const r = await fetch(`https://api.github.com/repos/${UPDATE_REPO}/releases/latest`, { headers: { Accept: "application/vnd.github+json" } });
    if (!r.ok) throw 0;
    const j = await r.json(), v = String(j.tag_name || "").replace(/^v/, "");
    if (verNum(v) <= verNum(VERSION)) return "Sizda eng yangi versiya: " + VERSION;
    const asset = (j.assets || []).find(a => isAndroid() ? /\.apk$/i.test(a.name) : /\.ipa$/i.test(a.name));
    if (!asset) return manual ? "Yangi versiya " + v + " hali tayyorlanmoqda." : "";
    if (!manual && !confirm(`Videora Pro ${v} chiqdi. Yuklab olib o'rnatasizmi? Loyihalaringiz saqlanib qoladi.`)) return "";
    // Android: APK ilovaning o'zida yuklanadi va o'rnatish oynasi ochiladi. Brauzerda yuklansa, brauzer
    // «xavfli fayl — baribir yuklansinmi?» deb so'rab, javob berilmaguncha 100% da to'xtab turardi.
    if (isAndroid() && Installer) {
      const t = document.getElementById("toast"), show = m => { if (t) { t.textContent = m; t.classList.remove("bad"); t.hidden = false; } };
      const sub = await Installer.addListener("progress", p => show(`Yangilanish yuklanmoqda: ${p.pct >= 0 ? p.pct + "%" : Math.round(p.done / 1048576) + " MB"}`));
      try { show("Yangilanish yuklanmoqda…"); await Installer.install({ url: asset.browser_download_url }); }
      catch (er) { console.warn("apk:", er); await window.turon.shell.open(asset.browser_download_url); return "Ilova ichida yuklab bo'lmadi — brauzerda yuklanmoqda."; }
      finally { sub?.remove?.(); if (t) t.hidden = true; }
      return "O'rnatish oynasi ochildi — «O'rnatish»ni bosing. Loyihalaringiz saqlanib qoladi.";
    }
    await window.turon.shell.open(asset.browser_download_url);
    return isAndroid() ? "Yangi versiya yuklanmoqda — tugagach faylni ochib «O'rnatish»ni bosing." : "Yangi .ipa yuklanmoqda — uni Sideloadly bilan o'rnating.";
  } catch { return "Yangilanishni tekshirib bo'lmadi. Internetni tekshiring."; }
}
setTimeout(() => { if (isAndroid()) checkUpdate(false); }, 6000);

document.documentElement.classList.add("mobile");
