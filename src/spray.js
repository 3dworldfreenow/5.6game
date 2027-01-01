// Drops, splashes and dust: one pool of points for the whole world.
import * as THREE from 'three';
import { clamp, heightAt } from './terrain.js';

const rand = Math.random;
export class Spray {
  constructor(world, light) {
    const n = this.n = light ? 420 : 1000; this.world = world; this.next = 0; this.live = 0;
    this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.a = new Float32Array(n * 4); this.t = new Float32Array(n).fill(9); this.life = new Float32Array(n).fill(1); this.size = new Float32Array(n); this.kind = new Uint8Array(n);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aLook', new THREE.BufferAttribute(this.a, 4).setUsage(THREE.DynamicDrawUsage));
    const s = world.sky.shared; // aLook: size, strength, kind (0 drop, 1 dust), stretch
    this.o = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uHorizon: s.uHorizon, uSunColor: s.uSunColor, uDay: s.uDay, uTall: { value: 600 }, uGlow: { value: 0 } },
      vertexShader: 'attribute vec4 aLook;uniform float uTall;varying vec3 vL;void main(){vL=aLook.yzw;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(aLook.x*uTall/max(.3,-m.z),90.);if(aLook.y<=0.)gl_Position=vec4(9.,9.,9.,1.);}',
      fragmentShader: `uniform vec3 uHorizon,uSunColor;uniform float uDay;varying vec3 vL;void main(){vec2 q=gl_PointCoord*2.-1.;q.x*=vL.z;float r=dot(q,q);if(r>1.)discard;
        vec3 c=vL.y>.5&&vL.y<1.5?vec3(.62,.52,.38)*(uHorizon*.5+uSunColor*(.12+.45*uDay)):uHorizon*.75+uSunColor*(.1+.4*uDay)+.03;float a=vL.y>.5?(1.-r)*(1.-r):1.-r*r;gl_FragColor=vec4(c,a*vL.x);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); this.o.frustumCulled = false; this.o.layers.set(1); this.o.renderOrder = 2; this.o.visible = false; world.scene.add(this.o);
  }
  hide() { this.o.visible = false; }
  add(x, y, z, vx, vy, vz, size, life, kind) { const i = this.next = (this.next + 1) % this.n; this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.t[i] = 0; this.life[i] = life; this.size[i] = size; this.kind[i] = kind; }
  // Feet of one animal or person. The faster it goes, the more flies up.
  feet(d, dt, wet) {
    if (d.air || !(d.speed > .6)) return; const { x, z } = d.pos, h = heightAt(x, z), deep = h < -.03, R = d.radius || .4, go = d.speed, m = clamp(R, .4, 2.2);
    const rate = (deep ? 120 : wet > .25 ? 34 * wet : go > 5 ? 3.5 : 0) * m * clamp(go / 6, .15, 3); d.drip = (d.drip || 0) + rate * dt; const sx = Math.sin(d.yaw), cz = Math.cos(d.yaw), y = Math.max(h, 0) + .05, step = Math.floor((d.phase || 0) / Math.PI) % 2 ? 1 : -1;
    while (d.drip > 1) { d.drip--; const side = step * R * .5 + (rand() - .5) * R * .5, b = -(rand() * R * .8), px = x + cz * side + sx * b, pz = z - sx * side + cz * b, out = (rand() - .5) * 2 * (1 + go * .12);
      if ((deep || wet > .25) && rand() < .12) this.add(px, y + .1, pz, cz * out * .5 + sx * go * .1, .8 + rand() * (.6 + go * .14), -sx * out * .5 + cz * go * .1, (.5 + rand() * .7) * m, .45 + rand() * .35, 2); // a soft cloud of fine drops
      else if (deep || wet > .25) this.add(px, y, pz, cz * out + sx * go * (.15 - rand() * .35), 1.2 + rand() * (1 + go * .32) * Math.sqrt(m), -sx * out + cz * go * (.15 - rand() * .35), (.05 + rand() ** 3 * .17) * m, .5 + rand() * .6, 0);
      else this.add(px, y, pz, cz * out * .4 - sx * go * .06, .4 + rand() * .7, -sx * out * .4 - cz * go * .06, (.35 + rand() * .5) * m, 1 + rand() * .7, 1); }
  }
  step(dt, rain, wet) {
    const w = this.world, c = w.camera.position, mode = w.mode, near = d => Math.hypot(d.pos.x - c.x, d.pos.z - c.z) < 75; this.o.visible = true; this.o.material.uniforms.uTall.value = w.renderer.domElement.height / (2 * Math.tan(w.camera.fov * Math.PI / 360));
    if (mode === 'story' || mode === 'abc') { for (const a of w.story.live()) if (near(a)) this.feet(a, dt, wet); }
    else if (mode === 'play') { if (w.tour?.shot?.cast) for (const d of w.tour.shot.cast) this.feet(d, dt, wet); else { this.feet(w.me, dt, wet); for (const d of w.life.animals) if (d.mesh.visible && near(d)) this.feet(d, dt, wet); for (const d of w.people.list) if (near(d)) this.feet(d, dt, wet); } }
    if (rain > .1) { this.fall = (this.fall || 0) + rain * (this.n > 500 ? 240 : 110) * dt; while (this.fall > 1) { this.fall--; const a = rand() * 6.283, r = 1.5 + rand() * 17, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r, y = Math.max(0, heightAt(x, z)); if (y < c.y + 2) this.add(x, y + .03, z, (rand() - .5) * .8, .8 + rand() * .9, (rand() - .5) * .8, .022 + rand() * .022, .22, 0); } }
    const { p, v, t, life, size, kind, a } = this;
    for (let i = 0; i < this.n; i++) {
      const k = i * 3, q = i * 4; if (t[i] >= life[i]) { a[q + 1] = 0; continue; } t[i] += dt; const u = t[i] / life[i], dust = kind[i] > 0;
      v[k + 1] -= (kind[i] === 2 ? 3 : dust ? .5 : 9.8) * dt; if (dust) { v[k] *= 1 - dt * 1.5; v[k + 2] *= 1 - dt * 1.5; } p[k] += v[k] * dt; p[k + 1] += v[k + 1] * dt; p[k + 2] += v[k + 2] * dt;
      if (!dust && v[k + 1] < 0 && p[k + 1] < Math.max(0, heightAt(p[k], p[k + 2]))) t[i] = life[i];
      a[q] = size[i] * (dust ? 1 + u * 1.8 : 1); a[q + 1] = dust ? (kind[i] === 2 ? .2 : .3) * (1 - u) * Math.min(1, u * 8) : .75 * (1 - u * .6); a[q + 2] = kind[i]; a[q + 3] = dust ? 1 : 1 + Math.min(1.2, Math.abs(v[k + 1]) * .22);
    }
    this.o.geometry.attributes.position.needsUpdate = this.o.geometry.attributes.aLook.needsUpdate = true;
  }
}
