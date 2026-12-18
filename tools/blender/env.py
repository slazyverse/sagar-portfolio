"""Photographic studio environments, rendered as small HDR panoramas for reflections."""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from kit import *
import random
def pano(name, build, w=1024):
    s = reset(w, w // 2, samples=512); s.cycles.use_adaptive_sampling = False; s.view_settings.view_transform = 'Raw'; s.view_settings.look = 'None'; s.cycles.sample_clamp_indirect = 0
    c = camera((0, 0, 0), (0, 1, 0)); c.data.type = 'PANO'; c.data.panorama_type = 'EQUIRECTANGULAR'; c.data.clip_start = .01; build(s)
    s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_depth = '16'; s.render.image_settings.exr_codec = 'DWAA'; s.render.filepath = os.path.abspath(f'{sys.argv[1]}/{name}.exr'); bpy.ops.render.render(write_still=True); print(name, os.path.getsize(s.render.filepath) // 1024, 'KB', flush=True)
def box(loc, w, h, col, p, falloff=.5, grid=False):
    """a softbox: bright centre, softer edges, thin black frame, optional fabric grid"""
    m, nt, b = mat('soft', Base_Color=(0, 0, 0)); tc = node(nt, 'ShaderNodeTexCoord'); g = node(nt, 'ShaderNodeVectorMath', {0: tc.outputs['UV'], 1: (.5, .5, 0)}, operation='DISTANCE'); r = node(nt, 'ShaderNodeMapRange', {'Value': g.outputs['Value'], 'From Min': 0, 'From Max': .72, 'To Min': 1, 'To Max': 1 - falloff}); mu = node(nt, 'ShaderNodeMath', {0: r.outputs[0], 1: p}, operation='MULTIPLY'); nt.links.new(mu.outputs[0], b.inputs['Emission Strength']); b.inputs['Emission Color'].default_value = (*col, 1)
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc); o = bpy.context.object; o.scale = (w, h, 1); aim(o, (0, 0, 0)); o.rotation_euler.rotate_axis('Y', math.pi); o.data.materials.append(m)
    fm, _, _ = mat('frame', Base_Color=(.01, .01, .01)); bpy.ops.mesh.primitive_plane_add(size=1, location=[v * 1.01 for v in loc]); f = bpy.context.object; f.scale = (w * 1.05, h * 1.05, 1); f.rotation_euler = o.rotation_euler; f.data.materials.append(fm)
def room(s, wall=(.035, .038, .042), floor=(.02, .022, .025)):
    m, nt, b = mat('room', Base_Color=wall, Roughness=.9); bpy.ops.mesh.primitive_cube_add(size=16, location=(0, 0, 5)); bpy.context.object.data.materials.append(m)
    f, nt, b = mat('floor', Base_Color=floor, Roughness=.35); bpy.ops.mesh.primitive_plane_add(size=16, location=(0, 0, -2.4)); bpy.context.object.data.materials.append(f)
def studio(s):
    room(s); box((-4.6, 2.6, 2.6), 2.6, 4.2, (1, .96, .92), 9); box((4.8, 1.2, 1.4), .55, 5.2, (.80, .90, 1), 16, .2); box((.4, -1.2, 6.2), 5.5, 1.5, (1, 1, 1), 7, .6); box((2.4, -5.4, .4), 1.6, 3, (1, .80, .62), 3.2); box((-3.2, -4.6, -.6), .35, 3.4, (.55, .85, 1), 8, .1); box((-.6, 5.6, -1.4), 4.5, .22, (.9, .96, 1), 6, .1)
def colour(s):
    room(s, (.012, .013, .020), (.006, .007, .012)); box((-4.8, 2.4, 1.8), 1.6, 4.6, (1, .16, .42), 9); box((4.6, 2.2, 2.2), 1.2, 4.8, (.10, .62, 1), 11); box((.6, 4.8, 4.6), 4.8, .9, (.92, .95, 1), 10, .5); box((3.4, -4.6, -.8), 2.4, 1.2, (.12, 1, .62), 4); box((-3.4, -4.4, 1), .4, 4, (.62, .34, 1), 12, .1); box((.8, 5.4, -1.6), 3, .3, (1, .72, .42), 7, .2); box((-1.2, 5.6, .7), .18, 3.2, (1, 1, 1), 14, .1)
pano('env_studio', studio); pano('env_colour', colour)
