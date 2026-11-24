// Monster Size — eski Turon Gold Monster dvigateli (assets/monster/engine.html) asosida, sodda boshqaruv bilan.
// 1 Mavzu → 2 Ro'yxat → 3 Rasmlar → 4 Ko'rish va eksport → 5 SEO
import { $, $$, esc, icon, uid, toast, errorText, debounce, copyText, modal, fmt, paintIcons } from "../ui.js";
import { LANGS, langName, textModel, models, VOICES } from "../data.js";
import { t } from "../i18n.js";
import { loadKit, items as kitItems, musicPreview, musicStop } from "../quiz/oldkit.js";
import { wavFrom } from "../quiz/audio.js";
import { exportVideo, QUALITIES } from "../quiz/export.js";
import { generateImages } from "../genimages.js";
import { externalAI } from "../extai.js";
import { openFlowDialog, renderFlowRunLine } from "../flow-dialog.js";
import { keyCached } from "./key.js";
import { runFree } from "../freeimg.js";
let freeRun = null;   // bepul rasm navbati (qayta bosilsa to'xtaydi)

let mw = null, mready = null;
function loadMonster() {
  if (mready) return mready;
  mready = new Promise((ok, bad) => {
    const f = document.createElement("iframe"); f.style.cssText = "position:fixed;left:-6000px;top:0;width:1280px;height:800px;border:0;visibility:hidden";
    f.src = "app://turon/assets/monster/engine.html";
    f.onload = async () => { const w = f.contentWindow; for (let i = 0; i < 80 && !w.mnFrame; i++) await new Promise(r => setTimeout(r, 100)); if (!w.mnFrame) return bad(new Error("Monster dvigateli yuklanmadi")); mw = w; ok(w); };
    document.body.appendChild(f);
  });
  return mready;
}
const TOPICS = [["", "AI o'zi tanlasin"], ["future versions of wild animals (years 2028–2060)", "Hayvonlar 2030"], ["dinosaurs and prehistoric beasts", "Dinozavrlar"], ["deep-sea creatures", "Dengiz monsterlari"],
  ["insects and spiders", "Hasharotlar"], ["creatures from other planets", "Boshqa sayyoraliklar"], ["robot animals", "Robot hayvonlar"], ["sky giants and flying beasts", "Osmon gigantlari"], ["original mythical beasts (no existing characters)", "Afsonaviy maxluqlar"]];
export function newMonsterProject() {
  return { id: uid(), version: 3, kind: "monster", template: "monster", topic: "creatures", name: "Monster Size", step: "topic",
    settings: { ratio: "16:9", lang: "uz", count: 30, subject: "", per: 6 }, items: [], look: { music: "file-4", musVol: 50, bg: "sky", chan: "", titleOn: true }, yt: null, export: { quality: "1080p" } };
}
// Videora Monster'dagi qo'shimcha sozlamalar (dvigateldagi MN9) — har bir loyihada o'zi saqlanadi
const M9DEF = { big: 1.5, tf: 1.4, key: true, flag: true, min: 5, hook: true, htxt: "In this video…", ttxt: "" };
const m9 = P => { const d = P.look.m9 || (P.look.m9 = {}); for (const k in M9DEF) if (d[k] === undefined) d[k] = M9DEF[k]; return d; };
// Loyihani dvigatelga yuklash. extra: { bg: Image|null, mus: Blob|null } — o'z fonim va o'z musiqam
function sync(P, imgs, pops = [], extra = {}) {
  const MN = mw.MN;
  MN.list = P.items.map((x, i) => ({ name: x.name, en: x.en || x.name, h: +x.h || 1, kind: x.kind || "creature", view: x.view || "front", shape: x.shape || "", ...(pops[i] ? { _pop: pops[i] } : {}) }));
  if (mw.MN10) mw.MN10.pop = +P.settings.pop || 0;
  MN.imgs = {}; P.items.forEach((x, i) => { if (imgs[i]) MN.imgs[i] = imgs[i]; });
  MN.per = P.settings.per; MN.music = P.look.music; MN.musVol = P.look.musVol / 100; MN.chan = P.look.chan; MN.titleOn = P.look.titleOn; MN.title = P.name;
  MN.lang = langName(P.settings.lang); MN.narr = !!P.look.narr; MN.fmt = "wide"; MN.pl = null; MN.mix = null; MN._sky = null;
  if (mw.MN9) Object.assign(mw.MN9, m9(P));
  MN.bgImg = extra.bg || null;
  if (P.look.music === "own" && extra.mus && mw.MNX) { if (mw.MNX.file !== extra.mus) { mw.MNX.file = extra.mus; mw.MNX.buf = null; } MN.music = "mn-own"; }
  else if (P.look.music === "own") MN.music = "none";
  // ovozli izoh: nomlar, bo'ylar yoki til o'zgarsa ovoz qaytadan tayyorlanadi
  const nk = MN.lang + "|" + MN.list.map(x => x.name + ":" + x.h).join(";");
  if (mw.__narrKey !== nk) { mw.__narrKey = nk; MN.vbuf = null; MN.vseg = null; }
}
const JSONof = txt => JSON.parse(String(txt).match(/\{[\s\S]*\}/)[0]);

