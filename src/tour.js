// "Show me all 10": ten short shots, each first without one effect and then with it.
import * as THREE from 'three';
import { clamp, heightAt, lerp, slopeAt, smooth } from './terrain.js';
import { Dino } from './dinos.js';
import { Person } from './people.js';
import { EFFECTS } from './look.js';

const $ = id => document.getElementById(id), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), LAKE = { x: 110, z: 40 };
const on = (x, z, up = 0) => V(x, Math.max(0, heightAt(x, z)) + up, z);
export class Tour {
  constructor(world) { this.world = world; this.n = -1; this.cast = {}; $('tourStop').onclick = () => this.stop(); $('tourNext').onclick = () => this.next(); }
  actor(key) { const a = this.cast[key] ||= key === 'man' ? new Person(1) : new Dino(key); if (!a.mesh.parent) this.world.scene.add(a.mesh); a.mesh.visible = true; a.speed = a.graze = a.turn = a.pitch = 0; a.air = false; if (key === 'man') a.aim = 0; return a; }
  put(a, x, z, yaw) { a.pos.set(x, heightAt(x, z), z); a.yaw = yaw; for (let i = 0; i < 6; i++) { this.world.place(a, 1); a.animate(.03); } return a; }
  // Flat open ground near a point.
  flat(x0, z0) { const P = this.world.plants; let best = [x0, z0], q = 1e9; for (let i = 0; i < 1400; i++) { const r = 4 + i * .2, x = x0 + Math.cos(i * 2.4) * r, z = z0 + Math.sin(i * 2.4) * r, h = heightAt(x, z); if (h < 2.2 || h > 16) continue; let n = 0; P.near(x, z, 16, () => n++); let u = 0; for (let k = 0; k < 8; k++) for (const e of [5, 11]) u += Math.abs(heightAt(x + Math.cos(k * .785) * e, z + Math.sin(k * .785) * e) - h); const s = n * 1.5 + u * 2.5 + slopeAt(x, z) * 60 + Math.abs(heightAt(x + 9, z) - h) + Math.abs(heightAt(x, z + 9) - h) + r * .03; if (s < q) { q = s; best = [x, z]; } } return best; }
  shore() { let best = null, q = 1e9; for (let i = 0; i < 48; i++) { const a = i / 48 * 6.283, c = Math.cos(a), s = Math.sin(a); for (let r = 20; r < 90; r += .5) { const x = LAKE.x + c * r, z = LAKE.z + s * r; if (heightAt(x, z) > -.35) { const k = Math.abs(heightAt(x + c * 7, z + s * 7) - 1.2) + Math.abs(heightAt(x - c * 10, z - s * 10) + 2) * .6 + (Math.abs(heightAt(x - s * 9, z + c * 9) + .35) + Math.abs(heightAt(x + s * 9, z - c * 9) + .35)) * .8; if (k < q) { q = k; best = { x, z, c, s }; } break; } } } return best; }
  cliff() { let best = null, q = -1; for (let x = -430; x < 200; x += 7) for (let z = -430; z < 200; z += 7) { const h = heightAt(x, z), s = slopeAt(x, z); if (h < 5 || s < .95 || s > 2.2) continue; const gx = (heightAt(x + 3, z) - heightAt(x - 3, z)) / 6, gz = (heightAt(x, z + 3) - heightAt(x, z - 3)) / 6, l = Math.hypot(gx, gz), dx = -gx / l, dz = -gz / l; let n = 0; this.world.plants.near(x + dx * 7, z + dz * 7, 11, () => n++); let k = s - n * .5 + slopeAt(x - dx * 6, z - dz * 6) * .5 - Math.abs(Math.hypot(x + 205, z + 215) - 150) * .002 + (slopeAt(x + dz * 9, z - dx * 9) + slopeAt(x - dz * 9, z + dx * 9)) * .4; if (Math.hypot(x + 205, z + 215) < 60) k -= 3; if (k > q) { q = k; best = { x, z, dx, dz }; } } return best; }

