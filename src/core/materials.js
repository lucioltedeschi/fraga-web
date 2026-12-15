import * as THREE from 'three';

function microNormalTexture(size = 256, seed = 11) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const h = new Float32Array(size * size);
  for (let i = 0; i < h.length; i++) h[i] = rnd();
  const blur = (src, r) => {
    const out = new Float32Array(src.length);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      let acc = 0, n = 0;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const w = Math.exp(-(dx * dx + dy * dy) / (r * r * 0.7));
        acc += src[((y + dy + size) % size) * size + ((x + dx + size) % size)] * w; n += w;
      }
      out[y * size + x] = acc / n;
    }
    return out;
  };
  const a = blur(h, 1), b = blur(h, 3);
  const hh = a.map((v, i) => v * 0.65 + b[i] * 0.35);
  const data = new Uint8Array(size * size * 4);
  const k = 6.0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x;
    const dx = (hh[y * size + ((x + 1) % size)] - hh[y * size + ((x - 1 + size) % size)]) * k;
    const dy = (hh[((y + 1) % size) * size + x] - hh[((y - 1 + size) % size) * size + x]) * k;
    const len = Math.hypot(dx, dy, 1);
    data[i * 4] = ((-dx / len) * 0.5 + 0.5) * 255;
    data[i * 4 + 1] = ((-dy / len) * 0.5 + 0.5) * 255;
    data[i * 4 + 2] = ((1 / len) * 0.5 + 0.5) * 255;
    data[i * 4 + 3] = hh[i] * 255;
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

let MICRO = null;
export const FLAME_U = {
  uFlameBase: { value: new THREE.Vector3(0.0984, 0.72, 0) },
  uFlameUp: { value: new THREE.Vector3(0, 1, 0) },
  uFlameH: { value: 0.95 },
  uFlameI: { value: 1 },
  uFlameT: { value: 0 },
};

let DETAIL = true;
export const setDetail = on => { DETAIL = on; };

