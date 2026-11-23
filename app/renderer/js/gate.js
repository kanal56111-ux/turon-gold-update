// Ro'yxatdan o'tish va kalit — tasdiqlangan Turon Gold prototipidagi oyna (dizayn va tartib o'sha).
// Kalit tizimi: Qurilma ID ("TG" + 14 belgi) → Telegram bot (yopiq kanal a'zoligini tekshiradi) →
// "TURONGOLD1:<ID>" ning P-256 (ECDSA, SHA-256) imzosi → kalit "TGK-…". Dastur faqat OCHIQ kalit bilan tekshiradi;
// maxfiy imzo kaliti faqat botda turadi. BOT bo'sh bo'lsa — "Sinov rejimida davom etish" chiqadi.
const LICENSE = { pub: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE0sSV9n1k6BP4Mb977wYLaZ6ExyW3a2IVlfv7mNeNvTLmbk1kNE9uGxwxc9OT+nuDnuFZmPXJUM0Pm4UWjGwxdQ==", bot: "Turongold_bot", prefix: "TGK-", message: "TURONGOLD1:" };
const KEY = "turon-gold-gate";
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const store = patch => { const v = Object.assign(load(), patch); try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} return v; };
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const base32 = b => { let s = "", buf = 0, bits = 0; for (const x of b) { buf = (buf << 8) | x; bits += 8; while (bits >= 5) { s += B32[(buf >> (bits - 5)) & 31]; bits -= 5; } buf &= 0xff; } return s; };
async function deviceId() {
  let id = load().device;
  if (!id) {
    const rnd = crypto.getRandomValues(new Uint8Array(32));
    const h = crypto.subtle ? new Uint8Array(await crypto.subtle.digest("SHA-256", rnd)) : rnd;
    id = "TG" + base32(h).slice(0, 14);
    store({ device: id });
  }
  return id;
}
const shown = id => id.match(/.{1,4}/g).join("-");
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export async function verify(key, id) {
  if (!LICENSE.pub) return false;
  try {
    let raw = String(key).trim().replace(/\s+/g, "").replace(new RegExp("^" + LICENSE.prefix.replace("-", "-?"), "i"), "").replace(/-/g, "+").replace(/_/g, "/");
    while (raw.length % 4) raw += "=";
    const sig = b64(raw); if (sig.length !== 64) return false;
    const pub = await crypto.subtle.importKey("spki", b64(LICENSE.pub), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    return await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, pub, sig, new TextEncoder().encode(LICENSE.message + id));
  } catch { return false; }
}
const el = (tag, props = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) n.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === "class") n.className = v;
    else if (k in n && k !== "list") n[k] = v; else n.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) n.append(c.nodeType ? c : document.createTextNode(String(c)));
  return n;
};
const svg = html => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstChild; };
const steps = n => el("div", { class: "gate-steps", "aria-hidden": "true" }, [0, 1, 2].map(i => el("i", { class: i < n ? "on" : "" })));
const field = (label, input) => el("label", { class: "field" }, el("span", { class: "lbl" }, label), input);
const openUrl = url => { try { (window.turon?.shell?.open || (u => window.open(u, "_blank")))(url); } catch { window.open(url, "_blank"); } };

