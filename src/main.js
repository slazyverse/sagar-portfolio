import * as THREE from 'three';
import gsap from 'gsap';
import { content } from './content.js';
import { clamp, damp, lerp, smooth } from './core/math.js';
import { Pass, rt } from './core/pass.js';
import { Fluid } from './core/fluid.js';
import { Composite } from './core/composite.js';
import { Stage } from './core/stage.js';
import { Clip, SoftClip } from './core/media.js';
import { Quality } from './core/quality.js';
import { model, image, panorama, lightmaps, noiseTexture } from './core/assets.js';
import { Hero } from './scenes/hero.js';
import { Intro } from './scenes/intro.js';
import { portraitData } from './objects/portrait.js';
import { Work } from './scenes/work.js';
import { Detail } from './scenes/detail.js';
import { Chamber } from './scenes/chamber.js';
import { Skills } from './scenes/skills.js';
import { Showcase } from './scenes/showcase.js';
import { Timeline } from './scenes/timeline.js';
import { Monument } from './scenes/monument.js';
import { Ending } from './scenes/ending.js';
import { Visitors } from './objects/visitors.js';
import { Loader } from './ui/loader.js';
import { Panel, el } from './ui/panel.js';
import { Chat } from './ui/chat.js';
import { Sound } from './ui/sound.js';

const $ = (s) => document.querySelector(s);
const root = document.documentElement, body = document.body, track = $('#track');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Your video is the first card: step inside it like any project.
const A0 = content.about; content.projects = [{ slug: 'about-me', about: true, links: [], facts: [], ...A0, video: A0.card ?? A0.video }, ...content.projects];
const n = content.projects.length;

// How long each section holds, in screen heights, before the next one wipes in (each wipe takes one more).
const LEN = { hero: 3.8, intro: 1.4, work: 1.2 * (n - 1) + 0.5, studio: 2.8, skills: content.skills.groups.length + 0.4, build: 5.2, story: 1.1 * content.story.items.length + 0.4, play: 1.6, end: 2.8 };
const ids = Object.keys(LEN), T = {}; { let s = -1; for (const id of ids) { T[id] = s; s += 1 + LEN[id]; } T.total = s; }
const card = (i) => T.work + 1.1 + 1.2 * i;
const stops = { intro: T.intro + 1.6, about: card(0), work: card(1), studio: T.studio + 2.4, skills: T.skills + 1.2, build: T.build + 1, story: T.story + 0.2 * (LEN.story + 2), play: T.play + 1.9, contact: T.total };

document.title = content.title; $('#hint').textContent = content.scrollHint;
writePlainText();

let gl;
try { gl = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); } catch { /* handled below */ }
if (gl) start(); else { body.classList.add('no-gl'); body.classList.remove('loading'); }

