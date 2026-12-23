import * as THREE from 'three';
import { common, env } from '../core/glsl.js';
import { detail } from '../core/lod.js';

/** The octopuses: made of glass and light, like the real ones that live too deep for colour. Wherever there is open water, a few of them live there: they hang on their webs like umbrellas, arms curling, and now and then set off
 *  mantle first, pumping water, the arms trailing behind. They are curious. Hold still nearby and one reaches out an arm to feel your pointer. Touch one and
 *  it flashes, leaves a cloud of glowing ink and jets away, then comes back in a new colour.
 *
 *  They live in screen space (x, y in screen heights from the middle, z toward you), so the same ones follow you from place to place and keep off the words.
 *  Every arm is a real chain of joints: muscles set the shape it wants, and water lets it get there only slowly, the tip last. The chains go to the graphics
 *  chip as one small texture; everything is one draw. */

// Where they like to hang, as [x, y]: x is a share of half the screen's width, y a share of half its height (the arms reach a good way below that).
const HOMES = {
  wide: {
    hero: [[-0.62, 0.42], [0.64, 0.30], [0.80, -0.22], [-0.76, -0.16], [0.48, 0.62], [-0.5, 0.04]], work: [[-0.76, 0.5], [0.84, 0.1], [0.62, 0.68], [-0.86, 0.1], [0.86, -0.3], [-0.6, 0.74]],
    skills: [[-0.78, 0.4], [0.82, 0.22], [0.66, -0.36], [-0.56, -0.1], [0.6, 0.6], [-0.7, 0.7]], build: [[-0.8, 0.66], [0.84, 0.56], [0.36, 0.74], [-0.46, 0.72], [0.66, 0.74], [-0.64, 0.6]],
    play: [[-0.74, 0.62], [0.72, 0.5], [0.3, 0.72], [-0.36, 0.66], [0.84, 0.16], [-0.86, 0.2]], end: [[-0.68, 0.34], [0.68, 0.4], [0.56, -0.02], [-0.6, -0.04], [0.8, 0.1], [-0.8, 0.12]],
  },
  tall: {
    hero: [[-0.5, 0.6], [0.54, -0.26], [-0.46, -0.34]], work: [[0.5, 0.66], [-0.5, -0.32], [0.46, -0.36]], skills: [[-0.56, 0.5], [0.56, -0.34], [-0.4, -0.4]],
    build: [[-0.5, 0.7], [0.5, 0.62], [0, 0.74]], play: [[-0.44, 0.7], [0.5, 0.58], [0.05, 0.72]], end: [[-0.56, 0.3], [0.56, 0.16], [0.5, 0.62]],
  },
};
// Their light: [the body, the edges and arm tips]. They drift from one to another by themselves.
const COATS = [['#7f8cff', '#ff9ecb'], ['#35b6d6', '#9dffe2'], ['#ff7f9f', '#ffd0a0'], ['#9a7bff', '#7fe3ff'], ['#2fc3a8', '#d8ffb4']].map((c) => c.map((x) => new THREE.Color(x)));

const J = 14, ARMS = 8, LEN = 4.5, WEB = 0.40, SEG = LEN / (J - 1), BODY = 0, EYE = 1, ARM = 2, SKIN = 3; // joints in an arm, its length in head sizes, how far along it the web reaches; the parts of the mesh
const base = Array.from({ length: ARMS }, (_, k) => { const a = ((k + 0.5) / ARMS) * Math.PI * 2; return [Math.cos(a), Math.sin(a)]; });

