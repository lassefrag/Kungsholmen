// Boulebar Rålambshov in Rålambshovsparken: the pavilion with its wooden terrace, and the boule courts to the north-west.
export function build(K) {
  const { THREE, scene, hAt, col, solid, LOOK, TREES } = K;
  let seed = 11; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  class Geo {
    constructor() { this.p = []; this.n = []; this.c = []; }
    tri(a, b, c, k, nor) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
      if (nor && x * nor[0] + y * nor[1] + z * nor[2] < 0) { const t = b; b = c; c = t; x = -x; y = -y; z = -z; }
      this.p.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) { this.n.push(x, y, z); this.c.push(k.r, k.g, k.b); } }
    quad(a, b, c, d, k, nor) { this.tri(a, b, c, k, nor); this.tri(a, c, d, k, nor); }
    box(x, y, h0, h1, sx, sz, a, k) { const c = Math.cos(a), s = Math.sin(a), q = (i, j, h) => [x + c * i * sx / 2 - s * j * sz / 2, h, -(y + s * i * sx / 2 + c * j * sz / 2)];
      for (const [i0, j0, i1, j1, nx, ny] of [[-1, -1, 1, -1, s, -c], [1, -1, 1, 1, c, s], [1, 1, -1, 1, -s, c], [-1, 1, -1, -1, -c, -s]]) this.quad(q(i0, j0, h0), q(i1, j1, h0), q(i1, j1, h1), q(i0, j0, h1), k, [nx, 0, -ny]);
      this.quad(q(-1, -1, h1), q(1, -1, h1), q(1, 1, h1), q(-1, 1, h1), k, [0, 1, 0]); }
    add(g, x, y, h, k, ry = 0) { g = g.index ? g.toNonIndexed() : g; const P = g.attributes.position, N = g.attributes.normal, c = Math.cos(ry), s = Math.sin(ry);
      for (let i = 0; i < P.count; i++) { const a = P.getX(i), b = P.getZ(i), u = N.getX(i), w = N.getZ(i); this.p.push(x + a * c + b * s, h + P.getY(i), -y - a * s + b * c); this.n.push(u * c + w * s, N.getY(i), -u * s + w * c); this.c.push(k.r, k.g, k.b); } }
    // a thin rod between two points in three coordinates
    rod(a, b, r, k) { const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz), ox = l > 1e-4 ? -dz / l * r : r, oz = l > 1e-4 ? dx / l * r : 0;
      this.quad([a[0] - ox, a[1], a[2] - oz], [a[0] + ox, a[1], a[2] + oz], [b[0] + ox, b[1], b[2] + oz], [b[0] - ox, b[1], b[2] - oz], k);
      this.quad([a[0], a[1] - r, a[2]], [a[0], a[1] + r, a[2]], [b[0], b[1] + r, b[2]], [b[0], b[1] - r, b[2]], k); }
    mesh(mat, cast = true) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; scene.add(m); return m; }
  }
  const S = new Geo(), GR = new Geo(), GL = new Geo(), CL = new Geo(), LT = new Geo(); // solid things, ground, glass, cloth (two-sided), lights

  const WALL = col('#e8e1cf'), BATTEN = col('#d8d0bc'), TRIM = col('#f6f3ea'), RED = col('#7c3528'), ROOF = col('#474d51'), SEAM = col('#5b6266'), DECK = col('#9b7a56'), WOOD = col('#8a6541'), WOODD = col('#5f432c'),
    TIMBER = col('#8b6b47'), GRAVEL = col('#d9d0bc'), WHITE = col('#f3f2ec'), CREAM = col('#efe6cc'), PRED = col('#a8382c'), IRON = col('#2a2f31'), ROPE = col('#b79d6d'), STEEL = col('#c7cbd0');

  // local frames: (u, v) -> game
  const frame = (ox, oy, ang) => { const c = Math.cos(ang), s = Math.sin(ang); const at = (u, v) => [ox + c * u - s * v, oy + s * u + c * v]; return { at, ang, p: (u, v, h) => { const q = at(u, v); return [q[0], h, -q[1]]; }, g: (u, v) => hAt(...at(u, v)),
    box: (u, v, h0, h1, su, sv, k, g = S, turn = 0) => { const q = at(u, v); g.box(q[0], q[1], h0, h1, su, sv, ang + turn, k); }, wall: (u0, v0, u1, v1) => { const a = at(u0, v0), b = at(u1, v1); solid(a[0], a[1], b[0], b[1]); } }; };
  const ring = (f, u, v, r, n = 6) => { for (let i = 0; i < n; i++) { const a = i / n * 6.283, b = (i + 1) / n * 6.283; f.wall(u + Math.cos(a) * r, v + Math.sin(a) * r, u + Math.cos(b) * r, v + Math.sin(b) * r); } };

  // ================= the boule courts
  const C = frame(216, -392.7, -.492);
  { // the gravel
    const vmax = u => Math.min(14.2, 6.6 + u * .72), N = 56;
    for (let i = 0; i < N; i++) { const u0 = -2 + 42.4 * i / N, u1 = -2 + 42.4 * (i + 1) / N, m = 16;
      for (let j = 0; j < m; j++) { const q = (u, j2) => { const v = -.7 + (vmax(u) + .7) * j2 / m; return C.p(u, v, C.g(u, v) + .07); }; const s = 1 + (R() - .5) * .05; GR.quad(q(u0, j), q(u1, j), q(u1, j + 1), q(u0, j + 1), GRAVEL.clone().multiplyScalar(s), [0, 1, 0]); } }
    for (let i = 0; i < 2600; i++) { const u = -1.8 + R() * 42, v = -.6 + R() * (vmax(u) + .4), r = .018 + R() * .022, h = C.g(u, v) + .078, a = R() * 6.3, k = col(['#bfb5a0', '#eee7d6', '#a89e8a'][i % 3]); GR.tri(C.p(u + Math.cos(a) * r, v + Math.sin(a) * r, h), C.p(u + Math.cos(a + 2.1) * r, v + Math.sin(a + 2.1) * r, h), C.p(u + Math.cos(a + 4.2) * r, v + Math.sin(a + 4.2) * r, h), k, [0, 1, 0]); }
  }
  const LW = 2.86, lanes = [];
  { // sleepers round fourteen lanes
    const vTop = i => Math.min(12.9, 6.2 + i * LW * .72);
    const beam = (u0, v0, u1, v1) => { const L = Math.hypot(u1 - u0, v1 - v0), n = Math.max(1, Math.ceil(L / 2)), t = Math.atan2(v1 - v0, u1 - u0); for (let i = 0; i < n; i++) { const um = u0 + (u1 - u0) * (i + .5) / n, vm = v0 + (v1 - v0) * (i + .5) / n, h = C.g(um, vm); C.box(um, vm, h - .1, h + .16, L / n + .012, .13, TIMBER.clone().multiplyScalar(.9 + R() * .2), S, t); } };
    for (let i = 0; i <= 14; i++) beam(i * LW, .8, i * LW, vTop(i));
    for (let i = 0; i < 14; i++) { const u0 = i * LW + .065, u1 = (i + 1) * LW - .065, a = vTop(i), b = vTop(i + 1); beam(u0, .8, u1, .8); beam(u0, a, u1, b); lanes.push([i * LW + LW / 2, (a + b) / 2]); }
  }
  // boules and the little wooden jack, lying where the last end finished
  const boules = [], jacks = [];
  for (const [i, [u, top]] of lanes.entries()) if ([0, 1, 3, 4, 6, 8, 9, 11, 12, 13].includes(i)) {
    const ju = u + (R() - .5) * 1.1, jv = i % 2 ? 2.4 + R() * 1.8 : top - 2.2 - R() * 1.5; jacks.push([ju, jv]);
    const n = 4 + (R() * 5 | 0); for (let k = 0; k < n; k++) { const a = R() * 6.3, d = .12 + R() * R() * 1.0; boules.push([Math.max(u - 1.25, Math.min(u + 1.25, ju + Math.cos(a) * d)), jv + Math.sin(a) * d * 1.3, k % 2]); }
  }
  // scoreboards on posts at the lane ends
  for (let i = 0; i < 14; i += 2) { const u = (i + 1) * LW, v = Math.min(12.9, 6.2 + (i + 1) * LW * .72) + .25, h = C.g(u, v);
    C.box(u, v, h, h + 1.35, .07, .07, WOODD); C.box(u, v, h + .92, h + 1.42, .72, .05, IRON); C.box(u, v, h + 1.42, h + 1.47, .8, .09, WOOD);
    for (const side of [-1, 1]) for (let r = 0; r < 2; r++) for (let k = 0; k < 7; k++) C.box(u - .27 + k * .09, v + side * .03, h + 1.02 + r * .2, h + 1.08 + r * .2, .045, .008, k <= (i + r * 3) % 7 ? (r ? PRED : col('#e6c65a')) : WHITE);
    ring(C, u, v, .08, 4); }
  // low rope fence
  { const rope = pts => { for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = [pts[i], pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 1.9));
      for (let j = 0; j < n; j++) { const at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], p = at(j / n), q = at((j + 1) / n), m = at((j + .5) / n), h0 = C.g(...p), h1 = C.g(...q);
        C.box(p[0], p[1], h0 - .05, h0 + .72, .09, .09, WOODD); C.box(p[0], p[1], h0 + .72, h0 + .76, .12, .12, WOOD);
        const top = C.p(m[0], m[1], (h0 + h1) / 2 + .5); S.rod(C.p(p[0], p[1], h0 + .66), top, .018, ROPE); S.rod(top, C.p(q[0], q[1], h1 + .66), .018, ROPE); }
      C.box(b[0], b[1], C.g(...b) - .05, C.g(...b) + .72, .09, .09, WOODD); C.wall(a[0], a[1], b[0], b[1]); } };
    rope([[-2.3, 6.2], [-2.3, -.9], [12.5, -.9]]); rope([[15.5, -.9], [31, -.9]]); rope([[34, -.9], [40.2, -.9]]);
    rope([[-2.3, 6.2], [10.5, 14.6], [22, 14.6]]); rope([[25, 14.6], [40.2, 14.6]]); }
  // barrels to stand a glass on, benches between them
  const barrel = (f, u, v) => { const q = f.at(u, v), h = hAt(...q); S.add(new THREE.CylinderGeometry(.29, .29, .9, 12, 1, true).applyMatrix4(new THREE.Matrix4()), q[0], q[1], h + .45, WOOD);
    S.add(new THREE.CylinderGeometry(.34, .34, .32, 12, 1, true), q[0], q[1], h + .45, col('#96704a')); for (const y of [.1, .28, .63, .82]) S.add(new THREE.CylinderGeometry(y > .2 && y < .7 ? .348 : .302, y > .2 && y < .7 ? .348 : .302, .05, 12, 1, true), q[0], q[1], h + y, IRON);
    S.add(new THREE.CircleGeometry(.4, 14).rotateX(-Math.PI / 2), q[0], q[1], h + .93, WOODD); ring(f, u, v, .36); };
  const bench = (f, u, v, back) => { const h = f.g(u, v); for (const s of [-.75, .75]) f.box(u + s, v, h, h + .42, .08, .42, IRON); for (const d of [-.13, .02, .17]) f.box(u, v + d, h + .42, h + .46, 1.8, .13, WOOD);
    for (const d of [.56, .74]) f.box(u, v + back * .26, h + d, h + d + .12, 1.8, .04, WOOD); for (const s of [-.75, .75]) f.box(u + s, v + back * .24, h + .42, h + .86, .06, .06, IRON); f.wall(u - .9, v, u + .9, v); };
  for (const u of [3, 9, 19, 26.5]) barrel(C, u, -.15);
  for (const u of [6, 22.5, 29, 37]) bench(C, u, -.3, -1);
  for (const u of [14, 19, 31, 36.5]) bench(C, u, 14.1, 1);
  barrel(C, 17, 13.8); barrel(C, 33.7, 13.8);

  // the big white tent over the eastern lanes
  { const u0 = 25.6, u1 = 40.3, v0 = -.5, v1 = 14.4, vm = (v0 + v1) / 2; let base = 0; for (const u of [u0, u1]) for (const v of [v0, v1]) base = Math.max(base, C.g(u, v));
    const eave = base + 2.75, ridge = base + 4.35, um = (u0 + u1) / 2, fab = col('#f4f3ee'), fab2 = col('#e4e3dd');
    for (const u of [u0, um, u1]) for (const v of [v0, vm, v1]) { if (v === vm && u !== u0 && u !== u1) continue; const h = C.g(u, v); C.box(u, v, h, v === vm ? ridge - .05 : eave, .1, .1, WHITE); C.box(u, v, h, h + .04, .34, .34, IRON); ring(C, u, v, .1, 4); }
    for (let i = 0; i < 6; i++) { const a = u0 - .3 + (u1 - u0 + .6) * i / 6, b = u0 - .3 + (u1 - u0 + .6) * (i + 1) / 6, k = i % 2 ? fab : fab2;
      for (const [v, s] of [[v0 - .3, -1], [v1 + .3, 1]]) { CL.quad(C.p(a, v, eave - .05), C.p(b, v, eave - .05), C.p(b, vm, ridge), C.p(a, vm, ridge), k, [0, 1, 0]);
        CL.quad(C.p(a, v, eave - .32), C.p(b, v, eave - .32), C.p(b, v, eave - .05), C.p(a, v, eave - .05), k); for (let n = 0; n < 3; n++) { const c = a + (b - a) * n / 3, d = a + (b - a) * (n + 1) / 3; CL.tri(C.p(c, v, eave - .32), C.p(d, v, eave - .32), C.p((c + d) / 2, v, eave - .46), k); } } }
    for (const u of [u0 - .3, u1 + .3]) CL.tri(C.p(u, v0 - .3, eave - .05), C.p(u, v1 + .3, eave - .05), C.p(u, vm, ridge), fab2);
    for (const v of [v0, v1]) S.rod(C.p(u0, v, eave - .06), C.p(u1, v, eave - .06), .035, WHITE);
    for (const u of [u0, um, u1]) { S.rod(C.p(u, v0, eave - .06), C.p(u, v1, eave - .06), .03, WHITE); }
    S.rod(C.p(u0, vm, ridge - .04), C.p(u1, vm, ridge - .04), .04, WHITE);
  }

  // ================= the pavilion: u along the ridge towards NNE, v to the west-north-west (the courts' side)
  const H = frame(272, -410.5, 1.147);
  const HL = 8, HW = 5.1; let FL = 0; for (const u of [-HL, 0, HL]) for (const v of [-HW, HW]) FL = Math.max(FL, H.g(u, v)); FL += .1;
  const EAVE = FL + 3.0, RIDGE = FL + 4.95;
  function facade(a, b, openings) {
    const p0 = H.at(...a), p1 = H.at(...b), len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), tx = (p1[0] - p0[0]) / len, ty = (p1[1] - p0[1]) / len, nx = ty, ny = -tx, N = [nx, 0, -ny], T = [tx, 0, -ty], Tm = [-tx, 0, ty];
    const q = (s, h, d) => [p0[0] + tx * s + nx * d, h, -(p0[1] + ty * s + ny * d)];
    const fr = (s0, s1, h0, h1, d, k, g = S) => { if (s1 - s0 > .005 && h1 - h0 > .005) g.quad(q(s0, h0, d), q(s1, h0, d), q(s1, h1, d), q(s0, h1, d), k, N); };
    const slab = (s0, s1, h0, h1, d0, d1, k) => { fr(s0, s1, h0, h1, d1, k); S.quad(q(s0, h1, d0), q(s1, h1, d0), q(s1, h1, d1), q(s0, h1, d1), k, [0, 1, 0]); S.quad(q(s0, h0, d0), q(s1, h0, d0), q(s1, h0, d1), q(s0, h0, d1), k, [0, -1, 0]); S.quad(q(s0, h0, d0), q(s0, h1, d0), q(s0, h1, d1), q(s0, h0, d1), k, Tm); S.quad(q(s1, h0, d0), q(s1, h1, d0), q(s1, h1, d1), q(s1, h0, d1), k, T); };
    const low = Math.min(H.g(...a), H.g(...b)) - .3, battens = (s0, s1, h0, h1) => { for (let s = s0 + .2; s < s1 - .05; s += .26) fr(s, s + .045, h0, h1, .015, BATTEN); };
    let at = 0;
    for (const [s0, w, type] of openings) { const s1 = s0 + w, h0 = type === 'door' ? FL : type === 'hatch' ? FL + 1.05 : FL + .75, h1 = FL + 2.45, D = -.16;
      fr(at, s0, low, EAVE, 0, WALL); battens(at, s0, low, EAVE); fr(s0, s1, low, h0, 0, WALL); battens(s0, s1, low, h0); fr(s0, s1, h1, EAVE, 0, WALL); battens(s0, s1, h1, EAVE); at = s1;
      for (const [s, n] of [[s0, T], [s1, Tm]]) S.quad(q(s, h0, 0), q(s, h1, 0), q(s, h1, D), q(s, h0, D), RED, n);
      S.quad(q(s0, h1, 0), q(s1, h1, 0), q(s1, h1, D), q(s0, h1, D), RED, [0, -1, 0]); S.quad(q(s0, h0, 0), q(s1, h0, 0), q(s1, h0, D), q(s0, h0, D), WOOD, [0, 1, 0]);
      fr(s0, s1, h0, h1, D, col(type === 'hatch' ? '#2a2420' : '#263540'), type === 'hatch' ? S : GL);
      if (type === 'hatch') { // shelves of bottles behind the counter, the counter, and a striped awning
        for (const y of [h0 + .55, h0 + 1.0]) { fr(s0 + .1, s1 - .1, y, y + .04, D + .04, WOOD); for (let s = s0 + .18; s < s1 - .2; s += .16) fr(s, s + .08, y + .04, y + .24 + R() * .1, D + .03, col(['#35603e', '#7a4b23', '#c9c2a8', '#8b2f28'][R() * 4 | 0])); }
        slab(s0 - .15, s1 + .15, h0 - .08, h0, 0, .42, WOOD);
        const n = Math.round(w / .32); for (let i = 0; i < n; i++) { const a0 = s0 - .25 + (w + .5) * i / n, a1 = s0 - .25 + (w + .5) * (i + 1) / n, k = i % 2 ? PRED : CREAM; CL.quad(q(a0, h1 + .42, .02), q(a1, h1 + .42, .02), q(a1, h1 - .02, 1.15), q(a0, h1 - .02, 1.15), k, [0, 1, 0]); CL.quad(q(a0, h1 - .2, 1.15), q(a1, h1 - .2, 1.15), q(a1, h1 - .02, 1.15), q(a0, h1 - .02, 1.15), k, N); }
      } else {
        const fw = .08, d1 = D + .05, mid = (s0 + s1) / 2, k = type === 'door' ? RED : TRIM;
        for (const s of w > 1.2 ? [s0, mid - fw / 2, s1 - fw] : [s0, s1 - fw]) fr(s, s + fw, h0, h1, d1, k);
        fr(s0, s1, h1 - fw, h1, d1, k); fr(s0, s1, h0, h0 + (type === 'door' ? .3 : fw), d1, k); fr(s0, s1, h1 - .55, h1 - .5, d1 - .005, TRIM);
        if (type === 'door') { for (const s of [mid - .14, mid + .1]) slab(s, s + .04, h0 + 1.0, h0 + 1.16, D, D + .1, STEEL); } else slab(s0 - .08, s1 + .08, h0 - .06, h0, 0, .1, TRIM);
        slab(s0 - .09, s0, h0, h1, 0, .035, RED); slab(s1, s1 + .09, h0, h1, 0, .035, RED); slab(s0 - .09, s1 + .09, h1, h1 + .1, 0, .06, RED);
      }
    }
    fr(at, len, low, EAVE, 0, WALL); battens(at, len, low, EAVE);
    slab(-.02, len + .02, EAVE - .22, EAVE - .06, 0, .05, TRIM);
    slab(-.05, .12, low, EAVE, 0, .06, RED); slab(len - .12, len + .05, low, EAVE, 0, .06, RED);
    solid(p0[0], p0[1], p1[0], p1[1]);
  }
  // walked round anticlockwise (seen from above) so that the outsides face out
  facade([-HL, HW], [-HL, -HW], [[.9, 1.5, 'win'], [4.0, 2.2, 'door'], [7.8, 1.5, 'win']]);
  facade([-HL, -HW], [HL, -HW], [[1.0, 1.6, 'win'], [3.8, 3.0, 'hatch'], [8.0, 3.0, 'hatch'], [12.4, 1.1, 'door'], [14.1, 1.2, 'win']]);
  facade([HL, -HW], [HL, HW], [[1.6, 1.8, 'win'], [6.8, 1.8, 'win']]);
  facade([HL, HW], [-HL, HW], [[.8, 1.7, 'win'], [3.2, 1.9, 'door'], [5.8, 1.7, 'win'], [8.3, 1.9, 'door'], [10.9, 1.7, 'win'], [13.3, 1.9, 'door']]);
  // gables and the sheet-metal roof with standing seams
  for (const [u, s] of [[-HL, -1], [HL, 1]]) { const n = [Math.cos(H.ang) * s, 0, -Math.sin(H.ang) * s]; S.tri(H.p(u, -HW, EAVE), H.p(u, HW, EAVE), H.p(u, 0, RIDGE - .06), WALL, n);
    for (let v = -HW + .26; v < HW; v += .26) { const top = EAVE + (RIDGE - .06 - EAVE) * (1 - Math.abs(v) / HW) - .04; if (top > EAVE + .05) H.box(u + s * .008, v, EAVE, top, .016, .045, BATTEN); } }
  for (const s of [-1, 1]) {
    const ov = HW + .55, he = EAVE - .12, u0 = -HL - .45, u1 = HL + .45, n = [-Math.sin(H.ang) * s, 2, -Math.cos(H.ang) * s];
    S.quad(H.p(u0, s * ov, he), H.p(u1, s * ov, he), H.p(u1, 0, RIDGE), H.p(u0, 0, RIDGE), ROOF, n);
    S.quad(H.p(u0, s * ov, he - .06), H.p(u1, s * ov, he - .06), H.p(u1, 0, RIDGE - .07), H.p(u0, 0, RIDGE - .07), col('#c9c0ac'), [-n[0], -2, -n[2]]);
    for (let u = u0; u <= u1 + .01; u += (u1 - u0) / 28) S.rod(H.p(u, s * ov, he + .025), H.p(u, 0, RIDGE + .025), .02, SEAM);
    S.quad(H.p(u0, s * ov, he - .18), H.p(u1, s * ov, he - .18), H.p(u1, s * ov, he + .01), H.p(u0, s * ov, he + .01), RED, [n[0], 0, n[2]]);
    for (const u of [u0, u1]) S.quad(H.p(u, s * ov, he - .16), H.p(u, 0, RIDGE - .16), H.p(u, 0, RIDGE + .03), H.p(u, s * ov, he + .03), RED);
    H.box(0, s * (ov + .06), he - .14, he - .03, u1 - u0, .13, IRON);
  }
  S.rod(H.p(-HL - .45, 0, RIDGE + .05), H.p(HL + .45, 0, RIDGE + .05), .09, SEAM);
  H.box(3.5, -1.6, RIDGE - 1.0, RIDGE + .3, .7, .7, col('#6c7377')); H.box(3.5, -1.6, RIDGE + .3, RIDGE + .42, .9, .9, IRON);
  // the sign: on the gable towards the park and over the doors towards the courts
  { const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 192; const x = cv.getContext('2d'); x.fillStyle = '#7c2f24'; x.fillRect(0, 0, 1024, 192); x.strokeStyle = '#f2ead6'; x.lineWidth = 8; x.strokeRect(14, 14, 996, 164);
    x.fillStyle = '#f6efdc'; x.font = 'bold 118px Georgia, "DejaVu Serif", serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('BOULEBAR', 512, 101);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const g = new THREE.BufferGeometry(), p = [], uv = [], ix = [];
    for (const [u, v, h, du, dv, w] of [[-HL - .06, 0, EAVE + .5, -1, 0, 3.8], [-1.0, HW + .1, EAVE - .32, 0, 1, 2.9]]) { const hh = w * 192 / 1024 / 2, ru = -dv, rv = du, b = p.length / 3;
      for (const [s, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(...H.p(u + ru * s * w / 2, v + rv * s * w / 2, h + y * hh)); uv.push((s + 1) / 2, (y + 1) / 2); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide })); m.receiveShadow = true; scene.add(m); }
  // wall lamps
  for (const u of [-5.6, -.4, 4.6]) { H.box(u, HW + .1, FL + 2.2, FL + 2.42, .16, .16, col('#ffd48a'), LT); H.box(u, HW + .1, FL + 2.42, FL + 2.5, .3, .26, IRON); }

  // ---------- wooden terrace
  const DECKP = [[251.4, -411.3], [258, -398.8], [262.5, -395.8], [268, -396.3], [272.5, -399.6], [281, -404], [284.8, -409], [280.6, -418.5], [276.6, -426], [271, -426.2], [261.5, -421.2], [256, -416]];
  const inside = (x, y) => { let c = false; for (let i = 0, j = DECKP.length - 1; i < DECKP.length; j = i++) { const a = DECKP[i], b = DECKP[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  for (let v = -18; v < 24; v += .28) { let k = DECK; for (let u = -20, i = Math.round(v / .28) % 3; u < 18; u += .6, i++) { // planks 1.8 m long, laid in short pieces to follow the outline
    if (i % 3 === 0) k = DECK.clone().multiplyScalar(.82 + R() * .3);
    const m = H.at(u + .3, v + .14); if (!inside(...m) || (Math.abs(u + .3) < HL - .35 && Math.abs(v) < HW - .2)) continue;
    const q = (a, b) => H.p(a, b, H.g(a, b) + .075); GR.quad(q(u, v), q(u + (i % 3 === 2 ? .585 : .6), v), q(u + (i % 3 === 2 ? .585 : .6), v + .265), q(u, v + .265), k, [0, 1, 0]); } }
  // a board along the edge of the terrace
  for (let i = 0; i < DECKP.length; i++) { const a = DECKP[i], b = DECKP[(i + 1) % DECKP.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L), ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    for (let j = 0; j < n; j++) { const q = (t, o) => { const x = a[0] + (b[0] - a[0]) * t - Math.sin(ang) * o, y = a[1] + (b[1] - a[1]) * t + Math.cos(ang) * o; return [x, hAt(x, y) + .09, -y]; }; GR.quad(q(j / n, -.3), q((j + 1) / n, -.3), q((j + 1) / n, .3), q(j / n, .3), WOOD, [0, 1, 0]); } }

  // ---------- cafe tables, chairs and parasols
  const chair = (x, y, a, k) => { const h = hAt(x, y) + .07, ex = Math.cos(a), ey = Math.sin(a); // a = the way the sitter looks
    S.box(x, y, h + .43, h + .47, .42, .42, a, k); for (const i of [-.17, .17]) for (const j of [-.17, .17]) S.box(x + ex * i - ey * j, y + ey * i + ex * j, h, h + .43, .035, .035, a, IRON);
    S.box(x - ex * .2, y - ey * .2, h + .62, h + .86, .035, .42, a, k); for (const j of [-.19, .19]) S.box(x - ex * .2 - ey * j, y - ey * .2 + ex * j, h + .47, h + .86, .035, .035, a, IRON); };
  const table = (x, y, rot, n = 4) => { const h = hAt(x, y) + .07; S.add(new THREE.CylinderGeometry(.38, .38, .04, 14), x, y, h + .74, col('#b08a5e')); S.add(new THREE.CylinderGeometry(.035, .035, .72, 6), x, y, h + .36, IRON); S.add(new THREE.CylinderGeometry(.22, .25, .04, 10), x, y, h + .02, IRON);
    S.add(new THREE.CylinderGeometry(.04, .035, .1, 8), x + .1, y + .05, h + .81, col('#e2b04a'));
    for (let i = 0; i < n; i++) { const a = rot + i * 6.283 / n; chair(x + Math.cos(a) * .68, y + Math.sin(a) * .68, a + Math.PI, i % 2 ? col('#9d3a2e') : col('#d8c9a4')); }
    for (let i = 0; i < 6; i++) solid(x + Math.cos(i * 1.047) * .42, y + Math.sin(i * 1.047) * .42, x + Math.cos((i + 1) * 1.047) * .42, y + Math.sin((i + 1) * 1.047) * .42); };
  const parasol = (x, y, k, r = 1.45) => { const h = hAt(x, y) + .07, n = 8, top = h + 2.75, rim = h + 2.25; S.add(new THREE.CylinderGeometry(.028, .028, 2.75, 6), x, y, h + 1.375, col('#cfcac0'));
    for (let i = 0; i < n; i++) { const a = i / n * 6.283 + .2, b = (i + 1) / n * 6.283 + .2, A = [x + Math.cos(a) * r, rim, -(y + Math.sin(a) * r)], B = [x + Math.cos(b) * r, rim, -(y + Math.sin(b) * r)];
      CL.tri(A, B, [x, top, -y], k, [0, 1, 0]); CL.quad([A[0], rim - .14, A[2]], [B[0], rim - .14, B[2]], B, A, k.clone().multiplyScalar(.93)); S.rod([x, top - .05, -y], A, .01, IRON); }
    S.add(new THREE.SphereGeometry(.05, 8, 6), x, y, top + .04, WOODD); };
  // [x, y, parasol: 0 none, 1 cream, 2 red]
  for (const [x, y, u] of [[255.3, -408.2, 1], [257.2, -404.6, 0], [259.3, -400.6, 2], [262.9, -398.3, 0], [259, -411, 2], [261.4, -406.8, 0], [260.3, -415.3, 1], [263.3, -419.6, 2], [266.9, -421.5, 0], [270.6, -423.3, 1], [274.4, -423.7, 2], [257.4, -413.6, 0]]) {
    table(x, y, x * 1.7, 3 + (Math.round(x) % 2)); if (u) parasol(x + .05, y + .02, u === 1 ? CREAM : PRED); }

  // ---------- planters with shrubs
  const bushes = [];
  const planter = (x, y, a, L = 1.7) => { const h = hAt(x, y); S.box(x, y, h, h + .58, L, .5, a, WOODD); S.box(x, y, h + .58, h + .64, L + .08, .58, a, WOOD); for (let s = -L / 2 + .3; s < L / 2; s += .42) bushes.push([x + Math.cos(a) * s, y + Math.sin(a) * s, h + .6, .34 + R() * .1]); solid(x - Math.cos(a) * L / 2, y - Math.sin(a) * L / 2, x + Math.cos(a) * L / 2, y + Math.sin(a) * L / 2); };
  const along = (a, b, gap) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]), n = Math.floor(L / gap); for (let i = 0; i < n; i++) planter(a[0] + (b[0] - a[0]) * (i + .5) / n, a[1] + (b[1] - a[1]) * (i + .5) / n, ang); };
  along([262, -421.6], [271, -426.4], 2.7); along([256.2, -416.4], [261.2, -421.1], 2.9); along([262.5, -395.5], [268.2, -396], 2.7); along([272.5, -399.4], [278, -402.2], 2.6);

  // ---------- poles with strings of lights over the terrace
  { const POLES = [[252, -410.8], [258.3, -399], [266, -396.2], [256.3, -416], [262, -421.3], [271, -426], [276.4, -425.8], [263.2, -408.5]], top = {};
    POLES.forEach(([x, y], i) => { const h = hAt(x, y); S.box(x, y, h, h + 3.3, .1, .1, 0, WOODD); S.box(x, y, h, h + .22, .34, .34, 0, IRON); top[i] = [x, h + 3.25, -y]; solid(x - .08, y, x + .08, y); });
    const house = (u, v) => H.p(u, v, EAVE - .1);
    const spans = [[top[0], top[1]], [top[1], top[2]], [top[0], top[3]], [top[3], top[4]], [top[4], top[5]], [top[5], top[6]], [top[7], top[1]], [top[7], top[3]], [top[7], top[0]], [top[7], house(-2, HW + .55)], [top[2], house(HL, HW + .5)], [top[7], house(4, HW + .55)], [top[4], house(-HL - .4, 2)], [top[6], house(-HL - .4, -HW)]];
    const bulb = new THREE.OctahedronGeometry(.055, 0);
    for (const [a, b] of spans) { const L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(3, Math.round(L / .65)), P = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(Math.PI * t) * Math.min(.55, L * .05), a[2] + (b[2] - a[2]) * t];
      for (let i = 0; i < n; i++) { const p = P(i / n), q = P((i + 1) / n); S.rod(p, q, .006, IRON); if (i) LT.add(bulb, p[0], -p[2], p[1] - .07, col('#ffe2a0')); } } }

  // ---------- outdoor bar on the courts' side, towards the north-east corner
  { const F = frame(264.3, -400.2 + .0, 1.147); // long side along the house
    // a small roofed counter
    const h = F.g(-.4, 0) + .07;
    F.box(-.4, 0, h, h + 1.05, 3.4, .6, RED); F.box(-.4, .05, h + 1.05, h + 1.12, 3.7, .9, WOOD); for (let s = -1.9; s < 1.2; s += .3) F.box(s, .31, h + .08, h + .98, .05, .03, TRIM);
    for (const u of [-2.05, 1.25]) for (const v of [-1.3, .35]) F.box(u, v, h, h + 2.5, .09, .09, WOODD);
    CL.quad(F.p(-2.4, .9, h + 2.4), F.p(1.6, .9, h + 2.4), F.p(1.6, -1.7, h + 2.75), F.p(-2.4, -1.7, h + 2.75), PRED, [0, 1, 0]);
    for (let i = 0; i < 12; i++) { const a = -2.4 + i / 3, b = a + 1 / 3; CL.quad(F.p(a, .9, h + 2.2), F.p(b, .9, h + 2.2), F.p(b, .9, h + 2.4), F.p(a, .9, h + 2.4), i % 2 ? CREAM : PRED); }
    F.box(-.4, -1.35, h, h + 1.6, 3.0, .3, WOODD); for (let s = -1.7; s < 1; s += .17) for (const y of [1.0, 1.6]) F.box(s, -1.2, h + y, h + y + .2 + R() * .1, .08, .08, col(['#35603e', '#7a4b23', '#c9c2a8', '#8b2f28'][R() * 4 | 0]));
    for (let s = -1.6; s < 1; s += .8) { F.box(s, .85, h + .72, h + .78, .34, .34, WOODD); F.box(s, .85, h, h + .72, .05, .05, IRON); }
    F.wall(-2.1, .45, 1.3, .45); F.wall(1.3, .45, 1.3, -1.45); F.wall(1.3, -1.45, -2.1, -1.45); F.wall(-2.1, -1.45, -2.1, .45);
  }
  // ---------- white tent roofs over the kitchen, and the long glazed pergola to the south-east
  const tentHut = (x, y, sx, sy) => { const F = frame(x, y, 1.147); let g = 0; for (const i of [-1, 1]) for (const j of [-1, 1]) g = Math.max(g, F.g(i * sx / 2, j * sy / 2));
    const e = g + 2.5, c = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < 4; i++) { const [a, b] = c[i], [d, f] = c[(i + 1) % 4]; CL.tri(F.p(a * sx / 2 * 1.08, b * sy / 2 * 1.08, e), F.p(d * sx / 2 * 1.08, f * sy / 2 * 1.08, e), F.p(0, 0, e + 1.25), WHITE, [0, 1, 0]); CL.quad(F.p(a * sx / 2 * 1.08, b * sy / 2 * 1.08, e - .25), F.p(d * sx / 2 * 1.08, f * sy / 2 * 1.08, e - .25), F.p(d * sx / 2 * 1.08, f * sy / 2 * 1.08, e), F.p(a * sx / 2 * 1.08, b * sy / 2 * 1.08, e), WHITE);
      const low = F.g(a * sx / 2, b * sy / 2) - .2; CL.quad(F.p(a * sx / 2, b * sy / 2, low), F.p(d * sx / 2, f * sy / 2, low), F.p(d * sx / 2, f * sy / 2, e), F.p(a * sx / 2, b * sy / 2, e), col(i % 2 ? '#e6e5df' : '#efeee9'));
      F.box(a * sx / 2, b * sy / 2, low, e, .12, .12, col('#b9bcbd')); F.wall(a * sx / 2, b * sy / 2, d * sx / 2, f * sy / 2); } };
  tentHut(265.4, -402.8, 3.2, 3.2); tentHut(283, -412.6, 4.6, 4.4);
  { const F = frame(281.8, -421.6, 1.147); let g = 0; for (const u of [-5, 5]) for (const v of [-2.4, 2.4]) g = Math.max(g, F.g(u, v)); const h = g + 2.5;
    for (const u of [-5, -2.5, 0, 2.5, 5]) { for (const v of [-2.4, 2.4]) { F.box(u, v, F.g(u, v), h, .1, .1, WHITE); ring(F, u, v, .09, 4); } S.rod(F.p(u, -2.4, h), F.p(u, 0, h + .55), .05, WHITE); S.rod(F.p(u, 0, h + .55), F.p(u, 2.4, h), .05, WHITE); }
    for (let i = 0; i < 8; i++) { const a = -5 + i * 1.25 + .05, b = a + 1.15; for (const s of [-1, 1]) CL.quad(F.p(a, s * 2.5, h + .03), F.p(b, s * 2.5, h + .03), F.p(b, 0, h + .6), F.p(a, 0, h + .6), col('#e9eeee'), [0, 1, 0]); }
    for (const v of [-2.4, 0, 2.4]) S.rod(F.p(-5.1, v, v ? h : h + .57), F.p(5.1, v, v ? h : h + .57), .05, WHITE);
    for (const [u, v] of [[-3, 0], [0, .2], [3, -.1]]) table(...F.at(u, v), u, 4); }
  // a few flower tubs and a menu board by the entrance
  { const [x, y] = H.at(-HL - 1.1, 2.4), h = hAt(x, y) + .07; S.box(x, y, h, h + 1.0, .6, .06, H.ang + 1.3, IRON); S.box(x, y, h + .1, h + .92, .5, .075, H.ang + 1.3, col('#33413a')); for (let i = 0; i < 6; i++) S.box(x, y, h + .2 + i * .11, h + .23 + i * .11, .22 + R() * .2, .08, H.ang + 1.3, WHITE); }
  for (const [u, v] of [[-HL - .6, -1.8], [-HL - .6, 1.5], [-5.6, HW + .55], [2.0, HW + .55]]) { const [x, y] = H.at(u, v), h = hAt(x, y) + .07; S.add(new THREE.CylinderGeometry(.3, .22, .5, 10), x, y, h + .25, col('#a85b3c')); bushes.push([x, y, h + .45, .34]); ring(H, u, v, .3, 5); }

  // ---------- meshes
  const stone = new THREE.MeshLambertMaterial({ vertexColors: true }); LOOK.detail(stone); S.mesh(stone);
  const gm = new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); LOOK.detail(gm); GR.mesh(gm, false);
  GL.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .15, metalness: .25 }), false);
  CL.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x1c1b18 }));
  LT.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }), false);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), Sc = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  const inst = (geo, mat, list, place, color) => { const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((it, i) => { place(it); m.setMatrixAt(i, M.compose(V, Q, Sc)); if (color) m.setColorAt(i, color(it)); }); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); return m; };
  const balls = [...boules.map(b => [b[0], b[1], .052, b[2] ? '#cfd3d8' : '#8d939b']), ...jacks.map(j => [j[0], j[1], .027, '#e0a33c'])];
  inst(new THREE.SphereGeometry(1, 10, 7), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .28, metalness: .65 }), balls, b => { V.set(...C.p(b[0], b[1], C.g(b[0], b[1]) + .07 + b[2])); Q.identity(); Sc.setScalar(b[2]); }, b => col(b[3]));
  const bm = TREES.leafMaterial(false); bm.color.set('#6f8f4a');
  inst(TREES.shrub(5), bm, bushes, b => { V.set(b[0], b[2] - .08, -b[1]); Q.setFromAxisAngle(Y, b[0] * 7); Sc.set(b[3], b[3], b[3]); });
}
