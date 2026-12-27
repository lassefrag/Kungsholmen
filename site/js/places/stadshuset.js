// Stockholms stadshus (Ragnar Östberg, 1923) with Borgargården, the arcade, the tower and Stadshusparken.
// Footprint, eave and ridge heights and the park layout are measured from the aerial photo and the laser scan.
export function build(K) {
  const { THREE, scene, hAt, LOOK, TREES } = K;
  const V2 = (x, y) => new THREE.Vector2(x, y), C = h => new THREE.Color(h);
  let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // ---------- one growing geometry per material
  class Bucket {
    constructor(tile) { this.p = []; this.n = []; this.u = []; this.c = []; this.tile = tile; }
    tri(a, b, c, col, uv) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-7) return; nx /= l; ny /= l; nz /= l;
      [a, b, c].forEach((q, i) => {
        this.p.push(q[0], q[1], q[2]); this.n.push(nx, ny, nz); this.c.push(col.r, col.g, col.b);
        if (uv) this.u.push(uv[i][0], uv[i][1]);
        else { const h = Math.hypot(nx, nz); if (h > .3) this.u.push((q[0] * nz - q[2] * nx) / h / this.tile, q[1] / this.tile); else this.u.push(q[0] / this.tile, q[2] / this.tile); }
      });
    }
    quad(a, b, c, d, col, uv) { this.tri(a, b, c, col, uv && [uv[0], uv[1], uv[2]]); this.tri(a, c, d, col, uv && [uv[0], uv[2], uv[3]]); }
    geo(geometry, col, m) { // any three.js geometry, placed by matrix m
      const g = geometry.index ? geometry.toNonIndexed() : geometry.clone(); if (m) g.applyMatrix4(m);
      const P = g.attributes.position.array, N = g.attributes.normal.array;
      for (let i = 0; i < P.length; i += 3) {
        this.p.push(P[i], P[i + 1], P[i + 2]); this.n.push(N[i], N[i + 1], N[i + 2]); this.c.push(col.r, col.g, col.b);
        const o = i - i % 9, ux = P[o + 3] - P[o], uy = P[o + 4] - P[o + 1], uz = P[o + 5] - P[o + 2], vx = P[o + 6] - P[o], vy = P[o + 7] - P[o + 1], vz = P[o + 8] - P[o + 2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, h = Math.hypot(nx, nz);
        if (h > .3 * Math.hypot(h, ny)) this.u.push((P[i] * nz - P[i + 2] * nx) / h / this.tile, P[i + 1] / this.tile); else this.u.push(P[i] / this.tile, P[i + 2] / this.tile);
      }
    }
    mesh(mat, cast = true) {
      if (!this.p.length) return; const g = new THREE.BufferGeometry();
      for (const [k, v, s] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.u, 2], ['color', this.c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, s));
      const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; scene.add(m);
    }
  }
  const brick = new Bucket(4), stone = new Bucket(2), copper = new Bucket(3), tile = new Bucket(3), glass = new Bucket(1), gold = new Bucket(1), ground = new Bucket(4), dark = new Bucket(1);

  // ---------- textures
  const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  // munktegel: 4 x 4 m, big hand-made bricks, monk bond (two stretchers, one header), every brick its own colour
  const brickT = canvas(1024, 1024, (x, W) => {
    x.fillStyle = '#84695c'; x.fillRect(0, 0, W, W);
    const rows = 40, rh = W / rows;
    for (let r = 0; r < rows; r++) {
      const widths = []; let s = 0; while (s < W - 1) { for (const w of [1024 / 14, 1024 / 14, 1024 / 28]) { widths.push(w); s += w; if (s >= W - 1) break; } }
      let u = ((r * 37) % 11) / 11 * 180 - 180;
      for (let k = 0; u < W; k++) {
        const w = widths[k % widths.length], q = R(), hue = 7 + R() * 12;
        let l = 24 + R() * 11, sat = 32 + R() * 14;
        if (q < .11) { l = 13 + R() * 5; sat = 16 + R() * 14; } else if (q > .94) { l = 38 + R() * 7; sat = 38; }
        const fill = `hsl(${hue},${sat}%,${l}%)`, y = r * rh;
        for (const o of [0, W]) { const a = u + o; if (a > W || a + w < 0) continue; x.fillStyle = fill; x.fillRect(a + 1.4, y + 1.6 + R() * .8, w - 2.6, rh - 3); x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(a + 1.4, y + rh - 4, w - 2.6, 2.4); x.fillStyle = 'rgba(255,225,205,.10)'; x.fillRect(a + 1.4, y + 1.6, w - 2.6, 2); }
        u += w;
      }
    }
    for (let i = 0; i < 9000; i++) { x.fillStyle = R() < .5 ? 'rgba(30,10,5,.25)' : 'rgba(220,170,140,.14)'; x.fillRect(R() * W, R() * W, 2 + R() * 3, 2); }
  });
  // standing-seam copper, patinated: 3 x 3 m
  const copperT = canvas(512, 512, (x, W) => {
    x.fillStyle = '#cfe4da'; x.fillRect(0, 0, W, W);
    for (let i = 0; i < 700; i++) { x.fillStyle = R() < .55 ? `rgba(70,110,100,${R() * .16})` : `rgba(235,250,240,${R() * .2})`; x.fillRect(R() * W, R() * W, 8 + R() * 40, 20 + R() * 90); }
    for (let k = 0; k < 6; k++) { const a = k * W / 6; x.fillStyle = 'rgba(30,60,55,.5)'; x.fillRect(a, 0, 4, W); x.fillStyle = 'rgba(255,255,255,.55)'; x.fillRect(a + 4, 0, 3, W); x.fillStyle = 'rgba(30,60,55,.28)'; x.fillRect(a, (k % 3) * 170 + 40, W / 6, 3); }
  });
  // pantiles: 3 x 3 m
  const tileT = canvas(512, 512, (x, W) => {
    const cw = W / 12, rh = W / 9;
    for (let j = 0; j < 9; j++) for (let i = 0; i < 12; i++) {
      x.fillStyle = `hsl(${9 + R() * 11},${48 + R() * 14}%,${34 + R() * 13}%)`; x.fillRect(i * cw, j * rh, cw + 1, rh + 1);
      const g = x.createLinearGradient(i * cw, 0, (i + 1) * cw, 0); g.addColorStop(0, 'rgba(40,10,0,.45)'); g.addColorStop(.35, 'rgba(255,200,170,.2)'); g.addColorStop(.7, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(40,10,0,.35)'); x.fillStyle = g; x.fillRect(i * cw, j * rh, cw, rh);
      x.fillStyle = 'rgba(30,8,0,.5)'; x.fillRect(i * cw, (j + 1) * rh - 5, cw, 5);
    }
  });
  // windows, four cells: 0 tall leaded, 1 arched, 2 small, 3 oak door
  const glassT = canvas(1024, 512, x => {
    const pane = (o, cols, rows) => {
      const g = x.createLinearGradient(o, 0, o + 256, 512); g.addColorStop(0, '#31434f'); g.addColorStop(.45, '#1b252d'); g.addColorStop(.6, '#2a3a46'); g.addColorStop(1, '#141c22'); x.fillStyle = g; x.fillRect(o, 0, 256, 512);
      x.strokeStyle = 'rgba(170,180,185,.45)'; x.lineWidth = 3; for (let i = 1; i < cols * 3; i++) { x.beginPath(); x.moveTo(o + i * 256 / (cols * 3), 0); x.lineTo(o + i * 256 / (cols * 3), 512); x.stroke(); }
      for (let j = 1; j < rows * 3; j++) { x.beginPath(); x.moveTo(o, j * 512 / (rows * 3)); x.lineTo(o + 256, j * 512 / (rows * 3)); x.stroke(); }
      x.fillStyle = '#d6cebb'; for (let i = 0; i <= cols; i++) x.fillRect(o + i * 244 / cols, 0, 12, 512); for (let j = 0; j <= rows; j++) x.fillRect(o, j * 500 / rows, 256, 12);
    };
    pane(0, 2, 5); pane(256, 2, 3); pane(512, 2, 2);
    x.fillStyle = '#4a3120'; x.fillRect(768, 0, 256, 512); x.fillStyle = '#2a1a10'; for (let i = 0; i < 8; i++) x.fillRect(768 + i * 32, 0, 3, 512); x.fillRect(893, 0, 7, 512);
    x.fillStyle = '#b8933e'; for (let j = 40; j < 512; j += 62) for (let i = 16; i < 256; i += 32) x.fillRect(768 + i - 3, j, 6, 6);
  });

  // ---------- colours
  const WHITE = C('#ffffff'), BR = WHITE, BRD = C('#c4b2ac'), GRAN = C('#9d978d'), GRAN2 = C('#827d76'), SAND = C('#cfc3ab'), TRIM = C('#d9d1c0'), CU = C('#8fbfab'), CUD = C('#6c9b8a'), DARKCU = C('#6d6864'),
    TILE = WHITE, GOLD = C('#f4c75a'), BRONZE = C('#2f3b35'), BLACK = C('#17130f'), PAVE = C('#c3bbae'), PATH = C('#c9c2b6'), GRASS = C('#4f6a32'), GRAVEL = C('#b0a48f'), WOOD = C('#7a4f30'), WATER = C('#35586a'), PLASTER = C('#a98a72');

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P3 = new THREE.Vector3(), E = new THREE.Euler();
  const at = (x, y, h, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) => M.compose(P3.set(x, h, -y), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(sx, sy, sz));
  const box = (B, col, x, y, h0, sx, sh, sy, ry = 0) => B.geo(new THREE.BoxGeometry(sx, sh, sy), col, at(x, y, h0 + sh / 2, ry));
  const cyl = (B, col, x, y, h0, r0, r1, h, n = 10, open = false, ry = 0) => B.geo(new THREE.CylinderGeometry(r1, r0, h, n, 1, open), col, at(x, y, h0 + h / 2, ry));
  const ball = (B, col, x, y, h, r, n = 8) => B.geo(new THREE.SphereGeometry(r, n, Math.max(5, n - 2)), col, at(x, y, h));
  const P = (x, y, h) => [x, h, -y];

  // ---------- walls the player cannot pass
  const solid = (a, b) => K.solid(a[0], a[1], b[0], b[1]);
  const ring = pts => pts.forEach((a, i) => solid(a, pts[(i + 1) % pts.length]));
  const post = (x, y, r, a = 0) => { const c = Math.cos(a) * r, s = Math.sin(a) * r; ring([[x - c + s, y - s - c], [x + c + s, y + s - c], [x + c - s, y + s + c], [x - c - s, y - s + c]]); };

  // ---------- a wall from a to b (seen from outside, a is to the left), with real openings
  function wallFrame(a, b) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L, nx = dy, ny = -dx;
    return { L, dx, dy, nx, ny, ang: Math.atan2(dy, dx), pt: (u, d = 0) => [a[0] + dx * u + nx * d, a[1] + dy * u + ny * d], xf: (u, v, d = 0) => [a[0] + dx * u + nx * d, v, -(a[1] + dy * u + ny * d)] };
  }
  function outline(o) { // counter-clockwise in (u, v)
    const u0 = o.u - o.w / 2, u1 = o.u + o.w / 2;
    if (!o.arch) return [[u0, o.v], [u1, o.v], [u1, o.v + o.h], [u0, o.v + o.h]];
    const r = o.w / 2, sp = o.v + o.h - r, out = [[u0, o.v], [u1, o.v]], n = o.n || 8;
    for (let k = 0; k <= n; k++) { const t = k / n * Math.PI; out.push([o.u + Math.cos(t) * r, sp + Math.sin(t) * r]); }
    return out;
  }
  function face(B, col, xf, contour, holes = [], d = 0) {
    const c = contour.map(p => V2(p[0], p[1])), h = holes.map(q => q.map(p => V2(p[0], p[1])));
    const tris = THREE.ShapeUtils.triangulateShape(c, h), all = c.concat(...h);
    for (const t of tris) { let [i, j, k] = t; const p = all[i], q = all[j], r = all[k]; if ((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x) < 0) [j, k] = [k, j]; B.tri(xf(all[i].x, all[i].y, d), xf(all[j].x, all[j].y, d), xf(all[k].x, all[k].y, d), col); }
  }
  const strip = (B, col, xf, A, Bp, dA, dB, closed = true) => { const n = A.length; for (let i = 0; i < (closed ? n : n - 1); i++) { const j = (i + 1) % n; B.quad(xf(A[i][0], A[i][1], dA), xf(A[j][0], A[j][1], dA), xf(Bp[j][0], Bp[j][1], dB), xf(Bp[i][0], Bp[i][1], dB), col); } };
  // a band standing out from the wall: front, top and underside
  function band(xf, u0, u1, v0, v1, d, col = TRIM, B = stone) {
    B.quad(xf(u0, v0, d), xf(u1, v0, d), xf(u1, v1, d), xf(u0, v1, d), col);
    B.quad(xf(u0, v1, d), xf(u1, v1, d), xf(u1, v1, -.05), xf(u0, v1, -.05), col);
    B.quad(xf(u0, v0, -.05), xf(u1, v0, -.05), xf(u1, v0, d), xf(u0, v0, d), col);
    B.quad(xf(u0, v0, -.05), xf(u0, v0, d), xf(u0, v1, d), xf(u0, v1, -.05), col);
    B.quad(xf(u1, v0, d), xf(u1, v0, -.05), xf(u1, v1, -.05), xf(u1, v1, d), col);
  }
  // glass set back in the wall, its reveals, a stone frame and a sill
  function window_(xf, o) {
    const pts = outline(o), depth = o.depth ?? .38, cell = o.cell ?? 0;
    strip(o.revB || brick, o.revC || BRD, xf, pts, pts, 0, -depth);
    const c = pts.map(p => V2(p[0], p[1])), u0 = o.u - o.w / 2;
    for (const t of THREE.ShapeUtils.triangulateShape(c, [])) {
      let [i, j, k] = t; const p = c[i], q = c[j], r = c[k]; if ((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x) < 0) [j, k] = [k, j];
      const uv = n => [(cell + .004 + .992 * (c[n].x - u0) / o.w) / 4, (c[n].y - o.v) / o.h];
      glass.tri(xf(c[i].x, c[i].y, -depth), xf(c[j].x, c[j].y, -depth), xf(c[k].x, c[k].y, -depth), WHITE, [uv(i), uv(j), uv(k)]);
    }
    const f = o.frame ?? .14;
    if (f > 0) {
      const r = o.w / 2, sp = o.v + o.h - r;
      const out = pts.map(([u, v]) => { if (o.arch && v >= sp - 1e-6) { const du = u - o.u, dv = v - sp, l = Math.hypot(du, dv) || 1; return [u + du / l * f, v + dv / l * f]; } return [u + Math.sign(u - o.u) * f, v < o.v + 1e-6 ? v - f * .3 : v + f]; });
      strip(stone, o.frameC || TRIM, xf, out, pts, .06, .06);
      strip(stone, o.frameC || TRIM, xf, out, out, 0, .06);
    }
    if (o.sill !== false) band(xf, u0 - .22, u0 + o.w + .22, o.v - .2, o.v, .17);
    if (o.hood) { // little stone gable with a gilded knob over the tall windows
      const t = o.v + o.h + f + .08, a = [u0 - .3, t], b = [u0 + o.w + .3, t], c2 = [o.u, t + o.hood];
      face(stone, TRIM, xf, [a, b, c2], [], .14); strip(stone, TRIM, xf, [a, b, c2], [a, b, c2], .14, 0);
      const g = xf(o.u, t + o.hood + .16, .1); gold.geo(new THREE.OctahedronGeometry(.17), GOLD, M.makeTranslation(...g));
    }
  }
  // notches: arched openings cut up from the lower edge (gates and the arcade)
  function wall(a, b, o) {
    const F = o.frame || wallFrame(a, b), xf = o.xf || F.xf, L = F.L, v0 = o.v0, v1 = o.v1, con = [[0, v0]];
    for (const n of o.notches || []) {
      const r = (n.u1 - n.u0) / 2, cx = (n.u0 + n.u1) / 2;
      if (n.spring > v0 + .01) con.push([n.u0, v0], [n.u0, n.spring]); else con.push([n.u0, n.spring]);
      for (let k = 1; k < 10; k++) { const t = Math.PI - k / 10 * Math.PI; con.push([cx + Math.cos(t) * r, n.spring + Math.sin(t) * r * (n.flat || 1)]); }
      con.push([n.u1, n.spring]); if (n.spring > v0 + .01) con.push([n.u1, v0]);
    }
    con.push([L, v0], [L, v1], [0, v1]);
    const ws = (o.windows || []).filter(w => w.u - w.w / 2 > .2 && w.u + w.w / 2 < L - .2);
    face(o.B || brick, o.col || BR, xf, con, ws.map(outline));
    for (const w of ws) window_(xf, w);
    return { F, xf, L };
  }
  // evenly spaced window axes along a wall
  const axes = (L, bay, margin = .8) => { const n = Math.max(1, Math.floor((L - 2 * margin) / bay)), s = (L - 2 * margin) / n; return Array.from({ length: n }, (_, i) => margin + s * (i + .5)); };
  const row = (us, v, w, h, o = {}) => us.map(u => ({ u, v, w, h, ...o }));
  const pairs = (us, v, w, h, o = {}) => us.flatMap(u => [{ u: u - w * .7, v, w, h, ...o }, { u: u + w * .7, v, w, h, ...o }]);
  // granite plinth following the ground, cornice under the eaves
  function plinth(a, b, h = 1.0, gaps = []) {
    const F = wallFrame(a, b), n = Math.max(1, Math.ceil(F.L / 4));
    const spans = []; let s = 0; for (const [g0, g1] of gaps) { spans.push([s, g0]); s = g1; } spans.push([s, F.L]);
    for (const [s0, s1] of spans) { const m = Math.max(1, Math.ceil((s1 - s0) / 4)); for (let i = 0; i < m && s1 - s0 > .1; i++) {
      const u0 = s0 + (s1 - s0) * i / m, u1 = s0 + (s1 - s0) * (i + 1) / m, g0 = hAt(...F.pt(u0, .1)), g1 = hAt(...F.pt(u1, .1)), d = .16;
      stone.quad(F.xf(u0, g0 - .5, d), F.xf(u1, g1 - .5, d), F.xf(u1, g1 + h, d), F.xf(u0, g0 + h, d), i % 2 ? GRAN : GRAN2);
      stone.quad(F.xf(u0, g0 + h, d), F.xf(u1, g1 + h, d), F.xf(u1, g1 + h, 0), F.xf(u0, g0 + h, 0), GRAN);
    } }
  }
  const cornice = (xf, L, v1) => { band(xf, -.1, L + .1, v1 - .35, v1, .42, TRIM); band(xf, 0, L, v1 - 1.0, v1 - .86, .16, BRD, brick); for (let u = .5; u < L - .3; u += .9) band(xf, u, u + .28, v1 - .66, v1 - .36, .24, BRD, brick); };

  // ---------- roofs: a gable between two eave lines; a0-a1 outer, b0-b1 inner (same direction)
  function gable(a0, a1, b0, b1, he, hr, matA, matB, o = {}) {
    const m0 = [(a0[0] + b0[0]) / 2, (a0[1] + b0[1]) / 2], m1 = [(a1[0] + b1[0]) / 2, (a1[1] + b1[1]) / 2];
    const slope = (e0, e1, mat) => {
      const B = mat === 'cu' ? copper : mat === 'dk' ? copper : tile, col = mat === 'cu' ? CU : mat === 'dk' ? DARKCU : TILE;
      const p = [P(e0[0], e0[1], he), P(e1[0], e1[1], he), P(m1[0], m1[1], hr), P(m0[0], m0[1], hr)];
      const L = Math.hypot(e1[0] - e0[0], e1[1] - e0[1]), s = Math.hypot(Math.hypot(e0[0] - m0[0], e0[1] - m0[1]), hr - he), t = B.tile;
      let uv = [[0, 0], [L / t, 0], [L / t, s / t], [0, s / t]];
      // face upwards whatever way round the corners came
      const ny = (p[1][2] - p[0][2]) * (p[2][0] - p[0][0]) - (p[1][0] - p[0][0]) * (p[2][2] - p[0][2]);
      if (ny < 0) B.quad(p[1], p[0], p[3], p[2], col, [uv[1], uv[0], uv[3], uv[2]]); else B.quad(p[0], p[1], p[2], p[3], col, uv);
    };
    slope(a0, a1, matA); slope(b0, b1, matB);
    cyl2(P(m0[0], m0[1], hr + .05), P(m1[0], m1[1], hr + .05), .18, matA === 'tile' ? stone : copper, matA === 'tile' ? C('#8a4a36') : matA === 'dk' ? DARKCU : CUD);
    for (const [e0, e1, mm] of [[a0, b0, m0], [a1, b1, m1]]) { // gable ends, both sides
      const p = P(e0[0], e0[1], he), q = P(e1[0], e1[1], he), r = P(mm[0], mm[1], hr);
      brick.tri(p, q, r, BR); brick.tri(q, p, r, BR);
    }
  }
  function cyl2(a, b, r, B, col) { // a round bar between two points (three.js coordinates)
    const v = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = v.length(), g = new THREE.CylinderGeometry(r, r, L, 5, 1);
    Q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); M.compose(P3.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), Q, S.set(1, 1, 1)); B.geo(g, col, M);
  }
  function dormer(x, y, h, ry, col = CUD) { box(copper, col, x, y, h, 1.3, 1.1, 1.3, ry); copper.geo(new THREE.ConeGeometry(1.1, .8, 4).rotateY(Math.PI / 4), col, at(x, y, h + 1.5, ry)); const f = [x + Math.sin(ry) * .68, y - Math.cos(ry) * .68]; box(dark, BLACK, f[0], f[1], h + .2, .7, .7, .08, ry); }
  function chimney(x, y, h0, h, ry = .15) { box(brick, BR, x, y, h0, 1.6, h, 1.0, ry); box(stone, TRIM, x, y, h0 + h, 1.9, .3, 1.3, ry); }

  // =====================================================================================
  // corners (game metres)
  const A = [1768.1, -514], Bc = [1776.5, -579.8], C1 = [1813, -575.6], D = [1842, -571.9], Ee = [1890, -565.8], Ew = [1894.5, -565.2], F = [1902.6, -553], G = [1894.9, -492.3];
  const yN = x => -514 + (x - 1768.1) * .1717;
  const NW = [1831.9, -516], NE = [1878.4, -508.1], SE = [1884, -549.4], S1 = [1842, -555.2], W2 = [1842, -550.5], W3 = [1835.2, -549.2], W4 = [1831.6, -526];
  const EAVE = 25.2;

  // ---------- south front: the Blue Hall end (west), tall windows
  {
    const G0 = 2.4;
    const f = wallFrame(Bc, C1), us = axes(f.L, 4.4, 1.5);
    wall(Bc, C1, { v0: .8, v1: 24, windows: [...row(us, G0 + 1.6, 1.1, 1.9, { cell: 2 }), ...row(us, G0 + 6.5, 1.5, 7.2, { arch: true, cell: 0, hood: 0 }), ...pairs(us, G0 + 16, .7, 1.3, { arch: true, cell: 1, frame: .1 })] });
    plinth(Bc, C1); cornice(f.xf, f.L, 24);
    solid(Bc, C1);
  }
  {
    const G0 = 2.2;
    const f = wallFrame(C1, D), us = axes(f.L, 3.7, 1.6);
    wall(C1, D, { v0: .8, v1: EAVE, windows: [...row(us, G0 + 1.5, 1.2, 2.3, { arch: true, cell: 1, frame: .22 }), ...row(us, G0 + 7.6, 1.35, 7.8, { cell: 0, hood: .9 }), ...pairs(us, G0 + 17.6, .65, 1.25, { arch: true, cell: 1, frame: .1 }), ...row(us, G0 + 20.3, 1.3, .8, { cell: 2, frame: .12, sill: false })] });
    plinth(C1, D); cornice(f.xf, f.L, EAVE); band(f.xf, 0, f.L, G0 + 5.4, G0 + 5.65, .15);
    solid(C1, D);
    wall(Ee, Ew, { v0: .8, v1: EAVE, windows: [{ u: 2.3, v: 8, w: .8, h: 3, cell: 0 }, { u: 2.3, v: 15, w: .8, h: 3, cell: 0 }] }); plinth(Ee, Ew); solid(Ee, Ew);
  }

  // ---------- the arcade: round arches on slim granite columns, a pillared hall through the south wing
  function column(x, y, g, hs, r = .24, ang = 0) {
    box(stone, GRAN2, x, y, g - .3, .8, .62, .8, ang);
    cyl(stone, GRAN2, x, y, g + .32, r * 1.45, r * 1.15, .22, 8);
    cyl(stone, GRAN, x, y, g + .5, r * 1.06, r * .9, hs - g - 1.0, 10, true);
    cyl(stone, GRAN2, x, y, hs - .52, r * 1.15, r * 1.15, .1, 8);
    stone.geo(new THREE.CylinderGeometry(.5, r * 1.1, .34, 4).rotateY(Math.PI / 4), SAND, at(x, y, hs - .25, ang));
    box(stone, SAND, x, y, hs - .1, .78, .14, .78, ang);
    post(x, y, .26, ang);
  }
  const G_ARC = 2.2, HS = G_ARC + 3.55, CEIL = G_ARC + 6.6;
  function arcade(a, b, o) {
    const f = wallFrame(a, b), n = Math.max(1, Math.round(f.L / 3.55)), s = f.L / n, cw = .5;
    const notches = Array.from({ length: n }, (_, i) => ({ u0: i * s + cw / 2, u1: (i + 1) * s - cw / 2, spring: HS, flat: .92 }));
    if (o.front) wall(a, b, { v0: HS, v1: EAVE, notches, windows: o.windows(f) });
    else face(brick, BR, f.xf, [[0, HS], ...notches.flatMap(q => [[q.u0, HS], ...Array.from({ length: 9 }, (_, k) => { const t = Math.PI - (k + 1) / 10 * Math.PI; return [(q.u0 + q.u1) / 2 + Math.cos(t) * (q.u1 - q.u0) / 2, HS + Math.sin(t) * (q.u1 - q.u0) / 2 * .92]; }), [q.u1, HS]]), [f.L, HS], [f.L, CEIL], [0, CEIL]]);
    // inner face and the underside of the arches
    const top = o.front ? CEIL : CEIL, back = x => f.xf(x[0], x[1], -.55);
    {
      const con = [[0, HS]];
      for (const q of notches) { con.push([q.u0, HS]); for (let k = 1; k < 10; k++) { const t = Math.PI - k / 10 * Math.PI; con.push([(q.u0 + q.u1) / 2 + Math.cos(t) * (q.u1 - q.u0) / 2, HS + Math.sin(t) * (q.u1 - q.u0) / 2 * .92]); } con.push([q.u1, HS]); }
      con.push([f.L, HS], [f.L, top], [0, top]);
      const c = con.map(p => V2(p[0], p[1]));
      for (const t of THREE.ShapeUtils.triangulateShape(c, [])) { let [i, j, k] = t; const p = c[i], q = c[j], r = c[k]; if ((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x) > 0) [j, k] = [k, j]; brick.tri(back(con[i]), back(con[j]), back(con[k]), BRD); }
      const under = con.slice(0, -2);
      strip(brick, BRD, f.xf, under, under, -.55, 0, false);
    }
    for (const q of notches) { // gilded boss in every spandrel and a stone rim round the arch
      const cx = (q.u0 + q.u1) / 2, r = (q.u1 - q.u0) / 2, inner = [], outer = [];
      for (let k = 0; k <= 10; k++) { const t = Math.PI - k / 10 * Math.PI; inner.push([cx + Math.cos(t) * r, HS + Math.sin(t) * r * .92]); outer.push([cx + Math.cos(t) * (r + .2), HS + Math.sin(t) * (r + .2) * .92]); }
      if (o.front) strip(brick, C('#e2d0ca'), f.xf, outer, inner, .07, .07, false);
    }
    for (let i = 0; i <= n; i++) { const u = Math.min(f.L - .28, Math.max(.28, i * s)), p = f.pt(u, -.27); column(p[0], p[1], hAt(p[0], p[1]), HS, o.r || .23, f.ang); }
    return f;
  }
  {
    const G0 = 2.2;
    const f = arcade(D, Ee, { front: true, windows: f => { const us = axes(f.L, 3.55, 0); return [...row(us.slice(0, -1), G0 + 7.8, 1.35, 7.6, { cell: 0, hood: .9 }), ...pairs(us, G0 + 17.6, .65, 1.25, { arch: true, cell: 1, frame: .1 }), ...row(us, G0 + 20.3, 1.3, .8, { cell: 2, frame: .12, sill: false })]; } });
    cornice(f.xf, f.L, EAVE); band(f.xf, 0, f.L, G0 + 6.45, G0 + 6.75, .2);
    // a small stone balcony with gilded rail in the middle of the front
    const u = f.L * .52; band(f.xf, u - 2.6, u + 2.6, G0 + 7.2, G0 + 7.5, .9); for (let k = -2.4; k <= 2.41; k += .4) cyl2(f.xf(u + k, G0 + 7.5, .82), f.xf(u + k, G0 + 8.45, .82), .03, gold, GOLD); cyl2(f.xf(u - 2.5, G0 + 8.45, .82), f.xf(u + 2.5, G0 + 8.45, .82), .06, gold, GOLD);
    for (const d of [-2.2, 2.2]) band(f.xf, u + d - .18, u + d + .18, G0 + 6.6, G0 + 7.2, .6);
  }
  {
    const f = arcade(SE, S1, { front: true, windows: f => { const us = axes(f.L, 4.2, 1); return [...row(us, 10, 1.3, 6.4, { arch: true, cell: 0 }), ...pairs(us, 18.6, .65, 1.3, { arch: true, cell: 1, frame: .1 }), ...row(us, 21.8, 1.1, .8, { cell: 2, frame: .1, sill: false })]; } });
    cornice(f.xf, f.L, EAVE); band(f.xf, 0, f.L, G_ARC + 6.45, G_ARC + 6.75, .18);
  }
  // middle row of columns, ceiling, end walls, floor
  const mid0 = [(D[0] + S1[0]) / 2 + .0, (D[1] + S1[1]) / 2], mid1 = [(Ee[0] + SE[0]) / 2, (Ee[1] + SE[1]) / 2];
  arcade(mid0, mid1, { r: .28 });
  {
    const d = [D[0], D[1] + .5], e = [Ee[0], Ee[1] + .5], se = [SE[0], SE[1] - .5], s1 = [S1[0], S1[1] - .5];
    brick.quad(P(s1[0], s1[1], CEIL), P(se[0], se[1], CEIL), P(e[0], e[1], CEIL), P(d[0], d[1], CEIL), C('#ffffff'));
    brick.u.length -= 12; for (let i = 0; i < 6; i++) brick.u.push(.5, .5); // plain lime-washed vault
    for (let i = brick.c.length - 18; i < brick.c.length; i++) brick.c[i] = [4.2, 4.6, 4.8][i % 3];
    for (let i = 1; i < 14; i++) { const t = i / 14, p = [d[0] + (e[0] - d[0]) * t, d[1] + (e[1] - d[1]) * t], q = [s1[0] + (se[0] - s1[0]) * t, s1[1] + (se[1] - s1[1]) * t]; cyl2(P(p[0], p[1], CEIL - .12), P(q[0], q[1], CEIL - .12), .16, stone, C('#5b4030')); } // oak beams
    for (const [a, b] of [[S1, D], [Ee, SE]]) {
      const w = wallFrame(a, b); wall(a, b, { v0: .8, v1: CEIL, windows: [{ u: w.L * .3, v: 2.3, w: 1.8, h: 3.3, arch: true, cell: 3, sill: false, frame: .3, depth: .25 }, { u: w.L * .7, v: 2.3, w: 1.8, h: 3.3, arch: true, cell: 3, sill: false, frame: .3, depth: .25 }] }); solid(a, b);
      face(brick, BR, w.xf, [[0, CEIL], [w.L, CEIL], [w.L, EAVE - 1], [0, EAVE - 1]], [], -.05);
    }
    for (let i = 0; i < 24; i++) for (let j = 0; j < 8; j++) {
      const q = (i, j) => { const t = i / 24, s = j / 8, x = (d[0] + (e[0] - d[0]) * t) * (1 - s) + (s1[0] + (se[0] - s1[0]) * t) * s, y = (d[1] - .7 + (e[1] - d[1]) * t) * (1 - s) + (s1[1] + .7 + (se[1] - s1[1]) * t) * s; return P(x, y, hAt(x, y) + .1); };
      ground.quad(q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1), (i + j) % 2 ? C('#bdb5a8') : C('#c6beb2'));
    }
  }

  // ---------- east front towards Klara sjö, north front with the gate, west front
  {
    const f = wallFrame(F, G), us = axes(f.L, 3.9, 1.2), g = 4.3;
    wall(F, G, { v0: 1, v1: EAVE, windows: [...row(us, g + 1.3, 1.1, 1.9, { cell: 2 }), ...row(us, g + 5.2, 1.4, 3.2, { cell: 1 }), ...row(us, g + 10.2, 1.4, 6, { arch: true, cell: 0 }), ...pairs(us, g + 17.6, .65, 1.25, { arch: true, cell: 1, frame: .1 })] });
    plinth(F, G, 1.2); cornice(f.xf, f.L, EAVE); solid(F, G);
  }
  const GX0 = 1853.4, GX1 = 1858.8;
  {
    // one straight north front, drawn from the north-east corner westwards
    const a = [1894.9, yN(1894.9)], b = [1804.4, yN(1804.4)], c = b; // both halves meet inside the north-west turret
    const f = wallFrame(a, b), uOf = x => (a[0] - x) / -f.dx, g0 = uOf(GX1), g1 = uOf(GX0), gg = 4.2;
    const us = axes(f.L, 3.9, 1.2), free = u => u < g0 - 1.4 || u > g1 + 1.4;
    wall(a, b, { v0: 1, v1: EAVE, notches: [{ u0: g0, u1: g1, spring: gg + 3.4 }], windows: [
      ...row(us.filter(free), gg + 1.2, 1.1, 1.8, { cell: 2 }), ...row(us.filter(free), gg + 4.8, 1.35, 3.4, { cell: 1 }),
      ...row(us, gg + 10, 1.4, 6.2, { arch: true, cell: 0 }), ...pairs(us, gg + 17.3, .65, 1.25, { arch: true, cell: 1, frame: .1 })] });
    plinth(a, b, 1.1, [[g0 - .4, g1 + .4]]); cornice(f.xf, f.L, EAVE); solid(a, f.pt(g0)); solid(f.pt(g1), b);
    { // granite gate surround with gilded sun above
      const cx = (g0 + g1) / 2, r = (g1 - g0) / 2, inn = [[g0, gg - .5]], out = [[g0 - .55, gg - .5]];
      for (let k = 0; k <= 12; k++) { const t = Math.PI - k / 12 * Math.PI; inn.push([cx + Math.cos(t) * r, gg + 3.4 + Math.sin(t) * r]); out.push([cx + Math.cos(t) * (r + .55), gg + 3.4 + Math.sin(t) * (r + .55)]); }
      inn.push([g1, gg - .5]); out.push([g1 + .55, gg - .5]);
      strip(stone, GRAN, f.xf, out, inn, .22, .22, false); strip(stone, GRAN2, f.xf, out, out, 0, .22, false); strip(stone, GRAN2, f.xf, inn, inn, .22, 0, false);
      const s = f.xf(cx, gg + 3.4 + r + 1.3, .15); gold.geo(new THREE.CircleGeometry(.55, 16), GOLD, at(s[0], -s[2], s[1], Math.atan2(f.nx, -f.ny)));
      for (let k = 0; k < 12; k++) { const t = k / 12 * Math.PI * 2; cyl2(f.xf(cx + Math.cos(t) * .65, s[1] + Math.sin(t) * .65, .12), f.xf(cx + Math.cos(t) * 1.05, s[1] + Math.sin(t) * 1.05, .12), .05, gold, GOLD); }
    }
    // west of the north-west turret
    const h = wallFrame(c, A), uw = axes(h.L, 3.9, 1.2);
    wall(c, A, { v0: .8, v1: 23.5, windows: [...row(uw, 4.4, 1.1, 1.8, { cell: 2 }), ...row(uw, 8, 1.35, 3.2, { cell: 1 }), ...row(uw, 13, 1.4, 5, { arch: true, cell: 0 }), ...pairs(uw, 19.6, .65, 1.25, { arch: true, cell: 1, frame: .1 })] });
    plinth(c, A, 1.1); cornice(h.xf, h.L, 23.5); solid(c, A);
    // the gate passage through the north wing
    const inA = [GX1, -516 + (GX1 - 1831.9) * .17], inB = [GX0, -516 + (GX0 - 1831.9) * .17], outB = [GX0, yN(GX0)], outA = [GX1, yN(GX1)];
    for (const [p, q] of [[outB, inB], [inA, outA]]) { const w = wallFrame(q, p); face(brick, BRD, w.xf, [[0, 1.5], [w.L, 1.5], [w.L, gg + 3.4], [0, gg + 3.4]]); solid(p, q); }
    for (let k = 0; k < 10; k++) { const t0 = k / 10 * Math.PI, t1 = (k + 1) / 10 * Math.PI, m = (GX0 + GX1) / 2, r = (GX1 - GX0) / 2, pt = (t, end) => { const x = m + Math.cos(t) * r; return P(x, end ? -516 + (x - 1831.9) * .17 : yN(x), gg + 3.4 + Math.sin(t) * r); }; brick.quad(pt(t0, 0), pt(t1, 0), pt(t1, 1), pt(t0, 1), C('#d8c8c2')); }
    for (let j = 0; j < 8; j++) { const q = (x, t) => { const y = yN(x) + 1 + (-516 + (x - 1831.9) * .17 - 1 - yN(x) - 1) * t; return P(x, y, hAt(x, y) + .1); }; ground.quad(q(GX0, j / 8), q(GX1, j / 8), q(GX1, (j + 1) / 8), q(GX0, (j + 1) / 8), PAVE); }
  }
  {
    const f = wallFrame(A, Bc), us = axes(f.L, 4.1, 1.4);
    wall(A, Bc, { v0: .6, v1: 23.5, windows: [...row(us, 4, 1.1, 1.9, { cell: 2 }), ...row(us, 7.8, 1.35, 3.2, { cell: 1 }), ...row(us, 12.8, 1.4, 5.2, { arch: true, cell: 0 }), ...pairs(us, 19.6, .65, 1.25, { arch: true, cell: 1, frame: .1 })] });
    plinth(A, Bc, 1.1); cornice(f.xf, f.L, 23.5); solid(A, Bc);
  }

  // ---------- Borgargården
  {
    const g = 3.6;
    const court = (a, b, wins, top = EAVE, notches) => { const f = wallFrame(a, b); wall(a, b, { v0: 1, v1: top, windows: wins(f), notches }); cornice(f.xf, f.L, top); if (!notches) { plinth(a, b, .7); solid(a, b); } return f; };
    { // north side, with the gate
      const f = wallFrame(NW, NE), g0 = (GX0 - NW[0]) / f.dx, g1 = (GX1 - NW[0]) / f.dx, us = axes(f.L, 3.8, .8), free = u => u < g0 - 1.2 || u > g1 + 1.2;
      court(NW, NE, () => [...row(us.filter(free), g + 1.2, 1.2, 2.6, { arch: true, cell: 1 }), ...row(us.filter(free), g + 5.4, 1.3, 2.8, { cell: 1 }), ...row(us, g + 10, 1.35, 6.2, { arch: true, cell: 0 }), ...pairs(us, g + 17.6, .65, 1.25, { arch: true, cell: 1, frame: .1 })], EAVE, [{ u0: g0, u1: g1, spring: g + 3.8 }]);
      plinth(NW, NE, .7, [[g0, g1]]); solid(NW, f.pt(g0)); solid(f.pt(g1), NE);
    }
    court(NE, SE, f => { const us = axes(f.L, 3.8, 1); return [...row(us, g + .9, 1.5, 3.2, { arch: true, cell: 1, frame: .26 }), ...row(us, g + 5.6, 1.3, 2.6, { cell: 1 }), ...row(us, g + 10, 1.35, 6.2, { arch: true, cell: 0 }), ...pairs(us, g + 17.6, .65, 1.25, { arch: true, cell: 1, frame: .1 })]; });
    // west side: the entrance to the Blue Hall under a blank wall with a few high windows
    court(W3, W4, f => { const us = axes(f.L, 4.4, 1.6); return [...row(us, g + .2, 2.4, 4.4, { arch: true, cell: 3, frame: .35, sill: false }), ...row(us, g + 9, 1.5, 8, { arch: true, cell: 0 }), ...row(us, g + 19, 1.2, 1.2, { cell: 2 })]; });
    court(W4, NW, f => [...row([f.L / 2], g + 6, 1.3, 4, { arch: true, cell: 0 }), ...row([f.L / 2], g + 14, 1.3, 4, { arch: true, cell: 0 })]);
    court(S1, W2, () => [{ u: 2.3, v: 9, w: 1.2, h: 4, arch: true, cell: 0 }, { u: 2.3, v: 16, w: 1.2, h: 3, cell: 0 }]);
    court(W2, W3, f => row(axes(f.L, 3, .5), 9, 1.2, 4, { arch: true, cell: 0 }));
    // stone steps and balcony at the Blue Hall entrance
    const f = wallFrame(W3, W4), a = Math.atan2(f.dy, f.dx), m = f.pt(f.L / 2, .9);
    for (let k = 0; k < 3; k++) { const p = f.pt(f.L / 2, 1.6 - k * .5); box(stone, k % 2 ? GRAN : GRAN2, p[0], p[1], hAt(...f.pt(f.L / 2, 2)) - .3, f.L * .7, .45 + k * .14, .55, a); }
    band(f.xf, 2, f.L - 2, g + 6.3, g + 6.65, .7); for (let u = 2.2; u < f.L - 2; u += .45) cyl2(f.xf(u, g + 6.65, .62), f.xf(u, g + 7.6, .62), .035, dark, BLACK); cyl2(f.xf(2, g + 7.6, .62), f.xf(f.L - 2, g + 7.6, .62), .07, gold, GOLD);
    // courtyard paving: granite setts in a chequer, draped on the ground
    for (let i = 0; i < 22; i++) for (let j = 0; j < 20; j++) {
      const q = (i, j) => { const t = i / 22, s = j / 20, top = [1831.4 + 47.4 * t, -515.6 + 7.8 * t], bot = [1836 + 48.4 * t, -556 + 6.8 * t], x = top[0] + (bot[0] - top[0]) * s, y = top[1] + (bot[1] - top[1]) * s; return P(x, y, hAt(x, y) + .09); };
      ground.quad(q(i, j), q(i, j + 1), q(i + 1, j + 1), q(i + 1, j), (i % 5 === 2 || j % 5 === 2) ? C('#cfc8bc') : ((i * 7 + j * 3) % 5 ? C('#c3bbaf') : C('#bab2a6')));
    }
  }

  // ---------- roofs
  const roofPair = (a0, a1, b0, b1, he, hr, m1, m2) => gable(a0, a1, b0, b1, he, hr, m1, m2);
  roofPair([1812, -576.6], [1896, -565.8], [1812, -558.6], [1896, -547.2], EAVE, 32.6, 'cu', 'tile');           // south wing
  roofPair([1803, yN(1803) + .5], [1895, yN(1895) + .5], [1807, -520.6], [1881, -508.1], EAVE, 32.2, 'tile', 'tile'); // north wing
  roofPair([1903.2, -553.5], [1895.3, -493.5], [1885, -550.2], [1878, -508], EAVE, 32.4, 'cu', 'tile');            // east wing
  roofPair([1815.2, -567.5], [1809.6, -510], [1840.6, -563.5], [1831.6, -511], EAVE, 33.6, 'dk', 'dk');            // the dark roof of the Golden Hall block
  // walls of that block above the lower roofs
  { const pts = [[1815.2, -567.5], [1840.4, -564], [1831.6, -511], [1809.6, -513]]; for (let i = 0; i < 4; i++) { const w = wallFrame(pts[i], pts[(i + 1) % 4]); face(brick, BR, w.xf, [[0, 22], [w.L, 22], [w.L, EAVE], [0, EAVE]], [], -.15); band(w.xf, 0, w.L, EAVE - .3, EAVE, .3); } }
  for (let y = -520; y > -560; y -= 5.2) { const x = 1812.8 - (y + 510) * .098; dormer(x, y, 27.2, -Math.PI / 2 - .12, DARKCU); }
  // west block: a rim of tiled roofs, a pale terrace, a glazed band and the copper roof over the Blue Hall
  const xw = y => 1768.1 + (-514 - y) * .128;
  gable([xw(-514) - .4, -513.6], [xw(-579.8) - .4, -580.2], [xw(-514) + 7, -513], [xw(-579.8) + 7, -579], 23.5, 27.4, 'tile', 'tile');
  gable([xw(-514), -513.7], [1802, yN(1802) + .4], [xw(-520), -520], [1802, -514.2], 23.5, 26.8, 'tile', 'tile');
  gable([xw(-579.8), -580.2], [1813, -576], [xw(-573), -572.2], [1813, -567.8], 23.8, 27.6, 'tile', 'tile');
  stone.quad(P(1773.6, -514, 23.9), P(1780.6, -574, 23.9), P(1815, -569, 23.9), P(1809, -510, 23.9), C('#b9b7ae'));
  for (let i = 0; i < 8; i++) { const y = -524 - i * 6, x = xw(y) + 9.3; box(stone, C('#d8d5cc'), x, y, 23.9, 1.4, 1.0, 2.2, .128); box(dark, BLACK, x + .72, y, 24.1, .08, .6, 1.4, .128); }
  {
    const o = [[1782.6, -521.5], [1788.4, -567.2], [1815, -564], [1809.6, -518]], i = o.map(([x, y]) => { const c = [1799, -543]; return [c[0] + (x - c[0]) * .9, c[1] + (y - c[1]) * .9]; }), r0 = [1799.6, -537], r1 = [1801.6, -550];
    for (let k = 0; k < 4; k++) { const a = o[k], b = o[(k + 1) % 4], c = i[(k + 1) % 4], d = i[k]; // glazing
      glass.quad(P(a[0], a[1], 24.2), P(b[0], b[1], 24.2), P(c[0], c[1], 27.8), P(d[0], d[1], 27.8), C('#b8d4e0'), [[.51, 0], [.74, 0], [.74, 1], [.51, 1]]);
      for (let m = 0; m <= 1.001; m += .08) cyl2(P(a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m, 24.25), P(d[0] + (c[0] - d[0]) * m, d[1] + (c[1] - d[1]) * m, 27.85), .08, stone, C('#aab4b6')); }
    const h = (p, z) => P(p[0], p[1], z), Z = 27.8, T = 32.6;
    const up = (a, b, c) => { const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]); if (ny < 0) copper.tri(a, c, b, CU); else copper.tri(a, b, c, CU); };
    up(h(i[0], Z), h(i[3], Z), h(r0, T)); up(h(i[1], Z), h(i[2], Z), h(r1, T));
    up(h(i[0], Z), h(i[1], Z), h(r1, T)); up(h(i[0], Z), h(r1, T), h(r0, T)); up(h(i[3], Z), h(i[2], Z), h(r1, T)); up(h(i[3], Z), h(r1, T), h(r0, T));
    for (const [a, b] of [[i[0], r0], [i[3], r0], [i[1], r1], [i[2], r1]]) cyl2(h(a, Z + .08), h(b, T + .08), .2, copper, CUD); cyl2(h(r0, T + .08), h(r1, T + .08), .2, copper, CUD);
  }
  chimney(1795, -510, 24, 6, .17); for (const [x, y] of [[1871, -499.3], [1884, -495.6], [1823, -509.2]]) chimney(x, y, 29, 4.4, .17);
  for (const [x, y, ry] of [[1850, -569.4, .128], [1866, -567.3, .128], [1880, -565.6, .128]]) dormer(x, y, 27.3, ry);
  for (let x = 1822; x < 1890; x += 9) dormer(x, yN(x) - 3.4, 27.4, Math.PI + .17);
  for (let y = -505; y > -545; y -= 10) dormer(1895.3 + (-500 - y) * .128, y, 27.4, Math.PI / 2 + .128);

  // ---------- turrets with copper hoods and gilded finials
  function turret(x, y, r, g, h, o = {}) {
    const n = 8, rot = Math.PI / 8 + .15;
    { const tg = new THREE.CylinderGeometry(r * .96, r, h - g + .5, n, 1, true).toNonIndexed(); tg.computeVertexNormals(); brick.geo(tg, BR, at(x, y, (g - .5 + h) / 2, rot)); }
    cyl(stone, GRAN, x, y, g - .5, r * 1.06, r * 1.06, 1.6, n, true, rot);
    cyl(stone, TRIM, x, y, h - 3.6, r * 1.05, r * 1.05, .3, n, false, rot);
    for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2 + rot + Math.PI / n, d = r * .9, px = x + Math.sin(a) * d, py = y - Math.cos(a) * d; box(stone, TRIM, px, py, h - 3, .75, 1.9, .18, a); box(dark, BLACK, px + Math.sin(a) * .09, py - Math.cos(a) * .09, h - 2.85, .42, 1.6, .1, a); }
    cyl(stone, TRIM, x, y, h - .35, r * 1.02, r * 1.16, .45, n, false, rot);
    const prof = o.cone ? [[1.15, 0], [.75, .7], [.35, 1.5], [.08, 2.6]] : [[1.2, 0], [1.02, .25], [.98, .9], [.86, 1.5], [.56, 2.0], [.3, 2.35], [.2, 3.0], [.3, 3.2], [.07, 3.9], [0, 4.0]];
    copper.geo(new THREE.LatheGeometry(prof.map(([a, b]) => V2(a * r, b * r * .62)), n).toNonIndexed(), o.cone ? DARKCU : CU, at(x, y, h + .1, rot));
    const t = h + .1 + prof[prof.length - 1][1] * r * .62;
    ball(gold, GOLD, x, y, t + .3, .38); cyl(gold, GOLD, x, y, t + .5, .06, .03, 2.0, 5); ball(gold, GOLD, x, y, t + 2.0, .18, 6);
    if (!o.cone) cyl(gold, GOLD, x, y, h + .15, r * 1.21, r * 1.21, .22, n, true, rot);
    ring(Array.from({ length: 8 }, (_, k) => { const a = k / 8 * Math.PI * 2 + rot; return [x + Math.sin(a) * r * 1.04, y - Math.cos(a) * r * 1.04]; }));
  }
  turret(1804.6, -505.8, 3.0, 3.6, 32.5);
  turret(1815, -576.8, 2.8, 2.1, 33);
  turret(1834.4, -520.8, 2.5, 3.6, 32);
  turret(1839.2, -552.6, 2.7, 2.6, 32.5);
  turret(1896.6, -497.2, 3.0, 4, 29.5, { cone: true });
  turret(1813, -512.5, 1.5, 24, 34);

  // =====================================================================================
  // ---------- the tower
  {
    const cx = 1903, cy = -561, a = .128, ca = Math.cos(a), sa = Math.sin(a), W = (u, v) => [cx + u * ca - v * sa, cy + u * sa + v * ca];
    const H0 = 1.5, H1 = 69, half = h => 9.55 - 1.45 * (h - H0) / (H1 - H0);
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let s = 0; s < 4; s++) {
      const c0 = corners[s], c1 = corners[(s + 1) % 4], p = W(c0[0] * 9.55, c0[1] * 9.55), q = W(c1[0] * 9.55, c1[1] * 9.55), f = wallFrame(p, q), L = f.L, mid = L / 2;
      const xf = (u, v, d = 0) => { const k = half(v) / 9.55; return f.xf(mid + (u - mid) * k, v, d - (9.55 - half(v))); };
      const slit = (u, v, h = 1.9) => ({ u, v, w: .42, h, cell: 2, frame: .1, sill: false, depth: .5 });
      const wins = [];
      for (let k = 0; k < 6; k++) wins.push(slit(mid + (s % 2 ? -4.2 : 4.2) * (k % 2 ? 1 : .15), 13 + k * 6.6));
      wins.push(slit(4.2, 47, 2.6), slit(L - 4.2, 47, 2.6));
      for (const d of [-4.2, -1.4, 1.4, 4.2]) wins.push({ u: mid + d, v: 57.5, w: 1.0, h: 6.6, arch: true, cell: 2, frame: .2, depth: .7 });
      if (s < 2) wins.push({ u: mid - 3.6, v: 9.6, w: 1.2, h: 3.4, arch: true, cell: 1 }, { u: mid + 3.6, v: 9.6, w: 1.2, h: 3.4, arch: true, cell: 1 }, { u: mid, v: s ? 4.6 : 4.5, w: 2.6, h: 4.2, arch: true, cell: 3, frame: .5, sill: false, frameC: GRAN, depth: .6 });
      wall(p, q, { frame: f, xf, v0: H0, v1: H1, windows: wins });
      // granite base courses, string courses and the corbelled top
      band(xf, -.1, L + .1, H0, 6.2 - 3.2, .3, GRAN2); band(xf, -.05, L + .05, 55.4, 55.8, .22, TRIM);
      for (let u = .6; u < L - .5; u += 1.15) { band(xf, u, u + .55, 66.6, 67.8, .28, BRD, brick); band(xf, u, u + .55, 67.8, 68.4, .5, BRD, brick); }
      band(xf, -.55, L + .55, 68.4, 69.0, .62, TRIM); band(xf, -.7, L + .7, 69.0, 69.55, .75, SAND);
    }
    ring(corners.map(c => W(c[0] * 9.55, c[1] * 9.55)));
    const T = (B, col, u, v, h0, sx, sh, sy) => { const p = W(u, v); box(B, col, p[0], p[1], h0, sx, sh, sy, a); };
    // gallery parapet
    stone.quad(...corners.map(c => { const p = W(c[0] * 8.7, c[1] * 8.7); return P(p[0], p[1], 69.5); }), GRAN2);
    for (let s = 0; s < 4; s++) { const r = s * Math.PI / 2, rot = (u, v) => [u * Math.cos(r) - v * Math.sin(r), u * Math.sin(r) + v * Math.cos(r)];
      for (let u = -7.8; u <= 7.81; u += .975) { const p = W(...rot(u, -8.4)); cyl(stone, TRIM, p[0], p[1], 69.5, .13, .13, 1.0, 5, true); }
      cyl2(P(...W(...rot(-8.5, -8.4)), 70.6), P(...W(...rot(8.5, -8.4)), 70.6), .2, stone, SAND);
      const c = W(...rot(-8.1, -8.1)); // corner pinnacles
      box(stone, SAND, c[0], c[1], 69.5, 1.1, 1.8, 1.1, a); copper.geo(new THREE.ConeGeometry(.8, 2.2, 4).rotateY(Math.PI / 4), CU, at(c[0], c[1], 72.4, a)); ball(gold, GOLD, c[0], c[1], 73.8, .28, 6);
    }
    // copper-clad base of the belfry
    const sq = (B, col, h0, r0, r1, h) => { const p = W(0, 0); B.geo(new THREE.CylinderGeometry(r1 * Math.SQRT2, r0 * Math.SQRT2, h, 4, 1).rotateY(Math.PI / 4).toNonIndexed(), col, at(p[0], p[1], h0 + h / 2, a)); };
    const flat = (g) => { g = g.toNonIndexed(); g.computeVertexNormals(); return g; };
    const prism = (B, col, h0, r0, r1, h, n, rot = 0) => B.geo(flat(new THREE.CylinderGeometry(r1, r0, h, n, 1)), col, at(cx, cy, h0 + h / 2, a + rot));
    sq(copper, CUD, 69.5, 6.6, 6.6, 3.8); sq(copper, CU, 73.3, 7.1, 6.2, 1.3);
    for (let s = 0; s < 4; s++) { const r = s * Math.PI / 2; for (const u of [-4, -1.33, 1.33, 4]) { const p = W(u * Math.cos(r) + 6.65 * Math.sin(r), u * Math.sin(r) - 6.65 * Math.cos(r)); box(dark, BLACK, p[0], p[1], 70.3, 1.1, 2.2, .12, a + r); box(copper, CU, p[0], p[1], 72.55, 1.5, .25, .35, a + r); } }
    // the open lantern: columns around a dark core, then entablature
    sq(dark, C('#2a2620'), 74.6, 2.4, 2.4, 11);
    for (let s = 0; s < 4; s++) { const r = s * Math.PI / 2; for (const u of [-5.6, -3.9, -1.3, 1.3, 3.9]) { const p = W(u * Math.cos(r) + 5.6 * Math.sin(r), u * Math.sin(r) - 5.6 * Math.cos(r)); cyl(copper, CU, p[0], p[1], 74.6, .34, .27, 9.4, 8, true); box(copper, CUD, p[0], p[1], 74.6, .85, .5, .85, a + r); box(copper, CUD, p[0], p[1], 83.7, .8, .5, .8, a + r); }
      for (const u of [-4.75, -2.6, 0, 2.6, 4.75]) { const w = Math.abs(u) > 4 ? 1.35 : 2.3, p = W(u * Math.cos(r) + 5.6 * Math.sin(r), u * Math.sin(r) - 5.6 * Math.cos(r)), f = wallFrame(W((u - w / 2) * Math.cos(r) + 5.75 * Math.sin(r), (u - w / 2) * Math.sin(r) - 5.75 * Math.cos(r)), W((u + w / 2) * Math.cos(r) + 5.75 * Math.sin(r), (u + w / 2) * Math.sin(r) - 5.75 * Math.cos(r)));
        const con = [[0, 85.4], [0, 84.1]]; for (let k = 0; k <= 8; k++) { const t = Math.PI - k / 8 * Math.PI; con.push([w / 2 + Math.cos(t) * (w / 2 - .2), 84.1 + Math.sin(t) * (w / 2 - .2) * .8]); } con.push([w, 84.1], [w, 85.4]); face(copper, CU, f.xf, con); } }
    sq(copper, CUD, 85.4, 6.2, 6.2, .5); sq(copper, CU, 85.9, 6.1, 6.1, 1.2); sq(gold, GOLD, 87.1, 6.25, 6.25, .25); sq(copper, CU, 87.35, 6.9, 6.9, .45);
    // curved copper roof
    const prof = [[6.6, 0], [5.5, .55], [4.7, 1.4], [4.25, 2.5], [3.7, 3.6], [2.9, 4.4]];
    for (let k = 0; k < prof.length - 1; k++) sq(copper, k % 2 ? CU : C('#9ccab7'), 87.8 + prof[k][1], prof[k][0], prof[k + 1][0], prof[k + 1][1] - prof[k][1]);
    for (const [u, v] of corners) { const p = W(u * 5.9, v * 5.9); copper.geo(new THREE.ConeGeometry(.45, 2.2, 6), CU, at(p[0], p[1], 89.1)); ball(gold, GOLD, p[0], p[1], 90.4, .3, 6); }
    // the small lantern and its gilded hood
    prism(copper, CUD, 92.1, 3.1, 3.1, .7, 8);
    prism(dark, C('#2a2620'), 92.8, 1.2, 1.2, 3.6, 8);
    for (let k = 0; k < 8; k++) { const t = k / 8 * Math.PI * 2, x = cx + Math.cos(t) * 2.5, y = cy + Math.sin(t) * 2.5; cyl(copper, CU, x, y, 92.8, .24, .2, 3.4, 7, true); ball(gold, GOLD, cx + Math.cos(t) * 3.0, cy + Math.sin(t) * 3.0, 96.95, .22, 6); }
    prism(copper, CU, 96.2, 2.9, 3.1, .6, 8); prism(gold, GOLD, 96.8, 3.15, 3.15, .2, 8);
    gold.geo(new THREE.LatheGeometry([[2.85, 0], [2.7, .6], [2.25, 1.3], [1.5, 1.9], [.8, 2.35], [.45, 2.9], [.55, 3.2], [.2, 3.6]].map(p => V2(p[0], p[1])), 8).toNonIndexed(), GOLD, at(cx, cy, 97, a));
    ball(gold, GOLD, cx, cy, 100.9, .55, 10); cyl(gold, GOLD, cx, cy, 100.5, .17, .1, 3.9, 8);
    // tre kronor, 106 m above the water
    for (let k = 0; k < 3; k++) {
      const t = k / 3 * Math.PI * 2 + Math.PI / 2 + .35, x = cx + Math.cos(t) * 2.05, y = cy + Math.sin(t) * 2.05, h = 103.1;
      cyl2(P(cx, cy, 101.8), P(x, y, h), .13, gold, GOLD);
      gold.geo(new THREE.CylinderGeometry(1.12, .9, .7, 12, 1, true), GOLD, at(x, y, h + .35));
      for (let i = 0; i < 6; i++) { const b = i / 6 * Math.PI * 2 + t, px = x + Math.cos(b) * 1.12, py = y + Math.sin(b) * 1.12;
        gold.geo(new THREE.ConeGeometry(.24, .9, 4), GOLD, at(x + Math.cos(b) * 1.2, y + Math.sin(b) * 1.2, h + 1.12)); ball(gold, GOLD, x + Math.cos(b) * 1.24, y + Math.sin(b) * 1.24, h + 1.62, .15, 5);
        if (i % 2 === 0) { cyl2(P(px, py, h + .7), P((px + x) / 2, (py + y) / 2, h + 1.95), .09, gold, GOLD); cyl2(P((px + x) / 2, (py + y) / 2, h + 1.95), P(x, y, h + 2.15), .09, gold, GOLD); } }
      ball(gold, GOLD, x, y, h + 2.4, .25, 6); cyl(gold, GOLD, x, y, h + 2.5, .05, .03, .3, 4);
    }
    // Birger Jarl's cenotaph at the foot of the tower towards the water: gilded figure under a stone canopy
    const c = W(11.6, -2), g = hAt(c[0], c[1]);
    box(stone, GRAN2, c[0], c[1], g - .5, 3.6, 1.0, 5, a); box(stone, GRAN, c[0], c[1], g + .5, 1.5, 1.1, 2.8, a);
    box(gold, GOLD, c[0], c[1], g + 1.6, .8, .35, 2.2, a); ball(gold, GOLD, ...[c[0] - sa * .95, c[1] + ca * .95], g + 2.05, .28);
    for (const [u, v] of [[-1.4, -2], [1.4, -2], [1.4, 2], [-1.4, 2]]) { const x = c[0] + u * ca - v * sa, y = c[1] + u * sa + v * ca; cyl(stone, SAND, x, y, g + .5, .22, .18, 3.6, 8, true); }
    box(stone, SAND, c[0], c[1], g + 4.1, 3.5, .55, 4.9, a); box(copper, CU, c[0], c[1], g + 4.65, 3.9, .25, 5.3, a);
    post(c[0], c[1], 2, a);
  }

  // =====================================================================================
  // ---------- Stadshusparken and the quay
  const pip = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  // cover a polygon with draped cells in a frame turned like the south front
  const TH = .128, CT = Math.cos(TH), ST = Math.sin(TH), O = [1813, -577];
  const uv2 = (u, v) => [O[0] + u * CT + v * ST, O[1] + u * ST - v * CT]; // u east along the front, v towards the water
  const drape = (u0, v0, u1, v1, col, lift, step = 1.6, inside) => {
    const nu = Math.max(1, Math.ceil((u1 - u0) / step)), nv = Math.max(1, Math.ceil((v1 - v0) / step));
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const p = (a, b) => { const [x, y] = uv2(u0 + (u1 - u0) * a / nu, v0 + (v1 - v0) * b / nv); return P(x, y, hAt(x, y) + lift); };
      if (inside) { const [x, y] = uv2(u0 + (u1 - u0) * (i + .5) / nu, v0 + (v1 - v0) * (j + .5) / nv); if (!inside(x, y)) continue; }
      ground.quad(p(i, j), p(i, j + 1), p(i + 1, j + 1), p(i + 1, j), col);
    }
  };
  const terrace = [[1813, -576.4], [1894.6, -565.6], [1894, -570], [1894.5, -583], [1919.5, -579.5], [1919.5, -570], [1910, -569], [1910.5, -551], [1903, -551], [1902.8, -545], [1918, -545], [1924, -597], [1873.2, -606.4], [1871, -608.6], [1856.5, -611.2], [1854.3, -609.9], [1815, -617], [1813, -600]];
  drape(-1, -13, 112, 45, PAVE, .06, 1.5, (x, y) => pip(terrace, x, y));
  // the grid of lawns with stone paths, two larger squares around the fountains
  const fountains = [[1829.4, -598, 'bowl'], [1883, -590.4, 'basin']];
  const toUV = (x, y) => [(x - O[0]) * CT + (y - O[1]) * ST, (x - O[0]) * ST - (y - O[1]) * CT];
  const big = fountains.map(([x, y]) => toUV(x, y));
  {
    const pitch = 4.75, gap = 1.15;
    for (let i = 0; i < 18; i++) for (let j = 0; j < 5; j++) {
      const u0 = 6 + i * pitch, v0 = 9.6 + j * pitch - (u0 > 60 ? (u0 - 60) * .05 : 0), u1 = u0 + pitch - gap, v1 = v0 + pitch - gap;
      const corner = [uv2(u0, v0), uv2(u1, v0), uv2(u1, v1), uv2(u0, v1)];
      if (!corner.every(([x, y]) => pip(terrace, x, y + .6) && pip(terrace, x, y - 3.4))) continue;
      if (big.some(([bu, bv]) => Math.abs((u0 + u1) / 2 - bu) < 6.4 && Math.abs((v0 + v1) / 2 - bv) < 5.2)) continue;
      drape(u0, v0, u1, v1, (i + j) % 3 ? GRASS : C('#57713a'), .11, 1.9);
    }
    for (const [bu, bv] of big) { drape(bu - 6.2, bv - 5, bu + 6.2, bv + 5, GRASS, .11); drape(bu - 1.7, bv - 1.7, bu + 1.7, bv + 1.7, PATH, .13); }
  }
  for (const [x, y, kind] of fountains) {
    const g = hAt(x, y), r = kind === 'bowl' ? 2.1 : 2.4;
    cyl(stone, GRAN, x, y, g - .2, r, r, .65, 24, true); cyl(stone, GRAN2, x, y, g - .2, r - .35, r - .35, .65, 24, true);
    stone.geo(new THREE.RingGeometry(r - .35, r, 24).rotateX(-Math.PI / 2), SAND, at(x, y, g + .45));
    glass.geo(new THREE.CircleGeometry(r - .35, 24).rotateX(-Math.PI / 2), kind === 'bowl' ? C('#a9c6cf') : C('#5d7f8a'), at(x, y, g + .3));
    cyl(stone, GRAN, x, y, g, .3, .2, 1.1, 8); cyl(stone, SAND, x, y, g + 1.05, .25, .75, .25, 12);
    cyl(dark, BRONZE, x, y, g + 1.3, .16, .08, .7, 6); ball(dark, BRONZE, x, y, g + 2.1, .14, 6);
    ring(Array.from({ length: 10 }, (_, k) => [x + Math.cos(k / 10 * Math.PI * 2) * r, y + Math.sin(k / 10 * Math.PI * 2) * r]));
  }
  // shallow granite steps from the upper walk down to the lawns
  for (let k = 0; k < 3; k++) { const v = 6.6 + k * .65; for (let u = 26; u < 66; u += 4) { const a = uv2(u, v), b = uv2(u + 4, v), g0 = hAt(...a), g1 = hAt(...b); cyl2(P(a[0], a[1], g0 + .08), P(b[0], b[1], g1 + .08), .11, stone, k % 2 ? GRAN : SAND); } }
  // quay edge: coping stones and a low granite balustrade, open at the water stairs
  {
    const quay = [[1815, -617.45], [1854.3, -610.3], [1856.5, -611.6], [1871.1, -609], [1873.2, -606.8], [1924.7, -597.4], [1921.6, -570.6], [1920.9, -548.8], [1918.3, -548.2], [1910.4, -487.9]];
    for (let s = 0; s < quay.length - 1; s++) {
      const a = quay[s], b = quay[s + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L;
      // the land lies to the left walking east and then north
      const nx = -dy, ny = dx, p = (u, d) => [a[0] + dx * u + nx * d, a[1] + dy * u + ny * d], ang = Math.atan2(dy, dx), stairs = s === 2, n = Math.max(1, Math.round(L / 2.4));
      for (let i = 0; i < n; i++) {
        const u = L * (i + .5) / n, q = p(u, .35), g = hAt(...p(u, 1.2));
        box(stone, i % 2 ? GRAN : C('#a8a298'), q[0], q[1], g - .35, L / n - .04, .55, .75, ang);
      }
      if (stairs) { // steps down into the bay between the two figures
        for (let k = 0; k < 4; k++) { const q = p(L / 2, 2.2 - k * .55), g = hAt(...p(L / 2, 2.6)); box(stone, k % 2 ? GRAN : SAND, q[0], q[1], g - .9, 8.5, 1.3 - k * .25, .6, ang); }
      }
      if (s > 6) continue;
      const m = Math.max(1, Math.round(L / .55));
      for (let i = 0; i <= m; i++) {
        const u = L * i / m; if (stairs && Math.abs(u - L / 2) < 4.4) continue;
        const q = p(u, .5), g = hAt(...p(u, 1.2)), big = i % 7 === 0;
        if (big) box(stone, GRAN, q[0], q[1], g + .15, .42, .9, .42, ang); else cyl(stone, SAND, q[0], q[1], g + .2, .11, .08, .68, 5, true);
      }
      const spans = stairs ? [[0, L / 2 - 4.4], [L / 2 + 4.4, L]] : [[0, L]];
      for (const [u0, u1] of spans) { if (u1 - u0 < .5) continue; const k = Math.max(1, Math.round((u1 - u0) / 4)); for (let i = 0; i < k; i++) { const a0 = u0 + (u1 - u0) * i / k, a1 = u0 + (u1 - u0) * (i + 1) / k, q = p((a0 + a1) / 2, .5); box(stone, GRAN, q[0], q[1], hAt(...p((a0 + a1) / 2, 1.2)) + .88, a1 - a0 + .02, .2, .45, ang); } solid(p(u0, .5), p(u1, .5)); }
    }
  }
  // "Sången" and "Dansen": two dark bronze figures on granite pedestals at the water stairs
  for (const [x, y, dance] of [[1856, -608.6, 0], [1871.2, -606, 1]]) {
    const g = hAt(x, y);
    box(stone, GRAN2, x, y, g - .3, 1.8, .7, 1.8, TH); box(stone, GRAN, x, y, g + .4, 1.2, 2.0, 1.2, TH); box(stone, SAND, x, y, g + 2.4, 1.45, .22, 1.45, TH);
    const h = g + 2.62, B = dark, c = BRONZE, limb = (a, b, r) => cyl2(P(x + a[0], y + a[1], h + a[2]), P(x + b[0], y + b[1], h + b[2]), r, B, c);
    limb([-.18, 0, 0], [-.1, 0, 1.15], .12); limb(dance ? [.55, -.25, .35] : [.18, 0, 0], [.1, 0, 1.15], .12);
    cyl(B, c, x, y, h + 1.05, .2, .3, .85, 8); ball(B, c, x + (dance ? .06 : 0), y, h + 2.17, .19);
    limb([-.26, 0, 1.8], dance ? [-.85, 0, 2.35] : [-.45, -.15, 1.25], .075); limb([.26, 0, 1.8], dance ? [.8, -.1, 1.75] : [.3, -.35, 2.3], .075);
    post(x, y, .9, TH);
  }
  // Engelbrekt on a tall granite column at the south-east corner
  {
    const x = 1919.4, y = -594.6, g = hAt(x, y);
    box(stone, GRAN2, x, y, g - .4, 3.0, .8, 3.0, TH); box(stone, GRAN, x, y, g + .4, 2.1, .7, 2.1, TH); box(stone, GRAN2, x, y, g + 1.1, 1.5, 1.4, 1.5, TH);
    cyl(stone, GRAN, x, y, g + 2.5, .62, .46, 10.6, 14, true); for (let k = 1; k < 5; k++) cyl(stone, GRAN2, x, y, g + 2.5 + k * 2.1, .66 - k * .035, .66 - k * .035, .12, 14, true);
    cyl(stone, SAND, x, y, g + 13.1, .48, .85, .7, 8); box(stone, SAND, x, y, g + 13.8, 1.7, .3, 1.7, TH);
    const h = g + 14.1; cyl(dark, BRONZE, x, y, h, .42, .24, 1.35, 8); cyl(dark, BRONZE, x, y, h + 1.3, .26, .36, .85, 8); ball(dark, BRONZE, x, y, h + 2.42, .24);
    cyl2(P(x + .3, y, h + 1.9), P(x + .75, y - .2, h + 2.5), .1, dark, BRONZE); cyl2(P(x + .75, y - .2, h + .2), P(x + .75, y - .2, h + 3.6), .05, dark, BRONZE); cyl2(P(x - .3, y, h + 1.9), P(x - .55, y - .2, h + 1.0), .1, dark, BRONZE);
    post(x, y, 1.45, TH);
  }
  // raised lawn south of the tower, held by a granite wall
  {
    const r = [[1894.6, -571.2], [1894.6, -582.6], [1917.8, -579.6], [1918, -568.2]], top = 4.3;
    for (let i = 0; i < 4; i++) { const a = r[i], b = r[(i + 1) % 4], f = wallFrame(a, b); face(stone, i % 2 ? GRAN : GRAN2, f.xf, [[0, .9], [f.L, .9], [f.L, top], [0, top]]); band(f.xf, -.1, f.L + .1, top - .1, top + .25, .2, SAND); for (let v = 2; v < top - .3; v += .7) band(f.xf, 0, f.L, v, v + .06, .03, GRAN2); solid(a, b); }
    ground.quad(P(...r[0], top + .05), P(...r[1], top + .05), P(...r[2], top + .05), P(...r[3], top + .05), GRASS);
  }
  // benches along the upper walk and the quay
  function bench(x, y, ang) { // the sitter looks along -v of the frame
    const c = Math.cos(ang), s = Math.sin(ang), g = hAt(x, y) + .08, p = (u, v) => [x + u * c - v * s, y + u * s + v * c];
    for (const u of [-.85, .85]) { const q = p(u, 0); box(dark, BLACK, q[0], q[1], g, .08, .45, .55, ang); const b = p(u, .26); box(dark, BLACK, b[0], b[1], g + .4, .08, .55, .08, ang); }
    for (const v of [-.18, 0, .18]) { const q = p(0, v); box(stone, WOOD, q[0], q[1], g + .43, 1.9, .05, .15, ang); }
    for (const h of [.65, .85]) { const q = p(0, .29); box(stone, WOOD, q[0], q[1], g + h, 1.9, .13, .05, ang); }
    post(x, y, .45, ang);
  }
  for (const u of [12, 22, 34, 46, 58, 70]) bench(...uv2(u, 3.2), TH);
  for (const x of [1824, 1838, 1848, 1882, 1896, 1908]) { const y = x < 1854 ? -617.45 + (x - 1815) * .182 : -606.8 + (x - 1873.2) * .183; bench(x, y + 2.4, TH + .055); }

  // ---------- the western garden rooms: clipped hedges, gravel, a round pool
  const hedges = [];
  const hedge = (a, b, h = 1) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 3.5)), ang = Math.atan2(b[1] - a[1], b[0] - a[0]); for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; hedges.push([x, y, ang, L / n, h]); } solid(a, b); };
  {
    const gdrape = (pts, col, lift, n = 14) => { const [a, b, c, d] = pts; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const q = (i, j) => { const t = i / n, s = j / n, x = (a[0] + (b[0] - a[0]) * t) * (1 - s) + (d[0] + (c[0] - d[0]) * t) * s, y = (a[1] + (b[1] - a[1]) * t) * (1 - s) + (d[1] + (c[1] - d[1]) * t) * s; return P(x, y, hAt(x, y) + lift); }; ground.quad(q(i, j), q(i, j + 1), q(i + 1, j + 1), q(i + 1, j), col); } };
    gdrape([[1776, -584.5], [1815, -580], [1815, -616.5], [1777, -623]], GRAVEL, .07, 24);
    gdrape([[1786, -594.5], [1807.5, -592], [1809.5, -607], [1788, -610.5]], GRASS, .12);
    gdrape([[1789, -612.2], [1809, -609], [1809.6, -612.6], [1789.6, -616]], C('#4f6636'), .12, 8);
    // hedges with openings in the middle of each side
    hedge([1785, -593.5], [1794, -592.5]); hedge([1799, -591.9], [1808.2, -590.9]);
    hedge([1808.4, -591], [1809.4, -598]); hedge([1810.1, -602.5], [1810.8, -608]);
    hedge([1810.6, -608], [1801, -609.5]); hedge([1796, -610.3], [1787.2, -611.6]);
    hedge([1785, -593.6], [1786, -600]); hedge([1786.6, -604.5], [1787.2, -611.4]);
    for (const [x, y] of [[1792, -598], [1803, -596.6], [1804, -603.5], [1793.4, -605.4]]) { const g = hAt(x, y); for (const [dx, dy] of [[-1.6, 0], [1.6, 0], [0, -1.6], [0, 1.6]]) hedges.push([x + dx * .7, y + dy * .7, dx ? Math.PI / 2 : 0, 1.6, .45]); cyl(stone, SAND, x, y, g, .35, .25, .7, 8); ball(stone, SAND, x, y, g + .95, .3); }
    const x = 1798, y = -601, g = hAt(x, y);
    cyl(stone, GRAN, x, y, g - .1, 1.5, 1.5, .4, 20, true); stone.geo(new THREE.RingGeometry(1.2, 1.5, 20).rotateX(-Math.PI / 2), SAND, at(x, y, g + .3)); glass.geo(new THREE.CircleGeometry(1.2, 20).rotateX(-Math.PI / 2), C('#7a98a0'), at(x, y, g + .2));
    cyl(dark, BRONZE, x, y, g, .2, .1, 1.3, 6); ball(dark, BRONZE, x, y, g + 1.45, .18, 6); post(x, y, 1.3);
    // low garden wall with copper coping towards the west
    for (const [a, b] of [[[1776.5, -584], [1778.4, -597]], [[1779, -601.5], [1780.6, -621]]]) { const f = wallFrame(a, b), g0 = hAt(...a); wall(a, b, { v0: g0 - .8, v1: g0 + 2.4 }); wall(b, a, { v0: g0 - .8, v1: g0 + 2.4 }); box(copper, CUD, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, g0 + 2.4, f.L, .18, .6, f.ang); solid(a, b); }
  }

  // ---------- materials and meshes
  const lam = (o = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, ...o });
  // after dark the walls are lit from below by warm floodlights, and lamps are on inside
  const lit = (m, key, glsl) => { const old = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { if (old) old.call(m, sh, r); sh.uniforms.uNt = LOOK.U.night; sh.vertexShader = 'varying vec3 vFl;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFl = (modelMatrix * vec4(position, 1.)).xyz;'); sh.fragmentShader = 'varying vec3 vFl; uniform float uNt;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', glsl + '\n#include <opaque_fragment>'); }; const k = m.customProgramCacheKey ? m.customProgramCacheKey() : ''; m.customProgramCacheKey = () => k + key; return m; };
  const FLOOD = 'outgoingLight += diffuseColor.rgb * vec3(1., .74, .46) * uNt * (.34 + 1.05 * exp(-max(0., vFl.y - 4.) / 11.) + .75 * smoothstep(58., 84., vFl.y));';
  brick.mesh(lit(lam({ map: brickT }), 'flood', FLOOD));
  const sm = lam(); if (LOOK.detail) LOOK.detail(sm); stone.mesh(lit(sm, 'floodS', 'outgoingLight += diffuseColor.rgb * vec3(1., .78, .52) * uNt * .3;'));
  copper.mesh(lit(lam({ map: copperT, side: THREE.DoubleSide }), 'floodC', 'outgoingLight += diffuseColor.rgb * vec3(1., .85, .6) * uNt * (.10 + .8 * smoothstep(58., 84., vFl.y));'));
  tile.mesh(lam({ map: tileT }));
  glass.mesh(lit(new THREE.MeshStandardMaterial({ vertexColors: true, map: glassT, roughness: .18, metalness: .25, side: THREE.DoubleSide }), 'lamp', 'outgoingLight += vec3(1., .66, .32) * uNt * .62 * step(.35, fract(sin(dot(floor(vec3(vFl.x / 5., vFl.y / 7., vFl.z / 5.)), vec3(12.9, 78.2, 37.7))) * 43758.5)) * (.55 + diffuseColor.g);'));
  gold.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .38, metalness: .35, emissive: 0x4a3206, side: THREE.DoubleSide }));
  const gm = lam(); if (LOOK.ground) LOOK.ground(gm, '#include <color_fragment>'); ground.mesh(gm, false);
  dark.mesh(lam());
  if (hedges.length) {
    const inst = (geo, mat) => { const m = new THREE.InstancedMesh(geo, mat, hedges.length); hedges.forEach(([x, y, a, l, h], i) => m.setMatrixAt(i, at(x, y, hAt(x, y) - .03, a, l / 3.5, h, h < 1 ? .6 : 1))); m.castShadow = m.receiveShadow = true; scene.add(m); };
    inst(new THREE.BoxGeometry(3.5, .92, .78).translate(0, .46, 0), new THREE.MeshLambertMaterial({ color: 0x1c2613 }));
    const lm = TREES.leafMaterial(false); lm.color.set('#5f7a3c'); inst(TREES.hedge(3.5), lm);
  }
}
