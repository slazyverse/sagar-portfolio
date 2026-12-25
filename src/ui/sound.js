// Each track is a loop of five-note chords (Hz), lowest first.
const TRACKS = [
  { name: 'DEEP WATER', wave: 'sawtooth', gain: 0.06, open: 420, chords: [[73.4, 146.8, 220, 261.6, 329.6], [58.3, 146.8, 174.6, 220, 293.7], [87.3, 130.8, 196, 220, 349.2], [65.4, 130.8, 196, 293.7, 349.2]] },
  { name: 'GLASS GARDEN', wave: 'triangle', gain: 0.10, open: 900, chords: [[82.4, 164.8, 246.9, 311.1, 370], [69.3, 138.6, 207.7, 329.6, 415.3], [55, 164.8, 220, 277.2, 415.3], [61.7, 185, 246.9, 311.1, 370]] },
  { name: 'LONG TUNNEL', wave: 'sawtooth', gain: 0.05, open: 300, chords: [[49, 98, 146.8, 196, 233.1], [51.9, 103.8, 155.6, 196, 261.6], [43.7, 87.3, 130.8, 174.6, 207.7], [49, 98, 146.8, 185, 220]] },
];

/** Original ambient sound, synthesised live: slow pads that open up as you scroll. Off until asked for. */
export class Sound {
  constructor() { this.on = false; this.level = 0; this.track = 0; }

  build() {
    const c = (this.c = new AudioContext()), out = (this.out = c.createGain()); out.gain.value = 0;
    const wet = c.createConvolver(), len = c.sampleRate * 4, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    wet.buffer = ir;
    const lp = (this.lp = c.createBiquadFilter()); lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 0.8;
    const dry = c.createGain(); dry.gain.value = 0.5; const wg = c.createGain(); wg.gain.value = 0.55;
    lp.connect(dry).connect(out); lp.connect(wet).connect(wg).connect(out);
    const comp = c.createDynamicsCompressor(); out.connect(comp).connect(c.destination);
    this.voices = [0, 1, 2, 3, 4].map((i) => {
      const g = c.createGain(); g.connect(lp); const os = [-5, 5].map((det) => { const o = c.createOscillator(); o.detune.value = det; o.connect(g); o.start(); return o; }); return { g, os, i };
    });
    this.n = 0; this.tune(0.02); this.timer = setInterval(() => { if (!this.on) return; this.n++; this.tune(0.9); }, 9000);
  }
  get name() { return TRACKS[this.track].name; }
  /** Moves every voice to the current chord of the current track. */
  tune(glide) { const T = TRACKS[this.track], ch = T.chords[this.n % T.chords.length], now = this.c.currentTime; this.voices.forEach((v) => { v.g.gain.setTargetAtTime(v.i ? T.gain : T.gain * 2.4, now, 0.6); v.os.forEach((o) => { o.type = v.i ? T.wave : 'triangle'; o.frequency.setTargetAtTime(ch[v.i], now, glide); }); }); }
  change(d) { this.track = (this.track + d + TRACKS.length) % TRACKS.length; this.n = 0; if (this.c) this.tune(0.5); }

  toggle() {
    if (!this.c) this.build();
    this.on = !this.on; this.c.resume();
    this.out.gain.setTargetAtTime(this.on ? 0.5 : 0, this.c.currentTime, this.on ? 0.8 : 0.25);
    return this.on;
  }

  /** Soft noise swell for opening and closing a project. */
  whoosh(up = true) {
    if (!this.on) return;
    const c = this.c, t = c.currentTime, n = c.createBufferSource(), b = c.createBuffer(1, c.sampleRate * 1.6, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(up ? 180 : 1500, t); f.frequency.exponentialRampToValueAtTime(up ? 1900 : 160, t + 1.1);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.45); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
    n.buffer = b; n.connect(f).connect(g).connect(this.out); n.start();
  }

