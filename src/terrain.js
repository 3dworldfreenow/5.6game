// The island: height map, ground mesh, sea and lava. 1 unit = 1 metre, sea level is y = 0.
import * as THREE from 'three';

export const HALF = 450;            // the ground mesh spans -HALF..HALF
const CELLS = 225, CELL = (HALF * 2) / CELLS;
export const VOLCANO = { x: -205, z: -215 };
const LAKE = { x: 110, z: 40 };
const RIVER = [[-120, -120], [-60, -60], [10, -45], [60, 10], [110, 40], [175, 85], [215, 160], [300, 210], [420, 270]];

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export function seeded(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(x, y) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return lerp(lerp(hash(ix, iy), hash(ix + 1, iy), u), lerp(hash(ix, iy + 1), hash(ix + 1, iy + 1), u), v);
}
export function fbm(x, y, n = 4) {
  let s = 0, a = 0.5, t = 0;
  for (let i = 0; i < n; i++) { s += a * noise(x, y); t += a; a *= 0.5; x = x * 2.03 + 17; y = y * 2.03 + 9; }
  return s / t;
}

function riverDistance(x, z) {
  let best = 1e9;
  for (let i = 1; i < RIVER.length; i++) {
    const [ax, az] = RIVER[i - 1], [bx, bz] = RIVER[i], dx = bx - ax, dz = bz - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}

function shapeHeight(x, z) {
  const edge = Math.hypot(x, z) + (fbm(x / 90 + 5, z / 90 + 5) - 0.5) * 130;
  const land = 1 - smooth(300, 425, edge);
  let h = 3.5 + Math.pow(fbm(x / 120 + 31, z / 120 + 7), 2.2) * 62 + fbm(x / 22, z / 22, 3) * 2.4;
  h = lerp(-16, h, land);
  const v = Math.hypot(x - VOLCANO.x, z - VOLCANO.z);
  const ridge = 1 + (fbm(x / 26 + 60, z / 26, 3) - 0.5) * 0.35 * smooth(15, 70, v);
  h += 135 * Math.pow(Math.max(0, 1 - v / 185), 1.7) * ridge;
  if (v < 24) h -= (24 - v) * 1.5;
  const bend = (fbm(x / 30 + 3, z / 30 + 80, 2) - 0.5) * 22;
  h = lerp(-2.6, h, smooth(7, 46, riverDistance(x, z) + bend * 0.5));
  h = lerp(-6, h, smooth(32, 92, Math.hypot(x - LAKE.x, z - LAKE.z) + bend));
  return h;
}

const row = CELLS + 1;
const grid = new Float32Array(row * row);
for (let j = 0; j < row; j++) for (let i = 0; i < row; i++) grid[j * row + i] = shapeHeight(i * CELL - HALF, j * CELL - HALF);

// Exact height of the ground mesh (same triangle split), so feet never sink or float.
export function heightAt(x, z) {
  const gx = clamp((x + HALF) / CELL, 0, CELLS - 0.001), gz = clamp((z + HALF) / CELL, 0, CELLS - 0.001);
  const i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j, k = j * row + i;
  const a = grid[k], d = grid[k + 1], b = grid[k + row], c = grid[k + row + 1];
  return fx + fz < 1 ? a + fx * (d - a) + fz * (b - a) : c + (1 - fx) * (b - c) + (1 - fz) * (d - c);
}
export function slopeAt(x, z) {
  return Math.hypot(heightAt(x + 3, z) - heightAt(x - 3, z), heightAt(x, z + 3) - heightAt(x, z - 3)) / 6;
}

const SAND = new THREE.Color('#e3c98c'), WET = new THREE.Color('#8f7f52'), GRASS = new THREE.Color('#6f9a38'), JUNGLE = new THREE.Color('#3f7430');
const DRY = new THREE.Color('#a9a04a'), ROCK = new THREE.Color('#857868'), ASH = new THREE.Color('#4a4043');

export function groundColor(x, z, h, slope, out) {
  const n = fbm(x / 35 + 11, z / 35 + 3, 3);
  out.copy(GRASS).lerp(JUNGLE, smooth(0.42, 0.6, n)).lerp(DRY, smooth(0.56, 0.3, n) * 0.55);
  out.lerp(SAND, 1 - smooth(1.4, 3.4, h + n * 1.4)).lerp(WET, 1 - smooth(-1.2, 0.5, h));
  out.lerp(ROCK, smooth(0.55, 0.95, slope));
  return out.lerp(ASH, 1 - smooth(75, 135, Math.hypot(x - VOLCANO.x, z - VOLCANO.z) + n * 45));
}

const NOISE_GLSL = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}`;

export function makeGround() {
  const geo = new THREE.PlaneGeometry(HALF * 2, HALF * 2, CELLS, CELLS).rotateX(-Math.PI / 2);
  const p = geo.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    p.setY(i, grid[i]);
    groundColor(p.getX(i), p.getZ(i), grid[i], slopeAt(p.getX(i), p.getZ(i)), c).toArray(col, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  mat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vGround;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround=position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vGround;' + NOISE_GLSL)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float g=vnoise(vGround*.35)*.45+vnoise(vGround*1.7)*.33+vnoise(vGround*7.)*.22;
        diffuseColor.rgb*=.66+.68*g;`);
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

