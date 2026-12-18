"""One repeating tunnel segment. Light from the arch behind, its own arch and the arch ahead is baked separately, so the site can switch arches on one by one."""
import sys, os, random; sys.path.insert(0, os.path.dirname(__file__))
from kit import *
import numpy as np, bmesh
OUT = sys.argv[1]; SIZE = int(sys.argv[2]) if len(sys.argv) > 2 else 2048; R = random.Random(5); L = 4.0; TAU = math.tau
s = reset(1600, 900, samples=256); s.cycles.diffuse_bounces = 5; s.world.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1)
tags = {}
def tag(o, metal, rgb): tags[o.name] = (metal, *rgb); return o
CONC, STEEL, DARK, RUST = (0, (.40, .385, .36)), (1, (.40, .41, .42)), (.6, (.05, .052, .056)), (.5, (.20, .13, .09))
FLOOR = -1.30
def arch(r, n=72, lo=-38):                                # horseshoe: from floor level up, over and down
    return [(math.cos(a) * r * 1.06, math.sin(a) * r) for a in (math.radians(lo + (180 - 2 * lo) * i / n) for i in range(n + 1))]
def sweep(name, r0, r1, y0, y1, t, n=72, lo=-38, bevel=.012):
    A, B = arch(r0, n, lo), arch(r1, n, lo); v, f = [], []
    for (ax, az), (bx, bz) in zip(A, B): v += [(ax, y0, az), (ax, y1, az), (bx, y1, bz), (bx, y0, bz)]
    for i in range(n):
        for k in range(4): f.append((i * 4 + k, i * 4 + (k + 1) % 4, i * 4 + 4 + (k + 1) % 4, i * 4 + 4 + k))
    f += [(0, 1, 2, 3), tuple(n * 4 + k for k in (3, 2, 1, 0))]; o = fix(mesh(name, v, f, smooth=False)); b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 2; b.limit_method = 'ANGLE'; b.angle_limit = .6; return tag(o, *t)
for k in range(2): sweep('lining', 2.40, 2.75, -2 + k * 2 + .012, k * 2 - .012, CONC, 84, bevel=.02)          # cast concrete rings with open joints
sweep('back', 2.46, 2.7, -2, 2, DARK, 48)
sweep('web', 2.20, 2.41, -.03, .03, STEEL); sweep('flange', 2.18, 2.215, -.12, .12, STEEL, bevel=.006); sweep('foot', 2.36, 2.405, -.16, .16, STEEL, bevel=.006)
for i in range(19):
    a = math.radians(-30 + 240 * i / 18)
    for sgn in (-1, 1): bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=.022, depth=.03, location=(math.cos(a) * 2.35 * 1.06, sgn * .115, math.sin(a) * 2.35), rotation=(0, math.pi / 2 - a, 0)); tag(bpy.context.object, *STEEL)
def pipe(x, z, r, t):
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=r, depth=L, location=(x, 0, z), rotation=(math.pi / 2, 0, 0)); bpy.context.object.data.shade_smooth(); tag(bpy.context.object, *t)
    for y in (-1, 1): bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=r * 1.16, depth=.09, location=(x, y, z), rotation=(math.pi / 2, 0, 0)); tag(bpy.context.object, *DARK)
pipe(1.92, 1.02, .105, RUST); pipe(2.10, .72, .07, STEEL); pipe(2.20, .50, .045, DARK); pipe(-1.70, 1.34, .05, DARK)
def box(loc, size, t, bevel=.008):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc); o = bpy.context.object; o.scale = size; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 2; return tag(o, *t)
box((-2.12, 0, .82), (.30, L, .03), STEEL, .004); box((-1.98, 0, .87), (.012, L, .09), STEEL, .003); box((-2.26, 0, .87), (.012, L, .09), STEEL, .003)
for i in range(6): pts = [(-2.24 + i * .045, y, .855 + .012 * math.sin(y * 1.57 + i)) for y in np.linspace(-2, 2, 13)]; c = bpy.data.curves.new('w', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = .016; c.bevel_resolution = 2; sp = c.splines.new('POLY'); sp.points.add(len(pts) - 1); [setattr(q, 'co', (*p, 1)) for q, p in zip(sp.points, pts)]; o = link(bpy.data.objects.new('w', c)); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.convert(target='MESH'); tag(bpy.context.object, *DARK)
for sgn in (-1, 1): box((sgn * 2.02, 0, FLOOR + .10), (.42, L, .24), CONC, .03); box((2.30 * sgn, 1.0, -.15), (.10, .34, .50), DARK)
obs = [bpy.data.objects[n] for n in tags]; bpy.ops.object.select_all(action='DESELECT')
for o in obs: o.select_set(True); bpy.context.view_layer.objects.active = o
bpy.ops.object.convert(target='MESH')
for o in obs: ca = o.data.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); t = tags[o.name]; ca.data.foreach_set('color', np.tile(np.array([t[1], t[2], t[3], t[0]], np.float32), len(o.data.vertices)))
bpy.ops.object.join(); o = bpy.context.object; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(v.co.z < FLOOR - .12 for v in f.verts)], context='FACES'); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=2e-5); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); me = o.data
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.1, island_margin=.0018); bpy.ops.object.mode_set(mode='OBJECT'); bpy.ops.object.shade_smooth_by_angle(angle=.55)
m, nt, b = mat('bake', Roughness=1); b.inputs['Specular IOR Level'].default_value = 0; ac = node(nt, 'ShaderNodeVertexColor', layer_name='Color'); nt.links.new(ac.outputs[0], b.inputs['Base Color']); gn = node(nt, 'ShaderNodeTexNoise', {'Vector': node(nt, 'ShaderNodeTexCoord').outputs['Object'], 'Scale': 8, 'Detail': 12, 'Roughness': .68}); bp = node(nt, 'ShaderNodeBump', {'Height': gn.outputs[0], 'Strength': .45, 'Distance': .025}); nt.links.new(bp.outputs[0], b.inputs['Normal']); me.materials.clear(); me.materials.append(m); tgt = node(nt, 'ShaderNodeTexImage'); nt.nodes.active = tgt
for k in (-3, -2, -1, 1, 2, 3): c = o.copy(); link(c); c.location.y = k * L                                        # neighbours, for bounce and shadow
fl, _, _ = mat('floor', Base_Color=(.03, .03, .032), Roughness=.35); bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, FLOOR)); bpy.context.object.data.materials.append(fl)
def rig(y):
    def make():
        out = []; A = arch(2.16, 30, -34)
        for (x0, z0), (x1, z1) in zip(A, A[1:]): l = area(((x0 + x1) / 2, y, (z0 + z1) / 2), (0, y, 0), math.hypot(x1 - x0, z1 - z0), 7.0, size_y=.07); out.append(l)
        return out
    return make
print('mesh', len(me.vertices), len(me.polygons), flush=True)
if len(sys.argv) > 3: rig(0)(); rig(4)(); rig(8)(); camera((0, -5.5, .1), (0, 4, .05), lens=26); s.view_settings.exposure = .4; still(OUT + '/../stills/tunnel.png'); sys.exit()
bake_maps(o, tgt, [('behind', rig(-L), .8), ('own', rig(0), 3.0), ('ahead', rig(L), .8)], f'{OUT}/tunnel', SIZE)
bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; me.color_attributes.active_color = me.color_attributes['Color']; bpy.ops.export_scene.gltf(filepath=os.path.abspath(f'{OUT}/tunnel.glb'), use_selection=True, export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_materials='NONE'); print('tunnel', os.path.getsize(f'{OUT}/tunnel.glb') // 1024, 'KB', flush=True)
