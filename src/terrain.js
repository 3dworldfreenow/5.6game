// The island: height map, ground mesh, sea and lava. 1 unit = 1 metre, sea level is y = 0.
import * as THREE from 'three';

export const HALF = 450;            // the ground mesh spans -HALF..HALF
const CELLS = 225, CELL = (HALF * 2) / CELLS;
export const VOLCANO = { x: -205, z: -215 };
const LAKE = { x: 110, z: 40 };
const RIVER = [[-120, -120], [-60, -60], [10, -45], [60, 10], [110, 40], [175, 85], [215, 160], [300, 210], [420, 270]];

const LAVA = [[0.75, 105], [1.9, 80], [-0.5, 70]]; // streams: angle, length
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

// Rock from a photo with a height map, and rings where rain hits water.
const ROCK_GLSL = `
uniform sampler2D uRock,uRockH;uniform float uRockOn;
float rockH(vec2 p){return texture2D(uRockH,p*.11).r*.75+texture2D(uRockH,p*.43+.37).r*.25;}
vec3 rockC(vec2 p){vec3 c=texture2D(uRock,p*.11).rgb*3.1*mix(.75,1.25,texture2D(uRock,p*.43+.37).g*2.6);return mix(vec3(dot(c,vec3(.33))),c,.42);}
vec3 sides(vec3 n){vec3 w=pow(abs(n),vec3(4.));return w/(w.x+w.y+w.z);}
float rockH3(vec3 p,vec3 w){float h=0.;if(w.x>.04)h+=w.x*rockH(p.zy);if(w.y>.04)h+=w.y*rockH(p.xz);if(w.z>.04)h+=w.z*rockH(p.xy);return h;}
vec3 rockC3(vec3 p,vec3 w){vec3 c=vec3(0.);if(w.x>.04)c+=w.x*rockC(p.zy);if(w.y>.04)c+=w.y*rockC(p.xz);if(w.z>.04)c+=w.z*rockC(p.xy);return c;}
// Tilts the normal by the slope of the height map. p: place on the rock, o: the same place as the camera sees it.
vec3 bumpy(vec3 o,vec3 N,vec3 p,vec3 w,float k){float h=rockH3(p,w);vec2 d=vec2(rockH3(p+dFdx(p),w)-h,rockH3(p+dFdy(p),w)-h);vec3 a=dFdx(o),b=dFdy(o),r=cross(b,N),q=cross(N,a);float e=dot(a,r);vec3 g=sign(e)*(d.x*r+d.y*q);return normalize(abs(e)*N-k*clamp(1.5-length(o)*.02,.2,1.)*g);}`;
const RING_GLSL = `
vec2 rings(vec2 p,float t){vec2 s=vec2(0.);for(int i=0;i<2;i++){vec2 q=p*(1.6+float(i)*.9)+float(i)*3.7,c=floor(q);float r=h21(c+float(i)*17.),k=fract(t*.9+r);vec2 f=fract(q)-.5-(vec2(h21(c+5.),h21(c+9.))-.5)*.4;float d=length(f);s+=f/max(d,.01)*sin((d-k*.45)*48.)*smoothstep(.07,0.,abs(d-k*.45))*(1.-k);}return s;}`;
// What a flat piece of water at `p` mirrors. The mirror picture belongs to one height (uMirrorY); elsewhere the sky colour is used.
const MIRROR_GLSL = `
uniform sampler2D uMirror;uniform mat4 uMirrorM;uniform float uMirrorY,uMirrorW;
vec3 mirrored(vec3 p,vec2 n,vec3 sky,float blur,float reach){float w=uMirrorW*(1.-smoothstep(reach*.5,reach,abs(p.y-uMirrorY)));if(w<=0.)return sky;
vec4 q=uMirrorM*vec4(p.x,uMirrorY,p.z,1.);vec2 uv=q.xy/q.w+n;w*=step(0.,q.w);return mix(sky,texture2D(uMirror,clamp(uv,.002,.998),blur).rgb,w);}`;