export function startGate() {
  const gate = el("div", { class: "gate", id: "gate", hidden: true }), box = el("div", { class: "gate-box", id: "gate-box", role: "region", "aria-live": "polite" });
  gate.append(box); document.body.append(gate);
  const logo = "app://turon/assets/brand/logo.png";
  const back = to => { const b = el("button", { type: "button", class: "btn gate-back", "aria-label": "Orqaga", onClick: () => show(to) }); b.append(svg('<svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>')); return b; };
  let id = "", licensed = false;
  function show(page) {
    box.replaceChildren(...{ register, key, enter, done }[page]().filter(x => x != null && x !== false));
    gate.scrollTop = 0;
    const first = box.querySelector("h2"); if (first) { first.tabIndex = -1; first.focus({ preventScroll: true }); }
  }
  function register() {
    const r = load();
    const name = el("input", { type: "text", class: "input", placeholder: "Ism", value: r.name || "", autocomplete: "name" });
    const phone = el("input", { type: "tel", class: "input", placeholder: "+998 __ ___ __ __", value: r.phone || "", autocomplete: "tel" });
    const tg = el("input", { type: "text", class: "input", placeholder: "@username", value: r.telegram || "" });
    const agree = el("input", { type: "checkbox", checked: true });
    const err = el("div", { class: "gate-err", role: "alert", hidden: true });
    const keep = () => store({ name: name.value.trim(), phone: phone.value.trim(), telegram: tg.value.trim() });
    const fail = (t, x) => { err.textContent = t; err.hidden = false; if (x) x.focus(); };
    return [
      steps(1),
      el("div", { class: "gate-hero" }, el("div", { class: "gate-logo" }, el("img", { src: logo, alt: "Turon Gold" })),
        el("h2", {}, "Roʻyxatdan oʻtish"), el("p", {}, "Roʻyxatdan oʻting — keyin shu qurilma uchun kalit olasiz.")),
      field("Ismingiz", name), field("Telefon raqam", phone), field("Telegram username", tg),
      el("label", { class: "gate-check" }, agree, "Foydalanish shartlariga roziman"),
      err,
      el("button", { type: "button", class: "btn gold", onClick: () => {
        if (!name.value.trim()) return fail("Ismingizni yozing.", name);
        if (phone.value.replace(/\D/g, "").length < 9) return fail("Telefon raqamni toʻliq yozing.", phone);
        if (!agree.checked) return fail("Davom etish uchun shartlarga rozilik bering.");
        keep(); store({ registered: true }); show(licensed ? "done" : "key");
      } }, "Davom etish"),
      el("p", { class: "gate-small" }, "Kalitingiz bormi? ",
        el("button", { type: "button", class: "gate-link", onClick: () => { if (name.value.trim()) { keep(); store({ registered: true }); } show("enter"); } }, "Kalitni kiritish"))
    ];
  }
  function key() {
    const copy = el("button", { type: "button", class: "btn", onClick: async () => {
      try { await navigator.clipboard.writeText(id); copy.textContent = "Nusxalandi"; } catch { copy.textContent = shown(id); }
    } }, "Nusxalash");
    const ready = LICENSE.pub && LICENSE.bot;
    return [
      steps(2), back("register"),
      el("h2", {}, "Kalit olish"),
      el("p", {}, "Kalit faqat shu qurilmada ishlaydi va yangilanishdan keyin ham saqlanadi."),
      el("div", { class: "gate-id" }, el("small", {}, "Qurilma ID"), el("strong", {}, shown(id)), copy),
      el("ol", {}, ["«Botdan kalit olish»ni bosing — ID botga oʻzi boradi.", "Kanalga aʼzo boʻling — bot kalitni darhol yuboradi.", "Kalitni nusxalab, keyingi oynaga qoʻying."]
        .map((t, i) => el("li", {}, el("b", {}, String(i + 1)), el("span", {}, t)))),
      ready ? el("button", { type: "button", class: "btn gold", onClick: () => { openUrl("https://t.me/" + LICENSE.bot + "?start=" + id); setTimeout(() => show("enter"), 600); } }, "Botdan kalit olish")
            : el("div", { class: "gate-note" }, "Kalit tizimi (Telegram bot) hali ulanmagan. Hozircha dasturni sinov rejimida ochishingiz mumkin."),
      ready ? null : el("button", { type: "button", class: "btn gold", onClick: () => { store({ trial: true }); show("done"); } }, "Sinov rejimida davom etish"),
      el("button", { type: "button", class: "btn", onClick: () => show("enter") }, "Kalitim bor"),
      ready ? el("p", { class: "gate-small" }, "Bot javob bermasa, ID’ni nusxalab adminga yuboring.") : null
    ];
  }
  function enter() {
    const input = el("input", { type: "text", placeholder: LICENSE.prefix + "…", autocomplete: "off", spellcheck: false, "aria-label": "Kalit" });
    const row = el("div", { class: "gate-key" }, input,
      el("button", { type: "button", class: "btn", onClick: async () => { try { input.value = (await navigator.clipboard.readText()).trim(); sync(); } catch { input.focus(); } } }, "Qoʻyish"));
    const err = el("div", { class: "gate-err", role: "alert", hidden: true });
    const go = el("button", { type: "button", class: "btn gold", disabled: true }, "Faollashtirish");
    const sync = () => { go.disabled = !input.value.trim(); err.hidden = true; row.classList.remove("bad"); };
    input.addEventListener("input", sync);
    go.addEventListener("click", async () => {
      go.disabled = true;
      if (await verify(input.value, id)) { store({ licence: input.value.trim().replace(/\s+/g, "") }); licensed = true; show("done"); }
      else { err.textContent = "Bu kalit shu qurilmaga mos emas. Botdan shu qurilma uchun kalit oling."; err.hidden = false; row.classList.add("bad"); go.disabled = false; }
    });
    return [
      steps(3), back("key"),
      el("h2", {}, "Kalitni kiriting"),
      el("p", {}, "Botdan kelgan kalitni shu yerga qoʻying."),
      field("Kalit", row), err,
      el("div", { class: "gate-line" }, el("span", {}, "Qurilma ID"), el("span", {}, shown(id))),
      go,
      el("p", { class: "gate-small" }, "Kalit yoʻqmi? ", el("button", { type: "button", class: "gate-link", onClick: () => show("key") }, "Botdan olish"))
    ];
  }
  function done() {
    const full = licensed && !!LICENSE.pub;
    const tick = el("div", { class: "gate-tick" }); tick.append(svg('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'));
    return [
      tick,
      el("div", { class: "gate-hero" }, el("h2", {}, full ? "Faollashtirildi!" : "Tayyor!"),
        el("p", {}, full ? "Turon Gold shu qurilmada toʻliq ochildi." : "Turon Gold sinov rejimida ochildi. Kalit tizimi ulangach, kalit soʻraladi.")),
      el("span", { class: "gate-pill" }, (full ? "Litsenziya · " : "Sinov · ") + shown(id)),
      el("button", { type: "button", class: "btn gold", onClick: open }, "Boshlash")
    ];
  }
  function open() { gate.hidden = true; document.body.classList.remove("gated"); }
  document.body.classList.add("gated");
  (async () => {
    id = await deviceId();
    const r = load();
    licensed = !!(r.licence && await verify(r.licence, id));
    if (r.registered && (licensed || (r.trial && !LICENSE.bot))) { open(); return; }
    gate.hidden = false;
    show(!r.registered ? "register" : "key");
  })();
  window.turonGate = { reset() { try { localStorage.removeItem(KEY); } catch {} location.reload(); } };
}
startGate();
