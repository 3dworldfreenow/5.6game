// The things of the ABC game as they look in real life: scans and models from real/ (makers in real/CREDITS.md),
// and a few that are made here (sun, rainbow, volcano, juice, kite, fish bowl, the queen's gown).
// Everything is as in toys.js: the foot is at y = 0 and it looks along +z. Until a model is here, the game shows its simple toy.
import * as THREE from 'three';

const PI = Math.PI, V = (...a) => new THREE.Vector3(...a), rad = d => d * PI / 180;
export const uT = { value: 0 };
export const raw = { value: 0 }; // 1 while look.js collects light first and makes the screen colours at the end
const LIGHT = 'if(uRaw>.5)gl_FragColor.rgb=pow(max(gl_FragColor.rgb,0.),vec3(2.2))*1.35;';
let renderer, ENV, loader, twin; const files = {}, made = {}, wait = {}, tex = {};
export function setup(r) { renderer = r; }

// ---------- Light that things mirror: sky above, meadow below, a bright sun ----------
function env() {
  if (ENV) return ENV; const s = new THREE.Scene(), g = new THREE.SphereGeometry(10, 32, 24);
  s.add(new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){vec3 n=normalize(p);vec3 c=n.y>0.?mix(vec3(.95,.98,1.),vec3(.38,.62,.95),pow(n.y,.6)):mix(vec3(.42,.5,.3),vec3(.16,.2,.1),pow(-n.y,.5));c+=vec3(1.,.92,.78)*(pow(max(dot(n,normalize(vec3(-.4,.7,.6))),0.),40.)*9.);c+=.5*pow(max(dot(n,normalize(vec3(.7,.35,.6))),0.),12.);gl_FragColor=vec4(c,1.);}' })));
  const p = new THREE.PMREMGenerator(renderer), was = renderer.getRenderTarget(); ENV = p.fromScene(s, .02).texture; renderer.setRenderTarget(was); p.dispose(); g.dispose(); return ENV;
}
const PLAIN = { bark: '#5f5640', rock: '#836950', sand: '#938163', wood: '#cdc9c4' };
export function picture(name, repeat = true) {
  return tex[name] ||= (() => { // A plain colour stands in until the picture is here, and stays if it never comes.
    const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 4; x.fillStyle = PLAIN[name] || '#888'; x.fillRect(0, 0, 4, 4); const t = new THREE.CanvasTexture(c);
    new THREE.ImageLoader().load(`real/tx/${name}.webp`, i => { t.dispose(); t.image = i; t.needsUpdate = true; }, undefined, () => {});
    t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; })();
}
const shine = (m, k = .55) => { m.envMap = env(); m.envMapIntensity = k; return m; };
const std = o => shine(new THREE.MeshStandardMaterial(o), o.envMapIntensity ?? .5);
const mesh = (g, m, x = 0, y = 0, z = 0, shadow = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = true; return o; };
const soft = () => tex.soft ||= (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.45, '#ffffff88'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const puff = (size, color, opacity = 1, add) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft(), color, opacity, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending })); s.scale.setScalar(size); return s; };

