import * as THREE from 'three';

const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
export const passCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const vertexShader = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;

/** A fullscreen triangle with one fragment shader. `.mesh` can also be dropped into a scene as a backdrop. */
export class Pass {
  constructor(fragmentShader, uniforms = {}, params = {}) {
    this.material = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...params });
    this.uniforms = this.material.uniforms;
    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1000;
    this.scene = new THREE.Scene();
    this.scene.add(this.mesh);
  }
  render(renderer, target = null) {
    renderer.setRenderTarget(target);
    renderer.render(this.scene, passCamera);
  }
}

export const rt = (w, h, o = {}) =>
  new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), {
    type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    depthBuffer: false, generateMipmaps: false, ...o,
  });

/** Two targets that swap, for anything that reads its own previous frame. */
export class PingPong {
  constructor(w, h, o) { this.read = rt(w, h, o); this.write = rt(w, h, o); }
  swap() { const t = this.read; this.read = this.write; this.write = t; }
  setSize(w, h) { this.read.setSize(w, h); this.write.setSize(w, h); }
}
