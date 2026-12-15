// Quiz video dvigateli: sahnalar rejasi + kadrni chizish.
// Savol sahnasi shu faylda chiziladi; fon, taymer, soat, personaj, belgi, stiker, o'tish, intro, huk va outro —
// eski Turon Gold dvigatelining asl funksiyalari (oldkit.js orqali). Preview va MP4 eksport bitta funksiyadan foydalanadi.
import { topicOf, cover } from "../data.js";
import { isDetective } from "./detective.js";
import { K, canvas as kitCanvas, drawIntro, drawHook, drawOutro, FONT_STACK, loadFont, kitWait, timerRatio, items as kitItems } from "./oldkit.js";

export const CAT = window.TG_CATALOG;
export const A = "app://turon/assets/quiz/";
export const INTRO_LEN = 4.5, HOOK_LEN = 3.2, OUTRO_LEN = 5.5, ANS_MIN = 3.6, READ_MIN = 1.4, WIPE = 0.5;
export const liveOf = id => CAT.live.find(x => x.id === id);
export const liveName = it => it ? it.lab.split(" — ").pop() : "";

/* ---------------- har savolda boshqa fon va personaj ----------------
   L.bgVary:   "off" — hamma savolda bitta fon; "family" — tanlangan fon to'plamidan har savolga boshqa rang/variant;
               "all" — hamma fonlar orasidan har savolga boshqasi.
   L.charVary: "off" — bitta harakat; "moves" — o'sha personaj, har savolda boshqa harakat;
               "persona" — har savolda boshqa personaj (panda, tulki, sher…).
   1-savol doim siz tanlagan fon/personaj bilan boshlanadi. */
export const BG_VARY = [["off", "Bitta"], ["family", "Shu to'plamdan"], ["all", "Har xil"]];
export const CHAR_VARY = [["off", "Bitta"], ["moves", "Harakati boshqa"], ["persona", "Personaji boshqa"]];
const rot = (list, cur, i) => { if (!list.length) return cur; const s = Math.max(0, list.indexOf(cur)); return list[(s + i) % list.length]; };
export function bgFor(L, i) {
  const mode = L.bgVary || "off"; if (mode === "off" || !i) return L.bg;
  let list = []; try { list = kitItems("bg"); } catch {}
  if (!list.length) return L.bg;
  const cur = list.find(x => x.id === L.bg);
  if (mode === "family") list = list.filter(x => x.cat === cur?.cat);
  else list = list.map((x, k) => [x, (k * 7919) % 104729]).sort((a, b) => a[1] - b[1]).map(x => x[0]);   // aralash, lekin har safar bir xil tartib
  return rot(list.map(x => x.id), L.bg, i);
}
const PERSONAS = () => [...new Set(CAT.live.map(x => x.p))].filter(p => CAT.live.some(x => x.p === p && x.r === "think") && CAT.live.some(x => x.p === p && x.r === "win"));
export function charFor(L, i) {
  const mode = L.charVary || "off";
  if (mode === "off" || !i) return { think: L.think, win: L.win };
  const of = (p, r) => CAT.live.filter(x => x.p === p && x.r === r).map(x => x.id);
  if (mode === "moves") { const p = liveOf(L.think)?.p; return { think: rot(of(p, "think"), L.think, i), win: rot(of(liveOf(L.win)?.p || p, "win"), L.win, i) }; }
  const ps = PERSONAS(), p0 = liveOf(L.think)?.p, p = rot(ps, p0, i);
  if (p === p0) return { think: L.think, win: L.win };
  const th = of(p, "think"), wi = of(p, "win");
  return { think: th[i % th.length], win: wi[i % wi.length] };
}
// Video uchun kerak bo'ladigan barcha jonli personaj kliplari
export function liveIdsUsed(P) {
  const L = P.look; if (L.charKind !== "live") return [];
  const n = Math.max(1, P.questions?.length || 1), s = new Set();
  for (let i = 0; i < n; i++) { const c = charFor(L, i); s.add(c.think); s.add(c.win); }
  return [...s].filter(Boolean);
}

export function defaultLook() {
  return {
    T: 5, bg: "rays:0", opt: "plain", charKind: "live", charPos: "left", charScale: 1, flip: false,
    think: "L002", win: "L003", drawChar: "kid",
    timer: "stripes", clock: "alarm-blue", showClock: true, mark: "check", cmt: "pill-red", cmtOn: false,
    trans: "auto", intro: "classic", hookStyle: "classic", hookOn: true, outro: "classic-fon",
    font: "Luckiest Guy", qColor: "#ffffff", hl: "#ffd23f", showWm: true, wmText: "VIDEORA PRO",
    music: "file-6", sfx: { trans: "auto", tick: "clock", timeup: "x.buzzer", ans: "ding", hook: "trans.impact", word: "x.softpop", cmt: "x.notif", outro: "ans.fanfare" },
    vol: { music: 35, sfx: 80, voice: 100 }, mute: {}, pos: {}, hide: {}, cmtWhere: "last"
  };
}
const AUTO_TR = ["fade", "fadeblack", "blurfade", "zoomin", "lightleak", "slideL", "pushL", "whipL", "circleOpen"];
// L.transAt[k] — shu sahnaga alohida tanlangan o'tish; bo'lmasa umumiy L.trans
export const transFor = (L, k) => { const v = L.transAt?.[k] ?? L.trans; return v === "auto" ? AUTO_TR[(k * 7 + 3) % AUTO_TR.length] : v; };

