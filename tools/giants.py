"""The giants of the open water: six real sharks and a humpback whale, sculpted as distance fields (smooth, organic joins) and meshed. All swim along +x with y up and
are 1.2 long; the site bends them in the vertex shader and paints their skin in the fragment shader, so patterns stay sharp however close they come.
What each point carries in its colour: r how open to the light it is (folds and gills are dark), g dark side or pale side (0 back, 1 belly, .5 let the skin decide),
b what it is (0 skin, .5 the inside of the mouth, 1 a tooth), a how wet it looks. Eyes are drawn by the shader, from the place printed at the end.
Needs numpy, scipy and scikit-image. python giants.py <name> <out.bin>, then node pack.mjs <out.bin> <name>"""
import sys, numpy as np
from skimage.measure import marching_cubes
from scipy.ndimage import gaussian_filter, map_coordinates

NAME = sys.argv[1]; WHALE = NAME == 'whale'; rng = np.random.default_rng(5)
SPEC = {  # girth, length of the body as a share of the whole, snout, fins
    'white': dict(girth=1.04), 'tiger': dict(girth=.94), 'mako': dict(girth=.80), 'hammer': dict(girth=.82), 'thresher': dict(girth=1.10, share=.60), 'blacktip': dict(girth=.84), 'whale': dict(girth=1.0) }[NAME]
L = SPEC.get('share', 1); G = SPEC['girth']; H = .0040 if WHALE else .0036
LO, HI = (np.array(a, np.float32) for a in {'whale': ((-.68, -.34, -.56), (.64, .26, .56)), 'thresher': ((-.68, -.24, -.30), (.64, .34, .30)), 'hammer': ((-.70, -.24, -.33), (.64, .34, .33))}.get(NAME, ((-.70, -.27, -.40), (.64, .34, .40))))
wx, wy, wz = np.meshgrid(*[np.arange(LO[i], HI[i], H, dtype=np.float32) for i in range(3)], indexing='ij', copy=False)
X, Y, Z = .6 - (.6 - wx) / L, wy / L, wz / L; A = np.abs(Z)  # the body's own measure; a thresher's body is short, the rest is tail
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def su(a, b, k): t = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - t) + a * t - k * t * (1 - t)
def ell(c, r, P=None): x, y, z = P or (X, Y, Z); q = np.sqrt(((x - c[0]) / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2 + ((z - c[2]) / r[2]) ** 2); return (q - 1) * min(r) * np.clip(q, .6, 1)
def curve(*pts, n=10):
    P = np.array(pts, float); out = []
    for i in range(len(P)):
        a, b, c, d = P[i - 1], P[i], P[(i + 1) % len(P)], P[(i + 2) % len(P)]
        for t in np.linspace(0, 1, n, endpoint=False): out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out)
def fin(P, thick, side=None, axes=None, edge=.045):
    """a fin with a drawn outline P: points in (along the swim direction, away from the body). side: (origin, outward direction) for one that reaches sideways, mirrored"""
    x, y, z = axes or (X, Y, Z); P = np.array(P, np.float32)
    if side is None: u, v, w = x, y, z
    else: o, out = np.array(side[0], np.float32), np.array(side[1], np.float32); out /= np.linalg.norm(out); n = np.cross([1, 0, 0], out); a = np.abs(z); u = x; v = (y - o[1]) * out[1] + (a - o[2]) * out[2]; w = (y - o[1]) * n[1] + (a - o[2]) * n[2]
    near = (np.abs(w) < .07) & (u > P[:, 0].min() - .05) & (u < P[:, 0].max() + .05) & (v > P[:, 1].min() - .05) & (v < P[:, 1].max() + .05); uu, vv = u[near], v[near]; d = np.full(uu.shape, 9, np.float32); inside = np.zeros(uu.shape, bool)
    for i in range(len(P)):
        a, b = P[i], P[(i + 1) % len(P)]; e = b - a; t = np.clip(((uu - a[0]) * e[0] + (vv - a[1]) * e[1]) / (e @ e + 1e-9), 0, 1); d = np.minimum(d, np.hypot(uu - a[0] - t * e[0], vv - a[1] - t * e[1])); inside ^= ((a[1] > vv) != (b[1] > vv)) & (uu < (b[0] - a[0]) * (vv - a[1]) / (b[1] - a[1] + 1e-9) + a[0])
    d = np.where(inside, -d, d); T = thick * np.clip(-d / edge, 0, 1) ** .6 * np.clip(1.2 - (vv - P[:, 1].min()) / (np.ptp(P[:, 1]) + 1e-6), .28, 1) + .0030; ww = np.abs(w[near]); full = np.full(X.shape, 9, np.float32); full[near] = np.where(d < 0, np.maximum(ww - T, d), np.hypot(np.maximum(d, 0), np.maximum(ww - .0028, 0))); return full
