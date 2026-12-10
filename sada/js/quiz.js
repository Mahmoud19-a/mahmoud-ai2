'use strict';
/* Quiz sticker on their stories: guess the right answer, see if you were right and how others answered. */

Object.assign(STR.en, { qz_quiz: 'Quiz', qz_right: 'You got it!', qz_wrong: 'Not quite', qz_people: '{n} answers' });
Object.assign(STR.ar, { qz_quiz: 'اختبار', qz_right: 'صح عليك!', qz_wrong: 'مش هيك', qz_people: '{n} إجابة' });

const QUIZ_EN = [
  ["What's my favorite season?", ['Spring 🌸', 'Summer ☀️', 'Autumn 🍂', 'Winter ❄️']],
  ['Coffee or tea?', ['Coffee ☕', 'Tea 🍵', 'Both!', 'Neither']],
  ['What did I have for breakfast?', ['Pancakes 🥞', 'Croissant 🥐', 'Just coffee', 'Fruit 🍓']],
  ['Which city is next on my list?', ['Paris', 'Tokyo', 'Istanbul', 'New York']],
  ["What's my comfort food?", ['Pizza 🍕', 'Pasta 🍝', 'Sushi 🍣', 'Ice cream 🍦']],
  ['Morning person or night owl?', ['Morning 🌅', 'Night 🌙', 'Depends on the day']],
  ['How many cups of coffee today?', ['1', '2', '3', 'I lost count']],
];
const QUIZ_AR = [
  ['شو فصلي المفضّل؟', ['الربيع 🌸', 'الصيف ☀️', 'الخريف 🍂', 'الشتا ❄️']],
  ['قهوة ولا شاي؟', ['قهوة ☕', 'شاي 🍵', 'التنين!', 'ولا شي']],
  ['شو فطرت اليوم؟', ['منقوشة 🫓', 'كرواسون 🥐', 'بس قهوة', 'فواكه 🍓']],
  ['شو المدينة الجاية بقائمتي؟', ['باريس', 'طوكيو', 'إسطنبول', 'نيويورك']],
  ['شو أكلي المفضّل وقت الزهق؟', ['بيتزا 🍕', 'باستا 🍝', 'سوشي 🍣', 'بوظة 🍦']],
  ['صباحية ولا سهّيرة؟', ['صباحية 🌅', 'سهّيرة 🌙', 'حسب اليوم']],
  ['كم فنجان قهوة شربت اليوم؟', ['1', '2', '3', 'ضيّعت العد']],
];
function charQuiz(id, sid) {
  if (hashN('poll' + sid) % 4 === 0 || charSlider(id, sid) || charAsk(id, sid) || mixN(sid + ':qz') % 3 !== 0) return null;
  const list = speaksAr(charById(id)) ? QUIZ_AR : QUIZ_EN, [q, opts] = list[mixN(sid + 'qq') % list.length];
  // a stable spread of earlier answers, with the right one usually ahead
  const right = mixN(sid + 'qr') % opts.length, votes = opts.map((_, k) => 6 + (mixN(sid + 'qv' + k) % 30) + (k === right ? 25 : 0));
  return { q, opts, right, votes };
}
function quizHTML(qz, sid) {
  const my = (S.quizVotes || {})[sid], done = my != null;
  const votes = qz.votes.map((v, k) => v + (k === my ? 1 : 0)), tot = votes.reduce((a, b) => a + b, 0);
  return `<div class="st-quiz ${done ? 'done' : ''}" data-sid="${esc(sid)}"><div class="qz-q" dir="auto">${esc(qz.q)}</div>
    <div class="qz-o">${qz.opts.map((o, k) => {
      const cls = !done ? '' : k === qz.right ? 'right' : k === my ? 'wrong' : 'dim';
      return `<button type="button" class="${cls}" data-k="${k}"><i>${done && k === qz.right ? icon('check', 14, 3) : done && k === my ? icon('x', 14, 3) : String.fromCharCode(65 + k)}</i><span>${esc(o)}</span>${done ? `<b>${Math.round(votes[k] / tot * 100)}%</b><em style="width:${votes[k] / tot * 100}%"></em>` : ''}</button>`;
    }).join('')}</div>${done ? `<small class="qz-n">${t(my === qz.right ? 'qz_right' : 'qz_wrong')} · ${t('qz_people').replace('{n}', fmtN(tot))}</small>` : ''}</div>`;
}
function bindQuiz(w) {
  w.addEventListener('click', (e) => {
    const b = e.target.closest('.st-quiz button'), box = b && b.closest('.st-quiz');
    if (!b || box.classList.contains('done')) return;
    e.stopPropagation();
    const sid = box.dataset.sid, k = +b.dataset.k, it = Story.cur(); if (!it || !it.quiz) return;
    S.quizVotes = S.quizVotes || {}; S.quizVotes[sid] = k; save();
    box.outerHTML = quizHTML(it.quiz, sid);
    const nb = $(`.st-quiz[data-sid="${CSS.escape(sid)}"]`, w);
    if (nb) nb.classList.add(k === it.quiz.right ? 'yay' : 'nope');
    if (k === it.quiz.right) {
      const burst = document.createElement('div'); burst.className = 'sl-burst'; burst.innerHTML = Array.from({ length: 9 }, (_, i) => `<i style="--a:${i * 40}deg;--d:${i * 25}ms">🎉</i>`).join('');
      Story.el().appendChild(burst); setTimeout(() => burst.remove(), 1100);
    } else if (navigator.vibrate) navigator.vibrate([20, 40, 20]);
    if (Math.random() < 0.35) S.queue.push({ at: sec(30, 600), kind: 'dmreply', who: Story.owner, hint: `The human answered "${it.quiz.opts[k]}" on your story quiz "${it.quiz.q}" (the right answer was "${it.quiz.opts[it.quiz.right]}"). Send a short playful message about it.` });
    Story.paused = true; setTimeout(() => { Story.paused = false; }, 1400);
  }, true);
}

