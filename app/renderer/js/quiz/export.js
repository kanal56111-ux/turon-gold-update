// MP4 eksport: kadrlar dvigatel canvas'ida chiziladi → WebCodecs H.264 → mp4-muxer; audio WAV → ffmpeg birlashtiradi.
import { buildPlan, drawFrame } from "./engine.js";
import { renderAudio } from "./audio.js";
import { loadKit, canvas as kitCanvas } from "./oldkit.js";

export const QUALITIES = { "1080p": 1080, "2K": 1440, "4K": 2160 };
export function exportSize(P) {
  const s = QUALITIES[P.export.quality] || 1080, l = Math.round(s * 16 / 9 / 2) * 2;
  return P.settings.ratio === "9:16" ? { w: s, h: l } : { w: l, h: s };
}
async function pickConfig(w, h, fps, mobile) {
  const level = w * h > 2560 * 1440 ? "avc1.640033" : w * h > 1920 * 1080 ? "avc1.640032" : "avc1.640028";
  // Telefonda video xotirada yig'iladi — bitreyt pastroq (rasmli videolar uchun sifat farqi sezilmaydi), aks holda iPhone brauzeri xotirasi tugaydi
  const bitrate = (w * h > 2560 * 1440 ? 40e6 : w * h > 1920 * 1080 ? 20e6 : 12e6) * (mobile ? .55 : 1);
  for (const hw of ["prefer-hardware", "no-preference", "prefer-software"]) {
    for (const codec of [level, "avc1.640034", "avc1.4d0034"]) {
      const cfg = { codec, width: w, height: h, bitrate, framerate: fps, hardwareAcceleration: hw, avc: { format: "avc" }, latencyMode: "quality" };
      try { const r = await VideoEncoder.isConfigSupported(cfg); if (r.supported) return r.config; } catch {}
    }
  }
  throw new Error(`Bu kompyuter ${w}×${h} videoni kodlay olmadi. Pastroq sifatni tanlang.`);
}

// Telefonda ffmpeg yo'q: ovoz ham shu yerda (WebCodecs AudioEncoder, AAC yoki Opus) MP4 ichiga yoziladi.
function parseWav(buf) {
  const v = new DataView(buf); let o = 12, fmt = null, data = null;
  while (o + 8 <= v.byteLength) {
    const id = String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3)), sz = v.getUint32(o + 4, true);
    if (id === "fmt ") fmt = { tag: v.getUint16(o + 8, true), ch: v.getUint16(o + 10, true), rate: v.getUint32(o + 12, true), bits: v.getUint16(o + 22, true) };
    if (id === "data") { data = { off: o + 8, len: Math.min(sz, v.byteLength - o - 8) }; break; }
    o += 8 + sz + (sz & 1);
  }
  if (!fmt || !data) throw new Error("Ovoz fayli o'qilmadi.");
  const bps = fmt.bits / 8, n = Math.floor(data.len / (bps * fmt.ch)), chans = [...Array(fmt.ch)].map(() => new Float32Array(n));
  for (let i = 0; i < n; i++) for (let c = 0; c < fmt.ch; c++) {
    const p = data.off + (i * fmt.ch + c) * bps;
    chans[c][i] = fmt.bits === 16 ? v.getInt16(p, true) / 32768 : fmt.bits === 32 && fmt.tag === 3 ? v.getFloat32(p, true) : fmt.bits === 32 ? v.getInt32(p, true) / 2147483648 : (v.getUint8(p) - 128) / 128;
  }
  return { rate: fmt.rate, chans };
}
async function pickAudio(rate, ch) {
  for (const [codec, mux] of [["mp4a.40.2", "aac"], ["opus", "opus"]]) {
    const cfg = { codec, sampleRate: rate, numberOfChannels: ch, bitrate: 192000 };
    try { if ((await AudioEncoder.isConfigSupported(cfg)).supported) return { cfg, mux }; } catch {}
  }
  return null;
}
async function encodeAudio(muxer, wav, au) {
  const enc = new AudioEncoder({ output: (chunk, meta) => muxer.addAudioChunk(chunk, meta), error: e => { throw e; } });
  enc.configure(au.cfg);
  const { rate, chans } = wav, n = chans[0].length, step = rate;   // 1 soniyalik bo'laklar
  for (let s = 0; s < n; s += step) {
    const len = Math.min(step, n - s), planar = new Float32Array(len * chans.length);
    chans.forEach((c, k) => planar.set(c.subarray(s, s + len), k * len));
    const ad = new AudioData({ format: "f32-planar", sampleRate: rate, numberOfFrames: len, numberOfChannels: chans.length, timestamp: Math.round(s * 1e6 / rate), data: planar });
    enc.encode(ad); ad.close();
  }
  await enc.flush(); enc.close();
}

