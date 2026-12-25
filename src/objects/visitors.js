import * as THREE from 'three';
import { common, env } from '../core/glsl.js';
import { detail } from '../core/lod.js';
import { School } from './school.js';
import { SHARKS, WHALE, giantMaterial, dress } from './giants.js';

export const SWIM = {
  // Flippers beat like wings with the tips trailing; hind flippers steer.
  turtle: `vec3 swim(vec3 p,inout vec3 n){float s=p.z<0.?-1.:1.,az=abs(p.z),u=max(az-.25,0.),w=smoothstep(.22,.40,az)*smoothstep(-.30,-.02,p.x);
    float a=w*(sin(uPh-u*1.25)*.66+.10);float ca=cos(a),sa=sin(a),y=p.y+.045;p.y=-.045+y*mix(1.,ca,w)+u*sa;p.z=s*(mix(az,.25+u*ca-y*sa,w));p.x+=w*(cos(uPh-u*.9)*.30-.12)*u;n=normalize(vec3(n.x,n.y*ca-n.z*s*sa,(n.z*s*ca+n.y*sa)*s));
    float b=smoothstep(-.34,-.46,p.x)*smoothstep(.13,.26,az);p.y+=b*sin(uPh*.5+s*.8)*.07*(az-.1)*4.;p.y+=sin(uPh+.9)*.018;float h=smoothstep(.45,.75,p.x);p.y+=h*sin(uPh*.5)*.022;p.z+=h*uTurn*.10;return p;}`,
  // The whole body bends up and down, hardly at the nose and a lot at the tail.
  // Wings rise and fall in a slow wave that runs out to the tips; the whip of a tail trails behind.
  manta: `vec3 swim(vec3 p,inout vec3 n){float s=abs(p.z),k=uPh-s*1.9,a=sin(k)*.40*pow(s,1.45),dy=sign(p.z)*(.40*1.45*pow(max(s,.001),.45)*sin(k)-.40*pow(s,1.45)*1.9*cos(k));
    p.y+=a+sin(uPh-.7)*.025;p.z*=1.-.05*abs(sin(k))*s;n=normalize(vec3(n.x,n.y,n.z-dy*n.y));float tl=smoothstep(-.5,-1.4,p.x);p.z+=tl*sin(uPh*.8-p.x*3.)*.05;p.y+=tl*sin(uPh*.6-p.x*2.)*.03;return p;}`,
  dolphin: `vec3 swim(vec3 p,inout vec3 n){float b=clamp(.5-p.x,0.,1.05),A=.010+.135*pow(b,1.9),k=2.7;float y=A*sin(uPh-b*k),dy=-(.2565*pow(max(b,.001),.9)*sin(uPh-b*k)-A*k*cos(uPh-b*k));
    p.y+=y;p.z+=uTurn*.16*b*b;n=normalize(vec3(n.x-dy*n.y,n.y,n.z));return p;}`,
};

