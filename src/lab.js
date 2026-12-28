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
export const KINDS = { n: ['Nonmetals', '#7dff9a'], g: ['Noble gases', '#c98bff'], h: ['Halogens', '#ffe45c'], a: ['Alkali metals', '#ff7a6b'], e: ['Alkaline earth', '#ffae5c'], t: ['Transition metals', '#6fb7ff'], p: ['Other metals', '#9fd0d8'], m: ['Metalloids', '#4fe0c8'], l: ['Lanthanides', '#ff9fd6'], c: ['Actinides', '#e07bff'] };
const CLOUD = { s: '#7fe9ff', p: '#ffb14a', d: '#c98bff', f: '#7dff9a' };

const ALSO = { Water: 'pani paani', 'Table salt': 'namak', 'Table sugar': 'cheeni chini shakkar', Curcumin: 'haldi', Capsaicin: 'mirch mirchi', Piperine: 'kali mirch', Cinnamaldehyde: 'dalchini', Eugenol: 'laung', Menthol: 'pudina', Camphor: 'kapoor kapur', Caffeine: 'chai tea coffee', 'Acetic acid': 'sirka', 'Lactic acid': 'dahi', 'Citric acid': 'nimbu', 'Tartaric acid': 'imli', 'Vitamin C': 'amla', Indigo: 'neel', Quicklime: 'chuna', Diamond: 'heera hira', Rust: 'zang jang', 'Ruby & sapphire': 'manik neelam', 'Chalk & marble': 'sangmarmar', 'Iron metal': 'loha', 'Gold metal': 'sona', 'Silver metal': 'chandi', 'Copper metal': 'tamba', Quartz: 'ret balu', Methane: 'gobar gas', 'Beta-carotene': 'gajar' }; // names people type in Hindi, in English letters
const HOME = { Fe: 'loha', Au: 'sona', Ag: 'chandi', Cu: 'tamba', Hg: 'para', Pb: 'sisa', Zn: 'jasta', S: 'gandhak' };

const KEYS = ['sym', 'name', 'kind', 'col', 'row', 'weight', 'mass', 'conf', 'color', 'bond', 'reach', 'state', 'radio', 'about', 'hindi', 'natural'];
export const ATOMS = ELEMENTS.map((e, i) => { const a = { z: i + 1 }; KEYS.forEach((k, j) => a[k] = e[j]); a.sub = a.conf.split(' ').map(t => [+t[0], t[1], +t.slice(2)]); a.shells = []; for (const [n, , k] of a.sub) a.shells[n - 1] = (a.shells[n - 1] || 0) + k; return a; });
const BY = Object.fromEntries(ATOMS.map(a => [a.sym, a]));
export const THINGS = [...MOLECULES.map(([name, f, group, about, atoms, bonds]) => ({ name, f, group, about, atoms, bonds })), ...CRYSTALS.map(([name, f, group, about, cell, atoms, copies, reach]) => ({ name, f, group, about, cell, atoms, copies, reach }))].map(t => Object.assign(t, { need: count(t.f) }));

// Melting and boiling points in °C at normal pressure. No first number: it turns from solid straight into gas.
const HEAT = { 'Hydrogen gas': [-259, -253], 'Oxygen gas': [-219, -183], 'Nitrogen gas': [-210, -196], Ozone: [-192, -112], Water: [0, 100], 'Carbon dioxide': [null, -78], 'Carbon monoxide': [-205, -192], 'Nitric oxide': [-164, -152], 'Nitrogen dioxide': [-9, 21], 'Laughing gas': [-91, -88], 'Sulfur dioxide': [-72, -10], 'Sulfur trioxide': [17, 45], 'Hydrogen sulfide': [-86, -60], Ammonia: [-78, -33], Phosphine: [-134, -88], 'Hydrogen chloride': [-114, -85], 'Hydrogen fluoride': [-84, 20], 'Hydrogen bromide': [-87, -66], 'Hydrogen cyanide': [-13, 26], 'Chlorine gas': [-102, -34], 'Fluorine gas': [-220, -188], Bromine: [-7, 59], Iodine: [114, 184], Methane: [-182, -161], Silane: [-185, -112], 'Carbon tetrachloride': [-23, 77], 'Sulfur hexafluoride': [null, -64], 'Carbon disulfide': [-112, 46], Ethane: [-183, -89], Ethene: [-169, -104], Acetylene: [null, -84], Propane: [-188, -42], Butane: [-138, -1], Isobutane: [-160, -12], Methanol: [-98, 65], Ethanol: [-114, 78], 'Dimethyl ether': [-141, -24], Acetone: [-95, 56], Benzene: [6, 80], Octane: [-57, 126], 'Acetic acid': [17, 118] };
export const GASES = [['He', null, -269, 'A light gas in balloons. Its atoms fly alone.'], ['Ne', -249, -246, 'The gas in glowing shop signs. Its atoms fly alone.'], ['Ar', -189, -186, 'About 1 in every 100 parts of the air. Its atoms fly alone.'], ['Kr', -157, -153, 'A rare gas from the air. Its atoms fly alone.'], ['Xe', -112, -108, 'A heavy gas. Its atoms fly alone.']].map(([s, a, b, about]) => { HEAT[BY[s].name + ' gas'] = [a, b]; return { name: BY[s].name + ' gas', f: s, group: 'air', about, atoms: s + ' 0 0 0', bonds: '', need: { [s]: 1 }, alone: true }; });
export const phase = (t, deg) => { const [m, b] = HEAT[t.name]; return deg >= b ? 'gas' : m === null ? (t.f === 'He' ? 'liquid' : 'solid') : deg >= m ? 'liquid' : 'solid'; };

// An atom somebody has changed: z protons, n neutrons, e electrons.
export function own(z, n, e) {
  const a = ATOMS[z - 1], q = { ...a, mass: z + n, e }; let sub = (e > z ? ATOMS[Math.min(e, 118) - 1] : a).sub.map(s => [...s]);
  for (let gone = z - e; gone > 0; gone--) { let last = sub[0]; for (const s of sub) if (s[0] > last[0] || (s[0] === last[0] && 'spdf'.indexOf(s[1]) > 'spdf'.indexOf(last[1]))) last = s; if (!--last[2]) sub = sub.filter(s => s !== last); } // the outside electrons leave first
  q.sub = sub; q.shells = []; for (const [k, , c] of sub) q.shells[k - 1] = (q.shells[k - 1] || 0) + c; q.known = a.natural.includes(q.mass); q.radio = a.radio || !q.known; return q;
}
// What an unstable nucleus does next, by simple rules that follow nature. Null: it stays as it is.
const BETA = new Set(['90,234', '91,234', '90,231', '89,227', '88,228', '89,228']); // heavy ones that send out an electron
export function decay(z, n) {
  const A = z + n; if (ATOMS[z - 1].natural.includes(A)) return null; const go = (way, a, b) => ({ way, z: z + a, n: n + b });
  if (A === 5 || (z === 1 && n > 2)) return z > 2 ? go('proton', -1, 0) : go('neutron', 0, -1); if (z === 4 && n === 4) return go('halves', -2, -2);
  if (z < 84 && n < z * .6) return go('proton', -1, 0); if (z < 84 && n > z * 1.7 + 2) return go('neutron', 0, -1);
  if (z >= 84) return BETA.has(z + ',' + A) || n > z * 1.62 ? go('minus', 1, -1) : go('alpha', -2, -2);
  let to = 0; for (const a of ATOMS) if (a.natural.includes(A) && (Math.abs(a.z - z) < Math.abs(to - z) || (a.z - z === z - to && n > ATOMS[z - 1].mass - z))) to = a.z; return !to || to > z ? go('minus', 1, -1) : go('plus', -1, 1);
}
// Which electrons are shared, which stay with one atom, and which sit deep inside.
export function electronsOf(t) {
  shapeOf(t); const v = t.sy.map(s => { const c = BY[s].col; return s === 'He' ? 2 : c < 3 ? c : c - 10; }), hold = t.sy.map(() => 0); let shared = 0; for (const [i, j, o] of t.held) { hold[i] += o; hold[j] += o; shared += 2 * o; }
  const left = v.reduce((a, b) => a + b, 0) - shared, eight = t.sy.map((s, i) => s === 'H' ? 0 : 8 - 2 * hold[i]), own = eight.every(k => k >= 0) && eight.reduce((a, b) => a + b, 0) === left ? eight : v.map((k, i) => k - hold[i]); return { own, deep: t.sy.map((s, i) => BY[s].z - v[i]), shared, left };
}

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
export function looks() {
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
export const light = (color, o = {}) => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false, side: THREE.DoubleSide, ...o });
export const free = g => g.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.userData.own) { o.geometry?.dispose(); o.material?.dispose?.(); } });
export const colorOf = s => new THREE.Color(BY[s].color).lerp(new THREE.Color('#fff'), .12);

