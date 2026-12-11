'use strict';
/* Live videos, audio / video calls, in-app message banners, swipe to messages, blocking and story polls. */

Object.assign(window.ICONS, {
  'phone-off': '<path d="M10.1 13.9a14 14 0 0 0 3.73 2.67 1 1 0 0 0 1.22-.3l.35-.47A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 7.27 16.73"/><path d="M22 2 2 22"/><path d="M4.76 13.58A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.47.35a1 1 0 0 0-.29 1.23l.24.47"/>',
  'mic-off': '<path d="M2 2l20 20"/><path d="M18.89 13.23A7.12 7.12 0 0 0 19 12v-2"/><path d="M5 10v2a7 7 0 0 0 12 5"/><path d="M15 9.34V5a3 3 0 0 0-5.68-1.33"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12"/><path d="M12 19v3"/>',
  'video-off': '<path d="M10.66 6H14a2 2 0 0 1 2 2v2.5l5.25-3.06A.5.5 0 0 1 22 7.87v8.26"/><path d="M16 16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h2"/><path d="M2 2l20 20"/>',
  ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
  radio: '<path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9"/><path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5"/><circle cx="12" cy="12" r="2"/><path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5"/><path d="M19.1 4.9C23 8.8 23 15.1 19.1 19"/>',
});

Object.assign(STR.en, {
  live: 'LIVE', liveNow: 'Live now', comment: 'Comment…', joined: 'joined', youJoined: 'You joined', liveEnded: 'This live video has ended.', nLive: 'started a live video. Watch it before it ends!',
  calling: 'Calling…', ringing: 'Ringing…', audioCall: 'Audio call', videoCall: 'Video call', callBack: 'Call back', saySomething: 'Say something…', cameraOff: 'Camera off',
  speaker: 'Speaker', muteMic: 'Mute', camera: 'Camera', endCall: 'End', youCalled: 'You called', calledYou: 'Called you',
  block: 'Block', unblock: 'Unblock', blockQ: 'Block {u}?', blockSub: 'They won\'t be able to message you or find your profile, posts or stories. They won\'t be notified that you blocked them.',
  blockedT: 'You blocked {u}', unblockedT: 'You unblocked {u}', blocked: 'Blocked', blockedAccounts: 'Blocked accounts', noBlocked: 'You haven\'t blocked anyone',
  youBlockedT: 'You blocked this account', youBlockedSub: 'Unblock them to see their posts and send messages.', cantMsg: 'You can\'t message this account unless you unblock them.',
  poll: 'Poll', askQuestion: 'Ask a question…', optionA: 'Option 1', optionB: 'Option 2', yes: 'Yes', no: 'No', votes: 'votes', vote1: 'vote', addPoll: 'Add poll', removePoll: 'Remove poll', voted: 'Voted',
});
Object.assign(STR.ar, {
  live: 'مباشر', liveNow: 'مباشر هلّق', comment: 'اكتب تعليق…', joined: 'انضمّ', youJoined: 'انضمّيت', liveEnded: 'خلص البث المباشر.', nLive: 'بلّش بث مباشر. الحق شوفه قبل ما يخلص!',
  calling: 'عم يتصل…', ringing: 'عم يرن…', audioCall: 'مكالمة صوتية', videoCall: 'مكالمة فيديو', callBack: 'رجّع اتصل', saySomething: 'احكي اشي…', cameraOff: 'الكاميرا مسكّرة',
  speaker: 'السمّاعة', muteMic: 'كتم', camera: 'الكاميرا', endCall: 'إنهاء', youCalled: 'اتصلت', calledYou: 'اتصل فيك',
  block: 'حظر', unblock: 'إلغاء الحظر', blockQ: 'حظر {u}؟', blockSub: 'ما رح يقدر يبعتلك رسائل أو يشوف حسابك أو منشوراتك أو قصصك، وما رح يوصله إشعار إنك حظرته.',
  blockedT: 'حظرت {u}', unblockedT: 'لغيت حظر {u}', blocked: 'المحظورين', blockedAccounts: 'الحسابات المحظورة', noBlocked: 'ما حظرت حدا',
  youBlockedT: 'إنت حاظر هالحساب', youBlockedSub: 'لغي الحظر مشان تشوف منشوراته وتبعتله رسائل.', cantMsg: 'ما بتقدر تبعت رسائل لهالحساب إلا إذا لغيت الحظر.',
  poll: 'تصويت', askQuestion: 'اسأل سؤال…', optionA: 'الخيار ١', optionB: 'الخيار ٢', yes: 'آه', no: 'لا', votes: 'صوت', vote1: 'صوت', addPoll: 'أضف تصويت', removePoll: 'احذف التصويت', voted: 'صوّت',
});

