'use strict';
/* Sada: state, navigation, shared components, events and start-up. Views are in views.js, stories in stories.js. */

let S = null;
const App = {
  replyTo: null, dmReply: null, dmTyping: {}, generating: false, onPhoto: null, form: {}, anim: null, tabIdx: null,
  feedN: 0, reelsMuted: null, expanded: {}, profTab: {}, exploreTopic: 'all', q: '', searchTab: 'accounts', create: null, showSugg: {},
};
const TAB_ORDER = ['home', 'explore', 'create', 'reels', 'profile'];
const nav = { stack: [{ v: 'home', p: {} }] };
const cur = () => nav.stack[nav.stack.length - 1];
const saveSoon = debounce(() => Store.set('state', S), 500);
function save() { saveSoon(); }
const DAY = 86400000;

function freshState() {
  const chars = SEED_CHARACTERS.map((c) => ({ ...c }));
  return {
    me: { name: '', handle: '', bio: '', interests: '', avatar: null, emoji: '🙂', link: '', note: '' },
    settings: {
      apiKey: '', model: DEFAULT_MODEL, charImages: true, lang: 'en', voiceMode: 'ai', aiVoice: '', voiceModel: 'openai/gpt-4o-audio-preview',
      autoVoice: false, voiceNotes: 'some', theme: 'dark', quality: 'high', private: false, push: true,
    },
    chars, followsByMe: chars.map((c) => c.id), followsMe: shuffle(chars).slice(0, 4).map((c) => c.id), deletedSeeds: [],
    posts: [], notifs: [], dms: {}, dmRead: {}, queue: [], lastFeedGen: 0, onboarded: false, auth: { accounts: [], user: null },
    stories: {}, storySeen: {}, storyLiked: {}, myStories: [], highlights: [], requests: [], recent: [], activity: {}, hiddenSugg: [], starterFor: {}, muted: [], drafts: [], closeFriends: [], collections: [], blocked: [], pollVotes: {}, groups: {}, pinnedChats: [], mutedChats: [], chatTheme: {}, hiddenWords: [],
  };
}

/* ---------- people ---------- */
function avatarURL(c) {
  if (typeof STARTER !== 'undefined' && STARTER[c.id]) return `media/a/${c.id}.jpg`;
  if (c.avatar) return Media.url(c.avatar);
  const prompt = c.look ? `close-up portrait photo of the same young woman ${c.name}: ${c.look}, smiling selfie, face in sharp focus, fully clothed, modest clothing, safe for work, realistic photo, beautiful detailed face, candid iphone photo`
    : `candid instagram profile picture of ${c.name}, ${c.bio}, natural light, iphone photo, modest clothing`;
  return `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=512&height=560&nologo=true&model=sana&seed=${c.seed || hashN(c.id) % 100000}`;
}
function avatar(id, size = 42, opts = {}) {
  const st = `width:${size}px;height:${size}px;font-size:${Math.round(size * 0.48)}px`;
  let inner;
  if (id === 'me') {
    inner = S.me.avatar ? `<span class="av" style="${st}"><img src="${Media.url(S.me.avatar)}" alt=""></span>` : `<span class="av" style="${st};background:var(--accent)">${esc(S.me.emoji || '🙂')}</span>`;
  } else {
    const c = charById(id) || { id: '?', emoji: '❔', color: '#555', name: '?' };
    const au = c.id !== '?' ? avatarURL(c) : '';
    const img = au ? `<img ${Gen.isGen(au) ? Gen.imgAttrs(au) : `src="${au}"`} alt="" loading="lazy" onerror="this.remove()">` : '';
    inner = `<span class="av" style="${st};background:${esc(c.color)}">${esc(c.emoji)}${img}</span>`;
  }
  if (opts.ring === false) return inner;
  const ring = opts.ring || storyRing(id);
  return ring ? `<span class="ring ${ring}">${inner}</span>` : inner;
}
const nameOf = (id) => (id === 'me' ? S.me.name || t('you') : (charById(id) || { name: '?' }).name);
const handleOf = (id) => (id === 'me' ? S.me.handle : (charById(id) || { handle: '?' }).handle);
const tick = (id) => (id !== 'me' && (charById(id) || {}).verified ? `<span class="vf">${icon('badge-check', 14, 2.4)}</span>` : '');
const followers = (c) => 800 + (hashN(c.handle) % 48000) + (c.verified ? 120000 + (hashN(c.name) % 900000) : 0) + (S.followsByMe.includes(c.id) ? 1 : 0);
const followingN = (c) => 150 + (hashN(c.handle + 'f') % 900) + (S.followsMe.includes(c.id) ? 1 : 0);
const isFollowing = (id) => S.followsByMe.includes(id);
const activeTxt = (id) => { const h = (hashN(id) + new Date().getHours()) % 7; return h < 2 ? t('activeNow') : t('activeAgo').replace('{n}', h + t('h')); };

