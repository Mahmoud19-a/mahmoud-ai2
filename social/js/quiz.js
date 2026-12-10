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
