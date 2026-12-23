import * as THREE from 'three';
import { Backdrop } from '../objects/backdrop.js';
import { Abyss, RING } from '../objects/abyss.js';
import { Motes } from '../objects/motes.js';
import { Card, CARD } from '../objects/card.js';
import { clamp, damp, lerp, smooth } from '../core/math.js';

const DIST = 8.6, Y = RING.y; // camera distance from the card in front; its height

/** The work: frosted glass cards riding round a ring of DNA in the trench. Scrolling turns the ring and brings each one round to the middle, where it clears. */
export class Work {
  constructor(A, projects, clips, q) {
    this.cam = new THREE.PerspectiveCamera(31, 1, 0.3, 120);
    this.back = new THREE.Scene(); this.front = new THREE.Scene();
    this.bg = new Backdrop({ a: '#0c3550', b: '#170e3c', rays: 0.25, from: [0.1, 1.15] }); this.bg.pass.uniforms.uGain.value = 0.45; this.motes = new Motes(q.motes, [14, 9, 16]);
    this.abyss = new Abyss(A, { plankton: q.plankton, bells: q.bells, cards: projects.length }); this.motes.material.uniforms.uGain.value = 0.5;
    this.back.add(this.bg.mesh, this.abyss.group, this.motes.mesh);
    this.cards = projects.map((p, i) => { const c = new Card(A, p, clips[i]); this.front.add(c.group); c.tilt = new THREE.Vector2(); return c; });
    this.lamps = this.cards.map((c) => ({ at: new THREE.Vector3(), color: new THREE.Color(c.project.accent).lerp(new THREE.Color(1, 0.9, 0.75), 0.45), power: 0 }));
    this.ray = new THREE.Raycaster(); this.v = new THREE.Vector3(); this.look = new THREE.Vector3(); this.look2 = new THREE.Vector3();
    this.hovered = -1; this.near = 0; this.zoom = 0; this.active = false; this.hx = 0; this.hy = 0;
  }

  layout(ctx) {
    const tall = (this.tall = ctx.aspect < 0.95); this.cam.aspect = ctx.aspect; this.cam.fov = tall ? 40 : 31; this.cam.updateProjectionMatrix();
    const vh = 2 * Math.tan((this.cam.fov * Math.PI) / 360) * DIST, vw = vh * ctx.aspect;
    this.scale = Math.min(1.08, (vw * (tall ? 0.88 : 0.46)) / CARD.w); this.cards.forEach((c) => c.layout((ctx.H / vh) * this.scale * 1.06));
  }

