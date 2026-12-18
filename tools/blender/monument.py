"""Near the end of the page: SLAZYVERSE STUDIO as a sunken monument. Colossal weathered stone letters, half buried in rippled sand, boulders round them.
   The letter shapes come from the site's own font (drawn to PNGs by the browser, traced here). Lighting is path traced and baked:
   R = sun through the water, G = sky light from all round above, B = light from behind (rims). Run:
   python monument.py <out dir> <glyph dir> [size] [preview]"""
import sys, os, json, random; sys.path.insert(0, os.path.dirname(__file__))
from kit import *
import numpy as np, bmesh
from skimage import io, measure
from mathutils import noise as mn
OUT, GL = sys.argv[1], sys.argv[2]; SIZE = int(sys.argv[3]) if len(sys.argv) > 3 else 4096; R = random.Random(21); TAU = math.tau
s = reset(1600, 900, samples=128); s.cycles.diffuse_bounces = 4; bg = s.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (.55, .75, .85, 1); bg.inputs[1].default_value = 0
meta = json.load(open(f'{GL}/meta.json')); tags = {}
def tag(o, metal, rgb): tags[o.name] = (metal, *rgb); return o
def cur(): return bpy.context.object
SAND, ROCK = (0, (.47, .42, .33)), (0, (.17, .165, .155))

