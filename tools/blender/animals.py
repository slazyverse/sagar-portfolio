"""A green sea turtle and a bottlenose dolphin, sculpted as distance fields (smooth, organic joins), painted per vertex, meshed and exported.
Both swim along +x with y up. The site animates them in the vertex shader, so they can turn any way. python animals.py <outdir> [preview]"""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from kit import *
import numpy as np
from skimage.measure import marching_cubes
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree
OUT = sys.argv[1]; PREVIEW = len(sys.argv) > 2

class Field:
    def __init__(s, box, h):
        s.lo = np.array([b[0] for b in box], np.float32); s.h = h; ax = [np.arange(b[0], b[1], h, dtype=np.float32) for b in box]; s.X, s.Y, s.Z = np.meshgrid(*ax, indexing='ij', copy=False); s.A = np.abs(s.Z)
    def su(s, a, b, k): t = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - t) + a * t - k * t * (1 - t)
    def ell(s, c, r, P=None): x, y, z = P or (s.X, s.Y, s.Z); q = np.sqrt(((x - c[0]) / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2 + ((z - c[2]) / r[2]) ** 2); return (q - 1) * min(r) * np.clip(q, .6, 1)
    def blade(s, pts, chord, thick, sym=True):
        """a flat, tapering limb through pts [(x, y, z)...] with a chord (width along the swim direction) and thickness at each point"""
        Z = s.A if sym else s.Z; d = np.full(s.X.shape, 9, np.float32)
        for i in range(len(pts) - 1):
            a, b = np.array(pts[i], np.float32), np.array(pts[i + 1], np.float32); ab = b - a; n = np.cross(ab, [1, 0, 0]); n /= np.linalg.norm(n); c = np.cross(n, ab); c /= np.linalg.norm(c); P = [s.X - a[0], s.Y - a[1], Z - a[2]]
            t = np.clip((P[0] * ab[0] + P[1] * ab[1] + P[2] * ab[2]) / (ab @ ab), 0, 1); Q = [P[k] - t * ab[k] for k in range(3)]; u = Q[0] * c[0] + Q[1] * c[1] + Q[2] * c[2]; w = Q[0] * n[0] + Q[1] * n[1] + Q[2] * n[2]; l = Q[0] * ab[0] + Q[1] * ab[1] + Q[2] * ab[2]; l /= np.linalg.norm(ab)
            C = chord[i] + (chord[i + 1] - chord[i]) * t; T = thick[i] + (thick[i + 1] - thick[i]) * t; q = np.sqrt((u / C) ** 2 + (w / T) ** 2 + (l / C) ** 2); d = np.minimum(d, (q - 1) * T * np.clip(q, .5, 1.6))
        return d

def finish(name, F, d, paint, target, smooth=.8):
    d = gaussian_filter(d, smooth); v, f, _, _ = marching_cubes(d, 0, spacing=(F.h,) * 3); v += F.lo; g = np.stack(np.gradient(d, F.h), -1); at = lambda a, p: map_coordinates(a, ((p - F.lo) / F.h).T, order=1, mode='nearest')
    fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); gn = np.stack([at(g[..., i], v[f[:, 0]]) for i in range(3)], -1)
    if (fn * gn).sum(1).mean() < 0: f = f[:, ::-1]
    reset(); o = mesh(name, v.tolist(), f.tolist()); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, target / len(f)); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = me; me.validate()
    p = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', p); p = p.reshape(-1, 3); n = np.stack([at(g[..., i], p) for i in range(3)], -1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    ao = np.zeros(len(p))
    for k, s in enumerate((.02, .05, .1)): ao += np.clip(s - at(d, p + n * s), 0, s) / s * .8 ** k
    ao = np.clip(1 - ao * .30, .25, 1); c, gloss = paint(p, n); c = np.clip(c, 0, 1) * ao[:, None]; me.shade_smooth(); me.normals_split_custom_set_from_vertices(n.tolist())
    ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.concatenate([c, gloss[:, None]], 1).astype(np.float32).ravel())
    if PREVIEW:
        m, nt, b = mat('p', Roughness=.35); vc = node(nt, 'ShaderNodeVertexColor', layer_name='Color'); nt.links.new(vc.outputs[0], b.inputs['Base Color']); me.materials.clear(); me.materials.append(m); s = bpy.context.scene; s.render.resolution_x, s.render.resolution_y = 1100, 700; s.cycles.samples = 64; s.world.node_tree.nodes['Background'].inputs[0].default_value = (.10, .22, .30, 1)
        o.rotation_euler = (math.pi / 2, 0, 0); area((-2, -3, 5), (0, 0, 0), 3, 420, (.85, .97, 1)); camera((1.3, -2.6, 1.25), (0, 0, 0), lens=58); still(f'{OUT}/{name}.png'); return
    out = os.path.abspath(f'{OUT}/{name}.glb'); bpy.ops.export_scene.gltf(filepath=out, export_yup=False, export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_materials='NONE', export_texcoords=False); print(name, len(me.vertices), len(me.polygons), os.path.getsize(out) // 1024, 'KB', flush=True)

rng = np.random.default_rng(3); mix = lambda a, b, t: np.asarray(a) * (1 - t[:, None]) + np.asarray(b) * t[:, None]; ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def cells(p, seeds):                                     # distance to the nearest cell border, and which cell
    dd, ii = cKDTree(seeds).query(p, k=2); return dd[:, 1] - dd[:, 0], ii[:, 0]

# ------------------------------------------------------------------ turtle
if 'dolphin' not in sys.argv:
    F = Field([(-.80, .92), (-.36, .34), (-1.06, 1.06)], .0085); X, Y, Z, A = F.X, F.Y, F.Z, F.A
    narrow = 1 - .30 * np.clip((-X - .05) / .5, 0, 1) ** 1.4 - .10 * np.clip((X - .2) / .3, 0, 1) ** 2; shell = F.ell((0, .0, 0), (.52, .215, .415), (X, Y, Z / narrow)); belly = -.085 - .02 * np.cos(Z * 4) - Y
    k = .05; t = np.clip(.5 + .5 * (shell - belly) / k, 0, 1); body = belly * (1 - t) + shell * t + k * t * (1 - t); rimd = F.ell((0, -.052, 0), (.565, .040, .455), (X, Y, Z / narrow)); body = F.su(body, rimd, .035)
    TAU = math.tau; S = np.array([(x, 0) for x in (.37, .19, 0, -.19, -.36)] + [(x, s * z) for x, z in ((.27, .21), (.09, .25), (-.10, .235), (-.27, .17)) for s in (-1, 1)] + [(math.cos(a) * .53, math.sin(a) * .425) for a in np.linspace(.18, TAU - .18, 24)])
    sh = np.stack([X.ravel(), (Z / narrow).ravel()], -1); near = (np.abs(shell) < .05) & (Y > -.06); e = np.full(X.shape, .1, np.float32); e[near] = cells(sh[near.ravel()], S)[0]; body += .0065 * np.exp(-(e / .013) ** 2)          # grooves between scutes
    head = F.su(F.ell((.655, .055, 0), (.125, .088, .082)), F.ell((.755, .035, 0), (.058, .052, .050)), .04); neck = F.blade([(.40, -.01, 0), (.60, .035, 0)], (.085, .075), (.085, .075), sym=False); head = F.su(head, neck, .05)
    eye = F.ell((.706, .075, .066), (.020, .022, .015), (X, Y, A)); lid = F.ell((.704, .080, .060), (.030, .030, .020), (X, Y, A)); head = F.su(head, lid, .012)
    front = F.blade([(.30, -.045, .24), (.40, -.05, .46), (.30, -.06, .70), (.03, -.07, .98)], (.105, .125, .105, .022), (.052, .036, .024, .010)); back = F.blade([(-.36, -.06, .18), (-.52, -.07, .34), (-.70, -.075, .42)], (.075, .105, .05), (.042, .026, .012)); tail = F.blade([(-.46, -.05, 0), (-.63, -.07, 0)], (.035, .010), (.03, .008), sym=False)
    d = F.su(F.su(F.su(F.su(body, head, .03), front, .035), back, .03), tail, .02); d = np.minimum(d, eye); wr = gaussian_filter(rng.normal(size=X.shape).astype(np.float32), 2.2); wr /= wr.std(); d += .0011 * wr
    skin_seeds = None
    def paint(p, n):
        x, y, z = p.T; a = np.abs(z); nw = 1 - .30 * np.clip((-x - .05) / .5, 0, 1) ** 1.4 - .10 * np.clip((x - .2) / .3, 0, 1) ** 2; sh = np.stack([x, z / nw], -1); on = (np.sqrt((x / .575) ** 2 + (z / nw / .465) ** 2) < 1.01) & (y > -.085)
        b, i = cells(sh, S); c0 = S[i]; ang = np.arctan2(sh[:, 1] - c0[:, 1], sh[:, 0] - c0[:, 0]); ray = .5 + .5 * np.sin(ang * 17 + i * 2.1 + np.sin(ang * 5 + i) * 1.8); rad = np.linalg.norm(sh - c0, axis=1); tone = .55 + .45 * np.sin(i * 12.9)
        col = mix((.060, .040, .020), (.36, .22, .085), np.clip(ray ** 2.2 * .75 + rad * 1.6 * ray, 0, 1) * (.65 + .35 * tone)); col = mix(col, (.50, .40, .22), np.exp(-(b / .0075) ** 2) * .8); col = mix(col, (.07, .085, .045), ss(.0, .5, np.sin(x * 23 + z * 17) * np.sin(z * 31 - x * 11)) * .35)
        limb, hd = p[(a > .40)], p[(x > .52) & (a < .2)]; pick = lambda q, k: q[rng.choice(len(q), k, replace=False)]; seeds = np.concatenate([pick(limb, 300), pick(hd, 64), pick(p, 220)]); bb, j = cells(p + rng.normal(size=p.shape) * .0008, seeds); pl = mix((.085, .080, .048), (.16, .14, .075), .5 + .5 * np.sin(j * 7.7)); skin = mix(pl, (.62, .56, .38), np.exp(-(bb / .0048) ** 2) * .72)
        skin = mix(skin, (.66, .60, .44), ss(-.05, -.75, n[:, 1]) * .85); col = np.where(on[:, None], col, skin); col = mix(col, (.70, .62, .42), ss(-.02, -.55, n[:, 1]) * (np.abs(x) < .5) * (a < .36)); ey = (np.linalg.norm(p - np.stack([np.full_like(x, .706), np.full_like(x, .075), np.sign(z) * .072], -1), axis=1) < .0225); col[ey] = (.006, .006, .007)
        return col, np.where(ey, 1., np.where(on, .55, .32))
    finish('turtle', F, d, paint, 60000)

# ------------------------------------------------------------------ dolphin
if 'turtle' not in sys.argv:
    F = Field([(-.60, .60), (-.24, .26), (-.27, .27)], .0048); X, Y, Z, A = F.X, F.Y, F.Z, F.A
    kx = np.array([-.60, -.50, -.44, -.36, -.24, -.10, .04, .16, .26, .33, .375, .405, .43, .47, .505, .53, .60]); ry = np.interp(X, kx, [.008, .020, .027, .038, .062, .088, .100, .100, .090, .075, .058, .040, .026, .021, .016, .006, .002]); rz = np.interp(X, kx, [.004, .009, .014, .026, .050, .078, .093, .094, .084, .068, .050, .034, .025, .021, .016, .006, .002]); yc = np.interp(X, kx, [.02, .018, .016, .012, .006, .002, 0, 0, -.002, -.006, -.012, -.020, -.026, -.028, -.029, -.029, -.029])
    ry, rz, yc = (gaussian_filter(a, (3, 0, 0)) for a in (ry, rz, yc)); q = np.sqrt(((Y - yc) / ry) ** 2 + (Z / rz) ** 2); body = (q - 1) * np.minimum(ry, rz) * np.clip(q, .6, 1); body = np.maximum(body, np.abs(X) - .535); melon = F.ell((.355, .018, 0), (.072, .048, .050)); body = F.su(body, melon, .03)
    body += .0028 * np.exp(-((Y - (-.0265 + .05 * np.clip(.42 - X, 0, 1) ** 1.2)) / .0032) ** 2) * ((X > .33) & (X < .53)) * (A > .004)                                                                     # mouth line
    dorsal = F.blade([(.03, .085, 0), (-.035, .150, 0), (-.105, .205, 0)], (.078, .050, .010), (.015, .009, .004), sym=False); pec = F.blade([(.19, -.055, .060), (.125, -.105, .135), (.045, -.135, .195)], (.046, .042, .010), (.015, .010, .004)); fluke = F.blade([(-.475, .018, .0), (-.515, .020, .07), (-.565, .022, .155)], (.048, .042, .008), (.013, .008, .003))
    d = F.su(F.su(F.su(body, dorsal, .022), pec, .020), fluke, .016); eye = F.ell((.335, -.008, .062), (.0085, .0085, .006), (X, Y, A)); d = np.minimum(d, eye)
    def paint(p, n):
        x, y, z = p.T; w = .010 * np.sin(x * 14) + .006 * np.sin(x * 31 + 1); cape = y - (.030 + w + .05 * np.clip(x - .1, 0, 1) - .05 * np.clip(-.12 - x, 0, 1)); side = y - (-.048 + w * .7 + .02 * np.clip(-x, 0, 1)); col = mix((.60, .62, .63), (.235, .275, .31), ss(-.016, .014, side)); col = mix(col, (.060, .075, .092), ss(-.022, .016, cape))
        fin = (y > .105) | ((x < -.44)) | ((np.abs(z) > .085) & (y < -.04)); col = np.where(fin[:, None], mix((.052, .064, .080), (.12, .145, .165), ss(-.3, -.9, n[:, 1])), col); m = cells(p, p[rng.choice(len(p), 900, replace=False)])[1]; col *= (.94 + .12 * ((m * 7.3) % 1))[:, None]; ey = np.linalg.norm(p - np.stack([np.full_like(x, .335), np.full_like(x, -.008), np.sign(z) * .066], -1), axis=1) < .010; col[ey] = (.004, .004, .005); patch = np.exp(-(((x - .345) / .035) ** 2 + ((y + .006) / .016) ** 2)) * (np.abs(z) > .02); return mix(col, (.05, .06, .075), patch * .6 * ~ey), np.where(ey, 1., .72)
    finish('dolphin', F, d, paint, 44000, smooth=.9)