def body(kx, ry, rz, yc, cut=(-.558, .592)):
    f = lambda v: gaussian_filter(np.interp(X, kx, v), (4, 0, 0)); ry, rz, yc = f(ry), f(rz), f(yc); q = np.sqrt(((Y - yc) / ry) ** 2 + (Z / rz) ** 2); return np.maximum((q - 1) * np.minimum(ry, rz) * np.clip(q, .6, 1), np.where(X < 0, cut[0] - X, X - cut[1])), ry, rz, yc
at = lambda a, p: map_coordinates(a, ((p - LO) / H).T, order=1, mode='nearest')
sc = lambda P, sx=1, sy=1, at=(0, 0): [(at[0] + (x - at[0]) * sx, at[1] + (y - at[1]) * sy) for x, y in P]

teeth, eyes, gill, flesh = [], [], np.zeros(X.shape, np.float32), None; pale = np.full(X.shape, .5, np.float32)  # pale: which side a fin's skin belongs to
if not WHALE:
    kx = [-.60, -.52, -.47, -.42, -.34, -.24, -.12, .00, .10, .20, .29, .36, .42, .47, .51, .545, .575, .60]
    ry = np.array([.010, .021, .023, .029, .047, .076, .105, .124, .130, .127, .115, .098, .080, .062, .046, .031, .016, .003]); rz = np.array([.008, .018, .026, .027, .040, .064, .090, .108, .115, .113, .103, .090, .074, .058, .043, .029, .015, .003]); yc = np.array([.018, .015, .013, .012, .010, .006, .002, 0, -.002, -.002, .002, .008, .013, .017, .020, .021, .021, .021])
    fat = np.interp(kx, [.30, .50], [G, (G + 1) / 2]); ry, rz = ry * fat, rz * fat; cut = (-.558, .592)
    if NAME == 'tiger': ry[12:] = [.074, .059, .048, .037, .025, .004]; rz[12:] = [.082, .073, .064, .052, .036, .004]; ry[:5] *= .85
    if NAME == 'mako': ry[12:] = [.066, .050, .036, .023, .012, .003]; rz[12:] = [.058, .044, .031, .020, .011, .003]; rz[1:4] = [.020, .034, .034]
    if NAME == 'blacktip': ry[13:] = [.052, .045, .036, .024, .003]; rz[12:] = [.070, .062, .054, .042, .027, .003]; ry[:5] *= .8
    if NAME == 'hammer': ry[13:] = [.044, .034, .026, .018, .003]; rz[12:] = [.062, .052, .044, .036, .024, .003]; ry[:5] *= .85; cut = (-.558, .565)
    if NAME == 'thresher': ry[13:] = [.066, .052, .037, .021, .003]; rz[12:] = [.076, .061, .047, .033, .019, .003]; ry[:5] = [.020, .026, .030, .040, .058]
    d, RY, RZ, YC = body(kx, ry, rz, yc, cut)
    if NAME == 'hammer': # the head spread into a wing, swept back a little, its front edge scalloped, an eye at each end
        lob = .0075 * np.cos(Z * 46) * (A < .17); d = su(d, ell((.532, .012, 0), (.046, .0235, .208), (X + 1.15 * Z ** 2 + lob * (X > .5), Y, Z)), .030)
    mx, front, jr = {'hammer': (.418, .474, (.062, .030, .046)), 'mako': (.368, .466, (.084, .036, .046)), 'tiger': (.385, .497, (.088, .042, .066)), 'blacktip': (.402, .490, (.070, .031, .050)), 'thresher': (.422, .492, (.060, .032, .044))}.get(NAME, (.350, .476, (.098, .046, .060)))
    my = {'hammer': -.020, 'mako': -.030, 'tiger': -.036, 'blacktip': -.024, 'thresher': -.030}.get(NAME, -.036); slope = {'mako': .13, 'tiger': .10}.get(NAME, .16); d = su(d, ell((front - jr[0] * .97, my - .006, 0), jr), .034); lipy = lambda x: my - slope * np.clip(front - x, 0, 1)
    gap = {'white': .0092, 'mako': .0092, 'tiger': .0076, 'thresher': .0052, 'hammer': .0056, 'blacktip': .0058}[NAME]
    for i in range(5): # gills
        gx = .262 - i * .0185; h = (.066 - abs(i - 1.2) * .0045) * G; yy = Y + .012; lean = gx - yy * .15 + 1.5 * yy ** 2; lip = ss(h, h * .70, np.abs(yy)) * (A > .04); d += (.0080 * np.exp(-((X - lean) / .0032) ** 2) - .0024 * np.exp(-((X - lean - .0070) / .0042) ** 2)) * lip; gill = np.maximum(gill, np.exp(-((X - lean) / .0042) ** 2) * lip)
    top = [(.100, .085), (.055, .165), (-.002, .240), (-.050, .268), (-.056, .245), (-.050, .180), (-.062, .120), (-.090, .085)]; hetero = [(-.450, .016), (-.505, .072), (-.570, .160), (-.635, .252), (-.655, .268), (-.654, .238), (-.632, .216), (-.602, .150), (-.568, .072), (-.550, .014), (-.560, -.036), (-.584, -.090), (-.574, -.102), (-.528, -.070), (-.480, -.014)]
    dors = {'white': (top, 1, 1), 'tiger': (top, .95, .80), 'mako': (top, .82, .86), 'hammer': ([(.115, .070), (.080, .165), (.030, .255), (-.020, .312), (-.036, .300), (-.030, .225), (-.026, .150), (-.045, .070)], 1, 1), 'thresher': (top, .80, .78), 'blacktip': (top, .88, .86)}[NAME]; D = curve(*sc(dors[0], dors[1], dors[2], (0, .085)))
    fins = [(fin(D, .013), .024, 0.)]; fins.append((fin(curve(*sc([(-.292, .030), (-.316, .066), (-.350, .084), (-.353, .060), (-.370, .026)], *((1.25, 1.2) if NAME in ('blacktip', 'tiger') else (1, 1)), (-.33, .03))), .010), .010, 0.)); fins.append((fin(curve((-.312, -.018), (-.340, -.056), (-.370, -.070), (-.372, -.046), (-.386, -.012)), .010), .010, 1.))
    pecs = [(.185, -.02), (.130, .070), (.060, .170), (-.005, .245), (-.028, .252), (-.020, .200), (.020, .110), (.050, .030), (.045, -.02)]; ps = {'mako': (.85, .84), 'tiger': (.95, .86), 'hammer': (.80, .66), 'thresher': (.90, 1.16), 'blacktip': (.85, .80)}.get(NAME, (1, 1)); pec = fin(curve(*sc(pecs, *ps, (.10, -.02))), .013, ((0, -.058 * G, .080 * G), (0, -.42, .91))); fins.append((pec, .026, .5))
    fins.append((fin(curve((-.160, -.012), (-.186, .034), (-.224, .074), (-.229, .046), (-.238, -.012)), .009, ((0, -.056 * G, .034), (0, -.62, .78))), .012, 1.)); fins.append((ell((-.480, .013, 0), (.075, .0065, {'mako': .046, 'white': .038}.get(NAME, .024))), .012, .5))
    if NAME in ('white', 'mako'): tail = fin(curve((-.490, .010), (-.535, .085), (-.590, .180), (-.632, .238), (-.628, .205), (-.600, .120), (-.578, .045), (-.574, .010), (-.580, -.040), (-.598, -.105), (-.612, -.158), (-.578, -.130), (-.528, -.055)), .011)
    elif NAME == 'thresher': tail = fin(curve((-.050, .000), (-.110, .060), (-.200, .135), (-.330, .200), (-.480, .236), (-.615, .226), (-.650, .214), (-.610, .206), (-.470, .200), (-.330, .150), (-.215, .080), (-.150, .010), (-.150, -.040), (-.165, -.082), (-.150, -.086), (-.105, -.050)), .010, axes=(wx, wy, wz), edge=.03) / L
    else: tail = fin(curve(*hetero), .010)
    fins.append((tail, .014, 0.)); own = d.copy()
    for f, k, p in fins: pale = np.where((f < own) & (p != .5), p, pale); own = np.minimum(own, f); d = su(d, f, k)
    ex, ey, er = {'white': (.452, .034, .0112), 'tiger': (.478, .034, .0110), 'mako': (.470, .032, .0130), 'thresher': (.500, .040, .0185), 'blacktip': (.478, .030, .0100), 'hammer': (None, .014, .0125)}[NAME]
    if ex is None: ex, ez = .532 - 1.15 * .197 ** 2, .2035
    else: probe = np.linspace(.01, .14, 400); pts = np.stack([np.full(400, .6 - (.6 - ex) * L), np.full(400, ey * L), probe * L], 1); ez = probe[np.argmax(at(d, pts.astype(np.float32)) > 0)] - er * .42
    eye = ell((ex, ey, ez), (er, er, er * .80), (X, Y, A)); d = np.minimum(d + .0035 * np.exp(-((X - ex) ** 2 + (Y - ey) ** 2 + (A - ez) ** 2) / (er * 1.5) ** 2), eye); eyes = (ex, ey, ez, er)
    if NAME != 'hammer': nx = {'white': .553, 'mako': .552, 'tiger': .560, 'thresher': .556, 'blacktip': .560}[NAME]; d += .0028 * np.exp(-(((X - nx) / .0060) ** 2 + ((Y - .003) / .0036) ** 2)) * (A > .010)
    solid = d.copy(); slab = np.maximum(np.abs(Y - lipy(X)) - gap * ss(mx, mx + .06, X), mx - X); d = np.maximum(d, -slab); flesh = solid
