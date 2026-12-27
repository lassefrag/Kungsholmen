// What you see across the water: Södermalm, Långholmen, Essingen, Vasastan, city and Gamla stan, from the laser scan (far.json),
// and flat stand-ins for trees that are far away, drawn once from the real tree models.
import * as THREE from 'three';
import * as LOOK from './look.js?v=61';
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

// ---------- the city on the other shores
export function build(J, scene, ST, SEASON) {
  const q = 1 / J.s, out = { trees: [] };
  const mesh = (o, mat, bright = 1.0) => { const P = new Int16Array(raw(o.p)), T = new Uint32Array(raw(o.t)), n = P.length / 3, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = P[i * 3] * q; p[i * 3 + 1] = P[i * 3 + 2] * q; p[i * 3 + 2] = -P[i * 3 + 1] * q; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); if (o.c) { const c = new Uint8Array(raw(o.c)), f = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) f[i] = Math.min(1, lin(c[i]) * bright); g.setAttribute('color', new THREE.BufferAttribute(f, 3)); } g.setIndex(new THREE.BufferAttribute(T, 1)); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = false; scene.add(m); return m; };
  const snowy = m => { m.onBeforeCompile = s => { s.uniforms.uW = LOOK.U.winter; s.vertexShader = 'varying float vNy;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvNy = objectNormal.y;'); s.fragmentShader = 'uniform float uW; varying float vNy;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .9, .95), uW * .9 * smoothstep(.35, .7, abs(vNy)));'); }; m.customProgramCacheKey = () => 'farsnow'; return m; };
  const gm = snowy(new THREE.MeshLambertMaterial({ vertexColors: true })); J.ground.forEach(g => mesh(g, gm, 1.15));
  mesh(J.roof, snowy(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })), 1.35);
  mesh(J.bridge, new THREE.MeshLambertMaterial({ color: 0x8d8b86, side: THREE.DoubleSide }));
  { // walls with windows drawn in the shader
    const Q = new Int16Array(raw(J.wall.q)), C = new Uint8Array(raw(J.wall.c)), K = new Uint8Array(raw(J.wall.k)), n = Q.length / 7, p = new Float32Array(n * 12), nn = new Float32Array(n * 12), c = new Float32Array(n * 12), w = new Float32Array(n * 16), ix = new Uint32Array(n * 6);
    let run = 0; for (let i = 0; i < n; i++) { const a = Array.from(Q.subarray(i * 7, i * 7 + 7), v => v * q), L = Math.hypot(a[2] - a[0], a[3] - a[1]) || 1, nx = (a[3] - a[1]) / L, ny = -(a[2] - a[0]) / L; if (i && (Q[i * 7] !== Q[i * 7 - 5] || Q[i * 7 + 1] !== Q[i * 7 - 4])) run = 0;
      const top = Math.max(a[5], a[6]); [[a[0], a[4], a[1], run], [a[2], a[4], a[3], run + L], [a[2], a[6], a[3], run + L], [a[0], a[5], a[1], run]].forEach((v, k) => { const o = i * 12 + k * 3; p[o] = v[0]; p[o + 1] = v[1]; p[o + 2] = -v[2]; nn[o] = nx; nn[o + 1] = 0; nn[o + 2] = -ny; { const r = lin(C[i * 3]), g = lin(C[i * 3 + 1]), b = lin(C[i * 3 + 2]), l = (r + g + b) / 3; c[o] = (r * .62 + l * .38) * .88; c[o + 1] = (g * .62 + l * .38) * .88; c[o + 2] = (b * .62 + l * .38) * .88; } const d = i * 16 + k * 4; w[d] = v[3]; w[d + 1] = top - v[1]; w[d + 2] = K[i]; w[d + 3] = v[1] - a[4]; });
      run += L; ix.set([0, 1, 2, 0, 2, 3].map(v => v + i * 4), i * 6); }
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
