// Dino World: walk an island as one of eight animals. Controls, the player, camera and screens live here.
import * as THREE from 'three';
import { HALF, clamp, drawMap, heightAt, lerp, makeGround, makeLava, makeWater, slopeAt, smooth } from './terrain.js';
import { makePlants } from './plants.js';
import { Dino, SPECIES } from './dinos.js';
import { Sky } from './sky.js';
import { Sound } from './sound.js';
import { Life, WORDS, cellOf } from './life.js';
import { MAN, MAN_NEED, People, Person } from './people.js';
import { NEEDS } from './life.js';
import { Story } from './story.js';
import { Abc } from './abc.js';
import { Look, EFFECTS } from './look.js';
import { readNames } from './names.js';
import { Journal } from './journal.js';

const $ = id => document.getElementById(id);
const touch = matchMedia('(pointer: coarse)').matches;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('dino-world-' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('dino-world-' + k, JSON.stringify(v)); } catch { /* storage is optional */ } },
};
const angleTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// Camera angles. far: distance factor. turn: angle away from straight behind. still: the camera does not swing round by itself.
const PARK = { x: 255, z: -75 }; // see park.js
const VIEWS = {
  behind: { name: 'Behind', far: 1, pitch: .22, low: -.3, high: 1.25 },
  close: { name: 'Close', far: .55, pitch: .14, low: -.3, high: 1.25 },
  distant: { name: 'Far', far: 2.3, pitch: .36, low: -.3, high: 1.25 },
  eyes: { name: 'Eyes', eyes: true, pitch: .04, low: -1, high: 1 },
  side: { name: 'Side', far: 1.35, pitch: .1, side: true, still: true, low: -.3, high: 1.25 },
  front: { name: 'Front', far: 1, pitch: .1, turn: Math.PI, low: -.3, high: 1.25 },
  top: { name: 'Top', far: 4, pitch: 1.4, still: true, low: .9, high: 1.5 },
};

