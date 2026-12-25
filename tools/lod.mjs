// node tools/lod.mjs: makes lighter versions of the big models for weaker graphics chips.
// Each version is only a new list of triangles over the same points, so light maps and paint stay exactly where they are, and the page can switch at any moment.
import fs from 'node:fs';
import { MeshoptDecoder as D, MeshoptSimplifier as Q, MeshoptEncoder as E } from 'meshoptimizer';

await Promise.all([D.ready, Q.ready, E.ready]);
const DIR = new URL('../public/models/', import.meta.url), TYPES = { 5120: [1, 'readInt8', 127], 5121: [1, 'readUInt8', 255], 5122: [2, 'readInt16LE', 32767], 5123: [2, 'readUInt16LE', 65535], 5125: [4, 'readUInt32LE', 1], 5126: [4, 'readFloatLE', 1] }, SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

function read(file) {
  const b = fs.readFileSync(file), length = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + length)), bin = b.subarray(28 + length), p = j.meshes[0].primitives[0];
  const view = (i) => {
    const v = j.bufferViews[i], e = v.extensions?.EXT_meshopt_compression ?? v.extensions?.KHR_meshopt_compression; if (!e) return { d: bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength), stride: v.byteStride };
    const o = new Uint8Array(e.count * e.byteStride); D.decodeGltfBuffer(o, e.count, e.byteStride, bin.subarray(e.byteOffset ?? 0, (e.byteOffset ?? 0) + e.byteLength), e.mode, e.filter); return { d: Buffer.from(o.buffer), stride: e.byteStride };
  };
  const get = (i) => {
    const a = j.accessors[i], { d, stride } = view(a.bufferView), [size, fn, max] = TYPES[a.componentType], k = SIZE[a.type], step = stride || size * k, o = k === 1 ? new Uint32Array(a.count) : new Float32Array(a.count * k);
    for (let n = 0; n < a.count; n++) for (let c = 0; c < k; c++) { const v = d[fn]((a.byteOffset ?? 0) + n * step + c * size); o[n * k + c] = a.normalized ? Math.max(-1, v / max) : v; } return o;
  };
  const node = j.nodes.find((x) => x.mesh === 0); return { scale: node.scale ?? [1, 1, 1], move: node.translation ?? [0, 0, 0], index: get(p.indices), pos: get(p.attributes.POSITION), nor: get(p.attributes.NORMAL), uv: p.attributes.TEXCOORD_0 !== undefined && get(p.attributes.TEXCOORD_0), col: get(p.attributes.COLOR_0) };
}

/** Puts the triangles nearest the usual camera first (in small bunches), so whatever they hide is never shaded. */
function nearFirst(index, pos, eye) {
  const B = 16 * 3, n = Math.ceil(index.length / B), d = new Float32Array(n), order = Uint32Array.from({ length: n }, (_, i) => i), out = new Uint32Array(index.length); let at = 0;
  for (let b = 0; b < n; b++) { let s = 0, c = 0; for (let i = b * B; i < Math.min(index.length, b * B + B); i++) { const v = index[i] * 3; s += Math.hypot(pos[v] - eye[0], pos[v + 1] - eye[1], pos[v + 2] - eye[2]); c++; } d[b] = s / c; }
  order.sort((a, b) => d[a] - d[b]); for (const b of order) { const part = index.subarray(b * B, Math.min(index.length, b * B + B)); out.set(part, at); at += part.length; } return out;
}

// eye: where the camera usually is, in the model's own units after its node's scale
for (const [name, shares, limit, eye] of [['monument', [0.3, 0.13], 0.004, [0, 5, 11]], ['chamber', [0.3, 0.14], 0.004, [0, 0.4, 8]], ['tunnel', [0.4, 0.22], 0.006], ['turtle', [0.3, 0.12], 0.004], ['dolphin', [0.3, 0.12], 0.004], ...['white', 'tiger', 'mako', 'hammer', 'thresher', 'blacktip', 'whale'].map((n) => [n, [0.35, 0.15], 0.004])]) {
  const m = read(new URL(`${name}.glb`, DIR)), n = m.pos.length / 3, W = 9, extra = new Float32Array(n * W), k = m.col.length / n;
  for (let i = 0; i < n; i++) { extra.set(m.nor.subarray(i * 3, i * 3 + 3), i * W); extra.set(m.col.subarray(i * k, i * k + Math.min(k, 4)), i * W + 3); if (m.uv) extra.set(m.uv.subarray(i * 2, i * 2 + 2), i * W + 7); }
  const parts = [], head = [shares.length]; let line = `${name}: ${m.index.length / 3} triangles`;
  for (const share of shares) {
    let [index, error] = Q.simplifyWithAttributes(m.index, m.pos, 3, extra, W, [0.25, 0.25, 0.25, 0.2, 0.2, 0.2, 0.3, 0.5, 0.5], null, Math.floor((m.index.length / 3) * share) * 3, limit, []); if (eye) index = nearFirst(index, m.pos, eye.map((x, c) => (x - m.move[c]) / m.scale[c]));
    const packed = E.encodeGltfBuffer(new Uint8Array(index.buffer, index.byteOffset, index.byteLength), index.length, 4, 'TRIANGLES'); parts.push(packed); head.push(index.length, packed.length);
    line += ` → ${index.length / 3} (${new Set(index).size} points, error ${error.toFixed(5)})`;
  }
  const h = new Uint8Array(new Uint32Array(head).buffer), out = Buffer.concat([h, ...parts]); fs.writeFileSync(new URL(`${name}_lod.bin`, DIR), out); console.log(line, `${(out.length / 1024).toFixed(0)} KB`);
}
