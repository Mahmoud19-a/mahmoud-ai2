'use strict';
/* Log in / sign up screen. The password field sags under a weak password and breaks when it is wrong
   (the dots roll off and fall away); a right one merges into a check mark and the app shows through.
   Accounts live on this device only: this is a lock for the app, not a server login. */

Object.assign(STR.en, {
  au_title: 'This password field<br><b>breaks</b> on wrong passwords', au_titleUp: 'This password field<br><b>breaks</b> on weak passwords',
  au_h: 'Log in to Sada', au_hUp: 'Join Sada', au_sub: 'Log in to see photos from your friends.', au_subUp: 'Make an account to get started.', au_pass: 'Password',
  au_login: 'Log in', au_loggingIn: 'Logging in', au_welcome: 'Welcome back', au_create: 'Create account', au_creating: 'Creating account', au_created: 'Account created',
  au_noAcc: 'Don\'t have an account?', au_signUp: 'Sign up', au_haveAcc: 'Already have an account?', au_logIn: 'Log in',
  au_hintIn: 'Type your password.', au_wrong: 'Wrong password.', au_needPass: 'Type your password.',
  au_hintUp: '15+ characters. A few words work well.', au_weak1: 'Weak. Add 1 more word.', au_weakN: 'Weak. Add {n} more words.', au_pattern: 'Common pattern. Length beats symbols.',
  au_strong: 'Strong. Long beats clever.', au_taken: 'Someone already uses this one. Add more words.',
  au_logout: 'Log out', au_logoutQ: 'Log out of your account?', au_logoutText: 'You will need your password to come back in.',
});
Object.assign(STR.ar, {
  au_title: 'خانة كلمة السر هاي<br><b>بتنكسر</b> لما تكون غلط', au_titleUp: 'خانة كلمة السر هاي<br><b>بتنكسر</b> لما تكون ضعيفة',
  au_h: 'سجّل دخول لصدى', au_hUp: 'انضم لصدى', au_sub: 'سجّل دخولك لتشوف صور أصحابك.', au_subUp: 'اعمل حساب لتبلّش.', au_pass: 'كلمة السر',
  au_login: 'دخول', au_loggingIn: 'عم يسجّل دخول', au_welcome: 'أهلا فيك', au_create: 'اعمل حساب', au_creating: 'عم ينعمل الحساب', au_created: 'انعمل الحساب',
  au_noAcc: 'ما عندك حساب؟', au_signUp: 'اعمل حساب', au_haveAcc: 'عندك حساب؟', au_logIn: 'سجّل دخول',
  au_hintIn: 'اكتب كلمة السر.', au_wrong: 'كلمة السر غلط.', au_needPass: 'اكتب كلمة السر.',
  au_hintUp: '١٥ حرف أو أكتر. كم كلمة مع بعض بتزبط.', au_weak1: 'ضعيفة. زيد كلمة كمان.', au_weakN: 'ضعيفة. زيد {n} كلمات كمان.', au_pattern: 'نمط مكشوف. الطول أهم من الرموز.',
  au_strong: 'قوية. الطول أحسن من التعقيد.', au_taken: 'في حدا بيستخدمها. زيد كلمات.',
  au_logout: 'تسجيل خروج', au_logoutQ: 'بدك تطلع من حسابك؟', au_logoutText: 'رح تحتاج كلمة السر لترجع تفوت.',
});

