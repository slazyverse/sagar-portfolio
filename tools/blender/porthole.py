"""The studio section: inside a submarine, looking out through a brass porthole. Painted, riveted steel; pipes, a valve, a gauge, a caged lamp.
   Lighting is path traced and baked to three greyscale maps: R = the lamps inside, G = light coming in through the porthole (the site
   recolours it with the plankton outside), B = soft fill. Run:  python porthole.py <out dir> [size] [preview]"""
import sys, os, random; sys.path.insert(0, os.path.dirname(__file__))
from kit import *
import numpy as np, bmesh
from mathutils import noise as mn
OUT = sys.argv[1]; SIZE = int(sys.argv[2]) if len(sys.argv) > 2 else 4096; R = random.Random(5); TAU = math.tau
s = reset(1600, 900, samples=160); s.cycles.diffuse_bounces = 4; s.world.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1)
WY, PZ, RG = -1.25, .42, 1.55                       # wall face (Blender y = minus the site's z), porthole centre height, glass radius
tags = {}
def tag(o, metal, rgb): tags[o.name] = (metal, *rgb); return o
def cur(): return bpy.context.object
PAINT, PAINT2, BRASS, STEEL, DARK, OXIDE, RED, FACE, RUBBER, LAMP = (0, (.17, .215, .20)), (0, (.26, .27, .25)), (1, (.80, .58, .32)), (1, (.46, .47, .48)), (1, (.10, .105, .11)), (0, (.24, .085, .055)), (0, (.46, .05, .035)), (0, (.74, .73, .68)), (0, (.02, .02, .02)), (0, (.95, .86, .62))

def lathe(name, prof, seg=128, t=BRASS, bevel=.006):
    """Revolves (r, h) round the porthole's axis; h runs from the wall towards the room."""
    v, f = [], []; n = len(prof)
    for i in range(seg):
        a = i / seg * TAU; v += [(math.cos(a) * r, -h, math.sin(a) * r) for r, h in prof]
    for i in range(seg):
        for j in range(n - 1): f.append((i * n + j, ((i + 1) % seg) * n + j, ((i + 1) % seg) * n + j + 1, i * n + j + 1))
    o = fix(mesh(name, v, f, smooth=False)); b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 2; b.limit_method = 'ANGLE'; b.angle_limit = .5; return tag(o, *t)
def cyl(p, q, r, t=STEEL, seg=20):
    p, q = Vector(p), Vector(q); bpy.ops.mesh.primitive_cylinder_add(vertices=seg, radius=r, depth=(q - p).length, location=(p + q) / 2); o = cur(); o.rotation_euler = (q - p).to_track_quat('Z', 'Y').to_euler(); b = o.modifiers.new('b', 'BEVEL'); b.width = min(r * .2, .008); b.segments = 2; b.limit_method = 'ANGLE'; return tag(o, *t)
