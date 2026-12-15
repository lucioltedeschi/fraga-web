import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { ease, lerp } from './tween.js';

const FINGERS = [
  { x: 0.027, y: 0.093, l: [0.042, 0.026, 0.021], r: 0.0096, s: -0.09 },
  { x: 0.009, y: 0.097, l: [0.046, 0.029, 0.022], r: 0.0099, s: 0 },
  { x: -0.009, y: 0.094, l: [0.043, 0.027, 0.021], r: 0.0094, s: 0.07 },
  { x: -0.026, y: 0.087, l: [0.034, 0.022, 0.019], r: 0.0086, s: 0.15 },
];
const THUMB = { p: [0.028, 0.022, 0.006], l: [0.05, 0.031, 0.026], r: 0.0118 };

export const POSES = {
  open: { curl: [0.05, 0.05, 0.05, 0.05], spread: 0.6, th: [-0.383, 0.134, -0.727, 0.77, 0.57] },
  relaxed: { curl: [0.22, 0.28, 0.32, 0.36], spread: 0.25, th: [-0.145, 0.247, -0.3, 0.786, 0.579] },
  ready: { curl: [0.32, 0.36, 0.4, 0.44], spread: 0.15, th: [-0.037, -0.022, -0.26, 0.59, 0.438] },
  flat: { curl: [0.12, 0.12, 0.12, 0.12], spread: 0.05, th: [-0.416, 0.38, -0.569, 1.14, 0.776] },
  lift: { curl: [0.42, 0.44, 0.46, 0.5], spread: 0, th: [-0.49, 0.434, -0.456, 0.965, 0.687] },
  grip: { curl: [0.78, 0.8, 0.82, 0.84], spread: 0, th: [0.234, 0.04, 0.09, 0.551, 0.379] },
  hold: { curl: [0.64, 0.66, 0.68, 0.72], spread: 0, th: [0.518, 0.144, 0.14, 0.026, 0.005] },
  pinch: { curl: [0.64, 0.7, 0.76, 0.82], spread: 0, th: [0.3, -0.082, -0.064, 0.623, 0.545] },
};

export const ANCHORS = {
  grip: new THREE.Vector3(0.0, 0.092, 0.027),
  pinch: new THREE.Vector3(0.026, 0.133, 0.03),
  palm: new THREE.Vector3(0, 0.06, 0.017),
  lift: new THREE.Vector3(0.004, 0.142, 0.022),
  wrist: new THREE.Vector3(),
};

function fadeTexture() {
  const c = document.createElement('canvas'); c.width = 4; c.height = 64;
  const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 64, 0, 0);
  gr.addColorStop(0, '#000'); gr.addColorStop(0.55, '#fff'); gr.addColorStop(1, '#fff');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 64);
  return new THREE.CanvasTexture(c);
}

const MAT = {};
function materials() {
  if (MAT.glove) return MAT;
  MAT.glove = new THREE.MeshStandardMaterial({ color: '#d6c9b1', roughness: 0.88, metalness: 0 });
  MAT.seam = new THREE.MeshStandardMaterial({ color: '#b9a98c', roughness: 0.9 });
  MAT.cuff = new THREE.MeshStandardMaterial({ color: '#5a4936', roughness: 0.8 });
  MAT.sleeve = new THREE.MeshStandardMaterial({ color: '#2a2f35', roughness: 0.92, transparent: true, alphaMap: fadeTexture(), depthWrite: true });
  return MAT;
}

class Hand {
  constructor(side) {
    const M = materials();
    this.side = side;
    this.root = new THREE.Group();
    this.root.name = side > 0 ? 'mano-derecha' : 'mano-izquierda';
    this.root.scale.x = side;
    this.root.visible = false;
    const palm = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.098, 0.03, 3, 0.013), M.glove);
    palm.position.set(0, 0.052, 0);
    palm.scale.set(1, 1, 1);
    const heel = new THREE.Mesh(new THREE.SphereGeometry(0.024, 16, 12), M.glove);
    heel.scale.set(1.25, 0.9, 0.62); heel.position.set(0.012, 0.022, 0.004);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.038, 0.06, 20, 1, true), M.cuff);
    cuff.scale.set(1, 1, 0.68); cuff.position.y = -0.012;
    const cuffEnd = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.004, 6, 20), M.cuff);
    cuffEnd.rotation.x = Math.PI / 2; cuffEnd.scale.set(1, 0.68, 1); cuffEnd.position.y = 0.018;
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.05, 0.34, 18, 1, true), M.sleeve);
    sleeve.scale.set(1, 1, 0.78); sleeve.position.y = -0.2;
    this.root.add(palm, heel, cuff, cuffEnd, sleeve);
    this.fingers = FINGERS.map(f => this.chain(f.l, f.r, new THREE.Vector3(f.x, f.y, 0)));
    this.thumb = this.chain(THUMB.l, THUMB.r, new THREE.Vector3(...THUMB.p));
    this.pose = { ...POSES.relaxed, curl: [...POSES.relaxed.curl], th: [...POSES.relaxed.th] };
    this.applyPose();
    this.root.traverse(o => { if (o.isMesh) { o.castShadow = o.material !== M.sleeve; o.receiveShadow = true; } });
    this.follow = null;
  }

  chain(lens, r, base) {
    const M = materials();
    const joints = [];
    let parent = this.root, at = base;
    lens.forEach((l, i) => {
      const j = new THREE.Group();
      j.position.copy(at);
      parent.add(j);
      const rr = r * (1 - i * 0.07) * (lens === THUMB.l && i === 0 ? 1.18 : 1);
      const seg = new THREE.Mesh(new THREE.CapsuleGeometry(rr, l, 4, 12), M.glove);
      seg.position.y = l / 2;
      seg.scale.z = 0.92;
      j.add(seg);
      joints.push(j);
      parent = j; at = new THREE.Vector3(0, l, 0);
    });
    return joints;
  }

  applyPose() {
    const p = this.pose;
    FINGERS.forEach((f, i) => {
      const c = p.curl[i], j = this.fingers[i];
      j[0].rotation.set(c * 1.42, 0, f.s * p.spread);
      j[1].rotation.set(c * 1.62, 0, 0);
      j[2].rotation.set(c * 1.08, 0, 0);
    });
    const t = this.thumb, h = p.th;
    t[0].quaternion.setFromEuler(new THREE.Euler(h[0], h[1], h[2], 'YZX'));
    t[1].rotation.set(h[3], 0, 0);
    t[2].rotation.set(h[4], 0, 0);
  }

  setPose(src) {
    const p = this.pose;
    p.curl = [...src.curl]; p.spread = src.spread; p.th = [...src.th];
    this.applyPose();
  }

  blendPose(a, b, k) {
    const p = this.pose;
    for (let i = 0; i < 4; i++) p.curl[i] = lerp(a.curl[i], b.curl[i], k);
    p.spread = lerp(a.spread, b.spread, k);
    for (let i = 0; i < 5; i++) p.th[i] = lerp(a.th[i], b.th[i], k);
    this.applyPose();
  }

  snapshot() { return { pos: this.root.position.clone(), quat: this.root.quaternion.clone(), pose: { ...this.pose, curl: [...this.pose.curl], th: [...this.pose.th] } }; }
}

