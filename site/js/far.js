// What you see across the water: Södermalm, Långholmen, Essingen, Vasastan, city and Gamla stan, from the laser scan (far.json),
// and flat stand-ins for trees that are far away, drawn once from the real tree models.
import * as THREE from 'three';
import * as LOOK from './look.js?v=62';
const raw = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
const lin = c => { const v = c / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };
export const loadFar = async () => { try { return await (await fetch('far.json')).json(); } catch (e) { console.warn('far', e); return null; } };

// ---------- tree stand-ins
export function stands(renderer, GROW, leafMat, barkMats) { // returns { geo(variant), mat, setWinter }
  const V = []; for (const k of ['lind', 'bjork']) GROW[k].forEach((g, q) => V.push({ k, q, g }));
  const n = V.length, S = 256, rt = new THREE.WebGLRenderTarget(S * n, S * 2, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); rt.texture.anisotropy = 4;
  const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -50, 50), lm = new THREE.MeshBasicMaterial({ map: leafMat.map, alphaTest: .4, side: THREE.DoubleSide, vertexColors: true }), old = renderer.getRenderTarget(), ac = renderer.autoClear, cc = new THREE.Color(), ca = renderer.getClearAlpha(); renderer.getClearColor(cc);
  renderer.setRenderTarget(rt); renderer.setClearColor(0x586a34, 0); renderer.clear(); renderer.autoClear = false; const sh = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false;
  V.forEach((v, i) => { v.g.leaf.computeBoundingBox(); const b = v.g.leaf.boundingBox; v.h = b.max.y * 1.01; v.r = Math.max(b.max.x, -b.min.x, b.max.z, -b.min.z) * 1.0; cam.left = -v.r; cam.right = v.r; cam.top = v.h; cam.bottom = 0; cam.updateProjectionMatrix();
    const bm = new THREE.MeshBasicMaterial({ map: barkMats[v.k].map, color: 0x9a9a9a });
    for (const w of [0, 1]) { sc.clear(); sc.add(new THREE.Mesh(v.g.wood, bm)); if (!w) sc.add(new THREE.Mesh(v.g.leaf, lm)); rt.viewport.set(i * S + 2, w * S + 1, S - 4, S - 2); renderer.setRenderTarget(rt); renderer.render(sc, cam); } });
  rt.viewport.set(0, 0, S * n, S * 2); renderer.setRenderTarget(old); renderer.autoClear = ac; renderer.setClearColor(cc, ca); renderer.shadowMap.enabled = sh;
  const geo = i => { const v = V[i], p = [], nn = [], u = [], ix = []; for (const a of [.4, 1.97]) { const c = Math.cos(a), s = Math.sin(a), b = p.length / 3; for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { p.push(x * v.r * c, y * v.h, x * v.r * s); const m = new THREE.Vector3(x * c * .8, .25 + y * .75, x * s * .8).normalize(); nn.push(m.x, m.y, m.z); u.push((i + .5 + x * .485) / n, y * .49 + .004); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); return g; };
  const mat = new THREE.MeshLambertMaterial({ map: rt.texture, alphaTest: .32, side: THREE.DoubleSide });
  mat.onBeforeCompile = s => { s.uniforms.uW = LOOK.U.winter; s.fragmentShader = 'uniform float uW;\n' + s.fragmentShader.replace('#include <map_fragment>', 'vec4 im = texture2D(map, vMapUv + vec2(0., .5 * step(.5, uW))); diffuseColor.a *= im.a * mix(1., 2.6, step(.5, uW)); diffuseColor.rgb = mix(diffuseColor.rgb * im.rgb / max(im.a, .2), vec3(.26, .235, .22), step(.5, uW));').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };
  mat.customProgramCacheKey = () => 'stand';
  return { n, V, geo, mat };
}

