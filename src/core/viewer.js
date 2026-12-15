import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { createEnvironments, createBackdrop } from './environment.js';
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
  medium: { dpr: 1.5, shadow: 2048, flameSteps: 26, model: 'fraga_hq.glb' },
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
    this.ready = new THREE.TextureLoader().loadAsync('/img/restaurante-blur.webp').then(t => { t.colorSpace = THREE.SRGBColorSpace; this.backdrop.uniforms.uImg.value = t; }).catch(() => {});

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
    this.scene.add(this.hemi, this.key, this.key.target, this.rim, this.rim2);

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
    this.fps = { frames: 0, acc: 0, value: 60 };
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
      this.backdrop.uniforms.uMix.value = this.modeMix;
      this.key.intensity = lerp(2.8, 1.0, this.modeMix);
      this.rim.intensity = lerp(1.8, 0.5, this.modeMix);
      this.rim2.intensity = lerp(1.2, 0.9, this.modeMix);
      this.hemi.intensity = lerp(0.55, 0.18, this.modeMix);
      this.scene.environmentIntensity = lerp(1.6, 1.0, this.modeMix);
      this.renderer.toneMappingExposure = lerp(1, 1.08, this.modeMix);
    }
    this.backdrop.uniforms.uTime.value = this.time % 10;
    if (this.controls.enabled) this.controls.update(dt);
    for (const fn of this.listeners) fn(this.time, dt);
    if (activeTweens() > 0 || this.shadowDirty > 0) { this.renderer.shadowMap.needsUpdate = true; this.shadowDirty = Math.max(0, this.shadowDirty - 1); }
    if (this.composer) this.composer.render(dt); else this.renderer.render(this.scene, this.camera);
    this.monitor(dt);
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

  monitor(dt) {
    const f = this.fps;
    f.frames++; f.acc += dt;
    if (f.acc < 2) return;
    f.value = f.frames / f.acc; f.frames = 0; f.acc = 0;
    if (!this.calibration || this.paused) return;
    f.low = f.value < 36 ? (f.low || 0) + 1 : 0;
    if (f.low >= 2 && this.dprScale > 0.6) { f.low = 0; this.setDpr(this.dprScale * 0.9); }
  }
}