// ---------- Loading ----------
async function file(n) {
  return files[n] ||= (async () => {
    if (!loader) loader = Promise.all([import('../lib/loaders/GLTFLoader.js'), import('../lib/libs/meshopt_decoder.module.js'), import('../lib/utils/SkeletonUtils.js')]).then(([a, b, c]) => { twin = c.clone; return new a.GLTFLoader().setMeshoptDecoder(b.MeshoptDecoder); });
    const L = await loader; return L.loadAsync(`real/${n}.glb`);
  })().catch(e => { delete files[n]; throw e; });
}
// Fixed shapes are turned, sized and put on their foot once, in plain numbers, so that shaders can use the real place of a point.
function settle(gltf, { rot = [0, 0, 0], h, look }) {
  const s = gltf.scene, list = []; s.updateMatrixWorld(true); const turn = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot.map(rad), 'YXZ')), all = new THREE.Box3();
  s.traverse(o => {
    if (!o.isMesh) return; const g = new THREE.BufferGeometry(), A = o.geometry.attributes, n = A.position.count, M = turn.clone().multiply(o.matrixWorld), N = new THREE.Matrix3().getNormalMatrix(M), p = new Float32Array(n * 3), q = new Float32Array(n * 3), v = V();
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(A.position, i).applyMatrix4(M).toArray(p, i * 3); if (A.normal) v.fromBufferAttribute(A.normal, i).applyMatrix3(N).normalize().toArray(q, i * 3); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q, 3)); if (A.uv) { const u = new Float32Array(n * 2); for (let i = 0; i < n; i++) { u[i * 2] = A.uv.getX(i); u[i * 2 + 1] = A.uv.getY(i); } g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); }
    if (o.geometry.index) g.setIndex(new THREE.BufferAttribute(o.geometry.index.array, 1)); if (!A.normal) g.computeVertexNormals(); g.computeBoundingBox(); all.union(g.boundingBox); let m = o.material; if (m.isMeshBasicMaterial) m = new THREE.MeshStandardMaterial({ name: m.name, map: m.map, color: m.color, side: m.side, transparent: m.transparent, alphaTest: m.alphaTest, roughness: .6 }); m.vertexColors = false; list.push([g, m, o.name]);
  });
  const size = all.getSize(V()), k = h / size.y, c = all.getCenter(V()), root = new THREE.Group(), fit = new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(-c.x, -all.min.y, -c.z));
  for (const [g, m, name] of list) { g.applyMatrix4(fit); shine(m, .5); if (m.metalness === 1 && !m.metalnessMap) m.metalness = 0; look?.(m, name, g); const o = mesh(g, m); o.name = name; root.add(o); } return root;
}
// Lets a fixed scan breathe and move its head and tail. Each bend: [axis, from, to, pivot, turn axis, angle, speed].
function alive(m, bends, breath = .008) {
  const f = n => Number(n).toFixed(4), code = bends.map(([a, from, to, p, ax, ang, sp], i) => `{float w=clamp((position.${a}-(${f(from)}))/(${f(to - from)}),0.,1.);w=w*w*(3.-2.*w);float r=w*${f(ang)}*(sin(uT*${f(sp)}+ph+${i}.)+.35*sin(uT*${f(sp * 2.3)}+ph));float c=cos(r),s=sin(r);vec3 P=vec3(${p.map(f)});transformed-=P;transformed.${{ y: 'xz', x: 'yz', z: 'xy' }[ax]}=mat2(c,s,-s,c)*transformed.${{ y: 'xz', x: 'yz', z: 'xy' }[ax]};transformed+=P;}`).join('');
  m.onBeforeCompile = s => { s.uniforms.uT = uT; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nfloat ph=modelMatrix[3].x*1.7;transformed+=normal*${f(breath)}*sin(uT*2.1+ph);${code}`); }; m.customProgramCacheKey = () => code; return m;
}
const cutOut = (m, a = .4) => { m.transparent = false; m.alphaTest = a; m.depthWrite = true; m.side = THREE.DoubleSide; };

// ---------- Made here ----------
const NOISE = 'float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float no(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}float fb(vec3 p){return no(p)*.5+no(p*2.1)*.27+no(p*4.3)*.15+no(p*8.7)*.08;}';
function sun() {
  const g = new THREE.Group(), glow = [puff(4.4, '#ff9a2e', .5, true), puff(2.7, '#ffd27a', .8, true)]; for (const s of glow) { s.position.set(0, .8, -.1); s.name = 'glow'; g.add(s); }
  g.add(mesh(new THREE.SphereGeometry(.8, 48, 32), new THREE.ShaderMaterial({ uniforms: { uT, uRaw: raw }, vertexShader: 'varying vec3 p,n;void main(){p=position;n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float uT,uRaw;varying vec3 p,n;${NOISE}void main(){float a=fb(p*5.+vec3(0.,uT*.12,uT*.08)),b=fb(p*13.-vec3(uT*.2,0.,uT*.1));float k=a*.75+b*.45;vec3 c=mix(vec3(1.,.3,.01),vec3(1.,.8,.2),smoothstep(.3,.85,k));float r=max(n.z,0.);c*=.72+.5*r;c+=vec3(1.,.5,.12)*pow(1.-r,3.)*.8;gl_FragColor=vec4(c*1.1,1.);${LIGHT}}` }), 0, .8, 0, false)); return g;
}
function rainbow() {
  const g = new THREE.Group(), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uRaw: raw }, vertexShader: 'varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float uRaw;varying vec2 v;vec3 sp(float t){vec3 c=vec3(smoothstep(.42,.8,t)+.55*smoothstep(.2,0.,t),smoothstep(.18,.48,t)*(1.-smoothstep(.62,.98,t)),smoothstep(0.,.18,t)*(1.-smoothstep(.36,.6,t))+.35*smoothstep(.2,0.,t));return c;}void main(){float r=length(v),t=(r-1.12)/.4,a=smoothstep(-.02,.12,t)*smoothstep(1.02,.86,t),e=smoothstep(-.02,.5,v.y);float in_=smoothstep(1.2,.2,r)*.0;vec3 c=sp(clamp(t,0.,1.))*1.15+.06;float t2=1.-(r-1.72)/.24,b=smoothstep(0.,.3,t2)*smoothstep(1.,.7,t2)*.22;gl_FragColor=vec4(mix(c,sp(clamp(t2,0.,1.))+.1,step(1.62,r)),max(a*.88,b)*e);if(gl_FragColor.a<.01)discard;' + LIGHT + '}' });
  g.add(mesh(new THREE.PlaneGeometry(4.2, 2.1).translate(0, 1.05, 0), m, 0, 0, 0, false)); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const p = puff(.7 + i % 3 * .22, '#fff', .34); p.position.set(s * (1.32 + (i - 2) * .16), .12 + i % 2 * .12, .05 + i * .02); g.add(p); }
  const n = 140, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([(Math.random() - .5) * 3.6, Math.random() * 1.9, (Math.random() - .5) * .6], i * 3); const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(a, 3));
  g.add(new THREE.Points(q, new THREE.ShaderMaterial({ uniforms: { uT }, transparent: true, depthWrite: false, vertexShader: 'uniform float uT;void main(){vec3 p=position;p.y=mod(p.y-uT*.9,1.9);vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=34./-m.z;}', fragmentShader: 'void main(){float d=length((gl_PointCoord-.5)*vec2(3.2,1.));if(d>.5)discard;gl_FragColor=vec4(.86,.95,1.,.5*(1.-d*2.));}' }))); return g;
}
const rnd = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }, val = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (rnd(i, j) * (1 - a) + rnd(i + 1, j) * a) * (1 - b) + (rnd(i, j + 1) * (1 - a) + rnd(i + 1, j + 1) * a) * b; };
function volcano() {
  const N = 128, M = 64, p = [], uv = [], hot = [], idx = [], ridge = (a, r) => { const x = Math.cos(a) * 3, y = Math.sin(a) * 3; let s = 0, k = .5; for (let o = 0, f = 1; o < 4; o++, f *= 2.1, k *= .5) s += k * (1 - Math.abs(2 * val(x * f + 9, y * f + r * 1.4 * f + 5) - 1)); return s; };
  const flows = [[.25, .95], [-.75, .75], [1.25, .6], [2.7, .8], [4.1, .7]];
  for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
    const a = i % N / N * 2 * PI, q = j / M, r = q < .14 ? q / .14 * .27 : .27 + (q - .14) / .86 * 1.18, rim = .27; let y = r < rim ? 1.34 - .3 * (1 - (r / rim) ** 3) : 1.42 * Math.pow(1 - (r - rim) / 1.18, 1.75), R = r; const g = ridge(a, r); if (r >= rim) { const k = Math.min(1, (r - rim) * 5) * Math.min(1, (1.45 - r) * 3); y += (g - .55) * .34 * k; R += (g - .5) * .16 * k; } else y += (g - .5) * .03; if (j === M) y = -.03;
    let L = r < rim * .92 ? 1 : 0; for (const [fa, len] of flows) { const at = fa + Math.sin(r * 5 + fa * 9) * .13 + Math.sin(r * 13 + fa) * .05, d = Math.abs(((a - at + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI) * Math.max(r, .3), w = .07 * (1 - .45 * (r - rim) / len); if (r >= rim * .8 && r < rim + len) L = Math.max(L, 1 - THREE.MathUtils.smoothstep(d, w * .35, w)); }
    p.push(Math.sin(a) * R, Math.max(-.03, y + (L > .4 && r > rim ? .012 : 0)), Math.cos(a) * R); uv.push(i / N * 5, q * 2.2); hot.push(L);
  }
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('hot', new THREE.Float32BufferAttribute(hot, 1)); g.setIndex(idx); g.computeVertexNormals();
  const m = std({ map: picture('rock'), color: '#8d7a70', roughness: .95, envMapIntensity: .25 }); m.onBeforeCompile = s => { s.uniforms.uT = uT; s.vertexShader = 'attribute float hot;varying float vH;varying vec3 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvH=hot;vP=position;'); s.fragmentShader = `uniform float uT;varying float vH;varying vec3 vP;${NOISE}\n` + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb*=mix(1.,.5,smoothstep(.9,1.5,vP.y));').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat lv=fb(vP*7.+vec3(0.,uT*.35,0.)),lh=smoothstep(.25,.75,vH+(lv-.5)*.55);diffuseColor.rgb*=1.-lh*.8;totalEmissiveRadiance+=lh*mix(vec3(.75,.06,0.),vec3(1.9,.85,.16),smoothstep(.35,.7,lv))*1.5;'); };
  const G = new THREE.Group(); G.add(mesh(g, m)); const glow = puff(1.3, '#ff6a1a', .55, true); glow.position.y = 1.5; G.add(glow); for (let i = 0; i < 9; i++) { const s = puff(.5, i % 2 ? '#6b625e' : '#8a817c', .5); s.name = 'smoke' + i; G.add(s); } return G;
}
function disc(draw, n = 256) { const c = document.createElement('canvas'); c.width = c.height = n; draw(c.getContext('2d'), n); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const sliceMap = () => tex.slice ||= disc((x, n) => {
  const c = n / 2; x.fillStyle = '#f28a12'; x.beginPath(); x.arc(c, c, c, 0, 7); x.fill(); x.fillStyle = '#fff1d2'; x.beginPath(); x.arc(c, c, c * .93, 0, 7); x.fill();
  for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * PI, b = a + 2 * PI / 10; x.save(); x.beginPath(); x.moveTo(c + Math.cos((a + b) / 2) * c * .09, c + Math.sin((a + b) / 2) * c * .09); x.arc(c, c, c * .84, a + .05, b - .05); x.closePath(); x.fillStyle = '#ff9d1e'; x.fill(); x.clip(); for (let k = 0; k < 70; k++) { const r = Math.random() * c * .84, q = a + Math.random() * (b - a); x.strokeStyle = ['#ffc05a99', '#f07f0a77', '#ffd98a77'][k % 3]; x.lineWidth = 1 + Math.random() * 3; x.beginPath(); x.moveTo(c + Math.cos(q) * r, c + Math.sin(q) * r); x.lineTo(c + Math.cos(q) * (r + 9), c + Math.sin(q) * (r + 9)); x.stroke(); } x.restore(); }
});
const glassy = o => shine(new THREE.MeshPhysicalMaterial({ color: '#eefaff', roughness: .04, metalness: 0, transparent: true, opacity: .2, depthWrite: false, clearcoat: 1, clearcoatRoughness: .02, ...o }), 1.3);
const lathe = (pts, n = 48) => new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(...q)), n), tube = (pts, r, n = 40, m = 14) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q => V(...q))), n, r, m);
function juice(orange) {
  const g = new THREE.Group(), body = lathe([[0, .07], [.33, .07], [.355, .3], [.4, .8], [.425, 1.08], [0, 1.08]]);
  g.add(mesh(body, std({ color: '#e87000', roughness: .4, emissive: '#ff6a00', emissiveIntensity: .1, envMapIntensity: .25 }))); const foam = mesh(new THREE.CylinderGeometry(.424, .42, .035, 48), std({ color: '#ffc76a', roughness: .8 }), 0, 1.085, 0); g.add(foam);
  const wall = mesh(lathe([[0, 0], [.36, 0], [.385, .05], [.43, .6], [.475, 1.32], [.455, 1.335], [.405, .6], [.36, .08], [0, .07]]), glassy({ side: THREE.DoubleSide, opacity: .26 }), 0, 0, 0, false); wall.renderOrder = 3; g.add(wall);
  const paper = disc((x, n) => { x.fillStyle = '#fff'; x.fillRect(0, 0, n, n); x.fillStyle = '#e0453a'; for (let i = -4; i < 8; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64 + 32, 0); x.lineTo(i * 64 + 160, n); x.lineTo(i * 64 + 128, n); x.fill(); } }); paper.wrapS = paper.wrapT = THREE.RepeatWrapping; paper.repeat.set(4, 1);
  g.add(mesh(tube([[-.12, .12, 0], [.06, 1.1, .02], [.15, 1.6, .02], [.24, 1.72, .02], [.44, 1.78, .02]], .042), std({ map: paper, roughness: .7 })));
  const cut = new THREE.Group(), face = std({ map: sliceMap(), roughness: .35 }), rind = std({ color: '#f28a12', roughness: .55 }); cut.add(mesh(new THREE.CylinderGeometry(.3, .3, .055, 40), [rind, face, face])); cut.children[0].rotation.x = PI / 2; cut.position.set(-.42, 1.36, .06); cut.rotation.set(0, .35, .1); g.add(cut);
  if (orange) { const o = orange.clone(true); o.scale.setScalar(.46); o.position.set(.72, 0, .22); g.add(o); const s = cut.clone(true); s.position.set(-.62, .3, .34); s.rotation.set(-.12, .3, 0); g.add(s); } return g;
}
function kite() { // a paper kite with bamboo sticks, as they fly in January
  const map = disc((x, n) => { x.fillStyle = '#e8372c'; x.fillRect(0, 0, n, n); x.fillStyle = '#ffd02e'; x.beginPath(); x.moveTo(0, 0); x.lineTo(n, 0); x.lineTo(0, n); x.fill(); x.fillStyle = '#1f8f4d'; x.beginPath(); x.arc(n * .5, n * .5, n * .2, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(n * .5, n * .5, n * .11, 0, 7); x.fill(); for (let i = 0; i < 1500; i++) { x.fillStyle = i % 2 ? '#ffffff14' : '#00000010'; x.fillRect(Math.random() * n, Math.random() * n, 1 + Math.random() * 16, 1); } }, 512);
  const g = new THREE.Group(), s = 1.2, n = 18, P = new THREE.PlaneGeometry(s, s, n, n), a = P.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i) / s * 2, y = a.getY(i) / s * 2; a.setZ(i, .14 * (1 - x * x) * (1 - y * y) - .05 * (x + y) ** 2 * .25 + Math.sin(x * 9 + y * 4) * .006); } P.rotateZ(PI / 4); P.translate(0, .95, 0); P.computeVertexNormals();
  g.add(mesh(P, std({ map, side: THREE.DoubleSide, roughness: .75, emissive: '#fff', emissiveMap: map, emissiveIntensity: .22 }))); const wood = std({ color: '#c79a58', roughness: .7 }), d = s * .7071; g.add(mesh(tube([[0, .95 - d, -.03], [0, .95, .12], [0, .95 + d, -.03]], .016), wood), mesh(tube([[-d, .92, -.05], [-d * .5, 1.12, .07], [0, 1.17, .12], [d * .5, 1.12, .07], [d, .92, -.05]], .014), wood));
  const tail = std({ color: '#e8372c', side: THREE.DoubleSide, roughness: .8 }); for (let i = 0; i < 7; i++) { const t = mesh(new THREE.PlaneGeometry(.05, .55, 1, 8), tail, (i - 3) * .035, -.12, 0); t.rotation.z = (i - 3) * .14; g.add(t); } return g;
}
function bowl(fish) { // a real goldfish in a round glass bowl
  const g = new THREE.Group(), R = .92, cut = .78, prof = (r, to, n = 26) => Array.from({ length: n + 1 }, (_, i) => { const a = PI - i / n * (PI - to); return [Math.sin(a) * r, Math.max(-R * .94, Math.cos(a) * r) + R * .94]; });
  const stones = []; for (let i = 0; i < 90; i++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * .55; stones.push([Math.cos(a) * r, .08 + Math.random() * .07 + r * r * .15, Math.sin(a) * r, .05 + Math.random() * .045, ['#cbb58e', '#a58d6a', '#e3d9c2', '#8c8478'][i % 4]]); }
  const I = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), std({ roughness: .6 }), stones.length), M = new THREE.Matrix4(); stones.forEach(([x, y, z, s, c], i) => { I.setMatrixAt(i, M.makeScale(s * 1.3, s * .8, s).setPosition(x, y, z)); I.setColorAt(i, new THREE.Color(c)); }); g.add(I);
  const f = fish(); f.name = 'fish'; g.add(f); const weed = std({ color: '#3f8d3c', side: THREE.DoubleSide, roughness: .6 }); for (let i = 0; i < 5; i++) g.add(mesh(tube([[-.42 + i * .05, .1, -.3], [-.5 + i * .07, .45, -.34], [-.4 + i * .03, .75 + i % 3 * .16, -.3]], .018, 14, 5), weed));
  const water = mesh(lathe([...prof(R * .955, .95), [0, Math.cos(.95) * R * .955 + R * .94]]), shine(new THREE.MeshPhysicalMaterial({ color: '#a9dcec', roughness: .05, transparent: true, opacity: .13, depthWrite: false }), .5), 0, 0, 0, false); water.renderOrder = 2; g.add(water);
  const wall = mesh(lathe([...prof(R, cut), [Math.sin(cut) * R + .05, Math.cos(cut) * R + R * .94 + .04]], 64), glassy({ side: THREE.DoubleSide, opacity: .11 }), 0, 0, 0, false); wall.renderOrder = 3; g.add(wall); return g;
}
function queen(head, crown) {
  const g = new THREE.Group(), velvet = shine(new THREE.MeshPhysicalMaterial({ color: '#8d1030', roughness: .72, sheen: 1, sheenColor: '#ff7a9a', sheenRoughness: .35, side: THREE.DoubleSide }), .4), silk = shine(new THREE.MeshPhysicalMaterial({ color: '#f1dfb4', roughness: .38, sheen: .6, sheenColor: '#fff', side: THREE.DoubleSide }), .6), gold = std({ color: '#e8b23a', metalness: 1, roughness: .25, envMapIntensity: 1.1 }), fur = std({ color: '#fbf7ee', roughness: 1 });
  const folds = (pts, n, deep, a0 = 0, arc = 2 * PI) => { const G = new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(q => new THREE.Vector2(...q))).getPoints(30), 120, a0, arc), p = G.attributes.position, top = pts[pts.length - 1][1]; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), k = 1 + Math.cos(a * n + Math.sin(a * 3) * .8) * deep * Math.max(0, 1 - y / top); p.setXYZ(i, x * k, y, z * k); } G.computeVertexNormals(); return G; };
  g.add(mesh(folds([[.7, .01], [.6, .25], [.42, .65], [.25, 1.0], [.185, 1.16], [.2, 1.3], [.23, 1.42], [.17, 1.52], [.07, 1.56]], 15, .11), silk)); const cape = mesh(folds([[.86, .01], [.72, .3], [.52, .8], [.38, 1.2], [.33, 1.4], [.24, 1.54], [.12, 1.6]], 11, .1, .62, 2 * PI - 1.24), velvet); g.add(cape);
  for (const s of [-1, 1]) g.add(mesh(tube([[s * .5, .05, .7], [s * .42, .3, .59], [s * .3, .8, .42], [s * .22, 1.2, .31], [s * .17, 1.45, .22]], .05, 40, 10), fur)); const collar = mesh(new THREE.TorusGeometry(.225, .07, 14, 40), fur, 0, 1.52, 0); collar.rotation.x = PI / 2 - .12; g.add(collar);
  const belt = mesh(new THREE.TorusGeometry(.19, .02, 10, 40), gold, 0, 1.15, 0); belt.rotation.x = PI / 2; g.add(belt); const hem = mesh(new THREE.TorusGeometry(.72, .02, 8, 60), gold, 0, .03, 0); hem.rotation.x = PI / 2; g.add(hem); const gem = mesh(new THREE.OctahedronGeometry(.05), std({ color: '#c4122f', roughness: .08, metalness: .2, envMapIntensity: 1.5 }), 0, 1.4, .245); g.add(gem);
  const H = head.clone(true); H.position.set(0, 1.31, -.02); g.add(H); const C = crown.clone(true); C.position.set(0, 2.03, -.045); C.rotation.x = -.1; g.add(C); return g;
}
function nest(sticks, egg) { const g = new THREE.Group(); g.add(sticks.clone(true)); for (const [x, z, r, t] of [[-.2, .08, .5, .5], [.2, .12, -.6, -.4], [.02, -.18, .2, 1.2]]) { const e = egg.clone(true); e.scale.setScalar(.36); e.position.set(x, .27, z); e.rotation.set(r, t, t); e.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.set('#8fc9c6'); o.material.map = null; } }); g.add(e); } return g; }
function mallets(g) { const wood = std({ color: '#c99a5c', roughness: .6 }), ball = std({ color: '#c4202c', roughness: .3 }); for (const s of [0, 1]) { const m = new THREE.Group(); m.name = 'stick' + s; m.add(mesh(new THREE.CylinderGeometry(.026, .026, .95, 12).rotateX(PI / 2).translate(0, 0, .47), wood), mesh(new THREE.SphereGeometry(.085, 20, 14), ball)); m.position.set(s ? .42 : -.38, .62, .1); m.rotation.set(-.42, s ? .3 : -.3, 0); g.add(m); } return g; }

