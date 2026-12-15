import * as THREE from 'three';
import { SECTIONS, INTRO, STORY, FUNC, ASSEMBLY, USAGE, USAGE_NOTE, PROCESS, PROTOTYPE, CREDITS } from '../config/content.js';
import { Demo } from './demo.js';
import { createGuide } from './guide.js';
import { PARTS, HOTSPOTS, VIEWS } from '../config/parts.js';
import { MEDIA, IMAGES, GALLERY, SHOW_PENDING } from '../config/media.js';
import { Runner, ease, lerp } from '../core/tween.js';
import { ICON } from './icons.js';

const $ = (sel, root = document) => root.querySelector(sel);
const html = (s) => { const t = document.createElement('template'); t.innerHTML = s.trim(); return t.content.firstElementChild; };

const HERO = { t: [0, 0.98, 0], az: -32, el: 3, d: 3.75 };
const GENERAL = VIEWS[0];
const EXPLODE_VIEW = { t: [0, 1.1, 0], az: -38, el: 10, d: 5.3 };

const ACTION_LABELS = {
  tapa: ['Abrir tapa', 'Cerrar tapa'],
  cenicero: ['Retirar cenicero', 'Colocar cenicero'],
  techo: ['Levantar sombrero', 'Bajar sombrero'],
  varillas: ['Separar varillas', 'Unir varillas'],
  vidrio: ['Retirar tubo', 'Colocar tubo'],
};

export class App {
  constructor({ viewer, stage, actions, labels, model, kiosk, idleSeconds, hands, props }) {
    Object.assign(this, { viewer, stage, actions, labels, model, kiosk, idleSeconds });
    this.ui = $('#ui');
    this.section = null;
    this.sub = null;
    this.selected = null;
    this.run = new Runner();
    this.loop = null;
    this.showPending = SHOW_PENDING && !kiosk;
    this.hotspotsOn = true;
    this.subs = [];
    this.current = null;
    this.build();
    this.demo = new Demo(this);
    this.guide = createGuide(this, hands, props);
    this.demos = [this.demo, this.guide];
    this.bindPicking();
    this.bindIdle();
    viewer.onFrame(() => labels.update());
  }

  build() {
    const ui = this.ui;
    ui.innerHTML = '';
    if (this.kiosk) document.body.classList.add('kiosk');

    this.el = {};
    this.el.intro = html(`
      <section class="intro hidden">
        <div class="intro-top"><img class="intro-logo" src="/img/logo-mark.png" alt="FRAGA" /></div>
        <div class="intro-copy">
          <h1 class="h-display">${INTRO.title}</h1>
          <div class="sub">${INTRO.subtitle}</div>
          <div class="intro-actions"><button class="cta" data-go="explore">${INTRO.cta} ${ICON.arrow}</button><button class="btn ghost demo-cta" data-demo>${ICON.demo}<span>Ver demostración</span></button><button class="btn ghost demo-cta" data-guide>${ICON.hand}<span>Ver modo de uso</span></button></div>
        </div>
        <div class="intro-bottom"><div class="credit">${INTRO.credit.join('<br>')}</div><div class="intro-dev">${CREDITS.dev} · ${CREDITS.role}${this.devLinks()}</div></div>
        <div class="attract"><div class="h-display">${INTRO.attractTitle}</div><div class="sub">${INTRO.attractSub}</div></div>
      </section>`);
    this.el.intro.querySelector('.cta').addEventListener('click', e => { e.stopPropagation(); this.go('explore'); });
    this.el.intro.querySelector('[data-demo]').addEventListener('click', e => { e.stopPropagation(); this.leaveIntro(); this.demo.start(); });
    this.el.intro.querySelector('[data-guide]').addEventListener('click', e => { e.stopPropagation(); this.leaveIntro(); this.guide.start(); });
    this.el.intro.querySelectorAll('.intro-dev a').forEach(a => a.addEventListener('click', e => e.stopPropagation()));
    if (this.kiosk) this.el.intro.addEventListener('click', () => this.go('explore'));

    this.el.top = html(`
      <header class="topbar">
        <div class="lead">
          <button class="brand" aria-label="Inicio"><img src="/img/logo-mark.png" alt="FRAGA" /></button>
          <button class="back hidden" data-t="back">${ICON.back}<span>Volver</span></button>
        </div>
        <div class="tools">
          <button class="icon-btn" data-t="demo" aria-label="Modo demostración">${ICON.demo}</button>
          <button class="icon-btn" data-t="guide" aria-label="Modo de uso">${ICON.hand}</button>
          <button class="icon-btn" data-t="home" aria-label="Vista inicial">${ICON.reset}</button>
          <button class="icon-btn on" data-t="points" aria-label="Puntos interactivos">${ICON.points}</button>
          <button class="icon-btn" data-t="light" aria-label="Estudio o restaurante">${ICON.dish}</button>
          <button class="icon-btn keep" data-t="clean" aria-label="Vista limpia">${ICON.eye}</button>
          <button class="icon-btn" data-t="full" aria-label="Pantalla completa">${ICON.expand}</button>
        </div>
      </header>`);
    this.el.top.querySelector('.brand').addEventListener('click', () => { this.demos.forEach(d => d.stop(false)); this.go('intro'); });
    this.el.top.querySelectorAll('[data-t]').forEach(b => b.addEventListener('click', () => this.tool(b.dataset.t, b)));

    const hasGallery = GALLERY.some(g => g.src || g.poster);
    this.sections = SECTIONS.filter(x => x.id !== 'prototype' || hasGallery);
    this.el.nav = html(`<nav class="nav">${this.sections.map(s => `<button data-s="${s.id}" aria-label="${s.label}"><b>${s.n}</b><span>${s.short}</span></button>`).join('')}</nav>`);
    this.el.nav.querySelectorAll('button').forEach(b => b.addEventListener('click', () => this.go(b.dataset.s)));

    this.el.panel = html(`<aside class="panel hidden"><div class="panel-scroll"></div><div class="panel-foot"></div></aside>`);
    this.el.stepper = html(`<aside class="stepper hidden"></aside>`);
    this.el.views = html(`<div class="views hidden">${VIEWS.map(v => `<button data-v="${v.id}"><i>${v.short}</i><span>${v.label}</span></button>`).join('')}</div>`);
    this.el.views.querySelectorAll('button').forEach(b => b.addEventListener('click', () => this.setView(b.dataset.v)));
    this.el.seg = html(`<div class="seg hidden"></div>`);
    this.el.exploder = html(`
      <div class="exploder hidden">
        <div class="exploder-title">Vista explotada</div>
        <div class="row"><input class="range" type="range" min="0" max="1000" value="0" aria-label="Separación de componentes" /><span><b>Ensamblado</b><b>Despiece</b></span></div>
        <div class="toggles">
          <button class="btn" data-x="shells">${ICON.layers}<span>Ocultar carcasas</span></button>
          <button class="btn" data-x="isolate" disabled>${ICON.isolate}<span>Aislar pieza</span></button>
          <button class="btn" data-x="toggle">${ICON.replay}<span>Ensamblar</span></button>
        </div>
      </div>`);
    this.el.legend = html(`<div class="legend hidden"></div>`);
    this.el.hint = html(`<div class="hint hidden"></div>`);
    this.el.process = html(`<section class="sheet hidden"></section>`);
    this.el.proto = html(`<section class="sheet hidden"></section>`);
    this.el.modal = html(`<div class="modal hidden"><div class="modal-box"><div class="modal-head"><h3 class="h-title"></h3><button class="icon-btn" aria-label="Cerrar">${ICON.close}</button></div><div class="modal-body"></div></div></div>`);
    this.el.modal.querySelector('.icon-btn').addEventListener('click', () => this.closeModal());
    this.el.modal.addEventListener('click', e => { if (e.target === this.el.modal) this.closeModal(); });
    this.el.toast = html(`<div class="toast"></div>`);

    ui.append(this.el.process, this.el.proto, this.el.intro, this.el.top, this.el.seg, this.el.hint, this.el.views, this.el.panel, this.el.stepper, this.el.exploder, this.el.legend, this.el.nav, this.el.modal, this.el.toast);
    this.buildExploder();
    this.buildHotspots();
    const fsBtn = this.el.top.querySelector('[data-t="full"]');
    if (!document.documentElement.requestFullscreen && !document.documentElement.webkitRequestFullscreen) fsBtn.style.display = 'none';
    const onFs = () => { fsBtn.innerHTML = document.fullscreenElement || document.webkitFullscreenElement ? ICON.shrink : ICON.expand; };
    addEventListener('fullscreenchange', onFs);
    addEventListener('webkitfullscreenchange', onFs);
  }