const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _m = new THREE.Matrix4(), _v = new THREE.Vector3();

export function frame(dir, palm) {
  _y.set(...dir).normalize();
  _z.set(...palm);
  _z.addScaledVector(_y, -_z.dot(_y)).normalize();
  _x.crossVectors(_y, _z).normalize();
  _m.makeBasis(_x, _y, _z);
  return new THREE.Quaternion().setFromRotationMatrix(_m);
}

export function createHands(viewer) {
  const R = new Hand(1), L = new Hand(-1);
  viewer.scene.add(R.root, L.root);
  const hands = { 1: R, '-1': L, R, L };
  const H = s => (typeof s === 'object' ? s : hands[s]);

  const wristFor = (hand, p, quat, anchor) => {
    const a = (ANCHORS[anchor] || anchor).clone();
    a.x *= hand.side;
    return new THREE.Vector3(...(p.isVector3 ? p.toArray() : p)).sub(a.applyQuaternion(quat));
  };

  viewer.onFrame(() => {
    for (const h of [R, L]) {
      const f = h.follow;
      if (!f) continue;
      f.obj.updateWorldMatrix(true, false);
      _m.multiplyMatrices(f.obj.matrixWorld, f.local);
      _m.decompose(h.root.position, h.root.quaternion, _v);
    }
  });

  const api = {
    R, L,
    visible: false,
    get(s) { return H(s); },
    hide() { for (const h of [R, L]) { h.follow = null; h.root.visible = false; while (h.props?.length) h.props.pop().removeFromParent(); } },
    target(s, { p, dir, palm, anchor = 'grip' }) {
      const h = H(s);
      const quat = frame(dir, palm);
      return { pos: wristFor(h, p, quat, anchor), quat };
    },
    place(s, spec, pose) {
      const h = H(s);
      const t = api.target(h, spec);
      h.root.position.copy(t.pos); h.root.quaternion.copy(t.quat);
      if (pose) h.setPose(POSES[pose] || pose);
      h.root.visible = api.visible;
      h.follow = null;
    },
    async to(run, s, spec, { dur = 1, pose, e = ease.inOut, poseDelay = 0 } = {}) {
      const h = H(s);
      h.follow = null;
      h.root.visible = api.visible;
      const a = h.snapshot();
      const t = spec ? api.target(h, spec) : { pos: a.pos, quat: a.quat };
      const pb = pose ? (POSES[pose] || pose) : null;
      return run.tween({
        duration: dur, ease: e,
        onUpdate: k => {
          h.root.position.lerpVectors(a.pos, t.pos, k);
          h.root.quaternion.slerpQuaternions(a.quat, t.quat, k);
          if (pb) h.blendPose(a.pose, pb, Math.min(1, Math.max(0, (k - poseDelay) / (1 - poseDelay))));
        },
      });
    },
    async posed(run, s, pose, dur = 0.4) {
      const h = H(s), a = h.snapshot(), pb = POSES[pose] || pose;
      return run.tween({ duration: dur, onUpdate: k => h.blendPose(a.pose, pb, k) });
    },
    attach(s, obj) {
      const h = H(s);
      obj.updateWorldMatrix(true, false);
      h.root.updateWorldMatrix(true, false);
      h.follow = { obj, local: new THREE.Matrix4().copy(obj.matrixWorld).invert().multiply(h.root.matrixWorld) };
    },
    detach(s) { H(s).follow = null; },
    hold(s, prop, local) {
      const h = H(s);
      h.props = h.props || [];
      if (local) { h.root.add(prop); prop.position.copy(local.p); prop.quaternion.copy(local.q || new THREE.Quaternion()); prop.scale.x = Math.abs(prop.scale.x) * h.side; }
      else h.root.attach(prop);
      if (!h.props.includes(prop)) h.props.push(prop);
    },
    release(s, prop, parent) {
      const h = H(s);
      parent.attach(prop);
      prop.scale.x = Math.abs(prop.scale.x);
      h.props = (h.props || []).filter(p => p !== prop);
    },
  };
  return api;
}
