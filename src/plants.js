// Prehistoric plants and rocks, drawn as instanced meshes in square chunks so far ones can be skipped.
import * as THREE from 'three';
import { HALF, VOLCANO, clamp, fbm, heightAt, seeded, slopeAt, smooth, ROCK_GLSL } from './terrain.js';

class Shape {
  constructor() { this.pos = []; this.col = []; }
  tri(a, b, c, color, shade = 1) {
    this.pos.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) this.col.push(color.r * shade, color.g * shade, color.b * shade);
  }
  add(geo, color, top = color) {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, c = new THREE.Color();
    g.computeBoundingBox();
    const { min, max } = g.boundingBox;
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      c.copy(color).lerp(top, (p.getY(i) - min.y) / (max.y - min.y || 1));
      this.col.push(c.r, c.g, c.b);
    }
  }
  // An arched leaf made of paired leaflets.
  frond(x, y, z, yaw, lift, len, droop, wide, dark, light, n = 9) {
    const cx = Math.cos(yaw), sx = Math.sin(yaw), c = new THREE.Color();
    const at = t => {
      const d = len * t * (1 - 0.18 * t * t), h = y + lift * len * t - droop * len * t * t;
      return [x + cx * d, h, z + sx * d];
    };
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1.1) / n, a = at(t0), b = at(Math.min(1, t1)), m = at(Math.min(1, t0 + 0.24));
      const w = wide * len * Math.sin(Math.PI * (0.16 + 0.8 * t0));
      c.copy(dark).lerp(light, t0);
      for (const s of [-1, 1]) this.tri(a, b, [m[0] - sx * w * s, m[1] - w * 0.38, m[2] + cx * w * s], c, s > 0 ? 1.08 : 0.9);
    }
  }
  build(up = 0) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    if (up) { // leaves catch light from above whichever way they face
      const n = g.attributes.normal, v = new THREE.Vector3();
      for (let i = 0; i < n.count; i++) {
        v.fromBufferAttribute(n, i); if (v.y < 0) v.negate();
        v.y += up; v.normalize(); n.setXYZ(i, v.x, v.y, v.z);
      }
    }
    return g;
  }
}

const C = s => new THREE.Color(s);
const rnd = seeded(5);

function trunk(shape, h, r0, r1, bend, color, top) {
  const g = new THREE.CylinderGeometry(r1, r0, h, 8, 9).translate(0, h / 2, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / h, ring = 1 + (Math.round(t * 9) % 2) * 0.12, flare = 1 + 0.9 * Math.pow(1 - t, 8);
    p.setXYZ(i, p.getX(i) * ring * flare + bend * t * t, p.getY(i), p.getZ(i) * ring * flare);
  }
  shape.add(g, color, top);
}

