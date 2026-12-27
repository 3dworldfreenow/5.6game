// Pip's ABC: a touch game for very small children. Nothing can go wrong in it: every touch gives a sound,
// a wrong picture just says its own name, and the game asks again by itself.
import * as THREE from 'three';
import { clamp, heightAt, lerp } from './terrain.js';
import { readNames } from './names.js';
import { ENGLISH, FAMILY, LINES, WORDS } from './words.js';
import { sticker } from './stickers.js';

const $ = id => document.getElementById(id), STOP = Symbol('stop'), pick = a => a[Math.floor(Math.random() * a.length)];
const mix = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const CALLS = /^(hello|good\d|try|party|together|done|find|walk|collect|family)$/; // lines in which Pip calls the child by name
const RING = 12; // the walk goes round the meadow

export class Abc {
  constructor(world, store) {
    Object.assign(this, { world, store, set: world.story, run: 0, things: [], round: 0, clock: 0, waits: [], have: new Set(store.get('abc', [])), pics: {}, clips: {} });
    this.names = readNames(store); this.kid = this.names.kid; this.family = FAMILY.filter(f => !this.names.hide.includes(f.id));
    this.voices = fetch('voice/list.json').then(r => r.ok ? r.json() : []).catch(() => []).then(l => this.files = new Set(l)); this.files = new Set();
    this.ready = Promise.all([...WORDS, ...this.family].map(async w => { const cv = await sticker(w.id), map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; this.pics[w.id] = { cv, map, url: cv.toDataURL() }; }));
    const s = document.createElement('canvas'); s.width = s.height = 64; const x = s.getContext('2d'); x.fillStyle = '#fff'; x.translate(32, 32); x.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 12 : 29; x.lineTo(Math.sin(i * .628) * r, -Math.cos(i * .628) * r); } x.fill(); this.star = new THREE.CanvasTexture(s);
    this.buttons();
  }

  // ---------- Open, close ----------
  async start() {
    const w = this.world, s = this.set; s.open(); w.mode = 'abc'; s.stage = s.stages.vale; s.paused = false; s.rain = 0; s.clock ||= 0; s.lamp.intensity = 0; w.sky.time = .4;
    w.sky.shared.uMow.value.set(s.stage.x, s.stage.z, s.stage.mow); document.body.classList.add('abc');
    this.place(0); const [x, z] = this.local(0, -2.2);
    s.put('pip', [x, z, this.face, { size: .4, v: 3.4 }]); const [a, b] = this.local(-3.4, 1.6), [c, d] = this.local(3.6, 1.8);
    s.put('tuk', [a, b, this.face - 25, { size: .36, v: 3.2 }]); s.put('kee', [c, d, this.face + 25, { size: .56, v: 3.6 }]);
    this.camAt = null; await Promise.all([this.ready, this.voices]); if (w.mode !== 'abc') return; $('iconWalk').src = this.pics.a.url; $('iconBook').src = this.pics.d.url; $('iconFamily').src = this.pics.mummy.url; $('kidTitle').textContent = this.kid ? this.kid.show + '’s ABC' : 'Pip’s ABC'; this.home(true);
  }
  leave() { this.halt(); this.clear(); this.world.fullscreen?.(false); document.body.classList.remove('abc'); this.set.close(); }
  halt() { this.run++; for (const w of this.waits.splice(0)) w(STOP); this.quiet(); this.want = null; }
  show(id) { for (const k of ['kidHome', 'kidBook']) $(k).hidden = k !== id; $('kidBack').hidden = id === 'kidHome'; $('kidQuit').hidden = id !== 'kidHome'; $('kidCard').hidden = !!id; $('kidCard').textContent = ''; $('kidDots').textContent = ''; }
  home(hello) { this.halt(); this.clear(); this.show('kidHome'); $('kidMute').textContent = this.world.sound.muted ? 'Sound off' : 'Sound on'; $('kidCount').textContent = this.have.size || ''; this.go(async () => { await this.rest(.6); await this.say('hello'); }, !hello); }
  book() {
    this.halt(); this.clear(); this.show('kidBook'); const g = $('kidGrid'); g.textContent = '';
    for (const w of [...WORDS, ...this.family]) { const b = document.createElement('button'), i = new Image(), t = document.createElement('span'); i.src = this.pics[w.id].url; i.alt = w.word; t.textContent = w.letter || this.names[w.id]?.show || w.word; if (!w.letter) t.className = 'who'; b.append(i, t); if (!this.have.has(w.id)) b.className = 'todo'; b.onclick = () => { this.pop(); b.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(1.18) rotate(4deg)' }, { transform: 'scale(1)' }], 420); this.halt(); this.go(() => this.say(w.id + '-name')); }; g.append(b); }
    this.go(() => this.say('stickers'));
  }

  // ---------- Small steps that can be stopped at any time ----------
  go(f, skip) { if (skip) return; const id = this.run; f().catch(x => { if (x !== STOP) console.error(x); }); return id; }
  hold(make) { return new Promise((ok, no) => { const id = this.run, end = v => { this.waits.splice(this.waits.indexOf(end) >>> 0, 1); v === STOP || id !== this.run ? no(STOP) : ok(v); }; this.waits.push(end); make(end); }); }
  rest(sec) { return this.hold(end => { this.timers ||= []; this.timers.push({ t: sec, end }); }); }

  // A recorded voice if there is one in the voice folder, or else the phone's own voice.
  async say(id) {
    const kid = CALLS.test(id) && this.kid; if (!kid) return this.speak(id, LINES[id], ENGLISH[id]);
    if (!this.files.has(id)) return this.speak(id, `${kid.speak}! ${LINES[id]}`, `${kid.show}! ${ENGLISH[id]}`);
    await this.speak('kid', kid.speak + '!', kid.show + '!'); return this.speak(id, LINES[id], ENGLISH[id]);
  }
  async speak(id, text, english) {
    this.quiet(); const S = this.world.sound, turn = this.turn = {}; if (S.muted) return this.rest(.5 + text.length * .05);
    if (this.files.has(id) && S.ctx) try {
      const clip = this.clips[id] ||= await fetch(`voice/${id}.mp3`).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(b => S.ctx.decodeAudioData(b)); if (turn !== this.turn) throw STOP;
      return await this.hold(end => { const n = this.node = S.ctx.createBufferSource(); n.buffer = clip; n.connect(S.out); n.onended = end; n.start(); this.timers.push({ t: clip.duration + .6, end }); });
    } catch (x) { if (x === STOP) throw x; this.files.delete(id); }
    const y = window.speechSynthesis; if (!y) return this.rest(1 + text.length * .07);
    return this.hold(end => {
      const every = y.getVoices(), hindi = every.filter(v => /^hi/i.test(v.lang)), mix = hindi.length || !every.length, u = new SpeechSynthesisUtterance(mix ? text : english);
      const all = mix ? hindi : every.filter(v => /^en/i.test(v.lang)), v = all.find(v => /natural|premium|enhanced/i.test(v.name)) || all.find(v => /Samantha|Google UK English Female|Google US|Karen|Lekha|Google हिन्दी|Female/i.test(v.name)) || all.find(v => v.default) || all[0];
      if (v) { u.voice = v; u.lang = v.lang; } else u.lang = mix ? 'hi-IN' : 'en-US'; u.pitch = 1.3; u.rate = .82; u.onend = () => end(); this.utter = u; y.speak(u);
      (this.timers ||= []).push({ t: 2.2 + text.length * .085, end }); // some phones never say that they finished
    });
  }
  quiet() { this.turn = null; this.timers = []; try { if (this.node) { this.node.onended = null; this.node.stop(); } } catch { /* already over */ } this.node = null; if (this.utter) { this.utter.onend = null; this.utter = null; window.speechSynthesis?.cancel(); } }
  pop() { const S = this.world.sound; if (S.ctx) S.tone(520, 980, .12, 'sine', .16); }

  // ---------- Places on the walk ----------
  place(n) { this.round = n; this.ang = n * .62; this.face = this.ang * 180 / Math.PI + 180; }
  local(u, w) { const s = Math.sin(this.ang), c = Math.cos(this.ang), r = RING + w; return [s * r + c * u, c * r - s * u]; }
  point(u, y, w) { const [x, z] = this.set.at(...this.local(u, w)), [a, b] = this.set.at(...this.local(0, 0)); return new THREE.Vector3(x, heightAt(a, b) + y, z); }
  async walk() { // on to the next place, the friends run along
    this.clear(); this.place(this.round + 1); const C = this.set.cast;
    for (const [n, u, w, turn, v] of [['pip', 0, -2.2, 0, 4], ['tuk', -3.4, 1.6, -25, 3.8], ['kee', 3.6, 1.8, 25, 4.4]]) { const a = C[n]; a.path = [this.set.at(...this.local(u, w))]; a.v = v; a.o.face = this.face + turn; }
    await this.rest(2.3);
  }

  // ---------- Pictures ----------
  add(id, u, y, size, w = 0) {
    const m = new THREE.SpriteMaterial({ map: this.pics[id].map, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }), o = new THREE.Sprite(m); o.renderOrder = 5; o.scale.setScalar(.001);
    const t = { id, o, home: this.point(u, y, w), size, age: -this.things.length * .16, seed: Math.random() * 6 }; o.position.copy(t.home); this.world.scene.add(o); this.things.push(t); return t;
  }
  clear() { for (const t of this.things.splice(0)) { this.world.scene.remove(t.o); t.o.material.dispose(); } }
  // Waits for a touch on one picture. After a while it asks again and the right picture waves.
  tapped(ask, good) { this.want = { ask, good, idle: 0 }; return this.hold(end => { this.want.end = t => { this.want = null; end(t); }; }); }
  touch(px, py) {
    if ($('kidHome').hidden === false || $('kidBook').hidden === false) return;
    const cam = this.world.camera, v = new THREE.Vector3(), tall = innerHeight / (2 * Math.tan(cam.fov * Math.PI / 360)); let best = null, q = 1;
    for (const t of this.things) { if (t.fly || t.age < .2) continue; v.copy(t.o.position); const d = v.distanceTo(cam.position); v.project(cam); const r = Math.max(48, t.size * tall / d * .62), k = Math.hypot((v.x + 1) / 2 * innerWidth - px, (1 - v.y) / 2 * innerHeight - py) / r; if (k < q) { q = k; best = t; } }
    if (best && this.want) { this.want.end(best); return; }
    if (best) { best.wave = .8; this.pop(); return; }
    for (const n of ['pip', 'tuk', 'kee']) { const a = this.set.cast[n]; v.copy(a.pos); v.y += a.height * .5; const d = v.distanceTo(cam.position); v.project(cam); if (Math.hypot((v.x + 1) / 2 * innerWidth - px, (1 - v.y) / 2 * innerHeight - py) < Math.max(44, tall / d * a.height * .7)) { this.set.cue('peep', n); this.hop(a); return; } }
    this.pop(); const ray = new THREE.Vector3(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2, .5).unproject(cam).sub(cam.position).normalize(); this.burst(cam.position.clone().addScaledVector(ray, 6), 4, .3);
  }
  hop(a) { a.jump = .6; }
  burst(at, n = 14, size = .5) { for (let i = 0; i < n; i++) { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.star, color: pick(['#ffd23f', '#ff5f8f', '#4fc3f7', '#8bd450', '#fff']), transparent: true, depthTest: false, fog: false, toneMapped: false })); o.renderOrder = 6; o.position.copy(at); o.scale.setScalar(size); const a = Math.random() * 6.283, s = 1.5 + Math.random() * 3; this.world.scene.add(o); (this.stars ||= []).push({ o, t: 1, v: new THREE.Vector3(Math.cos(a) * s * this.right.x, Math.sin(a) * s + 1.5, Math.cos(a) * s * this.right.z) }); } }
  async catch(t) { // the picture jumps to Pip
    const pip = this.set.cast.pip; this.set.world.sound.egg(); this.burst(t.o.position); t.fly = .001; t.from = t.o.position.clone(); const u = pip.pos.distanceTo(t.home) > 3 ? .3 : 0; if (u) this.hop(pip);
    for (const n of ['pip', 'tuk', 'kee']) this.hop(this.set.cast[n]); pip.call = 1; this.have.add(t.id); this.store.set('abc', [...this.have]);
  }
  card(w) { const c = $('kidCard'); c.textContent = ''; const b = document.createElement('b'), s = document.createElement('span'); b.textContent = w.letter + w.letter.toLowerCase(); c.classList.toggle('who', !w.letter); s.textContent = w.word; const h = document.createElement('em'); h.lang = 'hi'; h.textContent = w.hindi; c.append(b, s, h); c.classList.remove('in'); void c.offsetWidth; c.classList.add('in'); }
  dots(n, of) { $('kidDots').innerHTML = Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join(''); }

  // ---------- The three games ----------
  play(kind) {
    this.halt(); this.clear(); this.show(null);
    this.go(async () => {
      await this.say({ walk: 'walk', find: 'find', collect: 'collect', family: 'family' }[kind]);
      if (kind === 'family') for (;;) {
        const met = []; for (const f of this.family) { await this.meet(f); met.push(f); if (met.length % 2 === 0) await this.find(pick(met.slice(-2)), this.family); }
        await this.party('together', this.family);
      }
      if (kind === 'walk') {
        let i = this.store.get('abcAt', 0) % WORDS.length;
        for (;; i++) {
          if (i === WORDS.length) { await this.party('done'); i = 0; }
          this.store.set('abcAt', i); await this.learn(WORDS[i]); await this.mine(WORDS[i]);
          if (i % 3 === 2) { this.store.set('abcAt', (i + 1) % WORDS.length); await this.find(pick(WORDS.slice(i - 2, i + 1)), WORDS.slice(i - 2, i + 1)); }
          if (i % 6 === 5) await this.collect(pick(WORDS.slice(i - 5, i + 1)));
          if (i % 9 === 8) await this.party('party');
        }
      }
      let bag = []; for (let n = 1; ; n++) { if (!bag.length) bag = mix(WORDS); const w = bag.pop(); await (kind === 'find' ? this.find(w) : this.collect(w)); if (n % 5 === 0) await this.party('party'); }
    });
  }
  async learn(w) {
    await this.walk(); this.card(w); this.add(w.id, 0, 3.1, 2.9); await this.rest(.3); await Promise.race([this.say(w.id + '-learn').then(() => null), this.tapped(w.id + '-learn', w.id)]).then(async t => { if (!t && this.want) t = await this.hold(end => { const go = this.want.end; this.want.end = x => { go(x); end(x); }; }); });
    this.quiet(); const t = this.things[0]; await this.catch(t); await this.say(w.id + '-yay'); await this.rest(.4);
  }
  async meet(f) { const n = this.names[f.id]; await this.learn(n ? { ...f, word: n.show, hindi: f.hindi } : f); if (n) await this.speak('my-' + f.id, `${f.hindi} का नाम ${n.speak} है!`, `${f.word}'s name is ${n.show}!`); }
  // The letter that the child's own name starts with gets something extra.
  async mine(w) {
    const k = this.kid; if (!k || k.show[0].toUpperCase() !== w.letter) return;
    this.card({ letter: w.letter, word: k.show, hindi: k.speak }); this.burst(this.point(0, 3, 0), 24, .6); for (const n of ['pip', 'tuk', 'kee']) this.hop(this.set.cast[n]);
    await this.speak('my-letter', `और ${w.letter} for ${k.speak}! यह आपका अपना letter है!`, `And ${w.letter} is for ${k.show}! This is your letter!`); await this.rest(.6);
  }
  others(w, n, from) { return mix((from || WORDS).filter(o => o !== w)).slice(0, n); }
  async find(w, from) {
    await this.walk(); this.card(w); const wide = this.world.camera.aspect > 1, all = mix([w, ...this.others(w, 2, from)]);
    all.forEach((o, i) => this.add(o.id, wide ? this.beside(i / 2) : (i - 1) * 2.15, wide ? 3 : i === 1 ? 4.5 : 2.7, wide ? 2.3 : 2.1)); await this.rest(.4);
    let ask = w.id + '-find'; this.go(() => this.say(ask));
    for (;;) { const t = await this.tapped(ask, w.id); if (t.id === w.id) { this.quiet(); await this.catch(t); break; } this.pop(); t.wave = 1; await this.say(t.id + '-name'); this.go(() => this.say(ask)); }
    await this.say('good' + (1 + Math.floor(Math.random() * 4))); await this.rest(.3);
  }
  async collect(w) {
    await this.walk(); this.card(w); this.dots(0, 3); const wide = this.world.camera.aspect > 1, ids = mix([w, w, w, ...this.others(w, 2)]);
    const spots = wide ? [2.3, 3.7, 2.6, 3.8, 2.4].map((y, i) => [this.beside(i / 4), y]) : [[-2.1, 2.5], [2.1, 2.6], [0, 3.9], [-2, 5.3], [2, 5.4]];
    ids.forEach((o, i) => this.add(o.id, ...spots[i], wide ? 1.85 : 1.8)); await this.rest(.6); const ask = w.id + '-collect'; this.go(() => this.say(ask));
    for (let n = 0; n < 3;) { const t = await this.tapped(ask, w.id); if (t.id === w.id) { this.quiet(); this.catch(t); this.dots(++n, 3); await this.say(['one', 'two', 'three'][n - 1]); } else { t.wave = 1; this.pop(); await this.say(t.id + '-name'); this.go(() => this.say(ask)); } }
    await this.say('good' + (1 + Math.floor(Math.random() * 4))); $('kidDots').textContent = ''; await this.rest(.3);
  }
  beside(k) { const c = this.world.camera, half = Math.tan(c.fov * Math.PI / 360) * c.aspect * 9.2; return half * lerp(-.22, .82, k); } // right of the big letter
  async party(line, who) {
    this.clear(); $('kidCard').textContent = ''; this.dance = 7; const wide = this.world.camera.aspect > 1; (who || mix(WORDS).slice(0, 5)).forEach((w, i, all) => { const row = who && !wide ? Math.floor(i / 4) : 0, n = who && !wide ? Math.min(4, all.length - row * 4) : all.length, k = who && !wide ? i % 4 : i; this.add(w.id, (k - (n - 1) / 2) * (wide ? Math.min(1.9, 13 / n) : who ? 1.5 : 1.05), (who && !wide ? 5.6 - row * 1.45 : 4) + (k % 2) * (who && !wide ? .2 : .8), who ? 1.45 : 1.3); });
    await this.say(line); await this.rest(3.5); this.dance = 0;
  }

  // ---------- Frame ----------
  step(dt) {
    const w = this.world, s = this.set, c = w.camera; this.clock += dt; s.clock = (s.clock || 0) + dt; s.t = 1; w.sky.time = .4;
    for (const t of [...(this.timers || [])]) if ((t.t -= dt) <= 0) { this.timers.splice(this.timers.indexOf(t) >>> 0, 1); t.end(); }
    const [ax, az] = s.at(...this.local(0, -9.2)), aim = this.point(0, c.aspect > 1 ? 2.15 : 2.5, 0), y = Math.max(aim.y + .1, heightAt(ax, az) + 1.2);
    this.camAt ||= { p: new THREE.Vector3(ax, y, az), l: aim.clone() }; const k = 1 - Math.exp(-dt * 1.9); this.camAt.p.lerp(new THREE.Vector3(ax, y, az), k); this.camAt.l.lerp(aim, k);
    c.position.copy(this.camAt.p); c.position.y = Math.max(c.position.y, heightAt(c.position.x, c.position.z) + 1); c.lookAt(this.camAt.l);
    const f = 2 * Math.atan(Math.tan(.4) * clamp(1.5 / c.aspect, 1, 2)) * 180 / Math.PI; if (Math.abs(f - c.fov) > .01) { c.fov = f; c.updateProjectionMatrix(); }
    this.right = new THREE.Vector3(1, 0, 0).applyQuaternion(c.quaternion); w.sky.shared.uSee.value.set(5, 4); w.renderer.toneMappingExposure = 1.1; s.near = this.camAt.l;
    for (const a of s.live()) {
      s.animate(a, dt); if (this.dance > 0 && !a.speed) { a.jump = a.jump > 0 ? a.jump : .5; a.yaw += Math.sin(this.clock * 5 + a.radius * 9) * dt * 2; }
      if (a.jump > 0) { a.jump -= dt; a.pos.y += Math.sin(clamp(a.jump / .6, 0, 1) * Math.PI) * .55; }
    }
    if (this.want && (this.want.idle += dt) > 8.5) { this.want.idle = 0; const ask = this.want.ask; this.go(() => this.say(ask)); for (const t of this.things) if (t.id === this.want.good) t.wave = 2.2; }
    const mouth = s.cast.pip.pos.clone(); mouth.y += 1;
    for (const t of [...this.things]) {
      t.age += dt; t.wave = Math.max(0, (t.wave || 0) - dt); let g = clamp(t.age / .45, 0, 1); g = g <= 0 ? .001 : 1 + 2.2 * (g - 1) ** 3 + 1.2 * (g - 1) ** 2; // pops in with a bounce
      if (t.fly) { t.fly += dt * 1.25; const u = clamp(t.fly - .15, 0, 1); t.o.position.lerpVectors(t.from, mouth, u * u); t.o.position.y += Math.sin(u * Math.PI) * 1.2; t.o.scale.setScalar(t.size * lerp(1.2, .15, u)); t.o.material.rotation = u * 5; if (u >= 1) { w.scene.remove(t.o); this.things.splice(this.things.indexOf(t), 1); this.burst(mouth, 6, .35); } continue; }
      t.o.position.copy(t.home); t.o.position.y += Math.sin(this.clock * 1.7 + t.seed) * .1; t.o.scale.setScalar(t.size * g * (1 + (t.wave ? Math.sin(this.clock * 9) * .09 : 0))); t.o.material.rotation = t.wave ? Math.sin(this.clock * 12) * .2 : Math.sin(this.clock * 1.2 + t.seed) * .05;
    }
    for (const p of [...(this.stars || [])]) { p.t -= dt * 1.1; p.v.y -= dt * 5; p.o.position.addScaledVector(p.v, dt); p.o.material.opacity = clamp(p.t * 2, 0, 1); p.o.material.rotation += dt * 4; if (p.t < 0) { w.scene.remove(p.o); p.o.material.dispose(); this.stars.splice(this.stars.indexOf(p), 1); } }
    s.drift(dt); s.backdrop(dt); s.score.tick('play', !!(this.utter || this.node)); if (s.score.bus) s.score.bus.gain.setTargetAtTime(this.utter || this.node ? .1 : .26, w.sound.ctx.currentTime, .3);
  }

  // ---------- Buttons ----------
  buttons() {
    const on = (id, f) => { $(id).onclick = () => { this.pop(); f(); }; };
    on('kidWalk', () => this.play('walk')); on('kidFind', () => this.play('find')); on('kidCollect', () => this.play('collect')); on('kidFamily', () => this.play('family')); on('kidStickers', () => this.book()); on('kidBack', () => this.home());
    on('kidMute', () => { const S = this.world.sound; S.mute(!S.muted); this.store.set('muted', S.muted); this.world.updateHud(); this.home(); });
    $('kidTouch').addEventListener('pointerdown', e => { e.preventDefault(); this.touch(e.clientX, e.clientY); });
    const q = $('kidQuit'); let t; const off = () => { clearTimeout(t); q.classList.remove('down'); }; // grown-ups hold this button for a moment
    q.addEventListener('pointerdown', () => { q.classList.add('down'); t = setTimeout(() => { off(); this.leave(); }, 1500); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) q.addEventListener(n, off); q.addEventListener('contextmenu', e => e.preventDefault());
    q.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.repeat) this.leave(); });
    document.addEventListener('visibilitychange', () => { if (this.world.mode !== 'abc') return; if (document.hidden) { this.halt(); this.set.score.stop(); } else this.home(); });
  }
  key(e) { if (e.code === 'Escape') $('kidHome').hidden ? this.home() : this.leave(); }
}