// MP4 bo'laklarini yig'ish (mp4-muxer StreamTarget): asosan ketma-ket yoziladi, oxirida sarlavha o'lchami orqaga qaytib yangilanadi
function byteSink() {
  const segs = []; let end = 0;
  return {
    write(d, pos) {
      d = new Uint8Array(d.buffer ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d);
      if (pos === end) { segs.push({ pos, d }); end += d.length; return; }
      // oldin yozilgan joyni yangilash
      for (const s of segs) {
        const a = Math.max(pos, s.pos), b = Math.min(pos + d.length, s.pos + s.d.length);
        if (a < b) s.d.set(d.subarray(a - pos, b - pos), a - s.pos);
      }
      if (pos + d.length > end) { const from = Math.max(pos, end); segs.push({ pos: from, d: d.slice(from - pos) }); end = pos + d.length; }
    },
    blob() { const b = new Blob(segs.map(s => s.d), { type: "video/mp4" }); segs.length = 0; return b; }
  };
}
// eng: { plan, draw(canvas,t), prepare(onStep), audio() → WAV ArrayBuffer } — boshqa shablonlar (hikoya) uchun
export async function exportVideo(P, res, { onProgress, signal, eng }) {
  await loadKit();
  const plan = eng ? eng.plan : buildPlan(P), { w, h } = exportSize(P), fps = 30;
  const target = await turon.export.pick(P.name);
  if (!target) return null;
  onProgress("Materiallar tayyorlanmoqda…", 0);
  if (eng) await eng.prepare(s => onProgress(s, 0)); else await res.prepare(P, s => onProgress(s, 0));
  const mobile = window.turon?.platform === "mobile";
  const config = await pickConfig(w, h, fps, mobile);
  const surf = kitCanvas(w, h);                          // dvigatel hujjatidagi canvas (shriftlar shu yerda)
  const out = document.createElement("canvas"); out.width = w; out.height = h;
  const og = out.getContext("2d", { alpha: false });
  let wav = null, au = null;
  if (mobile) {   // telefonda ovoz avval tayyorlanadi va videoning o'ziga yoziladi
    onProgress("Ovoz yig'ilmoqda…", 0);
    const a = eng ? await eng.audio() : await renderAudio(P, plan);
    if (a) { wav = parseWav(a); au = await pickAudio(wav.rate, Math.min(2, wav.chans.length)); wav.chans = wav.chans.slice(0, 2); }
    if (a && !au) throw new Error("Bu telefon ovozni MP4 ga yoza olmadi.");
  }
  // Telefon: MP4 bo'laklari darhol tashqariga oqib chiqadi (butun video bir necha nusxada xotirada turmaydi) — iPhone'da
  // oxirida «qorayib yopilib qolish» shundan edi. Kompyuter: avvalgidek.
  const sink = mobile ? byteSink() : null;
  const muxer = new Mp4Muxer.Muxer({ target: sink ? new Mp4Muxer.StreamTarget({ onData: (d, pos) => sink.write(d, pos) }) : new Mp4Muxer.ArrayBufferTarget(), video: { codec: "avc", width: w, height: h, frameRate: fps },
    ...(au ? { audio: { codec: au.mux, sampleRate: wav.rate, numberOfChannels: wav.chans.length } } : {}), firstTimestampBehavior: "offset", fastStart: sink ? false : "in-memory" });
  if (au) { onProgress("Ovoz videoga yozilmoqda…", 0); await encodeAudio(muxer, wav, au); wav = null; }   // ovoz oldin — keyin xotiradan bo'shaydi
  let encErr = null;
  const enc = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: e => { encErr = e; } });
  enc.configure(config);
  const total = Math.ceil(plan.total * fps), t0 = performance.now();
  for (let f = 0; f < total; f++) {
    if (signal?.aborted) { enc.close(); throw new DOMException("Bekor qilindi", "AbortError"); }
    if (encErr) throw encErr;
    if (eng) await eng.draw(surf, f / fps); else drawFrame(surf, f / fps, P, plan, res);
    og.drawImage(surf, 0, 0);
    const vf = new VideoFrame(out, { timestamp: Math.round(f * 1e6 / fps), duration: Math.round(1e6 / fps) });
    enc.encode(vf, { keyFrame: f % (fps * 2) === 0 }); vf.close();
    while (enc.encodeQueueSize > 6) await new Promise(r => setTimeout(r, 2));
    if (f % 6 === 0) {
      const done = (f + 1) / total, el = (performance.now() - t0) / 1000, left = el / done - el;
      onProgress(`Kadrlar: ${f + 1}/${total} · ${Math.max(0, Math.round(left))} s qoldi`, done * 0.85);
      await new Promise(r => setTimeout(r, 0));
    }
  }
  await enc.flush(); enc.close();
  if (encErr) throw encErr;
  if (mobile) {
    muxer.finalize();
    onProgress("Video saqlanmoqda…", 0.96);
    const where = await turon.export.saveMobile(target, sink.blob());
    onProgress("Tayyor", 1);
    return { target: where, w, h, seconds: plan.total };
  }
  muxer.finalize();
  onProgress("Ovoz yig'ilmoqda…", 0.88);
  const audio = eng ? await eng.audio() : await renderAudio(P, plan);
  onProgress("MP4 saqlanmoqda…", 0.95);
  await turon.export.mux({ target, video: muxer.target.buffer, audio });
  onProgress("Tayyor", 1);
  return { target, w, h, seconds: plan.total };
}