function palm() {
  const s = new Shape();
  trunk(s, 13, 0.5, 0.3, 2.2, C('#7d5d3c'), C('#a98a5c'));
  for (let i = 0; i < 15; i++) {
    const low = i % 3;
    s.frond(2.2, 12.9, 0, i * 2.4, 0.62 - low * 0.32, 6.2 - low * 0.4, 0.85 - low * 0.08, 0.2, C('#2f6b24'), C('#7db33d'), 10);
  }
  return s.build(0.6);
}
function treeFern() {
  const s = new Shape();
  trunk(s, 5, 0.42, 0.3, 0.4, C('#3a2a1e'), C('#5e4630'));
  for (let i = 0; i < 16; i++) s.frond(0.4, 5, 0, i * 2.4, 0.85 - (i % 4) * 0.22, 4.3, 0.95, 0.24, C('#25602b'), C('#64a53a'), 10);
  return s.build(0.6);
}
function conifer() {
  const s = new Shape();
  trunk(s, 25, 0.95, 0.18, 0, C('#7a563d'), C('#8f6a4a'));
  for (let k = 0; k < 10; k++) {
    const y = 9 + k * 1.75, len = 6 * (1 - k / 11.5);
    for (let i = 0; i < 9; i++) s.frond(0, y + (i % 2) * 0.5, 0, i * 0.698 + k * 0.4, 0.22, len, 0.42, 0.24, C('#1d4a30'), C('#3f7a45'), 5);
  }
  return s.build(0.8);
}
function giant() {
  const s = new Shape();
  trunk(s, 14, 1.3, 0.8, 0.6, C('#7d6044'), C('#957652'));
  for (let i = 0; i < 5; i++) { // buttress roots
    const a = i * 1.257, x = Math.cos(a), z = Math.sin(a);
    for (const w of [-0.18, 0.18]) s.tri([x * 0.9, 4.2, z * 0.9], [x * 3.4 - z * w, -0.5, z * 3.4 + x * w], [x * 0.7 - z * w * 3, -0.5, z * 0.7 + x * w * 3], C('#86684a'));
  }
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05, g = new THREE.CylinderGeometry(0.2, 0.5, 7, 6).translate(0, 3.5, 0).rotateZ(-0.95).rotateY(a).translate(0.4, 10.5, 0);
    s.add(g, C('#86684a'));
  }
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4, r = i ? 2.2 + (i % 4) * 1.35 : 0, g = new THREE.IcosahedronGeometry(2.9 + rnd() * 1.1, 1), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const j = 0.84 + 0.32 * fbm(p.getX(k) * 1.3 + i * 9, p.getZ(k) * 1.3 + p.getY(k), 2);
      p.setXYZ(k, p.getX(k) * j * 1.15, p.getY(k) * j * 0.62, p.getZ(k) * j * 1.15);
    }
    g.translate(Math.cos(a) * r, 16.6 - r * 0.42 + rnd(), Math.sin(a) * r);
    s.add(g, C('#24531f'), C('#6fa238'));
  }
  return s.build();
}
function fern() {
  const s = new Shape();
  for (let i = 0; i < 9; i++) s.frond(0, 0, 0, i * 2.4, 1.0 - (i % 3) * 0.25, 1.7, 0.95, 0.24, C('#2c6a2a'), C('#86bd45'), 7);
  return s.build(0.6);
}
function cycad() {
  const s = new Shape();
  trunk(s, 1.1, 0.5, 0.42, 0, C('#4b3826'), C('#6d5234'));
  for (let i = 0; i < 14; i++) s.frond(0, 1, 0, i * 2.4, 0.95 - (i % 4) * 0.25, 2.5, 0.72, 0.13, C('#2d6440'), C('#6da65a'), 9);
  s.add(new THREE.ConeGeometry(0.3, 0.9, 8).translate(0, 1.6, 0), C('#c9702c'), C('#f0b04a'));
  return s.build(0.6);
}
function flower() {
  const s = new Shape();
  for (let i = 0; i < 6; i++) s.frond(0, 0, 0, i * 1.05, 0.5, 0.9, 0.6, 0.24, C('#2f6d2f'), C('#6dab3f'), 4);
  for (let k = 0; k < 3; k++) {
    const x = Math.cos(k * 2.1) * 0.35, z = Math.sin(k * 2.1) * 0.35, y = 0.8 + k * 0.16;
    s.tri([x - 0.03, 0, z], [x + 0.03, 0, z], [x, y, z], C('#4a8a36'));
    for (let p = 0; p < 6; p++) {
      const a = p * 1.047, b = a + 0.9;
      s.tri([x, y - 0.04, z], [x + Math.cos(a) * 0.26, y + 0.12, z + Math.sin(a) * 0.26], [x + Math.cos(b) * 0.26, y + 0.12, z + Math.sin(b) * 0.26], C('#ffffff'));
    }
  }
  return s.build(0.6);
}
function grass() {
  const s = new Shape(), r = seeded(9);
  for (let i = 0; i < 11; i++) {
    const a = r() * 6.28, d = r() * 0.85, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 0.45 + r() * 0.55, w = 0.06, t = r() * 6.28;
    s.tri([x - Math.cos(t) * w, 0, z - Math.sin(t) * w], [x + Math.cos(t) * w, 0, z + Math.sin(t) * w], [x + Math.sin(t) * 0.25, h, z + 0.12], C('#7fa83f'), 0.8 + r() * 0.35);
  }
  return s.build(2.5);
}
// Big bumps, then ledges and cracks, all real shape.
function rock(light) {
  const s = new Shape(), g = new THREE.IcosahedronGeometry(1, light ? 4 : 6), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i), b = p.getY(i), c = p.getZ(i), ridge = 1 - Math.abs(2 * fbm(a * 2.1 + b * 1.3 + 9, c * 2.1 - b * 1.7 + 3, 2) - 1);
    const j = 0.6 + 0.7 * fbm(a * 1.1 + 4, b * 1.1 + c * 1.7, 2) + 0.2 * ridge * ridge + 0.1 * fbm(a * 5 + b * 2, c * 5 - b * 3, 2);
    p.setXYZ(i, p.getX(i) * j * 1.25, p.getY(i) * j * 0.85, p.getZ(i) * j);
  }
  s.add(g, C('#5f574e'), C('#a0968a'));
  const o = s.build(), q = o.attributes.position, n = o.attributes.normal, sum = new Map(), key = i => `${q.getX(i).toFixed(3)},${q.getY(i).toFixed(3)},${q.getZ(i).toFixed(3)}`; // round the small edges
  for (let i = 0; i < q.count; i++) { const k = key(i), v = sum.get(k) || new THREE.Vector3(); v.x += n.getX(i); v.y += n.getY(i); v.z += n.getZ(i); sum.set(k, v); }
  for (let i = 0; i < q.count; i++) { const v = sum.get(key(i)), l = v.length() || 1; n.setXYZ(i, v.x / l, v.y / l, v.z / l); }
  return o;
}