/* ---------- photos ---------- */
const imgW = () => (S.settings.quality === 'low' ? 640 : 1080);
function genURL(c, prompt, k = 0, w = imgW(), aspect = 1.25) {
  const full = c && c.look ? `upper body photo of the same young woman ${c.name}: ${c.look}, ${prompt}, face clearly visible and in focus, fully clothed, modest clothing, safe for work, realistic photo, beautiful detailed face, natural skin texture, sharp focus, candid iphone photo, instagram` : prompt;
  const seed = (c && c.seed ? c.seed : 1000) + k;
  return `https://image.pollinations.ai/prompt/${encodeURIComponent(full)}?width=${w}&height=${Math.round(w * aspect)}&nologo=true&model=sana&seed=${seed}`;
}
/* every photo of a post, as URLs */
function postPhotos(p) {
  if (p.media && p.media.length) return p.media.map((m) => Media.url(m)).filter(Boolean);
  if (p.image) return [Media.url(p.image)].filter(Boolean);
  if (p.photos && p.photos.length) return p.photos;
  if (p.photo) return [p.photo];
  const prompts = p.imgs && p.imgs.length ? p.imgs : p.imgPrompt ? [p.imgPrompt] : [];
  if (!prompts.length || !S.settings.charImages) return [];
  const c = charById(p.author);
  return prompts.map((pr, k) => genURL(c, pr, hashN(p.id) % 7 + k * 11));
}
const hasPhoto = (p) => postPhotos(p).length > 0;
/* an <img> that fades in, retries once, and gives up quietly */
function img(src, cls = '', extra = '') {
  const at = Gen.isGen(src) ? Gen.imgAttrs(src) : `src="${esc(src)}"`;
  return `<img class="im ${cls}" ${at} alt="" loading="lazy" decoding="async" onload="this.classList.add('ok')" onerror="imgErr(this)" ${extra}>`;
}
function imgErr(el) {
  if (!el.dataset.retry && /^https:/.test(el.src)) { el.dataset.retry = 1; const s = el.src; setTimeout(() => { el.src = s + (s.includes('?') ? '&' : '?') + 'r=1'; }, 2500); return; }
  el.classList.add('bad');
}
const GRADS = [['#1e3a8a', '#9333ea'], ['#0f766e', '#22d3ee'], ['#9a3412', '#f59e0b'], ['#831843', '#f43f5e'], ['#14532d', '#84cc16'], ['#312e81', '#ec4899']];
const FILTERS = [['normal', 'Normal'], ['warm', 'Warm'], ['cool', 'Cool'], ['vivid', 'Vivid'], ['fade', 'Fade'], ['mono', 'Mono'], ['noir', 'Noir'], ['dream', 'Dream'], ['retro', 'Retro']];

/* ---------- stories (data) ---------- */
function storyItems(id) {
  const now = Date.now();
  if (id === 'me') return S.myStories.filter((s) => now - s.at < DAY).map((s) => ({ id: s.id, src: Media.url(s.media), text: s.text, at: s.at, filter: s.filter, mine: true, cf: !!s.cf, poll: s.poll || null, tc: s.tc || 0, tbg: !!s.tbg, ask: s.ask || null }));
  const c = charById(id); if (!c) return [];
  const own = (S.stories[id] || []).filter((s) => now - s.at < DAY).map((s) => ({ id: s.id, src: s.photo || genURL(c, s.prompt, 40 + (s.seed || 1), imgW(), 16 / 9), text: s.text, at: s.at, cf: cfStory(id, s.id), poll: charPoll(id, s.id), slider: charSlider(id, s.id), ask: charAsk(id, s.id), quiz: charQuiz(id, s.id), cd: charCountdown(id, s.id, s.at) }));
  const posts = S.posts.filter((p) => p.author === id && now - p.at < DAY && hasPhoto(p)).map((p) => ({ id: 'p' + p.id, src: postPhotos(p)[0], text: '', at: p.at, post: p.id }));
  const all = [...own, ...posts].sort((a, b) => a.at - b.at);
  if (!all.length && isFollowing(id)) {
    const last = S.posts.find((p) => p.author === id && hasPhoto(p));
    if (last) return [{ id: 'p' + last.id, src: postPhotos(last)[0], text: '', at: last.at, post: last.id }];
  }
  return all;
}
const storySeenAll = (id) => { const it = storyItems(id); return it.length && it.every((x) => (S.storySeen[id] || []).includes(x.id)); };
function storyRing(id) {
  const it = storyItems(id); if (!it.length) return '';
  if (storySeenAll(id)) return 'seen';
  const seen = S.storySeen[id] || [];
  return it.some((x) => x.cf && !seen.includes(x.id)) ? 'cf' : 'new';
}
/* people you chat with a lot, who follow you back, sometimes share a story with their close friends: you */
const cfStory = (id, sid) => S.followsMe.includes(id) && (S.dms[id] || []).length >= 4 && hashN(String(sid)) % 3 === 0;
function storyUsers() {
  const ids = S.followsByMe.filter((id) => charById(id) && storyItems(id).length && !S.muted.includes(id) && !isBlocked(id) && id !== liveNow());
  return ids.sort((a, b) => (storySeenAll(a) - storySeenAll(b)) || (Math.max(...storyItems(b).map((x) => x.at)) - Math.max(...storyItems(a).map((x) => x.at)))).slice(0, 30);
}

