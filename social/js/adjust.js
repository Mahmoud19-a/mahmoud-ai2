'use strict';
/* Photo editing tools for new posts: auto enhance, brightness, contrast, structure, warmth, saturation,
   highlights, shadows, fade, vignette and sharpen. Previewed live on a canvas, baked into the photo on share. */

Object.assign(window.ICONS, {
  'sun-medium': '<circle cx="12" cy="12" r="4"/><path d="M12 3v1"/><path d="M12 20v1"/><path d="M3 12h1"/><path d="M20 12h1"/><path d="m18.364 5.636-.707.707"/><path d="m6.343 17.657-.707.707"/><path d="m5.636 5.636.707.707"/><path d="m17.657 17.657.707.707"/>',
  contrast: '<circle cx="12" cy="12" r="10"/><path d="M12 18a6 6 0 0 0 0-12z"/>',
  thermometer: '<path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0"/>',
  droplet: '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5S5 13 5 15a7 7 0 0 0 7 7"/>',
  'sun-dim': '<circle cx="12" cy="12" r="4"/><path d="M12 4h.01"/><path d="M20 12h.01"/><path d="M12 20h.01"/><path d="M4 12h.01"/><path d="M17.657 6.343h.01"/><path d="M17.657 17.657h.01"/><path d="M6.343 17.657h.01"/><path d="M6.343 6.343h.01"/>',
  blend: '<circle cx="15" cy="9" r="7"/><circle cx="9" cy="15" r="7"/>',
  aperture: '<circle cx="12" cy="12" r="10"/><path d="m14.31 8 5.74 9.94"/><path d="M9.69 8h11.48"/><path d="m7.38 12 5.74-9.94"/><path d="M9.69 16 3.95 6.06"/><path d="M14.31 16H2.83"/><path d="m16.62 12-5.74 9.94"/>',
  triangle: '<path d="M13.73 4a2 2 0 0 0-3.46 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/>',
  mountain: '<path d="m8 3 4 8 5-5 5 15H2z"/>',
});
Object.assign(STR.en, {
  adj_filter: 'Filter', adj_edit: 'Edit', adj_auto: 'Auto', adj_brightness: 'Brightness', adj_contrast: 'Contrast', adj_structure: 'Structure', adj_warmth: 'Warmth',
  adj_saturation: 'Saturation', adj_highlights: 'Highlights', adj_shadows: 'Shadows', adj_fade: 'Fade', adj_vignette: 'Vignette', adj_sharpen: 'Sharpen', adj_reset: 'Reset', adj_smooth: 'Smooth', adj_grain: 'Grain',
});
Object.assign(STR.ar, {
  adj_filter: 'فلتر', adj_edit: 'تعديل', adj_auto: 'تلقائي', adj_brightness: 'السطوع', adj_contrast: 'التباين', adj_structure: 'البنية', adj_warmth: 'الدفء',
  adj_saturation: 'التشبّع', adj_highlights: 'الإضاءات', adj_shadows: 'الظلال', adj_fade: 'البهتان', adj_vignette: 'التظليل', adj_sharpen: 'الحدّة', adj_reset: 'إعادة ضبط', adj_smooth: 'تنعيم', adj_grain: 'حبيبات',
});

/* [key, icon, min] — every tool runs from min to 100 */
const ADJ_TOOLS = [['auto', 'wand-sparkles', 0], ['smooth', 'sparkles', 0], ['brightness', 'sun-medium', -100], ['contrast', 'contrast', -100], ['structure', 'mountain', -100], ['warmth', 'thermometer', -100],
  ['saturation', 'droplet', -100], ['highlights', 'sun-dim', -100], ['shadows', 'moon', -100], ['fade', 'blend', 0], ['vignette', 'aperture', 0], ['sharpen', 'triangle', 0], ['grain', 'film', 0]];
const hasAdj = (a) => !!a && Object.keys(a).some((k) => a[k]);

