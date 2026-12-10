'use strict';
/* Full-screen photo viewer: swipe between photos, double-tap or pinch to zoom, drag to pan, drag down to close,
   and save the photo to the phone (iOS share sheet → "Save Image"). Also small grid thumbnails for speed. */

Object.assign(STR.en, {
  pvView: 'View full screen', pvSave: 'Save photo', pvSaveHint: 'Tap “Save Image” to keep it in Photos', pvSavedWeb: 'Photo saved',
  pvFail: "Couldn't save this photo", pvWait: 'This photo is still loading', pvProfile: 'Profile photo',
  hiQOpt: 'Upload at highest quality', hiQHint: 'Your photos keep more detail (bigger files)',
});
Object.assign(STR.ar, {
  pvView: 'عرض بملء الشاشة', pvSave: 'حفظ الصورة', pvSaveHint: 'اضغط «حفظ الصورة» لتنحفظ بالصور', pvSavedWeb: 'تم حفظ الصورة',
  pvFail: 'ما قدرنا نحفظ الصورة', pvWait: 'الصورة لسا عم تتحمّل', pvProfile: 'صورة البروفايل',
  hiQOpt: 'الرفع بأعلى جودة', hiQHint: 'صورك بتحافظ على تفاصيل أكثر (حجم أكبر)',
});

/* ---------- grid thumbnails (media/t holds 480px copies of media/p) ---------- */
function thumbOf(src) { return /^media\/p\/[\w-]+\.jpg$/.test(src) ? src.replace('media/p/', 'media/t/') : src; }
function thumbImg(src, cls = '') {
  const th = thumbOf(src); if (th === src) return img(src, cls);
  return `<img class="im ${cls}" src="${esc(th)}" data-big="${esc(src)}" alt="" loading="lazy" decoding="async" onload="this.classList.add('ok')" onerror="thumbErr(this)">`;
}
/* falls back to the big photo if a thumbnail is missing */
function thumbErr(el) {
  const big = el.dataset.big;
  if (big && el.getAttribute('src') !== big) { el.setAttribute('src', big); return; }
  imgErr(el);
}

