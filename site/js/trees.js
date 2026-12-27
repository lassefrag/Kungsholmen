// Trees grown from a few rules: a trunk, three orders of branches, and leaf sprays whose normals point out from the crown so light wraps around it.
import * as THREE from 'three';
const TL = new THREE.TextureLoader(), T = (u, srgb) => { const t = TL.load('assets/tree/' + u); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
const rnd = seed => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
// returns { wood, leaf, far } about `H` metres tall
export function grow(kind, seed) {
  const R = rnd(seed * 7919 + 13), birch = kind === 'bjork', H = birch ? 12 : 11, wood = { p: [], n: [], u: [], i: [] }, tips = [];
  const V = (x, y, z) => new THREE.Vector3(x, y, z), up = V(0, 1, 0);
  const limb = (from, dir, len, r0, r1, lvl, seg, rad) => {
    const pts = [from.clone()], d = dir.clone().normalize(), p = from.clone();
    for (let k = 0; k < seg; k++) { const w = [.05, .16, .24, .3][lvl]; d.add(V((R() - .5) * w * 2, (R() - .5) * w + (lvl ? .05 : 0) - (birch && lvl > 1 ? .16 : 0), (R() - .5) * w * 2)).normalize(); p.addScaledVector(d, len / seg); pts.push(p.clone()); }
    const b0 = wood.p.length / 3; let run = 0;
    for (let k = 0; k <= seg; k++) { const t = k / seg, a = pts[Math.min(seg, k + 1)].clone().sub(pts[Math.max(0, k - 1)]).normalize(), s = V(1, 0, .01).cross(a).normalize(), q = a.clone().cross(s), r = (r0 + (r1 - r0) * t) * (lvl === 0 && k === 0 ? 1.45 : 1); if (k) run += len / seg;
      for (let j = 0; j <= rad; j++) { const an = j / rad * 6.2832, n = s.clone().multiplyScalar(Math.cos(an)).addScaledVector(q, Math.sin(an)); wood.p.push(pts[k].x + n.x * r, pts[k].y + n.y * r, pts[k].z + n.z * r); wood.n.push(n.x, n.y, n.z); wood.u.push(j / rad * (lvl ? 1 : 2), run * .55); } }
    for (let k = 0; k < seg; k++) for (let j = 0; j < rad; j++) { const a = b0 + k * (rad + 1) + j, b = a + rad + 1; wood.i.push(a, a + 1, b, b, a + 1, b + 1); }
    return pts;
  };
  const at = (pts, t) => { const x = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(x)); return [pts[i].clone().lerp(pts[i + 1], x - i), pts[i + 1].clone().sub(pts[i]).normalize()]; };
  const side = (d, ang, az) => { const s = Math.abs(d.y) > .95 ? V(1, 0, 0) : up.clone().cross(d).normalize(), q = d.clone().applyAxisAngle(s, ang); return q.applyAxisAngle(d, az); };
  const trunk = limb(V(0, -.2, 0), V((R() - .5) * .06, 1, (R() - .5) * .06), H * (birch ? .9 : .72), birch ? .15 : .21, birch ? .03 : .06, 0, 7, 8);
  const n1 = birch ? 13 : 11;
  for (let a = 0; a < n1; a++) { const t = (birch ? .26 : .30) + (birch ? .7 : .68) * (a + R() * .5) / n1, [p, d] = at(trunk, Math.min(.98, t)), shape = birch ? Math.sin(Math.PI * (.25 + t * .7)) : Math.sin(Math.PI * Math.min(1, .18 + t * .72)), len = H * (birch ? .25 : .36) * (.55 + .55 * shape) * (.85 + R() * .3);
    const b = limb(p, side(d, (birch ? .75 : .95) - t * .45, a * 2.4 + R() * .6), len, .075 * (1.25 - t * .6), .018, 1, 4, 5);
    for (let c = 0; c < 5; c++) { const tt = .3 + .7 * (c + R() * .6) / 5, [p2, d2] = at(b, Math.min(.98, tt)), l2 = len * (.5 - .2 * tt) * (.8 + R() * .4), b2 = limb(p2, side(d2, .7 + R() * .4, c * 2.4 + a), l2, .022, .008, 2, 2, 3); for (const q of [.35, .7, 1]) tips.push([at(b2, Math.min(.99, q))[0], at(b2, Math.min(.99, q))[1]]); }
    tips.push([b[b.length - 1], at(b, .95)[1]]); }
  tips.push([trunk[trunk.length - 1], up]);
  const c = V(0, 0, 0); tips.forEach(t => c.add(t[0])); c.multiplyScalar(1 / tips.length); c.y -= H * .05;
  const quads = (list, size, two) => { const p = [], n = [], u = [], ix = [], cc = []; let mx = 0; list.forEach(t => mx = Math.max(mx, t[0].distanceTo(c)));
    list.forEach(([o, d]) => { const s = size * (.8 + R() * .45), out = o.clone().sub(c), dep = Math.min(1, out.length() / mx); out.normalize(); const ax0 = d.clone().lerp(V(R() - .5, birch ? -.5 : R() * .5, R() - .5), .75).normalize();
      for (let k = 0; k < (two ? 2 : 1); k++) { const rt = ax0.clone().cross(V(R() - .5, R() - .5, R() - .5)).normalize(), fc = rt.clone().cross(ax0), b = p.length / 3, ao = .58 + .42 * dep * (.75 + .25 * (o.y / H));
        for (const [x, y] of [[-.5, -.3], [.5, -.3], [.5, .7], [-.5, .7]]) { const q = o.clone().addScaledVector(rt, x * s).addScaledVector(ax0, y * s); p.push(q.x, q.y, q.z); const nn = q.clone().sub(c).normalize().lerp(up, .18).addScaledVector(fc, .18).normalize(); n.push(nn.x, nn.y, nn.z); u.push(x + .5, y + .3); cc.push(ao, ao, ao); }
        ix.push(b, b + 1, b + 2, b, b + 2, b + 3); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3)); g.setIndex(ix); return g; };
  const w = new THREE.BufferGeometry(); w.setAttribute('position', new THREE.Float32BufferAttribute(wood.p, 3)); w.setAttribute('normal', new THREE.Float32BufferAttribute(wood.n, 3)); w.setAttribute('uv', new THREE.Float32BufferAttribute(wood.u, 2)); w.setIndex(wood.i);
  const far = tips.filter((_, i) => i % 3 === 0);
  return { wood: w, leaf: quads(tips, birch ? 1.35 : 1.75, true), far: quads(far, birch ? 2.5 : 3.2, true) };
}
const wind = { value: 0 }; export const setWind = t => { wind.value = t; };
export function leafMaterial(far) {
  const m = new THREE.MeshLambertMaterial({ map: T(far ? 'leaf_far.png' : 'leaf.png', true), alphaTest: far ? .42 : .45, side: THREE.DoubleSide, vertexColors: true });
  m.onBeforeCompile = sh => { sh.uniforms.uWind = wind;
    sh.vertexShader = 'uniform float uWind; varying vec3 vLfP;\n' + sh.vertexShader.replace('#include <project_vertex>', `vec4 wp0 = vec4(transformed, 1.);
#ifdef USE_INSTANCING
wp0 = instanceMatrix * wp0;
#endif
vLfP = (modelMatrix * wp0).xyz; float ws = sin(uWind * 1.3 + vLfP.x * .35 + vLfP.z * .27) * .06 + sin(uWind * 3.1 + vLfP.x * 1.7 + vLfP.y * 1.3) * .025; transformed.x += ws * uv.y; transformed.z += ws * .6 * uv.y;
#include <project_vertex>`);
    // normals are kept as given (no flip on back faces), and the sun shines through leaves seen against it
    sh.fragmentShader = 'varying vec3 vLfP;\n' + sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <opaque_fragment>', `#if NUM_DIR_LIGHTS > 0
{ vec3 Vd = normalize(vViewPosition); float th = pow(clamp(dot(-Vd, directionalLights[0].direction), 0., 1.), 3.); outgoingLight += diffuseColor.rgb * vec3(1.1, 1.15, .5) * directionalLights[0].color * .30 * th; }
#endif
#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'leafR'; return m;
}
export const barkMaterial = birch => new THREE.MeshStandardMaterial({ map: T(birch ? 'birch_color.jpg' : 'bark_color.jpg', true), normalMap: T(birch ? 'birch_normal.jpg' : 'bark_normal.jpg'), roughness: .95, envMapIntensity: .3 });
// a spruce: whorls of drooping branches, each a bent spray of needles
function needleTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const x = c.getContext('2d'), R = rnd(77);
  const spray = (a, b, an, len, w) => { const dx = Math.cos(an), dy = Math.sin(an); x.strokeStyle = '#4a3a28'; x.lineWidth = w; x.beginPath(); x.moveTo(a, b); x.lineTo(a + dx * len, b + dy * len); x.stroke();
    for (let t = 0; t < len; t += 1.5) for (const s of [-1, 1]) { const l = (9 + R() * 7) * (1 - t / len * .45), q = an + s * (.75 + R() * .4), px = a + dx * t, py = b + dy * t, v = 34 + R() * 52; x.strokeStyle = `rgb(${v * .62 | 0},${v * 1.18 | 0},${v * .66 | 0})`; x.lineWidth = 1.5; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(q) * l, py + Math.sin(q) * l); x.stroke(); } };
  for (let y = 40; y < 470; y += 15) { const l = 108 * Math.sin(Math.PI * Math.min(1, (y + 40) / 560)) * (.8 + R() * .3); for (const s of [-1, 1]) spray(128, 512 - y, -Math.PI / 2 + s * (.95 + R() * .2), l, 2); }
  spray(128, 508, -Math.PI / 2, 490, 5);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function spruce(seed = 3) {
  const R = rnd(seed * 991 + 5), H = 6.4, p = [], n = [], u = [], cc = [], ix = [];
  for (let k = 0; k < 24; k++) { const t = k / 23, y = .55 + t * (H - .75), rad = 2.0 * Math.pow(1 - t, .82) + .16, m = Math.round(9 - t * 4);
    for (let j = 0; j < m; j++) { const a = j / m * 6.283 + k * 1.9 + R() * .5, r = rad * (.82 + R() * .3), wd = r * .40 + .1, ca = Math.cos(a), sa = Math.sin(a), roll = (R() - .5) * .7, b = p.length / 3;
      for (let q = 0; q <= 2; q++) { const f = q / 2, d = f * r, yy = y + .10 * r * f - r * .42 * f * f + (1 - t) * 0; for (const s of [-1, 1]) { const w = s * wd; p.push(ca * d - sa * w, yy + w * roll * .5 - .06 * r, sa * d + ca * w); const nn = new THREE.Vector3(ca * .75, .62, sa * .75).normalize(); n.push(nn.x, nn.y, nn.z); u.push(s * .5 + .5, f); const ao = (.34 + .66 * f) * (.75 + .25 * t); cc.push(ao, ao, ao); } }
      for (let q = 0; q < 2; q++) { const g = b + q * 2; ix.push(g, g + 1, g + 2, g + 2, g + 1, g + 3); } } }
  for (const a of [0, 1.57]) { const b = p.length / 3; for (const [s, y] of [[-.2, H - .6], [.2, H - .6], [-.2, H + .1], [.2, H + .1]]) { p.push(Math.cos(a) * s, y, Math.sin(a) * s); n.push(0, 1, 0); u.push(s / .4 + .5, y > H ? 1 : 0); cc.push(1, 1, 1); } ix.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }
  const leaf = new THREE.BufferGeometry(); for (const [k, v, q] of [['position', p, 3], ['normal', n, 3], ['uv', u, 2], ['color', cc, 3]]) leaf.setAttribute(k, new THREE.Float32BufferAttribute(v, q)); leaf.setIndex(ix);
  return { leaf, wood: new THREE.CylinderGeometry(.03, .16, H - .3, 7).translate(0, (H - .3) / 2, 0) };
}
export function needleMaterial() { const m = leafMaterial(false); m.map = needleTexture(); m.alphaTest = .35; m.color.setRGB(1.25, 1.25, 1.2); return m; }
// a shrub: leaf sprays over a low mound
export function shrub(seed = 1) {
  const R = rnd(seed * 313 + 9), p = [], n = [], u = [], cc = [], ix = [], up = new THREE.Vector3(0, 1, 0);
  for (let k = 0; k < 46; k++) { const a = k * 2.4 + R(), h = R(), r = Math.sqrt(1 - h * h * .8) * (.62 + R() * .38), o = new THREE.Vector3(Math.cos(a) * r, .12 + h * 1.0, Math.sin(a) * r), out = new THREE.Vector3(o.x, .25 + h, o.z).normalize(), ax = out.clone().add(new THREE.Vector3(R() - .5, R() * .6, R() - .5)).normalize(), rt = ax.clone().cross(new THREE.Vector3(R() - .5, R() - .5, R() - .5)).normalize(), s = .75 + R() * .4, b = p.length / 3, ao = .4 + .6 * Math.min(1, h * .8 + .3);
    for (const [x, y] of [[-.5, -.4], [.5, -.4], [.5, .6], [-.5, .6]]) { const q = o.clone().addScaledVector(rt, x * s).addScaledVector(ax, y * s); p.push(q.x, Math.max(.02, q.y), q.z); const nn = out.clone().lerp(up, .3).normalize(); n.push(nn.x, nn.y, nn.z); u.push(x + .5, y + .4); cc.push(ao, ao, ao); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new THREE.BufferGeometry(); for (const [k, v, q] of [['position', p, 3], ['normal', n, 3], ['uv', u, 2], ['color', cc, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, q)); g.setIndex(ix); return g;
}

// clipped hedge: a dark core with leaf sprays all over it, 1 m long pieces are scaled along x
export function hedge(len = 3.5) {
  const R = rnd(4242), p = [], n = [], u = [], cc = [], ix = [], quad = (o, nn, s, ao) => { const up = new THREE.Vector3(R() - .5, R() - .2, R() - .5).normalize(), rt = nn.clone().cross(up).normalize(), ax = rt.clone().cross(nn).normalize().addScaledVector(nn, .5 * (R() - .2)).normalize(), b = p.length / 3; for (const [x, y] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]) { p.push(o.x + rt.x * x * s + ax.x * y * s, Math.max(.02, o.y + rt.y * x * s + ax.y * y * s), o.z + rt.z * x * s + ax.z * y * s); const m = nn.clone().lerp(new THREE.Vector3(0, 1, 0), .35).normalize(); n.push(m.x, m.y, m.z); u.push(x + .5, y + .5); cc.push(ao, ao, ao); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  const V = (a, b, c) => new THREE.Vector3(a, b, c), H = 1.0, W = .42;
  for (let x = -len / 2; x <= len / 2; x += .30) { for (let y = .14; y < H; y += .27) for (const s of [-1, 1]) quad(V(x + R() * .2, y + R() * .08, s * (W + R() * .05)), V(0, .1, s), .52 + R() * .12, .42 + .5 * y); for (const z of [-.28, 0, .28]) quad(V(x + R() * .2, H + R() * .04, z), V(R() * .3 - .15, 1, R() * .3 - .15), .5 + R() * .12, .95 + R() * .1); }
  for (const s of [-1, 1]) for (let y = .15; y < H; y += .27) for (const z of [-.25, .1]) quad(V(s * len / 2, y, z), V(s, .1, 0), .5, .45 + .5 * y);
  const g = new THREE.BufferGeometry(); for (const [k, v, q] of [['position', p, 3], ['normal', n, 3], ['uv', u, 2], ['color', cc, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, q)); g.setIndex(ix); return g;
}
// leaf sprays spread over round shapes [[x, y, z, r], ...]: lilacs and pollarded crowns
export function clumps(L, size = .9, per = 26) {
  const R = rnd(977), p = [], n = [], u = [], cc = [], ix = []; let y0 = 1e9, y1 = -1e9; L.forEach(b => { y0 = Math.min(y0, b[1] - b[3]); y1 = Math.max(y1, b[1] + b[3]); });
  for (const [bx, by, bz, r] of L) for (let k = 0; k < Math.round(per * r * r + 6); k++) { const d = new THREE.Vector3(R() - .5, R() - .4, R() - .5).normalize(), q = r * (.7 + R() * .35), o = new THREE.Vector3(bx + d.x * q, by + d.y * q * .9, bz + d.z * q), ax = d.clone().add(new THREE.Vector3(R() - .5, R() * .5, R() - .5)).normalize(), rt = ax.clone().cross(new THREE.Vector3(R() - .5, R() - .5, R() - .5)).normalize(), s = size * (.75 + R() * .5), b = p.length / 3, ao = .5 + .5 * (o.y - y0) / (y1 - y0);
    for (const [x, y] of [[-.5, -.4], [.5, -.4], [.5, .6], [-.5, .6]]) { p.push(o.x + rt.x * x * s + ax.x * y * s, o.y + rt.y * x * s + ax.y * y * s, o.z + rt.z * x * s + ax.z * y * s); const m = d.clone().lerp(new THREE.Vector3(0, 1, 0), .25).normalize(); n.push(m.x, m.y, m.z); u.push(x + .5, y + .4); cc.push(ao, ao, ao); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new THREE.BufferGeometry(); for (const [k, v, q] of [['position', p, 3], ['normal', n, 3], ['uv', u, 2], ['color', cc, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, q)); g.setIndex(ix); return g;
}
// flowers for the beds: heads with petals (tinted per plant) and the leaves under them
export function flower() {
  const p = [], n = [], c = [], R = rnd(55), T = (a, b, d, k) => { p.push(...a, ...b, ...d); const N = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(d[0] - a[0], d[1] - a[1], d[2] - a[2])).normalize(); if (N.y < 0) N.negate(); for (let i = 0; i < 3; i++) { n.push(N.x * .5, Math.max(.5, N.y), N.z * .5); c.push(...k); } };
  for (let h = 0; h < 5; h++) { const a = h * 1.3, r = .06 + (h % 3) * .055, x = Math.cos(a) * r, z = Math.sin(a) * r, y = .36 + R() * .12, s = .05 + R() * .018; for (let q = 0; q < 6; q++) { const f = q / 6 * 6.283 + h, g = f + .5, m = f + 1.0; T([x, y, z], [x + Math.cos(f) * s, y + .018, z + Math.sin(f) * s], [x + Math.cos(g) * s * 1.25, y + .03, z + Math.sin(g) * s * 1.25], [.9, .9, .9]); T([x, y, z], [x + Math.cos(g) * s * 1.25, y + .03, z + Math.sin(g) * s * 1.25], [x + Math.cos(m) * s, y + .018, z + Math.sin(m) * s], [1, 1, 1]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g;
}
export function tuft(blades = 9, h = .3, sp = .16, seed = 5) { // grass or flower leaves: tapering, bent blades
  const R = rnd(seed * 71 + 3), p = [], n = [], c = [], ix = []; for (let k = 0; k < blades; k++) { const a = R() * 6.283, x = (R() - .5) * sp * 2, z = (R() - .5) * sp * 2, H = h * (.55 + R() * .6), w = .006 + R() * .006, b = p.length / 3, ca = Math.cos(a), sa = Math.sin(a), ln = H * (.25 + R() * .5); for (const [t, ww] of [[0, 1], [.5, .8], [1, .08]]) for (const s of [-1, 1]) { p.push(x + sa * w * ww * s + ca * ln * t * t, H * t, z - ca * w * ww * s + sa * ln * t * t); n.push(ca * .25, 1, sa * .25); const v = .45 + .65 * t; c.push(v, v, v); } for (const q of [0, 2]) ix.push(b + q, b + q + 1, b + q + 2, b + q + 2, b + q + 1, b + q + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); return g;
}
// living grass around the camera: small cells are filled with blades where the ground is lawn
export function grassField(scene, hAt, lawnAt, count = 9000, R = 21) {
  const CELL = 1.5, m = new THREE.InstancedMesh(tuft(13, .105, .21), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), count); m.frustumCulled = false; m.receiveShadow = true; m.count = 0; m.userData.live = true; const uC = { value: new THREE.Vector3() };
  m.material.onBeforeCompile = sh => { sh.uniforms.uWind = wind; sh.uniforms.uC = uC; sh.vertexShader = 'uniform float uWind; uniform vec3 uC;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
vec3 bp = instanceMatrix[3].xyz; float gd = distance(bp.xz, uC.xz), gs = smoothstep(${R.toFixed(1)}, ${(R * .55).toFixed(1)}, gd); transformed *= gs; transformed.x += sin(uWind * 1.7 + bp.x * .8 + bp.z * .5) * .10 * position.y; transformed.z += cos(uWind * 1.3 + bp.z * .9) * .06 * position.y;`); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); }; m.material.customProgramCacheKey = () => 'grassb';
  scene.add(m); const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(); let kx = 1e9, ky = 1e9, sea = '';
  const h2 = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  return (cx, cy, season, high) => { uC.value.set(cx, 0, -cy); m.visible = season !== 'vinter' && !high; if (!m.visible) return; const ix = Math.floor(cx / CELL), iy = Math.floor(cy / CELL); if (Math.abs(ix - kx) < 2 && Math.abs(iy - ky) < 2 && sea === season) return; kx = ix; ky = iy; sea = season;
    const n0 = Math.ceil(R / CELL) + 1; let n = 0; const cand = []; for (let i = -n0; i <= n0; i++) for (let j = -n0; j <= n0; j++) { const d = Math.hypot(i, j) * CELL; if (d < R + 2) cand.push([d, i + ix, j + iy]); } cand.sort((a, b) => a[0] - b[0]);
    for (const [d, gx, gy] of cand) { const N = d < 7 ? 16 : d < 13 ? 10 : 6; for (let k = 0; k < N && n < count; k++) { const x = (gx + h2(gx + k * 7.3, gy)) * CELL, y = (gy + h2(gy + k * 3.1, gx + 9)) * CELL, w = lawnAt(x, y); if (!w) continue; const s = (.7 + h2(x, y) * .7) * (d < 7 ? 1 : d < 13 ? 1.2 : 1.5); Q.setFromAxisAngle(Y, h2(y, x) * 6.28); P.set(x, hAt(x, y) - .01, -y); S.set(s, s * .95, s); M.compose(P, Q, S); m.setMatrixAt(n, M); const v = .85 + h2(x * 3, y) * .35; C.setRGB(w[0] * v, w[1] * v, w[2] * v); m.setColorAt(n, C); n++; } }
    m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; };
}
