'use strict';
/* Wanas: AI character chat. Screens: onboarding, For You feed, Discover, Create, Chats, Me,
   character profile, chat, settings. All state is local; AI goes to the user's own OpenRouter key. */

let S = null;
const saveSoon = debounce(() => Store.set('state', S), 400);
const save = () => saveSoon();
const CARD_AT = [5, 15, 30, 50, 80, 120]; // messages you send to unlock each collectible card

function freshState() {
  return {
    onboarded: false, me: { name: '', gender: '', age: '' },
    settings: { apiKey: '', model: DEFAULT_MODEL, autoVoice: false, pings: true, spicy: false, voiceMode: 'ai', aiVoice: '', voiceModel: 'openai/gpt-4o-audio-preview' },
    custom: [], follows: [], likes: [], chats: {}, seen: [],
  };
}

/* ---------- characters ---------- */
const allChars = () => [...S.custom, ...BUILTIN];
const charById = (id) => allChars().find((c) => c.id === id);
const hashN = (s) => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return Math.abs(h); };
const fmtN = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K' : String(n));
const chatCount = (c) => (c.custom ? 0 : 120000 + hashN(c.id) % 4800000) + userMsgs(c.id);
const likeCount = (c) => (c.custom ? 0 : 9000 + hashN(c.id + 'l') % 380000) + (S.likes.includes(c.id) ? 1 : 0);
const followCount = (c) => (c.custom ? 0 : 3000 + hashN(c.id + 'f') % 160000) + (S.follows.includes(c.id) ? 1 : 0);
const creator = (c) => (c.custom ? '@' + (S.me.name || 'you').toLowerCase().replace(/\s+/g, '') : '@wanas');
const userMsgs = (id) => (S.chats[id] ? S.chats[id].msgs.filter((m) => m.role === 'me').length : 0);
const fmt = (t) => esc(t).replace(/\*([^*\n]+)\*/g, '<i>*$1*</i>');
const ago = (t) => { const s = (Date.now() - t) / 1000; if (s < 60) return 'now'; if (s < 3600) return Math.floor(s / 60) + 'm'; if (s < 86400) return Math.floor(s / 3600) + 'h'; if (s < 604800) return Math.floor(s / 86400) + 'd'; return new Date(t).toLocaleDateString(); };
const msgText = (m) => (m.alts ? m.alts[m.alt || 0] : m.text);

function getChat(c) {
  if (!S.chats[c.id]) S.chats[c.id] = { msgs: [], memory: [], unread: 0, updated: Date.now(), cards: 0 };
  const ch = S.chats[c.id];
  if (!ch.msgs.length) ch.msgs.push({ id: uid(), role: 'ai', alts: [c.greeting], alt: 0, t: Date.now() });
  return ch;
}

/* ---------- voice ----------
   "ai": a natural voice from the user's OpenRouter key (gpt-4o audio voices).
   "phone": the best installed iPhone voice (Premium / Enhanced voices first). AI falls back to phone on any error. */
const AI_VOICES = ['shimmer', 'coral', 'sage', 'ballad'];
const VOICE_STYLE = {
  anime: 'a cute, youthful, bright and playful young woman, like an anime heroine',
  real: 'a natural, warm, young woman in her twenties, casual and intimate, like a voice message to someone she likes',
  fantasy: 'an enchanting, expressive young woman, slightly mysterious',
};
const Voice = {
  speaking: null, loading: null, audio: null, cache: {}, el: null,
  unlock() { if (this.el) return; this.el = new Audio(); this.el.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA='; this.el.play().catch(() => {}); },
  clean(text) { return text.replace(/\*[^*]*\*/g, ' ').replace(/[\u{1F300}-\u{1FAFF}☀-➿❤️]/gu, '').replace(/\s+/g, ' ').trim(); },
  aiVoice(c) { return c.aiVoice || S.settings.aiVoice || AI_VOICES[hashN(c.id) % 3]; },
  pick(c) {
    const vs = (window.speechSynthesis && speechSynthesis.getVoices()) || [];
    const en = vs.filter((v) => /^en/i.test(v.lang));
    if (c.voice) { const v = vs.find((x) => x.name === c.voice); if (v) return v; }
    const fem = /ava|zoe|samantha|allison|susan|nicky|karen|moira|tessa|victoria|fiona|serena|kate|evie|stephanie|female|siri.*(voice ?[24])/i;
    const mal = /daniel|alex|fred|aaron|arthur|oliver|tom|rishi|gordon|male|evan|nathan/i;
    const female = c.gender !== 'male';
    const pool = en.filter((v) => (female ? fem : mal).test(v.name) && !(female && mal.test(v.name)));
    const quality = (v) => (/premium/i.test(v.name + v.voiceURI) ? 3 : /enhanced/i.test(v.name + v.voiceURI) ? 2 : 1);
    const best = (pool.length ? pool : en).slice().sort((a, b) => quality(b) - quality(a));
    if (!best.length) return vs[0] || null;
    const top = best.filter((v) => quality(v) === quality(best[0]));
    return top[hashN(c.id) % top.length];
  },
  bestPhoneVoiceName() { const v = this.pick({ id: 'x', gender: 'female' }); return v ? v.name : 'none'; },
  stop() {
    if (window.speechSynthesis) speechSynthesis.cancel();
    if (this.audio) { this.audio.pause(); this.audio.onended = this.audio.onerror = null; this.audio = null; }
    this.speaking = null; this.loading = null;
  },
  async speak(text, c, id) {
    const wasMe = this.speaking === id || this.loading === id;
    this.stop(); refreshTools();
    if (wasMe) return;
    const clean = this.clean(text); if (!clean) return;
    if (S.settings.voiceMode === 'ai' && S.settings.apiKey) {
      this.loading = id; refreshTools();
      try {
        const url = this.cache[id + this.aiVoice(c)] || (this.cache[id + this.aiVoice(c)] = await aiSpeech(clean, c, this.aiVoice(c)));
        if (this.loading !== id) return; // cancelled meanwhile
        this.loading = null; this.speaking = id;
        const a = this.el || new Audio(); a.src = url; this.audio = a;
        a.onended = a.onerror = () => { if (this.speaking === id) { this.speaking = null; this.audio = null; refreshTools(); } };
        refreshTools(); await a.play();
        return;
      } catch (e) {
        console.warn('AI voice failed', e);
        if (this.loading !== id && this.speaking !== id) return;
        this.loading = null; this.speaking = null;
        if (!Voice.warned) { Voice.warned = true; toast('AI voice did not work (' + String(e.message || e).slice(0, 80) + '). Using the iPhone voice.', 5000); }
      }
    }
    this.phone(clean, c, id);
  },
  phone(clean, c, id) {
    if (!window.speechSynthesis) { toast('Voice is not available here'); return; }
    const u = new SpeechSynthesisUtterance(clean);
    const v = this.pick(c); if (v) { u.voice = v; u.lang = v.lang; }
    if (/[؀-ۿ]/.test(clean)) { u.lang = 'ar-SA'; u.voice = (speechSynthesis.getVoices().find((x) => /^ar/i.test(x.lang)) || null); }
    u.pitch = c.pitch || (c.gender === 'male' ? 0.85 : c.style === 'anime' ? 1.2 : 1.05);
    u.rate = 1.0;
    u.onend = u.onerror = () => { if (this.speaking === id) { this.speaking = null; refreshTools(); } };
    this.speaking = id; refreshTools();
    speechSynthesis.speak(u);
  },
};
if (window.speechSynthesis) { speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = () => {}; }
['touchend', 'click'].forEach((ev) => document.addEventListener(ev, () => Voice.unlock(), { once: true, capture: true }));

/* Ask OpenRouter for spoken audio (gpt-4o audio). Streams PCM16 at 24 kHz; we wrap it in a WAV file. */
async function aiSpeech(text, c, voice) {
  const s = S.settings;
  const body = JSON.stringify({
    model: s.voiceModel || 'openai/gpt-4o-audio-preview',
    modalities: ['text', 'audio'], audio: { voice, format: 'pcm16' }, stream: true,
    messages: [
      { role: 'system', content: `You are a voice actress playing ${c.name}: ${VOICE_STYLE[c.style] || VOICE_STYLE.real}. Read the user's line aloud exactly as written, with natural emotion, breathing, pauses and intonation that fit the words (teasing, shy, happy, sad…). Say only the line. Never add words, never answer it, never describe it.` },
      { role: 'user', content: text },
    ],
  });
  const r = await httpPost('https://openrouter.ai/api/v1/chat/completions',
    { Authorization: 'Bearer ' + s.apiKey, 'Content-Type': 'application/json', 'X-Title': 'Wanas' }, body);
  if (r.status !== 200) {
    let m = r.text; try { const j = JSON.parse(r.text); m = (j.error && (j.error.message || j.error)) || m; } catch (e) { /* SSE or text */ }
    throw new Error(`HTTP ${r.status}: ${String(m).slice(0, 120)}`);
  }
  const parts = []; let full = null;
  for (const line of r.text.split('\n')) {
    const l = line.trim(); if (!l.startsWith('data:')) continue;
    const d = l.slice(5).trim(); if (!d || d === '[DONE]') continue;
    let j; try { j = JSON.parse(d); } catch (e) { continue; }
    if (j.error) throw new Error(j.error.message || 'stream error');
    const ch = j.choices && j.choices[0];
    const a = ch && ((ch.delta && ch.delta.audio) || (ch.message && ch.message.audio));
    if (a && a.data) parts.push(a.data);
  }
  if (!parts.length) { // maybe a non-streamed JSON reply
    try { const j = JSON.parse(r.text); const a = j.choices[0].message.audio; if (a && a.data) full = a.data; } catch (e) { /* none */ }
    if (!full) throw new Error('no audio in reply');
    return 'data:audio/wav;base64,' + full;
  }
  const chunks = parts.map((b) => Uint8Array.from(atob(b), (x) => x.charCodeAt(0)));
  const len = chunks.reduce((n, a) => n + a.length, 0);
  const wav = new Uint8Array(44 + len), dv = new DataView(wav.buffer);
  const str = (o, t) => [...t].forEach((ch, i) => dv.setUint8(o + i, ch.charCodeAt(0)));
  str(0, 'RIFF'); dv.setUint32(4, 36 + len, true); str(8, 'WAVE'); str(12, 'fmt '); dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true); dv.setUint16(22, 1, true); dv.setUint32(24, 24000, true); dv.setUint32(28, 48000, true);
  dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); str(36, 'data'); dv.setUint32(40, len, true);
  let o = 44; chunks.forEach((a) => { wav.set(a, o); o += a.length; });
  return URL.createObjectURL(new Blob([wav], { type: 'audio/wav' }));
}

