// 3-qadam: Ovoz — Gemini ovozi (29 ovoz), o'z audio fayllaringiz yoki ovozsiz.
import { $, $$, esc, icon, toast, errorText, fmt } from "../ui.js";
import { VOICES, DEFAULT_MODELS, LANG_NAME, models } from "../data.js";
import { footer, bindFooter } from "./flow.js";
import { Player, durationOf, loadBuffer } from "./audio.js";
import { cutVoice } from "../voicealign.js";
import { copyText } from "../ui.js";
import { BATCH_SIZE, PAUSE_HINT, batchLines, splitStrict } from "./voicebatch.js";

// ElevenLabs ovozlari ro'yxati (bir marta yuklanadi)
let EL_VOICES = null;
const EL_MODEL_LIST = [["eleven_v4", "Eleven v4 — eng sifatli (o'zbekcha bor)"], ["eleven_v3", "Eleven v3"]];

/* ---- Tashqi AI'dan yuklangan ko'p faylni qatorlarga avtomatik joylash ---- */
const norm = t => String(t || "").toLowerCase().replace(/[ʻʼ'’`‘"«»“”]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
function bigrams(t) { const s = " " + norm(t) + " ", m = new Map(); for (let i = 0; i < s.length - 1; i++) { const g = s.slice(i, i + 2); m.set(g, (m.get(g) || 0) + 1); } return m; }
function similar(a, b) { const A = bigrams(a), B = bigrams(b); let inter = 0, na = 0, nb = 0; A.forEach(v => na += v); B.forEach(v => nb += v); A.forEach((v, g) => inter += Math.min(v, B.get(g) || 0)); return na + nb ? 2 * inter / (na + nb) : 0; }
const natural = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" });
// Fayl nomidan: "q3", "savol 3", "3-savol", "a3", "javob_3", "3 javob" yoki faqat raqam ("03.mp3", "3 - ...")
function byName(name, lines, readAnswer) {
  const b = norm(name.replace(/\.[a-z0-9]{2,4}$/i, "")).replace(/\s+/g, " ");
  let m = /(?:^| )(?:q|s|savol|question|vopros|вопрос|савол)\s?(\d{1,3})(?!\d)/.exec(b) || /(?:^| )(\d{1,3}) ?(?:savol|question|вопрос|савол|q)(?: |$)/.exec(b);
  if (m) return lines.findIndex(l => l.k === "q" && l.i === +m[1] - 1);
  m = /(?:^| )(?:a|j|javob|answer|otvet|ответ|жавоб)\s?(\d{1,3})(?!\d)/.exec(b) || /(?:^| )(\d{1,3}) ?(?:javob|answer|ответ|жавоб|a)(?: |$)/.exec(b);
  if (m) return readAnswer ? lines.findIndex(l => l.k === "a" && l.i === +m[1] - 1) : -1;
  m = /^(\d{1,3})(?: |$)/.exec(b);
  if (m && +m[1] >= 1 && +m[1] <= lines.length) return +m[1] - 1;
  return -1;
}

const STYLES = [
  ["lively", "Quvnoq va jonli", "Say in a lively, energetic and friendly quiz-show host voice"],
  ["calm", "Bosiq va aniq", "Say calmly and clearly"],
  ["mystery", "Sirli, past ovozda", "Say in a low, mysterious and suspenseful voice"],
  ["fast", "Tez va hayajonli", "Say quickly with excitement"]
];
const ANSWER = { uz: a => `To'g'ri javob: ${a}`, "uz-Cyrl": a => `Тўғри жавоб: ${a}`, kaa: a => `Durıs juwap: ${a}`, ru: a => `Правильный ответ: ${a}`, en: a => `The correct answer is ${a}`, kk: a => `Дұрыс жауап: ${a}`, ky: a => `Туура жооп: ${a}`, tg: a => `Ҷавоби дуруст: ${a}`, tk: a => `Dogry jogap: ${a}`, de: a => `Die richtige Antwort ist ${a}`, fr: a => `La bonne réponse est ${a}`, pt: a => `A resposta certa é ${a}`, es: a => `La respuesta correcta es ${a}`, tr: a => `Doğru cevap: ${a}`, az: a => `Düzgün cavab: ${a}` };
export const answerText = (P, q) => P.topic === "detective" ? (q.explain || (ANSWER[P.settings.lang] || ANSWER.uz)("ABC"[q.a])) : (ANSWER[P.settings.lang] || ANSWER.uz)(q.o[q.a]);

export function renderVoice(body, state) {
  const P = state.P, player = new Player();
  let running = false, stopFlag = false;
  body.innerHTML = `<div class="qpage">
    <div class="voice-top box">
      <div class="field"><label>Ovoz manbai</label>
        <div class="seg" id="vMode"><button data-v="gemini">${icon("sparkle")} Dastur ovozi (AI)</button><button data-v="single">${icon("mic")} Bitta audio (avto kesish)</button><button data-v="file">${icon("upload")} Har qatorga fayl</button><button data-v="none">${icon("volX")} Ovozsiz</button></div></div>
      <div class="row"><button class="switch${P.voice.readAnswer ? " on" : ""}" id="vAns"></button><span>To'g'ri javobni ham o'qisin</span></div>
    </div>
    <div id="vPane"></div>
  </div>${footer("questions", "studio", "Studioga o'tish")}`;
  const pane = $("#vPane");

  function render() {
    $$("#vMode button").forEach(b => b.classList.toggle("on", b.dataset.v === P.voice.mode));
    if (P.voice.mode === "none") { pane.innerHTML = `<div class="empty-state box"><h3>Ovozsiz video</h3><p>Savollar faqat yozuv, taymer, ovoz effektlari va musiqa bilan chiqadi.</p></div>`; return; }
    const gem = P.voice.mode === "gemini", single = P.voice.mode === "single";
    pane.innerHTML = `${single ? singleBox() : ""}${gem ? engineBox() : ""}${gem && !eleven() ? `<div class="box stack" style="margin-bottom:14px">
        <div class="row" style="justify-content:space-between"><b>Diktor ovozi (Gemini)</b>
          <div class="row"><span class="faint">Ohang:</span><select class="input" id="vStyle" style="width:220px">${STYLES.map(([v, l]) => `<option value="${v}" ${P.voice.style === v ? "selected" : ""}>${l}</option>`).join("")}</select></div></div>
        <div class="voice-grid">${VOICES.map(([n, d]) => `<div class="vcard${P.voice.name === n ? " on" : ""}" data-voice="${n}">
          <button class="vplay" data-sample="${n}" title="Namunani eshitish">${icon("play")}</button><div><b>${n}</b><small>${d}</small></div></div>`).join("")}</div>
      </div>` : ""}
      <div class="box">
        <div class="row" style="justify-content:space-between;margin-bottom:10px">
          <b>Ovoz qatorlari <span class="faint" id="vStat"></span></b>
          <div class="row">${gem ? `<button class="btn sm ghost" id="vRedo">${icon("refresh")} Hammasini qayta yaratish</button>` : single ? `<span class="faint">Har bir bo'lakni ▶ bilan tekshiring</span>` : `<button class="btn sm" id="fMulti">${icon("upload")} Ko'p faylni birdan yuklash</button>`}<button class="btn sm gold" id="vAll">${icon("vol")} ${gem ? "Ovozga aylantirish" : "Dasturda ovozga aylantirish"}</button></div>
        </div>
        ${gem ? "" : `<p class="faint" style="margin:-4px 0 10px">${P.voice.mode === "file" ? "Boshqa AI'da (ElevenLabs va h.k.) yaratilgan fayllarni birdaniga tanlang — dastur ularni tinglab, qaysi savol yoki javob ekanini o'zi aniqlaydi va joy-joyiga qo'yadi. " : ""}«Dasturda ovozga aylantirish» ovozsiz qatorlarni ${esc(engineName())} bilan o'qitadi.</p>`}
        <div class="err-msg" id="vErr"></div>
        <div class="vlines">${P.questions.map((q, i) => line(i, "q", q.q, q.vq)).concat(P.voice.readAnswer ? [] : []).join("")}</div>
        ${P.voice.readAnswer ? `<div class="group-h" style="margin-top:14px"><span>Javob qatorlari</span></div><div class="vlines">${P.questions.map((q, i) => line(i, "a", answerText(P, q), q.va)).join("")}</div>` : ""}
      </div>`;
    stat();
    if (gem && eleven() && !EL_VOICES) loadVoices();
  }
  function line(i, kind, text, clip) {
    return `<div class="vline" data-line="${i}|${kind}">
      <span class="qnum">${kind === "q" ? i + 1 : "✓"}</span><span class="vtext">${esc(text)}</span>
      <span class="vdur">${clip ? (badClip(i, kind) ? `<span style="color:var(--bad)" title="Ovoz matnga nisbatan juda uzun — «Ovozga aylantirish» uni qayta yaratadi">⚠ ${fmt(clip.dur)}</span>` : fmt(clip.dur)) : '<span class="faint">ovoz yo\'q</span>'}</span>
      <button class="icon-btn sm" data-lplay ${clip ? "" : "disabled"} title="Eshitish">${icon("play")}</button>
      <button class="icon-btn sm" data-lgen title="${clip ? "Dasturda qayta ovozlash" : "Dasturda ovozga aylantirish"}">${icon(clip ? "refresh" : "vol")}</button>
      ${P.voice.mode === "single" ? "" : `<button class="icon-btn sm" data-lup title="Fayl yuklash">${icon("upload")}</button>`}
      ${clip && P.voice.mode !== "single" ? `<button class="icon-btn sm" data-lrm title="Ovozni olib tashlash">${icon("x")}</button>` : ""}
    </div>`;
  }
  // Bitta umumiy audio: matnni nusxalash → ovoz yozdirish → yuklash → avtomatik kesish
  function scriptLines() { const out = []; P.questions.forEach((q, i) => { out.push({ i, k: "q", text: q.q }); if (P.voice.readAnswer) out.push({ i, k: "a", text: answerText(P, q) }); }); return out; }
  function singleBox() {
    const src = P.voice.single;
    return `<div class="box stack" style="margin-bottom:14px">
      <b>1. Ovoz matnini nusxalang va istalgan dasturda (ElevenLabs, telefon, mikrofon) o'qib yozdiring</b>
      <p class="muted" style="margin:0">Har qatordan keyin taxminan 1 soniya to'xtab o'qing — dastur pauzalarga qarab avtomatik kesadi. Til farqi yo'q.</p>
      <textarea class="input" readonly rows="6">${esc(scriptLines().map(l => l.text).join("\n"))}</textarea>
      <div class="row"><button class="btn" id="sCopy">${icon("copy")} Matnni nusxalash</button></div>
      <b style="margin-top:6px">2. Yozilgan audio faylni yuklang</b>
      <div class="row"><button class="btn gold" id="sImport">${icon("upload")} Audio import</button>
        ${src ? `<span class="muted">${esc(src.name || "audio")} · ${fmt(src.dur)}</span><span class="grow"></span><label class="faint">Sezgirlik</label><input type="range" id="sSens" min="0" max="100" value="${Math.round((P.voice.sens ?? .5) * 100)}" style="width:140px"><button class="btn sm" id="sRecut">${icon("refresh")} Qayta kesish</button>` : ""}</div>
      <div class="err-msg" id="sErr"></div></div>`;
  }
  async function placeFiles(files) {
    const lines = scriptLines();
    if (files.length === 1 && lines.length > 1) {   // bitta faylda hammasi — avtomatik kesish rejimi
      P.voice.mode = "single"; P.voice.single = { url: files[0].url, name: files[0].name, dur: await durationOf(files[0].url) };
      state.save(); render(); await cutSingle(); return;
    }
    const target = new Map(), used = new Set();
    // 1) fayl nomidagi raqam / savol-javob belgisi bo'yicha (hammasi aniq bo'lsa)
    const named = files.map(f => byName(f.name, lines, P.voice.readAnswer));
    if (named.every(n => n >= 0) && new Set(named).size === named.length) named.forEach((n, j) => { target.set(j, n); used.add(n); });
    // 2) Gemini har faylni tinglab, matni qaysi qatorga o'xshashini topadi
    let heard = 0, noKey = "";
    if (target.size < files.length) {
      const tm = models(state.ctx.settings()).text, texts = [];
      for (let j = 0; j < files.length; j++) {
        if (target.has(j)) continue;
        toast(`Fayllar tinglanmoqda… ${j + 1}/${files.length}`);
        try { texts.push([j, await turon.speech.geminiText({ url: files[j].url, lang: P.settings.lang, model: tm })]); }
        catch (er) { noKey = errorText(er); break; }
      }
      const pairs = [];
      texts.forEach(([j, t]) => lines.forEach((l, n) => { if (!used.has(n)) pairs.push([similar(t, l.text), j, n]); }));
      pairs.sort((a, b) => b[0] - a[0]);
      for (const [sc, j, n] of pairs) { if (sc < .3 || target.has(j) || used.has(n)) continue; target.set(j, n); used.add(n); heard++; }
    }
    // 3) qolganlari — fayl nomi tartibida (ElevenLabs nomlari yaratilgan vaqt bo'yicha) bo'sh qatorlarga
    const rest = files.map((f, j) => ({ ...f, j })).filter(f => !target.has(f.j)).sort(natural);
    const free = lines.map((l, n) => n).filter(n => !used.has(n) && !clipOf(lines[n].i, lines[n].k));
    let guessed = 0;
    rest.forEach(f => { const n = free.shift(); if (n === undefined) return; target.set(f.j, n); guessed++; });
    for (const [j, n] of target) { const f = files[j], l = lines[n]; setClip(l.i, l.k, { url: f.url, dur: await durationOf(f.url), file: f.name }); }
    state.save(); render();
    const skipped = files.length - target.size;
    toast(`${target.size} ta fayl joylandi` + (heard ? ` (${heard} tasi tinglab aniqlandi)` : "") + (guessed ? ` · ${guessed} tasi tartib bo'yicha — ▶ bilan tekshiring` : "") + (skipped ? ` · ${skipped} tasiga bo'sh qator qolmadi` : "") + (noKey && guessed ? `. Tinglash ishlamadi: ${noKey}` : ""), !!(guessed || skipped));
  }
  async function cutSingle() {
    const src = P.voice.single; if (!src) return;
    const lines = scriptLines();
    toast("Audio eshitilmoqda va gaplarga bo'linmoqda…");
    const r = await cutVoice(src.url, lines.map(l => l.text), P.settings.lang);
    const segs = r.segs;
    lines.forEach((l, n) => { const c = { url: src.url, off: segs[n].off, dur: segs[n].dur, single: true }; if (l.k === "q") P.questions[l.i].vq = c; else P.questions[l.i].va = c; });
    state.save(); render(); toast(r.exact ? `${lines.length} ta qator aniq bo'lindi` : r.note, !r.exact);
  }
  function stat() {
    const need = P.questions.length * (P.voice.readAnswer ? 2 : 1);
    const have = P.questions.reduce((n, q) => n + (q.vq ? 1 : 0) + (P.voice.readAnswer && q.va ? 1 : 0), 0);
    const s = $("#vStat"); if (s) s.textContent = `· ${have}/${need} tayyor`;
    const m = $("#footMsg"); if (m) { m.classList.remove("bad"); m.textContent = have < need ? `${need - have} ta qatorda ovoz yo'q — bu joylar ovozsiz o'tadi.` : "Barcha ovozlar tayyor."; }
  }
  const clipOf = (i, k) => P.questions[i][k === "q" ? "vq" : "va"];
  const setClip = (i, k, c) => { P.questions[i][k === "q" ? "vq" : "va"] = c; };
  // Gemini avval ko'rsatmani ham o'qib yuborgan ovozlar (matnga nisbatan juda uzun) — qayta yaratiladi
  const badClip = (i, k) => { const c = clipOf(i, k); return !!(c && c.voice && !String(c.voice).startsWith("el:") && !c.single && c.dur > String(textOf(i, k)).length / 5 + 4); };
  const textOf = (i, k) => k === "q" ? P.questions[i].q : answerText(P, P.questions[i]);

  const eleven = () => P.voice.engine === "eleven";
  const engineName = () => eleven() ? `ElevenLabs (${P.voice.el?.name || "ovoz tanlanmagan"})` : `Gemini (${P.voice.name})`;
  function engineBox() {
    const el = P.voice.el || {};
    return `<div class="box stack" style="margin-bottom:14px">
      <div class="row" style="justify-content:space-between"><b>Ovoz dvigateli</b>
        <div class="seg" id="vEngine"><button data-e="gemini" class="${eleven() ? "" : "on"}">Gemini</button><button data-e="eleven" class="${eleven() ? "on" : ""}">ElevenLabs</button></div></div>
      ${eleven() ? `<div class="row" style="flex-wrap:wrap;gap:8px">
          <select class="input" id="elVoice" style="min-width:240px;flex:1">${EL_VOICES ? (EL_VOICES.length ? EL_VOICES.map(v => `<option value="${esc(v.id)}" ${el.id === v.id ? "selected" : ""}>${esc(v.name)}${v.info ? " — " + esc(v.info) : ""}</option>`).join("") : `<option value="">Hisobingizda ovoz yo'q</option>`) : `<option value="${esc(el.id || "")}">${esc(el.name || "Ovozlar yuklanmoqda…")}</option>`}</select>
          <button class="icon-btn sm" id="elPrev" title="Namunani eshitish">${icon("play")}</button>
          <select class="input" id="elModel" style="width:260px">${EL_MODEL_LIST.map(([v, l]) => `<option value="${v}" ${(el.model || "eleven_v4") === v ? "selected" : ""}>${l}</option>`).join("")}</select>
          <button class="btn sm ghost" id="elReload">${icon("refresh")} Ro'yxatni yangilash</button></div>
        <div class="err-msg" id="elErr"></div>
        <p class="faint" style="margin:0">ElevenLabs kaliti: Sozlamalar → API kalitlar. Til loyiha tilidan olinadi (${esc(LANG_NAME[P.settings.lang] || "")}).</p>` : ""}
    </div>`;
  }
  async function loadVoices(force) {
    if (!eleven() || (EL_VOICES && !force)) return;
    try {
      EL_VOICES = await turon.ai.elevenVoices();
      if (EL_VOICES.length && !EL_VOICES.some(v => v.id === P.voice.el?.id)) { const v = EL_VOICES[0]; P.voice.el = { ...(P.voice.el || {}), id: v.id, name: v.name }; state.save(); }
      render();
    } catch (er) { const e2 = $("#elErr"); if (e2) e2.textContent = errorText(er); }
  }
  async function generate(i, k) {
    if (eleven()) {
      const el = P.voice.el || {};
      if (!el.id) throw new Error("Avval ElevenLabs ovozini tanlang (Dastur ovozi → ElevenLabs).");
      const r = await turon.ai.elevenTts({ voiceId: el.id, model: el.model || "eleven_v4", text: textOf(i, k), lang: P.settings.lang, projectId: P.id, name: `ovoz-${i + 1}-${k}` });
      setClip(i, k, { url: r.url, dur: await durationOf(r.url), voice: "el:" + (el.name || el.id) });
      state.save(); return;
    }
    const model = state.ctx.settings().models?.tts || DEFAULT_MODELS.tts;
    const style = STYLES.find(s => s[0] === P.voice.style)?.[2] || "";
    const lang = LANG_NAME[P.settings.lang];
    const r = await turon.ai.tts({ model, text: textOf(i, k), voice: P.voice.name, style: `${style}, in ${lang} language`, projectId: P.id, name: `ovoz-${i + 1}-${k}` });
    setClip(i, k, { url: r.url, dur: r.duration, voice: P.voice.name });
    state.save();
  }
  // Bir guruh qatorni bitta Gemini so'rovida o'qitib, qatorlarga bo'lish. Aniq bo'linmasa — false (hech narsa saqlanmaydi).
  async function generateBatch(grp, n) {
    const model = state.ctx.settings().models?.tts || DEFAULT_MODELS.tts;
    const style = STYLES.find(s => s[0] === P.voice.style)?.[2] || "";
    const lang = LANG_NAME[P.settings.lang];
    const texts = grp.map(([i, k]) => textOf(i, k));
    const r = await turon.ai.tts({ model, lines: batchLines(texts), text: batchLines(texts).join("\n\n"), voice: P.voice.name, style: `${style}, in ${lang} language. ${PAUSE_HINT}`, projectId: P.id, name: `ovoz-guruh-${n + 1}-${Date.now()}` });
    const { segs, why } = splitStrict(await loadBuffer(r.url), texts);
    if (!segs) { console.warn("[ovoz] guruhni aniq bo'lib bo'lmadi:", why); return false; }
    grp.forEach(([i, k], j) => setClip(i, k, { url: r.url, off: segs[j].off, dur: segs[j].dur, voice: P.voice.name, batch: true }));
    state.save(); return true;
  }
  async function runAll(redo) {
    if (running) { stopFlag = true; return; }
    running = true; stopFlag = false;
    const jobs = [];
    P.questions.forEach((q, i) => { jobs.push([i, "q"]); if (P.voice.readAnswer) jobs.push([i, "a"]); });
    const todo = jobs.filter(([i, k]) => redo || !clipOf(i, k) || badClip(i, k));
    const btn = $(redo ? "#vRedo" : "#vAll"), label = btn.innerHTML;
    $("#vErr").textContent = "";
    let done = 0, tick = 0;
    // Bepul Gemini kaliti: daqiqasiga 3 ta ovoz. Limit to'lsa dastur o'zi kutib davom etadi — buni tugmada ko'rsatamiz
    const offWait = turon.ai.onWait?.(({ secs }) => {
      clearInterval(tick); let left = secs;
      const show = () => { if (btn.isConnected) btn.innerHTML = left > 0 ? `<span class="spin"></span> ${done + 1}/${todo.length} · Google limiti: ${left} s kutilmoqda · To'xtatish` : `<span class="spin"></span> ${done + 1}/${todo.length} · To'xtatish`; };
      show(); if (left > 0) tick = setInterval(() => { left--; show(); if (left <= 0) clearInterval(tick); }, 1000);
    });
    try {
      // Gemini: qatorlarni guruhlab BITTA so'rovda o'qitamiz (limit kutishlari va kunlik limit sarfi ~10 baravar kamayadi).
      // Guruhni aniq bo'lib bo'lmasa (yoki so'rov xato bersa), o'sha guruh pastdagi qatorma-qator usulda yaratiladi.
      let rest = todo;
      if (!eleven() && todo.length > 1) {
        rest = [];
        for (let g = 0; g < todo.length && !stopFlag; g += BATCH_SIZE) {
          const grp = todo.slice(g, g + BATCH_SIZE);
          if (grp.length < 2) { rest.push(...grp); continue; }
          btn.innerHTML = `<span class="spin"></span> ${done + 1}–${done + grp.length}/${todo.length} · bitta so'rovda · To'xtatish`;
          grp.forEach(([i, k]) => pane.querySelector(`[data-line="${i}|${k}"]`)?.classList.add("busy"));
          let ok = false;
          try { ok = await generateBatch(grp, g / BATCH_SIZE); }
          catch (e) { if (/\(429\)/.test(String(e?.message || e)) && /per day|PerDay/i.test(String(e?.message || e))) throw e; console.warn("[ovoz] guruh so'rovi xato, qatorma-qatorga o'tiladi:", e); }
          if (ok) {
            done += grp.length;
            grp.forEach(([i, k]) => { const el = pane.querySelector(`[data-line="${i}|${k}"]`); if (el) el.outerHTML = line(i, k, textOf(i, k), clipOf(i, k)); });
            stat();
          } else {
            grp.forEach(([i, k]) => pane.querySelector(`[data-line="${i}|${k}"]`)?.classList.remove("busy"));
            rest.push(...grp);
          }
        }
      }
      for (const [i, k] of rest) {
        if (stopFlag) break;
        btn.innerHTML = `<span class="spin"></span> ${done + 1}/${todo.length} · To'xtatish`;
        pane.querySelector(`[data-line="${i}|${k}"]`)?.classList.add("busy");
        await generate(i, k); done++;
        const el = pane.querySelector(`[data-line="${i}|${k}"]`); if (el) el.outerHTML = line(i, k, textOf(i, k), clipOf(i, k));
        stat();
      }
      if (!stopFlag) toast(done ? `${done} ta ovoz tayyor` : "Hamma ovozlar allaqachon bor");
    } catch (e) {
      render(); const m = errorText(e);
      $("#vErr").textContent = /\(429\)/.test(m) && /per day|PerDay/i.test(m)
        ? `Gemini bepul kalitining bugungi ovoz limiti tugadi (${done} ta ovoz tayyor bo'ldi). Bepul kalitda har bir ovoz modelida kuniga taxminan 10 ta ovoz bor. Ertaga davom eting, Sozlamalarda yana bir Gemini kaliti qo'shing yoki ElevenLabs dvigatelini tanlang.`
        : /\(429\)/.test(m) ? "Gemini limiti to'ldi: " + m.replace(/\s+/g, " ").slice(0, 160) : m;
    }
    finally { running = false; clearInterval(tick); try { offWait?.(); } catch {} const b = $(redo ? "#vRedo" : "#vAll"); if (b) b.innerHTML = label; }
  }

  pane.addEventListener("change", e => {
    if (e.target.id === "elVoice") { const v = (EL_VOICES || []).find(x => x.id === e.target.value); if (v) { P.voice.el = { ...(P.voice.el || {}), id: v.id, name: v.name }; state.save(); } }
    if (e.target.id === "elModel") { P.voice.el = { ...(P.voice.el || {}), model: e.target.value }; state.save(); }
  });
  $("#vMode").onclick = e => { const b = e.target.closest("button"); if (!b || running) return; P.voice.mode = b.dataset.v; state.save(); render(); };
  $("#vAns").onclick = e => { P.voice.readAnswer = !P.voice.readAnswer; e.currentTarget.classList.toggle("on", P.voice.readAnswer); state.save(); if (P.voice.mode === "single" && P.voice.single) cutSingle(); else render(); };
  pane.onchange = e => { if (e.target.id === "vStyle") { P.voice.style = e.target.value; state.save(); } };
  pane.onclick = async e => {
    const t = e.target;
    const sample = t.closest("[data-sample]");
    if (sample) { e.stopPropagation(); player.file(`app://turon/assets/voices/${sample.dataset.sample}.wav`).catch(() => toast("Namuna topilmadi", true)); return; }
    const vc = t.closest("[data-voice]");
    if (vc) { P.voice.name = vc.dataset.voice; $$(".vcard").forEach(c => c.classList.toggle("on", c === vc)); state.save(); return; }
    const eb = t.closest("#vEngine button");
    if (eb) { if (running) return; P.voice.engine = eb.dataset.e; state.save(); render(); return; }
    if (t.closest("#elReload")) { EL_VOICES = null; return loadVoices(true); }
    if (t.closest("#elPrev")) { const v = (EL_VOICES || []).find(x => x.id === P.voice.el?.id); if (v?.preview) { const a = new Audio(v.preview); a.play().catch(() => toast("Namunani ochib bo'lmadi", true)); } else toast("Bu ovozda namuna yo'q", true); return; }
    if (t.closest("#fMulti")) {
      try { const fs = await turon.media.import(P.id, "audio", true); if (fs?.length) await placeFiles(fs); }
      catch (er) { toast(errorText(er), true); }
      return;
    }
    if (t.closest("#sCopy")) { copyText(scriptLines().map(l => l.text).join("\n")); return; }
    if (t.closest("#sImport")) {
      try { const [f] = await turon.media.import(P.id, "audio", false); if (!f) return; const dur = await durationOf(f.url); P.voice.single = { url: f.url, name: f.name, dur }; await cutSingle(); }
      catch (er) { const e2 = $("#sErr"); if (e2) e2.textContent = errorText(er); }
      return;
    }
    if (t.closest("#sRecut")) { P.voice.sens = +$("#sSens").value / 100; await cutSingle(); return; }
    if (t.closest("#vAll")) return runAll(false);
    if (t.closest("#vRedo")) return runAll(true);
    const ln = t.closest("[data-line]"); if (!ln) return;
    const [si, k] = ln.dataset.line.split("|"), i = +si;
    if (t.closest("[data-lplay]")) { const c = clipOf(i, k); if (c) player.file(c.url, 1, c.off || 0, c.dur).catch(er => toast(errorText(er), true)); }
    if (t.closest("[data-lrm]")) { setClip(i, k, null); state.save(); ln.outerHTML = line(i, k, textOf(i, k), null); stat(); }
    if (t.closest("[data-lgen]")) {
      if (running) return;
      ln.classList.add("busy"); const b = t.closest("[data-lgen]"); b.innerHTML = '<span class="spin"></span>'; $("#vErr").textContent = "";
      try { await generate(i, k); } catch (er) { $("#vErr").textContent = errorText(er); }
      const el = pane.querySelector(`[data-line="${i}|${k}"]`); if (el) el.outerHTML = line(i, k, textOf(i, k), clipOf(i, k)); stat();
    }
    if (t.closest("[data-lup]")) {
      try {
        const [f] = await turon.media.import(P.id, "audio", false); if (!f) return;
        const dur = await durationOf(f.url);
        setClip(i, k, { url: f.url, dur, file: f.name }); state.save();
        const el = pane.querySelector(`[data-line="${i}|${k}"]`); if (el) el.outerHTML = line(i, k, textOf(i, k), clipOf(i, k)); stat();
      } catch (er) { toast(errorText(er), true); }
    }
  };
  bindFooter(body, state);
  render();
  return () => { stopFlag = true; player.stopFile(); };
}
