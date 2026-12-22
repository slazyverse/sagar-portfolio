// Shared GLSL chunks.
export const common = /* glsl */ `
#define TAU 6.28318530718
float hash11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float hash21(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
vec2 hash22(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.xx+a.yz)*a.zy);}
float hash31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y);}
float vnoise3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(hash31(i),hash31(i+vec3(1,0,0)),f.x),mix(hash31(i+vec3(0,1,0)),hash31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash31(i+vec3(0,0,1)),hash31(i+vec3(1,0,1)),f.x),mix(hash31(i+vec3(0,1,1)),hash31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vnoise(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
vec3 toLin(vec3 c){return pow(max(c,0.),vec3(2.2));}
float sat(float x){return clamp(x,0.,1.);}
// Thin-film interference colours (soap bubble / oil).
vec3 film(float x){return .5+.5*cos(TAU*(x*vec3(1.,1.18,1.42)+vec3(0.,.33,.67)));}
`;

/** Reflections of a photographed-style studio panorama. lod: 0 = mirror, 6 = matte. */
export const env = /* glsl */ `
uniform sampler2D tEnv;uniform float uEnvTurn;
vec3 envMap(vec3 d,float lod){d=normalize(d);vec2 uv=vec2(atan(d.z,d.x)*.15915494+.5+uEnvTurn,asin(clamp(d.y,-1.,1.))*.31830989+.5);return min(textureLod(tEnv,uv,lod).rgb,vec3(14.));}
`;

/** Surface grain from a tiling noise texture, and bump mapping without tangents. */
export const grain = /* glsl */ `
uniform sampler2D tNoise;uniform float uCheap;   // uCheap: weaker machines read the noise from the one side a surface faces, not all three
float tri(vec3 p,vec3 n){vec3 w=n*n;float r;if(uCheap>.5){bool x=w.x>w.y&&w.x>w.z,y=!x&&w.y>w.z;vec3 t=texture2D(tNoise,x?p.zy:y?p.xz:p.xy).xyz;r=x?t.x:y?t.y:t.z;}else r=texture2D(tNoise,p.zy).x*w.x+texture2D(tNoise,p.xz).y*w.y+texture2D(tNoise,p.xy).z*w.z;return r;}
vec3 bump(vec3 N,vec3 P,float h,float s){vec3 dx=dFdx(P),dy=dFdy(P);vec3 a=cross(dy,N),b=cross(N,dx);float det=dot(dx,a);vec3 g=sign(det)*(dFdx(h)*a+dFdy(h)*b);return normalize(abs(det)*N-s*g);}
`;
