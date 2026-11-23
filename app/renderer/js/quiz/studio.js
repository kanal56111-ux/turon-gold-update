// 4-qadam: Studio — sodda bo'limlar: chapda kutubxona, markazda video, o'ngda sozlamalar. Montaj (timeline) yo'q.
// Materiallar eski Turon Gold dvigatelidan (oldkit): galereya rasmlari o'sha dvigatelning o'zi chizadi.
import { $, $$, esc, icon, toast, errorText, fmt, modal, paintIcons } from "../ui.js";
import { t } from "../i18n.js";
import { CAT, A, liveOf, liveName, buildPlan, sceneIndex, sceneAt, drawFrame, boxes, baseSize, Resources, tf, BG_VARY, CHAR_VARY, liveIdsUsed } from "./engine.js";
import { loadKit, K, canvas as kitCanvas, gal, items, cats, thumb, introThumb, drawHook, drawOutro, sfxPreview, musicPreview, musicStop, sfxLabel, loadFont, kitWait } from "./oldkit.js";
import { Player, sfxPeaks, musicPeaks, drawWave, prepareAudio } from "./audio.js";
import { exportVideo, exportSize, QUALITIES } from "./export.js";

const ROLE = { think: "O'ylayapti", win: "G'alaba", hello: "Salom", bye: "Xayr", surprise: "Hayron", sad: "Xafa", sleep: "Uxlayapti", move: "Harakatda" };
const ANIMAL = { panda: "Panda", fox: "Tulki", lion: "Sher", dog: "Kuchuk", bunny: "Quyon", peng: "Pingvin", dino: "Dino", cat: "Mushuk", boy: "Bola", girl: "Qiz", kasb: "Kasblar" };
const TABS = [
  { id: "bg", ic: "bg", name: "Fon", gal: "bg", key: "bg", hint: "Videoning orqa foni" },
  { id: "timer", ic: "timer", name: "Taymer", gal: "timer", key: "timer", hint: "Savol vaqtida kamayib boradi" },
  { id: "clock", ic: "clock", name: "Soat", gal: "clock", key: "clock", hint: "Burchakdagi soat belgisi", toggle: "showClock" },
  { id: "char", ic: "user", name: "Personaj", hint: "Bosilganda qo'yiladi" },
  { id: "mark", ic: "check", name: "Belgi", gal: "mark", key: "mark", hint: "To'g'ri javob yonida chiqadi" },
  { id: "cmt", ic: "sticker", name: "Stiker", gal: "cmt", key: "cmt", hint: "Javobdan keyin \"Izoh qoldiring\" stikeri", toggle: "cmtOn" },
  { id: "tr", ic: "trans", name: "O'tish", gal: "tr", key: "trans", hint: "Sahnalar almashganda" },
  { id: "intro", ic: "film", name: "Intro", key: "intro", hint: "Video boshi: sarlavha va savol rasmlari" },
  { id: "hook", ic: "sparkle", name: "Huk", key: "hookStyle", hint: "Birinchi 3 soniya" },
  { id: "outro", ic: "film", name: "Outro", key: "outro", hint: "Video oxiri: obuna va natija" },
  { id: "music", ic: "music", name: "Musiqa", gal: "music", key: "music", hint: "▶ — eshitish. Bosing — videoga qo'yiladi" },
  { id: "sfx", ic: "sfx", name: "Effekt", hint: "Avval joyni tanlang, keyin ovozni" },
  { id: "font", ic: "font", name: "Shrift", gal: "font", key: "font", hint: "Savol va javob yozuvlari" }
];
const favs = () => { try { return JSON.parse(localStorage.getItem("tg-fav2") || "{}"); } catch { return {}; } };
const saveFavs = f => { try { localStorage.setItem("tg-fav2", JSON.stringify(f)); } catch {} };
const cssVar = v => getComputedStyle(document.body).getPropertyValue(v).trim();

