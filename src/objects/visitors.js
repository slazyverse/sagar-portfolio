import * as THREE from 'three';
import { common, env } from '../core/glsl.js';
import { detail } from '../core/lod.js';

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
  const u = { uPh: { value: 0 }, uTurn: { value: 0 }, uTime: { value: 0 }, uAmb: { value: new THREE.Color() }, tNoise: { value: A.noise }, tEnv: { value: A.studio.map }, uEnvTurn: { value: 0 } };
  const m = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: `attribute vec4 color;uniform float uPh,uTurn;varying vec3 vN,vW,vP,vO;varying vec4 vC;${SWIM[kind]}
      void main(){vec3 n=normal,p=swim(position,n);vO=position;vC=color;vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*n);vec4 v=viewMatrix*w;vP=v.xyz;gl_Position=projectionMatrix*v;}`,
    fragmentShader: `varying vec3 vN,vW,vP,vO;varying vec4 vC;uniform sampler2D tNoise;uniform float uTime;uniform vec3 uAmb;${common}${env}
      float web(vec2 p){vec2 w=texture2D(tNoise,p*.09+uTime*.013).xy-.5;float a=texture2D(tNoise,p*.12+w*.3+uTime*.016).x,b=texture2D(tNoise,p*.15-w*.26-uTime*.013).y;return pow(max(1.-abs(a-b)*3.4,0.),6.);}
      void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);float nv=max(dot(N,V),0.);float up=N.y*.5+.5;vec3 grain=texture2D(tNoise,vO.xz*2.6+vO.y).xyz;vec3 a=vC.rgb*(.80+.42*grain.x);
        float sun=max(N.y*.82+N.x*.1+.16,0.)*(.45+1.9*web(vW.xz*1.6+vW.y*.4));vec3 light=mix(vec3(.030,.085,.115),vec3(.13,.30,.35),up)+vec3(.80,1.02,1.0)*sun+uAmb*.55*up;
        float F=.03+.5*pow(1.-nv,4.);vec3 e=envMap(reflect(-V,N),mix(4.4,2.2,vC.a));vec3 c=a*light*1.55+min(e,vec3(2.))*F*vC.a*.34*vec3(.6,.9,1.);
        float d=length(vP);c=mix(c,vec3(.0055,.021,.027)+uAmb*.03,1.-exp(-max(d-4.,0.)*.105));gl_FragColor=vec4(c,1.);}`,
  }));
  m.frustumCulled = false; m.visible = false; m.userData.u = u; return m;
}

/** Guests of the open water: a turtle, a manta and a dolphin, taking turns. Someone new sets out every few seconds until each has been by a few times; after that
 *  they come less often. Come close with the pointer and they bolt. They can also be called by name, from the chat. */