/** The mesh, in head sizes: mantle up along +y, face toward +z. `aT`: which part, then two or three numbers that say where on it. */
function creature() {
  const P = [], N = [], T = [], levels = [[], [], []];
  const grid = (rows, cols, make, steps) => {
    const at = P.length / 3; for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) { const [p, n, t] = make(i / rows, j / cols); P.push(...p); N.push(...n); T.push(...t); }
    steps.forEach(([a, b], l) => { for (let i = 0; i < rows; i += a) for (let j = 0; j < cols; j += b) { const q = at + i * (cols + 1) + j, r = q + b, s = q + a * (cols + 1); levels[l].push(q, s, r, r, s, s + b); } });
  };
  // the body: slices round an axis. A full, round mantle that hangs back a little, a soft neck, the head, and the crown the arms grow from
  const bulge = (y, c, h, r) => r * Math.sqrt(Math.max(0, 1 - ((y - c) / h) ** 2)), soft = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };
  const eyes = [0.98, Math.PI - 0.98], skin = (a, b) => { // a: from the tip of the mantle down to the mouth, b: round
    const th = b * Math.PI * 2 - Math.PI / 2, y0 = a < 0.9 ? 2.26 - 2.86 * (a / 0.9) ** 1.35 : -0.6; let r = soft(soft(bulge(y0, 1.20, 1.06, 0.97), bulge(y0, -0.08, 0.80, 0.68), 0.55), y0 < 0.4 ? 0.36 : 0, 0.2);
    if (y0 > 1.2) r = bulge(y0, 1.20, 1.06, 0.97); if (a >= 0.9) r = 0.50 * (1 - (a - 0.9) / 0.1); const c = Math.cos(th), s = Math.sin(th);
    for (const e of eyes) { const d = Math.acos(Math.max(-1, Math.min(1, Math.cos(th - e)))); r += 0.07 * Math.exp(-((d / 0.40) ** 2) - ((y0 - 0.12) / 0.24) ** 2); }
    return [c * r, y0, s * r * (y0 > 0.3 ? 0.94 : 1) - 0.26 * Math.max(0, Math.min(1, (y0 - 0.2) / 1.6)) ** 1.3]; // the mantle hangs back behind the eyes
  };
  // drawn back to front: the web, the arms, the body, the eyes
  for (let k = 0; k < ARMS; k++) grid(8, 8, (a, b) => [[0, 0, 0], [0, 0, 1], [SKIN, a, b, k]], [[1, 1], [2, 2], [4, 2]]);
  for (let k = 0; k < ARMS; k++) grid(44, 8, (a, b) => [[0, 0, 0], [0, 0, 1], [ARM, a, b * Math.PI * 2, k]], [[1, 1], [2, 1], [2, 2]]);
  grid(40, 40, (a, b) => { const e = 2e-3, p = skin(a, b), u = skin(Math.min(a + e, 1), b), v = skin(a, b + e), o = skin(Math.max(a - e, 0), b), w = skin(a, b - e), A = u.map((x, i) => x - o[i]), B = v.map((x, i) => x - w[i]); let n = [B[1] * A[2] - B[2] * A[1], B[2] * A[0] - B[0] * A[2], B[0] * A[1] - B[1] * A[0]]; const l = Math.hypot(...n); n = l < 1e-9 ? [0, a < 0.5 ? 1 : -1, 0] : n.map((x) => -x / l); if (n[0] * p[0] + n[1] * (p[1] - 0.8) + n[2] * (p[2] + 0.1) < 0 && a < 0.85) n = n.map((x) => -x); /* outward */ if (p[1] > 1.55) { const q = [p[0] / 0.94, (p[1] - 1.2) / 1.12, (p[2] + 0.22) / 0.88], m = Math.hypot(...q), k = Math.min(1, (p[1] - 1.55) / 0.5); n = n.map((x, i) => x + (q[i] / m - x) * k); } return [p, n, [BODY, a, b, 0]]; }, [[1, 1], [2, 2], [2, 2]]);
  for (const s of [1, -1]) grid(12, 18, (a, b) => { const f = a * Math.PI, g = b * Math.PI * 2, n = [Math.sin(f) * Math.cos(g), Math.cos(f), Math.sin(f) * Math.sin(g)], x = [s * 0.335, 0.06, 0.545]; return [[x[0] + n[0] * 0.205 + n[2] * s * 0.03, x[1] + n[1] * 0.235, x[2] + n[2] * 0.115], n, [EYE, a, b, s]]; }, [[1, 1], [2, 2], [2, 3]]);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 4)); g.userData.lods = levels.map((l) => new THREE.BufferAttribute(new Uint16Array(l), 1)); g.setIndex(g.userData.lods[0]); return g;
}

const INK = 70;

