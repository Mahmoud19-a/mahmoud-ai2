'use strict';
/* Profile QR code, hidden words, muted accounts, take-a-break reminders, story text colours. */

Object.assign(STR.en, {
  qr_title: 'QR code', qr_hint: 'People can scan this to see your profile', qr_copy: 'Copy link', qr_share: 'Share profile', qr_copied: 'Link copied', qr_color: 'Colour',
  hw_title: 'Hidden words', hw_hint: 'Comments with these words or emojis are hidden from your posts and from the posts you see.', hw_add: 'Add words', hw_ph: 'Word or emoji…', hw_none: 'No hidden words yet',
  hw_toggle: 'Hide comments', hw_count: '{n} words',
  mu_title: 'Muted accounts', mu_none: "You haven't muted anyone", mu_sub: 'Muted accounts don\'t show up in your feed or stories. They won\'t know you muted them.', mu_un: 'Unmute',
  tb_title: 'Time management', tb_break: 'Take a break reminders', tb_hint: 'Get a reminder to take a break after you\'ve been on Sada for this long.', tb_off: 'Off', tb_min: '{n} min',
  tb_q: 'Time to take a break?', tb_sub: 'You\'ve been on Sada for a while. Look up, stretch, drink some water. Everything will still be here when you come back.', tb_ok: 'OK', tb_snooze: 'Remind me in 10 min',
  tb_daily: 'Daily limit', tb_today: 'Today', tb_limitQ: 'You\'ve reached your daily limit', tb_limitSub: 'You set a daily limit for Sada. You can change it any time in settings.',
});
Object.assign(STR.ar, {
  qr_title: 'رمز QR', qr_hint: 'الناس بيقدروا يمسحوه ليشوفوا حسابك', qr_copy: 'نسخ الرابط', qr_share: 'مشاركة الحساب', qr_copied: 'انتسخ الرابط', qr_color: 'اللون',
  hw_title: 'الكلمات المخفية', hw_hint: 'التعليقات يلي فيها هالكلمات أو الإيموجي بتنخفى من منشوراتك ومن المنشورات يلي بتشوفها.', hw_add: 'إضافة كلمات', hw_ph: 'كلمة أو إيموجي…', hw_none: 'ما في كلمات مخفية لسا',
  hw_toggle: 'إخفاء التعليقات', hw_count: '{n} كلمات',
  mu_title: 'الحسابات المكتومة', mu_none: 'ما كتمت حدا لسا', mu_sub: 'الحسابات المكتومة ما بتطلع بصفحتك الرئيسية ولا بالقصص، وما رح يعرفوا إنك كتمتهم.', mu_un: 'إلغاء الكتم',
  tb_title: 'إدارة الوقت', tb_break: 'تذكير بأخذ استراحة', tb_hint: 'بيوصلك تذكير تاخد استراحة بعد ما تقضي هالوقت على صدى.', tb_off: 'مطفي', tb_min: '{n} دقيقة',
  tb_q: 'وقت الاستراحة؟', tb_sub: 'صرلك فترة على صدى. ارفع راسك، تمطّى، واشرب مي. كلشي رح يضل هون لما ترجع.', tb_ok: 'تمام', tb_snooze: 'ذكّرني بعد ١٠ دقايق',
  tb_daily: 'الحد اليومي', tb_today: 'اليوم', tb_limitQ: 'وصلت للحد اليومي', tb_limitSub: 'إنت حطيت حد يومي لصدى. فيك تغيّره أي وقت من الإعدادات.',
});