/* ---------- navigation ---------- */
const App = { tab: 'home', stack: [], feedMode: 'foryou', discCat: 'All', meSeg: 'created', q: '', form: null };
const cur = () => App.stack[App.stack.length - 1];
const TAB_ORDER = ['home', 'discover', 'create', 'chats', 'me'];
function go(view, params = {}) { Voice.stop(); App.stack.push({ view, ...params }); App.anim = 'in-push'; render(); }
function back() { Voice.stop(); const v = App.stack.pop(); if (v && v.view === 'chat') leftChat(v.id); App.anim = 'in-pop'; render(); }
function setTab(t) {
  Voice.stop(); const from = TAB_ORDER.indexOf(App.tab), to = TAB_ORDER.indexOf(t);
  App.anim = App.stack.length ? 'in-pop' : to > from ? 'in-r' : to < from ? 'in-l' : '';
  App.tab = t; App.stack = []; render();
}

function render() {
  const el = $('#app');
  if (!S.onboarded) { el.innerHTML = V.onboard(); return bindOnboard(); }
  const t = cur();
  const html = t ? V[t.view](t) : V[App.tab]();
  el.innerHTML = html + (t ? '' : tabsHTML());
  const scr = $('.screen', el); if (App.anim && scr) scr.classList.add(App.anim);
  App.anim = '';
  if (!t) glassTabs();
  const after = A[t ? t.view : App.tab]; if (after) after(t);
}

/* Liquid-glass tab bar: the bubble slides (with a jelly stretch) from the old tab to the new one,
   and you can drag a finger along the bar like in Telegram. */
function glassTabs() {
  const nav = $('.tabs'), ind = $('.ind', nav), blob = $('i', ind);
  const idx = TAB_ORDER.indexOf(App.tab), prev = App.tabIdx == null ? idx : App.tabIdx;
  ind.style.transition = 'none'; ind.style.setProperty('--i', prev); void ind.offsetWidth;
  ind.style.transition = ''; ind.style.setProperty('--i', idx);
  if (prev !== idx) { blob.classList.remove('jelly'); void blob.offsetWidth; blob.classList.add('jelly'); }
  App.tabIdx = idx;
  let drag = null;
  const at = (x) => { const r = nav.getBoundingClientRect(), w = (r.width - 8) / 5; return { f: Math.max(0, Math.min(4, (x - r.left - 4) / w - 0.5)), w }; };
  nav.addEventListener('touchstart', (e) => { drag = { x0: e.touches[0].clientX, moved: false }; }, { passive: true });
  nav.addEventListener('touchmove', (e) => {
    if (!drag) return; const x = e.touches[0].clientX;
    if (!drag.moved && Math.abs(x - drag.x0) < 10) return;
    drag.moved = true; ind.classList.add('drag'); ind.style.setProperty('--i', at(x).f.toFixed(3));
  }, { passive: true });
  nav.addEventListener('touchend', (e) => {
    if (!drag) return; const d = drag; drag = null; ind.classList.remove('drag');
    if (!d.moved) return;
    e.preventDefault();
    let k = Math.round(at(e.changedTouches[0].clientX).f);
    if (TAB_ORDER[k] === 'create') k = k > idx ? 3 : 1;
    if (k === idx) { ind.style.setProperty('--i', idx); return; }
    setTab(TAB_ORDER[k]);
  });
}

function tabsHTML() {
  const unread = Object.values(S.chats).reduce((a, c) => a + (c.unread || 0), 0);
  const tb = (k, ic, label) => `<button class="tab ${App.tab === k ? 'on' : ''}" data-tab="${k}">${icon(ic, 24, App.tab === k ? 2.4 : 2)}<span>${label}</span>${k === 'chats' && unread ? `<i class="dot">${unread}</i>` : ''}</button>`;
  return `<nav class="tabs"><span class="ind"><i></i></span>${tb('home', 'house', 'For You')}${tb('discover', 'compass', 'Discover')}
    <button class="tab create" data-tab="create"><span class="plus">${icon('plus', 22, 2.6)}</span></button>
    ${tb('chats', 'message-circle', 'Chats')}${tb('me', 'user', 'Me')}</nav>`;
}

/* global click handling via data-attributes */
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-tab],[data-go],[data-back],[data-chat],[data-prof]');
  if (!b) return;
  if (b.dataset.tab) return b.dataset.tab === 'create' ? go('create') : setTab(b.dataset.tab);
  if (b.dataset.back != null) return back();
  if (b.dataset.chat) return openChat(b.dataset.chat);
  if (b.dataset.prof) return go('profile', { id: b.dataset.prof });
  if (b.dataset.go) return go(b.dataset.go);
});
function openChat(id) { const c = charById(id); if (!c) return; const ch = getChat(c); ch.unread = 0; save(); go('chat', { id }); }

/* ---------- sheet (bottom menu) ---------- */
function sheet(html, bind) {
  const s = $('#sheet'); $('.sheet-box', s).innerHTML = html; s.classList.remove('hidden');
  $('.sheet-bg', s).onclick = closeSheet;
  if (bind) bind($('.sheet-box', s));
}
function closeSheet() { $('#sheet').classList.add('hidden'); }
function opts(title, list) {
  sheet(`${title ? `<h3>${esc(title)}</h3>` : ''}${list.map((o, i) => `<button class="opt ${o.red ? 'red' : ''}" data-i="${i}">${icon(o.icon, 22)}<span>${esc(o.label)}</span>${o.sw != null ? `<i class="switch ${o.sw ? 'on' : ''}"></i>` : ''}</button>`).join('')}`,
    (box) => $$('.opt', box).forEach((b) => (b.onclick = () => { const o = list[+b.dataset.i]; if (o.sw == null) closeSheet(); o.run(b); })));
}

/* ---------- views (return HTML) ---------- */
const V = {};
const A = {}; // after-render binders