/* ---------- the pixel work ---------- */
function boxBlur(src, w, h, r) {
  const tmp = new Float32Array(w * h * 3), out = new Float32Array(w * h * 3), n = 2 * r + 1;
  for (let y = 0; y < h; y++) for (let c = 0; c < 3; c++) {
    let s = 0; const row = y * w;
    for (let x = -r; x <= r; x++) s += src[(row + Math.min(w - 1, Math.max(0, x))) * 4 + c];
    for (let x = 0; x < w; x++) { tmp[(row + x) * 3 + c] = s / n; s += src[(row + Math.min(w - 1, x + r + 1)) * 4 + c] - src[(row + Math.max(0, x - r)) * 4 + c]; }
  }
  for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) {
    let s = 0;
    for (let y = -r; y <= r; y++) s += tmp[(Math.min(h - 1, Math.max(0, y)) * w + x) * 3 + c];
    for (let y = 0; y < h; y++) { out[(y * w + x) * 3 + c] = s / n; s += tmp[(Math.min(h - 1, y + r + 1) * w + x) * 3 + c] - tmp[(Math.max(0, y - r) * w + x) * 3 + c]; }
  }
  return out;
}
function adjustPixels(d, w, h, a) {
  const v = (k) => (a[k] || 0) / 100;
  // smooth (retouch): blend towards a blurred copy only where the photo is flat, so skin softens and edges stay crisp
  const Sm = v('smooth');
  if (Sm > 0) {
    const bl = boxBlur(d, w, h, Math.max(2, Math.round(Math.max(w, h) / 240))), tau = 10 + 12 * Sm, amt = 0.92 * Sm;
    for (let i = 0, k = 0; i < bl.length; i += 3, k += 4) {
      const dr = bl[i] - d[k], dg = bl[i + 1] - d[k + 1], db = bl[i + 2] - d[k + 2], df = 0.3 * dr + 0.59 * dg + 0.11 * db;
      const wt = amt * Math.exp(-(df * df) / (tau * tau)); d[k] += wt * dr; d[k + 1] += wt * dg; d[k + 2] += wt * db;
    }
  }
  const B = v('brightness'), C = v('contrast'), W = v('warmth'), Sa = v('saturation'), Hi = v('highlights'), Sh = v('shadows'), F = v('fade'), Vg = v('vignette');
  const lut = new Float32Array(256), cf = 1 + C * (C > 0 ? 0.5 : 0.4);
  for (let i = 0; i < 256; i++) { let x = 255 * Math.pow(i / 255, 1 - B * 0.42); x = (x - 128) * cf + 128; lut[i] = x; }
  const cx = w / 2, cy = h / 2, rm = cx * cx + cy * cy, sf = 1 + Sa * (Sa > 0 ? 0.8 : 1);
  for (let y = 0, k = 0; y < h; y++) {
    const dy = (y - cy) * (y - cy);
    for (let x = 0; x < w; x++, k += 4) {
      let r = lut[d[k]], g = lut[d[k + 1]], b = lut[d[k + 2]];
      if (W) { r += W * 24; g += W * 5; b -= W * 26; }
      if (Hi || Sh) {
        const L = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        let add = 0;
        if (Hi && L > 0.4) add += Hi * 62 * Math.min(1, (L - 0.4) / 0.5);
        if (Sh && L < 0.6) add += Sh * 62 * Math.min(1, (0.6 - L) / 0.5);
        r += add; g += add; b += add;
      }
      if (Sa) { const gr = 0.299 * r + 0.587 * g + 0.114 * b; r = gr + (r - gr) * sf; g = gr + (g - gr) * sf; b = gr + (b - gr) * sf; }
      if (F) { r += F * (64 - r * 0.25); g += F * (64 - g * 0.25); b += F * (66 - b * 0.25); }
      if (Vg) { const m = 1 - Vg * 0.7 * Math.pow(((x - cx) * (x - cx) + dy) / rm, 1.15); r *= m; g *= m; b *= m; }
      d[k] = r; d[k + 1] = g; d[k + 2] = b;
    }
  }
  const unsharp = (amt, rad) => {
    const bl = boxBlur(d, w, h, rad);
    for (let i = 0, k = 0; i < bl.length; i += 3, k += 4) { d[k] += amt * (d[k] - bl[i]); d[k + 1] += amt * (d[k + 1] - bl[i + 1]); d[k + 2] += amt * (d[k + 2] - bl[i + 2]); }
  };
  const St = v('structure'), Sp = v('sharpen');
  if (St) unsharp(St * (St > 0 ? 0.75 : 0.6), Math.max(2, Math.round(Math.max(w, h) / 90)));
  if (Sp) unsharp(Sp * 1.4, Math.max(1, Math.round(Math.max(w, h) / 900)));
  // film grain, the same pattern every time so the preview matches the shared photo
  const Gr = v('grain');
  if (Gr) { let sd = 1234567; for (let k = 0; k < d.length; k += 4) { sd = (sd * 1103515245 + 12345) & 0x7fffffff; const n = ((sd / 0x7fffffff) - 0.5) * Gr * 46; d[k] += n; d[k + 1] += n; d[k + 2] += n; } }
}
/* "Auto": look at the photo and pick gentle settings that make it pop */
function autoAdj(d) {
  let sum = 0, sum2 = 0, n = 0, sat = 0;
  for (let k = 0; k < d.length; k += 16) { const r = d[k], g = d[k + 1], b = d[k + 2], L = (0.299 * r + 0.587 * g + 0.114 * b) / 255; sum += L; sum2 += L * L; n++; sat += (Math.max(r, g, b) - Math.min(r, g, b)) / 255; }
  const mean = sum / n, sd = Math.sqrt(Math.max(0, sum2 / n - mean * mean)), s = sat / n;
  const cl = (x, lo, hi) => Math.round(Math.max(lo, Math.min(hi, x)));
  return { brightness: cl((0.5 - mean) * 110, -25, 30), contrast: cl((0.24 - sd) * 180 + 8, 0, 30), saturation: cl((0.32 - s) * 90 + 6, 0, 30), shadows: mean < 0.42 ? 18 : 8, highlights: mean > 0.6 ? -18 : -6, structure: 12, sharpen: 28, auto: 100 };
}
const ADJ = { img: {}, raf: 0, before: null };
function loadImg(src) {
  if (ADJ.img[src]) return ADJ.img[src];
  return (ADJ.img[src] = new Promise((res, rej) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = rej; im.src = src; }));
}
async function bakeAdj(src, a, maxW = 1440) {
  if (!hasAdj(a)) return src;
  try {
    const im = await loadImg(src), s = Math.min(1, maxW / im.naturalWidth);
    const cv = document.createElement('canvas'); cv.width = Math.round(im.naturalWidth * s); cv.height = Math.round(im.naturalHeight * s);
    const ctx = cv.getContext('2d'); ctx.drawImage(im, 0, 0, cv.width, cv.height);
    const id = ctx.getImageData(0, 0, cv.width, cv.height); adjustPixels(id.data, cv.width, cv.height, a); ctx.putImageData(id, 0, 0);
    return cv.toDataURL('image/jpeg', 0.92);
  } catch (e) { return src; }
}
/* live preview on a canvas over the photo */
function drawAdjPreview() {
  cancelAnimationFrame(ADJ.raf);
  ADJ.raf = requestAnimationFrame(async () => {
    const c = App.create, cv = $('#adjCv'); if (!c || !cv) return;
    const a = (c.adjs || {})[c.sel || 0], src = c.media[c.sel] || c.media[0];
    if (!hasAdj(a)) { cv.classList.add('hidden'); return; }
    try {
      const im = await loadImg(src), s = Math.min(1, 760 / im.naturalWidth);
      const w = Math.round(im.naturalWidth * s), h = Math.round(im.naturalHeight * s);
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      const ctx = cv.getContext('2d'); ctx.drawImage(im, 0, 0, w, h);
      const id = ctx.getImageData(0, 0, w, h); adjustPixels(id.data, w, h, a); ctx.putImageData(id, 0, 0);
      cv.classList.remove('hidden');
    } catch (e) { cv.classList.add('hidden'); }
  });
}

