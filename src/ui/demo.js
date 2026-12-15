import { Runner, setTimeScale } from '../core/tween.js';
import { DEMO_CAPTIONS, CREDITS, INTRO } from '../config/content.js';
import { ICON } from './icons.js';

const SPEEDS = [0.5, 1, 1.5, 2];

export class Demo {
  constructor(app, opts = {}) {
    this.app = app;
    this.opts = { again: 'Repetir demostración', exit: 'Salir de la demostración', ...opts };
    this.run = null;
    this.speed = 1;
    this.paused = false;
    this.index = 0;
    this.build();
  }

  build() {
    const bar = document.createElement('div');
    bar.className = 'demobar hidden';
    bar.innerHTML = `
      <button class="icon-btn on" data-d="toggle" aria-label="Pausa">${ICON.pause}</button>
      <div class="demo-info"><div class="demo-step"></div><div class="demo-title"></div><div class="progress"><i></i></div></div>
      <div class="speed" role="group" aria-label="Velocidad">${SPEEDS.map(s => `<button data-s="${s}" class="${s === 1 ? 'on' : ''}">${String(s).replace('.', ',')}×</button>`).join('')}</div>
      <button class="icon-btn" data-d="stop" aria-label="${this.opts.exit}">${ICON.close}</button>`;
    bar.querySelector('[data-d="toggle"]').addEventListener('click', () => this.togglePause());
    bar.querySelector('[data-d="stop"]').addEventListener('click', () => this.stop());
    bar.querySelectorAll('[data-s]').forEach(b => b.addEventListener('click', () => this.setSpeed(+b.dataset.s)));
    this.bar = bar;

    const end = document.createElement('section');
    end.className = 'endcard hidden';
    const links = [CREDITS.linkedin && `<a href="${CREDITS.linkedin}" target="_blank" rel="noopener">LinkedIn</a>`, CREDITS.instagram && `<a href="${CREDITS.instagram}" target="_blank" rel="noopener">Instagram</a>`].filter(Boolean).join('');
    end.innerHTML = `
      <div class="endcard-box">
        <img src="/img/logo-mark.png" alt="FRAGA" class="endcard-logo" />
        <h2 class="h-display">${INTRO.title}</h2>
        <p class="body">${CREDITS.product}</p>
        <div class="endcard-dev">
          <div class="eyebrow">${CREDITS.role}</div>
          <div class="dev-name">${CREDITS.dev}</div>
          <p class="body">${CREDITS.note}</p>
          <div class="dev-links">${links}</div>
        </div>
        <div class="endcard-actions">
          <button class="btn primary" data-e="again">${ICON.replay}<span>${this.opts.again}</span></button>
          <button class="btn" data-e="explore">${ICON.arrow}<span>Explorar FRAGA</span></button>
        </div>
      </div>`;
    end.querySelector('[data-e="again"]').addEventListener('click', () => this.start());
    end.querySelector('[data-e="explore"]').addEventListener('click', () => { this.hideEnd(); this.app.go('explore'); });
    this.end = end;
    this.app.ui.append(bar, end);
  }

  get active() { return !!this.run?.alive; }