else:
    kx = [-.60, -.50, -.44, -.36, -.26, -.14, -.02, .10, .20, .30, .38, .45, .51, .555, .585, .60]
    d, RY, RZ, YC = body(kx, [.014, .024, .032, .046, .070, .100, .124, .136, .134, .122, .104, .084, .062, .042, .022, .004], [.010, .018, .024, .036, .058, .088, .116, .130, .130, .122, .108, .092, .072, .050, .027, .004], [.030, .026, .022, .018, .012, .004, -.004, -.012, -.016, -.016, -.012, -.006, -.001, .002, .004, .004], (-.555, .594))
    jawy = lambda x: .012 - .30 * np.clip(.42 - x, 0, 1) ** 1.35 - .02 * np.clip(x - .42, 0, 1); lower = ell((.36, -.052, 0), (.225, .078, .112)); d = su(d, lower, .040)                                                       # the great pouch under the jaw
    line = np.abs(Y - jawy(X)); d += .0065 * np.exp(-(line / .0050) ** 2) * (X > .20) * (X < .592); gill = np.exp(-(line / .0055) ** 2) * (X > .20) * (X < .592) * .75
    ang = np.arctan2(A, -(Y + .010)); pleat = ss(1.30, 1.02, ang) * ss(-.03, .06, X) * ss(.575, .52, X) * (Y < jawy(X) - .006); g_ = .5 - .5 * np.cos(ang * 30); d += .0062 * pleat * g_ ** 3; gill = np.maximum(gill, pleat * g_ ** 4 * .62)  # throat pleats
    knobs = [(x, z) for x in np.linspace(.30, .565, 9) for z in (0, .038 + .05 * (.6 - x))] + [(x, .070 + .07 * (.58 - x)) for x in np.linspace(.33, .53, 8)]
    for x, z in knobs: # the bumps on its snout and chin, each with a single hair in it
        i = int((x - LO[0]) / H); prof = d[i, :, int((z - LO[2]) / H)]; ys = np.where(prof < 0)[0]
        if len(ys): d = su(d, ell((x, LO[1] + ys[-1] * H, z), (.0085, .0070, .0085), (X, Y, A)), .006)
    for x in np.linspace(.34, .56, 8):
        i = int((x - LO[0]) / H); j = int((jawy(x) - .020 - LO[1]) / H); zs = np.where(d[i, j, :] < 0)[0]
        if len(zs): d = su(d, ell((x, jawy(x) - .020, LO[2] + zs[-1] * H), (.0085, .0080, .0065), (X, Y, A)), .006)
    d = su(d, fin(curve((-.130, .070), (-.180, .108), (-.232, .136), (-.246, .122), (-.262, .060)), .013), .030); hump = ell((-.17, .078, 0), (.10, .022, .030)); d = su(d, hump, .030)
    s = np.linspace(0, 1, 26); lead = np.stack([.235 - .335 * s ** 1.25 + .010 * np.cos(s * 48) * ss(.08, .2, s) * ss(1, .9, s), -.02 + .435 * s], 1); trail = np.stack([.115 - .235 * s ** .95 + .004 * np.cos(s * 60) * ss(.3, .5, s), -.02 + .435 * s], 1)[::-1]; flip = fin(np.concatenate([lead, trail]), .017, ((0, -.070, .096), (0, -.40, .92)), edge=.035)       # the long knobbled flippers
    t = np.linspace(0, 1, 22); fl = np.concatenate([np.stack([-.480 - .150 * t ** 1.5, .235 * t], 1), np.stack([-.630 + .075 * (1 - t[::-1]) ** .8 + .005 * np.cos(t * 40), .235 * t[::-1]], 1)[1:]]); fluke = fin(fl, .010, ((0, .030, 0), (0, .10, 1)), edge=.03)
    own = d.copy(); pale = np.where(flip < own, .5, pale); own = np.minimum(own, flip); pale = np.where(fluke < own, .5, pale); d = su(su(d, flip, .034), fluke, .020)
    ex, ez = .262, 0; ey = -.042; probe = np.linspace(.02, .16, 400); ez = probe[np.argmax(at(d, np.stack([np.full(400, ex), np.full(400, ey), probe], 1).astype(np.float32)) > 0)] - .003; lid = ell((ex, ey + .001, ez), (.018, .014, .009), (X, Y, A)); d = su(d, lid, .010); d = np.minimum(d, ell((ex, ey, ez + .006), (.0078, .0070, .0058), (X, Y, A))); eyes = (ex, ey, ez + .006, .0085)
    for z in (.011,): d += .006 * np.exp(-(((X - .285) / .016) ** 2 + ((A - z - (X - .285) * -.25) / .0045) ** 2)) * (Y > .06)                                                                                                             # the blowholes

