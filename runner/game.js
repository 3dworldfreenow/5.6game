// Dino Jungle: an endless runner built with Phaser 3.
// World units: the ground surface is y = 0 and up is negative. The camera scales to any screen.
const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const EGGS_NEEDED = 10, RAGE_SECONDS = 6, GRAVITY = 2500, JUMP = 860;

const store = {
  get(k) { try { return localStorage.getItem('dino-jungle-' + k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('dino-jungle-' + k, v); } catch { /* storage is optional */ } },
};

// ---------- Sound: small synth, no audio files ----------
const sound = {
  ctx: null, muted: store.get('muted') === '1', step: 0, next: 0,
  wake() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!this.ctx && AC) this.ctx = new AC();
    this.ctx?.resume?.().catch(() => {});
  },
  tone(from, to, dur, type = 'sine', vol = 0.15, at = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + at, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + dur);
  },
  jump() { this.tone(240, 560, 0.18, 'triangle', 0.2); },
  egg() { this.tone(720, 740, 0.08, 'triangle', 0.16); this.tone(1080, 1100, 0.14, 'triangle', 0.16, 0.07); },
  hit() { this.tone(220, 50, 0.35, 'sawtooth', 0.2); },
  smash() { this.tone(150, 40, 0.2, 'square', 0.14); },
  roar() { this.tone(170, 60, 0.9, 'sawtooth', 0.2); this.tone(233, 75, 0.8, 'square', 0.08); },
  // Jungle drums, scheduled one step at a time from the game loop.
  drums(dt, fast) {
    this.next -= dt;
    if (this.next > 0) return;
    this.next = fast ? 0.11 : 0.15;
    const hz = [95, 0, 0, 150, 0, 190, 150, 0, 95, 0, 95, 0, 190, 0, 150, 170][this.step++ % 16];
    if (hz) this.tone(hz, hz * 0.55, 0.16, 'sine', 0.13);
  },
};

// Obstacles. box = [left, top, width, height] of the hit area inside the drawing, in game units.
const KINDS = {
  log:   { tex: 'log', w: 96, h: 52, box: [12, 12, 72, 40], from: 0 },
  rock:  { tex: 'rock', w: 78, h: 60, box: [12, 14, 54, 46], from: 0 },
  plant: { tex: 'plant', w: 70, h: 82, box: [14, 16, 42, 66], from: 150 },
  tar:   { tex: 'tar', w: 150, h: 40, box: [24, 0, 102, 10], from: 250, pit: true },
  trike: { tex: 'trike', w: 122, h: 78, box: [16, 20, 86, 58], from: 400, frames: 2, extra: 60 },
  ptero: { tex: 'ptero', w: 112, h: 82, box: [14, 30, 76, 26], from: 300, frames: 3, extra: 50 },
};