export class Octopuses {
  constructor(A, count) {
    this.n = count; const g = creature(), four = () => Array.from({ length: count }, () => new THREE.Vector4()), three = () => Array.from({ length: count }, () => new THREE.Color()); g.instanceCount = count;
    this.a = { iP: four(), iQ: four(), iM: four(), iL: four() }; this.data = new Float32Array(J * ARMS * 2 * count * 4); this.tex = new THREE.DataTexture(this.data, J, ARMS * 2 * count, THREE.RGBAFormat, THREE.FloatType);
    this.u = { uTime: { value: 0 }, uAmb: { value: new THREE.Color() }, tArm: { value: this.tex }, tEnv: { value: A.studio.map }, uEnvTurn: { value: 0 }, tNoise: { value: A.noise }, uShow: { value: 1 }, uB: { value: new THREE.Matrix3() }, uSun: { value: 1 }, uCa: { value: three() }, uCb: { value: three() }, ...Object.fromEntries(Object.entries(this.a).map(([k, value]) => [`${k}s`, { value }])) };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.u, side: THREE.DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      // iP: place + size. iQ: which way the body is turned. iM: how squeezed the mantle is, pallor, excitement, seed. iL: where it looks, how closed its eyes are, how much it is travelling.
      vertexShader: `attribute vec4 aT;uniform vec4 iPs[${count}],iQs[${count}],iMs[${count}],iLs[${count}];uniform mat3 uB;uniform sampler2D tArm;uniform float uTime;varying vec3 vN,vP,vW,vS,vE;varying vec4 vT;varying vec2 vR;flat varying int vI;
        vec3 turn(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
        vec3 joint(int i,int row){return texelFetch(tArm,ivec2(clamp(i,0,${J - 1}),row),0).xyz;}
        void arm(int k,float u,out vec3 P,out vec3 T,out vec3 S){                                                              // a smooth curve through the joints; S: the side the suckers are on
          int row=(gl_InstanceID*${ARMS}+k)*2;float s=min(u*${(J - 1).toFixed(1)},${(J - 1.001).toFixed(3)});int i=int(s);float t=s-float(i);vec3 b=joint(i,row),c=joint(i+1,row),a=i>0?joint(i-1,row):b*2.-c,d=i<${J - 2}?joint(i+2,row):c*2.-b;
          P=b+.5*t*(c-a+t*(2.*a-5.*b+4.*c-d+t*(3.*(b-c)+d-a)));T=normalize(.5*(c-a)+t*(2.*a-5.*b+4.*c-d)+1.5*t*t*(3.*(b-c)+d-a));S=mix(joint(i,row+1),joint(i+1,row+1),t);S=normalize(S-T*dot(S,T));}
        void main(){
          vec4 iP=iPs[gl_InstanceID],iQ=iQs[gl_InstanceID],iM=iMs[gl_InstanceID];vI=gl_InstanceID;vT=aT;vE=vec3(0.);float part=aT.x,c=iM.x;vT.y=part>1.5&&part<2.5?min(aT.y,.992):aT.y;vec3 p=position,n=normal;vR=vec2(0.);
          if(part<1.5){
            float m=smoothstep(.25,1.1,p.y);p.xz*=1.+m*(.05-.20*c);p.y*=1.+m*.07*c;p.xz*=1.+.012*sin(uTime*1.7+p.y*5.)*m;vS=position;if(part>.5)vE=normal;
            p=turn(iQ,p);n=turn(iQ,n);
          }else if(part<2.5){
            float u=vT.y,r=(.215*pow(1.-u,.80)+.016)*sqrt(clamp((1.-aT.y)/.04,0.,1.)),q=aT.z;vec3 P,T,S;arm(int(aT.w+.5),u,P,T,S);vec3 X=cross(T,S);float under=max(sin(q),0.);p=P+(X*cos(q)+S*sin(q)*(1.-.22*under))*r;n=normalize(X*cos(q)+S*sin(q));vR=vec2(cos(q),sin(q));
            float a=(aT.w+.5)/${ARMS}.*6.2831853;vS=vec3(cos(a),0.,sin(a))*(.35+u*3.6)+vec3(0.,-.5-u*3.4,0.)+vec3(-sin(a)*cos(q),sin(q)*.6,cos(a)*cos(q))*r;
          }else{                                                                                                              // the web: skin stretched from arm to arm, its edge hanging in an arc
            int k=int(aT.w+.5);float v=aT.z,u=.02+aT.y*${WEB}*(1.-.46*4.*v*(1.-v));vec3 P0,T0,S0,P1,T1,S1;arm(k,u,P0,T0,S0);arm((k+1)%${ARMS},u,P1,T1,S1);vec3 S=normalize(S0+S1);
            p=mix(P0,P1,v)-S*(.05-.30*u*4.*v*(1.-v));n=normalize(cross(P1-P0,T0+T1));vR=vec2(aT.y,v);float a=(aT.w+.5+v)/${ARMS}.*6.2831853;vS=vec3(cos(a),0.,sin(a))*(.35+u*3.6)+vec3(0.,-.5-u*3.4,0.);
          }
          vec3 w=uB*p*iP.w+iP.xyz;vW=w;vec4 m=viewMatrix*vec4(w,1.);vP=m.xyz;vN=mat3(viewMatrix)*(uB*n);gl_Position=projectionMatrix*m;}`,
      fragmentShader: `varying vec3 vN,vP,vW,vS,vE;varying vec4 vT;varying vec2 vR;flat varying int vI;uniform vec4 iMs[${count}],iLs[${count}];uniform vec3 uCa[${count}],uCb[${count}],uAmb;uniform float uTime,uShow,uSun;uniform sampler2D tNoise;${common}${env}
        void main(){
          float part=vT.x,seed=iMs[vI].w,flash=iMs[vI].y,joy=iMs[vI].z;vec4 L=iLs[vI];vec3 V=normalize(-vP),N=normalize(vN),ca=uCa[vI],cb=uCb[vI];bool away=dot(N,V)<0.;if(away)N=-N;
          float nv=clamp(dot(N,V),0.,1.),rim=pow(1.-nv,2.1),edge=pow(1.-nv,5.),sky=.5+.5*(vec4(N,0.)*viewMatrix).y;vec3 c;float a,glow=.55+.45*joy+1.5*flash;
          vec3 R=reflect(-V,N),sheen=min(envMap(R,1.8),vec3(2.5))*(.035+.55*edge);
          if(part<.5){                                                                                                        // the mantle: clear glass, with its small warm heart alight inside
            vec3 base=mix(ca,cb,smoothstep(.1,2.2,vS.y)*.55+.2*sky);float beat=.75+.25*sin(uTime*1.9+seed);
            vec3 view=normalize((vec4(V,0.)*viewMatrix).xyz);float heart=exp(-dot(vS.xy-vec2(0.,1.02),vS.xy-vec2(0.,1.02))*3.4)*nv*nv;
            vec2 cell=vec2(atan(vS.x,vS.z+.2)*3.2,vS.y*4.6),id=floor(cell),f=fract(cell)-.5;float h=hash21(id+seed),dotr=length(f-(hash22(id+seed)-.5)*.5),spot=smoothstep(.20,.04,dotr)*step(.50,h)*(.35+.65*pow(.5+.5*sin(uTime*(.7+h*1.4)+h*40.),2.));   // freckles of light, breathing
            float veil=texture2D(tNoise,vS.xy*.16+seed+uTime*.004).x,vein=pow(1.-abs(veil-.5)*2.,14.);
            c=base*(.13+.24*sky*sky)+base*rim*1.15+mix(base,vec3(1.),.45)*edge*.6+base*vein*.16+cb*spot*(.55+1.1*glow)+mix(cb,vec3(1.,.86,.66),.55)*heart*beat*(.55+.45*glow)+sheen;a=.20+.52*rim+.30*spot+.20*heart+.06*vein;
            float ck=smoothstep(.17,.02,length((vec3(abs(vS.x),vS.y,vS.z)-vec3(.56,-.17,.50))*vec3(1.,1.2,.7)));c=mix(c,vec3(1.,.42,.50)*.75,ck*(.30+.35*joy));a=max(a,ck*.45);   // the least blush under each eye
            float low=smoothstep(-.60,-.02,vS.y);a*=low*low;if(away){c*=.45;a*=.40;}                                                 // the head melts into the arms
          }else if(part<1.5){                                                                                                 // big, dark, glossy eyes that follow you
            if(away)discard;vec3 e=normalize(vE),ax=normalize(vec3(vT.w*.16+L.x*.30,L.y*.26,1.)),rt=normalize(cross(vec3(0.,1.,0.),ax)),upv=cross(ax,rt);float h=dot(e,rt),v=dot(e,upv),r=length(vec2(h,v)),f=dot(e,ax),shut=L.z,lid=mix(1.2,-.12,shut);
            if(e.z<-.1)discard;vec3 iris=mix(ca*.18,mix(ca,cb,.6),smoothstep(.25,-.85,v))*(.35+.55*smoothstep(.35,.85,r));float pupil=smoothstep(.70,.52,length(vec2(h*.92,v-.05)));c=mix(iris,vec3(.006,.008,.02),pupil);c=mix(c,vec3(.01,.012,.03),smoothstep(.80,.95,r));
            c+=vec3(1.7)*smoothstep(.21,.14,length(vec2(h+.26,v-.32)))+vec3(.9)*smoothstep(.10,.06,length(vec2(h-.26,v+.22)))+cb*.22*smoothstep(.62,.80,r)*smoothstep(.1,-.7,v)+sheen*.6;a=1.;
            if(v>lid){c=mix(ca,cb,.4)*(.35+.4*sky)+cb*smoothstep(.10,.0,v-lid)*.35;a=.92;}
          }else if(part<2.5){                                                                                                 // arms: clear, with a lit edge, two rows of beads, and pulses of light running to the tips
            if(away)discard;float u=vT.y;vec3 base=mix(ca,cb,smoothstep(.05,.95,u));float run=pow(.5+.5*sin(u*11.-uTime*1.9+vT.w*1.7+seed),10.)*smoothstep(.02,.25,u);
            c=base*(.14+.26*sky)+base*rim*.95+mix(base,vec3(1.),.4)*edge*.45+base*run*(.35+.8*glow)+cb*smoothstep(.75,1.,u)*(.35+.5*glow)+sheen*.7;a=(mix(.30,.20,u)+.42*rim+.18*run)*smoothstep(-.02,.10,u);
            float x=vR.x,s=17.*(1.-pow(1.-u,.20))/.20,cc=fract(s+(x>0.?.5:0.))-.5,d=length(vec2(cc*1.05,(abs(x)-.42)*1.35)),w=clamp(fwidth(s)*1.1,.02,1.),on=smoothstep(-.05,.35,vR.y)*(1.-smoothstep(.40,.95,w))*step(u,.94);float ring=smoothstep(.12+w,.0,abs(d-.24)),cup=smoothstep(.16,.02,d);
            c+=mix(cb,vec3(1.),.35)*(ring*.42+cup*.30*glow)*on;a+=(ring*.30+cup*.15)*on;
          }else{                                                                                                              // the web between them: the thinnest veil
            float u=vR.x,fold=pow(.5+.5*cos(vR.y*6.2832),2.),hem=smoothstep(.80,1.,u);vec3 base=mix(ca,cb,u*.7);c=base*(.10+.16*sky)+base*rim*.55+base*fold*.10+cb*hem*(.40+.4*glow);a=.13+.22*rim+.08*fold+.26*hem;}
          c+=mix(cb,vec3(1.),.4)*flash*(.25+.6*rim);c+=uAmb*.16*mix(ca,cb,.5);a=clamp(a+flash*.12,0.,1.)*uShow;c*=uSun;
          gl_FragColor=vec4(c*a*(part>.5&&part<1.5?1.:1.22),a);}`,
    }));
    this.mesh.renderOrder = 60;
    // With the camera lens on, sharpness is decided by depth, and glass leaves none. So its shape is written into the depth afterwards, unseen: the octopuses stay in focus.
    this.shape = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, side: THREE.DoubleSide, colorWrite: false, vertexShader: this.mesh.material.vertexShader, fragmentShader: 'void main(){gl_FragColor=vec4(0.);}' })); this.shape.frustumCulled = false; this.shape.renderOrder = 62; this.shape.material.transparent = true; this.shape.material.depthWrite = true;
    this.mesh.frustumCulled = false;

    // glowing ink, as some deep-sea ones have
    this.sp = { pos: new Float32Array(INK * 3), vel: new Float32Array(INK * 3), life: new Float32Array(INK), next: 0 }; const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(this.sp.pos, 3)); sg.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(INK * 2), 2));
    this.ink = new THREE.Points(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uH: { value: 900 }, tNoise: { value: A.noise }, uTint: { value: new THREE.Color() } },
      vertexShader: `attribute vec2 aK;uniform float uH;varying vec2 vK;void main(){vK=aK;vec4 m=modelViewMatrix*vec4(position,1.);float grown=1.-aK.x;gl_PointSize=uH*(.022+.085*sqrt(grown))*step(.001,aK.x);gl_Position=projectionMatrix*m;if(aK.x<=0.)gl_Position=vec4(9.,9.,9.,1.);}`,
      fragmentShader: `varying vec2 vK;uniform sampler2D tNoise;uniform vec3 uTint;void main(){vec2 q=gl_PointCoord*2.-1.;float r=length(q);if(r>1.)discard;float n=texture2D(tNoise,gl_PointCoord*.22+vK.y).x;float a=smoothstep(1.,.1,r+(n-.5)*.9)*smoothstep(0.,.5,vK.x),bit=smoothstep(.12,.0,r)*1.6;gl_FragColor=vec4(uTint*(a*.10+bit*vK.x*step(.5,fract(vK.y*7.))),1.);}` }));
    this.ink.frustumCulled = false; this.ink.renderOrder = 61;

    this.all = Array.from({ length: count }, (_, i) => ({
      i, x: 0, y: -0.9, vx: 0, vy: 0, ph: i * 1.7, size: [0.050, 0.037, 0.031][i % 3], deep: [0.98, 1.1, 1.2][i % 3], go: 0, joy: 0, joyAt: -99, pale: 0, lx: 0, ly: 0, shut: 0, blink: 1 + i * 0.9, seed: i * 12.9 + 1, reach: 0, home: i, stay: 5 + i * 4, coat: i, coatAt: 8 + i * 5, open: 0.8,
      ca: COATS[i][0].clone(), cb: COATS[i][1].clone(), m: new THREE.Vector3(0, 1, -0.4), q: new THREE.Quaternion(), chain: new Float32Array(ARMS * J * 3), at: new THREE.Vector3(),
    }));
    this.frame = -1; this.k = 1; this.v = new THREE.Vector3(); this.r = new THREE.Vector3(); this.up = new THREE.Vector3(); this.f = new THREE.Vector3(); this.X = new THREE.Vector3(); this.Z = new THREE.Vector3(); this.M4 = new THREE.Matrix4(); this.wave = [];
  }

  /** A touch or a click. Returns true if it landed on one of them. */
  boop(ctx) {
    if (!this.mesh.parent || ctx.frame - this.frame > 4) return false; const px = (ctx.ndc.x * ctx.aspect) / 2, py = ctx.ndc.y / 2; let hit = null, best = 9;
    for (const a of this.all) { const s = a.size * this.k, d = Math.hypot(a.x + a.m.x * s * 0.9 - px, a.y + a.m.y * s * 0.9 - py) / (s * 1.75 + (ctx.touch ? 0.018 : 0.006)); if (d < 1 && d < best) { best = d; hit = a; } }
    if (!hit) return false; const dx = hit.x - px || 0.01, dy = hit.y + 0.05 - py, l = Math.hypot(dx, dy); hit.joyAt = ctx.time; hit.flee = [dx / l, dy / l]; hit.spill = true; hit.coatAt = 1.6; hit.blink = 0.16; for (const a of this.all) if (a !== hit) this.wave.push([ctx.time + 0.25 + Math.hypot(a.x - hit.x, a.y - hit.y) * 0.8, a]); return true; // the others flush as the news reaches them
  }

  /** Asked for by name: the first one comes over to say hello, and waves an arm. */
  call(time) { this.guest = time; }

  /** Once a frame, for the scene on screen. place: a key of HOMES. dist: how far from the camera they swim (where the lens is sharp). */
  update(ctx, scene, cam, place, dist, show = 1) {
    if (this.mesh.parent !== scene) scene.add(this.mesh, this.shape, this.ink); this.mesh.visible = show > 0.01; this.shape.visible = this.mesh.visible && !ctx.lite && show > 0.99; this.ink.visible &&= this.mesh.visible; if (!this.mesh.visible) return;
    const seen = ctx.lite > 1 ? Math.min(2, this.n) : this.n; this.mesh.geometry.instanceCount = seen; detail(this.mesh.geometry, ctx.lite > 2 ? 2 : ctx.lite); if (this.frame !== ctx.frame) this.swim(ctx, place, seen);
    const H = 2 * Math.tan((cam.fov * Math.PI) / 360), { r, up, f, a: B, u } = this; r.setFromMatrixColumn(cam.matrixWorld, 0); up.setFromMatrixColumn(cam.matrixWorld, 1); f.setFromMatrixColumn(cam.matrixWorld, 2); u.uB.value.set(r.x, up.x, f.x, r.y, up.y, f.y, r.z, up.z, f.z);
    for (let i = 0; i < seen; i++) {
      const a = this.all[i], d = dist * a.deep, h = H * d; a.h = h; a.at.copy(cam.position).addScaledVector(f, -d).addScaledVector(r, a.x * h).addScaledVector(up, a.y * h);
      B.iP[i].set(a.at.x, a.at.y, a.at.z, a.size * this.k * h); B.iQ[i].set(a.q.x, a.q.y, a.q.z, a.q.w); B.iM[i].set(a.squeeze, a.pale, a.joy, a.seed); B.iL[i].set(a.lx, a.ly, a.shut, a.go); u.uCa.value[i].copy(a.ca); u.uCb.value[i].copy(a.cb); if (a.spill) { a.spill = false; this.puff(a); }
    }
    this.tex.needsUpdate = true; u.uTime.value = ctx.time % 1000; u.uAmb.value.copy(ctx.amb); u.uShow.value = show; u.uSun.value = { end: 0.85, play: 0.85 }[place] ?? 1; this.drift(ctx);
  }

  swim(ctx, place, seen) {
    const t = ctx.time, dt = Math.min(ctx.dt, 1 / 24), tall = ctx.aspect < 0.95, homes = HOMES[tall ? 'tall' : 'wide'][place] ?? HOMES.wide.hero, hw = ctx.aspect / 2, fresh = ctx.frame - this.frame > 6 || this.place !== place; this.frame = ctx.frame; this.k = tall ? 0.74 : ctx.css < 520 ? 1.15 : 1; const all = this.all.slice(0, seen), px = ctx.ndc.x * hw, py = ctx.ndc.y / 2;
    if (fresh) { this.place = place; all.forEach((a, i) => { a.home = i % homes.length; a.stay = 7 + i * 5; }); }
    if (fresh && !this.met) { this.met = true; all.forEach((a, i) => { const h = homes[a.home], s = Math.sign(h[0]) || 1; a.x = s * (hw + 0.2 + i * 0.05); a.y = h[1] / 2 - 0.1; a.new = true; }); } // the first time, they swim in from the sides
    this.wave = this.wave.filter(([at, a]) => { if (t < at) return true; a.flush = t; return false; });
    // the one nearest your pointer gets curious
    const near = ctx.pointerSeen && !ctx.overUI && !ctx.calm && ctx.idle < 9; let curious = null, best = tall ? 0.34 : 0.46; if (near) for (const a of all) { if (t - a.joyAt < 4) continue; const d = Math.hypot(a.x - px, a.y - py) * (a === this.curious ? 0.75 : 1); if (d < best) { best = d; curious = a; } } this.curious = curious;
    for (const a of all) {
      const s = a.size * this.k, long = LEN * s, scared = t - a.joyAt < 0.9; a.stay -= dt; if (a.stay < 0) { a.stay = 9 + Math.random() * 9; const free = homes.map((_, i) => i).filter((i) => !all.some((b) => b.home === i) && (tall ? homes[i][1] * a.y > 0 : homes[i][0] * a.x > 0)); /* on its own side: nobody crosses the logo or the cards */ if (free.length) a.home = free[(Math.random() * free.length) | 0]; } // time to move on
      const h = homes[a.home % homes.length], w = t * 0.19 + a.seed; let tx = h[0] * hw + Math.sin(w) * 0.022, ty = h[1] / 2 + Math.cos(w * 0.8) * 0.018; const dx = px - a.x, dy = py - a.y, d = Math.hypot(dx, dy);
      if (a === curious && !clear(place, tall, px, py, hw)) { const side = Math.sign(-dx) || 1; tx = Math.max(-hw + s * 2.4, Math.min(hw - s * 2.4, px + side * long * 0.52)); ty = Math.min(0.40, py + long * 0.30); if (clear(place, tall, tx, ty, hw)) { tx = h[0] * hw; ty = h[1] / 2; } }
      const guest = a.i === 0 && t - (this.guest ?? -99) < 9; if (guest && !scared) { const side = Math.sign(a.x) || 1; tx = side * hw * (tall ? 0.42 : 0.5); ty = tall ? 0.3 : 0.2; if (clear(place, tall, tx, ty, hw)) { tx = h[0] * hw; ty = h[1] / 2; } a.stay = 6; }
      if (scared && a.flee) { tx = a.x + a.flee[0] * 0.5; ty = a.y + a.flee[1] * 0.4; }
      tx = Math.max(-hw + s * 1.6, Math.min(hw - s * 1.6, tx)); ty = Math.max(-0.5 + long * 0.55, Math.min(0.46, ty));
      for (const b of all) if (b !== a) { const ex = a.x - b.x, ey = a.y - b.y, e = Math.hypot(ex, ey) + 1e-4, gap = (a.size + b.size) * this.k * 3.2; if (e < gap) { tx += (ex / e) * (gap - e); ty += (ey / e) * (gap - e) * 0.6; } }
      const ux = tx - a.x, uy = ty - a.y, far = Math.hypot(ux, uy) + 1e-5, trip = scared ? 1 : far > (a.go > 0.5 ? 0.05 : 0.13) ? 1 : 0; a.go += (trip - a.go) * (1 - Math.exp(-dt * (scared ? 14 : trip ? 3.2 : 1.8)));

      // breathing when it hangs; when it travels, quick squeezes of the mantle, each one a push, with a glide between
      a.ph += dt * (scared ? 11 : 1.25 + 3.7 * a.go) * (ctx.calm ? 0.4 : 1); const beat = Math.sin(a.ph), pulse = beat > 0 ? Math.pow(beat, 0.7) : 0, push = Math.max(0, Math.cos(a.ph - 0.35)) ** 2 * (beat > -0.2 ? 1 : 0); a.squeeze = (0.18 + 0.12 * beat) * (1 - a.go) + (0.05 + 0.95 * pulse) * a.go;
      const top = scared ? 0.95 : 0.30, sp = Math.min(top, far * 1.6) * (0.35 + 1.35 * push), ease = 1 - Math.exp(-dt * (scared ? 9 : 2.6)), g = a.go; a.vx += ((ux / far) * sp * g + ux * 0.9 * (1 - g) - a.vx) * ease; a.vy += ((uy / far) * sp * g + uy * 0.9 * (1 - g) + 0.012 * beat * (1 - g) - a.vy) * ease; if (!ctx.calm) a.vy += Math.max(-1, Math.min(1, ctx.drift)) * dt * 0.24; // scrolling is a current
      a.x += a.vx * dt; a.y += a.vy * dt;

      // which way the mantle points: up and back while it hangs, ahead while it travels
      const speed = Math.hypot(a.vx, a.vy), lead = g * Math.min(1, speed * 9), m = this.v.set(0.20 * Math.sin(t * 0.23 + a.seed) + a.vx * 1.2, 1, -0.30).multiplyScalar(1 - lead).add(this.X.set((a.vx / (speed + 1e-4)) * 1.1, (a.vy / (speed + 1e-4)) * 1.1 + 0.12, -0.22).multiplyScalar(lead)).normalize(); a.m.lerp(m, 1 - Math.exp(-dt * (scared ? 9 : 2.4))).normalize();
      const yaw = 0.20 * Math.sin(t * 0.17 + a.seed * 2) - Math.sign(a.x) * 0.22 * (1 - g) + a.lx * 0.22, Z = this.Z.set(Math.sin(yaw), 0.05, Math.cos(yaw)); Z.addScaledVector(a.m, -Z.dot(a.m)).normalize(); const X = this.X.crossVectors(a.m, Z); this.M4.makeBasis(X, a.m, Z); a.q.setFromRotationMatrix(this.M4);

      // eyes, feeling, colour
      const e = 1 - Math.exp(-dt * 5), watch = near && d < 0.8, age = t - a.joyAt, flush = Math.max(0, 1 - Math.abs(t - (a.flush ?? -99) - 0.4) * 2); a.lx += ((watch ? Math.max(-1, Math.min(1, dx * 4)) : Math.sin(t * 0.31 + a.seed) * 0.5) - a.lx) * e; a.ly += ((watch ? Math.max(-1, Math.min(1, dy * 4)) : Math.sin(t * 0.27 + a.seed * 2) * 0.3) - a.ly) * e;
      a.blink -= dt; if (a.blink < 0) a.blink = 3 + Math.random() * 6; const lid = a.blink < 0.22 ? Math.sin((a.blink / 0.22) * Math.PI) : 0, sleepy = ctx.idle > 20 ? 0.45 : 0; a.shut += (Math.max(lid, sleepy) - a.shut) * (1 - Math.exp(-dt * (lid ? 30 : 5)));
      a.pale += ((age < 0.75 ? 1 : flush * 0.7) - a.pale) * (1 - Math.exp(-dt * (age < 0.75 ? 26 : 2.6))); a.joy += ((a === curious ? 0.7 : age < 5 ? 0.9 : 0) - a.joy) * (1 - Math.exp(-dt * 3));
      a.coatAt -= dt; if (a.coatAt < 0) { a.coatAt = 14 + Math.random() * 14; a.coat = (a.coat + 1 + ((Math.random() * (COATS.length - 1)) | 0)) % COATS.length; } const ce = 1 - Math.exp(-dt * 0.9); a.ca.lerp(COATS[a.coat][0], ce); a.cb.lerp(COATS[a.coat][1], ce);
      const wave = guest && !scared && g < 0.6, can = wave || (a === curious && d < long * 1.12 && g < 0.6) ? 1 : 0; a.reach += (can - a.reach) * (1 - Math.exp(-dt * (can ? 2.6 : 3.5))); if (wave) { a.tx = a.x - Math.sign(a.x || 1) * long * (0.55 + 0.12 * Math.sin(t * 5)); a.ty = a.y + long * (0.42 + 0.06 * Math.cos(t * 5)); } else { a.tx = px; a.ty = py; } this.arms(a, t, dt, s, pulse, a.tx, a.ty, a.new); a.new = false;
    }
  }

  /** The eight arms. First the shape the muscles are after, joint by joint out from the head; then every joint moves toward it through thick water, the tip slowest. */
  arms(a, t, dt, s, pulse, px, py, jump) {
    const { m, q } = a, g = a.go, D = this.data, C = a.chain, mx = m.x, my = m.y, mz = m.z, X = this.X.set(1, 0, 0).applyQuaternion(q), Z = this.Z.set(0, 0, 1).applyQuaternion(q), xx = X.x, xy = X.y, xz = X.z, zx = Z.x, zy = Z.y, zz = Z.z;
    const umbrella = 0.86 + 0.24 * Math.sin(a.ph * 0.5), want = umbrella * (1 - g) + (0.10 + 0.42 * (1 - pulse) * (1 - pulse)) * g; a.open += (want - a.open) * (1 - Math.exp(-dt * 6)); const open = a.open;
    let best = -1, bd = -9; if (a.reach > 0.02) { const dx = px - a.x, dy = py - a.y, l = Math.hypot(dx, dy) + 1e-4; for (let k = 0; k < ARMS; k++) { const [c, z] = base[k], w = ((xx * c + zx * z) * dx + (xy * c + zy * z) * dy) / l + (k === a.hand ? 0.35 : 0) + (xz * c + zz * z) * 0.25; if (w > bd) { bd = w; best = k; } } a.hand = best; }
    for (let k = 0; k < ARMS; k++) {
      const [c, z] = base[k], ex = xx * c + zx * z, ey = xy * c + zy * z, ez = xz * c + zz * z, len = Math.hypot(open, 1), oa = open / len, ob = 1 / len; // e: straight out from the body at this arm
      let dx = ex * oa - mx * ob, dy = ey * oa - my * ob, dz = ez * oa - mz * ob, nx = -ex * ob - mx * oa, ny = -ey * ob - my * oa, nz = -ez * ob - mz * oa, wx = a.x + (ex * 0.30 - mx * 0.42) * s, wy = a.y + (ey * 0.30 - my * 0.42) * s, wz = (ez * 0.30 - mz * 0.42) * s;
      const o = k * J * 3, row = (a.i * ARMS + k) * 2 * J * 4, sd = a.seed + k * 2.4, lazy = Math.sin(t * 0.33 + sd), curl = -(0.46 + 0.20 * Math.sin(t * 0.21 + sd * 1.7)) * (1 - g * 0.85), hand = k === best ? a.reach : 0, bx = wx, by = wy, bz = wz;
      C[o] = wx; C[o + 1] = wy; C[o + 2] = wz; put(D, row, 0, 0 + ex * 0.30 - mx * 0.42, ey * 0.30 - my * 0.42, ez * 0.30 - mz * 0.42, nx, ny, nz);
      for (let j = 1; j < J; j++) {
        const u = j / (J - 1), tip = Math.max(0, (u - 0.5) / 0.5), droop = (0.17 + 0.05 * lazy) * (1 - tip) * open, roll = 0.15 * Math.sin(t * 1.15 - u * 5.5 + sd) * (0.3 + u) * (1 - g * 0.35), K = droop * (1 - g) + curl * tip * tip * 1.9 * (1 - g * 0.6) + roll, side = (0.13 * Math.sin(t * 0.47 + sd * 3.1 - u * 3) + 0.10 * lazy * tip) * (1 - g * 0.7);
        let cs = Math.cos(K), sn = Math.sin(K), ax = dx * cs + nx * sn, ay = dy * cs + ny * sn, az = dz * cs + nz * sn; nx = nx * cs - dx * sn; ny = ny * cs - dy * sn; nz = nz * cs - dz * sn;
        const bnx = ay * nz - az * ny, bny = az * nx - ax * nz, bnz = ax * ny - ay * nx; cs = Math.cos(side); sn = Math.sin(side); dx = ax * cs + bnx * sn; dy = ay * cs + bny * sn; dz = az * cs + bnz * sn;
        wx += dx * SEG * s; wy += dy * SEG * s; wz += dz * SEG * s; let gx = wx, gy = wy, gz = wz;
        if (hand > 0.01) { // this arm goes to feel your pointer, and its tip curls round it
          const f = Math.min(1, u / 0.80), i = 1 - f, ow = 1.5 * s, mxp = bx + (ex * 0.9 - mx * 0.4) * LEN * 0.30 * s, myp = by + (ey * 0.9 - my * 0.4) * LEN * 0.30 * s; let hx = i * i * bx + 2 * i * f * mxp + f * f * px, hy = i * i * by + 2 * i * f * myp + f * f * py, hz = i * i * bz + 2 * i * f * (bz + ow) + f * f * 0.6 * s;
          if (u > 0.80) { const r = (u - 0.8) / 0.2, an = r * 4.6 + t * 0.6; hx = px + Math.cos(an) * s * 0.42 * (1 - r * 0.4); hy = py + Math.sin(an) * s * 0.42 * (1 - r * 0.4); hz = 0.6 * s + r * 0.4 * s; } gx += (hx - gx) * hand; gy += (hy - gy) * hand; gz += (hz - gz) * hand;
        }
        const p = o + j * 3, follow = jump ? 1 : 1 - Math.exp(-dt * (17 - 12.5 * u) * (1 + hand * 0.8)); let x = C[p] + (gx - C[p]) * follow, y = C[p + 1] + (gy - C[p + 1]) * follow, zed = C[p + 2] + (gz - C[p + 2]) * follow; const qx = x - C[p - 3], qy = y - C[p - 2], qz = zed - C[p - 1], l = (SEG * s) / (Math.hypot(qx, qy, qz) + 1e-9), st = hand > 0.01 ? 1 + (Math.min(1.25, 1 / l) - 1) * hand : 1; // arms do not stretch (much)
        x = C[p - 3] + qx * l * st; y = C[p - 2] + qy * l * st; zed = C[p - 1] + qz * l * st; C[p] = x; C[p + 1] = y; C[p + 2] = zed; put(D, row, j, (x - a.x) / s, (y - a.y) / s, zed / s, nx, ny, nz);
      }
    }
  }

  puff(a) {
    this.ink.material.uniforms.uTint.value.copy(a.cb);
    const S = this.sp, K = this.ink.geometry.attributes.aK; for (let j = 0; j < 26; j++) { const k = S.next; S.next = (S.next + 1) % INK; const g = Math.random() * 6.283, sp = (0.02 + Math.random() * 0.10) * a.h; S.pos.set([a.at.x, a.at.y, a.at.z], k * 3); for (let c = 0; c < 3; c++) S.vel[k * 3 + c] = this.r.getComponent(c) * (Math.cos(g) * sp - (a.flee?.[0] ?? 0) * 0.10 * a.h) + this.up.getComponent(c) * (Math.sin(g) * sp - (a.flee?.[1] ?? 0) * 0.10 * a.h); S.life[k] = 0.7 + Math.random() * 0.3; K.setXY(k, S.life[k], Math.random()); } this.ink.visible = true; }
  drift(ctx) {
    const S = this.sp, K = this.ink.geometry.attributes.aK; let any = false; for (let k = 0; k < INK; k++) { if (S.life[k] <= 0) continue; any = true; S.life[k] -= ctx.dt * 0.32; for (let c = 0; c < 3; c++) { S.vel[k * 3 + c] *= Math.exp(-ctx.dt * 1.8); S.pos[k * 3 + c] += S.vel[k * 3 + c] * ctx.dt; } K.setX(k, Math.max(0, S.life[k])); }
    this.ink.visible = any; if (any) { K.needsUpdate = true; this.ink.geometry.attributes.position.needsUpdate = true; this.ink.material.uniforms.uH.value = ctx.h; }
  }
}

