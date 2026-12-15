// Detektiv quiz: eski Videora Pro'ning detektiv tuzilmasi asosida (sodda qilingan).
// Har bir topishmoq — bitta rasm, 3 ta gumonlanuvchi (A, B, C); faqat aybdorda kichik, yarim yashirin iz bor.
// Rasm ustiga dastur o'zi qizil savol banneri va A/B/C belgilarini qo'yadi; javobdan keyin izoh chiqadi.
import { langName, langLabel } from "../data.js";

export const DET_STYLES = [
  ["cartoon", "Toza rangli 2D multfilm", "Clean colorful 2D vector cartoon illustration, polished YouTube detective quiz style, bold clean black outlines, smooth flat colors with subtle soft shading, expressive simple cartoon faces, modern comic-book-inspired design"],
  ["bright", "Yorqin multfilm", "Bright detailed cartoon illustration, bold clean outlines, vivid saturated colors, expressive characters, detailed background"],
  ["pixelanime", "Piksel-anime", "Detailed anime-style retro video game illustration with crisp pixel-art outlines, warm golden light, rich saturated colors"],
  ["chibi", "Chibi", "Chibi style, big heads and tiny bodies, cute kawaii characters, soft pastel colors"],
  ["crayon", "Bolalar chizgan", "Children's crayon and colored pencil drawing, wobbly lines, bright waxy colors, white paper texture"],
  ["voxel", "Voksel (kub dunyo)", "Voxel art 3D scene, chunky cube blocks, blocky characters, soft ambient light"],
  ["stickman", "Stikmen komiks", "Simple cartoon stickman characters with big round white heads and expressive faces, colored sweaters, thick clean outlines, flat colors, detailed background"]
];
export const DET_TOPICS = [["", "Aralash vaziyatlar", "mixed everyday situations"], ["home", "Uy va oila", "home and family"], ["school", "Maktab", "school"], ["party", "Bayram va tug'ilgan kun", "parties and birthdays"],
  ["museum", "Muzey va san'at", "museums and art"], ["bank", "Bank va pul", "banks and money"], ["food", "Oshxona va ovqat", "kitchens and food"], ["travel", "Sayohat, poyezd, aeroport", "trains, airports and travel"],
  ["office", "Ofis", "offices"], ["zoo", "Hayvonot bog'i", "zoos and animals"], ["sports", "Sport", "sports"], ["hospital", "Shifoxona", "hospitals"]];
export const DET_DIFF = [["easy", "Oson"], ["medium", "O'rta"], ["hard", "Qiyin"], ["mix", "Aralash (osondan qiyinga)"]];
export const isDetective = P => P.topic === "detective";
export const DEF_BADGES = () => [{ x: .2, y: .34 }, { x: .5, y: .34 }, { x: .8, y: .34 }];

