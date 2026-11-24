// Tayyor montaj — yangi bo'lim: foydalanuvchi tayyor rasmlar va tayyor ovozni yuklaydi, dastur ularni
// bir-biriga moslab, subtitr va o'tish effektlari bilan video qilib beradi.
// 1 Materiallar → 2 Montaj (ko'rish, uslublar, eksport). Boshqa bo'limlarning kodi faqat import qilinadi, o'zgartirilmaydi.
import { $, esc, icon, uid, toast, errorText, debounce, modal, fmt, paintIcons } from "../ui.js";
import { textModel } from "../data.js";
import { t } from "../i18n.js";
import { loadKit, K } from "../quiz/oldkit.js";
import { loadBuffer, wavFrom } from "../quiz/audio.js";
import { exportVideo, exportSize, QUALITIES } from "../quiz/export.js";
import { SUB_STYLES, SUB_POS, TRANSITIONS, FITS, FONTS, defaultLook, sentencesOf, buildTiming, drawFrame, loadFonts } from "./engine.js";

const STEPS = [["material", "Materiallar"], ["studio", "Montaj"]];
const GAP = 0.35;   // ikki ovoz fayli orasidagi sukut (s)

export function newMontajProject() {
  return { id: uid(), version: 1, kind: "montaj", template: "montaj", name: "Tayyor montaj", step: "material",
    settings: { ratio: "16:9", lang: "uz" }, images: [], voices: [], text: "", audio: null, timing: null,
    look: defaultLook(), export: { quality: "1080p" } };
}

const natural = (a, b) => String(a.name).localeCompare(String(b.name), undefined, { numeric: true, sensitivity: "base" });
const voiceKey = P => P.voices.map(v => v.url).join("|");

