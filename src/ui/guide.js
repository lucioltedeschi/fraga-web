import * as THREE from 'three';
import { Demo } from './demo.js';
import { REGULATOR } from '../config/parts.js';
import { ease, lerp } from '../core/tween.js';
import { BAYONET } from '../core/actions.js';
import { POSES } from '../core/hands.js';

const D2R = Math.PI / 180;
const OUT = 0.42;
const UP = new THREE.Vector3(0, 1, 0);

export const GUIDE = {
  carga: ['Modo de uso · 1', 'Carga de pellets', 'Se abre la tapa de la tolva y se cargan los pellets. La tolva admite hasta 10 kg.'],
  encendido: ['Modo de uso · 2', 'Encendido', 'Se coloca el cenicero con el activador de fuego encendido. a) Insertar en su alojamiento. b) Elevar hasta el punto de encastre. c) Girar y trabar, de izquierda a derecha.'],
  placa: ['Modo de uso · 3', 'Paso de pellets', 'Se retira la manija que permite el paso de los pellets hacia el quemador y se guarda hasta el apagado.'],
  marcha: ['Modo de uso · 4', 'En funcionamiento', 'Con el paso abierto, los pellets alimentan el quemador de forma continua y la llama se desarrolla a lo largo del tubo vitrocerámico.'],
  cierre: ['Modo de uso · 5', 'Al final de la jornada', 'Para cerrar el ciclo se vuelve a colocar la manija de los pellets y se corta el paso. Luego se retira el cenicero con las cenizas.'],
  apagado: ['Modo de uso · 6', 'Apagado', 'Sin aporte de pellets, la combustión se consume de forma progresiva hasta apagarse.'],
};

function localPoints(part, root) {
  const pts = [];
  const v = new THREE.Vector3();
  root.updateWorldMatrix(true, true);
  for (const m of part.meshes) {
    m.updateWorldMatrix(true, false);
    const p = m.geometry.attributes.position;
    const step = Math.max(1, Math.floor(p.count / 4000));
    for (let i = 0; i < p.count; i += step) {
      v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld);
      pts.push(root.worldToLocal(v.clone()));
    }
  }
  return pts;
}

