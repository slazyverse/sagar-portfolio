import * as THREE from 'three';
import { common, env, grain } from '../core/glsl.js';

/** Surfaces whose light was path traced ahead of time. Three light rigs are stored separately, so each can change colour live.
 *  Vertex colour = paint (rgb) and how metallic it is (a). On top: grain, damp, live reflections and fog. */
export function bakedMaterial(A, { map, limits, water = null, vertex = '', instanced = false, lights = null, fog = 0.06, fogColor = '#04080a', envMapTex = A.studio.map, spec = 1 }) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      tL: { value: map }, tEnv: { value: envMapTex }, uEnvTurn: { value: 0 }, tNoise: { value: A.noise }, uA: { value: new THREE.Color(1, 1, 1) }, uB: { value: new THREE.Color(0, 0, 0) }, uC: { value: new THREE.Color(0, 0, 0) },
      uFog: { value: fog }, uFogC: { value: new THREE.Color(fogColor) }, uSpec: { value: spec }, uTime: { value: 0 }, uLite: { value: 0 }, uCheap: { value: 0 }, ...(lights ?? {}),
    },
    vertexShader: `attribute vec4 color;varying vec3 vN,vP,vW,vOn;varying vec4 vC;varying vec2 vUv;${vertex}
      void main(){vUv=uv;vC=color;vOn=normal;vW=position;vec4 w=vec4(position,1.);${instanced ? 'vI=aI;w.z-=aI*4.;vW.z-=aI*4.;' : ''}vec4 m=modelViewMatrix*w;vN=normalMatrix*normal;vP=m.xyz;gl_Position=projectionMatrix*m;}`,
    fragmentShader: `varying vec3 vN,vP,vW,vOn;varying vec4 vC;varying vec2 vUv;uniform sampler2D tL;uniform vec3 uA,uB,uC,uFogC;uniform float uFog,uSpec,uTime,uLite;${instanced ? 'varying float vI;' : ''}${common}${env}${grain}${lights ? 'uniform vec3 uArch[32];' : ''}
      void main(){
        ${water !== null ? `if(vW.y<(${water.toFixed(3)})-.02)discard;` : ''}
        vec3 V=normalize(-vP),N=normalize(vN);if(dot(N,V)<0.)N=-N;vec3 On=normalize(vOn);
        float g1=tri(vW*.21,On),g2=.5,g3=.5,metal=vC.a;bool rich=uLite<.5;if(rich){g2=tri(vW*.93+5.,On);g3=tri(vW*3.1,On);}   // weaker machines skip the fine grain
        vec3 L=pow(texture2D(tL,vUv).rgb,vec3(2.4))*vec3(${limits.map((x) => x.toFixed(2)).join(',')});
        ${lights ? 'int k=int(vI+.5);vec3 irr=uArch[max(k-1,0)]*step(.5,vI)*L.r+uArch[k]*L.g+uArch[min(k+1,31)]*L.b;' : 'vec3 irr=uA*L.r+uB*L.g+uC*L.b;'}
        if(rich)N=bump(N,vP,g2*.7+g3*.3,mix(.030,.004,metal));
        float damp=${water !== null ? `smoothstep(.55+g1*.5,.0,vW.y-(${water.toFixed(3)}))` : 'smoothstep(.55,.75,g1)*.5'};
        vec3 paint=vC.rgb*mix(.50,1.45,g1*.5+g2*.35+g3*.15)*mix(vec3(1.),vec3(.36,.38,.40),damp*(1.-metal));
        float rough=mix(mix(5.2,2.0,damp),mix(1.2,3.2,smoothstep(.4,.75,g2)),metal);
        float nv=clamp(dot(N,V),0.,1.);vec3 F0=mix(vec3(.04),paint*1.5,metal);vec3 F=F0+(1.-F0)*pow(1.-nv,5.)*mix(.35,.8,max(metal,damp));
        float seen=sat(dot(irr,vec3(.4,.5,.2))*1.6+.03);vec3 glow=irr/(max(max(irr.r,irr.g),irr.b)+.02);
        vec3 c=paint*irr*(1.-metal*.72)+envMap(reflect(-V,N),rough)*F*seen*mix(vec3(1.),glow,.75)*uSpec;
        float f=1.-exp(-length(vP)*uFog*(1.+.8*g1));c=mix(c,uFogC,f*f);
        gl_FragColor=vec4(c,1.);}`,
  });
}
