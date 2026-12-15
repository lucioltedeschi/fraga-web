import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { createEnvironments, createBackdrop, restaurantEnv } from './environment.js';
import { FLAME_U } from './materials.js';
import { updateTweens, activeTweens, Runner, ease, lerp } from './tween.js';

export function detectTier() {
  const q = new URLSearchParams(location.search).get('calidad');
  if (q) return q;
  const ua = navigator.userAgent;
  const touch = navigator.maxTouchPoints > 1;
  const small = Math.min(screen.width, screen.height) < 600;
  const mem = navigator.deviceMemory || 8;
  const cores = navigator.hardwareConcurrency || 4;
  if (/Macintosh/.test(ua) && touch) return 'high';
  if ((touch && small) || mem <= 3 || cores <= 3) return 'low';
  if (touch || /iPad|Android|Tablet/i.test(ua)) return 'medium';
  return 'high';
}

const TIERS = {
  high: { dpr: 2, shadow: 2048, flameSteps: 30, model: 'fraga_hq.glb' },
  medium: { dpr: 1.5, shadow: 1024, flameSteps: 24, model: 'fraga_hq.glb' },
  low: { dpr: 1.25, shadow: 1024, flameSteps: 20, model: 'fraga_lite.glb' },
};
const BLOOM = new URLSearchParams(location.search).has('bloom');
const DT_CAP = new URLSearchParams(location.search).has('captura') ? 0.6 : 0.05;

export function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!c.getContext('webgl2');
  } catch { return false; }
}

const D2R = Math.PI / 180;