/* ---------- header, tabs, render ---------- */
const STATIC_VIEWS = new Set(['closeFriends', 'settings', 'setAccount', 'setAI', 'setVoice', 'setDisplay', 'setPrivacy', 'editProfile', 'createChar', 'onboard', 'create', 'search']);
function head(title, { back = true, right = '', left = '', cls = '' } = {}) {
  return `<div class="hd ${cls}">${back ? `<button class="ib flip" data-act="back" aria-label="${t('back')}">${icon('arrow-left', 24)}</button>` : left}<h1>${title}</h1>${right ? `<div class="hd-r">${right}</div>` : ''}</div>`;
}
function render(force = false) {
  if (!S) return;
  if (!S.onboarded && cur().v !== 'onboard') nav.stack = [{ v: 'onboard', p: {} }];
  const { v, p } = cur();
  if (v !== 'reels') Music.stop();
  const view = $('#view'), anim = App.anim;
  if (!force && STATIC_VIEWS.has(v)) { renderTabs(); return; }
  const keep = {}; $$('[data-keep]', view).forEach((el) => { keep[el.dataset.keep] = el.value; });
  const key = v + JSON.stringify(p), sameView = render.last === key, top = view.scrollTop;
  const nearBottom = view.scrollHeight - view.scrollTop - view.clientHeight < 120;
  if (!sameView && render.last && render.last.startsWith('home')) App.homeTop = top;
  const r = V[v](p || {});
  $('#top').innerHTML = r.head || '';
  $('#top').classList.toggle('hidden', !r.head);
  $('#app').classList.toggle('no-top', !r.head);
  $('#app').classList.toggle('full', !!r.full);
  view.className = 'view' + (r.cls ? ' ' + r.cls : '');
  view.innerHTML = r.html;
  if (App.anim) { void view.offsetWidth; view.classList.add(App.anim); App.anim = null; }
  $$('[data-keep]', view).forEach((el) => { if (keep[el.dataset.keep] != null) el.value = keep[el.dataset.keep]; });
  if (force || !sameView) renderBar(r.bar);
  if (sameView && !App.toTop) view.scrollTop = ((v === 'dm' || v === 'group') && nearBottom) ? view.scrollHeight : top;
  else view.scrollTop = (v === 'dm' || v === 'group') ? view.scrollHeight : (v === 'home' && anim === 'in-pop' && App.homeTop && !App.toTop) ? App.homeTop : 0;
  render.last = key; App.toTop = false;
  const tabsOn = !(r.tabs === false || !!r.bar);
  $('#tabs').classList.toggle('hidden', !tabsOn);
  $('#app').classList.toggle('tabs-on', tabsOn);
  renderTabs();
  if (r.after) r.after(view);
  watchMore();
  if (v === 'notifs' && S.notifs.some((n) => !n.read)) setTimeout(() => { S.notifs.forEach((n) => { n.read = true; }); save(); updateBadges(); }, 1500);
}
function renderTabs() {
  const v = nav.stack[0].v;
  const b = (id, ic) => `<button class="tab ${v === id ? 'on' : ''}" data-act="tab" data-v="${id}" aria-label="${t(id)}">${ic}</button>`;
  const me = `<span class="tab-me ${v === 'profile' ? 'on' : ''}">${avatar('me', 26, { ring: false })}</span>`;
  $('#tabs').innerHTML = '<span class="ind"><i></i></span>' + b('home', icon(v === 'home' ? 'house-on' : 'house', 25, 2)) + b('explore', icon('search', 25, v === 'explore' ? 2.8 : 2))
    + `<button class="tab" data-act="tab" data-v="create" aria-label="${t('post')}">${icon('square-plus', 25)}</button>`
    + b('reels', icon('clapperboard', 25, v === 'reels' ? 2.5 : 2)) + `<button class="tab" data-act="tab" data-v="profile" aria-label="${t('profile')}">${me}</button>`;
  const ind = $('#tabs .ind'), blob = $('i', ind), idx = TAB_ORDER.indexOf(v);
  ind.style.opacity = idx < 0 ? '0' : '';
  if (idx < 0) return;
  const prev = App.tabIdx == null ? idx : App.tabIdx;
  ind.style.transition = 'none'; ind.style.setProperty('--i', prev); void ind.offsetWidth;
  ind.style.transition = ''; ind.style.setProperty('--i', idx);
  if (prev !== idx) { blob.classList.remove('jelly'); void blob.offsetWidth; blob.classList.add('jelly'); }
  App.tabIdx = idx;
}
function updateBadges() {
  const n = S.notifs.filter((x) => !x.read).length, d = Object.keys(S.dms).filter((k) => dmUnread(k) && !isChatMuted(k)).length + Object.keys(S.groups || {}).filter((k) => grpUnread(k) && !isChatMuted(k)).length;
  $$('[data-badge="notifs"]').forEach((el) => { el.textContent = n > 99 ? '99+' : n; el.classList.toggle('hidden', !n); });
  $$('[data-badge="dms"]').forEach((el) => { el.textContent = d; el.classList.toggle('hidden', !d); });
}
/* drag your finger along the glass bar to slide the bubble between tabs */
function bindTabDrag() {
  const bar = $('#tabs'); let drag = null;
  const at = (x) => { const r = bar.getBoundingClientRect(), w = (r.width - 8) / 5; return Math.max(0, Math.min(4, (x - r.left - 4) / w - 0.5)); };
  bar.addEventListener('touchstart', (e) => { drag = { x0: e.touches[0].clientX, moved: false }; }, { passive: true });
  bar.addEventListener('touchmove', (e) => {
    if (!drag) return; const x = e.touches[0].clientX;
    if (!drag.moved && Math.abs(x - drag.x0) < 10) return;
    drag.moved = true; const ind = $('#tabs .ind'); ind.classList.add('drag'); ind.style.setProperty('--i', at(x).toFixed(3));
  }, { passive: true });
  bar.addEventListener('touchend', (e) => {
    if (!drag) return; const d = drag; drag = null; const ind = $('#tabs .ind'); ind.classList.remove('drag');
    if (!d.moved) return;
    if (e.cancelable) e.preventDefault();
    const cur0 = TAB_ORDER.indexOf(nav.stack[0].v);
    let k = Math.round(at(e.changedTouches[0].clientX));
    if (TAB_ORDER[k] === 'create') k = k > cur0 ? 3 : 1;
    if (k === cur0) { ind.style.setProperty('--i', cur0); return; }
    tab(TAB_ORDER[k]);
  });
}
function renderBar(kind) {
  let bar = $('#bar');
  if (!kind) { if (bar) bar.remove(); return; }
  if (!bar) { bar = document.createElement('div'); bar.id = 'bar'; bar.className = 'bar'; $('#app').insertBefore(bar, $('#tabs')); }
  bar.innerHTML = BARS[kind]();
  bar.style.paddingBottom = `calc(8px + var(--sab))`;
}
function go(v, p = {}) { Voice.stop(); App.replyTo = null; App.dmReply = null; nav.stack.push({ v, p }); App.anim = 'in-push'; render(true); }
function back() { Voice.stop(); App.replyTo = null; App.dmReply = null; if (nav.stack.length > 1) { nav.stack.pop(); App.anim = 'in-pop'; } render(true); }
function tab(v) {
  if (v === 'create') { startCreate('post'); return; }
  Voice.stop(); App.replyTo = null;
  const from = TAB_ORDER.indexOf(nav.stack[0].v), to = TAB_ORDER.indexOf(v);
  if (from === to && nav.stack.length === 1) { $('#view').scrollTo({ top: 0, behavior: 'smooth' }); return; } // tap again = back to top
  App.anim = nav.stack.length > 1 ? 'in-pop' : to > from ? 'in-r' : 'in-l';
  nav.stack = [{ v, p: {} }]; App.feedN = 0; render(true);
}

