"""The studio's machine: a steel ring machine standing in the flooded engine room of a submarine. The hull runs away from the camera,
   ribbed every 1.6 m, portholes in its sides and back bulkhead. Lighting is path traced and baked to textures:
   R = sea light through the portholes, G = light from the bead S inside the machine, B = the machine's lamps and the hull's lamps.
   The site recolours each one live. Run:  python chamber.py <out dir> [size] [preview]"""
import sys, os, random; sys.path.insert(0, os.path.dirname(__file__))
from kit import *
import numpy as np, bmesh
from mathutils import noise as mn
OUT = sys.argv[1]; SIZE = int(sys.argv[2]) if len(sys.argv) > 2 else 4096; R = random.Random(11); TAU = math.tau
s = reset(1600, 900, samples=160); s.cycles.diffuse_bounces = 4; s.world.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1)
W0 = -1.72                                              # water level
HR, HZ, Y0, Y1 = 6.6, 2.0, -16, 8.6                     # hull radius, axis height, back of the camera to the bulkhead
tags = {}
def tag(o, metal, rgb): tags[o.name] = (metal, *rgb); return o
def cur(): return bpy.context.object
STEEL, DARK, PAINT, BRASS, CABLE = (1, (.46, .47, .48)), (1, (.10, .105, .11)), (0, (.15, .18, .175)), (1, (.78, .56, .32)), (.35, (.030, .031, .034))
def lathe(name, prof, seg=128, t=STEEL, bevel=.012):
    v, f = [], []; n = len(prof)
    for i in range(seg):
        a = i / seg * TAU; v += [(math.cos(a) * r, math.sin(a) * r, z) for r, z in prof]
    for i in range(seg):
        for j in range(n if prof[0] != prof[-1] else n - 1): k = (j + 1) % n; f.append((i * n + j, ((i + 1) % seg) * n + j, ((i + 1) % seg) * n + k, i * n + k))
    o = fix(mesh(name, v, f, smooth=False)); b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 2; b.limit_method = 'ANGLE'; b.angle_limit = .5; return tag(o, *t)
def cyl(p, q, r, t=STEEL, seg=20, name='c'):
    p, q = Vector(p), Vector(q); bpy.ops.mesh.primitive_cylinder_add(vertices=seg, radius=r, depth=(q - p).length, location=(p + q) / 2); o = cur(); o.rotation_euler = (q - p).to_track_quat('Z', 'Y').to_euler(); b = o.modifiers.new('b', 'BEVEL'); b.width = min(r * .25, .01); b.segments = 2; b.limit_method = 'ANGLE'; return tag(o, *t)
