// A bike with turning wheels, cranks and handlebars, and a rider whose feet stay on the pedals and hands on the grips.
import * as THREE from 'three';
const col = c => new THREE.Color(c), Y = .39, F = .54, B = -.54, bbY = .33, bbZ = -.08, CR = .17;
const tube = (x0, y0, z0, x1, y1, z1, r) => { const a = new THREE.Vector3(x0, y0, z0), b = new THREE.Vector3(x1, y1, z1), d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), 8, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); };
let GEO = null;
export function makeBike(merged) {
  if (!GEO) { const W = () => col('#ffffff'), K = () => col('#1c1f21'), M = () => col('#b9bec2'), st = [.86, -.24];
    const wheel = merged([[new THREE.TorusGeometry(.335, .021, 8, 32).rotateY(Math.PI / 2), K], [new THREE.TorusGeometry(.308, .009, 5, 28).rotateY(Math.PI / 2), M], [new THREE.CylinderGeometry(.025, .025, .09, 8).rotateZ(Math.PI / 2), M], ...Array.from({ length: 9 }, (_, k) => { const a = k * Math.PI / 9; return [tube(.012 * (k % 2 ? 1 : -1), -Math.cos(a) * .305, -Math.sin(a) * .305, -.012 * (k % 2 ? 1 : -1), Math.cos(a) * .305, Math.sin(a) * .305, .0028), M]; })]);
    const guard = (z, a) => [new THREE.TorusGeometry(.375, .014, 5, 18, 2.1).rotateZ(a).scale(1, 1, 2.2).rotateY(-Math.PI / 2).translate(0, Y, z), K];
    const frame = merged([guard(B, .55), [tube(0, bbY, bbZ, 0, st[0], st[1], .019), W], [tube(0, bbY, bbZ, 0, .66, .4, .022), W], [tube(0, .8, -.22, 0, .8, .37, .019), W], [tube(0, .64, .405, 0, .92, .345, .024), W],
      ...[-1, 1].flatMap(x => [[tube(x * .045, bbY, bbZ, x * .05, Y, B, .011), W], [tube(x * .03, .78, -.21, x * .05, Y, B, .010), W]]), [new THREE.BoxGeometry(.018, .07, .46).rotateX(.12).translate(.075, .375, -.32), K],
      [new THREE.BoxGeometry(.13, .012, .36).translate(0, .8, -.6), K], ...[-1, 1].map(x => [tube(x * .06, .8, -.72, x * .05, Y, B, .006), K]), [new THREE.BoxGeometry(.07, .045, .025).translate(0, .73, -.8), () => col('#c22a22')],
      [tube(0, st[0], st[1], 0, .95, -.268, .013), M], [new THREE.SphereGeometry(.1, 14, 8).scale(.95, .38, 1.35).translate(0, .975, -.29), K]]);
    const steer = merged([guard(F, .75), ...[-1, 1].map(x => [tube(x * .035, .65, .40, x * .05, Y, F, .014), W]), [tube(0, .86, .345, 0, 1.04, .315, .013), M], [tube(-.2, 1.07, .27, .2, 1.07, .27, .012), M], ...[-1, 1].flatMap(x => [[tube(x * .2, 1.07, .27, x * .27, 1.05, .12, .012), M], [tube(x * .26, 1.053, .15, x * .28, 1.045, .03, .02), K]]),
      [new THREE.BoxGeometry(.32, .2, .23).translate(0, .88, .58), () => col('#b9935c')], [new THREE.BoxGeometry(.28, .02, .19).translate(0, .981, .58), () => col('#6e5230')], [new THREE.SphereGeometry(.03, 8, 6).translate(0, .72, .47), () => col('#fff6d8')], [new THREE.SphereGeometry(.028, 10, 6).scale(1, .7, 1).translate(.13, 1.09, .27), M]]);
    const crank = merged([[new THREE.CylinderGeometry(.085, .085, .01, 20).rotateZ(Math.PI / 2).translate(.06, 0, 0), M], ...[-1, 1].map(x => [tube(x * .085, 0, 0, x * .09, -x * CR, 0, .012), M])]);
    const pedal = merged([[new THREE.BoxGeometry(.095, .022, .085), K]]); GEO = { wheel, frame, steer, crank, pedal }; }
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), part = new THREE.MeshLambertMaterial({ vertexColors: true }), g = new THREE.Group(), M = (ge, m) => { const o = new THREE.Mesh(ge, m); o.castShadow = true; return o; };
  const wb = M(GEO.wheel, part), wf = M(GEO.wheel, part), fr = M(GEO.frame, mat), pivot = new THREE.Group(), st = M(GEO.steer, mat), ck = M(GEO.crank, part), pl = M(GEO.pedal, part), pr = M(GEO.pedal, part);
  wb.position.set(0, Y, B); pivot.position.set(0, .64, .405); pivot.rotation.x = -.21; const inner = new THREE.Group(); inner.rotation.x = .21; const turn = new THREE.Group(); inner.position.set(0, 0, 0); st.position.set(0, -.64, -.405); wf.position.set(0, Y - .64, F - .405); inner.add(st, wf); turn.add(inner); pivot.add(turn); ck.position.set(0, bbY, bbZ); g.add(wb, fr, pivot, ck, pl, pr);
  const Bk = { g, mat, a: Math.random() * 6, steer: 0, roll: 0, lean: 0,
    update(dt, v, pedalling, turnRate) { Bk.roll += v * dt / .356; wb.rotation.x = wf.rotation.x = Bk.roll; const cad = pedalling ? Math.min(8.8, 2.6 + Math.abs(v) * .42) : 0; Bk.cad = (Bk.cad || 0) + (cad - (Bk.cad || 0)) * Math.min(1, dt * 5); Bk.a += Bk.cad * dt;
      ck.rotation.x = Bk.a; const p = Bk.foot(1), q = Bk.foot(-1); pl.position.set(.14, p[0], p[1]); pr.position.set(-.14, q[0], q[1]); const s = Math.max(-.5, Math.min(.5, turnRate * 1.3 / Math.max(2.5, Math.abs(v)))); Bk.steer += (-s - Bk.steer) * Math.min(1, dt * 8); turn.rotation.y = Bk.steer; const L = Math.max(-.36, Math.min(.36, Math.atan(turnRate * Math.min(5, Math.abs(v)) / 9.8))); Bk.lean += (L - Bk.lean) * Math.min(1, dt * 5); },
    foot: s => [bbY - s * Math.cos(Bk.a) * CR, bbZ - s * Math.sin(Bk.a) * CR], turn };
  return Bk;
}
const v = () => new THREE.Vector3(), H = v(), T = v(), P = v(), K2 = v(), D = v(), Q = v(), W = v(), FW = v(), UP = v(), RT = v();
// bend a two-part limb so that its end lands on a target, with the joint pointing towards the pole
function limb(c, a, b, e, target, pole, end) {
  const A = c.bone(a), Bn = c.bone(b), E = c.bone(e); if (!A || !Bn || !E) return; A.updateWorldMatrix(true, true); H.setFromMatrixPosition(A.matrixWorld); K2.setFromMatrixPosition(Bn.matrixWorld); Q.setFromMatrixPosition(E.matrixWorld); const l1 = H.distanceTo(K2), l2 = K2.distanceTo(Q);
  D.copy(target).sub(H); const d = Math.min(D.length(), (l1 + l2) * .995); D.normalize(); const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); P.copy(pole).addScaledVector(D, -pole.dot(D)).normalize(); W.copy(H).addScaledVector(D, x).addScaledVector(P, h); // the knee or elbow
  c.aim(a, b, T.copy(W).sub(H)); K2.setFromMatrixPosition(Bn.matrixWorld); c.aim(b, e, T.copy(target).sub(K2)); if (end) c.aim(e, end[0], end[1]);
}
const TO = v(), PO = v(), M4 = new THREE.Matrix4();
export function rideBike(c, Bk) { // c: a character standing in the same group as the bike
  const g = Bk.g; g.updateWorldMatrix(true, true); const W2 = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(g.matrixWorld);
  FW.set(0, 0, 1).transformDirection(g.matrixWorld); UP.set(0, 1, 0).transformDirection(g.matrixWorld); RT.set(1, 0, 0).transformDirection(g.matrixWorld);
  c.group.updateWorldMatrix(true, true); c.aim('Bip01_Spine', 'Bip01_Spine2', TO.copy(UP).multiplyScalar(.93).addScaledVector(FW, .36)); // lean towards the bars
  { const a = c.bone('upperlegl'), b = c.bone('upperlegr'); a.updateWorldMatrix(true, false); b.updateWorldMatrix(true, false); H.setFromMatrixPosition(a.matrixWorld); K2.setFromMatrixPosition(b.matrixWorld); H.add(K2).multiplyScalar(.5); const want = W2(0, 1.03, -.34); D.copy(want).sub(H); const pr = c.root.parent; M4.copy(pr.matrixWorld).invert(); H.applyMatrix4(M4); want.applyMatrix4(M4); c.root.position.add(want.sub(H)); c.root.updateWorldMatrix(true, true); }
  for (const [s, k] of [['l', 1], ['r', -1]]) { const f = Bk.foot(k), down = -Math.sin(Bk.a) * k; limb(c, 'upperleg' + s, 'lowerleg' + s, 'foot' + s, W2(k * .125, f[0] + .105, f[1] - .115), PO.copy(FW).addScaledVector(RT, k * .12).addScaledVector(UP, .2).normalize(), ['Bip01_' + (s === 'l' ? 'L' : 'R') + '_Toe0', TO.copy(FW).addScaledVector(UP, -.42 - .12 * down).clone()]); }
  c.aim('Bip01_Neck', 'head', TO.copy(UP).multiplyScalar(.95).addScaledVector(FW, .18));
  const cs = Math.cos(Bk.steer), sn = Math.sin(Bk.steer);
  for (const [s, k] of [['l', 1], ['r', -1]]) { const x = k * .27, z = .06 - .33; limb(c, 'upperarm' + s, 'lowerarm' + s, 'wrist' + s, W2(x * cs + z * sn, 1.095, .33 - x * sn + z * cs), PO.copy(RT).multiplyScalar(k * .8).addScaledVector(UP, -.7).addScaledVector(FW, -.25).normalize()); }
}

