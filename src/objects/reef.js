import * as THREE from 'three';
import { common } from '../core/glsl.js';

/* An underwater garden made of small spheres: kelp, corals, sea fans, sponges and a living sea bed.
   Spheres drift up loose, then find their place one by one, so the garden thickens as you scroll.
   The background video lights it from the middle, and slow waves of colour swell the spheres as they pass. */

const R = Math.random, TAU = Math.PI * 2;
const lat = new Float32Array(4096).map(() => Math.random()), h2 = (i, j) => lat[(((i * 73) ^ (j * 151)) & 4095)];
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h2(i, j) * (1 - a) + h2(i + 1, j) * a) * (1 - b) + (h2(i, j + 1) * (1 - a) + h2(i + 1, j + 1) * a) * b; };
const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1 + 9, y * 2.1) * 0.28 + noise(x * 4.3, y * 4.3 + 5) * 0.17;
const floorAt = (x, z) => -2.35 + (fbm(x * 0.55 + 3, z * 0.55) - 0.5) * 1.0 + 0.030 * Math.pow(Math.abs(x), 1.7) + 0.085 * Math.max(0, -z - 3.5);
const C = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; }, mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Shuffles n items held in parallel arrays, so that any first part of them is an even sample of the whole. */
export function shuffle(n, arrays) { for (let i = n - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; for (const [a, s] of arrays) for (let c = 0; c < s; c++) { const t = a[i * s + c]; a[i * s + c] = a[j * s + c]; a[j * s + c] = t; } } }