class Jungle extends Phaser.Scene {
  create() {
    makeArt(this);
    this.mode = 'menu';
    this.things = [];
    this.clock = 0;

    this.sky = this.add.image(0, 0, 'sky').setOrigin(0).setScrollFactor(0);
    this.sun = this.add.image(0, -330, 'sun').setScale(1 / R);
    this.volcano = this.add.image(0, -40, 'volcano').setOrigin(0.5, 1).setScale(1 / R);
    this.smoke = this.add.particles(0, 0, 'puff', {
      speedY: { min: -42, max: -22 }, speedX: { min: 5, max: 24 }, lifespan: 5200, frequency: 260,
      scale: { start: 0.9, end: 4 }, alpha: { start: 0.5, end: 0 }, tint: 0x8d6a68,
    });
    const strip = (key, y, h = 512) => this.add.tileSprite(0, y, 100, h - 2, key)
      .setOrigin(0, 1).setTileScale(1 / R).setTilePosition(0, 2 * R); // skip the top rows, which blend with the bottom ones
    this.far = strip('far', 20);
    this.longneck = this.add.image(700, 4, 'longneck').setOrigin(0.5, 1).setScale(1 / R);
    this.mid = strip('mid', 16);
    this.near = strip('near', 14);
    this.ground = strip('ground', 504);
    this.pits = this.add.layer();
    this.actors = this.add.layer();

    this.shadow = this.add.ellipse(0, 6, 84, 12, 0x12291f, 0.35);
    this.rex = this.add.image(0, 0, 'run0').setOrigin(REX.x / REX.w, REX.foot / REX.h).setScale(1 / R);
    this.dust = this.add.particles(0, 0, 'puff', {
      speedX: { min: -190, max: -70 }, speedY: { min: -50, max: -8 }, lifespan: 420,
      scale: { start: 0.45, end: 1.1 }, alpha: { start: 0.55, end: 0 }, tint: 0xe2b77c, emitting: false,
    });
    this.chips = this.add.particles(0, 0, 'chip', {
      speed: { min: 130, max: 430 }, angle: { min: 200, max: 340 }, gravityY: 900, lifespan: 750, rotate: { start: 0, end: 540 },
      scale: { start: 0.9, end: 0.2 }, tint: [0x8a5a34, 0xffc53d, 0x5fa03a], emitting: false,
    });
    this.flies = this.add.particles(0, 0, 'puff', {
      x: { onEmit: () => Math.random() * this.W }, y: { onEmit: () => -30 - Math.random() * 260 },
      speed: 20, lifespan: 2600, frequency: 130, scale: { start: 0.3, end: 0 }, tint: 0xffe98a, blendMode: 'ADD', emitting: false,
    });
    this.canopy = this.add.tileSprite(0, 0, 100, 254, 'canopy').setOrigin(0).setTileScale(1 / R).setScrollFactor(0);
    this.fronts = [0, 1].map(i => this.add.image(i * 900 + 500, 0, 'front').setOrigin(0.5, 1).setScale(1 / R));
    // Multiplying the whole picture by a colour gives sunset and night.
    this.night = this.add.rectangle(0, 0, 10, 10, 0xffffff).setOrigin(0).setScrollFactor(0).setBlendMode(Phaser.BlendModes.MULTIPLY);

    this.layout();
    this.scale.on('resize', () => this.layout());
    this.resetRun();
    this.bindInput();
    $('go').disabled = false; $('go').textContent = 'Start running'; $('go').focus();
    showBest();
  }

  layout() {
    const pw = this.scale.width, ph = this.scale.height, aspect = pw / ph;
    this.W = Math.max(540, 540 * aspect);
    this.H = this.W / aspect;
    const cam = this.cameras.main;
    this.floor = this.H * (aspect < 1 ? 0.3 : 0.2); // soil visible below the grass
    cam.setOrigin(0, 0).setZoom(pw / this.W).setScroll(0, this.floor - this.H);
    this.sky.setDisplaySize(this.W, this.H - this.floor + 20);
    this.night.setSize(this.W + 40, this.H + 40).setPosition(-20, -20);
    for (const s of [this.far, this.mid, this.near, this.ground, this.canopy]) s.setSize(this.W, s.height);
    this.sun.setX(this.W * 0.3);
    this.volcano.setX(this.W * 0.72);
    this.smoke.setPosition(this.W * 0.72, -330);
    this.rexX = Math.max(80, this.W * 0.16);
    this.topSpeed = Phaser.Math.Clamp(this.W * 0.85, 480, 760);
  }

  resetRun() {
    this.things.forEach(t => t.img.destroy());
    Object.assign(this, {
      things: [], dist: 0, bonus: 0, speed: 340, y: 0, vy: 0, lives: 3, eggs: 0, rage: 0, safe: 0,
      gap: 700, last: '', buffer: 0, coyote: 0, phase: 0, hurt: 0, holding: false, ducking: false,
    });
    this.rex.setAlpha(1).setAngle(0).clearTint();
    this.updateHud(true);
  }

