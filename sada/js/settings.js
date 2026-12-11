'use strict';
/* Settings and activity menus, profile editing, characters, onboarding. */

const srow = (act, ic, label, value = '', extra = '', cls = '') => `<button class="mrow ${cls}" data-act="${act}" ${extra}>${icon(ic, 22)}<span>${label}</span>${value ? `<small>${value}</small>` : ''}${icon('chevron-right', 18)}</button>`;
const stog = (id, ic, label, on, hint = '') => `<label class="mrow tog">${icon(ic, 22)}<span>${label}${hint ? `<small class="hint">${hint}</small>` : ''}</span><input type="checkbox" data-set="${id}" ${on ? 'checked' : ''}><i class="sw"></i></label>`;
const chipsRow = (key, opts, curV) => `<div class="chips wrap">${opts.map(([v, l]) => `<button class="chip ${curV === v ? 'on' : ''}" data-act="setChip" data-k="${key}" data-v="${v}">${l}</button>`).join('')}</div>`;
/* toggles and chips save right away */
function bindSettings(view) {
  $$('[data-set]', view).forEach((el) => el.addEventListener('change', () => {
    S.settings[el.dataset.set] = el.checked; save();
    if (el.dataset.set === 'private' && !el.checked && S.requests.length) { S.followsMe.push(...S.requests.filter((x) => !S.followsMe.includes(x))); S.requests = []; save(); }
    toast(t('saved2'), 1200);
  }));
}
V.settings = () => {
  const s = S.settings;
  const themeName = { dark: t('dark'), light: t('light'), system: t('system') }[s.theme];
  return {
    head: head(t('settingsActivity')),
    html: `<label class="sbox in">${icon('search', 16)}<input id="setq" type="search" placeholder="${t('search')}"></label><div id="setlist">
      <div class="accc" data-act="go" data-v="editProfile">${avatar('me', 50, { ring: false })}<span class="accc-b"><b>${esc(S.me.name)}</b><small dir="ltr">@${esc(S.me.handle)}</small></span>${icon('chevron-right', 18)}</div>
      <div class="sec-h"><b>${t('howYouUse')}</b></div><div class="menu">
        ${srow('openSaved', 'bookmark', t('saved'))}${srow('go', 'archive', t('archive'), '', 'data-v="archive"')}${srow('go', 'activity', t('yourActivity'), '', 'data-v="activity"')}${srow('go', 'clock', t('tb_title'), +s.breakMins || +s.dailyMins ? t('on') : '', 'data-v="setTime"')}${srow('go', 'bell', t('notifications'), s.push ? t('on') : t('off'), 'data-v="setNotifs"')}</div>
      <div class="sec-h"><b>${t('whoCanSee')}</b></div><div class="menu">
        ${srow('go', 'lock', t('accountPrivacy'), s.private ? t('private') : t('public'), 'data-v="setPrivacy"')}${srow('go', 'star', t('closeFriends'), S.closeFriends.length || '', 'data-v="closeFriends"')}${srow('go', 'ban', t('blocked'), S.blocked.length || '', 'data-v="blocked"')}${srow('go', 'volume-x', t('mu_title'), S.muted.length || '', 'data-v="mutedList"')}${srow('go', 'eye-off', t('hw_title'), (S.hiddenWords || []).length ? t('hw_count').replace('{n}', S.hiddenWords.length) : '', 'data-v="hiddenWords"')}${srow('go', 'user-plus', t('followRequests'), S.requests.length || '', 'data-v="requests"')}</div>
      <div class="sec-h"><b>${t('yourApp')}</b></div><div class="menu">
        ${srow('go', 'sparkles', t('aiSettings'), s.apiKey ? t('connected') : t('notSet'), 'data-v="setAI"')}${srow('go', 'mic', t('voice'), s.voiceMode === 'ai' ? t('aiVoiceShort') : t('phoneVoiceShort'), 'data-v="setVoice"')}
        ${srow('go', 'palette', t('display'), themeName, 'data-v="setDisplay"')}${srow('langSheet', 'languages', t('language'), LANG === 'ar' ? 'العربية' : 'English')}</div>
      <div class="sec-h"><b>${t('characters')}</b></div><div class="menu">
        ${srow('newChar', 'user-plus', t('createChar'))}${srow('go', 'users', t('manageChars'), S.chars.length, 'data-v="manage"')}${srow('go', 'compass', t('discoverPeople'), '', 'data-v="discover"')}</div>
      <div class="sec-h"><b>${t('more')}</b></div><div class="menu">
        ${srow('export', 'download', t('exportData'))}${srow('about', 'info', t('about'))}${srow('authLogout', 'log-out', t('au_logout'), S.auth && S.auth.user ? '@' + esc(S.auth.user) : '', '', 'danger')}${srow('reset', 'trash-2', t('resetAll'), '', '', 'danger')}</div>
      <p class="muted center pad small">Sada · ${t('madeFor')}</p></div>`,
    after() { const q = $('#setq'); q.addEventListener('input', () => { const v = q.value.toLowerCase(); $$('#setlist .mrow').forEach((r) => { r.style.display = r.textContent.toLowerCase().includes(v) ? '' : 'none'; }); }); },
  };
};
V.setAI = () => {
  const s = S.settings;
  return {
    head: head(t('aiSettings')),
    html: `<div class="form">
      <div><label>${t('apiKey')}</label><input class="field" id="sKey" type="password" dir="ltr" value="${esc(s.apiKey)}" autocapitalize="off" autocorrect="off" placeholder="sk-or-..."><p class="hint">${t('apiKeyHint')}</p></div>
      <div><label>${t('model')}</label><input class="field" id="sModel" dir="ltr" list="models" value="${esc(s.model)}" autocapitalize="off" autocorrect="off">
        <datalist id="models">${MODEL_SUGGESTIONS.map((m) => `<option value="${m}">`).join('')}</datalist><p class="hint">${t('modelHint')}</p></div>
      <button class="btn accent wide" data-act="saveAI">${t('save')}</button></div>
      <div class="menu">${stog('charImages', 'image', t('charImages'), s.charImages, t('charImagesHint'))}</div>`,
    after: bindSettings,
  };
};
V.setVoice = () => {
  const s = S.settings;
  return {
    head: head(t('voice')),
    html: `<div class="form"><div><label>${t('voiceType')}</label>${chipsRow('voiceMode', [['ai', t('voiceAI')], ['phone', t('voicePhone')]], s.voiceMode)}</div>
      ${s.voiceMode === 'ai' ? `<div><label>${t('aiVoiceName')}</label><p class="hint">${t('voiceAIHint')}</p>${chipsRow('aiVoice', [['', t('voiceAuto2')], ...AI_VOICES.map((v) => [v, v[0].toUpperCase() + v.slice(1)])], s.aiVoice)}</div>` : ''}
      <div><label>${t('voiceNotes')}</label><p class="hint">${t('voiceNotesHint')}</p>${chipsRow('voiceNotes', [['off', t('vnOff')], ['some', t('vnSome')], ['often', t('vnOften')]], s.voiceNotes)}</div>
      <button class="btn wide" data-act="vtest">${icon('volume-2', 18)} ${t('voiceTest')}</button></div>
      <div class="menu">${stog('autoVoice', 'volume-2', t('voiceAuto'), s.autoVoice)}</div>`,
    after: bindSettings,
  };
};
V.setDisplay = () => ({
  head: head(t('display')),
  html: `<div class="form"><div><label>${t('theme')}</label>${chipsRow('theme', [['dark', t('dark')], ['light', t('light')], ['system', t('system')]], S.settings.theme)}</div>
    <div><label>${t('imageQuality')}</label><p class="hint">${t('imageQualityHint')}</p>${chipsRow('quality', [['high', t('qHigh')], ['low', t('qLow')]], S.settings.quality)}</div>
    <div><label>${t('phEngine')}</label><p class="hint">${t('phHint')}</p>${chipsRow('photoEngine', [['free', t('phFree')], ['best', t('phBest')]], S.settings.photoEngine || 'free')}</div></div>
    <div class="menu">${stog('hiQ', 'image-plus', t('hiQOpt'), S.settings.hiQ !== false, t('hiQHint'))}${stog('enhance', 'sparkles', t('enhOpt'), S.settings.enhance !== false, t('enhHint'))}${Gen.order.length ? `<button class="mrow" data-act="genClear">${icon('trash-2', 22)}<span>${t('phClear')}<small class="hint">${t('phCached').replace('{n}', Gen.order.length)}</small></span></button>` : ''}</div>`,
  after: bindSettings,
});
V.setPrivacy = () => ({
  head: head(t('accountPrivacy')),
  html: `<div class="menu">${stog('private', 'lock', t('privateAccount'), S.settings.private, t('privateHint'))}${stog('hideAllLikes', 'eye-off', t('hideLikeCounts'), S.settings.hideAllLikes, t('hideLikesHint'))}</div>`,
  after: bindSettings,
});
V.closeFriends = () => {
  const ppl = S.chars.slice().sort((a, b) => (S.closeFriends.includes(b.id) - S.closeFriends.includes(a.id)) || ((S.dms[b.id] || []).length - (S.dms[a.id] || []).length));
  return {
    head: head(t('closeFriends')),
    html: `<div class="cf-top"><span class="cf-big">${icon('star', 30, 0)}</span><p class="muted">${t('cfHint')}</p><b><span id="cfN">${S.closeFriends.length}</span> ${t('people')}</b></div>
      <label class="sbox in">${icon('search', 16)}<input id="cfq" type="search" placeholder="${t('search')}" autocapitalize="off"></label>
      <div class="list" id="cflist">${ppl.map((x) => `<button class="prow pick cfp ${S.closeFriends.includes(x.id) ? 'on' : ''}" data-act="cfT" data-id="${x.id}" data-q="${esc((x.handle + ' ' + x.name).toLowerCase())}">${avatar(x.id, 44, { ring: false })}<span class="prow-b"><b dir="ltr">${esc(x.handle)}</b><small>${esc(x.name)}</small></span><i class="chk">${icon('check', 16, 3)}</i></button>`).join('')}</div>`,
    after: () => { const q = $('#cfq'); if (q) q.oninput = () => { const v = q.value.trim().toLowerCase(); $$('#cflist .cfp').forEach((r) => r.classList.toggle('hidden', !!v && !r.dataset.q.includes(v))); }; },
  };
};
V.setNotifs = () => ({
  head: head(t('notifications')),
  html: `<div class="menu">${stog('push', 'bell', t('pushNotifs'), S.settings.push, t('pushHint'))}</div>`,
  after: bindSettings,
});

