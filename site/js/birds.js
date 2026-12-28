// Birds: gulls (skrattmås, gråtrut), pigeons, mallards, swans, jackdaws and magpies.
// Every species is one InstancedMesh; wings, head and legs move in the vertex shader from two per-instance vec4:
//   iA = (flap phase, flap amplitude, wings folded 0/1, head pitch)
//   iB = (leg phase, leg swing (<0 = tucked back), head push forward, plumage variant 0/1)
// Model space: metres, +z forward, +y up, origin between the feet.

const PI = Math.PI, TAU = PI * 2;

// ---------------------------------------------------------------- geometry
function makeKit(THREE) {
  const C = new Map(), rgb = h => { let c = C.get(h); if (!c) C.set(h, c = new THREE.Color(h)); return c; };
  class Bird {
    constructor() { this.p = []; this.n = []; this.a = []; this.b = []; this.i = []; }
    vert(p, n, ca, cb, info, tone) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); const A = rgb(ca), B = rgb(cb); this.a.push(A.r * tone, A.g * tone, A.b * tone); this.b.push(B.r * tone, B.g * tone, B.b * tone); this.i.push(info[0], info[1], info[2], info[3]); }
    // triangle turned so that its front faces `out`; col = hex or [variant0, variant1]
    tri(P, N, col, info, out, tone = 1) {
      const [a, b, c] = P, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
      if (fx * fx + fy * fy + fz * fz < 1e-14) return;
      const o = fx * out[0] + fy * out[1] + fz * out[2] < 0 ? [0, 2, 1] : [0, 1, 2], l = (o[1] === 2 ? -1 : 1) / Math.hypot(fx, fy, fz), flat = [fx * l, fy * l, fz * l];
      const ca = Array.isArray(col) ? col[0] : col, cb = Array.isArray(col) ? col[1] : col;
      for (const k of o) this.vert(P[k], N ? N[k] : flat, ca, cb, info[k] || info, tone);
    }
    quad(a, b, c, d, col, info, out, tone) {
      const I = Array.isArray(info[0]) ? info : [info, info, info, info];
      this.tri([a, b, c], null, col, [I[0], I[1], I[2]], out, tone); this.tri([a, c, d], null, col, [I[0], I[2], I[3]], out, tone);
    }
    build() {
      const g = new THREE.BufferGeometry(), f = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
      f('position', this.p, 3); f('normal', this.n, 3); f('color', this.a, 3); f('colorB', this.b, 3); f('aInfo', this.i, 4); return g;
    }
  }
  const jit = (i, k, amt) => 1 + amt * (((Math.sin(i * 91.7 + k * 47.3) * 43758.5453) % 1 + 1) % 1 - .5);

  // body, neck, head and bill as one skin over cross-sections. st: [z, y, half width, half height, head weight]
  // col(segment, angle from the top 0..PI, side) -> hex or [hex, hex]
  function loft(B, st, N, col, mottle = .08) {
    const rings = st.map((s, i) => {
      const a = st[Math.max(0, i - 1)], b = st[Math.min(st.length - 1, i + 1)], tz = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tz, ty) || 1, uy = tz / l, uz = -ty / l;
      return Array.from({ length: N }, (_, k) => { const t = k / N * TAU, x = Math.sin(t) * s[2], c = Math.cos(t) * s[3]; return [x, s[1] + uy * c, s[0] + uz * c]; });
    });
    const nor = rings.map(r => r.map(() => [0, 0, 0]));
    for (let i = 0; i < st.length - 1; i++) for (let k = 0; k < N; k++) {
      const k1 = (k + 1) % N, q = [[i, k], [i + 1, k], [i + 1, k1], [i, k1]], [a, b, c, d] = q.map(([i, k]) => rings[i][k]);
      const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2], n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      for (const [i, k] of q) for (let j = 0; j < 3; j++) nor[i][k][j] += n[j];
    }
    for (const r of nor) for (const n of r) { const l = Math.hypot(...n) || 1; n[0] /= l; n[1] /= l; n[2] /= l; }
    for (let i = 0; i < st.length - 1; i++) for (let k = 0; k < N; k++) {
      const k1 = (k + 1) % N, tm = (k + .5) / N * TAU, th = tm > PI ? TAU - tm : tm, side = tm > PI ? -1 : 1, c = col(i, th, side), out = [Math.sin(tm), Math.cos(tm), 0];
      const h0 = [0, 0, 0, st[i][4] || 0], h1 = [0, 0, 0, st[i + 1][4] || 0], P = [rings[i][k], rings[i + 1][k], rings[i + 1][k1], rings[i][k1]], Nn = [nor[i][k], nor[i + 1][k], nor[i + 1][k1], nor[i][k1]], H = [h0, h1, h1, h0], tone = jit(i, k, mottle);
      // orientation is known from the winding, so the smooth normals are used to pick it
      for (const t of [[0, 1, 2], [0, 2, 3]]) { const nm = [0, 0, 0]; for (const v of t) for (let j = 0; j < 3; j++) nm[j] += Nn[v][j]; B.tri(t.map(v => P[v]), t.map(v => Nn[v]), c, t.map(v => H[v]), Math.hypot(...nm) > .01 ? nm : out, tone); }
    }
  }
  const lerpT = (T, u) => { if (u <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (u <= T[i][0]) return T[i - 1][1] + (T[i][1] - T[i - 1][1]) * (u - T[i - 1][0]) / (T[i][0] - T[i - 1][0]); return T[T.length - 1][1]; };
  // open wings. o: {x, y, z (shoulder), span (each side), us: span stations (must hold .45, the wrist), le, te: [[u, z]], cs: chord rows, top(seg,row), under(seg,row)}
  function wings(B, o) {
    for (const s of [1, -1]) for (const under of [false, true]) {
      const cs = under ? [0, o.cs[o.cs.length - 2], 1] : o.cs;
      const pt = (u, c) => { const a = lerpT(o.le, u), b = lerpT(o.te, u); return [s * (o.x + u * o.span), o.y + Math.sin(PI * Math.min(1, c * 1.25)) * .1 * (a - b) - (under ? .006 : 0), o.z + a + (b - a) * c]; };
      for (let j = 0; j < o.us.length - 1; j++) for (let r = 0; r < cs.length - 1; r++) {
        const u0 = o.us[j], u1 = o.us[j + 1], i0 = [1, s, u0, 0], i1 = [1, s, u1, 0];
        B.quad(pt(u0, cs[r]), pt(u0, cs[r + 1]), pt(u1, cs[r + 1]), pt(u1, cs[r]), under ? o.under(j, r, cs.length - 1) : o.top(j, r, o.cs.length - 1), [i0, i0, i1, i1], [0, under ? -1 : 1, 0], jit(j, r + s * 3, .07));
      }
    }
  }
  // folded wings lying on the flanks. o: {ts: [z], top: [[z, angle]], bot: [[z, angle]], rows, col(seg,row), lift, skew}
  function folded(B, st, o) {
    const body = st.filter(s => !s[4]).sort((a, b) => a[0] - b[0]), at = (z, k) => lerpT(body.map(s => [s[0], s[k]]), z);
    const asc = T => T.slice().sort((a, b) => a[0] - b[0]), top = asc(o.top), bot = asc(o.bot);
    for (const s of [1, -1]) {
      const pt = (j, r) => {
        const z0 = o.ts[j], f = r / o.rows, z = z0 - (j && j < o.ts.length - 1 ? (o.skew || 0) * f : 0), th = lerpT(top, z0) + (lerpT(bot, z0) - lerpT(top, z0)) * f;
        const rx = Math.max(at(z, 2), o.minW || .014) * 1.09 + .003, ry = Math.max(at(z, 3), .012) * 1.09 + .003 + (o.lift ? lerpT(o.lift, z) * (1 - f) : 0);
        const nx = s * Math.sin(th) / rx, ny = Math.cos(th) / ry, l = Math.hypot(nx, ny);
        return [s * rx * Math.sin(th), at(z, 1) + ry * Math.cos(th), z, [nx / l, ny / l, 0]];
      };
      for (let j = 0; j < o.ts.length - 1; j++) for (let r = 0; r < o.rows; r++) {
        const th = lerpT(top, o.ts[j]) + (lerpT(bot, o.ts[j]) - lerpT(top, o.ts[j])) * (r + .5) / o.rows;
        const a = pt(j, r), b = pt(j + 1, r), c = pt(j + 1, r + 1), d = pt(j, r + 1), out = [s * Math.sin(th), Math.cos(th), 0], info = [4, s, 0, 0], tone = jit(j, r, o.mottle ?? .1);
        for (const t of [[a, b, c], [a, c, d]]) B.tri(t, t.map(p => p[3]), o.col(j, r), [info, info, info], out, tone);
      }
    }
  }
  function legs(B, o) {
    for (const s of [1, -1]) {
      const info = [2, s, 0, 0], x = s * o.x, a = [x, o.hip, o.z], k = [x, o.hip * .45, o.z - o.hip * .1], f = [x, .006, o.z + .004];
      for (const [p, q] of [[a, k], [k, f]]) for (let i = 0; i < 3; i++) {
        const t0 = i / 3 * TAU, t1 = (i + 1) / 3 * TAU, r = o.r, off = (c, t) => [c[0] + Math.cos(t) * r, c[1], c[2] + Math.sin(t) * r];
        B.quad(off(p, t0), off(p, t1), off(q, t1), off(q, t0), o.col, info, [Math.cos((t0 + t1) / 2), 0, Math.sin((t0 + t1) / 2)]);
      }
      for (const dx of [-.55, 0, .55]) B.tri([[x - o.r, .006, o.z], [x + o.r, .006, o.z], [x + dx * o.toe, .003, o.z + o.toe * (dx ? .85 : 1.1)]], null, o.col, info, [0, 1, 0]);
    }
  }
  // flat tail fan, both sides
  function tail(B, o, top, under) {
    const info = o.stretch ? [3, 0, o.stretch, 0] : [0, 0, 0, 0], inf0 = [0, 0, 0, 0];
    for (const [dy, col, up] of [[0, top, 1], [-.004, under, -1]]) for (let i = 0; i < 3; i++) {
      const f0 = i / 3 * 2 - 1, f1 = (i + 1) / 3 * 2 - 1, a = [f0 * o.w0, o.y0 + dy, o.z0], b = [f1 * o.w0, o.y0 + dy, o.z0], c = [f1 * o.w1, o.y1 + dy, o.z1 + Math.abs(f1) * o.round], d = [f0 * o.w1, o.y1 + dy, o.z1 + Math.abs(f0) * o.round];
      const mid = p => [p[0], p[1], p[2]], m0 = [a[0] * .25 + d[0] * .75, a[1] * .25 + d[1] * .75, a[2] * .25 + d[2] * .75], m1 = [b[0] * .25 + c[0] * .75, b[1] * .25 + c[1] * .75, b[2] * .25 + c[2] * .75], im = o.stretch ? [3, 0, o.stretch * .75, 0] : inf0;
      B.quad(mid(a), b, m1, m0, col, [inf0, inf0, im, im], [0, up, 0]);
      B.quad(m0, m1, c, d, o.band && up > 0 ? o.band : col, [im, im, info, info], [0, up, 0]);
    }
  }
  function eyes(B, z, y, x, r, col, head = 1) {
    for (const s of [1, -1]) {
      const c = [s * (x + .0025), y, z], info = [0, 0, 0, head], P = [[s * x, y + r, z], [s * x, y, z + r], [s * x, y - r, z], [s * x, y, z - r]];
      for (let i = 0; i < 4; i++) B.tri([c, P[i], P[(i + 1) % 4]], null, col, info, [s, 0, 0]);
    }
  }
  return { Bird, loft, wings, folded, legs, tail, eyes };
}

