// All artwork is drawn in code on canvas textures, at 2x size for sharp screens.
// Every draw function works in game units; R converts them to texture pixels.
const R = 2;
const TILE = 1024; // width of a repeating scenery layer, in game units

function seeded(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function paint(scene, key, w, h, draw) {
  const tex = scene.textures.createCanvas(key, w * R, h * R);
  const c = tex.getContext();
  c.scale(R, R);
  c.lineCap = c.lineJoin = 'round';
  draw(c);
  tex.refresh();
}

// Draws the same thing one tile left and right too, so the layer repeats without a seam.
function wrap(c, draw) {
  for (const dx of [-TILE, 0, TILE]) { c.save(); c.translate(dx, 0); draw(); c.restore(); }
}

function oval(c, x, y, rx, ry, color, rot = 0) {
  c.fillStyle = color; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 7); c.fill();
}
function line(c, color, width, pts) {
  c.strokeStyle = color; c.lineWidth = width; c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
}
function shape(c, color, pts) {
  c.fillStyle = color; c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill();
}

// A curved leaf with a feathered lower edge.
function frond(c, x, y, angle, len, droop, color) {
  c.save(); c.translate(x, y);
  const ex = Math.cos(angle) * len, ey = Math.sin(angle) * len + droop;
  const mx = Math.cos(angle) * len * 0.55, my = Math.sin(angle) * len * 0.9 - len * 0.12;
  c.strokeStyle = color; c.lineWidth = Math.max(1.5, len * 0.035);
  c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(mx, my, ex, ey); c.stroke();
  c.fillStyle = color;
  for (let i = 1; i <= 13; i++) {
    const t = i / 13, u = 1 - t;
    const px = 2 * u * t * mx + t * t * ex, py = 2 * u * t * my + t * t * ey;
    const dir = Math.atan2(2 * u * my + 2 * t * (ey - my), 2 * u * mx + 2 * t * (ex - mx));
    const l = len * 0.32 * Math.sin(Math.PI * (0.15 + t * 0.8));
    for (const side of [-1, 1]) {
      const a = dir + side * 0.95;
      c.beginPath();
      c.ellipse(px + Math.cos(a) * l / 2, py + Math.sin(a) * l / 2, l / 2 + 1, len * 0.03 + 1, a, 0, 7);
      c.fill();
    }
  }
  c.restore();
}

function fern(c, x, y, size, color, lit) {
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI * (0.1 + 0.8 * i / 6);
    frond(c, x, y, a, size * (0.75 + 0.25 * Math.sin(i * 1.05)), size * 0.3 * Math.abs(Math.cos(a)), i % 2 && lit ? lit : color);
  }
}

function palm(c, x, base, h, lean, size, trunk, dark, lit) {
  const tx = x + lean, ty = base - h;
  c.strokeStyle = trunk;
  for (let i = 0; i < 14; i++) {
    const t = i / 14, q = (i + 1) / 14;
    c.lineWidth = size * 0.17 * (1.35 - t * 0.6);
    c.beginPath(); c.moveTo(x + lean * t * t, base - h * t); c.lineTo(x + lean * q * q, base - h * q); c.stroke();
  }
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI * (-0.08 + 1.16 * i / 8);
    frond(c, tx, ty, a, size, size * 0.45 * Math.abs(Math.cos(a)), i % 2 ? dark : lit);
  }
}

function broadleaf(c, x, base, h, trunk, dark, lit, rnd) {
  line(c, trunk, 26, [[x, base], [x + 6, base - h * 0.55], [x, base - h]]);
  line(c, trunk, 13, [[x + 4, base - h * 0.6], [x - 48, base - h * 0.92]]);
  line(c, trunk, 13, [[x + 4, base - h * 0.55], [x + 54, base - h * 0.85]]);
  shape(c, trunk, [[x - 34, base], [x - 8, base - 46], [x + 12, base - 46], [x + 38, base]]);
  for (let i = 0; i < 16; i++) oval(c, x + (rnd() - 0.5) * 170, base - h + (rnd() - 0.5) * 66, 36 + rnd() * 22, 24 + rnd() * 14, dark);
  for (let i = 0; i < 9; i++) oval(c, x + (rnd() - 0.5) * 140, base - h - 14 + (rnd() - 0.5) * 44, 22 + rnd() * 16, 12 + rnd() * 8, lit);
}

