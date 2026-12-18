import * as THREE from 'three';
import { common, env } from '../core/glsl.js';
import { rt } from '../core/pass.js';

/** Still black water with true planar reflections, rippled by a light breeze and by the pointer. */
export class Water {
  constructor(A, level, { size = [60, 44], z = -8, body = '#02080a' } = {}) {
    this.level = level; this.refl = rt(1, 1, { depthBuffer: true, samples: 0, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const g = new THREE.PlaneGeometry(...size, 1, 1); g.rotateX(-Math.PI / 2); g.translate(0, level, z);
    this.material = new THREE.ShaderMaterial({
      uniforms: { tR: { value: this.refl.texture }, tNoise: { value: A.noise }, tFluid: { value: null }, uRes: { value: new THREE.Vector2() }, uTime: { value: 0 }, uBody: { value: new THREE.Color(body) }, uCam: { value: new THREE.Vector3() }, uFog: { value: 0.05 } },
      vertexShader: `varying vec3 vW;void main(){vW=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 vW;uniform sampler2D tR,tNoise,tFluid;uniform vec2 uRes;uniform vec3 uBody,uCam;uniform float uTime,uFog;${common}
        vec2 slope(vec2 p){float t=uTime*.018;vec2 a=texture2D(tNoise,p*.045+vec2(t,t*.6)).xy-.5,b=texture2D(tNoise,p*.13-vec2(t*1.4,-t)).zw-.5,c=texture2D(tNoise,p*.41+vec2(-t*2.,t*2.6)).yx-.5;return a*.10+b*.075+c*.045;}
        void main(){
          vec2 uv=gl_FragCoord.xy/uRes;vec3 V=normalize(uCam-vW);float dist=length(uCam-vW);vec2 f=texture2D(tFluid,uv).xy;
          vec2 s=slope(vW.xz)*smoothstep(30.,4.,dist)+f*.10*smoothstep(14.,3.,dist);vec3 N=normalize(vec3(-s.x,1.,-s.y));
          float nv=clamp(dot(N,V),0.,1.),F=.02+.98*pow(1.-nv,5.);F=mix(F,1.,.10);
          vec2 o=s*vec2(uRes.y/uRes.x,1.)*(.75+2.4/(1.+dist*.25));vec3 r=textureLod(tR,uv+o*vec2(.8,1.7),1.2).rgb*.7+textureLod(tR,uv+o*vec2(.9,2.6),2.6).rgb*.3;
          vec3 c=uBody*(.6+.8*texture2D(tNoise,vW.xz*.05).x)*(1.-F)+r*F*1.04;
          gl_FragColor=vec4(c,1.);}`,
    });
    this.mesh = new THREE.Mesh(g, this.material); this.mesh.frustumCulled = false;
  }
  setSize(w, h) { this.refl.setSize(w, h); }
  /** Renders `world` upside down about the water line into the reflection buffer. */
  reflect(ctx, scene, world, camera) {
    const k = ctx.lite ? 2 + ctx.lite : 1; if (this.refl.width !== ctx.w >> k || this.refl.height !== ctx.h >> k) this.setSize(ctx.w >> k, ctx.h >> k); // weaker machines get a smaller reflection
    this.mesh.visible = false; world.scale.y = -1; world.position.y = 2 * this.level; world.updateMatrixWorld(true);
    ctx.gl.setRenderTarget(this.refl); ctx.gl.clear(); ctx.gl.render(scene, camera);
    world.scale.y = 1; world.position.y = 0; world.updateMatrixWorld(true); this.mesh.visible = true;
    const u = this.material.uniforms; u.tFluid.value = ctx.fluid; u.uRes.value.set(ctx.w, ctx.h); u.uTime.value = ctx.time; u.uCam.value.copy(camera.position);
  }
}

/** The surface seen from below, with light breaking through it. */
export function ceiling(A, y) {
  const g = new THREE.PlaneGeometry(90, 60); g.rotateX(Math.PI / 2); g.translate(0, y, -14);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { tNoise: { value: A.noise }, uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uAmb: { value: new THREE.Color() }, uGain: { value: 1 } },
    vertexShader: `varying vec3 vW;void main(){vW=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 vW;uniform sampler2D tNoise;uniform float uTime,uGain;uniform vec3 uCam,uAmb;${common}
      float web(vec2 p,float t){vec2 w=texture2D(tNoise,p*.07+t*.011).xy-.5;float a=texture2D(tNoise,p*.052+w*.30+vec2(t*.013,-t*.009)).x,b=texture2D(tNoise,p*.071-w*.26-vec2(t*.010,t*.014)).y;
        float r=1.-abs(a-b)*3.6;return pow(max(r,0.),9.);}
      void main(){vec3 d=vW-uCam;float dist=length(d.xz);vec2 p=vW.xz;float c=web(p*1.3,uTime)+.45*web(p*2.9+7.,uTime*1.3);
        float window=exp(-dot(d.xz+vec2(0.,6.),d.xz+vec2(0.,6.))*.010);vec3 col=mix(vec3(.05,.22,.27),vec3(.55,.92,1.),sat(c))*(c*1.15+.10)*window+uAmb*c*window*.8;
        gl_FragColor=vec4(col*exp(-dist*.045)*uGain,1.);}`,
  }));
  m.frustumCulled = false; return m;
}
