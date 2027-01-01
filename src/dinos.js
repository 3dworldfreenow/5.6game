// Dinosaurs built in code: one smooth skinned mesh per species, with bones for spine, jaw, legs and wings.
// Models face +Z. Spine points run from the tail tip to the snout: [z, y, half width, half height].
import * as THREE from 'three';
import { clamp, lerp, noise, smooth } from './terrain.js';

const C = s => new THREE.Color(s);

export const SPECIES = {
  rex: {
    name: 'Tyrannosaurus rex', short: 'T. rex', fact: 'Its bite was strong enough to crush bone.',
    colors: ['#a5522c', '#e6bd86', '#4e2214'], pattern: 'stripe', walk: 7, run: 17, wade: 2.6, r: 1.9, voice: 60, hunter: true,
    spine: [[-7.6, 3.9, .05, .05], [-6, 3.75, .2, .22], [-4.3, 3.6, .4, .46], [-2.6, 3.5, .64, .78], [-1, 3.5, .9, 1.12], [.4, 3.5, .98, 1.24], [1.7, 3.65, .95, 1.18], [2.8, 4.1, .72, .92], [3.5, 4.8, .58, .8], [4.1, 5.4, .66, .78], [4.85, 5.55, .68, .74], [5.7, 5.42, .5, .6], [6.35, 5.3, .4, .46]],
    hip: 4, neck: 7, head: 10, jaw: [[4.1, 4.95, .56, .34], [5.1, 4.76, .5, .25], [6.3, 4.76, .33, .19]],
    legs: [{ at: 4, j: [[.72, 3.5, -.3, .62, .95], [.95, 2.25, .55, .42, .5], [.95, 1.05, -.5, .2, .24], [.95, .3, .05, .2, .2], [.95, .13, .85, .34, .12]] },
      { at: 6, arm: true, j: [[.75, 3.15, 2.45, .2, .22], [.95, 2.65, 2.35, .13, .13], [.9, 2.5, 2.85, .09, .09]] }],
    eye: [.57, 5.9, 4.75, .11], teeth: [4.8, 6.55, 4.98, .42],
  },
  raptor: {
    name: 'Velociraptor', short: 'Raptor', fact: 'It had feathers and hunted with a curved claw on each foot.',
    colors: ['#4f7a72', '#eadfbd', '#16343a'], pattern: 'stripe', walk: 6, run: 22, wade: 1.1, r: .8, voice: 260, hunter: true, feathers: '#d9622b',
    spine: [[-3.5, 1.75, .03, .03], [-2.7, 1.72, .07, .07], [-1.9, 1.66, .13, .14], [-1.1, 1.6, .22, .26], [-.35, 1.58, .32, .4], [.3, 1.6, .34, .42], [.85, 1.74, .27, .34], [1.2, 2.05, .17, .22], [1.42, 2.38, .15, .19], [1.68, 2.6, .18, .21], [1.97, 2.61, .17, .18], [2.28, 2.55, .115, .13], [2.52, 2.52, .085, .095]],
    hip: 4, neck: 7, head: 10, jaw: [[1.72, 2.44, .13, .08], [2.1, 2.39, .11, .07], [2.47, 2.39, .07, .05]],
    legs: [{ at: 4, j: [[.26, 1.55, -.1, .2, .34], [.34, 1.05, .28, .13, .17], [.34, .55, -.25, .06, .08], [.34, .13, 0, .06, .06], [.34, .05, .34, .12, .05]] },
      { at: 6, arm: true, j: [[.27, 1.5, .85, .08, .1], [.38, 1.22, .68, .055, .06], [.36, 1.2, 1.08, .04, .04]] }],
    eye: [.155, 2.65, 1.92, .045], teeth: [2, 2.54, 2.45, .095],
  },
  trike: {
    name: 'Triceratops', short: 'Triceratops', fact: 'Its skull could grow longer than 2 metres.',
    colors: ['#6d7f58', '#d9cc9a', '#37452f'], pattern: 'spot', walk: 5, run: 13, wade: 1.9, r: 1.9, voice: 85,
    spine: [[-4.6, 1.3, .06, .06], [-3.7, 1.6, .22, .24], [-2.8, 1.95, .5, .54], [-1.7, 2.25, .95, 1.0], [-.4, 2.35, 1.2, 1.2], [.9, 2.3, 1.15, 1.12], [1.9, 2.25, .85, .85], [2.6, 2.35, .62, .66], [3.2, 2.3, .62, .62], [3.9, 2.0, .44, .46], [4.5, 1.75, .22, .28]],
    hip: 3, neck: 6, head: 8, jaw: [[3.2, 1.75, .36, .2], [3.8, 1.55, .26, .15], [4.35, 1.45, .13, .1]],
    legs: [{ at: 3, j: [[.75, 2.1, -1.6, .5, .66], [.85, 1.2, -1.3, .34, .38], [.85, .5, -1.65, .24, .25], [.85, .12, -1.5, .3, .32]] },
      { at: 5, j: [[.8, 1.9, 1.3, .4, .46], [.95, 1.1, 1.15, .29, .3], [.95, .45, 1.35, .22, .22], [.95, .12, 1.4, .27, .29]] }],
    eye: [.57, 2.48, 3.45, .08], frill: true,
  },
  stego: {
    name: 'Stegosaurus', short: 'Stegosaurus', fact: 'Its brain was about the size of a lime.',
    colors: ['#8a6a35', '#e0cb95', '#4b3a1e'], pattern: 'spot', walk: 4.5, run: 11, wade: 1.9, r: 1.8, voice: 95,
    spine: [[-5.2, 2.0, .06, .06], [-4.2, 2.05, .18, .2], [-3.1, 2.25, .38, .42], [-1.9, 2.6, .7, .85], [-.6, 2.75, .98, 1.2], [.7, 2.35, .92, 1.08], [1.7, 1.85, .62, .72], [2.5, 1.55, .36, .4], [3.2, 1.45, .26, .27], [3.7, 1.4, .24, .24], [4.3, 1.28, .13, .14]],
    hip: 3, neck: 6, head: 9, jaw: [[3.65, 1.2, .16, .09], [4.2, 1.12, .09, .06]],
    legs: [{ at: 3, j: [[.62, 2.5, -1.5, .44, .7], [.72, 1.4, -1.15, .3, .35], [.72, .55, -1.5, .2, .21], [.72, .12, -1.35, .26, .3]] },
      { at: 5, j: [[.62, 1.7, 1.1, .34, .42], [.75, .95, .9, .23, .25], [.75, .4, 1.1, .17, .18], [.75, .1, 1.15, .23, .26]] }],
    eye: [.21, 1.5, 3.85, .05], plates: true,
  },
  brachio: {
    name: 'Brachiosaurus', short: 'Brachiosaurus', fact: 'It could reach leaves about 9 metres above the ground.',
    colors: ['#6a7c86', '#c9cdb8', '#3d4c57'], pattern: 'spot', walk: 4.5, run: 9, wade: 4.8, r: 3.2, voice: 42,
    spine: [[-11, 3.4, .07, .07], [-9, 4.1, .26, .28], [-7, 4.9, .55, .62], [-5, 5.6, 1.05, 1.2], [-3, 6.1, 1.65, 1.85], [-.6, 6.4, 1.95, 2.15], [1.6, 6.9, 1.7, 1.9], [3.1, 7.9, 1.05, 1.25], [4.2, 9.5, .74, .85], [5.0, 11.3, .58, .64], [5.7, 13, .48, .52], [6.5, 14.2, .46, .5], [7.2, 14.4, .46, .46], [8.1, 14.1, .34, .28]], graze: 2.15,
    hip: 4, neck: 7, head: 12, jaw: [[7, 13.95, .36, .18], [8, 13.72, .27, .12]],
    legs: [{ at: 4, j: [[1.2, 5.6, -2.9, .85, 1.1], [1.35, 3.3, -2.5, .6, .68], [1.35, 1.3, -2.9, .43, .46], [1.35, .2, -2.75, .55, .6]] },
      { at: 6, j: [[1.2, 6, 1.7, .72, .85], [1.4, 3.6, 1.5, .52, .56], [1.4, 1.4, 1.75, .38, .4], [1.4, .2, 1.8, .47, .52]] }],
    eye: [.43, 14.6, 7.25, .09],
  },
  para: {
    name: 'Parasaurolophus', short: 'Parasaurolophus', fact: 'Its hollow crest worked like a horn to call the herd.',
    colors: ['#9a7a3a', '#efdfae', '#8c3020'], pattern: 'stripe', walk: 5, run: 15, wade: 2, r: 1.4, voice: 170,
    spine: [[-5.6, 2.3, .05, .06], [-4.4, 2.35, .16, .26], [-3.1, 2.4, .32, .5], [-1.8, 2.5, .6, .8], [-.5, 2.55, .82, 1.02], [.8, 2.45, .76, .94], [1.8, 2.5, .52, .66], [2.5, 2.95, .32, .42], [2.95, 3.5, .26, .32], [3.4, 3.8, .27, .29], [3.9, 3.7, .22, .23], [4.5, 3.5, .22, .11]],
    hip: 3, neck: 6, head: 9, jaw: [[3.4, 3.5, .19, .11], [4.4, 3.35, .17, .07]],
    legs: [{ at: 3, j: [[.55, 2.4, -1.4, .4, .66], [.66, 1.45, -.95, .27, .34], [.66, .65, -1.5, .15, .17], [.66, .14, -1.25, .18, .2], [.66, .08, -.85, .24, .09]] },
      { at: 5, j: [[.5, 1.95, 1.25, .2, .28], [.6, 1.15, 1.05, .13, .15], [.6, .5, 1.25, .09, .1], [.6, .08, 1.35, .13, .15]] }],
    eye: [.25, 3.92, 3.6, .06], crest: true,
  },
  anky: {
    name: 'Ankylosaurus', short: 'Ankylosaurus', fact: 'Its tail club could break the bones of an attacker.',
    colors: ['#80603f', '#d5bd8b', '#443223'], pattern: 'spot', walk: 4, run: 9, wade: 1.3, r: 1.7, voice: 75,
    spine: [[-4.8, 1.25, .16, .14], [-3.9, 1.25, .2, .2], [-2.9, 1.3, .42, .38], [-1.7, 1.45, 1.05, .76], [-.3, 1.52, 1.4, .9], [1.1, 1.45, 1.25, .8], [2, 1.35, .75, .56], [2.6, 1.3, .52, .42], [3.2, 1.25, .5, .4], [3.8, 1.08, .3, .27]],
    hip: 3, neck: 6, head: 8, jaw: [[3.1, .95, .32, .14], [3.7, .87, .2, .1]],
    legs: [{ at: 3, j: [[.85, 1.3, -1.4, .38, .46], [1, .8, -1.2, .27, .29], [1, .35, -1.4, .2, .21], [1, .1, -1.32, .26, .28]] },
      { at: 5, j: [[.85, 1.2, 1.1, .34, .4], [1, .72, .95, .25, .26], [1, .32, 1.1, .19, .19], [1, .1, 1.15, .24, .26]] }],
    eye: [.45, 1.4, 3.35, .06], armour: true,
  },
  ptera: {
    name: 'Pteranodon', short: 'Pteranodon', fact: 'It was a flying reptile, not a dinosaur, with wings over 6 metres wide.',
    colors: ['#7d4f63', '#f0dcc2', '#3d2231'], pattern: 'plain', walk: 4, run: 30, wade: .2, r: 1, voice: 420, flies: true,
    spine: [[-1.5, 1.5, .03, .03], [-1, 1.52, .13, .12], [-.4, 1.58, .27, .28], [.3, 1.66, .33, .35], [.85, 1.8, .22, .24], [1.2, 2.05, .13, .15], [1.5, 2.3, .15, .18], [1.95, 2.34, .13, .14], [2.7, 2.26, .06, .07], [3.5, 2.18, .02, .02]],
    hip: 2, neck: 4, head: 7, jaw: [[1.75, 2.2, .09, .05], [2.6, 2.13, .045, .03], [3.35, 2.1, .015, .015]], beak: 2.05,
    legs: [{ at: 2, j: [[.2, 1.5, -.5, .1, .13], [.28, .95, -.2, .07, .08], [.28, .42, -.55, .045, .045], [.28, .05, -.35, .08, .04]] }],
    eye: [.14, 2.4, 1.72, .045], wings: true, headCrest: true,
  },
  elasmo: {
    name: 'Elasmosaurus', short: 'Elasmosaurus', fact: 'It was a sea reptile with about 70 bones in its neck.',
    colors: ['#3c6a7d', '#d7dfcb', '#1f4152'], pattern: 'spot', walk: 5, run: 9, wade: 50, r: 2.5, voice: 55, swims: true,
    spine: [[-5.4, 0, .05, .05], [-4, 0, .3, .26], [-2.3, .05, 1, .7], [-.4, .1, 1.35, .95], [1.4, .12, 1, .76], [2.7, .4, .46, .46], [3.7, 1.1, .32, .33], [4.5, 2.1, .27, .28], [5.1, 3.2, .24, .25], [5.8, 4, .25, .26], [6.4, 4.1, .26, .23], [7.1, 3.95, .13, .13]],
    hip: 3, neck: 5, head: 10, jaw: [[6.2, 3.88, .2, .1], [7, 3.76, .11, .06]],
    legs: [{ at: 2, fin: true, j: [[.8, -.1, -1.9, .1, .45], [2, -.35, -2.5, .1, .42], [3.1, -.5, -3.2, .03, .1]] },
      { at: 4, fin: true, j: [[.8, -.1, 1.1, .12, .5], [2.2, -.4, .5, .1, .48], [3.6, -.6, -.4, .03, .1]] }],
    eye: [.23, 4.22, 6.4, .06], teeth: [6.4, 7.1, 3.93, .12],
  },
};

