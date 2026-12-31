// Pip's ABC: a touch game for very small children. Nothing can go wrong in it: every touch gives a sound,
// a wrong picture just says its own name, and the game asks again by itself.
import * as THREE from 'three';
import { clamp, heightAt, lerp } from './terrain.js';
import { readNames, saveName } from './names.js';
import { ENGLISH, LINES, WORDS } from './words.js';
import { LIVE, album, basket, frame, glassToLook, hindiFont, sign, stand, text, toy } from './toys.js';
import * as real from './real.js';
import { TRAY, Tray } from './trace.js';

const $ = id => document.getElementById(id), STOP = Symbol('stop'), pick = a => a[Math.floor(Math.random() * a.length)];
const mix = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const CALLS = /^(hello|good\d|try|party|done|find|walk|collect)$/; // lines in which Pip calls the child by name
const AT_HOME = 'abeghijmouwt'; // things that a child can find at home or at the window
const RING = 12; // the walk goes round the meadow

export class Abc {
  constructor(world, store) {
    Object.assign(this, { world, store, set: world.story, run: 0, things: [], round: 0, clock: 0, waits: [], have: new Set(store.get('abc', []).filter(id => WORDS.some(w => w.id === id))), clips: {} });
    this.kid = readNames(store).kid; this.know = store.get('abcKnow', {}); real.setup(world.renderer);
    this.voices = fetch('voice/list.json').then(r => r.ok ? r.json() : []).catch(() => []).then(l => this.files = new Set(l)); this.files = new Set();
    this.ready = Promise.all([document.fonts?.load('60px "Rammetto One"', 'Aa'), document.fonts?.load(`800 60px ${hindiFont}`, 'सेब')].map(p => Promise.race([Promise.resolve(p).catch(() => {}), new Promise(f => setTimeout(f, 2500))]))); this.scenery = [];
    const s = document.createElement('canvas'); s.width = s.height = 64; const x = s.getContext('2d'); x.fillStyle = '#fff'; x.translate(32, 32); x.beginPath(); x.ellipse(0, 0, 13, 28, .5, 0, 7); x.fill(); this.star = new THREE.CanvasTexture(s);
    this.buttons();
  }