def glyph(ch, cap, seed):
    """One letter: traced outline, extruded to a thick slab, then weathered: soft erosion, chipped edges, pitted faces."""
    k = cap / meta['S']['asc']; im = np.pad(io.imread(f'{GL}/{ch}.png')[..., 0] / 255.0, 2); c = bpy.data.curves.new(ch, 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = cap * .2; c.bevel_depth = cap * .025; c.bevel_resolution = 2
    for q in measure.find_contours(im, 0.5):
        q = measure.approximate_polygon(q, 0.7)
        if len(q) < 4: continue
        sp = c.splines.new('POLY'); sp.points.add(len(q) - 2); sp.use_cyclic_u = True
        for p, (r, cc) in zip(sp.points, q[:-1]): p.co = ((cc - 2 - 200) * k, (470 - (r - 2)) * k, 0, 1)
    o = link(bpy.data.objects.new(ch, c)); bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.convert(target='MESH'); o = cur()
    m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = cap * .011; bpy.ops.object.modifier_apply(modifier='r')
    bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update(); off = Vector((seed * 7.1, seed * 3.3, seed * 1.9))
    for v in bm.verts:
        p = v.co / cap + off; d = mn.fractal(p * 2.4, 1, 2, 4) * .007 + mn.fractal(p * 11, 1, 2, 3) * .003
        if mn.noise(p * 3.1) > .56: d -= .014 + .012 * mn.noise(p * 9)                       # a chipped edge
        if mn.noise(p * 26) > .58: d -= .005                                                 # pits
        v.co += v.normal * d * cap
    bm.to_mesh(o.data); bm.free(); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = .2; bpy.ops.object.modifier_apply(modifier='d')
    o.rotation_euler = (math.pi / 2, 0, 0); bpy.ops.object.transform_apply(rotation=True); return o, meta[ch]['adv'] * k

letters, foot = [], []
for row, (word, cap, y, gap) in enumerate((('STUDIO', 1.25, 0, 1.08), ('SLAZYVERSE', 1.5, 4.2, 1.06))):
    adv = meta['S']['adv'] * cap / meta['S']['asc'] * gap; x0 = -adv * (len(word) - 1) / 2
    for i, ch in enumerate(word):
        o, a = glyph(ch, cap, row * 20 + i); g = .5 + .5 * R.random(); tag(o, .5, (.30 + .08 * g, .29 + .07 * g, .26 + .05 * g))  # alpha .5 = a letter (the site grows glowing veins in it)
        sink = -.24 - R.uniform(0, .02) * cap; o.location = (x0 + i * adv + R.uniform(-.05, .05), y + R.uniform(-.12, .12), -sink); o.rotation_euler = (R.uniform(-.07, .07), R.uniform(-.06, .06), R.uniform(-.12, .12))
        letters.append(o); foot.append((o.location.x, o.location.y, a * .55, cap * .2))
# each row stands on a long plinth of the same stone, broken in places and drifted over with sand
for row, (n, cap, y) in enumerate(((6, 1.25, 0), (10, 1.5, 4.2))):
    w = meta['S']['adv'] * cap / meta['S']['asc'] * 1.07 * n + .5; parts = [(-w / 2, -w * .12), (-w * .1, w * .2), (w * .24, w / 2)]
    for k, (a, b) in enumerate(parts):
        bpy.ops.mesh.primitive_cube_add(size=1, location=((a + b) / 2, y, .07)); o = cur(); o.scale = (b - a - .06, cap * .55, .34); o.rotation_euler = (R.uniform(-.03, .03), R.uniform(-.02, .02), R.uniform(-.02, .02)); bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        mm = o.modifiers.new('b', 'BEVEL'); mm.width = .04; mm.segments = 2; bpy.ops.object.modifier_apply(modifier='b'); mm = o.modifiers.new('r', 'REMESH'); mm.mode = 'VOXEL'; mm.voxel_size = .035; bpy.ops.object.modifier_apply(modifier='r'); mm = o.modifiers.new('d', 'DECIMATE'); mm.ratio = .3; bpy.ops.object.modifier_apply(modifier='d')
        bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update()
        for vv in bm.verts: q = vv.co * .9 + Vector((row * 5 + k, 0, 0)); vv.co += vv.normal * (mn.fractal(q, 1, 2, 4) * .03 - (.06 if mn.noise(q * 1.7) > .45 else 0))
        bm.to_mesh(o.data); bm.free(); tag(o, .35, (.30, .29, .26))
# one letter of the front row has toppled backwards against the sand
o = letters[4]; o.rotation_euler = (math.radians(-24), .05, .1); o.location.z -= .1

# --- the sand: ripples, dunes, and sand heaped against every letter -------------------------------------------------------
X0, X1, Y0, Y1, st = -22, 22, -10, 16, .16; nx, ny = int((X1 - X0) / st), int((Y1 - Y0) / st); v, f = [], []
for j in range(ny + 1):
    for i in range(nx + 1):
        x, y = X0 + i * st, Y0 + j * st; h = mn.fractal(Vector((x * .07, y * .07, 1)), 1, 2, 4) * (.06 + .5 * min(1, max(abs(x) - 8, 0, y - 6, -1 - y) / 4)) + math.sin(x * 1.7 + y * .6 + mn.noise(Vector((x * .3, y * .3, 4))) * 3) * .035
        for fx, fy, fw, fd in foot: dx = max(abs(x - fx) - fw, 0); dy = max(abs(y - fy) - fd, 0); h += .13 * math.exp(-(dx * dx + dy * dy) / .6)
        v.append((x, y, h - .05))
for j in range(ny):
    for i in range(nx): a = j * (nx + 1) + i; f.append((a, a + 1, a + nx + 2, a + nx + 1))
tag(mesh('sand', v, f), *SAND)
def boulder(loc, size, seed):
    rr = random.Random(seed); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1); pl = [(Vector((rr.gauss(0, 1), rr.gauss(0, 1), rr.gauss(0, 1))).normalized(), rr.uniform(.55, .85)) for _ in range(9)]; off = Vector((seed * 3.1, seed * 1.7, seed * .3))
    for vv in bm.verts:
        for n, d in pl:
            kk = vv.co.dot(n)
            if kk > d: vv.co -= n * (kk - d) * .94
        vv.co += vv.co.normalized() * mn.fractal(vv.co + off, 1, 2, 4) * .12; vv.co = Vector((vv.co.x * size[0], vv.co.y * size[1], vv.co.z * size[2]))
    me = bpy.data.meshes.new('rock'); bm.to_mesh(me); bm.free(); me.shade_smooth(); o = link(bpy.data.objects.new('rock', me)); o.location = loc; o.rotation_euler = (rr.uniform(-.3, .3), rr.uniform(-.3, .3), rr.uniform(0, TAU)); return o
for i in range(70):
    x, y = R.uniform(-20, 20), R.uniform(-8, 14); sz = R.uniform(.12, .7) * (1.4 if abs(x) > 9 or y > 6 else .7)
    if -3.5 < y < 5.8 and abs(x) < 8.5 and sz > .2: continue                                    # keep the name clear
    tag(boulder((x, y, -.05), (sz * R.uniform(.9, 1.6), sz * R.uniform(.8, 1.3), sz * R.uniform(.45, .8)), i), *ROCK)