const X = new THREE.Vector3(1, 0, 0);

class Builder {
  constructor() { this.pos = []; this.col = []; this.si = []; this.sw = []; this.idx = []; }
  vert(p, c, b0, b1 = 0, w1 = 0) {
    this.pos.push(p.x, p.y, p.z); this.col.push(c.r, c.g, c.b);
    this.si.push(b0, b1, 0, 0); this.sw.push(1 - w1, w1, 0, 0);
    return this.pos.length / 3 - 1;
  }
  // A smooth tube through points [x, y, z, rx, ry]; bones[i] moves point i.
  tube(pts, bones, paint, { seg = 14, sub = 5, flat = false } = {}) {
    const rings = [], n = pts.length;
    const cr = (i, f, k) => {
      const p0 = pts[Math.max(0, i - 1)][k], p1 = pts[i][k], p2 = pts[Math.min(n - 1, i + 1)][k], p3 = pts[Math.min(n - 1, i + 2)][k];
      return 0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f * f * f);
    };
    for (let i = 0; i < n - 1; i++) for (let s = 0; s < sub; s++) rings.push([i, s / sub]);
    rings.push([n - 2, 1]);
    const at = rings.map(([i, f]) => ({ p: new THREE.Vector3(cr(i, f, 0), cr(i, f, 1), cr(i, f, 2)), rx: Math.max(.01, cr(i, f, 3)), ry: Math.max(.01, cr(i, f, 4)), i, f }));
    const all = [];
    at.forEach((r, k) => {
      const t = new THREE.Vector3().subVectors(at[Math.min(at.length - 1, k + 1)].p, at[Math.max(0, k - 1)].p).normalize();
      const right = flat ? new THREE.Vector3(0, 1, 0) : X.clone();
      right.addScaledVector(t, -right.dot(t)).normalize();
      const o = { ...r, t, right, up: new THREE.Vector3().crossVectors(t, right) };
      const round = dir => [0.95, 0.6, 0.02].map((s, q) => ({ ...o, p: r.p.clone().addScaledVector(t, dir * [0.35, 0.8, 1][q] * Math.min(r.rx, r.ry)), rx: r.rx * s, ry: r.ry * s }));
      if (k === 0) all.push(...round(-1).reverse());
      all.push(o);
      if (k === at.length - 1) all.push(...round(1));
    });
    let prev = null;
    for (const r of all) {
      const now = [];
      for (let a = 0; a < seg; a++) {
        const th = (a / seg) * Math.PI * 2, cs = Math.cos(th), sn = Math.sin(th);
        const p = r.p.clone().addScaledVector(r.right, cs * r.rx).addScaledVector(r.up, sn * r.ry);
        const topness = cs * r.right.y + sn * r.up.y;
        now.push(this.vert(p, paint(p, topness), bones[r.i], bones[Math.min(n - 1, r.i + 1)], r.f));
      }
      if (prev) for (let a = 0; a < seg; a++) {
        const b = (a + 1) % seg;
        this.idx.push(prev[a], prev[b], now[a], prev[b], now[b], now[a]);
      }
      prev = now;
    }
  }
  add(geo, bone, color) {
    const base = this.pos.length / 3, p = geo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) this.vert(v.fromBufferAttribute(p, i), color, bone);
    if (geo.index) for (const i of geo.index.array) this.idx.push(base + i); else for (let i = 0; i < p.count; i++) this.idx.push(base + i);
  }
  spike(from, to, r, bone, color, seg = 7) {
    const a = new THREE.Vector3(...from), d = new THREE.Vector3(...to).sub(a), len = d.length();
    const g = new THREE.ConeGeometry(r, len, seg).translate(0, len / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(a.x, a.y, a.z);
    this.add(g, bone, color);
  }
  ball(x, y, z, sx, sy, sz, bone, color, detail = 8) {
    this.add(new THREE.SphereGeometry(1, detail + 2, detail).scale(sx, sy, sz).translate(x, y, z), bone, color);
  }
}

