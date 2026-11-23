// Tayyor audioni ssenariy qatorlariga bo'lish.
// 1) FlowCraft usuli: nutqni aniqlash (Vosk) + so'zlarni qatorlarga moslash — har bir gap aniq o'z joyida.
// 2) Til modeli bo'lmasa: foydalanuvchi roziligi bilan yuklab olinadi (bir marta).
// 3) Hech biri ishlamasa: pauzalar bo'yicha taxminiy bo'lish (eski usul) — va bu haqda ogohlantiriladi.
import { $, toast, errorText, confirmBox } from "./ui.js";
import { loadBuffer } from "./quiz/audio.js";
import { splitAudio } from "./quiz/voicesplit.js";

async function downloadModel(lang) {
  const m = $("#modal"), card = $("#modalCard");
  card.innerHTML = `<h3>Nutq modeli yuklanmoqda</h3><p class="muted">Bir marta yuklanadi, keyin internetsiz ishlaydi.</p><div class="progress"><i id="smBar"></i></div>`;
  m.hidden = false; m.onclick = null;
  const off = turon.speech.onProgress(p => { const b = $("#smBar"); if (b) b.style.width = Math.round(p * 100) + "%"; });
  try { await turon.speech.getModel(lang); } finally { off(); m.hidden = true; }
}

// Qaytaradi: { segs: [{ off, dur }], exact: true|false, note }
export async function cutVoice(url, lines, lang, onStatus) {
  onStatus?.("Audio eshitilmoqda va gaplarga bo'linmoqda…");
  try {
    let r = await turon.speech.align({ url, lines, lang });
    if (r?.needModel) {
      if (await confirmBox("Nutq modeli kerak", `Audioni gaplarga aniq bo'lish uchun shu til modeli kerak (${r.needModel}, taxminan 40–100 MB). Yuklab olinsinmi?`, "Yuklab olish")) {
        await downloadModel(lang); onStatus?.("Audio eshitilmoqda va gaplarga bo'linmoqda…");
        r = await turon.speech.align({ url, lines, lang });
      }
    }
    if (r?.starts?.length === lines.length) {
      const segs = r.starts.map((s, i) => ({ off: s, dur: Math.max(.2, (r.starts[i + 1] ?? r.total) - s) }));
      const weak = r.sure.filter(x => x < .5).length;
      return { segs, exact: true, total: r.total, note: weak ? `${weak} ta gapda ishonch past — ▶ bilan tekshiring` : "" };
    }
    if (r?.unavailable) console.warn(r.unavailable);
  } catch (er) { console.warn("align:", er); toast("Aniq bo'lish ishlamadi: " + errorText(er) + ". Pauzalar bo'yicha bo'linadi.", true); }
  const buf = await loadBuffer(url);
  return { segs: splitAudio(buf, lines, .5), exact: false, total: buf.duration, note: "Pauzalar bo'yicha taxminiy bo'lindi — ▶ bilan tekshiring" };
}

// Tayyor loyiha: audioni tinglab gaplarga bo'lish (FlowCraft "Tayyor loyiha").
// Kalit bo'lsa: Gemini aniq matn yozadi → gaplarga bo'linadi → FlowCraft Align bilan har gap vaqti topiladi.
// Kalit bo'lmasa: Vosk so'zlari vaqti bilan → pauzalar bo'yicha gaplar.
const SENT = /(?<=[.!?…])\s+(?=[\p{Lu}"«“0-9])/u;
async function withModel(fn, lang) {
  let r = await fn();
  if (r?.needModel && await confirmBox("Nutq modeli kerak", `Audioni tinglash uchun shu til modeli kerak (${r.needModel}, taxminan 40–100 MB). Yuklab olinsinmi?`, "Yuklab olish")) { await downloadModel(lang); r = await fn(); }
  return r;
}
export async function transcribeVoice(url, lang, textModelName, onStatus) {
  let text = "";
  if (textModelName) { try { onStatus?.("Gemini ovozni tinglayapti…"); text = await turon.speech.geminiText({ url, lang, model: textModelName }); } catch (er) { console.warn("gemini text:", er); text = ""; } }
  if (text) {
    const sents = text.replace(/\s+/g, " ").split(SENT).map(s => s.trim()).filter(Boolean);
    onStatus?.("Gaplar ovozga moslanmoqda…");
    const r = await withModel(() => turon.speech.align({ url, lines: sents, lang }), lang);
    if (r?.starts?.length === sents.length) return { exact: true, total: r.total, sentences: sents.map((t, i) => ({ text: t, off: r.starts[i], dur: Math.max(.2, (r.starts[i + 1] ?? r.total) - r.starts[i]) })) };
  }
  onStatus?.("Ovoz o'qilmoqda…");
  const w = await withModel(() => turon.speech.words({ url, lang }), lang);
  if (!w?.words?.length) throw new Error(w?.needModel ? "Nutq modeli yuklanmadi" : w?.unavailable || "Audioda nutq topilmadi");
  const out = []; let cur = null;
  w.words.forEach((x, i) => {
    const gap = cur ? x.s - w.words[i - 1].e : 0;
    if (!cur || gap > .45 || cur.n >= 16) { cur = { words: [], s: x.s, n: 0 }; out.push(cur); }
    cur.words.push(x.w); cur.n++;
  });
  const sentences = out.map((c, i) => ({ text: c.words.join(" ").replace(/^./, m => m.toUpperCase()), off: i === 0 ? 0 : Math.max(0, c.s - .12), dur: 0 }));
  sentences.forEach((s, i) => { s.dur = Math.max(.2, (sentences[i + 1]?.off ?? w.total) - s.off); });
  return { exact: true, total: w.total, sentences, noKey: true };
}
// "Rasmlar qanchalik tez almashsin": gaplarni kerakli uzunlikkacha birlashtirish
export function pace(sentences, sec) {
  if (!sec) return sentences.map(s => ({ ...s }));
  const out = []; let cur = null;
  sentences.forEach(s => { if (!cur || cur.dur >= sec * .8) { cur = { text: s.text, off: s.off, dur: s.dur }; out.push(cur); } else { cur.text += " " + s.text; cur.dur = s.off + s.dur - cur.off; } });
  return out;
}
