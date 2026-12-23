import * as THREE from 'three';
import { common } from '../core/glsl.js';
import { PATH, LAMPS } from './avenue.js';
import { Dna } from './dna.js';

/** The work section's world: a deep trench where everything alive makes its own light.
 *  - plankton that glow wherever the water moves: in your hand's wake, in the camera's wake, round the cards
 *  - two giant siphonophores (chains of pulsing glass bells, metres long) that flare when the pointer comes near
 *  - rock walls crusted with tiny lights
 *  The world repeats every LEN units along the avenue, so it never ends. */
const { LEN } = PATH;
/** The ring the work turns on: the molecule's radius, the radius the cards ride at, how far it tips toward you, the height of the card in front, and how far the molecule sits below the cards. */
export const RING = { radius: 4.9, cards: 6.2, tilt: 0.27, y: 0.15, drop: 0.3 };
const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export const shared = /* glsl */ `
uniform float uTime,uZ0,uLen,uSpeed,uAsp;uniform vec4 uLamp[${LAMPS}];uniform vec3 uLampC[${LAMPS}];uniform vec4 uPoke;uniform vec2 uNdc;uniform float uHand;
float wz(float z){return uZ0+mod(z-uZ0,uLen);}
float seam(float z){float k=z-uZ0;return smoothstep(0.,3.,k)*smoothstep(uLen,uLen-3.,k);}
float pathX(float z){return 1.5*cos(3.14159265*z/${PATH.GAP.toFixed(1)});}
vec3 lampGlow(vec3 w,out vec3 col){vec3 s=vec3(0.);float tot=0.;for(int i=0;i<${LAMPS};i++){vec3 d=uLamp[i].xyz-w;float k=uLamp[i].w/(1.+dot(d,d)*.35);s+=uLampC[i]*k;tot+=k;}col=s/max(tot,1e-4);return s;}
float poke(vec3 w){float age=uTime-uPoke.w;if(age<0.||age>4.)return 0.;float r=length(w-uPoke.xyz);return exp(-pow((r-age*4.2)*1.3,2.))*exp(-age*.8)*2.6;}
float hand(vec4 clip){vec2 n=clip.xy/clip.w;vec2 d=(n-uNdc)*vec2(uAsp,1.);return uHand*smoothstep(.32,.0,length(d));}`;

/** A siphonophore's body: where it is at a given z. Two of them, one each side of the avenue. */
const body = /* glsl */ `
vec3 chain(float z,float k){float s=k<.5?1.:-1.,ph=k*2.7;float side=s*(3.1+1.3*sin(6.28318*2.*z/uLen+ph));
  return vec3(pathX(z)+side,(k<.5?-.2:1.7)+1.5*sin(6.28318*3.*z/uLen+ph*1.3)+.25*sin(uTime*.3+z*.35+ph),z);}`;

function bellGeometry() { // a nectophore: a thin glassy cup
  const prof = [[0.0, 0.0], [0.22, 0.03], [0.42, 0.12], [0.55, 0.3], [0.58, 0.5], [0.52, 0.66], [0.47, 0.7]], seg = 20, P = [], I = [];
  for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2; for (const [r, y] of prof) P.push(Math.cos(a) * r, y, Math.sin(a) * r); }
  const n = prof.length; for (let i = 0; i < seg; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = ((i + 1) % seg) * n + j; I.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}

