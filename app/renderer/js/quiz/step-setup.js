// 1-qadam: Sozlash
import { $, $$, esc } from "../ui.js";
import { topicOf, cover, LANGS } from "../data.js";
import { t } from "../i18n.js";
import { footer, bindFooter } from "./flow.js";
import { DET_STYLES, DET_TOPICS, DET_DIFF } from "./detective.js";

export function renderSetup(body, state) {
  const P = state.P, tp = topicOf("quiz", P.topic);
  const counts = [5, 10, 15, 20];
  const known = LANGS.some(l => l[0] === P.settings.lang);
  body.innerHTML = `<div class="qpage"><div class="setup-grid">
    <section class="box stack">
      <div class="field"><label>${t("Loyiha nomi")}</label><input class="input" id="sName" value="${esc(P.name)}" maxlength="80"></div>
      <div class="field"><label>${t("Savollar soni")}</label>
        <div class="row"><div class="seg" id="sCount">${counts.map(c => `<button data-v="${c}" class="${P.settings.count === c ? "on" : ""}">${c}</button>`).join("")}</div>
        <input class="input" id="sCountOther" type="number" min="3" max="50" style="width:110px" placeholder="Boshqa" value="${counts.includes(P.settings.count) ? "" : P.settings.count}"></div></div>
      ${P.topic === "car" ? `<div class="field"><label>Quiz turi</label>
        <div class="seg" id="sCarMode"><button data-v="logo" class="${(P.settings.carMode || "logo") === "logo" ? "on" : ""}">Logoni top — logo "?" bilan yashiriladi</button><button data-v="normal" class="${P.settings.carMode === "normal" ? "on" : ""}">Oddiy quiz — mashinalar haqida savollar</button></div></div>` : ""}
      ${P.topic === "detective" ? `
      <div class="field"><label>Rasm uslubi</label><select class="input" id="dStyle" style="max-width:360px">${DET_STYLES.map(([v, l]) => `<option value="${v}" ${(P.settings.detStyle || "cartoon") === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
      <div class="field"><label>Jinoyatlar mavzusi</label><select class="input" id="dTopic" style="max-width:360px">${DET_TOPICS.map(([v, l]) => `<option value="${v}" ${(P.settings.detTopic || "") === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
      <div class="field"><label>Qiyinlik</label><div class="seg" id="dDiff">${DET_DIFF.map(([v, l]) => `<button data-v="${v}" class="${(P.settings.detDiff || "medium") === v ? "on" : ""}">${l}</button>`).join("")}</div></div>` : ""}
      <div class="field"><label>${t("Video formati")}</label>
        <div class="seg" id="sRatio"><button data-v="16:9" class="${P.settings.ratio === "16:9" ? "on" : ""}">16:9 · YouTube</button><button data-v="9:16" class="${P.settings.ratio === "9:16" ? "on" : ""}">9:16 · Shorts</button></div></div>
      <div class="field"><label>${t("Video tili")} <span class="faint">— savollar, ovoz va yozuvlar shu tilda bo'ladi</span></label>
        <div class="row"><select class="input" id="sLang" style="max-width:320px">${LANGS.map(([v, l]) => `<option value="${v}" ${P.settings.lang === v ? "selected" : ""}>${l}</option>`).join("")}
          <option value="__other" ${known ? "" : "selected"}>${t("Boshqa til")}…</option></select>
          <input class="input grow" id="sLangOther" placeholder="Masalan: Uyg'ur, Swahili, Bashkir…" value="${known ? "" : esc(P.settings.lang)}" ${known ? "hidden" : ""}></div></div>
      <div class="field"><label>Intro sarlavhasi <span class="faint">(intro yoqilsa, videoning boshida chiqadi)</span></label>
        <input class="input" id="sIntro" value="${esc(P.introTitle || "")}" maxlength="60" placeholder="${esc(tp?.name || "")}"></div>
      <div class="row"><button class="switch${P.settings.hideImage ? " on" : ""}" id="sHide"></button><span>Rasm javob chiqquncha yopiq tursin <span class="faint">(masalan, "Logoni top" uchun)</span></span></div>
      <p class="faint" style="margin:0">Boshidagi huk matnini keyingi qadamda AI har bir video uchun alohida yozib beradi.</p>
    </section>
    <aside class="setup-side"><div class="setup-cover" style="background-image:url('${cover(tp?.cover || "template-quiz")}')"></div>
      <div class="box"><b>${esc(tp?.name || "Quiz")}</b><p class="muted" style="margin:6px 0 0">Mavzu: ${esc(tp?.brief || "")}.</p></div></aside>
  </div></div>${footer(null, "questions")}`;
  const seg = (id, fn) => { $(id).onclick = e => { const b = e.target.closest("button"); if (!b) return; $$(id + " button").forEach(x => x.classList.toggle("on", x === b)); fn(b.dataset.v); state.save(); }; };
  seg("#sCount", v => { P.settings.count = +v; $("#sCountOther").value = ""; });
  seg("#sRatio", v => { P.settings.ratio = v; });
  if (P.topic === "detective") { seg("#dDiff", v => { P.settings.detDiff = v; }); $("#dStyle").onchange = e => { P.settings.detStyle = e.target.value; state.save(); }; $("#dTopic").onchange = e => { P.settings.detTopic = e.target.value; state.save(); }; }
  if (P.topic === "car") seg("#sCarMode", v => { P.settings.carMode = v; if (v === "normal") P.questions.forEach(q => { q.mask = null; }); });
  $("#sLang").onchange = e => {
    const v = e.target.value, other = $("#sLangOther");
    other.hidden = v !== "__other";
    if (v !== "__other") { P.settings.lang = v; state.ctx.saveSettings?.({ lastLang: v }); state.save(); } else other.focus();
  };
  $("#sLangOther").oninput = e => { const v = e.target.value.trim(); if (v) { P.settings.lang = v; state.save(); } };
  $("#sCountOther").oninput = e => { const n = Math.round(+e.target.value); if (n >= 3 && n <= 50) { P.settings.count = n; $$("#sCount button").forEach(x => x.classList.remove("on")); state.save(); } };
  $("#sName").oninput = e => { P.name = e.target.value.trim() || "Nomsiz loyiha"; $("#qName").value = P.name; state.save(); };
  $("#sIntro").oninput = e => { P.introTitle = e.target.value; P.introTitleEdited = true; state.save(); };
  $("#sHide").onclick = e => { P.settings.hideImage = !P.settings.hideImage; e.currentTarget.classList.toggle("on", P.settings.hideImage); state.save(); };
  bindFooter(body, state);
}
