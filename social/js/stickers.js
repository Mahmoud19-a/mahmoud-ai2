'use strict';
/* Story stickers: "ask me a question" (on your stories and theirs) and the emoji slider. */

Object.assign(STR.en, {
  sk_ask: 'Questions', sk_askDef: 'Ask me a question', sk_askPh: 'Type something…', sk_askAdd: 'Add question', sk_askRm: 'Remove question', sk_send: 'Send',
  sk_responses: 'Responses', sk_noResp: 'No responses yet', sk_sent: 'Sent', sk_slide: 'Slide to rate', sk_avg: 'Average', nStoryAsk: 'answered your question',
  sk_reply: 'Reply',
});
Object.assign(STR.ar, {
  sk_ask: 'أسئلة', sk_askDef: 'اسألني سؤال', sk_askPh: 'اكتب شي…', sk_askAdd: 'إضافة سؤال', sk_askRm: 'إزالة السؤال', sk_send: 'إرسال',
  sk_responses: 'الردود', sk_noResp: 'ما في ردود لسا', sk_sent: 'انبعت', sk_slide: 'اسحب لتقيّم', sk_avg: 'المعدّل', nStoryAsk: 'جاوب على سؤالك',
  sk_reply: 'رد',
});
NOTIF_TEXT.storyAsk = 'nStoryAsk';

/* ---------- which of their stories carry a sticker (stable per story) ---------- */
const SLIDERS_EN = [['How cute is this?', '🥹'], ['Rate my outfit', '🔥'], ['Coffee level today', '☕'], ['How excited for the weekend?', '🥳'], ['Love it or not?', '😍'], ['How hungry are you rn', '🍕']];
const SLIDERS_AR = [['قديش حلو هاد؟', '🥹'], ['قيّم لبسي', '🔥'], ['مستوى القهوة اليوم', '☕'], ['قديش متحمسين للويكند؟', '🥳'], ['حبيتوه؟', '😍'], ['قديش جوعانين هلق', '🍕']];
const ASKS_EN = ['Ask me anything ✨', 'Recommend me a book 📚', 'What should I post next?', 'Song recs? 🎧', 'Where should I travel next? ✈️'];
const ASKS_AR = ['اسألوني أي شي ✨', 'نصحوني بكتاب 📚', 'شو أنزّل بعدين؟', 'اقترحولي أغاني 🎧', 'وين أسافر المرة الجاية؟ ✈️'];
const mixN = (s) => { let h = hashN(s); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d) >>> 0; h ^= h >>> 12; return h >>> 0; };
function charSlider(id, sid) {
  if (hashN('poll' + sid) % 4 === 0 || mixN(sid + ':sl') % 4 !== 0) return null;
  const list = speaksAr(charById(id)) ? SLIDERS_AR : SLIDERS_EN, k = hashN(sid + 's') % list.length;
  return { q: list[k][0], e: list[k][1], avg: 58 + (hashN(sid + 'a') % 38), n: 40 + (hashN(sid + 'n') % 700) };
}
function charAsk(id, sid) {
  if (hashN('poll' + sid) % 4 === 0 || charSlider(id, sid) || mixN(sid + ':ask') % 3 !== 0) return null;
  const list = speaksAr(charById(id)) ? ASKS_AR : ASKS_EN;
  return { q: list[hashN(sid + 'q') % list.length] };
}

