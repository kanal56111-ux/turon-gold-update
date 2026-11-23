// Quiz oqimi: 1 Sozlash → 2 Savollar → 3 Ovoz → 4 Studio (montaj va eksport).
import { $, $$, esc, icon, uid, toast, errorText, debounce, paintIcons } from "../ui.js";
import { topicOf, cover, LANGS } from "../data.js";
import { defaultLook } from "./engine.js";
import { t } from "../i18n.js";
import { renderSetup } from "./step-setup.js";
import { renderQuestions } from "./step-questions.js";
import { renderVoice } from "./step-voice.js";
import { openStudio } from "./studio.js";

export function newQuizProject(topicId) {
  const tp = topicOf("quiz", topicId);
  return {
    id: uid(), version: 3, template: "quiz", topic: topicId, name: tp ? tp.name + " quiz" : "Yangi quiz", step: "setup",
    settings: { count: 10, ratio: "16:9", lang: "uz", hideImage: false },
    hook: "", introTitle: tp ? tp.name : "",
    questions: [],
    voice: { mode: "gemini", name: "Kore", style: "lively", readAnswer: true },
    look: defaultLook(),
    export: { quality: "1080p" }
  };
}
export const STEPS = [["setup", "Sozlash"], ["questions", "Savollar"], ["voice", "Ovoz"], ["studio", "Studio"]];
// Eski (2-versiya) loyihalarni yangi dvigatelga o'tkazish
function migrate(P) {
  if (P.version >= 3) return;
  const old = P.look || {}, L = defaultLook();
  ["T", "opt", "charPos", "charScale", "flip", "think", "win", "wmText", "showWm", "qColor", "hookOn"].forEach(k => { if (old[k] !== undefined) L[k] = old[k]; });
  if (old.vol) L.vol = { ...L.vol, ...old.vol };
  P.look = L; P.version = 3; P.introTitle = P.introTitle || topicOf("quiz", P.topic)?.name || P.name;
}
export const questionsReady = P => P.questions.length > 0 && P.questions.every(q => q.q.trim() && q.o.length === 3 && q.o.every(o => o.trim()));

export function openQuiz(view, P, ctx) {
  // eski qoralamalar uchun yetishmayotgan maydonlarni to'ldirish
  migrate(P);
  P.look = { ...defaultLook(), ...P.look, sfx: { ...defaultLook().sfx, ...(P.look?.sfx || {}) }, vol: { ...defaultLook().vol, ...(P.look?.vol || {}) }, mute: { ...(P.look?.mute || {}) } };
  P.voice = { mode: "gemini", name: "Kore", style: "lively", readAnswer: true, ...P.voice };
  let saving = 0, cleanupStep = null;
  const state = { P, ctx, view, saveNow, save: debounce(saveNow, 500), go, setStatus };

  view.innerHTML = `<div class="qflow">
    <header class="qtop">
      <div class="qtop-left">
        <button class="btn sm ghost" id="qBack" title="Bosh sahifaga qaytish">${icon("chevL")} ${t("Bosh sahifa")}</button>
        <div class="crumb"><span class="crumb-topic">${esc(topicOf("quiz", P.topic)?.name || "Quiz")}</span>
          <input class="crumb-name" id="qName" value="${esc(P.name)}" aria-label="Loyiha nomi" maxlength="80"></div>
      </div>
      <nav class="steps" id="qSteps"></nav>
      <div class="qtop-right" id="qTopRight"><span class="saved" id="qSaved">${icon("check")} Saqlandi</span></div>
    </header>
    <div class="qbody" id="qBody"></div>
  </div>`;
  $("#qBack").onclick = async () => { await saveNow(); ctx.exit(); };
  $("#qName").oninput = e => { P.name = e.target.value.trim() || "Nomsiz loyiha"; state.save(); };

  function setStatus(text, busy) { const s = $("#qSaved"); if (s) s.innerHTML = (busy ? '<span class="spin"></span> ' : icon("check")) + esc(text); }
  async function saveNow() {
    const my = ++saving;
    setStatus(t("Saqlanmoqda…"), true);
    if ($("#qSteps")) renderSteps(); // savollar to'lganda keyingi qadamlar ochiladi
    try { await turon.projects.save(P); if (my === saving) setStatus(t("Saqlandi")); }
    catch (e) { setStatus("Saqlanmadi"); toast(errorText(e), true); }
  }
  function canOpen(step) {
    if (step === "setup" || step === "questions") return true;
    return questionsReady(P);
  }
  function renderSteps() {
    const cur = STEPS.findIndex(s => s[0] === P.step);
    $("#qSteps").innerHTML = STEPS.map(([id, l], i) => {
      const done = i < cur && canOpen(id), on = id === P.step;
      return `<button class="step${on ? " on" : ""}${done ? " done" : ""}" data-step="${id}" ${canOpen(id) ? "" : "disabled"} title="${canOpen(id) ? "" : "Avval savollarni to'ldiring"}"><b>${done ? "✓" : i + 1}</b>${t(l)}</button>`;
    }).join("");
  }
  $("#qSteps").onclick = e => { const b = e.target.closest("[data-step]"); if (b && !b.disabled) go(b.dataset.step); };

  function go(step) {
    if (!canOpen(step)) { toast("Avval barcha savollar va javoblarni to'ldiring.", true); step = "questions"; }
    if (cleanupStep) { try { cleanupStep(); } catch {} cleanupStep = null; }
    P.step = step; state.save(); renderSteps();
    const body = $("#qBody");
    body.className = "qbody qbody-" + step;
    $("#qTopRight").querySelectorAll(".studio-only").forEach(el => el.remove());
    body.innerHTML = "";
    const fn = { setup: renderSetup, questions: renderQuestions, voice: renderVoice, studio: openStudio }[step];
    cleanupStep = fn(body, state) || null;
    paintIcons(body);
  }
  go(P.step && canOpen(P.step) ? P.step : P.questions.length ? "questions" : "setup");
  return () => { if (cleanupStep) cleanupStep(); saveNow(); };
}

// Pastki doimiy panel: Orqaga / Davom etish (tugmalar hech qachon sakramaydi)
export function footer(back, next, nextLabel = "Davom etish", extra = "") {
  return `<footer class="qfoot"><div>${back ? `<button class="btn ghost" data-nav="${back}">${icon("chevL")} ${t("Orqaga")}</button>` : ""}</div>
    <div class="qfoot-msg" id="footMsg">${extra}</div>
    <div>${next ? `<button class="btn gold" data-nav="${next}" id="nextBtn">${esc(t(nextLabel))} ${icon("chevR")}</button>` : ""}</div></footer>`;
}
export function bindFooter(body, state, beforeNext) {
  body.querySelectorAll("[data-nav]").forEach(b => {
    b.onclick = async () => {
      const to = b.dataset.nav, forward = STEPS.findIndex(s => s[0] === to) > STEPS.findIndex(s => s[0] === state.P.step);
      if (forward && beforeNext) { const msg = beforeNext(); if (msg) { const m = $("#footMsg"); if (m) { m.textContent = msg; m.classList.add("bad"); } return; } }
      state.go(to);
    };
  });
}
export { LANGS, cover };