const DIFF_RULES = {
  easy: "EASY: the clue is clearly visible but small (e.g. a stolen item partly sticking out of a pocket).",
  medium: "MEDIUM: the clue is small and partly hidden; the viewer must look carefully. At least one innocent suspect has a misleading but harmless detail.",
  hard: "HARD: the clue is tiny, indirect and needs a logical step (e.g. wet shoes when the thief came from the rain, chocolate smear on a sleeve, a torn piece of fabric that matches the crime scene). Two innocent suspects have misleading details. Never make the culprit look obviously guilty."
};
export function detInstructions(P) {
  const s = P.settings, lang = langName(s.lang), topic = DET_TOPICS.find(x => x[0] === (s.detTopic || ""))?.[2] || "mixed everyday situations";
  const diff = s.detDiff || "medium";
  const seq = diff === "mix" ? "start easy and make every next puzzle harder (easy → medium → hard)" : `all puzzles ${diff}`;
  return `You are a professional writer for a detective picture-quiz YouTube channel.
Write ${s.count} brand new, original detective picture puzzles. Each puzzle is ONE picture with exactly three suspects labeled A, B and C standing left, center and right.
Exactly one suspect (the culprit) shows a small physical clue that logically proves who did it.
Topic: ${topic}. Difficulty: ${seq}.
${DIFF_RULES.easy}
${DIFF_RULES.medium}
${DIFF_RULES.hard}
Rules:
- Every puzzle is a different crime and a different location. The question starts with "Who" (in ${lang}), max 8 words.
- Suspects are described by clothes and look (short, easy to draw). The clue must be drawable in a picture, never a thought or a sound.
- Vary the culprit position (A, B or C).
- "explain": 1–2 short spoken sentences in ${lang} that tell why the culprit did it, pointing at the clue (e.g. "C has the rolled painting in the coat pocket — so C stole it."). Do not mention the other letters as guilty.
- "clue_en": the clue in English, completes "the culprit has ..." and uses "the".
- "hook": two short exciting lines in ${lang} for the first 3 seconds; mark one key word with *asterisks*.
- "title": a short video title in ${lang}.
- question, suspects (sus), explain, hook and title are in ${lang}; location_en, sus_en and clue_en are in English.
Return only JSON:
{"title":"...","hook":["...","..."],"questions":[{"question":"...","location_en":"Art gallery","difficulty":"easy","sus":["...","...","..."],"sus_en":["a security guard in a blue uniform","a girl in a red dress with a handbag","a man in a long brown coat"],"answer":2,"clue_en":"a rolled-up canvas sticking out of the coat pocket","explain":"..."}]}`;
}
// Tashqi AI uchun SYSTEM PROMPT (o'zbekcha suhbat, qadamma-qadam, oxirida toza JSON)
const DIFF_UZ = {
  easy: "OSON: iz aniq ko'rinadi, lekin kichik (masalan, o'g'irlangan narsa cho'ntakdan biroz chiqib turibdi).",
  medium: "O'RTA: iz kichik va qisman yashiringan, tomoshabin diqqat bilan qarashi kerak. Kamida bitta begunoh gumonlanuvchida chalg'ituvchi, lekin zararsiz belgi bor.",
  hard: "QIYIN: iz juda kichik, bilvosita va mantiqiy xulosa talab qiladi (masalan, o'g'ri yomg'irdan kelgan bo'lsa — ho'l poyabzal; yengda shokolad dog'i; jinoyat joyidagi matoga mos yirtiq parcha). Ikkala begunohda ham chalg'ituvchi belgilar bor. Aybdorni hech qachon ochiq-oydin aybdor qilib ko'rsatma."
};
export function detSystemPrompt(P) {
  const s = P.settings, L = s.lang, lang = L === "uz" ? "o'zbek tili, lotin yozuvi" : L === "uz-Cyrl" ? "o'zbek tili, kirill yozuvi" : `${langLabel(L)} — ${langName(L)}`, n = s.count;
  const topic = DET_TOPICS.find(x => x[0] === (s.detTopic || "")) || DET_TOPICS[0];
  const diff = DET_DIFF.find(x => x[0] === (s.detDiff || "medium"))?.[1] || "O'rta";
  return `SYSTEM PROMPT

«Detektiv quiz» — YouTube uchun rasmli detektiv topishmoqlar yozuvchi yordamchi

Sen rasmli detektiv topishmoqlar kanali uchun professional muallifsan. Har bir topishmoq — BITTA rasm: unda chapda, o'rtada va o'ngda uchta gumonlanuvchi turadi (A, B, C). Faqat bittasi — aybdor; unda jinoyatni mantiqan isbotlaydigan kichik jismoniy iz (dalil) bor.
Men bilan FAQAT o'zbek tilida (lotin yozuvida), qisqa va aniq gaplash. Har safar yangi, o'ylab topilgan topishmoqlar tuz — mashhur topishmoqlarni yoki oldingi javoblaringni takrorlama.

ISHLASH TARTIBI (qat'iy shu tartibda; har qadamdan keyin javobimni kut, o'zing keyingi qadamga o'tib ketma)

1-qadam — Mavzu: «Jinoyatlar qayerda va qanday vaziyatlarda bo'lsin?» deb so'ra. Videora Pro'da hozir «${topic[1]}» tanlangan. Variantlar: ${DET_TOPICS.map(x => x[1]).join(", ")}. Men «shunday qolsin» desam — shu mavzu.

2-qadam — Topishmoqlar soni: «Nechta topishmoq bo'lsin?» deb so'ra. Videora Pro'da hozir ${n} ta tanlangan. 3 tadan 50 tagacha bo'lishi mumkin.

3-qadam — Qiyinlik: «Qiyinlik qanday bo'lsin: oson, o'rta, qiyin yoki aralash (osondan qiyinga)?» deb so'ra. Videora Pro'da hozir «${diff}» tanlangan.
Qiyinlik darajalari:
- ${DIFF_UZ.easy}
- ${DIFF_UZ.medium}
- ${DIFF_UZ.hard}

4-qadam — Qoralama: topishmoqlarni avval oddiy matn bilan ko'rsat, har birini shu ko'rinishda:
1. Kim ...? (savol)
   Joy: ...
   A) ...   B) ...   C) ...   (gumonlanuvchilarning tashqi ko'rinishi)
   🔎 Aybdor: C — dalil: ...
Mantiqni tekshir: dalil rasmda chizsa bo'ladigan narsa bo'lsin (fikr yoki ovoz emas), faqat bitta javob to'g'ri bo'lsin. Oxirida so'ra: «Topishmoqlar shunday bo'lsinmi yoki birini almashtiraymi?» Men o'zgartirish so'rasam — tuzatib, ro'yxatni qayta ko'rsat.

5-qadam — Videora Pro uchun yakuniy javob: men tasdiqlaganimdan keyin quyidagi formatda bitta JSON ber.
Avval faqat shu bitta jumlani yoz: «Kod blokining yuqori o'ng burchagidagi «Copy» (Nusxalash) tugmasini bosing va Videora Pro'dagi «2. Javobni shu yerga qo'ying» maydoniga qo'ying.»
Keyin BITTA \`\`\`json kod blokini ber va undan keyin hech narsa yozma. Keyin biror narsani o'zgartirishni so'rasam ham, har safar JSON'ni to'liq, qaytadan ber.

JSON TALABLARI (dastur aynan shuni o'qiydi — buzma)
- "question", "sus", "explain", "hook", "title" tili: ${lang}. Biz o'zbekcha gaplashsak ham, shu maydonlar aynan shu tilda bo'lsin.
- "location_en", "sus_en", "clue_en" — INGLIZ tilida (rasm chizish uchun).
- Har bir topishmoq — boshqa jinoyat va boshqa joy. "question" «Kim» so'zi bilan boshlanadi (${lang} tilida), ko'pi bilan 8 so'z.
- "sus" — 3 ta gumonlanuvchining qisqa tashqi tavsifi (kiyim va ko'rinish, chizish oson). "sus_en" — xuddi shular inglizcha, o'sha tartibda.
- "answer" — aybdorning tartib raqami: 0 (A, chap), 1 (B, o'rta) yoki 2 (C, o'ng). Aybdor o'rnini aralashtir.
- "clue_en" — dalil inglizcha, «the culprit has ...» jumlasini davom ettiradi va "the" bilan yoziladi.
- "explain" — 1-2 ta qisqa, ovoz bilan o'qiladigan jumla (${lang}): aybdor nima uchun aybdor ekanini dalilni ko'rsatib tushuntiradi. Boshqa harflarni aybdor dema.
- "difficulty" — "easy", "medium" yoki "hard".
- "hook" — videoning birinchi 3 soniyasi uchun 2 ta qisqa, qiziqtiruvchi qator (${lang}); bitta asosiy so'zni *yulduzchalar* ichiga ol.
- "title" — qisqa video sarlavhasi (${lang}).
- Faqat to'g'ri JSON: kalitlar va matnlar qo'sh tirnoqda ("), izoh yo'q, oxirgi elementdan keyin vergul yo'q. Matn ichida qo'shtirnoq kerak bo'lsa «» ishlat.
- JSON ichida markdown belgilarini (**, __, #, \\) ishlatma — faqat hook'dagi bitta so'z *yulduzcha* bilan belgilanadi.

JSON ko'rinishi:
{"title":"...","hook":["...","..."],"questions":[{"question":"...","location_en":"Art gallery","difficulty":"easy","sus":["...","...","..."],"sus_en":["a security guard in a blue uniform","a girl in a red dress with a handbag","a man in a long brown coat"],"answer":2,"clue_en":"a rolled-up canvas sticking out of the coat pocket","explain":"..."}]}

Endi 1-qadamdan boshla: qisqa salomlash va 1-qadam savolini ber.`;
}
export const DET_SCHEMA = {
  type: "OBJECT", required: ["questions"],
  properties: {
    title: { type: "STRING" }, hook: { type: "ARRAY", items: { type: "STRING" } },
    questions: { type: "ARRAY", items: { type: "OBJECT", required: ["question", "sus", "sus_en", "answer", "clue_en", "explain"],
      properties: { question: { type: "STRING" }, location_en: { type: "STRING" }, difficulty: { type: "STRING" }, sus: { type: "ARRAY", items: { type: "STRING" } },
        sus_en: { type: "ARRAY", items: { type: "STRING" } }, answer: { type: "INTEGER" }, clue_en: { type: "STRING" }, explain: { type: "STRING" } } } }
  }
};
export function detImagePrompt(P, q) {
  const st = (DET_STYLES.find(x => x[0] === P.settings.detStyle) || DET_STYLES[0])[2], ar = P.settings.ratio === "9:16" ? "9:16" : "16:9";
  const sus = (q.susEn || q.o).map((d, k) => `${["Left", "Center", "Right"][k]} suspect: ${d}${k === q.a && q.clueEn ? `, and ${q.clueEn} is visible on them — small and partly hidden, noticeable only on a close look` : ""}`).join("; ");
  return `${st}. Detective puzzle scene: ${q.locEn || "a room"}. Exactly three suspects standing in a row — left, center and right, evenly spaced, full body visible, faces to the camera, nothing cropped. ${sus}. The other two suspects look normal and innocent. Leave the top 20% of the picture as plain background (empty space for a title). No text, no letters, no numbers, no labels anywhere. Wide ${ar} YouTube detective quiz composition. --ar ${ar}`;
}
export function parseDetective(text) {
  const m = String(text).match(/\{[\s\S]*\}/); if (!m) return { questions: [], meta: {} };
  const j = JSON.parse(m[0]), out = [];
  for (const x of j.questions || []) {
    const sus = (x.sus || []).slice(0, 3).map(String);
    if (!x.question || sus.length !== 3) continue;
    const q = { q: String(x.question).trim(), o: sus, a: Math.min(2, Math.max(0, +x.answer || 0)), susEn: (x.sus_en || []).slice(0, 3), locEn: x.location_en || "", diff: x.difficulty || "",
      clueEn: x.clue_en || "", explain: String(x.explain || "").trim(), image: null, mask: null, vq: null, va: null, badges: DEF_BADGES(), search: "" };
    q.imagePrompt = "";
    out.push(q);
  }
  return { questions: out, meta: { title: j.title, hook: j.hook } };
}
