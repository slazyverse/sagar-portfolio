/** Measures how long the GPU really needs per frame (not just the screen's refresh), and picks a render scale from it.
 *  Every place has its own ceiling, so one heavy scene never leaves the light ones blurry. */
export class Quality {
  constructor(gl, { min = 0.6, max = 2, start = 1, budget = 7.5 }) {
    this.gl = gl.getContext(); this.ext = this.gl.getExtension('EXT_disjoint_timer_query_webgl2'); Object.assign(this, { min, max, scale: start, budget, pending: [], ms: 0, n: 0, wait: 60, ceilings: {}, place: '', lite: 0, raw: 0, before: 0, futile: 0, fixed: false });
  }
  /** Before the site opens: `ms` is what one real frame took at the current scale. Starts this machine near where it will end up. */
  calibrate(ms) {
    this.cost = ms; if (ms > this.budget * 1.6) this.budget = Math.max(this.budget, 12.5); // a modest machine aims for a steady 60 a second, and keeps the rest for the picture
    const fit = (cost) => this.scale * Math.sqrt(this.budget / Math.max(cost, 0.1)); let s = fit(ms);
    if (s < this.min * 1.25) { this.lite = 1; s = fit(ms * 0.62); } if (s < this.min * 0.8) { this.lite = 2; s = fit(ms * 0.45); }
    this.scale = Math.min(this.max, Math.max(this.min, s)); return this.scale;
  }
  /** Tell it where the visitor is; a new place gets a fresh look. */
  at(place) { if (place === this.place) return; this.place = place; this.ms = 0; this.raw = 0; this.n = 0; this.wait = Math.max(this.wait, 30); this.futile = 0; }
  begin() { if (!this.ext || this.pending.length > 3) { this.q = null; return; } this.q = this.gl.createQuery(); this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, this.q); }
  end() { if (this.q) { this.gl.endQuery(this.ext.TIME_ELAPSED_EXT); this.pending.push(this.q); this.q = null; } }
  /** raw: seconds since the last frame. Returns a new scale when it's time to change, otherwise 0. */
  sample(raw, busy) {
    const g = this.gl; let ms = 0;
    while (this.pending.length && g.getQueryParameter(this.pending[0], g.QUERY_RESULT_AVAILABLE)) { const q = this.pending.shift(); if (!g.getParameter(this.ext.GPU_DISJOINT_EXT)) ms = g.getQueryParameter(q, g.QUERY_RESULT) / 1e6; g.deleteQuery(q); }
    // No GPU timer (iPhones, Firefox): judge by frame rate. A smooth frame leaves room to sharpen, a late one asks for less.
    if (!this.ext) { ms = raw > 0 && raw < 0.12 ? (raw > 1 / 50 ? this.budget * 1.7 : this.budget * 0.5) : 0; if (ms) this.raw = this.raw ? this.raw * 0.94 + raw * 0.06 : raw; }
    if (ms > 0 && ms < 120) { this.ms = this.ms ? this.ms * 0.94 + ms * 0.06 : ms; this.n++; }
    if (busy || this.fixed || --this.wait > 0 || this.n < 40) return 0;
    const slow = this.ms > this.budget * 1.3, again = (wait) => { this.wait = wait; this.n = 0; this.ms = 0; };
    // Going lower changed nothing twice running: the screen itself is capped (battery saver), so go back to a sharp picture and stay there.
    if (!this.ext && slow && this.before) { if (this.raw > this.before * 0.93) { if (++this.futile >= 2) { this.fixed = true; this.scale = Math.min(this.max, Math.max(this.scale, this.start ?? 1)); this.lite = Math.min(this.lite, 1); return this.scale; } } else this.futile = 0; }
    this.before = slow ? this.raw : 0;
    // Already as small as it goes and still too slow: the lighter versions of the effects take over (fewer spheres, no lens blur, cheaper reflections).
    if (slow && this.scale <= this.min + 0.01) { if (this.lite < 2) { this.lite++; again(90); } return 0; }
    if (this.ext && this.ms < this.budget * 0.35 && this.lite > 0) { this.lite--; again(240); return 0; }
    const top = Math.min(this.max, this.ceilings[this.place] ?? this.max); let s = this.scale;
    if (slow) { s = Math.max(this.min, s * Math.max(0.72, Math.sqrt(this.budget / this.ms))); this.ceilings[this.place] = Math.max(this.min, s * 1.06); } else if (this.ms < this.budget * 0.62 && s < top) s = Math.min(top, s * 1.2);
    if (Math.abs(s - this.scale) < 0.03) { this.wait = 40; return 0; }
    this.scale = s; again(slow ? 70 : 150); return s;
  }
}