function buildSpecies(key) {
  const s = SPECIES[key], b = new Builder(), defs = []; // defs: bones as {parent, x, y, z}
  const [base, belly, mark] = s.colors.map(C), seed = key.length * 13.7, tmp = new THREE.Color();
  const bone = (parent, x, y, z) => defs.push({ parent, x, y, z }) - 1;
  const paint = (p, top) => {
    const n = noise(p.z * 1.7 + seed, p.y * 1.7 + Math.abs(p.x) * 1.3), fine = noise(p.z * 9 + seed, p.y * 9 + p.x * 9);
    tmp.copy(belly).lerp(base, smooth(-0.55, 0.05, top + (n - .5) * .3));
    const m = s.pattern === 'stripe' ? smooth(.15, .6, Math.sin(p.z * (key === 'raptor' ? 9 : 4.2) + n * 3)) : s.pattern === 'spot' ? smooth(.52, .68, n) : 0;
    tmp.lerp(mark, Math.max(m * .75 * smooth(-.15, .45, top), smooth(.7, 1, top) * .45));
    return tmp.multiplyScalar(.86 + fine * .28);
  };
  const limb = () => (p, top) => paint(p, .25 + top * .3).multiplyScalar(lerp(.72, 1, smooth(0, 1.2, p.y / (s.spine[s.hip][1] * .5))));

  // Spine bones hang from the hip in both directions.
  const sp = s.spine, spineBone = [];
  for (let i = 0; i < sp.length; i++) bone(i === s.hip ? -1 : i < s.hip ? i + 1 : i - 1, 0, sp[i][1], sp[i][0]);
  for (let i = 0; i < sp.length; i++) spineBone.push(i);
  // Rings past the skull move with the skull, so the snout stays stiff.
  const ringBones = spineBone.map(i => Math.min(i, s.head - 1));
  b.tube(sp.map(([z, y, w, h]) => [0, y, z, w, h]), ringBones, s.beak ? (p, t) => (p.z > s.beak ? tmp.set('#e8a13c').multiplyScalar(.8 + t * .2) : paint(p, t)) : paint, { seg: 18, sub: 6 });
  const headBone = s.head - 1;
  const jaw = bone(headBone, 0, s.jaw[0][1], s.jaw[0][0]);
  b.tube(s.jaw.map(([z, y, w, h]) => [0, y, z, w, h]), s.jaw.map(() => jaw), s.beak ? () => tmp.set('#d98f30') : (p, t) => paint(p, t > .3 ? 0 : t - .1).lerp(C('#7c2a26'), t > .5 ? .8 : 0), { seg: 12 });

  const [ex, ey, ez, er] = s.eye, ivory = C('#efe3c0'), horn = C('#3a3029');
  for (const side of [-1, 1]) {
    b.ball(side * ex, ey, ez, er * .8, er, er, headBone, C(s.hunter ? '#f2b21d' : '#c98a2b'));
    b.ball(side * (ex + er * .55), ey, ez + er * .12, er * .4, er * .75, er * .4, headBone, C('#0b0705'), 6);
    b.ball(side * (ex - er * .2), ey + er * .95, ez - er * .1, er * .9, er * .42, er * 1.7, headBone, mark, 6); // brow
  }
  if (s.teeth) {
    const [z0, z1, y, w] = s.teeth, size = (z1 - z0) * .11;
    for (let i = 0; i < 10; i++) for (const side of [-1, 1]) {
      const t = i / 9, z = lerp(z0, z1, t), x = side * w * lerp(1.25, .62, t);
      b.spike([x, y + size * .4, z], [x * .97, y - size * (1.1 + (i % 3) * .35), z], size * .33, headBone, ivory, 5);
      if (i % 2) b.spike([x * .8, y - size * 2.2, z - .02], [x * .82, y - size * .9, z], size * .28, jaw, ivory, 5);
    }
  }

  const legs = [];
  for (const l of s.legs) for (const side of [-1, 1]) {
    const ids = [];
    l.j.forEach(([x, y, z], i) => ids.push(bone(i ? ids[i - 1] : l.at, side * x, y, z)));
    b.tube(l.j.map(([x, y, z, rx, ry]) => [side * x, y, z, rx, ry]), ids, l.fin ? paint : limb(), { seg: 12, flat: l.fin });
    const [x, y, z, rx, ry] = l.j.at(-1), last = ids.at(-1);
    if (!l.fin) {
      const bird = l.j.length === 5 || l.arm;
      for (const t of l.arm ? [-.5, .5] : [-1, 0, 1]) { // toes and claws
        const cx = side * x + t * rx * (bird ? 1.1 : .75), cz = z + (bird ? 0 : ry * .85) - Math.abs(t) * rx * .4, r = rx * (bird ? .42 : .34);
        if (bird && !l.arm) b.ball(cx, y, cz + rx * .5, r, r * .75, rx * 1.1, last, tmp.copy(base).multiplyScalar(.7).clone(), 6);
        b.spike([cx, y + (l.arm ? 0 : -y * .2), cz + rx * (bird ? 1.2 : 0)], [cx, l.arm ? y - rx : .02, cz + rx * (bird ? 2.6 : .8)], r * .8, last, horn, 6);
      }
      if (key === 'raptor' && !l.arm) b.spike([side * (x - .08), .16, z - .1], [side * (x - .08), .34, z + .2], .04, ids.at(-2), horn, 5);
    }
    const len = l.j[0][1] - l.j.at(-1)[1];
    legs.push({ ids, side, arm: !!l.arm, fin: !!l.fin, front: l !== s.legs[0], len });
  }

  if (s.frill) {
    const f = new THREE.SphereGeometry(1, 22, 10, 0, Math.PI * 2, 0, 1.25).rotateX(-1.05).scale(1.5, 1.4, .55).translate(0, 2.95, 2.55);
    b.add(f, headBone, C('#b5643a')); b.add(f.clone().scale(.82, .82, .82).translate(0, .52, .57), headBone, C('#e2b469'));
    for (let i = 0; i < 13; i++) { const a = Math.PI * (-.12 + 1.24 * i / 12); b.spike([Math.cos(a) * 1.28, 3.05 + Math.sin(a) * 1.15, 2.36], [Math.cos(a) * 1.6, 3.1 + Math.sin(a) * 1.5, 2.2], .13, headBone, ivory, 5); }
    for (const x of [-1, 1]) { b.spike([x * .36, 2.75, 3.4], [x * .62, 3.35, 4.2], .17, headBone, ivory, 8); b.spike([x * .55, 3.18, 3.98], [x * .72, 3.75, 5.0], .115, headBone, ivory, 8); }
    b.spike([0, 2.25, 4.15], [0, 2.85, 4.5], .14, headBone, ivory, 8);
    b.spike([0, 1.8, 4.5], [0, 1.4, 4.92], .22, headBone, horn, 8);
  }
  if (s.plates) {
    const flat = new THREE.Shape([[-.42, 0], [-.6, .55], [0, 1.35], [.6, .55], [.42, 0]].map(p => new THREE.Vector2(...p)));
    const geo = new THREE.ExtrudeGeometry(flat, { depth: .05, bevelEnabled: true, bevelSize: .04, bevelThickness: .05, bevelSegments: 1 }).rotateY(-Math.PI / 2);
    for (let i = 0; i < 17; i++) {
      const u = i / 16 * 7.6 + .9, k = Math.floor(u), f = u - k, [z0, y0, , h0] = sp[k], [z1, y1, , h1] = sp[k + 1] || sp[k];
      const size = .32 + 1.0 * Math.sin(Math.PI * clamp(i / 16.5, .05, 1)), side = i % 2 ? 1 : -1;
      b.add(geo.clone().scale(1, size, size).rotateZ(-side * .2).translate(side * .16 * size, lerp(y0 + h0, y1 + h1, f) - .12, lerp(z0, z1, f)), k, i % 2 ? C('#c4552d') : C('#d97b3a'));
    }
    for (const x of [-1, 1]) for (const z of [-4.85, -4.3]) b.spike([x * .08, 2.1, z], [x * .75, 2.65, z - .55], .09, z < -4.5 ? 0 : 1, ivory);
  }
  if (s.crest) b.tube([[0, 3.95, 3.75, .1, .12], [0, 4.25, 3.3, .11, .17], [0, 4.6, 2.6, .1, .17], [0, 4.75, 1.95, .07, .12]], [headBone, headBone, headBone, headBone], () => tmp.set('#b8402a'), { seg: 10 });
  if (s.headCrest) b.tube([[0, 2.45, 1.8, .05, .08], [0, 2.75, 1.4, .05, .12], [0, 3.1, .8, .02, .05]], [headBone, headBone, headBone], () => tmp.set('#d8572e'), { seg: 8 });
  if (s.armour) {
    b.ball(0, 1.25, -5.1, .55, .3, .48, 0, C('#5b4530')); for (const x of [-1, 1]) b.ball(x * .4, 1.25, -5.0, .32, .26, .36, 0, C('#6d5439'));
    for (let i = 0; i < 9; i++) {
      const u = 2.2 + i * .55, k = Math.floor(u), f = u - k, q = [0, 1, 2, 3].map(n => lerp(sp[k][n], sp[k + 1][n], f));
      for (const a of [-1.25, -.75, -.25, .25, .75, 1.25]) {
        const x = Math.sin(a) * q[2], y = q[1] + Math.cos(a) * q[3], edge = Math.abs(a) > 1;
        b.spike([x * .94, y - .06, q[0]], [x * (edge ? 1.3 : 1.04), y + (edge ? .06 : .26), q[0] - .16], edge ? .17 : .15, k, edge ? ivory : C('#5b4530'), 6);
      }
    }
    for (const x of [-1, 1]) b.spike([x * .4, 1.5, 2.95], [x * .78, 1.72, 2.6], .13, headBone, ivory);
  }
  if (s.feathers) {
    const quill = (from, to, w, id, col) => { const g = new THREE.SphereGeometry(1, 6, 5).scale(w, w * .25, .5).translate(0, 0, .5), d = new THREE.Vector3(...to).sub(new THREE.Vector3(...from)), len = d.length(); g.scale(1, 1, len).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize())).translate(...from); b.add(g, id, col); };
    const f = C(s.feathers), dark = C('#1b3138');
    for (let i = 0; i < 7; i++) quill([0, 2.72 - i * .055, 1.75 - i * .1], [0, 2.98 - i * .06, 1.5 - i * .13], .05, i < 3 ? headBone : 8, f);
    for (const x of [-1, 1]) {
      for (let i = 0; i < 6; i++) quill([0, 1.75, -2.6 - i * .16], [x * .5, 1.72, -3.1 - i * .17], .075, i < 3 ? 1 : 0, i % 2 ? f : dark);
      const arm = legs.find(l => l.arm && l.side === x);
      for (let i = 0; i < 6; i++) quill([x * .37, 1.23, .72 + i * .07], [x * .55, 1.02 + i * .02, .1 + i * .08], .06, arm.ids[1], i % 2 ? dark : f);
    }
  }

  const wings = [];
  if (s.wings) for (const side of [-1, 1]) {
    const J = [[.25, 1.75, .35], [1.5, 1.85, .75], [2.7, 1.85, .55], [4.7, 1.8, -.5]], ids = [];
    J.forEach(([x, y, z], i) => ids.push(bone(i ? ids[i - 1] : 3, side * x, y, z)));
    b.tube(J.map(([x, y, z], i) => [side * x, y, z, [.1, .075, .055, .015][i], [.1, .075, .055, .015][i]]), ids, () => tmp.copy(mark), { seg: 7, flat: true });
    const n = 12, rows = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n * 3, k = Math.min(2, Math.floor(u)), f = u - k, q = [0, 1, 2].map(m => lerp(J[k][m], J[k + 1][m], f));
      const back = lerp(-1.35, J[3][2] - .02, Math.pow(i / n, 1.6)) - Math.sin(i / n * Math.PI) * -.18, r = [];
      for (let c = 0; c <= 3; c++) r.push(b.vert(new THREE.Vector3(side * q[0], q[1] - Math.sin(c / 3 * Math.PI) * .07 - c * .03, lerp(q[2], back, c / 3)), tmp.set('#c98573').lerp(mark, c / 3 * .55 + (i % 2) * .08), ids[k], ids[k + 1], f));
      rows.push(r);
    }
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { const [p, q, r, t] = [rows[i][c], rows[i][c + 1], rows[i + 1][c], rows[i + 1][c + 1]]; b.idx.push(...(side > 0 ? [p, r, q, q, r, t] : [p, q, r, q, t, r])); }
    wings.push({ ids, side });
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(b.si, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(b.sw, 4));
  geo.setIndex(b.idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return { geo, defs, legs, wings, jaw, headBone, height: Math.max(...sp.map(p => p[1] + p[3])), length: sp.at(-1)[0] - sp[0][0] };
}

