'use strict';
/* Story viewer (tap, hold to pause, swipe down to close, swipe sideways for the next person) and Reels. */

const Story = {
  open: false, users: [], ui: 0, ii: 0, items: [], owner: null, mine: false, mode: 'user', title: '',
  elapsed: 0, last: 0, paused: false, raf: 0, dur: 5500, loaded: false,
  el() { return $('#story'); },
  openUser(id) {
    const list = id === 'me' ? ['me'] : storyUsers();
    this.users = list.includes(id) ? list : [id];
    this.ui = this.users.indexOf(id); this.mode = 'user'; this.title = ''; this.show(); this.load(true);
  },
  openItems(owner, items, { title = '', start = 0, mode = 'hl' } = {}) {
    if (!items.length) return;
    this.users = [owner]; this.ui = 0; this.mode = mode; this.title = title;
    this.owner = owner; this.mine = owner === 'me'; this.items = items; this.ii = start; this.show(); this.draw();
  },
  load(firstUnseen, atEnd) {
    this.owner = this.users[this.ui]; this.mine = this.owner === 'me';
    this.items = storyItems(this.owner);
    if (!this.items.length) { this.close(); return; }
    const seen = S.storySeen[this.owner] || [];
    this.ii = atEnd ? this.items.length - 1 : firstUnseen ? Math.max(0, this.items.findIndex((x) => !seen.includes(x.id))) : 0;
    this.draw();
  },
  show() {
    Voice.stop();
    const el = this.el(); el.classList.remove('hidden', 'closing'); void el.offsetWidth; el.classList.add('on');
    this.open = true; this.paused = false; this.last = performance.now();
    cancelAnimationFrame(this.raf); this.raf = requestAnimationFrame((t2) => this.loop(t2));
  },
  draw() {
    const it = this.items[this.ii]; if (!it) return;
    const o = this.owner, mineSt = this.mine && S.myStories.find((s) => s.id === it.id);
    this.elapsed = 0; this.loaded = false;
    const liked = !!S.storyLiked[it.id];
    const foot = this.mine
      ? `<div class="st-f mine"><button data-act="stViewers">${avatarsStack(mineSt ? mineSt.viewers : [])}<span>${t('activity')}${mineSt ? ' · ' + mineSt.viewers.length : ''}</span></button><span class="spacer"></span>
          <button data-act="stHighlight" aria-label="${t('highlight')}">${icon('heart', 22)}<small>${t('highlight')}</small></button><button data-act="stSave" aria-label="${t('pvSave')}">${icon('download', 22)}<small>${t('save')}</small></button><button data-act="stDelete" aria-label="${t('del')}">${icon('trash-2', 22)}<small>${t('del')}</small></button></div>`
      : `<div class="st-quick"><small>${t('quickReactions')}</small><div>${QUICK.map((q) => `<button type="button" data-e="${q}">${q}</button>`).join('')}</div></div><div class="st-f"><input id="stMsg" placeholder="${t('sendMessage')}" autocomplete="off" dir="auto"><button class="st-like ${liked ? 'on' : ''}" data-act="stLike" aria-label="like">${icon('heart', 27)}</button><button data-act="stSend" aria-label="${t('send')}">${icon('send', 25)}</button></div>`;
    this.el().innerHTML = `<div class="st-wrap">
      <div class="st-bg" style="${genBg(it.src)}" ${genBgAttr(it.src)}></div>
      <div class="st-media"><img id="stImg" class="${it.filter && it.filter !== 'normal' ? 'f-' + it.filter : ''}" ${Gen.isGen(it.src) ? Gen.imgAttrs(it.src) : `src="${esc(it.src)}"`} alt=""></div>
      <div class="st-top"><div class="st-bars">${this.items.map((x, k) => `<i><b style="width:${k < this.ii ? 100 : 0}%"></b></i>`).join('')}</div>
        <div class="st-h"><button data-act="stProfile">${avatar(o, 32, { ring: false })}</button><b dir="ltr">${esc(o === 'me' ? t('yourStory') : handleOf(o))}</b>${tick(o)}<small>${this.title ? esc(this.title) : ago(it.at || Date.now())}</small>${it.cf ? `<span class="st-cf">${icon('star', 11, 0)}${t('closeFriends')}</span>` : ''}<span class="spacer"></span>
          ${it.post ? `<button class="st-pill" data-act="stPost">${t('viewPost')}</button>` : ''}<button data-act="stClose" aria-label="close">${icon('x', 28)}</button></div></div>
      ${it.text ? `<div class="st-cap" dir="auto"><span style="${capStyle(it)}">${esc(it.text)}</span></div>` : ''}${it.poll ? pollHTML(it.poll, it.id, this.mine) : ''}${it.slider ? sliderHTML(it.slider, it.id) : ''}${it.ask ? askHTML(it.ask, it.id, this.mine) : ''}${it.quiz ? quizHTML(it.quiz, it.id) : ''}${it.cd ? countdownHTML(it.cd, it.id) : ''}${foot}
      <i class="st-heart">${icon('heart', 110, 0)}</i></div>`;
    const im = $('#stImg');
    const ok = () => { if (!im.dataset.gen) this.loaded = true; };
    im.onload = ok;
    if (im.complete && im.naturalWidth) ok(); else { im.onerror = () => { this.loaded = true; this.elapsed = this.dur - 600; }; }
    if (o !== 'me' && this.mode === 'user') { const s = (S.storySeen[o] = S.storySeen[o] || []); if (!s.includes(it.id)) { s.push(it.id); if (s.length > 200) s.splice(0, s.length - 200); save(); } }
    this.bind();
  },
  bind() {
    const w = $('.st-wrap', this.el()); let d = null, hold = null;
    const inUI = (e) => e.target.closest('.st-f, .st-h button, .st-pill, input, .st-quick button, .st-poll, .st-slider, .st-ask, .st-quiz, .st-cd');
    w.addEventListener('pointerdown', (e) => {
      if (inUI(e)) return;
      if (w.classList.contains('typing')) { const i = $('#stMsg'); if (i) i.blur(); return; }
      d = { x: e.clientX, y: e.clientY, t: Date.now() };
      hold = setTimeout(() => { this.paused = true; w.classList.add('held'); }, 180);
    });
    w.addEventListener('pointermove', (e) => { if (!d) return; const dy = e.clientY - d.y; if (dy > 0) w.style.transform = `translateY(${dy * 0.6}px) scale(${1 - Math.min(0.15, dy / 2000)})`; });
    const up = (e) => {
      clearTimeout(hold); w.classList.remove('held');
      if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y, dt = Date.now() - d.t; d = null; w.style.transform = '';
      if (dy > 110) { this.close(); return; }
      if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy)) { const fwd = (dx < 0) !== (LANG === 'ar'); if (fwd) this.nextUser(); else this.prevUser(); return; }
      if (dt < 220 && Math.abs(dx) < 12 && Math.abs(dy) < 12) {
        const r = w.getBoundingClientRect(), left = (e.clientX - r.left) < r.width * 0.3;
        if (left !== (LANG === 'ar')) this.prev(); else this.next();
      }
      this.paused = false;
    };
    w.addEventListener('pointerup', up); w.addEventListener('pointercancel', () => { clearTimeout(hold); d = null; w.style.transform = ''; this.paused = false; });
    w.addEventListener('pointerdown', (e) => { const b = e.target.closest('.st-poll .po[data-v]'); if (!b) return; e.preventDefault(); votePoll(b.closest('.st-poll').dataset.sid, b.dataset.v); });
    bindSlider(w); bindQuiz(w); bindCountdown(w);
    const inp = $('#stMsg');
    if (inp) {
      inp.addEventListener('focus', () => { this.paused = true; w.classList.add('typing'); });
      inp.addEventListener('blur', () => { setTimeout(() => { if (!inp.value) { this.paused = false; w.classList.remove('typing'); } }, 120); });
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); this.reply(); } });
      inp.addEventListener('input', () => w.classList.toggle('hasText', !!inp.value));
      // react on touch-down so the keyboard closing cannot swallow the tap
      $$('.st-quick button', w).forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.quick(b.dataset.e); }));
    }
  },
  loop(now) {
    if (!this.open) return;
    const dt = Math.min(100, now - this.last); this.last = now;
    if (!this.paused && this.loaded && !document.hidden) this.elapsed += dt;
    const bar = $$('.st-bars b', this.el())[this.ii];
    if (bar) bar.style.width = Math.min(100, (this.elapsed / this.dur) * 100) + '%';
    if (this.elapsed >= this.dur) this.next();
    this.raf = requestAnimationFrame((t2) => this.loop(t2));
  },
  next() { if (this.ii < this.items.length - 1) { this.ii++; this.draw(); } else this.nextUser(); },
  prev() { if (this.ii > 0) { this.ii--; this.draw(); } else if (this.ui > 0 && this.mode === 'user') { this.ui--; this.load(false, true); } else { this.elapsed = 0; } },
  nextUser() { if (this.mode === 'user' && this.ui < this.users.length - 1) { this.ui++; this.cube('l'); this.load(true); } else this.close(); },
  prevUser() { if (this.mode === 'user' && this.ui > 0) { this.ui--; this.cube('r'); this.load(true); } else { this.elapsed = 0; } },
  cube(dir) { const el = this.el(); el.classList.remove('cube-l', 'cube-r'); void el.offsetWidth; el.classList.add('cube-' + dir); },
  close() {
    if (!this.open) return; this.open = false; cancelAnimationFrame(this.raf);
    const el = this.el(); el.classList.add('closing'); el.classList.remove('on');
    setTimeout(() => { el.classList.add('hidden'); el.innerHTML = ''; }, 260);
    if (['home', 'profile', 'char'].includes(cur().v)) render();
  },
  cur() { return this.items[this.ii]; },
  like() {
    const it = this.cur(); if (!it) return;
    const on = !S.storyLiked[it.id];
    if (on) S.storyLiked[it.id] = 1; else delete S.storyLiked[it.id];
    const b = $('.st-like', this.el()); if (b) b.classList.toggle('on', on);
    if (on) { const h = $('.st-heart', this.el()); h.classList.remove('go'); void h.offsetWidth; h.classList.add('go'); if (Math.random() < 0.3) S.queue.push({ at: sec(20, 300), kind: 'dmreply', who: this.owner, hint: `The human liked your story${it.text ? ' ("' + it.text + '")' : ''}. Send a short cute message about it.` }); }
    save();
  },
  reply() {
    const inp = $('#stMsg'), text = inp ? inp.value.trim() : ''; if (!text) return;
    const it = this.cur(), o = this.owner;
    (S.dms[o] = S.dms[o] || []).push({ id: uid(), from: 'me', text, at: Date.now(), kind: 'story', story: { src: it.src, mine: false, desc: it.text || '' } });
    S.queue.push({ at: sec(4, 40), kind: 'dmreply', who: o, hint: `The human just replied to your story${it.text ? ' that says "' + it.text + '"' : ''} with: "${text}". Answer them.` });
    save(); inp.value = ''; inp.blur(); toast(t('sent')); this.paused = false;
  },
  quick(emo) {
    const it = this.cur(), o = this.owner; if (!it || this.mine) return;
    (S.dms[o] = S.dms[o] || []).push({ id: uid(), from: 'me', text: emo, at: Date.now(), kind: 'story', story: { src: it.src, mine: false, desc: it.text || '' } });
    S.queue.push({ at: sec(4, 60), kind: 'dmreply', who: o, hint: `The human reacted ${emo} to your story${it.text ? ' that says "' + it.text + '"' : ''}. Answer them briefly.` });
    save();
    const w = $('.st-wrap', this.el()), inp = $('#stMsg');
    if (inp) { inp.value = ''; inp.blur(); }
    w.classList.remove('typing', 'hasText');
    const fx = document.createElement('div'); fx.className = 'st-fly';
    fx.innerHTML = [0, 1, 2, 3, 4, 5, 6].map((k) => `<i style="inset-inline-start:${8 + k * 13}%;animation-delay:${(k % 3) * 90 + k * 25}ms">${emo}</i>`).join('');
    w.appendChild(fx); setTimeout(() => fx.remove(), 1800);
    if (navigator.vibrate) navigator.vibrate(10);
    toast(t('sent'), 1100); setTimeout(() => { this.paused = false; }, 900);
  },
  refreshSeen() { const b = $('.st-f.mine [data-act="stViewers"]', this.el()); const st = S.myStories.find((s) => s.id === (this.cur() || {}).id); if (b && st) b.innerHTML = `${avatarsStack(st.viewers)}<span>${t('activity')} · ${st.viewers.length}</span>`; },
};
const avatarsStack = (ids) => `<span class="av3">${ids.slice(-3).map((id) => avatar(id, 22, { ring: false })).join('')}</span>`;
const QUICK = ['😂', '😮', '😍', '😢', '👏', '🔥', '🎉', '💯'];
function storyViewersSheet() {
  const st = S.myStories.find((s) => s.id === (Story.cur() || {}).id); if (!st) return;
  Story.paused = true;
  sheet(`<div class="sh-h"><b>${icon('eye', 18)} ${st.viewers.length} ${t('viewers')}</b></div>${st.ask ? askResponsesHTML(st) + '<div class="sec-h"></div>' : ''}<div class="list">${st.viewers.length ? st.viewers.slice().reverse().map((id) => personRow(id, st.poll && st.poll.votes[id] ? `${t('voted')}: ${st.poll[st.poll.votes[id]]}` : nameOf(id), st.likes.includes(id) ? `<span class="redheart">${icon('heart', 18, 0)}</span>` : `<button class="ib" data-act="stMsgTo" data-id="${id}">${icon('send', 20)}</button>`)).join('') : `<p class="muted pad">${t('noViewers')}</p>`}</div>`);
}
async function addMyStory(dataOrRef, text = '', filter = 'normal', cf = false, poll = null, look = {}) {
  const media = dataOrRef.startsWith('data:') || dataOrRef.startsWith('http') ? await Media.put(dataOrRef) : dataOrRef;
  const st = { id: uid(), media, text, filter, at: Date.now(), viewers: [], likes: [] }; if (cf) st.cf = true; if (poll) st.poll = { ...poll, votes: {} }; if (look.tc) st.tc = look.tc; if (look.tbg) st.tbg = true; if (look.ask) st.ask = { q: look.ask.q, answers: [] };
  S.myStories.push(st); if (S.myStories.length > 200) S.myStories = S.myStories.slice(-200);
  save(); Engine.reactToMyStory(st); return st;
}
function highlightSheet() {
  const it = Story.cur(); if (!it) return; Story.paused = true;
  const st = S.myStories.find((s) => s.id === it.id); if (!st) return;
  sheet(`<div class="sh-h"><b>${t('addToHighlight')}</b></div><div class="hls sheet-hls">${S.highlights.map((h) => `<button class="hl" data-act="hlAdd" data-id="${h.id}"><span class="hl-c">${h.items[0] ? `<img src="${Media.url(h.items[0])}" alt="">` : ''}</span><small>${esc(h.title)}</small></button>`).join('')}
    <button class="hl" data-act="hlAdd" data-id="new"><span class="hl-c new">${icon('plus', 26, 1.6)}</span><small>${t('new')}</small></button></div>`);
}

