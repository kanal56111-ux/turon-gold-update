// flow-extension.js — Turon Gold Chrome kengaytmasi bilan to'liq integratsiya
const http = require("node:http");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const { app, BrowserWindow, clipboard } = require("electron");

const PORT = 43671;
let bridgeServer = null;
let activeJob = null;
let watcherTimer = null;
let isWatching = false;
let onFrameDoneCallback = null;

// Kengaytma papkasini topish (Downloads ichidagi Turon_Gold_Extension)
function getExtensionPath() {
  const userHome = app.getPath("home");
  const candidates = [
    path.join(userHome, "Downloads", "Turon_Gold_Extension_v1.7.12", "Turon_Gold_Extension"),
    path.join(userHome, "Downloads", "Turon_Gold_Extension"),
    path.join(userHome, "Downloads", "FlowCraft_AI_Extension"),
    path.resolve(__dirname, "..", "work", "turon-extension-bridge", "Turon_Gold_Extension")
  ];
  for (const c of candidates) {
    if (fs.existsSync(c) && fs.existsSync(path.join(c, "manifest.json"))) {
      return c;
    }
  }
  return candidates[0];
}

// Brauzer yo'lini topish
function findBrowser() {
  const paths = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    path.join(os.homedir(), 'AppData\\Local\\Google\\Chrome\\Application\\chrome.exe'),
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    path.join(os.homedir(), 'Applications/Google Chrome.app/Contents/MacOS/Google Chrome'),
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'
  ];
  for (const p of paths) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

