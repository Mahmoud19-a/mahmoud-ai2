'use strict';
/* AI photos made on the fly (new posts, stories, selfies in messages, new characters' pictures).
   The free image service gives each phone one picture every ~45 seconds and answers anything faster
   with a "limit reached" picture, so photos are fetched one at a time, that picture is spotted and
   retried later, and each finished photo is cleaned up (watermark strip cropped, upscaled 1.5x,
   sharpened) and kept on the phone so it never has to be made again.
   Optional: "Best quality" makes them with an image model through the person's own OpenRouter key,
   using the character's profile photo as the face reference so she looks like the same person. */

Object.assign(STR.en, {
  enhOpt: 'Enhance AI photos', enhHint: 'Sharpens photos made by AI and removes the watermark strip.',
  phEngine: 'AI photos', phFree: 'Free', phBest: 'Best quality', phHint: 'Free photos come one at a time (about one every 45 seconds). Best quality uses an image model through your OpenRouter key (a few cents per photo) and keeps each person\'s face the same.',
  phWait: 'New photos are on the way…', phCached: '{n} photos saved on this phone', phClear: 'Clear saved AI photos',
});
Object.assign(STR.ar, {
  enhOpt: 'تحسين صور الذكاء الاصطناعي', enhHint: 'بيوضّح الصور يلي بيعملها الذكاء الاصطناعي وبيشيل شريط العلامة المائية.',
  phEngine: 'صور الذكاء الاصطناعي', phFree: 'مجاني', phBest: 'أعلى جودة', phHint: 'الصور المجانية بتجي وحدة وحدة (تقريباً وحدة كل ٤٥ ثانية). "أعلى جودة" بيستعمل نموذج صور عن طريق مفتاح OpenRouter تبعك (كم سنت للصورة) وبيخلي وجه كل بنت نفسه.',
  phWait: 'في صور جديدة عم تجهز…', phCached: '{n} صورة محفوظة على التلفون', phClear: 'مسح صور الذكاء الاصطناعي المحفوظة',
});