// ---------- The 26 things: files, how they are put together, where they stand ----------
const one = (o, f) => ({ need: [f], make: q => settle(q[0], o), ...o });
const bright = k => m => m.color.setScalar(k);
const green = m => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nfloat lu=dot(diffuseColor.rgb,vec3(.3,.6,.1));diffuseColor.rgb=mix(vec3(.1,.26,.03),vec3(.55,.85,.2),clamp(lu*2.1,0.,1.))*(.35+lu*1.9);'); }; m.customProgramCacheKey = () => 'green'; };
const THINGS = {
  a: one({ h: 1.2, base: 'stump' }, 'a'),
  b: one({ h: 1.3, base: 'ground', look: m => { m.side = THREE.FrontSide; }, live: (g, t) => { const y = Math.abs(Math.sin(t * 2.6)); g.position.y += y * .55; g.rotation.set(0, t * .5, 0); } }, 'b'),
  c: one({ h: 1.75, rot: [0, 38, 0], base: 'ground', look: m => alive(m, [['y', .95, 1.25, [.35, 1.0, .5], 'y', .16, .9], ['y', 1.0, 1.75, [-.45, .95, -.55], 'z', .1, 1.7]]) }, 'c'),
  d: one({ h: 1.35, rot: [0, -48, 0], base: 'ground', look: m => { m.color.setScalar(1.25); alive(m, [['z', .25, .75, [0, .8, .3], 'y', .13, .8], ['z', -.2, -1.0, [0, .7, -.3], 'y', .2, 1.3]]); } }, 'd'),
  e: one({ h: 1.3, base: 'nestlet', live: (g, t) => { g.rotation.z = Math.sin(t * 16) * .06 * Math.max(0, Math.sin(t * .9)); } }, 'e'),
  f: { need: ['f'], base: 'stump', make: q => bowl(() => { const G = new THREE.Group(), s = twin(q[0].scene); s.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; shine(o.material, .7); if (o.material.transparent) { o.material.alphaTest = .08; o.material.side = THREE.DoubleSide; } } }); s.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(s, true), c = b.getCenter(V()), k = .95 / (b.max.z - b.min.z); s.scale.multiplyScalar(k); s.position.sub(c.multiplyScalar(k)); G.add(s); return G; }),
    each: (g, q) => { const m = new THREE.AnimationMixer(g.getObjectByName('fish')); m.clipAction(q[0].animations[0]).play(); g.userData.mix = m; }, live: (g, t) => { g.userData.mix?.setTime(t % 1000); const f = g.getObjectByName('fish'), a = t * .55; f.position.set(Math.sin(a) * .22, .82 + Math.sin(t * .9) * .09, Math.cos(a) * .1); f.rotation.y = 1.25 + Math.sin(a) * .55; } },
  g: one({ h: 1.5, base: 'hook', live: (g, t) => { g.rotation.z = Math.sin(t * 1.4) * .05; } }, 'g'),
  h: one({ h: .6, base: 'stump', look: m => cutOut(m, .3) }, 'h'), i: one({ h: 1.65, base: 'stump' }, 'i'),
  j: { need: ['o'], base: 'stump', make: q => juice(settle(q[0], { h: 1.25, rot: [0, 25, 0] })) },
  k: { need: [], base: 'ground', like: 'k', make: kite, live: (g, t) => { g.rotation.set(Math.sin(t * .9) * .15, Math.sin(t * .7) * .3, Math.sin(t * 1.1) * .22); g.position.x = Math.sin(t * .6) * .2; g.position.y += Math.sin(t * 1.4) * .15; } },
  l: one({ h: 1.75, rot: [0, -8, 0], base: 'ground', look: (m, n, g) => { paintLion(m, g); alive(m, [], .012); const was = m.onBeforeCompile; m.onBeforeCompile = s => { was(s); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb=vec3(1.)*clamp(.42+dot(diffuseColor.rgb,vec3(.4,.4,.2))*3.4,.35,1.25);'); }; m.customProgramCacheKey = () => 'lion'; } }, 'l'),
  m: one({ h: .98, base: 'stump' }, 'm'), n: { need: ['n', 'e'], base: 'stump', make: q => nest(settle(q[0], { h: .62 }), settle(q[1], { h: 1.3 })) }, o: one({ h: 1.3, rot: [0, 25, 0], base: 'stump' }, 'o'),
  p: one({ h: 2.0, rot: [0, 12, 0], base: 'perch', look: m => { m.color.setScalar(1.9); m.roughness = .8; alive(m, [['y', 1.45, 1.75, [-.2, 1.5, 0], 'y', .3, 1.1]], .006); } }, 'p'),
  q: { need: ['head', 'crown'], base: 'ground', make: q => queen(settle(q[0], { h: .92, look: m => { if (m.transparent) cutOut(m, /eye/i.test(m.name) && !/lash/i.test(m.name) ? .01 : .35); } }), settle(q[1], { h: .24, look: m => { m.side = THREE.DoubleSide; if (/gold/i.test(m.name)) { m.metalness = 1; m.roughness = .22; m.color.set('#f0b93c'); m.envMapIntensity = 1.2; } else { m.transparent = false; m.color.set('#c4122f'); m.roughness = .1; } } })), live: (g, t) => { g.rotation.y = Math.sin(t * .9) * .3; } },
  r: { need: [], base: 'ground', make: rainbow, w: 3 }, s: { need: [], base: 'sky', make: sun, h: 1.6, w: 1.6, live: (g, t) => { g.position.y += Math.sin(t * 1.2) * .08; } },
  t: one({ h: 2.35, base: 'ground', look: (m, n) => { m.color.set('#fff'); if (/leaves/i.test(n)) { cutOut(m, .35); green(m); } } }, 't'),
  u: one({ h: 1.7, rot: [0, 205, 0], base: 'ground', look: m => { m.side = THREE.DoubleSide; }, live: (g, t) => { g.rotation.y = Math.sin(t * .6) * .5; } }, 'u'),
  v: { need: [], base: 'ground', make: volcano, h: 1.7, w: 2.7, live: (g, t) => { for (let i = 0; i < 9; i++) { const s = g.getObjectByName('smoke' + i), u = (t * .16 + i / 9) % 1; s.position.set(Math.sin(i * 2.4 + u * 2) * .16 * (1 + u) + u * .25, 1.35 + u * 1.5, Math.cos(i * 2.4) * .12); s.scale.setScalar(.35 + u * 1.1); s.material.opacity = Math.min(1, u * 6) * (1 - u) * .6; } } },
  w: { need: ['w', 'cut'], base: 'table', like: 'w', make: q => { const g = new THREE.Group(), a = settle(q[0], { h: 1.12, rot: [0, 0, 90] }), b = settle(q[1], { h: .92, rot: [0, 110, 0] }); a.position.set(-.35, 0, -.35); b.position.set(.52, 0, .38); g.add(a, b); return g; } },
  x: { need: ['x'], base: 'ground', make: q => { const g = new THREE.Group(), s = settle(q[0], { h: .3, rot: [0, 0, 90] }); s.position.y = .12; s.rotation.x = .3; g.add(s); return mallets(g); }, live: (g, t) => { for (const s of [0, 1]) { const m = g.getObjectByName('stick' + s), k = Math.max(0, Math.sin(t * 5 + s * 2.4)); m.rotation.x = -.42 - k * .35; m.position.x = (s ? .5 : -.45) + Math.sin(t * (.7 + s * .3)) * .32; } } },
  y: one({ h: 1.15, rot: [0, 38, 0], like: 'y', look: m => { m.envMapIntensity = 1.2; }, live: (g, t) => { g.position.y += Math.sin(t * 2.2) * .45; } }, 'y'),
  z: one({ h: 1.95, rot: [0, 40, 0], base: 'ground', look: m => { m.roughness = .85; alive(m, [['y', 1.25, 1.55, [.4, 1.3, .5], 'y', .12, .9]]); } }, 'z'),
  basket: one({ h: .62 }, 'basket'), look: one({ h: 1.7, rot: [0, 0, -22] }, 'look'),
};
// The lion was scanned from a plain brown figure. Its coat is painted here: sand-coloured body, dark mane, light muzzle, dark nose and eyes.
function paintLion(m, g) {
  const p = g.attributes.position, n = p.count, col = new Float32Array(n * 3), C = new THREE.Color(), D = new THREE.Color(), v = V(), s = THREE.MathUtils.smoothstep, to = (c, k) => { if (k > 0) C.lerp(D.set(c), Math.min(1, k)); };
  const nose = V(-.5, 1.39, 1.05), F = V(.23, 0, .97).normalize(), L = V(.97, 0, -.23).normalize(), q = V();
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(p, i); const y = v.y, d = Math.hypot(v.x + .62, (y - 1.2) * .8, v.z - .48); C.set('#d3984f'); to('#f0d8a8', (1 - s(y, .5, .85)) * s(y, .1, .5) * .7); to('#e6c48a', 1 - s(y, .05, .25)); if (v.x > .6 && v.z < -.4 && y < .55 && y > .2 && v.x > .75) to('#4a2611', .8);
    to('#6b3a18', (1 - s(d, .5, .66)) * s(y, .78, .95)); to('#3f1f0c', (1 - s(d, .3, .62)) * s(y, .78, .95) * .35);
    q.copy(v).sub(nose); const f = q.dot(F), l = Math.abs(q.dot(L)), face = s(f, -.36, -.25) * (1 - s(l, .17, .25)) * s(y, 1.08, 1.17) * (1 - s(y, 1.55, 1.63)); to('#d9a05a', face); to('#f3e0bd', face * s(f, -.2, -.1) * (1 - s(y, 1.3, 1.37)) * .9); to('#f3e0bd', face * (1 - s(y, 1.14, 1.2)) * .8);
    if (y > 1.17 && y < 1.265 && l < .1 && f < -.05 && f > -.3) to('#6d2622', .85); to('#2a1712', (1 - s(Math.hypot(l * .8, (y - 1.4) * 1.2, f + .01), .045, .075)) * 1.1); const e = Math.hypot(l - .133, (y - 1.462) * 1.25, (f + .216) * .7); to('#3a2010', 1 - s(e, .035, .055)); to('#120a06', 1 - s(e, .02, .03)); C.toArray(col, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); m.vertexColors = true; m.roughness = .9;
}

// Gets things ready. Resolves true when all of them are here, false when one could not come.
export function load(ids) { return Promise.all([ids].flat().map(id => wait[id] ||= (async () => { const T = THINGS[id], q = await Promise.all(T.need.map(file)); made[id] = { T, q, g: T.make(q) }; const g = made[id].g; g.updateMatrixWorld(true); const b = new THREE.Box3(); g.traverse(o => { if (o.isMesh && o.visible) b.expandByObject(o, false); }); made[id].box = b; return true; })().catch(e => { console.warn('real', id, e); delete wait[id]; return false; }))).then(a => a.every(Boolean)); }
export const has = id => !!made[id];
export function get(id) {
  const M = made[id]; if (!M) return null; const skin = !!M.T.each, g = skin ? twin(M.g) : M.g.clone(true); if (skin) M.T.each(g, M.q); if (id === 'v' || id === 's') g.traverse(o => { if (o.isSprite) o.material = o.material.clone(); });
  return { g, base: M.T.base, like: M.T.like, live: M.T.live || (() => {}), h: M.T.h || M.box.max.y - M.box.min.y, w: M.T.w || M.box.max.x - M.box.min.x };
}
