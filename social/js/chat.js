'use strict';
/* Group chats, stickers, chat themes, chat details, pinned and muted chats. */

Object.assign(window.ICONS, {
  sticker: '<path d="M21 9a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2z"/><path d="M15 3v5a1 1 0 0 0 1 1h5"/><path d="M8 13h.01"/><path d="M16 13h.01"/><path d="M10 16s.8 1 2 1c1.3 0 2-1 2-1"/>',
  'pin-off': '<path d="M12 17v5"/><path d="M15 9.34V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H7.89"/><path d="m2 2 20 20"/><path d="M9 9v1.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h11"/>',
  'message-square-plus': '<path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z"/><path d="M12 8v6"/><path d="M9 11h6"/>',
  'qr-code': '<rect width="5" height="5" x="3" y="3" rx="1"/><rect width="5" height="5" x="16" y="3" rx="1"/><rect width="5" height="5" x="3" y="16" rx="1"/><path d="M21 16h-3a2 2 0 0 0-2 2v3"/><path d="M21 21v.01"/><path d="M12 7v3a2 2 0 0 1-2 2H7"/><path d="M3 12h.01"/><path d="M12 3h.01"/><path d="M12 16v.01"/><path d="M16 12h1"/><path d="M21 12v.01"/><path d="M12 21v-1"/>',
  'circle-help': '<circle cx="12" cy="12" r="10"/><path d="M9 9.5a3 2.5 0 0 1 6 0c0 2-2 2-3 3.5"/><path d="M12 17h.01"/>',
  'smile-plus': '<path d="M13.267 2.08a10 10 0 1 0 8.653 8.653"/><path d="M15 10V9"/><path d="M16 5h6"/><path d="M16.472 15a6 6 0 0 1-8.943 0"/><path d="M19 2v6"/><path d="M9 10V9"/>',
  'log-out': '<path d="m16 17 5-5-5-5"/><path d="M21 12H9"/><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>',
});

Object.assign(STR.en, {
  ch_newGroup: 'New group', ch_createGroup: 'Create group chat', ch_groupName: 'Group name (optional)', ch_create: 'Create',
  ch_pickTwo: 'Pick at least 2 people', ch_members: '{n} members', ch_others: '{a} and {n} others', ch_and: '{a} and {b}',
  ch_sysCreated: 'You created the group.', ch_sysNamed: 'You named the group "{x}".', ch_sysAdded: 'You added {x}.',
  ch_rename: 'Change group name', ch_addPeople: 'Add people', ch_membersH: 'Members', ch_leave: 'Leave chat', ch_leaveQ: 'Leave this chat?',
  ch_leaveSub: "You won't get messages from this group anymore.", ch_leaveBtn: 'Leave', ch_theme: 'Theme', ch_themes: 'Chat themes',
  ch_mute: 'Mute messages', ch_unmute: 'Unmute messages', ch_pin: 'Pin chat', ch_unpin: 'Unpin chat', ch_pinMax: 'You can pin up to 3 chats',
  ch_del: 'Delete chat', ch_delQ: 'Delete this chat?', ch_delSub: 'This removes the conversation from your inbox.', ch_stickers: 'Stickers',
  ch_themeSet: 'Theme changed', ch_save: 'Save', ch_add: 'Add', ch_you: 'You', ch_mutedT: 'Messages muted', ch_unmutedT: 'Messages unmuted',
  ch_forward: 'Forward', ch_sentTo: 'Sent', ch_edited: 'Edited', ch_fwded: 'Forwarded', ch_editMsg: 'Edit message',
  ch_pinnedT: 'Chat pinned', ch_unpinnedT: 'Chat unpinned', ch_sentSticker: 'Sent a sticker', ch_report: 'Report', ch_reported: 'Thanks for letting us know',
  th_default: 'Default', th_ocean: 'Ocean', th_sunset: 'Sunset', th_berry: 'Berry', th_forest: 'Forest', th_lavender: 'Lavender', th_gold: 'Gold', th_mono: 'Mono', th_love: 'Love',
});
Object.assign(STR.ar, {
  ch_newGroup: 'مجموعة جديدة', ch_createGroup: 'إنشاء دردشة جماعية', ch_groupName: 'اسم المجموعة (اختياري)', ch_create: 'إنشاء',
  ch_pickTwo: 'اختار شخصين على الأقل', ch_members: '{n} أعضاء', ch_others: '{a} و{n} غيرهم', ch_and: '{a} و{b}',
  ch_sysCreated: 'أنشأت المجموعة.', ch_sysNamed: 'سمّيت المجموعة "{x}".', ch_sysAdded: 'أضفت {x}.',
  ch_rename: 'تغيير اسم المجموعة', ch_addPeople: 'إضافة أشخاص', ch_membersH: 'الأعضاء', ch_leave: 'مغادرة الدردشة', ch_leaveQ: 'بدك تطلع من هالدردشة؟',
  ch_leaveSub: 'ما رح توصلك رسائل من هالمجموعة بعد هيك.', ch_leaveBtn: 'مغادرة', ch_theme: 'السمة', ch_themes: 'سمات الدردشة',
  ch_mute: 'كتم الرسائل', ch_unmute: 'إلغاء كتم الرسائل', ch_pin: 'تثبيت الدردشة', ch_unpin: 'إلغاء التثبيت', ch_pinMax: 'فيك تثبّت لحد ٣ محادثات',
  ch_del: 'حذف الدردشة', ch_delQ: 'حذف هالدردشة؟', ch_delSub: 'هيك بتنحذف المحادثة من صندوق الرسائل.', ch_stickers: 'ملصقات',
  ch_themeSet: 'تغيّرت السمة', ch_save: 'حفظ', ch_add: 'إضافة', ch_you: 'إنت', ch_mutedT: 'انكتمت الرسائل', ch_unmutedT: 'انلغى الكتم',
  ch_forward: 'إعادة توجيه', ch_sentTo: 'انبعتت', ch_edited: 'معدّلة', ch_fwded: 'محوّلة', ch_editMsg: 'تعديل الرسالة',
  ch_pinnedT: 'انثبتت الدردشة', ch_unpinnedT: 'انلغى التثبيت', ch_sentSticker: 'بعت ملصق', ch_report: 'إبلاغ', ch_reported: 'شكراً إنك خبّرتنا',
  th_default: 'الافتراضي', th_ocean: 'محيط', th_sunset: 'غروب', th_berry: 'توت', th_forest: 'غابة', th_lavender: 'خزامى', th_gold: 'ذهبي', th_mono: 'أبيض وأسود', th_love: 'حب',
});

