export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

/** 0..1 to 0..1 for one full turn of the logo: slow while it faces you, quick past its back, so the S never lingers mirrored. */
export const turn = (x) => x - (0.85 * Math.sin(x * Math.PI * 2)) / (Math.PI * 2);
