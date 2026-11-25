// Quiz ovozi: bir nechta qatorni BITTA Gemini so'rovida o'qitish va qatorlarga aniq bo'lish.
// Sabab: bepul Gemini kaliti har bir ovoz modeliga daqiqasiga 3 ta, kuniga ~10 ta so'rov beradi.
// Qatorma-qator yuborilsa 10 qatorli quizda bir necha marta kutish chiqadi va kunlik limit 1 videoga zo'rg'a yetadi.
//
// Bo'lish qoidasi qat'iy: qatorlar orasida diktor uzun pauza qiladi ([long pause] belgisi, 1-2 s).
// Eng uzun N-1 ta jimlik qatorlar chegarasi bo'lishi kerak — ular qolgan pauzalardan aniq uzun bo'lsa
// va har bir bo'lak uzunligi o'z matniga mos kelsa, natija qabul qilinadi. Aks holda null qaytadi
// (dastur shunda eski, qatorma-qator usuliga o'tadi) — taxminiy kesish hech qachon qabul qilinmaydi.

export const BATCH_SIZE = 10;
export const PAUSE_HINT = "Each new line is a separate item";

const speakable = t => { const s = String(t || "").replace(/\s+/g, " ").trim(); return /[.!?…:;]$/.test(s) ? s : s + "."; };
// Qatorlar asosiy jarayonga (main.js / bridge.js) alohida yuboriladi: u ularni [long pause] belgisi bilan birlashtiradi
export const batchLines = texts => texts.map(speakable);

export function splitStrict(buf, texts) {
  const N = texts.length;
  if (N < 2 || !buf) return { segs: null, why: "kam qator" };
  const sr = buf.sampleRate, d = buf.getChannelData(0), hop = Math.round(sr * 0.01), F = Math.floor(d.length / hop);
  if (F < 20) return { segs: null, why: "ovoz juda qisqa" };
  const db = new Float32Array(F);
  for (let f = 0; f < F; f++) { let s = 0; for (let i = f * hop, e = i + hop; i < e; i++) s += d[i] * d[i]; db[f] = 10 * Math.log10(s / hop + 1e-12); }
  const sorted = Float32Array.from(db).sort();
  const floor = sorted[Math.floor(F * 0.05)], peak = sorted[Math.floor(F * 0.97)];
  const thr = Math.max(floor + 6, peak - 32), silent = f => db[f] < thr;
  let first = 0, last = F - 1;
  while (first < F && silent(first)) first++;
  while (last > first && silent(last)) last--;
  const gaps = [];
  for (let f = first; f <= last;) {
    if (!silent(f)) { f++; continue; }
    const s = f; while (f <= last && silent(f)) f++;
    const len = (f - s) * 0.01; if (len >= 0.08) gaps.push({ a: s * 0.01, b: f * 0.01, len });
  }
  if (gaps.length < N - 1) return { segs: null, why: `pauzalar yetmadi (${gaps.length}/${N - 1})` };
  const byLen = [...gaps].sort((x, y) => y.len - x.len);
  const cuts = byLen.slice(0, N - 1).sort((x, y) => x.a - y.a);
  const weakest = byLen[N - 2].len, nextBest = byLen[N - 1]?.len || 0;
  if (weakest < 0.28) return { segs: null, why: `qatorlar orasidagi pauza qisqa (${weakest.toFixed(2)} s)` };
  if (weakest < nextBest * 1.25 + 0.05) return { segs: null, why: `chegaralar aniq emas (${weakest.toFixed(2)} s / ${nextBest.toFixed(2)} s)` };
  const start = first * 0.01, end = (last + 1) * 0.01, segs = [];
  for (let i = 0; i < N; i++) {
    const L = i ? cuts[i - 1] : null, R = i < N - 1 ? cuts[i] : null;
    const a = L ? L.b - Math.min(0.14, L.len / 2) : Math.max(0, start - 0.14);
    const b = R ? R.a + Math.min(0.14, R.len / 2) : Math.min(buf.duration, end + 0.14);
    segs.push({ off: +a.toFixed(3), dur: +(b - a).toFixed(3), speech: (R ? R.a : end) - (L ? L.b : start) });
  }
  // Har bir bo'lak o'z matniga mos uzunlikda bo'lishi kerak (gapirish tezligi bo'laklar orasida keskin farq qilmaydi)
  const rate = segs.map((s, i) => s.speech / (String(texts[i]).length + 6));
  const med = [...rate].sort((x, y) => x - y)[Math.floor(N / 2)];
  const bad = rate.findIndex(r => r < med / 2.2 || r > med * 2.2);
  if (bad >= 0) return { segs: null, why: `${bad + 1}-bo'lak uzunligi matnga mos emas` };
  return { segs: segs.map(({ off, dur }) => ({ off, dur })), why: "" };
}
