# Turon Gold 2

Bitta koddan to'rt versiya:

| Papka | Nima |
| --- | --- |
| `app/` | Kompyuter dasturi (Electron): Windows `.exe`, Mac `.dmg`. Interfeys `app/renderer/`. |
| `app/renderer/mobile/` | Telefon ko'prigi (`bridge.js`: `window.turon` Capacitor orqali) va telefon ko'rinishi (`mobile.css`). Kompyuterda ishlatilmaydi. |
| `mobile/` | Android va iPhone (Capacitor). `node build-www.cjs` interfeys + `assets/` dan `www/` yig'adi. |
| `assets/` | Logo, muqovalar, Stickman materiallari, Quiz/Monster dvigatellari, ovoz namunalari. |
| `.github/workflows/build.yml` | `v2` shoxchasiga push → 4 versiya yig'iladi; `assets/` va `UPDATE_TOKEN` bo'lsa — `turon-gold-update` relizlariga chiqadi. |

Versiya: `2.0.<commitlar soni>` (Android versionCode `2000 + N`). ffmpeg va Java (nutq moduli) yig'ishda yuklab olinadi;
`app/speech/FlowCraft.jar` repoda bo'lishi kerak.

Telefonda farqlar: Flow avtomatikasi yo'q (Chrome'ni boshqarib bo'lmaydi) — rasmlar API yoki galereyadan;
audio kesish Gemini orqali; MP4 telefonda yig'iladi (WebCodecs, ovoz AAC/Opus) va «Ulashish» orqali saqlanadi.
