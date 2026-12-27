// The film player: finds places on the island, directs the cast, moves the camera, and speaks the words.
import * as THREE from 'three';
import { HALF, clamp, heightAt, lerp, slopeAt, smooth } from './terrain.js';
import { Dino } from './dinos.js';
import { Person } from './people.js';
import { Score } from './score.js';
import { CHAPTERS, SHOTS } from './script.js';

const $ = id => document.getElementById(id), rad = Math.PI / 180, V = (x, y, z) => new THREE.Vector3(x, y, z);
const angleTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const PEOPLE = {
  aru6: [{ shirt: '#e2574c', skin: '#a8683f', cloth: '#3c5a80', hair: '#1d120c', boots: '#f0e6d0', child: true }, .58],
  aru11: [{ shirt: '#a8683f', skin: '#a8683f', cloth: '#7a5a34', hair: '#1d120c', boots: '#a8683f', long: true, sash: '#7f9a4a', child: true }, .74],
  aru: [{ shirt: '#a8683f', skin: '#a8683f', cloth: '#7a5a34', hair: '#1d120c', boots: '#6b4526', long: true, sash: '#d9622b', paint: '#fff3d1', staff: '#8a6238' }, .93],
  dad: [{ shirt: '#e8dcc0', skin: '#9c6240', cloth: '#6b5a40', hair: '#20140d', hat: '#b99a62', pack: '#7a4a2c', beard: '#20140d' }, .96],
  old: [{ shirt: '#8b8f86', skin: '#9c6240', cloth: '#4e463a', hair: '#d8d3c8', hat: '#7d6a48', pack: '#5a4030', beard: '#dcd7cc' }, .95],
  voss: [{ shirt: '#23262b', skin: '#d9a27c', cloth: '#1b1d22', hair: '#6b2f1c', hat: '#15171a', scarf: '#c4231f', beard: '#6b2f1c', gun: true, boots: '#0e0f11' }, 1.06],
};
const VOICE = { null: [.92, .92], Dev: [.72, .92], Aru: [1.25, .95], Voss: [.5, 1], child: [1.8, 1.05] };
const HERD = { sona: 'para', pip: 'para', pipb: 'para', pipc: 'para', nico: 'para', baby1: 'para', baby2: 'para', tuk: 'trike', kee: 'raptor', brachy: 'brachio', brach1: 'brachio', brach2: 'brachio', rexfar: 'rex' };
const kindOf = n => HERD[n] || n.replace(/\d+$/, '');
const words = s => s.split(/\s+/).length;
const lines = s => (Array.isArray(s.say) ? s.say : s.say ? [[null, s.say, 1]] : []).map(([who, text, at = 1]) => ({ who, text, at, len: words(text) / 2.35 + .9 }));
export const lengthOf = s => Math.max(s.t, ...lines(s).map(l => l.at + l.len + .7));
export const FILM = SHOTS.reduce((a, s) => a + lengthOf(s), 0);

export class Story {
  constructor(world, store) {
    Object.assign(this, { world, store, cast: {}, props: {}, fx: [], i: 0, t: 0, paused: false, rumble: 0, bare: [] });
    this.lamp = new THREE.PointLight('#ffd6a0', 0, 30, 1.6);
    this.starts = CHAPTERS.map((_, c) => SHOTS.findIndex(s => s.ch === c));
    SHOTS.forEach((s, i) => { s.chapter = s.ch ?? SHOTS[i - 1].chapter; s.len = lengthOf(s); s.lines = lines(s); });
    this.voice = store.get('voice', true); this.controls(); this.scout(); this.build();
  }