  // ---------- Open, close ----------
  async start() {
    const w = this.world, s = this.set; s.open(); w.mode = 'abc'; s.stage = s.stages.vale; s.paused = false; s.rain = 0; s.clock ||= 0; s.lamp.intensity = 0; w.sky.time = .4;
    w.sky.shared.uMow.value.set(s.stage.x, s.stage.z, s.stage.mow); document.body.classList.add('abc');
    this.place(0);
    this.friends((n, x, z, turn, size, v) => s.put(n, [x, z, this.face + turn, { size, v }]), true);
    this.camAt = null; const first = real.load(['a', 'm', 'o', 'basket', 'look']); await Promise.all([this.ready, this.voices, Promise.race([first, new Promise(f => setTimeout(f, 6000))])]); if (w.mode !== 'abc') return; first.then(() => { if (w.mode === 'abc' && !$('kidHome').hidden) { this.clear(); this.gate(); } this.fetchAll(); }); this.askName();
  }
  // Whoever comes to play types a name first. The last name is already there, so then it is only one touch.
  askName() {
    this.halt(); this.clear(); this.show('kidName'); const i = $('kidType'); i.value = this.kid?.show || '';
    this.go(async () => { await this.rest(.5); await this.speak('ask', 'Hello! आपका नाम क्या है?', 'Hello! What is your name?'); });
  }
  named() {
    this.kid = saveName(this.store, $('kidType').value); $('kidType').blur(); const title = (this.kid?.show || 'Pip') + '’s ABC'; $('kidTitle').textContent = title; $('abc').textContent = this.kid ? title : 'ABC for kids'; scrollTo(0, 0); this.home(true);
  }
  leave() { this.halt(); this.clear(); this.world.fullscreen?.(false); document.body.classList.remove('abc'); this.set.close(); }
  halt() { this.run++; for (const w of this.waits.splice(0)) w(STOP); this.quiet(); this.want = null; }
  show(id) { for (const k of ['kidName', 'kidHome', 'kidBook']) $(k).hidden = k !== id; const first = id === 'kidHome' || id === 'kidName'; $('kidBack').hidden = first; $('kidQuit').hidden = !first; $('kidCard').hidden = !!id; $('kidCard').textContent = ''; }
  home(hello) { this.halt(); this.clear(); this.show('kidHome'); $('kidMute').textContent = this.world.sound.muted ? 'Sound off' : 'Sound on'; $('kidCount').textContent = this.have.size || ''; this.gate(); this.go(async () => { await this.rest(.6); await this.say('hello'); }, !hello); }
  book() {
    this.halt(); this.clear(); this.show('kidBook'); const g = $('kidGrid'); g.textContent = '';
    for (const w of WORDS) { const b = document.createElement('button'), i = new Image(), t = document.createElement('span'); i.src = `real/pic/${w.id}.webp`; i.loading = 'lazy'; i.alt = w.word; t.textContent = w.letter; b.append(i, t); if (!this.have.has(w.id)) b.className = 'todo'; b.onclick = () => { this.pop(); b.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(1.18) rotate(4deg)' }, { transform: 'scale(1)' }], 420); this.halt(); this.go(() => this.say(w.id + '-name')); }; g.append(b); }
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
      const clip = this.clips[id] ||= await this.load(id).then(b => S.ctx.decodeAudioData(b.slice(0))); if (turn !== this.turn) throw STOP;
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
  load(id) { return (this.raw ||= {})[id] ||= fetch(`voice/${id}.mp3`).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).catch(x => { delete this.raw[id]; throw x; }); }
  async fetchAll() { // in the background, general lines first and then from the letter where the walk goes on
    if (this.fetching) return; this.fetching = true; const at = this.store.get('abcAt', 0), ws = [...WORDS.slice(at), ...WORDS.slice(0, at)], all = [...this.files], order = [...all.filter(i => !i.includes('-')), ...ws.flatMap(w => all.filter(i => i.startsWith(w.id + '-')))];
    const one = async () => { while (order.length) await this.load(order.shift()).catch(() => {}); }; await Promise.all([one(), one(), one()]);
    for (const w of ws) await real.load(w.id); // then all the real things, one after the other
  }
  // Real things for this place. When the network is slow, the simple toy is shown.
  async need(ids) { await Promise.race([this.hold(end => { real.load(ids).then(() => end()); }), this.rest(9)]); }
  quiet() { this.turn = null; this.timers = []; try { if (this.node) { this.node.onended = null; this.node.stop(); } } catch { /* already over */ } this.node = null; if (this.utter) { this.utter.onend = null; this.utter = null; window.speechSynthesis?.cancel(); } }
  pop() { const S = this.world.sound; if (S.ctx) S.tone(520, 980, .12, 'sine', .16); }

  // ---------- Places on the walk ----------
  place(n) { this.round = n; this.ang = n * .62; this.face = this.ang * 180 / Math.PI + 180; }
  local(u, w) { const s = Math.sin(this.ang), c = Math.cos(this.ang), r = RING + w; return [s * r + c * u, c * r - s * u]; }
  point(u, y, w) { const [x, z] = this.set.at(...this.local(u, w)), [a, b] = this.set.at(...this.local(0, 0)); return new THREE.Vector3(x, heightAt(a, b) + y, z); }
  async walk() { // on to the next place, the friends run along
    this.clear(); this.place(this.round + 1); const C = this.set.cast;
    this.friends((n, x, z, turn, size, v) => { const a = this.set.cast[n]; a.path = [this.set.at(x, z)]; a.v = v + .8; a.o.face = this.face + turn; });
    await this.rest(2.3);
  }

  // Where Pip, Tuk and Kee stand: in front and at the sides, so that they never hide a toy.
  friends(f, home) { const wide = this.wide; for (const [n, u, w, turn, size, v] of [['pip', wide ? home ? this.half(2.4) * -.8 : this.half(-2.8) * -.4 : 0, wide ? (home ? 2.4 : -2.8) : -4, wide ? -14 : -8, wide ? .36 : .4, 3.4], ['tuk', wide ? -1.6 : -3.1, wide ? 5 : 7.4, -16, .36, 3.2], ['kee', wide ? 5.6 : 3.3, wide ? 5 : 7.6, 22, .56, 3.6]]) f(n, ...this.local(u, w), turn, size, v); }
  turned(deg) { return this.set.stage.a - (this.face + deg) * Math.PI / 180; } // 0 looks at the camera
  get wide() { return this.world.camera.aspect > 1; }
  ground(u, w) { const [x, z] = this.set.at(...this.local(u, w)); return new THREE.Vector3(x, heightAt(x, z), z); }

  // ---------- Things on the ground ----------
  build(o, u, w, size = 1, turn = 0) { // scenery grows out of the ground
    o.position.copy(this.ground(u, w)); o.rotation.y = this.turned(turn); o.scale.setScalar(.001); this.world.scene.add(o); this.scenery.push({ o, size, age: -this.scenery.length * .05 }); return o;
  }
  add(id, u, w, size) {
    const T = toy(id), b = stand(T.base), o = T.o, turn = u * 4; if (b) this.build(b, u, w, size, turn);
    if (id === 'k' || id === 'y') { const g = new THREE.BufferGeometry(), m = new THREE.Line(g, new THREE.LineBasicMaterial({ color: '#fff8ec' })); m.frustumCulled = false; this.world.scene.add(m); T.line = m; }
    const t = { ...T, id, size, turn, r: Math.max(T.w, T.h) / 2 * size, model: o.getObjectByName('model'), age: -this.things.length * .16, seed: this.things.length * 1.7 }; t.foot = this.ground(u, w); t.home = t.foot.clone(); t.home.y += T.up * size; t.y0 = t.model.position.y; t.r0 = t.model.rotation.clone();
    o.position.copy(t.home); o.scale.setScalar(.001); this.world.scene.add(o); this.things.push(t); return t;
  }
  drop(t) { this.world.scene.remove(t.o); if (t.line) { this.world.scene.remove(t.line); t.line.geometry.dispose(); t.line.material.dispose(); } }
  clear() { for (const t of [...this.things.splice(0), ...(this.kept || [])]) this.drop(t); this.kept = []; this.pot = null; if (this.tray) { this.tray.free_(); this.tray = null; } this.dist = 9.2; for (const s of this.scenery.splice(0)) { this.world.scene.remove(s.o); s.o.userData.free?.(); } this.spots = null; }
  // The way in: a big sign with the name, and four things to choose from, each with its own little board.
  gate() {
    this.friends((n, x, z, turn, size, v) => { const a = this.set.cast[n]; a.path = [this.set.at(x, z)]; a.v = v; a.o.face = this.face + turn; }, true);
    const wide = this.wide, k = this.kid?.show, half = this.half(0); this.build(sign(wide ? 5.6 : 5.4, wide ? 1.25 : 1.6, wide ? 3.7 : 5, (x, W, H) => text(x, (k || 'Pip') + '’s ABC', W / 2, H * .54, H * .62, W * .86, '#ffcf3a')), 0, wide ? 4.6 : 9.5, wide ? 1.15 : 1.35);
    const at = wide ? [-.68, -.35, -.01, .33, .66].map((q, i) => [q * half, i % 4 ? .8 : .2]) : [[-2.05, 5], [2.05, 5], [0, 1.9], [-1.75, -.9], [1.75, -.9]], size = wide ? clamp(half / 7.4, .68, 1.05) : .94; this.spots = [];
    [['kidWalk', 'A to Z'], ['kidFind', 'Find it'], ['kidWrite', 'Write'], ['kidCollect', 'Collect'], ['kidStickers', 'Stickers']].forEach(([id, name], i) => {
      const [u, w] = at[i], turn = u * 4; this.build(sign(2.2, .7, .36, (x, W, H) => text(x, name, W / 2, H * .54, H * .62, W * .88, '#fff3d1')), u, w - .75, size, turn);
      if (i === 0) this.add('a', u, w + .2, size * .95); if (i === 1) { this.build(stand('stump'), u, w + .2, size, turn); const o = this.build(glassToLook(), u, w + .2, size, turn); o.position.y += .55 * size; }
      if (i === 2) { const T = new Tray(frame(TRAY.W, TRAY.H)); T.begin('A'); for (const s of T.S) for (let k = 1; k < s.length; k++) { const q = p => [288 * (.17 + p[0] * .66), 320 * (.136 + p[1] * .728)]; T.line(q(s[k - 1]), q(s[k]), 10); } T.fly.visible = false; T.o.scale.setScalar(.52); const o = this.build(new THREE.Group().add(T.o), u, w + .2, size * 1.05, turn); o.userData.free = () => T.free_(); }
      if (i === 3) { const o = this.build(basket(), u, w + .2, size * 1.1, turn); for (const [id2, x, z] of [['o', -.42, .1], ['m', .42, .12], ['a', 0, -.12]]) { const t = toy(id2); t.o.scale.setScalar(.5); t.o.position.set(x, .62, z); o.add(t.o); } }
      if (i === 4) { this.build(stand('stump'), u, w + .2, size, turn); const o = this.build(album(), u, w + .2, size, turn); o.position.y += .6 * size; }
      const p = this.ground(u, w); p.y += .95 * size; this.spots.push([$(id), p, 1.25 * size]);
    });
  }
  half(w) { const c = this.world.camera; return Math.tan(c.fov * Math.PI / 360) * c.aspect * ((this.dist || 9.2) + w); }
  // Waits for a touch on one picture. After a while it asks again and the right picture waves.
  tapped(ask, good) { this.want = { ask, good, idle: 0 }; return this.hold(end => { this.want.end = t => { this.want = null; end(t); }; }); }
  under(px, py) { // the thing at this place of the screen
    const cam = this.world.camera, v = new THREE.Vector3(), tall = innerHeight / (2 * Math.tan(cam.fov * Math.PI / 360)); let best = null, q = 1;
    for (const t of [...this.things].reverse()) { if (t.fly || t.age < .2) continue; v.copy(t.o.position); const d = v.distanceTo(cam.position); v.project(cam); const r = Math.max(46, t.r * tall / d * 1.15), k = Math.hypot((v.x + 1) / 2 * innerWidth - px, (1 - v.y) / 2 * innerHeight - py) / r; if (k < q) { q = k; best = t; } }
    return best;
  }
  touch(px, py) {
    if ($('kidHome').hidden === false || $('kidBook').hidden === false || !$('kidName').hidden) return;
    const cam = this.world.camera, v = new THREE.Vector3(), tall = innerHeight / (2 * Math.tan(cam.fov * Math.PI / 360)), best = this.under(px, py);
    if (best && this.want) { this.want.end(best); return; }
    if (best) { best.wave = .8; this.pop(); return; }
    for (const n of ['pip', 'tuk', 'kee']) { const a = this.set.cast[n]; v.copy(a.pos); v.y += a.height * .5; const d = v.distanceTo(cam.position); v.project(cam); if (Math.hypot((v.x + 1) / 2 * innerWidth - px, (1 - v.y) / 2 * innerHeight - py) < Math.max(44, tall / d * a.height * .7)) { this.set.cue('peep', n); this.hop(a); return; } }
    this.pop(); const ray = new THREE.Vector3(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2, .5).unproject(cam).sub(cam.position).normalize(); this.burst(cam.position.clone().addScaledVector(ray, 6), 4, .3);
  }
  hop(a) { a.jump = .6; }
  burst(at, n = 14, size = .5) { for (let i = 0; i < n; i++) { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.star, color: pick(['#ffd23f', '#ff5f8f', '#4fc3f7', '#8bd450', '#fff']), transparent: true, depthWrite: false }));  o.position.copy(at); o.scale.setScalar(size); const a = Math.random() * 6.283, s = 1.5 + Math.random() * 3; this.world.scene.add(o); (this.stars ||= []).push({ o, t: 1, v: new THREE.Vector3(Math.cos(a) * s * this.right.x, Math.sin(a) * s + 1.5, Math.cos(a) * s * this.right.z) }); } }
  async catch(t, spot) { // the toy jumps to Pip, or into the basket
    const pip = this.set.cast.pip; this.set.world.sound.egg(); this.burst(t.o.position); t.fly = .001; t.from = t.o.position.clone(); t.spot = spot; if (t.line) t.line.visible = false;
    for (const n of ['pip', 'tuk', 'kee']) this.hop(this.set.cast[n]); pip.call = 1; this.have.add(t.id); this.store.set('abc', [...this.have]);
  }
  card(w) { // the letter on a wooden sign. The hidden text is for screen readers.
    const c = $('kidCard'), wide = this.wide, half = this.half(0), k = wide ? clamp(half / 7.4, .72, 1.1) : 1.4; c.textContent = ''; for (const [tag, v] of [['b', w.letter + w.letter.toLowerCase()], ['span', w.word], ['em', w.hindi]]) { const e = document.createElement(tag); e.textContent = v; c.append(e); }
    if (this.board) { const i = this.scenery.findIndex(s => s.o === this.board); if (i >= 0) { this.scenery.splice(i, 1); this.world.scene.remove(this.board); this.board.userData.free(); } }
    this.board = this.build(sign(3.7, 3, wide ? 1.95 : 3.9, (x, W, H) => { text(x, w.word, W / 2, H * .665, H * .19, W * .84, '#fff3d1'); text(x, w.hindi, W / 2, H * .87, H * .17, W * .84, '#a9e6ff', hindiFont, '800'); }, (x, W, H) => text(x, w.letter + w.letter.toLowerCase(), W / 2, H * .33, H * .5, W * .8, '#fff')), wide ? -half * .68 : 0, wide ? 1.2 : 7, wide ? k * .88 : k, wide ? -20 : 0);
    this.board.children.slice(-1)[0].material.color.set('#ffcb2e');
  }
  // ---------- The three games ----------
  // Repeats what is not sure yet: the less often a letter was found at the first touch, the sooner it comes again.
  learnt(id, ok) { this.know[id] = clamp((this.know[id] || 0) + (ok ? 1 : -1), 0, 5); this.store.set('abcKnow', this.know); }
  weak(pool) { return [...pool].map(w => [(this.know[w.id] || 0) + Math.random() * 1.5, w]).sort((a, b) => a[0] - b[0])[0][1]; }
  play(kind) {
    this.halt(); this.clear(); this.show(null);
    this.go(async () => {
      await this.say(kind);
      if (kind === 'walk') {
        let i = this.store.get('abcAt', 0) % WORDS.length;
        for (;; i++) {
          if (i === WORDS.length) { await this.party('done'); i = 0; }
          this.store.set('abcAt', i); await this.learn(WORDS[i]); await this.mine(WORDS[i]);
          if (i % 3 === 2) { this.store.set('abcAt', (i + 1) % WORDS.length); await this.find(this.weak(WORDS.slice(i - 2, i + 1)), WORDS.slice(i - 2, i + 1)); if (i > 5) await this.find(this.weak(WORDS.slice(0, i - 2))); }
          if (i % 6 === 5) { const six = WORDS.slice(i - 5, i + 1); await this.collect(this.weak(six)); await this.atHome(pick(six.filter(w => AT_HOME.includes(w.id)))); }
          if (i % 9 === 8) await this.party('party');
        }
      }
      let last = []; for (let n = 1; ; n++) { const seen = WORDS.filter(w => this.have.has(w.id)), pool = (seen.length > 5 ? seen : WORDS.slice(0, 8)).filter(w => !last.includes(w)), w = this.weak(pool); last = [w, ...last].slice(0, 4); await (kind === 'write' ? this.write(w) : this[kind](w)); if (n % 5 === 0) await this.party('party'); }
    });
  }
  async learn(w) {
    await Promise.all([this.walk(), this.need(w.id)]); this.card(w); this.add(w.id, this.wide ? 1 : 0, this.wide ? 0 : .6, this.wide ? 1.7 : 1.6); await this.rest(.3); await Promise.race([this.say(w.id + '-learn').then(() => null), this.tapped(w.id + '-learn', w.id)]).then(async t => { if (!t && this.want) t = await this.hold(end => { const go = this.want.end; this.want.end = x => { go(x); end(x); }; }); });
    this.quiet(); const t = this.things[0]; await this.catch(t); await this.say(w.id + '-yay'); await this.rest(.3);
    this.beat = 2.6; await this.say(w.id + '-sound'); await this.rest(.3); await this.sand(w); // see it, hear it, write it
  }
  // The sand tray. free: the child writes alone, without the firefly.
  async sand(w, free) {
    const wide = this.wide, C = this.set.cast; if (!this.tray) { this.clear(); this.dist = wide ? 5.7 : 6; this.card(w); const t = new Tray(frame(TRAY.W, TRAY.H)); t.o.scale.setScalar(.001); const u = wide ? .5 : 0, k = wide ? 1.05 : 1.2; this.build(t.o, u, wide ? .2 : .4, k, 0); this.tray = t; for (const [n, x, z] of [['pip', wide ? 3.5 : -2.4, wide ? .9 : 2.9], ['kee', wide ? -1.7 : 2.7, wide ? 4 : 2.6]]) { const a = C[n]; a.path = [this.set.at(...this.local(x, z))]; a.v = 4.5; a.o.face = this.face + (x < 0 ? 20 : -20); } }
    const T = this.tray; T.begin(w.letter, free); T.stroke = () => { this.pop(); this.hop(C.pip); }; const S = this.world.sound; T.moved = d => { if (S.ctx && d > 3 && this.clock - (this.hiss || 0) > .07) { this.hiss = this.clock; S.hiss?.(3200, .06, .14); } };
    this.go(() => this.say(free ? 'free' : 'trace')); await this.hold(end => { T.end = () => end(); }); this.quiet(); S.egg(); const p = new THREE.Vector3(); T.sand.getWorldPosition(p); this.burst(p, 26, .5); for (const n of ['pip', 'tuk', 'kee']) this.hop(C[n]); await this.rest(1.1);
  }
  async write(w) { await Promise.all([this.walk(), this.need(w.id)]); await this.sand(w); await this.say(w.id + '-sound'); await this.sand(w, true); await this.say('good' + (1 + Math.floor(Math.random() * 4))); await this.rest(.3); }
  // A small task away from the screen: small children learn a word best when they meet the real thing.
  async atHome(w) { if (!w) return; await Promise.all([this.walk(), this.need(w.id)]); this.card(w); this.add(w.id, this.wide ? .9 : 0, this.wide ? .3 : .6, this.wide ? 1.35 : 1.5); await this.rest(.3); this.go(async () => { await this.say(w.id + '-name'); await this.say('home'); }); const t = await this.tapped('home', null); this.want = null; this.quiet(); await this.catch(t); await this.say('good2'); await this.rest(.3); }
  // The letter that the child's own name starts with gets something extra.
  async mine(w) {
    const k = this.kid; if (!k || k.show[0].toUpperCase() !== w.letter) return;
    this.card({ letter: w.letter, word: k.show, hindi: k.speak }); this.burst(this.point(0, 3, 0), 24, .6); for (const n of ['pip', 'tuk', 'kee']) this.hop(this.set.cast[n]);
    await this.speak('my-letter', `और ${w.letter} for ${k.speak}! यह आपका अपना letter है!`, `And ${w.letter} is for ${k.show}! This is your letter!`); await this.rest(.6);
  }
  others(w, n, from) { return mix((from || WORDS).filter(o => o !== w)).slice(0, n); }
  async find(w, from) {
    const wide = this.wide, all = mix([w, ...this.others(w, this.know[w.id] ? 2 : 1, from)]); await Promise.all([this.walk(), this.need(all.map(o => o.id))]); this.card(w); let sure = true; // the first time only two things to choose from
    all.forEach((o, i) => all.length < 3 ? (wide ? this.add(o.id, this.beside(.1 + i * .75), .3, clamp(this.half(0) / 6, .85, 1.2)) : this.add(o.id, i ? 1.25 : -1.25, .4, 1.12)) : wide ? this.add(o.id, this.beside(i / 2), i === 1 ? 1 : 0, clamp(this.half(0) / 6.8, .8, 1.12)) : this.add(o.id, (i - 1) * 2.05, i === 1 ? 2.8 : -.1, 1.02)); await this.rest(.4);
    let ask = w.id + '-find'; this.go(() => this.say(ask));
    for (;;) { const t = await this.tapped(ask, w.id); if (t.id === w.id) { this.quiet(); this.learnt(w.id, sure); await this.catch(t); break; } sure = false; this.pop(); t.wave = 1; await this.say(t.id + '-name'); this.go(() => this.say(ask)); }
    await this.say('good' + (1 + Math.floor(Math.random() * 4))); await this.rest(.3);
  }
  async collect(w) {
    const wide = this.wide, ids = mix([w, w, w, ...this.others(w, 2)]); await Promise.all([this.walk(), this.need([...new Set(ids.map(o => o.id)), 'basket'])]); this.card(w);
    const pot = this.build(basket(), wide ? 1.3 : 1.35, wide ? -3 : -3.1, wide ? .8 : .85), size = wide ? clamp(this.half(0) / 8.4, .68, .95) : .82; let n = 0;
    ids.forEach((o, i) => wide ? this.add(o.id, this.beside(i / 4), i % 2 ? 2.6 : 0, size) : this.add(o.id, ...[[-2.35, -.1], [2.35, -.1], [0, 1.4], [-2.4, 3.5], [2.4, 3.5]][i], size));
 await this.rest(.6); const ask = w.id + '-collect'; this.go(() => this.say(ask));
    while (n < 3) { const t = await this.tapped(ask, w.id); if (t.id === w.id) { this.quiet(); this.catch(t, [pot, [-.42, .42, 0][n], [.1, .1, -.12][n]]); n++; await this.say(['one', 'two', 'three'][n - 1]); } else { t.wave = 1; this.pop(); await this.say(t.id + '-name'); this.go(() => this.say(ask)); } }
    await this.say('good' + (1 + Math.floor(Math.random() * 4))); await this.rest(.3);
  }
  beside(k) { const c = this.world.camera, half = Math.tan(c.fov * Math.PI / 360) * c.aspect * 9.2; return half * lerp(-.17, .8, k); } // right of the big letter
  async party(line) {
    this.clear(); $('kidCard').textContent = ''; this.dance = 7; const here = WORDS.filter(w => real.has(w.id)); mix(here.length > 4 ? here : WORDS).slice(0, 5).forEach((w, i) => this.add(w.id, (i - 2) * (this.wide ? 2.3 : 1.65), 2.2 - Math.abs(i - 2) * (this.wide ? .5 : 1), this.wide ? .95 : .72));
    await this.say(line); await this.rest(3.5); this.dance = 0;
  }

  // ---------- Frame ----------
  step(dt) {
    const w = this.world, s = this.set, c = w.camera; this.clock += dt; s.clock = (s.clock || 0) + dt; s.t = 1; w.sky.time = .4;
    for (const t of [...(this.timers || [])]) if ((t.t -= dt) <= 0) { this.timers.splice(this.timers.indexOf(t) >>> 0, 1); t.end(); }
    const wide = this.wide, [ax, az] = s.at(...this.local(0, -(this.dist || 9.2))), aim = this.point(0, wide ? 1.75 : 1.9, 0), y = Math.max(aim.y + (wide ? 1.45 : 3.1), heightAt(ax, az) + 1.2);
    this.camAt ||= { p: new THREE.Vector3(ax, y, az), l: aim.clone() }; const k = 1 - Math.exp(-dt * 1.9); this.camAt.p.lerp(new THREE.Vector3(ax, y, az), k); this.camAt.l.lerp(aim, k);
    c.position.copy(this.camAt.p); c.position.y = Math.max(c.position.y, heightAt(c.position.x, c.position.z) + 1); c.lookAt(this.camAt.l);
    const f = 2 * Math.atan(Math.tan(.4) * clamp(1.5 / c.aspect, 1, 2)) * 180 / Math.PI; if (Math.abs(f - c.fov) > .01) { c.fov = f; c.updateProjectionMatrix(); }
    this.right = new THREE.Vector3(1, 0, 0).applyQuaternion(c.quaternion); w.sky.shared.uSee.value.set(5, 4); w.renderer.toneMappingExposure = 1.1; s.near = this.camAt.l;
    real.uT.value = this.clock; this.tray?.step(dt); this.beat = Math.max(0, (this.beat || 0) - dt); if (this.board) { const L = this.board.children.slice(-1)[0]; L.position.z = .24 + Math.abs(Math.sin(this.beat * 6)) * .16 * Math.min(1, this.beat); L.scale.setScalar(1 + (L.position.z - .24) * .7); }
    for (const a of s.live()) {
      s.animate(a, dt); if (this.dance > 0 && !a.speed) { a.jump = a.jump > 0 ? a.jump : .5; a.yaw += Math.sin(this.clock * 5 + a.radius * 9) * dt * 2; }
      if (a.jump > 0) { a.jump -= dt; a.pos.y += Math.sin(clamp(a.jump / .6, 0, 1) * Math.PI) * .55; }
    }
    if (this.want && (this.want.idle += dt) > 8.5) { this.want.idle = 0; const ask = this.want.ask; this.go(() => this.say(ask)); for (const t of this.things) if (t.id === this.want.good) t.wave = 2.2; }
    const mouth = s.cast.pip.pos.clone(), pop = age => { const g = clamp(age / .5, 0, 1); return g <= 0 ? .001 : 1 + 2.2 * (g - 1) ** 3 + 1.2 * (g - 1) ** 2; }; mouth.y += 1;
    for (const q of this.scenery) if (q.age < .5) { q.age += dt; q.o.scale.setScalar(Math.max(.001, q.size * pop(q.age))); }
    for (const t of [...this.things]) {
      t.age += dt; t.wave = Math.max(0, (t.wave || 0) - dt); const T = this.clock + t.seed; t.model.position.set(0, t.y0, 0); t.model.rotation.copy(t.r0); (t.live || LIVE[t.id])?.(t.model, T); if (!this.drag) t.spin = (t.spin || 0) * Math.exp(-dt * .5);
      if (t.fly) {
        t.fly += dt * 1.25; const u = clamp(t.fly - .15, 0, 1), to = mouth.clone(); if (t.spot) to.set(t.spot[1] * .8, .5, t.spot[2] * .8).applyEuler(t.spot[0].rotation).add(t.spot[0].position);
        t.o.position.lerpVectors(t.from, to, u * u * (3 - 2 * u)); t.o.position.y += Math.sin(u * Math.PI) * 1.6; t.o.scale.setScalar(t.size * lerp(1.15, t.spot ? .8 / Math.max(t.w, t.h) : .12, u)); t.o.rotation.y += dt * (t.spot && u >= 1 ? 0 : 7);
        if (u >= 1) { this.things.splice(this.things.indexOf(t), 1); this.burst(to, 6, .3); if (t.spot) { t.o.rotation.y = this.turned(0); this.kept.push(t); } else this.drop(t); } continue;
      }
      const hop = t.wave || this.dance > 0 ? Math.abs(Math.sin(this.clock * 6 + t.seed)) * .5 : 0; t.o.position.copy(t.home); t.o.position.y += hop * t.size; t.o.scale.setScalar(t.size * pop(t.age) * (t.wave ? 1.08 : 1)); t.o.rotation.y = this.turned(t.turn) + (t.spin || 0) + (t.wave ? Math.sin(this.clock * 7) * .35 : 0);
      if (t.line) { const top = new THREE.Vector3(0, t.y0 + (t.id === 'k' ? 1.1 : .5), .1).add(t.model.position).setY(t.model.position.y + (t.id === 'k' ? 1.1 : .95)).applyEuler(t.o.rotation).multiplyScalar(t.o.scale.x).add(t.o.position), end = t.foot.clone(); if (t.id === 'k') end.addScaledVector(this.right, .8); else { end.addScaledVector(this.right, .08); end.y += 2.8 * t.size; } t.line.geometry.setFromPoints([top, top.clone().lerp(end, .5).setY((top.y + end.y) / 2 - (t.id === 'k' ? .15 : 0)), end]); t.line.visible = t.age > .5; }
    }
    if (this.spots) for (const [b, p, r] of this.spots) { const v = p.clone().project(c), R = r * innerHeight / (2 * Math.tan(c.fov * Math.PI / 360)) / p.distanceTo(c.position); b.style.cssText = `left:${(v.x + 1) / 2 * innerWidth - R}px;top:${(1 - v.y) / 2 * innerHeight - R}px;width:${2 * R}px;height:${2 * R}px`; }
    for (const p of [...(this.stars || [])]) { p.t -= dt * 1.1; p.v.y -= dt * 5; p.o.position.addScaledVector(p.v, dt); p.o.material.opacity = clamp(p.t * 2, 0, 1); p.o.material.rotation += dt * 4; if (p.t < 0) { w.scene.remove(p.o); p.o.material.dispose(); this.stars.splice(this.stars.indexOf(p), 1); } }
    s.drift(dt); s.backdrop(dt); s.score.tick('play', !!(this.utter || this.node)); if (s.score.bus) s.score.bus.gain.setTargetAtTime(this.utter || this.node ? .1 : .26, w.sound.ctx.currentTime, .3);
  }

  // ---------- Buttons ----------
  buttons() {
    const on = (id, f) => { $(id).onclick = () => { this.pop(); f(); }; };
    on('kidWalk', () => this.play('walk')); on('kidFind', () => this.play('find')); on('kidWrite', () => this.play('write')); on('kidCollect', () => this.play('collect')); on('kidStickers', () => this.book()); on('kidBack', () => this.home());
    on('kidMute', () => { const S = this.world.sound; S.mute(!S.muted); this.store.set('muted', S.muted); this.world.updateHud(); this.home(); });
    const pad = $('kidTouch'), cam = () => this.world.camera; // a touch, a turn of a real thing with the finger, or a line in the sand
    pad.addEventListener('pointerdown', e => { e.preventDefault(); if (this.drag) return; pad.setPointerCapture?.(e.pointerId); const sand = this.tray && !this.tray.done && !!this.tray.hit(e.clientX, e.clientY, cam()); this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, last: e.clientX, far: 0, sand, t: sand ? null : this.under(e.clientX, e.clientY) }; if (sand) this.tray.draw(e.clientX, e.clientY, cam(), true); });
    pad.addEventListener('pointermove', e => { const d = this.drag; if (!d || d.id !== e.pointerId) return; if (d.sand) { for (const q of e.getCoalescedEvents?.() || [e]) this.tray?.draw(q.clientX, q.clientY, cam()); return; } d.far = Math.max(d.far, Math.hypot(e.clientX - d.x, e.clientY - d.y)); if (d.t && d.far > 16) d.t.spin = (d.t.spin || 0) + (e.clientX - d.last) * .012; d.last = e.clientX; });
    for (const n of ['pointerup', 'pointercancel']) pad.addEventListener(n, e => { const d = this.drag; if (!d || d.id !== e.pointerId) return; this.drag = null; if (d.sand) this.tray?.lift(); else if (n === 'pointerup' && (d.far <= 16 || !d.t)) this.touch(d.x, d.y); });
    const q = $('kidQuit'); let t; const off = () => { clearTimeout(t); q.classList.remove('down'); }; // grown-ups hold this button for a moment
    q.addEventListener('pointerdown', () => { q.classList.add('down'); t = setTimeout(() => { off(); this.leave(); }, 1500); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) q.addEventListener(n, off); q.addEventListener('contextmenu', e => e.preventDefault());
    q.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.repeat) this.leave(); });
    document.addEventListener('visibilitychange', () => { if (this.world.mode !== 'abc') return; if (document.hidden) { this.halt(); this.set.score.stop(); } else if ($('kidName').hidden) this.home(); });
    addEventListener('resize', () => { clearTimeout(this.again); this.again = setTimeout(() => { if (this.world.mode === 'abc' && !$('kidHome').hidden) { this.clear(); this.gate(); } }, 350); }); // turned, or the keyboard closed
    $('kidName').onsubmit = e => { e.preventDefault(); this.pop(); this.named(); };
  }
  key(e) { if (e.code === 'Escape') $('kidHome').hidden && $('kidName').hidden ? this.home() : this.leave(); }
}