export function makeGround(shared) {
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
    for (const k of ['uTime', 'uWet', 'uPool', 'uRain', 'uMirror', 'uMirrorM', 'uMirrorY', 'uMirrorW', 'uRock', 'uRockH', 'uRockOn', 'uHorizon', 'uZenith']) s.uniforms[k] = shared[k];
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vGround;varying vec3 vUp;varying float vHigh;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround=position.xz;vUp=normal;vHigh=position.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vGround;varying vec3 vUp;varying float vHigh;uniform float uTime,uWet,uPool,uRain;uniform vec3 uHorizon,uZenith;' + NOISE_GLSL + ROCK_GLSL + RING_GLSL + MIRROR_GLSL)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float g=vnoise(vGround*.35)*.45+vnoise(vGround*1.7)*.33+vnoise(vGround*7.)*.22;
        diffuseColor.rgb*=.66+.68*g;
        vec3 up=normalize(vUp);float rocky=uRockOn*smoothstep(.9,.76,up.y),pool=0.,film=0.,rough=vnoise(vGround*.5)*.6+vnoise(vGround*2.3)*.4;
        vec3 gp=vec3(vGround.x,vHigh,vGround.y),side=sides(up);if(rocky>0.)diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*rockC3(gp,side)*1.15,rocky);
        if(uWet>0.){float flat_=smoothstep(.955,.99,up.y)*smoothstep(.2,.6,vHigh);
          pool=uPool*flat_*smoothstep(1.16-uPool*.44,1.2-uPool*.44,vnoise(vGround*.17+3.)+.42*vnoise(vGround*.61));
          film=uWet*smoothstep(.25,.75,rough);diffuseColor.rgb*=mix(1.,.56,uWet*(.55+.45*rough));diffuseColor.rgb*=1.-.6*pool;}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor=mix(mix(roughnessFactor,.34,film*.85),.06,pool);`) // wet in uneven patches
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec2 rip=vec2(0.);
        if(rocky>0.)normal=bumpy(-vViewPosition,normal,gp,side,rocky*1.3);
        if(pool>0.){rip=(vec2(vnoise(vGround*3.+uTime),vnoise(vGround*3.+9.-uTime))-.5)*.05+(uRain>.05?rings(vGround,uTime)*.22*uRain:vec2(0.));normal=normalize(mix(normal,(viewMatrix*vec4(normalize(vec3(rip.x,1.,rip.y)),0.)).xyz,pool));}`)
      .replace('#include <opaque_fragment>', `
        if(uWet>0.){vec3 P=vec3(vGround.x,vHigh,vGround.y),v=normalize(cameraPosition-P);float f=pow(1.-max(v.y,0.),4.);vec3 sky=mix(uHorizon,uZenith,smoothstep(0.,.6,v.y));
          float k=pool*(.3+.65*f)+(1.-pool)*film*.3*f*smoothstep(.9,.98,up.y);if(k>.004)outgoingLight=mix(outgoingLight,mirrored(P,rip*.22+(rough-.5)*.05*(1.-pool),sky,mix(3.5,0.,pool),5.),k);}
        #include <opaque_fragment>`);
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