// ---------------------------------------------------------------- the species
function speciesGeometry(THREE) {
  const K = makeKit(THREE), out = {};

  { // gulls. variant 0 = skrattmås (brown hood, red bill and legs), 1 = gråtrut
    const B = new K.Bird(), white = '#f7f7f4', hood = '#3b2a22';
    const st = [[-.27, .215, .016, .008], [-.21, .212, .044, .024], [-.14, .208, .07, .054], [-.05, .205, .09, .083], [.04, .21, .094, .095], [.11, .228, .08, .088], [.15, .265, .056, .066, .15], [.175, .31, .043, .048, .6], [.2, .343, .047, .048, 1], [.232, .35, .044, .045, 1], [.258, .343, .029, .03, 1], [.274, .34, .015, .018, 1], [.315, .336, .009, .013, 1], [.338, .322, .001, .002, 1]];
    K.loft(B, st, 10, (i, th) => i >= 11 ? ['#8e2a22', '#f0c22c'] : i >= 7 ? [hood, white] : i === 6 ? [th < 1.6 ? hood : white, white] : i <= 1 ? white : th < (i >= 5 ? .5 : 1.25) ? ['#a9b2ba', '#8f9aa4'] : white, .05);
    K.wings(B, { x: .06, y: .262, z: .045, span: .6, us: [0, .22, .45, .66, .84, 1], cs: [0, .2, .78, 1], le: [[0, .075], [.22, .1], [.45, .125], [.66, .075], [.84, .0], [1, -.11]], te: [[0, -.13], [.22, -.11], [.45, -.085], [.66, -.09], [.84, -.11], [1, -.135]],
      top: (j, r) => j >= 4 ? ['#1c1c1e', '#141416'] : j === 3 ? [r === 0 ? white : r === 2 ? '#222226' : '#b4bcc4', r === 2 ? '#1d1d20' : '#8f9aa4'] : r === 2 ? white : r === 0 ? [white, '#98a3ad'] : ['#b0b9c1', '#8f9aa4'],
      under: (j, r) => j >= 4 ? '#3a3a3e' : j === 3 ? ['#77777c', r ? '#8d9298' : '#e8e9e8'] : ['#e9ebec', '#f4f4f2'] });
    K.folded(B, st, { ts: [.12, .06, -.03, -.13, -.23, -.31, -.41], top: [[.12, .95], [.06, .55], [-.14, .42], [-.27, .22], [-.41, .14]], bot: [[.12, 1.35], [.06, 1.9], [-.06, 1.85], [-.2, 1.35], [-.41, .3]], rows: 3, minW: .02,
      col: (j, r) => j >= 5 ? '#17171a' : j === 4 ? ['#232326', r === 2 ? '#f0f0ee' : '#1d1d20'] : (j === 3 && r === 2) ? white : ['#aab3bc', '#8b96a0'] });
    K.tail(B, { z0: -.2, y0: .222, w0: .042, z1: -.35, y1: .222, w1: .075, round: .025 }, white, white);
    K.legs(B, { x: .036, hip: .16, z: -.005, r: .0065, toe: .048, col: ['#9a2d24', '#d9a59a'] });
    K.eyes(B, .232, .362, .042, .008, '#0c0b0a');
    out.gull = { geo: B.build(), shoulder: [.06, .262], wrist: .06 + .45 * .6, neck: [.25, .13], hip: [.16, -.005], st };
  }
  { // feral pigeon; variant 1 = darker checkered bird
    const B = new K.Bird(), grey = ['#a7b2c1', '#687286'], dark = '#2b2d34';
    const st = [[-.135, .108, .015, .008], [-.095, .108, .037, .022], [-.048, .108, .058, .05], [.008, .113, .068, .064], [.052, .128, .062, .067], [.082, .157, .043, .05, .2], [.094, .192, .029, .031, .6], [.108, .219, .029, .029, 1], [.13, .222, .025, .025, 1], [.146, .217, .012, .013, 1], [.156, .214, .009, .009, 1], [.174, .206, .002, .002, 1]];
    K.loft(B, st, 10, (i, th, s) => i >= 10 ? '#2c2a2c' : i === 9 ? '#d9d5d0' : i >= 7 ? ['#6f7d93', '#4d576b'] : i === 6 ? [th < 1.7 ? '#3f8a6e' : '#4d7f78', '#2f6b5a'] : i === 5 ? [th < 1.9 ? '#7a5590' : '#66607f', '#5d3f72'] : i === 4 ? ['#6d6f8a', '#464a60'] : i <= 1 ? ['#4a5160', '#333845'] : th < 1.1 ? grey : ['#b0b9c6', '#767f91']);
    K.wings(B, { x: .045, y: .15, z: .025, span: .29, us: [0, .2, .45, .68, .85, 1], cs: [0, .4, .55, .72, .86, 1], le: [[0, .045], [.2, .058], [.45, .06], [.68, .032], [.85, -.005], [1, -.07]], te: [[0, -.085], [.2, -.082], [.45, -.068], [.68, -.074], [.85, -.082], [1, -.092]],
      top: (j, r) => j >= 3 ? (j === 3 && r < 2 ? '#6a7282' : '#3a3d46') : (r === 1 || r === 3) ? dark : r === 4 ? '#454a56' : ['#b8c1cd', '#78839a'],
      under: (j) => j >= 4 ? '#60646e' : '#d5d8de' });
    K.folded(B, st, { ts: [.062, .03, -.022, -.042, -.064, -.083, -.115, -.19], top: [[.062, 1.0], [.02, .62], [-.08, .4], [-.19, .16]], bot: [[.062, 1.45], [.02, 1.95], [-.04, 1.85], [-.11, 1.25], [-.19, .34]], rows: 3, skew: .026, minW: .016,
      col: (j) => j === 6 ? '#2f323a' : j === 2 || j === 4 ? dark : ['#bac3cf', '#7a859a'] });
    K.tail(B, { z0: -.1, y0: .112, w0: .024, z1: -.185, y1: .106, w1: .042, round: .012, band: '#22242a' }, ['#6b7485', '#4a5263'], '#565c6a');
    K.legs(B, { x: .024, hip: .072, z: .002, r: .0052, toe: .03, col: '#cf6f72' });
    K.eyes(B, .128, .229, .0245, .0055, '#c9561c'); K.eyes(B, .129, .229, .0262, .0026, '#120d0a');
    out.pigeon = { geo: B.build(), shoulder: [.045, .15], wrist: .045 + .45 * .29, neck: [.14, .07], hip: [.072, .002], st };
  }
  { // mallard. variant 0 = drake, 1 = hen
    const B = new K.Bird();
    const st = [[-.235, .178, .012, .007], [-.19, .158, .062, .036], [-.115, .135, .11, .078], [-.01, .132, .128, .1], [.08, .14, .115, .1], [.135, .166, .078, .082], [.165, .208, .044, .05, .2], [.172, .236, .034, .037, .45], [.175, .25, .034, .036, .55], [.188, .292, .048, .047, 1], [.222, .3, .047, .043, 1], [.25, .29, .03, .026, 1], [.265, .278, .025, .014, 1], [.315, .268, .023, .009, 1], [.328, .265, .006, .003, 1]];
    const H = ['#9a7a54', '#80623f', '#ad8d63', '#765a3c', '#a2825a'], hen = (i, k) => H[(i * 7 + k * 3 + ((i * k) % 3)) % H.length];
    K.loft(B, st, 10, (i, th, s) => {
      const k = Math.floor(th * 4) + (s > 0 ? 0 : 1);
      if (i >= 11) return ['#e9bd2a', th < .7 && i < 13 ? '#4c3a2a' : '#c9772c'];
      if (i >= 8) return [th < 1.9 ? '#14563a' : '#1d7049', i >= 9 && th > .9 && th < 1.5 ? '#3e2d1f' : th < .8 ? '#5a432d' : '#b79a72'];
      if (i === 7) return ['#f4f3ee', '#a98a64'];
      if (i >= 4) return ['#7c4230', hen(i, k)];
      if (i <= 1) return [th < 1.7 ? '#15151a' : '#d9d8d2', hen(i, k)];
      return [th < .9 ? '#8d8072' : th < 2.4 ? '#c9cac6' : '#dddcd6', hen(i, k)];
    }, .12);
    K.wings(B, { x: .09, y: .2, z: .02, span: .36, us: [0, .22, .45, .68, .85, 1], cs: [0, .45, .72, .86, 1], le: [[0, .06], [.45, .065], [.68, .03], [.85, -.01], [1, -.08]], te: [[0, -.1], [.45, -.085], [.85, -.09], [1, -.105]],
      top: (j, r) => j >= 3 ? ['#5b5248', '#4f3e2d'] : r === 2 && j >= 1 ? '#3b3f9e' : r === 3 ? '#f2f2ee' : ['#8d857a', '#7d603f'], under: j => j >= 4 ? '#77706a' : '#d8d6d0' });
    K.folded(B, st, { ts: [.12, .06, -.03, -.09, -.15, -.21, -.265], top: [[.12, 1.0], [.04, .7], [-.14, .5], [-.265, .2]], bot: [[.12, 1.35], [.04, 1.8], [-.1, 1.65], [-.265, .5]], rows: 3, skew: .02,
      col: (j, r) => j === 3 && r === 1 ? '#2f3aa0' : j >= 4 ? ['#3f3833', '#4a3826'] : j === 3 ? ['#8d7f70', '#80633f'] : (j + r) % 2 ? ['#aaa398', '#a4845a'] : ['#b3ada3', '#866646'] });
    K.tail(B, { z0: -.18, y0: .162, w0: .04, z1: -.285, y1: .188, w1: .048, round: .035 }, ['#ecebe4', '#8a6c48'], ['#d4d2ca', '#9d7f58']);
    K.legs(B, { x: .045, hip: .085, z: -.02, r: .008, toe: .055, col: '#e07b22' });
    K.eyes(B, .222, .31, .045, .0075, '#0d0a08');
    out.mallard = { geo: B.build(), shoulder: [.09, .2], wrist: .09 + .45 * .36, neck: [.17, .14], hip: [.085, -.02], st, waterline: .098, centre: .132 };
  }
  { // mute swan
    const B = new K.Bird(), white = '#f6f5ef';
    const st = [[-.56, .34, .014, .01], [-.47, .29, .085, .05], [-.3, .24, .2, .14], [-.07, .225, .25, .185], [.15, .23, .215, .175], [.29, .265, .13, .13], [.365, .34, .076, .084, .05], [.405, .45, .056, .06, .15], [.392, .575, .047, .05, .3], [.358, .69, .042, .044, .48], [.358, .775, .042, .044, .7], [.39, .838, .047, .048, 1], [.45, .852, .046, .046, 1], [.492, .83, .031, .032, 1], [.508, .818, .029, .027, 1], [.548, .787, .02, .017, 1], [.596, .748, .007, .006, 1]];
    K.loft(B, st, 10, (i, th) => i >= 14 ? (i === 15 && th > 2.2 ? '#2a2422' : '#e8691d') : i === 13 ? '#141213' : i === 12 ? (th > .5 && th < 1.9 ? '#141213' : white) : white, .035);
    K.folded(B, st, { ts: [.23, .12, -.02, -.16, -.3, -.42, -.57], top: [[.23, .9], [.1, .5], [-.2, .42], [-.45, .2], [-.57, .1]], bot: [[.23, 1.25], [.1, 1.8], [-.15, 1.85], [-.35, 1.4], [-.57, .6]], rows: 3, skew: .035, minW: .03, lift: [[-.57, .03], [-.3, .075], [0, .06], [.23, 0]],
      mottle: .02, col: (j, r) => r === 2 || j >= 5 ? '#eeede7' : '#f8f7f2' });
    K.tail(B, { z0: -.47, y0: .31, w0: .06, z1: -.66, y1: .37, w1: .035, round: 0 }, white, '#deddd6');
    K.eyes(B, .462, .862, .044, .008, '#0c0a09');
    out.swan = { geo: B.build(), shoulder: [.16, .3], wrist: .5, neck: [.32, .31], hip: [.1, 0], st, waterline: .15, centre: .23 };
  }
  { // variant 0 = jackdaw (kaja), 1 = magpie (skata)
    const B = new K.Bird(), black = '#1b1c20', bl = ['#202126', '#15161b'], white = '#f3f3ee';
    const st = [[-.11, .132, .016, .01], [-.075, .128, .036, .027], [-.022, .128, .058, .055], [.038, .142, .064, .067], [.078, .168, .05, .057, .15], [.099, .204, .037, .039, .55], [.118, .231, .041, .039, 1], [.148, .233, .033, .033, 1], [.167, .227, .017, .019, 1], [.209, .214, .002, .002, 1]];
    K.loft(B, st, 10, (i, th) => i >= 8 ? '#0e0e10' : i >= 6 ? (th < .55 && i >= 6 ? ['#17181d', '#131418'] : th < 2.0 && i === 6 ? ['#6f737c', '#131418'] : bl) : i >= 4 ? [th < 2 ? '#62666f' : '#2a2b31', '#16171c'] : i >= 1 && th > 1.75 ? ['#2a2b31', white] : bl, .1);
    K.wings(B, { x: .045, y: .165, z: .015, span: .28, us: [0, .2, .45, .68, .85, 1], cs: [0, .45, .75, 1], le: [[0, .045], [.45, .058], [.68, .04], [.85, .012], [1, -.045]], te: [[0, -.085], [.45, -.08], [.68, -.088], [.85, -.085], [1, -.075]],
      top: (j, r) => [j >= 3 ? black : '#2b2e38', j >= 3 ? (r === 1 ? white : '#14202c') : j >= 1 ? '#1d3a5c' : white], under: j => [black, j >= 3 ? '#d8d8d4' : '#16171c'] });
    K.folded(B, st, { ts: [.075, .038, -.01, -.055, -.1, -.175], top: [[.075, .95], [.03, .6], [-.08, .42], [-.175, .14]], bot: [[.075, 1.3], [.03, 1.85], [-.05, 1.6], [-.175, .34]], rows: 3, skew: .016, minW: .016,
      col: (j, r) => j <= 1 && r === 0 ? ['#30333c', white] : j >= 3 ? ['#121318', '#163048'] : ['#2b2e38', '#1e3b5e'] });
    K.tail(B, { z0: -.085, y0: .136, w0: .022, z1: -.19, y1: .136, w1: .038, round: .02, stretch: .13 }, ['#1a1b20', '#143a3a'], black);
    K.legs(B, { x: .025, hip: .088, z: 0, r: .0052, toe: .032, col: '#18171a' });
    K.eyes(B, .143, .242, .0325, .0058, ['#d9dde4', '#2a1a10']); K.eyes(B, .144, .242, .0345, .0025, '#0b0b0c');
    out.corvid = { geo: B.build(), shoulder: [.045, .165], wrist: .045 + .45 * .28, neck: [.15, .08], hip: [.088, 0], st };
  }
  return out;
}

