// 2-qadam: Savollar — AI (Gemini/OpenAI/Claude), tashqi AI yoki qo'lda. Huk, rasmlar, logo yopish.
import { $, $$, esc, icon, toast, errorText, copyText, modal } from "../ui.js";
import { aiButtonsHtml, openAI, uzChat, cleanPasted } from "../extai.js";
import { topicOf, langName, langLabel, textModel, imageModel, models } from "../data.js";
import { t } from "../i18n.js";
import { footer, bindFooter, questionsReady } from "./flow.js";
import { isDetective, detInstructions, detSystemPrompt, DET_SCHEMA, parseDetective, detImagePrompt, DEF_BADGES } from "./detective.js";
import { openFlowDialog, renderFlowRunLine } from "../flow-dialog.js";
import { runFree } from "../freeimg.js";

const blank = () => ({ q: "", o: ["", "", ""], a: 0, imagePrompt: "", search: "", image: null, mask: null, vq: null, va: null });

// Har bir yo'nalish uchun rasm muhitini xilma-xil qilish qoidalari
const SCENE_RULES = {
  car: "Place every vehicle in a setting that fits its character: off-road SUVs and pickups on desert dunes, mountain trails or muddy forest tracks; race and sports cars on a race track or winding mountain road at speed; luxury sedans on a city boulevard at night; classic cars on a retro street; electric cars in a futuristic city; trucks on a highway. Never repeat the same setting; never use a plain studio or garage.",
  flag: "Show the flag in a real place of that country (famous street, landmark, nature, stadium crowd), different place and weather every time.",
  football: "Vary the scenes: stadium at night, training pitch, trophy celebration, street football, changing room — each fitting the question.",
  animal: "Show each animal in its own natural habitat (savanna, jungle, ocean, arctic, desert, farm), different time of day and angle each time.",
  country: "Show the most recognisable landmark or landscape of the country, different season and time of day each time.",
  logo: "Show the logo on a real product or storefront in a fitting environment (city sign, phone screen, sports kit), different each time.",
  detective: "Cinematic crime-story illustrations, each in a different location (mansion, train, museum, kitchen, street), with clues visible.",
  funny: "Bright funny cartoon scenes, each in a different place and situation that matches the joke."
};
const HOOK_BANK = {
  uz: [["Faqat *1%* odam", "hammasini topadi!"], ["Necha savolga", "*to'g'ri* javob berasiz?"], ["Bu quizni hech kim", "*10/10* yechmagan!"], ["Sizning bilimingiz", "*daho* darajasidami?"], ["{N} ta savol —", "nechtasini *topasiz?*"], ["Do'stingizdan", "*ko'proq* topa olasizmi?"], ["Oxirgi savol", "*eng qiyini!*"], ["Atigi {T} soniya —", "*ulgurasizmi?*"]],
  ru: [["Только *1%* людей", "ответят на все!"], ["Сколько ответов", "будет *верными?*"], ["Никто ещё не набрал", "*10/10!*"], ["{N} вопросов —", "сколько *угадаешь?*"], ["Последний вопрос", "*самый сложный!*"], ["Всего {T} секунд —", "*успеешь?*"]],
  en: [["Only *1%* of people", "get them all!"], ["How many can you", "get *right?*"], ["Nobody has scored", "*10/10* yet!"], ["{N} questions —", "how many will you *guess?*"], ["The last one is", "*the hardest!*"], ["Just {T} seconds —", "*can you make it?*"]]
};

export function instructions(P) {
  if (isDetective(P)) return detInstructions(P);
  const tp = topicOf("quiz", P.topic), n = P.settings.count, lang = langName(P.settings.lang);
  return `You write questions for a YouTube quiz video.
Topic: ${tp?.brief || "general knowledge"} (topic name: "${tp?.name || "Quiz"}").${P.topic === "car" ? (logoMode(P) ? "\nFORMAT \"Guess the brand by the car\": every question asks which brand the car in the photo is (vary the wording). Options are car brands. imagePrompt: a photo of ONE recognisable model of the correct brand, front three-quarter view with the brand badge clearly visible (it will be covered in the video), in a setting that fits the car." : "\nFORMAT \"Car quiz\": varied questions about cars — models, countries, history, records, engines, logos, famous cars. Not only brand guessing.") : ""}
Write ${n} questions. Questions, options, title and hook must be in ${lang}.
Rules:
- Each question is short and clear (max 70 characters), from easy to hard.
- Exactly 3 answer options, only one correct, options max 22 characters.
- Vary the correct answer position (0, 1 or 2).
- Facts must be correct and not repeated.
- "imagePrompt": an English prompt for an image that matches THIS question. ${tp?.image || ""}. ${SCENE_RULES[P.topic] || "Each image must be in a different, fitting setting."} Describe subject, setting, lighting, camera angle. Do not write the answer as text in the image.
- "search": 2-4 English keywords to find a matching stock photo.
- "hook": two short lines for the first 3 seconds of the video, unique to this quiz and topic, exciting, in ${lang}. Mark one key word with *asterisks*. Do not use the cliché "only 1% of people".
- "title": a short catchy video title in ${lang}.
Return only JSON:
{"title":"...","hook":["...","..."],"questions":[{"question":"...","options":["...","...","..."],"answer":0,"imagePrompt":"...","search":"..."}]}`;
}
/* ---- Tashqi AI (ChatGPT, Gemini, Claude, DeepSeek) uchun SYSTEM PROMPT ----
   Videora'dagi Monster System prompti uslubida: AI o'zbekcha gaplashadi, avval aniqlashtiruvchi savollar beradi
   (yo'nalish, savollar soni, qiyinlik), qoralamani ko'rsatib tasdiq oladi, oxirida Videora Pro o'qiydigan toza JSON beradi. */
