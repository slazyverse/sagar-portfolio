import * as THREE from 'three';

/** Load the two portrait photos (same framing: a straight face and a smile) and grade each twice:
 *  a clean black-and-white print for the photograph itself, and a light map for the particles (local contrast and an edge boost,
 *  so hair and beard hold detail as dust). Both fade out below the chin and at the sides of the crop. */
export async function portraitData(urls) {
  const imgs = await Promise.all(urls.map(async (u) => createImageBitmap(await (await fetch(u)).blob())));
  const w = imgs[0].width, h = imgs[0].height, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d', { willReadFrequently: true });
  const blur = (src, r) => { const a = new Float32Array(w * h), b = new Float32Array(w * h); // two box passes each way: close to a gaussian
    const pass = (from, to, dx, n, m) => { for (let j = 0; j < m; j++) { let s = 0; const at = (i) => from[dx ? j * w + Math.min(n - 1, Math.max(0, i)) : Math.min(n - 1, Math.max(0, i)) * w + j]; for (let i = -r; i <= r; i++) s += at(i); for (let i = 0; i < n; i++) { to[dx ? j * w + i : i * w + j] = s / (2 * r + 1); s += at(i + r + 1) - at(i - r); } } };
    pass(src, a, 1, w, h); pass(a, b, 0, h, w); pass(b, a, 1, w, h); pass(a, b, 0, h, w); return b; };
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const maps = imgs.map((im) => {
    g.clearRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h); const px = g.getImageData(0, 0, w, h).data, L = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) L[i] = (px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11) / 255;
    const B = blur(L, 16), dust = new Float32Array(w * h), print = new Float32Array(w * h);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x, gx = L[i + 1 - w] + 2 * L[i + 1] + L[i + 1 + w] - L[i - 1 - w] - 2 * L[i - 1] - L[i - 1 + w], gy = L[i + w - 1] + 2 * L[i + w] + L[i + w + 1] - L[i - w - 1] - 2 * L[i - w] - L[i - w + 1];
      const v = y / h, u = x / w, keep = (1 - 0.8 * clamp((v - 0.72) / 0.2)) * clamp(u / 0.06) * clamp((1 - u) / 0.06) * clamp((1 - v) / 0.04);
      const detail = clamp(L[i] + (L[i] - B[i]) * 1.6), edge = Math.min(1, Math.hypot(gx, gy) * 1.6);
      dust[i] = clamp((Math.pow(detail, 0.72) * 1.05 + edge * 0.45 - 0.1) / 0.9) * keep;
      let c = clamp((L[i] - 0.012) / 0.82); c = clamp(c + (c - B[i]) * 0.45); c = 0.55 * c * c * (3 - 2 * c) + 0.45 * Math.pow(c, 0.85);   // a print: deep blacks, open mid-tones, a little local contrast
      print[i] = c * keep;
    }
    return { dust, print };
  });
  const data = new Uint8Array(w * h * 4); for (let i = 0; i < w * h; i++) data.set([maps[0].dust[i] * 255, maps[1].dust[i] * 255, maps[0].print[i] * 255, maps[1].print[i] * 255], i * 4);
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat); tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true;
  return { tex, w, h, a: maps[0].dust, b: maps[1].dust };
}

// Where the photograph is whole and where it has come apart into dust: shared by the photograph and its particles, so they always agree.
const mask = /* glsl */ `uniform sampler2D tFace,tFluid,tNoise;uniform float uTime,uForm,uLeave,uSmile,uHand,uAsp,uGain;uniform vec2 uPtr;uniform vec4 uBurst;
  float progress(vec2 uv,float j){float n=texture2D(tNoise,uv*1.3+.17).x;return clamp((uForm*1.6-(n*.42+uv.y*.58+j)*.6)/.6,0.,1.);}    // it gathers top first, as if lit from above
  float leaving(vec2 uv){float n=texture2D(tNoise,uv*1.1+.5).y;return clamp((uLeave*1.6-(n*.5+uv.y*.5)*.6)/.5,0.,1.);}
  float stir(vec2 sc){vec2 fl=texture2D(tFluid,clamp(sc*.5+.5,0.,1.)).xy;float d=smoothstep(.45,1.7,length(fl));                       // where you stir the water it comes apart
    float age=uTime-uBurst.z;if(age>0.&&age<4.){vec2 bv=(sc-uBurst.xy)*vec2(uAsp,1.);d=max(d,exp(-dot(bv,bv)*3.)*clamp(1.5-age*.6,0.,1.));}return clamp(d,0.,1.);}
  float border(vec2 uv){return smoothstep(1.03,.74,length((uv-vec2(.5,.45))/vec2(.5,.6)));}                                      // the print has no edge: it frays into dust
  float solid(vec2 uv,vec2 sc,float j){return smoothstep(.8,1.,progress(uv,j))*(1.-leaving(uv))*(1.-stir(sc))*border(uv);}`;