  bindInput() {
    const down = e => {
      if (e.repeat && ['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) return e.preventDefault();
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'KeyP' || e.code === 'Escape') return this.togglePause();
      if (e.code === 'KeyM') return $('mute').click();
      if (this.mode !== 'play') return; // Space and Enter then press the focused button
      if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) { e.preventDefault(); this.press(); }
      if (['ArrowDown', 'KeyS'].includes(e.code)) { e.preventDefault(); this.ducking = true; }
    };
    const up = e => {
      if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) { if (this.mode === 'play') e.preventDefault(); this.holding = false; }
      if (['ArrowDown', 'KeyS'].includes(e.code)) this.ducking = false;
    };
    addEventListener('keydown', down); addEventListener('keyup', up);
    const hold = (el, on, off) => {
      el.addEventListener('pointerdown', e => { e.preventDefault(); on(); });
      for (const n of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(n, off);
    };
    const jumpOn = () => this.press(), jumpOff = () => { this.holding = false; };
    hold($('game'), jumpOn, jumpOff); hold($('jump'), jumpOn, jumpOff);
    hold($('duck'), () => { this.ducking = true; }, () => { this.ducking = false; });
    $('go').onclick = () => this.start();
    $('pause').onclick = () => this.togglePause();
    const pauseNow = () => { this.holding = this.ducking = false; if (this.mode === 'play') this.togglePause(); };
    addEventListener('blur', pauseNow);
    document.addEventListener('visibilitychange', () => document.hidden && pauseNow());
  }

  press() {
    if (this.mode !== 'play') return;
    this.buffer = 0.13; this.holding = true;
  }

  start() {
    sound.wake();
    if (this.mode === 'pause') return this.togglePause();
    if (this.mode === 'play') return;
    this.resetRun();
    this.setMode('play');
  }

  togglePause() {
    if (this.mode === 'play') {
      this.setMode('pause');
      showPanel('Paused', 'The jungle is holding its breath.', 'Keep running');
    } else if (this.mode === 'pause') this.setMode('play');
  }

  setMode(mode) {
    this.mode = mode;
    const playing = mode === 'play';
    $('panel').hidden = playing; $('pause').hidden = !playing; $('pads').classList.toggle('on', playing);
    if (playing) document.activeElement?.blur();
  }

  score() { return Math.floor(this.dist / 10) + this.bonus; }

  gameOver() {
    this.setMode('over');
    this.rex.setTexture('hurt').setAlpha(1);
    const score = this.score(), best = Number(store.get('best')) || 0;
    if (score > best) store.set('best', score);
    showPanel(score > best ? 'New best!' : 'Extinct!',
      `You scored ${score} and ran ${Math.floor(this.dist / 10)} m. Your best score is ${Math.max(score, best)}.`, 'Run again');
  }

  // ---------- Spawning ----------
  place(kind, tex, x, y, w, h, box, more = {}) {
    const img = this.add.image(x, y, tex).setOrigin(0).setScale(1 / R);
    (more.pit ? this.pits : this.actors).add(img);
    this.things.push({ kind, img, x, y, w, h, box, extra: 0, ...more });
  }

  spawn() {
    const metres = this.dist / 10, x = this.W + 60;
    const names = Object.keys(KINDS).filter(k => KINDS[k].from <= metres && k !== this.last);
    const name = this.last = Phaser.Utils.Array.GetRandom(names), k = KINDS[name];
    const high = name === 'ptero' && Math.random() < 0.65; // high ones must be ducked, low ones jumped
    const y = k.pit ? -8 : name === 'ptero' ? (high ? -134 : -76) : 4 - k.h;
    this.place(name, k.tex + (k.frames ? 0 : ''), x, y, k.w, k.h, k.box, { frames: k.frames, tex: k.tex, extra: k.extra || 0, pit: k.pit });

    const gap = this.speed * Phaser.Math.FloatBetween(1.15, 1.9) + k.w;
    if (Math.random() < 0.75) {
      if (!k.extra && Math.random() < 0.5) { // arc of eggs over the obstacle
        for (let i = -1; i <= 1; i++) this.egg(x + k.w / 2 - 16 + i * 62, -168 + Math.abs(i) * 26);
      } else for (let i = 0; i < 3; i++) this.egg(x + k.w + gap * 0.36 + i * 46, -52);
    }
    this.gap = gap;
  }

  egg(x, y) { this.place('egg', 'egg', x, y, 32, 40, [0, 0, 32, 40]); }