  shots() {
    if (this.list) return this.list; const w = this.world, T = this, S = this.shore(), K = this.cliff(), [fx, fz] = this.flat(20, 0), fire = w.people.fire.position, sway = (t, a) => Math.sin(t * .5) * a;
    const meadow = (key, yaw = .5) => { T.back.push(w.plants.clear(fx, fz, 15)); return T.put(T.actor(key), fx, fz, yaw); };
    return this.list = {
      stone: { time: .36, rain: 0, blur: 0, start: s => { s.at = on(K.x, K.z); T.back.push(w.plants.clear(K.x + K.dx * 8, K.z + K.dz * 8, 9)); }, cam: t => { const m = 7 - t * .6, x = K.x + K.dx * 6.5 + K.dz * m, z = K.z + K.dz * 6.5 - K.dx * m; return [on(x, z, 4), on(K.x - K.dx * 1.5 - K.dz * 3, K.z - K.dz * 1.5 + K.dx * 3, 1.2), 54]; } },
      coat: { time: .38, rain: 0, wet: .9, blur: .25, start: s => { const d = s.d = meadow('rex', .6); s.at = d.pos; s.cast = [d]; s.h = d.height; }, run: (s, t) => { if (t > 3 && !s.cried) { s.cried = true; s.d.roar(); } }, cam: (t, s) => { const d = s.d, a = d.yaw + .75 + t * .05, h = d.height; return [V(d.pos.x + Math.sin(a) * h * 1.35, d.pos.y + h * .62, d.pos.z + Math.cos(a) * h * 1.35), V(d.pos.x + Math.sin(d.yaw) * h * .42, d.pos.y + h * .74, d.pos.z + Math.cos(d.yaw) * h * .42), 44]; } },
      ao: { time: .48, rain: 0, blur: 0, start: s => { const d = s.d = meadow('trike', .9); s.at = d.pos; s.cast = [d]; s.h = d.height; }, cam: (t, s) => { const d = s.d, a = d.yaw + 1.1 - t * .05, h = d.height; return [V(d.pos.x + Math.sin(a) * h * 2, d.pos.y + h * .42, d.pos.z + Math.cos(a) * h * 2), V(d.pos.x, d.pos.y + h * .28, d.pos.z), 42]; } },
      sky: { time: .42, rain: 0, blur: 0, len: 10, start: s => { s.at = on(S.x, S.z); }, run: (s, t) => { s.time = t < 5 ? .42 : lerp(.66, .742, smooth(5, 9.5, t)); }, cam: t => { const a = -2.9 + t * .03; return [V(LAKE.x - Math.cos(a) * 30, 5.5, LAKE.z - Math.sin(a) * 30), V(LAKE.x + Math.cos(a) * 60, 17, LAKE.z + Math.sin(a) * 60), 62]; } },
      wet: { time: .33, rain: .5, blur: 0, start: s => { const d = s.d = meadow('raptor', 2.2); s.at = d.pos; s.cast = [d]; s.h = d.height; }, run: (s, t) => { s.rain = t < 2.4 ? 0 : .6; }, cam: (t, s) => { const d = s.d, a = d.yaw - .6 + t * .04; return [V(d.pos.x + Math.sin(a) * 8, d.pos.y + 1.7, d.pos.z + Math.cos(a) * 8), V(d.pos.x, d.pos.y + .3, d.pos.z), 50]; } },
      mirror: { time: .7, rain: 0, blur: 0, start: s => { const d = s.d = T.put(T.actor('rex'), S.x + S.c * 1.5, S.z + S.s * 1.5, Math.atan2(-S.c, -S.s) + .9); s.at = d.pos; s.cast = [d]; s.h = d.height; T.back.push(w.plants.clear(S.x, S.z, 9)); }, cam: (t, s) => { const m = (t - 3.5) * .5; return [V(S.x - S.c * 13 - S.s * m, .9, S.z - S.s * 13 + S.c * m), V(S.x, .7, S.z), 54]; } },
      spray: { time: .36, rain: 0, blur: 0, start: s => { const d = s.d = T.actor('rex'); d.speed = 10; s.a = Math.atan2(S.s, S.c) - .32; s.cast = [d]; s.h = d.height; s.at = d.pos; s.r = Math.hypot(S.x - LAKE.x, S.z - LAKE.z); T.round(s, 0, 1); }, run: (s, t, dt) => T.round(s, dt), cam: (t, s) => { const p = s.d.pos, c = Math.cos(s.a + .05), q = Math.sin(s.a + .05); return [V(p.x - c * 10.5 - q * 3, 1.5, p.z - q * 10.5 + c * 3), V(p.x, 2.1, p.z), 52]; } },
      mist: { time: .93, rain: .55, mist: .016, blur: 0, tilt: -.05, start: s => { const d = s.man = meadow('man', .4); d.pos.y = heightAt(d.pos.x, d.pos.z); s.at = d.pos; s.cast = [d]; s.h = 2; }, run: (s, t) => { s.man.yaw = .62 + Math.sin(t * .8) * .22; s.man.mesh.rotation.y = s.man.yaw; }, cam: (t, s) => { const p = s.man.pos; const a = .95; return [V(p.x + Math.sin(a) * 8.5, p.y + 1.1, p.z + Math.cos(a) * 8.5), V(p.x + .9, p.y + 1.25, p.z - .4), 50]; } },
      blur: { time: .3, rain: 0, blur: 1.5, start: s => { const d = s.d = meadow('raptor', -.5); s.at = d.pos; s.cast = [d]; s.h = .5; }, cam: (t, s) => { const d = s.d, a = d.yaw + .55 + t * .04, h = d.height, P = V(d.pos.x + Math.sin(a) * h * 1.7, d.pos.y + h * .95, d.pos.z + Math.cos(a) * h * 1.7), L = V(d.pos.x + Math.sin(d.yaw) * h * .45, d.pos.y + h * .82, d.pos.z + Math.cos(d.yaw) * h * .45); s.far = P.distanceTo(L); return [P, L, 36]; } },
      grade: { time: .86, rain: 0, blur: .15, start: s => { s.at = on(fire.x, fire.z); s.h = 2; T.back.push(w.plants.clear(fire.x, fire.z, 12)); }, cam: t => { const a = .6 + t * .05; return [on(fire.x + Math.sin(a) * 6, fire.z + Math.cos(a) * 6, 1.9), on(fire.x, fire.z, 1.1), 50]; } },
    };
  }
  // Runs along the shore.
  round(s, dt, first) { const d = s.d, w = this.world; s.a += dt * d.speed / s.r; let r = s.r; for (let q = s.r - 14; q < s.r + 20; q += .4) if (heightAt(LAKE.x + Math.cos(s.a) * q, LAKE.z + Math.sin(s.a) * q) > -.45) { r = q; break; } s.rr = first ? r : lerp(s.rr, r, Math.min(1, dt * 2)); d.pos.x = LAKE.x + Math.cos(s.a) * s.rr; d.pos.z = LAKE.z + Math.sin(s.a) * s.rr; d.yaw = -s.a; w.place(d, first ? 1 : Math.min(1, dt * 8)); w.plants.collide(d.pos, d.radius); d.speed = 10; }

