import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const noise = (x, y, z) => Math.sin(x * 12.9 + y * 4.1) * 0.5 + Math.sin(y * 9.7 + z * 7.3) * 0.3 + Math.sin(z * 15.1 + x * 3.3) * 0.2;

function fireTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 92, 2, 32, 80, 60);
  grad.addColorStop(0, 'rgba(255,250,220,1)');
  grad.addColorStop(0.25, 'rgba(255,200,90,0.95)');
  grad.addColorStop(0.6, 'rgba(255,110,30,0.55)');
  grad.addColorStop(1, 'rgba(255,60,10,0)');
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(32, 4);
  g.bezierCurveTo(44, 40, 60, 70, 56, 96);
  g.bezierCurveTo(52, 122, 12, 122, 8, 96);
  g.bezierCurveTo(4, 70, 20, 40, 32, 4);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,170,80,0.9)'); r.addColorStop(0.4, 'rgba(255,120,40,0.3)'); r.addColorStop(1, 'rgba(255,90,20,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function makeFire(size = 1) {
  const tex = fireTexture();
  const g = new THREE.Group();
  const mats = [];
  for (let i = 0; i < 3; i++) {
    const m = new THREE.SpriteMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0 });
    const s = new THREE.Sprite(m);
    s.center.set(0.5, 0.08);
    s.renderOrder = 8;
    mats.push(m);
    g.add(s);
  }
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0 }));
  glow.renderOrder = 7;
  g.add(glow);
  g.userData.level = 0;
  g.userData.update = t => {
    const L = g.userData.level;
    g.visible = L > 0.002;
    if (!g.visible) return;
    g.children.forEach((s, i) => {
      if (s === glow) return;
      const f = 0.82 + 0.18 * Math.sin(t * (17 + i * 5) + i * 2) * Math.sin(t * (7 + i * 3));
      const w = size * (0.024 - i * 0.005) * (0.6 + 0.4 * L), h = size * (0.06 - i * 0.012) * f * L;
      s.scale.set(w, h, 1);
      s.position.set(Math.sin(t * 9 + i) * 0.0015 * size, 0, Math.cos(t * 7 + i) * 0.0015 * size);
      s.material.opacity = Math.min(1, L * 1.3) * (1 - i * 0.18);
    });
    glow.scale.setScalar(size * 0.11 * (0.6 + 0.4 * L));
    glow.position.y = size * 0.015;
    glow.material.opacity = 0.55 * L * (0.9 + 0.1 * Math.sin(t * 13));
  };
  return g;
}

function bagTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 768;
  const g = c.getContext('2d');
  g.fillStyle = '#efece4'; g.fillRect(0, 0, 512, 768);
  g.fillStyle = '#1d5c45'; g.fillRect(0, 0, 512, 210);
  g.fillStyle = '#c9925a'; g.fillRect(0, 210, 512, 14);
  g.fillStyle = '#1d5c45'; g.fillRect(0, 690, 512, 78);
  g.fillStyle = '#f2ede1';
  g.font = '800 92px Montserrat, system-ui, sans-serif'; g.textAlign = 'center';
  g.fillText('PELLETS', 256, 150);
  g.fillStyle = '#1d5c45';
  g.font = '600 40px Montserrat, system-ui, sans-serif';
  g.fillText('DE MADERA', 256, 300);
  g.font = '500 30px Montserrat, system-ui, sans-serif';
  g.fillStyle = '#4b5a54';
  g.fillText('Ø 6 mm · bajo nivel de cenizas', 256, 350);
  g.fillStyle = '#c9925a';
  for (let i = 0; i < 26; i++) {
    const x = 120 + (i * 53) % 280, y = 430 + ((i * 37) % 170);
    g.save(); g.translate(x, y); g.rotate(i * 0.9); g.fillRect(-16, -6, 32, 12); g.restore();
  }
  g.fillStyle = '#1d5c45';
  g.font = '800 64px Montserrat, system-ui, sans-serif';
  g.fillText('10 kg', 256, 660);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

