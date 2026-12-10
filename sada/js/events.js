'use strict';
/* Every tap in the app goes through here, plus sending comments and messages. */

const val = (id) => ($('#' + id) ? $('#' + id).value.trim() : '');
const cleanHandle = (h) => h.replace(/^@/, '').replace(/[^A-Za-z0-9._]/g, '').slice(0, 24);
function ask(title, text, okLabel, danger = true) {
  return new Promise((res) => {
    App.askRes = res;
    sheet(`<div class="ask"><h3>${title}</h3>${text ? `<p class="muted">${text}</p>` : ''}<button class="btn wide ${danger ? 'danger' : 'accent'}" data-act="askOk">${okLabel}</button><button class="btn wide ghost" data-act="askNo">${t('cancel')}</button></div>`);
  });
}

/* three-way sheet: resolves true (first button), 'alt' (second) or false (keep going) */
function ask3(title, text, okLabel, altLabel, noLabel) {
  return new Promise((res) => {
    App.askRes = res;
    sheet(`<div class="ask"><h3>${title}</h3>${text ? `<p class="muted">${text}</p>` : ''}<button class="btn wide accent" data-act="askOk">${okLabel}</button><button class="btn wide danger" data-act="askAlt">${altLabel}</button><button class="btn wide ghost" data-act="askNo">${noLabel}</button></div>`);
  });
}
/* drafts keep photos in the media store, not inside the state */
async function saveDraft(c) {
  const media = await Promise.all(c.media.map((m) => (m.startsWith('data:') ? Media.put(m) : m)));
  const all = [{ id: uid(), at: Date.now(), media, aspect: c.aspect, filter: c.filter, text: c.text, location: c.location, tags: c.tags, bg: c.bg }, ...S.drafts];
  all.slice(12).forEach((d) => d.media.forEach((m) => Media.drop(m)));
  S.drafts = all.slice(0, 12); save(); toast(t('draftSaved'), 1500);
}
function openDraft(id) {
  const d = S.drafts.find((x) => x.id === id), c = App.create; if (!d || !c) return;
  Object.assign(c, { media: d.media.map((m) => Media.url(m)).filter(Boolean), sel: 0, aspect: d.aspect || '4:5', filter: d.filter || 'normal', text: d.text || '', location: d.location || '', tags: d.tags || [], bg: d.bg || 0 });
  S.drafts = S.drafts.filter((x) => x !== d); d.media.forEach((m) => Media.drop(m)); save();
  if (c.media.length) render(true); else setStep('text');
}

/* ---------- comments ---------- */
async function sendComment(text) {
  const p = S.posts.find((x) => x.id === cur().p.id); if (!p) return;
  const rt = App.replyTo;
  let parent = null;
  if (rt) { const tc = p.comments.find((c) => c.id === rt.cid); parent = tc ? (tc.parent || tc.id) : null; if (parent) App.expanded['r' + parent] = true; }
  if (rt && !text.startsWith('@')) text = '@' + handleOf(rt.who) + ' ' + text;
  const mine = { id: uid(), author: 'me', text, at: Date.now(), parent, likes: 0 };
  p.comments.push(mine); App.replyTo = null; save();
  renderBar('comment'); const box = $('#cmts'); if (box) box.innerHTML = commentsHTML(p);
  const el = $('#c-' + mine.id); if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  patchPost(p.id);
  let target = rt && rt.who !== 'me' ? charById(rt.who) : mentioned(text)[0] || (p.author !== 'me' ? charById(p.author) : null);
  if (!target) { const commenters = [...new Set(p.comments.filter((c) => c.author !== 'me').map((c) => c.author))]; target = charById(pick(commenters.length ? commenters : S.followsMe.length ? S.followsMe : S.chars.map((c) => c.id))); }
  if (!target) return;
  try { await Engine.replyInThread(p, mine, target); } catch (e) { aiFail(e); }
  if (cur().v === 'post') { const b = $('#cmts'); if (b) b.innerHTML = commentsHTML(p); }
}

/* ---------- direct messages ---------- */
async function sendDM(text, extra = {}) {
  const id = cur().p.id;
  const m = { id: uid(), from: 'me', text, at: Date.now(), ...extra };
  if (App.dmReply) { m.replyTo = { from: App.dmReply.from, text: App.dmReply.text || (App.dmReply.kind === 'photo' ? t('photo') : '') }; App.dmReply = null; renderBar('dm'); }
  (S.dms[id] = S.dms[id] || []).push(m);
  S.dmRead[id] = Date.now(); save(); render();
  await dmAwaitReply(id);
}
async function dmAwaitReply(id) {
  if (App.dmBusy && App.dmBusy[id]) return;
  App.dmBusy = App.dmBusy || {}; App.dmBusy[id] = true;
  await sleep(rand(900, 2200));
  App.dmTyping[id] = true; if (cur().v === 'dm' && cur().p.id === id) render();
  let added = [];
  try { added = (await Engine.dmReply(id)) || []; await sleep(rand(300, 1100)); } catch (e) { aiFail(e); }
  App.dmTyping[id] = false; App.dmBusy[id] = false;
  const here = cur().v === 'dm' && cur().p.id === id;
  if (here) S.dmRead[id] = Date.now();
  else if (added.length) notify('dm', id);
  save(); if (here) render(); updateBadges();
  const ms = S.dms[id] || [], last = ms[ms.length - 1];
  if (here && last && last.from === 'them' && (last.kind === 'voice' || (S.settings.autoVoice && !last.kind))) Voice.speak(last.text, charById(id), last.id);
}
function openDM(id) {
  if (cur().v === 'dm' && cur().p.id === id) return;
  go('dm', { id });
}

/* ---------- following ---------- */
function toggleFollow(id) {
  if (!charById(id)) return;
  const i = S.followsByMe.indexOf(id);
  if (i >= 0) {
    ask(t('unfollowQ').replace('{h}', handleOf(id)), '', t('unfollow')).then((ok) => { if (!ok) return; S.followsByMe.splice(i, 1); save(); refreshFollow(id); });
    return;
  }
  S.followsByMe.push(id); save(); Engine.onFollow(id); refreshFollow(id);
}
function refreshFollow(id) {
  if (['char', 'home', 'explore', 'notifs', 'discover', 'follows', 'search', 'reels', 'list'].includes(cur().v)) {
    if (cur().v === 'search') { $('#sres').innerHTML = searchResults(App.q); return; }
    if (cur().v === 'reels') { $$(`.reel .fpill[data-id="${id}"]`).forEach((b) => b.remove()); return; }
    if (cur().v === 'home' || cur().v === 'list') {
      $$(`.pc .fpill[data-id="${id}"]`).forEach((b) => b.remove());
      $$(`.sg .btn[data-act="follow"][data-id="${id}"], .prow .btn[data-act="follow"][data-id="${id}"]`).forEach((b) => { b.outerHTML = followBtn(id, b.classList.contains('wide') ? 'sm wide' : 'sm'); });
      return;
    }
    render();
  }
}