export function openMontaj(view, P, ctx) {
  P.look = { ...defaultLook(), ...(P.look || {}) };
  P.images = P.images || []; P.voices = P.voices || []; P.export = P.export || { quality: "1080p" };
  let cleanupStep = null, saving = 0;
  const S = () => ctx.settings();
  const save = debounce(async () => { const my = ++saving; status(t("Saqlanmoqda…"), true); try { await turon.projects.save(P); if (my === saving) status(t("Saqlandi")); } catch (e) { toast(errorText(e), true); } }, 400);
  view.innerHTML = `<div class="qflow"><header class="qtop">
      <div class="qtop-left"><button class="btn sm ghost" id="mjBack">${icon("chevL")} ${t("Bosh sahifa")}</button>
        <div class="crumb"><span class="crumb-topic">Tayyor montaj</span><input class="crumb-name" id="mjName" value="${esc(P.name)}" spellcheck="false"></div></div>
      <nav class="steps" id="mjSteps"></nav><div class="qtop-right"><span class="saved" id="mjSaved">${icon("check")} ${t("Saqlandi")}</span></div></header>
    <div class="qbody" id="mjBody"></div></div>`;
  function status(txt, busy) { const s = $("#mjSaved"); if (s) s.innerHTML = (busy ? '<span class="spin"></span> ' : icon("check")) + esc(txt); }
  $("#mjBack").onclick = async () => { await turon.projects.save(P); ctx.exit(); };
  $("#mjName").oninput = e => { P.name = e.target.value.trim() || "Tayyor montaj"; save(); };
  const ready = () => P.images.length > 0 && P.voices.length > 0 && P.timing && P.audio?.key === voiceKey(P);
  function renderSteps() {
    const cur = STEPS.findIndex(s => s[0] === P.step);
    $("#mjSteps").innerHTML = STEPS.map(([id, l], i) => `<button class="step${id === P.step ? " on" : ""}${i < cur ? " done" : ""}" data-st="${id}" ${id === "studio" && !ready() ? "disabled" : ""}><b>${i < cur ? "✓" : i + 1}</b>${l}</button>`).join("");
  }
  $("#mjSteps").onclick = e => { const b = e.target.closest("[data-st]"); if (b && !b.disabled) go(b.dataset.st); };
  function go(st) {
    if (st === "studio" && !ready()) st = "material";
    if (cleanupStep) { try { cleanupStep(); } catch {} cleanupStep = null; }
    P.step = st; save(); renderSteps();
    const body = $("#mjBody"); body.className = "qbody mj-body";
    cleanupStep = (st === "studio" ? stStudio : stMaterial)(body) || null;
    paintIcons(body);
  }

  /* ---------------- 1. Materiallar ---------------- */
  function stMaterial(body) {
    let busy = false;
    const render = () => {
      const vTotal = P.voices.reduce((a, v) => a + (v.dur || 0), 0);
      body.innerHTML = `<div class="mj-page">
        <div class="mj-intro"><h2>Tayyor rasm va ovozdan video</h2><p class="muted">Rasmlaringiz va ovozingizni (ElevenLabs, Google AI Studio yoki o'zingiz yozgan) qo'ying — dastur ularni bir-biriga moslab, subtitr va o'tish effektlari bilan video qilib beradi.</p></div>
        <div class="box stack mj-sec"><div class="row" style="justify-content:space-between"><b>Video formati</b>
          <div class="seg" id="mjRatio"><button data-v="16:9" class="${P.settings.ratio === "16:9" ? "on" : ""}">16:9 · YouTube</button><button data-v="9:16" class="${P.settings.ratio === "9:16" ? "on" : ""}">9:16 · Shorts / Reels</button></div></div></div>
        <div class="box stack mj-sec"><div class="row" style="justify-content:space-between"><b>1. Rasmlar <span class="muted">· ${P.images.length} ta</span></b>
          <div class="row"><button class="btn sm gold" id="mjImg">${icon("image")} Rasmlarni tanlash</button>${P.images.length ? `<button class="btn sm ghost" id="mjImgClr">${icon("trash")} Hammasini olib tashlash</button>` : ""}</div></div>
          <p class="faint" style="margin:0">Rasmlar videoda shu tartibda chiqadi. Fayl nomidagi raqam bo'yicha avtomatik tartiblanadi (1.jpg, 2.jpg …). ‹ › bilan joyini o'zgartirish mumkin.</p>
          ${P.images.length ? `<div class="mj-imgs">${P.images.map((im, i) => `<div class="mj-img"><img src="${esc(im.url)}" alt=""><span class="mj-n">${i + 1}</span>
            <div class="mj-acts"><button class="icon-btn sm" data-mv="${i}|-1" ${i ? "" : "disabled"} title="Oldinga">${icon("chevL")}</button><button class="icon-btn sm" data-mv="${i}|1" ${i < P.images.length - 1 ? "" : "disabled"} title="Keyinga">${icon("chevR")}</button><button class="icon-btn sm" data-rmi="${i}" title="Olib tashlash">${icon("x")}</button></div></div>`).join("")}</div>` : `<div class="mj-empty">Hali rasm yo'q</div>`}</div>
        <div class="box stack mj-sec"><div class="row" style="justify-content:space-between"><b>2. Ovoz <span class="muted">· ${P.voices.length} ta fayl${vTotal ? " · " + fmt(vTotal, false) : ""}</span></b>
          <button class="btn sm gold" id="mjVoice">${icon("upload")} Ovoz fayllarini tanlash</button></div>
          <p class="faint" style="margin:0">Bitta umumiy fayl yoki bir nechta fayl (ketma-ket o'ynaladi). Fayllar soni rasmlar soniga teng bo'lsa — har bir rasm o'z ovozi bilan chiqadi.</p>
          ${P.voices.length ? `<div class="mj-voices">${P.voices.map((v, i) => `<div class="mj-voice"><span class="qnum">${i + 1}</span><span class="mj-vn">${esc(v.name)}</span><span class="muted">${v.dur ? fmt(v.dur, false) : ""}</span>
            <button class="icon-btn sm" data-vplay="${i}">${icon("play")}</button><button class="icon-btn sm" data-vmv="${i}|-1" ${i ? "" : "disabled"} title="Yuqoriga">↑</button><button class="icon-btn sm" data-rmv="${i}">${icon("x")}</button></div>`).join("")}</div>` : `<div class="mj-empty">Hali ovoz yo'q</div>`}</div>
        <div class="box stack mj-sec"><div class="row" style="justify-content:space-between"><b>3. Subtitr matni <span class="muted">· ixtiyoriy</span></b>
          <button class="btn sm ghost" id="mjListen" ${P.voices.length ? "" : "disabled"}>${icon("sparkle")} Matnni ovozdan olish (Gemini)</button></div>
          <p class="faint" style="margin:0">Ovozni qaysi matndan yaratgan bo'lsangiz — o'shani qo'ying. Dastur gaplarni ovozdagi pauzalarga moslab, subtitrni aynan aytilgan paytda chiqaradi va rasmlarni gap chegarasida almashtiradi. Matn bo'lmasa, Gemini kaliti bilan ovozdan o'qib olinadi yoki video subtitrsiz bo'ladi.</p>
          <textarea class="input" id="mjText" rows="6" placeholder="Ovozdagi matn…">${esc(P.text || "")}</textarea><span class="faint" id="mjTextInfo">${sentencesOf(P.text).length ? sentencesOf(P.text).length + " ta gap" : ""}</span></div>
        <div class="err-msg" id="mjErr"></div></div>
        <footer class="qfoot"><div></div><div class="qfoot-msg" id="footMsg">${P.images.length && P.voices.length ? "" : "Rasm va ovoz qo'ying"}</div>
          <div><button class="btn gold" id="mjMake" ${P.images.length && P.voices.length ? "" : "disabled"}>${icon("sparkle")} Montaj qilish ${icon("chevR")}</button></div></footer>`;
      paintIcons(body);
    };
    render();
    let player = null;
    body.oninput = e => { if (e.target.id === "mjText") { P.text = e.target.value; P.timing = null; save(); const n = sentencesOf(P.text).length; const i = $("#mjTextInfo"); if (i) i.textContent = n ? n + " ta gap" : ""; renderSteps(); } };
    body.onclick = async e => {
      const tg = e.target;
      const r = tg.closest("#mjRatio button"); if (r) { P.settings.ratio = r.dataset.v; P.timing = null; save(); render(); renderSteps(); return; }
      if (tg.closest("#mjImg")) {
        try { const fs = await turon.media.import(P.id, "image", true); if (!fs?.length) return; fs.sort(natural); P.images.push(...fs.map(f => ({ url: f.url, name: f.name }))); P.timing = null; save(); render(); renderSteps(); }
        catch (er) { toast(errorText(er), true); } return;
      }
      if (tg.closest("#mjImgClr")) { P.images = []; P.timing = null; save(); render(); renderSteps(); return; }
      const mv = tg.closest("[data-mv]"); if (mv) { const [i, d] = mv.dataset.mv.split("|").map(Number), j = i + d; [P.images[i], P.images[j]] = [P.images[j], P.images[i]]; P.timing = null; save(); render(); return; }
      const rmi = tg.closest("[data-rmi]"); if (rmi) { P.images.splice(+rmi.dataset.rmi, 1); P.timing = null; save(); render(); renderSteps(); return; }
      if (tg.closest("#mjVoice")) {
        try {
          const fs = await turon.media.import(P.id, "audio", true); if (!fs?.length) return; fs.sort(natural);
          const b = $("#mjVoice"); if (b) { b.disabled = true; b.innerHTML = '<span class="spin"></span> O\'qilmoqda…'; }
          for (const f of fs) { let dur = 0; try { dur = (await loadBuffer(f.url)).duration; } catch (er) { throw new Error(f.name + ": audio faylni o'qib bo'lmadi (" + errorText(er) + ")"); } P.voices.push({ url: f.url, name: f.name, dur }); }
          P.timing = null; save(); render(); renderSteps();
        } catch (er) { render(); const x = $("#mjErr"); if (x) x.textContent = errorText(er); } return;
      }
      const rmv = tg.closest("[data-rmv]"); if (rmv) { P.voices.splice(+rmv.dataset.rmv, 1); P.timing = null; save(); render(); renderSteps(); return; }
      const vmv = tg.closest("[data-vmv]"); if (vmv) { const [i, d] = vmv.dataset.vmv.split("|").map(Number), j = i + d; [P.voices[i], P.voices[j]] = [P.voices[j], P.voices[i]]; P.timing = null; save(); render(); return; }
      const vp = tg.closest("[data-vplay]"); if (vp) { try { player?.pause(); } catch {} player = new Audio(P.voices[+vp.dataset.vplay].url); player.play().catch(er => toast(errorText(er), true)); return; }
      if (tg.closest("#mjListen") && !busy) {
        busy = true; const b = tg.closest("#mjListen"); b.innerHTML = '<span class="spin"></span> Gemini tinglamoqda…';
        try {
          const parts = [];
          for (const v of P.voices) parts.push(await turon.speech.geminiText({ url: v.url, lang: P.settings.lang, model: textModel(S()) }));
          P.text = parts.map(s => String(s || "").trim()).filter(Boolean).join("\n"); P.timing = null; save(); render(); toast(sentencesOf(P.text).length + " ta gap olindi — tekshirib chiqing");
        } catch (er) { render(); const x = $("#mjErr"); if (x) x.textContent = "Gemini ovozni o'qiy olmadi: " + errorText(er) + ". Sozlamalarda Gemini kalitini tekshiring yoki matnni o'zingiz qo'ying."; }
        busy = false; return;
      }
      if (tg.closest("#mjMake") && !busy) {
        busy = true; const b = tg.closest("#mjMake"); b.disabled = true;
        try { await makeTiming(txt => { b.innerHTML = '<span class="spin"></span> ' + esc(txt); }); go("studio"); }
        catch (er) { render(); const x = $("#mjErr"); if (x) x.textContent = errorText(er); }
        busy = false;
      }
    };
    return () => { try { player?.pause(); } catch {} };
  }

  // Ovoz fayllarini bitta umumiy ovozga yig'ish + vaqt rejasini tuzish
  async function makeTiming(onStatus) {
    onStatus("Ovoz yig'ilmoqda…");
    const bufs = [];
    for (const v of P.voices) { try { bufs.push(await loadBuffer(v.url)); } catch (er) { throw new Error(v.name + ": audio faylni o'qib bo'lmadi (" + errorText(er) + ")"); } }
    const rate = 48000, ch = Math.min(2, Math.max(...bufs.map(b => b.numberOfChannels)));
    const total = bufs.reduce((a, b) => a + b.duration, 0) + GAP * (bufs.length - 1);
    const oc = new OfflineAudioContext(ch, Math.ceil(total * rate) + 1, rate), bounds = []; let at = 0;
    bufs.forEach(b => { bounds.push(at); const s = oc.createBufferSource(); s.buffer = b; s.connect(oc.destination); s.start(at); at += b.duration + GAP; });
    const mix = await oc.startRendering();
    let url = P.audio?.key === voiceKey(P) ? P.audio.url : null;
    if (!url) { onStatus("Ovoz saqlanmoqda…"); url = (await turon.media.save(P.id, "montaj-ovoz.wav", wavFrom(mix, mix.duration))).url; }
    P.audio = { url, dur: mix.duration, bounds, key: voiceKey(P) };
    onStatus("Gaplar ovozga moslanmoqda…");
    P.timing = buildTiming(mix, bounds, P.images.length, sentencesOf(P.text), { vertical: P.settings.ratio === "9:16" });
    save();
  }

  /* ---------------- 2. Montaj (studio) ---------------- */
  function stStudio(body) {
    const L = P.look, T = P.timing, { w: EW, h: EH } = exportSize(P);
    const vertical = P.settings.ratio === "9:16", PW = vertical ? 720 : 1280, PH = vertical ? 1280 : 720;
    const bitmaps = P.images.map(() => null);
    const loadImgs = Promise.all(P.images.map((im, i) => new Promise(ok => { const x = new Image(); x.onload = () => { bitmaps[i] = x; ok(); }; x.onerror = () => ok(); x.src = im.url; })));
    const audio = new Audio(P.audio.url); audio.preload = "auto";
    let raf = 0, alive = true, tCur = 0;
    const opt = (arr, v, attr) => arr.map(([k, l]) => `<button data-${attr}="${k}" class="${v === k ? "on" : ""}">${l}</button>`).join("");
    body.innerHTML = `<div class="mj-studio${vertical ? " vert" : ""}">
      <div class="mj-stage"><div class="mj-canvas-wrap"><canvas id="mjCv" width="${PW}" height="${PH}"></canvas></div>
        <div class="mj-ctrl"><button class="icon-btn" id="mjPlay">${icon("play")}</button><input type="range" id="mjSeek" min="0" max="${T.total.toFixed(2)}" step="0.01" value="0"><span class="mj-time" id="mjTime">0:00 / ${fmt(T.total, false)}</span></div>
        <div class="mj-sum muted">${P.images.length} ta rasm · ${T.subs.length ? T.subs.length + " ta subtitr" : "subtitrsiz"} · ${fmt(T.total, false)}</div></div>
      <aside class="mj-panel">
        <div class="mj-grp"><b>Subtitr uslubi</b><div class="mj-opts" id="oSub">${opt(SUB_STYLES, L.sub, "sub")}</div>
          <label class="mj-chk"><input type="checkbox" id="oSubsOn" ${L.subsOn ? "checked" : ""} ${T.subs.length ? "" : "disabled"}> Subtitrlarni ko'rsatish</label>
          ${T.subs.length ? "" : `<p class="faint" style="margin:0">Subtitr uchun 1-qadamda matn qo'ying.</p>`}</div>
        <div class="mj-grp"><b>Joyi</b><div class="mj-opts three" id="oPos">${opt(SUB_POS, L.pos, "pos")}</div></div>
        <div class="mj-grp"><b>O'lchami <span class="muted" id="oSizeV">${L.size}%</span></b><input type="range" id="oSize" min="60" max="160" step="5" value="${L.size}"></div>
        <div class="mj-grp"><b>Shrift</b><div class="mj-opts" id="oFont">${opt(FONTS, L.font, "font")}</div></div>
        <div class="mj-grp"><b>O'tish effekti</b><div class="mj-opts" id="oTr">${opt(TRANSITIONS, L.trans, "tr")}</div></div>
        <div class="mj-grp"><b>Rasm</b><div class="mj-opts three" id="oFit">${opt(FITS, L.fit, "fit")}</div>
          <label class="mj-chk"><input type="checkbox" id="oMotion" ${L.motion ? "checked" : ""}> Sekin harakat (yaqinlashish)</label></div>
        <div class="mj-grp"><b>Sifat</b><div class="mj-opts three" id="oQ">${Object.keys(QUALITIES).map(q => `<button data-q="${q}" class="${P.export.quality === q ? "on" : ""}">${q}</button>`).join("")}</div></div>
        <button class="btn gold wide" id="mjExp">${icon("download")} Videoni eksport qilish</button>
        <button class="btn ghost wide" id="mjBack2">${icon("chevL")} Materiallarga qaytish</button>
      </aside></div>`;
    paintIcons(body);
    const cv = $("#mjCv"), seek = $("#mjSeek"), time = $("#mjTime");
    const draw = () => { drawFrame(cv, tCur, T, L, bitmaps); if (seek && document.activeElement !== seek) seek.value = tCur.toFixed(2); if (time) time.textContent = `${fmt(tCur, false)} / ${fmt(T.total, false)}`; };
    const loop = () => { if (!alive) return; tCur = audio.currentTime; draw(); if (!audio.paused && !audio.ended) raf = requestAnimationFrame(loop); else setPlay(false); };
    const setPlay = on => { const b = $("#mjPlay"); if (b) b.innerHTML = icon(on ? "pause" : "play"); };
    Promise.all([loadImgs, loadFonts([document], L.font)]).then(() => alive && draw());
    const changed = () => { save(); if (audio.paused) draw(); };
    $("#mjPlay").onclick = () => { if (audio.paused) { if (audio.ended || tCur >= T.total - .05) audio.currentTime = 0; audio.play().then(() => { setPlay(true); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); }).catch(er => toast(errorText(er), true)); } else { audio.pause(); setPlay(false); } };
    seek.oninput = () => { tCur = +seek.value; try { audio.currentTime = tCur; } catch {} draw(); };
    body.onclick = async e => {
      const tg = e.target;
      const s = tg.closest("[data-sub]"); if (s) { L.sub = s.dataset.sub; if (T.subs.length) L.subsOn = true; mark("oSub", s); const c = $("#oSubsOn"); if (c && T.subs.length) c.checked = true; changed(); return; }
      const p = tg.closest("[data-pos]"); if (p) { L.pos = p.dataset.pos; mark("oPos", p); changed(); return; }
      const f = tg.closest("[data-font]"); if (f) { L.font = f.dataset.font; mark("oFont", f); await loadFonts([document], L.font); changed(); return; }
      const r = tg.closest("[data-tr]"); if (r) { L.trans = r.dataset.tr; mark("oTr", r); changed(); previewCut(); return; }
      const fi = tg.closest("[data-fit]"); if (fi) { L.fit = fi.dataset.fit; mark("oFit", fi); changed(); return; }
      const q = tg.closest("[data-q]"); if (q) { P.export.quality = q.dataset.q; mark("oQ", q); save(); return; }
      if (tg.closest("#mjBack2")) { go("material"); return; }
      if (tg.closest("#mjExp")) doExport();
    };
    body.onchange = e => {
      if (e.target.id === "oSubsOn") { L.subsOn = e.target.checked; changed(); }
      if (e.target.id === "oMotion") { L.motion = e.target.checked; changed(); }
    };
    body.oninput = e => { if (e.target.id === "oSize") { L.size = +e.target.value; $("#oSizeV").textContent = L.size + "%"; changed(); } };
    function mark(id, btn) { $("#" + id).querySelectorAll("button").forEach(b => b.classList.toggle("on", b === btn)); }
    // effekt tanlanganda — eng yaqin rasm almashish joyini ko'rsatish
    function previewCut() {
      if (!audio.paused || T.imgs.length < 2) return;
      const next = T.imgs.find(x => x.s > tCur + .01) || T.imgs[1];
      const from = Math.max(0, next.s - .9);
      audio.currentTime = from; tCur = from;
      audio.play().then(() => { setPlay(true); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); setTimeout(() => { if (alive && audio.currentTime > next.s + .7) { audio.pause(); } }, 1800); }).catch(() => {});
    }
    async function doExport() {
      audio.pause(); setPlay(false);
      const m = $("#modal"), c = $("#modalCard"); c.className = "modal-card";
      c.innerHTML = `<h3>Video tayyorlanmoqda</h3><p class="muted" id="exStep">Boshlanmoqda…</p><div class="bar"><span id="exBar" style="width:0%"></span></div><div class="modal-actions"><button class="btn ghost" id="exCancel">Bekor qilish</button></div>`;
      m.hidden = false; m.onclick = null; const ctrl = new AbortController(); $("#exCancel").onclick = () => ctrl.abort();
      try {
        const r = await exportVideo(P, null, { signal: ctrl.signal, onProgress: (st, p) => { const a = $("#exStep"), b = $("#exBar"); if (a) a.textContent = st; if (b) b.style.width = Math.round(p * 100) + "%"; },
          eng: { plan: { total: T.total },
            prepare: async () => { await loadKit(); await loadImgs; await loadFonts([document, K()?.document], L.font); },
            draw: async (cnv, tt) => drawFrame(cnv, tt, T, L, bitmaps),
            audio: async () => wavFrom(await loadBuffer(P.audio.url), T.total) } });
        m.hidden = true;
        if (r) { const v = await modal(`<h3>Video tayyor!</h3><p class="muted">${esc(r.target)}</p><p class="faint">${r.w}×${r.h} · ${fmt(r.seconds, false)}</p>`, [{ v: "show", l: "Papkada ko'rsatish", cls: "ghost" }, { v: "ok", l: "Yopish", cls: "gold" }]); if (v === "show") turon.shell.show(r.target); }
      } catch (er) { m.hidden = true; if (er?.name !== "AbortError") toast("Eksport xatosi: " + errorText(er), true); }
    }
    return () => { alive = false; cancelAnimationFrame(raf); try { audio.pause(); audio.src = ""; } catch {} };
  }

  renderSteps();
  go(P.step === "studio" ? "studio" : "material");
  return () => { if (cleanupStep) try { cleanupStep(); } catch {} };
}
