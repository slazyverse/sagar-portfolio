import * as THREE from 'three';
import { Pass, rt } from '../core/pass.js';
import { common } from '../core/glsl.js';

/** Deep, dark water: light falls in shafts from somewhere above and dies away with depth. */
export class Backdrop {
  constructor({ a = '#17525a', b = '#1b2a58', rays = 1, from = [0.42, 0.95] } = {}) {
    this.pass = new Pass(`varying vec2 vUv;uniform float uTime,uAsp,uRays,uGain;uniform vec3 uA,uB,uAmb;uniform vec2 uFrom;uniform sampler2D tNoise;${common}
      void main(){vec2 p=(vUv-.5)*vec2(uAsp,1.);float t=uTime*.05;
        vec2 l1=uFrom*vec2(uAsp,1.)+vec2(.10*sin(t*1.7),.05*cos(t*1.3)),l2=vec2(-uAsp*.62,-.50+.12*sin(t));
        float haze=texture2D(tNoise,p*.11+vec2(t*.12,-t*.07)).x*.6+texture2D(tNoise,p*.31-vec2(t*.15,t*.1)).y*.4;
        vec2 d=p-l1;float r=length(d),ang=atan(d.x,-d.y);
        float shaft=texture2D(tNoise,vec2(ang*.42+t*.10,.21+t*.03)).x*texture2D(tNoise,vec2(ang*1.05-t*.16,.67)).y;shaft=smoothstep(.16,.52,shaft);
        float a=exp(-r*1.75)*(.35+.9*haze),g=exp(-dot(p-l2,p-l2)*1.9)*(.4+.9*haze);
        vec3 c=vec3(.0011,.0020,.0029)+uA*a*a*.62+uA*shaft*exp(-r*1.25)*a*.85*uRays+uB*g*g*.36+uAmb*(a*a+g*g)*.10;
        gl_FragColor=vec4(c*uGain,1.);}`,
    { uTime: { value: 0 }, uAsp: { value: 1 }, uRays: { value: rays }, uGain: { value: 1 }, uFrom: { value: new THREE.Vector2(...from) }, uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) }, uAmb: { value: new THREE.Color() }, tNoise: { value: null } });
    this.mesh = this.pass.mesh; this.full = this.pass.material; this.half = null;
  }
  /** Water this soft has no detail to lose: weaker machines draw it small, once, and stretch it. */
  shrink(ctx) {
    const small = ctx.lite > 1; if (small && !this.half) { this.half = rt(1, 1); this.copy = new Pass('varying vec2 vUv;uniform sampler2D t;void main(){gl_FragColor=vec4(texture2D(t,vUv).rgb,1.);}', { t: { value: this.half.texture } }); }
    if (!small) { this.mesh.material = this.full; return; } const w = Math.max(2, ctx.w >> 2), h = Math.max(2, ctx.h >> 2); if (this.half.width !== w || this.half.height !== h) this.half.setSize(w, h);
    this.copy.mesh.material = this.full; this.copy.render(ctx.gl, this.half); this.copy.mesh.material = this.copy.material; this.mesh.material = this.copy.material;
  }
  update(ctx) { const u = this.pass.uniforms; u.uTime.value = ctx.time; u.uAsp.value = ctx.aspect; u.uAmb.value.copy(ctx.amb); u.tNoise.value = ctx.assets.noise; this.shrink(ctx); }
}
