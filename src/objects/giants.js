import * as THREE from 'three';
import { common, env } from '../core/glsl.js';

/** The big ones: six kinds of shark and a humpback whale with her calf (sculpted by tools/giants.py). One mesh changes shape for whoever comes next, since only one
 *  comes at a time. Their skins are painted here, point by point on the screen, so stripes, scars and pores stay sharp however close they swim. */
const C = (h) => new THREE.Color(h);
export const SHARKS = {
  //         name shown while it is there   size  speed  beat  eye: where, and how big             back, flank, belly                          line between them: height, rise at the head, raggedness, softness   iris
  white: { label: 'Great white shark', size: 4.9, speed: 1.5, beat: 2.4, eye: [0.4520, 0.0340, 0.0584, 0.0112], skin: ['#3a444c', '#66747d', '#d9dbd7'], edge: [-0.016, 0.026, 0.060, 0.0050], iris: '#0a1220', id: 0 },
  tiger: { label: 'Tiger shark', size: 4.6, speed: 1.35, beat: 2.2, eye: [0.4780, 0.0340, 0.0637, 0.0110], skin: ['#3f4a44', '#7d887c', '#d6d4c4'], edge: [-0.030, 0.012, 0.030, 0.0200], iris: '#6d7450', id: 1 },
  mako: { label: 'Shortfin mako shark', size: 4.1, speed: 2.3, beat: 3.9, eye: [0.4700, 0.0320, 0.0365, 0.0130], skin: ['#142c58', '#3d6fae', '#e8ecee'], edge: [-0.022, 0.014, 0.012, 0.0090], iris: '#0a1020', id: 2 },
  hammer: { label: 'Scalloped hammerhead', size: 4.5, speed: 1.6, beat: 2.9, eye: [0.4874, 0.0140, 0.2035, 0.0125], skin: ['#4c4b40', '#8b8571', '#dcd8ca'], edge: [-0.028, 0.012, 0.018, 0.0180], iris: '#8a7a4a', id: 3 },
  thresher: { label: 'Thresher shark', size: 5.0, speed: 1.7, beat: 2.7, eye: [0.5400, 0.0240, 0.0232, 0.0111], skin: ['#2e3150', '#6d6a86', '#e2e0de'], edge: [-0.016, 0.004, 0.044, 0.0060], iris: '#1a2238', id: 4 },
  blacktip: { label: 'Blacktip reef shark', size: 3.5, speed: 1.9, beat: 3.3, eye: [0.4780, 0.0300, 0.0543, 0.0100], skin: ['#6b6250', '#a39a83', '#ebe7da'], edge: [-0.018, 0.010, 0.022, 0.0080], iris: '#8f8a5c', id: 5 },
};
export const WHALE = { label: 'Humpback whale', calf: 'Humpback calf', size: 8.2, eye: [0.2620, -0.0420, 0.1304, 0.0085], skin: ['#141b21', '#2c373f', '#cfd3d2'], edge: [-0.075, 0.0, 0.090, 0.0060], iris: '#2a1c12', id: 6 };

const light = /* glsl */ `
  float web(vec2 p){vec2 w=texture2D(tNoise,p*.09+uTime*.013).xy-.5;float a=texture2D(tNoise,p*.12+w*.3+uTime*.016).x,b=texture2D(tNoise,p*.15-w*.26-uTime*.013).y;return pow(max(1.-abs(a-b)*3.4,0.),6.);}
  // noise laid on the skin itself: seen from the side on the flanks, from above on the back
  vec4 skinNoise(vec3 p,float k){return mix(texture2D(tNoise,p.xy*k),texture2D(tNoise,p.xz*k+.37),smoothstep(.45,.85,abs(vOn.y)));}`;

