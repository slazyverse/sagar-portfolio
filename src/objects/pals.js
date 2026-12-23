import * as THREE from 'three';
import { common, env } from '../core/glsl.js';

/** Lumi: small creatures of the site's own, half moon jellyfish (a glassy pulsing bell, trailing ribbons of light) and half dumbo octopus (ear fins that
 *  flap, short curling arms, big eyes). A few of them keep you company wherever there is open water. They are curious, never afraid: the nearest one swims
 *  over to look at your pointer, the others watch it, and a touch makes them glow, giggle and pass it on.
 *
 *  They live in screen space (x, y in screen heights from the middle), so the same ones follow you from place to place and never crowd the words.
 *  All of them are one draw call. */

// Where they like to be, as [x, y]: x is a share of half the screen's width, y a share of half its height. They keep off the text, the cards and the menu.
const HOMES = {
  wide: {
    hero: [[-0.68, 0.36], [0.66, 0.02], [-0.55, -0.34], [0.5, -0.55], [0.36, 0.62]], work: [[-0.8, 0.6], [0.86, -0.42], [0.62, 0.7], [-0.56, -0.74], [0.9, 0.2]],
    skills: [[0.8, 0.38], [-0.76, 0.42], [0.72, -0.62], [-0.42, -0.72], [0.34, 0.74]], build: [[0.8, -0.6], [-0.8, 0.62], [0.72, 0.6], [-0.34, -0.72], [0.16, 0.76]],
    play: [[-0.72, 0.56], [0.7, 0.5], [0.2, 0.72], [-0.3, 0.44], [0.86, -0.06]], end: [[-0.68, 0.16], [0.68, 0.32], [-0.6, -0.42], [0.62, -0.36], [-0.34, 0.66]],
  },
  tall: {
    hero: [[-0.62, 0.52], [0.62, -0.42], [-0.5, -0.6]], work: [[-0.5, -0.52], [0.56, -0.62], [-0.56, 0.6]], skills: [[0.68, -0.8], [-0.7, 0.56], [0.72, 0.42]],
    build: [[-0.6, 0.62], [0.6, 0.52], [0.66, -0.78]], play: [[-0.5, 0.62], [0.6, 0.46], [0.1, -0.52]], end: [[-0.7, 0.08], [0.7, -0.06], [0.62, 0.62]],
  },
};
const COATS = [['#ffb3c8', '#8a6bff'], ['#8ff2df', '#3c8dff'], ['#ffd2a1', '#ff6f91'], ['#c9b6ff', '#4fd3ff'], ['#d5ffb8', '#2fc6a4']];
const BELL = 0, EYE = 1, EAR = 2, ARM = 3, RIBBON = 4, FRONT = 5, SPARKS = 90;