V.onboard = () => {
  const ob = App.ob || (App.ob = { step: 1, gender: S.me.gender, age: S.me.age });
  const hero = BUILTIN[0].photo;
  if (ob.step === 1) {
    const ok = ob.gender && ob.age;
    return `<div class="screen"><div class="ob-hero" style="background-image:url('${hero}')"><div class="ob-logo">wanas</div></div>
    <div class="ob-body"><h2 class="ob-hi"><b>Hi</b>, Welcome to Wanas</h2><p class="ob-sub">Tell us more for a better personalized experience</p>
      <div class="genders">${[['male', '♂', 'Male'], ['female', '♀', 'Female'], ['other', '✱', 'Other']].map(([k, s, l]) => `<button class="gender ${ob.gender === k ? 'on' : ''}" data-g="${k}"><span class="c">${s}</span>${l}</button>`).join('')}</div>
      <div class="ages">${['14-17', '18-20', '21-23', '24-26', '26+'].map((a) => `<button class="age ${ob.age === a ? 'on' : ''}" data-a="${a}">${a === '26+' ? 'Above 26' : a.replace('-', '–')}</button>`).join('')}</div>
      <div class="enter"><button class="btn" id="obNext" ${ok ? '' : 'disabled'}>Enter Wanas<small>${ok ? "Let's go" : 'Choose your gender and age'}</small></button></div>
    </div></div>`;
  }
  return `<div class="screen"><div class="ob-hero" style="background-image:url('${BUILTIN[2].photo}');height:30%"><div class="ob-logo">wanas</div></div>
    <div class="ob-body"><h2 class="ob-hi">Almost there</h2><p class="ob-sub">Characters will call you by this name.</p>
    <label class="l">Your name</label><input class="field" id="obName" maxlength="30" placeholder="Your name" value="${esc(S.me.name)}">
    <label class="l">OpenRouter API key <small>powers the chats</small></label><input class="field" id="obKey" placeholder="sk-or-..." autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(S.settings.apiKey)}">
    <p class="hint">Get one at openrouter.ai → Keys. It stays on this phone. You can add it later in Me → Settings.</p>
    <div class="enter"><button class="btn" id="obDone">Start chatting</button></div></div></div>`;
};
function bindOnboard() {
  const ob = App.ob;
  $$('[data-g]').forEach((b) => (b.onclick = () => { ob.gender = b.dataset.g; render(); }));
  $$('[data-a]').forEach((b) => (b.onclick = () => { ob.age = b.dataset.a; render(); }));
  const n = $('#obNext'); if (n) n.onclick = () => { Object.assign(S.me, { gender: ob.gender, age: ob.age }); ob.step = 2; render(); };
  const d = $('#obDone'); if (d) d.onclick = () => {
    S.me.name = $('#obName').value.trim() || 'Guest'; S.settings.apiKey = $('#obKey').value.trim();
    S.onboarded = true; save(); App.tab = 'home'; render();
  };
}

/* For You */
function feedList() {
  if (App.feedMode === 'following') return allChars().filter((c) => S.follows.includes(c.id));
  if (!App.feedOrder) {
    const seen = new Set(S.seen);
    App.feedOrder = [...shuffle(allChars().filter((c) => !seen.has(c.id))), ...shuffle(allChars().filter((c) => seen.has(c.id)))].map((c) => c.id);
  }
  return App.feedOrder.map(charById).filter(Boolean);
}
V.home = () => {
  const list = feedList();
  const slides = list.map((c) => {
    const liked = S.likes.includes(c.id), fol = S.follows.includes(c.id);
    return `<section class="slide" data-id="${c.id}"><div class="bg" style="background-image:url('${c.photo}')"></div><div class="shade"></div>
      <div class="s-side">
        <div class="s-av"><img src="${c.photo}" data-prof="${c.id}" alt=""><button class="fl ${fol ? 'ok' : ''}" data-follow="${c.id}">${icon(fol ? 'check' : 'plus', 13, 3)}</button></div>
        <button class="s-act ${liked ? 'on' : ''}" data-like="${c.id}">${icon('heart', 32)}<span>${fmtN(likeCount(c))}</span></button>
        <button class="s-act" data-chat="${c.id}">${icon('message-circle', 30)}<span>${fmtN(chatCount(c))}</span></button>
        <button class="s-act" data-voice="${c.id}">${icon('volume-2', 30)}<span>Voice</span></button>
        <button class="s-act" data-share="${c.id}">${icon('share-2', 28)}<span>Share</span></button>
      </div>
      <div class="s-info"><div class="s-name" data-prof="${c.id}">${esc(c.name)}</div><div class="s-by">${creator(c)} · ${fmtN(chatCount(c))} chats</div>
        <div class="s-intro">${esc(c.intro)}</div><div class="s-tags">${(c.tags || []).map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div>
        <div class="s-greet">${fmt(c.greeting)}</div></div>
      <button class="s-input" data-chat="${c.id}"><span>Message ${esc(c.name)}…</span><i class="go">${icon('send', 18)}</i></button>
    </section>`;
  }).join('');
  return `<div class="screen"><div class="feedtop"><button data-fm="following" class="${App.feedMode === 'following' ? 'on' : ''}">Following</button><button data-fm="foryou" class="${App.feedMode === 'foryou' ? 'on' : ''}">For You</button><button class="ib" data-go="search">${icon('search', 24)}</button></div>
    <div class="feed" id="feed">${slides || `<section class="slide"><div class="empty" style="padding-top:40%">${App.feedMode === 'following' ? `<div class="big">💛</div>Follow characters and they show up here.<br><br><button class="btn sm" data-fm="foryou" style="margin:auto">Find characters</button>` : 'No characters yet'}</div></section>`}</div></div>`;
};
A.home = () => {
  const feed = $('#feed');
  if (App.feedScroll) feed.scrollTop = App.feedScroll;
  feed.onscroll = debounce(() => {
    App.feedScroll = feed.scrollTop;
    const i = Math.round(feed.scrollTop / feed.clientHeight), s = $$('.slide', feed)[i];
    if (s && s.dataset.id && !S.seen.includes(s.dataset.id)) { S.seen.push(s.dataset.id); save(); }
  }, 150);
  $$('[data-fm]').forEach((b) => (b.onclick = () => { App.feedMode = b.dataset.fm; App.feedScroll = 0; render(); }));
  bindCharActions($('#app'));
  $$('.s-intro').forEach((d) => (d.onclick = () => d.classList.toggle('open')));
};
function bindCharActions(root) {
  $$('[data-like]', root).forEach((b) => (b.onclick = (e) => {
    e.stopPropagation(); const id = b.dataset.like, i = S.likes.indexOf(id);
    if (i >= 0) S.likes.splice(i, 1); else S.likes.push(id); save();
    b.classList.toggle('on', i < 0); const sp = $('span', b); if (sp) sp.textContent = fmtN(likeCount(charById(id)));
  }));
  $$('[data-follow]', root).forEach((b) => (b.onclick = (e) => {
    e.stopPropagation(); const id = b.dataset.follow, i = S.follows.indexOf(id);
    if (i >= 0) S.follows.splice(i, 1); else { S.follows.push(id); toast(`Following ${charById(id).name}`); }
    save(); const sc = App.feedScroll; render(); App.feedScroll = sc;
  }));
  $$('[data-voice]', root).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); const c = charById(b.dataset.voice); Voice.speak(c.greeting, c, 'g' + c.id); }));
  $$('[data-share]', root).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); shareChar(charById(b.dataset.share)); }));
}
async function shareChar(c) {
  const text = `Chat with ${c.name} on Wanas: ${c.intro}`;
  try {
    const data = await toDataURL(c.photo, 1080);
    if (data && Native.has('share')) return Native.share([{ name: c.name + '.jpg', mime: 'image/jpeg', data }]);
    if (data && navigator.share) {
      const blob = await (await fetch(data)).blob(); const file = new File([blob], c.name + '.jpg', { type: 'image/jpeg' });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) return navigator.share({ files: [file], text });
      return navigator.share({ text });
    }
  } catch (e) { /* fall through */ }
  try { await navigator.clipboard.writeText(text); toast('Copied to clipboard'); } catch (e) { toast(text); }
}

