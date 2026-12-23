import * as THREE from 'three';
import { common, env } from '../core/glsl.js';

/** One small silver fish, nose along +x, one unit long. Colour: rgb paint, a = how mirror-like the scales are. */
export function fish() {
  const P = [], C = [], I = [], rings = 14, around = 8;
  for (let r = 0; r <= rings; r++) {
    const t = r / rings, x = t - 0.5, e = Math.pow(Math.sin(Math.PI * Math.pow(Math.min(t * 1.02 + 0.02, 1), 0.62)), 0.85), h = 0.105 * e + 0.012, w = 0.045 * e + 0.006;
    for (let j = 0; j < around; j++) {
      const a = (j / around) * Math.PI * 2, y = Math.sin(a) * h, z = Math.cos(a) * w, up = Math.sin(a) * 0.5 + 0.5;
      P.push(x, y, z); const back = [0.035, 0.075, 0.10], side = [0.62, 0.66, 0.68], belly = [0.85, 0.85, 0.82], k = up > 0.62 ? 0 : up > 0.3 ? 1 : 2; C.push(...[back, side, belly][k], k === 1 ? 1 : 0.55);
    }
  }
  for (let r = 0; r < rings; r++) for (let j = 0; j < around; j++) { const a = r * around + j, b = r * around + ((j + 1) % around); I.push(a, b, a + around, b, b + around, a + around); }
  const tail = (x, y) => { P.push(x, y, 0); C.push(0.30, 0.36, 0.40, 0.8); return P.length / 3 - 1; }; // forked tail, then a small dorsal fin
  const t0 = tail(-0.47, 0), t1 = tail(-0.66, 0.15), t2 = tail(-0.6, 0), t3 = tail(-0.66, -0.15); I.push(t0, t1, t2, t0, t2, t3);
  const d0 = tail(0.02, 0.1), d1 = tail(-0.1, 0.19), d2 = tail(-0.16, 0.09); I.push(d0, d1, d2);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I); g.computeVertexNormals(); return g;
}

