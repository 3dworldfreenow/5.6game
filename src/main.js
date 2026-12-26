// Dino World: walk an island as one of eight animals. Controls, animals, eggs and screens live here.
import * as THREE from 'three';
import { HALF, clamp, drawMap, heightAt, lerp, makeGround, makeLava, makeWater, seeded, slopeAt, smooth } from './terrain.js';
import { makePlants } from './plants.js';
import { Dino, SPECIES } from './dinos.js';
import { Sky } from './sky.js';
import { Sound } from './sound.js';

const $ = id => document.getElementById(id);
const touch = matchMedia('(pointer: coarse)').matches;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const EGGS = 12;
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('dino-world-' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('dino-world-' + k, JSON.stringify(v)); } catch { /* storage is optional */ } },
};
const angleTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// Herds: species, how many, home position, how far they roam.
const HERDS = [
  ['brachio', 4, 60, -110, 70], ['trike', 5, -40, 90, 45], ['para', 6, 175, -40, 50], ['stego', 3, -120, 20, 45], ['anky', 2, 30, 175, 40],
  ['raptor', 5, -150, 130, 60], ['rex', 1, 190, -165, 80], ['rex', 1, -60, 225, 60], ['trike', 3, 235, 60, 35], ['para', 4, -215, 40, 45], ['brachio', 2, -20, 240, 50],
  ['ptera', 7, 40, 20, 190], ['elasmo', 2, 390, -60, 40], ['elasmo', 1, -330, 280, 40],
];

