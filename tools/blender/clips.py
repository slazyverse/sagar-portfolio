"""Photoreal stand-in clips. python clips.py <name|all> <outdir> [still]"""
import sys, os, random, math; sys.path.insert(0, os.path.dirname(__file__))
from kit import *
import numpy as np
TAU = math.tau

def rain():                                             # city lights through a wet car window
    s = reset(exposure=0.3, samples=80); R = random.Random(4); w = s.world.node_tree; w.nodes['Background'].inputs[0].default_value = (.0035, .006, .012, 1); w.nodes['Background'].inputs[1].default_value = 1
    cam = camera((0, -0.52, 0), (0, 0, 0), lens=62, fstop=5.0, focus=0.515)
    glass, _, _ = mat('drop', Base_Color=(1, 1, 1), Roughness=0.0, IOR=1.333, Transmission_Weight=1.0)
    # droplets: flattened domes, most tiny, a few heavy
    verts, faces = [], []; U, V = 18, 7; taken = []
    def drop(x, z, r, sx=1, sz=1, seed=0):
        b = len(verts); h = r * R.uniform(.30, .42)
        for j in range(V + 1):
            ph = j / V * math.pi / 2
            for i in range(U):
                a = i / U * TAU; k = 1 + .10 * math.sin(a * 2 + seed) + .06 * math.sin(a * 3 + seed * 2.3); rr = r * math.cos(ph) * k
                verts.append((x + math.cos(a) * rr * sx, -h * math.sin(ph), z + math.sin(a) * rr * sz - (r * .25 * math.cos(ph) if math.sin(a) < 0 else 0) * (sz - 1)))
        for j in range(V):
            for i in range(U): faces.append((b + j * U + i, b + j * U + (i + 1) % U, b + (j + 1) * U + (i + 1) % U, b + (j + 1) * U + i))
        faces.append(tuple(b + i for i in reversed(range(U))))
    for n, lo, hi in ((90, .0045, .0095), (420, .0018, .0042), (3600, .0005, .0015)):
        for _ in range(n):
            for _try in range(20):
                x, z, r = R.uniform(-.17, .17), R.uniform(-.1, .1), R.uniform(lo, hi)
                if all((x - a) ** 2 + (z - b) ** 2 > (r + c) ** 2 * 1.1 for a, b, c in taken[-600:]): break
            taken.append((x, z, r)); drop(x, z, r, 1, 1 + R.random() * (.35 if r > .004 else .1), R.random() * 9)
    fix(mesh('drops', verts, faces, material=glass))
    runners = []
    for k in range(9):
        verts, faces = [], []; r = R.uniform(.004, .0065); drop(0, 0, r, .9, 1.45, k)
        for t in range(16): drop(R.uniform(-.0012, .0012), r * 2.1 + t * R.uniform(.0045, .0062), r * R.uniform(.12, .34) * (1 - t / 22), 1, 1.2, t)
        o = fix(mesh('run', verts, faces, material=glass)); runners.append((o, R.uniform(-.14, .14), R.uniform(.03, .2), R.uniform(.02, .055), R.random() * 9))
    # the street: thousands of unsharp lights at depth, mirrored on wet asphalt
    cols = [((1, .42, .10), 5), ((1, .62, .28), 4), ((1, .93, .82), 3), ((1, .05, .03), 4), ((.08, .9, .55), 1), ((.12, .5, 1), 2), ((1, .12, .5), 1)]; pool = [c for c, n in cols for _ in range(n)]
    mats = {}
    def em(c, p):
        k = (c, round(p)); 
        if k not in mats: m, nt, b = mat('e', Emission_Color=c, Emission_Strength=p, Base_Color=(0, 0, 0)); mats[k] = m
        return mats[k]
    lights = []
    for i in range(230):
        y = R.uniform(9, 85); side = R.choice((-1, 1)); lane = R.random() < .42
        x = side * (R.uniform(1.2, 4.2) if lane else R.uniform(4.5, 5 + y * .42)); z = R.uniform(-.75, -.45) if lane else R.uniform(-.4, 1.2 + y * .20); c = ((1, .93, .82) if side < 0 else (1, .05, .03)) if lane else R.choice(pool)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=.035 + .0011 * y if lane else R.uniform(.05, .10) + .002 * y); o = bpy.context.object; o.data.materials.append(em(c, R.uniform(5, 16) if lane else R.uniform(10, 46)))
        lights.append((o, x, y, z, -side * 7 if lane else 3.2))
    road, nt, b = mat('road', Base_Color=(.012, .013, .015), Roughness=.22); nz = node(nt, 'ShaderNodeTexNoise', {'Scale': 2.2, 'Detail': 8}); bp = node(nt, 'ShaderNodeBump', {'Height': nz.outputs[0], 'Strength': .5, 'Distance': .05}); nt.links.new(bp.outputs[0], b.inputs['Normal'])
    bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 150, -1.05)); bpy.context.object.data.materials.append(road)
    # glow of the city in the low cloud, and dark buildings with lit windows against it
    g, gn, gb = mat('glow', Base_Color=(0, 0, 0), Roughness=1); zz = node(gn, 'ShaderNodeSeparateXYZ', {0: node(gn, 'ShaderNodeNewGeometry').outputs['Position']}); gm = node(gn, 'ShaderNodeMapRange', {'Value': zz.outputs[2], 'From Min': -2, 'From Max': 46}); rg = ramp(gn, gm.outputs[0], [(0, (.34, .13, .055)), (.22, (.10, .052, .05)), (.6, (.018, .022, .042)), (1, (.004, .007, .016))]); gn.links.new(rg.outputs[0], gb.inputs['Emission Color']); gb.inputs['Emission Strength'].default_value = 1.2
    bpy.ops.mesh.primitive_plane_add(size=300, location=(0, 110, 40), rotation=(math.pi / 2, 0, 0)); bpy.context.object.data.materials.append(g)
    for i in range(34):
        side = R.choice((-1, 1)); y = R.uniform(22, 95); h = R.uniform(5, 20) * (.5 + y / 80); wd = R.uniform(3, 7); x = side * (5.5 + y * .13 + R.uniform(0, y * .38)); tw, tn, tb = mat('tower', Base_Color=(.01, .011, .014), Roughness=.6)
        tc = node(tn, 'ShaderNodeTexCoord'); br = node(tn, 'ShaderNodeTexBrick', {'Vector': node(tn, 'ShaderNodeMapping', {'Vector': tc.outputs['Object'], 'Rotation': (math.pi / 2, 0, 0)}).outputs[0], 'Scale': 1.0, 'Mortar Size': .22, 'Brick Width': .55, 'Row Height': .62, 'Color1': (0, 0, 0, 1), 'Color2': (1, 1, 1, 1), 'Mortar': (0, 0, 0, 1), 'Bias': -.35}); gr = node(tn, 'ShaderNodeMath', {0: br.outputs[0], 1: .55}, operation='GREATER_THAN'); c = R.choice(((1, .62, .3), (1, .8, .55), (.6, .8, 1))); tn.links.new(gr.outputs[0], tb.inputs['Emission Strength']); tb.inputs['Emission Color'].default_value = (*c, 1); mu = node(tn, 'ShaderNodeMath', {0: gr.outputs[0], 1: R.uniform(2, 5)}, operation='MULTIPLY'); tn.links.new(mu.outputs[0], tb.inputs['Emission Strength'])
        bpy.ops.mesh.primitive_cube_add(size=2, location=(x, y, h / 2 - 1)); o = bpy.context.object; o.scale = (wd / 2, wd / 2, h / 2); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); o.data.materials.append(tw)
    def up(f, t, k):
        for o, x, y, z, v in lights: o.location = (x, 8 + (y - 8 - v * t * .9) % 78, z)
        for o, x, z, v, ph in runners: d = t * v * (.6 + .4 * math.sin(t * 1.7 + ph)); o.location = (x + .0012 * math.sin(d * 180 + ph), 0, z - d)
        cam.location = (.0012 * math.sin(t * 2.1), -.52, .0012 * math.sin(t * 3.3)); cam.keyframe_insert('location', frame=f + 1)
    return up

