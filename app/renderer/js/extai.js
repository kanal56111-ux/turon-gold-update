// Tashqi AI orqali yozish (dasturning hamma joyida bir xil): ChatGPT, Claude, Gemini yoki nusxalash.
// Tugma bosilganda ko'rsatma nusxalanadi va o'sha AI ochiladi (ChatGPT va Claude'da chatga o'zi yoziladi).
// Javob qo'yilishi bilan apply() chaqiriladi — muvaffaqiyatli bo'lsa oyna o'zi yopiladi.
import { esc, icon, toast, copyText, modal } from "./ui.js";
import { t } from "./i18n.js";

export const AIS = [["chatgpt", "ChatGPT", "https://chatgpt.com/", q => "https://chatgpt.com/?q=" + q], ["claude", "Claude", "https://claude.ai/new", q => "https://claude.ai/new?q=" + q], ["gemini", "Gemini", "https://gemini.google.com/app", null]];

export function openAI(id, text) {
  copyText(text);
  const ai = AIS.find(x => x[0] === id); if (!ai) return;
  const q = encodeURIComponent(text), url = ai[3] && q.length < 14000 ? ai[3](q) : ai[2];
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
          if (a.dataset.ai === "copy") copyText(blocks[part].text); else openAI(a.dataset.ai, blocks[part].text);
        });
        const ta = cc.querySelector("#xaIn");
        ta.addEventListener("paste", () => setTimeout(() => {
          let r; try { r = apply(ta.value); } catch (er) { r = er.message || String(er); }
          if (r === true || typeof r === "number" && r > 0) { ta.value = ""; cc.querySelector("#xaErr").textContent = ""; toast(typeof r === "number" ? `${r} ta qo'llandi` : "Qo'llandi"); if (!done || done()) cc.querySelector('[data-mv="cancel"]')?.click(); }
          else cc.querySelector("#xaErr").textContent = typeof r === "string" ? r : "Javobni o'qib bo'lmadi. AI'dan aynan so'ralgan formatda javob bering.";
        }, 30));
      },
      validate: (vv, cc) => {
        if (vv !== "apply") return true; const ta = cc.querySelector("#xaIn"); if (!ta.value.trim()) return true;
        let r; try { r = apply(ta.value); } catch (er) { r = er.message || String(er); }
        if (r === true || typeof r === "number" && r > 0) { toast(typeof r === "number" ? `${r} ta qo'llandi` : "Qo'llandi"); return true; }
        cc.querySelector("#xaErr").textContent = typeof r === "string" ? r : "Javobni o'qib bo'lmadi."; return false;
      } });
  return v;
}
