import * as THREE from 'three';

function envScene(kind) {
  const s = new THREE.Scene();
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(10, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: { top: { value: new THREE.Color(kind === 'gastro' ? '#2a1c12' : '#4e605a') }, mid: { value: new THREE.Color(kind === 'gastro' ? '#140e09' : '#33423d') }, bot: { value: new THREE.Color(kind === 'gastro' ? '#2a1a0f' : '#121a17') } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top, mid, bot; varying vec3 vP; void main(){ float h = vP.y; vec3 c = h > 0.0 ? mix(mid, top, pow(h, 0.7)) : mix(mid, bot, pow(-h, 0.8)); gl_FragColor = vec4(c, 1.0); }',
    })
  );
  s.add(sky);
  const panel = (w, h, color, intensity, pos, look) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(...look); s.add(m); return m;
  };
  if (kind === 'gastro') {
    panel(6, 1.2, '#ffcf9a', 1.6, [0, 6, 0], [0, 0, 0]);
    panel(1.2, 4, '#ff9d50', 2.2, [-5, 1.5, 3], [0, 1, 0]);
    panel(1.2, 4, '#ffb070', 1.4, [5, 1.5, -2], [0, 1, 0]);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc27a').multiplyScalar(9) }));
      b.position.set(Math.cos(a) * 7.5, 3.2 + Math.sin(i * 1.7) * 0.6, Math.sin(a) * 7.5); s.add(b);
    }
    panel(14, 2, '#3a2414', 0.8, [0, -1.5, 0], [0, 0, 0]);
  } else {
    panel(5, 3, '#ffffff', 2.4, [0, 6.5, 1], [0, 0, 0]);
    panel(1.4, 6, '#f4f1ea', 3.2, [-6, 1.8, 2.5], [0, 1, 0]);
    panel(1.4, 6, '#eaf2ee', 2.2, [6, 1.8, 1.5], [0, 1, 0]);
    panel(6, 1.1, '#ffffff', 1.6, [0, 2.2, -6.5], [0, 1, 0]);
    panel(2.5, 2.5, '#ffe6c8', 1.2, [3.5, 3.5, 5], [0, 1, 0]);
    panel(10, 1.5, '#6f8f84', 0.35, [0, -1.2, 0], [0, 0, 0]);
    panel(9, 0.7, '#f2f4f2', 1.1, [0, 1.4, 6.8], [0, 1.2, 0]);
    panel(0.8, 5, '#ffffff', 1.6, [4.6, 1.6, -4.6], [0, 1.2, 0]);
    panel(0.8, 5, '#ffffff', 1.3, [-4.8, 1.6, 4.4], [0, 1.2, 0]);
  }
  return s;
}

export function createEnvironments(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const out = {};
  for (const k of ['studio', 'gastro']) {
    const sc = envScene(k);
    out[k] = pmrem.fromScene(sc, 0.035).texture;
    sc.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
  }
  pmrem.dispose();
  return out;
}

export function restaurantEnv(renderer, tex) {
  const s = new THREE.Scene();
  tex.colorSpace = THREE.SRGBColorSpace;
  s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 64, 32), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, color: new THREE.Color(1.15, 1.08, 1.0) })));
  const bulb = new THREE.SphereGeometry(0.07, 10, 8);
  const bulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc884').multiplyScalar(14) });
  const string = (az0, az1, el0, sag, n) => {
    for (let i = 0; i <= n; i++) {
      const k = i / n, az = az0 + (az1 - az0) * k, el = el0 - Math.sin(k * Math.PI) * sag;
      const b = new THREE.Mesh(bulb, bulbMat);
      b.position.set(-Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)).multiplyScalar(7);
      s.add(b);
    }
  };
  const D = Math.PI / 180;
  string(-70 * D, 10 * D, 34 * D, 9 * D, 9);
  string(-5 * D, 75 * D, 38 * D, 10 * D, 9);
  string(110 * D, 250 * D, 36 * D, 12 * D, 14);
  const up = (az, el, w, h, c, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(-Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)).multiplyScalar(8);
    m.lookAt(0, 0, 0); s.add(m);
  };
  up(-28 * D, 6 * D, 1.2, 3.2, '#ffb15e', 2.4);
  up(30 * D, 6 * D, 1.0, 3.0, '#ffb868', 2.0);
  up(-62 * D, 4 * D, 2.4, 2.0, '#ffc98e', 1.6);
  up(180 * D, 8 * D, 3.0, 2.0, '#ffb874', 0.9);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(s, 0.02).texture;
  s.traverse(o => { o.geometry?.dispose(); if (o.material && o.material.map !== tex) o.material.dispose(); });
  pmrem.dispose();
  return env;
}

