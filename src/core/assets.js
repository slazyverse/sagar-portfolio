import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Pass } from './pass.js';

const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), bitmaps = new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
try { MeshoptDecoder.useWorkers?.(1); } catch { /* it unpacks here instead */ }

/** Lets one frame go by, so work can be spread out instead of holding the page up. (A hidden tab draws no frames, hence the timer.) */
export const pause = () => new Promise((done) => { const t = setTimeout(done, 120); requestAnimationFrame(() => { clearTimeout(t); setTimeout(done, 0); }); });

let worker, ticket = 0; const waiting = new Map();
/** A light panorama (.exr) as { data, width, height }, unpacked in a worker, or here if workers are not to be had. */
async function unpack(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); const buffer = await r.arrayBuffer();
  try {
    if (!worker) { worker = new Worker(new URL('./exr.worker.js', import.meta.url), { type: 'module' }); worker.onmessage = ({ data }) => { waiting.get(data.id)?.(data); waiting.delete(data.id); }; worker.onerror = () => { waiting.forEach((f) => f({ error: 'worker' })); waiting.clear(); }; }
    const out = await new Promise((done) => { const id = ++ticket; waiting.set(id, done); worker.postMessage({ id, buffer }); }); if (!out.error) return out;
  } catch { /* fall through */ }
  const { EXRLoader } = await import('three/addons/loaders/EXRLoader.js'); return new EXRLoader().parse(buffer);
}

// Images are uploaded top row first, which is the glTF convention (v = 0 at the top).
/** First mesh of a compressed .glb as plain float geometry, with its node transform applied. */
export async function model(url) {
  const { scene } = await gltf.loadAsync(url); let m; scene.updateMatrixWorld(true); scene.traverse((o) => { if (o.isMesh && !m) m = o; });
  const src = m.geometry, g = new THREE.BufferGeometry(), n = src.attributes.position.count;
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 4]]) {
    const a = src.attributes[name]; if (!a) continue; await pause();
    const paint = name === 'color', k = Math.min(size, a.itemSize), out = paint ? new Uint8Array(n * 4) : new Float32Array(n * size), from = a.data?.array ?? a.array, step = a.data?.stride ?? a.itemSize, first = a.offset ?? 0;
    const whole = a.normalized ? { Int8Array: 127, Uint8Array: 255, Int16Array: 32767, Uint16Array: 65535 }[from.constructor.name] ?? 1 : 1, scale = (paint ? 255 : 1) / whole; // plain loops over the raw numbers: ten times quicker than asking for them one by one
    for (let i = 0; i < n; i++) for (let c = 0, p = first + i * step, q = i * size; c < k; c++) { const v = Math.max(from[p + c], -whole) * scale; out[q + c] = paint ? Math.round(v) : v; }
    g.setAttribute(name, new THREE.BufferAttribute(out, name === 'color' ? 4 : size, name === 'color'));
  }
  g.setIndex(src.index); const q = m.matrixWorld.clone();
  g.attributes.position.applyMatrix4(q); g.attributes.normal.applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(q));
  return g;
}

export async function image(url, { mips = true, repeat = false } = {}) {
  const t = new THREE.Texture(await bitmaps.loadAsync(url)); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = mips; t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t;
}

/** Studio panorama: `.map` for our own shaders, `.pmrem` for three's physical materials. */
export async function panorama(gl, url) {
  const { data, width, height } = await unpack(url), map = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.HalfFloatType); map.colorSpace = THREE.LinearSRGBColorSpace; map.minFilter = map.magFilter = THREE.LinearFilter; map.needsUpdate = true; await pause(); map.mapping = THREE.EquirectangularReflectionMapping; const pm = new THREE.PMREMGenerator(gl), pmrem = pm.fromEquirectangular(map).texture; pm.dispose();
  map.mapping = THREE.UVMapping; map.wrapS = THREE.RepeatWrapping; map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter; map.magFilter = THREE.LinearFilter; map.needsUpdate = true;
  return { map, pmrem };
}

/** Packs up to three greyscale light maps into one texture (r, g, b) so a surface needs a single lookup. */
export async function lightmaps(gl, urls) {
  const maps = await Promise.all(urls.map((u) => image(u, { mips: false }))), s = maps[0].image.width;
  const t = new THREE.WebGLRenderTarget(s, s, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8 });
  const p = new Pass(`varying vec2 vUv;uniform sampler2D a,b,c;void main(){gl_FragColor=vec4(texture2D(a,vUv).r,texture2D(b,vUv).r,texture2D(c,vUv).r,1.);}`, { a: { value: maps[0] }, b: { value: maps[1] }, c: { value: maps[2] } });
  for (const m of maps) { gl.initTexture(m); await pause(); } p.render(gl, t); maps.forEach((m) => { m.dispose(); m.image.close?.(); }); return t.texture;
}

/** Tiling value noise, four independent channels: cheap surface detail for every material. */
export function noiseTexture(size = 256) {
  const d = new Uint8Array(size * size * 4), lat = (n) => Float32Array.from({ length: n * n }, () => Math.random());
  for (let c = 0; c < 4; c++) {
    const oct = [8, 16, 32, 64, 128].map((n) => [n, lat(n)]);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      let v = 0, a = 0.5, sum = 0;
      for (const [n, l] of oct) {
        const fx = (x / size) * n, fy = (y / size) * n, i = fx | 0, j = fy | 0, u = fx - i, w = fy - j, su = u * u * (3 - 2 * u), sw = w * w * (3 - 2 * w), I = (i + 1) % n, J = ((j + 1) % n) * n;
        v += a * ((l[j * n + i] * (1 - su) + l[j * n + I] * su) * (1 - sw) + (l[J + i] * (1 - su) + l[J + I] * su) * sw); sum += a; a *= 0.6;
      }
      d[(y * size + x) * 4 + c] = Math.max(0, Math.min(255, ((v / sum - 0.5) * 1.6 + 0.5) * 255));
    }
  }
  const t = new THREE.DataTexture(d, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t;
}
