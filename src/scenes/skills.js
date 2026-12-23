import * as THREE from 'three';
import { Backdrop } from '../objects/backdrop.js';
import { Motes } from '../objects/motes.js';
import { School } from '../objects/school.js';
import { Label } from '../objects/label.js';
import { ceiling } from '../objects/water.js';
import { clamp, smooth, lerp, damp } from '../core/math.js';


/** Skills: living lights in deep water, joined into constellations. Each group drifts past as you sink. */
export class Skills {
  constructor(A, groups, q) {
    this.groups = groups; this.cam = new THREE.PerspectiveCamera(34, 1, 0.3, 60); this.scene = new THREE.Scene();
    this.bg = new Backdrop({ a: '#0f4a55', b: '#101c4a', rays: 1.5, from: [0.06, 1.05] }); this.motes = new Motes(q.motes * 1.4, [16, 12, 14]); this.school = new School(A, q.fish, { spread: [3.2, 1.1, 1.8] }); this.school.u.uWater.value.setRGB(0.006, 0.03, 0.04); this.school.u.uFog.value = 0.06;
    this.ceil = ceiling(A, 4.4); this.scene.add(this.bg.mesh, this.ceil, this.school.mesh, this.motes.mesh);
    const pos = [], aux = [], line = [], lt = []; this.nodes = []; const rnd = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5; return s - Math.floor(s); };
    groups.forEach((g, gi) => {
      const n = g.items.length, side = gi % 2 ? -1 : 1, pts = g.items.map((name, i) => {
        const a = (i / n) * Math.PI * 2 + gi * 1.1, r = 1.25 + rnd(i + gi * 9, 1) * 0.75, v = new THREE.Vector3(Math.cos(a) * r * 1.65, Math.sin(a) * r * 0.92, (rnd(i + gi * 9, 2) - 0.5) * 2.2);
        const node = { name, gi, i, home: v, at: new THREE.Vector3(), heat: 0, label: new Label({ gain: 0.9, pad: 0.5 }) }; this.nodes.push(node); this.scene.add(node.label.mesh); return v;
      });
      // each light is a tiny swarm
      pts.forEach((v, i) => { const id = this.nodes.length - n + i; for (let k = 0; k < 90; k++) { const th = rnd(k + i * 99, 3) * 6.283, ph = Math.acos(rnd(k + i * 99, 4) * 2 - 1), r = 0.012 + 0.20 * rnd(k + i * 99, 5) ** 2.6; pos.push(Math.sin(ph) * Math.cos(th) * r, Math.cos(ph) * r, Math.sin(ph) * Math.sin(th) * r); aux.push(id, k ? rnd(k, 6) : -1, rnd(k + i, 7)); } });
      for (let i = 0; i < n; i++) for (const j of [(i + 1) % n, i % 3 === 0 ? (i + 2) % n : -1]) { if (j < 0 || j === i) continue; const A0 = this.nodes[this.nodes.length - n + i], B0 = this.nodes[this.nodes.length - n + j]; (A0.near ??= []).push(B0); (B0.near ??= []).push(A0); for (let k = 0; k < 28; k++) for (const e of [0, 1]) { line.push(this.nodes.length - n + i, this.nodes.length - n + j, (k + e) / 28); lt.push(rnd(i * 7 + j, 8)); } }
      g.title3d = new Label({ gain: 0.82, weight: 400, align: 'center' }); g.side = side; this.scene.add(g.title3d.mesh);
    });
    const M = (this.max = this.nodes.length); this.uNode = { value: Array.from({ length: M }, () => new THREE.Vector4(0, -99, 0, 0)) };
    this.uOn = { value: new Float32Array(M) }; const shared = (this.u = { uNode: this.uNode, uOn: this.uOn, uTime: { value: 0 }, uH: { value: 1000 }, uFocus: { value: 8 } });
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); pg.setAttribute('aX', new THREE.Float32BufferAttribute(aux, 3));
    this.lights = new THREE.Points(pg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: shared,
      vertexShader: `attribute vec3 aX;uniform vec4 uNode[${M}];uniform float uOn[${M}];uniform float uTime,uH,uFocus;varying vec3 vC;varying float vB;
        void main(){vec4 n=uNode[int(aX.x+.5)];float on=uOn[int(aX.x+.5)];float t=uTime*(.3+aX.z*.5),a=t+aX.z*6.28;vec3 q=position*(1.+.8*n.w);q.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*q.xz;q.y+=sin(t*1.7+aX.z*9.)*.02;
          vec4 m=modelViewMatrix*vec4(n.xyz+q,1.);float z=-m.z,core=step(aX.y,-.5);float size=mix(.0016+.0026*aX.y*aX.y,.013,core),blur=abs(z-uFocus)/z*.016;
          vC=mix(vec3(.35,.80,.92),vec3(.85,1.,1.),core)*mix(.35+.65*aX.z,1.5,core)*(.55+1.6*n.w)*pow(size/(size+blur),1.4)*smoothstep(17.,10.,z)*(.75+.25*sin(uTime*(1.+aX.z*2.)+aX.x*2.))*on*(1.+core*(1.-on)*3.);vB=core;gl_PointSize=uH*(size+blur)*(8./z);gl_Position=projectionMatrix*m;}`,
      fragmentShader: `varying vec3 vC;varying float vB;void main(){float r=length(gl_PointCoord*2.-1.);if(r>1.)discard;float d=mix(smoothstep(1.,.55,r),exp(-r*r*6.)*1.6+.18*(1.-r),vB);gl_FragColor=vec4(vC*d,1.);}`,
    }));
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(line, 3)); lg.setAttribute('aR', new THREE.Float32BufferAttribute(lt, 1));
    this.lines = new THREE.LineSegments(lg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: shared,
      vertexShader: `attribute float aR;uniform vec4 uNode[${M}];uniform float uOn[${M}];uniform float uTime;varying float vK;varying vec3 vC;
        void main(){vec4 a=uNode[int(position.x+.5)],b=uNode[int(position.y+.5)];float k=position.z,oa=uOn[int(position.x+.5)],ob=uOn[int(position.y+.5)],grow=step(.98,oa)*ob;vK=k-grow;vec3 p=mix(a.xyz,b.xyz,k);float s=sin(k*3.14159);p+=vec3(.05*sin(uTime*.6+aR*9.+k*4.),-.14+.05*sin(uTime*.5+aR*7.),.10*cos(uTime*.4+aR*5.))*s;
          vec4 m=modelViewMatrix*vec4(p,1.);float f=fract(uTime*.11+aR)-k;float heat=mix(a.w,b.w,k);float ha=fract(uTime*.9)-k,hb=fract(uTime*.9)-(1.-k),run=exp(-ha*ha*220.)*smoothstep(.75,.95,a.w)+exp(-hb*hb*220.)*smoothstep(.75,.95,b.w);   // the star you point at sends light down its lines
          vC=vec3(.28,.62,.72)*(.085+.5*heat+.9*exp(-f*f*260.)+run*2.2)*smoothstep(17.,9.,-m.z);gl_Position=projectionMatrix*m;}`,
      fragmentShader: `varying vec3 vC;varying float vK;void main(){if(vK>0.)discard;gl_FragColor=vec4(vC*(1.+4.*exp(vK*60.)),1.);}`,
    }));
    this.lights.frustumCulled = this.lines.frustumCulled = false; this.scene.add(this.lines, this.lights); this.v = new THREE.Vector3(); this.group = 0;
    // every skill is a little system: two thin rings orbiting its light, opening up and spinning faster when you point at it
    const ra = []; for (let k = 0; k < M; k++) for (let ring = 0; ring < 2; ring++) for (let j = 0; j < 64; j++) for (const e of [0, 1]) ra.push(k, ring, (j + e) / 64);
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(ra, 3));
    this.rings = new THREE.LineSegments(rg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: shared,
      vertexShader: `uniform vec4 uNode[${M}];uniform float uOn[${M}];uniform float uTime;varying float vA;
        void main(){int id=int(position.x+.5);vec4 n=uNode[id];float on=uOn[id],ring=position.y,a=position.z*6.2831853,h=fract(sin(position.x*91.7+ring*13.1)*4375.5);
          float r=(.13+ring*.07)*(.35+.65*on)*(1.+n.w*.9),spin=uTime*(.25+ring*.18+h*.2)*(1.+n.w*2.5)*(ring>.5?-1.:1.);vec3 p=vec3(cos(a)*r,sin(a)*r*.32,sin(a)*r);
          float tx=.9+h*1.4+ring*1.1,ty=spin;p.yz=mat2(cos(tx),-sin(tx),sin(tx),cos(tx))*p.yz;p.xz=mat2(cos(ty),-sin(ty),sin(ty),cos(ty))*p.xz;
          vec4 m=modelViewMatrix*vec4(n.xyz+p,1.);float bead=pow(.5+.5*cos(a*2.-uTime*(1.5+ring)),24.);vA=on*(.10+.5*n.w+bead*(.3+.8*n.w))*smoothstep(17.,9.,-m.z);gl_Position=projectionMatrix*m;}`,
      fragmentShader: 'varying float vA;void main(){gl_FragColor=vec4(vec3(.45,.85,1.)*vA,1.);}' }));
    this.rings.frustumCulled = false; this.scene.add(this.rings);
    // a press: a ring of light runs out through the water from where you pressed
    this.ripple = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { uAge: { value: 9 } },
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 vUv;uniform float uAge;void main(){float r=length(vUv-.5)*2.,R=min(uAge*.9,1.),w=exp(-pow((r-R)*22.,2.))+exp(-pow((r-R*.72)*30.,2.))*.4;gl_FragColor=vec4(vec3(.5,.9,1.)*w*exp(-uAge*1.6)*smoothstep(1.,.92,r),1.);}' }));
    this.ripple.frustumCulled = false; this.ripple.renderOrder = 9; this.scene.add(this.ripple);
    // a line of light drawn out under each group's name
    groups.forEach((g) => { g.rule = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uOp: { value: 0 } },
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 vUv;uniform float uOp;void main(){float e=max(1.-abs(vUv.x-.5)*2.,0.);gl_FragColor=vec4(vec3(.5,.9,1.)*pow(e,1.5)*exp(-pow((vUv.y-.5)*6.,2.))*uOp,1.);}' })); this.scene.add(g.rule); });
  }
  layout(ctx) {
    const tall = (this.tall = ctx.aspect < 0.95); this.cam.aspect = ctx.aspect; this.cam.fov = tall ? 52 : 34; this.cam.updateProjectionMatrix(); const vh = 2 * Math.tan((this.cam.fov * Math.PI) / 360) * 8, vw = vh * ctx.aspect, px = ctx.H / vh;
    this.sx = tall ? Math.min(1, vw / 7.4) : 1; this.sy = tall ? 1.15 : 1; this.step = tall ? 8.4 : 5.2; // distance between groups on the way down
    const em = Math.max(tall ? 0.142 : 0.13, 11.5 / (ctx.css / vh)); this.nodes.forEach((n) => { const mine = this.groups[n.gi].items.length, gap = Math.min(0.9, 4.25 / Math.max(1, mine - 1)); n.zig = [((n.i + n.gi) % 2 ? 1 : -1) * (0.72 + 0.42 * Math.abs(Math.sin(n.i * 2.4 + n.gi))) * Math.min(1, vw / 3.6), 2.12 - n.i * gap]; n.label.set([n.name.toUpperCase()], em, px * 1.25); }); this.groups.forEach((g) => g.title3d.set([g.name.toUpperCase()], Math.min(tall ? 0.4 : 0.46, (vw * 0.8) / (g.name.length * 0.6)), px));
  }
  /** A press: a ring of light through the water, and the star you pressed flares. Returns true if it was a star. */
  poke(ndc) { const t = this.u.uTime.value, at = this.best ? this.best.at : (this.ray ??= new THREE.Raycaster(), this.ray.setFromCamera(ndc, this.cam), this.ray.ray.at(8, this.v)); this.ripple.position.copy(at); this.ripple.scale.setScalar(3.2); this.rippleAt = t; if (this.best) this.best.kick = 1.6; return !!this.best; }

  /** p: 0..1 through the section. */
  update(ctx, { p, canHover }) {
    const t = ctx.time, c = this.cam, STEP = this.step, n = this.groups.length, s = clamp((p - 0.16) / 0.7) * (n - 1), i = Math.round(s), f = s - i, dwell = i + (Math.sign(f) * Math.pow(Math.abs(f) * 2, this.tall ? 3 : 2)) / 2, y0 = lerp(2.4, 0, smooth(0, 0.16, p)) - dwell * STEP - smooth(0.88, 1, p) * 1.6;
    this.group = i; c.position.set(ctx.soft.x * 0.7 + Math.sin(t * 0.1) * 0.2, y0 + ctx.soft.y * 0.4, 8); c.lookAt(ctx.soft.x * 0.2, y0 + lerp(0.9, 0, smooth(0, 0.2, p)), 0); c.updateMatrixWorld();
    this.u.uTime.value = t; this.u.uH.value = ctx.h; let best = null, bd = 0.11;
    this.nodes.forEach((nd, k) => {
      const w = nd.home; const Z = this.tall; nd.at.set((Z ? nd.zig[0] : w.x * this.sx) + Math.sin(t * 0.23 + k) * (Z ? 0.05 : 0.09), (Z ? nd.zig[1] : w.y * this.sy) - nd.gi * STEP + Math.cos(t * 0.19 + k * 1.7) * (Z ? 0.04 : 0.08), w.z * (Z ? 0.25 : 1) + Math.sin(t * 0.17 + k * 2.3) * 0.12);
      if (canHover && Math.abs(nd.gi - s) < 0.6) { this.v.copy(nd.at).project(c); const d = Math.hypot((this.v.x - ctx.ndc.x) * ctx.aspect, this.v.y - ctx.ndc.y) * 0.5; if (d < bd) { bd = d; best = nd; } }
    });
    if (best !== this.best) { this.best = best; this.since = t; } // pointing at a star: after a moment its neighbours answer
    const answer = best && t - this.since > 0.25 ? new Set(best.near ?? []) : null;
    const pulse = Math.floor(t * 0.55); // with nobody pointing, the lights take turns
    this.nodes.forEach((nd, k) => {
      const mine = this.nodes.filter((x) => x.gi === nd.gi).length, turn = !best && nd.gi === i && pulse % mine === nd.i; nd.heat = damp(nd.heat, best === nd ? 1 : answer?.has(nd) ? 0.6 : turn ? 0.55 : 0, 5, ctx.dt); if (nd.kick) { nd.heat = Math.max(nd.heat, nd.kick); nd.kick = Math.max(0, nd.kick - ctx.dt * 1.5); }
      const reveal = smooth(1.05, 0.2, Math.abs(nd.gi - s)) * smooth(0.04, 0.16, p), o = nd.i / mine * 0.6; this.uOn.value[k] = smooth(o, o + 0.32, reveal);   // as you arrive, the stars ignite one by one and the lines grow between them
      this.uNode.value[k].set(nd.at.x, nd.at.y, nd.at.z, nd.heat); const l = nd.label, vis = smooth(0.95, 0.35, Math.abs(nd.gi - s)) * smooth(0.06, 0.2, p) * smooth(1, 0.9, p);
      const flip = nd.at.x > (this.tall ? 0 : 1.9) ? -1 : 1; l.mesh.position.set(nd.at.x + flip * (l.w / 2 - l.pad + 0.14), nd.at.y + 0.005, nd.at.z); l.update(ctx, vis); l.uniforms.uGain.value = 0.42 + nd.heat * 0.75; l.mesh.quaternion.copy(c.quaternion);
    });
    this.groups.forEach((g, k) => { const vis = smooth(0.8, 0.25, Math.abs(k - s)) * smooth(0.06, 0.2, p) * smooth(1, 0.9, p), ty = -k * STEP + (this.tall ? 2.95 : 0); g.title3d.mesh.position.set(0, ty, -0.6); g.title3d.update(ctx, vis);
      const w = (g.title3d.w - g.title3d.pad * 2) * 1.25 * smooth(0.3, 1, vis); g.rule.position.set(0, ty - g.title3d.h * 0.3, -0.6); g.rule.scale.set(Math.max(w, 1e-3), 0.05, 1); g.rule.material.uniforms.uOp.value = vis * 0.9; g.rule.quaternion.copy(c.quaternion); });
    this.ripple.material.uniforms.uAge.value = t - (this.rippleAt ?? -99); this.ripple.quaternion.copy(c.quaternion);
    ctx.visitors?.update(ctx, this.scene, c); ctx.octopuses?.update(ctx, this.scene, c, 'skills', 7.4, smooth(0.02, 0.12, p)); this.school.update(ctx, c, { x: 0, y: y0 + 1.5, z: -5.5 }); this.bg.update(ctx); this.bg.pass.uniforms.uFrom.value.y = lerp(0.62, 1.25, p); this.bg.pass.uniforms.uGain.value = lerp(1.25, 0.6, p);
    this.motes.mesh.position.y = y0; this.motes.update(ctx, -y0 * 0.8, 8);
    const u = this.ceil.material.uniforms; u.uTime.value = t; u.uCam.value.copy(c.position); u.uAmb.value.copy(ctx.amb); u.uGain.value = smooth(0.42, 0.05, p) * 1.5; this.ceil.visible = u.uGain.value > 0.001;
  }
  render(ctx, stage, target) { stage.world(ctx.gl, this.scene, this.cam, target, { focus: 8, aperture: 0, text: true }); }
}
