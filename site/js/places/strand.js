// Kungsholms strand west of S:t Eriksbron: reeds and bushes along the bank, the marina's pontoons, park sofas by the gravel walk;
// and Hornsbergs strandpark: the three floating wooden piers with their round ends, the stone edge, the pergola circle. Data from nivaer/strand.py.
export function build(K) {
  const { THREE, scene, D, DK, hAt, merged, col, LOOK, TREES, solid, shore, pip } = K;
  const rnd = n => { const s = Math.sin(n * 91.7 + 1.3) * 43758.5453; return s - Math.floor(s); };
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), S = new THREE.Vector3();
  const inst = (geo, mat, list, cl) => { const by = new Map(); for (const l of list) { const k = Math.floor(l[0] / 160); (by.get(k) || by.set(k, []).get(k)).push(l); } for (const L of by.values()) { const m = new THREE.InstancedMesh(geo, mat, L.length); L.forEach((l, i) => { m.setMatrixAt(i, M4.compose(V.set(l[0], l[2], -l[1]), Q.setFromAxisAngle(UP, l[3]), S.set(l[4], l[5] || l[4], l[4]))); if (cl) m.setColorAt(i, cl(l)); }); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); } };
  const G = () => { const v = [], c = []; const g = { quad(a, b, d, e, k) { for (const q of [a, b, d, a, d, e]) { v.push(...q); c.push(k.r, k.g, k.b); } }, mesh(m, cast = true) { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); b.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); b.computeVertexNormals(); const o = new THREE.Mesh(b, m); o.castShadow = cast; o.receiveShadow = true; scene.add(o); return o; },
    // a plank or beam from (x, y) along (ux, uy)
    beam(x, y, z0, z1, ux, uy, l, w, k) { const P = (a, b, z) => [x + ux * a - uy * b, z, -(y + uy * a + ux * b)], h = l / 2, q = w / 2, A = [P(h, q, z0), P(h, -q, z0), P(-h, -q, z0), P(-h, q, z0)], T = [P(h, q, z1), P(h, -q, z1), P(-h, -q, z1), P(-h, q, z1)]; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.quad(A[j], A[i], T[i], T[j], k); } g.quad(T[3], T[2], T[1], T[0], k); } }; return g; };
  const vm = () => LOOK.detail(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  const wood = s => col('#a08c70').multiplyScalar(.78 + rnd(s) * .4), dark = col('#6b5a45');

  // ---------- the bank: reeds, sallows and tall grass at the water
  const tuft = [], bush = [];
  const bank = (test, step, kb) => { let acc = 0; for (let i = 0; i < shore.length; i++) { const a = shore[i], b = shore[(i + 1) % shore.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .05) continue; const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L; let nx = -uy, ny = ux; if (!pip(shore, (a[0] + b[0]) / 2 + nx * .5, (a[1] + b[1]) / 2 + ny * .5)) { nx = -nx; ny = -ny; }
    for (let t = acc; t < L; t += step) { const x = a[0] + ux * t, y = a[1] + uy * t; if (!test(x, y)) continue; const s = x * 3.1 + y * 1.7, r = rnd(s), thick = rnd(Math.floor(x / 9) + 5); const o = (rnd(s + 1) - .35) * 1.1;
      if (r < .8) tuft.push([x + nx * o, y + ny * o, Math.max(-.05, hAt(x + nx * o, y + ny * o) - .12), r * 30, .8 + rnd(s + 2) * .9, .7 + rnd(s + 3) * .8]); if (thick > 1 - kb && r > .45) bush.push([x + nx * .3, y + ny * .3, Math.max(0, hAt(x + nx * .3, y + ny * .3) - .15), r * 40, .75 + rnd(s + 4) * .7, .8 + rnd(s + 5) * .75]); }
    acc = (acc > L ? acc - L : step - ((L - acc) % step)); } };
  const gang = (D.pont || []).map(p => p[1].slice(2)), clear = (x, y) => !gang.some(g => Math.hypot(g[0] - x, g[1] - y) < 3.5);
  bank((x, y) => x > -10 && x < 566 && y > 520 && clear(x, y), .55, .42);
  inst(TREES.tuft(30, 1.2, .5, 23), new THREE.MeshLambertMaterial({ color: 0x86984e, vertexColors: true, side: THREE.DoubleSide }), tuft);
  { const pm = TREES.leafMaterial(false); pm.color.set('#a3b46a'); inst(TREES.shrub(7), pm, bush); }

  // ---------- pontoons
  { const g = G(), pile = []; for (const [ax, gw] of D.pont || []) for (const [p, w] of [[ax, 2.3], [gw, 1.6]]) for (let i = 0; i < p.length - 2; i += 2) { const L = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]), ux = (p[i + 2] - p[i]) / L, uy = (p[i + 3] - p[i + 1]) / L, land = p === gw;
      for (let t = 0; t < L; t += .9) { const e = Math.min(L, t + .88), z = land ? .55 + .55 * t / L : .55; g.beam(p[i] + ux * (t + e) / 2, p[i + 1] + uy * (t + e) / 2, z - .12, z, ux, uy, e - t, w, wood(t * 3 + p[i])); }
      for (const s of [-1, 1]) if (!land) g.beam(p[i] + ux * L / 2 - uy * s * w / 2, p[i + 1] + uy * L / 2 + ux * s * w / 2, .1, .5, ux, uy, L, .1, dark); if (!land) for (let t = 4; t < L; t += 8) for (const s of [-1, 1]) { pile.push([p[i] + ux * t - uy * s * 10.5, p[i + 1] + uy * t + ux * s * 10.5, -1, 0, 1]); pile.push([p[i] + ux * t - uy * s * .85, p[i + 1] + uy * t + ux * s * .85, .5, 9, 1]); } }
    g.mesh(vm()); const posts = pile.filter(q => q[3] === 0), heads = pile.filter(q => q[3] === 9);
    if (posts.length) inst(new THREE.CylinderGeometry(.07, .08, 2.6, 7).translate(0, 1.3, 0), new THREE.MeshLambertMaterial({ color: 0x5d5042 }), posts);
    if (heads.length) inst(merged([[new THREE.BoxGeometry(.18, .95, .18).translate(0, .47, 0), () => col('#dfe3e2')], [new THREE.BoxGeometry(.2, .12, .2).translate(0, .9, 0), () => col('#2f5f86')]]), new THREE.MeshLambertMaterial({ vertexColors: true }), heads.filter((q, i) => i % 2 === 0)); }

  // ---------- Hornsbergs strandpark: the piers
  const PI = DK.D.filter(d => d.t === 'pont');
  if (PI.length) { const g = G(), ir = G(), iron = col('#3a4044'), seat = col('#b7aea0');
    for (const d of PI) { const a = d.p[0], b = d.p[d.p.length - 1], ux = (b[0] - a[0]) / d.L, uy = (b[1] - a[1]) / d.L, [gl, r, c] = d.hw, P = (l, o) => [a[0] + ux * l - uy * o, a[1] + uy * l + ux * o], zAt = l => { let i = 1; while (i < d.p.length - 1 && d.s[i] < l) i++; const f = Math.max(0, Math.min(1, (l - d.s[i - 1]) / (d.s[i] - d.s[i - 1] || 1))); return d.p[i - 1][2] + (d.p[i][2] - d.p[i - 1][2]) * f; };
      const l0 = d.sea - .8; for (let l = l0; l < gl; l += .16) { const q = P(l + .07, 0); g.beam(q[0], q[1], zAt(l) - .05, zAt(l) + .02, ux, uy, .14, 2.1, wood(l * 7 + a[0])); } // gangway, planks across
      for (const s of [-1, 1]) { for (let l = l0; l < gl; l += 1) { const p = P(l + .5, s * 1.08), z = zAt(l + .5); g.beam(p[0], p[1], z - .3, z + .02, ux, uy, 1.02, .08, dark); } // steel rails with a zigzag, as on the real ones
        const n = 9, st = (gl - l0 - .6) / n; for (let k = 0; k <= n; k++) { const p = P(l0 + .3 + k * st, s * 1.06), z = zAt(l0 + .3 + k * st); ir.beam(p[0], p[1], z, z + 1.05, ux, uy, .04, .04, iron); if (k < n) { const l1 = l0 + .3 + (k + .5) * st, z1 = zAt(l1), m = P(l1, s * 1.06); ir.beam(m[0], m[1], z1 + 1.02, z1 + 1.07, ux, uy, st, .06, iron); ir.beam(m[0], m[1], z1 + .12, z1 + .15, ux, uy, st, .04, iron); const A = P(l0 + .3 + k * st, s * 1.06), B = P(l0 + .3 + (k + 1) * st, s * 1.06); for (const [A_, B_] of [[A, m], [B, m]]) ir.quad([A_[0], zAt(l1) + .14, -A_[1]], [A_[0] + ux * .03, zAt(l1) + .14, -(A_[1] + uy * .03)], [B_[0] + ux * .03, z1 + 1.02, -(B_[1] + uy * .03)], [B_[0], z1 + 1.02, -B_[1]], iron); } } }
      const z = .54; { const q = P(gl - .25, 0); ir.beam(q[0], q[1], z + .02, z + .05, ux, uy, .9, 2.1, col('#9aa3a8')); }
      for (let l = gl; l < c - r + .5; l += .16) { const q = P(l + .07, 0); g.beam(q[0], q[1], z - .05, z + .02, ux, uy, .145, 3.6, wood(l * 5 + a[0])); }
      { const m = (gl + c - r) / 2 + .2, len = c - r - gl + .5; for (const s of [-1, 1]) { const q = P(m, s * 1.8); g.beam(q[0], q[1], -.15, z + .03, ux, uy, len, .12, dark); } }
      { const q = P(gl + 3.6, 1.28); for (let k = 0; k < 6; k++) { const e = P(gl + 3.6, 1.0 + k * .135); g.beam(e[0], e[1], z + .4, z + .46, ux, uy, 5.2, .12, wood(k + a[0])); } g.beam(q[0] , q[1], z, z + .4, ux, uy, 5.1, .7, col('#7d6c55')); const f0 = P(gl + 1, .95), f1 = P(gl + 6.2, .95), f2 = P(gl + 6.2, 1.7), f3 = P(gl + 1, 1.7); } // the long bench
      // the round end: planks like rays, a ring seat in the middle, a curved back along the rim
      const cx = P(c, 0), N = 96, ring = (r0, r1, z0, z1, a0, a1, n, k) => { for (let i = 0; i < n; i++) { const t0 = a0 + (a1 - a0) * i / n, t1 = a0 + (a1 - a0) * (i + 1) / n - .012, X = (R, t, h) => [cx[0] + Math.cos(t) * R, h, -(cx[1] + Math.sin(t) * R)], kc = k(i); g.quad(X(r0, t0, z1), X(r1, t0, z1), X(r1, t1, z1), X(r0, t1, z1), kc); g.quad(X(r1, t0, z0), X(r1, t1, z0), X(r1, t1, z1), X(r1, t0, z1), kc.clone().multiplyScalar(.75)); g.quad(X(r0, t0, z0), X(r0, t1, z0), X(r0, t1, z1), X(r0, t0, z1), kc.clone().multiplyScalar(.75)); } };
      ring(1.0, r, -.15, z + .025, 0, Math.PI * 2, N, i => wood(i * 3 + a[1])); ring(0, 1.02, z - .1, z + .02, 0, Math.PI * 2, 24, i => wood(i + 9)); ring(.95, 1.45, z, z + .45, 0, Math.PI * 2, 32, i => seat.clone().multiplyScalar(.9 + rnd(i) * .2));
      const da = Math.atan2(uy, ux); ring(r - .55, r - .08, z, z + .44, da - 1.2, da + .5, 34, i => wood(i * 7 + 2)); ring(r - .12, r - .02, z + .4, z + .95, da - 1.2, da + .5, 34, i => wood(i * 11));
      { const q = P(gl + 9.5, -1.78); for (const o of [-.22, .22]) { const e = [q[0] + ux * o, q[1] + uy * o]; ir.beam(e[0], e[1], -.9, z + .85, ux, uy, .04, .04, col('#c5ccd0')); } for (let k = 0; k < 5; k++) ir.beam(q[0], q[1], -.7 + k * .28, -.67 + k * .28, ux, uy, .44, .05, col('#c5ccd0')); } // bathing ladder
    }
    g.mesh(vm()); ir.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); }
  // the shore of the park: a low concrete edge that follows the bays, with a band of stones behind it
  { const g = G(), stones = [], con = col('#bdb8ac'), base = PI.map(d => d.p[0]); let s = 0;
    for (let i = 0; i < shore.length; i++) { const a = shore[i], b = shore[(i + 1) % shore.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .05 || a[0] < -968 || a[0] > -700 || a[1] < 880) continue; const pv = shore[(i - 1 + shore.length) % shore.length], nx2 = shore[(i + 2) % shore.length];
      const nrm = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [-(q[1] - p[1]) / l, (q[0] - p[0]) / l]; }; let n0 = nrm(pv, b), n1 = nrm(a, nx2); if (!pip(shore, (a[0] + b[0]) / 2 + n0[0] * .5, (a[1] + b[1]) / 2 + n0[1] * .5)) { n0 = n0.map(v => -v); n1 = n1.map(v => -v); }
      const h0 = Math.max(.55, hAt(a[0] + n0[0] * .8, a[1] + n0[1] * .8) + .1), h1 = Math.max(.55, hAt(b[0] + n1[0] * .8, b[1] + n1[1] * .8) + .1), X = (p, n, o, h) => [p[0] + n[0] * o, h, -(p[1] + n[1] * o)];
      g.quad(X(a, n0, -.15, h0), X(b, n1, -.15, h1), X(b, n1, .75, h1), X(a, n0, .75, h0), con); g.quad(X(a, n0, -.15, -.4), X(b, n1, -.15, -.4), X(b, n1, -.15, h1), X(a, n0, -.15, h0), con.clone().multiplyScalar(.7)); g.quad(X(a, n0, .75, h0), X(b, n1, .75, h1), X(b, n1, .75, h1 - .3), X(a, n0, .75, h0 - .3), con.clone().multiplyScalar(.8));
      for (let t = 0; t < L; t += .42) { s++; const x = a[0] + (b[0] - a[0]) * t / L, y = a[1] + (b[1] - a[1]) * t / L; if (base.some(q => Math.hypot(q[0] - x, q[1] - y) < 4.6)) continue; for (let k = 0; k < 3; k++) { const o = 1.0 + k * .42 + rnd(s * 3 + k) * .2, px = x + n0[0] * o, py = y + n0[1] * o; stones.push([px, py, hAt(px, py) + .02, rnd(s + k) * 6, .2 + rnd(s * 5 + k) * .16, .14 + rnd(s * 7 + k) * .12]); } } }
    g.mesh(vm()); inst(new THREE.IcosahedronGeometry(1, 0), LOOK.detail(new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true })), stones, l => col('#8b8983').multiplyScalar(.7 + rnd(l[0] * 9) * .55)); }
  // the pergola circle by the middle pier, weathered steel over a paved round
  { const C = [-910.5, 901.5], R = 6.6, z = hAt(C[0], C[1]), g = G(), rust = col('#7a4630'), n = 14;
    for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2, u = (i + 1) / n * Math.PI * 2; if (Math.sin(t) > .82) continue; const x = C[0] + Math.cos(t) * R, y = C[1] + Math.sin(t) * R, h = hAt(x, y); g.beam(x, y, h - .1, z + 2.75, Math.cos(t), Math.sin(t), .12, .12, rust); solid(x - .1, y, x + .1, y);
      const x1 = C[0] + Math.cos(u) * R, y1 = C[1] + Math.sin(u) * R, l = Math.hypot(x1 - x, y1 - y); g.beam((x + x1) / 2, (y + y1) / 2, z + 2.62, z + 2.8, (x1 - x) / l, (y1 - y) / l, l, .14, rust); for (let k = 0; k < 4; k++) { const e = t + (u - t) * k / 4; g.beam(C[0] + Math.cos(e) * (R - .9), C[1] + Math.sin(e) * (R - .9), z + 2.8, z + 2.88, Math.cos(e), Math.sin(e), 2.3, .07, rust); } }
    const pv = col('#cdc7ba'); for (let i = 0; i < 40; i++) { const t = i / 40 * 6.2832, u = (i + 1) / 40 * 6.2832; for (let k = 0; k < 8; k++) { const a = k * .7, b = a + .69, X = (r, e) => { const x = C[0] + Math.cos(e) * r, y = C[1] + Math.sin(e) * r; return [x, hAt(x, y) + .06, -y]; }; g.quad(X(a, t), X(b, t), X(b, u), X(a, u), pv.clone().multiplyScalar(.93 + rnd(i * 9 + k) * .12)); } } g.mesh(vm()); }
}
