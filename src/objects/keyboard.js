import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { damp, smooth } from '../core/math.js';

// [legend, width, kind, KeyboardEvent.code]. Kinds: k letter, m modifier, a accent.
const L = (s, pre = 'Key') => [...s].map((c) => [c, 1, 'k', pre + c]);
const ROWS = [
  [['ESC', 1, 'a', 'Escape'], ...L('1234567890', 'Digit'), ['-', 1, 'k', 'Minus'], ['=', 1, 'k', 'Equal'], ['BACK', 2, 'm', 'Backspace'], ['DEL', 1, 'm', 'Delete']],
  [['TAB', 1.5, 'm', 'Tab'], ...L('QWERTYUIOP'), ['[', 1, 'k', 'BracketLeft'], [']', 1, 'k', 'BracketRight'], ['\\', 1.5, 'm', 'Backslash'], ['PGUP', 1, 'm', 'PageUp']],
  [['CAPS', 1.75, 'm', 'CapsLock'], ...L('ASDFGHJKL'), [';', 1, 'k', 'Semicolon'], ["'", 1, 'k', 'Quote'], ['ENTER', 2.25, 'a', 'Enter'], ['PGDN', 1, 'm', 'PageDown']],
  [['SHIFT', 2.25, 'm', 'ShiftLeft'], ...L('ZXCVBNM'), [',', 1, 'k', 'Comma'], ['.', 1, 'k', 'Period'], ['/', 1, 'k', 'Slash'], ['SHIFT', 1.75, 'm', 'ShiftRight'], ['↑', 1, 'm', 'ArrowUp'], ['END', 1, 'm', 'End']],
  [['CTRL', 1.25, 'm', 'ControlLeft'], ['WIN', 1.25, 'm', 'MetaLeft'], ['ALT', 1.25, 'm', 'AltLeft'], ['', 6.25, 'k', 'Space'], ['ALT', 1, 'm', 'AltRight'], ['FN', 1, 'm', 'Fn'], ['CTRL', 1, 'm', 'ControlRight'], ['←', 1, 'm', 'ArrowLeft'], ['↓', 1, 'm', 'ArrowDown'], ['→', 1, 'm', 'ArrowRight']],
];
const COLS = 12, CELLS = 6, TILT = [0.2, 0.1, 0.0, -0.1, -0.1], HEIGHT = [0.5, 0.44, 0.41, 0.44, 0.44];

export const FINISHES = [
  { name: 'Graphite', k: '#26282b', m: '#15171a', a: '#d8481c', legend: '#c9ccce', legendDark: '#0c0c0c', body: '#1c1e21', plate: '#8c6a35', stem: '#b5331c', glow: '#31404a' },
  { name: 'Bone', k: '#d9d4c8', m: '#8f918f', a: '#1f5f57', legend: '#0d0e0f', legendDark: '#e9e6dd', body: '#8f8d88', plate: '#70777c', stem: '#2f7f74', glow: '#5a5f60' },
  { name: 'Ember', k: '#7a1512', m: '#2a0c0c', a: '#d9b48a', legend: '#f0d9c4', legendDark: '#1c0a08', body: '#2b1212', plate: '#a5a9ac', stem: '#d9a441', glow: '#5c1c16' },
];