  devLinks() {
    const l = [['LinkedIn', CREDITS.linkedin], ['Instagram', CREDITS.instagram]].filter(x => x[1]);
    if (!l.length) return '';
    return ' · ' + l.map(([n, u]) => (this.kiosk ? `<span>${n}</span>` : `<a href="${u}" target="_blank" rel="noopener">${n}</a>`)).join(' · ');
  }

  caption(eyebrow, title, text) {
    this.fillPanel(`<div class="eyebrow">${eyebrow}</div><h2 class="h-title">${title}</h2><p class="body">${text}</p>`, '');
  }

  show(el, on) { el.classList.toggle('hidden', !on); }
  chrome(on) { this.el.top.style.opacity = on ? 1 : 0; this.el.top.style.pointerEvents = on ? '' : 'none'; this.el.nav.style.opacity = on ? 1 : 0; this.el.nav.style.pointerEvents = on ? '' : 'none'; }

  toast(msg) {
    const t = this.el.toast; t.textContent = msg; t.classList.add('show');
    clearTimeout(this._toast); this._toast = setTimeout(() => t.classList.remove('show'), 2200);
  }

  tool(t, b) {
    if (t === 'points') { this.hotspotsOn = !this.hotspotsOn; b.classList.toggle('on', this.hotspotsOn); this.labels.el.classList.toggle('off', !this.hotspotsOn); }
    if (t === 'light') { const g = this.viewer.lightMode !== 'gastro'; this.viewer.setLightMode(g ? 'gastro' : 'studio'); b.classList.toggle('on', g); this.toast(g ? 'Modo restaurante' : 'Iluminación de estudio'); }
    if (t === 'clean') { const c = !document.body.classList.contains('clean'); document.body.classList.toggle('clean', c); b.classList.toggle('on', c); b.innerHTML = c ? ICON.eyeOff : ICON.eye; }
    if (t === 'full') this.fullscreen();
    if (t === 'back') this.back();
    if (t === 'demo') this.demo.start();
    if (t === 'guide') this.guide.start();
    if (t === 'home') this.home();
  }

  portrait() { return innerHeight > innerWidth * 1.05; }

  shiftFor(side) {
    if (this.portrait()) return this.viewer.setShift(0, 0.17);
    const el = side === 'left' ? this.el.stepper : this.el.panel;
    const w = el.getBoundingClientRect().width || 380;
    const f = (w + 24) / innerWidth / 2;
    this.viewer.setShift(side === 'left' ? -f : f, innerHeight < 520 ? 0.02 : 0.035);
  }

  canBack() {
    return (this.section === 'explore' && !!this.selected) || (this.section === 'usage' && !!this.sub);
  }

  updateBack() { this.el.top.querySelector('.back').classList.toggle('hidden', !this.canBack()); }

  back() {
    if (this.section === 'explore' && this.selected) return this.deselect(true);
    if (this.section === 'usage' && this.sub) return this.go('usage', null);
  }

