export const ease = {
  linear: t => t,
  inOut: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: t => 1 - Math.pow(1 - t, 3),
  in: t => t * t * t,
  inOutQuint: t => (t < 0.5 ? 16 * t ** 5 : 1 - Math.pow(-2 * t + 2, 5) / 2),
  outBack: t => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2),
  inOutSine: t => -(Math.cos(Math.PI * t) - 1) / 2,
};

const tweens = new Set();
let SCALE = 1;
export const setTimeScale = s => { SCALE = s; };
export const getTimeScale = () => SCALE;

export function updateTweens(dt) {
  dt *= SCALE;
  if (dt <= 0) return;
  for (const tw of tweens) {
    if (tw.delay > 0) { tw.delay -= dt; continue; }
    tw.t = Math.min(1, tw.t + dt / tw.duration);
    tw.onUpdate(tw.ease(tw.t), tw.t);
    if (tw.t >= 1) { tweens.delete(tw); tw.resolve(true); }
  }
}

export function activeTweens() {
  return tweens.size;
}

export class Runner {
  constructor() { this.own = new Set(); this.cancelled = false; }
  tween({ duration = 1, delay = 0, ease: e = ease.inOut, onUpdate }) {
    if (this.cancelled) return Promise.resolve(false);
    return new Promise(resolve => {
      const tw = { duration: Math.max(0.0001, duration), delay, ease: e, onUpdate, t: 0, resolve };
      tw.resolve = v => { this.own.delete(tw); resolve(v); };
      this.own.add(tw);
      tweens.add(tw);
    });
  }
  wait(s) { return this.tween({ duration: s, onUpdate: () => {} }); }
  cancel() {
    this.cancelled = true;
    for (const tw of this.own) { tweens.delete(tw); tw.resolve(false); }
    this.own.clear();
  }
  get alive() { return !this.cancelled; }
}

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