function enhance(mat, { micro = null, glow = 0 } = {}) {
  if (!DETAIL) micro = null;
  MICRO ??= microNormalTexture();
  const m = micro ? { scale: 16, strength: 0.22, roughVar: 0, ...micro } : null;
  mat.userData.enh = { micro: m, glow };
  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, FLAME_U);
    shader.uniforms.uMicro = { value: MICRO };
    shader.uniforms.uMicroScale = { value: m?.scale ?? 1 };
    shader.uniforms.uMicroStrength = { value: m?.strength ?? 0 };
    shader.uniforms.uRoughVar = { value: m?.roughVar ?? 0 };
    shader.uniforms.uGlowK = { value: glow };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNrm;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWNrm = normalize(mat3(modelMatrix) * objectNormal);');
    let f = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWPos; varying vec3 vWNrm;
        uniform sampler2D uMicro; uniform float uMicroScale, uMicroStrength, uRoughVar, uGlowK;
        uniform vec3 uFlameBase, uFlameUp; uniform float uFlameH, uFlameI, uFlameT;`);
    if (m) {
      f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        vec3 mW = normalize(vWNrm) * (gl_FrontFacing ? 1.0 : -1.0);
        vec3 tw = pow(abs(mW), vec3(4.0)); tw /= (tw.x + tw.y + tw.z);
        vec4 sx = texture2D(uMicro, vWPos.zy * uMicroScale);
        vec4 sy = texture2D(uMicro, vWPos.xz * uMicroScale);
        vec4 sz = texture2D(uMicro, vWPos.xy * uMicroScale);
        float mH = sx.a * tw.x + sy.a * tw.y + sz.a * tw.z;
        roughnessFactor = clamp(roughnessFactor + (mH - 0.5) * uRoughVar, 0.04, 1.0);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec2 nx = sx.xy * 2.0 - 1.0; vec2 ny = sy.xy * 2.0 - 1.0; vec2 nz = sz.xy * 2.0 - 1.0;
          vec3 d = tw.x * vec3(0.0, nx.y, nx.x) + tw.y * vec3(ny.x, 0.0, ny.y) + tw.z * vec3(nz.x, nz.y, 0.0);
          normal = normalize(normal + (viewMatrix * vec4(d, 0.0)).xyz * uMicroStrength);
        }`);
    }
    if (glow > 0) {
      f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          vec3 rel = vWPos - uFlameBase; float hh = dot(rel, uFlameUp); vec3 rad = rel - uFlameUp * hh; float dist = max(length(rad), 1e-4);
          float hm = smoothstep(-0.06, 0.06, hh) * (1.0 - smoothstep(0.6 * uFlameH, 1.12 * uFlameH, hh));
          float fall = 1.0 / (1.0 + pow(dist / 0.075, 2.2));
          vec3 wn = normalize(vWNrm) * (gl_FrontFacing ? 1.0 : -1.0);
          float facing = clamp(dot(wn, -rad / dist) * 0.75 + 0.25, 0.0, 1.0);
          float flick = 0.86 + 0.08 * sin(uFlameT * 8.3 + hh * 17.0) + 0.06 * sin(uFlameT * 13.7 - hh * 9.0);
          totalEmissiveRadiance += vec3(1.0, 0.46, 0.13) * uFlameI * hm * fall * facing * flick * uGlowK;
        }`);
    }
    shader.fragmentShader = f;
    mat.userData.shader = shader;
  };
  mat.customProgramCacheKey = () => `enh-${m ? `${m.scale}-${m.strength}-${m.roughVar}` : 'n'}-${glow}`;
  return mat;
}

function glassMaterial() {
  const m = new THREE.MeshPhysicalMaterial({
    color: 0x000000, metalness: 0, roughness: 0.03, envMapIntensity: 1.6,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    specularIntensity: 1, ior: 1.54,
  });
  m.blending = THREE.CustomBlending;
  m.blendSrc = THREE.OneFactor;
  m.blendDst = THREE.OneMinusSrcAlphaFactor;
  m.blendSrcAlpha = THREE.OneFactor;
  m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
  m.onBeforeCompile = shader => {
    shader.uniforms.uTint = { value: new THREE.Color('#fff4e6') };
    shader.uniforms.uFlameI = FLAME_U.uFlameI;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uTint;\nuniform float uFlameI;')
      .replace('#include <opaque_fragment>', `
        float fr = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), 2.5);
        float a = mix(0.05, 0.55, fr);
        gl_FragColor = vec4(outgoingLight + uTint * 0.012 * uFlameI, a);`);
  };
  m.customProgramCacheKey = () => 'fraga-glass';
  return m;
}

export function createMaterials() {
  const M = {
    paint: enhance(new THREE.MeshStandardMaterial({ color: '#134c3b', roughness: 0.52, metalness: 0 }), { micro: { scale: 30, strength: 0.13, roughVar: 0.14 }, glow: 0.5 }),
    black: enhance(new THREE.MeshStandardMaterial({ color: '#161717', roughness: 0.55, metalness: 0 }), { micro: { scale: 30, strength: 0.12, roughVar: 0.1 }, glow: 0.4 }),
    chrome: enhance(new THREE.MeshStandardMaterial({ color: '#eceef0', metalness: 1, roughness: 0.05, envMapIntensity: 1.25 }), { glow: 0.35 }),
    steel: enhance(new THREE.MeshStandardMaterial({ color: '#dfe2e4', metalness: 1, roughness: 0.13, envMapIntensity: 1.3 }), { glow: 0.55 }),
    zinc: enhance(new THREE.MeshStandardMaterial({ color: '#b9bab5', metalness: 1, roughness: 0.32 }), { glow: 0.4 }),
    zincBrushed: enhance(new THREE.MeshStandardMaterial({ color: '#b3b4b0', metalness: 1, roughness: 0.36 }), { micro: { scale: 40, strength: 0.08, roughVar: 0.1 } }),
    zincRough: enhance(new THREE.MeshStandardMaterial({ color: '#8f8d88', metalness: 1, roughness: 0.42 }), { glow: 0.5 }),
    cloth: enhance(new THREE.MeshStandardMaterial({ color: '#cfcbc2', roughness: 0.95, metalness: 0 }), { micro: { scale: 60, strength: 0.5 }, glow: 0.6 }),
    rubber: enhance(new THREE.MeshStandardMaterial({ color: '#111212', roughness: 0.78, metalness: 0 }), { micro: { scale: 30, strength: 0.15, roughVar: 0.08 } }),
    redRubber: new THREE.MeshStandardMaterial({ color: '#5c1210', roughness: 0.6, metalness: 0 }),
    hub: new THREE.MeshStandardMaterial({ color: '#1b1c1c', roughness: 0.4, metalness: 0 }),
    glass: glassMaterial(),
  };
  M.ghost = new THREE.MeshBasicMaterial({ color: '#cfe3da', transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide });
  for (const [k, m] of Object.entries(M)) m.name = k;
  return M;
}

export function materialFor(group, src, oid) {
  if (group === 'vidrio') return 'glass';
  if (group === 'Verde}') return 'paint';
  if (group === 'Negro') return 'black';
  if (group === 'CROMO') return src === 'Varillas' ? 'steel' : 'chrome';
  if (group === 'tela de vidrio 3mm esp') return 'cloth';
  if (group === 'Tornillos meetal') return 'zinc';
  if (group === 'chapa render' || group === 'tuercas') return 'zincBrushed';
  if (group === 'Goma roja') return 'redRubber';
  if (group === 'goma') return src === 'Ruedas' && [227, 230, 231, 234].includes(oid) ? 'hub' : 'rubber';
  return 'zincRough';
}

export function highlightMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color('#ffd9a8') }, uAmount: { value: 0 }, uTime: { value: 0 } },
    vertexShader: `varying vec3 vN; varying vec3 vV;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = -mv.xyz; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uAmount; uniform float uTime; varying vec3 vN; varying vec3 vV;
      void main(){ vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0); float f = pow(1.0 - abs(dot(n, normalize(vV))), 2.2);
        float pulse = 0.82 + 0.18 * sin(uTime * 2.4);
        gl_FragColor = vec4(uColor * (f * 0.9 + 0.06) * uAmount * pulse, 1.0); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide,
  });
}
