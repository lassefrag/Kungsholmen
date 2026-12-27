// Realistic people: Microsoft Rocketbox avatars (MIT licence) with their own motion-captured clips.
// Same interface as the old characters.js, so the rest of the game does not need to know.
export const MEN = ['Male_Adult_08', 'Male_Adult_07', 'Male_Adult_02', 'Male_Adult_10', 'Male_Adult_13', 'Male_Adult_05', 'Male_Adult_12', 'Male_Adult_03'];
export const WOMEN = ['Female_Adult_14', 'Female_Adult_13', 'Female_Adult_09', 'Female_Adult_05', 'Female_Adult_15', 'Female_Adult_01', 'Female_Adult_04'];
export async function initPeople(THREE, base) {
  const b64 = s => { const r = atob(s), a = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) a[i] = r.charCodeAt(i); return a.buffer; };
  const J = u => fetch(base + u).then(r => r.json()), TL = new THREE.TextureLoader();
  const tex = (u, srgb) => { const t = TL.load(base + u); t.flipY = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const names = [...MEN, ...WOMEN], [clipsJ, ...meshJ] = await Promise.all([J('clips.json'), ...names.map(n => J(n + '.json'))]);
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
  function make(o, opts = {}) {
    const av = AV[pickAvatar(o)], ghost = opts.ghost, sx = av.fem ? 'f_' : 'm_', root = new THREE.Group();
    const bones = av.bones.map(b => { const q = new THREE.Bone(); q.name = b.n; q.position.fromArray(b.t); q.quaternion.fromArray(b.q); return q; });
    av.bones.forEach((b, i) => (b.p >= 0 ? bones[b.p] : root).add(bones[i])); const by = Object.fromEntries(bones.map(b => [b.name, b]));
    const body = new THREE.SkinnedMesh(av.g, ghost ? [ghost, ghost, ghost] : av.mats); root.add(body); root.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(bones); body.bind(skeleton, new THREE.Matrix4()); body.castShadow = !ghost; body.receiveShadow = !ghost; body.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.4);
    const wrap = new THREE.Group(); wrap.add(root); const S = (opts.scale || 1) * (.97 + (made++ * 37 % 7) / 100); root.scale.setScalar(S);
    const handR = by.Bip01_R_Hand, handL = by.Bip01_L_Hand, item = (geo, c, parent, x, y, z) => { const m = new THREE.Mesh(geo, ghost || lam(c)); m.position.set(x, y, z); m.visible = false; m.castShadow = !ghost; parent.add(m); return m; };
    const items = { box: item(new THREE.BoxGeometry(.5, .36, .36), '#b48a58', root, 0, 1.12, .42), bag: item(new THREE.BoxGeometry(.3, .34, .14).translate(.05, -.3, 0), '#b8231e', root, .26, .85, .05), cup: item(new THREE.CylinderGeometry(.04, .032, .11, 14), '#ece6d8', handL, .09, .02, .03), flowers: item(new THREE.ConeGeometry(.09, .3, 9).rotateX(Math.PI), '#d8506c', handL, .09, .05, .04) };
    const mixer = new THREE.AnimationMixer(root), acts = {}; let current = null;
    const act = n => { const k = sx + NAMES[n], c = clips[k] || clips['m_' + NAMES[n]]; return c && (acts[n] || (acts[n] = mixer.clipAction(c))); };
    const bone = n => by[BONES[n] || n];
    const C = { real: true, group: wrap, root, mixer, look: o, head: by.Bip01_Head, handR, handL, skeleton, items, bone, walkV: clips[sx + 'walk'].v * S, runV: clips[sx + 'run'].v * S, height: av.h * S,
      aim(a, b2, dir, k = 1) { const b = bone(a), c = bone(b2); if (!b || !c) return; b.updateWorldMatrix(true, false); c.updateWorldMatrix(false, false);
        const bp = new THREE.Vector3().setFromMatrixPosition(b.matrixWorld), cur = new THREE.Vector3().setFromMatrixPosition(c.matrixWorld).sub(bp).normalize(), qd = new THREE.Quaternion().setFromUnitVectors(cur, dir.clone().normalize()); if (k < 1) qd.slerp(new THREE.Quaternion(), 1 - k);
        const bw = b.getWorldQuaternion(new THREE.Quaternion()), pw = b.parent.getWorldQuaternion(new THREE.Quaternion()); b.quaternion.copy(pw.invert().multiply(qd.multiply(bw))); b.updateWorldMatrix(false, true); },
      play(n, { fade = .25, timeScale = 1, once = false } = {}) { const a = act(n); if (!a) return; a.timeScale = timeScale; if (current === a) return; a.reset(); if (!/walk|run/.test(NAMES[n])) a.time = Math.random() * a.getClip().duration; a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat); a.enabled = true; a.setEffectiveWeight(1).play(); if (current) { if (/walk|run/.test(NAMES[n]) && /Walk|Run/.test(C.state)) a.time = current.time / current.getClip().duration * a.getClip().duration; current.crossFadeTo(a, fade, false); } current = a; C.state = n; },
      setSpeed(ts) { if (current) current.timeScale = ts; }, smile() { }, update(dt) { mixer.update(dt); } };
    C.play('Idle_A'); mixer.update(0); return C;
  }
  return { make, clips, ready: true, real: true, AV };
}
