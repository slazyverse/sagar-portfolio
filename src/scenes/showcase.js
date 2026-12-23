import * as THREE from 'three';
import { Keyboard, FINISHES } from '../objects/keyboard.js';
import { Backdrop } from '../objects/backdrop.js';
import { Motes } from '../objects/motes.js';
import { Bubbles } from '../objects/bubbles.js';
import { Label } from '../objects/label.js';
import { ink, onScreen } from '../core/ink.js';
import { clamp, smooth, lerp, damp } from '../core/math.js';

const S = 0.2; // one key in scene units
// Camera moves: [progress, camera x y z, look-at x y z, tilt of the board x, turn y]
const SHOTS = [
  [0.0, -2.1, 0.62, 2.6, -0.9, 0.05, -0.1, 0.1, 0.5], [0.16, 0.2, 0.7, 2.9, 0.3, 0.05, 0.0, 0.1, 0.22], [0.3, 1.6, 2.0, 6.2, 0, 0, 0, 0.16, -0.36], [0.42, 1.2, 2.2, 7.6, 0, 0.12, 0, 0.18, -0.46],
  [0.74, -1.2, 1.6, 7.6, 0, 0.0, 0, 0.14, 0.46], [0.86, 0, 3.6, 5.6, 0, 0.0, 0.1, 0.1, 0.0], [1.0, 0, 3.7, 5.5, 0, 0.0, 0.1, 0.1, 0.0],
];
const LAYER_OF_NOTE = [0, 1, 2, 3, 5]; // which part of the keyboard each caption talks about: caps, switches, plate, board, case
const CHARS = Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i)).join(''), AC = 16, AR = 6; // the glyphs that can float up
const MAX = 12; // letters in the word

/** Light from the surface far above, rippling over everything (caustics), and the sonar scan that reads one layer at a time:
 *  a cyan line sweeping across it that leaves a blueprint grid behind. Patched into the keyboard's own materials. */
function underwater(material, shared, layer, recolor, edge) {
  const scan = { value: 0 }, own = { uScan: scan, uLayer: { value: layer }, uRecol: { value: recolor ? 1 : 0 }, uEdge: { value: edge }, uFrom: { value: new THREE.Color() }, uTo: { value: new THREE.Color() } }, prev = material.onBeforeCompile;
  material.onBeforeCompile = (s, r) => {
    prev?.call(material, s, r); Object.assign(s.uniforms, shared, own);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCw,vCn;').replace('#include <project_vertex>', `#include <project_vertex>
      vec4 cw=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      cw=instanceMatrix*cw;
      #endif
      cw=modelMatrix*cw;vCw=cw.xyz;vCn=normalize(mat3(modelMatrix)*objectNormal);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCw,vCn;uniform sampler2D tCaus;uniform float uCT,uCaus,uScan,uScanX,uKS,uWP,uWR,uWOn,uWFade,uLayer,uRecol,uEdge;uniform vec3 uOrigin,uAx,uAz,uCyan,uFrom,uTo,uHot2,uSrc[10];')
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 kw=vCw-uOrigin;float kbx=dot(kw,uAx)/uKS,kbz=dot(kw,uAz)/uKS,kbF=-99.;
      if(uWP>.62)kbF=99.;else for(int i=0;i<10;i++){float r=(uWP-uSrc[i].z-uLayer*.024)*uWR;if(r>0.)kbF=max(kbF,r-length(vec2(kbx-uSrc[i].x,(kbz-uSrc[i].y)*1.1)));}
      float kbW=smoothstep(-.5,1.1,kbF);if(uRecol>.5&&uWOn>.5)diffuseColor.rgb=mix(uFrom,uTo,kbW);`).replace('#include <aomap_fragment>', `
      totalEmissiveRadiance+=uHot2*(exp(-kbF*kbF*2.2)*.22+exp(-kbF*kbF*14.)*.5)*uWOn*uWFade*uEdge;
      vec2 cp=vCw.xz*.55+vec2(vCw.y*.2,0.);float c1=texture2D(tCaus,cp+vec2(uCT*.021,uCT*.013)).x,c2=texture2D(tCaus,cp*1.37+vec2(-uCT*.017,uCT*.019)+.5).y;
      float ca=pow(1.-abs(c1-c2),16.)*1.1+pow(1.-abs(c1-c2),5.)*.22,up=clamp(vCn.y*.8+.2,0.,1.);
      reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.55,.85,1.)*ca*up*uCaus*(1.-dot(diffuseColor.rgb,vec3(.3,.59,.11))*.8)*(1.-metalnessFactor*.6);                                          // light from the surface, broken by the waves
      vec3 lw=vCw-uOrigin;float lx=dot(lw,uAx)/uKS,lz=dot(lw,uAz)/uKS,line=exp(-abs(lx-uScanX)*7.),behind=smoothstep(uScanX+.6,uScanX-.6,lx)*smoothstep(-9.,-7.,lx);
      float grid=max(smoothstep(.06,0.,abs(fract(lx+.5)-.5)),smoothstep(.06,0.,abs(fract(lz+.5)-.5)))*(.5+.5*smoothstep(.12,0.,abs(fract(lx*.25+.5)-.5)));
      totalEmissiveRadiance+=uCyan*(line*3.2+grid*behind*.5+.05)*uScan;                                                    // the sonar reads this layer
      #include <aomap_fragment>`);
  };
  material.customProgramCacheKey = () => `underwater-${material.uuid}`; material.needsUpdate = true;
  return own;
}

