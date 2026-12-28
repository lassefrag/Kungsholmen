// Trees grown from a few rules: a trunk, three orders of branches, and leaf sprays whose normals point out from the crown so light wraps around it.
import * as THREE from 'three';
const TL = new THREE.TextureLoader(), T = (u, srgb) => { const t = TL.load('assets/tree/' + u); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
const rnd = seed => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
// The species. One rule-based generator, different habits: where the limbs leave the trunk, at what angle, how long, how they bend,
// how the leaf sprays sit, and the leaf shape, bark and colours. H is the model's nominal height; the game scales every tree to its laser size.
const sin = Math.sin, PI = Math.PI;
export const SPECIES = {
  lind: { H: 11.5, th: .84, r: [.23, .04], n1: 11, sub: 5, at: [.24, .96], ang: [1.15, .35], len: .30, env: u => .55 + .55 * sin(PI * (.22 + u * .66)), wob: .9, g: [0, .03, .02], size: 1.65, tex: 'leaf', bark: [1, .96, .9] },
  lonn: { H: 10.5, th: .66, r: [.25, .09], n1: 11, sub: 5, at: [.46, 1], ang: [1.5, .15], len: .40, env: u => .9 + .15 * sin(PI * u), wob: 1, g: [0, .03, .01], size: 1.75, tex: 'maple', bark: [1.1, 1.14, 1.16] },
  ek: { H: 10.5, th: .56, r: [.38, .15], n1: 9, sub: 5, at: [.48, 1], ang: [1.55, .5], len: .47, env: u => .85 + .25 * sin(PI * u * .9), wob: 2.3, g: [0, .015, 0], size: 1.65, tex: 'oak', q: [.55, .8, 1], bark: [.82, .74, .66] },
  oxel: { H: 9, th: .72, r: [.17, .06], n1: 11, sub: 4, at: [.56, 1], ang: [1.3, .25], len: .31, env: u => .8 + .3 * sin(PI * u), wob: .8, g: [0, .07, .03], size: 1.5, tex: 'leaf', pale: .34, bark: [1.45, 1.62, 1.8], smooth: .3 },
  kastanj: { H: 11, th: .76, r: [.34, .08], n1: 11, sub: 5, at: [.4, .97], ang: [1.55, .3], len: .39, env: u => 1.08 - .5 * u * u, wob: .9, g: [0, .02, 0], sweep: .15, size: 2.05, tex: 'chest', hang: -.35, bark: [1.05, .9, .8] },
  pil: { H: 10, th: .6, r: [.34, .11], n1: 9, sub: 5, at: [.5, 1], ang: [1.2, .2], len: .43, env: u => 1, wob: 1.3, g: [0, .02, -.3], size: 2.1, tex: 'willow', weep: true, lean: .22, bark: [1.15, 1.05, .85] },
  korsbar: { H: 7.5, th: .34, r: [.2, .14], n1: 8, sub: 5, at: [.72, 1], ang: [.95, .35], len: .66, env: u => 1, wob: 1.1, g: [0, -.035, .02], vase: .1, size: 1.3, tex: 'leaf', bark: [.62, .34, .3], birchBark: true, smooth: .4 },
  al: { H: 11.5, th: .94, r: [.19, .03], n1: 13, sub: 4, at: [.2, .97], ang: [1.35, .75], len: .25, env: u => 1.2 - .75 * u, wob: 1, g: [0, .015, 0], size: 1.6, tex: 'leaf', bark: [.55, .55, .55] },
  bjork: { H: 12, th: .9, r: [.15, .03], n1: 13, sub: 5, at: [.26, .96], ang: [.75, .3], len: .25, env: u => .55 + .55 * sin(PI * (.25 + (.26 + .7 * u) * .7)), wob: 1, g: [0, 0, -.16], size: 1.35, tex: 'leaf', hang: -.5, bark: [1, 1, 1], birchBark: true },
};
// a bent, tapering tube along a path: used for trunks and limbs
export function tube(wood, pts, r0, r1, rad, lvl, flare = 1.45) {
  const seg = pts.length - 1, b0 = wood.p.length / 3; let run = 0;
  for (let k = 0; k <= seg; k++) { const t = k / seg, a = pts[Math.min(seg, k + 1)].clone().sub(pts[Math.max(0, k - 1)]).normalize(), s = new THREE.Vector3(1, 0, .01).cross(a).normalize(), q = a.clone().cross(s), r = (r0 + (r1 - r0) * t) * (lvl === 0 && k === 0 ? flare : 1); if (k) run += pts[k].distanceTo(pts[k - 1]);
    for (let j = 0; j <= rad; j++) { const an = j / rad * 6.2832, n = s.clone().multiplyScalar(Math.cos(an)).addScaledVector(q, Math.sin(an)); wood.p.push(pts[k].x + n.x * r, pts[k].y + n.y * r, pts[k].z + n.z * r); wood.n.push(n.x, n.y, n.z); wood.u.push(j / rad * (lvl ? 1 : 2), run * .55); } }
  for (let k = 0; k < seg; k++) for (let j = 0; j < rad; j++) { const a = b0 + k * (rad + 1) + j, b = a + rad + 1; wood.i.push(a, a + 1, b, b, a + 1, b + 1); }
}
export const woodGeometry = wood => { const w = new THREE.BufferGeometry(); w.setAttribute('position', new THREE.Float32BufferAttribute(wood.p, 3)); w.setAttribute('normal', new THREE.Float32BufferAttribute(wood.n, 3)); w.setAttribute('uv', new THREE.Float32BufferAttribute(wood.u, 2)); w.setIndex(wood.i); return w; };
// returns { wood, leaf, far }
export function grow(kind, seed) {
  const S = SPECIES[kind] || SPECIES.lind, R = rnd(seed * 7919 + 13 + (kind === 'lind' || kind === 'bjork' ? 0 : kind.length * 104729 + kind.charCodeAt(0) * 31)), H = S.H, wood = { p: [], n: [], u: [], i: [] }, tips = [];
  const V = (x, y, z) => new THREE.Vector3(x, y, z), up = V(0, 1, 0);
  const limb = (from, dir, len, r0, r1, lvl, seg, rad, u = 0) => {
    const pts = [from.clone()], d = dir.clone().normalize(), p = from.clone();
    for (let k = 0; k < seg; k++) { const w = [.05, .16, .24, .3][lvl] * S.wob; let bend = (lvl ? .05 : 0) + (S.g[lvl] || 0);
      if (lvl === 1 && S.sweep && u < .55) bend = k < seg / 2 ? -S.sweep : S.sweep * .9; // lower limbs sweep down and turn up again
      if (lvl === 1 && S.vase) bend = k < seg / 2 ? S.vase : bend;
      d.add(V((R() - .5) * w * 2, (R() - .5) * w + bend, (R() - .5) * w * 2)).normalize(); p.addScaledVector(d, len / seg); pts.push(p.clone()); }
    tube(wood, pts, r0, r1, rad, lvl, kind === 'ek' || kind === 'kastanj' || kind === 'pil' ? 1.7 : 1.45);
    return pts;
  };
  const at = (pts, t) => { const x = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(x)); return [pts[i].clone().lerp(pts[i + 1], x - i), pts[i + 1].clone().sub(pts[i]).normalize()]; };
  const side = (d, ang, az) => { const s = Math.abs(d.y) > .95 ? V(1, 0, 0) : up.clone().cross(d).normalize(), q = d.clone().applyAxisAngle(s, ang); return q.applyAxisAngle(d, az); };
  const lean = S.lean || .06, trunk = limb(V(0, -.2, 0), V((R() - .5) * lean, 1, (R() - .5) * lean), H * S.th, S.r[0], S.r[1], 0, 7, 8);
  const hang = p => tips.push([V(p.x + (R() - .5) * .3, Math.max(H * .2, p.y - .8 - R() * 1.3), p.z + (R() - .5) * .3), V(0, -1, 0)]);
  for (let a = 0; a < S.n1; a++) { const u = (a + R() * .5) / S.n1, t = S.at[0] + (S.at[1] - S.at[0]) * u, [p, d] = at(trunk, Math.min(.98, t)), len = H * S.len * S.env(u) * (.85 + R() * .3);
    const b = limb(p, side(d, S.ang[0] + (S.ang[1] - S.ang[0]) * u, a * 2.4 + R() * .6), len, S.r[0] * .5 * (1.25 - t * .6), .018, 1, 4, 5, u);
    for (let c = 0; c < S.sub; c++) { const tt = .3 + .7 * (c + R() * .6) / S.sub, [p2, d2] = at(b, Math.min(.98, tt)), l2 = len * (.5 - .2 * tt) * (.8 + R() * .4), b2 = limb(p2, side(d2, .7 + R() * .4, c * 2.4 + a), l2, .022, .008, 2, 2, 3);
      if (S.weep) { const e = b2[b2.length - 1]; tips.push([at(b2, .5)[0], V(0, -1, 0)], [e, V(0, -1, 0)]); hang(e); }
      else for (const q of S.q || [.35, .7, 1]) tips.push([at(b2, Math.min(.99, q))[0], at(b2, Math.min(.99, q))[1]]); }
    tips.push([b[b.length - 1], at(b, .95)[1]]); }
  tips.push([trunk[trunk.length - 1], up]);
  const c = V(0, 0, 0); tips.forEach(t => c.add(t[0])); c.multiplyScalar(1 / tips.length); c.y -= H * .05;
  const quads = (list, size, far) => { const p = [], n = [], u = [], ix = [], cc = []; let mx = 0; list.forEach(t => mx = Math.max(mx, t[0].distanceTo(c)));
    list.forEach(([o, d]) => { const s = size * (.8 + R() * .45), out = o.clone().sub(c), dep = Math.min(1, out.length() / mx); out.normalize(); const ax0 = S.weep ? V((R() - .5) * .25, -1, (R() - .5) * .25).normalize() : d.clone().lerp(V(R() - .5, S.hang !== undefined ? S.hang : R() * .5, R() - .5), .75).normalize(), v = .86 + R() * .26, pale = S.pale && R() < S.pale;
      for (let k = 0; k < 2; k++) { const rt = ax0.clone().cross(V(R() - .5, R() - .5, R() - .5)).normalize(), fc = rt.clone().cross(ax0), b = p.length / 3, ao = (.52 + .48 * dep * (.75 + .25 * (o.y / H))) * v, col = pale ? [ao * 1.16, ao * 1.19, ao * 1.32] : [ao, ao, ao], w = S.weep ? .62 : 1;
        for (const [x, y] of [[-.5, -.3], [.5, -.3], [.5, .7], [-.5, .7]]) { const q = o.clone().addScaledVector(rt, x * s * w).addScaledVector(ax0, y * s); p.push(q.x, q.y, q.z); const nn = q.clone().sub(c).normalize().lerp(up, .18).addScaledVector(fc, .18).normalize(); n.push(nn.x, nn.y, nn.z); u.push(x + .5, y + .3); cc.push(...col); }
        ix.push(b, b + 1, b + 2, b, b + 2, b + 3); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3)); g.setIndex(ix); return g; };
  const far = tips.filter((_, i) => i % 3 === 0);
  return { wood: woodGeometry(wood), leaf: quads(tips, S.size), far: quads(far, S.size * 1.83, true) };
}
// ---------- leaf sprays drawn on canvas, pale like the photographed spray so the instance colour decides the hue
const SPRAY = {};
export function spray(kind) {
  if (SPRAY[kind]) return SPRAY[kind];
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), R = rnd({ maple: 31, oak: 47, chest: 59, willow: 71, blossom: 83 }[kind] || 5);
  const tone = (k = 1) => { const v = (132 + R() * 62) * k; return `rgb(${v * .97 | 0},${v * 1.02 | 0},${v * .89 | 0})`; };
  const shape = (px, py, an, s, pts, fill, vein) => { x.save(); x.translate(px, py); x.rotate(an); x.scale(s * (.8 + R() * .2), s); x.fillStyle = fill; x.beginPath(); pts.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath(); x.fill(); if (vein) { x.strokeStyle = 'rgba(70,75,50,.45)'; x.lineWidth = .045; x.beginPath(); for (const [a, b] of vein) { x.moveTo(0, -.15); x.lineTo(a, b); } x.stroke(); } x.restore(); };
  const half = L => L.concat(L.slice(1, -1).reverse().map(([a, b]) => [-a, b]));
  const MAPLE = half([[0, 0], [.16, -.16], [.55, -.05], [.45, -.3], [.78, -.55], [.45, -.55], [.45, -.78], [.2, -.66], [0, -1.05]]), OAK = half([[0, 0], [.14, -.14], [.34, -.2], [.2, -.34], [.45, -.46], [.27, -.6], [.42, -.74], [.2, -.84], [.14, -1], [0, -1.04]]), LEAFLET = half([[0, 0], [.07, -.3], [.19, -.62], [.2, -.84], [0, -1.02]]), BLADE = half([[0, 0], [.11, -.35], [.09, -.7], [0, -1]]), PETAL = half([[0, 0], [.34, -.42], [.3, -.62], [.1, -.66], [0, -.56]]);
  const twig = (a, b, c2, d2, w) => { x.strokeStyle = '#5c5143'; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo((a + c2) / 2 + (R() - .5) * 40, (b + d2) / 2, c2, d2); x.stroke(); };
  if (kind === 'willow') { // hanging shoots with narrow leaves; the card hangs, so shoots run from the bottom of the picture (the attachment) upwards
    for (let k = 0; k < 9; k++) { const px = 70 + k * 47 + (R() - .5) * 30, y1 = 20 + R() * 130, sx = px + (R() - .5) * 50; twig(256 + (px - 256) * .35, 505, sx, y1, 3);
      for (let t = 0; t < 1; t += .033) { const bx = (256 + (px - 256) * .35) * (1 - t) + sx * t, by = 505 + (y1 - 505) * t, sd = R() < .5 ? -1 : 1; shape(bx, by, sd * (.3 + R() * .5), 42 + R() * 30, BLADE, tone()); } } }
  else {
    const spots = []; const branch = (a, b, an, len, w, depth) => { const ex = a + Math.sin(an) * len, ey = b - Math.cos(an) * len; twig(a, b, ex, ey, w); spots.push([ex, ey, an]); if (depth > 0) for (let i = 1; i <= 3; i++) { const t = i / 3.6, s = i % 2 ? 1 : -1; branch(a + (ex - a) * t, b + (ey - b) * t, an + s * (.7 + R() * .5), len * (.5 - .06 * i) * (.8 + R() * .4), w * .6, depth - 1); } };
    branch(256, 505, (R() - .5) * .2, 340, 7, 1); branch(256, 420, -.75, 190, 4, 1); branch(256, 400, .8, 190, 4, 1);
    const clamp = v => Math.max(78, Math.min(434, v));
    if (kind === 'maple') for (let k = 0; k < 2; k++) for (const [ex, ey, an] of spots) shape(clamp(ex + (R() - .5) * 60), clamp(ey + (R() - .5) * 60 + 20), an + (R() - .5) * 1.6, 46 + R() * 22, MAPLE, tone(), [[0, -.9], [.6, -.48], [-.6, -.48]]);
    else if (kind === 'oak') for (let k = 0; k < 4; k++) for (const [ex, ey, an] of spots) shape(clamp(ex + (R() - .5) * 44), clamp(ey + (R() - .5) * 44 + 14), an + (R() - .5) * 2.4, 46 + R() * 20, OAK, tone(.96), [[0, -.95]]);
    else if (kind === 'chest') for (const [ex, ey, an] of spots) { const px = clamp(ex), py = clamp(ey + 12), a0 = an + (R() - .5) * 1.2, s = 58 + R() * 26; for (let i = -3; i <= 3; i++) shape(px, py, a0 + i * .72, s * (1.12 - Math.abs(i) * .14), LEAFLET, tone(1 - Math.abs(i) * .02), [[0, -.92]]); }
    else if (kind === 'blossom') for (const [ex, ey] of spots) for (let k = 0; k < 9; k++) { const px = clamp(ex + (R() - .5) * 100), py = clamp(ey + (R() - .5) * 100), s = 17 + R() * 11, a0 = R() * 6, v = 228 + R() * 27 | 0; for (let i = 0; i < 5; i++) shape(px, py, a0 + i * 1.2566, s, PETAL, `rgb(${v},${v * .97 | 0},${v * .98 | 0})`); x.fillStyle = '#b9806e'; x.beginPath(); x.arc(px, py, s * .15, 0, 7); x.fill(); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return (SPRAY[kind] = t);
}
const wind = { value: 0 }; export const setWind = t => { wind.value = t; };
const LEAFTEX = {}, leafTex = u => LEAFTEX[u] || (LEAFTEX[u] = T(u, true)), bloom = [];
export function leafMaterial(far, species) {
  const tex = SPECIES[species] ? SPECIES[species].tex : 'leaf';
  const m = new THREE.MeshLambertMaterial({ map: far ? leafTex('leaf_far.png') : tex === 'leaf' ? leafTex('leaf.png') : spray(tex), alphaTest: far ? .42 : tex === 'leaf' ? .45 : .38, side: THREE.DoubleSide, vertexColors: true });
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
  m.customProgramCacheKey = () => 'leafR'; if (species === 'korsbar' && !far) bloom.push(m); return m;
}
export const treeSeason = s => { for (const m of bloom) m.map = s === 'var' ? spray('blossom') : leafTex('leaf.png'); }; // cherries flower in spring
const BARK = {}, barkTex = (u, srgb) => BARK[u] || (BARK[u] = T(u, srgb));
export function barkMaterial(kind) { // a species name (true = birch, as before)
  const S = SPECIES[kind === true ? 'bjork' : kind] || SPECIES.lind, b = S.birchBark ? 'birch' : 'bark';
  const m = new THREE.MeshStandardMaterial({ map: barkTex(b + '_color.jpg', true), normalMap: barkTex(b + '_normal.jpg'), roughness: .95, envMapIntensity: .3 }); m.color.setRGB(...S.bark); if (S.smooth) m.normalScale.set(S.smooth, S.smooth); return m;
}
// ---------- leaf colour per species and season (picked by r in 0..1)
const CROWNS = {
  lind: { sommar: ['#5f7d33', '#668636', '#587530', '#6b8a3a'], var: ['#93b354', '#9cbb5c', '#8aab4e'], host: ['#c9a436', '#bd9a30', '#a8a040', '#d4ac34'] },
  lonn: { sommar: ['#55802c', '#61893a', '#4d7427'], var: ['#b6bd4a', '#a5ba50', '#c0c04c'], host: ['#e6ae1f', '#dfc02a', '#d8921f', '#c4601f'] },
  ek: { sommar: ['#5b7638', '#64803b', '#536c34'], var: ['#a4a858', '#969f52', '#b0a85a'], host: ['#a0692a', '#8c5826', '#b07a2c', '#7c6a30'] },
  oxel: { sommar: ['#6f8264', '#7b8c6e', '#677a5c'], var: ['#9dae90', '#a9b89c'], host: ['#9c9a55', '#a88a3c', '#848a58'] },
  kastanj: { sommar: ['#5c8536', '#668e3c', '#557b32'], var: ['#83aa45', '#90b350'], host: ['#b57a24', '#9a641e', '#ab8c2c'] },
  pil: { sommar: ['#9aac66', '#a5b670', '#90a45e'], var: ['#b3c55c', '#bdcc66'], host: ['#bdb048', '#aaa94e'] },
  korsbar: { sommar: ['#587630', '#648038', '#50702c'], var: ['#f6bccf', '#f3abc4', '#fbd0de'], host: ['#d0552a', '#bb3a24', '#dd742c'] },
  al: { sommar: ['#5a773f', '#526e39', '#627f44'], var: ['#7a9a48', '#6f9142'], host: ['#64703a', '#75723a', '#57683a'] },
  bjork: { sommar: ['#75913f', '#7f9a45', '#6b8a3a'], var: ['#a8c866', '#9ec05c', '#b0cc6c'], host: ['#dab32e', '#e4be36', '#c9a62c', '#b9a838'] },
};
export const crownColour = (kind, season, r) => { const p = (CROWNS[kind] || CROWNS.lind)[season] || CROWNS.lind.sommar; return p[Math.floor(r * p.length) % p.length]; };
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
// ---------- weeping willow (tårpil): a thick leaning trunk, arching limbs and layers of hanging shoots with narrow leaves
function curtainTexture(bare) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 1024; const x = c.getContext('2d'), R = rnd(bare ? 911 : 907);
  const shoot = (x0, y0, len, w) => { const pts = [], ph = R() * 6, amp = 6 + R() * 10, drift = (R() - .5) * 46; for (let t = 0; t <= 1.001; t += 1 / 40) pts.push([x0 + drift * t + Math.sin(ph + t * 7) * amp * t, y0 + len * t]);
    x.strokeStyle = bare ? (R() < .5 ? '#a28a50' : '#8a7444') : '#8d8a5c'; x.lineCap = 'round'; for (let i = 1; i < pts.length; i++) { x.lineWidth = w * (1 - .55 * i / pts.length); x.beginPath(); x.moveTo(...pts[i - 1]); x.lineTo(...pts[i]); x.stroke(); }
    return pts; };
  for (let k = 0; k < (bare ? 6 : 9); k++) {
    const sx = 26 + k * (bare ? 40 : 25.5) + R() * 14, pts = shoot(sx, R() * (k % 3) * 60, 480 + R() * 520, bare ? 5.5 : 2.6);
    if (bare) { for (let i = 6; i < pts.length - 6; i += 7) if (R() < .6) shoot(pts[i][0], pts[i][1], 70 + R() * 140, 3.2); continue; }
    for (let i = 1; i < pts.length; i++) for (let j = 0; j < 2; j++) { const a = pts[i - 1], b = pts[i], f = R(), px = a[0] + (b[0] - a[0]) * f, py = a[1] + (b[1] - a[1]) * f, s = (j ? -1 : 1) * (R() < .15 ? -1 : 1), an = s * (.18 + R() * .42), l = 34 + R() * 30, wd = 4.2 + R() * 2.6, v = 150 + R() * 95;
      x.save(); x.translate(px, py); x.rotate(-an); x.fillStyle = `rgb(${v * .93 | 0},${v | 0},${v * .78 | 0})`; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(wd, l * .4, s * 2, l); x.quadraticCurveTo(-wd, l * .5, 0, 0); x.fill(); x.restore(); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function willowLeaves() { // material shared by all the willows; .season(s) swaps leaves for bare golden twigs in winter
  let green = null, bare = null;
  const m = new THREE.MeshLambertMaterial({ alphaTest: .4, side: THREE.DoubleSide, vertexColors: true }); m.map = green = curtainTexture(false);
  m.onBeforeCompile = sh => { sh.uniforms.uWind = wind;
    sh.vertexShader = 'uniform float uWind; attribute float aSway;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
vec3 wp = position;
#ifdef USE_INSTANCING
wp = (instanceMatrix * vec4(position, 1.)).xyz;
#endif
float ph = uWind * 1.1 + wp.x * .45 + wp.z * .3, sw = aSway * aSway * .022; transformed.x += (sin(ph) * .7 + sin(ph * 2.3 + wp.y) * .3) * sw; transformed.z += cos(ph * .8 + wp.x * .9) * sw * .7;`);
    // leaves keep their coverage far away (mipmaps would otherwise thin them out), normals are kept, and the sun shines through
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
{ vec2 tc = vMapUv * vec2(256., 1024.), dx = dFdx(tc), dy = dFdy(tc); float lod = max(0., .5 * log2(max(dot(dx, dx), dot(dy, dy)))); diffuseColor.a *= 1. + lod * .3; }`).replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <opaque_fragment>', `#if NUM_DIR_LIGHTS > 0
{ vec3 Vd = normalize(vViewPosition); float th = pow(clamp(dot(-Vd, directionalLights[0].direction), 0., 1.), 2.); outgoingLight += diffuseColor.rgb * vec3(1.1, 1.15, .45) * directionalLights[0].color * (.06 + .34 * th); }
#endif
#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'willow';
  m.season = s => { const winter = s === 'vinter'; m.map = winter ? bare || (bare = curtainTexture(true)) : green; m.alphaTest = winter ? .3 : .4; m.color.set(winter ? '#ffffff' : s === 'host' ? '#bda84a' : s === 'var' ? '#b6c866' : '#8a9c58'); };
  m.season('sommar'); return m;
}
export function weepingWillow(seed) {
  const R = rnd(seed * 353 + 11), V = (x, y, z) => new THREE.Vector3(x, y, z), wood = { p: [], n: [], u: [], i: [] };
  const path = (a, b, c, n) => new THREE.QuadraticBezierCurve3(a, b, c).getPoints(n), lx = .7 + R() * .5, lz = (R() - .5) * .6;
  const top = V(lx, 2.7 + R() * .4, lz); tube(wood, path(V(0, -.3, 0), V(lx * .15, 1.6, lz * .1), top, 6), .56, .36, 10, 0, 1.6);
  const hangers = [], a0 = R() * 6.28; // [point, outward direction, rise]
  for (let i = 0; i < 4; i++) { const a = a0 + i * 1.571 + (R() - .5) * .6, o = V(Math.cos(a), 0, Math.sin(a)), end = V(top.x * .6 + o.x * (1.9 + R() * .7), 6.3 + R() * 1.1, top.z * .6 + o.z * (1.9 + R() * .7));
    const L = path(top, V(top.x + o.x * .5, 5.6 + R(), top.z + o.z * .5), end, 6); tube(wood, L, .27, .08, 8, 1);
    for (let k = 0; k < 4; k++) { const p = L[2 + Math.min(4, k + (k > 2 ? 1 : 0))], b = a + (k - 1.5) * .6 + (R() - .5) * .4, d = V(Math.cos(b), 0, Math.sin(b)), r = 1.6 + R() * 1.1, e = V(p.x + d.x * r, p.y - .2 - R() * .7, p.z + d.z * r);
      const B = path(p, V(p.x + d.x * r * .45, p.y + .9 + R() * .5, p.z + d.z * r * .45), e, 5); tube(wood, B, .075, .02, 4, 2);
      for (let j = 1; j < B.length; j++) hangers.push([B[j], d]); }
    for (let j = 3; j < L.length; j++) hangers.push([L[j], o]); }
  const p = [], n = [], u = [], cc = [], sw = [], ix = [], mid = V(top.x * .5, 5, top.z * .5);
  const curtain = (at, o, len, wd, arch) => {
    const turn = (R() - .5) * 1.5, ct = Math.cos(turn), st = Math.sin(turn), t = V(-o.z * ct - o.x * st, 0, o.x * ct - o.z * st).normalize(), bulge = .2 + R() * .35, u0 = R() < .5 ? 0 : 1, low = Math.max(1.1 + R() * .9, at.y - len), L = at.y - low;
    const spine = arch ? [[0, 0], [.6, .3], [1.15, -.15], [1.4, -L * .55], [1.45, -L]] : [[0, 0], [bulge * .7, -L * .16], [bulge, -L * .42], [bulge * 1.05, -L * .72], [bulge, -L]];
    const b0 = p.length / 3; let run = 0; const lens = spine.map((s, i) => (run += i ? Math.hypot(s[0] - spine[i - 1][0], s[1] - spine[i - 1][1]) : 0)), shade = .86 + R() * .28;
    spine.forEach(([out, dy], i) => { const f = lens[i] / run; for (const s of [-.5, .5]) { const q = V(at.x + o.x * out + t.x * s * wd, at.y + dy, at.z + o.z * out + t.z * s * wd), d = q.clone().sub(mid), dep = Math.min(1, Math.hypot(d.x, d.z) / 3.8), ao = (.5 + .5 * dep) * shade; p.push(q.x, q.y, q.z); d.y = d.y * .35 + 1.1; d.normalize(); n.push(d.x, d.y, d.z); u.push(u0 ? .5 - s : .5 + s, 1 - f); cc.push(ao, ao, ao); sw.push(lens[i]); } });
    for (let i = 0; i < spine.length - 1; i++) { const a = b0 + i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  };
  for (const [h, o] of hangers) for (let k = 0; k < 2; k++) { const at = V(h.x + (R() - .5) * .7, h.y + R() * .25, h.z + (R() - .5) * .7), dist = Math.hypot(at.x - mid.x, at.z - mid.z); curtain(at, o, 1.2 + R() * 1.8 + dist * .75, .65 + R() * .5, false); }
  for (let k = 0; k < 46; k++) { const a = k * 2.4 + R() * .5, o = V(Math.cos(a), 0, Math.sin(a)), r = Math.sqrt(R()) * 1.9; curtain(V(mid.x + o.x * r, 7.7 - r * .45 + R() * .3, mid.z + o.z * r), o, 1.6 + R() * 1.4, .8 + R() * .4, true); }
  const g = new THREE.BufferGeometry(); for (const [k, v, q] of [['position', p, 3], ['normal', n, 3], ['uv', u, 2], ['color', cc, 3], ['aSway', sw, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, q)); g.setIndex(ix);
  return { wood: woodGeometry(wood), leaf: g };
}