/* ---------- bottom sheets ---------- */
function sheet(html, onOpen, { cls = '' } = {}) {
  closeSheet(true);
  const d = document.createElement('div'); d.id = 'sheet'; d.className = 'sheet ' + cls;
  d.innerHTML = `<div class="sh-bg" data-act="closeSheet"></div><div class="sh-box"><i class="sh-grab"></i>${html}</div>`;
  document.body.appendChild(d); void d.offsetWidth; d.classList.add('open');
  const box = $('.sh-box', d); let y0 = null, dy = 0;
  box.addEventListener('touchstart', (e) => { if (box.scrollTop <= 0) { y0 = e.touches[0].clientY; dy = 0; } }, { passive: true });
  box.addEventListener('touchmove', (e) => { if (y0 == null) return; dy = Math.max(0, e.touches[0].clientY - y0); box.style.transform = `translateY(${dy}px)`; }, { passive: true });
  box.addEventListener('touchend', () => { if (y0 == null) return; y0 = null; box.style.transform = ''; if (dy > 90) closeSheet(); });
  if (onOpen) onOpen(box);
  return box;
}
function closeSheet(now) {
  const d = $('#sheet'); if (!d) return;
  if (now === true) { d.remove(); return; }
  d.classList.remove('open'); setTimeout(() => d.remove(), 280);
}
const menuRow = (act, ic, label, extra = '', cls = '') => `<button class="mrow ${cls}" data-act="${act}" ${extra}>${icon(ic, 22)}<span>${label}</span></button>`;