for i in range(26):                                                                             # broken-off pieces of the letters
    fx, fy, fw, _ = R.choice(foot); tag(boulder((fx + R.uniform(-1, 1) * (fw + .4), fy + R.uniform(-.9, .9), .02), (R.uniform(.06, .2),) * 2 + (R.uniform(.05, .12),), 100 + i), 0, (.31, .30, .27))

# --- the lost city round the name: fluted columns (some snapped off), one fallen in pieces, a ruined arch ---------------------
def weather(o, vox, amp, seed, ratio, extra=None):
    bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = o; o.select_set(True)
    m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = vox; bpy.ops.object.modifier_apply(modifier='r')
    bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update(); off = Vector((seed * 5.3, seed * 2.1, seed * .7))
    for vv in bm.verts:
        if extra: extra(vv)
        q = vv.co * 1.2 + off; d = mn.fractal(q, 1, 2, 4) * amp
        if mn.noise(q * 2.3) > .5: d -= amp * 2.2
        vv.co += vv.normal * d
    bm.to_mesh(o.data); bm.free(); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = ratio; bpy.ops.object.modifier_apply(modifier='d'); return o
def column(x, y, h, r, seed, snapped, lean=(0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=r, depth=h, location=(0, 0, h / 2)); o = cur(); top = h - (R.uniform(.3, .9) if snapped else 0)
    def flute(vv):
        a = math.atan2(vv.co.y, vv.co.x); rad = Vector((vv.co.x, vv.co.y, 0))
        if rad.length > r * .8 and .25 < vv.co.z < h - .25: vv.co -= rad.normalized() * r * .07 * max(math.cos(a * 18), 0) ** .6       # flutes
        if snapped and vv.co.z > top - .4: vv.co.z -= max(0, mn.noise(Vector((vv.co.x * 3, vv.co.y * 3, seed)))) * .9                   # a jagged break
    weather(o, .045, .02, seed, .28, flute)
    if not snapped: bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, h + .14)); c = cur(); c.scale = (r * 2.6, r * 2.6, .3); bpy.ops.object.transform_apply(scale=True); weather(c, .045, .02, seed + 50, .3); c.parent = o
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, .12)); b = cur(); b.scale = (r * 2.7, r * 2.7, .32); bpy.ops.object.transform_apply(scale=True); weather(b, .045, .02, seed + 80, .3); b.parent = o
    o.location = (x, y, -.12); o.rotation_euler = (lean[0], lean[1], R.uniform(0, TAU))
    for k in [o] + list(o.children): tag(k, .35, (.29, .28, .255))
    return o
for i, (x, y, h, snapped) in enumerate(((-12.5, 9.5, 5.2, False), (-9.4, 10.5, 3.1, True), (9.6, 10.2, 4.4, True), (12.8, 9.2, 5.6, False), (15.8, 12.5, 2.4, True), (-3.4, 15, 6.4, False), (1.6, 15.5, 4.2, True), (5.8, 14.8, 6.4, False), (-16, 13.5, 2.8, True))):
    column(x, y, h, R.uniform(.42, .55), 200 + i, snapped, (R.uniform(-.04, .04), R.uniform(-.04, .04)))
for k, (x, y) in enumerate(((8.6, 3.6), (10.3, 4.1), (11.9, 4.5))):                                                  # the fallen one, in drums
    o = column(0, 0, 1.45, .5, 300 + k, k == 2); o.rotation_euler = (math.pi / 2 + R.uniform(-.08, .08), 0, math.radians(76 + k * 4)); o.location = (x, y, .36)
N, Ra, sq = 24, 1.9, .42; v, f = [], []                                                                               # the arch: two piers and a curved lintel, half fallen
for i in range(N + 1):
    a = math.pi * i / N * .78; c = Vector((-Ra * math.cos(a), 0, Ra * math.sin(a)))
    for dx, dz in ((-sq, -sq), (sq, -sq), (sq, sq), (-sq, sq)): rr = c + c.normalized() * dz; v.append((rr.x, dx, rr.z))
for i in range(N):
    for j in range(4): a, b = i * 4 + j, i * 4 + (j + 1) % 4; f.append((a, b, b + 4, a + 4))
