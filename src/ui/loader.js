import { Pass } from '../core/pass.js';
import { common } from '../core/glsl.js';

/** Hatched disc that fills as things load, throwing off folded rings of light. Drawn by the same renderer as the site. */
export class Loader {
  constructor(count) {
    this.count = count; this.target = 0; this.value = 0; this.out = 0;
    this.pass = new Pass(`varying vec2 vUv;uniform float uP,uOut,uTime,uAsp;${common}
      void main(){
        vec2 p=(vUv-.5)*vec2(uAsp,1.);float r=length(p),a=atan(p.y,p.x),R=.074;vec3 c=vec3(0.);
        // hatching, filled from the top down, with a gap left for the number
        vec2 g=p*vec2(150.,78.);float y=fract(g.y)-.5;
        float sl=smoothstep(.22,.10,abs(fract(g.x-y*.7)-.5))*smoothstep(.40,.30,abs(y));
        float fill=smoothstep(0.,.02,uP*1.04-(R-p.y)/(2.*R));float gap=smoothstep(.0,.004,max(abs(p.x)-.026,abs(p.y)-.011));
        c+=vec3(.16,.34,.34)*sl*fill*gap*smoothstep(R,R-.002,r)*(1.-smoothstep(0.,.25,uOut));
        // progress ring
        float th=fract(.25-a/TAU);float rd=abs(r-R*(1.28+uOut*9.));
        c+=vec3(.25,.75,.85)*(.0006/(rd+.0005))*exp(-rd*55.)*step(th,uP+.001)*.45*(1.-smoothstep(.3,1.,uOut));
        // folded rings travelling outwards
        for(int i=0;i<4;i++){float f=float(i),k=fract(uTime*.22+f*.25),m=4.+2.*f;
          float rad=.10+k*.62+uOut*(.5+.2*f);float fold=.052*(k+.12)*(cos(a*m)+.45*cos(a*m*2.+uTime)+.5*sin(a*3.-uTime*.7)*uP);
          float d=abs(r-rad-fold);float e=smoothstep(0.,.2,k)*smoothstep(1.,.45,k)*smoothstep(.25,.75,uP)+uOut*.8;
          c+=mix(vec3(.05,.30,.85),vec3(.10,.85,.75),.5+.5*sin(a*2.+f*2.+uTime*.5))*(.0011/(d+.0012))*e*.6*(1.-smoothstep(.55,1.,uOut));}
        gl_FragColor=vec4(c,1.);}`,
    { uP: { value: 0 }, uOut: { value: 0 }, uTime: { value: 0 }, uAsp: { value: 1 } });
  }
  update(ctx) {
    const step = Math.min(ctx.dt, 0.05); // steady fill, never faster than ~0.9 s
    this.value = Math.min(this.target, this.value + step * 1.15);
    const u = this.pass.uniforms; u.uP.value = this.value; u.uOut.value = this.out; u.uTime.value = ctx.time; u.uAsp.value = ctx.aspect;
    this.count.style.opacity = String(Math.max(0, 1 - this.out * 4));
    this.count.textContent = this.value >= 1 ? '>>>' : `/${String(Math.round(this.value * 100)).padStart(2, '0')}`;
  }
}