/* ---------- posts (shared card) ---------- */
function likesLine(p) {
  if (p.hideLikes && p.author !== 'me') return '';
  const liker = p.likers.length ? charById(p.likers[p.likers.length - 1]) : null;
  const n = p.likes + (p.likedByMe ? 1 : 0);
  if (!n) return p.author === 'me' ? `<span class="muted">${t('beFirst')}</span>` : '';
  if (S.settings.hideAllLikes && p.author !== 'me') return liker ? `${t('likedBy')} <b data-act="char" data-id="${liker.id}">${esc(liker.handle)}</b> ${t('and')} <b>${t('othersLc')}</b>` : '';
  if (liker && n > 1) return `${t('likedBy')} <b data-act="char" data-id="${liker.id}">${esc(liker.handle)}</b> ${t('and')} <b>${fmtN(n - 1)} ${t(n - 1 === 1 ? 'other1' : 'others')}</b>`;
  return `<b>${fmtN(n)} ${n === 1 ? t('like1') : t('likes')}</b>`;
}
function postMedia(p) {
  const ph = postPhotos(p), g = GRADS[hashN(p.id) % GRADS.length];
  if (!ph.length) return `<div class="txtcard" style="background:linear-gradient(135deg,${p.bg ? p.bg[0] : g[0]},${p.bg ? p.bg[1] : g[1]})"><span>${esc(p.text)}</span></div>`;
  const f = p.filter && p.filter !== 'normal' ? 'f-' + p.filter : '';
  // the small grid copy shows at once (blurred) while the full photo loads on top of it
  const lq = (u) => { const th = typeof thumbOf === 'function' ? thumbOf(u) : u; return th !== u ? ` style="--lq:url('${th}')"` : ''; };
  if (ph.length === 1) return `<div class="ph1 ${p.aspect === '1:1' ? 'sq' : ''}"${lq(ph[0])}>${img(ph[0], f)}</div>`;
  return `<div class="car" data-n="${ph.length}"><div class="car-t">${ph.map((u) => `<div class="car-i"${lq(u)}>${img(u, f)}</div>`).join('')}</div><span class="car-c">1/${ph.length}</span></div>`;
}
function postCard(p, { detail = false } = {}) {
  const who = p.author, n = p.comments.length, ph = postPhotos(p);
  const preview = detail ? [] : p.comments.filter((c) => !c.parent).slice().sort((a, b) => b.at - a.at).slice(0, 2).reverse();
  const cap = p.text && ph.length ? p.text : '';
  const long = cap.length > 110 && !detail && !App.expanded['c' + p.id];
  return `<article class="pc" id="p-${p.id}" data-pid="${p.id}">
    <header class="pc-h"><button class="pc-av" data-act="avatar" data-id="${who}">${avatar(who, 34)}</button>
      <div class="pc-who"><button data-act="${who === 'me' ? 'tab' : 'char'}" data-v="profile" data-id="${who}"><b dir="ltr">${esc(handleOf(who))}</b>${tick(who)}</button>
        ${p.location ? `<small dir="auto">${esc(p.location)}</small>` : ''}</div>
      ${who !== 'me' && !isFollowing(who) ? `<button class="fpill" data-act="follow" data-id="${who}">${t('follow')}</button>` : ''}
      <button class="ib" data-act="pmenu" data-id="${p.id}" aria-label="more">${icon('ellipsis', 22)}</button></header>
    <div class="pc-m" data-dbl="${p.id}">${postMedia(p)}${tagsLayer(p)}<i class="burst">${icon('heart', 96, 0)}</i></div>
    <div class="pc-a">
      <button data-act="like" data-id="${p.id}" class="lk ${p.likedByMe ? 'on' : ''}" aria-label="like">${icon('heart', 26)}</button>
      ${p.noComments ? '' : `<button data-act="comments" data-id="${p.id}" aria-label="comments">${icon('message-circle', 25)}</button>`}
      <button data-act="share" data-id="${p.id}" aria-label="share">${icon('send', 24)}</button>
      <span class="spacer">${ph.length > 1 ? `<span class="dots">${ph.map((_, k) => `<i class="${k ? '' : 'on'}"></i>`).join('')}</span>` : ''}</span>
      ${Engine.typingOn(p.id) ? `<span class="typing">${t('typing')}</span>` : ''}
      <button data-act="save" data-id="${p.id}" class="sv ${p.saved ? 'on' : ''}" aria-label="save">${icon('bookmark', 25)}</button>
    </div>
    <div class="pc-l" data-likes="${p.id}" data-act="likers" data-id="${p.id}">${likesLine(p)}</div>
    ${cap ? `<div class="pc-c ${long ? 'clip' : ''}" dir="auto"><b dir="ltr" data-act="char" data-id="${who}">${esc(handleOf(who))}</b> ${richText(cap)}${long ? `<button class="more" data-act="expand" data-id="${p.id}">${t('more')}</button>` : ''}</div>` : ''}
    ${!detail && !p.noComments && n > 2 ? `<button class="pc-more" data-act="comments" data-id="${p.id}">${t('viewAll').replace('{n}', n)}</button>` : ''}
    ${preview.map((c) => `<div class="pc-c sm" dir="auto"><b dir="ltr">${esc(handleOf(c.author))}</b> ${richText(c.text)}</div>`).join('')}
    ${!detail && !p.noComments ? `<button class="pc-add" data-act="comments" data-id="${p.id}">${avatar('me', 24, { ring: false })}<span>${t('addCommentShort')}</span><i>❤️ 🙌</i></button>` : ''}
    <div class="pc-t" data-ago="${p.at}">${agoLong(p.at)}</div></article>`;
}
function postGrid(posts, { reels = false, src = 'one' } = {}) {
  if (!posts.length) return '';
  return `<div class="grid ${reels ? 'reels' : ''}">${posts.map((p) => {
    const g = p.bg || GRADS[hashN(p.id) % GRADS.length], ph = postPhotos(p);
    const pin = p.pinned && !reels ? `<span class="cell-i pin">${icon('pin', 16)}</span>` : '';
    return ph.length ? `<button class="cell" data-act="openList" data-src="${esc(src)}" data-id="${p.id}">${thumbImg(ph[0], p.filter && p.filter !== 'normal' ? 'f-' + p.filter : '')}${pin || (ph.length > 1 ? `<span class="cell-i">${icon('layout-grid', 16)}</span>` : '')}${reels ? `<span class="cell-v">${icon('play', 14)} ${fmtN(p.likes * 7 + 300)}</span>` : ''}</button>`
      : `<button class="cell txt" data-act="openList" data-src="${esc(src)}" data-id="${p.id}" style="background:linear-gradient(135deg,${g[0]},${g[1]})">${pin}<span>${esc(p.text.slice(0, 90))}</span></button>`;
  }).join('')}</div>`;
}
/* update the like / save / comment bits of a post wherever it is on screen, without redrawing */
function patchPost(id) {
  const p = S.posts.find((x) => x.id === id); if (!p) return;
  $$(`[data-act="like"][data-id="${id}"]`).forEach((b) => b.classList.toggle('on', !!p.likedByMe));
  $$(`[data-act="save"][data-id="${id}"]`).forEach((b) => b.classList.toggle('on', !!p.saved));
  $$(`[data-likes="${id}"]`).forEach((el) => { el.innerHTML = likesLine(p); });
  $$(`[data-rlikes="${id}"]`).forEach((el) => { el.textContent = fmtN(p.likes + (p.likedByMe ? 1 : 0)); });
  $$(`[data-rcom="${id}"]`).forEach((el) => { el.textContent = fmtN(p.comments.length); });
}
function likePost(id, force) {
  const p = S.posts.find((x) => x.id === id); if (!p) return;
  const v = force === undefined ? !p.likedByMe : force;
  if (v === p.likedByMe) return;
  p.likedByMe = v; save(); patchPost(id);
}
function heartBurst(box) {
  const b = $('.burst', box); if (!b) return;
  b.classList.remove('go'); void b.offsetWidth; b.classList.add('go');
}

/* ---------- time ---------- */
function agoLong(ts) {
  const s = Math.max(0, (Date.now() - ts) / 1000);
  if (s < 60) return t('justNow');
  if (s < 3600) return tn(Math.floor(s / 60), 'minAgo1', 'minAgo');
  if (s < 86400) return tn(Math.floor(s / 3600), 'hAgo1', 'hAgo');
  if (s < 7 * 86400) return tn(Math.floor(s / 86400), 'dAgo1', 'dAgo');
  return new Date(ts).toLocaleDateString(LANG === 'ar' ? 'ar' : 'en-US', { month: 'long', day: 'numeric' });
}
setInterval(() => { $$('[data-ago]').forEach((el) => { el.textContent = agoLong(+el.dataset.ago); }); $$('[data-agos]').forEach((el) => { el.textContent = ago(+el.dataset.agos); }); }, 60000);

/* ---------- engine updates arrive here (reactions, replies, follows) ---------- */
function onEngine(ch) {
  if (!ch) return;
  const { v, p } = cur();
  (ch.posts || new Set()).forEach((id) => patchPost(id));
  if (v === 'post' && ch.posts && ch.posts.has(p.id)) {
    const box = $('#cmts'); if (box) { box.innerHTML = commentsHTML(S.posts.find((x) => x.id === p.id)); }
  } else if (v === 'dm' && ch.dms && ch.dms.has(p.id)) render();
  else if (['notifs', 'dms', 'profile', 'requests'].includes(v) && (ch.notifs || ch.dms)) render();
  if (ch.stories && Story.open && Story.mine) Story.refreshSeen();
  if (ch.dms && ch.dms.size) Banner.check([...ch.dms]);
  updateBadges();
}
function onVoiceState() {
  $$('[data-vid]').forEach((b) => {
    const id = b.dataset.vid, on = Voice.speaking === id, ld = Voice.loading === id;
    b.classList.toggle('on', on); b.classList.toggle('ld', ld);
    const ic = $('.vic', b); if (ic) ic.innerHTML = ld ? '<span class="spin">' + icon('refresh-cw', 16) + '</span>' : icon(on ? 'pause' : 'play', 18);
  });
}