/** One creature in unit size (bell radius 1, face toward +z). `aT`: which part, how far along it, how far across, and which one of its kind. */
function creature() {
  const P = [], N = [], C = [], T = [], I = []; const v = (p, n, c, t) => { P.push(...p); N.push(...n); C.push(...c); T.push(...t); return P.length / 3 - 1; };
  const grid = (rows, cols, make, flip = false) => { const at = P.length / 3; for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) v(...make(i / rows, j / cols)); for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = at + i * (cols + 1) + j, b = a + 1, c = a + cols + 1, d = c + 1; I.push(...(flip ? [a, b, c, b, d, c] : [a, c, b, b, c, d])); } };
  const bell = (part) => (a, b) => { const f = a * 1.98, g = b * Math.PI * 2, r = Math.sin(f), y = Math.cos(f) * 0.96, scallop = Math.max(0, (a - 0.78) / 0.22) ** 1.5 * (0.07 - 0.13 * Math.abs(Math.cos(g * 4))), s = Math.sin(g), c = Math.cos(g); return [[r * c, y + scallop, r * s], [r * c, Math.cos(f), r * s], [0, 0, 0], [part, a, b, 0]]; };
  // drawn back to front: ribbons, arms, the far side of the bell, ears, the near side, eyes
  for (let k = 0; k < 6; k++) { const an = (k / 6) * Math.PI * 2 + 0.4; grid(14, 1, (a, b) => [[0, 0, 0], [Math.cos(an), 0, Math.sin(an)], [an, k, 0], [RIBBON, a, b * 2 - 1, k]]); }
  for (let k = 0; k < 8; k++) { const an = (k / 8) * Math.PI * 2 + 0.2; grid(9, 6, (a, b) => { const q = b * Math.PI * 2; return [[Math.cos(q), Math.sin(q), 0], [Math.cos(q), Math.sin(q), 0], [an, k, 0], [ARM, a, b, k]]; }); }
  grid(20, 40, bell(BELL), true);
  for (const s of [-1, 1]) grid(8, 6, (a, b) => { const w = 0.33 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.10 + 0.90 * a * a * 0.62 + 0.28 * a)), 0.7) * Math.sqrt(1 - Math.max(0, (a - 0.62) / 0.38) ** 2.2), y = b * 2 - 1; return [[s * a * 0.70, y * w + a * 0.22 - a * a * 0.05, 0], [0, 0, 1], [s * 0.82, 0.3, 0.02], [EAR, a, y, s]]; }, s < 0);
  grid(20, 40, bell(FRONT), true);
  for (const s of [-1, 1]) grid(9, 14, (a, b) => { const f = a * Math.PI, g = b * Math.PI * 2, n = [Math.sin(f) * Math.cos(g), Math.cos(f), Math.sin(f) * Math.sin(g)]; return [n, n, [s * 0.37, -0.02, 0.9], [EYE, a, b, s]]; }, true);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 4)); g.setIndex(I); return g;
}

