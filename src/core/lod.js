import { BufferAttribute } from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/** Lighter versions of a model, made by tools/lod.mjs. Each is only a shorter list of triangles over the same points, so nothing else about the model changes
 *  and it can be swapped between two frames. If the file can't be fetched the full model simply stays. */
export async function lighter(geometry, url) {
  try {
    const [b] = await Promise.all([fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status)))), MeshoptDecoder.ready]), n = new Uint32Array(b, 0, 1)[0], h = new Uint32Array(b, 4, n * 2), list = [geometry.index]; let at = 4 + n * 8;
    for (let i = 0; i < n; i++) { const count = h[i * 2], size = h[i * 2 + 1], out = new Uint32Array(count); MeshoptDecoder.decodeGltfBuffer(new Uint8Array(out.buffer), count, 4, new Uint8Array(b, at, size), 'TRIANGLES'); at += size; list.push(new BufferAttribute(out, 1)); }
    geometry.userData.lods = list;
  } catch { /* the full model stays */ }
  return geometry;
}

/** Shows the version of a model that suits a lite level: 0 the full one, 1 about a third of the triangles, 2 and up about an eighth. */
export function detail(geometry, lite, lods = geometry.userData.lods) { if (!lods) return; const want = lods[Math.min(lite, lods.length - 1)]; if (geometry.index !== want) geometry.setIndex(want); }