/* ---------- your activity, archive ---------- */
V.activity = () => {
  const days = Array.from({ length: 7 }, (_, k) => { const d = new Date(Date.now() - (6 - k) * DAY); const key = d.toISOString().slice(0, 10); return { key, d, s: S.activity[key] || 0 }; });
  const max = Math.max(60, ...days.map((x) => x.s)), avg = days.reduce((n, x) => n + x.s, 0) / 7;
  const fm = (s) => (s >= 3600 ? Math.floor(s / 3600) + t('h') + ' ' : '') + Math.round((s % 3600) / 60) + t('m');
  const myC = S.posts.reduce((n, p) => n + p.comments.filter((c) => c.author === 'me').length, 0);
  return {
    head: head(t('yourActivity')),
    html: `<div class="act"><small class="muted">${t('dailyAvg')}</small><h2>${fm(avg)}</h2>
      <div class="bars">${days.map((x) => `<div class="bcol"><i style="height:${Math.max(3, (x.s / max) * 100)}%"></i><small>${x.d.toLocaleDateString(LANG === 'ar' ? 'ar' : 'en-US', { weekday: 'narrow' })}</small></div>`).join('')}</div></div>
      <div class="menu">${srow('openLiked', 'heart', t('likesT'), S.posts.filter((p) => p.likedByMe).length)}${srow('none', 'message-circle', t('commentsT'), myC)}
      ${srow('go', 'archive', t('archive'), S.myStories.length, 'data-v="archive"')}${srow('go', 'history', t('recentSearches'), S.recent.length, 'data-v="search"')}</div>`,
  };
};
V.archive = () => {
  const items = S.myStories.slice().reverse();
  const arch = S.posts.filter((p) => p.archived && p.author === 'me');
  return {
    head: head(t('archive')),
    html: `<div class="segs"><button class="${App.archTab !== 'posts' ? 'on' : ''}" data-act="archTab" data-k="stories">${t('storiesArchive')}</button><button class="${App.archTab === 'posts' ? 'on' : ''}" data-act="archTab" data-k="posts">${t('postsArchive')}</button></div>
      ${App.archTab === 'posts' ? (arch.length ? postGrid(arch, { src: 'archived' }) : empty('archive', t('noArchivedPosts'))) : items.length ? `<div class="grid reels">${items.map((s) => `<button class="cell" data-act="archOpen" data-id="${s.id}"><img src="${Media.url(s.media)}" alt=""><span class="cell-d"><b>${new Date(s.at).getDate()}</b>${new Date(s.at).toLocaleDateString(LANG === 'ar' ? 'ar' : 'en-US', { month: 'short' })}</span></button>`).join('')}</div>` : empty('archive', t('noArchive'), t('noArchiveSub'))}`,
  };
};

