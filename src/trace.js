// A wooden tray with sand, as in Montessori schools: the child draws the letter with one finger and the sand moves away.
// First a firefly shows the way. Then the sand is smooth again, and the child writes the letter alone.
import * as THREE from 'three';
import { picture } from './real.js';

const O = 'M50 0A44 50 0 1 0 50.1 0', P1 = 'M22 0H50A26 26 0 0 1 50 52H22'; // the strokes of every letter in school order, in a box of 100 x 100
export const STROKES = {
  A: ['M50 0L12 100', 'M50 0L88 100', 'M27 64H73'], B: ['M20 0V100', 'M20 0H48A24 24 0 0 1 48 48H20', 'M20 48H52A26 26 0 0 1 52 100H20'], C: ['M84 18A46 50 0 1 0 84 82'], D: ['M20 0V100', 'M20 0H38A50 50 0 0 1 38 100H20'],
  E: ['M22 0V100', 'M22 0H80', 'M22 49H70', 'M22 100H80'], F: ['M22 0V100', 'M22 0H80', 'M22 49H70'], G: ['M84 18A46 50 0 1 0 86 80V56H58'], H: ['M18 0V100', 'M82 0V100', 'M18 50H82'], I: ['M50 0V100', 'M28 0H72', 'M28 100H72'],
  J: ['M66 0V72A24 28 0 0 1 18 72'], K: ['M22 0V100', 'M80 0L22 56', 'M40 40L82 100'], L: ['M24 0V100H78'], M: ['M14 0V100', 'M14 0L50 66L86 0', 'M86 0V100'], N: ['M18 0V100', 'M18 0L82 100', 'M82 0V100'], O: [O], P: ['M22 0V100', P1], Q: [O, 'M58 68L90 104'], R: ['M22 0V100', P1, 'M46 52L82 100'],
  S: ['M78 14C70 2 56 0 48 0C32 0 22 12 22 25C22 58 80 42 80 75C80 90 66 100 50 100C36 100 24 94 18 82'], T: ['M50 0V100', 'M14 0H86'], U: ['M18 0V64A32 36 0 0 0 82 64V0'], V: ['M14 0L50 100L86 0'], W: ['M8 0L30 100L50 30L70 100L92 0'], X: ['M16 0L84 100', 'M84 0L16 100'], Y: ['M14 0L50 50', 'M86 0L50 50V100'], Z: ['M16 0H84L16 100H84'],
};
const W = 2.7, H = 3, CW = 288, CH = 320, IN = .17, cache = {};
const strokes = L => cache[L] ||= STROKES[L].map(d => { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); const n = p.getTotalLength(), k = Math.max(4, Math.round(n / 3)); return Array.from({ length: k + 1 }, (_, i) => { const q = p.getPointAtLength(n * i / k); return [q.x / 100, q.y / 100]; }); });
const at = ([x, y]) => [CW * (IN + x * (1 - 2 * IN)), CH * (IN * .8 + y * (1 - 1.6 * IN))];