d = gaussian_filter(d * L, .7); v, f, _, _ = marching_cubes(d, 0, spacing=(H,) * 3); v += LO; g = np.stack(np.gradient(d, H), -1)
fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); gn = np.stack([at(g[..., i], v[f[:, 0]]) for i in range(3)], -1)
if (fn * gn).sum(1).mean() < 0: f = f[:, ::-1]
n = np.stack([at(g[..., i], v) for i in range(3)], -1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; ao = np.zeros(len(v))
for k, s in enumerate((.010, .024, .055)): ao += np.clip(s - at(d, v + n * s), 0, s) / s * .8 ** k
ao = np.clip(1 - ao * .36, .16, 1) * (1 - .82 * np.clip(at(gill, v), 0, 1)); c = np.stack([.6 - (.6 - v[:, 0]) / L, v[:, 1] / L, np.abs(v[:, 2]) / L], 1); e = eyes; r = np.linalg.norm(c - np.array(e[:3]), axis=1); iseye = r < e[3] * 1.12
what = np.zeros(len(v)); side = at(pale, v); lock = iseye.astype(np.uint8)
if flesh is not None: inside = (at(flesh * L, v) < -.0045) & (np.abs(c[:, 1] - lipy(c[:, 0])) < gap + .006) & (c[:, 0] > mx - .004); what = np.where(inside & ~iseye, .5, what); ao = np.where(inside, ao * .8, ao)
gloss = np.where(iseye, 1., np.where(what > .3, .8, .5)); col = np.stack([np.where(iseye, 1, ao), side, what, gloss], 1)

if not WHALE: # teeth, along the line of the lower jaw: the upper row hangs, the lower row stands
    big = {'white': 1.0, 'tiger': .85, 'mako': .95, 'hammer': .55, 'thresher': .5, 'blacktip': .55}[NAME]; tv, tn, tf = [], [], []; cx = mx + .028
    for up in (1, -1):
        count = {'white': 21, 'tiger': 23, 'mako': 21}.get(NAME, 19); y0 = lambda x: lipy(x) + up * (gap * ss(mx, mx + .06, x) + .0010)
        for i in range(count):
            a = np.linspace(-1.42, 1.42, count)[i] + (0 if up > 0 else .03); rr = np.linspace(.004, .2, 300); px = cx + np.cos(a) * rr; pz = np.sin(a) * rr; P = np.stack([.6 - (.6 - px) * L, (lipy(px) - gap - .004) * L, pz * L], 1).astype(np.float32); k = np.argmax(at(flesh, P) > -.0035); bx, bz = px[k], pz[k]
            if bx < mx + .012 or k == 0: continue
            size = big * (1 - .45 * abs(a) / 1.42) * (.94 + .12 * rng.random()); h_, w_ = .0165 * size * (1 if up > 0 else .80), .0052 * size * (1 if up > 0 else .72); o = np.array([np.cos(a), 0, np.sin(a)]); t_ = np.array([-np.sin(a), 0, np.cos(a)]); b0 = np.array([bx, y0(bx), bz]); tip = b0 + np.array([0, -up * h_, 0]) - o * .0022 * (1 if up > 0 else -.3); Q = [b0 - t_ * w_, b0 + t_ * w_, b0 + o * .0022, b0 - o * .0022, tip]
            for tri in ((0, 2, 4), (2, 1, 4), (1, 3, 4), (3, 0, 4)):
                q = [Q[j] for j in tri]; m = np.cross(q[1] - q[0], q[2] - q[0]); m /= np.linalg.norm(m) + 1e-9; mid = sum(q) / 3 - (b0 + tip) / 2
                if m @ mid < 0: q = [q[0], q[2], q[1]]; m = -m
                base = len(tv); tv += q; tn += [m * .5 + o * .5] * 3; tf.append((base, base + 1, base + 2))
    if tv: tv = np.array(tv); tv = np.stack([.6 - (.6 - tv[:, 0]) * L, tv[:, 1] * L, tv[:, 2] * L], 1); f = np.concatenate([f, np.array(tf) + len(v)]); v = np.concatenate([v, tv]); n = np.concatenate([n, tn]); col = np.concatenate([col, np.tile([.95, .5, 1., .9], (len(tv), 1))]); lock = np.concatenate([lock, np.ones(len(tv), np.uint8)])
with open(sys.argv[2], 'wb') as o: np.array([len(v), len(f) * 3], np.uint32).tofile(o); v.astype(np.float32).tofile(o); n.astype(np.float32).tofile(o); col.astype(np.float32).tofile(o); f.astype(np.uint32).tofile(o); lock.astype(np.uint32).tofile(o)
print(f"{NAME}: eye [{.6 - (.6 - eyes[0]) * L:.4f}, {eyes[1] * L:.4f}, {eyes[2] * L:.4f}, {eyes[3] * L:.4f}]  {len(v)} points, {len(f)} triangles")
