'use strict';
/* Reels sound: every reel gets its own original music, played live with Web Audio. No audio files.
   A seed (the post) picks a style, key, tempo, chords and a melody, so a reel always sounds the same. */
const Music = (() => {
  let ctx = null, master = null, verb = null, noise = null, track = null, want = null, wantAuthor = null, silent = null;
  const plucks = new Map();
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const pick = (r, a) => a[Math.floor(r() * a.length)];

  function init() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    try { ctx = new AC(); } catch (e) { return null; }
    graph(ctx);
    document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend().catch(() => {}); else if (track) ctx.resume().catch(() => {}); });
    return ctx;
  }
  function graph(c) {
    plucks.clear();
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -18; comp.knee.value = 12; comp.ratio.value = 3.5; comp.attack.value = 0.004; comp.release.value = 0.25;
    master = c.createGain(); master.gain.value = 0.8; master.connect(comp); comp.connect(c.destination);
    // reverb from a made-up room
    const sr = c.sampleRate, len = Math.floor(sr * 2.6), ir = c.createBuffer(2, len, sr);
    for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    verb = c.createConvolver(); verb.buffer = ir;
    const vg = c.createGain(); vg.gain.value = 0.5; verb.connect(vg); vg.connect(master);
    noise = c.createBuffer(1, sr, sr); const nd = noise.getChannelData(0); for (let i = 0; i < sr; i++) nd[i] = Math.random() * 2 - 1;
  }

  // iPhone: let music play even when the ring switch is on silent
  function iosPlayback() {
    try { if (navigator.audioSession) { navigator.audioSession.type = 'playback'; return; } } catch (e) { /* older Safari */ }
    if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.share) return; // our iPhone app already does this
    if (!/iP(hone|ad|od)|Macintosh/.test(navigator.userAgent) || !('ontouchend' in document)) return;
    if (!silent) {
      const n = 4000, b = new Uint8Array(44 + n), v = new DataView(b.buffer), w = (o, s) => { for (let i = 0; i < s.length; i++) b[o + i] = s.charCodeAt(i); };
      w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true); b.fill(128, 44);
      let s = ''; b.forEach((x) => { s += String.fromCharCode(x); });
      silent = new Audio('data:audio/wav;base64,' + btoa(s)); silent.loop = true; silent.setAttribute('playsinline', ''); silent.volume = 0.01;
    }
    silent.play().catch(() => {});
  }

  // call from a tap: browsers only allow sound after the user touches the page
  function unlock() {
    if (!init()) return;
    if (ctx.state !== 'running') {
      ctx.resume().catch(() => {});
      try { const b = ctx.createBufferSource(); b.buffer = ctx.createBuffer(1, 1, 22050); b.connect(ctx.destination); b.start(0); } catch (e) { /* ignore */ }
    }
    if (want) play(want); else if (track) iosPlayback();
  }

  /* ---------- instruments: (t start, m midi note, d length in s, v 0..1, out node) ---------- */
  function env(g, t, a, peak, dec, sus, d, rel) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setTargetAtTime(Math.max(peak * sus, 0.0001), t + a, dec);
    g.gain.setTargetAtTime(0.0001, t + Math.max(d, a + 0.01), rel);
  }
  function osc(type, f, t, end) { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.start(t); o.stop(end); return o; }
  const I = {
    keys(T, t, m, d, v) { // soft electric piano
      const f = mtof(m), end = t + d + 2, g = ctx.createGain(), mg = ctx.createGain();
      const car = osc('sine', f, t, end), mod = osc('sine', f, t, end);
      mg.gain.setValueAtTime(f * 1.6 * v, t); mg.gain.setTargetAtTime(f * 0.15, t, 0.25);
      mod.connect(mg); mg.connect(car.frequency);
      env(g, t, 0.006, 0.16 * v, 0.6, 0.35, d, 0.3);
      car.connect(g); g.connect(T.bus); g.connect(T.send);
    },
    pad(T, t, m, d, v) {
      const f = mtof(m), end = t + d + 3, g = ctx.createGain(), lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.Q.value = 0.4; lp.frequency.setValueAtTime(500, t); lp.frequency.linearRampToValueAtTime(T.st.padCut || 1400, t + d * 0.6);
      [-7, 7].forEach((c) => { const o = osc('sawtooth', f, t, end); o.detune.value = c; o.connect(lp); });
      env(g, t, 0.7, 0.05 * v, 1, 1, d, 0.6);
      lp.connect(g); g.connect(T.padBus); g.connect(T.send);
    },
    bass(T, t, m, d, v) {
      const f = mtof(m), end = t + d + 0.6, g = ctx.createGain(), lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 420;
      osc('triangle', f, t, end).connect(lp); const s = osc('sine', f, t, end), sg = ctx.createGain(); sg.gain.value = 0.8; s.connect(sg); sg.connect(lp);
      env(g, t, 0.008, 0.42 * v, 0.25, 0.7, d, 0.06);
      lp.connect(g); g.connect(T.bus);
    },
    pluck(T, t, m, d, v, bright = 0.5) { // plucked string (guitar / oud)
      const key = m + ':' + bright; let buf = plucks.get(key);
      if (!buf) {
        const sr = ctx.sampleRate, f = mtof(m), N = Math.max(2, Math.round(sr / f)), len = Math.floor(sr * 1.8);
        buf = ctx.createBuffer(1, len, sr); const x = buf.getChannelData(0); let last = 0;
        for (let i = 0; i < N; i++) { last = last + (1 - bright * 0.5) * 0.5 * ((Math.random() * 2 - 1) - last) + bright * 0.5 * ((Math.random() * 2 - 1) - last); x[i] = last; }
        for (let i = N; i < len; i++) x[i] = (x[i - N] + x[i - N + 1]) * 0.4985;
        buf.rate = (f * N) / sr; plucks.set(key, buf);
      }
      const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf; s.playbackRate.value = buf.rate;
      g.gain.setValueAtTime(0.3 * v, t); g.gain.setTargetAtTime(0.0001, t + d, 0.12);
      s.connect(g); g.connect(T.bus); g.connect(T.send); s.start(t); s.stop(t + d + 1);
    },
    bell(T, t, m, d, v) {
      const f = mtof(m), end = t + 3, g = ctx.createGain();
      [[1, 1], [2, 0.28], [3.01, 0.08]].forEach(([r, a]) => { const o = osc('sine', f * r, t, end), og = ctx.createGain(); og.gain.value = a; o.connect(og); og.connect(g); });
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.09 * v, t + 0.004); g.gain.setTargetAtTime(0.0001, t + 0.004, 0.5);
      g.connect(T.bus); g.connect(T.send);
    },
    synth(T, t, m, d, v) { // bright pluck for pop arps and leads
      const f = mtof(m), end = t + d + 0.5, g = ctx.createGain(), lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.Q.value = 3; lp.frequency.setValueAtTime(3800, t); lp.frequency.setTargetAtTime(500, t, 0.09);
      osc('sawtooth', f, t, end).connect(lp); const o2 = osc('square', f * 2, t, end), g2 = ctx.createGain(); g2.gain.value = 0.25; o2.connect(g2); g2.connect(lp);
      env(g, t, 0.003, 0.07 * v, 0.15, 0.3, d, 0.08);
      lp.connect(g); g.connect(T.bus); g.connect(T.send);
    },
    noiseHit(T, t, { type = 'highpass', f = 7000, q = 0.7, a = 0.001, dec = 0.03, peak = 0.2, to = T.drums }) {
      const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noise; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(0.0001, t + a, dec);
      s.connect(fl); fl.connect(g); g.connect(to); s.start(t, Math.random() * 0.5); s.stop(t + a + dec * 8);
    },
    kick(T, t, v) {
      const o = osc('sine', 150, t, t + 0.6), g = ctx.createGain();
      o.frequency.exponentialRampToValueAtTime(46, t + 0.09);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.9 * v, t + 0.003); g.gain.setTargetAtTime(0.0001, t + 0.01, 0.11);
      o.connect(g); g.connect(T.drums);
      if (T.pump) { const p = T.padBus.gain; p.cancelScheduledValues(t); p.setValueAtTime(0.35, t); p.setTargetAtTime(1, t + 0.02, 0.12); }
    },
    snare(T, t, v) {
      I.noiseHit(T, t, { type: 'bandpass', f: T.st.lofi ? 1500 : 2200, q: 0.6, dec: 0.06, peak: 0.32 * v });
      const o = osc('triangle', 190, t, t + 0.3), g = ctx.createGain(); g.gain.setValueAtTime(0.25 * v, t); g.gain.setTargetAtTime(0.0001, t, 0.04); o.connect(g); g.connect(T.drums);
    },
    clap(T, t, v) { [0, 0.011, 0.022].forEach((o, i) => I.noiseHit(T, t + o, { type: 'bandpass', f: 1200, q: 1.1, dec: i === 2 ? 0.06 : 0.008, peak: 0.3 * v })); },
    hat(T, t, v, open) { I.noiseHit(T, t, { f: 7500, dec: open ? 0.09 : 0.018, peak: 0.12 * v }); },
    shaker(T, t, v) { I.noiseHit(T, t, { type: 'bandpass', f: 6500, q: 0.9, a: 0.015, dec: 0.025, peak: 0.07 * v }); },
    rim(T, t, v) { I.noiseHit(T, t, { type: 'bandpass', f: 3200, q: 3, dec: 0.012, peak: 0.25 * v }); },
    doum(T, t, v) {
      const o = osc('sine', 120, t, t + 0.8), g = ctx.createGain(); o.frequency.exponentialRampToValueAtTime(72, t + 0.06);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.75 * v, t + 0.004); g.gain.setTargetAtTime(0.0001, t + 0.02, 0.16);
      o.connect(g); g.connect(T.drums);
    },
    tek(T, t, v) {
      I.noiseHit(T, t, { type: 'bandpass', f: 2600, q: 1.8, dec: 0.022, peak: 0.34 * v });
      const o = osc('sine', 780, t, t + 0.1), g = ctx.createGain(); g.gain.setValueAtTime(0.14 * v, t); g.gain.setTargetAtTime(0.0001, t, 0.012); o.connect(g); g.connect(T.drums);
    },
  };

  /* ---------- music theory ---------- */
  const MAJ = { I: [0, 4, 7, 11], ii: [2, 5, 9, 12], iii: [4, 7, 11, 14], IV: [5, 9, 12, 16], V: [7, 11, 14, 17], vi: [9, 12, 16, 19], I3: [0, 4, 7], IV3: [5, 9, 12], V3: [7, 11, 14], vi3: [9, 12, 16], iii3: [4, 7, 11] };
  const MIN = { i: [0, 3, 7, 10, 14], iv: [5, 8, 12, 15], VI: [8, 12, 15, 19], III: [3, 7, 10, 14], VII: [10, 14, 17, 21], v: [7, 10, 14, 17] };
  const HIJ = { I: [0, 4, 7], II: [1, 5, 8], iv: [5, 8, 12], vii: [10, 13, 17] };
  const P = (o, s) => s.split(' ').map((k) => o[k]);
  const STYLES = {
    lofi: { bpm: [72, 86], swing: 0.16, lofi: true, verb: 0.35, padCut: 1100, scale: [0, 2, 4, 7, 9], minScale: [0, 3, 5, 7, 10],
      progs: [P(MAJ, 'ii V I vi'), P(MAJ, 'IV iii vi I'), P(MAJ, 'I vi ii V'), P(MIN, 'i iv VII III'), P(MIN, 'i VI III VII')] },
    pop: { bpm: [100, 118], swing: 0, verb: 0.25, padCut: 2400, scale: [0, 2, 4, 7, 9],
      progs: [P(MAJ, 'I3 V3 vi3 IV3'), P(MAJ, 'vi3 IV3 I3 V3'), P(MAJ, 'I3 iii3 IV3 V3'), P(MAJ, 'IV3 I3 V3 vi3')] },
    acoustic: { bpm: [84, 98], swing: 0.08, verb: 0.3, padCut: 1200, scale: [0, 2, 4, 7, 9],
      progs: [P(MAJ, 'I3 vi3 IV3 V3'), P(MAJ, 'I3 V3 vi3 IV3'), P(MAJ, 'vi3 IV3 I3 V3'), P(MAJ, 'I3 IV3 vi3 V3')] },
    dreamy: { bpm: [66, 78], swing: 0, verb: 0.7, padCut: 1600, scale: [0, 2, 4, 7, 9],
      progs: [P(MAJ, 'I IV'), P(MAJ, 'I vi IV V'), P(MAJ, 'IV I V vi'), P(MAJ, 'vi IV I V')] },
    arabic: { bpm: [92, 104], swing: 0.05, verb: 0.35, padCut: 1800, scale: [0, 1, 4, 5, 7, 8, 10], hijaz: true,
      progs: [P(HIJ, 'I II I I'), P(HIJ, 'I iv II I'), P(HIJ, 'I vii II I'), P(HIJ, 'iv I II I')] },
  };

  // a melody: [step in 2 bars (0..31), length in steps, scale-step move]
  const RHYTHMS = [[0, 4, 6, 8, 12, 16, 20, 22, 24], [0, 3, 6, 8, 14, 16, 19, 22, 24, 28], [2, 4, 8, 10, 12, 18, 20, 24], [0, 6, 8, 12, 16, 22, 24, 26, 28], [0, 2, 4, 8, 16, 18, 20, 24]];
  function makeMotif(r, n) {
    const rh = pick(r, RHYTHMS), out = []; let deg = Math.floor(r() * 3);
    rh.forEach((s, i) => { const next = rh[i + 1] != null ? rh[i + 1] : 32; deg += pick(r, [-2, -1, -1, 1, 1, 2, 0]); deg = Math.max(-2, Math.min(n + 2, deg)); out.push({ s, len: Math.min(next - s, 8), deg }); });
    return out;
  }
  function degToMidi(scale, root, deg) { const n = scale.length, o = Math.floor(deg / n); return root + scale[((deg % n) + n) % n] + 12 * o; }
  function nearestChordTone(m, chord, root) {
    let best = m, bd = 99;
    chord.forEach((c) => { const pc = (root + c) % 12; for (let k = -1; k <= 1; k++) { const cand = m - (((m - pc) % 12) + 12) % 12 + 12 * k; if (Math.abs(cand - m) < bd) { bd = Math.abs(cand - m); best = cand; } } });
    return best;
  }

  /* ---------- a track ---------- */
  function Track(key, styleName) {
    const r = rng(hashN(key) ^ 0x5bd1e995);
    const stName = STYLES[styleName] ? styleName : 'lofi', st = STYLES[stName];
    const prog = pick(r, st.progs), minor = prog[0].length === 5 && prog[0][1] === 3;
    const T = {
      key, st, stName, prog, root: 50 + Math.floor(r() * 8), bpm: st.bpm[0] + Math.floor(r() * (st.bpm[1] - st.bpm[0] + 1)),
      scale: minor ? st.minScale : st.scale, motif: null, step: 0, next: 0, timer: 0, pump: stName === 'pop', alive: true,
      melodyOn: r() < 0.85, arp: r() < 0.6, lead: pick(r, stName === 'arabic' ? ['pluck'] : stName === 'acoustic' ? ['pluck', 'bell'] : stName === 'pop' ? ['synth', 'bell'] : ['bell', 'keys']),
    };
    T.motif = makeMotif(r, T.scale.length); T.motif2 = makeMotif(r, T.scale.length);
    T.out = ctx.createGain(); T.out.gain.setValueAtTime(0.0001, ctx.currentTime); T.out.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.8); T.out.connect(master);
    T.bus = ctx.createGain(); T.bus.gain.value = 0.9;
    T.padBus = ctx.createGain(); T.padBus.connect(T.bus);
    T.drums = ctx.createGain(); T.drums.gain.value = st.lofi ? 0.75 : 0.85;
    T.send = ctx.createGain(); T.send.gain.value = st.verb; T.send.connect(verb);
    if (st.lofi) { // dusty, darker sound with record crackle
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4200; T.bus.connect(lp); T.drums.connect(lp); lp.connect(T.out);
      const sr = ctx.sampleRate, b = ctx.createBuffer(1, sr * 2, sr), x = b.getChannelData(0);
      for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * 0.012;
      for (let k = 0; k < 22; k++) { const at = Math.floor(Math.random() * (x.length - 40)), a = (0.25 + Math.random() * 0.5) * (Math.random() < 0.5 ? -1 : 1); for (let j = 0; j < 30; j++) x[at + j] += a * Math.exp(-j / 4); }
      const cr = ctx.createBufferSource(), cg = ctx.createGain(), hp = ctx.createBiquadFilter(); cr.buffer = b; cr.loop = true; hp.type = 'highpass'; hp.frequency.value = 900; cg.gain.value = 0.35;
      cr.connect(hp); hp.connect(cg); cg.connect(T.out); cr.start(); T.crackle = cr;
    } else { T.bus.connect(T.out); T.drums.connect(T.out); }
    T.next = ctx.currentTime + 0.1;
    T.tick = () => {
      if (!T.alive) return;
      const now = ctx.currentTime; if (T.next < now - 0.05) T.next = now + 0.05; // after the page was asleep
      while (T.next < now + 0.16) { playStep(T, T.step, T.next); const six = 60 / T.bpm / 4; T.next += T.step % 2 === 0 ? six * (1 + T.st.swing) : six * (1 - T.st.swing); T.step++; }
    };
    T.timer = setInterval(T.tick, 30); T.tick();
    T.stop = (fade = 0.5) => {
      if (!T.alive) return; T.alive = false; clearInterval(T.timer);
      const now = ctx.currentTime; T.out.gain.cancelScheduledValues(now); T.out.gain.setValueAtTime(T.out.gain.value, now); T.out.gain.linearRampToValueAtTime(0.0001, now + fade);
      setTimeout(() => { try { if (T.crackle) T.crackle.stop(); T.out.disconnect(); T.send.disconnect(); } catch (e) { /* gone */ } }, fade * 1000 + 2500);
    };
    return T;
  }

  function playStep(T, step, t) {
    const s = step % 16, bar = Math.floor(step / 16), sec = bar % 16, chord = T.prog[bar % T.prog.length], root = T.root, st = T.stName;
    const barLen = (60 / T.bpm) * 4, hv = () => 0.82 + Math.random() * 0.18, full = bar >= 1, fill = sec === 15 && s >= 12;
    const voiced = chord.map((c) => root + 12 + c), bassN = root - 12 + chord[0];
    // melody: 2-bar motif, plays in the middle of every 16 bars
    if (T.melodyOn && sec >= 4 && sec < 12) {
      const mo = (Math.floor(sec / 2) % 2 === 0) ? T.motif : T.motif2, pos = (bar % 2) * 16 + s;
      mo.forEach((n) => {
        if (n.s !== pos) return;
        let m = degToMidi(T.scale, root + (st === 'arabic' ? 12 : 24), n.deg);
        if (n.s % 8 === 0 && st !== 'arabic') m = nearestChordTone(m, chord, root);
        const d = n.len * (60 / T.bpm / 4);
        if (st === 'arabic' && n.len >= 4) { for (let k = 0; k < 4; k++) I.pluck(T, t + k * d / 4, m, d / 4, 0.75 * hv(), 0.7); } // oud tremolo
        else I[T.lead](T, t, m, d * 0.95, 0.9 * hv(), 0.7);
      });
    }
    if (st === 'lofi') {
      if (s === 0) voiced.forEach((m, i) => I.keys(T, t + i * 0.014, m, barLen * 0.9, 0.85 * hv()));
      if (s === 10 && bar % 2 === 1) voiced.slice(1).forEach((m, i) => I.keys(T, t + i * 0.012, m, barLen * 0.3, 0.5));
      if (s === 0) I.bass(T, t, bassN, barLen * 0.4, 0.9); if (s === 7 || s === 10) I.bass(T, t, bassN + (s === 7 ? 7 : 12), barLen * 0.18, 0.7);
      if (full) {
        if (s === 0 || s === 10 || (s === 7 && bar % 2)) I.kick(T, t, s === 7 ? 0.55 : 0.85);
        if (s === 4 || s === 12) I.snare(T, t, 0.75);
        if (s % 2 === 0 && !fill) I.hat(T, t, s % 4 === 0 ? 0.8 : 0.5);
        if (fill && s % 1 === 0) I.rim(T, t, 0.4 + (s - 12) * 0.12);
      }
    } else if (st === 'pop') {
      if (s === 0) voiced.forEach((m) => I.pad(T, t, m, barLen, 1));
      if (s % 2 === 0) I.bass(T, t, bassN + (s % 4 === 2 ? 12 : 0), barLen / 9, 0.8);
      if (T.arp && full && sec >= 2) { const notes = voiced.concat(voiced[0] + 12); I.synth(T, t, notes[s % notes.length] + 12, barLen / 18, 0.7); }
      if (full) {
        if (s % 4 === 0 && !(fill && s > 12)) I.kick(T, t, 0.95);
        if (s === 4 || s === 12) I.clap(T, t, 0.9);
        if (s % 4 === 2) I.hat(T, t, 0.75, true); else if (s % 2 === 1) I.hat(T, t, 0.35);
        if (fill) I.snare(T, t, 0.5 + (s - 12) * 0.12);
      }
    } else if (st === 'acoustic') {
      const strum = [0, 3, 6, 8, 10, 14], up = [6, 10, 14];
      if (strum.includes(s)) {
        const notes = [root + chord[0], ...voiced, root + 24 + chord[0]], order = up.includes(s) ? notes.slice().reverse().slice(0, 4) : notes;
        order.forEach((m, i) => I.pluck(T, t + i * (up.includes(s) ? 0.009 : 0.016), m, barLen * 0.45, (up.includes(s) ? 0.45 : 0.7) * hv(), 0.4));
      }
      if (s === 0 || s === 8) I.bass(T, t, bassN, barLen * 0.35, 0.6);
      if (full) { I.shaker(T, t, s % 4 === 2 ? 1 : 0.55); if (s === 0 || s === 8) I.kick(T, t, 0.5); if (s === 4 || s === 12) I.rim(T, t, 0.6); }
    } else if (st === 'dreamy') {
      if (s === 0) { voiced.forEach((m) => I.pad(T, t, m, barLen * 1.05, 1)); I.bass(T, t, bassN, barLen * 0.9, 0.55); }
      if (T.arp && s % 2 === 0) { const notes = voiced.map((m) => m + 12); I.bell(T, t, notes[(s / 2 + bar) % notes.length], 1, 0.55); }
      if (full) { if (s === 0 || s === 10) I.kick(T, t, 0.5); if (s === 4 || s === 12) I.rim(T, t, 0.3); if (s % 4 === 2) I.hat(T, t, 0.4); }
    } else if (st === 'arabic') {
      if (s === 0) voiced.forEach((m) => I.pad(T, t, m, barLen, 0.8));
      if (s === 0 || s === 8) I.bass(T, t, bassN, barLen * 0.3, 0.75);
      if (!T.melodyOn || sec < 4 || sec >= 12) { // oud keeps a riff going between melodies
        const riff = [0, 3, 6, 8, 10, 12], degs = [0, 1, 2, 1, 0, -1];
        const k = riff.indexOf(s); if (k >= 0 && full) I.pluck(T, t, degToMidi(T.scale, root + 12, degs[k] + (bar % 2 ? 2 : 0)), barLen / 8, 0.6 * hv(), 0.65);
      }
      // maqsum: doum tek . tek doum . tek .
      if (s === 0 || s === 8) I.doum(T, t, 0.9);
      if (s === 2 || s === 6 || s === 12) I.tek(T, t, 0.85);
      if (full && (s === 4 || s === 10 || s === 14 || (fill && s % 1 === 0))) I.tek(T, t, 0.35);
      if (full && s % 2 === 1) I.shaker(T, t, 0.6);
    }
  }

  function styleFor(key, author) {
    const c = typeof charById === 'function' ? charById(author) : null, h = (hashN(key + ':style') >>> 0) % 100;
    const ar = c && (c.lang === 'ar' || /[؀-ۿ]/.test((c.name || '') + (c.bio || '')));
    const table = ar ? [['arabic', 34], ['lofi', 26], ['acoustic', 18], ['dreamy', 12], ['pop', 10]] : [['lofi', 30], ['pop', 28], ['acoustic', 22], ['dreamy', 20]];
    let acc = 0; for (const [n, w] of table) { acc += w; if (h < acc) return n; }
    return 'lofi';
  }

  function play(key, author) {
    if (!init()) return;
    if (author) wantAuthor = author;
    if (track && track.key === key && track.alive) { want = null; return; }
    if (ctx.state !== 'running') { // no tap yet: start as soon as sound is allowed
      want = key; ctx.resume().then(() => { if (want === key) play(key); }).catch(() => {});
      return;
    }
    want = null;
    if (track) track.stop(0.45);
    track = Track(key, styleFor(key, wantAuthor));
    iosPlayback();
  }
  // tests: render a few seconds of a track without speakers
  async function offline(key, style, secs = 8) {
    const keep = [ctx, master, verb, noise], OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const off = new OAC(2, Math.floor(44100 * secs), 44100);
    ctx = off; graph(off);
    const T = Track(key, style); clearInterval(T.timer);
    while (T.next < secs) { playStep(T, T.step, T.next); const six = 60 / T.bpm / 4; T.next += T.step % 2 === 0 ? six * (1 + T.st.swing) : six * (1 - T.st.swing); T.step++; }
    [ctx, master, verb, noise] = keep; plucks.clear();
    const buf = await off.startRendering();
    return { buf, bpm: T.bpm, style: T.stName, lead: T.lead };
  }
  function stop() { want = null; if (track) { track.stop(0.35); track = null; } if (silent) silent.pause(); }
  ['click', 'touchend', 'keydown'].forEach((ev) => document.addEventListener(ev, unlock, { capture: true, passive: true }));
  return { play, stop, unlock, get playing() { return track ? track.key : null; }, get state() { return ctx ? ctx.state : 'none'; }, styleFor, offline };
})();
