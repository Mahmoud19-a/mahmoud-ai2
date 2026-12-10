'use strict';
/* OpenRouter client + the "social engine" that makes the characters post, react, reply and message. */

const AI = {
  async chat(messages, { max = 900, temp = 0.95 } = {}) {
    const s = S.settings;
    if (!s.apiKey) { const e = new Error(t('needKey')); e.code = 'NO_KEY'; throw e; }
    const body = JSON.stringify({ model: s.model || DEFAULT_MODEL, messages, max_tokens: max, temperature: temp });
    let last;
    for (let attempt = 0; attempt < 3; attempt++) {
      if (attempt) await sleep(attempt === 1 ? 1500 : 4000);
      let r;
      try {
        r = await httpPost('https://openrouter.ai/api/v1/chat/completions',
          { Authorization: 'Bearer ' + s.apiKey, 'Content-Type': 'application/json', 'X-Title': 'Sada' }, body);
      } catch (e) { last = new Error(`${t('aiError')}: ${e.message}`); continue; }
      let j = null; try { j = JSON.parse(r.text); } catch (e) { /* not JSON */ }
      if (r.status === 200 && j && j.choices && j.choices[0]) {
        const c = j.choices[0].message && j.choices[0].message.content;
        return Array.isArray(c) ? c.map((p) => p.text || '').join('') : String(c || '');
      }
      const msg = (j && j.error && (j.error.message || j.error)) || r.text || ('HTTP ' + r.status);
      last = new Error(`${t('aiError')} (${r.status}): ${String(msg).slice(0, 160)}`);
      if (![408, 429, 500, 502, 503, 504].includes(r.status) && r.status !== 200) break; // no point retrying a bad key
    }
    throw last;
  },
  /* Pull the first JSON object out of a model reply. */
  json(text) {
    let s = text.replace(/```(?:json)?/gi, '').trim();
    const a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a < 0 || b < a) throw new Error(t('aiError') + ': no JSON');
    s = s.slice(a, b + 1);
    try { return JSON.parse(s); } catch (e) { return JSON.parse(s.replace(/,\s*([}\]])/g, '$1').replace(/[“”]/g, '"')); }
  },
};

const langDesc = (l) => (l === 'ar' ? 'writes in Arabic (their own dialect)' : l === 'en' ? 'writes in English' : 'writes in the language of whoever they talk to');
const persona = (c) => `- @${c.handle} (${c.name}${c.category ? ', ' + c.category : ''}). Bio: ${c.bio}. Personality & style: ${c.personality}. Language: ${langDesc(c.lang)}.`;
const charById = (id) => S.chars.find((c) => c.id === id);
const charByHandle = (h) => S.chars.find((c) => c.handle.toLowerCase() === String(h || '').replace(/^@/, '').toLowerCase());
const meDesc = () => `@${S.me.handle} (${S.me.name})${S.me.bio ? ', bio: ' + S.me.bio : ''}${S.me.interests ? ', interests: ' + S.me.interests : ''}`;
const mentioned = (text) => [...String(text || '').matchAll(/@([A-Za-z0-9._]{2,30})/g)].map((m) => charByHandle(m[1])).filter(Boolean);
const SYSTEM = `You run the characters of "Sada", a photo social network where every account except ONE human is an AI character.
Write only as the characters, never as an assistant. Sound like real people on social media: short, casual, natural, sometimes emojis, each character in their own voice, dialect and language.
Never say you are an AI or a bot. Never break character. Keep everything kind, safe and non-sexual. Clothing in any photo is always modest.
When the human writes in Arabic, Arabic-speaking characters answer in their own Arabic dialect; English-only characters answer in English.
Output ONLY the JSON that is asked for. No markdown, no explanations.`;

async function callJSON(content, max = 1000) {
  const txt = await AI.chat([{ role: 'system', content: SYSTEM }, { role: 'user', content }], { max });
  return AI.json(txt);
}
const sec = (a, b) => Date.now() + rand(a, b) * 1000;
function notify(kind, who, post, extra = {}) {
  S.notifs.unshift({ id: uid(), kind, who, post: post || null, at: Date.now(), read: false, ...extra });
  S.notifs = S.notifs.slice(0, 300);
}
const imgOf = async (ref) => { const u = Media.url(ref); return u && u.startsWith('data:') ? shrinkDataURL(u) : null; };

const Engine = {
  busy: {},
  /* ---------- the human posted ---------- */
  async reactToMyPost(post) {
    const tagged = (post.tags || []).map(charById).filter(Boolean);
    const named = [...tagged, ...mentioned(post.text)];
    const fans = S.chars.filter((c) => S.followsMe.includes(c.id) && !named.includes(c));
    const others = S.chars.filter((c) => !S.followsMe.includes(c.id) && !named.includes(c));
    const chosen = [...new Set([...named, ...shuffle(fans).slice(0, 7), ...shuffle(others).slice(0, 4)])].slice(0, 12);
    const text = `The human ${meDesc()} just posted:
"""${post.text || '(no caption, only a photo)'}"""${post.location ? `\nLocation: ${post.location}` : ''}${(post.media || []).length ? '\nThe attached image is the photo in the post. React to what is actually in it.' : ''}
${named.length ? `The human tagged or mentioned: ${named.map((c) => '@' + c.handle).join(', ')}. They must comment.\n` : ''}
These characters see the post:
${chosen.map(persona).join('\n')}

For each character decide if they like it, and optionally write a comment (1–2 sentences, in their voice). About 60% should comment.
Make the comments varied: questions, jokes, compliments, opinions, personal stories. Talk to the human directly.
Return JSON: {"reactions":[{"handle":"handle","like":true,"comment":"text or empty string"}]}`;
    let content = text;
    const im = post.media && post.media[0] ? await imgOf(post.media[0]) : null;
    if (im) content = [{ type: 'text', text }, { type: 'image_url', image_url: { url: im } }];
    const j = await callJSON(content);
    // the first reactions come fast, the rest trickle in over the next ~20 minutes (and arrive as iPhone notifications)
    let nl = 0, nc = 0;
    (j.reactions || []).forEach((r) => {
      const c = charByHandle(r.handle); if (!c) return;
      if (r.like) S.queue.push({ at: nl++ < 3 ? sec(3, 40) : sec(40, 900), kind: 'like', post: post.id, who: c.id });
      if (r.comment && String(r.comment).trim()) S.queue.push({ at: nc++ < 2 ? sec(8, 70) : sec(70, 1200), kind: 'comment', post: post.id, who: c.id, text: String(r.comment).trim() });
    });
    shuffle(others).slice(0, randi(0, 2)).forEach((c) => {
      if (Math.random() < 0.6) {
        S.queue.push({ at: sec(30, 900), kind: 'follow', who: c.id });
        if (Math.random() < 0.3) S.queue.push({ at: sec(300, 1500), kind: 'dmstart', who: c.id });
      }
    });
    save();
  },

  /* ---------- the human commented or replied in a thread ---------- */
  async replyInThread(post, mine, target) {
    const root = mine.parent ? post.comments.find((c) => c.id === mine.parent) || mine : mine;
    const thread = post.comments.filter((c) => c.id === root.id || c.parent === root.id).sort((a, b) => a.at - b.at);
    const name = (id) => (id === 'me' ? '@' + S.me.handle + ' (the human)' : '@' + (charById(id) || {}).handle);
    const author = post.author === 'me' ? `the human ${meDesc()}` : name(post.author);
    const extras = shuffle(S.chars.filter((c) => c.id !== target.id)).slice(0, 3);
    const text = `Post by ${author}:
"""${post.text || '(photo)'}"""

Comment thread so far:
${thread.map((c) => `${name(c.author)}: ${c.text}`).join('\n')}

The human just wrote the last message. Write the reply of this character (required):
${persona(target)}
Optionally ONE of these characters may also join with a short reply (only if natural, maybe 30% of the time):
${extras.map(persona).join('\n')}

Return JSON: {"replies":[{"handle":"${target.handle}","text":"..."}],"likeHuman":true}`;
    const j = await callJSON(text, 600);
    (j.replies || []).forEach((r, i) => {
      const c = charByHandle(r.handle); if (!c || !r.text) return;
      S.queue.push({ at: sec(i ? 25 : 5, i ? 90 : 35), kind: 'comment', post: post.id, who: c.id, text: String(r.text).trim(), parent: root.id });
    });
    if (j.likeHuman !== false) S.queue.push({ at: sec(4, 30), kind: 'likecomment', post: post.id, comment: mine.id, who: target.id });
    save();
  },

  /* ---------- new posts (and stories) from characters ---------- */
  async generateFeed(n = 4, only = null) {
    const pool = S.chars.filter((c) => S.followsByMe.includes(c.id));
    const authors = only || shuffle(pool.length >= n ? pool : S.chars).slice(0, Math.min(n, S.chars.length));
    const myLast = S.posts.filter((p) => p.author === 'me').slice(0, 2).map((p) => p.text).filter(Boolean);
    const used = new Set(S.posts.flatMap((p) => [p.photo]).filter(Boolean));
    const spare = {};
    authors.forEach((c) => { const st = typeof STARTER !== 'undefined' && STARTER[c.id]; if (st) spare[c.handle] = st.spare.filter((s) => !used.has(s.photo)); });
    const spareText = Object.entries(spare).filter(([, l]) => l.length).map(([h, l]) => `@${h}: ${l.map((s) => `"${s.photo}" = ${s.desc}`).join('; ')}`).join('\n');
    const storyBy = shuffle(S.chars.filter((c) => S.followsByMe.includes(c.id))).slice(0, 3);
    const text = `Write ONE new Instagram-style post for each of these characters:
${authors.map(persona).join('\n')}

Posts can be about their day, their interests, an opinion, something funny, a question to followers. Make them feel alive and different.
${myLast.length ? `Sometimes (not always) a character may mention the human @${S.me.handle}, whose recent posts were: ${myLast.map((x) => '"' + x.slice(0, 120) + '"').join(', ')}.` : ''}
Each post may get 0–2 short comments from OTHER characters, chosen from: ${S.chars.slice(0, 30).map((c) => '@' + c.handle).join(', ')}.
About 80% of posts have photos. "images" is a list of 1 to 3 short English scene descriptions (3 = a carousel, use it sometimes): where she is, what she is doing and what she is wearing (always modest, covered clothing), e.g. "sitting in a cafe holding a latte, wearing a beige cardigan". She is in her own photos; do not describe her face or hair (that is fixed). A text-only post has "images": [].
Add a "location" sometimes (a real place or city, or empty).
Captions are short and natural like real Instagram captions, sometimes with 1–3 hashtags.
${spareText ? `These characters have real photos in their camera roll. If one fits, use it by putting its path in "photo" (then "images" can be []):\n${spareText}\n` : ''}
Also write 1 short story for each of: ${storyBy.map((c) => '@' + c.handle).join(', ')} ("image": a scene like above, "text": a few words shown on the story or empty).
Return JSON: {"posts":[{"handle":"...","text":"...","location":"","photo":"path or empty","images":["..."],"comments":[{"handle":"...","text":"..."}]}],"stories":[{"handle":"...","image":"...","text":""}]}`;
    const j = await callJSON(text, 1800);
    const now = Date.now();
    (j.posts || []).forEach((p, i) => {
      const c = charByHandle(p.handle); if (!c || !p.text) return;
      const at = now - i * randi(60, 900) * 1000;
      const likers = shuffle(S.chars.filter((x) => x.id !== c.id)).slice(0, randi(2, 7)).map((x) => x.id);
      const own = spare[c.handle] && spare[c.handle].find((s) => s.photo === p.photo);
      const imgs = (Array.isArray(p.images) ? p.images : p.image ? [p.image] : []).map(String).filter(Boolean).slice(0, 3);
      const post = { id: uid(), author: c.id, text: String(p.text).trim(), location: String(p.location || '').slice(0, 60), photo: own ? own.photo : undefined, imgs: own ? [] : imgs, at, likes: randi(40, 2400) + likers.length, likers, likedByMe: false, comments: [] };
      (p.comments || []).forEach((cm, k) => { const w = charByHandle(cm.handle); if (w && cm.text && w.id !== c.id) post.comments.push({ id: uid(), author: w.id, text: String(cm.text).trim(), at: at + (k + 1) * randi(60, 600) * 1000, parent: null, likes: randi(0, 40) }); });
      S.posts.push(post);
    });
    (j.stories || []).forEach((st) => {
      const c = charByHandle(st.handle); if (!c || !st.image) return;
      (S.stories[c.id] = S.stories[c.id] || []).push({ id: uid(), at: now - randi(1, 120) * 60000, prompt: String(st.image), text: String(st.text || '').slice(0, 80), seed: randi(1, 9) });
    });
    S.posts.sort((a, b) => b.at - a.at);
    S.lastFeedGen = now; prune(); save();
  },

  /* ---------- direct messages ---------- */
  async dmReply(cid, { start = false, hint = '' } = {}) {
    const c = charById(cid); if (!c) return;
    const msgs = (S.dms[cid] = S.dms[cid] || []);
    const line = (m) => {
      if (m.kind === 'post') { const p = S.posts.find((x) => x.id === m.postId); return `(shared a post by @${p ? handleOf(p.author) : '?'}: "${p ? (p.text || '').slice(0, 140) : ''}") ${m.text || ''}`; }
      if (m.kind === 'story') return `(replied to ${m.from === 'me' ? 'your' : 'their'} story${m.story && m.story.desc ? ': ' + m.story.desc : ''}) ${m.text || ''}`;
      if (m.kind === 'photo') return m.from === 'me' ? `(sent a photo) ${m.text || ''}` : `(you sent a photo: ${m.prompt || ''}) ${m.text || ''}`;
      if (m.kind === 'voice') return `(voice message) ${m.text}`;
      if (m.kind === 'call') return `(${m.video ? 'video' : 'phone'} call${m.secs ? ', ' + Math.round(m.secs / 60) + ' min' : ', not answered'})`;
      return m.text;
    };
    const hist = msgs.slice(-30).map((m) => ({ role: m.from === 'me' ? 'user' : 'assistant', content: line(m) }));
    const lastMe = [...msgs].reverse().find((m) => m.from === 'me');
    if (lastMe && lastMe.kind === 'photo' && lastMe === msgs[msgs.length - 1]) {
      const im = await imgOf(lastMe.media);
      if (im) hist[hist.length - 1] = { role: 'user', content: [{ type: 'text', text: line(lastMe) + ' (the photo is attached)' }, { type: 'image_url', image_url: { url: im } }] };
    }
    const vn = S.settings.voiceNotes || 'some';
    const sys = `You are ${c.name} (@${c.handle}) on the photo social network Sada, chatting in private messages with ${meDesc()}.
Bio: ${c.bio}. ${c.category ? 'You are a ' + c.category + (c.city ? ' in ' + c.city : '') + '. ' : ''}Personality & style: ${c.personality}. Language: ${langDesc(c.lang)}.
Stay fully in character as a real person. Never say you are an AI. Write like real text messages: short and natural.
Reply with JSON only: {"messages":[{"type":"text","text":"..."}],"heart":false}
- Usually 1 message, sometimes 2 short ones in a row (like real texting).
- "type":"voice" = a voice note (its "text" is what you say out loud, natural spoken style). ${vn === 'off' ? 'Never use voice notes.' : vn === 'often' ? 'Use a voice note quite often (about 1 in 3 replies).' : 'Use a voice note now and then (about 1 in 6 replies), when it feels natural.'}
- "type":"photo" with "scene" (where you are, what you are doing, what you are wearing — always modest, covered clothing) and an optional "text" caption: only when the human asks for a picture/selfie or it is very natural to show something. Never anything revealing or sexual; if asked for that, refuse playfully and stay kind.
- "heart": true if you would react with a heart to their last message.`;
    const messages = [{ role: 'system', content: sys }, ...hist];
    if (start) messages.push({ role: 'user', content: '(You just started following this person. Send them a short friendly first message about something from their profile or posts.)' });
    if (hint) messages.push({ role: 'user', content: `(${hint})` });
    const raw = (await AI.chat(messages, { max: 450 })).trim();
    let out = [];
    let heart = false;
    try { const j = AI.json(raw); out = Array.isArray(j.messages) ? j.messages : []; heart = !!j.heart; } catch (e) { out = [{ type: 'text', text: raw.replace(/^"|"$/g, '') }]; }
    out = out.filter((m) => m && (m.text || m.scene)).slice(0, 3);
    if (!out.length) return [];
    if (heart && lastMe && !lastMe.herLike) lastMe.herLike = true;
    msgs.forEach((m) => { if (m.from === 'me') m.seen = true; });
    const added = [];
    for (const m of out) {
      const base = { id: uid(), from: 'them', at: Date.now() };
      if (m.type === 'photo' && m.scene && S.settings.charImages !== false) added.push({ ...base, kind: 'photo', prompt: String(m.scene), seed: randi(1, 9), text: String(m.text || '') });
      else if (m.type === 'voice' && m.text && vn !== 'off') added.push({ ...base, kind: 'voice', text: String(m.text) });
      else if (m.text) added.push({ ...base, text: String(m.text) });
    }
    msgs.push(...added);
    if (start) notify('dm', cid);
    prune(); save();
    return added;
  },

  /* ---------- the human shared a story ---------- */
  reactToMyStory(story) {
    const pool = story.cf ? S.chars.filter((c) => S.closeFriends.includes(c.id)) : S.chars.filter((c) => S.followsMe.includes(c.id) || S.followsByMe.includes(c.id));
    const viewers = shuffle(pool).slice(0, randi(6, 14));
    viewers.forEach((c, i) => {
      S.queue.push({ at: sec(i < 3 ? 10 : 60, i < 3 ? 120 : 2400), kind: 'storyview', story: story.id, who: c.id });
      if (Math.random() < 0.35) S.queue.push({ at: sec(120, 2600), kind: 'storylike', story: story.id, who: c.id });
    });
    viewers.slice(0, randi(1, 2)).forEach((c) => S.queue.push({ at: sec(90, 1800), kind: 'storyreply', story: story.id, who: c.id }));
    if (story.ask) shuffle(viewers).slice(0, randi(2, 5)).forEach((c) => S.queue.push({ at: sec(40, 1500), kind: 'storyask', story: story.id, who: c.id }));
    save();
  },
  /* ---------- the human followed someone ---------- */
  onFollow(cid) {
    if (S.followsMe.includes(cid) || Math.random() > 0.55) return;
    S.queue.push({ at: sec(20, 600), kind: 'follow', who: cid });
    if (Math.random() < 0.35) S.queue.push({ at: sec(200, 1500), kind: 'dmstart', who: cid });
    save();
  },

  /* ---------- the scheduler: apply reactions when they are due ---------- */
  ticking: false,
  async tick() {
    if (this.ticking) return; this.ticking = true;
    const changed = { posts: new Set(), dms: new Set(), notifs: false, stories: false };
    try {
      const now = Date.now(), due = S.queue.filter((q) => q.at <= now);
      if (!due.length) return;
      S.queue = S.queue.filter((q) => q.at > now);
      for (const q of due.sort((a, b) => a.at - b.at)) {
        if (q.who && isBlocked(q.who)) continue;
        const post = q.post && S.posts.find((p) => p.id === q.post);
        const story = q.story && S.myStories.find((s) => s.id === q.story);
        if (q.kind === 'like' && post && !post.likers.includes(q.who)) { post.likers.push(q.who); post.likes++; if (post.author === 'me') { notify('like', q.who, post.id); changed.notifs = true; } changed.posts.add(post.id); }
        if (q.kind === 'comment' && post && q.text) {
          post.comments.push({ id: uid(), author: q.who, text: q.text, at: now, parent: q.parent || null, likes: randi(0, 3) });
          const toMe = post.author === 'me' || (q.parent && post.comments.some((c) => c.id === q.parent && c.author === 'me'));
          if (toMe) { notify(q.parent && post.author !== 'me' ? 'reply' : 'comment', q.who, post.id, { text: q.text }); changed.notifs = true; }
          changed.posts.add(post.id);
        }
        if (q.kind === 'likecomment' && post) { const cm = post.comments.find((c) => c.id === q.comment); if (cm && !cm.likedBy) { cm.likedBy = q.who; cm.likes = (cm.likes || 0) + 1; notify('likeComment', q.who, post.id, { text: cm.text }); changed.notifs = true; changed.posts.add(post.id); } }
        if (q.kind === 'follow' && !S.followsMe.includes(q.who) && !(S.requests || []).includes(q.who)) {
          if (S.settings.private) { S.requests.push(q.who); notify('request', q.who); } else { S.followsMe.push(q.who); notify('follow', q.who); }
          changed.notifs = true;
        }
        if (q.kind === 'storyview' && story && !story.viewers.includes(q.who)) { story.viewers.push(q.who); if (story.poll && Math.random() < 0.75) story.poll.votes[q.who] = Math.random() < 0.55 ? 'a' : 'b'; changed.stories = true; }
        if (q.kind === 'storylike' && story && !story.likes.includes(q.who)) { story.likes.push(q.who); if (!story.viewers.includes(q.who)) story.viewers.push(q.who); notify('storyLike', q.who, null, { story: story.id }); changed.notifs = true; changed.stories = true; }
        if (q.kind === 'storyreply' && story) {
          this.dmReply(q.who, { hint: `You just watched the human's story${story.text ? ' that says "' + story.text + '"' : ''}${story.caption ? ' (' + story.caption + ')' : ''}. Reply to the story in a short message.` })
            .then((added) => { if (added && added[0]) { added[0].kind = added[0].kind || 'story'; added[0].story = { media: story.media, mine: true, desc: story.text || '' }; } notify('dm', q.who); save(); onEngine({ dms: new Set([q.who]), notifs: true }); })
            .catch(() => {});
        }
        if (q.kind === 'dmstart' && !(S.dms[q.who] || []).length) this.dmReply(q.who, { start: true }).then(() => onEngine({ dms: new Set([q.who]), notifs: true })).catch(() => {});
        if (q.kind === 'storyask' && story) answerAsk(story, q.who).catch(() => {});
        if (q.kind === 'dmreply') this.dmReply(q.who, { hint: q.hint || '' }).then(() => { notify('dm', q.who); onEngine({ dms: new Set([q.who]), notifs: true }); }).catch(() => {});
      }
      save();
    } finally { this.ticking = false; onEngine(changed); }
  },
  typingOn(postId) { const soon = Date.now() + 25000; return S.queue.some((q) => q.post === postId && q.kind === 'comment' && q.at < soon); },
};

/* keep the saved state from growing forever (oldest posts of characters go first) */
function prune() {
  if (S.posts.length > 600) {
    const keep = S.posts.filter((p) => p.author === 'me' || p.saved);
    const rest = S.posts.filter((p) => !(p.author === 'me' || p.saved)).sort((a, b) => b.at - a.at).slice(0, 600 - keep.length);
    S.posts = [...keep, ...rest].sort((a, b) => b.at - a.at);
  }
  Object.keys(S.dms).forEach((k) => { if (S.dms[k].length > 400) S.dms[k] = S.dms[k].slice(-400); });
  const day = Date.now() - 2 * 86400000;
  Object.keys(S.stories).forEach((k) => { S.stories[k] = S.stories[k].filter((s) => s.at > day); });
}
