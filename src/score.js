// Film music from a small synth: slow chords, a melody and drums, chosen by mood. The three-note call is the main tune.
const hz = n => 440 * 2 ** ((n - 69) / 12);
// bar: seconds for one chord. Chords are MIDI notes.
const MOODS = {
  wonder: { bar: 4.6, vol: .8, chords: [[48, 60, 64, 67, 71], [45, 57, 60, 64, 67], [41, 57, 60, 65, 69], [43, 55, 59, 62, 67]], tune: [76, 0, 79, 0, 83, 81, 79, 0], voice: 'triangle' },
  calm: { bar: 5.2, vol: .65, chords: [[45, 57, 60, 64], [41, 57, 60, 65], [48, 55, 60, 64], [43, 55, 59, 62]], tune: [0, 72, 0, 76, 0, 0, 74, 0], voice: 'sine' },
  sad: { bar: 5.6, vol: .7, chords: [[45, 57, 60, 64], [40, 55, 59, 64], [41, 53, 57, 60], [40, 56, 59, 62]], tune: [76, 0, 0, 74, 72, 0, 71, 0], voice: 'sine' },
  play: { bar: 2.4, vol: .7, chords: [[48, 60, 64, 67], [43, 59, 62, 67], [45, 60, 64, 69], [41, 57, 60, 65]], tune: [72, 76, 79, 76, 74, 79, 76, 0], voice: 'triangle', pluck: true },
  danger: { bar: 3.2, vol: .8, chords: [[33, 45, 48, 51], [33, 45, 48, 52], [32, 44, 47, 51], [33, 45, 46, 52]], drum: [1, 0, 0, 0, .7, 0, 0, 0] },
  battle: { bar: 1.9, vol: .85, chords: [[33, 45, 52, 57, 60], [29, 45, 48, 53, 60], [31, 43, 50, 55, 59], [28, 44, 47, 52, 59]], tune: [69, 0, 72, 69, 76, 0, 74, 72], voice: 'sawtooth', drum: [1, 0, .5, .4, 1, 0, .6, .4] },
  triumph: { bar: 3, vol: .95, chords: [[36, 48, 55, 60, 64, 67], [43, 50, 55, 59, 62, 67], [45, 52, 57, 60, 64, 69], [41, 53, 57, 60, 65, 69]], tune: [76, 0, 81, 79, 0, 76, 79, 84], voice: 'triangle', drum: [1, 0, 0, .4, .7, 0, .4, 0] },
};
export const CALL = [76, 81, 79]; // Aru's three notes

export class Score {
  constructor(sound) {
    this.sound = sound; const c = this.ctx = sound.ctx; if (!c) return;
    this.bus = c.createGain(); this.bus.gain.value = 0;
    const n = c.sampleRate * 2.6, ir = c.createBuffer(2, n, c.sampleRate); // a big soft hall
    for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3; }
    this.hall = c.createConvolver(); this.hall.buffer = ir; const wet = c.createGain(); wet.gain.value = .5;
    this.bus.connect(sound.out); this.bus.connect(this.hall); this.hall.connect(wet).connect(sound.out);
    this.next = 0; this.i = 0;
  }
  note(f, at, len, type, vol, soft = 1800, to = this.bus) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), l = c.createBiquadFilter();
    o.type = type; o.frequency.value = f; l.type = 'lowpass'; l.frequency.value = soft;
    const up = Math.min(.12, len * .3); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + up); g.gain.exponentialRampToValueAtTime(.0008, at + len);
    o.connect(l).connect(g).connect(to); o.start(at); o.stop(at + len + .05);
  }
  pad(f, at, len, vol) {
    const c = this.ctx, g = c.createGain(), l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.setValueAtTime(420, at); l.frequency.linearRampToValueAtTime(1050, at + len * .5); l.frequency.linearRampToValueAtTime(420, at + len * 1.25);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + len * .35); g.gain.setValueAtTime(vol, at + len * .8); g.gain.linearRampToValueAtTime(0, at + len * 1.3);
    for (const d of [-5, 6]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d; o.connect(l); o.start(at); o.stop(at + len * 1.35); }
    l.connect(g).connect(this.bus);
  }
  drum(at, vol) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(105, at); o.frequency.exponentialRampToValueAtTime(38, at + .22);
    g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(.001, at + .5); o.connect(g).connect(this.bus); o.start(at); o.stop(at + .55);
  }
  tick(mood, quiet) {
    const c = this.ctx; if (!c) return; const M = MOODS[mood];
    this.bus.gain.setTargetAtTime(M ? M.vol * (quiet ? .5 : 1) : 0, c.currentTime, .5);
    if (!M) return; if (mood !== this.mood) { this.mood = mood; this.i = 0; this.next = Math.max(c.currentTime + .1, Math.min(this.next, c.currentTime + 1)); }
    if (this.next < c.currentTime) this.next = c.currentTime + .05;
    if (this.next > c.currentTime + .4) return;
    const at = this.next, ch = M.chords[this.i % M.chords.length], s = M.bar / 8;
    ch.forEach((n, j) => this.pad(hz(n), at, M.bar, j ? .022 : .05));
    if (M.tune) for (let k = 0; k < 8; k++) { const n = M.tune[(k + this.i * 3) % 8]; if (n && (this.i % 2 || k % 2 === 0)) this.note(hz(n), at + k * s, M.pluck ? .5 : s * 2.4, M.voice, M.voice === 'sawtooth' ? .035 : .075, 2400); }
    if (M.pluck) ch.slice(1).forEach((n, j) => { this.note(hz(n + 12), at + j * s * 2, .4, 'triangle', .05); this.note(hz(n + 12), at + (j * 2 + 1) * s, .3, 'triangle', .035); });
    M.drum?.forEach((v, k) => v && this.drum(at + k * s, v * .42));
    this.next += M.bar; this.i++;
  }
  stop() { this.bus?.gain.setTargetAtTime(0, this.ctx.currentTime, .3); this.mood = null; }
  // The three notes on a wooden whistle, or from an animal's crest an octave or two lower.
  call(low = 0, vol = 1) {
    if (!this.ctx) return; const t = this.ctx.currentTime + .05, out = this.shout ||= (() => { const g = this.ctx.createGain(); g.connect(this.sound.out); g.connect(this.hall); return g; })();
    CALL.forEach((n, i) => { const at = t + i * (low ? .85 : .55), len = (i === 2 ? 1.7 : .8) * (low ? 1.4 : 1), f = hz(n - low * 12);
      if (low) { this.note(f, at, len, 'sawtooth', .16 * vol, 620, out); this.note(f * 1.006, at, len, 'square', .06 * vol, 480, out); this.note(f / 2, at, len, 'triangle', .14 * vol, 500, out); }
      else { this.note(f, at, len, 'sine', .2 * vol, 6000, out); this.note(f * 2, at, len, 'sine', .035 * vol, 8000, out); this.note(f * 1.004, at, len, 'triangle', .04 * vol, 3000, out); } });
  }
}
