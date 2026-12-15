import * as THREE from 'three';

export class Labels {
  constructor(container, viewer, occluders) {
    this.el = container;
    this.viewer = viewer;
    this.occluders = occluders;
    this.items = [];
    this.ray = new THREE.Raycaster();
    this.ray.firstHitOnly = true;
    this.frame = 0;
    this.v = new THREE.Vector3();
    this.n = new THREE.Vector3();
    this.dir = new THREE.Vector3();
  }

  add({ id, pos, normal, html, className = 'hotspot', onClick, object = null, occlude = true, side = 'auto' }) {
    const el = document.createElement(onClick ? 'button' : 'div');
    el.className = className;
    el.innerHTML = html;
    el.dataset.id = id;
    if (onClick) el.addEventListener('click', e => { e.stopPropagation(); onClick(); });
    this.el.appendChild(el);
    const item = { id, el, local: new THREE.Vector3(...pos), normal: normal ? new THREE.Vector3(...normal).normalize() : null, object, occlude, side, visible: true, occluded: false, alpha: 0, group: null };
    this.items.push(item);
    return item;
  }

  remove(filter) {
    this.items = this.items.filter(it => { if (filter(it)) { it.el.remove(); return false; } return true; });
  }

  setGroupVisible(group, on) { this.items.forEach(it => { if (it.group === group) it.visible = on; }); }

  update() {
    const cam = this.viewer.camera;
    const w = innerWidth, h = innerHeight;
    this.frame++;
    const checkOcc = this.frame % 5 === 0;
    for (const it of this.items) {
      const p = this.v.copy(it.local);
      if (it.object) p.applyMatrix4(it.object.matrixWorld);
      let a = it.visible ? 1 : 0;
      if (a && it.normal) {
        this.n.copy(it.normal);
        if (it.object) this.n.transformDirection(it.object.matrixWorld);
        this.dir.copy(cam.position).sub(p).normalize();
        const f = this.n.dot(this.dir);
        a *= THREE.MathUtils.smoothstep(f, -0.05, 0.3);
      }
      if (a && it.occlude && checkOcc) {
        const dist = cam.position.distanceTo(p);
        this.dir.copy(p).sub(cam.position).normalize();
        this.ray.set(cam.position, this.dir);
        this.ray.far = dist - 0.012;
        const hit = this.ray.intersectObjects(this.occluders(), false)[0];
        it.occluded = !!hit && hit.object.userData.matKey !== 'glass';
      }
      if (it.occlude && it.occluded) a = 0;
      const s = p.project(cam);
      if (s.z > 1 || Math.abs(s.x) > 1.1 || Math.abs(s.y) > 1.1) a = 0;
      it.alpha += (a - it.alpha) * 0.25;
      const x = (s.x * 0.5 + 0.5) * w, y = (-s.y * 0.5 + 0.5) * h;
      it.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      it.el.style.opacity = it.alpha.toFixed(3);
      it.el.style.pointerEvents = it.alpha > 0.5 ? 'auto' : 'none';
      const left = it.side === 'left' || (it.side === 'auto' && x > w * 0.62);
      it.el.classList.toggle('left', left);
    }
  }
}
