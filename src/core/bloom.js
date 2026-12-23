import * as THREE from 'three';
import { Pass, rt } from './pass.js';

/** Mip-chain bloom: downsample with a soft knee, then tent-upsample back. */
export class Bloom {
  constructor(levels = 5) {
    this.levels = levels; this.down = []; this.up = [];
    for (let i = 0; i < levels; i++) { this.down.push(rt(1, 1)); if (i < levels - 1) this.up.push(rt(1, 1)); }
    this.dp = new Pass(`varying vec2 vUv;uniform sampler2D t;uniform vec2 uPx;uniform float uFirst;
      vec3 s(vec2 o){return min(texture2D(t,vUv+o*uPx).rgb,vec3(12.));}
      void main(){vec3 c=s(vec2(0))*.25+(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125+(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)))*.0625;
      if(uFirst>.5){float b=max(c.r,max(c.g,c.b));float k=clamp(b-.45,0.,.9);c*=max(k*k/1.8,b-.9)/max(b,1e-4);}gl_FragColor=vec4(c,1.);}`,
    { t: { value: null }, uPx: { value: new THREE.Vector2() }, uFirst: { value: 0 } });
    this.upP = new Pass(`varying vec2 vUv;uniform sampler2D t,tHi;uniform vec2 uPx;uniform float uMix;
      void main(){vec3 c=vec3(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){float w=(x==0?2.:1.)*(y==0?2.:1.);c+=w*texture2D(t,vUv+vec2(x,y)*uPx).rgb;}
      gl_FragColor=vec4(texture2D(tHi,vUv).rgb+c/16.*uMix,1.);}`,
    { t: { value: null }, tHi: { value: null }, uPx: { value: new THREE.Vector2() }, uMix: { value: 0.9 } });
  }
  /** wide: start from a quarter of the size instead of half (weaker machines). */
  setSize(w, h, wide = false) {
    if (wide) { w >>= 1; h >>= 1; }
    for (let i = 0; i < this.levels; i++) {
      w = Math.max(2, w >> 1); h = Math.max(2, h >> 1);
      this.down[i].setSize(w, h); this.up[i]?.setSize(w, h);
    }
  }
  render(gl, src) {
    const d = this.dp.uniforms, u = this.upP.uniforms;
    let cur = src;
    for (let i = 0; i < this.levels; i++) {
      d.t.value = cur.texture; d.uPx.value.set(1 / cur.width, 1 / cur.height); d.uFirst.value = i === 0 ? 1 : 0;
      this.dp.render(gl, this.down[i]); cur = this.down[i];
    }
    for (let i = this.levels - 2; i >= 0; i--) {
      u.t.value = cur.texture; u.tHi.value = this.down[i].texture; u.uPx.value.set(1 / cur.width, 1 / cur.height);
      this.upP.render(gl, this.up[i]); cur = this.up[i];
    }
    return cur.texture;
  }
}