/* ---------- infinite feed ---------- */
let moreObs = null;
function watchMore() {
  if (moreObs) moreObs.disconnect();
  const el = $('#more'); if (!el) return;
  moreObs = new IntersectionObserver((ents) => { if (ents.some((e) => e.isIntersecting)) loadMore(); }, { root: $('#view'), rootMargin: '900px 0px' });
  moreObs.observe(el);
}
async function loadMore() {
  const { v } = cur();
  if (v === 'home') {
    if (feedNext().length) { appendFeed(); return; }
    if (!S.settings.apiKey || App.generating) return;
    await refreshFeed(4, { quiet: true });
    appendFeed();
  } else if (v === 'reels') appendReels();
}

/* ---------- AI feed refresh ---------- */
function aiFail(e) { console.error(e); toast(e.code === 'NO_KEY' ? t('needKey') : e.message, 4500); }
async function refreshFeed(n = 4, { quiet = false } = {}) {
  if (App.generating) return;
  if (!S.settings.apiKey) { if (!quiet) toast(t('needKey')); return; }
  App.generating = true; const m = $('#more'); if (m) m.classList.add('busy');
  if (!quiet && cur().v === 'home') { const ptr = $('#ptr'); if (ptr) ptr.classList.add('spin-on'); }
  try { await Engine.generateFeed(n); if (!quiet && cur().v === 'home') { App.feedN = 0; App.toTop = true; render(true); } } catch (e) { if (!quiet) aiFail(e); else console.warn(e); }
  App.generating = false; const m2 = $('#more'); if (m2) m2.classList.remove('busy');
  const ptr = $('#ptr'); if (ptr) ptr.classList.remove('spin-on');
}

/* ---------- pull to refresh (home) ---------- */
function bindPull() {
  const view = $('#view'); let y0 = null, dy = 0;
  view.addEventListener('touchstart', (e) => { if (cur().v === 'home' && view.scrollTop <= 0) { y0 = e.touches[0].clientY; dy = 0; } else y0 = null; }, { passive: true });
  view.addEventListener('touchmove', (e) => {
    if (y0 == null) return; dy = e.touches[0].clientY - y0; const ptr = $('#ptr'); if (!ptr) return;
    if (dy > 0) { ptr.style.height = Math.min(70, dy * 0.45) + 'px'; ptr.style.opacity = Math.min(1, dy / 120); $('svg', ptr).style.transform = `rotate(${dy * 2}deg)`; }
  }, { passive: true });
  view.addEventListener('touchend', () => {
    if (y0 == null) return; y0 = null; const ptr = $('#ptr'); if (!ptr) return;
    if (dy > 120) { ptr.style.height = '54px'; refreshFeed(4).finally(() => { const p2 = $('#ptr'); if (p2) { p2.style.height = '0'; p2.style.opacity = 0; } }); }
    else { ptr.style.height = '0'; ptr.style.opacity = 0; }
  });
}

/* ---------- double tap to like, carousels ---------- */
let lastTap = { id: null, t: 0, x: 0, y: 0 };
document.addEventListener('click', (e) => {
  const m = e.target.closest('[data-dbl]'); if (!m || e.target.closest('[data-act]')) return;
  const now = Date.now(), id = m.dataset.dbl, inReel = !!m.closest('.reel');
  clearTimeout(lastTap.tm);
  if (lastTap.id === id && now - lastTap.t < 330) { likePost(id, true); heartBurst(m); lastTap = { id: null, t: 0 }; }
  else lastTap = { id, t: now, tm: inReel ? setTimeout(() => { lastTap = { id: null, t: 0 }; reelSound(!App.reelsMuted, m.closest('.reel')); }, 330) : 0 };
}, true);
document.addEventListener('scroll', (e) => {
  const tr = e.target; if (!tr.classList || !tr.classList.contains('car-t')) return;
  const k = Math.round(Math.abs(tr.scrollLeft) / tr.clientWidth), car = tr.parentElement, n = +car.dataset.n;
  const c = $('.car-c', car); if (c) c.textContent = `${k + 1}/${n}`;
  const art = car.closest('.pc, .reel'); if (art) $$('.dots i', art).forEach((d, i) => d.classList.toggle('on', i === k));
}, true);