/* ---------------- sahnalar rejasi ---------------- */
export function buildPlan(P) {
  const L = P.look, scenes = [], events = [], voices = [];
  let t = 0;
  const ev = (time, place) => { if (L.sfx[place] && L.sfx[place] !== "none") events.push({ t: time, kind: place, id: L.sfx[place] }); };
  if (L.intro && L.intro !== "none") { scenes.push({ type: "intro", s: t, end: t + INTRO_LEN }); ev(t + 0.3, "word"); t += INTRO_LEN; }
  if (L.hookOn && String(P.hook || "").trim()) { scenes.push({ type: "hook", s: t, end: t + HOOK_LEN }); ev(t + 0.05, "hook"); t += HOOK_LEN; }
  const vOn = P.voice.mode !== "none";
  P.questions.forEach((q, i) => {
    const vq = vOn ? q.vq : null, va = vOn && P.voice.readAnswer ? q.va : null;
    const read = Math.max(READ_MIN, (vq?.dur || 0) + 0.35);
    const s = t, ts = s + read, js = ts + L.T, end = js + Math.max(isDetective(P) ? 4.5 : ANS_MIN, (va?.dur || 0) + 1.2);
    scenes.push({ type: "q", i, q, s, ts, js, end });
    if (/^tt-/.test(L.sfx.tick || "")) events.push({ t: ts, kind: "tickfile", id: L.sfx.tick, dur: L.T });
    else for (let k = 0; k < L.T; k++) ev(ts + k, "tick");
    ev(js, "timeup"); ev(js + 0.05, "ans");
    if (cmtShown(L, i, P.questions.length)) ev(js + 0.7, "cmt");
    if (vq?.url) voices.push({ t: s + 0.15, url: vq.url, off: vq.off || 0, dur: vq.dur, label: "Savol " + (i + 1) });
    if (va?.url) voices.push({ t: js + 0.35, url: va.url, off: va.off || 0, dur: va.dur, label: "Javob " + (i + 1) });
    t = end;
  });
  if (L.outro && L.outro !== "none") { scenes.push({ type: "outro", s: t, end: t + OUTRO_LEN }); ev(t + 0.1, "outro"); t += OUTRO_LEN; }
  scenes.forEach((sc, k) => { if (k > 0 && transFor(L, k) !== "none") ev(sc.s, "trans"); });
  const qs = scenes.filter(s => s.type === "q");
  return { scenes, items: qs, events, voices, total: Math.max(t, 1) };
}
export function sceneIndex(plan, t) { let k = 0; plan.scenes.forEach((s, i) => { if (t >= s.s) k = i; }); return k; }
export function sceneAt(plan, t) { const sc = plan.scenes[sceneIndex(plan, t)]; return { sc, it: sc?.type === "q" ? sc : plan.items.find(x => x.s >= (sc?.s ?? 0)) || plan.items[0] }; }

