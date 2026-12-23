import * as THREE from 'three';
import { GlassMark } from '../objects/glassMark.js';
import { Streaks } from '../objects/streaks.js';
import { Motes } from '../objects/motes.js';
import { Backdrop } from '../objects/backdrop.js';
import { Swarm } from '../objects/swarm.js';
import { turn, smooth, lerp } from '../core/math.js';

/** The end, at the bottom of everything. No sunlight reaches here: the only light is alive. Specks of bioluminescence drift in the
 *  black, and as you arrive half of them spiral in and draw the S mark in light; the glass mark appears inside its own outline, and
 *  stays, shining over your contact details. Your pointer is a lure the wild ones follow; a press sends a bloom of light through them. */
export class Ending {
  constructor(A, q) {
    this.cam = new THREE.PerspectiveCamera(30, 1, 0.5, 40); this.back = new THREE.Scene(); this.glass = new THREE.Scene(); this.front = new THREE.Scene();
    this.bg = new Backdrop({ a: '#08222c', b: '#0d0b26', rays: 0.12, from: [0, 1.1] }); this.bg.pass.uniforms.uGain.value = 0.55;
    this.mark = new GlassMark(A); this.streaks = new Streaks(q.streaks); this.motes = new Motes(Math.round(q.motes * 0.6)); this.motes.material.uniforms.uGain.value = 0.4;
    this.swarm = new Swarm(A, this.mark, Math.round(q.face * 0.6));
    this.back.add(this.bg.mesh, this.motes.mesh, this.swarm.mesh, this.streaks.mesh); this.glass.add(this.mark.group);
    this.target = new THREE.Vector3(); this.keep = { x: 0, y: 0, r: 1 }; this.ray = new THREE.Raycaster(); this.plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0); this.hit = new THREE.Vector3(); this.lure = new THREE.Vector3(0, 0, -99);
  }

  /** A press: a bloom of light runs out through the swarm from where you point. */
  poke(ndc, time) { this.ray.setFromCamera(ndc, this.cam); if (this.ray.ray.intersectPlane(this.plane, this.hit)) this.swarm.bloom(this.hit, time); }

  /** p: 0 arriving, 1 the very end of the page. */
  update(ctx, { p }) {
    const { cam } = this, t = ctx.time, tall = ctx.aspect < 0.95, rise = smooth(0.42, 0.86, p), short = !tall && ctx.css < 520; cam.aspect = ctx.aspect; cam.fov = tall ? 38 : 30; cam.position.set(ctx.soft.x * 0.34, ctx.soft.y * 0.2, lerp(8.6, 9, rise)); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const vh = 2 * Math.tan((cam.fov * Math.PI) / 360) * 9, vw = vh * ctx.aspect, s = lerp(tall ? 0.72 : 0.84, tall ? 0.62 : short ? 0.44 : 0.72, rise), y = lerp(0, vh * (tall ? 0.23 : short ? 0.315 : 0.2), rise), m = this.mark, u = m.material.uniforms;
    // the light draws the mark first; the glass appears inside it once the outline is whole
    const form = smooth(0.06, 0.46, p), glass = smooth(0.4, 0.52, p), burst = Math.exp(-(((p - 0.5) / 0.07) ** 2)), breathe = 0.86 + 0.14 * Math.sin(t * 1.1) * Math.sin(t * 0.37 + 1), glint = 0.5 + 0.5 * Math.sin(t * 0.7);
    const spin = (turn(smooth(0.3, 0.55, p)) - 1) * Math.PI * 0.5 + Math.sin(t * 0.3) * 0.12 + ctx.soft.x * 0.2;
    m.group.position.set(0, y, 0); m.group.scale.setScalar(s); m.group.rotation.set(ctx.soft.y * -0.14, spin * glass, Math.sin(t * 0.5) * 0.03); m.ringA.rotation.x = 0; m.ringB.rotation.x = 0;
    m.mark.visible = m.ringA.visible = m.ringB.visible = glass > 0.01; u.uHue.value = t * 0.045 + p * 1.6; u.uArc.value = 1.25; u.uFilm.value = lerp(0.6, 0.3, rise); u.uShine.value = (glass * 0.22 + burst * 0.7 + rise * 0.08 * glint) * breathe;
    m.mark.scale.setScalar(0.66 * lerp(0.92, 1, glass));

    // the lure: wherever you point, on the plane of the mark
    const hand = ctx.pointerSeen && !ctx.overUI && ctx.idle < 3 ? 1 : 0; this.ray.setFromCamera(ctx.ndc, cam); if (this.ray.ray.intersectPlane(this.plane, this.hit)) this.lure.copy(this.hit);
    if (!hand) this.lure.set(Math.sin(t * 0.21) * vw * 0.3, Math.sin(t * 0.33) * vh * 0.2 - vh * 0.1, 0);
    this.swarm.update(ctx, { form, lure: this.lure, hand: hand ? 1 : 0.35, focus: cam.position.length() });
    this.swarm.u.uGain.value = 1 + burst * 0.8;

    const auto = smooth(2.2, 3.6, ctx.idle); this.target.set(lerp(ctx.ndc.x * vw * 0.5, Math.sin(t * 0.5) * Math.min(2.8, vw * 0.4), auto), lerp(ctx.ndc.y * vh * 0.5, Math.sin(t * 0.83) * 1.2 + y * 0.5, auto), 0.2); this.keep.y = y; this.keep.r = s * 1.1;
    this.streaks.update(ctx, this.target, smooth(0.95, 0.6, p) * 0.35, this.keep); this.streaks.material.uniforms.uOp.value = 0.5; this.motes.update(ctx, p); this.bg.update(ctx); ctx.visitors?.update(ctx, this.back, cam); ctx.octopuses?.update(ctx, this.back, cam, 'end', 8.2, smooth(0.02, 0.2, p));
  }
  render(ctx, stage, target) { this.mark.update(ctx, stage, 0.1); stage.layers(ctx.gl, this.cam, target, { back: this.back, glass: this.glass, front: this.front }); }
}