/* Discover */
const CATS = ['All', 'Anime', 'Realistic', 'Fantasy', 'Romance', 'Adventure', 'Female', 'Male', 'Mine'];
function matchCat(c, cat) {
  if (cat === 'All') return true;
  if (cat === 'Mine') return !!c.custom;
  if (cat === 'Female' || cat === 'Male') return c.gender === cat.toLowerCase();
  if (cat === 'Anime') return c.style === 'anime';
  if (cat === 'Realistic') return c.style === 'real';
  if (cat === 'Fantasy') return c.style === 'fantasy' || (c.tags || []).includes('Fantasy');
  return (c.tags || []).some((t) => t.toLowerCase() === cat.toLowerCase()) || (cat === 'Romance' && /girlfriend|boyfriend|prince|vampire|werewolf/i.test((c.tags || []).join(' ')));
}
const cardHTML = (c) => `<button class="card" data-prof="${c.id}"><img src="${c.photo}" alt="" loading="lazy"><span class="cc">${icon('message-circle', 12)}${fmtN(chatCount(c))}</span><div class="cv"><div class="cn">${esc(c.name)}</div><div class="ci">${esc(c.intro)}</div></div></button>`;
V.discover = () => {
  const chars = allChars();
  const day = Math.floor(Date.now() / 864e5), feat = BUILTIN[day % BUILTIN.length];
  const trending = BUILTIN.slice().sort((a, b) => chatCount(b) - chatCount(a)).slice(0, 8);
  const grid = chars.filter((c) => matchCat(c, App.discCat));
  return `<div class="screen with-tabs"><div class="bar"><h1>Discover</h1><button class="ib" data-go="search">${icon('search', 24)}</button></div>
  <div class="scroll" id="dscroll">
    <button class="banner" data-prof="${feat.id}" style="display:block;width:calc(100% - 32px)"><img src="${feat.photo}" alt=""><div class="bv"><span class="bk">CHARACTER OF THE DAY</span><span class="bn">${esc(feat.name)}</span><span class="bi">${esc(feat.intro.slice(0, 80))}…</span></div></button>
    <div class="sec"><h3>🔥 Trending</h3></div><div class="rowcards">${trending.map(cardHTML).join('')}</div>
    ${S.custom.length ? `<div class="sec"><h3>✨ Created by you</h3></div><div class="rowcards">${S.custom.map(cardHTML).join('')}</div>` : ''}
    <div class="sec"><h3>Explore</h3></div>
    <div class="hscroll">${CATS.map((k) => `<button class="chip ${App.discCat === k ? 'on' : ''}" data-cat="${k}">${k}</button>`).join('')}</div>
    <div class="grid2">${grid.map(cardHTML).join('') || '<div class="empty" style="grid-column:span 2">Nothing here yet.</div>'}</div>
  </div></div>`;
};
A.discover = () => {
  const sc = $('#dscroll'); if (App.discScroll) sc.scrollTop = App.discScroll;
  sc.onscroll = () => (App.discScroll = sc.scrollTop);
  $$('[data-cat]').forEach((b) => (b.onclick = () => { App.discCat = b.dataset.cat; render(); }));
};

V.search = () => `<div class="screen"><div class="bar"><button class="ib" data-back>${icon('chevron-left', 26)}</button>
  <div class="search" style="flex:1;margin:0">${icon('search', 18)}<input id="q" placeholder="Search characters, tags…" value="${esc(App.q)}"></div></div>
  <div class="scroll"><div class="grid2" id="sres"></div></div></div>`;
A.search = () => {
  const run = () => {
    App.q = $('#q').value; const q = App.q.trim().toLowerCase();
    const r = allChars().filter((c) => !q || [c.name, c.intro, ...(c.tags || [])].join(' ').toLowerCase().includes(q));
    $('#sres').innerHTML = r.map(cardHTML).join('') || '<div class="empty" style="grid-column:span 2">No characters found.</div>';
  };
  $('#q').oninput = run; run(); $('#q').focus();
};

/* Chats */
V.chats = () => {
  const rows = Object.entries(S.chats).map(([id, ch]) => ({ c: charById(id), ch })).filter((x) => x.c && x.ch.msgs.length)
    .sort((a, b) => b.ch.updated - a.ch.updated);
  return `<div class="screen with-tabs"><div class="bar"><h1>Chats</h1></div><div class="scroll">
    ${rows.map(({ c, ch }) => { const last = ch.msgs[ch.msgs.length - 1];
      return `<div class="row" data-chat="${c.id}" data-hold="${c.id}"><img class="av" src="${c.photo}" alt=""><div class="t"><div class="n">${esc(c.name)}<small>${ago(ch.updated)}</small></div>
      <div class="m"><span>${last.role === 'me' ? 'You: ' : ''}${esc(msgText(last).replace(/\*/g, ''))}</span>${ch.unread ? `<i class="badge">${ch.unread}</i>` : ''}</div></div></div>`; }).join('')
    || `<div class="empty"><div class="big">💬</div>No chats yet.<br>Swipe through For You and say hi to someone.<br><br><button class="btn sm" data-tab="home" style="margin:auto">Find someone</button></div>`}
  </div></div>`;
};
A.chats = () => {
  $$('[data-hold]').forEach((r) => onHold(r, () => {
    const c = charById(r.dataset.hold);
    opts(c.name, [{ icon: 'user', label: 'View profile', run: () => go('profile', { id: c.id }) },
      { icon: 'trash-2', label: 'Delete chat', red: true, run: () => { delete S.chats[c.id]; save(); render(); } }]);
  }));
};
function onHold(el, fn) {
  let t, held = false;
  el.addEventListener('touchstart', () => { held = false; t = setTimeout(() => { held = true; fn(); }, 550); }, { passive: true });
  ['touchend', 'touchmove', 'touchcancel'].forEach((ev) => el.addEventListener(ev, () => clearTimeout(t), { passive: true }));
  el.addEventListener('click', (e) => { if (held) { e.stopPropagation(); e.preventDefault(); } }, true);
  el.addEventListener('contextmenu', (e) => { e.preventDefault(); fn(); });
}

/* Character profile */
V.profile = ({ id }) => {
  const c = charById(id); if (!c) return '<div class="screen"></div>';
  const fol = S.follows.includes(c.id), liked = S.likes.includes(c.id), sent = userMsgs(c.id);
  const cards = c.cards || [];
  const next = CARD_AT.find((n, i) => i < cards.length && sent < n);
  return `<div class="screen"><div class="scroll">
    <div class="ph"><img src="${c.photo}" alt=""><div class="bar"><button class="ib glass" data-back>${icon('chevron-left', 26)}</button><span style="flex:1"></span>
      <button class="ib glass" data-share="${c.id}">${icon('share-2', 20)}</button><button class="ib glass" id="pmore">${icon('ellipsis', 22)}</button></div></div>
    <div class="pinfo"><h1>${esc(c.name)}</h1><div class="muted">${creator(c)}</div>
      <div class="s-tags">${(c.tags || []).map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div>
      <div class="stats"><div><b>${fmtN(chatCount(c))}</b>Chats</div><div><b>${fmtN(followCount(c))}</b>Followers</div><div><b>${fmtN(likeCount(c))}</b>Likes</div></div>
      <div class="pbtns"><button class="btn" data-chat="${c.id}">${icon('message-circle', 20)} Chat</button>
        <button class="btn dark" style="width:auto;padding:0 18px" data-pfollow>${icon(fol ? 'user-check' : 'user-plus', 20)}${fol ? 'Following' : 'Follow'}</button>
        <button class="btn dark" style="width:56px;flex:none;${liked ? 'color:var(--like)' : ''}" data-like="${c.id}">${icon('heart', 22)}</button></div>
      <div class="box"><h4>Intro</h4>${esc(c.intro)}</div>
      <div class="box"><h4>Greeting <button data-voice="${c.id}" class="gold">${icon('volume-2', 18)}</button></h4>${fmt(c.greeting)}</div>
      ${cards.length ? `<div class="box"><h4>Cards <button class="gold" data-moments="${c.id}">View all ›</button></h4><h4 style="margin-top:-4px"><span></span><span>${Math.min(cards.length, CARD_AT.filter((n) => sent >= n).length)}/${cards.length}</span></h4>
        <div class="cards3">${cards.map((k, i) => { const open = sent >= CARD_AT[i];
          return `<button class="gcard ${open ? '' : 'lock'}" data-card="${i}"><img src="${k.photo}" alt="">${open ? '' : `<span class="lk">${icon('lock', 18)}Send ${CARD_AT[i]} messages</span>`}</button>`; }).join('')}</div>
        ${next ? `<div class="prog"><div style="width:${Math.round(sent / next * 100)}%"></div></div><p class="hint">${next - sent} more messages to unlock the next card</p>` : '<p class="hint">All cards collected 🎉</p>'}</div>` : ''}
      <div class="box"><h4>Personality</h4><span class="muted">${esc(c.personality)}</span></div>
      <div style="height:30px"></div></div></div></div>`;
};
A.profile = ({ id }) => {
  const c = charById(id);
  bindCharActions($('#app'));
  $('[data-pfollow]').onclick = () => { const i = S.follows.indexOf(id); if (i >= 0) S.follows.splice(i, 1); else S.follows.push(id); save(); render(); };
  $('[data-like]').onclick = () => { const i = S.likes.indexOf(id); if (i >= 0) S.likes.splice(i, 1); else S.likes.push(id); save(); render(); };
  $$('[data-card]').forEach((b) => (b.onclick = () => { const i = +b.dataset.card;
    if (userMsgs(id) >= CARD_AT[i]) go('moments', { id, start: i }); else toast(`Chat more with ${c.name} to unlock this card`); }));
  $$('[data-moments]').forEach((b) => (b.onclick = () => go('moments', { id })));
  $('#pmore').onclick = () => opts(c.name, [
    ...(c.custom ? [{ icon: 'pencil', label: 'Edit character', run: () => go('create', { edit: c.id }) },
      { icon: 'trash-2', label: 'Delete character', red: true, run: () => { if (!confirm(`Delete ${c.name}?`)) return; S.custom = S.custom.filter((x) => x.id !== c.id); delete S.chats[c.id]; save(); App.feedOrder = null; App.stack = []; render(); } }] : []),
    { icon: 'rotate-ccw', label: 'Reset chat', red: true, run: () => { if (!confirm('Start the chat over? Messages and memories are deleted.')) return; delete S.chats[c.id]; save(); render(); } },
  ]);
};
function showCard(c, i, isNew) {
  const k = c.cards[i];
  sheet(`<div class="unlock">${isNew ? '<h2>✨ New card unlocked!</h2>' : `<h2>${esc(c.name)}</h2>`}<div class="gcard"><img src="${k.photo}" alt=""></div>
    <p class="muted" style="margin:0 0 16px">${esc(c.name)} · ${esc(k.title)}</p><button class="btn" id="cardOk">${isNew ? 'Keep chatting' : 'Close'}</button></div>`,
    (box) => ($('#cardOk', box).onclick = closeSheet));
}

