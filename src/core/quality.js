/** Measures how long the GPU really needs per frame (not just the screen's refresh), and picks a render scale from it. */
export class Quality {
  constructor(gl, { min = 0.6, max = 2, start = 1, budget = 7.5 }) {
    this.gl = gl.getContext(); this.ext = this.gl.getExtension('EXT_disjoint_timer_query_webgl2'); Object.assign(this, { min, max, scale: start, budget, pending: [], ms: 0, n: 0, wait: 90, ceiling: max, lite: 0 });
  }
  begin() { if (!this.ext || this.pending.length > 3) { this.q = null; return; } this.q = this.gl.createQuery(); this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, this.q); }
  end() { if (this.q) { this.gl.endQuery(this.ext.TIME_ELAPSED_EXT); this.pending.push(this.q); this.q = null; } }
  /** raw: seconds since the last frame. Returns a new scale when it's time to change, otherwise 0. */
  sample(raw, busy) {
    const g = this.gl; let ms = 0;
    while (this.pending.length && g.getQueryParameter(this.pending[0], g.QUERY_RESULT_AVAILABLE)) { const q = this.pending.shift(); if (!g.getParameter(this.ext.GPU_DISJOINT_EXT)) ms = g.getQueryParameter(q, g.QUERY_RESULT) / 1e6; g.deleteQuery(q); }
    if (!this.ext) ms = raw < 0.09 ? (raw > 1 / 50 ? this.budget * 1.6 : raw < 1 / 57 ? this.budget * 0.62 : this.budget) : 0; // no timer: judge by frame rate, ignore throttled tabs
    if (ms > 0 && ms < 120) { this.ms = this.ms ? this.ms * 0.94 + ms * 0.06 : ms; this.n++; }
    if (busy || --this.wait > 0 || this.n < 40) return 0;
    // Already as small as it goes and still too slow: the lighter versions of the effects take over (fewer spheres, no lens blur, cheaper reflections).
    if (this.ms > this.budget * 1.3 && this.scale <= this.min + 0.01 && this.lite < 2) { this.lite++; this.wait = 150; this.n = 0; this.ms = 0; return 0; }
    if (this.ms < this.budget * 0.4 && this.lite > 0) { this.lite--; this.wait = 300; this.n = 0; this.ms = 0; return 0; }
    let s = this.scale; if (this.ms > this.budget * 1.3 && s > this.min) { s = Math.max(this.min, s * Math.max(0.75, Math.sqrt(this.budget / this.ms))); this.ceiling = Math.max(this.min, s * 1.04); } else if (this.ms < this.budget * 0.62 && s < Math.min(this.max, this.ceiling)) s = Math.min(this.max, this.ceiling, s * 1.2);
    if (Math.abs(s - this.scale) < 0.03) { this.wait = 60; return 0; }
    this.scale = s; this.wait = 150; this.n = 0; this.ms = 0; return s;
  }
}