/* ---------------- resurslar ---------------- */
const once = (el, ev) => new Promise((ok, bad) => { el.addEventListener(ev, ok, { once: true }); el.addEventListener("error", () => bad(new Error("Yuklanmadi")), { once: true }); });
class LiveClip {
  constructor(id, res) {
    this.id = id; this.info = liveOf(id); this.res = res; this.frames = null; this.fps = 24;
    const v = this.video = document.createElement("video");
    Object.assign(v, { muted: true, loop: true, playsInline: true, preload: "auto", src: A + "live/" + id + ".webm" });
    v.addEventListener("loadedmetadata", () => { if (v.duration) this.fps = (this.info?.n || 96) / v.duration; });
    v.addEventListener("loadeddata", () => res.changed());
    v.play().catch(() => {});
  }
  image(local) {
    if (this.frames) return this.frames[Math.floor(Math.max(0, local) * this.fps) % this.frames.length];
    return this.video.readyState >= 2 ? this.video : null;
  }
  extract() {
    if (!this._p) this._p = (async () => {
      const v = document.createElement("video");
      Object.assign(v, { muted: true, playsInline: true, preload: "auto", src: A + "live/" + this.id + ".webm" });
      await once(v, "loadeddata");
      const n = this.info?.n || 96, dur = v.duration || 4, frames = [];
      for (let i = 0; i < n; i++) { v.currentTime = Math.min(dur - 0.001, (i + 0.5) * dur / n); await once(v, "seeked"); frames.push(await createImageBitmap(v)); }
      this.fps = n / dur; this.frames = frames; this.res.changed();
    })();
    return this._p;
  }
}
export class Resources {
  constructor(onChange) { this.onChange = onChange || (() => {}); this.imgs = new Map(); this.clips = new Map(); this._t = 0; }
  changed() { cancelAnimationFrame(this._t); this._t = requestAnimationFrame(() => this.onChange()); }
  img(url) {
    if (!url) return null;
    let e = this.imgs.get(url);
    if (!e) { const im = new Image(); e = { im, ok: false }; this.imgs.set(url, e); im.onload = () => { e.ok = true; this.changed(); }; im.src = url; }
    return e.ok ? e.im : null;
  }
  waitImg(url) { const im = this.img(url); if (im || !url) return Promise.resolve(im); const e = this.imgs.get(url); return new Promise(ok => { e.im.addEventListener("load", () => ok(e.im), { once: true }); e.im.addEventListener("error", () => ok(null), { once: true }); }); }
  clip(id) { let c = this.clips.get(id); if (!c) { c = new LiveClip(id, this); this.clips.set(id, c); } return c; }
  qImages(P) { return P.questions.map(q => this.img(q.image) || this.img(topicCover(P))); }
  async prepare(P, onStep) {
    onStep?.("Rasmlar yuklanmoqda…");
    await Promise.all([topicCover(P), ...P.questions.map(q => q.image)].map(u => this.waitImg(u)));
    if (P.look.font) await loadFont(P.look.font);
    await kitWait([P.look.timer, P.look.clock]);
    if (P.look.charKind === "live") { onStep?.("Personajlar tayyorlanmoqda…"); await Promise.all(liveIdsUsed(P).map(id => this.clip(id).extract())); }
  }
}
const topicCover = P => { const t = topicOf(P.template, P.topic); return t ? cover(t.cover) : null; };

/* ---------------- joylashuv (asos o'lchamida) ---------------- */
export function baseSize(P) { return P.settings.ratio === "9:16" ? { w: 1080, h: 1920 } : { w: 1920, h: 1080 }; }
export function layout(P) {
  const L = P.look, v = P.settings.ratio === "9:16", B = {};
  if (isDetective(P)) { // detektiv: rasm butun kadrda, tepada qizil savol banneri
    const W = v ? 1080 : 1920, H = v ? 1920 : 1080;
    B.image = { x: 24, y: 24, w: W - 48, h: H - 48 };
    B.question = { x: 60, y: 40, w: W - 120, h: v ? 220 : 150 };
    B.timer = { x: W / 2 - 400, y: H - (v ? 230 : 150), w: 800, h: 110 };
    B.clock = { x: W - 230, y: v ? 290 : 210, w: 190, h: 190 };
    B.options = { x: 60, y: H - (v ? 420 : 300), w: W - 120, h: v ? 260 : 220 }; // izoh qutisi
    B.char = { x: -9999, y: -9999, w: 1, h: 1 };
    B.cmt = { x: W - 480, y: H - 200, w: 440, h: 150 };
    B.watermark = { x: W - 380, y: H - 70, w: 340, h: 40 };
    return B;
  }
  const live = liveOf(L.think), ar = L.charKind === "live" ? (live?.w || 300) / (live?.h || 360) : 0.62;
  if (!v) {
    B.question = { x: 140, y: 34, w: 1640, h: 200 };
    B.image = { x: 110, y: 262, w: 900, h: 560 };
    B.options = { x: 1175, y: 288, w: 705, h: 3 * 120 + 2 * 30, row: 120, gap: 30 };
    B.timer = { x: 560, y: 892, w: 800, h: 110 };
    B.clock = { x: 1700, y: 20, w: 200, h: 200 };
    const hh = 360 * L.charScale; B.char = { x: L.charPos === "right" ? 1910 - hh * ar : L.charPos === "center" ? 960 - hh * ar / 2 : 10, y: 1080 - hh, w: hh * ar, h: hh };
    B.cmt = { x: 1420, y: 880, w: 440, h: 150 };
    B.watermark = { x: 1560, y: 1030, w: 340, h: 40 };
  } else {
    B.question = { x: 60, y: 120, w: 960, h: 280 };
    B.image = { x: 70, y: 420, w: 940, h: 590 };
    B.options = { x: 86, y: 1060, w: 908, h: 3 * 132 + 2 * 30, row: 132, gap: 30 };
    B.timer = { x: 280, y: 1560, w: 720, h: 110 };
    B.clock = { x: 860, y: 24, w: 200, h: 200 };
    const hh = 290 * L.charScale; B.char = { x: L.charPos === "right" ? 1070 - hh * ar : L.charPos === "center" ? 540 - hh * ar / 2 : 10, y: 1920 - hh, w: hh * ar, h: hh };
    B.cmt = { x: 600, y: 1700, w: 440, h: 150 };
    B.watermark = { x: 720, y: 1870, w: 340, h: 40 };
  }
  return B;
}

