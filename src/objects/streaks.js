import * as THREE from 'three';

const L = 26, STEP = 1 / 60;

/** A flock of light streaks that chases the pointer but always flies round the logo, never over it. Positions live in a small texture, drawn as ribbons. */
export class Streaks {
  constructor(count = 96) {
    this.n = count; this.head = 0; this.acc = 0;
    this.p = new Float32Array(count * 3); this.v = new Float32Array(count * 3); this.o = [];
    for (let i = 0; i < count; i++) {
      const row = i / count, a = Math.random() * Math.PI * 2;
      this.p.set([Math.cos(a) * 7, Math.sin(a) * 4.5, -1 + Math.random()], i * 3);
      this.o.push({ lag: row, ox: (Math.random() - 0.5) * 0.5 + row * 0.95, oy: (Math.random() - 0.5) * 0.2 - row * 0.5, oz: (Math.random() - 0.5) * 0.9, k: 16 + Math.random() * 20, d: 4.2 + Math.random() * 2.6, ph: Math.random() * 100 });
    }
    this.data = new Float32Array(L * count * 4);
    for (let i = 0; i < count; i++) for (let k = 0; k < L; k++) this.data.set([this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2], 0], (i * L + k) * 4);
    this.tex = new THREE.DataTexture(this.data, L, count, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true;
    const pos = [], idx = [];
    for (let i = 0; i < count; i++) for (let k = 0; k < L; k++) {
      pos.push(k, -1, i, k, 1, i);
      if (k < L - 1) { const a = (i * L + k) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    this.material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { tP: { value: this.tex }, uHead: { value: 0 }, uAsp: { value: 1 }, uW: { value: 0.0034 }, uCol: { value: new THREE.Color(1, 0.84, 0.62) }, uAmb: { value: new THREE.Color() }, uOp: { value: 1 } },
      vertexShader: `uniform sampler2D tP;uniform float uHead,uAsp,uW;varying float vT,vS,vB;
        vec4 at(float k,float i){float x=mod(uHead-k+${L}.*2.,${L}.);return projectionMatrix*modelViewMatrix*vec4(texelFetch(tP,ivec2(int(x+.5)%${L},int(i)),0).xyz,1.);}
        void main(){float k=position.x;vec4 a=at(max(k-1.,0.),position.z),b=at(k,position.z),c=at(min(k+1.,${L - 1}.),position.z);
          vec2 d=(a.xy/a.w-c.xy/c.w)*vec2(uAsp,1.);float l=length(d);d=l>1e-5?d/l:vec2(1,0);vT=k/${L - 1}.;vS=position.y;vB=smoothstep(.0,.02,l);
          float w=uW*(1.-vT*.75)*(9./b.w);gl_Position=b+vec4(vec2(-d.y,d.x)/vec2(uAsp,1.)*position.y*w*b.w,0.,0.);}`,
      fragmentShader: `uniform vec3 uCol,uAmb;uniform float uOp;varying float vT,vS,vB;void main(){float s=exp(-vS*vS*3.2);float h=exp(-vT*11.);
        vec3 c=mix(uCol,uCol*.6+uAmb,.35)*(.22*pow(max(1.-vT,0.),1.7)*(.25+.75*vB)+h*2.6);gl_FragColor=vec4(c*s*uOp,1.);}`,
    });
    this.mesh = new THREE.Mesh(g, this.material); this.mesh.frustumCulled = false;
  }
  step(t, target, scatter, keep) {
    const { p, v, o, n } = this;
    if (keep) { const dx = target.x - keep.x, dy = target.y - keep.y, d = Math.hypot(dx, dy) || 1e-3, r = keep.r + 0.55; if (d < r) { target.x = keep.x + (dx / d) * r; target.y = keep.y + (dy / d) * r; } }
    for (let i = 0; i < n; i++) {
      const q = o[i], j = i * 3, x = p[j], y = p[j + 1], z = p[j + 2];
      // flock slot near the pointer, or an orbit around the mark when scattered
      const a = q.ph + t * (0.5 + (q.lag - 0.5) * 0.3), R = 2 + q.lag * 1.7;
      const tx = target.x + q.ox + 0.15 * Math.sin(t * 1.3 + q.ph), ty = target.y + q.oy + 0.15 * Math.cos(t * 1.1 + q.ph * 1.7);
      const sx = Math.cos(a) * R * 1.35, sy = Math.sin(a * 1.1) * R * 0.75;
      const gx = tx + (sx - tx) * scatter, gy = ty + (sy - ty) * scatter, gz = q.oz + scatter * Math.sin(a) * 0.6;
      const k = q.k * (1 - scatter * 0.6), d = q.d;
      const nx = Math.sin(y * 1.9 + t * 0.9 + q.ph) * 1.9, ny = Math.cos(x * 1.7 - t * 0.8 + q.ph) * 1.9;
      v[j] += ((gx - x) * k - v[j] * d + nx) * STEP; v[j + 1] += ((gy - y) * k - v[j + 1] * d + ny) * STEP; v[j + 2] += ((gz - z) * 12 - v[j + 2] * 5) * STEP;
      p[j] = x + v[j] * STEP; p[j + 1] = y + v[j + 1] * STEP; p[j + 2] = z + v[j + 2] * STEP;
      if (keep) { // slide round the logo: push outwards, and turn inward speed into sideways speed
        const dx = p[j] - keep.x, dy = p[j + 1] - keep.y, d = Math.hypot(dx, dy) || 1e-3, r = keep.r + 0.12 + q.lag * 0.25;
        if (d < r) { const ux = dx / d, uy = dy / d, f = (r - d) * 130, vr = v[j] * ux + v[j + 1] * uy; if (vr < 0) { const s = Math.sign(v[j + 1] * ux - v[j] * uy) || 1; v[j] -= ux * vr - s * uy * vr * 0.8; v[j + 1] -= uy * vr + s * ux * vr * 0.8; } v[j] += ux * f * STEP; v[j + 1] += uy * f * STEP; if (d < keep.r) { p[j] = keep.x + ux * keep.r; p[j + 1] = keep.y + uy * keep.r; } }
      }
      const w = (i * L + this.head) * 4; this.data[w] = p[j]; this.data[w + 1] = p[j + 1]; this.data[w + 2] = p[j + 2];
    }
  }
  update(ctx, target, scatter = 0, keep = null) {
    this.acc = Math.min(this.acc + ctx.dt, STEP * 5);
    while (this.acc >= STEP) { this.head = (this.head + 1) % L; this.step(ctx.time, target, scatter, keep); this.acc -= STEP; }
    this.tex.needsUpdate = true;
    const u = this.material.uniforms; u.uHead.value = this.head; u.uAsp.value = ctx.aspect; u.uAmb.value.copy(ctx.amb);
  }
}