const isBlocked = (id) => (S.blocked || []).includes(id);
const pickOne = (a) => a[Math.floor(Math.random() * a.length)];
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const speaksAr = (c) => c && (c.lang === 'ar' || (c.lang !== 'en' && LANG === 'ar'));
/* a photo of the person for a live video or a video call: their latest photo post, else the profile picture */
function facePhoto(id) {
  const p = S.posts.filter((x) => x.author === id && hasPhoto(x)).sort((a, b) => b.at - a.at)[0];
  return p ? postPhotos(p)[0] : avatarURL(charById(id));
}

/* ---------- block ---------- */
async function toggleBlock(id) {
  const u = handleOf(id);
  if (isBlocked(id)) { S.blocked = S.blocked.filter((x) => x !== id); save(); closeSheet(); toast(t('unblockedT').replace('{u}', u), 1800); render(true); return; }
  closeSheet(true);
  if (!(await ask(t('blockQ').replace('{u}', u), t('blockSub'), t('block')))) return;
  const out = (a) => (a || []).filter((x) => x !== id);
  S.blocked = out(S.blocked).concat(id);
  S.followsByMe = out(S.followsByMe); S.followsMe = out(S.followsMe); S.closeFriends = out(S.closeFriends); S.requests = out(S.requests);
  S.queue = S.queue.filter((q) => q.who !== id);
  save(); toast(t('blockedT').replace('{u}', u), 1800); render(true); updateBadges();
}
V.blocked = () => ({
  head: head(t('blockedAccounts')),
  html: S.blocked.length ? `<div class="list">${S.blocked.filter((id) => charById(id)).map((id) => personRow(id, nameOf(id), `<button class="btn sm" data-act="block" data-id="${id}">${t('unblock')}</button>`)).join('')}</div>` : empty('ban', t('noBlocked')),
});

/* ---------- in-app banner when a message arrives ---------- */
const Banner = {
  shown: new Set(), tm: 0,
  check(ids) {
    if (Call.id) return; // never cover a call
    const { v, p } = cur();
    for (const id of ids) {
      if ((v === 'dm' && p.id === id) || isBlocked(id) || isChatMuted(id)) continue;
      const m = (S.dms[id] || []).slice(-1)[0];
      if (!m || m.from === 'me' || Date.now() - m.at > 30000 || this.shown.has(m.id)) continue;
      this.shown.add(m.id); this.show(id, dmPreview(id)); return;
    }
  },
  show(id, text) {
    let b = $('#banner');
    if (!b) { b = document.createElement('div'); b.id = 'banner'; b.className = 'banner'; document.body.appendChild(b); this.bindSwipe(b); }
    b.innerHTML = `<button class="bn" data-act="bannerOpen" data-id="${id}">${avatar(id, 38, { ring: false })}<span class="bn-b"><b dir="ltr">${esc(handleOf(id))}</b><small dir="auto">${esc(String(text).slice(0, 90))}</small></span><span class="bn-t">${t('now')}</span></button>`;
    b.classList.remove('on'); void b.offsetWidth; b.classList.add('on');
    clearTimeout(this.tm); this.tm = setTimeout(() => this.hide(), 4200);
  },
  hide() { const b = $('#banner'); if (b) b.classList.remove('on'); },
  bindSwipe(b) {
    let y0 = null;
    b.addEventListener('touchstart', (e) => { y0 = e.touches[0].clientY; }, { passive: true });
    b.addEventListener('touchmove', (e) => { if (y0 !== null && e.touches[0].clientY - y0 < -18) { y0 = null; this.hide(); } }, { passive: true });
  },
};