class World {
  constructor() {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: !touch, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, 1, .3, 5000);
    this.sky = new Sky(this.scene, touch);
    this.scene.add(makeGround(), makeLava(this.sky.shared), makeWater(this.sky.shared));
    this.plants = makePlants(this.scene, this.sky.shared, touch);
    this.mapPicture = drawMap(256);
    this.npcs = []; this.eggs = []; this.keys = new Set(); this.stick = { x: 0, y: 0 };
    this.seen = new Set(store.get('seen', [])); this.found = new Set(store.get('eggs', []));
    this.mode = 'menu'; this.camYaw = 2.4; this.camPitch = .16; this.zoom = 1; this.sinceLook = 9; this.clock = 0; this.mapWait = 0;
    this.sound = new Sound(store.get('muted', false));
    this.addAnimals(); this.addEggs();
    this.choose(store.get('pick', 'rex'));
    this.resize(); addEventListener('resize', () => this.resize());
    this.bind(); this.updateHud();
  }

  resize() {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, touch ? 1.4 : 1.75) * (this.lowRes || 1));
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix();
  }

  // ---------- Setting up ----------
  addAnimals() {
    const r = seeded(3);
    for (const [key, n, hx, hz, roam] of HERDS) for (let i = 0; i < n; i++) {
      const young = i > 2 && !SPECIES[key].flies, d = new Dino(key, (young ? .5 : .92) + r() * .16);
      d.home = { x: hx, z: hz, roam };
      for (let k = 0; k < 60; k++) {
        const a = r() * 6.28, q = Math.sqrt(r()) * roam * (.4 + k / 60);
        d.pos.set(hx + Math.cos(a) * q, 0, hz + Math.sin(a) * q);
        if (this.canStand(d, d.pos.x, d.pos.z)) break;
      }
      d.yaw = d.heading = r() * 6.28; d.timer = r() * 6; d.want = 0; d.alarm = 0;
      if (SPECIES[key].flies) { d.air = true; d.alt = 22 + r() * 30; d.speed = 12; d.pos.y = Math.max(heightAt(d.pos.x, d.pos.z), 0) + d.alt; }
      this.place(d, 1); this.scene.add(d.mesh); this.npcs.push(d);
    }
  }

  addEggs() {
    const r = seeded(21), list = [];
    while (list.length < EGGS) {
      const x = (r() * 2 - 1) * 330, z = (r() * 2 - 1) * 330, h = heightAt(x, z);
      if (h < 1.5 || h > 45 || slopeAt(x, z) > .35 || list.some(e => Math.hypot(e.x - x, e.z - z) < 95) || Math.hypot(x, z) < 45) continue;
      const p = new THREE.Vector3(x, h, z); this.plants.collide(p, 3); p.y = heightAt(p.x, p.z); list.push(p);
    }
    const shell = new THREE.SphereGeometry(.75, 24, 18), v = shell.attributes.position;
    for (let i = 0; i < v.count; i++) if (v.getY(i) > 0) v.setY(i, v.getY(i) * 1.45);
    shell.computeVertexNormals();
    const gold = new THREE.MeshStandardMaterial({ color: '#ffc531', roughness: .28, metalness: .35, emissive: '#c26a00', emissiveIntensity: .55 });
    const twig = new THREE.MeshStandardMaterial({ color: '#8a6238', roughness: 1 });
    const beam = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'varying float vY;void main(){vY=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying float vY;void main(){gl_FragColor=vec4(1.,.72,.2,.34*pow(1.-vY,1.6));}',
    });
    list.forEach((p, i) => {
      const g = new THREE.Group(), egg = new THREE.Mesh(shell, gold);
      egg.position.y = 1.15; egg.castShadow = true;
      for (let k = 0; k < 4; k++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15 + (k % 2) * .16, .17, 5, 14), twig);
        ring.position.y = .15 + k * .12; ring.rotation.set(-Math.PI / 2 + (k - 1.5) * .06, (k - 1.5) * .05, k); ring.receiveShadow = true; g.add(ring);
      }
      const ray = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, 46, 14, 1, true).translate(0, 23, 0), beam);
      g.add(egg, ray); g.position.copy(p); g.visible = !this.found.has(i);
      this.scene.add(g); this.eggs.push({ g, egg, i });
    });
  }

  choose(key) {
    if (!SPECIES[key] || key === 'elasmo') key = 'rex';
    const old = this.me; if (old) this.scene.remove(old.mesh);
    const me = this.me = new Dino(key);
    me.mesh.frustumCulled = false;
    if (old) { me.pos.copy(old.pos); me.yaw = old.yaw; } else { me.pos.set(-4, 0, 18); me.yaw = -2.43; /* facing the volcano */ }
    if (!this.canStand(me, me.pos.x, me.pos.z)) me.pos.set(-4, 0, 18);
    this.plants.collide(me.pos, me.radius);
    me.pos.y = Math.max(heightAt(me.pos.x, me.pos.z), me.spec.flies ? 0 : -99);
    this.scene.add(me.mesh); store.set('pick', key);
    this.sky.reach = key === 'brachio' ? 75 : 55;
    for (const b of document.querySelectorAll('#picker button')) b.setAttribute('aria-pressed', b.dataset.key === key);
    $('fact').textContent = SPECIES[key].fact;
    $('jump').textContent = me.spec.flies ? 'Fly up' : 'Jump';
    $('jumpKey').textContent = me.spec.flies ? 'Space: fly up (hold)' : 'Space: jump';
  }

  // ---------- Input ----------
  bind() {
    const gameKeys = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
    addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) this.mode === 'play' ? this.pause() : this.play(); return; }
      if (this.mode !== 'play') return;
      if (gameKeys.includes(e.code)) e.preventDefault();
      if (!e.repeat) { if (e.code === 'KeyR') this.roar(); if (e.code === 'KeyT') this.skipTime(); if (e.code === 'KeyM') $('mute').click(); }
      this.keys.add(e.code);
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    const stop = () => { this.keys.clear(); this.stick.x = this.stick.y = 0; };
    addEventListener('blur', stop);
    document.addEventListener('visibilitychange', () => document.hidden && stop());

    const view = $('view'), fingers = new Map(); let pinch = 0;
    view.addEventListener('pointerdown', e => { view.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; view.classList.add('drag'); });
    view.addEventListener('pointermove', e => {
      const p = fingers.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY;
      if (fingers.size === 2) {
        const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch) this.zoom = clamp(this.zoom * pinch / d, .5, 2.4); pinch = d; return;
      }
      this.camYaw -= dx * .0055; this.camPitch = clamp(this.camPitch + dy * .004, -.3, 1.25); this.sinceLook = 0;
    });
    for (const n of ['pointerup', 'pointercancel']) view.addEventListener(n, e => { fingers.delete(e.pointerId); pinch = 0; if (!fingers.size) view.classList.remove('drag'); });
    view.addEventListener('wheel', e => { e.preventDefault(); this.zoom = clamp(this.zoom * Math.exp(e.deltaY * .001), .5, 2.4); }, { passive: false });

    const pad = $('stick'), knob = pad.firstElementChild;
    const move = e => {
      const b = pad.getBoundingClientRect(), R = b.width / 2; let x = (e.clientX - b.left - R) / R, y = (e.clientY - b.top - R) / R;
      const l = Math.max(1, Math.hypot(x, y)); x /= l; y /= l;
      this.stick.x = x; this.stick.y = -y; knob.style.transform = `translate(${x * R * .55}px,${y * R * .55}px)`;
    };
    const rest = () => { this.stick.x = this.stick.y = 0; knob.style.transform = ''; };
    pad.addEventListener('pointerdown', e => { pad.setPointerCapture(e.pointerId); move(e); });
    pad.addEventListener('pointermove', e => pad.hasPointerCapture(e.pointerId) && move(e));
    for (const n of ['pointerup', 'pointercancel']) pad.addEventListener(n, rest);
    $('jump').addEventListener('pointerdown', e => { e.preventDefault(); this.keys.add('Space'); });
    for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('jump').addEventListener(n, () => this.keys.delete('Space'));
    $('roar').addEventListener('click', () => this.roar());
    $('time').onclick = () => { this.skipTime(); $('time').blur(); };
    $('menu').onclick = () => this.pause();
    $('go').onclick = () => this.play();
    $('mute').onclick = () => { this.sound.mute(!this.sound.muted); store.set('muted', this.sound.muted); this.updateHud(); $('mute').blur(); };
    $('reset').onclick = () => {
      this.seen.clear(); this.found.clear(); store.set('seen', []); store.set('eggs', []);
      this.eggs.forEach(e => { e.g.visible = true; }); this.updateHud();
    };
    for (const b of document.querySelectorAll('#picker button')) b.onclick = () => { this.choose(b.dataset.key); this.sound.wake(); this.me.roar(); this.sound.roar(this.me.spec.voice, .6); };
  }

  play() {
    this.sound.wake(); this.mode = 'play'; document.body.classList.add('playing');
    document.activeElement?.blur(); this.camYaw = this.me.yaw + Math.PI; this.camPitch = .22; this.sinceLook = 9;
    $('go').textContent = 'Keep exploring';
  }
  pause() { this.mode = 'menu'; this.keys.clear(); document.body.classList.remove('playing'); this.me.speed = 0; this.updateHud(); $('go').focus({ preventScroll: true }); }
  skipTime() { const next = [.3, .5, .735, .98].find(t => t > this.sky.time + .02) ?? .3; this.sky.time = next; }

  roar() {
    const me = this.me; if (this.mode !== 'play' || me.call > .5) return;
    me.roar(); this.sound.roar(me.spec.voice);
    for (const d of this.npcs) {
      const q = d.pos.distanceTo(me.pos); if (q > 90) continue;
      if (d.key === me.key) setTimeout(() => { d.roar(); this.sound.roar(d.spec.voice, .5 * (1 - q / 90)); }, 900 + q * 12); // its own kind answers
      else if (me.spec.hunter && !(d.key === 'rex')) d.alarm = 5;
    }
  }

  // ---------- Movement ----------
  canStand(d, x, z) {
    if (Math.hypot(x, z) > HALF - 12) return false;
    const h = heightAt(x, z);
    if (d.spec.swims) return h < -4;
    return h > -d.spec.wade * d.size && (d.spec.flies || slopeAt(x, z) < 1.25);
  }

  walk(d, dt) {
    const dx = Math.sin(d.yaw) * d.speed * dt, dz = Math.cos(d.yaw) * d.speed * dt, { x, z } = d.pos;
    let ok = true;
    if (d.air && d.spec.flies) { d.pos.x += dx; d.pos.z += dz; const q = Math.hypot(d.pos.x, d.pos.z), m = HALF + 40; if (q > m) { d.pos.x *= m / q; d.pos.z *= m / q; ok = false; } }
    else if (this.canStand(d, x + dx, z + dz)) { d.pos.x += dx; d.pos.z += dz; }
    else if (this.canStand(d, x + dx, z)) { d.pos.x += dx; ok = false; }
    else if (this.canStand(d, x, z + dz)) { d.pos.z += dz; ok = false; }
    else { d.speed = 0; ok = false; }
    if (!d.spec.swims && !(d.air && d.pos.y > heightAt(d.pos.x, d.pos.z) + 9)) {
      const bx = d.pos.x, bz = d.pos.z;
      this.plants.collide(d.pos, d.radius * .7);
      if (!this.canStand(d, d.pos.x, d.pos.z)) { d.pos.x = bx; d.pos.z = bz; }
    }
    return ok;
  }

  // Puts a dino on the ground and leans it with the slope.
  place(d, k) {
    if (d.spec.swims) { d.pos.y = -.25 + Math.sin(d.t * .8) * .18; return; }
    if (d.air) { d.pitch = lerp(d.pitch, clamp(-d.vy * .025, -.5, .45), k); return; }
    const L = d.model.length * .22 * d.size, s = Math.sin(d.yaw) * L, c = Math.cos(d.yaw) * L;
    const front = heightAt(d.pos.x + s, d.pos.z + c), back = heightAt(d.pos.x - s, d.pos.z - c), h = heightAt(d.pos.x, d.pos.z);
    const biped = d.spec.legs[1]?.arm;
    d.pos.y = lerp(d.pos.y, biped ? h : (front + back) / 2 * .6 + h * .4, k);
    d.pitch = lerp(d.pitch, clamp(-Math.atan2(front - back, L * 2), -.5, .5) * (biped ? .45 : 1), Math.min(1, k * .5));
  }

  movePlayer(dt) {
    const me = this.me, K = this.keys, s = me.spec, has = (...c) => c.some(k => K.has(k));
    let x = this.stick.x + (has('KeyD', 'ArrowRight') ? 1 : 0) - (has('KeyA', 'ArrowLeft') ? 1 : 0);
    let y = this.stick.y + (has('KeyW', 'ArrowUp') ? 1 : 0) - (has('KeyS', 'ArrowDown') ? 1 : 0);
    const push = Math.min(1, Math.hypot(x, y)), fast = has('ShiftLeft', 'ShiftRight') || Math.hypot(this.stick.x, this.stick.y) > .85;
    let want = push > .12 ? (fast ? s.run : s.walk) * (me.air && s.flies ? 1 : Math.max(.5, push)) : 0;
    if (me.air && s.flies && !fast && want) want = 16;
    const floor = Math.max(heightAt(me.pos.x, me.pos.z), s.flies ? 0 : -99);
    if (!me.air && floor < -.4) want *= .65; // wading is slow
    let turn = 0;
    if (want) {
      const to = this.camYaw + Math.PI + Math.atan2(-x, y);
      const off = angleTo(me.yaw, to), rate = (me.key === 'brachio' ? 1.5 : me.key === 'raptor' ? 4.6 : 2.9) * dt;
      turn = clamp(off, -rate, rate); me.yaw += turn;
      want *= lerp(1, .45, smooth(.6, 2.2, Math.abs(off)));
    }
    me.turn = lerp(me.turn, clamp(turn / dt / 2.2, -1, 1), Math.min(1, dt * 6));
    me.speed = lerp(me.speed, want, 1 - Math.exp(-dt * (want > me.speed ? 2.6 : 4.5)));
    if (me.speed < .05) me.speed = 0;

    const up = has('Space');
    if (s.flies) {
      if (up && !me.air) { me.air = true; me.vy = 7; }
      if (me.air) {
        const down = has('KeyC', 'ControlLeft');
        me.vy = lerp(me.vy, up ? 11 : down ? -16 : me.speed > 10 ? -1.6 : -5.5, Math.min(1, dt * 2.2));
        me.flap = lerp(me.flap, up ? 1 : .12, Math.min(1, dt * 4));
      }
    } else if (up && !me.air && this.mode === 'play' && !this.jumped) { me.air = true; me.vy = { raptor: 11.5, rex: 8, brachio: 4.5 }[me.key] || 7.5; }
    this.jumped = up;
    this.walk(me, dt);
    if (me.air) {
      if (!s.flies) me.vy -= 20 * dt;
      me.pos.y = Math.min(me.pos.y + me.vy * dt, 190);
      const g = Math.max(heightAt(me.pos.x, me.pos.z), s.flies ? .1 : -99);
      if (me.pos.y <= g && me.vy <= (s.flies ? 2 : 0)) {
        me.pos.y = g;
        if (heightAt(me.pos.x, me.pos.z) < -.1 && s.flies) me.vy = Math.max(me.vy, 0); // skim the sea, never sink
        else { me.air = false; this.thump(me, .35); me.vy = 0; }
      }
    }
    this.place(me, Math.min(1, dt * 14));
    const beat = Math.floor(me.phase / Math.PI);
    if (beat !== this.beat && me.speed > 1 && !me.air) this.thump(me, .1);
    this.beat = beat;
  }

  thump(d, vol) { this.sound.step(clamp(d.radius / 2, .1, 1) * vol * 1.6); if (d.radius > 1.7) this.shake = Math.max(this.shake || 0, vol * .35); }

  moveAnimal(d, dt) {
    const s = d.spec, me = this.me, dx = d.pos.x - me.pos.x, dz = d.pos.z - me.pos.z, near = Math.hypot(dx, dz), playing = this.mode === 'play';
    d.timer -= dt; d.alarm = Math.max(0, d.alarm - dt);
    const hx = d.home.x - d.pos.x, hz = d.home.z - d.pos.z, away = Math.hypot(hx, hz);
    if (s.flies) {
      if (d.timer < 0) { d.timer = 3 + Math.random() * 6; d.heading += (Math.random() - .5) * 1.6; d.climb = Math.random() < .45; }
      if (away > d.home.roam) d.heading = Math.atan2(hx, hz) + .4;
      const alt = Math.max(heightAt(d.pos.x + Math.sin(d.yaw) * 20, d.pos.z + Math.cos(d.yaw) * 20), heightAt(d.pos.x, d.pos.z), 0) + d.alt - d.pos.y;
      d.vy = lerp(d.vy, clamp(alt * .3, -4, 7) + (d.climb ? 1 : -1), dt); d.pos.y += d.vy * dt;
      d.flap = lerp(d.flap, d.climb || alt > 6 ? .85 : .06, dt * 2); d.want = 13;
    } else {
      if (playing && me.spec.hunter && !s.hunter && !s.swims && near < 13 + me.radius * 3 && me.speed > 9 && !me.air) d.alarm = Math.max(d.alarm, 2.5);
      if (d.timer < 0) {
        const go = Math.random() < (s.swims ? .9 : .55);
        d.timer = go ? 5 + Math.random() * 8 : 4 + Math.random() * 9; d.want = go ? s.walk * (.55 + Math.random() * .4) * d.size : 0;
        if (go) d.heading += (Math.random() - .5) * 2.4;
        d.eating = !go && !s.hunter && Math.random() < .75;
        if (!go && Math.random() < .16 && near < 160) { d.roar(); if (playing) this.sound.roar(s.voice, .3 * (1 - near / 160)); }
      }
      if (d.alarm > 0) { d.heading = Math.atan2(dx, dz) + Math.sin(d.home.x + d.t * .5) * .3; d.want = s.run * .85 * d.size; d.timer = 1; d.eating = false; }
      else if (d.want > s.walk * d.size) d.want = s.walk * d.size * .7;
      else if (away > d.home.roam && d.want) d.heading = Math.atan2(hx, hz);
      if (d.want) { // look ahead for water and cliffs
        const see = 7 + d.speed * .7, free = a => this.canStand(d, d.pos.x + Math.sin(a) * see, d.pos.z + Math.cos(a) * see) && (s.swims || heightAt(d.pos.x + Math.sin(a) * see, d.pos.z + Math.cos(a) * see) > -.6);
        if (!free(d.heading)) for (const a of [.6, -.6, 1.2, -1.2, 1.9, -1.9, 3.1]) if (free(d.heading + a)) { d.heading += a; break; }
      }
    }
    const off = d.want ? angleTo(d.yaw, d.heading) : 0, rate = (s.flies ? .7 : d.alarm ? 2.6 : 1) * dt, turn = clamp(off, -rate, rate);
    d.yaw += turn; d.turn = lerp(d.turn, clamp(turn / dt * .7, -1, 1), Math.min(1, dt * 3));
    d.speed = lerp(d.speed, d.want, Math.min(1, dt * 1.6)); if (d.speed < .04) d.speed = 0;
    d.graze = lerp(d.graze, d.eating && d.speed < .5 ? (d.key === 'brachio' ? .25 : 1) : 0, Math.min(1, dt * 1.2));
    this.walk(d, dt);
    const min = (d.radius + me.radius) * .85;
    if (near < min && Math.abs(d.pos.y - me.pos.y) < 5) { // bodies push apart, the lighter one gives way more
      const share = me.radius / (me.radius + d.radius), k = (min - near) / (near || 1), a = { x: d.pos.x + dx * k * share, z: d.pos.z + dz * k * share };
      if (this.canStand(d, a.x, a.z)) { d.pos.x = a.x; d.pos.z = a.z; }
      const b = { x: me.pos.x - dx * k * (1 - share), z: me.pos.z - dz * k * (1 - share) };
      if (this.canStand(me, b.x, b.z)) { me.pos.x = b.x; me.pos.z = b.z; }
    }
    this.place(d, Math.min(1, dt * 8));
  }

  // ---------- Frame ----------
  step(dt) {
    this.clock += dt;
    const me = this.me, playing = this.mode === 'play';
    if (playing) this.movePlayer(dt); else { me.speed = 0; me.turn = 0; if (me.air && !me.spec.flies) me.air = false; me.flap = .3; this.place(me, 1); }
    me.animate(dt);
    this.npcs.forEach((d, i) => {
      const far = Math.hypot(d.pos.x - this.camera.position.x, d.pos.z - this.camera.position.z);
      d.mesh.visible = far < 620;
      if (far < 260 || (i + this.frame) % 4 === 0) { const q = far < 260 ? dt : Math.min(dt * 4, .15); this.moveAnimal(d, q); if (d.mesh.visible) d.animate(q); }
      if (playing && !this.seen.has(d.key) && far < 48) this.meet(d.key);
    });
    this.frame = (this.frame || 0) + 1;
    for (const e of this.eggs) if (e.g.visible) {
      e.egg.rotation.y += dt; e.egg.position.y = 1.2 + Math.sin(this.clock * 2 + e.i) * .15;
      const p = e.g.position;
      if (playing && Math.hypot(p.x - me.pos.x, p.z - me.pos.z) < me.radius + 2.4 && Math.abs(p.y - me.pos.y) < 6) this.takeEgg(e);
    }
    this.moveCamera(dt);
    this.sky.update(dt, this.camera, me.pos);
    this.plants.update(this.camera.position.x, this.camera.position.z);
    this.sound.ambience(dt, this.sky.day);
    if ((this.mapWait -= dt) < 0) { this.mapWait = .1; if (playing) this.drawMinimap(); }
    if (this.toastTime > 0 && (this.toastTime -= dt) <= 0) $('toast').classList.remove('on');
  }

  moveCamera(dt) {
    const me = this.me, c = this.camera, menu = this.mode !== 'play', tall = me.height, wideMenu = innerWidth > 900;
    this.sinceLook += dt;
    if (menu) this.camYaw += dt * .1;
    else if (me.speed > 1 && this.sinceLook > 1.2) { // drift behind while walking, but not when walking at the camera
      const off = angleTo(this.camYaw, me.yaw + Math.PI);
      if (Math.abs(off) < 2.4) this.camYaw += off * Math.min(1, dt * .95);
    }
    const size = Math.max(tall, me.model.length * .42), dist = (menu ? size * (wideMenu ? 1.9 : 2.7) + 2 : size * 1.75 + 3) * (menu ? 1 : this.zoom), pitch = menu ? .1 : this.camPitch;
    const goal = this.look ||= me.pos.clone();
    const target = new THREE.Vector3(me.pos.x, me.pos.y + tall * (menu ? .5 : .78), me.pos.z);
    if (goal.distanceTo(target) > 60) goal.copy(target); else goal.lerp(target, 1 - Math.exp(-dt * 11));
    c.position.set(goal.x + Math.sin(this.camYaw) * Math.cos(pitch) * dist, goal.y + Math.sin(pitch) * dist, goal.z + Math.cos(this.camYaw) * Math.cos(pitch) * dist);
    if (c.position.y < heightAt(c.position.x, c.position.z) + 14) this.plants.collide(c.position, .8);
    c.position.y = Math.max(c.position.y, Math.max(heightAt(c.position.x, c.position.z), 0) + 1.1);
    c.lookAt(goal);
    if (menu) c.setViewOffset(innerWidth, innerHeight, wideMenu ? -innerWidth * .2 : 0, wideMenu ? 0 : innerHeight * .24, innerWidth, innerHeight); else if (c.view) c.clearViewOffset();
    if (this.shake > .002) { c.position.y += Math.sin(this.clock * 60) * this.shake * (calm ? 0 : .35); this.shake *= Math.exp(-dt * 9); }
    const fov = 58 + (menu ? 0 : clamp(me.speed / 30, 0, 1) * 9); if (Math.abs(c.fov - fov) > .05) { c.fov = lerp(c.fov, fov, Math.min(1, dt * 3)); c.updateProjectionMatrix(); }
  }

  // ---------- Progress ----------
  toast(title, text) { $('toastTitle').textContent = title; $('toastText').textContent = text; $('toast').classList.add('on'); this.toastTime = 6; }
  meet(key) {
    if (this.toastTime > 3) return; // one discovery at a time
    this.seen.add(key); store.set('seen', [...this.seen]);
    this.sound.found(); this.toast(SPECIES[key].name, SPECIES[key].fact); this.updateHud();
  }
  takeEgg(e) {
    e.g.visible = false; this.found.add(e.i); store.set('eggs', [...this.found]); this.sound.egg(); this.updateHud();
    const left = EGGS - this.found.size;
    this.toast(left ? 'Golden egg!' : 'All 12 eggs found!', left ? `${left} still hidden. Look for the beams of light.` : 'The whole island knows your name. Keep exploring as long as you like.');
  }
  updateHud() {
    const all = Object.keys(SPECIES);
    $('eggs').textContent = `${this.found.size} of ${EGGS} eggs`; $('species').textContent = `${this.seen.size} of ${all.length} animals met`;
    $('mute').textContent = this.sound.muted ? 'Sound off' : 'Sound on';
    $('progress').textContent = `So far: ${this.found.size} of ${EGGS} golden eggs, ${this.seen.size} of ${all.length} animals met.`;
    $('reset').hidden = !(this.found.size || this.seen.size);
  }

  drawMinimap() {
    const cv = $('map'), x = cv.getContext('2d'), S = cv.width, me = this.me, span = 330, k = S / span, u = 256 / (HALF * 2);
    x.save(); x.fillStyle = '#1c5f7c'; x.fillRect(0, 0, S, S);
    x.drawImage(this.mapPicture, S / 2 - (me.pos.x + HALF) * k, S / 2 - (me.pos.z + HALF) * k, 256 / u * k, 256 / u * k);
    const dot = (p, r, color, clip) => {
      let a = (p.x - me.pos.x) * k, b = (p.z - me.pos.z) * k; const d = Math.hypot(a, b), m = S / 2 - 12;
      if (d > m) { if (!clip) return; a *= m / d; b *= m / d; r *= .8; }
      x.beginPath(); x.arc(S / 2 + a, S / 2 + b, r, 0, 7); x.fillStyle = color; x.fill(); x.lineWidth = 2; x.strokeStyle = '#13261c'; x.stroke();
    };
    for (const d of this.npcs) dot(d.pos, 4, d.spec.hunter ? '#ff5a3c' : '#fff3d1');
    for (const e of this.eggs) if (e.g.visible) dot(e.g.position, 6.5, '#ffc531', true);
    x.translate(S / 2, S / 2); x.rotate(Math.PI - me.yaw);
    x.beginPath(); x.moveTo(0, -14); x.lineTo(10, 11); x.lineTo(0, 5); x.lineTo(-10, 11); x.closePath();
    x.fillStyle = '#fff'; x.fill(); x.lineWidth = 3; x.strokeStyle = '#13261c'; x.stroke(); x.restore();
  }

  run() {
    let last = performance.now(), slow = 0, frames = 0;
    this.renderer.setAnimationLoop(now => {
      const real = (now - last) / 1000; last = now;
      this.step(clamp(real, .001, .05));
      this.renderer.render(this.scene, this.camera);
      // Draw fewer pixels on slow machines.
      if (real < .5 && ++frames > 40) { slow = lerp(slow || real, real, .04); if (slow > .03 && (this.lowRes || 1) > .55) { this.lowRes = (this.lowRes || 1) * .85; slow = 0; frames = 0; this.resize(); } }
    });
  }
}

$('picker').innerHTML = Object.entries(SPECIES).filter(([k]) => k !== 'elasmo').map(([k, s]) => `<button data-key="${k}" aria-pressed="false">${s.short}</button>`).join('');
try {
  await new Promise(r => setTimeout(r, 30)); // let the loading text appear first
  window.world = new World();
  window.world.run();
  $('go').disabled = false; $('go').textContent = 'Enter the world'; $('go').focus({ preventScroll: true });
} catch (err) {
  console.error(err);
  $('go').hidden = true; $('lead').textContent = 'The 3D world could not start. Your browser needs WebGL 2: try an up-to-date Chrome, Edge, Firefox or Safari with hardware acceleration on.';
}
