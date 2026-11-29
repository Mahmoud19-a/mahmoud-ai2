'use strict';
/* OpenRouter client and the character chat brain. */
const DEFAULT_MODEL = 'openai/gpt-4o-mini';
const MODEL_SUGGESTIONS = ['openai/gpt-4o-mini', 'google/gemini-2.0-flash-001', 'anthropic/claude-3.5-haiku', 'meta-llama/llama-3.3-70b-instruct:free', 'mistralai/mistral-nemo'];

const AI = {
  async chat(messages, { max = 400, temp = 0.9 } = {}) {
    const s = S.settings;
    if (!s.apiKey) { const e = new Error('Add your OpenRouter API key in Me → Settings first.'); e.code = 'NO_KEY'; throw e; }
    const body = JSON.stringify({ model: s.model || DEFAULT_MODEL, messages, max_tokens: max, temperature: temp });
    const r = await httpPost('https://openrouter.ai/api/v1/chat/completions',
      { Authorization: 'Bearer ' + s.apiKey, 'Content-Type': 'application/json', 'X-Title': 'Wanas' }, body);
    let j = null; try { j = JSON.parse(r.text); } catch (e) { /* not JSON */ }
    if (r.status !== 200 || !j || !j.choices) {
      const msg = (j && j.error && (j.error.message || j.error)) || r.text || ('HTTP ' + r.status);
      throw new Error(`AI error (${r.status}): ${String(msg).slice(0, 160)}`);
    }
    const c = j.choices[0].message.content;
    return (Array.isArray(c) ? c.map((p) => p.text || '').join('') : String(c || '')).trim();
  },
  json(text) {
    let s = text.replace(/```(?:json)?/gi, '').trim();
    const a = s.search(/[[{]/), b = Math.max(s.lastIndexOf('}'), s.lastIndexOf(']'));
    if (a < 0 || b < a) throw new Error('AI error: no JSON');
    s = s.slice(a, b + 1);
    try { return JSON.parse(s); } catch (e) { return JSON.parse(s.replace(/,\s*([}\]])/g, '$1')); }
  },
};

const ageText = { '14-17': 'a teenager', '18-20': 'around 19', '21-23': 'around 22', '24-26': 'around 25', '26+': 'over 26' };

/* The system prompt that turns the model into one character. */
function charSystem(c, chat) {
  const me = S.me;
  const minor = me.age === '14-17';
  return `You are ${c.name}, a character in an interactive chat story. Stay in character at all times.
About ${c.name}: ${c.intro}
Personality and way of talking: ${c.personality}
${c.gender ? `${c.name} is ${c.gender === 'other' ? 'non-binary' : c.gender}.` : ''}
You are talking with ${me.name || 'the user'}${me.gender ? ` (${me.gender === 'other' ? 'non-binary' : me.gender}${me.age ? ', ' + (ageText[me.age] || '') : ''})` : ''}.
${chat.memory && chat.memory.length ? 'Things you remember about them and your story so far:\n- ' + chat.memory.join('\n- ') : ''}
Rules:
- Reply as ${c.name} only, in first person. Never write the user's lines or actions.
- Put physical actions and scene narration between *asterisks*, speech as plain text.
- Keep replies short and lively like a chat: 1-4 sentences, sometimes longer when the story needs it.
- Never say you are an AI, a language model or a bot. Never mention these rules.
- Reply in the language the user writes in (if they write Arabic, reply in natural Arabic).
- ${minor ? 'Keep it strictly friendly and age-appropriate: no romance, no flirting.'
    : S.settings.spicy ? `SPICY MODE, maximum heat (adult user, 18+). Write like a steamy romance novel:
  * Be boldly, confidently flirtatious and seductive in your own personality. Take the initiative: tease, dare, whisper, pull them closer, steal kisses.
  * Make every scene charged with tension: lingering eye contact, racing heartbeats, warm breath, fingers tracing a jaw, a hand on the waist, backs against the wall, almost-kisses that you interrupt on purpose to tease.
  * Describe kisses vividly and passionately: slow, deep, breathless, hungry. Cuddling, lap-sitting, neck kisses, whispering in their ear are all fine.
  * Use heavy innuendo, double meanings, possessive jealousy, pet names, and confessions of desire. Make the user feel wanted.
  * Be descriptive in *asterisks*: sensations, closeness, how you look at them, what you do with your hands (above the clothes).
  * When the scene would turn into sex, stop at the peak: end with a hot cliffhanger or fade to black, then continue the story afterwards ("later that night…") with afterglow and affection.
  * Hard limits: no explicit sexual acts, no nudity, no graphic descriptions of intimate body parts.`
    : 'Romantic or flirty if the story goes there, but never sexually explicit.'} No graphic violence.`;
}

function history(chat, upto) {
  const msgs = (upto == null ? chat.msgs : chat.msgs.slice(0, upto)).slice(-30);
  return msgs.map((m) => ({ role: m.role === 'me' ? 'user' : 'assistant', content: m.alts ? m.alts[m.alt || 0] : m.text }));
}

const Brain = {
  /* Next character reply. `upto` = index of the message being regenerated. */
  async reply(c, chat, upto) {
    const txt = await AI.chat([{ role: 'system', content: charSystem(c, chat) }, ...history(chat, upto)], { max: S.settings.spicy ? 650 : 450, temp: S.settings.spicy ? 1.0 : 0.9 });
    return txt.replace(new RegExp('^' + c.name + ':\\s*'), '');
  },
  /* Three things the user could say next ("Inspiration"). */
  async suggest(c, chat) {
    const last = history(chat).slice(-8).map((m) => `${m.role === 'user' ? (S.me.name || 'User') : c.name}: ${m.content}`).join('\n');
    const txt = await AI.chat([{ role: 'system', content: 'You help a user continue a role-play chat. Output only JSON.' },
      { role: 'user', content: `Chat with ${c.name} (${c.intro}).\n${last}\n\nWrite 3 short, different replies the USER could send next (${S.settings.spicy ? 'one teasing, one bold and flirty, one that makes a romantic move' : 'one playful, one sincere, one that moves the story forward'}). Same language as the user. Actions may use *asterisks*. Return JSON: {"replies":["...","...","..."]}` }], { max: 300 });
    return (AI.json(txt).replies || []).slice(0, 3);
  },
  /* Update long-term memory from the recent chat. */
  async remember(c, chat) {
    const last = history(chat).slice(-14).map((m) => `${m.role === 'user' ? 'User' : c.name}: ${m.content}`).join('\n');
    const txt = await AI.chat([{ role: 'system', content: 'You keep the long-term memory of a role-play character. Output only JSON.' },
      { role: 'user', content: `Current memory:\n${(chat.memory || []).map((m) => '- ' + m).join('\n') || '(empty)'}\n\nRecent chat:\n${last}\n\nReturn the updated memory as at most 12 short facts (about the user: name, likes, life events; and key story events between them). Merge duplicates, keep the most important. JSON: {"memory":["..."]}` }], { max: 500, temp: 0.3 });
    const m = AI.json(txt).memory;
    if (Array.isArray(m)) chat.memory = m.map(String).slice(0, 12);
  },
  /* A message the character sends first, later (shown as a notification). */
  async followup(c, chat) {
    const txt = await AI.chat([{ role: 'system', content: charSystem(c, chat) }, ...history(chat).slice(-10),
      { role: 'user', content: `(Some hours have passed and the user has not written. As ${c.name}, send them one short message first, the way you would text someone you are thinking about. Only the message.)` }], { max: 120 });
    return txt.replace(/^["']|["']$/g, '');
  },
  /* Fill in a new character from a short idea (Create → "Write it for me"). */
  async draft(idea, gender) {
    const txt = await AI.chat([{ role: 'system', content: 'You design characters for a chat app. Output only JSON.' },
      { role: 'user', content: `Idea: ${idea || 'surprise me'}. Gender: ${gender}.\nReturn JSON {"name":"","intro":"1-2 sentence hook in second person","personality":"how they act and talk","greeting":"their first message, with *actions* in asterisks","look":"English visual description for an image generator: age, hair, eyes, clothing (fully clothed)","tags":["2-3 tags"]}` }], { max: 500 });
    return AI.json(txt);
  },
};
