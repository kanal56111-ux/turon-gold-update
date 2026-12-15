// Turon Gold 2 — Windows dasturi (Electron).
// Interfeys: app://turon/ui/…   Materiallar: app://turon/assets/…   Loyiha fayllari: app://turon/data/…
// Internet faqat AI xizmatlari (Gemini) uchun kerak. API kalitlar Windows himoyalangan ombori (safeStorage) bilan shifrlanadi.
const { app, BrowserWindow, protocol, net, shell, Menu, session, ipcMain, dialog, safeStorage } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const { pathToFileURL } = require("node:url");
// Nom «Videora Pro» bo'ldi, lekin ma'lumotlar papkasi eskicha qoladi: loyihalar, kalit va sozlamalar yo'qolmasin.
try { app.setPath("userData", path.join(app.getPath("appData"), "Turon Gold")); } catch {}

const logCrash = msg => {
  try { fs.appendFileSync(path.join(app.getPath('userData'), 'crash.log'), `[${new Date().toISOString()}] ${msg}\n`); } catch {}
};
process.on('uncaughtException', err => logCrash('UNCAUGHT: ' + err.stack));
process.on('unhandledRejection', err => logCrash('REJECTION: ' + (err?.stack || err)));
app.on('render-process-gone', (e, wc, d) => logCrash('RENDERER GONE: ' + JSON.stringify(d)));
app.on('child-process-gone', (e, d) => logCrash('CHILD GONE: ' + JSON.stringify(d)));
app.on('quit', (e, code) => logCrash(`APP QUIT code=${code}\n${new Error().stack}`));

const flowEngine = require("./flow-engine");
const flowCdp = require("./flow-cdp");
const flowExt = require("./flow-extension");

protocol.registerSchemesAsPrivileged([
  { scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }
]);

const UI = path.join(__dirname, "renderer");
const ASSETS = app.isPackaged ? path.join(process.resourcesPath, "assets") : path.join(__dirname, "..", "assets");
// Windows: ffmpeg.exe, Mac: ffmpeg (bir xil papka)
const FFMPEG_NAME = process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg";
const FFMPEG = app.isPackaged ? path.join(process.resourcesPath, "bin", FFMPEG_NAME) : path.join(__dirname, "bin", FFMPEG_NAME);
const DATA = () => app.getPath("userData");
const PROJECTS = () => path.join(DATA(), "projects");

function inside(root, rel) {
  const full = path.normalize(path.join(root, decodeURIComponent(rel)));
  return full === root || full.startsWith(root + path.sep) ? full : null;
}
function fileFor(urlPath) {
  const p = urlPath.replace(/^\/+/, "");
  const [head, ...rest] = p.split("/");
  const rel = rest.join("/");
  if (head === "ui") return inside(UI, rel);
  if (head === "assets") return inside(ASSETS, rel);
  if (head === "data") return inside(PROJECTS(), rel);
  return null;
}
const dataUrl = file => "app://turon/data/" + path.relative(PROJECTS(), file).split(path.sep).map(encodeURIComponent).join("/");
const fromDataUrl = url => { const u = new URL(url); return u.host === "turon" && u.pathname.startsWith("/data/") ? fileFor(u.pathname) : null; };

/* ---------------- oyna ---------------- */
function createWindow() {
  const win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 1180, minHeight: 720,
    title: "Videora Pro", backgroundColor: "#131021", autoHideMenuBar: true, show: false,
    icon: path.join(ASSETS, "brand", "logo.png"),
    webPreferences: { contextIsolation: true, sandbox: true, spellcheck: false, webviewTag: true, preload: path.join(__dirname, "preload.js") }
  });
  win.once("ready-to-show", () => { win.maximize(); win.show(); win.focus(); });
  setTimeout(() => {
    if (!win.isDestroyed() && !win.isVisible()) {
      win.show();
      win.focus();
    }
  }, 1200);
  const external = url => !url.startsWith("app://");
  win.webContents.setWindowOpenHandler(({ url }) => { if (external(url)) shell.openExternal(url); return { action: "deny" }; });
  win.webContents.on("will-navigate", (e, url) => { if (external(url)) { e.preventDefault(); shell.openExternal(url); } });
  win.loadURL("app://turon/ui/index.html");
  if (process.env.TURON_DEVTOOLS) win.webContents.openDevTools({ mode: "detach" });
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  protocol.handle("app", async req => {
    const file = fileFor(new URL(req.url).pathname);
    if (!file || !fs.existsSync(file) || !fs.statSync(file).isFile()) return new Response("Topilmadi", { status: 404 });
    const r = await net.fetch(pathToFileURL(file).toString(), { headers: req.headers, bypassCustomProtocolHandlers: true });
    if (app.isPackaged || !/\.(js|css|html)$/i.test(file)) return r;
    const h = new Headers(r.headers); h.set("Cache-Control", "no-store"); // ishlab chiqishda eski kod keshda qolmasin
    return new Response(r.body, { status: r.status, headers: h });
  });
  session.defaultSession.setPermissionRequestHandler((wc, permission, done) => {
    done(["clipboard-read", "clipboard-sanitized-write", "fullscreen"].includes(permission));
  });
  setupWebPartitions();
  createWindow();
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  setupAutoUpdate();
});
app.on("window-all-closed", () => app.quit());

// O'rnatilgan dastur (Windows .exe / Mac .dmg) ochilganda yangi versiyani o'zi tekshiradi, yuklaydi va so'raydi
function setupAutoUpdate() {
  if (!app.isPackaged) return;
  let au; try { au = require("electron-updater").autoUpdater; } catch { return; }
  au.on("error", () => {});
  if (process.platform === "darwin") {
    // Mac: Apple imzosisiz dastur o'zini almashtira olmaydi — yangi versiya chiqqanini aytib, yuklab olish sahifasini ochamiz
    au.autoDownload = false;
    au.on("update-available", async info => {
      const w = BrowserWindow.getAllWindows()[0];
      const r = await dialog.showMessageBox(w, { type: "info", title: "Videora Pro", buttons: ["Yuklab olish", "Keyinroq"], defaultId: 0, cancelId: 1,
        message: "Videora Pro " + (info?.version || "") + " chiqdi.", detail: "Yangi .dmg faylni oching va Videora Pro'ni Applications papkasiga qayta torting (eskisining ustiga). Loyihalaringiz saqlanib qoladi." });
      if (r.response === 0) shell.openExternal("https://github.com/kanal56111-ux/turon-gold-update/releases/latest");
    });
    const check = () => au.checkForUpdates().catch(() => {});
    setTimeout(check, 6000); setInterval(check, 6 * 3600 * 1000);
    return;
  }
  // Windows: o'rnatuvchi KO'RINADIGAN rejimda ishlaydi (oyna va jarayon chizig'i bilan).
  // Avval jim (silent) rejimda edi: dastur yopilib, 1-2 daqiqa hech narsa ko'rinmasdi, eski "Turon Gold.exe" allaqachon
  // o'chirilgan, yangisi hali yozilmagan bo'lardi — shu paytda yorliq bosilsa "Объект изменен или перемещен" xatosi chiqardi.
  // Dastur yopilganda jim o'rnatish ham o'chirildi (xuddi shu xato) — "Keyinroq" bosilsa, keyingi ochilishda yana so'raladi.
  au.autoDownload = true; au.autoInstallOnAppQuit = false;
  let asked = false;
  au.on("update-downloaded", async info => {
    if (asked) return; asked = true;
    const w = BrowserWindow.getAllWindows()[0];
    const r = await dialog.showMessageBox(w, { type: "info", title: "Videora Pro", buttons: ["Hozir yangilash", "Keyinroq"], defaultId: 0, cancelId: 1,
      message: "Videora Pro " + (info?.version || "") + " tayyor.", detail: "«Hozir yangilash» — dastur yopiladi va yangilash oynasi ochiladi. Yangilash tugaguncha (1-2 daqiqa) kuting, keyin dastur o'zi ochiladi. Loyihalaringiz saqlanadi.\n«Keyinroq» — dasturni keyingi ochganingizda yana so'raladi." });
    if (r.response === 0) setImmediate(() => au.quitAndInstall(false, true));
  });
  const check = () => au.checkForUpdates().catch(() => {});
  setTimeout(check, 6000); setInterval(check, 4 * 3600 * 1000);
}
if (process.env.TURON_TEST_PROFILE) app.setPath("userData", process.env.TURON_TEST_PROFILE); // faqat avtomatik sinov uchun: alohida profil
if (!app.requestSingleInstanceLock()) app.quit();
else app.on("second-instance", () => { const w = BrowserWindow.getAllWindows()[0]; if (w) { if (w.isMinimized()) w.restore(); w.focus(); } });

