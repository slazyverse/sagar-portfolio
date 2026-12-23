/** Keeps the page smooth on whatever machine it meets, giving things up in the order the eye minds least:
 *  1. extra sharpness beyond what the screen shows, 2. the lighter versions of the effects (lite 1, 2, 3), 3. only then real sharpness, from `crisp` down to `min`.
 *  It judges by frames that arrive late, not by the GPU clock alone: a laptop saving power runs its chip slowly on purpose, and looks "busy" while everything is fine. */
export class Quality {
  constructor(gl, { min = 0.6, crisp = 1, max = 2, start = 1, slow = false }) {
    this.gl = gl.getContext(); this.ext = this.gl.getExtension('EXT_disjoint_timer_query_webgl2');
    Object.assign(this, { min, crisp: Math.min(crisp, max), max, scale: start, pending: [], slow, lite: slow ? 3 : 0, ms: 0, place: '', ceilings: {}, refused: {}, period: 1 / 60, seen: [], turn: 0, wait: 60, good: 0, before: 0, futile: 0, fixed: false, trial: null }); this.reset();
  }
  reset() { this.n = 0; this.late = 0; this.sum = 0; this.gpu = 0; this.gpuN = 0; }
  /** How many screen refreshes each picture stays up: a modest machine on a 120 or 144 Hz screen is far better off with a steady 60 or 72. */
  get hold() { const steady = Math.max(1, Math.floor(1 / this.period / 58)); if (this.slow) return steady * 2; return this.lite > 0 ? steady : 1; }
  /** The time one picture may take, in ms, and how much of it the GPU should fill. */
  get step() { return this.period * this.hold * 1000; }
  get budget() { return this.slow ? 24 : Math.min(12.5, Math.max(5.5, this.step * 0.72)); }
  /** Once per screen refresh, with the time since the last one. Learns the screen's rhythm; returns false when this refresh should be sat out. */
  beat(dt) {
    if (dt > 0.003 && dt < 0.06) { this.seen.push(dt); if (this.seen.length >= 40) { const s = this.seen.sort((a, b) => a - b); this.period = Math.min(1 / 58, Math.max(1 / 250, s[10])); this.seen = []; } }
    return ++this.turn % this.hold === 0;
  }