// One atom: nucleus with the true number of protons and neutrons, and its electrons as rings or as a cloud.
const LUMPS = {};
function pack(N, r) { // balls pulled together into one lump
  return (LUMPS[N] ||= lump(N, 1)).map(p => p.clone().multiplyScalar(r));
}
function lump(N, r) {
  const pts = [], rounds = N > 150 ? 22 : 36;
  for (let i = 0; i < N; i++) { const d = V().randomDirection(); pts.push(N === 1 ? V() : d.multiplyScalar(r * Math.cbrt(N) * 1.1 * Math.cbrt(Math.random()))); }
  const v = V(); for (let k = 0; k < rounds; k++) { for (let i = 0; i < N; i++) for (let j = 0; j < i; j++) { v.subVectors(pts[i], pts[j]); const d = v.length() || 1e-3; if (d < 2 * r) { v.multiplyScalar((2 * r - d) / d * .5); pts[i].add(v); pts[j].sub(v); } } if (N > 1) for (const p of pts) p.multiplyScalar(k < rounds - 6 ? .985 : 1); }
  return pts;
}
export function atomModel(a, cloud) {
  const L = looks(), g = new THREE.Group(), N = a.mass, r = N < 5 ? .1 : .066, pts = pack(N, r), parts = { g, size: 1.8 }, q = new THREE.Object3D();
  const core = new THREE.InstancedMesh(N > 40 ? L.simple : L.round, L.ball, N), order = pts.map((_, i) => i); for (let i = N - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const P = new THREE.Color('#ff5a4d'), Q = new THREE.Color('#7f96b8'); parts.core = core; parts.kind = []; order.forEach((i, k) => { parts.kind[i] = k < a.z ? 'proton' : 'neutron'; q.position.copy(pts[i]); q.scale.setScalar(r); q.updateMatrix(); core.setMatrixAt(i, q.matrix); core.setColorAt(i, k < a.z ? P : Q); }); g.add(core);
  const heart = parts.heart = Math.max(...pts.map(p => p.length())) + r, halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: L.glow, color: '#ff9a6b', opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); halo.scale.setScalar(heart * 5); halo.userData.own = 1; g.add(halo);
  if (cloud) { core.scale.setScalar(.5); halo.scale.multiplyScalar(.5); }
  const shells = a.shells, S = shells.length, outer = .95 + S * .12, tick = []; parts.fill = outer * 1.04;
  if (!S) { /* a bare nucleus */ } else if (cloud) {
    const { pos, col } = cloudOf(a, outer * 1.05), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const dots = new THREE.Points(geo, new THREE.PointsMaterial({ map: L.glow, size: .07, vertexColors: true, transparent: true, opacity: .75, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false })); dots.userData.own = 1; g.add(dots);
    tick.push(t => { dots.rotation.y = t * .1; dots.material.opacity = .68 + Math.sin(t * 2.3) * .1; });
  } else {
    const rings = shells.map((n, i) => { const R = lerp(heart + .22, outer, S < 2 ? 1 : i / (S - 1)), o = new THREE.Group(); o.rotation.set(1.15 + Math.sin(i * 2.1) * .55, 0, i * 1.05 + .3);      const ring = new THREE.Mesh(new THREE.TorusGeometry(R, .009, 6, 96).rotateX(Math.PI / 2), light(i === S - 1 ? '#8ff4ff' : '#3fb4d8', { opacity: .9 })); ring.userData.own = 1; o.add(ring); g.add(o); return { o, R, n }; });
    const dot = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ map: L.glow, size: .24, color: '#e8fdff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false })); dot.frustumCulled = false; dot.userData.own = 1; dot.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array((a.e ?? a.z) * 3), 3)); g.add(dot); parts.dots = dot; parts.outer = outer; const top = S - 1; parts.jump = () => { parts.up = 1; };
    const w = V(); let before = 0; tick.push(t => { const dt = Math.min(.1, t - before); before = t; if (parts.up > 0) { parts.up -= dt * .7; if (parts.up <= 0) parts.fell?.(); } let i = 0; const p = dot.geometry.attributes.position; rings.forEach((s, k) => { for (let e = 0; e < s.n; e++) { const u = e / s.n * TAU + t * (1.5 - k * .14) * (k % 2 ? -1 : 1); const R = s.R + (k === top && !e && parts.up > 0 ? Math.min(1, (1 - parts.up) * 5) * .45 : 0); w.set(Math.cos(u) * R, 0, Math.sin(u) * R).applyEuler(s.o.rotation); p.setXYZ(i++, w.x, w.y, w.z); } }); p.needsUpdate = true; });
  }
  if (a.radio) { const ray = new THREE.Sprite(new THREE.SpriteMaterial({ map: L.glow, color: '#b8ff5c', blending: THREE.AdditiveBlending, depthWrite: false, fog: false })), d = V(0, 1, 0); ray.userData.own = 1; ray.scale.setScalar(.2); g.add(ray); let last = -1; tick.push(t => { const n = Math.floor(t / 1.7), u = t / 1.7 % 1; if (n !== last) { last = n; d.randomDirection(); } ray.position.copy(d).multiplyScalar(heart + u * 2.6); ray.material.opacity = 1 - u; }); }
  parts.tick = t => { core.rotation.set(t * .3, t * .5, 0); for (const f of tick) f(t); }; return parts;
}
// Only the middle, big enough to see each proton and neutron.
export function nucleusModel(a) {
  const L = looks(), N = a.mass, r = 1.45 / Math.max(1.6, Math.cbrt(N / .62)), pts = pack(N, r), g = new THREE.Group(), q = new THREE.Object3D(), balls = new THREE.InstancedMesh(N > 90 ? L.simple : L.round, L.ball, N), order = pts.map((_, i) => i), seed = pts.map(() => Math.random() * 9); for (let i = N - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const kind = []; order.forEach((i, k) => { kind[i] = k < a.z ? 'proton' : 'neutron'; balls.setColorAt(i, new THREE.Color(k < a.z ? '#ff5a4d' : '#7f96b8')); }); g.add(balls); const signs = N <= 60 ? kind.map(k => { const o = new THREE.Sprite(letter(k === 'proton' ? '+' : '0')); g.add(o); return o; }) : [], eye = V(), d = V();
  return { g, size: 1.8, balls, kind, tick(t, dt, camera) { eye.copy(camera.position); g.worldToLocal(eye); pts.forEach((p, i) => { q.position.copy(p).multiplyScalar(1 + Math.sin(t * 5 + seed[i]) * .025); q.scale.setScalar(r); q.updateMatrix(); balls.setMatrixAt(i, q.matrix); if (signs[i]) { d.subVectors(eye, q.position).normalize(); signs[i].position.copy(q.position).addScaledVector(d, r * 1.03); signs[i].scale.setScalar(r * 1.3); } }); balls.instanceMatrix.needsUpdate = true; balls.boundingSphere = null; } };
}
// Three quarks, held by the strong force, which works like springs that never let go.
export function quarkModel(kind) {
  const L = looks(), g = new THREE.Group(), types = kind === 'proton' ? ['u', 'u', 'd'] : ['u', 'd', 'd'], tint = ['#ff6b5e', '#5fe08a', '#6aa8ff'], skin = new THREE.Mesh(L.round, light(kind === 'proton' ? '#ff5a4d' : '#7f96b8', { opacity: .16 })); skin.scale.setScalar(1.75); g.add(skin);
  const quarks = types.map((k, i) => { const m = new THREE.InstancedMesh(L.round, L.ball, 1); m.setColorAt(0, new THREE.Color(tint[i])); m.setMatrixAt(0, new THREE.Matrix4()); m.frustumCulled = false; m.scale.setScalar(.34); const s = new THREE.Sprite(letter(k)); s.scale.setScalar(.6); g.add(m, s); return { m, s }; });
  const springs = [0, 1, 2].map(() => { const o = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(61 * 3), 3)), new THREE.LineBasicMaterial({ color: '#ffe45c', fog: false, toneMapped: false })); o.frustumCulled = false; o.userData.own = 1; g.add(o); return o; }), eye = V(), d = V(), a = V(), b = V();
  return { g, size: 1.9, tick(t, dt, camera) {
    eye.copy(camera.position); g.worldToLocal(eye); quarks.forEach(({ m, s }, i) => { const u = i * TAU / 3 + t * .8, r = .78 + Math.sin(t * 2.3 + i * 2) * .16; m.position.set(Math.cos(u) * r, Math.sin(t * 1.7 + i * 2.4) * .4, Math.sin(u) * r); d.subVectors(eye, m.position).normalize(); s.position.copy(m.position).addScaledVector(d, .37); });
    springs.forEach((o, i) => { const p = quarks[i].m.position, q = quarks[(i + 1) % 3].m.position, at = o.geometry.attributes.position; d.subVectors(q, p).normalize(); a.crossVectors(d, UP).normalize(); b.crossVectors(d, a); for (let k = 0; k <= 60; k++) { const u = k / 60, w = Math.sin(u * Math.PI) * .09, f = u * TAU * 8 + t * 6; at.setXYZ(k, lerp(p.x, q.x, u) + (a.x * Math.cos(f) + b.x * Math.sin(f)) * w, lerp(p.y, q.y, u) + (a.y * Math.cos(f) + b.y * Math.sin(f)) * w, lerp(p.z, q.z, u) + (a.z * Math.cos(f) + b.z * Math.sin(f)) * w); } at.needsUpdate = true; });
  } };
}
// A molecule seen by its electrons: shared pairs fly round both atoms, the others stay with their own atom.
const PAIRS = { shared: '#ffd23f', own: '#7dff9a', deep: '#7fe9ff' };
export function electronModel(t) {
  const L = looks(), { own, deep } = electronsOf(t), n = t.sy.length, g = new THREE.Group(), q = new THREE.Object3D(), balls = new THREE.InstancedMesh(L.round, L.ball, n), near = t.sy.map(() => []), paths = []; for (const [i, j] of t.held) { near[i].push(j); near[j].push(i); }
  const core = t.sy.map(s => s === 'H' ? .1 : .13 + .03 * BY[s].shells.length); t.sy.forEach((s, i) => { q.position.copy(t.at[i]); q.scale.setScalar(core[i]); q.updateMatrix(); balls.setMatrixAt(i, q.matrix); balls.setColorAt(i, colorOf(s)); }); g.add(balls);
  const cross = d => V().crossVectors(d, Math.abs(d.y) < .9 ? UP : V(1)).normalize();
  for (const [i, j, o] of t.held) { const d = V().subVectors(t.at[j], t.at[i]), len = d.length(), mid = V().lerpVectors(t.at[i], t.at[j], .5); d.normalize(); const s = cross(d), u = V().crossVectors(d, s); for (let m = 0; m < o; m++) { const w = m / o * Math.PI, side = s.clone().multiplyScalar(Math.cos(w)).addScaledVector(u, Math.sin(w)); for (const h of [0, Math.PI]) paths.push({ c: mid, a: d.clone().multiplyScalar(len * .5 + .13), b: side.clone().multiplyScalar(.2 + o * .06), h: h + m, v: 2.3, k: 'shared' }); } }
  t.sy.forEach((s, i) => {
    const R = core[i] + .3 + .06 * BY[s].shells.length, many = Math.ceil(own[i] / 2), fixed = near[i].map(k => V().subVectors(t.at[k], t.at[i]).normalize()), pts = Array.from({ length: many }, () => V().randomDirection()), f = V(), d = V(); // pairs push each other away and find their places
    for (let k = 0; k < 160; k++) for (const p of pts) { f.set(0, 0, 0); for (const o of [...fixed, ...pts]) if (o !== p) { d.subVectors(p, o); f.addScaledVector(d, 1 / Math.max(.05, d.lengthSq() * d.length())); } p.addScaledVector(f, .06).normalize(); }
    pts.forEach((p, k) => { const s = cross(p), u = V().crossVectors(p, s), c = t.at[i].clone().addScaledVector(p, R), two = own[i] - k * 2 > 1; for (const h of two ? [0, Math.PI] : [0]) paths.push({ c, a: s.clone().multiplyScalar(.13), b: u.clone().multiplyScalar(.13), h: h + i, v: 3, k: 'own' }); });
    let left = deep[i], ring = 0; const rings = BY[s].shells.slice(0, -1); for (const c of rings) { const e = Math.min(c, left); left -= e; const r = core[i] + .06 + .06 * ring++, a = V(Math.cos(i + ring), .5, Math.sin(i + ring)).normalize(), b = cross(a); for (let k = 0; k < e; k++) paths.push({ c: t.at[i], a: a.clone().multiplyScalar(r), b: b.clone().multiplyScalar(r), h: k / e * TAU, v: 3.4, k: 'deep' }); }
  });
  const pos = new THREE.BufferAttribute(new Float32Array(paths.length * 3), 3), col = new Float32Array(paths.length * 3), geo = new THREE.BufferGeometry(); paths.forEach((p, i) => new THREE.Color(PAIRS[p.k]).toArray(col, i * 3)); geo.setAttribute('position', pos); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const dots = new THREE.Points(geo, new THREE.PointsMaterial({ map: L.glow, size: n < 8 ? .27 : .17, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false })); dots.frustumCulled = false; dots.userData.own = 1; g.add(dots);
  const loops = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: .38, fog: false, toneMapped: false, depthWrite: false })), lp = [], lc = [], cc = new THREE.Color(); paths.forEach((p, i) => { if (p.k === 'deep' || (p.k === 'shared' && i % 2)) return; cc.set(PAIRS[p.k]); for (let k = 0; k < 40; k++) for (const e of [k, k + 1]) { const w = e / 40 * TAU; lp.push(p.c.x + p.a.x * Math.cos(w) + p.b.x * Math.sin(w), p.c.y + p.a.y * Math.cos(w) + p.b.y * Math.sin(w), p.c.z + p.a.z * Math.cos(w) + p.b.z * Math.sin(w)); lc.push(cc.r, cc.g, cc.b); } }); loops.geometry.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); loops.geometry.setAttribute('color', new THREE.Float32BufferAttribute(lc, 3)); loops.userData.own = 1; g.add(loops);
  const signs = n <= 30 ? t.sy.map(s => { const o = new THREE.Sprite(letter(s)); g.add(o); return o; }) : [], eye = V(), d = V(), size = Math.max(1.1, ...t.at.map(p => p.length() + .5));
  return { g, size, balls, near, at: t.at, sy: t.sy, held: null, count: paths.length, tick(time, dt, camera) { paths.forEach((p, i) => { const w = p.h + time * p.v, c = Math.cos(w), s = Math.sin(w); pos.setXYZ(i, p.c.x + p.a.x * c + p.b.x * s, p.c.y + p.a.y * c + p.b.y * s, p.c.z + p.a.z * c + p.b.z * s); }); pos.needsUpdate = true; eye.copy(camera.position); g.worldToLocal(eye); signs.forEach((o, i) => { d.subVectors(eye, t.at[i]).normalize(); o.position.copy(t.at[i]).addScaledVector(d, core[i] * 1.05); o.scale.setScalar(core[i] * 2); }); } };
}
// Many of them in a glass box. Heat decides: they hold their places, roll over each other, or fly free.
export function crowdModel(t, wide) {
  shapeOf(t); const L = looks(), n = 48, m = t.sy.length, g = new THREE.Group(), balls = new THREE.InstancedMesh(m > 4 ? L.simple : L.round, L.ball, n * m), q = new THREE.Object3D(), S = .5, box = V(clamp(1.6 * wide, 1.08, 2.7), 1.6, 1.15), reach = Math.max(...t.at.map((p, i) => p.length() + BY[t.sy[i]].reach * .72)), k = S * .56 / reach, heavy = t.sy.reduce((a, s) => a + (parseFloat(String(BY[s].weight).replace('[', '')) || 1), 0);
  for (let i = 0; i < n; i++) t.sy.forEach((s, j) => balls.setColorAt(i * m + j, colorOf(s))); balls.frustumCulled = false; g.add(balls); const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(box.x * 2, box.y * 2, box.z * 2)), new THREE.LineBasicMaterial({ color: '#7deeff', transparent: true, opacity: .55, fog: false, toneMapped: false })); edge.userData.own = 1; g.add(edge);
  const all = Array.from({ length: n }, (_, i) => { const home = V((i % 4 - 1.5) * S, -box.y + S * (.55 + Math.floor(i / 16)), (Math.floor(i / 4) % 4 - 1.5) * S); return { p: V((Math.random() - .5) * 1.8 * box.x, (Math.random() - .5) * 1.8 * box.y, (Math.random() - .5) * 1.8 * box.z), v: V().randomDirection(), home, r: new THREE.Quaternion().random(), w: V().randomDirection(), still: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, (i + Math.floor(i / 4) + Math.floor(i / 16)) % 2 * Math.PI / 2, 0)) }; }), d = V(), turn = new THREE.Quaternion(), e = V();
  const M = { g, size: 1.72, crowd: true, balls, deg: 25, all, scale: () => 1, speed: () => Math.sqrt(8 * 8.314 * (M.deg + 273.15) / (Math.PI * heavy / 1000)) };
  M.tick = (time, dt0) => {
    const state = phase(t, M.deg), K = Math.max(4, M.deg + 273), fast = clamp(1.5 * Math.sqrt(K / 300) * (28 / heavy) ** .25, .7, 3.6), dt = dt0 / 2;
    for (let step = 0; step < 2; step++) {
      for (let i = 0; i < n; i++) { const a = all[i]; for (let j = 0; j < i; j++) { const b = all[j]; d.subVectors(a.p, b.p); const l = d.length() || .01; if (l < S * .96) { d.multiplyScalar(1 / l); const push = (S * .96 - l) * 60 * dt; a.v.addScaledVector(d, push); b.v.addScaledVector(d, -push); } else if (state === 'liquid' && l < S * 1.6) { d.multiplyScalar(1 / l); a.v.addScaledVector(d, -1.1 * dt); b.v.addScaledVector(d, 1.1 * dt); } } }
      for (const a of all) {
        if (state === 'solid') { d.subVectors(a.home, a.p); a.v.addScaledVector(d, 46 * dt).multiplyScalar(Math.exp(-dt * 5)).addScaledVector(e.randomDirection(), 1.1 * Math.sqrt(dt) * .35); a.r.slerp(a.still, 1 - Math.exp(-dt * 4)); }
        else { if (state === 'liquid') { a.v.y -= 5 * dt; a.v.multiplyScalar(Math.exp(-dt * 2.2)).addScaledVector(e.randomDirection(), 1.5 * Math.sqrt(dt)); } else { const s = a.v.length() || .01; a.v.multiplyScalar(lerp(1, fast / s, 1 - Math.exp(-dt * 2))); } turn.setFromAxisAngle(a.w, dt * (state === 'gas' ? 2.6 : 1.1)); a.r.premultiply(turn); }
        a.p.addScaledVector(a.v, dt); for (const x of ['x', 'y', 'z']) { const lim = box[x] - S * .5; if (Math.abs(a.p[x]) > lim) { a.p[x] = Math.sign(a.p[x]) * lim; if (a.v[x] * a.p[x] > 0) a.v[x] *= state === 'gas' ? -1 : -.2; } }
      }
    }
    all.forEach((a, i) => t.sy.forEach((s, j) => { q.position.copy(t.at[j]).multiplyScalar(k).applyQuaternion(a.r).add(a.p); q.scale.setScalar(BY[s].reach * .72 * k); q.updateMatrix(); balls.setMatrixAt(i * m + j, q.matrix); })); balls.instanceMatrix.needsUpdate = true; balls.boundingSphere = null;
  };
  return M;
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
export function sizes(sy, at, held, solid) {
  let fit = 1; if (solid && held.length) { fit = 9; for (const [i, j] of held) fit = Math.min(fit, at[i].distanceTo(at[j]) / (BY[sy[i]].bond + BY[sy[j]].bond)); }
  const ball = sy.map(s => .2 + .22 * BY[s].bond), full = sy.map(s => solid ? BY[s].bond * fit : BY[s].reach), size = Math.max(1.7, ...at.map((p, i) => p.length() + ball[i])), wide = Math.max(size, ...at.map((p, i) => p.length() + full[i])); return { ball, full, size, wide };
}
export function thingModel(sy, at, held, { from, solid } = {}) {
  const L = looks(), n = sy.length, g = new THREE.Group(), balls = new THREE.InstancedMesh(n > 70 ? L.simple : L.round, L.ball, n), q = new THREE.Object3D(), near = sy.map(() => []);
  for (const [i, j] of held) { near[i].push(j); near[j].push(i); }
  const { ball, full, size, wide } = sizes(sy, at, held, solid);
  sy.forEach((s, i) => balls.setColorAt(i, colorOf(s))); g.add(balls);
  const sticks = []; for (const [i, j, o] of held) { const d = V().subVectors(at[j], at[i]).normalize(), k = near[i].find(m => m !== j) ?? near[j].find(m => m !== i), other = k !== undefined ? V().subVectors(at[k], at[near[i].includes(k) ? i : j]).normalize() : V(.3, 1, .2); let side = V().crossVectors(d, other); if (side.length() < .1) side.crossVectors(d, Math.abs(d.y) < .9 ? UP : V(1)); side = V().crossVectors(d, side.normalize()).normalize(); for (let m = 0; m < o; m++) for (const half of [0, 1]) sticks.push({ i, j, half, off: side.clone().multiplyScalar((m - (o - 1) / 2) * .2), r: o > 1 ? .065 : .1 }); }
  const rods = sticks.length ? new THREE.InstancedMesh(L.rod, L.ball, sticks.length) : null; if (rods) { sticks.forEach((s, k) => rods.setColorAt(k, colorOf(sy[s.half ? s.j : s.i]))); rods.frustumCulled = false; g.add(rods); }
  const signs = n <= 90 ? sy.map(s => { const o = new THREE.Sprite(letter(s)); g.add(o); return o; }) : [];
  const now = at.map(p => p.clone()), seed = at.map(() => Math.random()), start = at.map((p, i) => from?.[i] || p.clone().normalize().multiplyScalar(size * (1.6 + seed[i])).applyAxisAngle(UP, 1 + seed[i] * 2)); let u = from === undefined ? 9 : 0, mix = 0, drawn = '';
  const push = at.map(() => V()); let boom = 9;
  const M = { blast(p, whole) { boom = 0; const h = at[p]; at.forEach((q, i) => { const d = V().subVectors(q, h), l = d.length(), w = whole ? 1 : Math.exp(-l * l / (size * size * .12)); push[i].copy(l < .01 ? V().randomDirection() : d.normalize()).addScaledVector(V().randomDirection(), .35).multiplyScalar(size * w * (1.1 + Math.random() * .5)); }); }, get broken() { return boom < 6; }, g, size, sy, at, near, balls, full: false, letters: n <= 24, held: null, get flying() { return u < 1.7; }, scale() { return 1.72 / lerp(size, wide, mix); } }, d = V(), e = V(), eye = V();
  M.tick = (t, dt, camera) => {
    const was = u; u += dt * .75; boom += dt; const out = boom < 6 ? (boom < .5 ? 1 - (1 - boom / .5) ** 3 : 1 - ease(clamp((boom - 4) / 2, 0, 1))) : 0; if (boom < 6.3) drawn = ''; mix += ((M.full ? 1 : 0) - mix) * (1 - Math.exp(-dt * 7)); if (was < 1.05 && u >= 1.05 && was < 5) M.done?.();
    const key = u > 1.8 && [mix.toFixed(3), M.held].join(); if (!key || key !== drawn) { drawn = key;
      for (let i = 0; i < n; i++) { const k = ease(clamp((u - seed[i] * .3) / .75, 0, 1)); now[i].lerpVectors(start[i], at[i], k).applyAxisAngle(UP, (1 - k) * 2.4).addScaledVector(push[i], out); q.position.copy(now[i]); q.quaternion.identity(); q.scale.setScalar(lerp(ball[i], full[i], mix) * (M.held === i ? 1.16 : 1)); q.updateMatrix(); balls.setMatrixAt(i, q.matrix); } balls.instanceMatrix.needsUpdate = true; balls.boundingSphere = null;
      const grow = clamp((u - 1.05) / .45, 0, 1); if (rods) { rods.visible = grow > 0; sticks.forEach((s, k) => { const a = now[s.half ? s.j : s.i], b = now[s.half ? s.i : s.j]; d.subVectors(b, a); const len = d.length() > 1.3 * at[s.i].distanceTo(at[s.j]) ? 0 : d.length() / 2 * grow; q.quaternion.setFromUnitVectors(UP, d.normalize()); q.position.copy(a).addScaledVector(d, len / 2).add(s.off); q.scale.set(s.r, Math.max(len, .001), s.r); q.updateMatrix(); rods.setMatrixAt(k, q.matrix); }); rods.instanceMatrix.needsUpdate = true; } }
    if (signs.length) { eye.copy(camera.position); g.worldToLocal(eye); signs.forEach((o, i) => { o.visible = M.letters; if (!M.letters) return; const r = lerp(ball[i], full[i], mix) * (M.held === i ? 1.16 : 1); e.subVectors(eye, now[i]).normalize(); o.position.copy(now[i]).addScaledVector(e, r * 1.03); o.scale.setScalar(Math.min(r * 1.5, .95)); }); }
  };
  return M;
}

