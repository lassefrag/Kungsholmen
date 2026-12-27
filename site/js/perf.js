// Draws only what the camera can see. The whole island is built once at load; finalize() then
//  - cuts the island-wide meshes (ground, walls, roofs, kerbs) into tiles that three.js can skip one by one, and
//  - gives every instanced set (trees, lamps, windows, people) a master copy, from which only the instances in view are sent to the GPU.
// Things outside the picture but close to you are kept, because they can throw a shadow into it.
import * as THREE from 'three';

const TILE = 260, ITILE = 90, NEAR = 125;
const packs = [], tiles = []; let ready = false;

function splitMesh(m) {
  const g = m.geometry, pos = g.attributes.position, idx = g.index ? g.index.array : null, n = (idx ? idx.length : pos.count) / 3 | 0, P = pos.array;
  const key = new Int32Array(n), ids = new Map(); const cnt = [];
  for (let t = 0; t < n; t++) {
    const a = idx ? idx[t * 3] : t * 3, b = idx ? idx[t * 3 + 1] : t * 3 + 1, c = idx ? idx[t * 3 + 2] : t * 3 + 2;
    const x = (P[a * 3] + P[b * 3] + P[c * 3]) / 3, z = (P[a * 3 + 2] + P[b * 3 + 2] + P[c * 3 + 2]) / 3, k = (Math.floor(x / TILE) + 500) * 1000 + Math.floor(z / TILE) + 500;
    let i = ids.get(k); if (i === undefined) { i = cnt.length; ids.set(k, i); cnt.push(0); } key[t] = i; cnt[i]++;
  }
  if (cnt.length < 2) return;
  const lists = cnt.map(c => new Uint32Array(c)), fill = new Int32Array(cnt.length); for (let t = 0; t < n; t++) lists[key[t]][fill[key[t]]++] = t;
  const names = Object.keys(g.attributes), geos = lists.map(L => {
    const q = new THREE.BufferGeometry(); let map, order;
    if (idx) { map = new Map(); order = []; const ix = new Uint32Array(L.length * 3); for (let i = 0; i < L.length; i++) for (let j = 0; j < 3; j++) { const v = idx[L[i] * 3 + j]; let w = map.get(v); if (w === undefined) { w = order.length; map.set(v, w); order.push(v); } ix[i * 3 + j] = w; } q.setIndex(new THREE.BufferAttribute(order.length < 65536 ? new Uint16Array(ix) : ix, 1)); }
    for (const nm of names) { const at = g.attributes[nm], s = at.itemSize, src = at.array, cntV = idx ? order.length : L.length * 3, dst = new src.constructor(cntV * s);
      if (idx) for (let i = 0; i < cntV; i++) for (let k = 0; k < s; k++) dst[i * s + k] = src[order[i] * s + k];
      else for (let i = 0; i < L.length; i++) { const o = L[i] * 3 * s, d = i * 3 * s; for (let k = 0; k < 3 * s; k++) dst[d + k] = src[o + k]; }
      q.setAttribute(nm, new THREE.BufferAttribute(dst, s, at.normalized)); }
    q.computeBoundingSphere(); return q; });
  m.geometry = geos[0]; m.frustumCulled = true;
  for (let i = 1; i < geos.length; i++) { const c = new THREE.Mesh(geos[i], m.material); c.castShadow = m.castShadow; c.receiveShadow = m.receiveShadow; c.renderOrder = m.renderOrder; m.add(c); tiles.push(c); }
  tiles.push(m); g.dispose();
}