const ACTS = window.ACTS = window.ACTS || {};
const THEMES = ['default', 'ocean', 'sunset', 'berry', 'forest', 'lavender', 'gold', 'mono', 'love'];
const STICKERS = ['😂', '❤️', '🥹', '😍', '🔥', '👀', '😭', '🥰', '😘', '🤭', '🙈', '💀', '✨', '💕', '🫶', '👏', '🎉', '😎', '🤔', '😴', '🥳', '😅', '🙏', '💯', '🌸', '☕', '🍰', '🌙', '⭐', '🌈', '🐱', '🐶'];

/* ---------- helpers ---------- */
const isGroup = (id) => !!(id && S.groups && S.groups[id]);
const isChatMuted = (id) => (S.mutedChats || []).includes(id);
const isPinned = (id) => (S.pinnedChats || []).includes(id);
const grpLast = (g) => { for (let k = g.msgs.length - 1; k >= 0; k--) if (g.msgs[k].kind !== 'typing') return g.msgs[k]; return null; };
const grpAt = (g) => { const l = grpLast(g); return l ? l.at : g.created; };
const grpUnread = (id) => { const g = S.groups[id]; const l = g && grpLast(g); return !!(l && l.from !== 'me' && l.kind !== 'sys' && l.at > (g.read || 0)); };
const firstName = (id) => String(nameOf(id) || '').split(' ')[0];
function grpName(g) {
  if (g.name) return g.name;
  const n = g.members.map(firstName);
  if (n.length <= 2) return t('ch_and').replace('{a}', n[0] || '').replace('{b}', n[1] || '');
  return t('ch_others').replace('{a}', n.slice(0, 2).join(LANG === 'ar' ? '، ' : ', ')).replace('{n}', n.length - 2);
}
function grpAvatar(g, size = 56) {
  const a = g.members[0], b = g.members[1] || 'me', s = Math.round(size * 0.72);
  return `<span class="gav" style="width:${size}px;height:${size}px">${avatar(a, s, { ring: false })}${avatar(b, s, { ring: false })}</span>`;
}
function grpPreview(g) {
  const m = grpLast(g); if (!m) return t('ch_sysCreated');
  if (m.kind === 'sys') return m.text;
  const who = m.from === 'me' ? t('ch_you') : firstName(m.from);
  const big = isEmojiOnly(m.text);
  return `${who}: ${big ? t('ch_sentSticker') : m.text}`;
}
const isEmojiOnly = (s) => /^(\p{Extended_Pictographic}|‍|️){1,3}$/u.test(String(s || '').trim());
const chatThemeCls = (id) => { const k = (S.chatTheme || {})[id]; return k && k !== 'default' ? 'th-' + k : ''; };

