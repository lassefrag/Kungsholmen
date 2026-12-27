// Landstingshuset, Hantverkargatan 45: the old Garrison Hospital (C.C. Gjörwell, 1817-1834) with its forecourt and park.
// Footprint from the map (cleaned up in the building's own axes), heights from the laser scan.
export function build(K) {
  const { THREE, scene, hAt, col, solid, LOOK, TREES } = K;
  let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // ---------- small geometry builder (three coordinates)
  class Geo {
    constructor() { this.p = []; this.n = []; this.c = []; this.u = []; }
    tri(a, b, c, k, nor) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
      if (nor && x * nor[0] + y * nor[1] + z * nor[2] < 0) { const t = b; b = c; c = t; x = -x; y = -y; z = -z; }
      this.p.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) { this.n.push(x, y, z); this.c.push(k.r, k.g, k.b); } }
    quad(a, b, c, d, k, nor) { this.tri(a, b, c, k, nor); this.tri(a, c, d, k, nor); }
    // box centred on game (x, y), from height h0 to h1; sx along game angle a, sz across
    box(x, y, h0, h1, sx, sz, a, k) { const c = Math.cos(a), s = Math.sin(a), q = (i, j, h) => [x + c * i * sx / 2 - s * j * sz / 2, h, -(y + s * i * sx / 2 + c * j * sz / 2)];
      for (const [i0, j0, i1, j1, nx, ny] of [[-1, -1, 1, -1, s, -c], [1, -1, 1, 1, c, s], [1, 1, -1, 1, -s, c], [-1, 1, -1, -1, -c, -s]]) this.quad(q(i0, j0, h0), q(i1, j1, h0), q(i1, j1, h1), q(i0, j0, h1), k, [nx, 0, -ny]);
      this.quad(q(-1, -1, h1), q(1, -1, h1), q(1, 1, h1), q(-1, 1, h1), k, [0, 1, 0]); this.quad(q(-1, -1, h0), q(1, -1, h0), q(1, 1, h0), q(-1, 1, h0), k, [0, -1, 0]); }
    add(g, x, y, h, k, ry = 0) { g = g.index ? g.toNonIndexed() : g; const P = g.attributes.position, N = g.attributes.normal, c = Math.cos(ry), s = Math.sin(ry);
      for (let i = 0; i < P.count; i++) { const a = P.getX(i), b = P.getZ(i), u = N.getX(i), w = N.getZ(i); this.p.push(x + a * c + b * s, h + P.getY(i), -y - a * s + b * c); this.n.push(u * c + w * s, N.getY(i), -u * s + w * c); this.c.push(k.r, k.g, k.b); } }
    mesh(mat, cast = true) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); if (this.u.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; scene.add(m); return m; }
  }
  const S = new Geo(), GL = new Geo(), GR = new Geo(), TL = new Geo(); // stone/plaster, glass, ground, terrace tiles

  const WALL = col('#ecd9a6'), RUST = col('#e6d19d'), TRIM = col('#f4efe0'), FRAME = col('#f7f5ee'), GRAN = col('#a29e96'), GRAND = col('#8d8a84'), GRANL = col('#b9b5ac'),
    ROOF = col('#6d757a'), SEAM = col('#868e93'), IRON = col('#23292c'), DOOR = col('#4a3426'), GOLD = col('#c9a44a'), GRAVEL = col('#c4b9a3'), EDGE = col('#8f8a80'), SOIL = col('#54402f'), WOOD = col('#7b5a3a'), REVEAL = col('#dcc894');

  // a thin iron bar: three sides are enough
  const spike = (x, y, h0, h1, r, k) => { const p = i => [x + Math.cos(i * 2.094) * r, -y + Math.sin(i * 2.094) * r]; for (let i = 0; i < 3; i++) { const a = p(i), b = p(i + 1); S.quad([a[0], h0, a[1]], [b[0], h0, b[1]], [b[0], h1, b[1]], [a[0], h1, a[1]], k, [(a[0] + b[0]) / 2 - x, 0, (a[1] + b[1]) / 2 + y]); } };

  // ---------- the building's own axes: u along the front (to the east), v to the north
  const O = [1000, -405], U = [.9668, -.2554], V = [.2554, .9668], ANG = Math.atan2(U[1], U[0]);
  const W = (u, v) => [O[0] + U[0] * u + V[0] * v, O[1] + U[1] * u + V[1] * v];
  const P = (u, v, h) => { const q = W(u, v); return [q[0], h, -q[1]]; };
  const apse = []; for (let i = 0; i <= 10; i++) { const a = Math.PI + i / 10 * Math.PI; apse.push([-3.2 + 7.2 * Math.cos(a), -11.6 + 5.9 * Math.sin(a)]); }
  const OUT = [[-40.2, 22.5], [-40.3, 8.3], [-42.6, 8.3], [-42.8, -10.4], [-39.8, -10.4], [-40, -25], [-28.9, -24.6], [-29.1, -10.6], [-14.6, -10.6], [-14.6, -11.6], ...apse, [8, -11.6], [8, -10.2], [22.4, -9.8], [22.9, -23.8], [33.2, -23.4], [33.7, -9.8], [35.8, -10], [35.8, 9.4], [33, 9.2], [33.2, 23.2], [20.9, 23.1], [21.2, 9.5], [7.8, 9.4], [7.6, 11.2], [-14.3, 10.8], [-14.7, 8.8], [-28.5, 9.2], [-28.6, 22.5]];

  const EAVES = 24.7, PL = 10.8, BELT = 15.0, TOPC = 23.6, MID = -3.2; // heights and the central axis

  // ---------- one straight piece of wall with its windows
  function facade(a, b, opt = {}) {
    const p0 = W(...a), p1 = W(...b), len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), tx = (p1[0] - p0[0]) / len, ty = (p1[1] - p0[1]) / len, nx = ty, ny = -tx;
    const N = [nx, 0, -ny], T = [tx, 0, -ty], Tm = [-tx, 0, ty];
    const q = (s, h, d) => [p0[0] + tx * s + nx * d, h, -(p0[1] + ty * s + ny * d)];
    const fr = (s0, s1, h0, h1, d, k, g = S) => { if (s1 - s0 < .005 || h1 - h0 < .005) return; g.quad(q(s0, h0, d), q(s1, h0, d), q(s1, h1, d), q(s0, h1, d), k, N); };
    const slab = (s0, s1, h0, h1, d0, d1, k) => { fr(s0, s1, h0, h1, d1, k); S.quad(q(s0, h1, d0), q(s1, h1, d0), q(s1, h1, d1), q(s0, h1, d1), k, [0, 1, 0]); S.quad(q(s0, h0, d0), q(s1, h0, d0), q(s1, h0, d1), q(s0, h0, d1), k, [0, -1, 0]); S.quad(q(s0, h0, d0), q(s0, h1, d0), q(s0, h1, d1), q(s0, h0, d1), k, Tm); S.quad(q(s1, h0, d0), q(s1, h1, d0), q(s1, h1, d1), q(s1, h0, d1), k, T); };
    // ground along this piece: the basement storey shows where the ground is low
    let gmin = 1e9, gmax = -1e9; for (let i = 0; i <= 6; i++) { const s = len * i / 6; const g = hAt(p0[0] + tx * s + nx * .8, p0[1] + ty * s + ny * .8); gmin = Math.min(gmin, g); gmax = Math.max(gmax, g); }
    const n = opt.n != null ? opt.n : (len < 1.7 ? 0 : Math.max(1, Math.round(len / 3.45))), bay = n ? len / n : len;
    const window_ = (cx, ww, h0, h1, ha, hb, s0, s1, o = {}) => { const a0 = cx - ww / 2, a1 = cx + ww / 2, D = -.26, wc = o.wc || WALL;
      fr(s0, a0, ha, hb, 0, wc); fr(a1, s1, ha, hb, 0, wc); fr(a0, a1, ha, h0, 0, wc); fr(a0, a1, h1, hb, 0, wc);
      S.quad(q(a0, h0, 0), q(a0, h1, 0), q(a0, h1, D), q(a0, h0, D), REVEAL, T); S.quad(q(a1, h0, 0), q(a1, h1, 0), q(a1, h1, D), q(a1, h0, D), REVEAL, Tm);
      S.quad(q(a0, h1, 0), q(a1, h1, 0), q(a1, h1, D), q(a0, h1, D), REVEAL, [0, -1, 0]); S.quad(q(a0, h0, 0), q(a1, h0, 0), q(a1, h0, D), q(a0, h0, D), TRIM, [0, 1, 0]);
      if (o.door) { fr(a0, a1, h0, h1, D, DOOR); slab(cx - .03, cx + .03, h0, h1 - .7, D, D + .05, IRON); for (const s of [-1, 1]) for (const [y0, y1] of [[.25, 1.1], [1.35, 2.3]]) slab(cx + s * ww * .25 - .3, cx + s * ww * .25 + .3, h0 + y0, Math.min(h1 - .8, h0 + y1), D, D + .04, col('#5a4130')); fr(a0 + .1, a1 - .1, h1 - .65, h1 - .08, D + .01, col('#24323c'), GL); slab(a0, a1, h1 - .75, h1 - .67, D, D + .07, FRAME); return; }
      fr(a0, a1, h0, h1, D, col('#25333f'), GL);
      const f = .09, d1 = D + .07;
      fr(a0, a0 + f, h0, h1, d1, FRAME); fr(a1 - f, a1, h0, h1, d1, FRAME); fr(a0 + f, a1 - f, h1 - f, h1, d1, FRAME); fr(a0 + f, a1 - f, h0, h0 + f, d1, FRAME);
      if (ww > .8) fr(cx - .04, cx + .04, h0 + f, h1 - f, d1, FRAME);
      for (const t of (h1 - h0 > 2.4 ? [.36, .68] : h1 - h0 > 1.3 ? [.64] : [])) { const y = h1 - (h1 - h0) * t; fr(a0 + f, a1 - f, y - .03, y + .03, d1 - .01, FRAME); }
      if (!o.plain) { slab(a0 - .16, a1 + .16, h0 - .14, h0, 0, .14, TRIM); fr(a0 - .14, a0, h0, h1, .045, TRIM); fr(a1, a1 + .14, h0, h1, .045, TRIM); slab(a0 - .14, a1 + .14, h1, h1 + .16, 0, .06, TRIM); }
      if (o.hood) { slab(a0 - .24, a1 + .24, h1 + .38, h1 + .5, 0, .24, TRIM); fr(a0 - .14, a1 + .14, h1 + .16, h1 + .38, .03, TRIM); }
    };
    // plinth / basement in granite ashlar
    const base = gmin - .5;
    if (n && gmin < 8.2 && !opt.noBase) { for (let i = 0; i < n; i++) window_((i + .5) * bay, 1.15, 8.3, 9.7, base, PL, i * bay, (i + 1) * bay, { plain: 1, wc: GRANL }); }
    else fr(0, len, base, PL, 0, GRANL);
    for (let h = PL - .55; h > gmin - .2; h -= .55) if (!(gmin < 8.2 && h > 8.2 && h < 9.8)) fr(0, len, h, h + .035, .004, GRAND);
    slab(-.08, len + .08, PL - .12, PL + .12, -.05, .12, GRAN);
    // three storeys
    for (let i = 0; i < Math.max(1, n); i++) {
      const s0 = i * bay, s1 = n ? (i + 1) * bay : len, cx = (s0 + s1) / 2;
      if (!n || opt.blind) { fr(s0, s1, PL, EAVES, 0, WALL); }
      else {
        const door = opt.door && opt.door.includes(i), ww = Math.min(1.4, bay * .62);
        if (door) window_(cx, 1.9, Math.min(10.75, gmax + .12), 14.0, PL, BELT, s0, s1, { door: 1, wc: WALL, plain: 1 });
        else window_(cx, ww, 11.75, 13.9, PL, BELT, s0, s1);
        window_(cx, ww, 15.95, 18.9, BELT, 19.7, s0, s1, { hood: bay > 2.6 });
        window_(cx, ww, 20.3, 22.55, 19.7, EAVES, s0, s1);
        // rusticated ground floor: raised courses between the windows
        const a0 = cx - (door ? 1.05 : ww / 2 + .16), a1 = 2 * cx - a0;
        for (let h = PL + .18; h < BELT - .4; h += .46) {
          const wTop = h + .38, inside = door ? h < 14.05 : (wTop > 11.6 && h < 14.08);
          if (inside) { slab(s0, a0, h, wTop, 0, .055, RUST); slab(a1, s1, h, wTop, 0, .055, RUST); } else slab(s0, s1, h, wTop, 0, .055, RUST);
        }
      }
    }
    // belt course, sill course, main cornice with dentils
    slab(-.1, len + .1, BELT - .22, BELT + .14, 0, .2, TRIM);
    slab(-.05, len + .05, 19.55, 19.72, 0, .08, TRIM);
    slab(-.05, len + .05, TOPC, TOPC + .25, 0, .1, TRIM);
    slab(-.3, len + .3, EAVES - .42, EAVES - .2, 0, .36, TRIM);
    slab(-.45, len + .45, EAVES - .2, EAVES + .06, 0, .55, TRIM);
    for (let s = .2; s < len - .1; s += .55) { fr(s, s + .24, EAVES - .66, EAVES - .42, .2, TRIM); S.quad(q(s, EAVES - .66, 0), q(s + .24, EAVES - .66, 0), q(s + .24, EAVES - .66, .2), q(s, EAVES - .66, .2), REVEAL, [0, -1, 0]); }
    // corner pilaster strips
    if (opt.quoin !== false && len > 6) for (const s of [0, len - .55]) slab(s, s + .55, BELT + .14, TOPC, 0, .07, TRIM);
    if (len > 9 && n) for (const s of [.62, len - .7]) slab(s, s + .1, BELT, EAVES - .4, .05, .16, col('#59646a')); // drainpipes
  }
  for (let i = 0; i < OUT.length; i++) {
    const a = OUT[i], b = OUT[(i + 1) % OUT.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const onApse = a[1] <= -11.6 && b[1] <= -11.6 && a[0] >= -10.5 && b[0] <= 4.1, centre = Math.abs(a[1] - b[1]) < 1 && a[1] > 10;
    facade(a, b, centre ? { n: 7, door: [], quoin: true } : onApse ? { n: len > 1.7 ? 1 : 0, quoin: false } : {});
    const p = W(...a), q = W(...b); solid(p[0], p[1], q[0], q[1]);
  }

  // ---------- roofs: standing-seam sheet metal, hipped
  const slope = (pts, nor) => { // a roof face with its seams running down the fall
    for (let i = 1; i + 1 < pts.length; i++) S.tri(pts[0], pts[i], pts[i + 1], ROOF, nor);
    const A = pts[0], B = pts[1], C = pts[2], D = pts[3] || pts[2], L = Math.hypot(B[0] - A[0], B[2] - A[2]); if (L < 1) return;
    const ex = (B[0] - A[0]) / L, ez = (B[2] - A[2]) / L, sT = (C[0] - A[0]) * ex + (C[2] - A[2]) * ez, sD = (D[0] - A[0]) * ex + (D[2] - A[2]) * ez, gx = D[0] - A[0] - ex * sD, gz = D[2] - A[2] - ez * sD, gy = D[1] - A[1];
    for (let s = .5; s < L - .3; s += .85) {
      let f = 1; if (s < sD) f = s / sD; else if (s > sT) f = (L - s) / Math.max(.01, L - sT);
      const a = [A[0] + ex * s, A[1] + .03, A[2] + ez * s], b = [a[0] + gx * f, a[1] + gy * f, a[2] + gz * f], w = .03;
      S.quad([a[0] - ex * w, a[1], a[2] - ez * w], [a[0] + ex * w, a[1], a[2] + ez * w], [b[0] + ex * w, b[1], b[2] + ez * w], [b[0] - ex * w, b[1], b[2] - ez * w], SEAM, [0, 1, 0]);
    }
  };
  const nUV = (u, v, h = .6) => [U[0] * u + V[0] * v, h, -(U[1] * u + V[1] * v)];
  function hip(u0, u1, v0, v1, he, hr) {
    const alongU = u1 - u0 > v1 - v0, half = (alongU ? v1 - v0 : u1 - u0) / 2;
    const c = [P(u0, v0, he), P(u1, v0, he), P(u1, v1, he), P(u0, v1, he)];
    const r0 = alongU ? P(u0 + half, (v0 + v1) / 2, hr) : P((u0 + u1) / 2, v0 + half, hr), r1 = alongU ? P(u1 - half, (v0 + v1) / 2, hr) : P((u0 + u1) / 2, v1 - half, hr);
    if (alongU) { slope([c[0], c[1], r1, r0], nUV(0, -1)); slope([c[2], c[3], r0, r1], nUV(0, 1)); slope([c[1], c[2], r1], nUV(1, 0)); slope([c[3], c[0], r0], nUV(-1, 0)); }
    else { slope([c[1], c[2], r1, r0], nUV(1, 0)); slope([c[3], c[0], r0, r1], nUV(-1, 0)); slope([c[0], c[1], r0], nUV(0, -1)); slope([c[2], c[3], r1], nUV(0, 1)); }
    const ang = alongU ? ANG : ANG + Math.PI / 2, m0 = [(r0[0] + r1[0]) / 2, (r0[2] + r1[2]) / 2], L = Math.hypot(r1[0] - r0[0], r1[2] - r0[2]); S.box(m0[0], -m0[1], hr - .08, hr + .12, L + .2, .3, ang, SEAM);
  }
  const eh = EAVES + .05;
  // flat lid closing the walls
  { const pts = OUT.map(q => new THREE.Vector2(q[0], q[1])); for (const t of THREE.ShapeUtils.triangulateShape(pts, [])) S.tri(...t.map(i => P(OUT[i][0], OUT[i][1], EAVES)), ROOF, [0, 1, 0]); }
  hip(-43.1, 36.2, -10.8, 9.6, eh, 29.4);
  hip(-40.6, -28.3, -25.4, 23, eh + .02, 28.6);
  hip(21.6, 34, -24.3, 23.7, eh + .02, 28.6);
  // half cone over the round bay
  { const top = P(-3.2, -9, 28.4), n = 14; for (let i = 0; i < n; i++) { const a = Math.PI + i / n * Math.PI, b = Math.PI + (i + 1) / n * Math.PI, p = P(-3.2 + 7.65 * Math.cos(a), -11.4 + 6.4 * Math.sin(a), eh), q = P(-3.2 + 7.65 * Math.cos(b), -11.4 + 6.4 * Math.sin(b), eh); S.tri(p, q, top, ROOF, nUV(Math.cos((a + b) / 2), Math.sin((a + b) / 2), 1));
      const dx = (top[0] - p[0]), dy = top[1] - p[1], dz = top[2] - p[2], l = Math.hypot(dx, dz) || 1, ox = -dz / l * .03, oz = dx / l * .03; S.quad([p[0] - ox, p[1] + .04, p[2] - oz], [p[0] + ox, p[1] + .04, p[2] + oz], [p[0] + dx + ox, p[1] + dy + .04, p[2] + dz + oz], [p[0] + dx - ox, p[1] + dy + .04, p[2] + dz - oz], SEAM, [0, 1, 0]); }
    for (const [u, v] of [[-10.4, -11.4], [4, -11.4]]) S.tri(P(u, v, eh), P(u, -9, eh), top, ROOF, nUV(Math.sign(u + 3), 0, .3)); }
  // dormers and chimneys
  function dormer(u, v, h, du, dv) { // facing (du, dv)
    const c = W(u, v), a = Math.atan2(U[1] * du + V[1] * dv, U[0] * du + V[0] * dv), ex = Math.cos(a), ey = Math.sin(a), sx = -ey, sy = ex;
    S.box(c[0], c[1], h, h + 1.05, 1.4, 1.15, a, col('#7d858a'));
    const q = (f, s, hh) => [c[0] + ex * f + sx * s, hh, -(c[1] + ey * f + sy * s)];
    GL.quad(q(.71, -.38, h + .28), q(.71, .38, h + .28), q(.71, .38, h + .92), q(.71, -.38, h + .92), col('#25333f'), [ex, 0, -ey]);
    for (const s of [-.42, 0, .42]) S.box(c[0] + ex * .72 + sx * s, c[1] + ey * .72 + sy * s, h + .24, h + .96, .05, .06, a, FRAME);
    for (const hh of [h + .24, h + .94]) S.box(c[0] + ex * .72, c[1] + ey * .72, hh, hh + .06, .06, .9, a, FRAME);
    for (const s of [-1, 1]) S.quad(q(.85, s * .76, h + 1.0), q(-1.1, s * .76, h + 1.0), q(-1.1, 0, h + 1.45), q(.85, 0, h + 1.45), ROOF, [sx * s * .5, 1, -sy * s * .5]);
    S.tri(q(.71, -.58, h + 1.04), q(.71, .58, h + 1.04), q(.71, 0, h + 1.4), TRIM, [ex, 0, -ey]);
  }
  for (const u of [-24.5, -18.5, 12, 17.5]) { dormer(u, 7.2, 25.45, 0, 1); }
  for (const u of [-23, -17, 11, 17]) dormer(u, -8.4, 25.45, 0, -1);
  for (const v of [-19, -13, 14.5, 19]) { dormer(-38.8, v, 25.3, -1, 0); dormer(32.2, v, 25.3, 1, 0); }
  for (const v of [-18.5, 15, 19.5]) { dormer(-30.2, v, 25.3, 1, 0); dormer(23.4, v, 25.3, -1, 0); }
  const chimney = (u, v, h) => { const c = W(u, v); S.box(c[0], c[1], h - 2, h + 1.25, 1.5, .85, ANG, col('#8a8986')); S.box(c[0], c[1], h + 1.25, h + 1.42, 1.68, 1.03, ANG, col('#4d5256')); for (const s of [-.4, .4]) { const p = W(u + s, v); S.box(p[0], p[1], h + 1.42, h + 1.75, .28, .28, ANG, col('#3d4246')); } };
  for (const u of [-36, -29, -21, -13, 7, 15, 23, 30]) chimney(u, u % 2 ? 1.2 : -1.2, 29.3);
  for (const v of [-20, -14, 15, 20]) { chimney(-34.4, v, 28.5); chimney(27.8, v, 28.5); }

  // ---------- central portico on the north front: rusticated base with three doors, four columns, pediment
  {
    const vF = 11.1, vP = 14.3, half = 7;
    const doorsU = [MID - 4.2, MID, MID + 4.2], g0 = hAt(...W(MID, vP + .6)); // the ground rises to a low mound at the entrance
    const box = (u, v, h0, h1, su, sv, k) => { const c = W(u, v); S.box(c[0], c[1], h0, h1, su, sv, ANG, k); };
    // base storey: piers and lintel, doors set back
    for (const [a, b] of [[-half, -5.3], [-3.1, -1.2], [1.2, 3.1], [5.3, half]]) { const um = MID + (a + b) / 2; box(um, (vF + vP) / 2, 10.2, 14.8, b - a, vP - vF, WALL); for (let h = 10.8; h < 14.4; h += .46) box(um, (vF + vP) / 2, h, h + .38, b - a + .1, vP - vF + .1, RUST); }
    box(MID, (vF + vP) / 2, 14.7, 14.9, half * 2, vP - vF, WALL);
    box(MID, (vF + vP) / 2, 14.9, 15.25, half * 2 + .5, vP - vF + .45, TRIM);
    for (const u of doorsU) {
      const w = 1.9, gd = hAt(...W(u, vF + .6)), top = 14.7, mid = top - .55;
      box(u, vF + .08, gd - .3, top, w, .1, DOOR); box(u, vF + .15, gd, mid, .06, .06, IRON); box(u, vF + .15, mid, mid + .1, w, .08, FRAME);
      for (const s of [-.48, .48]) { box(u + s, vF + .15, gd + .2, gd + .75, .65, .05, col('#5b4231')); box(u + s, vF + .15, gd + .95, mid - .15, .65, .05, col('#5b4231')); box(u + s * .2, vF + .22, gd + 1.0, gd + 1.18, .08, .08, GOLD); }
      box(u, vF + .15, mid + .1, top - .08, w - .2, .02, col('#2b3942')); for (let i = -2; i <= 2; i++) box(u + i * .36, vF + .17, mid + .1, top - .08, .05, .04, FRAME);
      for (const s of [-1, 1]) box(u + s * (w / 2 + .08), vF + .2, gd - .2, top, .16, .3, TRIM); // stone door frame
    }
    // steps
    for (let i = 0; i < 3; i++) { const v = vP + .35 + i * .34, h = hAt(...W(MID, v)); box(MID, v, h - .4, h + .05, half * 2 + 1.4 + i * .5, .36, GRANL); }
    // Ionic columns on pedestals, carrying the pediment
    for (const du of [-6.2, -2.1, 2.1, 6.2]) {
      const u = MID + du, v = vP - .65, c = W(u, v);
      box(u, v, 15.25, 15.75, 1.35, 1.35, TRIM);
      S.add(new THREE.CylinderGeometry(.62, .62, .25, 16), c[0], c[1], 15.87, TRIM);
      S.add(new THREE.CylinderGeometry(.45, .54, 6.9, 18, 1, true), c[0], c[1], 19.45, col('#f1e8d0'));
      for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; S.add(new THREE.CylinderGeometry(.028, .032, 6.7, 3, 1, true), c[0] + Math.cos(a) * .5, c[1] + Math.sin(a) * .5, 19.4, TRIM); }
      box(u, v, 22.9, 23.15, 1.05, 1.0, TRIM); for (const s of [-.5, .5]) S.add(new THREE.CylinderGeometry(.2, .2, 1.05, 10).rotateX(Math.PI / 2), ...W(u + s, v), 23.0, TRIM, ANG);
      box(u, v, 23.15, 23.3, 1.3, 1.2, TRIM);
      box(u, vF + .08, 15.25, 23.3, .9, .2, TRIM); // pilaster behind
    }
    box(MID, (vF + vP) / 2, 23.3, 24.0, half * 2, vP - vF, TRIM);
    box(MID, (vF + vP) / 2, 24.0, 24.45, half * 2 - .1, vP - vF - .1, WALL);
    box(MID, (vF + vP) / 2, 24.45, 24.75, half * 2 + .9, vP - vF + .7, TRIM);
    for (let u = -half; u <= half; u += .45) box(MID + u, vP + .1, 24.22, 24.45, .22, .22, TRIM);
    const hw = half + .45, apex = 28.0, fv = vP - .25;
    S.tri(P(MID - hw, fv, 24.75), P(MID + hw, fv, 24.75), P(MID, fv, apex - .2), WALL, nUV(0, 1, 0));
    // raking cornices and the roof behind them
    for (const s of [-1, 1]) {
      const a = [MID + s * (hw + .2), 24.75], b = [MID, apex];
      S.quad(P(a[0], vP + .4, a[1]), P(b[0], vP + .4, b[1]), P(b[0], vP + .4, b[1] + .42), P(a[0], vP + .4, a[1] + .42), TRIM, nUV(0, 1, 0));
      S.quad(P(a[0], vP + .4, a[1]), P(b[0], vP + .4, b[1]), P(b[0], fv, b[1]), P(a[0], fv, a[1]), TRIM, [0, -1, 0]);
      slope([P(a[0], vP + .4, a[1] + .42), P(a[0], 4, a[1] + .42), P(b[0], 4, b[1] + .42), P(b[0], vP + .4, b[1] + .42)], nUV(s * .4, 0, 1));
    }
    // round clock-like medallion in the tympanum
    { const c = W(MID, fv + .06); S.add(new THREE.TorusGeometry(.75, .12, 6, 24), c[0], c[1], 26.0, TRIM, ANG); S.add(new THREE.CircleGeometry(.66, 20), c[0], c[1], 26.0, col('#d7c38f'), ANG + Math.PI); S.add(new THREE.CircleGeometry(.66, 20), c[0], c[1], 26.0, col('#d7c38f'), ANG); }
    const a = W(MID - half - .3, vP + .1), b = W(MID + half + .3, vP + .1), c = W(MID - half - .3, vF), d = W(MID + half + .3, vF);
    solid(a[0], a[1], b[0], b[1]); solid(a[0], a[1], c[0], c[1]); solid(b[0], b[1], d[0], d[1]);
    // lanterns by the doors
    for (const du of [-2.1, 2.1]) { box(MID + du, vP + .12, 13.6, 14.15, .3, .3, col('#ffe6b0')); box(MID + du, vP + .12, 14.15, 14.3, .42, .42, IRON); box(MID + du, vP + .1, 13.5, 13.62, .34, .34, IRON); }
  }

  // ---------- clock turret with an open lantern on the ridge
  {
    const [x, y] = W(MID, -.4), bx = (h0, h1, s, k) => S.box(x, y, h0, h1, s, s, ANG, k);
    bx(27.8, 30.0, 4.0, TRIM); bx(30.0, 30.25, 4.5, TRIM); bx(30.25, 32.5, 3.0, col('#f1e8d0')); bx(32.5, 32.8, 3.6, TRIM);
    for (let k = 0; k < 4; k++) { // clock faces
      const a = ANG + k * Math.PI / 2, ex = Math.cos(a), ey = Math.sin(a), sx = -ey, sy = ex, q = (s, h, f) => [x + ex * f + sx * s, h, -(y + ey * f + sy * s)];
      const disc = (r, f, k2) => { for (let i = 0; i < 24; i++) { const a0 = i / 24 * Math.PI * 2, a1 = (i + 1) / 24 * Math.PI * 2; S.tri(q(0, 31.35, f), q(Math.cos(a0) * r, 31.35 + Math.sin(a0) * r, f), q(Math.cos(a1) * r, 31.35 + Math.sin(a1) * r, f), k2, [ex, 0, -ey]); } };
      disc(.92, 1.51, GOLD); disc(.82, 1.525, col('#1f282c')); disc(.68, 1.54, col('#f3f0e6'));
      const hand = (ang, l, w) => { const dx = Math.sin(ang), dh = Math.cos(ang); S.quad(q(-dh * w, 31.35 + dx * w, 1.56), q(dh * w, 31.35 - dx * w, 1.56), q(dx * l + dh * w, 31.35 + dh * l - dx * w, 1.56), q(dx * l - dh * w, 31.35 + dh * l + dx * w, 1.56), IRON, [ex, 0, -ey]); };
      hand(-1.0, .42, .04); hand(1.05, .6, .028);
    }
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + ANG + .39; S.add(new THREE.CylinderGeometry(.11, .13, 1.7, 8), x + Math.cos(a) * 1.15, y + Math.sin(a) * 1.15, 33.65, FRAME); }
    S.add(new THREE.CylinderGeometry(.6, .6, 1.7, 8), x, y, 33.65, col('#3b464b'));
    S.add(new THREE.CylinderGeometry(1.5, 1.5, .25, 8), x, y, 34.6, TRIM, ANG + .39);
    S.add(new THREE.SphereGeometry(1.3, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .95, 1), x, y, 34.7, col('#5f7d70'));
    S.add(new THREE.CylinderGeometry(.06, .14, 1.6, 6), x, y, 36.6, col('#5f7d70')); S.add(new THREE.SphereGeometry(.24, 10, 8), x, y, 37.4, GOLD); S.add(new THREE.CylinderGeometry(.03, .03, 1.2, 5), x, y, 38.1, IRON); S.box(x + .3, y, 38.3, 38.62, .6, .03, 0, GOLD);
  }

  // ---------- ground pieces laid on the real ground
  const ribbon = (g, pts, width, k, lift = .06) => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1], L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(L)), m = Math.max(1, Math.ceil(width / 1)), nx = -(by - ay) / L, ny = (bx - ax) / L;
      const q = (s, t) => { const x = ax + (bx - ax) * s + nx * t, y = ay + (by - ay) * s + ny * t; return [x, hAt(x, y) + lift, -y]; };
      for (let s = 0; s < n; s++) for (let t = 0; t < m; t++) { const t0 = -width / 2 + width * t / m, t1 = -width / 2 + width * (t + 1) / m; g.quad(q(s / n, t0), q((s + 1) / n, t0), q((s + 1) / n, t1), q(s / n, t1), k, [0, 1, 0]); }
    }
  };
  const line = (a, b, step, f) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / step)), ang = Math.atan2(b[1] - a[1], b[0] - a[0]); for (let i = 0; i < n; i++) f(a[0] + (b[0] - a[0]) * (i + .5) / n, a[1] + (b[1] - a[1]) * (i + .5) / n, L / n, ang, [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n], [a[0] + (b[0] - a[0]) * (i + 1) / n, a[1] + (b[1] - a[1]) * (i + 1) / n]); };

  // ---------- forecourt: round gravel court, drive, planting, axial path
  const C = [1005.3, -374.8], RC = 15.3;
  { const rings = 12, n = 72, q = (i, j) => { const r = RC * i / rings, a = j / n * Math.PI * 2, x = C[0] + Math.cos(a) * r, y = C[1] + Math.sin(a) * r; return [x, hAt(x, y) + .09, -y]; };
    for (let i = 0; i < rings; i++) for (let j = 0; j < n; j++) { const r = RC * (i + .5) / rings, k = r > 8.5 && r < 13.5 ? col('#b4ab98') : GRAVEL; if (i === 0) GR.tri(q(0, 0), q(1, j), q(1, j + 1), k, [0, 1, 0]); else GR.quad(q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1), k, [0, 1, 0]); }
    for (let j = 0; j < n; j++) { const a = (j + .5) / n * Math.PI * 2, x = C[0] + Math.cos(a) * RC, y = C[1] + Math.sin(a) * RC, north = Math.abs(Math.atan2(Math.sin(a - 1.31), Math.cos(a - 1.31))) < .2, south = y < C[1] - 9; if (!north && !south) S.box(x, y, hAt(x, y) - .2, hAt(x, y) + .14, .16, RC * Math.PI * 2 / n + .03, a, EDGE); } }
  // planting in the middle
  const beds = [], bushes = [];
  { const r = 4.2, n = 28; const g0 = hAt(...C);
    for (let j = 0; j < n; j++) { const a = (j + .5) / n * Math.PI * 2, x = C[0] + Math.cos(a) * r, y = C[1] + Math.sin(a) * r; S.box(x, y, hAt(x, y) - .2, g0 + .42, .34, r * Math.PI * 2 / n + .05, a, GRANL); const a0 = j / n * Math.PI * 2, a1 = (j + 1) / n * Math.PI * 2; S.tri([C[0], g0 + .5, -C[1]], [C[0] + Math.cos(a0) * r, g0 + .32, -(C[1] + Math.sin(a0) * r)], [C[0] + Math.cos(a1) * r, g0 + .32, -(C[1] + Math.sin(a1) * r)], SOIL, [0, 1, 0]); }
    for (let i = 0; i < 330; i++) { const a = R() * 6.283, d = 1.5 + Math.sqrt(R()) * 2.3; beds.push([C[0] + Math.cos(a) * d, C[1] + Math.sin(a) * d, g0 + .3 + (4.2 - d) * .04, R(), d > 2.9 ? '#e8e2d8' : '#b8405a']); }
    bushes.push([C[0], C[1], g0 + .42, 1.25]); for (let i = 0; i < 6; i++) bushes.push([C[0] + Math.cos(i * 1.05) * 1.15, C[1] + Math.sin(i * 1.05) * 1.15, g0 + .36, .65]);
    for (let j = 0; j < 8; j++) { const a0 = j / 8 * Math.PI * 2, a1 = (j + 1) / 8 * Math.PI * 2; solid(C[0] + Math.cos(a0) * 4.4, C[1] + Math.sin(a0) * 4.4, C[0] + Math.cos(a1) * 4.4, C[1] + Math.sin(a1) * 4.4); } }
  // axial path from Hantverkargatan, and the court in front of the door
  const fenceY = x => -346 - (x - 1013) * .262;
  const gate = [1013.1, -346], street = [1014.5, -341.6], court = [1009.3, -360.2];
  ribbon(GR, [street, gate, court], 4.6, GRAVEL, .1);
  for (const s of [-1, 1]) { const off = p => [p[0] - .962 * 2.4 * s, p[1] + .275 * 2.4 * s]; line(off(gate), off(court), 1.2, (x, y, l, a) => S.box(x, y, hAt(x, y) - .2, hAt(x, y) + .15, l + .02, .14, a, EDGE)); }

  // ---------- iron fence and gate along the street
  {
    const fence = (x0, x1) => { line([x0, fenceY(x0)], [x1, fenceY(x1)], 2.5, (x, y, l, a, p, q) => {
      const g = hAt(x, y); S.box(x, y, g - .4, g + .32, l + .02, .36, a, GRAN);
      S.box(p[0], p[1], g, g + 1.82, .09, .09, a, IRON); S.box(x, y, g + .5, g + .55, l, .045, a, IRON); S.box(x, y, g + 1.5, g + 1.55, l, .045, a, IRON);
      for (let s = .16; s < l - .05; s += .17) { const bx = p[0] + Math.cos(a) * s, by = p[1] + Math.sin(a) * s; spike(bx, by, g + .32, g + 1.74, .018, IRON); }
    }); solid(x0, fenceY(x0), x1, fenceY(x1)); };
    fence(962, 973.2); fence(979.4, 1010.1); fence(1016.3, 1054);
    for (const x of [973.5, 979.1, 1010.4, 1016]) { const y = fenceY(x), g = hAt(x, y), big = x > 1000, h = big ? 2.7 : 2.2, a = -.256;
      S.box(x, y, g - .4, g + .35, .9, .9, a, GRAN); S.box(x, y, g + .35, g + h, .66, .66, a, GRANL); S.box(x, y, g + h, g + h + .2, .9, .9, a, GRAN); S.add(new THREE.SphereGeometry(.27, 12, 8), x, y, g + h + .45, GRAN);
      for (const [p, q] of [[[-.45, -.45], [.45, -.45]], [[.45, -.45], [.45, .45]], [[.45, .45], [-.45, .45]], [[-.45, .45], [-.45, -.45]]]) solid(x + p[0], y + p[1], x + q[0], y + q[1]); }
    // the gate leaves stand open, swung in
    for (const [x, s] of [[1010.75, 1], [1015.65, -1]]) { const y = fenceY(x), dir = [-.256 + s * .12, -.967], g = hAt(x, y); for (let t = .15; t < 2.3; t += .17) { const px = x + dir[0] * t, py = y + dir[1] * t; S.box(px, py, hAt(px, py) + .12, hAt(px, py) + 1.9 + .25 * Math.sin(t / 2.3 * 1.57), .03, .03, 0, IRON); } for (const h of [.3, 1.6]) { const px = x + dir[0] * 1.2, py = y + dir[1] * 1.2; S.box(px, py, g + h, g + h + .05, 2.3, .04, Math.atan2(dir[1], dir[0]), IRON); } solid(x, y, x + dir[0] * 2.3, y + dir[1] * 2.3); }
  }

  // ---------- benches and lamp posts
  const bench = (x, y, a) => { // a = the way the sitter looks
    const g = hAt(x, y), ex = Math.cos(a), ey = Math.sin(a), sx = -ey, sy = ex, at = (f, s) => [x + ex * f + sx * s, y + ey * f + sy * s];
    for (const s of [-.82, .82]) { S.box(...at(0, s), g - .05, g + .43, .5, .07, a, IRON); S.box(...at(-.22, s), g + .43, g + .9, .07, .07, a, IRON); }
    for (const f of [-.16, .01, .18]) S.box(...at(f, 0), g + .43, g + .48, .14, 1.85, a, WOOD);
    for (const h of [.6, .77]) S.box(...at(-.24, 0), g + h, g + h + .12, .05, 1.85, a, WOOD);
    const p = at(0, -.95), q = at(0, .95); solid(p[0], p[1], q[0], q[1]);
  };
  for (const a of [.1, .75, 2.4, 3.05, 3.7]) { const x = C[0] + Math.cos(a) * 13.8, y = C[1] + Math.sin(a) * 13.8; bench(x, y, a + Math.PI); }
  const lamp = (x, y) => { const g = hAt(x, y); S.add(new THREE.CylinderGeometry(.13, .17, .5, 8), x, y, g + .2, IRON); S.add(new THREE.CylinderGeometry(.055, .085, 3.3, 8), x, y, g + 2.0, IRON); S.box(x, y, g + 3.62, g + 3.68, .42, .42, 0, IRON); S.add(new THREE.CylinderGeometry(.24, .15, .46, 6), x, y, g + 3.9, col('#fff0c4')); S.add(new THREE.ConeGeometry(.34, .24, 6), x, y, g + 4.25, IRON); for (const [p, q] of [[[-.15, 0], [.15, 0]], [[0, -.15], [0, .15]]]) solid(x + p[0], y + p[1], x + q[0], y + q[1]); };
  lamp(1006.6, -350.5); lamp(1017.4, -352.5); for (const a of [.45, 2.75, 4.0]) lamp(C[0] + Math.cos(a) * 16, C[1] + Math.sin(a) * 16);

  // ---------- south: tiled terrace, granite retaining wall with iron railing, the stairs and paths down the slope
  const edge = x => { for (let y = -419; y > -446; y -= .25) if (hAt(x, y) < 8.45) return y + .25; return -440; };
  const XS = []; for (let x = 968.5; x <= 1019.01; x += 1.01) XS.push(x);
  const E = XS.map(x => [x, edge(x)]);
  // the facade line that the terrace meets (south side of the building)
  const south = x => { let best = -421; let top = -1e9; for (let i = 0; i < OUT.length; i++) { const a = W(...OUT[i]), b = W(...OUT[(i + 1) % OUT.length]); if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) { const y = a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); if (y < -400 && (top === -1e9 || y < top)) top = y; } } return top === -1e9 ? best : top; };
  const TH = 9.27;
  for (let i = 0; i + 1 < XS.length; i++) {
    const [x0, e0] = E[i], [x1, e1] = E[i + 1], f0 = south(x0) + .1, f1 = south(x1) + .1, n = Math.max(1, Math.ceil(Math.max(f0 - e0, f1 - e1) / 2));
    for (let j = 0; j < n; j++) { const q = (x, f, e, t) => { const y = f + (e - f) * t; TL.u.push(x / 8, y / 8); return [x, Math.max(TH, hAt(x, y) + .06), -y]; };
      const a = q(x0, f0, e0, j / n), b = q(x1, f1, e1, j / n), c = q(x1, f1, e1, (j + 1) / n), d = q(x0, f0, e0, (j + 1) / n); TL.u.length -= 8;
      for (const t of [[a, b, c], [a, c, d]]) { TL.tri(...t, col('#ffffff'), [0, 1, 0]); const k = TL.p.length - 9; for (let m = 0; m < 3; m++) TL.u.push(TL.p[k + m * 3] / 8, -TL.p[k + m * 3 + 2] / 8); } }
  }
  // stair position: on the axis of the round bay, just east of the garage ramp
  const DN = [-.264, -.964], SX = 999.0, SW = 4.4, STOP = [SX, edge(SX) + .15];
  const wallSeg = (p, q, cap = true) => {
    const x = (p[0] + q[0]) / 2, y = (p[1] + q[1]) / 2, L = Math.hypot(q[0] - p[0], q[1] - p[1]), a = Math.atan2(q[1] - p[1], q[0] - p[0]), nx = -Math.sin(a) * -1, ny = -Math.cos(a);
    const foot = Math.min(hAt(x + nx * 2.2, y + ny * 2.2), hAt(x + nx, y + ny)) - .4;
    S.box(x, y, foot, TH + .02, L + .12, .55, a, GRAN);
    for (let h = foot + .5, r = 0; h < TH - .2; h += .5, r++) { S.box(x + nx * .02, y + ny * .02, h, h + .035, L + .14, .55, a, GRAND); if (r % 2) S.box(x + nx * .02, y + ny * .02, h - .46, h, .035, .56, a, GRAND); }
    if (cap) { S.box(x, y, TH, TH + .16, L + .14, .72, a, GRANL); S.box(x, y, TH + 1.12, TH + 1.18, L + .04, .06, a, IRON); S.box(x, y, TH + .42, TH + .46, L + .04, .035, a, IRON); for (let s = .1; s < L; s += .19) spike(p[0] + Math.cos(a) * s, p[1] + Math.sin(a) * s, TH + .16, TH + 1.14, .016, IRON); S.box(p[0], p[1], TH + .1, TH + 1.24, .07, .07, a, IRON); solid(p[0], p[1], q[0], q[1]); }
  };
  { const s0 = STOP[0] - SW / 2 - .35, s1 = STOP[0] + SW / 2 + .35;
    const pts = [[967, edge(968.5) + 1.2], ...[970, 975, 980, 985, 990, 994, s0].map(x => [x, edge(x) - .9]), [s1, edge(s1) - .9], ...[1005, 1010, 1015, 1019].map(x => [x, edge(x) - .9]), [1020.5, -434]];
    for (let i = 0; i + 1 < pts.length; i++) { const p = pts[i], q = pts[i + 1]; if (p[0] === s0) continue; wallSeg(p, q); solid(p[0], p[1] - .2, q[0], q[1] - .2); }
    // strip of terrace behind the wall, so no slope shows
    for (let i = 0; i + 1 < pts.length; i++) { const p = pts[i], q = pts[i + 1]; if (p[0] === s0) continue; S.quad([p[0], TH - .01, -p[1]], [q[0], TH - .01, -q[1]], [q[0], TH - .01, -(edge(q[0]) + .6)], [p[0], TH - .01, -(edge(p[0]) + .6)], col('#bdb6a6'), [0, 1, 0]); }
  }
  // a flight of granite steps from s0 to s1 metres along the axis; each step sits on the ground under it
  const axis = (s, t = 0) => [STOP[0] + DN[0] * s - DN[1] * t, STOP[1] + DN[1] * s + DN[0] * t];
  const AA = Math.atan2(DN[1], DN[0]);
  function flight(s0, s1, tread, width) {
    const n = Math.max(1, Math.round((s1 - s0) / tread)), d = (s1 - s0) / n;
    for (let i = 0; i < n; i++) { const a = s0 + i * d, m = axis(a + d / 2), up = axis(a), dn = axis(a + d); const hu = Math.max(hAt(...up), ...[-1, 1].map(t => hAt(...axis(a + d * .3, t * width * .4)))), hd = hAt(...dn);
      S.box(m[0], m[1], Math.min(hd, hu) - .45, hu + .035, d + .03, width, AA, i % 2 ? GRANL : col('#b2aea5')); S.box(...axis(a + d - .02), hu - .03, hu + .05, .08, width + .02, AA, col('#c6c2b9')); }
  }
  function cheeks(s0, s1, width, rail = true) {
    for (const t of [-1, 1]) {
      const off = t * (width / 2 + .25), n = Math.max(1, Math.round((s1 - s0) / .7)), d = (s1 - s0) / n;
      for (let i = 0; i < n; i++) { const a = s0 + i * d, p = axis(a, off), q = axis(a + d, off), m = axis(a + d / 2, off), h0 = hAt(...p), h1 = hAt(...q);
        const top0 = h0 + .5, top1 = h1 + .5, A = axis(a, off - .24), B = axis(a, off + .24), Cc = axis(a + d, off + .24), D = axis(a + d, off - .24), v = (pt, h) => [pt[0], h, -pt[1]], bot = Math.min(h0, h1) - .5;
        const sideN = [-DN[1], 0, -DN[0]];
        S.quad(v(A, top0), v(B, top0), v(Cc, top1), v(D, top1), GRANL, [0, 1, 0]); S.quad(v(A, bot), v(D, bot), v(D, top1), v(A, top0), GRAN, [-sideN[0], 0, -sideN[2]]); S.quad(v(B, bot), v(Cc, bot), v(Cc, top1), v(B, top0), GRAN, sideN);
        if (i === 0) S.quad(v(A, bot), v(B, bot), v(B, top0), v(A, top0), GRAN, [-DN[0], 0, DN[1]]); if (i === n - 1) S.quad(v(D, bot), v(Cc, bot), v(Cc, top1), v(D, top1), GRAN, [DN[0], 0, -DN[1]]);
        if (rail) { S.box(...p, h0 + .5, h0 + 1.14, .05, .05, AA, IRON); const r0 = h0 + 1.14, r1 = h1 + 1.14, E0 = axis(a, off - .04), F0 = axis(a, off + .04), F1 = axis(a + d, off + .04), E1 = axis(a + d, off - .04);
          S.quad(v(E0, r0), v(F0, r0), v(F1, r1), v(E1, r1), IRON, [0, 1, 0]); S.quad(v(E0, r0 - .06), v(E1, r1 - .06), v(E1, r1), v(E0, r0), IRON, [-sideN[0], 0, -sideN[2]]); S.quad(v(F0, r0 - .06), v(F1, r1 - .06), v(F1, r1), v(F0, r0), IRON, sideN); }
      }
      const a = axis(s0, off), b = axis(s1, off); solid(a[0], a[1], b[0], b[1]);
    }
  }
  flight(-.1, 4.6, .32, SW); cheeks(.4, 4.8, SW);
  ribbon(GR, [axis(4.6), axis(10)], SW + 1, GRAVEL, .07);
  flight(10, 17.5, .75, SW - .4); cheeks(10, 17.5, SW - .4);
  ribbon(GR, [axis(17.5), axis(27)], SW, GRAVEL, .07);
  // newel posts with stone balls at the head and foot of the flights
  for (const [s, w] of [[.2, SW], [4.9, SW], [10, SW - .4], [17.6, SW - .4]]) for (const t of [-1, 1]) { const p = axis(s, t * (w / 2 + .25)), g = s < 1 ? TH : hAt(...p); S.box(...p, g - .5, g + 1.05, .56, .56, AA, GRAN); S.box(...p, g + 1.05, g + 1.18, .72, .72, AA, GRANL); S.add(new THREE.SphereGeometry(.22, 10, 7), p[0], p[1], g + 1.37, GRAN); }
  lamp(...axis(7.3, -3.6)); lamp(...axis(7.3, 3.6)); lamp(...axis(21, -3)); lamp(...axis(26, 3));
  bench(...axis(8, -5.2), Math.atan2(DN[1], DN[0])); bench(...axis(8, 5.2), Math.atan2(DN[1], DN[0])); bench(...axis(23, 4), Math.PI + AA - Math.PI / 2);
  // garage ramp cut into the slope: retaining walls and the dark door under the terrace
  for (const [a, b, out] of [[[980.3, -434], [978.4, -447.5], -1], [[992.4, -434.5], [990.6, -447.5], 1]]) {
    line(a, b, 1.2, (x, y, l, an) => { const top = hAt(x + out * 1.3, y) + .38, bot = Math.min(hAt(x - out * 1.2, y), hAt(x, y)) - .5; S.box(x, y, bot, top, l + .08, .4, an, GRAN); S.box(x, y, top, top + .1, l + .1, .52, an, GRANL); });
    solid(a[0], a[1], b[0], b[1]);
  }
  { const x = 986, y = edge(986) - 1.2, g = hAt(x, y - 1.5), a = Math.atan2(edge(990) - edge(982), 8);
    S.box(x, y, g - .2, g + 2.9, 6.4, .12, a, col('#3a4043')); for (let h = g + .3; h < g + 2.8; h += .3) S.box(x, y - .08, h, h + .03, 6.4, .02, a, col('#565d61')); S.box(x, y - .05, g + 2.9, g + 3.2, 7.0, .3, a, GRANL); }
  // terrace furniture: planters and a few benches against the facade
  const hedges = [];
  for (const x of [972, 979, 1009, 1015]) { const y = edge(x) + .5, a = -.25; S.box(x, y, TH, TH + .55, 2.0, .7, a, GRANL); bushes.push([x - .5, y + .12, TH + .45, .5], [x + .5, y - .12, TH + .45, .5]); solid(x - 1, y + .25, x + 1, y - .25); }
  for (const x of [973, 978.5, 1012]) bench(x, south(x) - 1.0, -Math.PI / 2 - .25);

  // ---------- clipped hedges
  const hedge = (a, b, s = 1) => { line(a, b, 2.4, (x, y, l, an) => hedges.push([x, y, an, l, s])); solid(a[0], a[1], b[0], b[1]); };
  hedge([971, edge(971) - 2.4], [978, edge(978) - 2.4], .85);
  hedge([1003, edge(1003) - 2.4], [1016, edge(1016) - 2.4], .85);
  hedge(axis(12, -4.2), axis(18, -4.2), .8); hedge(axis(5, 4.4), axis(18, 4.4), .8);
  hedge(W(-27, 12.2), W(-17, 12), .9); hedge(W(10, 12.4), W(19, 12.4), .9);

  // ---------- materials and meshes
  const lam = () => new THREE.MeshLambertMaterial({ vertexColors: true });
  const stone = lam(); LOOK.detail(stone); S.mesh(stone);
  GL.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .15, metalness: .25 }), false);
  const gm = new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); LOOK.detail(gm); GR.mesh(gm, false);
  { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#b4ab9c'; x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) { const v = 150 + R() * 34 | 0; x.fillStyle = `rgb(${v + 12},${v + 5},${v - 9})`; x.fillRect(i * 32 + 1, j * 32 + 1, 30, 30); }
    x.fillStyle = '#e6e1d4'; for (let k = 0; k < 4; k++) { x.fillRect(k * 128, 0, 9, 512); x.fillRect(0, k * 128, 512, 9); }
    for (let i = 0; i < 5000; i++) { x.fillStyle = R() < .5 ? 'rgba(60,50,40,.14)' : 'rgba(255,250,240,.14)'; x.fillRect(R() * 512, R() * 512, 2, 2); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    TL.mesh(new THREE.MeshLambertMaterial({ map: t, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), false); }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Vp = new THREE.Vector3(), Sc = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  const inst = (geo, mat, list, place, color) => { const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((it, i) => { place(it); m.setMatrixAt(i, M.compose(Vp, Q, Sc)); if (color) m.setColorAt(i, color(it)); }); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); return m; };
  const hm = TREES.leafMaterial(false); hm.color.set('#5f7a3c');
  inst(TREES.hedge(3.5), hm, hedges, h => { Vp.set(h[0], hAt(h[0], h[1]) - .08, -h[1]); Q.setFromAxisAngle(Y, h[2]); Sc.set(h[3] / 3.5 * 1.04, h[4], h[4]); });
  const bm = TREES.leafMaterial(false); bm.color.set('#6f8f4a');
  inst(TREES.shrub(3), bm, bushes, b => { Vp.set(b[0], b[2] - .05, -b[1]); Q.setFromAxisAngle(Y, b[0] * 7); Sc.set(b[3], b[3], b[3]); });
  inst(TREES.flower(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), beds, f => { Vp.set(f[0], f[2], -f[1]); Q.setFromAxisAngle(Y, f[3] * 6.28); Sc.set(1.3, 1, 1.3); }, f => col(f[4]));
}