  /** A struck-glass note for the playground. x: 0 left (low) to 1 right (high). */
  note(x = 0.5) {
    if (!this.on) return;
    const c = this.c, t = c.currentTime, scale = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22], f = 220 * 2 ** (scale[Math.min(9, Math.floor(x * 10))] / 12), g = c.createGain(); g.connect(this.out);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
    for (const [m, v] of [[1, 1], [2.01, 0.35], [3.98, 0.12]]) { const o = c.createOscillator(), k = c.createGain(); o.frequency.value = f * m; k.gain.value = v; o.connect(k).connect(g); o.start(t); o.stop(t + 2.5); }
  }

  /** A sonar ping: a pure tone that rings out and comes back as a fainter echo. */
  ping() {
    if (!this.on) return;
    const c = this.c, t = c.currentTime;
    for (const [d, v] of [[0, 0.2], [1.1, 0.06], [2.3, 0.025]]) { const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(1180, t + d); o.frequency.exponentialRampToValueAtTime(1120, t + d + 1.2); g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(v, t + d + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 1.6); o.connect(g).connect(this.out); o.start(t + d); o.stop(t + d + 1.7); }
  }

  /** A key click for the keyboard section. */
  click() {
    if (!this.on) return;
    const c = this.c, t = c.currentTime, n = c.createBufferSource(), b = c.createBuffer(1, c.sampleRate * 0.05, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (c.sampleRate * 0.004));
    const f = c.createBiquadFilter(), g = c.createGain(); f.type = 'bandpass'; f.frequency.value = 1500 + Math.random() * 900; f.Q.value = 1.2; g.gain.value = 0.5; n.buffer = b; n.connect(f).connect(g).connect(this.out); n.start(t);
  }

  /** A humpback sings: long bending calls, far away, with their echo off the deep. */
  song() {
    if (!this.on) return;
    const c = this.c, t = c.currentTime, out = c.createGain(), lp = c.createBiquadFilter(), echo = c.createDelay(2), back = c.createGain(); lp.type = 'lowpass'; lp.frequency.value = 900; out.gain.value = 0.5; echo.delayTime.value = 0.62; back.gain.value = 0.42; lp.connect(out).connect(this.out); lp.connect(echo).connect(back).connect(echo); back.connect(out);
    for (const [at, from, to, long, v] of [[0.3, 150, 235, 2.4, 0.20], [3.1, 240, 128, 2.8, 0.22], [6.6, 310, 420, 1.3, 0.10], [8.2, 180, 92, 3.4, 0.20]]) for (const [m, k] of [[1, 1], [2.01, 0.28], [3.02, 0.10]]) {
      const o = c.createOscillator(), g = c.createGain(), vib = c.createOscillator(), depth = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(from * m, t + at); o.frequency.exponentialRampToValueAtTime(to * m, t + at + long); vib.frequency.value = 5.2; depth.gain.value = 3.5 * m; vib.connect(depth).connect(o.frequency); g.gain.setValueAtTime(0.0001, t + at); g.gain.exponentialRampToValueAtTime(v * k, t + at + long * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + at + long); o.connect(g).connect(lp); o.start(t + at); vib.start(t + at); o.stop(t + at + long + 0.1); vib.stop(t + at + long + 0.1);
    }
    setTimeout(() => out.disconnect(), 18000);
  }

  /** Something big is coming: a low swell you feel more than hear, and the water going still. */
  dread() {
    if (!this.on) return;
    const c = this.c, t = c.currentTime, g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(90, t); f.frequency.linearRampToValueAtTime(260, t + 3); f.frequency.linearRampToValueAtTime(70, t + 9); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.42, t + 2.6); g.gain.exponentialRampToValueAtTime(0.0001, t + 9.5); f.connect(g).connect(this.out);
    for (const [hz, bend] of [[41, 38.5], [43.2, 41], [61.5, 57]]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(hz, t); o.frequency.linearRampToValueAtTime(bend, t + 9); o.connect(f); o.start(t); o.stop(t + 9.6); }
  }

  /** Quiet while the tab is out of sight. */
  hush(away) { if (this.c && this.on) { if (away) this.c.suspend(); else this.c.resume(); } }

  /** Turn the music down while a video with sound is playing. */
  duck(on) { if (this.on) this.out.gain.setTargetAtTime(on ? 0 : 0.5, this.c.currentTime, 0.4); }

  /** speed: how fast the page is moving, 0..1. Returns the wave height for the button. */
  update(dt, speed) {
    this.level += ((this.on ? 0.45 : 0) + speed * 0.8 - this.level) * Math.min(1, dt * 5);
    if (this.on) this.lp.frequency.setTargetAtTime(TRACKS[this.track].open + speed * 2200, this.c.currentTime, 0.25);
    return this.level;
  }
}