function makeBag() {
  const W = 0.24, H = 0.36, T = 0.1;
  const geo = new THREE.BoxGeometry(W, H, T, 14, 20, 4);
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const u = v.x / (W / 2), w = v.y / (H / 2);
    const seal = 1 - Math.pow(Math.abs(w), 7);
    const th = Math.max(0.06, Math.sqrt(Math.max(0, 1 - u * u * 0.85)) * seal);
    v.z = Math.sign(v.z || 1) * (T / 2) * th;
    v.x *= 1 + 0.04 * seal - 0.05 * (1 - seal);
    v.z += noise(v.x * 6, v.y * 6, 0) * 0.002 * seal;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  const tex = bagTexture();
  const side = new THREE.MeshStandardMaterial({ color: '#e7e3d9', roughness: 0.5, metalness: 0 });
  const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.48, metalness: 0 });
  const mesh = new THREE.Mesh(geo, [side, side, side, side, face, face]);
  mesh.castShadow = true;
  const g = new THREE.Group();
  g.add(mesh);
  const cut = new THREE.Mesh(new THREE.CircleGeometry(0.022, 16), new THREE.MeshBasicMaterial({ color: '#2b2116' }));
  cut.position.set(W / 2 - 0.03, H / 2 - 0.012, 0);
  cut.rotation.x = -Math.PI / 2; cut.scale.set(1, 0.45, 1);
  g.add(cut);
  g.userData.mouth = new THREE.Vector3(W / 2 - 0.028, H / 2 - 0.004, 0);
  g.userData.size = { W, H, T };
  g.visible = false;
  return g;
}

function fluffy(r, detail, amp, color, rough = 1) {
  const geo = new THREE.IcosahedronGeometry(r, detail);
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = v.clone().normalize();
    v.addScaledVector(n, noise(n.x * 3, n.y * 3, n.z * 3) * amp * r + Math.sin(i * 1.7) * amp * 0.25 * r);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 }));
}

function makeCotton() {
  const g = new THREE.Group();
  const a = fluffy(0.016, 3, 0.35, '#f5f2ea');
  a.scale.set(1.35, 0.8, 1.15);
  const b = fluffy(0.011, 2, 0.4, '#f1ede4');
  b.position.set(0.012, 0.004, 0.006);
  g.add(a, b);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  const fire = makeFire(1.7);
  fire.position.y = 0.006;
  g.add(fire);
  g.userData.fire = fire;
  g.visible = false;
  return g;
}

function makeLighter() {
  const g = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: '#2d3033', roughness: 0.55, metalness: 0.1 });
  const steel = new THREE.MeshStandardMaterial({ color: '#c9ccd0', roughness: 0.25, metalness: 1 });
  const accent = new THREE.MeshStandardMaterial({ color: '#d0612b', roughness: 0.5 });
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.105, 0.026, 0.021, 3, 0.008), dark);
  const trig = new THREE.Mesh(new RoundedBoxGeometry(0.022, 0.012, 0.012, 2, 0.004), accent);
  trig.position.set(0.026, -0.016, 0);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.009, 0.02, 12), dark);
  neck.rotation.z = Math.PI / 2; neck.position.x = 0.062;
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0048, 0.13, 12), steel);
  barrel.rotation.z = Math.PI / 2; barrel.position.x = 0.137;
  g.add(body, trig, neck, barrel);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  const fire = makeFire(0.55);
  fire.position.set(0.205, 0.002, 0);
  g.add(fire);
  g.userData.fire = fire;
  g.userData.tip = new THREE.Vector3(0.205, 0, 0);
  g.visible = false;
  return g;
}

function makeAsh() {
  const g = new THREE.Group();
  const mound = fluffy(0.04, 3, 0.18, '#8b8780', 1);
  mound.scale.set(1, 0.22, 1);
  const geo = mound.geometry, cols = [];
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = 0.55 + 0.45 * Math.abs(Math.sin(i * 12.9898) * 0.7 + Math.sin(i * 3.1) * 0.3); cols.push(k, k * 0.98, k * 0.95); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  mound.material.vertexColors = true;
  g.add(mound);
  const char = new THREE.InstancedMesh(new THREE.BoxGeometry(0.006, 0.003, 0.004), new THREE.MeshStandardMaterial({ color: '#2a2622', roughness: 0.9 }), 26);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < 26; i++) {
    const a = i * 2.39996, r = 0.006 + ((i * 7) % 26) / 26 * 0.03;
    e.set(i, i * 1.7, i * 0.3); q.setFromEuler(e);
    m4.compose(new THREE.Vector3(Math.cos(a) * r, 0.006 - r * 0.12, Math.sin(a) * r), q, new THREE.Vector3(1 + (i % 3) * 0.4, 1, 1));
    char.setMatrixAt(i, m4);
  }
  g.add(char);
  g.visible = false;
  return g;
}