/* ---------- profile ---------- */
function profileForm(onboard) {
  const m = S.me;
  return `<div class="form">
    <div class="edav"><button data-act="pickAvatar">${avatar('me', 92, { ring: false })}</button><button class="link" data-act="pickAvatar">${t('changePhoto')}</button></div>
    <div><label>${t('yourName')}</label><input class="field" id="fName" data-keep="fName" value="${esc(m.name)}" maxlength="40"></div>
    <div><label>${t('yourHandle')}</label><input class="field" id="fHandle" data-keep="fHandle" dir="ltr" value="${esc(m.handle)}" maxlength="24" autocapitalize="off" autocorrect="off"></div>
    <div><label>${t('yourBio')}</label><textarea class="field" id="fBio" data-keep="fBio" maxlength="150" dir="auto">${esc(m.bio)}</textarea></div>
    ${onboard ? '' : `<div><label>${t('link')}</label><input class="field" id="fLink" dir="ltr" value="${esc(m.link)}" maxlength="80" autocapitalize="off" placeholder="example.com"></div>`}
    <div><label>${t('interests')}</label><input class="field" id="fInterests" data-keep="fInt" value="${esc(m.interests)}" maxlength="200" dir="auto"></div>
    ${onboard ? '' : `<div><label>${t('emojiAvatar')}</label><input class="field" id="fEmoji" style="width:90px;text-align:center" value="${esc(m.emoji || '🙂')}" maxlength="4"></div>`}
    ${onboard ? '' : `<button class="btn accent wide" data-act="saveProfile">${t('save')}</button>`}</div>`;
}
V.editProfile = () => ({ head: head(t('editProfile')), html: profileForm(false) });

