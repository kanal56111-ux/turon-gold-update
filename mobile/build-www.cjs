// Telefon ilovasi uchun veb-papka (www) yig'ish: kompyuter interfeysi (app/renderer) + materiallar (assets) +
// telefon ko'prigi (renderer/mobile). app://turon/… manzillari telefondagi lokal manzillarga almashtiriladi.
//   node mobile/build-www.cjs [version]
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), UI = path.join(ROOT, "app", "renderer"), ASSETS = path.join(ROOT, "assets"), WWW = path.join(__dirname, "www");
const VERSION = process.argv[2] || require(path.join(ROOT, "app", "package.json")).version;
const TEXT = /\.(html?|js|mjs|css|json|svg|txt)$/i;

const rewrite = s => s.replace(/app:\/\/turon\/ui\//g, "/").replace(/app:\/\/turon\/assets\//g, "/assets/");
function copy(src, dst) {
  const st = fs.statSync(src);
  if (st.isDirectory()) { fs.mkdirSync(dst, { recursive: true }); for (const f of fs.readdirSync(src)) copy(path.join(src, f), path.join(dst, f)); return; }
  if (TEXT.test(src) && st.size < 40 * 1024 * 1024) fs.writeFileSync(dst, rewrite(fs.readFileSync(src, "utf8")));
  else fs.copyFileSync(src, dst);
}
const MOBILE_CSP = `default-src 'self' capacitor: https://localhost http://localhost; img-src * data: blob:; media-src * data: blob:; font-src 'self' data: https://localhost capacitor:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline' capacitor: https://localhost; connect-src * data: blob:; frame-src 'self' https: capacitor:`;
function mobileIndex(html, { extraHead = "" } = {}) {
  html = rewrite(html)
    .replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, `<meta http-equiv="Content-Security-Policy" content="${MOBILE_CSP}">`)
    .replace(/<meta charset="utf-8">/, `<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`)
    .replace(/<link rel="stylesheet" href="css\/quiz.css">/, `<link rel="stylesheet" href="css/quiz.css">\n<link rel="stylesheet" href="mobile/mobile.css">`)
    .replace(/<script type="module" src="js\/app.js"><\/script>/, `${extraHead || '<script src="capacitor-core.js"></script>\n'}<script>window.TURON_VERSION=${JSON.stringify(VERSION)};</script>\n<script type="module" src="mobile/bridge.js"></script>\n<script type="module" src="js/app.js"></script>`);
  if (!/mobile\/bridge\.js/.test(html)) throw new Error("index.html: bridge qo'shilmadi");
  return html;
}
module.exports = { mobileIndex, rewrite };

if (require.main === module) {
  fs.rmSync(WWW, { recursive: true, force: true });
  copy(UI, WWW);
  if (fs.existsSync(ASSETS)) copy(ASSETS, path.join(WWW, "assets")); else console.warn("DIQQAT: assets papkasi yo'q — rasmlar va dvigatellar bo'lmaydi");
  // Capacitor'ning brauzer qismi (registerPlugin) — bundlersiz ulash uchun
  const core = path.join(__dirname, "node_modules", "@capacitor", "core", "dist", "capacitor.js");
  if (!fs.existsSync(core)) throw new Error("@capacitor/core topilmadi — avval npm install");
  fs.copyFileSync(core, path.join(WWW, "capacitor-core.js"));
  fs.writeFileSync(path.join(WWW, "index.html"), mobileIndex(fs.readFileSync(path.join(UI, "index.html"), "utf8")));
  console.log("www tayyor:", WWW, "versiya", VERSION);
}
