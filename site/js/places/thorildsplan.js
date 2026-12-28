// The green line in the open: out of the tunnel at Lindhagensplan, through Thorildsplan station, under the Essingeleden
// interchange, past Kristineberg and on to the bridge to Alvik. Lines, heights, portals and fences from prep_tbana.py (tbana.json).
const TB = await fetch(new URL('../../tbana.json?v=69', import.meta.url)).then(r => r.ok ? r.json() : null).catch(() => null);

export function build(K) {
  const { THREE, scene, col, LOOK, TICKS, solid, D } = K; if (!TB) return;
  const [EAST, WEST_A, WEST_B, END] = TB.clip;

  // ---------- out of the way: trees and street lamps on the track bed, and the plain slab the map had for the station roof
  { const hit = (L, x, y) => L.some(p => Math.abs(p[0] - x) < .2 && Math.abs(p[1] - y) < .2), t = [], z = [];
    for (let i = 0; i < D.trees.length; i += 2) if (!hit(TB.trees, D.trees[i] / 10, D.trees[i + 1] / 10)) { t.push(D.trees[i], D.trees[i + 1]); if (D.tsz) z.push(D.tsz[i], D.tsz[i + 1]); }
    D.trees = t; if (D.tsz) D.tsz = z;
    D.lamps = (D.lamps || []).filter(l => !hit(TB.lamps, l[0], l[1]));
    D.canopies = (D.canopies || []).filter(c => { const x = c.p[0] / 10, y = c.p[1] / 10; return !(x > -560 && x < -370 && y > -110 && y < -80); }); }

  // ---------- geometry
  class G { constructor() { this.v = []; this.c = []; }
    tri(a, b, c, k) { this.v.push(a[0], a[2], -a[1], b[0], b[2], -b[1], c[0], c[2], -c[1]); for (let i = 0; i < 3; i++) this.c.push(k.r, k.g, k.b); } // points are [x east, y north, z up]
    quad(a, b, c, d, k) { this.tri(a, b, c, k); this.tri(a, c, d, k); }
    box(x, y, z0, z1, a, l, w, k, bottom) { const c = Math.cos(a), s = Math.sin(a), q = z => [[l / 2, w / 2], [-l / 2, w / 2], [-l / 2, -w / 2], [l / 2, -w / 2]].map(([u, v]) => [x + u * c - v * s, y + u * s + v * c, z]), A = q(z0), T = q(z1); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(A[i], A[j], T[j], T[i], k); } this.quad(T[0], T[1], T[2], T[3], k); if (bottom) this.quad(A[0], A[3], A[2], A[1], k); }
    geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeVertexNormals(); return g; }
    mesh(m, cast) { const o = new THREE.Mesh(this.geo(), m); o.castShadow = cast; o.receiveShadow = true; scene.add(o); return o; } }
  const bed = new G(), st = new G(), ir = new G(), lit = new G(), dark = new G();
  const lam = o => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, ...o });
  const conc = col('#aca89e'), concD = col('#7d7a73'), concL = col('#c9c6bd'), steel = col('#b4bac0'), rust = col('#54443a'), sleeper = col('#3f3934'), post = col('#7c8587'), white = col('#eeede7'), yellow = col('#d9b53c');
  const stones = ['#66615b', '#615b55', '#6b665f', '#5e5a55', '#645f58'].map(col), mud = ['#564d44', '#514941', '#5a5047'].map(col);
  const rnd = i => { const s = Math.sin(i * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };

  // ---------- track bed, side walls and the bridge over the Kristineberg underpass
  let n = 0;
  for (const sec of TB.sec) for (let i = 0; i < sec.length - 1; i++) {
    const A = sec[i], B = sec[i + 1];
    const at = (r, s, o, z) => { const y = s > 0 ? r.N : r.S; return [r.x + r.n[0] * s * o, y + r.n[1] * s * o, z]; };
    const across = r => { const z = r.z - .19; return [at(r, 1, r.a.e, z - .04), at(r, 1, 1.35, z), at(r, 1, -1.35, z), at(r, -1, -1.35, z), at(r, -1, 1.35, z), at(r, -1, r.b.e, z - .04)]; };
    const a = across(A), b = across(B);
    for (let j = 0; j < 5; j++) { const k = j === 1 || j === 3 ? mud[n++ % 3] : stones[Math.floor(rnd(n++) * 5)]; bed.quad(a[j], a[j + 1], b[j + 1], b[j], k); }
    for (const [key, s] of [['a', 1], ['b', -1]]) {
      const p = A[key], q = B[key], Pz = A.z - .23, Qz = B.z - .23, e0 = at(A, s, p.e, Pz), e1 = at(B, s, q.e, Qz);
      if (A.br || B.br) { st.quad(e0, e1, at(B, s, q.e, Qz - .95), at(A, s, p.e, Pz - .95), conc); st.quad(at(A, s, p.e + .02, Pz + .06), at(B, s, q.e + .02, Qz + .06), at(B, s, q.e + .02, Qz - .12), at(A, s, p.e + .02, Pz - .12), concL); continue; }
      if (p.w || q.w) { const h0 = p.w || Math.max(A.z - .2, p.g), h1 = q.w || Math.max(B.z - .2, q.g), k = i % 4 < 2 ? conc : conc.clone().multiplyScalar(.93);
        st.quad(at(A, s, p.e, Pz - .2), at(B, s, q.e, Qz - .2), at(B, s, q.e, h1), at(A, s, p.e, h0), k);
        st.quad(at(A, s, p.e - .05, h0), at(B, s, q.e - .05, h1), at(B, s, q.e + .4, h1), at(A, s, p.e + .4, h0), concL);
        st.quad(at(A, s, p.e + .4, h0), at(B, s, q.e + .4, h1), at(B, s, q.e + .4, q.g - .3), at(A, s, p.e + .4, p.g - .3), concD); continue; }
      const drop = Math.max(Pz - p.g, Qz - q.g);
      if (drop < -.02) continue;
      if (drop < .75) bed.quad(e0, e1, at(B, s, q.e + .55, Math.min(Qz - .1, q.g - .22)), at(A, s, p.e + .55, Math.min(Pz - .1, p.g - .22)), stones[i % 5]);
      else { st.quad(e0, e1, at(B, s, q.e, q.g - .5), at(A, s, p.e, p.g - .5), concD); st.quad(at(A, s, p.e - .1, Pz + .05), at(B, s, q.e - .1, Qz + .05), at(B, s, q.e + .25, Qz + .05), at(A, s, p.e + .25, Pz + .05), concL); st.quad(at(A, s, p.e + .25, Pz + .05), at(B, s, q.e + .25, Qz + .05), at(B, s, q.e + .25, Qz - .25), at(A, s, p.e + .25, Pz - .25), concL); }
    }
    if (A.br || B.br) st.quad(at(A, 1, A.a.e, A.z - 1.18), at(B, 1, B.a.e, B.z - 1.18), at(B, -1, B.b.e, B.z - 1.18), at(A, -1, A.b.e, A.z - 1.18), concD);
    if (A.br !== B.br) { const r = A.br ? A : B, g = Math.min(r.a.g, r.b.g); st.quad(at(r, 1, r.a.e + .3, r.z - .25), at(r, -1, r.b.e + .3, r.z - .25), at(r, -1, r.b.e + .3, g - .4), at(r, 1, r.a.e + .3, g - .4), concD); } // abutment
  }

  // ---------- sleepers, running rails and the covered third rail
  const path = p => { const s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    const at = (l, o = 0) => { let lo = 0, hi = p.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; s[m] <= l ? lo = m : hi = m; } const a = p[lo], b = p[hi], f = (l - s[lo]) / (s[hi] - s[lo] || 1), tx = (b[0] - a[0]) / (s[hi] - s[lo] || 1), ty = (b[1] - a[1]) / (s[hi] - s[lo] || 1);
      return [a[0] + (b[0] - a[0]) * f - ty * o, a[1] + (b[1] - a[1]) * f + tx * o, a[2] + (b[2] - a[2]) * f, tx, ty]; };
    return { p, s, L: s[s.length - 1], at }; };
  const tracks = [path(TB.tn), path(TB.ts)];
  const open = x => (x <= EAST + 3 && x >= WEST_A - 2) || (x <= WEST_B + 2 && x >= END);
  tracks.forEach((T, ti) => {
    const outer = ti ? 1 : -1; // the third rail sits on the side away from the platforms
    for (let l = 0; l < T.L; l += .68) { const c = T.at(l); if (!open(c[0])) continue;
      const u = .12, z = c[2] - .14, P = (o, d) => [c[0] - c[4] * o + c[3] * d, c[1] + c[3] * o + c[4] * d, z];
      bed.quad(P(-1.2, -u), P(1.2, -u), P(1.2, u), P(-1.2, u), sleeper); }
    let prev = null;
    for (let l = 0; l < T.L; l += 3) { const c = T.at(l); if (!open(c[0])) { prev = null; continue; }
      if (prev) { const a = prev, b = c, P = (q, o, h) => [q[0] - q[4] * o, q[1] + q[3] * o, q[2] + h];
        for (const o of [-.75, .75]) { ir.quad(P(a, o - .045, 0), P(b, o - .045, 0), P(b, o + .045, 0), P(a, o + .045, 0), steel); for (const s of [-1, 1]) ir.quad(P(a, o + s * .045, 0), P(b, o + s * .045, 0), P(b, o + s * .07, -.15), P(a, o + s * .07, -.15), rust); }
        if (a[0] < EAST - 1 && a[0] > TB.bridge) { const o = outer * 1.3; ir.quad(P(a, o - .11, .1), P(b, o - .11, .1), P(b, o + .11, .1), P(a, o + .11, .1), col('#b7ab72')); for (const s of [-1, 1]) ir.quad(P(a, o + s * .11, .1), P(b, o + s * .11, .1), P(b, o + s * .11, .01), P(a, o + s * .11, .01), col('#8d865f'));
          if (Math.floor(l / 3) % 2) ir.box(a[0] - a[4] * o, a[1] + a[3] * o, a[2] - .18, a[2] + .02, Math.atan2(a[4], a[3]), .12, .1, concD); } }
      prev = c; }
  });

  // ---------- mesh fences along both sides, and the collision
  { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'); x.strokeStyle = 'rgba(150,160,162,1)'; x.lineWidth = 5; for (let i = 0; i <= 64; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 64); x.stroke(); } for (let j = 2; j <= 64; j += 30) { x.beginPath(); x.moveTo(0, j); x.lineTo(64, j); x.stroke(); }
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const v = [], uv = [];
    for (const [x0, y0, z0, x1, y1, z1] of TB.fences) { const L = Math.hypot(x1 - x0, y1 - y0), h = 1.55, q = [[x0, z0 + .05, -y0], [x1, z1 + .05, -y1], [x1, z1 + h, -y1], [x0, z0 + h, -y0]], u = [[0, 0], [L / .6, 0], [L / .6, 1], [0, 1]]; for (const i of [0, 1, 2, 0, 2, 3]) { v.push(...q[i]); uv.push(...u[i]); }
      st.box(x0, y0, z0 - .25, z0 + h + .05, Math.atan2(y1 - y0, x1 - x0), .08, .08, post); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    const o = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: t, alphaTest: .35, side: THREE.DoubleSide })); o.receiveShadow = true; scene.add(o);
    for (const e of TB.solids) solid(...e); }

  // ---------- tunnel portals: a concrete face with a black mouth
  for (const p of TB.portals) {
    const { x, z, d, top } = p, D7 = d < 0 ? 15 : 10, y0 = p.y0, y1 = p.y1, W = 1.1, h = Math.min(z + 4.35, top - .55), k = col('#77736b'), k2 = col('#5f5c56'), black = col('#050607');
    for (const [a, b] of [[y0 - W, y0], [y1, y1 + W]]) { st.quad([x, a, z - .8], [x, b, z - .8], [x, b, top], [x, a, top], k); st.quad([x, a, top], [x, b, top], [x + d * D7, b, top], [x + d * D7, a, top], concD); }
    st.quad([x, y0, h], [x, y1, h], [x, y1, top], [x, y0, top], k); st.quad([x, y0, top], [x, y1, top], [x + d * D7, y1, top], [x + d * D7, y0, top], concD);
    for (const y of [y0 - W, y1 + W]) st.quad([x, y, z - .8], [x + d * D7, y, z - .8], [x + d * D7, y, top], [x, y, top], k2);
    st.quad([x + d * D7, y0 - W, z - .8], [x + d * D7, y1 + W, z - .8], [x + d * D7, y1 + W, top], [x + d * D7, y0 - W, top], k2);
    st.box(x - d * .12, (y0 + y1) / 2, top - .05, top + .28, 0, .45, y1 - y0 + 2 * W + .2, concL, true);
    st.box(x - d * .06, (y0 + y1) / 2, h - .02, h + .2, 0, .14, y1 - y0 + .1, concL, true);
    const b = x + d * 1.6; dark.quad([b, y0, z - .5], [b, y1, z - .5], [b, y1, h], [b, y0, h], black);
    for (const y of [y0, y1]) dark.quad([x + d * .02, y, z - .4], [b, y, z - .4], [b, y, h], [x + d * .02, y, h], col('#141416'));
    dark.quad([x + d * .02, y0, h], [b, y0, h], [b, y1, h], [x + d * .02, y1, h], col('#101012'));
  }

  // ---------- signs (one canvas)
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 384; const cx = cv.getContext('2d'), UV = {};
  const cell = (nm, x, y, w, h, draw) => { cx.save(); cx.translate(x, y); draw(w, h); cx.restore(); UV[nm] = [(x + 1) / 1024, 1 - (y + h - 1) / 384, (x + w - 1) / 1024, 1 - (y + 1) / 384]; };
  [['TH', 'Thorildsplan'], ['KR', 'Kristineberg']].forEach(([k, name], i) => cell(k, 0, i * 128, 768, 128, (w, h) => { cx.fillStyle = '#17479e'; cx.fillRect(0, 0, w, h); cx.fillStyle = '#fff'; cx.fillRect(0, 8, w, 6); cx.fillRect(0, h - 14, w, 6); cx.font = 'bold 82px Arial, sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(name, w / 2, h / 2 + 3, w - 60); }));
  cell('T', 768, 0, 256, 256, () => { cx.fillStyle = '#eef0ee'; cx.fillRect(0, 0, 256, 256); const disc = (r, c) => { cx.fillStyle = c; cx.beginPath(); cx.arc(128, 128, r, 0, 7); cx.fill(); }; disc(124, '#17479e'); disc(108, '#f7f7f2'); cx.fillStyle = '#17479e'; cx.fillRect(58, 62, 140, 38); cx.fillRect(109, 62, 38, 142); });
  const sv = [], suv = [];
  const panel = (nm, x, y, z, a, w, h) => { const c = Math.cos(a) * w / 2, s = Math.sin(a) * w / 2, nx = -Math.sin(a) * .04, ny = Math.cos(a) * .04, [u0, v0, u1, v1] = UV[nm];
    for (const f of [1, -1]) { const q = [[x - c * f + nx * -f, z - h / 2, -(y - s * f + ny * -f)], [x + c * f + nx * -f, z - h / 2, -(y + s * f + ny * -f)], [x + c * f + nx * -f, z + h / 2, -(y + s * f + ny * -f)], [x - c * f + nx * -f, z + h / 2, -(y - s * f + ny * -f)]], u = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; for (const i of [0, 1, 2, 0, 2, 3]) { sv.push(...q[i]); suv.push(...u[i]); } } };
  const glow = [];
  const bulb = (x, y, z, a, l, w) => { lit.box(x, y, z, z + .07, a, l, w, col('#ffedc4'), true); };

  // ---------- platforms, roofs and what stands on them
  for (const [name, P] of Object.entries(TB.plats)) {
    const at = x => { let i = 1; while (i < P.length - 1 && P[i][0] < x) i++; const a = P[i - 1], b = P[i], f = Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0] || 1))); return { N: a[1] + (b[1] - a[1]) * f, S: a[2] + (b[2] - a[2]) * f, z: a[3] + (b[3] - a[3]) * f }; };
    const mid = x => { const q = at(x); return (q.N + q.S) / 2; }, ang = x => Math.atan2(mid(x + 4) - mid(x - 4), 8);
    for (let i = 0; i < P.length - 1; i++) { const [x0, n0, s0, z0] = P[i], [x1, n1, s1, z1] = P[i + 1];
      st.quad([x0, n0, z0], [x1, n1, z1], [x1, s1, z1], [x0, s0, z0], i % 2 ? col('#a9a8a2') : col('#a2a19b'));
      for (const [a, b, s] of [[n0, n1, 1], [s0, s1, -1]]) { st.quad([x0, a, z0], [x1, b, z1], [x1, b, z1 - .22], [x0, a, z0 - .22], white); st.quad([x0, a - s * .2, z0 - .22], [x1, b - s * .2, z1 - .22], [x1, b - s * .2, z1 - 1.4], [x0, a - s * .2, z0 - 1.4], col('#4f4c47')); st.quad([x0, a, z0 - .22], [x1, b, z1 - .22], [x1, b - s * .2, z1 - .22], [x0, a - s * .2, z0 - .22], concD);
        const w = Math.min(n0 - s0, n1 - s1); if (w > 1.6) { st.quad([x0, a - s * .06, z0 + .012], [x1, b - s * .06, z1 + .012], [x1, b - s * .36, z1 + .012], [x0, a - s * .36, z0 + .012], white); st.quad([x0, a - s * .5, z0 + .012], [x1, b - s * .5, z1 + .012], [x1, b - s * .62, z1 + .012], [x0, a - s * .62, z0 + .012], yellow); } } }
    for (const i of [0, P.length - 1]) { const [x, a, b, z] = P[i]; st.quad([x, a, z], [x, b, z], [x, b, z - 1.4], [x, a, z - 1.4], concL); for (let y = b; y <= a + .01; y += (a - b) / 3) st.box(x, y, z, z + 1.1, 0, .06, .06, post); st.box(x, (a + b) / 2, z + 1.04, z + 1.1, 0, .06, a - b, post); }
    const roof = name === 'TH' ? [-473, -389] : [-1090, -1028];
    // benches, lamps and signs along the middle
    for (let x = P[0][0] + 16; x < (name === 'TH' ? -376 : -964); x += 13) { const y = mid(x), z = at(x).z, a = ang(x), c = Math.cos(a), s = Math.sin(a), wood = col('#8a5a34');
      st.box(x, y, z + .42, z + .5, a, 2.2, .9, wood); st.box(x, y, z + .5, z + .98, a, 2.2, .1, wood); for (const u of [-.9, .9]) st.box(x + u * c, y + u * s, z, z + .42, a, .08, .7, col('#33373a'));
      const inRoof = x > roof[0] && x < roof[1];
      if (!inRoof) { const q = x + 6.5, qy = mid(q), qz = at(q).z; st.box(q, qy, qz, qz + 3.7, 0, .12, .12, post); st.box(q, qy, qz + 3.66, qz + 3.78, a, .5, .9, post); bulb(q, qy, qz + 3.58, a, .4, .75); glow.push(q, qy, qz + 3.55); } }
    for (let x = P[0][0] + 24; x < (name === 'TH' ? -378 : -965); x += 24) { const y = mid(x), z = at(x).z, a = ang(x), c = Math.cos(a), s = Math.sin(a), inRoof = x > roof[0] && x < roof[1], h = inRoof ? 2.72 : 2.55;
      panel(name, x, y, z + h, a, 3.0, .5); for (const u of [-1.3, 1.3]) st.box(x + u * c, y + u * s, inRoof ? z + h + .25 : z, inRoof ? z + 3.45 : z + h - .25, a, .05, .05, post); }
    // names facing out over the tracks, so they read from the streets
    for (const x of name === 'TH' ? [-505, -452, -410] : [-1060, -990]) { const q = at(x), a = ang(x), inRoof = x > roof[0] && x < roof[1]; if (inRoof) for (const s of [-1, 1]) panel(name, x, (s > 0 ? q.N - .5 : q.S + .5), q.z + 3.0, a, 3.4, .55); else panel('T', x, mid(x), q.z + 3.4, a + Math.PI / 2, .8, .8), st.box(x, mid(x), q.z, q.z + 3.0, 0, .1, .1, post); }
    // the roof
    if (name === 'TH') { // a row of shallow white shells, two abreast, on a spine of columns
      const M = 14, m = (roof[1] - roof[0]) / M, top = col('#dddcd4'), under = col('#c4c2ba'), shade = col('#b9b8b0');
      for (let i = 0; i < M; i++) { const xa = roof[0] + i * m, xb = xa + m, ya = mid(xa), yb = mid(xb), za = at(xa).z, zb = at(xb).z, J = 6;
        const pt = (f, o, up) => [xa + (xb - xa) * f, ya + (yb - ya) * f + o, za + (zb - za) * f + 3.42 + Math.sin(f * Math.PI) * .72 + up];
        for (const [o0, o1] of [[.12, 5.15], [-5.15, -.12]]) for (let j = 0; j < J; j++) { const f = .02 + j / J * .96, g = .02 + (j + 1) / J * .96;
          st.quad(pt(f, o0, .13), pt(g, o0, .13), pt(g, o1, .13), pt(f, o1, .13), j === 0 || j === J - 1 ? shade : top); st.quad(pt(f, o0, 0), pt(f, o1, 0), pt(g, o1, 0), pt(g, o0, 0), under);
          for (const o of [o0, o1]) st.quad(pt(f, o, 0), pt(g, o, 0), pt(g, o, .13), pt(f, o, .13), white); }
        const y = mid(xa), z = at(xa).z, a = ang(xa);
        st.box(xa, y, z, z + 3.3, 0, .3, .3, col('#8f969a')); st.box(xa, y, z + 3.27, z + 3.48, a, .22, 10.2, concL, true);
        st.box((xa + xb) / 2, (ya + yb) / 2, (za + zb) / 2 + 3.3, (za + zb) / 2 + 3.46, ang((xa + xb) / 2), m, .34, concL, true);
        for (const o of [-2.6, 2.6]) { bulb((xa + xb) / 2, (ya + yb) / 2 + o, (za + zb) / 2 + 3.9, a, 1.3, .22); }
        if (i % 2) glow.push((xa + xb) / 2, (ya + yb) / 2, (za + zb) / 2 + 3.2); }
    } else { // Kristineberg: one long low roof
      for (let x = roof[0]; x < roof[1] - .1; x += 6.2) { const xb = Math.min(roof[1], x + 6.2), ya = mid(x), yb = mid(xb), za = at(x).z, zb = at(xb).z, wa = Math.min(3.9, (at(x).N - at(x).S) / 2 + .3), wb = Math.min(3.9, (at(xb).N - at(xb).S) / 2 + .3);
        const c = (h) => [[x, ya + wa, za + h], [xb, yb + wb, zb + h], [xb, yb - wb, zb + h], [x, ya - wa, za + h]], T = c(3.55), U = c(3.3);
        st.quad(...T, col('#6f6254')); st.quad(...U, concL); for (const [i, j] of [[0, 1], [3, 2], [0, 3], [1, 2]]) st.quad(U[i], U[j], T[j], T[i], white);
        st.box(x + 3, mid(x + 3), at(x + 3).z, at(x + 3).z + 3.3, 0, .24, .24, col('#8f969a')); bulb((x + xb) / 2, (ya + yb) / 2, (za + zb) / 2 + 3.22, ang(x + 3), 1.6, .25); glow.push(x + 3, mid(x + 3), at(x + 3).z + 3.0); } }
  }
  // ---------- the stair and lift house at the east end of Thorildsplan, with its band of pixel tiles
  { const P = TB.plats.TH, z = P[P.length - 1][3], x = -364.5, y = -89.4, L = 9, W = 2.7, glass = col('#5d7f92');
    st.box(x, y, z, z + .5, .07, L, W, concD); st.box(x, y, z + .5, z + 2.5, .07, L - .1, W - .1, glass); st.box(x, y, z + 2.5, z + 3.15, .07, L, W, concL); st.box(x, y, z + 3.15, z + 3.35, .07, L + .7, W + .7, col('#565b5e'), true);
    const c = Math.cos(.07), s = Math.sin(.07), pal = ['#e8b830', '#3c9b45', '#c8502a', '#7fc4ee', '#f4f1e8', '#7fc4ee'].map(col);
    for (let u = -L / 2; u <= L / 2 + .01; u += 1.5) for (const v of [-W / 2, W / 2]) st.box(x + u * c - v * s, y + u * s + v * c, z + .5, z + 2.5, .07, .09, .09, post);
    for (let i = 0; i < 44; i++) for (let j = 0; j < 3; j++) for (const v of [-W / 2 - .02, W / 2 + .02]) { const u = -L / 2 + .02 + i * .204, k = pal[Math.floor(rnd(i * 7 + j * 13 + v) * pal.length)], q = (uu, h) => [x + uu * c - v * s, y + uu * s + v * c, z + h]; st.quad(q(u, 2.55 + j * .19), q(u + .19, 2.55 + j * .19), q(u + .19, 2.73 + j * .19), q(u, 2.73 + j * .19), k); }
    for (const [px, py] of [[-359.2, -89.0]]) { st.box(px, py, z, z + 6.2, 0, .18, .18, post); panel('T', px, py, z + 6.8, 0, 1.25, 1.25); panel('T', px, py, z + 6.8, Math.PI / 2, 1.25, 1.25); }
    panel('TH', x, y - W / 2 - .12, z + 2.2, .07, 3.4, .5); panel('TH', x, y + W / 2 + .12, z + 2.2, .07, 3.4, .5);
  }

  // ---------- into the scene
  { // crushed stone: a speckle in world space, fading to the plain colour far away
    const m = lam(); m.onBeforeCompile = s => { s.vertexShader = 'varying vec3 vSt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSt = transformed;');
      s.fragmentShader = 'varying vec3 vSt;\nfloat stn(vec3 p){ return fract(sin(dot(floor(p), vec3(12.989, 37.17, 78.233))) * 43758.5453); }\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n{ float far = smoothstep(18., 80., length(vViewPosition)); diffuseColor.rgb *= mix(.55 + .9 * stn(vSt * 17.) * .7 + .45 * stn(vSt * 6.) * .6, 1.05, far); }'); };
    m.customProgramCacheKey = () => 'tbana-bed'; bed.mesh(m, false); }
   st.mesh(LOOK.detail(lam()), true); ir.mesh(lam(), false);
  dark.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), false);
  { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(sv, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(suv, 2)); g.computeVertexNormals();
    const m = new THREE.MeshLambertMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .12 }), o = new THREE.Mesh(g, m); scene.add(o); TICKS.push(() => { m.emissiveIntensity = .12 + .55 * LOOK.U.night.value; }); }
  { const mt = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }); mt.onBeforeCompile = s => { s.uniforms.uNt = LOOK.U.night; s.fragmentShader = 'uniform float uNt;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= .55 + 1.6 * uNt;'); }; lit.mesh(mt, false);
    const pts = []; for (let i = 0; i < glow.length; i += 3) pts.push(glow[i], glow[i + 2], -glow[i + 1]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,230,180,.9)'); gr.addColorStop(.25, 'rgba(255,200,130,.3)'); gr.addColorStop(1, 'rgba(255,180,90,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    const pm = new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: 3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }), o = new THREE.Points(g, pm); scene.add(o); TICKS.push(() => { pm.opacity = LOOK.U.night.value * .85; o.visible = pm.opacity > .02; }); }

  // ---------- trains: three units of three short cars each, C20 fashion
  class C extends G { constructor() { super(); this.l = []; } tri(a, b, c, k, lit = 0) { super.tri(a, b, c, k); this.l.push(lit, lit, lit); } quad(a, b, c, d, k, lit) { this.tri(a, b, c, k, lit); this.tri(a, c, d, k, lit); }
    slab(x0, x1, w, z0, z1, k, lit) { const q = z => [[x1, w / 2, z], [x0, w / 2, z], [x0, -w / 2, z], [x1, -w / 2, z]], A = q(z0), T = q(z1); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(A[i], A[j], T[j], T[i], k, lit); } this.quad(T[0], T[1], T[2], T[3], k, lit); this.quad(A[0], A[3], A[2], A[1], k, lit); }
    geo() { const g = super.geo(); g.setAttribute('aL', new THREE.Float32BufferAttribute(this.l, 1)); return g; } }
  const blue = col('#1f5fa8'), band = col('#a8adb0'), glass = col('#17222b'), roofc = col('#8e959a'), under = col('#26282a'), frame = col('#c9ced2');
  const body = new C(), cab = new C();
  { const H = 7.55, W = 2.86;
    body.slab(-H, H, W, 1.0, 1.5, band); body.slab(-H, H, W + .01, 1.5, 2.05, blue); body.slab(-H, H, W - .03, 2.05, 3.05, glass, 1); body.slab(-H, H, W, 3.05, 3.45, blue); body.slab(-H + .05, H - .05, W - .35, 3.45, 3.65, roofc); body.slab(-H + .4, H - .4, W - 1.2, 3.65, 3.82, roofc); body.slab(-3, 1, 1.5, 3.82, 3.98, col('#6f767b'));
    for (const x of [-H, -2.6, 2.6, H - .22]) body.slab(x, x + .22, W + .02, 2.05, 3.05, blue);
    for (const x of [-5.1, 0, 5.1]) { body.slab(x - .75, x + .75, W + .025, 1.05, 3.12, frame); body.slab(x - .68, x + .68, W + .045, 1.1, 3.06, blue); for (const u of [-.34, .34]) body.slab(x + u - .26, x + u + .26, W + .065, 1.95, 2.95, glass, 1); body.slab(x - .012, x + .012, W + .07, 1.1, 3.06, under); }
    body.slab(-H + .3, H - .3, 2.3, .72, 1.0, under); body.slab(-2.4, 2.4, 2.5, .4, .72, under); for (const x of [-5.4, 5.4]) { body.slab(x - 1.5, x + 1.5, 2.2, .42, .72, under); for (const u of [-.85, .85]) body.slab(x + u - .39, x + u + .39, 1.68, .02, .78, col('#3a3b3c')); }
    body.slab(H, H + .22, 2.3, 1.05, 3.3, under); body.slab(-H - .22, -H, 2.3, 1.05, 3.3, under);
    // the driver's end, pointing along +x, origin at the car end
    const sec = (x, w, z0, z1) => [[x, -w / 2, z0], [x, w / 2, z0], [x, w / 2, z1], [x, -w / 2, z1]];
    const rings = [[-.35, 2.9, .95, 3.48], [.2, 2.86, .95, 3.38], [.46, 2.55, 1.0, 3.05]].map(r => sec(...r));
    for (let i = 0; i < 2; i++) { const a = rings[i], b = rings[i + 1]; cab.quad(a[1], b[1], b[2], a[2], blue); cab.quad(b[0], a[0], a[3], b[3], blue); cab.quad(a[3], a[2], b[2], b[3], yellow); cab.quad(a[0], b[0], b[1], a[1], under); }
    const f = rings[2]; cab.quad(f[0], f[1], f[2], f[3], blue);
    const face = (w, z0, z1, x, k, lit, y = 0) => cab.quad([x, y - w / 2, z0], [x, y + w / 2, z0], [x, y + w / 2, z1], [x, y - w / 2, z1], k, lit);
    face(2.25, 1.95, 2.9, .47, glass, 0); face(2.55, 1.1, 1.45, .47, band, 0); face(1.1, 2.93, 3.03, .48, col('#f2b23c'), 1);
    for (const y of [-.85, .85]) face(.3, 1.55, 1.72, .48, col('#fff6da'), 2, y);
    cab.slab(.2, .62, .5, .7, .95, under); }
  const mt = lam();
  mt.onBeforeCompile = s => { s.uniforms.uNt = LOOK.U.night;
    s.vertexShader = 'attribute float aL;\nvarying float vL;\nvarying float vWx;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = aL; vWx = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).x;');
    s.fragmentShader = 'uniform float uNt;\nvarying float vL;\nvarying float vWx;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nif (vWx > ${EAST.toFixed(1)} || vWx < ${END.toFixed(1)} || (vWx < ${WEST_A.toFixed(1)} && vWx > ${WEST_B.toFixed(1)})) discard;`)
      .replace('#include <opaque_fragment>', 'if (vL > 1.5) outgoingLight += diffuseColor.rgb * (.25 + .9 * uNt);\nelse if (vL > .5) outgoingLight += vec3(1., .86, .6) * uNt * .42;\n#include <opaque_fragment>'); };
  mt.customProgramCacheKey = () => 'tbana-train';
  const CAR = 15.5, UNIT = 3 * CAR, LEN = 3 * UNIT;
  const bm = new THREE.InstancedMesh(body.geo(), mt, 18), cm = new THREE.InstancedMesh(cab.geo(), mt, 12);
  for (const o of [bm, cm]) { o.frustumCulled = false; o.castShadow = false; o.receiveShadow = true; scene.add(o); }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YZX'), V = new THREE.Vector3(), O = new THREE.Vector3(1, 1, 1);
  const trains = [TB.tn, TB.ts.slice().reverse()].map((p, ti) => { const T = path(p);
    const sAtX = x => { let best = 0, bd = 1e9; for (let i = 0; i < p.length; i++) { const d = Math.abs(p[i][0] - x); if (d < bd) { bd = d; best = i; } } return T.s[best] + (x - p[best][0]) / ((p[Math.min(p.length - 1, best + 1)][0] - p[best][0]) || 1) * ((T.s[Math.min(p.length - 1, best + 1)] - T.s[best]) || 0); };
    const stops = [TB.stops.TH, TB.stops.KR].map(x => sAtX(x) + LEN / 2).sort((a, b) => a - b); stops.push(T.L);
    return { T, stops, ti, s: stops[0] - (ti ? 120 : 45), k: 0, v: 11, wait: 0 }; });
  const place = (tr, move) => {
    const { T, ti, s } = tr;
    const put = (mesh, i, centre, flip) => { const a = T.at(centre - 5), b = T.at(centre + 5), c = T.at(centre); const dx = b[0] - a[0], dy = b[1] - a[1], h = Math.atan2(dy, dx) + (flip ? Math.PI : 0), pitch = Math.atan2(b[2] - a[2], Math.hypot(dx, dy)) * (flip ? -1 : 1);
      Q.setFromEuler(E.set(0, h, pitch)); mesh.setMatrixAt(i, M.compose(V.set(c[0], c[2], -c[1]), Q, O)); };
    for (let u = 0; u < 3; u++) { for (let c = 0; c < 3; c++) put(bm, ti * 9 + u * 3 + c, s - u * UNIT - (c + .5) * CAR, false);
      for (const [e, flip] of [[0, false], [1, true]]) { const end = s - u * UNIT - (e ? UNIT - .42 : .42); const a = T.at(end - 4), b = T.at(end), h = Math.atan2(b[1] - a[1], b[0] - a[0]) + (flip ? Math.PI : 0); Q.setFromEuler(E.set(0, h, Math.atan2(b[2] - a[2], 4) * (flip ? -1 : 1))); cm.setMatrixAt(ti * 6 + u * 2 + e, M.compose(V.set(b[0], b[2], -b[1]), Q, O)); } }
    bm.instanceMatrix.needsUpdate = cm.instanceMatrix.needsUpdate = true; };
  const step = (tr, dt) => {
    if (tr.wait > 0) { tr.wait -= dt; return false; }
    const target = tr.stops[tr.k], left = target - tr.s, last = tr.k === tr.stops.length - 1;
    tr.v = Math.min(17, tr.v + .9 * dt, last ? 17 : Math.sqrt(1.7 * Math.max(0, left)) + .35);
    tr.s += Math.min(left, tr.v * dt);
    if (target - tr.s < .05) { tr.v = 0; if (last) { tr.s = LEN + 1; tr.k = 0; tr.v = 14; tr.wait = 12 + tr.ti * 9; } else { tr.k++; tr.wait = 20; } }
    return true; };
  trains.forEach(t => place(t));
  TICKS.push(dt => { const d = Math.min(dt, .1); for (const t of trains) if (step(t, d)) place(t); });
  window.__tbana = { trains, place, LEN };
}