/* ---------- characters ---------- */
V.createChar = () => {
  const f = App.form;
  return {
    head: head(t('createChar')),
    html: `<div class="form">
      <div class="row"><span class="av" style="width:64px;height:64px;font-size:32px;background:${f.color}">${esc(f.emoji)}</span><input class="field" id="cEmoji" style="width:80px;text-align:center" value="${esc(f.emoji)}" maxlength="4" aria-label="${t('charEmoji')}"></div>
      <div><label>${t('charColor')}</label><div class="chips wrap">${COLORS.map((c) => `<button class="swatch ${c === f.color ? 'on' : ''}" style="background:${c}" data-act="color" data-c="${c}" aria-label="${c}"></button>`).join('')}</div></div>
      <div><label>${t('charName')}</label><input class="field" id="cName" data-keep="cName" maxlength="40"></div>
      <div><label>${t('charHandle')}</label><input class="field" id="cHandle" data-keep="cHandle" dir="ltr" maxlength="24" autocapitalize="off" autocorrect="off"></div>
      <div><label>${t('category')}</label><input class="field" id="cCat" data-keep="cCat" maxlength="40" placeholder="${t('categoryPh')}"></div>
      <div><label>${t('charBio')}</label><input class="field" id="cBio" data-keep="cBio" maxlength="160"></div>
      <div><label>${t('charPersonality')}</label><textarea class="field" id="cPers" data-keep="cPers" maxlength="600"></textarea></div>
      <div><label>${t('look')}</label><textarea class="field" id="cLook" data-keep="cLook" maxlength="300" placeholder="${t('lookPh')}"></textarea><p class="hint">${t('lookHint')}</p></div>
      <div><label>${t('topic')}</label>${`<div class="chips wrap">${TOPICS.map((k) => `<button class="chip ${f.topic === k ? 'on' : ''}" data-act="ctopic" data-k="${k}">${t('t_' + k)}</button>`).join('')}</div>`}</div>
      <div><label>${t('charLang')}</label><div class="chips">${[['ar', 'langAr'], ['en', 'langEn'], ['both', 'langBoth']].map(([v, l]) => `<button class="chip ${f.lang === v ? 'on' : ''}" data-act="clang" data-l="${v}">${t(l)}</button>`).join('')}</div></div>
      <button class="btn accent wide" data-act="saveChar">${t('save')}</button></div>`,
  };
};
V.manage = () => ({
  head: head(t('manageChars'), { right: `<button class="ib" data-act="newChar">${icon('plus', 24)}</button>` }),
  html: `<div class="list">${S.chars.map((c) => personRow(c.id, c.name + (c.category ? ' · ' + c.category : ''), `<button class="ib danger" data-act="delChar" data-id="${c.id}" aria-label="${t('deleteChar')}">${icon('trash-2', 20)}</button>`)).join('')}</div>`,
});