/** One joint into the texture: where it is, and which way the suckers face there. */
function put(D, row, j, x, y, z, nx, ny, nz) { const a = row + j * 4, b = a + J * 4; D[a] = x; D[a + 1] = y; D[a + 2] = z; D[b] = nx; D[b + 1] = ny; D[b + 2] = nz; }

// Where the words are, so nobody swims in front of them: [middle x, middle y, half width, half height], x as a share of half the screen's width, y of half its height.
const WORDS = { wide: { work: [[0, 0, 0.52, 0.62], [-0.86, -0.5, 0.2, 0.5]], skills: [[-0.8, -0.8, 0.3, 0.25], [0, 0.42, 0.4, 0.2]], build: [[-0.62, 0.0, 0.34, 0.42], [0.62, 0.0, 0.34, 0.42], [-0.86, -0.8, 0.2, 0.3]], play: [[-0.78, -0.66, 0.26, 0.4]], end: [[0, -0.5, 0.6, 0.55]] }, tall: { work: [[0, 0, 1, 0.34], [0, -0.82, 1, 0.2]], build: [[0, -0.6, 1, 0.5]], play: [[0, -0.76, 1, 0.24]], end: [[0, -0.6, 1, 0.5]], skills: [[0, -0.85, 1, 0.16]] } };
function clear(place, tall, x, y, hw) { return (WORDS[tall ? 'tall' : 'wide'][place] ?? []).some(([cx, cy, w, h]) => Math.abs(x / hw - cx) < w && Math.abs(y * 2 - cy) < h); }
