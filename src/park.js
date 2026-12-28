// The Atom Park: every atom and everything they make stands on the island as a giant 3D model.
// Walk nearer and it grows round you: electrons, then the nucleus, then the quarks. Walk away and it is small again.
import * as THREE from 'three';
import { clamp, heightAt, lerp, smooth } from './terrain.js';
import { ATOMS, GASES, KINDS, THINGS, atomModel, colorOf, crowdModel, decay, electronModel, electronsOf, free, light, looks, own, phase, quarkModel, shapeOf, sheet, sizes, thingModel } from './lab.js';

const $ = id => document.getElementById(id), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const PARK = { x: 255, z: -75, turn: 2.8, wide: 118, deep: 161 };
const BOXES = [['Water', -10, 'Ice'], ['Water', 25, 'Water'], ['Water', 130, 'Steam'], ['Oxygen gas', 25], ['Nitrogen gas', 25], ['Carbon dioxide', 25], ['Hydrogen gas', 25], ['Helium gas', 25]];
const TALL = 2.1, NEAR = 11; // size of a model in metres, and how many are drawn in full detail
const co = Math.cos(PARK.turn), si = Math.sin(PARK.turn);
export const spot = (u, v) => [PARK.x - u * co + (v - 72) * si, PARK.z + u * si + (v - 72) * co]; // u to the right, v from the gate inwards
const local = (x, z) => { const a = x - PARK.x, b = z - PARK.z; return [-a * co + b * si, a * si + b * co + 72]; };