class World {
  constructor() {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: !touch, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, 1, .3, 5000);
    this.sky = new Sky(this.scene, touch);
    this.scene.add(makeGround(this.sky.shared), makeLava(this.sky.shared), this.water = makeWater(this.sky.shared));
    this.plants = makePlants(this.scene, this.sky.shared, touch);
    this.mapPicture = drawMap(256);
    this.keys = new Set(); this.stick = { x: 0, y: 0 };
    this.pace = 1; this.watch = null; this.quiet = 0;
    this.mode = 'menu'; this.camYaw = 2.4; this.camPitch = .16; this.zoom = 1; this.view = VIEWS.behind; this.sinceLook = 9; this.clock = 0; this.mapWait = 0;
    this.sound = new Sound(store.get('muted', false));
    this.life = new Life(this, touch); this.people = this.life.people = new People(this); this.journal = new Journal(this);
    this.movie = new Look(this, touch, store);
    this.choose(store.get('pick', 'rex'));
    this.resize(); addEventListener('resize', () => this.resize());
    this.bind(); this.setView(store.get('view', 'behind'), true); this.updateHud();
  }

  resize() {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, touch ? 1.4 : 1.75) * (this.lowRes || 1));
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix();
  }

  // ---------- What the island tells us ----------
  get playing() { return this.mode === 'play'; }
  get focus() { return this.watch || this.me; }
  hear(d, reach = 90) { return this.playing ? clamp(1 - d.pos.distanceTo(this.focus.pos) / reach, 0, 1) : 0; }
  near(d, kind) { if (this.pace > 4) return; const v = this.hear(d, 40); if (kind === 'gulp') this.sound.gulp(v); else if (kind === 'munch') this.sound.munch(v * .7); else { this.sound.munch(v); this.sound.step(v * .4); } }
  call(d) { d.roar(); if (this.pace <= 4) this.sound.roar(d.spec.voice * (d.size < .6 ? 1.8 : 1), .45 * this.hear(d, 160)); }
  onNote(text, at) {
    const close = !at || (at.pos || at) && Math.hypot((at.pos || at).x - this.focus.pos.x, (at.pos || at).z - this.focus.pos.z) < 130;
    if (this.playing && (close || /arrived/.test(text)) && !(this.toastTime > 2.5)) this.toast(text);
  }

  choose(key) {
    if (key !== 'man' && (!SPECIES[key] || key === 'elasmo')) key = 'rex';
    const old = this.me; if (old) { this.scene.remove(old.mesh); old.dispose(); old.dead = true; }
    const me = this.me = key === 'man' ? new Person(0) : new Dino(key); me.hp = 1; me.need = key === 'man' ? { ...MAN_NEED, tough: 2 } : NEEDS[key];
    me.mesh.frustumCulled = false; this.watch = null;
    me.food = old ? old.food : .7; me.water = old ? old.water : .6; me.laid = 0;
    me.diet = me.person ? 'any' : me.spec.flies ? 'fish' : me.spec.hunter ? 'meat' : key === 'brachio' ? 'trees' : 'plants';
    if (old) { me.pos.copy(old.pos); me.yaw = old.yaw; } else if (key === 'man') this.toCamp(); else { me.pos.set(-4, 0, 18); me.yaw = -2.43; /* facing the volcano */ }
    if (!this.canStand(me, me.pos.x, me.pos.z)) me.pos.set(-4, 0, 18);
    if (key === 'man' && old && !old.person) this.toCamp();
    this.plants.collide(me.pos, me.radius);
    me.pos.y = Math.max(heightAt(me.pos.x, me.pos.z), me.spec.flies ? 0 : -99);
    this.scene.add(me.mesh); store.set('pick', key);
    this.sky.reach = key === 'brachio' ? 75 : 55;
    for (const b of document.querySelectorAll('#picker button')) b.setAttribute('aria-pressed', b.dataset.key === key);
    $('fact').textContent = me.spec.fact;
    document.body.classList.toggle('armed', !!me.person);
    $('jump').textContent = me.spec.flies ? 'Fly up' : 'Jump';
    $('jumpKey').textContent = me.spec.flies ? 'Space: fly up (hold)' : 'Space: jump';
    $('hitKey').textContent = me.person ? 'Double click or G: shoot' : 'Double click or G: attack';
    $('touchKeys').textContent = `Wheel: move. Drag: look. Tap: ${me.spec.flies ? 'fly up' : 'jump'}. Double tap: ${me.person ? 'shoot' : 'attack or roar'}. Stand still by food or water to eat and drink.`;
  }

  // ---------- Input ----------
  bind() {
    const gameKeys = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
    addEventListener('keydown', e => {
      if (this.mode === 'story') return this.story.key(e); if (this.mode === 'abc') return this.abc.key(e); if (this.mode === 'lab') return this.lab.key(e);
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (this.mode === 'play' && !this.journal.open && this.powers?.key(e)) return; if (this.mode === 'play' && !this.journal.open && !this.powers && e.code === 'KeyQ') return void this.openPowers();
      if (e.code === 'Escape' && !$('looks').hidden) return this.openLook(false); if (this.tour?.shot) { if (e.code === 'Escape') this.tour.stop(); else if (e.code === 'Space' || e.code === 'ArrowRight') { e.preventDefault(); this.tour.next(); } return; }
      if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) this.journal.open ? this.journal.close() : this.mode === 'play' ? this.pause() : this.play(); return; }
      if (this.mode !== 'play' || this.journal.open) return;
      if (gameKeys.includes(e.code)) e.preventDefault();
      if (!e.repeat) { if (e.code === 'KeyR') this.roar(); if (e.code === 'KeyG') this.attack(innerWidth / 2, innerHeight * (this.view.eyes ? .5 : .33)); if (e.code === 'KeyE') this.startAct(); if (e.code === 'KeyN') this.layEggs(); if (e.code === 'KeyF') this.watchNext(); if (e.code === 'KeyV') this.nextView(); if (e.code === 'KeyJ') this.journal.show(); if (e.code === 'KeyT') this.skipTime(); if (e.code === 'KeyM') $('mute').click(); }
      this.keys.add(e.code);
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    const stop = () => { this.keys.clear(); this.stick.x = this.stick.y = 0; };
    addEventListener('blur', stop);
    document.addEventListener('visibilitychange', () => document.hidden && stop());

    const view = $('view'), fingers = new Map(); let pinch = 0, down = null;
    view.addEventListener('pointerdown', e => { view.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; down = fingers.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; view.classList.add('drag'); });
    view.addEventListener('pointermove', e => {
      const p = fingers.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY;
      if (fingers.size === 2) {
        const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch) this.zoom = clamp(this.zoom * pinch / d, .5, 2.4); pinch = d; return;
      }
      this.camYaw -= dx * .0055; this.camPitch = clamp(this.camPitch + dy * .004, this.view.low, this.view.high); this.sinceLook = 0;
    });
    view.addEventListener('pointerup', e => { if (down && performance.now() - down.t < 280 && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 14) this.tap(e.clientX, e.clientY, e.pointerType !== 'mouse'); down = null; });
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
    $('mWatch').onclick = () => { this.play(); this.watchNext(); }; $('mNest').onclick = () => { this.play(); this.layEggs(); };
    $('mPace').onclick = () => $('pace').click(); $('mTime').onclick = () => { this.skipTime(); };
    for (const id of ['full', 'mFull']) { $(id).hidden = !document.documentElement.requestFullscreen; $(id).onclick = () => { this.fullscreen(!document.fullscreenElement); $(id).blur(); }; }
    document.addEventListener('fullscreenchange', () => { $('mFull').textContent = document.fullscreenElement ? 'Leave full screen' : 'Full screen'; $('full').setAttribute('aria-label', document.fullscreenElement ? 'Leave full screen' : 'Full screen'); });
    // Browsers send no click for a second finger, so buttons did nothing while a thumb was on the wheel.
    let made = 0;
    $('hud').addEventListener('pointerup', e => { const b = e.target.closest('button'); if (e.pointerType === 'touch' && !e.isPrimary && b) { b.click(); made = performance.now(); } });
    $('hud').addEventListener('click', e => { if (e.isTrusted && performance.now() - made < 500) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
    addEventListener('hashchange', () => location.hash.includes('kid=') && location.reload());
    const kid = readNames(store).kid; if (kid) $('abc').textContent = kid.show + '’s ABC';
    $('abc').onclick = () => { if (touch) this.fullscreen(true); this.playAbc(); };
    $('powerOpen').onclick = () => this.openPowers();
    $('lookOpen').onclick = () => this.openLook(); $('lookShut').onclick = () => this.openLook(false); $('lookTour').onclick = () => { if (touch) this.fullscreen(true); this.startTour(); };
    $('lookMovie').onclick = () => { this.movie.choose(true); for (const k in this.movie.on) this.movie.on[k] = true; this.movie.apply(); this.showLook(); }; $('lookFast').onclick = () => { this.movie.choose(false); this.showLook(); };
    $('lookRain').onclick = () => { const L = this.life; L.raining = !L.raining; L.nextRain = L.raining ? 90 : 200; this.showLook(); };
    $('lookList').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.see) return void this.startTour(b.dataset.see); const k = b.dataset.fx; this.movie.on[k] = !this.movie.on[k]; this.movie.apply(); b.setAttribute('aria-checked', this.movie.on[k]); };
    $('atoms').onclick = () => { if (touch) this.fullscreen(true); this.openPark(); };
    $('labOpen').onclick = () => { if (touch) this.fullscreen(true); this.openLab(); };
    $('film').onclick = () => { if (touch) this.fullscreen(true); this.tellStory(); };
    $('camera').onclick = () => { this.showViews($('views').hidden); $('camera').blur(); };
    for (const b of document.querySelectorAll('#views button')) b.onclick = () => { this.setView(b.dataset.view, true); this.showViews(false); b.blur(); };
    view.addEventListener('pointerdown', () => this.showViews(false));
    $('menu').onclick = () => this.pause();
    $('go').onclick = () => { if (touch) this.fullscreen(true); this.play(); };
    $('mute').onclick = () => { this.sound.mute(!this.sound.muted); store.set('muted', this.sound.muted); this.updateHud(); $('mute').blur(); };
    $('act').addEventListener('pointerdown', e => { e.preventDefault(); this.keys.add('KeyE'); this.startAct(); });
    for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('act').addEventListener(n, () => this.keys.delete('KeyE'));
    $('nest').onclick = () => { this.layEggs(); $('nest').blur(); };
    $('watch').onclick = () => { this.watchNext(); $('watch').blur(); };
    $('back').onclick = () => { this.stopWatching(); $('back').blur(); };
    $('pace').onclick = () => { this.pace = { 1: 4, 4: 12, 12: 1 }[this.pace]; $('pace').textContent = $('mPace').textContent = `Speed ${this.pace}×`; $('pace').blur(); };
    for (const id of ['book', 'book2']) $(id).onclick = () => this.journal.show();
    for (const b of document.querySelectorAll('#picker button')) b.onclick = () => { this.choose(b.dataset.key); this.sound.wake(); this.me.roar(); this.sound.roar(this.me.spec.voice, .6); };
  }

  play() {
    this.sound.wake(); this.mode = 'play'; document.body.classList.add('playing');
    document.activeElement?.blur(); this.sinceLook = 9; this.resetCamera(); this.updateHud();
    $('go').textContent = 'Keep exploring';
  }
  setView(key, quiet) {
    if (!VIEWS[key]) key = 'behind';
    this.viewKey = key; this.view = VIEWS[key]; store.set('view', key); document.body.classList.toggle('eyes', !!this.view.eyes);
    for (const b of document.querySelectorAll('#views button')) b.setAttribute('aria-pressed', b.dataset.view === key);
    this.zoom = 1; this.resetCamera(); if (!quiet) this.toast(`Camera: ${this.view.name}`, 1.2);
  }
  nextView() { const k = Object.keys(VIEWS); this.setView(k[(k.indexOf(this.viewKey) + 1) % k.length]); }
  showViews(on) { $('views').hidden = !on; $('camera').setAttribute('aria-expanded', on); }
  resetCamera() { this.camYaw = this.focus.yaw + (this.view.side ? -Math.PI / 2 : Math.PI); this.camPitch = this.view.pitch; this.look = null; }

  pause() { this.showViews(false); this.mode = 'menu'; this.keys.clear(); document.body.classList.remove('playing'); this.me.speed = 0; this.watch = null; this.updateHud(); $('go').focus({ preventScroll: true }); }
  skipTime() { const next = [.3, .5, .735, .98].find(t => t > this.sky.time + .02) ?? .3; this.sky.time = next; }

  fullscreen(on) {
    const p = on ? document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }) : document.exitFullscreen?.(); p?.catch?.(() => {}); // iPhones do not allow it
  }

  // One tap jumps, two quick taps attack at that spot.
  tap(x, y, finger) {
    if (!this.playing || this.watch || this.powers?.busy || this.tour?.shot) return; if (!$('powers').hidden) return this.powers.menu(false);
    if (this.park?.tap(x, y)) { clearTimeout(this.jumpSoon); this.lastTap = null; return; }
    const now = performance.now(), l = this.lastTap;
    if (l && now - l.t < 330 && Math.hypot(l.x - x, l.y - y) < 70) { clearTimeout(this.jumpSoon); this.lastTap = null; this.attack(x, y); return; }
    this.lastTap = { x, y, t: now }; if (!finger) return;
    if (this.me.spec.flies) this.hop = .5; else this.jumpSoon = setTimeout(() => { this.hop = .01; }, 300);
  }

  attack(x, y) {
    const me = this.me; if (!this.playing || this.watch || this.powers?.busy) return; if (this.park?.was) return void this.park.shoot(x, y); // in the park the gun is for atoms
    if (me.person) return this.fire(x, y);
    const t = this.inReach(); if (t) this.strike(t); else this.roar();
  }

  // Shoots toward a point on the screen and helps a little with the aim.
  fire(x, y) {
    const me = this.me; if (me.reload > 0) return; me.act = null;
    const ray = this.ray ||= new THREE.Raycaster(); this.camera.updateMatrixWorld(); ray.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), this.camera);
    const o = ray.ray.origin, v = ray.ray.direction, c = new THREE.Vector3(), chest = me.pos.clone(); chest.y += 1.6; let best = null, score = 1e9;
    for (const d of this.life.animals) {
      c.copy(d.pos); c.y += d.height * .5; const along = c.clone().sub(o).dot(v); if (along < 3 || along > 170) continue;
      const miss = ray.ray.distanceToPoint(c) - Math.max(d.radius, d.height * .45) - along * .035; if (miss < 0 && along < score) { score = along; best = { d, at: c.clone() }; }
    }
    const aim = best ? best.at : o.clone().addScaledVector(v, 130), dir = aim.sub(chest), dist = dir.length(); dir.normalize();
    me.yaw = Math.atan2(dir.x, dir.z); me.mesh.rotation.y = me.yaw; me.aim = .9; me.gunPitch = -Math.asin(clamp(dir.y, -1, 1)); me.reload = 0; me.animate(.001);
    this.people.shoot(me, dir, best && { d: best.d, dist }); this.shake = Math.max(this.shake || 0, .12);
  }

  inReach() {
    const me = this.me, { x, z } = me.pos, reach = me.radius + 2.5 + me.model.length * .3; let best = null, q = 1e9;
    for (const o of [...this.life.animals, ...this.people.list]) { if (o.dead) continue; const dx = o.pos.x - x, dz = o.pos.z - z, d = Math.hypot(dx, dz) - o.radius; if (d < reach && dx * Math.sin(me.yaw) + dz * Math.cos(me.yaw) > 0 && d < q && Math.abs(o.pos.y - me.pos.y) < 6) { q = d; best = o; } }
    return best;
  }
  strike(t) {
    const me = this.me; if (me.bite > .3) return; me.bite = 1; this.sound.munch(1); this.sound.step(.5);
    t.hp -= ({ rex: .55, raptor: .22 }[me.key] || .2) / (t.need.tough * Math.max(.3, t.size)); t.hurt = 6; t.alarm = 5; t.foe = me; t.state = 'flee';
    if (t.need.guard && t.hp > 0 && Math.random() < .5) { t.bite = 1; me.speed = 0; this.shake = .5; }
    if (t.hp <= 0) this.life.die(t, 'hunt');
  }

  toCamp() { const c = this.life.campAt || { x: -4, z: 18 }, me = this.me; for (let a = 0; a < 40; a++) { me.pos.set(c.x + Math.cos(a * 2.4) * (8 + a * .3), 0, c.z + Math.sin(a * 2.4) * (8 + a * .3)); if (this.canStand(me, me.pos.x, me.pos.z)) break; } me.pos.y = heightAt(me.pos.x, me.pos.z); this.look = null; }
  knockedOut() { // no game over: you wake up somewhere safer
    const me = this.me; me.hp = 1; me.food = Math.max(me.food, .5); me.water = Math.max(me.water, .5); me.act = null; me.speed = 0; me.air = false; me.hurt = 0;
    for (const d of this.life.animals) if (d.prey === me) { d.prey = null; d.state = 'roam'; d.cool = 40; }
    if (me.person) this.toCamp(); else { me.pos.set(-4, 0, 18); if (this.life.campAt && Math.hypot(this.life.campAt.x + 4, this.life.campAt.z - 18) < 70) me.pos.set(60, 0, -110); this.plants.collide(me.pos, me.radius); me.pos.y = heightAt(me.pos.x, me.pos.z); this.look = null; }
    this.toast(me.person ? 'You were knocked out. The crew carried you back to camp.' : 'You were badly hurt, and woke up later in a safer place.', 6);
  }

  playAbc() { this.sound.wake(); try { speechSynthesis.speak(new SpeechSynthesisUtterance(' ')); } catch { /* no voice */ } // iPhones allow a voice only after a touch
    this.watch = null; this.keys.clear(); this.journal.close?.(); this.story ||= new Story(this, store); (this.abc ||= new Abc(this, store)).start(); }
  loadPark() { // the park is built only when somebody comes near it or asks for it
    return this.parkSoon ||= Promise.all([import('./park.js'), document.fonts?.load('900 60px Nunito', 'Aa').catch(() => {})]).then(([m]) => { this.park = new m.Park(this); if (this.powers) this.park.bend(this.powers.pull); }).catch(e => { this.parkSoon = null; throw e; });
  }
  async openPark(name) {
    this.sound.wake(); const b = $('atoms'); if (b.disabled) return; b.disabled = true; b.textContent = 'Opening…'; await new Promise(r => setTimeout(r, 30));
    try { await this.loadPark(); if (this.mode !== 'menu') return; if (!this.me.person) { this.choose('man'); } this.sky.time = .735; this.park.enter(this.park.all.find(e => e.name === name)); this.play(); }
    catch (e) { console.error(e); this.toast('The Atom Park could not open. Check the internet and try again.', 5); } finally { b.disabled = false; b.textContent = 'Atom Park'; }
  }
  async openPowers() { // loaded only when somebody wants them
    const b = $('powerOpen'); b.blur(); if (this.powers) return this.powers.menu(); if (b.disabled) return; b.disabled = true;
    try { const [m] = await Promise.all([import('./powers.js'), document.fonts?.load('900 60px Nunito', 'Aa').catch(() => {})]); this.powers = new m.Powers(this); this.park?.bend(this.powers.pull); this.powers.menu(true); }
    catch (e) { console.error(e); this.toast('The powers could not open. Check the internet and try again.', 5); } finally { b.disabled = false; }
  }
  draw() { const s = this.powers?.inner; this.movie.draw(s ? s.scene : this.scene, s ? s.cam : this.camera); }
  // ---------- Graphics ----------
  showLook() {
    const L = this.movie, box = $('lookList'); $('lookMovie').setAttribute('aria-pressed', L.movie); $('lookFast').setAttribute('aria-pressed', !L.movie); $('lookNote').textContent = !L.able ? 'This device can only draw the fast picture.' : !L.movie ? 'Fast: for older phones.' : L.auto ? 'Movie: all effects. It gets lighter by itself if the game is slow.' : 'Movie: all effects.';
    box.innerHTML = EFFECTS.map(([k, name, text, hindi]) => `<div><button class="see" data-see="${k}"><b>${name}</b><span>${text}</span><span lang="hi">${hindi}</span></button><button class="sw" role="switch" data-fx="${k}" aria-checked="${L.movie && L.on[k]}" aria-label="${name}" ${L.movie ? '' : 'disabled'}></button></div>`).join('');
    $('lookRain').textContent = this.life.raining ? 'Stop the rain' : 'Make it rain';
  }
  openLook(on = true) { $('looks').hidden = !on; if (on) { this.showLook(); $('lookShut').focus({ preventScroll: true }); } }
  async startTour(only) { try { const { Tour } = await import('./tour.js'); this.openLook(false); if (this.mode === 'menu') this.play(); if (this.powers?.busy || this.mode !== 'play') return; if (this.park?.was) return this.toast('Leave the Atom Park first.', 3); this.tour ||= new Tour(this); this.tour.start(only); } catch (e) { console.error(e); this.toast('The tour could not open. Check the internet and try again.', 5); } }
  walkTo(name) { this.lab.leave(); if (this.mode === 'play') this.pause(); this.openPark(name); }
  async openLab(show) { // the lab is loaded only when somebody wants it
    this.sound.wake(); const b = $('labOpen'); if (b.disabled) return; b.disabled = true;
    try { const [{ Lab }] = await Promise.all([import('./lab.js'), document.fonts?.load('900 60px Nunito', 'Aa').catch(() => {})]); if (this.mode !== 'menu' && this.mode !== 'play') return; this.watch = null; this.keys.clear(); this.journal.close?.(); this.story ||= new Story(this, store); (this.lab ||= new Lab(this, store)).start(show); }
    catch (e) { console.error(e); this.toast('The Atom Lab could not open. Check the internet and try again.', 5); } finally { b.disabled = false; }
  }
  tellStory() { this.sound.wake(); this.watch = null; this.keys.clear(); this.journal.close?.(); (this.story ||= new Story(this, store)).start(); }

  roar() {
    const me = this.me; if (!this.playing || this.watch || me.call > .5) return;
    me.roar(); this.sound.roar(me.spec.voice);
    for (const d of this.life.animals) {
      const q = d.pos.distanceTo(me.pos); if (q > 90) continue;
      if (d.key === me.key) setTimeout(() => { if (!d.dead) this.call(d); }, 900 + q * 12); // its own kind answers
      else if (me.spec.hunter && d.need.eats !== 'meat' && !d.spec.flies) { d.alarm = 5; d.foe = me; d.state = 'flee'; }
    }
  }

  // ---------- Eating, drinking and nesting ----------
  // What the Eat/Drink key would do right now.
  option() {
    const me = this.me, L = this.life, { x, z } = me.pos, fx = Math.sin(me.yaw), fz = Math.cos(me.yaw), reach = me.radius + 2.5;
    if (me.spec.flies && me.air) {
      if (me.pos.y > 7 || heightAt(x, z) > -.5) return null;
      const f = L.nearestFish(me); return Math.hypot(f.x - x, f.z - z) < 40 ? { kind: 'fish', label: 'Catch fish', f } : null;
    }
    if (me.air) return null;
    const front = me.person ? 1.6 : me.model.length * .42;
    if (me.water < .97 && (heightAt(x, z) < -.1 || heightAt(x + fx * front, z + fz * front) < -.05)) return { kind: 'drink', label: 'Drink' };
    if (me.diet === 'meat' || me.person) {
      let best = null, q = 1e9;
      for (const b of L.bodies) if (!b.remains && b.meat > 0) { const d = Math.hypot(b.pos.x - x, b.pos.z - z) - b.radius; if (d < reach + front * .6 && d < q) { q = d; best = { kind: 'meat', label: 'Eat', b }; } }
      if (best) return best;
      if (!me.person) { const o = this.inReach(); return o ? { kind: 'bite', label: 'Bite', o } : null; }
    }
    if (me.diet === 'trees') { let t = null, q = 1e9; this.plants.near(x, z, 14, s => { const d = Math.hypot(s.x - x, s.z - z); if (s.tree && !s.tree.fall && d < q) { q = d; t = s.tree; } }); if (t) return { kind: 'tree', label: 'Eat leaves', tr: t }; }
    const c = cellOf(x, z);
    if (me.diet !== 'fish' && L.soil[c] && (L.fern[c] || L.grass[c] > .08)) return { kind: 'plant', label: L.fern[c] ? 'Eat ferns' : me.person ? 'Eat berries' : 'Graze', c };
    return null;
  }

  startAct() {
    const me = this.me; if (!this.playing || this.watch || me.bite > .3) return;
    const o = this.option(); if (!o) return this.toast({ any: 'Find ferns or a carcass to eat, or water to drink.', meat: 'Find an animal or a carcass to eat, or water to drink.', fish: 'Fly low over water to catch fish. Stand by water to drink.', plants: 'Find green ground to eat, or water to drink.', trees: 'Walk up to a tree to eat, or to water to drink.' }[me.diet], 3);
    if (o.kind === 'bite') {
      return this.strike(o.o);
    }
    if (o.kind === 'fish') { me.bite = 1; me.food = Math.min(1, me.food + .22); this.life.placeFish(o.f); this.sound.gulp(); return; }
    me.act = { ...o, t: 1.6, beat: 0 };
  }

  playerNeeds(dt) {
    const me = this.me, L = this.life; let graze = 0, bow = 0;
    me.food = Math.max(0, me.food - dt / 480 * (me.speed > me.spec.walk * 1.3 ? 1.6 : 1)); me.water = Math.max(0, me.water - dt / 400); me.laid = Math.max(0, me.laid - dt);
    me.hurt = Math.max(0, (me.hurt || 0) - dt); if (!me.hurt) me.hp = Math.min(1, me.hp + dt / 45);
    // On a phone, standing still beside food or water is enough.
    this.still = me.speed < .4 || me.air && me.spec.flies ? (this.still || 0) + dt : 0;
    if (touch && !me.act && this.still > .6 && !me.aim) { this.still = .1; const o = this.option(); if (o && o.kind !== 'bite' && (o.kind === 'drink' ? me.water < .8 : me.food < .6)) this.startAct(); }
    const a = me.act;
    if (a) {
      if (this.keys.has('KeyE') || touch && (a.kind === 'drink' ? me.water : me.food) < .98) a.t = Math.max(a.t, .4);
      a.t -= dt; a.beat -= dt; graze = a.kind === 'tree' ? .15 : me.key === 'brachio' && a.kind === 'plant' ? .9 : 1; bow = a.kind === 'tree' ? 0 : 1;
      if (me.graze > .5 * graze) {
        if (a.beat < 0) { a.beat = .55; a.kind === 'drink' ? this.sound.gulp() : this.sound.munch(); }
        if (a.kind === 'drink') me.water = Math.min(1, me.water + dt * .2);
        else {
          me.food = Math.min(1, me.food + dt * (a.kind === 'plant' && !L.fern[a.c] ? .09 : .16));
          if (a.kind === 'meat') { a.b.meat -= dt * .4; if (a.b.meat <= 0) a.t = 0; }
          if (a.kind === 'tree') { a.tr.eaten = Math.min(1, a.tr.eaten + dt * .08); if (a.tr.eaten >= 1 || a.tr.fall) a.t = 0; }
          if (a.kind === 'plant') { L.grass[a.c] = Math.max(0, L.grass[a.c] - dt * .08); if (L.fern[a.c] && Math.random() < dt * .22) L.fern[a.c] = 0; if (!L.fern[a.c] && L.grass[a.c] < .05) a.t = 0; }
        }
      }
      if (a.t <= 0) me.act = null;
    }
    const k = Math.min(1, dt * 3.5); me.graze = lerp(me.graze, graze, k); me.bow = lerp(me.bow, bow, k);
  }

  canNest() { const me = this.me; return !me.person && !this.watch && !me.air && me.food > .6 && me.water > .5 && !me.laid && !me.spec.flies && heightAt(me.pos.x, me.pos.z) > 1 && this.life.animals.length < 95; }
  layEggs() {
    if (!this.playing || this.watch) return;
    if (!this.canNest()) return this.toast(this.me.spec.flies || this.me.person ? 'Only walking animals can nest here.' : this.me.laid ? 'It is too soon for another nest.' : 'Eat and drink well first, then find dry ground to nest.', 3.5);
    if (this.life.nest(this.me, 2)) { this.me.laid = 150; this.me.food -= .2; this.toast('You laid 2 eggs. They hatch in about a minute, and your young will follow you.', 6); }
  }

  watchNext(key) {
    if (!this.playing) return;
    const list = this.life.animals.filter(d => !key || d.key === key); if (!list.length) return;
    const p = this.focus.pos, i = list.indexOf(this.watch);
    this.watch = key && i < 0 || !this.watch ? list.reduce((a, d) => d.pos.distanceTo(p) < a.pos.distanceTo(p) ? d : a) : list[(i + 1) % list.length];
    this.me.act = null; this.keys.clear(); this.resetCamera(); this.lostAt = 0; this.updateHud();
  }
  stopWatching() { if (!this.watch) return; this.watch = null; this.resetCamera(); this.updateHud(); }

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
      this.plants.collide(d.pos, d.radius * (d.water < .2 && d !== this.me ? .25 : .7)); // a thirsty animal shoulders through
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
    if (this.view.turn) x = -x; // seen from the front, left and right swap
    const push = Math.min(1, Math.hypot(x, y)), fast = has('ShiftLeft', 'ShiftRight') || Math.hypot(this.stick.x, this.stick.y) > .85;
    if (push > .12 || has('Space') || this.hop > 0) me.act = null;
    let want = push > .12 && !me.act ? (fast ? s.run : s.walk) * (me.air && s.flies ? 1 : Math.max(.5, push)) : 0;
    if (me.air && s.flies && !fast && want) want = 16;
    const floor = Math.max(heightAt(me.pos.x, me.pos.z), s.flies ? 0 : -99);
    if (!me.food || !me.water) want *= .6; // weak from hunger or thirst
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

    const up = has('Space') || this.hop > 0; this.hop = Math.max(0, (this.hop || 0) - dt);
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

  // ---------- Frame ----------
  step(dt) { this.live(dt); this.movie.step(dt); }
  live(dt) {
    this.clock += dt; if (this.park && !/play|menu/.test(this.mode)) this.park.root.visible = false; if (this.mode === 'story') return this.story.step(dt); if (this.mode === 'abc') return this.abc.step(dt); if (this.mode === 'lab') return this.lab.step(dt);
    const me = this.me, playing = this.playing, L = this.life, here = this.focus.pos, cam = this.camera.position;
    if (this.watch && (this.keys.has('KeyW') || this.keys.has('KeyS') || this.stick.y)) this.stopWatching();
    const P = this.powers, tour = this.tour?.shot, still = !!P?.still, run = still ? 0 : dt;
    if (playing && !this.watch && !P?.busy && !tour) { this.movePlayer(dt); this.playerNeeds(dt); }
    else if (P?.busy) { me.speed = 0; me.turn = 0; this.place(me, 1); }
    else { me.speed = 0; me.turn = 0; if (me.air && !me.spec.flies) me.air = false; me.flap = .3; this.place(me, 1); }
    me.animate(dt);
    // World time can run faster than the player's.
    const total = run * this.pace, n = Math.ceil(total / .08);
    for (let i = 0; i < n; i++) L.step(total / n, this.sky.day);
    this.frame = (this.frame || 0) + 1;
    L.animals.forEach((d, i) => {
      const far = Math.hypot(d.pos.x - cam.x, d.pos.z - cam.z); d.mesh.visible = far < 620 && !d.broken;
      if (far < 280) d.animate(Math.min(total, .12)); else if (d.mesh.visible && !still && (i + this.frame) % 4 === 0) d.animate(Math.min(total * 4, .15));
      if (playing && d.key === 'rex' && this.pace === 1 && d.size > .6 && d.speed > 1) { const b = Math.floor(d.phase / Math.PI), v = this.hear(d, 60); if (b !== d.beat && v) { this.sound.step(v * .5); this.shake = Math.max(this.shake || 0, v * .16); } d.beat = b; } // you feel it before you see it
    });
    for (const b of L.bodies) if (!b.remains) L.lay(b);
    this.people.frame(run, still ? this.stopAt ??= this.clock : (this.stopAt = undefined, this.clock), this.sky.day);
    L.smallLife(run, here, this.sky.day);
    if ((this.patchWait = (this.patchWait || 0) - dt) < 0) { L.drawPatches(here, .15 * this.pace); this.patchWait = .15; }
    this.sky.rain = L.rain; this.sound.rain(playing ? L.rain : 0);
    if (L.rain > .7 && Math.random() < dt / 13) { this.sky.flash = 1; setTimeout(() => this.playing && this.sound.thunder(), 500 + Math.random() * 1800); }
    if (this.watch?.dead && (this.lostAt += dt) > 6) { const k = this.watch.key; this.watch = null; this.watchNext(this.life.count(k) ? k : undefined); }
    if ((this.hudWait = (this.hudWait || 0) - dt) < 0) { this.hudWait = .2; if (playing) this.liveHud(); }
    if ((this.bookWait = (this.bookWait || 0) - dt) < 0) { this.bookWait = .5; this.journal.draw(); }
    if (P) P.step(dt); this.moveCamera(dt); if (P) P.camera(dt); if (tour) this.tour.step(dt);
    if (this.park) this.park.step(dt); else if (playing && !this.parkSoon && Math.hypot(here.x - PARK.x, here.z - PARK.z) < 190) this.loadPark().catch(() => {});
    this.sky.update(run, this.camera, this.tour?.shot?.at || this.focus.pos, this.park?.was || P?.busy || this.tour?.shot ? 0 : this.pace); // the evening stays while you are in the park
    this.plants.update(this.camera.position.x, this.camera.position.z);
    if (L.rain < .3) this.sound.ambience(dt, this.sky.day);
    if ((this.mapWait -= dt) < 0) { this.mapWait = .1; if (playing) this.drawMinimap(); }
    if (this.toastTime > 0 && (this.toastTime -= dt) <= 0) $('toast').classList.remove('on');
  }

  moveCamera(dt) {
    const me = this.focus, c = this.camera, menu = this.mode !== 'play', tall = me.height, wideMenu = innerWidth > 900, view = this.view, eyes = !menu && view.eyes;
    this.me.mesh.visible = true; if (eyes && !me.person) me.mesh.visible = false;
    if (this.me.person) this.me.firstPerson(eyes && me === this.me);
    this.sinceLook += dt;
    if (menu) this.camYaw += dt * .1;
    else if (!view.still && me.speed > 1 && this.sinceLook > 1.2) { // drift behind while walking, but not when walking at the camera
      const off = angleTo(this.camYaw, me.yaw + Math.PI);
      if (Math.abs(off) < 2.4) this.camYaw += off * Math.min(1, dt * .95);
    }
    const size = Math.max(tall, me.model.length * .42), dist = (menu ? size * (wideMenu ? 1.9 : 2.7) + 2 : size * 1.75 + (this.watch ? 5 : 3)) * (menu ? 1 : this.zoom * (view.far || 1) * (view.side ? clamp(.95 / c.aspect, 1, 1.75) : 1)), pitch = menu ? .1 : this.camPitch;
    const goal = this.look ||= me.pos.clone();
    const target = new THREE.Vector3(me.pos.x, me.pos.y + tall * (menu ? .5 : .78), me.pos.z);
    if (goal.distanceTo(target) > 60) goal.copy(target); else goal.lerp(target, 1 - Math.exp(-dt * 11));
    const yaw = this.camYaw + (menu ? 0 : view.turn || 0), away = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    if (eyes) { // look out from the head
      if (me === this.me && me.person && me.speed < 1 && !me.act) me.yaw = this.camYaw + Math.PI;
      const ahead = me.person ? .1 : me.model.length * .3; goal.set(me.pos.x - Math.sin(yaw) * ahead, me.pos.y + tall * (me.person ? .93 : .88), me.pos.z - Math.cos(yaw) * ahead); c.position.copy(goal);
    } else c.position.copy(goal).addScaledVector(away, dist);
    this.sky.shared.uSee.value.set(menu ? 0 : eyes ? 2.2 : dist - me.radius - .6, eyes ? 20 : (size * .95 + 1) * (view.pitch > 1 ? 2 : 1));
    if (c.position.y < heightAt(c.position.x, c.position.z) + 14) this.plants.collide(c.position, .8);
    c.position.y = Math.max(c.position.y, Math.max(heightAt(c.position.x, c.position.z), 0) + (eyes ? .6 : 1.1));
    c.lookAt(eyes ? away.negate().add(c.position) : goal);
    if (menu) c.setViewOffset(innerWidth, innerHeight, wideMenu ? -innerWidth * .2 : 0, wideMenu ? 0 : innerHeight * .24, innerWidth, innerHeight); else if (c.view) c.clearViewOffset();
    if (this.shake > .002) { c.position.y += Math.sin(this.clock * 60) * this.shake * (calm ? 0 : .35); this.shake *= Math.exp(-dt * 9); }
    const fov = 58 + (menu ? 0 : clamp(me.speed / 30, 0, 1) * 9); if (Math.abs(c.fov - fov) > .05) { c.fov = lerp(c.fov, fov, Math.min(1, dt * 3)); c.updateProjectionMatrix(); }
  }

  // ---------- Progress ----------
  toast(text, time = 5) { $('toast').textContent = text; $('toast').classList.add('on'); this.toastTime = time; }
  updateHud() {
    $('mute').textContent = this.sound.muted ? 'Sound off' : 'Sound on';
    document.body.classList.toggle('watching', !!this.watch); if (this.mode === 'play') this.liveHud();
  }
  liveHud() {
    const f = this.focus, w = this.watch, put = (id, v) => { if ($(id).textContent !== v) $(id).textContent = v; };
    put('who', w ? f.spec.name : `You: ${f.person ? f.spec.name : f.spec.short}`);
    const o = w ? null : this.option();
    put('doing', w ? (f.dead ? { gun: 'Shot', age: 'Died of old age', hunt: 'Killed by hunters', thirst: 'Died of thirst', hunger: 'Starved' }[f.dead] : `${f.mother && f.state === 'follow' && f.mother === this.me ? 'Following you' : WORDS[f.state]}, ${f.age < .2 ? 'young' : f.age > .8 ? 'old' : 'adult'} ${f.female ? 'female' : 'male'}`)
      : !f.food ? 'Weak from hunger' : !f.water ? 'Weak from thirst' : f.act ? (f.act.kind === 'drink' ? 'Drinking' : 'Eating') : f.food < .25 ? 'Hungry' : f.water < .25 ? 'Thirsty' : 'Feeling well');
    for (const [id, v] of [['food', f.food], ['water', f.spec.swims || w && f.spec.flies ? 1 : f.water]]) { const e = $(id), q = Math.round(clamp(f.dead ? 0 : v, 0, 1) * 100); e.firstElementChild.style.width = q + '%'; e.setAttribute('aria-valuenow', q); e.classList.toggle('low', q < 25); }
    $('health').parentElement.hidden = f.hp > .98; $('health').firstElementChild.style.width = clamp(f.dead ? 0 : f.hp, 0, 1) * 100 + '%';
    $('act').hidden = touch || !!w || !o; if (o) put('act', touch ? o.label : `${o.label} (E)`);
    $('nest').hidden = touch || !!w || !this.canNest();
  }

  drawMinimap() {
    const cv = $('map'), x = cv.getContext('2d'), S = cv.width, me = this.focus, span = 330, k = S / span, u = 256 / (HALF * 2);
    x.save(); x.fillStyle = '#1c5f7c'; x.fillRect(0, 0, S, S);
    x.drawImage(this.mapPicture, S / 2 - (me.pos.x + HALF) * k, S / 2 - (me.pos.z + HALF) * k, 256 / u * k, 256 / u * k);
    const dot = (p, r, color, clip) => {
      let a = (p.x - me.pos.x) * k, b = (p.z - me.pos.z) * k; const d = Math.hypot(a, b), m = S / 2 - 12;
      if (d > m) { if (!clip) return; a *= m / d; b *= m / d; r *= .8; }
      x.beginPath(); x.arc(S / 2 + a, S / 2 + b, r, 0, 7); x.fillStyle = color; x.fill(); x.lineWidth = 2; x.strokeStyle = '#13261c'; x.stroke();
    };
    x.fillStyle = '#b7e04faa'; const c0 = 10 * k; // living fern patches
    for (let c = 0; c < this.life.fern.length; c++) if (this.life.fern[c]) x.fillRect(S / 2 + (c % 90 * 10 - HALF - me.pos.x) * k, S / 2 + (Math.floor(c / 90) * 10 - HALF - me.pos.z) * k, c0, c0);
    for (const b of this.life.bodies) if (!b.remains) dot(b.pos, 4, '#8d8995');
    for (const d of this.life.animals) dot(d.pos, d.size < .6 ? 3 : 4.5, d.spec.hunter ? '#ff5a3c' : '#fff3d1');
    for (const p of this.people.list) if (!p.dead) dot(p.pos, 4, '#5cc4ff');
    for (const n of this.life.nests) dot(n, 4.5, '#ffc531');
    x.translate(S / 2, S / 2); x.rotate(Math.PI - me.yaw);
    x.beginPath(); x.moveTo(0, -14); x.lineTo(10, 11); x.lineTo(0, 5); x.lineTo(-10, 11); x.closePath();
    x.fillStyle = '#fff'; x.fill(); x.lineWidth = 3; x.strokeStyle = '#13261c'; x.stroke(); x.restore();
  }

  run() {
    let last = performance.now(), slow = 0, frames = 0;
    this.renderer.setAnimationLoop(now => {
      const real = (now - last) / 1000; last = now;
      this.step(clamp(real, .001, .05));
      this.draw();
      // Draw fewer pixels on slow machines.
      if (real < .5 && ++frames > 40) { slow = lerp(slow || real, real, .04); if (slow > .03) { const q = this.lowRes || 1; slow = 0; frames = 0; if (q > .75) this.lowRes = q * .85; else if (!this.movie.easier() && q > .55) this.lowRes = q * .85; this.resize(); } }
    });
  }
}

$('picker').innerHTML = [['man', MAN], ...Object.entries(SPECIES)].filter(([k]) => k !== 'elasmo').map(([k, s]) => `<button data-key="${k}" aria-pressed="false">${s.short}</button>`).join('');
try {
  await new Promise(r => setTimeout(r, 30)); // let the loading text appear first
  window.world = new World();
  window.world.run();
  $('go').disabled = false; $('go').textContent = 'Enter the world'; $('go').focus({ preventScroll: true });
} catch (err) {
  console.error(err);
  $('go').hidden = true; $('lead').textContent = 'The 3D world could not start. Your browser needs WebGL 2: try an up-to-date Chrome, Edge, Firefox or Safari with hardware acceleration on.';
}
