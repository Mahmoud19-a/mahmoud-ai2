'use strict';
/* The main screens: home feed, explore, search, reels, comments, profiles, notifications, messages. */
const V = {};
const badge = (k) => `<span class="badge hidden" data-badge="${k}"></span>`;
const followBtn = (id, cls = '') => isFollowing(id)
  ? `<button class="btn ${cls}" data-act="follow" data-id="${id}">${t('following')}</button>`
  : `<button class="btn accent ${cls}" data-act="follow" data-id="${id}">${S.followsMe.includes(id) ? t('followBack') : t('follow')}</button>`;
const empty = (ic, title, sub = '', btn = '') => `<div class="empty"><span class="empty-ic">${icon(ic, 40, 1.4)}</span><h3>${title}</h3>${sub ? `<p>${sub}</p>` : ''}${btn}</div>`;
const spinner = () => `<span class="spin">${icon('refresh-cw', 22)}</span>`;

/* ---------- home ---------- */
function feedPosts() {
  return S.posts.filter((p) => !p.hidden && !p.archived && (p.author === 'me' || (isFollowing(p.author) && !S.muted.includes(p.author) && !isBlocked(p.author)))).sort((a, b) => b.at - a.at);
}
function storiesRow() {
  const mine = storyItems('me').length;
  const me = `<button class="st" data-act="${mine ? 'storyOpen' : 'newStory'}" data-id="me"><span class="st-av">${avatar('me', 64, { ring: mine ? storyRing('me') || 'seen' : 'none' })}${mine ? '' : `<i class="st-plus">${icon('plus', 14, 3)}</i>`}</span><small>${t('yourStory')}</small></button>`;
  const lv = liveNow(), live = lv ? `<button class="st" data-act="liveOpen" data-id="${lv}"><span class="st-av">${avatar(lv, 64, { ring: 'live' })}<i class="st-live">${t('live')}</i></span><small dir="ltr">${esc(handleOf(lv))}</small></button>` : '';
  return `<div class="stories">${me}${live}${storyUsers().map((id) => `<button class="st" data-act="storyOpen" data-id="${id}"><span class="st-av">${avatar(id, 64)}</span><small dir="ltr">${esc(handleOf(id))}</small></button>`).join('')}</div>`;
}
function suggestions(where = 'feed') {
  const list = S.chars.filter((c) => !isFollowing(c.id) && !S.hiddenSugg.includes(c.id) && !isBlocked(c.id)).slice(0, 12);
  if (!list.length) return '';
  return `<section class="sugg"><div class="sec-h"><b>${t('suggested')}</b><button class="link" data-act="go" data-v="discover">${t('seeAll')}</button></div>
    <div class="sugg-row">${list.map((c) => `<div class="sg"><button class="sg-x" data-act="hideSugg" data-id="${c.id}" aria-label="x">${icon('x', 16)}</button>
      <button data-act="char" data-id="${c.id}">${avatar(c.id, 86, { ring: false })}</button><b dir="ltr">${esc(c.handle)}${tick(c.id)}</b><small>${S.followsMe.includes(c.id) ? t('followsYou') : esc(c.category || t('suggestedForYou'))}</small>
      ${followBtn(c.id, 'sm wide')}</div>`).join('')}</div></section>`;
}
const PAGE = 6;
function feedChunk(posts, base = 0) {
  let html = '';
  posts.forEach((p, k) => {
    const i = base + k;
    if (!App.caught && Date.now() - p.at > 2 * DAY && i > 0) { App.caught = true; html += `<div class="caught"><span class="caught-ic">${icon('circle-check', 44, 1.4)}</span><h3>${t('caughtUp')}</h3><p>${t('caughtSub')}</p></div><div class="sec-h older"><b>${t('olderPosts')}</b></div>`; }
    html += postCard(p);
    if (i === 2 && where0()) html += suggestions();
  });
  return html;
}
/* next posts for infinite scroll: older ones below the last card first, then anything new that is not on screen yet (never a repeat) */
function feedNext() {
  const box = $('#feed'); if (!box) return [];
  const cards = box.querySelectorAll('.pc'), have = new Set([...cards].map((e) => e.dataset.pid));
  const list = feedPosts(), last = cards.length ? cards[cards.length - 1].dataset.pid : null;
  const idx = last ? list.findIndex((p) => String(p.id) === last) : -1;
  const older = list.slice(idx + 1).filter((p) => !have.has(String(p.id)));
  return (older.length ? older : list.filter((p) => !have.has(String(p.id)))).slice(0, PAGE);
}
const where0 = () => S.chars.some((c) => !isFollowing(c.id) && !S.hiddenSugg.includes(c.id));
function moreHTML(done = !feedNext().length) {
  if (!done || S.settings.apiKey) return `<div id="more" class="more">${spinner()}</div>`;
  return `<div id="more" class="more end"><p>${t('noMoreKey')}</p><button class="btn sm" data-act="go" data-v="setAI">${t('addKey')}</button></div>`;
}
function appendFeed() {
  const box = $('#feed'); if (!box) return;
  const next = feedNext(), n0 = box.querySelectorAll('.pc').length;
  if (next.length) box.insertAdjacentHTML('beforeend', feedChunk(next, n0));
  App.feedN = n0 + next.length;
  const m = $('#more'); if (m) m.outerHTML = moreHTML();
  watchMore();
}
V.home = (p) => {
  App.caught = false; App.feedN = Math.max(PAGE, App.feedN || 0);
  const head = `<div class="hd home"><button class="logo" data-act="logoMenu">${t('app')}${icon('chevron-down', 16, 2.4)}</button><div class="hd-r">
    <button class="ib" data-act="go" data-v="notifs" aria-label="${t('notifs')}">${icon('heart', 26)}${badge('notifs')}</button>
    <button class="ib" data-act="go" data-v="dms" aria-label="${t('messages')}">${icon('send', 25)}${badge('dms')}</button></div></div>`;
  const list = feedPosts();
  const posting = App.posting ? `<div class="posting">${App.posting.thumb ? `<img src="${App.posting.thumb}" alt="">` : ''}<span>${t('posting')}</span><i class="pbar"></i></div>` : '';
  const html = `<div id="ptr" class="ptr">${icon('refresh-cw', 22)}</div>${storiesRow()}${posting}<div id="feed">${list.length ? feedChunk(list.slice(0, App.feedN)) : ''}</div>
    ${list.length ? moreHTML(App.feedN >= list.length) : empty('camera', t('welcomeFeed'), t('welcomeFeedSub'), S.settings.apiKey ? `<button class="btn accent" data-act="refresh">${icon('sparkles', 18)}${t('refresh')}</button>` : `<button class="btn accent" data-act="go" data-v="setAI">${t('addKey')}</button>`)}`;
  return { head, html };
};