/* ---------- countdown sticker: "trip in 3 days" with a live clock and a reminder toggle ---------- */
Object.assign(STR.en, { cd_remind: 'Remind me', cd_on: 'Reminder on', cd_set: "We'll remind you", cd_d: 'days', cd_h: 'hours', cd_m: 'min', cd_s: 'sec', cd_now: "It's today! 🎉" });
Object.assign(STR.ar, { cd_remind: 'ذكّرني', cd_on: 'التذكير شغّال', cd_set: 'رح نذكّرك', cd_d: 'يوم', cd_h: 'ساعة', cd_m: 'دقيقة', cd_s: 'ثانية', cd_now: 'اليوم! 🎉' });
const CD_EN = ['Trip ✈️', 'Birthday 🎂', 'Exam week 📚', 'Concert 🎶', 'Summer break ☀️', 'Graduation 🎓', 'Road trip 🚗'];
const CD_AR = ['السفرة ✈️', 'عيد ميلادي 🎂', 'أسبوع الامتحانات 📚', 'الحفلة 🎶', 'العطلة الصيفية ☀️', 'التخرّج 🎓', 'رحلة بالسيارة 🚗'];
function charCountdown(id, sid, at) {
  if (hashN('poll' + sid) % 4 === 0 || charSlider(id, sid) || charAsk(id, sid) || charQuiz(id, sid) || mixN(sid + ':cd') % 3 !== 0) return null;
  const list = speaksAr(charById(id)) ? CD_AR : CD_EN;
  return { title: list[mixN(sid + 'ct') % list.length], to: (at || Date.now()) + (1 + mixN(sid + 'cdd') % 9) * DAY + (mixN(sid + 'cdh') % 20) * 3600000 };
}
function cdParts(ms) { ms = Math.max(0, ms); const s = Math.floor(ms / 1000); return [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60]; }
function countdownHTML(cd, sid) {
  const on = !!(S.cdRemind || {})[sid], left = cd.to - Date.now(), [d, h, m, s] = cdParts(left);
  const box = (v, k) => `<span><b>${String(v).padStart(2, '0')}</b><small>${t(k)}</small></span>`;
  return `<div class="st-cd" data-sid="${esc(sid)}" data-to="${cd.to}"><div class="cd-t" dir="auto">${esc(cd.title)}</div>
    ${left > 0 ? `<div class="cd-n" dir="ltr">${box(d, 'cd_d')}${box(h, 'cd_h')}${box(m, 'cd_m')}${box(s, 'cd_s')}</div>` : `<div class="cd-now">${t('cd_now')}</div>`}
    <button type="button" class="cd-r ${on ? 'on' : ''}">${icon(on ? 'check' : 'bell', 16)}<span>${t(on ? 'cd_on' : 'cd_remind')}</span></button></div>`;
}
setInterval(() => {
  document.querySelectorAll('.st-cd[data-to]').forEach((el) => {
    const b = el.querySelectorAll('.cd-n b'); if (b.length !== 4) return;
    cdParts(+el.dataset.to - Date.now()).forEach((v, k) => { b[k].textContent = String(v).padStart(2, '0'); });
  });
}, 1000);
function bindCountdown(w) {
  w.addEventListener('click', (e) => {
    const b = e.target.closest('.st-cd .cd-r'); if (!b) return;
    e.stopPropagation();
    const box = b.closest('.st-cd'), sid = box.dataset.sid, it = Story.cur(); if (!it || !it.cd) return;
    S.cdRemind = S.cdRemind || {};
    if (S.cdRemind[sid]) delete S.cdRemind[sid]; else { S.cdRemind[sid] = it.cd.to; toast(t('cd_set'), 1400); }
    save(); box.outerHTML = countdownHTML(it.cd, sid);
  }, true);
}