/* ---------- share sheet ---------- */
function shareSheet(postId) {
  const sel = new Set();
  const people = [...new Set([...Object.keys(S.dms).filter((k) => (S.dms[k] || []).length).sort((a, b) => dmLast(b).at - dmLast(a).at), ...S.followsByMe])].filter(charById).slice(0, 30);
  App.shareSel = sel; App.sharePost = postId;
  sheet(`<label class="sbox in">${icon('search', 16)}<input id="shq" type="search" placeholder="${t('search')}" autocapitalize="off"></label>
    <div class="sgrid" id="sgrid">${people.map((id) => `<button class="sgi" data-act="shPick" data-id="${id}" data-q="${esc((nameOf(id) + ' ' + handleOf(id)).toLowerCase())}"><span class="sgav">${avatar(id, 62, { ring: false })}<i class="chk">${icon('check', 14, 3)}</i></span><small>${esc(nameOf(id))}</small></button>`).join('')}</div>
    <div class="sh-send hidden" id="shSend"><input id="shMsg" placeholder="${t('writeMessage')}" dir="auto"><button class="btn accent wide" data-act="shSend">${t('send')}</button></div>
    <div class="sh-acts" id="shActs"><button data-act="shStory">${icon('circle-plus', 24)}<small>${t('addToStory')}</small></button><button data-act="shCopy">${icon('link', 24)}<small>${t('copyLink')}</small></button><button data-act="shNative">${icon('share', 24)}<small>${t('shareTo')}</small></button></div>`, (box) => {
    const q = $('#shq', box); q.addEventListener('input', () => { const v = q.value.toLowerCase(); $$('.sgi', box).forEach((r) => { r.style.display = r.dataset.q.includes(v) ? '' : 'none'; }); });
  }, { cls: 'tall' });
}
function postLink(p) { return `https://sada.app/p/${p.id}`; }
async function copyText(s) { try { await navigator.clipboard.writeText(s); } catch (e) { const ta = document.createElement('textarea'); ta.value = s; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e2) { /* ignore */ } ta.remove(); } toast(t('copied'), 1400); }

/* ---------- post menu ---------- */
function postMenu(id) {
  const p = S.posts.find((x) => x.id === id); if (!p) return;
  if (p.author === 'me') {
    const pvRows = postPhotos(p).length ? menuRow('pvPost', 'image', t('pvView'), `data-id="${id}"`) + menuRow('pvSavePost', 'download', t('pvSave'), `data-id="${id}"`) : '';
    sheet(`<div class="menu">${pvRows}${menuRow('pmInsights', 'chart-column', t('viewInsights'), `data-id="${id}"`)}${p.archived ? '' : menuRow('pmPin', 'pin', p.pinned ? t('unpin') : t('pinToProfile'), `data-id="${id}"`)}${menuRow('pmArchive', 'archive', p.archived ? t('showOnProfile') : t('archiveIt'), `data-id="${id}"`)}${menuRow('pmHideLikes', 'eye-off', p.hideLikes ? t('unhideLikes') : t('hideLikeCount'), `data-id="${id}"`)}
      ${menuRow('pmComments', 'message-circle', p.noComments ? t('turnOnComments') : t('turnOffComments'), `data-id="${id}"`)}${menuRow('pmEdit', 'pencil', t('editCaption'), `data-id="${id}"`)}
      ${menuRow('pmCopy', 'link', t('copyLink'), `data-id="${id}"`)}${menuRow('pmDelete', 'trash-2', t('del'), `data-id="${id}"`, 'danger')}</div>`);
    return;
  }
  const c = charById(p.author);
  sheet(`<div class="sh-top3"><button data-act="save" data-id="${id}" data-close="1">${icon('bookmark', 24)}<small>${p.saved ? t('unsave') : t('save')}</small></button><button data-act="share" data-id="${id}">${icon('send', 24)}<small>${t('share')}</small></button><button data-act="pmCopy" data-id="${id}">${icon('link', 24)}<small>${t('copyLink')}</small></button></div>
    <div class="menu">${postPhotos(p).length ? menuRow('pvPost', 'image', t('pvView'), `data-id="${id}"`) + menuRow('pvSavePost', 'download', t('pvSave'), `data-id="${id}"`) : ''}${menuRow('pmFav', 'star', c && c.fav ? t('removeFav') : t('addFav'), `data-id="${p.author}"`)}${isFollowing(p.author) ? menuRow('pmUnfollow', 'user-minus', t('unfollow'), `data-id="${p.author}"`) : menuRow('pmFollow', 'user-plus', t('follow'), `data-id="${p.author}"`)}
    ${menuRow('pmAbout', 'info', t('aboutAccount'), `data-id="${p.author}"`)}${menuRow('pmHide', 'eye-off', t('notInterested'), `data-id="${id}"`)}${menuRow('pmMute', 'bell-off', S.muted.includes(p.author) ? t('unmute') : t('mute'), `data-id="${p.author}"`)}${menuRow('pmCopyCap', 'copy', t('copyCaption'), `data-id="${id}"`)}${menuRow('pmReport', 'flag', t('report'), `data-id="${id}"`, 'danger')}</div>`);
}
function aboutAccount(id) {
  const c = charById(id); if (!c) return;
  const joined = new Date(Date.now() - (300 + (hashN(c.id) % 1500)) * DAY).toLocaleDateString(LANG === 'ar' ? 'ar' : 'en-US', { month: 'long', year: 'numeric' });
  sheet(`<div class="about">${avatar(id, 80, { ring: false })}<b dir="ltr">${esc(c.handle)}${tick(id)}</b><p class="muted">${t('aboutText')}</p>
    <div class="menu"><div class="mrow">${icon('clock', 22)}<span>${t('dateJoined')}<small class="hint">${joined}</small></span></div>${c.city ? `<div class="mrow">${icon('map-pin', 22)}<span>${t('accountBased')}<small class="hint">${esc(c.city)}</small></span></div>` : ''}
    ${c.verified ? `<div class="mrow">${icon('badge-check', 22)}<span>${t('verified')}<small class="hint">${t('verifiedHint')}</small></span></div>` : ''}
    <div class="mrow">${icon('sparkles', 22)}<span>${t('aiCharacter')}<small class="hint">${t('aiCharacterHint')}</small></span></div></div></div>`);
}
function charMenu(id) {
  const c = charById(id); if (!c) return;
  sheet(`<div class="menu">${menuRow('pmFav', 'star', c.fav ? t('removeFav') : t('addFav'), `data-id="${id}"`)}${menuRow('pmAbout', 'info', t('aboutAccount'), `data-id="${id}"`)}${menuRow('pmMute', 'bell-off', S.muted.includes(id) ? t('unmute') : t('mute'), `data-id="${id}"`)}
    ${menuRow('copyProfile', 'link', t('copyProfileUrl'), `data-id="${id}"`)}${menuRow('dm', 'send', t('sendMessage'), `data-id="${id}"`)}
    ${S.followsMe.includes(id) ? menuRow('removeFollower', 'user-minus', t('removeFollower'), `data-id="${id}"`) : ''}${menuRow('block', 'ban', isBlocked(id) ? t('unblock') : t('block'), `data-id="${id}"`, 'danger')}${menuRow('delChar', 'trash-2', t('deleteChar'), `data-id="${id}"`, 'danger')}</div>`);
}

