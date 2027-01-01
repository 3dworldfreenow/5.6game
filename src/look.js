// The movie look. Ten effects that can be switched one by one: stones with depth, glossy skin, soft shadows, sky photos,
// wet ground, mirror water, spray, mist with light beams, lens blur and film colours. "Fast" draws the plain picture as before.
import * as THREE from 'three';
import { clamp, heightAt, lerp, makeCliff, smooth } from './terrain.js';
import { skin } from './dinos.js';
import { raw } from './real.js';
import { Spray } from './spray.js';

export const EFFECTS = [
  ['stone', 'Displacement map', 'Stones stick out of the cliffs', 'पत्थर सच में बाहर निकले'],
  ['coat', 'Clearcoat', 'Glossy skin, shiny when wet', 'चमकती हुई खाल'],
  ['ao', 'Ambient occlusion', 'Soft shadows under feet and leaves', 'पैरों के नीचे नरम छाया'],
  ['sky', 'HDRI sky', 'Light from photos of real skies', 'असली आसमान की रोशनी'],
  ['wet', 'Roughness map', 'Rain makes the ground wet in patches', 'बारिश में गीली ज़मीन'],
  ['mirror', 'Planar reflection', 'Water and puddles mirror the world', 'पानी आईना बन गया'],
  ['spray', 'Particle system', 'Water flies up from running feet', 'भागते पैरों से उड़ता पानी'],
  ['mist', 'Volumetric fog', 'Light beams you can see in the mist', 'धुंध में टॉर्च की रोशनी'],
  ['blur', 'Depth of field', 'Close up, the background goes soft', 'पीछे का हिस्सा धुंधला'],
  ['grade', 'Colour grading', 'Cold rain and night, warm camp fire', 'ठंडी रात, गर्म आग'],
];