const cache = {};
// A clear coat over the colour makes the skin shine, most of all when it is wet (look.js sets how much).
export const skin = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .78, side: THREE.DoubleSide, clearcoat: 0, clearcoatRoughness: .3 });

export class Dino {
  constructor(key, size = 1) {
    this.key = key; this.spec = SPECIES[key]; this.size = size;
    const m = this.model = cache[key] ||= buildSpecies(key);
    this.bones = m.defs.map(() => new THREE.Bone());
    m.defs.forEach((d, i) => {
      const p = d.parent < 0 ? { x: 0, y: 0, z: 0 } : m.defs[d.parent];
      this.bones[i].position.set(d.x - p.x, d.y - p.y, d.z - p.z);
      if (d.parent >= 0) this.bones[d.parent].add(this.bones[i]);
    });
    this.root = this.bones[this.spec.hip]; this.rootY = this.root.position.y;
    this.mesh = new THREE.SkinnedMesh(m.geo, skin);
    this.mesh.add(this.root); this.mesh.updateMatrixWorld(true);
    this.mesh.bind(new THREE.Skeleton(this.bones));
    this.mesh.boundingSphere = m.geo.boundingSphere.clone(); this.mesh.boundingSphere.radius *= 1.25;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.rotation.order = 'YXZ';
    this.mesh.scale.setScalar(size);
    this.pos = this.mesh.position;
    Object.assign(this, { yaw: 0, pitch: 0, speed: 0, turn: 0, phase: Math.random() * 6, t: Math.random() * 50, call: 0, graze: 0, bow: 0, sleep: 0, bite: 0, air: false, flap: 0, vy: 0 });
  }
  setSize(size) { this.size = size; this.mesh.scale.setScalar(size); }
  dispose() { this.mesh.skeleton.dispose(); }
  get height() { return this.model.height * this.size; }
  get radius() { return this.spec.r * this.size; }
  roar() { this.call = 1.5; }