// ---------- houses close to the water get the same walls as the ones on the island: real windows, rooms behind them, plinths and cornices
export function near(J, island, { wall, wallGeo, col, pip, limit = 330 }) {
  const q = 1 / J.s, Q = new Int16Array(raw(J.wall.q)), C = new Uint8Array(raw(J.wall.c)), K = new Uint8Array(raw(J.wall.k)), n = Q.length / 7, skip = J.skip = new Uint8Array(n);
  const cell = 60, G = new Map(), shore = island.filter((p, i) => i % 1 === 0); for (let i = 0; i < shore.length; i++) { const a = shore[i], b = shore[(i + 1) % shore.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.ceil(L / 25)); for (let k = 0; k < m; k++) { const x = a[0] + (b[0] - a[0]) * k / m, y = a[1] + (b[1] - a[1]) * k / m, g = Math.floor(x / cell) + ',' + Math.floor(y / cell); (G.get(g) || G.set(g, []).get(g)).push([x, y]); } }
  const R = Math.ceil(limit / cell), dist = (x, y) => { let d = 1e9; const gx = Math.floor(x / cell), gy = Math.floor(y / cell); for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) for (const p of G.get((gx + i) + ',' + (gy + j)) || []) d = Math.min(d, Math.hypot(p[0] - x, p[1] - y)); return d; };
  const rnd = v => { const s = Math.sin(v * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); }, white = new THREE.Color(1, 1, 1), stone = col('#8e8a83');
  const TOWN = ['#e2c48d', '#d9b27c', '#e8d3a4', '#d59a72', '#cdbfa6', '#e6dcc4', '#c98563', '#e0b98f', '#d8cbb0', '#bfa98c', '#dcc7a8'], MOD = ['#e9e4d8', '#d8c9ae', '#c8a17c', '#dcd8cf', '#b9856a', '#cfc7b6'];
  let i = 0, houses = 0; while (i < n) { // one ring at a time
    let e = i + 1; while (e < n && Q[e * 7] === Q[(e - 1) * 7 + 2] && Q[e * 7 + 1] === Q[(e - 1) * 7 + 3] && !(Q[(e - 1) * 7 + 2] === Q[i * 7] && Q[(e - 1) * 7 + 3] === Q[i * 7 + 1])) e++;
    const S = []; for (let k = i; k < e; k++) S.push(Array.from(Q.subarray(k * 7, k * 7 + 7), v => v * q)); const s0 = i, m = e - i; i = e;
    const mid = S.reduce((a, s) => [a[0] + s[0] / m, a[1] + s[1] / m], [0, 0]); if (dist(mid[0], mid[1]) > limit) continue;
    for (let k = s0; k < e; k++) skip[k] = 1; houses++;
    const id = Math.round(mid[0] * 3 + mid[1] * 7), H = S.map(s => Math.max(s[5], s[6]) - s[4] - 1).sort((a, b) => a - b)[m >> 1], kind = K[s0], glass = kind === 3, r0 = rnd(id);
    const F = []; let cur = null; for (const s of S) { const L = Math.hypot(s[2] - s[0], s[3] - s[1]); if (L < .05) continue; const d = [(s[2] - s[0]) / L, (s[3] - s[1]) / L]; if (cur && cur.d[0] * d[0] + cur.d[1] * d[1] > .985 && cur.L < 400) { cur.s.push(s); cur.c = [s[2], s[3]]; cur.L = Math.hypot(cur.c[0] - cur.a[0], cur.c[1] - cur.a[1]); } else F.push(cur = { a: [s[0], s[1]], c: [s[2], s[3]], d, L, s: [s] }); }
    const town = !glass && H > 11 && r0 < .62, style = glass ? 'office' : H < 5.5 ? 'hut' : r0 > .9 ? 'tbrick' : 'funkis';
    F.forEach((f, fi) => { const parts = town && f.L > 30 ? Math.round(f.L / 19) : 1, L = f.L, ux = (f.c[0] - f.a[0]) / L, uy = (f.c[1] - f.a[1]) / L;
      for (let k = 0; k < parts; k++) { const t0 = L * k / parts, t1 = L * (k + 1) / parts, a = [f.a[0] + ux * t0, f.a[1] + uy * t0], c = [f.a[0] + ux * t1, f.a[1] + uy * t1]; let top = -99, za = null, zc = null, z0 = 1e9;
        for (const s of f.s) { const p0 = (s[0] - f.a[0]) * ux + (s[1] - f.a[1]) * uy, p1 = (s[2] - f.a[0]) * ux + (s[3] - f.a[1]) * uy; if (p1 < t0 - .1 || p0 > t1 + .1) continue; const w = p => s[5] + (s[6] - s[5]) * Math.max(0, Math.min(1, (p - p0) / Math.max(.1, p1 - p0))); top = Math.max(top, w(Math.max(p0, t0)), w(Math.min(p1, t1))); if (za === null) za = s[4]; zc = s[4]; z0 = Math.min(z0, s[4]); }
        if (top < -90) continue; top += .12; const g = z0 + 1, h = top - g; if (h < 1.5) { wall(wallGeo.plain, a, c, za, zc, top, 0, 0, 0, 0, 0, stone, stone); continue; }
        const hs = town ? id + fi * 13 + k * 7 : id, r1 = rnd(hs + 3), r2 = rnd(hs + 9), w = col(glass ? ['#c3c9cc', '#8f9aa0', '#d8d9d6'][Math.floor(r1 * 2.99)] : town ? TOWN[Math.floor(r1 * TOWN.length)] : style === 'tbrick' ? ['#a8664a', '#b9795a', '#c79a6c'][Math.floor(r1 * 2.99)] : MOD[Math.floor(r1 * MOD.length)]).lerp(white, r2 * .12), dk = w.clone().multiplyScalar(.93), seed = (rnd(hs + 21) * .9 + .05) * (glass ? -1 : 1), len = t1 - t0;
        const bay = glass ? 4.5 : style === 'hut' ? 3.4 : town ? 3.1 : 3.3, nb = Math.max(1, Math.round(len / bay)), fh = town ? 3.55 : glass ? 3.6 : 3.0; if (len < 1.7) { wall(wallGeo.plain, a, c, za, zc, top, 0, 0, 0, 0, 0, dk, w, -.4, 0, seed); continue; }
        const lv = Math.max(1, Math.round(h / fh)), f1 = h / lv, tx = town ? ['townA', 'townB', 'classic', 'french', 'tbrickA'][Math.floor(r2 * 4.99)] : style;
        if (lv >= 3 && !glass) { const g1 = g + f1, pl = w.clone().lerp(stone, .42).multiplyScalar(.86); wall(wallGeo[town ? (r1 < .5 ? 'plinth' : 'granite') : 'classicBase'], a, c, za, zc, g1, 0, nb, (za - g) / f1, (zc - g) / f1, 1, pl.clone().multiplyScalar(.95), pl, -.4, top - g1, seed); wall(wallGeo[tx], a, c, g1, g1, top, 0, nb, 0, 0, lv - 1, dk, w, f1, 0, seed, 1); }
        else wall(wallGeo[tx], a, c, za, zc, top, 0, nb, (za - g) / f1, (zc - g) / f1, lv, dk, w, -.4, 0, seed);
        { const P = wallGeo.plain, o = town ? .38 : .18, d = town ? .6 : .28, nx = uy * o, ny = -ux * o, qa = [a[0] + nx, a[1] + ny], qc = [c[0] + nx, c[1] + ny], cc = w.clone().lerp(white, .22), ds = w.clone().multiplyScalar(.8); // the cornice
          P.tri([a[0], top - d, -a[1]], [c[0], top - d, -c[1]], [qc[0], top, -qc[1]], ds, ds, cc); P.tri([a[0], top - d, -a[1]], [qc[0], top, -qc[1]], [qa[0], top, -qa[1]], ds, cc, cc); P.tri([qa[0], top, -qa[1]], [qc[0], top, -qc[1]], [c[0], top + .05, -c[1]], cc); P.tri([qa[0], top, -qa[1]], [c[0], top + .05, -c[1]], [a[0], top + .05, -a[1]], cc); } } }); }
  return houses;
}