/* the inbox row for a group (used by V.dms) */
function groupRow(id) {
  const g = S.groups[id], un = grpUnread(id) && !isChatMuted(id);
  return `<div class="dmrow ${un ? 'unread' : ''}" data-act="grp" data-id="${id}" data-q="${esc((grpName(g) + ' ' + g.members.map((m) => nameOf(m) + ' ' + handleOf(m)).join(' ')).toLowerCase())}"><span class="dmav">${grpAvatar(g, 56)}</span>
    <span class="dmrow-b"><b>${esc(grpName(g))}</b><small><span class="clip1">${esc(grpPreview(g))}</span><span class="dmt">&nbsp;·&nbsp;<span data-agos="${grpAt(g)}">${ago(grpAt(g))}</span></span></small></span>${chatFlags(id)}${un ? '<span class="dot"></span>' : ''}</div>`;
}
const chatFlags = (id) => `${isChatMuted(id) ? `<span class="cflag">${icon('bell-off', 16)}</span>` : ''}${isPinned(id) ? `<span class="cflag">${icon('pin', 16)}</span>` : ''}`;

/* ---------- the group conversation ---------- */
V.group = ({ id }) => {
  const g = S.groups && S.groups[id]; if (!g) return { head: head(''), html: empty('users', t('nothingHere')) };
  g.read = Date.now();
  const typing = App.gTyping && App.gTyping[id];
  const intro = `<div class="dmintro">${grpAvatar(g, 92)}<b>${esc(grpName(g))}</b><small>${t('ch_members').replace('{n}', g.members.length + 1)}</small>
    <button class="btn sm" data-act="grpInfo" data-id="${id}">${t('ch_addPeople')}</button></div>`;
  return {
    head: head(`<button class="dmh" data-act="grpInfo" data-id="${id}">${grpAvatar(g, 34)}<span><b>${esc(grpName(g))}</b><small>${esc(g.members.map(firstName).join(LANG === 'ar' ? '، ' : ', '))}</small></span></button>`,
      { cls: 'dmhd', right: `<button class="ib" data-act="grpInfo" data-id="${id}" aria-label="info">${icon('info', 25)}</button>` }),
    html: `<div class="chat ${chatThemeCls(id)}">${intro}${g.msgs.map((m, k) => groupBubble(g, m, k)).join('')}
      ${typing ? `<div class="msg them last"><span class="bav">${avatar(typing, 28, { ring: false })}</span><div class="mcol"><small class="gfrom">${esc(firstName(typing))}</small><div class="bub them typing"><span class="dots3"><i></i><i></i><i></i></span></div></div></div>` : ''}</div>`,
    bar: 'group',
    after(view) { bindGroupTap(view); },
  };
};
function groupBubble(g, m, k) {
  const ms = g.msgs, prev = ms[k - 1], next = ms[k + 1];
  const sep = !prev || m.at - prev.at > 3600000 ? `<div class="dsep">${dmTime(m.at)}</div>` : '';
  if (m.kind === 'sys') return `${sep}<div class="gsys">${esc(m.text)}</div>`;
  const mine = m.from === 'me';
  const firstOf = !prev || prev.from !== m.from || prev.kind === 'sys' || m.at - prev.at > 600000;
  const lastOf = !next || next.from !== m.from || next.kind === 'sys' || next.at - m.at > 600000;
  const big = isEmojiOnly(m.text);
  const react = m.likes && m.likes.length ? `<span class="react ${mine ? 'me' : ''}">❤️${m.likes.length > 1 ? `<small>${m.likes.length}</small>` : ''}</span>` : '';
  const who = !mine && firstOf ? `<small class="gfrom" dir="auto">${esc(firstName(m.from))}</small>` : '';
  const av = !mine ? `<span class="bav">${lastOf ? `<button data-act="char" data-id="${m.from}">${avatar(m.from, 28, { ring: false })}</button>` : ''}</span>` : '';
  return `${sep}<div class="msg ${mine ? 'me' : 'them'} ${lastOf ? 'last' : ''}" data-k="${k}">${av}<div class="mcol">${who}<div class="bub ${mine ? 'me' : 'them'} ${big ? 'emo' : ''}" dir="auto">${richText(m.text)}</div>${react}</div></div>`;
}
/* double-tap a message to heart it */
function bindGroupTap(view) {
  if (view._gt) return; view._gt = true; // the view element is reused, so bind once
  let last = { k: null, t: 0 };
  view.addEventListener('click', (e) => {
    const el = cur().v === 'group' && e.target.closest('.msg'); if (!el || e.target.closest('[data-act]')) return;
    const id = cur().p.id;
    const k = +el.dataset.k, now = Date.now();
    if (last.k === k && now - last.t < 330) {
      const m = S.groups[id] && S.groups[id].msgs[k]; last = { k: null, t: 0 };
      if (!m || m.from === 'me') return;
      m.likes = m.likes || []; const i = m.likes.indexOf('me'); if (i >= 0) m.likes.splice(i, 1); else m.likes.push('me');
      save(); render();
    } else last = { k, t: now };
  });
}
BARS.group = () => `<div class="bar-in dm"><div class="inbox pill"><button class="cam" data-act="stickers" aria-label="${t('ch_stickers')}">${icon('smile-plus', 20)}</button>
  <textarea id="msg" rows="1" dir="auto" placeholder="${t('typeMsg')}"></textarea>
  <span class="idle-ic"><button class="ib" data-act="stickers" aria-label="${t('ch_stickers')}">${icon('sticker', 23)}</button><button class="ib" data-act="grpHeart" aria-label="heart">${icon('heart', 23)}</button></span>
  <button class="sendpill" data-act="send" data-kind="group">${icon('send', 18)}</button></div></div>`;