  // ---------- Places ----------
  scout() {
    const w = this.world, L = this.world.life, solids = (x, z, r) => { let n = 0; w.plants.near(x, z, r, () => n++); return n; };
    const seek = (ok, score) => { let best = null, q = -1e9; for (let i = 0; i < 5200; i++) { const a = i * 2.399963, d = 6 * Math.sqrt(i) * .85, x = Math.cos(a) * d, z = Math.sin(a) * d; if (d > 340 || !ok(x, z)) continue; const s = score(x, z); if (s > q) { q = s; best = { x, z }; } } return best; };
    const flat = (x, z, r) => { let m = 0; for (let k = 0; k < 8; k++) m = Math.max(m, slopeAt(x + Math.cos(k * .785) * r, z + Math.sin(k * .785) * r)); return m; };
    const dry = (x, z, r) => { for (let k = 0; k < 8; k++) if (heightAt(x + Math.cos(k * .785) * r, z + Math.sin(k * .785) * r) < 2.6) return false; return true; };
    const c = L.campAt || { x: 0, z: 60 }, far = (x, z, o, d) => !o || Math.hypot(x - o.x, z - o.z) > d, hot = { x: -205, z: -215 };
    const S = this.stages = { isle: { x: 0, z: 0, a: Math.PI } };
    S.vale = { ...seek((x, z) => heightAt(x, z) > 3.4 && far(x, z, c, 70) && far(x, z, hot, 210) && dry(x, z, 30), (x, z) => -flat(x, z, 14) * 60 - flat(x, z, 30) * 40 - solids(x, z, 34) * .8), a: 0, mow: 46, clear: 24 };
    S.glade = { ...seek((x, z) => heightAt(x, z) > 3.4 && far(x, z, c, 45) && far(x, z, S.vale, 80) && far(x, z, hot, 180) && dry(x, z, 16), (x, z) => -flat(x, z, 8) * 60 - Math.abs(solids(x, z, 30) - 16) * .7), a: 0, mow: 15, clear: 12 };
    S.wood = { ...seek((x, z) => heightAt(x, z) > 4 && far(x, z, c, 55) && far(x, z, S.vale, 60) && far(x, z, S.glade, 40) && far(x, z, hot, 170) && dry(x, z, 14), (x, z) => solids(x, z, 26) * 1.2 - flat(x, z, 9) * 50 - flat(x, z, 18) * 20), a: 0, mow: 12, clear: 6 };
    S.yard = { ...seek((x, z) => heightAt(x, z) > 3.2 && far(x, z, S.vale, 60) && far(x, z, S.glade, 40) && far(x, z, S.wood, 40) && far(x, z, c, 34) && dry(x, z, 14), (x, z) => -flat(x, z, 9) * 60 - Math.abs(solids(x, z, 24) - 9)), a: 0, mow: 14, clear: 13 };
    S.camp = { ...seek((x, z) => heightAt(x, z) > 3.2 && [S.vale, S.glade, S.wood, S.yard, c].every(o => far(x, z, o, 36)) && far(x, z, hot, 170) && dry(x, z, 14), (x, z) => -flat(x, z, 6) * 60 - flat(x, z, 12) * 40 - Math.abs(solids(x, z, 24) - 11) * .8), a: 0, mow: 14, clear: 12 };
    { let q = -1e9; for (let k = 0; k < 90; k++) for (let r = 26; r < 110; r += 2) { const a = k / 90 * 6.283, x = 110 + Math.cos(a) * r, z = 40 + Math.sin(a) * r; if (heightAt(x, z) < .9) continue; const X = Math.cos(a), Z = Math.sin(a); let s = -solids(x, z, 16) * .6; for (let u = -18; u <= 18; u += 6) for (let v = -9; v <= 20; v += 4) s -= Math.abs(heightAt(x + X * v - Z * u, z + Z * v + X * u) - (.9 + v * (v > 0 ? .13 : .22))) * .5; if (s > q) { q = s; S.lake = { x, z, a: Math.atan2(-Math.cos(a), -Math.sin(a)), mow: 22, clear: 17 }; } break; } }
    { let q = -1e9; for (let k = 0; k < 120; k++) { const a = k / 120 * 6.283, X = Math.cos(a), Z = Math.sin(a); for (let r = 420; r > 220; r -= 2) { if (heightAt(X * r, Z * r) < 1.5) continue; const deep = heightAt(X * (r + 32), Z * (r + 32)), back = heightAt(X * (r - 16), Z * (r - 16)), side = Math.abs(heightAt(X * r - Z * 9, Z * r + X * 9) - 1.5) + Math.abs(heightAt(X * r + Z * 9, Z * r - X * 9) - 1.5), s = -solids(X * r, Z * r, 16) * .5 - Math.max(0, deep + 4) * 3 - Math.abs(back - 4) * 1.5 - side * 1.5; if (s > q) { q = s; S.beach = { x: X * r, z: Z * r, a: Math.atan2(X, Z), mow: 22, clear: 14 }; } break; } } }
    { // a high shore that looks into the sunset
      let q = -1e9; for (let k = -14; k <= 14; k++) for (let r = 420; r > 200; r -= 2) { const a = Math.atan2(.42, -.9) + k * .035, X = Math.cos(a), Z = Math.sin(a), x = X * r, z = Z * r, h = heightAt(x, z); if (h < 4.5) continue; let s = Math.min(h, 14) - Math.max(0, r - 400) - solids(x + X * 12, z + Z * 12, 14) * .8 - flat(x, z, 5) * 25; for (let v = 6; v < 60; v += 6) s -= Math.max(0, heightAt(x + X * v, z + Z * v) - h + v * .08); if (s > q) { q = s; S.ridge = { x, z, a: Math.atan2(X, Z), mow: 13, clear: 26 }; } if (h > 14) break; }
    }
    for (const s of Object.values(S)) { s.y = s === S.isle ? 0 : heightAt(s.x, s.z); s.fx = Math.sin(s.a); s.fz = Math.cos(s.a); s.rx = -s.fz; s.rz = s.fx; }
  }
  at(x, z, s = this.stage) { return [s.x + s.rx * x + s.fx * z, s.z + s.rz * x + s.fz * z]; }
  spot([x, y, z], s = this.stage) { const [a, b] = this.at(x, z, s); return V(a, s.y + y, b); }

