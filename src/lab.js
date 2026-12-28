// The Atom Lab: all 118 atoms, and a table where they join into molecules and crystals with their true 3D shape.
// The science data in atoms.js is made and checked by tools/atoms.py.
import * as THREE from 'three';
import { clamp, heightAt, lerp } from './terrain.js';
import { CRYSTALS, ELEMENTS, GROUPS, MOLECULES } from './atoms.js';

const $ = id => document.getElementById(id), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, UP = V(0, 1, 0);
const make = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; };
const count = f => { const c = {}; for (const [, s, n] of f.matchAll(/([A-Z][a-z]?)(\d*)/g)) c[s] = (c[s] || 0) + +(n || 1); return c; };
const total = c => Object.values(c).reduce((a, b) => a + b, 0), small = f => f.replace(/\d/g, d => '₀₁₂₃₄₅₆₇₈₉'[d]);
const ease = u => u * u * (3 - 2 * u);
const KINDS = { n: ['Nonmetals', '#7dff9a'], g: ['Noble gases', '#c98bff'], h: ['Halogens', '#ffe45c'], a: ['Alkali metals', '#ff7a6b'], e: ['Alkaline earth', '#ffae5c'], t: ['Transition metals', '#6fb7ff'], p: ['Other metals', '#9fd0d8'], m: ['Metalloids', '#4fe0c8'], l: ['Lanthanides', '#ff9fd6'], c: ['Actinides', '#e07bff'] };
const CLOUD = { s: '#7fe9ff', p: '#ffb14a', d: '#c98bff', f: '#7dff9a' };

const ALSO = { Water: 'pani paani', 'Table salt': 'namak', 'Table sugar': 'cheeni chini shakkar', Curcumin: 'haldi', Capsaicin: 'mirch mirchi', Piperine: 'kali mirch', Cinnamaldehyde: 'dalchini', Eugenol: 'laung', Menthol: 'pudina', Camphor: 'kapoor kapur', Caffeine: 'chai tea coffee', 'Acetic acid': 'sirka', 'Lactic acid': 'dahi', 'Citric acid': 'nimbu', 'Tartaric acid': 'imli', 'Vitamin C': 'amla', Indigo: 'neel', Quicklime: 'chuna', Diamond: 'heera hira', Rust: 'zang jang', 'Ruby & sapphire': 'manik neelam', 'Chalk & marble': 'sangmarmar', 'Iron metal': 'loha', 'Gold metal': 'sona', 'Silver metal': 'chandi', 'Copper metal': 'tamba', Quartz: 'ret balu', Methane: 'gobar gas', 'Beta-carotene': 'gajar' }; // names people type in Hindi, in English letters
const HOME = { Fe: 'loha', Au: 'sona', Ag: 'chandi', Cu: 'tamba', Hg: 'para', Pb: 'sisa', Zn: 'jasta', S: 'gandhak' };

const KEYS = ['sym', 'name', 'kind', 'col', 'row', 'weight', 'mass', 'conf', 'color', 'bond', 'reach', 'state', 'radio', 'about', 'hindi'];
export const ATOMS = ELEMENTS.map((e, i) => { const a = { z: i + 1 }; KEYS.forEach((k, j) => a[k] = e[j]); a.sub = a.conf.split(' ').map(t => [+t[0], t[1], +t.slice(2)]); a.shells = []; for (const [n, , k] of a.sub) a.shells[n - 1] = (a.shells[n - 1] || 0) + k; return a; });
const BY = Object.fromEntries(ATOMS.map(a => [a.sym, a]));
export const THINGS = [...MOLECULES.map(([name, f, group, about, atoms, bonds]) => ({ name, f, group, about, atoms, bonds })), ...CRYSTALS.map(([name, f, group, about, cell, atoms, copies, reach]) => ({ name, f, group, about, cell, atoms, copies, reach }))].map(t => Object.assign(t, { need: count(t.f) }));

// The real places of the atoms, in ångström, and which ones hold each other.
export function shapeOf(t) {
  if (t.at) return t;
  const list = t.atoms.split(';').map(s => { const [a, x, y, z] = s.split(' '); return [a, +x, +y, +z]; });
  if (!t.cell) { t.sy = list.map(a => a[0]); t.at = list.map(a => V(a[1], a[2], a[3])); t.held = t.bonds ? t.bonds.split(';').map(b => b.split(' ').map(Number)) : []; }
  else { // copy the crystal's smallest box again and again, with the atoms on the far sides too
    const [a, b, c, g] = t.cell, co = Math.cos(g * Math.PI / 180), si = Math.sin(g * Math.PI / 180), [I, J, K] = t.copies; t.sy = []; t.at = []; t.held = [];
    for (const [s, x, y, z] of list) for (let i = 0; i <= I; i++) for (let j = 0; j <= J; j++) for (let k = 0; k <= K; k++) { const u = x + i, v = y + j, w = z + k; if (u > I + 1e-3 || v > J + 1e-3 || w > K + 1e-3) continue; t.sy.push(s); t.at.push(V(a * u + b * v * co, c * w, -b * v * si)); }
    const mixed = Object.keys(t.need).length > 1, salt = mixed && !t.need.C ? null : t.need.O ? 'C' : null;
    for (let i = 0; i < t.at.length; i++) for (let j = 0; j < i; j++) if ((!mixed || t.sy[i] !== t.sy[j]) && (!salt || t.sy[i] === salt || t.sy[j] === salt) && t.at[i].distanceTo(t.at[j]) < t.reach) t.held.push([j, i, 1]);
    const box = new THREE.Box3().setFromPoints(t.at).getCenter(V()); for (const p of t.at) p.sub(box);
  }
  return t;
}

// Everything that can be made from exactly these atoms. Crystals and metals go on for ever, so for them only the mix counts.
export function madeFrom(tray) {
  const n = Object.keys(tray).length; if (!n) return [];
  const exact = THINGS.filter(t => !t.cell && Object.keys(t.need).length === n && Object.entries(t.need).every(([s, k]) => tray[s] === k));
  const solid = THINGS.filter(t => { if (!t.cell || Object.keys(t.need).length !== n) return false; const [s0, k0] = Object.entries(t.need)[0], q = (tray[s0] || 0) / k0; return q >= (n === 1 ? 2 : 1) && q % 1 === 0 && Object.entries(t.need).every(([s, k]) => tray[s] === k * q); });
  return [...exact, ...solid];
}
export function nearly(tray) { // things that need a few more atoms
  const mine = Object.entries(tray); if (!mine.length) return [];
  return THINGS.filter(t => t.group !== 'metal' && mine.every(([s, k]) => (t.need[s] || 0) >= k) && total(t.need) > total(tray)).sort((a, b) => total(a.need) - total(b.need)).slice(0, 5);
}

