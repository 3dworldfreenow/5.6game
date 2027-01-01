// The living island. Nothing here is scripted: plants, plant-eaters and hunters follow simple rules
// and the ups and downs come out of them.
//
//   Plants    Conway's Game of Life on a 10 m grid (birth on 3 neighbours, survival on 2 or 3), fed by spores and droppings.
//   Grass     logistic growth: fast when half eaten, slow when bare or full.
//   Animals   hunger, thirst, sleep, age, herds (boids), hunting packs, nests and young.
//   Balance   hunters and prey rise and fall together (Lotka-Volterra); newcomers arrive when a species is nearly gone
//             (island biogeography).
import * as THREE from 'three';
import { HALF, VOLCANO, clamp, heightAt, lerp, slopeAt, smooth } from './terrain.js';
import { fernShape, flowerShape } from './plants.js';
import { Dino, SPECIES } from './dinos.js';

const G = 90, CELL = (HALF * 2) / G, rand = Math.random;
const cellOf = (x, z) => clamp(Math.floor((z + HALF) / CELL), 0, G - 1) * G + clamp(Math.floor((x + HALF) / CELL), 0, G - 1);
const cx = c => (c % G + .5) * CELL - HALF, cz = c => (Math.floor(c / G) + .5) * CELL - HALF;
const angleTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// life: seconds of world time. cap: most the island can hold. tough: how much damage it can take. guard: how hard it hits back.
export const NEEDS = {
  rex: { life: 2600, cap: 4, tough: 3, bite: .5, clutch: 1, meat: 5, eats: 'meat' },
  raptor: { life: 1500, cap: 9, tough: .9, bite: .16, clutch: 2, meat: 1, eats: 'meat' },
  trike: { life: 2100, cap: 12, tough: 2.2, guard: .16, clutch: 2, meat: 4, eats: 'plants' },
  stego: { life: 2100, cap: 8, tough: 1.8, guard: .2, clutch: 2, meat: 4, eats: 'plants' },
  brachio: { life: 3200, cap: 8, tough: 7, guard: .1, clutch: 1, meat: 9, eats: 'trees' },
  para: { life: 1600, cap: 15, tough: 1.2, clutch: 3, meat: 3, eats: 'plants' },
  anky: { life: 2200, cap: 7, tough: 3, guard: .25, clutch: 1, meat: 3, eats: 'plants' },
  ptera: { life: 1500, cap: 10, tough: .5, clutch: 1, meat: .5, eats: 'fish' },
  elasmo: { life: 1e9, cap: 3, tough: 9, clutch: 0, meat: 5, eats: 'fish' },
};
const HOMES = { brachio: [60, -110, 80], trike: [-40, 90, 70], para: [175, -40, 80], stego: [-120, 20, 60], anky: [30, 175, 60], raptor: [-150, 130, 90], rex: [190, -165, 110], ptera: [40, 20, 190], elasmo: [390, -60, 40] };
const START = { brachio: 5, trike: 7, para: 9, stego: 5, anky: 4, raptor: 5, rex: 2, ptera: 6, elasmo: 3 };
export const WORDS = { roam: 'Wandering', drink: 'Drinking', toWater: 'Looking for water', eat: 'Eating', toFood: 'Looking for food', hunt: 'Hunting', flee: 'Running away', sleep: 'Sleeping', follow: 'Following its mother', fish: 'Fishing', rest: 'Resting' };

export class Life {
  constructor(world, light) {
    Object.assign(this, { world, light, plants: world.plants, animals: [], bodies: [], nests: [], fish: [], clock: 0, rain: 0, wet: 0, nextRain: 150, tick: 0, gen: 0, history: [], born: 0, died: 0, notes: [], arrive: 60 });
    this.makeLand(); this.makeProps(); this.makeSmallLife();
    for (const [key, n] of Object.entries(START)) for (let i = 0; i < n; i++) this.addAnimal(key, null, { age: .22 + rand() * .55 });
    for (let i = 0; i < 25; i++) this.generation();
    this.shown.set(this.fern);
    this.record();
  }

  // ---------- Land: plants, grass and the way to water ----------
  makeLand() {
    const n = G * G;
    this.fern = new Uint8Array(n); this.next = new Uint8Array(n); this.shown = new Float32Array(n); this.age = new Uint16Array(n);
    this.grass = new Float32Array(n); this.soil = new Uint8Array(n); this.toWater = new Uint16Array(n).fill(9999); this.spot = new Map();
    const open = new Uint8Array(n);
    for (let c = 0; c < n; c++) {
      const x = cx(c), z = cz(c), h = heightAt(x, z), s = slopeAt(x, z);
      open[c] = h > -.8 && s < .9 ? 1 : 0;
      this.soil[c] = h > 1.6 && s < .7 && Math.hypot(x - VOLCANO.x, z - VOLCANO.z) > 125 ? 1 : 0;
      this.grass[c] = this.soil[c] * (.5 + rand() * .4);
    }
    this.goodCells = [...this.soil.keys()].filter(c => this.soil[c]);
    // Shore spots, then a flood fill outward: every land cell learns how many steps it is from a drink.
    const queue = [];
    for (let c = 0; c < n; c++) {
      let best = null;
      for (let k = 0; k < 25; k++) {
        const x = cx(c) + (k % 5 - 2) * 2, z = cz(c) + (Math.floor(k / 5) - 2) * 2, h = heightAt(x, z);
        if (h > .15 && h < 1.1 && slopeAt(x, z) < .5) for (let a = 0; a < 8; a++) {
          const w = heightAt(x + Math.cos(a * .785) * 5, z + Math.sin(a * .785) * 5);
          if (w < -.35 && (!best || w < best.w)) best = { x, z, w, a: Math.atan2(Math.cos(a * .785), Math.sin(a * .785)) };
        }
      }
      if (best && Math.hypot(best.x, best.z) < HALF - 30) { this.spot.set(c, best); this.toWater[c] = 0; queue.push(c); }
    }
    for (let i = 0; i < queue.length; i++) {
      const c = queue[i];
      for (const d of [1, -1, G, -G]) { const q = c + d; if (q >= 0 && q < n && open[q] && this.toWater[q] === 9999) { this.toWater[q] = this.toWater[c] + 1; queue.push(q); } }
    }
  }