/* ---------- the edit step's lower half ---------- */
function editBody(c, src) {
  const tab = c.etab || 'filter', a = (c.adjs || {})[c.sel || 0] || {};
  const tabs = `<div class="cr-tabs2"><button class="${tab === 'filter' ? 'on' : ''}" data-act="crETab" data-k="filter">${t('adj_filter')}</button><button class="${tab === 'edit' ? 'on' : ''}" data-act="crETab" data-k="edit">${t('adj_edit')}</button></div>`;
  if (tab === 'filter') return `<div class="filters">${FILTERS.map(([k, n]) => `<button class="${c.filter === k ? 'on' : ''}" data-act="crFilter" data-k="${k}"><small>${t('f_' + k) === 'f_' + k ? n : t('f_' + k)}</small><img class="${k !== 'normal' ? 'f-' + k : ''}" src="${src}" alt=""></button>`).join('')}</div>${tabs}`;
  if (c.tool) {
    const [k, ic, min] = ADJ_TOOLS.find((x) => x[0] === c.tool);
    return `<div class="adj-panel"><b>${icon(ic, 18)} ${t('adj_' + k)}</b><div class="adj-val" id="adjVal">${a[k] || 0}</div>
      <input type="range" id="adjR" min="${min}" max="100" step="1" value="${a[k] || 0}" style="--p:${((a[k] || 0) - min) / (100 - min) * 100}%">
      <div class="adj-btns"><button data-act="adjCancel">${t('cancel')}</button><button data-act="adjDone"><b>${t('done')}</b></button></div></div>`;
  }
  return `<div class="adj-tools">${ADJ_TOOLS.map(([k, ic]) => `<button class="${a[k] ? 'set' : ''}" data-act="adjTool" data-k="${k}"><span>${icon(ic, 26, 1.6)}</span><small>${t('adj_' + k)}</small><i></i></button>`).join('')}
    ${hasAdj(a) ? `<button data-act="adjReset"><span>${icon('rotate-ccw', 24, 1.6)}</span><small>${t('adj_reset')}</small><i></i></button>` : ''}</div>${tabs}`;
}
function bindAdjSlider() {
  const r = $('#adjR'); if (!r) return;
  const c = App.create, min = +r.min;
  r.addEventListener('input', () => {
    const v = +r.value; c.adjs = c.adjs || {}; const a = (c.adjs[c.sel || 0] = c.adjs[c.sel || 0] || {});
    if (c.tool === 'auto') { const base = ADJ.autoBase || {}; Object.keys(base).forEach((k) => { if (k !== 'auto') a[k] = Math.round(base[k] * v / 100); }); a.auto = v; }
    else a[c.tool] = v;
    $('#adjVal').textContent = v; r.style.setProperty('--p', ((v - min) / (100 - min) * 100) + '%');
    drawAdjPreview();
  });
}

