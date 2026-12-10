'use strict';
/* Layout: put 2–6 photos together in one story (a collage), each photo filling its cell. */

Object.assign(STR.en, { ly_layout: 'Layout', ly_pick: 'Choose {n} photos', ly_making: 'Making your layout…', ly_gap: 'Border' });
Object.assign(STR.ar, { ly_layout: 'تنسيق', ly_pick: 'اختر {n} صور', ly_making: 'عم نجهّز التنسيق…', ly_gap: 'إطار' });

/* cells as [x, y, w, h] fractions of a 9:16 story */
const LAYOUTS = {
  '2h': [[0, 0, 1, 0.5], [0, 0.5, 1, 0.5]],
  '2v': [[0, 0, 0.5, 1], [0.5, 0, 0.5, 1]],
  '3a': [[0, 0, 1, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]],
  '3b': [[0, 0, 1, 1 / 3], [0, 1 / 3, 1, 1 / 3], [0, 2 / 3, 1, 1 / 3]],
  '4': [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]],
  '6': [[0, 0, 0.5, 1 / 3], [0.5, 0, 0.5, 1 / 3], [0, 1 / 3, 0.5, 1 / 3], [0.5, 1 / 3, 0.5, 1 / 3], [0, 2 / 3, 0.5, 1 / 3], [0.5, 2 / 3, 0.5, 1 / 3]],
};
/* the best layout for the number of photos actually picked */
const LAYOUT_FOR = { 2: '2h', 3: '3a', 4: '4', 5: '6', 6: '6' };

function layoutIcon(cells) {
  return `<span class="lyb">${cells.map(([x, y, w, h]) => `<i style="left:${x * 100}%;top:${y * 100}%;width:${w * 100}%;height:${h * 100}%"></i>`).join('')}</span>`;
}
function layoutSheet() {
  sheet(`<div class="sh-h"><b>${t('ly_layout')}</b></div><div class="lygrid">${Object.entries(LAYOUTS).map(([k, cells]) => `<button data-act="lyPick" data-k="${k}">${layoutIcon(cells)}<small>${cells.length}</small></button>`).join('')}</div>`);
}
function loadIm(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('img')); i.src = src; }); }
/* draws each photo cover-cropped into its cell, with a thin black border between cells */
async function composeLayout(srcs, key, { W = 1080, H = 1920, gap = 8 } = {}) {
  const cells = LAYOUTS[key];
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const x = cv.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
  for (let i = 0; i < cells.length; i++) {
    const src = srcs[i % srcs.length]; if (!src) continue;
    const im = await loadIm(src);
    const [fx, fy, fw, fh] = cells[i];
    const L = Math.round(fx * W + (fx > 0 ? gap / 2 : 0)), T = Math.round(fy * H + (fy > 0 ? gap / 2 : 0));
    const R = Math.round((fx + fw) * W - (fx + fw < 0.999 ? gap / 2 : 0)), B = Math.round((fy + fh) * H - (fy + fh < 0.999 ? gap / 2 : 0));
    const dw = R - L, dh = B - T, ar = dw / dh;
    let sw = im.naturalWidth, sh = im.naturalHeight, sx = 0, sy = 0;
    if (sw / sh > ar) { const nw = sh * ar; sx = (sw - nw) / 2; sw = nw; } else { const nh = sw / ar; sy = (sh - nh) * 0.4; sh = nh; }
    x.drawImage(hqCanvas(im, sx, sy, sw, sh, dw, dh), L, T);
  }
  return cv.toDataURL('image/jpeg', 0.9);
}
/* a file picker of its own, so we know when all picked photos are in */
function layoutPick(key) {
  let inp = $('#layoutInput');
  if (!inp) {
    document.body.insertAdjacentHTML('beforeend', '<input id="layoutInput" type="file" accept="image/*" multiple hidden>');
    inp = $('#layoutInput');
    inp.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []).slice(0, 6); e.target.value = '';
      const k = inp.dataset.k, c = App.create; if (!files.length || !c) return;
      toast(t('ly_making'));
      try {
        const srcs = []; for (const f of files) srcs.push(await fileToDataURL(f));
        await useLayout(srcs, k);
      } catch (err) { toast(err.message); }
    });
  }
  inp.dataset.k = key; inp.click();
}
async function useLayout(srcs, key) {
  const c = App.create; if (!c || !srcs.length) return;
  if (srcs.length === 1) { c.media = [srcs[0]]; c.sel = 0; setStep('story'); return; }
  const k = LAYOUTS[key] && LAYOUTS[key].length <= srcs.length ? key : LAYOUT_FOR[Math.min(6, srcs.length)];
  const data = await composeLayout(srcs, k);
  if (App.create !== c) return;
  c.media = [data]; c.sel = 0; c.layout = k; c.filter = 'normal';
  setStep('story');
}

Object.assign(ACTS, {
  crLayout() { layoutSheet(); },
  lyPick(el) { closeSheet(true); const n = LAYOUTS[el.dataset.k].length; toast(t('ly_pick').replace('{n}', n), 1600); layoutPick(el.dataset.k); },
});
