// Landmarks across the water, seen from Kungsholmen at 150-900 m: Karlbergs slott, Bonnierhuset with its low block,
// Bonniers Konsthall, Högalidskyrkan, Riddarholmskyrkan, Münchenbryggeriet, Mariahissen and Laurinska huset.
// Plans and heights from the laser scan and aerial photo (h = height above the sea - 0.7). Nobody can walk there: no solids.
export function build(K) {
  const { THREE, scene, col, LOOK } = K, U = LOOK.U;
  const rad = d => d * Math.PI / 180, hsh = n => { const s = Math.sin(n * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };

  // ---------- canvas textures: one window bay x one floor, with a mask of the glass for lit windows at night
  const S = 128;
  const tex = draw => {
    const c = document.createElement('canvas'), m = document.createElement('canvas'); c.width = c.height = m.width = m.height = S;
    const x = c.getContext('2d'), y = m.getContext('2d'); y.fillStyle = '#000'; y.fillRect(0, 0, S, S);
    const R = (col0, a, b, w, h) => { x.fillStyle = col0; x.fillRect(a, b, w, h); };
    const glass = (a, b, w, h, col0 = '#26333d') => { R(col0, a, b, w, h); y.fillStyle = '#fff'; y.fillRect(a, b, w, h); };
    const bar = (col0, a, b, w, h) => { R(col0, a, b, w, h); y.fillStyle = '#000'; y.fillRect(a, b, w, h); };
    draw(x, y, R, glass, bar);
    const t = new THREE.CanvasTexture(c), k = new THREE.CanvasTexture(m); for (const q of [t, k]) { q.wrapS = q.wrapT = THREE.RepeatWrapping; q.anisotropy = 8; } t.colorSpace = THREE.SRGBColorSpace;
    return { t, k };
  };
  const speck = (x, base, vary, n, w, h, seed) => { x.fillStyle = base; x.fillRect(0, 0, S, S); for (let i = 0; i < n; i++) { const q = hsh(seed + i); x.fillStyle = q > .5 ? `rgba(255,235,215,${(q - .5) * vary})` : `rgba(40,10,5,${(.5 - q) * vary})`; x.fillRect((hsh(seed + i * 3.1) * S / w | 0) * w, (hsh(seed + i * 7.7) * S / h | 0) * h, w, h); } };
  const bricks = (x, base, mortar, seed) => { speck(x, base, .5, 700, 8, 4, seed); x.fillStyle = mortar; for (let v = 0; v < S; v += 4) x.fillRect(0, v, S, .6); };

  const TX = {
    karl: tex((x, y, R, glass, bar) => { speck(x, '#f0ece0', .08, 250, 6, 4, 1);
      R('rgba(90,80,60,.28)', 39, 31, 55, 82); R('#c5c0b2', 36, 22, 56, 87); R('#d6d2c6', 33, 18, 62, 7); R('rgba(60,50,40,.3)', 33, 25, 62, 3);
      glass(43, 30, 42, 72); for (const [a, b, w, h] of [[43, 30, 42, 3], [43, 99, 42, 3], [43, 30, 3, 72], [82, 30, 3, 72], [62, 30, 4, 72], [43, 52, 42, 3], [43, 76, 42, 2]]) bar('#f4f2ea', a, b, w, h);
      R('rgba(10,15,25,.35)', 46, 33, 36, 6); R('#cfcabc', 33, 108, 62, 6); R('rgba(60,50,40,.25)', 36, 114, 56, 3); }),
    bon: tex((x, y, R, glass, bar) => { bricks(x, '#995240', 'rgba(215,190,170,.35)', 5);
      R('rgba(50,15,8,.5)', 24, 27, 82, 75); R('#e9e5da', 25, 31, 78, 68); glass(31, 37, 66, 56); bar('#e9e5da', 62, 37, 5, 56); bar('#e9e5da', 31, 52, 66, 3); R('rgba(10,15,25,.3)', 31, 37, 66, 8); R('#cbb9a6', 23, 99, 82, 5); }),
    mun: tex((x, y, R, glass, bar) => { bricks(x, '#b4603f', 'rgba(230,200,170,.35)', 9);
      const arch = (g, c, a, b, w, h) => { g.fillStyle = c; g.beginPath(); g.moveTo(a, b + h); g.lineTo(a, b + w / 2); g.arc(a + w / 2, b + w / 2, w / 2, Math.PI, 0); g.lineTo(a + w, b + h); g.fill(); };
      arch(x, '#7c3826', 33, 17, 62, 92); arch(x, '#d8cfc0', 40, 26, 48, 82); arch(x, '#25313a', 45, 31, 38, 73); arch(y, '#fff', 45, 31, 38, 73);
      bar('#d8cfc0', 62, 31, 4, 73); bar('#d8cfc0', 45, 58, 38, 3); bar('#d8cfc0', 45, 82, 38, 3); R('#c9b39c', 34, 108, 60, 6); R('rgba(60,20,10,.45)', 0, 0, S, 5); R('rgba(235,200,170,.35)', 0, 5, S, 2); }),
    brick: tex(x => bricks(x, '#a45a40', 'rgba(220,185,160,.3)', 13)),
    glass: tex((x, y, R, glass, bar) => { const g = x.createLinearGradient(0, 0, S, S); g.addColorStop(0, '#b4cbd0'); g.addColorStop(.5, '#8faab4'); g.addColorStop(1, '#a9c1c6'); x.fillStyle = g; x.fillRect(0, 0, S, S); y.fillStyle = '#fff'; y.fillRect(0, 0, S, S);
      bar('rgba(235,240,238,.95)', 0, 0, 7, S); bar('rgba(225,232,232,.6)', 62, 0, 3, S); bar('#e6e8e4', 0, 0, S, 9); bar('rgba(70,95,105,.35)', 0, 9, S, 10); }),
    pod: tex((x, y, R, glass, bar) => { speck(x, '#d9d5ca', .06, 200, 10, 6, 21); R('rgba(40,40,40,.25)', 0, 39, S, 4); glass(0, 43, S, 52, '#35434d'); for (let a = 0; a < S; a += 42) bar('#c4c6c4', a, 43, 6, 52); bar('#eceae3', 0, 95, S, 5); }),
  };

  // ---------- materials: snow on what faces up in winter, lit windows after dark
  const patch = (m, key, night) => {
    m.onBeforeCompile = s => { s.uniforms.uW = U.winter; s.uniforms.uN = U.night;
      s.vertexShader = 'varying float vNy;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvNy = objectNormal.y;');
      s.fragmentShader = 'uniform float uW, uN; varying float vNy;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .9, .95), uW * .88 * smoothstep(.35, .7, vNy));');
      if (night) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '{ vec2 id = floor(vEmissiveMapUv); float r = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453); totalEmissiveRadiance *= texture2D(emissiveMap, vEmissiveMapUv).r * step(r, .3) * uN; }'); };
    m.customProgramCacheKey = () => key; return m;
  };
  const lam = (T, key) => patch(new THREE.MeshLambertMaterial({ vertexColors: true, map: T.t, emissive: 0xffb35c, emissiveMap: T.k }), key, true);
  const plain = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), 'ut-plain');
  const MATS = { plain, ground: plain };
  for (const k of ['karl', 'bon', 'mun', 'brick', 'pod']) MATS[k] = lam(TX[k], 'ut-tex');
  MATS.glass = patch(new THREE.MeshStandardMaterial({ vertexColors: true, map: TX.glass.t, emissive: 0xffc27a, emissiveMap: TX.glass.k, roughness: .18, metalness: .35 }), 'ut-glass', true);
  const B = {}; for (const k in MATS) B[k] = { p: [], c: [], u: [] };

  // ---------- geometry helpers; a point is [x, y, h] in game metres
  const C = {}; const cc = h => typeof h === 'string' ? (C[h] || (C[h] = col(h))) : h;
  const tri = (b, p, q, r, c, ta, tb, tc) => { const g = B[b], k = cc(c); for (const [v, t] of [[p, ta], [q, tb], [r, tc]]) { g.p.push(v[0], v[2], -v[1]); g.c.push(k.r, k.g, k.b); g.u.push(t ? t[0] : 0, t ? t[1] : 0); } };
  const quad = (b, p, q, r, s, c, t) => { tri(b, p, q, r, c, t && t[0], t && t[1], t && t[2]); tri(b, p, r, s, c, t && t[0], t && t[2], t && t[3]); };
  const at = (p, h) => [p[0], p[1], h];
  const F = (ox, oy, deg) => { const c = Math.cos(rad(deg)), s = Math.sin(rad(deg)); const f = (u, v) => [ox + u * c - v * s, oy + u * s + v * c]; f.rect = (u0, u1, v0, v1) => [f(u0, v0), f(u1, v0), f(u1, v1), f(u0, v1)]; return f; };
  // a wall from a to b (outside is to the right), textured in whole bays; floors counted from height g
  let seedU = 0;
  const wall = (b, a, c, z0, z1, k, bay = 3, fh = 3.3, g = z0) => { const L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < .05) return; const n = Math.max(1, Math.round(L / bay)), o = (seedU += 17), v0 = (z0 - g) / fh, v1 = (z1 - g) / fh; quad(b, at(a, z0), at(c, z0), at(c, z1), at(a, z1), k, [[o, v0], [o + n, v0], [o + n, v1], [o, v1]]); };
  const walls = (b, P, z0, z1, k, bay, fh, g) => P.forEach((a, i) => wall(b, a, P[(i + 1) % P.length], z0, z1, k, bay, fh, g));
  const cap = (P, z, k, b = 'plain') => { const T = THREE.ShapeUtils.triangulateShape(P.map(p => new THREE.Vector2(p[0], p[1])), []); for (const [i, j, l] of T) { const q = [P[i], P[j], P[l]]; if ((q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]) < 0) q.reverse(); tri(b, at(q[0], z), at(q[1], z), at(q[2], z), k); } };
  const prism = (P, z0, z1, k, top = k, b = 'plain') => { walls(b, P, z0, z1, k); cap(P, z1, top); };
  const box = (f, u0, u1, v0, v1, z0, z1, k, top) => prism(f.rect(u0, u1, v0, v1), z0, z1, k, top || k);
  const inset = (u0, u1, v0, v1, d) => [u0 + d, u1 - d, v0 + d, v1 - d];
  // hip roof (or gable: end walls in bucket/colour G) over a rectangle in frame f
  const roof = (f, u0, u1, v0, v1, e, r, k, { o = .6, gable = null, ridge = null } = {}) => {
    const alongU = ridge ? ridge === 'u' : u1 - u0 >= v1 - v0;
    const P = alongU ? (a, b2) => f(a, b2) : (a, b2) => f(b2, a), flip = !alongU;
    let [a0, a1, b0, b1] = alongU ? [u0, u1, v0, v1] : [v0, v1, u0, u1];
    const h = (b1 - b0) / 2, m = (b0 + b1) / 2, hip = gable ? 0 : Math.min(h, (a1 - a0) / 2);
    const E = gable ? .15 : o, c0 = at(P(a0 - E, b0 - o), e), c1 = at(P(a1 + E, b0 - o), e), c2 = at(P(a1 + E, b1 + o), e), c3 = at(P(a0 - E, b1 + o), e), r0 = at(P(a0 + hip - (gable ? E : 0), m), r), r1 = at(P(a1 - hip + (gable ? E : 0), m), r);
    const Q = (p, q, s, t) => flip ? quad('plain', t, s, q, p, k) : quad('plain', p, q, s, t, k), T = (p, q, s, kk = k, b = 'plain') => flip ? tri(b, s, q, p, kk) : tri(b, p, q, s, kk);
    Q(c0, c1, r1, r0); Q(c2, c3, r0, r1);
    if (!gable) { T(c1, c2, r1); T(c3, c0, r0); }
    else { const [gb, gk] = gable; for (const [a, s] of [[a0, -1], [a1, 1]]) { const p = at(P(a, s < 0 ? b1 : b0), e), q = at(P(a, s < 0 ? b0 : b1), e), t = at(P(a, m), r - .12), n = Math.max(1, Math.round(2 * h / 3)), tx = [[0, 0], [n, 0], [n / 2, (r - e) / 3.3]]; if (flip) tri(gb, q, p, t, gk, tx[0], tx[1], tx[2]); else tri(gb, p, q, t, gk, tx[0], tx[1], tx[2]); } }
    return { at: (a, b2) => P(a, b2), a0, a1, b0, b1, m, e, r, alongU };
  };
  // turned shapes: profile [[radius, height], ...] with n sides
  const ring = (c, r, n, a0 = 0) => Array.from({ length: n }, (_, i) => { const a = a0 + i / n * Math.PI * 2; return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]; });
  const lathe = (c, prof, n, k, a0 = 0, b = 'plain') => { for (let j = 0; j + 1 < prof.length; j++) { const A = ring(c, prof[j][0], n, a0), D = ring(c, prof[j + 1][0], n, a0), za = prof[j][1], zd = prof[j + 1][1]; for (let i = 0; i < n; i++) { const i2 = (i + 1) % n; if (prof[j + 1][0] < .02) tri(b, at(A[i], za), at(A[i2], za), at(c, zd), k); else quad(b, at(A[i], za), at(A[i2], za), at(D[i2], zd), at(D[i], zd), k, b !== 'plain' ? [[i, za / 3.3], [i + 1, za / 3.3], [i + 1, zd / 3.3], [i, zd / 3.3]] : null); } } };
  const beam = (p, q, w, k) => { const P = new THREE.Vector3(p[0], p[1], p[2]), d = new THREE.Vector3(q[0], q[1], q[2]).sub(P).normalize(), s = new THREE.Vector3().crossVectors(d, Math.abs(d.z) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1)).normalize().multiplyScalar(w), t = new THREE.Vector3().crossVectors(d, s);
    const o = [[s.x, s.y, s.z], [-.5 * s.x + .87 * t.x, -.5 * s.y + .87 * t.y, -.5 * s.z + .87 * t.z], [-.5 * s.x - .87 * t.x, -.5 * s.y - .87 * t.y, -.5 * s.z - .87 * t.z]], add = (a, v) => [a[0] + v[0], a[1] + v[1], a[2] + v[2]];
    for (let i = 0; i < 3; i++) quad('plain', add(p, o[i]), add(p, o[(i + 1) % 3]), add(q, o[(i + 1) % 3]), add(q, o[i]), k); };
  // a flat figure on the face from a to b, at distance t along it, z up, d metres proud of the wall
  const face = (a, c) => { const L = Math.hypot(c[0] - a[0], c[1] - a[1]), dx = (c[0] - a[0]) / L, dy = (c[1] - a[1]) / L; const f = (t, z, d = .12) => [a[0] + dx * t + dy * d, a[1] + dy * t - dx * d, z]; f.L = L; return f; };
  const panel = (f, t, z, w, h, k, { arch = 0, point = 0, d = .12 } = {}) => { const P = [[t - w / 2, z], [t + w / 2, z]]; if (point) P.push([t + w / 2, z + h - w * .8], [t, z + h], [t - w / 2, z + h - w * .8]); else if (arch) { P.push([t + w / 2, z + h - w / 2]); for (let i = 1; i < 6; i++) { const a = i / 6 * Math.PI; P.push([t + Math.cos(a) * w / 2, z + h - w / 2 + Math.sin(a) * w / 2]); } P.push([t - w / 2, z + h - w / 2]); } else P.push([t + w / 2, z + h], [t - w / 2, z + h]); for (let i = 1; i + 1 < P.length; i++) tri('plain', f(...P[0], d), f(...P[i], d), f(...P[i + 1], d), k); };
  const disc = (f, t, z, r, k, d = .15, n = 12) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2; tri('plain', f(t, z, d), f(t + Math.cos(a) * r, z + Math.sin(a) * r, d), f(t + Math.cos(b) * r, z + Math.sin(b) * r, d), k); } };

  // =====================================================================================  KARLBERGS SLOTT
  {
    const f = F(-30, 955, 7.5), g = 4.3;
    const WHITE = '#fbf8ee', PLINTH = '#c6c2b8', STONE = '#cdc9bd', ROOF = '#3f4348', ROOF2 = '#474b50', CHIM = '#35383c', TRIM = '#ded9ca';
    // one wing or pavilion: stone plinth, rusticated ground floor, plastered floors, cornice, sheet-metal roof
    const house = (u0, u1, v0, v1, eave, ridge, floors, opt = {}) => {
      const P = f.rect(u0, u1, v0, v1), fh = (eave - g - .2) / floors, z1 = g + fh;
      walls('plain', f.rect(...inset(u0, u1, v0, v1, -.18)), g - 3, g + .7, PLINTH); cap(f.rect(...inset(u0, u1, v0, v1, -.18)), g + .7, PLINTH);
      walls('karl', P, g, z1, '#dedacf', 3.2, fh, g); walls('karl', P, z1, eave, WHITE, 3.2, fh, g);
      box(f, ...inset(u0, u1, v0, v1, -.14), z1 - .18, z1 + .16, STONE);
      box(f, ...inset(u0, u1, v0, v1, -.45), eave - .45, eave, TRIM, ROOF);
      for (const [a, b] of opt.q || []) { const u = a ? u1 : u0, v = b ? v1 : v0; box(f, u - (a ? .9 : .16), u + (a ? .16 : .9), v - (b ? .9 : .16), v + (b ? .16 : .9), g + .7, eave - .45, STONE); }
      if (opt.sateri) { // two-tier roof: a lower hip, a band of small windows, an upper hip
        const d = opt.sateri, zb = eave + (ridge - eave) * .42, zc = zb + 1.45, o = .55;
        const A = f.rect(...inset(u0, u1, v0, v1, -o)), Bq = f.rect(...inset(u0, u1, v0, v1, d));
        for (let i = 0; i < 4; i++) quad('plain', at(A[i], eave), at(A[(i + 1) % 4], eave), at(Bq[(i + 1) % 4], zb), at(Bq[i], zb), ROOF);
        walls('plain', Bq, zb, zc, TRIM);
        Bq.forEach((a, i) => { const w = face(a, Bq[(i + 1) % 4]), n = Math.round(w.L / 2.4); for (let k = 0; k < n; k++) panel(w, (k + .5) * w.L / n, zb + .3, .9, .85, '#27323c', { d: .06 }); });
        box(f, ...inset(u0, u1, v0, v1, d - .5), zc, zc + .22, TRIM, ROOF);
        roof(f, ...inset(u0, u1, v0, v1, d), zc + .22, ridge, ROOF2, { o: .5 });
      } else roof(f, u0, u1, v0, v1, eave, ridge, ROOF, { o: .55 });
    };
    // dormers on a slope: side 'S' or 'N' of a ridge along u
    const dormers = (u0, u1, v0, v1, e, r, step, side = 'S', t = .28) => { const h = (v1 - v0) / 2, n = Math.floor((u1 - u0 - 4) / step) + 1;
      for (let i = 0; i < n; i++) { const u = (u0 + u1) / 2 + (i - (n - 1) / 2) * step, z = e + (r - e) * t, d = h * t, va = side === 'S' ? v0 + d - .55 : v1 - d - .9, vb = va + 1.45;
        box(f, u - .55, u + .55, va, vb, z - .3, z + 1.0, ROOF2); const vf = side === 'S' ? va : vb, w = side === 'S' ? face(f(u - .55, vf), f(u + .55, vf)) : face(f(u + .55, vf), f(u - .55, vf)); panel(w, .55, z + .12, .62, .7, '#d9d8d0', { d: .05 }); panel(w, .55, z + .2, .42, .54, '#27323c', { d: .08 });
        const p0 = at(f(u - .75, va - .1), z + 1.0), p1 = at(f(u + .75, va - .1), z + 1.0), q0 = at(f(u - .75, vb + .1), z + 1.0), q1 = at(f(u + .75, vb + .1), z + 1.0), m0 = at(f(u, va - .1), z + 1.55), m1 = at(f(u, vb + .1), z + 1.55);
        quad('plain', p1, q1, m1, m0, ROOF); quad('plain', q0, p0, m0, m1, ROOF); tri('plain', p0, p1, m0, ROOF); tri('plain', q1, q0, m1, ROOF); } };
    const chimney = (u, v, z, h = 1.9) => { box(f, u - .55, u + .55, v - .45, v + .45, z - 1.2, z + h, CHIM); box(f, u - .7, u + .7, v - .6, v + .6, z + h, z + h + .22, ROOF2); };

    // corps de logis
    house(-17, 20.5, 6.3, 19.5, 19.6, 26.6, 4, { sateri: 2.4, q: [[0, 0], [1, 0], [0, 1], [1, 1]] });
    for (const u of [-11, -5, 8.5, 14.5]) { chimney(u, 12.9, 26.4, 1.5); }
    dormers(-17, -6, 6.3, 19.5, 19.6, 23, 3.6, 'S', .34); dormers(9.5, 20.5, 6.3, 19.5, 19.6, 23, 3.6, 'S', .34);
    // the two wings round the cour d'honneur
    for (const [u0, u1] of [[-17, -7], [10.3, 20.5]]) {
      house(u0, u1, -10.5, 6.3, 15.4, 19.7, 3, { q: [[0, 0], [1, 0]] });
      for (const v of [-4, 2]) chimney((u0 + u1) / 2, v, 19.3, 1.3);
      for (const v of [-6.5, -2, 2.5]) { const inner = u0 < 0 ? u1 : u0, s = u0 < 0 ? -1 : 1; box(f, inner + s * 1.1 - .5, inner + s * 1.1 + .5, v - .45, v + .45, 15.6, 17.2, ROOF2, ROOF); }
    }
    // the wings and pavilions round the north court
    house(-16, -6, 19.5, 43, 17, 20.6, 3); house(10, 21, 19.5, 43, 17, 20.6, 3);
    house(-16, 1, 42, 52, 18.5, 22.4, 3, { sateri: 1.8 }); house(6, 21, 42, 50.5, 18.5, 22.4, 3, { sateri: 1.6 });
    for (const [u, v] of [[-11, 26], [-11, 36], [15.5, 26], [15.5, 36]]) chimney(u, v, 20.2, 1.4);
    // the half-round chapel apse towards the north
    { const c = f(2, 19.5), a = rad(7.5); const P = Array.from({ length: 7 }, (_, i) => [c[0] + Math.cos(a + i / 6 * Math.PI) * 4.8, c[1] + Math.sin(a + i / 6 * Math.PI) * 4.8]); for (let i = 0; i < 6; i++) { wall('karl', P[i], P[i + 1], 8, 21, WHITE, 2.6, 4, g); tri('plain', at(P[i], 21), at(P[i + 1], 21), at(c, 24), ROOF); } }
    // the long side wings
    house(-95.2, -31, -11, .5, 14.4, 18.4, 3);
    house(-104.2, -95, -11, 6.3, 14.6, 19, 3, { q: [[0, 0], [1, 0]] });
    house(-31.2, -22, -11, 7, 14.8, 19.6, 3, { q: [[0, 0], [1, 0]] });
    house(-72, -54.5, -.5, 12.5, 14.6, 19, 3);
    dormers(-95, -31, -11, .5, 14.4, 18.4, 6.2); dormers(-95, -74, -11, .5, 14.4, 18.4, 6.2, 'N'); dormers(-53, -31, -11, .5, 14.4, 18.4, 6.2, 'N');
    house(34, 98.2, -10, 1.7, 18.2, 21.3, 4);
    house(25, 34.2, -10.2, 7.5, 18.8, 23.4, 4, { q: [[0, 0], [1, 0]] });
    house(98, 107, -9.5, 8, 15.2, 19.4, 3, { q: [[0, 0], [1, 0]] });
    house(56, 74, -3, 14.7, 18.5, 22.7, 4);
    dormers(34, 98, -10, 1.7, 18.2, 21.3, 6.2); dormers(34, 56, -10, 1.7, 18.2, 21.3, 6.2, 'N'); dormers(74, 98, -10, 1.7, 18.2, 21.3, 6.2, 'N');
    for (const u of [-88, -78, -66, -60, -46, -38]) chimney(u, -5.2, 18.1, 1.5);
    for (const u of [40, 49, 62, 68, 82, 91]) chimney(u, -4.1, 21.0, 1.5);

    // central front: a shallow risalit with pilasters and pediment, the curved porch, the stair
    box(f, -4.4, 7.8, 5.5, 6.4, g - 1, 19.15, '#efebdf');
    { const w = face(f(-4.4, 5.5), f(7.8, 5.5)), L = w.L;
      for (const t of [.45, 3.5, L - 3.5, L - .45]) panel(w, t, g + 4.2, .75, 14.4 - 4.2 + .2, STONE, { d: .22 });
      for (const z of [g + 9.0, g + 12.3]) for (const t of [2, L / 2 - 2.2, L / 2, L / 2 + 2.2, L - 2]) { panel(w, t, z - .2, 1.55, 2.75, STONE, { arch: z > g + 10, d: .07 }); panel(w, t, z, 1.15, 2.4, '#26323d', { arch: z > g + 10, d: .1 }); panel(w, t, z, .1, 2.3, '#f4f2ea', { d: .12 }); }
      for (const t of [2, L / 2 - 2.2, L / 2, L / 2 + 2.2, L - 2]) { panel(w, t, g + 5.3, 1.55, 2.6, STONE, { d: .07 }); panel(w, t, g + 5.5, 1.15, 2.25, '#26323d', { d: .1 }); }
      tri('plain', w(-.2, 19.6, .35), w(L + .2, 19.6, .35), w(L / 2, 22.6, .35), '#e9e5d9'); beam(w(-.3, 19.6, .4), w(L / 2, 22.7, .4), .28, STONE); beam(w(L / 2, 22.7, .4), w(L + .3, 19.6, .4), .28, STONE); beam(w(-.3, 19.6, .4), w(L + .3, 19.6, .4), .28, STONE); disc(w, L / 2, 20.7, .75, '#b8b2a2', .45);
      const back = at(f((-4.4 + 7.8) / 2, 12), 22.6); tri('plain', w(-.2, 19.6, .3), w(L / 2, 22.6, .3), back, ROOF2); tri('plain', w(L / 2, 22.6, .3), w(L + .2, 19.6, .3), back, ROOF2); }
    { const c = f(1.7, 5.5), a = rad(7.5) + Math.PI, R = 3.9, P = Array.from({ length: 7 }, (_, i) => [c[0] + Math.cos(a + i / 6 * Math.PI) * R, c[1] + Math.sin(a + i / 6 * Math.PI) * R]);
      prism([...P], g - 1, g + 1.5, PLINTH); // terrace of the porch
      for (let i = 0; i < 7; i++) { const q = [c[0] + (P[i][0] - c[0]) * .9, c[1] + (P[i][1] - c[1]) * .9]; lathe(q, [[.3, g + 1.5], [.25, g + 4.7]], 6, '#e6e2d6'); }
      prism([...P], g + 4.7, g + 5.25, TRIM, '#8f8b80');
      for (let i = 0; i < 6; i++) { const w = face(P[i], P[i + 1]); beam(w(0, g + 6.2, -.15), w(w.L, g + 6.2, -.15), .09, '#cfcabc'); for (let t = .3; t < w.L; t += .5) beam(w(t, g + 5.25, -.15), w(t, g + 6.2, -.15), .06, '#cfcabc'); }
      const d = face(f(-.8, 5.4), f(4.2, 5.4)); panel(d, 2.5, g + 1.5, 2.2, 3.0, '#3a2c22', { arch: 1, d: .1 }); }
    for (let i = 0; i < 8; i++) box(f, 1.7 - 3.0 - i * .22, 1.7 + 3.0 + i * .22, 1.7 - (i + 1) * .42, 1.7 - i * .42 + .05, g - .8, g + 1.5 - i * .165, i % 2 ? '#bdb9ae' : '#cac6ba');
    for (const s of [-1, 1]) for (const v of [-.2, -1.6]) lathe(f(1.7 + s * 5.2, v), [[.55, g], [.5, g + 1.1], [.2, g + 1.25], [.45, g + 1.9], [.05, g + 2.2]], 6, '#c9c5b9');

    // the gravel yard, the lawn with its row of clipped trees and the bank down to the canal, laid on the far shore's ground
    const GH = [[6, [4.4, 4.5, 4.7, 4.9, 6.1, 5.0, 4.3, 3.4, 3.2]], [-12, [3.8, 3.4, 3.6, 4.3, 4.0, 3.7, 3.3, 3.0]], [-20, [3.4, 3.2, 3.4, 3.8, 3.8, 3.5, 3.2, 2.9]], [-30, [2.9, 2.8, 3.1, 3.5, 3.4, 3.0, 2.7, 2.6]], [-40, [2.6, 2.2, 2.6, 3.0, 3.0, 2.5, 2.2, 1.9]], [-48, [2.1, 2.1, 2.1, 2.6, 2.6, 2.0, 1.9, 1.5]], [-55, [1.8, 1.5, 1.9, 2.1, 1.8, 1.5, 1.5, 1.4]], [-62, [1.3, 1.0, 1.3, 1.7, 1.5, 1.3, 1.1, 1.1]]];
    const gh = (u, v) => { let j = 1; while (j < GH.length - 1 && GH[j][0] > v) j++; const [va, A] = GH[j - 1], [vb, Bb] = GH[j], k = Math.max(0, Math.min(1, (va - v) / (va - vb))), x = Math.max(0, Math.min(A.length - 1.001, (u + 100) / 30)), i = Math.floor(x), t = x - i; const q = R => R.length === 8 ? R[Math.min(i, 7)] * (1 - t) + R[Math.min(i + 1, 7)] * t : R[i] * (1 - t) + R[i + 1] * t; return q(A) * (1 - k) + q(Bb) * k; };
    const sheet = (u0, u1, vs, k, lift) => { const n = Math.max(1, Math.round((u1 - u0) / 15)); for (let j = 0; j + 1 < vs.length; j++) for (let i = 0; i < n; i++) { const a = u0 + (u1 - u0) * i / n, b = u0 + (u1 - u0) * (i + 1) / n, P = (u, v) => at(f(u, v), gh(u, v) + lift); quad('ground', P(a, vs[j]), P(b, vs[j]), P(b, vs[j + 1]), P(a, vs[j + 1]), k); } };
    sheet(-108, 110, [-44, -38, -30, -21, -12, -10.5], '#b3ada0', .3);
    sheet(-7, 10.3, [-10.5, -2, 6.3], '#c4b294', .42);
    sheet(-106, 108, [-50.5, -44], '#78894c', .42); // lawn strip
    sheet(-112, 114, [-55.5, -50.5], '#a9a498', .4); // the road along the water
    sheet(-112, 114, [-63, -55.5], '#6f8647', .35);
    sheet(-112, 114, [-66, -63], '#8b867a', .25); // stone edge
    for (let u = -93; u <= 90; u += 12.2) { const c = f(u, -47.3), z = gh(u, -47.3) + .3; lathe(c, [[.2, z], [.2, z + .7], [1.25, z + .8], [1.0, z + 2.0], [.05, z + 3.8]], 6, '#3d5a2e'); }
    // flagpole with the flag
    { const c = f(1.7, -27), z = gh(1.7, -27) + .3; lathe(c, [[.22, z], [.12, z + 22]], 6, '#f1f0ea'); lathe(c, [[.28, z + 22], [.05, z + 22.4]], 6, '#d9b23c');
      const w = face(c, f(6, -27)), Z = z + 19; const flag = (t0, t1, z0, z1, k) => { for (const s of [1, -1]) { const p = [w(t0, z0, .02 * s), w(t1, z0, .02 * s), w(t1, z1, .02 * s), w(t0, z1, .02 * s)]; if (s < 0) p.reverse(); quad('plain', ...p, k); } };
      flag(.1, 1.3, Z, Z + 1.05, '#1b5c9e'); flag(1.75, 4.3, Z, Z + 1.05, '#1b5c9e'); flag(.1, 1.3, Z + 1.5, Z + 2.55, '#1b5c9e'); flag(1.75, 4.3, Z + 1.5, Z + 2.55, '#1b5c9e'); flag(.1, 4.3, Z + 1.05, Z + 1.5, '#f2c530'); flag(1.3, 1.75, Z, Z + 1.05, '#f2c530'); flag(1.3, 1.75, Z + 1.5, Z + 2.55, '#f2c530'); }
  }

  // =====================================================================================  BONNIERHUSET and the low block at its foot
  {
    const f = F(1062.2, 573.8, -18), hu = 10.2, hv = 11.9, g = 10.4, top = 67.4, fh = (top - g - 3.8) / 17;
    const P = f.rect(-hu, hu, -hv, hv);
    walls('pod', f.rect(-hu - .2, hu + .2, -hv - .2, hv + .2), g - 8, g + 3.8, '#c9c2b4', 3, 3.8, g); cap(f.rect(-hu - .2, hu + .2, -hv - .2, hv + .2), g + 3.8, '#cfc8ba');
    walls('bon', P, g + 3.8, top, '#ffffff', 2.55, fh, g + 3.8);
    for (const a of [-hu, hu]) for (const b of [-hv, hv]) box(f, a - .22, a + .22, b - .22, b + .22, g + 3.8, top, '#8c4a39');
    box(f, -hu - .25, hu + .25, -hv - .25, hv + .25, top, top + .45, '#d6cbbb', '#6c6a62');
    // set-back attic floor under the oversailing copper roof
    { const A = f.rect(-hu + 1.3, hu - 1.3, -hv + 1.3, hv - 1.3); walls('bon', A, top + .45, top + 2.9, '#c9b9b0', 2.4, 2.45, top + .45);
      const R = f.rect(-hu - .6, hu + .6, -hv - .6, hv + .6), z = top + 2.9; cap([...R].reverse(), z, '#b7a58c'); prism(R, z, z + .5, '#7d9a88', '#6e655a'); tri('plain', at(R[0], z), at(R[2], z), at(R[1], z), '#b7a58c'); tri('plain', at(R[0], z), at(R[3], z), at(R[2], z), '#b7a58c');
      roof(f, -hu + .1, hu - .1, -hv + .1, hv - .1, z + .5, z + 1.5, '#5f574c', { o: 0 });
      box(f, -3.6, 3.4, -1.5, 6, z + .6, z + 2.9, '#6b665e', '#55524a'); box(f, -2, 1.8, -8, -4.5, z + .8, z + 2.0, '#aaa79e');
      for (const [a, b] of [[-6, 8], [5.5, -9]]) beam(at(f(a, b), z + 1), at(f(a, b), z + 5.5), .09, '#4a4a48'); }
    // the low wings: outlines and roof heights from the scan
    const low = (Q, h, k = '#f4f2ec', rk = '#d8d9d6') => { walls('pod', Q, 1.5, h, k, 3.2, 3.4, 10.4); cap(Q, h, rk); for (let i = 0; i < Q.length; i++) { const w = face(Q[i], Q[(i + 1) % Q.length]); quad('plain', w(0, h - .25, .25), w(w.L, h - .25, .25), w(w.L, h + .55, .25), w(0, h + .55, .25), '#c9cbc6'); quad('plain', w(w.L, h - .25, -.05), w(0, h - .25, -.05), w(0, h + .55, -.05), w(w.L, h + .55, -.05), '#b9bbb6'); quad('plain', w(0, h + .55, .25), w(w.L, h + .55, .25), w(w.L, h + .55, -.05), w(0, h + .55, -.05), '#d4d6d1'); } };
    low([[982, 557], [1015, 553], [1060, 541], [1070.5, 543], [1069, 559], [1067, 582], [1028.8, 623.7], [984, 577]], 34.6);
    low([[985, 545], [1060, 530], [1097, 519], [1103, 520], [1105.6, 549], [1076, 557], [1071.5, 541], [1060, 540], [1015, 552], [982, 556]], 27.8, '#e8ddc8', '#9d968a');
    low([[1071, 558], [1103, 550], [1076, 579]], 16.6, '#e4e0d6', '#55544f');
    low([[1105.8, 522], [1128, 517], [1128, 534], [1107, 548]], 19.9, '#b9ada0', '#5a5249');
    for (const [a, b] of [[1083, 542], [1077, 531]]) box(F(a, b, -15), -2.5, 2.5, -2.3, 2.3, 27.8, 30.6, '#f2f1ec');
    { const s = F(1028, 590, -28); for (let i = 0; i < 9; i++) { const u = -14 + i * 3.2, len = 6 + i * 1.3, p = [at(s(u, -len), 35.0), at(s(u + 2.4, -len), 36.3), at(s(u + 2.4, len), 36.3), at(s(u, len), 35.0)]; quad('plain', p[0], p[1], p[2], p[3], '#2d3644'); } box(s, -8, -3, -16, -12, 34.6, 37.2, '#c6c7c2'); }
    { const c = [987, 573]; lathe(c, [[4, 1.5], [4, 36.4], [0, 36.6]], 10, '#e6e3da'); }
  }

  // =====================================================================================  BONNIERS KONSTHALL (the glass wedge)
  {
    const P = [[1131, 511], [1175, 500], [1179.8, 499.8], [1183.3, 501.8], [1183.4, 504.6], [1180, 507.2], [1137, 534], [1132.5, 535], [1129, 532], [1128.6, 514.5]];
    const g = 11, fh = 4.3, top = g + 5 * fh;
    const off = (d) => P.map((p, i) => { const a = P[(i + P.length - 1) % P.length], c = P[(i + 1) % P.length], n = (p0, p1) => { const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); return [(p1[1] - p0[1]) / L, -(p1[0] - p0[0]) / L]; }, m = n(a, p), q = n(p, c), k = d / Math.max(.45, 1 + m[0] * q[0] + m[1] * q[1]); return [p[0] + (m[0] + q[0]) * k, p[1] + (m[1] + q[1]) * k]; });
    walls('plain', off(-.5), 1.5, g - .1, '#8b8a85'); walls('glass', off(-.6), g - .1, g + fh, '#8fa3a8', 2.4, fh, g);
    walls('glass', P, g + fh, top, '#ffffff', 2.4, fh, g);
    const E = off(.45);
    for (let i = 0; i <= 5; i++) { const z = g + i * fh; walls('plain', E, z - .16, z + .14, '#eef0ec'); cap(E, z + .14, '#d9dbd7'); cap([...E].reverse(), z - .16, '#9a9d9c'); }
    walls('plain', off(.1), top + .14, top + .9, '#cfd6d6'); cap(P, top + .75, '#4a4d52');
    for (const [a, b] of [[1138, 520], [1146, 519]]) box(F(a, b, -20), -1.6, 1.6, -1.2, 1.2, top + .7, top + 2.0, '#6d7074');
  }

  // =====================================================================================  HÖGALIDSKYRKAN
  {
    const f = F(871.3, -1639.5, 10.8), g = 31.5, BRICK = '#eee4de', TRIM = '#8e4632', ROOF = '#56615c', GLASS = '#1d242b', CU = '#6fa08c', CU2 = '#5c8a78', STONE = '#c6b9a6';
    const n0 = -12.6, n1 = 10.4;
    walls('brick', f.rect(-43, 1, n0, n1), g - 4, 47, BRICK, 3.3, 3.3, g);
    roof(f, -43, 1, n0, n1, 47, 64.5, ROOF, { gable: ['brick', BRICK] });
    walls('brick', f.rect(1, 11, -9.5, 7.3), g - 4, 50, BRICK); roof(f, 1, 11, -9.5, 7.3, 50, 63.4, ROOF, { gable: ['brick', BRICK] });
    box(f, -43.3, 1, n0 - .35, n1 + .35, 46.5, 47.15, TRIM, ROOF);
    // tall narrow windows between buttresses
    for (const [a, c] of [[f(-43, n0), f(-5, n0)], [f(-5, n1), f(-43, n1)]]) { const w = face(a, c), n = 6; for (let i = 0; i < n; i++) { const t = (i + .5) * w.L / n; panel(w, t, g + 3.6, 2.3, 10.4, TRIM, { point: 1, d: .06 }); panel(w, t, g + 4, 1.5, 9.4, GLASS, { point: 1, d: .12 }); panel(w, t, g + 1, 1.2, 1.6, GLASS, { arch: 1 }); } }
    for (let i = 0; i <= 6; i++) { const u = -43 + i * 38 / 6; box(f, u - .55, u + .55, n0 - 1.3, n0, g - 4, 43, '#7d3c2a', ROOF); box(f, u - .55, u + .55, n1, n1 + 1.3, g - 4, 43, '#7d3c2a', ROOF); }
    // gables: rose window westwards, tall lancets eastwards
    { const w = face(f(-43, n1), f(-43, n0)), m = w.L / 2; disc(w, m, 52, 3.2, STONE, .1, 16); disc(w, m, 52, 2.7, GLASS, .16, 16); for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI; beam(w(m - Math.cos(a) * 2.7, 52 - Math.sin(a) * 2.7, .2), w(m + Math.cos(a) * 2.7, 52 + Math.sin(a) * 2.7, .2), .1, STONE); }
      for (const t of [-5, 0, 5]) panel(w, m + t, g + 4, 2, 9, GLASS, { point: 1 }); panel(w, m, g, 3.4, 3.8, '#3b2a1e', { arch: 1, d: .2 }); }
    { const w = face(f(11, -9.5), f(11, 7.3)), m = w.L / 2; for (const t of [-4.6, 0, 4.6]) { panel(w, m + t, g + 5, 2.4, t ? 15 : 18, TRIM, { point: 1, d: .06 }); panel(w, m + t, g + 5.5, 1.6, t ? 13.8 : 16.8, GLASS, { point: 1, d: .12 }); } disc(w, m, 55, 1.6, STONE); disc(w, m, 55, 1.25, GLASS, .2); }
    // the low wings north of the church
    { const h = F(843, -1609, 10.8); walls('brick', h.rect(-13, 9, -8, 8), g - 4, 38.6, BRICK); roof(h, -13, 9, -8, 8, 38.6, 43.5, ROOF, {}); const w = face(h(-13, -8), h(9, -8)); for (let t = 2; t < w.L - 1; t += 3) panel(w, t, g + 2.6, 1.1, 2.4, GLASS, { arch: 1 }); const w2 = face(h(9, 8), h(-13, 8)); for (let t = 2; t < w2.L - 1; t += 3) panel(w2, t, g + 2.6, 1.1, 2.4, GLASS, { arch: 1 }); }
    // the two towers: square foot, slender octagon, green baroque hoods with open lantern and spire
    for (const [u, v] of [[.4, 8.4], [0, -10.6]]) {
      const c = f(u, v), a0 = rad(10.8 + 22.5);
      walls('brick', f.rect(u - 4.4, u + 4.4, v - 4.4, v + 4.4), g - 4, 52, '#e2d6d0'); cap(f.rect(u - 4.4, u + 4.4, v - 4.4, v + 4.4), 52, TRIM);
      lathe(c, [[4.65, 52], [4.3, 80]], 8, BRICK, a0, 'brick');
      lathe(c, [[4.75, 66], [4.75, 66.7], [4.45, 66.8]], 8, TRIM, a0);
      lathe(c, [[4.4, 79.4], [5.25, 80], [5.25, 80.8]], 8, STONE, a0);
      const oct = ring(c, 4.4, 8, a0);
      oct.forEach((p, i) => { const w = face(p, oct[(i + 1) % 8]); panel(w, w.L / 2, 68.5, 1.35, 8.8, STONE, { arch: 1, d: .1 }); panel(w, w.L / 2, 68.9, .9, 8.1, '#15191d', { arch: 1, d: .2 }); for (const z of [70.5, 72.5, 74.5]) beam(w(w.L / 2 - .45, z, .24), w(w.L / 2 + .45, z, .24), .08, STONE); panel(w, w.L / 2, 56, .5, 6, GLASS, { arch: 1, d: .1 }); if (i % 2 === 0) { disc(w, w.L / 2, 63.8, 1.15, '#e7e0c8', .25); disc(w, w.L / 2, 63.8, .25, '#2b2b2b', .3, 6); } });
      lathe(c, [[5.3, 80.8], [4.9, 81.6], [3.7, 82.8], [4.15, 84.6], [4.1, 86.3], [3.3, 88.6], [2.1, 90.3], [2.6, 91], [2.6, 91.7]], 8, CU, a0);
      for (const p of ring(c, 2.05, 8, a0)) beam(at(p, 91.7), at(p, 97), .24, CU2);
      lathe(c, [[1.0, 91.7], [1.0, 97]], 8, '#2a3a36', a0);
      lathe(c, [[2.7, 97], [2.7, 97.5], [2.2, 98.2], [2.3, 99.6], [1.4, 101], [.6, 101.8], [.95, 102.6], [.5, 103.5], [.18, 105], [.08, 108.2]], 8, CU, a0);
      lathe(c, [[.05, 108], [.45, 108.5], [.05, 109]], 6, '#d7b148');
    }
  }

  // =====================================================================================  RIDDARHOLMSKYRKAN
  {
    const f = F(2392, -848, 15), g = 6.6, BR = '#f0d9cc', ROOF = '#5f8a7a', ROOF2 = '#6b978a', STONE = '#c9b9a0', GLASS = '#1d252c', IRON = '#282b2f';
    const windows = (P, z, h, w0, step) => P.forEach((a, i) => { const w = face(a, P[(i + 1) % P.length]); const n = Math.floor(w.L / step); for (let k = 0; k < n; k++) { const t = (k + .5) * w.L / n; panel(w, t, z - .25, w0 + .55, h + .7, STONE, { point: 1, d: .05 }); panel(w, t, z, w0, h, GLASS, { point: 1, d: .1 }); } });
    const chapel = (u0, u1, v0, v1, eave, ridge, gbl) => { const P = f.rect(u0, u1, v0, v1); walls('brick', P, g - 3, eave, BR); box(f, ...inset(u0, u1, v0, v1, -.25), eave - .35, eave, STONE, ROOF); roof(f, u0, u1, v0, v1, eave, ridge, ROOF2, gbl ? { gable: ['brick', BR], ridge: 'v' } : {}); windows(P, g + 2.5, (eave - g) * .55, 1.3, 4.4); };
    walls('brick', f.rect(-20, 17, -8, 8), g - 3, 20, BR); box(f, -20.3, 17, -8.3, 8.3, 19.5, 20.1, STONE, ROOF);
    roof(f, -20, 17, -8, 8, 20, 30.5, ROOF, { gable: ['brick', BR] });
    { const c = f(17, 0), a = rad(15), P = [-90, -54, -18, 18, 54, 90].map(d => [c[0] + Math.cos(a + rad(d)) * 8.4, c[1] + Math.sin(a + rad(d)) * 8.4]), r = at(c, 30.2); for (let i = 0; i < 5; i++) { wall('brick', P[i], P[i + 1], g - 3, 20, BR); tri('plain', at(P[i], 20), at(P[i + 1], 20), r, ROOF); const w = face(P[i], P[i + 1]); panel(w, w.L / 2, g + 3, 2, 10, STONE, { point: 1, d: .05 }); panel(w, w.L / 2, g + 3.3, 1.45, 9.3, GLASS, { point: 1, d: .1 }); beam(at(P[i], g), at(P[i], 21), .45, '#8d4a35'); lathe(P[i], [[.5, 20], [.05, 23]], 4, STONE); } }
    chapel(-17, -8, 8, 15, 15, 22, true); chapel(-7, 4, 8, 13.5, 14.5, 19, false);
    chapel(-16, -4, -14.5, -8, 14, 19, false); chapel(-4, 8, -15.5, -8, 16, 23, true); chapel(9, 21, -17, -8, 18, 23.5, false);
    // the round Karl XI chapel and the other copper domes
    const dome = (c, r, eave, dh) => { lathe(c, [[r, g - 3], [r, eave]], 8, BR, rad(15 + 22.5), 'brick'); lathe(c, [[r + .35, eave - .4], [r + .35, eave]], 8, STONE, rad(15 + 22.5)); lathe(c, [[r + .2, eave], [r * .82, eave + dh * .45], [r * .42, eave + dh * .75], [r * .22, eave + dh * .82], [r * .24, eave + dh], [.05, eave + dh + 3]], 8, ROOF2, rad(15 + 22.5)); const P = ring(c, r, 8, rad(15 + 22.5)); P.forEach((p, i) => { const w = face(p, P[(i + 1) % 8]); panel(w, w.L / 2, g + 5, 1.5, (eave - g) * .5, GLASS, { arch: 1 }); }); lathe(c, [[.05, eave + dh + 3], [.5, eave + dh + 3.6], [.05, eave + dh + 4.2]], 6, '#d9b044'); };
    dome(f(20.4, 14), 7.6, 19.5, 8); dome(f(21, -9.5), 3.6, 22, 6); dome(f(11, -13), 2.6, 23, 6);
    // west tower of brick and the black openwork cast-iron spire
    { const c = f(-25.5, .4), h = 5.4, P = f.rect(-25.5 - h, -25.5 + h, .4 - h, .4 + h), T = 41;
      walls('brick', P, g - 3, T, BR);
      for (const z of [18, 29, T]) box(f, -25.5 - h - .35, -25.5 + h + .35, .4 - h - .35, .4 + h + .35, z - .5, z, STONE, ROOF);
      for (const p of P) { beam(at(p, g - 2), at(p, T), .7, '#8a4632'); lathe(p, [[.9, T], [.7, T + 2.6], [.05, T + 7]], 4, ROOF2); }
      P.forEach((a, i) => { const w = face(a, P[(i + 1) % 4]), m = w.L / 2; for (const t of [-1.6, 1.6]) { panel(w, m + t, 31, 2.1, 7.6, STONE, { point: 1, d: .08 }); panel(w, m + t, 31.4, 1.45, 6.7, '#14171a', { point: 1, d: .15 }); } panel(w, m, 19.5, 1.6, 7, GLASS, { point: 1 }); panel(w, m, g + 1, 2.4, 6, GLASS, { point: 1 });
        tri('brick', w(.8, T, .1), w(w.L - .8, T, .1), w(m, T + 7.2, .1), BR, [0, 0], [3, 0], [1.5, 2.2]); beam(w(.6, T, .2), w(m, T + 7.4, .2), .25, STONE); beam(w(m, T + 7.4, .2), w(w.L - .6, T, .2), .25, STONE); disc(w, m, T + 2.6, 1.5, '#e3c35c', .25); disc(w, m, T + 2.6, 1.15, '#20242a', .3); tri('plain', w(.8, T, -.05), w(m, T + 7.2, -.05), at(c, T + 8), ROOF); tri('plain', w(m, T + 7.2, -.05), w(w.L - .8, T, -.05), at(c, T + 8), ROOF); });
      const levels = [[44, 4.3], [49, 3.7], [53.5, 4.0], [58, 3.05], [63, 2.65], [68, 2.25], [73, 1.85], [78, 1.45], [83, 1.05], [88, .65], [93, .28]];
      const rg = levels.map(([z, r]) => ring(c, r, 8, rad(15 + 22.5)).map(p => at(p, z)));
      for (let j = 0; j < rg.length; j++) for (let i = 0; i < 8; i++) { const i2 = (i + 1) % 8; beam(rg[j][i], rg[j][i2], .17, IRON); if (j + 1 < rg.length) { beam(rg[j][i], rg[j + 1][i], .27, IRON); beam(rg[j][i], rg[j + 1][i2], .11, IRON); beam(rg[j][i2], rg[j + 1][i], .11, IRON); } }
      for (const j of [1, 2]) for (const p of ring(c, levels[j][1] + .5, 8, rad(15 + 22.5))) lathe(p, [[.22, levels[j][0]], [.02, levels[j][0] + 3]], 4, IRON);
      lathe(c, [[.9, 41], [.55, 66], [.08, 93]], 6, IRON);
      beam(at(c, 92), at(c, 97.6), .16, IRON); lathe(c, [[.05, 93.6], [.55, 94.3], [.05, 95]], 6, '#d9b044'); beam(at(f(-26.4, .4), 96.5), at(f(-24.6, .4), 96.5), .14, '#d9b044'); }
  }

  // =====================================================================================  MÜNCHENBRYGGERIET
  {
    const BR = '#ffffff', ROOF = '#3f444a', CU = '#6d9a8a', TRIM = '#c8a98e', DARKBR = '#95482f';
    // a brick range: CCW outline, arched windows floor by floor, corbelled frieze and crenels
    const range = (P, g, eave, { fh = 4.1, crenels = true, k = BR } = {}) => { const top = eave; walls('mun', P, g - 5, top, k, 3.1, fh, top - fh * Math.round((top - g) / fh));
      P.forEach((a, i) => { const w = face(a, P[(i + 1) % P.length]); quad('plain', w(0, top - .7, .3), w(w.L, top - .7, .3), w(w.L, top + .25, .3), w(0, top + .25, .3), DARKBR); quad('plain', w(0, top + .25, .3), w(w.L, top + .25, .3), w(w.L, top + .25, -.1), w(0, top + .25, -.1), TRIM);
        const n = Math.max(1, Math.round(w.L / 3.1)); for (let j = 0; j <= n; j++) { const t = Math.min(w.L - .4, Math.max(.4, j * w.L / n)); panel(w, t, g - 1, .7, top - g + .3, DARKBR, { d: .18 }); if (crenels) { const q = w(t, 0, 0); box(F(q[0], q[1], 0), -.45, .45, -.45, .45, top, top + 1.3, '#8a4330', TRIM); } } }); };
    // stepped gable standing on the face from a to c
    const gable = (a, c, z, h, k = BR) => { const w = face(a, c), steps = 4; for (let i = 0; i < steps; i++) { const t0 = w.L * .5 * i / (steps + .4), t1 = w.L - t0, za = z + h * i / steps, zb = z + h * (i + 1) / steps;
        for (const [d, s] of [[.35, 1], [-.25, -1]]) { const p = [w(t0, za, d), w(t1, za, d), w(t1, zb, d), w(t0, zb, d)]; if (s < 0) p.reverse(); quad('mun', ...p, k, [[t0 / 3.1, za / 4.1], [t1 / 3.1, za / 4.1], [t1 / 3.1, zb / 4.1], [t0 / 3.1, zb / 4.1]]); }
        quad('plain', w(t0, zb, .35), w(t1, zb, .35), w(t1, zb, -.25), w(t0, zb, -.25), TRIM); for (const t of [t0, t1]) box(F(...w(t, 0, .05).slice(0, 2), 0), -.4, .4, -.4, .4, zb - .2, zb + 1.2, DARKBR, TRIM); } disc(w, w.L / 2, z + h * .45, 1.1, TRIM, .42); disc(w, w.L / 2, z + h * .45, .8, '#1c232a', .48); };
    const turret = (c, r, g, eave, tip, k = CU) => { lathe(c, [[r, g - 4], [r, eave]], 10, BR, 0, 'mun'); lathe(c, [[r + .1, eave - 1], [r + .55, eave - .3], [r + .55, eave + .5]], 10, DARKBR); for (const p of ring(c, r + .35, 10)) box(F(p[0], p[1], 0), -.35, .35, -.35, .35, eave + .5, eave + 1.5, DARKBR, TRIM); lathe(c, [[r + .3, eave + .5], [r * .45, eave + (tip - eave) * .65], [.05, tip]], 10, k); beam(at(c, tip - .5), at(c, tip + 2.2), .1, '#222222'); };
    // west house with its steep green-roofed pavilion
    { const P = [[1608, -1271.5], [1671, -1269], [1671, -1251], [1608, -1254]]; range(P, 3, 27, { crenels: false }); roof(F(1608, -1262.6, 2.3), 8, 62, -8.6, 8.6, 27.2, 33.6, ROOF, { gable: ['mun', BR] }); }
    { const P = [[1604, -1274], [1619.5, -1273.2], [1619.5, -1253], [1604, -1253.8]]; range(P, 3, 32, {}); const f = F(1611.7, -1263.5, 2.5); roof(f, -7.2, 7.2, -9.8, 9.8, 32.2, 43, CU, { o: .3 }); beam(at(f(0, 0), 41.5), at(f(0, 0), 46), .12, '#222222');
      gable(P[1], P[2], 32, 6); gable(P[2], P[3], 32, 5); turret([1603.6, -1253.8], 2, 3, 34, 41); turret([1620, -1253], 1.8, 3, 33, 39); }
    for (const x of [1630, 1650]) { const y = -1254 + (x - 1608) * .048; gable([x - 4.5, y - .2], [x + 4.5, y + .2], 27, 6); }
    { const P = [[1640, -1287], [1668, -1287], [1668, -1268], [1640, -1270]]; range(P, 9, 30.5, { crenels: false }); roof(F(1654, -1278, 0), -14, 14, -9, 9, 30.8, 35.5, ROOF, {}); gable(P[0], P[1], 30.5, 5); }
    // the curved range
    { const N = [[1669, -1251], [1672.5, -1258.5], [1677, -1264], [1684, -1267.8], [1693, -1269], [1712, -1268.8], [1734, -1268.4]], So = [[1657, -1262], [1662, -1270], [1669, -1277.5], [1678, -1282.5], [1690, -1285], [1712, -1285], [1734, -1285]];
      for (let i = 0; i < N.length - 1; i++) { const a = N[i], b = N[i + 1], c = So[i + 1], d = So[i], top = 28, mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], fl = top - 4.1 * 6;
        wall('mun', b, a, -1, top, BR, 3.1, 4.1, fl); wall('mun', d, c, 3, top, BR, 3.1, 4.1, fl);
        for (const [p, q] of [[b, a], [d, c]]) { const w = face(p, q); quad('plain', w(0, top - .7, .3), w(w.L, top - .7, .3), w(w.L, top + .25, .3), w(0, top + .25, .3), DARKBR); panel(w, 0, 2, .8, top - 2, DARKBR, { d: .2 }); }
        const ma = mid(a, d), mb = mid(b, c); quad('plain', at(d, top), at(c, top), at(mb, 33.4), at(ma, 33.4), ROOF); quad('plain', at(b, top), at(a, top), at(ma, 33.4), at(mb, 33.4), ROOF);
        if (i > 1) { const w = face(b, a), m = w.L / 2, n = Math.max(1, Math.round(w.L / 7)); for (let k = 0; k < n; k++) { const t = (k + .5) * w.L / n; panel(w, t, top + .2, 2.2, 2.4, '#8a4330', { point: 1, d: .1 }); panel(w, t, top + .5, 1, 1.3, '#1c232a', { d: .16 }); } } }
      wall('mun', N[0], So[0], -1, 28, BR); tri('mun', at(N[0], 28), at(So[0], 28), at([(N[0][0] + So[0][0]) / 2, (N[0][1] + So[0][1]) / 2], 33.4), BR, [0, 0], [4, 0], [2, 1.3]);
      turret([1669.5, -1251], 2.3, 2, 31, 39); }
    { const P = [[1673, -1293], [1718, -1307], [1718, -1284], [1678, -1283]]; range(P, 7, 29, { crenels: false }); cap(P, 29, ROOF); roof(F(1699, -1292, -8), -17, 16, -6.5, 6.5, 29, 33.5, ROOF, {}); }
    // the tall central house with gable and round tower
    { const P = [[1718.5, -1308.5], [1741.5, -1308.5], [1741.5, -1270], [1722, -1270]]; range(P, 7, 34, {}); roof(F(1731, -1290, 0), -9.5, 10, -18, 18.5, 34.3, 40.5, ROOF, {}); gable(P[0], P[1], 34, 7.5); turret([1718.5, -1308.5], 3.4, 7, 37, 46); turret([1741.5, -1308.5], 1.7, 7, 37, 42.5); }
    // the gabled pavilion on the water side
    { const P = [[1741.6, -1285], [1760, -1285], [1760, -1267], [1741.6, -1267]]; range(P, 2, 33, {}); roof(F(1750.8, -1276, 0), -9.2, 9.2, -9, 9, 33.3, 42, CU, { o: .2 }); gable([1760, -1267], [1741.6, -1267], 33, 8.5); turret([1760.5, -1267], 1.6, 2, 34.5, 40.5); turret([1741, -1267], 1.6, 2, 34.5, 40.5); }
    // the long eastern halls
    { const P = [[1760, -1295.8], [1825, -1295.6], [1825, -1267.8], [1760, -1268]]; range(P, 2.5, 26, { fh: 4.6 }); cap(P, 26, '#565b60'); roof(F(1792.5, -1281.8, 0), -32, 32, -12.5, 12.5, 26.1, 29, ROOF, {});
      for (const x of [1786, 1812]) { gable([x + 5, -1268], [x - 5, -1268], 26, 5.5); }
      for (const [x, y] of [[1763, -1267.8], [1800, -1267.8], [1824, -1267.8]]) turret([x, y], 1.7, 2.5, 28, 33.5);
      box(F(1789, -1297, 0), -5, 5, -4.5, 3, 4, 30, DARKBR, ROOF); }
    { const P = [[1825, -1295.6], [1846.5, -1295.8], [1846, -1268], [1825, -1267.8]]; range(P, 2.5, 19.5, { fh: 4.6, crenels: false }); cap(P, 19.5, '#60656a'); box(F(1838, -1278, 0), -7, 7, -6, 6, 19.5, 22.5, '#8c8f90'); }
    // the lower houses of the block, eastwards to the street
    for (const [x0, x1, y0, y1, gr, eave, ridge] of [[1846.5, 1898, -1298, -1285, 4, 18.5, 22], [1846.5, 1898, -1316, -1302, 7, 19, 22.5], [1898, 1913.5, -1317, -1262, 6, 21, 25], [1869, 1898, -1273, -1259, 3, 11, 14.5]]) {
      walls('mun', [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], gr - 5, eave, '#f4ded2', 3.2, 3.6, eave - 3.6 * Math.round((eave - gr) / 3.6)); roof(F(0, 0, 0), x0, x1, y0, y1, eave, ridge, ROOF, { o: .4 }); }
    // the house with the turret up the slope behind, and the chimney stack
    { const f = F(1699, -1329, -26), P = f.rect(-13, 17, -9, 9); range(P, 19, 37, { fh: 3.9, crenels: false }); roof(f, -13, 17, -9, 9, 37.2, 44, ROOF, { gable: ['mun', BR] }); turret(f(-13, 4), 4, 17, 41, 51); }
    lathe([1726, -1297], [[1.8, 34], [1.35, 54], [1.75, 54.5], [1.75, 55.5], [1.2, 55.6]], 8, '#8b4532');
  }

  // =====================================================================================  MARIAHISSEN (by the water) and LAURINSKA HUSET (on the cliff)
  {
    const ROOF = '#3b3f44', CU = '#6fa08c', TRIM = '#d6c3a6', GLASS = '#1d252c';
    // pointed gable with pinnacle, standing on the face from a to c
    const spets = (a, c, z, h, k) => { const w = face(a, c), m = w.L / 2; for (const [d, s] of [[.3, 1], [-.2, -1]]) { const p = [w(0, z, d), w(w.L, z, d), w(m, z + h, d)]; if (s < 0) p.reverse(); tri('mun', ...p, k, [0, 0], [2, 0], [1, h / 3.6]); }
      beam(w(-.1, z, .35), w(m, z + h + .15, .35), .22, TRIM); beam(w(m, z + h + .15, .35), w(w.L + .1, z, .35), .22, TRIM); lathe(w(m, 0, .05).slice(0, 2), [[.3, z + h - .3], [.22, z + h + 1], [.02, z + h + 2.6]], 4, TRIM); };
    const house = (f, u0, u1, v0, v1, g, eave, ridge, k, gables = []) => { const P = f.rect(u0, u1, v0, v1); walls('mun', P, g > 20 ? g - 12 : g - 6, eave, k, 3, 3.7, eave - 3.7 * Math.round((eave - g) / 3.7)); box(f, ...inset(u0, u1, v0, v1, -.3), eave - .4, eave + .05, TRIM, ROOF); roof(f, u0, u1, v0, v1, eave, ridge, ROOF, { o: .4 });
      for (const [side, t, w, h] of gables) { const S = [[0, 1], [1, 2], [2, 3], [3, 0]][side], a = P[S[0]], c = P[S[1]], e = face(a, c); const p = e(t * e.L - w / 2, 0, .05), q = e(t * e.L + w / 2, 0, .05); wall('mun', [p[0], p[1]], [q[0], q[1]], eave - 1, eave + 1.2, k, w / 2, 3.7, eave + 1.2 - 3.7); spets([p[0], p[1]], [q[0], q[1]], eave + 1.2, h, k);
        const back = at([(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], 0); const mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], nx = -(c[1] - a[1]) / e.L, ny = (c[0] - a[0]) / e.L, in0 = [mid[0] + nx * 6, mid[1] + ny * 6]; tri('plain', at([p[0], p[1]], eave + 1.2), at(mid, eave + 1.2 + h), at(in0, eave + 1.2 + h * .7), ROOF); tri('plain', at(mid, eave + 1.2 + h), at([q[0], q[1]], eave + 1.2), at(in0, eave + 1.2 + h * .7), ROOF); } };
    const tower = (c, r, g, eave, tip, k, cup) => { lathe(c, [[r, g > 20 ? g - 12 : g - 6], [r, eave]], 8, k, rad(22.5), 'mun'); lathe(c, [[r + .1, eave - .7], [r + .45, eave], [r + .45, eave + .5]], 8, TRIM, rad(22.5));
      if (cup) { lathe(c, [[r + .25, eave + .5], [r * 1.05, eave + 2], [r * .7, eave + 4], [r * .2, eave + 5], [r * .28, eave + 6.2], [.05, tip]], 8, CU, rad(22.5)); } else lathe(c, [[r + .35, eave + .5], [r * .35, eave + (tip - eave) * .7], [.05, tip]], 8, ROOF, rad(22.5));
      beam(at(c, tip - .4), at(c, tip + 1.8), .1, '#222222'); };
    // Mariahissen's house on Söder Mälarstrand
    { const f = F(2366, -1269.5, -5); house(f, -13, 3, -9, 7, 3, 28, 34, '#ffe6d2', [[0, .3, 5, 5], [0, .75, 5, 5], [3, .5, 6, 5.5]]); house(f, 3, 19, -8.5, 6.5, 3, 25.5, 31.5, '#ffffff', [[0, .5, 7, 6]]); tower(f(-.5, 8), 3.1, 3, 34, 45, '#ffffff', false);
      const w = face(f(-13, 7), f(-13, -9)); panel(w, w.L / 2, 2.5, 3, 5, '#2b211c', { arch: 1, d: .2 });
      // the footbridge from the lift up to Tavastgatan
      beam(at(f(8, -8.5), 27), at([2382, -1296], 32), .9, '#4a4e52'); }
    // Laurinska huset on the cliff
    { const f = F(2354, -1297, 6); const G = 30.5;
      house(f, -27, 17, -7, 7.5, G, 50, 55.5, '#ffd9c4', [[0, .14, 6, 5.5], [0, .5, 8, 7], [0, .84, 6, 5.5], [2, .2, 6, 5], [2, .7, 6, 5]]);
      house(f, -27, -15, -13, -5, G, 49, 54, '#ffffff', [[0, .5, 7, 5.5]]);
      house(f, -9, 4, -16, -6, G, 47, 52, '#f6e8da', [[0, .5, 6, 4.5]]);
      house(f, 15, 29, -18, 3, G, 48.5, 54, '#ffe9d8', [[1, .3, 6, 5.5], [1, .72, 6, 5.5]]);
      tower([2375.5, -1290], 4.2, G, 57, 68.5, '#ffd9c4', true); tower([2377, -1311.5], 3.2, G, 52, 63, '#ffffff', true); tower([2333, -1292], 2, G, 53, 61, '#ffffff', false);
      for (const u of [-20, -8, 2, 10]) box(f, u - .6, u + .6, -.4, .8, 54, 57.2, '#8a4532', ROOF); }
  }

  // ---------- one mesh per material
  const emit = (keys, mat, cast) => { const g = new THREE.BufferGeometry(), p = [], c = [], u = []; for (const k of keys) { for (const v of B[k].p) p.push(v); for (const v of B[k].c) c.push(v); for (const v of B[k].u) u.push(v); }
    if (!p.length) return; g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.computeVertexNormals(); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; m.userData.r = [0, 5000]; m.name = 'utsikt-' + keys[0]; scene.add(m); };
  emit(['plain'], plain, true); emit(['ground'], plain, false);
  for (const k of ['karl', 'bon', 'mun', 'brick', 'pod', 'glass']) emit([k], MATS[k], true);
}
