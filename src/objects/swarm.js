import * as THREE from 'three';

/** Living light in the abyss: specks of bioluminescence drifting in the black. As you arrive, half of them spiral in like a slow galaxy
 *  and settle on the surface of the S mark and its rings (sampled from the real logo), drawing it in light before the glass appears.
 *  The rest stay wild: they gather and brighten round your pointer like creatures following a lure, glow where you stir the water,
 *  and flash as a bloom of light runs through them when you press. */
export class Swarm {
  constructor(A, mark, count) {
    const parts = [mark.ringA, mark.ringB, mark.mark], tris = [], tmp = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    parts.forEach((m, pi) => { const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, p = g.attributes.position; for (let i = 0; i < p.count; i += 3) { for (let k = 0; k < 3; k++) tmp[k].fromBufferAttribute(p, i + k); const a = new THREE.Vector3().subVectors(tmp[1], tmp[0]).cross(new THREE.Vector3().subVectors(tmp[2], tmp[0])).length() / 2; if (a > 0) tris.push({ a, v: tmp.map((x) => x.clone()), pi }); } });
    const cdf = []; let sum = 0; for (const t of tris) { sum += t.a; cdf.push(sum); }
    let seed = 11; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const T = new Float32Array(count * 4), Q = new Float32Array(count * 4), form = Math.floor(count * 0.5);
    for (let i = 0; i < count; i++) {
      if (i < form) { const want = R() * sum; let lo = 0, hi = cdf.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cdf[m] < want) lo = m + 1; else hi = m; } const t = tris[lo]; let u = R(), v = R(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const p = t.v[0].clone().addScaledVector(new THREE.Vector3().subVectors(t.v[1], t.v[0]), u).addScaledVector(new THREE.Vector3().subVectors(t.v[2], t.v[0]), v); T.set([p.x, p.y, p.z, t.pi], i * 4); }
      else T.set([0, 0, 0, 3], i * 4);
      Q.set([R(), R(), R(), R()], i * 4);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3)); g.setAttribute('aT', new THREE.BufferAttribute(T, 4)); g.setAttribute('aR', new THREE.BufferAttribute(Q, 4)); g.userData.n = count;
    this.u = {
      tNoise: { value: A.noise }, tFluid: { value: null }, uTime: { value: 0 }, uForm: { value: 0 }, uH: { value: 1000 }, uFocus: { value: 9 }, uHand: { value: 0 }, uGain: { value: 1 },
      uMA: { value: new THREE.Matrix4() }, uMB: { value: new THREE.Matrix4() }, uMM: { value: new THREE.Matrix4() }, uLure: { value: new THREE.Vector3(0, 0, -99) }, uBloom: { value: new THREE.Vector4(0, 0, 0, -99) },
    };
    this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `attribute vec4 aT,aR;uniform mat4 uMA,uMB,uMM;uniform float uTime,uForm,uH,uFocus,uHand;uniform vec3 uLure;uniform vec4 uBloom;uniform sampler2D tFluid,tNoise;varying float vA,vS;varying vec3 vC;
        void main(){float t=uTime;bool former=aT.w<2.5;
          vec3 tgt=aT.w<.5?(uMA*vec4(aT.xyz,1.)).xyz:aT.w<1.5?(uMB*vec4(aT.xyz,1.)).xyz:(uMM*vec4(aT.xyz,1.)).xyz;
          float cid=floor(aR.x*70.);vec3 cr=fract(sin(cid*vec3(12.989,78.233,37.719)+.5)*43758.5453);bool loose=former||fract(aR.y*13.7)>.8;
          float ph=t*(.28+cr.z*.32)+cid*2.1,breath=1.+.16*sin(ph*3.14159);                                                                     // colonies: each drifts as one and breathes
          vec3 cc=vec3((cr.x-.5)*12.5,(cr.y-.5)*7.,-4.+cr.z*5.)+(texture2D(tNoise,cr.xy*.5+t*.004).xyz-.5)*vec3(3.,2.,2.)+vec3(sin(t*.05+cid),cos(t*.043+cid*1.3),sin(t*.03+cid*.7))*1.1;
          vec3 dir=normalize(vec3(aR.y-.5,aR.z-.5,aR.w-.5)+1e-3);float sa=t*(.08+cr.z*.15)+cid,c2=cos(sa),s2=sin(sa);dir.xz=mat2(c2,-s2,s2,c2)*dir.xz;
          vec3 off=dir*(.25+.6*cr.x*cr.y)*pow(fract(aR.w*7.3),.75)*breath;
          vec3 f=loose?vec3((aR.x-.5)*20.,(aR.y-.5)*12.,-4.5+aR.z*6.)+(texture2D(tNoise,aR.xy*.5+t*.006).xyz-.5)*vec3(2.2,1.6,1.6)+vec3(sin(t*.07+aR.w*30.),cos(t*.05+aR.x*30.),0.)*.6:cc+off;
          float k=former?clamp((uForm*1.7-aR.w*.7),0.,1.):0.,e=k*k*(3.-2.*k);
          vec3 cen=(uMM*vec4(0.,0.,0.,1.)).xyz,rel=f-cen;float a=(1.-e)*(1.-e)*(2.2+aR.y*2.6),c=cos(a),s=sin(a);          // a slow galaxy, spiralling in
          vec3 sw=cen+vec3(c*rel.x-s*rel.y,s*rel.x+c*rel.y,rel.z)*mix(1.,.35,e);
          vec3 p=mix(sw,tgt+(texture2D(tNoise,aR.zw+t*.02).xyz-.5)*.035,e);
          vec3 dl=uLure-p;float dd=length(dl),lure=uHand*exp(-dd*dd*.16)*(former?.1:1.)*(1.-e*.85);p+=dl*lure*.55+vec3(sin(t*2.+aR.x*30.),cos(t*1.7+aR.y*30.),0.)*lure*.15;   // they follow the light
          vec4 m=modelViewMatrix*vec4(p,1.);vec4 cl=projectionMatrix*m;vec2 sc=cl.xy/cl.w;vec2 fl=texture2D(tFluid,clamp(sc*.5+.5,0.,1.)).xy;m.xy+=fl*(-m.z)*.03*(1.-e*.7);
          float stir=min(length(fl),2.),age=t-uBloom.w,br=length(p-uBloom.xyz),bloom=age>0.&&age<4.?exp(-pow((br-age*4.5)*1.3,2.))*exp(-age*.6)*2.6:0.,glow=uHand*exp(-dd*dd*.3);
          float wave=pow(.5+.5*sin(ph*3.14159-dot(off,vec3(.8,.5,.3))*3.5),4.);                                                            // light ripples across each colony in turn
          float base=former?mix(.16,.9,e)*(.85+.15*sin(t*1.3+aR.x*20.)):loose?.15+.9*pow(.5+.5*sin(t*(.4+aR.x)+aR.y*40.),6.):.16+2.2*wave*(.55+.45*sin(t*.17+cid));
          vA=base+stir*.6+bloom+glow*(former?.6:2.2);
          vC=mix(vec3(.12,.92,.84),vec3(.42,.55,1.),aR.z);vC=mix(vC,vec3(.95,.55,1.),step(.94,aR.x)*.6);if(!loose)vC=cr.z<.55?mix(vec3(.1,.95,.8),vec3(.2,.75,1.),cr.y):cr.z<.86?vec3(.38,.55,1.):vec3(.85,.45,1.);if(former)vC=mix(vC,vec3(.7,.95,1.),e*.55);
          float z=-m.z,size=(former?.011:loose?.012+.034*aR.w*aR.w:.016+.03*fract(aR.y*5.1)*fract(aR.y*5.1))*(1.+bloom*.4+glow*.8),blur=abs(z-uFocus)/z*.02;vS=smoothstep(.002,.012,blur);vA*=pow(size/(size+blur),1.1);
          gl_PointSize=max(1.,uH*(size+blur)/z);gl_Position=projectionMatrix*m;}`,
      fragmentShader: /* glsl */ `varying float vA,vS;varying vec3 vC;uniform float uGain;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;
        float a=mix(smoothstep(1.,.1,r)*.6+smoothstep(.3,0.,r),smoothstep(1.,.5,r)*.7,vS);gl_FragColor=vec4(vC*vA*a*uGain,1.);}`,
    }));
    this.mesh.frustumCulled = false; this.mark = mark;
  }
  /** A bloom of light running out from a point. */
  bloom(at, time) { this.u.uBloom.value.set(at.x, at.y, at.z, time); }
  update(ctx, { form, lure, hand, focus }) {
    const u = this.u, m = this.mark; m.group.updateMatrixWorld(true); u.uMA.value.copy(m.ringA.matrixWorld); u.uMB.value.copy(m.ringB.matrixWorld); u.uMM.value.copy(m.mark.matrixWorld);
    u.uTime.value = ctx.time; u.tFluid.value = ctx.fluid; u.uH.value = ctx.h; u.uForm.value = form; u.uFocus.value = focus; u.uLure.value.lerp(lure, Math.min(1, ctx.dt * 6)); u.uHand.value += (hand - u.uHand.value) * Math.min(1, ctx.dt * 3);
    const g = this.mesh.geometry; g.setDrawRange(0, Math.floor(g.userData.n * [1, 0.6, 0.4][ctx.lite ?? 0]));
  }
}
