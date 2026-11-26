// Tashqi AI orqali yozish (dasturning hamma joyida bir xil): ChatGPT, Claude, Gemini yoki nusxalash.
// Tugma bosilganda ko'rsatma nusxalanadi va o'sha AI ochiladi (ChatGPT va Claude'da chatga o'zi yoziladi).
// Javob qo'yilishi bilan apply() chaqiriladi — muvaffaqiyatli bo'lsa oyna o'zi yopiladi.
import { esc, icon, toast, copyText, modal } from "./ui.js";
import { t } from "./i18n.js";

export const AIS = [["chatgpt", "ChatGPT", "https://chatgpt.com/", q => "https://chatgpt.com/?q=" + q], ["claude", "Claude", "https://claude.ai/new", q => "https://claude.ai/new?q=" + q], ["gemini", "Gemini", "https://gemini.google.com/app", null]];

// Tashqi AI (ChatGPT, Gemini, Claude…) foydalanuvchi bilan o'zbek tilida gaplashsin. Natija (JSON, ro'yxat,
// ssenariy, rasm promptlari, video matnlari) esa so'ralgan til va formatda qoladi — dastur uni o'qiy olishi uchun.
const UZ_HEAD = "MULOQOT TILI: men bilan faqat o'zbek tilida (lotin yozuvida) gaplash — salomlashsang, savol bersang, tushuntirsang yoki izoh yozsang, hammasini o'zbekcha yoz. " +
  "Lekin quyidagi topshiriqda so'ralgan natijani (JSON, ro'yxat, ssenariy, rasm promptlari, video matnlari) aynan topshiriqda ko'rsatilgan tilda va formatda ber: ularni tarjima qilma, formatini buzma.\n\n---\n\n";
