import * as THREE from 'three';
import { bakedMaterial } from '../objects/baked.js';
import { detail } from '../core/lod.js';
import { Label } from '../objects/label.js';
import { Motes } from '../objects/motes.js';
import { rt } from '../core/pass.js';
import { common } from '../core/glsl.js';
import { ink, onScreen } from '../core/ink.js';
import { clamp, smooth, lerp, damp } from '../core/math.js';

const A0 = 0.2, A1 = 0.84; // scroll range spent travelling from the first year to the last
const N = 32, L = 4, FLOOR = -1.3, EVERY = 3, RIPPLES = 10, STREAKS = 900; // arches, metres between them, a milestone every third arch
const ERA = ['#8cc4ff', '#6fe6d6', '#ffb36b', '#ffd98c', '#e9a6ff', '#9fe08a']; // each year has its own light

/** Your story as a journey through time down a flooded tunnel. Between the years you travel fast: the arches smear into streaks and
 *  light rushes past along the walls, while one great counter rolls the year forward like an odometer. Arriving at a year, its arch
 *  lights in its own colour, a pulse runs round the ring and a wave of light runs on down the tunnel ahead. The floor is water:
 *  your pointer sends ripples through the reflections, a press drops a stone in, and now and then a drip falls from the roof. */
export class Timeline {
  constructor(A, items, q) {
    this.items = items; this.cam = new THREE.PerspectiveCamera(52, 1, 0.1, 70); this.scene = new THREE.Scene(); this.world = new THREE.Group(); this.scene.add(this.world);
    this.arch = { value: Array.from({ length: N }, () => new THREE.Color(0, 0, 0)) }; this.run = { value: Array.from({ length: N }, () => 99) }; this.uWarp = { value: 0 };
    this.mat = bakedMaterial(A, { map: A.tunnelLight, limits: [0.8, 3.0, 0.8], vertex: 'attribute float aI;varying float vI;', instanced: true, lights: { uArch: this.arch }, fog: 0.028, fogColor: '#030506' });
    const g = new THREE.InstancedBufferGeometry(); g.index = A.tunnel.index; for (const k of ['position', 'normal', 'uv', 'color']) g.setAttribute(k, A.tunnel.attributes[k]); this.rings = g; g.userData.lods = A.tunnel.userData.lods; g.setAttribute('aI', new THREE.InstancedBufferAttribute(Float32Array.from({ length: N }, (_, i) => i), 1)); g.instanceCount = N;
    const shell = new THREE.Mesh(g, this.mat); shell.frustumCulled = false; this.world.add(shell);

    // the light tubes: they smear into streaks as you travel, and a pulse runs round a ring when you arrive at its year
    const pts = []; for (let i = 0; i <= 80; i++) { const a = ((-34 + (248 * i) / 80) * Math.PI) / 180; pts.push(new THREE.Vector3(Math.cos(a) * 2.14 * 1.06, Math.sin(a) * 2.14, 0)); }
    const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.026, 8), ig = new THREE.InstancedBufferGeometry(); ig.index = tg.index; ig.setAttribute('position', tg.attributes.position); ig.setAttribute('uv', tg.attributes.uv); ig.setAttribute('aI', g.attributes.aI); ig.instanceCount = N;
    this.tubes = new THREE.Mesh(ig, new THREE.ShaderMaterial({
      uniforms: { uArch: this.arch, uRun: this.run, uWarp: this.uWarp },
      vertexShader: `attribute float aI;uniform vec3 uArch[${N}];uniform float uRun[${N}],uWarp;varying vec3 vC;varying float vZ,vU,vR;
        void main(){int i=int(aI+.5);vC=uArch[i];vR=uRun[i];vU=uv.x;vec3 p=position;p.z*=1.+uWarp*24.;vec4 m=modelViewMatrix*vec4(p.xy,p.z-aI*${L}.,1.);vZ=-m.z;gl_Position=projectionMatrix*m;}`,
      fragmentShader: `varying vec3 vC;varying float vZ,vU,vR;uniform float uWarp;
        void main(){float s=min(vU,1.-vU)*2.,pulse=exp(-pow((s-vR*1.3)*9.,2.))*exp(-vR*.9)*step(0.,vR)*3.5;                 // from both feet of the ring up to the crown
          gl_FragColor=vec4(vC*(3.4+pulse)*exp(-vZ*.030)*(1.-uWarp*.35)+vec3(.010,.011,.012),1.);}`,
    })); this.tubes.frustumCulled = false; this.world.add(this.tubes);