/* ================= QR code (byte mode, error correction M, versions 1-10) ================= */
const QR = (() => {
  const ECC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26], BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
  const rawModules = (v) => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; } return r; };
  const dataCodewords = (v) => Math.floor(rawModules(v) / 8) - ECC[v] * BLOCKS[v];
  const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z; };
  const divisor = (deg) => { const r = new Array(deg).fill(0); r[deg - 1] = 1; let root = 1; for (let i = 0; i < deg; i++) { for (let j = 0; j < deg; j++) { r[j] = mul(r[j], root); if (j + 1 < deg) r[j] ^= r[j + 1]; } root = mul(root, 2); } return r; };
  const remainder = (data, div) => { const r = div.map(() => 0); for (const b of data) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= mul(c, f); }); } return r; };
  const bit = (x, i) => ((x >>> i) & 1) !== 0;
  function encode(text) {
    const bytes = [...new TextEncoder().encode(text)];
    let v = 1; for (; v <= 10; v++) { if (4 + (v < 10 ? 8 : 16) + bytes.length * 8 <= dataCodewords(v) * 8) break; }
    if (v > 10) throw new Error('too long');
    const bits = []; const put = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    put(4, 4); put(bytes.length, v < 10 ? 8 : 16); bytes.forEach((b) => put(b, 8));
    const cap = dataCodewords(v) * 8;
    put(0, Math.min(4, cap - bits.length)); put(0, (8 - (bits.length % 8)) % 8);
    for (let pad = 0xec; bits.length < cap; pad ^= 0xec ^ 0x11) put(pad, 8);
    const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
    // split into blocks, add error correction, interleave
    const nb = BLOCKS[v], el = ECC[v], raw = Math.floor(rawModules(v) / 8), nShort = nb - (raw % nb), shortLen = Math.floor(raw / nb), div = divisor(el);
    const blocks = []; for (let i = 0, k = 0; i < nb; i++) { const d = data.slice(k, k + shortLen - el + (i < nShort ? 0 : 1)); k += d.length; const e = remainder(d, div); if (i < nShort) d.push(0); blocks.push(d.concat(e)); }
    const all = []; for (let i = 0; i < blocks[0].length; i++) blocks.forEach((b, j) => { if (i !== shortLen - el || j >= nShort) all.push(b[i]); });
    // matrix
    const size = v * 4 + 17, M = Array.from({ length: size }, () => new Array(size).fill(false)), F = Array.from({ length: size }, () => new Array(size).fill(false));
    const set = (x, y, d) => { M[y][x] = d; F[y][x] = true; };
    for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    const finder = (cx, cy) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy; if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, d !== 2 && d !== 4); } };
    finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
    if (v >= 2) {
      const n = Math.floor(v / 7) + 2, step = Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2, pos = [6];
      for (let p = size - 7; pos.length < n; p -= step) pos.splice(1, 0, p);
      pos.forEach((a, i) => pos.forEach((b, j) => { if ((i === 0 && j === 0) || (i === 0 && j === n - 1) || (i === n - 1 && j === 0)) return; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(a + dx, b + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }));
    }
    const format = (mask) => {
      const d = (0 << 3) | mask; let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      const b = ((d << 10) | r) ^ 0x5412;
      for (let i = 0; i <= 5; i++) set(8, i, bit(b, i));
      set(8, 7, bit(b, 6)); set(8, 8, bit(b, 7)); set(7, 8, bit(b, 8));
      for (let i = 9; i < 15; i++) set(14 - i, 8, bit(b, i));
      for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(b, i));
      for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(b, i));
      set(8, size - 8, true);
    };
    format(0);
    if (v >= 7) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25); const b = (v << 12) | r; for (let i = 0; i < 18; i++) { const c = bit(b, i), a = size - 11 + (i % 3), bb = Math.floor(i / 3); set(a, bb, c); set(bb, a, c); } }
    let i = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) for (let j = 0; j < 2; j++) {
        const x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - vert : vert;
        if (!F[y][x] && i < all.length * 8) { M[y][x] = bit(all[i >>> 3], 7 - (i & 7)); i++; }
      }
    }
    // pick the mask with the lowest penalty
    const masks = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
      (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0, (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0];
    const apply = (m) => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!F[y][x] && masks[m](x, y)) M[y][x] = !M[y][x]; };
    const penalty = () => {
      let p = 0, dark = 0;
      for (let k = 0; k < 2; k++) for (let a = 0; a < size; a++) { let run = 1; for (let b = 1; b < size; b++) { const c0 = k ? M[b - 1][a] : M[a][b - 1], c1 = k ? M[b][a] : M[a][b]; if (c0 === c1) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; } }
      for (let y = 0; y < size - 1; y++) for (let x = 0; x < size - 1; x++) { const c = M[y][x]; if (c === M[y][x + 1] && c === M[y + 1][x] && c === M[y + 1][x + 1]) p += 3; }
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (M[y][x]) dark++;
      return p + Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)) * 10;
    };
    let best = 0, bestP = Infinity;
    for (let m = 0; m < 8; m++) { apply(m); format(m); const p = penalty(); if (p < bestP) { bestP = p; best = m; } apply(m); }
    apply(best); format(best);
    return M;
  }
  function svg(text, { color = '#0d9488', color2 = '#6366f1', px = 8 } = {}) {
    const M = encode(text), n = M.length, q = 2, W = (n + q * 2) * px;
    let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (M[y][x]) d += `M${(x + q) * px},${(y + q) * px}h${px}v${px}h-${px}z`;
    const gid = 'qg' + hashN(text + color);
    return `<svg class="qr-svg" viewBox="0 0 ${W} ${W}" width="100%" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${color}"/><stop offset="1" stop-color="${color2}"/></linearGradient></defs><rect width="${W}" height="${W}" fill="#fff"/><path d="${d}" fill="url(#${gid})"/></svg>`;
  }
  return { encode, svg };
})();
const QR_COLORS = [['#0d9488', '#6366f1'], ['#db2777', '#f59e0b'], ['#7c3aed', '#2563eb'], ['#16a34a', '#0891b2'], ['#111111', '#444444']];
const profileLink = () => `https://mahmoud19-a.github.io/mahmoud-ai2/sada/#@${S.me.handle}`;
function qrSheet() {
  const k = (S.qrColor || 0) % QR_COLORS.length, [c1, c2] = QR_COLORS[k];
  sheet(`<div class="qr-wrap" style="--q1:${c1};--q2:${c2}"><div class="qr-card">${QR.svg(profileLink(), { color: c1, color2: c2 })}<b dir="ltr">@${esc(S.me.handle)}</b></div>
    <button class="qr-col" data-act="qrColor">${icon('palette', 18)} ${t('qr_color')}</button><p>${t('qr_hint')}</p></div>
    <div class="menu">${menuRow('qrShare', 'share', t('qr_share'))}${menuRow('qrCopy', 'link', t('qr_copy'))}</div>`, null, { cls: 'tall qrsheet' });
}