// Foydalanuvchi suring/kattalashtirgan joylashuv: L.pos[el] = {dx, dy, s}
export const tf = (P, el) => ({ dx: 0, dy: 0, s: 1, ...(P.look.pos?.[el] || {}) });
export function boxes(P) {
  const B = layout(P), out = {};
  for (const [el, b] of Object.entries(B)) { const t = tf(P, el), cx = b.x + b.w / 2 + t.dx, cy = b.y + b.h / 2 + t.dy; out[el] = { ...b, x: cx - b.w * t.s / 2, y: cy - b.h * t.s / 2, w: b.w * t.s, h: b.h * t.s }; }
  return out;
}
function xf(g, P, el, b, u) {
  const t = tf(P, el); if (!t.dx && !t.dy && t.s === 1) return;
  const cx = (b.x + b.w / 2) * u, cy = (b.y + b.h / 2) * u;
  g.translate(cx + t.dx * u, cy + t.dy * u); g.scale(t.s, t.s); g.translate(-cx, -cy);
}
const hidden = (L, el) => !!L.hide?.[el];
export function cmtShown(L, i, n) { if (!L.cmtOn) return false; const w = L.cmtWhere || "last"; return w === "all" ? true : w === "last" ? i === n - 1 : Array.isArray(w) && w.includes(i); }