/* ---------- notifications ---------- */
function openNotif(n) {
  n.read = true; save();
  if (n.kind === 'follow' || n.kind === 'request') return n.kind === 'request' ? go('requests') : go('char', { id: n.who });
  if (n.kind === 'dm') return openDM(n.who);
  if (n.kind === 'live') return Live.open(n.who);
  if (n.kind === 'storyLike' || n.kind === 'storyAsk') { const st = S.myStories.find((s) => s.id === n.story); if (st) Story.openItems('me', [{ id: st.id, src: Media.url(st.media), text: st.text, at: st.at, filter: st.filter }], { mode: 'archive' }); return; }
  if (n.post) { if (['comment', 'reply', 'likeComment', 'mention'].includes(n.kind)) go('post', { id: n.post }); else go('list', { src: 'one:' + n.post, id: n.post }); }
}

/* ---------- mention autocomplete in the comment box ---------- */
function mentionUpdate(ta) {
  const pop = $('#mention'); if (!pop) return;
  const m = ta.value.slice(0, ta.selectionStart).match(/@([A-Za-z0-9._]*)$/);
  if (!m) { pop.classList.add('hidden'); return; }
  const q = m[1].toLowerCase();
  const list = S.chars.filter((c) => c.handle.toLowerCase().includes(q) || c.name.toLowerCase().includes(q)).slice(0, 6);
  if (!list.length) { pop.classList.add('hidden'); return; }
  pop.innerHTML = list.map((c) => `<button class="prow" data-act="mentionPick" data-h="${esc(c.handle)}">${avatar(c.id, 34, { ring: false })}<span class="prow-b"><b dir="ltr">${esc(c.handle)}</b><small>${esc(c.name)}</small></span></button>`).join('');
  pop.classList.remove('hidden');
}
document.addEventListener('input', (e) => {
  if (e.target.id !== 'msg') return;
  const ta = e.target; ta.style.height = 'auto'; ta.style.height = Math.min(120, ta.scrollHeight) + 'px';
  const bar = $('#bar'); if (bar) bar.classList.toggle('typing', !!ta.value.trim());
  if (bar && $('#mention')) mentionUpdate(ta);
});
document.addEventListener('keydown', (e) => {
  if (e.target.id === 'msg' && e.key === 'Enter' && !e.shiftKey && !e.isComposing && !/iPhone|iPad/.test(navigator.userAgent)) { e.preventDefault(); const b = $('[data-act="send"]'); if (b) b.click(); }
});