  // ---------- Frame ----------
  update(_, ms) {
    if (this.mode === 'pause') return;
    const dt = Math.min(ms / 1000, 0.034);
    this.clock += dt;
    const over = this.mode === 'over';
    const v = over ? 0 : this.mode === 'menu' ? 190 : this.speed * (this.rage > 0 ? 1.2 : 1);
    this.scenery(v * dt);
    if (this.mode === 'play') {
      this.dist += v * dt;
      this.speed = Math.min(this.topSpeed, this.speed + 5.5 * dt);
      sound.drums(dt, this.rage > 0);
      this.gap -= v * dt;
      if (this.gap <= 0) this.spawn();
      this.move(dt);
      this.moveThings(v, dt);
      this.updateHud();
    } else if (over && this.y < 0) {
      this.vy += GRAVITY * dt; this.y = Math.min(0, this.y + this.vy * dt);
    }
    if (this.mode !== 'over') this.animate(v, dt);
    this.rex.setPosition(this.rexX, this.y + 5);
    this.shadow.setX(this.rexX + 6).setScale(Math.max(0.4, 1 + this.y / 260), 1);
  }

  scenery(dx) {
    const roll = (s, f) => { s.tilePositionX = (s.tilePositionX + dx * f * R) % (TILE * R); };
    roll(this.far, 0.12); roll(this.mid, 0.35); roll(this.near, 0.7); roll(this.ground, 1); roll(this.canopy, 0.55);
    this.longneck.x -= dx * 0.2;
    if (this.longneck.x < -160) this.longneck.x = this.W + 200 + Math.random() * 500;
    for (const f of this.fronts) {
      f.x -= dx * 1.35; f.y = this.floor + 34;
      if (f.x < -140) f.x = this.W + 200 + Math.random() * 900;
    }
    // One full day takes 1600 m.
    const dark = this.mode === 'menu' ? 0 : (1 - Math.cos(this.dist / 16000 * Math.PI * 2)) / 2;
    const mix = (a, b, t) => Math.round(a + (b - a) * t);
    this.night.setFillStyle(Phaser.Display.Color.GetColor(mix(255, 132, dark), mix(255, 150, dark), mix(255, 215, dark)));
    this.flies.emitting = dark > 0.6;
  }

  move(dt) {
    this.buffer -= dt; this.safe -= dt; this.hurt -= dt;
    this.coyote = this.y === 0 ? 0.08 : this.coyote - dt;
    if (this.rage > 0) { this.rage -= dt; if (this.rage <= 0) { this.rage = 0; this.safe = 1.2; } }
    if (this.buffer > 0 && this.coyote > 0) {
      this.vy = -JUMP; this.y = -0.01; this.buffer = this.coyote = 0;
      sound.jump(); this.dust.emitParticleAt(this.rexX, 0, 7);
    }
    if (this.y < 0) {
      if (!this.holding && this.vy < -380) this.vy = -380; // short tap, short hop
      this.vy += GRAVITY * (this.ducking ? 2.2 : 1) * dt;
      this.y += this.vy * dt;
      if (this.y >= 0) { this.y = this.vy = 0; this.dust.emitParticleAt(this.rexX, 0, 6); }
    }
  }

  moveThings(v, dt) {
    const duck = this.ducking && this.y === 0;
    // Hit area is a little smaller than the drawing, so near misses count as misses.
    const me = duck ? { l: this.rexX - 26, r: this.rexX + 72, t: -58, b: 0 }
                    : { l: this.rexX - 22, r: this.rexX + 50, t: this.y - 98, b: this.y };
    const keep = [];
    for (const t of this.things) {
      t.x -= (v + t.extra) * dt;
      const bob = t.kind === 'egg' ? Math.sin(this.clock * 4 + t.x / 60) * 4 : 0;
      t.img.setPosition(t.x, t.y + bob);
      if (t.frames) t.img.setTexture(t.tex + Math.floor(this.clock * 7) % t.frames);
      const [bx, by, bw, bh] = t.box, l = t.x + bx, top = t.y + by;
      let touch = me.l < l + bw && me.r > l && me.t < top + bh && me.b > top;
      if (t.pit) touch = this.y === 0 && this.rexX + 18 > l && this.rexX - 10 < l + bw;
      let gone = t.x < -t.w - 40;
      if (touch && t.kind === 'egg') { this.takeEgg(); gone = true; }
      else if (touch && this.rage > 0 && !t.pit) {
        gone = true; this.bonus += 25; sound.smash();
        this.chips.emitParticleAt(l + bw / 2, top + bh / 2, 18);
        if (!calm) this.cameras.main.shake(110, 0.005);
      } else if (touch && this.rage <= 0 && this.safe <= 0) {
        this.lives--; this.safe = 1.7; this.hurt = 0.4; sound.hit();
        if (!calm) this.cameras.main.shake(200, 0.009);
        if (this.lives <= 0) this.dead = true;
      }
      if (gone) t.img.destroy(); else keep.push(t);
    }
    this.things = keep;
    if (this.dead) { this.dead = false; this.updateHud(); this.gameOver(); }
  }

