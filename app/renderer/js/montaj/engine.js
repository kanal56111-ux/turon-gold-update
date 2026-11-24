// Tayyor montaj — dvigatel: tayyor rasmlar + tayyor ovoz → vaqt rejasi va kadr chizish.
// Faqat shu bo'lim ishlatadi. Boshqa bo'limlarning kodlari faqat o'qib ishlatiladi (o'zgartirilmaydi).
import { splitAudio } from "../quiz/voicesplit.js";

export const SUB_STYLES = [["classic", "Klassik oq"], ["yellow", "Sariq"], ["bold", "Katta qalin"], ["box", "Qora fonli"], ["karaoke", "Karaoke"], ["neon", "Neon"]];
export const SUB_POS = [["bottom", "Past"], ["middle", "O'rta"], ["top", "Tepa"]];
export const TRANSITIONS = [["fade", "Silliq"], ["black", "Qorayish"], ["flash", "Oq chaqnash"], ["zoom", "Kattalashish"], ["slide", "Surilish"], ["wipe", "Parda"], ["none", "Yo'q (keskin)"]];
export const FITS = [["auto", "Avto"], ["cover", "To'ldirish"], ["blur", "Xira fon"]];
export const FONTS = [["Montserrat", "Montserrat"], ["Oswald", "Oswald"], ["Inter", "Inter"], ["Lora", "Lora"]];
const FONT_W = { Montserrat: [700, 900], Oswald: [600, 700], Inter: [800], Lora: [700] };
export const TR_DUR = 0.6;

export function defaultLook() {
  return { sub: "classic", pos: "bottom", size: 100, font: "Montserrat", subsOn: true, trans: "fade", motion: true, fit: "auto" };
}

/* ---------------- matn ---------------- */
const SENT = /(?<=[.!?…])\s+/u;
export function sentencesOf(text) {
  return String(text || "").replace(/\r/g, "").split(/\n+/).flatMap(p => p.trim().split(SENT)).map(s => s.replace(/\s+/g, " ").trim()).filter(s => /[\p{L}\p{N}]/u.test(s));
}
const wordsOf = s => String(s).split(/\s+/).filter(Boolean);

// Gapni subtitr bo'laklariga bo'lish: har biri ≤ max so'z, teng bo'laklar, tinish belgisida bo'lish afzal
function chunksOf(sentence, max) {
  const w = wordsOf(sentence); if (w.length <= max) return [w];
  const n = Math.ceil(w.length / max), size = Math.ceil(w.length / n), out = []; let i = 0;
  while (i < w.length) {
    let j = Math.min(w.length, i + size);
    // yaqin vergul/nuqta bo'lsa — o'sha yerda bo'lamiz (±2 so'z)
    for (let d = 0; d <= 2 && j < w.length; d++) { if (/[,;:—–]$/.test(w[j - 1 - d] || "") && j - d - i >= 2) { j -= d; break; } if (j + d < w.length && /[,;:—–]$/.test(w[j - 1 + d]) && j + d - i <= max) { j += d; break; } }
    out.push(w.slice(i, j)); i = j;
  }
  return out;
}