/* ---------- swipe left on the home feed to open messages (right in Arabic) ---------- */
function bindHomeSwipe() {
  const view = $('#view'); let s = null;
  view.addEventListener('touchstart', (e) => {
    s = null;
    if (cur().v !== 'home' || e.touches.length > 1) return;
    if (e.target.closest('.stories, .sugg-row, .car, .pc-media, input, textarea, .lvbar')) return;
    s = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() };
  }, { passive: true });
  view.addEventListener('touchend', (e) => {
    if (!s) return;
    const tt = e.changedTouches[0], dx = tt.clientX - s.x, dy = tt.clientY - s.y, quick = Date.now() - s.t < 600; s = null;
    if (!quick || Math.abs(dx) < 80 || Math.abs(dy) > Math.abs(dx) * 0.5) return;
    if ((dx < 0) !== (LANG === 'ar')) go('dms');
  }, { passive: true });
}

/* ---------- live videos ---------- */
const LIVE_SLOT = 25 * 60000;
/* now and then one of the people you follow is live (changes every 25 minutes) */
function liveNow() {
  const slot = Math.floor(Date.now() / LIVE_SLOT);
  if (hashN('live' + slot) % 3 === 2) return null;
  const pool = S.followsByMe.filter((id) => charById(id) && !S.muted.includes(id) && !isBlocked(id));
  return pool.length ? pool.sort()[hashN('lv' + slot) % pool.length] : null;
}
function checkLive() {
  const id = liveNow(); if (!id) return;
  const key = id + Math.floor(Date.now() / LIVE_SLOT);
  if (S.liveNotified === key) return;
  S.liveNotified = key; notify('live', id); save(); updateBadges();
}
const FANS = ['nour.x', 'lina_22', 'sam.wav', 'yara.m', 'omar.jpg', 'mila.rose', 'dana_k', 'jude.sky', 'leo.mp4', 'hala.n', 'zaid_01', 'tala.r', 'kai.wav', 'rania.b', 'ali.kh', 'ella.v'];
const LIVE_EN = ['hiii 👋', 'love this ❤️', 'where are you rn?', 'you look so happy today', 'hello from Amman 🇯🇴', '😍😍', 'first time catching your live!', 'what song is this?', '🔥🔥🔥', 'say hi to me pls 🥺', 'the vibes are perfect', 'how was your day?', 'can you do a q&a?', 'love the outfit', '❤️❤️❤️', 'omg hi!!', 'tell us about your week', 'I was waiting for this'];
const LIVE_AR = ['هاي 👋', 'وين انتي هلّق؟', 'حلوة كتير 😍', '❤️❤️', 'سلّميلي', 'من الأردن 🇯🇴', 'شو اسم الأغنية؟', 'أول مرة بلحق لايفك', '🔥🔥', 'منوّرة', 'كيف كان يومك؟', 'احكيلنا عن أسبوعك', 'بحبك ❤️', 'استنيت هاللايف', 'شو بتعملي هلّق؟', 'الجو حلو عندك'];
const HOST_EN = ['hi guys! thanks for coming 💕', 'just chilling today, ask me anything', 'I see you {u} 👋', 'ok wait, let me read the comments', 'love you all so much', 'so many of you here, hi everyone!', 'what should I post next? tell me', 'haha {u} you\'re so funny'];
const HOST_AR = ['هاي يا جماعة، شكراً إنكم هون 💕', 'قاعدة مرتاحة اليوم، اسألوني أي اشي', 'شايفتك {u} 👋', 'استنوا خلّيني أقرأ التعليقات', 'بحبكم كتير', 'كتير ناس هون، هاي للكل!', 'شو بدكم أنزّل بعدين؟ احكولي', 'هههه {u} دمّك خفيف'];
const REPLY_EN = ['aww thank you {me}! 💕', 'hiii {me} 👋 so happy you\'re here', 'haha {me} you\'re so sweet', 'good question {me}! I\'ll tell you in my next post', '{me}! I see you, thanks for watching'];
const REPLY_AR = ['يسلمو {me}! 💕', 'هاي {me} 👋 مبسوطة إنك هون', 'هههه {me} إنت كتير لطيف', 'سؤال حلو {me}! رح احكيلك ببوستي الجاي', '{me}! شايفتك، شكراً إنك عم تتابع'];

