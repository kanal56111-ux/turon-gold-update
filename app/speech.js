// speech.js — FlowCraft bilan aynan bir xil audio kesish.
// Audio → 16 kHz mono PCM (ffmpeg) → FlowCraft'ning o'z kodi (Vosk nutqni aniqlash + Align) Java orqali →
// har bir ssenariy qatorining boshlanish vaqti. Shu sababli subtitr, rasm va ovoz bir vaqtda ketadi.
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const { spawn } = require("node:child_process");

const JAVA = process.platform === "win32" ? "java.exe" : "java";
function firstExisting(list) { return list.find(p => p && fs.existsSync(p)) || null; }

function paths(app) {
  const res = app.isPackaged ? process.resourcesPath : null, dev = path.join(__dirname, "..", "work");
  return {
    java: firstExisting([res && path.join(res, "speech", "jre", "bin", JAVA), path.join(__dirname, "speech", "jre", "bin", JAVA), path.join(dev, "flowcraft-source", "jre", "bin", JAVA)]),
    jar: firstExisting([res && path.join(res, "speech", "FlowCraft.jar"), path.join(__dirname, "speech", "FlowCraft.jar"), path.join(dev, "flowcraft-source", "FlowCraft.jar")]),
    helper: firstExisting([res && path.join(res, "speech"), path.join(__dirname, "speech")]),
    modelDirs: [path.join(app.getPath("userData"), "speech-models"), res && path.join(res, "speech", "models"), path.join(__dirname, "speech", "models"), path.join(dev, "speech-models")].filter(Boolean)
  };
}
const MODELS = JSON.parse(fs.readFileSync(path.join(__dirname, "speech", "models.json"), "utf8"));
// yaqin tillar uchun eng yaqin model
const LANG_ALIAS = { "uz-cyrl": "uz", kaa: "kk", tk: "tr", az: "tr", uk: "ru", "pt-br": "pt", "en-us": "en", "en-gb": "en" };
const modelName = lang => { const l = String(lang || "").toLowerCase(); return MODELS[LANG_ALIAS[l] || l] || null; };
function findModel(app, name) {
  for (const d of paths(app).modelDirs) if (fs.existsSync(path.join(d, name, "am", "final.mdl")) || fs.existsSync(path.join(d, name, "am"))) return d;
  return null;
}

function run(cmd, args, opts = {}) {
  return new Promise((ok, bad) => {
    const p = spawn(cmd, args, { windowsHide: true, ...opts }); let out = "", err = "";
    p.stdout.on("data", d => { out += d; }); p.stderr.on("data", d => { err += d; });
    p.on("error", bad); p.on("close", code => code === 0 ? ok(out) : bad(new Error((err || out).split("\n").filter(l => !/^LOG/.test(l)).slice(-3).join(" ").trim() || "kod " + code)));
  });
}

// lines: ssenariy qatorlari. Qaytaradi: { starts: [s], sure: [0..1], total: s }
async function align(app, ffmpeg, file, lines, lang) {
  const P = paths(app), name = modelName(lang);
  if (!P.java || !P.jar || !P.helper) return { unavailable: "FlowCraft nutq moduli topilmadi" };
  if (!name) return { unavailable: "Bu til uchun nutq modeli yo'q" };
  const dir = findModel(app, name);
  if (!dir) return { needModel: name };
  const tmp = await fsp.mkdtemp(path.join(os.tmpdir(), "turon-align-"));
  try {
    const pcm = path.join(tmp, "a.pcm"), txt = path.join(tmp, "lines.txt");
    await run(ffmpeg, ["-v", "error", "-y", "-i", file, "-ac", "1", "-ar", "16000", "-f", "s16le", pcm]);
    await fsp.writeFile(txt, lines.map(l => String(l).replace(/\s+/g, " ").trim()).join("\n"), "utf8");
    const out = await run(P.java, ["-Dfile.encoding=UTF-8", "-cp", P.jar + path.delimiter + P.helper, "FlowSpeech", dir, name, pcm, txt], { cwd: tmp });
    const starts = [], sure = [];
    out.split(/\r?\n/).forEach(l => { const m = /^CUT\t(\d+)\t([\d.]+)/.exec(l); if (m) { starts.push(+m[1] / 1000); sure.push(+m[2]); } });
    const total = (await fsp.stat(pcm)).size / 32000;
    if (starts.length !== lines.length) throw new Error(`Qatorlar soni mos kelmadi (${starts.length}/${lines.length})`);
    return { starts, sure, total };
  } finally { fsp.rm(tmp, { recursive: true, force: true }).catch(() => {}); }
}