/* ---------- sending and replies ---------- */
async function sendGroup(text) {
  const id = cur().p.id, g = S.groups[id]; if (!g) return;
  g.msgs.push({ id: uid(), from: 'me', text, at: Date.now() }); g.read = Date.now(); save(); render();
  await groupAwait(id);
}
async function groupAwait(id, hint = '') {
  App.gBusy = App.gBusy || {}; App.gTyping = App.gTyping || {};
  if (App.gBusy[id]) { App.gAgain = App.gAgain || {}; App.gAgain[id] = true; return; }
  App.gBusy[id] = true;
  const here = () => cur().v === 'group' && cur().p.id === id;
  try {
    await sleep(rand(800, 1800));
    let out = [];
    if (S.settings.apiKey) { try { out = await groupReply(id, hint); } catch (e) { aiFail(e); } }
    if (!out.length) out = cannedGroup(id);
    const g = S.groups[id];
    for (const m of out) {
      if (!S.groups[id]) break;
      App.gTyping[id] = m.from; if (here()) render();
      await sleep(Math.min(3200, 700 + m.text.length * 35) + rand(0, 500));
      App.gTyping[id] = null;
      if (!S.groups[id]) break;
      g.msgs.push({ id: uid(), from: m.from, text: m.text, at: Date.now() });
      if (Math.random() < 0.3) { const mine = [...g.msgs].reverse().find((x) => x.from === 'me'); if (mine) { mine.likes = mine.likes || []; if (!mine.likes.includes(m.from)) mine.likes.push(m.from); } }
      if (here()) { g.read = Date.now(); render(); } else if (!isChatMuted(id)) groupBanner(id, m);
      save(); updateBadges();
    }
  } finally {
    App.gBusy[id] = false; App.gTyping[id] = null;
    if (App.gAgain && App.gAgain[id]) { App.gAgain[id] = false; groupAwait(id); }
  }
}
async function groupReply(id, hint) {
  const g = S.groups[id], mem = g.members.map(charById).filter(Boolean);
  const sys = `You write the next messages in a group chat on the photo social network Sada. The group "${grpName(g)}" has these members:
${mem.map((c) => `- @${c.handle} (${c.name}): ${c.bio}. Personality: ${c.personality}. Language: ${langDesc(c.lang)}.`).join('\n')}
- and the human user ${meDesc()}.
Every member is a real person who stays fully in character; never say anyone is an AI. Keep it friendly, playful and wholesome; nothing sexual or revealing.
Write 1 to 3 short, natural group-chat messages from one or two members (never from the human), reacting to the latest messages. Members can answer the human, reply to each other, joke and use emojis, each in their own language and style.
Reply with JSON only: {"messages":[{"from":"handle","text":"..."}]}`;
  const hist = g.msgs.slice(-30).map((m) => (m.kind === 'sys' ? `(${m.text})` : `${m.from === 'me' ? '@' + S.me.handle + ' (the human)' : '@' + handleOf(m.from)}: ${m.text}`)).join('\n');
  const raw = await AI.chat([{ role: 'system', content: sys }, { role: 'user', content: `Chat so far:\n${hist || '(empty)'}\n${hint ? '(' + hint + ')\n' : ''}Write the next messages now.` }], { max: 420 });
  let j; try { j = AI.json(raw); } catch (e) { return []; }
  return (Array.isArray(j.messages) ? j.messages : []).map((m) => ({ from: (charByHandle(m && m.from) || {}).id, text: String((m && m.text) || '').trim() }))
    .filter((m) => m.from && m.text && g.members.includes(m.from)).slice(0, 3);
}
/* without an AI key the group still answers, with short everyday lines */
const CANNED = {
  en: ['haha 😂', 'omg yes', 'wait what 👀', "I'm in!", 'love this ❤️', 'same honestly', 'nooo 😭', 'okay this is cute 🥹', 'stoppp 😂', 'true true', 'lol you guys', 'facts 💯'],
  enQ: ['hmm good question 🤔', 'I think yes!', 'not sure tbh', 'yesss', 'maybe later?', 'depends 😅'],
  ar: ['ههههه 😂', 'والله صح', 'شو؟ 👀', 'أنا معكم!', 'بحب هيك ❤️', 'نفس الشي والله', 'لاااا 😭', 'يا عمري 🥹', 'خلص بكفي ضحك 😂', 'صح صح', 'إنتو مجانين 😂', '١٠٠٪ 💯'],
  arQ: ['سؤال حلو 🤔', 'إي أكيد!', 'والله ما بعرف', 'إيييه', 'يمكن بعدين؟', 'حسب 😅'],
  hi: { en: ['hiii 👋', 'heyyy guys 💕', 'omg a group chat 😂'], ar: ['هاااي 👋', 'أهلين يا جماعة 💕', 'واو مجموعة 😂'] },
};
function cannedGroup(id) {
  const g = S.groups[id], last = grpLast(g) || {};
  const q = /[?؟]/.test(last.text || ''), fresh = g.msgs.filter((m) => m.kind !== 'sys').length === 0;
  const who = shuffle(g.members).slice(0, Math.random() < 0.55 ? 1 : 2);
  return who.map((cid) => {
    const ar = speaksAr(charById(cid));
    const pool = fresh ? CANNED.hi[ar ? 'ar' : 'en'] : q ? CANNED[ar ? 'arQ' : 'enQ'] : CANNED[ar ? 'ar' : 'en'];
    return { from: cid, text: pick(pool) };
  });
}
function groupBanner(id, m) {
  if (typeof Call !== 'undefined' && Call.id) return;
  const g = S.groups[id];
  let b = $('#banner');
  if (!b) { b = document.createElement('div'); b.id = 'banner'; b.className = 'banner'; document.body.appendChild(b); Banner.bindSwipe(b); }
  b.innerHTML = `<button class="bn" data-act="grpBanner" data-id="${id}">${grpAvatar(g, 38)}<span class="bn-b"><b>${esc(grpName(g))}</b><small dir="auto">${esc(firstName(m.from) + ': ' + String(m.text).slice(0, 80))}</small></span><span class="bn-t">${t('now')}</span></button>`;
  b.classList.remove('on'); void b.offsetWidth; b.classList.add('on');
  clearTimeout(Banner.tm); Banner.tm = setTimeout(() => Banner.hide(), 4200);
}