function writePlainText() {
  const esc = (t) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`), sec = (h) => { const s = document.createElement('section'); s.innerHTML = h; track.append(s); }, C = content;
  sec(`<h1>${esc(C.intro.headline.join(' '))}</h1><p>${esc(C.intro.body.filter(Boolean).join(' '))}</p>`);
  sec(`<h2>${esc(C.workHeading)}</h2>` + C.projects.map((p) => `<h3>${esc(p.title.join(' '))}</h3><p>${esc(p.meta)}</p><p>${esc(p.text)}</p>`).join(''));
  sec(`<h2>${esc(C.studio.heading)}</h2><p>${esc(C.studio.text)}</p>`);
  sec(`<h2>${esc(C.skills.heading)}</h2>` + C.skills.groups.map((g) => `<h3>${esc(g.name)}</h3><p>${esc(g.items.join(', '))}</p>`).join(''));
  sec(`<h2>${esc(C.build.heading)}</h2>` + C.build.layers.map((l) => `<h3>${esc(l.title)}</h3><p>${esc(l.text.join(' '))}</p>`).join(''));
  sec(`<h2>${esc(C.story.heading)}</h2>` + C.story.items.map((l) => `<h3>${esc(l.year)}: ${esc(l.title)}</h3><p>${esc(l.text.join(' '))}</p>`).join(''));
  sec(`<h2>${esc(C.contact.headline)}</h2><p>${esc(C.contact.email)}</p><p>${esc(C.contact.credit ?? '')}</p>`);
  track.style.height = `${(T.total + 1) * 100}vh`;
}

async function start() {
  gl.autoClear = false; gl.setClearColor(0, 1); gl.outputColorSpace = THREE.LinearSRGBColorSpace; gl.shadowMap.type = THREE.PCFShadowMap; // the grading pass encodes sRGB itself
  const small = matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency ?? 8) <= 4, dpr = Math.min(devicePixelRatio || 1, 2);
  const q = small ? { samples: 2, flora: 110000, streaks: 52, motes: 240, sheet: [120, 68], reef: 110000, beads: [72, 64], shoal: 3200, plankton: 90000, face: 60000, bells: 1400, wall: [58, 30, 0.1], shadow: 1024, kelp: 120, fish: 90, sand: [256, 160], sandMesh: [220, 140] } : { samples: 4, flora: 360000, streaks: 96, motes: 520, sheet: [176, 99], reef: 420000, beads: [128, 104], shoal: 7000, plankton: 280000, face: 115000, bells: 2600, wall: [104, 44, 0.08], shadow: 2048, kelp: 230, fish: 170, sand: [512, 320], sandMesh: [420, 260] };

  const ctx = {
    gl, calm, time: 0, dt: 0.016, w: 1, h: 1, H: 1, aspect: 1, intro: 0, idle: 0, pointerMoved: false, assets: null, fluid: null, visitors: null, lite: 0,
    pointer: new THREE.Vector2(0.5, 0.5), ndc: new THREE.Vector2(), soft: new THREE.Vector2(), amb: new THREE.Color(0.01, 0.03, 0.035), avg: new THREE.Color(0, 0, 0),
  };
  const fluid = new Fluid(), comp = new Composite(), stage = new Stage(q.samples), loader = new Loader($('#count')), sound = new Sound();
  const quality = new Quality(gl, { min: small ? 0.5 : 0.65, max: small ? Math.min(dpr, 1.6) : Math.max(dpr, Math.min(2, dpr * 1.5)), start: small ? Math.min(dpr, 1.2) : dpr, budget: small ? 11 : 8 });
  { const x = gl.getContext(), d = x.getExtension('WEBGL_debug_renderer_info'), name = d ? x.getParameter(d.UNMASKED_RENDERER_WEBGL) : ''; if (/Intel|Radeon\(TM\) Graphics|Radeon Graphics|Vega \d|Mali|Adreno|PowerVR|SwiftShader|llvmpipe/i.test(name)) { quality.lite = 1; quality.scale = Math.min(quality.scale, 1); } } // built-in graphics: start light
  // ?stats in the address shows which GPU draws the page, the render scale and the lite level (for checking a visitor's machine).
  if (/[?&]stats\b/.test(location.search)) { const x = gl.getContext(), d = x.getExtension('WEBGL_debug_renderer_info'), gpu = d ? x.getParameter(d.UNMASKED_RENDERER_WEBGL) : 'unknown', box = document.createElement('pre'); box.style.cssText = 'position:fixed;left:8px;top:8px;z-index:99;margin:0;padding:8px 10px;background:rgba(0,0,0,.78);color:#9fe;font:11px/1.5 monospace;pointer-events:none;white-space:pre-wrap;max-width:52ch'; document.body.append(box); setInterval(() => { box.textContent = `GPU    ${gpu}\nscale  ${quality.scale.toFixed(2)} of max ${quality.max.toFixed(2)}\nlite   ${quality.lite} (0 = all effects)\nGPU ms ${quality.ms.toFixed(1)} per frame\nview   ${innerWidth}x${innerHeight} @${devicePixelRatio}x`; }, 500); }
  const A = rt(1, 1, { depthBuffer: true, samples: q.samples }), B = rt(1, 1, { depthBuffer: true, samples: q.samples }), D = rt(1, 1);

  function resize(full = true) {
    const W = innerWidth, H = innerHeight, s = quality.scale; gl.setPixelRatio(1); gl.setSize(Math.round(W * s), Math.round(H * s), false);
    ctx.w = Math.round(W * s); ctx.h = Math.round(H * s); ctx.aspect = W / H; ctx.H = H * Math.max(1.5, dpr);
    for (const o of [stage, comp, A, B, D]) o.setSize(ctx.w, ctx.h);
    if (full) layouts.forEach((o) => o.layout?.(ctx));
  }
  const layouts = []; resize(); gsap.ticker.lagSmoothing(0); // transitions follow the clock even if the tab is throttled

  /* ---------- loading ---------- */
  let last = performance.now(), loading = true, frame = null, moved = false;
  const setPointer = (e) => { ctx.pointer.set(e.clientX / innerWidth, 1 - e.clientY / innerHeight); ctx.ndc.set(ctx.pointer.x * 2 - 1, ctx.pointer.y * 2 - 1); };
  const tick = (now) => {
    const raw = (now - last) / 1000; last = now; ctx.dt = Math.min(raw, 1 / 20); ctx.time += ctx.dt * (calm ? 0.35 : 1);
    if (loading) { loader.update(ctx); comp.grade.uniforms.uFade.value = 1; comp.render(gl, ctx.time, ctx.aspect, loader.pass); } else frame(raw);
    requestAnimationFrame(tick);
  }; requestAnimationFrame(tick);

  if (history.scrollRestoration) history.scrollRestoration = 'manual'; const slugAt = () => content.projects.findIndex((p) => location.hash === `#/work/${p.slug}`), deep = slugAt(); scrollTo(0, 0);
  const reel = new Clip(content.reel), clips = content.projects.map((p) => new Clip(p.video, p.poster)), half = small ? '_half' : '', M = 'models/', As = { noise: noiseTexture() };
  const jobs = { face: portraitData(['media/face_a.jpg', 'media/face_b.jpg']), studio: panorama(gl, `${M}env_studio.exr`), colour: panorama(gl, `${M}env_colour.exr`), chamber: model(`${M}chamber.glb`), monument: model(`${M}monument.glb`), monumentLight: lightmaps(gl, ['sun', 'sky', 'back'].map((k) => `${M}monument_${k}${half}.webp`)), tunnel: model(`${M}tunnel.glb`), turtle: model(`${M}turtle.glb`), dolphin: model(`${M}dolphin.glb`), chamberLight: lightmaps(gl, ['sky', 'screen', 'lamps'].map((k) => `${M}chamber_${k}${half}.webp`)), tunnelLight: lightmaps(gl, ['behind', 'own', 'ahead'].map((k) => `${M}tunnel_${k}${half}.webp`)) };
  for (const w of ['400', '500', '600', '700']) jobs[`font${w}`] = document.fonts.load(`${w} 20px "Kode Mono"`); clips.forEach((c, i) => { jobs[`still${i}`] = c.ready; });
  const names = Object.keys(jobs); let done = 0; loader.target = 0.05; await Promise.all(names.map(async (k) => { As[k] = await jobs[k]; loader.target = 0.05 + 0.7 * (++done / names.length); })); ctx.assets = As; ctx.visitors = new Visitors(As); reel.arm(); clips[0].arm();

  const breathe = () => new Promise((r) => setTimeout(r, 0)), scenes = {};
  for (const [id, make] of Object.entries({ hero: () => new Hero(As, q), intro: () => new Intro(As, content.intro, q), work: () => new Work(As, content.projects, clips, q), studio: () => new Chamber(As, q), skills: () => new Skills(As, content.skills.groups, q), build: () => new Showcase(As, content.build, q), story: () => new Timeline(As, content.story.items, q), play: () => new Monument(As, q), end: () => new Ending(As, q) })) { scenes[id] = make(); layouts.push(scenes[id]); loader.target += 0.015; await breathe(); }
  const { work, studio, build, play } = scenes, detail = new Detail(q); layouts.push(detail);
  const reelSoft = new SoftClip(224), detailSoft = new SoftClip(128); ctx.reelSoft = reelSoft.texture; ctx.detailSoft = detailSoft.texture; resize(); addEventListener('resize', () => resize());

  // One pixel holding the current video's average colour, read back without stalling. It lights the hall, glass and menu.
  const avgRT = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }), avgPx = new Uint8Array(4), avgPass = new Pass(`uniform sampler2D t;void main(){gl_FragColor=vec4(pow(textureLod(t,vec2(.5),12.).rgb,vec3(.4545)),1.);}`, { t: { value: null } }); let avgBusy = false;

  /* ---------- moving around ---------- */
  const state = { s: 0, lens: 0, show: 0, project: -1, busy: false }, proxy = { y: 0 }; let vel = 0, held = false, frames = 0, here = 'hero';
  const pos = () => scrollY / innerHeight;
  function glide(to, then, hold = false) { // a held glide (opening a project) ignores the wheel, so it always finishes
    proxy.y = scrollY; const y = to * innerHeight, dist = Math.abs(y - scrollY) / innerHeight; gsap.killTweensOf(proxy); held = hold;
    if (calm || dist < 0.02) { held = false; scrollTo(0, y); then?.(); return; }
    gsap.to(proxy, { y, duration: clamp(0.5 + dist * 0.2, 0.6, 2.6), ease: 'power2.inOut', onUpdate: () => scrollTo(0, proxy.y), onComplete: () => { held = false; then?.(); } });
  }
  for (const e of ['wheel', 'touchstart']) addEventListener(e, () => { if (!held) gsap.killTweensOf(proxy); }, { passive: true });
  const goTo = (id) => { const go = () => glide(stops[id] ?? 0); if (state.project >= 0) close(go); else go(); };
  document.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => goTo(b.dataset.go)));

  const accent = (c) => (c ? root.style.setProperty('--accent', `color-mix(in oklab, ${c} 70%, white)`) : root.style.removeProperty('--accent')); let lastFocus = null;
  function enter(i) { const p = content.projects[i]; state.project = i; document.title = `${p.title.join(' ')} | ${content.title}`; detail.open(p, clips[i]); clips.forEach((c, j) => c.want(j === i)); accent(p.accent); panel.show('detail', p); panel.article.focus({ preventScroll: true }); }
  function open(i, push = true) {
    if (state.busy || state.project >= 0) return; state.busy = true; lastFocus = document.activeElement; root.classList.add('locked');
    glide(card(i), () => {
      state.s = pos(); body.classList.add('open'); if (push) history.pushState({ open: true }, '', `#/work/${content.projects[i].slug}`); enter(i); sound.whoosh(true); const d = calm ? 0.01 : 1;
      gsap.timeline({ onComplete: () => { state.busy = false; } }).to(work, { zoom: 1, duration: 0.85 * d, ease: 'power2.in' }, 0).to(state, { lens: 1, duration: 1.05 * d, ease: 'power1.inOut' }, 0.16 * d).to(state, { show: 1, duration: 0.6 * d, ease: 'power1.out' }, 0.3 * d);
    }, true);
  }
  function next() { if (state.busy || state.project < 0) return; const i = (state.project + 1) % n; history.replaceState({ open: true }, '', `#/work/${content.projects[i].slug}`); enter(i); scrollTo(0, card(i) * innerHeight); state.s = pos(); }
  function close(then) {
    if (state.busy || state.project < 0) return; state.busy = true; sound.whoosh(false); body.classList.remove('open'); panel.show('work'); accent(null); document.title = content.title; const d = calm ? 0.01 : 1;
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    gsap.timeline({ onComplete: () => { state.busy = false; state.project = -1; root.classList.remove('locked'); if (lastFocus?.isConnected) lastFocus.focus({ preventScroll: true }); if (typeof then === 'function') then(); } })
      .to(state, { lens: 0, duration: 0.95 * d, ease: 'power1.inOut' }, 0).to(work, { zoom: 0, duration: d, ease: 'power2.out' }, 0.15 * d).set(state, { show: 0 });
  }
  addEventListener('popstate', () => { const i = slugAt(); if (i < 0) close(); else open(i, false); });
  let pull = 0, pullAt = 0; addEventListener('wheel', (e) => { const now = performance.now(); if (state.project < 0 || state.busy) { pull = 0; pullAt = now; return; } if (now - pullAt > 350) pull = 0; else if (pull === 0 && now - pullAt < 120) { pullAt = now; return; } pullAt = now; pull += e.deltaY; if (Math.abs(pull) > 90) { pull = 0; close(); } }, { passive: true }); // leftover scroll momentum can't close a page that just opened

  const player = $('#player'), movie = player.querySelector('video');
  const watch = () => { if (player.open) return; clips[0].want(false); const big = Math.max(screen.width, screen.height); movie.src = (big >= 1200 && big * devicePixelRatio >= 2200) || !content.about.card ? content.about.video : content.about.card; player.showModal(); sound.duck(true); movie.play().catch(() => {}); };
  player.querySelector('.x').addEventListener('click', () => player.close()); player.addEventListener('close', () => { movie.pause(); sound.duck(false); if (state.project === 0) clips[0].want(true); });
  const panel = new Panel($('#panel'), content, { pick: (i) => open(i), close: () => close(), next, play: watch, finish: (i) => build.setFinish(i), finishes: build.finishes, calm });
  new Chat($('#chat'), content.chat, { go: goTo, calm, summon: (k) => { ctx.visitors.call(k); if (!['hero', 'skills', 'end'].includes(here)) goTo('skills'); } }); // eslint-disable-line no-new
  { const C = content.contact; $('#contact').append(el('p', { className: 'kicker', textContent: C.kicker }), el('h2', { textContent: C.headline }), el('a', { className: 'mail', href: `mailto:${C.email}`, textContent: C.email }), el('ul', {}, ...C.links.map((l) => el('li', {}, l.url ? el('a', { href: l.url, target: '_blank', rel: 'noopener', textContent: l.label }) : el('span', { textContent: l.label }))), el('li', {}, el('button', { type: 'button', textContent: C.top, onclick: () => glide(0) })))); if (C.credit) { const c = el('p', { className: 'credit' }); c.innerHTML = '<svg viewBox="-9 -9 18 18" aria-hidden="true"><circle r="7.8"/><path d="M3.4-4H-1.4L-3.4-2.5v1.2L3.4 1.3v1.2L1.4 4h-4.8"/></svg>'; c.append(C.credit); $('#contact').append(c); } }

  let down = null; const ui = (e) => e.target.closest?.('button,a,aside,input,dialog,#chat,#contact,nav');
  addEventListener('pointermove', (e) => { if (down && here === 'build' && build.live && e.pointerType === 'mouse') { const dx = (e.clientX - down.x) / innerWidth; build.spin.x += dx * 4; build.spin.v = dx * 60; down.far += Math.abs(dx); down.x = e.clientX; } setPointer(e); moved = true; ctx.pointerSeen = e.pointerType === 'mouse'; ctx.overUI = !!ui(e); }, { passive: true });
  addEventListener('pointerdown', (e) => { if (!ui(e)) down = { x: e.clientX, far: 0 }; }); addEventListener('pointerup', () => setTimeout(() => { down = null; }));
  addEventListener('click', (e) => {
    if (loading || ui(e) || player.open) return; setPointer(e); if (state.project >= 0) { if (state.project === 0 && !state.busy && detail.over(ctx)) watch(); return; }
    if (here === 'intro') { scenes.intro.poke(ctx.ndc, ctx.time); sound.note(ctx.pointer.x); } else if (here === 'story') { scenes.story.poke(ctx.ndc, ctx.time); sound.note(ctx.pointer.x); } else if (here === 'end') { scenes.end.poke(ctx.ndc, ctx.time); sound.ping(); } else if (here === 'skills') { scenes.skills.poke(ctx.ndc); sound.note(ctx.pointer.x); } else if (here === 'work') { const i = work.pick(ctx.ndc); if (i >= 0) open(i); else { work.poke(ctx.ndc); sound.note(ctx.pointer.x); } } else if (here === 'studio') { studio.poke(ctx.ndc); sound.note(ctx.pointer.x); } else if (here === 'play') { play.poke(ctx.ndc, ctx.time); sound.ping(); } else if (here === 'build' && build.live && !(down?.far > 0.01) && build.tap(ctx.ndc)) sound.click();
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { close(); } if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input,button,a')) return; if (here === 'build' && build.type(e)) { sound.click(); if (!/^(Arrow|Page|End|Home|Tab|F\d)/.test(e.code)) e.preventDefault(); } });
  const track = $('#tracks'), named = () => { track.querySelector('span').textContent = `${sound.track + 1}. ${sound.name}   `.repeat(3); }; named(); $('#sound').addEventListener('click', () => { const on = sound.toggle(); $('#sound').setAttribute('aria-pressed', String(on)); track.classList.toggle('on', on); }); track.querySelectorAll('button').forEach((b, i) => b.addEventListener('click', () => { sound.change(i ? 1 : -1); named(); }));
  const wave = $('#sound path'), thumb = $('#thumb'), hint = $('#hint'), contact = $('#contact'), gauge = $('#depth'), [gN, gL] = gauge.children; let lastDepth = '';

  /* ---------- frame ---------- */
  const args = (id, s, w) => { // what each scene needs to know about where the page is
    const p = id === 'hero' ? s / LEN.hero : (s - T[id]) / (LEN[id] + (id === 'end' ? 1 : 2)), canHover = here === id && state.project < 0 && !state.busy && !ctx.overUI && !player.open;
    if (id !== 'work') return { p, canHover };
    const ws = clamp((s - card(0)) / 1.2, -0.3, n - 1 + 0.2), wi = Math.round(ws), wf = ws - wi; return { cards: wi + (Math.sign(wf) * Math.pow(Math.abs(wf) * 2, 1.55)) / 2, enter: smooth(0, 1, w), canHover };
  };
  frame = (raw) => {
    frames++; ctx.lite = stage.lite = calm ? Math.max(1, quality.lite) : quality.lite; ctx.pointerMoved = moved; ctx.idle = moved ? 0 : ctx.idle + ctx.dt; moved = false; quality.begin();
    ctx.soft.x = damp(ctx.soft.x, calm ? 0 : ctx.ndc.x, 3, ctx.dt); ctx.soft.y = damp(ctx.soft.y, calm ? 0 : ctx.ndc.y, 3, ctx.dt);
    const prev = state.s; state.s = clamp(damp(state.s, pos(), calm ? 40 : 6.5, ctx.dt), 0, T.total); const s = state.s; vel = damp(vel, Math.abs(s - prev) / Math.max(ctx.dt, 1e-3), 6, ctx.dt);
    fluid.update(gl, ctx.dt, ctx.pointer, ctx.aspect, calm ? 0 : 1); ctx.fluid = fluid.texture;

    let i = ids.length - 1; while (i > 0 && s < T[ids[i]]) i--; const id = ids[i], w = i ? clamp(s - T[id]) : 1, prevId = w < 1 ? ids[i - 1] : null; here = w > 0.55 || !prevId ? id : prevId;
    const on = (k) => k === id || k === prevId, inDetail = state.lens > 0, worldOn = state.lens < 1, useReel = on('hero') || on('end');
    reel.want(useReel); work.active = on('work') && state.project < 0; if (!on('work') && state.project < 0) clips.forEach((c) => c.want(false));
    if (useReel) reelSoft.update(gl, reel); const src = state.project >= 0 ? clips[state.project] : on('work') ? clips[work.near] : null; if (src && frames % 2 === 0) detailSoft.update(gl, src, 1.2);

    if (worldOn) { if (prevId) { scenes[prevId].update(ctx, args(prevId, s, 1)); scenes[prevId].render(ctx, stage, A); } scenes[id].update(ctx, args(id, s, w)); scenes[id].render(ctx, stage, prevId ? B : A); }
    if (inDetail || state.project >= 0) { if (state.project >= 0) detail.u.tV.value = clips[state.project].texture; detail.update(ctx, state.show); detail.render(ctx, D); }
    const u = comp.mix.uniforms; u.tA.value = A.texture; u.tB.value = B.texture; u.tD.value = D.texture; u.uWipe.value = prevId ? w : 0; u.uLens.value = state.lens;
    if (inDetail && worldOn) work.centre(state.project >= 0 ? state.project : work.near, u.uC.value); comp.render(gl, ctx.time, ctx.aspect); quality.end();

    /* light from the current video */
    const soft = src ? detailSoft : useReel && here !== 'intro' ? reelSoft : null, k = !soft ? 0 : here === 'hero' ? lerp(0.12, 1, smooth(0.3, 0.66, s / LEN.hero)) : 1, room = here === 'studio' ? studio.beads.glow : null;
    if (soft && !avgBusy && frames % 5 === 0) { avgPass.uniforms.t.value = soft.texture; avgPass.render(gl, avgRT); avgBusy = true; gl.readRenderTargetPixelsAsync(avgRT, 0, 0, 1, 1, avgPx).then(() => { const c = new THREE.Color().setRGB(avgPx[0] / 255, avgPx[1] / 255, avgPx[2] / 255, THREE.SRGBColorSpace); ctx.avg.lerp(c, 0.35); avgBusy = false; }, () => { avgBusy = false; }); }
    ctx.amb.r = damp(ctx.amb.r, room ? room.r * 0.22 : lerp(0.010, ctx.avg.r, k), 3, ctx.dt); ctx.amb.g = damp(ctx.amb.g, room ? room.g * 0.22 : lerp(0.030, ctx.avg.g, k), 3, ctx.dt); ctx.amb.b = damp(ctx.amb.b, room ? room.b * 0.22 : lerp(0.042, ctx.avg.b, k), 3, ctx.dt);

    /* page furniture */
    if (frames % 4 === 0) {
      const m = Math.max(ctx.amb.r, ctx.amb.g, ctx.amb.b, 0.01), c = (v) => Math.round(120 + 120 * Math.pow(v / m, 0.7)); root.style.setProperty('--glow', `${c(ctx.amb.r)}, ${c(ctx.amb.g)}, ${c(ctx.amb.b)}`);
      const settled = w > 0.8 || here !== id; if (state.project < 0 && !state.busy) panel.show(!settled || ['hero', 'intro', 'end'].includes(here) ? '' : here === 'build' && build.live ? 'type' : here);
      if (here === 'work') panel.current(work.near); else if (panel.mode === 'type') panel.current(build.kb.finish);
      body.classList.toggle('pointing', state.project < 0 && !ctx.overUI && ((here === 'work' && work.hovered >= 0) || (here === 'build' && build.hot) || here === 'play')); const showContact = here === 'end' && s > T.end + 1 + LEN.end * 0.66; contact.classList.toggle('on', showContact); body.classList.toggle('contact-on', showContact);
      { const z = content.depth.zones[id], k = id === 'hero' ? clamp(s / (LEN.hero + 1)) : clamp((s - T[id]) / (LEN[id] + 1)), m = Math.round(lerp(z[0], z[1], k)), txt = `${String(m).padStart(4, '0')} ${content.depth.unit}`; if (txt !== lastDepth) { lastDepth = txt; gN.textContent = txt; gL.textContent = (w > 0.5 || !prevId ? z : content.depth.zones[prevId])[2]; } } // the depth gauge
      document.querySelectorAll('[data-go]').forEach((b) => b.setAttribute('aria-current', String(b.dataset.go === (here === 'end' ? 'contact' : here === 'work' && work.near === 0 ? 'about' : here))));
    }
    const lv = sound.update(ctx.dt, clamp(vel * 0.5)); let d = ''; for (let j = 0; j <= 24; j++) { const x = j / 24; d += `${j ? 'L' : 'M'}${(x * 60).toFixed(1)} ${(8 + Math.sin(x * 9 - ctx.time * 4) * Math.sin(x * Math.PI) * (0.4 + lv * 7) + Math.sin(x * 21 + ctx.time * 7) * Math.sin(x * Math.PI) * lv * 1.6).toFixed(2)}`; } wave.setAttribute('d', d);
    thumb.style.transform = `translateY(${(s / T.total) * (innerHeight - 46)}px)`; hint.style.opacity = String(smooth(0.9, 1, ctx.intro) * smooth(0.5, 0.05, s) * 0.8);
    if (quality.sample(raw, state.busy || frames < 90)) resize(false);
  };

  /* ---------- warm up, then begin ---------- */
  // Draw everything once behind the loader so scrolling never hitches.
  fluid.update(gl, 0.016, ctx.pointer, ctx.aspect); ctx.fluid = fluid.texture; reelSoft.update(gl, reel); detailSoft.update(gl, clips[0]); ctx.intro = 1;
  for (const id of ids) { scenes[id].update(ctx, id === 'work' ? { cards: 0, enter: 1 } : { p: 0.5 }); scenes[id].render(ctx, stage, A); loader.target = Math.min(0.97, loader.target + 0.02); await breathe(); }
  detail.open(content.projects[0], clips[0]); detail.kick = 0; detail.update(ctx, 1); detail.render(ctx, D); ctx.intro = 0; loader.target = 1;
  await new Promise((r) => { const t = setInterval(() => { if (loader.value >= 1) { clearInterval(t); r(); } }, 30); });
  const tl = gsap.timeline(); tl.to(loader, { out: 1, duration: calm ? 0.01 : 0.8, ease: 'power2.in' }, 0.1).add(() => { loading = false; body.classList.remove('loading'); state.s = pos(); })
    .fromTo(comp.grade.uniforms.uFade, { value: 0 }, { value: 1, duration: 0.6 }).to(ctx, { intro: 1, duration: calm ? 0.01 : 2.2, ease: 'power2.out' }, '<');
  if (deep >= 0) tl.add(() => { scrollTo(0, card(deep) * innerHeight); state.s = pos(); open(deep, false); }, '-=1.6');
  if (import.meta.env.DEV) window.__site = { ctx, THREE, state, T, LEN, stops, sound, card, open, close, scenes, detail, comp, quality, get scale() { return quality.scale; } };
}
