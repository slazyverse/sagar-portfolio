import * as THREE from 'three';
import { common, env, grain } from '../core/glsl.js';
import { textTexture, MAX_PX } from '../core/text.js';
import { ink, onScreen } from '../core/ink.js';

export const CARD = { w: 3.7, h: 2.3 };
const HALF = `vec2(${CARD.w / 2},${CARD.h / 2})`, SIZE = `vec2(${CARD.w},${CARD.h.toFixed(2)})`, RAD = '.13', THICK = 0.085;
const bend = `vec3 bend(vec3 p){p.z-=.045*p.x*p.x;return p;}`;
const sdf = `float box(vec2 p,vec2 b,float r){vec2 d=abs(p)-b+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
vec2 boxN(vec2 p,vec2 b,float r){vec2 d=abs(p)-b+r;vec2 g=min(d.x,d.y)>0.?normalize(d):(d.x>d.y?vec2(1,0):vec2(0,1));return g*sign(p);}`;

/** The slab's side wall. */
function rim() {
  const s = new THREE.Shape(), w = CARD.w / 2, h = CARD.h / 2, r = +RAD, H = Math.PI / 2;
  s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.absarc(w - r, -h + r, r, -H, 0); s.lineTo(w, h - r); s.absarc(w - r, h - r, r, 0, H);
  s.lineTo(-w + r, h); s.absarc(-w + r, h - r, r, H, 2 * H); s.lineTo(-w, -h + r); s.absarc(-w + r, -h + r, r, 2 * H, 3 * H);
  const pts = s.getSpacedPoints(220), pos = [], nor = [], idx = [];
  pts.forEach((p, i) => {
    const a = pts[(i + pts.length - 2) % (pts.length - 1)], b = pts[(i + 1) % (pts.length - 1)], t = new THREE.Vector2(b.x - a.x, b.y - a.y).normalize();
    pos.push(p.x, p.y, 0, p.x, p.y, -THICK); nor.push(t.y, -t.x, 0, t.y, -t.x, 0);
    if (i < pts.length - 1) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}

const plane = new THREE.PlaneGeometry(CARD.w, CARD.h, 32, 14);
let rimGeometry;

/** A slab of glass with a screen inside and its title floating in front. */
export class Card {
  constructor(A, project, clip) {
    this.project = project; this.clip = clip; this.group = new THREE.Group(); this.focus = 0; this.hover = 0; this.smear = 0;
    const u = (this.u = {
      uAccent: { value: new THREE.Color(project.accent) }, uRes: { value: new THREE.Vector2() }, uTime: { value: 0 }, tBack: { value: null }, uFocus: { value: 0 }, uHover: { value: 0 }, uClear: { value: 1 }, uDim: { value: 1 },
      tEnv: { value: A.studio.map }, uEnvTurn: { value: 0 }, tNoise: { value: A.noise }, uCheap: { value: 0 },
    });

    this.face = new THREE.Mesh(plane, new THREE.ShaderMaterial({
      transparent: true, uniforms: { ...u, tV: { value: clip.texture }, uFit: { value: new THREE.Vector2(1, 1) }, uP: { value: new THREE.Vector2() } },
      vertexShader: `varying vec2 vUv;varying vec3 vN,vP,vX,vY;${bend}
        void main(){vUv=uv;vec3 n=normalize(vec3(.09*position.x,0.,1.));vN=normalMatrix*n;vX=normalMatrix*normalize(vec3(n.z,0.,-n.x));vY=normalMatrix*vec3(0,1,0);vec4 m=modelViewMatrix*vec4(bend(position),1.);vP=m.xyz;gl_Position=projectionMatrix*m;}`,
      fragmentShader: `varying vec2 vUv;varying vec3 vN,vP,vX,vY;uniform sampler2D tBack,tV;uniform vec2 uRes,uFit,uP;uniform vec3 uAccent;uniform float uTime,uFocus,uHover,uClear,uDim;${common}${env}${grain}${sdf}
        void main(){
          vec2 p=(vUv-.5)*${SIZE};float d=box(p,${HALF},${RAD}),aa=fwidth(d),a=1.-smoothstep(-aa,aa,d);if(a<.01)discard;
          vec2 s=gl_FragCoord.xy/uRes,asp=vec2(uRes.y/uRes.x,1.);vec3 V=normalize(-vP),X=normalize(vX),Y=normalize(vY);
          vec4 nz=texture2D(tNoise,p*.17),nf=texture2D(tNoise,p*.9+.3);
          float bev=smoothstep(-.052,-.004,d);vec2 bn=boxN(p,${HALF},${RAD})*bev;                       // polished bevel round the edge
          vec2 wave=(vec2(nz.x,nz.y)-.5)*.018;                                                          // float glass is never perfectly flat
          vec3 N=normalize(normalize(vN)+X*(bn.x*1.15+wave.x)+Y*(bn.y*1.15+wave.y));float nv=clamp(dot(N,V),0.,1.),F=.04+.96*pow(1.-nv,5.);
          float smear=smoothstep(.50,.78,nf.x*.6+nz.z*.5);                                             // fingerprints and dust
          // the world behind, refracted; frosted until the card faces you
          float n0=texture2D(tNoise,p*.31+uTime*.008).x,front=uClear*1.45-.15,rad=length(p/${HALF})*.72+(n0-.5)*.38,fog=smoothstep(front-.03,front+.16,rad);   // frost still on the glass: it melts from the middle out
          vec2 off=(wave*.55-bn*.075+N.xy*-.012)*asp;float frost=mix(4.2,2.4,uFocus)+smear*.8+fog*1.6;
          vec3 bg=textureLod(tBack,s+off+vec2(nf.y-.5,nf.z-.5)*.006,frost).rgb;if(uCheap<1.5)bg=bg*.55+textureLod(tBack,s+off*1.6,frost+1.2).rgb*.45;
          vec2 vu=(vUv-.5)*uFit*(.95-.03*uHover)+.5+uP*.010-bn*.03+wave*.10*(1.-uFocus);
          vec3 vid=toLin(texture2D(tV,vu).rgb);
          vec3 vb=vec3(0.);if(fog>.002&&uCheap>1.5){for(int k=0;k<4;k++){float an=float(k)*1.571+n0*6.;vb+=textureLod(tV,vu+vec2(cos(an),sin(an))*.045*(.35+.65*fog)*vec2(.62,1.),0.).rgb;}vb=toLin(vb*.25)*8.;}else if(fog>.002)for(int k=0;k<8;k++){float an=float(k)*.785+n0*6.;vb+=toLin(textureLod(tV,vu+vec2(cos(an),sin(an))*.045*(.35+.65*fog)*vec2(.62,1.),0.).rgb);}vid=mix(vid,vb*.125,fog);
          vec2 cc=floor(p*15.),ff=fract(p*15.)-.5;float bead=0.;if(fog>.01)bead=step(.58,hash21(cc))*smoothstep(.32,.16,length(ff-(hash22(cc)-.5)*.45));                 // condensation
          float inset=1.-smoothstep(-.20,-.035,d)*.55;                                                 // screen sits behind the glass: darker towards the edge
          vec3 c=vid*mix(.20,.74,uFocus*uFocus)*inset+bg*mix(.80,.07,uFocus*uFocus)+uAccent*(.020+.030*nz.x)+uAccent*smoothstep(-.34,0.,d)*.05;      // tinted glass
          c=mix(c,bg*1.25+vec3(.035,.07,.09)+uAccent*.03+vb*.125*.32,fog*.7)+vec3(.6,.8,.9)*bead*fog*.06;                                       // frosted: milky, beaded with condensation
          c+=vec3(.35,.8,1.)*exp(-abs(rad-front-.06)*36.)*uClear*(1.-uClear)*3.2;                                                    // the melting edge glows
          c*=1.-.46*uFocus*exp(-dot(p*vec2(.70,1.35),p*vec2(.70,1.35)));                               // keep the title readable
          vec3 e=envMap(reflect(-V,N),1.1+smear*1.6+bev*.4);e=e/(1.+dot(e,vec3(.3,.5,.2))*.30)*mix(.3,1.,uFocus*uDim);c=c*(1.-F)+e*(F*(.62+bev*.9)+.004)*(.8+.35*uHover);
          c+=(vec3(.40,.46,.50)+uAccent*1.3)*bev*(1.-bev)*(.11+.10*uHover);
          float sweep=exp(-pow(p.x*.55+p.y*.35-uP.x*2.6,2.)*1.2);c+=film(nv*1.7+p.x*.16+uP.y*.6)*sweep*(.008+.05*uHover)*uFocus;   // a foil sheen follows your hand across the glass
          gl_FragColor=vec4(c*mix(.72,1.,uFocus)*uDim,a*mix(.55,1.,uClear)*mix(.45,1.,uDim));}`,
    }));

    this.rim = new THREE.Mesh((rimGeometry ??= rim()), new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: u,
      vertexShader: `varying vec3 vN,vP,vO;${bend}void main(){vO=position;vN=normalMatrix*normal;vec4 m=modelViewMatrix*vec4(bend(position),1.);vP=m.xyz;gl_Position=projectionMatrix*m;}`,
      fragmentShader: `varying vec3 vN,vP,vO;uniform sampler2D tBack;uniform vec2 uRes;uniform vec3 uAccent;uniform float uTime,uFocus,uHover,uDim;${common}${env}
        void main(){vec3 V=normalize(-vP),N=normalize(vN);float nv=abs(dot(N,V)),F=.05+.95*pow(max(1.-nv,0.),5.);vec3 e=envMap(reflect(-V,N),3.2)*.8;
          vec3 b=textureLod(tBack,gl_FragCoord.xy/uRes+N.xy*.03,3.5).rgb;float k=-vO.z/${THICK};
          vec3 c=b*vec3(.55,.78,.74)*.8+uAccent*(.030+.05*uHover)+vec3(.010,.022,.021)+e*(F+.05)*mix(.3,1.,uFocus)*smoothstep(.0,.35,nv)+(vec3(.5,.7,.7)+uAccent)*.06*(exp(-k*9.)+exp(-(1.-k)*9.));c=min(c,vec3(1.2));
          gl_FragColor=vec4(c*mix(.7,1.,uFocus)*uDim,1.);}`,
    }));

    this.title = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { ...u, t: { value: null }, uSmear: { value: 0 }, uScreen: onScreen },
      vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 vUv;uniform sampler2D t;uniform float uSmear,uFocus,uHover,uClear,uDim,uCheap;${ink}
        void main(){vec3 c=vec3(0.);vec2 tx=vUv*vec2(textureSize(t,0)),gx=dFdx(tx),gy=dFdy(tx);float lod=.5*log2(max(max(dot(gx,gx),dot(gy,gy)),1.))-.5,sm=smoothstep(.02,.2,abs(uSmear));                           // turned away, the letters trail like a long exposure
          for(int i=0;i<16;i++){if(i>0&&sm<=0.)break;if(uCheap>1.5&&i>0&&i%2==0)continue;float k=float(i)/15.,w=mix(i==0?1.:0.,pow(max(1.-k,0.),1.6)*(uCheap>1.5&&i>0?.32:.16),sm);vec2 o=vec2(uSmear*k*.30,0.);
            c+=w*vec3(textureLod(t,vUv+o*1.015,lod).a,textureLod(t,vUv+o,lod).a,textureLod(t,vUv+o*.985,lod).a);}
          vec2 blk=floor(vUv*vec2(30.,9.));float th=fract(sin(dot(blk,vec2(12.9898,78.233)))*43758.5453),lv=uClear*1.32-.2,show=smoothstep(th-.05,th+.05,lv);   // the title decodes, block by block
          c=c*show+c*vec3(.4,.85,1.)*(smoothstep(th-.15,th-.05,lv)-show)*.6;
          gl_FragColor=vec4(ink(min(c,1.2)*mix(.42,1.06,uFocus)*(1.+.12*uHover)*uDim),1.);}`,
    }));
    this.title.position.z = 0.34; this.title.layers.set(1);
    this.parts = [this.rim, this.face, this.title];
    this.group.add(...this.parts); this.face.userData.card = this;
  }

  layout(pxPerUnit) {
    const em = 0.4, px = em * pxPerUnit, k = em / Math.min(px, MAX_PX);
    const t = textTexture(this.project.title, { px, weight: 400, leading: 1.08, align: 'center', pad: 0.9, kicker: this.project.kicker });
    const m = this.title.material.uniforms; m.t.value?.dispose(); m.t.value = t.texture; this.title.scale.set(t.width * k, t.height * k, 1);
  }

  update(ctx, stage) {
    const u = this.u; u.uRes.value.set(ctx.w, ctx.h); u.uTime.value = ctx.time; u.tBack.value = stage.back.texture; u.uFocus.value = this.focus; u.uHover.value = this.hover; u.uEnvTurn.value = this.group.rotation.y * 0.12;
    const f = this.face.material.uniforms, a = this.clip.aspect / (CARD.w / CARD.h); f.uFit.value.set(a > 1 ? 1 / a : 1, a > 1 ? 1 : a); f.uP.value.copy(ctx.soft);
    this.title.material.uniforms.uSmear.value = this.smear; u.uCheap.value = ctx.lite; this.title.visible = (this.clear ?? 1) > 0.02; /* until the title starts to decode there is nothing to draw */ u.uClear.value = this.clear ?? 1; u.uDim.value = this.dim ?? 1;
  }
}