  takeEgg() {
    this.bonus += 10; sound.egg();
    if (this.rage > 0) return;
    if (++this.eggs >= EGGS_NEEDED) {
      this.eggs = 0; this.rage = RAGE_SECONDS; sound.roar();
      if (!calm) this.cameras.main.shake(350, 0.006);
    }
  }

  animate(v, dt) {
    this.phase = (this.phase + v * dt / 26) % 6;
    const f = Math.floor(this.phase), grounded = this.y === 0;
    const tex = this.hurt > 0 ? 'hurt' : this.rage > 0 && !this.ducking ? 'rage' + f : !grounded ? 'air' : this.ducking ? 'duck' + f : 'run' + f;
    this.rex.setTexture(tex).setAngle(grounded ? 0 : Phaser.Math.Clamp(this.vy / 70, -10, 9));
    this.rex.setAlpha(this.safe > 0 && this.rage <= 0 ? (Math.floor(this.clock * 12) % 2 ? 0.4 : 0.95) : 1);
    const big = this.rage > 0 ? 1.18 : 1;
    this.rex.setScale(Phaser.Math.Linear(this.rex.scaleX, big / R, 0.15));
    if (this.rage > 0) this.rex.setTint(Math.floor(this.clock * 10) % 2 ? 0xffe08a : 0xffffff); else this.rex.clearTint();
    if (grounded && Math.random() < v * dt / 45) this.dust.emitParticleAt(this.rexX - 12, 0, 1);
  }

  updateHud(force) {
    const put = (id, v) => { if ($(id).textContent !== v) $(id).textContent = v; };
    put('score', String(this.score()));
    put('rageText', this.rage > 0 ? 'Rampage!' : `Eggs ${this.eggs} of ${EGGS_NEEDED}`);
    $('fill').style.width = (this.rage > 0 ? this.rage / RAGE_SECONDS : this.eggs / EGGS_NEEDED) * 100 + '%';
    if (force || this.shown !== this.lives) {
      this.shown = this.lives;
      $('hearts').innerHTML = [0, 1, 2].map(i => `<svg viewBox="0 0 24 24" class="${i < this.lives ? '' : 'lost'}"><path d="M12 21C5 15 2 12 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 4-3 7-10 13z"/></svg>`).join('');
      $('hearts').setAttribute('aria-label', `${this.lives} lives left`);
    }
  }
}

function showPanel(title, msg, button) {
  $('title').textContent = title; $('msg').textContent = msg; $('go').textContent = button;
  $('panel').hidden = false;
  // A short wait stops a last-moment jump press from restarting at once.
  $('go').disabled = true;
  setTimeout(() => { $('go').disabled = false; $('go').focus(); }, 450);
}
function showBest() {
  const best = Number(store.get('best'));
  if (best) $('msg').textContent += ` Your best score is ${best}.`;
}
function showMute() {
  $('mute').textContent = sound.muted ? 'Sound off' : 'Sound on';
  $('mute').setAttribute('aria-pressed', sound.muted);
}
$('mute').onclick = () => { sound.muted = !sound.muted; store.set('muted', sound.muted ? '1' : '0'); showMute(); $('mute').blur(); };
showMute();

if (!window.Phaser) {
  $('msg').textContent = 'The game engine could not load. Check your internet connection and reload the page.';
  $('go').hidden = true;
} else {
  const size = () => {
    const d = Math.min(window.devicePixelRatio || 1, 2);
    return [Math.max(1, Math.round(innerWidth * d)), Math.max(1, Math.round(innerHeight * d))];
  };
  const [width, height] = size();
  window.dinoGame = new Phaser.Game({
    type: Phaser.AUTO, parent: 'game', width, height, backgroundColor: '#2b8078', banner: false,
    scale: { mode: Phaser.Scale.NONE }, audio: { noAudio: true }, input: { keyboard: false, mouse: false, touch: false },
    scene: Jungle,
  });
  addEventListener('resize', () => window.dinoGame.scale.resize(...size()));
}
