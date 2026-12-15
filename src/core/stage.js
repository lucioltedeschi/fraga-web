import * as THREE from 'three';
import { PARTS, SECTION_PARTS, SHELLS } from '../config/parts.js';
import { highlightMaterial } from './materials.js';
import { smooth } from './tween.js';

export class Stage {
  constructor({ viewer, model, materials, flame, pellets, indicators }) {
    Object.assign(this, { viewer, model, materials, flame, pellets, indicators });
    this.parts = model.parts;
    this.plane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);
    this.clipped = new Map();
    this.hl = highlightMaterial();
    this.hlMeshes = [];
    this.hlTarget = 0;
    this.ghostSet = null;
    this.sectionSet = new Set();
    this.explodeT = 0;
    this.hiddenShells = false;
    this.pileClipped = pellets.pile.material.clone();
    this.pileClipped.onBeforeCompile = pellets.pile.material.onBeforeCompile;
    this.pileClipped.clippingPlanes = [this.plane];
    this.pileBase = pellets.pile.material;
    viewer.onFrame((t, dt) => this.tick(t, dt));
  }

  tick(t, dt) {
    const u = this.hl.uniforms;
    u.uTime.value = t;
    u.uAmount.value += (this.hlTarget - u.uAmount.value) * Math.min(1, dt * 5);
    if (this.hlTarget === 0 && u.uAmount.value < 0.01 && this.hlMeshes.length) this.dropOverlays();
  }

  part(id) { return this.parts[id]; }

  clippedOf(mat) {
    if (!this.clipped.has(mat)) {
      const c = mat.clone();
      c.onBeforeCompile = mat.onBeforeCompile;
      c.customProgramCacheKey = mat.customProgramCacheKey;
      c.clippingPlanes = [this.plane];
      c.clipShadows = true;
      c.side = THREE.DoubleSide;
      this.clipped.set(mat, c);
    }
    return this.clipped.get(mat);
  }

  refreshMaterials() {
    for (const [id, p] of Object.entries(this.parts)) {
      const ghost = this.ghostSet && !this.ghostSet.has(id);
      const shellGhost = this.hiddenShells && SHELLS.includes(id);
      const cut = this.sectionSet.has(id);
      for (const m of p.meshes) {
        const base = m.userData.baseMaterial;
        m.material = ghost || shellGhost ? this.materials.ghost : cut ? this.clippedOf(base) : base;
        m.castShadow = !(ghost || shellGhost) && base !== this.materials.glass;
      }
    }
    this.pellets.pile.material = this.sectionSet.has('tolva') ? this.pileClipped : this.pileBase;
    this.viewer.invalidateShadows();
  }

  setGhost(ids) { this.ghostSet = ids ? new Set(ids) : null; this.refreshMaterials(); }
  setShellsHidden(on) { this.hiddenShells = on; this.refreshMaterials(); }
  setSection(on, ids = SECTION_PARTS) { this.sectionSet = on ? new Set(ids) : new Set(); this.refreshMaterials(); }

  highlight(ids) {
    this.dropOverlays();
    if (!ids?.length) { this.hlTarget = 0; return; }
    for (const id of ids) {
      for (const m of this.parts[id].meshes) {
        if (m.userData.matKey === 'glass') continue;
        const o = new THREE.Mesh(m.geometry, this.hl);
        o.renderOrder = 6;
        o.raycast = () => {};
        m.add(o);
        this.hlMeshes.push(o);
      }
    }
    this.hl.uniforms.uAmount.value = 0;
    this.hlTarget = 1;
  }
  clearHighlight() { this.hlTarget = 0; }
  dropOverlays() { this.hlMeshes.forEach(o => o.removeFromParent()); this.hlMeshes = []; }

  setVisible(ids, on) { ids.forEach(id => { this.parts[id].root.visible = on; }); this.viewer.invalidateShadows(); }

  setExplode(t) {
    this.explodeT = t;
    const axis = this.model.axis;
    for (const p of Object.values(this.parts)) {
      const ex = p.def.explode;
      if (!ex) continue;
      const k = smooth(ex.start, ex.start + 0.48, t);
      p.exp.set(...ex.v).multiplyScalar(k);
      if (ex.radial) {
        for (const w of p.wrappers) {
          const c = w.userData.center;
          const dx = c.x - axis.x, dz = c.z - axis.z, len = Math.hypot(dx, dz) || 1;
          w.userData.exp.set((dx / len) * ex.radial * k, 0, (dz / len) * ex.radial * k);
        }
      }
      p.apply();
    }
    this.model.root.position.y = 0.24 * smooth(0, 0.6, t);
    this.viewer.invalidateShadows();
  }

  resetParts() {
    for (const p of Object.values(this.parts)) { p.reset(); p.root.visible = true; }
    this.model.root.position.set(0, 0, 0);
    this.model.root.rotation.set(0, 0, 0);
    this.explodeT = 0;
    this.viewer.invalidateShadows();
  }

  meshesVisible() {
    const out = [];
    for (const p of Object.values(this.parts)) {
      if (!p.root.visible) continue;
      if (this.ghostSet && !this.ghostSet.has(p.id)) continue;
      if (this.hiddenShells && SHELLS.includes(p.id)) continue;
      for (const m of p.meshes) out.push(m);
    }
    return out;
  }

  pickable() {
    return this.meshesVisible().filter(m => m.userData.matKey !== 'glass' || true);
  }
}

export { PARTS };
