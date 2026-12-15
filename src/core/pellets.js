import * as THREE from 'three';

const R = 0.003;

function pelletGeometry() {
  const g = new THREE.CylinderGeometry(R, R, 1, 7, 1);
  g.rotateZ(Math.PI / 2);
  return g;
}

function pelletMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.82, metalness: 0 });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLp = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLp;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float cap = smoothstep(0.46, 0.5, abs(vLp.x));
        float fib = 0.92 + 0.08 * sin(vLp.x * 900.0 + sin(vLp.y * 2000.0) * 2.0);
        diffuseColor.rgb *= mix(fib, 0.72, cap);`);
  };
  return m;
}

const PALETTE = ['#b98a55', '#a87a48', '#c49763', '#9c6d3e', '#b3834f', '#8f6236'];

export async function createPellets(url) {
  const buf = await (await fetch(url)).arrayBuffer();
  const data = new Float32Array(buf);
  const count = data.length / 8;
  const geo = pelletGeometry();
  const mat = pelletMaterial();
  const pile = new THREE.InstancedMesh(geo, mat, count);
  pile.name = 'pellets';
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const o = i * 8;
    p.set(data[o], data[o + 1], data[o + 2]);
    q.set(data[o + 3], data[o + 4], data[o + 5], data[o + 6]);
    s.set(data[o + 7], 1, 1);
    m4.compose(p, q, s);
    pile.setMatrixAt(i, m4);
    pile.setColorAt(i, c.set(PALETTE[i % PALETTE.length]).offsetHSL(0, 0, (Math.sin(i * 12.9898) * 0.5) * 0.06));
  }
  pile.instanceMatrix.needsUpdate = true;
  pile.instanceColor.needsUpdate = true;
  pile.castShadow = false;
  pile.receiveShadow = true;
  pile.frustumCulled = false;
  pile.visible = false;
  pile.userData.total = count;

  const FLOW = 46;
  const flow = new THREE.InstancedMesh(geo, mat, FLOW);
  flow.name = 'pellet-flow';
  flow.visible = false;
  flow.frustumCulled = false;
  const seeds = Array.from({ length: FLOW }, (_, i) => ({ phase: i / FLOW, len: 0.012 + ((i * 7) % 10) / 10 * 0.014, roll: i * 2.1, off: new THREE.Vector3(Math.sin(i * 3.1) * 0.006, 0, Math.cos(i * 1.7) * 0.012) }));
  seeds.forEach((sd, i) => flow.setColorAt(i, c.set(PALETTE[i % PALETTE.length])));

  const FALL = 90;
  const fall = new THREE.InstancedMesh(geo, mat, FALL);
  fall.name = 'pellet-fall';
  fall.visible = false;
  fall.frustumCulled = false;
  const fseeds = Array.from({ length: FALL }, (_, i) => ({ phase: (i * 0.618) % 1, x: -0.18 + ((i * 37) % 100) / 100 * 0.13, z: -0.09 + ((i * 53) % 100) / 100 * 0.18, len: 0.01 + ((i * 11) % 10) / 10 * 0.016, spin: new THREE.Vector3(Math.sin(i), Math.cos(i * 1.3), Math.sin(i * 0.7)).normalize() }));
  fseeds.forEach((sd, i) => fall.setColorAt(i, c.set(PALETTE[(i + 2) % PALETTE.length])));

  let curve = null;
  const tan = new THREE.Vector3(), up = new THREE.Vector3(1, 0, 0), qq = new THREE.Quaternion(), qr = new THREE.Quaternion();

  return {
    pile, flow, fall,
    setFill(f) { pile.count = Math.max(0, Math.min(count, Math.round(count * f))); },
    setCurve(cv) { curve = cv; },
    updateFlow(t, speed = 0.11, rate = 1) {
      if (!curve || !flow.visible) return;
      for (let i = 0; i < FLOW; i++) {
        const sd = seeds[i];
        let u = (sd.phase + t * speed) % 1;
        const vis = i / FLOW < rate;
        curve.getPointAt(u, p);
        curve.getTangentAt(u, tan);
        p.add(sd.off.clone().multiplyScalar(1 - Math.min(1, Math.max(0, (u - 0.35) / 0.15))));
        qq.setFromUnitVectors(up, tan);
        qr.setFromAxisAngle(up, sd.roll + t);
        qq.multiply(qr);
        s.set(vis ? sd.len : 0.00001, vis ? 1 : 0.00001, vis ? 1 : 0.00001);
        m4.compose(p, qq, s);
        flow.setMatrixAt(i, m4);
      }
      flow.instanceMatrix.needsUpdate = true;
    },
    updateFall(t, topY, surfaceY) {
      if (!fall.visible) return;
      const h = topY - surfaceY;
      for (let i = 0; i < FALL; i++) {
        const sd = fseeds[i];
        const u = (sd.phase + t * 0.9) % 1;
        p.set(sd.x, topY + 0.35 - u * u * (h + 0.35), sd.z);
        qq.setFromAxisAngle(sd.spin, t * 6 + i);
        const vis = p.y > surfaceY;
        s.set(vis ? sd.len : 0.00001, vis ? 1 : 0.00001, vis ? 1 : 0.00001);
        m4.compose(p, qq, s);
        fall.setMatrixAt(i, m4);
      }
      fall.instanceMatrix.needsUpdate = true;
    },
    surfaceAt(f) {
      const idx = Math.max(0, Math.min(count - 1, Math.round(count * f) - 1));
      return data[idx * 8 + 1];
    },
  };
}

export function feedCurve() {
  const pts = [
    [-0.205, 0.477], [-0.15, 0.452], [-0.1, 0.429], [-0.072, 0.414],
    [-0.06, 0.401], [-0.047, 0.388], [-0.034, 0.374], [-0.027, 0.36], [-0.021, 0.343], [-0.012, 0.329],
    [0.006, 0.318], [0.028, 0.309], [0.05, 0.302],
    [0.068, 0.288], [0.082, 0.272], [0.094, 0.262],
  ].map(([x, y]) => new THREE.Vector3(x, y, 0));
  return new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
}
