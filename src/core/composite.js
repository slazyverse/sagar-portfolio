import * as THREE from 'three';
import { Pass, rt } from './pass.js';
import { Bloom } from './bloom.js';
import { common } from './glsl.js';

/** Joins scenes (a rising swell with bubbles, lens pass-through), then grades to screen like film. */
export class Composite {
  constructor() {
    this.hdr = rt(1, 1);
    this.bloom = new Bloom(6);
    this.mix = new Pass(`varying vec2 vUv;uniform sampler2D tA,tB,tD;uniform float uWipe,uLens,uTime,uAsp;uniform vec2 uC;${common}
      vec3 world(vec2 uv){
        vec3 res=vec3(0.);
        if(uWipe<=0.)res=texture2D(tA,uv).rgb;
        else if(uWipe>=1.)res=texture2D(tB,uv).rgb;
        else{
          // A swell rises through the screen. Its edge is a moving wave line; bubbles boil along it, and everything near it bends like light through water.
          vec2 k=vec2(uAsp,1.);float edge=mix(-.22,1.22,uWipe);
          if(abs(edge-uv.y)>.44)return edge>uv.y?texture2D(tB,uv).rgb:texture2D(tA,uv).rgb;   // far from the edge nothing is bent: skip the work
          float wave=(fbm(vec2(uv.x*2.1*uAsp,uTime*.32))-.5)*.17+sin(uv.x*uAsp*5.3+uTime*1.4)*.013+sin(uv.x*uAsp*13.-uTime*2.1)*.004;
          float d=edge+wave-uv.y,band=exp(-abs(d)*16.);
          vec2 o=vec2((vnoise(uv*vec2(16.*uAsp,7.)+uTime*.5)-.5)*.05,(vnoise(uv*vec2(9.*uAsp,12.)-uTime*.4)-.5)*.07)*band;
          vec3 hi=vec3(0.);float lens=0.;
          for(int l=0;l<2;l++){float S=l==0?16.:30.;vec2 p=vec2(uv.x*uAsp,uv.y-uTime*(l==0?.10:.16))*S,id=floor(p),f=fract(p)-.5,c=hash22(id+float(l)*7.)-.5;
            float r=(.12+.26*hash21(id+3.+float(l)))*step(hash21(id+11.),.55),near=exp(-abs(d+(hash21(id+5.)-.65)*.10)*24.);vec2 q=f-c*.45;float L=length(q);
            float in_=smoothstep(r,r*.82,L)*near;o+=q/S*1.6*in_*k.yx;lens=max(lens,in_);
            hi+=vec3(.75,.88,1.)*(smoothstep(r*.72,r*.96,L)*smoothstep(r*1.04,r*.96,L)*.55+exp(-dot(q-vec2(-.35,.35)*r,q-vec2(-.35,.35)*r)/(r*r)*30.)*.9)*near*step(.001,r);}
          vec2 a=uv+o;bool next=d+lens*.02>0.;
          res=next?vec3(texture2D(tB,a).r,texture2D(tB,a+o*.06).g,texture2D(tB,a+o*.12).b):vec3(texture2D(tA,a).r,texture2D(tA,a+o*.06).g,texture2D(tA,a+o*.12).b);
          res*=1.-.35*exp(-abs(d)*70.);res+=vec3(.55,.70,.78)*exp(-abs(d-.004)*260.)*.22*(.6+.8*vnoise(vec2(uv.x*24.*uAsp,uTime*2.)))+hi*.35;   // a thin line of foam, and the bubbles' rims
        }
        return res;
      }
      void main(){
        if(uLens<=0.){gl_FragColor=vec4(world(vUv),1.);return;}
        if(uLens>=1.){gl_FragColor=vec4(texture2D(tD,vUv).rgb,1.);return;}
        // A clear lens opens at the card: the old scene is pushed outwards round it, the new one grows inside.
        vec2 k=vec2(uAsp,1.),p=(vUv-uC)*k;float r=length(p),R=pow(uLens,1.55)*(uAsp*.5+1.15);vec2 dir=p/max(r,1e-4);vec3 w;
        for(int i=0;i<3;i++){float Ri=R*(1.-.012*float(i));float q=sqrt(max(r*r-Ri*Ri,0.));w[i]=world(uC+dir*q/k)[i];}
        w*=mix(1.,smoothstep(R*.90,R*1.06,r),smoothstep(0.,.10,uLens))*(1.-.35*smoothstep(.3,1.,uLens));
        float x=sat(r/max(R,1e-4)),inside=smoothstep(1.,.90,x);
        vec2 du=.5+(vUv-.5)*mix(mix(.82,1.,uLens),1.06,pow(x,6.)*(1.-uLens));
        vec3 c=mix(w,texture2D(tD,du).rgb*smoothstep(.05,.6,uLens)*(1.-.6*pow(x,8.)*(1.-uLens)),inside);
        c+=vec3(.55,.65,.7)*exp(-abs(x-.965)*90.)*.10*(1.-uLens)*smoothstep(0.,.1,uLens);
        gl_FragColor=vec4(c,1.);
      }`, {
      tA: { value: null }, tB: { value: null }, tD: { value: null }, uWipe: { value: 0 }, uLens: { value: 0 },
      uTime: { value: 0 }, uAsp: { value: 1 }, uC: { value: new THREE.Vector2(0.5, 0.5) },
    });
    this.grade = new Pass(`varying vec2 vUv;uniform sampler2D t,tBloom;uniform float uTime,uBloom,uFade,uAsp,uUp,uCheap,uDread;uniform vec2 uSize;${common}
      // Machines that draw the scene smaller than the screen still get a full-resolution picture: a cubic filter follows the edges, a touch of sharpening
      // brings back their bite, and the neighbourhood's own range keeps it from ringing.
      vec3 sharp(vec2 uv){vec2 p=uv*uSize,c=floor(p-.5)+.5,f=p-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w12=w1+w2,q0=(c-1.)/uSize,q3=(c+2.)/uSize,q12=(c+w2/w12)/uSize;
        vec3 n=texture2D(t,vec2(q12.x,q0.y)).rgb,l=texture2D(t,vec2(q0.x,q12.y)).rgb,m=texture2D(t,q12).rgb,r=texture2D(t,vec2(q3.x,q12.y)).rgb,s=texture2D(t,vec2(q12.x,q3.y)).rgb;
        float wn=w12.x*w0.y,wl=w0.x*w12.y,wm=w12.x*w12.y,wr=w3.x*w12.y,ws=w12.x*w3.y;vec3 o=(n*wn+l*wl+m*wm+r*wr+s*ws)/(wn+wl+wm+wr+ws);
        vec3 lo=min(m,min(min(n,s),min(l,r))),hi=max(m,max(max(n,s),max(l,r)));vec3 d=(o-(n+s+l+r)*.25);return clamp(o+d*.8*uUp,mix(m,lo,.9),mix(m,hi,.9));}
      // Khronos PBR Neutral: leaves ordinary colours alone and rolls bright ones off the way a camera does
      vec3 neutral(vec3 c){float x=min(c.r,min(c.g,c.b)),o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<.76)return c;float d=.24,n=1.-d*d/(p+d-.76);c*=n/p;float g=1.-1./(.15*(p-n)+1.);return mix(c,vec3(n),g);}
      void main(){
        vec2 q=vUv-.5;vec2 ca=q*dot(q,q)*.0028;
        vec3 c;if(uCheap>.5)c=uUp<.01?texture2D(t,vUv).rgb:sharp(vUv);else if(uUp<.01)c=vec3(texture2D(t,vUv+ca).r,texture2D(t,vUv).g,texture2D(t,vUv-ca).b);else{c=sharp(vUv);vec3 b=texture2D(t,vUv).rgb;c+=vec3(texture2D(t,vUv+ca).r-b.r,0.,texture2D(t,vUv-ca).b-b.b);}
        c+=texture2D(tBloom,vUv).rgb*uBloom*vec3(1.04,1.,.97);
        c*=1.-(.52+1.25*uDread)*dot(q*vec2(1.05,1.),q*vec2(1.05,1.));c=mix(c,vec3(dot(c,vec3(.3,.59,.11)))*vec3(.80,.98,1.08),uDread*.45)*(1.-.16*uDread);   // a hunter near: the edges close in and the colour drains
        c=neutral(max(c,0.));c=pow(c,vec3(.45454));
        float l=dot(c,vec3(.3,.6,.1)),g=hash21(gl_FragCoord.xy+fract(uTime*7.3)*vec2(317.,911.))+hash21(gl_FragCoord.yx+fract(uTime*5.1)*vec2(127.,613.))-1.;
        c+=g*mix(.012,.020,4.*l*(1.-l));                                                       // fine film grain, also hides banding
        gl_FragColor=vec4(c*uFade,1.);
      }`, { t: { value: null }, tBloom: { value: null }, uTime: { value: 0 }, uBloom: { value: 0.3 }, uFade: { value: 0 }, uAsp: { value: 1 }, uUp: { value: 0 }, uCheap: { value: 0 }, uDread: { value: 0 }, uSize: { value: new THREE.Vector2(1, 1) } });
    // Smooths jagged edges after the fact, for machines where drawing everything several times over (multisampling) costs a third of the frame.
    this.edges = new Pass(`varying vec2 vUv;uniform sampler2D t;uniform vec2 uPx;float lum(vec3 c){float l=dot(c,vec3(.30,.59,.11));return sqrt(l/(1.+l));}vec3 s(vec2 o){return texture2D(t,vUv+o*uPx).rgb;}
      void main(){vec3 m=texture2D(t,vUv).rgb;float lm=lum(m),a=lum(s(vec2(-1.,1.))),b=lum(s(vec2(1.,1.))),c=lum(s(vec2(-1.,-1.))),d=lum(s(vec2(1.,-1.))),lo=min(lm,min(min(a,b),min(c,d))),hi=max(lm,max(max(a,b),max(c,d)));
        if(hi-lo<max(.022,hi*.09)){gl_FragColor=vec4(m,1.);return;}
        vec2 dir=vec2((c+d)-(a+b),(a+c)-(b+d));dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+max((a+b+c+d)*.03125,.0078)),-6.,6.);
        vec3 p=.5*(s(dir*-.16667)+s(dir*.16667)),q=p*.5+.25*(s(dir*-.5)+s(dir*.5));float l=lum(q);gl_FragColor=vec4(l<lo||l>hi?p:q,1.);}`, { t: { value: null }, uPx: { value: new THREE.Vector2() } });
    this.clean = rt(1, 1); this.lite = 0;
  }
  setLite(lite) { if (lite === this.lite) return; const wide = lite > 1 !== this.lite > 1; this.lite = lite; this.grade.uniforms.uCheap.value = lite > 1 ? 1 : 0; if (lite < 3) this.clean.dispose(); if (wide) this.bloom.setSize(this.w, this.h, lite > 1); }
  /** up: how much smaller than the canvas the scenes are drawn (0: not at all, 1: half or less). */
  scale(up) { this.grade.uniforms.uUp.value = up; }
  setSize(w, h) { this.w = w; this.h = h; this.grade.uniforms.uSize.value.set(w, h); this.hdr.setSize(w, h); this.clean.setSize(w, h); this.edges.uniforms.uPx.value.set(1 / w, 1 / h); this.bloom.setSize(w, h, this.lite > 1); }
  /** source: draw this pass instead of the scenes (used by the loader). */
  render(gl, time, aspect, source = this.mix, only = null) { // only: one scene fills the screen, so there is nothing to mix
    this.mix.uniforms.uTime.value = this.grade.uniforms.uTime.value = time;
    this.mix.uniforms.uAsp.value = aspect;
    let src = only ?? this.hdr; if (!only) source.render(gl, this.hdr); if (this.lite > 2 && source === this.mix) { this.edges.uniforms.t.value = src.texture; this.edges.render(gl, this.clean); src = this.clean; }
    this.grade.uniforms.t.value = src.texture;
    this.grade.uniforms.tBloom.value = this.bloom.render(gl, src);
    this.grade.render(gl, null);
  }
}