export class Abyss {
  constructor(A, { plankton = 260000, bells = 900, cards = 5 } = {}) {
    this.group = new THREE.Group(); const R = rng(9);
    const u = (this.u = {
      uTime: { value: 0 }, uZ0: { value: 0 }, uLen: { value: LEN }, uSpeed: { value: 0 }, uAsp: { value: 1 }, uH: { value: 1000 }, uFocus: { value: 8.6 }, tFluid: { value: null }, tNoise: { value: A.noise },
      uLamp: { value: Array.from({ length: LAMPS }, () => new THREE.Vector4()) }, uLampC: { value: Array.from({ length: LAMPS }, () => new THREE.Color()) }, uPoke: { value: new THREE.Vector4(0, 0, 0, -99) }, uNdc: { value: new THREE.Vector2(9, 9) }, uHand: { value: 0 }, uGain: { value: 1 }, uBig: { value: 1 },
    });

    // plankton
    const P = new Float32Array(plankton * 3), Q = new Float32Array(plankton * 4);
    for (let i = 0; i < plankton; i++) { const z = R() * LEN, near = R() < 0.55; P.set([PATH.x(z) + (R() - 0.5) * (near ? 9 : 26), (R() - 0.5) * (near ? 7 : 14) + 0.6, z], i * 3); Q.set([R(), R(), R(), R() ** 6], i * 4); }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(P, 3)); pg.setAttribute('aR', new THREE.BufferAttribute(Q, 4)); pg.userData.n = plankton;
    this.plankton = new THREE.Points(pg, new THREE.ShaderMaterial({
      uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 aR;uniform float uH,uFocus,uBig;uniform sampler2D tFluid;varying vec3 vC;varying float vA,vB;${shared}
        void main(){vec3 p=position;p.z=wz(p.z);float t=uTime;p+=vec3(sin(t*.11+aR.x*40.),sin(t*.07+aR.y*40.)*.6,cos(t*.09+aR.z*40.))*.35;
          vec4 m=viewMatrix*vec4(p,1.);vec4 c=projectionMatrix*m;float z=-m.z;if(z<2.5||z>60.||max(abs(c.x),abs(c.y))>c.w*1.12){gl_Position=vec4(9.,9.,9.,1.);gl_PointSize=0.;return;}   // out of sight: nothing more to work out
          vec2 s=c.xy/c.w*.5+.5;vec2 fl=texture2D(tFluid,clamp(s,0.,1.)).xy;m.xy+=fl*z*.03;                                                                                                   // the water you stir carries them
          float stir=min(length(fl)*1.1,2.6)*smoothstep(1.,.85,max(abs(s.x-.5),abs(s.y-.5))*2.);
          float wake=uSpeed*smoothstep(4.5,.8,length(p.xy-cameraPosition.xy))*smoothstep(-2.,1.5,cameraPosition.z-p.z)*smoothstep(7.,1.,cameraPosition.z-p.z);  // and so does the camera swimming through
          vec3 lc;vec3 lg=lampGlow(p,lc);float lamp=min(length(lg),3.);
          float base=.025+.5*pow(.5+.5*sin(t*(.6+aR.x*2.)+aR.y*60.),20.);float e=stir*stir*3.+stir*1.5+wake*1.5+poke(p)*1.5+lamp*.45;
          vC=mix(mix(vec3(.12,.55,1.),vec3(.25,1.,.68),aR.z),lc,clamp(lamp*.4,0.,.8));vA=(base+e)*seam(p.z)*smoothstep(2.5,5.,z)*smoothstep(60.,30.,z)*(.4+.6*aR.x);
          float size=(.007+.018*aR.w)*(1.+min(e,2.)*.5)*uBig,blur=abs(z-uFocus)/z*.018;vB=smoothstep(.002,.02,blur);vA*=pow(size/(size+blur),1.2);
          gl_PointSize=uH*(size+blur)/z;gl_Position=projectionMatrix*m;}`,
      fragmentShader: `varying vec3 vC;varying float vA,vB;uniform float uGain;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;
        float g=mix(exp(-r*9.)+exp(-r*2.5)*.15,smoothstep(1.,.6,r)*.6,vB);gl_FragColor=vec4(vC*g*vA*uGain,1.);}`,
    }));
    this.plankton.frustumCulled = false;

    // siphonophores: bells strung along a stem; light runs down them in waves
    const bg = new THREE.InstancedBufferGeometry(), bm = bellGeometry(); bg.index = bm.index; bg.setAttribute('position', bm.attributes.position); bg.setAttribute('normal', bm.attributes.normal);
    const B = new Float32Array(bells * 4); for (let i = 0; i < bells; i++) { const k = i % 2, j = i >> 1; B.set([(j / (bells / 2)) * LEN, k, R(), R()], i * 4); }
    bg.setAttribute('aB', new THREE.InstancedBufferAttribute(B, 4)); bg.instanceCount = bells;
    const glow = `float wave=pow(.5+.5*sin(z*1.9-uTime*3.1+k*2.),10.)+pow(.5+.5*sin(z*.37-uTime*.8+k),6.)*.6;`;
    this.bells = new THREE.Mesh(bg, new THREE.ShaderMaterial({
      uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 aB;varying vec3 vN,vV,vC;varying float vA,vY;${shared}${body}
        void main(){float k=aB.y,z=wz(aB.x);vec3 c=chain(z,k),T=normalize(chain(z+.05,k)-chain(z-.05,k));vec3 up=abs(T.y)>.9?vec3(1.,0.,0.):vec3(0.,1.,0.);vec3 X=normalize(cross(T,up)),Y=cross(X,T);
          float a=aB.z*6.283+z*9.,pulse=.5+.5*sin(uTime*2.4-z*2.1+aB.w*3.);vec3 rad=X*cos(a)+Y*sin(a);vec3 ax=normalize(-T*.75+rad*.65);    // bells sit round the stem, mouths trailing
          vec3 bx=normalize(cross(ax,rad+1e-3)),bz=cross(bx,ax);float s=(.055+.05*aB.w)*(.85+.15*pulse);vec3 p=position;p.xz*=1.-.18*pulse;p.y*=1.+.1*pulse;   // and pump
          vec3 w=c+rad*.045+(bx*p.x+ax*p.y+bz*p.z)*s;vec4 clip=projectionMatrix*viewMatrix*vec4(w,1.);${glow}
          float fl=hand(clip),pk=poke(w);vN=normalize(bx*normal.x+ax*normal.y+bz*normal.z);vV=normalize(cameraPosition-w);vY=position.y/.7;
          vC=mix(mix(vec3(.25,.75,1.),vec3(.55,.4,1.),.5+.5*sin(z*.21+k*3.)),vec3(1.,.4,.85),k*.45)*(.45+wave*2.+fl*3.5+pk);vA=seam(z)*smoothstep(2.,5.,length(cameraPosition-w))*smoothstep(55.,25.,length(cameraPosition-w));gl_Position=clip;}`,
      fragmentShader: `varying vec3 vN,vV,vC;varying float vA,vY;uniform float uGain;void main(){float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.2);
        gl_FragColor=vec4(vC*(f*.7+.22+.45*smoothstep(.7,1.,vY))*vA*uGain,1.);}`,
    }));
    this.bells.frustumCulled = false;

    // the stem and the tentacles hanging from it, drawn as glowing ribbons
    const segs = 640, tent = 150, TP = [], TA = [], TI = [];
    for (let k = 0; k < 2; k++) for (let i = 0; i < segs; i++) { const b = TP.length / 3; for (const e of [-1, 1]) for (const v of [0, 1]) { TP.push(e, v, 0); TA.push(((i + v) / segs) * LEN, k, -1, 0); } TI.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
    for (let i = 0; i < tent; i++) { const k = i % 2, z = R() * LEN, L = 1 + R() * 2.2, b = TP.length / 3, rows = 16; for (let j = 0; j <= rows; j++) for (const e of [-1, 1]) { TP.push(e, j / rows, L); TA.push(z, k, 1, R()); } for (let j = 0; j < rows; j++) { const a = b + j * 2; TI.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(TP, 3)); tg.setAttribute('aT', new THREE.Float32BufferAttribute(TA, 4)); tg.setIndex(TI);
    this.strands = new THREE.Mesh(tg, new THREE.ShaderMaterial({
      uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 aT;varying vec3 vC;varying float vA,vV,vX;${shared}${body}
        void main(){float k=aT.y,z=wz(aT.x),tentacle=step(0.,aT.z);vec3 c=chain(z,k),w;float width;
          if(tentacle<.5){w=c;width=.012;vX=position.x;vV=0.;}
          else{float v=position.y,L=position.z;w=c+vec3(sin(uTime*.6+z*3.+v*3.)*.35*v,-v*L,cos(uTime*.5+z*2.+v*2.5)*.25*v)+vec3(0.,0.,0.);width=.006;vV=v*L;vX=position.x;}
          vec4 v4=viewMatrix*vec4(w,1.);vec3 side=normalize(cross(normalize(-v4.xyz),vec3(0.,1.,0.)));
          if(tentacle<.5){vec3 T=normalize((viewMatrix*vec4(chain(z+.05,k),1.)).xyz-v4.xyz);side=normalize(cross(T,normalize(-v4.xyz)));}
          v4.xyz+=side*position.x*width*(1.+max(-v4.z,1.)*.06);vec4 clip=projectionMatrix*v4;${glow}
          vC=mix(vec3(.35,.7,1.),vec3(.95,.45,1.),k*.6)*(.5+wave*1.4+hand(clip)*2.5+poke(w));vA=seam(z)*smoothstep(1.,3.,-v4.z)*smoothstep(55.,25.,-v4.z)*(tentacle>.5?smoothstep(1.,.4,position.y):1.);gl_Position=clip;}`,
      fragmentShader: `varying vec3 vC;varying float vA,vV,vX;uniform float uGain;void main(){float core=exp(-vX*vX*3.);float dots=vV>0.?.35+1.4*pow(.5+.5*sin(vV*26.),16.):1.;   // tentacles carry beads of light
        gl_FragColor=vec4(vC*core*dots*vA*.8*uGain,1.);}`,
    }));
    this.strands.frustumCulled = false;

    // the trench walls: dark rock, crusted with points of light
    const rock = (side) => {
      const g = new THREE.PlaneGeometry(150, 34, 300, 70); g.rotateY(-side * Math.PI / 2); // faces the avenue
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
        uniforms: { ...u, uSide: { value: side } },
        vertexShader: `uniform float uSide;uniform sampler2D tNoise;varying vec3 vW,vP;${shared}
          float h(vec2 q){return texture2D(tNoise,q*.012).x*5.+texture2D(tNoise,q*.05+.3).y*1.6+texture2D(tNoise,q*.17+.6).z*.45;}
          void main(){vec4 w=modelMatrix*vec4(position,1.);w.x+=-uSide*h(w.zy);vW=w.xyz;vec4 v=viewMatrix*w;vP=v.xyz;gl_Position=projectionMatrix*v;}`,
        fragmentShader: `uniform float uSide;uniform sampler2D tNoise;varying vec3 vW,vP;${common}${shared}
          float h(vec2 q){return texture2D(tNoise,q*.012).x*5.+texture2D(tNoise,q*.05+.3).y*1.6+texture2D(tNoise,q*.17+.6).z*.45+texture2D(tNoise,q*.6).x*.08;}
          void main(){vec2 q=vW.zy;float e=.06,a=h(q);vec3 N=normalize(vec3(-uSide,-(h(q+vec2(0.,e))-a)/e,-(h(q+vec2(e,0.))-a)/e));
            vec3 lc;vec3 lg=lampGlow(vW,lc);vec3 alb=vec3(.06,.065,.07)*(.6+.8*texture2D(tNoise,q*.4).y);
            vec3 col=alb*(lg*1.6+vec3(.03,.07,.11)*(N.y*.5+.5)*smoothstep(-8.,6.,vW.y));
            vec2 c=floor(q*6.),f=fract(q*6.)-.5;float spot=step(.93,hash21(c))*exp(-dot(f,f)*40.)*(.5+.5*sin(uTime*(.5+hash21(c+1.)*2.)+hash21(c+2.)*40.));
            col+=mix(vec3(.15,.6,1.),vec3(.3,1.,.6),hash21(c+3.))*spot*.9;                                                          // encrusting glow, breathing
            float d=length(vP);col*=seam(vW.z)*exp(-max(d-6.,0.)*.05);gl_FragColor=vec4(col,1.);}`,
      })); m.frustumCulled = false; m.userData.side = side; return m;
    };
    this.walls = [rock(1), rock(-1)];
    // The Sequence, closed: one DNA molecule bent into a ring like a plasmid, lying in the middle of the trench and tilted toward you.
    // It turns as you scroll and carries the work round with it. Two smaller rings turn far off in the dark, softened by the lens.
    const V = (x, y, z) => new THREE.Vector3(x, y, z), RZ = V(0, -Math.sin(RING.tilt), Math.cos(RING.tilt));
    this.main = new Dna(A, u, shared, { ring: { center: V(0, RING.y - RING.drop, 0).addScaledVector(RZ, -RING.cards), radius: RING.radius, tilt: RING.tilt }, radius: 0.68, tube: 0.115, rings: 2600, pitch: 2.8, part: 3.0 });
    this.far = [new Dna(A, u, shared, { ring: { center: V(-17, 5.5, -34), radius: 3.4, tilt: 1.05 }, radius: 0.9, tube: 0.2, rings: 900, around: 10, pairs: 6, seed: 2, glow: 0.6 }),
      new Dna(A, u, shared, { ring: { center: V(19, -5, -42), radius: 4, tilt: -0.75 }, radius: 1, tube: 0.22, rings: 900, around: 10, pairs: 6, seed: 5, spin: -0.1, glow: 0.5 })];
    this.dna = [this.main, ...this.far];
    this.group.add(this.plankton, ...this.dna.map((d) => d.group)); // clean: just the water, its light, and the molecules
    this.speed = 0; this.lastZ = null;
  }

  /** A press in open water: a ring of light runs out through everything. */
  poke(at, time) { this.u.uPoke.value.set(at.x, at.y, at.z, time); }

  update(ctx, cam, lamps, speed) {
    const u = this.u; u.uTime.value = ctx.time; u.uZ0.value = cam.position.z + 6 - LEN; u.tFluid.value = ctx.fluid; u.uH.value = ctx.h; u.uAsp.value = ctx.aspect;
    const z = cam.position.z, v = speed ?? (this.lastZ === null ? 0 : Math.abs(z - this.lastZ) / Math.max(ctx.dt, 1e-3)); this.lastZ = z; this.speed += (Math.min(v * 0.22, 2.2) - this.speed) * Math.min(1, ctx.dt * 4); u.uSpeed.value = ctx.calm ? 0 : this.speed;
    u.uNdc.value.copy(ctx.ndc); u.uHand.value += ((ctx.overUI || ctx.idle > 2.5 || ctx.calm ? 0 : 1) - u.uHand.value) * Math.min(1, ctx.dt * 4);
    lamps.forEach((l, i) => { if (i < LAMPS) { u.uLamp.value[i].set(l.at.x, l.at.y, l.at.z, l.power); u.uLampC.value[i].copy(l.color); } }); for (let i = lamps.length; i < LAMPS; i++) u.uLamp.value[i].w = 0;
    const g = this.plankton.geometry; g.setDrawRange(0, Math.floor(g.userData.n * [1, 0.55, 0.32, 0.2][ctx.lite])); u.uBig.value = [1, 1.08, 1.2, 1.4][ctx.lite]; for (const d of this.dna) d.lighten(ctx.lite);
    this.far.forEach((d, i) => { d.u.uRot.value = ctx.time * (i ? -0.025 : 0.03); });
    for (const w of this.walls) { w.position.set(cam.position.x + w.userData.side * 9.5, 0.5, cam.position.z - 60); }
  }
}
