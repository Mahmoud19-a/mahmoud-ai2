'use strict';
/* New post / new story: pick photos (gallery, AI photo or text), crop, filter, caption, tag people, location, share. */

function startCreate(mode = 'post', opts = {}) {
  App.create = { mode, step: 'pick', media: [], sel: 0, aspect: '4:5', filter: 'normal', text: '', location: '', tags: [], toStory: false, hideLikes: false, noComments: false, bg: 0, aiPrompt: '', aiURL: '', aiBusy: false, stText: '', ...opts };
  Voice.stop();
  nav.stack.push({ v: 'create', p: {} }); App.anim = 'in-up'; render(true);
  if (opts.pickNow) setTimeout(() => createPick(), 50);
}
const ASPECTS = { '4:5': 0.8, '1:1': 1, orig: 0 };
function createPick() {
  const c = App.create;
  pickPhoto((src) => { if (c.media.length < 10) { c.media.push(src); c.sel = c.media.length - 1; render(true); } }, c.mode === 'post');
}
function crPreview(src, extra = '') {
  const c = App.create;
  return `<div class="cr-prev a-${c.aspect.replace(':', '-')}">${src ? `<img class="${c.filter !== 'normal' ? 'f-' + c.filter : ''}" src="${src}" alt="">` : ''}${extra}</div>`;
}
V.create = () => {
  const c = App.create; if (!c) return { head: head(''), html: '' };
  const isStory = c.mode === 'story';
  const close = `<button class="ib" data-act="crClose" aria-label="${t('cancel')}">${icon('x', 28)}</button>`;
  const nextBtn = (act, label = t('next'), dis = false) => `<button class="link strong ${dis ? 'dis' : ''}" data-act="${act}">${label}</button>`;
  const modeSw = `<div class="crmode"><button class="${!isStory ? 'on' : ''}" data-act="crMode" data-m="post">${t('postU')}</button><button class="${isStory ? 'on' : ''}" data-act="crMode" data-m="story">${t('storyU')}</button></div>`;

  if (c.step === 'pick') {
    const src = c.media[c.sel];
    const preview = src ? crPreview(src, isStory ? '' : `<button class="cr-asp" data-act="crAspect">${icon('crop', 18)}<span>${c.aspect === 'orig' ? t('original') : c.aspect}</span></button>${c.media.length > 1 ? `<span class="cr-n">${c.sel + 1}/${c.media.length}</span>` : ''}`)
      : `<button class="cr-empty" data-act="crPick">${icon('image-plus', 54, 1.3)}<b>${t('choosePhotos')}</b><small>${isStory ? t('storyHint') : t('upTo10')}</small></button>`;
    const thumbs = c.media.length ? `<div class="cr-thumbs">${c.media.map((m, k) => `<button class="${k === c.sel ? 'on' : ''}" data-act="crSel" data-k="${k}"><img src="${m}" alt=""><i data-act="crRm" data-k="${k}">${icon('x', 12, 3)}</i></button>`).join('')}${!isStory && c.media.length < 10 ? `<button class="add" data-act="crPick">${icon('plus', 22)}</button>` : ''}</div>` : '';
    return {
      head: head(isStory ? t('newStory') : t('newPost'), { back: false, left: close, right: nextBtn(isStory ? 'crStory' : 'crEdit', t('next'), !c.media.length), cls: 'crhd' }),
      html: `<div class="create">${preview}${thumbs}
        <div class="cr-src"><button data-act="crPick">${icon('image', 26)}<span>${t('gallery')}</span></button><button data-act="crAI">${icon('wand-sparkles', 26)}<span>${t('aiPhoto')}</span></button>${isStory ? `<button data-act="crLayout">${icon('layout-grid', 26)}<span>${t('ly_layout')}</span></button>` : `<button data-act="crText">${icon('type', 26)}<span>${t('textPost')}</span></button>`}</div>
        ${!isStory && !c.media.length && S.drafts.length ? `<div class="cr-drafts"><b>${t('drafts')} <small class="muted">${S.drafts.length}</small></b><div class="cr-dr">${S.drafts.map((d) => {
          const src = d.media.length ? Media.url(d.media[0]) : '', g = GRADS[(d.bg || 0) % GRADS.length];
          return `<button data-act="crDraft" data-id="${d.id}">${src ? `<img src="${src}" alt="" class="${d.filter && d.filter !== 'normal' ? 'f-' + d.filter : ''}">` : `<span class="crd-t" style="background:linear-gradient(135deg,${g[0]},${g[1]})">${esc(d.text.slice(0, 40))}</span>`}${d.media.length > 1 ? `<em>${icon('layout-grid', 13)}</em>` : ''}<i data-act="crDraftDel" data-id="${d.id}">${icon('x', 12, 3)}</i></button>`;
        }).join('')}</div></div>` : ''}
        ${modeSw}</div>`,
      tabs: false,
    };
  }
  if (c.step === 'ai') {
    const ideas = t('aiIdeas').split('|');
    return {
      head: head(t('aiPhoto'), { back: false, left: `<button class="ib flip" data-act="crStep" data-s="pick">${icon('arrow-left', 24)}</button>`, cls: 'crhd' }),
      html: `<div class="create form"><p class="hint">${t('aiPhotoHint')}</p>
        <textarea class="field" id="aiP" data-keep="aiP" rows="3" dir="auto" placeholder="${t('aiPhotoPh')}">${esc(c.aiPrompt)}</textarea>
        <div class="chips wrap">${ideas.map((x) => `<button class="chip" data-act="aiIdea" data-q="${esc(x)}">${esc(x)}</button>`).join('')}</div>
        <button class="btn accent wide" data-act="aiGen" ${c.aiBusy ? 'disabled' : ''}>${c.aiBusy ? spinner() : icon('sparkles', 18)} ${c.aiBusy ? t('generatingImg') : t('generate')}</button>
        ${c.aiURL ? `<div class="cr-prev a-4-5 ai"><img class="im" src="${esc(c.aiURL)}" alt="" onload="this.classList.add('ok');App.create.aiOk=1" onerror="this.classList.add('bad')"></div><button class="btn wide" data-act="aiUse">${icon('check', 18)} ${t('useThis')}</button>` : ''}</div>`,
      tabs: false,
    };
  }
  if (c.step === 'text') {
    const g = GRADS[c.bg % GRADS.length];
    return {
      head: head(t('textPost'), { back: false, left: `<button class="ib flip" data-act="crStep" data-s="pick">${icon('arrow-left', 24)}</button>`, right: nextBtn('crTextNext'), cls: 'crhd' }),
      html: `<div class="create"><div class="cr-text" style="background:linear-gradient(135deg,${g[0]},${g[1]})"><textarea id="crT" data-keep="crT" dir="auto" maxlength="400" placeholder="${t('whatsNew')}">${esc(c.text)}</textarea></div>
        <div class="cr-bgs">${GRADS.map((x, k) => `<button class="${k === c.bg % GRADS.length ? 'on' : ''}" data-act="crBg" data-k="${k}" style="background:linear-gradient(135deg,${x[0]},${x[1]})"></button>`).join('')}</div></div>`,
      tabs: false,
    };
  }
  if (c.step === 'edit') {
    const src = c.media[c.sel] || c.media[0];
    return {
      head: head(t('edit'), { back: false, left: `<button class="ib flip" data-act="crStep" data-s="pick">${icon('arrow-left', 24)}</button>`, right: nextBtn('crDetails'), cls: 'crhd' }),
      html: `<div class="create cr-edit">${crPreview(src, `<canvas id="adjCv" class="adj-cv hidden ${c.filter !== 'normal' ? 'f-' + c.filter : ''}"></canvas>`)}${editBody(c, src)}</div>`,
      tabs: false,
      after() { drawAdjPreview(); bindAdjSlider(); },
    };
  }
  if (c.step === 'details') {
    const src = c.media[0];
    const g = GRADS[c.bg % GRADS.length];
    const thumb = src ? `<img class="${c.filter !== 'normal' ? 'f-' + c.filter : ''}" src="${src}" alt="">` : `<span class="tthumb" style="background:linear-gradient(135deg,${g[0]},${g[1]})">${esc(c.text.slice(0, 40))}</span>`;
    return {
      head: head(t('newPost'), { back: false, left: `<button class="ib flip" data-act="crStep" data-s="${src ? 'edit' : 'text'}">${icon('arrow-left', 24)}</button>`, cls: 'crhd' }),
      html: `<div class="create det"><div class="det-top">${thumb}${c.media.length > 1 ? `<span class="cr-n">${c.media.length}</span>` : ''}</div>
        ${src ? `<textarea id="cap" data-keep="cap" class="cap" dir="auto" maxlength="2200" placeholder="${t('writeCaption')}">${esc(c.caption || '')}</textarea>` : ''}
        <div class="menu">
          <button class="mrow" data-act="crTag">${icon('user-plus', 22)}<span>${t('tagPeople')}</span><small>${c.tags.map((id) => esc(handleOf(id))).join(', ')}</small>${icon('chevron-right', 18)}</button>
          <label class="mrow">${icon('map-pin', 22)}<input id="crLoc" data-keep="crLoc" placeholder="${t('addLocation')}" value="${esc(c.location)}" dir="auto"></label>
          <label class="mrow tog">${icon('circle-plus', 22)}<span>${t('alsoStory')}</span><input type="checkbox" id="crToStory" ${c.toStory ? 'checked' : ''} ${src ? '' : 'disabled'}><i class="sw"></i></label>
          <label class="mrow tog">${icon('eye-off', 22)}<span>${t('hideLikeCount')}</span><input type="checkbox" id="crHide" ${c.hideLikes ? 'checked' : ''}><i class="sw"></i></label>
          <label class="mrow tog">${icon('message-circle', 22)}<span>${t('turnOffComments')}</span><input type="checkbox" id="crNoCm" ${c.noComments ? 'checked' : ''}><i class="sw"></i></label></div>
        <div class="det-go"><button class="btn accent wide big" data-act="crShare">${t('share')}</button></div></div>`,
      tabs: false,
      after() { const sync = () => { c.caption = $('#cap') ? $('#cap').value : c.caption; c.location = $('#crLoc').value; c.toStory = $('#crToStory').checked; c.hideLikes = $('#crHide').checked; c.noComments = $('#crNoCm').checked; }; $$('#view input, #view textarea').forEach((el) => el.addEventListener('input', sync)); $$('#view input[type=checkbox]').forEach((el) => el.addEventListener('change', sync)); },
    };
  }
  if (c.step === 'story') {
    const src = c.media[c.sel] || c.media[0];
    return {
      head: '', full: true, tabs: false, cls: 'crstory',
      html: `<div class="cr-st"><div class="cr-st-bg" style="background-image:url('${src}')"></div><img class="${c.filter !== 'normal' ? 'f-' + c.filter : ''}" src="${src}" alt="">
        <div class="cr-st-top"><button class="ib round" data-act="crStep" data-s="pick">${icon('x', 26)}</button><span class="spacer"></span><button class="ib round" data-act="crStFilter" aria-label="filter">${icon('wand-sparkles', 22)}</button><button class="ib round" data-act="crStText" aria-label="text">${icon('type', 22)}</button><button class="ib round ${c.poll ? 'on' : ''}" data-act="crStPoll" aria-label="${t('poll')}">${icon('chart-column', 22)}</button><button class="ib round ${c.ask ? 'on' : ''}" data-act="crStAsk" aria-label="${t('sk_ask')}">${icon('circle-help', 22)}</button></div>
        <div class="cr-st-txt ${c.stText || c.stTxtOn ? '' : 'hidden'}"><textarea id="stT" data-keep="stT" rows="2" dir="auto" maxlength="120" placeholder="${t('typeSomething')}" style="${capStyle({ tc: c.stTc, tbg: c.stTbg })}">${esc(c.stText)}</textarea></div>${stColorsHTML(c)}
        ${c.poll ? `<button class="cr-poll" data-act="crStPoll">${pollHTML({ ...c.poll, votes: {} }, 'draft', true)}</button>` : ''}
        ${c.ask ? `<button class="cr-ask" data-act="crStAsk"><div class="st-ask"><span class="sa-av">${avatar('me', 34, { ring: false })}</span><div class="sa-q" dir="auto">${esc(c.ask.q)}</div><span class="sa-in">${t('sk_askPh')}</span></div></button>` : ''}
        <div class="cr-st-f"><button class="yourstory" data-act="crStShare">${avatar('me', 26, { ring: false })}<span>${t('yourStory')}</span></button><button class="yourstory cfb" data-act="crStShare" data-cf="1"><i class="cf-ic">${icon('star', 14, 0)}</i><span>${t('closeFriends')}</span></button><button class="nextc" data-act="crStShare">${icon('arrow-right', 22)}</button></div></div>`,
    };
  }
  return { head: head(''), html: '' };
};
const syncCreate = () => {
  const c = App.create; if (!c) return;
  if ($('#cap')) c.caption = $('#cap').value;
  if ($('#crT')) c.text = $('#crT').value;
  if ($('#aiP')) c.aiPrompt = $('#aiP').value;
  if ($('#stT')) c.stText = $('#stT').value;
  if ($('#crLoc')) c.location = $('#crLoc').value;
};
function setStep(s) { syncCreate(); App.create.step = s; App.anim = 'in-push'; render(true); }