/* ---------- creating groups ---------- */
function pickPeopleSheet(title, btnLabel, exclude, onDone) {
  const people = S.chars.filter((c) => !exclude.includes(c.id) && !isBlocked(c.id));
  sheet(`<div class="sh-h"><b>${title}</b></div>
    ${onDone.named ? `<div class="pad0"><input id="gname" class="gin" dir="auto" maxlength="40" placeholder="${t('ch_groupName')}"></div>` : ''}
    <label class="sbox in">${icon('search', 16)}<input id="gq" type="search" placeholder="${t('search')}" autocapitalize="off"></label>
    <div class="gsel" id="gsel"></div>
    <div class="list" id="gml">${people.map((c) => `<label class="prow gpick" data-q="${esc((c.name + ' ' + c.handle).toLowerCase())}">${avatar(c.id, 44, { ring: false })}<span class="prow-b"><b>${esc(c.name)}</b><small dir="ltr">${esc(c.handle)}</small></span><input type="checkbox" value="${c.id}"><i class="ck">${icon('check', 14, 3)}</i></label>`).join('')}</div>
    <div class="sh-foot"><button class="btn accent wide" id="gok" disabled>${btnLabel}</button></div>`, (box) => {
    const q = $('#gq', box), ok = $('#gok', box), sel = $('#gsel', box);
    const chosen = () => $$('#gml input:checked', box).map((i) => i.value);
    const sync = () => { const c = chosen(); ok.disabled = c.length < (onDone.min || 1); sel.innerHTML = c.map((id) => `<span class="gchip">${avatar(id, 22, { ring: false })}${esc(firstName(id))}</span>`).join(''); };
    q.addEventListener('input', () => { const v = q.value.toLowerCase(); $$('#gml .gpick', box).forEach((r) => { r.style.display = r.dataset.q.includes(v) ? '' : 'none'; }); });
    $$('#gml input', box).forEach((i) => i.addEventListener('change', sync));
    ok.addEventListener('click', () => { const c = chosen(); if (c.length < (onDone.min || 1)) { toast(t('ch_pickTwo')); return; } const nm = $('#gname', box); onDone(c, nm ? nm.value.trim() : ''); });
  }, { cls: 'tall' });
}
function newGroup() {
  const done = (ids, name) => {
    S.groups = S.groups || {};
    const id = 'grp_' + uid();
    const msgs = [{ id: uid(), kind: 'sys', from: 'me', text: t('ch_sysCreated'), at: Date.now() }];
    if (name) msgs.push({ id: uid(), kind: 'sys', from: 'me', text: t('ch_sysNamed').replace('{x}', name), at: Date.now() });
    S.groups[id] = { id, name, members: ids, msgs, created: Date.now(), read: Date.now() };
    save(); closeSheet(true);
    go('group', { id });
    groupAwait(id, 'The human just created this group chat and added everyone. Say hi and react to being added.');
  };
  done.named = true; done.min = 2;
  pickPeopleSheet(t('ch_newGroup'), t('ch_create'), [], done);
}