  start(only) {
    const w = this.world, L = w.movie; this.only = only; this.was = { time: w.sky.time, on: { ...L.on }, fov: w.camera.fov }; this.back = []; w.watch = null; w.keys.clear(); w.me.speed = 0; w.me.act = null;
    if (!L.movie) L.choose(true); for (const k in L.on) L.on[k] = true; L.apply(); document.body.classList.add('touring'); this.n = only ? EFFECTS.findIndex(e => e[0] === only) - 1 : -1; this.running = true; this.next();
  }
  next() {
    this.clean(); if (!this.running) return; if (this.only && this.shot) return this.stop(); if (++this.n >= EFFECTS.length) return this.stop();
    const [key, name, text, hindi] = EFFECTS[this.n], L = this.world.movie; this.key = key; this.t = 0; this.shot = Object.assign(Object.create(this.shots()[key])); this.shot.start(this.shot); for (const k in L.on) L.on[k] = k !== key; L.apply(); this.after = false; L.wet = Math.max(this.shot.wet || 0, this.shot.rain); L.look_ = 0;
    $('tourCount').textContent = `${this.n + 1} / ${EFFECTS.length}`; $('tourName').textContent = name; $('tourHindi').textContent = hindi; $('tourText').textContent = text; this.tag(); $('tourBar').style.width = (this.n + 1) * 10 + '%';
  }
  tag() { $('tourTag').textContent = this.after ? 'After' : 'Before'; $('tourTag').classList.toggle('on', this.after); }
  clean() { for (const f of this.back || []) f(); this.back = []; for (const a of Object.values(this.cast)) a.mesh.visible = false; }
  stop() {
    if (!this.running) return; const w = this.world, L = w.movie; this.running = false; this.clean(); this.shot = null; for (const a of Object.values(this.cast)) { w.scene.remove(a.mesh); a.dispose?.(); } this.cast = {}; Object.assign(L.on, this.was.on); L.apply(); w.sky.time = this.was.time; w.camera.fov = this.was.fov; w.camera.updateProjectionMatrix(); document.body.classList.remove('touring'); w.sinceLook = 0; w.look = null; w.movie.look_ = 0;
  }
  // After the normal camera.
  step(dt) {
    const w = this.world, s = this.shot, c = w.camera; if (!s) return; if (!w.playing) return this.stop(); this.t += dt; const len = s.len || 7;
    if (!this.after && this.t > 2.6) { this.after = true; w.movie.on[this.key] = true; w.movie.apply(); this.tag(); }
    s.run?.(s, this.t, dt); for (const a of s.cast || []) a.animate(dt);
    const [p, look, fov] = s.cam(this.t, s); p.y = Math.max(p.y, Math.max(0, heightAt(p.x, p.z)) + .5); c.position.copy(p); c.lookAt(look); const f = clamp(1.25 / c.aspect, 1, 1.7), v = 2 * Math.atan(Math.tan(fov * Math.PI / 360) * f) * 180 / Math.PI; if (Math.abs(c.fov - v) > .01) { c.fov = v; c.updateProjectionMatrix(); }
    w.sky.time = s.time; w.sky.rain = s.rain; const d = p.distanceTo(look); w.sky.shared.uSee.value.set(s.cast ? d - 1 : 0, (s.h || 2) * 1.2); w.me.mesh.visible = w.me.pos.distanceTo(p) > 30;
    if (this.t > len) this.next();
  }
}