export function sheet() { // all 118 tiles in one picture
  if (LOOK.sheet) return LOOK.sheet; const C = 170, t = LOOK.sheet = canvas(2048, 2048, x => ATOMS.forEach((a, i) => {
      const X = i % 12 * C, Y = Math.floor(i / 12) * C, k = KINDS[a.kind][1]; x.save(); x.translate(X, Y); x.fillStyle = '#07202b'; x.beginPath(); x.roundRect(5, 5, C - 10, C - 10, 16); x.fill(); x.globalAlpha = .42; x.fillStyle = k; x.fill(); x.globalAlpha = 1; x.lineWidth = 6; x.strokeStyle = k; x.stroke();
      x.fillStyle = k; x.font = '900 32px Nunito,sans-serif'; x.fillText(a.z, 17, 42); x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = '900 74px Nunito,sans-serif'; x.fillText(a.sym, C / 2, 109); let f = 25; do x.font = `800 ${f}px Nunito,sans-serif`; while (x.measureText(a.name).width > C - 22 && f-- > 12); x.fillText(a.name, C / 2, 146); x.restore();
    })); t.anisotropy = 4; return t;
}

// ---------- The lab ----------
const R = 9, STEP = .68, TILE = .63, TOP = 7.15, HALF = 8.5 * STEP / R; // the wall is part of a circle
const wallAt = (col, row, out = 0) => { const a = (col - 9.5) * STEP / R; return [V(Math.sin(a) * (R - out), TOP - (row - 1) * STEP, 3 - Math.cos(a) * (R - out)), -a]; };