const FULL = 'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const COMMON = `
uniform sampler2D tDepth;uniform mat4 uPInv,uCam;uniform vec2 uNF,uPx;
float far_(vec2 uv){float d=texture2D(tDepth,uv).r;return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x));}
vec3 ray(vec2 uv){vec4 p=uPInv*vec4(uv*2.-1.,1.,1.);p.xyz/=p.w;return p.xyz/-p.z;}
float grain(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}`;

// Half-size picture: soft shadows in the corners (first output) and light in the mist (second output).
const halfShader = (taps, steps) => `
#include <packing>
layout(location=0) out highp vec4 oA;layout(location=1) out highp vec4 oB;in vec2 vUv;
#define varying in
${COMMON.replace(/texture2D/g, 'texture')}
uniform mat4 uSunM;uniform highp sampler2D tSun;uniform vec3 uEye,uSunDir,uSunC,uAir,uTorch,uTorchD,uTorchC,uFire,uFireC;uniform float uMist,uBase,uTime,uAO,uHasSun,uTall;
float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){
  float z=far_(vUv),g=grain(gl_FragCoord.xy);vec3 R=ray(vUv),P=R*z;float ao=1.;
  if(uAO>0.&&z<160.){
    vec2 e=uPx;float l=far_(vUv-vec2(e.x,0.)),r=far_(vUv+vec2(e.x,0.)),d=far_(vUv-vec2(0.,e.y)),u=far_(vUv+vec2(0.,e.y));
    vec3 X=abs(l-z)<abs(r-z)?P-ray(vUv-vec2(e.x,0.))*l:ray(vUv+vec2(e.x,0.))*r-P,Y=abs(d-z)<abs(u-z)?P-ray(vUv-vec2(0.,e.y))*d:ray(vUv+vec2(0.,e.y))*u-P;
    vec3 N=normalize(cross(X,Y));float rad=clamp(.5+z*.035,.6,3.2),s=0.,px=min(rad*uTall/z,.22);
    for(int i=0;i<${taps};i++){float k=(float(i)+g)/float(${taps}),a=6.28319*(k*3.+g);vec2 q=vUv+vec2(cos(a)*uPx.x/uPx.y,sin(a))*px*k;
      vec3 v=ray(q)*far_(q)-P;float m=dot(v,v);s+=max(0.,dot(v,N)-.012*z*.5-.02)/(m+.05*rad)*smoothstep(rad*rad,rad*rad*.25,m);}
    ao=pow(clamp(1.-s*3.7*rad/float(${taps}),0.,1.),1.4);ao=mix(ao,1.,smoothstep(90.,160.,z));
  }
  oA=vec4(ao,min(z,6000.),0.,1.);
  vec3 sum=vec3(0.);float T=1.;
  if(uMist>0.){
    vec3 D=(uCam*vec4(R,0.)).xyz;float len=length(D),L=min(z*len,150.);D/=len;float co=dot(D,uSunDir),ph=.35+2.6*pow(max(0.,co*.5+.5),9.),last=0.;
    for(int i=0;i<${steps};i++){float t=(float(i)+g)/float(${steps});t=t*t*L;float ds=t-last;last=t;vec3 p=uEye+D*t;
      float den=uMist*exp(-max(0.,p.y-uBase)*.07)*(.35+1.3*n3(p*vec3(.07,.12,.07)+vec3(uTime*.12,0.,uTime*.05)));
      float lit=1.;if(uHasSun>0.){vec4 c=uSunM*vec4(p,1.);if(c.x>0.&&c.y>0.&&c.x<1.&&c.y<1.&&c.z<1.)lit=step(c.z-.004,unpackRGBAToDepth(texture(tSun,c.xy)));}
      vec3 li=uAir+uSunC*ph*lit;
      vec3 w=p-uTorch;float d2=dot(w,w);li+=uTorchC*smoothstep(.91,.985,dot(w,uTorchD)/sqrt(d2+.0001))/(1.+d2*.016);
      w=p-uFire;li+=uFireC/(1.+dot(w,w)*.09);
      float a=exp(-den*ds);sum+=T*(1.-a)*li;T*=a;}
  }
  oB=vec4(sum,T);
}`;
const softShader = n => `
layout(location=0) out highp vec4 oA;layout(location=1) out highp vec4 oB;in vec2 vUv;uniform sampler2D tA,tB;uniform vec2 uPx;
void main(){vec4 c=texture(tA,vUv);float z=c.g,w=0.,a=0.;vec4 b=vec4(0.);
  for(int y=0;y<${n};y++)for(int x=0;x<${n};x++){vec2 q=vUv+(vec2(float(x),float(y))-${((n - 1) / 2).toFixed(1)})*uPx;vec4 s=texture(tA,q);float k=1./(.02+abs(s.g-z)/(z*.04+.05));k=min(k,50.);a+=s.r*k;b+=texture(tB,q)*k;w+=k;}
  oA=vec4(a/w,z,0.,1.);oB=b/w;}`;
// Lens blur: every point spreads as far as it is out of focus.
const blurShader = n => `
varying vec2 vUv;uniform sampler2D tPic;uniform vec3 uLens;${COMMON}
float coc(float z){return clamp((abs(z-uLens.x)-uLens.y)/max(z,.1)*1.6,0.,1.)*(z<uLens.x?.6:1.);}
void main(){float z=far_(vUv),c=coc(z),g=grain(gl_FragCoord.xy)*6.283;vec3 s=min(texture2D(tPic,vUv).rgb,6.);float w=1.;
  for(int i=0;i<${n};i++){float r=sqrt((float(i)+.5)/float(${n})),a=float(i)*2.39996+g;vec2 q=vUv+vec2(cos(a)*uPx.x/uPx.y,sin(a))*r*uLens.z;float zs=far_(q),k=coc(zs);if(zs>z)k=min(k,c*1.5);k=smoothstep(r-.25,r+.05,k)+.0001;s+=min(texture2D(tPic,q).rgb,6.)*k;w+=k;}
  gl_FragColor=vec4(s/w,c);}`;
const lastShader = `
varying vec2 vUv;uniform sampler2D tPic,tA,tB,tBlur;uniform float uAO,uMist,uBlur,uGrade,uWarm,uSat,uEdge;uniform vec3 uTint,uLift,uFire,uEye;${COMMON}
void main(){
  vec3 c=texture2D(tPic,vUv).rgb;if(uBlur>0.){vec4 b=texture2D(tBlur,vUv);c=mix(c,b.rgb,smoothstep(.03,.22,b.a)*uBlur);}
  float l=dot(c,vec3(.2126,.7152,.0722));
  if(uAO>0.)c*=mix(1.,texture2D(tA,vUv).r,uAO*(1.-smoothstep(1.2,3.,l)));
  if(uMist>0.){vec4 m=texture2D(tB,vUv);c=c*m.a+m.rgb;}
  if(uGrade>0.){
    float z=far_(vUv);vec3 P=uEye+(uCam*vec4(ray(vUv)*min(z,400.),0.)).xyz-uFire;float w=uWarm*exp(-dot(P,P)/260.);
    l=dot(c,vec3(.2126,.7152,.0722));vec3 t=mix(uTint,vec3(1.5,1.,.56),w);
    vec3 k=mix(vec3(l),c,mix(uSat,1.15,w))*t+uLift*(1.-w)*exp(-l*9.);
    k*=1.-uEdge*pow(length((vUv-.5)*vec2(1.,1.05))*1.25,3.);c=mix(c,max(k,0.),uGrade);}
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb+=(grain(gl_FragCoord.xy)-.5)/255.;
}`;

const C = c => new THREE.Color(c), DAY = C('#fffaf2'), DUSK = C('#ffe2c0'), NIGHT = C('#c3dcff'), RAIN = C('#d3e6f8'), LIFT = C('#0a1c38');

export class Look {
  constructor(world, light, store) {
    Object.assign(this, { world, light, store, R: world.renderer, u: world.sky.shared, on: Object.fromEntries(EFFECTS.map(e => [e[0], true])), soft: 1, wet: 0, frame: 0, mw: 0, plane: 0, lens: new THREE.Vector3(10, 4, 0), strong: 0, tint: C('#fff') });
    world.camera.layers.enable(1); for (const o of [world.sky.drops, world.sky.flies]) o.layers.set(1);
    this.cliff = makeCliff(this.u, light); this.cliff.visible = false; world.scene.add(this.cliff);
    this.spray = new Spray(world, light);
    // One strong torch: yours at night, or that of the nearest hunter.
    this.torch = new THREE.SpotLight('#ffdcaa', 0, 90, .36, .55, 1.5); this.torch.visible = false; world.scene.add(this.torch, this.torch.target); this.torchOn = 0;
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.06, '#ffffffc0'); g.addColorStop(.25, '#ffffff30'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    this.lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color: '#ffe9c4', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); this.lamp.visible = false; world.scene.add(this.lamp);
    const e = this.R.extensions; this.able = e.has('EXT_color_buffer_float') || e.has('EXT_color_buffer_half_float');
    this.flat = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))); this.flat.frustumCulled = false; this.stage = new THREE.Scene(); this.stage.add(this.flat); this.eye = new THREE.Camera();
    this.auto = store.get('look', 'auto') === 'auto'; this.set(store.get('look', 'auto') !== 'fast'); if (this.auto && this.movie) this.steps(store.get('lookStep', 0));
  }

  // ---------- Movie or fast ----------
  set(movie) {
    this.movie = movie && this.able; if (this.movie) this.load(); else this.free();
    this.apply();
  }
  choose(movie) { this.auto = false; this.store.set('lookStep', 0); this.store.set('look', movie ? 'movie' : 'fast'); this.set(movie); }
  has(k) { return this.movie && this.on[k] && !this.plain; }
  apply() {
    const u = this.u, w = this.world; if (!this.able && this.movie) this.movie = false;
    u.uRockOn.value = this.has('stone') && this.ready?.rock ? 1 : 0; u.uPhoto.value = this.has('sky') && this.ready?.sky ? 1 : 0; this.torch.visible = !!this.movie;
    if (!this.has('sky')) { w.scene.environment = null; w.sky.ibl = 0; this.envAt = null; }
    if (!this.has('coat')) { skin.clearcoat = 0; skin.roughness = .78; w.plants.mat.roughness = w.plants.low.roughness = .95; }
    if (!this.has('wet')) u.uWet.value = u.uPool.value = 0;
    if (!this.has('mirror')) { u.uMirrorW.value = 0; this.mw = 0; }
    raw.value = this.movie && !this.plain ? 1 : 0;
  }
  load() {
    if (this.ready) return; this.ready = {}; const s = this.light ? '-s' : '', L = new THREE.TextureLoader(), get = (n, f) => L.loadAsync(`look/${n}.webp`).then(t => { f?.(t); return t; });
    const sky = t => { t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }, tile = t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; };
    Promise.all([get('day' + s, sky), get('sunset' + s, sky), get('storm' + s, sky)]).then(([a, b, c]) => { this.u.uSkyDay.value = a; this.u.uSkySet.value = b; this.u.uSkyStorm.value = c; this.ready.sky = true; this.apply(); }).catch(() => {});
    Promise.all([get('rock', t => { tile(t); t.colorSpace = THREE.SRGBColorSpace; }), get('rock-h', tile)]).then(([a, b]) => { this.u.uRock.value = a; this.u.uRockH.value = b; this.ready.rock = true; this.apply(); }).catch(() => {});
  }

  // ---------- Buffers and passes ----------
  free() { for (const k of ['pic', 'half', 'half2', 'bokeh', 'glass']) { this[k]?.depthTexture?.dispose(); this[k]?.dispose(); this[k] = null; } }
  size() {
    const v = this.R.getDrawingBufferSize(this.v2 ||= new THREE.Vector2()), w = Math.max(2, v.x), h = Math.max(2, v.y); if (this.pic?.width === w && this.pic.height === h) return; this.free();
    const H = THREE.HalfFloatType, k = this.light ? .4 : .5, a = Math.ceil(w * k), b = Math.ceil(h * k), D = new THREE.DepthTexture(w, h);
    this.pic = new THREE.WebGLRenderTarget(w, h, { type: H, samples: this.light ? 0 : 4, depthTexture: D });
    this.half = new THREE.WebGLRenderTarget(a, b, { type: H, count: 2, depthBuffer: false }); this.half2 = this.half.clone(); this.bokeh = new THREE.WebGLRenderTarget(Math.ceil(w / 2), Math.ceil(h / 2), { type: H, depthBuffer: false });
    this.glass = new THREE.WebGLRenderTarget(Math.ceil(w * (this.light ? .35 : .5)), Math.ceil(h * (this.light ? .35 : .5)), { type: H, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  }
  pass(mat, to) { this.flat.material = mat; this.R.setRenderTarget(to); this.R.render(this.stage, this.eye); }
  mats() {
    if (this.M) return this.M; const V = (v = 0) => ({ value: v }), T = THREE, same = this.same = { tDepth: V(null), uPInv: V(new T.Matrix4()), uCam: V(new T.Matrix4()), uNF: V(new T.Vector2()), uEye: V(new T.Vector3()), uFire: V(new T.Vector3()), uMist: V(), uAO: V() };
    const make = (f, u, es3) => new T.ShaderMaterial({ vertexShader: es3 ? 'out vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}' : FULL, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, ...(es3 ? { glslVersion: T.GLSL3 } : {}) }), L = this.light;
    return this.M = {
      half: make(halfShader(L ? 7 : 12, L ? 10 : 20), { ...same, uPx: V(new T.Vector2()), uSunM: V(new T.Matrix4()), tSun: V(null), uHasSun: V(), uSunDir: this.u.uSunDir, uSunC: V(C(0)), uAir: V(C(0)), uTorch: V(new T.Vector3()), uTorchD: V(new T.Vector3(0, 0, 1)), uTorchC: V(C(0)), uFireC: V(C(0)), uBase: V(), uTime: this.u.uTime, uTall: V(1) }, true),
      soft: make(softShader(L ? 3 : 4), { tA: V(null), tB: V(null), uPx: V(new T.Vector2()) }, true),
      blur: make(blurShader(L ? 14 : 26), { ...same, tPic: V(null), uPx: V(new T.Vector2()), uLens: V(this.lens) }),
      last: make(lastShader, { ...same, tPic: V(null), tA: V(null), tB: V(null), tBlur: V(null), uPx: V(new T.Vector2()), uBlur: V(), uGrade: V(), uWarm: V(), uSat: V(1), uEdge: V(.28), uTint: V(C('#fff')), uLift: V(C(0)) }),
    };
  }
  // Draws the world upside down from below one flat height, for water and puddles.
  mirror(cam) {
    const u = this.u, y = this.plane, M = this.mcam ||= new THREE.PerspectiveCamera(), p = cam.position, R = this.R, f = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    if (p.y < y + .05) { u.uMirrorW.value = 0; return; }
    M.position.set(p.x, 2 * y - p.y, p.z); M.up.set(up.x, -up.y, up.z); M.lookAt(p.x + f.x, 2 * y - p.y - f.y, p.z + f.z); M.near = cam.near; M.far = cam.far; M.updateMatrixWorld(); M.projectionMatrix.copy(cam.projectionMatrix);
    u.uMirrorM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(M.projectionMatrix).multiply(M.matrixWorldInverse); u.uMirrorY.value = y;
    // Cut away everything below the water (Lengyel's tilted near plane).
    const q = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y + .02).applyMatrix4(M.matrixWorldInverse), c = new THREE.Vector4(q.normal.x, q.normal.y, q.normal.z, q.constant), P = M.projectionMatrix.elements, a = new THREE.Vector4((Math.sign(c.x) + P[8]) / P[0], (Math.sign(c.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]);
    c.multiplyScalar(2 / c.dot(a)); P[2] = c.x; P[6] = c.y; P[10] = c.z + 1; P[14] = c.w; M.projectionMatrixInverse.copy(M.projectionMatrix).invert();
    const water = this.world.water, cliff = this.cliff.visible, was = u.uMirror.value, see = u.uSee.value.x, auto = R.shadowMap.autoUpdate; water.visible = false; this.cliff.visible = false; u.uMirror.value = null; u.uMirrorW.value = 0; u.uSee.value.x = 0; R.shadowMap.autoUpdate = false;
    R.setRenderTarget(this.glass); R.render(this.world.scene, M); R.setRenderTarget(null);
    water.visible = true; this.cliff.visible = cliff; u.uSee.value.x = see; R.shadowMap.autoUpdate = auto; u.uMirror.value = this.glass.texture; u.uMirrorW.value = this.mw;
  }
  // The sky lights the whole scene: a small blurred copy of it, made again when the light has changed.
  light_() {
    const s = this.world.sky, w = this.world, now = [s.time, s.rain], a = this.envAt; if (a && Math.abs(a[0] - now[0]) < .004 && Math.abs(a[1] - now[1]) < .08 || performance.now() - (this.envT || -1e9) < (this.light ? 1600 : 500) && a) return;
    this.envAt = now; this.envT = performance.now(); const G = this.pm ||= new THREE.PMREMGenerator(this.R), S = this.envScene ||= (() => { const q = new THREE.Scene(); q.add(new THREE.Mesh(s.dome.geometry, s.dome.material)); return q; })();
    this.u.uEnv.value = 1; const t = G.fromScene(S, 0, 1, 5000, { size: 64 }); this.u.uEnv.value = 0; this.env?.dispose(); this.env = t; w.scene.environment = t.texture; w.scene.environmentIntensity = .85; s.ibl = 1;
  }

  draw(scene, cam) {
    const w = this.world, R = this.R, own = scene !== w.scene || w.mode === 'lab', plain = own || this.soft < .02;
    if (plain !== !!this.plain) { this.plain = plain; this.apply(); }
    if (!this.movie || plain) { R.setRenderTarget(null); R.render(scene, cam); return; }
    this.size(); const u = this.u, M = this.mats(), S = this.same, k = this.soft, sky = w.sky; cam.updateMatrixWorld(); this.frame++;
    if (this.has('sky') && this.ready.sky) this.light_();
    if (this.has('mirror') && this.mw > 0) { if (!this.light || this.frame % 2 || !u.uMirror.value) this.mirror(cam); else u.uMirrorW.value = this.mw; } else u.uMirrorW.value = 0;
    R.setRenderTarget(this.pic); R.render(scene, cam);
    S.tDepth.value = this.pic.depthTexture; S.uPInv.value.copy(cam.projectionMatrixInverse); S.uCam.value.copy(cam.matrixWorld); S.uNF.value.set(cam.near, cam.far); S.uEye.value.copy(cam.position);
    S.uAO.value = this.has('ao') ? k : 0; S.uMist.value = this.has('mist') ? this.mist * k : 0;
    if (S.uAO.value || S.uMist.value) {
      const h = M.half.uniforms, sh = sky.sun.shadow, q = this.half; h.uPx.value.set(1 / q.width, 1 / q.height); h.uTall.value = cam.projectionMatrix.elements[5] * .5; h.uHasSun.value = sh.map ? 1 : 0; h.tSun.value = sh.map?.texture || null; h.uSunM.value.copy(sh.matrix);
      h.uSunC.value.copy(u.uSunColor.value).multiplyScalar(sky.sun.intensity * .13); h.uAir.value.copy(u.uHorizon.value).multiplyScalar(.55); h.uBase.value = this.base || 0;
      h.uTorch.value.copy(this.torch.position); h.uTorchD.value.copy(this.torch.target.position).sub(this.torch.position).normalize(); h.uTorchC.value.copy(this.torch.color).multiplyScalar(this.torchOn * 11); h.uFireC.value.set('#ff9a4a').multiplyScalar(this.warm * 2.2);
      this.pass(M.half, this.half); const s = M.soft.uniforms; s.tA.value = q.textures[0]; s.tB.value = q.textures[1]; s.uPx.value.copy(h.uPx.value); this.pass(M.soft, this.half2);
    }
    const B = this.has('blur') ? this.strong * k : 0; if (B > .02) { const b = M.blur.uniforms; b.tPic.value = this.pic.texture; b.uPx.value.set(1 / this.bokeh.width, 1 / this.bokeh.height); this.lens.z = .016 * B; this.pass(M.blur, this.bokeh); }
    const l = M.last.uniforms; l.tPic.value = this.pic.texture; l.tA.value = this.half2.textures[0]; l.tB.value = this.half2.textures[1]; l.tBlur.value = this.bokeh.texture; l.uBlur.value = B > .02 ? 1 : 0; l.uGrade.value = this.has('grade') ? k : 0; l.uWarm.value = this.warm; l.uTint.value.copy(this.tint); l.uSat.value = this.sat; l.uLift.value.copy(LIFT).multiplyScalar(this.cold * .5);
    this.pass(M.last, null);
  }

  // ---------- Every frame ----------
  // who: what the picture is about {pos, height, radius}. close: how much lens blur is wanted.
  step(dt) {
    const w = this.world, u = this.u, sky = w.sky, mode = w.mode, story = mode === 'story', abc = mode === 'abc', cam = w.camera.position, me = w.focus;
    this.soft = clamp(this.soft + (w.powers?.busy ? -dt : dt) * 3, 0, 1); if (!this.movie) return;
    const tour = w.tour?.shot, at = tour?.at || (story || abc ? w.story.near || cam : me.pos), ground = this.base = Math.max(0, heightAt(at.x, at.z));
    // wet ground
    const rain = sky.rain, goal = tour ? Math.max(tour.wet || 0, rain) : story ? rain : abc ? 0 : Math.max(w.life.wet, rain * .6); this.wet = lerp(this.wet, goal, 1 - Math.exp(-dt * (story || tour ? 3 : 1))); if (this.wet < .003) this.wet = 0;
    if (this.has('wet')) { u.uWet.value = smooth(0, .5, this.wet); u.uPool.value = smooth(.12, .8, this.wet); } u.uRain.value = rain;
    if (this.has('coat')) { skin.clearcoat = .16 + .8 * u.uWet.value; skin.clearcoatRoughness = lerp(.42, .16, this.wet); skin.roughness = lerp(.74, .5, this.wet); w.plants.mat.roughness = w.plants.low.roughness = lerp(.92, .62, this.wet); }
    // the mirror lies on the lake, or on the puddles round you
    if ((this.look_ = (this.look_ || 0) - dt) < 0) {
      this.look_ = .25; let lake = heightAt(cam.x, cam.z) < 0, sea = lake; for (let i = 0; i < 36; i++) { const r = [12, 30, 90][i % 3], a = i * .5236; if (heightAt(at.x + Math.cos(a) * r, at.z + Math.sin(a) * r) < -.1) { sea = true; if (r < 40) lake = true; } }
      this.want = lake ? 0 : u.uPool.value > .05 ? ground : sea ? 0 : null;
    }
    const move = this.want !== null && Math.abs(this.want - this.plane) > (this.want === 0 || this.plane === 0 ? .01 : 1.2); this.mw = clamp(this.mw + (this.want === null || move ? -dt : dt) * 3, 0, 1); if (move && !this.mw) this.plane = this.want; else if (this.want && !move) this.plane = lerp(this.plane, this.want, Math.min(1, dt * 2));
    // cliffs
    u.uFoot.value.set(at.x, at.z, story || abc ? 1 : Math.max(1, me.radius * 1.4)); if (this.has('stone') && this.ready.rock) this.cliff.follow(cam); else this.cliff.visible = false;
    // torch
    const dark = Math.max(1 - smooth(.15, .5, sky.day), rain > .6 ? .75 : 0), man = tour?.man || (story || abc || mode === 'lab' ? null : w.me.person && mode === 'play' ? w.me : this.hunter(dark)); let on = 0;
    if (man && dark > .02) {
      const eyes = man === w.me && w.view.eyes && !tour, p = this.torch.position, d = this.dir ||= new THREE.Vector3(); p.set(man.pos.x + Math.sin(man.yaw) * .55 - Math.cos(man.yaw) * .2, man.pos.y + 1.45, man.pos.z + Math.cos(man.yaw) * .55 + Math.sin(man.yaw) * .2);
      if (eyes) { w.camera.getWorldDirection(d); p.copy(cam).addScaledVector(d, .3); p.y -= .25; } else d.set(Math.sin(man.yaw), tour?.tilt ?? -.09, Math.cos(man.yaw)).normalize();
      this.torch.target.position.copy(p).addScaledVector(d, 10); this.torch.target.updateMatrixWorld(); on = dark; const back = d.dot(p.clone().sub(cam).normalize()); this.lamp.position.copy(p); this.lamp.visible = !eyes; this.lamp.scale.setScalar(.5 + 2.2 * Math.max(0, -back) ** 3); this.lamp.material.opacity = dark * .8;
    } else this.lamp.visible = false;
    this.torchOn = lerp(this.torchOn, on, Math.min(1, dt * 5)); this.torch.intensity = this.torchOn * 260;
    // mist: mornings, evenings, nights and rain
    const up = u.uSunAt.value.z, low = 1 - smooth(.12, .5, up); this.mist = tour?.mist ?? (abc ? .0004 : .0005 + .0026 * low + .006 * rain);
    // fire
    const P = w.people, fire = P.fire.position; this.warm = sky.day < .9 && P.fire.visible ? (1 - sky.day) * (rain > .5 && story ? 0 : 1) * clamp(1.6 - cam.distanceTo(fire) / 90, 0, 1) : 0; if (this.M) this.same.uFire.value.set(fire.x, fire.y + 1, fire.z);
    // film colours
    const night = 1 - sky.day; this.tint.copy(DAY).lerp(DUSK, (sky.dusk || 0) * (1 - rain)).lerp(NIGHT, night * .9).lerp(RAIN, rain * .8 * sky.day); this.sat = lerp(lerp(1.08, .84, night * .8), .84, rain * .8) + .08 * (sky.dusk || 0); this.cold = Math.max(night, rain * .5);
    // lens blur, only near things
    const d = cam.distanceTo(at), h = tour ? tour.h || 2 : story || abc ? 1.6 : me.height; let s = abc ? (w.abc.tray ? 0 : .22) : story ? smooth(26, 5, d) * .9 : mode !== 'play' ? .7 : w.view.eyes ? 0 : tour ? tour.blur ?? .2 : w.watch || w.viewKey === 'close' ? .8 * smooth(40, 14, d) : .1 * smooth(20, 8, d);
    this.strong = lerp(this.strong, s, Math.min(1, dt * 3)); const near = tour?.far ?? d; this.lens.x = lerp(this.lens.x, near, Math.min(1, dt * 6)); this.lens.y = abc ? Math.max(3, d * .4) : Math.max(.8, h * .75, d * .22);
    // spray
    if (this.has('spray')) this.spray.step(dt, rain, u.uWet.value); else this.spray.hide();
  }
  hunter(dark) { if (dark < .05) return null; let b = null, q = 130; for (const p of this.world.people.list) { const d = p.dead || !p.mesh.visible ? 1e9 : p.pos.distanceTo(this.world.camera.position); if (d < (p === this.lit ? q + 15 : q)) { q = d; b = p; } } return this.lit = b; }
  // Called when drawing is slow: first fewer effects, then the fast picture. The device keeps what it found until "Movie" is pressed.
  easier() { if (!this.movie || !this.auto) return false; const t = this.store.get('lookStep', 0) + 1; this.store.set('lookStep', t); this.steps(t); this.world.showLook?.(); return true; }
  steps(t) {
    if (t > 0 && !this.light) { this.light = true; this.M = null; this.free(); } if (t > 1) this.on.blur = this.on.mist = false; if (t > 2) this.on.mirror = false; if (t > 3) this.set(false); else this.apply();
  }
}
