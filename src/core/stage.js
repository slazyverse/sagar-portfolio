import * as THREE from 'three';
import { Pass, rt } from './pass.js';

/** Camera-lens blur. Works at half size, then blends with the sharp image by how far out of focus each pixel is. */
export class Lens {
  constructor() {
    this.half = rt(1, 1); this.blur = rt(1, 1);
    const coc = `uniform sampler2D tD;uniform float uNear,uFar,uFocus,uAperture,uMax;
      float viewZ(vec2 uv){float d=texture2D(tD,uv).r;return uNear*uFar/(uFar-d*(uFar-uNear));}
      float coc(vec2 uv){float z=viewZ(uv);return clamp((z-uFocus)/z*uAperture,-uMax,uMax);}`;
    this.u = { tC: { value: null }, tD: { value: null }, uNear: { value: 0.1 }, uFar: { value: 40 }, uFocus: { value: 9 }, uAperture: { value: 0 }, uMax: { value: 0.02 }, uPx: { value: new THREE.Vector2() }, uAsp: { value: 1 }, tB: { value: null } };
    this.down = new Pass(`varying vec2 vUv;uniform sampler2D tC;uniform vec2 uPx;${coc}void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i%2==0?-.5:.5,i<2?-.5:.5)*uPx;c+=min(texture2D(tC,vUv+o).rgb,vec3(24.));}gl_FragColor=vec4(c*.25,coc(vUv));}`, this.u);
    // Golden-angle disc; near samples may spill over the subject, far ones may not.
    this.gather = new Pass(`varying vec2 vUv;uniform sampler2D tB;uniform float uMax,uAsp;void main(){vec4 m=texture2D(tB,vUv);vec3 s=m.rgb;float w=1.;float me=abs(m.a);float a=2.4*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00583))));
      for(int i=1;i<=46;i++){float r=sqrt(float(i)/46.)*uMax;a+=2.39996;vec2 o=vec2(cos(a),sin(a))*r;vec4 t=texture2D(tB,vUv+o*vec2(1./uAsp,1.));float c=abs(t.a);if(t.a>m.a)c=min(c,me*1.15+.0004);
        float k=smoothstep(r-.0022,r+.0022,c);float l=max(t.r,max(t.g,t.b));k*=1.+min(l,6.)*.35;s+=t.rgb*k;w+=k;}gl_FragColor=vec4(s/w,m.a);}`, this.u);
    this.join = new Pass(`varying vec2 vUv;uniform sampler2D tC,tB;${coc}void main(){vec4 b=texture2D(tB,vUv);float c=max(abs(coc(vUv)),abs(b.a)*.8);gl_FragColor=vec4(mix(texture2D(tC,vUv).rgb,b.rgb,smoothstep(.0009,.0034,c)),1.);}`, this.u);
  }
  setSize(w, h) { this.half.setSize(w >> 1, h >> 1); this.blur.setSize(w >> 1, h >> 1); this.u.uPx.value.set(1 / w, 1 / h); this.u.uAsp.value = w / h; }
  /** focus: distance in world units. aperture: blur strength in screen heights. */
  render(gl, src, target, camera, focus, aperture, max = 0.018) {
    const u = this.u; u.tC.value = src.texture; u.tD.value = src.depthTexture; u.uNear.value = camera.near; u.uFar.value = camera.far; u.uFocus.value = focus; u.uAperture.value = aperture; u.uMax.value = max;
    this.down.render(gl, this.half); u.tB.value = this.half.texture; this.gather.render(gl, this.blur); u.tB.value = this.blur.texture; this.join.render(gl, target);
  }
}

/** Shared buffers for scenes: what's behind the glass, the glass's own back-face normals, and the lens. */
export class Stage {
  constructor(samples) {
    const depth = () => { const d = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter; return d; };
    this.raw = rt(1, 1, { depthBuffer: true, depthTexture: depth(), samples });
    this.back = rt(1, 1, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.norm = rt(1, 1, { depthBuffer: true });
    this.lens = new Lens();
    this.blit = new Pass(`varying vec2 vUv;uniform sampler2D t;void main(){gl_FragColor=vec4(texture2D(t,vUv).rgb,1.);}`, { t: { value: null } });
    this.backNormals = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: `varying vec3 vN;void main(){vN=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 vN;void main(){gl_FragColor=vec4(normalize(vN),1.);}`,
    });
  }
  setSize(w, h) { for (const t of [this.raw, this.back, this.norm, this.lens]) t.setSize(w, h); }
  copy(gl, src, target) { this.blit.uniforms.t.value = src.texture; this.blit.render(gl, target); }

  /** A whole scene through the lens, straight to target. */
  world(gl, scene, camera, target, { focus, aperture = 0, max, text = false }) {
    gl.setRenderTarget(this.raw); gl.clear(); gl.render(scene, camera);
    if (aperture > 0 && !this.lite) this.lens.render(gl, this.raw, target, camera, focus, aperture, max); else this.copy(gl, this.raw, target);
    if (text) { camera.layers.set(1); gl.setRenderTarget(target); gl.clearDepth(); gl.render(scene, camera); camera.layers.set(0); } // captions sit on layer 1, so the lens never blurs them
  }
  /** back: drawn first, lens-blurred, and seen through any glass. glass: glass meshes. front: drawn last, always sharp. */
  layers(gl, camera, target, { back, glass, front, focus, aperture = 0, max }) {
    this.world(gl, back, camera, this.back, { focus, aperture, max });
    if (glass) {
      glass.overrideMaterial = this.backNormals;
      gl.setRenderTarget(this.norm); gl.clear(); gl.render(glass, camera);
      glass.overrideMaterial = null;
    }
    gl.setRenderTarget(target); gl.clear(); this.copy(gl, this.back, target);
    if (glass) gl.render(glass, camera);
    if (front) gl.render(front, camera);
  }
}
