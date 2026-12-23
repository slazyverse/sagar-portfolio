import * as THREE from 'three';
import { Backdrop } from '../objects/backdrop.js';
import { detail } from '../core/lod.js';
import { School } from '../objects/school.js';
import { manta, SWIM } from '../objects/visitors.js';
import { Pass, PingPong } from '../core/pass.js';
import { common, grain } from '../core/glsl.js';
import { damp, smooth, lerp } from '../core/math.js';

const DUST = 2600, AREA = [-20, -18, 40, 24]; // the ground plan the torch's memory covers: x, z, width, depth

/** The ruins: SLAZYVERSE STUDIO in colossal stone, a lost city round it, sunk deep and half buried in sand. It is dark down here: your
 *  pointer is a diver's torch. Wherever the beam has passed, veins of living light wake in the stone and stay lit for a while; the giant
 *  tube worms growing on the ruins snap back into their tubes. Press to send a sonar pulse: it lights everything it crosses, and far off
 *  in the dark, something enormous answers. With nobody pointing, the torch searches on its own. */
export class Monument {
  constructor(A, q) {
    this.cam = new THREE.PerspectiveCamera(32, 1, 0.3, 120); this.scene = new THREE.Scene();
    this.bg = new Backdrop({ a: '#123e4c', b: '#121a3c', rays: 0.55, from: [-0.15, 1.15] }); this.bg.pass.uniforms.uGain.value = 0.3;
    this.school = new School(A, Math.round(q.fish * 0.8), { spread: [2.6, 0.5, 1.6] }); this.school.u.uWater.value.setRGB(0.004, 0.014, 0.02); this.school.u.uGain.value = 0.7;
    this.wake = new PingPong(256, 160, { type: THREE.HalfFloatType });
    const u = (this.u = {
      tL: { value: A.monumentLight }, tNoise: { value: A.noise }, tWake: { value: null }, uTime: { value: 0 }, uCheap: { value: 0 }, uDt: { value: 0.016 }, uTop: { value: new THREE.Color(0.042, 0.078, 0.12) }, uSky: { value: new THREE.Color(0.011, 0.026, 0.04) }, uRim: { value: new THREE.Color(0.034, 0.12, 0.18) }, uIgnite: { value: 0 }, uIgniteAt: { value: -99 }, uCentre: { value: new THREE.Vector2(0, -2.2) },
      uTorch: { value: new THREE.Vector3() }, uAim: { value: new THREE.Vector3(0, 0, -1) }, uTorchC: { value: new THREE.Color(1, 0.9, 0.75) }, uPower: { value: 0 }, uPing: { value: new THREE.Vector4(0, 0, 0, -99) }, uWater: { value: new THREE.Color(0.006, 0.02, 0.028) }, uH: { value: 1000 },
    });
    const torch = `uniform vec3 uTorch,uAim,uTorchC;uniform float uPower,uTime;uniform vec4 uPing;uniform sampler2D tWake;
      float cone(vec3 w,out vec3 l,out float d){vec3 v=w-uTorch;d=length(v);l=-v/d;return (smoothstep(.935,.985,dot(v/d,uAim))+smoothstep(.85,.96,dot(v/d,uAim))*.05)*uPower/(1.+d*d*.0035);}
      float ping(vec3 w){float age=uTime-uPing.w;if(age<0.||age>5.)return 0.;float r=length(w-uPing.xyz);return exp(-pow((r-age*7.5)*1.6,2.))*exp(-age*.55);}
      vec4 woke(vec3 w){return texture2D(tWake,vec2((w.x-(${AREA[0]}.))/${AREA[2]}.,(w.z-(${AREA[1]}.))/${AREA[3]}.));}`;

    // the torch's memory: R = how awake the stone is (fades over ~15 s), G = how startled (fades over ~2 s)
    this.step = new Pass(`varying vec2 vUv;uniform sampler2D tPrev;uniform float uDt;${torch}
      void main(){vec4 m=texture2D(tPrev,vUv);vec2 xz=vec2(${AREA[0]}.,${AREA[1]}.)+vUv*vec2(${AREA[2]}.,${AREA[3]}.);float k=0.,d;vec3 l;
        k=max(k,cone(vec3(xz.x,.5,xz.y),l,d));k=max(k,cone(vec3(xz.x,1.3,xz.y),l,d));k=max(k,cone(vec3(xz.x,3.,xz.y),l,d));float pg=ping(vec3(xz.x,1.,xz.y));
        gl_FragColor=vec4(min(m.r*exp(-uDt/15.)+(k*1.4+pg*7.)*uDt,1.5),min(max(m.g*exp(-uDt/2.2),k*1.5+pg*1.5),1.5),0.,1.);}`, { ...u, tPrev: { value: null } });

    this.mat = new THREE.ShaderMaterial({
      uniforms: u,
      vertexShader: `attribute vec4 color;varying vec3 vN,vP,vW;varying vec4 vC;varying vec2 vUv;void main(){vUv=uv;vC=color;vW=(modelMatrix*vec4(position,1.)).xyz;vN=normalize(mat3(modelMatrix)*normal);vec4 m=viewMatrix*vec4(vW,1.);vP=m.xyz;gl_Position=projectionMatrix*m;}`,
      fragmentShader: `varying vec3 vN,vP,vW;varying vec4 vC;varying vec2 vUv;uniform sampler2D tL;uniform vec3 uTop,uSky,uRim,uWater;uniform float uIgnite,uIgniteAt;uniform vec2 uCentre;${common}${grain}${torch}
        void main(){vec3 V=normalize(cameraPosition-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;vec3 N0=N;
          bool rich=uCheap<1.5;float g1=tri(vW*.35,N),g2=tri(vW*1.7+3.,N),g3=.5;if(rich){g3=tri(vW*6.,N);N=bump(N,vP,g2*.6+g3*.4,.012);}
          vec3 L=pow(texture2D(tL,vUv).rgb,vec3(2.4))*vec3(3.,1.2,1.6);
          vec3 alb=vC.rgb*(.72+.5*g1)*(.9+.2*g3);alb=mix(alb,alb*vec3(.72,.86,.62),smoothstep(.55,.95,N.y)*smoothstep(.5,.75,g1)*.7);
          vec3 c=alb*(uTop*L.r+uSky*L.g*1.5+uRim*L.b);
          vec3 l;float d,k=cone(vW,l,d);float ndl=max(dot(N,l),0.);vec3 H=normalize(l+V);
          float cau=0.;if(k*ndl>.004){vec2 cq=vW.xz*.7+vW.y*.2;float q1=texture2D(tNoise,cq+uTime*vec2(.03,.02)).x,q2=texture2D(tNoise,cq*1.4-uTime*vec2(.02,.025)+.5).y;cau=pow(1.-abs(q1-q2),10.)*(rich?1.:.45);}   // light through moving water
          vec3 tc=mix(uTorchC*vec3(.85,.95,1.05),uTorchC*vec3(1.08,1.,.9),smoothstep(.95,.99,dot(-l,uAim)));c+=tc*k*(alb*ndl*3.4*(.8+cau*.5)+pow(max(dot(N,H),0.),30.)*.25*(.4+g2));
          float pg=ping(vW);c+=vec3(.25,.85,1.)*pg*(.35+.9*pow(1.-max(dot(N,V),0.),2.)+alb*2.);
          float stone=smoothstep(.25,.3,vC.a),letter=smoothstep(.42,.48,vC.a),awake=woke(vW).r;                                          // veins of light in the stone, woken by the torch
          float vein=0.;if(stone>0.&&(rich||awake+uIgnite>.02)){float v1=1.-abs(tri(vW*.3+7.,N0)-.5)*2.,v2=1.-abs(tri(vW*.9+2.,N0)-.5)*2.;vein=(pow(v1,60.)+pow(v2,80.)*.5)*smoothstep(.42,.62,tri(vW*.11+4.,N0));}
          vec3 vc=mix(vec3(.12,.95,.82),vec3(.35,.55,1.),.5+.5*sin(vW.x*.25+uTime*.25));float beat=.75+.25*sin(uTime*1.4-length(vW.xz)*.7);
          c+=vc*stone*(vein*(.01+awake*(1.1+letter*1.6))*beat+awake*letter*.012);
          float ia=uTime-uIgniteAt,rr=length(vW.xz-uCentre),ring=ia>0.?exp(-pow((rr-ia*5.)*.9,2.))*exp(-ia*.12):0.;                     // when the whole name is awake, it ignites
          c+=vc*uIgnite*(stone*(vein*(2.4+letter*3.)*beat+letter*.05)+(1.-stone)*(ring*.5+exp(-rr*.18)*.05)*(.6+g2));
          float f=1.-exp(-max(length(vP)-5.,0.)*.045);c=mix(c,uWater,f);gl_FragColor=vec4(c,1.);}`,
    });
    this.ruins = new THREE.Mesh(A.monument, this.mat); this.ruins.frustumCulled = false;
    this.worms = this.tubeWorms(A, u, torch);

    // the letters, roughly: the places the torch has to reach to wake the whole name
    { const pos = A.monument.attributes.position, col = A.monument.attributes.color, cells = new Map();
      for (let i = 0; i < pos.count; i += 5) { if (col.getW(i) < 0.45) continue; const x = pos.getX(i), z = pos.getZ(i), k = `${Math.round(x / 0.8)},${Math.round(z / 0.8)}`, c = cells.get(k) ?? cells.set(k, [0, 0, 0, -9]).get(k); c[0] += x; c[1] += z; c[2]++; c[3] = Math.max(c[3], pos.getY(i)); }
      this.spots = []; for (const c of cells.values()) { if (c[2] < 6) continue; const at = new THREE.Vector3(c[0] / c[2], c[3], c[1] / c[2]), sp = this.spots.find((q) => Math.hypot(q.at.x - at.x, q.at.z - at.z) < 1.05); if (sp) { sp.at.lerp(at, 1 / ++sp.n); sp.top = Math.max(sp.top, c[3]); } else this.spots.push({ at, n: 1, top: c[3], lit: 0 }); } }
    // when it ignites: columns of light rising from every letter
    const cg = new THREE.CylinderGeometry(0.34, 0.1, 14, 24, 1, true).translate(0, 7, 0), ci = new THREE.InstancedBufferGeometry(); ci.index = cg.index; ci.setAttribute('position', cg.attributes.position); ci.setAttribute('normal', cg.attributes.normal); ci.setAttribute('uv', cg.attributes.uv);
    ci.setAttribute('aAt', new THREE.InstancedBufferAttribute(Float32Array.from(this.spots.flatMap((q, i) => [q.at.x, q.top - 0.4, q.at.z, i])), 4)); ci.instanceCount = this.spots.length;
    this.columns = new THREE.Mesh(ci, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 aAt;uniform float uTime,uIgniteAt;varying vec3 vN,vP;varying float vY,vK;void main(){float rise=clamp((uTime-uIgniteAt-aAt.w*.06)*.9,0.,1.);vec3 p=position;p.y*=rise;vY=position.y/14.;vK=aAt.w;
        vec4 m=modelViewMatrix*vec4(p+aAt.xyz,1.);vN=normalMatrix*normal;vP=m.xyz;gl_Position=projectionMatrix*m;}`,
      fragmentShader: `varying vec3 vN,vP;varying float vY,vK;uniform float uIgnite,uTime;void main(){float f=pow(abs(dot(normalize(vN),normalize(-vP))),1.8);float fl=.8+.2*sin(uTime*2.+vK*1.7+vY*9.);
        gl_FragColor=vec4(mix(vec3(.15,1.,.85),vec3(.4,.6,1.),vY)*pow(f,2.)*pow(1.-vY,1.5)*smoothstep(0.,.05,vY)*fl*uIgnite*.22,1.);}` }));
    this.columns.frustumCulled = false; this.columns.renderOrder = 7;

    // far out in the dark, past the edge of the torch: a whole sunken city, seen only when the sonar crosses it
    { const n = 70, city = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.ShaderMaterial({ uniforms: u,
        vertexShader: `varying vec3 vW,vB,vP;varying float vS;void main(){vB=position+vec3(.5,0.,.5);vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vW=w.xyz;vS=instanceMatrix[1][1];vec4 v=viewMatrix*w;vP=v.xyz;gl_Position=projectionMatrix*v;}`,
        fragmentShader: `varying vec3 vW,vB,vP;varying float vS;uniform vec4 uPing;uniform float uTime;uniform vec3 uWater;
          void main(){float age=uTime-uPing.w,r=length(vW-uPing.xyz),front=age*7.5-r,lit=age>0.&&age<16.?smoothstep(-2.,0.,front)*exp(-max(front,0.)*.09)*exp(-age*.06):0.;   // the sonar reads its outline
            vec3 e=min(vB,1.-vB)*vec3(1.,vS*.2,1.);float edge=1.-smoothstep(.0,.02,min(min(e.x+e.y,e.y+e.z),e.x+e.z)),floors=smoothstep(.06,.0,abs(fract(vW.y*.55)-.5)-.44),win=step(.6,fract(sin(dot(floor(vW.xz*1.3+vW.y*.55),vec2(12.9,78.2)))*437.5));
            vec3 c=uWater*.75+vec3(.25,.85,1.)*lit*(edge*.95+floors*.03+win*floors*.14);gl_FragColor=vec4(c,1.);}` }), n);
      const m = new THREE.Object3D(); let seed = 3; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      for (let i = 0; i < n; i++) { const x = (R() - 0.5) * 150, z = -62 - R() * 40, tall = R() < 0.2; m.position.set(x, -4, z); m.scale.set(2 + R() * 4, (tall ? 16 : 5) + R() * (tall ? 16 : 9), 2 + R() * 4); m.rotation.set(0, R() * 0.6, (R() - 0.5) * 0.12); m.updateMatrix(); city.setMatrixAt(i, m.matrix); }
      city.frustumCulled = false; this.city = city; }

    // far out in the dark: a manta the size of a house, seen only as a shadow, until the sonar finds it
    this.giant = new THREE.Mesh(manta(), new THREE.ShaderMaterial({
      uniforms: { ...u, uPh: { value: 0 }, uTurn: { value: 0 }, uEcho: { value: 0 } },
      vertexShader: `uniform float uPh,uTurn;varying vec3 vN,vW,vP;${SWIM.manta}void main(){vec3 n=normal,p=swim(position,n);vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*n);vec4 v=viewMatrix*w;vP=v.xyz;gl_Position=projectionMatrix*v;}`,
      fragmentShader: `varying vec3 vN,vW,vP;uniform vec3 uWater;uniform float uEcho;void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);float fr=pow(1.-abs(dot(N,V)),2.5);
        vec3 c=uWater*.35+vec3(.25,.85,1.)*uEcho*(.16+fr*1.8);gl_FragColor=vec4(mix(c,uWater,(1.-exp(-length(vP)*.02))*(1.-uEcho*.6)),1.);}`,
    })); this.giant.frustumCulled = false; this.echoAt = -99; this.echoed = true;

    // the sonar pulse, seen as a shell of light swelling through the water
    this.shell = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 5), new THREE.ShaderMaterial({ uniforms: { ...u, uFade: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `varying vec3 vN,vP;void main(){vec4 m=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vP=m.xyz;gl_Position=projectionMatrix*m;}`,
      fragmentShader: `varying vec3 vN,vP;uniform float uFade;void main(){float f=pow(1.-abs(dot(normalize(vN),normalize(-vP))),4.);gl_FragColor=vec4(vec3(.25,.8,1.)*f*uFade*.5,1.);}` }));
    this.shell.frustumCulled = false; this.shell.visible = false; this.shell.renderOrder = 9;

    // the beam itself, and the dust drifting through it
    const beam = new THREE.CylinderGeometry(1, 0.02, 1, 48, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2); // tip at the torch, opening along +z (lookAt aims +z)
    this.beam = new THREE.Mesh(beam, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `varying vec3 vN,vP;varying float vZ;void main(){vZ=position.z;vec4 m=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vP=m.xyz;gl_Position=projectionMatrix*m;}`,
      fragmentShader: `varying vec3 vN,vP;varying float vZ;uniform vec3 uTorchC;uniform float uPower,uTime;uniform sampler2D tNoise;void main(){float f=pow(abs(dot(normalize(vN),normalize(-vP))),1.6);
        float n=texture2D(tNoise,vec2(vZ*.6-uTime*.05,atan(vN.x,vN.y)*.3)).x;gl_FragColor=vec4(uTorchC*f*(.5+.5*n)*smoothstep(.25,.6,vZ)*smoothstep(1.,.5,vZ)*uPower*.16,1.);}` }));
    this.beam.frustumCulled = false; this.beam.renderOrder = 8;
    const P = new Float32Array(DUST * 3), Rr = new Float32Array(DUST); for (let i = 0; i < DUST; i++) { P.set([(Math.random() - 0.5) * 22, Math.random() * 6, (Math.random() - 0.7) * 16], i * 3); Rr[i] = Math.random(); }
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(P, 3)); dg.setAttribute('aR', new THREE.BufferAttribute(Rr, 1));
    this.dust = new THREE.Points(dg, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float aR;uniform float uH;varying float vA;${torch}void main(){vec3 p=position;p.y=mod(p.y+uTime*.03*(.5+aR),6.);p.x+=sin(uTime*.2+aR*40.)*.3;
        vec3 l;float d,k=cone(p,l,d);vA=.03+k*3.+ping(p)*1.5;vec4 m=modelViewMatrix*vec4(p,1.);gl_PointSize=uH*(.008+.02*aR*aR)/-m.z;gl_Position=projectionMatrix*m;}`,
      fragmentShader: `uniform vec3 uTorchC;varying float vA;void main(){float r=length(gl_PointCoord*2.-1.);if(r>1.)discard;gl_FragColor=vec4(uTorchC*vA*exp(-r*r*4.)*.5,1.);}` }));
    this.dust.frustumCulled = false;
    this.scene.add(this.bg.mesh, this.city, this.giant, this.ruins, this.worms, this.columns, this.school.mesh, this.dust, this.beam, this.shell);
    this.ray = new THREE.Raycaster(); this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.6); this.hit = new THREE.Vector3(); this.aim = new THREE.Vector3(0, 0.6, -2); this.v = new THREE.Vector3(); this.prev = new THREE.Vector3();
  }

  /** Giant tube worms in clusters on the tops of the stones: white tubes, blood-red plumes. Lit, they snap back inside, then ease out again. */
  tubeWorms(A, u, torch) {
    const g = A.monument, pos = g.attributes.position, nor = g.attributes.normal, col = g.attributes.color, tops = [], sand = [];
    for (let i = 0; i < pos.count; i += 3) { const a = col.getW(i), ny = nor.getY(i); if (ny > 0.8 && a > 0.3) tops.push(i); else if (ny > 0.85 && a < 0.1 && Math.abs(pos.getX(i)) < 8.5 && pos.getZ(i) > -6.5 && pos.getZ(i) < 1.8) sand.push(i); }
    const pick = (arr, n) => Array.from({ length: n }, () => arr[(Math.random() * arr.length) | 0]).filter((x) => x !== undefined), I = [], seen = [];
    for (const i of [...pick(tops, 80), ...pick(sand, 22)]) {
      const c = new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)); if (seen.some((s) => s.distanceTo(c) < 0.45)) continue; seen.push(c);
      const n = 3 + ((Math.random() * 6) | 0), big = col.getW(i) < 0.1 ? 1.4 : 1;
      for (let k = 0; k < n; k++) I.push(c.x + (Math.random() - 0.5) * 0.14 * big, c.y - 0.02, c.z + (Math.random() - 0.5) * 0.14 * big, (0.08 + Math.random() * 0.12) * big, Math.random(), Math.random() * 6.28);
    }
    // one worm: a tube (part 0) and a plume of 14 feathery filaments (part 1), all in unit size
    const P = [], T = [], X = [], S = 8;
    for (let r = 0; r <= 4; r++) for (let j = 0; j < S; j++) { const a = (j / S) * 6.283; P.push(Math.cos(a) * 0.075, r / 4 * 0.7, Math.sin(a) * 0.075); T.push(0, r / 4); }
    for (let r = 0; r < 4; r++) for (let j = 0; j < S; j++) { const a = r * S + j, b = r * S + ((j + 1) % S); X.push(a, a + S, b, b, a + S, b + S); }
    for (let j = 0; j < 14; j++) { const a = (j / 14) * 6.283, b = P.length / 3, ca = Math.cos(a), sa = Math.sin(a); for (let r = 0; r <= 5; r++) { const v = r / 5, out = 0.05 + v * 0.42, up = 0.7 + v * 0.5 - v * v * 0.12; for (const e of [-1, 1]) { P.push(ca * out - sa * e * 0.03, up, sa * out + ca * e * 0.03); T.push(1, v); } } for (let r = 0; r < 5; r++) { const k = b + r * 2; X.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('aT', new THREE.Float32BufferAttribute(T, 2)); geo.setIndex(X);
    const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(I), 6, 1); geo.setAttribute('aI', new THREE.InterleavedBufferAttribute(buf, 4, 0)); geo.setAttribute('aJ', new THREE.InterleavedBufferAttribute(buf, 2, 4)); geo.instanceCount = I.length / 6;
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: u, side: THREE.DoubleSide,
      vertexShader: `attribute vec2 aT;attribute vec4 aI;attribute vec2 aJ;varying vec3 vW,vP;varying vec2 vT;varying float vHide;${torch}
        void main(){float s=aI.w,hide=clamp(woke(aI.xyz).g*1.3,0.,1.);hide=hide*hide*(3.-2.*hide);vHide=hide;vec3 p=position;float c=cos(aJ.y),sn=sin(aJ.y);p.xz=mat2(c,-sn,sn,c)*p.xz;
          if(aT.x>.5){float v=aT.y;p.xz*=(1.-hide*.92)*(1.+.12*sin(uTime*1.2+aJ.y*5.+v*3.));p.y=mix(p.y,.7,hide)-hide*.3;p.x+=sin(uTime*.9+aJ.y+v*2.)*.05*v*(1.-hide);}   // the plume folds away into the tube
          else p.y*=.75+.5*aJ.x;
          vec3 w=aI.xyz+p*s;vW=w;vT=aT;vec4 v=viewMatrix*vec4(w,1.);vP=v.xyz;gl_Position=projectionMatrix*v;}`,
      fragmentShader: `varying vec3 vW,vP;varying vec2 vT;varying float vHide;uniform vec3 uWater;${torch}
        void main(){vec3 l;float d,k=cone(vW,l,d);vec3 alb=vT.x<.5?vec3(.42,.39,.35)*(.55+.45*vT.y)*(.8+.2*sin(vT.y*40.)):mix(vec3(.55,.03,.04),vec3(.95,.15,.12),vT.y);
          vec3 c=alb*(.03+k*3.2)+vec3(.2,.9,.8)*vT.x*pow(vT.y,6.)*(1.-vHide)*.25+vec3(.25,.85,1.)*ping(vW)*.8;
          gl_FragColor=vec4(mix(c,uWater,1.-exp(-max(length(vP)-5.,0.)*.035)),1.);}`,
    })); m.frustumCulled = false; return m;
  }

  layout(ctx) { const tall = (this.tall = ctx.aspect < 0.95); this.cam.aspect = ctx.aspect; this.cam.fov = tall ? 60 : 32; this.cam.updateProjectionMatrix(); }
  at(ndc) { this.ray.setFromCamera(ndc, this.cam); return this.ray.ray.intersectPlane(this.plane, this.hit); }
  /** A press: a sonar pulse from where you point. */
  poke(ndc, time) { const h = this.at(ndc); if (!h) return; this.u.uPing.value.set(h.x, h.y, h.z, time); this.echoed = false; }
  update(ctx, { p }) {
    const t = ctx.time, c = this.cam, tall = this.tall, a = smooth(0, 0.55, p), b = smooth(0.6, 1, p), u = this.u;
    if (tall) { // a phone is too narrow for the whole name: travel along it
      const x = (this.eye = lerp(-4.7, 4.7, smooth(0.1, 0.9, p)));
      c.position.set(x * 0.86 + ctx.soft.x * 0.3, 5.0, 10.2); c.lookAt(x, 0.3, -2.4);
    } else { // the camera glides in low past STUDIO, then rises to take in the whole name
      c.position.set(lerp(-5.5, 0, a) + ctx.soft.x * 0.5, lerp(1.4, 6.6, a) + ctx.soft.y * 0.3 - b * 0.4, lerp(5.5, 13.2, a) - b * 1.2);
      c.lookAt(lerp(-2.5, 0, a), lerp(0.9, 0.75, a), lerp(-1.5, -2.6, a));
    }
    c.updateMatrixWorld();
    // the torch: where you point, or searching by itself
    const idle = ctx.idle > 8 || ctx.calm || !ctx.pointerSeen, h = idle ? null : this.at(ctx.ndc), want = h ? this.v.copy(h) : this.v.set((tall ? this.eye : 0) + Math.sin(t * (tall ? 0.5 : 0.31)) * (tall ? 2.3 : 6.5), 0.7, -2.2 + Math.sin(t * 0.47) * 2.4);
    this.aim.x = damp(this.aim.x, want.x, 5, ctx.dt); this.aim.y = damp(this.aim.y, want.y, 5, ctx.dt); this.aim.z = damp(this.aim.z, want.z, 5, ctx.dt);
    const from = u.uTorch.value.copy(c.position).add(this.v.set(0.9, 0.55, -0.3).applyQuaternion(c.quaternion)), dir = u.uAim.value.copy(this.aim).sub(from), len = dir.length(); dir.normalize();
    detail(this.ruins.geometry, ctx.lite); u.uTime.value = t; u.uCheap.value = ctx.lite; u.uDt.value = Math.min(ctx.dt, 1 / 20); u.uH.value = ctx.h; u.uPower.value = damp(u.uPower.value, smooth(0.08, 0.35, p) * (idle ? 0.75 : 1), 3, ctx.dt);
    this.beam.position.copy(from); this.beam.lookAt(this.aim); this.beam.scale.set(len * 0.16, len * 0.16, len + 1.5);
    // the awakening: light every letter before the first ones fall asleep again, and the whole name ignites
    let awake = 0; const pw = u.uPower.value, ap = this.v.copy(this.aim).project(c), ax = ap.x, ay = ap.y; for (const q of this.spots) { const sp = this.prev.set(q.at.x, q.top * 0.55, q.at.z).project(c); if (pw > 0.4 && Math.hypot((sp.x - ax) * ctx.aspect, sp.y - ay) < 0.26) q.lit = Math.min(1.6, q.lit + ctx.dt * 4); q.lit = Math.max(0, q.lit - ctx.dt / 15); if (q.lit > 0.45) awake++; }
    this.awake = this.spots.length ? awake / this.spots.length : 0; if (!this.lit && this.awake > 0.88) { this.lit = true; u.uIgniteAt.value = t; this.ignited = t; } if (this.lit && t - u.uIgniteAt.value > 16) { this.lit = false; this.spots.forEach((q) => { q.lit = 0; }); }
    u.uIgnite.value = damp(u.uIgnite.value, this.lit ? 1 : 0, this.lit ? 1.4 : 0.5, ctx.dt);
    this.step.uniforms.tPrev.value = this.wake.read.texture; this.step.render(ctx.gl, this.wake.write); this.wake.swap(); u.tWake.value = this.wake.read.texture;
    // the sonar: a swelling shell, and an echo from whatever is out there
    const age = t - u.uPing.value.w; this.shell.visible = age > 0 && age < 5; if (this.shell.visible) { this.shell.position.set(u.uPing.value.x, u.uPing.value.y, u.uPing.value.z); this.shell.scale.setScalar(Math.max(age * 7.5, 0.01)); this.shell.material.uniforms.uFade.value = Math.exp(-age * 0.6) * smooth(0, 0.15, age); }
    const g = this.giant, th = t * 0.035; this.prev.copy(g.position); g.position.set(Math.sin(th) * 22, 2.3 + Math.sin(t * 0.07) * 0.6, -27 + Math.cos(th) * 6); g.scale.setScalar(9);
    const vel = this.prev.sub(g.position).negate(); if (vel.lengthSq() > 1e-10) { g.lookAt(this.v.copy(g.position).add(vel.normalize())); g.rotateY(-Math.PI / 2); } // nose (+x) along its path
    if (!this.echoed && age * 7.5 > g.position.distanceTo(this.v.set(u.uPing.value.x, u.uPing.value.y, u.uPing.value.z))) { this.echoed = true; this.echoAt = t; }
    const gu = g.material.uniforms; gu.uPh.value = t * 0.9; gu.uEcho.value = this.echoed && t - this.echoAt < 8 ? Math.exp(-(t - this.echoAt) * 0.32) * smooth(0, 0.35, t - this.echoAt) : 0;
    this.bg.update(ctx); this.school.update(ctx, c, { x: 0, y: 2.6, z: -3 }); ctx.visitors?.update(ctx, this.scene, c, 3.1); ctx.octopuses?.update(ctx, this.scene, c, 'play', this.cam.position.distanceTo(this.aim) * 0.8, smooth(0.04, 0.16, p));
  }
  render(ctx, stage, target) { stage.world(ctx.gl, this.scene, this.cam, target, { focus: this.cam.position.distanceTo(this.aim), aperture: 0.008, max: 0.005 }); }
}
