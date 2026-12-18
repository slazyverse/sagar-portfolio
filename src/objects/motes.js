import * as THREE from 'three';

/** Marine snow: fine particles drifting in the light, the near and far ones melting into soft discs like a real lens would show them. */
export class Motes {
  constructor(count = 420, box = [11, 7, 8]) {
    this.box = box;
    const p = new Float32Array(count * 3), r = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      p.set([(Math.random() - 0.5) * box[0], (Math.random() - 0.5) * box[1], (Math.random() - 0.5) * box[2]], i * 3);
      r.set([Math.random(), Math.random(), Math.random(), Math.random() ** 5], i * 4);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aR', new THREE.BufferAttribute(r, 4));
    this.material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uH: { value: 1000 }, uLift: { value: 0 }, uBox: { value: box[1] }, uFocus: { value: 9 }, uZ: { value: 0 }, uBoxZ: { value: box[2] }, uAmb: { value: new THREE.Color() }, uGain: { value: 1 } },
      vertexShader: `attribute vec4 aR;uniform float uTime,uH,uLift,uBox,uFocus,uZ,uBoxZ;varying float vA,vB,vW;
        void main(){vec3 p=position;p.y=mod(p.y+uTime*(.02+.05*aR.x)+uLift+uBox*.5,uBox)-uBox*.5;p.z=mod(p.z-uZ+uBoxZ*.5,uBoxZ)-uBoxZ*.5;p.x+=sin(uTime*.17+aR.y*40.)*.22;p.z+=cos(uTime*.13+aR.z*40.)*.2;
          vec4 m=modelViewMatrix*vec4(p,1.);float z=-m.z,size=(.0011+.0022*aR.w)*9./z,blur=abs(z-uFocus)/z*.028*(.4+aR.w);float full=size+blur;
          vB=smoothstep(.001,.008,blur);vW=aR.y;vA=min(1.,pow(size/full,1.5)*1.3)*smoothstep(uBox*.5,uBox*.38,abs(p.y))*smoothstep(15.,9.,z)*smoothstep(1.2,3.,z)*(.35+.65*aR.x);
          gl_PointSize=uH*full;gl_Position=projectionMatrix*m;}`,
      fragmentShader: `uniform vec3 uAmb;uniform float uGain;varying float vA,vB,vW;void main(){float r=length(gl_PointCoord*2.-1.);if(r>1.)discard;
        float sharp=exp(-r*r*3.5),disc=smoothstep(1.,.82,r)*(.72+.28*smoothstep(.45,.95,r));vec3 c=mix(vec3(.50,.74,.85),vec3(.92,.86,.74),vW)+uAmb*1.2;gl_FragColor=vec4(c*mix(sharp,disc,vB)*vA*.55*uGain,1.);}`,
    });
    this.mesh = new THREE.Points(g, this.material); this.mesh.frustumCulled = false;
  }
  update(ctx, lift = 0, focus = 9, z = 0) { const u = this.material.uniforms; u.uZ.value = z; u.uTime.value = ctx.time; u.uH.value = ctx.h; u.uLift.value = lift; u.uFocus.value = focus; u.uAmb.value.copy(ctx.amb); }
}