  animate(dt) {
    const { spec: s, model: m, bones } = this, v = this.speed / this.size, run = clamp(v / s.run, 0, 1), moving = clamp(v / 1.5, 0, 1);
    this.t += dt; this.call = Math.max(0, this.call - dt);
    const shout = Math.sin(clamp(this.call / 1.5, 0, 1) * Math.PI), t = this.t;
    const swing = lerp(.36, .66, run) * moving, L = m.legs[0].len;
    this.phase += v * dt * Math.PI / (2 * L * Math.sin(Math.max(.36, swing)));
    const ph = this.phase, biped = s.legs[0].j.length === 5 && s.legs[1]?.arm;

    if (!s.swims) this.root.position.y = this.rootY - (this.air ? 0 : L * (1 - Math.cos(swing)) * .55) + Math.abs(Math.sin(ph)) * L * .05 * moving - L * this.sleep * (biped ? .6 : .72) - L * this.bow * (biped ? .16 : 0);
    this.bite = Math.max(0, this.bite - dt * 2); const lunge = Math.sin(this.bite * Math.PI);
    for (let i = 0; i < s.spine.length; i++) {
      const o = bones[i].rotation;
      if (i < s.hip) { // tail
        const k = s.hip - i;
        o.y = Math.sin(t * 1.3 - k * .6) * .055 + Math.sin(ph - k * .5) * .05 * moving - this.turn * .1;
        o.x = Math.sin(t * .9 - k * .4) * .02 + (this.air ? .03 : 0);
      } else if (i === s.hip) { o.z = Math.sin(ph) * .035 * moving; o.x = -shout * .06 + (biped ? this.bow * .5 : 0) + lunge * .15 + Math.sin(t * 1.1) * .012; }
      else {
        const n = s.head - 1 - s.neck + 1, neck = i >= s.neck && i < s.head;
        o.y = neck ? this.turn * .3 / n * 2 + Math.sin(t * .5) * .16 / n * (1 - moving) : this.turn * .04;
        o.x = neck ? ((this.graze + this.sleep * .8) * (s.graze ?? .95) + Math.sin(t * .8) * .05 + Math.sin(ph * 2) * .05 * moving - shout * .28 + run * (biped ? .1 : .12)) / n : 0;
      }
    }
    if (this.graze > .01) bones[m.headBone].rotation.x += this.graze * -.12;
    bones[m.jaw].rotation.x = .03 + shout * .62 + this.graze * (.09 + .09 * Math.sin(t * 7)) + lunge * .7 + (s.hunter ? run * .12 : 0);

    m.legs.forEach((l, i) => {
      const b = l.ids.map(k => bones[k].rotation);
      if (l.arm) { b[0].x = .25 + Math.sin(ph + i) * .12 * moving; b[1].x = -.2 - shout * .3; return; }
      if (l.fin) { const a = Math.sin(t * 1.9 + (l.front ? 0 : 1.6)); b[0].z = l.side * a * .35; b[1].z = l.side * Math.sin(t * 1.9 - .7 + (l.front ? 0 : 1.6)) * .3; return; }
      if (this.air) { const a = s.flies ? 1.1 : .35; b[0].x = l.front ? -a * .7 : a * .5; b[1].x = .5; b[2].x = s.flies ? .3 : -.4; return; }
      const fold = this.sleep, tilt = biped ? this.bow * -.5 : 0;
      const p = ph + (l.side > 0 ? Math.PI : 0) + (l.front ? lerp(Math.PI * .55, Math.PI * .8, run) : 0);
      const hip = -Math.sin(p) * swing, lift = Math.max(0, Math.cos(p)) * lerp(.5, 1.05, run) * moving;
      b[0].x = hip - lift * .35 + tilt - fold * (l.front ? .9 : 1.15); b[1].x = lift + fold * (l.front ? 1.9 : 2.1);
      b[2].x = -(hip * .55 + lift * .55) - fold * .95; if (b[3]) b[3].x = -(hip * .45 + lift * (b[4] ? -.25 : .1));
    });
    for (const w of m.wings) {
      const b = w.ids.map(k => bones[k].rotation), f = Math.sin(t * lerp(3, 8.5, this.flap)), amp = lerp(.1, .62, this.flap);
      if (this.air) { b[0].set(0, 0, w.side * (f * amp + .1)); b[1].set(0, 0, w.side * Math.sin(t * lerp(3, 8.5, this.flap) - .8) * amp * .6); b[2].set(0, 0, 0); }
      else { b[0].set(0, w.side * .5, w.side * -.25); b[1].set(0, w.side * 1.0, w.side * -.35); b[2].set(0, w.side * .9, w.side * .7); } // folded
    }
    this.mesh.rotation.set(this.pitch, this.yaw, this.air && s.flies ? -this.turn * .5 : 0);
  }
}
