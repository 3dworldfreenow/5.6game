// Dino World 2D: a side-view living jungle for phones. The world is a ring, so you can walk forever.
// Drawing helpers (makeArt, paint, palm, fern, oval, R) come from ../runner/art.js.
import { Sound } from '../src/sound.js';

const $ = id => document.getElementById(id), rand = Math.random;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const RING = 9000, CELL = 75, CELLS = RING / CELL;
const mod = v => ((v % RING) + RING) % RING;
const gap = (a, b) => mod(b - a + RING / 2) - RING / 2; // shortest way from a to b around the ring
const store = { get(k) { try { return localStorage.getItem('dino-2d-' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('dino-2d-' + k, v); } catch { /* optional */ } } };

const POOLS = [[900, 420], [2700, 560], [4600, 400], [6300, 620], [8100, 440]]; // [left edge, width]
const pool = x => POOLS.find(([a, w]) => { const d = mod(x - a); return d > 0 && d < w; });
// Things to climb on: [x, texture, half width, height]
const STEPS = [[260, 'rock', 30, 44], [420, 'log', 38, 38], [1700, 'log', 38, 38], [2120, 'rock', 30, 44], [3600, 'rock', 30, 44], [3700, 'rock', 30, 44], [5400, 'log', 38, 38], [5820, 'rock', 30, 44], [7350, 'rock', 30, 44], [7450, 'log', 38, 38], [8800, 'log', 38, 38]];

// w/h/ox/oy: picture size and the point that stands on the ground. face: which way the picture looks.
const KIND = {
  rex: { name: 'T. rex', w: 160, h: 120, ox: 56 / 160, oy: 114 / 120, face: 1, walk: 210, jump: 860, half: 45, tall: 100, cap: 3, life: 620, eats: 'meat', voice: 60, mouth: 70 },
  trike: { name: 'Triceratops', w: 122, h: 78, ox: .55, oy: 74 / 78, face: -1, walk: 170, jump: 700, half: 42, tall: 62, cap: 14, life: 460, eats: 'plants', voice: 85, mouth: 46 },
  ptero: { name: 'Pteranodon', w: 112, h: 82, ox: .5, oy: 60 / 82, face: -1, walk: 230, jump: 430, half: 36, tall: 40, cap: 6, life: 420, eats: 'fish', voice: 420, mouth: 40, flies: true },
};

class Jungle extends Phaser.Scene {
  create() {
    makeArt(this);
    paint(this, 'palmtree', 190, 260, c => palm(c, 80, 258, 185, 22, 72, '#7a5a34', '#2f7f45', '#6fae48'));
    paint(this, 'bush', 90, 66, c => { fern(c, 45, 66, 44, '#2f8040', '#79b948'); for (const [x, y] of [[30, 34], [52, 26], [64, 40]]) oval(c, x, y, 4.5, 4.5, '#ff6f7d'); });
    paint(this, 'fruit', 22, 24, c => { line(c, '#4a7a2c', 3, [[11, 8], [13, 2]]); oval(c, 11, 14, 8, 9, '#ff8f2e'); oval(c, 8, 11, 2.5, 3, '#ffd27a'); });
    paint(this, 'fish', 34, 18, c => { shape(c, '#e8803a', [[8, 9], [0, 2], [0, 16]]); oval(c, 19, 9, 13, 7, '#ff9a4a'); oval(c, 27, 7, 1.8, 1.8, '#1e0a19'); });
    paint(this, 'nestbowl', 70, 28, c => { for (let i = 0; i < 4; i++) line(c, i % 2 ? '#8a6238' : '#a87c4a', 7, [[6 + i * 2, 10 + i * 5], [35, 15 + i * 4], [64 - i * 2, 10 + i * 5]]); });
    paint(this, 'ribs', 110, 44, c => { line(c, '#ecdfc0', 5, [[6, 20], [92, 16]]); for (let i = 0; i < 6; i++) { c.strokeStyle = '#ecdfc0'; c.lineWidth = 4; c.beginPath(); c.arc(30 + i * 10, 34, 17, Math.PI * 1.1, Math.PI * 1.7); c.stroke(); } oval(c, 97, 22, 12, 9, '#ecdfc0'); oval(c, 100, 20, 3, 3, '#8f5a34'); });
    Object.assign(this, { on: false, clock: 0, day: .3, wet: 0, raining: false, nextRain: 70, pace: 1, animals: [], bodies: [], nests: [], cam: 0, tick: 0, keys: {}, toastT: 0, hud: 0, call: 0 });

    this.sky = this.add.image(0, 0, 'sky').setOrigin(0).setScrollFactor(0);
    this.sun = this.add.image(0, 0, 'sun').setScale(1 / R);
    this.volcano = this.add.image(0, -40, 'volcano').setOrigin(.5, 1).setScale(1 / R);
    const strip = (key, y) => this.add.tileSprite(0, y, 100, 510, key).setOrigin(0, 1).setTileScale(1 / R).setTilePosition(0, 2 * R);
    this.far = strip('far', 20); this.neck = this.add.image(0, 4, 'longneck').setOrigin(.5, 1).setScale(1 / R);
    this.mid = strip('mid', 16); this.near = strip('near', 14);
    this.trees = Array.from({ length: 30 }, (_, i) => { const life = 260 + rand() * 300; return { x: this.dry(i * RING / 30 + rand() * 150), age: rand() * life, life, fall: 0, img: this.sprite('palmtree', 80 / 190, 1), fruit: this.sprite('fruit', .5, 0), ripe: rand() }; });
    this.ground = strip('ground', 504);
    this.pools = POOLS.map(([x, w]) => ({ x: x + w / 2, img: this.add.container(0, 0, [this.add.ellipse(0, 12, w + 34, 62, 0x6b4526), this.add.ellipse(0, 14, w, 52, 0x2f93a0), this.add.ellipse(0, 6, w * .82, 20, 0x7fd0cf, .55)]) }));
    this.fish = POOLS.flatMap(([a, w]) => [0, 1, 2].map(() => ({ a, w, x: a + rand() * w, v: 30 + rand() * 30, t: -rand() * 6, y: 14, img: this.sprite('fish', .5, .5) })));
    this.steps = STEPS.map(([x, key]) => ({ x, img: this.sprite(key, .5, key === 'log' ? 50 / 52 : 58 / 60) }));
    this.plants = Array.from({ length: CELLS }, (_, i) => ({ x: (i + .5) * CELL, soil: !pool((i + .5) * CELL) && !pool(i * CELL) && !pool((i + 1) * CELL), size: 0, alive: rand() < .35, img: this.sprite('bush', .5, 1) }));
    for (const p of this.plants) { p.alive &&= p.soil; p.size = p.alive ? rand() : 0; }
    this.actors = this.add.layer();
    this.rainFx = this.add.graphics().setScrollFactor(0);
    this.canopy = this.add.tileSprite(0, 0, 100, 254, 'canopy').setOrigin(0).setTileScale(1 / R).setScrollFactor(0);
    this.night = this.add.rectangle(0, 0, 10, 10, 0xffffff).setOrigin(0).setScrollFactor(0).setBlendMode(Phaser.BlendModes.MULTIPLY);
    this.layout(); this.scale.on('resize', () => this.layout());

    for (const [k, n] of [['trike', 9], ['rex', 2], ['ptero', 4]]) for (let i = 0; i < n; i++) this.addAnimal(k, rand() * RING, .25 + rand() * .5);
    this.choose(store.get('pick') || 'rex');
    this.bind();
    $('go').disabled = false; $('go').textContent = 'Start living'; $('go').focus({ preventScroll: true });
  }

  sprite(key, ox, oy) { const s = this.add.image(0, 0, key).setOrigin(ox, oy).setScale(1 / R); return s; }
  dry(x) { x = mod(x); const p = pool(x) || pool(x + 60) || pool(x - 60); return p ? mod(p[0] + p[1] + 80 + rand() * 60) : x; }

  layout() {
    const pw = this.scale.width, ph = this.scale.height, aspect = pw / ph;
    this.W = Math.max(520, 520 * aspect); this.H = this.W / aspect; this.floor = this.H * (aspect < 1 ? .3 : .25);
    this.cameras.main.setOrigin(0, 0).setZoom(pw / this.W).setScroll(0, this.floor - this.H);
    this.sky.setDisplaySize(this.W, this.H - this.floor + 20); this.night.setSize(this.W, this.H);
    for (const s of [this.far, this.mid, this.near, this.ground, this.canopy]) s.setSize(this.W, s.height);
  }

  // ---------- Animals ----------
  build(kind, x, age, mother) {
    const k = KIND[kind], img = this.sprite(kind === 'rex' ? 'run0' : kind + '0', k.ox, k.oy); this.actors.add(img);
    return { kind, k, img, x: mod(x), y: k.flies ? -170 - rand() * 120 : 0, vx: 0, vy: 0, dir: rand() < .5 ? -1 : 1, age, life: k.life * (.8 + rand() * .4), food: .6 + rand() * .4, water: .6 + rand() * .4, hp: 1, phase: rand() * 6, state: 'roam', timer: rand() * 4, wait: 30 + rand() * 80, mother, bite: 0, hurt: 0, nod: 0, full: .88 + rand() * .16, alt: 150 + rand() * 140 };
  }
  addAnimal(kind, x, age, mother) { const a = this.build(kind, x, age, mother); this.animals.push(a); return a; }
  size(a) { return a === this.me ? 1 : a.full * lerp(.38, 1, clamp(a.age / .2, 0, 1)); }
  count(kind) { return this.animals.filter(a => a.kind === kind).length; }

  choose(kind) {
    if (!KIND[kind]) kind = 'rex';
    const old = this.me; if (old) { old.img.destroy(); old.gone = true; }
    this.me = this.build(kind, old ? old.x : 620, .5); this.me.food = .7; this.me.water = .6; this.me.dir = 1; this.me.y = kind === 'ptero' ? -120 : 0; this.me.laid = 0;
    store.set('pick', kind);
    for (const b of document.querySelectorAll('#picker button')) b.setAttribute('aria-pressed', b.dataset.k === kind);
    $('how').textContent = kind === 'ptero' ? 'Tap again and again to fly. Hold the arrows to steer.' : 'Tap anywhere to jump. Hold the arrows to walk.';
    $('jump').textContent = kind === 'ptero' ? 'Flap' : 'Jump';
  }

  bind() {
    const hold = (id, k) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); this.keys[k] = true; if (k === 'act') this.act(true); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => { this.keys[k] = false; }); };
    hold('left', 'left'); hold('rightGo', 'right'); hold('act', 'act');
    for (const id of ['game', 'jump']) $(id).addEventListener('pointerdown', e => { e.preventDefault(); this.jump(); });
    addEventListener('contextmenu', e => e.preventDefault());
    const map = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', KeyE: 'act' };
    addEventListener('keydown', e => {
      if (!this.on || e.ctrlKey || e.metaKey) return;
      if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) { e.preventDefault(); if (!e.repeat) this.jump(); }
      if (map[e.code]) { this.keys[map[e.code]] = true; if (e.code === 'KeyE' && !e.repeat) this.act(true); }
      if (e.code === 'Escape' || e.code === 'KeyP') this.menu();
    });
    addEventListener('keyup', e => { if (map[e.code]) this.keys[map[e.code]] = false; });
    const stop = () => { this.keys = {}; }; addEventListener('blur', stop); document.addEventListener('visibilitychange', stop);
    for (const b of document.querySelectorAll('#picker button')) b.onclick = () => this.choose(b.dataset.k);
    $('go').onclick = () => { sound.wake(); this.on = true; document.body.classList.add('playing'); document.activeElement?.blur(); $('go').textContent = 'Keep living'; };
    $('menu').onclick = () => this.menu();
    $('pace').onclick = () => { this.pace = { 1: 4, 4: 10, 10: 1 }[this.pace]; $('pace').textContent = `Speed ${this.pace}×`; $('pace').blur(); };
    $('nest').onclick = () => { const m = this.me; if (!this.canNest()) return; m.laid = 90; m.food -= .2; this.layNest(m, 2); this.say('You laid 2 eggs. Your young will follow you.'); };
    const label = () => { $('mute').textContent = sound.muted ? 'Sound off' : 'Sound on'; }; label();
    $('mute').onclick = () => { sound.mute(!sound.muted); store.set('muted', sound.muted ? '1' : '0'); label(); };
  }
  menu() { this.on = false; this.keys = {}; document.body.classList.remove('playing'); $('go').focus({ preventScroll: true }); }

  jump() {
    const m = this.me; if (!this.on) return;
    if (m.k.flies) { m.vy = -m.k.jump; m.flap = 1; sound.wake(); return; }
    if (m.floor || m.late > 0) { m.vy = -m.k.jump; m.floor = false; m.late = 0; if (sound.ctx) sound.tone(230, 470, .16, 'triangle', .13); } else m.buffer = .13;
  }

  // Highest thing to stand on under x, at or below height y.
  standOn(x, y, half) {
    let top = pool(x) ? 16 : 0;
    for (const [sx, , w, h] of STEPS) if (Math.abs(gap(x, sx)) < w + half * .35 && y <= -h + 12) top = Math.min(top, -h);
    return top;
  }

  // ---------- What the player can do here ----------
  option() {
    const m = this.me, head = mod(m.x + m.dir * m.k.mouth), low = m.y > -30;
    if (m.k.flies) { const f = this.fish.find(f => Math.abs(gap(m.x, f.x)) < 90); if (f && m.y > -70 && m.food < .98) return { t: 'Fish', f }; }
    if (m.water < .97 && m.y > (m.k.flies ? -60 : -10) && (pool(head) || pool(m.x))) return { t: 'Drink' };
    if (m.k.eats === 'meat' && low) {
      const b = this.bodies.find(b => b.meat > 0 && Math.abs(gap(m.x, b.x)) < 105); if (b) return { t: 'Eat', b };
    }
    if (m.k.eats === 'meat') { const a = this.animals.find(a => a.kind !== 'rex' && Math.abs(gap(head, a.x)) < 75 && Math.abs(a.y - m.y) < 95); if (a) return { t: 'Bite', a }; }
    if (m.k.eats === 'plants' && low) { const p = this.plants.find(p => p.size > .25 && Math.abs(gap(head, p.x)) < 55); if (p) return { t: 'Eat', p }; }
    return null;
  }
  act(first) {
    const m = this.me, o = this.option(); if (!o || !this.on) return;
    if (o.a) { if (!first || m.bite > 0) return; m.bite = .35; sound.munch(1); this.hit(o.a, .5, m); return; }
    if (o.f) { if (!first) return; m.food = Math.min(1, m.food + .25); this.newFish(o.f); sound.gulp(); return; }
    m.busy = .25; m.using = o;
  }
  canNest() { const m = this.me; return m.food > .6 && m.water > .5 && !(m.laid > 0) && !pool(m.x) && m.y > -5 && this.animals.length < 34; }
  layNest(m, n) { const g = this.add.container(0, 0, [this.sprite('nestbowl', .5, 1), ...Array.from({ length: n }, (_, i) => this.sprite('egg', .5, 1).setPosition((i - (n - 1) / 2) * 24, -9))]); this.actors.add(g); g.sendToBack?.(); this.nests.push({ x: m.x, kind: m.kind, n, t: 24, m, img: g }); }
  newFish(f) { f.x = f.a + rand() * f.w; f.t = -2 - rand() * 6; }
  say(text, t = 4) { $('toast').textContent = text; $('toast').classList.add('on'); this.toastT = t; }
  tell(text, x) { if (this.on && this.toastT < 1 && Math.abs(gap(this.me.x, x)) < this.W * 1.3) this.say(text); }

  hit(a, power, by) {
    a.hp -= power / (a.k === KIND.trike ? 1.5 : .7) / Math.max(.4, this.size(a)); a.hurt = 3; a.foe = by; a.vx = 0; a.vy = a.k.flies ? -200 : -240;
    if (a.hp <= 0) this.die(a, 'hunt');
  }
  die(a, why) {
    if (a.gone) return; a.gone = true; this.animals.splice(this.animals.indexOf(a), 1);
    a.meat = this.size(a) * (a.kind === 'rex' ? 1.6 : 1); a.meat0 = a.meat; a.rot = 0; a.scale = this.size(a); this.bodies.push(a);
    this.tell(`A ${a.k.name} ${{ hunt: 'was hunted down', age: 'died of old age', need: 'died of hunger or thirst' }[why]}.`, a.x);
  }

  // ---------- World rules ----------
  live(dt) {
    this.clock += dt; this.day = (this.day + dt / 240) % 1;
    if ((this.nextRain -= dt) < 0) { this.raining = !this.raining; this.nextRain = this.raining ? 25 + rand() * 20 : 80 + rand() * 90; if (this.on && this.toastT < 1) this.say(this.raining ? 'Rain is coming. Plants will grow fast.' : 'The rain has stopped.'); }
    this.wet += clamp((this.raining ? 1 : 0) - this.wet, -dt * .25, dt * .25);
    if ((this.tick += dt) > 3) { // a plant spreads into a gap that has one or two living neighbours; crowded old ones die back
      this.tick = 0;
      const was = this.plants.map(p => p.alive && p.size > .5);
      this.plants.forEach((p, i) => {
        if (!p.soil) return; let n = 0; for (const d of [-2, -1, 1, 2]) if (was[(i + d + CELLS) % CELLS]) n++;
        if (!p.alive && ((n === 1 || n === 2) && rand() < .1 + this.wet * .2 || rand() < .006)) p.alive = true;
        else if (p.alive && p.size > .9 && n > 3 && rand() < .08) p.alive = false;
      });
    }
    for (const p of this.plants) p.size = clamp(p.size + (p.alive ? dt * (.03 + this.wet * .06) : -dt * .12), 0, 1);
    for (const t of this.trees) {
      if (t.fall) { t.fall += dt; if (t.fall > 14) { t.fall = 0; t.age = 0; t.life = 260 + rand() * 300; t.x = this.dry(t.x + (rand() - .5) * 260); t.ripe = 0; } continue; }
      t.age += dt * (.8 + this.wet * .6); if (t.age > t.life) { t.fall = .01; this.tell('An old tree fell. A seedling will take its place.', t.x); }
      t.ripe = t.age > t.life * .25 ? Math.min(1, t.ripe + dt / 40) : 0;
    }
    for (const f of this.fish) { f.t += dt; f.x += f.v * dt; if (f.x < f.a + 24 || f.x > f.a + f.w - 24) { f.v = -f.v; f.x = clamp(f.x, f.a + 24, f.a + f.w - 24); } f.y = f.t > 0 ? 14 - Math.sin(clamp(f.t, 0, 1) * Math.PI) * 74 : 14; if (f.t > 1) f.t = -3 - rand() * 9; }
    for (const a of [...this.animals]) if (!a.gone) this.think(a, dt);
    for (const n of [...this.nests]) if ((n.t -= dt) < 0) { n.img.destroy(); this.nests.splice(this.nests.indexOf(n), 1); for (let i = 0; i < n.n; i++) { const b = this.addAnimal(n.kind, n.x + (i - .5) * 40, 0, n.m); b.food = b.water = 1; if (b.k.flies) b.y = -40; } this.tell(`${n.n > 1 ? n.n + ' babies' : 'A baby'} hatched!`, n.x); }
    for (const b of [...this.bodies]) {
      b.rot += dt; if (b.meat > 0) { b.meat -= dt * .008; if (b.meat <= 0) { b.meat = 0; b.rot = 0; b.img.destroy(); b.img = this.sprite('ribs', .5, 1); this.actors.add(b.img); const i = Math.floor(b.x / CELL); for (const d of [-1, 0, 1]) { const p = this.plants[(i + d + CELLS) % CELLS]; if (p.soil) p.alive = true; } } }
      else if (b.rot > 60) { b.img.destroy(); this.bodies.splice(this.bodies.indexOf(b), 1); }
    }
    if ((this.arrive = (this.arrive ?? 20) - dt) < 0) { this.arrive = 20; for (const k of ['trike', 'rex', 'ptero']) if (this.count(k) < (k === 'rex' ? 1 : 3)) { this.addAnimal(k, this.me.x + RING / 2 + (rand() - .5) * 1500, .22); break; } } // newcomers keep a species going
  }

  think(a, dt) {
    const k = a.k, s = this.size(a), adult = a.age > .2, me = this.me; let go = 0; a.nod = lerp(a.nod, 0, Math.min(1, dt * 3));
    a.age += dt / a.life; a.wait -= dt; a.timer -= dt; a.bite -= dt; a.hurt = Math.max(0, a.hurt - dt);
    a.food -= dt / (k.eats === 'meat' ? 190 : 120); a.water -= dt / (k.flies ? 1e9 : 110);
    if (a.food < 0 || a.water < 0) { a.hp -= dt / 25; a.food = Math.max(0, a.food); a.water = Math.max(0, a.water); } else if (!a.hurt) a.hp = Math.min(1, a.hp + dt / 30);
    if (a.age > 1) return this.die(a, 'age'); if (a.hp <= 0) return this.die(a, 'need');
    const to = x => { const g = gap(a.x, x); go = Math.sign(g); return Math.abs(g); };
    if (a.timer < 0) { a.timer = 2 + rand() * 5; a.wander = rand() < .6 ? (rand() < .5 ? -1 : 1) : 0; }

    if (k.flies) {
      if (a.food < .5) a.state = 'fish'; if (a.food > .9) a.state = 'roam';
      let aim = -a.alt; go = a.dir;
      if (a.state === 'fish') { const f = a.catch ||= this.fish[Math.floor(rand() * this.fish.length)], d = to(f.x); if (d < 260) aim = -20 - d * .4; if (d < 34 && a.y > -70) { a.food = Math.min(1, a.food + .5); this.newFish(f); a.catch = null; } }
      else if (a.mother && !a.mother.gone && !adult) { if (to(a.mother.x) < 70) go = a.dir; aim = Math.min(-40, a.mother.y - 30); }
      else if (rand() < dt * .08) go = -a.dir;
      a.vx = lerp(a.vx, go * k.walk * .55, Math.min(1, dt * 2)); a.y += clamp(aim - a.y, -90, 90) * dt * 1.4 + Math.sin(this.clock * 2 + a.full * 50) * dt * 12;
    } else {
      const foe = k.eats === 'plants' ? [me, ...this.animals].find(o => o !== a && o.kind === 'rex' && (o === me ? Math.abs(me.vx) > 150 : o.state === 'hunt') && Math.abs(gap(a.x, o.x)) < 230) || (a.hurt && !a.foe?.gone && a.foe) : null;
      let v = k.walk * .45; const hunter = k.eats === 'meat';
      if (foe) { go = -Math.sign(gap(a.x, foe.x)) || 1; v = k.walk * .92; a.state = 'flee'; }
      else if (a.water < .4 || a.state === 'drink' && a.water < .97) {
        let best = null, q = 1e9; for (const [x, w] of POOLS) for (const e of [x - 22, x + w + 22]) { const d = Math.abs(gap(a.x, e)); if (d < q) { q = d; best = [e, e < x ? 1 : -1]; } }
        a.state = 'drink'; if (to(best[0]) < 26) { go = 0; a.dir = best[1]; a.water += dt * .2; a.nod = 1; } else v = k.walk * .6;
      } else if (a.mother && !a.mother.gone && !adult) { a.state = 'follow'; if (to(a.mother.x) < 85) go = 0; else v = Math.max(k.walk * .5, Math.abs(a.mother.vx) * 1.05); a.food = Math.max(a.food, .5); }
      else if (a.food < .55 || a.state === 'eat' && a.food < .95) {
        if (hunter) {
          const by = (l, f) => l.filter(f).sort((p, q) => Math.abs(gap(a.x, p.x)) - Math.abs(gap(a.x, q.x)))[0], b = by(this.bodies, b => b.meat > 0 && Math.abs(gap(a.x, b.x)) < 1500);
          if (b) { a.state = 'eat'; if (to(b.x) < 85) { go = 0; b.meat -= dt * .1; a.food += dt * .14; a.nod = 1; } }
          else { const p = by(this.animals, o => o.kind === 'trike'); a.state = 'hunt'; if (p) { const d = to(p.x); v = d < 420 ? k.walk * 1.02 : k.walk * .6; if (d < 80 && a.bite < 0) { a.bite = 1.1; this.hit(p, .55, a); } } }
        } else {
          a.state = 'eat'; if (!a.goal || a.goal.size < .15) { let q = 1e9; a.goal = null; for (const p of this.plants) if (p.size > .45) { const d = Math.abs(gap(a.x, p.x)) + rand() * 120; if (d < q) { q = d; a.goal = p; } } }
          if (a.goal && to(a.goal.x) < 52) { go = 0; a.dir = Math.sign(gap(a.x, a.goal.x)) || 1; a.goal.size -= dt * .22; a.food += dt * .13; a.nod = 1; if (a.goal.size < .12) a.goal.alive = false; }
        }
      } else {
        a.state = 'roam'; const night = this.dark > .75; go = night ? 0 : a.wander || 0; a.asleep = night;
        if (!night && a.wait < 0 && adult && a.age < .9 && a.food > .5) { a.wait = 70 + rand() * 60; if (this.count(a.kind) + this.nests.length < k.cap && this.animals.some(o => o !== a && o.kind === a.kind && o.age > .2) && !pool(a.x)) this.layNest(a, a.kind === 'trike' ? 2 : 1); }
      }
      if (a.state !== 'roam') a.asleep = false;
      a.food = Math.min(1, a.food); a.water = Math.min(1, a.water);
      a.vx = lerp(a.vx, go * v * lerp(.8, 1, s), Math.min(1, dt * 5));
      const ahead = STEPS.find(([x, , w]) => { const g = gap(a.x, x) * Math.sign(a.vx || 1); return g > 0 && g < w + 58; }); // hop over logs and rocks
      if (ahead && Math.abs(a.vx) > 25 && a.floor) { a.vy = -560; a.vx = Math.sign(a.vx) * Math.max(150, Math.abs(a.vx)); a.leap = .5; }
      if ((a.leap = (a.leap || 0) - dt) > 0) a.vx = Math.sign(a.vx) * Math.max(150, Math.abs(a.vx));
      this.fallTo(a, dt);
    }
    if (Math.abs(a.vx) > 12) a.dir = Math.sign(a.vx);
    a.x = mod(a.x + a.vx * dt); a.phase += Math.abs(a.vx) * dt / 26 / Math.max(.5, s) + (k.flies ? dt * 7 : 0);
  }

  fallTo(a, dt) {
    a.vy = (a.vy || 0) + 2400 * dt; a.y += a.vy * dt; const top = this.standOn(a.x, a.y - a.vy * dt, a.k.half);
    if (a.y >= top) { a.y = top; a.vy = 0; a.floor = true; } else a.floor = false;
  }

  player(dt) {
    const m = this.me, k = m.k, K = this.keys; let go = (K.right ? 1 : 0) - (K.left ? 1 : 0); const weak = !m.food || !m.water;
    m.food = Math.max(0, m.food - dt / 200); m.water = Math.max(0, m.water - dt / 170); m.laid = Math.max(0, (m.laid || 0) - dt); m.bite -= dt; m.buffer = (m.buffer || 0) - dt; m.flap = Math.max(0, (m.flap || 0) - dt * 2.5);
    if (K.act) this.act(false);
    m.busy = (m.busy || 0) - dt; m.nod = lerp(m.nod, m.busy > 0 ? 1 : 0, Math.min(1, dt * 9));
    if (m.busy > 0 && m.using) {
      go = 0; const u = m.using; if ((m.beat = (m.beat || 0) - dt) < 0) { m.beat = .4; u.t === 'Drink' ? sound.gulp() : sound.munch(); }
      if (u.t === 'Drink') m.water = Math.min(1, m.water + dt * .32);
      else if (u.b) { u.b.meat -= dt * .22; m.food = Math.min(1, m.food + dt * .28); }
      else if (u.p) { u.p.size -= dt * .3; m.food = Math.min(1, m.food + dt * .25); if (u.p.size < .12) u.p.alive = false; }
    }
    if (go) m.dir = go;
    m.vx = lerp(m.vx, go * k.walk * (weak ? .6 : 1) * (pool(m.x) && m.y > 0 ? .65 : 1), Math.min(1, dt * 9)); if (Math.abs(m.vx) < 3) m.vx = 0;
    const nx = mod(m.x + m.vx * dt); let wall = false;
    for (const [x, , w, h] of STEPS) if (Math.abs(gap(nx, x)) < w + k.half * .35 && Math.abs(gap(nx, x)) < Math.abs(gap(m.x, x)) && m.y > -h + 12) wall = true;
    if (!wall) m.x = nx; else m.vx = 0;
    if (k.flies) {
      m.vy = Math.min(m.vy + 900 * dt, 230); m.y += m.vy * dt; const top = this.standOn(m.x, m.y - m.vy * dt, k.half) - (pool(m.x) ? 26 : 0);
      if (m.y >= top) { m.y = top; m.vy = 0; m.floor = true; } else m.floor = false;
      const roof = Math.max(-(this.H - this.floor) + 90, -620); if (m.y < roof) { m.y = roof; m.vy = Math.max(0, m.vy); }
    } else {
      const was = m.floor; this.fallTo(m, dt); m.late = m.floor ? .09 : (m.late || 0) - dt; if (m.floor && m.buffer > 0) { m.buffer = 0; this.jump(); } if (m.floor && !was) sound.step(.2);
    }
    m.phase += Math.abs(m.vx) * dt / 27 + (k.flies && !m.floor ? dt * (4 + m.flap * 16) : 0);
    for (const t of this.trees) if (t.ripe >= 1 && !t.fall && t.hx !== undefined && Math.abs(gap(m.x, t.hx)) < 58 && t.hy > m.y - k.tall - 24 && t.hy < m.y) { t.ripe = 0; m.food = Math.min(1, m.food + .2); sound.egg(); this.say('Sweet fruit!', 1.5); } // jump for it
  }

  // ---------- Frame ----------
  update(_, ms) {
    const dt = Math.min(ms / 1000, .04); if (!this.me) return;
    const total = dt * (this.on ? this.pace : 1), n = Math.ceil(total / .04); for (let i = 0; i < n; i++) this.live(total / n);
    if (this.on) this.player(dt); else this.me.vx = 0;
    const m = this.me; this.look = lerp(this.look ?? m.dir, this.on ? m.dir : 0, Math.min(1, dt * 1.8));
    const goal = m.x - this.W / 2 + this.look * this.W * .13; this.cam = mod(this.cam + gap(this.cam, goal) * (this.started ? Math.min(1, dt * 7) : 1)); this.started = true;
    this.draw(dt);
    if ((this.toastT -= dt) < 0) $('toast').classList.remove('on');
    if (this.on) { sound.ambience(dt, 1 - this.dark); sound.rain(this.wet); } else sound.rain(0);
    if ((this.hud -= dt) < 0) { this.hud = .12; this.showHud(); }
  }

  // Screen x of a ring position; far things are hidden.
  put(img, x, y, margin = 140) { const s = gap(this.cam + this.W / 2, x) + this.W / 2; img.visible = s > -margin && s < this.W + margin; if (img.visible) img.setPosition(s, y); return img.visible; }

  drawAnimal(a) {
    if (!this.put(a.img, a.x, a.y + 4)) return; const k = a.k, s = this.size(a), f = Math.floor(a.phase);
    let tex = k.flies ? 'ptero' + [0, 1, 2, 1][f % 4] : a.kind === 'trike' ? 'trike' + f % 2 : a.bite > .6 || a === this.me && a.bite > 0 ? 'rage' + (f % 6) : !a.floor ? 'air' : a.nod > .4 ? 'duck' + (a.nod > .4 && Math.floor(this.clock * 3) % 2 ? 1 : 0) : 'run' + (Math.abs(a.vx) > 8 ? f % 6 : 0);
    if (a.img.texture.key !== tex) a.img.setTexture(tex);
    const flip = a.dir !== k.face; a.img.setFlipX(flip).setOrigin(flip ? 1 - k.ox : k.ox, k.oy);
    const dip = a.nod * (a.kind === 'trike' ? 13 + Math.sin(this.clock * 9) * 2.5 : a.kind === 'rex' ? 9 : 14), fly = k.flies && a === this.me ? clamp(a.vy / 14, -20, 16) : 0;
    a.img.setAngle(a.dir * (dip + fly)).setScale(s / R, s / R * (a.asleep ? .82 + Math.sin(this.clock * 1.6 + a.full * 9) * .02 : 1));
    a.img.setAlpha(a.hurt > 2.6 ? .55 : 1);
    if (a !== this.me && a.kind === 'rex') a.img.setTint(0xb9c7a0); else if (a !== this.me && a.age > .8) a.img.setTint(0xc9c9c9); else a.img.clearTint();
  }

  draw(dt) {
    const W = this.W, roll = (s, f) => { s.tilePositionX = ((this.ride || 0) * f * R) % (TILE * R); };
    const d = this.prev === undefined ? 0 : gap(this.prev, this.cam); this.prev = this.cam; this.ride = (this.ride || 0) + d;
    roll(this.far, .12); roll(this.mid, .35); roll(this.near, .7); roll(this.ground, 1); roll(this.canopy, .4);
    const up = Math.sin((this.day - .1) * Math.PI * 2), dark = this.dark = clamp(.5 - up * 1.6, 0, 1), mix = (a, b, t) => Math.round(a + (b - a) * t);
    this.sun.setPosition(W * .3, -Math.min(this.H * .55, 330) - up * 40); this.volcano.setX(W * .72 - (this.ride * .02) % 60);
    this.neck.setX(((900 - this.ride * .2) % (W + 900) + W + 900) % (W + 900) - 300);
    for (const p of this.pools) this.put(p.img, p.x, 6, 420);
    for (const s of this.steps) this.put(s.img, s.x, 5);
    for (const p of this.plants) if (p.size > .04) { if (this.put(p.img, p.x, 5)) p.img.setScale(p.size * (.8 + (p.x * 7 % 10) / 25) / R).setAngle(Math.sin(this.clock * 1.5 + p.x) * 2); } else p.img.visible = false;
    for (const t of this.trees) {
      const s = .12 + .88 * Math.sqrt(clamp(t.age / (t.life * .4), 0, 1)), show = this.put(t.img, t.x, 6, 240); t.hx = mod(t.x + 30 * s); t.hy = -164 * s;
      if (show) t.img.setScale(s / R).setAngle(t.fall ? Math.min(1, t.fall * .7) ** 2 * 86 : Math.sin(this.clock + t.x) * .8).setAlpha(t.fall > 9 ? 1 - (t.fall - 9) / 5 : 1);
      t.fruit.visible = show && !t.fall && t.ripe > .3 && this.put(t.fruit, t.hx, t.hy); if (t.fruit.visible) t.fruit.setScale(t.ripe * 1.15 / R);
    }
    for (const f of this.fish) if (this.put(f.img, f.x, f.y)) f.img.setFlipX(f.v < 0).setAngle(f.t > 0 ? Math.sign(f.v) * (f.t - .5) * 100 : 0).setAlpha(f.t > 0 ? 1 : .55);
    for (const x of this.nests) this.put(x.img, x.x, 6);
    for (const b of this.bodies) if (this.put(b.img, b.x, b.meat > 0 ? -2 : 8)) { if (b.meat > 0) b.img.setFlipY(true).setAngle(0).setOrigin(.5, 1).setAlpha(1).setScale(b.scale / R, b.scale / R * lerp(.35, .8, b.meat / b.meat0)).setTint(0xb0a090); else b.img.setScale(b.scale / R).setAlpha(clamp((60 - b.rot) / 10, 0, 1)); }
    for (const a of this.animals) this.drawAnimal(a); this.drawAnimal(this.me); this.actors.bringToTop(this.me.img);
    const w = this.wet, tone = (day, nite, rain) => mix(mix(day, nite, dark), mix(day, nite, dark) * rain, w); this.night.setFillStyle(Phaser.Display.Color.GetColor(tone(255, 118, .74), tone(255, 138, .82), tone(255, 205, .9)));
    const g = this.rainFx.clear(); if (w > .05) { g.lineStyle(1.6, 0xdff2f5, .45 * w); for (let i = 0; i < 70; i++) { const x = (i * 97.3 + this.clock * 40) % W, y = (i * 53.7 + this.time.now * (.75 + i % 3 * .1)) % this.H; g.lineBetween(x, y, x - 4, y + 19); } }
  }

  showHud() {
    const m = this.me, put = (id, v) => { if ($(id).textContent !== v) $(id).textContent = v; }, o = this.option();
    put('who', m.k.name); put('doing', !m.food ? 'Weak from hunger' : !m.water ? 'Weak from thirst' : m.busy > 0 ? (m.using.t === 'Drink' ? 'Drinking' : 'Eating') : m.food < .25 ? 'Hungry' : m.water < .25 ? 'Thirsty' : 'Feeling well');
    for (const id of ['food', 'water']) { $(id).firstElementChild.style.width = m[id] * 100 + '%'; $(id).classList.toggle('low', m[id] < .25); }
    if (!this.keys.act) $('act').hidden = !o; if (o) put('act', o.t); $('nest').hidden = !this.canNest();
  }
}

const sound = new Sound(store.get('muted') === '1');
if (!window.Phaser) { $('lead').textContent = 'The game engine could not load. Check your internet connection and reload.'; $('go').hidden = true; }
else {
  const size = () => { const d = Math.min(devicePixelRatio || 1, 2); return [Math.max(1, Math.round(innerWidth * d)), Math.max(1, Math.round(innerHeight * d))]; }, [width, height] = size();
  window.dino2d = new Phaser.Game({ type: Phaser.AUTO, parent: 'game', width, height, backgroundColor: '#2b8078', banner: false, scale: { mode: Phaser.Scale.NONE }, audio: { noAudio: true }, input: { keyboard: false, mouse: false, touch: false }, scene: Jungle });
  addEventListener('resize', () => window.dino2d.scale.resize(...size()));
}