def box(loc, size, rot=(0, 0, 0), t=PAINT, bevel=.01):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot); o = cur(); o.scale = size; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 2; return tag(o, *t)
def pipe(pts, r, t=OXIDE):
    c = bpy.data.curves.new('p', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 4; c.resolution_u = 6; c.use_fill_caps = True; sp = c.splines.new('POLY'); sp.points.add(len(pts) - 1)
    for q, p in zip(sp.points, pts): q.co = (*p, 1)
    o = link(bpy.data.objects.new('p', c)); bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.convert(target='MESH'); return tag(cur(), *t)
def bend(a, b, c, r):                               # a pipe corner: two straights and a rounded elbow
    a, b, c = Vector(a), Vector(b), Vector(c); d1, d2 = (b - a).normalized(), (c - b).normalized(); k = r * 3; return [a] + [b - d1 * k * (1 - t) + d2 * k * t + (b - (b - d1 * k * (1 - t) + d2 * k * t)) * (2 * t * (1 - t)) for t in np.linspace(0, 1, 9)] + [c]
def cable(pts, r, t=(.35, (.030, .031, .034))):
    c = bpy.data.curves.new('cab', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 1; c.resolution_u = 3; sp = c.splines.new('NURBS'); sp.points.add(len(pts) - 1); sp.use_endpoint_u = True; sp.order_u = 4
    for q, p in zip(sp.points, pts): q.co = (*p, 1)
    o = link(bpy.data.objects.new('cab', c)); bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.convert(target='MESH'); return tag(cur(), *t)
def many(name, verts, faces, places, t):
    """One small part copied to many places (rivets, bolts): built as a single mesh, fast."""
    V, F = [], []; verts = np.array(verts)
    for k, (p, rot) in enumerate(places):
        c, s_ = math.cos(rot), math.sin(rot); q = verts @ np.array([[c, 0, s_], [0, 1, 0], [-s_, 0, c]]).T if rot else verts; V += (q + np.array(p)).tolist(); F += [[i + k * len(verts) for i in f] for f in faces]
    return tag(mesh(name, V, F), *t)
def dome(r, seg=10, rings=4):
    v = [(0, -r * .55, 0)]; f = []
    for j in range(1, rings + 1):
        a = j / rings * math.pi / 2; v += [(math.cos(i / seg * TAU) * r * math.sin(a), -r * .55 * math.cos(a), math.sin(i / seg * TAU) * r * math.sin(a)) for i in range(seg)]
    for i in range(seg): f.append((0, 1 + i, 1 + (i + 1) % seg))
    for j in range(rings - 1):
        for i in range(seg): a, b = 1 + j * seg + i, 1 + j * seg + (i + 1) % seg; f.append((a, a + seg, b + seg, b))
    return v, f
def hexhead(r, h):
    v = [(math.cos(i / 6 * TAU) * r, y, math.sin(i / 6 * TAU) * r) for y in (0, -h) for i in range(6)]; f = [tuple(range(6))[::-1], tuple(range(6, 12))] + [(i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i) for i in range(6)]; return v, f

# --- the bulkhead: a sheet with soft dents, a hole for the porthole ------------------------------------------------
X0, X1, Z0, Z1, st = -10, 10, -4.6, 6.2, .1
nx, nz = int((X1 - X0) / st), int((Z1 - Z0) / st); v = []; f = []
for j in range(nz + 1):
    for i in range(nx + 1):
        x, z = X0 + i * st, Z0 + j * st; d = mn.fractal(Vector((x * .35, z * .35, 3)), 1, 2, 4) * .014 + mn.fractal(Vector((x * 1.6, z * 1.6, 7)), 1, 2, 3) * .003; v.append((x, WY + d, z))
for j in range(nz):
    for i in range(nx):
        cx, cz = X0 + (i + .5) * st, Z0 + (j + .5) * st
        if math.hypot(cx, cz - PZ) < RG + .12: continue
        a = j * (nx + 1) + i; f.append((a, a + 1, a + nx + 2, a + nx + 1))
tag(mesh('wall', v, f), *PAINT)
# seams with welded strap and two rows of rivets; stiffeners; a beam overhead; the deck
rv, rf = dome(.026); hv, hf = hexhead(.068, .055); places = []
for x in (-6.1, -3.5, 3.5, 6.1):
    box((x, WY - .016, .8), (.20, .032, 10.8)); places += [((x + k, WY - .03, z), 0) for k in (-.065, .065) for z in np.arange(-4.4, 6.0, .17)]
for z in (2.95, -2.45):
    box((0, WY - .016, z), (20, .032, .20)); places += [((x, WY - .03, z + k), 0) for k in (-.065, .065) for x in np.arange(-9.8, 9.8, .17) if math.hypot(x, z + k - PZ) > 2.45]
many('rivets', rv, rf, places, PAINT)
for x in (-8.3, 8.3): box((x, WY - .2, .8), (.08, .4, 10.8)); box((x, WY - .4, .8), (.34, .05, 10.8))
box((0, WY - .3, 5.15), (20, .6, .07)); box((0, WY - .6, 5.15 - .3), (20, .07, .6)); box((0, WY - .6, 4.55), (20, .55, .06))
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, WY - 7, Z0)); o = cur(); o.scale = (24, 14, 1); bpy.ops.object.transform_apply(scale=True); tag(o, *PAINT2)
for y in np.arange(WY - .6, WY - 14, -1.2): box((0, y, Z0 + .004), (24, .05, .01), t=DARK, bevel=.002)

# --- the porthole ---------------------------------------------------------------------------------------------------
lathe('frame', [(RG + .10, 0), (2.30, 0), (2.30, .07), (2.24, .125), (RG + .32, .125), (RG + .24, .20), (RG + .03, .225), (RG - .05, .185), (RG - .05, -.32), (RG + .10, -.32), (RG + .10, 0)], 192)
lathe('gasket', [(RG - .05, .02), (RG - .02, .02), (RG - .02, .10), (RG - .05, .10)], 128, RUBBER, .002)
for o in [bpy.data.objects[n] for n in list(tags) if n.startswith(('frame', 'gasket'))]: o.location = (0, WY, PZ)
many('bolts', hv, hf, [((math.cos(a) * 2.06, WY - .125, PZ + math.sin(a) * 2.06), a) for a in np.linspace(0, TAU, 18, endpoint=False)], BRASS)
# the heavy cover, swung open on its hinge to the left
hinge = Vector((-2.42, WY - .34, PZ)); ang = math.radians(-150)
cover = lathe('cover', [(0, 0), (2.02, 0), (2.02, .10), (1.92, .15), (.5, .19), (0, .19)], 160)
dogs = many('coverbolts', hv, hf, [((math.cos(a) * 1.72, .19, math.sin(a) * 1.72), a) for a in np.linspace(0, TAU, 12, endpoint=False)], BRASS)
straps = [box((-1.45, -.215, dz), (2.0, .05, .2), t=BRASS, bevel=.012) for dz in (-1.1, 1.1)]
for o in (cover, dogs, *straps):  # built round the origin facing the room; move to closed position, then swing about the hinge
    bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.transform_apply()
    for vv in o.data.vertices:
        p = Vector((vv.co.x, vv.co.y + WY - .2, vv.co.z + PZ)) - hinge; c, s_ = math.cos(ang), math.sin(ang); vv.co = hinge + Vector((p.x * c - p.y * s_, p.x * s_ + p.y * c, p.z))