/* ---------- onboarding ---------- */
V.onboard = () => {
  const step = App.form.ob || 0;
  if (step === 0) {
    const faces = S.chars.slice(0, 12);
    return {
      head: '', tabs: false, cls: 'ob',
      html: `<div class="ob0"><div class="ob-faces">${faces.map((c, k) => `<span class="of of${k}">${avatar(c.id, [64, 52, 76, 48, 60, 56, 70, 50, 58, 66, 46, 62][k], { ring: 'new' })}</span>`).join('')}</div>
        <div class="ob-txt"><div class="ob-logo">${t('app')}</div><h2>${t('welcome')}</h2><p>${t('welcomeSub')}</p>
        <div class="chips center"><button class="chip ${LANG === 'ar' ? 'on' : ''}" data-act="lang" data-l="ar">العربية</button><button class="chip ${LANG === 'en' ? 'on' : ''}" data-act="lang" data-l="en">English</button></div>
        <button class="btn accent wide big" data-act="obNext">${t('getStarted')}</button></div></div>`,
    };
  }
  if (step === 1) {
    return {
      head: `<div class="hd"><button class="ib flip" data-act="obBack">${icon('arrow-left', 24)}</button><h1>${t('createAccount')}</h1><small class="hd-r muted">1/2</small></div>`, tabs: false,
      html: `<p class="pad muted center">${t('obProfile')}</p>${profileForm(true)}<div class="pad"><button class="btn accent wide big" data-act="obNext">${t('next')}</button></div>`,
    };
  }
  return {
    head: `<div class="hd"><button class="ib flip" data-act="obBack">${icon('arrow-left', 24)}</button><h1>${t('connectAI')}</h1><small class="hd-r muted">2/2</small></div>`, tabs: false,
    html: `<div class="ob2"><span class="empty-ic">${icon('key-round', 40, 1.4)}</span><p>${t('obKey')}</p>
      <input class="field" id="fKey" dir="ltr" type="password" value="${esc(S.settings.apiKey)}" autocapitalize="off" autocorrect="off" placeholder="sk-or-...">
      <p class="hint">${t('apiKeyHint')}</p><button class="btn accent wide big" data-act="obDone">${t('start')}</button><button class="link" data-act="obDone" data-skip="1">${t('skipForNow')}</button></div>`,
  };
};