  /** Before the site opens. cost(lite, scale) draws real frames and returns their ms. Starts this machine where it will end up, so nobody watches it being found. */
  calibrate(cost) {
    if (this.slow) { const b = (this.cost = cost(3, this.crisp)); this.lite = 3; this.scale = Math.max(this.min, Math.min(this.crisp, this.crisp * Math.sqrt(24 / b))); return; }
    const full = (this.cost = cost(0, this.scale)); if (full < this.budget) { this.scale = Math.min(this.max, Math.max(this.crisp, this.scale * Math.sqrt((this.budget * 0.9) / Math.max(full, 0.1)))); return; }
    const a = full * (this.crisp / this.scale) ** 1.6; this.scale = this.crisp; this.lite = 3; const b = (this.lightest = cost(3, this.crisp)), aim = this.budget * 0.95; // from here on `hold` counts too, so a fast screen no longer asks for the impossible
    if (b > aim) this.scale = Math.max(this.min, this.crisp * Math.sqrt(aim / b)); else for (let l = 0; l < 3; l++) if (a ** (1 - l / 3) * b ** (l / 3) < aim) { this.lite = l; break; }
  }
  /** Tell it where the visitor is. Each place keeps its own ceiling, so one heavy scene never leaves the light ones soft. */
  at(place) { if (place === this.place) return; this.place = place; this.reset(); this.good = 0; this.wait = Math.max(this.wait, 25); this.trial = null; }
  begin() { if (!this.ext || this.pending.length > 3) { this.q = null; return; } this.q = this.gl.createQuery(); this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, this.q); }
  end() { if (this.q) { this.gl.endQuery(this.ext.TIME_ELAPSED_EXT); this.pending.push(this.q); this.q = null; } }

  /** raw: seconds since the last picture. busy: something unusual is going on, don't judge. still: the page isn't moving. settling: deeper places are still being prepared, which costs a few late frames by itself. Returns true when the size has to change. */
  sample(raw, busy, still = true, settling = false) {
    const g = this.gl; while (this.pending.length && g.getQueryParameter(this.pending[0], g.QUERY_RESULT_AVAILABLE)) { const q = this.pending.shift(), ms = g.getParameter(this.ext.GPU_DISJOINT_EXT) ? 0 : g.getQueryParameter(q, g.QUERY_RESULT) / 1e6; g.deleteQuery(q); if (ms > 0 && ms < 150) { this.gpu += ms; this.gpuN++; } }
    if (busy || this.fixed) { this.reset(); return false; } if (--this.wait > 0) { this.reset(); return false; }
    if (raw > 0 && raw < 0.25) { this.n++; this.sum += raw; if (raw * 1000 > this.step * 1.28) this.late++; } if (this.n < 45 && !(this.n >= 18 && this.late > 13)) return false;
    const late = this.late / this.n, mean = this.sum / this.n, ms = this.gpuN > 4 ? this.gpu / this.gpuN : 0, step = this.step; this.ms = ms; this.reset();
    // late frames that the GPU can't be blamed for (another program, a busy processor) are not helped by a smaller picture
    const slow = late > (settling ? 0.4 : 0.14) && (!ms || ms > step * 0.5), easy = !slow && late < 0.05;
    if (slow) {
      this.good = 0; if (this.trial) { this.refused[this.trial] = true; this.trial = null; }
      // Going lower changed nothing three times running: the screen itself is capped (battery saver). Go back to a sharp picture and stay there.
      if (this.before && mean > this.before * 0.94 && mean > 0.028 && (!ms || ms < mean * 700)) { if (++this.futile >= 3) { this.fixed = true; this.scale = Math.max(this.scale, this.crisp); this.lite = Math.min(this.lite, 2); return true; } } else this.futile = 0; this.before = mean;
      return this.lower(ms ? ms / this.budget : 1 + late * 0.5);
    }
    this.before = 0; if (!easy) { this.good = 0; return false; } this.good++; if (this.trial && this.good > 2) this.trial = null; return still || (this.scale < this.crisp - 0.01 && this.good > 3) ? this.raise(ms ? ms / this.budget : late < 0.03 ? 0.45 : 0.7) : false;
  }
  lower(over) {
    const s = this.scale, k = Math.min(0.9, Math.max(0.72, 1 / Math.sqrt(over))); this.wait = 40;
    if (s > this.crisp * 1.03) this.scale = Math.max(this.crisp, s * k); else if (this.lite < 3) { this.lite++; return false; } else if (s > this.min + 0.01) this.scale = Math.max(this.min, s * k); else return false;
    this.ceilings[this.place] = this.scale * 1.02; return true;
  }
  /** Sharpness comes back first, then the effects, then anything extra. What failed once in a place isn't tried there again. */
  raise(load) {
    if (this.ext && load < 0.6 && this.good > 5) delete this.ceilings[this.place]; // plenty of room for a while now: whatever set that limit is over
    const s = this.scale, top = this.ceilings[this.place] ?? this.max, less = `${this.place} ${this.lite - 1}`, sharper = (to, need) => { if (this.good < need || to < s * 1.04) return false; this.scale = to; this.good = 0; this.wait = 30; return true; };
    if (s < this.crisp - 0.01) return load < 0.85 ? sharper(Math.min(this.crisp, top, s * 1.18), 2) : false;
    if (this.slow) return false; if (this.lite > 0) { if (load < 0.5 && this.good > (this.ext ? 4 : 10) && !this.refused[less]) { this.lite--; this.trial = less; this.good = 0; this.wait = 30; } return false; }
    return load < 0.6 ? sharper(Math.min(this.max, top, s * 1.2), 3) : false;
  }
}