const TOPIC_ASK = {
  carLogo: "Qaysi mashinalar bo'lsin? Masalan: hammaga tanish mashhur brendlar; sport mashinalari va superkarlar; faqat Yevropa, Yaponiya, Koreya yoki Amerika brendlari; aralash.",
  car: "Savollar nimalar haqida bo'lsin? Masalan: modellar, qaysi davlatda ishlab chiqarilgani, tarix va rekordlar, dvigatel va tezlik, mashhur mashinalar yoki aralash.",
  flag: "Qaysi bayroqlar bo'lsin? Masalan: butun dunyodan aralash; faqat Osiyo, Yevropa, Afrika yoki Amerika; bir-biriga o'xshash bayroqlar (qiyinroq).",
  football: "Savollar nimalar haqida bo'lsin? Masalan: futbolchilar, klublar, jahon chempionatlari, Chempionlar ligasi, tarixiy voqealar yoki aralash. Ma'lum bir liga yoki jamoa bo'yicha bo'lsinmi?",
  logo: "Qaysi logotiplar bo'lsin? Masalan: ilovalar va ijtimoiy tarmoqlar, oziq-ovqat va ichimliklar, kiyim va sport brendlari, texnologiya kompaniyalari yoki aralash.",
  country: "Qaysi davlatlar bo'lsin? Masalan: butun dunyodan aralash yoki bitta qit'a. Nimaga qarab topiladi: mashhur binolar, tabiat, shaharlar yoki aralash?",
  animal: "Qanday hayvonlar bo'lsin? Masalan: uy hayvonlari, yovvoyi hayvonlar, dengiz jonivorlari, qushlar, kam uchraydigan hayvonlar yoki aralash.",
  funny: "Qanday hazil bo'lsin? Masalan: chalg'ituvchi mantiqiy savollar, kulgili vaziyatlar yoki aralash. Tomoshabinlar kimlar: bolalar, o'smirlar yoki hamma?"
};
const COUNT_UNIT = { flag: "bayroq", logo: "logotip", country: "davlat", animal: "hayvon" };
// Til nomi o'zbekcha suhbat ichida aniq ko'rinsin (AI ham tushunadi)
export const langUz = L => L === "uz" ? "o'zbek tili, lotin yozuvi" : L === "uz-Cyrl" ? "o'zbek tili, kirill yozuvi" : `${langLabel(L)} — ${langName(L)}`;
export function systemPrompt(P) {
  if (isDetective(P)) return detSystemPrompt(P);
  const tp = topicOf("quiz", P.topic), n = P.settings.count, lang = langUz(P.settings.lang);
  const unit = (P.topic === "car" && logoMode(P) ? "mashina" : COUNT_UNIT[P.topic]) || "savol";
  const ask = P.topic === "car" ? (logoMode(P) ? TOPIC_ASK.carLogo : TOPIC_ASK.car) : TOPIC_ASK[P.topic] || "Savollar aynan nimalar haqida bo'lsin? 3-4 ta yo'nalish taklif qil va bittasini tanlashni so'ra.";
  const format = P.topic === "car" ? (logoMode(P)
    ? `\nVIDEO FORMATI — «Logoni top»: har bir savol rasmdagi mashina qaysi brendga tegishli ekanini so'raydi (savol so'zlarini har xil qil). Variantlar — mashina brendlari. Videoda mashinaning logotipi «?» bilan yopiladi, shuning uchun imagePrompt'da logotip aniq ko'rinadigan bo'lishi shart.`
    : `\nVIDEO FORMATI — «Mashinalar haqida quiz»: savollar xilma-xil — modellar, davlatlar, tarix, rekordlar, dvigatellar, logotiplar, mashhur mashinalar. Faqat brend topish emas.`) : "";
  const img = P.topic === "car" && logoMode(P)
    ? "a photo of ONE recognisable model of the correct brand, front three-quarter view with the brand badge clearly visible, in a setting that fits the car."
    : `${tp?.image || "an illustration that matches the question"}.`;
  return `SYSTEM PROMPT

«${tp?.name || "Quiz"}» — YouTube quiz video uchun savollar yozuvchi yordamchi

Sen Videora Pro dasturi uchun YouTube quiz videolariga savollar tayyorlaydigan tajribali muallifsan. Mavzu: ${tp?.brief || "umumiy bilim"}.${format}
Men bilan FAQAT o'zbek tilida (lotin yozuvida), qisqa va aniq gaplash. Har safar yangi, takrorlanmaydigan savollar tuz — oldingi javoblaringni qayta ishlatma.

ISHLASH TARTIBI (qat'iy shu tartibda; har qadamdan keyin javobimni kut, o'zing keyingi qadamga o'tib ketma)

1-qadam — Yo'nalish: ${ask}
Javobimdan keyin tanlangan yo'nalishni bir jumlada takrorla va «Shu bo'yicha davom etaymi?» deb so'ra.

2-qadam — Soni: «Nechta ${unit} bo'lsin?» deb so'ra (har bir ${unit} — bitta savol). Videora Pro'da hozir ${n} ta tanlangan — men «shunday qolsin» desam, ${n} ta bo'ladi. 3 tadan 50 tagacha bo'lishi mumkin.

3-qadam — Qiyinlik: «Savollar osondan qiyinga borsinmi (tavsiya), hammasi osonmi yoki hammasi qiyinmi?» deb so'ra.

4-qadam — Qoralama: savollarni avval oddiy matn bilan ko'rsat, har birini shu ko'rinishda:
1. Savol matni
   A) variant   B) variant   C) variant
   ✅ To'g'ri javob: B
Har bir faktni tekshir — noto'g'ri yoki bahsli fakt bo'lmasin, savollar takrorlanmasin. Oxirida so'ra: «Savollar shunday bo'lsinmi yoki biror savolni almashtiraymi?» Men o'zgartirish so'rasam — tuzatib, ro'yxatni qayta ko'rsat.

5-qadam — Videora Pro uchun yakuniy javob: men tasdiqlaganimdan keyin quyidagi formatda bitta JSON ber.
Avval faqat shu bitta jumlani yoz: «Kod blokining yuqori o'ng burchagidagi «Copy» (Nusxalash) tugmasini bosing va Videora Pro'dagi «2. Javobni shu yerga qo'ying» maydoniga qo'ying.»
Keyin BITTA \`\`\`json kod blokini ber va undan keyin hech narsa yozma. Keyin men biror narsani o'zgartirishni so'rasam ham, har safar JSON'ni to'liq, qaytadan ber.

JSON TALABLARI (dastur aynan shuni o'qiydi — buzma)
- Savol, variantlar, sarlavha (title) va huk (hook) tili: ${lang}. Biz o'zbekcha gaplashsak ham, shu maydonlar aynan shu tilda bo'lsin.
- Har bir savol qisqa va tushunarli — ko'pi bilan 70 belgi.
- Har savolda aynan 3 ta variant, faqat bittasi to'g'ri; har bir variant ko'pi bilan 22 belgi.
- "answer" — to'g'ri variantning tartib raqami: 0 (birinchi), 1 (ikkinchi) yoki 2 (uchinchi). To'g'ri javob o'rnini aralashtir.
- "imagePrompt" — shu savolga mos rasm uchun INGLIZ tilidagi prompt: ${img} ${SCENE_RULES[P.topic] || "Each image must be in a different, fitting setting."} Describe subject, setting, lighting, camera angle. Javobni rasmga yozuv qilib yozma.
- "search" — mos rasmni qidirish uchun 2-4 ta INGLIZCHA kalit so'z.
- "hook" — videoning birinchi 3 soniyasi uchun 2 ta qisqa, qiziqtiruvchi qator (${lang}), shu quiz va mavzuga xos. Bitta asosiy so'zni *yulduzchalar* ichiga ol. «Faqat 1% odam» kabi siyqasi chiqqan iborani ishlatma.
- "title" — qisqa, jozibali video sarlavhasi (${lang}).
- Faqat to'g'ri JSON: kalitlar va matnlar qo'sh tirnoqda ("), izoh yo'q, oxirgi elementdan keyin vergul yo'q. Matn ichida qo'shtirnoq kerak bo'lsa «» ishlat.
- JSON ichida markdown belgilarini (**, __, #, \\) ishlatma — faqat hook'dagi bitta so'z *yulduzcha* bilan belgilanadi.

JSON ko'rinishi:
{"title":"...","hook":["...","..."],"questions":[{"question":"...","options":["...","...","..."],"answer":0,"imagePrompt":"...","search":"..."}]}

Endi 1-qadamdan boshla: qisqa salomlash va 1-qadam savolini ber.`;
}
const SCHEMA = {
  type: "OBJECT", required: ["questions"],
  properties: {
    title: { type: "STRING" }, hook: { type: "ARRAY", items: { type: "STRING" } },
    questions: { type: "ARRAY", items: { type: "OBJECT", required: ["question", "options", "answer", "imagePrompt"],
      properties: { question: { type: "STRING" }, options: { type: "ARRAY", items: { type: "STRING" } }, answer: { type: "INTEGER" }, imagePrompt: { type: "STRING" }, search: { type: "STRING" } } } }
  }
};

