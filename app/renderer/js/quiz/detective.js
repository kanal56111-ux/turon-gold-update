// Detektiv quiz: eski Turon Gold'ning detektiv tuzilmasi asosida (sodda qilingan).
// Har bir topishmoq — bitta rasm, 3 ta gumonlanuvchi (A, B, C); faqat aybdorda kichik, yarim yashirin iz bor.
// Rasm ustiga dastur o'zi qizil savol banneri va A/B/C belgilarini qo'yadi; javobdan keyin izoh chiqadi.
import { langName } from "../data.js";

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