/** Sagar: a black-and-white photograph that is made of dust. As you arrive, the dust drifting in the water gathers, top first, and the
 *  print develops out of it. Stir the water over it and it comes apart there into particles that swirl with the current, then settles
 *  back into a clean photograph as the water calms. A press blows a hole through it; come close and he smiles. Scrolling on, it rises away.
 *  data: from portraitData(); count: how many particles. */
export class Portrait {
  constructor(A, data, count) {
    const { w, h, a, b } = data, cdf = new Float32Array(w * h); let s = 0;
    for (let i = 0; i < w * h; i++) { s += Math.pow(Math.max(a[i], b[i]), 1.5) + 0.00005; cdf[i] = s; }
    let seed = 7; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const uv = new Float32Array(count * 2), rnd = new Float32Array(count * 4), dust = Math.floor(count * 0.06);
    for (let n = 0; n < count; n++) {
      if (n < dust) uv.set([2 + R(), 2 + R()], n * 2); else {
        const want = R() * s; let lo = 0, hi = w * h - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cdf[m] < want) lo = m + 1; else hi = m; }
        uv.set([((lo % w) + R()) / w, (Math.floor(lo / w) + R()) / h], n * 2);
      }
      rnd.set([R(), R(), R(), R()], n * 4);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3)); geo.setAttribute('aUv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('aR', new THREE.BufferAttribute(rnd, 4));
    geo.userData.n = count;
    this.u = {
      tFace: { value: data.tex }, tFluid: { value: null }, tNoise: { value: A.noise }, uTime: { value: 0 }, uForm: { value: 0 }, uLeave: { value: 0 }, uSmile: { value: 0 }, uH: { value: 1000 }, uFocus: { value: 10 },
      uAsp: { value: 1 }, uSize: { value: new THREE.Vector2(3, 4.5) }, uPtr: { value: new THREE.Vector2(9, 9) }, uHand: { value: 0 }, uBurst: { value: new THREE.Vector4(0, 0, -99, 0) }, uGain: { value: 1 },
    };

    // the photograph: a print that develops out of the dust, with a bright edge wherever it is coming apart or coming back
    this.photo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `uniform vec2 uSize;varying vec2 vUv;varying vec4 vClip;void main(){vUv=uv;vClip=projectionMatrix*modelViewMatrix*vec4(position*vec3(uSize,1.),1.);gl_Position=vClip;}`,
      fragmentShader: /* glsl */ `${mask}varying vec2 vUv;varying vec4 vClip;
        void main(){vec2 uv=vec2(vUv.x,1.-vUv.y),sc=vClip.xy/vClip.w;float S=solid(uv,sc,0.);
          float nf=texture2D(tNoise,uv*5.1).y*.65+texture2D(tNoise,uv*19.).z*.35,th=S*1.14-.07,vis=smoothstep(nf-.025,nf+.025,th);   // it breaks into flakes, not a fade
          float edge=exp(-abs(th-nf)*42.)*smoothstep(0.,.05,S)*(1.-S);
          vec4 f=texture2D(tFace,uv);float sm=smoothstep(nf-.1,nf+.1,uSmile*1.2-.1),L=mix(f.b,f.a,sm);                                // the smile arrives in flakes too
          float top=.92+.2*smoothstep(.7,0.,uv.y),grain=(fract(sin(dot(gl_FragCoord.xy+uTime*60.,vec2(12.9898,78.233)))*43758.5453)-.5)*.035;
          gl_FragColor=vec4(vec3(max(L*top+grain*L,0.))*vis*uGain+vec3(.95)*edge*.8*uGain*f.r,1.);}`,
    }));
    this.photo.frustumCulled = false;

    // the dust it is made of: visible where the photograph is not whole
    this.points = new THREE.Points(geo, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `${mask}attribute vec2 aUv;attribute vec4 aR;uniform float uH,uFocus;uniform vec2 uSize;varying float vA,vS;
        void main(){float t=uTime;bool free=aUv.x>1.5;vec2 uv=fract(aUv);
          vec4 f=texture2D(tFace,uv);float I=mix(f.r,f.g,uSmile);
          vec3 home=vec3((uv.x-.5)*uSize.x,(.5-uv.y)*uSize.y,(aR.w-.5)*.02*uSize.x);
          vec4 hc=projectionMatrix*modelViewMatrix*vec4(home,1.);vec2 sc=hc.xy/hc.w;
          float j=aR.x*.06,k=free?0.:progress(uv,j),e=1.-pow(1.-k,3.),lv=leaving(uv),D=free?0.:stir(sc)*(1.-lv),S=free?0.:solid(uv,sc,j);
          vec4 n=texture2D(tNoise,aR.xy*.7+t*.004);vec3 far=vec3((aR.y-.5)*16.,(aR.z-.5)*10.,(aR.w-.5)*7.-1.)+(n.xyz-.5)*vec3(1.6,1.2,1.)+vec3(sin(t*.05+aR.x*30.),sin(t*.04+aR.y*30.)*.5,0.)*.8;
          vec3 swirl=(texture2D(tNoise,aR.zw*.5+t*.01).xyz-.5)*vec3(2.6,2.,1.6)*sin(3.14159*k);
          float glint=step(aR.z,.14)*pow(I,1.4)*(.25+.35*pow(.5+.5*sin(t*(.4+aR.y)+aR.x*60.),6.));                                           // a few stay lit on the print, like dust in the light
          vec3 eddy=(texture2D(tNoise,aR.yx*.6+t*.02).xyz-.5)*vec3(1.4,1.4,1.)+vec3(0.,.15,0.);
          vec3 p=mix(far,home,e)+swirl+eddy*D*(.5+aR.z)*1.3+vec3(0.,0.,.05+.12*aR.x)*glint*S;                                                                    // stirred free, it swirls with the current
          p+=vec3((aR.y-.5)*2.4*lv+sin(t+aR.x*20.)*.2*lv,lv*lv*(3.5+aR.z*7.),(aR.w-.5)*2.*lv);                                // scrolling on, it rises away
          vec4 m=modelViewMatrix*vec4(p,1.);vec2 fl=texture2D(tFluid,clamp(sc*.5+.5,0.,1.)).xy;m.xy+=fl*(-m.z)*.03*(.3+D);
          float age=uTime-uBurst.z;if(age>0.&&age<4.){vec2 bv=(sc-uBurst.xy)*vec2(uAsp,1.);float br=length(bv),kick=exp(-br*br*(5.+aR.z*6.))*age*exp(-age*2.)*5.*(.3+1.3*aR.x*aR.x);
            vec3 ed=(texture2D(tNoise,aR.yx*.6+age*.05).xyz-.5)*vec3(2.4,2.4,1.6);m.xyz+=(vec3(normalize(bv+1e-4)*(.4+aR.w),(aR.y-.25)*1.2)+ed)*kick;}
          float z=-m.z,on=free?.25+.3*pow(.5+.5*sin(t*(.5+aR.x)+aR.y*50.),12.):(.1+pow(I,1.2)*1.3)*mix(.2,1.,e)*(1.-S)*(1.+D*1.6)+glint*S;
          vA=on*(1.-smoothstep(.45,1.,lv))*smoothstep(.5,2.5,z)*(.55+.45*aR.w);
          float size=(free?.008:.004+.0085*I)*(1.+.7*D),blur=abs(z-uFocus)/z*.012;vS=smoothstep(.002,.012,blur);vA*=pow(size/(size+blur),1.1);
          gl_PointSize=max(1.,uH*(size+blur)/z);gl_Position=projectionMatrix*m;}`,
      fragmentShader: /* glsl */ `varying float vA,vS;uniform float uGain;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;
        float a=mix(smoothstep(1.,.15,r),smoothstep(1.,.6,r)*.8,vS);gl_FragColor=vec4(vec3(vA*a*uGain),1.);}`,
    }));
    this.points.frustumCulled = false;
    this.group = new THREE.Group(); this.group.add(this.photo, this.points); this.photo.renderOrder = 0; this.points.renderOrder = 1;
    this.smile = 0;
  }

  /** A press: the photograph blows apart around it, and the dust finds its way back. */
  poke(ndc, time) { this.u.uBurst.value.set(ndc.x, ndc.y, time, 1); this.kept = time; }

  /** form: 0..1 coming together; leave: 0..1 rising away; smile: should he smile; turn: a small yaw and pitch toward the pointer; hand: 0..1 pointer in play. */
  update(ctx, { form, leave, smile, turn, hand }) {
    const u = this.u; u.uTime.value = ctx.time; u.tFluid.value = ctx.fluid; u.uH.value = ctx.h; u.uAsp.value = ctx.aspect; u.uForm.value = form; u.uLeave.value = leave;
    this.smile += ((smile ? 1 : 0) - this.smile) * Math.min(1, ctx.dt * (smile ? 1.8 : 1.2)); u.uSmile.value = this.smile * this.smile * (3 - 2 * this.smile);
    const r = this.group.rotation, k = Math.min(1, ctx.dt * 2.5); r.y += (turn.x * 0.5 - r.y) * k; r.x += (turn.y * 0.5 - r.x) * k;
    u.uPtr.value.lerp(ctx.ndc, Math.min(1, ctx.dt * 10)); u.uHand.value += (hand - u.uHand.value) * Math.min(1, ctx.dt * 4);
    const g = this.points.geometry; g.setDrawRange(0, Math.floor(g.userData.n * [1, 0.7, 0.55, 0.45][ctx.lite ?? 0]));
  }
}