let shared; // both the opening and the ending use the same garden
function grow(total) {
  if (shared) return shared;
  const pos = new Float32Array(total * 3), col = new Uint8Array(total * 4), nor = new Int8Array(total * 4), rnd = new Uint8Array(total * 2); let k = 0;
  const put = (x, y, z, nx, ny, nz, c, s, sway = 0) => {
    if (k >= total || (z > -2.4 && Math.hypot(x, y * 0.95) < 1.5)) return; // keep a clearing round the logo
    pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z; for (let i = 0; i < 3; i++) col[k * 4 + i] = Math.min(255, 255 * Math.sqrt(Math.max(0, c[i]))); col[k * 4 + 3] = Math.min(255, s * 255);
    nor[k * 4] = nx * 127; nor[k * 4 + 1] = ny * 127; nor[k * 4 + 2] = nz * 127; nor[k * 4 + 3] = Math.min(1, sway) * 127; rnd[k * 2] = R() * 255; rnd[k * 2 + 1] = R() * 255; k++;
  };
  const P = { moss: C('#6f7d22'), olive: C('#4d5a1c'), lime: C('#a6b235'), ochre: C('#b98a2b'), rust: C('#a8522a'), teal: C('#1e6e60'), pink: C('#cf5d78'), violet: C('#7553b4'), cream: C('#d8c79a'), blue: C('#3f6fc4'), orange: C('#d8772f') };

  // sea bed: turf, pebbles and little tufts
  const bed = Math.floor(total * 0.25); for (let i = 0; i < bed; i++) {
    const z = 4.6 - Math.pow(R(), 0.85) * 12.5, x = (R() - 0.5) * (9.5 + Math.max(0, 6 - z) * 1.1), m = fbm(x * 0.9 + 20, z * 0.9), b = noise(x * 2.4, z * 2.4 + 40), tuft = Math.max(0, noise(x * 5, z * 5) - 0.52) * 0.9, y = floorAt(x, z) + R() * R() * (0.05 + tuft);
    let c = mixc(P.olive, P.moss, b); if (m > 0.56) c = mixc(c, P.rust, Math.min(1, (m - 0.56) * 6)); else if (m < 0.42) c = mixc(c, P.teal, Math.min(1, (0.42 - m) * 6)); if (R() < 0.10) c = mixc(P.ochre, P.lime, R()); const sh = 0.45 + 0.75 * R();
    put(x, y, z, (R() - 0.5) * 0.6, 0.9, (R() - 0.5) * 0.6, c.map((v) => v * sh), 0.35 + R() * 0.5, tuft * 0.2);
  }
  // kelp: tall stems with rippled blades, reaching past the top of the view
  const places = [[-2.5, -3.2], [2.7, -2.9], [-3.5, -1.0], [3.8, -1.3], [-4.7, -3.8], [5.0, -3.4], [-3.0, -5.2], [2.9, -5.6], [-1.3, -5.9], [1.2, -6.4], [-5.9, -1.8], [6.1, -2.2], [-6.4, -5.2], [6.6, -5.6], [-2.7, 1.5], [3.1, 1.2], [-4.6, 0.8], [4.9, 0.4], [-2.2, 3.6], [2.6, 3.9], [0.1, -7.6], [-4.2, -7.2], [4.4, -7.6]];
  const each = Math.floor((total * 0.45) / places.length); for (const [bx, bz] of places) {
    const x0 = bx + (R() - 0.5) * 0.6, z0 = bz + (R() - 0.5) * 0.6, y0 = floorAt(x0, z0), H = 5.2 + R() * 3.6, lean = (R() - 0.5) * 1.1, leanZ = (R() - 0.5) * 0.7, ph = R() * TAU, warm = R(), blades = Math.round(H / 0.155), stem = (t) => [x0 + lean * t * t + Math.sin(t * 5 + ph) * 0.14 * t, y0 + H * t, z0 + leanZ * t * t + Math.cos(t * 4.3 + ph) * 0.12 * t];
    for (let i = 0; i < each; i++) {
      if (R() < 0.13) { const t = R(), [x, y, z] = stem(t), a = R() * TAU; put(x + Math.cos(a) * 0.022, y, z + Math.sin(a) * 0.022, Math.cos(a), 0, Math.sin(a), mixc(P.olive, P.ochre, warm).map((v) => v * 0.8), 0.35, t); continue; }
      const b = Math.floor(R() * blades), t = (b + 0.5) / blades, [x, y, z] = stem(t), a = b * 2.39996 + ph, len = (0.50 + 0.55 * h2(b, Math.floor(ph * 99))) * (1 - 0.35 * t), u = Math.pow(R(), 0.7), w = (R() * 2 - 1), wid = 0.135 * Math.sin(Math.PI * Math.min(1, u * 0.92 + 0.06)) ** 0.7, rise = 0.55 - 0.9 * u, ca = Math.cos(a), sa = Math.sin(a), rip = Math.sin(u * 17 + b) * 0.028 * Math.abs(w);
      const c = mixc(mixc(P.olive, P.moss, R()), mixc(P.lime, P.ochre, warm), Math.pow(u, 1.2) * 0.75 + 0.15 * R()), light = 0.55 + 0.6 * u + (Math.abs(w) < 0.15 ? 0.25 : 0);
      put(x + ca * len * u - sa * w * wid, y + len * u * rise + rip + w * 0.02, z + sa * len * u + ca * w * wid, ca * 0.25, 0.9, sa * 0.25, c.map((v) => v * light), 0.34 + R() * 0.42, t + 0.15 * u);
    }
  }
  // branching corals
  const branch = (x, y, z, dx, dy, dz, len, rad, lev, c, tip, n) => {
    for (let i = 0; i < n; i++) { const t = R(), a = R() * TAU, r = rad * (1 - 0.35 * t), ux = Math.cos(a), uz = Math.sin(a); put(x + dx * len * t + ux * r, y + dy * len * t + (R() - 0.5) * r, z + dz * len * t + uz * r, ux, 0.3, uz, mixc(c, tip, Math.min(1, lev * 0.24 + t * 0.2)).map((v) => v * (0.5 + 0.7 * R())), 0.3 + R() * 0.35, 0.03 * lev); }
    if (lev >= 4) return; const kids = lev === 0 ? 5 : 2 + (R() < 0.45 ? 1 : 0); for (let i = 0; i < kids; i++) { const a = R() * TAU, s = 0.5 + R() * 0.45; let X = dx + Math.cos(a) * s, Y = dy * 0.85 + 0.25, Z = dz + Math.sin(a) * s; const l = Math.hypot(X, Y, Z); branch(x + dx * len, y + dy * len, z + dz * len, X / l, Y / l, Z / l, len * (0.66 + R() * 0.18), rad * 0.68, lev + 1, c, tip, Math.max(3, Math.round(n * 0.60))); }
  };
  const hues = [[P.pink, P.cream], [P.orange, P.cream], [P.violet, P.pink], [P.rust, P.ochre], [P.teal, P.lime], [P.blue, P.cream]], upto = (f) => k < total * f;
  for (let i = 0; i < 200 && upto(0.84); i++) { const a = R() * TAU, r = 1.8 + R() * 4.6, x = Math.cos(a) * r * 1.1, z = Math.sin(a) * r * 0.9 - 1.6; if (z > 5.2) continue; const [c, t] = hues[Math.floor(R() * hues.length)], s = 0.16 + R() * 0.20; branch(x, floorAt(x, z) - 0.02, z, 0, 1, 0, s, 0.035 + s * 0.1, 0, c, t, 46); }
  // sea fans: flat lace that stands across the current
  for (let f = 0; f < 60 && upto(0.92); f++) {
    const side = R() < 0.5 ? -1 : 1, x0 = side * (1.8 + R() * 3.8), z0 = -5 + R() * 6.5, y0 = floorAt(x0, z0), yaw = (R() - 0.5) * 0.9, [c, tip] = hues[[0, 2, 3, 5][Math.floor(R() * 4)]], cy = Math.cos(yaw), sy = Math.sin(yaw), size = 0.55 + R() * 0.7;
    const twig = (x, y, a, len, lev) => { const n = Math.max(3, Math.round(len * 90)); for (let i = 0; i < n; i++) { const t = i / n, X = x + Math.sin(a) * len * t, Y = y + Math.cos(a) * len * t; put(x0 + X * cy, y0 + Y, z0 + X * sy + (R() - 0.5) * 0.02, -sy, 0.2, cy, mixc(c, tip, lev * 0.13).map((v) => v * (0.6 + 0.6 * R())), 0.22 + R() * 0.2, Y * 0.12); } if (lev > 5 || len < 0.045) return; const m = lev < 2 ? 3 : 2; for (let i = 0; i < m; i++) twig(x + Math.sin(a) * len, y + Math.cos(a) * len, a + (i - (m - 1) / 2) * (0.62 - lev * 0.04) + (R() - 0.5) * 0.16, len * (0.70 + R() * 0.14), lev + 1); };
    twig(0, 0, (R() - 0.5) * 0.3, size * 0.32, 0);
  }
  // boulders of brain coral and clusters of tube sponge fill what is left
  for (let i = 0; i < 400 && k < total; i++) {
    const a = R() * TAU, r = 2.0 + R() * 4.8, x0 = Math.cos(a) * r * 1.15, z0 = Math.sin(a) * r * 0.9 - 2, y0 = floorAt(x0, z0); if (z0 > 5) continue;
    if (i % 2) { const s = 0.22 + R() * 0.5, [c, t] = hues[Math.floor(R() * hues.length)], n = Math.round(900 * s); for (let j = 0; j < n; j++) { const u = R() * TAU, v = Math.acos(R()), nx = Math.sin(v) * Math.cos(u), ny = Math.cos(v), nz = Math.sin(v) * Math.sin(u), g = Math.sin(noise(nx * 3 + i, nz * 3) * 22), q = s * (1 + 0.035 * g); put(x0 + nx * q, y0 + ny * q * 0.75 - 0.05, z0 + nz * q, nx, ny, nz, mixc(c, t, g > 0 ? 0.45 : 0).map((x) => x * (g > 0 ? 0.95 : 0.35)), 0.3 + R() * 0.3); } } else { const [c, t] = hues[Math.floor(R() * hues.length)], m = 4 + Math.floor(R() * 4); for (let q = 0; q < m; q++) { const px = x0 + (R() - 0.5) * 0.4, pz = z0 + (R() - 0.5) * 0.4, H = 0.3 + R() * 0.6, rad = 0.05 + R() * 0.045; for (let j = 0; j < 260 * H + 40; j++) { const u = R() * TAU, v = Math.pow(R(), 0.8), rr = rad * (0.8 + 0.35 * v); put(px + Math.cos(u) * rr, y0 + v * H, pz + Math.sin(u) * rr, Math.cos(u), 0.15, Math.sin(u), mixc(c, t, v * v).map((x) => x * (0.45 + 0.6 * v)), 0.3 + R() * 0.3, v * 0.05); } } }
  }
  shuffle(k, [[pos, 3], [col, 4], [nor, 4], [rnd, 2]]); for (const [from, to] of [[0, 0.2], [0.2, 0.32], [0.32, 0.5], [0.5, 1]]) nearFirst(Math.floor(k * from), Math.floor(k * to), pos, [[pos, 3], [col, 4], [nor, 4], [rnd, 2]]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aC', new THREE.BufferAttribute(col, 4, true)); g.setAttribute('aN', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('aR', new THREE.BufferAttribute(rnd, 2, true)); g.setDrawRange(0, k); g.userData.n = k; return (shared = g);
}

/** Puts the spheres nearest the camera first, so the ones they hide are never shaded. Done inside each share of the garden that a quality level draws. */
function nearFirst(from, to, pos, arrays) {
  const n = to - from, order = new Uint32Array(n), z = new Float32Array(n); for (let i = 0; i < n; i++) { order[i] = i; z[i] = pos[(from + i) * 3 + 2]; } order.sort((a, b) => z[b] - z[a]);
  for (const [a, size] of arrays) { const old = a.slice(from * size, to * size); for (let i = 0; i < n; i++) for (let c = 0; c < size; c++) a[(from + i) * size + c] = old[order[i] * size + c]; }
}

export class Reef {
  /** flip: the garden hangs from above instead (used for the ending). */
  constructor(A, total, flip = false) {
    this.u = {
      uTime: { value: 0 }, uH: { value: 1000 }, uGrow: { value: 0 }, uLoose: { value: 0.05 }, uLight: { value: 0 }, uLamp: { value: new THREE.Vector3(0, 0, -1.9) }, uFlip: { value: flip ? -1 : 1 }, uAmb: { value: new THREE.Color() }, uWave: { value: new THREE.Vector4(-9, 0, 0, 0) }, uTone: { value: new THREE.Color(0.35, 0.3, 1) }, uFade: { value: 1 }, uSize: { value: 1 }, uNarrow: { value: 0 },
      tSoft: { value: null }, tFluid: { value: null }, tNoise: { value: A.noise },
    };
    this.points = new THREE.Points(grow(total), new THREE.ShaderMaterial({
      uniforms: this.u,
      vertexShader: `attribute vec4 aC,aN;attribute vec2 aR;uniform float uTime,uH,uGrow,uLoose,uLight,uFlip,uFade,uSize,uNarrow;uniform vec3 uLamp,uAmb,uTone;uniform vec4 uWave;uniform sampler2D tSoft,tFluid,tNoise;varying vec3 vC,vL;varying float vBig;${common}
        void main(){
          float r=aR.x,r2=aR.y;vec3 p=position;p.x-=sign(p.x)*min(abs(p.x)*.75,uNarrow);float sw=max(aN.w,0.);
          p.x+=sin(uTime*.50+p.y*.85+p.z*1.1)*sw*.17;p.z+=cos(uTime*.41+p.y*.7+p.x*.6)*sw*.11;
          // each sphere has its own moment to settle; until then it rises, loose, like a bubble
          float k=clamp((uGrow*1.42-r*.80-clamp((p.y+3.)*.030,0.,.22))/.40,0.,1.);k=k*k*(3.-2.*k);
          float climb=uTime*(.10+.26*r2);vec3 f=vec3(p.x*.72+sin(r*91.+uTime*.22)*.7,mod(r*41.+climb,9.4)-5.6,p.z*.62+cos(r*57.+uTime*.17)*.7-.4);
          float loose=0.;if(k<=0.){if(fract(r*113.7+r2*37.3)>uLoose*1.9){gl_Position=vec4(9.,9.,9.,1.);gl_PointSize=0.;return;}          // hidden spheres cost nothing
            float cloud=texture2D(tNoise,vec2(f.x*.060+f.z*.021,f.y*.050-uTime*.010)).x;loose=step(mix(.60,.42,min(uLoose*2.,1.))+.17*smoothstep(-2.,3.2,f.y),cloud+(r2-.5)*.20);if(loose<.5){gl_Position=vec4(9.,9.,9.,1.);gl_PointSize=0.;return;}}vec3 q0=mix(f,p,k);q0.y+=sin(k*3.14159)*(.5+r2)*.6;q0.x+=sin(k*3.14159)*sin(r*60.)*.5;
          float show=max(step(.001,k),loose);
          vec4 w=modelMatrix*vec4(q0,1.);
          vec2 gap=w.xy-vec2(0.,uLamp.y);float gl0=length(gap*vec2(1.,.96));w.xy+=gap/max(gl0,.05)*max(1.42-gl0,0.)*smoothstep(-5.,-2.,w.z);      // nothing drifts across the logo
          // a wave of colour: spheres swell and glow as it goes by, in drifting patches
          float d0=length(w.xyz-uLamp),band=exp(-pow((d0-uWave.x)*.95,2.))*uWave.y;if(band>.01)band*=smoothstep(.46,.62,texture2D(tNoise,w.xy*.085+w.z*.05+uTime*.01).x);
          vec4 m=viewMatrix*w;vec4 c=projectionMatrix*m;if(max(abs(c.x),abs(c.y))>c.w*1.14){gl_Position=vec4(9.,9.,9.,1.);gl_PointSize=0.;return;}vec2 s=c.xy/c.w*.5+.5;vec2 fl=texture2D(tFluid,s).xy;float push=min(length(fl),1.6);
          m.xy+=fl*(.16+.30*r2);m.z+=push*.25*(r2-.3);band=max(band,smoothstep(.12,1.1,push)*step(.62,r2)*.62);
          vec3 lv=(viewMatrix*vec4(uLamp,1.)).xyz-m.xyz;float dist=length(lv);
          float lit=smoothstep(-1.5,1.5,-lv.z*-1.)*.94+.06;                                        // in front of the light: a dark shape against it
          vec3 film=uLight>.001?textureLod(tSoft,clamp((s-.5)*.86+.5,.02,.98),2.2).rgb:vec3(0.);vec3 n=normalize(mat3(viewMatrix)*(aN.xyz*vec3(1.,uFlip,1.)+1e-3));
          float face=.45+.55*max(dot(n,lv/max(dist,.01)),0.);float down=.40+.60*max(aN.y,0.);
          vec3 a=aC.rgb*aC.rgb;vec3 col=a*(vec3(.14,.19,.17)*down*(1.+.9*uGrow)+uAmb*.10*down);
          col+=a*(film*8.5+dot(film,vec3(.33))*3.2*vec3(1.,.96,.86)+.10)*uLight*lit*face*1.35/(1.+dist*dist*.050);
          vec3 tone=mix(uTone,mix(vec3(.80,.78,1.),uTone.bgr,step(.5,fract(r*17.))),step(.62,fract(r2*23.)));
          float free=1.-k;col=mix(col,tone*(.26+.45*r2)+.04,free*step(.66,r2)*.85);col+=tone*band*(.55+1.5*step(.86,fract(r*71.)));
          float z=-m.z;col*=smoothstep(19.,9.,z)*smoothstep(.5,1.6,z)*uFade;
          float size=.0031*(.55+1.0*aC.a)*(1.+free*(.35+2.2*pow(fract(r*53.),9.)))*(1.+band*(1.2+2.6*fract(r*29.)))*(1.+.5*smoothstep(5.,2.,z));size=min(size,.0165)*uSize;
          vC=col;vL=normalize(lv+vec3(0.,.25*dist,.35*dist));vBig=uH*size*9./z;gl_PointSize=max(vBig,1.2)*show*step(.02,uFade);gl_Position=projectionMatrix*m;if(show<.5)gl_Position=vec4(9.,9.,9.,1.);}`,
      fragmentShader: `varying vec3 vC,vL;varying float vBig;void main(){vec2 q=gl_PointCoord*2.-1.;q.y=-q.y;float r=dot(q,q);if(r>1.)discard;
        vec3 n=vec3(q,sqrt(1.-r));float l=max(dot(n,vL),0.);vec3 c=vC*mix(1.05-.35*r,.28+1.15*l,smoothstep(2.5,6.,vBig))+vC*pow(l,18.)*1.3*smoothstep(4.,9.,vBig);gl_FragColor=vec4(c,1.);}`,
    }));
    this.points.frustumCulled = false; this.group = new THREE.Group(); this.group.add(this.points); this.group.scale.y = flip ? -1 : 1; this.next = 0; this.k = 0;
    this.tones = ['#4a3cff', '#1f9dff', '#c86bff', '#ff7aa8', '#ffc46b', '#37e0c0'].map((h) => new THREE.Color(h));
  }
  /** grow: 0 a few loose spheres, 1 the whole garden. light: how strongly the video lights it. */
  update(ctx, { grow, loose, light, fade = 1, narrow = 0 }) {
    const u = this.u; u.uNarrow.value = narrow; const t = ctx.time, g = this.points.geometry; g.drawRange.count = Math.floor(g.userData.n * [1, 0.5, 0.32, 0.2][ctx.lite]); u.uSize.value = [1, 1.14, 1.34, 1.56][ctx.lite]; /* fewer spheres, but bigger: the garden stays full */ u.uTime.value = t; u.uH.value = ctx.h; u.uGrow.value = grow; u.uLoose.value = loose; u.uLight.value = light; u.uFade.value = fade; u.uAmb.value.copy(ctx.amb); u.tSoft.value = ctx.reelSoft; u.tFluid.value = ctx.fluid;
    const w = u.uWave.value; if (t > this.next) { this.next = t + 4.2 + Math.random() * 2; w.x = 0; u.uTone.value.copy(this.tones[this.k++ % this.tones.length]); } w.x += ctx.dt * 2.6; w.y = Math.max(0, 1 - w.x / 11) * (ctx.calm ? 0.3 : 1);
  }
}