export function openMonster(view, P, ctx) {
  const S = () => ctx.settings();
  const STEPS = [["topic", "Mavzu"], ["list", "Ro'yxat"], ["images", "Rasmlar"], ["render", "Ko'rish va eksport"], ["seo", "SEO"]];
  let cleanupStep = null, saving = 0, imgs = [], pops = [];
  // haqiqiy rasm/video: dvigatel _pop formatida { vid, el, w, h, dur }
  const POPS = new Map();
  const popOf = url => {
    if (!POPS.has(url)) POPS.set(url, (async () => {
      if (/\.(mp4|webm|mov|m4v)(\?|$)/i.test(url)) {
        const blob = await (await fetch(url)).blob(), v = mw.document.createElement("video");
        v.muted = true; v.playsInline = true; v.preload = "auto"; v.loop = true; v.src = URL.createObjectURL(blob);
        await new Promise(ok => { v.onloadeddata = ok; v.onerror = ok; setTimeout(ok, 8000); });
        return v.videoWidth ? { vid: true, el: v, w: v.videoWidth, h: v.videoHeight, dur: v.duration || 1 } : null;
      }
      const im = new Image(); await new Promise(ok => { im.onload = ok; im.onerror = ok; setTimeout(ok, 8000); im.src = url; });
      return im.naturalWidth ? { vid: false, el: im, w: im.naturalWidth, h: im.naturalHeight } : null;
    })().catch(() => null));
    return POPS.get(url);
  };
  const loadPops = () => Promise.all(P.items.map(x => x.real ? popOf(x.real) : null)).then(a => { pops = a; });
  // o'z fonim (rasm) va o'z musiqam (fayl) — loyiha papkasida saqlanadi
  let bgIm = null, musBlob = null;
  const ex = () => ({ bg: bgIm, mus: musBlob });
  const loadExtra = async () => {
    bgIm = P.look.bgImg ? await new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = P.look.bgImg; }) : null;
    musBlob = P.look.ownMusic ? await fetch(P.look.ownMusic).then(r => r.ok ? r.blob() : null).catch(() => null) : null;
  };
  // Rasm dvigatelga berilishidan oldin: fon olib tashlanadi va qirqiladi (shakl tepasi = haqiqiy bo'yi). Aks holda butun rasm qora to'rtburchak bo'lib chiqadi.
  const loadImgs = () => Promise.all(P.items.map(x => x.image ? new Promise(ok => { const im = new Image(); im.onload = () => ok(keyCached(x.image, im) || im); im.onerror = () => ok(null); im.src = x.image; }) : null)).then(a => { imgs = a; });
  const save = debounce(async () => { const my = ++saving; renderSteps(); try { await turon.projects.save(P); } catch (e) { toast(errorText(e), true); } }, 500);
  view.innerHTML = `<div class="qflow"><header class="qtop"><div class="qtop-left"><button class="btn sm ghost" id="mBack" title="Bosh sahifaga qaytish">${icon("chevL")} ${t("Bosh sahifa")}</button>
    <div class="crumb"><span class="crumb-topic">Monster Size</span><input class="crumb-name" id="mName" value="${esc(P.name)}"></div></div><nav class="steps" id="mSteps"></nav><div class="qtop-right"></div></header><div class="qbody" id="mBody"></div></div>`;
  $("#mBack").onclick = async () => { await turon.projects.save(P); ctx.exit(); };
  $("#mName").oninput = e => { P.name = e.target.value || "Monster Size"; save(); };
  const can = st => st === "topic" || st === "list" || P.items.length > 0;
  function renderSteps() { const cur = STEPS.findIndex(s => s[0] === P.step); $("#mSteps").innerHTML = STEPS.map(([id, l], i) => `<button class="step${id === P.step ? " on" : ""}${i < cur ? " done" : ""}" data-st="${id}" ${can(id) ? "" : "disabled"}><b>${i < cur ? "✓" : i + 1}</b>${l}</button>`).join(""); }
  $("#mSteps").onclick = e => { const b = e.target.closest("[data-st]"); if (b && !b.disabled) go(b.dataset.st); };
  const foot = (back, next, label = "Davom etish") => `<footer class="qfoot"><div>${back ? `<button class="btn ghost" data-go2="${back}">${icon("chevL")} ${t("Orqaga")}</button>` : ""}</div><div class="qfoot-msg" id="footMsg"></div><div>${next ? `<button class="btn gold" data-go2="${next}">${label} ${icon("chevR")}</button>` : ""}</div></footer>`;
  function go(st) {
    if (!can(st)) st = "list";
    if (cleanupStep) { try { cleanupStep(); } catch {} cleanupStep = null; }
    P.step = st; save(); renderSteps();
    const body = $("#mBody"); body.className = "qbody qbody-" + (st === "render" ? "studio" : st);
    cleanupStep = { topic: stTopic, list: stList, images: stImages, render: stRender, seo: stSeo }[st](body) || null;
    body.querySelectorAll("[data-go2]").forEach(b => { b.onclick = () => go(b.dataset.go2); });
    paintIcons(body);
  }

  function stTopic(body) {
    body.innerHTML = `<div class="qpage"><div class="setup-grid"><section class="box stack">
      <div class="field"><label>Mavzu</label><div class="chips wrap">${TOPICS.map(([v, l]) => `<button class="chip${P.settings.subject === v ? " on" : ""}" data-tp="${esc(v)}">${l}</button>`).join("")}</div>
        <input class="input" id="tSub" value="${esc(TOPICS.some(x => x[0] === P.settings.subject) ? "" : P.settings.subject)}" placeholder="Yoki o'z mavzuingiz: masalan, Kelajakdagi itlar"></div>
      <div class="row"><div class="field"><label>Qahramonlar soni</label><div class="seg" id="tCnt">${[20, 30, 40, 60].map(n => `<button data-v="${n}" class="${P.settings.count === n ? "on" : ""}">${n}</button>`).join("")}</div></div>
        <div class="field grow"><label>${t("Video tili")}</label><select class="input" id="tLang">${LANGS.map(([v, l]) => `<option value="${v}" ${P.settings.lang === v ? "selected" : ""}>${l}</option>`).join("")}</select></div></div>
      <div class="field"><label>Eng kichigi necha metrdan boshlansin</label><input class="input" type="number" id="tMin" min="0" max="500" step="0.5" value="${m9(P).min}" style="max-width:160px"><span class="faint" style="font-size:12px">0 qo'ysangiz — juda maydalaridan (15–65 sm) boshlanadi.</span></div>
      <p class="faint" style="margin:0">Format: 16:9 (YouTube). Har bir video uchun AI yangi ro'yxat yozadi; ichida 2 ta haqiqiy bino (o'z balandligi bilan) bo'ladi.</p>
    </section><aside class="setup-side"><div class="setup-cover" style="background-image:url('app://turon/assets/covers/monster-creatures.jpg')"></div></aside></div></div>${foot(null, "list")}`;
    body.onclick = e => {
      const c = e.target.closest("[data-tp]"); if (c) { P.settings.subject = c.dataset.tp; $$("[data-tp]").forEach(x => x.classList.toggle("on", x === c)); $("#tSub").value = ""; save(); }
      const n = e.target.closest("#tCnt button"); if (n) { P.settings.count = +n.dataset.v; $$("#tCnt button").forEach(x => x.classList.toggle("on", x === n)); save(); }
    };
    body.onchange = e => { if (e.target.id === "tLang") { P.settings.lang = e.target.value; save(); } if (e.target.id === "tMin") { const v = Math.max(0, Math.min(500, +e.target.value || 0)); e.target.value = v; m9(P).min = v; save(); } };
    body.oninput = e => { if (e.target.id === "tSub") { P.settings.subject = e.target.value; $$("[data-tp]").forEach(x => x.classList.remove("on")); save(); } };
  }

  function prompt() {
    const n = P.settings.count, lang = langName(P.settings.lang), mn = +m9(P).min || 0;
    const r = mn > 0 ? [mn, Math.round(Math.max(mn * 12, Math.min(1500, mn * Math.pow(1.16, n))))] : n <= 20 ? [0.3, 300] : n <= 40 ? [0.1, 1000] : [0.05, 3000];
    const topic = P.settings.subject || "choose ONE fresh, surprising topic by mixing two of: " + TOPICS.slice(1).map(x => x[0]).sort(() => Math.random() - .5).slice(0, 3).join(" + ");
    return `You build the list for a YouTube "size comparison" video: dark silhouettes standing on a metric scale, shown one after another from the SMALLEST to the LARGEST.
TOPIC: ${topic}
Language for "name", "title" and the YouTube texts: ${lang}. "name_en" and "shape" are always English.
Return exactly ${n} items ordered from the smallest to the largest height_m.
- ${n - 2} items are ORIGINAL creatures: "future versions" of real animals (like "Wolf 2032", "Shark 2041") or newly invented creatures. Every name unique, catchy, at most 3 words, may end with a year 2026–2060.
- EXACTLY 2 items are famous REAL buildings with their REAL height in meters (Statue of Liberty 93, Big Ben 96, Eiffel Tower 330, Burj Khalifa 828…), kind "building", placed by real height inside the order.
- Heights grow steadily, each item about 1.05–1.3 times the previous one, from about ${r[0]} m to about ${r[1]} m.
- FORBIDDEN: existing characters or franchises (Siren Head, SCP, Pokémon, Godzilla, King Kong, Slenderman, Huggy Wuggy, Skibidi, FNAF, Marvel, DC, Disney, Bigfoot, Megalodon…), brands, real people, blood, gore.
- view: "side" for four-legged, long or horizontal bodies, otherwise "front". shape: ONE short English sentence describing the body shape (no colors).
- title: short video title. youtube: title (under 70 characters), description (2–3 short paragraphs and 5 hashtags), tags (15 tags).
Random seed: ${Math.floor(Math.random() * 1e9)}.
Return only JSON: {"title":"...","items":[{"name":"...","name_en":"...","height_m":1.2,"kind":"creature","view":"front","shape":"..."}],"youtube":{"title":"...","description":"...","tags":["..."]}}`;
  }
  // Matn ichidan «Nom — 12 m» qatorlarini ajratadi. Raqam (1.) bo'lishi shart emas; - • * bilan boshlangan qatorlar ham olinadi.
  function parseMnList(txt) {
    const UNIT = "(km|kilometr\\w*|cm|sm|santimetr\\w*|mm|ft|feet|foot|fut|m(?:eters?|etres?|etr)?|м(?:етр\\w*)?)";
    const NUM = "(\\d[\\d\\s,]*(?:[.,]\\d+)?)";
    const reLine = new RegExp("^\\s*(?:\\d+\\s*[.)]\\s*|[-•*·▪►–—]\\s+)?(.+?)\\s*(?:[—\\-–:|=(]\\s*)+(?:taxminan|about|approx\\.?|~|≈)?\\s*" + NUM + "\\s*" + UNIT + "(?![a-zа-я])", "i");
    const reTable = new RegExp("^\\s*\\|?\\s*(?:\\d+\\s*\\|\\s*)?([^|]+?)\\s*\\|[^|\\d]*?" + NUM + "\\s*" + UNIT + "(?![a-zа-я])", "i");
    const k = u => /^k/i.test(u) ? 1000 : /^(c|s)/i.test(u) ? 0.01 : /^mm/i.test(u) ? 0.001 : /^f/i.test(u) ? 0.3048 : 1;
    const num = s => { s = s.replace(/\s/g, ""); if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, ""); return +s.replace(",", "."); };
    return txt.split("\n").map(l => l.replace(/[*`_#]/g, "").replace(/\s+/g, " ").trim()).filter(l => l && !/^\|?\s*[-:| ]+\|?$/.test(l))
      .map(l => (/^\|/.test(l) && reTable.exec(l)) || reLine.exec(l)).filter(Boolean)
      .map(m => { const name = m[1].replace(/^[\s|]+|[\s—\-–:(|=]+$/g, "").trim(), h = +(num(m[2]) * k(m[3])).toFixed(3);
        return { name, name_en: name, height_m: h, kind: /minora|haykal|tower|statue|bino|building|khalifa|ben\b|eyfel|eiffel|mountain|tog'/i.test(name) ? "building" : "creature" }; })
      .filter(x => x.name && x.name.length < 80 && x.height_m > 0);
  }
  function applyList(j) {
    let it = (j.items || []).map(x => ({ name: String(x.name || "").trim(), en: String(x.name_en || x.name || "").trim(), h: +x.height_m || 0, kind: /build/i.test(x.kind) ? "building" : "creature", view: /side/i.test(x.view) ? "side" : "front", shape: String(x.shape || "").trim() })).filter(x => x.name && x.h > 0);
    if (!it.length) throw new Error("Ro'yxat topilmadi");
    if (mw.MN9) mw.MN9.min = +m9(P).min || 0;
    it = mw.mnFix(it, P.settings.count);
    const old = P.items; P.items = it.map((x, i) => ({ ...x, image: old.find(o => o.en === x.en)?.image || null }));
    if (j.title) { P.name = j.title; $("#mName").value = j.title; }
    if (j.youtube) P.yt = j.youtube;
    save();
  }
  function stList(body) {
    const render = () => {
      body.innerHTML = `<div class="qpage"><div class="qtools"><b>${P.items.length} ta qahramon</b><div class="row"><button class="btn sm ghost" id="lExt">${icon("ext")} Tashqi AI orqali</button><button class="btn sm" id="lAdd">${icon("plus")} Qo'shish</button><button class="btn sm gold" id="lGen">${icon("sparkle")} Ro'yxatni yaratish</button></div></div>
        <div class="err-msg" id="lErr"></div>
        <table class="mtable"><thead><tr><th>#</th><th>Nomi</th><th>Balandligi, m</th><th>Turi</th><th></th></tr></thead><tbody>
        ${P.items.map((x, i) => `<tr><td>${i + 1}</td><td><input class="input sm" data-f="name" data-i="${i}" value="${esc(x.name)}"></td><td><input class="input sm" type="number" step="0.01" data-f="h" data-i="${i}" value="${x.h}" style="width:110px"></td>
          <td><select class="input sm" data-f="kind" data-i="${i}"><option value="creature" ${x.kind !== "building" ? "selected" : ""}>Maxluq</option><option value="building" ${x.kind === "building" ? "selected" : ""}>Bino</option></select></td>
          <td><button class="icon-btn sm" data-del="${i}">${icon("trash")}</button></td></tr>`).join("")}</tbody></table>
        ${P.items.length ? "" : '<div class="empty-state box"><h3>Ro\'yxat yo\'q</h3><p>"Ro\'yxatni yaratish" ni bosing.</p></div>'}</div>${foot("topic", "images")}`;
      body.querySelectorAll("[data-go2]").forEach(b => { b.onclick = () => go(b.dataset.go2); });
    };
    render();
    body.oninput = e => { const tg = e.target; if (tg.dataset.f) { const x = P.items[+tg.dataset.i]; x[tg.dataset.f] = tg.dataset.f === "h" ? +tg.value : tg.value; if (tg.dataset.f === "name") x.en = x.en || tg.value; save(); } };
    body.onchange = e => { if (e.target.dataset.f === "h") { P.items.sort((a, b) => a.h - b.h); save(); render(); } };
    body.onclick = async e => {
      const tg = e.target;
      // Videora'dagi kabi: ChatGPT / Gemini'ga Videora'ning o'z «System prompt»i yuboriladi (suhbat o'zbekcha, qadamma-qadam).
      // Tezkor JSON varianti ikkinchi tanlov sifatida qoladi.
      if (tg.closest("#lExt")) externalAI({ title: "Ro'yxatni ChatGPT / Gemini'da yozish", intro: "ChatGPT yoki Gemini'ni tanlang — Videora'dagi System prompt nusxalanadi va sayt ochiladi. Suhbatda mavzu va sonni tasdiqlang; tayyor ro'yxatni (1. Nom — 12 m) pastga qo'ying.",
        blocks: [{ label: "System prompt", text: mw?.MN9_SYS || prompt() }, { label: "Tezkor (JSON)", text: prompt() }], placeholder: "Ro'yxat: 1. Nom — 12 m (yoki JSON)",
        apply: txt => {
          if (/^\s*\{/.test(txt.trim()) || /"items"\s*:/.test(txt)) applyList(JSONof(txt));
          else {
            const items = parseMnList(txt);
            if (!items.length) return "Javobda ro'yxat topilmadi — har bir qatorda nom va balandlik bo'lsin, masalan: «Fil — 4 m» yoki «1. Fil — 4 m»";
            applyList({ items });
          }
          render(); return P.items.length;
        } });
      if (tg.closest("#lAdd")) { P.items.push({ name: "Yangi", en: "New creature", h: (P.items.at(-1)?.h || 1) * 1.2, kind: "creature", view: "front", shape: "", image: null }); save(); render(); }
      const d = tg.closest("[data-del]"); if (d) { P.items.splice(+d.dataset.del, 1); save(); render(); }
      if (tg.closest("#lGen")) {
        const b = tg.closest("#lGen"); b.disabled = true; b.innerHTML = '<span class="spin"></span> Yozilmoqda…';
        try { applyList(JSONof(await turon.ai.text({ ...textModel(S()), json: true, temperature: 1, prompt: prompt() }))); render(); toast(P.items.length + " ta qahramon tayyor"); }
        catch (er) { render(); $("#lErr").textContent = errorText(er); }
      }
    };
  }

  function stImages(body) {
    let mode = P.imgMode === "real" ? "real" : "sil";                 // sil: yashil fondagi siluet · real: haqiqiy rasm/video
    const F = () => mode === "real" ? "real" : "image";
    let target = P.items.findIndex(x => !x[F()]);
    const isVid = u => /\.(mp4|webm|mov|m4v)(\?|$)/i.test(u || "");
    const render = () => {
      const f = F(), have = P.items.filter(x => x[f]).length;
      body.innerHTML = `<div class="qpage"><div class="seg" id="iMode" style="margin:0 auto 10px;width:max-content"><button data-v="sil" class="${mode === "sil" ? "on" : ""}">Siluetlar (yashil fon)</button><button data-v="real" class="${mode === "real" ? "on" : ""}">Haqiqiy rasm / video</button></div>
        <div class="qtools"><div><b>${have}/${P.items.length} ${mode === "real" ? "haqiqiy rasm" : "siluet"}</b> <span class="faint">· ${mode === "real" ? "ixtiyoriy: qahramon chiqqanda burchakdagi doirada ko'rinadi (rasm yoki video)" : "yashil fonda, qora siluet, qizil ko'zlar — fon avtomatik olib tashlanadi"}</span></div>
        <div class="row wrap"><button class="btn sm ghost" id="iCopy">${icon("copy")} Promptlarni nusxalash (20 tadan)</button><button class="btn sm ${have < P.items.length ? "gold" : "ghost"}" id="iAuto" title="Google Flow orqali hamma qahramonlarning rasmlari o'zi yaratiladi va har biri o'z joyiga tushadi">${icon("sparkle")} Rasmlarni yaratish (Flow)</button><button class="btn sm ghost" id="iGen">${icon("sparkle")} API bilan yaratish</button><button class="btn sm ghost" id="iFree" title="Google hisobi va kalit kerak emas. Bepul xizmat: har 45 soniyada 1 ta rasm — navbat bilan o'zi yaratiladi. Qayta bosilsa to'xtaydi.">${icon("sparkle")} Bepul rasm (ro'yxatsiz)</button><button class="btn sm ghost" id="iGpt" title="Rasmlarni ChatGPT'ning o'zida chizdirish uchun master prompt (20 tadan)">${icon("ext")} ChatGPT'da chizdirish</button><button class="btn sm ghost" id="iFlow">${icon("sparkle")} Google Flow</button>
        <button class="btn sm ghost" id="iFiles">${icon("image")} ${mode === "real" ? "Rasm/video tanlash" : "Rasmlarni tanlash"}</button><button class="btn sm ghost" id="iFolder">${icon("folder")} Papkadan (1.png…)</button></div></div>
        ${mode === "real" ? `<div class="box row wrap" style="max-width:1200px;margin:0 auto 10px;gap:8px;align-items:center"><b>Haqiqiy rasm ekranda necha soniya tursin</b><div class="seg" id="iPop">${[0, 2, 3, 4, 5, 6, 8, 10].map(v => `<button data-v="${v}" class="${(P.settings.pop || 0) === v ? "on" : ""}">${v ? v + " s" : "Avvalgidek"}</button>`).join("")}</div><span class="faint">Uzaytirilsa, video ham shuncha uzayadi.</span></div>` : ""}
        <div class="err-msg" id="iErr"></div>
        <div class="frame-grid">${P.items.map((x, i) => { const u = x[f]; return `<div class="fcard${i === target ? " target" : ""}" data-mi="${i}"><div class="fimg${mode === "sil" ? " sil" : ""}">${u ? (isVid(u) ? `<video src="${esc(u)}" muted preload="metadata"></video>` : `<img src="${esc(u)}" alt="">`) : `<span>${i + 1}</span>`}</div>
          <div class="fmeta"><b>${i + 1}. ${esc(x.name)}</b> · ${x.h} m</div><div class="row"><button class="btn xs" data-mcp="${i}">${icon("copy")} Prompt</button><button class="btn xs" data-mpaste="${i}">${icon("paste")} ${t("Qo'yish")}</button>${u ? `<button class="btn xs" data-mrm="${i}">${icon("x")}</button>` : ""}</div></div>`; }).join("")}</div></div>${foot("list", "render", "Ko'rishga o'tish")}`;
      body.querySelectorAll("[data-go2]").forEach(b => { b.onclick = () => go(b.dataset.go2); });
      paintIcons(body);
      renderFlowRunLine(body.querySelector(".qpage"), { project: flowProject(), onOpen: openAutoFlow });
      document.querySelectorAll(".webpanel [data-wq]").forEach(q => { const i = +q.dataset.wq; q.classList.toggle("on", i === target); q.classList.toggle("done", !!P.items[i]?.[F()]); });
    };
    const pr = x => (mode === "real" ? mw.mnPromptReal : mw.mnPrompt)({ en: x.en || x.name, shape: x.shape, view: x.view, kind: x.kind });
    const setImg = (i, url) => { P.items[i][F()] = url; save(); target = P.items.findIndex(x => !x[F()]); render(); };
    // Videora: rasmlarni ChatGPT'ning o'zida chizdirish — master prompt (bitta suhbatga 20 ta rasm)
    async function gptMaster() {
      if (!P.items.length) return toast("Avval ro'yxatni yarating.", true);
      try { await loadMonster(); } catch (er) { return toast(errorText(er), true); }
      if (!mw.mnxMaster) return toast("Bu imkoniyat Monster dvigatelida topilmadi.", true);
      sync(P, [], []);
      let kind = mode === "real" ? "real" : "sil", blk = 0;
      const nb = Math.ceil(P.items.length / 20), txt = () => mw.mnxMaster(kind, blk);
      await modal(`<h3>ChatGPT'da chizdirish</h3><p class="muted">Promptni nusxalab ChatGPT'ga joylang. U har javobda bitta rasm chizadi, siz «keyingi» deb yozasiz. Rasmlarni 1, 2, 3… nomi bilan saqlab, «Papkadan» yoki «Rasmlarni tanlash» bilan qo'ying. Bitta suhbatga 20 ta rasm.</p>
        <div class="row wrap" style="gap:10px;margin:10px 0"><label class="field">Qaysi rasmlar<select class="input" id="gxKind"><option value="sil" ${kind === "sil" ? "selected" : ""}>Siluet rasmlar (yashil fonda)</option><option value="real" ${kind === "real" ? "selected" : ""}>Haqiqiy rasmlar (ramka uchun)</option></select></label>
        <label class="field">Qaysi qismi<select class="input" id="gxBlk">${[...Array(nb)].map((_, i) => `<option value="${i}">${i * 20 + 1}–${Math.min(P.items.length, i * 20 + 20)}-rasmlar</option>`).join("")}</select></label></div>
        <div class="row wrap" style="gap:8px"><button class="btn gold" id="gxGo">${icon("copy")} Nusxalash va ChatGPT'ni ochish</button><button class="btn" id="gxCopy">${icon("copy")} Faqat nusxalash</button><button class="btn ghost" id="gxSee">Promptni ko'rish</button></div>
        <pre id="gxPre" hidden style="max-height:260px;overflow:auto;white-space:pre-wrap;font-size:12px;margin-top:10px"></pre>`, [{ v: "ok", l: t("Yopish") }], cc => {
        cc.onchange = ev => { if (ev.target.id === "gxKind") kind = ev.target.value; if (ev.target.id === "gxBlk") blk = +ev.target.value; const pre = cc.querySelector("#gxPre"); if (!pre.hidden) pre.textContent = txt(); };
        cc.onclick = ev => {
          if (ev.target.closest("#gxCopy")) copyText(txt());
          if (ev.target.closest("#gxGo")) { copyText(txt()); turon.shell.open("https://chatgpt.com/"); }
          if (ev.target.closest("#gxSee")) { const pre = cc.querySelector("#gxPre"); pre.hidden = !pre.hidden; if (!pre.hidden) pre.textContent = txt(); }
        };
      });
    }
    // Rasmlarni avtomatik yaratish — Stickman bo'limidagi Flow (kengaytma) oynasi bilan bir xil.
    // Siluetlar 9:16 (yashil fon), haqiqiy rasmlar 16:9; har bir tayyor rasm o'z qahramoniga tushadi.
    let flowField = F(), flowMode = mode;
    const flowProject = () => ({ id: P.id, name: P.name, topic: "monster", aspect: flowMode === "real" ? "16:9" : "9:16" });
    async function openAutoFlow() {
      if (!P.items.length) return toast("Avval ro'yxatni yarating.", true);
      try { await loadMonster(); } catch (er) { return toast(errorText(er), true); }
      flowField = F(); flowMode = mode;
      const field = flowField, prompts = P.items.map(x => pr(x));
      document.querySelector(".webpanel")?.remove(); body.classList.remove("with-panel");
      openFlowDialog({ project: flowProject(), save,
        allLines: () => P.items.map((x, i) => ({ idx: i, ln: { id: "m" + (i + 1), prompt: prompts[i], text: x.en || x.name, get image() { return x[field] || null; } } })),
        onUpdateFrame: (idx, url) => {
          const it = P.items[idx]; if (!it) return;
          it[field] = url; save();
          if (body.isConnected && P.step === "images" && F() === field) { target = P.items.findIndex(x => !x[field]); render(); }
        } });
    }
    render();
    const offA = turon.flow.onImage(({ url }) => setImg(target >= 0 ? target : 0, url));
    const offB = turon.flow.onImageUrl(async ({ url }) => { try { const r = await turon.media.fromUrl(P.id, url); setImg(target >= 0 ? target : 0, r.url); } catch (er) { toast(errorText(er), true); } });
    body.onclick = async e => {
      const tg = e.target;
      const md = tg.closest("#iMode button"); if (md) { mode = md.dataset.v; P.imgMode = mode; save(); target = P.items.findIndex(x => !x[F()]); document.querySelector(".webpanel")?.remove(); body.classList.remove("with-panel"); return render(); }
      const pp = tg.closest("#iPop button"); if (pp) { P.settings.pop = +pp.dataset.v; save(); $$("#iPop button").forEach(b => b.classList.toggle("on", b === pp)); return; }
      const c = tg.closest("[data-mi]"); if (c && !tg.closest("button")) { target = +c.dataset.mi; render(); }
      const cp = tg.closest("[data-mcp]"); if (cp) copyText(pr(P.items[+cp.dataset.mcp]));
      const rm = tg.closest("[data-mrm]"); if (rm) { P.items[+rm.dataset.mrm][F()] = null; save(); render(); }
      if (tg.closest("#iCopy")) {
        const blocks = []; for (let i = 0; i < P.items.length; i += 20) blocks.push(P.items.slice(i, i + 20).map((x, k) => `${i + k + 1}. ${pr(x)}`).join("\n\n"));
        if (blocks.length === 1) copyText(blocks[0]);
        else modal(`<h3>Promptlar — ${blocks.length} blok</h3>${blocks.map((b, k) => `<button class="btn" data-blk="${k}" style="margin:4px">${icon("copy")} ${k * 20 + 1}–${Math.min(P.items.length, k * 20 + 20)}</button>`).join("")}`, [{ v: "ok", l: t("Yopish") }], cc => { cc.onclick = ev => { const b = ev.target.closest("[data-blk]"); if (b) copyText(blocks[+b.dataset.blk]); }; });
      }
      if (tg.closest("#iAuto")) return openAutoFlow();
      if (tg.closest("#iGpt")) return gptMaster();
      if (tg.closest("#iFree")) {
        if (freeRun) { freeRun.stop = true; return; }
        const f = F(), jobs = P.items.map((x, n) => ({ n, prompt: pr(x), ratio: mode === "real" ? "16:9" : "9:16", name: `bepul-${mode === "real" ? "real" : "siluet"}-${n + 1}` })).filter(j => !P.items[j.n][f]);
        if (!jobs.length) return toast("Hammasida rasm bor. Almashtirish uchun avval ✕ bilan olib tashlang.");
        freeRun = { stop: false }; const run = freeRun, btn = tg.closest("#iFree"), label = btn.innerHTML;
        toast(`${jobs.length} ta rasm navbat bilan yaratiladi (har biri ~45 s). Qayta bosilsa to'xtaydi.`);
        try {
          const r = await runFree({ projectId: P.id, jobs, isStopped: () => run.stop, onEach: (n, url) => { P.items[n][f] = url; save(); const card = body.querySelector(`[data-mi="${n}"]`); if (!card) return; render(); },
            onStatus: txt => { const b = body.querySelector("#iFree"); if (b) b.innerHTML = `<span class="spin"></span> ${txt} · To'xtatish`; } });
          target = P.items.findIndex(x => !x[f]); render();
          if (r.fail) $("#iErr").textContent = `${r.ok} ta rasm yaratildi, ${r.fail} ta xato: ${r.lastErr}`; else toast(run.stop ? `To'xtatildi — ${r.ok} ta rasm tayyor` : r.ok + " ta rasm yaratildi");
        } finally { freeRun = null; const b = body.querySelector("#iFree"); if (b) b.innerHTML = label; }
        return;
      }
      if (tg.closest("#iGen")) {
        const f = F(), jobs = P.items.map((x, n) => ({ n, prompt: pr(x), ratio: mode === "real" ? "16:9" : "9:16", name: `${mode === "real" ? "real" : "siluet"}-${n + 1}` })).filter(j => !P.items[j.n][f]);
        if (!jobs.length) return toast("Hammasida rasm bor. Almashtirish uchun avval ✕ bilan olib tashlang.");
        const r = await generateImages({ projectId: P.id, settings: S(), jobs, onEach: (n, url) => { P.items[n][f] = url; save(); } });
        target = P.items.findIndex(x => !x[f]); render();
        if (r.fail) $("#iErr").textContent = `${r.ok} ta rasm yaratildi, ${r.fail} ta xato: ${r.lastErr}`; else toast(r.ok + " ta rasm yaratildi");
      }
      const mp = tg.closest("[data-mpaste]");
      if (mp) { const i = +mp.dataset.mpaste; try { for (const it of await navigator.clipboard.read()) { const ty = it.types.find(x => x.startsWith("image/")); if (ty) { const r = await turon.media.save(P.id, (mode === "real" ? "real" : "sil") + ".png", await (await it.getType(ty)).arrayBuffer()); return setImg(i, r.url); } }
        const txt = (await navigator.clipboard.readText()).trim(); if (/^https?:/.test(txt)) { const r = await turon.media.fromUrl(P.id, txt); return setImg(i, r.url); } toast("Buferda rasm yo'q", true); } catch (er) { toast(errorText(er), true); } }
      if (tg.closest("#iFiles") || tg.closest("#iFolder")) {
        try {
          const kind = mode === "real" ? "visual" : "image";
          const files = tg.closest("#iFolder") ? await turon.media.folder(P.id, kind) : await turon.media.import(P.id, kind, true); if (!files.length) return;
          const f = F(), byNum = files.every(x => x.n >= 1 && x.n <= P.items.length); let k = target >= 0 ? target : 0;
          files.forEach(x => { const i = byNum ? x.n - 1 : k++; if (i < P.items.length) P.items[i][f] = x.url; }); save(); target = P.items.findIndex(x => !x[f]); render(); toast(files.length + " ta fayl qo'yildi");
        } catch (er) { toast(errorText(er), true); }
      }
      if (tg.closest("#iFlow")) {
        turon.flow.target(P.id); document.querySelector(".webpanel")?.remove();
        const el = document.createElement("aside"); el.className = "webpanel";
        el.innerHTML = `<div class="wp-head"><b>Google Flow</b><span class="wp-hint">Promptni bosing (nusxalanadi) → Flow'da yarating → yuklab oling: rasm belgilangan qahramonga tushadi</span><button class="icon-btn" data-wclose>${icon("x")}</button></div>
          <div class="wp-body"><div class="wp-side"><div class="wp-prompts">${P.items.map((x, i) => `<div class="wp-q${i === target ? " on" : ""}${x[F()] ? " done" : ""}" data-wq="${i}"><b>${i + 1}</b><span>${esc(x.name)} · ${x.h} m</span></div>`).join("")}</div></div>
          <webview src="https://labs.google/fx/tools/flow" partition="persist:flow"></webview></div>`;
        document.body.appendChild(el); body.classList.add("with-panel");
        el.onclick = ev => { if (ev.target.closest("[data-wclose]")) { el.remove(); body.classList.remove("with-panel"); return; } const w = ev.target.closest("[data-wq]"); if (w) { target = +w.dataset.wq; el.querySelectorAll(".wp-q").forEach(z => z.classList.toggle("on", z === w)); copyText(pr(P.items[target])); render(); } };
      }
    };
    return () => { offA(); offB(); document.querySelector(".webpanel")?.remove(); body.classList.remove("with-panel"); };
  }

  function stRender(body) {
    body.innerHTML = `<div class="studio-loading"><span class="spin"></span> Monster dvigateli yuklanmoqda…</div>`;
    let alive = true, stop = () => {};
    Promise.all([loadMonster(), loadKit(), loadImgs(), loadPops(), loadExtra()]).then(() => { if (alive) stop = mount(body); }).catch(er => { body.innerHTML = `<div class="empty-state box"><h3>${esc(errorText(er))}</h3></div>`; });
    return () => { alive = false; stop(); };
  }
  function mount(body) {
    const L = P.look, M9 = m9(P); sync(P, imgs, pops, ex());
    let plan = mw.mnPlan(), tNow = 0, playing = false, raf = 0, wall0 = 0, t0 = 0, actx = null, src = null, mixBuf = null;
    const musics = kitItems("music");
    body.innerHTML = `<div class="story-studio"><main class="center"><div class="stage-wrap" id="stageWrap"><div class="stage" id="stage"><canvas id="cv"></canvas></div></div>
      <div class="transport"><span class="time"><b id="tNow"></b> / <span id="tAll"></span></span><div class="tp-mid"><button class="play" id="pPlay">${icon("play")}</button></div><span></span></div>
      <div class="progress-row"><input type="range" id="pSeek" min="0" max="1000" value="0"></div></main>
      <aside class="props"><div class="p-head"><div><h3>Sozlamalar</h3><p>${P.items.length} qahramon${P.items.some(x => x.real) ? ` · ${P.items.filter(x => x.real).length} haqiqiy rasm` : ""}</p></div></div>
      <div class="p-sec"><h4>Har bir qahramonga vaqt</h4><div class="seg full" id="rPer">${[4, 5, 6, 8, 10].map(n => `<button data-v="${n}" class="${P.settings.per === n ? "on" : ""}">${n} s</button>`).join("")}</div></div>
      <div class="p-sec"><h4>Ko'rinish</h4>
        <div class="field"><label>Figuralar kattaligi</label><select class="input" id="r9Big">${[[3, "Avvalgidek (mayda)"], [1.5, "Katta"], [1.2, "Juda katta (gigant)"]].map(([v, l]) => `<option value="${v}" ${M9.big === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
        <div class="field"><label>Yozuvlar kattaligi</label><select class="input" id="r9Tf">${[[1, "Avvalgidek"], [1.4, "Katta"], [1.8, "Juda katta"]].map(([v, l]) => `<option value="${v}" ${M9.tf === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
        <div class="p-row"><label>Yozuv terilib chiqsin (klaviatura ovozi bilan)</label><button class="switch${M9.key ? " on" : ""}" data-m9="key"></button></div>
        <div class="p-row"><label>Nom ustida davlat bayrog'i</label><button class="switch${M9.flag ? " on" : ""}" data-m9="flag"></button></div>
        <div class="p-row"><label>Boshida huk (personajlar birma-bir chiqadi)</label><button class="switch${M9.hook ? " on" : ""}" data-m9="hook"></button></div>
        <div class="field"><label>Huk yozuvi</label><input class="input" id="r9Htxt" maxlength="40" value="${esc(M9.htxt)}"></div></div>
      <div class="p-sec"><h4>Fon</h4><div class="row wrap" style="gap:6px"><button class="btn sm" id="rBg">${icon("image")} O'z fonimni yuklash</button>${L.bgImg ? `<button class="btn sm ghost" id="rBgX">${icon("x")} Standart osmon</button>` : ""}</div></div>
      <div class="p-sec"><h4>Fon musiqasi</h4><select class="input" id="rMus"><option value="none">Musiqasiz</option>${L.ownMusic ? `<option value="own" ${L.music === "own" ? "selected" : ""}>🎵 O'z musiqangiz: ${esc(L.ownMusicName || "fayl")}</option>` : ""}${musics.map(x => `<option value="${x.id}" ${L.music === x.id ? "selected" : ""}>${esc(x.label)}</option>`).join("")}</select>
        <div class="slider"><input type="range" id="rVol" min="0" max="100" value="${L.musVol}"><output>${L.musVol}%</output></div><div class="row wrap" style="gap:6px"><button class="btn sm" id="rMusP">${icon("play")} Eshitish</button><button class="btn sm" id="rOwnMus">${icon("upload")} O'z musiqamni yuklash</button>${L.ownMusic ? `<button class="btn sm ghost" id="rOwnMusX">${icon("x")} O'z musiqamni o'chirish</button>` : ""}</div></div>
      <div class="p-sec"><div class="p-row"><label>Ovozli izoh (yorliq chiqqanda diktor nom va bo'yni aytadi — Gemini ovozi)</label><button class="switch${L.narr ? " on" : ""}" id="rNarr"></button></div>
        <select class="input" id="rNarrV" ${L.narr ? "" : "hidden"}>${VOICES.map(([v, l]) => `<option value="${v}" ${(L.narrVoice || "Charon") === v ? "selected" : ""}>${v} — ${esc(l)}</option>`).join("")}</select></div>
      <div class="p-sec"><h4>Kanal nomi (yerda, xira)</h4><input class="input" id="rChan" value="${esc(L.chan)}"></div>
      <div class="p-sec"><div class="p-row"><label>Boshida sarlavha</label><button class="switch${L.titleOn ? " on" : ""}" id="rTitle"></button></div></div>
      <div class="p-sec"><h4>Eksport</h4><div class="seg full" id="rQ">${Object.keys(QUALITIES).map(q => `<button data-v="${q}" class="${P.export.quality === q ? "on" : ""}">${q}</button>`).join("")}</div>
        <button class="btn gold wide" id="rExp" style="margin-top:8px">${icon("download")} MP4 yaratish</button></div>
      <div class="p-sec"><h4>Muqova (obloshka) — 1280×720</h4><input class="input" id="r9Tt" maxlength="60" value="${esc(M9.ttxt)}" placeholder="Muqova yozuvi (ixtiyoriy): WHO IS THE BIGGEST?">
        <canvas id="rThumb" width="1280" height="720" style="width:100%;height:auto;border-radius:8px;display:block;margin-top:8px"></canvas>
        <div class="row wrap" style="gap:6px;margin-top:6px"><button class="btn sm" id="rThNew">🎲 Boshqa variant</button><button class="btn sm gold" id="rCover">${icon("image")} Muqovani saqlash (PNG)</button></div></div></aside></div>${foot("images", "seo", "SEO'ga o'tish")}`;
    body.querySelectorAll("[data-go2]").forEach(b => { b.onclick = () => go(b.dataset.go2); });
    const cv = $("#cv"), g = cv.getContext("2d"); let surf = null;
    const fit = () => { const r = $("#stageWrap").getBoundingClientRect(), sc = Math.min((r.width - 24) / 1920, (r.height - 20) / 1080), w = Math.floor(1920 * sc), h = Math.floor(1080 * sc); $("#stage").style.width = w + "px"; $("#stage").style.height = h + "px"; cv.width = w; cv.height = h; surf = mw.document.createElement("canvas"); surf.width = w; surf.height = h; draw(); };
    function vidLive(tt) {
      const a = mw.mnPopActive ? mw.mnPopActive(tt) : [], on = a.map(z => z.v);
      mw.MN.list.forEach(x => { if (x._pop?.vid && !on.includes(x._pop.el) && !x._pop.el.paused) try { x._pop.el.pause(); } catch {} });
      a.forEach(z => { const want = z.s % Math.max(.1, z.d - .05); if (!playing) { if (Math.abs(z.v.currentTime - want) > .05) z.v.currentTime = want; return; } if (Math.abs(z.v.currentTime - want) > .35) z.v.currentTime = want; if (z.v.paused) z.v.play().catch(() => {}); });
    }
    function draw() { if (!surf) return; vidLive(tNow); mw.mnFrame(surf.getContext("2d"), tNow, surf.width, surf.height); g.drawImage(surf, 0, 0); $("#tNow").textContent = fmt(tNow); $("#tAll").textContent = fmt(plan.T, false); $("#pSeek").value = Math.round(tNow / plan.T * 1000); }
    const changed = () => { sync(P, imgs, pops, ex()); plan = mw.mnPlan(); mixBuf = null; save(); draw(); };
    // Ovozli izoh: har bir qahramon uchun «Nomi. 12 metr.» — dasturning Gemini ovozi bilan (Sozlamalardagi kalit),
    // tayyor ovozlar loyihada saqlanadi va faqat matn o'zgarganda qayta yoziladi.
    let narr = null;
    async function narrPrep(onStep = () => {}) {
      const en = /^eng/i.test(mw.MN.lang), voice = L.narrVoice || "Charon";
      const lines = P.items.map(x => x.name + ". " + String(Math.round(x.h * 100) / 100) + (en ? " meters." : " metr."));
      const key = voice + "|" + lines.join("\n");
      if (narr && narr.key === key) return narr;
      for (let i = 0; i < lines.length; i++) {
        const it = P.items[i];
        if (it.vo && it.vo.t === lines[i] && it.vo.v === voice) continue;
        onStep(`Ovozli izoh: ${i + 1}/${lines.length}`);
        const r = await turon.ai.tts({ model: models(S()).tts, text: lines[i], voice, style: `Clear, calm documentary narrator, in ${langName(P.settings.lang)} language`, projectId: P.id, name: `mn-ovoz-${i + 1}` });
        it.vo = { url: r.url, t: lines[i], v: voice }; save();
      }
      const AC = mw.OfflineAudioContext || mw.webkitOfflineAudioContext, dec = new AC(1, 1, 48000);
      const bufs = await Promise.all(P.items.map(async x => dec.decodeAudioData(await (await fetch(x.vo.url)).arrayBuffer())));
      const sr = bufs[0].sampleRate, gap = Math.round(sr * .05), len = bufs.reduce((s, b) => s + b.length + gap, 0);
      const all = new mw.AudioBuffer({ length: len, numberOfChannels: 1, sampleRate: sr }), out = all.getChannelData(0), segs = [];
      let o = 0; bufs.forEach(b => { out.set(b.getChannelData(0), o); segs.push([o / sr, (o + b.length) / sr]); o += b.length + gap; });
      return narr = { key, buf: all, segs };
    }
    const mix = async (onStep) => {
      if (mixBuf) return mixBuf;
      if (L.narr) {
        try { const n = await narrPrep(onStep); mw.MN.vbuf = n.buf; mw.MN.vseg = n.segs; mw.MN.narr = true; }
        catch (er) { toast("Ovozli izohni tayyorlab bo'lmadi: " + errorText(er), true); mw.MN.narr = false; mw.MN.vbuf = null; mw.MN.vseg = null; }
      }
      mw.MN.mix = null; mixBuf = await mw.mnMix(() => {});
      return mixBuf;
    };
    // Muqova (Videora): ro'yxatdagi personajlardan yig'iladi; «Boshqa variant» — boshqa joylashuv
    function thumbDraw(c = $("#rThumb")) {
      if (!c) return c;
      if (mw.MN9) Object.assign(mw.MN9, { ...m9(P), tv: mw.MN9.tv || 0 });
      try { if (mw.mn9Thumb) mw.mn9Thumb(c); else { c.width = 1280; c.height = 720; mw.mnFrame(c.getContext("2d"), plan.T * .7, 1280, 720); } } catch (er) { console.warn(er); }
      return c;
    }
    let ownAudio = null;
    const stopOwn = () => { try { ownAudio?.pause(); } catch {} ownAudio = null; };
    async function play() { if (tNow >= plan.T - .1) tNow = 0; actx = actx || new AudioContext(); await actx.resume(); const b = await mix(s => { const e = $("#tNow"); if (e) e.textContent = s; }); src?.stop(); if (b) { src = actx.createBufferSource(); src.buffer = b; src.connect(actx.destination); src.start(0, tNow); } playing = true; t0 = tNow; wall0 = performance.now(); $("#pPlay").innerHTML = icon("pause"); raf = requestAnimationFrame(loop); }
    function pause() { playing = false; cancelAnimationFrame(raf); try { src?.stop(); } catch {} mw.MN.list.forEach(x => { if (x._pop?.vid) try { x._pop.el.pause(); } catch {} }); $("#pPlay").innerHTML = icon("play"); }
    function loop(n) { if (!playing) return; tNow = Math.min(plan.T, t0 + (n - wall0) / 1000); draw(); if (tNow >= plan.T) return pause(); raf = requestAnimationFrame(loop); }
    body.onclick = async e => {
      const tg = e.target;
      if (tg.closest("#pPlay")) playing ? pause() : play();
      const pe = tg.closest("#rPer button"); if (pe) { P.settings.per = +pe.dataset.v; $$("#rPer button").forEach(x => x.classList.toggle("on", x === pe)); changed(); }
      if (tg.closest("#rTitle")) { L.titleOn = !L.titleOn; tg.closest("#rTitle").classList.toggle("on"); changed(); }
      const q = tg.closest("#rQ button"); if (q) { P.export.quality = q.dataset.v; $$("#rQ button").forEach(x => x.classList.toggle("on", x === q)); save(); }
      if (tg.closest("#rMusP")) { const b = tg.closest("#rMusP"); stopOwn(); if (b.classList.toggle("on")) { if (L.music === "own" && L.ownMusic) { ownAudio = new Audio(L.ownMusic); ownAudio.volume = L.musVol / 100; ownAudio.play().catch(() => {}); } else musicPreview(L.music); } else musicStop(); }
      const sw = tg.closest("[data-m9]"); if (sw) { const k = sw.dataset.m9; m9(P)[k] = !m9(P)[k]; sw.classList.toggle("on", m9(P)[k]); changed(); thumbDraw(); }
      if (tg.closest("#rNarr")) { L.narr = !L.narr; tg.closest("#rNarr").classList.toggle("on", L.narr); $("#rNarrV").hidden = !L.narr; changed(); if (L.narr) toast("Ovozli izoh birinchi «Ko'rish» yoki eksportda Gemini ovozi bilan tayyorlanadi (Sozlamalardagi kalit)."); }
      if (tg.closest("#rThNew")) { if (mw.MN9) mw.MN9.tv = (mw.MN9.tv || 0) + 1; thumbDraw(); }
      if (tg.closest("#rBg")) { try { const f = await turon.media.import(P.id, "image", false); if (f.length) { L.bgImg = f[0].url; save(); go("render"); } } catch (er) { toast(errorText(er), true); } return; }
      if (tg.closest("#rBgX")) { L.bgImg = null; save(); go("render"); return; }
      if (tg.closest("#rOwnMus")) { try { const f = await turon.media.import(P.id, "audio", false); if (f.length) { L.ownMusic = f[0].url; L.ownMusicName = String(f[0].name || "musiqa").slice(0, 60); L.music = "own"; save(); toast("O'z musiqangiz qo'yildi. Video uzunroq bo'lsa, musiqa takrorlanadi."); go("render"); } } catch (er) { toast(errorText(er), true); } return; }
      if (tg.closest("#rOwnMusX")) { stopOwn(); L.ownMusic = null; L.ownMusicName = ""; if (L.music === "own") L.music = "none"; if (mw.MNX) { mw.MNX.file = null; mw.MNX.buf = null; } save(); go("render"); return; }
      if (tg.closest("#rCover")) {
        const c = thumbDraw(document.createElement("canvas"));
        const blob = await new Promise(ok => c.toBlob(ok, "image/png")); const r = await turon.media.save(P.id, "muqova.png", await blob.arrayBuffer());
        toast("Muqova loyiha papkasiga saqlandi"); window.open(r.url);
      }
      if (tg.closest("#rExp")) {
        pause(); const ctrl = new AbortController(), m = $("#modal"), card = $("#modalCard");
        card.innerHTML = `<h3>Video tayyorlanmoqda</h3><p class="muted" id="exStep">Boshlanmoqda…</p><div class="progress"><i id="exBar"></i></div><div class="modal-actions"><button class="btn ghost" id="exCancel">${t("Bekor qilish")}</button></div>`;
        m.hidden = false; m.onclick = null; $("#exCancel").onclick = () => ctrl.abort();
        try {
          const r = await exportVideo(P, null, { signal: ctrl.signal, onProgress: (st, p) => { const a = $("#exStep"), b = $("#exBar"); if (a) a.textContent = st; if (b) b.style.width = Math.round(p * 100) + "%"; },
            eng: { plan: { total: plan.T }, prepare: async () => {}, draw: async (c, tt) => { if (mw.mnPrep) await mw.mnPrep(tt); drawTo(c, tt); }, audio: async () => { const b = await mix(s => { const a = $("#exStep"); if (a) a.textContent = s; }); if (!b) return null; return wavFrom(b, plan.T); } } });
          m.hidden = true;
          if (r) { const v = await modal(`<h3>${t("Video tayyor!")}</h3><p class="muted">${esc(r.target)}</p>`, [{ v: "ok", l: t("Yopish"), cls: "ghost" }, { v: "show", l: t("Papkada ko'rsatish"), cls: "gold" }]); if (v === "show") turon.shell.show(r.target); }
        } catch (er) { m.hidden = true; if (er?.name !== "AbortError") toast("Eksport xatosi: " + errorText(er), true); }
      }
    };
    // eksportda: kit canvas (quiz dvigateli hujjati) o'rniga monster dvigatelida chizib, ko'chirish
    let big = null;
    function drawTo(c, tt) { if (!big || big.width !== c.width) { big = mw.document.createElement("canvas"); big.width = c.width; big.height = c.height; } mw.mnFrame(big.getContext("2d"), tt, big.width, big.height); const x = c.getContext("2d"); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(big, 0, 0); }
    body.oninput = e => {
      const tg = e.target;
      if (tg.id === "pSeek") { if (playing) pause(); tNow = +tg.value / 1000 * plan.T; draw(); }
      if (tg.id === "rVol") { L.musVol = +tg.value; tg.nextElementSibling.textContent = tg.value + "%"; changed(); }
      if (tg.id === "rChan") { L.chan = tg.value; changed(); }
      if (tg.id === "r9Htxt") { m9(P).htxt = tg.value; changed(); }
      if (tg.id === "r9Tt") { m9(P).ttxt = tg.value; save(); thumbDraw(); }
    };
    body.onchange = e => {
      if (e.target.id === "rMus") { L.music = e.target.value; musicStop(); stopOwn(); changed(); }
      if (e.target.id === "rNarrV") { L.narrVoice = e.target.value; changed(); }
      if (e.target.id === "r9Big") { m9(P).big = +e.target.value; changed(); thumbDraw(); }
      if (e.target.id === "r9Tf") { m9(P).tf = +e.target.value; changed(); thumbDraw(); }
    };
    const ro = new ResizeObserver(fit); ro.observe($("#stageWrap"));
    setTimeout(() => thumbDraw(), 0);
    return () => { pause(); musicStop(); stopOwn(); ro.disconnect(); try { actx?.close(); } catch {} };
  }

  function stSeo(body) {
    const y = P.yt || {};
    const tags = Array.isArray(y.tags) ? y.tags.join(", ") : y.tags || "";
    body.innerHTML = `<div class="qpage"><div class="box stack" style="max-width:1000px;margin:0 auto"><div class="row" style="justify-content:space-between"><h3 style="margin:0">YouTube SEO</h3><div class="row"><button class="btn" id="yExt">${icon("ext")} Tashqi AI orqali</button><button class="btn gold" id="yGen">${icon("sparkle")} AI bilan yozish</button></div></div><div class="err-msg" id="yErr"></div>
      ${P.yt ? "" : '<p class="faint" style="margin:0">SEO matnlari ro\'yxat bilan birga AI yozib beradi.</p>'}
      <div class="field"><label>Sarlavha</label><div class="row"><input class="input grow" id="yT" value="${esc(y.title || "")}"><button class="btn sm" data-yc="yT">${icon("copy")}</button></div></div>
      <div class="field"><label>Tavsif</label><textarea class="input" id="yD" rows="9">${esc(y.description || "")}</textarea><button class="btn sm" data-yc="yD" style="align-self:flex-start">${icon("copy")} Nusxalash</button></div>
      <div class="field"><label>Teglar</label><div class="row"><input class="input grow" id="yG" value="${esc(tags)}"><button class="btn sm" data-yc="yG">${icon("copy")}</button></div></div></div></div>${foot("render", null)}`;
    body.oninput = e => { P.yt = { title: $("#yT").value, description: $("#yD").value, tags: $("#yG").value }; save(); };
    const seoPrompt = () => `Write YouTube SEO in ${langName(P.settings.lang)} for a "size comparison" video: dark silhouettes from the smallest to the largest. Video title idea: ${P.name}. Items: ${P.items.map(x => `${x.name} (${x.h} m)`).join(", ")}.\nReturn only JSON {"title":"max 70 chars, clickable","description":"hook + list of items with heights + call to subscribe","tags":"comma separated, 15-25 tags"}`;
    const applySeo = txt => { const j = JSONof(txt); P.yt = { title: j.title || "", description: j.description || "", tags: Array.isArray(j.tags) ? j.tags.join(", ") : j.tags || "" }; save(); stSeo(body); paintIcons(body); return true; };
    body.onclick = async e => {
      const c = e.target.closest("[data-yc]"); if (c) copyText($("#" + c.dataset.yc).value);
      if (e.target.closest("#yExt")) externalAI({ title: "SEO'ni tashqi AI'da yozish", blocks: [{ label: "SEO", text: seoPrompt() }], placeholder: "AI javobini (JSON) shu yerga qo'ying", apply: applySeo });
      if (e.target.closest("#yGen")) { const b = e.target.closest("#yGen"); b.innerHTML = '<span class="spin"></span>'; try { applySeo(await turon.ai.text({ ...textModel(S()), json: true, prompt: seoPrompt() })); } catch (er) { $("#yErr").textContent = errorText(er); b.innerHTML = icon("sparkle") + " AI bilan yozish"; } }
    };
  }

  loadMonster().then(() => go(STEPS.some(s => s[0] === P.step) ? P.step : "topic")).catch(er => toast(errorText(er), true));
  return () => { if (cleanupStep) cleanupStep(); turon.projects.save(P); };
}