/* ================= hidden words ================= */
function hiddenHit(text) {
  if (!S.settings.hideComments || !(S.hiddenWords || []).length) return false;
  const s = String(text || '').toLowerCase();
  return S.hiddenWords.some((w) => w && s.includes(w.toLowerCase()));
}
V.hiddenWords = () => ({
  head: head(t('hw_title')),
  html: `<div class="menu">${stog('hideComments', 'eye-off', t('hw_toggle'), !!S.settings.hideComments, t('hw_hint'))}</div>
    <div class="sec-h"><b>${t('hw_add')}</b></div>
    <div class="hw-add"><input id="hwIn" class="gin" dir="auto" maxlength="30" placeholder="${t('hw_ph')}"><button class="btn accent" data-act="hwAdd">${t('ch_add')}</button></div>
    <div class="hw-list">${(S.hiddenWords || []).length ? S.hiddenWords.map((w, i) => `<span class="gchip hw">${esc(w)}<button data-act="hwRm" data-k="${i}" aria-label="${t('remove')}">${icon('x', 14)}</button></span>`).join('') : `<p class="muted pad small">${t('hw_none')}</p>`}</div>`,
  after(view) { bindSettings(view); const i = $('#hwIn'); if (i) i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); ACTS.hwAdd(); } }); },
});

/* ================= muted accounts ================= */
V.mutedList = () => ({
  head: head(t('mu_title')),
  html: `<p class="muted pad small">${t('mu_sub')}</p>${S.muted.length ? S.muted.filter(charById).map((id) => personRow(id, nameOf(id), `<button class="btn sm" data-act="unmuteAcc" data-id="${id}">${t('mu_un')}</button>`)).join('') : empty('volume-x', t('mu_none'))}`,
});

/* ================= take a break & daily limit ================= */
V.setTime = () => {
  const s = S.settings, today = S.activity[new Date().toISOString().slice(0, 10)] || 0;
  const opts = (key, vals) => chipsRow(key, [['0', t('tb_off')], ...vals.map((n) => [String(n), n >= 60 ? (n / 60) + t('h') : t('tb_min').replace('{n}', n)])], String(s[key] || 0));
  return {
    head: head(t('tb_title')),
    html: `<div class="act"><small class="muted">${t('tb_today')}</small><h2>${Math.floor(today / 3600) ? Math.floor(today / 3600) + t('h') + ' ' : ''}${Math.round((today % 3600) / 60)}${t('m')}</h2></div>
      <div class="sec-h"><b>${t('tb_break')}</b></div><p class="muted pad small">${t('tb_hint')}</p>${opts('breakMins', [10, 20, 30, 60])}
      <div class="sec-h"><b>${t('tb_daily')}</b></div>${opts('dailyMins', [15, 30, 60, 120, 180])}`,
  };
};
const Breaks = {
  since: Date.now(), snoozed: 0, limitShown: '',
  tick() {
    if (document.hidden || !S || !S.onboarded || $('#sheet') || (typeof Call !== 'undefined' && Call.id)) return;
    const s = S.settings, now = Date.now();
    if (+s.breakMins && now - this.since > +s.breakMins * 60000 && now > this.snoozed) { this.since = now; this.show(); return; }
    const key = new Date().toISOString().slice(0, 10);
    if (+s.dailyMins && (S.activity[key] || 0) > +s.dailyMins * 60 && this.limitShown !== key) { this.limitShown = key; this.show(true); }
  },
  show(limit = false) {
    sheet(`<div class="tb"><span class="tb-ic">${icon(limit ? 'clock' : 'sun', 40)}</span><b>${t(limit ? 'tb_limitQ' : 'tb_q')}</b><p class="muted">${t(limit ? 'tb_limitSub' : 'tb_sub')}</p>
      <button class="btn accent wide" data-act="closeSheet">${t('tb_ok')}</button>${limit ? '' : `<button class="btn wide" data-act="tbSnooze">${t('tb_snooze')}</button>`}</div>`);
  },
};
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - Breaks.hiddenAt > 5 * 60000) Breaks.since = Date.now(); if (document.hidden) Breaks.hiddenAt = Date.now(); });
Breaks.hiddenAt = Date.now();
setInterval(() => Breaks.tick(), 20000);