/* ---------------- sozlamalar ---------------- */
async function readJson(file, fallback) { try { return JSON.parse(await fsp.readFile(file, "utf8")); } catch { return fallback; } }
async function writeJson(file, value) {
  await fsp.mkdir(path.dirname(file), { recursive: true });
  const tmp = file + ".tmp";
  await fsp.writeFile(tmp, JSON.stringify(value, null, 1));
  await fsp.rename(tmp, file);
}
const settingsFile = () => path.join(DATA(), "settings.json");
ipcMain.handle("settings:get", () => readJson(settingsFile(), {}));
ipcMain.handle("settings:set", async (e, patch) => {
  const cur = await readJson(settingsFile(), {});
  const next = { ...cur, ...patch };
  await writeJson(settingsFile(), next);
  return next;
});
ipcMain.handle("app:version", () => app.getVersion());
// Yangilanish: o'rnatilgan dasturda electron-updater ("turon-gold-update" relizlari) orqali ishlaydi
ipcMain.handle("app:update", async () => {
  if (!app.isPackaged) return "Sizda ishlab chiqish versiyasi " + app.getVersion() + ". Avtomatik yangilanish o'rnatilgan dasturda ishlaydi.";
  try {
    const { autoUpdater } = require("electron-updater");
    const r = await autoUpdater.checkForUpdates();
    const v = r?.updateInfo?.version;
    return v && v !== app.getVersion() ? "Yangi versiya " + v + " yuklanmoqda…" : "Sizda eng yangi versiya: " + app.getVersion();
  } catch { return "Yangilanishni tekshirib bo'lmadi. Internetni tekshiring."; }
});
ipcMain.handle("shell:open", (e, url) => { if (/^https?:\/\//.test(url)) shell.openExternal(url); });
ipcMain.handle("shell:show", (e, file) => { if (file && fs.existsSync(file)) shell.showItemInFolder(file); });

/* ---------------- API kalitlar (shifrlangan) ---------------- */
const keysFile = () => path.join(DATA(), "keys.json");
const enc = s => safeStorage.isEncryptionAvailable() ? "e:" + safeStorage.encryptString(s).toString("base64") : "p:" + Buffer.from(s).toString("base64");
const dec = s => s.startsWith("e:") ? safeStorage.decryptString(Buffer.from(s.slice(2), "base64")) : Buffer.from(s.slice(2), "base64").toString();
async function allKeys() { return readJson(keysFile(), []); }
const mask = k => k.length > 10 ? k.slice(0, 4) + "…" + k.slice(-4) : "••••";
const publicKey = k => ({ id: k.id, provider: k.provider, label: k.label, status: k.status || "unknown", checked: k.checked || 0 });
ipcMain.handle("keys:list", async () => (await allKeys()).map(publicKey));
ipcMain.handle("keys:add", async (e, provider, key) => {
  key = String(key || "").trim();
  if (key.length < 20) throw new Error("Kalit juda qisqa.");
  const list = await allKeys();
  if (list.some(k => k.provider === provider && dec(k.secret) === key)) throw new Error("Bu kalit allaqachon qo'shilgan.");
  const item = { id: crypto.randomUUID(), provider, label: mask(key), secret: enc(key), status: "unknown" };
  list.push(item); await writeJson(keysFile(), list);
  return publicKey(item);
});
ipcMain.handle("keys:remove", async (e, id) => { await writeJson(keysFile(), (await allKeys()).filter(k => k.id !== id)); return true; });
// Har bir xizmat uchun kalitni tekshirish so'rovi
const PROVIDERS = {
  gemini: { name: "Gemini", test: k => ["https://generativelanguage.googleapis.com/v1beta/models?pageSize=1", { headers: { "x-goog-api-key": k } }] },
  openai: { name: "OpenAI", test: k => ["https://api.openai.com/v1/models", { headers: { Authorization: "Bearer " + k } }] },
  anthropic: { name: "Claude", test: k => ["https://api.anthropic.com/v1/models?limit=1", { headers: { "x-api-key": k, "anthropic-version": "2023-06-01" } }] },
  elevenlabs: { name: "ElevenLabs", test: k => ["https://api.elevenlabs.io/v1/user", { headers: { "xi-api-key": k } }] },
  pixabay: { name: "Pixabay", test: k => ["https://pixabay.com/api/?per_page=3&q=car&key=" + encodeURIComponent(k), {}] },
  pexels: { name: "Pexels", test: k => ["https://api.pexels.com/v1/search?per_page=1&query=car", { headers: { Authorization: k } }] }
};
ipcMain.handle("keys:test", async (e, id) => {
  const list = await allKeys(), k = list.find(x => x.id === id);
  if (!k) throw new Error("Kalit topilmadi.");
  const pv = PROVIDERS[k.provider]; if (!pv) throw new Error("Noma'lum xizmat.");
  const [url, opts] = pv.test(dec(k.secret));
  const r = await net.fetch(url, opts).catch(() => null);
  k.status = await keyVerdict(r); k.checked = Date.now();
  await writeJson(keysFile(), list);
  return publicKey(k);
});
// Tekshiruv natijasi. Kalit to'g'ri, lekin tekshiruv so'roviga ruxsati cheklangan bo'lsa (ElevenLabs kalitlari odatda shunday:
// "missing_permissions") yoki limit/server xatosi bo'lsa — kalit yaroqli hisoblanadi. Faqat haqiqatan noto'g'ri kalit — "bad".
async function keyVerdict(r) {
  if (!r) return "offline";
  if (r.ok) return "ok";
  const body = await r.text().catch(() => "");
  if (/missing_permissions/i.test(body)) return "ok";
  if (r.status === 429 || r.status >= 500) return "ok";
  return "bad";
}
async function keysOf(provider) {
  const all = (await allKeys()).filter(k => k.provider === provider), good = all.filter(k => k.status !== "bad");
  const keys = good.length ? good : all;   // hammasi "yaroqsiz" deb belgilangan bo'lsa ham sinab ko'ramiz — xizmatning aniq xato matni chiqadi
  if (!keys.length) throw new Error(`${PROVIDERS[provider]?.name || provider} kaliti kiritilmagan. Sozlamalar → API kalitlar bo'limida qo'shing.`);
  return keys.map(k => dec(k.secret));
}
// Kalitlarni navbat bilan sinab so'rov yuborish (biri tugasa keyingisi)
async function withKeys(provider, call, opts = {}) {
  let last = "";
  for (const key of await keysOf(provider)) {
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

/* ---------------- AI: matn ---------------- */
// Google eski modellarni yopib boradi (masalan, gemini-2.5-flash 404 qaytaradi) yoki model vaqtincha band bo'ladi (503).
// Shunda keyingi zaxira modelga o'tamiz, band bo'lsa bir oz kutib qayta urinamiz.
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
const aiWait = secs => { try { BrowserWindow.getAllWindows().forEach(w => { try { w.webContents.send("ai:wait", { secs }); } catch {} }); } catch {} };
async function gemini(model, body) {
  const kind = geminiKind(model), all = [model, ...GEMINI_FALLBACK[kind].filter(x => x !== model)];
  // Kunlik limiti tugagan modellar shu kun davomida o'tkazib yuboriladi (har safar behuda urinmaslik uchun)
  const chain = all.filter(m => !(GEMINI_SPENT.get(m) > Date.now())); if (!chain.length) chain.push(...all);
  let lastErr = null;
  for (const m of chain) {
    for (let attempt = 0, waits = 0; attempt < 2; attempt++) {
      try {
        const r = await withKeys("gemini", key => net.fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent`, {
          method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: JSON.stringify(typeof body === "function" ? body(m) : body),
          signal: AbortSignal.timeout(GEMINI_TIMEOUT[kind])
        }), { timeoutMsg: `Gemini ${Math.round(GEMINI_TIMEOUT[kind] / 1000)} soniya ichida javob bermadi.` });
        return r.json();
      } catch (e) {
        lastErr = e; const s = String(e.message || e);
        if (/\((404|400)\)/.test(s) && /not found|no longer available|not supported|is not found|unsupported/i.test(s)) break;   // model yopiq → keyingisi
        // Bepul tarif: daqiqasiga so'rov limiti (ovozda — 3 ta). Google aytgan vaqtcha kutib, o'sha modelning o'zida davom etamiz
        // (boshqa ovoz modeliga o'tsa — ovoz tembri o'zgarib qoladi).
        const wait = /\(429\)/.test(s) && /per minute|PerMinute/i.test(s) ? +(/retry in ([\d.]+)\s*s/i.exec(s)?.[1] || 0) : 0;
        if (wait > 0 && wait <= 65 && waits < 4) { waits++; attempt--; aiWait(Math.ceil(wait + 1)); await new Promise(ok => setTimeout(ok, (wait + 1) * 1000)); aiWait(0); continue; }
        if (/\(429\)/.test(s) && /per day|PerDay/i.test(s)) { GEMINI_SPENT.set(m, Date.now() + 3600e3); break; }   // kunlik limit tugadi → keyingi model
        if (/\((503|500|429)\)|javob bermadi/.test(s)) { if (attempt === 0) { await new Promise(ok => setTimeout(ok, 2000)); continue; } break; } // band → kutib, keyin keyingisi
        throw e;
      }
    }
  }
  throw lastErr || new Error("Gemini javob bermadi.");
}
ipcMain.handle("ai:generate", async (e, model, body) => gemini(model, body));
// Umumiy matn so'rovi: provider = gemini | openai | anthropic. JSON kerak bo'lsa json=true.
ipcMain.handle("ai:text", async (e, { provider, model, prompt, json, schema, temperature = 0.9 }) => {
  if (provider === "openai") {
    const r = await withKeys("openai", key => net.fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
      body: JSON.stringify({ model, temperature, messages: [{ role: "user", content: prompt }], ...(json ? { response_format: { type: "json_object" } } : {}) })
    }));
    return (await r.json()).choices?.[0]?.message?.content || "";
  }
  if (provider === "anthropic") {
    const r = await withKeys("anthropic", key => net.fetch("https://api.anthropic.com/v1/messages", {
      method: "POST", headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model, max_tokens: 8000, temperature, messages: [{ role: "user", content: prompt + (json ? "\n\nFaqat JSON qaytar, boshqa matn yozma." : "") }] })
    }));
    return (await r.json()).content?.filter(c => c.type === "text").map(c => c.text).join("") || "";
  }
  const res = await gemini(model, { contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { temperature, ...(json ? { responseMimeType: "application/json", ...(schema ? { responseSchema: schema } : {}) } : {}) } });
  return res?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("") || "";
});
// Rasm ichidagi logoni topish (Gemini ko'rish qobiliyati): {cx, cy, size} 0..1
ipcMain.handle("ai:findLogo", async (e, { model, url }) => {
  const file = fromDataUrl(url); if (!file) throw new Error("Rasm topilmadi.");
  const buf = await fsp.readFile(file), ext = path.extname(file).slice(1).toLowerCase();
  const mime = ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
  const res = await gemini(model, {
    contents: [{ parts: [{ inlineData: { mimeType: mime, data: buf.toString("base64") } },
      { text: 'Find the main brand logo or emblem (car badge, company logo) in this image. Return JSON {"found":true,"box_2d":[ymin,xmin,ymax,xmax]} with coordinates normalized to 0-1000, or {"found":false}.' }] }],
    generationConfig: { responseMimeType: "application/json", temperature: 0 }
  });
  const text = res?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("") || "";
  let j = {}; try { j = JSON.parse(text.match(/\{[\s\S]*\}/)?.[0] || "{}"); } catch {}
  if (!j.found || !Array.isArray(j.box_2d)) return null;
  const [y0, x0, y1, x1] = j.box_2d.map(Number);
  return { cx: (x0 + x1) / 2000, cy: (y0 + y1) / 2000, size: Math.max(.04, Math.max(x1 - x0, y1 - y0) / 1000 * 1.25) };
});

// Qahramon rasmini inglizcha tasvirlash (har kadrda bir xil chiqishi uchun "pasport")
ipcMain.handle("ai:describe", async (e, { model, url, style }) => {
  const file = fromDataUrl(url); if (!file) throw new Error("Rasm topilmadi.");
  const buf = await fsp.readFile(file), ext = path.extname(file).slice(1).toLowerCase();
  const mime = ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
  const res = await gemini(model, { contents: [{ parts: [{ inlineData: { mimeType: mime, data: buf.toString("base64") } },
    { text: "Describe the main character in this picture as a reusable CHARACTER PASSPORT for an image generator, in English, one paragraph, 35-60 words: body type/proportions, face, hair, skin tone, clothing with colors, accessories, art style details. No background, no story, no names." + (style ? " The video visual style is: " + style : "") }] }],
    generationConfig: { temperature: .3 } });
  const text = (res?.candidates?.[0]?.content?.parts || []).map(p => p.text || "").join("").trim();
  if (!text) throw new Error("Rasmni tasvirlab bo'lmadi. Boshqa rasm tanlab ko'ring.");
  return text.replace(/^["']|["']$/g, "");
});

/* ---------------- audio kesish: FlowCraft (Vosk + Align) ---------------- */
const speech = require("./speech");
// FlowCraft nutq moduli (Vosk) bo'lmasa — Gemini audioni tinglab har qator qayerdan boshlanishini topadi (telefondagi usul)
const gTextModel = async () => (await readJson(settingsFile(), {}))?.models?.text || GEMINI_FALLBACK.text[0];
async function geminiAlign(file, lines) {
  const { mp3, total } = await speech.forGemini(FFMPEG, file);
  const res = await gemini(await gTextModel(), { contents: [{ parts: [{ inlineData: { mimeType: "audio/mp3", data: mp3.toString("base64") } },
    { text: `This narration audio (${total.toFixed(1)} s) reads the following ${lines.length} numbered script lines in order. For each line give the time in seconds when it starts being spoken. Return JSON {"starts":[number, ...]} with exactly ${lines.length} increasing numbers, the first one close to the start of speech.\n\n` + lines.map((l, i) => `${i + 1}. ${String(l).replace(/\s+/g, " ").trim()}`).join("\n") }] }],
    generationConfig: { responseMimeType: "application/json", temperature: 0 } });
  const txt = (res?.candidates?.[0]?.content?.parts || []).map(p => p.text || "").join("");
  let starts = (JSON.parse(txt.match(/\{[\s\S]*\}/)?.[0] || "{}").starts || []).map(Number).filter(x => isFinite(x));
  if (starts.length !== lines.length) return { unavailable: "Gemini qatorlar vaqtini topa olmadi" };
  starts = starts.map(s => Math.max(0, Math.min(total - .2, s)));
  for (let i = 1; i < starts.length; i++) if (starts[i] <= starts[i - 1]) starts[i] = Math.min(total - .1, starts[i - 1] + .2);
  starts[0] = Math.min(starts[0], .3);
  return { starts, sure: starts.map(() => .7), total };
}
async function geminiWords(file) {
  const { mp3, total } = await speech.forGemini(FFMPEG, file);
  const res = await gemini(await gTextModel(), { contents: [{ parts: [{ inlineData: { mimeType: "audio/mp3", data: mp3.toString("base64") } },
    { text: `Transcribe this narration (${total.toFixed(1)} s) word by word in its original language with timestamps. Return JSON {"words":[{"w":"word","s":start_seconds,"e":end_seconds}, ...]}.` }] }],
    generationConfig: { responseMimeType: "application/json", temperature: 0 } });
  const txt = (res?.candidates?.[0]?.content?.parts || []).map(p => p.text || "").join("");
  const words = (JSON.parse(txt.match(/\{[\s\S]*\}/)?.[0] || "{}").words || []).filter(x => x && x.w).map(x => ({ w: String(x.w), s: +x.s || 0, e: +x.e || +x.s || 0 }));
  return words.length ? { words, total } : { unavailable: "Audioda nutq topilmadi" };
}
ipcMain.handle("speech:align", async (e, { url, lines, lang }) => {
  const file = fromDataUrl(url); if (!file) throw new Error("Audio topilmadi.");
  const r = await speech.align(app, FFMPEG, file, lines, lang);
  if (!r?.unavailable) return r;
  try { return await geminiAlign(file, lines); } catch (er) { return { unavailable: r.unavailable + "; Gemini: " + (er.message || er) }; }
});
ipcMain.handle("speech:words", async (e, { url, lang }) => {
  const file = fromDataUrl(url); if (!file) throw new Error("Audio topilmadi.");
  const r = await speech.words(app, FFMPEG, file, lang);
  if (!r?.unavailable) return r;
  try { return await geminiWords(file); } catch (er) { return { unavailable: r.unavailable + "; Gemini: " + (er.message || er) }; }
});
// Gemini ovozni tinglab, aniq matn (tinish belgilari bilan) yozadi — kalit bo'lmasa xato qaytadi
ipcMain.handle("speech:geminiText", async (e, { url, lang, model }) => {
  const file = fromDataUrl(url); if (!file) throw new Error("Audio topilmadi.");
  const buf = await speech.smallMp3(FFMPEG, file);
  const res = await gemini(model, { contents: [{ parts: [{ inlineData: { mimeType: "audio/mp3", data: buf.toString("base64") } },
    { text: "Transcribe this narration word for word in its original language (" + (lang || "auto") + "), with correct punctuation and capital letters. Do not translate, do not summarize, do not add anything. Return only the plain transcript text." }] }],
    generationConfig: { temperature: 0 } });
  const text = (res?.candidates?.[0]?.content?.parts || []).map(p => p.text || "").join("").trim();
  if (!text) throw new Error("Gemini matnni eshitmadi.");
  return text;
});
ipcMain.handle("speech:getModel", async (e, lang) => speech.getModel(app, lang, p => { try { e.sender.send("speech:progress", p); } catch {} }));

/* ---------------- AI video: rasmni jonlantirish (Google Veo, rasm → qisqa video) ---------------- */
ipcMain.handle("ai:video", async (e, { model, prompt, imageUrl, ratio, projectId, name }) => {
  const file = imageUrl ? fromDataUrl(imageUrl) : null;
  const inst = { prompt: String(prompt || "").slice(0, 1800) };
  if (file) { const ext = path.extname(file).slice(1).toLowerCase(); inst.image = { bytesBase64Encoded: (await fsp.readFile(file)).toString("base64"), mimeType: ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg" }; }
  const body = JSON.stringify({ instances: [inst], parameters: { aspectRatio: ratio === "9:16" ? "9:16" : "16:9" } });
  let key = null;
  const r = await withKeys("gemini", k => { key = k; return net.fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:predictLongRunning`, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": k }, body }); });
  let op = await r.json();
  const t0 = Date.now();
  while (!op.done) {
    if (Date.now() - t0 > 6 * 60 * 1000) throw new Error("Video juda uzoq tayyorlanmoqda. Keyinroq qayta urinib ko'ring.");
    await new Promise(ok => setTimeout(ok, 8000));
    const pr = await net.fetch(`https://generativelanguage.googleapis.com/v1beta/${op.name}`, { headers: { "x-goog-api-key": key } });
    op = await pr.json();
    if (op.error) throw new Error("Veo xatosi: " + (op.error.message || "noma'lum"));
  }
  if (op.error) throw new Error("Veo xatosi: " + (op.error.message || "noma'lum"));
  const res = op.response || {}, sample = res.generateVideoResponse?.generatedSamples?.[0] || res.generatedVideos?.[0] || res.videos?.[0];
  const uri = sample?.video?.uri || sample?.uri;
  const b64 = sample?.video?.bytesBase64Encoded || sample?.bytesBase64Encoded;
  let buf;
  if (b64) buf = Buffer.from(b64, "base64");
  else if (uri) { const dl = await net.fetch(uri, { headers: { "x-goog-api-key": key } }); if (!dl.ok) throw new Error("Video yuklab olinmadi (" + dl.status + ")"); buf = Buffer.from(await dl.arrayBuffer()); }
  else throw new Error("Veo video qaytarmadi (mazmun cheklovi bo'lishi mumkin). Promptni o'zgartirib ko'ring.");
  const out = await mediaPath(projectId, safeName(name || "video") + ".mp4");
  await fsp.writeFile(out, buf);
  return { url: dataUrl(out) };
});

/* ---------------- AI: rasm yaratish ---------------- */
ipcMain.handle("ai:image", async (e, { provider, model, prompt, ratio, projectId, name }) => {
  let data, ext = "png";
  if (provider === "openai") {
    const size = ratio === "9:16" ? "1024x1536" : "1536x1024";
    const r = await withKeys("openai", key => net.fetch("https://api.openai.com/v1/images/generations", {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + key }, body: JSON.stringify({ model, prompt, size, n: 1 })
    }));
    const j = await r.json(); data = j.data?.[0]?.b64_json;
    if (!data && j.data?.[0]?.url) { const im = await net.fetch(j.data[0].url); data = Buffer.from(await im.arrayBuffer()).toString("base64"); }
  } else {
    const res = await gemini(model, {
      contents: [{ parts: [{ text: prompt + (ratio === "9:16" ? "\nVertical 9:16 composition." : "\nWide 16:9 composition.") }] }],
      generationConfig: { responseModalities: ["IMAGE", "TEXT"], ...(model.includes("image") ? { imageConfig: { aspectRatio: ratio === "9:16" ? "9:16" : "16:9" } } : {}) }
    });
    const part = res?.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
    data = part?.inlineData?.data; if (part?.inlineData?.mimeType?.includes("jpeg")) ext = "jpg";
  }
  if (!data) throw new Error("Rasm yaratilmadi. Promptni o'zgartirib qayta urinib ko'ring yoki boshqa modelni tanlang.");
  const file = await mediaPath(projectId, safeName(name || "ai-rasm") + "." + ext);
  await fsp.writeFile(file, Buffer.from(data, "base64"));
  return { url: dataUrl(file) };
});

/* ---------------- stok rasmlar (Pixabay, Pexels) ---------------- */
ipcMain.handle("stock:search", async (e, { provider, query, ratio, page = 1 }) => {
  const q = encodeURIComponent(String(query || "").slice(0, 100));
  if (provider === "pexels") {
    const r = await withKeys("pexels", key => net.fetch(`https://api.pexels.com/v1/search?per_page=24&page=${page}&orientation=${ratio === "9:16" ? "portrait" : "landscape"}&query=${q}`, { headers: { Authorization: key } }));
    const j = await r.json();
    return (j.photos || []).map(p => ({ thumb: p.src.medium, full: p.src.large2x || p.src.large, by: p.photographer, source: "Pexels" }));
  }
  const r = await withKeys("pixabay", key => net.fetch(`https://pixabay.com/api/?key=${encodeURIComponent(key)}&q=${q}&image_type=photo&per_page=24&page=${page}&safesearch=true&orientation=${ratio === "9:16" ? "vertical" : "horizontal"}`));
  const j = await r.json();
  return (j.hits || []).map(h => ({ thumb: h.webformatURL, full: h.largeImageURL, by: h.user, source: "Pixabay" }));
});

/* ---------------- havoladan rasm olish (Pinterest va h.k.) ---------------- */
ipcMain.handle("media:fromUrl", async (e, projectId, url) => {
  const d = /^data:image\/(png|jpe?g|webp|gif);base64,([A-Za-z0-9+/=]+)$/i.exec(url || "");
  if (d) {   // qidiruv sahifasidagi ba'zi rasmlar sahifaning o'zida (base64) bo'ladi
    const buf = Buffer.from(d[2], "base64"); if (buf.length > 30 * 1024 * 1024) throw new Error("Rasm juda katta.");
    const dest = await mediaPath(projectId, "rasm." + (/jpe?g/i.test(d[1]) ? "jpg" : d[1].toLowerCase())); await fsp.writeFile(dest, buf); return { url: dataUrl(dest) };
  }
  if (!/^https?:\/\//i.test(url || "")) throw new Error("Havola noto'g'ri.");
  const r = await net.fetch(url, { headers: { "User-Agent": "Mozilla/5.0 TuronGold" } }).catch(() => null);
  if (!r || !r.ok) throw new Error("Rasmni yuklab bo'lmadi.");
  const type = r.headers.get("content-type") || "";
  if (!/^image\//.test(type)) throw new Error("Bu havola rasm emas. Rasmning o'zini nusxalang (Копировать изображение).");
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length > 30 * 1024 * 1024) throw new Error("Rasm juda katta.");
  const ext = type.includes("png") ? "png" : type.includes("webp") ? "webp" : type.includes("gif") ? "gif" : "jpg";
  const dest = await mediaPath(projectId, "rasm." + ext);
  await fsp.writeFile(dest, buf);
  return { url: dataUrl(dest) };
});

/* ---------------- papkadan rasmlar (masalan, kengaytma yuklab olgan rasmlar) ---------------- */
ipcMain.handle("media:folder", async (e, projectId, kind) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  const r = await dialog.showOpenDialog(win, { title: "Rasmlar papkasini tanlang", defaultPath: app.getPath("downloads"), properties: ["openDirectory"] });
  if (r.canceled) return [];
  const dir = r.filePaths[0];
  const files = (await fsp.readdir(dir)).filter(f => (kind === "visual" ? /\.(png|jpe?g|webp|mp4|webm|mov|m4v)$/i : /\.(png|jpe?g|webp)$/i).test(f));
  // "3_v1.jpg", "03.png", "image (3).jpg" — boshidagi raqam bo'yicha tartiblash
  const num = f => { const m = /(\d+)/.exec(f); return m ? +m[1] : 1e9; };
  files.sort((a, b) => num(a) - num(b) || a.localeCompare(b));
  const out = [];
  for (const f of files.slice(0, 200)) {
    const dest = await mediaPath(projectId, safeName(f));
    await fsp.copyFile(path.join(dir, f), dest);
    out.push({ url: dataUrl(dest), name: f, n: num(f) });
  }
  return out;
});

/* ---------------- Dastur ichidagi panel: Google Flow va Pinterest ---------------- */
// Sahifalar interfeys ichidagi <webview> da ochiladi. Foydalanuvchi o'zi rasm yaratadi/tanlaydi;
// yuklab olingan yoki "Savolga qo'yish" bosilgan rasm loyihaga tushadi va tanlangan savolga qo'yiladi.
let webTarget = null;
const WEB_HOSTS = /^https:\/\/([a-z0-9-]+\.)*(labs\.google|flow\.google\.com|google\.com|gstatic\.com|googleusercontent\.com|pinterest\.[a-z.]+|pinimg\.com|bing\.com|bing\.net)(\/|$)/i;
ipcMain.handle("web:target", (e, projectId) => { webTarget = { wc: e.sender, projectId }; return true; });
ipcMain.handle("flow:open", (e, projectId) => { webTarget = { wc: e.sender, projectId }; return true; });
function sendImage(file, name) { if (webTarget && !webTarget.wc.isDestroyed()) webTarget.wc.send("flow:image", { url: dataUrl(file), name }); }
function setupWebPartitions() {
  const ua = session.defaultSession.getUserAgent().replace(/\s*(Electron|turon-gold)\/\S+/gi, "");
  for (const part of ["persist:flow", "persist:web"]) {
    const ses = session.fromPartition(part);
    ses.setUserAgent(ua);
    ses.on("will-download", (ev, item) => {
      const name = item.getFilename();
      if (!webTarget || !/\.(png|jpe?g|webp)$/i.test(name)) return;
      mediaPath(webTarget.projectId, safeName(name)).then(dest => {
        item.setSavePath(dest);
        item.once("done", (_, st) => { if (st === "completed") sendImage(dest, name); });
      }).catch(() => item.cancel());
    });
  }
}
app.on("web-contents-created", (e, contents) => {
  // webview xavfsizligi: faqat ruxsat etilgan saytlar, node yo'q
  contents.on("will-attach-webview", (ev, prefs, params) => {
    delete prefs.preload; prefs.nodeIntegration = false; prefs.contextIsolation = true; prefs.sandbox = true;
    if (!WEB_HOSTS.test(params.src || "") || !/^persist:(flow|web)$/.test(params.partition || "")) ev.preventDefault();
  });
  if (contents.getType() !== "webview") return;
  contents.setWindowOpenHandler(({ url }) => {
    if (/accounts\.google\.com|pinterest\.[a-z.]+\/oauth|facebook\.com\/.*oauth/i.test(url)) // kirish oynasi: alohida kichik oyna, o'sha seans bilan
      return { action: "allow", overrideBrowserWindowOptions: { width: 520, height: 700, autoHideMenuBar: true, parent: BrowserWindow.fromWebContents(contents.hostWebContents) || undefined, webPreferences: { partition: contents.session === session.fromPartition("persist:flow") ? "persist:flow" : "persist:web", contextIsolation: true, sandbox: true } } };
    if (WEB_HOSTS.test(url)) contents.loadURL(url); else shell.openExternal(url);
    return { action: "deny" };
  });
  contents.on("context-menu", (ev, p) => {
    if (p.mediaType !== "image" || !/^(https?:|data:image\/)/.test(p.srcURL || "")) return;
    // Bing rasm qidiruvi: kichik rasm havolasida asl katta rasm manzili bor (mediaurl=…) — avval o'shani olamiz, bo'lmasa kichigini
    let orig = ""; try { const m = new URL(p.linkURL || "", "https://www.bing.com").searchParams.get("mediaurl"); if (/^https?:\/\//i.test(m || "")) orig = m; } catch {}
    const send = { url: orig || p.srcURL, fallback: orig ? p.srcURL : "" };
    Menu.buildFromTemplate([{ label: "Videora Pro: savolga qo'yish", click: () => { if (webTarget && !webTarget.wc.isDestroyed()) webTarget.wc.send("flow:imageUrl", send); } },
      { label: "Rasmni nusxalash", click: () => contents.copyImageAt(p.x, p.y) }]).popup();
  });
});

function wav(pcm, rate, channels = 1) {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVE", 8); h.write("fmt ", 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(channels, 22); h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * channels * 2, 28); h.writeUInt16LE(channels * 2, 32); h.writeUInt16LE(16, 34);
  h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}
// Gemini ovozi: pichirlash bo'lmasin (FlowCraft AudioCheck kabi). Ko'rsatma + ovoz balandligini tekshirish:
// juda past/pichirlagan chiqsa qattiqroq ko'rsatma bilan qayta yaratiladi, oxirida balandlik bir xil darajaga keltiriladi.
const NO_WHISPER = "Read aloud in a clear, full, confident voice at normal speaking volume, like a professional narrator. Never whisper, never murmur, no breathy or hushed voice, no ASMR, even for quiet or mysterious lines";
function pcmLevel(pcm) { let s = 0, n = 0, hi = 0; for (let i = 0; i + 1 < pcm.length; i += 2) { const v = pcm.readInt16LE(i) / 32768; s += v * v; n++; if (Math.abs(v) > .02) hi++; } return { rms: Math.sqrt(s / Math.max(1, n)), voiced: hi / Math.max(1, n) }; }
function normalize(pcm, target = .085) { const { rms } = pcmLevel(pcm); if (!rms) return pcm; const g = Math.min(4, target / rms), out = Buffer.alloc(pcm.length); for (let i = 0; i + 1 < pcm.length; i += 2) out.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(pcm.readInt16LE(i) * g))), i); return out; }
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
// Gemini 3.8 TTS javobi — sarlavhali WAV (audio/wav); eski modellar — sarlavhasiz PCM (audio/L16;rate=…).
// Ikkalasidan ham toza 16-bit mono PCM va chastota olinadi.
function ttsPcm(inline) {
  const buf = Buffer.from(inline.data || "", "base64");
  if (buf.length > 44 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WAVE") {
    let o = 12, rate = 24000, ch = 1, bits = 16;
    while (o + 8 <= buf.length) {
      const id = buf.toString("ascii", o, o + 4), size = buf.readUInt32LE(o + 4);
      if (id === "fmt ") { ch = buf.readUInt16LE(o + 10); rate = buf.readUInt32LE(o + 12); bits = buf.readUInt16LE(o + 22); }
      if (id === "data") {
        let pcm = buf.subarray(o + 8, Math.min(buf.length, o + 8 + size));
        if (bits !== 16) throw new Error("Gemini ovozi kutilmagan formatda (" + bits + "-bit).");
        if (ch > 1) { const n = Math.floor(pcm.length / (2 * ch)), m = Buffer.alloc(n * 2); for (let i = 0; i < n; i++) m.writeInt16LE(pcm.readInt16LE(i * 2 * ch), i * 2); pcm = m; }
        return { pcm: Buffer.from(pcm), rate };
      }
      o += 8 + size + (size & 1);
    }
  }
  return { pcm: buf, rate: Number(/rate=(\d+)/.exec(inline.mimeType || "")?.[1] || 24000) };
}
// Matnga nisbatan haddan uzun ovoz — model ortiqcha narsa o'qigan (masalan, ko'rsatmani)
const ttsTooLong = (text, sec) => sec > String(text).length / 5 + 4;
ipcMain.handle("ai:tts", async (e, { model, text, lines, voice, style, projectId, name }) => {
  let best = null, lastErr = null;
  const said = Array.isArray(lines) && lines.length > 1 ? ttsLinesText(lines) : text, plainText = typeof said === "function" ? lines.join("\n\n") : text, pauses = typeof said === "function" ? (lines.length - 1) * 2.5 : 0;
  for (let attempt = 0; attempt < 3; attempt++) {
    // 0: ohang bilan; 1: pichirlasa — qattiqroq ohang; uzun/xato chiqsa — faqat toza matn
    const plain = attempt > 0 && (!best || best.long), st = [style, NO_WHISPER, attempt ? "speak LOUDER and fully voiced, absolutely no whisper" : ""].filter(Boolean).join(". ");
    let res;
    try { res = await gemini(model, ttsBody(said, voice, st, plain)); }
    catch (er) { lastErr = er; if (!plain && /speech_metadata|Unknown name|Invalid JSON payload/i.test(er.message || "")) continue; throw er; }
    const part = res?.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
    if (!part) { if (best) break; continue; }
    const { pcm, rate } = ttsPcm(part.inlineData), lv = pcmLevel(pcm);
    const sec = pcm.length / 2 / rate, long = ttsTooLong(plainText, sec - pauses);
    if (pauses) lv.rms /= Math.sqrt(Math.max(.3, 1 - pauses * .6 / Math.max(1, sec)));   // qatorlar orasidagi jimlik ovoz balandligini past ko'rsatmasin
    const score = (long ? 0 : 10) + lv.rms;
    if (!best || score > best.score) best = { pcm, rate, lv, long, score };
    if (!long && lv.rms >= .045) break;   // to'g'ri uzunlik va oddiy ovoz
  }
  if (!best) throw lastErr || new Error("Gemini ovoz qaytarmadi. Matnni qisqartirib qayta urinib ko'ring.");
  if (best.long) throw new Error("Gemini matndan ortiqcha narsa o'qidi. «Qayta yaratish» tugmasini bosing yoki boshqa ovoz tanlang.");
  // Guruh ovozida jimlik ko'p: balandlik faqat gap qismiga qarab tenglashtiriladi (alohida qator ovozlari bilan bir xil bo'lishi uchun)
  const pcm = normalize(best.pcm, pauses ? .085 * Math.sqrt(Math.max(.3, 1 - pauses * .6 / Math.max(1, best.pcm.length / 2 / best.rate))) : .085), rate = best.rate;
  const file = await mediaPath(projectId, safeName(name || "ovoz") + ".wav");
  await fsp.writeFile(file, wav(pcm, rate));
  return { url: dataUrl(file), duration: pcm.length / 2 / rate, whisper: best.lv.rms < .045 };
});

// ElevenLabs diktor ovozi (o'zbek tilini ham o'qiydi): avval eleven_v4 (90+ til), bo'lmasa eleven_v3 (70+ til, o'zbekcha bor)
const EL_MODELS = ["eleven_v4", "eleven_v3"];
const EL_LANG = { uz: "uz", "uz-Cyrl": "uz", kaa: "uz", ru: "ru", en: "en", kk: "kk", ky: "ky", tg: "tg", tk: "tk", de: "de", fr: "fr", pt: "pt", es: "es", tr: "tr", az: "az" };
ipcMain.handle("ai:elevenVoices", async () => {
  const r = await withKeys("elevenlabs", key => net.fetch("https://api.elevenlabs.io/v1/voices", { headers: { "xi-api-key": key } }));
  const j = await r.json();
  return (j.voices || []).map(v => ({ id: v.voice_id, name: v.name, info: [v.labels?.gender, v.labels?.age, v.labels?.accent, v.category].filter(Boolean).join(" · "), preview: v.preview_url || "" }));
});
ipcMain.handle("ai:elevenTts", async (e, { voiceId, text, lang, model, projectId, name }) => {
  if (!voiceId) throw new Error("ElevenLabs ovozini tanlang.");
  const models = [...new Set([model, ...EL_MODELS].filter(Boolean))], lc = EL_LANG[lang];
  let last;
  for (const m of models) for (const withLang of lc ? [true, false] : [false]) {
    try {
      const r = await withKeys("elevenlabs", key => net.fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`, {
        method: "POST", headers: { "xi-api-key": key, "Content-Type": "application/json", Accept: "audio/mpeg" },
        body: JSON.stringify({ text, model_id: m, ...(withLang ? { language_code: lc } : {}) }) }));
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length < 200) throw new Error("ElevenLabs bo'sh audio qaytardi.");
      const file = await mediaPath(projectId, safeName(name || "ovoz") + ".mp3");
      await fsp.writeFile(file, buf);
      return { url: dataUrl(file), model: m };
    } catch (er) { last = er; if (!/\((400|404|422)\)/.test(er.message || "")) throw er; }   // model/til mos kelmasa — keyingisini sinaymiz
  }
  throw last;
});

// Bepul AI rasm (ro'yxatsiz): Pollinations, Flux. Limitga tushsa {retry: soniya} qaytaradi.
ipcMain.handle("ai:freeImage", async (e, { prompt, ratio, projectId, name }) => {
  const [w, h] = ratio === "9:16" ? [768, 1344] : [1344, 768];
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(String(prompt || "").slice(0, 1500))}?width=${w}&height=${h}&model=flux&nologo=true&seed=${Math.floor(Math.random() * 1e9)}`;
  let r; try { r = await net.fetch(url); } catch { throw new Error("Internetga ulanib bo'lmadi. Aloqani tekshiring."); }
  const type = r.headers.get("content-type") || "";
  if (!r.ok || !/^image\//.test(type)) {
    const t = await r.text().catch(() => "");
    if (r.status === 402 || r.status === 429 || /limit/i.test(t)) return { retry: +(/retry after (\d+)/i.exec(t)?.[1] || 45) };
    throw new Error(`Bepul rasm xizmati javob bermadi (${r.status}).`);
  }
  const buf = Buffer.from(await r.arrayBuffer());
  const file = await mediaPath(projectId, safeName(name || "rasm") + (type.includes("png") ? ".png" : ".jpg"));
  await fsp.writeFile(file, buf);
  return { url: dataUrl(file) };
});

/* ---------------- loyihalar ---------------- */
const safeId = id => /^[a-z0-9-]{8,64}$/i.test(id || "") ? id : null;
const safeName = n => String(n).replace(/[^\w.\-]+/g, "_").slice(0, 60);
async function mediaPath(projectId, name) {
  const id = safeId(projectId); if (!id) throw new Error("Loyiha topilmadi.");
  const dir = path.join(PROJECTS(), id, "media"); await fsp.mkdir(dir, { recursive: true });
  const ext = path.extname(name), base = path.basename(name, ext);
  return path.join(dir, `${base}-${Date.now().toString(36)}${crypto.randomBytes(2).toString("hex")}${ext}`);
}

/* ---------------- Google Flow (FlowCraft avtomatlashtirish) ---------------- */
flowEngine.setSaveImageFn(async (projectId, name, buf) => {
  const file = await mediaPath(projectId, safeName(name));
  await fsp.writeFile(file, buf);
  return { url: dataUrl(file), file };
});
flowEngine.onStateChange(st => {
  BrowserWindow.getAllWindows().forEach(w => {
    if (!w.isDestroyed()) w.webContents.send("flow:state", st);
  });
});
flowEngine.onFrameDone(async data => {
  const { projectId, index, url } = data;
  try {
    const projPath = path.join(PROJECTS(), projectId, "project.json");
    const project = await readJson(projPath, null);
    if (project) {
      let flat = [];
      if (project.scenes && project.scenes.length) {
        for (const s of project.scenes) {
          if (s.lines && s.lines.length) {
            for (const l of s.lines) flat.push(l);
          } else {
            flat.push(s);
          }
        }
      } else if (project.questions && project.questions.length) {
        flat = project.questions;
      } else if (project.items && project.items.length) {
        flat = project.items;
      } else if (project.lines && project.lines.length) {
        flat = project.lines;
      }

      if (flat[index]) {
        flat[index].image = url;
      }
      project.updated = Date.now();
      await writeJson(projPath, project);
    }
  } catch {}

  BrowserWindow.getAllWindows().forEach(w => {
    if (!w.isDestroyed()) w.webContents.send("flow:frameDone", data);
  });
});

ipcMain.handle("flow:status", async () => {
  const [page, st] = await Promise.all([
    flowEngine.getPageStatus().catch(e => ({ error: e.message })),
    Promise.resolve(flowEngine.getState())
  ]);
  const browser = flowCdp.getBrowser();
  return { page, state: st, browser };
});
// Ish fonda davom etadi: dialog darhol «Yaratilmoqda…» holatiga o'tadi, jarayon va xatolar flow:status orqali ko'rinadi.
ipcMain.handle("flow:start", async (e, opts) => { if (!flowEngine.getState().running) flowEngine.start(opts).catch(() => {}); return flowEngine.getState(); });
ipcMain.handle("flow:stop", async () => flowEngine.stop());
ipcMain.handle("flow:retry", async (e, opts) => { if (!flowEngine.getState().running) flowEngine.retryFailed(opts.frames, opts.aspectInfo, opts.modelCode).catch(() => {}); return flowEngine.getState(); });
ipcMain.handle("flow:signIn", async () => flowCdp.openSignIn());
ipcMain.handle("flow:signInDone", async () => {
  await flowCdp.closeSignIn();
  await flowCdp.disconnect();
  await flowCdp.connect();
  const page = await flowEngine.getPageStatus();
  return { ok: true, page };
});
ipcMain.handle("flow:front", async () => flowCdp.bringToFront());
ipcMain.handle("flow:openWindow", async () => {
  await flowCdp.connect();
  await flowCdp.bringToFront();
  const page = await flowEngine.getPageStatus();
  return { ok: true, page };
});
ipcMain.handle("flow:openExtension", async (e, opts) => {
  return flowExt.openExtensionBrowser({
    ...opts,
    onFrameDone: async (projectId, frameIdx, buf, fileName) => {
      const file = await mediaPath(projectId, safeName(fileName));
      await fsp.writeFile(file, buf);
      const url = dataUrl(file);

      // Loyihani yangilash
      try {
        const projPath = path.join(PROJECTS(), projectId, "project.json");
        const project = await readJson(projPath, null);
        if (project) {
          if (project.scenes && project.scenes[frameIdx]) {
            project.scenes[frameIdx].image = url;
            if (project.scenes[frameIdx].lines && project.scenes[frameIdx].lines[0]) {
              project.scenes[frameIdx].lines[0].image = url;
            }
          } else if (project.questions && project.questions[frameIdx]) {
            project.questions[frameIdx].image = url;
          } else if (project.items && project.items[frameIdx]) {
            project.items[frameIdx].image = url;
          }
          project.updated = Date.now();
          await writeJson(projPath, project);
        }
      } catch {}

      // Oynalarga xabar yuborish
      BrowserWindow.getAllWindows().forEach(w => {
        if (!w.isDestroyed()) {
          w.webContents.send("flow:frameDone", { projectId, index: frameIdx, url, file });
        }
      });
    }
  });
});
ipcMain.handle("flow:stopExtensionWatcher", () => {
  flowExt.stopFolderWatcher();
  return { ok: true };
});
ipcMain.handle("flow:copyPrompts", (e, frames) => {
  return flowExt.copyFormattedPrompts(frames);
});
ipcMain.handle("flow:getLatestBatch", async () => {
  return flowExt.getLatestBatchInfo();
});
ipcMain.handle("flow:importLatestBatch", async (e, projectId) => {
  return flowExt.importLatestBatch(projectId, async (projId, frameIdx, buf, fileName) => {
    const file = await mediaPath(projId, safeName(fileName));
    await fsp.writeFile(file, buf);
    const url = dataUrl(file);

    try {
      const projPath = path.join(PROJECTS(), projId, "project.json");
      const project = await readJson(projPath, null);
      if (project) {
        if (project.scenes && project.scenes[frameIdx]) {
          project.scenes[frameIdx].image = url;
          if (project.scenes[frameIdx].lines && project.scenes[frameIdx].lines[0]) {
            project.scenes[frameIdx].lines[0].image = url;
          }
        } else if (project.questions && project.questions[frameIdx]) {
          project.questions[frameIdx].image = url;
        } else if (project.items && project.items[frameIdx]) {
          project.items[frameIdx].image = url;
        }
        project.updated = Date.now();
        await writeJson(projPath, project);
      }
    } catch {}

    BrowserWindow.getAllWindows().forEach(w => {
      if (!w.isDestroyed()) {
        w.webContents.send("flow:frameDone", { projectId: projId, index: frameIdx, url, file });
      }
    });
  });
});
ipcMain.handle("projects:list", async () => {
  await fsp.mkdir(PROJECTS(), { recursive: true });
  const out = [];
  for (const d of await fsp.readdir(PROJECTS(), { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    const p = await readJson(path.join(PROJECTS(), d.name, "project.json"), null);
    if (p) out.push({ id: p.id, name: p.name, template: p.template, topic: p.topic, cover: (p.questions || []).find(q => q.image)?.image || (p.scenes || []).flatMap(s => s.lines || []).find(l => l.image)?.image || (p.items || []).find(x => x.image)?.image || null, updated: p.updated, step: p.step });
  }
  return out.sort((a, b) => (b.updated || 0) - (a.updated || 0));
});
ipcMain.handle("projects:load", async (e, id) => {
  id = safeId(id); if (!id) throw new Error("Loyiha topilmadi.");
  const p = await readJson(path.join(PROJECTS(), id, "project.json"), null);
  if (!p) throw new Error("Loyiha fayli ochilmadi.");
  return p;
});
ipcMain.handle("projects:save", async (e, project) => {
  const id = safeId(project?.id); if (!id) throw new Error("Loyiha ID noto'g'ri.");
  project.updated = Date.now();
  await writeJson(path.join(PROJECTS(), id, "project.json"), project);
  return project.updated;
});
ipcMain.handle("projects:delete", async (e, id) => {
  id = safeId(id); if (!id) return false;
  await fsp.rm(path.join(PROJECTS(), id), { recursive: true, force: true });
  return true;
});

/* ---------------- media ---------------- */
const KINDS = {
  image: { name: "Rasmlar", extensions: ["png", "jpg", "jpeg", "webp", "gif"] },
  audio: { name: "Audio", extensions: ["mp3", "wav", "m4a", "ogg", "aac", "flac"] },
  visual: { name: "Rasm va video", extensions: ["png", "jpg", "jpeg", "webp", "mp4", "webm", "mov", "m4v"] }
};
ipcMain.handle("media:import", async (e, projectId, kind, multiple) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  const r = await dialog.showOpenDialog(win, { title: "Fayl tanlash", filters: [KINDS[kind] || KINDS.image], properties: multiple ? ["openFile", "multiSelections"] : ["openFile"] });
  if (r.canceled) return [];
  const out = [];
  for (const f of r.filePaths) {
    const st = await fsp.stat(f);
    if (st.size > 200 * 1024 * 1024) throw new Error(path.basename(f) + ": fayl 200 MB dan katta.");
    const dest = await mediaPath(projectId, safeName(path.basename(f)));
    await fsp.copyFile(f, dest);
    const m = /(\d+)/.exec(path.basename(f));
    out.push({ url: dataUrl(dest), name: path.basename(f), n: m ? +m[1] : 0 });
  }
  return out;
});
ipcMain.handle("media:save", async (e, projectId, name, buffer) => {
  const dest = await mediaPath(projectId, safeName(name));
  await fsp.writeFile(dest, Buffer.from(buffer));
  return { url: dataUrl(dest), name };
});

/* ---------------- eksport (MP4) ---------------- */
// Renderer videoni WebCodecs bilan H.264 qilib kodlaydi, audioni WAV qilib beradi; ffmpeg ularni MP4 ga birlashtiradi.
ipcMain.handle("export:pick", async (e, suggested) => {
  if (process.env.TURON_TEST_EXPORT) { picked.add(process.env.TURON_TEST_EXPORT); return process.env.TURON_TEST_EXPORT; } // faqat avtomatik sinov uchun
  const win = BrowserWindow.fromWebContents(e.sender);
  const r = await dialog.showSaveDialog(win, {
    title: "Videoni saqlash", defaultPath: path.join(app.getPath("videos"), safeName(suggested || "turon-video") + ".mp4"),
    filters: [{ name: "MP4 video", extensions: ["mp4"] }]
  });
  if (r.canceled) return null;
  picked.add(r.filePath);
  return r.filePath;
});
const picked = new Set(); // faqat foydalanuvchi "Saqlash" oynasida tanlagan joyga yoziladi
ipcMain.handle("export:mux", async (e, { target, video, audio }) => {
  if (!target || !picked.has(target) || !/\.mp4$/i.test(target)) throw new Error("Saqlash joyi noto'g'ri.");
  const tmp = await fsp.mkdtemp(path.join(app.getPath("temp"), "turon-"));
  const v = path.join(tmp, "v.mp4"), a = path.join(tmp, "a.wav");
  try {
    await fsp.writeFile(v, Buffer.from(video));
    const args = ["-y", "-hide_banner", "-loglevel", "error", "-i", v];
    if (audio) { await fsp.writeFile(a, Buffer.from(audio)); args.push("-i", a, "-map", "0:v:0", "-map", "1:a:0", "-c:a", "aac", "-b:a", "192k", "-shortest"); }
    args.push("-c:v", "copy", "-movflags", "+faststart", target);
    await new Promise((ok, bad) => {
      const p = spawn(FFMPEG, args, { windowsHide: true });
      let err = ""; p.stderr.on("data", d => { err += d; });
      p.on("error", bad);
      p.on("close", code => code === 0 ? ok() : bad(new Error("ffmpeg xatosi: " + err.slice(-300))));
    });
    return target;
  } finally { fsp.rm(tmp, { recursive: true, force: true }).catch(() => {}); }
});