// ---------- swimming: front crawl when you move, treading water when you stop. k: 0 upright .. 1 flat in the water
const ST = new WeakMap();
export function swimPose(c, z, dt) { const s = ST.get(c) || ST.set(c, { k: 0, a: Math.random() * 6 }).get(c); s.k += ((z.air ? 0 : z.k) - s.k) * Math.min(1, dt * 3); s.a += dt * (2.2 + z.v * 1.3); const k = s.k, tilt = k * 1.42 + (z.air ? Math.sin(z.air * Math.PI) * .35 : 0);
  c.root.rotation.x = tilt; c.root.rotation.z = Math.sin(s.a) * .16 * k; c.root.position.set(0, 0, -k * .85); c.group.updateWorldMatrix(true, true); const m = c.root.matrixWorld; UP.set(0, 1, 0).transformDirection(m); FW.set(0, 0, 1).transformDirection(m); RT.set(1, 0, 0).transformDirection(m); // UP: towards the head, FW: out of the chest
  for (const [q, d, ph] of [['l', 1, 0], ['r', -1, Math.PI]]) { const a = s.a + ph, b = Math.cos(a), e = Math.sin(a);
    const crawl = new THREE.Vector3().addScaledVector(UP, b).addScaledVector(FW, e * .95).addScaledVector(RT, d * (.18 + (e < 0 ? .35 : 0))), tread = new THREE.Vector3().addScaledVector(RT, d).addScaledVector(FW, .75 + .35 * Math.sin(s.a * 1.2)).addScaledVector(UP, -.25), up = crawl.multiplyScalar(k).addScaledVector(tread, 1 - k);
    const low = up.clone().normalize().addScaledVector(UP, (e < 0 ? .75 : .1) * k).addScaledVector(FW, (e < 0 ? .5 : 0) * k); c.aim('upperarm' + q, 'lowerarm' + q, up); c.aim('lowerarm' + q, 'wrist' + q, low);
    const f = Math.sin(s.a * 3 + ph), leg = new THREE.Vector3().addScaledVector(UP, -1).addScaledVector(FW, f * .2 * k + (1 - k) * (.45 + .3 * Math.sin(s.a + ph))).addScaledVector(RT, d * (.05 + (1 - k) * .2)); c.aim('upperleg' + q, 'lowerleg' + q, leg); c.aim('lowerleg' + q, 'foot' + q, new THREE.Vector3().addScaledVector(UP, -1).addScaledVector(FW, -.16 + f * .12 * k - (1 - k) * .4)); c.aim('foot' + q, 'Bip01_' + (d > 0 ? 'L' : 'R') + '_Toe0', new THREE.Vector3().addScaledVector(UP, -.9).addScaledVector(FW, .45)); }
  if (k > .3) c.aim('Bip01_Neck', 'head', new THREE.Vector3().addScaledVector(UP, .8).addScaledVector(FW, -.45 * k).addScaledVector(RT, .4 * Math.max(0, Math.sin(s.a)) * k)); }
export const swimEnd = c => { c.root.rotation.set(0, 0, 0); };
