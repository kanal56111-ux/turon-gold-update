// Ovoz: preview ijrosi va eksport uchun to'liq audio. Ovoz effektlari va musiqa — eski dvigateldan (oldkit).
// Musiqa diktor gapirganda pasayadi, taymer paytida ko'tariladi (eski Turon Gold kabi).
import { sfxBuffer, musicBuffer, ttBuffer } from "./oldkit.js";

const BUFS = new Map();
export function loadBuffer(url) {
  if (!BUFS.has(url)) {
    const p = fetch(url).then(r => { if (!r.ok) throw new Error("Audio topilmadi"); return r.arrayBuffer(); }).then(b => new OfflineAudioContext(1, 1, 48000).decodeAudioData(b));
    BUFS.set(url, p); p.catch(() => BUFS.delete(url));
  }
  return BUFS.get(url);
}
export async function durationOf(url) { return (await loadBuffer(url)).duration; }

const SFXB = new Map();
const sfxOf = (kind, id) => { const k = kind + "|" + id; if (!SFXB.has(k)) SFXB.set(k, sfxBuffer(kind, id)); return SFXB.get(k); };
const MUS = new Map();
const musOf = id => { if (!MUS.has(id)) { const p = musicBuffer(id); MUS.set(id, p); p.then(b => { if (!b) MUS.delete(id); }); } return MUS.get(id); };
const TT = new Map();
const ttOf = id => { if (!TT.has(id)) TT.set(id, ttBuffer(id)); return TT.get(id); };

// Kerakli barcha buferlarni tayyorlash
export async function prepareAudio(P, plan) {
  const L = P.look, jobs = [];
  const kinds = new Set(plan.events.map(e => e.kind + "|" + e.id));
  kinds.forEach(k => { const [kind, id] = k.split("|"); jobs.push(kind === "tickfile" ? ttOf(id) : sfxOf(kind, id)); });
  plan.voices.forEach(v => jobs.push(loadBuffer(v.url).catch(() => null)));
  if (L.music && L.music !== "none") jobs.push(musOf(L.music));
  await Promise.all(jobs);
}

// Ko'rishda (preview) birorta ovoz/musiqa/effekt tayyorlanishi cho'zilsa — video uni kutib qotib qolmasin:
// umumiy kutish 10 soniya, undan keyin tayyor bo'lmaganlari shu safar o'tkazib yuboriladi (keyingi ko'rishda eshitiladi).
const capped = (p, ms) => ms ? Promise.race([p, new Promise(ok => setTimeout(() => ok(null), ms))]) : p;
async function schedule(ctx, P, plan, t0, out, quick) {
  const L = P.look, srcs = [], buses = [], W = ms => quick ? ms : 0;
  await capped(prepareAudio(P, plan).catch(() => {}), W(10000));
  const now = ctx.currentTime + 0.03;
  const bus = v => { const g = ctx.createGain(); g.gain.value = v; g.connect(out); buses.push(g); return g; };
  const sfxBus = bus(L.mute.sfx ? 0 : L.vol.sfx / 100), voiceBus = bus(L.mute.voice ? 0 : L.vol.voice / 100);
  const play = (buf, at, off, dur, dest) => {
    let when = now + (at - t0); off = off || 0; dur = dur ?? buf.duration - off;
    if (when + dur <= now) return;
    if (when < now) { const d = now - when; off += d; dur -= d; when = now; }
    if (!isFinite(when) || !isFinite(off) || !isFinite(dur)) return;   // buzilgan qiymat bo'lsa — shu bo'lakni o'tkazamiz, ijro to'xtamasin
    const s = ctx.createBufferSource(); s.buffer = buf; s.connect(dest); s.start(when, Math.max(0, off), Math.max(0.01, dur)); srcs.push(s);
  };
  for (const ev of plan.events) {
    if (ev.kind === "tickfile") { const b = await capped(ttOf(ev.id), W(50)); if (b) play(b, ev.t, 0, Math.min(b.duration, ev.dur + 1.2), sfxBus); continue; }
    const r = await capped(sfxOf(ev.kind, ev.id), W(50)); if (r) play(r.buf, ev.t + r.lead, 0, null, sfxBus);
  }
  for (const v of plan.voices) { const b = await capped(loadBuffer(v.url).catch(() => null), W(50)); if (b) play(b, v.t, v.off, Math.min(v.dur || b.duration, b.duration - v.off), voiceBus); }
  // musiqa + avtomatik balandlik
  const mb = L.music && L.music !== "none" ? await capped(musOf(L.music), W(50)) : null;
  if (mb && !L.mute.music) {
    const mv = L.vol.music / 100, g = bus(mv), speech = plan.voices.map(v => [v.t - .15, v.t + v.dur + .25]), timers = plan.items.map(it => [it.ts, it.js]);
    const lvl = x => { for (const s of speech) if (x >= s[0] && x <= s[1]) return mv * .3; for (const s of timers) if (x >= s[0] && x <= s[1]) return Math.min(1, mv * 1.5); return mv; };
    const marks = [...speech.flat(), ...timers.flat()].sort((a, b) => a - b);
    g.gain.setValueAtTime(Math.max(1e-4, lvl(t0)), now);
    marks.forEach(m => { if (m > t0) g.gain.setTargetAtTime(Math.max(1e-4, lvl(m + .02)), now + (m - t0), .12); });
    const end = now + (plan.total - t0);
    g.gain.setTargetAtTime(1e-4, Math.max(now + .05, end - 1.6), .45);
    const s = ctx.createBufferSource(); s.buffer = mb; s.loop = true; s.connect(g);
    s.start(now, ((t0 % mb.duration) + mb.duration) % mb.duration); s.stop(end + .1); srcs.push(s);
  }
  return { srcs, buses };
}

