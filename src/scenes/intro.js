import * as THREE from 'three';
import { GlassMark } from '../objects/glassMark.js';
import { Backdrop } from '../objects/backdrop.js';
import { Motes } from '../objects/motes.js';
import { Label } from '../objects/label.js';
import { Portrait } from '../objects/portrait.js';
import { smooth, lerp, clamp } from '../core/math.js';

/** Who you are: your face drawn in drifting particles behind your name in big type, and the mark bent through real glass. */
export class Intro {
  constructor(A, copy, q) {
    this.copy = copy; this.face = new Portrait(A, A.face, q.face); this.fc = new THREE.Vector3(); this.turn = new THREE.Vector2(); this.formedAt = -1;
    this.cam = new THREE.PerspectiveCamera(30, 1, 0.5, 40);
    this.back = new THREE.Scene(); this.glass = new THREE.Scene();
    // black and white here: a dark stage with one soft light from above
    this.bg = new Backdrop({ a: '#16191c', b: '#070708', rays: 0.35, from: [0.15, 1.1] }); this.mark = new GlassMark(A); this.motes = new Motes(260);
    this.head = new Label({ gain: 1, weight: 400, leading: 1.08 }); this.body = new Label({ gain: 0.72, weight: 400, leading: 1.62, pad: 1 });
    this.back.add(this.bg.mesh, this.motes.mesh, this.face.group, this.head.mesh, this.body.mesh); this.glass.add(this.mark.group);
    this.mark.material.uniforms.uBend.value = 0.26; this.mark.material.uniforms.uFilm.value = 0.22;
  }

  layout(ctx) {
    const tall = ctx.aspect < 0.95, short = !tall && ctx.css < 520;
    this.cam.fov = tall ? 38 : 30; this.cam.aspect = ctx.aspect; this.cam.updateProjectionMatrix();
    const vh = 2 * Math.tan((this.cam.fov * Math.PI) / 360) * 9.9, vw = vh * ctx.aspect, px = ctx.H / vh;
    const longest = Math.max(...this.copy.headline.map((l) => l.length)) * 0.6, bodyLong = Math.max(...this.copy.body.map((l) => l.length)) * 0.6;
    const snug = tall ? clamp(ctx.css / 800, 0.78, 1) : 1, under = vh / 2 - 82 / (ctx.css / vh); // under: just below the menu
    this.head.set(this.copy.headline, tall ? Math.min((vw * 0.84) / longest, vh * 0.086) * snug : Math.min(0.82, (vw * 0.42) / longest), px);
    this.body.set(this.copy.body, tall ? Math.min(0.165, (vw * 0.84) / bodyLong) : Math.max(0.08, Math.min(short ? 0.165 : 0.098, (vw * 0.27) / bodyLong)), px);
    if (tall) Object.assign(this, { hx: this.head.left(-vw * 0.42), hy: Math.min(vh * 0.285, under - this.head.h / 2 + this.head.pad), bx: this.body.left(-vw * 0.42), by: -vh * 0.30, mx: 0.15, my: -vh * 0.012, ms: Math.min(1.1, vw * 0.29) });
    else { const hy = vh * (short ? 0.2 : 0.14); Object.assign(this, { hx: this.head.left(-vw * 0.4), hy, bx: this.body.left(-vw * 0.4), by: hy - this.head.h / 2 + this.head.pad - vh * (short ? 0.035 : 0.06) - this.body.h / 2 + this.body.pad, mx: vw * 0.36, my: vh * 0.25, ms: Math.min(0.7, vw * 0.07) }); } // name and words on the left, your face in the middle, the mark up in the corner
    // the face stands a little further back, between the name and the words; on a phone, large behind the name
    const fz = -1.6, fh = 2 * Math.tan((this.cam.fov * Math.PI) / 360) * (9 - fz), fw = fh * ctx.aspect, H = tall ? Math.min(fh * 0.372, fw * 0.9 * 656 / 440) * (0.35 + 0.65 * snug) : fh * 0.96; this.short = short;
    this.face.u.uSize.value.set(H * 440 / 656, H); this.face.u.uFocus.value = 9 - fz; this.fc.set(tall ? 0 : fw * 0.13, tall ? -fh * 0.03 : -fh * (short ? 0.07 : 0.02), fz); this.fdim = 1; this.tall = tall;
  }

