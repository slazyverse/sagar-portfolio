import * as THREE from 'three';

/** The background video: out of focus, feathered into the dark, as if projected into water. */
export function reelPlane(A) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { t: { value: null }, uOp: { value: 0 }, uTime: { value: 0 }, tNoise: { value: A.noise } },
    vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 vUv;uniform sampler2D t,tNoise;uniform float uOp,uTime;
      void main(){vec2 p=vUv*2.-1.;float n=texture2D(tNoise,p*.22+uTime*.012).x-.5;float m=smoothstep(1.,.18,length(p*vec2(1.,1.04))+n*.5);
        gl_FragColor=vec4(texture2D(t,vUv+(texture2D(tNoise,p*.15-uTime*.01).yz-.5)*.02).rgb*m*m*uOp*.95,1.);}`,
  }));
  m.position.z = -2.6;
  m.update = (ctx, op, vw, vh, y) => {
    const w = Math.min(vw * 1.05, vh * 1.75) * 1.25, u = m.material.uniforms; m.scale.set(w, (w * 9) / 16, 1); m.position.y = y;
    u.t.value = ctx.reelSoft; u.uOp.value = op; u.uTime.value = ctx.time; m.visible = op > 0.001;
  };
  return m;
}
