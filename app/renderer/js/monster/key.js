// key.js — Monster rasmi: fonni olib tashlash va qirqish.
// Natija: shaffof fondagi shakl, atrofida bo'sh joy yo'q — shakl tepasi = haqiqiy bo'yi (o'lchov chizig'iga to'g'ri keladi).
// Yashil fon (#00FF00) — xromakey; boshqa fon (oq, kulrang, gradient) — chetlardan "suv quyish" (flood fill) bilan olinadi.

const cache = new Map();

export function keyCached(url, im) {
  if (!cache.has(url)) {
    let out = null;
    try { out = keyImage(im); } catch { out = null; }
    cache.set(url, out);
  }
  return cache.get(url);
}

export function keyImage(im) {
  const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
  if (!iw || !ih) throw new Error("rasm bo'sh");
  const k = Math.min(1, 1100 / Math.max(iw, ih)), w = Math.max(1, Math.round(iw * k)), h = Math.max(1, Math.round(ih * k));
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h), a = d.data, N = w * h;

  // Fon rangi: chetdagi piksellarning medianasi
  const br = [], bg = [], bb = [];
  const step = Math.max(1, Math.floor((w + h) / 400));
  for (let xx = 0; xx < w; xx += step) for (const y of [0, h - 1]) { const i = (y * w + xx) * 4; br.push(a[i]); bg.push(a[i + 1]); bb.push(a[i + 2]); }
  for (let y = 0; y < h; y += step) for (const xx of [0, w - 1]) { const i = (y * w + xx) * 4; br.push(a[i]); bg.push(a[i + 1]); bb.push(a[i + 2]); }
  const med = v => v.sort((p, q) => p - q)[v.length >> 1];
  const kr = med(br), kg = med(bg), kb = med(bb);
  const green = kg > kr + 40 && kg > kb + 40;

  // Agar fon allaqachon shaffof bo'lsa (PNG) — tegmaymiz
  let transp = 0; for (let i = 3; i < a.length; i += 4 * 97) if (a[i] < 20) transp++;
  const already = transp > (N / 97) * 0.2;

  if (green && !already) {
    for (let i = 0; i < a.length; i += 4) {
      const r = a[i], g = a[i + 1], b = a[i + 2], dd = g - Math.max(r, b);
      const al = dd > 70 ? 0 : dd > 25 ? Math.round(255 * (1 - (dd - 25) / 45)) : 255;
      if (al < 255 && g > Math.max(r, b)) a[i + 1] = Math.max(r, b);      // yashil hoshiyani olib tashlash
      a[i + 3] = Math.min(a[i + 3], al);
    }
  } else if (!already) {
    // Chetlardan boshlab fonni to'ldirish: fon rangiga yaqin yoki qo'shnisiga juda yaqin (gradient) bo'lsa — fon
    const bgMask = new Uint8Array(N), q = new Int32Array(N); let qh = 0, qt = 0;
    const dist = (i, r, g, b) => { const j = i * 4; return Math.abs(a[j] - r) + Math.abs(a[j + 1] - g) + Math.abs(a[j + 2] - b); };
    const near = i => dist(i, kr, kg, kb) < 120;
    const push = i => { if (!bgMask[i]) { bgMask[i] = 1; q[qt++] = i; } };
    for (let xx = 0; xx < w; xx++) { if (near(xx)) push(xx); const j = (h - 1) * w + xx; if (near(j)) push(j); }
    for (let y = 0; y < h; y++) { const l = y * w, r = y * w + w - 1; if (near(l)) push(l); if (near(r)) push(r); }
    while (qh < qt) {
      const i = q[qh++], xx = i % w, y = (i / w) | 0, j = i * 4, r = a[j], g = a[j + 1], b = a[j + 2];
      const nb = [xx > 0 ? i - 1 : -1, xx < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1];
      for (const n of nb) if (n >= 0 && !bgMask[n] && (dist(n, r, g, b) < 30 || dist(n, kr, kg, kb) < 60)) push(n);
    }
    // Yumshoq chet: fon bilan chegaradosh piksellar yarim shaffof
    for (let i = 0; i < N; i++) {
      if (bgMask[i]) { a[i * 4 + 3] = 0; continue; }
      const xx = i % w, y = (i / w) | 0;
      if ((xx > 0 && bgMask[i - 1]) || (xx < w - 1 && bgMask[i + 1]) || (y > 0 && bgMask[i - w]) || (y < h - 1 && bgMask[i + w])) a[i * 4 + 3] = Math.min(a[i * 4 + 3], 170);
    }
  }

  // Qirqish: shakl chegarasi. Siyrak shovqin (alohida piksellar) hisobga olinmaydi.
  const minRow = Math.max(2, Math.round(w * 0.004)), minCol = Math.max(2, Math.round(h * 0.004));
  const rows = new Int32Array(h), cols = new Int32Array(w);
  for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) if (a[(y * w + xx) * 4 + 3] > 40) { rows[y]++; cols[xx]++; }
  let y0 = 0, y1 = h - 1, x0 = 0, x1 = w - 1;
  while (y0 < h && rows[y0] < minRow) y0++;
  while (y1 > y0 && rows[y1] < minRow) y1--;
  while (x0 < w && cols[x0] < minCol) x0++;
  while (x1 > x0 && cols[x1] < minCol) x1--;
  if (y0 >= h || x0 >= w || y1 - y0 < 4 || x1 - x0 < 2) throw new Error("rasmda shakl topilmadi");
  x.putImageData(d, 0, 0);
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, s = Math.min(1, 720 / bh);
  const o = document.createElement("canvas"); o.width = Math.max(1, Math.round(bw * s)); o.height = Math.max(1, Math.round(bh * s));
  o.getContext("2d").drawImage(c, x0, y0, bw, bh, 0, 0, o.width, o.height);
  return o;
}
