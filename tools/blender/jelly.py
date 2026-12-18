"""Translucent jellyfish, one swimming stroke, rendered on black and packed into a sprite sheet (used additively)."""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from kit import *
import numpy as np, random
from PIL import Image
W, H, COLS, ROWS = 320, 576, 8, 5; F = COLS * ROWS; TAU = math.tau
s = reset(W, H, samples=160, exposure=.35, look='AgX - Base Contrast'); s.cycles.transparent_max_bounces = 48; s.world.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1)

def membrane(name, tint, lo, hi, gloss=.30, power=2.2, streak=0):
    """thin living tissue: see-through face on, milky edge on, with a wet sheen"""
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.remove(t.nodes['Principled BSDF'])
    lw = node(t, 'ShaderNodeLayerWeight', {'Blend': .5}); pw = node(t, 'ShaderNodeMath', {0: lw.outputs['Facing'], 1: power}, operation='POWER'); mr = node(t, 'ShaderNodeMapRange', {'Value': pw.outputs[0], 'To Min': lo, 'To Max': hi}); fac = mr.outputs[0]
    uv = node(t, 'ShaderNodeAttribute', attribute_name='jelly'); sp = node(t, 'ShaderNodeSeparateXYZ', {0: uv.outputs['Vector']})
    nz = node(t, 'ShaderNodeTexNoise', {'Vector': uv.outputs['Vector'], 'Scale': 7, 'Detail': 8}); ad = node(t, 'ShaderNodeMath', {0: fac, 1: node(t, 'ShaderNodeMapRange', {'Value': nz.outputs[0], 'From Min': .3, 'From Max': .75, 'To Min': .55, 'To Max': 1.5}).outputs[0]}, operation='MULTIPLY'); fac = ad.outputs[0]
    if streak:
        w = node(t, 'ShaderNodeMath', {0: sp.outputs[0], 1: streak}, operation='MULTIPLY'); sn = node(t, 'ShaderNodeMath', {0: w.outputs[0]}, operation='COSINE'); pp = node(t, 'ShaderNodeMath', {0: node(t, 'ShaderNodeMath', {0: sn.outputs[0]}, operation='ABSOLUTE').outputs[0], 1: 26}, operation='POWER'); fac = node(t, 'ShaderNodeMath', {0: pp.outputs[0], 1: .16, 2: fac}, operation='MULTIPLY_ADD').outputs[0]
    tl = node(t, 'ShaderNodeBsdfTranslucent', {'Color': (*tint, 1)}); df = node(t, 'ShaderNodeBsdfDiffuse', {'Color': (*tint, 1)}); body = node(t, 'ShaderNodeMixShader', {0: .35, 1: tl.outputs[0], 2: df.outputs[0]}); tr = node(t, 'ShaderNodeBsdfTransparent'); mx = node(t, 'ShaderNodeMixShader', {0: fac, 1: tr.outputs[0], 2: body.outputs[0]})
    gl = node(t, 'ShaderNodeBsdfGlossy', {'Roughness': gloss}); fr = node(t, 'ShaderNodeFresnel', {'IOR': 1.045}); t.links.new(node(t, 'ShaderNodeMixShader', {0: fr.outputs[0], 1: mx.outputs[0], 2: gl.outputs[0]}).outputs[0], t.nodes['Material Output'].inputs[0]); return m