Object.assign(ACTS, {
  crETab: (el) => { const c = App.create; c.etab = el.dataset.k; c.tool = null; render(true); },
  adjTool: async (el) => {
    const c = App.create, k = el.dataset.k; c.adjs = c.adjs || {}; const a = (c.adjs[c.sel || 0] = c.adjs[c.sel || 0] || {});
    ADJ.before = { ...a }; c.tool = k;
    if (k === 'auto') {
      try {
        const im = await loadImg(c.media[c.sel] || c.media[0]), cv = document.createElement('canvas'), s = Math.min(1, 300 / im.naturalWidth);
        cv.width = Math.round(im.naturalWidth * s); cv.height = Math.round(im.naturalHeight * s); const ctx = cv.getContext('2d'); ctx.drawImage(im, 0, 0, cv.width, cv.height);
        ADJ.autoBase = autoAdj(ctx.getImageData(0, 0, cv.width, cv.height).data);
      } catch (e) { ADJ.autoBase = { contrast: 10, saturation: 10, sharpen: 25, structure: 10 }; }
      if (!a.auto) { Object.keys(ADJ.autoBase).forEach((x) => { if (x !== 'auto') a[x] = ADJ.autoBase[x]; }); a.auto = 100; }
    }
    render(true);
  },
  adjCancel: () => { const c = App.create; c.adjs[c.sel || 0] = ADJ.before || {}; c.tool = null; render(true); },
  adjDone: () => { App.create.tool = null; render(true); },
  adjReset: () => { const c = App.create; c.adjs[c.sel || 0] = {}; render(true); },
});
