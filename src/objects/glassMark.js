import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { common, env, grain } from '../core/glsl.js';

// The monogram is a stroke: edit these points (or the width) to change the letter.
export const MARK = { width: 0.27, points: [[0.47, 0.6], [-0.2, 0.6], [-0.46, 0.36], [-0.46, 0.17], [0.46, -0.17], [0.46, -0.36], [0.2, -0.6], [-0.47, -0.6]] };

function strokeShape(points, width) {
  const p = points.map(([x, y]) => new THREE.Vector2(x, y)), L = [], R = [], h = width / 2;
  for (let i = 0; i < p.length; i++) {
    const a = p[i - 1] ?? p[i], b = p[i], c = p[i + 1] ?? p[i];
    const d1 = b.clone().sub(a).normalize(), d2 = c.clone().sub(b).normalize();
    if (!i) d1.copy(d2); if (i === p.length - 1) d2.copy(d1);
    const n1 = new THREE.Vector2(-d1.y, d1.x), m = n1.clone().add(new THREE.Vector2(-d2.y, d2.x)).normalize();
    m.multiplyScalar(h / Math.max(0.35, m.dot(n1)));
    L.push(b.clone().add(m)); R.push(b.clone().sub(m));
  }
  return new THREE.Shape([...L, ...R.reverse()]);
}

const bevel = (shape, depth, size) => {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: size, bevelThickness: size, bevelSegments: 12, curveSegments: 12 });
  g.translate(0, 0, -depth / 2); g.deleteAttribute('uv');
  return toCreasedNormals(g, 0.5);
};

