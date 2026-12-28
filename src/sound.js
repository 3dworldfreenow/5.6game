// Roars, eggs and jungle ambience from a small synth. No audio files.
export class Sound {
  constructor(muted) { this.muted = muted; this.wait = 1; }
  wake() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!this.ctx && AC) {
      this.ctx = new AC();
      this.out = this.ctx.createGain(); this.out.gain.value = this.muted ? 0 : 1; this.out.connect(this.ctx.destination);
      const n = this.ctx.sampleRate * 2; this.noise = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      this.hiss(320, .035, 0, true); // wind and surf
    }
    this.ctx?.resume?.().catch(() => {});
  }
  mute(m) { this.muted = m; if (this.out) this.out.gain.value = m ? 0 : 1; }
  hiss(freq, vol, dur, loop) {
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain(), t = this.ctx.currentTime;
    s.buffer = this.noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol;
    s.connect(f).connect(g).connect(this.out); s.start();
    if (!loop) { g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(vol, t + dur * .2); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.stop(t + dur); }
  }
  tone(from, to, dur, type, vol, at = 0) {
    const t = this.ctx.currentTime + at, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(vol, t + dur * .15); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + dur);
  }
  roar(hz, vol = 1) {
    if (!this.ctx || vol < .02) return;
    const d = hz > 200 ? .55 : 1.4;
    this.tone(hz * 1.7, hz * .7, d, 'sawtooth', .2 * vol); this.tone(hz * 2.6, hz, d * .9, 'square', .07 * vol); this.hiss(hz * 9, .3 * vol, d);
  }
  thunder() { if (this.ctx) { this.hiss(180, .5, 2.6); this.tone(60, 28, 1.8, 'sine', .2, .1); } }
  bang(vol = 1) { if (this.ctx && vol > .02) { this.hiss(5200, .5 * vol, .22); this.hiss(500, .5 * vol, .5); this.tone(150, 40, .18, 'square', .16 * vol); } }
  // For the Atom Powers
  whoosh(s = 2) { if (this.ctx) { this.hiss(900, .3, s); this.tone(90, 260, s, 'sine', .07); } }
  rise(s = 2) { if (this.ctx) for (const f of [110, 165, 220]) this.tone(f, f * 3, s, 'sine', .06); }
  fall(s = 2) { if (this.ctx) for (const f of [660, 440]) this.tone(f, f / 8, s, 'sine', .08); }
  boom() { if (this.ctx) { this.hiss(900, .9, .5); this.hiss(160, 1, 3.5); this.tone(75, 22, 3, 'sine', .5); this.tone(38, 20, 4, 'triangle', .35); } }
  zap() { if (this.ctx) { this.tone(1800, 120, .35, 'sawtooth', .07); this.hiss(6000, .18, .25); } }
  chime() { if (this.ctx) [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, f, 1.6, 'sine', .07, i * .07)); }
  drone(s = 10) { // a deep film chord; it stops when the scene ends
    if (!this.ctx) return; this.calm(.3); const t = this.ctx.currentTime, g = this.pad = this.ctx.createGain(), F = this.ctx.createBiquadFilter(); F.type = 'lowpass'; F.frequency.setValueAtTime(180, t); F.frequency.linearRampToValueAtTime(900, t + s); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.16, t + 2); g.gain.setValueAtTime(.16, t + s); g.gain.linearRampToValueAtTime(.0001, t + s + 3); F.connect(g).connect(this.out);
    for (const f of [55, 55.4, 82.4, 110, 164.8]) { const o = this.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(F); o.start(t); o.stop(t + s + 3); }
  }
  calm(s = 1.2) { const g = this.pad; if (!g) return; this.pad = null; const t = this.ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(.0001, t, s / 4); setTimeout(() => g.disconnect(), s * 2000); }
  gulp(vol = 1) { if (this.ctx && vol > .02) { this.hiss(900, .07 * vol, .18); this.tone(320, 170, .14, 'sine', .07 * vol); } }
  munch(vol = 1) { if (this.ctx && vol > .02) this.hiss(2400, .09 * vol, .13); }
  rain(level) {
    if (!this.ctx) return;
    if (!this.shower) { const g = this.shower = this.ctx.createGain(), s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(); g.gain.value = 0; s.buffer = this.noise; s.loop = true; f.type = 'highpass'; f.frequency.value = 1400; s.connect(f).connect(g).connect(this.out); s.start(); }
    this.shower.gain.value = level * .05;
  }
  egg() { if (this.ctx) [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f * 1.01, .28, 'triangle', .16, i * .08)); }
  found() { if (this.ctx) [392, 587].forEach((f, i) => this.tone(f, f, .3, 'triangle', .12, i * .12)); }
  step(vol) { if (this.ctx && vol > .01) this.tone(70, 32, .16, 'sine', vol); }
  ambience(dt, day) {
    this.wait -= dt; if (this.wait > 0 || !this.ctx) return;
    this.wait = 1.5 + Math.random() * 4;
    if (day > .5) { const f = 1300 + Math.random() * 1500; for (let i = 0; i < 3; i++) this.tone(f, f * 1.25, .1, 'sine', .018, i * .14); }
    else for (let i = 0; i < 6; i++) this.tone(3900, 3800, .05, 'sine', .012, i * .09);
  }
}
