// Ro'yxatdan o'tishsiz bepul AI rasm (Pollinations, Flux modeli) — Google Flow'ning muqobili.
// Cheklov (xizmatning o'zi): ro'yxatdan o'tmagan foydalanuvchiga har 45 soniyada 1 ta rasm.
// Shu sabab rasmlar navbat bilan yaratiladi; xizmat "kuting" desa — aytgan vaqtini kutib, qayta uriniladi.
const GAP = 46;   // soniya — ikki rasm orasidagi kutish
const sleep = (s, tick, isStopped) => new Promise(ok => {
  let left = Math.ceil(s); tick?.(left);
  const t = setInterval(() => { left--; if (isStopped?.() || left <= 0) { clearInterval(t); ok(); } else tick?.(left); }, 1000);
});
// jobs: [{ n, prompt, ratio, name }]; onEach(n, url); onStatus(text); isStopped() → true bo'lsa to'xtaydi
export async function runFree({ projectId, jobs, onEach, onStatus, isStopped }) {
  let ok = 0, fail = 0, lastErr = "", tries = 0;
  for (let k = 0; k < jobs.length; k++) {
    if (isStopped?.()) break;
    const j = jobs[k];
    onStatus?.(`${k + 1}/${jobs.length} · yaratilmoqda…`);
    let r;
    try { r = await turon.ai.freeImage({ prompt: j.prompt, ratio: j.ratio, projectId, name: j.name }); }
    catch (er) { fail++; lastErr = String(er?.message || er).replace(/^Error invoking remote method '[^']+': (Error: )?/, ""); tries = 0; continue; }
    if (r?.retry) {   // limit: xizmat aytgan vaqtni kutib, shu rasmni qayta so'raymiz (3 martagacha)
      if (++tries > 3) { fail++; lastErr = "Xizmat band — keyinroq qayta urinib ko'ring."; tries = 0; continue; }
      await sleep(r.retry + 2, left => onStatus?.(`${k + 1}/${jobs.length} · navbat: ${left} s`), isStopped); k--; continue;
    }
    tries = 0; ok++; onEach?.(j.n, r.url);
    if (k < jobs.length - 1) await sleep(GAP, left => onStatus?.(`${ok} ta tayyor · keyingisi ${left} s dan keyin`), isStopped);
  }
  return { ok, fail, lastErr };
}