def ocean():                                            # open sea, last light
    s = reset(exposure=-0.9, samples=72); nt = s.world.node_tree
    sky = node(nt, 'ShaderNodeTexSky', sun_elevation=math.radians(2.6), sun_rotation=math.radians(-7), sun_size=math.radians(1.1), altitude=0, sun_intensity=.35); sky.air_density = 1.6
    for k, v in (('aerosol_density', 3.2), ('dust_density', 3.2), ('ozone_density', 1.4)):
        if hasattr(sky, k): setattr(sky, k, v)
    nt.links.new(sky.outputs[0], nt.nodes['Background'].inputs[0]); nt.nodes['Background'].inputs[1].default_value = .22
    m, t, b = mat('sea', Base_Color=(.006, .022, .03), Roughness=.045, IOR=1.333); b.inputs['Specular IOR Level'].default_value = .5
    n1 = node(t, 'ShaderNodeTexNoise', {'Scale': 5.5, 'Detail': 9, 'Roughness': .62}, noise_dimensions='4D'); n1.name = 'rip'; bp = node(t, 'ShaderNodeBump', {'Height': n1.outputs[0], 'Strength': .16, 'Distance': .10}); t.links.new(bp.outputs[0], b.inputs['Normal'])
    bpy.ops.mesh.primitive_plane_add(size=1); o = bpy.context.object; o.data.materials.append(m); md = o.modifiers.new('o', 'OCEAN'); md.geometry_mode = 'GENERATE'; md.repeat_x = 5; md.repeat_y = 7; md.resolution = 20; md.viewport_resolution = 20
    md.spatial_size = 46; md.wave_scale = 1.15; md.wind_velocity = 11; md.choppiness = 1.25; md.wave_scale_min = .02; md.wave_alignment = .35; md.wave_direction = math.radians(70); md.random_seed = 3
    o.location = (-23 * 5, -20, 0); o.data.shade_smooth()
    bpy.ops.mesh.primitive_plane_add(size=9000, location=(0, 4580, -.55)); bpy.context.object.data.materials.append(m)
    cam = camera((0, -6, 2.35), (0, 40, 1.2), lens=42, fstop=4, focus=16)
    def up(f, tt, k):
        md.time = 4 + tt * 1.05; n1.inputs['W'].default_value = tt * .35; cam.location = (.25 * math.sin(tt * .8), -6 + tt * .55, 2.35 + .16 * math.sin(tt * .9)); aim(cam, (.6 * math.sin(tt * .35), 40, 1.25 + .5 * math.sin(tt * .7)), .012 * math.sin(tt * .75)); cam.keyframe_insert('location', frame=f + 1); cam.keyframe_insert('rotation_euler', frame=f + 1)
    return up