  home() {
    const s = this.section;
    if (s === 'explore') {
      if (this.selected) return this.deselect(true);
      if (this.sub === 'explode') return this.viewer.flyTo(EXPLODE_VIEW, 1.4);
      this.markView('general');
      return this.viewer.flyTo(GENERAL, 1.4);
    }
    if (s === 'usage') return this.go('usage', null);
    if (s === 'func') return this.viewer.flyTo(FUNC.find(f => f.id === this.sub).view, 1.4);
    if (s === 'assembly') return this.viewer.flyTo(ASSEMBLY[this.sub].view, 1.4);
    this.go('explore');
  }

  fullscreen(force) {
    const d = document, el = d.documentElement;
    const cur = d.fullscreenElement || d.webkitFullscreenElement;
    const req = el.requestFullscreen?.bind(el) || el.webkitRequestFullscreen?.bind(el);
    const exit = d.exitFullscreen?.bind(d) || d.webkitExitFullscreen?.bind(d);
    if (!cur && force !== false && req) { try { const p = req(); p?.catch?.(() => {}); } catch {} }
    else if (cur && force !== true && exit) exit();
  }

  newRun() { this.run.cancel(); this.loop = null; this.run = new Runner(); return this.run; }

  resetScene() {
    this.newRun();
    this.subs.forEach(f => f());
    this.subs = [];
    const s = this.stage;
    s.resetParts();
    this.actions.resetStates();
    s.setGhost(null);
    s.setShellsHidden(false);
    s.setSection(false);
    s.highlight(null);
    s.setExplode(0);
    s.pellets.pile.visible = false;
    s.pellets.flow.visible = false;
    s.pellets.fall.visible = false;
    s.pellets.setFill(1);
    s.indicators.show([]);
    this.labels.remove(it => it.group === 'func');
    this.selected = null;
    this.viewer.controls.autoRotate = false;
    this.viewer.controls.enableRotate = true;
    this.viewer.controls.enableZoom = true;
  }

