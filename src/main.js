import './styles.css';
import { Viewer, detectTier, webglAvailable } from './core/viewer.js';
import { loadGLB, buildModel } from './core/model.js';
import { createMaterials, setDetail } from './core/materials.js';
import { createFlame } from './core/flame.js';
import { createPellets, feedCurve } from './core/pellets.js';
import { createIndicators } from './core/indicators.js';
import { Stage } from './core/stage.js';
import { createActions } from './core/actions.js';
import { createHands } from './core/hands.js';
import { createProps } from './core/props.js';
import { Labels } from './ui/labels.js';
import { App } from './ui/app.js';

const params = new URLSearchParams(location.search);
['gesturestart', 'gesturechange', 'gestureend'].forEach(ev => document.addEventListener(ev, e => e.preventDefault()));
document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', e => { if (e.touches.length > 1 && !e.target.closest('#scene')) e.preventDefault(); }, { passive: false });
const kiosk = params.get('modo') === 'kiosco' || params.has('kiosco');
const idleSeconds = +(params.get('inactividad') || 90);

const loader = document.createElement('div');
loader.className = 'loader';
loader.innerHTML = `
  <div class="loader-inner">
    <img class="loader-logo" src="/img/logo-full.png" alt="FRAGA" />
    <div class="loader-bar"><i></i></div>
    <div class="loader-meta"><span class="ld-stage">Cargando modelo</span><span class="ld-pct">0%</span></div>
  </div>`;
document.getElementById('app').appendChild(loader);
const bar = loader.querySelector('.loader-bar i');
const pct = loader.querySelector('.ld-pct');
const stageTxt = loader.querySelector('.ld-stage');
const progress = (v, label) => {
  bar.style.width = `${(v * 100).toFixed(1)}%`;
  pct.textContent = `${Math.round(v * 100)}%`;
  if (label) stageTxt.textContent = label;
};

function fail(title, text, retry = false) {
  loader.querySelector('.loader-inner').innerHTML = `
    <div class="loader-error">
      <img src="/img/logo-full.png" alt="FRAGA" style="width:min(320px,70vw)" />
      <img class="fallback" src="/img/render-iso.webp" alt="FRAGA" />
      <h2 class="h-title" style="font-size:18px">${title}</h2>
      <p class="body">${text}</p>
      ${retry ? '<button class="cta" onclick="location.reload()">Reintentar</button>' : ''}
    </div>`;
}

async function boot() {
  if (!webglAvailable()) {
    fail('Este dispositivo no admite WebGL 2', 'La experiencia 3D de FRAGA necesita un navegador actualizado con aceleración gráfica. Probá con Chrome, Safari o Edge en su versión más reciente.');
    return;
  }
  const tier = detectTier();
  const viewer = new Viewer(document.getElementById('scene'), tier);
  viewer.renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); fail('Se perdió el contexto gráfico', 'El dispositivo liberó la memoria gráfica. Recargá la página para continuar.', true); loader.classList.remove('done'); });
  setDetail(tier === 'high');
  const materials = createMaterials();

  const [gltf, pellets] = await Promise.all([
    loadGLB(`/models/${viewer.tier.model}`, p => progress(p * 0.82)),
    createPellets('/models/pellets.bin'),
  ]);
  progress(0.85, 'Preparando materiales');
  await new Promise(r => setTimeout(r, 30));

  const model = buildModel(gltf, materials);
  viewer.scene.add(model.root);
  const flame = createFlame({ steps: viewer.tier.flameSteps });
  const curve = feedCurve();
  pellets.setCurve(curve);
  const indicators = createIndicators(curve);
  model.root.add(flame.group, pellets.pile, pellets.flow, pellets.fall, indicators.group);

  const stage = new Stage({ viewer, model, materials, flame, pellets, indicators });
  viewer.onFrame((t, dt) => {
    flame.update(t, viewer.camera);
    indicators.update(t, dt, viewer.renderer.domElement.height / (2 * Math.tan((viewer.camera.fov * Math.PI) / 360)));
  });
  const actions = createActions(stage);
  const hands = createHands(viewer);
  const props = createProps(viewer, pellets);
  const labels = new Labels(document.getElementById('labels'), viewer, () => stage.meshesVisible());

  progress(0.9, 'Preparando la escena');
  await Promise.all([viewer.ready, preloadAssets()]);
  progress(0.94, 'Compilando sombreadores');
  await warmup(viewer, stage, pellets, indicators, flame);
  if (!params.get('calidad') && !params.has('sincalibrar')) {
    progress(0.96, 'Ajustando la calidad a este dispositivo');
    const cal = await viewer.calibrate(k => progress(0.96 + k * 0.04));
    console.info('FRAGA calidad', viewer.tierName, cal);
  } else if (!params.has('sincalibrar')) viewer.calibration = { scale: 1 };
  progress(1, 'Listo');

  const app = new App({ viewer, stage, actions, labels, model, kiosk, idleSeconds, hands, props });
  window.fraga = { viewer, stage, actions, app, model, hands, props };
  app.go(params.get('seccion') || 'intro', params.get('sub') || undefined);
  setTimeout(() => loader.classList.add('done'), 250);
}

function preloadAssets() {
  const imgs = ['/img/logo-mark.png', '/img/logo-full.png', '/img/render-iso.webp'].map(src => new Promise(r => { const i = new Image(); i.onload = i.onerror = r; i.src = src; }));
  const fonts = document.fonts ? [400, 500, 600, 700].map(w => document.fonts.load(`${w} 16px "Montserrat Variable"`, 'FRAGA áéíóúñ')) : [];
  return Promise.all([...imgs, ...fonts]).catch(() => {});
}

async function warmup(viewer, stage, pellets, indicators, flame) {
  viewer.paused = true;
  const saved = [];
  viewer.scene.traverse(o => { saved.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; });
  stage.highlight(Object.keys(stage.parts));
  const r = viewer.renderer;
  const draw = () => { r.shadowMap.needsUpdate = true; if (viewer.composer) viewer.composer.render(0.016); else r.render(viewer.scene, viewer.camera); };
  const variants = [() => {}, () => stage.setSection(true), () => { stage.setSection(false); stage.setGhost([]); }, () => { stage.setGhost(null); stage.setShellsHidden(true); }];
  for (const v of variants) {
    v();
    try { await r.compileAsync(viewer.scene, viewer.camera); } catch (e) { console.warn(e); }
    viewer.scene.traverse(o => { o.visible = true; });
    draw();
  }
  stage.setShellsHidden(false);
  stage.dropOverlays();
  stage.hlTarget = 0;
  for (const [o, v, f] of saved) { o.visible = v; o.frustumCulled = f; }
  pellets.pile.visible = pellets.flow.visible = pellets.fall.visible = false;
  viewer.renderer.shadowMap.needsUpdate = true;
  viewer.paused = false;
}

boot().catch(err => {
  console.error(err);
  fail('No se pudo cargar FRAGA', 'Revisá la conexión e intentá nuevamente.', true);
});