def box(loc, size, rot=(0, 0, 0), t=STEEL, bevel=.012):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot); o = cur(); o.scale = size; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 2; return tag(o, *t)
def cable(pts, r, t=CABLE):
    c = bpy.data.curves.new('cab', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 1; c.resolution_u = 3; sp = c.splines.new('NURBS'); sp.points.add(len(pts) - 1); sp.use_endpoint_u = True; sp.order_u = 4
    for q, p in zip(sp.points, pts): q.co = (*p, 1)
    o = link(bpy.data.objects.new('cab', c)); bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.convert(target='MESH'); return tag(cur(), *t)
def on_hull(a, y, r=HR): return Vector((math.cos(a) * r, y, HZ + math.sin(a) * r))    # a point on the hull wall; a = angle round the axis

# --- the machine -------------------------------------------------------------
def band(r0, r1, z0, z1, **k): return lathe('ring', [(r0, z0), (r1, z0), (r1, z1), (r0, z1), (r0, z0)], **k)
band(1.50, 2.06, 2.10, 2.34); band(1.62, 1.98, 2.40, 2.52, t=DARK); band(1.44, 2.12, 2.56, 2.70); band(1.30, 1.90, 2.76, 3.10, t=DARK); band(1.10, 2.00, 3.16, 3.30); band(.9, 1.7, 3.34, 4.6, t=DARK)
for i in range(48): a = i / 48 * TAU; cyl((math.cos(a) * 2.02, math.sin(a) * 2.02, 2.08), (math.cos(a) * 2.02, math.sin(a) * 2.02, 2.055), .022, DARK, 6)
for i in range(24):
    a = i / 24 * TAU + .13; box((math.cos(a) * 1.94, math.sin(a) * 1.94, 2.93), (.10, .16, .30), (0, 0, a), DARK if i % 3 else STEEL)
    if i % 2: box((math.cos(a) * 2.09, math.sin(a) * 2.09, 2.22), (.06, .20, .13), (0, 0, a), DARK)
for deg in (-42, -8, 30, 68, 112, 150, 188, 222):       # the front is left open, so you see the letter
    a = math.radians(deg); ca, sa = math.cos(a), math.sin(a)
    for k in (-1, 1): b = a + k * .035; cyl((math.cos(b) * 1.80, math.sin(b) * 1.80, -1.45), (math.cos(b) * 1.80, math.sin(b) * 1.80, 2.12), .026)
    for z in (-1.1, -.2, .7, 1.6): box((ca * 1.80, sa * 1.80, z), (.10, .19, .05), (0, 0, a), DARK, .006)
    box((ca * 1.84, sa * 1.84, 2.02), (.22, .24, .16), (0, 0, a), DARK); box((ca * 1.84, sa * 1.84, -1.40), (.26, .30, .14), (0, 0, a), DARK)
band(0, 2.16, -1.62, -1.50, seg=160); lathe('base', [(0, -1.50), (2.00, -1.50), (2.00, -1.40), (1.55, -1.40), (1.50, -1.32), (1.16, -1.32), (1.10, -1.24), (0, -1.24)], 160, DARK); band(.84, 1.06, -1.24, -1.19); lathe('plinth', [(0, -2.6), (2.3, -2.6), (2.24, -1.62), (0, -1.62)], 96, DARK, .03)
for i in range(36): a = i / 36 * TAU; box((math.cos(a) * 1.28, math.sin(a) * 1.28, -1.315), (.18, .012, .012), (0, 0, a), STEEL, .002)
for i in range(16): a = math.radians(R.uniform(-30, 210)); r = R.uniform(1.25, 1.45); L = R.uniform(.5, 1.6); cable([(math.cos(a) * r, math.sin(a) * r, 2.9), (math.cos(a) * r * .98, math.sin(a) * r, 2.2), (math.cos(a + .1) * r * .95, math.sin(a + .1) * r, 2.2 - L * .5), (math.cos(a + .16) * r * .97, math.sin(a + .16) * r, 2.2 - L)], R.choice((.008, .012, .018)))
# cables slung from the crown up to the hull and down into the water
for i in range(56):
    a = math.radians(R.uniform(-48, 228)); r0 = R.uniform(1.5, 2.05); p = Vector((math.cos(a) * r0, math.sin(a) * r0, R.uniform(2.2, 3.2))); up = R.random() < .66
    if up: ang = math.radians(R.uniform(20, 160)); q = on_hull(ang, R.uniform(-3, 5), HR - .15)
    else: b = a + R.uniform(-.3, .3); far = R.uniform(3.2, 5.5); q = Vector((math.cos(b) * far, math.sin(b) * far, W0 - .3))
    sag = R.uniform(.4, 1.6); cable([p + (q - p) * k + Vector((0, 0, -sag * 4 * k * (1 - k))) for k in (0, .08, .2, .35, .5, .65, .8, .92, 1)], R.choice((.010, .014, .014, .022, .034)))

# --- the submarine round it -----------------------------------------------------------------------------------------
seg, rows = 128, 120; v, f = [], []                                                    # the hull skin, inside face, softly dented
for j in range(rows + 1):
    y = Y0 + (Y1 - Y0) * j / rows
    for i in range(seg): a = i / seg * TAU; d = mn.fractal(Vector((a * 2, y * .4, 3)), 1, 2, 3) * .03; v.append(tuple(on_hull(a, y, HR + .12 + d)))
for j in range(rows):
    for i in range(seg): a = j * seg + i; b = j * seg + (i + 1) % seg; f.append((a, b, b + seg, a + seg))
tag(fix(mesh('hull', v, f)), *PAINT)
ports = []
for y in np.arange(Y0 + .8, Y1 - .4, 1.6):                                             # ribs, and a porthole between each pair, both sides
    o = lathe('rib', [(HR - .34, -.07), (HR + .12, -.07), (HR + .12, .07), (HR - .34, .07), (HR - .34, -.07)], 160, DARK, .015); o.rotation_euler = (math.pi / 2, 0, 0); o.location = (0, y, HZ)
    for k in range(24): a = k / 24 * TAU; cyl(on_hull(a, y - .09, HR - .2), on_hull(a, y + .09, HR - .2), .028, STEEL, 8)
    if y + .8 < Y1 - .6 and y > -6:
        for a in (math.radians(12), math.radians(168)): ports.append(on_hull(a, y + .8, HR - .02))
for c in ports:                                                                          # brass porthole rings, facing the axis
    n = (Vector((0, c.y, HZ)) - c).normalized(); o = lathe('port', [(.34, 0), (.5, 0), (.5, .1), (.34, .14), (.34, 0)], 64, BRASS, .01); o.rotation_euler = n.to_track_quat('Z', 'Y').to_euler(); o.location = c
for x in (-3.3, 3.3): ports.append(Vector((x, Y1 - .05, 2.4)))                           # and two in the back bulkhead
bulk = lathe('bulkhead', [(0, 0), (HR + .2, 0), (HR + .2, .3), (0, .3)], 128, PAINT, .02); bulk.rotation_euler = (-math.pi / 2, 0, 0); bulk.location = (0, Y1, HZ)
for x in (-3.3, 3.3): o = lathe('port', [(.5, 0), (.72, 0), (.72, .12), (.5, .16), (.5, 0)], 64, BRASS, .01); o.rotation_euler = (math.pi / 2, 0, 0); o.location = (x, Y1 - .02, 2.4)
for a in (math.radians(d) for d in (-8, 6, 174, 188, 120, 60)):                          # pipes running the length of the hull
    r = R.choice((.07, .1, .13)); cyl(on_hull(a, Y0, HR - .5), on_hull(a, Y1, HR - .5), r, PAINT if r > .1 else STEEL, 20)
    for y in np.arange(Y0 + 1, Y1, 3.2): cyl(on_hull(a, y - .05, HR - .5), on_hull(a, y + .05, HR - .5), r * 1.5, DARK, 20)
for y in np.arange(Y0 + 1.6, Y1 - 1, 3.2): box(on_hull(math.pi / 2, y, HR - .25), (.5, .4, .14), t=DARK)                        # lamp housings along the top
for x in (-4.6, 4.6):                                                                    # tanks and a catwalk either side
    for y in (-3.5, 3.5): cyl((x, y, W0 - .4), (x, y, W0 + 2.2), .7, PAINT, 48); lathe('cap', [(0, 0), (.7, 0), (.62, .25), (0, .32)], 48, PAINT).location = (x, y, W0 + 2.2)
    box((x * .84, 0, W0 + .45), (1.0, 18, .06), t=STEEL, bevel=.004)
    for y in np.arange(-8, 8, .7): box((x * .84, y, W0 + .2), (.06, .06, .5), t=DARK, bevel=.004)

# --- one mesh, one set of UVs ---------------------------------------------------
bpy.ops.object.select_all(action='DESELECT'); obs = [bpy.data.objects[n] for n in tags]
for o in obs: bpy.context.view_layer.objects.active = o; o.select_set(True)
bpy.ops.object.convert(target='MESH')
for o in obs:
    me = o.data; ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); t = tags[o.name]; ca.data.foreach_set('color', np.tile(np.array([t[1], t[2], t[3], t[0]], np.float32), len(me.vertices)))
bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.join(); o = cur(); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(v.co.z < W0 - .55 for v in f.verts)], context='FACES'); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not all(math.isfinite(c) for c in v.co)], context='VERTS'); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=2e-5); bmesh.ops.triangulate(bm, faces=bm.faces); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_area() < 1e-9], context='FACES'); bm.to_mesh(o.data); bm.free(); me = o.data
for p in me.polygons: p.use_smooth = True
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.1, island_margin=.0012, area_weight=0, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
me.shade_auto_smooth(angle=.6) if hasattr(me, 'shade_auto_smooth') else bpy.ops.object.shade_smooth_by_angle(angle=.6)
uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); bad = ~np.isfinite(uv); uv[bad] = 0; me.uv_layers.active.data.foreach_set('uv', uv); print('bad uv', bad.sum(), 'mesh', len(me.vertices), len(me.polygons), flush=True)
m, nt, b = mat('bake', Roughness=1); b.inputs['Specular IOR Level'].default_value = 0; ac = node(nt, 'ShaderNodeVertexColor', layer_name='Color'); nt.links.new(ac.outputs[0], b.inputs['Base Color']); gp = node(nt, 'ShaderNodeTexCoord'); gn = node(nt, 'ShaderNodeTexNoise', {'Vector': gp.outputs['Object'], 'Scale': 9, 'Detail': 12, 'Roughness': .68}); bp = node(nt, 'ShaderNodeBump', {'Height': gn.outputs[0], 'Strength': .5, 'Distance': .03}); nt.links.new(bp.outputs[0], b.inputs['Normal'])
me.materials.clear(); me.materials.append(m); tgt = node(nt, 'ShaderNodeTexImage'); nt.nodes.active = tgt; tgt.select = True
bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, W0)); wm, _, _ = mat('water', Base_Color=(.004, .006, .007), Roughness=.04); cur().data.materials.append(wm)
with open(f'{OUT}/chamber_ports.json', 'w') as fh: import json; json.dump([[c.x, c.z, -c.y] for c in ports], fh)  # in the site's axes, for the glowing glass