    // light rushing past along the walls while you travel
    const sa = new Float32Array(STREAKS * 2 * 4), se = new Float32Array(STREAKS * 2), R = (s) => { const x = Math.sin(s * 127.1) * 43758.5; return x - Math.floor(x); };
    for (let i = 0; i < STREAKS; i++) { const a = (-40 + R(i + 1) * 260) * (Math.PI / 180), r = 1.55 + R(i + 2) * 0.5, z = R(i + 3) * 60, c = R(i + 4); for (let e = 0; e < 2; e++) { sa.set([a, r, z, c], (i * 2 + e) * 4); se[i * 2 + e] = e; } }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(STREAKS * 2 * 3), 3)); sg.setAttribute('aS', new THREE.BufferAttribute(sa, 4)); sg.setAttribute('aE', new THREE.BufferAttribute(se, 1));
    this.streaks = new THREE.LineSegments(sg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uWarp: this.uWarp, uZ: { value: 0 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() } },
      vertexShader: `attribute vec4 aS;attribute float aE;uniform float uWarp,uZ;varying float vA;varying float vC;
        void main(){float z=uZ+4.-mod(uZ+4.-aS.z,60.);z-=aE*(.4+uWarp*7.)*(.5+aS.w);vec3 p=vec3(cos(aS.x)*aS.y*1.06,sin(aS.x)*aS.y,z);
          vA=(1.-aE)*.6*smoothstep(.04,.4,uWarp)*smoothstep(-55.,-20.,z-uZ)*smoothstep(3.,-1.,z-uZ);vC=aS.w;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader: 'uniform vec3 uA,uB;varying float vA;varying float vC;void main(){gl_FragColor=vec4(mix(uA,uB,step(.7,vC))*vA*1.6,1.);}',
    })); this.streaks.frustumCulled = false; this.world.add(this.streaks);
    this.motes = new Motes(Math.round(q.motes * 0.7), [4, 3, 12]); this.world.add(this.motes.mesh);

    // the milestones: a title and a few lines in the road; the year itself is the counter
    const years = items.map((it) => it.year), numeric = years.every((y) => /^\d+$/.test(y) && y.length === years[0].length); this.numeric = numeric; this.years = years.map(Number);
    this.marks = items.map((it, i) => { const m = { z: -(2 + i * EVERY) * L + 0.4, year: new Label({ gain: 1, weight: 400, pad: 0.2 }), title: new Label({ gain: 1, pad: 0.4 }), text: new Label({ gain: 0.82, leading: 1.5, pad: 1 }) }; this.world.add(m.title.mesh, m.text.mesh); if (!numeric) this.world.add(m.year.mesh); return m; });
    const dc = document.createElement('canvas'); dc.width = 10 * 128; dc.height = 176; const dg = dc.getContext('2d'); dg.fillStyle = '#fff'; dg.textAlign = 'center'; dg.textBaseline = 'middle'; dg.font = '400 150px "Kode Mono", monospace';
    for (let d = 0; d < 10; d++) dg.fillText(String(d), d * 128 + 64, 92);
    const dt = new THREE.CanvasTexture(dc); dt.anisotropy = 8; this.digitGeo = new THREE.PlaneGeometry(1, 1);
    this.digits = numeric ? [...years[0]].map(() => { const m = new THREE.Mesh(this.digitGeo, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { t: { value: dt }, uV: { value: 0 }, uBlur: { value: 0 }, uOp: { value: 0 }, uC: { value: new THREE.Color(1, 1, 1) }, uGlow: { value: new THREE.Color() }, uScreen: onScreen },
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 vUv;uniform sampler2D t;uniform float uV,uBlur,uOp;uniform vec3 uC,uGlow;${ink}
        float glyph(float d,vec2 u,float lod){if(u.y<0.||u.y>1.)return 0.;return texture2D(t,vec2((mod(d,10.)+u.x)/10.,u.y),lod).a;}
        void main(){float d=floor(uV+1e-4),f=uV-d,a=0.,h=0.;for(int i=0;i<7;i++){float o=(float(i)-3.)/3.*uBlur*.22,ff=f+o;a+=glyph(d,vec2(vUv.x,vUv.y-ff),0.)+glyph(d+1.,vec2(vUv.x,vUv.y+1.-ff),0.);h+=glyph(d,vec2(vUv.x,vUv.y-ff),3.)+glyph(d+1.,vec2(vUv.x,vUv.y+1.-ff),3.);}   // rolling, it blurs
          a/=7.;h/=7.;float win=smoothstep(0.,.16,vUv.y)*smoothstep(1.,.84,vUv.y);gl_FragColor=vec4(ink((uC*a*1.1+uGlow*h*.9)*uOp*win),1.);}` }));
      m.frustumCulled = false; m.layers.set(1); m.renderOrder = 20; this.scene.add(m); return m; }) : [];

    // the water
    this.refl = rt(1, 1, { depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const fg = new THREE.PlaneGeometry(6, N * L + 20); fg.rotateX(-Math.PI / 2); fg.translate(0, FLOOR, (-N * L) / 2 + 6);
    this.rip = { value: Array.from({ length: RIPPLES }, () => new THREE.Vector4(0, 0, -99, 0)) }; this.ripNext = 0;
    this.floor = new THREE.Mesh(fg, new THREE.ShaderMaterial({
      uniforms: { tR: { value: this.refl.texture }, tNoise: { value: A.noise }, uRes: { value: new THREE.Vector2() }, uCam: { value: new THREE.Vector3() }, uLit: { value: new THREE.Color() }, uRip: this.rip, uTime: { value: 0 }, uWarp: this.uWarp },
      vertexShader: `varying vec3 vW;void main(){vW=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 vW;uniform sampler2D tR,tNoise;uniform vec2 uRes;uniform vec3 uCam,uLit;uniform vec4 uRip[${RIPPLES}];uniform float uTime,uWarp;${common}
        void main(){vec2 uv=gl_FragCoord.xy/uRes;vec3 V=normalize(uCam-vW);float dist=length(uCam-vW);vec4 a=texture2D(tNoise,vW.xz*.16),b=texture2D(tNoise,vW.xz*1.1);
          float pool=smoothstep(.47,.60,a.x*.75+a.y*.30),F=.02+.98*pow(1.-sat(V.y),5.);vec2 n=(b.xy-.5)*mix(.055,.004,pool)/(1.+dist*.12);
          vec2 rn=vec2(0.);float crest=0.;for(int i=0;i<${RIPPLES};i++){vec4 r=uRip[i];float age=uTime-r.z;if(age<0.||age>4.)continue;vec2 dv=vW.xz-r.xy;float d=length(dv),fr=d-age*.9;
            float w=sin(fr*26.)*exp(-fr*fr*7.)*exp(-age*1.1)*r.w*smoothstep(0.,.08,age);rn+=dv/max(d,.001)*w;crest+=max(w,0.);}                // rings spreading through the reflections
          n+=rn*.045/(1.+dist*.08);n.y-=uWarp*.03;
          vec3 r=textureLod(tR,uv+n*vec2(1.,2.2),mix(3.4,.4,max(pool,smoothstep(.05,.3,length(rn))))).rgb;vec3 c=vec3(.014,.0145,.015)*(.5+b.z)*(.4+uLit*1.2)*exp(-dist*.05)+r*mix(.20+F*.5,.50+F*.5,max(pool,.6*smoothstep(.0,.2,length(rn))));
          c+=uLit*crest*.05;gl_FragColor=vec4(c*exp(-dist*.012),1.);}`,
    })); this.floor.frustumCulled = false; this.scene.add(this.floor);
    // a soft shadow behind the words, so they read against any light
    this.shade = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { uOp: { value: 0 } }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 vUv;uniform float uOp;void main(){vec2 q=abs(vUv*2.-1.);float a=smoothstep(1.,.3,q.x)*smoothstep(1.,.25,q.y);gl_FragColor=vec4(vec3(.004,.007,.009),a*uOp);}' })); this.shade.renderOrder = 998; this.scene.add(this.shade);
    this.ray = new THREE.Raycaster(); this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -FLOOR); this.hit = new THREE.Vector3(); this.lastRip = new THREE.Vector3(99, 0, 99); this.nextDrip = 1;
    this.warm = new THREE.Color(1, 0.66, 0.36); this.cool = new THREE.Color(0.5, 0.8, 1); this.era = items.map((_, i) => new THREE.Color(ERA[i % ERA.length])); this.eraNow = new THREE.Color(); this.arrived = -1; this.cascade = -99;
  }

  layout(ctx) {
    const tall = (this.tall = ctx.aspect < 0.95); this.cam.aspect = ctx.aspect; this.cam.fov = this.baseFov = tall ? 66 : 50; this.cam.updateProjectionMatrix(); const vh = 2 * Math.tan((this.cam.fov * Math.PI) / 360) * 4.2, px = ctx.H / vh, vw = vh * ctx.aspect;
    this.marks.forEach((m, i) => { const it = this.items[i], lim = (this.lim = Math.min(3.4, vw * 0.82)), ll = Math.max(...it.text.map((l) => l.length)) * 0.6; m.year.set([it.year], Math.min(tall ? 0.6 : 0.7, lim / (it.year.length * 0.6)), px * 1.3); const u = ctx.css / vh; m.te = Math.min(Math.max(tall ? 0.16 : 0.135, 15 / u), lim / (it.title.length * 0.6)); m.xe = Math.min(Math.max(tall ? 0.1 : 0.084, 11.5 / u), lim / ll); m.title.set([it.title.toUpperCase()], m.te, px * 1.3); m.text.set(it.text, m.xe, px * 1.4); });
    this.em = Math.min(tall ? 0.6 : 0.7, this.lim / (this.years.length ? String(this.years[0]).length * 0.6 : 2.4));
  }

  /** A ripple in the floor's water at a world point. */
  ripple(x, z, power, time) { this.rip.value[this.ripNext].set(x, z, time, power); this.ripNext = (this.ripNext + 1) % RIPPLES; }
  /** A press: a stone dropped into the water where you point. */
  poke(ndc, time) { this.ray.setFromCamera(ndc, this.cam); if (this.ray.ray.intersectPlane(this.plane, this.hit)) { this.ripple(this.hit.x, this.hit.z, 1.6, time); this.ripple(this.hit.x, this.hit.z, 0.8, time + 0.18); } }

  /** p: 0..1 through the section. */
  update(ctx, { p }) {
    const t = ctx.time, dt = ctx.dt, c = this.cam, n = this.items.length, s = clamp((p - A0) / (A1 - A0)) * (n - 1), i = Math.round(s), f = s - i, at = i + (Math.sign(f) * Math.pow(Math.abs(f) * 2, this.tall ? 3.4 : 2.7)) / 2; this.near = i;
    const stop = (k) => -(2 + k * EVERY) * L + 4.6, z = p < A0 ? lerp(5, stop(0), smooth(0, A0, p)) : p > A1 ? lerp(stop(n - 1), stop(n - 1) - 9, smooth(A1, 1, p) ** 1.5) : lerp(stop(0), stop(n - 1), at / Math.max(1, n - 1));
    // travelling fast is travelling through time: the arches smear, light rushes along the walls, the view opens a little
    const speed = this.lastZ === undefined ? 0 : Math.abs(z - this.lastZ) / Math.max(dt, 1e-3); this.lastZ = z; this.warp = damp(this.warp ?? 0, ctx.calm ? 0 : clamp((speed - 1.2) / 14), speed > (this.warpV ?? 0) ? 5 : 2.2, dt); this.warpV = speed; this.uWarp.value = this.warp;
    c.fov = (this.baseFov ?? 50) + this.warp * 7; c.updateProjectionMatrix();
    c.position.set(ctx.soft.x * 0.35 + Math.sin(z * 0.2) * 0.12, -0.12 + ctx.soft.y * 0.15, z); c.lookAt(ctx.soft.x * 0.5, -0.02, z - 6); c.updateMatrixWorld();

    // arriving at a year: its arch takes the year's colour, a pulse runs round the ring, and a wave of light runs on ahead
    const here = Math.abs(f) < 0.12 && p > A0 * 0.8 ? i : -1; if (here >= 0 && here !== this.arrived) { this.arrived = here; this.cascade = t; } if (here < 0 && Math.abs(f) > 0.3) this.arrived = -1;
    const mk = (k) => k >= 2 && (k - 2) % EVERY === 0 && (k - 2) / EVERY < n, ei = (k) => (k - 2) / EVERY; this.eraNow.copy(this.era[clamp(Math.round(at), 0, n - 1)]);
    this.floor.material.uniforms.uLit.value.setRGB(0, 0, 0); const home = 2 + (this.arrived >= 0 ? this.arrived : -99) * EVERY;
    this.arch.value.forEach((col, k) => {
      const d = -k * L - z, on = smooth(-15, -10.5, d), m = mk(k), strike = on > 0 && on < 1 ? (Math.sin(t * 41 + k * 7) > -0.3 ? 1 : 0.25) : 1;
      const wave = k >= home ? Math.exp(-Math.pow((t - this.cascade - (k - home) * 0.07) * 5, 2)) * 0.55 : 0;
      col.copy(m ? this.era[ei(k)] : this.cool).lerp(this.eraNow, m ? 0 : 0.12).multiplyScalar(on * strike * (m ? 1.25 : 0.5) + wave * on); if (Math.abs(d) < 8) this.floor.material.uniforms.uLit.value.add(col);
      this.run.value[k] = k === home ? t - this.cascade : 99;
    });
    this.marks.forEach((m, k) => { const d = m.z - z, vis = smooth(-13.5, -8, d) * smooth(-1.0, -2.2, d); const x = this.tall ? -this.lim / 2 : -1.55; m.year.mesh.position.set(m.year.left(x), 0.42, m.z); const low = -0.02 - Math.max(0, (m.te ?? 0.135) - 0.135) * 0.8; m.title.mesh.position.set(m.title.left(x + 0.02), low, m.z); m.text.mesh.position.set(m.text.left(x + 0.03), low - m.te * 0.89 - m.text.h / 2 + m.text.pad * (0.35 + 0.02 / m.xe), m.z); m.year.update(ctx, vis); m.title.update(ctx, vis); m.text.update(ctx, vis); });

    // the year counter: it rolls forward as you travel, the digits carrying over like an odometer
    if (this.digits.length) {
      const k0 = clamp(Math.floor(at), 0, n - 1), k1 = clamp(k0 + 1, 0, n - 1), Y = lerp(this.years[k0], this.years[k1], smooth(0.18, 0.82, clamp(at - k0))), em = this.em ?? 0.7, D = 4.6, show = smooth(A0 * 0.35, A0 * 0.9, p) * (1 - smooth(A1 + 0.04, A1 + 0.12, p));
      const x0 = this.tall ? -this.lim / 2 : -1.55, wd = em * 0.6, v = new THREE.Vector3();
      this.digits.forEach((m, j) => {
        const pw = 10 ** (this.digits.length - 1 - j), val = pw === 1 ? Y : Math.floor(Y / pw) + Math.max(0, (Y % pw) - (pw - 1)), u = m.material.uniforms, was = u.uV.value;
        u.uV.value = val; u.uBlur.value = damp(u.uBlur.value, clamp(Math.abs(val - was) / Math.max(dt, 1e-3) * 0.35), 8, dt); u.uOp.value = show; u.uGlow.value.copy(this.eraNow).multiplyScalar(0.5 + this.warp * 0.8);
        m.scale.set(wd * 1.02, em * 1.25, 1); v.set(x0 + wd * (j + 0.5), 0.47, -D).applyMatrix4(c.matrixWorld); m.position.copy(v); m.quaternion.copy(c.quaternion);
      });
    }

    // the water: your pointer makes ripples, and now and then a drip falls from the roof
    const W = this.floor.material.uniforms; W.uTime.value = t;
    if (ctx.pointerSeen && !ctx.overUI && p > 0.05 && p < 0.97) { this.ray.setFromCamera(ctx.ndc, c); if (this.ray.ray.intersectPlane(this.plane, this.hit) && this.hit.distanceTo(this.lastRip) > 0.35 && t - (this.ripAt ?? 0) > 0.12) { this.ripple(this.hit.x, this.hit.z, 0.55, t); this.lastRip.copy(this.hit); this.ripAt = t; } }
    if (t > this.nextDrip && !ctx.calm) { this.ripple((Math.random() - 0.5) * 1.6, z - 2.5 - Math.random() * 7, 0.7, t); this.nextDrip = t + 0.7 + Math.random() * 1.6; }
    const su = this.streaks.material.uniforms; su.uZ.value = z; su.uA.value.copy(this.cool).lerp(this.eraNow, 0.4); su.uB.value.copy(this.eraNow); { const m = this.marks[i], U = this.shade.material.uniforms, on = clamp(1 - Math.abs(f) * 3.2) * smooth(A0 * 0.5, A0, p) * (1 - smooth(A1 + 0.02, A1 + 0.1, p)); U.uOp.value = on * 0.62; this.shade.visible = on > 0.01; const w = Math.max(m.title.w, m.text.w) + 0.5, x = (this.tall ? -this.lim / 2 : -1.55) - 0.45; this.shade.scale.set(w, m.te + m.text.h + 1.15, 1); this.shade.position.set(x + w / 2, m.text.mesh.position.y + 0.45, m.z - 0.02); }
    this.motes.mesh.position.z = z - 4; this.motes.update(ctx, t * 0.01, 4.4); this.mat.uniforms.uTime.value = t; this.mat.uniforms.uCheap.value = this.mat.uniforms.uLite.value = ctx.lite; detail(this.rings, ctx.lite);
  }
  render(ctx, stage, target) {
    const { gl } = ctx, k = [1, 2, 2, 3][ctx.lite], w = ctx.w >> k, h = ctx.h >> k; if (this.refl.width !== w || this.refl.height !== h) this.refl.setSize(w, h);
    this.floor.visible = false; this.digits.forEach((m) => { m.visible = false; }); const sv = this.shade.visible; this.shade.visible = false; this.world.scale.y = -1; this.world.position.y = 2 * FLOOR; this.world.updateMatrixWorld(true); gl.setRenderTarget(this.refl); gl.clear(); this.cam.layers.enable(1); gl.render(this.scene, this.cam); this.cam.layers.set(0);
    this.world.scale.y = 1; this.world.position.y = 0; this.world.updateMatrixWorld(true); this.floor.visible = true; this.shade.visible = sv; this.digits.forEach((m) => { m.visible = true; }); const u = this.floor.material.uniforms; u.uRes.value.set(ctx.w, ctx.h); u.uCam.value.copy(this.cam.position);
    stage.world(gl, this.scene, this.cam, target, { focus: 4.4, aperture: 0.022, max: 0.009, text: true });
  }
}
