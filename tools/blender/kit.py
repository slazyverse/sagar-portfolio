"""Shared helpers for the Cycles scenes. Run with a Python that has the official `bpy` package (pip install bpy)."""
import bpy, math, os, subprocess, sys, time
from mathutils import Vector

def reset(w=1920, h=1080, samples=96, fps=24, exposure=0.0, look='AgX - Medium High Contrast', alpha=False):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.preferences.addon_enable(module='cycles')
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
    for d in p.devices: d.use = d.type == 'OPTIX'
    s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles
    c.device = 'GPU'; c.samples = samples; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.02
    c.use_denoising = True; c.denoiser = 'OPTIX'; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    c.max_bounces = 10; c.transmission_bounces = 10; c.transparent_max_bounces = 16; c.glossy_bounces = 6; c.diffuse_bounces = 3
    c.sample_clamp_indirect = 6; c.caustics_refractive = True; c.caustics_reflective = False; c.blur_glossy = 0.4
    r = s.render; r.resolution_x, r.resolution_y, r.resolution_percentage, r.fps = w, h, 100, fps
    r.use_persistent_data = True; r.film_transparent = alpha; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA' if alpha else 'RGB'
    s.view_settings.view_transform = 'AgX'; s.view_settings.look = look; s.view_settings.exposure = exposure
    s.world = bpy.data.worlds.new('w'); s.world.use_nodes = True
    return s

def link(o): bpy.context.scene.collection.objects.link(o); return o

def camera(loc, target, lens=50, fstop=None, focus=None):
    d = bpy.data.cameras.new('cam'); o = link(bpy.data.objects.new('cam', d)); d.lens = lens; o.location = loc; d.clip_end = 5000; aim(o, target)
    if fstop: d.dof.use_dof = True; d.dof.aperture_fstop = fstop; d.dof.focus_distance = focus or (Vector(target) - Vector(loc)).length
    bpy.context.scene.camera = o; return o

def aim(o, target, roll=0):
    q = (Vector(target) - Vector(o.location)).to_track_quat('-Z', 'Y'); o.rotation_euler = q.to_euler()
    if roll: o.rotation_euler.rotate_axis('Z', roll)

def area(loc, target, size, power, color=(1, 1, 1), size_y=None, spread=math.pi):
    d = bpy.data.lights.new('a', 'AREA'); d.energy = power; d.color = color; d.size = size; d.spread = spread
    if size_y: d.shape = 'RECTANGLE'; d.size_y = size_y
    o = link(bpy.data.objects.new('a', d)); o.location = loc; aim(o, target); return o

def mat(name='m', **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    for k, v in kw.items(): b.inputs[k.replace('_', ' ')].default_value = (*v, 1) if isinstance(v, tuple) and len(v) == 3 else v
    return m, m.node_tree, b

def node(nt, kind, _in=None, **props):
    n = nt.nodes.new(kind)
    for k, v in props.items(): setattr(n, k, v)
    for k, v in (_in or {}).items():
        s = n.inputs[k]
        if hasattr(v, 'is_output'): nt.links.new(v, s)
        else: s.default_value = v
    return n

def ramp(nt, fac, stops):
    n = node(nt, 'ShaderNodeValToRGB', {'Fac': fac}); e = n.color_ramp.elements
    while len(e) < len(stops): e.new(0.5)
    for el, (p, c) in zip(e, stops): el.position = p; el.color = (*c, 1) if len(c) == 3 else c
    return n

def mesh(name, verts, faces, smooth=True, material=None):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    if smooth: me.shade_smooth()
    o = link(bpy.data.objects.new(name, me))
    if material: me.materials.append(material)
    return o

def fix(o):
    """Make normals point outwards (glass renders black otherwise)."""
    import bmesh
    b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free(); return o

def still(path, frame=1, percent=100):
    s = bpy.context.scene; s.frame_set(frame); s.render.resolution_percentage = percent; s.render.filepath = os.path.abspath(path); t = time.time()
    bpy.ops.render.render(write_still=True); print(f'STILL {path} {time.time() - t:.1f}s', flush=True)

def clip(out, frames, update, loop=12, crf=21, tmp=None, ext='png'):
    """Renders frames+loop frames, then cross-fades the tail into the head so the clip loops without a jump."""
    s = bpy.context.scene; tmp = tmp or out + '_frames'; os.makedirs(tmp, exist_ok=True); t = time.time(); total = frames + loop
    for f in range(total):
        path = os.path.join(os.path.abspath(tmp), f'{f:04d}.png')
        if os.path.exists(path): continue
        update(f, f / s.render.fps, f / frames); s.frame_set(f + 1); s.render.filepath = path; bpy.ops.render.render(write_still=True)
        if f % 12 == 0: print(f'{os.path.basename(out)} {f}/{total} {time.time() - t:.0f}s', flush=True)
    encode(out, tmp, frames, loop, s.render.fps, crf)

def encode(out, tmp, frames, loop, fps, crf):
    src = ['-framerate', str(fps), '-i', os.path.join(tmp, '%04d.png')]
    fc = (f'[0]split[a][b];[a]trim=start_frame={loop}:end_frame={frames + loop},setpts=PTS-STARTPTS[m];[b]trim=end_frame={loop},setpts=PTS-STARTPTS+{(frames - loop) / fps}/TB,format=yuva420p,fade=t=in:st={(frames - loop) / fps}:d={loop / fps}:alpha=1[h];[m][h]overlay=eof_action=pass,format=yuv420p' if loop else '[0]format=yuv420p')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *src, '-filter_complex', fc, '-c:v', 'libx264', '-preset', 'slow', '-crf', str(crf), '-g', '24', '-movflags', '+faststart', out + '.mp4'], check=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', '1', '-i', out + '.mp4', '-frames:v', '1', '-vf', 'scale=960:-2', '-q:v', '4', out + '.jpg'], check=True)
    print('CLIP', out, os.path.getsize(out + '.mp4') // 1024, 'KB', flush=True)

def bake_maps(o, tgt, rigs, out, size):
    """Bakes the irradiance of each light rig to its own greyscale image (value = (light / limit) ^ (1 / 2.4)), at full and half size."""
    import numpy as np
    from PIL import Image
    from scipy.ndimage import median_filter
    for name, rig, lim in rigs:
        L = rig(); im = bpy.data.images.new(name, size, size, float_buffer=True, alpha=False); tgt.image = im; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; t = time.time()
        bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=6, use_clear=True); a = np.empty(size * size * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(size, size, 4)[::-1, :, :3].mean(-1)
        g = Image.fromarray((np.clip(median_filter(a, 3) / lim, 0, 1) ** (1 / 2.4) * 255 + .5).astype(np.uint8), 'L').convert('RGB'); g.save(f'{out}_{name}.webp', quality=88, method=6); g.resize((size // 2,) * 2, Image.LANCZOS).save(f'{out}_{name}_half.webp', quality=86, method=6)
        print('baked', name, f'{time.time() - t:.0f}s p50 {np.percentile(a, 50):.3f} p99 {np.percentile(a, 99):.2f} over {(a > lim).mean() * 100:.2f}%', os.path.getsize(f'{out}_{name}.webp') // 1024, 'KB', flush=True)
        for l in L: bpy.data.objects.remove(l)
