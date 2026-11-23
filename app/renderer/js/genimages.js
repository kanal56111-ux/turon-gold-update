// Dastur ichida rasmlarni ketma-ket yaratish (Sozlamalardagi rasm modeli: Gemini yoki OpenAI, sizning API kalitingiz bilan).
// jobs: [{ n, prompt, name, ratio }] — n: kartochka raqami (0 dan). onEach(n, url) — har bir tayyor rasm.
import { $, esc, icon, errorText } from "./ui.js";
import { imageModel } from "./data.js";

const FATAL = /kalit|key|api|quota|kvota|limit|billing|401|403|429|permission|ruxsat/i;

export async function generateImages({ projectId, settings, jobs, onEach, concurrency = 2 }) {
  if (!jobs.length) return { ok: 0, fail: 0 };
  const m = $("#modal"), card = $("#modalCard"), mdl = imageModel(settings);
  let stop = false, ok = 0, fail = 0, done = 0, lastErr = "";
  card.innerHTML = `<h3>Rasmlar yaratilmoqda</h3><p class="muted" id="gStep">${jobs.length} ta rasm · ${esc(mdl.provider === "openai" ? "OpenAI" : "Gemini")} · ${esc(mdl.model)}</p>
    <div class="progress"><i id="gBar"></i></div><p class="faint" id="gErr" style="min-height:18px;font-size:12px"></p>
    <div class="modal-actions"><button class="btn ghost" id="gStop">${icon("x")} To'xtatish</button></div>`;
  m.hidden = false; m.onclick = null;
  $("#gStop").onclick = () => { stop = true; $("#gStop").disabled = true; $("#gStep").textContent = "To'xtatilmoqda… (boshlangan rasmlar tugatiladi)"; };
  const upd = () => { const b = $("#gBar"), s = $("#gStep"); if (b) b.style.width = Math.round(done / jobs.length * 100) + "%"; if (s && !stop) s.textContent = `${done}/${jobs.length} tayyor${fail ? ` · ${fail} ta xato` : ""}`; };
  const queue = jobs.slice();
  async function worker() {
    while (queue.length && !stop) {
      const j = queue.shift();
      let tries = 0;
      for (;;) {
        try {
          const r = await turon.ai.image({ ...mdl, prompt: j.prompt, ratio: j.ratio || "16:9", projectId, name: j.name || `kadr-${j.n + 1}` });
          ok++; onEach(j.n, r.url); break;
        } catch (er) {
          lastErr = errorText(er); const fatal = FATAL.test(lastErr);
          if (!fatal && ++tries < 2) continue;          // bir marta qayta urinish
          fail++; const e = $("#gErr"); if (e) e.textContent = `${j.n + 1}: ${lastErr}`;
          if (fatal) stop = true;                        // kalit/kvota xatosi — davom etish befoyda
          break;
        }
      }
      done++; upd();
    }
  }
  await Promise.all([...Array(Math.min(concurrency, jobs.length))].map(worker));
  m.hidden = true;
  return { ok, fail, lastErr, stopped: stop && done < jobs.length };
}