/** A manta ray, nose along +x, wings along z (span 2). Built here rather than modelled: a swept wing planform, a thick body, a whip tail. */
export function manta() {
  const P = [], C = [], I = [], nx = 34, nz = 30, xt = -0.06, dark = [0.022, 0.025, 0.03], pale = [0.30, 0.31, 0.32], belly = [0.70, 0.70, 0.67];
  const width = (x) => (x >= xt ? 1 + (0.17 - 1) * Math.pow((x - xt) / (0.5 - xt), 0.95) : Math.max(Math.pow(Math.max(0, (x + 0.5) / (xt + 0.5)), 2.1), 0.15 * Math.sqrt(Math.max(0, (x + 0.56) / 0.4))));
  for (const side of [1, -1]) {
    const base = P.length / 3;
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
      const x = 0.5 - (i / nx) * 1.02, f = (j / nz) * 2 - 1, w = width(x), z = f * w, th = 0.085 * Math.pow(1 - f * f, 1.4) * Math.exp(-(((x - 0.04) / 0.42) ** 2)), y = side > 0 ? th * 0.75 : -th * 0.45;
      P.push(x, y, z); let c;
      if (side > 0) { const patch = Math.exp(-(((x - 0.16) / 0.13) ** 2) - (((Math.abs(z) - 0.32) / 0.16) ** 2)); c = dark.map((v, q) => v + (pale[q] - v) * Math.min(1, patch * 1.3)); }
      else { const edge = Math.min(1, Math.max(0, (Math.abs(f) - 0.82) / 0.18)), spot = Math.sin(x * 61 + z * 17) * Math.sin(z * 53 - x * 9) > 0.92 ? 1 : 0; c = belly.map((v, q) => v + (dark[q] - v) * Math.max(edge * 0.8, spot * 0.7)); }
      C.push(...c, 0.3);
    }
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = base + i * (nz + 1) + j, b = a + nz + 1; if (side > 0) I.push(a, b, a + 1, b, b + 1, a + 1); else I.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  const tail = P.length / 3; // a thin whip, four-sided
  for (let r = 0; r <= 8; r++) { const x = -0.5 - r * 0.11, rad = 0.016 * (1 - r / 9); for (let j = 0; j < 4; j++) { const a = (j / 4) * Math.PI * 2; P.push(x, Math.sin(a) * rad, Math.cos(a) * rad); C.push(...dark, 0.3); } }
  for (let r = 0; r < 8; r++) for (let j = 0; j < 4; j++) { const a = tail + r * 4 + j, b = tail + r * 4 + ((j + 1) % 4); I.push(a, a + 4, b, b, a + 4, b + 4); }
  for (const s of [1, -1]) { const k = P.length / 3; P.push(0.5, 0, s * 0.10, 0.5, 0, s * 0.19, 0.63, -0.05, s * 0.12, 0.6, -0.07, s * 0.18); C.push(...dark, 0.3, ...dark, 0.3, ...dark, 0.3, ...dark, 0.3); I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } // the head fins
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I); g.computeVertexNormals(); return g;
}

function body(A, geometry, kind) {
  const u = { uPh: { value: 0 }, uTurn: { value: 0 }, uTime: { value: 0 }, uAmb: { value: new THREE.Color() }, tNoise: { value: A.noise }, tEnv: { value: A.studio.map }, uEnvTurn: { value: 0 }, uHaze: { value: 0.085 } };
  const m = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: `attribute vec4 color;uniform float uPh,uTurn;varying vec3 vN,vW,vP,vO;varying vec4 vC;${SWIM[kind]}
      void main(){vec3 n=normal,p=swim(position,n);vO=position;vC=color;vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*n);vec4 v=viewMatrix*w;vP=v.xyz;gl_Position=projectionMatrix*v;}`,
    fragmentShader: `varying vec3 vN,vW,vP,vO;varying vec4 vC;uniform sampler2D tNoise;uniform float uTime,uHaze;uniform vec3 uAmb;${common}${env}
      float web(vec2 p){vec2 w=texture2D(tNoise,p*.09+uTime*.013).xy-.5;float a=texture2D(tNoise,p*.12+w*.3+uTime*.016).x,b=texture2D(tNoise,p*.15-w*.26-uTime*.013).y;return pow(max(1.-abs(a-b)*3.4,0.),6.);}
      void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);float nv=max(dot(N,V),0.);float up=N.y*.5+.5;vec3 grain=texture2D(tNoise,vO.xz*2.6+vO.y).xyz;vec3 a=vC.rgb*(.80+.42*grain.x);
        float sun=max(N.y*.82+N.x*.1+.16,0.)*(.45+1.9*web(vW.xz*1.6+vW.y*.4));vec3 light=mix(vec3(.030,.085,.115),vec3(.13,.30,.35),up)+vec3(.80,1.02,1.0)*sun+uAmb*.55*up;
        float F=.03+.5*pow(1.-nv,4.);vec3 e=envMap(reflect(-V,N),mix(4.4,2.2,vC.a));vec3 c=a*light*1.55+min(e,vec3(2.))*F*vC.a*.34*vec3(.6,.9,1.);
        float d=length(vP);c=mix(c,vec3(.0055,.021,.027)+uAmb*.03,1.-exp(-max(d-4.,0.)*uHaze));gl_FragColor=vec4(c,1.);}`,
  }));
  m.frustumCulled = false; m.visible = false; m.userData.u = u; return m;
}

