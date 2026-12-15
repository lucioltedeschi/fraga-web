import * as THREE from 'three';
import { AXIS } from '../config/parts.js';

function flowLine(curve, color, radius = 0.0018, speed = 0.6) {
  const geo = new THREE.TubeGeometry(curve, 160, radius, 8, false);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(color) }, uOpacity: { value: 0 }, uSpeed: { value: speed } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float uTime, uOpacity, uSpeed; uniform vec3 uColor; varying vec2 vUv;
      void main(){ float d = fract(vUv.x * 18.0 - uTime * uSpeed * 3.0); float a = smoothstep(0.0, 0.15, d) * (1.0 - smoothstep(0.5, 0.65, d));
        float ends = smoothstep(0.0, 0.04, vUv.x) * (1.0 - smoothstep(0.96, 1.0, vUv.x));
        gl_FragColor = vec4(uColor * (1.4 + a), (0.25 + a * 0.75) * uOpacity * ends); }`,
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
  });
  const m = new THREE.Mesh(geo, mat);
  m.renderOrder = 10;
  return m;
}

function particles(n, color, size) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(new Float32Array(n).map((_, i) => (i * 0.61803) % 1), 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: 0 }, uSize: { value: size }, uScale: { value: 800 } },
    vertexShader: `attribute float aSeed; uniform float uSize, uScale; varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = uSize * uScale / -mv.z; vA = aSeed; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uOpacity; varying float vA;
      void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c); float a = smoothstep(0.5, 0.0, d); gl_FragColor = vec4(uColor * 1.6, a * uOpacity); }`,
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 11;
  return pts;
}

export function createIndicators(feedCurveObj) {
  const group = new THREE.Group();
  group.name = 'indicators';
  const X = AXIS.x;

  const feed = flowLine(feedCurveObj, '#e0b47a', 0.0022, 0.5);

  const airPaths = [-1, 1].flatMap(sz => [0.3, 0.9].map(k => new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.17, 0.19, sz * 0.04 * k),
    new THREE.Vector3(X - 0.09, 0.19, sz * 0.04 * k),
    new THREE.Vector3(X - 0.056, 0.205, sz * 0.034 * k),
    new THREE.Vector3(X - 0.05, 0.24, sz * 0.028 * k),
    new THREE.Vector3(X - 0.03, 0.266, sz * 0.018 * k),
    new THREE.Vector3(X - 0.004, 0.305, sz * 0.008),
  ])));
  const airLines = airPaths.map(c => flowLine(c, '#8fd0ff', 0.0012, 0.7));
  const air = particles(90, '#9fd8ff', 0.009);

  const ember = new THREE.Mesh(
    new THREE.CircleGeometry(0.046, 40),
    new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform float uTime, uOpacity; varying vec2 vUv;
        float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        void main(){ vec2 p = vUv - 0.5; float r = length(p) * 2.0; float n = h(floor(vUv * 24.0) + floor(uTime * 3.0));
          float g = (1.0 - r) * (0.65 + 0.35 * n) * (0.85 + 0.15 * sin(uTime * 6.0 + n * 6.0));
          gl_FragColor = vec4(vec3(1.0, 0.42, 0.08) * g * 2.2, g * uOpacity); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    })
  );
  ember.rotation.x = -Math.PI / 2;
  ember.position.set(X, 0.262, 0);
  ember.renderOrder = 9;

  const heatPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(X, 0.28, 0), new THREE.Vector3(X, 0.4, 0), new THREE.Vector3(X, 0.55, 0), new THREE.Vector3(X, 0.72, 0), new THREE.Vector3(X, 1.0, 0), new THREE.Vector3(X, 1.6, 0),
  ]);
  const heatLine = flowLine(heatPath, '#ff8a3d', 0.0025, 0.45);
  const heat = particles(70, '#ff9a4a', 0.012);

  const rings = [];
  for (let i = 0; i < 4; i++) {
    const r = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 1, 0.5, 64, 1, true),
      new THREE.ShaderMaterial({
        uniforms: { uOpacity: { value: 0 }, uK: { value: 0 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: `uniform float uOpacity, uK; varying vec2 vUv; void main(){ float band = smoothstep(0.0, 0.5, vUv.y) * smoothstep(1.0, 0.5, vUv.y);
          gl_FragColor = vec4(vec3(1.0, 0.45, 0.2) * 1.2, band * uOpacity * (1.0 - uK) * 0.35); }`,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      })
    );
    r.position.set(X, 1.15, 0);
    r.renderOrder = 8;
    rings.push(r);
  }

  group.add(feed, ...airLines, air, ember, heatLine, heat, ...rings);
  const items = { feed, airLines, air, ember, heatLine, heat, rings };
  const target = { feed: 0, air: 0, ember: 0, heat: 0, rings: 0 };
  const cur = { feed: 0, air: 0, ember: 0, heat: 0, rings: 0 };
  const tmp = new THREE.Vector3();

  return {
    group, items,
    show(keys = []) { for (const k in target) target[k] = keys.includes(k) ? 1 : 0; },
    update(t, dt, scale) {
      for (const k in cur) cur[k] += (target[k] - cur[k]) * Math.min(1, dt * 4);
      feed.material.uniforms.uTime.value = t; feed.material.uniforms.uOpacity.value = cur.feed;
      airLines.forEach(l => { l.material.uniforms.uTime.value = t; l.material.uniforms.uOpacity.value = cur.air * 0.7; });
      heatLine.material.uniforms.uTime.value = t; heatLine.material.uniforms.uOpacity.value = cur.heat * 0.8;
      ember.material.uniforms.uTime.value = t; ember.material.uniforms.uOpacity.value = cur.ember;
      air.material.uniforms.uOpacity.value = cur.air; heat.material.uniforms.uOpacity.value = cur.heat;
      air.material.uniforms.uScale.value = scale; heat.material.uniforms.uScale.value = scale;
      if (cur.air > 0.01) {
        const pa = air.geometry.attributes.position;
        for (let i = 0; i < pa.count; i++) { const u = ((i * 0.61803) + t * 0.22) % 1; airPaths[i % airPaths.length].getPointAt(u, tmp); pa.setXYZ(i, tmp.x, tmp.y, tmp.z); }
        pa.needsUpdate = true;
      }
      if (cur.heat > 0.01) {
        const ph = heat.geometry.attributes.position;
        for (let i = 0; i < ph.count; i++) { const u = ((i * 0.61803) + t * 0.16) % 1; heatPath.getPointAt(u, tmp); const a = i * 2.4 + t; const rr = 0.012 + 0.02 * u; ph.setXYZ(i, tmp.x + Math.cos(a) * rr, tmp.y, tmp.z + Math.sin(a) * rr); }
        ph.needsUpdate = true;
      }
      rings.forEach((r, i) => { const k = ((t * 0.25) + i / rings.length) % 1; r.scale.set(0.07 + k * 0.55, 1.6, 0.07 + k * 0.55); r.material.uniforms.uK.value = k; r.material.uniforms.uOpacity.value = cur.rings; });
      group.visible = Object.values(cur).some(v => v > 0.005);
    },
  };
}