export function makeWater(shared) {
  const data = new Uint8Array(row * row);
  for (let i = 0; i < data.length; i++) data[i] = clamp((grid[i] + 12) / 16, 0, 1) * 255;
  const depth = new THREE.DataTexture(data, row, row, THREE.RedFormat);
  depth.unpackAlignment = 1; depth.magFilter = depth.minFilter = THREE.LinearFilter; depth.needsUpdate = true;
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { ...shared, uDepth: { value: depth } },
    vertexShader: `varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform sampler2D uDepth;uniform float uTime;uniform vec3 uSunDir,uSunColor,uHorizon,uZenith;uniform float uDay,uFog;varying vec3 vP;${NOISE_GLSL}
    float wave(vec2 p){return vnoise(p*.22+uTime*.35)+.6*vnoise(p*.55-uTime*.5)+.3*vnoise(p*1.6+uTime*.9);}
    void main(){
      vec2 uv=(vP.xz+${HALF.toFixed(1)})/${(HALF * 2).toFixed(1)};
      float ground=texture2D(uDepth,clamp(uv,0.,1.)).r*16.-12.;
      if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.)ground=-12.;
      float d=max(0.,-ground);float dist=distance(cameraPosition,vP);
      float e=.35,w=wave(vP.xz);float k=.55/(1.+dist*.012);
      vec3 n=normalize(vec3((w-wave(vP.xz+vec2(e,0.)))*k,1.,(w-wave(vP.xz+vec2(0.,e)))*k));
      vec3 v=normalize(cameraPosition-vP);
      float fres=.04+.75*pow(1.-max(dot(n,v),0.),4.);
      vec3 body=mix(vec3(.10,.50,.47),vec3(.015,.15,.25),smoothstep(.5,8.,d))*(.12+.88*uDay);
      vec3 r=reflect(-v,n);vec3 sky=mix(uHorizon,uZenith,smoothstep(0.,.6,abs(r.y)));
      vec3 c=mix(body,sky,fres);
      c+=uSunColor*pow(max(dot(r,uSunDir),0.),220.)*2.2;
      float foam=smoothstep(.55,0.,d+.32*sin(uTime*1.3+vnoise(vP.xz*.2)*6.)-.12)*smoothstep(.35,.7,vnoise(vP.xz*1.3+uTime*.3));
      c=mix(c,vec3(.95)*(.2+.8*uDay),foam*.75);
      float f=1.-exp(-uFog*uFog*dist*dist);
      c=mix(c,uHorizon,f);
      gl_FragColor=vec4(c,mix(smoothstep(0.,2.6,d)*.4+.5,1.,max(fres,f)));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000).rotateX(-Math.PI / 2), mat);
  mesh.renderOrder = 1;
  return mesh;
}

// A glowing pool in the crater, and streams that follow the ground downhill.
export function makeLava(shared) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: shared,
    vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float uTime;varying vec2 vUv;${NOISE_GLSL}
    void main(){float n=vnoise(vec2(vUv.x*3.,vUv.y*2.-uTime*.35))*.6+vnoise(vec2(vUv.x*9.,vUv.y*7.-uTime*.8))*.4;
      float side=1.-pow(abs(vUv.x*2.-1.),2.);
      vec3 c=mix(vec3(.22,.03,.01),vec3(3.2,.75,.08),smoothstep(.25,.62,n*side+.12));
      gl_FragColor=vec4(c+vec3(1.5,1.,.2)*smoothstep(.62,.85,n*side),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  const group = new THREE.Group();
  const pool = new THREE.Mesh(new THREE.CircleGeometry(20, 32).rotateX(-Math.PI / 2), mat);
  pool.position.set(VOLCANO.x, heightAt(VOLCANO.x, VOLCANO.z) + 12, VOLCANO.z);
  group.add(pool);
  for (const [angle, len] of [[0.75, 105], [1.9, 80], [-0.5, 70]]) {
    const pos = [], uv = [], idx = [], n = 60;
    for (let i = 0; i <= n; i++) {
      const d = 17 + (i / n) * len, a = angle + Math.sin(d * 0.07) * 0.13, w = 3.6 * (1 - (i / n) * 0.7);
      for (const s of [-1, 0, 1]) {
        const x = VOLCANO.x + Math.cos(a) * d - Math.sin(a) * w * s, z = VOLCANO.z + Math.sin(a) * d + Math.cos(a) * w * s;
        pos.push(x, heightAt(x, z) + (s ? 0.05 : 1.0), z); uv.push((s + 1) / 2, d / 9);
      }
      if (i < n) for (const o of [0, 1]) { const k = i * 3 + o; idx.push(k, k + 1, k + 3, k + 1, k + 4, k + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    group.add(new THREE.Mesh(g, mat));
  }
  return group;
}

// Top-down picture of the island for the minimap.
export function drawMap(size) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(size, size), c = new THREE.Color();
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const x = (i / size) * HALF * 2 - HALF, z = (j / size) * HALF * 2 - HALF, h = heightAt(x, z), k = (j * size + i) * 4;
    if (h < 0) c.set('#2f93a0').lerp(new THREE.Color('#1c5f7c'), clamp(-h / 8, 0, 1));
    else groundColor(x, z, h, slopeAt(x, z), c).multiplyScalar(clamp(1 + (h - heightAt(x + 5, z + 5)) * 0.07, 0.6, 1.5));
    if (Math.hypot(x - VOLCANO.x, z - VOLCANO.z) < 20) c.set('#ff6a1f');
    const rgb = c.clone().convertLinearToSRGB();
    img.data.set([rgb.r * 255, rgb.g * 255, rgb.b * 255, 255], k);
  }
  ctx.putImageData(img, 0, 0);
  return cv;
}
