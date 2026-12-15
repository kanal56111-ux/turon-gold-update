// iPhone (va istalgan brauzer) uchun veb-ilova: Safari'da ochiladi va «Bosh ekranga qo'shish» bilan oddiy ilovadek ishlaydi.
//   node mobile/build-web.cjs <version> <base>     masalan: node mobile/build-web.cjs 2.0.13 /turon-gold-update/
// Natija: mobile/web-out/ (GitHub Pages'ga shu papka joylanadi)
const fs = require("fs"), path = require("path");
const { mobileIndex } = require("./build-www.cjs");
const ROOT = path.join(__dirname, ".."), UI = path.join(ROOT, "app", "renderer"), ASSETS = path.join(ROOT, "assets"), OUT = path.join(__dirname, "web-out");
const VERSION = process.argv[2] || require(path.join(ROOT, "app", "package.json")).version;
const BASE = (process.argv[3] || "/").replace(/\/?$/, "/");
const TEXT = /\.(html?|js|mjs|css|json|svg|txt)$/i;
const rewrite = s => s.replace(/app:\/\/turon\/ui\//g, BASE).replace(/app:\/\/turon\/assets\//g, BASE + "assets/");
function copy(src, dst) {
  const st = fs.statSync(src);
  if (st.isDirectory()) { fs.mkdirSync(dst, { recursive: true }); for (const f of fs.readdirSync(src)) copy(path.join(src, f), path.join(dst, f)); return; }
  if (TEXT.test(src) && st.size < 40 * 1024 * 1024) fs.writeFileSync(dst, rewrite(fs.readFileSync(src, "utf8")));
  else fs.copyFileSync(src, dst);
}
fs.rmSync(OUT, { recursive: true, force: true });
copy(UI, OUT);
if (fs.existsSync(ASSETS)) copy(ASSETS, path.join(OUT, "assets")); else console.warn("DIQQAT: assets yo'q");
const head = `<link rel="manifest" href="${BASE}manifest.webmanifest">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Videora Pro">
<meta name="theme-color" content="#131021">
<link rel="apple-touch-icon" href="${BASE}apple-touch-icon.png">
<script src="${BASE}mobile/capweb.js" data-base="${BASE}"></script>
`;
let html = rewrite(fs.readFileSync(path.join(UI, "index.html"), "utf8"));
html = mobileIndex(html, { extraHead: head });
fs.writeFileSync(path.join(OUT, "index.html"), html);
fs.writeFileSync(path.join(OUT, "sw.js"), fs.readFileSync(path.join(__dirname, "web", "sw.js"), "utf8").replace("__VERSION__", VERSION));
fs.writeFileSync(path.join(OUT, "manifest.webmanifest"), JSON.stringify({
  name: "Videora Pro", short_name: "Videora Pro", description: "Video yaratish studiyasi", id: BASE, start_url: BASE + "index.html", scope: BASE,
  display: "standalone", orientation: "any", background_color: "#131021", theme_color: "#131021",
  icons: [{ src: BASE + "icon-192.png", sizes: "192x192", type: "image/png" }, { src: BASE + "icon-512.png", sizes: "512x512", type: "image/png" },
    { src: BASE + "icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }, { src: BASE + "apple-touch-icon.png", sizes: "180x180", type: "image/png" }]
}, null, 1));
fs.writeFileSync(path.join(OUT, ".nojekyll"), "");
console.log("veb-ilova tayyor:", OUT, "versiya", VERSION, "manzil", BASE);