M = dict(bell=membrane('bell', (.60, .82, 1), .05, .86, streak=16, power=1.7), under=membrane('under', (.78, .70, 1), .05, .42, power=1.2), organ=membrane('organ', (1, .62, .72), .30, .9, power=.8), arm=membrane('arm', (.86, .84, 1), .10, .72, power=1), tent=membrane('tent', (.72, .88, 1), .22, .75, power=.8))
area((-2.2, 2.8, 4.6), (0, 0, 0), 2.6, 760, (.78, .92, 1)); area((3, 1.6, 1.2), (0, 0, -.4), 1.2, 300, (.45, .70, 1), 4); area((-3, .4, -1.6), (0, 0, -1.4), 1, 190, (.80, .55, 1), 4); area((0, -4, 3), (0, 0, 0), 3, 60, (.6, .8, 1))
camera((0, -9.2, .35), (0, 0, -1.02), lens=68)
objs = []
def grid(name, f, nu, nv, material, close=True):
    u = np.linspace(0, 1, nu, endpoint=not close); v = np.linspace(0, 1, nv); U, V = np.meshgrid(u, v, indexing='ij'); p, q = f(U, V); n = nu
    fc = [(i * nv + j, ((i + 1) % n) * nv + j, ((i + 1) % n) * nv + j + 1, i * nv + j + 1) for i in range(n if close else n - 1) for j in range(nv - 1)]
    o = mesh(name, p.reshape(-1, 3).tolist(), fc, material=material); a = o.data.attributes.new('jelly', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', q.reshape(-1, 3).astype(np.float32).ravel()); objs.append(o)
rng = np.random.default_rng(7); tp = [(i / 46 * TAU + rng.uniform(-.05, .05), rng.uniform(1.5, 2.9), rng.uniform(0, TAU), rng.uniform(.08, .26)) for i in range(46)]; ap = [(i / 4 * TAU + .4, rng.uniform(1.7, 2.2), rng.uniform(0, TAU)) for i in range(4)]
def pulse(t): t = t % 1; return np.where(t < .34, np.sin(np.clip(t / .34, 0, 1) * np.pi / 2) ** 2, np.cos(np.clip((t - .34) / .66, 0, 1) * np.pi / 2) ** 2)

def build(t):
    for o in objs: me = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
    objs.clear(); c = pulse(t)
    def prof(v, inner=0):                                                   # v 0 at the crown, 1 at the rim
        cc = pulse(t - .10 * v); a = v * (math.pi * .5) * (1.02 + .20 * cc); r = np.sin(a) * (1.02 - .24 * cc * v ** 1.5) * (1 - inner * .05); z = np.cos(a) * (.80 + .13 * cc) - inner * (.10 + .20 * (1 - v)); return r, z
    def bell(U, V, inner=0):
        a = U * TAU; r, z = prof(V, inner); e = V ** 5; lob = 1 + .030 * e * np.abs(np.sin(a * 8)) ** .7 + .012 * V ** 3 * np.sin(a * 5 + 1); z = z - .06 * e * np.abs(np.sin(a * 8)) ** .7; return np.stack([np.cos(a) * r * lob, np.sin(a) * r * lob, z], -1), np.stack([a, V, np.full_like(a, inner)], -1)
    grid('bell', lambda U, V: bell(U, V), 224, 60, M['bell']); grid('under', lambda U, V: bell(U, V * .93, 1), 160, 40, M['under'])
    for k in range(4):                                                      # horseshoe organs under the crown
        def org(U, V, k=k): b = (U - .5) * 4.6; w = V * TAU; q = .155 + .048 * np.cos(w) * (1 + .25 * np.sin(b * 9)); x = .33 + q * np.cos(b); y = q * np.sin(b); ca, sa = math.cos(k * TAU / 4 + .4), math.sin(k * TAU / 4 + .4); return np.stack([x * ca - y * sa, x * sa + y * ca, .50 + .05 * c + .035 * np.sin(w) - x * .10], -1), np.stack([b, w, np.full_like(b, 3.)], -1)
        grid('organ', org, 60, 12, M['organ'], close=False)
    for a0, L, ph in ap:                                                    # frilled oral arms
        def arm(U, V, a0=a0, L=L, ph=ph):
            lag = pulse(t - .12 - .42 * V); w = (U - .5) * 2; fr = (.04 + .16 * np.sin(np.clip(V * 1.15, 0, 1) * np.pi) ** .7) * (1 - .55 * V); ruf = np.sin(V * 46 + ph + w * 2) * .34 * np.abs(w) ** 1.5 + np.sin(V * 93 + ph * 2) * .13 * np.abs(w) ** 2
            r0 = .13 + .05 * np.sin(V * 5 + TAU * (t - V * .8) + ph) + .05 * V; sw = .13 * V * np.sin(TAU * (t - V * .9) + ph); x = r0 + fr * ruf; y = fr * w + sw; z = .42 - V * L * (1 + .05 * lag) + .04 * lag; ca, sa = np.cos(a0 + V * 1.1), np.sin(a0 + V * 1.1); return np.stack([x * ca - y * sa, x * sa + y * ca, z], -1), np.stack([w * 3, V * 12, np.full_like(w, ph)], -1)
        grid('arm', arm, 26, 220, M['arm'], close=False)
    for a0, L, ph, sway in tp:                                              # fine tentacles trailing from the rim
        def ten(U, V, a0=a0, L=L, ph=ph, sway=sway):
            r, z = prof(np.ones(1)); lag = pulse(t - .08 - .5 * V); w = U * TAU; rr = .0062 * (1 - .75 * V) * (1 + .35 * np.sin(V * 210)); R = r[0] * (1 - .26 * V ** .6 + .10 * (1 - lag) * V); st = np.sin(TAU * (t * 1 - V * 1.15) + ph) * sway * V + np.sin(V * 13 + ph) * .022 * V; ca, sa = math.cos(a0), math.sin(a0); x = R * ca - st * sa; y = R * sa + st * ca; return np.stack([x + np.cos(w) * rr, y + np.sin(w) * rr, z[0] - .04 - V * L * (.96 + .05 * lag)], -1), np.stack([w, V * 30, np.full_like(w, ph)], -1)
        grid('tent', ten, 6, 120, M['tent'])
out, tmp = sys.argv[1], sys.argv[1] + '/jelly_frames'; os.makedirs(tmp, exist_ok=True); only = len(sys.argv) > 2
for f in ([6] if only else range(F)): build(f / F); still(f'{tmp}/{f:03d}.png')
if not only:
    A = Image.new('RGB', (W * COLS, H * ROWS))
    for f in range(F): A.paste(Image.open(f'{tmp}/{f:03d}.png').convert('RGB'), (f % COLS * W, f // COLS * H))
    A.save(f'{out}/jelly.webp', quality=86, method=6); print('jelly', os.path.getsize(f'{out}/jelly.webp') // 1024, 'KB', A.size)