export function createGuide(app, hands, props) {
  const S = app.stage, A = app.actions, V = app.viewer;
  const P = id => S.part(id);
  const subs = [];
  const geo = {};

  const measure = () => {
    if (geo.ready) return;
    const cen = P('cenicero'), tapa = P('tapa'), reg = P('regulador');
    let pts = localPoints(cen, cen.root);
    let far = pts.reduce((b, p) => (Math.hypot(p.x, p.z) > Math.hypot(b.x, b.z) ? p : b), pts[0]);
    const hd = new THREE.Vector3(far.x, 0, far.z).normalize();
    const near = pts.filter(p => p.distanceTo(far) < 0.03);
    const y = near.reduce((a, p) => a + p.y, 0) / near.length;
    geo.cenGrip = new THREE.Vector3(far.x, y, far.z).addScaledVector(hd, -0.016);
    geo.cenDir = hd;
    geo.cenFloor = Math.min(...pts.filter(p => Math.hypot(p.x, p.z) < 0.03).map(p => p.y));
    pts = localPoints(tapa, tapa.root);
    const minx = pts.reduce((b, p) => (p.x < b.x ? p : b), pts[0]);
    const lip = pts.filter(p => p.x < minx.x + 0.012 && Math.abs(p.z) < 0.03);
    geo.lidGrip = new THREE.Vector3(minx.x + 0.006, Math.min(...lip.map(p => p.y)) - 0.004, 0);
    const ra = new THREE.Vector3(...REGULATOR.axis).normalize();
    pts = localPoints(reg, reg.root);
    const tip = pts.reduce((b, p) => (p.dot(ra) < b.dot(ra) ? p : b), pts[0]);
    const tipNear = pts.filter(p => p.distanceTo(tip) < 0.03);
    const c = tipNear.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / tipNear.length);
    geo.regGrip = c.addScaledVector(ra, 0.012);
    geo.regAxis = ra;
    geo.ready = true;
  };

  const world = (part, local) => { const r = P(part).root; r.updateWorldMatrix(true, false); return local.clone().applyMatrix4(r.matrixWorld); };
  const camDir = () => V.camera.position.clone().sub(V.controls.target).setY(0).normalize();
  const camRight = () => new THREE.Vector3().crossVectors(UP, camDir()).normalize();
  const offscreen = (side, near, drop = 0.55) => near.clone().addScaledVector(camDir(), 0.35).addScaledVector(camRight(), side * 0.22).add(new THREE.Vector3(0, -drop, 0));

  const cleanup = () => {
    subs.splice(0).forEach(f => f());
    hands.hide();
    props.reset();
    const reg = P('regulador'), cen = P('cenicero');
    reg.root.visible = true; cen.root.visible = true;
    S.pellets.flow.visible = false;
    V.controls.enabled = true;
  };

  const script = demo => {
    const run = () => demo.run;
    const alive = () => demo.alive();
    const w = s => run().wait(s);
    const tw = (duration, onUpdate, e = ease.inOut) => run().tween({ duration, onUpdate, ease: e });
    const fly = (v, d = 1.6) => (alive() ? V.flyTo(v, d) : Promise.resolve(false));
    const caption = k => app.caption(...GUIDE[k]);
    const H = (side, spec, o = {}) => {
      if (!alive()) return Promise.resolve(false);
      const empty = !hands.visible && !(hands.get(side).props || []).length;
      return hands.to(run(), side, spec, empty ? { ...o, dur: (o.dur ?? 1) * 0.3 } : o);
    };
    const fl = S.flame;
    let level = 0;
    const flame = (to, dur, e = ease.inOutSine) => { const from = level; return tw(dur, k => { level = lerp(from, to, k); fl.setIntensity(level); }, e); };
    let flowRate = 0;
    const feed = () => {
      const t0 = V.time;
      S.pellets.flow.visible = true;
      subs.push(V.onFrame(t => S.pellets.updateFlow(t - t0, 0.1, flowRate)));
    };
    const setFill = f => { S.pellets.setFill(f); props.pour.surface = S.pellets.surfaceAt(f) + 0.004; };
    let fill = 0.06;
    const lidPose = k => A.setLid(k);
    const reg = (k, out) => A.setReg(k, out);
    const cen = (rot, down, out) => A.setCenicero(rot, down, out);

    const orbit = async (dur, onK) => {
      const start = -62, el = 9, d = V.fitDistance({ d: 3.95 }), T = new THREE.Vector3(0, 0.95, 0);
      await fly({ t: T.toArray(), az: start, el, d: 3.95 }, 1.8);
      if (!alive()) return;
      V.controls.enabled = false;
      await tw(dur, k => {
        const az = (start + 360 * k) * D2R, e = (el + Math.sin(k * Math.PI * 2) * 3) * D2R;
        V.camera.position.set(Math.sin(az) * Math.cos(e), Math.sin(e), Math.cos(az) * Math.cos(e)).multiplyScalar(d).add(T);
        V.camera.lookAt(T);
        V.controls.target.copy(T);
        onK?.(k);
      }, ease.inOutSine);
      V.controls.enabled = true;
      V.controls.update();
    };

    const setup = () => {
      app.go('explore');
      app.labels.setGroupVisible('hotspot', false);
      cleanup();
      measure();
      level = 0; fl.setIntensity(0);
      S.pellets.pile.visible = true;
      fill = 0.06; setFill(fill);
      reg(1, 0);
      cen(0, 0, 0);
      lidPose(0);
      const c = P('cenicero').root;
      c.add(props.ash); props.ash.position.set(0, geo.cenFloor + 0.004, 0); props.ash.visible = false;
    };

    const lidTarget = () => {
      const p = world('tapa', geo.lidGrip);
      const r = P('tapa').root; r.updateWorldMatrix(true, false);
      const q = new THREE.Quaternion().setFromRotationMatrix(r.matrixWorld);
      return { p, dir: new THREE.Vector3(1, 0, 0).applyQuaternion(q).toArray(), palm: new THREE.Vector3(0, 1, 0).applyQuaternion(q).toArray(), anchor: 'lift' };
    };

    const lidHandSpec = k => {
      const p = world('tapa', geo.lidGrip);
      const d0 = new THREE.Vector3(1, 0, 0), d1 = new THREE.Vector3(0.15, 1, 0.05).normalize();
      const n0 = new THREE.Vector3(0, 1, 0), n1 = new THREE.Vector3(1, -0.1, 0).normalize();
      return { p, dir: d0.clone().lerp(d1, k).normalize().toArray(), palm: n0.clone().lerp(n1, k).normalize().toArray(), anchor: 'lift' };
    };
    const lidHand = (dur, a, b) => {
      const h = hands.R, p0 = h.snapshot().pose;
      return tw(dur, k => {
        const kk = lerp(a, b, k);
        lidPose(kk);
        const t = hands.target('R', lidHandSpec(kk));
        h.root.position.copy(t.pos); h.root.quaternion.copy(t.quat);
        h.blendPose(p0, POSES[kk > 0.5 ? 'flat' : 'lift'], Math.min(1, k * 2));
      });
    };
    const bag = props.bag;
    const bagQ = (yaw, tilt) => new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw * D2R, tilt * D2R, 'YZX'));
    const bagGrips = () => {
      bag.updateWorldMatrix(true, false);
      const q = new THREE.Quaternion().setFromRotationMatrix(bag.matrixWorld);
      const ax = v => v.clone().applyQuaternion(q).toArray();
      const { W, H: BH } = bag.userData.size;
      return {
        R: { p: bag.localToWorld(new THREE.Vector3(W * 0.12, BH / 2 - 0.014, 0)), dir: ax(new THREE.Vector3(0, -0.3, -1)), palm: ax(new THREE.Vector3(0, -1, 0.3)), anchor: 'grip' },
        L: { p: bag.localToWorld(new THREE.Vector3(-W * 0.2, -BH / 2 + 0.014, 0)), dir: ax(new THREE.Vector3(0, 0.3, -1)), palm: ax(new THREE.Vector3(0, 1, 0.3)), anchor: 'grip' },
      };
    };

    const cenTarget = () => {
      const r = P('cenicero').root; r.updateWorldMatrix(true, false);
      const p = world('cenicero', geo.cenGrip);
      const h = geo.cenDir.clone().transformDirection(r.matrixWorld).setY(0).normalize();
      const d = h.clone().negate().addScaledVector(UP, -0.38).normalize();
      return { p, dir: d.toArray(), palm: [0.12 * h.x, -1, 0.12 * h.z], anchor: 'pinch' };
    };

    const regTarget = () => {
      const r = P('regulador').root; r.updateWorldMatrix(true, false);
      const q = new THREE.Quaternion().setFromRotationMatrix(r.matrixWorld);
      const n = new THREE.Vector3(geo.regAxis.y * -1, geo.regAxis.x, 0).normalize();
      if (n.y < 0) n.negate();
      return { p: world('regulador', geo.regGrip), dir: [0, 0, -1], palm: n.negate().applyQuaternion(q).toArray(), anchor: 'grip' };
    };

    return [
      ['Carga de pellets', async () => {
        setup();
        caption('carga');
        await fly({ t: [-0.17, 0.98, 0.02], az: -62, el: 20, d: 1.95 }, 2);
        if (!alive()) return;
        const lt = lidTarget();
        hands.place('R', { ...lt, p: offscreen(1, lt.p) }, 'relaxed');
        await H('R', { ...lt, p: lt.p.clone().add(new THREE.Vector3(-0.05, -0.035, 0.02)) }, { dur: 1.3, pose: 'ready', e: ease.out });
        await H('R', lt, { dur: 0.5, pose: 'lift' });
        if (!alive()) return;
        await lidHand(1.7, 0, 1);
        await w(0.2);
        bag.visible = true;
        const yaw = -24;
        bag.quaternion.copy(bagQ(yaw, 0));
        bag.position.copy(offscreen(-1, new THREE.Vector3(-0.42, 0.78, 0.1), 0.35));
        const g0 = bagGrips();
        hands.place('L', { ...g0.L, p: offscreen(-1, g0.L.p) }, 'ready');
        const p0 = bag.position.clone();
        const p1 = new THREE.Vector3(-0.46, 0.86, 0.12);
        const q0 = bag.quaternion.clone();
        const gR = () => bagGrips().R;
        const rTo = H('R', { ...gR(), p: gR().p.clone().add(new THREE.Vector3(0, 0.05, 0.03)) }, { dur: 1.1, pose: 'ready' });
        await H('L', { ...g0.L, p: g0.L.p.clone().add(new THREE.Vector3(0, -0.04, 0.03)) }, { dur: 1.1, pose: 'ready' });
        await rTo;
        H('L', g0.L, { dur: 0.45, pose: 'grip' });
        await H('R', gR(), { dur: 0.45, pose: 'grip' });
        if (!alive()) return;
        hands.attach('R', bag); hands.attach('L', bag);
        await tw(1.4, k => { bag.position.lerpVectors(p0, p1, k); });
        const mouthT = new THREE.Vector3(-0.15, 1.04, 0.0);
        const qPour = bagQ(yaw, -108);
        const mouthL = bag.userData.mouth.clone();
        const pPour = mouthT.clone().sub(mouthL.clone().applyQuaternion(qPour));
        const p1b = bag.position.clone();
        await tw(1.6, k => { bag.quaternion.slerpQuaternions(q0, qPour, k); bag.position.lerpVectors(p1b, pPour, k); });
        if (!alive()) return;
        props.startPour(V.time);
        const qMore = bagQ(yaw, -124);
        const pMore = mouthT.clone().add(new THREE.Vector3(0, -0.02, 0)).sub(mouthL.clone().applyQuaternion(qMore));
        await tw(6, k => {
          props.pour.rate = Math.min(1, k * 6) * (1 - Math.max(0, (k - 0.9) * 10));
          fill = lerp(0.06, 0.92, ease.inOutSine(Math.min(1, k * 1.05)));
          setFill(fill);
          bag.quaternion.slerpQuaternions(qPour, qMore, ease.inOutSine(k));
          bag.position.lerpVectors(pPour, pMore, ease.inOutSine(k));
          bag.position.y += Math.sin(k * 40) * 0.0025;
        }, ease.linear);
        props.stopPour();
        const pB = bag.position.clone(), qB = bag.quaternion.clone();
        await tw(1.5, k => { bag.quaternion.slerpQuaternions(qB, q0, k); bag.position.lerpVectors(pB, p1, k); });
        const pC = bag.position.clone();
        await tw(1.1, k => { bag.position.lerpVectors(pC, offscreen(-1, pC, 0.5), k); }, ease.in);
        hands.detach('R'); hands.detach('L');
        bag.visible = false; hands.L.root.visible = false;
        if (!alive()) return;
        const lt2 = lidHandSpec(1);
        hands.place('R', { ...lt2, p: lt2.p.clone().add(new THREE.Vector3(-0.25, -0.1, 0.25)) }, 'relaxed');
        await H('R', lt2, { dur: 1.1, pose: 'flat' });
        await lidHand(1.6, 1, 0);
        const out = lidTarget();
        await H('R', { ...out, p: offscreen(1, out.p) }, { dur: 1.1, pose: 'relaxed', e: ease.in });
        hands.R.root.visible = false;
        await w(0.4);
      }],

      ['Encendido con algodón', async () => {
        caption('encendido');
        await fly({ t: [-0.24, 0.29, 0.05], az: -50, el: 17, d: 1.5 }, 2);
        if (!alive()) return;
        const ct = cenTarget();
        hands.place('L', { ...ct, p: offscreen(-1, ct.p, 0.3) }, 'relaxed');
        await H('L', { ...ct, p: ct.p.clone().add(new THREE.Vector3(-0.06, 0.04, 0.01)) }, { dur: 1.3, pose: 'ready', e: ease.out });
        await H('L', ct, { dur: 0.45, pose: 'pinch' });
        if (!alive()) return;
        hands.attach('L', P('cenicero').root);
        await tw(1.0, k => cen(k, 0, 0));
        await tw(0.6, k => cen(1, 0.034 * k, 0));
        await tw(1.8, k => cen(1, 0.034, OUT * k));
        if (!alive()) return;
        const croot = P('cenicero').root;
        croot.updateWorldMatrix(true, false);
        const basket = new THREE.Vector3(0, geo.cenFloor + 0.012, 0).applyMatrix4(croot.matrixWorld);
        const cot = props.cotton;
        cot.visible = true; cot.userData.fire.userData.level = 0;
        const pinchSpec = p => {
          const cd = camDir();
          const d = new THREE.Vector3(0, -0.62, 0).addScaledVector(cd, -0.85).normalize();
          return { p, dir: d.toArray(), palm: new THREE.Vector3(0, -1, 0).addScaledVector(cd, 0.6).toArray(), anchor: 'pinch' };
        };
        hands.place('R', pinchSpec(offscreen(1, basket, 0.35)), 'pinch');
        hands.hold('R', cot, { p: new THREE.Vector3(0.027, 0.142, 0.042) });
        await H('R', pinchSpec(basket.clone().add(new THREE.Vector3(0, 0.07, 0))), { dur: 1.4, pose: 'pinch', e: ease.out });
        await H('R', pinchSpec(basket.clone().add(new THREE.Vector3(0, 0.035, 0))), { dur: 0.5 });
        if (!alive()) return;
        hands.release('R', cot, croot);
        await hands.posed(run(), 'R', 'ready', 0.25);
        const c0 = cot.position.clone(), c1 = new THREE.Vector3(0, geo.cenFloor + 0.012, 0);
        tw(0.35, k => cot.position.lerpVectors(c0, c1, k), ease.in);
        await H('R', pinchSpec(basket.clone().add(new THREE.Vector3(0.02, 0.14, 0.05))), { dur: 0.6, pose: 'ready' });
        await H('R', { ...pinchSpec(offscreen(1, basket, 0.35)) }, { dur: 0.9, e: ease.in });
        if (!alive()) return;
        const li = props.lighter;
        li.visible = true; li.userData.fire.userData.level = 0;
        const tipA = new THREE.Vector3(0.0, 0.092, 0.03).add(li.userData.tip);
        const lightSpec = p => {
          const cd = camDir();
          const b = cd.clone().negate().multiplyScalar(0.75).add(new THREE.Vector3(0, -0.62, 0)).normalize();
          const f = new THREE.Vector3(0, 1, 0).addScaledVector(cd, 0.9).normalize();
          f.addScaledVector(b, -f.dot(b)).normalize();
          const Y = f.negate();
          return { p, dir: Y.toArray(), palm: new THREE.Vector3().crossVectors(b, Y).toArray(), anchor: tipA };
        };
        hands.place('R', lightSpec(offscreen(1, basket, 0.25)), 'grip');
        hands.hold('R', li, { p: new THREE.Vector3(0.0, 0.092, 0.03) });
        const toTip = (target, dur) => H('R', lightSpec(target), { dur, pose: 'grip' });
        const cw = () => { croot.updateWorldMatrix(true, false); return cot.getWorldPosition(new THREE.Vector3()); };
        await toTip(cw().add(new THREE.Vector3(-0.03, 0.06, 0.03)), 1.3);
        if (!alive()) return;
        await tw(0.3, k => { li.userData.fire.userData.level = k; });
        await toTip(cw().add(new THREE.Vector3(-0.012, 0.012, 0.01)), 0.7);
        await tw(1.1, k => { cot.userData.fire.userData.level = ease.out(k); });
        await toTip(cw().add(new THREE.Vector3(-0.04, 0.08, 0.04)), 0.6);
        await tw(0.25, k => { li.userData.fire.userData.level = 1 - k; });
        await H('R', lightSpec(offscreen(1, basket, 0.3)), { dur: 0.9, e: ease.in });
        li.visible = false; hands.R.root.visible = false;
        await w(0.5);
        if (!alive()) return;
        await tw(1.8, k => cen(1, 0.034, OUT * (1 - k)));
        await tw(0.7, k => cen(1, 0.034 * (1 - k), 0));
        tw(1.0, k => { cot.userData.fire.userData.level = 1 - k; });
        await tw(1.1, k => cen(1 - k, 0, 0));
        cot.visible = false;
        flame(0.12, 2.2);
        hands.detach('L');
        const ct2 = cenTarget();
        await H('L', { ...ct2, p: ct2.p.clone().add(new THREE.Vector3(-0.08, 0.04, 0.0)) }, { dur: 0.6, pose: 'ready' });
        await H('L', { ...ct2, p: offscreen(-1, ct2.p, 0.3) }, { dur: 0.9, pose: 'relaxed', e: ease.in });
        hands.L.root.visible = false;
        await w(0.8);
      }],

      ['Retiro de la manija de pellets', async () => {
        caption('placa');
        await fly({ t: [-0.28, 0.56, 0.04], az: -42, el: 30, d: 1.5 }, 1.8);
        if (!alive()) return;
        const rt = regTarget();
        hands.place('R', { ...rt, p: offscreen(1, rt.p, 0.4) }, 'relaxed');
        await H('R', { ...rt, p: rt.p.clone().add(new THREE.Vector3(-0.05, 0.05, 0.04)) }, { dur: 1.3, pose: 'ready', e: ease.out });
        await H('R', rt, { dur: 0.45, pose: 'grip' });
        if (!alive()) return;
        hands.attach('R', P('regulador').root);
        feed();
        await tw(2.8, k => {
          reg(1, 0.46 * k);
          flowRate = Math.max(0, Math.min(1, (k - 0.35) * 2.5));
        }, ease.inOut);
        flame(1, 6.5);
        const rp = P('regulador');
        const a0 = rp.anim.clone(), q0 = rp.rot.clone();
        const a1 = a0.clone().add(new THREE.Vector3(-0.18, -0.25, 0.42));
        const q1 = q0.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -0.6));
        await tw(1.4, k => { rp.anim.lerpVectors(a0, a1, k); rp.rot.slerpQuaternions(q0, q1, k); rp.apply(); }, ease.in);
        hands.detach('R');
        rp.root.visible = false; hands.R.root.visible = false;
        geo.regAway = { a: a1, q: q1 };
        await w(2.5);
      }],

      ['Estufa en funcionamiento', async () => {
        caption('marcha');
        const f0 = fill;
        await orbit(17, k => { fill = lerp(f0, f0 - 0.06, k); setFill(fill); });
        await w(0.4);
      }],

      ['Al final de la jornada', async () => {
        caption('cierre');
        await fly({ t: [0, 0.95, 0], az: -45, el: 8, d: 3.6 }, 1.6);
        if (!alive()) return;
        const cd = camDir();
        props.showSign('Modo de uso', 'Al final de la jornada', new THREE.Vector3(0.05, 1.32, 0).addScaledVector(cd, 0.5).toArray());
        await tw(0.7, k => { props.sign.material.opacity = k; });
        await w(2.6);
        await tw(0.6, k => { props.sign.material.opacity = 1 - k; });
        props.sign.visible = false;
        if (!alive()) return;
        await fly({ t: [-0.28, 0.56, 0.04], az: -42, el: 30, d: 1.5 }, 1.8);
        if (!alive()) return;
        const rp = P('regulador');
        rp.root.visible = true;
        rp.rot.identity();
        reg(1, 0.46);
        const aOut = rp.anim.clone(), qOut = rp.rot.clone();
        hands.place('R', regTarget(), 'grip');
        hands.attach('R', rp.root);
        rp.anim.copy(geo.regAway.a); rp.rot.copy(geo.regAway.q); rp.apply();
        await tw(1.5, k => { rp.anim.lerpVectors(geo.regAway.a, aOut, k); rp.rot.slerpQuaternions(geo.regAway.q, qOut, k); rp.apply(); }, ease.out);
        await w(0.2);
        await tw(2.8, k => { reg(1, 0.46 * (1 - k)); flowRate = Math.max(0, Math.min(1, 1 - k * 1.6)); }, ease.inOut);
        S.pellets.flow.visible = false;
        flame(0.55, 9);
        hands.detach('R');
        const rt2 = regTarget();
        await H('R', { ...rt2, p: rt2.p.clone().add(new THREE.Vector3(-0.05, 0.06, 0.04)) }, { dur: 0.5, pose: 'ready' });
        await H('R', { ...rt2, p: offscreen(1, rt2.p, 0.4) }, { dur: 0.9, pose: 'relaxed', e: ease.in });
        hands.R.root.visible = false;
        if (!alive()) return;
        await fly({ t: [-0.24, 0.29, 0.05], az: -50, el: 17, d: 1.5 }, 1.8);
        if (!alive()) return;
        props.ash.visible = true;
        const ct = cenTarget();
        hands.place('L', { ...ct, p: offscreen(-1, ct.p, 0.3) }, 'relaxed');
        await H('L', { ...ct, p: ct.p.clone().add(new THREE.Vector3(-0.06, 0.04, 0.01)) }, { dur: 1.2, pose: 'ready', e: ease.out });
        await H('L', ct, { dur: 0.45, pose: 'pinch' });
        if (!alive()) return;
        hands.attach('L', P('cenicero').root);
        await tw(1.0, k => cen(k, 0, 0));
        await tw(0.6, k => cen(1, 0.034 * k, 0));
        await tw(1.8, k => cen(1, 0.034, OUT * k));
        const c = P('cenicero');
        const tilt = new THREE.Quaternion();
        await tw(1.0, k => { cen(1, 0.034 + 0.05 * k, OUT); c.rot.multiply(tilt.setFromAxisAngle(new THREE.Vector3(0, 0, 1), 0.32 * k)); c.apply(); });
        await w(1.6);
        if (!alive()) return;
        const a0 = c.anim.clone();
        const a1 = a0.clone().add(new THREE.Vector3(-0.2, 0.05, 0.35));
        const q0 = c.rot.clone();
        await tw(1.3, k => { c.anim.lerpVectors(a0, a1, k); c.rot.copy(q0); c.apply(); }, ease.in);
        hands.detach('L');
        c.root.visible = false; hands.L.root.visible = false;
        await w(0.6);
      }],

      ['Apagado', async () => {
        caption('apagado');
        const from = level;
        await orbit(19, k => { level = lerp(from, 0, ease.out(Math.min(1, k * 1.1))); fl.setIntensity(level); });
        fl.setIntensity(0); level = 0;
        await w(1.2);
      }],
    ];
  };

  return new Demo(app, { script, cleanup, again: 'Repetir modo de uso', exit: 'Salir del modo de uso' });
}