const Live = {
  id: null, tms: [], viewers: 0, el() { return $('#live'); },
  open(id) {
    if (!id || liveNow() !== id) { toast(t('liveEnded')); render(); return; }
    Voice.stop(); Music.stop(); this.close(true);
    const c = charById(id); this.id = id; this.viewers = 180 + (hashN(id + Math.floor(Date.now() / LIVE_SLOT)) % 4200);
    const el = document.createElement('div'); el.id = 'live'; el.className = 'live';
    el.innerHTML = `<div class="lv-media"><img ${Gen.isGen(facePhoto(id)) ? Gen.imgAttrs(facePhoto(id)) : `src="${esc(facePhoto(id))}"`} alt=""></div><div class="lv-shade"></div>
      <div class="lv-top"><button class="lv-who" data-act="liveProfile" data-id="${id}">${avatar(id, 34, { ring: false })}<b dir="ltr">${esc(c.handle)}</b>${tick(id)}</button><span class="lv-pill">${t('live')}</span>
        <span class="lv-eye">${icon('eye', 14, 2.4)}<b id="lvN">${fmtN(this.viewers)}</b></span><span class="spacer"></span><button class="ib" data-act="liveClose" aria-label="close">${icon('x', 28)}</button></div>
      <div class="lv-say" id="lvSay"></div><div class="lv-cmts" id="lvC"></div><div class="lv-hearts" id="lvH"></div>
      <div class="lv-f"><input id="lvIn" placeholder="${t('comment')}" autocomplete="off" dir="auto" enterkeyhint="send"><button class="ib" data-act="liveHeart" aria-label="heart">${icon('heart', 27)}</button><button class="ib" data-act="liveSend" aria-label="${t('send')}">${icon('send', 25)}</button></div>`;
    document.body.appendChild(el); void el.offsetWidth; el.classList.add('on');
    const inp = $('#lvIn'); inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); this.send(); } });
    this.sys(t('youJoined'));
    const ar = speaksAr(c);
    const loop = (fn, a, b) => { const k = () => { this.tms.push(setTimeout(() => { if (this.id === id) { fn(); k(); } }, rand(a, b))); }; k(); };
    loop(() => { const who = Math.random() < 0.3 ? pickOne(S.chars.filter((x) => x.id !== id && !isBlocked(x.id))) : null; const h = who ? who.handle : pickOne(FANS);
      if (Math.random() < 0.15) this.sys(`${h} ${t('joined')}`); else this.add(h, pickOne(ar && Math.random() < 0.8 ? LIVE_AR : LIVE_EN), who ? who.id : null); }, 1300, 3200);
    loop(() => this.heart(), 450, 1700);
    loop(() => { this.viewers = Math.max(40, this.viewers + randi(-9, 14)); const n = $('#lvN'); if (n) n.textContent = fmtN(this.viewers); }, 1800, 2600);
    loop(() => { const u = ($$('#lvC .lc b').slice(-1)[0] || {}).textContent || pickOne(FANS); this.say(pickOne(ar ? HOST_AR : HOST_EN).replace('{u}', u), false); }, 9000, 16000);
    this.tms.push(setTimeout(() => { if (this.id === id) this.say(pickOne(ar ? REPLY_AR : REPLY_EN).replace('{me}', S.me.name || S.me.handle), true); }, 2200));
  },
  add(handle, text, id, mine) {
    const box = $('#lvC'); if (!box) return;
    const av = mine ? avatar('me', 28, { ring: false }) : id ? avatar(id, 28, { ring: false }) : `<span class="av" style="width:28px;height:28px;background:hsl(${hashN(handle) % 360} 55% 45%)">${esc(handle[0].toUpperCase())}</span>`;
    box.insertAdjacentHTML('beforeend', `<div class="lc ${mine ? 'me' : ''}">${av}<span><b dir="ltr">${esc(handle)}</b><span dir="auto">${esc(text)}</span></span></div>`);
    while (box.children.length > 7) box.firstElementChild.remove();
  },
  sys(text) { const box = $('#lvC'); if (!box) return; box.insertAdjacentHTML('beforeend', `<div class="lc sys"><small>${esc(text)}</small></div>`); while (box.children.length > 7) box.firstElementChild.remove(); },
  say(text, speak) {
    const s = $('#lvSay'); if (!s) return;
    s.innerHTML = `<span dir="auto">${esc(text)}</span>`; s.classList.remove('on'); void s.offsetWidth; s.classList.add('on');
    if (speak) Voice.speak(text, charById(this.id), 'live-' + uid());
  },
  heart(mine) {
    const h = $('#lvH'); if (!h) return;
    const i = document.createElement('i'); i.className = 'lh' + (mine ? ' me' : '');
    i.style.setProperty('--x', randi(-28, 28) + 'px'); i.style.setProperty('--h', mine ? '350' : String(pickOne([330, 350, 20, 280, 195, 45])));
    i.innerHTML = icon('heart', mine ? 30 : 24, 0); h.appendChild(i); setTimeout(() => i.remove(), 2600);
  },
  async send() {
    const inp = $('#lvIn'), text = inp ? inp.value.trim() : ''; if (!text || !this.id) return;
    inp.value = ''; this.add(S.me.handle, text, null, true);
    const id = this.id, c = charById(id);
    let reply = '';
    if (S.settings.apiKey) {
      try {
        reply = (await AI.chat([{ role: 'system', content: `You are ${c.name} (@${c.handle}) doing a live video on the photo social network Sada. Bio: ${c.bio}. Personality: ${c.personality}. Language: ${langDesc(c.lang)}. Never say you are an AI. Keep it kind, safe and non-sexual.` },
          { role: 'user', content: `A viewer, ${S.me.name || S.me.handle} (@${S.me.handle}), commented: "${text}". Answer them out loud in ONE short spoken sentence and say their name. Plain text only, no hashtags.` }], { max: 120 })).trim().replace(/^"|"$/g, '');
      } catch (e) { console.warn(e); }
    } else await sleep(rand(1500, 3000));
    if (this.id !== id) return;
    this.say(reply || pickOne(speaksAr(c) ? REPLY_AR : REPLY_EN).replace('{me}', S.me.name || S.me.handle), true);
  },
  close(quiet) {
    this.tms.forEach(clearTimeout); this.tms = []; this.id = null;
    const el = this.el(); if (!el) return;
    if (!quiet) Voice.stop();
    el.classList.remove('on'); setTimeout(() => el.remove(), quiet ? 0 : 260);
  },
};

