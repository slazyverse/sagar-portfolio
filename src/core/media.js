import * as THREE from 'three';
import { Pass, rt } from './pass.js';

const loader = new THREE.TextureLoader();

let peek;
function hasPicture(video) {
  try { peek ??= Object.assign(document.createElement('canvas'), { width: 4, height: 4 }).getContext('2d', { willReadFrequently: true }); peek.clearRect(0, 0, 4, 4); peek.drawImage(video, 0, 0, 4, 4); return peek.getImageData(1, 1, 1, 1).data[3] > 0; } catch { return true; }
}

/** A looping muted video as a texture. Shows its still image first, only downloads when asked, and only plays while something on screen needs it. */
export class Clip {
  constructor(src, poster) {
    const v = (this.video = document.createElement('video'));
    Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'none', crossOrigin: 'anonymous' }); v.setAttribute('playsinline', '');
    this.src = src; this.wanted = false; this.live = false;
    this.movie = new THREE.VideoTexture(v); this.movie.colorSpace = THREE.NoColorSpace; this.movie.generateMipmaps = false; this.movie.minFilter = THREE.LinearFilter; // shaders decode to linear themselves
    // Some phones say a film is playing but hand over empty frames. Only switch from the still once there is a real picture.
    const seen = () => { if (!hasPicture(v)) return; this.live = true; v.removeEventListener('timeupdate', seen); }; if (v.requestVideoFrameCallback && !/^((?!chrome|android).)*safari/i.test(navigator.userAgent)) { v.requestVideoFrameCallback(() => { this.live = true; }); } else v.addEventListener('timeupdate', seen); // peeking at a frame takes 40 ms, so only where it's needed
    this.ready = poster ? new Promise((done) => { this.still = loader.load(poster, done, undefined, done); this.still.colorSpace = THREE.NoColorSpace; this.still.generateMipmaps = false; this.still.minFilter = THREE.LinearFilter; }) : Promise.resolve();
  }
  get texture() { return this.live || !this.still ? this.movie : this.still; }
  get aspect() { const v = this.video, i = this.still?.image; return v.videoWidth ? v.videoWidth / v.videoHeight : i?.width ? i.width / i.height : 16 / 9; }
  arm() { if (!this.video.src) { this.video.src = this.src; this.video.preload = 'auto'; this.video.load(); } }
  want(on) {
    if (on === this.wanted) return;
    this.wanted = on;
    if (on) { this.arm(); this.video.play().catch(() => { this.wanted = false; }); } else this.video.pause();
  }
}

/** Keeps a soft, blurred copy of a clip (backgrounds) plus a mip chain whose top is its average colour (lighting). */
export class SoftClip {
  constructor(size = 192) {
    const h = Math.round((size * 9) / 16);
    this.a = rt(size, h); this.b = rt(size, h, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.copy = new Pass(`varying vec2 vUv;uniform sampler2D t;uniform vec2 d;uniform float uLin;void main(){vec3 c=vec3(0);float w=0.;
      for(int i=-6;i<=6;i++){float f=float(i);float g=exp(-f*f/14.);vec3 s=texture2D(t,vUv+d*f).rgb;c+=(uLin>.5?pow(s,vec3(2.2)):s)*g;w+=g;}gl_FragColor=vec4(c/w,1.);}`,
    { t: { value: null }, d: { value: new THREE.Vector2() }, uLin: { value: 1 } });
    this.size = size; this.h = h;
  }
  get texture() { return this.b.texture; }
  update(gl, clip, spread = 1) {
    const u = this.copy.uniforms;
    u.t.value = clip.texture; u.d.value.set(spread / this.size, 0); u.uLin.value = 1; this.copy.render(gl, this.a);
    u.t.value = this.a.texture; u.d.value.set(0, spread / this.h); u.uLin.value = 0; this.copy.render(gl, this.b);
  }
}