// 127.0.0.1:43671 da lokal bridge serverni ishga tushirish
function startBridgeServer() {
  if (bridgeServer) return;

  bridgeServer = http.createServer((req, res) => {
    const url = new URL(req.url, `http://127.0.0.1:${PORT}`);

    // CORS sarlavhalari
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }

    // Bridge sahifasi — Chrome ochilganda turon:flow-request hodisasini beradi
    if (url.pathname === "/bridge" || url.pathname === "/bridge.html") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      const jobData = activeJob || { job: "empty", ratio: "16:9", questions: [] };
      res.end(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Turon Gold — Flow Kengaytmasi</title>
  <style>
    body { background: #18151f; color: #fff; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; display: grid; place-items: center; height: 90vh; margin: 0; text-align: center; }
    .box { background: #221d2e; border: 1px solid rgba(255,255,255,0.1); border-radius: 16px; padding: 32px 40px; max-width: 500px; box-shadow: 0 10px 40px rgba(0,0,0,0.5); }
    h2 { margin: 0 0 10px; font-size: 20px; color: #ff9800; }
    p { margin: 0 0 16px; color: #aaa; font-size: 14px; line-height: 1.5; }
    .badge { display: inline-block; background: #e65100; color: #fff; padding: 6px 14px; border-radius: 20px; font-weight: 700; font-size: 13px; }
    .note { margin-top: 20px; font-size: 12px; color: #777; }
  </style>
</head>
<body>
  <div class="box">
    <h2>Turon Gold · Google Flow Integratsiyasi</h2>
    <p>Navbatdagi <b>${jobData.questions.length} ta rasm</b> kengaytmaga yuklanmoqda…</p>
    <div class="badge">Google Flow ochilmoqda</div>
    <div class="note">Agar Flow ochilmasa, yuqoridagi Chrome paneli yoki kengaytma belgisini bosing.</div>
  </div>
  <script>
    const data = ${JSON.stringify(jobData)};
    function dispatch() {
      if (!data || !data.questions || !data.questions.length) return;
      window.dispatchEvent(new CustomEvent("turon:flow-request", { cancelable: true, detail: data }));
    }
    window.addEventListener("load", () => {
      setTimeout(dispatch, 400);
      setTimeout(dispatch, 1200);
      setTimeout(dispatch, 2500);
    });
  </script>
</body>
</html>`);
      return;
    }

    res.writeHead(404);
    res.end();
  });

  bridgeServer.listen(PORT, "127.0.0.1", () => {
    console.log(`Turon Gold Flow Bridge http://127.0.0.1:${PORT} da ishga tushdi`);
  });

  bridgeServer.on("error", err => {
    console.warn("Bridge server port band yoki xatolik:", err.message);
  });
}

// Rekursiv katalog skaneri — yangi tushgan rasmlarni aniqlash
async function scanAndProcessImages(dirs, processed, projectId, callback, depth = 0) {
  if (depth > 4) return;
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) continue;

    try {
      const entries = await fsp.readdir(dir, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          // batch_*, Images yoki Turon papkalari ichiga kiramiz
          if (entry.name.startsWith("batch_") || entry.name === "Images" || entry.name.toLowerCase().includes("turon") || entry.name.toLowerCase().includes("flow")) {
            await scanAndProcessImages([fullPath], processed, projectId, callback, depth + 1);
          }
          continue;
        }

        if (processed.has(fullPath)) continue;

        const ext = path.extname(entry.name).toLowerCase();
        if (!['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) continue;

        // Boshidagi raqamni topamiz: 001_v1.jpg, 01_v1.jpg, 1.jpg, 002.png
        const m = entry.name.match(/^0*(\d+)/);
        if (!m) continue;

        const num = parseInt(m[1], 10);
        if (num < 1 || num > 500) continue;

        const stat = await fsp.stat(fullPath).catch(() => null);
        if (!stat || stat.size < 1000) continue;

        try {
          const buf = await fsp.readFile(fullPath);
          processed.add(fullPath);

          if (callback) {
            await callback(projectId, num - 1, buf, entry.name);
          }
        } catch (e) {
          // fayl yozilayotgan bo'lsa keyingi siklda olinadi
        }
      }
    } catch {}
  }
}

// Downloads papkasini avtomatik kuzatish (Watcher) — tasodifiy eski rasmlar tushmasligi uchun o'chirilgan
function startFolderWatcher(projectId, jobId, onFrameDone) {
  stopFolderWatcher();
  isWatching = false;
  onFrameDoneCallback = null;
}

function stopFolderWatcher() {
  isWatching = false;
  if (watcherTimer) {
    clearInterval(watcherTimer);
    watcherTimer = null;
  }
}

// Oxirgi yaratilgan batch (to'plam) ma'lumotlarini olish
async function getLatestBatchInfo() {
  const downloadsDir = path.join(os.homedir(), "Downloads");
  const candidates = [
    path.join(downloadsDir, "Turon Gold", "Images"),
    path.join(downloadsDir, "Flowcraft Ai", "Images"),
    path.join(downloadsDir, "Turon Gold")
  ];

  for (const base of candidates) {
    if (!fs.existsSync(base)) continue;
    try {
      const entries = await fsp.readdir(base, { withFileTypes: true });
      const batchDirs = entries
        .filter(d => d.isDirectory() && d.name.startsWith("batch_"))
        .map(d => {
          const p = path.join(base, d.name);
          return {
            name: d.name,
            path: p,
            mtime: fs.statSync(p).mtimeMs
          };
        })
        .sort((a, b) => b.mtime - a.mtime);

      if (batchDirs.length > 0) {
        const latest = batchDirs[0];
        const files = (await fsp.readdir(latest.path))
          .filter(f => /\.(jpg|jpeg|png|webp)$/i.test(f));

        if (files.length > 0) {
          return {
            name: latest.name,
            path: latest.path,
            count: files.length,
            mtime: latest.mtime
          };
        }
      }
    } catch {}
  }
  return null;
}

// Oxirgi yaratilgan batchdagi barcha rasmlarni loyihaga yuklash
async function importLatestBatch(projectId, onFrameDone) {
  const info = await getLatestBatchInfo();
  if (!info || info.count === 0) {
    throw new Error("Downloads papkasida oxirgi yaratilgan rasmlar to'plami (batch_*) topilmadi.");
  }

  const files = (await fsp.readdir(info.path))
    .filter(f => /\.(jpg|jpeg|png|webp)$/i.test(f))
    .map(f => {
      const m = f.match(/^0*(\d+)/);
      return {
        num: m ? parseInt(m[1], 10) : 0,
        file: f,
        path: path.join(info.path, f)
      };
    })
    .filter(x => x.num > 0)
    .sort((a, b) => a.num - b.num);

  let imported = 0;
  for (const item of files) {
    try {
      const buf = await fsp.readFile(item.path);
      if (onFrameDone) {
        await onFrameDone(projectId, item.num - 1, buf, item.file);
        imported++;
      }
    } catch (err) {
      console.warn("Rasm importida xato:", item.file, err.message);
    }
  }

  return { ok: true, count: imported, batchName: info.name };
}

// Chrome brauzerini Turon Gold kengaytmasi va foydalanuvchi profili bilan ochish
async function openExtensionBrowser(opts) {
  const { projectId, frames, ratio, onFrameDone } = opts;
  const bPath = findBrowser();
  if (!bPath) throw new Error("Google Chrome topilmadi. Iltimos, Chrome o'rnating.");

  const extDir = getExtensionPath();
  if (!fs.existsSync(extDir)) {
    throw new Error(`Turon Gold kengaytmasi topilmadi: ${extDir}`);
  }

  // Bridge serverni yoqamiz
  startBridgeServer();

  // Job yaratamiz
  const jobId = crypto.randomUUID();
  activeJob = {
    job: jobId,
    ratio: ratio || "16:9",
    questions: frames.map((f, i) => ({
      id: f.id || `frame_${i}`,
      number: i + 1,
      prompt: f.prompt || ""
    }))
  };

  // Downloads kuzatuvchisini yoqamiz
  startFolderWatcher(projectId, jobId, onFrameDone);

  // Profile katalogi (FlowCraft / Google hisobi saqlanadigan joy)
  const PROFILE_DIR = path.join(os.homedir(), "FlowCraft", "flow-browser");
  fs.mkdirSync(PROFILE_DIR, { recursive: true });

  // Chrome'ni kengaytma bilan ishga tushiramiz
  const args = [
    `--user-data-dir=${PROFILE_DIR}`,
    `--load-extension=${extDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    'https://flow.google.com/',
    `http://127.0.0.1:${PORT}/bridge?job=${jobId}`
  ];

  const proc = spawn(bPath, args, { stdio: 'ignore', detached: true });
  proc.unref();

  return { ok: true, jobId, extDir };
}

// Barcha promptlarni formatlab nusxalash (#01 ... \n\n #02 ...)
function copyFormattedPrompts(frames) {
  const lines = frames.map((f, i) => {
    const num = String(i + 1).padStart(2, '0');
    return `#${num} ${f.prompt || ""}`;
  });
  const text = lines.join("\n\n");
  clipboard.writeText(text);
  return { ok: true, count: frames.length, text };
}

module.exports = {
  startBridgeServer,
  openExtensionBrowser,
  startFolderWatcher,
  stopFolderWatcher,
  getLatestBatchInfo,
  importLatestBatch,
  copyFormattedPrompts,
  getExtensionPath
};
