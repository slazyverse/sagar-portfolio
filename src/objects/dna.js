import * as THREE from 'three';
import { common, env } from '../core/glsl.js';
import { detail } from '../core/lod.js';

export const OPENINGS = 6; // how many places along a strand can open at once

/** A strand of DNA in glassy, glowing cyan, built like the real molecule: two backbones of bead-like nucleotides wound round each other
 *  about 140 degrees apart (so there is a wide and a narrow groove), joined by flat base-pair plates stacked along its length.
 *  Everything is placed in the vertex shader from a few numbers, so it turns slowly, it unzips wherever the pointer comes near, and it can
 *  open into a bubble at chosen places along its length: the strands part above and below, the plates let go, and something can come out.
 *  It runs either straight (start to end) or, given ring: { center, radius, tilt }, closed into a circle like a plasmid, which can turn.
 *  shared: uniforms from the scene (uTime, uNdc, uHand, uAsp, card lamps); chunk: GLSL that declares them and lampGlow(). */
export class Dna {
  constructor(A, shared, chunk, { start, end, ring, radius = 1, pitch = 3.4, tube = 0.17, rings = 2400, around = 14, pairs = 10, spin = 0.12, glow = 1, seed = 0, part = 2.05 }) {
    const dir = ring ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3().subVectors(end, start), len = ring ? Math.PI * 2 * ring.radius : dir.length(); dir.normalize();
    const turns = ring ? Math.round(len / pitch) : len / pitch, tilt = ring?.tilt ?? 0;   // a closed ring needs a whole number of turns to meet itself
    const u = {
      ...shared, tNoise: { value: A.noise }, tEnv: { value: A.studio.map }, uEnvTurn: { value: 0 }, uStart: { value: (start ?? new THREE.Vector3()).clone() }, uDir: { value: dir }, uLength: { value: len }, uR: { value: radius }, uTurns: { value: turns },
      uTube: { value: tube }, uSpin: { value: spin }, uGlow: { value: glow }, uSeed: { value: seed }, uPer: { value: pairs }, uOpen: { value: Array.from({ length: OPENINGS }, () => new THREE.Vector2(-1e4, 0)) },
      uRing: { value: ring ? 1 : 0 }, uRot: { value: 0 }, uRr: { value: ring?.radius ?? 0 }, uC: { value: (ring?.center ?? new THREE.Vector3()).clone() },
      uRX: { value: new THREE.Vector3(1, 0, 0) }, uRZ: { value: new THREE.Vector3(0, -Math.sin(tilt), Math.cos(tilt)) }, uRead: { value: new THREE.Vector4(0, -99, 0, 0) }, uPart: { value: part },
    };
    this.u = u; this.group = new THREE.Group(); this.length = len; this.start = u.uStart.value.clone(); this.dir = dir.clone(); this.ring = ring;
    const helix = `uniform sampler2D tNoise;uniform vec3 uStart,uDir,uC,uRX,uRZ;uniform float uLength,uR,uTurns,uTube,uSpin,uGlow,uSeed,uPer,uRing,uRot,uRr,uPart;uniform vec2 uOpen[${OPENINGS}];
      void axisAt(float t,out vec3 P,out vec3 T,out vec3 X,out vec3 Y){
        if(uRing>.5){float th=t*6.2831853+uRot;X=uRX*sin(th)+uRZ*cos(th);P=uC+X*uRr;T=uRX*cos(th)-uRZ*sin(th);Y=cross(X,T);}
        else{vec3 up=abs(uDir.y)>.9?vec3(1.,0.,0.):vec3(0.,1.,0.);P=uStart+uDir*t*uLength;T=uDir;X=normalize(cross(uDir,up));Y=cross(X,uDir);}}
      float bubble(float a){float b=0.;for(int i=0;i<${OPENINGS};i++){float d=abs(a-uOpen[i].x);if(uRing>.5)d=min(d,uLength-d);float k=smoothstep(4.4,2.3,d);b=max(b,uOpen[i].y*k*k*(3.-2.*k));}return b;}
      vec3 strand(float t,float s,out float bb){vec3 P,T,X,Y;axisAt(t,P,T,X,Y);float a=t*uTurns*6.2831853+uTime*uSpin+uSeed+s*2.4;vec3 o=(X*cos(a)+Y*sin(a))*uR;
        bb=bubble(t*uLength);return mix(P+o,P+Y*(s<.5?1.:-1.)*uR*uPart+o*.22,bb);}
      float unzip(vec3 w){vec4 c=projectionMatrix*viewMatrix*vec4(w,1.);if(c.w<.1)return 0.;vec2 d=(c.xy/c.w-uNdc)*vec2(uAsp,1.);return uHand*smoothstep(.3,.05,length(d));}`;
    const look = `uniform sampler2D tNoise;uniform float uGlow,uLength,uRing;uniform vec4 uRead;varying vec3 vN,vW,vP;varying float vT,vZip,vPart,vHalf;${common}${env}
      void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);float nv=abs(dot(N,V)),fr=pow(1.-nv,2.4);
        float g=texture2D(tNoise,vW.xy*1.9+vW.z*.7).x,g2=texture2D(tNoise,vW.yz*5.3+vW.x).y,g3=texture2D(tNoise,vW.xz*11.+vW.y*3.).z;N=normalize(N+(vec3(g,g2,g3)-.5)*.3);
        vec3 deep=vec3(.006,.06,.17),cyan=vec3(.10,.58,1.),ice=vec3(.6,.92,1.);if(vPart>.5){cyan=mix(vec3(.12,.85,.85),vec3(.32,.5,1.),vHalf);deep*=1.3;}
        vec3 lc;vec3 lamp=lampGlow(vW,lc);float run=pow(.5+.5*sin(vT*90.-uTime*1.6),18.),pulse=.75+.25*sin(uTime*1.3+vT*40.);
        float core=pow(nv,3.)*(.5+.5*g2);
        vec3 c=deep*(.6+.6*g)+cyan*(.08+.22*(1.-nv)+core*.28)*pulse*uGlow+cyan*fr*1.45*uGlow+ice*pow(fr,4.)*.75;
        vec3 R=reflect(-V,N);c+=min(envMap(R,1.),vec3(3.))*(.03+fr*.45)*vec3(.6,.85,1.);c+=ice*pow(max(dot(R,normalize(vec3(.4,.8,.45))),0.),90.)*(.8+g2)+ice*pow(max(dot(R,normalize(vec3(-.6,.3,.7))),0.),140.)*.6;
        c+=step(.9,g3)*step(.55,g)*ice*.45*(.4+fr);c+=cyan*run*.5*uGlow+mix(cyan,ice,.35)*vZip*(.35+.5*fr)+lamp*.22*(.3+fr);
        float here=abs(fract(vT-uRead.x+.5)-.5)*uLength,from=abs(fract(vT-uRead.w+.5)-.5)*uLength,age=uTime-uRead.y;
        float wave=step(0.,age)*exp(-pow((from-age*7.5)*.8,2.))*exp(-age*.45),read=exp(-here*here*.05)*uRead.z;
        c+=uRing*(mix(cyan,ice,.6)*wave*(1.4+2.*vPart)+mix(cyan,ice,.4)*read*(.18+.5*vPart)*(.6+.4*sin(uTime*3.+vT*300.)));
        float d=length(vP);c=mix(c,vec3(.003,.012,.025),1.-exp(-max(d-12.,0.)*.03));c*=smoothstep(1.5,4.5,d);gl_FragColor=vec4(c,1.);}`;

    // the two backbones: tubes of rings x around, built from (t, angle, which strand); thicker at each nucleotide
    const P = [], I = [];
    for (let s = 0; s < 2; s++) { const base = P.length / 3; for (let i = 0; i <= rings; i++) for (let j = 0; j < around; j++) P.push(i / rings, (j / around) * Math.PI * 2, s); for (let i = 0; i < rings; i++) for (let j = 0; j < around; j++) { const a = base + i * around + j, b = base + i * around + ((j + 1) % around); I.push(a, a + around, b, b, a + around, b + around); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
    // lighter versions for weaker machines: the same points, joined up in longer steps (points nothing refers to cost nothing)
    this.tubes = [g.index, ...[[2, 2], [4, 2], [5, 2]].map(([di, dj]) => { const X = []; for (let s = 0; s < 2; s++) { const base = s * (rings + 1) * around; for (let i = 0; i + di <= rings; i += di) for (let j = 0; j < around; j += dj) { const a = base + i * around + j, b = base + i * around + ((j + dj) % around); X.push(a, a + di * around, b, b, a + di * around, b + di * around); } } return new THREE.Uint32BufferAttribute(X, 1); })];
    this.backbone = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: u,
      vertexShader: `${chunk}${helix}varying vec3 vN,vW,vP;varying float vT,vZip,vPart,vHalf;
        void main(){float t=position.x,ph=position.y,s=position.z,bb,b2;vec3 c=strand(t,s,bb),T=normalize(strand(t+.0004,s,b2)-strand(t-.0004,s,b2));vec3 AP,AT,AX,AY;axisAt(t,AP,AT,AX,AY);vec3 n1=normalize(cross(T,AT+vec3(.001))),b1=cross(T,n1);
          float z=unzip(c);c+=normalize(c-AP)*z*.35*uR;
          vec3 n=n1*cos(ph)+b1*sin(ph);float nuc=.86+.2*pow(.5+.5*cos(t*uTurns*uPer*6.2831853+s*1.3),1.5);
          float lump=texture2D(tNoise,vec2(t*uLength*.9+s*.37,ph*.16)).x*.45+texture2D(tNoise,vec2(t*uLength*3.1,ph*.4+s)).y*.2;
          vec3 w=c+n*uTube*nuc*(.82+lump*.5)*(1.+.2*z);vec3 dc=w-cameraPosition;float dl=length(dc);w+=dc/max(dl,.001)*max(0.,3.6-dl)*1.3;vN=n;vW=w;vT=t;vZip=z*.6+bb*.25;vPart=0.;vHalf=s;vec4 v=viewMatrix*vec4(w,1.);vP=v.xyz;gl_Position=projectionMatrix*v;}`,
      fragmentShader: `${chunk}${look}`,
    })); this.backbone.frustumCulled = false;