// ---------- the city on the other shores
export function build(J, scene, ST, SEASON) {
  const q = 1 / J.s, out = { trees: [] };
  const mesh = (o, mat, bright = 1.0) => { const P = new Int16Array(raw(o.p)), T = new Uint32Array(raw(o.t)), n = P.length / 3, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = P[i * 3] * q; p[i * 3 + 1] = P[i * 3 + 2] * q; p[i * 3 + 2] = -P[i * 3 + 1] * q; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); if (o.c) { const c = new Uint8Array(raw(o.c)), f = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) f[i] = Math.min(1, lin(c[i]) * bright); g.setAttribute('color', new THREE.BufferAttribute(f, 3)); } g.setIndex(new THREE.BufferAttribute(T, 1)); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = false; scene.add(m); return m; };
  const snowy = m => { m.onBeforeCompile = s => { s.uniforms.uW = LOOK.U.winter; s.vertexShader = 'varying float vNy;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvNy = objectNormal.y;'); s.fragmentShader = 'uniform float uW; varying float vNy;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .9, .95), uW * .9 * smoothstep(.35, .7, abs(vNy)));'); }; m.customProgramCacheKey = () => 'farsnow'; return m; };
  const gm = snowy(new THREE.MeshLambertMaterial({ vertexColors: true })); { const f = gm.onBeforeCompile; gm.onBeforeCompile = s => { f(s); s.vertexShader = 'varying vec3 vWp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = position;'); // grass, paving and a stone quay along the water
    s.fragmentShader = 'varying vec3 vWp;\n' + LOOK.NOISE + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 g0 = diffuseColor.rgb; float gr = smoothstep(.0, .035, g0.g - max(g0.r, g0.b) * .98), nr = smoothstep(420., 60., distance(vWp, cameraPosition)); float a = vn(vWp.xz * .35), b = vn(vWp.xz * 2.1), c = vn(vWp.xz * 9.);
        vec3 grass = vec3(.10, .165, .035) * (.65 + .4 * a + .3 * b + .3 * c * nr), pave = mix(g0, vec3(dot(g0, vec3(.33))), .3) * (.82 + .2 * a + .16 * b + .1 * c * nr); diffuseColor.rgb = mix(pave, grass, gr);
        float wl = smoothstep(.75, .45, vWp.y); vec2 q = vec2((vWp.x + vWp.z) * .5, vWp.y * 2.2); float jn = smoothstep(.06, .0, abs(fract(q.y) - .5)) + smoothstep(.03, .0, abs(fract(q.x + step(.5, fract(q.y * .5)) * .5) - .5)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.23, .215, .195) * (.7 + .5 * b) * (1. - .35 * min(1., jn) * nr) * mix(.45, 1., smoothstep(-.1, .35, vWp.y)), wl); }`); }; gm.customProgramCacheKey = () => 'farground'; } J.ground.forEach(g => mesh(g, gm, 1.15));
  mesh(J.roof, snowy(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })), 1.35);
  mesh(J.bridge, new THREE.MeshLambertMaterial({ color: 0x8d8b86, side: THREE.DoubleSide }));
  { // walls with windows drawn in the shader
    const Q = new Int16Array(raw(J.wall.q)), C = new Uint8Array(raw(J.wall.c)), K = new Uint8Array(raw(J.wall.k)), n = Q.length / 7, SK = J.skip || new Uint8Array(n), p = new Float32Array(n * 12), nn = new Float32Array(n * 12), c = new Float32Array(n * 12), w = new Float32Array(n * 16), ix = new Uint32Array(n * 6);
    let run = 0; for (let i = 0; i < n; i++) { const a = Array.from(Q.subarray(i * 7, i * 7 + 7), v => v * q), L = Math.hypot(a[2] - a[0], a[3] - a[1]) || 1, nx = (a[3] - a[1]) / L, ny = -(a[2] - a[0]) / L; if (i && (Q[i * 7] !== Q[i * 7 - 5] || Q[i * 7 + 1] !== Q[i * 7 - 4])) run = 0;
      const top = Math.max(a[5], a[6]); [[a[0], a[4], a[1], run], [a[2], a[4], a[3], run + L], [a[2], a[6], a[3], run + L], [a[0], a[5], a[1], run]].forEach((v, k) => { const o = i * 12 + k * 3; p[o] = v[0]; p[o + 1] = v[1]; p[o + 2] = -v[2]; nn[o] = nx; nn[o + 1] = 0; nn[o + 2] = -ny; { const r = lin(C[i * 3]), g = lin(C[i * 3 + 1]), b = lin(C[i * 3 + 2]), l = (r + g + b) / 3; c[o] = (r * .62 + l * .38) * .88; c[o + 1] = (g * .62 + l * .38) * .88; c[o + 2] = (b * .62 + l * .38) * .88; } const d = i * 16 + k * 4; w[d] = v[3]; w[d + 1] = top - v[1]; w[d + 2] = K[i]; w[d + 3] = v[1] - a[4]; });
      run += L; if (!SK[i]) ix.set([0, 1, 2, 0, 2, 3].map(v => v + i * 4), i * 6); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aW', new THREE.BufferAttribute(w, 4)); g.setIndex(new THREE.BufferAttribute(ix, 1));
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    m.onBeforeCompile = s => { s.uniforms.uNight = LOOK.U.night; s.uniforms.uHz = LOOK.U.hz; s.uniforms.uZn = LOOK.U.zn; s.uniforms.uDay = LOOK.U.day;
      s.vertexShader = 'attribute vec4 aW; varying vec4 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = aW;');
      s.fragmentShader = 'uniform float uNight, uDay; uniform vec3 uHz, uZn; varying vec4 vW; float gG = 0., gL = 0.;\n' + LOOK.NOISE + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { float k = floor(vW.z + .5); vec2 per = k > 2.5 ? vec2(1.8, 3.4) : k > 1.5 ? vec2(3.0, 3.1) : k > .5 ? vec2(2.6, 3.4) : vec2(3.4, 3.0); vec2 uv = vec2(vW.x, vW.y - 1.0) / per, id = floor(uv), f = fract(uv), fw = max(fwidth(uv), vec2(1e-4));
        vec2 hw = k > 2.5 ? vec2(.40, .28) : k > 1.5 ? vec2(.27, .24) : k > .5 ? vec2(.20, .30) : vec2(.24, .23); vec2 d = abs(f - vec2(.5, .48)), a = smoothstep(hw + fw * .7, hw - fw * .7, d); float win = a.x * a.y * step(1., vW.y) * smoothstep(.0, 2.2, vW.w);
        float fr = 1. - smoothstep(.0, .035, min(abs(d.x - 0.) , hw.x - d.x)); float r = h21(id + k * 7.);
        gG = win * (1. - fr * .6 * smoothstep(.12, .04, fw.x)); gL = win * step(r, .36); diffuseColor.rgb *= .92 + .16 * vn(vW.xy * .4); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .6, .55), win * (1. - gG)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.035, .045, .055), gG); diffuseColor.rgb *= 1. - .35 * smoothstep(1.0, .0, vW.y); }`)
        .replace('#include <opaque_fragment>', 'outgoingLight += gG * mix(uHz, uZn, .5) * .22 * uDay + gL * vec3(1., .66, .33) * uNight * 1.1;\n#include <opaque_fragment>'); };
    m.customProgramCacheKey = () => 'farwall'; const o = new THREE.Mesh(g, m); scene.add(o); }
  const VB = [[167, -706, 24.0], [272, -874, 29.8], [366, -1026, 27.0]]; // Västerbron: two steel arches on a pier in the middle of the bay
  { const P = [], ix = [], box = (a, b, w, h) => { const d = new THREE.Vector3().subVectors(b, a), L = d.length(), g = new THREE.BoxGeometry(w, h, L).lookAt(d.clone().normalize()); const o = P.length / 3, p = g.attributes.position; for (let i = 0; i < p.count; i++) P.push(p.getX(i) + (a.x + b.x) / 2, p.getY(i) + (a.y + b.y) / 2, p.getZ(i) + (a.z + b.z) / 2); for (const q of g.index.array) ix.push(q + o); };
    const at = (A, B, t, y, off) => { const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy); return new THREE.Vector3(A[0] + dx * t - dy / L * off, y, -(A[1] + dy * t + dx / L * off)); };
    for (let k = 0; k < 2; k++) { const A = VB[k], B = VB[k + 1], n = k ? 14 : 17, deck = t => A[2] + (B[2] - A[2]) * t - 2.2, arch = t => { const m = deck(.5) - 1.2; return 2 + (m - 2) * (1 - (2 * t - 1) ** 2); };
      for (const off of [-7.5, 7.5]) for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n; box(at(A, B, t0, arch(t0), off), at(A, B, t1, arch(t1), off), 1.1, 2.6 - 1.2 * Math.sin(Math.PI * (t0 + t1) / 2)); if (i && deck(t0) - arch(t0) > 1.2) box(at(A, B, t0, arch(t0), off), at(A, B, t0 + 1e-4, deck(t0), off), .7, .7); }
      for (let i = 1; i < n; i += 2) box(at(A, B, i / n, arch(i / n), -7.5), at(A, B, i / n, arch(i / n), 7.5), .6, .6); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(ix); const f = g.toNonIndexed(); f.computeVertexNormals(); scene.add(new THREE.Mesh(f, new THREE.MeshLambertMaterial({ color: 0x7f8f8a })));
    for (const [i, w] of [[0, 9], [1, 12], [2, 9]]) { const v = VB[i], m = new THREE.Mesh(new THREE.BoxGeometry(24, i === 1 ? v[2] - 1 : 6, w).translate(0, i === 1 ? (v[2] - 5) / 2 : 0, 0), new THREE.MeshLambertMaterial({ color: 0x9b958a })); m.position.set(v[0], -1, -v[1]); m.rotation.y = Math.atan2(VB[2][0] - VB[0][0], -(VB[2][1] - VB[0][1])); scene.add(m); } }
  if (J.pil) J.pil = J.pil.filter(p => !(p[0] > 150 && p[0] < 385 && p[1] < -700 && p[1] > -1035));
  if (J.pil && J.pil.length) { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), new THREE.MeshLambertMaterial({ color: 0x86847f }), J.pil.length), M = new THREE.Matrix4(); J.pil.forEach((p, i) => { M.makeScale(p[4] * .9, p[3] - p[2], 2.2); M.setPosition(p[0], p[2], -p[1]); m.setMatrixAt(i, M); }); m.userData.r = [0, 5000]; scene.add(m); }
  if (J.edge && J.edge.length) { // low wooded shores where the scan ends
    const g = new THREE.SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), m = new THREE.InstancedMesh(g, snowy(new THREE.MeshLambertMaterial({ color: 0x4d5a3a })), J.edge.length), M = new THREE.Matrix4(); J.edge.forEach((p, i) => { M.makeScale(70, p[2] + 1.5, 70); M.setPosition(p[0], -1.2, -p[1]); m.setMatrixAt(i, M); }); m.userData.r = [0, 6000]; scene.add(m); }
  { // trees
    const T = new Int16Array(raw(J.tree)), n = T.length / 5, by = Array.from({ length: ST.n }, () => []); for (let i = 0; i < n; i++) by[(i * 7) % 11 < 9 ? i % 3 : 3 + i % 2].push(i); const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
    by.forEach((L, v) => { if (!L.length) return; const m = new THREE.InstancedMesh(ST.geo(v), ST.mat, L.length), list = []; L.forEach((i, j) => { const x = T[i * 5] * q, y = T[i * 5 + 1] * q, z = T[i * 5 + 2] * q, h = Math.max(5, T[i * 5 + 3] * q), r = Math.min(h * .62, T[i * 5 + 4] * q * .78 + 1.8); Q.setFromAxisAngle(Y, i * 1.7); M.compose(new THREE.Vector3(x, z - .3 - h * .14, -y), Q, new THREE.Vector3(r / ST.V[v].r, h / ST.V[v].h, r / ST.V[v].r)); m.setMatrixAt(j, M); m.setColorAt(j, new THREE.Color(1, 1, 1)); list.push(i); }); m.userData.r = [0, 5000]; scene.add(m); out.trees.push({ m, list }); }); }
  out.season = (pal, rng) => { for (const { m, list } of out.trees) { list.forEach((i, j) => m.setColorAt(j, new THREE.Color(pal[Math.floor(rng(i, 11) * pal.length)]))); if (m.instanceColor) m.instanceColor.needsUpdate = true; } };
  return out;
}