/** The life of the open water. Turtles, a pair of dolphins, a manta and small bright shoals wander in, look around, turn, and wander off again, with quiet
 *  moments in between. Your pointer makes them shy away a little.
 *  Now and then one of the giants comes, never two at once. A shark (one of six kinds): the water darkens, everything that can swim bolts and hides, the shark has
 *  the place to itself, and only when it has gone does life come back. Or a humpback whale, alone or with her calf, and nobody minds her at all.
 *  All of them can be called by name, from the chat. */
const KINDS = {
  //        size, and how much it varies    speed  dash  beat  shy of the pointer  how far back they swim  places they visit before leaving
  turtle: { size: [0.95, 0.35], speed: 0.80, dash: 4.6, beat: 1.9, near: 1.15, depth: [-3.4, -1.2], stops: [2, 3], ease: 1.0 },
  dolphin: { size: [2.4, 0.5], speed: 1.75, dash: 8.0, beat: 4.6, near: 1.5, depth: [-5.2, -3.0], stops: [1, 3], ease: 1.3 },
  manta: { size: [2.2, 0.9], speed: 1.10, dash: 5.4, beat: 1.25, near: 1.7, depth: [-4.6, -2.3], stops: [1, 3], ease: 0.8 },
  fish: { size: [1, 0], speed: 1.05, dash: 7.0, beat: 1, near: 0, depth: [-4.0, -1.0], stops: [2, 4], ease: 1.2 },
};
const mix = (list) => [...list].sort(() => Math.random() - 0.5);
const between = ([a, b]) => a + Math.random() * (b - a), whole = ([a, b]) => a + Math.floor(Math.random() * (b - a + 1));