/* ---------- reels ---------- */
function reelPool() {
  return S.posts.filter((p) => p.author !== 'me' && !p.hidden && !S.muted.includes(p.author) && !isBlocked(p.author) && hasPhoto(p));
}
function reelHTML(p) {
  const c = charById(p.author) || {}, ph = postPhotos(p), n = p.likes + (p.likedByMe ? 1 : 0);
  const media = ph.length > 1 ? `<div class="car" data-n="${ph.length}"><div class="car-t">${ph.map((u) => `<div class="car-i">${img(u, 'kb')}</div>`).join('')}</div></div>` : img(ph[0], 'kb');
  return `<section class="reel" data-rid="${p.id}"><div class="reel-m" data-dbl="${p.id}">${media}<i class="burst">${icon('heart', 110, 0)}</i></div><div class="reel-shade"></div>
    <div class="reel-side">
      <button data-act="like" data-id="${p.id}" class="lk ${p.likedByMe ? 'on' : ''}">${icon('heart', 30)}<span data-rlikes="${p.id}">${fmtN(n)}</span></button>
      ${p.noComments ? '' : `<button data-act="comments" data-id="${p.id}">${icon('message-circle', 29)}<span data-rcom="${p.id}">${fmtN(p.comments.length)}</span></button>`}
      <button data-act="share" data-id="${p.id}">${icon('send', 28)}<span>${fmtN(Math.round(n / 9))}</span></button>
      <button data-act="save" data-id="${p.id}" class="sv ${p.saved ? 'on' : ''}">${icon('bookmark', 28)}</button>
      <button data-act="pmenu" data-id="${p.id}">${icon('ellipsis', 26)}</button>
      <span class="reel-disc">${avatar(p.author, 30, { ring: false })}</span></div>
    <div class="reel-info"><div class="reel-who"><button data-act="char" data-id="${p.author}">${avatar(p.author, 34)}</button><b dir="ltr" data-act="char" data-id="${p.author}">${esc(c.handle || '')}</b>${tick(p.author)}
      ${!isFollowing(p.author) ? `<button class="fpill w" data-act="follow" data-id="${p.author}">${t('follow')}</button>` : ''}</div>
      ${p.text ? `<div class="reel-cap ${App.expanded['rc' + p.id] ? 'open' : ''}" data-act="reelCap" data-id="${p.id}" dir="auto">${richText(p.text)}</div>` : ''}
      <div class="reel-audio" data-act="reelMute">${icon('music', 13)}<span class="clip1">${esc(c.handle || '')} · ${t('originalAudio')}${p.location ? ' · ' + esc(p.location) : ''}</span></div></div></section>`;
}
function reelKey(p) { return 'reel:' + p.id + ':' + p.author; }
function reelSoundIcon() { return icon(App.reelsMuted ? 'volume-x' : 'volume-2', 25); }
// turn reel music on/off (tap on a reel or the speaker button)
function reelSound(mute, reelEl) {
  App.reelsMuted = mute; S.settings.reelsMuted = mute; save();
  const b = $('.reels-hd [data-act="reelMute"]'); if (b) b.innerHTML = reelSoundIcon();
  if (mute) Music.stop(); else { const p = S.posts.find((x) => x.id === App.reelOn); if (p) Music.play(reelKey(p), p.author); }
  const r = reelEl || $(`.reel[data-rid="${App.reelOn}"]`);
  if (r) { const old = $('.reel-snd', r); if (old) old.remove(); r.insertAdjacentHTML('beforeend', `<i class="reel-snd">${icon(mute ? 'volume-x' : 'volume-2', 30)}</i>`); setTimeout(() => { const f = $('.reel-snd', r); if (f) f.remove(); }, 900); }
}
V.reels = () => {
  if (App.reelsMuted == null) App.reelsMuted = !!S.settings.reelsMuted;
  if (!App.reels || App.reels.filter((id) => S.posts.some((p) => p.id === id)).length < 3) App.reels = shuffle(reelPool()).map((p) => p.id);
  App.reelsN = Math.max(App.reelsN || 0, 5);
  const list = App.reels.slice(0, App.reelsN).map((id) => S.posts.find((p) => p.id === id)).filter(Boolean);
  return {
    head: `<div class="hd reels-hd"><h1>${t('reels')}</h1><div class="hd-r"><button class="ib" data-act="reelMute" aria-label="${t('reelSound')}">${reelSoundIcon()}</button><button class="ib" data-act="tab" data-v="create">${icon('camera', 25)}</button></div></div>`,
    html: list.length ? `${list.map(reelHTML).join('')}<div id="more" class="more reel-more">${spinner()}</div>` : empty('clapperboard', t('noReels'), t('noReelsSub')),
    full: true, cls: 'reels-v', after: bindReels,
  };
};
let reelObs = null;
function bindReels(view) {
  if (reelObs) reelObs.disconnect();
  reelObs = new IntersectionObserver((ents) => {
    ents.forEach((e) => {
      const r = e.target, id = r.dataset.rid;
      if (e.isIntersecting && e.intersectionRatio > 0.6) {
        r.classList.add('on'); App.reelOn = id;
        if (!App.reelsMuted) { const p = S.posts.find((x) => x.id === id); if (p) Music.play(reelKey(p), p.author); }
      } else r.classList.remove('on');
    });
  }, { root: view, threshold: [0, 0.6, 1] });
  $$('.reel', view).forEach((r) => reelObs.observe(r));
}
async function appendReels() {
  if (cur().v !== 'reels') return;
  const have = App.reelsN;
  if (have >= App.reels.length) {
    const seen = new Set(App.reels), fresh = shuffle(reelPool().filter((p) => !seen.has(p.id)));
    if (fresh.length) App.reels.push(...fresh.map((p) => p.id));
    else if (S.settings.apiKey && !App.generating) { await refreshFeed(4, { quiet: true }); const s2 = new Set(App.reels); App.reels.push(...shuffle(reelPool().filter((p) => !s2.has(p.id))).map((p) => p.id)); }
    else App.reels.push(...shuffle(reelPool()).map((p) => p.id)); // loop around
  }
  if (cur().v !== 'reels') return;
  App.reelsN += 5;
  const add = App.reels.slice(have, App.reelsN).map((id) => S.posts.find((p) => p.id === id)).filter(Boolean);
  const m = $('#more'); if (!m) return;
  m.insertAdjacentHTML('beforebegin', add.map(reelHTML).join(''));
  const view = $('#view'); $$('.reel', view).forEach((r) => reelObs && reelObs.observe(r));
  watchMore();
}