export function openStudio(body, state) {
  const P = state.P, L = P.look;
  const S = { tab: "bg", cat: "all", search: "", el: null, t: 0, playing: false, muted: false, fav: favs(), charTab: L.charKind === "live" ? "live" : "draw", slot: "think", sfxPlace: "ans" };
  body.innerHTML = `<div class="studio2"><div class="studio-loading"><span class="spin"></span> Materiallar yuklanmoqda…</div></div>`;
  let alive = true, cleanup = () => { alive = false; };
  loadKit().then(() => { if (alive) cleanup = mount(); }).catch(e => { body.innerHTML = `<div class="empty-state box"><h3>Dvigatel yuklanmadi</h3><p>${esc(errorText(e))}</p></div>`; });
  return () => cleanup();

  function mount() {
    const res = new Resources(() => { if (!S.playing) draw(); });
    const player = new Player();
    let plan = buildPlan(P), raf = 0, wall0 = 0, t0 = 0, observer = null, exporting = null, hoverAnim = null;
    S.t = Math.min(plan.total, (plan.items[0]?.ts ?? 0) + 1.2);

    body.innerHTML = `<div class="studio2">
      <aside class="rail" id="rail"></aside>
      <section class="lib">
        <div class="lib-head">
          <div class="lib-title"><h2 id="libTitle"></h2><span class="count" id="libCount"></span><span class="grow"></span><span id="libToggle"></span></div>
          <p class="lib-hint" id="libHint"></p>
          <div id="libSub"></div>
          <label class="search">${icon("search")}<input id="libSearch" placeholder="${t("Qidiruv…")}" autocomplete="off"></label>
          <div class="chips" id="chips"></div>
        </div>
        <div class="lib-body" id="libBody"></div>
      </section>
      <main class="center">
        <div class="stage-wrap" id="stageWrap"><div class="stage" id="stage"><canvas id="cv"></canvas><div class="sel-box" id="selBox"><i></i><i></i><i></i><i></i><span id="selName"></span></div></div></div>
        <div class="transport">
          <span class="time"><b id="tNow"></b> / <span id="tAll"></span></span>
          <div class="tp-mid"><button class="icon-btn" id="prevQ" title="Oldingi sahna">${icon("skipB")}</button>
            <button class="play" id="playBtn" title="${t("Ko'rish")} (Probel)">${icon("play")}</button>
            <button class="icon-btn" id="nextQ" title="Keyingi sahna">${icon("skipF")}</button></div>
          <div class="tp-right"><div class="seg sm" id="ratioSeg"><button data-v="16:9">16:9</button><button data-v="9:16">9:16</button></div>
            <button class="icon-btn" id="muteBtn" title="Ovozni o'chirish">${icon("vol")}</button></div>
        </div>
        <div class="progress-row"><input type="range" id="seek" min="0" max="1000" value="0" aria-label="Video vaqti"></div>
        <div class="scene-chips" id="sceneChips"></div>
      </main>
      <aside class="props" id="props"></aside>
    </div>`;
    const top = $("#qTopRight");
    top.querySelectorAll(".studio-only").forEach(el => el.remove());
    top.insertAdjacentHTML("beforeend", `<div class="export-wrap studio-only"><button class="btn gold" id="expBtn">${icon("download")} ${t("Eksport")}</button>
      <div class="export-pop" id="expPop" hidden><div class="pop-title">Videoni eksport qilish</div>
        <label class="pop-label">${t("Sifat")}</label><div class="seg full" id="qualSeg">${Object.keys(QUALITIES).map(q => `<button data-v="${q}">${q}</button>`).join("")}</div>
        <div class="pop-meta"><span>MP4 · H.264 · 30 kadr/s</span><span id="expMeta"></span></div>
        <button class="btn gold wide" id="expGo">${icon("download")} ${t("MP4 yaratish")}</button></div></div>`);

    /* ---------- preview ---------- */
    const cv = $("#cv"), g = cv.getContext("2d");
    let surf = null, cssW = 0;
    function fit() {
      const r = $("#stageWrap").getBoundingClientRect(), b = baseSize(P);
      const sc = Math.min(Math.max(50, r.width - 24) / b.w, Math.max(50, r.height - 20) / b.h);
      cssW = Math.floor(b.w * sc); const cssH = Math.floor(b.h * sc);
      const st = $("#stage"); st.style.width = cssW + "px"; st.style.height = cssH + "px";
      const dpr = Math.min(2, devicePixelRatio || 1);
      cv.width = Math.round(cssW * dpr); cv.height = Math.round(cssH * dpr);
      surf = kitCanvas(cv.width, cv.height);
      draw();
    }
    function draw() {
      if (!surf || !cv.width) return;
      drawFrame(surf, S.t, P, plan, res, S.playing);   // to'xtab turganda boshidagi qoradan ochilish ko'rsatilmaydi
      g.drawImage(surf, 0, 0);
      $("#tNow").textContent = fmt(S.t);
      $("#seek").value = Math.round(S.t / plan.total * 1000);
      const k = sceneIndex(plan, S.t);
      $$("#sceneChips button").forEach((b, i) => b.classList.toggle("on", i === k));
      positionSel();
    }
    const SEL_NAMES = { char: "Personaj", timer: "Taymer", clock: "Soat", question: "Savol yozuvi", options: "Javob variantlari", image: "Savol rasmi", cmt: "Stiker", watermark: "Kanal nomi" };
    function positionSel() {
      const box = $("#selBox"), sc = plan.scenes[sceneIndex(plan, S.t)];
      if (!S.el || !SEL_NAMES[S.el] || sc?.type !== "q") { box.classList.remove("show"); return; }
      const B = boxes(P)[S.el], k = cssW / baseSize(P).w;
      Object.assign(box.style, { left: B.x * k + "px", top: B.y * k + "px", width: B.w * k + "px", height: B.h * k + "px" });
      $("#selName").textContent = SEL_NAMES[S.el]; box.classList.add("show");
    }
    function selectEl(el) { S.el = el; positionSel(); renderProps(); }
    // Obyektni bosib tanlash va sichqoncha bilan surish
    const ELS = ["char", "clock", "timer", "cmt", "options", "image", "question", "watermark"];
    function hitAt(e) {
      const r = cv.getBoundingClientRect(), kk = baseSize(P).w / r.width, x = (e.clientX - r.left) * kk, y = (e.clientY - r.top) * kk, B = boxes(P);
      const vis = { clock: L.showClock, cmt: L.cmtOn, watermark: L.showWm };
      return { x, y, hit: ELS.find(n => vis[n] !== false && !L.hide?.[n] && B[n] && x >= B[n].x && x <= B[n].x + B[n].w && y >= B[n].y && y <= B[n].y + B[n].h) };
    }
    $("#stage").addEventListener("pointerdown", e => {
      const sc = plan.scenes[sceneIndex(plan, S.t)];
      if (sc.type !== "q") { openTab({ intro: "intro", hook: "hook", outro: "outro" }[sc.type]); selectEl(null); return; }
      if (S.playing) pause();
      const { x, y, hit } = hitAt(e);
      selectEl(hit || null);
      if (!hit) return;
      const tabFor = { char: "char", clock: "clock", timer: "timer", options: "mark", question: "font", cmt: "cmt" }[hit];
      if (tabFor) openTab(tabFor);
      L.pos = L.pos || {};
      const start = tf(P, hit), st = $("#stage");
      st.setPointerCapture(e.pointerId); st.classList.add("dragging");
      const move = ev => { const p = hitAt(ev); L.pos[hit] = { ...start, dx: start.dx + (p.x - x), dy: start.dy + (p.y - y) }; draw(); };
      const up = () => { st.removeEventListener("pointermove", move); st.removeEventListener("pointerup", up); st.classList.remove("dragging"); state.save(); };
      st.addEventListener("pointermove", move); st.addEventListener("pointerup", up);
    });
    function renderScenes() {
      $("#sceneChips").innerHTML = plan.scenes.map((s, i) => `<button data-sc="${i}">${s.type === "q" ? s.i + 1 : t({ intro: "Intro", hook: "Huk", outro: "Outro" }[s.type])}</button>`).join("");
      $("#tAll").textContent = fmt(plan.total, false);
    }

    /* ---------- kutubxona ---------- */
    function openTab(id) { if (!id || S.tab === id) return; S.tab = id; S.cat = "all"; S.search = ""; $("#libSearch").value = ""; renderRail(); renderLib(); }
    function renderRail() {
      $("#rail").innerHTML = TABS.map(x => `<button class="rail-btn${S.tab === x.id ? " on" : ""}" data-tab="${x.id}">${icon(x.ic)}${esc(t(x.name))}</button>`).join("");
    }
    const isFav = k => !!S.fav[S.tab + ":" + k];
    const pass = (label, id) => (S.cat === "all" || S.cat === "fav" ? true : true) && (S.cat !== "fav" || isFav(id)) && (!S.search || String(label).toLowerCase().includes(S.search.toLowerCase()));
    const star = id => `<button class="star${isFav(id) ? " on" : ""}" data-star="${esc(id)}" title="${t("Sevimlilar")}">★</button>`;
    function chips(list) { $("#chips").innerHTML = [["all", t("Hammasi")], ["fav", "★ " + t("Sevimlilar")], ...list].map(([v, l]) => `<button class="chip${S.cat === v ? " on" : ""}" data-chip="${esc(v)}">${esc(l)}</button>`).join(""); }
    function cardsFrom(list, galId, cur, cls = "") {
      return `<div class="grid ${cls}">${list.map(it => `<div class="card${cur === it.id ? " sel" : ""}" data-pick="${esc(it.id)}" title="${esc(it.label)}">${star(it.id)}
        <div class="art"><canvas data-th="${galId}|${esc(it.id)}" width="240" height="150"></canvas></div><span class="lbl">${esc(it.label)}</span></div>`).join("")}</div>`;
    }
    function soundRow(place, id, label, on) {
      return `<div class="sound${on ? " sel" : ""}" data-snd="${place}|${esc(id)}"><button class="pl" data-play="${place}|${esc(id)}" title="Eshitish">${icon("play")}</button>
        <div class="meta"><div class="nm">${esc(label)}${on ? '<span class="tag">Videoda</span>' : ""}</div><canvas data-wave="${place}|${esc(id)}"></canvas></div>
        <div class="sound-side">${star(place + ":" + id)}<span class="dur" data-dur="${place}|${esc(id)}">–</span></div></div>`;
    }
    function renderLib() {
      const tab = TABS.find(x => x.id === S.tab), body2 = $("#libBody");
      observer?.disconnect(); stopHover(); musicStop();
      $("#libTitle").textContent = t(tab.name); $("#libHint").textContent = tab.hint;
      $("#libToggle").innerHTML = tab.toggle ? `<button class="switch${L[tab.toggle] ? " on" : ""}" data-tog="${tab.toggle}" title="Ko'rinsin"></button>` : "";
      $("#libSub").innerHTML = "";
      let html = "", count = 0;
      const catFilter = it => S.cat === "all" || S.cat === "fav" || it.cat === S.cat;
      if (tab.gal && !["music", "font"].includes(tab.id)) {
        let list = items(tab.gal);
        if (tab.id === "tr") {
          list = [{ id: "auto", label: "Avto (har xil)", cat: "x" }, { id: "none", label: "O'tishsiz", cat: "x" }, ...list];
          const opts = plan.scenes.map((sc, k) => k === 0 ? "" : `<option value="${k}" ${S.trScene === k ? "selected" : ""}>${sc.type === "q" ? (sc.i + 1) + "-savolga" : { intro: "Introga", hook: "Hukka", outro: "Outroga" }[sc.type]} o'tish${L.transAt?.[k] ? " ✓" : ""}</option>`).join("");
          $("#libSub").innerHTML = `<label class="lbl-sm">Qaysi o'tishga qo'llanadi</label><select class="input" id="trScene"><option value="all">Hamma sahnalarga</option>${opts}</select>`;
        }
        if (tab.id === "bg") $("#libSub").innerHTML = `<label class="lbl-sm">Har savolda fon</label><div class="seg full" id="bgVary">${BG_VARY.map(([v, l]) => `<button data-v="${v}" class="${(L.bgVary || "off") === v ? "on" : ""}">${l}</button>`).join("")}</div>`;
        count = list.length;
        chips(cats(tab.gal).map(c => [c[0], c[1]]));
        const shown = list.filter(it => catFilter(it) && pass(it.label, it.id));
        html = shown.length ? cardsFrom(shown, tab.gal, tab.id === "tr" && S.trScene ? (L.transAt?.[S.trScene] ?? L.trans) : L[tab.key], tab.id === "bg" || tab.id === "tr" ? "two" : "") : "";
      } else if (tab.id === "char") {
        $("#libSub").innerHTML = `<div class="seg full" id="charSeg"><button data-v="live" class="${S.charTab === "live" ? "on" : ""}">Jonli (${CAT.live.length})</button><button data-v="draw" class="${S.charTab === "draw" ? "on" : ""}">Chizma (${items("char").length})</button></div>
          ${S.charTab === "live" ? `<label class="lbl-sm" style="margin-top:8px;display:block">Har savolda personaj</label><div class="seg full" id="charVary">${CHAR_VARY.map(([v, l]) => `<button data-v="${v}" class="${(L.charVary || "off") === v ? "on" : ""}">${l}</button>`).join("")}</div><div class="slot-switch"><span>Bosilganda qo'yiladi:</span><div class="seg full" id="slotSeg"><button data-v="think" class="${S.slot === "think" ? "on" : ""}">Taymer paytida</button><button data-v="win" class="${S.slot === "win" ? "on" : ""}">To'g'ri javobda</button></div></div>` : ""}`;
        if (S.charTab === "live") {
          count = CAT.live.length;
          chips([...Object.entries(ROLE).map(([k, v]) => ["r:" + k, v]), ...Object.entries(ANIMAL).map(([k, v]) => ["p:" + k, v])]);
          const shown = CAT.live.filter(it => (S.cat === "all" || S.cat === "fav" || (S.cat.startsWith("r:") ? it.r === S.cat.slice(2) : it.p === S.cat.slice(2))) && pass(it.lab + " " + ROLE[it.r], it.id));
          html = `<div class="grid">${shown.map(it => { const badge = L.charKind === "live" && L.think === it.id ? '<span class="badge">Taymerda</span>' : L.charKind === "live" && L.win === it.id ? '<span class="badge win">Javobda</span>' : "";
            return `<div class="card live${badge ? " sel" : ""}" data-live="${it.id}" title="${esc(it.lab)}">${badge}${star(it.id)}<div class="art"><img src="${A}live/${it.id}.webp" alt="" loading="lazy"></div><span class="lbl">${esc(liveName(it))}</span></div>`; }).join("")}</div>`;
        } else {
          const list = items("char"); count = list.length;
          chips(cats("char").map(c => [c[0], c[1]]));
          const shown = list.filter(it => catFilter(it) && pass(it.label, it.id));
          html = cardsFrom(shown, "char", L.charKind === "draw" ? L.drawChar : null);
        }
      } else if (tab.id === "intro" || tab.id === "outro" || tab.id === "hook") {
        const ow = K();
        const list = tab.id === "intro" ? ow.IN86.map(d => ({ id: d[0], label: d[1], cat: d[2] })) : tab.id === "outro" ? [{ id: "classic-fon", label: "Klassik", cat: "classic" }, ...ow.END_LIST.map(x => ({ id: x.id, label: x.label || x.id, cat: x.lay || "x" }))] : items("hook");
        count = list.length;
        chips(tab.id === "hook" ? cats("hook").map(c => [c[0], c[1]]) : []);
        const shown = [{ id: "none", label: tab.id === "hook" ? "Hukni o'chirish" : tab.id === "intro" ? "Introsiz" : "Outrosiz", cat: "x" }, ...list.filter(it => catFilter(it) && pass(it.label, it.id))];
        const cur = tab.id === "hook" ? (L.hookOn ? L.hookStyle : "none") : L[tab.key];
        html = `<div class="grid two">${shown.map(it => `<div class="card${cur === it.id ? " sel" : ""}" data-pick="${esc(it.id)}" title="${esc(it.label)}">${it.id === "none" ? "" : star(it.id)}
          <div class="art wide">${it.id === "none" ? `<span class="none-art">${icon("x")}</span>` : `<canvas data-seg="${tab.id}|${esc(it.id)}" width="320" height="${P.settings.ratio === "9:16" ? 568 : 180}"></canvas>`}</div><span class="lbl">${esc(it.label)}</span></div>`).join("")}</div>`;
        if (tab.id === "hook") $("#libSub").innerHTML = `<div class="hook-edit"><input class="input" id="hookL1" value="${esc(String(P.hook || "").split("|")[0] || "")}" placeholder="Huk 1-qator"><input class="input" id="hookL2" value="${esc(String(P.hook || "").split("|")[1] || "")}" placeholder="2-qator"></div>`;
        if (tab.id === "intro") $("#libSub").innerHTML = `<input class="input" id="introT" value="${esc(P.introTitle || P.name)}" placeholder="Intro sarlavhasi">`;
      } else if (tab.id === "music") {
        const list = items("music"); count = list.length;
        chips(cats("music").map(c => [c[0], c[1]]));
        html = [{ id: "none", label: "Musiqasiz" }, ...list.filter(it => catFilter(it) && pass(it.label, it.id))].map(it => it.id === "none"
          ? `<div class="sound${L.music === "none" ? " sel" : ""}" data-snd="music|none"><span class="pl off">${icon("volX")}</span><div class="meta"><div class="nm">Musiqasiz</div></div><span></span></div>`
          : soundRow("music", it.id, it.label, L.music === it.id)).join("");
      } else if (tab.id === "sfx") {
        const ow = K(), places = ow.SFXORDER.filter(k => !["zoom", "clue", "iclock"].includes(k));
        $("#libSub").innerHTML = `<div class="place-grid">${places.map(k => `<button class="place${S.sfxPlace === k ? " on" : ""}" data-place="${k}"><b>${esc(ow.SFXLABEL[k])}</b><small>${esc(L.sfx[k] && L.sfx[k] !== "none" ? sfxLabel(k, L.sfx[k]) : "Ovozsiz")}</small></button>`).join("")}</div>`;
        const list = items("sfx-" + S.sfxPlace); count = list.length;
        chips(cats("sfx-" + S.sfxPlace).map(c => [c[0], c[1]]));
        html = [{ id: "none", label: "Ovozsiz" }, ...list.filter(it => catFilter(it) && pass(it.label, it.id))].map(it => it.id === "none"
          ? `<div class="sound${L.sfx[S.sfxPlace] === "none" ? " sel" : ""}" data-snd="${S.sfxPlace}|none"><span class="pl off">${icon("volX")}</span><div class="meta"><div class="nm">Ovozsiz</div></div><span></span></div>`
          : soundRow(S.sfxPlace, it.id, it.label, L.sfx[S.sfxPlace] === it.id)).join("");
      } else if (tab.id === "font") {
        const list = items("font"); count = list.length;
        chips(cats("font").map(c => [c[0], c[1]]));
        html = `<div class="grid two">${list.filter(it => catFilter(it) && pass(it.label, it.id)).map(it => `<div class="card font${L.font === it.id ? " sel" : ""}" data-pick="${esc(it.id)}">${star(it.id)}<div class="art"><canvas data-font="${esc(it.id)}" width="260" height="120"></canvas></div><span class="lbl">${esc(it.label)}</span></div>`).join("")}</div>`;
      }
      $("#libCount").textContent = count;
      body2.innerHTML = html || '<div class="empty">Hech narsa topilmadi</div>';
      body2.scrollTop = 0;
      observe();
    }
    function observe() {
      const body2 = $("#libBody"), imgs = res.qImages(P);
      observer = new IntersectionObserver(entries => entries.forEach(en => {
        if (!en.isIntersecting) { const v = en.target.querySelector?.("video"); if (v) { v.remove(); en.target.querySelector("img")?.style.removeProperty("visibility"); } return; }
        const el = en.target;
        if (el.done) return; el.done = 1;
        if (el.dataset.th) { const [gid, id] = el.dataset.th.split("|"); const o = gal(gid); el.width = o?.w || 240; el.height = o?.h || 150; kitWait([id]).then(() => thumb(gid, id, el)); return; }
        if (el.dataset.seg) {
          const [kind, id] = el.dataset.seg.split("|"), c = kitCanvas(el.width, el.height);
          try {
            if (kind === "intro") introThumb(id, el, P, imgs);
            else if (kind === "outro") { drawOutro(c, id, P, imgs, 4.6, 1.3, L.bg); el.getContext("2d").drawImage(c, 0, 0); }
            else { drawHook(c, id, P, imgs, 1.3, 1.3, 3.2); el.getContext("2d").drawImage(c, 0, 0); }
          } catch (e) { console.warn(e); }
          return;
        }
        if (el.dataset.font) {
          const name = el.dataset.font;
          loadFont(name).then(() => { const c = kitCanvas(el.width, el.height), x = c.getContext("2d"); x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "middle"; x.font = `52px '${name}'`; x.fillText("QUIZ 10", el.width / 2, el.height / 2); const y = el.getContext("2d"); y.clearRect(0, 0, el.width, el.height); y.drawImage(c, 0, 0); });
          return;
        }
        if (el.dataset.wave) {
          const [place, id] = el.dataset.wave.split("|");
          (place === "music" ? musicPeaks(id) : sfxPeaks(place, id)).then(w => { if (!w) return; drawWave(el, w.p, cssVar("--accent")); const d = body2.querySelector(`[data-dur="${CSS.escape(el.dataset.wave)}"]`); if (d) d.textContent = w.dur >= 60 ? fmt(w.dur, false) : w.dur.toFixed(1) + " s"; });
          return;
        }
        if (el.classList.contains("live")) {
          const art = el.querySelector(".art"), v = document.createElement("video");
          Object.assign(v, { muted: true, loop: true, playsInline: true, autoplay: true, src: A + "live/" + el.dataset.live + ".webm" });
          v.addEventListener("playing", () => art.querySelector("img")?.style.setProperty("visibility", "hidden"), { once: true });
          art.appendChild(v); el.done = 0;
        }
      }), { root: body2, rootMargin: "150px" });
      body2.querySelectorAll("canvas[data-th], canvas[data-seg], canvas[data-font], canvas[data-wave], .card.live").forEach(el => observer.observe(el));
    }
    // ustiga kelganda jonlantirish (eski galereyaning anim funksiyasi)
    function stopHover() { if (hoverAnim) { cancelAnimationFrame(hoverAnim.raf); hoverAnim = null; } }
    $("#libBody").addEventListener("pointerover", e => {
      const cvs = e.target.closest("canvas[data-th]"); if (!cvs || hoverAnim?.el === cvs) return;
      stopHover();
      const [gid, id] = cvs.dataset.th.split("|"), o = gal(gid); if (!o?.anim) return;
      const st = performance.now();
      const loop = () => { thumb(gid, id, cvs, (performance.now() - st) / 1000); hoverAnim.raf = requestAnimationFrame(loop); };
      hoverAnim = { el: cvs, raf: requestAnimationFrame(loop) };
    });
    $("#libBody").addEventListener("pointerout", e => { const cvs = e.target.closest("canvas[data-th]"); if (cvs && hoverAnim?.el === cvs && !cvs.contains(e.relatedTarget)) { stopHover(); thumb(...cvs.dataset.th.split("|"), cvs); } });

    function jumpToFirstQuestion(phase) {
      const it = sceneAt(plan, S.t).it || plan.items[0]; if (!it) return;
      seek(phase === "timer" ? it.ts + L.T * .4 : phase === "answer" ? it.js + .9 : it.s + .6);
    }
    async function pick(id) {
      const tab = TABS.find(x => x.id === S.tab);
      if (tab.id === "hook") { if (id === "none") L.hookOn = false; else { L.hookOn = true; L.hookStyle = id; } replan(); const h = plan.scenes.find(s => s.type === "hook"); if (h) seek(h.s + 1.4); }
      else if (tab.id === "intro" || tab.id === "outro") { L[tab.key] = id; replan(); const s = plan.scenes.find(x => x.type === tab.id); if (s) seek(s.s + (tab.id === "intro" ? 2.6 : 4.2)); }
      else if (tab.id === "tr") { if (S.trScene) { L.transAt = L.transAt || {}; L.transAt[S.trScene] = id; } else { L.trans = id; L.transAt = {}; } replan();
        if (S.trScene) { const sc = plan.scenes[S.trScene]; seek(sc.s - .05); if (!S.playing) play(); state.save(); renderLib(); toast(t("Videoga qo'llandi")); return; } const k = plan.scenes.findIndex(s => s.type === "q"); if (k > 0) { seek(plan.scenes[k].s - .05); if (!S.playing) play(); } }
      else if (tab.id === "font") { L.font = id; await loadFont(id); }
      else if (tab.id === "char") { L.charKind = "draw"; L.drawChar = id; jumpToFirstQuestion("timer"); }
      else {
        L[tab.key] = id;
        if (tab.toggle) L[tab.toggle] = true;
        if (tab.id === "cmt" && L.hide) L.hide.cmt = false;
        if (tab.id === "timer" || tab.id === "clock") { await kitWait([id]); jumpToFirstQuestion("timer"); }
        if (tab.id === "mark" || tab.id === "cmt") jumpToFirstQuestion("answer");
      }
      state.save(); renderLib(); renderProps(); draw(); toast(t("Videoga qo'llandi"));
      prepareAudio(P, plan).catch(() => {});   // yangi musiqa/effekt oldindan tayyorlansin — «Ko'rish» kutmasin
    }

    /* ---------- o'ng panel ---------- */
    const seg = (name, val, opts) => `<div class="seg full" data-seg2="${name}">${opts.map(([v, l]) => `<button class="${String(val) === String(v) ? "on" : ""}" data-v="${v}">${l}</button>`).join("")}</div>`;
    const sw = (name, on) => `<button class="switch${on ? " on" : ""}" data-tog="${name}"></button>`;
    const slider = (name, val, min, max) => `<div class="slider"><input type="range" data-range="${name}" min="${min}" max="${max}" value="${val}"><output>${val}%</output></div>`;
    const HIDEABLE = { char: 1, clock: 1, timer: 1, cmt: 1, watermark: 1 };
    function common(el) {
      const tt = tf(P, el);
      return `<div class="p-sec"><h4>Kattaligi</h4>${slider("size:" + el, Math.round(tt.s * 100), 40, 220)}
        <div class="row"><button class="btn sm" data-reset="${el}">${icon("refresh")} Joyini tiklash</button>${HIDEABLE[el] ? `<span class="grow"></span><label class="lbl-sm">Ko'rinsin</label>${sw("show:" + el, !L.hide?.[el])}` : ""}</div>
        <p class="faint" style="margin:0">Videoda sichqoncha bilan surib joyini o'zgartiring.</p></div>`;
    }
    function renderProps() {
      const el = S.el; let h = "";
      if (el === "char") {
        h = `<div class="p-head"><div><h3>${t("Personaj")}</h3><p>${L.charKind === "live" ? "Jonli: " + esc(liveName(liveOf(L.think))) + " / " + esc(liveName(liveOf(L.win))) : "Chizma personaj"}</p></div></div>
          <div class="p-sec"><h4>Joyi</h4>${seg("charPos", L.charPos, [["left", "Chap"], ["center", "O'rta"], ["right", "O'ng"]])}</div>
          <div class="p-sec"><h4>Kattaligi</h4>${slider("charScale", Math.round(L.charScale * 100), 60, 160)}<div class="p-row"><label>Ko'zgudek aylantirish</label>${sw("flip", L.flip)}</div></div>` + common("char");
      } else if (el === "timer") {
        h = `<div class="p-head"><div><h3>${t("Taymer")}</h3><p>Har bir savolga o'ylash vaqti</p></div></div>
          <div class="p-sec"><h4>Soniya</h4>${seg("T", L.T, [[3, "3"], [5, "5"], [10, "10"], [15, "15"], [20, "20"]])}</div>` + common("timer");
      } else if (el === "clock") {
        h = `<div class="p-head"><div><h3>${t("Soat")}</h3><p>Chapdagi ro'yxatdan ko'rinishini tanlang</p></div></div>` + common("clock");
      } else if (el === "cmt") {
        const w = L.cmtWhere || "last";
        h = `<div class="p-head"><div><h3>${t("Stiker")}</h3><p>"Izoh qoldiring" stikeri</p></div></div>
          <div class="p-sec"><h4>Qaysi savollardan keyin chiqadi</h4>${seg("cmtWhere", Array.isArray(w) ? "pick" : w, [["last", "Oxirgisida"], ["all", "Hammasida"], ["pick", "Tanlanganlarda"]])}
          ${Array.isArray(w) ? `<div class="pick-q">${P.questions.map((q, i) => `<label><input type="checkbox" data-cmtq="${i}" ${w.includes(i) ? "checked" : ""}> ${i + 1}</label>`).join("")}</div>` : ""}</div>
          <div class="p-sec"><button class="btn danger wide" data-cmtoff>${icon("trash")} Stikerni o'chirish</button></div>` + common("cmt");
      } else if (el === "options") {
        h = `<div class="p-head"><div><h3>Javob variantlari</h3><p>To'g'ri javob yashil bo'ladi</p></div></div>
          <div class="p-sec"><h4>Ko'rinishi</h4>${seg("opt", L.opt, [["plain", "Oddiy"], ["neon", "Neon"], ["outline", "Oq ramka"]])}</div>
          <div class="p-sec"><div class="p-row"><label>To'g'ri javob belgisi</label>${sw("show:mark", !L.hide?.mark)}</div><div class="p-row"><label>«CORRECT!» yozuvi</label>${sw("show:correct", !L.hide?.correct)}</div></div>` + common("options");
      } else if (el === "question" || el === "image") {
        const it = sceneAt(plan, S.t).it;
        h = `<div class="p-head"><div><h3>Savol</h3><p>*so'z* — rangli ajratiladi</p></div></div>
          <div class="p-sec"><textarea class="input" data-qtext="${it?.i ?? 0}" rows="3">${esc(it?.q.q || "")}</textarea></div>
          <div class="p-sec"><h4>Yozuv rangi</h4><div class="swatches">${["#ffffff", "#ffd23f", "#29f0ff", "#ff6fa8", "#a3e05a", "#1b1340"].map(c => `<button class="sw${L.qColor === c ? " on" : ""}" style="background:${c}" data-sw="qColor" data-v="${c}"></button>`).join("")}</div></div>
          <div class="p-sec"><h4>Ajratilgan so'z va raqam rangi</h4><div class="swatches">${["#ffd23f", "#ff3d6e", "#3ad38a", "#4aa3ff", "#ffffff"].map(c => `<button class="sw${L.hl === c ? " on" : ""}" style="background:${c}" data-sw="hl" data-v="${c}"></button>`).join("")}</div></div>
          <div class="p-sec"><div class="p-row"><label>Rasm javobgacha yopiq</label>${sw("hideImage", P.settings.hideImage)}</div></div>` + common(el);
      } else if (el === "watermark") {
        h = `<div class="p-head"><div><h3>Kanal nomi</h3></div></div><div class="p-sec"><input class="input" data-text="wmText" value="${esc(L.wmText)}" maxlength="40"></div>` + common("watermark");
      } else {
        h = `<div class="p-head"><div><h3>${t("Video")}</h3><p>${plan.items.length} savol · ${fmt(plan.total, false)}</p></div></div>
          <div class="p-sec"><h4>Taymer (soniya)</h4>${seg("T", L.T, [[3, "3"], [5, "5"], [10, "10"], [15, "15"], [20, "20"]])}</div>
          <div class="p-sec"><h4>Javob ko'rinishi</h4>${seg("opt", L.opt, [["plain", "Oddiy"], ["neon", "Neon"], ["outline", "Ramka"]])}</div>
          <div class="p-sec"><h4>Balandlik</h4><label class="lbl-sm">Diktor</label>${slider("voice", L.vol.voice, 0, 150)}<label class="lbl-sm">${t("Musiqa")}</label>${slider("music", L.vol.music, 0, 100)}<label class="lbl-sm">Effektlar</label>${slider("sfx", L.vol.sfx, 0, 100)}</div>
          <div class="p-sec"><h4>Kanal nomi</h4><div class="p-row"><input class="input" data-text="wmText" value="${esc(L.wmText)}" maxlength="40">${sw("showWm", L.showWm)}</div></div>
          <div class="p-sec"><div class="kbd-help">Videodagi narsani bosing — chapda uning ro'yxati, o'ngda sozlamalari ochiladi.<br><kbd>Probel</kbd> ko'rish · <kbd>←</kbd><kbd>→</kbd> 1 soniya</div></div>`;
      }
      $("#props").innerHTML = h;
    }

    /* ---------- ijro ---------- */
    function setPlayIcon() { $("#playBtn").innerHTML = icon(S.playing ? "pause" : S.loading ? "pause" : "play"); }
    async function play() {
      if (S.t >= plan.total - .05) S.t = 0;
      S.loading = true; setPlayIcon(); $("#playBtn").classList.add("busy");
      let ok = false;
      try { ok = await player.start(P, plan, S.t); }
      catch (er) { console.error("preview:", er); toast("Ko'rishda xato: " + errorText(er), true); }
      finally { if (alive2) { $("#playBtn").classList.remove("busy"); S.loading = false; setPlayIcon(); } }
      if (!ok || !alive2) return;
      S.playing = true; t0 = S.t; wall0 = performance.now(); setPlayIcon(); raf = requestAnimationFrame(loop);
    }
    function pause() { S.playing = false; cancelAnimationFrame(raf); player.stop(); setPlayIcon(); draw(); }
    function loop(now) {
      if (!S.playing) return;
      S.t = Math.min(plan.total, t0 + (now - wall0) / 1000);
      draw();
      if (S.t >= plan.total) { pause(); return; }
      raf = requestAnimationFrame(loop);
    }
    function seek(x) {
      S.t = Math.max(0, Math.min(plan.total, x));
      if (S.playing) { pause(); play(); } else draw();
    }
    function replan() { plan = buildPlan(P); if (S.t > plan.total) S.t = plan.total; renderScenes(); prepareAudio(P, plan).catch(() => {}); }
    let alive2 = true;

    /* ---------- hodisalar ---------- */
    body.addEventListener("click", async e => {
      const tg = e.target;
      const tab = tg.closest("[data-tab]"); if (tab) { openTab(tab.dataset.tab); return; }
      const ch = tg.closest("[data-chip]"); if (ch) { S.cat = ch.dataset.chip; renderLib(); return; }
      const st = tg.closest("[data-star]");
      if (st) { e.stopPropagation(); const k = S.tab + ":" + st.dataset.star; S.fav[k] ? delete S.fav[k] : (S.fav[k] = 1); saveFavs(S.fav); st.classList.toggle("on", !!S.fav[k]); if (S.cat === "fav") renderLib(); return; }
      const pl = tg.closest("[data-play]");
      if (pl) { e.stopPropagation(); const [place, id] = pl.dataset.play.split("|"); if (place === "music") { const on = pl.classList.toggle("playing"); $$("[data-play].playing").forEach(x => { if (x !== pl) x.classList.remove("playing"); }); on ? musicPreview(id) : musicStop(); } else sfxPreview(place, id); return; }
      const snd = tg.closest("[data-snd]");
      if (snd) {
        const [place, id] = snd.dataset.snd.split("|");
        if (place === "music") { L.music = id; musicStop(); } else { L.sfx[place] = id; if (id !== "none") sfxPreview(place, id); }
        replan(); state.save(); renderLib(); toast(t("Videoga qo'llandi")); return;
      }
      const plc = tg.closest("[data-place]"); if (plc) { S.sfxPlace = plc.dataset.place; S.cat = "all"; renderLib(); return; }
      const lv = tg.closest("[data-live]");
      if (lv) { L.charKind = "live"; L[S.slot] = lv.dataset.live; res.clip(lv.dataset.live).extract(); liveIdsUsed(P).forEach(id => res.clip(id).extract().catch(() => {})); jumpToFirstQuestion(S.slot === "think" ? "timer" : "answer"); state.save(); renderLib(); renderProps(); toast(t("Videoga qo'llandi")); return; }
      const pk = tg.closest("[data-pick]"); if (pk && pk.closest("#libBody")) { pick(pk.dataset.pick); return; }
      const cs = tg.closest("#charSeg button"); if (cs) { S.charTab = cs.dataset.v; S.cat = "all"; renderLib(); return; }
      const ss = tg.closest("#slotSeg button"); if (ss) { S.slot = ss.dataset.v; renderLib(); return; }
      const bv = tg.closest("#bgVary button"); if (bv) { L.bgVary = bv.dataset.v; state.save(); renderLib(); jumpToFirstQuestion("timer"); draw(); toast(bv.dataset.v === "off" ? "Hamma savolda bitta fon" : "Har savolda boshqa fon"); return; }
      const cv = tg.closest("#charVary button"); if (cv) { L.charVary = cv.dataset.v; liveIdsUsed(P).forEach(id => res.clip(id).extract().catch(() => {})); state.save(); renderLib(); jumpToFirstQuestion("timer"); draw(); toast(cv.dataset.v === "off" ? "Hamma savolda bitta personaj" : "Har savolda boshqa personaj harakati"); return; }
      const sg = tg.closest("[data-seg2] button");
      if (sg) { const name = sg.parentElement.dataset.seg2, v = sg.dataset.v; if (name === "T") { L.T = +v; replan(); } else if (name === "cmtWhere") { L.cmtWhere = v === "pick" ? P.questions.map((_, i) => i) : v; replan(); } else L[name] = v; state.save(); renderProps(); draw(); return; }
      const tog = tg.closest("[data-tog]");
      if (tog) {
        const k = tog.dataset.tog;
        if (k.startsWith("show:")) { const el2 = k.slice(5); L.hide = L.hide || {}; L.hide[el2] = !L.hide[el2]; if (el2 === "cmt" && !L.hide.cmt) L.cmtOn = true; }
        else if (k === "hideImage") P.settings.hideImage = !P.settings.hideImage;
        else if (k === "charVisible") L.mute.char = !L.mute.char;
        else L[k] = !L[k];
        tog.classList.toggle("on"); replan(); state.save(); draw(); return;
      }
      const rst = tg.closest("[data-reset]"); if (rst) { if (L.pos) delete L.pos[rst.dataset.reset]; state.save(); renderProps(); draw(); return; }
      if (tg.closest("[data-cmtoff]")) { L.cmtOn = false; replan(); state.save(); selectEl(null); renderLib(); draw(); toast("Stiker o'chirildi"); return; }
      const cq = tg.closest("[data-cmtq]"); if (cq) { const set = new Set(L.cmtWhere); cq.checked ? set.add(+cq.dataset.cmtq) : set.delete(+cq.dataset.cmtq); L.cmtWhere = [...set].sort((a, b) => a - b); replan(); state.save(); draw(); return; }
      const swc = tg.closest("[data-sw]"); if (swc) { L[swc.dataset.sw] = swc.dataset.v; state.save(); renderProps(); draw(); return; }
      const scb = tg.closest("[data-sc]"); if (scb) { const s = plan.scenes[+scb.dataset.sc]; seek(s.type === "q" ? s.ts + .3 : s.s + (s.end - s.s) * .55); return; }
      if (tg.closest("#playBtn")) { S.playing ? pause() : play(); return; }
      if (tg.closest("#prevQ") || tg.closest("#nextQ")) {
        const marks = plan.scenes.map(s => s.s), next = !!tg.closest("#nextQ");
        seek(next ? marks.find(m => m > S.t + .05) ?? plan.total : [...marks].reverse().find(m => m < S.t - .3) ?? 0); return;
      }
      if (tg.closest("#muteBtn")) { S.muted = !S.muted; player.setMuted(S.muted); $("#muteBtn").innerHTML = icon(S.muted ? "volX" : "vol"); return; }
      const rs = tg.closest("#ratioSeg button"); if (rs) { P.settings.ratio = rs.dataset.v; $$("#ratioSeg button").forEach(b => b.classList.toggle("on", b === rs)); state.save(); fit(); renderLib(); return; }
    });
    body.addEventListener("change", e => { if (e.target.id === "trScene") { S.trScene = e.target.value === "all" ? 0 : +e.target.value; renderLib(); } });
    body.addEventListener("input", e => {
      const r = e.target.closest("[data-range]");
      if (r) { const k = r.dataset.range, v = +r.value; r.nextElementSibling.textContent = v + "%";
        if (k.startsWith("size:")) { const el2 = k.slice(5); L.pos = L.pos || {}; L.pos[el2] = { ...tf(P, el2), s: v / 100 }; draw(); }
        else if (k === "charScale") { L.charScale = v / 100; draw(); } else L.vol[k] = v; state.save(); return; }
      if (e.target.id === "libSearch") { S.search = e.target.value.trim(); renderLib(); return; }
      if (e.target.id === "seek") { const x = +e.target.value / 1000 * plan.total; if (S.playing) pause(); S.t = x; draw(); return; }
      if (e.target.id === "hookL1" || e.target.id === "hookL2") { P.hook = [$("#hookL1").value, $("#hookL2").value].join("|"); state.save(); draw(); return; }
      if (e.target.id === "introT") { P.introTitle = e.target.value; P.introTitleEdited = true; state.save(); draw(); return; }
      if (e.target.dataset.text) { L[e.target.dataset.text] = e.target.value; state.save(); draw(); return; }
      if (e.target.dataset.qtext) { const q = P.questions[+e.target.dataset.qtext]; q.q = e.target.value; q.vq = null; state.save(); replan(); draw(); }
    });
    const onKey = e => {
      if (exporting || e.target.matches("input, select, textarea") || !$("#modal").hidden) return;
      if (e.code === "Space") { e.preventDefault(); S.playing ? pause() : play(); }
      else if (e.key === "ArrowRight") seek(S.t + 1);
      else if (e.key === "ArrowLeft") seek(S.t - 1);
      else if (e.key === "Escape") selectEl(null);
    };
    document.addEventListener("keydown", onKey);
    const ro = new ResizeObserver(() => fit()); ro.observe($("#stageWrap"));

    /* ---------- eksport ---------- */
    function updateExportMeta() { const s = exportSize(P); $("#expMeta").textContent = `${s.w}×${s.h} · ${fmt(plan.total, false)}`; $$("#qualSeg button").forEach(b => b.classList.toggle("on", b.dataset.v === P.export.quality)); }
    $("#expBtn").onclick = e => { e.stopPropagation(); updateExportMeta(); $("#expPop").hidden = !$("#expPop").hidden; };
    $("#qualSeg").onclick = e => { const b = e.target.closest("button"); if (b) { P.export.quality = b.dataset.v; state.save(); updateExportMeta(); } };
    const closePop = e => { if (!e.target.closest(".export-wrap")) { const p = $("#expPop"); if (p) p.hidden = true; } };
    document.addEventListener("click", closePop);
    $("#expGo").onclick = async () => {
      $("#expPop").hidden = true; pause();
      const ctrl = new AbortController(); exporting = ctrl;
      const card = $("#modalCard"), m = $("#modal");
      card.innerHTML = `<h3>Video tayyorlanmoqda</h3><p class="muted" id="exStep">Boshlanmoqda…</p><div class="progress"><i id="exBar"></i></div>
        <div class="modal-actions"><button class="btn ghost" id="exCancel">${t("Bekor qilish")}</button></div>`;
      m.hidden = false; m.onclick = null;
      $("#exCancel").onclick = () => ctrl.abort();
      try {
        const r = await exportVideo(P, res, { signal: ctrl.signal, onProgress: (s, p) => { const a = $("#exStep"), b = $("#exBar"); if (a) a.textContent = s; if (b) b.style.width = Math.round(p * 100) + "%"; } });
        m.hidden = true;
        if (r) {
          const v = await modal(`<h3>${t("Video tayyor!")}</h3><p class="muted">${esc(r.target)}</p><p class="faint">${r.w}×${r.h} · ${fmt(r.seconds, false)}</p>`,
            [{ v: "ok", l: t("Yopish"), cls: "ghost" }, { v: "show", l: t("Papkada ko'rsatish"), cls: "gold" }]);
          if (v === "show") turon.shell.show(r.target);
        }
      } catch (er) { m.hidden = true; if (er?.name !== "AbortError") toast("Eksport xatosi: " + errorText(er), true); else toast("Eksport bekor qilindi"); }
      finally { exporting = null; draw(); }
    };

    // boshlang'ich holat
    $$("#ratioSeg button").forEach(b => b.classList.toggle("on", b.dataset.v === P.settings.ratio));
    loadFont(L.font).then(() => draw());
    kitWait([L.timer, L.clock]).then(() => draw());
    if (L.charKind === "live") liveIdsUsed(P).forEach(id => res.clip(id).extract().catch(() => {}));
    prepareAudio(P, plan).catch(() => {});
    renderRail(); renderLib(); renderProps(); renderScenes(); fit();
    paintIcons(body);
    return () => {
      alive2 = false; pause(); musicStop(); stopHover(); observer?.disconnect(); ro.disconnect();
      document.removeEventListener("keydown", onKey); document.removeEventListener("click", closePop);
      exporting?.abort();
      if (player.ctx) player.ctx.close().catch(() => {});
    };
  }
}