export class Viewer {
  constructor(canvas, tierName) {
    this.tierName = tierName;
    this.tier = TIERS[tierName] || TIERS.medium;
    this.canvas = canvas;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: !BLOOM, powerPreference: 'high-performance', preserveDrawingBuffer: new URLSearchParams(location.search).has('captura') });
    renderer.setPixelRatio(Math.min(devicePixelRatio, this.tier.dpr));
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.localClippingEnabled = true;
    this.renderer = renderer;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.05, 40);
    this.camera.position.set(-1.9, 1.2, 3.6);

    this.controls = new OrbitControls(this.camera, canvas);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.075, rotateSpeed: 0.62, zoomSpeed: 0.85, enablePan: false, minDistance: 0.32, maxDistance: 6.2, minPolarAngle: 0.08, maxPolarAngle: Math.PI * 0.56, autoRotateSpeed: 0.55 });
    this.controls.target.set(0, 0.9, 0);
    this.controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE };

    this.envs = createEnvironments(renderer);
    this.scene.environment = this.envs.studio;
    this.scene.environmentIntensity = 1.6;

    this.backdrop = createBackdrop();
    this.scene.add(this.backdrop.mesh);
    const tl = new THREE.TextureLoader();
    const img = u => tl.loadAsync(u).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.MirroredRepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 4; return t; });
    this.ready = Promise.all([
      img('/img/restaurante-escena.webp').then(t => { this.backdrop.uniforms.uImg.value = t; }),
      img('/img/restaurante-escena-blur.webp').then(t => { this.backdrop.uniforms.uBlurImg.value = t; }),
      tl.loadAsync('/img/restaurante-env.webp').then(t => {
        const old = this.envs.gastro;
        this.envs.gastro = restaurantEnv(renderer, t);
        t.dispose();
        if (this.lightMode === 'gastro') this.scene.environment = this.envs.gastro;
        old.dispose();
      }),
    ]).catch(() => {});

    this.hemi = new THREE.HemisphereLight('#e8f1ec', '#22332c', 0.55);
    this.key = new THREE.DirectionalLight('#fff6ec', 2.8);
    this.key.position.set(1.4, 4.2, 2.2);
    this.key.castShadow = true;
    const sc = this.key.shadow.camera;
    Object.assign(sc, { left: -1.2, right: 1.2, top: 1.2, bottom: -1.2, near: 0.5, far: 9 });
    this.key.shadow.mapSize.set(this.tier.shadow, this.tier.shadow);
    this.key.shadow.radius = 5;
    this.key.shadow.bias = -0.0004;
    this.key.shadow.normalBias = 0.012;
    this.key.target.position.set(0, 0.6, 0);
    this.rim = new THREE.DirectionalLight('#e3f3ec', 1.8);
    this.rim.position.set(-3, 2.5, -2.5);
    this.rim2 = new THREE.DirectionalLight('#fff1e2', 1.2);
    this.rim2.position.set(3.2, 1.8, -2.8);
    this.fill = new THREE.DirectionalLight('#ffc89a', 0);
    this.scene.add(this.hemi, this.key, this.key.target, this.rim, this.rim2, this.fill);

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.ShadowMaterial({ opacity: 0.42, color: '#000000' }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    ground.renderOrder = -1;
    this.ground = ground;
    const blobTex = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d'); const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      r.addColorStop(0, 'rgba(0,0,0,0.55)'); r.addColorStop(0.5, 'rgba(0,0,0,0.22)'); r.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
    })();
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.55), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, toneMapped: false }));
    blob.rotation.x = -Math.PI / 2; blob.position.y = 0.001;
    this.blob = blob;
    this.floor = new THREE.Group();
    this.floor.add(ground, blob);
    this.scene.add(this.floor);
    const glowTex = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d'); const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      r.addColorStop(0, 'rgba(255,150,70,1)'); r.addColorStop(0.35, 'rgba(255,120,50,0.45)'); r.addColorStop(1, 'rgba(255,90,30,0)');
      g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
    })();
    glowTex.colorSpace = THREE.SRGBColorSpace;
    this.floorGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    this.floorGlow.rotation.x = -Math.PI / 2; this.floorGlow.position.y = 0.002; this.floorGlow.renderOrder = 1;
    this.scene.add(this.floorGlow);
    this.L = {
      studio: { hemiSky: new THREE.Color('#e8f1ec'), hemiGround: new THREE.Color('#22332c'), hemi: 0.55, key: 2.8, keyColor: new THREE.Color('#fff6ec'), keyPos: new THREE.Vector3(1.4, 4.2, 2.2), rim: 1.8, rimColor: new THREE.Color('#e3f3ec'), rim2: 1.2, rim2Color: new THREE.Color('#fff1e2'), fill: 0, env: 1.6, exp: 1 },
      gastro: { hemiSky: new THREE.Color('#4a4058'), hemiGround: new THREE.Color('#3a2314'), hemi: 0.42, key: 1.55, keyColor: new THREE.Color('#ffd3a1'), keyPos: new THREE.Vector3(0.35, 4.6, 0.55), rim: 2.6, rimColor: new THREE.Color('#ffab60'), rim2: 1.7, rim2Color: new THREE.Color('#ffc58a'), fill: 1.25, env: 1.25, exp: 1.04 },
    };
    this.rimLocal = { studio: [new THREE.Vector3(-3, 2.5, -2.5), new THREE.Vector3(3.2, 1.8, -2.8)], gastro: [new THREE.Vector3(-2.4, 2.3, -3.2), new THREE.Vector3(2.8, 1.5, -2.6)] };
    this.par = { azLag: null, el: 0 };

    this.composer = null;
    if (BLOOM) {
      const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
      this.composer = new EffectComposer(renderer, rt);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.28, 0.55, 1.15);
      this.composer.addPass(this.bloom);
      this.composer.addPass(new OutputPass());
    }

    this.clock = new THREE.Timer();
    this.time = 0;
    this.listeners = new Set();
    this.paused = false;
    this.shift = new THREE.Vector2();
    this.shiftTarget = new THREE.Vector2();
    this.flight = null;
    this.lightMode = 'studio';
    this.modeMix = 0;
    this.fps = { frames: 0, t0: 0, value: 60, high: 0, worst: 0 };
    this.dprScale = 1;
    this.shadowDirty = 2;

    this.resize();
    addEventListener('resize', () => this.resize());
    renderer.setAnimationLoop(() => this.frame());
  }

  onFrame(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }

  invalidateShadows() { this.shadowDirty = 2; }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    const portrait = h > w;
    this.camera.fov = portrait ? 36 : 30;
    this.applyShift();
    if (this.composer) { this.composer.setPixelRatio(this.renderer.getPixelRatio()); this.composer.setSize(w, h); }
    this.backdrop.uniforms.uAspect.value = w / h;
  }

  applyShift() {
    const cam = this.camera, w = innerWidth, h = innerHeight, s = this.shift;
    if (Math.abs(s.x) < 1e-4 && Math.abs(s.y) < 1e-4) cam.clearViewOffset();
    else cam.setViewOffset(w, h, s.x * w, s.y * h, w, h);
    cam.updateProjectionMatrix();
    this.backdrop.uniforms.uOffset.value = s.x;
  }

  setShift(x = 0, y = 0) { this.shiftTarget.set(x, y); }

  setLightMode(mode) {
    this.lightMode = mode;
    this.scene.environment = this.envs[mode];
  }

  sphericalOf(view) {
    const t = new THREE.Vector3(...view.t);
    const az = view.az * D2R, el = view.el * D2R;
    const p = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(view.d).add(t);
    return { t, p };
  }

  currentView() {
    const t = this.controls.target.clone();
    const off = this.camera.position.clone().sub(t);
    const d = off.length();
    return { t: t.toArray(), az: Math.atan2(off.x, off.z) / D2R, el: Math.asin(off.y / d) / D2R, d };
  }

  fitDistance(view) {
    const a = innerWidth / innerHeight;
    if (a >= 1.2) return view.d * (innerHeight < 520 ? 1.1 : 1);
    if (a >= 0.95) return view.d * 1.12;
    return view.d * (a < 0.6 ? 1.45 : 1.25);
  }

  flyTo(view, duration = 1.6, e = ease.inOutQuint) {
    this.flight?.cancel();
    const run = new Runner();
    this.flight = run;
    const from = this.currentView();
    const to = { ...view, d: this.fitDistance(view) };
    let daz = to.az - from.az;
    daz = ((daz + 540) % 360) - 180;
    const t0 = new THREE.Vector3(...from.t), t1 = new THREE.Vector3(...to.t);
    this.controls.enabled = false;
    const tgt = new THREE.Vector3();
    const p = run.tween({
      duration, ease: e,
      onUpdate: k => {
        tgt.lerpVectors(t0, t1, k);
        const az = (from.az + daz * k) * D2R;
        const el = lerp(from.el, to.el, k) * D2R;
        const d = Math.exp(lerp(Math.log(from.d), Math.log(to.d), k));
        const e2 = Math.min(1.45, el + Math.sin(Math.PI * k) * Math.min(0.25, Math.abs(daz) / 720 + Math.abs(from.d - to.d) * 0.04));
        this.camera.position.set(Math.sin(az) * Math.cos(e2), Math.sin(e2), Math.cos(az) * Math.cos(e2)).multiplyScalar(d).add(tgt);
        this.controls.target.copy(tgt);
        this.camera.lookAt(tgt);
      },
    });
    return p.then(ok => { if (ok) { this.controls.enabled = true; this.controls.update(); } return ok; });
  }

  stopFlight() { this.flight?.cancel(); this.controls.enabled = true; }

  frame() {
    this.clock.update();
    const dt = Math.min(DT_CAP, this.clock.getDelta());
    if (this.paused) return;
    this.time += dt;
    updateTweens(dt);
    if (this.shift.distanceTo(this.shiftTarget) > 0.0005) { this.shift.lerp(this.shiftTarget, Math.min(1, dt * 5)); this.applyShift(); }
    const targetMix = this.lightMode === 'gastro' ? 1 : 0;
    if (Math.abs(this.modeMix - targetMix) > 0.001) {
      this.modeMix += (targetMix - this.modeMix) * Math.min(1, dt * 3);
      if (Math.abs(this.modeMix - targetMix) <= 0.001) this.modeMix = targetMix;
      this.shadowDirty = 2;
    }
    this.updateLights(dt);
    this.backdrop.uniforms.uTime.value = this.time % 10;
    if (this.controls.enabled) this.controls.update(dt);
    for (const fn of this.listeners) fn(this.time, dt);
    if (activeTweens() > 0 || this.shadowDirty > 0) { this.renderer.shadowMap.needsUpdate = true; this.shadowDirty = Math.max(0, this.shadowDirty - 1); }
    if (this.composer) this.composer.render(dt); else this.renderer.render(this.scene, this.camera);
    this.monitor();
  }

  updateLights(dt) {
    const m = this.modeMix, A = this.L.studio, B = this.L.gastro, u = this.backdrop.uniforms;
    u.uMix.value = m;
    this.hemi.color.lerpColors(A.hemiSky, B.hemiSky, m);
    this.hemi.groundColor.lerpColors(A.hemiGround, B.hemiGround, m);
    this.hemi.intensity = lerp(A.hemi, B.hemi, m);
    this.key.intensity = lerp(A.key, B.key, m);
    this.key.color.lerpColors(A.keyColor, B.keyColor, m);
    this.key.position.lerpVectors(A.keyPos, B.keyPos, m);
    this.rim.intensity = lerp(A.rim, B.rim, m); this.rim.color.lerpColors(A.rimColor, B.rimColor, m);
    this.rim2.intensity = lerp(A.rim2, B.rim2, m); this.rim2.color.lerpColors(A.rim2Color, B.rim2Color, m);
    this.scene.environmentIntensity = lerp(A.env, B.env, m);
    this.renderer.toneMappingExposure = lerp(A.exp, B.exp, m);
    const t = this.controls.target, off = this.camera.position.clone().sub(t);
    const az = Math.atan2(off.x, off.z), el = Math.asin(THREE.MathUtils.clamp(off.y / off.length(), -1, 1));
    const fx = Math.cos(az), fz = -Math.sin(az), bx = Math.sin(az), bz = Math.cos(az);
    const place = (light, i) => {
      const a = this.rimLocal.studio[i], g = this.rimLocal.gastro[i];
      const gx = g.x * fx + g.z * bx, gz = g.x * fz + g.z * bz;
      light.position.set(lerp(a.x, gx, m), lerp(a.y, g.y, m), lerp(a.z, gz, m));
    };
    place(this.rim, 0); place(this.rim2, 1);
    this.fill.intensity = lerp(A.fill, B.fill, m);
    this.fill.position.set(-1.6 * fx + 3 * bx, 2.2, -1.6 * fz + 3 * bz);
    this.scene.environmentRotation.y = m > 0.5 ? az - Math.PI / 2 : 0;
    const fl = FLAME_U.uFlameI.value;
    this.floorGlow.material.opacity = m * Math.min(1, fl) * 0.2;
    this.floorGlow.position.x = FLAME_U.uFlameBase.value.x; this.floorGlow.position.z = FLAME_U.uFlameBase.value.z;
    this.floorGlow.visible = this.floorGlow.material.opacity > 0.002;
    if (m < 0.001) return;
    const p = this.par;
    if (p.azLag === null) p.azLag = az;
    let d = az - p.azLag; d = Math.atan2(Math.sin(d), Math.cos(d));
    p.azLag += d * Math.min(1, dt * 1.1);
    d = THREE.MathUtils.clamp(d, -0.4, 0.4);
    const cam = this.camera;
    const b = new THREE.Vector3(0, 0, 0).project(cam), tp = new THREE.Vector3(0, 1, 0).project(cam);
    const h1 = Math.max(0.02, (tp.y - b.y) / 2);
    const portraitRef = innerHeight > innerWidth ? 0.33 : 0.4975;
    u.uAnchor.value.set((b.x + 1) / 2, (b.y + 1) / 2);
    u.uImgH.value = Math.pow(h1, 0.42) * Math.pow(portraitRef, 0.58) / 0.4277;
    const elc = THREE.MathUtils.clamp(el, -0.17, 0.52);
    u.uFar.value.set(d * 0.11, (elc - 0.1) * 0.22);
    u.uTop.value = THREE.MathUtils.smoothstep(el, 0.5, 1.0);
    u.uBlur.value = THREE.MathUtils.clamp((h1 / portraitRef - 1.15) * 0.45, 0, 1) * 0.9 + 0.08 + THREE.MathUtils.smoothstep(el, 0.4, 0.8) * 0.4;
  }

  setDpr(scale) {
    this.dprScale = scale;
    this.renderer.setPixelRatio(Math.max(0.5, Math.min(devicePixelRatio, this.tier.dpr) * scale));
    this.resize();
  }

  measure(ms = 1500) {
    return new Promise(res => {
      const start = performance.now();
      let t0 = 0, n = 0;
      const tick = now => {
        if (!t0) { if (now - start > 900) t0 = now; }
        else { n++; if (now - t0 >= ms) return res((n * 1000) / (now - t0)); }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  async calibrate(onProgress) {
    const scales = [1, 0.88, 0.76, 0.66];
    let start = 0;
    try { start = Math.max(0, scales.indexOf(+localStorage.getItem('fraga-dpr')) - 1); } catch {}
    let i = start, fps = 0;
    for (; i < scales.length; i++) {
      this.setDpr(scales[i]);
      onProgress?.((i + 1) / scales.length);
      fps = await this.measure();
      if (fps >= 48) break;
    }
    i = Math.min(i, scales.length - 1);
    try { localStorage.setItem('fraga-dpr', String(scales[i])); } catch {}
    this.calibration = { scale: scales[i], pixelRatio: this.renderer.getPixelRatio(), fps: Math.round(fps) };
    return this.calibration;
  }

  monitor() {
    const f = this.fps, now = performance.now();
    if (!f.t0 || now - f.last > 2500 || document.hidden) { f.t0 = now; f.last = now; f.frames = 0; f.worst = 0; return; }
    f.worst = Math.max(f.worst, now - f.last);
    f.last = now; f.frames++;
    const span = now - f.t0;
    if (span < 700) return;
    f.value = (f.frames * 1000) / span;
    f.t0 = now; f.frames = 0;
    if (!this.calibration || this.paused) return;
    const cap = this.calibration.scale;
    if (f.value < 32 && this.dprScale > 0.42) {
      this.setDpr(Math.max(0.42, this.dprScale * Math.min(0.92, Math.max(0.6, Math.sqrt(f.value / 50)))));
      f.high = 0;
    } else if (f.value > 54 && this.dprScale < cap) {
      if (++f.high >= 3) { f.high = 0; this.setDpr(Math.min(cap, this.dprScale * 1.1)); }
    } else f.high = 0;
  }

}