export class Tray {
  constructor(frame) { // frame: the wooden border, made by toys.js
    this.o = new THREE.Group(); this.lean = new THREE.Group(); this.lean.rotation.x = -.5; this.lean.position.y = 1.75; this.o.add(this.lean); this.lean.add(frame);
    const c = this.c = document.createElement('canvas'); c.width = CW; c.height = CH; this.x = c.getContext('2d'); this.map = new THREE.CanvasTexture(c); this.u = { uH: { value: this.map }, uPx: { value: new THREE.Vector2(1 / CW, 1 / CH) }, uGold: { value: 0 } };
    const m = new THREE.MeshStandardMaterial({ map: picture('sand'), color: '#fff0d0', roughness: 1 }); m.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.u); s.fragmentShader = 'uniform sampler2D uH;uniform vec2 uPx;uniform float uGold;float hh(vec2 p){vec3 c=texture2D(uH,p).rgb;return .52+(c.b-.5)*.22+c.g*.17*(1.-c.r)-c.r*.42;}\n' + s.fragmentShader
        .replace('#include <map_fragment>', '#include <map_fragment>\nfloat h0=hh(vMapUv);diffuseColor.rgb*=mix(.42,1.,smoothstep(.12,.52,h0))+max(0.,h0-.52)*.7;diffuseColor.rgb*=1.25;float dp=smoothstep(.3,.14,h0);')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nvec2 e=uPx*1.6;vec2 gr=vec2(hh(vMapUv+vec2(e.x,0.))-hh(vMapUv-vec2(e.x,0.)),hh(vMapUv+vec2(0.,e.y))-hh(vMapUv-vec2(0.,e.y)));normal=normalize(normal-vec3(gr*2.6,0.));')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=dp*uGold*vec3(1.,.62,.12);');
    }; this.sand = new THREE.Mesh(new THREE.PlaneGeometry(W, H), m); this.sand.receiveShadow = true; this.lean.add(this.sand);
    const s = document.createElement('canvas'); s.width = s.height = 64; const y = s.getContext('2d'), g = y.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.25, '#ffef9a'); g.addColorStop(.5, '#ffc83a77'); g.addColorStop(1, '#ffb0'); y.fillStyle = g; y.fillRect(0, 0, 64, 64);
    this.glow = new THREE.CanvasTexture(s); this.fly = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.fly.scale.setScalar(.62); this.lean.add(this.fly); this.ray = new THREE.Raycaster(); this.smooth(); this.done = true; this.clock = 0;
  }
  // The picture behind the sand: red is how deep it is, green the sand pushed to the sides, blue the grains.
  smooth() { const x = this.x; x.globalCompositeOperation = 'source-over'; x.fillStyle = '#000080'; x.fillRect(0, 0, CW, CH); for (let i = 0; i < 2600; i++) { x.fillStyle = `rgb(0,0,${90 + Math.random() * 76 | 0})`; x.fillRect(Math.random() * CW, Math.random() * CH, 1.6, 1.6); } x.globalCompositeOperation = 'lighten'; this.map.needsUpdate = true; }
  line(a, b, r) { const x = this.x; x.lineCap = 'round'; for (const [w, c] of [[2.9, '#004000'], [2.55, '#009000'], [2.2, '#30d000'], [1.9, '#6ad000'], [1.6, '#a0d000'], [1.25, '#dcd000'], [.8, '#ffd000']]) { x.strokeStyle = c; x.lineWidth = w * r; x.beginPath(); x.moveTo(...a); x.lineTo(b[0] + .01, b[1]); x.stroke(); } this.map.needsUpdate = true; }
  begin(letter, free) {
    this.letter = letter; this.free = free; this.S = strokes(letter); this.i = this.j = 0; this.idle = 0; this.ink = 0; this.up = 0; this.last = null; this.done = false; this.auto = false; this.u.uGold.value = 0; this.smooth(); this.fly.visible = !free;
    if (!free) { const x = this.x; x.lineCap = x.lineJoin = 'round'; for (const [w, c] of [[25, '#200000'], [21, '#480000'], [17, '#640000']]) for (const s of this.S) { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); s.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...at(p))); x.stroke(); } }
    this.size = this.S.flat().length;
  }
  hit(px, py, cam) { this.ray.setFromCamera(new THREE.Vector2(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2), cam); const h = this.ray.intersectObject(this.sand)[0]; return h && [h.uv.x * CW, (1 - h.uv.y) * CH]; }
  // One touch of the finger. The groove is where the finger is, not where it should be: every child writes in its own way.
  draw(px, py, cam, first) {
    if (this.done) return; const p = this.hit(px, py, cam); if (!p) { this.last = null; return; } const q = first || !this.last ? p : this.last, d = Math.hypot(p[0] - q[0], p[1] - q[1]); this.line(q, p, 10); this.last = p; this.idle = 0; this.up = 0; this.ink += d; this.down = true; this.moved?.(d);
    if (this.free) return; this.auto = false; const near = CW * .15; // forgiving: close is good enough
    for (let step = 0; step < 14; step++) { const s = this.S[this.i]; if (!s) break; let ok = false; for (let k = Math.min(this.j + 9, s.length - 1); k >= this.j; k--) if (Math.hypot(at(s[k])[0] - p[0], at(s[k])[1] - p[1]) < near * (k === this.j ? 1.35 : 1)) { this.j = k + 1; ok = true; break; } if (this.j >= s.length) this.next(); if (!ok) break; }
  }
  next() { this.i++; this.j = 0; this.stroke?.(this.i); if (this.i >= this.S.length) this.finish(); }
  lift() { this.last = null; this.down = false; }
  finish() { if (this.done) return; this.done = true; this.fly.visible = false; this.end?.(); }
  step(dt) {
    this.clock += dt; if (this.done) { this.u.uGold.value = Math.min(1, this.u.uGold.value + dt * 1.6); return; } this.idle += dt; if (!this.down) this.up += dt;
    if (this.free) { const all = this.size * 3 * CW / 150; if ((this.ink > all * .5 && this.up > 1.5) || (this.ink > 60 && this.up > 5) || this.idle > 16) this.finish(); return; }
    const s = this.S[this.i]; if (this.idle > 11) this.auto = true; // nobody draws: the firefly draws this line itself, and the child sees how
    if (this.auto) { this.run = (this.run || 0) + dt * 16; while (this.run > 1 && !this.done) { this.run--; const a = this.S[this.i][this.j], b = this.S[this.i][Math.max(0, this.j - 1)]; this.line(at(b), at(a), 10); if (++this.j >= this.S[this.i].length) { this.next(); this.auto = false; this.idle = 3; break; } } }
    if (this.done) return; const t = this.S[this.i], left = t.length - this.j, k = this.auto ? this.j : Math.min(t.length - 1, this.j + Math.floor(Math.max(0, this.clock * 13 % (left + 16) - 8))), [x, y] = at(t[k]); this.fly.position.set((x / CW - .5) * W, (.5 - y / CH) * H, .12); this.fly.scale.setScalar(.56 + Math.sin(this.clock * 9) * .09);
  }
  free_() { this.map.dispose(); this.glow.dispose(); this.sand.material.dispose(); this.sand.geometry.dispose(); }
}
export const TRAY = { W, H };
