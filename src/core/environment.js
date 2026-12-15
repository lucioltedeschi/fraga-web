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

export function createBackdrop() {
  const uniforms = {
    uMode: { value: 0 },
    uMix: { value: 0 },
    uImg: { value: null },
    uImgAspect: { value: 1024 / 1536 },
    uAspect: { value: 1 },
    uOffset: { value: 0 },
    uTime: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }',
    fragmentShader: `
      uniform float uMix, uImgAspect, uAspect, uOffset, uTime; uniform sampler2D uImg; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec2 p = vUv - vec2(0.5 - uOffset * 0.5, 0.42);
        p.x *= uAspect;
        float r = length(p * vec2(0.9, 1.1));
        vec3 studio = mix(vec3(0.0042, 0.052, 0.036), vec3(0.0012, 0.02, 0.014), smoothstep(0.0, 0.9, r));
        studio = mix(studio, vec3(0.0004, 0.006, 0.0042), smoothstep(0.55, 1.45, r));
        float floorG = smoothstep(0.32, 0.0, vUv.y) * 0.006;
        studio -= floorG;
        vec2 uv = vUv;
        float s = uAspect / uImgAspect;
        if (s > 1.0) { uv.y = (uv.y - 0.5) / s + 0.5; } else { uv.x = (uv.x - 0.5) * s + 0.5; }
        vec3 img = texture2D(uImg, uv).rgb;
        img *= 0.6;
        img *= 1.0 - smoothstep(0.35, 1.2, r) * 0.6;
        vec3 c = mix(studio, img, uMix);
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
