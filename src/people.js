// People: an explorer you can play, and an armed crew that lives at the old camp.
import * as THREE from 'three';
import { HALF, clamp, heightAt, lerp } from './terrain.js';

export const MAN = {
  name: 'Explorer', short: 'Man with gun', fact: 'Small and slow, but armed. Stay near the camp crew at first.',
  walk: 5, run: 11, wade: 1.1, r: .55, voice: 300, person: true, legs: [{}, { arm: true }],
};
export const MAN_NEED = { tough: 1, meat: 0, eats: 'any', bite: 0 };
const rand = Math.random, angleTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const mats = {}, mat = c => mats[c] ||= new THREE.MeshStandardMaterial({ color: c, roughness: .85 });
const geos = {}, capsule = (r, l) => geos[r + ',' + l] ||= new THREE.CapsuleGeometry(r, l, 4, 10);

export class Person {
  // cast: how a story character looks. Without it this is one of the armed crew.
  constructor(look = 0, cast = null) {
    let shirt = ['#c8a25a', '#4f7391', '#9a4f38', '#6f7f4a', '#c9c1a6'][look % 5], skin = ['#c98d63', '#8a5a3b', '#e0ac84', '#6d4630', '#b87a50'][look % 5], cloth = ['#5a4a36', '#3f4a3a'][look % 2];
    const own = { hat: '#8c7346', gun: true, pack: '#5f6b3a', boots: '#3a2718', ...(cast ? { hat: null, gun: false, pack: null } : {}), ...cast }; this.own = own; this.unarmed = !own.gun;
    if (cast) { shirt = own.shirt; skin = own.skin; cloth = own.cloth; }
    Object.assign(this, { key: 'man', person: true, spec: MAN, need: MAN_NEED, size: 1, model: { length: .9 }, height: 2, radius: .55, yaw: 0, pitch: 0, speed: 0, turn: 0, phase: rand() * 6, t: rand() * 9, call: 0, graze: 0, bow: 0, sleep: 0, bite: 0, flap: 0, vy: 0, air: false, aim: 0, hp: 1, reload: 0 });
    const g = this.mesh = new THREE.Group(); g.rotation.order = 'YXZ'; this.pos = g.position;
    const part = (geo, m, x, y, z, to) => { const o = new THREE.Mesh(geo, mat(m)); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
    const pivot = (x, y, z, to) => { const o = new THREE.Group(); o.position.set(x, y, z); to.add(o); return o; };
    this.body = pivot(0, 1, 0, g);
    this.legs = [-1, 1].map(s => { const hip = pivot(s * .14, .98, 0, g); part(capsule(.105, .3), cloth, 0, -.22, 0, hip); const knee = pivot(0, -.46, 0, hip); part(capsule(.08, .32), cloth, 0, -.2, 0, knee); part(new THREE.BoxGeometry(.17, .13, .34), own.boots, 0, -.46, .06, knee); return { hip, knee, s }; });
    const chest = part(capsule(.22, .36), shirt, 0, .34, 0, this.body); chest.scale.set(1.12, 1, .78);
    part(new THREE.CylinderGeometry(.235, .235, .08, 12), '#3a2718', 0, .06, 0, this.body).scale.z = .8;
    if (own.pack) part(new THREE.BoxGeometry(.36, .44, .2), own.pack, 0, .4, -.27, this.body);
    if (own.scarf) part(new THREE.TorusGeometry(.15, .055, 8, 16).rotateX(Math.PI / 2), own.scarf, 0, .68, .01, this.body);
    if (own.sash) { const b = part(new THREE.TorusGeometry(.255, .03, 6, 24).rotateX(Math.PI / 2).scale(1.3, 1, .76), own.sash, 0, .36, 0, this.body); b.rotation.z = .82; }
    this.torso = [...this.body.children];
    this.head = pivot(0, .82, 0, this.body); part(new THREE.SphereGeometry(.16, 14, 12), skin, 0, .08, 0, this.head).scale.y = 1.15;
    if (own.hat) { part(new THREE.CylinderGeometry(.3, .32, .035, 18), own.hat, 0, .19, 0, this.head); part(new THREE.CylinderGeometry(.14, .175, .16, 14), own.hat, 0, .27, 0, this.head); }
    if (!cast) for (const x of [-.06, .06]) part(new THREE.SphereGeometry(.022, 6, 5), '#17110c', x, .1, .15, this.head);
    else this.face(part, own, skin);
    this.arms = [-1, 1].map(s => { const up = pivot(s * .29, .56, 0, this.body); part(capsule(.07, .22), shirt, 0, -.16, 0, up); const low = pivot(0, -.33, 0, up); part(capsule(.055, .22), skin, 0, -.15, 0, low); return { up, low, s }; });
    if (this.makeWhistle) this.makeWhistle(this.arms[1].low);
    if (this.staffOf) { const s = this.staff = part(new THREE.CylinderGeometry(.022, .03, 2, 7), this.staffOf, 0, -.32, .02, this.arms[0].low); s.rotation.x = 1.25; }
    this.gun = pivot(.1, .36, .3, this.body);
    part(new THREE.BoxGeometry(.06, .13, .42), '#6b4526', 0, -.03, -.1, this.gun); const barrel = part(new THREE.CylinderGeometry(.022, .022, .85, 8), '#2b2f33', 0, .03, .42, this.gun); barrel.rotation.x = Math.PI / 2;
    this.gun.visible = !this.unarmed;
    this.muzzle = pivot(0, .03, .9, this.gun);
    this.flash = new THREE.Mesh(new THREE.OctahedronGeometry(.2), new THREE.MeshBasicMaterial({ color: '#ffe08a' })); this.flash.visible = false; this.muzzle.add(this.flash);
  }
  // Story acting: free arms, sitting, talking and blinking.
  act(dt, run, m) {
    const k = Math.min(1, dt * 7), t = this.t, P = POSE[this.pose];
    if (this.unarmed) this.arms.forEach((r, i) => {
      const right = r.s > 0, p = P && (right ? P[0] : P[1]), sw = Math.sin(this.phase + (right ? 0 : Math.PI)) * lerp(.35, 1, run) * m;
      const to = p || [sw + (!right && this.staff ? -.35 : 0) + Math.sin(t * 1.3) * .03, r.s * .1, -.2 - run * 1.2, 0], w = this.pose === 'wave' && right ? Math.sin(t * 8) * .35 : 0, q = r.want ||= [0, 0, 0, 0];
      for (let j = 0; j < 4; j++) q[j] = p ? lerp(q[j], to[j], k) : lerp(q[j], to[j], Math.min(1, dt * 14));
      r.up.rotation.set(q[0], 0, q[1]); r.low.rotation.set(q[2], 0, q[3] + w);
    });
    if (this.whistle) this.whistle.visible = this.pose === 'whistle' || this.pose === 'show';
    this.sat = lerp(this.sat || 0, this.sit ? 1 : 0, k);
    if (this.sat > .01) { // on the ground, or astride an animal
      const a = this.sat, ride = this.sit === 'ride', drop = ride ? 0 : .8 * a;
      this.body.position.y -= drop; for (const l of this.legs) { l.hip.position.y -= drop; l.hip.rotation.x = lerp(l.hip.rotation.x, ride ? -.95 : -1.5, a); l.hip.rotation.z = l.s * (ride ? .62 : .12) * a; l.knee.rotation.x = lerp(l.knee.rotation.x, ride ? 1.15 : .35, a); }
    } else for (const l of this.legs) l.hip.rotation.z = 0;
    this.body.rotation.x += this.stoop || 0; this.head.rotation.x += this.nod || 0; this.head.rotation.y = lerp(this.head.rotation.y, this.gaze || 0, k);
    this.talk = Math.max(0, (this.talk || 0) - dt);
    this.mouth.scale.y = this.talk ? .3 + Math.abs(Math.sin(t * 11) * Math.sin(t * 4.3)) * .75 : this.call ? 1.1 : .2;
    const blink = t % 3.7 < .12 ? .1 : 1; for (const e of this.eyes) e.scale.y = blink * (this.pose === 'cry' ? .35 : 1);
    this.brows.forEach((b, i) => { b.rotation.z = (i ? -1 : 1) * (this.mood === 'angry' ? -.38 : this.mood === 'sad' ? .4 : .1); });
  }
  // Seen from inside: hide the head, body and legs, and keep the arms and rifle up.
  firstPerson(on) { if (this.inside === on) return; this.inside = on; this.body.scale.x = on ? -1 : 1; for (const o of [this.head, ...this.torso, ...this.legs.map(l => l.hip)]) o.visible = !on; }
  face(part, own, skin) {
    const H = this.head, ball = (r, c, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = part(new THREE.SphereGeometry(r, 14, 10), c, x, y, z, H); o.scale.set(sx, sy, sz); return o; };
    this.eyes = [-1, 1].map(s => [ball(.031, '#fbf6ea', s * .062, .105, .136, 1.1, 1, .5), ball(.018, '#20140d', s * .06, .105, .15, 1, 1.1, .5)]).flat();
    this.brows = [-1, 1].map(s => { const b = part(new THREE.BoxGeometry(.062, .014, .016), own.hair || '#2a1a10', s * .062, .157, .146, H); b.rotation.z = s * -.1; return b; });
    ball(.024, skin, 0, .065, .16, .9, 1, 1.1); for (const s of [-1, 1]) ball(.034, skin, s * .158, .085, .0, .5, 1, .8);
    this.mouth = ball(.034, '#6b2620', 0, .008, .143, 1.05, .22, .45);
    if (own.hair) { const cap = part(new THREE.SphereGeometry(.176, 18, 12, 0, 6.3, 0, 1.55), own.hair, 0, .105, -.022, H); cap.scale.set(1, 1.08, 1.02); cap.rotation.x = -.32;
      for (const [x, a] of [[-.09, .35], [-.02, .1], [.06, -.3]]) { const f = part(new THREE.ConeGeometry(.045, .11, 6), own.hair, x, .225, .11, H); f.rotation.set(1.9, 0, a); }
      if (own.long) { const l = part(capsule(.1, .22), own.hair, 0, -.03, -.125, H); l.scale.set(1.25, 1, .6); } }
    if (own.beard) { const b = ball(.12, own.beard, 0, -.035, .055, 1.02, .82, .95); b.renderOrder = 0; this.mouth.position.z = .172; this.mouth.position.y = .012; }
    if (own.paint) for (const s of [-1, 1]) { const m = part(new THREE.BoxGeometry(.05, .012, .01), own.paint, s * .095, .05, .128, H); m.rotation.y = s * .55; }
    if (own.child) H.scale.setScalar(1.3);
    const w = this.whistle = new THREE.Group(); w.position.set(0, -.34, .03); this.arms ||= null; w.visible = false; this.makeWhistle = low => { const c = new THREE.Mesh(new THREE.CylinderGeometry(.018, .022, .15, 8).rotateX(Math.PI / 2), mat('#c08a4a')); w.add(c); low.add(w); };
    if (own.staff) this.staffOf = own.staff;
  }
  size3(k) { this.scale = k; this.mesh.scale.setScalar(k); this.height = 2 * k; this.radius = .55 * k; }
  setSize() {} dispose() {} roar() { this.call = .8; }
  animate(dt) {
    this.t += dt; this.call = Math.max(0, this.call - dt); this.aim = Math.max(0, this.aim - dt); this.reload = Math.max(0, this.reload - dt); this.flashT = Math.max(0, (this.flashT || 0) - dt); this.flash.visible = this.flashT > 0;
    const pace = this.speed / (this.scale || 1), run = clamp(pace / 11, 0, 1), m = clamp(pace / 1.5, 0, 1), swing = lerp(.45, .95, run) * m, crouch = this.bow; this.phase += pace * dt * lerp(2.1, 1.15, run);
    for (const l of this.legs) { const p = this.phase + (l.s > 0 ? Math.PI : 0); l.hip.rotation.x = (this.air ? -.6 + l.s * .3 : -Math.sin(p) * swing) - crouch * 1.35; l.knee.rotation.x = (this.air ? .9 : Math.max(0, Math.cos(p)) * lerp(.6, 1.5, run) * m) + crouch * 2.1; }
    const lift = Math.abs(Math.cos(this.phase)) * .05 * m; this.body.position.y = 1 + lift - crouch * .42; for (const l of this.legs) l.hip.position.y = .98 + lift - crouch * .42;
    this.body.rotation.x = run * .22 + crouch * .55; this.head.rotation.x = -run * .15 + crouch * .3 + Math.sin(this.t) * .03;
    const a = this.inside ? 1 : clamp(this.aim * 4, 0, 1), kick = this.flashT * 2.2; // rifle across the chest, or up at the shoulder
    this.gun.position.set(lerp(.05, .16, a), lerp(.3, .62, a), lerp(.32, .34, a) - kick); this.gun.rotation.set((this.gunPitch || 0) * a, lerp(-1.0, 0, a), lerp(.35, 0, a));
    for (const r of this.arms) { r.up.rotation.set(lerp(-.55, -1.35, a) + Math.sin(this.phase + (r.s > 0 ? 0 : Math.PI)) * .12 * m, 0, r.s < 0 ? lerp(.15, .5, a) : lerp(-.1, -.1, a)); r.low.rotation.set(lerp(-1.25, r.s < 0 ? -.25 : -.75, a), 0, r.s < 0 ? .3 : -.35); }
    if (this.own.shirt) this.act(dt, run, m);
    lean(this);
  }
}
const POSE = { // right arm [up x, up z, low x, low z], left arm, or both
  whistle: [[-1.0, -.42, -2.05, -.25]], show: [[-1.25, -.15, -.5, 0]], point: [[-1.5, 0, 0, 0]], wave: [[-2.8, .25, -.3, .3]], reach: [[-1.35, -.1, -.1, 0]],
  hug: [[-1.35, .35, -.75, -.75], [-1.35, -.35, -.75, .75]], push: [[-1.4, 0, -.2, 0], [-1.4, 0, -.2, 0]], cheer: [[-2.9, .3, -.2, 0], [-2.9, -.3, -.2, 0]], knees: [[-.75, -.3, -1.1, -.3], [-.75, .3, -1.1, .3]],
  hold: [[-.55, .35, -.9, -.2], [-.55, -.35, -.9, .2]], stop: [[-1.55, .5, 0, 0], [-1.55, -.5, 0, 0]], cry: [[-1.3, -.35, -2.1, -.3], [-1.3, .35, -2.1, .3]],
};
const lean = p => p.mesh.rotation.set(p.fallen ? -1.45 * p.fallen : 0, p.yaw, 0);

export class People {
  constructor(world) {
    Object.assign(this, { world, life: world.life, list: [], shots: [], next: 90 });
    this.camp = this.life.campAt || { x: 0, z: 0 };
    for (let i = 0; i < 5; i++) this.join(i);
    // camp fire
    const f = this.fire = new THREE.Group(), y = heightAt(this.camp.x - 4, this.camp.z - 1); f.position.set(this.camp.x - 4, y, this.camp.z - 1);
    for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.1, .12, 1.3, 6), mat('#4b3020')); l.rotation.set(1.3, i * .8, 0, 'YXZ'); l.position.y = .15; f.add(l); }
    this.flame = new THREE.Mesh(new THREE.ConeGeometry(.35, 1.1, 7), new THREE.MeshBasicMaterial({ color: '#ff9a2e' })); this.flame.position.y = .65; f.add(this.flame);
    this.glow = new THREE.PointLight('#ff9a4a', 40, 26, 1.8); this.glow.position.y = 1.6; f.add(this.glow); world.scene.add(f);
    this.tracer = new THREE.MeshBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: .85 });
    this.puffGeo = new THREE.SphereGeometry(.22, 7, 5); this.beam = new THREE.CylinderGeometry(.025, .025, 1, 5).rotateX(Math.PI / 2).translate(0, 0, .5);
  }
  join(i) {
    const p = new Person(i); p.look = i; p.heading = rand() * 6.28; p.timer = rand() * 5; p.trip = 60 + rand() * 120; p.want = 0;
    for (let k = 0; k < 60; k++) { const a = rand() * 6.28, r = 6 + rand() * 14; p.pos.set(this.camp.x + Math.cos(a) * r, 0, this.camp.z + Math.sin(a) * r); if (this.world.canStand(p, p.pos.x, p.pos.z)) break; }
    this.world.place(p, 1); this.world.scene.add(p.mesh); this.list.push(p);
  }

  // A shot from one person along a direction. `prey` is what it was aimed at.
  shoot(who, dir, prey, sure = 1) {
    const w = this.world, L = this.life; who.reload = who === w.me ? .55 : 1.9; who.aim = .9; who.flashT = .07; who.gunPitch = -Math.asin(clamp(dir.y, -1, 1));
    who.mesh.updateMatrixWorld(true); const from = who.muzzle.getWorldPosition(new THREE.Vector3()), end = from.clone(), reach = prey ? prey.dist : 130; let tree = false;
    for (let d = 0; d < reach && !prey?.show; d += 1.2) { // trunks and hills stop a bullet
      end.copy(from).addScaledVector(dir, d); if (end.y < heightAt(end.x, end.z)) { tree = true; break; }
      if (d > 2 && end.y < heightAt(end.x, end.z) + 9) w.plants.near(end.x, end.z, 3, s => { if (Math.hypot(s.x - end.x, s.z - end.z) < s.r * .8) tree = true; }); if (tree) break;
    }
    const near = clamp(1 - from.distanceTo(w.focus.pos) / 260, 0, 1); if (w.playing && w.pace <= 4) w.sound.bang(near);
    if (prey?.show) end.copy(from).addScaledVector(dir, prey.dist); else if (!tree && prey) {
      end.copy(from).addScaledVector(dir, prey.dist); const t = prey.d;
      if (rand() < sure) {
        if (t.person) t.hp -= .2; else t.hp -= (who === w.me ? .5 : .3) / ((t.need?.tough || 2) * Math.max(.35, t.size)); t.hurt = 6;
        if (t.hp <= 0) t === w.me ? w.knockedOut() : L.die(t, 'gun');
        else if (t !== w.me && !t.person) { t.foe = who; if (t.need.eats === 'meat' && t.hp > .35 && L.adult(t) && rand() < .7) { L.startHunt(t, who); t.alarm = 0; } else { t.alarm = 7; t.state = 'flee'; } }
      }
    }
    const len = from.distanceTo(end), line = new THREE.Mesh(this.beam, this.tracer), puff = new THREE.Mesh(this.puffGeo, mat(tree ? '#c9a878' : '#e9dfc6'));
    line.position.copy(from); line.lookAt(end); line.scale.z = len; puff.position.copy(end); w.scene.add(line, puff); this.shots.push({ line, puff, t: .35 });
    for (const d of L.animals) if (d.need.eats !== 'meat' && !d.spec.flies && !d.spec.swims && d.pos.distanceTo(who.pos) < 75) { d.alarm = Math.max(d.alarm, 4); d.foe = who; d.state = 'flee'; } // the bang scares the herd
  }

  down(p, why) {
    if (p.dead) return; p.dead = why; p.speed = 0; p.gone = 0; this.next = Math.min(this.next, 70);
    for (const d of this.life.animals) if (d.prey === p) { d.prey = null; d.state = 'roam'; d.cool = 45; d.food = Math.min(1, d.food + .25); }
    this.life.note('An explorer was killed near the camp.', p);
  }

  step(dt, day) {
    const w = this.world, L = this.life, me = w.playing ? w.me : null;
    if ((this.next -= dt) < 0) { this.next = 70; if (this.list.filter(p => !p.dead).length < 5) { this.join(Math.floor(rand() * 5)); L.note('A new explorer reached the camp.', this.camp); } }
    for (const p of [...this.list]) {
      if (p.dead) { p.fallen = Math.min(1, (p.fallen || 0) + dt * 2.5); if ((p.gone += dt) > 40) { w.scene.remove(p.mesh); this.list.splice(this.list.indexOf(p), 1); } continue; }
      p.timer -= dt; p.trip -= dt; p.hurt = Math.max(0, (p.hurt || 0) - dt); if (!p.hurt) p.hp = Math.min(1, p.hp + dt / 40);
      p.look2 = (p.look2 || 0) - dt;
      if (p.look2 < 0) { // look around for danger
        p.look2 = .5; let q0 = 36; p.foe2 = null;
        for (const d of me && !me.person && me.spec.hunter ? [...L.animals, me] : L.animals) if (d === me || d.need.eats === 'meat') { const q = d.pos.distanceTo(p.pos); if (q < (d.prey === p ? 70 : q0)) { q0 = q; p.foe2 = d; } }
        if (!p.foe2 && p.trip < 0 && day > .5) { // a hunting trip for food, only when the herd is large
          const t = L.animals.filter(d => (d.key === 'para' || d.key === 'trike') && L.adult(d) && L.count(d.key) > 6 && d.pos.distanceTo(p.pos) < 210).sort((a, b) => a.pos.distanceTo(p.pos) - b.pos.distanceTo(p.pos))[0];
          p.game = t; if (!t) p.trip = 40;
        }
      }
      if (p.game && (p.game.dead || p.trip < -45)) { p.game = null; p.trip = 150 + rand() * 150; }
      const t = p.foe2 && !p.foe2.dead ? p.foe2 : p.game; p.want = 0;
      if (t) {
        const dx = t.pos.x - p.pos.x, dz = t.pos.z - p.pos.z, q = Math.hypot(dx, dz), face = Math.atan2(dx, dz), chased = p.foe2 === t && q < 13 + t.radius;
        p.heading = chased ? face + Math.PI : face; p.want = chased ? MAN.run : q > 48 ? 6.5 : 0;
        if (!chased && q < 52) { p.aim = Math.max(p.aim, .5); if (p.reload <= 0 && Math.abs(angleTo(p.yaw, face)) < .25) { const dir = new THREE.Vector3(dx, t.pos.y + (t.height || 2) * .5 - p.pos.y - 1.5, dz), dist = dir.length(); this.shoot(p, dir.normalize(), { d: t, dist }, t === me ? .45 : .6); } }
      } else {
        const hx = this.camp.x - p.pos.x, hz = this.camp.z - p.pos.z, away = Math.hypot(hx, hz);
        if (day < .3) { p.heading = Math.atan2(hx - 4 + Math.cos(p.look * 1.25) * 3.4, hz - 1 + Math.sin(p.look * 1.25) * 3.4); const q = Math.hypot(hx - 4 + Math.cos(p.look * 1.25) * 3.4, hz - 1 + Math.sin(p.look * 1.25) * 3.4); if (q > 1) p.want = 3; else p.heading = Math.atan2(hx - 4, hz - 1); }
        else { if (p.timer < 0) { p.timer = 3 + rand() * 6; p.going = rand() < .6; p.heading += (rand() - .5) * 2.5; } if (away > 38) { p.heading = Math.atan2(hx, hz); p.want = 4; } else if (p.going) p.want = 2.6; }
      }
      const see = 3 + p.speed * .4, free = a => { const x = p.pos.x + Math.sin(a) * see, z = p.pos.z + Math.cos(a) * see; return w.canStand(p, x, z) && heightAt(x, z) > -.4 && Math.hypot(x, z) < HALF - 20; };
      if (p.want && !free(p.heading)) for (const a of [.6, -.6, 1.2, -1.2, 2, -2, 3.1]) if (free(p.heading + a)) { p.heading += a; break; }
      const turn = clamp(angleTo(p.yaw, p.heading), -4 * dt, 4 * dt); p.yaw += turn; p.speed = lerp(p.speed, p.want, Math.min(1, dt * 4)); if (p.speed < .05) p.speed = 0;
      w.walk(p, dt); w.place(p, 1);
    }
  }
  frame(dt, clock, day) {
    for (const p of this.list) { p.mesh.visible = p.pos.distanceTo(this.world.camera.position) < 300; if (!p.mesh.visible) { p.reload = Math.max(0, p.reload - dt); continue; } if (p.dead) { p.mesh.rotation.set(-1.45 * (p.fallen || 0), p.yaw, 0); p.mesh.position.y = heightAt(p.pos.x, p.pos.z) + .2; p.flash.visible = false; } else p.animate(dt); }
    for (const s of [...this.shots]) { s.t -= dt; s.line.visible = s.t > .27; s.puff.scale.setScalar(1 + (.35 - s.t) * 7); if (s.t < 0) { this.world.scene.remove(s.line, s.puff); this.shots.splice(this.shots.indexOf(s), 1); } }
    this.flame.scale.set(1 + Math.sin(clock * 9) * .12, 1 + Math.sin(clock * 13) * .22, 1); this.glow.intensity = (30 + Math.sin(clock * 11) * 6) * (1.3 - day);
  }
}