# --- three light rigs ------------------------------------------------------------
def rig_sky(): return [area(c + (Vector((0, c.y, HZ)) - c).normalized() * .15 if abs(c.y - Y1) > .2 else c + Vector((0, -.15, 0)), Vector((0, c.y, HZ)) if abs(c.y - Y1) > .2 else c + Vector((0, -3, 0)), .7, 26, color=(.7, .9, 1)) for c in ports]
def rig_screen():
    d = bpy.data.lights.new('s', 'POINT'); d.energy = 900; d.shadow_soft_size = .7; q = link(bpy.data.objects.new('s', d)); q.location = (0, 0, .42); return [q]
def rig_lamps():
    L = []
    for i in range(20):
        a = i / 20 * TAU; L.append(area((math.cos(a) * 1.46, math.sin(a) * 1.46, 2.08), (math.cos(a) * 1.2, math.sin(a) * 1.2, -1.3), .30, 5.5, size_y=.05)); L.append(area((math.cos(a) * 2.22, math.sin(a) * 2.22, -1.56), (math.cos(a) * 4, math.sin(a) * 4, -1.9), .5, 3.2, size_y=.04))
    for y in np.arange(Y0 + 1.6, Y1 - 1, 3.2): L.append(area(on_hull(math.pi / 2, y, HR - .45), Vector((0, y, -2)), .4, 60, color=(1, .78, .5)))
    return L
if len(sys.argv) > 3:                                   # preview from the site's camera instead of baking
    rig_sky(); rig_screen(); rig_lamps(); s.cycles.samples = 48; camera((0, -9.4, .55), (0, 0, .35), lens=50); s.view_settings.exposure = .4; still(OUT + '/chamber_preview.png'); sys.exit()
bake_maps(o, tgt, [('sky', rig_sky, 2.2), ('screen', rig_screen, 1.8), ('lamps', rig_lamps, 1.8)], f'{OUT}/chamber', SIZE)
me.color_attributes.active_color = me.color_attributes['Color']; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.abspath(f'{OUT}/chamber.glb'), use_selection=True, export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_materials='NONE'); print('chamber', os.path.getsize(f'{OUT}/chamber.glb') // 1024, 'KB geo', flush=True)