async function aiGenerate() {
  const c = App.create; syncCreate();
  const q = c.aiPrompt.trim(); if (!q) { toast(t('aiPhotoHint')); return; }
  c.aiBusy = true; c.aiURL = ''; render(true);
  const seed = randi(1, 999999);
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(q + ', realistic photo, natural light, high detail, sharp focus, safe for work')}?width=1080&height=1350&nologo=true&model=sana&seed=${seed}`;
  await new Promise((res) => { const im = new Image(); im.onload = res; im.onerror = res; im.src = url; setTimeout(res, 60000); });
  if (cur().v !== 'create' || App.create !== c) return;
  c.aiBusy = false; c.aiURL = url; render(true);
}
async function aiUse() {
  const c = App.create; if (!c.aiURL) return;
  toast(t('loading'));
  const data = await cropToAspect(c.aiURL, 0, 1440);
  c.media.push(data); c.sel = c.media.length - 1; c.aiURL = ''; c.step = 'pick'; App.anim = 'in-pop'; render(true);
}

async function sharePost() {
  const c = App.create; syncCreate();
  const caption = (c.media.length ? c.caption || '' : c.text || '').trim();
  if (!c.media.length && !caption) { toast(t('writeSomething')); return; }
  const thumb = c.media[0] ? await shrinkDataURL(c.media[0], 120) : null;
  App.create = null; App.posting = { thumb };
  nav.stack = [{ v: 'home', p: {} }]; App.anim = 'in-pop'; App.toTop = true; render(true);
  try {
    const asp = ASPECTS[c.aspect];
    const refs = [];
    for (const [i, src0] of c.media.entries()) { const src = await bakeAdj(src0, (c.adjs || {})[i]); refs.push(await Media.put(asp ? await cropToAspect(src, asp, 1440) : src)); }
    const post = { id: uid(), author: 'me', text: caption, media: refs, aspect: c.aspect, filter: c.filter, location: c.location.trim().slice(0, 60), tags: c.tags, hideLikes: c.hideLikes, noComments: c.noComments,
      bg: refs.length ? null : GRADS[c.bg % GRADS.length], at: Date.now(), likes: 0, likers: [], likedByMe: false, comments: [] };
    S.posts.unshift(post); save();
    if (c.toStory && refs[0]) await addMyStory(refs[0], '', c.filter);
    App.posting = null;
    if (cur().v === 'home') { App.feedN = 0; App.toTop = true; render(true); }
    toast(t('posted'));
    Engine.reactToMyPost(post).catch(aiFail);
  } catch (e) { App.posting = null; render(true); toast(e.message); }
}
async function shareStory(cf = false) {
  const c = App.create; syncCreate();
  const src = c.media[c.sel] || c.media[0]; if (!src) return;
  App.create = null; nav.stack = [{ v: 'home', p: {} }]; App.anim = 'in-pop'; App.toTop = true; render(true);
  const data = await cropToAspect(src, 9 / 16, 1080);
  await addMyStory(data, (c.stText || '').trim(), c.filter, cf, c.poll || null, { tc: c.stTc || 0, tbg: !!c.stTbg, ask: c.ask || null });
  if (cur().v === 'home') render(true);
  toast(cf ? t('cfShared') : t('storyShared'));
}
function tagSheet() {
  const c = App.create; syncCreate();
  sheet(`<div class="sh-h"><b>${t('tagPeople')}</b></div><label class="sbox in">${icon('search', 16)}<input id="tq" type="search" placeholder="${t('search')}" autocapitalize="off"></label>
    <div class="list" id="tlist">${S.chars.map((x) => `<button class="prow pick ${c.tags.includes(x.id) ? 'on' : ''}" data-act="crTagT" data-id="${x.id}">${avatar(x.id, 44, { ring: false })}<span class="prow-b"><b dir="ltr">${esc(x.handle)}</b><small>${esc(x.name)}</small></span><i class="chk">${icon('check', 16, 3)}</i></button>`).join('')}</div>
    <div class="sh-go"><button class="btn accent wide" data-act="closeSheetR">${t('done')}</button></div>`, (box) => {
    const q = $('#tq', box); q.addEventListener('input', () => { const v = q.value.toLowerCase(); $$('#tlist .prow', box).forEach((r) => { r.style.display = r.textContent.toLowerCase().includes(v) ? '' : 'none'; }); });
  });
}