/* ---------- discover people ---------- */
V.discover = () => ({
  head: head(t('discoverPeople')),
  html: `<div class="list">${S.chars.filter((c) => !isFollowing(c.id) && !isBlocked(c.id)).concat(S.chars.filter((c) => isFollowing(c.id))).map((c) => personRow(c.id, S.followsMe.includes(c.id) ? t('followsYou') : c.category || c.name)).join('')}</div>`,
});
function personRow(id, sub, right) {
  return `<div class="prow"><button data-act="char" data-id="${id}">${avatar(id, 52)}</button><button class="prow-b" data-act="char" data-id="${id}"><b dir="ltr">${esc(handleOf(id))}${tick(id)}</b><small>${esc(sub || nameOf(id))}</small></button>${right === undefined ? (id === 'me' ? '' : followBtn(id, 'sm')) : right}</div>`;
}

/* ---------- explore ---------- */
function explorePosts(topic = App.exploreTopic) {
  const list = S.posts.filter((p) => p.author !== 'me' && !p.hidden && !S.muted.includes(p.author) && !isBlocked(p.author) && hasPhoto(p) && (topic === 'all' || (charById(p.author) || {}).topic === topic));
  const day = Math.floor(Date.now() / (6 * 3600000));
  return list.sort((a, b) => (hashN(a.id + day) % 1000) - (hashN(b.id + day) % 1000)).slice(0, 90);
}
function mosaic(posts, src) {
  // groups of 5: one tall tile + 4 small, alternating sides, like a magazine grid
  let html = '';
  for (let i = 0; i < posts.length; i += 5) {
    const g = posts.slice(i, i + 5), big = (i / 5) % 2 === 0 ? 'big-r' : 'big-l';
    html += `<div class="mos ${g.length === 5 ? big : ''}">${g.map((p, k) => cell(p, src, k === 0 && g.length === 5)).join('')}</div>`;
  }
  return html;
}
function cell(p, src, big = false) {
  const ph = postPhotos(p);
  return `<button class="cell ${big ? 'tall' : ''}" data-act="openList" data-src="${src}" data-id="${p.id}">${thumbImg(ph[0], p.filter && p.filter !== 'normal' ? 'f-' + p.filter : '')}${ph.length > 1 ? `<span class="cell-i">${icon('layout-grid', 16)}</span>` : big ? `<span class="cell-i">${icon('clapperboard', 16)}</span>` : ''}</button>`;
}
V.explore = () => {
  const head = `<div class="hd srch"><button class="sbox" data-act="go" data-v="search">${icon('search', 18)}<span>${t('search')}</span></button></div>`;
  const chips = ['all', ...TOPICS].map((k) => `<button class="chip ${App.exploreTopic === k ? 'on' : ''}" data-act="topic" data-k="${k}">${t('t_' + k)}</button>`).join('');
  const posts = explorePosts();
  return { head, html: `<div class="chips scroll">${chips}</div>${posts.length ? mosaic(posts, 'explore') : empty('compass', t('nothingHere'), t('exploreEmpty'))}` };
};

