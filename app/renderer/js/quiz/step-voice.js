// 3-qadam: Ovoz — Gemini ovozi (29 ovoz), o'z audio fayllaringiz yoki ovozsiz.
import { $, $$, esc, icon, toast, errorText, fmt } from "../ui.js";
import { VOICES, DEFAULT_MODELS, LANG_NAME } from "../data.js";
import { footer, bindFooter } from "./flow.js";
import { Player, durationOf, loadBuffer } from "./audio.js";
import { cutVoice } from "../voicealign.js";
import { copyText } from "../ui.js";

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
        <div class="seg" id="vMode"><button data-v="gemini">${icon("sparkle")} Gemini ovozi</button><button data-v="single">${icon("mic")} Bitta audio (avto kesish)</button><button data-v="file">${icon("upload")} Har qatorga fayl</button><button data-v="none">${icon("volX")} Ovozsiz</button></div></div>
      <div class="row"><button class="switch${P.voice.readAnswer ? " on" : ""}" id="vAns"></button><span>To'g'ri javobni ham o'qisin</span></div>
    </div>
    <div id="vPane"></div>
  </div>${footer("questions", "studio", "Studioga o'tish")}`;
  const pane = $("#vPane");

  function render() {
    $$("#vMode button").forEach(b => b.classList.toggle("on", b.dataset.v === P.voice.mode));
    if (P.voice.mode === "none") { pane.innerHTML = `<div class="empty-state box"><h3>Ovozsiz video</h3><p>Savollar faqat yozuv, taymer, ovoz effektlari va musiqa bilan chiqadi.</p></div>`; return; }
    const gem = P.voice.mode === "gemini", single = P.voice.mode === "single";
    pane.innerHTML = `${single ? singleBox() : ""}${gem ? `<div class="box stack" style="margin-bottom:14px">
        <div class="row" style="justify-content:space-between"><b>Diktor ovozi</b>
          <div class="row"><span class="faint">Ohang:</span><select class="input" id="vStyle" style="width:220px">${STYLES.map(([v, l]) => `<option value="${v}" ${P.voice.style === v ? "selected" : ""}>${l}</option>`).join("")}</select></div></div>
        <div class="voice-grid">${VOICES.map(([n, d]) => `<div class="vcard${P.voice.name === n ? " on" : ""}" data-voice="${n}">
          <button class="vplay" data-sample="${n}" title="Namunani eshitish">${icon("play")}</button><div><b>${n}</b><small>${d}</small></div></div>`).join("")}</div>
      </div>` : ""}
      <div class="box">
        <div class="row" style="justify-content:space-between;margin-bottom:10px">
          <b>Ovoz qatorlari <span class="faint" id="vStat"></span></b>
          <div class="row">${gem ? `<button class="btn sm ghost" id="vRedo">${icon("refresh")} Hammasini qayta yaratish</button><button class="btn sm gold" id="vAll">${icon("sparkle")} Yetishmaganlarini yaratish</button>` : single ? `<span class="faint">Har bir bo'lakni ▶ bilan tekshiring</span>` : `<span class="faint">Har qatorga audio fayl yuklang (mp3, wav, m4a)</span>`}</div>
        </div>
        <div class="err-msg" id="vErr"></div>
        <div class="vlines">${P.questions.map((q, i) => line(i, "q", q.q, q.vq)).concat(P.voice.readAnswer ? [] : []).join("")}</div>
        ${P.voice.readAnswer ? `<div class="group-h" style="margin-top:14px"><span>Javob qatorlari</span></div><div class="vlines">${P.questions.map((q, i) => line(i, "a", answerText(P, q), q.va)).join("")}</div>` : ""}
      </div>`;
    stat();
  }
  function line(i, kind, text, clip) {
    return `<div class="vline" data-line="${i}|${kind}">
      <span class="qnum">${kind === "q" ? i + 1 : "✓"}</span><span class="vtext">${esc(text)}</span>
      <span class="vdur">${clip ? fmt(clip.dur) : '<span class="faint">ovoz yo\'q</span>'}</span>
      <button class="icon-btn sm" data-lplay ${clip ? "" : "disabled"} title="Eshitish">${icon("play")}</button>
      ${P.voice.mode === "single" ? "" : P.voice.mode === "gemini" ? `<button class="icon-btn sm" data-lgen title="${clip ? "Qayta yaratish" : "Yaratish"}">${icon(clip ? "refresh" : "sparkle")}</button>` : ""}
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
  const textOf = (i, k) => k === "q" ? P.questions[i].q : answerText(P, P.questions[i]);

  async function generate(i, k) {
    const model = state.ctx.settings().models?.tts || DEFAULT_MODELS.tts;
    const style = STYLES.find(s => s[0] === P.voice.style)?.[2] || "";
    const lang = LANG_NAME[P.settings.lang];
    const r = await turon.ai.tts({ model, text: textOf(i, k), voice: P.voice.name, style: `${style}, in ${lang} language`, projectId: P.id, name: `ovoz-${i + 1}-${k}` });
    setClip(i, k, { url: r.url, dur: r.duration, voice: P.voice.name });
    state.save();
  }
  async function runAll(redo) {
    if (running) { stopFlag = true; return; }
    running = true; stopFlag = false;
    const jobs = [];
    P.questions.forEach((q, i) => { jobs.push([i, "q"]); if (P.voice.readAnswer) jobs.push([i, "a"]); });
    const todo = jobs.filter(([i, k]) => redo || !clipOf(i, k));
    const btn = $(redo ? "#vRedo" : "#vAll"), label = btn.innerHTML;
    $("#vErr").textContent = "";
    let done = 0;
    try {
      for (const [i, k] of todo) {
        if (stopFlag) break;
        btn.innerHTML = `<span class="spin"></span> ${done + 1}/${todo.length} · To'xtatish`;
        pane.querySelector(`[data-line="${i}|${k}"]`)?.classList.add("busy");
        await generate(i, k); done++;
        const el = pane.querySelector(`[data-line="${i}|${k}"]`); if (el) el.outerHTML = line(i, k, textOf(i, k), clipOf(i, k));
        stat();
      }
      if (!stopFlag) toast(done ? `${done} ta ovoz tayyor` : "Hamma ovozlar allaqachon bor");
    } catch (e) { render(); $("#vErr").textContent = errorText(e); }
    finally { running = false; const b = $(redo ? "#vRedo" : "#vAll"); if (b) b.innerHTML = label; }
  }

  $("#vMode").onclick = e => { const b = e.target.closest("button"); if (!b || running) return; P.voice.mode = b.dataset.v; state.save(); render(); };
  $("#vAns").onclick = e => { P.voice.readAnswer = !P.voice.readAnswer; e.currentTarget.classList.toggle("on", P.voice.readAnswer); state.save(); if (P.voice.mode === "single" && P.voice.single) cutSingle(); else render(); };
  pane.onchange = e => { if (e.target.id === "vStyle") { P.voice.style = e.target.value; state.save(); } };
  pane.onclick = async e => {
    const t = e.target;
    const sample = t.closest("[data-sample]");
    if (sample) { e.stopPropagation(); player.file(`app://turon/assets/voices/${sample.dataset.sample}.wav`).catch(() => toast("Namuna topilmadi", true)); return; }
    const vc = t.closest("[data-voice]");
    if (vc) { P.voice.name = vc.dataset.voice; $$(".vcard").forEach(c => c.classList.toggle("on", c === vc)); state.save(); return; }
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