const steepOk = (x, z, max) => slopeAt(x, z) < max;
const fromVolcano = (x, z) => Math.hypot(x - VOLCANO.x, z - VOLCANO.z);

// life: how long a tree lives, in seconds of world time.
// count: tries over the whole island. far: draw distance. r: trunk radius for collisions.
const KINDS = [
  { make: giant, name: 'giant tree', life: 3600, count: 330, size: [0.8, 1.45], far: 2000, r: 1.5, shadow: true, ok: (x, z, h, n) => h > 4 && n > 0.46 && steepOk(x, z, 0.5) && fromVolcano(x, z) > 150 },
  { make: conifer, name: 'conifer', life: 3000, count: 520, size: [0.7, 1.25], far: 2000, r: 1.0, shadow: true, ok: (x, z, h, n) => h > 8 && n < 0.56 && steepOk(x, z, 0.75) && fromVolcano(x, z) > 105 },
  { make: palm, name: 'palm', life: 2100, count: 620, size: [0.7, 1.15], far: 2000, r: 0.6, shadow: true, ok: (x, z, h) => h > 1.3 && h < 8 && steepOk(x, z, 0.45) },
  { make: treeFern, name: 'tree fern', life: 1500, count: 650, size: [0.7, 1.3], far: 600, r: 0.5, shadow: true, ok: (x, z, h, n) => h > 2.5 && n > 0.42 && steepOk(x, z, 0.6) && fromVolcano(x, z) > 120 },
  { make: cycad, count: 900, size: [0.6, 1.2], far: 330, shadow: true, ok: (x, z, h) => h > 2 && h < 26 && steepOk(x, z, 0.6) && fromVolcano(x, z) > 110 },
  { make: rock, count: 700, size: [0.5, 2.6], far: 600, r: 0.9, shadow: true, tilt: true, ok: (x, z, h, n) => h > -1.5 && (n < 0.42 || h < 1 || fromVolcano(x, z) < 150) && fromVolcano(x, z) > 40 },
  { make: fern, count: 7500, size: [0.6, 1.5], far: 170, ok: (x, z, h, n) => h > 2.2 && n > 0.4 && steepOk(x, z, 0.7) && fromVolcano(x, z) > 110 },
  { make: flower, count: 3200, size: [0.8, 1.4], far: 130, colors: ['#ff6f7d', '#ffd15c', '#fff3d1', '#c77bff', '#ff9a3d'], ok: (x, z, h, n) => h > 2.4 && n < 0.52 && steepOk(x, z, 0.4) && fromVolcano(x, z) > 140 },
  { make: grass, count: 62000, size: [0.8, 1.7], far: 115, ok: (x, z, h) => h > 2.3 && steepOk(x, z, 0.55) && fromVolcano(x, z) > 120 },
];