/* Moments: swipe through a character's collected cards */
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
V.moments = ({ id }) => {
  const c = charById(id), sent = userMsgs(id), cards = c.cards || [];
  const got = cards.filter((k, i) => sent >= CARD_AT[i]).length;
  return `<div class="screen" style="background:#000"><div class="bar mbar"><button class="ib glass" data-back>${icon('chevron-left', 26)}</button>
    <h2>${esc(c.name)} · Moments</h2><span class="mcount">${got}/${cards.length}</span></div>
    <div class="mtrack" id="mtrack">${cards.map((k, i) => { const open = sent >= CARD_AT[i];
      return `<section class="mslide ${open ? '' : 'lock'}"><div class="mimg" style="background-image:url('${k.photo}')"></div>
        <div class="mcap">${open ? `<b>${esc(c.name)}</b><span>${esc(cap(k.title))}</span>` : `${icon('lock', 22)}<b>Locked moment</b><span>Send ${CARD_AT[i] - sent} more messages to ${esc(c.name)} to unlock</span>`}
        <div class="mdots">${cards.map((_, j) => `<i class="${j === i ? 'on' : ''}"></i>`).join('')}</div></div></section>`; }).join('')}</div>
    <button class="btn mchat" data-chat="${c.id}">${icon('message-circle', 20)} Chat with ${esc(c.name)}</button></div>`;
};
A.moments = ({ start }) => { const t = $('#mtrack'); if (start) t.scrollLeft = start * t.clientWidth; };