/* ---------- details sheets ---------- */
function grpInfo(id) {
  const g = S.groups[id]; if (!g) return;
  sheet(`<div class="cinfo">${grpAvatar(g, 76)}<b>${esc(grpName(g))}</b><small>${t('ch_members').replace('{n}', g.members.length + 1)}</small></div>
    <div class="menu">${menuRow('grpRename', 'pencil', t('ch_rename'), `data-id="${id}"`)}${menuRow('grpAdd', 'user-plus', t('ch_addPeople'), `data-id="${id}"`)}
    ${menuRow('chatTheme', 'palette', t('ch_theme'), `data-id="${id}"`)}${menuRow('chatMute', isChatMuted(id) ? 'bell' : 'bell-off', t(isChatMuted(id) ? 'ch_unmute' : 'ch_mute'), `data-id="${id}"`)}
    ${menuRow('chatPin', isPinned(id) ? 'pin-off' : 'pin', t(isPinned(id) ? 'ch_unpin' : 'ch_pin'), `data-id="${id}"`)}</div>
    <div class="sec-h"><b>${t('ch_membersH')}</b></div>
    <div class="list">${g.members.map((m) => `<button class="prow" data-act="char" data-id="${m}">${avatar(m, 44, { ring: false })}<span class="prow-b"><b>${esc(nameOf(m))}</b><small dir="ltr">${esc(handleOf(m))}</small></span></button>`).join('')}
    <div class="prow">${avatar('me', 44, { ring: false })}<span class="prow-b"><b>${esc(S.me.name)} · ${t('ch_you')}</b><small dir="ltr">${esc(S.me.handle)}</small></span></div></div>
    <div class="menu">${menuRow('grpLeave', 'log-out', t('ch_leave'), `data-id="${id}"`, 'danger')}</div>`, null, { cls: 'tall' });
}
function dmInfo(id) {
  const c = charById(id); if (!c) return;
  sheet(`<div class="cinfo">${avatar(id, 76, { ring: false })}<b>${esc(c.name)}${tick(id)}</b><small dir="ltr">${esc(c.handle)}</small></div>
    <div class="menu">${menuRow('char', 'circle-user', t('viewProfile'), `data-id="${id}"`)}${menuRow('chatTheme', 'palette', t('ch_theme'), `data-id="${id}"`)}
    ${menuRow('chatMute', isChatMuted(id) ? 'bell' : 'bell-off', t(isChatMuted(id) ? 'ch_unmute' : 'ch_mute'), `data-id="${id}"`)}${menuRow('chatPin', isPinned(id) ? 'pin-off' : 'pin', t(isPinned(id) ? 'ch_unpin' : 'ch_pin'), `data-id="${id}"`)}
    ${menuRow('newGroupWith', 'users', t('ch_createGroup'), `data-id="${id}"`)}</div>
    <div class="menu">${menuRow('chatReport', 'flag', t('ch_report'), `data-id="${id}"`, 'danger')}${menuRow('block', 'ban', isBlocked(id) ? t('unblock') : t('block'), `data-id="${id}"`, 'danger')}${menuRow('chatDel', 'trash-2', t('ch_del'), `data-id="${id}"`, 'danger')}</div>`, null, { cls: 'tall' });
}
function themeSheet(id) {
  const curK = (S.chatTheme || {})[id] || 'default';
  sheet(`<div class="sh-h"><b>${t('ch_themes')}</b></div><div class="thgrid">${THEMES.map((k) => `<button class="thsw ${k === curK ? 'on' : ''}" data-act="setTheme" data-id="${id}" data-k="${k}"><span class="thb th-${k}"><i class="bub me">Hi</i></span><small>${t('th_' + k)}</small></button>`).join('')}</div>`);
}
function stickerSheet() {
  sheet(`<div class="sh-h"><b>${t('ch_stickers')}</b></div><div class="stkgrid">${STICKERS.map((s) => `<button data-act="sendSticker" data-e="${s}">${s}</button>`).join('')}</div>`, null, { cls: 'tall' });
}
function renameSheet(id) {
  const g = S.groups[id];
  sheet(`<div class="sh-h"><b>${t('ch_rename')}</b></div><div class="pad0"><input id="gname" class="gin" dir="auto" maxlength="40" value="${esc(g.name || '')}" placeholder="${esc(grpName(g))}"></div>
    <div class="sh-foot"><button class="btn accent wide" data-act="grpRenameOk" data-id="${id}">${t('ch_save')}</button></div>`, (box) => { const i = $('#gname', box); setTimeout(() => i.focus(), 300); });
}