/* ---------- emoji slider ---------- */
function sliderHTML(sl, sid) {
  const my = (S.sliderVotes || {})[sid];
  const avg = my == null ? sl.avg : Math.round((sl.avg * sl.n + my) / (sl.n + 1));
  return `<div class="st-slider ${my != null ? 'done' : ''}" data-sid="${esc(sid)}"><div class="sq" dir="auto">${esc(sl.q)}</div>
    <div class="sl-track" dir="ltr"><i class="sl-fill" style="width:${my != null ? my : 0}%"></i><span class="sl-emo" style="left:${my != null ? my : 0}%">${sl.e}</span>
    ${my != null ? `<span class="sl-avg" style="left:${avg}%" title="${t('sk_avg')}">${avatar('me', 22, { ring: false })}</span>` : ''}</div></div>`;
}
function bindSlider(w) {
  w.addEventListener('pointerdown', (e) => {
    const box = e.target.closest('.st-slider'); if (!box || box.classList.contains('done')) return;
    const tr = $('.sl-track', box), emo = $('.sl-emo', box), fill = $('.sl-fill', box); if (!tr) return;
    e.preventDefault(); e.stopPropagation();
    Story.paused = true;
    const at = (x) => { const r = tr.getBoundingClientRect(); return Math.max(0, Math.min(100, Math.round((x - r.left) / r.width * 100))); };
    const move = (ev) => { const v = at(ev.clientX); emo.style.left = v + '%'; fill.style.width = v + '%'; emo.style.transform = `translate(-50%, -50%) scale(${1 + v / 70})`; box.dataset.v = v; };
    move(e);
    const up = () => {
      document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up);
      const sid = box.dataset.sid, v = +box.dataset.v || 0, it = Story.cur();
      S.sliderVotes = S.sliderVotes || {}; S.sliderVotes[sid] = v; save();
      if (it && it.slider) {
        box.outerHTML = sliderHTML(it.slider, sid);
        const burst = document.createElement('div'); burst.className = 'sl-burst'; burst.innerHTML = Array.from({ length: 9 }, (_, i) => `<i style="--a:${i * 40}deg;--d:${i * 25}ms">${it.slider.e}</i>`).join('');
        Story.el().appendChild(burst); setTimeout(() => burst.remove(), 1100);
        if (Math.random() < 0.3) S.queue.push({ at: sec(30, 600), kind: 'dmreply', who: Story.owner, hint: `The human answered ${v}/100 on your story emoji slider "${it.slider.q}". Send a short playful message about it.` });
      }
      setTimeout(() => { Story.paused = false; }, 350);
    };
    document.addEventListener('pointermove', move); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
  });
}

/* ---------- question sticker ---------- */
function askHTML(ask, sid, mine) {
  const n = mine && ask.answers ? ask.answers.length : 0;
  return `<div class="st-ask" data-sid="${esc(sid)}"><span class="sa-av">${avatar(mine ? 'me' : Story.owner, 34, { ring: false })}</span><div class="sa-q" dir="auto">${esc(ask.q)}</div>
    ${mine ? `<button type="button" class="sa-in" data-act="stViewers">${n ? `${n} ${t('sk_responses')}` : t('sk_noResp')}</button>` : `<button type="button" class="sa-in" data-act="askOpen">${t('sk_askPh')}</button>`}</div>`;
}
function askAnswerSheet() {
  const it = Story.cur(); if (!it || !it.ask) return;
  Story.paused = true;
  sheet(`<div class="sh-h"><b>${icon('circle-help', 18)} ${esc(it.ask.q)}</b></div><div class="pad0"><textarea id="askT" class="gin" rows="3" dir="auto" maxlength="300" placeholder="${t('sk_askPh')}"></textarea></div>
    <div class="sh-foot"><button class="btn accent wide" data-act="askSend">${t('sk_send')}</button></div>`, (box) => { setTimeout(() => $('#askT', box).focus(), 300); });
}
function askEditSheet() {
  const c = App.create; if (!c) return;
  sheet(`<div class="sh-h"><b>${icon('circle-help', 18)} ${t('sk_ask')}</b></div><div class="pad0"><input id="askQ" class="gin" dir="auto" maxlength="60" value="${esc((c.ask && c.ask.q) || t('sk_askDef'))}"></div>
    <div class="sh-foot"><button class="btn accent wide" data-act="askStOk">${t('sk_askAdd')}</button>${c.ask ? `<button class="btn wide" data-act="askStRm" style="margin-top:8px">${t('sk_askRm')}</button>` : ''}</div>`, (box) => { const i = $('#askQ', box); setTimeout(() => { i.focus(); i.select(); }, 300); });
}
/* someone answers the question on your story */
const ASK_CANNED = { en: ['what are you up to this weekend?', 'fav song right now?', 'coffee or tea? ☕', 'where was this photo taken?', 'what are you reading lately?', 'best thing that happened this week?'],
  ar: ['شو عاملة بالويكند؟', 'شو أغنيتك المفضلة هلق؟', 'قهوة ولا شاي؟ ☕', 'وين انأخذت هالصورة؟', 'شو عم تقري هالفترة؟', 'شو أحلى شي صار معك هالأسبوع؟'] };