  /** p: 0 as the section arrives, 1 as it leaves. */
  update(ctx, { p }) {
    const t = ctx.time, c = this.cam, y = p - 0.5;
    c.position.set(ctx.soft.x * 0.3, ctx.soft.y * 0.2, 9); c.lookAt(0, 0, 0);
    const show = smooth(0.06, 0.34, p), drift = Math.sign(y) * Math.max(0, Math.abs(y) - 0.12) * 2.6;
    this.head.mesh.position.set(this.hx, this.hy + drift * 0.9, -0.9); this.body.mesh.position.set(this.bx, this.by + drift * 1.15, -0.9);
    this.head.update(ctx, show); this.body.update(ctx, show);
    const g = this.mark; g.group.position.set(this.mx, this.my + drift * 0.55, 0); g.group.scale.setScalar(this.tall ? 0.0001 : this.ms); g.group.visible = !this.tall && !this.short;
    g.group.rotation.set(ctx.soft.y * -0.2 + 0.04, lerp(-1.5, 1.1, smooth(0, 1, p)) + Math.sin(t * 0.4) * 0.1 + ctx.soft.x * 0.3, 0);
    const o = (1 - smooth(0.02, 0.36, p)) * 0.4; g.ringA.rotation.set(o, 0, 0); g.ringB.rotation.set(-o, 0, 0); g.mark.rotation.y = Math.sin(t * 0.5) * 0.12;
    this.motes.update(ctx, p * 2); this.bg.update(ctx); { const am = this.bg.pass.uniforms.uAmb.value, l = am.r * 0.3 + am.g * 0.59 + am.b * 0.11; am.setRGB(l, l, l); }
    // the face: it comes together as you arrive and rises away as you leave; it turns toward your hand, and smiles when you come close
    const F = this.face, form = smooth(0.0, 0.4, p), leave = smooth(0.62, 0.98, p); F.group.position.set(this.fc.x, this.fc.y + drift * 0.4, this.fc.z); F.u.uGain.value = this.fdim;
    if (form > 0.97 && this.formedAt < 0) this.formedAt = t; if (form < 0.5) this.formedAt = -1;
    const v = this.v ?? (this.v = new THREE.Vector3()); v.copy(this.fc).project(c); const dx = (ctx.ndc.x - v.x) * ctx.aspect, dy = ctx.ndc.y - v.y - 0.1, sz = F.u.uSize.value.y / (2 * Math.tan((c.fov * Math.PI) / 360) * (9 - this.fc.z));
    const close = ctx.pointerSeen && !ctx.overUI && Math.hypot(dx / 0.75, dy) < sz * 0.95, idle = !ctx.pointerSeen && this.formedAt >= 0 && t - this.formedAt > 1.4, poked = F.kept !== undefined && t - F.kept < 2.6;
    this.turn.set(clamp(ctx.ndc.x - v.x, -1, 1) * 0.17 * (ctx.pointerSeen ? 1 : 0) + Math.sin(t * 0.23) * 0.04, -clamp(ctx.ndc.y - v.y, -1, 1) * 0.09 * (ctx.pointerSeen ? 1 : 0));
    F.update(ctx, { form, leave, smile: form > 0.9 && (close || idle || poked), turn: this.turn, hand: ctx.overUI || ctx.idle > 2.5 || ctx.calm ? 0 : 1 });
  }

  /** A press blows the particles apart; they find their way back. */
  poke(ndc, time) { this.face.poke(ndc, time); }

  render(ctx, stage, target) {
    this.mark.update(ctx, stage);
    stage.layers(ctx.gl, this.cam, target, { back: this.back, glass: this.glass, text: true });
  }
}
