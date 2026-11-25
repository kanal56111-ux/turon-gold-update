// Eski Turon Gold Quiz dvigateli bilan ko'prik.
// Dvigatel (assets/quiz/engine.html) yashirin iframe'da yuklanadi; uning chizish funksiyalari, galereyalari,
// ovoz effektlari va musiqa generatori shu yerdan chaqiriladi. Shu tufayli eski dasturdagi barcha materiallar
// (270 fon, 331 taymer, 278 soat, 125 personaj, 130 stiker, 41 o'tish, 60 intro, 30 outro, 101 huk, 117 musiqa,
// 600+ ovoz effekti, 152 shrift) asl sifatda ishlaydi.
let ow = null, ready = null;

export function loadKit() {
  if (ready) return ready;
  ready = new Promise((ok, bad) => {
    const f = document.createElement("iframe");
    f.setAttribute("aria-hidden", "true"); f.tabIndex = -1;
    f.style.cssText = "position:fixed;left:-6000px;top:0;width:1280px;height:800px;border:0;visibility:hidden;pointer-events:none";
    f.src = "app://turon/assets/quiz/engine.html";
    const timer = setTimeout(() => bad(new Error("Quiz dvigateli yuklanmadi")), 30000);
    f.onload = async () => {
      const w = f.contentWindow;
      for (let i = 0; i < 100 && !(w.GAL && w.GAL.timer && w.drawTimer); i++) await new Promise(r => setTimeout(r, 100));
      clearTimeout(timer);
      if (!w.drawTimer) { bad(new Error("Quiz dvigateli ishga tushmadi")); return; }
      try { w.musStopPreview?.(); } catch {}
      ow = w; ok(w);
    };
    document.body.appendChild(f);
  });
  return ready;
}
export const K = () => ow;

// Dvigatel hujjatiga tegishli canvas (shriftlar shu hujjatda yuklanadi)
export function canvas(w, h) { const c = ow.document.createElement("canvas"); c.width = w; c.height = h; return c; }
export function withCtx(c, fn) { return ow.withCtx(c, fn); }

const SKIP = new Set(["custom", "own", "auto"]);
export function gal(id) { return ow?.GAL?.[id]?.o || null; }
export function items(id) {
  const o = gal(id); if (!o) return [];
  return o.items.filter(i => !SKIP.has(i.id) && i.cat !== "mine" && i.cat !== "special");
}
export function cats(id) { return (gal(id)?.cats || []).filter(c => c[0] !== "mine" && c[0] !== "special"); }

// Galereya kartochkasi rasmini chizish (e — animatsiya vaqti, bo'lmasa sokin rasm)
const thumbCache = new Map();
export function thumb(galId, itemId, target, e) {
  const o = gal(galId); if (!o || (!o.draw && !o.anim)) return;
  const w = o.w || 240, h = o.h || 150;
  const key = galId + "|" + w + "x" + h;
  let c = thumbCache.get(key);
  if (!c) { c = canvas(w, h); thumbCache.set(key, c); }
  try {
    ow.withCtx(c, () => {
      ow.ctx.clearRect(0, 0, w, h);
      if (e != null && o.anim) o.anim(itemId, e); else o.draw(itemId);
    });
  } catch (er) { const g = c.getContext("2d"); g.fillStyle = "#2a233d"; g.fillRect(0, 0, w, h); }
  if (target.width !== w) { target.width = w; target.height = h; }
  const g = target.getContext("2d"); g.clearRect(0, 0, w, h); g.drawImage(c, 0, 0);
}

// Intro dizayni kartochkasi
export function introThumb(id, target, P, imgs, e = 1.6) {
  const c = canvas(target.width || 320, target.height || 180);
  drawIntro(c, id, P, imgs, e, 4.5);
  target.getContext("2d").drawImage(c, 0, 0, target.width, target.height);
}