for dz in (-1.1, 0, 1.1): cyl((-2.42, WY - .34, PZ + dz - .22), (-2.42, WY - .34, PZ + dz + .22), .075, BRASS, 24); box((-2.33, WY - .17, PZ + dz), (.22, .34, .3), t=BRASS, bevel=.02)
for a in (math.radians(d) for d in (35, 145, 215, 325)):                  # swing bolts that clamp the cover shut
    p = Vector((math.cos(a) * 2.42, WY - .05, PZ + math.sin(a) * 2.42)); cyl(p, p + Vector((0, -.32, 0)), .03, BRASS, 12); cyl(p + Vector((-.13 * math.sin(a), -.32, .13 * math.cos(a))), p + Vector((.13 * math.sin(a), -.32, -.13 * math.cos(a))), .028, BRASS, 12)

# --- pipes, a valve, a gauge, a lamp ---------------------------------------------------------------------------------------
for z, r in ((-3.15, .12), (-3.55, .085)):
    pipe([(-10, WY - .32, z), (10, WY - .32, z)], r)
    for x in np.arange(-8.5, 9, 3.4): cyl((x - .05, WY - .32, z), (x + .05, WY - .32, z), r * 1.6, OXIDE, 24)
for x in np.arange(-9.2, 9.5, 2.3): box((x, WY - .17, -3.35), (.08, .3, .75), t=DARK, bevel=.01)
pipe(bend((4.1, WY - .32, -3.15), (4.1, WY - .32, -.6), (4.1, WY - .02, -.6), .12) , .085)
pipe(bend((-10, WY - .45, 4.25), (-5.2, WY - .45, 4.25), (-5.2, WY - .45, 1.8), .06) + [(-5.2, WY - .05, 1.8)], .06, OXIDE)
c = Vector((4.1, WY - .32, -1.65)); cyl(c + Vector((0, 0, -.16)), c + Vector((0, 0, .16)), .14, DARK, 24); cyl(c, c + Vector((0, -.42, 0)), .03, STEEL, 12)
bpy.ops.mesh.primitive_torus_add(major_radius=.34, minor_radius=.032, location=c + Vector((0, -.42, 0)), rotation=(math.pi / 2, 0, 0), major_segments=48, minor_segments=10); tag(cur(), *RED)
for k in range(5): a = k / 5 * TAU; cyl(c + Vector((0, -.42, 0)), c + Vector((math.cos(a) * .33, -.42, math.sin(a) * .33)), .018, RED, 8)
g = Vector((2.95, WY, 1.75)); cyl(g, g + Vector((0, -.14, 0)), .30, PAINT2, 48)
bpy.ops.mesh.primitive_torus_add(major_radius=.30, minor_radius=.03, location=g + Vector((0, -.14, 0)), rotation=(math.pi / 2, 0, 0), major_segments=48, minor_segments=10); tag(cur(), *BRASS)
cyl(g + Vector((0, -.13, 0)), g + Vector((0, -.145, 0)), .27, FACE, 48)
for k in range(9): a = math.radians(225 - k * 33.75); box(g + Vector((math.cos(a) * .22, -.15, math.sin(a) * .22)), (.012, .006, .05), (0, -a + math.pi / 2, 0), DARK, .001)
box(g + Vector((.06, -.155, .05)), (.17, .006, .014), (0, -.7, 0), RED, .001); pipe(bend((2.95, WY - .07, 1.45), (2.95, WY - .07, .9), (3.6, WY - .07, .9), .03) + [(3.6, WY - .07, -3.0)], .028, BRASS)
for lp in ((-3.6, 3.55), (5.6, 3.55)):                                          # caged bulkhead lamps
    L = Vector((lp[0], WY, lp[1])); cyl(L, L + Vector((0, -.1, 0)), .2, DARK, 32); bpy.ops.mesh.primitive_uv_sphere_add(radius=.15, location=L + Vector((0, -.1, 0)), segments=24, ring_count=12); tag(cur(), *LAMP)
    for k in range(6): a = k / 6 * TAU; pipe([L + Vector((math.cos(a) * .19, -.1, math.sin(a) * .19)), L + Vector((math.cos(a) * .17, -.22, math.sin(a) * .17)), L + Vector((math.cos(a) * .06, -.29, math.sin(a) * .06))], .011, DARK)