/* ---------- turning any photo on screen into a JPEG we can save ---------- */
function filterCssOf(cls) {
  if (!cls) return 'none';
  const probe = document.createElement('img'); probe.className = cls; probe.style.display = 'none';
  document.body.appendChild(probe); const f = getComputedStyle(probe).filter; probe.remove();
  return f || 'none';
}
function relMedia(src) {
  if (/^media\//.test(src)) return src;
  const m = /\/social\/(media\/[\w/.-]+)$/.exec(src || ''); return m ? m[1] : '';
}
async function photoDataURL(src, cls = '') {
  let from = src;
  if (Gen.isGen(src)) { from = Gen.mem[src] || ''; if (!from) throw new Error('wait'); }
  const rel = relMedia(src);
  // inside the iPhone app a bundled file would taint the canvas: ask the app for its bytes instead
  if (rel && Native.has('file')) { try { from = await window.webkit.messageHandlers.file.postMessage(rel); } catch (e) { /* keep the path */ } }
  const im = await new Promise((res, rej) => {
    const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('img'));
    // photos served from another site (e.g. the one-file version) must be fetched with CORS to be saveable
    try { const u = new URL(from, document.baseURI); if (/^https?:$/.test(u.protocol) && u.origin !== location.origin) i.crossOrigin = 'anonymous'; } catch (e) { /* data: or blob: */ }
    i.src = from;
  });
  const filter = filterCssOf(cls);
  try {
    const cv = document.createElement('canvas'); cv.width = im.naturalWidth; cv.height = im.naturalHeight;
    const x = cv.getContext('2d'); if (filter !== 'none' && 'filter' in x) x.filter = filter;
    x.drawImage(im, 0, 0); return cv.toDataURL('image/jpeg', 0.94);
  } catch (e) {
    if (/^data:image\//.test(from)) return from;
    throw e;
  }
}
async function savePhoto(src, cls = '', name = 'sada') {
  try {
    const data = await photoDataURL(src, cls);
    Native.share([{ name: `${name}-${Date.now().toString(36)}.jpg`, mime: 'image/jpeg', data }]);
    toast(Native.has('share') ? t('pvSaveHint') : t('pvSavedWeb'), 1800);
  } catch (e) { toast(e.message === 'wait' ? t('pvWait') : t('pvFail')); }
}

/* ---------- the viewer ---------- */
const PV = { list: [], i: 0, cls: '', name: 'sada', z: 1, tx: 0, ty: 0, ptrs: new Map(), g: null, lastTap: 0, ui: true };
function pvOpen(list, i = 0, { cls = '', name = 'sada', title = '' } = {}) {
  list = (list || []).filter(Boolean); if (!list.length) return;
  pvClose(true);
  Object.assign(PV, { list, i: Math.max(0, Math.min(i, list.length - 1)), cls, name, z: 1, tx: 0, ty: 0, g: null, ui: true });
  PV.ptrs.clear();
  const n = list.length;
  document.body.insertAdjacentHTML('beforeend', `<div id="pv" class="pv">
    <div class="pv-top"><button class="ib" data-act="pvClose" aria-label="close">${icon('x', 26)}</button>
      <span class="pv-n">${title ? `<b dir="auto">${esc(title)}</b>` : ''}${n > 1 ? `<small>${PV.i + 1}/${n}</small>` : ''}</span>
      <button class="ib" data-act="pvSave" aria-label="${t('pvSave')}">${icon('download', 24)}</button></div>
    <div class="pv-tr">${list.map((u) => `<div class="pv-s"><div class="pv-z">${img(u, cls, 'draggable="false"')}</div></div>`).join('')}</div>
    ${n > 1 ? `<div class="pv-dots">${list.map((_, k) => `<i class="${k === PV.i ? 'on' : ''}"></i>`).join('')}</div>` : ''}</div>`);
  const el = $('#pv'); pvPlace(false);
  $$('img', el).forEach((im) => { im.loading = 'eager'; });
  requestAnimationFrame(() => el.classList.add('on'));
  el.addEventListener('pointerdown', pvDown); el.addEventListener('pointermove', pvMove);
  el.addEventListener('pointerup', pvUp); el.addEventListener('pointercancel', pvUp);
  el.addEventListener('wheel', pvWheel, { passive: false });
  document.addEventListener('keydown', pvKey);
}
function pvClose(now) {
  const el = $('#pv'); if (!el) return;
  document.removeEventListener('keydown', pvKey);
  if (now === true) { el.remove(); return; }
  el.classList.remove('on'); el.classList.add('off'); setTimeout(() => el.remove(), 220);
}
function pvKey(e) {
  if (e.key === 'Escape') pvClose();
  else if (e.key === 'ArrowRight') pvGo(PV.i + (document.dir === 'rtl' ? -1 : 1));
  else if (e.key === 'ArrowLeft') pvGo(PV.i + (document.dir === 'rtl' ? 1 : -1));
}
const pvSlides = () => $$('#pv .pv-s');
const pvZ = () => { const s = pvSlides()[PV.i]; return s && $('.pv-z', s); };
function pvPlace(anim = true, dx = 0) {
  const tr = $('#pv .pv-tr'); if (!tr) return;
  const rtl = getComputedStyle(tr).direction === 'rtl';
  tr.style.transition = anim ? 'transform .28s cubic-bezier(.2,.8,.2,1)' : 'none';
  tr.style.transform = `translate3d(${(rtl ? 1 : -1) * PV.i * 100}%,0,0) translateX(${dx}px)`;
  const nEl = $('#pv .pv-n small'); if (nEl) nEl.textContent = `${PV.i + 1}/${PV.list.length}`;
  $$('#pv .pv-dots i').forEach((d, k) => d.classList.toggle('on', k === PV.i));
}
function pvGo(k) {
  k = Math.max(0, Math.min(PV.list.length - 1, k));
  if (k !== PV.i) { pvZoom(1, 0, 0, true); PV.i = k; }
  pvPlace(true);
}
function pvBox() {
  const W = innerWidth, H = innerHeight, z = pvZ(), im = z && $('img', z);
  const r = im && im.naturalWidth ? im.naturalWidth / im.naturalHeight : 0.8;
  let w = W, h = W / r; if (h > H) { h = H; w = H * r; }
  return { W, H, w, h };
}
function pvClamp() {
  const { W, H, w, h } = pvBox();
  const mx = Math.max(0, (w * PV.z - W) / 2), my = Math.max(0, (h * PV.z - H) / 2);
  PV.tx = Math.max(-mx, Math.min(mx, PV.tx)); PV.ty = Math.max(-my, Math.min(my, PV.ty));
}
function pvZoom(z, tx, ty, anim) {
  PV.z = z; PV.tx = tx; PV.ty = ty; if (z > 1) pvClamp(); else { PV.tx = 0; PV.ty = 0; }
  const el = pvZ(); if (!el) return;
  el.style.transition = anim ? 'transform .25s cubic-bezier(.2,.8,.2,1)' : 'none';
  el.style.transform = `translate3d(${PV.tx}px,${PV.ty}px,0) scale(${PV.z})`;
  const pv = $('#pv'); if (pv) pv.classList.toggle('zoomed', PV.z > 1.01);
}
/* keep the point under the finger(s) still while the scale changes */
function pvZoomAt(z2, px, py, anim) {
  const cx = innerWidth / 2, cy = innerHeight / 2, qx = (px - cx - PV.tx) / PV.z, qy = (py - cy - PV.ty) / PV.z;
  pvZoom(z2, px - cx - z2 * qx, py - cy - z2 * qy, anim);
}
function pvDown(e) {
  if (e.target.closest('[data-act]')) return;
  e.preventDefault();
  try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  PV.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (PV.ptrs.size === 2) {
    const [a, b] = [...PV.ptrs.values()];
    PV.g = { kind: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, z0: PV.z, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, tx0: PV.tx, ty0: PV.ty };
    pvPlace(true);
  } else if (PV.ptrs.size === 1) {
    PV.g = { kind: null, x0: e.clientX, y0: e.clientY, tx0: PV.tx, ty0: PV.ty, t0: Date.now(), moved: false };
  }
}
function pvMove(e) {
  if (!PV.ptrs.has(e.pointerId) || !PV.g) return;
  PV.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  const g = PV.g;
  if (g.kind === 'pinch' && PV.ptrs.size >= 2) {
    const [a, b] = [...PV.ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const z = Math.max(0.8, Math.min(5, g.z0 * d / g.d0)), cx = innerWidth / 2, cy = innerHeight / 2;
    const qx = (g.mx - cx - g.tx0) / g.z0, qy = (g.my - cy - g.ty0) / g.z0;
    PV.z = z; PV.tx = mx - cx - z * qx; PV.ty = my - cy - z * qy;
    const el = pvZ(); if (el) { el.style.transition = 'none'; el.style.transform = `translate3d(${PV.tx}px,${PV.ty}px,0) scale(${PV.z})`; }
    return;
  }
  const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
  if (!g.kind) {
    if (Math.hypot(dx, dy) < 8) return;
    g.moved = true;
    g.kind = PV.z > 1.01 ? 'pan' : Math.abs(dx) > Math.abs(dy) ? 'swipe' : dy > 0 ? 'down' : 'none';
  }
  if (g.kind === 'pan') { PV.tx = g.tx0 + dx; PV.ty = g.ty0 + dy; pvClamp(); const el = pvZ(); if (el) { el.style.transition = 'none'; el.style.transform = `translate3d(${PV.tx}px,${PV.ty}px,0) scale(${PV.z})`; } }
  else if (g.kind === 'swipe') {
    const rtl = getComputedStyle($('#pv .pv-tr')).direction === 'rtl', fwd = rtl ? dx > 0 : dx < 0;
    const edge = (fwd && PV.i === PV.list.length - 1) || (!fwd && PV.i === 0);
    pvPlace(false, edge ? dx / 3 : dx);
  } else if (g.kind === 'down') {
    const pv = $('#pv'), el = pvSlides()[PV.i], k = Math.min(1, Math.max(0, dy) / 400);
    if (el) { el.style.transition = 'none'; el.style.transform = `translate3d(${dx * 0.5}px,${Math.max(0, dy)}px,0) scale(${1 - k * 0.25})`; }
    if (pv) pv.style.setProperty('--pvbg', String(1 - k));
  }
}
function pvUp(e) {
  if (!PV.ptrs.has(e.pointerId)) return;
  const p = PV.ptrs.get(e.pointerId); PV.ptrs.delete(e.pointerId);
  const g = PV.g; if (!g) return;
  if (g.kind === 'pinch') {
    if (PV.ptrs.size === 0) {
      PV.g = null;
      if (PV.z < 1.05) pvZoom(1, 0, 0, true); else pvZoom(Math.min(PV.z, 4), PV.tx, PV.ty, true);
    } else {
      // one finger still down: settle the zoom, then continue as a pan from here
      if (PV.z < 1.05) pvZoom(1, 0, 0, true); else if (PV.z > 4) pvZoomAt(4, innerWidth / 2, innerHeight / 2, true);
      const q = [...PV.ptrs.values()][0]; PV.g = { kind: PV.z > 1.01 ? 'pan' : 'none', x0: q.x, y0: q.y, tx0: PV.tx, ty0: PV.ty, t0: Date.now(), moved: true };
    }
    return;
  }
  PV.g = null;
  const dx = p.x - g.x0, dy = p.y - g.y0;
  if (g.kind === 'swipe') {
    const rtl = getComputedStyle($('#pv .pv-tr')).direction === 'rtl', w = innerWidth;
    const fast = Math.abs(dx) / Math.max(1, Date.now() - g.t0) > 0.45;
    if (Math.abs(dx) > w * 0.22 || (fast && Math.abs(dx) > 30)) pvGo(PV.i + ((dx < 0) !== rtl ? 1 : -1)); else pvPlace(true);
    return;
  }
  if (g.kind === 'down') {
    const el = pvSlides()[PV.i], pv = $('#pv');
    if (dy > 110) { if (el) { el.style.transition = 'transform .2s ease, opacity .2s'; el.style.transform = `translate3d(${dx * 0.5}px,${innerHeight}px,0) scale(.7)`; el.style.opacity = 0; } pvClose(); }
    else { if (el) { el.style.transition = 'transform .25s cubic-bezier(.2,.8,.2,1)'; el.style.transform = ''; } if (pv) pv.style.setProperty('--pvbg', '1'); }
    return;
  }
  if (!g.moved) {
    const now = Date.now();
    if (now - PV.lastTap < 300) { // double tap: zoom in where tapped, or back out
      PV.lastTap = 0; clearTimeout(PV.tapT);
      if (PV.z > 1.01) pvZoom(1, 0, 0, true); else pvZoomAt(2.6, p.x, p.y, true);
    } else {
      PV.lastTap = now; clearTimeout(PV.tapT);
      PV.tapT = setTimeout(() => { PV.ui = !PV.ui; const pv = $('#pv'); if (pv) pv.classList.toggle('noui', !PV.ui); }, 300);
    }
  }
}
function pvWheel(e) {
  e.preventDefault();
  const z2 = Math.max(1, Math.min(4, PV.z * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
  pvZoomAt(z2, e.clientX, e.clientY, false);
}

/* which photo of a carousel is showing right now */
function curPhotoIdx(id) {
  const tr = $(`#p-${CSS.escape(id)} .car-t`) || $(`[data-pid="${CSS.escape(id)}"] .car-t`);
  return tr ? Math.round(Math.abs(tr.scrollLeft) / Math.max(1, tr.clientWidth)) : 0;
}
function postFilterCls(p) { return p.filter && p.filter !== 'normal' ? 'f-' + p.filter : ''; }
function avatarSrc(id) {
  if (id === 'me') return S.me.avatar ? Media.url(S.me.avatar) : '';
  const c = charById(id); return c ? avatarURL(c) : '';
}

Object.assign(ACTS, {
  pvClose() { pvClose(); },
  pvSave() { const u = PV.list[PV.i]; if (u) savePhoto(u, PV.cls, PV.name); },
  pvPost(el, id) {
    closeSheet(true);
    const p = S.posts.find((x) => x.id === id); if (!p) return;
    const ph = postPhotos(p); if (!ph.length) return;
    pvOpen(ph, curPhotoIdx(id), { cls: postFilterCls(p), name: handleOf(p.author) });
  },
  pvSavePost(el, id) {
    closeSheet();
    const p = S.posts.find((x) => x.id === id); if (!p) return;
    const ph = postPhotos(p); if (!ph.length) return;
    savePhoto(ph[curPhotoIdx(id)] || ph[0], postFilterCls(p), handleOf(p.author));
  },
  stSave() {
    const it = Story.cur(); if (!it) return;
    Story.paused = true; setTimeout(() => { Story.paused = false; }, 1500);
    savePhoto(it.src, it.filter && it.filter !== 'normal' ? 'f-' + it.filter : '', 'story');
  },
  pvAvatar(el, id) {
    const u = avatarSrc(id); if (!u) return;
    pvOpen([u], 0, { name: handleOf(id), title: handleOf(id) });
  },
});