const Auth = (() => {
  /* ---------- accounts ---------- */
  const PEPPER = 'sada-auth-v1:';
  const BUILT_IN = [{ u: 'mahmoud', h: 'cd53704fbcc05ef6ec688994df06b06d73579d15150667a1847f55f70e3631fa' }];
  function sha256(text) {
    const K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
    const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    const msg = new TextEncoder().encode(text), l = msg.length, nb = (((l + 9) >> 6) + 1) << 6, b = new Uint8Array(nb);
    b.set(msg); b[l] = 0x80; const dv = new DataView(b.buffer); dv.setUint32(nb - 4, l * 8); dv.setUint32(nb - 8, Math.floor(l / 0x20000000));
    const w = new Uint32Array(64), rr = (x, n) => (x >>> n) | (x << (32 - n));
    for (let o = 0; o < nb; o += 64) {
      for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4);
      for (let i = 16; i < 64; i++) { const s0 = rr(w[i - 15], 7) ^ rr(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = rr(w[i - 2], 17) ^ rr(w[i - 2], 19) ^ (w[i - 2] >>> 10); w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0; }
      let [a, bb, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i++) {
        const t1 = (h + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) >>> 0, t2 = ((rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & bb) ^ (a & c) ^ (bb & c))) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = bb; bb = a; a = (t1 + t2) >>> 0;
      }
      [a, bb, c, d, e, f, g, h].forEach((x, i) => { H[i] = (H[i] + x) >>> 0; });
    }
    return H.map((x) => x.toString(16).padStart(8, '0')).join('');
  }
  const hashOf = (p) => sha256(PEPPER + p);
  const accounts = () => BUILT_IN.concat((S.auth && S.auth.accounts) || []);
  const findAcc = (p) => { const h = hashOf(p); return accounts().find((a) => a.h === h); };

  /* ---------- password strength (sign up) ---------- */
  function judge(pw, mode) {
    if (mode === 'in') return { text: t('au_hintIn'), col: 'rgba(255,255,255,.6)', sag: 0, red: 0, strong: 0 };
    const L = pw.length, words = pw.trim().split(/\s+/).filter(Boolean).length;
    if (!L) return { text: t('au_hintUp'), col: 'rgba(255,255,255,.6)', sag: 0, red: 0, strong: 0 };
    if (L >= 20 || (L >= 15 && words >= 2) || (L >= 15 && !/[\d\W]/.test(pw))) return { text: t('au_strong'), col: '#34c76c', sag: 0, red: 0, strong: 1 };
    if (!/\s/.test(pw) && /[\d]|[^\w\s]/.test(pw)) return { text: t('au_pattern'), col: '#ef4f4f', sag: Math.min(26, 2.2 * L), red: 1, strong: 0 };
    const n = Math.max(1, Math.min(3, Math.ceil((15 - L) / 5)));
    return { text: n === 1 ? t('au_weak1') : t('au_weakN').replace('{n}', LANG === 'ar' ? (n === 2 ? '٢' : '٣') : n), col: 'rgba(255,255,255,.6)', sag: 3.9 * L * (1 - L / 15), red: L >= 3 ? 0.9 : 0.6, strong: 0 };
  }

  /* ---------- the field, in card pixels ---------- */
  const W = 720, H = 1280, CARD_Y = 454; // the same 720x1280 picture as the video
  const F = { x0: 103, x1: 617, y0: 640, y1: 708, r: 14, ty: 674, sx: 131, sp: 21, dr: 6 };
  const FW = F.x1 - F.x0, CX = (F.x0 + F.x1) / 2, MAXV = 20, WALL = 645, FLOOR = 953;
  const TH = 7 * Math.PI / 180, ACC = 1150, GRAV = 2800;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, k) => a + (b - a) * k;
  const eIO = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2), eOut = (k) => 1 - Math.pow(1 - k, 3), eIn = (k) => k * k;
  const eBack = (k) => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
  const rand = (k) => { const x = Math.sin(k * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  function track(list, now, dur, ease) {
    let from = list[0].v, to = list[0].v, t0 = list[0].t;
    for (let i = 1; i < list.length && list[i].t <= now; i++) { const c = list[i]; from = lerp(from, to, ease(clamp((c.t - t0) / dur))); to = c.v; t0 = c.t; }
    return lerp(from, to, ease(clamp((now - t0) / dur)));
  }

  /* ---------- everything on screen comes from the list of events and the time ---------- */
  function sim(events, now) {
    const S2 = { firstBreak: null, mode: A.startMode, chars: [], hints: [], sag: [{ t: -9, v: 0 }], red: [{ t: -9, v: 0 }], strong: [{ t: -9, v: 0 }],
      tStretch: null, tBreak: null, brk: false, fall: null, tOk: null, lastKey: -9, presses: [], eye: false, sounds: [], hintHold: null, waitHint: false, err: null };
    const j0 = judge('', S2.mode); S2.hints.push({ t: -9, text: j0.text, col: j0.col });
    const setJudge = (t) => {
      const pw = S2.chars.map((c) => c.ch).join(''), j = judge(pw, S2.mode), h = S2.hints[S2.hints.length - 1];
      if (S2.err && pw.length) S2.err = null; else if (S2.err) return;
      if (h.text !== j.text || h.col !== j.col) S2.hints.push({ t, text: j.text, col: j.col });
      if (S2.sag[S2.sag.length - 1].v !== j.sag) S2.sag.push({ t, v: j.sag });
      if (S2.red[S2.red.length - 1].v !== j.red) S2.red.push({ t, v: j.red });
      if (S2.strong[S2.strong.length - 1].v !== j.strong) S2.strong.push({ t, v: j.strong });
    };
    const doBreak = () => { // the floor gives way: the dots roll off, drop down the side and roll away along the bottom
      const t = S2.tBreak, off = Math.max(0, S2.chars.length - MAXV) * F.sp;
      const ex = F.x0 + FW * Math.cos(TH) + F.dr * Math.sin(TH), ey = F.y1 + FW * Math.sin(TH) - F.dr * Math.cos(TH);
      const dots = S2.chars.map((c, i) => {
        const x = F.sx + i * F.sp - off; if (x < F.x0 + 10) return null;
        const u0 = x - F.x0, bl = 0.05 + Math.sqrt(2 * Math.max(0, FW - u0) / ACC), v = ACC * (bl - 0.05);
        const r1 = rand(i * 3 + 1), r2 = rand(i * 3 + 2), r3 = rand(i * 3 + 3);
        const vx = v * Math.cos(TH) * (0.02 + 0.1 * r1), vy = v * Math.sin(TH) + 60 + 220 * r2, tl = (-vy + Math.sqrt(vy * vy + 2 * GRAV * (FLOOR - ey))) / GRAV;
        return { u0, bl, vx, vy, tl, ex, ey, xl: Math.min(WALL, ex + vx * tl), vr: 140 + 300 * r3, hop: 6 + 16 * r1, life: 0.25 + 0.55 * r2 };
      }).filter(Boolean);
      dots.forEach((d, o) => S2.sounds.push({ t: t + d.bl + d.tl, k: 'plink', i: o }));
      S2.fall = { t, dots }; S2.brk = true; if (S2.firstBreak == null) S2.firstBreak = t; S2.chars = [];
      S2.hints.push({ t, text: '', col: 'transparent' });
      if (S2.err) S2.hints.push({ t: t + 0.95, text: S2.err, col: '#ef4f4f' }); // the error shows once the dots have fallen
      S2.sag.push({ t, v: 0 }); S2.red.push({ t, v: 0 }); S2.strong.push({ t, v: 0 });
      S2.sounds.push({ t, k: 'snap' });
    };
    const endBreak = (t) => { if (S2.tBreak != null && t >= S2.tBreak + 1.25) { S2.brk = false; S2.tStretch = null; S2.tBreak = null; S2.waitHint = !S2.err; } };
    const busy = (t) => (S2.tStretch != null && t < S2.tBreak + 1.25) || S2.tOk != null;
    for (const e of events) {
      if (e.t > now) break;
      if (S2.tBreak != null && !S2.brk && e.t >= S2.tBreak) doBreak();
      if (e.type === 'key') {
        if (busy(e.t)) continue;
        endBreak(e.t); if (S2.waitHint) { S2.hintHold = e.t + 0.22; S2.waitHint = false; }
        S2.chars.push({ ch: e.ch, t: e.t }); S2.lastKey = e.t; setJudge(e.t); S2.sounds.push({ t: e.t, k: 'key', i: S2.chars.length });
      } else if (e.type === 'back') {
        if (busy(e.t) || !S2.chars.length) continue;
        S2.chars.pop(); S2.lastKey = e.t; setJudge(e.t); S2.sounds.push({ t: e.t, k: 'key', i: 99 });
      } else if (e.type === 'eye') { S2.eye = !S2.eye; }
      else if (e.type === 'mode') {
        if (busy(e.t)) continue;
        S2.mode = e.mode; S2.firstBreak = null; S2.chars = []; S2.err = null; S2.brk = false; S2.tStretch = null; S2.tBreak = null; S2.hintHold = null; S2.waitHint = false;
        const j = judge('', S2.mode); S2.hints.push({ t: e.t, text: j.text, col: j.col });
        S2.sag.push({ t: e.t, v: 0 }); S2.red.push({ t: e.t, v: 0 }); S2.strong.push({ t: e.t, v: 0 });
      } else if (e.type === 'submit') {
        if (busy(e.t)) continue;
        S2.presses.push(e.t); S2.sounds.push({ t: e.t, k: 'click' }); endBreak(e.t);
        if (e.result === 'ok') { S2.tOk = e.t; S2.sounds.push({ t: e.t + 0.43, k: 'pop' }, { t: e.t + 0.7, k: 'chime' }); }
        else if (e.result === 'break') { S2.err = e.msg || null; S2.tStretch = e.t; S2.tBreak = e.t + 0.23; S2.sounds.push({ t: e.t + 0.02, k: 'creak' }); }
        else { S2.err = e.msg; S2.hints.push({ t: e.t, text: e.msg, col: '#ef4f4f' }); }
      }
    }
    if (S2.tBreak != null && !S2.brk && now >= S2.tBreak) doBreak();
    if (S2.tBreak != null && now >= S2.tBreak + 1.32) { S2.brk = false; S2.tStretch = null; S2.tBreak = null; }
    return S2;
  }

  /* ---------- screen ---------- */
  const A = { el: null, events: [], t0: 0, raf: 0, startMode: 'in', shownAt: 0, closing: null, lastSound: -1, prevVal: '', anim: true };
  const NS = 'http://www.w3.org/2000/svg';
  const nowS = () => (performance.now() - A.t0) / 1000;
  const q = (id) => A.el.querySelector('#' + id);
  const pools = { dots: [], glyphs: [], loose: [] };
  function poolGet(kind, parent, make, i) { const arr = pools[kind]; while (arr.length <= i) { const n = make(); parent.appendChild(n); arr.push(n); } return arr[i]; }
  function fieldPath(s, open) {
    const { x0, x1, y0, y1, r } = F;
    if (open) return `M${x0} ${y1} L${x0} ${y0 + r} Q${x0} ${y0} ${x0 + r} ${y0} L${x1 - r} ${y0} Q${x1} ${y0} ${x1} ${y0 + r} L${x1} ${y1}`;
    return `M${x0} ${y1 - r} L${x0} ${y0 + r} Q${x0} ${y0} ${x0 + r} ${y0} L${x1 - r} ${y0} Q${x1} ${y0} ${x1} ${y0 + r} L${x1} ${y1 - r} Q${x1} ${y1} ${x1 - r} ${y1} Q${CX} ${y1 + 2 * s} ${x0 + r} ${y1} Q${x0} ${y1} ${x0} ${y1 - r} Z`;
  }
  const bottomPath = (s) => `M${F.x1} ${F.y1 - F.r} Q${F.x1} ${F.y1} ${F.x1 - F.r} ${F.y1} Q${CX} ${F.y1 + 2 * s} ${F.x0 + F.r} ${F.y1} Q${F.x0} ${F.y1} ${F.x0} ${F.y1 - F.r}`;
  const hingeAngle = (b) => (b < 0 ? 0 : b < 0.14 ? TH * eBack(b / 0.14) : b < 1.05 ? TH : b < 1.3 ? TH * (1 - eIO((b - 1.05) / 0.25)) : 0);

  const BARS = [['Mon', 6.2], ['Tue', 5.4], ['Wed', 0], ['Thu', 8.1], ['Fri', 0], ['Sat', 16.4], ['Sun', 0]];
  function html(mode) {
    const up = mode === 'up', bars = BARS.map(([d, v], i) => { const x = 64 + i * 86, h = Math.round(v * 6.35); return (v ? `<div class="d-bar" style="left:${x}px;top:${1044 - h}px;height:${h}px"></div><div class="d-bv" style="left:${x}px;top:${1044 - h - 24}px">${v}</div>` : `<div class="d-empty" style="left:${x}px"></div>`) + `<div class="d-day" style="left:${x}px">${d}</div>`; }).join('');
    return `<div id="au-box"><div id="au-stage">
      <div id="au-dash">
        <div class="a d-logo"><img src="icon-192.png" alt=""></div><div class="a d-brand">Sada</div>
        <div class="a d-hello">Good morning, Mahmoud</div>
        <div class="a d-hero"><svg width="656" height="404" viewBox="0 0 656 404"><path d="M-20 300 C 90 250, 160 330, 290 280 S 520 200, 700 250" stroke="rgba(255,255,255,.10)" stroke-width="34" fill="none" stroke-linecap="round"/><path d="M44 162 C 110 150, 150 160, 210 136 S 300 82, 368 82 S 452 106, 500 102 S 580 66, 616 56" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" style="filter:drop-shadow(0 4px 10px rgba(255,255,255,.25))"/><circle cx="44" cy="162" r="8" fill="#14b8a6" stroke="#fff" stroke-width="3.5"/><circle cx="616" cy="56" r="9" fill="#fff" style="filter:drop-shadow(0 0 8px rgba(255,255,255,.8))"/></svg>
          <div class="a d-k" style="left:32px;top:226px">Latest post · Sat</div><div class="a d-v" style="left:32px;top:256px">Golden hour at the old pier</div>
          <div class="a d-k" style="left:32px;top:304px">Likes</div><div class="a d-k" style="left:234px;top:304px">Comments</div><div class="a d-k" style="left:440px;top:304px">Reach</div>
          <div class="a d-v" style="left:32px;top:334px">1,640</div><div class="a d-v" style="left:234px;top:334px">94</div><div class="a d-v" style="left:440px;top:334px">12.4k</div></div>
        <div class="a d-card" style="top:732px;height:380px"></div>
        <div class="a" style="left:64px;top:762px;font-size:18px;color:rgba(255,255,255,.72)">This week</div><div class="a" style="right:64px;top:764px;font-size:15px;color:rgba(255,255,255,.6)">390 to goal</div>
        <div class="a" style="left:64px;top:796px;font-size:42px;font-weight:600;letter-spacing:-1px">3,610 <span style="font-size:20px;font-weight:500;color:rgba(255,255,255,.55);letter-spacing:0">/ 4,000 likes</span></div>
        <div class="a" style="left:64px;top:867px;width:592px;height:6px;border-radius:3px;background:rgba(255,255,255,.09)"></div><div class="a" style="left:64px;top:867px;width:534px;height:6px;border-radius:3px;background:#14b8a6;box-shadow:0 0 12px rgba(20,184,166,.6)"></div>
        ${bars}
        <div class="a d-card" style="top:1144px;height:200px"></div><div class="a" style="left:64px;top:1176px;font-size:20px;font-weight:600">Posts</div>
        <div class="a" style="left:64px;top:1252px;font-size:15px;color:rgba(255,255,255,.55)">Sat</div><div class="a" style="left:150px;top:1249px;font-size:18px">Golden hour at the old pier</div><div class="a" style="right:64px;top:1251px;font-size:16px;color:rgba(255,255,255,.75)">1,640</div>
      </div>
      <div class="a" id="au-title">${t(up ? 'au_titleUp' : 'au_title')}</div>
      <div class="a" id="au-card" dir="${LANG === 'ar' ? 'rtl' : 'ltr'}" style="top:${CARD_Y}px">
        <div id="au-glass"></div>
        <div class="a c-icon"><img src="icon-192.png" alt=""></div>
        <div class="a c-h" id="auH"></div><div class="a c-sub" id="auSub"></div>
        <div class="a c-lab" style="top:146px">${t('au_pass')}</div>
        <svg id="au-fx" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="top:${-CARD_Y}px">
          <defs><linearGradient id="auRing" x1="0" y1="640" x2="0" y2="712" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#f6941e"/><stop offset=".55" stop-color="#e5801a"/><stop offset="1" stop-color="#b8661a" stop-opacity=".55"/></linearGradient>
            <filter id="auGlow" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="5"/></filter>
            <clipPath id="auClip"><rect x="112" y="640" width="456" height="80"/></clipPath></defs>
          <path id="auFill" fill="rgba(11,8,19,.6)"/><path id="auBase" fill="none" stroke="rgba(255,255,255,.14)" stroke-width="1.5"/>
          <path id="auGlowP" fill="none" stroke="#f08a1a" stroke-width="5" filter="url(#auGlow)"/><path id="auRingP" fill="none" stroke="url(#auRing)" stroke-width="1.7"/>
          <path id="auRed" fill="none" stroke="#e24a4a" stroke-width="2.1" stroke-linecap="round"/><line id="auGreen" stroke="#2fc566" stroke-width="3" stroke-linecap="round"/>
          <line id="auHinge" stroke="#e8463b" stroke-width="2.6" stroke-linecap="round"/>
          <g id="auGlyphs" clip-path="url(#auClip)"></g><rect id="auCaret" width="2" height="27" rx="1" fill="#fff"/><g id="auLoose"></g>
          <g id="auOk"><circle id="auOkC" r="16" fill="#25c062"/><path id="auOkP" d="M-6.5 0.5 L-2 5 L7 -4.5" fill="none" stroke="#062a13" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" pathLength="1"/></g>
        </svg>
        <input id="auPw" type="password" dir="ltr" autocomplete="${up ? 'new-password' : 'current-password'}" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" aria-label="${t('au_pass')}">
        <button class="a" id="auEye" aria-label="show">${icon('eye-off', 23)}</button>
        <div class="a" id="auHint"><span id="auH0"></span><span id="auH1"></span></div>
        <button class="a" id="auBtn"><span id="auB0"></span><span id="auB1"><i class="au-spin" id="auSpin"></i><b id="auB1t"></b></span><span id="auB2"></span></button>
        <div class="a c-foot"><span id="auFootQ"></span> <button id="auSwitch"></button></div>
      </div>
    </div></div>`;
  }
  function labels(mode) {
    const up = mode === 'up';
    q('auB0').textContent = t(up ? 'au_create' : 'au_login'); q('auB1t').textContent = t(up ? 'au_creating' : 'au_loggingIn'); q('auB2').textContent = t(up ? 'au_created' : 'au_welcome');
    q('auFootQ').textContent = t(up ? 'au_haveAcc' : 'au_noAcc'); q('auSwitch').textContent = t(up ? 'au_logIn' : 'au_signUp');
    q('auH').textContent = t(up ? 'au_hUp' : 'au_h'); q('auSub').textContent = t(up ? 'au_subUp' : 'au_sub');
    q('au-title').innerHTML = t(up ? 'au_titleUp' : 'au_title'); q('auPw').setAttribute('autocomplete', up ? 'new-password' : 'current-password');
  }

  function fit() {
    if (!A.el) return;
    const vv = window.visualViewport, vw = vv ? vv.width : innerWidth, vh = vv ? vv.height : innerHeight;
    A.maxH = Math.max(A.maxH || 0, innerHeight, screen.height && screen.width < 900 ? Math.min(screen.height, 2000) : 0); A.el.style.height = A.maxH + 'px'; A.el.style.bottom = 'auto'; // stay full height when the keyboard is open
    const bx = q('au-box'); bx.style.height = vh + 'px'; bx.style.top = (vv ? vv.offsetTop : 0) + 'px';
    const s = Math.min(vw / W, (vh - 8) / 560, 1.4), st = q('au-stage');
    // keep the card in the middle of what is visible (the keyboard may be up)
    const mid = CARD_Y + 254, ty = H * s <= vh ? (vh - H * s) / 2 : Math.min(0, vh / 2 - mid * s);
    st.style.transformOrigin = '50% 0'; st.style.transform = `translateY(${ty.toFixed(1)}px) scale(${s.toFixed(4)})`;
  }

  function draw() {
    if (!A.el) return;
    const now = nowS(), S2 = sim(A.events, now);
    // the card sits on a blurred page; on success it fades, the page clears, then the app shows
    let card = 1, cBlur = 0, cScale = 1, dBlur = 18, dDim = 0.56, root = 1;
    const tin = now - A.shownAt;
    if (A.anim && tin < 0.6) { const k = eIO(clamp((tin - 0.06) / 0.3)); card = k; cScale = 1.04 - 0.04 * k; cBlur = 7 * (1 - k); dBlur = 18 * k; dDim = lerp(1, 0.56, k); root = eIO(clamp(tin / 0.3)); }
    if (S2.tOk != null) { const g = now - S2.tOk, k = eIO(clamp((g - 1.38) / 0.3)), kd = eIO(clamp((g - 1.38) / 0.45)); card = Math.min(card, 1 - k); cBlur = 9 * k; cScale = 1 - 0.035 * k; dBlur = 18 * (1 - kd); dDim = lerp(0.56, 1, kd); root = 1 - eIO(clamp((g - 2.25) / 0.45)); if (g > 2.2) document.documentElement.classList.remove('au-lock'); }
    A.el.style.opacity = root.toFixed(3);
    q('au-dash').style.filter = `blur(${dBlur.toFixed(2)}px) brightness(${dDim.toFixed(3)})`;
    q('au-title').style.opacity = (S2.firstBreak == null ? 1 : 1 - clamp((now - S2.firstBreak - 0.65) / 0.4)).toFixed(3);
    const cd = q('au-card'); cd.style.opacity = card.toFixed(3); cd.style.filter = cBlur > 0.05 ? `blur(${cBlur.toFixed(2)}px)` : 'none'; cd.style.transform = `scale(${cScale.toFixed(4)})`;

    // field outline: sags with a weak password, breaks open when it fails
    const strongK = track(S2.strong, now, 0.18, (k) => k), ringK = track(S2.strong, now, 0.38, (k) => k), red = track(S2.red, now, 0.2, (k) => k);
    let sag = track(S2.sag, now, 0.22, eBack);
    const breaking = S2.tBreak != null && S2.brk && now >= S2.tBreak && now < S2.tBreak + 1.32;
    if (S2.tStretch != null && now < S2.tBreak) { const k = clamp((now - S2.tStretch) / 0.23); sag = Math.max(sag, 12) + 6 * eIn(k) + Math.sin(now * 95) * 1.3 * k; }
    const b = breaking ? now - S2.tBreak : -1, fb = S2.fall ? now - S2.fall.t : -1;
    const ringD = fieldPath(sag, breaking);
    q('auFill').setAttribute('d', fieldPath(breaking ? 0 : sag, false));
    ['auRingP', 'auGlowP', 'auBase'].forEach((id) => q(id).setAttribute('d', ringD));
    const focus = (document.activeElement === q('auPw') || S2.chars.length ? 1 : 0.35) * (1 - ringK);
    q('auRingP').style.opacity = focus.toFixed(3); q('auGlowP').style.opacity = (0.14 * focus).toFixed(3);
    q('auRed').setAttribute('d', bottomPath(sag)); q('auRed').style.opacity = (breaking ? 0 : S2.tStretch != null ? 1 : red).toFixed(3);
    const hg = q('auHinge');
    if (breaking) { const a = hingeAngle(b); hg.style.display = ''; hg.style.opacity = 1; hg.setAttribute('x1', F.x0); hg.setAttribute('y1', F.y1); hg.setAttribute('x2', F.x0 + FW * Math.cos(a)); hg.setAttribute('y2', F.y1 + FW * Math.sin(a)); }
    else if (S2.fall && fb > 1.3 && fb < 1.9) { hg.style.display = ''; hg.style.opacity = (1 - clamp((fb - 1.6) / 0.3)).toFixed(3); hg.setAttribute('x1', F.x0 + 2); hg.setAttribute('y1', F.y1 + 1); hg.setAttribute('x2', F.x1 - 2); hg.setAttribute('y2', F.y1 + 1); }
    else hg.style.display = 'none';
    const gw = strongK > 0 ? FW * eOut(clamp(strongK)) : 0, gl = q('auGreen');
    gl.style.display = gw > 1 ? '' : 'none'; gl.setAttribute('x1', CX - gw / 2 + 2); gl.setAttribute('x2', CX + gw / 2 - 2); gl.setAttribute('y1', F.y1); gl.setAttribute('y2', F.y1);

    // typed characters: a letter first, then a dot; on success they merge into a check
    const gEl = q('auGlyphs'), n = S2.chars.length, off = Math.max(0, n - MAXV) * F.sp, gather = S2.tOk != null ? now - S2.tOk : null;
    const mkDot = () => { const c = document.createElementNS(NS, 'circle'); c.setAttribute('fill', '#fff'); return c; };
    const mkGlyph = () => { const tx = document.createElementNS(NS, 'text'); tx.setAttribute('font-size', '22'); tx.setAttribute('font-family', 'Inter, -apple-system, system-ui, sans-serif'); tx.setAttribute('font-weight', '500'); tx.setAttribute('fill', '#fff'); return tx; };
    let di = 0, gi = 0;
    if (S2.eye && gather == null) {
      const g = poolGet('glyphs', gEl, mkGlyph, gi++); g.textContent = S2.chars.map((c) => c.ch).join(''); g.setAttribute('text-anchor', 'start'); g.setAttribute('x', F.x0 + 21); g.setAttribute('y', F.ty + 8); g.style.opacity = 1; g.removeAttribute('transform');
    } else {
      const colX = lerp(F.sx, CX, eIO(clamp(((gather || 0) - 0.47) / 0.24))), kr = eIO(clamp(((gather || 0) - 0.55) / 0.15));
      S2.chars.forEach((c, i) => {
        let x = F.sx + i * F.sp - off, sx = 1;
        let morph = Math.min(i + 1 < n ? S2.chars[i + 1].t : 1e9, c.t + 0.4); if (S2.tOk != null) morph = Math.min(morph, S2.tOk);
        let r = F.dr * eOut(clamp((now - morph + 0.03) / 0.12));
        if (gather != null) {
          if (x <= CX) { if (x <= colX) { const lag = Math.min(14, (colX - x) * 0.08); x = colX - lag; sx = 1 + Math.min(0.6, lag / 14); r *= 1.18; } }
          else { x = lerp(x, CX, kr); if (x < colX) x = colX; }
          if (gather > 0.72) r = 0;
        }
        if (r > 0.05) { const d = poolGet('dots', gEl, mkDot, di++); d.setAttribute('cx', x.toFixed(2)); d.setAttribute('cy', F.ty); d.setAttribute('r', r.toFixed(2)); d.setAttribute('transform', sx !== 1 ? `translate(${x} ${F.ty}) scale(${sx} 1) translate(${-x} ${-F.ty})` : ''); d.style.opacity = (0.45 + 0.55 * clamp((now - morph - 0.02) / 0.16)).toFixed(3); }
        const go = 1 - clamp((now - morph) / 0.07);
        if (go > 0.01 && gather == null) {
          const g = poolGet('glyphs', gEl, mkGlyph, gi++); g.textContent = c.ch; g.setAttribute('text-anchor', 'middle'); g.setAttribute('x', x); g.setAttribute('y', F.ty + 8);
          g.setAttribute('transform', `translate(${x} ${F.ty}) scale(${lerp(0.55, 1, go)}) translate(${-x} ${-F.ty})`); g.style.opacity = go.toFixed(3);
        }
      });
    }
    for (let i = di; i < pools.dots.length; i++) pools.dots[i].setAttribute('r', 0);
    for (let i = gi; i < pools.glyphs.length; i++) pools.glyphs[i].style.opacity = 0;
    const ok = q('auOk');
    if (gather != null && gather > 0.72) {
      const g1 = eBack(clamp((gather - 0.72) / 0.13)), col = clamp((gather - 0.72) / 0.08);
      ok.style.display = ''; ok.setAttribute('transform', `translate(${CX} ${F.ty})`);
      q('auOkC').setAttribute('r', lerp(F.dr, 18.5, g1).toFixed(2)); q('auOkC').setAttribute('fill', `rgb(${Math.round(lerp(255, 37, col))},${Math.round(lerp(255, 192, col))},${Math.round(lerp(255, 98, col))})`);
      q('auOkP').style.strokeDasharray = '1'; q('auOkP').style.strokeDashoffset = (1 - eOut(clamp((gather - 0.82) / 0.16))).toFixed(3);
    } else ok.style.display = 'none';

    // dots rolling off the broken floor
    let li = 0; const lEl = q('auLoose');
    if (S2.fall && fb >= 0 && fb < 3) {
      const a = hingeAngle(fb), ca = Math.cos(a), sa = Math.sin(a);
      S2.fall.dots.forEach((d) => {
        let x, y, op = 1;
        if (fb < d.bl) { const u = d.u0 + 0.5 * ACC * Math.pow(Math.max(0, fb - 0.05), 2); x = F.x0 + u * ca + F.dr * sa; y = lerp(F.ty, F.y1 + u * sa - F.dr * ca, eIn(clamp(fb / 0.06))); }
        else if (fb < d.bl + d.tl) { const dt = fb - d.bl; x = Math.min(WALL, d.ex + d.vx * dt); y = d.ey + d.vy * dt + 0.5 * GRAV * dt * dt; }
        else {
          const tau = fb - d.bl - d.tl, tt = Math.min(tau, d.vr / 190); x = d.xl - (d.vr * tt - 95 * tt * tt);
          y = FLOOR - (tau < 0.16 ? d.hop * Math.sin(Math.PI * tau / 0.16) : tau < 0.26 ? 0.3 * d.hop * Math.sin(Math.PI * (tau - 0.16) / 0.1) : 0);
          op = 1 - clamp((tau - d.life) / 0.25);
        }
        const c = poolGet('loose', lEl, () => { const cc = document.createElementNS(NS, 'circle'); cc.setAttribute('fill', '#fff'); cc.setAttribute('r', F.dr); return cc; }, li++);
        c.setAttribute('cx', x.toFixed(2)); c.setAttribute('cy', y.toFixed(2)); c.style.opacity = op.toFixed(3);
      });
    }
    for (let i = li; i < pools.loose.length; i++) pools.loose[i].style.opacity = 0;

    // caret
    const typing = document.activeElement === q('auPw');
    let cx = n ? F.sx + n * F.sp - off - F.sp / 2 - 1 : F.x0 + 20;
    if (S2.eye && n && gather == null) { try { cx = F.x0 + 21 + pools.glyphs[0].getComputedTextLength() + 3; } catch (e) { /* not drawn yet */ } }
    if (breaking) cx = F.x0 + 20;
    const caret = q('auCaret'); caret.setAttribute('x', cx.toFixed(1)); caret.setAttribute('y', F.ty - 13.5);
    caret.style.opacity = typing && gather == null && (S2.tStretch == null || breaking) && ((now - S2.lastKey) % 1.06) < 0.53 ? 1 : 0;

    // hint line: old text fades out while the new one fades in
    const hs = S2.hints, h = hs[hs.length - 1], hp = hs.length > 1 ? hs[hs.length - 2] : null, hk = clamp((now - h.t) / 0.16);
    let fade = 1;
    if (S2.tStretch != null && !breaking) fade = 1 - clamp((now - S2.tStretch - 0.1) / 0.14);
    if (S2.hintHold != null) fade *= clamp((now - S2.hintHold) / 0.16);
    const h1 = q('auH1'), h0 = q('auH0');
    h1.textContent = h.text; h1.style.color = h.col; h1.style.opacity = (hk * fade).toFixed(3);
    h0.textContent = hp ? hp.text : ''; h0.style.color = hp ? hp.col : ''; h0.style.opacity = (breaking && h.text === '' ? 0 : (1 - hk) * fade).toFixed(3);

    // button
    const lp = S2.presses.length ? S2.presses[S2.presses.length - 1] : -9, pk = clamp((now - lp) / 0.16);
    q('auBtn').style.transform = `scale(${(1 - 0.012 * Math.sin(Math.PI * pk)).toFixed(4)})`;
    const k1 = gather == null ? 0 : clamp((gather - 0.03) / 0.1), k2 = gather == null ? 0 : clamp((gather - 0.4) / 0.1);
    const lab = (e, op, dy) => { e.style.opacity = op.toFixed(3); e.style.filter = op > 0.98 || op < 0.02 ? 'none' : `blur(${(4 * (1 - op)).toFixed(2)}px)`; e.style.transform = `translateY(${dy.toFixed(2)}px)`; };
    lab(q('auB0'), 1 - k1, -8 * k1); lab(q('auB1'), k1 * (1 - k2), 8 * (1 - k1) - 8 * k2); lab(q('auB2'), k2, 8 * (1 - k2));
    q('auSpin').style.transform = `rotate(${((gather || 0) * 760) % 360}deg)`;

    // sounds
    S2.sounds.forEach((s) => { if (s.t > A.lastSound && s.t <= now) Sfx.play(s.k, s.i); });
    A.lastSound = now;
    if (S2.chars.length === 0 && q('auPw').value && S2.tOk == null && (S2.brk || S2.tBreak == null)) { q('auPw').value = ''; A.prevVal = ''; }
    A.S = S2;
    if (S2.tOk != null && now - S2.tOk > 2.8) { close(); return; }
    A.raf = requestAnimationFrame(draw);
  }

  /* ---------- input ---------- */
  function push(type, extra) { const e = Object.assign({ t: nowS(), type }, extra); A.events.push(e); return e; }
  function submit() {
    const S2 = A.S || sim(A.events, nowS()); if (!S2 || S2.tOk != null || (S2.tStretch != null && nowS() < S2.tBreak + 1.25)) return;
    const pw = q('auPw').value, mode = S2.mode;
    if (!pw) { push('submit', { result: 'msg', msg: t('au_needPass') }); q('auPw').focus(); return; }
    if (mode === 'in') {
      const acc = findAcc(pw);
      if (acc) { push('submit', { result: 'ok' }); done(acc.u); }
      else push('submit', { result: 'break', msg: t('au_wrong') });
    } else {
      if (!judge(pw, 'up').strong) { push('submit', { result: 'break' }); return; }
      if (findAcc(pw)) { push('submit', { result: 'msg', msg: t('au_taken') }); return; }
      const h = hashOf(pw), u = 'user' + (parseInt(h.slice(0, 4), 16) % 9000 + 1000);
      S.auth.accounts.push({ u, h }); push('submit', { result: 'ok' }); done(u);
    }
  }
  function done(u) { S.auth.user = u; if (!S.me.handle) S.me.handle = u; save(); q('auPw').blur(); }
  function onInput() {
    const pw = q('auPw'), v = pw.value, prev = A.prevVal;
    if (v.length > prev.length && v.startsWith(prev)) [...v.slice(prev.length)].forEach((ch) => push('key', { ch }));
    else if (v.length < prev.length && prev.startsWith(v)) for (let i = 0; i < prev.length - v.length; i++) push('back');
    else { for (let i = 0; i < prev.length; i++) push('back'); [...v].forEach((ch) => push('key', { ch })); }
    A.prevVal = v;
  }
  function bind() {
    const pw = q('auPw');
    pw.addEventListener('input', onInput);
    pw.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
    q('auBtn').addEventListener('click', (e) => { e.preventDefault(); Sfx.unlock(); submit(); });
    q('auEye').addEventListener('pointerdown', (e) => { e.preventDefault(); const on = !(A.S && A.S.eye); push('eye'); q('auEye').innerHTML = icon(on ? 'eye' : 'eye-off', 23); });
    q('auSwitch').addEventListener('click', () => {
      const S2 = A.S; if (S2 && (S2.tOk != null || S2.tStretch != null)) return;
      const m = (S2 ? S2.mode : A.startMode) === 'in' ? 'up' : 'in'; push('mode', { mode: m }); pw.value = ''; A.prevVal = ''; labels(m); pw.focus();
    });
    A.el.addEventListener('pointerdown', () => Sfx.unlock(), { capture: true });
    A.el.addEventListener('touchmove', (e) => { if (!e.target.closest('input')) e.preventDefault(); }, { passive: false });
    if (window.visualViewport) { visualViewport.addEventListener('resize', fit); visualViewport.addEventListener('scroll', fit); }
    addEventListener('resize', fit);
  }

  /* ---------- open / close ---------- */
  function open({ anim = true, mode = 'in' } = {}) {
    if (A.el) return;
    S.auth = S.auth || { accounts: [], user: null };
    Object.assign(A, { events: [], t0: performance.now(), startMode: mode, shownAt: 0, lastSound: -1, prevVal: '', anim, S: null, maxH: 0 });
    pools.dots = []; pools.glyphs = []; pools.loose = [];
    const el = document.createElement('div'); el.id = 'auth'; el.innerHTML = html(mode); document.body.appendChild(el); A.el = el;
    document.documentElement.classList.add('au-lock');
    labels(mode); bind(); fit();
    if (typeof Music !== 'undefined') Music.stop();
    A.raf = requestAnimationFrame(draw);
  }
  function close() {
    cancelAnimationFrame(A.raf); if (!A.el) return;
    A.el.remove(); A.el = null; document.documentElement.classList.remove('au-lock');
    if (window.visualViewport) { visualViewport.removeEventListener('resize', fit); visualViewport.removeEventListener('scroll', fit); }
    removeEventListener('resize', fit);
    if (typeof render === 'function') render(true);
  }
  // show the login screen when nobody is logged in
  function gate() { S.auth = S.auth || { accounts: [], user: null }; if (!S.auth.user) open({ anim: false }); }
  function logout() { S.auth = S.auth || { accounts: [], user: null }; S.auth.user = null; save(); open({ anim: true }); }

  /* ---------- small sounds ---------- */
  const Sfx = (() => {
    let ctx = null, out = null, noise = null;
    const rnd = (t, k) => { const x = Math.sin(t * 1000 * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
    const nb = () => { if (!noise) { noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return noise; };
    function hit(t, { type = 'bandpass', f = 2000, q: qq = 1, peak = 0.3, a = 0.001, dec = 0.02, len } = {}) {
      const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = nb(); s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = qq;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(0.0001, t + a, dec);
      s.connect(fl); fl.connect(g); g.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + (len || a + dec * 9));
    }
    function tone(t, f, { type = 'sine', peak = 0.2, a = 0.002, dec = 0.05, to, glide = 0.1, len } = {}) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + glide);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(0.0001, t + a, dec);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + (len || a + dec * 9));
    }
    const K = {
      key(t, i) { const r = rnd(t, i); hit(t, { f: 2600 + r * 1800, q: 1.4, peak: 0.3, dec: 0.012 }); tone(t, 170 + r * 70, { peak: 0.18, dec: 0.022 }); },
      click(t) { hit(t, { type: 'highpass', f: 2200, peak: 0.3, dec: 0.008 }); hit(t + 0.075, { type: 'highpass', f: 2600, peak: 0.16, dec: 0.007 }); },
      creak(t) { tone(t, 140, { type: 'sawtooth', peak: 0.03, a: 0.2, dec: 0.05, to: 95, glide: 0.24, len: 0.4 }); },
      snap(t) { hit(t, { type: 'highpass', f: 1400, peak: 0.6, dec: 0.03 }); tone(t, 170, { peak: 0.5, dec: 0.12, to: 48, glide: 0.25, len: 1 }); tone(t, 240, { type: 'triangle', peak: 0.13, dec: 0.18, to: 85, glide: 0.4, len: 1.2 }); hit(t + 0.01, { type: 'lowpass', f: 900, q: 0.6, peak: 0.13, a: 0.01, dec: 0.32, len: 2 }); },
      plink(t, i) { tone(t + 0.04, 1500 + rnd(t, i) * 1100, { peak: 0.04, dec: 0.05 }); },
      pop(t) { tone(t, 520, { peak: 0.1, dec: 0.04, to: 880, glide: 0.06 }); },
      chime(t) { [[1318.5, 0], [1975.5, 0.11]].forEach(([f, d]) => { tone(t + d, f, { peak: 0.16, dec: 0.36, len: 2.2 }); tone(t + d, f * 2.01, { peak: 0.04, dec: 0.18, len: 1.4 }); }); },
    };
    return {
      unlock() {
        if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ctx = new AC(); const c = ctx.createDynamicsCompressor(); c.threshold.value = -12; c.ratio.value = 4; out = ctx.createGain(); out.gain.value = 0.8; out.connect(c); c.connect(ctx.destination); }
        if (ctx.state !== 'running') ctx.resume().catch(() => {});
      },
      play(k, i) { if (!ctx || ctx.state !== 'running' || !K[k]) return; K[k](ctx.currentTime + 0.005, i || 0); },
    };
  })();

  return { gate, open, logout, close, hashOf: (p) => hashOf(p), get user() { return S && S.auth ? S.auth.user : null; }, get open_() { return !!A.el; } };
})();
Object.assign(ACTS, { async authLogout() { if (await ask(t('au_logoutQ'), t('au_logoutText'), t('au_logout'))) Auth.logout(); } });
