'use strict';

/* ---------- voice (natural girl voice for DMs) ----------
   "ai": a natural voice from the user's OpenRouter key (gpt-4o audio voices).
   "phone": the best installed iPhone voice (Premium / Enhanced voices first). AI falls back to phone on any error. */
const AI_VOICES = ['shimmer', 'coral', 'sage', 'ballad'];
const VOICE_STYLE = 'a natural, warm young woman in her twenties, casual and friendly, like a voice note to a friend she likes';
const Voice = {
  speaking: null, loading: null, audio: null, cache: {}, el: null,
  unlock() { if (this.el) return; this.el = new Audio(); this.el.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA='; this.el.play().catch(() => {}); },
  clean(text) { return text.replace(/\*[^*]*\*/g, ' ').replace(/[\u{1F300}-\u{1FAFF}☀-➿❤️]/gu, '').replace(/\s+/g, ' ').trim(); },
  aiVoice(c) { return c.aiVoice || S.settings.aiVoice || AI_VOICES[hashN(c.id) % 3]; },
  pick(c) {
    const vs = (window.speechSynthesis && speechSynthesis.getVoices()) || [];
    const en = vs.filter((v) => /^en/i.test(v.lang));
    if (c.voice) { const v = vs.find((x) => x.name === c.voice); if (v) return v; }
    const fem = /ava|zoe|samantha|allison|susan|nicky|karen|moira|tessa|victoria|fiona|serena|kate|evie|stephanie|female|siri.*(voice ?[24])/i;
    const mal = /daniel|alex|fred|aaron|arthur|oliver|tom|rishi|gordon|male|evan|nathan/i;
    const female = c.gender !== 'male';
    const pool = en.filter((v) => (female ? fem : mal).test(v.name) && !(female && mal.test(v.name)));
    const quality = (v) => (/premium/i.test(v.name + v.voiceURI) ? 3 : /enhanced/i.test(v.name + v.voiceURI) ? 2 : 1);
    const best = (pool.length ? pool : en).slice().sort((a, b) => quality(b) - quality(a));
    if (!best.length) return vs[0] || null;
    const top = best.filter((v) => quality(v) === quality(best[0]));
    return top[hashN(c.id) % top.length];
  },
  bestPhoneVoiceName() { const v = this.pick({ id: 'x', gender: 'female' }); return v ? v.name : 'none'; },
  stop() {
    if (window.speechSynthesis) speechSynthesis.cancel();
    if (this.audio) { this.audio.pause(); this.audio.onended = this.audio.onerror = null; this.audio = null; }
    this.speaking = null; this.loading = null;
  },
  async speak(text, c, id) {
    c = c || { id: 'x', name: 'her' };
    const wasMe = this.speaking === id || this.loading === id;
    this.stop(); voiceRefresh();
    if (wasMe) return;
    const clean = this.clean(text); if (!clean) return;
    if (S.settings.voiceMode === 'ai' && S.settings.apiKey) {
      this.loading = id; voiceRefresh();
      try {
        const url = this.cache[id + this.aiVoice(c)] || (this.cache[id + this.aiVoice(c)] = await aiSpeech(clean, c, this.aiVoice(c)));
        if (this.loading !== id) return; // cancelled meanwhile
        this.loading = null; this.speaking = id;
        const a = this.el || new Audio(); a.src = url; this.audio = a;
        a.onended = a.onerror = () => { if (this.speaking === id) { this.speaking = null; this.audio = null; voiceRefresh(); } };
        voiceRefresh(); await a.play();
        return;
      } catch (e) {
        console.warn('AI voice failed', e);
        if (this.loading !== id && this.speaking !== id) return;
        this.loading = null; this.speaking = null;
        if (!Voice.warned) { Voice.warned = true; toast('AI voice did not work (' + String(e.message || e).slice(0, 80) + '). Using the iPhone voice.', 5000); }
      }
    }
    this.phone(clean, c, id);
  },
  phone(clean, c, id) {
    if (!window.speechSynthesis) { toast('Voice is not available here'); return; }
    const u = new SpeechSynthesisUtterance(clean);
    const v = this.pick(c); if (v) { u.voice = v; u.lang = v.lang; }
    if (/[؀-ۿ]/.test(clean)) { u.lang = 'ar-SA'; u.voice = (speechSynthesis.getVoices().find((x) => /^ar/i.test(x.lang)) || null); }
    u.pitch = 1.05;
    u.rate = 1.0;
    u.onend = u.onerror = () => { if (this.speaking === id) { this.speaking = null; voiceRefresh(); } };
    this.speaking = id; voiceRefresh();
    speechSynthesis.speak(u);
  },
};
if (window.speechSynthesis) { speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = () => {}; }
['touchend', 'click'].forEach((ev) => document.addEventListener(ev, () => Voice.unlock(), { once: true, capture: true }));

/* Ask OpenRouter for spoken audio (gpt-4o audio). Streams PCM16 at 24 kHz; we wrap it in a WAV file. */
async function aiSpeech(text, c, voice) {
  const s = S.settings;
  const body = JSON.stringify({
    model: s.voiceModel || 'openai/gpt-4o-audio-preview',
    modalities: ['text', 'audio'], audio: { voice, format: 'pcm16' }, stream: true,
    messages: [
      { role: 'system', content: `You are a voice actress playing ${c.name}: ${VOICE_STYLE}. Read the user's line aloud exactly as written, with natural emotion, breathing, pauses and intonation that fit the words (teasing, shy, happy, sad…). If the line is in Arabic, say it in natural spoken Arabic. Say only the line. Never add words, never answer it, never describe it.` },
      { role: 'user', content: text },
    ],
  });
  const r = await httpPost('https://openrouter.ai/api/v1/chat/completions',
    { Authorization: 'Bearer ' + s.apiKey, 'Content-Type': 'application/json', 'X-Title': 'Sada' }, body);
  if (r.status !== 200) {
    let m = r.text; try { const j = JSON.parse(r.text); m = (j.error && (j.error.message || j.error)) || m; } catch (e) { /* SSE or text */ }
    throw new Error(`HTTP ${r.status}: ${String(m).slice(0, 120)}`);
  }
  const parts = []; let full = null;
  for (const line of r.text.split('\n')) {
    const l = line.trim(); if (!l.startsWith('data:')) continue;
    const d = l.slice(5).trim(); if (!d || d === '[DONE]') continue;
    let j; try { j = JSON.parse(d); } catch (e) { continue; }
    if (j.error) throw new Error(j.error.message || 'stream error');
    const ch = j.choices && j.choices[0];
    const a = ch && ((ch.delta && ch.delta.audio) || (ch.message && ch.message.audio));
    if (a && a.data) parts.push(a.data);
  }
  if (!parts.length) { // maybe a non-streamed JSON reply
    try { const j = JSON.parse(r.text); const a = j.choices[0].message.audio; if (a && a.data) full = a.data; } catch (e) { /* none */ }
    if (!full) throw new Error('no audio in reply');
    return 'data:audio/wav;base64,' + full;
  }
  const chunks = parts.map((b) => Uint8Array.from(atob(b), (x) => x.charCodeAt(0)));
  const len = chunks.reduce((n, a) => n + a.length, 0);
  const wav = new Uint8Array(44 + len), dv = new DataView(wav.buffer);
  const str = (o, t) => [...t].forEach((ch, i) => dv.setUint8(o + i, ch.charCodeAt(0)));
  str(0, 'RIFF'); dv.setUint32(4, 36 + len, true); str(8, 'WAVE'); str(12, 'fmt '); dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true); dv.setUint16(22, 1, true); dv.setUint32(24, 24000, true); dv.setUint32(28, 48000, true);
  dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); str(36, 'data'); dv.setUint32(40, len, true);
  let o = 44; chunks.forEach((a) => { wav.set(a, o); o += a.length; });
  return URL.createObjectURL(new Blob([wav], { type: 'audio/wav' }));
}

function voiceRefresh() { if (typeof onVoiceState === 'function') onVoiceState(); }