def metal():                                            # polished metal folding through itself in a photo studio
    s = reset(exposure=0.25, samples=96); s.world.node_tree.nodes['Background'].inputs[0].default_value = (.020, .023, .030, 1)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=7, radius=1); o = bpy.context.object; o.data.shade_smooth()
    m, nt, b = mat('chrome', Base_Color=(.80, .78, .76), Metallic=1.0, Roughness=.07, Coat_Weight=.4, Coat_Roughness=.02)
    geo = node(nt, 'ShaderNodeTexCoord'); sm = node(nt, 'ShaderNodeTexNoise', {'Vector': geo.outputs['Object'], 'Scale': 3.5, 'Detail': 12, 'Roughness': .7}); rr = node(nt, 'ShaderNodeMapRange', {'Value': sm.outputs[0], 'From Min': .35, 'From Max': .75, 'To Min': .035, 'To Max': .17}); nt.links.new(rr.outputs[0], b.inputs['Roughness'])
    out = nt.nodes['Material Output']; m.displacement_method = 'DISPLACEMENT'; vm = node(nt, 'ShaderNodeMapping', {'Vector': geo.outputs['Object']}); wv = node(nt, 'ShaderNodeTexNoise', {'Vector': vm.outputs[0], 'Scale': .85, 'Detail': 1.6, 'Roughness': .42, 'Distortion': 1.9}, noise_dimensions='4D')
    dsp = node(nt, 'ShaderNodeDisplacement', {'Height': wv.outputs[0], 'Scale': 1.35, 'Midlevel': .5}); nt.links.new(dsp.outputs[0], out.inputs['Displacement']); o.data.materials.append(m); o.scale = (1.35, 1, .95)
    area((-3.2, -2.2, 2.6), (0, 0, 0), 2.6, 420, (1, .95, .9), .55); area((3.4, -.6, .6), (0, 0, 0), .35, 260, (.55, .75, 1), 4.2); area((0, 1.8, 3.6), (0, 0, 0), 4.5, 240, (.85, .95, 1), .35); area((-1.5, -3.5, -2.2), (0, 0, 0), 1.6, 70, (.25, .85, .8), .3); area((0, 4, 0), (0, 0, 0), 2.4, 60, (.15, .25, .4), 2)
    cam = camera((0, -5.4, .35), (0, 0, 0), lens=78, fstop=1.1, focus=4.5)
    def up(f, t, k): a = t / 6.5 * TAU; wv.inputs['W'].default_value = 5 + .55 * math.sin(a); vm.inputs['Location'].default_value = (.45 * math.cos(a), .45 * math.sin(a), 0); o.rotation_euler = (.15 * math.sin(a), 0, .35 * math.sin(a)); cam.location = (.55 * math.sin(a), -5.4, .35 + .2 * math.cos(a)); aim(cam, (0, 0, 0)); cam.keyframe_insert('location', frame=f + 1)
    return up