/** A shoal of small silver fish. They hold together, turn as one, and split round the pointer the way a real school splits round a predator. */
export class School {
  constructor(A, count = 160, { spread = [2.6, 0.8, 1.5], size = [0.2, 0.09], tint = null } = {}) {
    const f = fish(), g = new THREE.InstancedBufferGeometry(); g.index = f.index; for (const k of ['position', 'normal', 'color']) g.setAttribute(k, f.attributes[k]);
    const O = new Float32Array(count * 4), F = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      let v; do v = [Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1]; while (Math.hypot(...v) > 1);
      O.set([v[0] * spread[0], v[1] * spread[1], v[2] * spread[2], Math.random()], i * 4); F.set([Math.random() * 99, size[0] + Math.random() * size[1], 0.8 + Math.random() * 0.4, Math.random()], i * 4);
    }
    g.setAttribute('aO', new THREE.InstancedBufferAttribute(O, 4)); g.setAttribute('aF', new THREE.InstancedBufferAttribute(F, 4)); g.instanceCount = this.n = count;
    this.u = { uTime: { value: 0 }, uC: { value: new THREE.Vector3() }, uDir: { value: new THREE.Vector3(1, 0, 0) }, uM: { value: new THREE.Vector4(0, 0, 0, 0) }, uAmb: { value: new THREE.Color() }, uFog: { value: 0.05 }, uWater: { value: new THREE.Color(0.012, 0.05, 0.06) }, uGain: { value: 1 }, tEnv: { value: A.studio.map }, uEnvTurn: { value: 0 }, tNoise: { value: A.noise }, uDanger: { value: 0 }, uRush: { value: 0 }, uTint: { value: new THREE.Color(...(tint ? new THREE.Color(tint[0]) : [1, 1, 1])) }, uTint2: { value: new THREE.Color(...(tint ? new THREE.Color(tint[1]) : [1, 1, 1])) }, uPaint: { value: tint ? 1 : 0 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.u,
      vertexShader: `attribute vec4 color,aO,aF;uniform float uTime;uniform vec3 uC,uDir;uniform vec4 uM;uniform float uDanger,uRush;varying vec3 vN,vW,vP;varying vec4 vC;varying float vK;
        void main(){float ph=aF.x,t=uTime*aF.z;
          vec3 o=aO.xyz+vec3(sin(t*.37+ph),sin(t*.53+ph*1.3)*.6,cos(t*.29+ph*.7))*.35;vec3 c=uC+o;
          vec3 away=normalize(vec3(o.x>0.?1.:-1.,.25*sin(ph*3.),-.7));float gone=clamp(uDanger*1.25-aO.w*.25,0.,1.);c+=away*gone*gone*30.;vK=aO.w;                                        // a hunter in the water: the shoal bursts apart and is gone
          vec3 d=c-uM.xyz;float r=length(d),push=uM.w*smoothstep(2.4,.2,r);c+=d/max(r,.001)*push*1.6;                        // part round the pointer
          vec3 h=normalize(uDir+vec3(sin(t*.41+ph)*.18,sin(t*.33+ph)*.10,cos(t*.37+ph)*.18)+d/max(r,.001)*push*1.3+away*uRush*4.);
          vec3 z=normalize(cross(h,vec3(0.,1.,0.))),y=cross(z,h);
          vec3 p=position,n=normal;float k=pow(max(.5-p.x,0.),1.5),beat=uTime*9.*aF.z+ph+(push+abs(uRush))*sin(uTime*21.+ph)*1.2;p.z+=sin(beat-p.x*7.)*.10*k;    // swims by bending its tail
          vec3 w=c+(h*p.x+y*p.y+z*p.z)*aF.y;vN=h*n.x+y*n.y+z*n.z;vW=w;vC=color;vec4 v=viewMatrix*vec4(w,1.);vP=v.xyz;gl_Position=projectionMatrix*v;}`,
      fragmentShader: `varying vec3 vN,vW,vP;varying vec4 vC;varying float vK;uniform vec3 uAmb,uWater,uTint,uTint2;uniform float uPaint;uniform float uFog,uGain,uTime;uniform sampler2D tNoise;${common}${env}
        void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);float nv=abs(dot(N,V)),up=N.y*.5+.5;
          vec3 light=mix(vec3(.02,.06,.07),vec3(.20,.38,.40),up)+uAmb*.6;vec3 e=min(envMap(reflect(-V,N),1.8),vec3(3.));
          vec3 paint=mix(vC.rgb,mix(uTint,uTint2,vK)*(.35+.65*vC.g)*1.25,uPaint*.85);vec3 c=paint*light*(1.+uPaint*.7)+e*vC.a*(1.-uPaint*.55)*(.10+.55*pow(1.-nv,2.))*vec3(.75,.92,1.)*(.6+.4*up);                                       // silver flanks flash as they turn
          c+=film(nv*1.3+vW.x*.2)*vC.a*.04*pow(1.-nv,3.);
          gl_FragColor=vec4(mix(c,uWater,1.-exp(-length(vP)*uFog))*uGain,1.);}`,
    }));
    this.mesh.frustumCulled = false; this.ray = new THREE.Raycaster(); this.plane = new THREE.Plane(); this.hit = new THREE.Vector3(); this.prev = new THREE.Vector3(); this.push = 0;
  }

  /** at: where the shoal roams around ({ x, z }, and optionally y). */
  update(ctx, cam, at) {
    const u = this.u, t = ctx.time * 0.6, C = u.uC.value; this.prev.copy(C);
    C.set(at.x + Math.sin(t * 0.13) * 6.5, (at.y ?? 0.6) + Math.sin(t * 0.21) * 1.0, at.z + Math.sin(t * 0.09 + 1) * 3.5);
    if (ctx.dt > 0) { const d = this.prev.sub(C).negate(); if (d.lengthSq() > 1e-8) u.uDir.value.lerp(d.normalize(), Math.min(1, ctx.dt * 2)).normalize(); }
    u.uDanger.value = ctx.danger ?? 0; u.uRush.value = ctx.rush ?? 0; this.feel(ctx, cam);
  }

  /** A small shoal that somebody else steers. hurry: 0..1. */
  lead(ctx, cam, at, dir, hurry) { const u = this.u; u.uC.value.copy(at); u.uDir.value.lerp(dir, Math.min(1, ctx.dt * 4)).normalize(); u.uRush.value = hurry * 0.25; this.feel(ctx, cam); }

  /** They part round the pointer. */
  feel(ctx, cam) {
    const u = this.u, C = u.uC.value; this.plane.setFromNormalAndCoplanarPoint(cam.getWorldDirection(this.hit).negate(), C); this.ray.setFromCamera(ctx.ndc, cam);
    const h = this.ray.ray.intersectPlane(this.plane, this.hit); this.push += ((h && !ctx.overUI && ctx.idle < 2 ? 1 : 0) - this.push) * Math.min(1, ctx.dt * 4);
    if (h) u.uM.value.set(h.x, h.y, h.z, this.push * (ctx.calm ? 0 : 1));
    u.uTime.value = ctx.time; u.uAmb.value.copy(ctx.amb); this.mesh.geometry.instanceCount = Math.floor(this.n * [1, 0.7, 0.55, 0.45][ctx.lite]);
  }
}