/* ---------- the big tap handler ---------- */
document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act, id = el.dataset.id;
  const P = (pid) => S.posts.find((x) => x.id === (pid || id));
  switch (a) {
    case 'none': break;
    case 'tab': tab(el.dataset.v); break;
    case 'go': closeSheet(true); go(el.dataset.v); break;
    case 'back': back(); break;
    case 'closeSheet': closeSheet(); break;
    case 'closeSheetR': closeSheet(); render(true); break;
    case 'askOk': closeSheet(); if (App.askRes) App.askRes(true); App.askRes = null; break;
    case 'askNo': closeSheet(); if (App.askRes) App.askRes(false); App.askRes = null; break;
    case 'askAlt': closeSheet(); if (App.askRes) App.askRes('alt'); App.askRes = null; break;
    case 'char': closeSheet(true); if (Story.open) Story.close(); if (id && id !== 'me') { if (!(cur().v === 'char' && cur().p.id === id)) go('char', { id }); } else tab('profile'); break;
    case 'avatar': if (id !== 'me' && storyItems(id).length && !storySeenAll(id)) Story.openUser(id); else if (id === 'me') tab('profile'); else go('char', { id }); break;
    case 'handle': { const c = charByHandle(el.dataset.h); if (c) go('char', { id: c.id }); else if (el.dataset.h.toLowerCase() === (S.me.handle || '').toLowerCase()) tab('profile'); break; }
    case 'tag': closeSheet(true); rememberSearch('#' + el.dataset.q); go('tag', { q: el.dataset.q }); break;
    case 'place': go('tag', { q: el.dataset.q, place: 1 }); break;
    case 'logoMenu': sheet(`<div class="menu">${menuRow('feedMode', 'users', t('following'), 'data-m="following"')}${menuRow('feedMode', 'star', t('favorites'), 'data-m="fav"')}${menuRow('refresh', 'refresh-cw', t('refresh'))}</div>`); break;
    case 'feedMode': closeSheet(); if (el.dataset.m === 'fav') { const favs = S.chars.filter((c) => c.fav); if (!favs.length) { toast(t('noFavs')); break; } go('favs'); } break;
    case 'refresh': closeSheet(); refreshFeed(4); break;

    /* posts */
    case 'like': likePost(id); { const b = el; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); } break;
    case 'save': {
      const p = P(); if (!p) break; p.saved = !p.saved; p.savedAt = Date.now();
      if (!p.saved) S.collections.forEach((c) => { c.posts = c.posts.filter((x) => x !== id); });
      save(); patchPost(id); if (el.dataset.close) closeSheet();
      if (p.saved) toast(t('savedToast'), 3200, { act: 'collPick', id, label: t('saveToColl') }); else toast(t('removedSaved'), 1400);
      break;
    }
    case 'collPick': $('#toast').classList.add('hidden'); collSheet(id); break;
    case 'collT': {
      const c = S.collections.find((x) => x.id === el.dataset.c), p = P(); if (!c || !p) break;
      const on = !c.posts.includes(id); c.posts = on ? c.posts.concat(id) : c.posts.filter((x) => x !== id);
      if (on && !p.saved) { p.saved = true; p.savedAt = Date.now(); patchPost(id); }
      save(); el.classList.toggle('on', on); toast(on ? t('savedToColl').replace('{c}', c.name) : t('removedSaved'), 1500); break;
    }
    case 'collNew': {
      const name = (prompt(t('collName'), '') || '').trim().slice(0, 40); if (!name) break;
      const c = { id: uid(), name, posts: [], at: Date.now() };
      if (id) { c.posts.push(id); const p = P(); if (p && !p.saved) { p.saved = true; p.savedAt = Date.now(); patchPost(id); } }
      S.collections.push(c); save(); closeSheet(true); toast(id ? t('savedToColl').replace('{c}', name) : t('collMade'), 1500);
      if (['saved', 'profile'].includes(cur().v)) render(true);
      break;
    }
    case 'openColl': go('saved', { c: id }); break;
    case 'collMenu': sheet(`<div class="menu">${menuRow('collRename', 'pencil', t('rename'), `data-id="${id}"`)}${menuRow('collDel', 'trash-2', t('deleteColl'), `data-id="${id}"`, 'danger')}</div>`); break;
    case 'collRename': { const c = S.collections.find((x) => x.id === id); if (!c) break; const name = (prompt(t('collName'), c.name) || '').trim().slice(0, 40); closeSheet(true); if (!name) break; c.name = name; save(); render(true); break; }
    case 'collDel': { closeSheet(true); if (!(await ask(t('deleteCollQ'), t('deleteCollSub'), t('del')))) break; S.collections = S.collections.filter((x) => x.id !== id); save(); back(); break; }
    case 'comments': closeSheet(true); go('post', { id }); break;
    case 'share': closeSheet(true); shareSheet(id); break;
    case 'expand': App.expanded['c' + id] = true; { const pc = $('#p-' + id); if (pc) pc.outerHTML = postCard(P()); } break;
    case 'pmenu': postMenu(id); break;
    case 'openList': closeSheet(true); go('list', { src: el.dataset.src || 'one:' + id, id }); break;
    case 'topic': App.exploreTopic = el.dataset.k; render(true); break;
    case 'stab': App.searchTab = el.dataset.k; $$('.segs button').forEach((b) => b.classList.toggle('on', b.dataset.k === App.searchTab)); $('#sres').innerHTML = searchResults(App.q); break;
    case 'rmRecent': S.recent = S.recent.filter((x) => x !== el.dataset.q); save(); $('#sres').innerHTML = searchResults(App.q); break;
    case 'clearRecent': S.recent = []; save(); $('#sres').innerHTML = searchResults(App.q); break;
    case 'reelMute': App.reelsMuted = !App.reelsMuted; el.innerHTML = icon(App.reelsMuted ? 'volume-x' : 'volume-2', 25); toast(App.reelsMuted ? t('voiceOff') : t('voiceOn'), 1400);
      if (App.reelsMuted) Voice.stop(); else { const p = S.posts.find((x) => x.id === App.reelOn); if (p && p.text) Voice.speak(p.text, charById(p.author), 'reel' + p.id); } break;
    case 'reelCap': App.expanded['rc' + id] = !App.expanded['rc' + id]; el.classList.toggle('open'); break;
    case 'hideSugg': S.hiddenSugg.push(id); save(); { const card = el.closest('.sg'); if (card) card.remove(); } break;

    /* post menu */
    case 'pmArchive': { const p = P(); p.archived = !p.archived; save(); closeSheet(); toast(p.archived ? t('archived') : t('restored')); render(true); break; }
    case 'pmHideLikes': { const p = P(); p.hideLikes = !p.hideLikes; save(); closeSheet(); patchPost(id); break; }
    case 'pmComments': { const p = P(); p.noComments = !p.noComments; save(); closeSheet(); render(true); break; }
    case 'pmEdit': { const p = P(); closeSheet(true); sheet(`<div class="form"><label>${t('editCaption')}</label><textarea class="field" id="edCap" rows="4" dir="auto">${esc(p.text)}</textarea><button class="btn accent wide" data-act="pmEditSave" data-id="${id}">${t('done')}</button></div>`); break; }
    case 'pmEditSave': { const p = P(); p.text = $('#edCap').value.trim(); save(); closeSheet(); render(true); break; }
    case 'pmDelete': closeSheet(true); if (await ask(t('confirmDeletePost'), t('deletePostSub'), t('del'))) { const p = P(); (p.media || []).forEach((m) => Media.drop(m)); S.posts = S.posts.filter((x) => x.id !== id); S.notifs = S.notifs.filter((n) => n.post !== id); save(); if (cur().v === 'post' || (cur().v === 'list' && String(cur().p.src).startsWith('one'))) back(); else render(true); } break;
    case 'pmCopy': closeSheet(); copyText(postLink(P())); break;
    case 'pmCopyCap': closeSheet(); copyText(P().text || ''); break;
    case 'pmPin': { const p = P(); if (!p) break; if (p.pinned) delete p.pinned; else { const pins = S.posts.filter((x) => x.author === 'me' && x.pinned).sort((a, b) => a.pinned - b.pinned); if (pins.length >= 3) delete pins[0].pinned; p.pinned = Date.now(); } save(); closeSheet(); toast(p.pinned ? t('pinned') : t('unpinned'), 1400); render(true); break; }
    case 'pmMute': { const on = !S.muted.includes(id); S.muted = on ? S.muted.concat(id) : S.muted.filter((x) => x !== id); save(); closeSheet(); toast((on ? t('mutedT') : t('unmutedT')).replace('{u}', handleOf(id)), 1800); if (cur().v === 'home') render(true); break; }
    case 'pmFav': { const c = charById(id); c.fav = !c.fav; save(); closeSheet(); toast(c.fav ? t('addedFav') : t('removedFav'), 1400); break; }
    case 'pmUnfollow': closeSheet(true); toggleFollow(id); break;
    case 'pmFollow': closeSheet(); toggleFollow(id); break;
    case 'pmAbout': closeSheet(true); aboutAccount(id); break;
    case 'pmHide': { const p = P(); p.hidden = true; save(); closeSheet(); const pc = $('#p-' + id); if (pc) pc.outerHTML = `<div class="hiddenpost">${icon('eye-off', 20)}<span>${t('postHidden')}</span><button class="link" data-act="pmUnhide" data-id="${id}">${t('undo')}</button></div>`; break; }
    case 'pmUnhide': { const p = P(); p.hidden = false; save(); const h = el.closest('.hiddenpost'); if (h) h.outerHTML = postCard(p); break; }
    case 'pmReport': closeSheet(); toast(t('thanksReport')); break;
    case 'pmInsights': { const p = P(); closeSheet(true); const likes = p.likers.length + (p.likedByMe ? 1 : 0), cm = p.comments.filter((c) => c.author !== 'me').length;
      const reach = Math.max(likes * 3 + cm * 5 + 4, S.followsMe.length + likes), shares = Math.round(likes / 4), saves = Math.round(likes / 3), visits = Math.round(likes / 2) + cm;
      const fromF = Math.min(100, Math.round((S.followsMe.length / Math.max(1, reach)) * 100));
      sheet(`<div class="sh-h"><b>${t('insights')}</b></div><div class="ins"><div class="ins-top">${[['heart', likes], ['message-circle', cm], ['send', shares], ['bookmark', saves]].map(([ic, n]) => `<span>${icon(ic, 22)}<b>${fmtN(n)}</b></span>`).join('')}</div>
        <div class="ins-row"><span>${t('accountsReached')}</span><b>${fmtN(reach)}</b></div><div class="ins-bar"><i style="width:${fromF}%"></i></div><div class="ins-leg"><small>${t('followersLc')} ${fromF}%</small><small>${t('nonFollowers')} ${100 - fromF}%</small></div>
        <div class="ins-row"><span>${t('profileVisits')}</span><b>${fmtN(visits)}</b></div><div class="ins-row"><span>${t('follows')}</span><b>${fmtN(Math.round(cm / 3))}</b></div></div>`); break; }
    case 'likers': { const p = P(); if (!p || (p.hideLikes && p.author !== 'me') || !p.likers.length) break; sheet(`<div class="sh-h"><b>${t('likesT')}</b></div><div class="list">${(p.likedByMe ? ['me'] : []).concat(p.likers.slice().reverse()).map((x) => personRow(x, nameOf(x))).join('')}${p.likes > p.likers.length ? `<p class="muted pad center">${t('andMore').replace('{n}', fmtN(p.likes - p.likers.length))}</p>` : ''}</div>`, null, { cls: 'tall' }); break; }

    /* comments */
    case 'likeC': { const p = P(el.dataset.post); const c = p && p.comments.find((x) => x.id === id); if (c) { c.likedByMe = !c.likedByMe; save(); el.classList.toggle('on', c.likedByMe); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } break; }
    case 'reply': { const p = P(el.dataset.post); const c = p && p.comments.find((x) => x.id === id); if (c) { App.replyTo = { cid: c.id, who: c.author }; renderBar('comment'); const ta = $('#msg'); ta.value = c.author !== 'me' ? '@' + handleOf(c.author) + ' ' : ''; ta.focus(); } break; }
    case 'cancelReply': App.replyTo = null; renderBar('comment'); break;
    case 'toggleReplies': App.expanded['r' + id] = !App.expanded['r' + id]; { const p = P(cur().p.id); $('#cmts').innerHTML = commentsHTML(p); } break;
    case 'delC': { const p = P(el.dataset.post); if (!p) break; if (!(await ask(t('deleteComment'), '', t('del')))) break; p.comments = p.comments.filter((c) => c.id !== id && c.parent !== id); save(); $('#cmts').innerHTML = commentsHTML(p); patchPost(p.id); break; }
    case 'emoji': { const ta = $('#msg'); ta.value += el.dataset.e; ta.focus(); $('#bar').classList.add('typing'); break; }
    case 'mentionPick': { const ta = $('#msg'); const pos = ta.selectionStart; const before = ta.value.slice(0, pos).replace(/@([A-Za-z0-9._]*)$/, '@' + el.dataset.h + ' '); ta.value = before + ta.value.slice(pos); ta.focus(); $('#mention').classList.add('hidden'); break; }
    case 'send': {
      const ta = $('#msg'); const text = ta.value.trim(); if (!text) return;
      ta.value = ''; ta.style.height = ''; $('#bar').classList.remove('typing'); const pop = $('#mention'); if (pop) pop.classList.add('hidden');
      if (el.dataset.kind === 'dm') sendDM(text); else if (el.dataset.kind === 'group') sendGroup(text); else sendComment(text);
      break;
    }

    /* people */
    case 'follow': toggleFollow(id); break;
    case 'dm': closeSheet(true); if (Story.open) Story.close(); openDM(id); break;
    case 'follows': if (el.dataset.replace) { nav.stack[nav.stack.length - 1] = { v: 'follows', p: { id, tab: el.dataset.tab } }; render(true); } else go('follows', { id, tab: el.dataset.tab }); break;
    case 'removeFollower': closeSheet(true); if (await ask(t('removeFollowerQ'), t('removeFollowerSub'), t('remove'))) { S.followsMe = S.followsMe.filter((x) => x !== id); save(); render(true); } break;
    case 'similar': App.showSugg[id] = !App.showSugg[id]; render(true); break;
    case 'ptab': App.profTab[id] = el.dataset.k; { const sc = $('#view').scrollTop; render(true); $('#view').scrollTop = sc; } break;
    case 'pgrid': { const pt = $('.ptabs'); if (pt) $('#view').scrollTo({ top: pt.offsetTop - 60, behavior: 'smooth' }); break; }
    case 'charMenu': charMenu(id); break;
    case 'copyProfile': closeSheet(); copyText(`https://sada.app/${handleOf(id)}`); break;
    case 'shareProfile': qrSheet(); break;
    case 'reqOk': S.requests = S.requests.filter((x) => x !== id); if (!S.followsMe.includes(id)) S.followsMe.push(id); notify('follow', id); S.notifs[0].read = true; save(); render(); updateBadges(); break;
    case 'reqNo': S.requests = S.requests.filter((x) => x !== id); save(); render(); break;
    case 'notif': { const n = S.notifs.find((x) => x.id === id); if (n) openNotif(n); break; }
    case 'accountSheet': sheet(`<div class="menu"><div class="mrow on">${avatar('me', 44, { ring: false })}<span><b dir="ltr">${esc(S.me.handle)}</b></span>${icon('circle-check', 22)}</div>${menuRow('go', 'square-pen', t('editProfile'), 'data-v="editProfile"')}${menuRow('go', 'settings', t('settings'), 'data-v="settings"')}</div>`); break;
    case 'createMenu': sheet(`<div class="sh-h"><b>${t('create')}</b></div><div class="menu">${menuRow('crNew', 'grid-3x3', t('post'), 'data-m="post"')}${menuRow('crNew', 'circle-plus', t('story'), 'data-m="story"')}${menuRow('newHighlight', 'heart', t('storyHighlight'))}${menuRow('newChar', 'user-plus', t('createChar'))}</div>`); break;
    case 'crNew': closeSheet(true); startCreate(el.dataset.m); break;

    /* stories */
    case 'storyOpen': Story.openUser(id); break;
    case 'liveOpen': Live.open(id); break;
    case 'liveClose': Live.close(); break;
    case 'liveHeart': for (let k = 0; k < 3; k++) setTimeout(() => Live.heart(true), k * 120); break;
    case 'liveSend': Live.send(); break;
    case 'liveProfile': Live.close(); go('char', { id }); break;
    case 'callStart': Call.open(id, !!el.dataset.video); break;
    case 'callEnd': Call.end(); break;
    case 'callSay': Call.say(); break;
    case 'callSpk': Call.spk = !Call.spk; if (!Call.spk) Voice.stop(); Call.draw(); break;
    case 'callMute': Call.mic = !Call.mic; Call.draw(); break;
    case 'callVid': Call.video = !Call.video; Call.draw(); break;
    case 'bannerOpen': Banner.hide(); closeSheet(true); if (Story.open) Story.close(); Live.close(); openDM(id); break;
    case 'block': toggleBlock(id); break;
    case 'showTags': el.closest('.pc-m').classList.toggle('tags-on'); break;
    case 'crStPoll': syncCreate(); pollSheet(); break;
    case 'pollOk': { const q = $('#pq').value.trim(), a = $('#pa').value.trim() || t('yes'), b = $('#pb').value.trim() || t('no'); if (!q) { $('#pq').focus(); break; } App.create.poll = { q, a, b }; closeSheet(); render(true); break; }
    case 'pollRm': delete App.create.poll; closeSheet(); render(true); break;
    case 'newStory': startCreate('story', { pickNow: true }); break;
    case 'stClose': Story.close(); break;
    case 'stProfile': { const o = Story.owner; Story.close(); if (o === 'me') tab('profile'); else go('char', { id: o }); break; }
    case 'stPost': { const it = Story.cur(); Story.close(); if (it && it.post) go('list', { src: 'one:' + it.post, id: it.post }); break; }
    case 'stLike': Story.like(); break;
    case 'stSend': Story.reply(); break;
    case 'stViewers': storyViewersSheet(); break;
    case 'stMsgTo': closeSheet(true); Story.close(); openDM(id); break;
    case 'stHighlight': highlightSheet(); break;
    case 'stDelete': { Story.paused = true; if (!(await ask(t('deleteStory'), '', t('del')))) { Story.paused = false; break; } const it = Story.cur(); S.myStories = S.myStories.filter((s) => s.id !== it.id); save(); Story.close(); break; }
    case 'hlAdd': {
      const it = Story.cur(), st = it && S.myStories.find((s) => s.id === it.id); if (!st) break;
      let h = S.highlights.find((x) => x.id === id);
      if (id === 'new') { const name = (prompt(t('highlightName'), t('highlights')) || '').trim(); if (!name) break; h = { id: uid(), title: name.slice(0, 15), items: [] }; S.highlights.push(h); }
      if (!h.items.includes(st.media)) h.items.push(st.media); save(); closeSheet(); toast(t('addedHighlight')); Story.paused = false; break;
    }
    case 'hlOpen': { const h = S.highlights.find((x) => x.id === id); if (h && h.items.length) Story.openItems('me', h.items.map((m, k) => ({ id: h.id + k, src: Media.url(m), at: Date.now() })), { title: h.title }); else toast(t('emptyHighlight')); break; }
    case 'hlChar': {
      const c = charById(id), k = +el.dataset.k, photos = S.posts.filter((p) => p.author === id && hasPhoto(p));
      if (!photos.length) { toast(t('nothingHere')); break; }
      const items = [0, 1, 2, 3].map((j) => photos[(k * 3 + j) % photos.length]).filter((p, i, arr) => arr.indexOf(p) === i).map((p) => ({ id: 'h' + p.id, src: postPhotos(p)[0], at: p.at, post: p.id }));
      Story.openItems(id, items, { title: c.highlights[k][0] }); break;
    }
    case 'newHighlight': closeSheet(true); if (!S.myStories.length) { toast(t('needStoriesFirst')); break; } go('archive'); toast(t('pickStoryHint'), 3500); break;
    case 'archTab': App.archTab = el.dataset.k; render(true); break;
    case 'archOpen': { const st = S.myStories.find((s) => s.id === id); if (st) Story.openItems('me', [{ id: st.id, src: Media.url(st.media), text: st.text, at: st.at, filter: st.filter }], { mode: 'archive' }); break; }

    /* create */
    case 'crClose': {
      const c = App.create, dirty = c && (c.media.length || c.text);
      if (dirty && c.mode === 'post') { const r = await ask3(t('saveDraftQ'), t('saveDraftSub'), t('saveDraft'), t('discard'), t('keepEditing')); if (!r) break; if (r === true) await saveDraft(c); }
      else if (dirty && !(await ask(t('discardQ'), t('discardSub'), t('discard')))) break;
      App.create = null; back(); break;
    }
    case 'crDraft': openDraft(id); break;
    case 'crDraftDel': { e.stopPropagation(); const d = S.drafts.find((x) => x.id === id); if (!d || !(await ask(t('delDraftQ'), '', t('del')))) break; d.media.forEach((m) => Media.drop(m)); S.drafts = S.drafts.filter((x) => x !== d); save(); render(true); break; }
    case 'crMode': syncCreate(); App.create.mode = el.dataset.m; if (App.create.mode === 'story') App.create.media = App.create.media.slice(0, 1); App.create.sel = 0; render(true); break;
    case 'crPick': createPick(); break;
    case 'crSel': App.create.sel = +el.dataset.k; render(true); break;
    case 'crRm': e.stopPropagation(); App.create.media.splice(+el.dataset.k, 1); App.create.sel = 0; render(true); break;
    case 'crAspect': { const order = ['4:5', '1:1', 'orig']; App.create.aspect = order[(order.indexOf(App.create.aspect) + 1) % 3]; render(true); break; }
    case 'crAI': setStep('ai'); break;
    case 'crText': setStep('text'); break;
    case 'crStep': setStep(el.dataset.s); break;
    case 'crEdit': if (App.create.media.length) setStep('edit'); else toast(t('choosePhotos')); break;
    case 'crStory': if (App.create.media.length) setStep('story'); else toast(t('choosePhotos')); break;
    case 'crDetails': setStep('details'); break;
    case 'crFilter': App.create.filter = el.dataset.k; $$('.filters button').forEach((b) => b.classList.toggle('on', b.dataset.k === App.create.filter)); { const im = $('.cr-prev img'); if (im) im.className = App.create.filter !== 'normal' ? 'f-' + App.create.filter : ''; const cv = $('#adjCv'); if (cv) cv.className = 'adj-cv' + (cv.classList.contains('hidden') ? ' hidden' : '') + (App.create.filter !== 'normal' ? ' f-' + App.create.filter : ''); } break;
    case 'crBg': syncCreate(); App.create.bg = +el.dataset.k; render(true); break;
    case 'crTextNext': syncCreate(); if (!App.create.text.trim()) { toast(t('writeSomething')); break; } App.create.media = []; setStep('details'); break;
    case 'crTag': tagSheet(); break;
    case 'crTagT': { const c = App.create, i = c.tags.indexOf(id); if (i >= 0) c.tags.splice(i, 1); else c.tags.push(id); el.classList.toggle('on', i < 0); break; }
    case 'crShare': sharePost(); break;
    case 'crStText': { const b = $('.cr-st-txt'); b.classList.remove('hidden'); App.create.stTxtOn = true; const cl = $('.st-cols'); if (cl) cl.classList.remove('hidden'); $('#stT').focus(); break; }
    case 'crStFilter': { const c = App.create, order = FILTERS.map((f) => f[0]); c.filter = order[(order.indexOf(c.filter) + 1) % order.length]; syncCreate(); const im = $('.cr-st > img'); if (im) im.className = c.filter !== 'normal' ? 'f-' + c.filter : ''; toast(t('f_' + c.filter) === 'f_' + c.filter ? FILTERS.find((f) => f[0] === c.filter)[1] : t('f_' + c.filter), 900); break; }
    case 'crStShare': { const cf = !!el.dataset.cf; if (cf && !S.closeFriends.length) { toast(t('cfPickFirst'), 2000); go('closeFriends'); break; } shareStory(cf); break; }
    case 'cfT': { const on = !S.closeFriends.includes(id); S.closeFriends = on ? S.closeFriends.concat(id) : S.closeFriends.filter((x) => x !== id); save(); el.classList.toggle('on', on); const n = $('#cfN'); if (n) n.textContent = S.closeFriends.length; break; }
    case 'aiIdea': { const ta = $('#aiP'); ta.value = el.dataset.q; App.create.aiPrompt = el.dataset.q; break; }
    case 'aiGen': aiGenerate(); break;
    case 'aiUse': aiUse(); break;

    /* share sheet */
    case 'shPick': { const s = App.shareSel; if (s.has(id)) s.delete(id); else s.add(id); el.classList.toggle('on', s.has(id)); $('#shSend').classList.toggle('hidden', !s.size); $('#shActs').classList.toggle('hidden', !!s.size); $('[data-act="shSend"]').textContent = s.size > 1 ? t('sendSeparately') : t('send'); break; }
    case 'shSend': {
      const msg = val('shMsg'), pid = App.sharePost, p = P(pid);
      App.shareSel.forEach((cid) => {
        (S.dms[cid] = S.dms[cid] || []).push({ id: uid(), from: 'me', kind: 'post', postId: pid, text: msg, at: Date.now() });
        S.queue.push({ at: sec(5, 60), kind: 'dmreply', who: cid, hint: `The human just shared a post with you, by @${p ? handleOf(p.author) : '?'}: "${p ? (p.text || '').slice(0, 160) : ''}"${msg ? ' and wrote: "' + msg + '"' : ''}. React to it naturally.` });
      });
      save(); closeSheet(); toast(t('sent')); break;
    }
    case 'shStory': { const p = P(App.sharePost); closeSheet(); const src0 = p && postPhotos(p)[0], src = src0 && Gen.isGen(src0) ? Gen.mem[src0] : src0; if (!src) { toast(t('nothingHere')); break; } toast(t('loading')); const data = await cropToAspect(src, 9 / 16, 1080); await addMyStory(data, p.author === 'me' ? '' : '@' + handleOf(p.author)); toast(t('storyShared')); if (cur().v === 'home') render(); break; }
    case 'shCopy': closeSheet(); copyText(postLink(P(App.sharePost))); break;
    case 'shNative': { const p = P(App.sharePost); closeSheet(); if (navigator.share) navigator.share({ text: (p.text || '') + '\n' + postLink(p) }).catch(() => {}); else copyText((p.text || '') + '\n' + postLink(p)); break; }

    /* messages */
    case 'newMsg': sheet(`<div class="sh-h"><b>${t('newMessage')}</b></div><label class="sbox in">${icon('search', 16)}<input id="nmq" type="search" placeholder="${t('search')}" autocapitalize="off"></label>${menuRow('grpNew', 'users', t('ch_createGroup'))}<div class="list" id="nml">${S.chars.map((c) => `<button class="prow" data-act="dm" data-id="${c.id}" data-q="${esc((c.name + ' ' + c.handle).toLowerCase())}">${avatar(c.id, 44, { ring: false })}<span class="prow-b"><b>${esc(c.name)}</b><small dir="ltr">${esc(c.handle)}</small></span></button>`).join('')}</div>`, (box) => { const q = $('#nmq', box); q.addEventListener('input', () => { const v = q.value.toLowerCase(); $$('#nml .prow', box).forEach((r) => { r.style.display = r.dataset.q.includes(v) ? '' : 'none'; }); }); }, { cls: 'tall' }); break;
    case 'myNote': { const v = prompt(t('noteAsk'), S.me.note || ''); if (v === null) break; S.me.note = v.trim().slice(0, 60); save(); render(); if (S.me.note) toast(t('noteShared')); break; }
    case 'dmPhoto': pickPhoto(async (src) => { const ref = await Media.put(await shrinkDataURL(src, 1280) || src); sendDM('', { kind: 'photo', media: ref }); }); break;
    case 'dmHeart': sendDM('❤️'); break;
    case 'say': { const cid = id, mid = el.dataset.mid, m = (S.dms[cid] || []).find((x) => (x.id || '') === mid) || (S.dms[cid] || [])[+String(mid).replace(cid, '')]; closeSheet(true); if (m) Voice.speak(m.text, charById(cid), mid); break; }
    case 'vtxt': App.expanded['v' + el.dataset.mid] = !App.expanded['v' + el.dataset.mid]; render(); break;
    case 'viewImg': pvOpen([el.dataset.src], 0, { name: cur().v === 'dm' ? handleOf(cur().p.id) : 'sada' }); break;
    case 'reactMsg': reactMsg(+el.dataset.k, el.dataset.e); break;
    case 'dmReplyTo': { const m = (S.dms[cur().p.id] || [])[+el.dataset.k]; closeSheet(); App.dmReply = m; renderBar('dm'); $('#msg').focus(); break; }
    case 'cancelDmReply': App.dmReply = null; renderBar('dm'); break;
    case 'copyMsg': { const m = (S.dms[cur().p.id] || [])[+el.dataset.k]; closeSheet(); copyText(m.text || ''); break; }
    case 'unsend': { const arr = S.dms[cur().p.id] || []; arr.splice(+el.dataset.k, 1); save(); closeSheet(); render(); break; }

    /* settings */
    case 'openSaved': go('saved'); break;
    case 'openLiked': go('list', { src: 'liked' }); break;
    case 'setChip': {
      const k = el.dataset.k; S.settings[k] = el.dataset.v; save();
      if (k === 'theme') applyTheme();
      if (k === 'aiVoice') Voice.cache = {};
      $$(`[data-act="setChip"][data-k="${k}"]`).forEach((b) => b.classList.toggle('on', b.dataset.v === el.dataset.v));
      if (k === 'voiceMode') render(true);
      break;
    }
    case 'saveAI': S.settings.apiKey = val('sKey'); S.settings.model = val('sModel') || DEFAULT_MODEL; save(); toast(t('saved2')); back(); break;
    case 'vtest': Voice.speak(LANG === 'ar' ? 'هاي! هيك بيطلع صوتي لما أبعتلك رسالة صوتية 😊' : "Hey! This is how I sound when I send you a voice note.", S.chars[0], 'test'); break;
    case 'langSheet': sheet(`<div class="sh-h"><b>${t('language')}</b></div><div class="menu"><button class="mrow" data-act="lang" data-l="ar"><span>العربية</span>${LANG === 'ar' ? icon('check', 20) : ''}</button><button class="mrow" data-act="lang" data-l="en"><span>English</span>${LANG === 'en' ? icon('check', 20) : ''}</button></div>`); break;
    case 'lang': closeSheet(true); S.settings.lang = el.dataset.l; setLang(el.dataset.l); save(); render(true); break;
    case 'export': {
      const data = 'data:application/json;base64,' + btoa(unescape(encodeURIComponent(JSON.stringify({ ...S, settings: { ...S.settings, apiKey: '' } }, null, 1))));
      Native.share([{ name: 'sada-export.json', mime: 'application/json', data }]); break;
    }
    case 'about': sheet(`<div class="about"><div class="ob-logo sm">${t('app')}</div><p class="muted">${t('aboutApp')}</p><p class="muted small">${S.chars.length} ${t('characters')} · ${S.posts.length} ${t('postsLc')}</p></div>`); break;
    case 'reset': if (await ask(t('resetAll'), t('confirmReset'), t('del'))) { await Store.del('state'); S = freshState(); nav.stack = [{ v: 'onboard', p: {} }]; App.form = {}; addStarter(); render(true); } break;
    case 'pickAvatar': pickPhoto(async (src) => { syncProfileFields(); S.me.avatar = await Media.put(await cropToAspect(src, 1, 640)); save(); render(true); }); break;
    case 'saveProfile': {
      syncProfileFields(); if (!S.me.name || !S.me.handle) { toast(t('nameRequired')); break; }
      save(); toast(t('saved2')); back(); break;
    }
    case 'newChar': closeSheet(true); App.form = { emoji: '🙂', color: pick(COLORS), lang: 'en', topic: 'fun' }; go('createChar'); break;
    case 'color': App.form.color = el.dataset.c; $$('.swatch').forEach((b) => b.classList.toggle('on', b === el)); $('#view .av').style.background = el.dataset.c; break;
    case 'clang': App.form.lang = el.dataset.l; $$('[data-act="clang"]').forEach((b) => b.classList.toggle('on', b === el)); break;
    case 'ctopic': App.form.topic = el.dataset.k; $$('[data-act="ctopic"]').forEach((b) => b.classList.toggle('on', b === el)); break;
    case 'saveChar': {
      const name = val('cName'), handle = cleanHandle(val('cHandle'));
      if (!name || !handle) { toast(t('nameRequired')); break; }
      if (charByHandle(handle)) { toast(t('handleTaken')); break; }
      const c = { id: 'c-' + uid(), name, handle, bio: val('cBio'), personality: val('cPers') || 'friendly and casual', look: val('cLook'), category: val('cCat'), topic: App.form.topic, emoji: val('cEmoji') || App.form.emoji, color: App.form.color, lang: App.form.lang, seed: randi(1, 99999), notes: [], highlights: [] };
      S.chars.push(c); S.followsByMe.push(c.id); save(); toast(t('created'));
      nav.stack.pop(); go('char', { id: c.id });
      if (S.settings.apiKey) Engine.generateFeed(1, [c]).then(() => { if (cur().v === 'char' && cur().p.id === c.id) render(); }).catch(() => {});
      break;
    }
    case 'delChar': closeSheet(true); if (await ask(t('confirmDeleteChar'), '', t('del'))) {
      S.chars = S.chars.filter((c) => c.id !== id); S.posts = S.posts.filter((p) => p.author !== id); S.followsByMe = S.followsByMe.filter((x) => x !== id); S.followsMe = S.followsMe.filter((x) => x !== id);
      delete S.dms[id]; delete S.stories[id]; if (SEED_CHARACTERS.some((c) => c.id === id)) S.deletedSeeds.push(id); save();
      if (cur().v === 'char') back(); else render(true);
    } break;

    /* onboarding */
    case 'obNext': {
      const st = App.form.ob || 0;
      if (st === 1) { syncProfileFields(); if (!S.me.name || !S.me.handle) { toast(t('nameRequired')); break; } save(); }
      App.form.ob = st + 1; App.anim = 'in-push'; render(true); break;
    }
    case 'obBack': syncProfileFields(); App.form.ob = Math.max(0, (App.form.ob || 0) - 1); App.anim = 'in-pop'; render(true); break;
    case 'obDone': {
      if (!el.dataset.skip) S.settings.apiKey = val('fKey');
      S.onboarded = true; save(); nav.stack = [{ v: 'home', p: {} }]; App.anim = 'in-r'; render(true);
      toast(t('welcomeToast').replace('{n}', S.me.name));
      if (S.settings.apiKey) refreshFeed(4, { quiet: true }).then(() => { if (cur().v === 'home') { App.feedN = 0; render(true); } });
      setTimeout(() => { S.queue.push({ at: sec(20, 90), kind: 'dmstart', who: pick(S.followsMe) || S.chars[0].id }); save(); }, 500);
      break;
    }
    case 'a2hsOk': S.a2hsDone = true; save(); closeSheet(); break;
    default: if (ACTS[a]) await ACTS[a](el, id, e); break;
  }
});
function syncProfileFields() {
  const m = S.me;
  if ($('#fName')) m.name = val('fName');
  if ($('#fHandle')) m.handle = cleanHandle(val('fHandle'));
  if ($('#fBio')) m.bio = val('fBio');
  if ($('#fInterests')) m.interests = val('fInterests');
  if ($('#fLink')) m.link = val('fLink');
  if ($('#fEmoji')) m.emoji = val('fEmoji') || '🙂';
}

/* favourites feed */
V.favs = () => {
  const favs = new Set(S.chars.filter((c) => c.fav).map((c) => c.id));
  const list = S.posts.filter((p) => favs.has(p.author) && !p.hidden).sort((a, b) => b.at - a.at);
  return { head: head(t('favorites')), html: list.length ? list.slice(0, 60).map((p) => postCard(p)).join('') : empty('star', t('noFavs')) };
};
