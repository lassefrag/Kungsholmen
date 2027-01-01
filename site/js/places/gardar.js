// The courtyards and backyards between the houses: lawns, gravel and paver paths, beds, hedges and small trees, the bin shed,
// bikes by the doors, benches, a table, a play corner, the carpet-beating frame. Laid out beforehand by prep_gardar.py (gardar.json).
// Only the yards near the camera exist: one set of merged meshes per 200 m tile, made the first time you come close.
const DATA = await fetch('gardar.json?v=72').then(r => r.json()).catch(() => ({ yards: [] }));

export function build(K) {
  const { THREE, scene, gBase, merged, col, LOOK, TREES, solid } = K, t0 = performance.now();
  const TILE = 200, FAR = 215, NEAR = 95;
  const rnd = n => { const s = Math.sin(n * 127.1 + 31.7) * 43758.5453; return s - Math.floor(s); };

  // ---------- materials: one for the ground, one for all built things, one for the small near ones, one for all leaves
  const groundM = LOOK.ground(new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), '#include <color_fragment>');
  const solidM = LOOK.detail(new THREE.MeshLambertMaterial({ vertexColors: true }));
  const smallM = LOOK.detail(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  const leafM = TREES.leafMaterial(false);

  // ---------- templates
  const box = (w, h, d, x, y, z, c, rx = 0, ry = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); return [g.translate(x, y, z), () => col(c)]; };
  const cyl = (r0, r1, h, x, y, z, c, n = 7) => [new THREE.CylinderGeometry(r0, r1, h, n, 1, false).translate(x, y, z), () => col(c)];
  const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
  const rod = (a, b, r0, r1, c, n = 5) => { const d = V(...b).sub(V(...a)), L = d.length(), g = new THREE.CylinderGeometry(r1, r0, L, n, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return [g, () => col(c)]; };
  const flat = g => { const q = g.index ? g.toNonIndexed() : g, o = { p: q.attributes.position.array, n: q.attributes.normal.array, c: q.attributes.color.array }; if (q.attributes.uv) o.u = q.attributes.uv.array; return o; };
  const M = parts => flat(merged(parts));
  const cache = new Map(), tpl = (k, f) => cache.get(k) || cache.set(k, f()).get(k);

  // ---------- a growing buffer
  class Buf {
    constructor(uv) { this.uv = uv; this.n = 0; this.cap = 0; this.grow(3000); }
    grow(c) { const g = (o, k) => { const a = new Float32Array(c * k); if (o) a.set(o.subarray(0, this.n * k)); return a; }; this.P = g(this.P, 3); this.N = g(this.N, 3); this.C = g(this.C, 3); if (this.uv) this.U = g(this.U, 2); this.cap = c; }
    need(k) { if (this.n + k > this.cap) this.grow(Math.max(this.cap * 2, this.n + k)); }
    v(x, y, z, nx, ny, nz, r, g, b, u = 0, w = 0) { const i = this.n++ * 3; this.P[i] = x; this.P[i + 1] = y; this.P[i + 2] = z; this.N[i] = nx; this.N[i + 1] = ny; this.N[i + 2] = nz; this.C[i] = r; this.C[i + 1] = g; this.C[i + 2] = b; if (this.uv) { this.U[i / 3 * 2] = u; this.U[i / 3 * 2 + 1] = w; } }
    // a template at (x, y on the map, h up), turned a radians, scaled; tint multiplies its colours
    add(t, x, y, h, a = 0, sx = 1, sy = 1, sz = 1, tint = null) {
      const c = Math.cos(a), s = Math.sin(a), k = t.p.length / 3; this.need(k);
      for (let i = 0; i < k; i++) { const j = i * 3, px = t.p[j] * sx, py = t.p[j + 1] * sy, pz = t.p[j + 2] * sz, nx = t.n[j], nz = t.n[j + 2];
        this.v(x + px * c + pz * s, h + py, -y - px * s + pz * c, nx * c + nz * s, t.n[j + 1], -nx * s + nz * c, t.c[j] * (tint ? tint.r : 1), t.c[j + 1] * (tint ? tint.g : 1), t.c[j + 2] * (tint ? tint.b : 1), t.u ? t.u[i * 2] : 0, t.u ? t.u[i * 2 + 1] : 0); }
    }
    mesh(mat, cast) { if (!this.n) return null; const g = new THREE.BufferGeometry(), at = (a, k) => new THREE.BufferAttribute(a.slice(0, this.n * k), k);
      g.setAttribute('position', at(this.P, 3)); g.setAttribute('normal', at(this.N, 3)); g.setAttribute('color', at(this.C, 3)); if (this.uv) g.setAttribute('uv', at(this.U, 2)); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = 'gardar'; scene.add(m); return m; }
  }

  // ---------- flat ground pieces, cut small enough to follow the terrain
  const pts = a => { const o = []; for (let i = 0; i < a.length; i += 2) o.push(new THREE.Vector2(a[i] / 10, a[i + 1] / 10)); return o; };
  const drape = (B, rings, c, off, mottle = .05, max = 2.3) => {
    const outer = pts(rings[0]), holes = rings.slice(1).map(pts), faces = THREE.ShapeUtils.triangulateShape(outer, holes), all = outer.concat(...holes), m2 = max * max;
    const vert = p => { B.need(1); const k = 1 + mottle * (Math.sin(p.x * .71 + Math.sin(p.y * .43) * 2) * Math.sin(p.y * .62 + p.x * .19) * .6 + (rnd(p.x * 3.7 + p.y * 9.1) - .5)); B.v(p.x, gBase(p.x, p.y) + off, -p.y, 0, 1, 0, c.r * k, c.g * k, c.b * (2 - k)); };
    const rec = (a, b, d, depth) => {
      const e0 = a.distanceToSquared(b), e1 = b.distanceToSquared(d), e2 = d.distanceToSquared(a), e = Math.max(e0, e1, e2);
      if (e <= m2 || depth > 12) { const up = (b.x - a.x) * (d.y - a.y) - (b.y - a.y) * (d.x - a.x) > 0; vert(a); vert(up ? b : d); vert(up ? d : b); return; }
      if (e === e0) { const m = a.clone().add(b).multiplyScalar(.5); rec(a, m, d, depth + 1); rec(m, b, d, depth + 1); }
      else if (e === e1) { const m = b.clone().add(d).multiplyScalar(.5); rec(a, b, m, depth + 1); rec(a, m, d, depth + 1); }
      else { const m = d.clone().add(a).multiplyScalar(.5); rec(a, b, m, depth + 1); rec(m, b, d, depth + 1); }
    };
    for (const f of faces) rec(all[f[0]], all[f[1]], all[f[2]], 0);
  };
  // a strip along a line (map metres), w wide: edging round lawns and paths, soil in the beds
  const strip = (B, line, w, c, off, closed) => {
    const P = []; const n = line.length, last = closed ? n : n - 1;
    for (let i = 0; i < last; i++) { const a = line[i], b = line[(i + 1) % n], L = a.distanceTo(b), k = Math.max(1, Math.ceil(L / 2)); for (let j = 0; j < k; j++) P.push(a.clone().lerp(b, j / k)); }
    if (!closed) P.push(line[n - 1]);
    const m = P.length, S = P.map((p, i) => { const a = P[closed ? (i + m - 1) % m : Math.max(0, i - 1)], b = P[closed ? (i + 1) % m : Math.min(m - 1, i + 1)], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l * w / 2, ny = dx / l * w / 2; return [[p.x - nx, p.y - ny], [p.x + nx, p.y + ny]]; });
    const v = q => B.v(q[0], gBase(q[0], q[1]) + off, -q[1], 0, 1, 0, c.r, c.g, c.b);
    for (let i = 0; i < (closed ? m : m - 1); i++) { const a = S[i], b = S[(i + 1) % m]; B.need(6); v(a[0]); v(b[0]); v(b[1]); v(a[0]); v(b[1]); v(a[1]); }
  };

  // ---------- the things
  const WOOD = '#8a6a48', IRON = '#2e3432', GALV = '#8b9294', TRIM = '#d9d4c6';
  const shed = (w, d, v, snow) => tpl(`shed${w},${d},${v},${snow}`, () => {
    const wall = ['#7d2f24', '#86382a', '#7b807c', '#4e5553', '#a5824a', '#7d2f24'][v], trim = v === 2 || v === 3 ? '#c9c8c0' : TRIM, roof = snow ? '#e6eaec' : (v % 3 === 2 || v === 5 || v === 0 ? '#6f7045' : '#3b3d3e'), h = 2.2, p = [];
    p.push(box(w, h, d, 0, h / 2, 0, wall), box(w + .02, .14, d + .02, 0, .07, 0, '#5d5a54'));
    for (let x = -w / 2 + .15; x < w / 2; x += .3) p.push(box(.05, h - .14, .025, x, h / 2 + .07, d / 2 + .01, wall), box(.05, h - .14, .025, x, h / 2 + .07, -d / 2 - .01, wall));
    for (const x of [-1, 1]) for (const z of [-1, 1]) p.push(box(.1, h, .1, x * w / 2, h / 2, z * d / 2, trim));
    for (const x of w > 3 ? [-w / 4, w / 4] : [0]) p.push(box(1.06, 1.98, .05, x, 1.0, d / 2 + .03, trim), box(.94, 1.9, .05, x, .97, d / 2 + .05, v === 3 ? '#6f3026' : '#56544c'), box(.04, .16, .04, x + .32, 1.0, d / 2 + .09, IRON), box(.9, .05, .02, x, 1.55, d / 2 + .08, IRON), box(.9, .05, .02, x, .45, d / 2 + .08, IRON));
    p.push(box(w + .36, .09, d + .42, 0, h + .14, 0, '#2f3234', .07), box(w + .26, .07, d + .3, 0, h + .215, 0, roof, .07));
    return M(p); });
  const bikeT = tpl('bike', () => {
    const p = [], dark = '#1d1f20';
    for (const z of [-.54, .54]) { p.push([new THREE.TorusGeometry(.32, .024, 3, 10).rotateY(Math.PI / 2).translate(0, .34, z), () => col(dark)]); }
    const F = '#ffffff', T = (a, b, c = F) => p.push(rod([0, a[1], a[0]], [0, b[1], b[0]], .02, .02, c, 3));
    T([-.54, .34], [-.08, .3]); T([-.08, .3], [-.22, .82]); T([-.54, .34], [-.2, .74]); T([-.2, .74], [.36, .78]); T([-.08, .3], [.38, .7]); T([.54, .34], [.34, .9]); T([.34, .9], [.3, .98], '#8b9294');
    p.push(box(.09, .045, .26, 0, .86, -.24, dark), box(.46, .03, .03, 0, .99, .3, dark), rod([0, .34, -.54], [0, .66, -.62], .008, .008, '#303334', 3));
    return M(p); });
  const BIKE = ['#30383c', '#8c3b3c', '#40688c', '#688a66', '#b6babc', '#d6d0bf', '#262b2e', '#9a6a44'].map(col);
  const benchT = tpl('bench', () => { const p = []; for (const z of [-.14, .01, .16]) p.push(box(1.7, .04, .12, 0, .45, z, WOOD)); for (const y of [.66, .82]) p.push(box(1.7, .11, .035, 0, y, -.26 - (y - .66) * .2, WOOD)); for (const x of [-.72, .72]) p.push(box(.06, .45, .06, x, .22, .17, IRON), box(.06, .9, .06, x, .45, -.24, IRON), box(.06, .05, .46, x, .42, -.04, IRON)); return M(p); });
  const tableT = tpl('table', () => { const p = []; for (const z of [-.3, -.15, 0, .15, .3]) p.push(box(1.6, .04, .13, 0, .74, z, WOOD)); for (const s of [-1, 1]) { for (const z of [.62, .78]) p.push(box(1.6, .04, .13, 0, .45, s * z, WOOD)); for (const x of [-.62, .62]) p.push(rod([x, 0, s * .75], [x, .72, s * .22], .035, .035, '#6b5138', 4), box(.07, .06, .68, x, .7, s * .01, '#6b5138'), box(.07, .06, .8, x, .41, s * .4, '#6b5138')); } return M(p); });
  const frameT = tpl('frame', () => { const p = []; for (const x of [-1.2, 1.2]) p.push(cyl(.04, .045, 2.0, x, 1.0, 0, '#46524a'), box(.06, .06, 1.0, x, 1.98, 0, '#46524a'), box(.04, .04, .5, x, 1.82, 0, '#46524a', .5)); for (const z of [-.46, 0, .46]) p.push(box(2.4, .045, .045, 0, 2.02, z, GALV)); return M(p); });
  const lampT = tpl('lamp', () => M([cyl(.055, .065, .8, 0, .4, 0, '#2b302f'), cyl(.085, .075, .14, 0, .86, 0, '#e8dfc2'), cyl(.02, .12, .06, 0, .96, 0, '#2b302f')]));
  const potT = v => tpl('pot' + v, () => { const c = ['#9a5a3c', '#3a3d3e', '#8d8a82', '#a8643f'][v]; return M([cyl(.23, .16, .42, 0, .21, 0, c, 9), cyl(.25, .25, .05, 0, .42, 0, c, 9), cyl(.2, .2, .01, 0, .448, 0, '#3a2c20', 9)]); });
  const planterT = v => tpl('planter' + v, () => { const c = v % 2 ? '#6e5138' : '#55524c'; return M([box(1.5, .46, .52, 0, .25, 0, c), box(1.56, .05, .58, 0, .48, 0, v % 2 ? WOOD : '#77736b'), box(1.42, .02, .44, 0, .51, 0, '#3a2c20')]); });
  const sandT = (s, snow) => tpl(`sand${s},${snow}`, () => { const h = s / 2, p = [box(s, .06, s, 0, .06, 0, snow ? '#e8ebec' : '#c9b183')]; for (const k of [-1, 1]) p.push(box(s + .18, .24, .18, 0, .12, k * h, '#9a7a52'), box(.18, .24, s - .18, k * h, .12, 0, '#9a7a52')); if (!snow) p.push(cyl(.11, .08, .18, h * .4, .18, h * .3, '#8c3d33'), box(.3, .03, .09, -h * .3, .11, h * .45, '#3e5f7c', 0, .7), cyl(.22, .34, .16, -h * .35, .15, -h * .3, '#bda577', 8)); return M(p); });
  const swingT = tpl('swing', () => { const p = [], c = '#8c6b46'; for (const x of [-1.5, 1.5]) for (const z of [-.75, .75]) p.push(rod([x, 0, z], [x, 2.25, 0], .06, .05, c, 6)); p.push(rod([-1.65, 2.25, 0], [1.65, 2.25, 0], .065, .065, c, 6)); for (const x of [-.65, .65]) { p.push(box(.44, .045, .2, x, .5, 0, '#23272a')); for (const k of [-.2, .2]) p.push(box(.014, 1.72, .014, x + k, 1.37, 0, '#5b6063')); } return M(p); });
  const slideT = tpl('slide', () => { const p = [box(.8, .07, .8, 0, 1.15, 0, '#8c6b46')]; for (const x of [-.37, .37]) { for (const z of [-.37, .37]) p.push(box(.08, 1.9, .08, x, .95, z, '#8c6b46')); p.push(box(.05, .06, .82, x, 1.82, 0, '#8c3d33')); p.push(rod([x * .8, 0, -1.0], [x * .8, 1.15, -.42], .025, .025, GALV)); p.push(rod([x * .75, 1.3, .4], [x * .75, .42, 1.95], .025, .025, '#99a0a2'), rod([x * .75, .42, 1.95], [x * .75, .34, 2.3], .025, .025, '#99a0a2')); } for (let i = 1; i < 5; i++) p.push(box(.6, .03, .05, 0, i * .23, -1.0 + i * .116, GALV)); p.push(box(.54, .03, 1.78, 0, .73, 1.17, '#aab0b1', .515), box(.54, .03, .36, 0, .3, 2.12, '#aab0b1', .22)); return M(p); });

  // ---------- small trees: birch, ornamental cherry, lilac. A bare one for winter.
  const barkT = (k, snow) => tpl(`bark${k},${snow}`, () => {
    let s = k * 7 + 3; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, p = [], c = ['#cfccc2', '#5c4438', '#6a5c4c'][k];
    const twig = (a, dir, len, r, lvl) => { const d = V(...dir).normalize(), b = [a[0] + d.x * len, a[1] + d.y * len, a[2] + d.z * len]; p.push(rod(a, b, r, r * .6, lvl ? (k === 0 ? '#4c3d36' : c) : c, lvl ? 3 : 6)); if (snow && lvl === 1) p.push(rod([a[0], a[1] + r, a[2]], [b[0], b[1] + r, b[2]], r * .8, r * .4, '#e4e9ec', 3));
      if (lvl < 3) for (let i = 0; i < (lvl ? 3 : 4); i++) { const t = .45 + R() * .55, q = [a[0] + d.x * len * t, a[1] + d.y * len * t, a[2] + d.z * len * t], az = R() * 6.28; twig(q, [Math.cos(az) * .8, .35 + R() * (k === 2 ? 1.2 : .7), Math.sin(az) * .8], len * (.45 + R() * .2), r * .42, lvl + 1); } };
    if (k === 0) { twig([0, 0, 0], [.03, 1, .02], 3.6, .085, 0); for (const y of [.5, 1.1, 1.8, 2.4]) p.push(cyl(.083 - y * .012, .086 - y * .012, .09, .03 * y, y, .02 * y, '#2e2a27', 6)); }
    else if (k === 1) { twig([0, 0, 0], [0, 1, 0], 1.5, .11, 0); for (let i = 0; i < 4; i++) twig([0, 1.45, 0], [Math.cos(i * 1.6) * .8, .9, Math.sin(i * 1.6) * .8], 1.2, .05, 1); }
    else for (let i = 0; i < 5; i++) twig([Math.cos(i * 1.3) * .12, 0, Math.sin(i * 1.3) * .12], [Math.cos(i * 1.3) * .3, 1, Math.sin(i * 1.3) * .3], 1.7 + R() * .5, .035, 0);
    return M(p); });
  // in leaf the thin twigs would never be seen: stem and main limbs only
  const stemT = k => tpl('stem' + k, () => {
    const p = []; if (k === 0) { p.push(rod([0, 0, 0], [.08, 2.6, .05], .09, .055, '#d2cfc5', 7), rod([.08, 2.6, .05], [.05, 3.9, 0], .055, .02, '#d2cfc5')); for (const y of [.45, 1.05, 1.75]) p.push(cyl(.088 - y * .012, .09 - y * .012, .09, .03 * y, y, .019 * y, '#2e2a27', 7)); }
    else if (k === 1) { p.push(rod([0, 0, 0], [0, 1.4, 0], .12, .09, '#5c4438', 7)); for (let i = 0; i < 4; i++) p.push(rod([0, 1.35, 0], [Math.cos(i * 1.6) * .7, 2.4, Math.sin(i * 1.6) * .7], .06, .025, '#5c4438')); }
    else for (let i = 0; i < 5; i++) p.push(rod([Math.cos(i * 1.3) * .12, 0, Math.sin(i * 1.3) * .12], [Math.cos(i * 1.3) * .6, 1.8, Math.sin(i * 1.3) * .6], .045, .02, '#6a5c4c'));
    return M(p); });
  const leaves = (L, size, per) => flat(TREES.clumps(L, size, per));
  const crownT = [
    tpl('c0', () => leaves([[0, 3.3, 0, .85], [.45, 2.8, .2, .6], [-.45, 2.9, -.25, .65], [.05, 4.05, .05, .55], [-.1, 2.35, .4, .45]], .46, 46)),
    tpl('c1', () => leaves([[0, 2.55, 0, .9], [.8, 2.35, .2, .65], [-.75, 2.4, -.15, .7], [.1, 2.3, .8, .55], [-.1, 2.35, -.8, .55], [0, 3.1, 0, .55]], .48, 40)),
    tpl('c2', () => leaves([[0, 1.7, 0, .65], [.55, 1.45, .3, .5], [-.5, 1.55, -.3, .52], [.1, 2.1, -.2, .42], [-.3, 1.0, .5, .4], [.4, .9, -.4, .4]], .42, 46))];
  const bloomT = tpl('bloom', () => leaves([[.5, 2.05, .2, .18], [-.55, 2.0, -.1, .18], [.1, 2.5, -.2, .16], [.2, 1.8, .6, .16], [-.2, 1.8, -.6, .16], [-.35, 2.35, .3, .15]], .2, 60));
  const shrubT = [0, 1, 2].map(i => leaves([[0, .28, 0, .39], [.16 - i * .11, .48, .06 * i, .26]], .46, 24 + i * 4));
  const budT = leaves([[.12, .55, .08, .2], [-.18, .42, -.1, .17]], .17, 40);
  const hedgeT = flat(TREES.hedge(3.5));
  const tuftT = (() => { const g = TREES.tuft(6, .55, .2, 7), q = g.index ? g.toNonIndexed() : g; if (!q.attributes.normal) q.computeVertexNormals(); if (!q.attributes.color) q.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(q.attributes.position.count * 3).fill(1), 3)); const o = flat(q); for (let i = 0; i < o.n.length; i += 3) { o.n[i] = 0; o.n[i + 1] = 1; o.n[i + 2] = 0; } delete o.u; return o; })();
  const twigsT = snow => tpl('twigs' + snow, () => { const p = []; for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .12 + rnd(i) * .26, h = .35 + rnd(i + 20) * .35; p.push(rod([0, 0, 0], [Math.cos(a) * r, h, Math.sin(a) * r], .013, .006, '#5a4a3e', 3)); } if (snow) p.push([new THREE.SphereGeometry(.27, 7, 4).scale(1, .45, 1).translate(0, .42, 0), () => col('#e6ebee')]); return M(p); });

  // ---------- season colours
  const LOOKS = {
    sommar: { lawn: '#9dc47a', gravel: '#bda88a', paver: '#b9a193', edge: '#8d877c', soil: '#76492b', leaf: ['#7a9a52', '#587a42', '#86a45a', '#9aa568'], crown: ['#a9c46e', '#8aa85c', '#7d9e50'], bloom: null, flower: ['#e6e2d4', '#b8708a', '#8e82b4'] },
    var: { lawn: '#a8cc80', gravel: '#bda88a', paver: '#b9a193', edge: '#8d877c', soil: '#76492b', leaf: ['#93b45c', '#658a48', '#9cbc62', '#a8b870'], crown: ['#bbd478', '#eac3cc', '#8cae5a'], bloom: ['#eee9e2', '#f3d5dc', '#a98cbc'], flower: ['#f0dc78', '#eee9e2', '#a98cbc'] },
    host: { lawn: '#aab874', gravel: '#b4a084', paver: '#b09a8c', edge: '#868076', soil: '#6e442a', leaf: ['#a08c48', '#5f7440', '#a8663a', '#b89a58'], crown: ['#d8b84c', '#bd7440', '#a8a05a'], bloom: null, flower: ['#b88450', '#9a5548', '#c2a860'] },
    vinter: { lawn: '#eef3f6', gravel: '#d6d8d8', paver: '#cfd0d0', edge: '#b9bcbc', soil: '#d9dcdc', leaf: ['#b8c4b8', '#8fa290', '#c4cbc0', '#c8c4a8'], crown: null, bloom: null, flower: null } };

  // ---------- one yard into the buffers of its tile
  const make = (y, season, G, S, N, F, H) => {
    const L = LOOKS[season], snow = season === 'vinter', seed = y.c[0] * .13 + y.c[1] * .71;
    const lawn = col(L.lawn).multiplyScalar(.95 + rnd(seed) * .1), edge = col(L.edge);
    for (const q of y.L || []) { drape(G, q, lawn, .024, snow ? .02 : .2); for (const r of q) strip(G, pts(r), .07, edge, .04, true);
      // longer grass along the edges and in loose clumps
      if (!snow) { const o = pts(q[0]); for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length], len = a.distanceTo(b), n = Math.floor(len / .9); for (let j = 0; j < n; j++) { const u = (j + rnd(i * 17 + j + seed)) / n, k = rnd(i + j * 13.7 + seed); if (k < .6) continue; const inn = (k - .6) * 3.5, dx = (b.x - a.x) / len, dy = (b.y - a.y) / len, sg = THREE.ShapeUtils.isClockWise(o) ? -1 : 1, x = a.x + (b.x - a.x) * u - dy * sg * (.12 + inn), z = a.y + (b.y - a.y) * u + dx * sg * (.12 + inn), s = .3 + k * .25; N.add(tuftT, x, z, gBase(x, z), k * 40, s * 1.3, s * (season === 'var' && k > .9 ? .75 : .55), s * 1.3, col(season === 'host' ? '#a89c5e' : season === 'var' && k > .93 ? '#d8d488' : '#7c9a4c')); } } } }
    for (const q of y.G || []) drape(G, q, col(L.gravel), .032, .06);
    for (const q of y.V || []) { drape(G, q, col(L.paver), .034); for (const r of q) strip(G, pts(r), .1, edge, .045, true); }
    for (const b of y.B || []) {
      const type = b[0], line = pts(b.slice(1)); strip(G, line, .84, col(L.soil), .05, false);
      let i = 0;
      for (let k = 1; k < line.length; k++) { const a = line[k - 1], d = line[k], len = a.distanceTo(d), n = Math.max(1, Math.round(len / .72));
        for (let j = 0; j < n; j++, i++) {
          const x = a.x + (d.x - a.x) * (j + .5) / n + (rnd(i + seed) - .5) * .25, z = a.y + (d.y - a.y) * (j + .5) / n + (rnd(i * 3 + seed) - .5) * .25, h = gBase(x, z), r = rnd(x * 7 + z), s = 1.0 + r * .6;
          if (r > .97) continue;
          const kind = type === 0 ? (i % 7 < 4 ? 0 : 1) : type === 1 ? (i % 6 < 3 ? 2 : 0) : (i % 5 < 2 ? 3 : 1);
          if (kind === 3) N.add(tuftT, x, z, h, r * 6, s, s, s, col(snow ? '#c9bd98' : season === 'host' ? '#b89a5c' : '#8f9a56'));
          else if (snow && kind !== 1) S.add(twigsT(true), x, z, h, r * 6, s, s, s);
          else { H.add(shrubT[i % 3], x, z, h - .04, r * 6, s, s * (kind === 2 ? .9 : 1.05), s, col(L.leaf[kind])); if (kind === 2 && L.flower && r < .6) H.add(budT, x, z, h - .02, r * 9, s, s, s, col(L.flower[(type + b.length) % 3])); }
        }
      }
    }
    for (const it of y.I || []) {
      const [t, X, Y, deg, v1, v2] = it, x = X / 10, z = Y / 10, a = deg * Math.PI / 180, h = gBase(x, z), r = rnd(x * 3.1 + z), ca = Math.cos(a), sa = Math.sin(a), at = (u, w) => [x + u * ca + w * sa, z + u * sa - w * ca]; // local (along, front) to map
      const low = (w, d) => Math.min(h, gBase(...at(-w, -d)), gBase(...at(w, -d)), gBase(...at(-w, d)), gBase(...at(w, d)));
      if (t === 0) S.add(shed(v1 / 10, v2 / 10, it[6], snow), x, z, low(v1 / 20, v2 / 20) - .02, a);
      else if (t === 1) { const w = v1 / 10, n = Math.floor(w / .55);
        N.add(tpl('rail' + v1, () => { const p = [box(w, .05, .06, 0, .06, -.55, GALV)]; for (let i = 0; i <= n; i++) { const u = -w / 2 + i * w / n; p.push(box(.035, .5, .035, u, .25, -.78, GALV), box(.035, .035, .4, u, .48, -.6, GALV), box(.035, .5, .035, u, .25, -.42, GALV)); } return M(p); }), x, z, h, a);
        for (let i = 0; i < n; i++) { const q = rnd(v2 + i * 7.3); if (q < .36) continue; const [px, pz] = at(-w / 2 + (i + .5) * w / n, (rnd(i + v2) - .5) * .14); N.add(bikeT, px, pz, gBase(px, pz), a + (rnd(i * 5 + v2) - .5) * .12, 1, 1, 1, BIKE[Math.floor(q * 97) % BIKE.length]); if (snow) N.add(tpl('bsnow', () => M([box(.1, .05, .24, 0, .91, -.24, '#e8ecee'), box(.42, .05, .06, 0, 1.03, .3, '#e8ecee')])), px, pz, gBase(px, pz), a); } }
      else if (t === 2) S.add(benchT, x, z, h, a);
      else if (t === 3) { S.add(tableT, x, z, low(.8, .8), a); if (snow) S.add(tpl('tsnow', () => M([box(1.58, .06, .74, 0, .79, 0, '#e8ecee')])), x, z, low(.8, .8), a); }
      else if (t === 5) S.add(frameT, x, z, low(1.2, .1), a);
      else if (t === 6) { if (v1 === 1) { N.add(planterT(v2), x, z, h - .02, a); for (const u of [-.45, 0, .45]) { const [px, pz] = at(u, 0); if (snow) N.add(twigsT(true), px, pz, h + .48, u * 9, .6, .6, .6); else H.add(shrubT[(u > 0) + 1], px, pz, h + .44, u * 9 + r, .65, .7, .55, col(L.leaf[(v2 + (u > 0)) % 4])); } }
          else { N.add(potT(v2), x, z, h, a); if (snow) N.add(twigsT(true), x, z, h + .44, a, .7, .8, .7); else { H.add(shrubT[v2 % 3], x, z, h + .4, a, .7, .9, .7, col(L.leaf[v2 % 2])); if (L.flower) H.add(budT, x, z, h + .46, a, .8, .8, .8, col(L.flower[v2 % 3])); } } }
      else if (t === 7) N.add(lampT, x, z, h, a);
      else if (t === 8) { const k = v1, s = v2 / 100;
        S.add(snow ? barkT(k, true) : stemT(k), x, z, h - .05, a, s, s, s);
        if (!snow) { F.add(crownT[k], x, z, h - .05, a, s, s, s, col(L.crown[k]).multiplyScalar(.92 + r * .16)); if (L.bloom && k) F.add(bloomT, x, z, h - .05 - (k === 2 ? .2 : -.2) * s, a, s * (k === 2 ? 1 : 1.3), s, s * (k === 2 ? 1 : 1.3), col(L.bloom[k])); } }
      else if (t === 10) { const w = v1 / 10, hh = v2 / 100; F.add(hedgeT, x, z, h - .08, a, w / 3.5, hh, .7, col(snow ? '#94a294' : season === 'host' ? '#7e7a40' : '#62803e')); if (snow) S.add(tpl('hsnow' + v1, () => M([box(w - .15, .09, .48, 0, 0, 0, '#e8ecee')])), x, z, h - .07 + hh, a); }
      else if (t === 11) S.add(sandT(v1 / 10, snow), x, z, low(v1 / 20, v1 / 20), a);
      else if (t === 12) S.add(swingT, x, z, low(1.5, .7), a);
      else if (t === 13) S.add(slideT, x, z, h, a);
    }
  };

  // ---------- collision: sheds, racks, tables, the sandpit's edge, swings, benches, tree stems
  const tiles = new Map();
  for (const y of DATA.yards) {
    const key = Math.floor(y.c[0] / 10 / TILE) + ',' + Math.floor(y.c[1] / 10 / TILE); let t = tiles.get(key);
    if (!t) tiles.set(key, t = { yards: [], x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9, m: null });
    t.yards.push(y);
    const grow = (x, z) => { t.x0 = Math.min(t.x0, x); t.y0 = Math.min(t.y0, z); t.x1 = Math.max(t.x1, x); t.y1 = Math.max(t.y1, z); };
    for (const k of ['L', 'G', 'V']) for (const q of y[k] || []) for (let i = 0; i < q[0].length; i += 2) grow(q[0][i] / 10, q[0][i + 1] / 10);
    for (const it of y.I || []) {
      const [type, X, Y, deg, v1, v2] = it, x = X / 10, z = Y / 10, a = deg * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a); grow(x, z);
      const rect = (w, d) => { const c = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([u, v]) => [x + u * ca + v * sa, z + u * sa - v * ca]); c.forEach((p, i) => solid(...p, ...c[(i + 1) % 4])); };
      if (type === 0) rect(v1 / 20, v2 / 20); else if (type === 1) rect(v1 / 20, .85); else if (type === 2) solid(x - ca * .8, z - sa * .8, x + ca * .8, z + sa * .8); else if (type === 3) rect(.8, .78); else if (type === 8) rect(.12, .12); else if (type === 10) rect(v1 / 20, .3); else if (type === 11) rect(v1 / 20, v1 / 20); else if (type === 12) rect(1.5, .35); else if (type === 13) rect(.4, .4);
    }
  }

  // ---------- only what is near
  let season = null, first = true; const stats = window.__gardar = { yards: DATA.yards.length, tiles: tiles.size, built: 0, ms: 0, worst: 0 };
  const drop = t => { if (t.m) for (const m of t.m) if (m) { scene.remove(m); m.geometry.dispose(); } t.m = null; };
  const buildTile = t => {
    const s0 = performance.now(), G = new Buf(), S = new Buf(), N = new Buf(), F = new Buf(true), H = new Buf(true);
    for (const y of t.yards) make(y, season, G, S, N, F, H);
    t.m = [G.mesh(groundM, false), S.mesh(solidM, true), N.mesh(smallM, false), F.mesh(leafM, true), H.mesh(leafM, false)];
    stats.tri = stats.tri || [0, 0, 0, 0, 0]; [G, S, N, F, H].forEach((b, i) => stats.tri[i] += b.n / 3);
    const ms = performance.now() - s0; stats.built++; stats.ms += ms; stats.worst = Math.max(stats.worst, ms);
  };
  let wait = 0, lx = 0, ly = 0;
  K.TICKS.push(dt => {
    const now = K.season();
    if (now !== season) { season = now; for (const t of tiles.values()) drop(t); first = true; wait = 0; }
    if ((wait -= dt) > 0) return; wait = .2;
    const c = K.camera.position, cx = c.x, cy = -c.z; let next = null, nd = 1e9;
    if (Math.hypot(cx - lx, cy - ly) > 60) first = true; lx = cx; ly = cy; // jumped there: all of it at once
    for (const t of tiles.values()) {
      const d = Math.hypot(Math.max(t.x0 - cx, 0, cx - t.x1), Math.max(t.y0 - cy, 0, cy - t.y1));
      if (d < FAR && !t.m) { if (first) buildTile(t); else if (d < nd) { nd = d; next = t; } }
      if (t.m) { const [g, s, n, f, h] = t.m; for (const m of [g, s, f]) if (m) m.visible = d < FAR; if (n) n.visible = d < NEAR; if (h) h.visible = d < NEAR; }
    }
    if (next) buildTile(next);
    first = false;
  });
  stats.build = performance.now() - t0;
}