const REX = { w: 160, h: 120, foot: 114, x: 56 };

function drawRex(c, o) {
  const duck = o.duck ? 1 : 0;
  const bob = o.air ? -2 : Math.sin(o.phase * 2) * 2.5;
  const hx = duck * 16, hy = duck * 40 + bob, by = duck * 13 + bob;
  const main = '#e8602c', dark = '#a93a17', shade = '#c94a1d', cream = '#ffd894', ink = '#3a1609';

  const leg = (phase, hip, color, claw) => {
    let fx = hip + Math.cos(phase) * 23, fy = REX.foot - 5 - Math.max(0, Math.sin(phase)) * 20;
    if (o.air) { fx = hip + (claw ? 17 : -15); fy = REX.foot - (claw ? 18 : 9); }
    const hipY = 74 + by, kx = (hip + fx) / 2 + 11, ky = (hipY + fy) / 2 - 1;
    line(c, color, 21, [[hip, hipY], [kx - 3, ky - 3]]);
    line(c, color, 12, [[kx - 2, ky], [fx - 5, fy - 9]]);
    line(c, color, 10, [[fx - 5, fy - 8], [fx + 9, fy]]);
    for (const i of [0, 5]) line(c, cream, 3, [[fx + 8 + i, fy + 2], [fx + 11 + i, fy + 3]]);
  };
  const arm = (x, y, color) => {
    line(c, color, 7, [[x, y], [x + 9, y + 8], [x + 17, y + 4]]);
    line(c, cream, 2.5, [[x + 18, y + 3], [x + 21, y + 5]]);
  };

  leg(o.phase + Math.PI, 60, dark, false);
  arm(91 + hx * 0.7, 60 + hy * 0.75, dark);

  // Body, tail and neck in one outline.
  const tail = Math.sin(o.phase) * 4;
  const body = new Path2D();
  body.moveTo(3, 46 + tail + by);
  body.bezierCurveTo(22, 54 + by, 32, 46 + by, 50, 42 + by);
  body.bezierCurveTo(68, 38 + by, 76 + hx, 34 + hy, 84 + hx, 14 + hy);
  body.lineTo(112 + hx, 30 + hy);
  body.bezierCurveTo(104 + hx, 48 + hy, 103 + hx * 0.5, 58 + by, 95, 72 + by);
  body.bezierCurveTo(86, 90 + by, 60, 94 + by, 44, 80 + by);
  body.bezierCurveTo(32, 68 + by, 18, 62 + by, 3, 46 + tail + by);
  c.fillStyle = main; c.fill(body);
  c.save(); c.clip(body);
  oval(c, 88 + hx * 0.4, 79 + by, 28, 23, cream, -0.5);
  for (let i = 0; i < 6; i++) {
    const x = 20 + i * 12;
    shape(c, dark, [[x, 34 + by], [x + 9, 34 + by], [x + 3, 63 + by - Math.abs(i - 3) * 3]]);
  }
  c.restore();

  // Head
  c.save(); c.translate(hx, hy);
  const open = o.mouth || 0;
  c.save(); c.translate(94, 30); c.rotate(open * 0.38);
  c.fillStyle = shade; c.beginPath(); c.roundRect(-4, -2, 44, 13, [4, 4, 9, 8]); c.fill();
  if (open) { c.fillStyle = '#8c1c22'; c.fillRect(4, -5, 31, 7); }
  c.restore();
  c.save(); c.translate(90, 20); c.rotate(-open * 0.1); c.translate(-90, -20);
  c.fillStyle = main; c.beginPath();
  c.moveTo(78, 24); c.bezierCurveTo(76, 4, 92, 1, 104, 5);
  c.bezierCurveTo(112, 9, 122, 8, 131, 12); c.bezierCurveTo(139, 16, 139, 27, 135, 31);
  c.lineTo(98, 32); c.bezierCurveTo(88, 36, 80, 32, 78, 24); c.fill();
  for (let i = 0; i < 6; i++) shape(c, '#fffbe9', [[103 + i * 5.6, 30.5], [107.6 + i * 5.6, 30.5], [105.3 + i * 5.6, 36.5]]);
  shape(c, dark, [[80, 13], [90, 4], [89, 15]]);
  oval(c, 131, 16, 1.8, 1.8, ink);
  if (o.hurt) { line(c, ink, 2.6, [[98, 10], [105, 17]]); line(c, ink, 2.6, [[105, 10], [98, 17]]); }
  else {
    oval(c, 102, 14, 6, 6, '#fffbe9'); oval(c, 104, 14.5, 3.2, 3.8, ink); oval(c, 105, 13, 1.2, 1.2, '#fff');
    line(c, dark, 3.4, [[95, 7], [108, 10]]);
  }
  c.restore(); c.restore();

  leg(o.phase, 56, shade, true);
  arm(86 + hx * 0.7, 62 + hy * 0.75, shade);
}