const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const Gen = {
  idx: {}, order: [], mem: {}, want0: {}, queue: [], failed: {}, busy: 0, lastNet: 0, loading: {}, MAX: 260,
  isGen: (u) => typeof u === 'string' && u.startsWith('https://image.pollinations.ai/'),
  key: (u) => 'g:' + hashN(u).toString(36) + '-' + hashN(u.split('').reverse().join('')).toString(36),
  async init() {
    const saved = await Store.get('genidx', null);
    if (saved && Array.isArray(saved.order)) { Gen.order = saved.order; Gen.order.forEach((u) => { Gen.idx[u] = Gen.key(u); }); }
  },
  saveIdx: () => Store.set('genidx', { order: Gen.order }),
  /* a URL ready to show right now, or '' (and the photo gets queued) */
  ready(u) {
    if (!Gen.isGen(u)) return u;
    if (Gen.mem[u]) return Gen.mem[u];
    Gen.want(u); return '';
  },
  /* HTML attributes for an <img> of this photo */
  imgAttrs(u) {
    const r = Gen.ready(u);
    return r ? `src="${esc(r)}"` : `src="${BLANK}" data-gen="${esc(u)}"`;
  },
  want(u) {
    if (Gen.mem[u] || Gen.loading[u] || Gen.failed[u] > 3) return;
    if (Gen.idx[u]) { Gen.loading[u] = true; Gen.fromStore(u).finally(() => { delete Gen.loading[u]; }); return; }
    if (!Gen.want0[u]) { Gen.want0[u] = true; Gen.queue.push(u); }
    else { const i = Gen.queue.indexOf(u); if (i >= 0) { Gen.queue.splice(i, 1); Gen.queue.push(u); } } // seen again: move to the front
    clearTimeout(Gen.tm); Gen.tm = setTimeout(() => Gen.pump(), 50);
  },
  async fromStore(u) {
    const d = await Store.get(Gen.idx[u], null);
    if (!d) { delete Gen.idx[u]; Gen.order = Gen.order.filter((x) => x !== u); Gen.want(u); return; }
    const b = await (await fetch(d)).blob(); Gen.mem[u] = URL.createObjectURL(b); Gen.swap(u);
  },
  best: () => S && S.settings.photoEngine === 'best' && !!S.settings.apiKey,
  pump() {
    clearTimeout(Gen.tm);
    if (!Gen.queue.length || Gen.busy >= (Gen.best() ? 2 : 1)) return;
    const gap = Gen.best() ? 0 : 46000 - (Date.now() - Gen.lastNet);
    if (gap > 0) { Gen.tm = setTimeout(() => Gen.pump(), gap); return; }
    // the newest request that is on screen right now goes first
    let i = -1;
    for (let k = Gen.queue.length - 1; k >= 0 && i < 0; k--) if (document.querySelector(`[data-gen="${CSS.escape(Gen.queue[k])}"]`)) i = k;
    const v = Gen.queue.splice(i < 0 ? Gen.queue.length - 1 : i, 1)[0];
    Gen.busy++;
    Gen.make(v).then((ok) => {
      if (ok === 'limit') { Gen.limits = (Gen.limits || 0) + 1; Gen.queue.push(v); return; } // the free service is busy: same photo, next turn
      if (!ok) { Gen.failed[v] = (Gen.failed[v] || 0) + 1; if (Gen.failed[v] <= 3) Gen.queue.push(v); else Gen.giveUp(v); }
    }).catch(() => { Gen.failed[v] = (Gen.failed[v] || 0) + 1; if (Gen.failed[v] <= 3) Gen.queue.push(v); else Gen.giveUp(v); })
      .finally(() => { Gen.busy--; Gen.tm = setTimeout(() => Gen.pump(), 200); });
    if (Gen.best()) setTimeout(() => Gen.pump(), 300);
  },
  async make(u) {
    let data = null;
    if (Gen.best()) { try { data = await Gen.viaOpenRouter(u); } catch (e) { console.warn('photo model', e.message); } }
    if (!data) { Gen.lastNet = Date.now(); data = await Gen.viaFree(u); }
    if (data === 'limit') return 'limit';
    if (!data) return false;
    const b = await (await fetch(data)).blob();
    Gen.mem[u] = URL.createObjectURL(b); Gen.swap(u);
    const k = Gen.key(u); Gen.idx[u] = k; Gen.order = Gen.order.filter((x) => x !== u); Gen.order.push(u);
    try { await Store.set(k, data); } catch (e) { /* storage full: keep it in memory only */ }
    while (Gen.order.length > Gen.MAX) { const old = Gen.order.shift(); Store.del(Gen.idx[old]).catch(() => {}); delete Gen.idx[old]; }
    Gen.saveIdx();
    return true;
  },
  /* the free service: load with CORS, refuse the "limit reached" picture, then clean the photo up */
  viaFree(u) {
    return new Promise((res) => {
      const im = new Image(); im.crossOrigin = 'anonymous';
      const tm = setTimeout(() => { im.src = ''; res(null); }, 150000);
      im.onload = () => {
        clearTimeout(tm);
        try {
          const W0 = im.naturalWidth, H0 = im.naturalHeight;
          const probe = document.createElement('canvas'); probe.width = 60; probe.height = 75;
          const pc = probe.getContext('2d', { willReadFrequently: true }); pc.drawImage(im, 0, 0, 60, 75);
          if (Gen.isLimitPicture(pc.getImageData(0, 0, 60, 75).data, 60, 75)) { res('limit'); return; }
          const cropH = Math.round(H0 * 0.955); // the watermark strip along the bottom edge
          const sc = Math.min(1.5, 1440 / W0), w = Math.round(W0 * sc), h = Math.round(cropH * sc);
          const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
          const ctx = cv.getContext('2d', { willReadFrequently: true }); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(im, 0, 0, W0, cropH, 0, 0, w, h);
          if (S.settings.enhance !== false) { const id = ctx.getImageData(0, 0, w, h); adjustPixels(id.data, w, h, { sharpen: 34, structure: 12, contrast: 5, saturation: 5 }); ctx.putImageData(id, 0, 0); }
          res(cv.toDataURL('image/jpeg', 0.88));
        } catch (e) { res(null); }
      };
      im.onerror = () => { clearTimeout(tm); res(null); };
      im.src = u + (Gen.failed[u] ? '&_r=' + Gen.failed[u] : '');
    });
  },
  /* the "limit reached" picture has plain cream bands across the top and the bottom */
  isLimitPicture(d, w, h) {
    const band = (y0, y1) => { let n = 0, s = [0, 0, 0], s2 = 0; for (let y = y0; y < y1; y++) for (let x = 0; x < w; x++) { const k = (y * w + x) * 4; s[0] += d[k]; s[1] += d[k + 1]; s[2] += d[k + 2]; s2 += d[k] * d[k]; n++; }
      const m = s.map((v) => v / n); return { m, sd: Math.sqrt(Math.max(0, s2 / n - m[0] * m[0])) }; };
    const top = band(0, Math.round(h * 0.12)), bot = band(Math.round(h * 0.94), h);
    const plain = (b) => b.sd < 4 && b.m[0] > 225 && b.m[1] > 220 && b.m[2] > 200;
    return plain(top) && plain(bot) && Math.abs(top.m[0] - bot.m[0]) < 8;
  },
  /* "Best quality": an image model through OpenRouter, with her profile photo as the face reference */
  async viaOpenRouter(u) {
    const q = new URL(u), prompt = decodeURIComponent(q.pathname.replace(/^\/prompt\//, ''));
    const w = +q.searchParams.get('width') || 1080, h = +q.searchParams.get('height') || 1350, r = w / h;
    const ratios = [['1:1', 1], ['4:5', 0.8], ['3:4', 0.75], ['2:3', 0.667], ['9:16', 0.5625], ['5:4', 1.25], ['4:3', 1.333], ['16:9', 1.778]];
    const ar = ratios.reduce((a, b) => (Math.abs(b[1] - r) < Math.abs(a[1] - r) ? b : a))[0];
    const nm = (prompt.match(/young woman ([^:]+):/) || [])[1];
    const c = nm && S.chars.find((x) => x.name === nm.trim());
    const content = [{ type: 'text', text: `Create a realistic, natural-looking photo (aspect ratio ${ar}). ${prompt}. She is fully clothed in modest clothing that covers her shoulders and chest. No text, no watermark, no borders.${c ? ' Use the attached photo as the reference for her face, hair and skin so she looks like exactly the same person.' : ''}` }];
    if (c) { const ref = await Gen.refPhoto(c); if (ref) content.push({ type: 'image_url', image_url: { url: ref } }); }
    let last = null;
    for (const model of [S.settings.imageModel || 'google/gemini-2.5-flash-image', 'google/gemini-2.5-flash-image-preview']) {
      const body = JSON.stringify({ model, messages: [{ role: 'user', content }], modalities: ['image', 'text'], image_config: { aspect_ratio: ar } });
      const res = await httpPost('https://openrouter.ai/api/v1/chat/completions', { Authorization: 'Bearer ' + S.settings.apiKey, 'Content-Type': 'application/json', 'X-Title': 'Sada' }, body, 120000);
      if (res.status >= 400) { last = new Error('HTTP ' + res.status); if (res.status === 400 || res.status === 404) continue; throw last; }
      const j = JSON.parse(res.text), msg = (j.choices && j.choices[0] && j.choices[0].message) || {};
      let url = msg.images && msg.images[0] && (msg.images[0].image_url ? msg.images[0].image_url.url : msg.images[0].url);
      if (!url && Array.isArray(msg.content)) { const part = msg.content.find((p) => p && (p.image_url || p.type === 'image_url')); url = part && part.image_url && part.image_url.url; }
      if (!url && typeof msg.content === 'string') url = (msg.content.match(/data:image\/[a-z]+;base64,[A-Za-z0-9+/=]+/) || [])[0];
      if (url) return await Gen.shrink(url);
      last = new Error('no image');
    }
    throw last || new Error('no image');
  },
  async refPhoto(c) {
    const src = typeof STARTER !== 'undefined' && STARTER[c.id] ? `media/a/${c.id}.jpg` : c.avatar ? Media.url(c.avatar) : '';
    if (!src) return '';
    let from = src;
    // inside the iPhone app a bundled picture would taint the canvas, so ask the app for its bytes
    if (/^media\//.test(src) && Native.has('file')) { try { from = await window.webkit.messageHandlers.file.postMessage(src); } catch (e) { /* keep the path */ } }
    try { return await Gen.shrink(from, 640); } catch (e) { return ''; }
  },
  shrink(src, maxW = 1080) {
    return new Promise((res, rej) => {
      const im = new Image(); im.crossOrigin = 'anonymous';
      im.onload = () => { try { const s = Math.min(1, maxW / im.naturalWidth), cv = document.createElement('canvas'); cv.width = Math.round(im.naturalWidth * s); cv.height = Math.round(im.naturalHeight * s); const x = cv.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, cv.width, cv.height); res(cv.toDataURL('image/jpeg', 0.9)); } catch (e) { rej(e); } };
      im.onerror = () => rej(new Error('img')); im.src = src;
    });
  },
  swap(u) {
    const url = Gen.mem[u]; if (!url) return;
    document.querySelectorAll(`[data-gen="${CSS.escape(u)}"]`).forEach((el) => {
      el.removeAttribute('data-gen');
      if (el.tagName === 'IMG') { el.classList.remove('ok'); el.src = url; } else el.style.backgroundImage = `url('${url}')`;
    });
  },
  giveUp(u) { document.querySelectorAll(`img[data-gen="${CSS.escape(u)}"]`).forEach((el) => { el.classList.add('bad'); }); },
  async clear() { for (const u of Gen.order) Store.del(Gen.idx[u]).catch(() => {}); Gen.order = []; Gen.idx = {}; await Gen.saveIdx(); },
};
/* background-image for an AI photo (stories, calls): ready URL, or nothing yet */
function genBg(u) { if (!Gen.isGen(u)) return `background-image:url('${esc(typeof thumbOf === 'function' ? thumbOf(u) : u)}')`; const r = Gen.ready(u); return r ? `background-image:url('${esc(r)}')` : ''; }
function genBgAttr(u) { return Gen.isGen(u) && !Gen.mem[u] ? `data-gen="${esc(u)}"` : ''; }

Object.assign(ACTS, {
  genClear: async () => { await Gen.clear(); toast(t('saved2'), 1200); render(true); },
});