/* ---------------- chizish yordamchilari ---------------- */
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function wrapRich(g, text, width) {
  // *so'z* — ajratilgan so'z
  const words = String(text).split(/\s+/).filter(Boolean).map(w => ({ w: w.replace(/\*/g, ""), hl: /\*/.test(w) }));
  let open = false; const tokens = String(text).split(/\s+/).filter(Boolean).map(w => { const starts = w.startsWith("*"), ends = w.endsWith("*") && w.length > 1; const hl = open || starts; if (starts) open = !ends; else if (ends && open) open = false; return { w: w.replace(/\*/g, ""), hl }; });
  void words;
  const lines = []; let cur = [], cw = 0;
  for (const tk of tokens) {
    const ww = g.measureText((cur.length ? " " : "") + tk.w).width;
    if (cw + ww > width && cur.length) { lines.push(cur); cur = [tk]; cw = g.measureText(tk.w).width; }
    else { cur.push(tk); cw += ww; }
  }
  if (cur.length) lines.push(cur);
  return lines;
}
function fitRich(g, text, fam, max, min, width, maxLines) {
  for (let s = max; s >= min; s -= 2) { g.font = `${s}px ${fam}`; const L = wrapRich(g, text, width); if (L.length <= maxLines) return { size: s, lines: L }; }
  g.font = `${min}px ${fam}`; return { size: min, lines: wrapRich(g, text, width).slice(0, maxLines) };
}
function drawRichLine(g, line, cx, y, col, hl, shadow) {
  const full = line.map(t => t.w).join(" "), w = g.measureText(full).width;
  let x = cx - w / 2;
  g.textAlign = "left";
  line.forEach((t, i) => {
    const s = (i ? " " : "") + t.w;
    if (shadow) { g.fillStyle = "rgba(0,0,0,.45)"; g.fillText(s, x, y + shadow); }
    g.lineWidth = Math.max(4, parseFloat(g.font) * .09); g.strokeStyle = "rgba(20,10,40,.85)"; g.lineJoin = "round"; g.strokeText(s, x, y);
    g.fillStyle = t.hl ? hl : col; g.fillText(s, x, y);
    x += g.measureText(s).width;
  });
}
function containRect(im, x, y, w, h) {
  const iw = im.naturalWidth || im.videoWidth || im.width, ih = im.naturalHeight || im.videoHeight || im.height;
  const s = Math.min(w / iw, h / ih), cw = iw * s, ch = ih * s;
  return { x: x + (w - cw) / 2, y: y + (h - ch) / 2, w: cw, h: ch };
}
function drawCover(g, im, x, y, w, h) {
  const iw = im.naturalWidth || im.videoWidth || im.width, ih = im.naturalHeight || im.videoHeight || im.height;
  const s = Math.max(w / iw, h / ih), sw = w / s, sh = h / s;
  g.drawImage(im, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
}
export function imageContentRect(P, res, q) {
  const I = layout(P).image, im = res.img(q.image) || res.img(topicCover(P));
  return im ? containRect(im, I.x, I.y, I.w, I.h) : I;
}

/* ---------------- savol sahnasi ---------------- */
function drawDetective(sc, l, t, P, plan, res) {
  const ow = K(), g = ow.ctx, W = ow.W, L = P.look, base = baseSize(P), k = W / base.w, B = layout(P);
  const q = sc.q, reveal = t >= sc.js, v = P.settings.ratio === "9:16";
  const rem = t < sc.ts ? 1 : Math.max(0, 1 - (t - sc.ts) / L.T);
  const fam = FONT_STACK(L.font || "Luckiest Guy");
  ow.background(t, bgFor(L, sc.i));
  g.save(); g.scale(k, k);
  const I = B.image, im = res.img(q.image);
  g.save(); rr(g, I.x, I.y, I.w, I.h, 22); g.clip();
  let C = I;
  if (im) { g.filter = "blur(26px) brightness(.6)"; drawCover(g, im, I.x - 40, I.y - 40, I.w + 80, I.h + 80); g.filter = "none"; C = containRect(im, I.x, I.y, I.w, I.h); g.drawImage(im, C.x, C.y, C.w, C.h); }
  else { g.fillStyle = "#2a1d55"; g.fillRect(I.x, I.y, I.w, I.h); g.fillStyle = "rgba(255,255,255,.5)"; g.font = `900 60px ${fam}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("RASM", I.x + I.w / 2, I.y + I.h / 2); }
  g.restore();
  // A/B/C belgilari gumonlanuvchilar ustida
  const cols = ["#e8243c", "#2f6bff", "#22a35a"], bad = q.badges || [{ x: .2, y: .34 }, { x: .5, y: .34 }, { x: .8, y: .34 }];
  bad.forEach((b, i) => {
    const ok = i === q.a, x = C.x + b.x * C.w, y = C.y + b.y * C.h;
    const pulse = reveal && ok ? 1.15 + .08 * Math.sin((t - sc.js) * 8) : 1, r = (v ? 52 : 46) * pulse;
    g.save(); if (reveal && !ok) g.globalAlpha = .35;
    if (reveal && ok) { g.beginPath(); g.arc(x, y, r + 14, 0, Math.PI * 2); g.strokeStyle = "#ffd23f"; g.lineWidth = 8; g.stroke(); }
    g.beginPath(); g.arc(x, y + 5, r, 0, Math.PI * 2); g.fillStyle = "rgba(0,0,0,.35)"; g.fill();
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = reveal && ok ? "#22a35a" : cols[i]; g.fill(); g.lineWidth = 7; g.strokeStyle = "#fff"; g.stroke();
    g.fillStyle = "#fff"; g.font = `900 ${r * 1.15}px "Segoe UI", sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("ABC"[i], x, y + 3);
    g.restore();
  });
  // qizil savol banneri
  const Q = B.question;
  g.save(); xf(g, P, "question", Q, 1);
  g.save(); g.shadowColor = "rgba(0,0,0,.45)"; g.shadowBlur = 24; g.shadowOffsetY = 8; rr(g, Q.x, Q.y, Q.w, Q.h, 16); g.fillStyle = "#d61f2c"; g.fill(); g.restore();
  rr(g, Q.x, Q.y, Q.w, Q.h, 16); g.lineWidth = 5; g.strokeStyle = "#fff"; g.stroke();
  const badge = `${sc.i + 1}/${plan.items.length}`;
  const ft = fitRich(g, String(q.q).toUpperCase(), fam, v ? 78 : 70, 36, Q.w - 60, 2);
  g.font = `${ft.size}px ${fam}`;
  const lh = ft.size * 1.08, top = Q.y + Q.h / 2 - (ft.lines.length * lh) / 2 + ft.size * .82;
  ft.lines.forEach((line, i) => drawRichLine(g, line, Q.x + Q.w / 2, top + i * lh, "#ffffff", "#ffd23f", 4));
  g.font = `800 ${v ? 30 : 26}px "Segoe UI", sans-serif`; const bw = g.measureText(badge).width + 30;
  rr(g, Q.x + Q.w / 2 - bw / 2, Q.y + Q.h - 18, bw, 36, 18); g.fillStyle = "#ffd23f"; g.fill(); g.fillStyle = "#191205"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(badge, Q.x + Q.w / 2, Q.y + Q.h);
  g.restore();
  // izoh (nima uchun aybdor)
  if (reveal && q.explain) {
    const O = B.options, a = Math.min(1, (t - sc.js - .3) / .35);
    if (a > 0) {
      g.save(); xf(g, P, "options", O, 1); g.globalAlpha = a; g.translate(0, (1 - a) * 40);
      g.font = `700 ${v ? 46 : 40}px "Segoe UI", sans-serif`;
      const lines = wrapRich(g, q.explain, O.w - 200).slice(0, 3), h = Math.max(O.h * .6, lines.length * (v ? 56 : 50) + 50), y0 = O.y + O.h - h;
      rr(g, O.x, y0, O.w, h, 20); g.fillStyle = "rgba(10,6,30,.88)"; g.fill(); g.lineWidth = 4; g.strokeStyle = "#ffd23f"; g.stroke();
      g.beginPath(); g.arc(O.x + 80, y0 + h / 2, 48, 0, Math.PI * 2); g.fillStyle = "#22a35a"; g.fill();
      g.fillStyle = "#fff"; g.font = `900 54px "Segoe UI", sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("ABC"[q.a], O.x + 80, y0 + h / 2 + 2);
      g.font = `700 ${v ? 46 : 40}px "Segoe UI", sans-serif`; g.textAlign = "left"; g.textBaseline = "middle";
      lines.forEach((line, i) => { g.fillStyle = "#fff"; g.fillText(line.map(x => x.w).join(" "), O.x + 150, y0 + h / 2 + (i - (lines.length - 1) / 2) * (v ? 56 : 50)); });
      g.restore();
    }
  }
  g.restore();
  if (!L.mute.timer && !hidden(L, "timer") && !reveal) {
    const T = B.timer, cx = (T.x + T.w / 2) * k, cy = (T.y + T.h / 2) * k, r = timerRatio(L.timer), s2 = (r >= 1.8 ? Math.min(150, (T.w / 2) / r) : 92) * k;
    g.save(); xf(g, P, "timer", T, k); try { ow.drawTimer(L.timer, cx, cy, s2, rem, Math.ceil(rem * L.T - 1e-6), L.T, t); } catch {} g.restore();
  }
  if (L.showClock && L.clock && !hidden(L, "clock")) {
    const Cc = B.clock; g.save(); xf(g, P, "clock", Cc, k); g.translate((Cc.x + Cc.w / 2) * k, (Cc.y + Cc.h / 2) * k);
    try { ow.clockIcon(L.clock, 0, 0, Cc.h / 2 * k, 1 - rem); } catch {} g.restore();
  }
  if (cmtShown(L, sc.i, plan.items.length) && !hidden(L, "cmt") && reveal && t - sc.js > 1.2) {
    const Cm = B.cmt; g.save(); xf(g, P, "cmt", Cm, k); try { ow.drawCmt(L.cmt, t - sc.js - 1.2, t, (Cm.x + Cm.w / 2) * k, (Cm.y + Cm.h / 2) * k, Cm.w * k); } catch {} g.restore();
  }
}
function drawQuestion(sc, l, t, P, plan, res) {
  if (isDetective(P)) return drawDetective(sc, l, t, P, plan, res);
  const ow = K(), g = ow.ctx, W = ow.W, H = ow.H, L = P.look, base = baseSize(P), k = W / base.w, B = layout(P);
  const q = sc.q, reveal = t >= sc.js, v = P.settings.ratio === "9:16";
  const rem = t < sc.ts ? 1 : Math.max(0, 1 - (t - sc.ts) / L.T);
  const fam = FONT_STACK(L.font || "Luckiest Guy");
  ow.background(t, bgFor(L, sc.i));
  g.save(); g.scale(k, k);
  // rasm: butun ko'rinadi (kesilmaydi), atrofi xiralashtirilgan fon
  const I = B.image, im = res.img(q.image) || res.img(topicCover(P));
  g.save(); xf(g, P, "image", I, 1);
  g.save(); g.shadowColor = "rgba(0,0,0,.4)"; g.shadowBlur = 40; g.shadowOffsetY = 18;
  rr(g, I.x - 9, I.y - 9, I.w + 18, I.h + 18, 34); g.fillStyle = "#fff"; g.fill(); g.restore();
  g.save(); rr(g, I.x, I.y, I.w, I.h, 26); g.clip();
  if (im) {
    g.filter = "blur(26px) brightness(.65)"; drawCover(g, im, I.x - 40, I.y - 40, I.w + 80, I.h + 80); g.filter = "none";
    const C = containRect(im, I.x, I.y, I.w, I.h); g.drawImage(im, C.x, C.y, C.w, C.h);
    // logoni yopish
    if (q.mask) {
      const out = reveal ? Math.min(1, (t - sc.js) / .35) : 0;
      if (out < 1) {
        const r = q.mask.size * Math.min(C.w, C.h) / 2 * (1 - out) * (1 + .03 * Math.sin(t * 5));
        const mx = C.x + q.mask.cx * C.w, my = C.y + q.mask.cy * C.h;
        g.beginPath(); g.arc(mx, my, r, 0, Math.PI * 2); g.fillStyle = "#e8243c"; g.fill();
        g.lineWidth = Math.max(3, r * .1); g.strokeStyle = "#fff"; g.stroke();
        g.fillStyle = "#fff"; g.font = `900 ${r * 1.25}px "Segoe UI", sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("?", mx, my + r * .06);
      }
    }
  } else { g.fillStyle = "#2a1d55"; g.fillRect(I.x, I.y, I.w, I.h); }
  if (!reveal && P.settings.hideImage) { g.fillStyle = "rgba(20,10,50,.86)"; g.fillRect(I.x, I.y, I.w, I.h); g.fillStyle = "#fff"; g.font = `900 220px ${fam}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("?", I.x + I.w / 2, I.y + I.h / 2); }
  g.restore(); g.restore();

  // savol
  const Q = B.question;
  g.save(); xf(g, P, "question", Q, 1);
  g.textBaseline = "alphabetic";
  const badge = `${sc.i + 1}/${plan.items.length}`;
  g.font = `800 ${v ? 36 : 32}px "Segoe UI", sans-serif`;
  const bw = g.measureText(badge).width + 44, bh = v ? 52 : 46;
  rr(g, base.w / 2 - bw / 2, Q.y, bw, bh, bh / 2); g.fillStyle = L.hl; g.fill();
  g.fillStyle = "#191205"; g.textAlign = "center"; g.fillText(badge, base.w / 2, Q.y + bh * .72);
  const ft = fitRich(g, q.q, fam, v ? 84 : 80, v ? 46 : 42, Q.w, v ? 3 : 2);
  g.font = `${ft.size}px ${fam}`;
  ft.lines.forEach((line, i) => drawRichLine(g, line, base.w / 2, Q.y + bh + 10 + ft.size * (i + 1) * 1.08, L.qColor, L.hl, 6));
  g.restore();

  // javoblar
  const O = B.options;
  g.save(); xf(g, P, "options", O, 1);
  q.o.forEach((text, i) => {
    const y = O.y + i * (O.row + O.gap), ok = i === q.a;
    g.save();
    if (reveal && ok) { const cx = O.x + O.w / 2, cy = y + O.row / 2, s = 1 + .05 * Math.min(1, (t - sc.js) / .2); g.translate(cx, cy); g.scale(s, s); g.translate(-cx, -cy); }
    if (reveal && !ok) g.globalAlpha *= .42;
    const fill = reveal && ok ? "#2fbf7a" : L.opt === "neon" ? "rgba(10,0,30,.65)" : L.opt === "outline" ? "rgba(255,255,255,.06)" : "#ffffff";
    g.save(); g.shadowColor = L.opt === "neon" && !(reveal && ok) ? "#29f0ff" : "rgba(0,0,0,.3)"; g.shadowBlur = L.opt === "neon" ? 28 : 0; g.shadowOffsetY = L.opt === "neon" ? 0 : 8;
    rr(g, O.x, y, O.w, O.row, 28); g.fillStyle = fill; g.fill(); g.restore();
    if (L.opt !== "plain") { rr(g, O.x, y, O.w, O.row, 28); g.lineWidth = 6; g.strokeStyle = reveal && ok ? "#fff" : L.opt === "neon" ? "#29f0ff" : "#fff"; g.stroke(); }
    const cr = O.row * .3, cx = O.x + 26 + cr, cy = y + O.row / 2;
    g.beginPath(); g.arc(cx, cy, cr, 0, Math.PI * 2); g.fillStyle = reveal && ok ? "#fff" : "#7c5cff"; g.fill();
    g.fillStyle = reveal && ok ? "#2fbf7a" : "#fff"; g.font = `900 ${cr * 1.15}px "Segoe UI", sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("ABC"[i], cx, cy + 2);
    const tx = cx + cr + 24, tw = O.x + O.w - 24 - tx;
    let fs = v ? 54 : 48; g.font = `${fs}px ${fam}`;
    while (fs > 24 && g.measureText(text).width > tw) { fs -= 2; g.font = `${fs}px ${fam}`; }
    g.textAlign = "left"; g.fillStyle = (reveal && ok) || L.opt !== "plain" ? "#fff" : "#1b1340"; g.fillText(text, tx, cy + 3);
    g.restore();
  });
  g.restore();
  g.restore(); // asos o'lchami tugadi

  // javob belgisi (eski dvigatel)
  if (reveal && L.mark && L.mark !== "none" && !hidden(L, "mark")) {
    const y = O.y + q.a * (O.row + O.gap) + O.row / 2;
    g.save(); xf(g, P, "options", O, k);
    try { ow.drawMark(L.mark, (O.x + O.w - 10) * k, y * k, 46 * ow.U, t - sc.js, false); } catch {}
    g.restore();
  }
  // «CORRECT!» — Videora savol dizaynlaridagi kabi (yashil yorliq, ✓, nur va konfetti); taymer o'rnida chiqadi
  if (reveal && !hidden(L, "correct") && ow.qdBanner) {
    const T = B.timer, rv = t - sc.js, bx = base.w / 2, by = T.y + T.h / 2;
    g.save(); g.scale(k, k);
    try { ow.qdConfetti?.(g, bx, by, rv, sc.i + 1); } catch {}
    g.translate(bx, by); g.scale(.9, .9); g.translate(-960, -972);
    try { ow.qdBanner(g, null, [], null, rv); } catch {}
    g.restore();
  }
  // taymer (eski dvigatel: 331 xil, kod bilan chiziladi — sifat yo'qolmaydi)
  if (!L.mute.timer && !hidden(L, "timer") && !reveal) {
    const T = B.timer, cx = (T.x + T.w / 2) * k, cy = (T.y + T.h / 2) * k;
    const appear = Math.min(1, Math.max(0, (t - sc.s) / .35));
    g.save(); xf(g, P, "timer", T, k); g.globalAlpha = appear;
    const r = timerRatio(L.timer), s = (r >= 1.8 ? Math.min(150, (T.w / 2) / r) : 92) * k;
    try { ow.drawTimer(L.timer, cx, cy, s, rem, Math.ceil(rem * L.T - 1e-6), L.T, t); } catch {}
    g.restore();
  }
  // soat
  if (L.showClock && L.clock && !L.mute.timer && !hidden(L, "clock")) {
    const C = B.clock, wob = !reveal && t >= sc.ts ? Math.sin(t * 28) * .04 : 0;
    g.save(); xf(g, P, "clock", C, k); g.translate((C.x + C.w / 2) * k, (C.y + C.h / 2) * k); g.rotate(wob);
    try { ow.clockIcon(L.clock, 0, 0, C.h / 2 * k, 1 - rem); } catch {}
    g.restore();
  }
  // personaj
  if (!L.mute.char && !hidden(L, "char")) {
    const C = B.char;
    g.save(); xf(g, P, "char", C, k);
    if (L.charKind === "live") {
      const cf = charFor(L, sc.i), id = reveal ? cf.win : cf.think, im2 = res.clip(id).image(t - (reveal ? sc.js : sc.s));
      // har bir klip o'z eni-bo'yi nisbatida chiziladi (balandlik va joy o'zgarmaydi)
      const li = liveOf(id), cw = li ? C.h * li.w / li.h : C.w, cx = L.charPos === "right" ? C.x + C.w - cw : L.charPos === "center" ? C.x + (C.w - cw) / 2 : C.x;
      if (im2) { g.save(); if (L.flip) { g.translate((cx + cw) * k, C.y * k); g.scale(-1, 1); g.drawImage(im2, 0, 0, cw * k, C.h * k); } else g.drawImage(im2, cx * k, C.y * k, cw * k, C.h * k); g.restore(); }
    } else if (L.drawChar && L.drawChar !== "none") {
      ow.S.live = false; ow.S.charType = L.drawChar; ow.LROLE = reveal ? "win" : "think";
      g.save(); if (L.flip) { g.translate((C.x * 2 + C.w) * k, 0); g.scale(-1, 1); }
      try { ow.drawChar((C.x + C.w / 2) * k, (C.y + C.h) * k, C.h * k, t - sc.s); } catch {}
      g.restore();
    }
    g.restore();
  }
  // "Comment" stikeri
  if (cmtShown(L, sc.i, plan.items.length) && !hidden(L, "cmt") && reveal && t - sc.js > .6) {
    const C = B.cmt; g.save(); xf(g, P, "cmt", C, k); try { ow.drawCmt(L.cmt, t - sc.js - .6, t, (C.x + C.w / 2) * k, (C.y + C.h / 2) * k, C.w * k); } catch {}
    g.restore();
  }
}