function drawPtero(c, wing) {
  const body = '#7c3b69', dark = '#552449', skin = '#c46d8b';
  const tip = 46 - wing * 40;
  shape(c, dark, [[52, 44], [86, tip + 8], [104, tip + 14], [76, 52]]);
  shape(c, body, [[34, 46], [70, 40], [104, 46], [76, 56], [44, 56]]);
  shape(c, body, [[42, 45], [24, 33], [30, 48]]);
  shape(c, '#f0a742', [[31, 36], [0, 47], [31, 47]]);
  oval(c, 32, 40, 9, 8, body);
  shape(c, '#f0a742', [[34, 34], [58, 22], [40, 40]]);
  oval(c, 29, 38, 2.8, 2.8, '#fff'); oval(c, 28, 38, 1.5, 1.5, '#1e0a19');
  shape(c, skin, [[46, 48], [58, tip], [100, tip + (wing > 0 ? -4 : 8)], [88, 46], [76, 52]]);
  line(c, body, 5, [[48, 47], [58, tip], [100, tip + (wing > 0 ? -4 : 8)]]);
}

function drawTrike(c, step) {
  const skin = '#3f7391', dark = '#28526c', cream = '#ffe7b0';
  for (const [x, d] of [[52, -step], [88, step]]) line(c, dark, 14, [[x, 50], [x + d * 5, 70]]);
  shape(c, skin, [[84, 34], [118, 52], [88, 58]]);
  oval(c, 72, 42, 34, 22, skin);
  oval(c, 72, 52, 25, 11, '#6fa0b4');
  for (const [x, d] of [[44, step], [80, -step]]) line(c, skin, 14, [[x, 52], [x + d * 5, 70]]);
  for (const x of [60, 72, 84]) oval(c, x, 29 + Math.abs(x - 72) * 0.2, 5, 3.4, dark);
  oval(c, 41, 29, 14, 24, '#e88d3c', 0.3);
  oval(c, 39, 31, 9, 17, dark, 0.3);
  oval(c, 27, 44, 18, 13, skin, -0.25);
  shape(c, cream, [[29, 34], [8, 15], [21, 38]]);
  shape(c, cream, [[37, 32], [20, 8], [30, 36]]);
  shape(c, cream, [[15, 40], [7, 29], [21, 36]]);
  shape(c, '#e6b85f', [[13, 42], [4, 53], [18, 54]]);
  oval(c, 28, 42, 3.4, 3.4, '#fff'); oval(c, 27, 42, 1.8, 1.8, '#10222d');
}

