// Turon Gold — iPhone / brauzer (veb-ilova) uchun Capacitor o'rnini bosuvchi qism.
// Telefon ilovasi (bridge.js) Capacitor'ning Filesystem / Share / Browser / App plaginlari bilan ishlaydi.
// Veb-versiyada ularning o'rnida:
//   Filesystem — brauzerning Cache xotirasi ("tg-files"); fayllar <BASE>tgfs/… manzilida turadi va sw.js ularni
//                shu xotiradan beradi (rasm, audio, video to'g'ridan-to'g'ri ochiladi, video uchun Range ham bor).
//   Share      — navigator.share (iPhone'da «Videoni saqlash» → Rasmlar); ruxsat bo'lmasa — «Videoni saqlash» tugmasi.
//   Browser    — yangi oyna.
(function () {
  "use strict";
  var BASE = (document.currentScript && document.currentScript.dataset.base) || "/";
  var ROOT = location.origin + BASE + "tgfs/";
  var CACHE = "tg-files";
  var MIME = { mp4: "video/mp4", webm: "video/webm", mov: "video/quicktime", m4v: "video/mp4", mp3: "audio/mpeg", wav: "audio/wav", m4a: "audio/mp4", aac: "audio/aac", ogg: "audio/ogg", opus: "audio/ogg",
    png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", svg: "image/svg+xml", json: "application/json", txt: "text/plain" };
  var mimeOf = function (p) { var m = /\.([a-z0-9]+)$/i.exec(p); return (m && MIME[m[1].toLowerCase()]) || "application/octet-stream"; };
  var clean = function (p) { return String(p || "").replace(/^\/+|\/+$/g, ""); };
  var urlOf = function (p) { return ROOT + clean(p).split("/").map(encodeURIComponent).join("/"); };
  var unb64 = function (s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  var b64 = function (u) { var s = ""; for (var i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  var open = function () { return caches.open(CACHE); };
  var bodyOf = function (o) { return o.encoding ? new TextEncoder().encode(String(o.data)) : unb64(String(o.data || "")); };
  var put = function (path, blob) { return open().then(function (c) { return c.put(urlOf(path), new Response(blob, { headers: { "Content-Type": mimeOf(path), "Content-Length": String(blob.size) } })); }); };
  var get = function (path) { return open().then(function (c) { return c.match(urlOf(path)); }).then(function (r) { if (!r) throw new Error("File does not exist"); return r; }); };

  var Filesystem = {
    writeFile: function (o) { return put(o.path, new Blob([bodyOf(o)], { type: mimeOf(o.path) })).then(function () { return { uri: "tgfs:/" + clean(o.path) }; }); },
    // Katta fayl (tayyor video) — base64siz, bir martada
    writeBlob: function (o) { var b = o.blob.type ? o.blob : new Blob([o.blob], { type: mimeOf(o.path) }); return put(o.path, b).then(function () { return { uri: "tgfs:/" + clean(o.path) }; }); },
    appendFile: function (o) {
      return get(o.path).then(function (r) { return r.blob(); }, function () { return new Blob([]); })
        .then(function (old) { return put(o.path, new Blob([old, bodyOf(o)], { type: mimeOf(o.path) })); });
    },
    readFile: function (o) {
      return get(o.path).then(function (r) { return o.encoding ? r.text() : r.arrayBuffer().then(function (b) { return b64(new Uint8Array(b)); }); })
        .then(function (data) { return { data: data }; });
    },
    readdir: function (o) {
      var pre = urlOf(o.path) + "/";
      return open().then(function (c) { return c.keys(); }).then(function (keys) {
        var seen = {}, files = [];
        keys.forEach(function (k) {
          if (k.url.indexOf(pre) !== 0) return;
          var rest = k.url.slice(pre.length).split("/"), name = decodeURIComponent(rest[0]);
          if (!name || seen[name]) return; seen[name] = 1;
          files.push({ name: name, type: rest.length > 1 ? "directory" : "file" });
        });
        return { files: files };
      });
    },
    mkdir: function () { return Promise.resolve(); },
    rmdir: function (o) {
      var pre = urlOf(o.path) + "/";
      return open().then(function (c) { return c.keys().then(function (keys) { return Promise.all(keys.filter(function (k) { return k.url.indexOf(pre) === 0; }).map(function (k) { return c.delete(k); })); }); });
    },
    deleteFile: function (o) { return open().then(function (c) { return c.delete(urlOf(o.path)); }); },
    getUri: function (o) { return Promise.resolve({ uri: "tgfs:/" + clean(o.path) }); }
  };

  // «Videoni saqlash»: iPhone'da navigator.share faqat bosilgan tugmadan keyin ishlaydi — shuning uchun video tayyor
  // bo'lgach shu yerda tugma chiqadi. Ulashish yo'q brauzerda — fayl yuklab olinadi.
  function saveOverlay(file) {
    return new Promise(function (done) {
      var canShare = !!(navigator.share && navigator.canShare && navigator.canShare({ files: [file] }));
      var o = document.createElement("div");
      o.style.cssText = "position:fixed;inset:0;z-index:300;background:rgba(10,6,20,.72);display:flex;align-items:center;justify-content:center;padding:20px";
      o.innerHTML = '<div style="background:#1e192e;border:1px solid #3a3052;border-radius:16px;padding:22px;max-width:360px;width:100%;display:grid;gap:12px;text-align:center;color:#faf5ff;font:15px/1.4 system-ui,sans-serif">' +
        '<b style="font-size:18px">Video tayyor</b>' +
        (canShare
          ? '<span style="color:#c2b6d8">«Videoni saqlash»ni bosing va ochilgan oynada «Videoni saqlash» (Save Video) ni tanlang — video Rasmlar ilovasiga tushadi.</span>' +
            '<button data-a="share" style="min-height:48px;border:0;border-radius:10px;background:linear-gradient(180deg,#ffd476,#e9ad3d);color:#191205;font-weight:700;font-size:16px">Videoni saqlash</button>' +
            '<button data-a="dl" style="min-height:44px;border:1px solid #3a3052;border-radius:10px;background:#2a233d;color:#faf5ff;font-weight:600">Fayl sifatida yuklab olish</button>'
          : '<span style="color:#c2b6d8">Bu brauzer videoni to\'g\'ridan-to\'g\'ri saqlay olmaydi. «Videoni ochish»ni bosing, video ochilgach pastdagi ulashish belgisini bosib «Videoni saqlash» (Save Video) ni tanlang. Eng qulayi — dasturni Safari orqali bosh ekranga qo\'shib, o\'sha yerdan ishlatish.</span>' +
            '<button data-a="dl" style="min-height:48px;border:0;border-radius:10px;background:linear-gradient(180deg,#ffd476,#e9ad3d);color:#191205;font-weight:700;font-size:16px">Videoni ochish</button>') +
        '<button data-a="close" style="min-height:40px;border:0;background:none;color:#c2b6d8">Yopish</button></div>';
      o.onclick = function (e) {
        var a = e.target.getAttribute && e.target.getAttribute("data-a"); if (!a) return;
        if (a === "share") navigator.share({ files: [file], title: file.name }).then(function () { o.remove(); done(); }, function (er) { if (er && er.name === "AbortError") return; download(file); });
        else if (a === "dl") download(file);
        else { o.remove(); done(); }
      };
      document.body.appendChild(o);
    });
  }
  function download(file) {
    var u = URL.createObjectURL(file), a = document.createElement("a");
    a.href = u; a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(u); }, 60000);
  }
  var Share = {
    share: function (o) {
      var uri = (o.files || [])[0]; if (!uri) return navigator.share ? navigator.share({ title: o.title, text: o.text, url: o.url }) : Promise.resolve();
      var path = String(uri).replace(/^tgfs:\/*/, ""), name = path.split("/").pop();
      return get(path).then(function (r) { return r.blob(); }).then(function (b) {
        var file = new File([b], name, { type: mimeOf(name) });
        var can = navigator.canShare && navigator.canShare({ files: [file] });
        if (!can) return saveOverlay(file).then(function () { return {}; });
        return navigator.share({ files: [file], title: o.title }).then(function () { return {}; }, function (er) {
          if (er && er.name === "AbortError") return {};
          return saveOverlay(file).then(function () { return {}; });   // NotAllowedError: tugma orqali
        });
      });
    }
  };
  var Browser = { open: function (o) { window.open(o.url, "_blank", "noopener"); return Promise.resolve(); } };
  var App = { addListener: function () { return { remove: function () {} }; }, exitApp: function () {} };
  var P = { Filesystem: Filesystem, Share: Share, Browser: Browser, App: App };

  window.Capacitor = {
    registerPlugin: function (n) { return P[n] || null; },
    convertFileSrc: function (u) { return String(u).indexOf("tgfs:") === 0 ? ROOT + String(u).replace(/^tgfs:\/*/, "") : u; },
    getPlatform: function () { return "web"; },
    isNativePlatform: function () { return false; },
    Plugins: {}
  };

  // Xotira o'chib ketmasin (bosh ekrandagi veb-ilova uchun)
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}

  // Service worker: dasturni internetsiz ochish va tgfs/ fayllarini berish. Birinchi ochilishda u sahifani
  // boshqarib olishi uchun bir marta qayta yuklanadi.
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register(BASE + "sw.js", { scope: BASE }).then(function (reg) {
      if (!navigator.serviceWorker.controller) {
        var go = function () { if (!sessionStorage.getItem("tg-sw-reload")) { sessionStorage.setItem("tg-sw-reload", "1"); location.reload(); } };
        navigator.serviceWorker.addEventListener("controllerchange", go);
        (reg.active ? Promise.resolve() : new Promise(function (ok) { var w = reg.installing || reg.waiting; if (!w) return ok(); w.addEventListener("statechange", function () { if (w.state === "activated") ok(); }); })).then(function () { setTimeout(go, 300); });
      }
    }).catch(function (e) { console.warn("sw:", e); });
  }
})();