/* Chat */
V.chat = ({ id }) => {
  const c = charById(id);
  return `<div class="screen chat"><div class="bg" style="background-image:url('${c.photo}')"></div><div class="shade"></div>
    <div class="bar"><button class="ib" data-back>${icon('chevron-left', 28)}</button>
      <div class="who" data-prof="${c.id}"><img class="av sm" src="${c.photo}" alt=""><div><b>${esc(c.name)}${S.settings.spicy && S.me.age !== '14-17' ? ' 🌶' : ''}</b><small>${creator(c)}</small></div></div>
      <button class="ib" id="cmore">${icon('ellipsis', 24)}</button></div>
    <div class="msgs" id="msgs"></div>
    <div class="sugs" id="sugs"></div>
    <div class="composer"><button class="ib" id="insp" title="Inspiration">${icon('lightbulb', 22)}</button>
      <textarea id="inp" rows="1" placeholder="Message ${esc(c.name)}…"></textarea>
      <button class="ib send" id="send" disabled>${icon('send', 20)}</button></div></div>`;
};
let CH = null; // { c, ch, busy, err }
A.chat = ({ id }) => {
  const c = charById(id), ch = getChat(c);
  CH = { c, ch, busy: false, err: null };
  drawMsgs(true);
  const inp = $('#inp'), send = $('#send');
  const grow = () => { inp.style.height = 'auto'; inp.style.height = Math.min(120, inp.scrollHeight) + 'px'; send.disabled = !inp.value.trim() || CH.busy; };
  inp.oninput = grow;
  inp.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !('ontouchstart' in window)) { e.preventDefault(); doSend(); } };
  send.onclick = doSend;
  $('#insp').onclick = inspire;
  $('#cmore').onclick = chatMenu;
  if (CH.ch.draft) { inp.value = CH.ch.draft; grow(); }
};
function drawMsgs(scroll) {
  const box = $('#msgs'); if (!box || !CH) return;
  const { c, ch } = CH;
  const lastAi = ch.msgs.map((m) => m.role).lastIndexOf('ai');
  box.innerHTML = `<div class="intro-card">${esc(c.intro)}</div>` + ch.msgs.map((m, i) => {
    if (m.role === 'me') return `<div class="m me" data-mi="${i}"><div class="b">${fmt(m.text)}</div></div>`;
    const n = m.alts.length, last = i === lastAi && !CH.busy;
    return `<div class="m ai" data-mi="${i}">${i === 0 ? `<div class="mname">${esc(c.name)}</div>` : ''}<div class="b">${fmt(msgText(m))}</div>
      <div class="tools"><button data-say="${i}" class="${Voice.speaking === m.id || Voice.loading === m.id ? 'on' : ''}">${Voice.loading === m.id ? '<span class="spin xs"></span>' : icon(Voice.speaking === m.id ? 'pause' : 'volume-2', 16)}</button>
      ${last && i > 0 ? `${n > 1 ? `<button data-alt="-1">${icon('chevron-left', 16)}</button><span>${(m.alt || 0) + 1}/${n}</span><button data-alt="1">${icon('chevron-right', 16)}</button>` : ''}
        <button data-regen>${icon('refresh-cw', 15)}</button>` : ''}
      ${last && i > 0 ? `<button data-rate="up" class="${m.rate === 'up' ? 'on' : ''}">${icon('thumbs-up', 15)}</button><button data-rate="down" class="${m.rate === 'down' ? 'on' : ''}">${icon('thumbs-down', 15)}</button>` : ''}</div></div>`;
  }).join('') + (CH.busy ? '<div class="m ai typing"><div class="b"><span></span><span></span><span></span></div></div>' : '')
    + (CH.err ? `<div class="intro-card" style="color:#FFB4B4">${esc(CH.err)}<br><button class="btn sm" id="retry" style="margin:8px auto 0">Try again</button></div>` : '');
  if (scroll) box.scrollTop = box.scrollHeight;
  $$('[data-say]', box).forEach((b) => (b.onclick = () => { const m = ch.msgs[+b.dataset.say]; Voice.speak(msgText(m), c, m.id); }));
  $$('[data-alt]', box).forEach((b) => (b.onclick = () => { const m = ch.msgs[lastAi]; m.alt = (m.alt + +b.dataset.alt + m.alts.length) % m.alts.length; save(); drawMsgs(); }));
  $$('[data-regen]', box).forEach((b) => (b.onclick = () => regen(lastAi)));
  $$('[data-rate]', box).forEach((b) => (b.onclick = () => { const m = ch.msgs[+b.closest('[data-mi]').dataset.mi]; m.rate = m.rate === b.dataset.rate ? null : b.dataset.rate; save(); drawMsgs();
    if (m.rate === 'down' && +b.closest('[data-mi]').dataset.mi === lastAi) regen(lastAi); }));
  $$('.m.me', box).forEach((el) => onHold(el, () => myMsgMenu(+el.dataset.mi)));
  const r = $('#retry', box); if (r) r.onclick = () => { CH.err = null; ask(); };
}
function refreshTools() { if (CH && cur() && cur().view === 'chat') drawMsgs(); }
function setBusy(b) { CH.busy = b; const s = $('#send'), i = $('#inp'); if (s && i) s.disabled = b || !i.value.trim(); drawMsgs(true); }
async function doSend() {
  const inp = $('#inp'); const text = inp.value.trim(); if (!text || CH.busy) return;
  inp.value = ''; inp.style.height = 'auto'; CH.ch.draft = ''; $('#sugs').innerHTML = '';
  CH.ch.msgs.push({ id: uid(), role: 'me', text, t: Date.now() }); CH.ch.updated = Date.now(); CH.err = null; save();
  await ask();
}
async function ask() {
  const { c, ch } = CH, me = CH;
  setBusy(true);
  try {
    const txt = await Brain.reply(c, ch);
    ch.msgs.push({ id: uid(), role: 'ai', alts: [txt], alt: 0, t: Date.now() }); ch.updated = Date.now(); save();
    if (S.settings.autoVoice) Voice.speak(txt, c, ch.msgs[ch.msgs.length - 1].id);
    afterReply(c, ch);
  } catch (e) { me.err = e.message; }
  if (CH === me) setBusy(false);
}
async function regen(i) {
  const { c, ch } = CH; if (CH.busy) return;
  setBusy(true);
  try { const txt = await Brain.reply(c, ch, i); const m = ch.msgs[i]; m.alts.push(txt); m.alt = m.alts.length - 1; m.rate = null; save(); }
  catch (e) { toast(e.message, 4000); }
  setBusy(false);
}
function afterReply(c, ch) {
  const sent = ch.msgs.filter((m) => m.role === 'me').length;
  const i = CARD_AT.indexOf(sent);
  if (i >= 0 && c.cards && c.cards[i]) setTimeout(() => showCard(c, i, true), 700);
  if (sent % 8 === 0) Brain.remember(c, ch).then(save).catch(() => {});
}
async function inspire() {
  const box = $('#sugs'); if (CH.busy) return;
  if (box.innerHTML) { box.innerHTML = ''; return; }
  box.innerHTML = '<div style="display:flex;justify-content:center;padding:6px"><div class="spin"></div></div>';
  try {
    const list = await Brain.suggest(CH.c, CH.ch);
    box.innerHTML = list.map((s, i) => `<button class="sug" data-s="${i}">${fmt(s)}</button>`).join('');
    $$('[data-s]', box).forEach((b) => (b.onclick = () => { const inp = $('#inp'); inp.value = list[+b.dataset.s]; box.innerHTML = ''; inp.oninput(); inp.focus(); }));
  } catch (e) { box.innerHTML = ''; toast(e.message, 4000); }
}
function myMsgMenu(i) {
  const { ch } = CH, m = ch.msgs[i];
  opts('', [
    { icon: 'copy', label: 'Copy', run: () => { navigator.clipboard && navigator.clipboard.writeText(m.text); toast('Copied'); } },
    { icon: 'pencil', label: 'Edit and resend', run: () => { ch.msgs.splice(i); save(); drawMsgs(true); const inp = $('#inp'); inp.value = m.text; inp.oninput(); inp.focus(); } },
    { icon: 'rotate-ccw', label: 'Rewind chat to here', red: true, run: () => { ch.msgs.splice(i + 1); save(); drawMsgs(true); } },
  ]);
}
function chatMenu() {
  const { c, ch } = CH;
  opts(c.name, [
    { icon: 'user', label: 'View profile', run: () => go('profile', { id: c.id }) },
    { icon: 'brain', label: `Memories (${(ch.memory || []).length})`, run: () => memories() },
    { icon: 'layers', label: 'Moments & cards', run: () => go('moments', { id: c.id }) },
    { icon: 'volume-2', label: 'Read replies aloud', sw: S.settings.autoVoice, run: (b) => { S.settings.autoVoice = !S.settings.autoVoice; save(); $('.switch', b).classList.toggle('on', S.settings.autoVoice); } },
    ...(S.me.age === '14-17' ? [] : [{ icon: 'flame', label: 'Spicy mode 🌶', sw: S.settings.spicy, run: (b) => {
      if (!S.settings.spicy && !confirm('Spicy mode is for adults only. Are you 18 or older?')) return;
      S.settings.spicy = !S.settings.spicy; save(); $('.switch', b).classList.toggle('on', S.settings.spicy); } }]),
    { icon: 'rotate-ccw', label: 'Restart chat', red: true, run: () => { if (!confirm('Start over? Messages and memories are deleted.')) return; delete S.chats[c.id]; save(); App.stack.pop(); openChat(c.id); } },
  ]);
}
function memories() {
  const ch = CH.ch;
  const draw = () => sheet(`<h3>${icon('brain', 20)} Memories</h3><p class="hint" style="margin:0 18px 8px">${esc(CH.c.name)} remembers these about you. They update as you chat.</p>
    <div class="mem">${(ch.memory || []).map((m, i) => `<div class="mi"><span>${esc(m)}</span><button data-del="${i}" class="muted">${icon('x', 18)}</button></div>`).join('') || '<p class="muted">Nothing yet. Keep chatting.</p>'}
    <div style="display:flex;gap:8px;margin:14px 0"><input class="field" id="memNew" placeholder="Add something to remember"><button class="btn sm" id="memAdd">Add</button></div>
    <button class="btn dark" id="memNow">${icon('sparkles', 18)} Update from chat now</button></div>`, (box) => {
    $$('[data-del]', box).forEach((b) => (b.onclick = () => { ch.memory.splice(+b.dataset.del, 1); save(); draw(); }));
    $('#memAdd', box).onclick = () => { const v = $('#memNew', box).value.trim(); if (v) { (ch.memory = ch.memory || []).push(v); save(); draw(); } };
    $('#memNow', box).onclick = async (e) => { e.target.disabled = true; try { await Brain.remember(CH.c, ch); save(); draw(); } catch (er) { toast(er.message, 4000); e.target.disabled = false; } };
  });
  draw();
}
function leftChat(id) {
  const c = charById(id), ch = S.chats[id]; const inp = $('#inp');
  if (ch && inp) ch.draft = inp.value;
  CH = null;
  if (!c || !ch || !S.settings.pings || !S.settings.apiKey || ch.followup) return;
  if (ch.msgs.filter((m) => m.role === 'me').length < 2) return;
  Brain.followup(c, ch).then((text) => { if (text) { ch.followup = { text, at: Date.now() + rand(1.5, 6) * 3600e3 }; save(); } }).catch(() => {});
}