export class Player {
  constructor() { this.ctx = null; this.live = null; this.token = 0; }
  ensure() { if (!this.ctx) { this.ctx = new AudioContext(); this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination); } this.ctx.resume(); return this.ctx; }
  async start(P, plan, t0) {
    this.stop(); this.ensure();
    const my = ++this.token;
    const live = await schedule(this.ctx, P, plan, t0, this.master, true);
    if (my !== this.token) { live.srcs.forEach(s => { try { s.stop(); } catch {} }); return false; }
    this.live = live; return true;
  }
  stop() {
    this.token++;
    if (!this.live) return;
    this.live.srcs.forEach(s => { try { s.stop(); } catch {} });
    this.live.buses.forEach(b => { try { b.disconnect(); } catch {} });
    this.live = null;
  }
  setMuted(m) { this.ensure(); this.master.gain.value = m ? 0 : 1; }
  async file(url, vol = 1, off = 0, dur) {
    this.ensure(); this.stopFile();
    const buf = await loadBuffer(url), s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    g.gain.value = vol; s.buffer = buf; s.connect(g); g.connect(this.master); s.start(0, off, dur ?? buf.duration - off);
    this.fileSrc = s; return new Promise(ok => { s.onended = ok; });
  }
  stopFile() { if (this.fileSrc) { try { this.fileSrc.stop(); } catch {} this.fileSrc = null; } }
}

export async function renderAudio(P, plan, rate = 48000) {
  const ctx = new OfflineAudioContext(2, Math.ceil(plan.total * rate) + rate, rate);
  await schedule(ctx, P, plan, 0, ctx.destination);
  const buf = await ctx.startRendering();
  return wavFrom(buf, plan.total);
}
export function wavFrom(buf, seconds) {
  const ch = buf.numberOfChannels, rate = buf.sampleRate, n = Math.min(buf.length, Math.ceil(seconds * rate));
  const out = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const w = (o, s) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
  w(0, "RIFF"); out.setUint32(4, 36 + n * ch * 2, true); w(8, "WAVE"); w(12, "fmt "); out.setUint32(16, 16, true); out.setUint16(20, 1, true);
  out.setUint16(22, ch, true); out.setUint32(24, rate, true); out.setUint32(28, rate * ch * 2, true); out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true);
  w(36, "data"); out.setUint32(40, n * ch * 2, true);
  const data = [...Array(ch)].map((_, c) => buf.getChannelData(c));
  let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { const s = Math.max(-1, Math.min(1, data[c][i])); out.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true); o += 2; }
  return out.buffer;
}

/* to'lqin (waveform) */
export function peaksOf(buf, n = 64, off = 0, dur) {
  const d = buf.getChannelData(0), sr = buf.sampleRate, a = Math.floor(off * sr), b = Math.min(d.length, dur ? a + Math.floor(dur * sr) : d.length);
  const st = Math.max(1, Math.floor((b - a) / n)), out = [];
  for (let i = 0; i < n; i++) { let m = 0; for (let j = a + i * st; j < a + (i + 1) * st && j < b; j++) { const v = Math.abs(d[j]); if (v > m) m = v; } out.push(m); }
  const max = Math.max(...out, 1e-3);
  return out.map(x => x / max);
}
export function drawWave(cv, peaks, color) {
  const r = cv.getBoundingClientRect(), dpr = devicePixelRatio || 1;
  if (!r.width) return;
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  const g = cv.getContext("2d"), n = peaks.length, bw = cv.width / n, mid = cv.height / 2;
  g.fillStyle = color;
  peaks.forEach((v, i) => { const h = Math.max(1.5 * dpr, v * (cv.height - 2)); g.fillRect(i * bw + bw * .18, mid - h / 2, Math.max(1, bw * .64), h); });
}
export async function sfxPeaks(kind, id) { const r = await sfxOf(kind, id); return r ? { p: peaksOf(r.buf), dur: r.buf.duration } : null; }
export async function musicPeaks(id) { const b = await musOf(id); return b ? { p: peaksOf(b, 100), dur: b.duration } : null; }