class Pack {
  constructor(m) {
    this.m = m; const N = this.N = m.count, g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
    this.gr = g.boundingSphere.radius + g.boundingSphere.center.length(); this.M = m.instanceMatrix.array.slice(0, N * 16); this.C = m.instanceColor ? m.instanceColor.array.slice(0, N * 3) : null;
    this.dyn = false; this.dirty = true; this.last = ''; this.R = m.userData.r; this.cx = 1e9; this.cz = 1e9;
    // how far away it is worth drawing: about two pixels tall
    let s = 0; for (let i = 0; i < Math.min(N, 60); i++) s = Math.max(s, this.scale(i)); const tri = (g.index ? g.index.count : g.attributes.position.count) / 3; this.lim = this.R ? this.R[1] : m.userData.lim || Math.min(this.gr * (s || 1) * 380 + 70, tri > 400 ? 260 : tri > 120 ? 380 : 1200);
    m.setMatrixAt = (i, q) => { const o = i * 16, M = this.M, e = q.elements; if (!this.dyn && e[0] * e[0] + e[2] * e[2] > 0 && (Math.abs(e[12] - this.X[i * 2]) > .5 || Math.abs(e[14] - this.X[i * 2 + 1]) > .5)) this.dyn = true; for (let k = 0; k < 16; k++) M[o + k] = e[k]; this.dirty = true; };
    m.getMatrixAt = (i, q) => { q.fromArray(this.M, i * 16); };
    m.setColorAt = (i, c) => { if (!this.C) { this.C = new Float32Array(N * 3).fill(1); } if (!m.instanceColor) { m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3).fill(1), 3); m.material.needsUpdate = true; } this.C[i * 3] = c.r; this.C[i * 3 + 1] = c.g; this.C[i * 3 + 2] = c.b; this.dirty = true; };
    this.X = new Float32Array(N * 2); this.tiles = []; const T = new Map();
    for (let i = 0; i < N; i++) { const o = i * 16, x = this.M[o + 12], z = this.M[o + 14]; this.X[i * 2] = x; this.X[i * 2 + 1] = z; const k = Math.floor(x / ITILE) + ',' + Math.floor(z / ITILE); (T.get(k) || T.set(k, []).get(k)).push(i); }
    for (const L of T.values()) { let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9, r = 0; for (const i of L) { const o = i * 16, x = this.M[o + 12], y = this.M[o + 13], z = this.M[o + 14]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z); r = Math.max(r, this.gr * this.scale(i)); }
      this.tiles.push({ L, s: new THREE.Sphere(new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + r) }); }
    m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }
  scale(i) { const o = i * 16, M = this.M; return Math.sqrt(Math.max(M[o] ** 2 + M[o + 1] ** 2 + M[o + 2] ** 2, M[o + 4] ** 2 + M[o + 5] ** 2 + M[o + 6] ** 2, M[o + 8] ** 2 + M[o + 9] ** 2 + M[o + 10] ** 2)); }
  put(i, n) { const M = this.M, o = i * 16; if (M[o] === 0 && M[o + 5] === 0 && M[o + 10] === 0) return n; const A = this.m.instanceMatrix.array, d = n * 16; for (let k = 0; k < 16; k++) A[d + k] = M[o + k]; if (this.C) { const B = this.m.instanceColor.array; B[n * 3] = this.C[i * 3]; B[n * 3 + 1] = this.C[i * 3 + 1]; B[n * 3 + 2] = this.C[i * 3 + 2]; } return n + 1; }
  update(fr, cx, cz, px, pz, far) {
    const m = this.m; if (!m.visible) return; const lim = Math.min(this.lim, far); let n = 0;
    if (this.dyn) { const M = this.M; for (let i = 0; i < this.N; i++) { const o = i * 16; if (M[o] === 0 && M[o + 5] === 0) continue; S.center.set(M[o + 12], M[o + 13], M[o + 14]); S.radius = this.gr * 1.3; const d = Math.hypot(S.center.x - cx, S.center.z - cz); if (d > lim || !(fr.intersectsSphere(S) || (m.castShadow && Math.hypot(S.center.x - px, S.center.z - pz) < 60))) continue; n = this.put(i, n); } }
    else { let key = ''; const vis = [];
      for (let k = 0; k < this.tiles.length; k++) { const t = this.tiles[k], c = t.s.center; if (Math.hypot(c.x - cx, c.z - cz) - t.s.radius > lim) continue; if (!fr.intersectsSphere(t.s) && !(m.castShadow && Math.hypot(c.x - px, c.z - pz) - t.s.radius < NEAR)) continue; vis.push(t); key += k + ','; }
      if (this.R) { if (!this.dirty && key === this.last && Math.hypot(cx - this.cx, cz - this.cz) < 2.5) return; this.last = key; this.cx = cx; this.cz = cz; const a = this.R[0] ** 2, b = this.R[1] ** 2; for (const t of vis) for (const i of t.L) { const d = (this.X[i * 2] - cx) ** 2 + (this.X[i * 2 + 1] - cz) ** 2; if (d >= a && d < b) n = this.put(i, n); } }
      else { if (!this.dirty && key === this.last) return; this.last = key; for (const t of vis) for (const i of t.L) n = this.put(i, n); } }
    this.dirty = false; m.count = n; if (!n) return;
    const a = m.instanceMatrix; a.clearUpdateRanges(); a.addUpdateRange(0, n * 16); a.needsUpdate = true; if (this.C) { const b = m.instanceColor; b.clearUpdateRanges(); b.addUpdateRange(0, n * 3); b.needsUpdate = true; }
  }
}
const S = new THREE.Sphere(), F = new THREE.Frustum(), PV = new THREE.Matrix4();

