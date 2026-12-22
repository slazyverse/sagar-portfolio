import * as THREE from 'three';
import { Pass, PingPong } from '../core/pass.js';
import { common } from '../core/glsl.js';

const chamfer = `float cham(vec2 p,vec2 b,float c){p=abs(p)-b;return max(max(p.x,p.y),(p.x+p.y+c)*.7071);}`;

/** Project page: the video is a sheet of particles the pointer can break apart. Units are screen heights. */
export class Detail {
  constructor(q, gl) {
    const [W, H] = q.sheet;
    this.state = new PingPong(W, H); // half floats: iPhones and many Android chips can't smooth full ones. xy = how far each grain is from home, zw = its velocity
    this.cam = new THREE.OrthographicCamera(-1, 1, 0.5, -0.5, -10, 10); this.scene = new THREE.Scene();
    const s = (this.u = {
      tS: { value: null }, tV: { value: null }, tSoft: { value: null }, tFluid: { value: null }, uC: { value: new THREE.Vector2() }, uSz: { value: new THREE.Vector2(1, 0.56) },
      uAsp: { value: 1 }, uTime: { value: 0 }, uAccent: { value: new THREE.Color() }, uH: { value: 1000 }, uShow: { value: 1 },
    });

    this.sim = new Pass(`varying vec2 vUv;uniform sampler2D tS,tFluid;uniform vec2 uC,uSz,uM,uMv;uniform float uAsp,uDt,uTime,uKick;${common}
      void main(){
        vec4 s=texture2D(tS,vUv);float h=hash21(vUv*917.3),h2=hash21(vUv*531.7+3.);
        vec2 p=uC+(vUv-.5)*uSz+s.xy,f=texture2D(tFluid,p/vec2(uAsp,1.)+.5).xy,m=p-uM;
        float md=length(m),near=exp(-md*md*260.),sp=length(s.zw);
        vec2 a=f*(.8+2.2*h*h);                                                        // carried by the fluid
        a+=m/max(md,.01)*near*length(uMv)*(1.5+7.*h2)+uMv*near*(1.8+3.6*h);           // pushed by the pointer
        a+=(vec2(vnoise(p*9.+uTime*.6),vnoise(p*9.+31.-uTime*.5))-.5)*sp*7.;         // turbulence while moving
        a+=normalize(vUv-.5+.0001)*uKick*(4.+15.*h)+(vec2(h,h2)-.5)*uKick*22.;      // burst when the page opens
        vec2 v=s.zw+a*uDt;float hold=smoothstep(.02,.35,sp);                         // fast dust floats, slow dust goes home
        v-=s.xy*mix(17.,9.5,hold)*(.6+.8*h2)*uDt;v*=exp(-uDt*mix(5.6,3.,hold));v*=min(1.,1.5/max(length(v),.001));
        vec2 o=s.xy+v*uDt;if(length(o)<.0006&&length(v)<.004){o*=.6;v*=.6;}
        gl_FragColor=vec4(o,v);}`,
    { ...s, uM: { value: new THREE.Vector2() }, uMv: { value: new THREE.Vector2() }, uDt: { value: 0.016 }, uKick: { value: 0 } });

    // The page around the video: a dark room with a little haze, lit only by the screen.
    this.bg = new Pass(`varying vec2 vUv;uniform sampler2D tSoft,tFluid,tNoise;uniform vec2 uC,uSz;uniform vec3 uAccent;uniform float uAsp,uTime,uShow;${common}
      void main(){
        vec2 p=(vUv-.5)*vec2(uAsp,1.),q=(p-uC)/uSz,fl=texture2D(tFluid,vUv).xy;       // q: -.5..+.5 inside the video
        float haze=texture2D(tNoise,p*.17+vec2(uTime*.006,-uTime*.004)-fl*.03).x*.6+texture2D(tNoise,p*.47-vec2(uTime*.009,0.)-fl*.05).y*.4;
        vec2 far2=max(abs(q)-.5,0.)*uSz;float far=length(far2);vec2 e=clamp(q,-.46,.46)+.5;
        vec3 near=textureLod(tSoft,e+(haze-.5)*.05,clamp(far*9.,0.,4.)).rgb,wide=textureLod(tSoft,mix(e,vec2(.5),.5),5.).rgb;   // the edge nearest to you lights you most
        vec3 c=vec3(.0016,.0022,.0028)+near*exp(-far*7.5)*(.10+.30*haze)+wide*exp(-far*2.6)*(.015+.12*haze*haze);
        float floorY=uC.y-uSz.y*.5-.115,under=floorY-p.y;if(under>0.){vec2 r=vec2(q.x+(haze-.5)*.06,-.5+under/uSz.y*.9);vec3 m=textureLod(tSoft,vec2(clamp(r.x,-.5,.5),clamp(r.y,-.5,.5))+.5,1.6).rgb;c+=m*smoothstep(.62,.42,abs(r.x))*exp(-under*5.5)*smoothstep(0.,.03,under)*(.07+.10*haze);}   // faint reflection in a polished floor
        c+=uAccent*exp(-length(p-vec2(-uAsp*.5,-.5))*2.4)*.030*(.4+haze);
        gl_FragColor=vec4(c*uShow,1.);}`, Object.assign(s, { tNoise: { value: null } }));

    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, uniforms: s,
      vertexShader: `varying vec2 vUv;uniform vec2 uC,uSz;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(uC+position.xy*uSz,0.,1.);}`,
      fragmentShader: `varying vec2 vUv;uniform sampler2D tS,tV;uniform vec2 uSz;uniform float uShow;${common}${chamfer}
        void main(){
          vec2 o=texture2D(tS,vUv).xy;float d=length(o),c=cham((vUv-.5)*uSz,uSz*.5,.030),aa=fwidth(c),n=hash21(floor(vUv*vec2(${W}.,${H}.)*.5));
          float a=1.-smoothstep(.004,.030,d+(n-.5)*.018*step(.002,d));                // where grains have left, a ragged hole
          gl_FragColor=vec4(toLin(texture2D(tV,vUv-o/uSz*.9).rgb)*uShow,(.30+.70*a)*(1.-smoothstep(-aa,aa,c)));}`,                                // the picture stays faintly visible under the spheres
    }));

    const uv = new Float32Array(W * H * 2); for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++) { uv[i++] = (x + 0.5) / W; uv[i++] = (y + 0.5) / H; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(W * H * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    this.dust = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, uniforms: s,
      vertexShader: `uniform sampler2D tS,tV;uniform vec2 uC,uSz;uniform float uH,uShow;varying vec3 vC;varying float vA;${common}${chamfer}
        void main(){
          vec4 s=texture2D(tS,uv);float d=length(s.xy),sp=length(s.zw),h=hash21(uv*733.1);
          if(d<.0035||cham((uv-.5)*uSz,uSz*.5,.030)>0.){gl_Position=vec4(9.,9.,9.,1.);gl_PointSize=0.;return;}
          vC=toLin(texture2D(tV,uv).rgb)*(.85+min(sp*1.1,1.9))*(.75+.5*h)*uShow;vA=smoothstep(.0035,.012,d);
          gl_PointSize=uSz.x/${W}.*uH*(1.30+smoothstep(.01,.12,d)*(.45+1.25*h*h))+.5;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(uC+(uv-.5)*uSz+s.xy,0.,1.);}`,
      fragmentShader: `varying vec3 vC;varying float vA;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;vec3 n=vec3(q.x,-q.y,sqrt(1.-r));float l=max(dot(n,normalize(vec3(-.45,.65,.62))),0.);gl_FragColor=vec4(vC*(.42+.85*l)+vC*pow(l,22.)*.9+pow(l,40.)*.06,vA*smoothstep(1.,.86,r));}`,
    }));
    this.dust.frustumCulled = this.sheet.frustumCulled = false; this.sheet.renderOrder = 1; this.dust.renderOrder = 2;
    this.scene.add(this.bg.mesh, this.sheet, this.dust);
    this.m = new THREE.Vector2(); this.pm = new THREE.Vector2(); this.mv = new THREE.Vector2(); this.kick = 0;
  }

  layout(ctx) {
    const a = ctx.aspect, tall = a < 0.95, short = !tall && ctx.css < 520, w = tall ? a * 0.92 : Math.min(a * (short ? 0.46 : 0.52), 1.16);
    this.cam.left = -a / 2; this.cam.right = a / 2; this.cam.updateProjectionMatrix();
    this.u.uSz.value.set(w, (w * 9) / 16); this.u.uC.value.set(tall ? 0 : a > 1.3 ? 0.03 : 0.06, tall ? 0.5 - (w * 9) / 32 - 84 / ctx.css : 0.035); if (short) this.u.uC.value.x = a / 2 - w / 2 - 24 / ctx.css;
    document.documentElement.style.setProperty('--picture', `${Math.round((0.5 - this.u.uC.value.y + (w * 9) / 32) * ctx.css)}px`);
  }

  open(project, clip) { this.u.tV.value = clip.texture; this.u.uAccent.value.set(project.accent); this.kick = 1; }

  update(ctx, show) {
    const u = this.u, s = this.sim.uniforms, dt = Math.max(ctx.dt, 1 / 240);
    u.uAsp.value = ctx.aspect; u.uTime.value = ctx.time; u.uH.value = ctx.h; u.uShow.value = show; u.tSoft.value = ctx.detailSoft; u.tFluid.value = ctx.fluid; u.tNoise.value = ctx.assets.noise;
    this.m.set((ctx.pointer.x - 0.5) * ctx.aspect, ctx.pointer.y - 0.5);
    this.mv.copy(this.m).sub(this.pm).divideScalar(dt).clampLength(0, 3); this.pm.copy(this.m);
    if (ctx.calm) { this.mv.set(0, 0); this.kick = 0; }
    s.uM.value.copy(this.m); s.uMv.value.copy(this.mv); s.uDt.value = Math.min(ctx.dt, 1 / 30); s.uKick.value = this.kick; this.kick = 0;
    u.tS.value = this.state.read.texture; this.sim.render(ctx.gl, this.state.write); this.state.swap(); u.tS.value = this.state.read.texture;
  }

  /** Is the pointer over the video? */
  over(ctx) { const u = this.u, x = (ctx.pointer.x - 0.5) * ctx.aspect - u.uC.value.x, y = ctx.pointer.y - 0.5 - u.uC.value.y; return Math.abs(x) < u.uSz.value.x / 2 && Math.abs(y) < u.uSz.value.y / 2; }
  render(ctx, target) { ctx.gl.setRenderTarget(target); ctx.gl.clear(); ctx.gl.render(this.scene, this.cam); }
}
