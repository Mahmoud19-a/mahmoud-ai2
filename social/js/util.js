'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function debounce(fn, ms) { let t; const d = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; d.flush = (...a) => { clearTimeout(t); return fn(...a); }; return d; }
const hashN = (s) => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
/* 1234 -> 1,234 ; 15300 -> 15.3K ; 2100000 -> 2.1M */
function fmtN(n) {
  n = Math.max(0, Math.round(n || 0));
  if (n < 10000) return n.toLocaleString('en-US');
  if (n < 1e6) return (n / 1000).toFixed(n < 1e5 ? 1 : 0).replace(/\.0$/, '') + 'K';
  return (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
}
/* text with clickable @mentions and #tags (already escaped) */
function richText(s) {
  return esc(s).replace(/(^|[\s(])@([A-Za-z0-9._]{2,30})/g, (m, a, h) => `${a}<a class="mention" dir="ltr" data-act="handle" data-h="${h}">@${h}</a>`)
    .replace(/(^|[\s(])#([\p{L}\p{N}_]{2,40})/gu, (m, a, h) => `${a}<a class="mention" dir="auto" data-act="tag" data-q="${h}">#${h}</a>`);
}

let toastT;
function toast(msg, ms = 2600, action = null) {
  const el = $('#toast');
  if (action) { el.innerHTML = `<span></span><button data-act="${action.act}" data-id="${action.id || ''}">${action.label}</button>`; el.firstChild.textContent = msg; el.classList.add('act'); }
  else { el.textContent = msg; el.classList.remove('act'); }
  el.classList.remove('hidden', 'out'); void el.offsetWidth; el.classList.add('in');
  clearTimeout(toastT); toastT = setTimeout(() => { el.classList.remove('in'); el.classList.add('out'); setTimeout(() => el.classList.add('hidden'), 260); }, ms);
}

/* Sharp, alias-free downscale: halve step by step with high-quality smoothing, then draw at the final size. */
function hqCanvas(im, sx, sy, sw, sh, dw, dh) {
  let src = im, x0 = sx, y0 = sy, w = sw, h = sh;
  while (w / 2 >= dw && h / 2 >= dh) {
    const c = document.createElement('canvas'); c.width = Math.round(w / 2); c.height = Math.round(h / 2);
    const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    x.drawImage(src, x0, y0, w, h, 0, 0, c.width, c.height);
    src = c; x0 = 0; y0 = 0; w = c.width; h = c.height;
  }
  const c = document.createElement('canvas'); c.width = dw; c.height = dh;
  const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
  x.drawImage(src, x0, y0, w, h, 0, 0, dw, dh);
  return c;
}
const hiQ = () => !(typeof S !== 'undefined' && S.settings && S.settings.hiQ === false);
/* Downscale a picked photo to a JPEG data URL. */
function fileToDataURL(file, maxDim = hiQ() ? 2048 : 1440, q = hiQ() ? 0.9 : 0.86) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onerror = () => rej(r.error);
    r.onload = () => {
      const im = new Image();
      im.onload = () => {
        const s = Math.min(1, maxDim / Math.max(im.naturalWidth, im.naturalHeight));
        const c = hqCanvas(im, 0, 0, im.naturalWidth, im.naturalHeight, Math.round(im.naturalWidth * s), Math.round(im.naturalHeight * s));
        res(c.toDataURL('image/jpeg', q));
      };
      im.onerror = () => rej(new Error('bad image'));
      im.src = r.result;
    };
    r.readAsDataURL(file);
  });
}
function shrinkDataURL(src, maxDim = 768) {
  return new Promise((res) => {
    const im = new Image(); im.crossOrigin = 'anonymous';
    im.onload = () => {
      try {
        const s = Math.min(1, maxDim / Math.max(im.naturalWidth, im.naturalHeight));
        const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.8));
      } catch (e) { res(null); }
    };
    im.onerror = () => res(null); im.src = src;
  });
}
/* Crop an image (data URL or URL) to an aspect ratio (w/h), centred. Returns a JPEG data URL. */
function cropToAspect(src, aspect, maxW = 1440) {
  if (maxW === 1440 && hiQ()) maxW = 1620;
  return new Promise((res) => {
    const im = new Image(); im.crossOrigin = 'anonymous';
    im.onload = () => {
      try {
        let w = im.naturalWidth, h = im.naturalHeight, sx = 0, sy = 0;
        if (aspect) { if (w / h > aspect) { const nw = h * aspect; sx = (w - nw) / 2; w = nw; } else { const nh = w / aspect; sy = (h - nh) / 2; h = nh; } }
        const s = Math.min(1, maxW / w), c = hqCanvas(im, sx, sy, w, h, Math.round(w * s), Math.round(h * s));
        res(c.toDataURL('image/jpeg', hiQ() ? 0.92 : 0.88));
      } catch (e) { res(src); }
    };
    im.onerror = () => res(src); im.src = src;
  });
}

/* Native bridges (iOS) with browser fallbacks */
const Native = {
  has(n) { return !!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers[n]); },
  notify(msg) { if (this.has('notify')) window.webkit.messageHandlers.notify.postMessage(msg); },
  share(files) {
    if (this.has('share')) { window.webkit.messageHandlers.share.postMessage({ files }); return; }
    files.forEach((f) => {
      const bin = atob(f.data.split(',')[1]); const arr = Uint8Array.from(bin, (c) => c.charCodeAt(0));
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([arr], { type: f.mime }));
      a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
    });
  },
};
/* HTTP POST. On iOS it goes through URLSession (no CORS); in a browser it uses fetch with a timeout. */
async function httpPost(url, headers, body, timeoutMs = 90000) {
  if (Native.has('net')) {
    const r = await window.webkit.messageHandlers.net.postMessage({ url, headers, body });
    return { status: r.status, text: r.text };
  }
  const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { method: 'POST', headers, body, signal: ctl.signal });
    return { status: r.status, text: await r.text() };
  } catch (e) {
    throw new Error(e.name === 'AbortError' ? 'timeout' : (e.message || 'network error'));
  } finally { clearTimeout(tm); }
}