/* ---------------- ovoz ---------------- */
export async function sfxBuffer(kind, name) {
  if (!name || name === "none") return null;
  if (/^tt-/.test(name)) return null; // TikTok taymerlari fayl sifatida alohida o'ynaladi
  try { await ow.sfxRender(kind, name, undefined); } catch { return null; }
  const r = ow.SFXC[ow.sfxKey(kind, name, undefined)];
  return r && r.buf ? { buf: r.buf, lead: r.lead || 0 } : null;
}
export function sfxPreview(kind, id) { try { ow.ensureAudio(); ow.sfxPreview(kind, id); } catch (e) { console.warn(e); } }
export function musicBuffer(id) { if (!id || id === "none") return Promise.resolve(null); return Promise.resolve(ow.musGet(id)).catch(() => null); }
export function musicPreview(id) { try { ow.ensureAudio(); ow.musPreview(id); } catch (e) { console.warn(e); } }
export function musicStop() { try { ow.musStopPreview(); } catch {} }
export function sfxLabel(kind, id) { const it = (gal("sfx-" + kind)?.items || []).find(x => x.id === id); return it ? it.label : id; }
export const SFX_PLACES = () => ow.SFXORDER.map(k => [k, ow.SFXLABEL[k]]);

/* ---------------- rasmli taymer/soatlarni oldindan yuklash ---------------- */
export function kitWait(ids) {
  const ps = [];
  ids.filter(x => /^k:/.test(String(x || ""))).forEach(id => {
    const it = ow.kitItem(id); if (!it) return;
    if (/^bar_/.test(it.n)) ps.push(ow.kitImg(it.n + "_e").p, ow.kitImg(it.n + "_f").p); else ps.push(ow.kitImg(it.n).p);
  });
  return Promise.all(ps);
}
export function ttBuffer(id) { try { return Promise.resolve(ow.ttLoad(id)).catch(() => null); } catch { return Promise.resolve(null); } }
// Taymerning yarim enini o'lchash (s=100 da) — o'lchamni moslash uchun
const hwCache = new Map();
export function timerRatio(id) {
  if (hwCache.has(id)) return hwCache.get(id);
  const c = canvas(64, 64); let hw = 280;
  try { ow.withCtx(c, () => { hw = ow.drawTimer(id, 32, 32, 100, .5, 3, 5, 0) || 280; }); } catch {}
  const r = Math.max(.5, hw / 100); hwCache.set(id, r); return r;
}

/* ---------------- intro matnlari (hamma yo'nalish va tillar uchun) ---------------- */
const INTRO_TX = {
  uz: { tag: "Bilimingizni sinab ko'ring!", sub: "{N} TA SAVOL • HAR BIRIGA {T} SONIYA", head: "*QUIZ*", next: "KEYINGI *VIDEO*", subs: "OBUNA BO'LING" },
  "uz-Cyrl": { tag: "Билимингизни синаб кўринг!", sub: "{N} ТА САВОЛ • ҲАР БИРИГА {T} СОНИЯ", head: "*КВИЗ*", next: "КЕЙИНГИ *ВИДЕО*", subs: "ОБУНА БЎЛИНГ" },
  kaa: { tag: "Bilimińizdi sınap kóriń!", sub: "{N} SORAW • HÁR BIRINE {T} SEKUND", head: "*QUIZ*", next: "KELESI *VIDEO*", subs: "JAZILIŃ" },
  ru: { tag: "Проверь свои знания!", sub: "{N} ВОПРОСОВ • {T} СЕКУНД НА КАЖДЫЙ", head: "*КВИЗ*", next: "СЛЕДУЮЩЕЕ *ВИДЕО*", subs: "ПОДПИШИСЬ" },
  en: { tag: "Test your knowledge!", sub: "{N} QUESTIONS • {T} SECONDS EACH", head: "*QUIZ*", next: "WATCH *NEXT*", subs: "SUBSCRIBE" },
  kk: { tag: "Біліміңізді сынап көріңіз!", sub: "{N} СҰРАҚ • ӘРҚАЙСЫСЫНА {T} СЕКУНД", head: "*КВИЗ*", next: "КЕЛЕСІ *ВИДЕО*", subs: "ЖАЗЫЛЫҢЫЗ" },
  ky: { tag: "Билимиңизди сынап көрүңүз!", sub: "{N} СУРОО • АР БИРИНЕ {T} СЕКУНД", head: "*КВИЗ*", next: "КИЙИНКИ *ВИДЕО*", subs: "ЖАЗЫЛЫҢЫЗ" },
  tg: { tag: "Донишатонро санҷед!", sub: "{N} САВОЛ • БАРОИ ҲАР ЯК {T} СОНИЯ", head: "*КВИЗ*", next: "ВИДЕОИ *НАВБАТӢ*", subs: "ОБУНА ШАВЕД" },
  tk: { tag: "Bilimiňizi synap görüň!", sub: "{N} SORAG • HER BIRINE {T} SEKUNT", head: "*QUIZ*", next: "INDIKI *WIDEO*", subs: "ÝAZYLYŇ" },
  de: { tag: "Teste dein Wissen!", sub: "{N} FRAGEN • JE {T} SEKUNDEN", head: "*QUIZ*", next: "NÄCHSTES *VIDEO*", subs: "ABONNIEREN" },
  fr: { tag: "Teste tes connaissances !", sub: "{N} QUESTIONS • {T} SECONDES CHACUNE", head: "*QUIZ*", next: "VIDÉO *SUIVANTE*", subs: "ABONNE-TOI" },
  pt: { tag: "Teste seus conhecimentos!", sub: "{N} PERGUNTAS • {T} SEGUNDOS CADA", head: "*QUIZ*", next: "PRÓXIMO *VÍDEO*", subs: "INSCREVA-SE" },
  es: { tag: "¡Pon a prueba tus conocimientos!", sub: "{N} PREGUNTAS • {T} SEGUNDOS CADA UNA", head: "*QUIZ*", next: "MIRA EL *SIGUIENTE*", subs: "SUSCRÍBETE" },
  tr: { tag: "Bilgini test et!", sub: "{N} SORU • HER BİRİNE {T} SANİYE", head: "*QUIZ*", next: "SONRAKİ *VİDEO*", subs: "ABONE OL" },
  az: { tag: "Biliyinizi yoxlayın!", sub: "{N} SUAL • HƏR BİRİNƏ {T} SANİYƏ", head: "*QUIZ*", next: "NÖVBƏTİ *VİDEO*", subs: "ABUNƏ OLUN" }
};
function ensureIntroTexts(P) {
  // Kartochkalarga rasm qo'yish faqat "car" turida ishlaydi, shuning uchun uning matnlarini o'zimiznikiga almashtiramiz
  const lang = P.settings.lang, base = INTRO_TX[lang] || INTRO_TX.en, car = ow.GC_TXS.car;
  if (!ow.__tgCarEn) ow.__tgCarEn = { ...car.en };
  car[lang] = { ...ow.__tgCarEn, ...base, intro: P.introTitle || P.name || "QUIZ" };
  return lang;
}

