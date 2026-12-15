import * as THREE from 'three';
import { REGULATOR, WHEELS } from '../config/parts.js';
import { ease, lerp } from './tween.js';

const Z = new THREE.Vector3(0, 0, 1);
const Y = new THREE.Vector3(0, 1, 0);
const D2R = Math.PI / 180;

export const LID_ANGLE = -104;
export const BAYONET = 30;
const OUT = 0.42;

export function createActions(stage) {
  const P = id => stage.part(id);
  const state = { tapa: 0, cenicero: 0, techo: 0, varillas: 0, vidrio: 0, reg: 0 };
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();

  const setLid = k => { state.tapa = k; P('tapa').rot.setFromAxisAngle(Z, LID_ANGLE * D2R * k); P('tapa').apply(); };

  const regA = new THREE.Vector3(...REGULATOR.axis).normalize();
  const regClosed = new THREE.Vector3(...REGULATOR.closed);
  const setReg = (k, out = 0) => {
    state.reg = k;
    P('regulador').anim.copy(regClosed).multiplyScalar(k).addScaledVector(regA, -out);
    P('regulador').apply();
  };

  const setCenicero = (rot, down, out) => {
    const c = P('cenicero');
    c.rot.setFromAxisAngle(Y, -BAYONET * D2R * rot);
    c.anim.set(-out, -down, 0);
    c.apply();
  };

  const wheelRoll = (angle) => {
    for (const k of ['big', 'small']) {
      const w = WHEELS[k];
      const r = k === 'big' ? 0.0625 : 0.0375;
      for (const oid of w.meshes) {
        const m = stage.model.byOid.get(oid);
        const wr = m.parent;
        wr.userData.rot.setFromAxisAngle(Z, angle / r);
      }
    }
    P('ruedasFreno').apply(); P('ruedasGiro').apply();
  };

  const swivelGroups = (() => {
    const g = { 1: [], '-1': [] };
    const small = P('ruedasGiro');
    for (const w of small.wrappers) {
      const oid = w.children[0]?.userData.oid;
      if ([175, 176, 204, 205].includes(oid) || (oid >= 119 && oid <= 137)) continue;
      g[w.userData.center.z > 0 ? 1 : '-1'].push(w);
    }
    return g;
  })();
  const swivel = deg => {
    for (const s of [1, -1]) {
      const pivot = new THREE.Vector3(WHEELS.small.center[0], 0, s * 0.0529);
      q.setFromAxisAngle(Y, deg * D2R);
      for (const w of swivelGroups[s]) {
        const c = w.userData.center;
        v.copy(c).sub(pivot); v.y = 0; v.applyQuaternion(q).add(pivot); v.y = c.y;
        w.userData.anim.copy(v).sub(c);
        w.userData.rot.copy(q);
      }
    }
    P('ruedasGiro').apply();
  };

  const A = {
    state,
    setLid, setReg, setCenicero, wheelRoll, swivel,

    async tapa(run, open = state.tapa < 0.5) {
      stage.pellets.pile.visible = true;
      stage.pellets.setFill(1);
      const from = state.tapa, to = open ? 1 : 0;
      await run.tween({ duration: 1.5, ease: ease.inOut, onUpdate: k => setLid(lerp(from, to, k)) });
      if (!open) stage.pellets.pile.visible = false;
      return open;
    },

    async regulador(run) {
      const from = state.reg;
      await run.tween({ duration: 0.8, onUpdate: k => setReg(lerp(from, 1, k)) });
      await run.wait(0.5);
      await run.tween({ duration: 1.8, onUpdate: k => setReg(1, REGULATOR.out * k) });
      await run.wait(0.9);
      await run.tween({ duration: 1.8, onUpdate: k => setReg(1, REGULATOR.out * (1 - k)) });
      await run.wait(0.5);
      await run.tween({ duration: 0.8, onUpdate: k => setReg(1 - k) });
    },

    async cenicero(run, out = state.cenicero < 0.5) {
      const c = P('cenicero');
      const show = k => { setCenicero(1, 0.034 - 0.11 * k, OUT); c.rot.multiply(q.setFromAxisAngle(Z, 0.55 * k)); c.apply(); };
      if (out) {
        await run.tween({ duration: 0.9, onUpdate: k => setCenicero(k, 0, 0) });
        await run.tween({ duration: 0.7, onUpdate: k => setCenicero(1, 0.034 * k, 0) });
        await run.tween({ duration: 1.6, onUpdate: k => setCenicero(1, 0.034, OUT * k) });
        await run.tween({ duration: 0.9, ease: ease.inOut, onUpdate: show });
        state.cenicero = 1;
      } else {
        await run.tween({ duration: 0.9, onUpdate: k => show(1 - k) });
        await run.tween({ duration: 1.6, onUpdate: k => setCenicero(1, 0.034, OUT * (1 - k)) });
        await run.tween({ duration: 0.7, onUpdate: k => setCenicero(1, 0.034 * (1 - k), 0) });
        await run.tween({ duration: 0.9, onUpdate: k => setCenicero(1 - k, 0, 0) });
        state.cenicero = 0;
      }
      return out;
    },

    async techo(run, up = state.techo < 0.5) {
      const t = P('techo'), s = P('tornillos');
      if (up) {
        await run.tween({ duration: 1.2, onUpdate: k => { s.anim.set(0, 0.06 * k, 0); s.wrappers.forEach(w => w.userData.rot.setFromAxisAngle(Y, -k * 12)); s.apply(); } });
        await run.tween({ duration: 1.4, onUpdate: k => { t.anim.set(0, 0.16 * k, 0); s.anim.set(0, 0.06 + 0.16 * k, 0); t.apply(); s.apply(); } });
        state.techo = 1;
      } else {
        await run.tween({ duration: 1.4, onUpdate: k => { t.anim.set(0, 0.16 * (1 - k), 0); s.anim.set(0, 0.06 + 0.16 * (1 - k), 0); t.apply(); s.apply(); } });
        await run.tween({ duration: 1.2, onUpdate: k => { s.anim.set(0, 0.06 * (1 - k), 0); s.wrappers.forEach(w => w.userData.rot.setFromAxisAngle(Y, -(1 - k) * 12)); s.apply(); } });
        state.techo = 0;
      }
      return up;
    },

    async varillas(run, open = state.varillas < 0.5) {
      const p = P('varillas');
      const axis = stage.model.axis;
      const from = state.varillas, to = open ? 1 : 0;
      await run.tween({
        duration: 1.6, onUpdate: k => {
          const kk = lerp(from, to, k);
          state.varillas = kk;
          p.wrappers.forEach((w, i) => {
            const c = w.userData.center; const dx = c.x - axis.x, dz = c.z - axis.z, l = Math.hypot(dx, dz);
            const stg = Math.min(1, Math.max(0, kk * 1.4 - (i / 10) * 0.4));
            w.userData.anim.set((dx / l) * 0.11 * stg, 0.0 * stg, (dz / l) * 0.11 * stg);
          });
          ['techo', 'tornillos', 'soporte', 'prisioneros'].forEach(id => { P(id).anim.set(0, 0.32 * Math.min(1, kk * 1.6), 0); P(id).apply(); });
          p.apply();
        },
      });
      return open;
    },

    async vidrio(run, up = state.vidrio < 0.5) {
      const top = ['techo', 'tornillos', 'soporte', 'prisioneros'];
      const g = P('vidrio');
      if (up) {
        await run.tween({ duration: 1.2, onUpdate: k => top.forEach(id => { P(id).anim.set(0, 0.5 * k, 0); P(id).apply(); }) });
        await run.tween({ duration: 1.8, onUpdate: k => { g.anim.set(0, 0.36 * k, 0); g.apply(); } });
        state.vidrio = 1;
      } else {
        await run.tween({ duration: 1.8, onUpdate: k => { g.anim.set(0, 0.36 * (1 - k), 0); g.apply(); } });
        await run.tween({ duration: 1.2, onUpdate: k => top.forEach(id => { P(id).anim.set(0, 0.5 * (1 - k), 0); P(id).apply(); }) });
        state.vidrio = 0;
      }
      return up;
    },

    async traslado(run) {
      const root = stage.model.root;
      const go = async (from, to, dur) => run.tween({ duration: dur, ease: ease.inOutSine, onUpdate: k => { const x = lerp(from, to, k); root.position.x = x; wheelRoll(-x); } });
      await go(0, -0.55, 2.4);
      await run.wait(0.4);
      await go(-0.55, 0, 2.4);
    },

    async inclinacion(run) {
      const root = stage.model.root;
      const ax = new THREE.Vector3(WHEELS.big.center[0], WHEELS.big.center[1], 0);
      const tilt = k => {
        const a = -11 * D2R * k;
        root.quaternion.setFromAxisAngle(Z, a);
        v.copy(ax).applyAxisAngle(Z, a);
        root.position.copy(ax).sub(v);
      };
      await run.tween({ duration: 1.6, ease: ease.inOut, onUpdate: tilt });
      await run.wait(1.0);
      await run.tween({ duration: 1.6, ease: ease.inOut, onUpdate: k => tilt(1 - k) });
    },

    async ruedas(run) {
      await run.tween({ duration: 1.2, onUpdate: k => swivel(60 * k) });
      await run.tween({ duration: 2.0, onUpdate: k => swivel(60 - 120 * k) });
      await run.tween({ duration: 1.2, onUpdate: k => swivel(-60 * (1 - k)) });
    },

    async carga(run) {
      const pl = stage.pellets;
      pl.pile.visible = true;
      pl.setFill(0.3);
      if (state.tapa < 1) await A.tapa(run, true);
      pl.fall.visible = true;
      const t0 = stage.viewer.time;
      const stop = stage.viewer.onFrame(t => pl.updateFall(t - t0, 0.94, pl.surfaceAt(pl.pile.count / pl.pile.userData.total)));
      await run.tween({ duration: 5.5, ease: ease.inOutSine, onUpdate: k => pl.setFill(0.3 + 0.7 * k) });
      stop();
      pl.fall.visible = false;
      await run.wait(0.6);
    },

    async encendido(run) {
      const fl = stage.flame;
      fl.setIntensity(0);
      setCenicero(1, 0.034, OUT);
      state.cenicero = 1;
      await run.wait(0.4);
      await run.tween({ duration: 1.8, onUpdate: k => setCenicero(1, 0.034, OUT * (1 - k)) });
      await run.tween({ duration: 0.8, onUpdate: k => setCenicero(1, 0.034 * (1 - k), 0) });
      await run.tween({ duration: 0.9, onUpdate: k => setCenicero(1 - k, 0, 0) });
      state.cenicero = 0;
      await run.wait(0.4);
      await run.tween({ duration: 4.5, ease: ease.inOutSine, onUpdate: k => fl.setIntensity(k) });
    },

    async desmontaje(run) {
      const seq = [['tornillos', 0.2], ['techo', 0.3], ['prisioneros', 0.36], ['soporte', 0.36], ['varillas', 0.46], ['vidrio', 0.62]];
      for (const [id, h] of seq) await run.tween({ duration: 0.9, onUpdate: k => { P(id).anim.set(0, h * k, 0); P(id).apply(); } });
      await run.wait(1.0);
      for (const [id, h] of seq.slice().reverse()) await run.tween({ duration: 0.8, onUpdate: k => { P(id).anim.set(0, h * (1 - k), 0); P(id).apply(); } });
    },

    resetStates() {
      Object.keys(state).forEach(k => { state[k] = 0; });
      stage.flame.setIntensity(1);
      stage.pellets.fall.visible = false;
    },
  };
  return A;
}