export function finalize(scene) {
  const big = [], inst = [];
  for (const o of scene.children) { if (o.isInstancedMesh) { if ((o.count >= 24 || o.userData.r) && !o.userData.live) inst.push(o); } else if (o.isMesh && !Array.isArray(o.material) && !o.isSkinnedMesh && !o.material.isShaderMaterial) { const g = o.geometry, n = (g.index ? g.index.count : g.attributes.position ? g.attributes.position.count : 0) / 3; if (n < 1500 || Object.keys(g.morphAttributes).length || g.drawRange.count !== Infinity) continue; g.computeBoundingSphere(); if (g.boundingSphere.radius > 350 && o.position.lengthSq() === 0 && o.rotation.x === 0 && !o.children.length) big.push(o); } }
  big.forEach(splitMesh); inst.forEach(m => packs.push(new Pack(m))); ready = true;
}
export function update(scene, camera, px, pz) {
  if (!ready) return; camera.updateMatrixWorld(); PV.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); F.setFromProjectionMatrix(PV);
  const e = camera.matrixWorld.elements, high = e[13] > 90 ? 2400 : 950; for (const p of packs) p.update(F, e[12], e[14], px, pz, p.R ? 6000 : high);
}

// while the start screen is up: build every shader and send every tile to the graphics card, so nothing has to wait mid-walk
export async function warm(renderer, scene, camera) {
  const T0 = performance.now();
  try {
    await Promise.race([renderer.compileAsync(scene, camera), new Promise(r => setTimeout(r, 8000))]);
    const rt = new THREE.WebGLRenderTarget(4, 4), sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
    tiles.forEach(t => t.frustumCulled = false); renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null); tiles.forEach(t => t.frustumCulled = true);
    renderer.shadowMap.autoUpdate = sh; rt.dispose(); window.__warm = Math.round(performance.now() - T0);
  } catch (e) { console.warn('warm', e); }
}

// ---------- steady frame rate: if the machine can't keep up, the picture gets slightly softer instead of jerky
let cap = 1.5, ratio = 1.5, acc = 0, nf = 0, hold = 4, ups = 0;
export const lite = { on: false }; let slow = 0; // on machines that still struggle at the softest picture: no edge smoothing or contact shade, shadows every other frame
export function startAdapt(renderer) { cap = ratio = renderer.getPixelRatio(); }
export function adapt(renderer, ms, resize) {
  if (ms > 250 || document.hidden) { acc = nf = 0; return; } acc += ms; nf++; if (acc < 1200) return;
  const avg = acc / nf; acc = nf = 0; if (hold > 0) { hold--; return; } if (ratio <= .86 && avg > 26) { if (++slow >= 2) lite.on = true; } else slow = 0;
  let r = ratio; if (avg > 21) r = Math.max(.7, ratio * (avg > 32 ? .78 : .88)); else if (avg < 14.5 && ratio < cap && ups < 3) { r = Math.min(cap, ratio * 1.1); ups++; }
  if (Math.abs(r - ratio) > .01) { ratio = r; renderer.setPixelRatio(r); resize(); hold = 2; }
}
// the shadow map follows you in whole texels, so shadow edges don't crawl while you walk
const RX = new THREE.Vector3(), UP = new THREE.Vector3(), D = new THREE.Vector3();
export function snapSun(sun, dir, c) {
  const t = (sun.shadow.camera.right - sun.shadow.camera.left) / sun.shadow.mapSize.x; D.copy(dir).normalize(); RX.set(0, 1, 0).cross(D).normalize(); UP.copy(D).cross(RX);
  const a = Math.round(c.dot(RX) / t) * t - c.dot(RX), b = Math.round(c.dot(UP) / t) * t - c.dot(UP); c.addScaledVector(RX, a).addScaledVector(UP, b);
  sun.target.position.copy(c); sun.position.copy(c).addScaledVector(dir, 200);
}
export const stats = () => packs.map(p => [p.N, p.m.count, p.dyn]);