// ---------------------------------------------------------------- shader
function birdMaterial(THREE, S) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  const u = { uW: { value: new THREE.Vector3(S.shoulder[0], S.shoulder[1], S.wrist) }, uH: { value: new THREE.Vector4(S.neck[0], S.neck[1], S.hip[0], S.hip[1]) } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = `attribute vec4 aInfo; attribute vec3 colorB; attribute vec4 iA; attribute vec4 iB; uniform vec3 uW; uniform vec4 uH;
vec2 bRot(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(v.x * c - v.y * s, v.x * s + v.y * c); }
` + sh.vertexShader
      .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb = mix(color.rgb, colorB, iB.w);')
      .replace('#include <beginnormal_vertex>', `vec3 bp = position, bn = normal;
{
  float part = floor(aInfo.x + 0.5), side = aInfo.y;
  bool gone = (part == 1.0 && iA.z > 0.5) || (part == 4.0 && iA.z < 0.5);
  if (gone) bp = vec3(0.0, uW.y - 0.05, 0.0);
  else if (part == 1.0) { // open wing: the arm lifts from the shoulder, the hand follows late and bends more towards the tip
    float ph = iA.x, amp = iA.y, out_ = max(aInfo.z - 0.45, 0.0);
    float a2 = (-0.17 + amp * sin(ph - 1.15) * 0.7) * min(out_ * 6.0, 1.0) * (0.6 + 1.1 * out_);
    float a1 = 0.13 + amp * (sin(ph) * 0.8 + 0.08);
    if (out_ > 0.0) {
      vec2 w = vec2(side * uW.z, uW.y);
      float d = abs(bp.x - w.x);
      bp.z -= amp * max(cos(ph), 0.0) * d * 0.45;
      bp.xy = w + bRot(bp.xy - w, side * a2); bn.xy = bRot(bn.xy, side * a2);
    }
    vec2 s = vec2(side * uW.x, uW.y);
    bp.xy = s + bRot(bp.xy - s, side * a1); bn.xy = bRot(bn.xy, side * a1);
  } else if (part == 2.0) {
    float a = iB.y >= 0.0 ? sin(iB.x + side * 1.5708) * iB.y : -1.4 * iB.y;
    bp.yz = uH.zw + bRot(bp.yz - uH.zw, a);
  } else if (part == 3.0) bp.z -= aInfo.z * iB.w;
  if (aInfo.w > 0.0) {
    float a = iA.w * aInfo.w;
    bp.yz = uH.xy + bRot(bp.yz - uH.xy, a); bn.yz = bRot(bn.yz, a);
    bp.z += iB.z * aInfo.w;
  }
}
vec3 objectNormal = bn;`)
      .replace('#include <begin_vertex>', 'vec3 transformed = bp;');
  };
  m.customProgramCacheKey = () => 'khr-bird';
  return m;
}