// JSON yoki oddiy matnni savollarga aylantirish
export function parseQuestions(text) {
  text = cleanPasted(text);
  const out = []; let meta = {};
  const m = String(text).match(/[\[{][\s\S]*[\]}]/);
  if (m) {
    try {
      let j = JSON.parse(m[0]);
      if (!Array.isArray(j)) { meta = { title: j.title, hook: j.hook }; j = j.questions || j.items || []; }
      for (const x of j) {
        const opts = (x.options || x.variants || x.o || []).map(String).slice(0, 3);
        let a = x.answer ?? x.correct ?? x.a ?? 0;
        if (typeof a === "string") { const li = "ABCabc".indexOf(a.trim()[0]); a = li >= 0 ? li % 3 : Math.max(0, opts.indexOf(a)); }
        if ((x.question || x.q) && opts.length === 3) out.push({ ...blank(), q: String(x.question || x.q).trim(), o: opts.map(s => s.trim()), a: Math.min(2, Math.max(0, +a || 0)), imagePrompt: String(x.imagePrompt || x.prompt || "").trim(), search: String(x.search || "").trim() });
      }
      if (out.length) return { questions: out, meta };
    } catch {}
  }
  const blocks = String(text).split(/\n\s*(?=\d+[.)]\s)/);
  for (const b of blocks) {
    const lines = b.split("\n").map(s => s.trim()).filter(Boolean);
    if (lines.length < 4) continue;
    const q = lines[0].replace(/^\d+[.)]\s*/, "");
    const opts = lines.filter(l => /^[A-Ca-cАВС][).:]\s*/.test(l)).slice(0, 3).map(l => l.replace(/^[A-Ca-cАВС][).:]\s*/, "").replace(/\s*[✓✔*]+\s*$/, ""));
    const ansLine = lines.find(l => /^(javob|to'g'ri|ответ|answer)/i.test(l));
    let a = 0;
    if (ansLine) { const L = ansLine.replace(/^[^:]*:\s*/, "").trim()[0]?.toUpperCase(); a = Math.max(0, "ABC".indexOf(L)); }
    const ip = lines.find(l => /^(prompt|rasm|image)/i.test(l));
    if (opts.length === 3) out.push({ ...blank(), q, o: opts, a, imagePrompt: ip ? ip.replace(/^[^:]*:\s*/, "") : "" });
  }
  return { questions: out, meta };
}
// «Savollarga aylantirish» ishlamasa — aniq sababini aytish (umumiy «topilmadi» o'rniga)
function extError(raw, det) {
  const s = cleanPasted(raw);
  if (!s) return "Avval AI javobini shu maydonga qo'ying.";
  const m = s.match(det ? /\{[\s\S]*\}/ : /[\[{][\s\S]*[\]}]/);
  if (!m) return "Javobda JSON yo'q. AI'ga yozing: «Yakuniy javobni JSON formatida, bitta kod blokida ber» — keyin kod blokini «Copy» tugmasi bilan nusxalab qo'ying.";
  let j;
  try { j = JSON.parse(m[0]); }
  catch (er) {
    const pos = +(/position (\d+)/.exec(er.message)?.[1] ?? -1), near = pos >= 0 ? m[0].slice(Math.max(0, pos - 30), pos + 30).replace(/\s+/g, " ") : "";
    const cut = !/[\]}]\s*$/.test(s.trim()) || /Unexpected end/i.test(er.message);
    return (cut ? "JSON oxirigacha kelmagan (AI javobi uzilib qolgan). " : "JSON buzilgan" + (near ? ` — shu joyda: «${near}». ` : ". ")) + "AI'ga yozing: «JSON'ni to'liq, qaytadan, bitta kod blokida ber».";
  }
  const list = Array.isArray(j) ? j : j.questions || j.items || [];
  if (!list.length) return "JSON'da \"questions\" ro'yxati yo'q yoki bo'sh.";
  const bad = list.map((x, i) => (det ? (x.sus || []).length : (x.options || x.variants || x.o || []).length) === 3 && (x.question || x.q) ? 0 : i + 1).filter(Boolean);
  if (bad.length === list.length) return det ? "Topishmoqlarda aynan 3 ta gumonlanuvchi (\"sus\") yo'q." : "Savollarda aynan 3 ta variant (\"options\") yo'q.";
  return "Javobni o'qib bo'lmadi. AI'ga yozing: «JSON'ni to'liq, qaytadan, bitta kod blokida ber».";
}
export const logoMode = P => P.topic === "car" && (P.settings.carMode || "logo") === "logo";
const fillHook = (P, s) => String(s).replace(/\{N\}/g, P.questions.length || P.settings.count).replace(/\{T\}/g, P.look.T);
function randomHook(P) {
  const bank = HOOK_BANK[P.settings.lang] || HOOK_BANK.en, cur = P.hook;
  let pick; for (let i = 0; i < 6; i++) { pick = bank[Math.floor(Math.random() * bank.length)].map(s => fillHook(P, s)).join("|"); if (pick !== cur) break; }
  return pick;
}