/* ---------------- vaqt rejasi ---------------- */
// buf: umumiy ovoz (AudioBuffer). bounds: har bir ovoz faylining boshlanishi (s). nImg: rasmlar soni.
// sentences: gaplar (yoki []). Natija: { total, imgs:[{s,e}], subs:[{text,words,s,e}], sents:[{text,s,e}] }
export function buildTiming(buf, bounds, nImg, sentences, { vertical = false } = {}) {
  const total = buf.duration;
  let sents = [];
  if (sentences.length) {
    // gaplar ovozdagi pauzalarga mos joylashtiriladi (gap uzunligi + haqiqiy sukut joylari)
    const segs = sentences.length === 1 ? [{ off: 0, dur: total }] : splitAudio(buf, sentences, 0.5);
    sents = sentences.map((text, i) => ({ text, s: segs[i].off, e: Math.min(total, segs[i].off + segs[i].dur) }));
    for (let i = 1; i < sents.length; i++) if (sents[i].s < sents[i - 1].s) sents[i].s = sents[i - 1].s;
  }
  // rasm almashadigan joylar
  let cuts = [];
  if (nImg > 1) {
    if (bounds.length === nImg) cuts = bounds.slice(1);                              // har bir rasmga o'z ovoz fayli
    else if (sents.length >= nImg) cuts = pickCuts(sents.map(x => x.s), total, nImg);  // gap boshlarida, teng taqsimlab
    else {                                                                           // gaplar kam — ovozdagi pauzalar bo'yicha
      const segs = splitAudio(buf, Array.from({ length: nImg }, () => "x".repeat(40)), 0.5);
      cuts = segs.slice(1).map(s => s.off);
    }
  }
  const starts = [0, ...cuts], imgs = starts.map((s, i) => ({ s, e: i + 1 < starts.length ? starts[i + 1] : total }));
  // subtitr bo'laklari
  const subs = [], max = vertical ? 5 : 7;
  sents.forEach(se => {
    const parts = chunksOf(se.text, max), chars = parts.map(p => p.join(" ").length + 2), C = chars.reduce((a, b) => a + b, 0);
    let t = se.s; const span = Math.max(0.3, se.e - se.s);
    parts.forEach((p, k) => { const d = span * chars[k] / C; subs.push({ text: p.join(" "), words: p, s: t, e: t + d }); t += d; });
  });
  return { total, imgs, subs, sents };
}
// gap boshlari ichidan nImg-1 ta kesish nuqtasi: har biri ideal (teng) joyga eng yaqin, tartib bilan, takrorlanmasdan
function pickCuts(starts, total, nImg) {
  const cand = starts.slice(1), K = nImg - 1, M = cand.length, ideal = k => total * (k + 1) / nImg;
  const dp = [...Array(K)].map(() => new Float64Array(M).fill(Infinity)), from = [...Array(K)].map(() => new Int32Array(M).fill(-1));
  for (let j = 0; j < M; j++) dp[0][j] = (cand[j] - ideal(0)) ** 2;
  for (let k = 1; k < K; k++) { let best = Infinity, bi = -1; for (let j = k; j < M; j++) { if (dp[k - 1][j - 1] < best) { best = dp[k - 1][j - 1]; bi = j - 1; } if (bi >= 0) { dp[k][j] = best + (cand[j] - ideal(k)) ** 2; from[k][j] = bi; } } }
  let j = -1, bv = Infinity; for (let i = 0; i < M; i++) if (dp[K - 1][i] < bv) { bv = dp[K - 1][i]; j = i; }
  const out = []; for (let k = K - 1; k >= 0 && j >= 0; k--) { out.unshift(cand[j]); j = from[k][j]; }
  return out;
}

/* ---------------- chizish ---------------- */
const FS = f => `"${f}", "Montserrat", "Inter", Arial, sans-serif`;
const ease = x => x < .5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2;

export async function loadFonts(docs, font) {
  const ws = FONT_W[font] || [700];
  await Promise.all(docs.filter(Boolean).flatMap(d => ws.map(async w => {
    try { const ff = new d.defaultView.FontFace(font, `url("app://turon/assets/story/fonts/${font}-${w}.ttf")`, { weight: String(w) }); await ff.load(); d.fonts.add(ff); } catch {}
  })));
}

function drawImg(g, im, W, H, t, s, e, idx, look) {
  if (!im) { g.fillStyle = "#111"; g.fillRect(0, 0, W, H); return; }
  const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, ar = iw / ih, car = W / H;
  const p = Math.max(0, Math.min(1, (t - s) / Math.max(.1, e - s)));
  const z = look.motion ? (idx % 2 ? 1.1 - .08 * p : 1.02 + .08 * p) : 1;              // sekin yaqinlashish / uzoqlashish
  const dx = look.motion ? (idx % 3 === 2 ? (p - .5) * W * .03 : 0) : 0;
  const fit = look.fit === "auto" ? (Math.abs(Math.log(ar / car)) > .3 ? "blur" : "cover") : look.fit;
  if (fit === "blur") {
    const sc = Math.max(W / iw, H / ih) * 1.1; g.save(); g.filter = "blur(28px) brightness(.55)"; g.drawImage(im, (W - iw * sc) / 2, (H - ih * sc) / 2, iw * sc, ih * sc); g.restore();
    const s2 = Math.min(W / iw, H / ih) * z; g.drawImage(im, (W - iw * s2) / 2 + dx, (H - ih * s2) / 2, iw * s2, ih * s2);
  } else {
    const sc = Math.max(W / iw, H / ih) * z; g.drawImage(im, (W - iw * sc) / 2 + dx, (H - ih * sc) / 2, iw * sc, ih * sc);
  }
}