f += [(0, 1, 2, 3)[::-1], tuple(range(N * 4, N * 4 + 4))]
lintel = fix(mesh('arch', v, f, smooth=False)); lintel.location = (0, 0, 4.2); bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = lintel; lintel.select_set(True); bpy.ops.object.transform_apply(location=True)
weather(lintel, .05, .025, 400, .3)
for x in (-Ra, Ra):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, 0, 2.1 if x < 0 else 1.5)); p_ = cur(); p_.scale = (sq * 2.1, sq * 2.1, 4.2 if x < 0 else 3.0); bpy.ops.object.transform_apply(scale=True); weather(p_, .05, .025, 410 + x, .3); p_.parent = lintel
lintel.location = (-11.5, 13.5, -.15); lintel.rotation_euler = (0, 0, .35)
for k in [lintel] + list(lintel.children): tag(k, .35, (.29, .28, .255))

# --- one mesh, one set of UVs ------------------------------------------------------------------------------------------
bpy.ops.object.select_all(action='DESELECT'); obs = [bpy.data.objects[n] for n in tags]
for o in obs: bpy.context.view_layer.objects.active = o; o.select_set(True)
bpy.ops.object.convert(target='MESH')
for o in obs:
    me = o.data; ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); t = tags[o.name]; ca.data.foreach_set('color', np.tile(np.array([t[1], t[2], t[3], t[0]], np.float32), len(me.vertices)))
bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.join(); o = cur(); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[vv for vv in bm.verts if not all(math.isfinite(c) for c in vv.co)], context='VERTS'); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=2e-5); bmesh.ops.triangulate(bm, faces=bm.faces); bmesh.ops.delete(bm, geom=[ff for ff in bm.faces if ff.calc_area() < 1e-9], context='FACES'); bm.to_mesh(o.data); bm.free(); me = o.data
for p in me.polygons: p.use_smooth = True
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.1, island_margin=.0012, area_weight=0, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); bad = ~np.isfinite(uv); uv[bad] = 0; me.uv_layers.active.data.foreach_set('uv', uv); print('bad uv', bad.sum(), 'mesh', len(me.vertices), len(me.polygons), flush=True)
m, nt, b = mat('bake', Roughness=1); b.inputs['Specular IOR Level'].default_value = 0; ac = node(nt, 'ShaderNodeVertexColor', layer_name='Color'); nt.links.new(ac.outputs[0], b.inputs['Base Color'])
gp = node(nt, 'ShaderNodeTexCoord'); gn = node(nt, 'ShaderNodeTexNoise', {'Vector': gp.outputs['Object'], 'Scale': 18, 'Detail': 10, 'Roughness': .62}); bp = node(nt, 'ShaderNodeBump', {'Height': gn.outputs[0], 'Strength': .35, 'Distance': .02}); nt.links.new(bp.outputs[0], b.inputs['Normal'])
me.materials.clear(); me.materials.append(m); tgt = node(nt, 'ShaderNodeTexImage'); nt.nodes.active = tgt; tgt.select = True

# --- three light rigs ---------------------------------------------------------------------------------------------------
def rig_sun():
    bg.inputs[1].default_value = 0; d = bpy.data.lights.new('sun', 'SUN'); d.energy = 3.2; d.angle = math.radians(9); q = link(bpy.data.objects.new('sun', d)); q.rotation_euler = (math.radians(38), math.radians(-24), math.radians(-30)); return [q]
def rig_sky(): bg.inputs[1].default_value = 1.0; return []
def rig_back():
    bg.inputs[1].default_value = 0; return [area((0, 14, 9), (0, 1, 0), 14, 2600, size_y=5), area((-14, 6, 5), (0, 1, .5), 6, 500)]
if len(sys.argv) > 4:                                   # preview from the site's camera instead of baking
    rig_sun(); bg.inputs[1].default_value = .35; rig_back(); s.cycles.samples = 48; camera((0, -13.5, 6.8), (0, 2.6, .7), lens=32); still(OUT + '/monument_preview.png'); sys.exit()
bake_maps(o, tgt, [('sun', rig_sun, 3.0), ('sky', rig_sky, 1.2), ('back', rig_back, 1.6)], f'{OUT}/monument', SIZE)
me.color_attributes.active_color = me.color_attributes['Color']; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.abspath(f'{OUT}/monument.glb'), use_selection=True, export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_materials='NONE'); print('monument', os.path.getsize(f'{OUT}/monument.glb') // 1024, 'KB geo', flush=True)
