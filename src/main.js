import * as THREE from 'three';
import gsap from 'gsap';
import { content } from './content.js';
import { clamp, damp, lerp, smooth } from './core/math.js';
import { Pass, rt } from './core/pass.js';
import { Fluid } from './core/fluid.js';
import { Composite } from './core/composite.js';
import { Stage, Slot } from './core/stage.js';
import { Clip, SoftClip } from './core/media.js';
import { Quality } from './core/quality.js';
import { lighter } from './core/lod.js';
import { model, panorama, lightmaps, noiseTexture, pause } from './core/assets.js';
import { Keyboard } from './objects/keyboard.js';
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
import { notice } from './ui/notice.js';

const $ = (s) => document.querySelector(s);
const root = document.documentElement, body = document.body, track = $('#track');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches;
// Your video is the first card: step inside it like any project.
const A0 = content.about; content.projects = [{ slug: 'about-me', about: true, links: [], facts: [], ...A0, video: A0.loop ?? A0.video }, ...content.projects];
const n = content.projects.length;

// How long each section holds, in screen heights, before the next one wipes in (each wipe takes one more).
const LEN = { hero: 3.8, intro: 1.4, work: 1.2 * (n - 1) + 0.5, studio: 2.8, skills: content.skills.groups.length + 0.4, build: 5.2, story: 1.1 * content.story.items.length + 0.4, play: 1.6, end: 2.8 };
const ids = Object.keys(LEN), T = {}; { let s = -1; for (const id of ids) { T[id] = s; s += 1 + LEN[id]; } T.total = s; }
const card = (i) => T.work + 1.1 + 1.2 * i;
const stops = { intro: T.intro + 1.6, about: card(0), work: card(1), studio: T.studio + 2.4, skills: T.skills + 1.2, build: T.build + 1, story: T.story + 0.2 * (LEN.story + 2), play: T.play + 1.9, contact: T.total };

// A phone's address bar slides away as you scroll, and the window's height changes with it. Everything here is measured against the height that never changes
// (the window with the bar hidden); otherwise the page would leap by whole sections each time the bar moved.
const probe = el('div'); probe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:100vh;height:100lvh;visibility:hidden;pointer-events:none'; body.append(probe);
const view = { w: 0, h: 0, unit: 1 }, SWIPE = touch ? 0.7 : 1; // a phone needs fewer swipes to reach the bottom
const measure = () => { const w = innerWidth, h = probe.offsetHeight || innerHeight; if (w === view.w && h === view.h) return false; view.w = w; view.h = h; view.unit = h * SWIPE; track.style.height = `${Math.ceil(T.total * view.unit + h)}px`; return true; };

document.title = content.title; $('#hint').textContent = touch ? content.scrollHintTouch : content.scrollHint;
writePlainText(); measure();

let gl;
try { gl = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); } catch { /* handled below */ }
const plain = (why) => { if (why) console.error(why); body.classList.add('no-gl'); body.classList.remove('loading'); if (!why) notice(content.slow, true); };
if (gl) start().catch(plain); else plain(); // whatever goes wrong, nobody is left staring at a loading screen

