import * as THREE from 'three';
import { common } from '../core/glsl.js';

/** The burst of light behind the logo: a hot core, a soft halo and shafts that turn slowly. It sits behind the logo, never over it. */
export function flare(A) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { uI: { value: 0 }, uTime: { value: 0 }, uC: { value: new THREE.Color(1, 1, 1) }, tNoise: { value: A.noise } },
    vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 vUv;uniform float uI,uTime;uniform vec3 uC;uniform sampler2D tNoise;${common}
      void main(){vec2 p=(vUv-.5)*2.;float r=length(p),a=atan(p.y,p.x)/TAU+.5;if(r>1.)discard;
        float s=texture2D(tNoise,vec2(a*2.+uTime*.010,.31)).x*texture2D(tNoise,vec2(a*5.-uTime*.014,.77)).y;s=smoothstep(.16,.55,s);
        float core=exp(-r*15.)*.85,halo=exp(-r*5.2)*.40,shaft=s*exp(-r*5.4)*.42;vec3 c=mix(uC,vec3(1.),.55)*core+uC*halo+mix(uC,vec3(1.,.96,.88),.35)*shaft;
        gl_FragColor=vec4(c*uI*smoothstep(1.,.55,r),1.);}`,
  }));
  m.position.z = -1.5; m.renderOrder = 50; m.frustumCulled = false;
  m.update = (ctx, i, y = 0) => { const u = m.material.uniforms; u.uI.value = i; u.uTime.value = ctx.time; m.position.y = y; m.visible = i > 0.002; const k = Math.max(ctx.avg.r, ctx.avg.g, ctx.avg.b, 0.05); u.uC.value.setRGB(0.25 + (0.75 * ctx.avg.r) / k, 0.25 + (0.75 * ctx.avg.g) / k, 0.25 + (0.75 * ctx.avg.b) / k); };
  return m;
}