/** A sculpted keycap: tapered walls, rolled top edge, cylindrical dish. */
const caps = new Map();
function keycap(w, row) {
  const id = `${w}|${row}`; if (caps.has(id)) return caps.get(id);
  const N = 14, pos = [], idx = [], H = HEIGHT[row], bx = w / 2 - 0.028, bz = 0.472, tx = bx - 0.135, tz = bz - 0.135, rings = [], R = 4 * N;
  const ring = (hx, hz, r, y) => { // rounded rectangle, y is a function of (x, z)
    const out = []; for (let q = 0; q < 4; q++) for (let i = 0; i < N; i++) { const a = (q + i / (N - 1)) * (Math.PI / 2), sx = q === 0 || q === 3 ? 1 : -1, sz = q < 2 ? 1 : -1, x = sx * (hx - r) + Math.cos(a) * r, z = sz * (hz - r) + Math.sin(a) * r; out.push(x, y(x, z), z); } rings.push(out);
  };
  const dish = (x) => -0.062 * (1 - Math.min(1, (x / tx) ** 2)), tilt = (z) => z * TILT[row], top = (x, z) => H + tilt(z) + dish(x);
  for (const t of [0, 0.03, 0.3, 0.6, 0.85, 0.93]) { const k = Math.pow(t, 1.25), hx = bx + (tx + 0.028 - bx) * k, hz = bz + (tz + 0.028 - bz) * k, r = 0.055 + 0.075 * k; ring(hx - (t === 0 ? 0.008 : 0), hz - (t === 0 ? 0.008 : 0), r, (x, z) => t * (H - 0.03) + (tilt(z) + dish(x)) * Math.pow(t, 3)); }
  for (const a of [0.35, 0.7, 1]) { const s = Math.sin((a * Math.PI) / 2), c = 1 - Math.cos((a * Math.PI) / 2); ring(tx + 0.028 - 0.028 * c - 0.004, tz + 0.028 - 0.028 * c - 0.004, 0.13 - 0.02 * c, (x, z) => H - 0.03 * (1 - s) + tilt(z) + dish(x)); }
  for (const s of [0.9, 0.72, 0.5, 0.25, 0.02]) ring(tx * s, tz * s, 0.11 * s, top);
  rings.forEach((r) => pos.push(...r));
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < R; j++) { const a = i * R + j, b = i * R + ((j + 1) % R); idx.push(a, a + R, b, b, a + R, b + R); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); caps.set(id, g); return g;
}

const paint = (g, hex, metal = 0) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const boxes = new Map(); // the board has 150 parts in only a few sizes: shape each size once, then copy
const rbox = (w, h, d, r, x = 0, y = 0, z = 0) => { const k = `${w} ${h} ${d} ${r}`; if (!boxes.has(k)) boxes.set(k, new RoundedBoxGeometry(w, h, d, 2, r)); return boxes.get(k).clone().translate(x, y, z); };

function switchGeometry() {
  const frustum = new THREE.CylinderGeometry(0.4, 0.5, 0.3, 4, 1).rotateY(Math.PI / 4).translate(0, 0.44, 0).toNonIndexed(); frustum.computeVertexNormals();
  const parts = [paint(rbox(0.74, 0.3, 0.74, 0.03, 0, 0.12), '#141517'), paint(rbox(0.83, 0.05, 0.83, 0.02, 0, 0.29), '#1b1d20'), paint(frustum, '#25282c')];
  for (const [x, z] of [[-0.2, 0.15], [0.13, 0.26]]) parts.push(paint(new THREE.CylinderGeometry(0.028, 0.02, 0.2, 8).translate(x, -0.1, z), '#c9a25a'));
  parts.push(paint(new THREE.CylinderGeometry(0.1, 0.1, 0.1, 16).translate(0, -0.07, 0), '#141517'));
  return mergeGeometries(parts);
}
const stemGeometry = () => mergeGeometries([rbox(0.34, 0.1, 0.34, 0.03, 0, 0.6), rbox(0.21, 0.2, 0.062, 0.012, 0, 0.72), rbox(0.062, 0.2, 0.21, 0.012, 0, 0.72)]);

const rr = (w, h, r, T = THREE.Shape) => { const s = new T(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5); return s; };
const slab = (shape, depth, bevel, seg = 3) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: seg, curveSegments: 14 }).rotateX(Math.PI / 2).translate(0, depth / 2, 0);