export { fern as fernShape, flower as flowerShape };

export function makePlants(scene, shared, light) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide });
  const low = mat.clone(), dress = (s, cut) => {
    s.uniforms.uTime = shared.uTime; s.uniforms.uSee = shared.uSee; if (cut) s.uniforms.uMow = shared.uMow;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;varying float vTall;' + (cut ? 'uniform vec3 uMow;' : ''))
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vTall=0.;
        #ifdef USE_INSTANCING
        ${cut ? 'transformed.y*=mix(.28,1.,smoothstep(uMow.z*.75,uMow.z+.1,distance(instanceMatrix[3].xz,uMow.xy)));' : ''}
        vTall=(mat3(instanceMatrix)*position).y;
        float bend=min(position.y*.02,.35)*length(position.xz)*.25+min(position.y,1.5)*.02;
        transformed.x+=sin(uTime*1.6+instanceMatrix[3].x*.15+position.z)*bend;
        transformed.z+=cos(uTime*1.3+instanceMatrix[3].z*.15+position.x)*bend;
        #endif`);
    // Trees and tall leaves open up where they stand between the camera and the animal. uSee: distance, half width.
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 uSee;varying float vTall;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        if(vTall>1.7&&vViewPosition.z<uSee.x){
          float edge=length(vViewPosition.xy)/(uSee.y*(.3+.7*vViewPosition.z/uSee.x));
          if(edge<.75+.35*fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584)))))discard;
        }`);
    // Light both faces of a leaf the same way.
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
  };
  mat.onBeforeCompile = s => dress(s, false); low.onBeforeCompile = s => dress(s, true); // low plants can be kept short around a story scene
  low.customProgramCacheKey = () => 'low';
  const stone = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  stone.onBeforeCompile = s => { // the rock photo, laid on from three sides
    for (const k of ['uRock', 'uRockH', 'uRockOn']) s.uniforms[k] = shared[k];
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO,vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position*length(instanceMatrix[0].xyz)+instanceMatrix[3].xyz*.37;vON=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO,vON;' + ROCK_GLSL)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 w=sides(normalize(vON)),q=vO*3.2;if(uRockOn>0.)diffuseColor.rgb*=rockC3(q,w)*1.1;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(uRockOn>0.)normal=bumpy(-vViewPosition,normal,q,w,.4);');
  };
  const r = seeded(77), chunks = [], solids = new Map(), CH = 100, trees = [], falling = new Set();
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(), tint = new THREE.Color();

  const cellKey = (x, z) => Math.floor(x / 20) + ',' + Math.floor(z / 20);
  function addSolid(o) {
    o.key = cellKey(o.x, o.z);
    if (!solids.has(o.key)) solids.set(o.key, []);
    solids.get(o.key).push(o); return o;
  }
  function moveSolid(o, x, z) {
    const list = solids.get(o.key); list.splice(list.indexOf(o), 1);
    o.x = x; o.z = z; addSolid(o);
  }
  function near(x, z, radius, visit) {
    const n = Math.ceil(radius / 20), i = Math.floor(x / 20), j = Math.floor(z / 20);
    for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) for (const s of solids.get((i + a) + ',' + (j + b)) || []) if (Math.hypot(s.x - x, s.z - z) < radius) visit(s);
  }

  // ---- The living forest: seedlings grow, old trees fall, and new ones sprout near a parent.
  const treeSize = t => t.s * (0.07 + 0.93 * smooth(0, 0.32, t.age / t.life)) * (1 - 0.3 * t.eaten);
  let bare = null; // a place where no tree may stand
  function drawTree(t) {
    if (bare?.(t.x, t.z)) { t.shown = treeSize(t); t.mesh.setMatrixAt(t.i, m.makeScale(0, 0, 0)); t.mesh.instanceMatrix.needsUpdate = true; t.solid.r = 0; return; }
    const s = t.shown = treeSize(t);
    e.set((t.w - 0.5) * 0.12, t.a, 0); q.setFromEuler(e);
    if (t.fall) q.premultiply(tip.setFromAxisAngle(v.set(Math.cos(t.a), 0, Math.sin(t.a)), Math.min(1, t.fall) ** 2 * 1.5));
    const rot = t.fall > 8 ? Math.max(0.01, 1 - (t.fall - 8) / 6) : 1; // a fallen trunk rots away
    t.mesh.setMatrixAt(t.i, m.compose(v.set(t.x, heightAt(t.x, t.z) - 0.12 * s, t.z), q, sc.set(s * rot, s, s * rot)));
    t.mesh.instanceMatrix.needsUpdate = true;
    t.solid.r = t.fall ? 0 : t.kind.r * s;
  }
  const tip = new THREE.Quaternion();
  function sprout(t) {
    const kin = t.group[Math.floor(Math.random() * t.group.length)];
    for (let n = 0; n < 10; n++) {
      const a = Math.random() * 6.28, d = 7 + Math.random() * 30, x = kin.x + Math.cos(a) * d, z = kin.z + Math.sin(a) * d, h = heightAt(x, z);
      if (Math.abs(x) > HALF - 20 || Math.abs(z) > HALF - 20 || !t.kind.ok(x, z, h, fbm(x / 35 + 11, z / 35 + 3, 3))) continue;
      if (bare?.(x, z)) continue;
      let crowd = 0; near(x, z, 13, () => crowd++);
      if (crowd > 3) continue; // too crowded to get any light
      t.x = x; t.z = z; moveSolid(t.solid, x, z); break;
    }
    t.age = 0; t.fall = 0; t.eaten = 0; t.a = Math.random() * 6.28; t.life = t.kind.life * (0.7 + Math.random() * 0.6);
    drawTree(t);
  }
  let cursor = 0;
  const forest = { fallen: 0, sprouted: 0 };
  function grow(dt, rain) {
    const n = Math.max(1, Math.ceil(trees.length * dt / 5)); // every tree gets a turn about every five seconds
    for (let i = 0; i < Math.min(n, trees.length); i++) {
      const t = trees[cursor = (cursor + 1) % trees.length];
      if (t.fall) continue;
      t.age += dt * trees.length / n * (0.75 + rain * 0.6); t.eaten = Math.max(0, t.eaten - 0.03);
      if (t.age > t.life) { t.fall = 0.001; falling.add(t); forest.fallen++; } else if (Math.abs(treeSize(t) - t.shown) > 0.012 * t.s) drawTree(t);
    }
    for (const t of falling) {
      t.fall += t.fall < 1 ? dt * 0.4 : dt * 0.35;
      if (t.fall > 13.9) { falling.delete(t); sprout(t); forest.sprouted++; } else if (t.fall < 1.2 || t.fall > 8) drawTree(t);
    }
  }

  for (const k of KINDS) {
    const geo = k.make(light), cells = new Map(), side = k.far > 500 ? CH * 2 : CH;
    const count = k.r ? k.count : Math.round(k.count * (light ? 0.5 : 1));
    for (let i = 0; i < count; i++) {
      for (let tries = 0; tries < 6; tries++) {
        const x = (r() * 2 - 1) * (HALF - 20), z = (r() * 2 - 1) * (HALF - 20), h = heightAt(x, z);
        if (!k.ok(x, z, h, fbm(x / 35 + 11, z / 35 + 3, 3))) continue;
        const s = k.size[0] + r() * (k.size[1] - k.size[0]), id = Math.floor((x + HALF) / side) + ',' + Math.floor((z + HALF) / side);
        if (!cells.has(id)) cells.set(id, []);
        const one = [x, h - (k.tilt ? 0.15 : 0.12) * s, z, s, r() * 6.28, r()];
        cells.get(id).push(one);
        if (k.r) one.solid = addSolid({ x, z, r: k.r * s });
        break;
      }
    }
    for (const list of cells.values()) {
      const mesh = new THREE.InstancedMesh(geo, k.tilt ? stone : k.r ? mat : low, list.length), mid = new THREE.Vector3();
      list.forEach(([x, y, z, s, a, w], i) => {
        e.set(k.tilt ? w - 0.5 : (w - 0.5) * 0.12, a, k.tilt ? 0.3 - w * 0.5 : 0);
        mesh.setMatrixAt(i, m.compose(v.set(x, y, z), q.setFromEuler(e), sc.setScalar(s)));
        if (k.colors) tint.set(k.colors[Math.floor(w * k.colors.length)]); else tint.setHSL(0.16 + w * 0.12, 0.25, clamp(0.68 + w * 0.3, 0, 1));
        if (k.tilt) tint.setScalar(0.75 + w * 0.3);
        if (list[i].solid && !k.life) list[i].solid.rock = { mesh, i };
        mesh.setColorAt(i, tint); mid.x += x / list.length; mid.z += z / list.length;
      });
      if (k.life) {
        const group = [];
        list.forEach((o, i) => {
          const life = k.life * (0.7 + r() * 0.6), t = { mesh, i, kind: k, group, x: o[0], z: o[2], s: o[3], a: o[4], w: o[5], solid: o.solid, life, age: life * r() ** 0.8, fall: 0, eaten: 0 };
          group.push(t); trees.push(t); o.solid.tree = t; drawTree(t);
        });
      }
      if (!k.r) mesh.layers.set(1); // small plants are left out of the mirror picture
      mesh.castShadow = !!k.shadow; mesh.receiveShadow = true;
      mesh.computeBoundingSphere(); mesh.boundingSphere.radius += 25;
      scene.add(mesh); chunks.push({ mesh, mid, far: (light ? 0.8 : 1) * k.far + side * 0.6 });
    }
  }
  for (let i = trees.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [trees[i], trees[j]] = [trees[j], trees[i]]; }
  return {
    // Takes trees and rocks inside a circle off the stage. Returns a function that puts them back.
    clear(x, z, radius) {
      const back = [];
      near(x, z, radius, s => {
        const o = s.tree || s.rock, was = new THREE.Matrix4(), r0 = s.r; if (!o) return;
        o.mesh.getMatrixAt(o.i, was); o.mesh.setMatrixAt(o.i, new THREE.Matrix4().makeScale(0, 0, 0)); o.mesh.instanceMatrix.needsUpdate = true; s.r = 0;
        back.push(() => { o.mesh.setMatrixAt(o.i, was); o.mesh.instanceMatrix.needsUpdate = true; s.r = r0; });
      });
      return () => back.forEach(f => f());
    },
    keepBare(test) { bare = test; for (const t of trees) if (test(t.x, t.z)) drawTree(t); },
    mat, low, stone, trees, grow, forest, near,
    update(px, pz) { for (const c of chunks) c.mesh.visible = Math.hypot(c.mid.x - px, c.mid.z - pz) < c.far; },
    block(x, z, r) { addSolid({ x, z, r }); },
    // Pushes a circle out of trunks and rocks.
    collide(p, radius) {
      const i = Math.floor(p.x / 20), j = Math.floor(p.z / 20);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const s of solids.get((i + a) + ',' + (j + b)) || []) {
        const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz) || 0.01, min = s.r + radius;
        if (d < min) { p.x = s.x + dx / d * min; p.z = s.z + dz / d * min; }
      }
    },
  };
}