/** The workshop, 700 metres down: a keyboard on the sea floor that comes apart as you scroll, each layer read by sonar and tied
 *  to what it stands for. Your pointer is a diver's torch. At the end it's yours to type on: every key puffs out bubbles, and its
 *  letter floats up out of the water to join the word above the board. */
export class Showcase {
  constructor(A, copy, q) {
    this.copy = copy; this.cam = new THREE.PerspectiveCamera(30, 1, 0.1, 40); this.scene = new THREE.Scene(); this.scene.environment = A.studio.pmrem; this.scene.environmentIntensity = 0.85;
    this.bg = new Backdrop({ a: '#2b8193', b: '#0e2442', rays: 1.4, from: [0.08, 1.15] }); this.bg.pass.uniforms.uGain.value = 1.15;
    this.kb = A.keyboard ?? new Keyboard(A); this.holder = new THREE.Group(); this.holder.add(this.kb.group); this.kb.group.scale.setScalar(S);
    this.key = new THREE.DirectionalLight(0xdff4ff, 3.0); this.key.position.set(-1.6, 7, 2.2); this.key.castShadow = true; this.key.shadow.mapSize.set(q.shadow, q.shadow); Object.assign(this.key.shadow.camera, { left: -2.4, right: 2.4, top: 2.2, bottom: -2.2, near: 1, far: 14 }); this.key.shadow.bias = -0.0006; this.key.shadow.normalBias = 0.012; this.key.shadow.radius = 5;
    this.rim = new THREE.DirectionalLight(0x6fc7ff, 2.6); this.rim.position.set(4, 2.2, -4.5);
    this.torch = new THREE.SpotLight(0xfff3df, 0, 0, 0.2, 0.85, 0); this.scene.add(this.torch, this.torch.target);
    this.scene.add(this.bg.mesh, this.holder, this.key, this.key.target, this.rim);

    // the water: drifting snow, streams of bubbles from the vents behind
    this.snow = new Motes(q.motes, [9, 6, 8]); this.snow.material.uniforms.uGain.value = 0.9; this.vents = new Bubbles(160, { streams: 6, box: [7, 5, 3], size: [0.006, 0.03] }); this.vents.mesh.position.set(0, 0.3, -1.6);
    this.scene.add(this.snow.mesh, this.vents.mesh);

    // caustics and sonar, in every part of the board
    this.water = { tCaus: { value: A.noise }, uCT: { value: 0 }, uCaus: { value: 1 }, uScanX: { value: 0 }, uKS: { value: S }, uOrigin: { value: new THREE.Vector3() }, uAx: { value: new THREE.Vector3(1, 0, 0) }, uAz: { value: new THREE.Vector3(0, 0, 1) }, uCyan: { value: new THREE.Color(0.25, 0.85, 1.4) }, uWP: { value: 0 }, uWR: { value: 0 }, uWOn: { value: 0 }, uWFade: { value: 1 }, uHot2: { value: new THREE.Color(1.5, 1.0, 0.62) }, uSrc: { value: Array.from({ length: 10 }, () => new THREE.Vector3(0, 0, 9)) } };
    const recol = new Map([[this.kb.bodyMat, 'body'], [this.kb.plateMat, 'plate'], [this.kb.stemMat, 'stem']]); this.recol = [];
    this.scans = this.kb.layers.map(([obj], li) => { const mats = new Set(); obj.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => mats.add(m)); }); return [...mats].map((m) => { const u = underwater(m, this.water, li, recol.has(m), li === 0 ? 0 : 1); if (recol.has(m)) this.recol.push([u, recol.get(m)]); return u.uScan; }); });

    this.notes = copy.layers.map(() => ({ head: new Label({ gain: 0.95, weight: 400, depthTest: false }), body: new Label({ gain: 0.6, weight: 400, leading: 1.5, pad: 1, depthTest: false }) })); this.notes.forEach((n) => { n.head.mesh.renderOrder = n.body.mesh.renderOrder = 10; this.scene.add(n.head.mesh, n.body.mesh); });
    // a leader from the layer being read to its caption, with a bead of light at each end
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
    this.leader = new THREE.Line(lg, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { uOp: { value: 0 }, uScreen: onScreen }, vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float uOp;${ink}void main(){gl_FragColor=vec4(ink(vec3(.212,.716,1.)),ink(uOp));}` })); this.leader.frustumCulled = false; this.leader.layers.set(1); this.leader.renderOrder = 11;
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    this.beads = new THREE.Points(dg, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uOp: { value: 0 }, uH: { value: 1000 }, uScreen: onScreen },
      vertexShader: 'uniform float uH,uScreen;void main(){gl_PointSize=uH*.012*max(uScreen,1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float uOp;${ink}void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;gl_FragColor=vec4(ink(vec3(.5,.88,1.)*(smoothstep(1.,0.,r)*.6+smoothstep(.25,0.,r))*uOp),1.);}` }));
    this.beads.frustumCulled = false; this.beads.layers.set(1); this.beads.renderOrder = 11; this.scene.add(this.leader, this.beads);

    // the word: letters of light that float up out of the keys
    const at = document.createElement('canvas'); at.width = AC * 128; at.height = AR * 128; const g = at.getContext('2d'); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '500 92px "Kode Mono", monospace';
    [...CHARS].forEach((ch, i) => g.fillText(ch, (i % AC) * 128 + 64, Math.floor(i / AC) * 128 + 68));
    this.atlas = new THREE.CanvasTexture(at); this.atlas.anisotropy = 8; this.letters = []; this.glyphGeo = new THREE.PlaneGeometry(1, 1);
    // bubbles that puff out of a key when it's pressed, and trail behind a rising letter
    const N = (this.bN = 700), bp = new THREE.BufferGeometry(); this.bPos = new Float32Array(N * 3).fill(999); this.bSize = new Float32Array(N); this.bVel = new Float32Array(N * 3); this.bLife = new Float32Array(N); this.bNext = 0;
    bp.setAttribute('position', new THREE.BufferAttribute(this.bPos, 3)); bp.setAttribute('aS', new THREE.BufferAttribute(this.bSize, 1));
    this.puffs = new THREE.Points(bp, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uH: { value: 1000 } },
      vertexShader: 'attribute float aS;uniform float uH;varying float vA;void main(){vec4 m=modelViewMatrix*vec4(position,1.);vA=step(.0001,aS);gl_PointSize=uH*aS/-m.z*1.9;gl_Position=projectionMatrix*m;}',
      fragmentShader: 'varying float vA;void main(){vec2 q=gl_PointCoord*2.-1.;float r=length(q);if(r>1.)discard;float rim=smoothstep(.6,.95,r)*smoothstep(1.,.93,r),hi=exp(-dot(q-vec2(-.35,.38),q-vec2(-.35,.38))*40.);gl_FragColor=vec4(vec3(.75,.92,1.)*(rim*.9+hi*1.4+.05)*vA,1.);}' }));
    this.puffs.frustumCulled = false; this.scene.add(this.puffs);

    this.name = copy.name; this.typed = ''; this.ray = new THREE.Raycaster(); this.look = new THREE.Vector3(); this.spin = { x: 0, v: 0 }; this.glow = new THREE.Color(); this.live = false; this.finishes = FINISHES.map((f) => f.name);
    this.v = new THREE.Vector3(); this.w = new THREE.Vector3(); this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.spell(this.name, -1);
    // its maker's mark: the board types SLAZYVERSE by itself as you arrive, and the letters rise out of the keys
    this.brand = [...'SLAZYVERSE'].map((ch, i) => { const key = this.kb.byCode.get(`Key${ch}`), k = this.kb.keys[key], L = this.letter(ch, -1); L.m.visible = false; return { ch, key, x: k.x, z: k.z, at: 0.2 + i * 0.0075, L }; });
    this.flash = new THREE.PointLight(0xffdcb8, 0, 2.6, 2); this.scene.add(this.flash); this.lastP = 0; this.flashAt = -9; this.tint = new THREE.Color();
  }

  /** Decided once, before the shaders are built: a weaker machine leaves out the second, clear coat of lacquer and gets a smaller shadow. */
  ease(lite) { if (lite < 2) return; this.kb.group.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => { m.clearcoat = 0; }); }); this.key.shadow.mapSize.setScalar(Math.min(1024, this.key.shadow.mapSize.x)); this.slowShadow = true; }

  layout(ctx) {
    const tall = (this.tall = ctx.aspect < 0.95); this.cam.aspect = ctx.aspect; this.back = tall ? 2.35 : ctx.aspect < 1.45 ? 1.2 : 1; this.cam.updateProjectionMatrix();
    const D = 7.6, vh = 2 * Math.tan((15 * Math.PI) / 180) * D, vw = vh * ctx.aspect, px = ctx.H / vh; this.vh = vh; this.vw = vw;
    this.notes.forEach((n, i) => { const l = this.copy.layers[i], title = `${String(i + 1).padStart(2, '0')}  ${l.title.toUpperCase()}`; n.head.set([title], tall ? Math.min(0.26, (vw * 0.84) / (title.length * 0.6)) : 0.19, px); n.body.set(l.text, tall ? Math.min(0.115, (vw * 0.84) / (Math.max(...l.text.map((x) => x.length)) * 0.6)) : 0.092, px); });
  }

  /** A letter of light. from: the key it rises out of (-1: already in place). */
  letter(ch, key) {
    const i = Math.max(0, CHARS.indexOf(ch)), m = new THREE.Mesh(this.glyphGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      uniforms: { t: { value: this.atlas }, uCell: { value: new THREE.Vector2(i % AC, Math.floor(i / AC)) }, uOp: { value: 0 }, uC: { value: new THREE.Color() }, uWave: { value: 0 }, uTime: { value: 0 }, uScreen: onScreen },
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 vUv;uniform sampler2D t;uniform vec2 uCell;uniform float uOp,uWave,uTime;uniform vec3 uC;${ink}
        void main(){vec2 u=vUv+vec2(sin(vUv.y*14.+uTime*3.)*.012,0.)*uWave;vec2 a=vec2((uCell.x+u.x)/${AC}.,1.-(uCell.y+1.-u.y)/${AR}.);float s=texture2D(t,a).a,h=texture2D(t,a,3.).a;   // seen through water: it wavers
          gl_FragColor=vec4(ink(uC*(s*1.25+h*.7)*uOp),1.);}` }));
    m.frustumCulled = false; m.layers.set(1); m.renderOrder = 12; this.scene.add(m);
    const L = { ch, m, key, age: key < 0 ? 9 : 0, pos: new THREE.Vector3(), from: new THREE.Vector3(), dying: 0, seed: Math.random() * 6 }; if (key >= 0) this.keyPoint(key, L.from); return L;
  }
  /** Where a key's cap sits in the world. */
  keyPoint(i, out) { const k = this.kb.keys[i]; this.kb.group.updateMatrixWorld(); return out.set(k.x, this.kb.layers[0][0].position.y + 0.6, k.z).applyMatrix4(this.kb.group.matrixWorld); }
  /** Make the word read w: letters that are gone float off, new ones rise out of the key that was pressed. */
  spell(w, key) {
    const keep = this.letters.filter((l) => !l.dying); let same = 0; while (same < keep.length && same < w.length && keep[same].ch === w[same]) same++;
    keep.slice(same).forEach((l) => { l.dying = 1e-4; }); for (let i = same; i < w.length; i++) this.letters.push(this.letter(w[i], i === w.length - 1 ? key : -1));
    this.word = w;
  }
  puff(at, n, spread = 0.03, up = 0.5) {
    for (let j = 0; j < n; j++) { const i = this.bNext; this.bNext = (this.bNext + 1) % this.bN; this.bPos.set([at.x + (Math.random() - 0.5) * spread, at.y, at.z + (Math.random() - 0.5) * spread], i * 3); this.bVel.set([(Math.random() - 0.5) * 0.25, up * (0.6 + Math.random() * 0.8), (Math.random() - 0.5) * 0.25], i * 3); this.bLife[i] = 1.6 + Math.random() * 1.4; this.bSize[i] = 0.006 + Math.random() ** 2 * 0.026; }
  }

  /** Typing while this section is open presses the matching keys and writes in the water above. */
  type(e) {
    if (!this.live) return false; const i = this.kb.byCode.get(e.code); if (i === undefined) return false; this.kb.press(i); this.puff(this.keyPoint(i, this.v), 14);
    if (e.key === 'Backspace') this.typed = this.typed.slice(0, -1); else if (e.key === 'Escape') this.typed = ''; else if (e.key.length === 1 && e.key !== ' ' && this.typed.length < MAX) this.typed += e.key.toUpperCase();
    this.spell(this.typed || this.name, i); return true;
  }
  tap(ndc) {
    this.ray.setFromCamera(ndc, this.cam); const h = this.ray.intersectObjects(this.kb.caps.children, false)[0]; if (!h) return null; const i = h.object.userData.list[h.instanceId], k = this.kb.keys[i]; this.kb.press(i, 0.14); this.puff(this.keyPoint(i, this.v), 14);
    if (k.t.length === 1 && this.typed.length < MAX) this.typed += k.t; else if (k.code === 'Backspace') this.typed = this.typed.slice(0, -1); this.spell(this.typed || this.name, i); return k;
  }
  setFinish(i) { this.userFinish = true; this.kb.drive(null); this.kb.setFinish((i + FINISHES.length) % FINISHES.length); }

  /** p: 0..1 through the section. */
  update(ctx, { p, canHover }) {
    const t = ctx.time, c = this.cam, dt = ctx.dt; let i = 0; while (i < SHOTS.length - 2 && p > SHOTS[i + 1][0]) i++; const a = SHOTS[i], b = SHOTS[i + 1], k = smooth(a[0], b[0], p), v = a.map((x, j) => lerp(x, b[j], k));
    const e = smooth(0.26, 0.42, p) * smooth(0.86, 0.72, p); this.e = e; this.live = p > 0.8 && p < 0.99;
    // Ember to Bone: each key it presses for SLAZYVERSE sends out a ring, and where a ring passes the keys turn over into Bone, its edge white-hot
    const B = this.brand; if (!this.userFinish) {
      const R = 88, fade = 1 - smooth(0.44, 0.52, p);
      this.kb.drive(2, 1, (k) => { let f = -99; for (const b of B) { const r = (p - b.at) * R; if (r > 0) f = Math.max(f, r - Math.hypot(k.x - b.x, (k.z - b.z) * 1.1)); } k.glow = f > -99 ? Math.exp(-f * f * 2.6) * 0.75 * fade : 0; return smooth(-0.5, 1.1, f); }, smooth(0.21, 0.5, p));
      const Wt = this.water; Wt.uWOn.value = 1; Wt.uWP.value = p; Wt.uWR.value = R; Wt.uWFade.value = fade; B.forEach((b, j) => Wt.uSrc.value[j].set(b.x, b.z, b.at));   // the same rings run through every other part, a layer later each
      this.recol.forEach(([u, k]) => { u.uFrom.value.copy(this.kb.colours[2][k]); u.uTo.value.copy(this.kb.colours[1][k]); });
    } else this.water.uWOn.value = 0;
    for (const b of B) if (this.lastP < b.at && p >= b.at && p - b.at < 0.04) { this.kb.press(b.key, 0.18); this.puff(this.keyPoint(b.key, this.v), 18); this.flashAt = t; this.flashKey = b.key; }
    this.lastP = p; this.flash.intensity = 2.6 * Math.exp(-(t - this.flashAt) * 4.5); if (this.flashKey !== undefined) this.keyPoint(this.flashKey, this.flash.position).y += 0.18;
    const near = clamp((p - 0.1) / 0.16), back = lerp(1, this.back, near); c.fov = 30; c.position.set(v[1] * (this.tall ? 0.4 : 1) + ctx.soft.x * 0.22, v[2] * lerp(1, this.tall ? 1.6 : 1, near) + ctx.soft.y * 0.14, v[3] * back); this.lift = damp(this.lift ?? 0, ctx.typing ? 1 : 0, 5, dt); this.look.set(v[4], v[5] - this.lift * 1.5, v[6]); c.position.y -= this.lift * 1.5; c.lookAt(this.look); c.updateProjectionMatrix(); c.updateMatrixWorld();
    this.spin.x += this.spin.v * dt; this.spin.v *= Math.exp(-dt * 3); if (!this.live) this.spin.x = damp(this.spin.x, 0, 3, dt);
    this.holder.rotation.set(v[7] + 0.02 * Math.sin(t * 0.5), v[8] + this.spin.x + 0.03 * Math.sin(t * 0.37), 0); const want = this.tall || !(p > 0.38 && p < 0.76) ? 0 : (this.note ?? -1) % 2 === 1 ? 0.78 : -0.78; this.shiftX = damp(this.shiftX ?? 0, want, 2.2, dt); this.holder.position.x = this.shiftX; this.holder.position.y = lerp(0, this.tall ? 0.45 : 0.12, e) + 0.015 * Math.sin(t * 0.8); this.kb.update(ctx, e);
    const C = this.kb.colours, f = this.kb; this.glow.lerp(this.userFinish ? C[f.finish].glow : this.tint.lerpColors(C[2].glow, C[1].glow, smooth(0.21, 0.5, p)), 1 - Math.exp(-dt * 2.5)); this.bg.update(ctx);

    // the water: caustics follow the board, the snow drifts, the vents bubble
    const W = this.water; W.uCT.value = ctx.calm ? t * 0.3 : t; this.kb.group.updateMatrixWorld(); const mw = this.kb.group.matrixWorld; W.uOrigin.value.setFromMatrixPosition(mw); W.uAx.value.setFromMatrixColumn(mw, 0).normalize(); W.uAz.value.setFromMatrixColumn(mw, 2).normalize();
    this.snow.update(ctx, t * 0.02, c.position.length(), 0); this.vents.update(ctx, c.position.length());

    // captions ride beside the layer they describe, tied to it by a leader; the sonar reads that layer
    const n = this.notes.length, s = ((p - 0.40) / 0.34) * n - 0.5; let lead = 0; this.notes.forEach((o, j) => {
      const d = j - s, vis = smooth(0.62, 0.3, Math.abs(d)) * smooth(0.37, 0.42, p), side = this.tall ? 0 : j % 2 ? -1 : 1, dir = this.w; o.head.update(ctx, vis); o.body.update(ctx, vis);
      this.scans[LAYER_OF_NOTE[j]].forEach((u) => { u.value = damp(u.value, vis > 0.5 ? 1 : 0, 3, dt); });
      if (vis <= 0.001) return;
      const x = this.tall ? -this.vw * 0.42 : side > 0 ? this.vw * 0.15 : -this.vw * 0.43, y = this.tall ? -this.vh * 0.27 : 0.2 - d * 0.5; for (const [l, yy] of [[o.head, y + 0.14], [o.body, y - 0.1 - o.body.h / 2]]) { dir.set(l.left(x), yy, -7.6).applyMatrix4(c.matrixWorld); l.mesh.position.copy(dir); l.mesh.quaternion.copy(c.quaternion); }
      if (!this.tall && vis > lead) { // the leader: from the edge of the layer to the start of the caption
        lead = vis; const L = this.kb.layers[LAYER_OF_NOTE[j]][0]; L.updateMatrixWorld(); const A = this.v.set(side * 8.4, 0.15, 0.6).applyMatrix4(L.matrixWorld), B = dir.set(side > 0 ? x - 0.18 : x + Math.max(o.head.w, o.body.w) - o.head.pad * 2 + 0.1, y + 0.05, -7.6).applyMatrix4(c.matrixWorld);
        const P = this.leader.geometry.attributes.position; P.setXYZ(0, A.x, A.y, A.z); P.setXYZ(1, lerp(A.x, B.x, 0.55), B.y, lerp(A.z, B.z, 0.55)); P.setXYZ(2, B.x, B.y, B.z); P.needsUpdate = true;
        const Q = this.beads.geometry.attributes.position; Q.setXYZ(0, A.x, A.y, A.z); Q.setXYZ(1, B.x, B.y, B.z); Q.needsUpdate = true;
      }
    }); this.note = p > 0.4 && p < 0.74 ? clamp(Math.round(s), 0, n - 1) : -1;
    this.leader.material.uniforms.uOp.value = lead * 0.7; this.beads.material.uniforms.uOp.value = lead; this.beads.material.uniforms.uH.value = ctx.h; W.uScanX.value = ((t * 0.38) % 1) * 20 - 10;

    // the torch: where your pointer points, a beam from just behind your shoulder
    const torchOn = canHover && ctx.pointerSeen && !ctx.overUI && p > 0.12 ? 1 : 0; this.torchK = damp(this.torchK ?? 0, torchOn, 4, dt); this.torch.intensity = this.torchK * 9;
    this.ray.setFromCamera(ctx.ndc, c); this.plane.constant = -0.05; if (this.ray.ray.intersectPlane(this.plane, this.v)) this.torch.target.position.lerp(this.v, Math.min(1, dt * 8)); this.torch.position.copy(c.position).add(this.w.set(0.6, 0.8, 0).applyQuaternion(c.quaternion));

    // the word above the board, and the letters on their way up
    const wordOn = smooth(0.8, 0.88, p), live = this.letters.filter((l) => !l.dying), slot = this.tall ? 0.3 : 0.36, top = this.w.set(0, 0.55, -0.75).applyMatrix4(this.holder.matrixWorld);
    const right = this.v.setFromMatrixColumn(c.matrixWorld, 0).clone(), upv = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 1);
    live.forEach((L, j) => { L.slot = top.clone().addScaledVector(right, (j - (live.length - 1) / 2) * slot); });
    this.letters = this.letters.filter((L) => {
      L.age += dt; const m = L.m, u = m.material.uniforms; u.uTime.value = t; u.uC.value.copy(this.glow).multiplyScalar(2.2).addScalar(0.75); u.uWave.value = 1;
      if (L.dying) { L.dying += dt; L.pos.addScaledVector(upv, dt * 0.6); u.uOp.value = Math.max(0, 1 - L.dying * 1.4) * wordOn; m.scale.setScalar(slot * 1.35 * (1 + L.dying * 0.6)); if (Math.random() < 0.3) this.puff(L.pos, 1, 0.1, 0.3); }
      else {
        const k2 = clamp(L.age / 1.1), ek = 1 - Math.pow(1 - k2, 3); if (L.key < 0 || k2 >= 1) L.pos.lerp(L.slot, k2 >= 1 && L.key >= 0 ? 1 : Math.min(1, dt * 6)); else { L.pos.lerpVectors(L.from, L.slot, ek).addScaledVector(upv, Math.sin(k2 * Math.PI) * 0.35).addScaledVector(right, Math.sin(k2 * 9 + L.seed) * 0.05 * (1 - ek)); if (Math.random() < 0.7) this.puff(L.pos, 1, 0.04, 0.25); }
        u.uOp.value = wordOn * (L.key < 0 ? 1 : smooth(0, 0.25, k2)); m.scale.setScalar(slot * 1.35 * (L.key < 0 || k2 >= 1 ? 1 : lerp(0.35, 1, ek)) * (1 + 0.03 * Math.sin(t * 2 + L.seed)));
      }
      L.pos.addScaledVector(upv, Math.sin(t * 1.3 + L.seed) * 0.0008); m.position.copy(L.pos); m.quaternion.copy(c.quaternion); m.visible = u.uOp.value > 0.002;
      if (L.dying > 0.8) { this.scene.remove(m); m.material.dispose(); return false; } return true;
    });

    // SLAZYVERSE, for a moment: each letter rises out of its key as it is pressed, the word holds, then breaks up into bubbles
    const out = smooth(0.318, 0.35, p), bs = slot * 0.82, btop = new THREE.Vector3(0, 0.62, -0.6).applyMatrix4(this.holder.matrixWorld);
    B.forEach((b, j) => {
      const L = b.L, m = L.m, u = m.material.uniforms, q = clamp((p - b.at) / 0.035), e2 = 1 - Math.pow(1 - q, 3), at = btop.clone().addScaledVector(right, (j - (B.length - 1) / 2) * bs);
      this.keyPoint(b.key, L.from); L.pos.lerpVectors(L.from, at, e2).addScaledVector(upv, Math.sin(q * Math.PI) * 0.25 + out * out * 0.9).addScaledVector(right, Math.sin(j * 2.3 + t) * 0.06 * out);
      u.uOp.value = smooth(0, 0.15, q) * (1 - out); u.uTime.value = t; u.uWave.value = 1 + out * 3; const sw = (p - 0.296) / 0.022, shine = 1 + 1.4 * Math.exp(-Math.pow(j / (B.length - 1) - sw, 2) * 22); u.uC.value.copy(this.glow).multiplyScalar(2.2).addScalar(0.85).multiplyScalar(shine);   // a light runs along the word while it holds
      m.scale.setScalar(bs * 1.35 * lerp(0.35, 1, e2) * (1 + out * 0.6)); m.position.copy(L.pos); m.quaternion.copy(c.quaternion); m.visible = u.uOp.value > 0.002;
      if (m.visible && ((q > 0 && q < 1) || out > 0) && Math.random() < 0.45) this.puff(L.pos, 1, out > 0 ? 0.14 : 0.04, 0.28);
    });

    // the bubbles: rise, wobble, and are gone
    let any = false; for (let j = 0; j < this.bN; j++) { if (this.bLife[j] <= 0) continue; any = true; this.bLife[j] -= dt; const o = j * 3; this.bVel[o + 1] += dt * 0.25; this.bVel[o] *= 1 - dt * 1.5; this.bVel[o + 2] *= 1 - dt * 1.5; this.bPos[o] += (this.bVel[o] + Math.sin(t * 6 + j) * 0.04) * dt; this.bPos[o + 1] += this.bVel[o + 1] * dt; this.bPos[o + 2] += this.bVel[o + 2] * dt; if (this.bLife[j] <= 0) this.bSize[j] = 0; }
    if (any) { this.puffs.geometry.attributes.position.needsUpdate = true; this.puffs.geometry.attributes.aS.needsUpdate = true; } this.puffs.visible = any; this.puffs.material.uniforms.uH.value = ctx.h;

    if (p > 0.05 && p < 0.96) ctx.visitors?.update(ctx, this.scene, c, 0.5); ctx.octopuses?.update(ctx, this.scene, c, 'build', Math.max(2.2, this.focus ?? 6), smooth(0.1, 0.2, p) * smooth(1, 0.93, p)); this.hot = false; if (canHover && this.live) { this.ray.setFromCamera(ctx.ndc, c); this.hot = this.ray.intersectObjects(this.kb.caps.children, false).length > 0; }
    this.aperture = lerp(this.tall ? 0.03 : 0.06, 0.010, smooth(0.12, 0.32, p)); this.focus = p < 0.3 ? lerp(2.75, 6.3, smooth(0.14, 0.3, p)) : c.position.length() - 0.1;
  }
  render(ctx, stage, target) { const g = ctx.gl; g.shadowMap.enabled = true; if (this.slowShadow) { this.key.shadow.autoUpdate = false; this.key.shadow.needsUpdate = ctx.frame % 2 === 0 || !this.key.shadow.map; } stage.world(g, this.scene, this.cam, target, { focus: this.focus, aperture: this.aperture, max: 0.016, text: true }); g.shadowMap.enabled = false; }
}