/** The circuit board's artwork: copper routed at 45°, gold pads, white ink. */
function boardTexture(keys) {
  const S = 124, W = 16.1 * S, H = 5.1 * S, mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }, A = mk(), M = mk(), a = A.getContext('2d'), m = M.getContext('2d');
  a.fillStyle = '#0a1512'; a.fillRect(0, 0, W, H); m.fillStyle = '#005a00'; m.fillRect(0, 0, W, H); // green channel = roughness, blue = metalness
  const X = (x) => (x + 8.05) * S, Y = (z) => (z + 2.55) * S, rnd = (i) => { const s = Math.sin(i * 78.233) * 43758.5; return s - Math.floor(s); };
  a.lineWidth = 2.2; a.lineJoin = 'round'; keys.forEach((k, i) => {
    for (let t = 0; t < 4; t++) { a.strokeStyle = t % 2 ? '#14352b' : '#173d31'; let x = X(k.x) - 30 + t * 9, y = Y(k.z) + 26; a.beginPath(); a.moveTo(x, y); for (let s = 0; s < 5; s++) { const h = 14 + rnd(i * 9 + t * 3 + s) * 46, d = (rnd(i + t + s * 5) < 0.5 ? -1 : 1) * (8 + rnd(i * 3 + s) * 26); y += s % 2 ? h : -h * 0.8; a.lineTo(x, y); x += d; y += Math.abs(d) * (s % 2 ? 1 : -1); a.lineTo(x, y); } a.stroke(); }
  });
  keys.forEach((k, i) => {
    const x = X(k.x), y = Y(k.z); a.strokeStyle = 'rgba(220,228,222,.55)'; a.lineWidth = 1.6; a.strokeRect(x - 45, y - 45, 90, 90); a.fillStyle = 'rgba(226,232,226,.75)'; a.font = '500 13px "Kode Mono", monospace'; a.fillText(`SW${i + 1}`, x - 42, y + 41);
    for (const [px, py, r] of [[-25, 18, 8.5], [16, 32, 8.5], [0, 0, 13], [-32, 0, 5], [32, 0, 5]]) { a.fillStyle = r === 13 ? '#020303' : '#c79a4b'; a.beginPath(); a.arc(x + px, y + py, r, 0, 7); a.fill(); if (r !== 13) { m.fillStyle = '#0038ff'; m.beginPath(); m.arc(x + px, y + py, r, 0, 7); m.fill(); a.fillStyle = '#050807'; a.beginPath(); a.arc(x + px, y + py, r * 0.45, 0, 7); a.fill(); } }
  });
  const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; return t; }; return [tex(A, true), tex(M, false)];
}