// one instanced mesh per species with its two animation attributes
export function createBirdMeshes(THREE, counts) {
  const G = speciesGeometry(THREE), M = {};
  for (const k in G) {
    const n = counts[k] || 1, S = G[k], geo = S.geo;
    const iA = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), iB = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    iA.setUsage(THREE.DynamicDrawUsage); iB.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('iA', iA); geo.setAttribute('iB', iB);
    const mesh = new THREE.InstancedMesh(geo, birdMaterial(THREE, S), n);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.receiveShadow = false; mesh.name = 'bird-' + k;
    M[k] = { mesh, iA, iB, n: 0, max: n, tris: geo.attributes.position.count / 3, waterline: S.waterline || 0, centre: S.centre || 0 };
  }
  return M;
}

// soft contact shadows and the rings around swimming birds
function decal(THREE, rings, seg, rgbv, n) {
  const pos = [], colr = [];
  const v = (r, a, al) => { pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); colr.push(rgbv, rgbv, rgbv, al); };
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < seg; k++) {
    const a = k / seg * TAU, b = (k + 1) / seg * TAU, [r0, a0] = rings[i], [r1, a1] = rings[i + 1];
    v(r0, a, a0); v(r1, b, a1); v(r1, a, a1); if (r0 > 0) { v(r0, a, a0); v(r0, b, a0); v(r1, b, a1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 4));
  const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), n);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.renderOrder = 2; return m;
}