export function createBackdrop() {
  const uniforms = {
    uMix: { value: 0 },
    uImg: { value: null },
    uBlurImg: { value: null },
    uImgAspect: { value: 2048 / 1536 },
    uAspect: { value: 1 },
    uOffset: { value: 0 },
    uTime: { value: 0 },
    uAnchor: { value: new THREE.Vector2(0.5, 0.1) },
    uImgAnchor: { value: new THREE.Vector2(0.5088, 0.105) },
    uImgH: { value: 1.16 },
    uFar: { value: new THREE.Vector2() },
    uTop: { value: 0 },
    uBlur: { value: 0 },
    uHorizon: { value: 0.55 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }',
    fragmentShader: `
      uniform float uMix, uImgAspect, uAspect, uOffset, uTime, uImgH, uTop, uBlur, uHorizon;
      uniform vec2 uAnchor, uImgAnchor, uFar;
      uniform sampler2D uImg, uBlurImg; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec2 p = vUv - vec2(0.5 - uOffset * 0.5, 0.42);
        p.x *= uAspect;
        float r = length(p * vec2(0.9, 1.1));
        vec3 studio = mix(vec3(0.0042, 0.052, 0.036), vec3(0.0012, 0.02, 0.014), smoothstep(0.0, 0.9, r));
        studio = mix(studio, vec3(0.0004, 0.006, 0.0042), smoothstep(0.55, 1.45, r));
        studio -= smoothstep(0.32, 0.0, vUv.y) * 0.006;
        vec3 c = studio;
        if (uMix > 0.001) {
          vec2 q = (vUv - uAnchor) * vec2(uAspect, 1.0);
          vec2 uv = uImgAnchor + q / vec2(uImgH * uImgAspect, uImgH);
          float dFloor = (uHorizon - uImgAnchor.y) / max(uHorizon - uv.y, 0.02);
          float w = uv.y >= uHorizon - 0.02 ? 1.0 : clamp(1.0 - 1.0 / dFloor, -0.3, 1.0);
          w = mix(w, 1.0, smoothstep(uHorizon - 0.06, uHorizon + 0.02, uv.y));
          uv -= uFar * w / vec2(uImgH * uImgAspect, uImgH);
          vec2 tuv = vec2(uv.x, clamp(uv.y, 0.002, 0.998));
          vec2 fl = vec2(uv.x, mix(uv.y, min(uv.y, uImgAnchor.y + 0.12) - 0.08, uTop));
          vec3 sharp = texture2D(uImg, tuv).rgb;
          vec3 soft = texture2D(uBlurImg, tuv).rgb;
          vec3 floorTop = texture2D(uBlurImg, vec2(fl.x, clamp(fl.y, 0.01, 0.99))).rgb;
          float edge = smoothstep(0.0, 0.32, abs(uv.x - 0.5) - 0.25);
          vec3 img = mix(sharp, soft, clamp(uBlur + edge * 0.8, 0.0, 1.0));
          img = mix(img, floorTop * 0.8, uTop);
          img *= 1.0 - smoothstep(0.998, 1.25, uv.y) * 0.85;
          vec2 vq = (vUv - 0.5) * vec2(uAspect, 1.0);
          img *= 1.0 - smoothstep(0.45, 1.35, length(vq * vec2(0.75, 1.0))) * 0.55;
          img *= 0.95;
          c = mix(studio, img, uMix);
        }
        c += (h(vUv * 997.0 + uTime) - 0.5) * 0.006;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  mesh.name = 'backdrop';
  return { mesh, uniforms };
}