// Real stone for steep places: a fine net of points that travels with the camera and is pushed out by the height map of the rock photo.
export function makeCliff(shared, light) {
  const N = light ? 120 : 210, S = light ? .42 : .32, heights = new THREE.DataTexture(grid, row, row, THREE.RedFormat, THREE.FloatType); heights.needsUpdate = true;
  const px = new Uint8Array(row * row * 4), c = new THREE.Color();
  for (let j = 0; j < row; j++) for (let i = 0; i < row; i++) { const x = i * CELL - HALF, z = j * CELL - HALF, k = j * row + i; groundColor(x, z, grid[k], Math.max(.9, slopeAt(x, z)), c).convertLinearToSRGB(); px.set([c.r * 255, c.g * 255, c.b * 255, 255], k * 4); }
  for (const [angle, len] of LAVA) for (let d = 10; d < 21 + len; d += 2) { // no stones on the lava (alpha 0)
    const a = angle + Math.sin(d * 0.07) * 0.13, i = (VOLCANO.x + Math.cos(a) * d + HALF) / CELL, j = (VOLCANO.z + Math.sin(a) * d + HALF) / CELL;
    for (let q = Math.floor(j) - 1; q < j + 2; q++) for (let p = Math.floor(i) - 1; p < i + 2; p++) if (Math.hypot(p - i, q - j) < 1.5) px[(q * row + p) * 4 + 3] = 0;
  }
  const tint = new THREE.DataTexture(px, row, row); tint.colorSpace = THREE.SRGBColorSpace; tint.magFilter = tint.minFilter = THREE.LinearFilter; tint.needsUpdate = true;
  const own = { uHeights: { value: heights }, uTint: { value: tint }, uAt: { value: new THREE.Vector2() } };
  const mat = new THREE.MeshStandardMaterial({ roughness: .95 });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, own); for (const k of ['uRock', 'uRockH', 'uRockOn', 'uWet', 'uFoot']) s.uniforms[k] = shared[k];
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      uniform sampler2D uHeights,uRockH,uTint;uniform vec2 uAt;uniform vec3 uFoot;varying float vOn;varying vec3 vP,vU;varying float vDeep;
      float hAt(vec2 p){vec2 g=clamp((p+${HALF.toFixed(1)})/${CELL.toFixed(1)},0.,${(CELLS - .001).toFixed(3)});ivec2 i=ivec2(g);vec2 f=g-vec2(i);float a=texelFetch(uHeights,i,0).r,b=texelFetch(uHeights,i+ivec2(0,1),0).r,c=texelFetch(uHeights,i+ivec2(1,1),0).r,d=texelFetch(uHeights,i+ivec2(1,0),0).r;
        return f.x+f.y<1.?a+f.x*(d-a)+f.y*(b-a):c+(1.-f.x)*(b-c)+(1.-f.y)*(d-c);}
      vec3 upAt(vec2 p){return normalize(vec3(hAt(p-vec2(3.,0.))-hAt(p+vec2(3.,0.)),6.,hAt(p-vec2(0.,3.))-hAt(p+vec2(0.,3.))));}
      float st2(vec2 p){float a=textureLod(uRockH,p*.11,1.).r,b=textureLod(uRockH,p*.43+.37,1.).r;return a*a*2.3+b*.45;}
      float stone(vec3 p,vec3 u){vec3 w=pow(abs(u),vec3(4.));w/=w.x+w.y+w.z;return w.x*st2(p.zy)+w.y*st2(p.xz)+w.z*st2(p.xy);}
      float onAt(vec2 p,float y){vec2 q=abs(p-uAt)/${(N * S / 2).toFixed(2)};return smoothstep(.86,.72,y)*(1.-smoothstep(.72,.98,max(q.x,q.y)))*smoothstep(uFoot.z,uFoot.z*2.2,distance(p,uFoot.xy))*smoothstep(.35,.95,textureLod(uTint,(p+${(HALF + CELL / 2).toFixed(1)})/${(row * CELL).toFixed(1)},0.).a);}
      vec3 push(vec2 p){vec3 u=upAt(p);float o=onAt(p,u.y),h=hAt(p);vec3 b=vec3(p.x,h,p.y);return b+vec3(0.,-.06+.1*o,0.)+u*stone(b,u)*o;}`)
      .replace('#include <beginnormal_vertex>', `vec2 gp=position.xz+uAt;vec3 P0=push(gp),PX=push(gp+vec2(.3,0.)),PZ=push(gp+vec2(0.,.3));vec3 objectNormal=normalize(cross(PZ-P0,PX-P0));
        vec3 gu=upAt(gp),gb=vec3(gp.x,hAt(gp),gp.y);vOn=onAt(gp,gu.y);vP=gb;vU=gu;vDeep=stone(gb,gu);`)
      .replace('#include <begin_vertex>', 'vec3 transformed=P0;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uTint;uniform float uWet;varying float vOn;varying vec3 vP,vU;varying float vDeep;' + ROCK_GLSL)
      .replace('#include <color_fragment>', `if(vOn<.03||uRockOn<.5)discard;vec3 side=sides(normalize(vU));
        diffuseColor.rgb=texture2D(uTint,(vP.xz+${HALF.toFixed(1)}+${(CELL / 2).toFixed(1)})/${(row * CELL).toFixed(1)}).rgb*rockC3(vP,side)*(.42+.6*min(vDeep,1.4))*mix(1.,.6,uWet);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.38,uWet*.8);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=bumpy(-vViewPosition,normal,vP*2.3,side,.22);');
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(N * S, N * S, N, N).rotateX(-Math.PI / 2), mat); mesh.frustumCulled = false; mesh.receiveShadow = true;
  // Shown only where a steep place is near.
  mesh.follow = p => { own.uAt.value.set(Math.round(p.x / S) * S, Math.round(p.z / S) * S); let near = false; for (let a = 0; a < 24 && !near; a++) { const r = N * S * .5 * (.25 + .25 * (a % 3)), t = a / 24 * 6.283; near = slopeAt(p.x + Math.cos(t) * r, p.z + Math.sin(t) * r) > .55; } mesh.visible = near && shared.uRockOn.value > 0; };
  return mesh;
}
export { ROCK_GLSL };

