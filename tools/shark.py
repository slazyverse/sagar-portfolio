"""A great white shark, sculpted as a distance field (smooth, organic joins), painted per vertex and meshed. It swims along +x with y up, like the animals in
blender/animals.py, and the site bends it in the vertex shader. Needs numpy, scipy and scikit-image. python shark.py <out.bin>, then node pack.mjs <out.bin> shark"""
import sys, numpy as np
from skimage.measure import marching_cubes
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree

H = .0042; LO = np.array([-.66, -.27, -.40], np.float32); HI = (.64, .33, .40)
X, Y, Z = np.meshgrid(*[np.arange(LO[i], HI[i], H, dtype=np.float32) for i in range(3)], indexing='ij', copy=False); A = np.abs(Z)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); mix = lambda a, b, t: np.asarray(a) * (1 - t[:, None]) + np.asarray(b) * t[:, None]
def su(a, b, k): t = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - t) + a * t - k * t * (1 - t)
def ell(c, r, P=None): x, y, z = P or (X, Y, Z); q = np.sqrt(((x - c[0]) / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2 + ((z - c[2]) / r[2]) ** 2); return (q - 1) * min(r) * np.clip(q, .6, 1)
def fin(outline, thick, plane='xy', at=None):
    """a thin fin with a drawn outline. outline: points in (along the swim direction, away from the body). at: the fin's own axes for a sideways one: (origin, outward direction)"""
    if plane == 'xy': u, v, w = X, Y, Z
    else: o, out = np.array(at[0], np.float32), np.array(at[1], np.float32); out /= np.linalg.norm(out); n = np.cross([1, 0, 0], out); u = X; v = (Y - o[1]) * out[1] + (A - o[2]) * out[2]; w = (Y - o[1]) * n[1] + (A - o[2]) * n[2]
    P = np.array(outline, np.float32); near = np.abs(w) < .09; uu, vv = u[near], v[near]; d = np.full(uu.shape, 9, np.float32); inside = np.zeros(uu.shape, bool)
    for i in range(len(P)):
        a, b = P[i], P[(i + 1) % len(P)]; e = b - a; t = np.clip(((uu - a[0]) * e[0] + (vv - a[1]) * e[1]) / (e @ e + 1e-9), 0, 1); d = np.minimum(d, np.hypot(uu - a[0] - t * e[0], vv - a[1] - t * e[1])); c = ((a[1] > vv) != (b[1] > vv)) & (uu < (b[0] - a[0]) * (vv - a[1]) / (b[1] - a[1] + 1e-9) + a[0]); inside ^= c
    d = np.where(inside, -d, d); T = thick * np.clip(-d / .045, 0, 1) ** .6 * np.clip(1.25 - np.abs(vv - P[:, 1].min()) / (np.ptp(P[:, 1]) + 1e-6), .25, 1) + .0022; full = np.full(X.shape, 9, np.float32); ww = np.abs(w[near]); full[near] = np.where(d < 0, np.maximum(ww - T, d), np.hypot(np.maximum(d, 0), np.maximum(ww - .002, 0))); return full
def curve(*pts, n=10):
    """a smooth closed outline through points"""
    P = np.array(pts, float); out = []
    for i in range(len(P)):
        a, b, c, d = P[i - 1], P[i], P[(i + 1) % len(P)], P[(i + 2) % len(P)]
        for t in np.linspace(0, 1, n, endpoint=False): out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out

# the body: a heavy torpedo, deepest behind the gills, a blunt cone of a snout, a thin tail stalk with a keel on each side
kx = [-.60, -.52, -.47, -.42, -.34, -.24, -.12, .00, .10, .20, .29, .36, .42, .47, .51, .545, .575, .60]
r_ = lambda v: gaussian_filter(np.interp(X, kx, v), (4, 0, 0)); ry = r_([.010, .021, .023, .029, .047, .076, .105, .124, .130, .127, .115, .098, .080, .062, .046, .031, .016, .003]); rz = r_([.008, .018, .026, .027, .040, .064, .090, .108, .115, .113, .103, .090, .074, .058, .043, .029, .015, .003]); yc = r_([.018, .015, .013, .012, .010, .006, .002, 0, -.002, -.002, .002, .008, .013, .017, .020, .021, .021, .021])
q = np.sqrt(((Y - yc) / ry) ** 2 + (Z / rz) ** 2); body = (q - 1) * np.minimum(ry, rz) * np.clip(q, .6, 1); body = np.maximum(body, np.where(X < 0, -X - .558, X - .592))
jaw = ell((.405, -.034, 0), (.095, .040, .058)); body = su(body, jaw, .030)
mouth = lambda x, a: -.040 - .55 * np.clip(.490 - x, 0, 1) * .10 + 1.9 * np.clip(a - .012, 0, 1) ** 1.25 * .18; line = np.abs(Y - (-.036 - .16 * np.clip(.492 - X, 0, 1))); body += .0060 * np.exp(-(line / .0050) ** 2) * ((X > .345) & (X < .497))                                        # the mouth, slung under the snout
for i, gx in enumerate((.262, .243, .224, .205, .187)): lean = gx - (Y + .01) * .16; body += .0050 * np.exp(-((X - lean) / .0036) ** 2) * ss(.082 - i * .002, .060, np.abs(Y + .005)) * (A > .05)                                                                                      # five gill slits
dorsal = fin(curve((.100, .085), (.055, .165), (-.002, .240), (-.050, .268), (-.056, .245), (-.050, .180), (-.062, .120), (-.090, .085)), .013); second = fin(curve((-.300, .036), (-.322, .064), (-.350, .080), (-.352, .058), (-.366, .030)), .011); anal = fin(curve((-.318, -.020), (-.342, -.052), (-.368, -.064), (-.370, -.044), (-.382, -.014)), .011)
tail = fin(curve((-.490, .010), (-.535, .085), (-.590, .180), (-.632, .238), (-.628, .205), (-.600, .120), (-.578, .045), (-.574, .010), (-.580, -.040), (-.598, -.105), (-.612, -.158), (-.578, -.130), (-.528, -.055)), .010)
pec = fin(curve((.185, -.02), (.130, .070), (.060, .170), (-.005, .245), (-.028, .252), (-.020, .200), (.020, .110), (.050, .030), (.045, -.02)), .013, 'side', ((0, -.058, .080), (0, -.42, .91))); pelvic = fin(curve((-.165, -.01), (-.190, .030), (-.225, .066), (-.228, .040), (-.235, -.01)), .006, 'side', ((0, -.058, .035), (0, -.62, .78)))
keel = ell((-.480, .013, 0), (.075, .0065, .036)); d = body
for f, k in ((dorsal, .026), (second, .010), (anal, .010), (tail, .016), (pec, .028), (pelvic, .012), (keel, .012)): d = su(d, f, k)
eye = ell((.452, .034, .0585), (.0112, .0112, .0085), (X, Y, A)); d = np.minimum(d + .003 * np.exp(-((X - .452) ** 2 + (Y - .034) ** 2) / .017 ** 2) * (A > .03), eye); d += .0022 * np.exp(-(((X - .553) / .005) ** 2 + ((Y - .004) / .0032) ** 2)) * (A > .012)          # eye, and a nostril

d = gaussian_filter(d, .75); v, f, _, _ = marching_cubes(d, 0, spacing=(H,) * 3); v += LO; g = np.stack(np.gradient(d, H), -1); at = lambda a, p: map_coordinates(a, ((p - LO) / H).T, order=1, mode='nearest')
fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); gn = np.stack([at(g[..., i], v[f[:, 0]]) for i in range(3)], -1)
if (fn * gn).sum(1).mean() < 0: f = f[:, ::-1]
n = np.stack([at(g[..., i], v) for i in range(3)], -1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; ao = np.zeros(len(v))
for k, s in enumerate((.012, .03, .06)): ao += np.clip(s - at(d, v + n * s), 0, s) / s * .8 ** k
ao = np.clip(1 - ao * .34, .22, 1)

# paint: slate above, white below, and the ragged line between them that gives the animal its name
rng = np.random.default_rng(5); x, y, z = v.T; a = np.abs(z); noise = lambda s: sum(np.sin(x * fx * s + z * fz * s + p) * w for fx, fz, p, w in ((37, 11, 1, .5), (71, -23, 2.2, .3), (133, 41, .4, .2), (211, 17, 3, .15)))
edge = y - (-.020 + .014 * noise(1) * .55 + .030 * ss(.30, .50, x) - .012 * ss(-.20, -.45, x)); top = mix((.150, .170, .185), (.070, .084, .098), ss(.01, .11, y)); col = mix((.70, .71, .69), top, ss(-.0075, .0075, edge))
seeds = v[rng.choice(len(v), 1400, replace=False)]; cell = cKDTree(seeds).query(v)[1]; col *= (.90 + .20 * ((cell * 7.31) % 1))[:, None]; col *= (1 + .05 * noise(3.1))[:, None]
out = ss(.095, .135, a - .25 * np.clip(-.035 - y, 0, 1)) * (y < -.020) * (x < .20) * (x > -.06); up = ss(-.25, .25, n[:, 1]); wing = mix(mix((.70, .71, .69), (.060, .066, .074), ss(.255, .315, a)), mix((.140, .160, .175), (.085, .10, .115), ss(.15, .30, a)), up); col = col * (1 - out[:, None]) + wing * out[:, None]                    # pectorals: dark above, white below with black tips
vert = ((y > .135) | (x < -.515)); col = np.where(vert[:, None], mix((.120, .138, .152), (.080, .094, .108), ss(.13, .26, np.abs(y))), col)
gill = np.zeros(len(v))
for i, gx in enumerate((.262, .243, .224, .205, .187)): gill = np.maximum(gill, np.exp(-((x - (gx - (y + .01) * .16)) / .0042) ** 2) * ss(.082 - i * .002, .060, np.abs(y + .005)) * (a > .05))
col = mix(col, (.030, .030, .034), gill * .80); lip = np.exp(-((y - (-.036 - .16 * np.clip(.492 - x, 0, 1))) / .0050) ** 2) * ((x > .345) & (x < .497)); col = mix(col, (.050, .032, .034), lip * .85); ey = np.linalg.norm(v - np.stack([np.full_like(x, .452), np.full_like(x, .034), np.sign(z) * .0585], -1), axis=1) < .0135; col[ey] = (.003, .003, .004); nos = np.exp(-(((x - .553) / .006) ** 2 + ((y - .004) / .004) ** 2)) * (a > .010); col = mix(col, (.02, .02, .022), nos * .9)
col = np.clip(col, 0, 1) * ao[:, None]; gloss = np.where(ey, 1., np.where(col.mean(1) > .3, .42, .58))
with open(sys.argv[1], 'wb') as o: np.array([len(v), len(f) * 3], np.uint32).tofile(o); v.astype(np.float32).tofile(o); n.astype(np.float32).tofile(o); np.concatenate([col, gloss[:, None]], 1).astype(np.float32).tofile(o); f.astype(np.uint32).tofile(o)
print(len(v), 'points', len(f), 'triangles')
