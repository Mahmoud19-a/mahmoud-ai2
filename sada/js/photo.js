'use strict';
/* Photos: pinch to zoom any photo (it springs back when you let go), tagged people on photos. */

Object.assign(STR.en, { tagged: 'Tagged', inThisPhoto: 'In this photo' });
Object.assign(STR.ar, { tagged: 'مُشار إليهم', inThisPhoto: 'بهالصورة' });

/* ---------- pinch to zoom ---------- */
const Zoom = { on: null };
function bindPinch() {
  const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  const mid = (t) => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 });
  document.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 2 || Zoom.on) return;
    const im = [...e.touches].map((t) => t.target.closest && t.target.closest('.pc-m, .rl, .st-media, .dmimg')).find(Boolean);
    const pic = im && ([...im.querySelectorAll('img')].find((x) => { const r = x.getBoundingClientRect(); return r.width && r.left > -5 && r.right < innerWidth + 5; }) || im.querySelector('img'));
    if (!pic) return;
    e.preventDefault();
    const r = pic.getBoundingClientRect(), m0 = mid(e.touches), cs = getComputedStyle(pic);
    const bd = document.createElement('div'); bd.className = 'zoom-bd';
    const cl = pic.cloneNode(); cl.removeAttribute('loading'); cl.className = pic.className + ' zoom-im';
    Object.assign(cl.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', objectFit: cs.objectFit, objectPosition: cs.objectPosition, transformOrigin: `${m0.x - r.left}px ${m0.y - r.top}px` });
    document.body.append(bd, cl); pic.style.visibility = 'hidden';
    Zoom.on = { pic, cl, bd, d0: dist(e.touches), m0 };
    if (Story.open) Story.paused = true;
  }, { passive: false });
  document.addEventListener('touchmove', (e) => {
    const z = Zoom.on; if (!z) return;
    e.preventDefault();
    if (e.touches.length < 2) return;
    const s = Math.max(1, Math.min(4, dist(e.touches) / z.d0)), m = mid(e.touches);
    z.cl.style.transform = `translate(${m.x - z.m0.x}px, ${m.y - z.m0.y}px) scale(${s})`;
    z.bd.style.opacity = Math.min(0.85, (s - 1) * 1.1);
  }, { passive: false });
  const end = (e) => {
    const z = Zoom.on; if (!z || e.touches.length >= 2) return;
    Zoom.on = null;
    z.cl.style.transition = 'transform .28s cubic-bezier(.2,.9,.3,1)'; z.bd.style.transition = 'opacity .28s'; z.cl.style.transform = ''; z.bd.style.opacity = 0;
    setTimeout(() => { z.cl.remove(); z.bd.remove(); z.pic.style.visibility = ''; if (Story.open) Story.paused = false; }, 290);
  };
  document.addEventListener('touchend', end); document.addEventListener('touchcancel', end);
}

/* ---------- tagged people on a photo ---------- */
function tagsLayer(p) {
  const ids = (p.tags || []).filter((id) => charById(id));
  if (!ids.length || !postPhotos(p).length) return '';
  const pos = (id, k) => { const h = hashN(p.id + id); return `left:${18 + (h % 50) + (k % 2) * 8}%;top:${30 + ((h >> 4) % 40) + k * 9}%`; };
  return `<button class="tagb" data-act="showTags" data-id="${p.id}" aria-label="${t('tagged')}">${icon('user', 13, 2.6)}</button>
    <div class="tagl">${ids.map((id, k) => `<button class="tagp" data-act="char" data-id="${id}" style="${pos(id, k)}" dir="ltr">${esc(handleOf(id))}</button>`).join('')}</div>`;
}