/* ---------- audio / video calls ---------- */
const GREET_EN = ['hiii! 😊 what\'s up?', 'heyy, I was literally just thinking about you', 'hey you! how are you?', 'hii, perfect timing, I\'m free now'];
const GREET_AR = ['هلا! شو الأخبار؟ 😊', 'أهلين! كنت هلّق عم فكّر فيك', 'هاي! كيفك؟', 'هلا، توقيتك حلو، فاضية هلّق'];
const CHAT_EN = ['haha really? tell me more', 'no way 😂', 'aww that\'s so nice', 'hmm I get you', 'that sounds amazing', 'wait, seriously?'];
const CHAT_AR = ['هههه جد؟ احكيلي أكتر', 'مستحيل 😂', 'يا عمري، حلو كتير', 'فهمت عليك', 'شكله كتير حلو', 'استنى، جد؟'];
const Call = {
  id: null, video: false, t0: 0, tm: 0, tms: [], mic: true, spk: true, lines: [], audio: null,
  el() { return $('#call'); },
  open(id, video = false) {
    if (isBlocked(id)) { toast(t('cantMsg')); return; }
    Voice.stop(); Music.stop(); Live.close(true); this.end(true);
    const c = charById(id); if (!c) return;
    Object.assign(this, { id, video, t0: 0, mic: true, spk: true, lines: [] });
    const el = document.createElement('div'); el.id = 'call'; el.className = 'call';
    document.body.appendChild(el); this.draw(); void el.offsetWidth; el.classList.add('on');
    this.ring(true);
    this.tms.push(setTimeout(() => { if (this.id === id && !this.t0) this.status(t('ringing')); }, 1300));
    this.tms.push(setTimeout(() => this.connect(), rand(3200, 5200)));
  },
  draw() {
    const id = this.id, c = charById(id), el = this.el(); if (!el) return;
    el.classList.toggle('vid', this.video);
    const btn = (act, ic, label, on = false, cls = '') => `<button class="cb ${on ? 'on' : ''} ${cls}" data-act="${act}" aria-label="${label}"><span>${icon(ic, 26)}</span><small>${label}</small></button>`;
    el.innerHTML = `<div class="cl-bg ${this.video ? 'v' : ''}" style="${genBg(this.video ? facePhoto(id) : avatarURL(c))}" ${genBgAttr(this.video ? facePhoto(id) : avatarURL(c))}></div><div class="cl-shade"></div>
      <div class="cl-top"><button class="ib" data-act="callEnd" aria-label="${t('back')}">${icon('chevron-down', 28)}</button></div>
      <div class="cl-mid">${this.video ? '' : avatar(id, 132, { ring: false })}<b>${esc(c.name)}</b><small id="clSt">${this.t0 ? mmss((Date.now() - this.t0) / 1000) : t('calling')}</small></div>
      ${this.video ? `<div class="cl-pip">${avatar('me', 54, { ring: false })}<small>${t('cameraOff')}</small></div>` : ''}
      <div class="cl-say" id="clSay"></div>
      <div class="cl-in ${this.t0 ? '' : 'hidden'}"><input id="clIn" placeholder="${t('saySomething')}" autocomplete="off" dir="auto" enterkeyhint="send"><button class="ib" data-act="callSay" aria-label="${t('send')}">${icon('send', 22)}</button></div>
      <div class="cl-btns">${btn('callSpk', this.spk ? 'volume-2' : 'volume-x', t('speaker'), !this.spk)}${btn('callVid', this.video ? 'video' : 'video-off', t('camera'), this.video)}${btn('callMute', this.mic ? 'mic' : 'mic-off', t('muteMic'), !this.mic)}${btn('callEnd', 'phone-off', t('endCall'), false, 'end')}</div>`;
    const inp = $('#clIn'); if (inp) inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); this.say(); } });
  },
  status(s) { const e = $('#clSt'); if (e) e.textContent = s; },
  /* the ringing tone while it calls */
  ring(on) {
    try {
      if (!on) { if (this.audio) { this.audio.close(); this.audio = null; } return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      const ac = new AC(), g = ac.createGain(); g.gain.value = 0; g.connect(ac.destination);
      [440, 480].forEach((f) => { const o = ac.createOscillator(); o.frequency.value = f; o.connect(g); o.start(); });
      for (let k = 0; k < 6; k++) { const s = ac.currentTime + 0.3 + k * 3; g.gain.setValueAtTime(0.07, s); g.gain.setValueAtTime(0, s + 1.2); }
      this.audio = ac;
    } catch (e) { /* no sound */ }
  },
  connect() {
    if (!this.id || this.t0) return;
    this.ring(false); this.t0 = Date.now();
    const inp = $('.cl-in'); if (inp) inp.classList.remove('hidden');
    this.tm = setInterval(() => this.status(mmss((Date.now() - this.t0) / 1000)), 1000); this.status('0:00');
    this.reply(null);
  },
  async reply(text) {
    const id = this.id, c = charById(id); if (!c) return;
    let out = '';
    if (S.settings.apiKey) {
      const hist = (S.dms[id] || []).slice(-12).filter((m) => m.text).map((m) => ({ role: m.from === 'me' ? 'user' : 'assistant', content: m.text }));
      const sys = `You are ${c.name} (@${c.handle}) on Sada, on a ${this.video ? 'video' : 'phone'} call with ${meDesc()}. Bio: ${c.bio}. Personality: ${c.personality}. Language: ${langDesc(c.lang)}.
Stay fully in character as a real person. Never say you are an AI. Keep it kind, safe and non-sexual. Reply ONLY with what you say out loud: one or two short spoken sentences, natural, no emojis, no hashtags.`;
      const msgs = [{ role: 'system', content: sys }, ...hist, { role: 'user', content: '(the call just started)' }, ...this.lines.map((l) => ({ role: l.me ? 'user' : 'assistant', content: l.text }))];
      if (!text) msgs.push({ role: 'user', content: '(You picked up the call. Say hello.)' });
      try { out = (await AI.chat(msgs, { max: 160 })).trim().replace(/^"|"$/g, ''); } catch (e) { console.warn(e); }
    } else await sleep(text ? rand(900, 1800) : 400);
    if (this.id !== id) return;
    out = out || pickOne(speaksAr(c) ? (text ? CHAT_AR : GREET_AR) : (text ? CHAT_EN : GREET_EN));
    this.lines.push({ me: false, text: out }); this.caption(out);
    if (this.spk) Voice.speak(out, c, 'call-' + uid());
  },
  caption(text, me) { const s = $('#clSay'); if (!s) return; s.innerHTML = `<span class="${me ? 'me' : ''}" dir="auto">${esc(text)}</span>`; s.classList.remove('on'); void s.offsetWidth; s.classList.add('on'); },
  say() {
    const inp = $('#clIn'), text = inp ? inp.value.trim() : ''; if (!text || !this.t0) return;
    inp.value = ''; Voice.stop(); this.lines.push({ me: true, text }); this.caption(text, true);
    if (this.mic) this.reply(text);
  },
  end(quiet) {
    const id = this.id, secs = this.t0 ? Math.round((Date.now() - this.t0) / 1000) : 0;
    this.tms.forEach(clearTimeout); this.tms = []; clearInterval(this.tm); this.ring(false);
    const el = this.el();
    if (el) { el.classList.remove('on'); setTimeout(() => el.remove(), quiet ? 0 : 260); }
    if (!id) return;
    this.id = null; Voice.stop();
    (S.dms[id] = S.dms[id] || []).push({ id: uid(), from: 'me', kind: 'call', video: this.video, secs, text: '', at: Date.now() });
    if (this.lines.length > 1 && Math.random() < 0.5) S.queue.push({ at: sec(30, 240), kind: 'dmreply', who: id, hint: `You just had a ${this.video ? 'video' : 'phone'} call with the human (${mmss(secs)}). They said: ${this.lines.filter((l) => l.me).map((l) => '"' + l.text + '"').join(', ').slice(0, 400)}. Send a short sweet text after the call.` });
    save();
    if (cur().v === 'dm' && cur().p.id === id) render(); else if (cur().v === 'dms') render();
  },
};
function callBubble(m, mine) {
  return `<button class="callb" data-act="callStart" data-id="${cur().p.id}" ${m.video ? 'data-video="1"' : ''}><span class="callb-ic">${icon(m.video ? 'video' : 'phone', 20)}</span><span><b>${t(m.video ? 'videoCall' : 'audioCall')}</b><small>${m.secs ? mmss(m.secs) : t(mine ? 'youCalled' : 'calledYou')}</small></span></button>`;
}