  steps() {
    if (this.opts.script) return this.opts.script(this);
    const A = this.app, S = this.app.stage;
    const w = s => this.run.wait(s);
    const act = (name, arg) => A.actions[name](A.run, arg);
    const orbit = async s => { A.viewer.controls.autoRotate = true; await w(s); A.viewer.controls.autoRotate = false; };
    const toggle = async (part, name, times = 2) => {
      await A.selectPart(part);
      for (let i = 0; i < times && this.alive(); i++) {
        await w(2.2);
        if (!this.alive()) return;
        await act(name, false);
        if (i < times - 1) { await w(0.8); if (this.alive()) await act(name, true); }
      }
      await w(0.6);
    };
    return [
      ['FRAGA', async () => { A.go('explore'); A.caption(...DEMO_CAPTIONS.intro); await orbit(9); }],
      ['Tapa de la tolva', () => toggle('tapa', 'tapa', 2)],
      ['Carga de pellets', async () => { A.go('usage', 'carga'); await A.current; await w(1.5); }],
      ['Regulador de pellets', async () => { await A.selectPart('regulador'); await w(0.6); if (this.alive()) await act('regulador'); await w(0.8); }],
      ['Alimentación', async () => { A.go('func', 'alimentacion'); await w(9); }],
      ['Regulación', async () => { A.go('func', 'regulacion'); await w(15); }],
      ['Combustión', async () => { A.go('func', 'combustion'); await w(9); }],
      ['Llama y calor', async () => { A.go('func', 'llama'); await w(10); }],
      ['Cenicero', () => toggle('cenicero', 'cenicero', 2)],
      ['Sombrero superior', () => toggle('techo', 'techo', 2)],
      ['Varillas de protección', () => toggle('varillas', 'varillas', 2)],
      ['Tubo vitrocerámico', () => toggle('vidrio', 'vidrio', 1)],
      ['Traslado', async () => { A.go('usage', 'traslado'); await A.current; await w(1); }],
      ['Ruedas', async () => { await A.selectPart('ruedasGiro'); await w(0.4); if (this.alive()) await act('ruedas'); await w(0.6); }],
      ['Vista explotada', async () => {
        A.go('explore', 'explode');
        A.caption(...DEMO_CAPTIONS.explode);
        await w(3.4);
        await orbit(7);
        if (!this.alive()) return;
        await A.animateExplode(0, 3.2);
        await w(1.2);
        if (!this.alive()) return;
        await A.animateExplode(1, 3.2);
        await orbit(5);
        if (!this.alive()) return;
        await A.animateExplode(0, 3.2);
        await w(1);
      }],
      ['Ensamble', async () => {
        for (let i = 0; i < 6 && this.alive(); i++) { A.go('assembly', i); await A.current; await w(1.4); }
      }],
    ];
  }

  alive() { return this.run?.alive; }

  async start(from = 0) {
    this.app.demos?.forEach(d => d !== this && d.stop(false));
    this.stop(false);
    this.hideEnd();
    const run = new Runner();
    this.run = run;
    document.body.classList.add('demo');
    document.body.classList.remove('clean');
    this.bar.classList.remove('hidden');
    this.setSpeed(this.speed);
    this.setPaused(false);
    const steps = this.steps();
    for (let i = from; i < steps.length; i++) {
      if (!run.alive) return;
      this.index = i;
      this.bar.querySelector('.demo-step').textContent = `${String(i + 1).padStart(2, '0')} / ${String(steps.length).padStart(2, '0')}`;
      this.bar.querySelector('.demo-title').textContent = steps[i][0];
      this.bar.querySelector('.progress i').style.width = `${((i + 1) / steps.length) * 100}%`;
      await steps[i][1]();
    }
    if (!run.alive) return;
    this.opts.cleanup?.(this);
    this.app.go('explore');
    this.app.viewer.controls.autoRotate = true;
    this.finish();
  }

  finish() {
    this.run?.cancel();
    this.reset();
    this.app.viewer.controls.autoRotate = true;
    this.end.classList.remove('hidden');
  }

  hideEnd() {
    this.end.classList.add('hidden');
    this.app.viewer.controls.autoRotate = false;
  }

  reset() {
    this.opts.cleanup?.(this);
    setTimeScale(1);
    document.body.classList.remove('demo');
    this.bar.classList.add('hidden');
    this.app.viewer.controls.autoRotateSpeed = 0.55;
  }

  stop(goExplore = true) {
    const was = this.active;
    this.run?.cancel();
    this.run = null;
    this.reset();
    if (was && goExplore) this.app.go('explore');
  }

  setSpeed(s) {
    this.speed = s;
    this.bar.querySelectorAll('[data-s]').forEach(b => b.classList.toggle('on', +b.dataset.s === s));
    if (!this.paused) setTimeScale(s);
    this.app.viewer.controls.autoRotateSpeed = 0.9 * s;
  }

  setPaused(p) {
    this.paused = p;
    setTimeScale(p ? 0 : this.speed);
    const b = this.bar.querySelector('[data-d="toggle"]');
    b.innerHTML = p ? ICON.play : ICON.pause;
    b.setAttribute('aria-label', p ? 'Reanudar' : 'Pausa');
    this.app.viewer.controls.autoRotateSpeed = p ? 0 : 0.9 * this.speed;
  }

  togglePause() { this.setPaused(!this.paused); }
}