/* ---------- search ---------- */
function searchResults(q) {
  q = q.trim().replace(/^@/, '').toLowerCase();
  if (!q) {
    const rec = S.recent.map((r) => (r.startsWith('#') ? `<div class="prow"><button class="tagic" data-act="tag" data-q="${esc(r.slice(1))}">${icon('hash', 24)}</button><button class="prow-b" data-act="tag" data-q="${esc(r.slice(1))}"><b>${esc(r)}</b></button><button class="ib" data-act="rmRecent" data-q="${esc(r)}">${icon('x', 18)}</button></div>`
      : charByHandle(r) ? personRow(charByHandle(r).id, charByHandle(r).name, `<button class="ib" data-act="rmRecent" data-q="${esc(r)}">${icon('x', 18)}</button>`) : '')).join('');
    return (S.recent.length ? `<div class="sec-h"><b>${t('recent')}</b><button class="link" data-act="clearRecent">${t('clearAll')}</button></div>${rec}` : '')
      + `<div class="sec-h"><b>${t('suggested')}</b></div>${S.chars.slice(0, 12).map((c) => personRow(c.id, c.name + (c.category ? ' · ' + c.category : ''), '')).join('')}`;
  }
  if (App.searchTab === 'tags') {
    const tags = {};
    S.posts.forEach((p) => (p.text || '').replace(/#([\p{L}\p{N}_]{2,40})/gu, (m, h) => { if (h.toLowerCase().includes(q)) tags[h] = (tags[h] || 0) + 1; }));
    const list = Object.entries(tags).sort((a, b) => b[1] - a[1]).slice(0, 40);
    return list.length ? list.map(([h, n]) => `<div class="prow"><button class="tagic" data-act="tag" data-q="${esc(h)}">${icon('hash', 24)}</button><button class="prow-b" data-act="tag" data-q="${esc(h)}"><b>#${esc(h)}</b><small>${fmtN(n)} ${t(n === 1 ? 'post1Lc' : 'postsLc')}</small></button></div>`).join('')
      : `<button class="prow" data-act="tag" data-q="${esc(q)}"><span class="tagic">${icon('hash', 24)}</span><span class="prow-b"><b>#${esc(q)}</b></span></button>`;
  }
  if (App.searchTab === 'places') {
    const pl = {};
    S.posts.forEach((p) => { if (p.location && p.location.toLowerCase().includes(q)) pl[p.location] = (pl[p.location] || 0) + 1; });
    const list = Object.entries(pl).sort((a, b) => b[1] - a[1]);
    return list.length ? list.map(([h, n]) => `<button class="prow" data-act="place" data-q="${esc(h)}"><span class="tagic">${icon('map-pin', 22)}</span><span class="prow-b"><b>${esc(h)}</b><small>${fmtN(n)} ${t(n === 1 ? 'post1Lc' : 'postsLc')}</small></span></button>`).join('') : `<p class="muted pad">${t('noResults')}</p>`;
  }
  const people = S.chars.filter((c) => (c.handle + ' ' + c.name + ' ' + (c.category || '') + ' ' + c.bio).toLowerCase().includes(q));
  return people.length ? people.map((c) => personRow(c.id, c.name + (isFollowing(c.id) ? ' · ' + t('following') : ''), '')).join('') : `<p class="muted pad">${t('noResults')}</p>`;
}
V.search = () => ({
  head: `<div class="hd srch"><button class="ib flip" data-act="back">${icon('arrow-left', 24)}</button><label class="sbox on">${icon('search', 18)}<input id="q" type="search" data-keep="q" placeholder="${t('search')}" autocapitalize="off" autocorrect="off" value="${esc(App.q)}"></label></div>`,
  html: `<div class="segs">${['accounts', 'tags', 'places'].map((k) => `<button class="${App.searchTab === k ? 'on' : ''}" data-act="stab" data-k="${k}">${t(k)}</button>`).join('')}</div><div id="sres">${searchResults(App.q)}</div>`,
  after() {
    const q = $('#q'); if (!q) return;
    if (!App.q) setTimeout(() => q.focus(), 350);
    q.addEventListener('input', () => { App.q = q.value; $('#sres').innerHTML = searchResults(App.q); });
  },
});
function rememberSearch(s) { S.recent = [s, ...S.recent.filter((x) => x !== s)].slice(0, 15); save(); }
V.tag = ({ q, place }) => {
  const ql = String(q).toLowerCase();
  const posts = S.posts.filter((p) => !p.hidden && (place ? p.location === q : (p.text || '').toLowerCase().includes('#' + ql))).sort((a, b) => b.likes - a.likes);
  const top = posts[0], ph = top ? postPhotos(top)[0] : null;
  return {
    head: head(place ? esc(q) : '#' + esc(q)),
    html: `<div class="taghd"><span class="tagav">${ph ? img(ph) : icon(place ? 'map-pin' : 'hash', 34)}</span><div><b>${place ? esc(q) : '#' + esc(q)}</b><small>${fmtN(posts.length * 37 + (hashN(q) % 900))} ${t('postsLc')}</small></div></div>
      <div class="segs"><button class="on">${t('top')}</button><button disabled>${t('recentT')}</button></div>
      ${posts.length ? postGrid(posts, { src: (place ? 'place:' : 'tag:') + q }) : empty('hash', t('nothingHere'))}`,
  };
};

/* ---------- a scrolling list of posts (opened from a grid) ---------- */
function listSource(src) {
  const [k, ...rest] = String(src).split(':'); const v = rest.join(':');
  const own = (a) => S.posts.filter((p) => p.author === a && !p.archived).sort((x, y) => (y.pinned || 0) - (x.pinned || 0) || y.at - x.at);
  if (k === 'explore') return explorePosts();
  if (k === 'user') return own(v);
  if (k === 'me') return own('me');
  if (k === 'saved') return S.posts.filter((p) => p.saved).sort((a, b) => (b.savedAt || b.at) - (a.savedAt || a.at));
  if (k === 'coll') { const c = S.collections.find((x) => x.id === v); return c ? c.posts.map((id) => S.posts.find((p) => p.id === id)).filter(Boolean).reverse() : []; }
  if (k === 'liked') return S.posts.filter((p) => p.likedByMe).sort((a, b) => b.at - a.at);
  if (k === 'archived') return S.posts.filter((p) => p.archived && p.author === 'me');
  if (k === 'tagged') return taggedPosts(v);
  if (k === 'tag') return S.posts.filter((p) => (p.text || '').toLowerCase().includes('#' + v.toLowerCase())).sort((a, b) => b.likes - a.likes);
  if (k === 'place') return S.posts.filter((p) => p.location === v).sort((a, b) => b.likes - a.likes);
  return S.posts.filter((p) => p.id === v);
}
function taggedPosts(id) {
  const h = '@' + handleOf(id).toLowerCase();
  return S.posts.filter((p) => p.author !== id && ((p.tags || []).includes(id) || (p.text || '').toLowerCase().includes(h))).sort((a, b) => b.at - a.at);
}
/* ---------- saved collections ---------- */
function collCover(posts) {
  const ph = posts.slice(0, 4).map((p) => postPhotos(p)[0]).filter(Boolean);
  if (!ph.length) return `<span class="coll-c empty">${icon('bookmark', 30, 1.4)}</span>`;
  return `<span class="coll-c n${Math.min(ph.length, 4)}">${ph.slice(0, 4).map((s) => img(s)).join('')}</span>`;
}
function collTiles() {
  const all = listSource('saved');
  return `<div class="colls"><button class="coll" data-act="openColl" data-id="all">${collCover(all)}<b>${t('allPosts')}</b></button>${S.collections.map((c) => `<button class="coll" data-act="openColl" data-id="${c.id}">${collCover(listSource('coll:' + c.id))}<b dir="auto">${esc(c.name)}</b></button>`).join('')}</div>`;
}
V.saved = (p) => {
  if (p.c) {
    const c = p.c === 'all' ? null : S.collections.find((x) => x.id === p.c);
    const posts = c ? listSource('coll:' + c.id) : listSource('saved');
    return {
      head: head(c ? esc(c.name) : t('allPosts'), { right: c ? `<button class="ib" data-act="collMenu" data-id="${c.id}">${icon('ellipsis', 24)}</button>` : '' }),
      html: posts.length ? postGrid(posts, { src: c ? 'coll:' + c.id : 'saved' }) : empty('bookmark', t('collEmpty'), t('collEmptySub')),
    };
  }
  return {
    head: head(t('saved'), { right: `<button class="ib" data-act="collNew" aria-label="${t('newCollection')}">${icon('plus', 26)}</button>` }),
    html: listSource('saved').length || S.collections.length ? collTiles() : empty('bookmark', t('noSaved'), t('noSavedSub')),
  };
};
function collSheet(pid) {
  sheet(`<div class="sh-h"><b>${t('saveTo')}</b></div><div class="list">${S.collections.map((c) => `<button class="prow pick ${c.posts.includes(pid) ? 'on' : ''}" data-act="collT" data-id="${pid}" data-c="${c.id}"><span class="coll-s">${collCover(listSource('coll:' + c.id))}</span><span class="prow-b"><b dir="auto">${esc(c.name)}</b><small>${c.posts.length} ${t(c.posts.length === 1 ? 'post1Lc' : 'postsLc')}</small></span><i class="chk">${icon('check', 16, 3)}</i></button>`).join('')}
    <button class="prow" data-act="collNew" data-id="${pid}"><span class="coll-s new">${icon('plus', 26, 1.6)}</span><span class="prow-b"><b>${t('newCollection')}</b></span></button></div>`);
}

const LIST_TITLE = { explore: 'explore', saved: 'saved', coll: 'saved', liked: 'likedPosts', archived: 'archive', me: 'posts', user: 'posts', tagged: 'tagged', tag: 'posts', place: 'posts', one: 'post' };
V.list = ({ src, id }) => {
  const list = listSource(src), k = String(src).split(':')[0];
  const who = k === 'user' ? src.slice(5) : k === 'me' ? 'me' : null;
  const title = who ? `<span class="t2"><small>${who === 'me' ? esc(S.me.handle) : esc(handleOf(who))}</small>${t('posts')}</span>` : t(LIST_TITLE[k] || 'posts');
  return {
    head: head(title),
    html: list.length ? list.map((p) => postCard(p)).join('') : empty('image', t('nothingHere')),
    after(view) { const el = id && $('#p-' + id, view); if (el) view.scrollTop = el.offsetTop - ($('#top').offsetHeight || 0) - 4; },
  };
};

/* ---------- comments ---------- */
function commentsHTML(p) {
  if (!p) return '';
  const shown = (c) => c.author === 'me' || !hiddenHit(c.text);
  const roots = p.comments.filter((c) => !c.parent && shown(c)).sort((a, b) => (b.author === 'me') - (a.author === 'me') || a.at - b.at);
  const one = (c, reply) => `<div class="cm ${reply ? 'rp' : ''}" id="c-${c.id}"><button data-act="avatar" data-id="${c.author}">${avatar(c.author, reply ? 28 : 36)}</button>
    <div class="cm-b"><div class="cm-h"><b dir="ltr" data-act="${c.author === 'me' ? 'tab' : 'char'}" data-v="profile" data-id="${c.author}">${esc(handleOf(c.author))}</b>${tick(c.author)} <small data-agos="${c.at}">${ago(c.at)}</small>${c.author === p.author ? `<small class="auth">· ${t('author')}</small>` : ''}</div>
      <div class="cm-t" dir="auto">${richText(c.text)}</div>
      <div class="cm-a">${(c.likes || 0) + (c.likedByMe ? 1 : 0) ? `<span>${fmtN((c.likes || 0) + (c.likedByMe ? 1 : 0))} ${t((c.likes || 0) + (c.likedByMe ? 1 : 0) === 1 ? 'like1' : 'likes')}</span>` : ''}<button data-act="reply" data-post="${p.id}" data-id="${c.id}">${t('reply')}</button>
        ${c.author === 'me' ? `<button data-act="delC" data-post="${p.id}" data-id="${c.id}">${t('del')}</button>` : ''}
        ${c.likedBy && c.likedBy === p.author ? `<span class="byauth">${avatar(p.author, 14, { ring: false })}${icon('heart', 11, 0)}</span>` : ''}</div></div>
    <button class="cm-l ${c.likedByMe ? 'on' : ''}" data-act="likeC" data-post="${p.id}" data-id="${c.id}" aria-label="like">${icon('heart', 15)}</button></div>`;
  const cap = p.text && hasPhoto(p) ? `<div class="cm cap"><button data-act="avatar" data-id="${p.author}">${avatar(p.author, 36)}</button><div class="cm-b"><div class="cm-h"><b dir="ltr">${esc(handleOf(p.author))}</b>${tick(p.author)} <small>${ago(p.at)}</small></div><div class="cm-t" dir="auto">${richText(p.text)}</div></div></div>` : '';
  const typing = Engine.typingOn(p.id) ? `<div class="cm typing-row"><span class="dots3"><i></i><i></i><i></i></span><small>${t('someoneTyping')}</small></div>` : '';
  if (!roots.length) return cap + (typing || `<div class="empty sm"><h3>${t('noComments')}</h3><p>${t('startConvo')}</p></div>`);
  return cap + roots.map((r) => {
    const reps = p.comments.filter((c) => c.parent === r.id && shown(c)).sort((a, b) => a.at - b.at);
    const open = App.expanded['r' + r.id] || reps.some((c) => c.author === 'me' && Date.now() - c.at < 600000);
    return one(r) + (reps.length ? `<button class="vrep" data-act="toggleReplies" data-id="${r.id}"><i></i>${open ? t('hideReplies') : tn(reps.length, 'viewReplies1', 'viewReplies')}</button>${open ? reps.map((c) => one(c, true)).join('') : ''}` : '');
  }).join('') + typing;
}
V.post = ({ id }) => {
  const p = S.posts.find((x) => x.id === id);
  if (!p) return { head: head(t('comments')), html: empty('message-circle', t('nothingHere')) };
  return { head: head(t('comments'), { right: `<button class="ib" data-act="share" data-id="${p.id}">${icon('send', 22)}</button>` }), html: `<div id="cmts" class="cmts">${commentsHTML(p)}</div>`, bar: 'comment' };
};
const EMOJI = ['❤️', '🙌', '🔥', '👏', '😢', '😍', '😮', '😂'];
const BARS = {
  comment() {
    const rt = App.replyTo;
    return `<div class="emobar">${EMOJI.map((e) => `<button data-act="emoji" data-e="${e}">${e}</button>`).join('')}</div>
      ${rt ? `<div class="replying">${t('replyingTo')} <b dir="ltr">@${esc(handleOf(rt.who))}</b><button data-act="cancelReply">${icon('x', 14)}</button></div>` : ''}
      <div id="mention" class="mention-pop hidden"></div>
      <div class="bar-in">${avatar('me', 34, { ring: false })}<div class="inbox"><textarea id="msg" rows="1" dir="auto" placeholder="${rt ? t('writeReply') : t('addComment').replace('{h}', handleOf((S.posts.find((x) => x.id === cur().p.id) || {}).author || 'me'))}"></textarea>
      <button class="postb" data-act="send" data-kind="comment">${t('postBtn')}</button></div></div>`;
  },
  dm() {
    const rp = App.dmReply;
    return `${rp ? `<div class="replying">${icon('reply', 14)} ${rp.from === 'me' ? t('replyingYou') : t('replyingTo') + ' ' + esc(nameOf(cur().p.id))}: <span class="clip1">${esc(rp.text || t('photo'))}</span><button data-act="cancelDmReply">${icon('x', 14)}</button></div>` : ''}
      <div class="bar-in dm"><div class="inbox pill"><button class="cam" data-act="dmPhoto" aria-label="${t('photo')}">${icon('camera', 20)}</button>
      <textarea id="msg" rows="1" dir="auto" placeholder="${t('typeMsg')}"></textarea>
      <span class="idle-ic"><button class="ib" data-act="dmPhoto" aria-label="${t('photo')}">${icon('image', 23)}</button><button class="ib" data-act="stickers" aria-label="${t('ch_stickers')}">${icon('sticker', 23)}</button><button class="ib" data-act="dmHeart" aria-label="heart">${icon('heart', 23)}</button></span>
      <button class="sendpill" data-act="send" data-kind="dm">${icon('send', 18)}</button></div></div>`;
  },
};

/* ---------- profiles ---------- */
const mutuals = (c) => S.chars.filter((x) => x.id !== c.id && isFollowing(x.id) && hashN(x.id + c.id) % 3 === 0);
function profileTop(id, { posts, followersN, followingN: fn }) {
  return `<div class="ptop"><button class="pav" data-act="${storyItems(id).length ? 'storyOpen' : id === 'me' ? 'newStory' : 'pvAvatar'}" data-id="${id}">${avatar(id, 88, { ring: storyItems(id).length ? undefined : 'none' })}${id === 'me' && !storyItems('me').length ? `<i class="st-plus">${icon('plus', 14, 3)}</i>` : ''}</button>
    <div class="pstats"><button data-act="pgrid"><b>${fmtN(posts)}</b><small>${t('posts')}</small></button><button data-act="follows" data-id="${id}" data-tab="followers"><b>${fmtN(followersN)}</b><small>${t('followers')}</small></button><button data-act="follows" data-id="${id}" data-tab="following"><b>${fmtN(fn)}</b><small>${t('followingCount')}</small></button></div></div>`;
}
function highlightsRow(id) {
  if (id === 'me') {
    return `<div class="hls">${S.highlights.map((h) => `<button class="hl" data-act="hlOpen" data-id="${h.id}"><span class="hl-c">${h.items[0] ? `<img src="${Media.url(h.items[0])}" alt="">` : ''}</span><small>${esc(h.title)}</small></button>`).join('')}
      <button class="hl" data-act="newHighlight"><span class="hl-c new">${icon('plus', 26, 1.6)}</span><small>${t('new')}</small></button></div>`;
  }
  const c = charById(id); if (!c || !(c.highlights || []).length) return '';
  const photos = S.posts.filter((p) => p.author === id && hasPhoto(p));
  return `<div class="hls">${c.highlights.map(([title, emo], k) => { const ph = photos.length ? postPhotos(photos[(k * 3) % photos.length])[0] : null;
    return `<button class="hl" data-act="hlChar" data-id="${id}" data-k="${k}"><span class="hl-c">${ph ? img(ph) : ''}<em>${esc(emo)}</em></span><small>${esc(title)}</small></button>`; }).join('')}</div>`;
}
function profileTabs(id, tabs) {
  const on = App.profTab[id] || tabs[0][0];
  return `<div class="ptabs">${tabs.map(([k, ic]) => `<button class="${on === k ? 'on' : ''}" data-act="ptab" data-id="${id}" data-k="${k}" aria-label="${k}">${icon(ic, 24)}</button>`).join('')}</div>`;
}
V.char = ({ id }) => {
  const c = charById(id); if (!c) return { head: head(''), html: empty('user', t('nothingHere')) };
  const posts = S.posts.filter((p) => p.author === id).sort((a, b) => b.at - a.at);
  const mu = mutuals(c), tabN = App.profTab[id] || 'grid';
  const followed = mu.length ? `<button class="fby" data-act="follows" data-id="${id}" data-tab="followers"><span class="fby-av">${mu.slice(0, 3).map((x) => avatar(x.id, 20, { ring: false })).join('')}</span><span>${t('followedBy')} <b>${esc(mu[0].handle)}</b>${mu.length > 1 ? ` ${t('and')} <b>${mu.length - 1} ${t(mu.length === 2 ? 'other1' : 'others')}</b>` : ''}</span></button>` : '';
  let body;
  const blk = isBlocked(id);
  if (blk) body = empty('ban', t('youBlockedT'), t('youBlockedSub'));
  else if (tabN === 'grid') body = posts.length ? postGrid(posts, { src: 'user:' + id }) : empty('camera', t('noPostsYet'));
  else if (tabN === 'reels') body = postGrid(posts.filter(hasPhoto), { src: 'user:' + id, reels: true }) || empty('clapperboard', t('noPostsYet'));
  else { const tp = taggedPosts(id); body = tp.length ? postGrid(tp, { src: 'tagged:' + id }) : empty('square-user', t('noTagged')); }
  return {
    head: head(`<span dir="ltr">${esc(c.handle)}</span>${tick(id)}`, { right: `<button class="ib" data-act="charMenu" data-id="${id}">${icon('ellipsis', 24)}</button>` }),
    html: `<div class="prof">${profileTop(id, { posts: posts.length + (hashN(c.id) % 40), followersN: followers(c), followingN: followingN(c) })}
      <div class="pinfo"><b>${esc(c.name)}</b>${c.category ? `<small class="cat">${esc(c.category)}</small>` : ''}<div class="bio" dir="auto">${richText(c.bio)}</div>
      ${c.city ? `<small class="loc">${icon('map-pin', 13)} ${esc(c.city)}</small>` : ''}${S.followsMe.includes(id) ? `<small class="fy">${t('followsYou')}</small>` : ''}${followed}</div>
      <div class="pbtns">${blk ? `<button class="btn accent grow" data-act="block" data-id="${id}">${t('unblock')}</button>` : `${followBtn(id, 'grow')}<button class="btn grow" data-act="dm" data-id="${id}">${t('message')}</button><button class="btn sq" data-act="similar" data-id="${id}" aria-label="similar">${icon('user-plus', 18)}</button>`}</div>
      ${App.showSugg[id] && !blk ? suggestions() : ''}${blk ? '' : highlightsRow(id)}</div>
      ${profileTabs(id, [['grid', 'grid-3x3'], ['reels', 'clapperboard'], ['tagged', 'square-user']])}<div class="ptab-body">${body}</div>`,
  };
};
V.profile = () => {
  const posts = S.posts.filter((p) => p.author === 'me' && !p.archived).sort((a, b) => (b.pinned || 0) - (a.pinned || 0) || b.at - a.at);
  const tabN = App.profTab.me || 'grid';
  let body;
  if (tabN === 'grid') body = posts.length ? postGrid(posts, { src: 'me' }) : `<div class="empty"><span class="empty-ic">${icon('camera', 40, 1.4)}</span><h3>${t('shareFirst')}</h3><p>${t('shareFirstSub')}</p><button class="link" data-act="tab" data-v="create">${t('shareFirstBtn')}</button></div>`;
  else if (tabN === 'saved') { const sv = listSource('saved'); body = sv.length ? (S.collections.length ? collTiles() : postGrid(sv, { src: 'saved' })) : empty('bookmark', t('noSaved'), t('noSavedSub')); }
  else { const tp = taggedPosts('me'); body = tp.length ? postGrid(tp, { src: 'tagged:me' }) : empty('square-user', t('noTaggedMe'), t('noTaggedMeSub')); }
  return {
    head: `<div class="hd"><button class="me-h" data-act="accountSheet">${S.settings.private ? icon('lock', 16, 2.4) : ''}<b dir="ltr">${esc(S.me.handle)}</b>${icon('chevron-down', 16, 2.4)}</button><div class="hd-r">
      <button class="ib" data-act="createMenu" aria-label="${t('create')}">${icon('square-plus', 25)}</button><button class="ib" data-act="go" data-v="settings" aria-label="${t('settings')}">${icon('menu', 26)}</button></div></div>`,
    html: `<div class="prof">${profileTop('me', { posts: posts.length, followersN: S.followsMe.length, followingN: S.followsByMe.length })}
      <div class="pinfo"><b>${esc(S.me.name)}</b><div class="bio" dir="auto">${richText(S.me.bio)}</div>${S.me.link ? `<a class="plink" dir="ltr">${icon('link', 13)} ${esc(S.me.link)}</a>` : ''}</div>
      <div class="pbtns"><button class="btn grow" data-act="go" data-v="editProfile">${t('editProfile')}</button><button class="btn grow" data-act="shareProfile">${t('shareProfile')}</button><button class="btn sq" data-act="go" data-v="discover" aria-label="discover">${icon('user-plus', 18)}</button></div>
      ${highlightsRow('me')}</div>
      ${profileTabs('me', [['grid', 'grid-3x3'], ['tagged', 'square-user'], ['saved', 'bookmark']])}<div class="ptab-body">${body}</div>`,
  };
};
function postGridSrc(posts, src, reels) { return postGrid(posts, { src, reels }); }
V.follows = ({ id, tab: tb = 'followers' }) => {
  const c = id === 'me' ? null : charById(id);
  let ids;
  if (id === 'me') ids = tb === 'followers' ? S.followsMe.slice() : S.followsByMe.slice();
  else ids = S.chars.filter((x) => x.id !== id && hashN(x.id + id + tb) % 2 === 0).map((x) => x.id).concat(tb === 'followers' && isFollowing(id) ? ['me'] : []);
  const total = id === 'me' ? ids.length : tb === 'followers' ? followers(c) : followingN(c);
  return {
    head: head(`<span dir="ltr">${esc(handleOf(id))}</span>`),
    html: `<div class="segs">${['followers', 'following'].map((k) => `<button class="${tb === k ? 'on' : ''}" data-act="follows" data-id="${id}" data-tab="${k}" data-replace="1">${fmtN(k === tb ? total : id === 'me' ? (k === 'followers' ? S.followsMe.length : S.followsByMe.length) : k === 'followers' ? followers(c) : followingN(c))} ${t(k === 'followers' ? 'followers' : 'followingCount')}</button>`).join('')}</div>
      <label class="sbox in">${icon('search', 16)}<input id="fq" type="search" placeholder="${t('search')}" autocapitalize="off"></label>
      <div class="list" id="flist">${ids.length ? ids.map((x) => personRow(x, nameOf(x), id === 'me' && tb === 'followers' ? `<button class="btn sm" data-act="removeFollower" data-id="${x}">${t('remove')}</button>` : undefined)).join('') : `<p class="muted pad">${t('nobodyYet')}</p>`}
      ${id !== 'me' && total > ids.length ? `<p class="muted pad center">${t('andMore').replace('{n}', fmtN(total - ids.length))}</p>` : ''}</div>`,
    after() { const q = $('#fq'); if (q) q.addEventListener('input', () => { const v = q.value.toLowerCase(); $$('#flist .prow').forEach((r) => { r.style.display = r.textContent.toLowerCase().includes(v) ? '' : 'none'; }); }); },
  };
};

/* ---------- notifications ---------- */
const NOTIF_TEXT = { live: 'nLive', like: 'nLiked', comment: 'nCommented', reply: 'nReplied', follow: 'nFollowed', request: 'nRequested', dm: 'nMessaged', likeComment: 'nLikedComment', storyLike: 'nStoryLike', mention: 'nMentioned' };
function notifGroups() {
  const out = []; const now = Date.now();
  const bucket = (ts) => (now - ts < DAY ? 'today' : now - ts < 7 * DAY ? 'thisWeek' : now - ts < 30 * DAY ? 'thisMonth' : 'earlier');
  S.notifs.filter((n) => n.kind !== 'dm' && n.kind !== 'request').forEach((n) => {
    const b = bucket(n.at);
    const g = (n.kind === 'like' || n.kind === 'storyLike') && out.find((x) => x.b === b && x.kind === n.kind && x.post === n.post && x.story === n.story);
    if (g) { if (!g.who.includes(n.who)) g.who.push(n.who); g.read = g.read && n.read; return; }
    out.push({ ...n, b, who: [n.who] });
  });
  return out;
}
V.notifs = () => {
  const groups = notifGroups(), req = S.requests.length;
  const rows = (b) => groups.filter((g) => g.b === b).map((n) => {
    const p = n.post && S.posts.find((x) => x.id === n.post), ph = p && postPhotos(p)[0];
    const st = n.story && S.myStories.find((s) => s.id === n.story);
    const who = n.who.length > 1 ? `<b dir="ltr">${esc(handleOf(n.who[0]))}</b>${LANG === 'ar' ? '،' : ','} <b dir="ltr">${esc(handleOf(n.who[1]))}</b>${n.who.length > 2 ? ` ${t('and')} <b>${n.who.length - 2} ${t(n.who.length === 3 ? 'other1' : 'others')}</b>` : ''}` : `<b dir="ltr">${esc(handleOf(n.who[0]))}</b>`;
    const av = n.who.length > 1 ? `<span class="av2">${avatar(n.who[0], 34, { ring: false })}${avatar(n.who[1], 34, { ring: false })}</span>` : avatar(n.who[0], 44);
    const right = n.kind === 'follow' ? (isFollowing(n.who[0]) ? `<button class="btn sm" data-act="dm" data-id="${n.who[0]}">${t('message')}</button>` : `<button class="btn sm accent" data-act="follow" data-id="${n.who[0]}">${t('followBack')}</button>`)
      : ph ? `<span class="nthumb">${img(ph)}</span>` : st ? `<span class="nthumb"><img src="${Media.url(st.media)}" alt=""></span>` : p ? `<span class="nthumb txt">${esc((p.text || '').slice(0, 30))}</span>` : '';
    return `<div class="nrow ${n.read ? '' : 'unread'}" data-act="notif" data-id="${n.id}"><button data-act="avatar" data-id="${n.who[0]}">${av}</button>
      <span class="nrow-b">${who} ${t(NOTIF_TEXT[n.kind] || 'nLiked')}${n.text ? `: <bdi class="q">${richText(n.text.slice(0, 90))}</bdi>` : ''} <small data-agos="${n.at}">${ago(n.at)}</small></span>${right}</div>`;
  }).join('');
  const sec = (b) => { const r = rows(b); return r ? `<div class="sec-h"><b>${t(b)}</b></div>${r}` : ''; };
  return {
    head: head(t('notifs')),
    html: `${req ? `<button class="prow reqrow" data-act="go" data-v="requests"><span class="av2">${avatar(S.requests[0], 34, { ring: false })}${S.requests[1] ? avatar(S.requests[1], 34, { ring: false }) : ''}</span><span class="prow-b"><b>${t('followRequests')}</b><small>${esc(handleOf(S.requests[0]))}${req > 1 ? ' + ' + (req - 1) + ' ' + t('others') : ''}</small></span><span class="dot"></span>${icon('chevron-right', 20)}</button>` : ''}
      ${groups.length ? ['today', 'thisWeek', 'thisMonth', 'earlier'].map(sec).join('') : empty('heart', t('noNotifs'), t('noNotifsSub'))}
      ${suggestions()}`,
  };
};
V.requests = () => ({
  head: head(t('followRequests')),
  html: S.requests.length ? S.requests.map((id) => personRow(id, nameOf(id), `<span class="rq"><button class="btn sm accent" data-act="reqOk" data-id="${id}">${t('confirm')}</button><button class="btn sm" data-act="reqNo" data-id="${id}">${t('del')}</button></span>`)).join('') : empty('user-plus', t('noRequests')),
});

/* ---------- messages ---------- */
const dmLast = (cid) => { const m = S.dms[cid] || []; return m[m.length - 1]; };
const dmUnread = (cid) => { const l = dmLast(cid); return !!(l && l.from === 'them' && l.at > (S.dmRead[cid] || 0)); };
function dmPreview(cid) {
  const m = dmLast(cid); if (!m) return '';
  const mine = m.from === 'me';
  let s = m.kind === 'call' ? t(m.video ? 'videoCall' : 'audioCall') + (m.secs ? ' · ' + mmss(m.secs) : '') : m.kind === 'photo' ? (mine ? t('youSentPhoto') : t('sentPhoto')) : m.kind === 'voice' ? t('sentVoice') : m.kind === 'post' ? (mine ? t('youSharedPost') : t('sharedPost')) : m.kind === 'story' ? (mine ? t('youRepliedStory') : t('repliedStory')) : (mine ? t('youPrefix') + ' ' : '') + m.text;
  if (mine && m.seen && m === dmLast(cid)) s = t('seen');
  return s;
}
const noteOf = (c) => (c.notes && c.notes.length ? c.notes[Math.floor(Date.now() / (8 * 3600000) + hashN(c.id)) % c.notes.length] : '');
V.dms = () => {
  const lastAt = (k) => (isGroup(k) ? grpAt(S.groups[k]) : dmLast(k).at);
  const ids = [...Object.keys(S.dms).filter((k) => (S.dms[k] || []).length && charById(k)), ...Object.keys(S.groups || {})]
    .sort((a, b) => (isPinned(b) - isPinned(a)) || lastAt(b) - lastAt(a));
  const noteChars = S.chars.filter((c) => isFollowing(c.id) && noteOf(c)).sort((a, b) => hashN(a.id + new Date().getDate()) - hashN(b.id + new Date().getDate())).slice(0, 14);
  const notes = `<div class="notes"><button class="note" data-act="myNote"><span class="nb ${S.me.note ? '' : 'add'}">${S.me.note ? esc(S.me.note) : t('noteAdd')}</span>${avatar('me', 66, { ring: false })}<small>${t('yourNote')}</small></button>
    ${noteChars.map((c) => `<button class="note" data-act="dm" data-id="${c.id}"><span class="nb" dir="auto">${esc(noteOf(c))}</span>${avatar(c.id, 66, { ring: false })}<small dir="ltr">${esc(c.handle)}</small></button>`).join('')}</div>`;
  const row = (cid) => { if (isGroup(cid)) return groupRow(cid); const un = dmUnread(cid) && !isChatMuted(cid), on = activeTxt(cid) === t('activeNow');
    return `<div class="dmrow ${un ? 'unread' : ''}" data-act="dm" data-id="${cid}" data-q="${esc((nameOf(cid) + ' ' + handleOf(cid)).toLowerCase())}"><span class="dmav">${avatar(cid, 56)}${on ? '<i class="online"></i>' : ''}</span>
      <span class="dmrow-b"><b>${esc(nameOf(cid))}</b><small><span class="clip1">${esc(dmPreview(cid))}</span><span class="dmt">&nbsp;·&nbsp;<span data-agos="${dmLast(cid).at}">${ago(dmLast(cid).at)}</span></span></small></span>${chatFlags(cid)}${un ? '<span class="dot"></span>' : `<span class="ib dim">${icon('camera', 22)}</span>`}</div>`; };
  return {
    head: head(`<span dir="ltr">${esc(S.me.handle)}</span>`, { right: `<button class="ib" data-act="newMsg">${icon('square-pen', 24)}</button>` }),
    html: `<label class="sbox in">${icon('search', 16)}<input id="dq" type="search" placeholder="${t('search')}" autocapitalize="off"></label>${notes}
      <div class="sec-h"><b>${t('messages')}</b></div>${ids.length ? ids.map(row).join('') : empty('send', t('noMsgs'), t('noMsgsSub'), `<button class="btn accent" data-act="newMsg">${t('sendMessage')}</button>`)}`,
    after() { const q = $('#dq'); if (q) q.addEventListener('input', () => { const v = q.value.toLowerCase(); $$('.dmrow').forEach((r) => { r.style.display = r.dataset.q.includes(v) ? '' : 'none'; }); }); },
  };
};
function wave(seed, n = 26) { let h = hashN(seed); return Array.from({ length: n }, () => { h = (h * 1103515245 + 12345) >>> 0; return 4 + (h % 18); }); }
function dmBubble(cid, m, k, msgs) {
  const c = charById(cid), mine = m.from === 'me', next = msgs[k + 1], prev = msgs[k - 1];
  const lastOfGroup = !next || next.from !== m.from || next.at - m.at > 600000;
  const vid = m.id || cid + k;
  let inner = '', cls = '';
  if (m.kind === 'call') { inner = callBubble(m, mine); cls = 'media'; }
  else if (m.kind === 'photo') {
    const src = mine ? Media.url(m.media) : genURL(c, m.prompt, 60 + (m.seed || 1));
    inner = `<button class="dmimg" data-act="viewImg" data-src="${esc(src)}">${img(src)}</button>${m.text ? `<div class="bub ${mine ? 'me' : 'them'}" dir="auto">${richText(m.text)}</div>` : ''}`; cls = 'media';
  } else if (m.kind === 'voice') {
    const secs = Math.max(2, Math.round(Voice.clean(m.text).length / 14));
    inner = `<div class="bub them voice" data-vid="${vid}"><button class="vplay" data-act="say" data-id="${cid}" data-mid="${vid}"><span class="vic">${icon(Voice.speaking === vid ? 'pause' : 'play', 18)}</span></button>
      <span class="wave">${wave(vid).map((h) => `<i style="height:${h}px"></i>`).join('')}</span><small>0:${String(secs).padStart(2, '0')}</small></div>
      <button class="vtxt" data-act="vtxt" data-mid="${vid}">${App.expanded['v' + vid] ? esc(m.text) : t('seeTranscript')}</button>`;
  } else if (m.kind === 'post') {
    const p = S.posts.find((x) => x.id === m.postId);
    inner = p ? `<button class="sharedpost" data-act="openList" data-src="one:${p.id}" data-id="${p.id}"><span class="sp-h">${avatar(p.author, 24, { ring: false })}<b dir="ltr">${esc(handleOf(p.author))}</b></span>${hasPhoto(p) ? img(postPhotos(p)[0]) : `<span class="sp-t">${esc(p.text.slice(0, 120))}</span>`}${p.text && hasPhoto(p) ? `<span class="sp-c" dir="auto"><b>${esc(handleOf(p.author))}</b> ${esc(p.text.slice(0, 80))}</span>` : ''}</button>` : `<div class="bub ${mine ? 'me' : 'them'} muted">${t('postUnavailable')}</div>`;
    if (m.text) inner += `<div class="bub ${mine ? 'me' : 'them'}" dir="auto">${richText(m.text)}</div>`;
    cls = 'media';
  } else {
    const st = m.kind === 'story' && m.story;
    const stImg = st ? (st.media ? Media.url(st.media) : st.src) : '';
    const big = /^(\p{Extended_Pictographic}|‍|️){1,3}$/u.test((m.text || '').trim());
    inner = (st ? `<div class="strep"><small>${st.mine ? (mine ? t('youRepliedYourStory') : t('repliedYourStory')) : t('youRepliedTheirStory')}</small>${stImg ? `<img src="${esc(stImg)}" alt="">` : ''}</div>` : '')
      + (m.replyTo ? `<div class="rq-q ${mine ? 'me' : ''}"><small>${m.replyTo.from === 'me' ? t('youRepliedTo') : t('repliedToYou')}</small><span>${esc((m.replyTo.text || t('photo')).slice(0, 80))}</span></div>` : '')
      + `<div class="bub ${mine ? 'me' : 'them'} ${big ? 'emo' : ''}" dir="auto">${richText(m.text)}</div>${m.edited ? `<small class="edited">${t('ch_edited')}</small>` : ''}${m.fwd ? `<small class="edited">${t('ch_fwded')}</small>` : ''}`;
  }
  const react = (mine && m.herLike) || (!mine && m.myLike) ? `<span class="react ${mine ? 'me' : ''}">${m.react || '❤️'}</span>` : '';
  const sep = !prev || m.at - prev.at > 3600000 ? `<div class="dsep">${dmTime(m.at)}</div>` : '';
  const av = !mine ? `<span class="bav">${lastOfGroup ? avatar(cid, 28, { ring: false }) : ''}</span>` : '';
  return `${sep}<div class="msg ${mine ? 'me' : 'them'} ${cls} ${lastOfGroup ? 'last' : ''}" data-mid="${m.id || ''}" data-k="${k}">${av}<div class="mcol">${inner}${react}</div></div>`;
}
function dmTime(ts) {
  const d = new Date(ts), now = new Date(), lc = LANG === 'ar' ? 'ar' : 'en-US';
  const tm = d.toLocaleTimeString(lc, { hour: 'numeric', minute: '2-digit' });
  if (d.toDateString() === now.toDateString()) return tm;
  if (Date.now() - ts < 6 * DAY) return d.toLocaleDateString(lc, { weekday: 'short' }) + ' ' + tm;
  return d.toLocaleDateString(lc, { month: 'short', day: 'numeric' }) + ', ' + tm;
}
V.dm = ({ id }) => {
  S.dmRead[id] = Date.now();
  const c = charById(id); if (!c) return { head: head(''), html: '' };
  const msgs = S.dms[id] || [];
  const lastMine = [...msgs].reverse().find((m) => m.from === 'me');
  const intro = `<div class="dmintro">${avatar(id, 92, { ring: false })}<b>${esc(c.name)}${tick(id)}</b><small dir="ltr">${esc(c.handle)} · Sada</small><small>${fmtN(followers(c))} ${t('followers')} · ${fmtN(S.posts.filter((p) => p.author === id).length + (hashN(c.id) % 40))} ${t('postsLc')}</small>
    ${S.followsMe.includes(id) && isFollowing(id) ? `<small>${t('youFollowEachOther')}</small>` : ''}<button class="btn sm" data-act="char" data-id="${id}">${t('viewProfile')}</button></div>`;
  return {
    head: head(`<button class="dmh" data-act="dmInfo" data-id="${id}">${avatar(id, 32, { ring: false })}<span><b>${esc(c.name)}</b><small>${activeTxt(id)}</small></span></button>`, { cls: 'dmhd', right: `<button class="ib" data-act="callStart" data-id="${id}" aria-label="${t('audioCall')}">${icon('phone', 24)}</button><button class="ib" data-act="callStart" data-id="${id}" data-video="1" aria-label="${t('videoCall')}">${icon('video', 26)}</button>` }),
    html: `<div class="chat ${chatThemeCls(id)}">${intro}${msgs.map((m, k) => dmBubble(id, m, k, msgs)).join('')}
      ${lastMine && lastMine.seen && lastMine === msgs[msgs.length - 1] ? `<div class="seen">${t('seen')}</div>` : ''}
      ${isBlocked(id) ? `<div class="dm-blocked"><p class="muted">${t('cantMsg')}</p><button class="btn accent" data-act="block" data-id="${id}">${t('unblock')}</button></div>` : ''}
      ${App.dmTyping[id] ? `<div class="msg them last"><span class="bav">${avatar(id, 28, { ring: false })}</span><div class="bub them typing"><span class="dots3"><i></i><i></i><i></i></span></div></div>` : ''}</div>`,
    bar: isBlocked(id) ? null : 'dm',
    after(view) { bindLongPress(view); },
  };
};
/* long-press a message for reactions / reply / copy / unsend; double-tap to heart it */
function bindLongPress(view) {
  if (view._lp) return; view._lp = true; // the view element is reused, so bind once
  let tm = null, lastT = { k: null, t: 0 };
  const start = (e) => { if (cur().v !== 'dm') return; const m = e.target.closest('.msg'); if (!m || e.target.closest('[data-act]')) return; tm = setTimeout(() => { tm = null; msgMenu(+m.dataset.k); }, 480); };
  const cancel = () => { if (tm) { clearTimeout(tm); tm = null; } };
  view.addEventListener('touchstart', start, { passive: true }); view.addEventListener('touchend', cancel); view.addEventListener('touchmove', cancel, { passive: true });
  view.addEventListener('contextmenu', (e) => { const m = cur().v === 'dm' && e.target.closest('.msg'); if (m) { e.preventDefault(); msgMenu(+m.dataset.k); } });
  view.addEventListener('click', (e) => {
    const m = cur().v === 'dm' && e.target.closest('.msg'); if (!m || e.target.closest('[data-act]')) return;
    const now = Date.now(), k = +m.dataset.k;
    if (lastT.k === k && now - lastT.t < 330) { reactMsg(k, '❤️'); lastT = { k: null, t: 0 }; } else lastT = { k, t: now };
  });
}
function reactMsg(k, emo) {
  const id = cur().p.id, m = (S.dms[id] || [])[k]; if (!m) return;
  if (m.from === 'me') return;
  if (m.myLike && m.react === emo) { m.myLike = false; m.react = null; } else { m.myLike = true; m.react = emo; }
  save(); closeSheet(); render();
}
function msgMenu(k) {
  const id = cur().p.id, m = (S.dms[id] || [])[k]; if (!m) return;
  sheet(`${m.from !== 'me' ? `<div class="reacts">${['❤️', '😂', '😮', '😢', '😡', '👍'].map((e) => `<button data-act="reactMsg" data-k="${k}" data-e="${e}">${e}</button>`).join('')}</div>` : ''}
    <div class="menu">${menuRow('dmReplyTo', 'reply', t('reply'), `data-k="${k}"`)}${m.text ? menuRow('copyMsg', 'copy', t('copy'), `data-k="${k}"`) : ''}
    ${m.kind === 'voice' ? menuRow('say', 'volume-2', t('play'), `data-id="${id}" data-mid="${m.id || id + k}"`) : ''}
    ${m.from === 'me' && !m.kind && m.text && Date.now() - m.at < 15 * 60000 ? menuRow('editMsg', 'pencil', t('edit'), `data-k="${k}"`) : ''}
    ${(!m.kind && m.text) || (m.kind === 'photo' && m.media) ? menuRow('fwdMsg', 'send', t('ch_forward'), `data-k="${k}"`) : ''}
    ${m.from === 'me' ? menuRow('unsend', 'rotate-ccw', t('unsend'), `data-k="${k}"`, 'danger') : ''}</div>`);
}