  seed(c, shape = [[0, 0], [1, 0], [0, 1], [-1, 1], [0, 2]]) { // the R-pentomino: five cells that keep changing for a long time
    const x = c % G, z = Math.floor(c / G), f = rand() < .5 ? -1 : 1, t = rand() < .5;
    for (const [a, b] of shape) { const i = ((x + (t ? b : a) * f + G) % G) + ((z + (t ? a : b) + G) % G) * G; if (this.soil[i]) this.fern[i] = 1; }
  }

  // One step of Conway's Game of Life.
  generation() {
    const { fern, next, soil } = this; let alive = 0;
    for (let z = 0; z < G; z++) for (let x = 0; x < G; x++) {
      const i = z * G + x; if (!soil[i]) { next[i] = 0; continue; }
      let n = 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (a || b) n += fern[((z + b + G) % G) * G + (x + a + G) % G];
      next[i] = n === 3 || (n === 2 && fern[i]) ? 1 : 0; alive += next[i];
      this.age[i] = next[i] ? this.age[i] + 1 : 0;
      if (this.age[i] > 70) next[i] = 0; // even a still life grows old
    }
    this.fern = next; this.next = fern; this.alive = alive; this.gen++;
    const want = this.goodCells.length * (.05 + this.wet * .06);
    const spores = alive < want ? 3 + Math.round((want - alive) / 25) : rand() < .4 ? 1 : 0;
    for (let i = 0; i < spores; i++) this.seed(this.goodCells[Math.floor(rand() * this.goodCells.length)]);
  }

  growGrass(dt) {
    const r = dt * lerp(.006, .02, this.wet);
    for (const c of this.goodCells) { const g = this.grass[c]; this.grass[c] = Math.min(1, g + r * (g + .05) * (1 - g) * 4); }
  }

  // ---------- Things in the world ----------
  makeProps() {
    const scene = this.world.scene;
    this.patch = new THREE.InstancedMesh(fernShape(), this.plants.low, 2600);
    this.bloom = new THREE.InstancedMesh(flowerShape(), this.plants.low, 1300); this.patch.layers.set(1); this.bloom.layers.set(1);
    for (const m of [this.patch, this.bloom]) { m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, new THREE.Color('#fff')); scene.add(m); }
    const egg = new THREE.SphereGeometry(.42, 14, 10).scale(1, 1.35, 1), shell = new THREE.MeshStandardMaterial({ color: '#efe2c0', roughness: .6 });
    const twig = new THREE.MeshStandardMaterial({ color: '#8a6238', roughness: 1 }), ring = new THREE.TorusGeometry(1.35, .3, 6, 18).rotateX(Math.PI / 2);
    this.makeNest = (n, size) => {
      const g = new THREE.Group(), r = new THREE.Mesh(ring, twig); r.position.y = .15; r.castShadow = r.receiveShadow = true; g.add(r);
      for (let i = 0; i < n; i++) { const e = new THREE.Mesh(egg, shell), a = i * 2.2; e.position.set(n > 1 ? Math.cos(a) * .6 : 0, .5, n > 1 ? Math.sin(a) * .6 : 0); e.rotation.set(.3, a, .2); e.castShadow = true; g.add(e); }
      g.scale.setScalar(size); return g;
    };
    const bone = new THREE.MeshStandardMaterial({ color: '#e9dfc6', roughness: .9 });
    this.makeBones = d => {
      const g = new THREE.Group(), L = d.model.length * d.size * .5, r = d.radius * .62;
      const add = (geo, x, y, z) => { const m = new THREE.Mesh(geo, bone); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
      add(new THREE.CylinderGeometry(r * .1, r * .07, L * 1.5, 6).rotateX(Math.PI / 2), 0, r * .95, 0);
      for (let i = 0; i < 6; i++) add(new THREE.TorusGeometry(r * (1 - Math.abs(i - 2.5) * .12), r * .07, 5, 14, Math.PI * 1.25).rotateZ(-Math.PI * .62 + Math.PI), 0, r * .1, (i - 2.5) * L * .13);
      add(new THREE.SphereGeometry(r * .42, 9, 7).scale(.8, .75, 1.5), 0, r * .4, L * .85);
      return g;
    };
    this.camp();
  }