/* ================= story text colours ================= */
const ST_COLORS = ['#ffffff', '#000000', '#2dd4bf', '#facc15', '#f472b6', '#60a5fa', '#f87171', '#a78bfa'];
function capStyle(it) {
  const c = ST_COLORS[it.tc || 0] || '#fff';
  if (it.tbg) { const dark = ['#000000', '#a78bfa', '#60a5fa', '#f87171'].includes(c); return `background:${c};color:${c === '#ffffff' || !dark ? '#000' : '#fff'}`; }
  return (it.tc || 0) ? `color:${c};background:rgba(0,0,0,${c === '#000000' ? '0' : '.45'})${c === '#000000' ? ';text-shadow:0 0 6px rgba(255,255,255,.5)' : ''}` : '';
}
function stColorsHTML(c) {
  return `<div class="st-cols ${c.stText || c.stTxtOn ? '' : 'hidden'}"><button class="stc-bg ${c.stTbg ? 'on' : ''}" data-act="crStTbg" aria-label="background">A</button>${ST_COLORS.map((col, i) => `<button class="stc ${(c.stTc || 0) === i ? 'on' : ''}" style="background:${col}" data-act="crStTc" data-k="${i}" aria-label="colour"></button>`).join('')}</div>`;
}
function paintStText() {
  const c = App.create, ta = $('#stT'); if (!c || !ta) return;
  const st = capStyle({ tc: c.stTc, tbg: c.stTbg });
  ta.setAttribute('style', st || '');
  $$('.st-cols .stc').forEach((b, i) => b.classList.toggle('on', (c.stTc || 0) === i));
  const bg = $('.st-cols .stc-bg'); if (bg) bg.classList.toggle('on', !!c.stTbg);
}

Object.assign(ACTS, {
  qrColor: () => { S.qrColor = ((S.qrColor || 0) + 1) % QR_COLORS.length; save(); qrSheet(); },
  qrCopy: async () => { await copyText(profileLink()); closeSheet(); toast(t('qr_copied')); },
  qrShare: async () => { const url = profileLink(); if (navigator.share) { try { await navigator.share({ title: 'Sada', text: '@' + S.me.handle, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } } await copyText(url); closeSheet(); toast(t('qr_copied')); },
  hwAdd: () => { const i = $('#hwIn'); const w = i && i.value.trim(); if (!w) return; S.hiddenWords = S.hiddenWords || []; if (!S.hiddenWords.some((x) => x.toLowerCase() === w.toLowerCase())) S.hiddenWords.push(w); S.settings.hideComments = true; save(); render(true); const n = $('#hwIn'); if (n) n.focus(); },
  hwRm: (el) => { S.hiddenWords.splice(+el.dataset.k, 1); save(); render(true); },
  unmuteAcc: (el, id) => { S.muted = S.muted.filter((x) => x !== id); save(); render(true); toast(t('unmutedT').replace('{u}', handleOf(id)), 1600); },
  tbSnooze: () => { Breaks.snoozed = Date.now() + 10 * 60000; Breaks.since = Date.now() - (+S.settings.breakMins || 0) * 60000 + 10 * 60000; closeSheet(); },
  crStTc: (el) => { const c = App.create; if (!c) return; c.stTc = +el.dataset.k; paintStText(); },
  crStTbg: () => { const c = App.create; if (!c) return; c.stTbg = !c.stTbg; paintStText(); },
});