/* ---------- story polls ---------- */
const POLLS_EN = [['Coffee or tea?', 'Coffee', 'Tea'], ['Beach or mountains?', 'Beach', 'Mountains'], ['Sunrise or sunset?', 'Sunrise', 'Sunset'], ['Should I post more?', 'Yes!', 'Maybe'], ['Cats or dogs?', 'Cats', 'Dogs'], ['Summer or winter?', 'Summer', 'Winter'], ['Books or movies?', 'Books', 'Movies'], ['City or nature?', 'City', 'Nature']];
const POLLS_AR = [['قهوة ولا شاي؟', 'قهوة', 'شاي'], ['بحر ولا جبل؟', 'بحر', 'جبل'], ['شروق ولا غروب؟', 'شروق', 'غروب'], ['أنزّل صور أكتر؟', 'أكيد', 'يمكن'], ['قطط ولا كلاب؟', 'قطط', 'كلاب'], ['صيف ولا شتا؟', 'صيف', 'شتا'], ['كتب ولا أفلام؟', 'كتب', 'أفلام'], ['مدينة ولا طبيعة؟', 'مدينة', 'طبيعة']];
/* every fourth story of a character asks a poll */
function charPoll(id, sid) {
  if (hashN('poll' + sid) % 4 !== 0) return null;
  const list = speaksAr(charById(id)) ? POLLS_AR : POLLS_EN, k = hashN(String(sid)) % list.length;
  return { q: list[k][0], a: list[k][1], b: list[k][2], base: 30 + (hashN(sid + 'n') % 900), pa: 25 + (hashN(sid + 'p') % 50) };
}
function pollResults(poll, sid, mine) {
  let a, b;
  if (mine) { const v = Object.values(poll.votes || {}); a = v.filter((x) => x === 'a').length; b = v.length - a; }
  else { a = Math.round(poll.base * poll.pa / 100); b = poll.base - a; const my = S.pollVotes[sid]; if (my === 'a') a++; if (my === 'b') b++; }
  const n = a + b, pa = n ? Math.round(a / n * 100) : 0;
  return { a, b, n, pa, pb: n ? 100 - pa : 0 };
}
function pollHTML(poll, sid, mine) {
  const my = mine ? null : S.pollVotes[sid], showRes = mine || !!my, r = pollResults(poll, sid, mine);
  const opt = (k) => showRes
    ? `<div class="po res ${my === k ? 'me' : ''}"><i style="width:${r['p' + k]}%"></i><span dir="auto">${esc(poll[k])}</span><b>${r['p' + k]}%</b></div>`
    : `<button type="button" class="po" data-v="${k}"><span dir="auto">${esc(poll[k])}</span></button>`;
  return `<div class="st-poll" data-sid="${esc(sid)}"><div class="pq" dir="auto">${esc(poll.q)}</div>${opt('a')}${opt('b')}${mine ? `<small class="pn">${r.n} ${r.n === 1 ? t('vote1') : t('votes')}</small>` : ''}</div>`;
}
function votePoll(sid, k) {
  if (S.pollVotes[sid]) return;
  S.pollVotes[sid] = k;
  const it = Story.cur(), box = $('.st-poll', Story.el());
  if (it && it.poll && box) box.outerHTML = pollHTML(it.poll, sid, false);
  if (it && it.poll && Math.random() < 0.3) S.queue.push({ at: sec(30, 600), kind: 'dmreply', who: Story.owner, hint: `The human voted "${it.poll[k]}" in your story poll "${it.poll.q}". Send a short playful message about their choice.` });
  save();
}
function pollSheet() {
  const c = App.create; if (!c) return;
  const p = c.poll || { q: '', a: t('yes'), b: t('no') };
  sheet(`<div class="pollsh"><div class="sh-h"><b>${icon('chart-column', 18)} ${t('poll')}</b></div>
    <input id="pq" class="in" maxlength="80" placeholder="${t('askQuestion')}" value="${esc(p.q)}" dir="auto">
    <input id="pa" class="in" maxlength="24" placeholder="${t('optionA')}" value="${esc(p.a)}" dir="auto"><input id="pb" class="in" maxlength="24" placeholder="${t('optionB')}" value="${esc(p.b)}" dir="auto">
    <button class="btn accent wide" data-act="pollOk">${t('addPoll')}</button>${c.poll ? `<button class="btn wide" data-act="pollRm">${t('removePoll')}</button>` : ''}</div>`, () => { const q = $('#pq'); if (q) q.focus(); });
}