function makeSign() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 300;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const draw = (eyebrow, title) => {
    const g = c.getContext('2d');
    g.clearRect(0, 0, 1024, 300);
    const r = 46;
    g.beginPath(); g.roundRect(8, 8, 1008, 284, r);
    g.fillStyle = 'rgba(9, 30, 23, 0.9)'; g.fill();
    g.lineWidth = 3; g.strokeStyle = 'rgba(243, 236, 220, 0.5)'; g.stroke();
    g.textAlign = 'center';
    g.fillStyle = '#e0a05f';
    g.font = '700 34px Montserrat, system-ui, sans-serif';
    g.letterSpacing = '8px';
    g.fillText(eyebrow.toUpperCase(), 512, 100);
    g.letterSpacing = '0px';
    g.fillStyle = '#f6f3eb';
    g.font = '700 84px Montserrat, system-ui, sans-serif';
    g.fillText(title, 512, 205);
    tex.needsUpdate = true;
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.234), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, toneMapped: false, opacity: 0 }));
  mesh.renderOrder = 20;
  mesh.visible = false;
  mesh.userData.draw = draw;
  return mesh;
}

export function createProps(viewer, pellets) {
  const bag = makeBag(), cotton = makeCotton(), lighter = makeLighter(), ash = makeAsh(), sign = makeSign();
  viewer.scene.add(bag, lighter, sign);
  const N = 150;
  const stream = new THREE.InstancedMesh(pellets.pile.geometry, pellets.pile.material, N);
  stream.frustumCulled = false;
  stream.visible = false;
  const PAL = ['#b98a55', '#a87a48', '#c49763', '#9c6d3e', '#b3834f', '#8f6236'];
  const col = new THREE.Color();
  const seeds = Array.from({ length: N }, (_, i) => ({ ph: (i * 0.618034) % 1, j: new THREE.Vector3(Math.sin(i * 1.3), Math.sin(i * 2.7) * 0.5, Math.cos(i * 1.9)), len: 0.01 + ((i * 11) % 10) / 10 * 0.014, spin: new THREE.Vector3(Math.sin(i), Math.cos(i * 1.3), Math.sin(i * 0.7)).normalize() }));
  seeds.forEach((s, i) => stream.setColorAt(i, col.set(PAL[i % PAL.length])));
  viewer.scene.add(stream);
  const pour = { on: false, rate: 0, t0: 0, surface: 0.4 };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3(), mouth = new THREE.Vector3(), dir = new THREE.Vector3();
  const T = 0.62;

  const updateStream = t => {
    if (!stream.visible) return;
    bag.updateWorldMatrix(true, false);
    mouth.copy(bag.userData.mouth).applyMatrix4(bag.matrixWorld);
    dir.set(-0.12 - mouth.x, 0, -mouth.z).multiplyScalar(1.1);
    const el = t - pour.t0;
    for (let i = 0; i < N; i++) {
      const s = seeds[i];
      const age = ((t * 1.6 + s.ph) % 1) * T;
      const vis = i / N < pour.rate && el > age;
      pos.copy(mouth).addScaledVector(s.j, 0.006);
      pos.addScaledVector(dir, age).addScaledVector(s.j, age * 0.03);
      pos.y -= 0.15 * age + 4.9 * age * age;
      pos.x = Math.min(-0.04, Math.max(-0.2, pos.x)); pos.z = Math.min(0.11, Math.max(-0.11, pos.z));
      const ok = vis && pos.y > pour.surface;
      q.setFromAxisAngle(s.spin, t * 7 + i);
      sc.set(ok ? s.len : 1e-5, ok ? 1 : 1e-5, ok ? 1 : 1e-5);
      m4.compose(pos, q, sc);
      stream.setMatrixAt(i, m4);
    }
    stream.instanceMatrix.needsUpdate = true;
  };

  viewer.onFrame(t => {
    updateStream(t);
    cotton.userData.fire.userData.update(t);
    lighter.userData.fire.userData.update(t);
    if (sign.visible) {
      sign.quaternion.copy(viewer.camera.quaternion);
      sign.position.y = sign.userData.y + Math.sin(t * 1.4) * 0.008;
    }
  });

  return {
    bag, cotton, lighter, ash, sign, stream, pour,
    startPour(t) { pour.t0 = t; stream.visible = true; },
    stopPour() { stream.visible = false; pour.rate = 0; },
    showSign(eyebrow, title, at) { sign.userData.draw(eyebrow, title); sign.position.set(...at); sign.userData.y = at[1]; sign.visible = true; },
    reset() {
      for (const o of [bag, cotton, lighter, ash, sign]) { o.visible = false; if (o !== ash && o !== cotton) viewer.scene.attach(o); }
      cotton.removeFromParent(); ash.removeFromParent();
      cotton.userData.fire.userData.level = 0;
      lighter.userData.fire.userData.level = 0;
      sign.material.opacity = 0;
      stream.visible = false; pour.rate = 0;
    },
  };
}