function writePlainText() {
  const esc = (t) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`), sec = (h) => { const s = document.createElement('section'); s.innerHTML = h; track.append(s); }, C = content;
  sec(`<h1>${esc(C.intro.headline.join(' '))}</h1><p>${esc(C.intro.body.filter(Boolean).join(' '))}</p>`);
  sec(`<h2>${esc(C.workHeading)}</h2>` + C.projects.map((p) => `<h3>${esc(p.title.join(' '))}</h3><p>${esc(p.meta)}</p><p>${esc(p.text)}</p>`).join(''));
  sec(`<h2>${esc(C.studio.heading)}</h2><p>${esc(C.studio.text)}</p>`);
  sec(`<h2>${esc(C.skills.heading)}</h2>` + C.skills.groups.map((g) => `<h3>${esc(g.name)}</h3><p>${esc(g.items.join(', '))}</p>`).join(''));
  sec(`<h2>${esc(C.build.heading)}</h2>` + C.build.layers.map((l) => `<h3>${esc(l.title)}</h3><p>${esc(l.text.join(' '))}</p>`).join(''));
  sec(`<h2>${esc(C.story.heading)}</h2>` + C.story.items.map((l) => `<h3>${esc(l.year)}: ${esc(l.title)}</h3><p>${esc(l.text.join(' '))}</p>`).join(''));
  sec(`<h2>${esc(C.contact.headline)}</h2><p>${esc(C.contact.email)}</p><p>${esc(C.contact.credit ?? '')}</p>`);
}

async function start() {
  gl.autoClear = false; gl.setClearColor(0, 1); gl.outputColorSpace = THREE.LinearSRGBColorSpace; gl.shadowMap.type = THREE.PCFShadowMap; // the grading pass encodes sRGB itself
  const small = touch || (navigator.hardwareConcurrency ?? 8) <= 4, dpr = Math.min(devicePixelRatio || 1, 2);
  const q = small ? { samples: 2, flora: 110000, streaks: 52, motes: 240, sheet: [120, 68], reef: 110000, beads: [72, 64], shoal: 3200, plankton: 90000, face: 60000, bells: 1400, wall: [58, 30, 0.1], shadow: 1024, kelp: 120, fish: 90, sand: [256, 160], sandMesh: [220, 140] } : { samples: 4, flora: 360000, streaks: 96, motes: 520, sheet: [176, 99], reef: 420000, beads: [128, 104], shoal: 7000, plankton: 280000, face: 115000, bells: 2600, wall: [104, 44, 0.08], shadow: 2048, kelp: 230, fish: 170, sand: [512, 320], sandMesh: [420, 260] };

  const ctx = {
    gl, calm, touch, drift: 0, vel: 0, here: 'hero', frame: 0, time: 0, dt: 0.016, w: 1, h: 1, H: 1, aspect: 1, intro: 0, idle: 0, pointerMoved: false, assets: null, fluid: null, visitors: null, lite: 0,
    pointer: new THREE.Vector2(0.5, 0.5), ndc: new THREE.Vector2(), soft: new THREE.Vector2(), amb: new THREE.Color(0.01, 0.03, 0.035), avg: new THREE.Color(0, 0, 0),
  };
  const fluid = new Fluid(), comp = new Composite(), stage = new Stage(q.samples), loader = new Loader($('#count')), sound = new Sound();
  // crisp: how sharp the scenes have to be before the eye notices (the last pass sharpens and fills the screen's own pixels). A big window counts by its number of pixels.
  // bare: the browser is drawing without a graphics chip at all (acceleration switched off, or an old driver). The processor can only manage a much smaller picture.
  const X = gl.getContext(), info = X.getExtension('WEBGL_debug_renderer_info'), chip = String(info ? X.getParameter(info.UNMASKED_RENDERER_WEBGL) : X.getParameter(X.RENDERER)), bare = /swiftshader|llvmpipe|softpipe|basic render|software/i.test(chip);
  const fill = (px) => Math.sqrt(px / (view.w * view.h)), quality = new Quality(gl, bare ? { min: Math.min(dpr, fill(1.3e5)), crisp: Math.min(dpr, fill(2.6e5)), max: Math.min(dpr, fill(5e5)), start: Math.min(dpr, fill(2.6e5)), slow: true } : touch ? { min: Math.min(dpr, 0.85), crisp: Math.min(dpr, 1.35), max: dpr, start: Math.min(dpr, 1.5) } : { min: clamp(fill(6.2e5), 0.45, dpr), crisp: clamp(fill(1.5e6), 0.6, dpr), max: Math.max(dpr, Math.min(2, dpr * 1.5)), start: dpr });
  // ?stats in the address shows which GPU draws the page, the render scale and the lite level (for checking a visitor's machine).
  if (/[?&]stats\b/.test(location.search)) { const box = document.createElement('pre'); box.style.cssText = 'position:fixed;left:8px;top:8px;z-index:99;margin:0;padding:8px 10px;background:rgba(0,0,0,.78);color:#9fe;font:11px/1.5 monospace;pointer-events:none;white-space:pre-wrap;max-width:52ch'; document.body.append(box); setInterval(() => { box.textContent = `GPU    ${chip}${bare ? ' (NO GRAPHICS CHIP IN USE)' : ''}\nscale  ${quality.scale.toFixed(2)} (crisp ${quality.crisp.toFixed(2)}, max ${quality.max.toFixed(2)})\nlite   ${quality.lite} (0 = all effects)\nGPU ms ${quality.ms.toFixed(1)} per frame, aiming under ${quality.budget.toFixed(1)} (${quality.cost?.toFixed(0)} at the start)\nscreen ${(1 / quality.period).toFixed(0)} Hz, drawing ${(1 / quality.period / quality.hold).toFixed(0)}\nview   ${innerWidth}x${innerHeight} @${devicePixelRatio}x`; }, 500); }
  const A = new Slot(q.samples), B = new Slot(q.samples), D = rt(1, 1);

  let finer = 1; // the canvas's own pixels per CSS pixel
  function resize(full = true) {
    const W = view.w, H = view.h, s = quality.scale; gl.setPixelRatio(1); const out = finer = bare ? Math.max(s, Math.min(1, fill(5e5))) : Math.max(s, touch ? Math.min(dpr, 2) : Math.min(dpr, 1.5)); gl.setSize(Math.round(W * out), Math.round(H * out), false); comp.scale(clamp((out / s - 1) * 1.4)); // the last pass always fills the screen's own pixels, however small the scenes are drawn
    ctx.w = Math.round(W * s); ctx.h = Math.round(H * s); ctx.aspect = W / H; ctx.H = H * Math.max(1.5, dpr); ctx.css = H;
    for (const o of [stage, comp, A, B, D]) o.setSize(ctx.w, ctx.h);
    if (full) layouts.forEach((o) => o.layout?.(ctx));
  }
  const setLite = () => { const l = calm ? Math.max(1, quality.lite) : quality.lite; if (l === ctx.lite && stage.lite === l) return; ctx.lite = l; stage.setLite(l, A, B); comp.setLite(l); fluid.steps = l > 1 ? 8 : 14; body.classList.toggle('lite', l > 0); };
  const layouts = []; resize(); gsap.ticker.lagSmoothing(0); // transitions follow the clock even if the tab is throttled

  /* ---------- loading ---------- */
  let last = performance.now(), loading = true, frame = null, moved = false;
  const setPointer = (e) => { ctx.pointer.set(e.clientX / view.w, 1 - e.clientY / view.h); ctx.ndc.set(ctx.pointer.x * 2 - 1, ctx.pointer.y * 2 - 1); };
  let beat = last; const tick = (now) => {
    const go = quality.beat((now - beat) / 1000); beat = now; if (!go && !loading) { requestAnimationFrame(tick); return; }
    const raw = Math.max(0, (now - last) / 1000); last = Math.max(last, now); /* the first frame can be stamped before `last` was taken: time must never run backwards */ ctx.dt = Math.min(raw, 1 / 20); ctx.time += ctx.dt * (calm ? 0.35 : 1);
    if (loading) { loader.update(ctx); comp.grade.uniforms.uFade.value = 1; comp.render(gl, ctx.time, ctx.aspect, loader.pass); } else frame(raw);
    requestAnimationFrame(tick);
  }; requestAnimationFrame(tick);

  if (history.scrollRestoration) history.scrollRestoration = 'manual'; const slugAt = () => content.projects.findIndex((p) => location.hash === `#/work/${p.slug}`), deep = slugAt(); scrollTo(0, 0);
  const reel = new Clip(content.reel, content.reelStill), sharp = !touch && Math.max(screen.width, screen.height) * (devicePixelRatio || 1) >= 2200, clips = content.projects.map((p) => new Clip(sharp && p.hd ? p.hd : p.video, p.poster)), half = () => (small || quality.lite > 1 ? '_half' : ''), M = 'models/', solid = async (name) => lighter(...(await Promise.all([model(`${M}${name}.glb`), `${M}${name}_lod.bin`]))), As = { noise: noiseTexture(), floats: !!gl.getContext().getExtension('EXT_color_buffer_float') };
  // What the first three places need. The deeper ones load while you look around; see `deeper`.
  const jobs = { face: portraitData(['media/face_a.jpg', 'media/face_b.jpg']), studio: panorama(gl, `${M}env_studio.exr`), turtle: solid('turtle'), dolphin: solid('dolphin') };
  for (const w of ['400', '500', '600', '700']) jobs[`font${w}`] = document.fonts.load(`${w} 20px "Kode Mono"`); jobs.reel = reel.ready; clips.forEach((c, i) => { jobs[`still${i}`] = c.ready; });
  const names = Object.keys(jobs); let done = 0; loader.target = 0.05; await Promise.all(names.map(async (k) => { As[k] = await jobs[k]; loader.target = 0.05 + 0.7 * (++done / names.length); })); ctx.assets = As; ctx.visitors = new Visitors(As, { small, load: (name) => (giants[name] ??= solid(name)) }); ctx.hear = (who) => (who === 'whale' ? sound.song() : sound.dread());

  const giants = {}, breathe = () => new Promise((r) => setTimeout(r, 0)), scenes = {}, light = (name, keys) => lightmaps(gl, keys.map((k) => `${M}${name}_${k}${half()}.webp`));
  const make = { hero: () => new Hero(As, q), intro: () => new Intro(As, content.intro, q), work: () => new Work(As, content.projects, clips, q), studio: () => new Chamber(As, q), skills: () => new Skills(As, content.skills.groups, q), build: () => new Showcase(As, content.build, q), story: () => new Timeline(As, content.story.items, q), play: () => new Monument(As, q), end: () => new Ending(As, q) };
  const needs = { studio: { chamber: () => solid('chamber'), chamberLight: () => light('chamber', ['sky', 'screen', 'lamps']) }, build: { colour: () => panorama(gl, `${M}env_colour.exr`), keyboard: async () => { const k = new Keyboard(As, true); for (const _ of k.build(As)) await pause(); return k; } }, story: { tunnel: () => solid('tunnel'), tunnelLight: () => light('tunnel', ['behind', 'own', 'ahead']) }, play: { monument: () => solid('monument'), monumentLight: () => light('monument', ['sun', 'sky', 'back']) } };
  for (const id of ids.slice(0, 3)) { scenes[id] = make[id](); layouts.push(scenes[id]); loader.target += 0.05; await breathe(); }
  const { work } = scenes, detail = new Detail(q, gl); layouts.push(detail);
  const reelSoft = new SoftClip(224), detailSoft = new SoftClip(128); ctx.reelSoft = reelSoft.texture; ctx.detailSoft = detailSoft.texture; resize();
  let fitting = 0; const fit = () => { fitting = 0; const at = state.s; if (!measure()) return; resize(); jump(at * view.unit); }; // turning a phone keeps your place
  addEventListener('resize', () => { fitting ||= requestAnimationFrame(fit); });

  // One pixel holding the current video's average colour, read back without stalling. It lights the hall, glass and menu.
  const avgRT = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }), avgPx = new Uint8Array(4), avgPass = new Pass(`uniform sampler2D t;void main(){gl_FragColor=vec4(pow(textureLod(t,vec2(.5),12.).rgb,vec3(.4545)),1.);}`, { t: { value: null } }); let avgBusy = false;

  /* ---------- moving around ---------- */
  const state = { s: 0, lens: 0, show: 0, project: -1, busy: false }, proxy = { y: 0 }; let vel = 0, held = false, frames = 0, here = 'hero', limit = T.studio - 0.001, waiting = false, building = false, lastPair = ''; // limit: how deep you can go so far
  let top = 0; const jump = (y) => { scrollTo(0, y); top = scrollY; }, pos = () => top / view.unit; addEventListener('scroll', () => { top = scrollY; }, { passive: true }); // asking for scrollY makes the browser lay the page out again, so ask only when it changed
  function glide(to, then, hold = false) { // a held glide (opening a project) ignores the wheel, so it always finishes
    proxy.y = scrollY; const y = to * view.unit, dist = Math.abs(y - scrollY) / view.unit; gsap.killTweensOf(proxy); held = hold;
    if (calm || dist < 0.02) { held = false; jump(y); then?.(); return; }
    gsap.to(proxy, { y, duration: clamp(0.5 + dist * 0.2, 0.6, 2.6), ease: 'power2.inOut', onUpdate: () => jump(proxy.y), onComplete: () => { held = false; then?.(); } });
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
  function next() { if (state.busy || state.project < 0) return; const i = (state.project + 1) % n; history.replaceState({ open: true }, '', `#/work/${content.projects[i].slug}`); enter(i); jump(card(i) * view.unit); state.s = pos(); }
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
  const panel = new Panel($('#panel'), content, { pick: (i) => open(i), close: () => close(), next, play: watch, finish: (i) => scenes.build.setFinish(i), get finishes() { return scenes.build.finishes; }, touch, keys: () => keys.focus({ preventScroll: true }), calm });
  new Chat($('#chat'), content.chat, { go: goTo, calm, summon: (k) => { ctx.visitors.call(k); if (['intro', 'studio', 'story'].includes(here) || (!['turtle', 'dolphin', 'manta', 'fish'].includes(k) && here === 'work') || state.project >= 0) goTo('skills'); } }); // eslint-disable-line no-new
  { const C = content.contact; $('#contact').append(el('p', { className: 'kicker', textContent: C.kicker }), el('h2', { textContent: C.headline }), el('a', { className: 'mail', href: `mailto:${C.email}`, textContent: C.email }), el('ul', {}, ...C.links.map((l) => el('li', {}, l.url ? el('a', { href: l.url, target: '_blank', rel: 'noopener', textContent: l.label }) : el('span', { textContent: l.label }))), el('li', {}, el('button', { type: 'button', textContent: C.top, onclick: () => glide(0) })))); if (C.credit) { const c = el('p', { className: 'credit' }); c.innerHTML = '<svg viewBox="-9 -9 18 18" aria-hidden="true"><circle r="7.8"/><path d="M3.4-4H-1.4L-3.4-2.5v1.2L3.4 1.3v1.2L1.4 4h-4.8"/></svg>'; c.append(C.credit); $('#contact').append(c); } }

  // A phone may take the graphics away while the page is in the background: start fresh when it comes back, at the same place.
  $('#gl').addEventListener('webglcontextlost', (e) => { e.preventDefault(); try { sessionStorage.setItem('at', String(state.s)); } catch { /* private mode */ } if (document.hidden) addEventListener('visibilitychange', () => location.reload(), { once: true }); else setTimeout(() => location.reload(), 300); });
  document.addEventListener('visibilitychange', () => { sound.hush(document.hidden); });
  const keys = el('input', { id: 'keys', type: 'text', autocomplete: 'off', spellcheck: false, ariaHidden: 'true', tabIndex: -1 }); keys.setAttribute('autocapitalize', 'characters'); keys.setAttribute('aria-label', content.build.prompt); body.append(keys); // brings up a phone's own keyboard
  keys.addEventListener('focus', () => { ctx.typing = true; keys.value = ' '; }); keys.addEventListener('blur', () => { ctx.typing = false; });
  keys.addEventListener('input', () => { const v = keys.value.toUpperCase(), ch = v.at(-1); keys.value = ' '; const e = ch && ch !== ' ' ? { key: ch, code: /\d/.test(ch) ? `Digit${ch}` : `Key${ch}` } : { key: 'Backspace', code: 'Backspace' }; if (here === 'build' && scenes.build.type(e)) sound.click(); });
  let down = null; const ui = (e) => e.target.closest?.('button,a,aside,input,dialog,#chat,#contact,nav');
  let mouse = false, finger = false; const from = (e) => { mouse = e.pointerType === 'mouse'; finger = !mouse; ctx.overUI = !!ui(e); };
  addEventListener('pointermove', (e) => { if (down && here === 'build' && scenes.build.live) { const dx = (e.clientX - down.x) / view.w; scenes.build.spin.x += dx * 4; scenes.build.spin.v = dx * 60; down.far += Math.abs(dx); down.x = e.clientX; } setPointer(e); moved = true; from(e); }, { passive: true });
  addEventListener('touchmove', (e) => { const t = e.touches[0]; if (!t) return; setPointer(t); moved = true; }, { passive: true }); // the browser stops pointer events once a swipe scrolls the page; the finger still stirs the water
  addEventListener('pointerdown', (e) => { from(e); if (finger) { setPointer(e); fluid.last.copy(ctx.pointer); moved = true; } if (!ui(e)) down = { x: e.clientX, far: 0 }; }); // a finger lands, it doesn't sweep across
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => setTimeout(() => { down = null; }));
  addEventListener('click', (e) => {
    if (loading || ui(e) || player.open) return; setPointer(e); if (state.project >= 0) { if (state.project === 0 && !state.busy && detail.over(ctx)) watch(); return; }
    if (here === 'intro') { scenes.intro.poke(ctx.ndc, ctx.time); sound.note(ctx.pointer.x); } else if (here === 'story') { scenes.story.poke(ctx.ndc, ctx.time); sound.note(ctx.pointer.x); } else if (here === 'end') { scenes.end.poke(ctx.ndc, ctx.time); sound.ping(); } else if (here === 'skills') { scenes.skills.poke(ctx.ndc); sound.note(ctx.pointer.x); } else if (here === 'work') { const i = work.pick(ctx.ndc); if (i >= 0) open(i); else { work.poke(ctx.ndc); sound.note(ctx.pointer.x); } } else if (here === 'studio') { scenes.studio.poke(ctx.ndc); sound.note(ctx.pointer.x); } else if (here === 'play') { scenes.play.poke(ctx.ndc, ctx.time); sound.ping(); } else if (here === 'build' && scenes.build.live && !(down?.far > 0.01) && scenes.build.tap(ctx.ndc)) sound.click();
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { close(); } if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input,button,a')) return; if (here === 'build' && scenes.build.type(e)) { sound.click(); if (!/^(Arrow|Page|End|Home|Tab|F\d)/.test(e.code)) e.preventDefault(); } });
  const track = $('#tracks'), named = () => { track.querySelector('span').textContent = `${sound.track + 1}. ${sound.name}   `.repeat(3); }; named(); $('#sound').addEventListener('click', () => { const on = sound.toggle(); $('#sound').setAttribute('aria-pressed', String(on)); track.classList.toggle('on', on); }); track.querySelectorAll('button').forEach((b, i) => b.addEventListener('click', () => { sound.change(i ? 1 : -1); named(); }));
  const wave = $('#sound path'), thumb = $('#thumb'), hint = $('#hint'), contact = $('#contact'), gauge = $('#depth'), [gN, gL] = gauge.children; let lastDepth = '';

  /* ---------- frame ---------- */
  const args = (id, s, w) => { // what each scene needs to know about where the page is
    const p = id === 'hero' ? s / LEN.hero : (s - T[id]) / (LEN[id] + (id === 'end' ? 1 : 2)), canHover = here === id && state.project < 0 && !state.busy && !ctx.overUI && !player.open;
    if (id !== 'work') return { p, canHover };
    const ws = clamp((s - card(0)) / 1.2, -0.3, n - 1 + 0.2), wi = Math.round(ws), wf = ws - wi; return { cards: wi + (Math.sign(wf) * Math.pow(Math.abs(wf) * 2, ctx.aspect < 0.95 ? 3.2 : 2.2)) / 2, enter: smooth(0, 1, w), canHover };
  };
  frame = (raw) => {
    frames++; setLite(); ctx.pointerMoved = moved; ctx.idle = moved ? 0 : ctx.idle + ctx.dt; moved = false; ctx.pointerSeen = mouse || (finger && ctx.idle < 2.5); ctx.frame = frames; ctx.vel = vel; quality.begin();
    ctx.soft.x = damp(ctx.soft.x, calm ? 0 : ctx.ndc.x, 3, ctx.dt); ctx.soft.y = damp(ctx.soft.y, calm ? 0 : ctx.ndc.y, 3, ctx.dt);
    const prev = state.s; state.s = clamp(damp(state.s, pos(), calm ? 40 : 6.5, ctx.dt), 0, limit); ctx.drift = (state.s - prev) / Math.max(ctx.dt, 1e-3); const s = state.s; vel = damp(vel, Math.abs(s - prev) / Math.max(ctx.dt, 1e-3), 6, ctx.dt);
    fluid.update(gl, ctx.dt, ctx.pointer, ctx.aspect, calm ? 0 : 1); ctx.fluid = fluid.texture;

    let i = ids.length - 1; while (i > 0 && s < T[ids[i]]) i--; const id = ids[i], w = i ? clamp(s - T[id]) : 1, prevId = w < 1 ? ids[i - 1] : null; here = w > 0.55 || !prevId ? id : prevId;
    const on = (k) => k === id || k === prevId, inDetail = state.lens > 0, worldOn = state.lens < 1, useReel = on('hero') || on('end'); ctx.here = here; ctx.host = scenes[here].cam; ctx.visitors.settle(ctx); comp.grade.uniforms.uDread.value = ctx.danger * (inDetail ? 0 : 1); quality.at(id);
    reel.want(useReel); work.active = on('work') && state.project < 0; if (!on('work') && state.project < 0) clips.forEach((c) => c.want(false));
    const often = ctx.lite > 1 ? 3 : 1; if (useReel && frames % often === 0) reelSoft.update(gl, reel); const src = state.project >= 0 ? clips[state.project] : on('work') ? clips[work.near] : null; if (src && frames % (often + 1) === 0) detailSoft.update(gl, src, 1.2);

    stage.later = !prevId && !inDetail && finer > quality.scale * 1.03 ? finer / quality.scale : 0; stage.words = null;
    // While one place wipes into the next, a weaker machine draws them in turn, one per frame, so a transition costs no more than a scene.
    if (worldOn) {
      const pair = prevId ? `${prevId} ${id}` : '', turns = prevId && ctx.lite > 1 && pair === lastPair, dt = ctx.dt; lastPair = pair; if (turns) ctx.dt = Math.min(dt * 2, 1 / 20);
      if (prevId && (!turns || frames % 2)) { scenes[prevId].update(ctx, args(prevId, s, 1)); scenes[prevId].render(ctx, stage, A); } if (!turns || frames % 2 === 0) { scenes[id].update(ctx, args(id, s, w)); scenes[id].render(ctx, stage, prevId ? B : A); } ctx.dt = dt;
    }
    if (inDetail || state.project >= 0) { if (state.project >= 0) detail.u.tV.value = clips[state.project].texture; detail.update(ctx, state.show); detail.render(ctx, D); }
    const u = comp.mix.uniforms; u.tA.value = A.texture; u.tB.value = B.texture; u.tD.value = D.texture; u.uWipe.value = prevId ? w : 0; u.uLens.value = state.lens;
    if (inDetail && worldOn) work.centre(state.project >= 0 ? state.project : work.near, u.uC.value); comp.render(gl, ctx.time, ctx.aspect, comp.mix, inDetail ? (worldOn ? null : D) : prevId ? null : A.rt); if (stage.later) stage.print(gl); quality.end();

    /* light from the current video */
    const soft = src ? detailSoft : useReel && here !== 'intro' ? reelSoft : null, k = !soft ? 0 : here === 'hero' ? lerp(0.12, 1, smooth(0.3, 0.66, s / LEN.hero)) : 1, room = here === 'studio' ? scenes.studio.beads.glow : null;
    if (soft && !avgBusy && frames % 5 === 0) { avgPass.uniforms.t.value = soft.texture; avgPass.render(gl, avgRT); avgBusy = true; gl.readRenderTargetPixelsAsync(avgRT, 0, 0, 1, 1, avgPx).then(() => { const c = new THREE.Color().setRGB(avgPx[0] / 255, avgPx[1] / 255, avgPx[2] / 255, THREE.SRGBColorSpace); ctx.avg.lerp(c, 0.35); avgBusy = false; }, () => { avgBusy = false; }); }
    ctx.amb.r = damp(ctx.amb.r, room ? room.r * 0.22 : lerp(0.010, ctx.avg.r, k), 3, ctx.dt); ctx.amb.g = damp(ctx.amb.g, room ? room.g * 0.22 : lerp(0.030, ctx.avg.g, k), 3, ctx.dt); ctx.amb.b = damp(ctx.amb.b, room ? room.b * 0.22 : lerp(0.042, ctx.avg.b, k), 3, ctx.dt);

    /* page furniture */
    if (frames % 4 === 0) {
      const m = Math.max(ctx.amb.r, ctx.amb.g, ctx.amb.b, 0.01), c = (v) => Math.round(120 + 120 * Math.pow(v / m, 0.7)); root.style.setProperty('--glow', `${c(ctx.amb.r)}, ${c(ctx.amb.g)}, ${c(ctx.amb.b)}`);
      if (body.dataset.here !== here) body.dataset.here = here; const settled = w > 0.8 || here !== id; if (state.project < 0 && !state.busy) panel.show(!settled || ['hero', 'intro', 'end'].includes(here) ? '' : here === 'build' && scenes.build.live ? 'type' : here);
      if (here === 'work') panel.current(work.near); else if (panel.mode === 'type') panel.current(scenes.build.kb.finish);
      body.classList.toggle('pointing', state.project < 0 && !ctx.overUI && ((here === 'work' && work.hovered >= 0) || (here === 'build' && scenes.build.hot) || here === 'play')); const showContact = here === 'end' && s > T.end + 1 + LEN.end * 0.66; contact.classList.toggle('on', showContact); body.classList.toggle('contact-on', showContact);
      { const z = content.depth.zones[id], k = id === 'hero' ? clamp(s / (LEN.hero + 1)) : clamp((s - T[id]) / (LEN[id] + 1)), m = Math.round(lerp(z[0], z[1], k)), txt = `${String(m).padStart(4, '0')} ${content.depth.unit}`; if (txt !== lastDepth) { lastDepth = txt; gN.textContent = txt; } const place = ctx.guest ?? (w > 0.5 || !prevId ? z : content.depth.zones[prevId])[2]; if (gL.textContent !== place) gL.textContent = place; } // who is passing, or where you are // the depth gauge
      document.querySelectorAll('[data-go]').forEach((b) => b.setAttribute('aria-current', String(b.dataset.go === (here === 'end' ? 'contact' : here === 'work' && work.near === 0 ? 'about' : here))));
    }
    const lv = sound.update(ctx.dt, clamp(vel * 0.5)); let d = ''; for (let j = 0; j <= 24; j++) { const x = j / 24; d += `${j ? 'L' : 'M'}${(x * 60).toFixed(1)} ${(8 + Math.sin(x * 9 - ctx.time * 4) * Math.sin(x * Math.PI) * (0.4 + lv * 7) + Math.sin(x * 21 + ctx.time * 7) * Math.sin(x * Math.PI) * lv * 1.6).toFixed(2)}`; } wave.setAttribute('d', d);
    thumb.style.transform = `translateY(${(s / T.total) * (innerHeight - 46)}px)`; { const wait = pos() > limit + 0.02; if (wait !== waiting) { waiting = wait; hint.textContent = wait ? content.waitHint : touch ? content.scrollHintTouch : content.scrollHint; hint.classList.toggle('wait', wait); } } hint.style.opacity = String(waiting ? 0.9 : smooth(0.9, 1, ctx.intro) * smooth(0.5, 0.05, s) * 0.8);
    if (quality.sample(raw, state.busy || frames < 60 || !!prevId || building || document.hidden, vel < 0.08, limit < T.total)) resize(false);
  };

  /* ---------- warm up, then begin ---------- */
  const parts = (o) => [o.back, o.glass, o.front, o.scene].filter((x) => x?.isScene), warm = (id) => { scenes[id].update(ctx, id === 'work' ? { cards: 0, enter: 1 } : { p: 0.5 }); scenes[id].render(ctx, stage, A); };
  /** Compiles a scene's shaders off to the side (the page keeps moving), then draws it once unseen, so arriving there never hitches. */
  const prepare = async (id) => { const o = scenes[id], all = [], seen = new Set(); for (const x of parts(o)) { const list = []; x.traverse((m) => { if (m.material && !seen.has(m.material)) { seen.add(m.material); list.push(m); } }); for (const m of list) { gl.shadowMap.enabled = id === 'build'; all.push(gl.compileAsync(m, o.cam, x)); gl.shadowMap.enabled = false; if (!loading) await pause(); } } await Promise.all(all); if (loading) warm(id); else await thaw(id); };
  /** The first time something is drawn, the graphics driver stops to get ready for it. So draw a new place a few things at a time, tiny and unseen, one lot per frame. */
  const tiny = new Stage(q.samples), dot = new Slot(q.samples), thaw = async (id) => {
    const o = scenes[id], c = { ...ctx, w: 64, h: 36 }, list = []; tiny.setSize(64, 36); dot.setSize(64, 36); tiny.setLite(ctx.lite, dot);
    for (const x of parts(o)) { tiny.lift(x); x.traverse((m) => { if ((m.isMesh || m.isPoints || m.isLine) && m.material && m.layers.mask) list.push([m, m.layers.mask]); }); } o.update(c, { p: 0.5 });
    for (let i = 0; i < list.length; i += 3) { list.forEach(([m, mask], j) => { m.layers.mask = j >= i && j < i + 3 ? mask : 0; }); try { o.render(c, tiny, dot); } finally { list.forEach(([m, mask]) => { m.layers.mask = mask; }); } await pause(); }
    tiny.blit.mesh.removeFromParent(); // or this stage's own (black) backdrop would stay in the scene and cover the real one
  };

  fluid.update(gl, 0.016, ctx.pointer, ctx.aspect); ctx.fluid = fluid.texture; reelSoft.update(gl, reel); detailSoft.update(gl, clips[0]); ctx.intro = 1;
  for (const id of ids.slice(0, 3)) { await prepare(id); loader.target = Math.min(0.97, loader.target + 0.02); await breathe(); }
  { // how long does one real frame take on this machine? Start at the sharpness it can hold, instead of finding out while you watch.
    const px = new Uint8Array(4), g = gl.getContext(), shot = (id, a) => { const t = performance.now(); scenes[id].update(ctx, a); scenes[id].render(ctx, stage, A); comp.grade.uniforms.uFade.value = 0; comp.render(gl, ctx.time, ctx.aspect, comp.mix, A.rt); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); return performance.now() - t; };
    const cost = (id, a) => { shot(id, a); const first = shot(id, a); if (first > 60) return first; let best = first; for (let i = quality.lite > 2 ? 7 : 2; i--;) best = Math.min(best, shot(id, a)); return best; }; /* a chip that was resting needs a moment to wake up */ await breathe();
    quality.calibrate((lite, scale) => { quality.lite = lite; quality.scale = scale; setLite(); resize(false); comp.mix.uniforms.uWipe.value = 0.5; comp.grade.uniforms.uFade.value = 0; comp.render(gl, ctx.time, ctx.aspect); /* the transition, so the first one doesn't have to wait for its shader */ return Math.max(cost('hero', { p: 0.68 }), cost('work', { cards: 1, enter: 1 }) * 0.95); }); setLite(); resize(false);
  }
  detail.open(content.projects[0], clips[0]); detail.kick = 0; detail.update(ctx, 1); detail.render(ctx, D); ctx.intro = 0; loader.target = 1;
  await new Promise((r) => { const t = setInterval(() => { if (loader.value >= 1) { clearInterval(t); r(); } }, 30); });
  const tl = gsap.timeline(); tl.to(loader, { out: 1, duration: calm ? 0.01 : 0.8, ease: 'power2.in' }, 0.1).add(() => { loading = false; body.classList.remove('loading'); state.s = pos(); if (bare) setTimeout(() => notice(content.slow), 1500); })
    .fromTo(comp.grade.uniforms.uFade, { value: 0 }, { value: 1, duration: 0.6 }).to(ctx, { intro: 1, duration: calm ? 0.01 : 2.2, ease: 'power2.out' }, '<');
  // The deeper places: fetched, built and compiled one by one while you look around, at moments when nothing is moving.
  (async () => {
    const rest = ids.slice(3), fetchAll = (id) => Promise.all(Object.entries(needs[id] ?? {}).map(async ([k, f]) => { As[k] ??= await f(); })); // The opening gets the machine to itself. Meanwhile the next place's files travel, but nothing is unpacked yet.
    for (const f of ['chamber.glb', 'chamber_lod.bin', ...['sky', 'screen', 'lamps'].map((k) => `chamber_${k}${half()}.webp`)]) fetch(M + f, { priority: 'low' }).catch(() => {}); await new Promise((r) => setTimeout(r, 2600)); ctx.visitors.plan(); let ahead = fetchAll(rest[0]);
    const quiet = async (id) => { const t = performance.now(); while (performance.now() - t < 2500 && state.s < T[id] - 3 && (vel > 0.03 || ctx.idle < 0.3 || state.busy || loading)) await new Promise((r) => setTimeout(r, 80)); };
    for (const [i, id] of rest.entries()) {
      await ahead; ahead = rest[i + 1] ? fetchAll(rest[i + 1]) : null; await quiet(id); building = true; scenes[id] = make[id](); layouts.push(scenes[id]); await breathe(); scenes[id].layout?.(ctx); scenes[id].ease?.(ctx.lite); await prepare(id); building = false; limit = rest[i + 1] ? T[rest[i + 1]] - 0.001 : T.total;
    }
    body.classList.add('ready');
  })().catch((e) => { building = false; console.error('A deeper section could not load:', e); }); // the page stays usable down to the last place that did load
  { let at = 0; try { at = +sessionStorage.getItem('at') || 0; sessionStorage.removeItem('at'); } catch { /* private mode */ } if (at > 0.05 && deep < 0) tl.add(() => { jump(at * view.unit); }, '-=2.1'); } // back where you were, after a phone took the graphics away
  if (deep >= 0) tl.add(() => { jump(card(deep) * view.unit); state.s = pos(); open(deep, false); }, '-=1.6');
  if (import.meta.env.DEV) window.__site = { get frame() { return frame; }, set frame(f) { frame = f; }, clips, reel, view, resize, stage, A, B, ctx, THREE, state, T, LEN, stops, sound, card, open, close, scenes, detail, comp, quality, get scale() { return quality.scale; } };
}