export class Pals {
  constructor(A, count) {
    // What each one is doing goes in as plain numbers, not as buffers: rewriting five tiny buffers every frame made light graphics drivers wait 2 to 3 ms.
    this.n = count; const g = creature(), four = () => Array.from({ length: count }, () => new THREE.Vector4()); g.instanceCount = count; this.a = { iP: four(), iQ: four(), iM: four(), iL: four(), iV: four() };
    this.u = { uTime: { value: 0 }, uAmb: { value: new THREE.Color() }, uCa: { value: COATS.map((c) => new THREE.Color(c[0])) }, uCb: { value: COATS.map((c) => new THREE.Color(c[1])) }, tEnv: { value: A.studio.map }, uEnvTurn: { value: 0 }, uShow: { value: 1 }, ...Object.fromEntries(Object.entries(this.a).map(([k, value]) => [`${k}s`, { value }])) };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      // iP: place + size. iQ: which way it is turned. iM: phase, coat, joy, glow. iL: where it looks, how closed its eyes are, seed. iV: its speed, in its own frame.
      vertexShader: `attribute vec3 aC;attribute vec4 aT;uniform vec4 iPs[${count}],iQs[${count}],iMs[${count}],iLs[${count}],iVs[${count}];uniform vec3 uCa[${COATS.length}],uCb[${COATS.length}];uniform float uTime;varying vec3 vN,vP,vO,vCa,vCb;varying vec4 vT,vM;varying vec3 vL;varying float vFace;
        vec3 turn(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
        vec3 squeeze(vec3 p,float c){float rim=smoothstep(.55,-.35,p.y);p.xz*=1.+.07*(1.-c)*rim-.20*c*rim;p.y=p.y*(1.+.10*c)+.05*c;return p;}   // the bell closes from the rim, and grows a little taller
        void main(){
          vec4 iP=iPs[gl_InstanceID],iQ=iQs[gl_InstanceID],iM=iMs[gl_InstanceID],iL=iLs[gl_InstanceID];vec3 iV=iVs[gl_InstanceID].xyz;
          float part=aT.x,u=aT.y,ph=iM.x,c=pow(.5+.5*sin(ph),1.6),joy=iM.z;vec3 p=position,n=normal;vO=position;vT=aT;vM=iM;vL=iL.xyz;vFace=1.;int k=int(iM.y+.5);vCa=uCa[k];vCb=uCb[k];
          if(part<.5||part>4.5)p=squeeze(p,c);
          else if(part<1.5){vec3 e=aC+vec3(iL.xy*vec2(.05,.045),0.);vec3 at=squeeze(e,c);float shut=max(iL.z,0.);p=at+position*vec3(.185,.205*(1.-.9*shut),.12)*(1.+.12*joy);}
          else if(part<2.5){float fl=sin(ph-.7)*.55+.25+joy*.4*sin(uTime*16.);p=vec3(p.x,p.y,-sin(fl)*u*u*.62);p.x*=cos(fl*.8*u);p+=squeeze(aC,c);n=normalize(vec3(sin(fl)*sign(aC.x)*.6,.1,1.));}
          else{                                                                                                                                 // arms and ribbons hang from under the bell and lag behind its movement
            vec3 e=vec3(cos(aC.x),0.,sin(aC.x)),t=vec3(-e.z,0.,e.x);float w=sin(ph-1.1-u*3.2+aC.y*.5),L=part<3.5?.95:2.7;
            vec3 m=e*((part<3.5?.50:.34)-.12*c+(part<3.5?.24*sin(u*2.9)+.10*u*u:.10*sin(u*4.+aC.y))+w*.09*u)+t*sin(uTime*.9+aC.y*1.7-u*(part<3.5?2.:4.))*(part<3.5?.06:.16)*u-vec3(0.,.20+u*L*(1.-.08*c),0.);
            m-=iV*u*(.35+u)*(part<3.5?.8:2.1);if(part<3.5)m.y+=.22*u*u*u;
            float r=part<3.5?.105*(1.-.78*u)+.012:.034*(1.-.55*u);p=m+(part<3.5?(e*position.x+t*position.y)*r:t*aT.z*r);n=part<3.5?normalize(e*position.x+t*position.y):e;}
          vec3 w=turn(iQ,p)*iP.w+iP.xyz;vec4 m=viewMatrix*vec4(w,1.);vP=m.xyz;vN=mat3(viewMatrix)*turn(iQ,n);if(part>.5&&part<1.5)vFace=normalize(mat3(viewMatrix)*turn(iQ,normalize(vec3(aC.x*.9,0.,aC.z)))).z;gl_Position=projectionMatrix*m;}`,
      fragmentShader: `varying vec3 vN,vP,vO,vCa,vCb;varying vec4 vT,vM;varying vec3 vL;varying float vFace;uniform float uTime,uShow;uniform vec3 uAmb;${common}${env}
        void main(){
          float part=vT.x,joy=vM.z,glow=vM.w;bool front=gl_FrontFacing;vec3 V=normalize(-vP),N=normalize(vN);if(dot(N,V)<0.)N=-N;float nv=clamp(dot(N,V),0.,1.),rim=pow(1.-nv,2.2),sky=.5+.5*N.y;vec3 c;float a;
          vec3 sheen=min(envMap(reflect(-V,N),2.),vec3(2.5))*(.05+.6*pow(1.-nv,4.));
          if(part<.5||part>4.5){
            if((part>4.5)!=front)discard;float g=vT.z*TAU,up=vO.y,far=part<.5?1.:0.;vec3 base=mix(vCb,vCa,smoothstep(-.35,.8,up));
            float canals=pow(.5+.5*cos(g*16.),6.)*smoothstep(.95,.5,up)*smoothstep(-.4,-.1,up),lobe=length(vO.xz),petal=smoothstep(.055,.015,abs(lobe-.30-.13*cos(g*4.))-.012)*smoothstep(.45,.75,up);   // fine canals, and the moon jelly's four-leaf mark
            vec2 cell=vec2(g*2.55,up*7.);vec2 id=floor(cell),f=fract(cell)-.5;float h=hash21(id+3.7),dot_=smoothstep(.20,.05,length(f-(hash22(id)-.5)*.5))*step(.55,h)*smoothstep(.55,.0,up)*(.35+.65*sin(uTime*(1.+h*2.)+h*40.)*.5+.35);
            float hem=smoothstep(.90,1.,vT.y);
            c=base*(.16+.40*sky*sky)+base*rim*1.05+mix(base,vec3(1.),.35)*(canals*.07+petal*(.30+.9*glow)+hem*.40)+vCa*dot_*(.55+1.6*glow)+base*glow*.35+sheen*(1.-far)+uAmb*.18*base;a=clamp(.24+.50*rim+.25*hem+petal*.25+canals*.05,0.,.92)*(far>.5?.55:1.);
            if(far<.5&&vO.z>0.){vec2 q=vO.xy;                                                                                                    // the face: warm cheeks and a small smile
              float ck=smoothstep(.15,.03,length((q-vec2(sign(q.x)*.56,-.20))*vec2(1.,1.25)));c=mix(c,vec3(1.,.36,.42)*.62,ck*(.42+.4*joy));a=max(a,ck*.5);
              vec2 s=q-vec2(0.,-.085);float arc=smoothstep(.030,.012,abs(length(s*vec2(1.,1.15))-.095))*smoothstep(-.005,-.03,s.y),open=smoothstep(.10,.085,length((s-vec2(0.,-.03))*vec2(1.,1.1)))*smoothstep(-.02,-.04,s.y)*smoothstep(.3,.7,joy);float m=max(arc,open);c=mix(c,vec3(.05,.012,.05)+vec3(.5,.1,.16)*open*.5,m*.9);a=max(a,m*.95);}
          }else if(part<1.5){                                                                                                                     // eyes: dark and glossy, two highlights; happy ones close into little arcs
            if(vFace<.05||!front)discard;vec3 n=normalize(vO);if(joy>.45){float d=abs(length(vec2(n.x,n.y+.62))-.92);a=smoothstep(.20,.12,d)*step(-.12,n.y)*step(.0,n.z);if(a<.02)discard;c=vec3(.015,.01,.03);}
            else{vec3 look=normalize(vec3(vL.xy*.35,1.));float ir=smoothstep(.62,.80,dot(n,look));c=mix(vec3(.012,.012,.028),mix(vCb,vCa,.35)*(.10+.42*smoothstep(.35,-.7,n.y)),ir);c=mix(c,vec3(.004),smoothstep(.90,.93,dot(n,look)));
              c+=vec3(1.5)*smoothstep(.930,.955,dot(n,normalize(vec3(-.30+vL.x*.2,.42+vL.y*.2,.85))))+vec3(.9)*smoothstep(.975,.988,dot(n,normalize(vec3(.34+vL.x*.2,-.30+vL.y*.2,.86))))+sheen*.4;a=1.;}
            a*=smoothstep(.05,.3,vFace);
          }else if(part<2.5){float e=1.-abs(vT.z);vec3 base=mix(vCa,vCb,vT.y*.7);c=base*(.12+.34*sky)+base*(smoothstep(.25,.0,e)+smoothstep(.85,1.,vT.y))*.5+base*rim*.4+base*glow*.4+vCa*.08*pow(.5+.5*cos(vT.z*9.),3.);a=.50+.3*smoothstep(.3,.0,e);}
          else if(part<3.5){vec3 base=mix(vCb,vCa,vT.y);float cup=smoothstep(.55,.95,sin(vT.y*40.))*smoothstep(.10,.02,abs(vT.z-.5)-.02);c=base*(.10+.30*sky)+base*rim*.8+vCa*cup*.22+base*glow*.5+sheen*.5;a=mix(.72,.35,vT.y);}
          else{float x=vT.z,run=pow(.5+.5*sin(vT.y*24.-uTime*2.4+vT.w*2.),10.);c=mix(vCa,vCb,vT.y)*(.20+run*(.9+2.*glow))*exp(-x*x*1.5);a=(.22+.3*run)*(1.-x*x);float end=smoothstep(1.,.55,vT.y);c*=end;a*=end;}
          a*=uShow;gl_FragColor=vec4(c*a*(part<1.5&&part>.5?1.:1.18)+(part>3.5&&part<4.5?c*.25*uShow:vec3(0.)),a);}`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 60;

    // the sparkle of a touch
    this.sp = { pos: new Float32Array(SPARKS * 3), vel: new Float32Array(SPARKS * 3), life: new Float32Array(SPARKS), next: 0 }; const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(this.sp.pos, 3)); sg.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(SPARKS * 4), 4));
    this.sparks = new THREE.Points(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uH: { value: 900 } },
      vertexShader: `attribute vec4 aK;uniform float uH;varying vec4 vK;void main(){vK=aK;vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=uH*.016*(.4+.6*aK.w);gl_Position=projectionMatrix*m;if(aK.w<=0.)gl_Position=vec4(9.,9.,9.,1.);}`,
      fragmentShader: `varying vec4 vK;void main(){float r=length(gl_PointCoord*2.-1.);if(r>1.)discard;gl_FragColor=vec4(vK.rgb*(exp(-r*r*6.)*1.6+smoothstep(.25,.0,r))*vK.w,1.);}` }));
    this.sparks.frustumCulled = false; this.sparks.renderOrder = 61;

    this.all = Array.from({ length: count }, (_, i) => ({ i, x: 0, y: -0.8, vx: 0, vy: 0, ph: i * 1.7, beat: 1.75 + (i % 3) * 0.22, size: [0.058, 0.043, 0.05, 0.036, 0.045][i % 5], deep: [1, 1.12, 0.92, 1.22, 1.05][i % 5], yaw: 0, pitch: 0, roll: 0, spin: 0, joy: 0, joyAt: -99, glow: 0, lx: 0, ly: 0, shut: 0, blink: 1 + i * 0.9, seed: i * 12.9 }));
    this.frame = -1; this.last = -99; this.place = ''; this.q = new THREE.Quaternion(); this.e = new THREE.Euler(0, 0, 0, 'ZYX'); this.v = new THREE.Vector3(); this.r = new THREE.Vector3(); this.up = new THREE.Vector3(); this.f = new THREE.Vector3(); this.order = [...this.all]; this.wave = []; this.k = 1;
  }

  /** A touch or a click. Returns true if it landed on one of them. */
  boop(ctx) {
    if (!this.mesh.parent || ctx.frame - this.frame > 2) return false; const px = (ctx.ndc.x * ctx.aspect) / 2, py = ctx.ndc.y / 2; let hit = null, best = 9;
    for (const a of this.all) { const d = Math.hypot(a.x - px, a.y - py) / (a.size * this.k * 1.35 + (ctx.touch ? 0.018 : 0.006)); if (d < 1 && d < best) { best = d; hit = a; } }
    if (!hit) return false; this.cheer(hit, ctx.time, 1); for (const a of this.all) if (a !== hit) this.wave.push([ctx.time + 0.18 + Math.hypot(a.x - hit.x, a.y - hit.y) * 0.9, a]); return true; // the joy runs on to the others
  }
  cheer(a, time, power) { a.joyAt = time; a.joyFor = 1.1 + power * 0.7; a.vy += 0.16 * power + 0.05; a.spin = power > 0.6 ? Math.PI * 2 : 0; a.burst = power; }

  /** Once a frame, for the scene on screen. place: a key of HOMES. dist: how far from the camera they swim (where the lens is sharp). */
  update(ctx, scene, cam, place, dist, show = 1) {
    if (this.mesh.parent !== scene) scene.add(this.mesh, this.sparks); this.mesh.visible = this.sparks.visible = show > 0.01; if (!this.mesh.visible) return;
    if (this.frame !== ctx.frame) this.swim(ctx, place);
    const H = 2 * Math.tan((cam.fov * Math.PI) / 360), { r, up, f, v, a: B } = this; r.setFromMatrixColumn(cam.matrixWorld, 0); up.setFromMatrixColumn(cam.matrixWorld, 1); f.setFromMatrixColumn(cam.matrixWorld, 2).negate();
    this.order.sort((a, b) => b.deep - a.deep); this.order.forEach((a, i) => {
      const d = dist * a.deep, h = H * d; v.copy(cam.position).addScaledVector(f, d).addScaledVector(r, a.x * h).addScaledVector(up, a.y * h); (a.at ??= new THREE.Vector3()).copy(v); a.h = h;
      this.e.set(a.pitch, a.yaw, a.roll); this.q.setFromEuler(this.e); v.set(a.vx, a.vy, 0).applyQuaternion(this.q.clone().invert()); B.iV[i].set(v.x / a.size * 0.16, v.y / a.size * 0.16, v.z / a.size * 0.16, 0);
      this.q.premultiply(cam.quaternion); B.iQ[i].set(this.q.x, this.q.y, this.q.z, this.q.w); B.iP[i].set(a.at.x, a.at.y, a.at.z, a.size * this.k * h); B.iM[i].set(a.ph, a.i % COATS.length, a.joy, a.glow); B.iL[i].set(a.lx, a.ly, a.shut, a.seed);
      if (a.burst) { this.sparkle(a, a.burst); a.burst = 0; }
    });
    const u = this.u; u.uTime.value = ctx.time; u.uAmb.value.copy(ctx.amb); u.uShow.value = show; this.glitter(ctx);
  }

  swim(ctx, place) {
    const t = ctx.time, dt = Math.min(ctx.dt, 1 / 30), tall = ctx.aspect < 0.95, homes = HOMES[tall ? 'tall' : 'wide'][place] ?? HOMES.wide.hero, hw = ctx.aspect / 2, fresh = ctx.frame - this.frame > 6; this.frame = ctx.frame; this.k = tall ? 0.82 : ctx.css < 520 ? 1.35 : 1;
    if (fresh) this.all.forEach((a, i) => { const h = homes[i % homes.length], s = Math.sign(h[0]) || 1; a.x = s * (hw + 0.12 + i * 0.05); a.y = h[1] / 2 - 0.12; a.vx = -s * 0.1; a.vy = 0.05; a.joy = 0; }); // back in open water: they swim in from the sides
    this.wave = this.wave.filter(([at, a]) => { if (t < at) return true; this.cheer(a, t, 0.45); return false; });
    const px = ctx.ndc.x * hw, py = ctx.ndc.y / 2, seen = ctx.pointerSeen && !ctx.overUI && !ctx.calm && ctx.idle < 5; let curious = null, near = tall ? 0.42 : 0.55; if (seen) for (const a of this.all) { const d = Math.hypot(a.x - px, a.y - py) * (a === this.curious ? 0.75 : 1); if (d < near) { near = d; curious = a; } } this.curious = curious;
    for (const a of this.all) {
      const h = homes[a.i % homes.length], w = t * 0.21 + a.seed; let tx = h[0] * hw + Math.sin(w) * 0.035 + Math.sin(w * 2.3) * 0.012, ty = h[1] / 2 + Math.cos(w * 0.8) * 0.03 + Math.sin(w * 1.9) * 0.012;
      const dx = px - a.x, dy = py - a.y, d = Math.hypot(dx, dy); // the curious one comes over and floats beside your pointer, on whichever side it came from
      if (a === curious) { const s = Math.sign(-dx) || 1, off = a.size * this.k + 0.055; tx = Math.max(-hw + 0.06, Math.min(hw - 0.06, px + s * off)); ty = Math.max(-0.42, Math.min(0.4, py + 0.02 + Math.sin(t * 1.1 + a.seed) * 0.012)); }
      for (const b of this.all) if (b !== a) { const ex = a.x - b.x, ey = a.y - b.y, e = Math.hypot(ex, ey) + 1e-4, gap = (a.size + b.size) * this.k * 1.5; if (e < gap) { tx += (ex / e) * (gap - e); ty += (ey / e) * (gap - e); } }
      const ux = tx - a.x, uy = ty - a.y, far = Math.hypot(ux, uy) + 1e-5, eager = Math.min(1, far * 3) + a.joy; a.ph += dt * a.beat * (1 + eager * 1.5) * (ctx.calm ? 0.4 : 1);
      const kick = Math.pow(Math.max(0, Math.sin(a.ph - 0.5)), 1.5), go = Math.min(0.42, far * 0.9) * (0.35 + 1.5 * kick), ease = 1 - Math.exp(-dt * 2.4); // it swims in pulses: a squeeze, then a glide
      a.vx += ((ux / far) * go - a.vx) * ease; a.vy += ((uy / far) * go - a.vy) * ease - (0.004 - 0.02 * kick) * dt; if (!ctx.calm) a.vy += Math.max(-1.2, Math.min(1.2, ctx.drift)) * dt * 0.32; // scrolling is a current: it carries them, then they swim back
      a.x += a.vx * dt; a.y += a.vy * dt;
      const age = t - a.joyAt, joy = age < (a.joyFor ?? 1) ? Math.min(1, age * 9) * Math.min(1, ((a.joyFor ?? 1) - age) * 3) : 0; a.joy += (joy - a.joy) * (1 - Math.exp(-dt * 14)); a.glow += ((a === curious ? 0.35 : 0.06 + 0.06 * Math.sin(t * 0.8 + a.seed)) + a.joy - a.glow) * (1 - Math.exp(-dt * 5));
      const watch = seen && d < 0.9 ? 1 : 0, lx = watch ? Math.max(-1, Math.min(1, dx * 4)) : Math.sin(t * 0.37 + a.seed) * 0.5, ly = watch ? Math.max(-1, Math.min(1, dy * 4)) : Math.sin(t * 0.29 + a.seed * 2) * 0.35, e = 1 - Math.exp(-dt * 5); a.lx += (lx - a.lx) * e; a.ly += (ly - a.ly) * e;
      a.blink -= dt; if (a.blink < 0) a.blink = 2 + Math.random() * 4.5; const lid = a.blink < 0.16 ? Math.sin((a.blink / 0.16) * Math.PI) : 0, sleepy = ctx.idle > 14 && !a.joy ? 0.62 : 0; a.shut += (Math.max(lid, sleepy) - a.shut) * (1 - Math.exp(-dt * (lid ? 40 : 6)));
      a.spin *= Math.exp(-dt * 2.6); const r = 1 - Math.exp(-dt * 3.2); a.roll += (Math.max(-0.75, Math.min(0.75, -a.vx * 3.1)) - a.roll) * r; a.pitch += (Math.max(-0.35, Math.min(0.35, -a.ly * 0.22 - a.vy * 0.8)) - a.pitch) * r; a.face = (a.face ?? 0) + (a.lx * 0.55 + a.vx * 1.4 - (a.face ?? 0)) * r; a.yaw = a.face + a.spin;
    }
  }

  sparkle(a, power) {
    const S = this.sp, K = this.sparks.geometry.attributes.aK, col = this.u.uCa.value[a.i % COATS.length]; for (let j = 0; j < 8 + power * 16; j++) { const k = S.next; S.next = (S.next + 1) % SPARKS; const g = Math.random() * 6.283, s = (0.10 + Math.random() * 0.22) * a.h * (0.5 + power * 0.5); S.pos.set([a.at.x, a.at.y, a.at.z], k * 3); S.vel.set([this.r.x * Math.cos(g) * s + this.up.x * Math.sin(g) * s, this.r.y * Math.cos(g) * s + this.up.y * Math.sin(g) * s, this.r.z * Math.cos(g) * s + this.up.z * Math.sin(g) * s], k * 3); S.life[k] = 1; K.setXYZW(k, col.r, col.g, col.b, 1); }
  }
  glitter(ctx) {
    const S = this.sp, K = this.sparks.geometry.attributes.aK; let any = false; for (let k = 0; k < SPARKS; k++) { if (S.life[k] <= 0) continue; any = true; S.life[k] -= ctx.dt * 0.9; for (let c = 0; c < 3; c++) { S.vel[k * 3 + c] *= Math.exp(-ctx.dt * 2.4); S.pos[k * 3 + c] += S.vel[k * 3 + c] * ctx.dt; } S.pos[k * 3 + 1] += ctx.dt * 0.12; K.setW(k, Math.max(0, S.life[k])); }
    this.sparks.visible = any; if (any) { K.needsUpdate = true; this.sparks.geometry.attributes.position.needsUpdate = true; this.sparks.material.uniforms.uH.value = ctx.h; }
  }
}