  go(id, sub) {
    if (this.section === id && sub === undefined && id !== 'explore' && id !== 'usage') return;
    const prev = this.section;
    this.section = id;
    this.closeModal();
    this.demos?.forEach(d => d.hideEnd());
    this.el.nav.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.s === id));
    [this.el.panel, this.el.stepper, this.el.views, this.el.seg, this.el.exploder, this.el.legend, this.el.hint].forEach(e => this.show(e, false));
    this.show(this.el.process, id === 'process');
    this.show(this.el.proto, id === 'prototype');
    this.viewer.paused = false;
    this.labels.setGroupVisible('hotspot', false);
    this.viewer.setShift(0);
    const enter = {
      intro: () => this.enterIntro(prev),
      explore: () => this.enterExplore(sub, prev),
      func: () => this.enterFunc(sub),
      assembly: () => this.enterAssembly(sub ?? 0),
      usage: () => this.enterUsage(sub),
      process: () => this.enterProcess(),
      prototype: () => this.enterPrototype(),
    }[id];
    enter?.();
    this.updateBack();
  }

  enterIntro() {
    this.resetScene();
    this.show(this.el.intro, true);
    this.chrome(false);
    document.body.classList.remove('clean');
    const narrow = this.portrait();
    if (this.kiosk) this.viewer.setShift(0, 0.11); else if (this.portrait() || narrow) this.viewer.setShift(0, -0.06); else this.viewer.setShift(-0.17, 0);
    const v = this.kiosk ? { ...HERO, d: 4.3, t: [0, 0.92, 0] } : HERO;
    this.viewer.flyTo(v, 1.8).then(ok => {
      if (!ok || this.section !== 'intro') return;
      this.viewer.controls.autoRotate = true;
      this.viewer.controls.enableRotate = false;
      this.viewer.controls.enableZoom = false;
    });
  }

  leaveIntro() {
    this.show(this.el.intro, false);
    this.chrome(true);
    this.viewer.controls.autoRotate = false;
    this.viewer.controls.enableRotate = true;
    this.viewer.controls.enableZoom = true;
  }

  enterExplore(sub = 'product', prev) {
    this.leaveIntro();
    this.resetScene();
    this.sub = sub;
    this.setSeg([['product', 'Producto'], ['explode', 'Despiece']], sub, k => this.go('explore', k));
    if (sub === 'explode') return this.enterExplode();
    this.labels.setGroupVisible('hotspot', true);
    this.show(this.el.views, true);
    this.hint('Tocá un punto o una pieza para descubrirla');
    this.viewer.flyTo(GENERAL, prev === 'intro' ? 2.2 : 1.5);
    this.markView('general');
  }

  hint(text) {
    this.el.hint.textContent = text;
    this.show(this.el.hint, true);
    clearTimeout(this._hint);
    this._hint = setTimeout(() => this.show(this.el.hint, false), 5000);
  }

  setSeg(items, active, cb) {
    const s = this.el.seg;
    s.innerHTML = items.map(([k, l]) => `<button data-k="${k}" class="${k === active ? 'on' : ''}">${l}</button>`).join('');
    s.querySelectorAll('button').forEach(b => b.addEventListener('click', () => cb(b.dataset.k)));
    this.show(s, true);
  }

  markView(id) { this.el.views.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === id)); }

  setView(id) {
    const v = VIEWS.find(x => x.id === id);
    if (this.selected) this.deselect(false);
    this.markView(id);
    this.viewer.flyTo(v, 1.4);
  }

  buildHotspots() {
    for (const hs of HOTSPOTS) {
      const def = hs.part ? PARTS[hs.part] : null;
      const p = hs.p || def.hotspot.p;
      const n = hs.n || def.hotspot.n;
      const label = hs.label || def.name;
      const it = this.labels.add({
        id: hs.id, pos: p, normal: n, object: this.model.root,
        html: `<span class="dot"></span><span class="tag">${label}</span>`,
        onClick: () => (hs.go ? this.go(...hs.go) : this.selectPart(hs.part)),
      });
      it.group = 'hotspot';
      it.visible = false;
    }
  }

  partPanel(id) {
    const d = PARTS[id];
    const explode = this.sub === 'explode';
    const media = MEDIA[d.media];
    const proposal = d.proposal ? `
      <div class="proposal"><span class="tag">Propuesta de mejora · posterior</span><h4 class="h-title" style="font-size:16px">${d.proposal.title}</h4><p class="body" style="font-size:13px">${d.proposal.text}</p>
      ${IMAGES[d.proposal.image] ? `<div class="media-slot"><img src="${IMAGES[d.proposal.image]}" alt=""></div>` : ''}
      <p class="body" style="font-size:11px;letter-spacing:.08em">No es una característica validada del producto original.</p></div>` : '';
    const scroll = `
      <div class="num">Pieza ${d.ref}</div>
      <h2 class="h-title">${d.name}</h2>
      ${d.quote ? `<p class="quote">${d.quote}</p>` : ''}
      <p class="body">${d.text}</p>
      <dl class="meta"><dt>Material</dt><dd>${d.material}</dd><dt>Terminación</dt><dd>${d.finish}</dd></dl>
      ${d.interpreted ? '<p class="body" style="font-size:11px">Agrupación interpretada a partir de los nodos del modelo.</p>' : ''}
      ${proposal}`;
    const foot = [];
    if (!explode && d.action) {
      const lbl = ACTION_LABELS[d.action];
      foot.push(`<button class="btn primary" data-a="action">${ICON.replay}<span>${lbl ? lbl[1] : 'Repetir animación'}</span></button>`);
    }
    foot.push(this.mediaButton(d.media));
    this.fillPanel(scroll, foot.filter(Boolean).join(''));
    const p = this.el.panel;
    p.querySelector('[data-a="action"]')?.addEventListener('click', e => this.toggleAction(id, e.currentTarget));
    this.bindMedia(p);
  }

  mediaButton(key) {
    if (!key) return '';
    const m = MEDIA[key];
    const has = m && (m.video || m.poster);
    if (!has && !this.showPending) return '';
    return `<button class="btn ${has ? '' : 'pending'}" data-media="${key}">${ICON.video}<span>Ver en el prototipo real</span></button>`;
  }

  bindMedia(root) {
    root.querySelectorAll('[data-media]').forEach(b => b.addEventListener('click', () => this.openMedia(b.dataset.media)));
  }

  fillPanel(scroll, foot) {
    const p = this.el.panel;
    p.querySelector('.panel-scroll').innerHTML = `<div class="fade-in" style="display:flex;flex-direction:column;gap:18px">${scroll}</div>`;
    p.querySelector('.panel-scroll').scrollTop = 0;
    const f = p.querySelector('.panel-foot');
    f.innerHTML = foot || '';
    f.style.display = foot ? '' : 'none';
    this.show(p, true);
    requestAnimationFrame(() => this.shiftFor('right'));
  }

  async selectPart(id) {
    if (this.section !== 'explore') this.go('explore');
    const d = PARTS[id];
    const explode = this.sub === 'explode';
    const run = this.newRun();
    this.selected = id;
    this.stage.highlight([id]);
    this.partPanel(id);
    this.updateBack();
    this.show(this.el.hint, false);
    this.markView(null);
    if (explode) {
      this.el.exploder.querySelector('[data-x="isolate"]').disabled = false;
      const c = this.stage.part(id).worldCenter();
      const cur = this.viewer.currentView();
      const size = this.stage.part(id).box.getSize(new THREE.Vector3()).length();
      await this.viewer.flyTo({ t: c.toArray(), az: cur.az, el: Math.max(6, cur.el), d: Math.min(3.2, Math.max(0.7, size * 2.4)) }, 1.3);
      return;
    }
    const fly = this.viewer.flyTo(d.view, 1.7);
    await this.settle(run);
    await fly;
    if (!run.alive || this.selected !== id) return;
    if (d.action) await this.actions[d.action](run, true);
    this.syncActionLabel(id);
  }

  async settle(run) {
    const st = this.actions.state;
    const jobs = ['tapa', 'cenicero', 'techo', 'varillas', 'vidrio'].filter(k => st[k] > 0.01).map(k => this.actions[k](run, false));
    await Promise.all(jobs);
    if (!run.alive) return;
    this.restorePose();
  }

  syncActionLabel(id) {
    const d = PARTS[id];
    const lbl = ACTION_LABELS[d.action];
    const b = this.el.panel.querySelector('[data-a="action"] span');
    if (!b || !lbl) return;
    const st = this.actions.state[d.action] ?? 0;
    b.textContent = st > 0.5 ? lbl[1] : lbl[0];
  }

  async toggleAction(id, btn) {
    const d = PARTS[id];
    const run = this.newRun();
    if (!ACTION_LABELS[d.action]) this.restorePose();
    btn.disabled = true;
    await this.actions[d.action](run);
    btn.disabled = false;
    this.syncActionLabel(id);
  }

  restorePose() {
    const s = this.stage;
    s.resetParts();
    this.actions.resetStates();
    s.pellets.pile.visible = false;
  }

  deselect(fly = true) {
    const run = this.newRun();
    this.selected = null;
    this.updateBack();
    this.stage.highlight(null);
    this.show(this.el.panel, false);
    this.viewer.setShift(0);
    if (this.sub === 'explode') {
      this.stage.setGhost(null);
      const iso = this.el.exploder.querySelector('[data-x="isolate"]');
      iso.disabled = true;
      iso.classList.remove('primary');
      if (fly) this.viewer.flyTo(EXPLODE_VIEW, 1.4);
      return;
    }
    this.settle(run);
    if (fly) { this.viewer.flyTo(GENERAL, 1.5); this.markView('general'); }
  }

  buildExploder() {
    const ex = this.el.exploder;
    const range = ex.querySelector('.range');
    const set = v => { range.value = Math.round(v * 1000); range.style.setProperty('--p', `${v * 100}%`); this.stage.setExplode(v); ex.querySelector('[data-x="toggle"] span').textContent = v > 0.5 ? 'Ensamblar' : 'Separar'; };
    this.setExplodeUI = set;
    range.addEventListener('input', () => { this.newRun(); set(range.value / 1000); });
    ex.querySelector('[data-x="shells"]').addEventListener('click', e => { const on = !this.stage.hiddenShells; this.stage.setShellsHidden(on); e.currentTarget.classList.toggle('primary', on); });
    ex.querySelector('[data-x="isolate"]').addEventListener('click', e => {
      if (!this.selected) return;
      const on = !this.stage.ghostSet;
      this.stage.setGhost(on ? [this.selected] : null);
      e.currentTarget.classList.toggle('primary', on);
    });
    ex.querySelector('[data-x="toggle"]').addEventListener('click', () => this.animateExplode(this.stage.explodeT > 0.5 ? 0 : 1));
  }

  animateExplode(to, dur = 2.4) {
    const run = this.newRun();
    const from = this.stage.explodeT;
    return run.tween({ duration: dur, ease: ease.inOut, onUpdate: k => this.setExplodeUI(lerp(from, to, k)) });
  }

  enterExplode() {
    this.stage.flame.setIntensity(0);
    this.show(this.el.exploder, true);
    this.el.exploder.querySelector('[data-x="shells"]').classList.remove('primary');
    this.el.exploder.querySelector('[data-x="isolate"]').disabled = true;
    this.hint('Deslizá para separar · tocá una pieza para ver su función y material');
    this.setExplodeUI(0);
    this.viewer.flyTo(EXPLODE_VIEW, 1.8);
    this.animateExplode(1, 2.6);
  }

  enterFunc(sub = 'alimentacion') {
    this.leaveIntro();
    this.resetScene();
    this.sub = sub;
    this.setSeg(FUNC.map(f => [f.id, f.title]), sub, k => this.go('func', k));
    const f = FUNC.find(x => x.id === sub);
    const s = this.stage;
    s.setSection(true);
    s.pellets.pile.visible = true;
    s.pellets.setFill(0.82);
    s.pellets.flow.visible = true;
    this.fillPanel(`<div class="eyebrow">Funcionamiento</div><h2 class="h-title">${f.title}</h2><p class="body">${f.text}</p><div class="legend-list">${f.legend.map(([l, c]) => `<span style="--c:${c}"><i></i>${l}</span>`).join('')}</div><p class="body" style="font-size:11px">Vista en corte por el plano medio del producto.</p>`, '');
    const run = this.run;
    const labels = {
      alimentacion: [['Tolva · hasta 10 kg', [-0.12, 0.78, 0]], ['Piso inclinado 25°', [-0.2, 0.49, 0]], ['Caño de pellets', [-0.03, 0.37, 0]], ['Quemador', [0.15, 0.33, 0]]],
      regulacion: [['Placa de corte', [-0.29, 0.5, 0]], ['Salida a quemador', [-0.06, 0.4, 0]]],
      combustion: [['Ingreso de aire', [-0.14, 0.19, 0], '#8fd0ff'], ['Rejilla', [0.15, 0.258, 0]], ['Zona de combustión', [0.098, 0.3, 0], '#ff8a3d'], ['Cenicero', [0.06, 0.222, 0]]],
      llama: [['Tubo vitrocerámico', [0.15, 1.35, 0]], ['Tubo cuadrado', [0.125, 0.6, 0]], ['Calor irradiado', [0.42, 1.12, 0], '#ff7043'], ['Varillas', [0.03, 1.55, 0]]],
    }[sub];
    labels.forEach(([text, pos, c], i) => {
      const it = this.labels.add({ id: `f${i}`, pos, object: this.model.root, occlude: false, className: 'ilabel', html: `<span>${text}</span>` });
      it.el.style.setProperty('--c', c || '#f6f3eb');
      it.group = 'func';
    });
    let rate = 1;
    const t0 = this.viewer.time;
    this.subs.push(this.viewer.onFrame(t => s.pellets.updateFlow(t - t0, 0.1, rate)));
    if (sub === 'alimentacion') s.indicators.show(['feed']);
    if (sub === 'regulacion') {
      s.indicators.show(['feed']);
      const cycle = async () => {
        while (run.alive) {
          await run.wait(1.5);
          await run.tween({ duration: 1.2, onUpdate: k => { this.actions.setReg(k); } });
          await run.tween({ duration: 2.4, onUpdate: k => { rate = 1 - k; } });
          s.indicators.show([]);
          await run.wait(1.5);
          await run.tween({ duration: 1.2, onUpdate: k => { this.actions.setReg(1 - k); } });
          s.indicators.show(['feed']);
          await run.tween({ duration: 1.5, onUpdate: k => { rate = k; } });
        }
      };
      cycle();
    }
    if (sub === 'combustion') { s.indicators.show(['air', 'ember']); rate = 0.5; }
    if (sub === 'llama') {
      s.indicators.show(['heat', 'rings']);
      rate = 0.35;
      s.flame.setIntensity(0.15);
      run.wait(0.8).then(() => run.tween({ duration: 4.5, ease: ease.inOutSine, onUpdate: k => s.flame.setIntensity(0.15 + 0.85 * k) }));
    }
    this.viewer.flyTo(f.view, 1.6);
  }

  enterAssembly(i = 0) {
    i = +i;
    this.leaveIntro();
    this.resetScene();
    this.sub = i;
    const st = ASSEMBLY[i];
    const total = ASSEMBLY.length;
    this.el.stepper.innerHTML = `
      <div class="progress"><i style="width:${((i + 1) / total) * 100}%"></i></div>
      <div class="panel-scroll">
        <div class="eyebrow">Ensamble · etapa ${i + 1} de ${total}</div>
        <div class="step-num">${String(i + 1).padStart(2, '0')}</div>
        <h2 class="h-title">${st.title}</h2>
        <p class="body">${st.text}</p>
        <div class="eyebrow" style="margin-top:6px">Componentes</div>
        <div class="chips">${st.parts.map(p => `<span class="chip">${PARTS[p].name}</span>`).join('')}</div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:4px">
          <button class="btn" data-a="replay">${ICON.replay}<span>Repetir</span></button>
          ${this.mediaButton(st.media)}
        </div>
      </div>
      <div class="step-nav">
        <button class="btn" data-a="prev" ${i === 0 ? 'disabled' : ''}>${ICON.prev}<span>Anterior</span></button>
        <span></span>
        <button class="btn primary" data-a="next" ${i === total - 1 ? 'disabled' : ''}><span>Siguiente</span>${ICON.next}</button>
      </div>`;
    const sp = this.el.stepper;
    sp.querySelector('[data-a="prev"]').addEventListener('click', () => this.go('assembly', i - 1));
    sp.querySelector('[data-a="next"]').addEventListener('click', () => this.go('assembly', i + 1));
    sp.querySelector('[data-a="replay"]').addEventListener('click', () => this.playStep(i));
    this.bindMedia(sp);
    this.show(sp, true);
    requestAnimationFrame(() => this.shiftFor('left'));
    this.viewer.flyTo(st.view, 1.5);
    this.current = this.playStep(i);
  }

  async playStep(i) {
    const run = this.newRun();
    const s = this.stage;
    s.resetParts();
    const later = ASSEMBLY.slice(i + 1).flatMap(x => x.parts).filter(p => p !== 'asiento');
    s.setVisible(later, false);
    s.highlight(ASSEMBLY[i].parts.filter(p => p !== 'asiento'));
    const P = id => s.part(id);
    const Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
    const anims = [
      async () => { const p = P('vidrio'); p.anim.set(0, 0.72, 0); p.apply(); await run.wait(0.5); await run.tween({ duration: 2.6, ease: ease.inOut, onUpdate: k => { p.anim.set(0, 0.72 * (1 - k), 0); p.apply(); } }); },
      async () => {
        const p = P('varillas');
        const set = k => {
          p.wrappers.forEach((w, j) => {
            const kk = Math.min(1, Math.max(0, (k * 4.2 - j * 0.24) / 1.8));
            const drop = Math.min(1, kk / 0.7), screw = Math.max(0, (kk - 0.7) / 0.3);
            w.userData.anim.set(0, 0.6 * (1 - ease.inOut(drop)) * 0.97 + 0.018 * (1 - screw), 0);
            w.userData.rot.setFromAxisAngle(Y, -screw * Math.PI * 2 * 3);
          });
          p.apply();
        };
        set(0);
        await run.wait(0.4);
        await run.tween({ duration: 4.6, ease: ease.linear, onUpdate: set });
      },
      async () => { const p = P('soporte'); p.anim.set(0, 0.32, 0); p.apply(); await run.wait(0.4); await run.tween({ duration: 2.2, onUpdate: k => { p.anim.set(0, 0.32 * (1 - k), 0); p.apply(); } }); },
      async () => {
        const p = P('prisioneros');
        const set = k => { p.wrappers.forEach(w => { const sz = Math.sign(w.userData.center.z); w.userData.anim.set(0, 0, sz * 0.04 * (1 - k)); w.userData.rot.setFromAxisAngle(Z, sz * k * 16); }); p.apply(); };
        set(0); await run.wait(0.4); await run.tween({ duration: 2.4, ease: ease.inOut, onUpdate: set });
      },
      async () => { const p = P('techo'); p.anim.set(0, 0.36, 0); p.apply(); await run.wait(0.4); await run.tween({ duration: 2.4, onUpdate: k => { p.anim.set(0, 0.36 * (1 - k), 0); p.apply(); } }); },
      async () => {
        const p = P('tornillos');
        const set = k => { p.wrappers.forEach((w, j) => { const kk = Math.min(1, Math.max(0, k * 1.6 - j * 0.12)); w.userData.anim.set(0, 0.07 * (1 - kk), 0); w.userData.rot.setFromAxisAngle(Y, -kk * 14); }); p.apply(); };
        set(0); await run.wait(0.4); await run.tween({ duration: 2.8, ease: ease.linear, onUpdate: set });
      },
    ];
    await anims[i]();
    if (run.alive) await run.wait(0.6);
    if (run.alive) s.clearHighlight();
  }

  enterUsage(sub) {
    this.leaveIntro();
    this.resetScene();
    this.sub = sub || null;
    sub = this.sub;
    const list = USAGE.map((u, i) => `<button data-u="${u.id}" class="${u.id === sub ? 'on' : ''}"><b>${String(i + 1).padStart(2, '0')}</b>${u.title}</button>`).join('');
    const cur = USAGE.find(u => u.id === sub);
    const detail = cur ? `<div class="fade-in" style="display:flex;flex-direction:column;gap:14px;padding:6px 2px 4px"><h3 class="h-title" style="font-size:20px">${cur.title}</h3><p class="body">${cur.text}</p></div>` : '';
    const foot = cur ? [`<button class="btn primary" data-a="replay">${ICON.replay}<span>Repetir</span></button>`, this.mediaButton(cur.media)].join('') : '';
    const guideBtn = `<button class="btn primary guide-cta" data-a="guide">${ICON.hand}<span>Ver modo de uso animado</span></button>`;
    this.fillPanel(`<div class="eyebrow">Uso y mantenimiento</div>${sub ? '' : guideBtn}<p class="body" style="font-size:12px">${USAGE_NOTE}</p>${detail}<div class="list">${list}</div>`, foot);
    const p = this.el.panel;
    p.querySelector('[data-a="guide"]')?.addEventListener('click', () => this.guide.start());
    p.querySelectorAll('[data-u]').forEach(b => b.addEventListener('click', () => this.go('usage', b.dataset.u)));
    p.querySelector('[data-a="replay"]')?.addEventListener('click', () => this.playUsage(sub));
    this.bindMedia(p);
    if (!sub) { this.viewer.flyTo(GENERAL, 1.4); return; }
    this.current = this.playUsage(sub);
  }

  async playUsage(id) {
    const run = this.newRun();
    this.restorePose();
    const s = this.stage, A = this.actions, V = this.viewer;
    s.setSection(false);
    s.highlight(null);
    const views = {
      carga: { t: [-0.12, 0.86, 0], az: -60, el: 40, d: 1.55 },
      regulacion: PARTS.regulador.view,
      encendido: { t: [-0.05, 0.36, 0], az: -58, el: 12, d: 1.9 },
      traslado: { t: [-0.25, 0.85, 0], az: 8, el: 7, d: 5 },
      posicion: { t: [-0.02, 0.1, 0], az: 30, el: 16, d: 1.25 },
      cenicero: PARTS.cenicero.view,
      limpieza: { t: [-0.06, 0.27, 0], az: -18, el: 10, d: 1.6 },
      desmontaje: { t: [0.098, 1.35, 0], az: -24, el: 8, d: 4.3 },
    };
    await V.flyTo(views[id], 1.6);
    if (!run.alive) return;
    if (id === 'carga') await A.carga(run);
    if (id === 'regulacion') { s.highlight(['regulador']); await A.regulador(run); }
    if (id === 'encendido') {
      s.highlight(['cenicero']);
      const p = A.encendido(run);
      await run.wait(4.4);
      if (run.alive) { s.clearHighlight(); V.flyTo({ t: [0.05, 1.0, 0], az: -32, el: 5, d: 3.9 }, 2.6); }
      await p;
    }
    if (id === 'traslado') { s.highlight(['manija']); await A.traslado(run); s.highlight(['pie']); await A.inclinacion(run); s.clearHighlight(); }
    if (id === 'posicion') { s.highlight(['ruedasFreno']); await run.wait(1.2); s.highlight(['ruedasGiro']); await A.ruedas(run); }
    if (id === 'cenicero') { s.highlight(['cenicero']); await A.cenicero(run, true); }
    if (id === 'limpieza') { s.setSection(true); s.highlight(['cenicero', 'rejilla']); await A.cenicero(run, true); }
    if (id === 'desmontaje') await A.desmontaje(run);
  }

  enterProcess(i = 0) {
    this.leaveIntro();
    this.resetScene();
    const el = this.el.process;
    const render = (idx, compare = false) => {
      const st = PROCESS[idx];
      const img = k => { const st2 = PROCESS.find(p => p.image === k); return IMAGES[k] ? `<img src="${IMAGES[k]}" alt="" style="width:100%;height:100%;object-fit:contain">` : `<div class="stage-type"><span>${st2.n}</span><b>${st2.title}</b></div>`; };
      const prev = PROCESS[Math.max(0, idx - 1)];
 const canCompare = idx > 0 && IMAGES[prev.image] && IMAGES[st.image];
      const media = compare && canCompare
        ? `<div class="compare" style="--split:50%"><div class="a"><div class="media-slot">${img(prev.image)}</div><span class="cap" style="left:14px">${prev.n} · ${prev.title}</span></div><div class="b"><div class="media-slot">${img(st.image)}</div><span class="cap" style="right:14px">${st.n} · ${st.title}</span></div><div class="handle"></div></div>`
        : `<div class="media-slot">${img(st.image)}</div>`;
      el.innerHTML = `
        <div class="sheet-head fade-in">
          <div><div class="eyebrow">${STORY.eyebrow}</div><h2 class="h-display" style="margin-top:12px">${STORY.title}</h2></div>
          <p class="body">${STORY.text}</p>
        </div>
        <div class="timeline">
          <div class="stage-media">${media}</div>
          <div class="stage-info">
            <div class="eyebrow">Proceso de diseño · etapa ${st.n}</div>
            <h3 class="h-title" style="font-size:clamp(24px,2.6vw,38px)">${st.title}</h3>
            <p class="body">${st.text}</p>
            <div style="display:flex;gap:10px;flex-wrap:wrap">
              <button class="btn" data-a="prev" ${idx === 0 ? 'disabled' : ''}>${ICON.prev}<span>Anterior</span></button>
              <button class="btn primary" data-a="next" ${idx === PROCESS.length - 1 ? 'disabled' : ''}><span>Siguiente</span>${ICON.next}</button>
              ${canCompare ? `<button class="btn ${compare ? 'primary' : ''}" data-a="cmp">Comparar con la anterior</button>` : ''}
            </div>
            ${idx === PROCESS.length - 1 ? `<button class="btn" data-a="see3d">${ICON.arrow}<span>Explorar FRAGA en 3D</span></button>` : ''}
          </div>
        </div>
        <div class="stage-track">${PROCESS.map((p, k) => `<button data-k="${k}" class="${k === idx ? 'on' : ''}"><i>${p.n}</i>${p.title}</button>`).join('')}</div>
        <div class="sheet-foot">${CREDITS.dev} · ${CREDITS.role}${this.devLinks()}</div>`;
      el.querySelector('[data-a="prev"]').addEventListener('click', () => render(idx - 1, compare));
      el.querySelector('[data-a="next"]').addEventListener('click', () => render(idx + 1, compare));
      el.querySelector('[data-a="cmp"]')?.addEventListener('click', () => render(idx, !compare));
      el.querySelector('[data-a="see3d"]')?.addEventListener('click', () => this.go('explore'));
      el.querySelectorAll('.stage-track button').forEach(b => b.addEventListener('click', () => render(+b.dataset.k, compare)));
      const cmp = el.querySelector('.compare');
      if (cmp) {
        const move = e => { const r = cmp.getBoundingClientRect(); const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); cmp.style.setProperty('--split', `${x * 100}%`); };
        cmp.addEventListener('pointerdown', e => { cmp.setPointerCapture(e.pointerId); move(e); cmp.onpointermove = move; });
        cmp.addEventListener('pointerup', () => { cmp.onpointermove = null; });
      } else {
        const m = el.querySelector('.stage-media');
        let sx = null;
        m.addEventListener('pointerdown', e => { sx = e.clientX; });
        m.addEventListener('pointerup', e => { if (sx === null) return; const dx = e.clientX - sx; sx = null; if (dx < -50 && idx < PROCESS.length - 1) render(idx + 1); if (dx > 50 && idx > 0) render(idx - 1); });
      }
    };
    render(i);
    setTimeout(() => { if (this.section === 'process') this.viewer.paused = true; }, 850);
  }

  enterPrototype(cat = 'all') {
    this.leaveIntro();
    this.resetScene();
    const el = this.el.proto;
    const items = GALLERY.filter(g => cat === 'all' || g.category === cat);
    el.innerHTML = `
      <div class="sheet-head fade-in">
        <div><div class="eyebrow">Del modelo digital a la experiencia física</div><h2 class="h-display" style="margin-top:12px">Prototipo real</h2></div>
        <div style="display:flex;flex-direction:column;gap:18px;align-items:flex-end">
          <p class="body">Fotografías y videos de la fabricación, el montaje y el funcionamiento del prototipo.</p>
          <div class="gfilter">${PROTOTYPE.categories.map(c => `<button class="chip ${c.id === cat ? 'on' : ''}" data-c="${c.id}">${c.label}</button>`).join('')}</div>
        </div>
      </div>
      <div class="gallery">${items.map((g, i) => `
        <button class="gcard" data-i="${GALLERY.indexOf(g)}">
          <div class="media-slot">${g.src || g.poster ? `<img src="${g.poster || g.src}" alt="">` : (g.type === 'video' ? 'Video pendiente' : 'Fotografía pendiente')}${g.type === 'video' ? `<span class="play">${ICON.play}</span>` : ''}</div>
          <h4>${g.title}</h4><p>${g.text}</p>
        </button>`).join('')}</div>`;
    el.querySelectorAll('[data-c]').forEach(b => b.addEventListener('click', () => this.enterPrototype(b.dataset.c)));
    el.querySelectorAll('.gcard').forEach(b => b.addEventListener('click', () => { const g = GALLERY[+b.dataset.i]; this.openMedia(null, g); }));
    setTimeout(() => { if (this.section === 'prototype') this.viewer.paused = true; }, 850);
  }

  openMedia(key, item) {
    const m = item ? { title: item.title, video: item.type === 'video' ? item.src : null, image: item.type === 'image' ? item.src : null, poster: item.poster } : MEDIA[key];
    const box = this.el.modal;
    box.querySelector('.h-title').textContent = m.title;
    const body = box.querySelector('.modal-body');
    if (m.video) body.innerHTML = `<video src="${m.video}" ${m.poster ? `poster="${m.poster}"` : ''} controls autoplay playsinline></video>`;
    else if (m.image) body.innerHTML = `<img src="${m.image}" alt="${m.title}">`;
    else body.innerHTML = `<div class="empty"><p>El registro del prototipo físico para esta sección estará disponible próximamente.</p></div>`;
    this.show(box, true);
  }

  closeModal() {
    const box = this.el.modal;
    box.querySelector('video')?.pause();
    this.show(box, false);
  }

  bindPicking() {
    const c = this.viewer.canvas;
    const ray = new THREE.Raycaster();
    ray.firstHitOnly = true;
    const ndc = new THREE.Vector2();
    let down = null;
    c.addEventListener('pointerdown', e => { const act = this.demos.find(d => d.active); if (act) { act.stop(); return; } down = { x: e.clientX, y: e.clientY, t: performance.now() }; if (this.viewer.flight && this.viewer.controls.enabled === false && this.section !== 'intro') this.viewer.stopFlight(); });
    c.addEventListener('pointerup', e => {
      if (!down) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      const dt = performance.now() - down.t;
      down = null;
      if (moved > 8 || dt > 450) return;
      if (this.section !== 'explore') return;
      ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
      ray.setFromCamera(ndc, this.viewer.camera);
      const hit = ray.intersectObjects(this.stage.pickable(), false)[0];
      if (hit?.object.userData.part) this.selectPart(hit.object.userData.part);
      else if (this.selected) this.deselect(true);
    });
    let last = 0;
    c.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || this.section !== 'explore') return;
      const now = performance.now();
      if (now - last < 90) return;
      last = now;
      ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
      ray.setFromCamera(ndc, this.viewer.camera);
      const hit = ray.intersectObjects(this.stage.pickable(), false)[0];
      c.style.cursor = hit ? 'pointer' : 'grab';
    });
  }

  bindIdle() {
    if (!this.kiosk) return;
    const reset = () => {
      clearTimeout(this._idle);
      this._idle = setTimeout(() => { if (this.demos.some(d => d.active)) return reset(); this.demos.forEach(d => d.hideEnd()); if (this.section !== 'intro') this.go('intro'); }, this.idleSeconds * 1000);
    };
    ['pointerdown', 'pointermove', 'wheel', 'keydown'].forEach(ev => addEventListener(ev, reset, { passive: true }));
    let armed = false;
    addEventListener('pointerdown', () => {
      if (armed) return; armed = true;
      this.fullscreen(true);
      navigator.wakeLock?.request('screen').catch(() => {});
    }, { once: false });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').catch(() => {}); });
    addEventListener('contextmenu', e => e.preventDefault());
    reset();
  }
}