    // the base pairs: flat plates growing from the two backbones and meeting in the middle, stacked like the rungs of a twisted ladder
    const n = Math.round(turns * pairs), T = new Float32Array(n * 2 * 2); for (let i = 0; i < n; i++) for (let h = 0; h < 2; h++) T.set([(i + 0.5) / n, h], (i * 2 + h) * 2);
    const aT = new THREE.InstancedBufferAttribute(T, 2); this.plates = [[4, 12], [2, 8], [1, 6]].map((k) => { const cap = new THREE.CapsuleGeometry(1, 1, ...k), cg = new THREE.InstancedBufferGeometry(); cg.index = cap.index; cg.setAttribute('position', cap.attributes.position); cg.setAttribute('normal', cap.attributes.normal); cg.setAttribute('aT', aT); cg.instanceCount = n * 2; return cg; });
    this.pairs = new THREE.Mesh(this.plates[0], new THREE.ShaderMaterial({
      uniforms: u,
      vertexShader: `${chunk}${helix}attribute vec2 aT;varying vec3 vN,vW,vP;varying float vT,vZip,vPart,vHalf;
        void main(){float t=aT.x,ba,bb;vec3 A=strand(t,0.,ba),B=strand(t,1.,bb),m=(A+B)*.5;vec3 AP,AT,AX,AY;axisAt(t,AP,AT,AX,AY);float z=max(unzip(m),ba*.97),h=aT.y;vec3 from=h<.5?A:B,to=m+(from-m)*.06;
          vec3 d=to-from;float L=length(d)*(1.-z*.92);vec3 Y=d/max(length(d),1e-4),X=normalize(cross(Y,AT)+vec3(1e-4)),Z=cross(X,Y);
          float r=uTube*.62*(1.+.12*sin(t*900.+h*3.))*(1.-.4*z);vec3 p=position;float y=clamp(p.y,-.5,.5)+.5,cap=p.y-clamp(p.y,-.5,.5);
          vec3 w=from+Y*(y*L+cap*r*.6)+X*p.x*r*.42+Z*p.z*r*1.35;vec3 dc=w-cameraPosition;float dl=length(dc);w+=dc/max(dl,.001)*max(0.,3.6-dl)*1.3;
          vN=normalize(X*normal.x/.42+Y*normal.y+Z*normal.z/1.35);vW=w;vT=t;vZip=z*(1.-ba*.6);vPart=1.;vHalf=fract(t*731.+h*.5)>.5?1.:0.;
          vec4 v=viewMatrix*vec4(w,1.);vP=v.xyz;gl_Position=projectionMatrix*v;}`,
      fragmentShader: `${chunk}${look}`,
    })); this.pairs.frustumCulled = false;
    this.group.add(this.backbone, this.pairs);
  }
  /** Fewer, longer facets for weaker machines. */
  lighten(lite) { detail(this.backbone.geometry, lite, this.tubes); this.pairs.geometry = this.plates[Math.min(lite, 2)]; }
  /** Open the strand at these places: [{ at: world position, amount: 0..1 }]. */
  open(list) { const o = this.u.uOpen.value; list.forEach((x, i) => { if (i < OPENINGS) o[i].set(x.at.clone().sub(this.start).dot(this.dir), x.amount); }); for (let i = list.length; i < OPENINGS; i++) o[i].set(-1e4, 0); }
  /** For a ring: open it at these places along it, [{ t: 0..1 around the molecule, amount: 0..1 }]. */
  openAround(list) { const o = this.u.uOpen.value; list.forEach((x, i) => { if (i < OPENINGS) o[i].set((((x.t % 1) + 1) % 1) * this.length, x.amount); }); for (let i = list.length; i < OPENINGS; i++) o[i].set(-1e4, 0); }
  /** For a ring: where a point at angle a (0 = nearest you) and distance r from its centre sits in the world. */
  around(a, r, out) { const u = this.u; return out.copy(u.uC.value).addScaledVector(u.uRX.value, Math.sin(a) * r).addScaledVector(u.uRZ.value, Math.cos(a) * r); }
}