export function makeWater(shared) {
  const data = new Uint8Array(row * row);
  for (let i = 0; i < data.length; i++) data[i] = clamp((grid[i] + 12) / 16, 0, 1) * 255;
  const depth = new THREE.DataTexture(data, row, row, THREE.RedFormat);
  depth.unpackAlignment = 1; depth.magFilter = depth.minFilter = THREE.LinearFilter; depth.needsUpdate = true;
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { ...shared, uDepth: { value: depth } },
    vertexShader: `varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform sampler2D uDepth;uniform float uTime;uniform vec3 uSunDir,uSunColor,uHorizon,uZenith;uniform float uDay,uFog,uRain;varying vec3 vP;${NOISE_GLSL}${RING_GLSL}${MIRROR_GLSL}
    float wave(vec2 p){return vnoise(p*.22+uTime*.35)+.6*vnoise(p*.55-uTime*.5)+.3*vnoise(p*1.6+uTime*.9);}
    void main(){
      vec2 uv=(vP.xz+${HALF.toFixed(1)})/${(HALF * 2).toFixed(1)};
      float ground=texture2D(uDepth,clamp(uv,0.,1.)).r*16.-12.;
      if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.)ground=-12.;
      float d=max(0.,-ground);float dist=distance(cameraPosition,vP);
      float e=.35,w=wave(vP.xz);float k=.55/(1.+dist*.012)*mix(1.,.55,step(.01,uMirrorW));
      vec3 n=normalize(vec3((w-wave(vP.xz+vec2(e,0.)))*k,1.,(w-wave(vP.xz+vec2(0.,e)))*k));
      if(uRain>.05&&dist<45.){vec2 q=rings(vP.xz,uTime)*.3*uRain*(1.-dist/45.);n=normalize(n+vec3(q.x,0.,q.y));}
      vec3 v=normalize(cameraPosition-vP);
      float fres=.04+.75*pow(1.-max(dot(n,v),0.),4.);if(uMirrorW>0.)fres=mix(fres,.1+.82*pow(1.-max(v.y,0.),3.),uMirrorW);
      vec3 body=mix(vec3(.10,.50,.47),vec3(.015,.15,.25),smoothstep(.5,8.,d))*(.12+.88*uDay);
      vec3 r=reflect(-v,n);vec3 sky=mix(uHorizon,uZenith,smoothstep(0.,.6,abs(r.y)));
      sky=mirrored(vP,n.xz*vec2(.1,.16),sky,0.,1.);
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
  for (const [angle, len] of LAVA) {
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