// ---------- Looks ----------
function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const LOOK = {};
function looks() {
  if (LOOK.ball) return LOOK;
  const orb = canvas(256, 256, x => {
    x.fillStyle = '#10141c'; x.fillRect(0, 0, 256, 256); let g = x.createRadialGradient(104, 88, 6, 128, 128, 128); g.addColorStop(0, '#fff'); g.addColorStop(.32, '#d6d9de'); g.addColorStop(.72, '#7f8794'); g.addColorStop(.92, '#3a4250'); g.addColorStop(1, '#8fd9ea'); x.fillStyle = g; x.beginPath(); x.arc(128, 128, 128, 0, 7); x.fill();
    g = x.createRadialGradient(92, 70, 0, 92, 70, 34); g.addColorStop(0, '#fff'); g.addColorStop(.5, '#ffffffcc'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(40, 20, 110, 110);
  });
  LOOK.ball = new THREE.MeshMatcapMaterial({ matcap: orb, fog: false });
  LOOK.glow = canvas(64, 64, x => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.25, '#ffffffd0'); g.addColorStop(.5, '#ffffff40'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  LOOK.round = new THREE.SphereGeometry(1, 28, 18); LOOK.simple = new THREE.SphereGeometry(1, 14, 10); LOOK.rod = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true);
  LOOK.letters = {}; return LOOK;
}
const letter = s => LOOK.letters[s] ||= new THREE.SpriteMaterial({ fog: false, depthWrite: false, toneMapped: false, map: canvas(96, 96, x => { x.font = `900 ${s.length > 1 ? 58 : 70}px Nunito,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 12; x.lineJoin = 'round'; x.strokeStyle = '#06161ee0'; x.strokeText(s, 48, 52); x.fillStyle = '#fff'; x.fillText(s, 48, 52); }) });
const light = (color, o = {}) => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false, side: THREE.DoubleSide, ...o });
const free = g => g.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.userData.own) { o.geometry?.dispose(); o.material?.dispose?.(); } });
const colorOf = s => new THREE.Color(BY[s].color).lerp(new THREE.Color('#fff'), .12);

// One atom: nucleus with the true number of protons and neutrons, and its electrons as rings or as a cloud.
function atomModel(a, cloud) {
  const L = looks(), g = new THREE.Group(), N = a.mass, r = N < 5 ? .1 : .066, pts = [], parts = { g, size: 1.8 }, q = new THREE.Object3D();
  for (let i = 0; i < N; i++) { const d = V().randomDirection(); pts.push(N === 1 ? V() : d.multiplyScalar(r * Math.cbrt(N) * 1.1 * Math.cbrt(Math.random()))); }
  const v = V(); for (let k = 0; k < 36; k++) { for (let i = 0; i < N; i++) for (let j = 0; j < i; j++) { v.subVectors(pts[i], pts[j]); const d = v.length() || 1e-3; if (d < 2 * r) { v.multiplyScalar((2 * r - d) / d * .5); pts[i].add(v); pts[j].sub(v); } } if (N > 1) for (const p of pts) p.multiplyScalar(k < 30 ? .985 : 1); }
  const core = new THREE.InstancedMesh(N > 40 ? L.simple : L.round, L.ball, N), order = pts.map((_, i) => i); for (let i = N - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const P = new THREE.Color('#ff5a4d'), Q = new THREE.Color('#7f96b8'); order.forEach((i, k) => { q.position.copy(pts[i]); q.scale.setScalar(r); q.updateMatrix(); core.setMatrixAt(i, q.matrix); core.setColorAt(i, k < a.z ? P : Q); }); g.add(core);
  const heart = Math.max(...pts.map(p => p.length())) + r, halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: L.glow, color: '#ff9a6b', opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); halo.scale.setScalar(heart * 5); halo.userData.own = 1; g.add(halo);
  if (cloud) { core.scale.setScalar(.5); halo.scale.multiplyScalar(.5); }
  const shells = a.shells, S = shells.length, outer = .95 + S * .12, tick = [];
  if (cloud) {
    const { pos, col } = cloudOf(a, outer * 1.05), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const dots = new THREE.Points(geo, new THREE.PointsMaterial({ map: L.glow, size: .07, vertexColors: true, transparent: true, opacity: .75, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false })); dots.userData.own = 1; g.add(dots);
    tick.push(t => { dots.rotation.y = t * .1; dots.material.opacity = .68 + Math.sin(t * 2.3) * .1; });
  } else {
    const rings = shells.map((n, i) => { const R = lerp(heart + .22, outer, S < 2 ? 1 : i / (S - 1)), o = new THREE.Group(); o.rotation.set(1.15 + Math.sin(i * 2.1) * .55, 0, i * 1.05 + .3);      const ring = new THREE.Mesh(new THREE.TorusGeometry(R, .009, 6, 96).rotateX(Math.PI / 2), light(i === S - 1 ? '#8ff4ff' : '#3fb4d8', { opacity: .9 })); ring.userData.own = 1; o.add(ring); g.add(o); return { o, R, n }; });
    const dot = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ map: L.glow, size: .24, color: '#e8fdff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false })); dot.frustumCulled = false; dot.userData.own = 1; dot.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(a.z * 3), 3)); g.add(dot);
    const w = V(); tick.push(t => { let i = 0; const p = dot.geometry.attributes.position; rings.forEach((s, k) => { for (let e = 0; e < s.n; e++) { const u = e / s.n * TAU + t * (1.5 - k * .14) * (k % 2 ? -1 : 1); w.set(Math.cos(u) * s.R, 0, Math.sin(u) * s.R).applyEuler(s.o.rotation); p.setXYZ(i++, w.x, w.y, w.z); } }); p.needsUpdate = true; });
  }
  if (a.radio) { const ray = new THREE.Sprite(new THREE.SpriteMaterial({ map: L.glow, color: '#b8ff5c', blending: THREE.AdditiveBlending, depthWrite: false, fog: false })), d = V(0, 1, 0); ray.userData.own = 1; ray.scale.setScalar(.2); g.add(ray); let last = -1; tick.push(t => { const n = Math.floor(t / 1.7), u = t / 1.7 % 1; if (n !== last) { last = n; d.randomDirection(); } ray.position.copy(d).multiplyScalar(heart + u * 2.6); ray.material.opacity = 1 - u; }); }
  parts.tick = t => { core.rotation.set(t * .3, t * .5, 0); for (const f of tick) f(t); }; return parts;
}
// A simple model of the quantum cloud: Slater's rules give the distance, the filled orbitals give the direction.
const SHAPES = { s: [() => 1], p: [v => v.y, v => v.x, v => v.z], d: [v => 3 * v.y * v.y - 1, v => v.x * v.y, v => v.z * v.y, v => v.x * v.z, v => v.x * v.x - v.z * v.z], f: [v => v.y * (5 * v.y * v.y - 3), v => v.x * (5 * v.y * v.y - 1), v => v.z * (5 * v.y * v.y - 1), v => v.x * v.y * v.z, v => v.y * (v.x * v.x - v.z * v.z), v => v.x * (v.x * v.x - 3 * v.z * v.z), v => v.z * (3 * v.x * v.x - v.z * v.z)] };
function cloudOf(a, outer) {
  const star = [0, 1, 2, 3, 3.7, 4, 4.2, 4.3], many = 7500, w = a.sub.map(([n, , k]) => k * (.35 + n * .3) + 2), all = w.reduce((x, y) => x + y), rows = [];
  a.sub.forEach(([n, l, k], i) => {
    const low = l === 's' || l === 'p'; let hide = 0; for (const [m, j, c] of a.sub) { const jlow = j === 's' || j === 'p', same = m === n && (low ? jlow : j === l); if (same) hide += (c - (j === l ? 1 : 0)) * (n === 1 ? .3 : .35); else if (low) hide += m === n - 1 ? c * .85 : m < n - 1 ? c : 0; else if (m < n || (m === n && 'spdf'.indexOf(j) < 'spdf'.indexOf(l))) hide += c; }
    const zeta = Math.max(.6, a.z - hide) / star[n], deg = Math.round(2 * star[n] + 1), way = SHAPES[l], M = way.length, on = way.map((_, m) => (k > m ? 1 : 0) + (k > M + m ? 1 : 0)), bag = on.flatMap((c, m) => Array(c).fill(m)), v = V(), top = way.map(f => { let b = 0; for (let q = 0; q < 300; q++) b = Math.max(b, f(v.randomDirection()) ** 2); return b; });
    for (let q = Math.round(many * w[i] / all); q > 0; q--) { let r = 0; for (let e = 0; e < deg; e++) r -= Math.log(1 - Math.random()); r /= 2 * zeta; const m = bag[q % bag.length]; do v.randomDirection(); while (way[m](v) ** 2 < Math.random() * top[m]); rows.push([r, v.x, v.y, v.z, l]); }
  });
  const far = rows.map(r => r[0]).sort((x, y) => x - y)[Math.floor(rows.length * .97)], pos = new Float32Array(rows.length * 3), col = new Float32Array(rows.length * 3), tint = Object.fromEntries(Object.entries(CLOUD).map(([k, c]) => [k, new THREE.Color(c)]));
  rows.forEach(([r, x, y, z, l], i) => { const R = Math.min(1.12, (r / far) ** .5) * outer; pos.set([x * R, y * R, z * R], i * 3); tint[l].toArray(col, i * 3); }); return { pos, col };
}

// Balls and sticks for a molecule, a crystal, or loose atoms on the table. `from` gives the places the atoms fly in from.
function thingModel(sy, at, held, { from, solid } = {}) {
  const L = looks(), n = sy.length, g = new THREE.Group(), balls = new THREE.InstancedMesh(n > 70 ? L.simple : L.round, L.ball, n), q = new THREE.Object3D(), near = sy.map(() => []);
  for (const [i, j] of held) { near[i].push(j); near[j].push(i); }
  let fit = 1; if (solid) { fit = 9; if (held.length) for (const [i, j] of held) fit = Math.min(fit, at[i].distanceTo(at[j]) / (BY[sy[i]].bond + BY[sy[j]].bond)); else fit = 1; }
  const ball = sy.map(s => .2 + .22 * BY[s].bond), full = sy.map(s => solid ? BY[s].bond * fit : BY[s].reach), size = Math.max(1.7, ...at.map((p, i) => p.length() + ball[i])), wide = Math.max(size, ...at.map((p, i) => p.length() + full[i]));
  sy.forEach((s, i) => balls.setColorAt(i, colorOf(s))); g.add(balls);
  const sticks = []; for (const [i, j, o] of held) { const d = V().subVectors(at[j], at[i]).normalize(), k = near[i].find(m => m !== j) ?? near[j].find(m => m !== i), other = k !== undefined ? V().subVectors(at[k], at[near[i].includes(k) ? i : j]).normalize() : V(.3, 1, .2); let side = V().crossVectors(d, other); if (side.length() < .1) side.crossVectors(d, Math.abs(d.y) < .9 ? UP : V(1)); side = V().crossVectors(d, side.normalize()).normalize(); for (let m = 0; m < o; m++) for (const half of [0, 1]) sticks.push({ i, j, half, off: side.clone().multiplyScalar((m - (o - 1) / 2) * .2), r: o > 1 ? .065 : .1 }); }
  const rods = sticks.length ? new THREE.InstancedMesh(L.rod, L.ball, sticks.length) : null; if (rods) { sticks.forEach((s, k) => rods.setColorAt(k, colorOf(sy[s.half ? s.j : s.i]))); rods.frustumCulled = false; g.add(rods); }
  const signs = n <= 90 ? sy.map(s => { const o = new THREE.Sprite(letter(s)); g.add(o); return o; }) : [];
  const now = at.map(p => p.clone()), seed = at.map(() => Math.random()), start = at.map((p, i) => from?.[i] || p.clone().normalize().multiplyScalar(size * (1.6 + seed[i])).applyAxisAngle(UP, 1 + seed[i] * 2)); let u = from === undefined ? 9 : 0, mix = 0, drawn = '';
  const M = { g, size, sy, at, near, balls, full: false, letters: n <= 24, held: null, get flying() { return u < 1.7; }, scale() { return 1.72 / lerp(size, wide, mix); } }, d = V(), e = V(), eye = V();
  M.tick = (t, dt, camera) => {
    const was = u; u += dt * .75; mix += ((M.full ? 1 : 0) - mix) * (1 - Math.exp(-dt * 7)); if (was < 1.05 && u >= 1.05 && was < 5) M.done?.();
    const key = u > 1.8 && [mix.toFixed(3), M.held].join(); if (!key || key !== drawn) { drawn = key;
      for (let i = 0; i < n; i++) { const k = ease(clamp((u - seed[i] * .3) / .75, 0, 1)); now[i].lerpVectors(start[i], at[i], k).applyAxisAngle(UP, (1 - k) * 2.4); q.position.copy(now[i]); q.quaternion.identity(); q.scale.setScalar(lerp(ball[i], full[i], mix) * (M.held === i ? 1.16 : 1)); q.updateMatrix(); balls.setMatrixAt(i, q.matrix); } balls.instanceMatrix.needsUpdate = true; balls.boundingSphere = null;
      const grow = clamp((u - 1.05) / .45, 0, 1); if (rods) { rods.visible = grow > 0; sticks.forEach((s, k) => { const a = now[s.half ? s.j : s.i], b = now[s.half ? s.i : s.j]; d.subVectors(b, a); const len = d.length() / 2 * grow; q.quaternion.setFromUnitVectors(UP, d.normalize()); q.position.copy(a).addScaledVector(d, len / 2).add(s.off); q.scale.set(s.r, Math.max(len, .001), s.r); q.updateMatrix(); rods.setMatrixAt(k, q.matrix); }); rods.instanceMatrix.needsUpdate = true; } }
    if (signs.length) { eye.copy(camera.position); g.worldToLocal(eye); signs.forEach((o, i) => { o.visible = M.letters; if (!M.letters) return; const r = lerp(ball[i], full[i], mix) * (M.held === i ? 1.16 : 1); e.subVectors(eye, now[i]).normalize(); o.position.copy(now[i]).addScaledVector(e, r * 1.03); o.scale.setScalar(Math.min(r * 1.5, .95)); }); }
  };
  return M;
}

// ---------- The lab ----------
const R = 9, STEP = .68, TILE = .63, TOP = 7.15, HALF = 8.5 * STEP / R; // the wall is part of a circle
const wallAt = (col, row, out = 0) => { const a = (col - 9.5) * STEP / R; return [V(Math.sin(a) * (R - out), TOP - (row - 1) * STEP, 3 - Math.cos(a) * (R - out)), -a]; };

export class Lab {
  constructor(world, store) {
    Object.assign(this, { world, store, set: world.story, tray: {}, clock: 0, pan: [0, 0], zoom: 1, fingers: new Map(), made: new Set(store.get('lab', []).filter(n => THINGS.some(t => t.name === n))) }); this.build(); this.buttons();
  }

  build() {
    const L = looks(), root = this.root = new THREE.Group(), cyan = '#5fe9ff';
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.45, .34, 48), new THREE.MeshStandardMaterial({ color: '#26343d', metalness: .75, roughness: .35 })); pad.position.y = .1; pad.receiveShadow = true; root.add(pad);
    this.spin = [[2.12, .035, .29], [1.72, .02, .29], [1.1, .028, .29]].map(([r, w, y], i) => { const o = new THREE.Mesh(new THREE.RingGeometry(r - w, r + w, 72, 1, 0, i ? TAU * .8 : TAU), light(cyan, { opacity: .9 })); o.rotation.x = -Math.PI / 2; o.position.y = y; root.add(o); return o; });
    const cone = new THREE.CylinderGeometry(1.5, 1.1, 1.5, 48, 1, true), c = []; for (let i = 0, p = cone.attributes.position; i < p.count; i++) { const k = p.getY(i) > 0 ? 0 : .3; c.push(.12 * k, .5 * k, .6 * k); } cone.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); this.beam = new THREE.Mesh(cone, light('#fff', { vertexColors: true })); this.beam.position.y = 1.05; root.add(this.beam);
    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: L.glow, color: '#bff6ff', blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0 })); this.flash.position.y = 2.7; root.add(this.flash); this.hold = new THREE.Group(); this.hold.position.y = 2.7; root.add(this.hold);
    // The wall of atoms: one picture for all tiles, one mesh.
    const C = 170, sheet = canvas(2048, 2048, x => ATOMS.forEach((a, i) => {
      const X = i % 12 * C, Y = Math.floor(i / 12) * C, k = KINDS[a.kind][1]; x.save(); x.translate(X, Y); x.fillStyle = '#07202b'; x.beginPath(); x.roundRect(5, 5, C - 10, C - 10, 16); x.fill(); x.globalAlpha = .42; x.fillStyle = k; x.fill(); x.globalAlpha = 1; x.lineWidth = 6; x.strokeStyle = k; x.stroke();
      x.fillStyle = k; x.font = '900 32px Nunito,sans-serif'; x.fillText(a.z, 17, 42); x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = '900 74px Nunito,sans-serif'; x.fillText(a.sym, C / 2, 109); let f = 25; do x.font = `800 ${f}px Nunito,sans-serif`; while (x.measureText(a.name).width > C - 22 && f-- > 12); x.fillText(a.name, C / 2, 146); x.restore();
    })); sheet.anisotropy = 4;
    const geo = new THREE.BufferGeometry(), pos = [], uv = [], col = [], idx = [], P = new THREE.Object3D();
    ATOMS.forEach((a, i) => { const [p, r] = wallAt(a.col, a.row); P.position.copy(p); P.rotation.y = r; P.updateMatrix(); const X = i % 12 * C / 2048, Y = 1 - Math.floor(i / 12) * C / 2048, s = C / 2048; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const w = V((u - .5) * TILE, (v - .5) * TILE, 0).applyMatrix4(P.matrix); pos.push(w.x, w.y, w.z); uv.push(X + u * s, Y - (1 - v) * s); col.push(1, 1, 1); } idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx);
    this.wall = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: sheet, vertexColors: true, transparent: true, fog: false, toneMapped: false, side: THREE.DoubleSide })); root.add(this.wall);
    this.mark = new THREE.Mesh(new THREE.PlaneGeometry(TILE * 1.25, TILE * 1.25), light('#fff', { map: canvas(64, 64, x => { x.lineWidth = 6; x.strokeStyle = '#fff'; x.beginPath(); x.roundRect(8, 8, 48, 48, 8); x.stroke(); }) })); this.mark.visible = false; root.add(this.mark);
  }
  paint(kind) { const c = this.wall.geometry.attributes.color; ATOMS.forEach((a, i) => { const v = !kind || a.kind === kind ? 1 : .16; for (let k = 0; k < 4; k++) c.setXYZ(i * 4 + k, v, v, v); }); c.needsUpdate = true; }

  // ---------- Open, close ----------
  start() {
    const w = this.world, s = this.set; s.open(); w.mode = 'lab'; s.stage = s.stages.vale; s.paused = false; s.rain = 0; s.clock ||= 0; w.sky.time = .02; document.body.classList.add('lab');
    const [x, z] = s.at(0, 12), [cx, cz] = s.at(0, 0); let y = -99; for (let a = 0; a < 12; a++) y = Math.max(y, heightAt(x + Math.cos(a) * 2.3, z + Math.sin(a) * 2.3)); this.root.position.set(x, y, z); this.root.rotation.y = Math.atan2(cx - x, cz - z); w.scene.add(this.root); this.root.updateMatrixWorld(true);
    w.sky.shared.uMow.value.set(...s.at(0, 9), 13); s.lamp.color.set('#8fe6ff'); s.lamp.position.copy(this.root.localToWorld(V(0, 4.6, 2.4))); s.lamp.intensity = 38;
    for (const [n, X, Z, turn, size] of [['pip', -3.7, 12.2, 128, .36], ['kee', 3.9, 12.6, 236, .5], ['tuk', -4.9, 14, 138, .36]]) s.put(n, [X, Z, turn, { size, v: 0 }]);
    this.view = null; this.rise = 0; this.wallView();
  }
  leave() {
    const s = this.set; this.quiet(); this.clear(); this.world.scene.remove(this.root); this.world.camera.clearViewOffset(); s.lamp.color.set('#ffd6a0'); s.lamp.intensity = 0; this.world.fullscreen?.(false); document.body.classList.remove('lab'); $('labType').blur(); s.close();
  }
  clear() { if (this.model) { this.hold.remove(this.model.g); free(this.model.g); } this.model = null; this.picked = null; }
  put(m, keep) { this.clear(); if (!keep) this.hold.quaternion.setFromEuler(new THREE.Euler(.3, .4, 0)); this.idle = 0; this.whirl = 0; this.model = m; this.hold.add(m.g); this.age = 0; this.hold.scale.setScalar(m.scale ? m.scale() : 1.72 / m.size); this.hold.updateMatrixWorld(true); }
  go(mode) { // the three doors at the top, and what each shows
    this.mode = mode; this.zoom = 1; this.mark.visible = mode === 'atom'; const lib = mode === 'library', wall = mode === 'wall'; $('labWall').hidden = !wall; $('labShelf').hidden = !lib; $('labPanel').hidden = wall || lib; $('labPanel').textContent = ''; $('labPanel').scrollTop = 0; $('labTouch').hidden = lib; $('labToast').classList.remove('on');
    for (const [id, on] of [['labAtoms', wall || mode === 'atom'], ['labMix', mode === 'mix'], ['labLib', lib || mode === 'thing']]) $(id).setAttribute('aria-pressed', on); this.quiet();
  }

  // ---------- The wall ----------
  wallView(adding = false) { this.clear(); this.adding = adding; this.go('wall'); if (adding) { $('labMix').setAttribute('aria-pressed', true); $('labAtoms').setAttribute('aria-pressed', false); } this.kind = null; this.paint(); this.pan = [-1, 0]; $('labType').value = ''; this.search(); this.wallNote(); for (const b of $('labKinds').children) b.setAttribute('aria-pressed', false); }
  wallNote() { $('labDone').hidden = !this.adding; const n = total(this.tray); $('labDone').textContent = n ? `Done: ${Object.entries(this.tray).map(([s, k]) => s + (k > 1 ? ' ×' + k : '')).join(', ')}` : 'Done'; $('labSay').textContent = this.adding ? 'Touch atoms to add them' : innerWidth < innerHeight ? 'Drag to see all 118 atoms. Touch one.' : 'Touch an atom to open it'; }
  search() { const q = $('labType').value.trim().toLowerCase(), box = $('labFound'); box.textContent = ''; if (!q) return []; const hit = ATOMS.filter(a => a.sym.toLowerCase() === q || a.name.toLowerCase().startsWith(q) || String(a.z) === q || (a.hindi && a.hindi.startsWith(q)) || (HOME[a.sym] || '').startsWith(q) && HOME[a.sym]).slice(0, 6); for (const a of hit) { const b = make('button', `${a.sym}  ${a.name}`); b.type = 'button'; b.onclick = () => this.choose(a); box.append(b); } if (!hit.length) box.append(make('span', 'No atom with this name')); return hit; }
  choose(a) { this.tone(a.z); $('labType').blur(); if (!this.adding) return this.atomView(a); this.add(a.sym); $('labType').value = ''; this.search(); this.wallNote(); this.mark.visible = true; this.at(a); }
  at(a) { const [p, r] = wallAt(a.col, a.row, .03); this.mark.position.copy(p); this.mark.rotation.y = r; }

  // ---------- One atom ----------
  atomView(a, cloud = this.cloud) {
    this.atom = a; this.cloud = cloud; this.go('atom'); this.at(a); this.put(atomModel(a, cloud), true); const p = $('labPanel'), neutrons = a.mass - a.z, last = a.shells.length;
    const top = make('div', undefined, 'top'), tag = make('b', a.sym, 'tag'), name = make('div'); tag.style.borderColor = KINDS[a.kind][1]; name.append(make('h2', a.name), make('small', `Atom ${a.z}${a.hindi ? '  ' + a.hindi : ''}`)); top.append(tag, name); p.append(top, make('p', a.about));
    const flip = make('div', undefined, 'pair'); for (const [t, v] of [['Rings', false], ['Cloud', true]]) { const b = make('button', t); b.setAttribute('aria-pressed', !!cloud === v); b.onclick = () => { this.click(); this.atomView(a, v); }; flip.append(b); } p.append(flip);
    if (cloud) { const k = make('p', undefined, 'keys'); for (const l of new Set(a.sub.map(s => s[1]))) { const i = make('span', l + ' cloud'); i.style.setProperty('--c', CLOUD[l]); k.append(i); } p.append(k); }
    else { const k = make('p', undefined, 'keys'); for (const [t, c] of [['Proton', '#ff5a4d'], ['Neutron', '#7f96b8'], ['Electron', '#d8fbff']]) { const i = make('span', t); i.style.setProperty('--c', c); k.append(i); } p.append(k); }
    const dl = make('dl'); for (const [k, v] of [['Protons', a.z], ['Neutrons', neutrons], ['Electrons', a.z], ['Electrons in each ring', a.shells.join(', ')], ['Weight', a.weight], ['In a normal room', a.state], ['Family', KINDS[a.kind][0]], ...(a.radio ? [['Radioactive', 'Yes, it slowly breaks']] : [])]) dl.append(make('dt', k), make('dd', String(v))); p.append(dl);
    const act = make('div', undefined, 'acts'); this.button(act, 'Add to mix', () => { this.add(a.sym); this.mixView(); }, 'main'); this.button(act, 'Before', () => this.atomView(ATOMS[(a.z + 116) % 118])); this.button(act, 'Next', () => this.atomView(ATOMS[a.z % 118])); this.button(act, 'Listen', () => this.speak(`${a.name}. ${a.about}`)); p.insertBefore(act, flip);
    const uses = THINGS.filter(t => t.need[a.sym]).sort((x, y) => total(x.need) - total(y.need)).slice(0, 5); if (uses.length) { p.append(make('h3', 'You can find it in')); const u = make('div', undefined, 'chips'); for (const t of uses) this.button(u, t.name, () => this.thingView(t)); p.append(u); }
    p.append(make('p', cloud ? 'The dots show where electrons may be. This is a simple model.' : `The middle has ${a.z} proton${a.z > 1 ? 's' : ''}${neutrons ? ` and ${neutrons} neutron${neutrons > 1 ? 's' : ''}` : ''}. In a real atom the rings are about ten thousand times wider than the middle, and electrons are more like a cloud.`, 'note')); if (last) this.age = 0;
  }

  // ---------- Mixing ----------
  add(s, n = 1) { const k = (this.tray[s] || 0) + n; if (total(this.tray) + n > 99) return this.say('The table is full. 99 atoms is the most.'); if (k > 0) this.tray[s] = k; else delete this.tray[s]; }
  say(t) { const e = $('labToast'); e.textContent = t; e.classList.add('on'); clearTimeout(this.toastEnd); this.toastEnd = setTimeout(() => e.classList.remove('on'), 2600); }
  loose() { // the atoms float round the table
    const sy = Object.entries(this.tray).flatMap(([s, k]) => Array(k).fill(s)).slice(0, 90), n = sy.length, far = n < 2 ? 0 : Math.max(1.05, Math.sqrt(n) * .55); this.seats = sy.map((s, i) => { const y = n < 2 ? 0 : 1 - (i + .5) / n * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996; return V(Math.cos(a) * r, y * .75, Math.sin(a) * r).multiplyScalar(far); }); this.sy = sy; return sy;
  }
  mixView() {
    this.go('mix'); const sy = this.loose(); if (sy.length) this.put(thingModel(sy, this.seats, [])); else this.clear(); if (this.model) this.model.letters = true;
    const p = $('labPanel'), has = sy.length, can = madeFrom(this.tray); p.append(make('h2', 'Mix atoms')); if (!has) p.append(make('p', 'Touch atoms to put them on the table. Try two H and one O.'));
    const quick = make('div', undefined, 'quick'); for (const s of ['H', 'C', 'N', 'O', 'S', 'Cl', 'Na', 'Fe']) { const b = this.button(quick, s, () => { this.add(s); this.tone(BY[s].z); this.mixView(); }); b.style.setProperty('--c', KINDS[BY[s].kind][1]); b.setAttribute('aria-label', 'Add ' + BY[s].name); } this.button(quick, 'All atoms', () => this.wallView(true), 'all');
    const list = make('div', undefined, 'tray'); for (const [s, k] of Object.entries(this.tray)) { const r = make('div'); this.button(r, '−', () => { this.add(s, -1); this.mixView(); }).setAttribute('aria-label', 'Remove one ' + BY[s].name); r.append(make('b', `${s} × ${k}`)); this.button(r, '+', () => { this.add(s); this.mixView(); }).setAttribute('aria-label', 'Add one ' + BY[s].name); list.append(r); }
    if (has) { const act = make('div', undefined, 'acts'), j = this.button(act, can.length ? 'Join atoms' : 'Cannot join yet', () => this.join(), 'main'); j.disabled = !can.length; j.classList.toggle('ready', !!can.length); this.button(act, 'Clear', () => { this.tray = {}; this.mixView(); }); p.append(act); } p.append(list, quick);
    const more = nearly(this.tray), part = can.length ? [] : THINGS.filter(t => !t.cell && Object.entries(t.need).every(([s, k]) => this.tray[s] >= k)).sort((a, b) => total(b.need) - total(a.need)).slice(0, 2);
    if (part.length) { p.append(make('h3', 'You can make this with some of them')); const c = make('div', undefined, 'chips'); for (const t of part) this.button(c, t.name, () => { this.tray = { ...t.need }; this.mixView(); }); p.append(c); }
    if (has && more.length) { p.append(make('h3', 'Add more to make')); const c = make('div', undefined, 'chips'); for (const t of more) { const need = Object.entries(t.need).map(([s, k]) => [s, k - (this.tray[s] || 0)]).filter(q => q[1] > 0); this.button(c, `${t.name}: + ${need.map(([s, k]) => (k > 1 ? k + ' ' : '') + s).join(', ')}`, () => { this.tray = { ...t.need }; this.mixView(); }); } p.append(c); }
    if (has && !can.length && !more.length && !part.length) { const shy = Object.keys(this.tray).find(s => BY[s].kind === 'g'); p.append(make('p', shy ? `${BY[shy].name} is a noble gas. Its atoms like to stay alone.` : 'This lab does not know a thing made from these atoms. Take one away, or try the Library.')); }
  }
  join() {
    const can = madeFrom(this.tray); if (!can.length) return; const t = shapeOf(can[0]), seats = {}; this.sy.forEach((s, i) => (seats[s] ||= []).push(this.seats[i]));
    const first = !this.made.has(t.name); this.thingView(t, t.sy.map((s, i) => { const list = seats[s]; return list[i % list.length].clone(); })); if (first) { this.keep(t); this.model.done = () => { this.shine(); this.say(`New! You made ${this.made.size} of ${THINGS.length} things.`); }; }
  }

  // ---------- A finished thing ----------
  thingView(t, from = null) {
    shapeOf(t); this.thing = t; this.go('thing'); this.put(thingModel(t.sy, t.at, t.held, { from, solid: !!t.cell }), false); this.model.done = () => this.shine(); const p = $('labPanel');
    p.append(make('h2', t.name), make('p', small(t.f), 'formula'), make('p', t.about));
    const act = make('div', undefined, 'acts'); this.button(act, 'Listen', () => this.speak(`${t.name}. ${t.about}`)); this.button(act, 'Take apart', () => { this.tray = { ...t.need }; if (t.cell && Object.keys(t.need).length === 1) this.tray[t.f] = 2; this.mixView(); }); p.append(act);
    const flip = make('div', undefined, 'pair'); for (const [text, v] of [['Balls and sticks', false], ['Full size', true]]) { const b = make('button', text); b.setAttribute('aria-pressed', !v); b.onclick = () => { this.click(); this.model.full = v; for (const x of flip.children) x.setAttribute('aria-pressed', x === b); }; flip.append(b); } p.append(flip);
    if (t.sy.length <= 90) { const b = this.button(p, this.model.letters ? 'Hide letters' : 'Show letters', () => { this.model.letters = !this.model.letters; b.textContent = this.model.letters ? 'Hide letters' : 'Show letters'; }, 'wide'); }
    const info = make('div', undefined, 'info'); info.id = 'labInfo'; info.append(make('p', 'Touch a ball to learn about it.')); p.append(info);
    const dl = make('dl'); for (const [s, k] of Object.entries(t.need)) dl.append(make('dt', BY[s].name), make('dd', String(k))); p.append(make('h3', t.cell ? (Object.keys(t.need).length > 1 ? 'Mix of atoms' : 'Only one kind of atom') : `${total(t.need)} atoms`), dl); if (t.cell) p.append(make('p', 'A crystal repeats this pattern again and again. This is a tiny piece.', 'note'));
    const same = THINGS.filter(o => o !== t && !!o.cell === !!t.cell && o.need && Object.keys(o.need).length === Object.keys(t.need).length && Object.entries(t.need).every(([s, k]) => o.need[s] === k)); if (same.length) { p.append(make('h3', 'Same atoms, other shape')); const c = make('div', undefined, 'chips'); for (const o of same) this.button(c, o.name, () => { if (this.made.has(t.name)) this.keep(o); this.thingView(o); }); p.append(c); }
  }
  keep(t) { this.made.add(t.name); this.store.set('lab', [...this.made]); }
  pickBall(i) {
    const m = this.model, t = this.thing, a = BY[m.sy[i]], near = m.near[i], info = $('labInfo'); m.held = i; this.tone(a.z); info.textContent = ''; const angles = []; for (let x = 0; x < near.length; x++) for (let y = 0; y < x; y++) angles.push(V().subVectors(m.at[near[x]], m.at[i]).angleTo(V().subVectors(m.at[near[y]], m.at[i])) * 180 / Math.PI);
    let text = near.length ? `holds ${near.length} other atom${near.length > 1 ? 's' : ''}.` : 'stands beside the others.'; if (angles.length) { const lo = Math.min(...angles), hi = Math.max(...angles), f = v => t.sy.length <= 5 ? String(+v.toFixed(1)) : v.toFixed(0); text += hi - lo < 1.5 ? ` The angle is about ${f((hi + lo) / 2)}°.` : ` The angles are ${f(lo)}° to ${f(hi)}°.`; }
    const line = make('p'); line.append(make('b', a.name + ' '), text); info.append(line); this.button(info, `Open ${a.name}`, () => this.atomView(a)); if (!t.cell || !near.length) return; if (m.at[i].length() > m.size * .6) info.append(make('p', 'This one is near the edge. Inside the crystal it may hold more.', 'note'));
  }
  shine() { this.flashAge = 0; const S = this.world.sound; if (S.ctx) [523, 659, 784, 1047].forEach((f, i) => S.tone(f, f * 1.01, .5, 'sine', .11, i * .08)); }

  // ---------- The library ----------
  library() {
    this.clear(); this.go('library'); $('labMade').textContent = `You made ${this.made.size} of ${THINGS.length} things`; this.shelf();
  }
  shelf() {
    const q = $('labLook').value.trim().toLowerCase(), box = $('labList'); box.textContent = '';
    for (const [g, name] of Object.entries(GROUPS)) { const list = THINGS.filter(t => t.group === g && (!q || (t.name + ' ' + (ALSO[t.name] || '') + ' ' + t.f + ' ' + t.about + ' ' + name).toLowerCase().includes(q))); if (!list.length) continue; box.append(make('h3', name)); const row = make('div', undefined, 'cards'); for (const t of list) { const b = this.button(row, undefined, () => { $('labLook').blur(); this.thingView(t); }); b.append(make('b', t.name), make('span', small(t.f.replace(/ metal$/, '')))); if (this.made.has(t.name)) { b.classList.add('made'); b.append(make('i', 'Made')); } } box.append(row); }
    if (!box.children.length) box.append(make('p', 'Nothing here has this name.'));
  }

  // ---------- Sound, buttons, fingers ----------
  tone(z) { const S = this.world.sound; if (S.ctx) { const f = 260 * 2 ** ((z % 18) / 9); S.tone(f, f * 1.5, .16, 'sine', .12); } }
  click() { this.world.sound.ctx && this.world.sound.tone(700, 1000, .07, 'sine', .08); }
  button(to, text, f, cls) { const b = make('button', text, cls); b.type = 'button'; b.onclick = () => { this.click(); f(); }; to.append(b); return b; }
  speak(text) {
    this.quiet(); const y = window.speechSynthesis; if (!y || this.world.sound.muted) return this.say(y ? 'Sound is off. Turn it on in the main menu.' : 'This browser has no voice.');
    const u = new SpeechSynthesisUtterance(text.replace(/\s*\([^)]*[\u0900-\u097F][^)]*\)/g, '')), all = y.getVoices().filter(v => /^en/i.test(v.lang)), v = all.find(v => /en.IN/i.test(v.lang)) || all.find(v => /natural|premium|enhanced|Google/i.test(v.name)) || all[0]; u.lang = 'en-IN'; if (v) { u.voice = v; u.lang = v.lang; } u.rate = .92; this.utter = u; u.onend = u.onerror = () => { if (this.utter === u) this.utter = null; }; y.speak(u);
  }
  quiet() { if (this.utter) { this.utter = null; window.speechSynthesis?.cancel(); } }
  back() { if (this.mode === 'atom') this.wallView(); else if (this.mode === 'thing') this.library(); else if (this.mode === 'wall' && this.adding) this.mixView(); else if (this.mode === 'wall') this.leave(); else this.wallView(); }
  key(e) {
    if (e.code === 'Escape') return this.back(); if (/INPUT/.test(e.target.tagName)) return;
    if (this.mode === 'atom' && !e.repeat && (e.code === 'ArrowRight' || e.code === 'ArrowLeft')) return this.atomView(ATOMS[(this.atom.z - 1 + (e.code === 'ArrowRight' ? 1 : 117)) % 118]);
    const d = { ArrowLeft: [-60, 0], ArrowRight: [60, 0], ArrowUp: [0, -60], ArrowDown: [0, 60] }[e.code]; if (d && this.mode !== 'library' && !e.target.closest?.('#labPanel,#labWall')) { e.preventDefault(); this.drag(this.mode === 'wall' ? -d[0] : d[0], d[1]); }
  }
  buttons() {
    const on = (id, f) => { $(id).onclick = () => { this.click(); f(); }; }; on('labAtoms', () => this.wallView()); on('labMix', () => this.mixView()); on('labLib', () => this.library()); on('labBack', () => this.back()); on('labDone', () => this.mixView());
    $('labType').oninput = () => this.search(); $('labWall').onsubmit = e => { e.preventDefault(); const [a] = this.search(); if (a) this.choose(a); }; $('labLook').oninput = () => this.shelf();
    for (const [k, [name, c]] of Object.entries(KINDS)) { const b = this.button($('labKinds'), name, () => { this.kind = this.kind === k ? null : k; this.paint(this.kind); for (const x of $('labKinds').children) x.setAttribute('aria-pressed', x === b && !!this.kind); }); b.style.setProperty('--c', c); b.setAttribute('aria-pressed', false); }
    const t = $('labTouch'), F = this.fingers, gap = () => { const [a, b] = [...F.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    t.addEventListener('pointerdown', e => { e.preventDefault(); document.activeElement?.blur?.(); try { t.setPointerCapture(e.pointerId); } catch { /* finger already gone */ } F.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (F.size === 1) this.press = { x: e.clientX, y: e.clientY, far: 0 }; else { this.press = null; this.pinch = gap(); } });
    t.addEventListener('pointermove', e => { const f = F.get(e.pointerId); if (!f) return; const dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY; if (F.size === 1) { if (this.press) { this.press.far = Math.max(this.press.far, Math.hypot(f.x - this.press.x, f.y - this.press.y)); if (this.press.far < 7) return; } this.drag(dx, dy); } else if (F.size === 2) { const g = gap(); this.near(this.pinch / Math.max(g, 1)); this.pinch = g; } });
    const up = e => { if (!F.delete(e.pointerId)) return; if (e.type === 'pointerup' && this.press && this.press.far < 7) this.tap(e.clientX, e.clientY); if (!F.size) this.press = null; }; t.addEventListener('pointerup', up); t.addEventListener('pointercancel', up);
    t.addEventListener('wheel', e => { e.preventDefault(); this.near(Math.exp(e.deltaY * .001)); }, { passive: false });
    document.addEventListener('visibilitychange', () => { if (this.world.mode === 'lab' && document.hidden) { this.quiet(); this.set.score.stop(); } });
  }
  near(k) { this.zoom = clamp(this.zoom * k, .35, 1.6); }
  drag(dx, dy) {
    if (this.mode === 'wall') { const k = this.perPixel || .01; this.pan[0] -= dx * k / R; this.pan[1] += dy * k; return; }
    this.idle = 0; const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(dy * .008, dx * .008, 0)); this.hold.quaternion.premultiply(q); this.whirl = clamp(dx * .5, -6, 6);
  }
  tap(x, y) {
    const ray = this.ray ||= new THREE.Raycaster(), c = this.world.camera; ray.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), c);
    if (this.mode === 'wall') { const h = ray.intersectObject(this.wall)[0]; if (h) this.choose(ATOMS[Math.floor(h.faceIndex / 2)]); return; }
    if (this.mode === 'thing' && !this.model.flying) { const h = ray.intersectObject(this.model.balls)[0]; if (h) this.pickBall(h.instanceId); else this.model.held = null; return; }
    if (this.mode === 'mix' && this.model) { const h = ray.intersectObject(this.model.balls)[0]; if (h) { this.click(); this.add(this.model.sy[h.instanceId], -1); this.mixView(); } }
  }

  // ---------- Every frame ----------
  room() { // the part of the screen that no panel covers
    const W = innerWidth, H = innerHeight, box = e => e.getBoundingClientRect(), top = box($('labBar')).bottom + 6;
    if (this.mode === 'wall') return [0, Math.max(top, box($('labType')).bottom + 6), W, box($('labKinds')).top]; if ($('labPanel').hidden) return [0, 0, W, H]; const p = box($('labPanel')); return p.width > W * .7 ? [0, top, W, p.top] : [0, top, p.left, H];
  }
  step(dt) {
    const w = this.world, s = this.set, c = w.camera; this.clock += dt; this.age += dt; s.clock += dt; s.t = 1; w.sky.time = .02; this.rise = Math.min(1, this.rise + dt * .7);
    const [x0, y0, x1, y1] = this.room(), W = innerWidth, H = innerHeight, rw = Math.max(80, x1 - x0), rh = Math.max(80, y1 - y0), tan = Math.tan(22.5 * Math.PI / 180); let p, l;
    if (this.mode === 'wall') {
      const tall = 3.95, d1 = tall / (tan * rh / H), d = clamp(d1 * this.zoom, 2.6, 13), hw = d * tan * rw / H, hh = d * tan * rh / H, most = Math.max(0, HALF + .05 - Math.max(0, hw - .2) / R * (1 - d / R * .35)), high = Math.max(0, tall - hh); this.perPixel = 2 * d * tan / H; this.pan[0] = clamp(this.pan[0], -most, most); this.pan[1] = clamp(this.pan[1], -high, high);
      const a = this.pan[0], y = 4.3 + this.pan[1], q = V(Math.sin(a) * R, y, 3 - Math.cos(a) * R); l = q; p = q.clone().add(V(-Math.sin(a) * d, 0, Math.cos(a) * d));
    } else { const d = clamp(1.95 / (tan * Math.min(rw, rh) / H), 4, 13) * this.zoom; l = V(0, 2.7, 0); p = V(Math.sin(this.clock * .13) * .5, 3.2 + Math.sin(this.clock * .17) * .15, d); }
    const ox = W / 2 - (x0 + x1) / 2, oy = H / 2 - (y0 + y1) / 2, v = this.view, k = v ? 1 - Math.exp(-dt * 4.5) : 1; this.view = v ? { p: v.p.lerp(p, k), l: v.l.lerp(l, k), x: lerp(v.x, ox, k), y: lerp(v.y, oy, k) } : { p, l, x: ox, y: oy };
    c.fov = 45; c.position.copy(this.root.localToWorld(this.view.p.clone())); c.position.y = Math.max(c.position.y, heightAt(c.position.x, c.position.z) + .8); c.lookAt(this.root.localToWorld(this.view.l.clone())); c.setViewOffset(W, H, this.view.x, this.view.y, W, H); c.updateMatrixWorld();
    const wall = this.mode === 'wall', m = this.wall.material; m.opacity += ((wall ? 1 : .16) - m.opacity) * (1 - Math.exp(-dt * 5)); this.wall.scale.y = ease(this.rise); this.mark.material.opacity = .6 + Math.sin(this.clock * 5) * .4; this.beam.visible = !wall; this.beam.material.opacity = .8 + Math.sin(this.clock * 3) * .12; this.spin.forEach((o, i) => { o.rotation.z = this.clock * [0, .35, -.6][i]; });
    if (this.model) { this.idle = (this.idle ?? 9) + dt; if (!this.fingers.size) { this.whirl = (this.whirl || 0) * Math.exp(-dt * 2.5); this.hold.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(UP, dt * (this.whirl + (this.idle > 2.5 && this.model.held == null ? .28 : 0)))); } const size = this.model.scale ? this.model.scale() : 1.72 / this.model.size; this.hold.scale.setScalar(size * ease(clamp(this.age / .45, .05, 1))); this.hold.position.y = 2.7 + Math.sin(this.clock * 1.1) * .04; this.hold.updateMatrixWorld(true); this.model.tick(this.clock, dt, c); }
    this.flashAge = (this.flashAge ?? 9) + dt; const f = clamp(1 - this.flashAge / .8, 0, 1); this.flash.material.opacity = f; this.flash.scale.setScalar(3 + (1 - f) * 7);
    w.sky.shared.uSee.value.set(5, 4); w.renderer.toneMappingExposure = 1.25; s.near = this.root.position; for (const a of s.live()) s.animate(a, dt);
    s.drift(dt); s.backdrop(dt); s.score.tick('calm', !!this.utter); if (s.score.bus) s.score.bus.gain.setTargetAtTime(this.utter ? .08 : .2, w.sound.ctx.currentTime, .3);
  }
}