  /** s: position in the list (0 = first card facing you). enter: 0..1 while wiping in. */
  update(ctx, { cards: s, enter, canHover }) {
    const t = ctx.time, c = this.cam, z = this.zoom, N = this.cards.length, last = N - 1, STEP = (Math.PI * 2) / N, main = this.abyss.main;
    this.near = Math.round(clamp(s, 0, last));
    const f = this.cards[this.near], ex = (1 - enter) * 1.1;
    // the ring turns with the scroll, and carries the cards round with it: in from the back on the right, to the middle, away to the back on the left
    const rot = -s * STEP, spin = this.rot === undefined ? 0 : Math.abs(rot - this.rot) / Math.max(ctx.dt, 1e-3); this.rot = rot; main.u.uRot.value = rot;
    // the camera stands in front of the ring, a little above it, looking at the card nearest you
    const free = this.v.set(ctx.soft.x * 0.55 + Math.sin(t * 0.13) * 0.08, Y + 0.95 + ctx.soft.y * 0.3 + ex + Math.sin(t * 0.17) * 0.05, DIST + Math.sin(t * 0.21) * 0.08);
    const fp = f.group.position, close = this.look2.set(fp.x, fp.y, fp.z + 4.2);
    c.position.copy(free).lerp(close, z);
    this.look.set(ctx.soft.x * 0.12, Y + 0.3 + ex * 0.8, 0).lerp(fp, z); c.lookAt(this.look); c.updateMatrixWorld();

    if (canHover && this.hovered >= 0) { const h = this.centre(this.hovered, new THREE.Vector2()); this.hx = h.x * 2 - 1; this.hy = h.y * 2 - 1; }
    const openings = [], fr = s - Math.round(s), settled = 1 - smooth(0.04, 0.3, Math.abs(fr));
    this.cards.forEach((card, i) => {
      const a = (i - s) * STEP, w = Math.atan2(Math.sin(a), Math.cos(a)), d = Math.abs(w) / STEP, back = (1 - Math.cos(a)) / 2, g = card.group, hot = canHover && this.hovered === i;
      card.d = d; card.hover = damp(card.hover, hot ? 1 : 0, 7, ctx.dt);
      // frosted all the way round; when it reaches the middle and stops, the frost melts from the centre out
      const here = d < 0.08; card.clear = damp(card.clear ?? 0, here ? 1 : 0, here ? 2.6 : 7, ctx.dt);
      card.focus = lerp(0.15, 1, card.clear) * smooth(0.85, 0.15, d) + 0.15 * (1 - smooth(0.85, 0.15, d)); card.dim = 1 - back * 0.72;
      if (here && this.read !== i) { this.read = i; main.u.uRead.value.y = t; main.u.uRead.value.w = (((i / N) % 1) + 1) % 1; }   // as it arrives, a pulse of light runs round the molecule from it
      openings.push({ t: i / N, amount: smooth(0.9, 0.12, d) });
      const tx = hot ? (ctx.ndc.x - this.hx) * 0.9 : 0, ty = hot ? (ctx.ndc.y - this.hy) * 0.9 : 0; card.tilt.x = damp(card.tilt.x, tx, 6, ctx.dt); card.tilt.y = damp(card.tilt.y, ty, 6, ctx.dt);
      main.around(a, RING.cards, g.position); g.position.y += RING.drop + Math.sin(t * 0.5 + i * 2) * 0.05 + card.tilt.y * 0.08 * card.hover; g.position.z -= card.tilt.x * 0.12 * card.hover;
      const face = Math.atan2(c.position.x - g.position.x, c.position.z - g.position.z);   // it turns with the ring at the sides, and squares up to you in the middle
      g.rotation.set(Math.sin(t * 0.4 + i) * 0.015 - card.tilt.y * 0.2 - back * 0.12, face + Math.sin(w) * 0.62 + Math.sin(t * 0.42 + i * 1.7) * 0.025 + card.tilt.x * 0.26, Math.sin(t * 0.33 + i) * 0.01 - Math.sin(w) * 0.05);
      card.smear = clamp(Math.sin(w) * 1.6, -1, 1) * smooth(0.04, 0.5, d) * 0.5;
      g.scale.setScalar(this.scale * (1 + card.hover * 0.025));
      card.parts.forEach((m, k) => { m.renderOrder = Math.round((4 - back * 3) * 10) * 10 + k; });
      card.clip.want(this.active && d < (ctx.touch || ctx.lite > 1 ? 0.75 : 1.7)); // a phone or a light laptop plays one film at a time
      const L = this.lamps[i]; L.at.copy(g.position).z -= 0.6; L.power = (0.45 + 1.0 * (1 - back) + 0.8 * card.hover) * (0.94 + 0.06 * Math.sin(t * 2.3 + i));
    });
    main.openAround(openings);
    const R = main.u.uRead.value; R.x = (((-rot / (Math.PI * 2)) % 1) + 1) % 1; R.z = settled;   // the molecule is read where it passes the card in front
    if (Math.abs(fr) > 0.3) this.read = -1;
    const near = this.lamps.map((l, i) => [this.cards[i].d, l]).sort((a, b) => a[0] - b[0]).slice(0, 5).map((x) => x[1]);
    this.abyss.update(ctx, c, near, spin * RING.radius); this.t = ctx.time; this.bg.update(ctx);
    this.motes.mesh.position.set(c.position.x, 0, c.position.z - 8); this.motes.update(ctx, 0, DIST, 0);
    if (enter > 0.5 && z < 0.1) ctx.visitors?.update(ctx, this.back, c); ctx.octopuses?.update(ctx, this.back, c, 'work', DIST * 0.97, enter * (1 - z)); this.hovered = canHover ? this.pick(ctx.ndc) : -1;
  }

  /** A press in open water sends a ring of light through the plankton. */
  poke(ndc) { this.ray.setFromCamera(ndc, this.cam); this.abyss.poke(this.ray.ray.at(7, this.v), this.t ?? 0); }

  /** Index of the card under a pointer position, or -1. */
  pick(ndc) {
    this.front.updateMatrixWorld(); this.ray.setFromCamera(ndc, this.cam);
    const hit = this.ray.intersectObjects(this.cards.filter((x) => x.group.visible && (x.d ?? 0) < 1.4).map((x) => x.face), false)[0];
    return hit ? this.cards.indexOf(hit.object.userData.card) : -1;
  }

  /** Where a card's centre sits on screen, in 0..1. */
  centre(i, out) { this.v.copy(this.cards[i].group.position).project(this.cam); return out.set(this.v.x * 0.5 + 0.5, this.v.y * 0.5 + 0.5); }

  render(ctx, stage, target) {
    this.cards.forEach((c) => c.update(ctx, stage));
    stage.layers(ctx.gl, this.cam, target, { back: this.back, front: this.front, focus: DIST, aperture: 0.018, max: 0.009, text: true });
  }
}
