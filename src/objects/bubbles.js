import * as THREE from 'three';

/** Streams of air bubbles rising and wobbling. Each one is drawn as a real bubble: a clear middle, a bright rim, a window highlight. */
export class Bubbles {
  constructor(count = 160, { streams = 6, box = [3, 6, 2], size = [0.012, 0.05], speed = [0.45, 0.9] } = {}) {
    const P = new Float32Array(count * 3), R = new Float32Array(count * 4), bases = Array.from({ length: streams }, () => [(Math.random() - 0.5) * box[0], (Math.random() - 0.5) * box[2]]);
    for (let i = 0; i < count; i++) { const b = bases[i % streams], loose = Math.random() < 0.25; P.set([b[0] + (loose ? (Math.random() - 0.5) * box[0] : (Math.random() - 0.5) * 0.12), Math.random() * box[1], b[1] + (Math.random() - 0.5) * 0.12], i * 3); R.set([Math.random(), size[0] + (size[1] - size[0]) * Math.random() ** 2.5, speed[0] + (speed[1] - speed[0]) * Math.random(), Math.random() * 99], i * 4); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aR', new THREE.BufferAttribute(R, 4));
    this.material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uH: { value: 1000 }, uBox: { value: box[1] }, uGain: { value: 1 }, uTint: { value: new THREE.Color(0.75, 0.9, 1) }, uFocus: { value: 9 } },
      vertexShader: `attribute vec4 aR;uniform float uTime,uH,uBox,uFocus;varying float vA,vB;
        void main(){vec3 p=position;float y=mod(p.y+uTime*aR.z,uBox);p.y=y-uBox*.5;float w=uTime*(3.+aR.x*3.)+aR.w;p.x+=sin(w)*.03*(1.+aR.y*20.);p.z+=cos(w*.8)*.02;
          vec4 m=modelViewMatrix*vec4(p,1.);float z=-m.z,blur=abs(z-uFocus)/z*.02;vB=smoothstep(.002,.012,blur);vA=smoothstep(0.,.08*uBox,y)*smoothstep(uBox,uBox*.85,y);
          gl_PointSize=uH*(aR.y+blur)/z*1.9;gl_Position=projectionMatrix*m;}`,
      fragmentShader: `uniform vec3 uTint;uniform float uGain;varying float vA,vB;
        void main(){vec2 q=gl_PointCoord*2.-1.;float r=length(q);if(r>1.)discard;float rim=smoothstep(.62,.95,r)*smoothstep(1.,.93,r),hi=exp(-dot(q-vec2(-.35,.38),q-vec2(-.35,.38))*40.);
          float soft=smoothstep(1.,.2,r)*.25;gl_FragColor=vec4(uTint*mix(rim*.8+hi*1.3+.04,soft,vB)*vA*uGain,1.);}`,
    });
    this.mesh = new THREE.Points(g, this.material); this.mesh.frustumCulled = false;
  }
  update(ctx, focus = 9) { const u = this.material.uniforms; u.uTime.value = ctx.calm ? ctx.time * 0.3 : ctx.time; u.uH.value = ctx.h; u.uFocus.value = focus; }
}