function layout(g, words, width) {
  const lines = []; let line = [], lw = 0; const sp = g.measureText(" ").width;
  for (const w of words) { const ww = g.measureText(w).width; if (line.length && lw + sp + ww > width) { lines.push({ ws: line, w: lw }); line = []; lw = 0; } lw += (line.length ? sp : 0) + ww; line.push(w); }
  if (line.length) lines.push({ ws: line, w: lw });
  return { lines, sp };
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

function drawSub(g, W, H, sub, t, look) {
  const U = Math.min(W, H) / 1080, st = look.sub, big = st === "bold" ? 1.3 : 1, size = 54 * U * (look.size / 100) * big;
  const words = st === "bold" ? sub.words.map(w => w.toLocaleUpperCase()) : sub.words;
  g.save(); g.font = `${st === "bold" ? 900 : 700} ${size}px ${FS(look.font)}`; g.textBaseline = "middle"; g.textAlign = "left";
  const { lines, sp } = layout(g, words, W * (W > H ? .8 : .86)), shown = lines.slice(0, 2), lh = size * 1.25, bh = shown.length * lh;
  const y0 = look.pos === "top" ? 110 * U + lh / 2 : look.pos === "middle" ? H / 2 - bh / 2 + lh / 2 : H - 90 * U - bh + lh / 2;
  const a = Math.min(1, (t - sub.s) / .12, (sub.e - t) / .12);                         // qisqa paydo bo'lish/yo'qolish
  g.globalAlpha = Math.max(0, a);
  const said = st === "karaoke" ? Math.min(words.length, Math.floor(words.length * (t - sub.s) / Math.max(.3, sub.e - sub.s)) + 1) : words.length;
  if (st === "box") {
    shown.forEach((ln, i) => { const y = y0 + i * lh, pad = size * .4; rr(g, W / 2 - ln.w / 2 - pad, y - lh / 2 + size * .04, ln.w + pad * 2, lh - size * .08, size * .22); g.fillStyle = "rgba(0,0,0,.74)"; g.fill(); });
  }
  let n = 0;
  shown.forEach((ln, i) => {
    const y = y0 + i * lh; let x = W / 2 - ln.w / 2;
    ln.ws.forEach(w => {
      n++; const ww = g.measureText(w).width; g.lineJoin = "round";
      if (st === "neon") {
        g.shadowColor = "#38e1ff"; g.shadowBlur = size * .55; g.fillStyle = "#eaffff"; g.fillText(w, x, y); g.shadowBlur = size * .2; g.fillText(w, x, y); g.shadowBlur = 0;
      } else {
        if (st !== "box") { g.lineWidth = size * (st === "bold" ? .24 : .17); g.strokeStyle = "rgba(0,0,0,.92)"; g.strokeText(w, x, y); }
        g.fillStyle = st === "yellow" ? "#ffd23f" : st === "karaoke" ? (n <= said ? "#ffd23f" : "#ffffff") : "#ffffff";
        if (st === "karaoke" && n === said) { g.save(); g.translate(x + ww / 2, y); g.scale(1.08, 1.08); g.fillText(w, -ww / 2, 0); g.restore(); }
        else g.fillText(w, x, y);
      }
      x += ww + sp;
    });
  });
  g.restore();
}

// Bitta kadr: t vaqtdagi rasm(lar), o'tish effekti, subtitr
export function drawFrame(c, t, plan, look, bitmaps) {
  const g = c.getContext("2d"), W = c.width, H = c.height;
  g.save(); g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
  const I = plan.imgs; let k = 0; for (let i = 0; i < I.length; i++) if (t >= I[i].s) k = i;
  const cur = I[k], half = TR_DUR / 2, tr = look.trans;
  // o'tish: almashish nuqtasi atrofida (keyingisiga yaqinlashganda yoki yangisi boshlanganda)
  let a = -1, b = -1, p = 0;
  if (tr !== "none") {
    if (k + 1 < I.length && t > I[k + 1].s - half) { a = k; b = k + 1; p = (t - (I[k + 1].s - half)) / TR_DUR; }
    else if (k > 0 && t < cur.s + half) { a = k - 1; b = k; p = (t - (cur.s - half)) / TR_DUR; }
  }
  const img = i => drawImg(g, bitmaps[i], W, H, t, I[i].s, I[i].e, i, look);
  if (a < 0) img(k);
  else {
    p = ease(Math.max(0, Math.min(1, p)));
    if (tr === "fade") { img(a); g.globalAlpha = p; img(b); g.globalAlpha = 1; }
    else if (tr === "black" || tr === "flash") { img(p < .5 ? a : b); g.fillStyle = tr === "black" ? "#000" : "#fff"; g.globalAlpha = 1 - Math.abs(p - .5) * 2; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
    else if (tr === "zoom") { g.save(); const z = 1 + p * .25; g.translate(W / 2, H / 2); g.scale(z, z); g.translate(-W / 2, -H / 2); img(a); g.restore(); g.save(); g.globalAlpha = p; const z2 = 1.25 - p * .25; g.translate(W / 2, H / 2); g.scale(z2, z2); g.translate(-W / 2, -H / 2); img(b); g.restore(); }
    else if (tr === "slide") { g.save(); g.translate(-W * p, 0); img(a); g.restore(); g.save(); g.translate(W * (1 - p), 0); img(b); g.restore(); }
    else if (tr === "wipe") { img(a); g.save(); g.beginPath(); g.rect(0, 0, W * p, H); g.clip(); img(b); g.restore(); g.fillStyle = "rgba(255,255,255,.85)"; g.fillRect(W * p - 3, 0, 6, H); }
    else img(k);
  }
  if (look.subsOn) { const s = plan.subs.find(x => t >= x.s && t < x.e); if (s) drawSub(g, W, H, s, t, look); }
  g.restore();
}