/* Create / edit a character */
const STYLES = { anime: 'anime illustration, detailed, soft cinematic lighting, high quality digital art', real: 'realistic photo, cinematic lighting, shallow depth of field, 35mm', fantasy: 'fantasy digital painting, detailed, dramatic lighting, artstation' };
const TAGS = ['Romance', 'Girlfriend', 'Boyfriend', 'Friend', 'Tsundere', 'Teacher', 'Girl next door', 'Roommate', 'Anime', 'Fantasy', 'Adventure', 'Mystery', 'Funny', 'Sweet', 'Villain', 'Horror', 'Sci-fi', 'Game', 'Advice', 'Roleplay'];
V.create = ({ edit }) => {
  if (!App.form || App.form.for !== (edit || 'new')) {
    const c = edit ? charById(edit) : null;
    App.form = c ? { for: edit, ...JSON.parse(JSON.stringify(c)) } : { for: 'new', name: '', gender: 'female', style: 'anime', look: '', intro: '', personality: '', greeting: '', tags: [], photo: '', pitch: 0 };
  }
  const f = App.form;
  return `<div class="screen"><div class="bar"><button class="ib" data-back>${icon('x', 26)}</button><h2>${edit ? 'Edit character' : 'Create character'}</h2><span style="width:38px"></span></div>
  <div class="scroll pad">
    <button class="btn dark" id="magic" style="margin:4px 0 6px">${icon('wand-sparkles', 20)} Write it for me with AI</button>
    <p class="hint" style="text-align:center">Type an idea in the name or intro first, e.g. “shy librarian who is secretly a spy”.</p>
    <label class="l">Gender</label><div class="chips">${['female', 'male', 'other'].map((g) => `<button class="chip ${f.gender === g ? 'on' : ''}" data-fg="${g}">${g[0].toUpperCase() + g.slice(1)}</button>`).join('')}</div>
    <label class="l">Name</label><input class="field" id="fName" maxlength="40" value="${esc(f.name)}" placeholder="Character name">
    <label class="l">Portrait</label>
    <div class="prow"><div class="portrait" id="pimg">${f.photo ? `<img src="${f.photo}" alt="">` : icon('image', 34)}</div>
      <div class="pbtns2"><div class="chips">${Object.keys(STYLES).map((s) => `<button class="chip ${f.style === s ? 'on' : ''}" data-fs="${s}">${s === 'real' ? 'Realistic' : s[0].toUpperCase() + s.slice(1)}</button>`).join('')}</div>
        <textarea class="field" id="fLook" rows="3" maxlength="300" placeholder="Appearance: hair, eyes, clothes…">${esc(f.look)}</textarea>
        <button class="btn sm" id="gen">${icon('sparkles', 16)} Generate</button><button class="btn sm dark" id="upl">${icon('image', 16)} Upload photo</button></div></div>
    <label class="l">Intro <small>what people see first</small></label><textarea class="field" id="fIntro" rows="3" maxlength="400" placeholder="Who are they? What is the story between you?">${esc(f.intro)}</textarea>
    <label class="l">Personality <small>how they act and talk</small></label><textarea class="field" id="fPers" rows="4" maxlength="1200" placeholder="e.g. Cheerful, teases a lot, uses emojis, secretly lonely…">${esc(f.personality)}</textarea>
    <label class="l">Greeting <small>their first message</small></label><textarea class="field" id="fGreet" rows="3" maxlength="600" placeholder="*waves* Hey! You're new here, right?">${esc(f.greeting)}</textarea>
    <label class="l">Tags</label><div class="chips">${TAGS.map((t) => `<button class="chip ${f.tags.includes(t) ? 'on' : ''}" data-ft="${t}">${t}</button>`).join('')}</div>
    <label class="l">Voice pitch</label><div class="chips">${[['Low', 0.75], ['Normal', 0], ['High', 1.3]].map(([l, v]) => `<button class="chip ${f.pitch === v ? 'on' : ''}" data-fp="${v}">${l}</button>`).join('')}<button class="chip" id="vtest">${icon('volume-2', 16)} Test</button></div>
    <div style="padding:24px 0 calc(var(--bot) + 24px)"><button class="btn" id="fSave">${edit ? 'Save' : 'Create'}</button></div>
  </div></div>`;
};
A.create = () => {
  const f = App.form;
  const sync = () => { f.name = $('#fName').value; f.look = $('#fLook').value; f.intro = $('#fIntro').value; f.personality = $('#fPers').value; f.greeting = $('#fGreet').value; };
  const rerender = (noSync) => { if (!noSync) sync(); const sc = $('.scroll').scrollTop; render(); $('.scroll').scrollTop = sc; };
  $$('[data-fg]').forEach((b) => (b.onclick = () => { f.gender = b.dataset.fg; rerender(); }));
  $$('[data-fs]').forEach((b) => (b.onclick = () => { f.style = b.dataset.fs; rerender(); }));
  $$('[data-ft]').forEach((b) => (b.onclick = () => { const i = f.tags.indexOf(b.dataset.ft); if (i >= 0) f.tags.splice(i, 1); else if (f.tags.length < 4) f.tags.push(b.dataset.ft); rerender(); }));
  $$('[data-fp]').forEach((b) => (b.onclick = () => { f.pitch = +b.dataset.fp; rerender(); }));
  $('#vtest').onclick = () => { sync(); Voice.speak(f.greeting || `Hi, I'm ${f.name || 'your new character'}.`, { id: 'test', gender: f.gender, style: f.style, pitch: f.pitch }, 'test'); };
  $('#upl').onclick = () => { const pi = $('#photoInput'); pi.value = ''; pi.onchange = async () => { if (!pi.files[0]) return; f.photo = await fileToDataURL(pi.files[0], 1080, 0.85); rerender(); }; pi.click(); };
  $('#gen').onclick = async () => {
    sync(); if (!f.look.trim() && !f.name.trim()) return toast('Describe their appearance first');
    const b = $('#gen'); b.disabled = true; $('#pimg').innerHTML = '<div class="spin"></div>';
    const prompt = `${f.look || f.name}, ${f.gender === 'other' ? '' : f.gender + ' character, '}fully clothed, safe for work, ${STYLES[f.style]}, portrait`;
    const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=576&height=1126&nologo=true&model=sana&seed=${randi(1, 99999)}`;
    try { f.photo = await toDataURL(url, 1080, 1024 / 1126); } catch (e) { toast('The free image service is busy (1 image per ~45 s). Try again in a minute, or upload a photo.', 5000); }
    if (cur() && cur().view === 'create') rerender();
  };
  $('#magic').onclick = async () => {
    sync(); const b = $('#magic'); b.disabled = true; b.innerHTML = '<div class="spin"></div>';
    try { const d = await Brain.draft([f.name, f.intro].filter(Boolean).join('. '), f.gender);
      Object.assign(f, { name: d.name || f.name, intro: d.intro || f.intro, personality: d.personality || f.personality, greeting: d.greeting || f.greeting, look: d.look || f.look,
        tags: (d.tags || []).map((t) => TAGS.find((x) => x.toLowerCase() === String(t).toLowerCase())).filter(Boolean).slice(0, 4) });
    } catch (e) { toast(e.message, 4000); }
    if (cur() && cur().view === 'create') rerender(true);
  };
  $('#fSave').onclick = () => {
    sync();
    if (!f.name.trim()) return toast('Give your character a name');
    if (!f.intro.trim() || !f.greeting.trim()) return toast('Add an intro and a greeting');
    if (!f.photo) return toast('Generate or upload a portrait');
    const data = { name: f.name.trim(), gender: f.gender, style: f.style, look: f.look, intro: f.intro.trim(), personality: f.personality.trim() || f.intro.trim(), greeting: f.greeting.trim(), tags: f.tags, photo: f.photo, pitch: f.pitch, custom: true, cards: [] };
    if (f.for !== 'new') { Object.assign(charById(f.for), data); save(); App.form = null; back(); return; }
    const c = { id: 'u-' + uid(), ...data, created: Date.now() };
    S.custom.unshift(c); App.feedOrder = null; App.form = null; save();
    App.stack = []; App.tab = 'me'; App.meSeg = 'created'; toast(`${c.name} is ready`); openChat(c.id);
  };
};

/* load an image (local or remote) into a JPEG data URL, optionally cropping the bottom (watermark) */
function toDataURL(src, maxDim = 1080, keep = 1) {
  return new Promise((res, rej) => {
    const im = new Image(); if (/^https?:/.test(src)) im.crossOrigin = 'anonymous';
    const t = setTimeout(() => rej(new Error('timeout')), 120000);
    im.onload = () => { clearTimeout(t);
      try { const h = Math.round(im.naturalHeight * keep), s = Math.min(1, maxDim / Math.max(im.naturalWidth, h));
        const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * s); c.height = Math.round(h * s);
        c.getContext('2d').drawImage(im, 0, 0, im.naturalWidth, h, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.85));
      } catch (e) { rej(e); } };
    im.onerror = () => { clearTimeout(t); rej(new Error('image failed')); };
    im.src = src;
  });
}

/* Me */
V.me = () => {
  const lists = { created: S.custom, liked: allChars().filter((c) => S.likes.includes(c.id)), following: allChars().filter((c) => S.follows.includes(c.id)) };
  const L = lists[App.meSeg];
  return `<div class="screen with-tabs"><div class="bar"><h1>Me</h1><button class="ib" data-go="settings">${icon('settings', 24)}</button></div><div class="scroll">
    <div class="mehead"><div class="bigav">${esc((S.me.name || '?')[0].toUpperCase())}</div><div><div style="font-size:22px;font-weight:800">${esc(S.me.name)}</div>
      <div class="muted">${Object.keys(S.chats).length} chats · ${S.follows.length} following</div></div></div>
    <div class="seg">${[['created', 'Created'], ['liked', 'Liked'], ['following', 'Following']].map(([k, l]) => `<button data-seg="${k}" class="${App.meSeg === k ? 'on' : ''}">${l} ${lists[k].length}</button>`).join('')}</div>
    <div class="grid2">${L.map(cardHTML).join('') || `<div class="empty" style="grid-column:span 2">${App.meSeg === 'created' ? `<div class="big">✨</div>Create your own character.<br><br><button class="btn sm" data-go="create" style="margin:auto">${icon('plus', 16)} Create</button>` : 'Nothing here yet.'}</div>`}</div>
  </div></div>`;
};
A.me = () => $$('[data-seg]').forEach((b) => (b.onclick = () => { App.meSeg = b.dataset.seg; render(); }));

V.settings = () => {
  const s = S.settings;
  return `<div class="screen"><div class="bar"><button class="ib" data-back>${icon('chevron-left', 26)}</button><h2>Settings</h2><span style="width:38px"></span></div><div class="scroll pad">
    <label class="l">Your name</label><input class="field" id="sName" maxlength="30" value="${esc(S.me.name)}">
    <label class="l">Gender</label><div class="chips">${['male', 'female', 'other'].map((g) => `<button class="chip ${S.me.gender === g ? 'on' : ''}" data-sg="${g}">${g[0].toUpperCase() + g.slice(1)}</button>`).join('')}</div>
    <label class="l">Age</label><div class="chips">${['14-17', '18-20', '21-23', '24-26', '26+'].map((a) => `<button class="chip ${S.me.age === a ? 'on' : ''}" data-sa="${a}">${a}</button>`).join('')}</div>
    <label class="l">${icon('key-round', 16)} OpenRouter API key</label><input class="field" id="sKey" placeholder="sk-or-..." autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(s.apiKey)}">
    <p class="hint">Get one at openrouter.ai → Keys. It is stored only on this phone.</p>
    <label class="l">AI model</label><input class="field" id="sModel" value="${esc(s.model)}" autocapitalize="off" spellcheck="false">
    <div class="chips" style="margin-top:8px">${MODEL_SUGGESTIONS.map((m) => `<button class="chip ${s.model === m ? 'on' : ''}" data-m="${m}">${m.split('/')[1]}</button>`).join('')}</div>
    <label class="l">${icon('volume-2', 16)} Voice</label>
    <div class="chips"><button class="chip ${s.voiceMode === 'ai' ? 'on' : ''}" data-vm="ai">✨ AI voice (most natural)</button><button class="chip ${s.voiceMode !== 'ai' ? 'on' : ''}" data-vm="phone">iPhone voice (free)</button></div>
    ${s.voiceMode === 'ai' ? `<div class="chips" style="margin-top:10px">${['', ...AI_VOICES].map((v) => `<button class="chip ${s.aiVoice === v ? 'on' : ''}" data-av="${v}">${v ? v[0].toUpperCase() + v.slice(1) : 'Auto (each girl her own)'}</button>`).join('')}</div>
      <p class="hint">Real AI girl voices from your OpenRouter key (about 1–2 cents per message read aloud). If it fails, the iPhone voice is used.</p>`
    : `<p class="hint">Best iPhone voice found: <b>${esc(Voice.bestPhoneVoiceName())}</b>. For a much more natural girl voice, download a Premium voice: iPhone Settings → Accessibility → Spoken Content → Voices → English → <b>Ava (Premium)</b> or <b>Zoe (Premium)</b>.</p>`}
    <button class="btn sm dark" id="vTest" style="margin-top:10px">${icon('play', 16)} Test voice</button>
    <div class="list" style="margin:18px -16px 0">
      <div class="li">${icon('volume-2', 20)}<span>Read replies aloud</span><button class="switch ${s.autoVoice ? 'on' : ''}" data-sw="autoVoice"></button></div>
      ${S.me.age === '14-17' ? '' : `<div class="li">${icon('flame', 20)}<span>Spicy mode 🌶 <small class="muted" style="display:block;font-size:12px">18+ · max flirting, kisses and romance 🔥 (not explicit)</small></span><button class="switch ${s.spicy ? 'on' : ''}" id="spicy"></button></div>`}
      <div class="li">${icon('bell', 20)}<span>Characters message me first</span><button class="switch ${s.pings ? 'on' : ''}" data-sw="pings"></button></div>
      <div class="li" id="wipe" style="color:#FF6B6B">${icon('trash-2', 20)}<span>Delete all data</span></div>
    </div>
    <p class="hint" style="text-align:center;margin:24px 0 40px">Wanas · characters are fictional and AI-generated</p></div></div>`;
};
A.settings = () => {
  const s = S.settings;
  const keep = () => { S.me.name = $('#sName').value.trim() || S.me.name; s.apiKey = $('#sKey').value.trim(); s.model = $('#sModel').value.trim() || DEFAULT_MODEL; save(); };
  ['#sName', '#sKey', '#sModel'].forEach((k) => ($(k).onchange = keep));
  $$('[data-m]').forEach((b) => (b.onclick = () => { keep(); s.model = b.dataset.m; save(); render(); }));
  $$('[data-sg]').forEach((b) => (b.onclick = () => { keep(); S.me.gender = b.dataset.sg; save(); render(); }));
  $$('[data-sa]').forEach((b) => (b.onclick = () => { keep(); S.me.age = b.dataset.sa; if (S.me.age === '14-17') s.spicy = false; save(); render(); }));
  $$('[data-sw]').forEach((b) => (b.onclick = () => { s[b.dataset.sw] = !s[b.dataset.sw]; b.classList.toggle('on', s[b.dataset.sw]); save(); }));
  $$('[data-vm]').forEach((b) => (b.onclick = () => { keep(); s.voiceMode = b.dataset.vm; save(); render(); }));
  $$('[data-av]').forEach((b) => (b.onclick = () => { keep(); s.aiVoice = b.dataset.av; save(); render(); }));
  $('#vTest').onclick = () => { keep(); const c = BUILTIN[0]; Voice.speak("Hey you! I missed you today. *smiles* Tell me everything, okay?", c, 'vtest'); };
  const sp = $('#spicy'); if (sp) sp.onclick = () => {
    if (!s.spicy && !confirm('Spicy mode is for adults only. Are you 18 or older?')) return;
    s.spicy = !s.spicy; sp.classList.toggle('on', s.spicy); save();
  };
  $('#wipe').onclick = async () => { if (!confirm('Delete all chats, characters and settings?')) return; S = freshState(); await Store.set('state', S); App.ob = null; App.stack = []; render(); };
};

/* ---------- characters text you first ---------- */
function deliverFollowups() {
  const now = Date.now(); let n = 0;
  Object.entries(S.chats).forEach(([id, ch]) => {
    if (ch.followup && ch.followup.at <= now) {
      ch.msgs.push({ id: uid(), role: 'ai', alts: [ch.followup.text], alt: 0, t: ch.followup.at });
      ch.updated = ch.followup.at; ch.unread = (ch.unread || 0) + 1; delete ch.followup; n++;
    }
  });
  if (n) save();
  return n;
}
function scheduleNotifications() {
  const now = Date.now();
  const items = Object.entries(S.chats).filter(([, ch]) => ch.followup && ch.followup.at > now).map(([id, ch]) => {
    const c = charById(id); return c && { id: 'f' + id, title: c.name, body: ch.followup.text.replace(/\*[^*]*\*/g, '').trim(), delay: Math.round((ch.followup.at - now) / 1000) };
  }).filter(Boolean);
  if (items.length) Native.notify({ op: 'schedule', items });
}

/* ---------- start ---------- */
(async function main() {
  S = await Store.get('state', null);
  S = { ...freshState(), ...(S || {}) };
  S.settings = { ...freshState().settings, ...S.settings };
  deliverFollowups();
  render();
  window.__onBackground = () => { if (CH) { const inp = $('#inp'); if (inp) CH.ch.draft = inp.value; } saveSoon.flush(); scheduleNotifications(); };
  window.__onForeground = () => { Native.notify({ op: 'clear' }); if (deliverFollowups() && (!cur() || cur().view !== 'chat')) render(); };
  Native.notify({ op: 'clear' });
  document.addEventListener('visibilitychange', () => { if (document.hidden) window.__onBackground(); else window.__onForeground(); });
  const standalone = window.navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  if (!Native.has('store') && !standalone && /iPhone|iPad|iPod/.test(navigator.userAgent) && !S.a2hsDone) {
    setTimeout(() => sheet(`<div class="unlock"><h2>Install Wanas</h2><p class="muted" style="margin:10px 0 18px">For full screen and to keep your chats, add it to your Home Screen:<br><br>1. Tap the <b>Share</b> button ${icon('share-2', 16)} in Safari<br>2. Choose <b>Add to Home Screen</b></p><button class="btn" id="a2h">Got it</button></div>`,
      (box) => ($('#a2h', box).onclick = () => { S.a2hsDone = true; save(); closeSheet(); })), 1200);
  }
  window.__ready = true;
})();