/* ---------------- kadr ---------------- */
let bufA = null, bufB = null;
function drawScene(sc, l, t, P, plan, res, imgs) {
  const ow = K(), c = ow.ctx.canvas;
  if (sc.type === "q") return drawQuestion(sc, l, t, P, plan, res);
  if (sc.type === "intro") { ow.background(t, P.look.bg); drawIntro(c, P.look.intro, P, imgs, l, sc.end - sc.s); return; }
  if (sc.type === "hook") { drawHook(c, P.look.hookStyle, P, imgs, l, t, sc.end - sc.s); return; }
  if (sc.type === "outro") { drawOutro(c, P.look.outro, P, imgs, l, t, P.look.bg); }
}
// c — dvigatel hujjatidagi canvas (oldkit.canvas)
export function drawFrame(c, t, P, plan, res, fade = true) {
  const ow = K(); if (!ow || !plan.scenes.length) return;
  const imgs = res.qImages(P);
  ow.withCtx(c, () => {
    const W = ow.W, H = ow.H, g = ow.ctx;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.filter = "none";
    const k = sceneIndex(plan, t), sc = plan.scenes[k], l = t - sc.s;
    if (k > 0 && transFor(P.look, k) !== "none" && l < WIPE) {
      if (!bufA || bufA.width !== W || bufA.height !== H || bufA.ownerDocument !== ow.document) { bufA = kitCanvas(W, H); bufB = kitCanvas(W, H); }
      const prev = plan.scenes[k - 1];
      ow.withCtx(bufA, () => drawScene(prev, prev.end - prev.s - 0.001, t, P, plan, res, imgs));
      ow.withCtx(bufB, () => drawScene(sc, l, t, P, plan, res, imgs));
      let col = "#7c5cff"; try { col = ow.bgBase(P.look.bg); } catch {}
      try { ow.trDraw(transFor(P.look, k), l / WIPE, bufA, bufB, col); } catch { g.drawImage(bufB, 0, 0); }
    } else drawScene(sc, l, t, P, plan, res, imgs);
    if (P.look.showWm && P.look.wmText && sc.type === "q") {
      const B = layout(P).watermark, kk = W / baseSize(P).w;
      g.save(); xf(g, P, "watermark", B, kk); g.font = `800 ${28 * kk}px "Segoe UI", sans-serif`; g.textAlign = "right"; g.textBaseline = "middle";
      g.fillStyle = "rgba(255,255,255,.6)"; g.fillText(P.look.wmText, (B.x + B.w) * kk, (B.y + B.h / 2) * kk); g.restore();
    }
    // boshida qoradan ochilish
    if (fade && t < .3) { g.fillStyle = `rgba(0,0,0,${1 - t / .3})`; g.fillRect(0, 0, W, H); }
  });
}