export function uzChat(text) {
  const s = String(text || "");
  if (!s.trim() || s.startsWith("MULOQOT TILI:") || /^SYSTEM PROMPT/.test(s) || /faqat o'zbek tilida/i.test(s.slice(0, 600))) return s;
  return UZ_HEAD + s;
}
export function openAI(id, text) {
  text = uzChat(text);
  copyText(text);
  const ai = AIS.find(x => x[0] === id); if (!ai) return;
  const q = encodeURIComponent(text), url = ai[3] && q.length < 14000 ? ai[3](q) : ai[2];
  if (turon.platform === "mobile") { (turon.shell.openApp || turon.shell.open)(url); return toast(`Matn nusxalandi — ${ai[1]} chatiga bosib turib «Вставить / Qo'yish» ni tanlang`); }
  turon.shell.open(url); if (url === ai[2]) toast(`${ai[1]} ochildi — chatga Ctrl+V bilan qo'ying`);
}
export const aiButtonsHtml = () => `<div class="pw-ais">${AIS.map(([id, name]) => `<button class="pw-ai ${id}" data-ai="${id}"><i class="pw-dot">${name[0]}</i>${name}</button>`).join("")}<button class="pw-ai copy" data-ai="copy">${icon("copy")} Nusxalash</button></div>`;

// blocks: [{ label, text }] (bitta bo'lsa tanlov ko'rinmaydi). apply(answer) → son yoki true (muvaffaqiyat), aks holda xato matni.
export async function externalAI({ title = "Tashqi AI orqali", intro = "", blocks, placeholder = "AI javobini shu yerga qo'ying (Ctrl+V) — o'zi qo'llanadi", apply, done }) {
  let part = 0;
  const v = await modal(`<h3>${esc(title)}</h3><p class="muted">${intro || "AI'ni tanlang — ko'rsatma nusxalanadi va o'sha sayt ochiladi. Javobni pastga qo'ying — o'zi qo'llanadi."}</p>
    ${blocks.length > 1 ? `<div class="seg" id="xaPart" style="margin-bottom:8px">${blocks.map((b, k) => `<button data-p="${k}" class="${k ? "" : "on"}">${esc(b.label)}</button>`).join("")}</div>` : ""}
    ${aiButtonsHtml()}<textarea class="input" id="xaIn" rows="7" placeholder="${esc(placeholder)}"></textarea><div class="err-msg" id="xaErr"></div>`,
    [{ v: "cancel", l: t("Yopish"), cls: "ghost" }, { v: "apply", l: "Qo'llash", cls: "gold" }],
    { mount: cc => {
        cc.addEventListener("click", ev => {
          const p = ev.target.closest("#xaPart button"); if (p) { part = +p.dataset.p; cc.querySelectorAll("#xaPart button").forEach(b => b.classList.toggle("on", b === p)); return; }
          const a = ev.target.closest("[data-ai]"); if (!a) return;
          if (a.dataset.ai === "copy") copyText(uzChat(blocks[part].text)); else openAI(a.dataset.ai, blocks[part].text);
        });
        const ta = cc.querySelector("#xaIn");
        ta.addEventListener("paste", () => setTimeout(() => {
          let r; try { r = apply(cleanPasted(ta.value)); } catch (er) { r = er.message || String(er); }
          if (r === true || typeof r === "number" && r > 0) { ta.value = ""; cc.querySelector("#xaErr").textContent = ""; toast(typeof r === "number" ? `${r} ta qo'llandi` : "Qo'llandi"); if (!done || done()) cc.querySelector('[data-mv="cancel"]')?.click(); }
          else cc.querySelector("#xaErr").textContent = typeof r === "string" ? r : "Javobni o'qib bo'lmadi. AI'dan aynan so'ralgan formatda javob bering.";
        }, 30));
      },
      validate: (vv, cc) => {
        if (vv !== "apply") return true; const ta = cc.querySelector("#xaIn"); if (!ta.value.trim()) return true;
        let r; try { r = apply(cleanPasted(ta.value)); } catch (er) { r = er.message || String(er); }
        if (r === true || typeof r === "number" && r > 0) { toast(typeof r === "number" ? `${r} ta qo'llandi` : "Qo'llandi"); return true; }
        cc.querySelector("#xaErr").textContent = typeof r === "string" ? r : "Javobni o'qib bo'lmadi."; return false;
      } });
  return v;
}

// Chatdan nusxalangan javobni tozalash: ba'zi saytlar matnni markdown/HTML ko'rinishida beradi —
// "&#x20;" (bo'sh joy), qator oxiridagi "\", "\*" kabi qochirilgan belgilar, ```json ramkalari, ko'rinmas belgilar.
const ENT = { nbsp: " ", amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", laquo: "«", raquo: "»", ldquo: "“", rdquo: "”", lsquo: "‘", rsquo: "’", mdash: "—", ndash: "–", hellip: "…" };
export function cleanPasted(text) {
  let s = String(text || "");
  s = s.replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16)))
       .replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(+d))
       .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m);
  s = s.replace(/[\u200b-\u200d\u2060\ufeff]/g, "").replace(/\u00a0/g, " ").replace(/\r\n?/g, "\n");
  s = s.replace(/\\[ \t]*\n/g, "\n");                                  // markdown qator uzilishi: "...\" + yangi qator
  s = s.replace(/(?<!\\)\\([*_\[\]#\-.!()>~`+{}|<])/g, "$1");           // markdown qochirishlari (JSON'da bunday escape yo'q)
  s = s.replace(/^\s*```[a-z]*\s*$/gim, "");                              // ```json ramkasi
  s = fixSmartQuotes(s);
  return s.trim();
}

// iPhone (va ba'zan ChatGPT ilovasi) JSON qo'shtirnoqlarini “chiroyli” qo'shtirnoqqa aylantiradi: { “title”: “…” } → JSON buziladi.
// Faqat JSON ko'rinishidagi matnda: tuzilmaviy qo'shtirnoqlar oddiy " ga aylanadi, matn ichidagilari \" bo'lib saqlanadi.
const SQ = /[\u201c\u201d\u201e\u201f\u2033]/;
export function fixSmartQuotes(s) {
  if (!SQ.test(s) || !/[{\[,]\s*[\u201c\u201d\u201e\u201f\u2033]|[\u201c\u201d\u201e\u201f\u2033]\s*:/.test(s)) return s;
  const a = s.search(/[{\[]/), b = Math.max(s.lastIndexOf("}"), s.lastIndexOf("]"));
  if (a < 0 || b < a) return s;
  const src = s.slice(a, b + 1), isQ = c => c === '"' || SQ.test(c);
  let out = "", inStr = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (!inStr) { if (isQ(c)) { out += '"'; inStr = true; } else out += c; continue; }
    if (c === "\\") { out += c + (src[i + 1] ?? ""); i++; continue; }
    if (c === "\n") { out += "\\n"; continue; }
    if (isQ(c)) {
      let j = i + 1; while (j < src.length && /\s/.test(src[j])) j++;
      const nx = src[j];
      if (c === '"' || nx === undefined || nx === "," || nx === "}" || nx === "]" || nx === ":") { out += '"'; inStr = false; }
      else out += '\\"';
      continue;
    }
    out += c;
  }
  return s.slice(0, a) + out + s.slice(b + 1);
}