for i in range(7):                                                               # cables along the beam
    z = 4.82 + R.uniform(-.12, .12); cable([(x, WY - .72 - i * .045, z - .08 * math.sin(x * .3 + i)) for x in np.linspace(-10, 10, 12)], R.choice((.012, .018, .024)))

# --- one mesh, one set of UVs ------------------------------------------------------------------------------------------
bpy.ops.object.select_all(action='DESELECT'); obs = [bpy.data.objects[n] for n in tags]
for o in obs: bpy.context.view_layer.objects.active = o; o.select_set(True)
bpy.ops.object.convert(target='MESH')
for o in obs:
    me = o.data; ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); t = tags[o.name]; ca.data.foreach_set('color', np.tile(np.array([t[1], t[2], t[3], t[0]], np.float32), len(me.vertices)))
bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.join(); o = cur(); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not all(math.isfinite(c) for c in v.co)], context='VERTS'); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=2e-5); bmesh.ops.triangulate(bm, faces=bm.faces); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_area() < 1e-9], context='FACES'); bm.to_mesh(o.data); bm.free(); me = o.data
for p in me.polygons: p.use_smooth = True
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.1, island_margin=.0012, area_weight=0, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
me.shade_auto_smooth(angle=.6) if hasattr(me, 'shade_auto_smooth') else bpy.ops.object.shade_smooth_by_angle(angle=.6)
uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); bad = ~np.isfinite(uv); uv[bad] = 0; me.uv_layers.active.data.foreach_set('uv', uv); print('bad uv', bad.sum(), 'mesh', len(me.vertices), len(me.polygons), flush=True)
m, nt, b = mat('bake', Roughness=1); b.inputs['Specular IOR Level'].default_value = 0; ac = node(nt, 'ShaderNodeVertexColor', layer_name='Color'); nt.links.new(ac.outputs[0], b.inputs['Base Color'])
gp = node(nt, 'ShaderNodeTexCoord'); gn = node(nt, 'ShaderNodeTexNoise', {'Vector': gp.outputs['Object'], 'Scale': 14, 'Detail': 10, 'Roughness': .6}); bp = node(nt, 'ShaderNodeBump', {'Height': gn.outputs[0], 'Strength': .25, 'Distance': .02}); nt.links.new(bp.outputs[0], b.inputs['Normal'])
me.materials.clear(); me.materials.append(m); tgt = node(nt, 'ShaderNodeTexImage'); nt.nodes.active = tgt; tgt.select = True

# --- three light rigs ---------------------------------------------------------------------------------------------------
def rig_lamps():
    L = []
    for lp in ((-3.6, 3.55), (5.6, 3.55)):
        d = bpy.data.lights.new('pt', 'POINT'); d.energy = 70; d.shadow_soft_size = .1; d.color = (1, .82, .58); q = link(bpy.data.objects.new('pt', d)); q.location = (lp[0], WY - .3, lp[1]); L.append(q)
    return L
def rig_window():
    d = bpy.data.lights.new('win', 'AREA'); d.shape = 'DISK'; d.size = RG * 2; d.energy = 380; q = link(bpy.data.objects.new('win', d)); q.location = (0, WY + .2, PZ); aim(q, (0, -5, PZ)); return [q]
def rig_fill(): return [area((0, -11, 3.2), (0, WY, .5), 7, 420, size_y=4), area((-9, -6, 1), (0, WY, 0), 3, 60)]
if len(sys.argv) > 3:                                   # preview from the site's camera instead of baking
    rig_lamps(); rig_window(); rig_fill(); s.cycles.samples = 48; camera((0, -13.5, 1.4), (0, WY, .5), lens=32); s.view_settings.exposure = .3; still(OUT + '/porthole_preview.png'); sys.exit()
bake_maps(o, tgt, [('lamps', rig_lamps, 2.4), ('window', rig_window, 2.0), ('fill', rig_fill, 1.2)], f'{OUT}/porthole', SIZE)
me.color_attributes.active_color = me.color_attributes['Color']; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.abspath(f'{OUT}/porthole.glb'), use_selection=True, export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_materials='NONE'); print('porthole', os.path.getsize(f'{OUT}/porthole.glb') // 1024, 'KB geo', flush=True)
