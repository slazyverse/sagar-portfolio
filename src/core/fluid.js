import * as THREE from 'three';
import { Pass, PingPong, rt } from './pass.js';

/** Small stable-fluids solver driven by the pointer. Velocity is in screen-heights per second. */
export class Fluid {
  constructor(size = 144) {
    this.size = size;
    this.vel = new PingPong(size, size);
    this.prs = new PingPong(size, size);
    this.div = rt(size, size);
    const U = (o) => Object.fromEntries(Object.entries({ tV: null, uPx: new THREE.Vector2(), uAsp: 1, ...o }).map(([k, value]) => [k, { value }]));
    const head = 'varying vec2 vUv;uniform sampler2D tV;uniform vec2 uPx;uniform float uAsp;';
    this.splat = new Pass(`${head}uniform vec2 uA,uB,uF;uniform float uR;
      void main(){vec2 k=vec2(uAsp,1.);vec2 p=vUv*k,a=uA*k,b=uB*k;vec2 ab=b-a;float h=clamp(dot(p-a,ab)/max(dot(ab,ab),1e-7),0.,1.);
      float d=length(p-a-ab*h);vec4 v=texture2D(tV,vUv);v.xy+=uF*exp(-d*d/(uR*uR));gl_FragColor=v;}`,
    U({ uA: new THREE.Vector2(), uB: new THREE.Vector2(), uF: new THREE.Vector2(), uR: 0.058 }));
    this.advect = new Pass(`${head}uniform float uDt,uK;void main(){vec2 v=texture2D(tV,vUv).xy;vec2 p=vUv-v*uDt*vec2(1./uAsp,1.);
      vec2 e=smoothstep(0.,.02,vUv)*smoothstep(1.,.98,vUv);gl_FragColor=vec4(texture2D(tV,p).xy*uK*e.x*e.y,0.,1.);}`, U({ uDt: 0, uK: 1 }));
    this.divergence = new Pass(`${head}void main(){float l=texture2D(tV,vUv-vec2(uPx.x,0)).x,r=texture2D(tV,vUv+vec2(uPx.x,0)).x,b=texture2D(tV,vUv-vec2(0,uPx.y)).y,t=texture2D(tV,vUv+vec2(0,uPx.y)).y;
      gl_FragColor=vec4(.5*(r-l+t-b),0,0,1);}`, U());
    this.pressure = new Pass(`${head}uniform sampler2D tP;void main(){float l=texture2D(tP,vUv-vec2(uPx.x,0)).x,r=texture2D(tP,vUv+vec2(uPx.x,0)).x,b=texture2D(tP,vUv-vec2(0,uPx.y)).x,t=texture2D(tP,vUv+vec2(0,uPx.y)).x;
      gl_FragColor=vec4((l+r+t+b-texture2D(tV,vUv).x)*.25,0,0,1);}`, U({ tP: null }));
    this.gradient = new Pass(`${head}uniform sampler2D tP;void main(){float l=texture2D(tP,vUv-vec2(uPx.x,0)).x,r=texture2D(tP,vUv+vec2(uPx.x,0)).x,b=texture2D(tP,vUv-vec2(0,uPx.y)).x,t=texture2D(tP,vUv+vec2(0,uPx.y)).x;
      gl_FragColor=vec4(texture2D(tV,vUv).xy-.5*vec2(r-l,t-b),0,1);}`, U({ tP: null }));
    for (const p of [this.splat, this.advect, this.divergence, this.pressure, this.gradient]) p.uniforms.uPx.value.set(1 / size, 1 / size);
    this.last = new THREE.Vector2(0.5, 0.5);
    this.energy = 0; this.steps = 14;
  }
  get texture() { return this.vel.read.texture; }
  update(gl, dt, pointer, aspect, strength = 1) {
    for (const p of [this.splat, this.advect]) p.uniforms.uAsp.value = aspect;
    const dx = (pointer.x - this.last.x) * aspect, dy = pointer.y - this.last.y;
    const moved = Math.hypot(dx, dy);
    this.energy = Math.max(this.energy * Math.exp(-dt * 1.2), Math.min(1, moved * 20));
    if (moved > 1e-5) {
      const u = this.splat.uniforms;
      u.tV.value = this.vel.read.texture;
      u.uA.value.copy(this.last); u.uB.value.copy(pointer);
      u.uF.value.set(dx, dy).multiplyScalar((strength * 0.55) / Math.max(dt, 1 / 120)).clampLength(0, 2.2);
      this.splat.render(gl, this.vel.write); this.vel.swap();
      this.last.copy(pointer);
    }
    if (this.energy < 0.002) return;
    this.divergence.uniforms.tV.value = this.vel.read.texture; this.divergence.render(gl, this.div);
    this.pressure.uniforms.tV.value = this.div.texture;
    for (let i = 0; i < this.steps; i++) { this.pressure.uniforms.tP.value = this.prs.read.texture; this.pressure.render(gl, this.prs.write); this.prs.swap(); }
    this.gradient.uniforms.tV.value = this.vel.read.texture; this.gradient.uniforms.tP.value = this.prs.read.texture;
    this.gradient.render(gl, this.vel.write); this.vel.swap();
    this.advect.uniforms.tV.value = this.vel.read.texture; this.advect.uniforms.uDt.value = dt; this.advect.uniforms.uK.value = Math.exp(-dt * 2.2);
    this.advect.render(gl, this.vel.write); this.vel.swap();
  }
}