  // An old expedition camp the jungle has taken back.
  camp() {
    let at = null;
    for (let i = 0; i < 4000 && !at; i++) { const a = i * 2.4, d = 60 + i * .06, x = Math.cos(a) * d - 20, z = Math.sin(a) * d + 60; if (heightAt(x, z) > 2.2 && Math.max(slopeAt(x, z), slopeAt(x + 14, z), slopeAt(x - 14, z), slopeAt(x, z + 14), slopeAt(x, z - 14)) < .17) at = { x, z }; }
    if (!at) return;
    this.campAt = at;
    const g = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ color: '#75583a', roughness: 1 }), cloth = new THREE.MeshStandardMaterial({ color: '#b8a878', roughness: 1, side: THREE.DoubleSide }), moss = new THREE.MeshStandardMaterial({ color: '#4c6b34', roughness: 1 }), rust = new THREE.MeshStandardMaterial({ color: '#8a5038', roughness: .8 });
    const box = (w, h, d, x, y, z, mat = wood, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, heightAt(at.x + x, at.z + z) + y, z); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    // lookout tower
    for (const [x, z] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) box(.35, 9, .35, x, 4.2, z);
    box(4.6, .3, 4.6, 0, 8.4, 0); box(4.8, .2, 4.8, .3, 11.2, 0, moss, .08, 0, .14);
    for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) box(.2, 2.6, .2, x, 9.8, z);
    for (let i = 0; i < 9; i++) box(1.1, .12, .14, 0, .8 + i * .85, 1.75);
    // tall fence with a broken gap, and a gate
    for (let i = 0; i < 15; i++) {
      const a = i / 17 * Math.PI * 2, x = Math.cos(a) * 15, z = Math.sin(a) * 15, down = i % 5 === 3;
      box(.4, 5.4, .4, x, down ? 1 : 2.4, z, wood, down ? 1.1 : (rand() - .5) * .16, a, (rand() - .5) * .16);
      if (!down && i % 5 !== 2 && i < 14) for (const y of [1.2, 2.4, 3.6, 4.7]) { const b = (i + .5) / 17 * Math.PI * 2; box(.05, .05, 5.5, Math.cos(b) * 14.9, y, Math.sin(b) * 14.9, rust, 0, -b, 0); }
      if (!down) this.world.plants.block?.(at.x + x, at.z + z, .4);
    }
    // tents, crates, a wheel-less cart
    for (const [x, z, r] of [[-8, 5, .5], [-7, -6, -.7]]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 5.4, 3, 1, false).rotateX(Math.PI / 2).rotateZ(Math.PI), cloth); t.position.set(x, heightAt(at.x + x, at.z + z) + 1.05, z); t.rotation.y = r; t.castShadow = true; g.add(t); }
    for (const [x, z, s] of [[5, 6, 1.2], [6.5, 5.6, .9], [5.4, 4.4, .8]]) box(s, s, s, x, s / 2, z, wood, 0, x, 0);
    box(2.2, .9, 4, 8, .8, -4, rust, .1, .6, .16); box(2, 1, 1.4, 7.4, 1.6, -4.8, moss, .1, .6, .16);
    g.position.set(at.x, 0, at.z); this.world.scene.add(g);
    for (const [x, z] of [[0, 0], [8, -4]]) this.world.plants.block?.(at.x + x, at.z + z, 2);
  }

  makeSmallLife() {
    const scene = this.world.scene, n = this.light ? 90 : 170;
    const body = new THREE.SphereGeometry(.5, 8, 6).scale(.35, .55, 1.2), tail = new THREE.ConeGeometry(.38, .6, 4).rotateX(Math.PI / 2).scale(.25, 1, 1).translate(0, 0, -.8);
    const merge = (...gs) => { const p = [], i = []; for (const g of gs) { const b = p.length / 3; p.push(...g.attributes.position.array); for (const k of g.index.array) i.push(k + b); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.setIndex(i); o.computeVertexNormals(); return o; };
    this.fishMesh = new THREE.InstancedMesh(merge(body, tail), new THREE.MeshStandardMaterial({ roughness: .35, metalness: .2 }), n);
    for (let i = 0; i < n; i++) {
      const f = { a: rand() * 6.28, v: 2 + rand(), jump: -1, school: i % 9 }; this.placeFish(f); this.fish.push(f);
      this.fishMesh.setColorAt(i, new THREE.Color(['#ff9a4a', '#cfe3ea', '#5fc0c9'][f.school % 3]));
    }
    const wing = new THREE.BufferGeometry();
    wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.12, .5, 0, .3, .42, 0, -.4, 0, 0, .12, 0, 0, -.12, .5, 0, .3], 3)); wing.computeVertexNormals();
    const w = this.light ? 30 : 60;
    this.wings = [1, -1].map(() => new THREE.InstancedMesh(wing, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, emissive: '#554433', emissiveIntensity: .4 }), w));
    this.flutter = Array.from({ length: w }, (_, i) => ({ x: 0, z: 0, y: 2, a: rand() * 6.28, t: rand() * 9, far: true, col: new THREE.Color(['#ffb02e', '#ff6f7d', '#7fd3ff', '#fff3d1'][i % 4]) }));
    for (const m of this.wings) this.flutter.forEach((b, i) => m.setColorAt(i, b.col));
    for (const m of [this.fishMesh, ...this.wings]) { m.frustumCulled = false; scene.add(m); }
  }
  placeFish(f) {
    const lead = this.fish.find(o => o.school === f.school && o !== f);
    for (let k = 0; k < 80; k++) {
      const lake = f.school < 5, x = lead && k < 40 ? lead.x + (rand() - .5) * 14 : lake ? 110 + (rand() - .5) * 100 : (rand() - .5) * 860, z = lead && k < 40 ? lead.z + (rand() - .5) * 14 : lake ? 40 + (rand() - .5) * 100 : (rand() - .5) * 860;
      if (heightAt(x, z) < -1.6 && Math.hypot(x, z) < HALF) { f.x = x; f.z = z; f.y = -.6; return; }
    }
    f.x = 110; f.z = 40; f.y = -.6;
  }

  smallLife(dt, focus, day) {
    const o = this.dummy ||= new THREE.Object3D();
    this.fish.forEach((f, i) => { // boids: keep with the school, turn together, stay in deep water
      const m = this.fish[(i + 9) % this.fish.length];
      f.a += clamp(angleTo(f.a, Math.atan2(m.x - f.x, m.z - f.z)) * .5 + angleTo(f.a, m.a) * .5, -1, 1) * dt * (Math.hypot(m.x - f.x, m.z - f.z) > 3 ? 1.3 : -.3) + Math.sin(this.clock * .7 + i) * dt * .5;
      const v = f.v * dt, nx = f.x + Math.sin(f.a) * v, nz = f.z + Math.cos(f.a) * v;
      if (heightAt(nx + Math.sin(f.a) * 2, nz + Math.cos(f.a) * 2) < -1.2 && Math.hypot(nx, nz) < HALF - 5) { f.x = nx; f.z = nz; } else f.a += dt * 5;
      if (f.jump < 0 && rand() < dt * .006) f.jump = 0;
      let y = -.55, tilt = 0;
      if (f.jump >= 0) { f.jump += dt; y = -.55 + 5.6 * f.jump - 5.5 * f.jump * f.jump; tilt = -Math.atan2(5.6 - 11 * f.jump, 3); if (f.jump > 1.02) f.jump = -1; }
      o.position.set(f.x, y, f.z); o.rotation.set(tilt, f.a + Math.sin(this.clock * 9 + i) * .2, 0, 'YXZ'); o.scale.setScalar(.75); o.updateMatrix(); this.fishMesh.setMatrixAt(i, o.matrix);
    });
    this.fishMesh.instanceMatrix.needsUpdate = true;
    const out = day > .4 && this.rain < .3;
    this.flutter.forEach((b, i) => {
      if (b.far || Math.hypot(b.x - focus.x, b.z - focus.z) > 42) { b.x = focus.x + (rand() - .5) * 70; b.z = focus.z + (rand() - .5) * 70; b.far = false; }
      b.t += dt; b.a += Math.sin(b.t * 1.7 + i) * dt * 3; b.x += Math.sin(b.a) * dt * 2; b.z += Math.cos(b.a) * dt * 2;
      const g = Math.max(heightAt(b.x, b.z), 0), y = g + 1.4 + Math.sin(b.t * 2.1) * .6 + (i % 3) * .6, flap = Math.sin(b.t * 17) * 1.1;
      this.wings.forEach((m, s) => { o.position.set(b.x, y, b.z); o.rotation.set(0, b.a, (s ? -1 : 1) * flap, 'YXZ'); o.scale.set(s ? -.8 : .8, .8, .8); if (!out) o.scale.setScalar(0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    });
    for (const m of this.wings) m.instanceMatrix.needsUpdate = true;
  }

  drawPatches(focus, dt) {
    const o = this.dummy ||= new THREE.Object3D(), far = this.light ? 130 : 190, n = Math.ceil(far / CELL), c0 = cellOf(focus.x, focus.z), x0 = c0 % G, z0 = Math.floor(c0 / G), tint = this.tint ||= new THREE.Color();
    let a = 0, b = 0;
    for (let c = 0; c < this.shown.length; c++) this.shown[c] += clamp(this.fern[c] - this.shown[c], -dt * .5, dt * .35);
    for (let z = Math.max(0, z0 - n); z <= Math.min(G - 1, z0 + n); z++) for (let x = Math.max(0, x0 - n); x <= Math.min(G - 1, x0 + n); x++) {
      const c = z * G + x, s = this.shown[c]; if (s < .03) continue;
      for (let k = 0; k < 9; k++) {
        const h = Math.sin(c * 12.9898 + k * 78.233) * 43758.5453, r1 = h - Math.floor(h), r2 = (r1 * 97.13) % 1, px = cx(c) + (r1 - .5) * CELL, pz = cz(c) + (r2 - .5) * CELL;
        const flower = k > 5; if (flower ? b >= 1300 : a >= 2600) continue;
        o.position.set(px, heightAt(px, pz) - .08, pz); o.rotation.set(0, r1 * 6.28, 0); o.scale.setScalar(s * (flower ? 1.5 : 1.15 + r2 * .7)); o.updateMatrix();
        if (flower) { this.bloom.setMatrixAt(b, o.matrix); this.bloom.setColorAt(b++, tint.set(['#ff8f5a', '#ffe07a', '#ff7f9f'][c % 3])); }
        else { this.patch.setMatrixAt(a, o.matrix); this.patch.setColorAt(a++, tint.setHSL(.2 + r2 * .06, .8, .72)); }
      }
    }
    this.patch.count = a; this.bloom.count = b;
    for (const m of [this.patch, this.bloom]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
  }

  // ---------- Animals: birth and death ----------
  addAnimal(key, at, { age = 0, mother = null, air = false } = {}) {
    const d = new Dino(key, 1), n = NEEDS[key], h = HOMES[key];
    Object.assign(d, { need: n, food: .55 + rand() * .4, water: .55 + rand() * .4, hp: 1, age, lifespan: n.life * (.8 + rand() * .4), female: rand() < .5, full: .9 + rand() * .16, mother, state: mother ? 'follow' : 'roam', timer: rand() * 4, think: rand(), want: 0, heading: rand() * 6.28, home: { x: h[0], z: h[1], roam: h[2] }, wait: 60 + rand() * 200, cool: rand() * 30, alarm: 0 });
    d.yaw = d.heading; d.setSize(this.sizeOf(d));
    if (at) d.pos.set(at.x, 0, at.z);
    else for (let k = 0; k < 200; k++) { const a = rand() * 6.28, q = Math.sqrt(rand()) * h[2] * (.4 + k / 100); d.pos.set(h[0] + Math.cos(a) * q, 0, h[1] + Math.sin(a) * q); if (this.world.canStand(d, d.pos.x, d.pos.z)) break; }
    if (d.spec.flies) { d.air = !at || air; d.alt = 20 + rand() * 28; d.speed = d.air ? 12 : 0; d.pos.y = Math.max(heightAt(d.pos.x, d.pos.z), 0) + (d.air ? d.alt : 0); }
    this.world.place(d, 1); this.world.scene.add(d.mesh); this.animals.push(d);
    return d;
  }
  sizeOf(d) { return d.full * lerp(.26, 1, smooth(0, .2, d.age)); }
  adult(d) { return d.age > .2; }
  count(key) { let n = 0; for (const d of this.animals) if (d.key === key) n++; return n; }

  die(d, why) {
    if (d.dead) return;
    if (d.person) return d === this.world.me ? this.world.knockedOut() : this.people.down(d, why);
    d.dead = why; this.died++; this.animals.splice(this.animals.indexOf(d), 1);
    d.speed = 0; d.meat = d.need.meat * d.size; d.rot = 0; d.fell = 0; d.graze = d.bow = d.sleep = 0; d.air = d.spec.swims; d.side = rand() < .5 ? -1 : 1;
    this.bodies.push(d);
    this.note(`${an(d)} ${why === 'age' ? 'died of old age' : why === 'gun' ? 'was shot' : why === 'hunt' ? 'was brought down by hunters' : why === 'thirst' ? 'died of thirst' : 'starved'}.`, d);
  }

  nest(mother, n) {
    const x = mother.pos.x - Math.sin(mother.yaw) * mother.radius * 1.5, z = mother.pos.z - Math.cos(mother.yaw) * mother.radius * 1.5;
    const s = this.world.canStand(mother, x, z) ? { x, z } : { x: mother.pos.x, z: mother.pos.z }, g = this.makeNest(n, clamp(mother.radius * .62, .55, 1.6));
    if (heightAt(s.x, s.z) < .6) return false;
    g.position.set(s.x, heightAt(s.x, s.z), s.z); this.world.scene.add(g);
    this.nests.push({ g, key: mother.key, n, t: 55 + rand() * 20, mother, ...s });
    this.note(`${an(mother)} laid ${n === 1 ? 'an egg' : n + ' eggs'}.`, mother); return true;
  }

  note(text, at) {
    this.notes.unshift({ text, t: this.clock }); this.notes.length = Math.min(this.notes.length, 14);
    this.world.onNote?.(text, at);
  }
  record() {
    const p = { t: this.clock, plant: 0, hunt: 0, ferns: this.alive || 0 };
    for (const d of this.animals) d.need.eats === 'meat' ? p.hunt++ : d.key !== 'elasmo' && p.plant++;
    this.history.push(p); if (this.history.length > 240) this.history = this.history.filter((_, i) => i % 2);
  }

  // ---------- One step of world time ----------
  step(dt, day) {
    this.clock += dt; this.day = day;
    this.nextRain -= dt;
    if (this.nextRain < 0) { this.raining = !this.raining; this.nextRain = this.raining ? 50 + rand() * 50 : 160 + rand() * 220; this.note(this.raining ? 'Rain is coming. The plants will grow fast.' : 'The rain has stopped.'); }
    this.rain += clamp((this.raining ? 1 : 0) - this.rain, -dt * .12, dt * .12);
    this.wet = lerp(this.wet, this.rain, 1 - Math.exp(-dt * (this.rain > this.wet ? .05 : .008)));
    if ((this.tick += dt) > 5) { this.tick = 0; this.generation(); this.growGrass(5); }
    this.plants.grow(dt, this.wet); this.people?.step(dt, day);
    if (this.clock > (this.recAt || 0)) { this.recAt = this.clock + 10; this.record(); }

    for (const d of [...this.animals]) this.live(d, dt);
    for (const n of [...this.nests]) {
      if ((n.t -= dt) > 0) continue;
      this.world.scene.remove(n.g); this.nests.splice(this.nests.indexOf(n), 1);
      for (let i = 0; i < n.n; i++) { const b = this.addAnimal(n.key, { x: n.x + (rand() - .5) * 2, z: n.z + (rand() - .5) * 2 }, { mother: n.mother }); b.food = .9; b.water = .9; this.born++; }
      this.note(`${n.n === 1 ? 'A baby' : n.n + ' baby'} ${SPECIES[n.key].name} hatched.`, n);
    }
    for (const b of [...this.bodies]) {
      b.fell = Math.min(1, b.fell + dt * 1.1); b.rot += dt; b.meat -= dt * .006 * b.need.meat;
      if (!b.remains && (b.meat <= 0 || b.rot > 170)) {
        this.world.scene.remove(b.mesh); b.dispose(); b.remains = this.makeBones(b); b.remains.position.set(b.pos.x, Math.max(heightAt(b.pos.x, b.pos.z), -.4), b.pos.z); b.remains.rotation.y = b.yaw; this.world.scene.add(b.remains); b.meat = 0; b.rot = 0;
        const c = cellOf(b.pos.x, b.pos.z); this.seed(c); for (const k of [0, 1, -1, G, -G]) if (this.soil[c + k]) this.grass[c + k] = 1; // the ground takes it back
      } else if (b.remains && b.rot > 150) { b.remains.position.y -= dt * .1; if (b.rot > 175) { this.world.scene.remove(b.remains); b.remains.traverse(o => o.geometry?.dispose()); this.bodies.splice(this.bodies.indexOf(b), 1); } }
    }
    if ((this.arrive -= dt) < 0) {
      this.arrive = 50;
      for (const key of Object.keys(START)) if (this.count(key) < (key === 'rex' ? 1 : 2) && !this.nests.some(n => n.key === key)) {
        const lone = this.animals.find(d => d.key === key); // newcomers settle where the last ones live
        for (let i = 0; i < (key === 'rex' ? 1 : 2); i++) this.addAnimal(key, null, { age: .24 + rand() * .15 }).female = lone ? !lone.female : !i;
        this.note(`New ${SPECIES[key].name} arrived on the island.`); break;
      }
    }
  }

  // ---------- What an animal decides to do ----------
  live(d, dt) {
    const s = d.spec, n = d.need, me = this.world.playing && !this.world.park?.was ? this.world.me : null; // nobody is hunted in the Atom Park
    d.age += dt / d.lifespan; d.wait -= dt; d.cool -= dt; d.alarm = Math.max(0, d.alarm - dt); d.timer -= dt; d.strike = (d.strike || 0) - dt; d.hurt = Math.max(0, (d.hurt || 0) - dt);
    if (d.age < .21) d.setSize(this.sizeOf(d));
    const calm = d.state === 'sleep' ? .35 : 1, effort = d.speed > s.walk * 1.3 ? 1.7 : 1;
    d.food -= dt / (n.eats === 'meat' ? 460 : 300) * calm * effort; d.water -= dt / (s.flies || s.swims ? 1e9 : 260) * calm * effort;
    if (d.food < 0) { d.hp += d.food * .3; d.food = 0; d.why = 'hunger'; }
    if (d.water < 0) { d.hp += d.water * .3; d.water = 0; d.why = 'thirst'; }
    if (d.food < .003) d.hp -= dt / 90; if (d.water < .003) d.hp -= dt / 70;
    if (d.food > .3 && d.water > .3 && !d.hurt) d.hp = Math.min(1, d.hp + dt / 70);
    if (d.age >= 1) return this.die(d, 'age');
    if (d.hp <= 0) return this.die(d, d.hurt ? 'hunt' : d.why || 'hunger');
    if ((d.think -= dt) < 0) { d.think = .4 + rand() * .4; this.decide(d, me); }
    if (s.flies) this.fly(d, dt); else if (s.swims) this.swim(d, dt); else this.act(d, dt, me);
    this.moveBody(d, dt, me);
  }

  threat(d, me) {
    let best = null, bd = 1e9;
    const see = (o, r) => { const q = Math.hypot(o.pos.x - d.pos.x, o.pos.z - d.pos.z); if (q < r && q < bd) { bd = q; best = o; } };
    for (const o of this.animals) if (o.need.eats === 'meat' && o !== d && o.state === 'hunt' && (o.prey === d || (o.key === 'rex' && d.key !== 'rex') || d.size < .65 || d.key === 'para')) see(o, o.prey === d ? 34 : 24);
    if (me && me.spec.hunter && me.speed > 9 && !me.air && n0(d) !== 'meat') see(me, 16 + me.radius * 3);
    return best;
  }

  decide(d, me) {
    const n = d.need, busy = d.state;
    if (d.spec.flies || d.spec.swims) {
      if (d.air || d.spec.swims) { if (d.food < .45 && busy !== 'fish') { d.state = 'fish'; d.catch = this.nearestFish(d); } else if (d.food > .95) d.state = 'roam'; }
      this.breed(d); return;
    }
    const foe = n.eats === 'meat' ? null : this.threat(d, me);
    if (foe || d.alarm > 0) { d.state = 'flee'; if (foe) d.foe = foe; d.timer = 2.5; return; }
    if (busy === 'flee' && d.timer > 0) return;
    if (busy === 'hunt') { if (!d.prey || d.prey.dead || d.timer < 0 || d.water < .06) { d.state = 'roam'; if (!d.prey?.dead) d.cool = 14 + rand() * 14; d.prey = null; } else return; }
    if ((busy === 'drink' || busy === 'toWater') && d.water < .96) return;
    if (d.water < (busy === 'sleep' ? .2 : d.key === 'brachio' ? .55 : .42) || (d.water < .6 && this.toWater[cellOf(d.pos.x, d.pos.z)] < 3 && rand() < .1)) { d.state = 'toWater'; d.timer = 90; return; }
    if ((busy === 'eat' || busy === 'toFood') && d.food < .95 && d.goal) return;
    if (d.food < (busy === 'sleep' ? .15 : n.eats === 'meat' ? .6 : .62)) if (this.findFood(d)) return;
    const night = this.day < .3 && d.key !== 'raptor', nap = d.key === 'raptor' && this.day > .8 && Math.sin(this.clock * .02 + d.full * 40) > .55;
    if ((night || nap) && !(d.mother && !d.mother.dead && d.mother.state !== 'sleep' && !this.adult(d))) { d.state = 'sleep'; return; }
    if (d.mother && !this.adult(d) && !d.mother.dead) { d.state = 'follow'; return; }
    d.mother = null; this.breed(d);
    if (busy !== 'roam' && busy !== 'rest' || d.timer < 0) { d.state = rand() < .65 ? 'roam' : 'rest'; d.timer = 5 + rand() * 9; if (d.state === 'roam') d.heading += (rand() - .5) * 1.8; else if (rand() < .2) this.world.call(d); }
  }

  breed(d) {
    if (!d.female || !this.adult(d) || d.age > .88 || d.wait > 0 || d.food < .55 || d.water < .45 || d.hp < .8 || !d.need.clutch) return;
    const n = this.count(d.key) + this.nests.reduce((s, q) => s + (q.key === d.key ? q.n : 0), 0);
    d.wait = 50; if (n >= d.need.cap) return;
    const mate = this.animals.some(o => o.key === d.key && !o.female && this.adult(o) && Math.hypot(o.pos.x - d.pos.x, o.pos.z - d.pos.z) < 260);
    if (!mate && n > 3) return; // with no males left, a mother can still lay: some living reptiles really do this
    if (d.spec.flies) { const c = this.goodCells[Math.floor(rand() * this.goodCells.length)], b = this.addAnimal(d.key, { x: cx(c), z: cz(c) }, { air: true }); b.food = .9; this.born++; this.note('A young Pteranodon took its first flight.', b); }
    else if (!this.nest(d, Math.min(d.need.clutch, d.need.cap - n))) return;
    d.wait = 230 + rand() * 170; d.food -= .15;
  }

  findFood(d) {
    const { x, z } = d.pos, n = d.need; let best = null, score = -1e9;
    if (n.eats === 'meat') {
      for (const b of this.bodies) if (b.meat > .1 && !b.remains && heightAt(b.pos.x, b.pos.z) > -.6) { const q = Math.hypot(b.pos.x - x, b.pos.z - z); if (q < 230 && -q > score) { score = -q; best = b; } }
      if (best) { d.state = 'toFood'; d.goal = best; return true; }
      if (d.cool > 0 || !this.adult(d)) { if (d.food < .3 && !this.adult(d)) d.food = .5; return false; } // parents feed the young
      const me = this.world.me, men = this.people?.list.filter(p => !p.dead) || [];
      for (const o of [...this.animals, ...men, ...(this.world.playing && me?.person ? [me] : [])]) {
        if (o.need.eats === 'meat' || o.spec.flies || o.spec.swims || !this.fair(d, o)) continue;
        const q = Math.hypot(o.pos.x - x, o.pos.z - z), v = -q - o.size * o.need.tough * 14 - o.hp * 25 - (o.person ? 35 : 0);
        if (q < 190 && v > score) { score = v; best = o; }
      }
      if (!best) { d.cool = 8; return false; }
      this.startHunt(d, best);
      for (const o of this.animals) if (o !== d && o.key === d.key && o.state !== 'hunt' && o.food < .85 && this.adult(o) && Math.hypot(o.pos.x - x, o.pos.z - z) < 75) this.startHunt(o, best); // the pack joins in
      return true;
    }
    if (n.eats === 'trees' && this.adult(d)) this.plants.near(x, z, 55, t => { if (t.tree && !t.tree.fall && t.tree.age > t.tree.life * .2 && t.tree.eaten < .7) { const v = -Math.hypot(t.x - x, t.z - z) - t.tree.eaten * 30; if (v > score) { score = v; best = t; } } });
    if (!best) {
      const c0 = cellOf(x, z), i = c0 % G, j = Math.floor(c0 / G);
      for (let b = -7; b <= 7; b++) for (let a = -7; a <= 7; a++) {
        const p = i + a, q = j + b; if (p < 0 || q < 0 || p >= G || q >= G) continue;
        const c = q * G + p; if (!this.soil[c]) continue;
        const v = this.fern[c] * 45 + this.grass[c] * 40 - Math.hypot(a, b) * 6 - rand() * 8;
        if (v > score && this.world.canStand(d, cx(c), cz(c))) { score = v; best = { cell: c, x: cx(c) + (rand() - .5) * 6, z: cz(c) + (rand() - .5) * 6 }; }
      }
    }
    if (!best) return false;
    d.state = 'toFood'; d.goal = best; d.timer = 35; return true;
  }
  fair(d, o) { const strong = o.size * o.need.tough; return d.key === 'rex' ? strong < 3.2 : strong < 1.35; }
  startHunt(d, prey) { d.state = 'hunt'; d.prey = prey; d.timer = 20; d.flank = (rand() - .5) * 2.4; if (rand() < .5) this.world.call(d); }

  toward(d, x, z) { d.heading = Math.atan2(x - d.pos.x, z - d.pos.z); return Math.hypot(x - d.pos.x, z - d.pos.z); }

  act(d, dt, me) {
    const s = d.spec, pace = lerp(.75, 1, d.size); let graze = 0, bow = 0, sleep = 0; d.want = 0;
    const walk = s.walk * pace, run = s.run * pace, chew = d.key === 'brachio' ? .35 : 1;
    switch (d.state) {
      case 'toWater': {
        const c = cellOf(d.pos.x, d.pos.z), here = this.spot.get(c);
        if (d.timer < 0) { d.state = 'roam'; d.heading = rand() * 6.28; d.timer = 6; break; }
        if (here) { const q = this.toward(d, here.x, here.z); if (q < 3 + d.radius || heightAt(d.pos.x, d.pos.z) < .1) { d.state = 'drink'; d.face = here.a; d.stuck = 0; } else d.want = walk; if ((d.stuck = (d.stuck || 0) + dt) > 14) { d.state = 'drink'; d.face = here.a; d.stuck = 0; } }
        else {
          let best = c, v = this.toWater[c]; const i = c % G, j = Math.floor(c / G);
          for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const p = i + a, q = j + b; if (p < 0 || q < 0 || p >= G || q >= G) continue; const w = this.toWater[q * G + p]; if (w < v) { v = w; best = q * G + p; } }
          if (best === c) d.want = walk; else { this.toward(d, cx(best), cz(best)); d.want = d.water < .12 ? run * .7 : walk * 1.15; }
        }
        break;
      }
      case 'drink': d.heading = d.face; graze = 1; bow = 1; if (d.speed < .8) { d.water = Math.min(1, d.water + dt * .11); if (rand() < dt) this.world.near(d, 'gulp'); } if (d.water >= 1) d.state = 'roam'; break;
      case 'toFood': case 'eat': {
        const g = d.goal, p = g.pos || g; if (d.need.eats === 'meat' ? g.remains || g.meat <= 0 : d.timer < -30) { d.goal = null; d.state = 'roam'; break; }
        const reach = d.radius + (g.pos ? g.radius * .8 : g.tree ? g.r + 3 : 1.5), q = this.toward(d, p.x, p.z);
        if (q > reach + (d.state === 'eat' ? 2 : 0)) { d.want = g.pos ? walk * 1.4 : walk; if (d.timer < -10 && !g.pos) { d.goal = null; d.state = 'roam'; } break; }
        d.state = 'eat'; graze = g.tree ? .12 : chew; bow = g.tree ? 0 : 1; if (d.speed > 1) break;
        if (rand() < dt * 1.2) this.world.near(d, 'munch');
        if (g.pos) { const e = Math.min(g.meat, dt * .09 * d.size * 3); g.meat -= e; d.food = Math.min(1, d.food + dt * .1); }
        else if (g.tree) { g.tree.eaten = Math.min(1, g.tree.eaten + dt * .04); d.food = Math.min(1, d.food + dt * .06); if (g.tree.eaten > .95 || g.tree.fall) d.goal = null; }
        else if (this.fern[g.cell]) { d.food = Math.min(1, d.food + dt * .085); if (rand() < dt * .09) { this.fern[g.cell] = 0; if (this.grass[g.cell] < .2) d.goal = null; } }
        else { const e = Math.min(this.grass[g.cell], dt * .05 * Math.max(.4, d.size)); this.grass[g.cell] -= e; d.food = Math.min(1, d.food + dt * .055 * smooth(0, .15, this.grass[g.cell])); if (this.grass[g.cell] < .07) d.goal = null; }
        if (!d.goal) d.state = 'roam';
        if (d.food >= 1) { d.state = 'rest'; d.timer = 8; if (d.need.eats !== 'meat' && rand() < .5) this.seed(cellOf(d.pos.x, d.pos.z)); } // droppings plant the next meal
        break;
      }
      case 'hunt': {
        const o = d.prey, q = Math.hypot(o.pos.x - d.pos.x, o.pos.z - d.pos.z), lead = Math.min(1.2, q / 20), side = q > 18 && d.key === 'raptor' ? d.flank * 9 : 0, a = Math.atan2(o.pos.x - d.pos.x, o.pos.z - d.pos.z);
        this.toward(d, o.pos.x + Math.sin(o.yaw) * o.speed * lead + Math.cos(a) * side, o.pos.z + Math.cos(o.yaw) * o.speed * lead - Math.sin(a) * side);
        d.want = q > 60 ? walk * 1.1 : q > 30 ? walk * 1.4 : run * .97; if (q > 36) d.timer = Math.max(d.timer, 14); if (q > 220) d.timer = -1; if ((d.stuck = d.speed < 1 ? (d.stuck || 0) + dt : 0) > 6) { d.timer = -1; d.stuck = 0; }
        if (q < d.radius + o.radius + 2.2 && !(d.strike > 0)) {
          d.bite = 1; d.strike = .9; o.hp -= d.need.bite / (o.need.tough * Math.max(.3, o.size)); o.hurt = 6; o.alarm = 5; o.foe = d; o.state = 'flee'; this.world.near(d, 'bite');
          if (o.need.guard && this.adult(o) && rand() < .5) { d.hp -= o.need.guard * (d.key === 'raptor' ? 1 : .35); d.hurt = 4; o.bite = 1; }
          if (o.hp <= 0) { this.die(o, 'hunt'); for (const f of this.animals) if (f.prey === o) { f.prey = null; if (o.person) f.state = 'roam'; else { f.state = 'toFood'; f.goal = o; f.timer = 60; } } }
        }
        break;
      }
      case 'flee': {
        const f = d.foe; if (f?.pos) d.heading = Math.atan2(d.pos.x - f.pos.x, d.pos.z - f.pos.z) + Math.sin(d.t * .5 + d.full * 30) * .35; d.want = run * (d.hp < .5 ? .72 : .88); break;
      }
      case 'sleep': sleep = 1; if (this.day > .45 && d.key !== 'raptor') { d.state = 'roam'; d.timer = 3; } break;
      case 'follow': { const m = d.mother; if (!m || m.dead) { d.mother = null; d.state = 'roam'; break; } const q = this.toward(d, m.pos.x, m.pos.z); d.want = q > 9 + m.radius ? Math.min(run, Math.max(walk, m.speed * 1.15)) : q > 5 + m.radius ? walk * .5 : 0; if (d.water < .5 && m.state === 'drink') d.state = 'toWater'; break; }
      case 'roam': {
        d.want = walk * .72; // boids: stay with the herd, face the same way, keep a little space
        let ax = 0, az = 0, sx = 0, sz = 0, vx = 0, vz = 0, k = 0;
        for (const o of this.animals) if (o !== d && o.key === d.key) { const x = o.pos.x - d.pos.x, z = o.pos.z - d.pos.z, q = Math.hypot(x, z) || 1; if (q < 95) { ax += x; az += z; k++; if (o.speed > .5) { vx += Math.sin(o.yaw); vz += Math.cos(o.yaw); } if (q < d.radius * 5 + 3) { sx -= x / q; sz -= z / q; } } }
        const hx = d.home.x - d.pos.x, hz = d.home.z - d.pos.z, away = Math.hypot(hx, hz);
        let tx = Math.sin(d.heading) * 1.2, tz = Math.cos(d.heading) * 1.2;
        if (k) { const l = Math.hypot(ax, az) || 1, w = clamp(l / k / 45, 0, 1) * .5; tx += ax / l * w + vx / k * .35 + sx * .8; tz += az / l * w + vz / k * .35 + sz * .8; }
        if (away > d.home.roam) { tx += hx / away * .9; tz += hz / away * .9; }
        d.heading += clamp(angleTo(d.heading, Math.atan2(tx, tz)), -dt, dt); break;
      }
    }
    const ease = Math.min(1, dt * 1.6); d.graze = lerp(d.graze, d.speed < 1 ? graze : 0, ease); d.bow = lerp(d.bow, d.speed < 1 ? bow : 0, ease); d.sleep = lerp(d.sleep, d.speed < .5 ? sleep : 0, ease);
    if (d.want) this.avoid(d);
  }

  avoid(d) {
    const see = 6 + d.speed * .6, w = this.world, wet = d.spec.swims ? 99 : d.state === 'flee' || d.state === 'hunt' ? 1 : .55;
    const free = a => { const x = d.pos.x + Math.sin(a) * see, z = d.pos.z + Math.cos(a) * see; return w.canStand(d, x, z) && heightAt(x, z) > -wet; };
    if (d.dodge > 0) { d.heading = d.dodgeTo; d.dodge -= .016; if (free(d.heading)) return; }
    if (!free(d.heading)) for (const a of [.6, -.6, 1.2, -1.2, 1.8, -1.8, 2.5, -2.5, 3.1]) if (free(d.heading + a * (d.full > 1 ? 1 : -1))) { d.heading += a * (d.full > 1 ? 1 : -1); d.dodgeTo = d.heading; d.dodge = .5; break; }
  }

  nearestFish(d) { let b = this.fish[0], q = 1e9; for (const f of this.fish) { const r = Math.hypot(f.x - d.pos.x, f.z - d.pos.z) + rand() * 40; if (r < q) { q = r; b = f; } } return b; }
  fly(d, dt) {
    const hx = d.home.x - d.pos.x, hz = d.home.z - d.pos.z; let alt = d.alt * lerp(.5, 1, d.size);
    if (!d.air) { d.air = true; d.vy = 5; }
    if (d.timer < 0) { d.timer = 3 + rand() * 6; d.heading += (rand() - .5) * 1.6; d.climb = rand() < .45; }
    if (d.state === 'fish') {
      const f = d.catch ||= this.nearestFish(d), q = this.toward(d, f.x, f.z); if (q < 70) alt = Math.max(1, q * .3);
      if (q < 11 && d.pos.y < 7) { d.food = Math.min(1, d.food + .3); d.bite = 1; d.catch = null; this.placeFish(f); d.vy = 7; if (d.food > .85) d.state = 'roam'; }
    } else if (Math.hypot(hx, hz) > d.home.roam) d.heading = Math.atan2(hx, hz) + .4;
    const g = Math.max(heightAt(d.pos.x + Math.sin(d.yaw) * 16, d.pos.z + Math.cos(d.yaw) * 16), heightAt(d.pos.x, d.pos.z), 0), up = g + alt - d.pos.y;
    d.vy = lerp(d.vy, clamp(up * .45, -7, 8) + (d.climb && d.state !== 'fish' ? 1 : 0), Math.min(1, dt * 1.5)); d.pos.y = Math.max(d.pos.y + d.vy * dt, Math.max(heightAt(d.pos.x, d.pos.z), 0) + .8);
    d.flap = lerp(d.flap, d.climb || up > 5 ? .85 : .06, Math.min(1, dt * 2)); d.want = 13;
  }
  swim(d, dt) {
    if (d.timer < 0) { d.timer = 5 + rand() * 8; d.heading += (rand() - .5) * 1.6; }
    if (Math.hypot(d.home.x - d.pos.x, d.home.z - d.pos.z) > d.home.roam) this.toward(d, d.home.x, d.home.z);
    d.want = d.spec.walk * .8; d.graze = lerp(d.graze, d.state === 'fish' ? .8 : 0, Math.min(1, dt)); if (d.state === 'fish') d.food = Math.min(1, d.food + dt * .05); this.avoid(d);
  }

  moveBody(d, dt, me) {
    const off = d.want || d.state === 'drink' || d.state === 'eat' ? angleTo(d.yaw, d.heading) : 0, rate = (d.spec.flies ? (d.state === 'fish' ? 2.2 : .7) : d.state === 'flee' || d.state === 'hunt' ? 2.8 : 1.3) * dt, turn = clamp(off, -rate, rate);
    d.yaw += turn; d.turn = lerp(d.turn, clamp(turn / dt * .7, -1, 1), Math.min(1, dt * 3));
    d.speed = lerp(d.speed, d.want * (Math.abs(off) > 1.6 && !d.spec.flies ? .35 : 1), Math.min(1, dt * (d.want > d.speed ? 1.6 : 2.6))); if (d.speed < .04) d.speed = 0;
    this.world.walk(d, dt);
    for (const o of [...this.animals, ...(me ? [me] : []), ...(this.people?.list || [])]) {
      if (o.person && d.state === 'hunt') continue;
      if (o === d || d.air !== o.air) continue;
      const dx = d.pos.x - o.pos.x, dz = d.pos.z - o.pos.z, min = (d.radius + o.radius) * .8; if (Math.abs(dx) > min || Math.abs(dz) > min) continue;
      const q = Math.hypot(dx, dz) || .01; if (q > min) continue;
      const push = (min - q) / q * (o.radius / (o.radius + d.radius)) * Math.min(1, dt * 8), x = d.pos.x + dx * push, z = d.pos.z + dz * push;
      if (this.world.canStand(d, x, z)) { d.pos.x = x; d.pos.z = z; }
      if (o === me && d.radius > me.radius * .6) { const k = (min - q) / q * .3, a = me.pos.x - dx * k, b = me.pos.z - dz * k; if (this.world.canStand(me, a, b)) { me.pos.x = a; me.pos.z = b; } }
    }
    this.world.place(d, Math.min(1, dt * 8));
  }

  lay(b) { // a body on its side, sinking as it is eaten
    const f = smooth(0, 1, b.fell), left = clamp(b.meat / (b.need.meat * b.size), 0, 1);
    b.mesh.rotation.set(0, b.yaw, b.side * f * 1.45); b.mesh.position.y = Math.max(heightAt(b.pos.x, b.pos.z), -.5) + b.radius * .5 * f * lerp(.4, 1, left);
    b.mesh.scale.set(b.size * lerp(.55, 1, left), b.size, b.size);
  }

  drawMap(x, S) { // every cell of the Game of Life
    const k = S / G; for (let c = 0; c < this.fern.length; c++) if (this.fern[c]) { x.fillStyle = '#c9f25c'; x.fillRect(c % G * k, Math.floor(c / G) * k, k - .4, k - .4); }
  }
}
const n0 = d => d.need?.eats;
const an = d => (d.age < .2 ? 'A young ' : /^[AEIOU]/.test(SPECIES[d.key].name) ? 'An ' : 'A ') + SPECIES[d.key].name;
export { cellOf };