  // ---------- Things ----------
  build() {
    const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .9, side: THREE.DoubleSide, ...o }), wood = mat('#8a6238'), dark = mat('#2a2522'), sail = mat('#f2e6c8'), iron = mat('#4a4f55', { metalness: .5, roughness: .5 }), rope = mat('#c9ab74');
    const add = (g, geo, m, x = 0, y = 0, z = 0, r = [0, 0, 0]) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(...r); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    const hull = (L, W, H, m) => { const s = new THREE.Shape(); s.moveTo(0, L / 2); s.quadraticCurveTo(W * .62, L * .2, W / 2, -L * .42); s.lineTo(-W / 2, -L * .42); s.quadraticCurveTo(-W * .62, L * .2, 0, L / 2); const g = new THREE.ExtrudeGeometry(s, { depth: H, bevelEnabled: false }); g.rotateX(Math.PI / 2); return [g, m]; };
    const P = this.props, G = n => (P[n] = { g: new THREE.Group() }).g;
    { const g = G('boat'); add(g, ...hull(6.4, 2.3, .9, wood), 0, .75, 0); add(g, ...hull(5.7, 1.8, .1, mat('#5e4126')), 0, .78, 0); add(g, new THREE.CylinderGeometry(.06, .08, 5, 7), wood, 0, 3, .5); add(g, new THREE.BufferGeometry().setFromPoints([V(0, 5.3, .4), V(0, 1.5, .4), V(.5, 1.5, -2.5)]), sail).geometry.computeVertexNormals(); P.boat.deck = .8; }
    { const g = G('ship'), [h, m] = hull(30, 8, 4.4, dark); add(g, h, m, 0, 3.6, 0); add(g, new THREE.BoxGeometry(5, 3, 7), mat('#3a3431'), 0, 5, -7); add(g, new THREE.CylinderGeometry(.9, 1, 4.5, 14), mat('#7a1f1a'), 0, 8.4, -7);
      for (const z of [6, -1]) add(g, new THREE.CylinderGeometry(.14, .2, 13, 8), dark, 0, 9.5, z); for (const z of [3, 6.4]) { for (const x of [-1.6, 1.6]) for (let k = 0; k < 4; k++) add(g, new THREE.CylinderGeometry(.06, .06, 2.4, 5), iron, x, 4.8, z + k * .7); } add(g, new THREE.PlaneGeometry(3, 1.7), mat('#c4231f'), 1.6, 15, -1); P.ship.deck = 3.7; }
    for (const [n, k] of [['cage1', 1], ['cage2', 2.2]]) { const g = G(n), W = 2.8 * k, H = 1.9 * k * (k > 1 ? .8 : 1), D = 1.9 * k * (k > 1 ? 1.35 : 1); add(g, new THREE.BoxGeometry(W + .2, .16, D + .2), wood, 0, .08, 0); add(g, new THREE.BoxGeometry(W + .2, .12, D + .2), wood, 0, H, 0);
      const bar = new THREE.CylinderGeometry(.035 * k, .035 * k, H, 6), door = P[n].door = new THREE.Group(); door.position.set(-W / 2, 0, -D / 2); g.add(door);
      for (let i = 0; i <= 8; i++) { const x = i / 8 * W; add(door, bar, iron, x, H / 2, 0); add(g, bar, iron, x - W / 2, H / 2, D / 2); } for (let i = 1; i < 6; i++) for (const s of [-1, 1]) add(g, bar, iron, s * W / 2, H / 2, (i / 6 - .5) * D); for (const y of [.35, .7]) add(door, new THREE.BoxGeometry(W, .07 * k, .07 * k), iron, W / 2, H * y, 0); }
    { const g = G('ropes'); for (let i = 0; i < 6; i++) { const z = (i - 2.6) * 1.9, c = new THREE.QuadraticBezierCurve3(V(-4.6, .1, z - .6), V(0, 5.6 - Math.abs(i - 2) * .7, z), V(4.6, .1, z + .6)); add(g, new THREE.TubeGeometry(c, 18, .11, 6), rope); for (const s of [-1, 1]) add(g, new THREE.CylinderGeometry(.13, .1, 1.3, 6), wood, s * 4.7, .4, z + s * .6, [0, 0, s * -.35]); } }
    P.eggs = { g: this.world.life.makeNest(3, 1) }; P.eggs.list = P.eggs.g.children.slice(1); for (const e of P.eggs.list) { e.scale.setScalar(.55); e.position.y = .38; }
    { const g = G('tents'), cloth = mat('#b8a878'), tent = (x, z, r) => { const t = add(g, new THREE.CylinderGeometry(2.2, 2.2, 5, 3).rotateX(Math.PI / 2).rotateZ(Math.PI), cloth, x, 1.05, z); t.rotation.y = r; }; tent(6.2, 10, .5); tent(-6.6, 10.5, -.6); for (const [x, z, s] of [[8.6, 4, 1.1], [9.8, 3.4, .8], [8.9, 2.9, .7]]) add(g, new THREE.BoxGeometry(s, s, s), wood, x, s / 2, z).rotation.y = x; }
    { const g = G('map'); const m = P.map.sheet = add(g, new THREE.PlaneGeometry(.55, .4), mat('#efe0b4', { emissive: '#ff7a20', emissiveIntensity: 0 }), .45, 1.05, -.05, [-.6, .3, 0]); m.castShadow = false; }
    for (const p of Object.values(P)) { p.g.visible = false; p.g.rotation.order = 'YXZ'; }
  }
  actor(n) {
    let a = this.cast[n]; if (a) return a;
    const scene = this.world.scene;
    if (PEOPLE[n] || /^h\d/.test(n)) { const [look, k] = PEOPLE[n] || [null, 1]; a = new Person(+n.slice(1) || 0, look || { shirt: ['#4d5358', '#5a4a3c', '#3f4a44', '#6a3f34', '#474059'][n[1] - 1], skin: ['#d9a27c', '#8a5a3b', '#c98d63', '#6d4630', '#e0ac84'][n[1] - 1], cloth: '#2c2f33', hat: '#2b2d2e', hair: '#241a14', pack: '#3a3d35', gun: true }); a.size3(k); }
    else a = new Dino(kindOf(n));
    a.name = n; a.mesh.frustumCulled = false; a.mesh.visible = false; scene.add(a.mesh); return this.cast[n] = a;
  }

  // ---------- Start, stop, jump ----------
  start(again) {
    const w = this.world; this.open(); w.mode = 'story'; document.body.classList.add('film'); $('filmEnd').hidden = true;
    try { screen.orientation?.lock?.('landscape').catch(() => {}); } catch { /* optional */ }
    this.hush(); this.pause(false); this.jump(again === true ? 0 : this.starts[this.store.get('chapter', 0)] ?? 0); this.show();
  }
  // Turns the island into a stage, for the film and for the ABC game. close() gives it back.
  open() {
    const w = this.world, L = w.life; if (w.mode === 'play') w.pause();
    try { navigator.wakeLock?.request('screen').then(k => this.lock = k, () => {}); } catch { /* optional */ }
    this.score ||= new Score(w.sound); if (!this.score.ctx && w.sound.ctx) this.score = new Score(w.sound);
    this.was = { time: w.sky.time, fov: w.camera.fov, reach: w.sky.reach }; w.sound.rain(0); w.sky.reach = 45; this.small = [...L.wings]; for (const m of this.small) m.visible = false; const P = w.people, sp = this.stages.camp, [fx, fz] = this.at(0, 1.7, sp); this.fireAt = P.fire.position.clone(); P.fire.position.set(fx, heightAt(fx, fz), fz);
    this.away = [w.me.mesh, ...L.animals.map(d => d.mesh), ...w.people.list.map(p => p.mesh), ...L.bodies.map(b => b.remains || b.mesh), ...L.nests.map(n => n.g)]; for (const m of this.away) m.visible = false;
    w.camera.clearViewOffset(); w.scene.add(this.lamp, ...Object.values(this.props).map(p => p.g));
    for (const s of Object.values(this.stages)) if (s.clear) this.bare.push(w.plants.clear(s.x, s.z, s.clear));
  }
  leave() { this.hush(); document.body.classList.remove('film', 'busy'); $('fadeOut').style.opacity = 0; $('filmCard').className = ''; this.close(); }
  close() {
    const w = this.world; this.score.stop(); this.lock?.release?.(); this.lock = null; try { screen.orientation?.unlock?.(); } catch { /* optional */ }
    for (const m of this.small) m.visible = true; w.people.fire.position.copy(this.fireAt);
    this.empty(); w.scene.remove(this.lamp, ...Object.values(this.props).map(p => p.g));
    for (const f of this.fx) w.scene.remove(f.o); this.fx = []; for (const m of this.away) m.visible = true; this.bare.splice(0).forEach(f => f());
    w.sky.time = this.was.time; w.sky.rain = 0; w.sky.reach = this.was.reach; w.camera.fov = this.was.fov; w.camera.updateProjectionMatrix(); w.renderer.toneMappingExposure = 1.05; w.sky.shared.uMow.value.set(0, 0, -9);
    w.mode = 'menu'; w.look = null; w.updateHud(); $('go').focus({ preventScroll: true });
  }
  jump(i) {
    this.hush(); const c = SHOTS[i].chapter; let from = i; while (from > this.starts[c] && !SHOTS[from].fade && !SHOTS[from].fresh) from--;
    this.empty(); this.stage = null; for (let k = from; k <= i; k++) { if (k < i) this.enter(k, true); } this.enter(i);
  }
  chapter(c) { if (c >= 0 && c < CHAPTERS.length) { $('filmEnd').hidden = true; this.over = false; this.pause(false); this.jump(this.starts[c]); this.show(); } }
  empty() { for (const a of Object.values(this.cast)) a.on = a.mesh.visible = false; for (const p of Object.values(this.props)) p.g.visible = false; }

  // ---------- A shot ----------
  enter(i, quick) {
    const s = this.shot = SHOTS[i], w = this.world, moved = this.stage !== this.stages[s.at]; this.i = i; this.t = 0; this.cues = [...(s.do || [])].sort((a, b) => a[0] - b[0]); this.said = 0; this.rumble = 0; this.over = false;
    this.stage = this.stages[s.at]; if (moved || s.fade || s.fresh) this.empty();
    if (s.mood !== undefined) this.mood = s.mood; else if (quick) this.mood ??= 'calm';
    if (s.sky !== undefined) w.sky.time = s.sky; this.rain = s.rain || 0; w.sky.rain = this.rain;
    const st = this.stage; w.sky.shared.uMow.value.set(st.x, st.z, st.mow || -9);
    if (s.at === 'camp') this.setProp('tents', [0, 0, 0]);
    for (const [n, v] of Object.entries(s.p || {})) this.setProp(n, v);
    for (const [n, v] of Object.entries(s.c || {})) { if (!v) { if (this.cast[n]) this.cast[n].on = this.cast[n].mesh.visible = false; continue; } this.put(n, v); }
    for (const a of this.live()) this.animate(a, .001, true);
    if (!quick) { this.store.set('chapter', s.chapter); this.drawBar(); this.card(s); $('subs').textContent = ''; }
  }
  live() { return Object.values(this.cast).filter(a => a.on); }
  setProp(n, v) {
    const p = this.props[n]; if (!v) { p.g.visible = false; return; }
    const [x, z, yaw, o = {}] = v, [X, Z] = this.at(x, z), sea = n === 'boat' || n === 'ship'; p.o = o; p.sea = sea; p.x = x; p.z = z; p.g.visible = true;
    p.g.position.set(X, sea ? -.25 : heightAt(X, Z), Z); p.g.rotation.set(0, this.stage.a - yaw * rad, 0); if (p.door) p.door.rotation.y = 0;
    if (p.list) for (const e of p.list) e.visible = true;
    if (n === 'map') { p.sheet.visible = true; p.sheet.scale.setScalar(1); p.sheet.position.set(.45, 1.05, -.05); p.sheet.material.emissiveIntensity = 0; }
  }
  put(n, [x, z, yaw = 0, o = {}]) {
    const a = this.actor(n), [X, Z] = this.at(x, z); a.on = a.mesh.visible = true; a.o = o; a.pos.set(X, 0, Z); a.yaw = this.stage.a - yaw * rad; a.speed = 0; a.turn = 0; a.call = 0; a.aim = 0; a.path = (o.go || []).map(p => this.at(...p)); a.v = o.v ?? 0;
    Object.assign(a, { stoop: 0, nod: 0, gaze: 0, pose: null, mood: null, sit: false, sat: 0, fallen: 0, talk: 0, graze: 0, sleep: 0, bow: 0, bite: 0, air: false, reload: 0, pitch: 0 }); this.dress(a, o, true);
    if (a.person) { a.sat = a.sit ? 1 : 0; for (const r of a.arms) r.want = null; } else { a.setSize(o.size || 1); a.hatchAt = o.hatch; }
    a.pos.y = heightAt(X, Z); if (o.y) { a.pos.y = this.stage.y + o.y; a.air = true; a.flap = .5; a.speed = a.v; }
    if (a.path.length && a.v) { a.speed = a.v; }
  }
  dress(a, o, now) { // lasting states move smoothly unless the shot has just begun
    Object.assign(a.o, o); if (o.go) a.path = o.go.map(p => this.at(...p)); if (o.v !== undefined) a.v = o.v;
    for (const k of ['stoop', 'nod', 'pose', 'mood', 'sit', 'call']) if (o[k] !== undefined) a[k] = o[k];
    if (o.gun !== undefined && a.person && a.gun) { a.gun.visible = o.gun; a.unarmed = !o.gun; } if (o.lie) a.fallen = 1;
    if (now) for (const k of ['graze', 'sleep', 'bow']) a[k] = a.o[k] || (k === 'bow' && a.o.crouch) || (k !== 'sleep' && a.o.drink ? 1 : 0) || 0;
  }

  move(a, dt) {
    const o = a.o, w = this.world;
    if (o.deck) { const p = this.props[o.deck[0]], c = Math.cos(p.g.rotation.y), s = Math.sin(p.g.rotation.y), [, x, z] = o.deck; a.pos.set(p.g.position.x + s * z + c * x, p.g.position.y + p.deck, p.g.position.z + c * z - s * x); a.yaw = p.g.rotation.y + (o.pose === 'reach' ? Math.PI : 0); return; }
    if (o.ride) { const h = this.cast[o.ride], k = h.spec.hip + 1; h.mesh.updateMatrixWorld(true); h.bones[k].getWorldPosition(a.pos); a.pos.y += h.spec.spine[k][3] * h.size * .86 - .93 * (a.scale || 1); a.yaw = h.yaw; a.speed = 0; return; }
    const next = a.path[0]; let want = 0, face = null;
    if (next && a.v) { const dx = next[0] - a.pos.x, dz = next[1] - a.pos.z, d = Math.hypot(dx, dz); if (d < Math.max(.25, a.v * dt * 1.5)) { a.path.shift(); if (!a.path.length && o.face !== undefined) face = this.stage.a - o.face * rad; } else { face = Math.atan2(dx, dz); want = a.v * (a.path.length === 1 ? clamp(d / (a.v * .5), .25, 1) : 1); } }
    else if (o.face !== undefined) face = this.stage.a - o.face * rad;
    if (face !== null) { const rate = (a.person ? 6 : 2.6) * dt, t = clamp(angleTo(a.yaw, face), -rate, rate); a.yaw += t; a.turn = lerp(a.turn, clamp(t / dt / 2.2, -1, 1), Math.min(1, dt * 5)); } else a.turn = lerp(a.turn, 0, Math.min(1, dt * 5));
    a.speed = lerp(a.speed, want, Math.min(1, dt * 5)); if (a.speed < .04) a.speed = 0;
    a.pos.x += Math.sin(a.yaw) * a.speed * dt; a.pos.z += Math.cos(a.yaw) * a.speed * dt;
    if (a.air) { a.pos.y += Math.sin(this.clock * 1.4 + a.phase) * dt * .5; return; }
    if (a.speed > .1) w.plants.collide(a.pos, a.radius * .5); w.place(a, a.speed ? Math.min(1, dt * 14) : 1);
    if (o.lie) a.pos.y += .18;
  }
  animate(a, dt, now) {
    this.move(a, dt || .0001);
    const o = a.o, k = now ? 1 : Math.min(1, dt * 2.6);
    a.graze = lerp(a.graze, o.drink ? 1 : o.graze || 0, k); a.sleep = lerp(a.sleep, o.sleep || 0, k); a.bow = lerp(a.bow, o.drink ? .8 : o.bow || o.crouch || 0, k);
    if (o.aim) a.aim = .5;
    if (a.hatchAt) { const g = smooth(a.hatchAt, a.hatchAt + .8, this.t); a.mesh.visible = g > .01; if (a.mesh.visible) a.mesh.scale.setScalar((o.size || 1) * Math.max(.05, g)); }
    a.animate(dt || .0001);
  }

  // ---------- Things that happen ----------
  cue(what, x) {
    const w = this.world, S = w.sound, C = this.cast, say = Array.isArray(x) ? x : [x];
    const d = C[say[0]];
    if (what === 'egg') { const e = this.props.eggs.list?.[1]; if (e) e.visible = false; }
    if (what === 'whistle') this.score.call(0, 1);
    else if (what === 'horn') this.score.call(2, typeof x === 'number' ? x * .8 : .35);
    else if (what === 'horncall') { d.roar(); d.call = 3; this.score.call(2, .9); }
    else if (what === 'thunder') { w.sky.flash = 1; setTimeout(() => this.on() && S.thunder(), 350); }
    else if (what === 'stomp') { S.step(.7); this.shake = .5; }
    else if (what === 'rumble') this.rumble = x;
    else if (what === 'roar') { if (x === 'rexfar') return S.roar(60, .3); d.roar(); S.roar(d.spec.voice * (d.size < .7 ? 1.5 : 1), .9); if (d.key === 'rex') this.shake = 1; }
    else if (what === 'peep') { d.roar(); if (S.ctx) { S.tone(900, 1300, .16, 'triangle', .1); S.tone(1200, 800, .2, 'triangle', .09, .2); } }
    else if (what === 'egg') S.egg();
    else if (what === 'pose') d.pose = say[1]; else if (what === 'gaze') d.gaze = say[1];
    else if (what === 'go') { d.path = say[1].map(p => this.at(...p)); d.v = say[2]; if (say[3] !== undefined) d.o.face = say[3]; }
    else if (what === 'set') this.dress(d, say[1]);
    else if (what === 'shot') { S.bang(.8); }
    else if (what === 'fire' || what === 'miss') this.fire(d, what === 'miss');
    else if (what === 'cut') { this.props.ropes.g.visible = false; S.munch(1); }
    else if (what === 'panic') for (const a of this.live()) { a.o.graze = 0; const s = this.stage, x = (a.pos.x - s.x) * s.rx + (a.pos.z - s.z) * s.rz; a.path = [this.at(x * 1.4, 60)]; a.v = a.size < .5 ? 5 : 9; }
    else if (what === 'panic2') for (const a of this.live()) if (a.person) { a.o.aim = false; a.path = [this.at((Math.random() - .5) * 26, 60)]; a.v = 6.5; a.gun.visible = false; a.unarmed = true; }
  }
  fire(a, high) {
    a.o.aim = true; a.aim = .9; a.flashT = .07; a.gunPitch = high ? -.12 : 0; a.mesh.updateMatrixWorld(true); this.world.sound.bang(.9);
    const from = a.muzzle.getWorldPosition(V(0, 0, 0)), to = from.clone().add(V(Math.sin(a.yaw), high ? .1 : .01, Math.cos(a.yaw)).multiplyScalar(70)), P = this.world.people;
    const line = new THREE.Mesh(P.beam, P.tracer); line.position.copy(from); line.lookAt(to); line.scale.z = 70; const puff = this.puff('#efe6d2', .55, .5); puff.position.copy(from);
    this.world.scene.add(line, puff); this.fx.push({ o: line, t: .07 }, { o: puff, t: .9, life: .9, grow: 1.6, fade: .55 });
  }
  dust(a) { // feet of big animals raise dust
    if (this.fx.length > 60) return; const o = this.puff('#d8c79c', .3, 1.6);
    o.position.copy(a.pos); o.position.x += (Math.random() - .5) * 2; o.position.z += (Math.random() - .5) * 2; o.position.y += .3; this.world.scene.add(o); this.fx.push({ o, t: 1.4, life: 1.4, grow: 1.8, rise: .7, fade: .3 });
  }
  puff(color, opacity, size) { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.world.sky.smoke[0].material.map, color, opacity, transparent: true, depthWrite: false })); o.scale.setScalar(size); return o; }

  // ---------- Camera ----------
  shoot(dt) {
    const w = this.world, c = w.camera, s = this.shot, q = s.cam, u = Math.min(this.t / s.len, 1.4), e = u < 1 ? lerp(u, smooth(0, 1, u), .55) : 1 + (u - 1) * .2;
    const head = v => { if (Array.isArray(v)) return this.spot(v); const p = this.props[v]; if (p) return p.g.position.clone().add(V(0, v === 'ship' ? 5 : 1.8, 0)); const a = this.cast[v], P = a.pos.clone(); if (a.person) { const k = a.scale || 1; P.y += (a.fallen ? .3 : (1.86 - .8 * (a.sit === true ? 1 : 0) - .75 * a.bow) * k); P.x += Math.sin(a.yaw) * a.bow * .3; P.z += Math.cos(a.yaw) * a.bow * .3; } else P.y += a.height * (.62 - .35 * a.sleep); return P; };
    const A = q.a, B = q.b || q.a, m = [0, 1, 2].map(k => lerp(A[k], B[k], e)); let pos;
    if (q.on) { const a = this.cast[q.on], st = this.stage, base = a.pos.clone(); base.y = lerp(this.baseY ?? base.y, base.y, this.t ? Math.min(1, dt * 4) : 1); this.baseY = base.y; pos = V(base.x + st.rx * m[0] + st.fx * m[2], base.y + m[1], base.z + st.rz * m[0] + st.fz * m[2]); } else { pos = this.spot(m); this.baseY = undefined; }
    const look = head(q.track ? q.track[0] : q.l); if (q.track) { const st = this.stage, [, x, y, z] = q.track; look.copy(this.cast[q.track[0]].pos).add(V(st.rx * x + st.fx * z, y, st.rz * x + st.fz * z)); } if (q.m) look.lerp(head(q.m), e); if ((q.track || typeof q.l === 'string') && this.t && this.aimAt) { this.aimAt.lerp(look, 1 - Math.exp(-dt * 8)); look.copy(this.aimAt); } this.aimAt = look.clone();
    const ground = heightAt(pos.x, pos.z); pos.y = Math.max(pos.y, Math.max(ground, -.2) + .45); if (s.at === 'wood' || s.at === 'ridge') w.plants.collide(pos, .6);
    const h = (q.hand || .012) * (calmer ? 0 : 1), t = this.clock; pos.x += Math.sin(t * 1.7) * h; pos.y += Math.sin(t * 2.3) * h * .8; pos.z += Math.cos(t * 1.3) * h;
    if (this.shake > .01 && !calmer) { pos.y += Math.sin(t * 60) * this.shake * .09; this.shake *= Math.exp(-dt * 6); }
    c.position.copy(pos); c.lookAt(look);
    // Tall phones see less to the sides, so the lens opens up.
    const f = lerp(q.f || 45, q.g || q.f || 45, e) * rad, k = clamp(1.45 / c.aspect, 1, 2.05), fov = 2 * Math.atan(Math.tan(f / 2) * k) / rad; if (Math.abs(fov - c.fov) > .01) { c.fov = fov; c.updateProjectionMatrix(); }
    const d = pos.distanceTo(look); w.sky.shared.uSee.value.set(s.at === 'isle' ? 0 : Math.max(1.2, d - 1.2), Math.max(1.4, d * .3));
    this.near = look; const night = 1 - (w.sky.day ?? 1); this.lamp.intensity = night * (s.at === 'isle' ? 0 : 1) * (7 + d * d * .42); this.lamp.distance = 14 + d * 2; this.lamp.position.copy(pos).lerp(look, .3); this.lamp.position.y += 1.6 + d * .12; w.renderer.toneMappingExposure = 1.05 + night * .5;
  }

  // ---------- Frame ----------
  on() { return this.world.mode === 'story' && !this.paused; }
  step(real) {
    const w = this.world, dt = this.paused ? 0 : real, s = this.shot; this.clock = (this.clock || 0) + dt;
    if (!this.paused && !this.over) {
      this.t += dt;
      while (this.cues.length && this.cues[0][0] <= this.t) { const [, what, x] = this.cues.shift(); this.cue(what, x); }
      const l = s.lines[this.said]; if (l && this.t >= l.at) { this.said++; this.speak(l); this.now = l; }
      if (this.now && this.t > this.now.at + this.now.len + 1.2 && !this.talking()) { $('subs').textContent = ''; this.now = null; }
      if (this.rumble > 0) { this.rumble -= dt; this.shake = Math.max(this.shake || 0, .35); if ((this.beat = (this.beat || 0) - dt) < 0) { this.beat = .16 + Math.random() * .1; w.sound.step(.35 + Math.random() * .3); } }
      for (const a of this.live()) if (!a.o.ride) this.animate(a, dt); for (const a of this.live()) if (a.o.ride) this.animate(a, dt);
      for (const a of this.live()) if (!a.person && !a.air && a.speed > 6 && a.size > .7 && Math.random() < dt * 7) this.dust(a);
      for (const [n, p] of Object.entries(this.props)) if (p.g.visible) {
        if (p.o.go) { const [X, Z] = this.at(...p.o.go), dx = X - p.g.position.x, dz = Z - p.g.position.z, d = Math.hypot(dx, dz); if (d > .3) { const v = p.o.v * dt * clamp(d / 6, .1, 1) / d; p.g.position.x += dx * v; p.g.position.z += dz * v; } }
        if (p.sea) { const k = n === 'ship' ? .4 : 1; p.g.position.y = -.25 + Math.sin(this.clock * 1.1) * .1 * k; p.g.rotation.z = Math.sin(this.clock * .9) * .035 * k; p.g.rotation.x = Math.sin(this.clock * .7) * .03 * k; }
        if (p.door && p.o.open) p.door.rotation.y = smooth(p.o.open, p.o.open + 1.6, this.t) * 1.9;
        if (n === 'map' && p.o.burn) { const b = smooth(p.o.burn, p.o.burn + 2, this.t); p.sheet.position.set(lerp(.45, 0, b), lerp(1.05, .55, b), lerp(-.05, 1.6, b) * 0 - .05); p.sheet.material.emissiveIntensity = b * 1.6; p.sheet.scale.setScalar(Math.max(.001, 1 - smooth(p.o.burn + 1.6, p.o.burn + 4, this.t))); }
      }
      this.drift(dt);
    }
    this.shoot(dt); this.backdrop(dt);
    if (this.paused || this.over) { if (this.paused) this.score.stop(); else this.score.tick(this.mood, false); }
    else { this.score.tick(this.mood, !!this.now); w.sound.rain(this.rain); if (!this.rain) w.sound.ambience(dt, w.sky.day); }
    // Fades, the end of the shot and the progress bar
    const next = SHOTS[this.i + 1], end = s.len - this.t, held = this.talking() && this.t < s.len + 6; let black = s.fade ? 1 - smooth(.1, 1.2, this.t) : 0; if ((!next || next.fade) && !held && !this.over && next) black = Math.max(black, 1 - smooth(.05, .9, end));
    $('fadeOut').style.opacity = black.toFixed(2);
    if ((this.barAt = (this.barAt || 0) - real) < 0) { this.barAt = .25; this.drawBar(); }
    if ((this.idle = (this.idle || 0) - real) < 0 && !this.paused && !this.over) document.body.classList.remove('busy');
    if (this.t > s.len && !held && !this.paused && !this.over) { if (next) this.enter(this.i + 1); else { this.over = true; this.store.set('chapter', 0); $('filmEnd').hidden = false; document.body.classList.add('busy'); $('filmAgain').focus({ preventScroll: true }); } }
  }

  drift(dt) {
    const w = this.world;
    for (const f of [...this.fx]) { f.t -= dt; if (f.grow) { f.o.scale.addScalar(f.grow * dt); f.o.material.opacity = f.fade * Math.max(0, f.t / f.life); } if (f.rise) f.o.position.y += f.rise * dt; if (f.t < 0) { w.scene.remove(f.o); if (f.grow) f.o.material.dispose(); this.fx.splice(this.fx.indexOf(f), 1); } }
  }
  backdrop(dt) {
    const w = this.world, P = w.people; P.flame.scale.set(1 + Math.sin(w.clock * 9) * .12, 1 + Math.sin(w.clock * 13) * .22, 1); P.glow.intensity = (34 + Math.sin(w.clock * 11) * 7) * (1.35 - (w.sky.day ?? 1)) * (this.rain > .5 ? 0 : 1); P.flame.visible = this.rain < .5;
    const keep = w.sky.time; w.sky.rain = this.rain; w.sky.update(dt || 1e-5, w.camera, this.near, 1); if (this.paused) w.sky.time = keep;
    w.plants.update(w.camera.position.x, w.camera.position.z); if (dt) w.life.smallLife(dt, this.near, w.sky.day);
    if ((this.ferns = (this.ferns || 0) - dt) < 0) { this.ferns = .5; w.life.drawPatches(this.near, .5); }
  }

  // ---------- Words ----------
  talking() { return this.voice && this.spoken && !this.world.sound.muted && performance.now() - this.spoken < 14000 && !!window.speechSynthesis?.speaking; }
  speak({ who, text, len }) {
    const e = $('subs'); e.textContent = ''; if (who) { const b = document.createElement('b'); b.textContent = who + ': '; e.append(b); } e.append(text); e.classList.toggle('quote', !!who);
    const kid = who === 'Aru' && this.cast.aru6?.on; for (const n of who === 'Aru' ? ['aru', 'aru11', 'aru6'] : who === 'Dev' ? ['dad', 'old'] : who === 'Voss' ? ['voss'] : []) if (this.cast[n]?.on) this.cast[n].talk = len - .4;
    const y = window.speechSynthesis; if (!this.voice || !y || this.world.sound.muted) return;
    const u = new SpeechSynthesisUtterance(text), all = y.getVoices().filter(v => /^en/i.test(v.lang)); u.lang = 'en-GB';
    const pick = this.reader ||= all.find(v => /natural|premium|enhanced/i.test(v.name)) || all.find(v => /Google UK English Male|Daniel|Google UK|Samantha/i.test(v.name)) || all.find(v => v.default) || all[0]; if (pick) { u.voice = pick; u.lang = pick.lang; }
    [u.pitch, u.rate] = VOICE[kid ? 'child' : who]; u.onend = u.onerror = () => { this.spoken = 0; }; this.utter = u; this.spoken = performance.now(); y.speak(u);
  }
  hush() { this.spoken = 0; this.now = null; $('subs').textContent = ''; window.speechSynthesis?.cancel(); }
  card(s) {
    const e = $('filmCard'); e.className = ''; e.textContent = ''; const add = (tag, text) => { const x = document.createElement(tag); x.textContent = text; e.append(x); };
    if (s.title) { add('h2', 'Aru'); add('p', 'The Boy of the Lost Island'); } else if (s.end) { add('h2', 'The End'); add('p', 'For everyone who is still looking'); } else if (s.ch !== undefined && s.ch) { add('small', 'Chapter ' + (s.ch + 1)); add('h2', CHAPTERS[s.ch]); } else return;
    void e.offsetWidth; e.className = s.title || s.end ? 'on long' : 'on';
  }

  // ---------- Buttons ----------
  controls() {
    const seg = $('filmBar'); CHAPTERS.forEach((n, c) => { const b = document.createElement('button'), i = document.createElement('i'); b.title = b.ariaLabel = `Chapter ${c + 1}: ${n}`; b.style.flexGrow = SHOTS.filter(s => s.chapter === c).reduce((a, s) => a + s.len, 0); b.append(i); b.onclick = () => this.chapter(c); seg.append(b); });
    $('filmPlay').onclick = () => { this.pause(!this.paused); this.show(); }; $('filmNext').onclick = () => this.chapter(this.shot.chapter + 1); $('filmBack').onclick = () => this.chapter(this.t + this.i - this.starts[this.shot.chapter] > 4 ? this.shot.chapter : Math.max(0, this.shot.chapter - 1));
    $('filmVoice').onclick = () => { this.voice = !this.voice; this.store.set('voice', this.voice); this.label(); if (!this.voice) { this.spoken = 0; speechSynthesis?.cancel(); } this.show(); };
    $('filmQuit').onclick = $('filmDone').onclick = () => this.leave(); $('filmAgain').onclick = () => this.chapter(0);
    $('filmTouch').onclick = () => { if (document.body.classList.contains('busy') && !this.paused) { document.body.classList.remove('busy'); this.idle = 0; } else this.show(); };
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.world.mode === 'story' && !this.over) this.pause(true); }); addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && this.world.mode === 'story') this.show(); });
    window.speechSynthesis?.getVoices(); this.label();
  }
  label() { $('filmVoice').textContent = this.voice ? 'Voice on' : 'Voice off'; $('filmPlay').textContent = this.paused ? 'Play' : 'Pause'; }
  show() { this.idle = 5; document.body.classList.add('busy'); }
  pause(on) { this.paused = on; this.label(); if (on) { window.speechSynthesis?.pause(); this.world.sound.rain(0); document.body.classList.add('busy'); } else window.speechSynthesis?.resume(); }
  drawBar() {
    const s = this.shot; [...$('filmBar').children].forEach((b, c) => { let q = c < s.chapter ? 1 : 0; if (c === s.chapter) { const L = SHOTS.filter(x => x.chapter === c), a = L.slice(0, L.indexOf(s)).reduce((n, x) => n + x.len, 0) + Math.min(this.t, s.len); q = a / L.reduce((n, x) => n + x.len, 0); } b.firstChild.style.transform = `scaleX(${q.toFixed(3)})`; });
    $('filmName').textContent = `${s.chapter + 1}. ${CHAPTERS[s.chapter]}`;
  }
  key(e) { if (e.ctrlKey || e.metaKey || e.altKey) return; if (e.code === 'Escape') this.leave(); else if (e.code === 'Space') { if (e.target.closest?.('button')) return; e.preventDefault(); this.pause(!this.paused); this.show(); } else if (e.code === 'ArrowRight') this.chapter(this.shot.chapter + 1); else if (e.code === 'ArrowLeft') $('filmBack').click(); }
}
const calmer = matchMedia('(prefers-reduced-motion: reduce)').matches;