const OFTEN = 4; // times each comes by before they slow down
export class Visitors {
  constructor(A) {
    this.turtle = { kind: 'turtle', mesh: body(A, A.turtle, 'turtle'), size: [0.95, 0.35], speed: 0.85, dash: 3.6, beat: 1.9, near: 1.15, depth: [-3.2, -1.2] };
    this.dolphin = { kind: 'dolphin', mesh: body(A, A.dolphin, 'dolphin'), size: [2.5, 0.5], speed: 1.45, dash: 6.5, beat: 4.6, near: 1.7, depth: [-5.2, -3.2] };
    this.manta = { kind: 'manta', mesh: body(A, manta(), 'manta'), size: [2.2, 0.9], speed: 1.15, dash: 3.4, beat: 1.25, near: 1.9, depth: [-4.4, -2.3] };
    this.all = [this.turtle, this.manta, this.dolphin]; for (const a of this.all) Object.assign(a, { on: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), dir: new THREE.Vector3(1, 0, 0), ph: 0, scared: 0, turn: 0, seed: 0, visits: 0 }); this.gap = 1.5; this.bag = []; this.look = new THREE.Vector3();
    this.v = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.m4 = new THREE.Matrix4(); this.y = new THREE.Vector3(0, 1, 0); this.z = new THREE.Vector3();
  }
  /** Ask for one right away ("turtle", "manta" or "dolphin"); it arrives the next time you're in open water. */
  call(kind) { const a = this[kind]; if (a && !a.on) a.called = 0.4; }
  /** What the camera sees at depth z: half its width and height, and the middle. */
  half(cam, z) { const d = this.look; cam.getWorldDirection(d); const far = cam.position.z - z, h = Math.tan((cam.fov * Math.PI) / 360) * far, k = far / Math.max(0.2, -d.z); return [h * cam.aspect, h, cam.position.x + d.x * k, cam.position.y + d.y * k]; }
  /** Who sets out next. A shuffled round, so everybody gets a turn before anybody comes twice. */
  next(dt) {
    this.gap -= dt; const out = this.all.filter((b) => b.on).length; if (this.gap > 0 || out > (this.all.every((b) => b.visits >= OFTEN) ? 0 : 2)) return null; if (!this.bag.length) this.bag = [...this.all].sort(() => Math.random() - 0.5);
    const i = this.bag.findIndex((b) => !b.on); if (i < 0) { this.gap = 1; return null; } const a = this.bag.splice(i, 1)[0], calm = this.all.every((b) => b.visits >= OFTEN); this.gap = calm ? 25 + Math.random() * 25 : 1.5 + Math.random() * 2.5; return a;
  }
  spawn(a, cam, low) {
    const side = Math.random() < 0.5 ? -1 : 1, z = a.depth[0] + Math.random() * (a.depth[1] - a.depth[0]), [w, h, cx, cy] = this.half(cam, z); a.visits++; a.called = 0; a.scale = a.size[0] + Math.random() * a.size[1]; a.side = side; a.seed = Math.random() * 99; a.scared = 0; a.on = true; a.turn = 0;
    a.pos.set(cx + side * (w + a.scale * 1.1), Math.max(low, cy + (Math.random() - 0.4) * h * 1.05), z); a.vel.set(-side * a.speed, (Math.random() - 0.5) * 0.1, 0); a.dir.copy(a.vel).normalize(); a.home = a.pos.y;
  }
  /** Run from whichever underwater scene is on screen. low: how deep they may go there. */
  update(ctx, scene, cam, low = -99) {
    const due = this.next(ctx.dt);
    for (const a of this.all) {
      const m = a.mesh; if (!a.on) { if (a.called) a.called -= ctx.dt; if (a !== due && !(a.called < 0)) continue; this.spawn(a, cam, low); } if (m.parent !== scene) scene.add(m);
      const [w, h, cx, cy] = this.half(cam, a.pos.z), t = ctx.time, px = cx + ctx.ndc.x * w, py = cy + ctx.ndc.y * h, dx = a.pos.x - px, dy = a.pos.y - py, d = Math.hypot(dx, dy);
      if (!a.scared && d < a.near * (0.7 + a.scale * 0.4) && ctx.idle < 1.5) { a.scared = 1e-3; const out = Math.abs(dx) > 0.15 ? Math.sign(dx) : -a.side; a.flee = new THREE.Vector3(out, THREE.MathUtils.clamp(dy / (d + 0.01), -0.75, 0.75) * 0.8, a.kind === 'turtle' ? -0.25 : -0.45).normalize(); }
      const v = this.v; let power = 1; if (a.scared) { a.scared += ctx.dt; power = 1 + (a.dash / a.speed - 1) * Math.min(1, a.scared * 2.6); v.copy(a.flee).multiplyScalar(a.speed * power); } else v.set(-a.side * a.speed, Math.sin(t * 0.35 + a.seed) * a.speed * 0.34 + (a.home - a.pos.y) * 0.12, Math.sin(t * 0.21 + a.seed) * a.speed * 0.2);
      if (a.kind === 'turtle') v.multiplyScalar(1 + 0.45 * Math.max(0, Math.sin(a.ph + 2.2))); // glides between strokes
      a.vel.lerp(v, 1 - Math.exp(-ctx.dt * (a.scared ? 4.5 : 1.4))); a.pos.addScaledVector(a.vel, ctx.dt);
      const want = this.z.copy(a.vel).normalize(), cross = a.dir.x * want.z - a.dir.z * want.x; a.dir.lerp(want, 1 - Math.exp(-ctx.dt * (a.scared ? 6 : 2))).normalize(); a.turn += (THREE.MathUtils.clamp(cross * 6, -1, 1) - a.turn) * Math.min(1, ctx.dt * 4); a.ph += ctx.dt * a.beat * (0.75 + 0.55 * (power - 1) * 0.6 + 0.25);
      const x = a.dir, z = new THREE.Vector3().crossVectors(x, this.y).normalize(), y = new THREE.Vector3().crossVectors(z, x); this.m4.makeBasis(x, y, z); m.quaternion.setFromRotationMatrix(this.m4); this.q.setFromAxisAngle(this.z.set(1, 0, 0), a.turn * 0.55 + (a.kind === 'turtle' ? 0.34 * a.side * -1 : a.kind === 'manta' ? a.turn * 0.4 + 0.12 * Math.sin(t * 0.4) : 0.1 * Math.sin(t))); m.quaternion.multiply(this.q); m.position.copy(a.pos); m.scale.setScalar(a.scale);
      const u = m.userData.u; u.uPh.value = a.ph; u.uTurn.value = a.turn; u.uTime.value = t; u.uAmb.value.copy(ctx.amb); m.visible = true; detail(m.geometry, ctx.lite);
      if (Math.abs(a.pos.x - cx) > w + a.scale * 1.5 || Math.abs(a.pos.y - cy) > h * 1.6 + a.scale * 2) { a.on = false; m.visible = false; }
    }
  }
}