// Tayyor loyiha: audiodagi so'zlar vaqti bilan (Vosk). Qaytaradi: { words: [{ w, s, e }], total }
async function words(app, ffmpeg, file, lang) {
  const P = paths(app), name = modelName(lang);
  if (!P.java || !P.jar || !P.helper) return { unavailable: "FlowCraft nutq moduli topilmadi" };
  if (!name) return { unavailable: "Bu til uchun nutq modeli yo'q" };
  const dir = findModel(app, name);
  if (!dir) return { needModel: name };
  const tmp = await fsp.mkdtemp(path.join(os.tmpdir(), "turon-words-"));
  try {
    const pcm = path.join(tmp, "a.pcm");
    await run(ffmpeg, ["-v", "error", "-y", "-i", file, "-ac", "1", "-ar", "16000", "-f", "s16le", pcm]);
    const out = await run(P.java, ["-Dfile.encoding=UTF-8", "-cp", P.jar + path.delimiter + P.helper, "FlowSpeech", dir, name, pcm], { cwd: tmp });
    const list = [];
    out.split(/\r?\n/).forEach(l => { const m = /^WORD\t(\d+)\t(\d+)\t(\S+)/.exec(l); if (m) list.push({ w: Buffer.from(m[3], "base64").toString("utf8"), s: +m[1] / 1000, e: +m[2] / 1000 }); });
    return { words: list, total: (await fsp.stat(pcm)).size / 32000 };
  } finally { fsp.rm(tmp, { recursive: true, force: true }).catch(() => {}); }
}
// Gemini'ga yuborish uchun kichik mp3 (16 kHz mono)
async function smallMp3(ffmpeg, file) {
  const tmp = await fsp.mkdtemp(path.join(os.tmpdir(), "turon-mp3-")), out = path.join(tmp, "a.mp3");
  await run(ffmpeg, ["-v", "error", "-y", "-i", file, "-ac", "1", "-ar", "16000", "-b:a", "32k", out]);
  const buf = await fsp.readFile(out); fsp.rm(tmp, { recursive: true, force: true }).catch(() => {});
  return buf;
}

// Gemini uchun: kichik mp3 + aniq davomiylik (16 kHz mono WAV hajmidan)
async function forGemini(ffmpeg, file) {
  const tmp = await fsp.mkdtemp(path.join(os.tmpdir(), "turon-g-")), w = path.join(tmp, "a.wav"), m = path.join(tmp, "a.mp3");
  try {
    await run(ffmpeg, ["-v", "error", "-y", "-i", file, "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", w]);
    await run(ffmpeg, ["-v", "error", "-y", "-i", w, "-b:a", "32k", m]);
    const total = Math.max(0, ((await fsp.stat(w)).size - 44) / 32000);
    return { mp3: await fsp.readFile(m), total };
  } finally { fsp.rm(tmp, { recursive: true, force: true }).catch(() => {}); }
}

// Til modelini yuklab olish (alphacephei.com — Vosk rasmiy modellari), foydalanuvchi tugmani bosganda
async function getModel(app, lang, onProgress) {
  const name = modelName(lang); if (!name) throw new Error("Bu til uchun model yo'q");
  if (findModel(app, name)) return true;
  const base = path.join(app.getPath("userData"), "speech-models"); await fsp.mkdir(base, { recursive: true });
  const zip = path.join(base, name + ".zip");
  const r = await fetch(`https://alphacephei.com/vosk/models/${name}.zip`);
  if (!r.ok) throw new Error("Model yuklab olinmadi (" + r.status + ")");
  const total = +r.headers.get("content-length") || 0; let got = 0;
  const f = fs.createWriteStream(zip), rd = r.body.getReader();
  for (;;) { const { done, value } = await rd.read(); if (done) break; got += value.length; f.write(Buffer.from(value)); if (total) onProgress?.(got / total); }
  await new Promise(ok => f.end(ok));
  if (process.platform === "win32") await run("powershell.exe", ["-NoProfile", "-Command", `Expand-Archive -LiteralPath '${zip.replace(/'/g, "''")}' -DestinationPath '${base.replace(/'/g, "''")}' -Force`]);
  else await run("/usr/bin/unzip", ["-o", "-q", zip, "-d", base]);   // Mac'da tizimning o'z unzip'i
  await fsp.rm(zip, { force: true });
  if (!findModel(app, name)) throw new Error("Arxivdan model topilmadi");
  return true;
}

module.exports = { align, words, smallMp3, forGemini, getModel, modelName };