/* ---------------- shrift ---------------- */
export function loadFont(name) { try { return Promise.resolve(ow.loadFont(name)); } catch { return Promise.resolve(); } }
export const FONT_STACK = name => `'${name}', 'Luckiest Guy', Impact, 'Segoe UI', sans-serif`;

/* ---------------- intro / huk / outro ---------------- */
// Intro: eski "IN86" dizaynlari. imgs — savol rasmlari (HTMLImageElement yoki null)
export function drawIntro(c, id, P, imgs, u, dur) {
  const d = ow.IN86_BY[id]; if (!d) return;
  const vert = P.settings.ratio === "9:16";
  ow.IN86_W = vert ? 1080 : 1920; ow.IN86_H = vert ? 1920 : 1080;
  const lang = ensureIntroTexts(P);
  const p = { sub: "car", set: { introT: P.introTitle || P.name, introS: (INTRO_TX[P.settings.lang] || INTRO_TX.en).tag, introC: "", lang, ar: P.settings.ratio, n: P.questions.length, timer: P.look.T, sec: P.look.T }, qs: P.questions };
  const A = { car: {} }, list = [];
  // Introdagi «?» belgisi logoni yopishi kerak: savolda belgilangan logo joyi (q.mask) beriladi.
  // Avval berilmasdi — belgi har rasmda bir xil nuqtaga (o'rtadan pastroq) tushib, mashinaning turli joyida turib qolardi.
  const stOf = (q, im) => q.mask && im ? { u: q.mask.cx, v: q.mask.cy, s: q.mask.size * Math.min(im.naturalWidth || im.width, im.naturalHeight || im.height) / Math.max(1, im.naturalWidth || im.width) } : undefined;
  P.questions.slice(0, 6).forEach((q, i) => { list.push({ id: "q" + i, st: stOf(q, imgs[i]) }); if (imgs[i]) A.car["q" + i] = imgs[i]; });
  const sg = { dur, type: "intro" }, TL = { list, n: P.questions.length, segs: [sg], total: dur };
  const g = c.getContext("2d");
  g.save();
  g.setTransform(c.width / ow.IN86_W, 0, 0, c.height / ow.IN86_H, 0, 0);
  try { ow.withCtx(c, () => { ow.ctx.setTransform(c.width / ow.IN86_W, 0, 0, c.height / ow.IN86_H, 0, 0); ow.in86Draw(ow.ctx, p, A, TL, sg, u, d); }); }
  catch (e) { console.warn("intro", e); }
  g.restore();
}
function setPuzzles(P, imgs) {
  ow.S.puzzles = P.questions.map((q, i) => ({ img: imgs[i] || null, thumb: "", q: q.q, ans: null, clue: null, note: "", mode: "ans" }));
}
function setHookText(lines) {
  const d = ow.document;
  ["hookText1", "hookText2"].forEach((id, i) => { const el = d.getElementById(id); if (el) el.value = lines[i] || ""; });
}
export function drawHook(c, id, P, imgs, l, abs, dur) {
  setPuzzles(P, imgs);
  const lines = String(P.hook || "").split(/\n|\|/).map(s => s.trim()).filter(Boolean);
  setHookText([lines[0] || "", lines[1] || ""]);
  ow.S.hook = id || "classic";
  ow.withCtx(c, () => { try { ow.segHook({ dur, type: "hook" }, l, abs); } catch (e) { console.warn("hook", e); } });
}
// Outro va stiker yozuvlari video tilida chiqishi uchun qo'shimcha tarjimalar
const KEYS = ["THANKS FOR *WATCHING!*", "HOW MANY DID YOU *SOLVE?*", "COMMENT YOUR *SCORE* BELOW!", "GENIUS", "DETECTIVE", "ROOKIE", "SUBSCRIBE", "SUBSCRIBED", "COMMENT", "COMMENT BELOW", "CORRECT!"];
const EXTRA_L10N = {
  ru: ["СПАСИБО ЗА *ПРОСМОТР!*", "СКОЛЬКО ВЫ *УГАДАЛИ?*", "НАПИШИТЕ *РЕЗУЛЬТАТ* В КОММЕНТАРИЯХ!", "ГЕНИЙ", "ЗНАТОК", "НОВИЧОК", "ПОДПИШИСЬ", "ВЫ ПОДПИСАНЫ", "КОММЕНТИРУЙ", "ПИШИТЕ В КОММЕНТАРИЯХ", "ВЕРНО!"],
  "uz-Cyrl": ["КЎРГАНИНГИЗ УЧУН *РАҲМАТ!*", "НЕЧТАСИНИ *ТОПДИНГИЗ?*", "НАТИЖАНГИЗНИ *ИЗОҲДА* ЁЗИНГ!", "ДАҲО", "ДЕТЕКТИВ", "ЯНГИ БОШЛОВЧИ", "ОБУНА БЎЛИНГ", "ОБУНА БЎЛИНДИ", "ИЗОҲ ҚОЛДИРИНГ", "ИЗОҲДА ЁЗИНГ", "ТЎҒРИ!"],
  kaa: ["KÓRGENIŃIZ USHÍN *RAXMET!*", "NESHEWIN *TAPTIŃÍZ?*", "NÁTIYJEŃIZDI *PIKIRDE* JAZÍŃ!", "DANÍSHPAN", "DETEKTIV", "JAŃA BASLAWSHÍ", "JAZÍLÍŃ", "JAZÍLDÍŃÍZ", "PIKIR QALDÍRÍŃ", "PIKIRDE JAZÍŃ", "DURÍS!"],
  kk: ["КӨРГЕНІҢІЗГЕ *РАХМЕТ!*", "НЕШЕУІН *ТАПТЫҢЫЗ?*", "НӘТИЖЕҢІЗДІ *ПІКІРГЕ* ЖАЗЫҢЫЗ!", "ДАНЫШПАН", "БІЛГІР", "ЖАҢАДАН БАСТАУШЫ", "ЖАЗЫЛЫҢЫЗ", "ЖАЗЫЛДЫҢЫЗ", "ПІКІР ҚАЛДЫРЫҢЫЗ", "ПІКІРГЕ ЖАЗЫҢЫЗ", "ДҰРЫС!"],
  ky: ["КӨРГӨНҮҢҮЗ ҮЧҮН *РАХМАТ!*", "КАНЧАСЫН *ТАПТЫҢЫЗ?*", "ЖЫЙЫНТЫГЫҢЫЗДЫ *КОММЕНТКЕ* ЖАЗЫҢЫЗ!", "ГЕНИЙ", "БИЛЕРМАН", "ЖАҢЫ БАШТООЧУ", "ЖАЗЫЛЫҢЫЗ", "ЖАЗЫЛДЫҢЫЗ", "КОММЕНТ КАЛТЫРЫҢЫЗ", "КОММЕНТКЕ ЖАЗЫҢЫЗ", "ТУУРА!"],
  tg: ["ТАШАККУР БАРОИ *ТАМОШО!*", "ЧАНДТОРО *ЁФТЕД?*", "НАТИҶАРО ДАР *ШАРҲ* НАВИСЕД!", "ДОҲӢ", "ДОНО", "НАВОМӮЗ", "ОБУНА ШАВЕД", "ОБУНА ШУДЕД", "ШАРҲ НАВИСЕД", "ДАР ШАРҲ НАВИСЕД", "ДУРУСТ!"],
  tk: ["TOMAŞA EDENIŇIZ ÜÇIN *SAG BOLUŇ!*", "NÄÇESINI *TAPDYŇYZ?*", "NETIJÄŇIZI *TESWIRDE* ÝAZYŇ!", "ZEHINLI", "BILERMEN", "TÄZE BAŞLAÝJY", "ÝAZYLYŇ", "ÝAZYLDYŇYZ", "TESWIR ÝAZYŇ", "TESWIRDE ÝAZYŇ", "DOGRY!"],
  de: ["DANKE FÜRS *ZUSCHAUEN!*", "WIE VIELE HAST DU *GELÖST?*", "SCHREIB DEIN *ERGEBNIS* IN DIE KOMMENTARE!", "GENIE", "DETEKTIV", "ANFÄNGER", "ABONNIEREN", "ABONNIERT", "KOMMENTIEREN", "SCHREIB ES UNTEN", "RICHTIG!"],
  fr: ["MERCI D'AVOIR *REGARDÉ !*", "COMBIEN AS-TU *TROUVÉ ?*", "ÉCRIS TON *SCORE* EN COMMENTAIRE !", "GÉNIE", "DÉTECTIVE", "DÉBUTANT", "ABONNE-TOI", "ABONNÉ", "COMMENTE", "ÉCRIS EN COMMENTAIRE", "CORRECT !"],
  pt: ["OBRIGADO POR *ASSISTIR!*", "QUANTAS VOCÊ *ACERTOU?*", "ESCREVA SUA *PONTUAÇÃO* NOS COMENTÁRIOS!", "GÊNIO", "DETETIVE", "INICIANTE", "INSCREVA-SE", "INSCRITO", "COMENTE", "COMENTE ABAIXO", "CORRETO!"],
  tr: ["İZLEDİĞİN İÇİN *TEŞEKKÜRLER!*", "KAÇINI *BİLDİN?*", "SKORUNU *YORUMA* YAZ!", "DAHİ", "DEDEKTİF", "ÇAYLAK", "ABONE OL", "ABONE OLUNDU", "YORUM YAP", "YORUMA YAZ", "DOĞRU!"],
  az: ["İZLƏDİYİNİZ ÜÇÜN *TƏŞƏKKÜRLƏR!*", "NEÇƏSİNİ *TAPDINIZ?*", "NƏTİCƏNİZİ *ŞƏRHƏ* YAZIN!", "DAHİ", "DETEKTİV", "YENİ BAŞLAYAN", "ABUNƏ OLUN", "ABUNƏ OLDUNUZ", "ŞƏRH YAZIN", "ŞƏRHƏ YAZIN", "DOĞRU!"]
};
export function setVideoLang(lang) {
  if (EXTRA_L10N[lang] && !ow.L10N[lang]) ow.L10N[lang] = Object.fromEntries(KEYS.map((k, i) => [k, EXTRA_L10N[lang][i]]));
  ow.LANG = ow.L10N[lang] ? lang : "en";
}
export function drawOutro(c, id, P, imgs, l, abs, bg) {
  setPuzzles(P, imgs);
  setVideoLang(P.settings.lang);
  ow.withCtx(c, () => { try { ow.endDraw({ bg, type: "outro" }, l, abs, id); } catch (e) { console.warn("outro", e); } });
}