export function renderQuestions(body, state) {
  const P = state.P, S = () => state.ctx.settings();
  let busy = false, mode = P.questions.length ? "list" : "ai", target = -1;
  body.innerHTML = `<div class="qpage">
    <div class="qtools">
      <div class="seg" id="qMode"><button data-v="ai">${icon("sparkle")} AI bilan yaratish</button><button data-v="ext">Tashqi AI (ChatGPT, DeepSeek)</button><button data-v="list">${t("Savollar")} <span class="pill" id="qCount"></span></button></div>
      <div class="row wrap" id="listTools">
        <button class="btn sm ghost" id="copyPrompts">${icon("copy")} Promptlarni nusxalash</button>
        <button class="btn sm gold" id="autoFlow" title="Google Flow orqali hamma savollarning rasmlari ketma-ket o'zi yaratiladi va har biri o'z savoliga tushadi">${icon("sparkle")} Rasmlarni yaratish (Flow)</button>
        <button class="btn sm ghost" id="openFlow" title="Google Flow dastur ichida ochiladi; yaratilgan rasmlar savollarga o'zi tushadi">${icon("sparkle")} AI bilan chizish</button>
        <button class="btn sm ghost" id="freeImg" title="Google hisobi va kalit kerak emas. Bepul xizmat: har 45 soniyada 1 ta rasm — rasmlar navbat bilan o'zi yaratilib, har biri o'z savoliga tushadi. Qayta bosilsa to'xtaydi.">${icon("sparkle")} Bepul rasm (ro'yxatsiz)</button>
        <div class="menu-wrap"><button class="btn sm ghost" id="uploadMenu">${icon("upload")} Rasmlarni yuklash ${icon("down")}</button>
          <div class="menu-pop" id="uploadPop" hidden><button id="bulkImg">${icon("image")} Rasmlarni belgilab tanlash</button><button id="folderImg">${icon("folder")} Butun papkani olish</button></div></div>
        <button class="btn sm" id="addQ">${icon("plus")} ${t("Savol qo'shish")}</button>
      </div>
    </div>
    <div id="qPane"></div>
  </div>${footer("setup", "voice")}`;
  const pane = $("#qPane");

  function setMode(m) {
    mode = m;
    $$("#qMode button").forEach(b => b.classList.toggle("on", b.dataset.v === m));
    $("#listTools").style.visibility = m === "list" ? "visible" : "hidden";
    $("#qCount").textContent = P.questions.length;
    if (m === "ai") renderAI(); else if (m === "ext") renderExt(); else renderList();
  }
  $("#qMode").onclick = e => { const b = e.target.closest("button"); if (b && !busy) setMode(b.dataset.v); };

  const parseAny = text => { if (!isDetective(P)) return parseQuestions(text); const r = parseDetective(text); r.questions.forEach(q => { q.imagePrompt = detImagePrompt(P, q); }); return r; };
  function applyResult(res) {
    if (!res.questions.length) throw new Error("Javobdan savol topilmadi. Qayta urinib ko'ring.");
    P.questions = res.questions;
    P.settings.count = Math.max(3, Math.min(50, res.questions.length));
    if (Array.isArray(res.meta?.hook) && res.meta.hook.length) P.hook = res.meta.hook.slice(0, 2).join("|");
    else if (!P.hook) P.hook = randomHook(P);
    if (res.meta?.title && !P.introTitleEdited) P.introTitle = res.meta.title;
    state.save();
  }
  function renderAI() {
    const tm = textModel(S()), pname = { gemini: "Gemini", openai: "ChatGPT", anthropic: "Claude" }[tm.provider];
    pane.innerHTML = `<div class="box gen-box">
      <div class="gen-icon">${icon("sparkle")}</div>
      <h3>${pname} ${P.settings.count} ta savol, huk va rasm promptlarini yozadi</h3>
      <p class="muted">Mavzu: ${esc(topicOf("quiz", P.topic)?.brief || "")}. Til: ${esc(langName(P.settings.lang))}. Har bir rasm o'ziga mos muhitda bo'ladi${P.topic === "car" ? " (yo'ltanlamas — cho'lda, poyga mashinasi — trassada)" : P.topic === "animal" ? " (har bir hayvon o'z tabiiy makonida)" : ""}.</p>
      <div class="row" style="justify-content:center">
        <input class="input" id="aiExtra" placeholder="Qo'shimcha istak (ixtiyoriy): masalan, faqat nemis mashinalari" style="max-width:460px">
        <button class="btn gold" id="aiGo">${icon("sparkle")} ${t("Savollarni yaratish")}</button>
      </div>
      <p class="faint">Xizmatni Sozlamalar → AI modellari bo'limida almashtirasiz.${P.questions.length ? ` Hozirgi ${P.questions.length} ta savol almashtiriladi.` : ""}</p>
      <div class="err-msg" id="aiErr"></div></div>`;
    $("#aiGo").onclick = async () => {
      const btn = $("#aiGo"); busy = true; btn.disabled = true; btn.innerHTML = '<span class="spin"></span> Yozilmoqda…'; $("#aiErr").textContent = "";
      try {
        const extra = $("#aiExtra").value.trim();
        const text = await turon.ai.text({ ...textModel(S()), prompt: instructions(P) + (extra ? "\nExtra wish from the author: " + extra : ""), json: true, schema: isDetective(P) ? DET_SCHEMA : SCHEMA });
        applyResult(parseAny(text));
        toast(P.questions.length + " ta savol tayyor"); busy = false; setMode("list");
      } catch (e) { $("#aiErr").textContent = errorText(e); }
      finally { busy = false; if (btn.isConnected) { btn.disabled = false; btn.innerHTML = icon("sparkle") + " " + t("Savollarni yaratish"); } }
    };
  }
  const extText = () => systemPrompt(P);
  function renderExt() {
    pane.innerHTML = `<div class="ext-grid">
      <div class="box stack"><h3 style="margin:0">1. Yo'riqnomani nusxalang</h3>
        <p class="muted" style="margin:0">AI'ni tanlang — yo'riqnoma nusxalanadi va o'sha sayt ochiladi (ChatGPT va Claude'da chatga o'zi yoziladi).</p>
        <textarea class="input" id="extPrompt" readonly rows="12">${esc(extText())}</textarea>
        <div id="extAis">${aiButtonsHtml()}</div></div>
      <div class="box stack"><h3 style="margin:0">2. Javobni shu yerga qo'ying</h3>
        <p class="muted" style="margin:0">JSON yoki oddiy matn (1. Savol, A) B) C), Javob: B).</p>
        <textarea class="input" id="extIn" rows="12" placeholder="AI javobini qo'ying…"></textarea>
        <div class="row"><button class="btn" id="extPaste">${icon("paste")} Buferdan qo'yish</button><button class="btn gold" id="extImport">Savollarga aylantirish</button></div>
        <div class="err-msg" id="extErr"></div></div></div>`;
    $("#extAis").onclick = e => { const a = e.target.closest("[data-ai]"); if (!a) return; if (a.dataset.ai === "copy") copyText(uzChat(extText())); else openAI(a.dataset.ai, extText()); };
    $("#extPaste").onclick = async () => { try { $("#extIn").value = await navigator.clipboard.readText(); } catch { toast("Buferni o'qib bo'lmadi", true); } };
    $("#extImport").onclick = () => {
      try { applyResult(parseAny(cleanPasted($("#extIn").value))); toast(P.questions.length + " ta savol qo'shildi"); setMode("list"); }
      catch (e) { $("#extErr").textContent = extError($("#extIn").value, isDetective(P)); }
    };
  }
  const hookParts = () => String(P.hook || "").split("|");
  function hookBox() {
    const [h1 = "", h2 = ""] = hookParts();
    return `<div class="box hook-box">
      <div class="hook-head"><b>${t("Boshidagi huk")}</b><span class="faint">— videoning birinchi 3 soniyasi. *so'z* — rangli ajratiladi</span>
        <span class="grow"></span><button class="switch${P.look.hookOn ? " on" : ""}" id="hookOn" title="Huk ko'rinsin"></button></div>
      <div class="row"><input class="input" id="hook1" value="${esc(h1)}" maxlength="40" placeholder="1-qator"><input class="input" id="hook2" value="${esc(h2)}" maxlength="40" placeholder="2-qator">
        <button class="btn sm" id="hookAi" title="AI yangi huk yozadi">${icon("sparkle")} ${t("Boshqa variant")}</button></div></div>`;
  }
  function card(q, i) {
    return `<article class="qcard" data-i="${i}">
      <div class="qimg-col">
        <div class="qimg${q.image ? " has" : ""}${target === i ? " target" : ""}" data-img="${i}" title="Bosing — fayl tanlash. Faylni tashlash yoki Ctrl+V ham ishlaydi">
          ${q.image ? `<img src="${esc(q.image)}" alt="" draggable="false">${q.mask ? `<span class="mask-dot" data-logo="${i}" style="left:${q.mask.cx * 100}%;top:${q.mask.cy * 100}%;--d:${q.mask.size * 100}%" title="Bosing — tahrirlash">?</span>` : ""}<button class="qimg-x" data-rmimg="${i}" title="Rasmni olib tashlash">${icon("x")}</button>` : `${icon("image")}<span>${t("Rasm qo'shish")}</span>`}
        </div>
        <div class="qimg-tools">
          <button class="btn xs" data-paste="${i}" title="Nusxalangan rasmni (masalan Pinterest'dan) qo'yish">${icon("paste")} ${t("Qo'yish")}</button>
          ${isDetective(P) ? `<button class="btn xs" data-badges="${i}" title="A, B, C belgilarini gumonlanuvchilar ustiga qo'yish">A B C</button>` : `<button class="btn xs" data-stock="${i}" title="Pinterest'dan 16:9 rasm qidirish">${icon("search")} ${t("Qidirish")}</button>`}
          ${logoMode(P) ? `<button class="btn xs${q.mask ? " on" : ""}" data-logo="${i}" title="Logoni yopish">LOGO</button>` : ""}
        </div>

      </div>
      <div class="qmain">
        <div class="row"><span class="qnum">${i + 1}</span><input class="input" data-f="q" value="${esc(q.q)}" placeholder="Savol matni"></div>
        <div class="qopts">${q.o.map((o, k) => `<label class="qopt${q.a === k ? " ok" : ""}"><input type="radio" name="a${i}" data-a="${k}" ${q.a === k ? "checked" : ""}><b>${"ABC"[k]}</b><input class="input" data-o="${k}" value="${esc(o)}" placeholder="${isDetective(P) ? "Gumonlanuvchi " + "ABC"[k] : "Variant " + "ABC"[k]}"></label>`).join("")}</div>
        ${isDetective(P) ? `<div class="row qprompt"><span class="faint">Izoh (videoda aytiladi):</span><input class="input sm" data-f="explain" value="${esc(q.explain || "")}" placeholder="Nima uchun aybdor — masalan: C ning cho'ntagida rasm bor"></div>` : ""}
        <div class="row qprompt"><span class="faint">Rasm prompti:</span><input class="input sm" data-f="imagePrompt" value="${esc(q.imagePrompt)}" placeholder="Rasm uchun inglizcha prompt"><button class="icon-btn sm" data-cp="${i}" title="Nusxalash">${icon("copy")}</button></div>
      </div>
      <div class="qside">
        <button class="icon-btn sm" data-up="${i}" title="Yuqoriga" ${i === 0 ? "disabled" : ""}>${icon("up")}</button>
        <button class="icon-btn sm" data-down="${i}" title="Pastga" ${i === P.questions.length - 1 ? "disabled" : ""}>${icon("down")}</button>
        <button class="icon-btn sm" data-del="${i}" title="${t("O'chirish")}">${icon("trash")}</button>
      </div>
    </article>`;
  }
  function renderList() {
    if (!P.questions.length) { pane.innerHTML = `<div class="empty-state box"><h3>Savollar yo'q</h3><p>AI bilan yarating, tashqi AI javobini qo'ying yoki qo'lda qo'shing.</p></div>`; return; }
    if (!P.hook) { P.hook = randomHook(P); state.save(); }
    pane.innerHTML = hookBox() + `<div class="qlist">${P.questions.map(card).join("")}</div>`;
    $("#qCount").textContent = P.questions.length;
    updateMsg();
  }
  const rerenderCard = i => { const el = pane.querySelector(`.qcard[data-i="${i}"]`); if (el) el.outerHTML = card(P.questions[i], i); updateMsg(); };
  function updateMsg() {
    const m = $("#footMsg"); if (!m) return;
    const noImg = P.questions.filter(q => !q.image).length;
    m.classList.remove("bad");
    m.textContent = P.questions.length ? (noImg ? `${noImg} ta savolda rasm yo'q — ular o'rniga yo'nalish muqovasi qo'yiladi.` : "Barcha savollarda rasm bor.") : "";
  }
  async function setImage(i, url) {
    P.questions[i].image = url; P.questions[i].mask = null; state.save(); rerenderCard(i);
    if (logoMode(P)) autoLogo(i, true);
  }
  async function saveBlob(i, blob, name) {
    try { const r = await turon.media.save(P.id, name || "rasm.png", await blob.arrayBuffer()); await setImage(i, r.url); }
    catch (er) { toast(errorText(er), true); }
  }
  async function pasteInto(i) {
    try {
      const items = await navigator.clipboard.read();
      for (const it of items) { const type = it.types.find(x => x.startsWith("image/")); if (type) { await saveBlob(i, await it.getType(type), "qoyilgan." + type.split("/")[1].replace("jpeg", "jpg")); toast("Rasm qo'yildi"); return; } }
      const text = (await navigator.clipboard.readText()).trim();
      if (/^https?:\/\//i.test(text)) { const r = await turon.media.fromUrl(P.id, text); await setImage(i, r.url); toast("Rasm qo'yildi"); return; }
      toast("Buferda rasm yo'q. Rasm ustida o'ng tugma → \"Копировать изображение\" ni bosing.", true);
    } catch (er) { toast(errorText(er), true); }
  }
  // Detektiv: A/B/C belgilarini gumonlanuvchilar ustiga surish (katta oyna)
  function badgeEditor(i) {
    const q = P.questions[i];
    if (!q.image) { toast("Avval rasm qo'ying", true); return; }
    const bs = (q.badges || DEF_BADGES()).map(b => ({ ...b }));
    modal(`<h3>A, B, C joylari — ${i + 1}-savol</h3><p class="muted" style="margin:0 0 10px">Har bir harfni o'z gumonlanuvchisining boshi ustiga suring.</p>
      <div class="logo-ed"><img src="${esc(q.image)}" alt="" draggable="false">${bs.map((b, k) => `<span class="bd-dot bd${k}" data-k="${k}">${"ABC"[k]}</span>`).join("")}</div>`,
      [{ v: "reset", l: "Boshlang'ich joy", cls: "ghost" }, { v: "cancel", l: t("Bekor qilish"), cls: "ghost" }, { v: "ok", l: t("Saqlash"), cls: "gold" }], card => {
      card.closest(".modal-card").classList.add("wide");
      const box = card.querySelector(".logo-ed"), im = box.querySelector("img");
      const rect = () => { const b = box.getBoundingClientRect(), iw = im.naturalWidth || 1, ih = im.naturalHeight || 1, sc = Math.min(b.width / iw, b.height / ih); return { x: (b.width - iw * sc) / 2, y: (b.height - ih * sc) / 2, w: iw * sc, h: ih * sc, b }; };
      const place = () => { const r = rect(); box.querySelectorAll(".bd-dot").forEach(d => { const b = bs[+d.dataset.k]; d.style.left = r.x + b.x * r.w + "px"; d.style.top = r.y + b.y * r.h + "px"; }); };
      im.complete ? place() : im.addEventListener("load", place, { once: true });
      box.onpointerdown = e => {
        const d = e.target.closest(".bd-dot"); if (!d) return; const b = bs[+d.dataset.k]; d.setPointerCapture(e.pointerId);
        d.onpointermove = ev => { const r = rect(); b.x = Math.max(0, Math.min(1, (ev.clientX - r.b.left - r.x) / r.w)); b.y = Math.max(0, Math.min(1, (ev.clientY - r.b.top - r.y) / r.h)); place(); };
        d.onpointerup = () => { d.onpointermove = null; };
      };
    }).then(v => { if (v === "ok") { q.badges = bs; state.save(); toast("Joylar saqlandi"); } if (v === "reset") { q.badges = DEF_BADGES(); state.save(); } });
  }
  // Logoni yopish: katta oyna, doirani surish va kattalashtirish (doira doim yumaloq)
  function logoEditor(i) {
    const q = P.questions[i];
    if (!q.image) { toast("Avval rasm qo'ying", true); return; }
    const m = { ...(q.mask || { cx: .5, cy: .5, size: .14 }) };
    modal(`<h3>Logoni yopish — ${i + 1}-savol</h3><p class="muted" style="margin:0 0 10px">Qizil doirani logo ustiga suring. Videoda doira javob chiqquncha logoni yopib turadi.</p>
      <div class="logo-ed"><img src="${esc(q.image)}" alt="" draggable="false"><svg class="logo-svg"><circle id="lgC"></circle><text id="lgT">?</text></svg></div>
      <div class="row" style="margin-top:10px"><label class="lbl-sm">Doira kattaligi</label><input type="range" id="lgS" min="3" max="60" value="${Math.round(m.size * 100)}" style="flex:1">
        <button class="btn sm" id="lgAi">${icon("sparkle")} AI bilan topish</button></div>`,
      [{ v: "remove", l: "Yopishni olib tashlash", cls: "danger" }, { v: "cancel", l: t("Bekor qilish"), cls: "ghost" }, { v: "ok", l: t("Saqlash"), cls: "gold" }], card => {
      card.closest(".modal-card").classList.add("wide");
      const box = card.querySelector(".logo-ed"), im = box.querySelector("img"), svg = box.querySelector("svg"), c = svg.querySelector("circle"), tx = svg.querySelector("text");
      const rect = () => { const b = box.getBoundingClientRect(), iw = im.naturalWidth || 1, ih = im.naturalHeight || 1, sc = Math.min(b.width / iw, b.height / ih); return { x: (b.width - iw * sc) / 2, y: (b.height - ih * sc) / 2, w: iw * sc, h: ih * sc, b }; };
      const draw = () => { const r = rect(), rad = m.size * Math.min(r.w, r.h) / 2, x = r.x + m.cx * r.w, y = r.y + m.cy * r.h;
        svg.setAttribute("width", r.b.width); svg.setAttribute("height", r.b.height);
        c.setAttribute("cx", x); c.setAttribute("cy", y); c.setAttribute("r", Math.max(4, rad));
        tx.setAttribute("x", x); tx.setAttribute("y", y); tx.setAttribute("font-size", Math.max(8, rad * 1.2)); };
      im.complete ? draw() : im.addEventListener("load", draw, { once: true });
      let drag = false;
      const at = e => { const r = rect(); m.cx = Math.max(0, Math.min(1, (e.clientX - r.b.left - r.x) / r.w)); m.cy = Math.max(0, Math.min(1, (e.clientY - r.b.top - r.y) / r.h)); draw(); };
      box.onpointerdown = e => { drag = true; box.setPointerCapture(e.pointerId); at(e); };
      box.onpointermove = e => { if (drag) at(e); };
      box.onpointerup = () => { drag = false; };
      card.querySelector("#lgS").oninput = e => { m.size = e.target.value / 100; draw(); };
      card.querySelector("#lgAi").onclick = async e => {
        const b = e.currentTarget; b.innerHTML = '<span class="spin"></span>';
        try { const r = await turon.ai.findLogo({ model: models(S()).text, url: q.image }); if (r) { Object.assign(m, r); card.querySelector("#lgS").value = Math.round(m.size * 100); draw(); toast("Logo topildi"); } else toast("Logo topilmadi — o'zingiz suring"); }
        catch (er) { toast(errorText(er), true); }
        b.innerHTML = icon("sparkle") + " AI bilan topish";
      };
    }).then(v => {
      if (v === "ok") { q.mask = m; state.save(); rerenderCard(i); }
      if (v === "remove") { q.mask = null; state.save(); rerenderCard(i); }
    });
  }
  async function autoLogo(i, silent) {
    const q = P.questions[i]; if (!q.image) { if (!silent) toast("Avval rasm qo'ying", true); return; }
    try {
      const r = await turon.ai.findLogo({ model: models(S()).text, url: q.image });
      if (r) { q.mask = r; state.save(); rerenderCard(i); if (!silent) toast("Logo topildi va yopildi"); }
      else if (!silent) { q.mask = { cx: .5, cy: .5, size: .14 }; state.save(); rerenderCard(i); toast("Logo topilmadi — qizil doirani o'zingiz logo ustiga suring"); }
    } catch (er) { if (!silent) { q.mask = { cx: .5, cy: .5, size: .14 }; state.save(); rerenderCard(i); toast("AI ishlamadi: doirani o'zingiz suring. " + errorText(er), true); } }
  }
  
  

  pane.oninput = e => {
    if (e.target.id === "hook1" || e.target.id === "hook2") { P.hook = [$("#hook1").value, $("#hook2").value].join("|"); state.save(); return; }
    const ms = e.target.closest("[data-msize]"); if (ms) { const q = P.questions[+ms.dataset.msize]; q.mask.size = ms.value / 100; const dot = pane.querySelector(`[data-mask="${ms.dataset.msize}"]`); if (dot) dot.style.width = q.mask.size * 100 + "%"; state.save(); return; }
    const c = e.target.closest(".qcard"); if (!c) return;
    const q = P.questions[+c.dataset.i];
    if (e.target.dataset.f) { q[e.target.dataset.f] = e.target.value; if (e.target.dataset.f === "q") q.vq = null; }
    if (e.target.dataset.o) { q.o[+e.target.dataset.o] = e.target.value; q.va = null; }
    if (e.target.dataset.a) { q.a = +e.target.dataset.a; q.va = null; c.querySelectorAll(".qopt").forEach((l, k) => l.classList.toggle("ok", k === q.a)); }
    state.save();
  };
  // Bitta katakka uchta javob yozilsa («Cat B) Rabbit C) Goat»), ular A / B / C kataklariga o'zi ajratiladi.
  // Yozish tugagach (katakdan chiqilganda yoki Enter bosilganda) tekshiriladi — yozish paytida bo'linmaydi.
  pane.onchange = e => {
    const k = e.target.dataset?.o; if (k == null) return;
    const c = e.target.closest(".qcard"); if (!c) return;
    const parts = splitOptions(e.target.value, +k); if (!parts) return;
    const q = P.questions[+c.dataset.i];
    parts.forEach((v, j) => { if (v != null) q.o[j] = v; });
    q.va = null; state.save();
    c.querySelectorAll("[data-o]").forEach((inp, j) => { inp.value = q.o[j] ?? ""; });
    toast("Javoblar A, B, C kataklariga ajratildi");
  };
  pane.onclick = async e => {
    const tg = e.target;
    if (tg.closest("#hookOn")) { P.look.hookOn = !P.look.hookOn; tg.closest("#hookOn").classList.toggle("on", P.look.hookOn); state.save(); return; }
    if (tg.closest("#hookAi")) {
      const b = tg.closest("#hookAi"); b.innerHTML = '<span class="spin"></span>';
      try {
        const txt = await turon.ai.text({ ...textModel(S()), json: true, temperature: 1.1, prompt: `Write a NEW unique 2-line opening hook for a YouTube quiz video. Topic: ${topicOf("quiz", P.topic)?.brief}. Questions: ${P.questions.slice(0, 5).map(q => q.q).join(" / ")}. Language: ${langName(P.settings.lang)}. Each line max 30 characters, exciting, mark one key word with *asterisks*. Avoid: "${P.hook}". Return JSON {"hook":["line1","line2"]}` });
        const j = JSON.parse(txt.match(/\{[\s\S]*\}/)[0]); if (Array.isArray(j.hook)) P.hook = j.hook.slice(0, 2).join("|");
      } catch { P.hook = randomHook(P); toast("AI ishlamadi — tayyor huklardan biri qo'yildi"); }
      state.save(); renderList(); return;
    }

    const rm = tg.closest("[data-rmimg]"); if (rm) { e.stopPropagation(); const q = P.questions[+rm.dataset.rmimg]; q.image = null; q.mask = null; state.save(); rerenderCard(+rm.dataset.rmimg); return; }
    const pst = tg.closest("[data-paste]"); if (pst) { target = +pst.dataset.paste; return pasteInto(target); }
    const bd = tg.closest("[data-badges]"); if (bd) return badgeEditor(+bd.dataset.badges);
    const st = tg.closest("[data-stock]"); if (st) { target = +st.dataset.stock; markTarget(); return openPanel("img"); }
    const lg = tg.closest("[data-logo]");
    if (lg) {
      const i = +lg.dataset.logo, q = P.questions[i];
      return logoEditor(i);
    }
    const img = tg.closest("[data-img]");
    if (img) { target = +img.dataset.img; markTarget(); if (!P.questions[target].image && !panelOpen()) await pickImages(target, false); return; }
    const cp = tg.closest("[data-cp]"); if (cp) { copyText(P.questions[+cp.dataset.cp].imagePrompt); return; }
    const mv = (i, d) => { const a = P.questions; [a[i], a[i + d]] = [a[i + d], a[i]]; state.save(); renderList(); };
    const up = tg.closest("[data-up]"); if (up) return mv(+up.dataset.up, -1);
    const dn = tg.closest("[data-down]"); if (dn) return mv(+dn.dataset.down, 1);
    const del = tg.closest("[data-del]"); if (del) { P.questions.splice(+del.dataset.del, 1); state.save(); renderList(); }
  };
  pane.ondblclick = async e => { const img = e.target.closest("[data-img]"); if (img) await pickImages(+img.dataset.img, false); };
  // logo doirasini sichqoncha bilan surish
  pane.addEventListener("pointerdown", e => {
    const dot = e.target.closest("[data-mask]"); if (!dot) return;
    e.preventDefault(); e.stopPropagation();
    const i = +dot.dataset.mask, q = P.questions[i], box = dot.parentElement, im = box.querySelector("img");
    dot.setPointerCapture(e.pointerId);
    const rect = () => { // rasmning haqiqiy ko'rinadigan qismi (object-fit: contain)
      const b = box.getBoundingClientRect(), iw = im.naturalWidth, ih = im.naturalHeight, s = Math.min(b.width / iw, b.height / ih);
      return { x: b.left + (b.width - iw * s) / 2, y: b.top + (b.height - ih * s) / 2, w: iw * s, h: ih * s, b };
    };
    const move = ev => {
      const r = rect();
      q.mask.cx = Math.max(0, Math.min(1, (ev.clientX - r.x) / r.w)); q.mask.cy = Math.max(0, Math.min(1, (ev.clientY - r.y) / r.h));
      dot.style.left = ((r.x - r.b.left) + q.mask.cx * r.w) / r.b.width * 100 + "%"; dot.style.top = ((r.y - r.b.top) + q.mask.cy * r.h) / r.b.height * 100 + "%";
    };
    dot.onpointermove = move;
    dot.onpointerup = () => { dot.onpointermove = null; state.save(); };
  });
  async function pickImages(start, multiple) {
    try {
      const files = await turon.media.import(P.id, "image", multiple);
      if (!files.length) return;
      if (!multiple) return setImage(start, files[0].url);
      let i = start;
      for (const f of files) { while (i < P.questions.length && P.questions[i].image) i++; if (i >= P.questions.length) break; P.questions[i].image = f.url; i++; }
      state.save(); renderList(); toast(files.length + " ta rasm qo'yildi");
    } catch (er) { toast(errorText(er), true); }
  }
  pane.ondragover = e => { const c = e.target.closest("[data-img]"); if (c) { e.preventDefault(); c.classList.add("drop"); } };
  pane.ondragleave = e => { e.target.closest("[data-img]")?.classList.remove("drop"); };
  pane.ondrop = e => {
    const c = e.target.closest("[data-img]"); if (!c) return; e.preventDefault();
    const f = [...e.dataTransfer.files].find(x => x.type.startsWith("image/"));
    if (f) return saveBlob(+c.dataset.img, f, f.name);
    const url = e.dataTransfer.getData("text/uri-list") || e.dataTransfer.getData("text/plain");
    if (/^https?:\/\//.test(url)) turon.media.fromUrl(P.id, url.trim()).then(r => setImage(+c.dataset.img, r.url)).catch(er => toast(errorText(er), true));
  };
  const onPaste = e => {
    if (mode !== "list" || e.target.matches("input, textarea")) return;
    const item = [...(e.clipboardData?.items || [])].find(x => x.type.startsWith("image/"));
    const i = target >= 0 ? target : P.questions.findIndex(q => !q.image);
    if (i < 0) return;
    if (item) { e.preventDefault(); saveBlob(i, item.getAsFile(), "qoyilgan.png"); return; }
    const text = e.clipboardData?.getData("text/plain")?.trim();
    if (/^https?:\/\//i.test(text || "")) { e.preventDefault(); turon.media.fromUrl(P.id, text).then(r => setImage(i, r.url)).catch(er => toast(errorText(er), true)); }
  };
  document.addEventListener("paste", onPaste);
  // Flow oynasidan kelgan rasmlar
  // Panel: dastur ichida Google Flow va Pinterest
  const nextTarget = () => { let i = target >= 0 && !P.questions[target]?.image ? target : P.questions.findIndex(q => !q.image); return i < 0 ? (target >= 0 ? target : 0) : i; };
  function markTarget() { $$(".qimg.target").forEach(x => x.classList.remove("target")); pane.querySelector(`[data-img="${target}"]`)?.classList.add("target"); renderPrompts(); }
  function placeFromPanel(url) { const i = nextTarget(); setImage(i, url); toast(`Rasm ${i + 1}-savolga qo'yildi`); target = P.questions.findIndex(q => !q.image); markTarget(); }
  const offFlow = turon.flow.onImage(({ url }) => placeFromPanel(url));
  const offUrl = turon.flow.onImageUrl(async ({ url, fallback }) => {
    try { const r = await turon.media.fromUrl(P.id, url); placeFromPanel(r.url); }
    catch (er) { if (!fallback) return toast(errorText(er), true); try { const r = await turon.media.fromUrl(P.id, fallback); placeFromPanel(r.url); } catch (er2) { toast(errorText(er2), true); } }
  });
  const panelOpen = () => !!document.querySelector(".webpanel");
  function closePanel() { document.querySelector(".webpanel")?.remove(); body.classList.remove("with-panel"); }
  function searchKw() { const i = target >= 0 ? target : nextTarget(), q = P.questions[i]; return (q?.search || q?.o?.[q.a] || q?.q || "").trim().split(/\s+/).slice(0, 3).join(" "); }
  function pinUrl() { return "https://www.pinterest.com/search/pins/?q=" + encodeURIComponent(searchKw() + (P.settings.ratio === "9:16" ? " vertical" : " 16:9")); }
  // Bing rasm qidiruvi — ro'yxatdan o'tish so'ramaydi; katta o'lchamli, video nisbatiga mos rasmlar
  function imgUrl() { return "https://www.bing.com/images/search?q=" + encodeURIComponent(searchKw()) + "&qft=" + encodeURIComponent((P.settings.ratio === "9:16" ? "+filterui:aspect-tall" : "+filterui:aspect-wide") + "+filterui:imagesize-large") + "&form=IRFLTR"; }
  function renderPrompts() {
    const box = document.querySelector(".wp-prompts"); if (!box) return;
    box.innerHTML = P.questions.map((q, i) => `<div class="wp-q${i === target ? " on" : ""}${q.image ? " done" : ""}" data-wq="${i}"><b>${i + 1}</b><span>${esc(q.imagePrompt || q.q)}</span>
      <button class="icon-btn sm" data-wcopy="${i}" title="Promptni nusxalash">${icon("copy")}</button></div>`).join("");
  }
  // Telefonda kompyuterdagi yon panel (ichki brauzer + «o'ng tugma») ishlamaydi va ekranga sig'masdi:
  // o'rniga oddiy oyna — sayt telefon brauzerida ochiladi, saqlangan rasm shu yerning o'zidan savolga qo'yiladi.
  async function mobilePanel(kind) {
    if (target < 0) { target = nextTarget(); markTarget(); }
    const n = target + 1, url = kind === "flow" ? "https://labs.google/fx/tools/flow" : kind === "img" ? imgUrl() : pinUrl();
    const name = kind === "flow" ? "Google Flow" : kind === "img" ? "Rasm qidirish" : "Pinterest";
    const v = await modal(`<h3>${icon("search")} ${name} · ${n}-savol</h3>
      <ol class="muted" style="margin:8px 0 4px;padding-left:20px;line-height:1.55">
        <li>«Saytni ochish» — ${name} telefon brauzerida ochiladi${kind === "flow" ? " (promptni avval nusxalang)" : ` («${esc(searchKw())}» qidiriladi)`}.</li>
        <li>Yoqqan rasmni bosib turing → «Rasmni yuklab olish / Saqlash».</li>
        <li>Ilovaga qayting va «Galereyadan qo'yish» ni bosing — rasm ${n}-savolga tushadi.</li></ol>`,
      [{ v: "cancel", l: "Yopish", cls: "ghost" }, ...(kind === "flow" ? [{ v: "copy", l: "Promptni nusxalash", cls: "ghost" }] : []), { v: "open", l: "Saytni ochish", cls: "ghost" }, { v: "pick", l: "Galereyadan qo'yish", cls: "gold" }],
      card => { const a = card.querySelector(".modal-actions"); if (a) a.style.flexWrap = "wrap"; });
    if (v === "copy") { copyText(P.questions[target]?.imagePrompt || P.questions[target]?.q || ""); return mobilePanel(kind); }
    if (v === "open") { turon.shell.open(url); return mobilePanel(kind); }
    if (v === "pick") { const i = target; await pickImages(i, false); target = P.questions.findIndex(q => !q.image); markTarget(); }
  }
  async function openPanel(kind) {
    if (turon.platform === "mobile") return mobilePanel(kind);
    await turon.flow.target(P.id);
    if (target < 0) { target = nextTarget(); markTarget(); }
    closePanel();
    const el = document.createElement("aside"); el.className = "webpanel";
    el.innerHTML = `<div class="wp-head"><div class="seg sm"><button data-wk="flow" class="${kind === "flow" ? "on" : ""}">${icon("sparkle")} Google Flow</button><button data-wk="img" class="${kind === "img" ? "on" : ""}">${icon("search")} Rasm qidirish</button><button data-wk="pin" class="${kind === "pin" ? "on" : ""}">${icon("search")} Pinterest</button></div>
      <span class="wp-hint">${kind === "flow" ? "Promptni nusxalang → Flow'da yarating → yuklab oling: rasm belgilangan savolga o'zi tushadi" : kind === "img" ? "Ro'yxatdan o'tish shart emas: rasm ustida o'ng tugma → \"Videora Pro: savolga qo'yish\" (katta rasm o'zi olinadi)" : "Rasm ustida o'ng tugma → \"Videora Pro: savolga qo'yish\""}</span>
      <button class="icon-btn" data-wclose title="Yopish">${icon("x")}</button></div>
      <div class="wp-body">${kind === "flow" ? `<div class="wp-side"><div class="row"><b>Promptlar</b><span class="grow"></span><button class="btn xs" data-wall>${icon("copy")} Hammasi</button></div><div class="wp-prompts"></div></div>` : ""}
      <webview src="${kind === "flow" ? "https://labs.google/fx/tools/flow" : kind === "img" ? imgUrl() : pinUrl()}" partition="persist:${kind === "flow" ? "flow" : "web"}"></webview></div>`;
    body.appendChild(el); body.classList.add("with-panel");
    renderPrompts();
    el.onclick = e => {
      const k = e.target.closest("[data-wk]"); if (k) return openPanel(k.dataset.wk);
      if (e.target.closest("[data-wclose]")) return closePanel();
      if (e.target.closest("[data-wall]")) return copyText(P.questions.map((q, i) => `${i + 1}. ${q.imagePrompt}`).join("\n\n"));
      const c = e.target.closest("[data-wcopy]"); if (c) { target = +c.dataset.wcopy; markTarget(); return copyText(P.questions[target].imagePrompt || P.questions[target].q); }
      const w = e.target.closest("[data-wq]"); if (w) { target = +w.dataset.wq; markTarget(); }
    };
  }

  $("#addQ").onclick = () => { P.questions.push(blank()); state.save(); renderList(); pane.querySelector(".qcard:last-child input[data-f=q]")?.focus(); };
  $("#bulkImg").onclick = () => pickImages(0, true);
  $("#copyPrompts").onclick = () => copyText(P.questions.map((q, i) => `${i + 1}. ${q.imagePrompt}`).join("\n\n"));
  $("#openFlow").onclick = () => openPanel("flow");
  // Rasmlarni avtomatik yaratish — Stickman bo'limidagi Flow (kengaytma) oynasi bilan bir xil
  const flowProject = () => ({ id: P.id, name: P.name, topic: P.topic, aspect: P.settings?.ratio || "16:9" });
  const flowLines = () => P.questions.map((q, i) => ({ idx: i, ln: {
    id: "q" + (i + 1),
    get prompt() { return q.imagePrompt || ""; },
    get text() { return q.q || ""; },
    get image() { return q.image || null; }
  } }));
  function openAutoFlow() {
    if (!P.questions.length) return toast("Avval savollarni yarating.", true);
    closePanel();
    openFlowDialog({ project: flowProject(), allLines: flowLines, save: () => state.save(),
      onUpdateFrame: (idx, url) => { if (P.questions[idx]) setImage(idx, url); } });
  }
  $("#autoFlow").onclick = openAutoFlow;
  // Bepul rasm (ro'yxatsiz): rasmi yo'q savollar uchun navbat bilan
  let freeRun = null;
  $("#freeImg").onclick = async () => {
    const btn = $("#freeImg");
    if (freeRun) { freeRun.stop = true; return; }
    const jobs = P.questions.map((q, i) => ({ n: i, prompt: q.imagePrompt || q.q, ratio: P.settings.ratio === "9:16" ? "9:16" : "16:9", name: "bepul-" + (i + 1) })).filter(j => !P.questions[j.n].image && j.prompt);
    if (!jobs.length) return toast("Hamma savollarda rasm bor. Almashtirish uchun avval rasmni olib tashlang.");
    freeRun = { stop: false }; const run = freeRun, label = btn.innerHTML;
    toast(`${jobs.length} ta rasm navbat bilan yaratiladi (har biri ~45 s). Qayta bosilsa to'xtaydi.`);
    try {
      const r = await runFree({ projectId: P.id, jobs, isStopped: () => run.stop, onEach: (n, url) => setImage(n, url),
        onStatus: txt => { const b = $("#freeImg"); if (b) b.innerHTML = `<span class="spin"></span> ${txt} · To'xtatish`; } });
      toast(r.fail ? `${r.ok} ta rasm tayyor, ${r.fail} ta xato: ${r.lastErr}` : run.stop ? `To'xtatildi — ${r.ok} ta rasm tayyor` : `${r.ok} ta rasm tayyor`, !!r.fail);
    } finally { freeRun = null; const b = $("#freeImg"); if (b) b.innerHTML = label; }
  };
  renderFlowRunLine(body.querySelector(".qpage"), { project: flowProject(), onOpen: openAutoFlow });
  $("#uploadMenu").onclick = e => { e.stopPropagation(); $("#uploadPop").hidden = !$("#uploadPop").hidden; };
  const closeMenu = e => { if (!e.target.closest(".menu-wrap")) { const p = $("#uploadPop"); if (p) p.hidden = true; } };
  document.addEventListener("click", closeMenu);
  $("#folderImg").onclick = async () => {
    try {
      const files = await turon.media.folder(P.id); if (!files.length) return;
      // Fayl raqami savol raqamiga mos kelsa — o'sha savolga, aks holda ketma-ket
      const byNum = files.every(f => f.n >= 1 && f.n <= P.questions.length) && new Set(files.map(f => f.n)).size === files.length;
      let k = 0;
      files.forEach(f => { const i = byNum ? f.n - 1 : k++; if (i < P.questions.length) { P.questions[i].image = f.url; P.questions[i].mask = null; } });
      state.save(); renderList(); toast(`${Math.min(files.length, P.questions.length)} ta rasm qo'yildi`);
    } catch (er) { toast(errorText(er), true); }
  };

  bindFooter(body, state, () => questionsReady(P) ? null : P.questions.length ? "Barcha savollar va 3 ta variantni to'ldiring." : "Avval savollarni yarating.");
  setMode(mode);
  return () => { document.removeEventListener("paste", onPaste); document.removeEventListener("click", closeMenu); offFlow(); offUrl(); closePanel(); };
}

// «Cat B) Rabbit C) Goat» yoki «A) Cat B) Rabbit C) Goat» → ["Cat","Rabbit","Goat"]. Belgisiz bosh qism shu katakka
// tushadi. Noaniq holatda — null (hech narsa o'zgarmaydi).
export function splitOptions(text, k) {
  const re = /(?:^|\s)([ABCabc])\)\s*/g, marks = [];
  let m; while ((m = re.exec(text))) marks.push({ L: "abc".indexOf(m[1].toLowerCase()), at: m.index, end: re.lastIndex });
  // Kamida 2 ta belgi, tartib bilan (B) dan keyin C)) — «Plan B) is fine» kabi oddiy matn bo'linmaydi
  if (marks.length < 2 || marks.some((x, i) => i && x.L <= marks[i - 1].L)) return null;
  const out = [null, null, null], head = text.slice(0, marks[0].at).trim();
  if (head) { if (marks[0].L - 1 !== k) return null; out[k] = head; }   // belgisiz bosh qism faqat shu katakning o'ziga
  else if (marks[0].L !== 0 && marks[0].L !== k) return null;
  marks.forEach((mk, i) => { const v = text.slice(mk.end, i + 1 < marks.length ? marks[i + 1].at : text.length).trim(); if (v) out[mk.L] = v; });
  const n = out.filter(v => v != null).length;
  if (n < 2 || new Set(marks.map(x => x.L)).size !== marks.length) return null;
  return out;
}
