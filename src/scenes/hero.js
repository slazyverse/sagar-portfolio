import * as THREE from 'three';
import { GlassMark } from '../objects/glassMark.js';
import { Bubbles } from '../objects/bubbles.js';
import { Streaks } from '../objects/streaks.js';
import { Motes } from '../objects/motes.js';
import { Backdrop } from '../objects/backdrop.js';
import { Reef } from '../objects/reef.js';
import { flare } from '../objects/flare.js';
import { reelPlane } from '../objects/reel.js';
import { turn, smooth, lerp } from '../core/math.js';

/** Opening scene. A few loose spheres, then more and more, until a whole garden has gathered round the logo; then the light comes on behind it.
 *  Nothing ever draws over the logo. */
export class Hero {
  constructor(A, q) {
    this.cam = new THREE.PerspectiveCamera(30, 1, 0.5, 40);
    this.back = new THREE.Scene(); this.glass = new THREE.Scene(); this.front = new THREE.Scene();
    this.bg = new Backdrop({ a: '#1b5a60', b: '#1d2f66' }); this.mark = new GlassMark(A); this.fil = new Bubbles(80, { streams: 3, box: [2.2, 8, 0.7], size: [0.01, 0.042], speed: [0.5, 1.0] }); this.reef = new Reef(A, q.reef); this.flare = flare(A);
    this.streaks = new Streaks(q.streaks); this.motes = new Motes(q.motes); this.reel = reelPlane(A);
    this.back.add(this.bg.mesh, this.reel, this.reef.group, this.motes.mesh, this.flare, this.streaks.mesh);
    this.glass.add(this.mark.group); this.back.add(this.fil.mesh); // air rising past the logo
    this.target = new THREE.Vector3(); this.keep = { x: 0, y: 0, r: 1 }; this.idle = 0;
  }

  /** p: 0 at the top of the page, 1 when the next scene starts to wipe in, a little more after that. */
  update(ctx, { p }) {
    const { cam } = this, t = ctx.time, tall = ctx.aspect < 0.8, i = ctx.intro;
    const grow = smooth(0.04, 0.72, p), dive = smooth(0.1, 0.85, p), leave = smooth(0.95, 1.3, p);
    cam.aspect = ctx.aspect; cam.fov = tall ? 38 : 30;
    cam.position.set(ctx.soft.x * 0.34, ctx.soft.y * 0.2 - leave * 1.1, lerp(9, 8.1, dive)); cam.lookAt(0, cam.position.y * 0.92, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const vh = 2 * Math.tan((cam.fov * Math.PI) / 360) * 9, vw = vh * ctx.aspect;

    // the light: flickers awake, flares as the garden closes, then settles and keeps changing with the film
    const wake = smooth(0.46, 0.66, p), burst = Math.exp(-(((p - 0.66) / 0.075) ** 2)), breathe = 0.86 + 0.14 * Math.sin(t * 1.1) * Math.sin(t * 0.37 + 1);
    const spin = turn(Math.min(1, p / 0.66)) * Math.PI * 2 + (1 - i) * -0.9 + Math.sin(t * 0.3) * 0.14 + ctx.soft.x * 0.2, m = this.mark, s = lerp(0.94, tall ? 0.72 : 0.84, i), u = m.material.uniforms;
    m.group.scale.setScalar(s); m.group.rotation.set(ctx.soft.y * -0.14, spin, Math.sin(t * 0.23) * 0.025);
    const open = Math.sin(Math.min(1, p) * Math.PI) * 0.3; m.ringA.rotation.set(open, open * 0.5, 0); m.ringB.rotation.set(-open, open * 0.5, 0); m.mark.rotation.y = Math.sin(p * Math.PI) * -0.4;
    u.uLight.value = smooth(0, 0.9, i); u.uHue.value = t * 0.045 + p * 1.6; u.uArc.value = lerp(0.75, 1.3, dive) * smooth(0.2, 1, i); u.uFilm.value = lerp(0.2, 0.6, dive); u.uShine.value = (wake * 0.30 + burst * 0.62) * breathe;

    const f = this.fil; f.mesh.position.set(0, 0, -0.7); f.update(ctx, 9.6); f.material.uniforms.uGain.value = 0.6 + wake * 0.6;
    f.material.uniforms.uGain.value *= smooth(0.3, 1, i); f.mesh.visible = i > 0.04;

    this.reel.update(ctx, (wake * 0.95 + burst * 0.5) * breathe, vw, vh, lerp(-vh * 0.3, 0, smooth(0.4, 0.66, p))); this.flare.update(ctx, (wake * 0.40 + burst * 0.85) * breathe);
    this.reef.group.position.y = lerp(-2.5, 0.12, dive) ; this.reef.update(ctx, { grow, loose: lerp(0.045, 0.5, smooth(0, 0.5, p)) * smooth(0.3, 1, i), light: (wake + burst * 0.8) * breathe, narrow: tall ? 1.7 : 0 });

    // Streaks follow the pointer; left alone, they wander by themselves.
    this.idle = ctx.pointerMoved ? 0 : this.idle + ctx.dt;
    const auto = smooth(2.2, 3.6, this.idle);
    this.target.set(
      lerp(ctx.ndc.x * vw * 0.5 + cam.position.x, Math.sin(t * 0.5) * Math.min(2.6, vw * 0.4), auto),
      lerp(ctx.ndc.y * vh * 0.5 + cam.position.y, Math.sin(t * 0.83) * 1.25 - 0.1, auto), 0.2);
    this.keep.r = s * 1.1; this.streaks.update(ctx, this.target, smooth(0.3, 0.6, p) * 0.9, this.keep); this.streaks.material.uniforms.uOp.value = smooth(0.5, 1, i);
    this.motes.update(ctx, p * 1.6); this.motes.material.uniforms.uGain.value = smooth(0.1, 1, i); this.bg.update(ctx);
    this.bg.pass.uniforms.uGain.value = smooth(0, 0.8, i); if (i > 0.9) ctx.visitors?.update(ctx, this.back, cam); ctx.octopuses?.update(ctx, this.back, cam, 'hero', 6.6, smooth(0.35, 0.9, i) * smooth(1.35, 1.1, p));
  }

  render(ctx, stage, target) {
    this.mark.update(ctx, stage, ctx.soft.x * 0.03);
    stage.layers(ctx.gl, this.cam, target, { back: this.back, glass: this.glass, front: this.front });
  }
}
