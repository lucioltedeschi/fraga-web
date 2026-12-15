import * as THREE from 'three';
import { AXIS } from '../config/parts.js';
import { FLAME_U } from './materials.js';

const NOISE = `
float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 3; i++) { s += a * noise(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; } return s; }
`;

export function createFlame({ steps = 40 } = {}) {
  const R = 0.044, H = 0.98, BASE = 0.722;
  const geo = new THREE.BoxGeometry(R * 2, H, R * 2);
  geo.translate(0, H / 2, 0);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uIntensity: { value: 1 }, uR: { value: R }, uH: { value: H },
      uCamObj: { value: new THREE.Vector3() }, uGain: { value: 38 },
    },
    vertexShader: `varying vec3 vObj; void main(){ vObj = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uTime, uIntensity, uR, uH, uGain; uniform vec3 uCamObj; varying vec3 vObj;
      ${NOISE}
      vec4 sampleFlame(vec3 p){
        float hk = max(uIntensity, 0.001);
        float h = p.y / (uH * (0.3 + 0.7 * hk));
        if (h < 0.0 || h > 1.0) return vec4(0.0);
        vec2 q = p.xz / uR;
        float t = uTime;
        float ang = h * 5.0 - t * 1.6;
        q = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * q;
        vec3 np = vec3(q * 1.5, h * 3.0 - t * 2.3);
        vec2 disp = vec2(noise(np), noise(np + 7.31)) - 0.5;
        q += disp * (0.3 + 1.0 * h);
        float n = fbm(vec3(q * 2.2, h * 4.6 - t * 3.1));
        float st = noise(vec3(q * 3.2, h * 9.0 - t * 4.6));
        float r = length(q);
        float width = mix(0.95, 0.2, pow(h, 0.95));
        float shape = (width - r) / width + (n - 0.5) * 1.15 + (st - 0.5) * 0.55 * h;
        float d = smoothstep(0.0, 0.5, shape) * smoothstep(0.0, 0.05, h);
        d *= 1.0 - smoothstep(0.3 + n * 0.65, 0.95, h);
        d *= 0.55 + 0.6 * st + 0.25 * (1.0 - h);
        float T = clamp(d * (1.12 - h * 0.62), 0.0, 1.0);
        vec3 col = mix(vec3(0.85, 0.15, 0.02), vec3(1.0, 0.4, 0.055), smoothstep(0.08, 0.42, T));
        col = mix(col, vec3(1.0, 0.66, 0.2), smoothstep(0.42, 0.82, T));
        col = mix(col, vec3(1.0, 0.8, 0.46), smoothstep(0.84, 1.0, T));
        float base = (1.0 - smoothstep(0.0, 0.07, h)) * smoothstep(0.1, 0.5, d);
        col = mix(col, vec3(0.3, 0.45, 1.0), base * 0.5);
        return vec4(col, d);
      }
      void main(){
        vec3 ro = uCamObj; vec3 rd = normalize(vObj - uCamObj);
        vec3 bmin = vec3(-uR, 0.0, -uR), bmax = vec3(uR, uH, uR);
        vec3 inv = 1.0 / rd; vec3 t0 = (bmin - ro) * inv, t1 = (bmax - ro) * inv;
        vec3 tmn = min(t0, t1), tmx = max(t0, t1);
        float tn = max(max(max(tmn.x, tmn.y), tmn.z), 0.0), tf = min(min(tmx.x, tmx.y), tmx.z);
        if (tf <= tn || uIntensity < 0.002) discard;
        const int STEPS = ${steps};
        float dt = (tf - tn) / float(STEPS);
        float j = hash(vec3(gl_FragCoord.xy, fract(uTime)));
        vec3 cs = vec3(0.0); float ws = 0.0;
        for (int i = 0; i < STEPS; i++) {
          vec3 p = ro + rd * (tn + (float(i) + j) * dt);
          vec4 s = sampleFlame(p);
          cs += s.rgb * s.a * dt; ws += s.a * dt;
        }
        vec3 col = ws > 0.0 ? cs / ws : vec3(0.0);
        float a = 1.0 - exp(-ws * uGain);
        gl_FragColor = vec4(col * a * 1.45 * smoothstep(0.0, 0.35, uIntensity), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(AXIS.x, BASE, AXIS.z);
  mesh.renderOrder = 3;
  mesh.frustumCulled = false;
  mesh.name = 'flame';

  const glowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255,170,80,0.8)'); grd.addColorStop(0.3, 'rgba(255,125,45,0.32)'); grd.addColorStop(0.7, 'rgba(255,95,25,0.06)'); grd.addColorStop(1, 'rgba(255,90,20,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.62, 1.55),
    new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.18, toneMapped: false })
  );
  glow.position.set(AXIS.x, BASE + 0.48, AXIS.z);
  glow.renderOrder = 4;
  glow.name = 'flame-glow';

  const group = new THREE.Group();
  group.name = 'flame-group';
  group.add(mesh, glow);

  const inv = new THREE.Matrix4();
  const state = { intensity: 1, glowBase: new URLSearchParams(location.search).has('bloom') ? 0.14 : 0.24 };
  const up = new THREE.Vector3();

  return {
    group, mesh, glow, state,
    setIntensity(v) { state.intensity = v; },
    update(t, camera) {
      mat.uniforms.uTime.value = t;
      mat.uniforms.uIntensity.value = state.intensity;
      mesh.updateMatrixWorld();
      inv.copy(mesh.matrixWorld).invert();
      mat.uniforms.uCamObj.value.copy(camera.position).applyMatrix4(inv);
      glow.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(camera.position.x - glow.position.x, camera.position.z - glow.position.z));
      const fl = 0.82 + 0.1 * Math.sin(t * 7.3) + 0.06 * Math.sin(t * 13.1 + 1.3) + 0.05 * Math.sin(t * 23.7);
      glow.material.opacity = state.glowBase * state.intensity * (0.9 + 0.1 * fl);
      FLAME_U.uFlameBase.value.setFromMatrixPosition(mesh.matrixWorld);
      FLAME_U.uFlameUp.value.set(0, 1, 0).transformDirection(mesh.matrixWorld);
      FLAME_U.uFlameI.value = group.visible || state.intensity > 0.001 ? state.intensity * fl : 0;
      FLAME_U.uFlameT.value = t;
      group.visible = state.intensity > 0.001;
    },
  };
}