export class Visitors {
  /** load: fetches a giant's model by name. They arrive one by one, each while the one before is still far off. */
  constructor(A, { small = false, load } = {}) {
    const swimmer = (kind, geometry, scale = 1) => ({ ...KINDS[kind], kind, small: scale, mesh: body(A, geometry, kind) }), rays = manta();
    const shoal = (tint, n) => { const school = new School(A, small ? n >> 1 : n, { spread: [1.0, 0.36, 0.62], size: [0.15, 0.09], tint }); school.mesh.visible = false; return { ...KINDS.fish, kind: 'fish', small: 1, school, mesh: school.mesh }; };
    const giant = (whale, extra) => ({ kind: whale ? 'whale' : 'shark', giant: true, near: 0, small: 1, dash: 1, stops: [2, 2], mesh: giantMaterial(A, whale), ...extra });
    this.shark = giant(false, { ease: 0.7, depth: [-6.2, -4.6] }); this.whale = giant(true, { ease: 0.35, depth: [-12, -10.5], beat: 0.95, speed: 1.45 }); this.calf = giant(true, { ease: 0.9, depth: [-7.5, -5], beat: 1.9, speed: 1.25 }); this.load = load; this.due = null; this.first = true;
    this.life = [swimmer('turtle', A.turtle), swimmer('turtle', A.turtle, 0.7), swimmer('dolphin', A.dolphin), swimmer('manta', rays), shoal(['#ffb14a', '#ff6a3d'], 54), shoal(['#7fd0ff', '#5a6bff'], 64)];
    const pod = swimmer('dolphin', A.dolphin, 0.78); pod.follows = this.life[2]; this.life.push(pod); // a dolphin seldom comes alone
    this.all = [...this.life, this.shark, this.whale, this.calf]; for (const a of this.all) Object.assign(a, { on: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), dir: new THREE.Vector3(1, 0, 0), way: [], ph: Math.random() * 6, hurry: 0, turn: 0, seed: Math.random() * 99, visits: 0, rest: 0 });
    this.crowd = small ? 2 : 4; this.clock = 0; this.gap = 0.6; this.quiet = 1e9; this.busy = 20; this.next = 17 + Math.random() * 8; this.hunt = 0; this.out = null; this.line = []; this.wish = null; this.danger = 0; this.rush = 0; this.frame = -1; this.host = null;
    this.look = new THREE.Vector3(); this.v = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.m4 = new THREE.Matrix4(); this.y = new THREE.Vector3(0, 1, 0); this.z = new THREE.Vector3(); this.x = new THREE.Vector3(); this.lift = new THREE.Vector3();
  }

  /** Who comes next: sharks and whales in turn, and every kind of shark once before any comes twice. Fetches its model ahead of time. */
  plan(who) {
    if (!who) { if (!this.line.length) { const s = mix(Object.keys(SHARKS)); if (!this.seenWhite) { s.splice(s.indexOf('white'), 1); s.unshift('white'); this.seenWhite = true; } this.line = s.flatMap((k) => [k, 'whale']); } who = this.line.shift(); }
    const up = (this.due = { who, ready: false }), whale = who === 'whale' || who === 'calf'; this.load(whale ? 'whale' : who).then((g) => { up.geometry = g; up.ready = true; }).catch(() => { up.ready = false; if (this.due === up) setTimeout(() => { if (this.due === up) this.plan(); }, 8000); });
  }

  /** Ask for one right away; it sets out the next time you're in open water. "shark" is whichever kind is due. */
  call(kind) {
    const big = kind === 'shark' || kind === 'whale' || kind === 'calf' || SHARKS[kind]; if (!big) { const a = this.life.find((b) => b.kind === kind && !b.on && !b.follows); if (a) a.called = true; return; }
    if (kind === 'shark') { const i = this.line.findIndex((k) => SHARKS[k]); kind = SHARKS[this.due?.who] && !this.out ? this.due.who : i < 0 ? mix(Object.keys(SHARKS))[0] : this.line.splice(i, 1)[0]; }
    if (this.out) { this.wish = kind; return; } if (this.due?.who !== kind) this.plan(kind); this.next = Math.min(this.next, this.clock + 0.4);
  }

  /** What the camera sees at depth z: half its width and height, and the middle. */
  half(cam, z) { const d = this.look; cam.getWorldDirection(d); const far = cam.position.z - z, h = Math.tan((cam.fov * Math.PI) / 360) * far, k = far / Math.max(0.2, -d.z); return [h * cam.aspect, h, cam.position.x + d.x * k, cam.position.y + d.y * k]; }

  spawn(a, cam, low, narrow) {
    const side = (a.side = Math.random() < 0.5 ? -1 : 1), z = between(a.depth), [w, , cx, cy] = this.half(cam, z), h = this.half(cam, z)[1]; a.scale = (a.size[0] + Math.random() * a.size[1]) * a.small * (narrow && a.giant ? 0.74 : 1);
    a.pos.set(cx + side * (w + a.scale * 0.75 + 0.3), Math.max(low, cy + (Math.random() - 0.45) * h * 1.1), z); a.vel.set(-side * a.speed, 0, 0); a.dir.set(-side, 0, 0); a.turn = 0; a.hurry = 0; a.age = 0; a.on = true; a.called = false; a.visits++; a.gone = false;
    // where it wants to go, as shares of the view, so the plan still holds when the page is scrolled: a few places to look at, then out
    // a shark either passes, or comes out of the distance straight at you and turns away at the last moment (a hammerhead always does: from the side you'd miss the hammer)
    const straight = a === this.shark && (a.head || Math.random() < 0.45); if (straight) { a.pos.z = -7.5; a.pos.x = cx + side * this.half(cam, -7.5)[0] * 0.98; }
    a.way = straight ? [[side * 0.42, 0.10 + Math.random() * 0.15, -6], [side * 0.06, 0.02, -0.4], [-side * 0.75, -0.05 + Math.random() * 0.2, -1.6]] : a === this.shark ? [[side * 0.15, -0.05 + Math.random() * 0.25, -2.4], [-side * 0.55, 0.2 * (Math.random() - 0.5), -3.6]] : a === this.whale ? [[side * 0.10, 0.10 + Math.random() * 0.2, -7.6], [-side * 0.9, 0.05 + Math.random() * 0.3, -10]] : Array.from({ length: whole(a.stops) }, (_, i) => [(i ? Math.random() * 1.5 - 0.75 : -side * (0.1 + Math.random() * 0.5)), Math.random() * 1.2 - 0.55, between(a.depth)]);
    a.way.push([(a === this.shark || a === this.whale || Math.random() < 0.6 ? -side : side) * 9, Math.random() * 0.8 - 0.4, z]); a.legs = 0;
    if (a.kind === 'dolphin' && !a.follows && Math.random() < 0.6) { const b = this.life.find((c) => c.follows === a); if (!b.on) { b.on = true; b.scale = a.scale * b.small; b.pos.copy(a.pos); b.pos.x += side * 1.7; b.pos.y -= 0.35; b.vel.copy(a.vel); b.dir.copy(a.dir); b.age = 0; b.hurry = 0; b.gone = false; b.way = a.way.map((p) => [...p]); b.visits++; } }
  }

  /** The next giant's cue. */
  enter(cam, low, narrow, ctx) {
    const { who, geometry } = (this.out = this.due); this.due = null; this.met = false;
    if (who in SHARKS) { const k = SHARKS[who]; dress(this.shark.mesh, geometry, k); Object.assign(this.shark, { size: [k.size, 0.3], speed: k.speed, beat: k.beat, label: k.label, head: who === 'hammer' }); this.hunt = 1e-3; ctx.hear?.('shark'); return; }
    // a mother with her calf, a whale alone, or a young one exploring by itself
    const chance = Math.random(), alone = who === 'calf' || (chance > 0.80 && !this.first), pair = !alone && chance < 0.62; this.first = false; ctx.hear?.('whale'); const { whale, calf } = this;
    whale.size = [WHALE.size, 0.8]; whale.label = pair ? 'Humpback whale and calf' : WHALE.label; calf.size = [3.1, 0.4]; calf.label = WHALE.calf; calf.follows = null; calf.near = alone ? 1.3 : 0; calf.stops = [2, 3];
    if (!alone) { dress(whale.mesh, geometry, WHALE); this.spawn(whale, cam, low + 1.6, narrow); } if (alone || pair) { dress(calf.mesh, geometry, WHALE, 1); this.spawn(calf, cam, low + 0.6, narrow); } if (pair) { calf.follows = whale; calf.pos.copy(whale.pos).add(this.v.set(whale.side * 1.2, -1.2, 2.4)); calf.dir.copy(whale.dir); calf.vel.copy(whale.vel); calf.scale = whale.scale * 0.40; }
  }

  /** Who sets out, and when. Busy spells and quiet ones; and every so often, the shark. */
  direct(ctx, cam, low, hunts) {
    const { dt } = ctx, narrow = ctx.aspect < 0.95, out = this.life.filter((a) => a.on && !a.follows).length; this.clock += dt;
    if (this.out) { // one giant at a time
      const shark = this.out.who in SHARKS; if (shark) { this.hunt += dt; if (this.hunt > 1.5 && !this.shark.on && !this.met) { this.met = true; this.spawn(this.shark, cam, low + 0.4, narrow); } }
      const there = shark ? this.shark.on || !this.met : this.whale.on || this.calf.on; if (!there) { this.out = null; this.hunt = 0; this.met = false; this.next = this.clock + (this.wish ? 3 : 24 + Math.random() * 16); this.plan(this.wish); this.wish = null; if (shark) { this.wake = this.clock + 3.2; this.busy = this.wake + 20; } } else if (shark) return;
    } else if (this.clock > this.next && hunts) {
      if (!this.due) this.plan(); if (this.due.ready) this.enter(cam, low, narrow, ctx); if (this.hunt) return;
    }
    const asked = this.life.find((a) => a.called); if (asked) { this.spawn(asked, cam, low, narrow); return; } if (this.clock < (this.wake ?? 0)) return;
    if (this.clock > this.busy) { this.wake = this.clock + 5 + Math.random() * 4; this.busy = this.wake + 15 + Math.random() * 9; return; } // nobody new for a while: the water is just water
    this.gap -= dt; if (this.gap > 0 || out >= this.crowd) return; const free = this.life.filter((a) => !a.on && !a.follows && this.clock > a.rest); if (!free.length) return;
    const least = Math.min(...free.map((a) => a.visits)), pick = free.filter((a) => a.visits <= least + 1); this.spawn(pick[(Math.random() * pick.length) | 0], cam, low, narrow); this.gap = 1.6 + Math.random() * 3;
  }

  /** Run from whichever underwater scene is on screen. low: how deep they may go there. hunts: whether there is room for the shark to be seen. */
  update(ctx, scene, cam, low = -99, hunts = true) {
    if (cam !== ctx.host || this.frame === ctx.frame) return; this.frame = ctx.frame; if (this.host !== cam) { this.host = cam; this.gap = Math.min(this.gap, 0.5); } const { dt } = ctx, t = ctx.time; this.direct(ctx, cam, low, hunts);
    for (const a of this.all) {
      const m = a.mesh; if (!a.on) { m.visible = false; continue; } if (m.parent !== scene) scene.add(m); a.age += dt;
      const [w, h, cx, cy] = this.half(cam, a.pos.z), v = this.v, hiding = this.hunt && !a.giant; let power = 1;
      if (hiding) { // away from where the shark will come through, whichever edge is nearer, and into the distance
        if (!a.gone) { a.gone = true; a.flee = [Math.sign(a.pos.x - cx) || a.side, (Math.random() - 0.35) * 0.7, -0.45]; a.hurry = 1; } power = a.dash / a.speed; v.set(a.flee[0], a.flee[1], a.flee[2]).normalize();
      } else {
        const lead = a.follows, p = a.way[0]; if (lead?.on && a.giant) v.copy(lead.pos).addScaledVector(lead.dir, lead.scale * (0.05 + 0.10 * Math.sin(t * 0.23))).add(this.z.set(0, lead.scale * (-0.17 + 0.09 * Math.sin(t * 0.37)), lead.scale * 0.27)).sub(a.pos); else if (lead?.on) v.copy(lead.pos).addScaledVector(lead.dir, -1.25 * lead.scale * 0.6).sub(a.pos).add(this.z.set(0, -0.45, 0.5)); else { const [W, HH, X, Y] = this.half(cam, p[2]); v.set(X + p[0] * W, Math.max(low, Y + p[1] * HH), p[2]).sub(a.pos); }
        const far = v.length(); if (!lead?.on && a.way.length > 1 && (far < 0.8 + a.scale * 0.3 || a.age - a.legs > (a === this.whale ? 17 : 11))) { a.way.shift(); a.legs = a.age; } power = lead?.on ? Math.min(1.7, 0.55 + far * 0.5) : 1; v.normalize(); v.y *= 0.65;
        // shy of your pointer: a wide berth and a little speed. Only the shark isn't. It comes for a look
        const dx = a.pos.x - (cx + ctx.ndc.x * w), dy = a.pos.y - (cy + ctx.ndc.y * h), d = Math.hypot(dx, dy); if (ctx.pointerSeen && ctx.idle < 2 && !ctx.calm) { if (a.near && d < a.near * (0.7 + a.scale * 0.4)) { a.hurry = Math.min(1, a.hurry + dt * 4); v.x += (dx / (d + 0.01)) * 1.4; v.y += (dy / (d + 0.01)) * 0.9; } else if (a === this.shark && a.way.length > 1) { v.x -= (dx / (d + 0.01)) * 0.25; v.y -= (dy / (d + 0.01)) * 0.35; } }
        a.hurry *= Math.exp(-dt * 0.8); power *= 1 + a.hurry * 1.2; v.x += Math.sin(t * 0.31 + a.seed) * 0.12; v.y += Math.sin(t * 0.43 + a.seed) * 0.16; v.normalize();
      }
      if (a.kind === 'turtle') power *= 1 + 0.45 * Math.max(0, Math.sin(a.ph + 2.2)); // glides between strokes
      a.vel.lerp(v.multiplyScalar(a.speed * power), 1 - Math.exp(-dt * (hiding ? 4.5 : a.ease))); a.pos.addScaledVector(a.vel, dt);
      const want = this.z.copy(a.vel).normalize(), cross = a.dir.x * want.z - a.dir.z * want.x; a.dir.lerp(want, 1 - Math.exp(-dt * (hiding ? 6 : 2.2))).normalize(); a.turn += (THREE.MathUtils.clamp(cross * 6, -1, 1) - a.turn) * Math.min(1, dt * 3); a.ph += dt * a.beat * (0.7 + 0.4 * Math.min(4, power));
      if (a.school) a.school.lead(ctx, cam, a.pos, a.dir, hiding ? 1 : a.hurry);
      else {
        const x = a.dir, z = this.x.crossVectors(x, this.y).normalize(), y = this.lift.crossVectors(z, x); this.m4.makeBasis(x, y, z); m.quaternion.setFromRotationMatrix(this.m4); this.q.setFromAxisAngle(this.z.set(1, 0, 0), a.turn * (a.giant ? 0.32 : 0.55) + (a === this.calf ? 0.30 * Math.sin(t * 0.45) + 0.12 * Math.sin(t * 0.9) : a === this.whale ? 0.10 * Math.sin(t * 0.22) : a.head ? 0.16 * Math.sin(t * 0.7) : a.kind === 'turtle' ? 0.34 * (a.dir.x > 0 ? 1 : -1) * Math.min(1, Math.abs(a.dir.x) * 2) : a.kind === 'manta' ? a.turn * 0.4 + 0.12 * Math.sin(t * 0.4) : 0.05 * Math.sin(t))); m.quaternion.multiply(this.q); m.position.copy(a.pos); m.scale.setScalar(a.scale);
        const u = m.userData.u; u.uPh.value = a.ph; u.uTurn.value = a.turn; u.uTime.value = t; u.uAmb.value.copy(ctx.amb); detail(m.geometry, ctx.lite);
      } m.visible = true;
      const wide = w + (a.school ? 1.6 : a.scale * 0.8) + 0.5; if (a.follows?.on) continue; /* whoever follows leaves with the one it follows */ if (Math.abs(a.pos.x - cx) > wide || Math.abs(a.pos.y - cy) > h * 1.5 + a.scale + 1 || a.age > 70) { a.on = false; m.visible = false; a.rest = this.clock + 3 + Math.random() * 6; }
    }
  }

  /** Every frame, wherever you are: how frightened the water is, and who the giant in it is. Schools, worms and the light itself follow it. */
  settle(ctx) {
    if (this.frame < ctx.frame - 4 && this.out) { this.due = this.out; this.out = null; this.hunt = 0; this.met = false; for (const a of [this.shark, this.whale, this.calf]) a.on = a.mesh.visible = false; this.next = this.clock + 4; } // you left while it was there
    const was = this.danger, to = this.hunt ? 1 : 0; this.danger += (to - this.danger) * (1 - Math.exp(-ctx.dt * (to ? 2.6 : 0.75))); if (this.danger < 0.002) this.danger = 0; this.rush += (Math.max(-1, Math.min(1, ((this.danger - was) / Math.max(ctx.dt, 1e-3)) * 2.2)) - this.rush) * Math.min(1, ctx.dt * 6); const g = [this.shark, this.whale, this.calf].find((a) => a.on && a.age > 1.5); ctx.guest = g?.label ?? null; ctx.danger = this.danger; ctx.rush = this.rush;
  }
}
