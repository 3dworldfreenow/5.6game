// Sky dome, sun and moon light, fog, stars, volcano smoke and fireflies.
import * as THREE from 'three';
import { VOLCANO, clamp, heightAt, lerp, smooth } from './terrain.js';

const C = s => new THREE.Color(s);
const DAY = { zenith: C('#2f7fc4'), horizon: C('#bfe0dc'), sun: C('#fff1d6'), hemi: C('#cfe8f2'), soil: C('#6c6a3c') };
const DUSK = { zenith: C('#46508f'), horizon: C('#ff9a58'), sun: C('#ff9245'), hemi: C('#d9a08c'), soil: C('#5a4433') };
const NIGHT = { zenith: C('#070f2a'), horizon: C('#1c3556'), sun: C('#8fb2ff'), hemi: C('#4a6aa8'), soil: C('#1d2636') };

function puffTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.5, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export class Sky {
  constructor(scene, light) {
    this.shared = {
      uTime: { value: 0 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunColor: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() }, uZenith: { value: new THREE.Color() }, uDay: { value: 1 }, uFog: { value: .0017 },
    };
    this.time = .3; // 0 = midnight, .25 = sunrise, .5 = noon, .75 = sunset
    this.scene = scene;
    scene.fog = new THREE.FogExp2(0xffffff, .0017);
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(2400, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: this.shared,
      vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform vec3 uSunDir,uSunColor,uHorizon,uZenith;uniform float uDay,uTime;varying vec3 vD;
      float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.;a*=.5;}return s;}
      void main(){vec3 d=normalize(vD);float s=max(dot(d,uSunDir),0.);
        vec3 c=mix(uHorizon,uZenith,pow(smoothstep(-.02,.75,d.y),.7));
        c+=uSunColor*(pow(s,9.)*.22+pow(s,90.)*.35)*(.25+.75*uDay);
        float disc=smoothstep(.9991,.9995,s);
        vec2 q=d.xz/max(d.y,.03);
        if(d.y>0.){vec2 g=floor(d.xz/(d.y+.4)*190.);c+=step(.9965,h(g))*(1.-uDay)*(.4+.6*h(g+3.))*smoothstep(.02,.2,d.y);
          float k=smoothstep(.48,.78,fbm(q*.55+uTime*.006))*smoothstep(.03,.28,d.y);
          c=mix(c,mix(uHorizon,vec3(1.),.55)*(.16+.9*uDay)+uSunColor*pow(s,6.)*.3,k*.8);disc*=1.-k*.7;}
        c+=uSunColor*disc*mix(1.2,4.,uDay);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }));
    this.dome.renderOrder = -1; this.dome.frustumCulled = false;
    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(light ? 1024 : 2048);
    this.sun.shadow.normalBias = .12; this.sun.shadow.bias = -.0004;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x555533, 1);
    this.glow = new THREE.PointLight(0xff6a20, 9000, 260, 1.9);
    this.crater = new THREE.Vector3(VOLCANO.x, heightAt(VOLCANO.x, VOLCANO.z) + 26, VOLCANO.z);
    this.glow.position.copy(this.crater);
    scene.add(this.dome, this.sun, this.sun.target, this.hemi, this.glow);

    const tex = puffTexture();
    this.smoke = Array.from({ length: light ? 24 : 40 }, (_, i) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, rotation: i * 2 }));
      s.userData.t = i / (light ? 24 : 40); scene.add(s); return s;
    });
    const n = 160, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) pos.set([(Math.random() - .5) * 90, Math.random() * 5 + .5, (Math.random() - .5) * 90], i * 3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.flies = new THREE.Points(g, new THREE.PointsMaterial({ map: tex, color: 0xe6ff7a, size: .5, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.flies.frustumCulled = false; scene.add(this.flies);
  }

  update(dt, camera, focus) {
    const u = this.shared; u.uTime.value += dt;
    this.time = (this.time + dt / 420) % 1; // a day lasts seven minutes
    const a = (this.time - .25) * Math.PI * 2, up = Math.sin(a);
    const day = smooth(-.12, .22, up), dusk = smooth(-.22, .02, up) * (1 - smooth(.08, .45, up));
    const mix = k => NIGHT[k].clone().lerp(DAY[k], day).lerp(DUSK[k], dusk * .85);
    const dir = u.uSunDir.value.set(Math.cos(a), up, .45).normalize();
    if (up < -.06) dir.set(-Math.cos(a), -up, -.45).normalize(); // the moon takes over
    u.uZenith.value.copy(mix('zenith')); u.uHorizon.value.copy(mix('horizon')); u.uSunColor.value.copy(mix('sun')); u.uDay.value = day;
    this.day = day;
    this.scene.fog.color.copy(u.uHorizon.value);
    this.sun.color.copy(u.uSunColor.value);
    this.sun.intensity = lerp(1.1, 3.6, day) * smooth(-.02, .12, Math.max(dir.y, .02) + .02) * (Math.abs(up + .06) < .04 ? .6 : 1);
    this.hemi.color.copy(mix('hemi')); this.hemi.groundColor.copy(mix('soil')); this.hemi.intensity = lerp(1.1, 1.7, day);
    const reach = this.reach || 60, cam = this.sun.shadow.camera;
    if (cam.right !== reach) { cam.left = cam.bottom = -reach; cam.right = cam.top = reach; cam.near = 1; cam.far = 420; cam.updateProjectionMatrix(); }
    const step = reach * 2 / this.sun.shadow.mapSize.x * 8; // whole steps keep shadow edges from crawling
    this.sun.target.position.set(Math.round(focus.x / step) * step, Math.round(focus.y / step) * step, Math.round(focus.z / step) * step);
    this.sun.position.copy(this.sun.target.position).addScaledVector(dir, 200);
    this.dome.position.copy(camera.position);
    this.glow.intensity = (7000 + Math.sin(u.uTime.value * 5) * 900) * (1.4 - day * .8);
    for (const s of this.smoke) {
      const t = s.userData.t = (s.userData.t + dt / 24) % 1, w = 14 + t * 105;
      s.position.set(this.crater.x + t * t * 130 + Math.sin(t * 9 + s.material.rotation) * 5, this.crater.y - 8 + t * 135, this.crater.z + t * 35);
      s.scale.set(w, w, 1);
      s.material.opacity = smooth(0, .07, t) * (1 - t) * .62;
      s.material.color.set('#54494b').lerp(u.uHorizon.value, t * .55).multiplyScalar(lerp(.3, 1, day));
      if (t < .13) s.material.color.lerp(C('#ff7a30'), (1 - t / .13) * .8);
    }
    this.flies.position.set(focus.x, heightAt(focus.x, focus.z), focus.z);
    this.flies.rotation.y = u.uTime.value * .02;
    this.flies.material.opacity = clamp(1 - day * 1.6, 0, 1) * (.65 + .35 * Math.sin(u.uTime.value * 2));
    this.flies.visible = this.flies.material.opacity > .01;
  }
}
