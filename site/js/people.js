// Realistic people: Microsoft Rocketbox avatars (MIT licence) with their own motion-captured clips.
// Same interface as the old characters.js, so the rest of the game does not need to know.
export const MEN = ['Male_Adult_08', 'Male_Adult_07', 'Male_Adult_02', 'Male_Adult_10', 'Male_Adult_13', 'Male_Adult_05', 'Male_Adult_12', 'Male_Adult_03'];
export const WOMEN = ['Female_Adult_14', 'Female_Adult_13', 'Female_Adult_09', 'Female_Adult_05', 'Female_Adult_15', 'Female_Adult_01', 'Female_Adult_04'];
export async function initPeople(THREE, base) {
  const b64 = s => { const r = atob(s), a = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) a[i] = r.charCodeAt(i); return a.buffer; };
  const J = u => fetch(base + u).then(r => r.json()), LM = new THREE.LoadingManager(), TL = new THREE.TextureLoader(LM);
  // an image that fails is fetched again a few times; RDY turns 1 when everything is in place (until then a face is plain skin, never black)
  const RDY = { value: 0 }, ready = new Promise(r => { LM.onLoad = () => { if (bad.size) return; RDY.value = 1; r(); }; }), bad = new Map();
  const load = (u, n = 0) => { const t = TL.load(base + u, undefined, undefined, () => retry(t, u, n)); return t; };
  const retry = (t, u, n) => { bad.set(u, 1); if (n > 4) return; setTimeout(() => new THREE.ImageLoader(LM).load(base + u + '?r=' + n, im => { t.image = im; t.needsUpdate = true; bad.delete(u); }, undefined, () => retry(t, u, n + 1)), 500 * (n + 1)); };
  const tex = (u, srgb) => { const t = load(u); t.flipY = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const names = [...MEN, ...WOMEN], [clipsJ, MIX, ...meshJ] = await Promise.all([J('clips.json'), J('mix.json'), ...names.map(n => J(n + '.json'))]);
  // ---------- meshes and materials, shared by everyone who looks the same
  const AV = {};
  names.forEach((n, i) => {
    const j = meshJ[i], buf = b64(j.bin), nv = j.nv, g = new THREE.BufferGeometry(); let o = 0;
    const pos = new Float32Array(buf, 0, nv * 3); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); o = nv * 12;
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, o, nv * 4), 4, true)); o += nv * 4; // the fourth byte is padding
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(buf, o, nv * 2), 2)); o += nv * 8;
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(buf, o, nv * 4), 4)); o += nv * 4;
    g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(buf, o, nv * 4), 4, true)); o += nv * 4;
    const total = j.idx.reduce((a, b) => a + b, 0), ix = new Uint16Array(buf, o, total); g.setIndex(new THREE.BufferAttribute(ix, 1)); let s = 0; j.idx.forEach((c, k) => { if (c) g.addGroup(s, c, k); s += c; });
    const M = (c, nm, rough) => new THREE.MeshStandardMaterial({ map: tex(n + '_' + c + '.jpg', true), normalMap: tex(n + '_' + nm + '.jpg', false), roughness: rough, metalness: 0, envMapIntensity: .55 });
    const mats = [M('body_color', 'body_normal', .86), M('head_color', 'head_normal', .62), j.idx[2] ? new THREE.MeshStandardMaterial({ map: tex(n + '_opacity.png', true), alphaTest: .38, side: THREE.DoubleSide, roughness: .7, envMapIntensity: .4 }) : null];
    let h = 0; for (let k = 1; k < pos.length; k += 3) h = Math.max(h, pos[k]);
    AV[n] = { g, mats: mats.map(m => m || mats[0]), bones: j.bones, h, fem: n[0] === 'F' };
  });
  // ---------- the player's own mix: any head on any body of the same sex (same skeleton), with recoloured hair and one skin tone all over
  let maskT = null; const mixM = {}, mixG = {}, V = a => new THREE.Vector3(...a);
  const headGeo = (h, b) => mixG[h + b] || (mixG[h + b] = (() => { const s = AV[h], g = new THREE.BufferGeometry(), to = s.bones.map(q => AV[b].bones.findIndex(w => w.n === q.n)), si = s.g.attributes.skinIndex;
    for (const k of ['position', 'normal', 'uv', 'skinWeight']) g.setAttribute(k, s.g.attributes[k]); g.setAttribute('skinIndex', new THREE.BufferAttribute(Uint8Array.from(si.array, v => to[v]), 4)); g.setIndex(s.g.index); for (const q of s.g.groups) if (q.materialIndex) g.addGroup(q.start, q.count, q.materialIndex); return g; })());
  const bodyGeo = b => mixG[b] || (mixG[b] = (() => { const s = AV[b].g, g = new THREE.BufferGeometry(), A = s.attributes, q = s.groups[0], r = s.groups[1], ix = Array.from(s.index.array.subarray(0, q.count)), p = A.position.array.slice(), n = A.normal.array, u = A.uv.array, top = AV[b].h - .235; // plus this body's own neck, a hair thinner, so no collar stands open
    for (let i = r.start; i < r.start + r.count; i += 3) { const t = [0, 1, 2].map(k => s.index.array[i + k]); if (t.every(v => A.position.array[v * 3 + 1] < top && !(b === 'Female_Adult_15' && A.position.array[v * 3 + 2] < .02) && !(u[v * 2] > .66 && u[v * 2 + 1] < .36))) { ix.push(...t); for (const v of t) for (let k = 0; k < 3; k++) p[v * 3 + k] = A.position.array[v * 3 + k] - n[v * 4 + k] / 127 * .011; } }
    for (const k in A) g.setAttribute(k, A[k]); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(ix); g.addGroup(0, q.count, 0); g.addGroup(q.count, ix.length - q.count, 1); return g; })());
  function mixMat(src, kind, info, hair, skin) {
    const key = [src.map.id, kind, hair, skin].join(); if (mixM[key]) return mixM[key];
    maskT = maskT || (() => { const t = TL.load(base + 'masks.png'); t.anisotropy = 4; return t; })();
    const m = mixM[key] = src.clone(); m.customProgramCacheKey = () => 'mix' + kind;
    m.onBeforeCompile = sh => { Object.assign(sh.uniforms, { uMask: { value: maskT }, uCell: { value: new THREE.Vector2(...info.c) }, uHair: { value: V(hair || [0, 0, 0]) }, uLum: { value: kind === 'cards' ? info.olum : info.lum || 1 }, uSkin: { value: V(skin || [1, 1, 1]) }, uSkin0: { value: V(info.skin) }, uSoft: { value: skin ? Math.min(1, Math.max(.55, 1 - .22 * Math.log2(skin[1] / info.skin[1]))) : 1 } });
      sh.fragmentShader = 'uniform sampler2D uMask; uniform vec2 uCell; uniform vec3 uHair, uSkin, uSkin0; uniform float uLum, uSoft;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        { vec2 q = fract(vMapUv); float k = texture2D(uMask, vec2((uCell.x + clamp(q.x, .004, .996)) / 5., 1. - (uCell.y + 1. - clamp(q.y, .004, .996)) / 4.)).r; float lm = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722));
        vec3 hr = uHair * clamp(pow(lm / uLum, .7), .12, 2.2);
        vec3 sk = min(uSkin * pow(diffuseColor.rgb / uSkin0, vec3(uSoft)), vec3(.95));
        ${kind === 'head' ? 'float eye = max(step(q.y, .2) * step(q.x, .35), step(q.y, .42) * step(q.x, .2)); diffuseColor.rgb = mix(mix(sk, diffuseColor.rgb, eye), hr, k);' : kind === 'cards' ? 'diffuseColor.rgb = hr;' : kind === 'neck' ? 'diffuseColor.rgb = sk;' : 'diffuseColor.rgb = mix(diffuseColor.rgb, sk, k);'} }`); };
    return m;
  }
  // ---------- the player: one face, any hair. All the heads share one texture layout, so the face of one (eyes, nose, mouth, chin) is
  // laid over the head of another at the same place in the layout: shape, colour and pores. The hair, ears and neck stay.
  const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const ovalG = (u, v) => 1 - ss(.70, 1, Math.hypot((u - .5) / .205, (.685 - v) / .235)), inner = (u, v) => (v < .2 && u < .35) || (v < .42 && u < .2); // inner: eyeballs, teeth and tongue
  const N = 192, maps = {}, headMap = n => maps[n] || (maps[n] = (() => { const g = AV[n].g, p = g.attributes.position.array, q = g.attributes.normal.array, u = g.attributes.uv.array, ix = g.index.array, r = g.groups.find(k => k.materialIndex === 1), F = new Float32Array(N * N * 7);
    for (let i = r.start; i < r.start + r.count; i += 3) { const t = [ix[i], ix[i + 1], ix[i + 2]], U = t.map(k => u[k * 2] * N - .5), V = t.map(k => u[k * 2 + 1] * N - .5); if (t.every(k => inner(u[k * 2], u[k * 2 + 1]))) continue; const den = (V[1] - V[2]) * (U[0] - U[2]) + (U[2] - U[1]) * (V[0] - V[2]); if (Math.abs(den) < 1e-6) continue;
      for (let y = Math.max(0, Math.floor(Math.min(...V)) - 1); y <= Math.min(N - 1, Math.ceil(Math.max(...V)) + 1); y++) for (let x = Math.max(0, Math.floor(Math.min(...U)) - 1); x <= Math.min(N - 1, Math.ceil(Math.max(...U)) + 1); x++) { const a = ((V[1] - V[2]) * (x - U[2]) + (U[2] - U[1]) * (y - V[2])) / den, b = ((V[2] - V[0]) * (x - U[2]) + (U[0] - U[2]) * (y - V[2])) / den, c = 1 - a - b, m = Math.min(a, b, c), o = (y * N + x) * 7; if (m < -.6 || (F[o + 6] && F[o + 6] >= m + 2)) continue; if (m < 0 && Math.hypot(x - Math.max(Math.min(...U), Math.min(Math.max(...U), x)), y - Math.max(Math.min(...V), Math.min(Math.max(...V), y))) > 1.2) continue;
        for (let k = 0; k < 3; k++) { F[o + k] = p[t[0] * 3 + k] * a + p[t[1] * 3 + k] * b + p[t[2] * 3 + k] * c; F[o + 3 + k] = q[t[0] * 4 + k] * a + q[t[1] * 4 + k] * b + q[t[2] * 4 + k] * c; } F[o + 6] = m + 2; } }
    const look = (uu, vv) => { const x = Math.max(0, Math.min(N - 1.001, uu * N - .5)), y = Math.max(0, Math.min(N - 1.001, vv * N - .5)), i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, out = [0, 0, 0, 0, 0, 0]; let W = 0; for (const [a, b, w] of [[0, 0, (1 - fx) * (1 - fy)], [1, 0, fx * (1 - fy)], [0, 1, (1 - fx) * fy], [1, 1, fx * fy]]) { const o = ((j + b) * N + i + a) * 7; if (!F[o + 6] || !w) continue; W += w; for (let k = 0; k < 6; k++) out[k] += F[o + k] * w; } return W > .01 ? out.map(v => v / W) : null; }; look.has = (u, v) => F[(Math.max(0, Math.min(N - 1, Math.round(v * N - .5))) * N + Math.max(0, Math.min(N - 1, Math.round(u * N - .5)))) * 7 + 6] >= 2; return look; })());
  const bindPos = n => { const B = AV[n].bones, M = []; B.forEach((b, i) => { const m = new THREE.Matrix4().compose(V(b.t), new THREE.Quaternion(...b.q), new THREE.Vector3(1, 1, 1)); M[i] = [m, b.p]; }); const get = i => M[i][2] || (M[i][2] = M[i][1] >= 0 ? new THREE.Matrix4().multiplyMatrices(get(M[i][1]), M[i][0]) : M[i][0]); return w => new THREE.Vector3().setFromMatrixPosition(get(B.findIndex(b => b.n === w))); };
  const faceG = {}, faceGeo = (f, h, b) => faceG[f + h + b] || (faceG[f + h + b] = (() => {
    const mF = headMap(f), mH = headMap(h), off = [0, 0, 0]; let n = 0; for (let k = 0; k < 40; k++) { const a = k / 40 * 6.283, u = .5 + Math.cos(a) * .16, v = .685 + Math.sin(a) * .18, p = mF(u, v), q = mH(u, v); if (p && q) { n++; for (let i = 0; i < 3; i++) off[i] += q[i] - p[i]; } } for (let i = 0; i < 3; i++) off[i] /= n || 1;
    const nb = bindPos(b)('Bip01_Neck'), nh = bindPos(h)('Bip01_Neck'), sh = [0, nb.y - nh.y, nb.z - nh.z], P = [], Q = [], U = [], SI = [], SW = [], ix = [[], []];
    const add = (src, keep) => { const s = AV[src], A = s.g.attributes, to = s.bones.map(q => AV[b].bones.findIndex(w => w.n === q.n)), id = new Map(), own = src === f && f !== h;
      const put = i => { if (id.has(i)) return id.get(i); const u = A.uv.array[i * 2], v = A.uv.array[i * 2 + 1], eye = inner(u, v), w = eye ? 0 : ovalG(u, v); let p = [0, 1, 2].map(k => A.position.array[i * 3 + k]), q = [0, 1, 2].map(k => A.normal.array[i * 4 + k]);
        const other = eye || f === h ? null : own ? mH(u, v) : w > 0 ? mF(u, v) : null; if (own) p = p.map((c, k) => c + off[k]); if (other) { const k1 = own ? w : 1 - w; p = p.map((c, k) => c * k1 + (own ? other[k] : other[k] + off[k]) * (1 - k1)); q = q.map((c, k) => c * k1 + other[k + 3] * (1 - k1)); }
        const l = Math.hypot(...q) || 1; P.push(...p.map((c, k) => c + sh[k])); Q.push(...q.map(c => c / l)); U.push(u, v); for (let k = 0; k < 4; k++) { SI.push(to[A.skinIndex.array[i * 4 + k]]); SW.push(A.skinWeight.array[i * 4 + k] / 255); } id.set(i, P.length / 3 - 1); return P.length / 3 - 1; };
      for (const g of s.g.groups) { if (!g.materialIndex) continue; const cards = g.materialIndex === 2; if (cards && own) continue; for (let i = g.start; i < g.start + g.count; i += 3) { const t = [0, 1, 2].map(k => s.g.index.array[i + k]); if (!cards && f !== h) { const c = t.map(k => [A.uv.array[k * 2], A.uv.array[k * 2 + 1]]), e = c.every(q => inner(...q)), In = c.map(q => ovalG(...q) > .5), cov = () => [[1, 0, 0], [0, 1, 0], [0, 0, 1], [.5, .5, 0], [0, .5, .5], [.5, 0, .5], [.34, .33, .33]].every(w => mF.has(c[0][0] * w[0] + c[1][0] * w[1] + c[2][0] * w[2], c[0][1] * w[0] + c[1][1] * w[1] + c[2][1] * w[2])); if (own ? !(e || In.some(q => q)) : e || (In.every(q => q) && cov())) continue; }
          if (cards && f !== h) { for (const k of t) if (!id.has(k)) { // hair strands follow the forehead they lie on
              let bd = 1e9, bi = -1; const x = A.position.array[k * 3], y = A.position.array[k * 3 + 1], z = A.position.array[k * 3 + 2]; for (const q of headV) { const d = (A.position.array[q * 3] - x) ** 2 + (A.position.array[q * 3 + 1] - y) ** 2 + (A.position.array[q * 3 + 2] - z) ** 2; if (d < bd) { bd = d; bi = q; } } const u = A.uv.array[bi * 2], v = A.uv.array[bi * 2 + 1], w = ovalG(u, v), o = w > 0 ? mF(u, v) : null, j = put(k);
              const at = A.position.array, uvw = [x, y, z]; for (let c = 0; c < 3; c++) { P[j * 3 + c] = uvw[c] + sh[c] + (o ? (o[c] + off[c] - at[bi * 3 + c]) * w : 0); Q[j * 3 + c] = A.normal.array[k * 4 + c] / 127; } } }
          ix[cards ? 1 : 0].push(...t.map(put)); } } };
    const hg = AV[h].g, hr = hg.groups.find(k => k.materialIndex === 1), headV = [...new Set(hg.index.array.subarray(hr.start, hr.start + hr.count))].filter(i => !inner(hg.attributes.uv.array[i * 2], hg.attributes.uv.array[i * 2 + 1]));
    add(h); if (f !== h) add(f); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Q, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4)); g.setIndex([...ix[0], ...ix[1]]); g.addGroup(0, ix[0].length, 1); if (ix[1].length) g.addGroup(ix[0].length, ix[1].length, 2); return g; })());
  const FACE_SKIN = { Male_Adult_08: [0.5647, 0.2582, 0.1441], Male_Adult_02: [0.5776, 0.3095, 0.1912], Male_Adult_10: [0.5841, 0.2664, 0.1022], Male_Adult_12: [0.1559, 0.063, 0.0319], Male_Adult_07: [0.4851, 0.2122, 0.107], Female_Adult_15: [0.5647, 0.2502, 0.1413], Female_Adult_04: [0.6172, 0.2874, 0.1779], Female_Adult_01: [0.5841, 0.2918, 0.1746], Female_Adult_09: [0.5271, 0.2232, 0.1248] }, HL = ['Male_Adult_08', 'Male_Adult_02', 'Male_Adult_10', 'Male_Adult_12', 'Male_Adult_05', 'Female_Adult_13', 'Female_Adult_05', 'Female_Adult_15', 'Female_Adult_01', 'Female_Adult_04']; // see pipeline/personer/ansikten.py
  const hairT = load('hairline.jpg'); hairT.anisotropy = 4; hairT.generateMipmaps = false; hairT.minFilter = THREE.LinearFilter; const faceT = {}; for (const f of Object.keys(FACE_SKIN)) faceT[f] = tex('face_' + f + '.jpg', true);
  function faceMat(f, h, hair, skin, beard) { const src = AV[h].mats[1], fm = AV[f].mats[1], hi = MIX.heads[h], fs = FACE_SKIN[f], key = ['face', f, h, hair, skin, beard].join(); if (mixM[key]) return mixM[key]; 
    const m = mixM[key] = src.clone(), soft = i => Math.min(1, Math.max(.55, 1 - .22 * Math.log2(skin[1] / i[1]))), i = HL.indexOf(h); m.customProgramCacheKey = () => 'face';
    m.onBeforeCompile = sh => { Object.assign(sh.uniforms, { uRdy: RDY, uHL: { value: hairT }, uF: { value: faceT[f] }, uNF: { value: fm.normalMap }, uB: { value: AV.Male_Adult_05.mats[1].map }, uCH: { value: new THREE.Vector2(i % 4, Math.floor(i / 4)) }, uHair: { value: V(hair) }, uSkin: { value: V(skin) }, uSH: { value: V(hi.skin) }, uSF: { value: V(fs) }, uK: { value: new THREE.Vector4(hi.lum || 1, soft(hi.skin), soft(fs), beard ? 1 : 0) }, uBL: { value: MIX.heads.Male_Adult_05.lum || 1 }, uJ: { value: h === 'Male_Adult_05' ? 1 : 0 } });
      sh.fragmentShader = `uniform sampler2D uHL, uF, uNF, uB; uniform float uRdy; uniform vec2 uCH; uniform vec3 uHair, uSkin, uSH, uSF; uniform vec4 uK; uniform float uBL, uJ; float gW = 0., gC = 0.;
        float mk(vec2 c, vec2 q) { return texture2D(uHL, vec2((c.x + clamp(q.x, .004, .996)) / 4., 1. - (c.y + 1. - clamp(q.y, .004, .996)) / 3.)).r; }\n` + sh.fragmentShader.replace('#include <map_fragment>', `
        { vec2 q = fract(vMapUv); vec3 a = texture2D(map, vMapUv).rgb, b = texture2D(uF, vMapUv).rgb; float kh = mk(uCH, q), eye = max(step(q.y, .2) * step(q.x, .35), step(q.y, .42) * step(q.x, .2));
          float oval = 1. - smoothstep(.70, 1., length(vec2((q.x - .5) / .235, (.685 - q.y) / (q.y > .685 ? .31 : .235)))), core = 1. - smoothstep(.8, 1., length(vec2((q.x - .5) / .158, (.672 - q.y) / .172)));
          if (uJ > .5) oval = max(oval, smoothstep(.40, .46, q.y) * (1. - smoothstep(.655, .69, q.y)) * (1. - smoothstep(.27, .31, abs(q.x - .5)))); // that head wore a beard
          gC = core; gW = max(max(core, oval) * (1. - kh), eye);
          vec3 sa = min(uSkin * pow(a / uSH, vec3(uK.y)), vec3(.95)), sb = min(uSkin * pow(b / uSF, vec3(uK.z)), vec3(.95)), hr = uHair * clamp(pow(dot(a, vec3(.2126, .7152, .0722)) / uK.x, .7), .12, mix(.8, 2.2, smoothstep(.8, 1., kh)));
          vec3 c = mix(mix(sa, sb, max(core, oval)), hr, kh);
          if (uK.w > 0.) { float kb = mk(vec2(2., 2.), q); vec3 w = texture2D(uB, vMapUv).rgb; c = mix(c, uHair * clamp(pow(dot(w, vec3(.2126, .7152, .0722)) / uBL, .6), .25, 1.5), clamp(kb * 1.15, 0., .93)); }
          diffuseColor.rgb *= uRdy > .5 ? mix(c, b, eye) : uSkin; }`).replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace(/texture2D\( normalMap, vNormalMapUv \)/g, 'mix( texture2D( normalMap, vNormalMapUv ), mix( vec4( .5, .5, 1., 1. ), texture2D( uNF, vNormalMapUv ), gC ), gW )')); };
    return m; }
  // ---------- clips
  const clips = {}, HAND = /Finger/;
  for (const [k, c] of Object.entries(clipsJ.clips)) {
    const q = new Int16Array(b64(c.q)), nb = clipsJ.bones.length, times = Float32Array.from({ length: c.f }, (_, i) => i / (c.f - 1) * c.d), tr = [];
    clipsJ.bones.forEach((b, bi) => { const v = new Float32Array(c.f * 4); for (let f = 0; f < c.f; f++) for (let e = 0; e < 4; e++) v[f * 4 + e] = q[(f * nb + bi) * 4 + e] / 32767; tr.push(new THREE.QuaternionKeyframeTrack(b + '.quaternion', times, v)); });
    tr.push(new THREE.VectorKeyframeTrack('Bip01_Pelvis.position', times, Float32Array.from(c.r)));
    clips[k] = new THREE.AnimationClip(k, c.d, tr); clips[k].v = c.v;
  }
  const NAMES = { Idle_A: 'idle', Idle_B: 'idle2', Walking_A: 'walk', Running_A: 'run', Sit_Chair_Idle: 'sit', Cheering: 'cheer', Waving: 'talk', Talk: 'talk' };
  const BONES = { head: 'Bip01_Head', chest: 'Bip01_Spine2', hips: 'Bip01_Pelvis' };
  for (const [s, S] of [['l', 'L'], ['r', 'R']]) Object.assign(BONES, { ['upperarm' + s]: `Bip01_${S}_UpperArm`, ['lowerarm' + s]: `Bip01_${S}_Forearm`, ['wrist' + s]: `Bip01_${S}_Hand`, ['hand' + s]: `Bip01_${S}_Hand`, ['upperleg' + s]: `Bip01_${S}_Thigh`, ['lowerleg' + s]: `Bip01_${S}_Calf`, ['foot' + s]: `Bip01_${S}_Foot` });
  const lam = (c, r = .8) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  let made = 0;
  function pickAvatar(o) { if (o.avatar && AV[o.avatar]) return o.avatar; const L = o.fem ? WOMEN : MEN; const key = [o.hair, o.hairColour, o.top, o.hat, o.jacket, o.beard].join('|'); let h = 7; for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return L[h % L.length]; }
  // running clothes for the joggers: the jacket or top in any colour, blue jeans turned into black tights
  function sportMat(src, c) { const key = ['sport', c, src.uuid].join(); if (mixM[key]) return mixM[key]; const m = mixM[key] = src.clone(), was = src.onBeforeCompile; m.customProgramCacheKey = () => 'sport';
    m.onBeforeCompile = (sh, r) => { was.call(m, sh, r); sh.uniforms.uSport = { value: V(c) }; sh.fragmentShader = 'uniform vec3 uSport;\n' + sh.fragmentShader.replace('#include <color_fragment>', `{ vec3 d = diffuseColor.rgb; float k = smoothstep(.55, .68, (d.r - max(d.g, d.b)) / max(d.r, .01)), j = smoothstep(.0, .12, (d.b - d.r) / max(d.b, .01)); d = mix(d, uSport * clamp(d.r * 2.4, .15, 1.6), k); diffuseColor.rgb = mix(d, vec3(.016, .017, .02) + d * .06, j * (1. - k)); }
      #include <color_fragment>`); }; return m; }
  function make(o, opts = {}) {
    const mix = o.mix, av = AV[mix ? mix.body : pickAvatar(o)], ghost = opts.ghost, sx = av.fem ? 'f_' : 'm_', root = new THREE.Group();
    const bones = av.bones.map(b => { const q = new THREE.Bone(); q.name = b.n; q.position.fromArray(b.t); q.quaternion.fromArray(b.q); return q; });
    av.bones.forEach((b, i) => (b.p >= 0 ? bones[b.p] : root).add(bones[i])); const by = Object.fromEntries(bones.map(b => [b.name, b]));
    const G3 = [ghost, ghost, ghost], skeleton = new THREE.Skeleton(bones), parts = [];
    if (mix && mix.face) { const bi = MIX.bodies[mix.body], hi = MIX.heads[mix.head], hm = AV[mix.head].mats, bm = mixMat(av.mats[0], 'body', bi, null, mix.skin);
      parts.push([bodyGeo(mix.body), ghost ? G3 : [mix.sport ? sportMat(bm, mix.sport) : bm, mixMat(av.mats[1], 'neck', { c: [0, 0], skin: MIX.necks[mix.body] }, null, mix.skin.map(v => v * .7))]], [faceGeo(mix.face, mix.head, mix.body), ghost ? G3 : [AV[mix.head].mats[0], faceMat(mix.face, mix.head, mix.hair, mix.skin, mix.beard), hm[2] === hm[0] ? hm[0] : mixMat(hm[2], 'cards', hi, mix.hair, null)]]); }
    else if (mix) { const hi = MIX.heads[mix.head], bi = MIX.bodies[mix.body], hm = AV[mix.head].mats, skin = mix.skin || hi.skin;
      parts.push([bodyGeo(mix.body), ghost ? G3 : [mixMat(av.mats[0], 'body', bi, null, skin), mixMat(av.mats[1], 'neck', { c: [0, 0], skin: MIX.necks[mix.body] }, null, skin)]], [headGeo(mix.head, mix.body), ghost ? G3 : [hm[0], mixMat(hm[1], 'head', hi, mix.hair, skin), hm[2] === hm[0] ? hm[0] : mixMat(hm[2], 'cards', hi, mix.hair, null)]]); }
    else parts.push([av.g, ghost ? G3 : av.mats]);
    const meshes = parts.map(([g, m]) => { const b = new THREE.SkinnedMesh(g, m); root.add(b); return b; }); root.updateMatrixWorld(true); skeleton.calculateInverses();
    for (const body of meshes) { body.bind(skeleton, new THREE.Matrix4()); body.castShadow = !ghost; body.receiveShadow = !ghost; body.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.4); }
    const wrap = new THREE.Group(); wrap.add(root); const S = mix && mix.face ? (av.fem ? 1.545 : 1.625) / bindPos(mix.body)('Bip01_Head').y : (opts.scale || 1) * (.97 + (made++ * 37 % 7) / 100); // the player is as tall whatever they wear root.scale.setScalar(S);
    const handR = by.Bip01_R_Hand, handL = by.Bip01_L_Hand, item = (geo, c, parent, x, y, z) => { const m = new THREE.Mesh(geo, ghost || lam(c)); m.position.set(x, y, z); m.visible = false; m.castShadow = !ghost; parent.add(m); return m; };
    const items = { box: item(new THREE.BoxGeometry(.5, .36, .36), '#b48a58', root, 0, 1.12, .42), bag: item(new THREE.BoxGeometry(.3, .34, .14).translate(.05, -.3, 0), '#b8231e', root, .26, .85, .05), cup: item(new THREE.CylinderGeometry(.04, .032, .11, 14), '#ece6d8', handL, .09, .02, .03), flowers: item(new THREE.ConeGeometry(.09, .3, 9).rotateX(Math.PI), '#d8506c', handL, .09, .05, .04) };
    for (const [w, h, d, y, z] of [[.502, .012, .07, .176, 0], [.07, .09, .362, .14, 0]]) { const t = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), ghost || lam('#d9c49a')); t.position.set(0, y, z); items.box.add(t); } // tape over the lid
    const mixer = new THREE.AnimationMixer(root), acts = {}; let current = null;
    const act = n => { const k = sx + NAMES[n], c = clips[k] || clips['m_' + NAMES[n]]; return c && (acts[n] || (acts[n] = mixer.clipAction(c))); };
    const bone = n => by[BONES[n] || n];
    const FT = ['Bip01_L_Foot', 'Bip01_R_Foot', 'Bip01_L_Toe0', 'Bip01_R_Toe0'].map(n => by[n]).filter(b => b), FB = FT.map(b => b.getWorldPosition(new THREE.Vector3()).y), _f = new THREE.Vector3(); // measured before scaling, in the bind pose
    const C = { real: true, lift: 0,
      feet(dt, run) { let m = 1e9; root.updateWorldMatrix(true, false); const iy = 1 / S; for (let i = 0; i < FT.length; i++) { FT[i].updateWorldMatrix(true, false); _f.setFromMatrixPosition(FT[i].matrixWorld); wrap.worldToLocal(_f); m = Math.min(m, (_f.y - root.position.y) * iy - FB[i]); } let w = -m * S; if (run) w = Math.max(0, w); C.lift += (Math.max(-.12, Math.min(.12, w)) - C.lift) * Math.min(1, dt * 14 || 1); return C.lift; }, group: wrap, root, mixer, look: o, head: by.Bip01_Head, handR, handL, skeleton, items, bone, walkV: clips[sx + 'walk'].v * S, runV: clips[sx + 'run'].v * S, height: av.h * S,
      aim(a, b2, dir, k = 1) { const b = bone(a), c = bone(b2); if (!b || !c) return; b.updateWorldMatrix(true, false); c.updateWorldMatrix(false, false);
        const bp = new THREE.Vector3().setFromMatrixPosition(b.matrixWorld), cur = new THREE.Vector3().setFromMatrixPosition(c.matrixWorld).sub(bp).normalize(), qd = new THREE.Quaternion().setFromUnitVectors(cur, dir.clone().normalize()); if (k < 1) qd.slerp(new THREE.Quaternion(), 1 - k);
        const bw = b.getWorldQuaternion(new THREE.Quaternion()), pw = b.parent.getWorldQuaternion(new THREE.Quaternion()); b.quaternion.copy(pw.invert().multiply(qd.multiply(bw))); b.updateWorldMatrix(false, true); },
      play(n, { fade = .25, timeScale = 1, once = false } = {}) { const a = act(n); if (!a) return; a.timeScale = timeScale; if (current === a) return; a.reset(); if (!/walk|run/.test(NAMES[n])) a.time = Math.random() * a.getClip().duration; a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat); a.enabled = true; a.setEffectiveWeight(1).play(); if (current) { if (/walk|run/.test(NAMES[n]) && /Walk|Run/.test(C.state)) a.time = current.time / current.getClip().duration * a.getClip().duration; current.crossFadeTo(a, fade, false); } current = a; C.state = n; },
      setSpeed(ts) { if (current) current.timeScale = ts; }, smile() { }, update(dt) { mixer.update(dt); } };
    C.play('Idle_A'); mixer.update(0); return C;
  }
  return { make, clips, ready: true, real: true, AV, texReady: ready };
}