export class Park {
  constructor(world) {
    this.world = world; this.root = new THREE.Group(); this.near = new THREE.Group(); this.beyond = new THREE.Group(); this.root.add(this.near, this.beyond); this.clock = 0; this.wait = 0; this.flying = []; const w = world, L = looks(), all = this.all = [];
    ATOMS.forEach(a => all.push({ type: 'atom', a, name: a.name, u: (a.col - 9.5) * 6.6, v: 16 + (a.row - 1) * 7 }));
    [...THINGS, ...GASES].forEach((t, i) => all.push({ type: 'thing', t, name: t.name, u: (i % 18 - 8.5) * 6.4, v: 93 + Math.floor(i / 18) * 6.4 }));
    BOXES.forEach(([n, deg, name], i) => all.push({ type: 'box', t: [...THINGS, ...GASES].find(t => t.name === n), deg, name: name || n, u: (i - 3.5) * 13.5, v: 5 }));
    for (const e of all) { const [x, z] = spot(e.u, e.v); e.x = x; e.z = z; e.y = heightAt(x, z); e.swell = 1; }
    w.plants.keepBare((x, z) => { const [u, v] = local(x, z); return Math.abs(u) < 66 && v > -22 && v < 162; }); for (let u = -60; u <= 60; u += 12) for (let v = -18; v <= 162; v += 12) w.plants.clear(...spot(u, v), 9.5);

    // Stands and signs
    const q = new THREE.Object3D(), pads = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.15, 1.35, .7, 24), new THREE.MeshStandardMaterial({ color: '#2a3a44', metalness: .6, roughness: .45 }), all.length), hoops = new THREE.InstancedMesh(new THREE.TorusGeometry(1.17, .035, 5, 32).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#7deeff', toneMapped: false }), all.length);
    all.forEach((e, i) => { q.position.set(e.x, e.y - .15, e.z); q.scale.setScalar(e.type === 'box' ? .01 : 1); q.updateMatrix(); pads.setMatrixAt(i, q.matrix); q.position.y = e.y + .2; q.updateMatrix(); hoops.setMatrixAt(i, q.matrix); }); q.scale.setScalar(1);
    this.signs(this.near, all.filter(e => e.type === 'atom'), sheet(), 1.35, 1.35, i => [i % 12 * 170 / 2048, 1 - (Math.floor(i / 12) + 1) * 170 / 2048, 170 / 2048, 170 / 2048]);
    const named = all.filter(e => e.type !== 'atom'), c = document.createElement('canvas'); c.width = 2048; c.height = 2048; const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle';
    named.forEach((e, i) => { x.save(); x.translate(i % 8 * 256, Math.floor(i / 8) * 80); x.fillStyle = '#07202b'; x.strokeStyle = e.type === 'box' ? '#ffd23f' : '#7deeff'; x.lineWidth = 4; x.beginPath(); x.roundRect(3, 3, 250, 74, 14); x.fill(); x.stroke(); x.fillStyle = '#fff'; let f = 32; do x.font = `900 ${f}px Nunito,sans-serif`; while (x.measureText(e.name).width > 234 && f-- > 14); x.fillText(e.name, 128, 41); x.restore(); });
    const words = new THREE.CanvasTexture(c); words.colorSpace = THREE.SRGBColorSpace; words.anisotropy = 4; const cut = named.length - BOXES.length, put = from => i => [(i + from) % 8 / 8, 1 - (Math.floor((i + from) / 8) + 1) * 80 / 2048, 1 / 8, 80 / 2048]; this.signs(this.beyond, named.slice(0, cut), words, 2.5, .78, put(0)); this.signs(this.near, named.slice(cut), words, 2.5, .78, put(cut));

    // Seen from far: all atoms of everything as simple balls in one mesh, and the rings of the 118 atoms in another.
    let n = 0, r = 0; for (const e of all) { e.from = n; e.ring = r; if (e.type === 'atom') { n++; r += e.a.shells.length; e.count = 1; } else if (e.type === 'thing') { shapeOf(e.t); e.s = sizes(e.t.sy, e.t.at, e.t.held, !!e.t.cell); n += e.count = e.t.sy.length; } else e.count = 0; }
    this.balls = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), L.ball, n - 118); this.cores = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), L.ball, 118); this.rings = new THREE.InstancedMesh(new THREE.TorusGeometry(1, .012, 3, 28), new THREE.MeshBasicMaterial({ color: '#8fefff', fog: false, toneMapped: false }), r);
    for (const e of all) { if (e.type === 'atom') this.cores.setColorAt(e.from, new THREE.Color(KINDS[e.a.kind][1])); else if (e.count) e.t.sy.forEach((s, i) => this.balls.setColorAt(e.from - 118 + i, colorOf(s))); this.far(e, true); }
    for (const o of [this.balls, this.cores, this.rings, pads, hoops]) o.frustumCulled = false; this.root.add(pads, hoops); this.near.add(this.cores, this.rings); this.beyond.add(this.balls); w.scene.add(this.root); this.buttons();
  }
  bend(pull) { // the balls and rings fly in a spiral toward a black hole of the Atom Powers
    this.pull = pull; for (const o of [this.balls, this.cores, this.rings]) { o.material = o.material.clone(); o.material.onBeforeCompile = s => { Object.assign(s.uniforms, pull); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uHole;uniform float uPull;').replace('#include <project_vertex>', `vec4 mvPosition=instanceMatrix*vec4(transformed,1.);{vec3 c=instanceMatrix[3].xyz-uHole;float k=clamp(uPull*2.2-length(c)/110.,0.,1.);k=k*k*(3.-2.*k);float a=k*k*7.,s=sin(a),q=cos(a);vec3 r=(mvPosition.xyz-uHole-c)*(1.-k*.9)+c*(1.-k);r.xz=mat2(q,s,-s,q)*r.xz;mvPosition.xyz=uHole+r;}mvPosition=modelViewMatrix*mvPosition;gl_Position=projectionMatrix*mvPosition;`); }; o.material.customProgramCacheKey = () => 'bend'; }
  }
  signs(to, list, map, W, H, place) {
    const pos = [], uv = [], idx = []; list.forEach((e, i) => { const [a, b, w, h] = place(i), rise = heightAt(...spot(e.u, e.v - 2)) + (e.type === 'box' ? 5.5 : .75); for (const back of [0, 1]) { const k = pos.length / 3; for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const [X, Z] = spot(e.u + (x - .5) * W * (back ? -1 : 1), e.v - (e.type === 'box' ? 0 : 2) + back * .04); pos.push(X, rise + (y - .5) * H * (e.type === 'box' ? 1.5 : 1), Z); uv.push(a + x * w, b + y * h); } idx.push(k, k + 1, k + 2, k, k + 2, k + 3); } });
    const g = new THREE.BufferGeometry(), keep = this.boards ||= []; g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); keep.push(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: .4, side: THREE.FrontSide, toneMapped: false }))); to.add(keep.at(-1));
  }
  far(e, on) {
    const q = this.dummy ||= new THREE.Object3D(), y = e.y + .5 + TALL; q.rotation.set(0, 0, 0);
    if (e.type === 'atom') { q.position.set(e.x, y, e.z); q.scale.setScalar(on ? .3 + .035 * e.a.shells.length : 0); q.updateMatrix(); this.cores.setMatrixAt(e.from, q.matrix); this.cores.instanceMatrix.needsUpdate = true; const S = e.a.shells.length; e.a.shells.forEach((_, i) => { q.rotation.set(.45 + Math.sin(i * 2.1) * .55, i * .7, i * 1.05); q.scale.setScalar(on ? lerp(.75, 1.1 + S * .14, S < 2 ? 1 : i / (S - 1)) : 0); q.updateMatrix(); this.rings.setMatrixAt(e.ring + i, q.matrix); }); this.rings.instanceMatrix.addUpdateRange(e.ring * 16, S * 16); this.rings.instanceMatrix.needsUpdate = true; }
    else if (e.count) { const k = TALL / e.s.wide; e.t.at.forEach((p, i) => { q.position.copy(p).multiplyScalar(k); q.position.x += e.x; q.position.y += y; q.position.z += e.z; q.scale.setScalar(on ? e.s.full[i] * k : 0); q.updateMatrix(); this.balls.setMatrixAt(e.from - 118 + i, q.matrix); }); this.balls.instanceMatrix.addUpdateRange((e.from - 118) * 16, e.count * 16); this.balls.instanceMatrix.needsUpdate = true; }
  }

  // ---------- Coming close ----------
  get inside() { const w = this.world, p = w.me.pos, [u, v] = local(p.x, p.z); return Math.abs(u) < PARK.wide / 2 + 8 && v > -14 && v < PARK.deep + 6; }
  enter(e) { // stand at the gate, or in front of one thing
    const w = this.world, me = w.me, [x, z] = e ? spot(e.u, e.v - (e.type === 'box' ? 7 : 4.6)) : spot(0, -9), [X, Z] = spot(0, 0), [X1, Z1] = spot(0, 1); me.pos.set(x, heightAt(x, z), z); me.yaw = Math.atan2(X1 - X, Z1 - Z); me.speed = 0; me.air = false; me.act = null; w.look = null; w.camYaw = me.yaw + Math.PI;
  }
  open(e) { if (e.model) return; e.level = ''; e.hold = new THREE.Group(); this.root.add(e.hold); e.age = 0; if (e.type === 'atom') { e.q ||= [e.a.z, e.a.mass - e.a.z, e.a.z]; this.show(e, 'atom'); } else this.show(e, e.type === 'box' ? 'box' : 'whole'); this.far(e, false); }
  shut(e) { this.sweep(e); e.hold.remove(e.model.g); free(e.model.g); this.root.remove(e.hold); e.model = e.hold = e.q = e.note = e.next = e.parts = null; e.swell = 1; this.far(e, true); }
  show(e, level) { // which picture of it: the whole atom, or what is inside
    if (e.level === level) return; e.level = level; const old = e.model; if (old) { e.hold.remove(old.g); free(old.g); }
    e.model = level === 'atom' ? atomModel(own(...e.q)) : level === 'proton' || level === 'neutron' ? quarkModel(level) : level === 'electrons' ? electronModel(e.t) : level === 'box' ? crowdModel(e.t, 1.2) : thingModel(e.t.sy, e.t.at, e.t.held, { solid: !!e.t.cell }); if (level === 'box') e.model.deg = e.deg; if (level === 'whole') e.model.full = true; e.hold.add(e.model.g); if (this.focus === e) this.talk(true);
  }
  step(dt) {
    const w = this.world, me = w.me, cam = w.camera, near = Math.hypot(cam.position.x - PARK.x, cam.position.z - PARK.z) < 330; this.root.visible = near; const here = w.playing && !w.watch && this.inside; document.body.classList.toggle('park', here); if (here !== this.was) { this.was = here; w.sky.shared.uMow.value.set(...(here ? [PARK.x, PARK.z, 95] : [0, 0, -9])); if (!here) { this.focus = null; } else this.talk(true); } if (!near) { for (const e of this.all) if (e.model) this.shut(e); return; }
    { const v = local(cam.position.x, cam.position.z)[1]; const wide = this.pull?.uPull.value > 0; for (const b of this.boards) b.visible = !(this.pull?.uPull.value > .12); this.near.visible = v < 104 || wide; this.beyond.visible = v > 56 || !here || wide; } const run = w.powers?.still ? 0 : dt; this.clock += run; const p = me.pos, fx = Math.sin(me.yaw) * 4, fz = Math.cos(me.yaw) * 4; if (here) { me.food = Math.max(me.food, .6); me.water = Math.max(me.water, .6); me.hp = 1; }
    for (const e of this.all) { e.d = Math.hypot(e.x - p.x, e.z - p.z); e.rank = Math.hypot(e.x - p.x - fx, e.z - p.z - fz) - (e.model ? 2 : 0); const k = clamp(((e.x - p.x) * fx + (e.z - p.z) * fz) / 16, 0, 1); e.front = Math.hypot(e.x - p.x - fx * k, e.z - p.z - fz * k) + e.d * .15 - (e === this.focus ? .5 : 0); }
    if ((this.wait -= dt) < 0) { this.wait = .07; const by = [...this.all].sort((a, b) => a.rank - b.rank), keep = new Set(by.filter(e => e.d < 34).slice(0, NEAR)); for (const e of this.all) if (e.type === 'box' && e.d < 60) keep.add(e); let made = false; for (const e of this.all) if (e.model && !keep.has(e)) this.shut(e); for (const e of by) if (!made && keep.has(e) && !e.model) { this.open(e); made = true; } }
    let best = null; if (here) for (const e of this.all) if (e.model && e.d < (e.type === 'box' ? 8 : 7) && (!best || e.front < best.front)) best = e; if (best !== this.focus) { this.focus = best; this.talk(true); }
    const big = best && best.type !== 'box' ? best.swell : 1, hide = 1 - smooth(1.35, 2.3, big);
    for (const e of this.all) {
      if (!e.model) continue; e.age += dt; const goal = e === best && e.type !== 'box' ? lerp(1, e.type === 'atom' ? 4.4 : e.t.cell ? 3.6 : 2.3, smooth(6.5, 2.2, e.d)) : 1; e.swell += (goal - e.swell) * (1 - Math.exp(-dt * 3)); const s = e.swell, fade = e === best ? 1 : e.d < 26 ? hide : 1;
      if (e === best) { if (e.type === 'atom') { const deep = e.level === 'proton' || e.level === 'neutron'; if (!deep && e.d < 1.7 && !e.parts && !e.next) this.show(e, 'proton'); else if (deep && e.d > 2.3) this.show(e, 'atom'); else if (deep && (this.flip = (this.flip || 0) + dt) > 9 && e.q[1]) { this.flip = 0; this.show(e, e.level === 'proton' ? 'neutron' : 'proton'); } } else if (e.type === 'thing') { if (e.level === 'whole') { e.model.full = e.d > 5.2 && !e.model.broken; e.model.letters = e.d < 8 && e.t.sy.length < 40; if (!e.t.cell && e.d < 2.9 && !e.model.broken) this.show(e, 'electrons'); } else if (e.d > 3.6) { this.show(e, 'whole'); e.model.full = false; } } }
      else if (e.level === 'electrons' || e.level === 'proton' || e.level === 'neutron') this.show(e, e.type === 'atom' ? 'atom' : 'whole'); else if (e.level === 'whole') { e.model.full = !e.model.broken; e.model.letters = false; }
      const m = e.model, unit = e.type === 'box' ? 1.5 : TALL / 1.72 * (e.level === 'proton' || e.level === 'neutron' ? .33 : m.scale ? m.scale() : 1.72 / m.size); e.hold.position.set(e.x, e.y + (e.type === 'box' ? 2.6 : .5 + TALL + (s - 1) * .15), e.z); e.hold.scale.setScalar(Math.max(.001, unit * s * fade)); e.hold.rotation.y = e.type === 'box' ? -PARK.turn : e.hold.rotation.y + run * .22 / s; if (this.pull?.uPull.value > 0) { const c = e.hold.position.clone().sub(this.pull.uHole.value); let k = clamp(this.pull.uPull.value * 2.2 - c.length() / 110, 0, 1); k = k * k * (3 - 2 * k); c.multiplyScalar(1 - k).applyAxisAngle(V(0, 1, 0), -k * k * 7); e.hold.position.copy(this.pull.uHole.value).add(c); e.hold.scale.multiplyScalar(1 - k * .95); } e.hold.updateMatrixWorld(true); if (e.d < 45) m.tick(this.clock, run, cam);
    }
    for (const f of [...this.flying]) { f.t += dt; f.o.position.addScaledVector(f.v, dt); f.o.material.opacity = clamp(1.6 - f.t, 0, 1); if (f.grow) f.o.scale.setScalar(f.grow * (1 + (f.t - .9) * 2)); if (f.t > 1.6) { this.root.remove(f.o); f.o.material.dispose(); this.flying.splice(this.flying.indexOf(f), 1); } }
    for (const e of this.all) if (e.parts) for (const p of e.parts) { p.far = (p.far || 0) + dt; p.g.position.copy(e.hold.position).addScaledVector(p.v, 3.4 * (1 - Math.exp(-p.far * 1.6))); p.g.scale.setScalar(p.k); p.g.updateMatrixWorld(true); p.m.tick(this.clock, dt, cam); }
    for (const e of this.all) if (e.next && (e.wait -= dt) < 0) { const f = e.next; e.next = null; f(); }
    if (here) this.talk();
  }

  // ---------- The gun ----------
  // What the finger points at: an electron, a proton or neutron, a quark, or a ball of a molecule.
  aim(x, y) {
    const c = this.world.camera, ray = this.ray ||= new THREE.Raycaster(), v = V(); c.updateMatrixWorld(); ray.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), c); let best = null; const take = (d, o) => { if (d > 1 && d < 45 && (!best || d < best.d)) best = { d, ...o }; };
    for (const e of this.all) {
      const m = e.model; if (!m || e.hold.scale.x < .05 || e.parts) continue; const solid = m.core || m.balls;
      if (solid) { const h = ray.intersectObject(solid)[0]; if (h) take(h.distance, { e, i: h.instanceId, at: h.point, kind: m.kind ? m.kind[h.instanceId] : 'ball' }); }
      if (m.core && m.heart * e.hold.scale.x < 1.2 && best?.e !== e) { e.hold.getWorldPosition(v); if (ray.ray.distanceToPoint(v) < Math.max(.35, m.heart * e.hold.scale.x * 1.15)) take(v.distanceTo(c.position), { e, at: v.clone(), kind: m.kind[Math.floor(Math.random() * m.kind.length)] }); }
      if (e.level === 'proton' || e.level === 'neutron') { e.hold.getWorldPosition(v); if (ray.ray.distanceToPoint(v) < 1.9 * e.hold.scale.x) take(v.distanceTo(c.position), { e, at: v.clone(), kind: 'quark' }); }
      if (m.dots) { const at = m.dots.geometry.attributes.position; let q = 34; for (let i = 0; i < at.count; i++) { v.fromBufferAttribute(at, i); m.g.localToWorld(v); const far = v.distanceTo(c.position), at0 = v.clone(); v.project(c); if (v.z > 1) continue; const d = Math.hypot((v.x + 1) / 2 * innerWidth - x, (1 - v.y) / 2 * innerHeight - y); if (d < q && (!best || (best.e === e ? best.kind === 'electron' : far < best.d))) { q = d; best = null; take(far, { e, at: at0, kind: 'electron' }); } } }
    }
    return best;
  }
  shoot(x, y) { // true when it hit something
    const w = this.world, me = w.me, hit = this.aim(x, y); if (!hit || me.reload > 0) return !!hit;
    if (me.person) { const from = me.pos.clone(); from.y += 1.6; const dir = hit.at.clone().sub(from), dist = dir.length(); dir.normalize(); me.act = null; me.yaw = Math.atan2(dir.x, dir.z); me.mesh.rotation.y = me.yaw; me.animate(.001); w.people.shoot(me, dir, { dist, show: true }); w.shake = Math.max(w.shake || 0, .08); } else { me.reload = .4; w.sound.bang(.6); setTimeout(() => me.reload = 0, 400); }
    if (!this.told) { this.told = 1; w.toast('Your gun fires tiny fast particles, like the atom smashers of scientists.', 5); } this.hit(hit); return true;
  }
  hit({ e, at, kind, i }) {
    if (e.type === 'box') { e.model.deg = e.deg = Math.min(600, e.deg + 35); for (const a of e.model.all) a.v.addScaledVector(V().randomDirection(), 2.5); this.note(e, `The shot gave them energy, so they move faster. That is what heat is: ${e.deg} °C now.`); return; }
    if (e.type === 'thing') { if (e.level !== 'whole') this.show(e, 'whole'); e.model.full = false; e.model.blast(e.level === 'whole' && i < e.t.at.length ? i : 0, !e.t.cell); this.spark(at, '#ffd23f', 1.4); e.held = 6; this.note(e, e.t.cell ? 'You broke a piece of the crystal. Then the atoms pull each other back into the pattern.' : e.t.at.length < 2 ? 'It has no bonds to break. It just flies on.' : 'You broke the bonds! That takes energy. When the atoms join again, they give the energy back.'); e.next = () => { this.spark(e.hold.position, '#bff6ff', 2); this.note(e, 'They joined again and gave the energy back.', 4); }; e.wait = 5.6; return; }
    if (kind === 'quark') { this.fly(at, '#ffb14a', V().randomDirection(), .5); this.fly(at, '#6aa8ff', V().randomDirection(), .5); this.spark(at, '#ffe45c', 2); this.note(e, 'A quark never comes out alone! The energy of the shot made new quarks, and they left together as a pair.'); return; }
    if (kind === 'electron') { const q = [e.q[0], e.q[1], e.q[2] - 1]; this.fly(at, '#e8fdff', at.clone().sub(e.hold.position)); this.turn(e, q); this.note(e, `You knocked an electron out. ${this.name(e)} is now an ion: ${this.charge(e)}. It pulls on free electrons.`); this.catch(e); return; }
    let [z, n, q] = e.q; if (z >= 90) return this.split(e, at);
    this.spark(at, '#ff9a6b', 2); this.fly(at, kind === 'proton' ? '#ff5a4d' : '#a9c0e6', V().randomDirection(), .7); const old = this.name(e); if (kind === 'proton') z--; else n--;
    if (z < 1) { this.gone(e, n ? 'Only the neutron is left. Alone it lives about 15 minutes.' : 'You hit its only proton. There is no nucleus now, so the electron flies away.'); return; }
    this.turn(e, [z, n, Math.min(q, z)]); this.note(e, kind === 'proton' ? `A proton flew out! With ${z} proton${z > 1 ? 's' : ''} it is not ${old} any more. It is ${ATOMS[z - 1].name}.` : `A neutron flew out. It is still ${old}, but lighter.`); this.settle(e, true);
  }
  name(e) { return ATOMS[e.q[0] - 1].name; }
  charge(e) { const c = e.q[0] - e.q[2]; return (c > 0 ? '+' : '−') + Math.abs(c); }
  turn(e, q) { e.q = q; e.level = ''; this.show(e, 'atom'); }
  note(e, text, time = 9) { e.note = { text, end: this.clock + time }; this.talk(true); }
  later(e, time, f) { e.wait = time; e.next = f; }
  catch(e) { this.later(e, 3.5, () => { if (e.q[2] >= e.q[0]) return; this.turn(e, [e.q[0], e.q[1], e.q[2] + 1]); this.spark(e.hold.position, '#c8f4ff', 2.6); const full = e.q[2] === e.q[0]; this.note(e, full ? `${this.name(e)} caught an electron and gave out light. Now it has as many electrons as protons again.` : 'It caught an electron and gave out light.'); if (!full) this.catch(e); else this.settle(e); }); }
  settle(e, first) { // an unstable nucleus changes step by step until nature keeps it
    const [z, n] = e.q, d = decay(z, n); if (!d) { if (e.q[2] < z) this.catch(e); else if (!first && this.focus === e) this.note(e, `${this.name(e)}-${z + n} is a kind that nature keeps. Walk away and come back to start again.`); return; }
    this.later(e, 3.6, () => {
      const old = `${this.name(e)}-${z + n}`, c = e.hold.position; if (d.way === 'halves') { this.fly(c, '#ffd27a', V(1, .4, 0), 1.1); } else this.fly(c, { alpha: '#ffd27a', minus: '#e8fdff', plus: '#ff9fd6', proton: '#ff5a4d', neutron: '#a9c0e6' }[d.way], V().randomDirection(), d.way === 'alpha' ? 1.1 : .6); this.spark(c, '#b8ff5c', 1.8); if (this.world.sound.ctx) this.world.sound.tone(900, 200, .25, 'triangle', .14);
      this.turn(e, [d.z, d.n, d.z]); const now = `${this.name(e)}-${d.z + d.n}`; this.note(e, `${old} was unstable. ${{ alpha: 'It threw out 2 protons and 2 neutrons together (alpha)', minus: 'One neutron turned into a proton and an electron flew out (beta)', plus: 'One proton turned into a neutron and a positron flew out', proton: 'A proton fell out', neutron: 'A neutron fell out', halves: 'It broke into two helium atoms' }[d.way]}. Now it is ${now}. In nature this can take from less than a second to millions of years.`); this.settle(e);
    });
  }
  split(e, at, deep = 0) { // fission: two smaller atoms and a few free neutrons
    const [z, n] = e.q, a = Math.round(z * .39), b = z - a, left = n - 3, na = Math.round(left * .385), nb = left - na, X = own(a, na, a), Y = own(b, nb, b); this.sweep(e); e.model.g.visible = false; e.parts = [X, Y].map((q, i) => { const m = atomModel(q), g = new THREE.Group(), v = V().randomDirection(); v.y = .15; if (i) v.copy(e.parts0).negate(); else e.parts0 = v; v.normalize(); g.add(m.g); g.position.copy(e.hold.position); this.root.add(g); return { m, g, v: v.clone(), k: TALL / 1.8 * Math.max(1, e.swell * .55) }; });
    this.spark(at, '#fff4c8', 9); this.world.shake = .5; this.world.sound.bang?.(1); this.world.sound.thunder?.(); for (let i = 0; i < 3; i++) this.fly(at, '#a9c0e6', V().randomDirection(), .7, 14);
    this.note(e, `Fission! ${ATOMS[z - 1].name} split into ${X.name} and ${Y.name}, and 3 neutrons flew out. It gives very much energy. Power stations use this heat to make electricity.`, 12); this.later(e, 11, () => { this.sweep(e); if (e.model) { this.turn(e, [e.a.z, e.a.mass - e.a.z, e.a.z]); this.note(e, 'Here is a new one, so you can try again.', 4); } });
    if (deep < 3) { const o = this.all.filter(o => o !== e && o.type === 'atom' && o.a.z >= 92 && o.a.z <= 98 && o.model && !o.parts && Math.hypot(o.x - e.x, o.z - e.z) < 8)[0]; if (o) { this.later(o, 1.3, () => { if (o.model) { this.split(o, o.hold.position.clone(), deep + 1); if (this.focus === e) this.note(e, `A flying neutron hit ${o.a.name} next door and split it too. This is a chain reaction.`, 9); } }); } }
  }
  sweep(e) { if (e.parts) for (const p of e.parts) { this.root.remove(p.g); free(p.m.g); } e.parts = null; if (e.model) e.model.g.visible = true; }
  gone(e, text) { e.model.g.visible = false; this.fly(e.hold.position, '#e8fdff', V().randomDirection(), .6); this.note(e, text, 7); this.later(e, 6, () => { if (e.model) this.turn(e, [e.a.z, e.a.mass - e.a.z, e.a.z]); }); }
  fly(from, color, dir, size = .6, speed = 9) { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: looks().glow, color, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })), v = dir.clone().normalize(); v.y = Math.abs(v.y); o.position.copy(from); o.scale.setScalar(size); this.root.add(o); this.flying.push({ o, v: v.multiplyScalar(speed), t: 0 }); }
  spark(at, color, size) { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: looks().glow, color, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); o.position.copy(at); this.root.add(o); this.flying.push({ o, v: V(), t: .9, grow: size }); }

  // ---------- Touching ----------
  tap(x, y) { return this.was && this.shoot(x, y); }
  change(k, by, from) { // k: 0 proton, 1 neutron, 2 electron
    const e = this.focus; if (!e || e.type !== 'atom') return; const q = [...e.q]; q[k] += by; const S = this.world.sound;
    if (q[0] < 1 || q[0] > 118 || q[1] < 0 || q[1] > 190 || q[2] < 0 || q[2] > 118 || q[2] > q[0] + 3) return this.world.toast(k === 2 && by > 0 ? 'It cannot hold more electrons.' : 'It cannot change more.', 2.5);
    e.q = q; e.level = ''; this.show(e, 'atom'); if (S.ctx) S.tone(by > 0 ? 420 : 720, by > 0 ? 840 : 300, .18, 'sine', .14);
    e.next = e.note = null; if (from || by < 0) { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: looks().glow, color: ['#ff5a4d', '#a9c0e6', '#e8fdff'][k], blending: THREE.AdditiveBlending, depthWrite: false, fog: false })), c = e.hold.position; o.position.copy(from || c); o.scale.setScalar(.7); this.root.add(o); const v = from ? from.clone().sub(c).normalize() : V().randomDirection(); v.y = Math.abs(v.y); this.flying.push({ o, v: v.multiplyScalar(9), t: 0 }); } this.talk(true);
  }
  heat(by) { const e = this.focus; if (e?.type !== 'box') return; e.model.deg = e.deg = clamp(e.deg + by, -272, 600); this.talk(true); }
  talk(force) { // the small card: what you are looking at
    const e = this.focus, place = !e ? '' : e.level === 'proton' || e.level === 'neutron' ? e.level : e.type === 'atom' ? (e.swell > 3 ? 'nucleus' : e.swell > 1.9 ? 'in' : 'out') : e.type === 'box' ? 'box' : e.level === 'electrons' ? 'electrons' : e.swell > 2 ? 'in' : 'out', key = (e?.name || '') + place + (e?.note && e.note.end > this.clock ? 'n' : ''); if (!force && key === this.said) return; this.said = key;
    let name = 'Atom Park', text = 'Walk to an atom. Go closer and it grows. Touch it to shoot it and see what happens.'; $('parkAtom').hidden = e?.type !== 'atom' || !this.play; $('parkPlay').hidden = e?.type !== 'atom'; $('parkFind').hidden = $('parkMix').hidden = !!e; $('parkBox').hidden = e?.type !== 'box'; $('parkMore').hidden = !e || e.type === 'box';
    if (e?.type === 'atom') { const [z, n, q] = e.q, a = own(z, n, q), charge = z - q; name = a.name + (charge ? ` ion, ${charge > 0 ? '+' : '−'}${Math.abs(charge)}` : '');
      text = place === 'proton' ? 'You are inside a proton! It has 3 quarks: 2 up (u) and 1 down (d).' : place === 'neutron' ? 'You are inside a neutron! It has 3 quarks: 1 up (u) and 2 down (d).' : place === 'nucleus' ? `The nucleus: ${z} proton${z > 1 ? 's' : ''} (red) and ${n} neutron${n === 1 ? '' : 's'} (blue). Go closer to look inside one.` : place === 'in' ? `You are inside the atom. ${q} electron${q === 1 ? ' flies' : 's fly'} round you. Touch one to shoot it.` : a.about;
      if (n !== e.a.mass - e.a.z || z !== e.a.z) text += a.known ? ' Nature has this kind.' : ' Nature does not keep this kind: it breaks apart, or cannot exist.'; [z, n, q].forEach((v, i) => $('parkAtom').children[i].querySelector('b').textContent = `${v} ${['proton', 'neutron', 'electron'][i]}${v === 1 ? '' : 's'}`); }
    else if (e?.type === 'thing') { name = `${e.t.name}  ${e.t.f.replace(/\d/g, d => '₀₁₂₃₄₅₆₇₈₉'[d])}`; if (place === 'electrons') { const k = electronsOf(e.t); text = k.shared ? `${k.shared} electrons are shared (yellow). They hold the atoms together. Green ones stay with one atom, blue ones sit deep inside.` : 'Its electrons stay with their own atom, so these atoms fly alone.'; } else text = place === 'in' && e.t.cell ? 'You are inside the crystal. The same pattern goes on and on.' : e.t.about; }
    else if (e) { const s = phase(e.t, e.deg); name = `${e.t.name.replace(/ gas$/, '')}, ${e.deg} °C: ${s}`; text = { solid: 'Cold: they hold their places and only shake.', liquid: 'Warm: they roll over each other and stay together.', gas: `Hot enough to fly free, about ${Math.round(e.model.speed() * 3.6 / 10) * 10} km an hour.` }[s]; }
    if (e?.note) { if (e.note.end > this.clock) text = e.note.text; else e.note = null; }
    $('parkName').textContent = name; $('parkText').textContent = text;
  }
  buttons() {
    const w = this.world; ['Proton', 'Neutron', 'Electron'].forEach((n, k) => { const r = document.createElement('div'), b = document.createElement('b'); for (const [t, by] of [['−', -1], ['+', 1]]) { const x = document.createElement('button'); x.textContent = t; x.setAttribute('aria-label', `${by > 0 ? 'Add' : 'Remove'} one ${n.toLowerCase()}`); x.onclick = () => { this.change(k, by); x.blur(); }; r.append(x); } r.insertBefore(b, r.lastChild); $('parkAtom').append(r); });
    $('parkCold').onclick = () => { this.heat(-(Math.abs(this.focus?.deg) > 120 ? 40 : 15)); $('parkCold').blur(); }; $('parkHot').onclick = () => { this.heat(this.focus?.deg < -120 ? 40 : 15); $('parkHot').blur(); };
    $('parkPlay').onclick = () => { this.play = !this.play; $('parkPlay').setAttribute('aria-pressed', this.play); $('parkPlay').blur(); this.talk(true); };
    $('parkMore').onclick = () => { const e = this.focus; if (e) w.openLab(l => e.type === 'atom' ? l.atomView(ATOMS[e.q[0] - 1]) : l.thingView(e.t)); }; $('parkFind').onclick = () => w.openLab(); $('parkMix').onclick = () => w.openLab(l => l.mixView());
  }
}