async function answerAsk(story, who) {
  const c = charById(who); if (!c || !story.ask) return null;
  let text = '';
  if (S.settings.apiKey) {
    try {
      const raw = await AI.chat([{ role: 'system', content: `You are ${c.name} (@${c.handle}) on the photo social network Sada. Personality: ${c.personality}. Language: ${langDesc(c.lang)}. Stay in character as a real person; never say you are an AI. Keep it friendly and wholesome.` },
        { role: 'user', content: `${meDesc()} posted a story with a question sticker that says "${story.ask.q}". Write what you type into the sticker: one short, natural line (a question for them, or an answer), no quotes.` }], { max: 80 });
      text = raw.trim().replace(/^["'“]|["'”]$/g, '').slice(0, 200);
    } catch (e) { text = ''; }
  }
  if (!text) { const used = (story.ask.answers || []).map((x) => x.text), pool = ASK_CANNED[speaksAr(c) ? 'ar' : 'en'].filter((x) => !used.includes(x)); text = pick(pool.length ? pool : ASK_CANNED.en); }
  story.ask.answers = story.ask.answers || [];
  if (story.ask.answers.some((a) => a.who === who)) return null;
  const a = { who, text, at: Date.now() };
  story.ask.answers.push(a);
  notify('storyAsk', who, null, { story: story.id, text });
  save(); onEngine({ notifs: true, stories: true });
  return a;
}

function askResponsesHTML(st) {
  const ans = (st.ask && st.ask.answers) || [];
  return `<div class="sec-h"><b>${icon('circle-help', 16)} ${t('sk_responses')} · ${ans.length}</b></div>${ans.length ? ans.slice().reverse().map((a) => `<div class="prow"><button data-act="char" data-id="${a.who}">${avatar(a.who, 44)}</button><button class="prow-b" data-act="char" data-id="${a.who}"><b dir="ltr">${esc(handleOf(a.who))}</b><small dir="auto" class="wrap2">${esc(a.text)}</small></button><button class="btn sm" data-act="dm" data-id="${a.who}">${t('sk_reply')}</button></div>`).join('') : `<p class="muted pad small">${t('sk_noResp')}</p>`}`;
}

Object.assign(ACTS, {
  askOpen: () => askAnswerSheet(),
  askSend: () => {
    const it = Story.cur(), v = String(($('#askT') || {}).value || '').trim(); if (!it || !v) return;
    const o = Story.owner; closeSheet();
    (S.dms[o] = S.dms[o] || []).push({ id: uid(), from: 'me', text: v, at: Date.now(), kind: 'story', story: { src: it.src, mine: false, desc: it.ask.q } });
    S.queue.push({ at: sec(10, 90), kind: 'dmreply', who: o, hint: `The human answered the question sticker on your story ("${it.ask.q}") with: "${v}". Reply to them.` });
    save(); toast(t('sk_sent'), 1300); setTimeout(() => { Story.paused = false; }, 300);
  },
  crStAsk: () => { syncCreate(); askEditSheet(); },
  askStOk: () => { const c = App.create; if (!c) return; const q = String(($('#askQ') || {}).value || '').trim() || t('sk_askDef'); c.ask = { q }; closeSheet(); render(true); },
  askStRm: () => { const c = App.create; if (!c) return; c.ask = null; closeSheet(); render(true); },
});