export function giantMaterial(A, whale = false) {
  const u = { uPh: { value: 0 }, uTurn: { value: 0 }, uTime: { value: 0 }, uHaze: { value: whale ? 0.030 : 0.046 }, uKind: { value: 0 }, uYoung: { value: 0 }, uAmb: { value: C(0) }, uTop: { value: C(0) }, uMid: { value: C(0) }, uPale: { value: C(0) }, uIris: { value: C(0) }, uEye: { value: new THREE.Vector4() }, uEdge: { value: new THREE.Vector4() }, tNoise: { value: A.noise }, tEnv: { value: A.studio.map }, uEnvTurn: { value: 0 } };
  // sharks sweep from side to side, stiff at the head and wide at the tail; a whale beats up and down, and rows a little with her flippers
  const swim = whale ? `vec3 swim(vec3 p,inout vec3 n){float b=clamp(.40-p.x,0.,1.05),A=.004+.125*pow(b,2.),k=2.1,y=A*sin(uPh-b*k),dy=-(.25*b*sin(uPh-b*k)-A*k*cos(uPh-b*k));float s=sign(p.z),f=smoothstep(.13,.50,abs(p.z))*smoothstep(-.20,-.05,p.x),row=sin(uPh*.5+.8)*.16+.03;
      p.y+=y+f*row;p.x+=f*cos(uPh*.5+.8)*.05;p.z+=uTurn*.14*b*b;n=normalize(vec3(n.x-dy*n.y,n.y,n.z-s*f*row*1.6*n.y));return p;}`
    : `vec3 swim(vec3 p,inout vec3 n){float b=clamp(.42-p.x,0.,1.1),A=.004+.125*pow(b,2.1),k=3.3,z=A*sin(uPh-b*k),dz=-(.2625*pow(max(b,.001),1.1)*sin(uPh-b*k)-A*k*cos(uPh-b*k));
      p.z+=z+uTurn*.20*b*b;p.z+=smoothstep(.40,.60,p.x)*sin(uPh+.6)*.008;n=normalize(vec3(n.x-(dz-uTurn*.40*b)*n.z,n.y,n.z));return p;}`;
  const paint = whale ? `
        float line=uEdge.x+(n1.x-.5)*uEdge.z-.02*smoothstep(-.1,-.45,p.x),bell=smoothstep(uEdge.w,-uEdge.w,p.y-line);
        float wing=smoothstep(.135,.20,s)*smoothstep(-.42,-.34,p.x)*smoothstep(.27,.20,p.x),fluke=step(p.x,-.46)*smoothstep(.02,.05,s);bell=mix(bell,max(smoothstep(.15,-.25,vOn.y),smoothstep(.44,.66,n1.y)*.7),wing);bell=mix(bell,smoothstep(.0,-.3,vOn.y)*smoothstep(.36,.46,n1.z),fluke);
        skin=mix(mix(uTop,uMid,smoothstep(.10,-.04,p.y)*.6+.5*(n1.x-.35)),uPale*(.80+.35*n2.x),bell);skin*=.82+.36*n2.y;
        float fold=1.-smoothstep(.35,.85,vC.r);skin=mix(skin,vec3(.36,.22,.21)*.7,fold*bell*.55*step(p.y,-.03));                                                   // pink in the depth of the throat folds
        // a life at sea: long pale scratches, round bites, and barnacles in patches on chin, snout and flipper
        vec2 q=mat2(.92,.39,-.39,.92)*p.xy;float scr=smoothstep(.012,.0,abs(texture2D(tNoise,q*vec2(.9,7.5)).y-.52))*smoothstep(.54,.66,texture2D(tNoise,p.xy*1.7+.2).z);skin=mix(skin,vec3(.55,.58,.58),scr*.5*(1.-uYoung));
        vec2 cc=p.xy*vec2(24.,27.),ci=floor(cc),cf=fract(cc)-.5;float hh=hash21(ci),rr=length(cf-(hash22(ci)-.5)*.4);skin=mix(skin,vec3(.60,.62,.61),smoothstep(.060,.0,abs(rr-.17))*step(.93,hh)*(.10+.24*n2.z)*(1.-uYoung));
        float head=smoothstep(.36,.56,p.x)*smoothstep(-.12,.0,abs(p.y+.02)-.06+.02)+smoothstep(.30,.48,s)*.9;vec2 bc=(abs(vOn.y)>.7?p.xz:p.xy)*64.+(n2.xy-.5)*5.;float br=9.;if(head>.02)for(int i=0;i<9;i++){vec2 bi=floor(bc)+vec2(i%3-1,i/3-1),bo=hash22(bi+4.);float big=hash21(bi+9.);if(big>.45)br=min(br,length(bc-bi-bo)/(.16+.34*(big-.45)/.55));}float patchy=smoothstep(.50,.62,texture2D(tNoise,p.xy*2.6+p.z).x)*clamp(head,0.,1.)*(1.-uYoung*.9);
        float barn=smoothstep(1.,.75,br)*patchy*.8;skin=mix(skin,mix(vec3(.50,.49,.43),vec3(.20,.18,.15),smoothstep(.45,.25,br)),barn);rough+=barn*.5;gloss*=1.-barn*.8;`
    : `
        float line=uEdge.x+uEdge.y*smoothstep(.26,.50,p.x)+(n1.x-.5)*uEdge.z+(n2.x-.5)*uEdge.z*.45,bell=smoothstep(uEdge.w,-uEdge.w,p.y-line);
        bell=vC.g<.25?mix(0.,bell,smoothstep(.0,.25,vC.g)):bell;bell=vC.g>.75?mix(bell,1.,smoothstep(.75,1.,vC.g)):bell;
        float wing=uKind==4?smoothstep(.060,.085,s)*step(.14,p.x)*step(p.x,.46)*step(p.y,.0):smoothstep(.088,.125,s-max(-.035-p.y,0.)*-.35)*step(-.10,p.x)*step(p.x,.30)*step(p.y,.0);bell=mix(bell,smoothstep(.22,-.22,vOn.y),wing);
        skin=mix(uMid,uTop,smoothstep(-.01,.105,p.y+(n1.y-.5)*.05));skin*=.80+.40*n1.z;skin*=.90+.20*n2.y;vec3 pale=uPale*(.86+.20*n2.x);
        if(uKind==0){float tip=smoothstep(.235,.285,s)*wing;pale=mix(pale,vec3(.05),tip*.9);skin=mix(skin,uTop*.75,smoothstep(.16,.24,p.y)*.6);}
        else if(uKind==1){float bar=sin((p.x+(n1.x-.5)*.055+p.y*.16)*88.)+(n2.z-.5)*2.6;float on=smoothstep(-.045,.020,p.y)*smoothstep(.44,.24,p.x)*smoothstep(-.56,-.40,p.x);skin=mix(skin,uTop*.32,smoothstep(.25,.95,bar)*on*.85);float sp=smoothstep(.62,.72,texture2D(tNoise,p.xy*6.).x);skin=mix(skin,uTop*.45,sp*on*.4);}                              // the bars that name it, breaking up into blotches
        else if(uKind==2){skin=mix(skin,vec3(.20,.42,.78),smoothstep(.06,.0,abs(p.y-line-.022))*.45);skin+=vec3(.02,.05,.12)*pow(1.-nv,2.);}                                                                                                                       // metal blue
        else if(uKind==3){float dusk=smoothstep(.20,.26,s)*wing;pale=mix(pale,vec3(.10,.09,.08),dusk*.8);skin=mix(skin,skin*vec3(1.12,1.02,.82),.5);}
        else if(uKind==4){skin=mix(skin,skin*vec3(1.18,.96,1.02),smoothstep(.05,-.01,p.y));float cheek=smoothstep(.46,.62,n1.y+(n2.x-.5)*.25)*smoothstep(.14,.02,abs(p.x-.32))*smoothstep(.030,-.012,p.y+(n1.x-.5)*.05);bell=max(bell,cheek*.75);}
        else{float d1=smoothstep(.205,.222,p.y)*step(-.15,p.x),d1w=smoothstep(.172,.186,p.y)*step(-.15,p.x)*(1.-d1),d2=smoothstep(.066,.074,p.y)*step(p.x,-.28)*step(-.42,p.x),tl=smoothstep(-.062,-.074,p.y)*step(p.x,-.52),pt=smoothstep(.172,.192,s)*wing,an=smoothstep(-.050,-.060,p.y)*step(p.x,-.30)*step(-.42,p.x);
          skin=mix(skin,uPale*.9,d1w*.75);float ink=clamp(d1+d2+tl+pt+an+smoothstep(.205,.235,p.y)*step(p.x,-.55),0.,1.);skin=mix(skin,vec3(.018),ink);pale=mix(pale,vec3(.022),ink);float band=smoothstep(.012,.0,abs(p.y-.012-(p.x+.1)*.05))*smoothstep(.10,-.05,p.x)*smoothstep(-.45,-.25,p.x);skin=mix(skin,uPale*.85,band*.55);}   // every fin dipped in black
        skin=mix(skin,pale,bell);
        if(uKind<2||uKind==3){vec2 q=mat2(.86,.51,-.51,.86)*p.xy;float scr=smoothstep(.010,.0,abs(texture2D(tNoise,q*vec2(1.1,9.)+.31).y-.53))*smoothstep(.57,.68,texture2D(tNoise,p.xy*2.1+.6).z);skin=mix(skin,vec3(.62,.62,.60),scr*.55);}   // old scars
        {vec2 g=(abs(vOn.y)>.6?p.xz:p.xy)*150.,gi=floor(g);float po=length(fract(g)-.5-(hash22(gi)-.5)*.5);skin*=1.-.55*smoothstep(.26,.12,po)*step(.45,hash21(gi+2.))*smoothstep(.47,.54,p.x);}                                                    // the pores on the snout that feel a heartbeat
        float gillred=(1.-smoothstep(.25,.7,vC.r))*step(.12,p.x)*step(p.x,.31);skin=mix(skin,vec3(.16,.05,.05),gillred*.35);
        if(vC.b>.12){float in_=smoothstep(.15,.40,vC.b);skin=mix(skin,vec3(.30,.085,.085)*(.6+.8*n2.x),in_);gloss=mix(gloss,1.2,in_);}if(vC.b>.85){skin=vec3(.90,.87,.78);gloss=1.4;}`;
  const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: `attribute vec4 color;uniform float uPh,uTurn;varying vec3 vN,vW,vP,vO,vOn;varying vec4 vC;${swim}
      void main(){vec3 n=normal,p=swim(position,n);vO=position;vOn=normal;vC=color;vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*n);vec4 v=viewMatrix*w;vP=v.xyz;gl_Position=projectionMatrix*v;}`,
    fragmentShader: `varying vec3 vN,vW,vP,vO,vOn;varying vec4 vC;uniform sampler2D tNoise;uniform float uTime,uHaze,uYoung;uniform int uKind;uniform vec3 uAmb,uTop,uMid,uPale,uIris;uniform vec4 uEye,uEdge;${common}${env}${light}
      void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW),p=vO;float s=abs(p.z),nv=max(dot(N,V),0.),gloss=vC.a,rough=0.;vec4 n1=skinNoise(p,.95),n2=skinNoise(p,4.3),n3=skinNoise(p,15.);vec3 skin;${paint}
        float e=length(vec3(p.x,p.y,s)-uEye.xyz)/uEye.w;skin*=1.-.45*smoothstep(1.9,1.1,e);bool eye=e<1.12;if(eye){vec2 q=(p.xy-uEye.xy)/uEye.w;float r=length(q);skin=mix(vec3(.004,.004,.006),uIris*.55,smoothstep(.50,.58,r)*smoothstep(1.02,.86,r));gloss=3.;}
        // skin like fine sandpaper: it breaks the shine up instead of mirroring it
        vec3 dx=dFdx(vW),dy=dFdy(vW),Rx=cross(dy,N),Ry=cross(N,dx);float det=dot(dx,Rx),hgt=(n3.x*.6+n2.w*.9+rough)*.010;vec3 g=sign(det)*(dFdx(hgt)*Rx+dFdy(hgt)*Ry);if(!eye)N=normalize(abs(det)*N-g*1.2);
        float up=N.y*.5+.5,key=max(N.y*.80+N.x*.10+dot(N,V)*.22,0.),sun=key*(.55+1.75*web(vW.xz*1.35+vW.y*.35)*smoothstep(-.1,.6,N.y));
        vec3 li=mix(vec3(.040,.092,.115),vec3(.15,.31,.36),up)+vec3(.86,1.02,.98)*sun+uAmb*.55*up;li+=vec3(.05,.10,.11)*max(-N.y,0.);                                                                        // a little light comes back up from below
        vec3 c=skin*li*1.72*mix(.46,1.,vC.r);
        vec3 R=reflect(-V,N);float F=.025+.45*pow(1.-nv,5.);c+=min(envMap(R,eye?1.:3.6),vec3(2.5))*F*gloss*.42*vec3(.62,.90,1.)*vC.r;float sp=pow(max(dot(R,normalize(vec3(.18,.93,.32))),0.),eye?160.:11.);c+=vec3(.80,.96,1.)*sp*(eye?1.8:.085*gloss)*vC.r;
        float d=length(vP);c=mix(c,vec3(.0055,.021,.027)+uAmb*.03,1.-exp(-max(d-4.,0.)*uHaze));gl_FragColor=vec4(c,1.);}`,
  }));
  m.frustumCulled = false; m.visible = false; m.userData.u = u; return m;
}

/** Gives a mesh somebody's shape and skin. */
export function dress(mesh, geometry, who, young = 0) {
  const u = mesh.userData.u; mesh.geometry = geometry; u.uKind.value = who.id; u.uYoung.value = young; ['uTop', 'uMid', 'uPale'].forEach((k, i) => u[k].value.set(who.skin[i])); u.uIris.value.set(who.iris); u.uEye.value.set(...who.eye); u.uEdge.value.set(...who.edge); if (young) { u.uTop.value.lerp(u.uPale.value, 0.10); u.uMid.value.lerp(u.uPale.value, 0.14); }
}