// ---------------------------------------------------------------- behaviour
const COUNTS = { gull: 20, pigeon: 24, mallard: 16, swan: 4, corvid: 10 };
const R = (a, b) => a + Math.random() * (b - a);
const wrap = a => a - TAU * Math.round(a / TAU);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

export function initBirds(THREE, { scene, D, shore, pip, hAt, asphAt, inBuildingQ, inPark, onDeck, P }) {
  const M = createBirdMeshes(THREE, COUNTS);
  for (const k in M) scene.add(M[k].mesh);
  const nBirds = Object.values(COUNTS).reduce((a, b) => a + b, 0);
  const shadows = decal(THREE, [[0, .34], [.55, .22], [1, 0]], 6, 0, nBirds), wakes = decal(THREE, [[.6, 0], [.82, .2], [1, 0]], 10, .75, COUNTS.mallard + COUNTS.swan + COUNTS.gull);
  shadows.name = 'bird-shadow'; wakes.name = 'bird-wake'; scene.add(shadows, wakes);

  // ---- what the birds stand on: the ground, or the footpath ribbon laid 12 cm above it
  const paths = new Map();
  for (const rd of D.roads) if (rd.k !== 0) { const p = P(rd.p), hw = rd.w / 2; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1], s = [a[0], a[1], b[0] - a[0], b[1] - a[1], hw];
    for (let gx = Math.floor((Math.min(a[0], b[0]) - hw) / 16); gx <= Math.floor((Math.max(a[0], b[0]) + hw) / 16); gx++) for (let gy = Math.floor((Math.min(a[1], b[1]) - hw) / 16); gy <= Math.floor((Math.max(a[1], b[1]) + hw) / 16); gy++) { const k = gx * 4096 + gy; let l = paths.get(k); if (!l) paths.set(k, l = []); l.push(s); } } }
  const gnd = (x, y) => {
    const l = paths.get(Math.floor(x / 16) * 4096 + Math.floor(y / 16));
    if (l) for (let i = 0; i < l.length; i++) { const s = l[i], t = clamp(((x - s[0]) * s[2] + (y - s[1]) * s[3]) / (s[2] * s[2] + s[3] * s[3] || 1), 0, 1), dx = x - s[0] - s[2] * t, dy = y - s[1] - s[3] * t; if (dx * dx + dy * dy < s[4] * s[4]) return hAt(x, y) + .12; }
    return hAt(x, y);
  };

  // ---- places
  const dry = (x, y) => pip(shore, x, y) && !asphAt(x, y) && !inBuildingQ(x, y) && !onDeck(x, y, .5);
  const roomy = (x, y) => dry(x, y) && !inBuildingQ(x + 1, y) && !inBuildingQ(x - 1, y) && !inBuildingQ(x, y + 1) && !inBuildingQ(x, y - 1);
  // open water: not under a floating deck, a jetty or a moored boat
  const HULL = [[9, 3.1], [24, 5.4], [15, 4.8], [9.6, 3], [7.4, 2.4]];
  const moored = (D.boats || []).map(([x, y, a, k]) => { const [l, w] = HULL[k] || HULL[0]; return [x, y, Math.sin(a), Math.cos(a), l / 2, w / 2 + 1.2]; });
  const decks = (D.piers || []).map(p => { const r = P(p.p), xs = r.map(q => q[0]), ys = r.map(q => q[1]); return [Math.min(...xs) - 2, Math.min(...ys) - 2, Math.max(...xs) + 2, Math.max(...ys) + 2, r]; });
  decks.push([802, -596, 842, -570, [[802, -596], [842, -596], [842, -570], [802, -570]]]); // the small jetties built in places/malarstrand.js
  const wet = (x, y) => {
    if (pip(shore, x, y)) return false;
    for (let i = 0; i < moored.length; i++) { const b = moored[i], dx = x - b[0], dy = y - b[1]; if (Math.abs(dx) > 16 || Math.abs(dy) > 16) continue; const t = clamp(dx * b[2] + dy * b[3], -b[4], b[4]), ex = dx - b[2] * t, ey = dy - b[3] * t; if (ex * ex + ey * ey < b[5] * b[5]) return false; }
    for (let i = 0; i < decks.length; i++) { const d = decks[i]; if (x < d[0] || x > d[2] || y < d[1] || y > d[3]) continue; const r = d[4]; if (pip(r, x, y) || pip(r, x + 1.5, y) || pip(r, x - 1.5, y) || pip(r, x, y + 1.5) || pip(r, x, y - 1.5)) return false; }
    return true;
  };
  const edge = []; // every few metres along the quay: point and the inward normal
  for (let i = 0; i < shore.length; i++) {
    const a = shore[i], b = shore[(i + 1) % shore.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .5) continue;
    for (let s = l < 6 ? l / 2 : 3; s < l; s += 6) edge.push([a[0] + (b[0] - a[0]) * s / l, a[1] + (b[1] - a[1]) * s / l, -(b[1] - a[1]) / l, (b[0] - a[0]) / l]);
  }
  const plazas = [], lawns = [];
  const centre = r => { let x = 0, y = 0; for (const p of r) { x += p[0]; y += p[1]; } return [x / r.length, y / r.length]; };
  for (const a of D.plazas) plazas.push(centre(P(a.p)));
  for (const p of D.places || []) plazas.push([p[1], p[2]]);
  for (const a of D.areas) if (a.c === 'park') { const r = P(a.p), c = centre(r); lawns.push(c); for (let i = 0; i < r.length; i += 3) lawns.push([(r[i][0] + c[0]) / 2, (r[i][1] + c[1]) / 2]); }
  // pigeons also gather along the quays, so that there are some wherever people are
  for (let i = 0; i < edge.length; i += 25) { const e = edge[i]; plazas.push([e[0] + e[2] * 5, e[1] + e[3] * 5]); }

  let PX = 0, PY = 0, minD = 8, T = 0;
  // a random spot from a list, between minD and maxD from the player, away from the other groups
  const pickFrom = (list, maxD, make, taken) => {
    const near = list.filter(e => { const d = Math.hypot(e[0] - PX, e[1] - PY); return d < maxD && d > minD; });
    for (let t = 0; t < 40 && near.length; t++) {
      const e = near.length > 6 && t < 8 ? near.slice().sort((a, b) => Math.hypot(a[0] - PX, a[1] - PY) - Math.hypot(b[0] - PX, b[1] - PY))[Math.floor(Math.random() * 6)] : near[Math.floor(Math.random() * near.length)];
      const q = make(e); if (q && !taken.some(o => o.on && Math.hypot(o.x - q[0], o.y - q[1]) < 14)) return q;
    }
    return null;
  };
  const spotNear = (x, y, r, ok) => { for (let t = 0; t < 14; t++) { const a = R(0, TAU), d = Math.sqrt(Math.random()) * r, X = x + Math.cos(a) * d, Y = y + Math.sin(a) * d; if (ok(X, Y)) return [X, Y]; } return null; };

  // ---- birds
  const bird = (sp, o) => Object.assign({ sp, x: 0, y: 0, alt: 0, h: R(0, TAU), on: false, state: 'idle', t: R(0, 3), ph: R(0, TAU), flap: 0, amp: 0, fold: 1, head: 0, headT: 0, headZ: 0, leg: 0, legA: 0, roll: 0, pitch: 0, tx: 0, ty: 0, sx: 0, sy: 0, sz: 0, ex: 0, ey: 0, ez: 0, dur: 1, H: 0, v: 0, sc: 1, vr: 0, sit: false, g: null, role: '' }, o);
  const gulls = [], pigeons = [], ducks = [], swans = [], corvids = [], groups = [];
  const group = (kind, list, birds) => { const g = { kind, x: 0, y: 0, on: false, birds }; for (const b of birds) { b.g = g; list.push(b); } groups.push(g); return g; };
  const gull = (i, role) => { const big = i % 3 === 0; return bird('gull', { role, vr: big ? 1 : 0, sc: (big ? 1.06 : .78) * R(.95, 1.04), rate: big ? 17 : 21 }); };
  for (let i = 0; i < 3; i++) group('air', gulls, [0, 1, 2].map(k => gull(i * 3 + k, 'air')));
  for (let i = 0; i < 3; i++) group('quay', gulls, [0, 1, 2].map(k => gull(9 + i * 3 + k, k === 2 ? 'walk' : 'rest')));
  group('float', gulls, [0, 1].map(k => gull(18 + k, 'float')));
  for (let i = 0; i < 4; i++) group('pigeon', pigeons, [0, 1, 2, 3, 4, 5].map(k => bird('pigeon', { vr: k % 5 === 3 ? 1 : k % 7 === 5 ? .6 : (k % 3) * .12, sc: R(.95, 1.08), rate: 44 })));
  for (let i = 0; i < 4; i++) group('duck', ducks, [0, 1, 2, 3].map(k => bird('mallard', { vr: k % 2, sc: (k % 2 ? .95 : 1.03), rate: 30 })));
  for (let i = 0; i < 2; i++) group('swan', swans, [0, 1].map(k => bird('swan', { sc: k ? .94 : 1.03 })));
  for (let i = 0; i < 5; i++) group('corvid', corvids, [0, 1].map(() => bird('corvid', { vr: i % 2, sc: i % 2 ? 1.05 : 1, rate: 34 })));

  const quaySpot = (e, inset) => { const x = e[0] + e[2] * inset, y = e[1] + e[3] * inset; return roomy(x, y) ? [x, y, e] : null; };
  const waterSpot = (e, lo, hi) => { const d = R(lo, hi), x = e[0] - e[2] * d, y = e[1] - e[3] * d; return wet(x, y) && wet(x + 3, y) && wet(x - 3, y) && wet(x, y + 3) && wet(x, y - 3) ? [x, y, e] : null; };

  function home(g) { // put a flock somewhere around the player
    let q = null;
    if (g.kind === 'air') q = pickFrom(edge, 170, e => [e[0] - e[2] * R(12, 45), e[1] - e[3] * R(12, 45)], groups.filter(o => o.kind === 'air' && o !== g));
    else if (g.kind === 'quay') q = pickFrom(edge, 150, e => quaySpot(e, .85), groups.filter(o => o.kind === 'quay' && o !== g));
    else if (g.kind === 'float') q = pickFrom(edge, 150, e => waterSpot(e, 6, 18), []);
    else if (g.kind === 'duck') q = pickFrom(edge, 150, e => waterSpot(e, 4, 8), groups.filter(o => (o.kind === 'duck' || o.kind === 'swan') && o !== g));
    else if (g.kind === 'swan') q = pickFrom(edge, 170, e => waterSpot(e, 8, 16), groups.filter(o => (o.kind === 'duck' || o.kind === 'swan') && o !== g));
    else if (g.kind === 'pigeon') q = pickFrom(plazas, 160, e => spotNear(e[0], e[1], 8, roomy), groups.filter(o => o.kind === 'pigeon' && o !== g));
    else q = pickFrom(lawns, 160, e => spotNear(e[0], e[1], 12, roomy), groups.filter(o => o.kind === 'corvid' && o !== g));
    if (!q) return false;
    g.x = q[0]; g.y = q[1]; g.on = true; const e = q[2];
    g.birds.forEach((b, k) => {
      b.on = true; b.roll = b.pitch = b.head = b.headT = b.headZ = b.legA = 0; b.t = R(0, 4); b.h = R(0, TAU); b.fold = 1; b.amp = 0; b.sit = false;
      if (b.role === 'air') { b.state = 'air'; b.x = g.x + R(-30, 30); b.y = g.y + R(-30, 30); b.alt = R(9, 26); b.fold = 0; b.dur = 1e9; return; }
      if (b.role === 'float' || b.sp === 'mallard' || b.sp === 'swan') {
        b.state = 'swim'; b.x = g.x + (k - 1.5) * R(.8, 1.4); b.y = g.y + R(-1.2, 1.2); if (!wet(b.x, b.y)) { b.x = g.x; b.y = g.y; }
        if (k) b.h = g.birds[0].h + R(-.5, .5); b.alt = 0; b.tx = b.x; b.ty = b.y; return;
      }
      let s = null;
      if (g.kind === 'quay') { // along the edge itself, looking out over the water
        const ax = -e[3], ay = e[2], off = (k - 1) * R(1.1, 2.2), x = g.x + ax * off, y = g.y + ay * off;
        s = b.role === 'walk' ? spotNear(e[0] + e[2] * 2, e[1] + e[3] * 2, 1.5, dry) : dry(x, y) ? [x, y] : null;
        if (b.role === 'rest') b.h = Math.atan2(-e[3], -e[2]) + R(-.7, .7);
        b.sit = b.role === 'rest' && Math.random() < .45;
      } else s = spotNear(g.x, g.y, g.kind === 'pigeon' ? 2.6 : 4, dry);
      b.x = s ? s[0] : g.x; b.y = s ? s[1] : g.y; b.tx = b.x; b.ty = b.y; b.state = 'idle'; b.alt = 0;
    });
    return true;
  }

  // ---- flight between two points
  function takeOff(b, x, y, z, dur, H, delay) {
    b.state = 'hop'; b.sx = b.x; b.sy = b.y; b.sz = b.alt > 0 ? b.alt : 0; b.ex = x; b.ey = y; b.ez = z; b.dur = dur; b.H = H; b.t = -delay; b.sit = false; b.ph = R(0, TAU);
  }
  // somewhere to flee to: away from the player, on open ground, without a house in the way
  function refuge(x, y, lo, hi) {
    const away = Math.atan2(y - PY, x - PX);
    for (let t = 0; t < 30; t++) {
      const a = away + R(-1, 1) * (t < 15 ? 1.2 : 3.1), d = R(lo, hi), X = x + Math.cos(a) * d, Y = y + Math.sin(a) * d;
      if (!roomy(X, Y) || Math.hypot(X - PX, Y - PY) < 7 || Math.abs(hAt(X, Y) - hAt(x, y)) > 3) continue;
      let clear = true; for (let s = 2; s < d && clear; s += 2) if (inBuildingQ(x + Math.cos(a) * s, y + Math.sin(a) * s)) clear = false;
      if (clear) return [X, Y];
    }
    return null;
  }
  function flush(g, b) {
    if (g.kind === 'quay') { // gulls take to the air, circle and come back later
      for (const o of g.birds) if (o.state !== 'air' && o.state !== 'hop' && o.state !== 'land' && Math.hypot(o.x - b.x, o.y - b.y) < 5) { o.ex = o.x; o.ey = o.y; o.state = 'air'; o.t = 0; o.dur = R(9, 18); o.alt = .05; o.h = Math.atan2(o.y - PY, o.x - PX) + R(-.6, .6); o.sit = false; o.ph = R(0, TAU); }
      return;
    }
    const to = refuge(b.x, b.y, 9, 22);
    if (to) { g.x = to[0]; g.y = to[1]; }
    for (const o of g.birds) {
      if (o.state === 'hop') continue;
      const s = spotNear(g.x, g.y, 2.4, dry) || [g.x, g.y], d = Math.hypot(s[0] - o.x, s[1] - o.y);
      takeOff(o, s[0], s[1], 0, to ? d / 7 + .7 : 6, to ? R(2.2, 4) : R(9, 13), R(0, .3));
    }
  }

  // ---- per-bird updates
  function fly(b, dt) { // free flight with a wandering course: gulls
    const g = b.g; b.t += dt;
    let turn = Math.sin(T * .23 + b.ph) * .3 + Math.sin(T * .57 + b.ph * 2.7) * .22;
    const hx = g.x - b.x, hy = g.y - b.y, hd = Math.hypot(hx, hy);
    if (hd > 40) turn += clamp(wrap(Math.atan2(hy, hx) - b.h), -.8, .8) * Math.min(1, (hd - 40) / 25);
    b.h += turn * dt;
    const spd = 6.5 + Math.sin(T * .31 + b.ph) * 1.2;
    const climbing = b.role !== 'air' && b.t < 4;
    b.x += Math.cos(b.h) * spd * dt; b.y += Math.sin(b.h) * spd * dt;
    let want = b.role === 'air' ? 15 + Math.sin(T * .13 + b.ph * 1.7) * 7 : 10 + Math.sin(T * .2 + b.ph) * 2;
    if (pip(shore, b.x, b.y)) want = Math.max(want, hAt(b.x, b.y) < 40 ? 25 : want); // clear the roofs
    const dz = clamp(want - b.alt, -1.6, climbing ? 4 : 2); b.alt += dz * dt * (climbing ? 1 : .7);
    const beating = climbing || dz > 1.2 || Math.sin(T * .55 + b.ph * 3.1) + Math.sin(T * .21 + b.ph) * .5 > .55;
    b.amp += ((beating ? (climbing ? 1 : .72) : 0) - b.amp) * Math.min(1, dt * 3.5);
    b.flap += dt * (b.sc > 1 ? 16 : 20) * (climbing ? 1.2 : 1);
    b.roll += (clamp(-turn * 1.1, -.65, .65) - b.roll) * Math.min(1, dt * 2);
    b.pitch = -dz * .09; b.fold = 0; b.head = 0; b.legA = -1;
    if (b.role !== 'air' && b.t > b.dur) { // glide down to the old place
      if (b.role === 'float' ? wet(b.ex, b.ey) : dry(b.ex, b.ey)) { const d = Math.hypot(b.ex - b.x, b.ey - b.y); b.sx = b.x; b.sy = b.y; b.sz = b.alt; b.ez = 0; b.dur = d / 7 + 1.5; b.H = 0; b.t = 0; b.state = 'land'; }
      else b.t = 0;
    }
  }
  function hop(b, dt) { // from a to b on a curve: take-off, flight, landing
    b.t += dt;
    if (b.t < 0) { b.head = -.25; return; }
    const s = Math.min(1, b.t / b.dur), e = b.state === 'land' ? s * s * (3 - 2 * s) * .5 + s * .5 : s * s * (3 - 2 * s) * .65 + s * .35;
    const nx = b.sx + (b.ex - b.sx) * e, ny = b.sy + (b.ey - b.sy) * e, g0 = b.ez, vz = b.alt;
    // if the way out is the way back (nowhere to go), swing round in a circle
    const loop = b.dur > 5 ? Math.sin(s * PI) * 9 : 0, X = nx + Math.cos(s * TAU + b.ph) * loop, Y = ny + Math.sin(s * TAU + b.ph) * loop;
    const dx = X - b.x, dy = Y - b.y;
    if (dx * dx + dy * dy > 1e-6) { const want = Math.atan2(dy, dx), d = wrap(want - b.h); b.h += d * Math.min(1, dt * 10); b.roll = clamp(-d * 1.2, -.5, .5); }
    b.x = X; b.y = Y; b.alt = b.sz * (1 - e) + g0 * e + Math.sin(PI * s) * b.H;
    const rise = (b.alt - vz) / Math.max(dt, .001), flare = s > .78;
    b.fold = 0; b.legA = flare ? -(1 - s) * 3 : -1;
    const big = b.sp === 'gull';
    b.amp += (((s < .35 || flare) ? 1.15 : big && b.state === 'land' ? .1 : .7) - b.amp) * Math.min(1, dt * 9);
    b.flap += dt * b.rate * (s < .3 ? 1.25 : 1);
    b.pitch = flare ? -.6 * Math.sin((s - .78) / .22 * PI) - .15 : clamp(-rise * .12, -.6, .3);
    b.head = 0; b.headZ = 0;
    if (s >= 1) { b.state = b.role === 'float' ? 'swim' : 'idle'; b.alt = 0; b.t = R(.3, 2); b.fold = 1; b.amp = 0; b.roll = b.pitch = b.legA = 0; b.tx = b.x; b.ty = b.y; }
  }
  function ground(b, dt) { // standing, pecking, walking
    b.t -= dt; b.fold = 1; b.amp = 0; b.roll = 0; b.alt = 0;
    const corvid = b.sp === 'corvid', pig = b.sp === 'pigeon';
    if (b.state === 'walk') {
      const dx = b.tx - b.x, dy = b.ty - b.y, d = Math.hypot(dx, dy), v = pig ? .34 : corvid ? .45 : .4;
      if (d < .06 || b.t <= 0) { b.state = 'idle'; b.t = R(.5, 3); }
      else {
        const turn = wrap(Math.atan2(dy, dx) - b.h); b.h += clamp(turn, -5 * dt, 5 * dt);
        const k = Math.max(0, Math.cos(turn)) * v * dt, x = b.x + Math.cos(b.h) * k, y = b.y + Math.sin(b.h) * k;
        if (dry(x, y)) { b.x = x; b.y = y; } else { b.state = 'idle'; b.t = R(.3, 1); }
        b.leg += dt * (pig ? 17 : 13); b.legA = .5;
        const c = (b.leg / PI) % 1; // the head stays put while the body walks under it, then darts forward
        b.headZ = pig ? (c < .7 ? .02 - c / .7 * .035 : -.015 + (c - .7) / .3 * .035) : Math.sin(b.leg * 2) * .006;
      }
    } else {
      b.legA *= .8; b.headZ *= .85;
      if (b.state === 'peck') { b.headT = Math.sin(T * 11 + b.ph) > -.2 ? 1.25 : .7; if (b.t <= 0) { b.state = 'idle'; b.headT = 0; b.t = R(.4, 2.5); } }
      else {
        b.headT = Math.sin(T * .7 + b.ph * 5) > .8 ? -.2 : 0;
        if (b.t <= 0) {
          if (b.role === 'rest') { b.t = R(2, 8); if (Math.random() < .5) b.h += R(-.5, .5); }
          else if (Math.random() < (b.role === 'walk' ? .2 : .45)) { b.state = 'peck'; b.t = R(.6, 2.2); }
          else {
            const g = b.g, far = Math.hypot(b.x - g.x, b.y - g.y) > 3.5, s = spotNear(far ? g.x : b.x, far ? g.y : b.y, b.role === 'walk' ? 3.5 : 1.6, dry);
            if (s) { b.tx = s[0]; b.ty = s[1]; b.state = 'walk'; b.t = R(2, 7); } else b.t = 1;
          }
        }
      }
    }
    b.head += (b.headT - b.head) * Math.min(1, dt * 12);
    b.pitch = b.state === 'peck' ? Math.max(0, b.head) * .35 : 0;
  }
  function swim(b, k, dt) {
    const g = b.g, lead = g.birds[k - (k % 2)];
    b.t -= dt; b.fold = 1; b.amp = 0; b.legA = 0; b.alt = 0;
    let tx = b.tx, ty = b.ty;
    if (lead !== b && b.sp !== 'gull') { tx = lead.x - Math.cos(lead.h) * .8 - Math.sin(lead.h) * .5; ty = lead.y - Math.sin(lead.h) * .8 + Math.cos(lead.h) * .5; }
    else if (Math.hypot(tx - b.x, ty - b.y) < .7 || b.t <= 0) { const s = spotNear(g.x, g.y, b.sp === 'swan' ? 9 : 5, wet); if (s) { b.tx = s[0]; b.ty = s[1]; } b.t = R(6, 16); }
    const dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy), dab = b.dab > 0;
    let want = dab || d < .25 ? 0 : (b.sp === 'swan' ? .4 : b.sp === 'gull' ? .08 : .3) * Math.min(1.8, d);
    if (d > .25) b.h += clamp(wrap(Math.atan2(dy, dx) - b.h), -1.4 * dt, 1.4 * dt);
    b.v += (want - b.v) * Math.min(1, dt * 1.5);
    const x = b.x + Math.cos(b.h) * b.v * dt, y = b.y + Math.sin(b.h) * b.v * dt;
    if (wet(x + Math.cos(b.h) * .7, y + Math.sin(b.h) * .7)) { b.x = x; b.y = y; } else { b.v = 0; b.tx = g.x; b.ty = g.y; b.h += dt; }
    if (b.sp === 'mallard') {
      if (b.dab > 0) b.dab -= dt; else if (Math.random() < dt * .06) b.dab = R(1.6, 3.5);
      const goal = b.dab > .4 ? 1.45 : 0; b.pitch += (goal - b.pitch) * Math.min(1, dt * 4);
    } else if (b.sp === 'swan') { b.head = Math.sin(T * .23 + b.ph) > .72 ? .95 : Math.sin(T * .4 + b.ph * 2) * .1; }
    else b.head = 0;
    b.headZ = b.sp === 'mallard' ? Math.sin(T * 4 + b.ph) * .006 * Math.min(1, b.v * 4) : 0;
  }

  // ---- drawing
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(0, 0, 0, 'YXZ'), v = new THREE.Vector3(), sv = new THREE.Vector3(), q0 = new THREE.Quaternion();
  let nS = 0, nW = 0;
  function draw(b, night) {
    const S = M[b.sp], flying = b.state === 'air' || ((b.state === 'hop' || b.state === 'land') && b.t >= 0);
    if (!b.on || (night && b.state !== 'swim')) return;
    const dx = b.x - PX, dy = b.y - PY, d2 = dx * dx + dy * dy;
    if (d2 > (b.sp === 'pigeon' || b.sp === 'corvid' ? 120 * 120 : 210 * 210)) return;
    const sc = b.sc, yaw = b.h + PI / 2, i = S.n++;
    let x = b.x, z = -b.y, y, gy = 0, water = b.state === 'swim';
    if (water) {
      const bob = Math.sin(T * 1.9 + b.ph) * .008, wl = b.sp === 'gull' ? .17 : S.waterline;
      if (b.sp === 'mallard' && b.pitch > .01) { // tip up around the middle of the body
        const c = S.centre * sc, sn = Math.sin(b.pitch), cs = Math.cos(b.pitch);
        x -= Math.sin(yaw) * c * sn; z -= Math.cos(yaw) * c * sn; y = (S.centre - wl) * sc - c * cs + bob - sn * .015;
      } else y = -wl * sc + bob;
    } else {
      gy = b.state === 'air' || (flying && !pip(shore, b.x, b.y)) ? 0 : gnd(b.x, b.y);
      y = gy + b.alt - (b.sit ? (b.sp === 'gull' ? .115 : .05) * sc : 0);
    }
    eu.set(b.pitch, yaw, b.roll); q.setFromEuler(eu); m4.compose(v.set(x, y, z), q, sv.set(sc, sc, sc)); S.mesh.setMatrixAt(i, m4);
    const A = S.iA.array, B = S.iB.array, o = i * 4;
    A[o] = b.flap; A[o + 1] = b.amp; A[o + 2] = b.fold; A[o + 3] = b.head;
    B[o] = b.leg; B[o + 1] = b.sit ? 0 : b.legA; B[o + 2] = b.headZ; B[o + 3] = b.vr;
    const len = (b.sp === 'swan' ? .55 : b.sp === 'gull' ? .24 : b.sp === 'mallard' ? .24 : .14) * sc;
    if (water) {
      const p = 1 + Math.sin(T * 1.7 + b.ph) * .07, r = len * 1.25 * p, back = len * .25 + b.v * .5;
      eu.set(0, yaw, 0); q.setFromEuler(eu); m4.compose(v.set(b.x - Math.cos(b.h) * back * .5, .012, -b.y + Math.sin(b.h) * back * .5), q, sv.set(r * .8, 1, r * (1.1 + b.v * 1.4))); wakes.setMatrixAt(nW++, m4);
    } else if (d2 < 3600 && (!flying || b.alt < 3) && pip(shore, b.x, b.y)) {
      const k = flying ? 1 - b.alt / 3.5 : 1;
      eu.set(0, yaw, 0); q.setFromEuler(eu); m4.compose(v.set(b.x, gnd(b.x, b.y) + .012, -b.y), q, sv.set(len * .75 * k, 1, len * 1.15 * k)); shadows.setMatrixAt(nS++, m4);
    }
  }

  let lastX = 1e9, lastY = 1e9, checkT = 0;
  const flocks = [[gulls, 'gull'], [pigeons, 'pigeon'], [ducks, 'mallard'], [swans, 'swan'], [corvids, 'corvid']];
  function update(dt, px, py, now, nightF = 0) {
    if (!(dt >= 0) || !Number.isFinite(px + py + now)) return;
    dt = Math.min(dt, .1); T = now / 1000; PX = px; PY = py;
    const jump = Math.hypot(px - lastX, py - lastY) > 40; lastX = px; lastY = py;
    if ((checkT -= dt) < 0 || jump) {
      checkT = 1; minD = jump ? 7 : 60; let budget = jump ? 99 : 2;
      for (const g of groups) {
        const d = Math.hypot(g.x - px, g.y - py), lim = g.kind === 'pigeon' || g.kind === 'corvid' ? 130 : 210;
        if (budget > 0 && (!g.on || d > (jump ? lim * .45 : lim))) { budget--; if (!home(g) && d > lim) { g.on = false; for (const b of g.birds) b.on = false; } }
      }
    }
    const night = nightF > .8;
    for (const g of groups) {
      if (!g.on) continue;
      for (let k = 0; k < g.birds.length; k++) {
        const b = g.birds[k];
        if (b.state === 'air') fly(b, dt);
        else if (b.state === 'hop' || b.state === 'land') hop(b, dt);
        else if (b.state === 'swim') swim(b, k, dt);
        else {
          ground(b, dt);
          const dx = b.x - px, dy = b.y - py;
          if (dx * dx + dy * dy < (b.sp === 'pigeon' ? 10 : b.sp === 'gull' ? 14 : 30) && !night) flush(g, b);
        }
      }
    }
    nS = 0; nW = 0;
    for (const f of flocks) { const S = M[f[1]]; S.n = 0; const list = f[0]; for (let i = 0; i < list.length; i++) draw(list[i], night); S.mesh.count = S.n; S.mesh.instanceMatrix.needsUpdate = true; S.iA.needsUpdate = true; S.iB.needsUpdate = true; }
    shadows.count = nS; wakes.count = nW; shadows.instanceMatrix.needsUpdate = true; wakes.instanceMatrix.needsUpdate = true;
    shadows.material.opacity = 1 - nightF * .7; wakes.material.opacity = 1 - nightF * .8;
  }
  const stats = () => { let max = 0, draws = 2; for (const k in M) { max += M[k].tris * M[k].max; draws++; } max += shadows.geometry.attributes.position.count / 3 * nBirds + wakes.geometry.attributes.position.count / 3 * (COUNTS.mallard + COUNTS.swan + COUNTS.gull); return { draws, maxTris: Math.round(max), per: Object.fromEntries(Object.entries(M).map(([k, s]) => [k, s.tris])) }; };
  return { update, gulls, pigeons, ducks, swans, corvids, groups, meshes: M, stats, groundAt: gnd };
}