/* ---------- actions ---------- */
Object.assign(ACTS, {
  grp: (el, id) => { closeSheet(true); go('group', { id }); },
  grpBanner: (el, id) => { Banner.hide(); closeSheet(true); if (typeof Story !== 'undefined' && Story.open) Story.close(); if (typeof Live !== 'undefined') Live.close(); go('group', { id }); },
  grpNew: () => newGroup(),
  newGroupWith: (el, id) => {
    const done = (ids, name) => { closeSheet(true); S.groups = S.groups || {}; const gid = 'grp_' + uid(); const all = [id, ...ids.filter((x) => x !== id)];
      S.groups[gid] = { id: gid, name, members: all, msgs: [{ id: uid(), kind: 'sys', from: 'me', text: t('ch_sysCreated'), at: Date.now() }], created: Date.now(), read: Date.now() };
      save(); go('group', { id: gid }); groupAwait(gid, 'The human just created this group chat. Say hi.'); };
    done.named = true; done.min = 1;
    pickPeopleSheet(t('ch_newGroup'), t('ch_create'), [id], done);
  },
  grpInfo: (el, id) => grpInfo(id),
  grpHeart: () => sendGroup('❤️'),
  grpRename: (el, id) => renameSheet(id),
  grpRenameOk: (el, id) => {
    const g = S.groups[id], v = ($('#gname') || {}).value; if (!g) return;
    const name = String(v || '').trim(); closeSheet();
    if (name === (g.name || '')) return;
    g.name = name; if (name) g.msgs.push({ id: uid(), kind: 'sys', from: 'me', text: t('ch_sysNamed').replace('{x}', name), at: Date.now() });
    save(); render(true);
    if (name) groupAwait(id, `The human just renamed the group to "${name}". React to the new name.`);
  },
  grpAdd: (el, id) => {
    const g = S.groups[id]; if (!g) return;
    const done = (ids) => {
      closeSheet(true); g.members.push(...ids.filter((x) => !g.members.includes(x)));
      g.msgs.push({ id: uid(), kind: 'sys', from: 'me', text: t('ch_sysAdded').replace('{x}', ids.map(firstName).join(LANG === 'ar' ? '، ' : ', ')), at: Date.now() });
      save(); render(true); groupAwait(id, `The human just added ${ids.map((x) => '@' + handleOf(x)).join(', ')} to the group. Welcome them; the new people say hi.`);
    };
    done.min = 1;
    pickPeopleSheet(t('ch_addPeople'), t('ch_add'), g.members, done);
  },
  grpLeave: async (el, id) => {
    closeSheet(true);
    if (!(await ask(t('ch_leaveQ'), t('ch_leaveSub'), t('ch_leaveBtn')))) return;
    delete S.groups[id]; S.pinnedChats = (S.pinnedChats || []).filter((x) => x !== id); save();
    if (cur().v === 'group') back(); else render(true);
    updateBadges();
  },
  dmInfo: (el, id) => dmInfo(id),
  chatTheme: (el, id) => themeSheet(id),
  setTheme: (el, id) => { S.chatTheme = S.chatTheme || {}; S.chatTheme[id] = el.dataset.k; save(); closeSheet(); render(); toast(t('ch_themeSet'), 1400); },
  chatMute: (el, id) => { S.mutedChats = S.mutedChats || []; const on = !isChatMuted(id); S.mutedChats = on ? [...S.mutedChats, id] : S.mutedChats.filter((x) => x !== id); save(); closeSheet(); render(); updateBadges(); toast(t(on ? 'ch_mutedT' : 'ch_unmutedT'), 1400); },
  chatPin: (el, id) => {
    S.pinnedChats = S.pinnedChats || []; const on = !isPinned(id);
    if (on && S.pinnedChats.length >= 3) { toast(t('ch_pinMax')); return; }
    S.pinnedChats = on ? [...S.pinnedChats, id] : S.pinnedChats.filter((x) => x !== id); save(); closeSheet(); render(); toast(t(on ? 'ch_pinnedT' : 'ch_unpinnedT'), 1400);
  },
  chatReport: () => { closeSheet(); toast(t('ch_reported')); },
  chatDel: async (el, id) => {
    closeSheet(true);
    if (!(await ask(t('ch_delQ'), t('ch_delSub'), t('del')))) return;
    delete S.dms[id]; delete S.dmRead[id]; S.pinnedChats = (S.pinnedChats || []).filter((x) => x !== id); save();
    if (cur().v === 'dm') back(); else render(true);
    updateBadges();
  },
  editMsg: (el) => {
    const id = cur().p.id, k = +el.dataset.k, m = (S.dms[id] || [])[k]; if (!m) return;
    sheet(`<div class="sh-h"><b>${t('ch_editMsg')}</b></div><div class="pad0"><textarea id="emT" class="gin" rows="3" dir="auto" maxlength="1000">${esc(m.text)}</textarea></div>
      <div class="sh-foot"><button class="btn accent wide" data-act="editMsgOk" data-k="${k}">${t('ch_save')}</button></div>`, (box) => { const ta = $('#emT', box); setTimeout(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }, 300); });
  },
  editMsgOk: (el) => {
    const id = cur().p.id, m = (S.dms[id] || [])[+el.dataset.k], v = ($('#emT') || {}).value; if (!m) return;
    const txt = String(v || '').trim(); closeSheet(); if (!txt || txt === m.text) return;
    m.text = txt; m.edited = true; save(); render();
  },
  fwdMsg: (el) => {
    const from = cur().p.id, m = (S.dms[from] || [])[+el.dataset.k]; if (!m) return;
    const done = (ids) => {
      closeSheet(true);
      ids.forEach((id) => {
        const copy = { id: uid(), from: 'me', at: Date.now(), fwd: true, text: m.text || '' };
        if (m.kind === 'photo' && m.media) { copy.kind = 'photo'; copy.media = m.media; }
        (S.dms[id] = S.dms[id] || []).push(copy);
        S.queue.push({ at: sec(5, 45), kind: 'dmreply', who: id, hint: m.kind === 'photo' ? 'The human forwarded you a photo. React to it.' : `The human forwarded you this message: "${String(m.text).slice(0, 200)}". React to it naturally.` });
      });
      save(); updateBadges(); toast(t('ch_sentTo'), 1400);
    };
    done.min = 1;
    pickPeopleSheet(t('ch_forward'), t('send'), [from], done);
  },
  stickers: () => stickerSheet(),
  sendSticker: (el) => { closeSheet(true); const e = el.dataset.e; if (cur().v === 'group') sendGroup(e); else if (cur().v === 'dm') sendDM(e); },
});