/** A 65% mechanical keyboard, built part by part so it can come apart. One unit = one key. */
export class Keyboard {
  /** steps: leave the building to the caller, a piece at a time (`for (const _ of keyboard.build(A)) await ...`), so the page never stops for it. */
  constructor(A, steps = false) { if (!steps) for (const _ of this.build(A)); } // eslint-disable-line no-empty
  * build(A) {
    this.group = new THREE.Group(); this.keys = []; this.finish = 0; this.shift = 0; const C = (h) => new THREE.Color(h);
    this.colours = FINISHES.map((f) => Object.fromEntries(Object.entries(f).filter(([k]) => k !== 'name').map(([k, v]) => [k, C(v)])));
    ROWS.forEach((row, r) => { let x = -8; row.forEach(([t, w, kind, code]) => { this.keys.push({ t, w, kind, code, row: r, x: x + w / 2, z: r - 2, down: 0, press: 0, hold: 0, colour: new THREE.Color() }); x += w; }); });
    const keys = this.keys, n = keys.length, std = (o) => new THREE.MeshPhysicalMaterial(o);

    const at = document.createElement('canvas'); at.width = COLS * 128; at.height = CELLS * 128; const g = at.getContext('2d'); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    keys.forEach((k, i) => { const big = k.t.length === 1; g.font = `${big ? 700 : 700} ${big ? 62 : 28}px "Kode Mono", monospace`; g.fillText(k.t, (i % COLS) * 128 + 64, Math.floor(i / COLS) * 128 + 66); });
    this.legend = new THREE.CanvasTexture(at); this.legend.anisotropy = 8; this.legend.flipY = false;
    this.uLegend = { value: new THREE.Color() }; this.uLegendA = { value: new THREE.Color() }; this.uLegendB = { value: new THREE.Color() }; this.uLegendAB = { value: new THREE.Color() }; this.uHot = { value: new THREE.Color(1.7, 1.15, 0.7) };

    yield;
    this.capMat = std({ color: 0xffffff, roughness: 0.52, metalness: 0, envMapIntensity: 0.85, sheen: 0.15, sheenRoughness: 0.6 });
    this.capMat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { tLegend: { value: this.legend }, tGrain: { value: A.noise }, uLegend: this.uLegend, uLegendA: this.uLegendA, uLegendB: this.uLegendB, uLegendAB: this.uLegendAB, uHot: this.uHot });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aKey;attribute float aGlow,aW;varying vec3 vLp;varying vec2 vKey;varying float vUp,vGlow,vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLp=position;vKey=aKey;vUp=normal.y;vGlow=aGlow;vW=aW;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tLegend,tGrain;uniform vec3 uLegend,uLegendA,uLegendB,uLegendAB,uHot;varying vec3 vLp;varying vec2 vKey;varying float vUp,vGlow,vW;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec2 lu=vLp.xz/.64+.5;if(vUp>.7&&lu.x>0.&&lu.x<1.&&lu.y>0.&&lu.y<1.){vec2 cell=vec2(mod(vKey.x,${COLS}.),floor(vKey.x/${COLS}.));float a=texture2D(tLegend,(cell+lu)/vec2(${COLS}.,${CELLS}.),-.6).a;a=smoothstep(.08,.55,a);vec3 lg=mix(vKey.y>.5?uLegendA:uLegend,vKey.y>.5?uLegendAB:uLegendB,vW);diffuseColor.rgb=mix(diffuseColor.rgb,lg,a);}
          diffuseColor.rgb*=mix(.30,1.,smoothstep(-.05,.34,vLp.y))*(.94+.12*texture2D(tGrain,vLp.xz*.7+vKey.x*.13).y);`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=uHot*vGlow*(.35+.65*smoothstep(.1,.5,vLp.y));')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor*=.80+.42*texture2D(tGrain,vLp.xz*.55+vKey.x*.31).x;')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+(texture2D(tGrain,vLp.xz*4.3+vLp.y*2.).xyz-.5)*.075);');
    };
    this.caps = new THREE.Group(); const sets = new Map(); keys.forEach((k, i) => { const id = `${k.w}|${k.row}`; (sets.get(id) ?? sets.set(id, []).get(id)).push(i); });
    // All the moving parts of all the keys live in one buffer that goes to the graphics chip once a frame: place (16 numbers), colour (3), glow, and how far its finish has turned.
    const W = 21, all = (this.moving = new THREE.InstancedInterleavedBuffer(new Float32Array(n * W), W, 1)); all.setUsage(THREE.DynamicDrawUsage); let from = 0;
    for (const [id, list] of sets) {
      yield;
      const [w, row] = id.split('|').map(Number), geo = keycap(w, row).clone(); geo.setAttribute('aKey', new THREE.InstancedBufferAttribute(Float32Array.from(list.flatMap((i) => [i, keys[i].kind === 'a' ? 1 : 0])), 2)); const base = from * W, part = (size, at) => new THREE.InterleavedBufferAttribute(all, size, base + at); from += list.length; geo.setAttribute('aGlow', part(1, 19)); geo.setAttribute('aW', part(1, 20));
      const m = new THREE.InstancedMesh(geo, this.capMat, list.length); m.instanceMatrix = part(16, 0); m.instanceColor = part(3, 16); m.getMatrixAt = (j, out) => out.fromArray(all.array, base + j * W); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.userData.list = list; list.forEach((i, j) => { keys[i].at = base + j * W; keys[i].colour.toArray(all.array, base + j * W + 16); }); this.caps.add(m);
    }
    yield;
    const o = (this.o = new THREE.Object3D()), swMat = std({ vertexColors: true, roughness: 0.34, envMapIntensity: 0.9, clearcoat: 0.25 }); this.stemMat = std({ roughness: 0.38, envMapIntensity: 0.9 });
    const place = (m) => { keys.forEach((k, i) => { o.position.set(k.x, 0, k.z); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };
    this.switches = new THREE.Group(); this.switches.add(place(new THREE.InstancedMesh(switchGeometry(), swMat, n)), place(new THREE.InstancedMesh(stemGeometry(), this.stemMat, n)));

    yield;
    const ps = rr(16.08, 5.08, 0.16); keys.forEach((k) => { const h = new THREE.Path(), s = 0.375; h.moveTo(k.x - s, -k.z - s); h.lineTo(k.x - s, -k.z + s); h.lineTo(k.x + s, -k.z + s); h.lineTo(k.x + s, -k.z - s); ps.holes.push(h); });
    this.plateMat = std({ metalness: 1, roughness: 0.3, anisotropy: 0.55, envMapIntensity: 0.6, roughnessMap: null });
    this.plate = new THREE.Mesh(slab(ps, 0.06, 0.012, 1), this.plateMat);

    yield;
    const [bm, bo] = boardTexture(keys); this.board = new THREE.Group(); const pcb = new THREE.Mesh(new THREE.BoxGeometry(16.06, 0.085, 5.06), [0, 1, 2, 3, 4, 5].map((i) => (i === 2 ? std({ map: bm, roughnessMap: bo, metalnessMap: bo, roughness: 1, metalness: 1, clearcoat: 0.5, clearcoatRoughness: 0.28 }) : std({ color: '#0c1a15', roughness: 0.6 }))));
    yield;
    const chip = [paint(rbox(0.62, 0.07, 0.62, 0.012, 6.52, 0.075, -0.02), '#0b0c0d')]; for (let s = 0; s < 4; s++) for (let i = 0; i < 12; i++) { const q = new THREE.BoxGeometry(0.018, 0.02, 0.07).translate(-0.27 + i * 0.049, 0.05, 0.34).rotateY((s * Math.PI) / 2).translate(6.52, 0, -0.02); chip.push(paint(q, '#b9bcbf')); }
    for (let i = 0; i < 150; i++) { if (i % 30 === 29) yield; const r = (j) => { const s = Math.sin(i * 12.9 + j * 78.2) * 43758.5; return s - Math.floor(s); }, k = keys[Math.floor(r(1) * n)], c = r(2) > 0.5; chip.push(paint(rbox(c ? 0.09 : 0.05, 0.04, c ? 0.05 : 0.09, 0.006, k.x + (r(3) < 0.5 ? -0.47 : 0.47), 0.06, k.z + (r(4) - 0.5) * 0.7), r(5) > 0.6 ? '#8a6a45' : r(5) > 0.3 ? '#17181a' : '#c4c6c4')); }
    chip.push(paint(rbox(0.5, 0.17, 0.42, 0.06, 5.2, 0.13, -2.42), '#9ea2a6')); const parts = new THREE.Mesh(mergeGeometries(chip), std({ vertexColors: true, roughness: 0.36, metalness: 0.25 })); this.board.add(pcb, parts);

    yield;
    this.foam = new THREE.Mesh(slab(rr(16, 5, 0.18), 0.16, 0.02, 2), std({ color: '#141516', roughness: 1, envMapIntensity: 0.35 }));
    const cs = rr(17.0, 6.0, 0.5); cs.holes.push(rr(16.22, 5.22, 0.2, THREE.Path)); this.bodyMat = std({ metalness: 0.92, roughness: 0.36, envMapIntensity: 1.1, clearcoat: 0.15, clearcoatRoughness: 0.5 });
    yield;
    this.body = new THREE.Group(); const wall = new THREE.Mesh(slab(cs, 1.02, 0.06, 5), this.bodyMat), floor = new THREE.Mesh(slab(rr(17.0, 6.0, 0.5), 0.12, 0.06, 5).translate(0, -0.62, 0), this.bodyMat); this.body.add(wall, floor);
    for (const p of [this.plate, pcb, parts, this.foam, wall, floor]) p.castShadow = p.receiveShadow = true;
    this.group.add(this.caps, this.switches, this.plate, this.board, this.foam, this.body);
    // rest height, then how far each layer travels when it comes apart
    this.layers = [[this.caps, 0.56, 3.5], [this.switches, 0.06, 2.05], [this.plate, 0.31, 0.95], [this.board, -0.02, -0.12], [this.foam, -0.16, -1.15], [this.body, 0, -2.25]];
    this.tmp = new THREE.Color(); this.byCode = new Map(keys.map((k, i) => [k.code, i]));
  }
  /** Drive the change of finish from outside: from and to finishes, and change(key) giving 0..1 for each key (set key.glow for its edge); changed: 0..1 for the rest of the board. Pass null to hand back. */
  drive(from, to, change, changed) { if (!change) { this.change = null; return; } this.from = from; this.finish = to; this.shift = 0; this.change = change; this.changed = changed; }
  press(i, hold = 0.12) { if (i >= 0 && this.keys[i]) this.keys[i].hold = Math.max(this.keys[i].hold, hold); }
  setFinish(i) { if (i === this.finish) return; this.from = this.finish; this.finish = i; this.shift = 1e-4; }

  /** e: 0 whole, 1 fully apart. */
  update(ctx, e) {
    const t = ctx.time, to = this.colours[this.finish], fr = this.colours[this.from ?? this.finish]; if (this.shift > 0) { this.shift += ctx.dt / 1.5; if (this.shift >= 1) { this.shift = 0; this.from = this.finish; } } const sh = this.shift || 1;
    this.layers.forEach(([m, y, d], i) => { const k = smooth(i * 0.06, 0.7 + i * 0.06, e); m.position.y = y + d * k + Math.sin(t * 0.8 + i) * 0.03 * k; m.rotation.y = 0; });
    const D = this.moving.array; for (const k of this.keys) {
      k.hold = Math.max(0, k.hold - ctx.dt); k.press = damp(k.press, k.hold > 0 ? 1 : 0, k.hold > 0 ? 34 : 18, ctx.dt);
      const w = this.change ? this.change(k) : smooth(0, 0.28, sh * 1.35 - (k.x + 8) / 16 + 0.02 * k.row), flip = Math.sin(w * Math.PI) * (this.change ? 0.6 : 1), part = smooth(0.1, 0.9, e); D[k.at + 19] = this.change ? k.glow ?? 0 : 0; D[k.at + 20] = this.change ? w : 0; this.tmp.copy(fr[k.kind]).lerp(to[k.kind], w).toArray(D, k.at + 16);
      const o = this.o; o.position.set(k.x, -0.17 * k.press + flip * 0.5 + part * (0.12 * Math.sin(k.x * 1.3 + t * 0.7) + 0.10 * Math.cos(k.z * 1.7 + t * 0.6)), k.z); o.rotation.set(flip * 0.25 + part * 0.035 * Math.sin(k.x + t * 0.6), 0, part * 0.035 * Math.cos(k.z * 2 + t * 0.5)); o.scale.setScalar(1); o.updateMatrix(); o.matrix.toArray(D, k.at);
    }
    this.moving.needsUpdate = true;
    const all = this.change ? this.changed ?? 0 : smooth(0.2, 0.8, sh), mix = (c, k) => c.copy(fr[k]).lerp(to[k], all); if (this.change) { this.uLegend.value.copy(fr.legend); this.uLegendA.value.copy(fr.legendDark); this.uLegendB.value.copy(to.legend); this.uLegendAB.value.copy(to.legendDark); } else { mix(this.uLegend.value, 'legend'); mix(this.uLegendA.value, 'legendDark'); this.uLegendB.value.copy(this.uLegend.value); this.uLegendAB.value.copy(this.uLegendA.value); } mix(this.bodyMat.color, 'body'); mix(this.plateMat.color, 'plate'); mix(this.stemMat.color, 'stem');
  }
}