/** Part of a ring with a soft rounded-square section. Built by hand so its normals are exact and highlights stay clean. */
function arc(radius, w, d, from, to) {
  const U = 220, V = 48, pos = [], nor = [], idx = [], e = 2 / 3.2; // superellipse exponent
  const pw = (x) => Math.sign(x) * Math.pow(Math.abs(x), e), pn = (x) => Math.sign(x) * Math.pow(Math.abs(x), 2 - e);
  for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) {
    const v = (j / V) * Math.PI * 2, cv = Math.cos(v), sv = Math.sin(v);
    const end = Math.min(i, U - i) / 6, k = end < 1 ? Math.sqrt(1 - (1 - end) ** 2) : 1; // rounded, closed ends
    const a = from + ((to - from) * i) / U + pw(cv) * 0.05, r = radius + pw(cv) * w * k, cap = end < 1 ? (1 - end) * (i < U / 2 ? -1 : 1) : 0;
    pos.push(Math.cos(a) * r, Math.sin(a) * r, pw(sv) * d * k);
    const nr = pn(cv) / w, nz = pn(sv) / d, l = Math.hypot(nr, nz) || 1, n = new THREE.Vector3(Math.cos(a) * (nr / l) - Math.sin(a) * cap * 1.6, Math.sin(a) * (nr / l) + Math.cos(a) * cap * 1.6, nz / l).normalize();
    nor.push(n.x, n.y, n.z);
    if (i < U && j < V) { const p = i * (V + 1) + j, q = p + V + 1; idx.push(p, q, p + 1, q, q + 1, p + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}

let geometries;
const buildGeometries = () => (geometries ??= {
  mark: bevel(strokeShape(MARK.points, MARK.width - 0.2), 0.02, 0.11),
  ringA: arc(0.93, 0.068, 0.085, -0.53, 2.5),
  ringB: arc(0.93, 0.068, 0.085, 2.61, 5.64),
});

/** Real glass: Fresnel reflections of a photo studio, dispersion, a second bounce off the back wall, slight absorption and surface haze. */
export function glassMaterial(A) {
  return new THREE.ShaderMaterial({
    uniforms: {
      tEnv: { value: A.studio.map }, uEnvTurn: { value: 0 }, tNoise: { value: A.noise }, tBack: { value: null }, tNorm: { value: null }, uRes: { value: new THREE.Vector2() }, uTime: { value: 0 },
      uAmb: { value: new THREE.Color() }, uBend: { value: 0.2 }, uFilm: { value: 0.16 }, uGain: { value: 1 }, uShine: { value: 0 }, uHue: { value: 0 }, uArc: { value: 0.8 }, uLight: { value: 1 }, uTint: { value: new THREE.Color(0.93, 0.98, 0.985) },
    },
    vertexShader: `centroid varying vec3 vN,vP,vO;varying vec3 vW;void main(){vec4 m=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vP=m.xyz;vO=position;vW=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*m;}`,
    fragmentShader: `centroid varying vec3 vN,vP,vO;varying vec3 vW;uniform sampler2D tBack,tNorm;uniform vec2 uRes;uniform float uTime,uBend,uFilm,uGain,uLight,uShine,uHue,uArc;uniform vec3 uAmb,uTint;
      ${common}${env}${grain}
      void main(){
        vec2 uv=gl_FragCoord.xy/uRes,asp=vec2(uRes.y/uRes.x,1.);vec3 V=normalize(-vP),N=normalize(vN),On=normalize(vW);
        float smudge=tri(vO*.35+3.,On);                                              // the surface itself stays perfectly clean
        vec3 Nb=texture2D(tNorm,uv).xyz,n=normalize(N-Nb*.55);
        float nv=clamp(dot(N,V),0.,1.),F=.045+.955*pow(1.-nv,5.);
        vec3 acc=vec3(0.),ws=vec3(0.);float j=hash21(gl_FragCoord.xy+fract(uTime)*61.);
        for(int i=0;i<12;i++){float k=(float(i)+j)/12.;vec3 w=clamp(1.-abs(k-vec3(.17,.5,.83))*vec3(3.1,2.7,3.1),0.,1.);
          vec3 rd=refract(-V,n,1./mix(1.485,1.545,k));vec2 o=(rd+V).xy*uBend*asp;acc+=w*textureLod(tBack,uv+o,.6+smudge*.9).rgb;ws+=w;}
        acc/=ws;
        float path=mix(.34,1.,pow(1.-nv,1.5));vec3 body=acc*pow(uTint,vec3(path*2.4));    // thicker glass, greener glass
        float lod=.35+smoothstep(.5,.8,smudge)*.7;
        vec3 R=reflect(-V,N),rf=envMap(R,lod);rf/=1.+dot(rf,vec3(.3,.5,.2))*.07;
        vec3 Ti=refract(-V,N,1./1.5),Ri=reflect(Ti,normalize(-Nb+.0001));vec3 inner=envMap(Ri,.8)*vec3(.95,1.,1.02);   // light that went in and bounced back out
        vec3 thr=envMap(refract(Ti,normalize(Nb+.0001),1.5)+Ti*.35,1.2);
        vec3 ir=mix(vec3(1.),film(nv*.8+smudge*.5)*1.6,uFilm);
        vec3 c=body*(1.-F)+rf*ir*(F*1.15+.018)*uLight+inner*ir*.085*uLight+thr*.045*uLight+uAmb*(.05+.4*pow(1.-nv,3.));
        float arc=pow(max(dot(N,normalize(vec3(-.52,-.72,.46))),0.),7.)+.35*pow(max(dot(N,normalize(vec3(.6,.66,.45))),0.),10.);vec3 hue=film(uHue+vO.x*.22+vO.y*.16+nv*.35);c+=hue*hue*arc*uArc;   // a band of shifting colour, like light through a prism
        c+=(vec3(1.,.97,.93)*(.16+2.6*pow(1.-nv,1.8))+hue*(.5+.8*arc)+uAmb*1.6)*uShine;                                                  // lit up from within
        c=mix(acc*.85,c,smoothstep(.0,.13,nv));                                       // calm the last pixel of the outline
        gl_FragColor=vec4(min(c,vec3(9.))*uGain+acc*(1.-uGain),1.);
      }`,
  });
}

/** Two broken ring halves around an angular monogram, all glass. */
export class GlassMark {
  constructor(A) {
    const g = buildGeometries();
    this.material = glassMaterial(A); this.group = new THREE.Group();
    this.ringA = new THREE.Mesh(g.ringA, this.material); this.ringB = new THREE.Mesh(g.ringB, this.material); this.mark = new THREE.Mesh(g.mark, this.material);
    this.mark.scale.setScalar(0.66); this.group.add(this.ringA, this.ringB, this.mark);
  }
  update(ctx, stage, turn = 0) {
    const u = this.material.uniforms;
    u.tBack.value = stage.back.texture; u.tNorm.value = stage.norm.texture; u.uEnvTurn.value = turn;
    u.uRes.value.set(ctx.w, ctx.h); u.uTime.value = ctx.time; u.uAmb.value.copy(ctx.amb);
  }
}
