import * as THREE from 'three';
import { Pass, PingPong } from '../core/pass.js';
import { common, env } from '../core/glsl.js';
import { MARK } from './glassMark.js';

const SETS = [[[1, 0.5, 0.12], [1, 0.83, 0.55]], [[0.03, 0.78, 0.66], [0.1, 0.3, 1]], [[0.5, 0.2, 1], [1, 0.32, 0.55]], [[0.9, 0.93, 1], [0.2, 0.6, 1]]];
const CYCLE = 7; // seconds per colour mood

/** The S of the studio, built from thousands of glass and pearl beads. They pour from the machine, find the letter, and part round the pointer. */
export class Beads {
  constructor(A, [W, H], { size = 1.42, y = 0.42 } = {}) {
    const full = A.floats ? THREE.FloatType : THREE.HalfFloatType; // not every phone can draw into full floats
    this.home = new THREE.DataTexture(new Float32Array(W * H * 4), W, H, THREE.RGBAFormat, THREE.FloatType); const d = this.home.image.data, V = (p) => new THREE.Vector2(p[0], p[1]);
    const pts = MARK.points.map(V), segs = [], L = []; let total = 0; for (let i = 0; i < pts.length - 1; i++) { const l = pts[i].distanceTo(pts[i + 1]); segs.push([pts[i], pts[i + 1]]); L.push(l); total += l; }
    for (let i = 0; i < W * H; i++) { // a round, full stroke: more beads near its skin than inside
      let s = Math.random() * total, j = 0; while (s > L[j] && j < L.length - 1) s -= L[j++]; const [a, b] = segs[j], t = s / L[j], dir = b.clone().sub(a).normalize(), an = Math.random() * 6.283, r = 0.128 * Math.pow(Math.random(), 0.36), n = Math.cos(an) * r, along = (L.slice(0, j).reduce((x, v) => x + v, 0) + s) / total;
      d.set([(a.x + (b.x - a.x) * t - dir.y * n) * size, (a.y + (b.y - a.y) * t + dir.x * n) * size, Math.sin(an) * r * size * 1.15, along], i * 4);
    }
    this.home.needsUpdate = true; this.pos = new PingPong(W, H, { type: full, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.vel = new PingPong(W, H, { type: full, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const U = (this.su = { tP: { value: null }, tVl: { value: null }, tHome: { value: this.home }, uOn: { value: 0 }, uDt: { value: 0.016 }, uTime: { value: 0 }, uSpin: { value: 0 }, uM: { value: new THREE.Vector3(9, 9, 0) }, uMv: { value: new THREE.Vector3() }, uPow: { value: 0 }, uBurst: { value: new THREE.Vector4(0, 0, 0, 0) } });
    const head = `varying vec2 vUv;uniform sampler2D tP,tVl,tHome;uniform float uOn,uDt,uTime,uSpin,uPow;uniform vec3 uM,uMv;uniform vec4 uBurst;${common}
      float held(vec2 u,float along){float r=hash21(u*731.3);return clamp((uOn*1.5-r*.62-(1.-along)*.30)/.16,0.,1.);}
      vec3 start(vec2 u){float a=hash21(u*91.7)*TAU,r=.25+.8*sqrt(hash21(u*57.1+3.));return vec3(cos(a)*r,2.05+hash21(u*33.3)*.35,sin(a)*r);}`;
    this.vp = new Pass(`${head}void main(){vec4 P=texture2D(tP,vUv),V=texture2D(tVl,vUv),H=texture2D(tHome,vUv);float s=held(vUv,H.w),r=hash21(vUv*517.7),r2=hash21(vUv*211.9+7.);if(s<=0.){gl_FragColor=vec4(0.,-.4,0.,0.);return;}
      float c=cos(uSpin),sn=sin(uSpin);vec3 h=H.xyz*(1.+.018*sin(uTime*1.4+H.w*22.));h.x+=.020*sin(uTime*.9+h.y*4.);h=vec3(h.x*c+h.z*sn,h.y,-h.x*sn+h.z*c);
      vec3 a=(h-P.xyz)*mix(16.,44.,r)*s*s;a.y-=(1.-s)*7.;vec3 q=P.xyz*2.6+uTime*.35;a+=(vec3(vnoise3(q),vnoise3(q+19.),vnoise3(q+41.))-.5)*mix(1.2,3.4,r2);
      vec3 d=P.xyz-uM;float dd=dot(d,d),n=exp(-dd*4.2)*uPow;a+=normalize(d+1e-4)*n*(24.+26.*r2)+vec3(-d.y,d.x,0.)*n*38.+uMv*n*(5.+8.*r);
      vec3 e=P.xyz-uBurst.xyz;a+=normalize(e+1e-4)*uBurst.w*exp(-dot(e,e)*1.2)*(260.+340.*r);
      vec3 v=(V.xyz+a*uDt)*exp(-uDt*mix(2.4,5.4,s));gl_FragColor=vec4(v*min(1.,7./max(length(v),.001)),1.);}`, U);
    this.pp = new Pass(`${head}void main(){vec4 P=texture2D(tP,vUv),V=texture2D(tVl,vUv);float s=held(vUv,texture2D(tHome,vUv).w);if(s<=0.){gl_FragColor=vec4(start(vUv),0.);return;}vec3 p=P.xyz+V.xyz*uDt;gl_FragColor=vec4(p,min(P.w+uDt*2.5,1.));}`, U);
    const uv = new Float32Array(W * H * 2); for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++) { uv[i++] = (x + 0.5) / W; uv[i++] = (y + 0.5) / H; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(W * H * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    this.u = { tP: { value: null }, tVl: { value: null }, tHome: { value: this.home }, tEnv: { value: A.studio.map }, uEnvTurn: { value: 0 }, uTime: { value: 0 }, uFull: { value: 1 }, uH: { value: 1000 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() } };
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: this.u,
      vertexShader: `uniform sampler2D tP,tVl,tHome;uniform float uTime,uH,uFull;uniform vec3 uA,uB;varying vec3 vC;varying float vK,vG;${common}
        void main(){vec4 P=texture2D(tP,uv);float al=texture2D(tHome,uv).w,r=hash21(uv*387.1),r2=hash21(uv*129.9+5.),sp=length(texture2D(tVl,uv).xyz);vec4 m=modelViewMatrix*vec4(P.xyz,1.);
          vK=step(.80,r)+step(.93,r);float run=fract(al-uTime*.085);float sweep=exp(-pow((run-.5)*9.,2.));
          vC=mix(uA,uB,smoothstep(.15,.85,al+.18*sin(uTime*.7+al*9.)))*(.45+.75*r2)*(1.+1.2*sweep+min(sp,2.5)*.45);vG=sweep;
          float rad=mix(.0125,.030,pow(r2,2.2));gl_PointSize=uH*rad*uFull*2.05*(1.8660/-m.z)*step(.001,P.w);gl_Position=projectionMatrix*m;if(P.w<=0.)gl_Position=vec4(9.,9.,9.,1.);}`,
      fragmentShader: `varying vec3 vC;varying float vK,vG;${common}${env}
        void main(){vec2 q=gl_PointCoord*2.-1.;q.y=-q.y;float r=dot(q,q);if(r>1.)discard;vec3 n=vec3(q,sqrt(1.-r));float F=.05+.95*pow(1.-n.z,4.);vec3 e=min(envMap(reflect(vec3(0.,0.,-1.),n),1.4),vec3(5.));
          float up=.5+.5*n.y;vec3 glass=vC*(.16+.95*pow(1.-n.z,1.6)+.35*(1.-up))+e*(F*.75+.02),pearl=vC*(.35+.75*up)+e*(.10+F*.6)*mix(vec3(1.),vC,.4),steel=e*mix(vec3(.75),vC,.75)*.85+vC*.10;
          gl_FragColor=vec4((vK<.5?pearl:vK<1.5?glass:steel)*(1.+.5*vG),1.);}`,
    }));
    this.points.frustumCulled = false; this.points.position.y = y; this.y = y; this.glow = new THREE.Color(); this.last = new THREE.Vector3(9, 9, 0);
  }
  burst(x, y) { this.su.uBurst.value.set(x, y - this.y, 0.15, 1); }
  /** on: 0 all inside the machine, 1 the full letter. at: pointer in the letter's plane (or null). */
  update(ctx, on, at) {
    const s = this.su, t = ctx.time, gl = ctx.gl, dt = Math.min(ctx.dt, 1 / 40); s.uOn.value = on; s.uTime.value = t; s.uDt.value = dt; s.uSpin.value = Math.sin(t * 0.42) * 0.42 + ctx.soft.x * 0.35;
    if (at) { const y = at.y - this.y; s.uMv.value.set((at.x - this.last.x) / Math.max(dt, 0.004), (y - this.last.y) / Math.max(dt, 0.004), 0).clampLength(0, 6); s.uM.value.set(at.x, y, 0.1); this.last.set(at.x, y, 0); } s.uPow.value += ((at && ctx.idle < 2.5 ? 1 : 0) - s.uPow.value) * Math.min(1, ctx.dt * 5); if (ctx.calm) s.uPow.value = 0;
    s.tP.value = this.pos.read.texture; s.tVl.value = this.vel.read.texture; this.vp.render(gl, this.vel.write); this.vel.swap(); s.tVl.value = this.vel.read.texture; this.pp.render(gl, this.pos.write); this.pos.swap(); s.uBurst.value.w = 0;
    const c = t / CYCLE, i = Math.floor(c) % SETS.length, j = (i + 1) % SETS.length, f = c % 1, k = f < 0.72 ? 0 : (f - 0.72) / 0.28, e = k * k * (3 - 2 * k), mix = (n, out) => out.setRGB(...[0, 1, 2].map((q) => SETS[i][n][q] + (SETS[j][n][q] - SETS[i][n][q]) * e)), u = this.u;
    this.points.geometry.setDrawRange(0, Math.floor(this.points.geometry.attributes.uv.count * [1, 0.6, 0.42, 0.3][ctx.lite])); this.u.uFull.value = [1, 1.16, 1.34, 1.56][ctx.lite]; mix(0, u.uA.value); mix(1, u.uB.value); u.tP.value = this.pos.read.texture; u.tVl.value = this.vel.read.texture; u.uTime.value = t; u.uH.value = ctx.h; this.glow.copy(u.uA.value).lerp(u.uB.value, 0.45);
  }
}