/* ---------- hold a grid photo to peek at it, lift to close ---------- */
const Peek = { tmr: null, open: false, eat: false, x: 0, y: 0 };
function peekShow(id) {
  const p = S.posts.find((x) => x.id === id); if (!p) return;
  const ph = postPhotos(p), g = p.bg || GRADS[hashN(p.id) % GRADS.length];
  const media = ph.length ? img(ph[0], p.filter && p.filter !== 'normal' ? 'f-' + p.filter : '') : `<div class="peek-txt" style="background:linear-gradient(135deg,${g[0]},${g[1]})"><span>${esc(p.text.slice(0, 220))}</span></div>`;
  document.body.insertAdjacentHTML('beforeend', `<div id="peek" class="peek"><div class="peek-c">
    <div class="peek-h">${avatar(p.author, 30, { ring: false })}<b dir="ltr">${esc(handleOf(p.author))}</b>${tick(p.author)}</div>
    <div class="peek-m">${media}</div>
    <div class="peek-f">${icon('heart', 26)}${icon('message-circle', 26)}${icon('send', 25)}</div></div></div>`);
  Peek.open = true; requestAnimationFrame(() => { const pk = $('#peek'); if (pk) pk.classList.add('on'); });
  if (navigator.vibrate) navigator.vibrate(8);
}
function peekEnd() {
  clearTimeout(Peek.tmr); Peek.tmr = null;
  if (!Peek.open) return;
  Peek.open = false; Peek.eat = true;
  const pk = $('#peek'); if (pk) { pk.classList.remove('on'); setTimeout(() => pk.remove(), 200); }
}
document.addEventListener('pointerdown', (e) => {
  Peek.eat = false;
  const cell = e.target.closest('.cell[data-id]'); if (!cell || e.button > 0) return;
  Peek.x = e.clientX; Peek.y = e.clientY; clearTimeout(Peek.tmr);
  Peek.tmr = setTimeout(() => { Peek.tmr = null; peekShow(cell.dataset.id); }, 430);
});
document.addEventListener('pointermove', (e) => { if (Peek.tmr && Math.hypot(e.clientX - Peek.x, e.clientY - Peek.y) > 10) { clearTimeout(Peek.tmr); Peek.tmr = null; } });
['pointerup', 'pointercancel'].forEach((ev) => document.addEventListener(ev, peekEnd));
document.addEventListener('contextmenu', (e) => { if (e.target.closest('.cell')) e.preventDefault(); });
// the tap that ends a peek must not also open the post
document.addEventListener('click', (e) => { if (Peek.eat) { Peek.eat = false; e.stopPropagation(); e.preventDefault(); } }, true);

/* ---------- photo picker ---------- */
function pickPhoto(cb, multi = false) { App.onPhoto = cb; const el = $('#photoInput'); el.multiple = !!multi; el.click(); }
$('#photoInput').addEventListener('change', async (e) => {
  const files = Array.from(e.target.files || []).slice(0, 10); e.target.value = ''; if (!files.length || !App.onPhoto) return;
  for (const f of files) { try { App.onPhoto(await fileToDataURL(f)); } catch (err) { toast(err.message); } }
});

/* ---------- iPhone notifications for reactions that arrive while the app is closed ---------- */
function scheduleNativeNotifications() {
  if (!S.settings.push) return;
  const now = Date.now(), items = [];
  S.queue.filter((q) => q.at > now).sort((a, b) => a.at - b.at).forEach((q) => {
    const c = charById(q.who); if (!c) return;
    const post = q.post && S.posts.find((p) => p.id === q.post);
    let body = null;
    if (q.kind === 'like' && post && post.author === 'me') body = `${c.handle} ${t('nLiked')}`;
    if (q.kind === 'comment' && post && (post.author === 'me' || q.parent)) body = `${c.handle}: "${q.text}"`;
    if (q.kind === 'follow') body = `${c.handle} ${t('nFollowed')}`;
    if (q.kind === 'dmstart' || q.kind === 'storyreply') body = `${c.handle} ${t('nMessaged')}`;
    if (q.kind === 'storylike') body = `${c.handle} ${t('nStoryLike')}`;
    if (body) items.push({ id: 'q' + q.at + c.id, title: 'Sada', body, delay: Math.max(1, Math.round((q.at - now) / 1000)) });
  });
  if (items.length) Native.notify({ op: 'schedule', items: items.slice(0, 60) });
}

/* ---------- starter content (bundled photos) ---------- */
function addStarter() {
  if (typeof STARTER === 'undefined') return;
  if (S.starterAdded && !Object.keys(S.starterFor).length) ['c-layan', 'c-nora', 'c-maya', 'c-lulu', 'c-reem', 'c-heba', 'c-emma', 'c-lauren', 'c-sofia', 'c-yuki', 'c-amira', 'c-nina'].forEach((id) => { S.starterFor[id] = 1; });
  const now = Date.now();
  Object.entries(STARTER).forEach(([cid, st]) => {
    if (S.starterFor[cid] || !charById(cid)) return;
    S.starterFor[cid] = 1;
    st.posts.forEach((sp, i) => {
      const at = now - Math.round(rand(0.3, 120) * 3600 * 1000) - i * 3600 * 1000;
      const likers = shuffle(S.chars.filter((x) => x.id !== cid)).slice(0, randi(3, 9)).map((x) => x.id);
      const c = charById(cid);
      const post = { id: 'st-' + cid + '-' + i, author: cid, text: sp.text, photo: sp.photo, location: sp.location || '', at, likes: randi(80, c && c.verified ? 9000 : 1800) + likers.length, likers, likedByMe: false, comments: [] };
      sp.comments.forEach(([h, txt], k) => { const w = charByHandle(h); if (w && w.id !== cid) post.comments.push({ id: uid(), author: w.id, text: txt, at: at + (k + 1) * randi(5, 90) * 60000, parent: null, likes: randi(0, 60) }); });
      S.posts.push(post);
    });
    // her two spare photos are today's stories
    st.spare.forEach((sp, j) => { (S.stories[cid] = S.stories[cid] || []).push({ id: 'ss-' + cid + j, at: now - randi(1, 20) * 3600000, photo: sp.photo, text: '' }); });
  });
  S.posts.sort((a, b) => b.at - a.at); S.starterAdded = true; save();
}
/* more photos for the built-in characters (added later, so older installs get them too):
   a second photo for some posts (carousels) and two newer posts each */