function makeArt(scene) {
  for (let i = 0; i < 6; i++) paint(scene, 'run' + i, REX.w, REX.h, c => drawRex(c, { phase: i / 6 * Math.PI * 2 }));
  for (let i = 0; i < 6; i++) paint(scene, 'rage' + i, REX.w, REX.h, c => drawRex(c, { phase: i / 6 * Math.PI * 2, mouth: 1 }));
  for (let i = 0; i < 6; i++) paint(scene, 'duck' + i, REX.w, REX.h, c => drawRex(c, { phase: i / 6 * Math.PI * 2, duck: true }));
  paint(scene, 'air', REX.w, REX.h, c => drawRex(c, { phase: 1, air: true, mouth: 0.5 }));
  paint(scene, 'hurt', REX.w, REX.h, c => drawRex(c, { phase: 1, hurt: true, mouth: 0.9 }));
  [1, 0.1, -0.7].forEach((w, i) => paint(scene, 'ptero' + i, 112, 82, c => drawPtero(c, w)));
  [1, -1].forEach((s, i) => paint(scene, 'trike' + i, 122, 78, c => drawTrike(c, s)));

  paint(scene, 'log', 96, 52, c => {
    c.fillStyle = '#6b3d22'; c.beginPath(); c.roundRect(8, 8, 80, 42, 18); c.fill();
    for (const y of [17, 27, 39]) line(c, '#4a2614', 3, [[28, y], [52, y + 2], [78, y]]);
    line(c, '#5fa03a', 9, [[24, 9], [44, 7], [64, 10]]); oval(c, 52, 11, 9, 6, '#83c04a');
    oval(c, 19, 29, 13, 20, '#e2ad6a'); oval(c, 19, 29, 9, 14, '#bd7f43'); oval(c, 19, 29, 4.5, 8, '#e2ad6a');
  });
  paint(scene, 'rock', 78, 60, c => {
    shape(c, '#5d5a68', [[4, 58], [10, 28], [30, 6], [54, 10], [72, 34], [75, 58]]);
    shape(c, '#8d8995', [[10, 28], [30, 6], [54, 10], [42, 25], [22, 33]]);
    shape(c, '#474452', [[42, 25], [54, 10], [72, 34], [75, 58], [50, 58]]);
    oval(c, 22, 56, 16, 5, '#5fa03a');
  });
  paint(scene, 'plant', 70, 82, c => {
    line(c, '#2f7a38', 8, [[36, 80], [30, 58], [38, 40]]);
    fern(c, 35, 80, 32, '#256b34', '#3f9140');
    shape(c, '#c0213f', [[36, 42], [4, 26], [10, 8], [36, 26]]);
    shape(c, '#e03a55', [[36, 42], [66, 26], [60, 6], [36, 26]]);
    for (const [x, y] of [[8, 12], [16, 14], [24, 19], [58, 10], [50, 14], [44, 19]]) shape(c, '#fff3d1', [[x - 3, y + 3], [x + 3, y + 3], [x, y - 9]]);
    for (const [x, y] of [[16, 25], [26, 33], [55, 24], [46, 32]]) oval(c, x, y, 2.6, 2.6, '#ffc9b5');
  });
  paint(scene, 'tar', 150, 40, c => {
    oval(c, 75, 18, 74, 17, '#5b3a22'); oval(c, 75, 19, 67, 13, '#17131c');
    oval(c, 52, 15, 24, 4, '#4b4160'); oval(c, 98, 23, 8, 5, '#2c2536'); oval(c, 96, 21, 3, 2, '#8d82a8');
  });
  paint(scene, 'egg', 32, 40, c => {
    oval(c, 16, 21, 13, 17, '#e9a92e'); oval(c, 15, 20, 11.5, 15.5, '#fff3d1');
    oval(c, 11, 14, 3, 4, '#2f9c95'); oval(c, 20, 21, 3.6, 3, '#2f9c95'); oval(c, 12, 28, 3, 2.4, '#2f9c95'); oval(c, 19, 11, 1.8, 2, '#2f9c95');
  });
  paint(scene, 'puff', 24, 24, c => {
    const g = c.createRadialGradient(12, 12, 1, 12, 12, 12);
    g.addColorStop(0, '#fff'); g.addColorStop(1, '#fff0'); c.fillStyle = g; c.fillRect(0, 0, 24, 24);
  });
  paint(scene, 'chip', 10, 10, c => shape(c, '#fff', [[1, 3], [6, 0], [10, 7], [3, 10]]));

  // Scenery, far to near
  paint(scene, 'sky', 16, 512, c => {
    const g = c.createLinearGradient(0, 0, 0, 512);
    [[0, '#2b8078'], [0.35, '#6fb59a'], [0.6, '#f3d58a'], [0.78, '#ffb765'], [1, '#f58a4b']].forEach(s => g.addColorStop(...s));
    c.fillStyle = g; c.fillRect(0, 0, 16, 512);
  });
  paint(scene, 'sun', 360, 360, c => {
    const g = c.createRadialGradient(180, 180, 40, 180, 180, 180);
    g.addColorStop(0, '#fff6c9cc'); g.addColorStop(1, '#ffe49a00'); c.fillStyle = g; c.fillRect(0, 0, 360, 360);
    oval(c, 180, 180, 62, 62, '#fff3bf');
  });
  paint(scene, 'volcano', 620, 320, c => {
    shape(c, '#a5685c', [[0, 320], [120, 226], [210, 110], [262, 30], [282, 38], [306, 28], [334, 40], [352, 32], [400, 112], [490, 228], [620, 320]]);
    shape(c, '#8a4f4e', [[306, 28], [334, 40], [352, 32], [400, 112], [490, 228], [620, 320], [380, 320], [346, 190]]);
    shape(c, '#ff7a33', [[262, 30], [282, 38], [306, 28], [334, 40], [352, 32], [343, 58], [336, 122], [324, 70], [310, 62], [298, 168], [288, 72], [270, 60]]);
    shape(c, '#ffd15c', [[274, 36], [306, 32], [340, 40], [328, 52], [300, 96], [290, 54]]);
  });
  paint(scene, 'longneck', 260, 210, c => {
    const k = '#4f8a72';
    c.strokeStyle = k; c.lineWidth = 24; c.beginPath(); c.moveTo(150, 128); c.bezierCurveTo(200, 110, 186, 50, 214, 30); c.stroke();
    oval(c, 224, 28, 20, 11, k, 0.15); oval(c, 122, 136, 62, 32, k);
    c.lineWidth = 15; c.beginPath(); c.moveTo(76, 130); c.quadraticCurveTo(36, 128, 10, 168); c.stroke();
    for (const x of [84, 108, 142, 164]) line(c, k, 19, [[x, 145], [x, 205]]);
  });

  const layer = (key, draw) => paint(scene, key, TILE, 512, draw);
  layer('far', c => wrap(c, () => {
    const r = seeded(11);
    for (let i = 0; i < 24; i++) oval(c, i * 43, 440 + r() * 24, 52, 52 + r() * 34, '#5f9d7a');
    for (let i = 0; i < 9; i++) palm(c, i * 114 + r() * 40, 470, 130 + r() * 80, (r() - 0.5) * 50, 48, '#4f8a72', '#4f8a72', '#6bab80');
    c.fillStyle = '#5f9d7a'; c.fillRect(0, 440, TILE, 72);
  }));
  layer('mid', c => wrap(c, () => {
    const r = seeded(23);
    for (let i = 0; i < 4; i++) {
      broadleaf(c, i * 256 + 40 + r() * 50, 500, 220 + r() * 70, '#3f5b3e', '#2b7555', '#47935c', r);
      palm(c, i * 256 + 175 + r() * 30, 500, 170 + r() * 90, (r() - 0.5) * 90, 74, '#5d6b41', '#2b7555', '#559f58');
    }
    for (let i = 0; i < 15; i++) fern(c, i * 69, 506, 48 + r() * 26, '#2b7555', '#3b8759');
    c.fillStyle = '#2b7555'; c.fillRect(0, 488, TILE, 24);
  }));
  layer('near', c => wrap(c, () => {
    const r = seeded(31);
    for (let i = 0; i < 16; i++) fern(c, i * 64 + r() * 20, 512, 40 + r() * 32, '#1d5a43', '#2c7447');
    for (let i = 0; i < 8; i++) {
      const x = i * 128 + 30 + r() * 60, y = 470 + r() * 16;
      line(c, '#1d5a43', 3, [[x, 512], [x, y]]);
      for (let p = 0; p < 5; p++) oval(c, x + Math.cos(p * 1.257) * 6, y + Math.sin(p * 1.257) * 6, 5, 5, i % 2 ? '#ff6f7d' : '#ffd15c');
      oval(c, x, y, 3.6, 3.6, '#fff3d1');
    }
  }));
  layer('ground', c => {
    const g = c.createLinearGradient(0, 0, 0, 360);
    g.addColorStop(0, '#8f5a34'); g.addColorStop(1, '#3c2320'); c.fillStyle = g; c.fillRect(0, 10, TILE, 502);
    wrap(c, () => {
      const r = seeded(41);
      for (let i = 0; i < 90; i++) oval(c, r() * TILE, 50 + r() * 440, 5 + r() * 16, 3 + r() * 7, r() > 0.5 ? '#2d191855' : '#c98a4f55');
      // A buried ammonite and bones
      for (const [x, y] of [[210, 84], [760, 200]]) {
        oval(c, x, y, 23, 21, '#d9b98a'); c.strokeStyle = '#8f5a34'; c.lineWidth = 3; c.beginPath();
        for (let a = 0; a < 15; a += 0.3) c.lineTo(x + Math.cos(a) * (19 - a * 1.2), y + Math.sin(a) * (19 - a * 1.2)); c.stroke();
      }
      for (const [x, y] of [[560, 80], [330, 230]]) {
        line(c, '#ecd9ae', 8, [[x, y], [x + 52, y + 12]]);
        for (const [a, b] of [[0, -5], [-3, 5], [53, 6], [51, 17]]) oval(c, x + a, y + b, 7, 6, '#ecd9ae');
      }
      c.fillStyle = '#4d8f35'; c.fillRect(0, 6, TILE, 16);
      for (let i = 0; i < 64; i++) { const x = i * 16; oval(c, x, 21, 9, 5 + r() * 9, '#4d8f35'); }
      c.fillStyle = '#86bf45'; c.fillRect(0, 6, TILE, 6);
      for (let i = 0; i < 100; i++) { const x = r() * TILE; shape(c, '#86bf45', [[x, 9], [x + 3, r() * 4], [x + 6, 9]]); }
    });
  });
  paint(scene, 'canopy', TILE, 256, c => wrap(c, () => {
    const r = seeded(53);
    for (let i = 0; i < 7; i++) {
      const x = i * 146 + r() * 60, l = 70 + r() * 90;
      c.strokeStyle = '#1c5140'; c.lineWidth = 4; c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + 16, l / 2, x, l); c.stroke();
      for (let y = 20; y < l; y += 15) oval(c, x + 6, y, 8, 4, '#2c7447', y % 2 ? 0.6 : -0.6);
    }
    for (let i = 0; i < 22; i++) frond(c, i * 47, -12, Math.PI * (0.2 + 0.6 * r()), 62 + r() * 36, 8, i % 2 ? '#17463a' : '#1d5a43');
  }));
  paint(scene, 'front', 260, 150, c => { fern(c, 130, 156, 116, '#0f3a30', '#16483a'); });
}