def hall():                                             # concrete hall, hard sun through slots, haze, wet floor
    s = reset(exposure=1.15, samples=56); s.cycles.diffuse_bounces = 5; s.cycles.volume_bounces = 0; w = s.world.node_tree; w.nodes['Background'].inputs[0].default_value = (.20, .34, .55, 1); w.nodes['Background'].inputs[1].default_value = .55
    c, nt, b = mat('concrete', Roughness=.85); tc = node(nt, 'ShaderNodeNewGeometry'); n1 = node(nt, 'ShaderNodeTexNoise', {'Vector': tc.outputs['Position'], 'Scale': .9, 'Detail': 12, 'Roughness': .68}); n2 = node(nt, 'ShaderNodeTexNoise', {'Vector': tc.outputs['Position'], 'Scale': 16, 'Detail': 10, 'Roughness': .7})
    mx = node(nt, 'ShaderNodeMath', {0: n1.outputs[0], 1: n2.outputs[0]}, operation='MULTIPLY'); rp = ramp(nt, mx.outputs[0], [(.10, (.13, .12, .11)), (.42, (.42, .39, .355))]); nt.links.new(rp.outputs[0], b.inputs['Base Color']); bp = node(nt, 'ShaderNodeBump', {'Height': n2.outputs[0], 'Strength': .35, 'Distance': .02}); nt.links.new(bp.outputs[0], b.inputs['Normal'])
    fl, fn, fb = mat('floor', Base_Color=(.05, .048, .045)); fn1 = node(fn, 'ShaderNodeTexNoise', {'Vector': node(fn, 'ShaderNodeNewGeometry').outputs['Position'], 'Scale': .55, 'Detail': 9, 'Roughness': .6}); fr = node(fn, 'ShaderNodeMapRange', {'Value': fn1.outputs[0], 'From Min': .44, 'From Max': .58, 'To Min': .015, 'To Max': .42}); fn.links.new(fr.outputs[0], fb.inputs['Roughness'])
    def box(x, y, z, a, d, h, m):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z)); o = bpy.context.object; o.scale = (a, d, h); o.data.materials.append(m); bv = o.modifiers.new('b', 'BEVEL'); bv.width = .025; bv.segments = 2; return o
    box(0, 30, -.25, 14, 90, .5, fl); box(0, 30, 7.4, 14, 90, .6, c); box(-5.6, 30, 3.5, .7, 90, 8, c)
    for i in range(18): y = -4 + i * 3.1; box(4.7, y, 3.5, 1.1, 1.0, 8, c); box(-3.9, y, 3.5, .7, .7, 8, c)
    box(4.9, 30, 6.4, 1.5, 90, 1.6, c); box(0, 62, 3.5, 14, 1, 8, c)
    sd = bpy.data.lights.new('sun', 'SUN'); sd.energy = 14; sd.angle = .009; sd.color = (1, .72, .46); so = link(bpy.data.objects.new('sun', sd))
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 28, 3.4)); v = bpy.context.object; v.scale = (12, 72, 7.2); vm = bpy.data.materials.new('haze'); vm.use_nodes = True; t = vm.node_tree; t.nodes.remove(t.nodes['Principled BSDF']); vs = node(t, 'ShaderNodeVolumeScatter', {'Density': .034, 'Anisotropy': .45}); t.links.new(vs.outputs[0], t.nodes['Material Output'].inputs['Volume']); v.data.materials.append(vm)
    cam = camera((-1.0, -2, 1.55), (-.2, 20, 2.1), lens=30, fstop=5.6, focus=14)
    def up(f, t, k): so.rotation_euler = (math.radians(0), math.radians(60 - t * .8), math.radians(30 - t * 2.0)); cam.location = (-1.0 + .1 * t, -2 + t * .85, 1.55); cam.keyframe_insert('location', frame=f + 1)
    return up

SCENES = {'rain': (rain, 144), 'ocean': (ocean, 144), 'metal': (metal, 156), 'hall': (hall, 144)}
if __name__ == '__main__':
    name, out = sys.argv[1], sys.argv[2]; mode = sys.argv[3] if len(sys.argv) > 3 else ''
    for n in (SCENES if name == 'all' else name.split(',')):
        fn, frames = SCENES[n]; up = fn()
        if mode == 'still': up(40, 40 / 24, .3); still(f'{out}/{n}.png', 41, 60)
        else: clip(f'{out}/{n}', frames, up, loop=0 if n == 'metal' else 14)