function addStarter2() {
  if (typeof STARTER2 === 'undefined') return;
  S.starter2For = S.starter2For || {};
  const now = Date.now(); let added = false;
  Object.entries(STARTER2).forEach(([cid, st]) => {
    const c = charById(cid); if (!c || S.starter2For[cid] || !S.starterFor[cid]) return;
    S.starter2For[cid] = 1; added = true;
    Object.entries(st.car).forEach(([i, ph]) => { const p = S.posts.find((x) => x.id === 'st-' + cid + '-' + i); if (p && p.photo && !p.photos) p.photos = [p.photo, ph]; });
    st.posts.forEach((sp, j) => {
      const at = now - Math.round(rand(2, 70) * 3600 * 1000) - j * 6 * 3600 * 1000;
      const likers = shuffle(S.chars.filter((x) => x.id !== cid)).slice(0, randi(3, 9)).map((x) => x.id);
      const post = { id: 'st2-' + cid + '-' + j, author: cid, text: sp.text, photo: sp.photo, location: '', at, likes: randi(80, c.verified ? 9000 : 1800) + likers.length, likers, likedByMe: false, comments: [],
        tags: (sp.tags || []).map((h) => (charByHandle(h) || {}).id).filter(Boolean) };
      sp.comments.forEach(([h, txt], k) => { const w = charByHandle(h); if (w && w.id !== cid) post.comments.push({ id: uid(), author: w.id, text: txt, at: at + (k + 1) * randi(5, 90) * 60000, parent: null, likes: randi(0, 60) }); });
      S.posts.push(post);
    });
  });
  if (added) { S.posts.sort((a, b) => b.at - a.at); save(); }
}

/* ---------- start ---------- */
async function main() {
  S = await Store.get('state', null);
  if (!S) S = freshState();
  const fresh = freshState();
  S = { ...fresh, ...S, settings: { ...fresh.settings, ...(S.settings || {}) }, me: { ...fresh.me, ...(S.me || {}) } };
  // bring in characters added in newer versions, and refresh the built-in ones' profile details
  SEED_CHARACTERS.forEach((sc) => {
    const ex = S.chars.find((c) => c.id === sc.id);
    if (ex) Object.assign(ex, { look: sc.look, seed: sc.seed, category: sc.category, topic: sc.topic, verified: sc.verified, city: sc.city, notes: sc.notes, highlights: sc.highlights });
    else if (!(S.deletedSeeds || []).includes(sc.id)) { S.chars.push({ ...sc }); if (!S.followsByMe.includes(sc.id)) S.followsByMe.push(sc.id); }
  });
  // move big inline photos out of the saved state (older versions kept them inside)
  for (const p of S.posts) if (p.image && p.image.startsWith('data:')) { p.media = [await Media.put(p.image)]; delete p.image; }
  if (S.me.avatar && S.me.avatar.startsWith('data:')) S.me.avatar = await Media.put(S.me.avatar);
  const refs = [S.me.avatar, ...S.posts.flatMap((p) => p.media || []), ...S.myStories.map((s) => s.media), ...S.chars.map((c) => c.avatar), ...S.drafts.flatMap((d) => d.media),
    ...Object.values(S.dms).flat().map((m) => m.media || (m.story && m.story.media))];
  await Media.load(refs.filter(Boolean));
  if (!S.blackV1) { S.settings.theme = 'dark'; S.blackV1 = true; } // the all-black look is the default for everyone once
  setLang(S.settings.lang || 'en'); applyTheme();
  addStarter(); addStarter2(); prune();
  bindTabDrag(); bindPull(); bindHomeSwipe(); bindPinch();
  if (S.onboarded && nav.stack[0].v === 'home') nav.stack = [{ v: 'home', p: {} }];
  await Gen.init().catch(() => {});
  checkLive(); App.liveId = liveNow(); render(true); updateBadges();
  setInterval(() => { if (S.queue.length) Engine.tick(); }, 1000);
  setInterval(() => { const was = App.liveId; checkLive(); App.liveId = liveNow(); if (was !== undefined && was !== App.liveId && cur().v === 'home' && !Story.open) { const r = $('.stories'); if (r) r.outerHTML = storiesRow(); } }, 60000);
  setInterval(() => { if (!document.hidden) { const k = new Date().toISOString().slice(0, 10); S.activity[k] = (S.activity[k] || 0) + 15; save(); } }, 15000);
  if (S.onboarded && S.settings.apiKey && Date.now() - S.lastFeedGen > 45 * 60 * 1000) refreshFeed(4, { quiet: true }).then(() => { if (cur().v === 'home' && $('#view').scrollTop < 40) { App.feedN = 0; render(true); } });
  window.__onBackground = () => { saveSoon.flush(); scheduleNativeNotifications(); };
  window.__onForeground = () => { Native.notify({ op: 'clear' }); if (S.queue.length) Engine.tick(); updateBadges(); };
  Native.notify({ op: 'clear' });
  document.addEventListener('visibilitychange', () => { if (document.hidden) window.__onBackground(); else window.__onForeground(); });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  const standalone = window.navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  if (!Native.has('store') && !standalone && /iPhone|iPad|iPod/.test(navigator.userAgent) && !S.a2hsDone) {
    setTimeout(() => sheet(`<div class="a2hs"><div class="a2hs-ic"><img src="icon-180.png" alt=""></div><h2>${t('installTitle')}</h2><p class="muted">${t('installText')}</p><button class="btn accent wide" data-act="a2hsOk">${t('gotIt')}</button></div>`), 1500);
  }
  if (typeof Auth !== 'undefined') Auth.gate(); // log in first
  window.__ready = true;
  hideSplash();
}
/* launch screen: logo in the middle, label at the bottom, then fade into the app */
function hideSplash() {
  const sp = $('#splash'); if (!sp) return;
  setTimeout(() => { sp.classList.add('out'); setTimeout(() => sp.remove(), 380); }, Math.max(0, 900 - performance.now()));
}
window.addEventListener('DOMContentLoaded', () => main().catch((e) => { console.error(e); hideSplash(); }));
function applyTheme() {
  const th = S.settings.theme === 'system' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : S.settings.theme;
  document.documentElement.dataset.theme = th;
  $('meta[name="theme-color"]').setAttribute('content', th === 'light' ? '#ffffff' : '#000000');
}
