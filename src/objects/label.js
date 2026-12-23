import * as THREE from 'three';
import { textTexture, MAX_PX } from '../core/text.js';
import { common } from '../core/glsl.js';
import { ink, onScreen } from '../core/ink.js';

/** Text standing in a scene. `.set(lines, em, pxPerUnit)` lays it out crisply; `show` 0..1 writes it on line by line. */
export class Label {
  constructor({ gain = 1, align = 'left', weight = 400, leading = 1.1, pad = 0.35, depthTest = true, additive = false } = {}) {
    this.o = { align, weight, leading, pad }; this.uniforms = { t: { value: null }, uShow: { value: 1 }, uTime: { value: 0 }, uGain: { value: gain }, uRows: { value: 1 }, uTint: { value: new THREE.Color(1, 1, 1) }, uScreen: onScreen };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest, side: THREE.DoubleSide, uniforms: this.uniforms, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 vUv;uniform sampler2D t;uniform float uShow,uTime,uGain,uRows;uniform vec3 uTint;${common}${ink}
        void main(){
          float row=floor((1.-vUv.y)*uRows),n=vnoise(vec2(vUv.x*26.,row*7.+uTime*2.));
          float k=clamp(uShow*2.4-row/uRows*.55-vUv.x*.7,0.,1.),e=1.-k;
          vec2 uv=vUv+vec2(0.,(n-.5)*.05)*e;float a=texture2D(t,uv).a*smoothstep(0.,.5,k-e*n*.5);
          ${additive ? 'gl_FragColor=vec4(ink(uTint*uGain*a),1.);' : 'gl_FragColor=vec4(ink(uTint*(uGain+e*.5)),ink(a));'}}`,
    }));
    this.mesh.frustumCulled = false; this.mesh.layers.set(1);
  }
  set(lines, em, pxPerUnit) {
    const px = em * pxPerUnit, k = em / Math.min(px, MAX_PX), t = textTexture(lines, { px, ...this.o }); this.uniforms.t.value?.dispose(); this.uniforms.t.value = t.texture; this.uniforms.uRows.value = lines.length;
    this.w = t.width * k; this.h = t.height * k; this.pad = t.pad * k; this.mesh.scale.set(this.w, this.h, 1); return this;
  }
  /** x of the mesh centre so the text's left edge lands on `x`. */
  left(x) { return x + this.w / 2 - this.pad; }
  update(ctx, show = 1) { this.uniforms.uShow.value = ctx.calm ? (show > 0.02 ? 1 : 0) : show; this.uniforms.uTime.value = ctx.time; this.mesh.visible = show > 0.001; }
}