export class Lab {
  constructor(world, store) {
    Object.assign(this, { world, store, set: world.story, tray: {}, clock: 0, pan: [0, 0], zoom: 1, fingers: new Map(), full: store.get('labFull', true), made: new Set(store.get('lab', []).filter(n => THINGS.some(t => t.name === n))) }); this.build(); this.buttons();
  }

  build() {
    const L = looks(), root = this.root = new THREE.Group(), cyan = '#5fe9ff';
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.45, .34, 48), new THREE.MeshStandardMaterial({ color: '#26343d', metalness: .75, roughness: .35 })); pad.position.y = .1; pad.receiveShadow = true; root.add(pad);
    this.spin = [[2.12, .035, .29], [1.72, .02, .29], [1.1, .028, .29]].map(([r, w, y], i) => { const o = new THREE.Mesh(new THREE.RingGeometry(r - w, r + w, 72, 1, 0, i ? TAU * .8 : TAU), light(cyan, { opacity: .9 })); o.rotation.x = -Math.PI / 2; o.position.y = y; root.add(o); return o; });
    const cone = new THREE.CylinderGeometry(1.5, 1.1, 1.5, 48, 1, true), c = []; for (let i = 0, p = cone.attributes.position; i < p.count; i++) { const k = p.getY(i) > 0 ? 0 : .3; c.push(.12 * k, .5 * k, .6 * k); } cone.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); this.beam = new THREE.Mesh(cone, light('#fff', { vertexColors: true })); this.beam.position.y = 1.05; root.add(this.beam);
    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: L.glow, color: '#bff6ff', blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0 })); this.flash.position.y = 2.7; root.add(this.flash); this.hold = new THREE.Group(); this.hold.position.y = 2.7; root.add(this.hold);
    // The wall of atoms: one picture for all tiles, one mesh.
    const C = 170;
    const map = sheet();
    const geo = new THREE.BufferGeometry(), pos = [], uv = [], col = [], idx = [], P = new THREE.Object3D();
    ATOMS.forEach((a, i) => { const [p, r] = wallAt(a.col, a.row); P.position.copy(p); P.rotation.y = r; P.updateMatrix(); const X = i % 12 * C / 2048, Y = 1 - Math.floor(i / 12) * C / 2048, s = C / 2048; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const w = V((u - .5) * TILE, (v - .5) * TILE, 0).applyMatrix4(P.matrix); pos.push(w.x, w.y, w.z); uv.push(X + u * s, Y - (1 - v) * s); col.push(1, 1, 1); } idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx);
    this.wall = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, vertexColors: true, transparent: true, fog: false, toneMapped: false, side: THREE.DoubleSide })); root.add(this.wall);
    this.mark = new THREE.Mesh(new THREE.PlaneGeometry(TILE * 1.25, TILE * 1.25), light('#fff', { map: canvas(64, 64, x => { x.lineWidth = 6; x.strokeStyle = '#fff'; x.beginPath(); x.roundRect(8, 8, 48, 48, 8); x.stroke(); }) })); this.mark.visible = false; root.add(this.mark);
  }
  paint(kind) { const c = this.wall.geometry.attributes.color; ATOMS.forEach((a, i) => { const v = !kind || a.kind === kind ? 1 : .16; for (let k = 0; k < 4; k++) c.setXYZ(i * 4 + k, v, v, v); }); c.needsUpdate = true; }

  // ---------- Open, close ----------
  start(show) {
    const w = this.world, s = this.set; s.open(); w.mode = 'lab'; s.stage = s.stages.vale; s.paused = false; s.rain = 0; s.clock ||= 0; w.sky.time = .02; document.body.classList.add('lab');
    const [x, z] = s.at(0, 12), [cx, cz] = s.at(0, 0); let y = -99; for (let a = 0; a < 12; a++) y = Math.max(y, heightAt(x + Math.cos(a) * 2.3, z + Math.sin(a) * 2.3)); this.root.position.set(x, y, z); this.root.rotation.y = Math.atan2(cx - x, cz - z); w.scene.add(this.root); this.root.updateMatrixWorld(true);
    w.sky.shared.uMow.value.set(...s.at(0, 9), 13); s.lamp.color.set('#8fe6ff'); s.lamp.position.copy(this.root.localToWorld(V(0, 4.6, 2.4))); s.lamp.intensity = 38;
    for (const [n, X, Z, turn, size] of [['pip', -3.7, 12.2, 128, .36], ['kee', 3.9, 12.6, 236, .5], ['tuk', -4.9, 14, 138, .36]]) s.put(n, [X, Z, turn, { size, v: 0 }]);
    this.view = null; this.rise = 0; this.wallView(); show?.(this);
  }
  leave() {
    const s = this.set; this.quiet(); this.clear(); this.world.scene.remove(this.root); this.world.camera.clearViewOffset(); s.lamp.color.set('#ffd6a0'); s.lamp.intensity = 0; if (!this.world.park?.inside) this.world.fullscreen?.(false); document.body.classList.remove('lab'); $('labType').blur(); s.close(); if (this.world.park?.inside) this.world.play(); // back to where you stood in the park
  }
  clear() { if (this.model) { this.hold.remove(this.model.g); free(this.model.g); } this.model = null; this.picked = null; }
  put(m, keep) { this.clear(); if (!keep) this.hold.quaternion.setFromEuler(new THREE.Euler(.3, .4, 0)); this.idle = 0; this.whirl = 0; this.model = m; this.hold.add(m.g); this.age = 0; this.hold.scale.setScalar(m.scale ? m.scale() : 1.72 / (m.fill || m.size)); this.hold.updateMatrixWorld(true); }
  go(mode) { // the three doors at the top, and what each shows
    this.mode = mode; this.zoom = 1; this.mark.visible = mode === 'atom'; const lib = mode === 'library', wall = mode === 'wall'; $('labWall').hidden = !wall; $('labShelf').hidden = !lib; $('labPanel').hidden = wall || lib || this.full; $('labDock').hidden = wall || lib || !this.full; $('labDock').textContent = ''; $('labFull').hidden = wall || lib; $('labFull').textContent = this.full ? 'Info' : 'Full view'; $('labPanel').textContent = ''; $('labPanel').scrollTop = 0; $('labTouch').hidden = lib; $('labToast').classList.remove('on');
    for (const [id, on] of [['labAtoms', wall || mode === 'atom'], ['labMix', mode === 'mix'], ['labLib', lib || mode === 'thing']]) $(id).setAttribute('aria-pressed', on); this.quiet();
  }

  // ---------- The wall ----------
  wallView(adding = false) { this.clear(); this.adding = adding; this.go('wall'); if (adding) { $('labMix').setAttribute('aria-pressed', true); $('labAtoms').setAttribute('aria-pressed', false); } this.kind = null; this.paint(); this.pan = [-1, 0]; $('labType').value = ''; this.search(); this.wallNote(); for (const b of $('labKinds').children) b.setAttribute('aria-pressed', false); }
  wallNote() { $('labDone').hidden = !this.adding; const n = total(this.tray); $('labDone').textContent = n ? `Done: ${Object.entries(this.tray).map(([s, k]) => s + (k > 1 ? ' ×' + k : '')).join(', ')}` : 'Done'; $('labSay').textContent = this.adding ? 'Touch atoms to add them' : innerWidth < innerHeight ? 'Drag to see all 118 atoms. Touch one.' : 'Touch an atom to open it'; }
  search() { const q = $('labType').value.trim().toLowerCase(), box = $('labFound'); box.textContent = ''; if (!q) return []; const hit = ATOMS.filter(a => a.sym.toLowerCase() === q || a.name.toLowerCase().startsWith(q) || String(a.z) === q || (a.hindi && a.hindi.startsWith(q)) || (HOME[a.sym] || '').startsWith(q) && HOME[a.sym]).slice(0, 6); for (const a of hit) { const b = make('button', `${a.sym}  ${a.name}`); b.type = 'button'; b.onclick = () => this.choose(a); box.append(b); } if (!hit.length) box.append(make('span', 'No atom with this name')); return hit; }
  choose(a) { this.tone(a.z); $('labType').blur(); if (!this.adding) return this.atomView(a); this.add(a.sym); $('labType').value = ''; this.search(); this.wallNote(); this.mark.visible = true; this.at(a); }
  at(a) { const [p, r] = wallAt(a.col, a.row, .03); this.mark.position.copy(p); this.mark.rotation.y = r; }

  // ---------- One atom ----------
  // q: how many protons, neutrons and electrons. deep: 0 the atom, 1 its nucleus, 'proton' or 'neutron' the quarks.
  atomView(base, cloud = this.cloud, q = [base.z, base.mass - base.z, base.z], deep = 0) {
    base = ATOMS[q[0] - 1]; const a = own(...q), neutrons = q[1], last = a.shells.length, same = neutrons === base.mass - base.z && q[2] === q[0], charge = q[0] - q[2], zoom = this.mode === 'atom' ? this.zoom : 1; this.atom = base; this.q = q; this.deep = deep; this.cloud = cloud; this.go('atom'); this.zoom = zoom; this.at(a); this.put(deep === 1 ? nucleusModel(a) : deep ? quarkModel(deep) : atomModel(a, cloud), true); const p = $('labPanel');
    const title = deep === 1 ? `Inside ${a.name}: the nucleus` : deep ? `Inside a ${deep}` : a.name + (charge ? ` ion, ${charge > 0 ? '+' : '−'}${Math.abs(charge)}` : ''), kind = same ? '' : neutrons === base.mass - base.z ? (charge > 0 ? `It lost ${charge} electron${charge > 1 ? 's' : ''}, so it pulls on others.` : `It took ${-charge} extra electron${charge < -1 ? 's' : ''}.`) : a.known ? 'Nature has this kind.' : 'Nature does not keep this kind: it breaks apart, or cannot exist.';
    const line = deep === 1 ? `${q[0]} proton${q[0] > 1 ? 's' : ''} (+) and ${neutrons} neutron${neutrons === 1 ? '' : 's'} (0). Touch one to look inside it.` : deep ? (deep === 'proton' ? '3 quarks: 2 up (u) and 1 down (d). A strong force holds them.' : '3 quarks: 1 up (u) and 2 down (d). A strong force holds them.') : kind || (cloud ? 'The dots show where electrons may be.' : last ? 'Touch an electron to pull it off. Pinch to go inside.' : 'No electrons left. Only the nucleus.');
    const D = this.dock(title, line), pick = make('div'); if (!deep) { this.steppers(D); this.button(pick, 'Before', () => this.atomView(ATOMS[(a.z + 116) % 118])); this.button(pick, 'Go inside', () => this.dive(1)); this.button(pick, cloud ? 'Rings' : 'Cloud', () => this.atomView(base, !cloud, q)); if (!cloud && last) this.button(pick, 'Light', () => this.shineOn()); if (!same) this.button(pick, 'Normal', () => this.atomView(base)); this.button(pick, 'Mix', () => { this.add(a.sym); this.mixView(); }); this.button(pick, 'Next', () => this.atomView(ATOMS[a.z % 118])); } else { this.button(pick, 'Go out', () => this.dive(-1)); if (deep === 1) { this.button(pick, 'Inside a proton', () => this.atomView(base, cloud, q, 'proton')); if (neutrons) this.button(pick, 'Inside a neutron', () => this.atomView(base, cloud, q, 'neutron')); } } D.append(pick);
    const top = make('div', undefined, 'top'), tag = make('b', a.sym, 'tag'), name = make('div'); tag.style.borderColor = KINDS[a.kind][1]; name.append(make('h2', a.name), make('small', `Atom ${a.z}${a.hindi ? '  ' + a.hindi : ''}`)); top.append(tag, name); p.append(top, make('p', a.about));
    const flip = make('div', undefined, 'pair'); for (const [t, v] of [['Rings', false], ['Cloud', true]]) { const b = make('button', t); b.setAttribute('aria-pressed', !!cloud === v); b.onclick = () => { this.click(); this.atomView(base, v, q); }; flip.append(b); } p.append(flip); this.steppers(p); this.button(p, deep ? 'Go out' : 'Go inside', () => this.dive(deep ? -1 : 1), 'wide'); p.append(make('p', deep ? line : kind, 'note'));
    if (cloud) { const k = make('p', undefined, 'keys'); for (const l of new Set(a.sub.map(s => s[1]))) { const i = make('span', l + ' cloud'); i.style.setProperty('--c', CLOUD[l]); k.append(i); } p.append(k); }
    else { const k = make('p', undefined, 'keys'); for (const [t, c] of [['Proton', '#ff5a4d'], ['Neutron', '#7f96b8'], ['Electron', '#d8fbff']]) { const i = make('span', t); i.style.setProperty('--c', c); k.append(i); } p.append(k); }
    const dl = make('dl'); for (const [k, v] of [['Protons', a.z], ['Neutrons', neutrons], ['Electrons', q[2]], ['Electrons in each ring', a.shells.join(', ') || 'None'], ['Weight', a.weight], ['In a normal room', a.state], ['Family', KINDS[a.kind][0]], ...(a.radio ? [['Radioactive', 'Yes, it slowly breaks']] : [])]) dl.append(make('dt', k), make('dd', String(v))); p.append(dl);
    const act = make('div', undefined, 'acts'); this.button(act, 'Add to mix', () => { this.add(a.sym); this.mixView(); }, 'main'); this.button(act, 'Walk to it', () => this.world.walkTo(a.name)); this.button(act, 'Before', () => this.atomView(ATOMS[(a.z + 116) % 118])); this.button(act, 'Next', () => this.atomView(ATOMS[a.z % 118])); this.button(act, 'Listen', () => this.speak(`${a.name}. ${a.about}`)); p.insertBefore(act, flip);
    const uses = THINGS.filter(t => t.need[a.sym]).sort((x, y) => total(x.need) - total(y.need)).slice(0, 5); if (uses.length) { p.append(make('h3', 'You can find it in')); const u = make('div', undefined, 'chips'); for (const t of uses) this.button(u, t.name, () => this.thingView(t)); p.append(u); }
    p.append(make('p', cloud ? 'The dots show where electrons may be. This is a simple model.' : `The middle has ${a.z} proton${a.z > 1 ? 's' : ''}${neutrons ? ` and ${neutrons} neutron${neutrons > 1 ? 's' : ''}` : ''}. In a real atom the rings are about ten thousand times wider than the middle, and electrons are more like a cloud.`, 'note')); if (last) this.age = 0;
  }

  dock(name, text) { const d = $('labDock'), t = make('p'); t.append(make('b', name + ' '), text); t.id = 'labLine'; d.append(t); return d; }
  steppers(to) { const row = make('div', undefined, 'steps'); ['proton', 'neutron', 'electron'].forEach((n, k) => { const r = make('span'); for (const by of [-1, 1]) this.button(r, by > 0 ? '+' : '−', () => this.change(k, by)).setAttribute('aria-label', `${by > 0 ? 'Add' : 'Remove'} one ${n}`); r.insertBefore(make('b', `${this.q[k]} ${n}${this.q[k] === 1 ? '' : 's'}`), r.lastChild); row.append(r); }); to.append(row); }
  change(k, by, from) {
    const q = [...this.q]; q[k] += by; if (q[0] < 1 || q[0] > 118 || q[1] < 0 || q[1] > 190 || q[2] < 0 || q[2] > 118 || q[2] > q[0] + 3) return this.say(k === 2 && by > 0 ? 'It cannot hold more electrons.' : 'It cannot change more.');
    const turn = this.hold.quaternion.clone(), old = this.atom; this.atomView(this.atom, this.cloud, q); this.hold.quaternion.copy(turn); this.age = 9; if (from || by < 0) { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: LOOK.glow, color: ['#ff5a4d', '#a9c0e6', '#e8fdff'][k], blending: THREE.AdditiveBlending, depthWrite: false, fog: false })), c = V(0, 2.7, 0), at = from || c.clone(); o.position.copy(at); o.scale.setScalar(.45); this.root.add(o); const v = from ? at.clone().sub(c).normalize() : V().randomDirection(); (this.flying ||= []).push({ o, v: v.multiplyScalar(4), t: 0 }); }
    this.tone(by > 0 ? 14 : 4); if (this.atom !== old) this.say(`Now it is ${this.atom.name}!`);
  }
  dive(by) { if (this.mode !== 'atom') return; const { atom, cloud, q, deep } = this, to = by > 0 ? (deep === 0 ? 1 : deep === 1 ? 'proton' : null) : deep === 0 ? null : deep === 1 ? 0 : 1; if (to === null) return; this.atomView(atom, cloud, q, to); this.zoom = by > 0 ? 1.35 : .6; this.tone(by > 0 ? 16 : 2); }
  shineOn() { const c = { H: ['#ff4b5c', 'red'], Li: ['#ff3355', 'red'], Na: ['#ffd23f', 'yellow'], Ne: ['#ff6a3c', 'orange-red'], K: ['#c79bff', 'violet'], Ca: ['#ff8a4a', 'orange-red'], Cu: ['#4ff0a0', 'green'], Sr: ['#ff3b3b', 'red'], Ba: ['#9dff5a', 'green'], He: ['#ffe08a', 'yellow'], Hg: ['#8fb8ff', 'blue'] }[this.atom.sym]; this.say('Light pushes an electron up to a bigger ring.'); this.model.jump?.(); this.model.fell = () => { this.flash.material.color.set(c?.[0] || '#ffffff'); this.flashAge = 0; this.tone(12); this.say(`It falls back and gives light.${c ? ` ${this.atom.name} is known for ${c[1]} light.` : ''}`); }; }

  // ---------- Mixing ----------
  add(s, n = 1) { const k = (this.tray[s] || 0) + n; if (total(this.tray) + n > 99) return this.say('The table is full. 99 atoms is the most.'); if (k > 0) this.tray[s] = k; else delete this.tray[s]; }
  say(t) { const e = $('labToast'); e.textContent = t; e.classList.add('on'); clearTimeout(this.toastEnd); this.toastEnd = setTimeout(() => e.classList.remove('on'), 2600); }
  loose() { // the atoms float round the table
    const sy = Object.entries(this.tray).flatMap(([s, k]) => Array(k).fill(s)).slice(0, 90), n = sy.length, far = n < 2 ? 0 : Math.max(1.05, Math.sqrt(n) * .55); this.seats = sy.map((s, i) => { const y = n < 2 ? 0 : 1 - (i + .5) / n * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996; return V(Math.cos(a) * r, y * .75, Math.sin(a) * r).multiplyScalar(far); }); this.sy = sy; return sy;
  }
  mixView() {
    this.go('mix'); const sy = this.loose(); if (sy.length) this.put(thingModel(sy, this.seats, [])); else this.clear(); if (this.model) this.model.letters = true; const D = this.dock(sy.length ? Object.entries(this.tray).map(([s, k]) => s + (k > 1 ? ' ×' + k : '')).join(' + ') : 'Mix atoms', sy.length ? 'Touch a ball to take it away.' : 'Touch atoms to add them. Try two H and one O.');
    const p = $('labPanel'), has = sy.length, can = madeFrom(this.tray); p.append(make('h2', 'Mix atoms')); if (!has) p.append(make('p', 'Touch atoms to put them on the table. Try two H and one O.'));
    const quick = make('div', undefined, 'quick'); for (const s of ['H', 'C', 'N', 'O', 'S', 'Cl', 'Na', 'Fe']) { const b = this.button(quick, s, () => { this.add(s); this.tone(BY[s].z); this.mixView(); }); b.style.setProperty('--c', KINDS[BY[s].kind][1]); b.setAttribute('aria-label', 'Add ' + BY[s].name); } this.button(quick, 'All atoms', () => this.wallView(true), 'all');
    const list = make('div', undefined, 'tray'); for (const [s, k] of Object.entries(this.tray)) { const r = make('div'); this.button(r, '−', () => { this.add(s, -1); this.mixView(); }).setAttribute('aria-label', 'Remove one ' + BY[s].name); r.append(make('b', `${s} × ${k}`)); this.button(r, '+', () => { this.add(s); this.mixView(); }).setAttribute('aria-label', 'Add one ' + BY[s].name); list.append(r); }
    if (has) { const act = make('div', undefined, 'acts'), j = this.button(act, can.length ? 'Join atoms' : 'Cannot join yet', () => this.join(), 'main'); j.disabled = !can.length; j.classList.toggle('ready', !!can.length); this.button(act, 'Clear', () => { this.tray = {}; this.mixView(); }); p.append(act); } p.append(list, quick); const row = make('div'), foot = make('div'); for (const s of ['H', 'C', 'N', 'O', 'S', 'Cl', 'Na', 'Fe']) { const b = this.button(row, s, () => { this.add(s); this.tone(BY[s].z); this.mixView(); }); b.style.borderColor = KINDS[BY[s].kind][1]; b.setAttribute('aria-label', 'Add ' + BY[s].name); } this.button(row, 'All', () => this.wallView(true)).setAttribute('aria-label', 'All atoms'); D.append(row); if (has) { if (can.length) this.button(foot, 'Join atoms', () => this.join(), 'main ready'); else for (const t of nearly(this.tray).slice(0, 3)) this.button(foot, `Make ${t.name}`, () => { this.tray = { ...t.need }; this.mixView(); }); this.button(foot, 'Clear', () => { this.tray = {}; this.mixView(); }); D.append(foot); }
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
  thingView(t, from = null, how = t.alone ? 'many' : 'ball') {
    shapeOf(t); this.thing = t; this.go('thing'); const many = !!HEAT[t.name]; this.put(how === 'electrons' ? electronModel(t) : how === 'many' ? crowdModel(t, this.world.camera.aspect > 1 ? 1.3 : .7) : thingModel(t.sy, t.at, t.held, { from, solid: !!t.cell }), false); if (how === 'full') this.model.full = true; this.model.done = () => this.shine(); const p = $('labPanel');
    { const D = this.dock(`${t.name}  ${small(t.f)}`, how === 'electrons' ? (t.alone ? 'Its electrons stay with their own atom, so it flies alone.' : 'Yellow electrons are shared and hold the atoms together. Green ones stay with one atom. Blue ones sit deep inside.') : t.about), row = make('div'), all = [...THINGS, ...GASES], at = all.indexOf(t); this.button(row, 'Before', () => this.thingView(all[(at + all.length - 1) % all.length])); for (const [text, v] of [['Balls', 'ball'], ['Full size', 'full'], ...(t.cell ? [] : [['Electrons', 'electrons']]), ...(many ? [['Many', 'many']] : [])]) this.button(row, text, () => this.thingView(t, undefined, v)).setAttribute('aria-pressed', v === how); if (how === 'many') for (const [text, by] of [['Colder', -1], ['Hotter', 1]]) this.button(row, text, () => { const r = $('labPanel').querySelector('input'), step = Math.max(10, Math.round((r.max - r.min) / 12)); r.value = +r.value + by * step; r.oninput(); }); this.button(row, 'Take apart', () => { this.tray = { ...t.need }; if (t.cell && Object.keys(t.need).length === 1) this.tray[t.f] = 2; this.mixView(); }); this.button(row, 'Next', () => this.thingView(all[(at + 1) % all.length])); D.append(row); }
    p.append(make('h2', t.name), make('p', small(t.f), 'formula'), make('p', t.about));
    const act = make('div', undefined, 'acts'); this.button(act, 'Listen', () => this.speak(`${t.name}. ${t.about}`)); this.button(act, 'Walk to it', () => this.world.walkTo(t.name)); this.button(act, 'Take apart', () => { this.tray = { ...t.need }; if (t.cell && Object.keys(t.need).length === 1) this.tray[t.f] = 2; this.mixView(); }); p.append(act);
    const flip = make('div', undefined, 'pair'); for (const [text, v] of [['Balls and sticks', 'ball'], ['Full size', 'full'], ...(t.cell ? [] : [['Electrons', 'electrons']]), ...(many ? [['Many together', 'many']] : [])]) this.button(flip, text, () => this.thingView(t, undefined, v)).setAttribute('aria-pressed', v === how); p.append(flip);
    if (how === 'electrons') { const k = electronsOf(t), keys = make('p', undefined, 'keys'); for (const [text, c, n] of [['Shared', PAIRS.shared, k.shared], ['With one atom', PAIRS.own, k.left], ['Deep inside', PAIRS.deep, k.deep.reduce((a, b) => a + b, 0)]]) if (n) { const i = make('span', `${text}: ${n}`); i.style.setProperty('--c', c); keys.append(i); } p.append(keys, make('p', k.shared ? 'Shared electrons hold the atoms together. This is a simple model.' : 'These atoms share nothing, so they fly alone.', 'note')); }
    if (how === 'many') { const [m, b] = HEAT[t.name], low = Math.max(-272, (m ?? b) - 40), high = Math.max(b + 70, 60), range = make('input'), say = make('p'); range.type = 'range'; range.min = low; range.max = high; range.value = 25; range.setAttribute('aria-label', 'Heat'); const tell = () => { const s = phase(t, +range.value); this.model.deg = +range.value; say.textContent = `${range.value} °C: ${s}${s === 'gas' ? `. Each one flies about ${Math.round(this.model.speed() * 3.6 / 10) * 10} km an hour.` : '.'}`; const b = make('b', t.name.replace(/ gas$/, '') + ' '); $('labLine').replaceChildren(b, say.textContent); }; range.oninput = tell; const row = make('div', undefined, 'chips'), set = v => { range.value = v; tell(); }; if (t.f !== 'He') this.button(row, 'Solid', () => set(Math.max(low, (m ?? b) - 20))); if (m !== null || t.f === 'He') this.button(row, 'Liquid', () => set(m === null ? b - 2 : Math.round((m + b) / 2))); this.button(row, 'Gas', () => set(b + 40)); p.append(range, say, row); tell(); }
    if ((how === 'ball' || how === 'full') && t.sy.length <= 90) { const b = this.button(p, this.model.letters ? 'Hide letters' : 'Show letters', () => { this.model.letters = !this.model.letters; b.textContent = this.model.letters ? 'Hide letters' : 'Show letters'; }, 'wide'); }
    if (how !== 'many') { const info = make('div', undefined, 'info'); info.id = 'labInfo'; info.append(make('p', 'Touch a ball to learn about it.')); p.append(info); }
    const dl = make('dl'); for (const [s, k] of Object.entries(t.need)) dl.append(make('dt', BY[s].name), make('dd', String(k))); p.append(make('h3', t.cell ? (Object.keys(t.need).length > 1 ? 'Mix of atoms' : 'Only one kind of atom') : `${total(t.need)} atoms`), dl); if (t.cell) p.append(make('p', 'A crystal repeats this pattern again and again. This is a tiny piece.', 'note'));
    const same = THINGS.filter(o => o !== t && !!o.cell === !!t.cell && o.need && Object.keys(o.need).length === Object.keys(t.need).length && Object.entries(t.need).every(([s, k]) => o.need[s] === k)); if (same.length) { p.append(make('h3', 'Same atoms, other shape')); const c = make('div', undefined, 'chips'); for (const o of same) this.button(c, o.name, () => { if (this.made.has(t.name)) this.keep(o); this.thingView(o); }); p.append(c); }
  }
  keep(t) { this.made.add(t.name); this.store.set('lab', [...this.made]); }
  pickBall(i) {
    const m = this.model, t = this.thing, a = BY[m.sy[i]], near = m.near[i], info = $('labInfo'); m.held = i; this.tone(a.z); info.textContent = ''; const angles = []; for (let x = 0; x < near.length; x++) for (let y = 0; y < x; y++) angles.push(V().subVectors(m.at[near[x]], m.at[i]).angleTo(V().subVectors(m.at[near[y]], m.at[i])) * 180 / Math.PI);
    let text = this.model.count ? `has ${BY[m.sy[i]].z} proton${a.z > 1 ? 's' : ''}. It holds ${near.length} other atom${near.length === 1 ? '' : 's'}.` : near.length ? `holds ${near.length} other atom${near.length > 1 ? 's' : ''}.` : 'stands beside the others.'; if (angles.length) { const lo = Math.min(...angles), hi = Math.max(...angles), f = v => t.sy.length <= 5 ? String(+v.toFixed(1)) : v.toFixed(0); text += hi - lo < 1.5 ? ` The angle is about ${f((hi + lo) / 2)}°.` : ` The angles are ${f(lo)}° to ${f(hi)}°.`; }
    const line = make('p'); line.append(make('b', a.name + ' '), text); info.append(line); $('labLine')?.replaceChildren(make('b', a.name + ' '), text); this.button(info, `Open ${a.name}`, () => this.atomView(a)); if (!t.cell || !near.length) return; if (m.at[i].length() > m.size * .6) info.append(make('p', 'This one is near the edge. Inside the crystal it may hold more.', 'note'));
  }
  shine() { this.flash.material.color.set('#bff6ff'); this.flashAge = 0; const S = this.world.sound; if (S.ctx) [523, 659, 784, 1047].forEach((f, i) => S.tone(f, f * 1.01, .5, 'sine', .11, i * .08)); }

  // ---------- The library ----------
  library() {
    this.clear(); this.go('library'); $('labMade').textContent = `You made ${this.made.size} of ${THINGS.length} things`; this.shelf();
  }
  shelf() {
    const q = $('labLook').value.trim().toLowerCase(), box = $('labList'); box.textContent = '';
    for (const [g, name] of Object.entries(GROUPS)) { const list = [...THINGS, ...GASES].filter(t => t.group === g && (!q || (t.name + ' ' + (ALSO[t.name] || '') + ' ' + t.f + ' ' + t.about + ' ' + name).toLowerCase().includes(q))); if (!list.length) continue; box.append(make('h3', name)); const row = make('div', undefined, 'cards'); for (const t of list) { const b = this.button(row, undefined, () => { $('labLook').blur(); this.thingView(t); }); b.append(make('b', t.name), make('span', small(t.f.replace(/ metal$/, '')))); if (this.made.has(t.name)) { b.classList.add('made'); b.append(make('i', 'Made')); } } box.append(row); }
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
  back() { if (this.mode === 'atom' && this.deep) this.dive(-1); else if (this.mode === 'atom') this.wallView(); else if (this.mode === 'thing') this.library(); else if (this.mode === 'wall' && this.adding) this.mixView(); else if (this.mode === 'wall') this.leave(); else this.wallView(); }
  key(e) {
    if (e.code === 'Escape') return this.back(); if (/INPUT/.test(e.target.tagName)) return;
    if (this.mode === 'atom' && !e.repeat && (e.code === 'ArrowRight' || e.code === 'ArrowLeft')) return this.atomView(ATOMS[(this.atom.z - 1 + (e.code === 'ArrowRight' ? 1 : 117)) % 118]);
    const d = { ArrowLeft: [-60, 0], ArrowRight: [60, 0], ArrowUp: [0, -60], ArrowDown: [0, 60] }[e.code]; if (d && this.mode !== 'library' && !e.target.closest?.('#labPanel,#labWall')) { e.preventDefault(); this.drag(this.mode === 'wall' ? -d[0] : d[0], d[1]); }
  }
  buttons() {
    const on = (id, f) => { $(id).onclick = () => { this.click(); f(); }; }; on('labAtoms', () => this.wallView()); on('labMix', () => this.mixView()); on('labLib', () => this.library()); on('labBack', () => this.back()); on('labDone', () => this.mixView()); on('labFull', () => { this.full = !this.full; this.store.set('labFull', this.full); $('labPanel').hidden = this.full; $('labDock').hidden = !this.full; $('labFull').textContent = this.full ? 'Info' : 'Full view'; });
    $('labType').oninput = () => this.search(); $('labWall').onsubmit = e => { e.preventDefault(); const [a] = this.search(); if (a) this.choose(a); }; $('labLook').oninput = () => this.shelf();
    for (const [k, [name, c]] of Object.entries(KINDS)) { const b = this.button($('labKinds'), name, () => { this.kind = this.kind === k ? null : k; this.paint(this.kind); for (const x of $('labKinds').children) x.setAttribute('aria-pressed', x === b && !!this.kind); }); b.style.setProperty('--c', c); b.setAttribute('aria-pressed', false); }
    const t = $('labTouch'), F = this.fingers, gap = () => { const [a, b] = [...F.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    t.addEventListener('pointerdown', e => { e.preventDefault(); document.activeElement?.blur?.(); try { t.setPointerCapture(e.pointerId); } catch { /* finger already gone */ } F.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (F.size === 1) this.press = { x: e.clientX, y: e.clientY, far: 0 }; else { this.press = null; this.pinch = gap(); } });
    t.addEventListener('pointermove', e => { const f = F.get(e.pointerId); if (!f) return; const dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY; if (F.size === 1) { if (this.press) { this.press.far = Math.max(this.press.far, Math.hypot(f.x - this.press.x, f.y - this.press.y)); if (this.press.far < 7) return; } this.drag(dx, dy); } else if (F.size === 2) { const g = gap(); this.near(this.pinch / Math.max(g, 1)); this.pinch = g; } });
    const up = e => { if (!F.delete(e.pointerId)) return; if (e.type === 'pointerup' && this.press && this.press.far < 7) this.tap(e.clientX, e.clientY); if (!F.size) this.press = null; }; t.addEventListener('pointerup', up); t.addEventListener('pointercancel', up);
    t.addEventListener('wheel', e => { e.preventDefault(); this.near(Math.exp(e.deltaY * .001)); }, { passive: false });
    document.addEventListener('visibilitychange', () => { if (this.world.mode === 'lab' && document.hidden) { this.quiet(); this.set.score.stop(); } });
  }
  near(k) { this.zoom = clamp(this.zoom * k, .3, 1.9); if (this.mode !== 'atom') return; if (k < 1 && this.zoom < .42) { if (this.deep === 0 || this.deep === 1) this.dive(1); } else if (k > 1 && this.zoom > 1.75 && this.deep) this.dive(-1); }
  drag(dx, dy) {
    if (this.mode === 'wall') { const k = this.perPixel || .01; this.pan[0] -= dx * k / R; this.pan[1] += dy * k; return; }
    if (this.model?.crowd) dy = 0; this.idle = 0; const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(dy * .008, dx * .008, 0)); this.hold.quaternion.premultiply(q); this.whirl = clamp(dx * .5, -6, 6);
  }
  tap(x, y) {
    const ray = this.ray ||= new THREE.Raycaster(), c = this.world.camera; ray.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), c);
    if (this.mode === 'wall') { const h = ray.intersectObject(this.wall)[0]; if (h) this.choose(ATOMS[Math.floor(h.faceIndex / 2)]); return; }
    if (this.mode === 'atom') {
      if (this.deep === 1) { const h = ray.intersectObject(this.model.balls)[0]; if (h) this.atomView(this.atom, this.cloud, this.q, this.model.kind[h.instanceId]); return; } const at = this.model.dots?.geometry.attributes.position; if (!at) return; const v = V(); let best = -1, q = 34;
      for (let i = 0; i < at.count; i++) { v.fromBufferAttribute(at, i); this.model.g.localToWorld(v).project(c); const d = Math.hypot((v.x + 1) / 2 * innerWidth - x, (1 - v.y) / 2 * innerHeight - y); if (d < q) { q = d; best = i; } } if (best >= 0) { v.fromBufferAttribute(at, best); this.change(2, -1, this.root.worldToLocal(this.model.g.localToWorld(v))); } return;
    }
    if (this.mode === 'thing' && this.model.near && !this.model.flying) { const h = ray.intersectObject(this.model.balls)[0]; if (h) this.pickBall(h.instanceId); else this.model.held = null; return; }
    if (this.mode === 'mix' && this.model) { const h = ray.intersectObject(this.model.balls)[0]; if (h) { this.click(); this.add(this.model.sy[h.instanceId], -1); this.mixView(); } }
  }

  // ---------- Every frame ----------
  room() { // the part of the screen that no panel covers
    const W = innerWidth, H = innerHeight, box = e => e.getBoundingClientRect(), top = box($('labBar')).bottom + 6;
    if (this.mode === 'wall') return [0, Math.max(top, box($('labType')).bottom + 6), W, box($('labKinds')).top]; if (this.full) { const d = box($('labDock')); return [0, 0, W, d.height ? lerp(H, d.top, .75) : H]; } if ($('labPanel').hidden) return [0, 0, W, H]; const p = box($('labPanel')); return p.width > W * .7 ? [0, top, W, p.top] : [0, top, p.left, H];
  }
  step(dt) {
    const w = this.world, s = this.set, c = w.camera; this.clock += dt; this.age += dt; s.clock += dt; s.t = 1; w.sky.time = .02; this.rise = Math.min(1, this.rise + dt * .7);
    const [x0, y0, x1, y1] = this.room(), W = innerWidth, H = innerHeight, rw = Math.max(80, x1 - x0), rh = Math.max(80, y1 - y0), tan = Math.tan(22.5 * Math.PI / 180); let p, l;
    if (this.mode === 'wall') {
      const tall = 3.95, d1 = tall / (tan * rh / H), d = clamp(d1 * this.zoom, 2.6, 13), hw = d * tan * rw / H, hh = d * tan * rh / H, most = Math.max(0, HALF + .05 - Math.max(0, hw - .2) / R * (1 - d / R * .35)), high = Math.max(0, tall - hh); this.perPixel = 2 * d * tan / H; this.pan[0] = clamp(this.pan[0], -most, most); this.pan[1] = clamp(this.pan[1], -high, high);
      const a = this.pan[0], y = 4.3 + this.pan[1], q = V(Math.sin(a) * R, y, 3 - Math.cos(a) * R); l = q; p = q.clone().add(V(-Math.sin(a) * d, 0, Math.cos(a) * d));
    } else { const d = clamp((this.full ? 1.75 : 1.95) / (tan * Math.min(rw, rh) / H), 3, 13) * this.zoom; l = V(0, 2.7, 0); p = V(Math.sin(this.clock * .13) * .5, 3.2 + Math.sin(this.clock * .17) * .15, d); }
    const ox = W / 2 - (x0 + x1) / 2, oy = H / 2 - (y0 + y1) / 2, v = this.view, k = v ? 1 - Math.exp(-dt * 4.5) : 1; this.view = v ? { p: v.p.lerp(p, k), l: v.l.lerp(l, k), x: lerp(v.x, ox, k), y: lerp(v.y, oy, k) } : { p, l, x: ox, y: oy };
    c.fov = 45; c.position.copy(this.root.localToWorld(this.view.p.clone())); c.position.y = Math.max(c.position.y, heightAt(c.position.x, c.position.z) + .8); c.lookAt(this.root.localToWorld(this.view.l.clone())); c.setViewOffset(W, H, this.view.x, this.view.y, W, H); c.updateMatrixWorld();
    const wall = this.mode === 'wall', m = this.wall.material; m.opacity += ((wall ? 1 : .16) - m.opacity) * (1 - Math.exp(-dt * 5)); this.wall.scale.y = ease(this.rise); this.mark.material.opacity = .6 + Math.sin(this.clock * 5) * .4; this.beam.visible = !wall; this.beam.material.opacity = .8 + Math.sin(this.clock * 3) * .12; this.spin.forEach((o, i) => { o.rotation.z = this.clock * [0, .35, -.6][i]; });
    if (this.model) { this.idle = (this.idle ?? 9) + dt; if (!this.fingers.size) { this.whirl = (this.whirl || 0) * Math.exp(-dt * 2.5); this.hold.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(UP, dt * (this.whirl + (this.idle > 2.5 && this.model.held == null ? .28 : 0)))); } const size = this.model.scale ? this.model.scale() : 1.72 / (this.model.fill || this.model.size); this.hold.scale.setScalar(size * ease(clamp(this.age / .45, .05, 1))); this.hold.position.y = 2.7 + Math.sin(this.clock * 1.1) * .04; this.hold.updateMatrixWorld(true); this.model.tick(this.clock, dt, c); }
    for (const f of [...(this.flying || [])]) { f.t += dt; f.o.position.addScaledVector(f.v, dt); f.o.material.opacity = clamp(1.5 - f.t, 0, 1); if (f.t > 1.5) { this.root.remove(f.o); f.o.material.dispose(); this.flying.splice(this.flying.indexOf(f), 1); } }
    this.flashAge = (this.flashAge ?? 9) + dt; const f = clamp(1 - this.flashAge / .8, 0, 1); this.flash.material.opacity = f; this.flash.scale.setScalar(3 + (1 - f) * 7);
    w.sky.shared.uSee.value.set(5, 4); w.renderer.toneMappingExposure = 1.25; s.near = this.root.position; for (const a of s.live()) s.animate(a, dt);
    s.drift(dt); s.backdrop(dt); s.score.tick('calm', !!this.utter); if (s.score.bus) s.score.bus.gain.setTargetAtTime(this.utter ? .08 : .2, w.sound.ctx.currentTime, .3);
  }
}
