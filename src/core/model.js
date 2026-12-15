import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
import { PARTS, AXIS } from '../config/parts.js';
import { materialFor } from './materials.js';

THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

export function loadGLB(url, onProgress) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  return new Promise((resolve, reject) => {
    loader.load(url, resolve, e => { if (e.total) onProgress?.(e.loaded / e.total); }, reject);
  });
}

class Part {
  constructor(id, def, root) {
    this.id = id;
    this.def = def;
    this.meshes = [];
    this.root = new THREE.Group();
    this.root.name = `part:${id}`;
    root.add(this.root);
    this.exp = new THREE.Vector3();
    this.anim = new THREE.Vector3();
    this.rot = new THREE.Quaternion();
    this.restPos = new THREE.Vector3();
    this.restQuat = new THREE.Quaternion();
  }
  apply() {
    this.root.position.copy(this.restPos).add(this.exp).add(this.anim);
    this.root.quaternion.copy(this.restQuat).multiply(this.rot);
    for (const w of this.wrappers) {
      w.position.copy(w.userData.restPos).add(w.userData.exp).add(w.userData.anim);
      w.quaternion.copy(w.userData.restQuat).multiply(w.userData.rot);
    }
  }
  reset() {
    this.exp.set(0, 0, 0); this.anim.set(0, 0, 0); this.rot.identity();
    for (const w of this.wrappers) { w.userData.exp.set(0, 0, 0); w.userData.anim.set(0, 0, 0); w.userData.rot.identity(); }
    this.apply();
  }
  worldCenter(target = new THREE.Vector3()) {
    const b = new THREE.Box3();
    for (const m of this.meshes) b.expandByObject(m);
    return b.getCenter(target);
  }
}

export function buildModel(gltf, materials, { bvh = true } = {}) {
  const src = gltf.scene;
  src.updateMatrixWorld(true);
  const byOid = new Map();
  src.traverse(o => {
    if (!o.isMesh) return;
    const { oid, group, src: name } = o.userData;
    byOid.set(oid, o);
    const key = materialFor(group, name, oid);
    o.userData.matKey = key;
    o.material = materials[key];
    o.userData.baseMaterial = o.material;
    o.castShadow = key !== 'glass';
    o.receiveShadow = key !== 'glass';
    if (key === 'glass') o.renderOrder = 2;
    if (bvh) o.geometry.computeBoundsTree();
  });

  const root = new THREE.Group();
  root.name = 'fraga';
  const parts = {};
  const assigned = new Set();
  const tmpBox = new THREE.Box3();

  for (const [id, def] of Object.entries(PARTS)) {
    const p = new Part(id, def, root);
    const meshes = def.nodes.map(n => byOid.get(n)).filter(Boolean);
    const box = new THREE.Box3();
    meshes.forEach(m => box.expandByObject(m));
    const pivot = def.pivot ? new THREE.Vector3(...def.pivot) : box.getCenter(new THREE.Vector3());
    p.root.position.copy(pivot);
    p.root.updateMatrixWorld(true);
    p.restPos.copy(pivot);
    p.wrappers = [];
    for (const m of meshes) {
      tmpBox.setFromObject(m);
      const w = new THREE.Group();
      w.name = `w:${m.userData.oid}`;
      tmpBox.getCenter(w.position);
      root.add(w);
      w.updateMatrixWorld(true);
      w.attach(m);
      p.root.attach(w);
      w.userData = { restPos: w.position.clone(), restQuat: w.quaternion.clone(), exp: new THREE.Vector3(), anim: new THREE.Vector3(), rot: new THREE.Quaternion(), center: tmpBox.getCenter(new THREE.Vector3()) };
      m.userData.part = id;
      p.wrappers.push(w);
      p.meshes.push(m);
      assigned.add(m.userData.oid);
    }
    p.box = box;
    parts[id] = p;
  }

  const orphans = [];
  byOid.forEach((m, oid) => { if (!assigned.has(oid)) orphans.push(oid); });
  if (orphans.length) { console.warn('Nodos sin pieza asignada:', orphans); orphans.forEach(o => root.attach(byOid.get(o))); }

  const meshes = [];
  root.traverse(o => { if (o.isMesh) meshes.push(o); });
  return { root, parts, byOid, meshes, axis: AXIS };
}
