// Characters: chibi people on KayKit's CC0 "Rig_Medium" skeleton, animated with KayKit's CC0 clips.
// The body (hoodie, trousers, sneakers) is generated here and skinned by copying weights from KayKit's
// CC0 mannequin; the head, face, hair and hats are our own and ride on the head bone.
export async function initCharacters(THREE, GLTFLoader, SkeletonUtils, base, mergeGeometries) {
  const loader = new GLTFLoader(), load = u => new Promise((a, b) => loader.load(base + u, a, null, b));
  const [man, mb, gen, sim] = await Promise.all(['Mannequin_Medium.gltf.json', 'Rig_Medium_MovementBasic.gltf.json', 'Rig_Medium_General.gltf.json', 'Rig_Medium_Simulation.gltf.json'].map(load));
  const clips = {};
  for (const a of [...mb.animations, ...gen.animations, ...sim.animations]) {
    a.tracks = a.tracks.filter(t => !/handslot/.test(t.name) && !(/^root\./.test(t.name) && t.name.endsWith('.position')));
    // keep the hips in place horizontally (walking happens in the game, not in the clip)
    for (const t of a.tracks) if (t.name === 'hips.position') for (let i = 0; i < t.values.length; i += 3) { t.values[i] = 0; t.values[i + 2] = 0; }
    clips[a.name] = a;
  }
  // ---------- skin weight donor: every mannequin vertex in bind pose with its joints and weights
  let donorSkeleton = null; const donor = [];
  man.scene.updateMatrixWorld(true);
  man.scene.traverse(m => {
    if (!m.isSkinnedMesh) return; donorSkeleton = donorSkeleton || m.skeleton;
    const p = m.geometry.attributes.position, si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight, v = new THREE.Vector3();
    const map = m.skeleton.bones.map(b => donorSkeleton.bones.indexOf(b));
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.bindMatrix); donor.push([v.x, v.y, v.z, [0, 1, 2, 3].map(k => map[si.getComponent(i, k)]), [0, 1, 2, 3].map(k => sw.getComponent(i, k))]); }
  });
  const boneIndex = name => donorSkeleton.bones.findIndex(b => b.name === name);
  const dgrid = new Map(), DC = .08, dk = (x, y, z) => `${Math.floor(x / DC)},${Math.floor(y / DC)},${Math.floor(z / DC)}`;
  donor.forEach(d => { const k = dk(d[0], d[1], d[2]); (dgrid.get(k) || dgrid.set(k, []).get(k)).push(d); });
  const nearestDonor = (x, y, z) => { let best = null, bd = 1e9; for (let r = 1; r < 6 && !best; r++) { const cx = Math.floor(x / DC), cy = Math.floor(y / DC), cz = Math.floor(z / DC); for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) { const a = dgrid.get(`${cx + i},${cy + j},${cz + k}`); if (a) for (const d of a) { const q = (d[0] - x) ** 2 + (d[1] - y) ** 2 + (d[2] - z) ** 2; if (q < bd) { bd = q; best = d; } } } } return best; };

  // ---------- body geometry in bind pose (T-pose), one group per material slot
  // slots: 0 top (hoodie), 1 top dark (cuffs, hem, pocket), 2 trousers, 3 skin, 4 shoes, 5 soles, 6 strings
  const SLOTS = 7;
  function bodyGeometry(fem) {
    const parts = Array.from({ length: SLOTS }, () => []);
    const add = (g, slot, rigidBone) => { g = g.index ? g.toNonIndexed() : g; g.userData.rigid = rigidBone; parts[slot].push(g); };
    // torso: an elliptic loft from the crotch to the neck
    const prof = fem
      ? [[.33, .25, .17], [.42, .26, .17], [.53, .26, .17], [.62, .25, .165], [.78, .255, .17], [.95, .27, .18], [1.06, .275, .175], [1.15, .2, .14], [1.21, .1, .09]]
      : [[.33, .24, .16], [.42, .25, .165], [.53, .255, .17], [.62, .26, .17], [.78, .275, .18], [.95, .3, .19], [1.06, .305, .18], [1.15, .21, .145], [1.21, .1, .09]];
    const loft = (rows, seg) => { const pos = [], idx = []; rows.forEach(([y, a, b]) => { for (let s = 0; s <= seg; s++) { const t = s / seg * Math.PI * 2; pos.push(Math.sin(t) * a, y, Math.cos(t) * b); } }); for (let r = 0; r < rows.length - 1; r++) for (let s = 0; s < seg; s++) { const i = r * (seg + 1) + s, j = i + seg + 1; idx.push(i, j, i + 1, i + 1, j, j + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
    const split = (rows, y0, y1) => rows.filter(r => r[0] >= y0 - 1e-6 && r[0] <= y1 + 1e-6);
    add(loft(split(prof, .33, .53), 28), 2);
    add(loft([[.53, prof[2][1] + .012, prof[2][2] + .012], [.6, prof[3][1] + .012, prof[3][2] + .012]], 28), 1); // hoodie hem
    add(loft(split(prof, .62, 1.21), 28), 0);
    // hood bunched around the neck, kangaroo pocket, drawstrings
    add(new THREE.TorusGeometry(.17, .075, 10, 24).scale(1, 1.15, .7).rotateX(Math.PI / 2 - .35).translate(0, 1.2, -.06), 0);
    add(new THREE.BoxGeometry(.26, .14, .012).translate(0, .7, (fem ? .172 : .181)), 1);
    for (const s of [-1, 1]) add(new THREE.CylinderGeometry(.01, .01, .2, 6).translate(s * .05, 1.07, .17), 6);
    // arms: sleeves from shoulder to wrist, cuffs, round hands
    for (const s of [-1, 1]) {
      add(new THREE.CylinderGeometry(.08, fem ? .088 : .095, .5, 16, 6, true).rotateZ(-s * Math.PI / 2).translate(s * .44, 1.107, 0), 0);
      add(new THREE.SphereGeometry(fem ? .088 : .095, 14, 10).translate(s * .19, 1.107, 0), 0);
      add(new THREE.CylinderGeometry(.086, .086, .05, 16, 1, false).rotateZ(-s * Math.PI / 2).translate(s * .71, 1.107, 0), 1);
      add(new THREE.SphereGeometry(.082, 14, 10).scale(1.15, .9, 1).translate(s * .8, 1.107, 0), 3);
      add(new THREE.SphereGeometry(.035, 8, 6).translate(s * .77, 1.11, .065), 3);
      // legs, shoes
      add(new THREE.CylinderGeometry(fem ? .1 : .108, fem ? .112 : .12, .44, 16, 6, true).translate(s * .171, .35, 0), 2);
      add(new THREE.CylinderGeometry(.09, fem ? .1 : .108, .06, 16, 1, true).translate(s * .171, .14, 0), 2);
      add(new THREE.SphereGeometry(fem ? .125 : .13, 16, 12).scale(1, 1.1, 1).translate(s * .15, .52, 0), 2); // hip, so the trousers hold together when running
      add(new THREE.SphereGeometry(.1, 16, 10).scale(1, .75, 1.65).translate(s * .171, .085, .045), 4);
      add(new THREE.CylinderGeometry(.105, .105, .03, 16).scale(1, 1, 1.62).translate(s * .171, .018, .045), 5);
    }
    // merge into one geometry with groups and copied skin weights
    const pos = [], nor = [], si = [], sw = [], groups = []; let start = 0;
    for (let slot = 0; slot < SLOTS; slot++) {
      let n = 0;
      for (const g of parts[slot]) {
        const p = g.attributes.position, nn = g.attributes.normal || (g.computeVertexNormals(), g.attributes.normal);
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i), y = p.getY(i), z = p.getZ(i); pos.push(x, y, z); nor.push(nn.getX(i), nn.getY(i), nn.getZ(i));
          const d = nearestDonor(x, y, z); si.push(...d[3]); sw.push(...d[4]); n++;
        }
      }
      groups.push([start, n, slot]); start += n;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    const slot = new Uint8Array(pos.length / 3); for (const [s, c, m] of groups) slot.fill(m, s, s + c);
    g.userData.slot = slot;
    g.computeBoundingSphere(); g.boundingSphere.radius = 2.5;
    return g;
  }
  const BODY = { 0: bodyGeometry(false), 1: bodyGeometry(true) };

  // ---------- head: face drawn on a texture, ears and nose in 3D; hair and hats with "under a hat" versions
  const R = .48, HC = .43; // head radius and centre above the head bone
  const faceCache = new Map();
  function faceTex(o, closed) {
    const key = [o.skin, o.hair, o.beard, o.fem, closed, o.smile].join('|'); if (faceCache.has(key)) return faceCache.get(key);
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d');
    x.fillStyle = o.skin; x.fillRect(0, 0, 1024, 512);
    const fx = 256, fy = 268; // front of a three.js sphere is u = .25
    const hair = new THREE.Color(o.hair), brow = '#' + hair.clone().multiplyScalar(.62).getHexString();
    if (o.beard) { // stubble: soft dots along the jaw and chin, under the mouth
      const bc = hair.clone().lerp(new THREE.Color(o.skin), .3); x.fillStyle = `rgba(${Math.round(bc.r * 255)},${Math.round(bc.g * 255)},${Math.round(bc.b * 255)},.42)`;
      x.beginPath(); x.moveTo(fx - 118, fy + 20); x.quadraticCurveTo(fx - 110, fy + 140, fx, fy + 146); x.quadraticCurveTo(fx + 110, fy + 140, fx + 118, fy + 20); x.lineTo(fx + 98, fy + 22); x.quadraticCurveTo(fx + 78, fy + 92, fx, fy + 90); x.quadraticCurveTo(fx - 78, fy + 92, fx - 98, fy + 22); x.closePath(); x.fill();
      x.beginPath(); x.ellipse(fx, fy + 108, 34, 22, 0, 0, 7); x.fill();
      x.beginPath(); x.ellipse(fx, fy + 50, 40, 9, 0, Math.PI, 0); x.fill();
    }
    // eyes: tall dark ovals with a light dot, or closed lines when blinking
    for (const s of [-1, 1]) {
      const ex = fx + s * 62, ey = fy - 6;
      if (closed) { x.strokeStyle = '#1d1f24'; x.lineWidth = 7; x.lineCap = 'round'; x.beginPath(); x.moveTo(ex - 15, ey + 4); x.quadraticCurveTo(ex, ey + 12, ex + 15, ey + 4); x.stroke(); }
      else { x.fillStyle = '#1d1f24'; x.beginPath(); x.ellipse(ex, ey, 17, 23, 0, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(ex + 6, ey - 9, 6, 0, 7); x.fill(); }
      if (o.fem) { x.strokeStyle = '#1d1f24'; x.lineWidth = 4; x.beginPath(); x.moveTo(ex + s * 14, ey - 18); x.lineTo(ex + s * 24, ey - 26); x.stroke(); }
      x.strokeStyle = brow; x.lineWidth = o.fem ? 8 : 12; x.lineCap = 'round'; x.beginPath(); x.moveTo(ex - 22, ey - 50 + (s < 0 ? 4 : 0)); x.quadraticCurveTo(ex, ey - 60, ex + 22, ey - 50 + (s > 0 ? 4 : 0)); x.stroke();
    }
    if (!o.beard) { x.fillStyle = 'rgba(240,140,130,.35)'; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(fx + s * 95, fy + 36, 26, 16, 0, 0, 7); x.fill(); } }
    // mouth
    x.strokeStyle = '#7a3029'; x.lineWidth = 7; x.lineCap = 'round'; x.beginPath();
    if (o.smile) { x.fillStyle = '#7a3029'; x.moveTo(fx - 30, fy + 58); x.quadraticCurveTo(fx, fy + 98, fx + 30, fy + 58); x.closePath(); x.fill(); }
    else { x.moveTo(fx - 22, fy + 62); x.quadraticCurveTo(fx, fy + 78, fx + 22, fy + 62); x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; faceCache.set(key, t); return t;
  }
  const geoCache = new Map(), cg = (k, f) => geoCache.get(k) || geoCache.set(k, f()).get(k);
  const HEAD_G = () => cg('head', () => new THREE.SphereGeometry(R, 40, 28).scale(1.07, .97, 1));
  // hair pieces: [geometry, keepUnderHat]
  function hairPieces(style) {
    const P = [];
    const cap = (th, tilt, s = 1.055) => new THREE.SphereGeometry(R * s, 40, 18, 0, Math.PI * 2, 0, th).rotateX(tilt).scale(1.07, 1, 1);
    const tuft = (x, y, z, rx, ry, rz, sx, sy, sz) => { const g = new THREE.SphereGeometry(R * .45, 18, 12).scale(sx, sy, sz); g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); return g.translate(x * R, y * R, z * R); };
    const back = cap(Math.PI * .66, -1.15, 1.05); P.push([back, true]);
    if (style === 0) { // swept quiff like the reference
      P.push([cap(Math.PI * .42, -.25), false]);
      P.push([tuft(-.45, .8, .42, -.75, .2, .55, .9, .42, 1.25), false], [tuft(-.05, .92, .45, -.8, .1, .25, 1, .48, 1.3), false], [tuft(.38, .86, .38, -.75, -.1, -.2, .95, .46, 1.2), false], [tuft(.72, .62, .28, -.5, -.3, -.6, .6, .42, 1.0), false], [tuft(-.78, .58, .2, -.4, .3, .85, .55, .4, .9), false], [tuft(0, .78, -.35, .6, 0, 0, 1.6, .5, 1.1), false]);
      for (const s of [-1, 1]) P.push([tuft(s * .98, .22, .05, 0, 0, s * .2, .32, .55, .7), true]);
    } else if (style === 1) { // curls
      P.push([cap(Math.PI * .45, -.2, 1.06), false]);
      for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, rr = .82; P.push([new THREE.SphereGeometry(R * .28, 12, 10).translate(Math.cos(a) * R * rr, R * (.5 + .12 * Math.sin(i * 2.3)), Math.sin(a) * R * rr - R * .05), false]); }
      for (let i = 0; i < 9; i++) { const a = Math.PI * (1.15 + i / 8 * .7); P.push([new THREE.SphereGeometry(R * .22, 10, 8).translate(Math.cos(a) * R * .92, -R * .02, Math.sin(a) * R * .92), true]); }
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; P.push([new THREE.SphereGeometry(R * .3, 12, 10).translate(Math.cos(a) * R * .4, R * .9, Math.sin(a) * R * .4 - R * .05), false]); }
    } else if (style === 2) { // long
      P.push([cap(Math.PI * .48, -.2, 1.06), false]);
      P.push([tuft(-.3, .84, .45, -.7, .2, .5, 1, .4, 1.2), false], [tuft(.3, .84, .45, -.7, -.2, -.5, 1, .4, 1.2), false]);
      P.push([new THREE.CapsuleGeometry(R * .78, R * .9, 6, 20).scale(1.12, 1, .5).translate(0, -R * .55, -R * .62), true]);
      for (const s of [-1, 1]) P.push([new THREE.CapsuleGeometry(R * .24, R * .85, 4, 12).translate(s * R * .98, -R * .4, -R * .12), true]);
    } else if (style === 3) { // ponytail
      P.push([cap(Math.PI * .5, -.2, 1.06), false]);
      P.push([tuft(0, .86, .45, -.8, 0, 0, 1.25, .4, 1.2), false]);
      P.push([new THREE.SphereGeometry(R * .26, 12, 10).translate(0, R * .4, -R * 1.02), true], [new THREE.CapsuleGeometry(R * .22, R * .95, 4, 12).rotateX(.4).translate(0, -R * .2, -R * 1.2), true]);
    } else { // bob
      P.push([cap(Math.PI * .52, -.15, 1.07), false]);
      P.push([tuft(-.35, .82, .5, -.8, .2, .6, 1.05, .42, 1.2), false], [tuft(.35, .82, .5, -.8, -.2, -.6, 1.05, .42, 1.2), false]);
      for (const s of [-1, 1]) P.push([new THREE.CapsuleGeometry(R * .34, R * .5, 4, 12).translate(s * R * .95, -R * .2, -R * .12), true]);
      P.push([new THREE.CapsuleGeometry(R * .6, R * .3, 4, 16).scale(1.5, 1, .6).translate(0, -R * .25, -R * .72), true]);
    }
    return P;
  }
  function hatPieces(kind, colour) {
    if (kind === 1) return [[new THREE.SphereGeometry(R * 1.13, 36, 16, 0, Math.PI * 2, 0, Math.PI * .52).scale(1.07, 1.05, 1).translate(0, R * .02, 0), colour], [new THREE.CylinderGeometry(R * 1.16, R * 1.16, R * .2, 36, 1, true).scale(1.07, 1, 1).translate(0, R * .02, 0), colour, .85], [new THREE.SphereGeometry(R * .22, 14, 10).translate(0, R * 1.2, 0), '#fbf6ea']];
    if (kind === 2) return [[new THREE.SphereGeometry(R * 1.12, 36, 16, 0, Math.PI * 2, 0, Math.PI * .5).scale(1.07, .95, 1).translate(0, R * .05, 0), colour], [new THREE.CylinderGeometry(R * .9, R * .9, R * .05, 24, 1, false, -Math.PI / 2, Math.PI).scale(1, 1, 1.6).translate(0, R * .12, R * .75), colour, .85], [new THREE.SphereGeometry(R * .08, 8, 6).translate(0, R * 1.1, 0), colour, .85]];
    if (kind === 3) return [[new THREE.CylinderGeometry(R * 1.0, R * 1.12, R * .62, 36).scale(1.07, 1, 1).translate(0, R * .55, 0), colour], [new THREE.CylinderGeometry(R * 1.42, R * 1.38, R * .06, 36).translate(0, R * .26, 0), colour, .9]];
    return [];
  }
  const LAMB = new Map(), lam = (c, extra) => { const k = c + (extra || ''); return LAMB.get(k) || LAMB.set(k, new THREE.MeshLambertMaterial({ color: c })).get(k); };

  // ---------- a character
  // look: { fem, beard, hair (style 0-4), hairColour, hat (0 none, 1 beanie, 2 cap, 3 bucket), top, trousers, shoes, skin }
  function make(look, opts = {}) {
    const o = { fem: false, beard: false, hair: 0, hairColour: '#8a5a34', hat: 0, hatColour: '#e3a63b', top: '#25282d', trousers: '#c9ab80', shoes: '#f4f4f2', skin: '#f3c7a2', ...look };
    const root = SkeletonUtils.clone(man.scene);
    let skinned = [];
    root.traverse(m => { if (m.isSkinnedMesh) skinned.push(m); });
    const skeleton = skinned[0].skeleton;
    for (const m of skinned) m.parent.remove(m);
    const ghost = opts.ghost;
    const dark = new THREE.Color(o.top).multiplyScalar(.8).getStyle();
    const pal = [o.top, dark, o.trousers, o.skin, o.shoes, '#c4c8cc', o.top === '#efe9dc' ? '#c9b48a' : '#f2f2ee'].map(c => new THREE.Color(c));
    const bg = BODY[o.fem ? 1 : 0].clone(), sl = BODY[o.fem ? 1 : 0].userData.slot, cols = new Float32Array(sl.length * 3);
    for (let i = 0; i < sl.length; i++) { const c = pal[sl[i]]; cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
    bg.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const body = new THREE.SkinnedMesh(bg, ghost || new THREE.MeshLambertMaterial({ vertexColors: true }));
    body.bind(skeleton, new THREE.Matrix4()); body.castShadow = !ghost; body.frustumCulled = false;
    root.add(body);
    const headBone = root.getObjectByName('head');
    const head = new THREE.Group(); head.position.y = HC; headBone.add(head);
    const faceOpen = ghost ? null : faceTex(o, false), faceShut = ghost ? null : faceTex(o, true);
    const faceMat = ghost || new THREE.MeshLambertMaterial({ map: faceOpen });
    const hm = new THREE.Mesh(HEAD_G(), faceMat); hm.castShadow = !ghost; head.add(hm);
    const skinM = ghost || lam(o.skin);
    const skinBits = cg('skinbits', () => mergeGeometries([new THREE.SphereGeometry(R * .2, 14, 10).scale(.5, 1, .8).translate(-R * 1.05, -R * .05, 0), new THREE.SphereGeometry(R * .2, 14, 10).scale(.5, 1, .8).translate(R * 1.05, -R * .05, 0), new THREE.SphereGeometry(R * .1, 12, 8).scale(1.1, .85, .9).translate(0, -R * .12, R * .97)]));
    head.add(new THREE.Mesh(skinBits, skinM));
    const hp = hairPieces(o.hair).filter(([g, under]) => !o.hat || under).map(([g]) => g.index ? g.toNonIndexed() : g);
    if (hp.length) { const m = new THREE.Mesh(cg('hair' + o.hair + (o.hat ? 'h' : ''), () => mergeGeometries(hp.map(g => { const q = g.clone(); q.deleteAttribute('uv'); return q; }))), ghost || lam(o.hairColour)); m.castShadow = !ghost; head.add(m); }
    for (const [g, c, k] of hatPieces(o.hat, o.hatColour)) { const m = new THREE.Mesh(g, ghost || lam(k ? new THREE.Color(c).multiplyScalar(k).getStyle() : c)); m.castShadow = !ghost; head.add(m); }
    const neck = new THREE.Mesh(cg('neck', () => new THREE.CylinderGeometry(.09, .1, .14, 12)), skinM); neck.position.y = -.02; headBone.add(neck);
    // things to hold
    const handR = root.getObjectByName('handr'), handL = root.getObjectByName('handl');
    const holder = { };
    // things to carry: a moving box in both arms, a bag in the right hand, coffee or flowers in the left
    const item = (geo, colour, parent, x, y, z) => { const m = new THREE.Mesh(geo, ghost || lam(colour)); m.position.set(x, y, z); m.visible = false; m.castShadow = !ghost; parent.add(m); return m; };
    const chest = root.getObjectByName('chest');
    const items = {
      box: item(cg('box', () => new THREE.BoxGeometry(.75, .55, .55)), '#c79a63', root, 0, 1.05, .52),
      bag: item(cg('bag', () => mergeGeometries([new THREE.BoxGeometry(.34, .36, .18).translate(0, -.24, 0), new THREE.TorusGeometry(.09, .015, 6, 12, Math.PI).translate(0, -.05, 0)])), '#e3000b', handR, 0, 0, 0),
      cup: item(cg('cup', () => new THREE.CylinderGeometry(.065, .05, .17, 12).translate(0, .02, .03)), '#f4efe3', handL, 0, 0, 0),
      flowers: item(cg('flowers', () => mergeGeometries([new THREE.ConeGeometry(.12, .36, 10).rotateX(Math.PI).translate(0, .1, .03), ...[0, 1, 2, 3, 4].map(i => new THREE.SphereGeometry(.06, 8, 6).translate(Math.cos(i * 1.3) * .07, .3, .03 + Math.sin(i * 1.3) * .07))])), '#e85d75', handL, 0, 0, 0),
    };
    if (!ghost) items.box.add(new THREE.Mesh(cg('tape', () => new THREE.BoxGeometry(.77, .06, .14).translate(0, .25, 0)), lam('#e8d9b8')));
    const S = opts.scale || .86;
    const wrap = new THREE.Group(); wrap.add(root); root.scale.setScalar(S);
    const mixer = new THREE.AnimationMixer(root);
    const actions = {}; let current = null;
    const act = n => actions[n] || (clips[n] && (actions[n] = mixer.clipAction(clips[n])));
    let blinkT = 1 + Math.random() * 3;
    const C = {
      group: wrap, root, mixer, look: o, head, handR, handL, skeleton, items, bone: n => root.getObjectByName(n),
      // point a bone so that its child lies in a world direction (used for carrying, handlebars and pedalling)
      aim(boneName, childName, dir, k = 1) {
        const b = root.getObjectByName(boneName), c = root.getObjectByName(childName); if (!b || !c) return;
        b.updateWorldMatrix(true, false); c.updateWorldMatrix(false, false);
        const bp = new THREE.Vector3().setFromMatrixPosition(b.matrixWorld), cp = new THREE.Vector3().setFromMatrixPosition(c.matrixWorld);
        const cur = cp.sub(bp).normalize(), want = dir.clone().normalize();
        const qd = new THREE.Quaternion().setFromUnitVectors(cur, want); if (k < 1) qd.slerp(new THREE.Quaternion(), 1 - k);
        const bw = new THREE.Quaternion(); b.getWorldQuaternion(bw);
        const pw = new THREE.Quaternion(); b.parent.getWorldQuaternion(pw);
        b.quaternion.copy(pw.invert().multiply(qd.multiply(bw)));
        b.updateWorldMatrix(false, true);
      },
      play(name, { fade = .2, timeScale = 1, once = false } = {}) {
        const a = act(name); if (!a) return;
        a.timeScale = timeScale;
        if (current === a) return;
        a.reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat); a.clampWhenFinished = once; a.enabled = true; a.setEffectiveWeight(1).play();
        if (current) current.crossFadeTo(a, fade, false);
        current = a; C.state = name;
      },
      setSpeed(ts) { if (current) current.timeScale = ts; },
      smile(on) { if (ghost) return; faceMat.map = faceTex({ ...o, smile: on }, false); faceOpen && (C._open = faceMat.map); },
      update(dt) {
        mixer.update(dt);
        if (!ghost) { blinkT -= dt; if (blinkT < 0) { faceMat.map = blinkT < -.12 ? (blinkT = 2 + Math.random() * 4, C._open || faceOpen) : faceShut; } }
      },
    };
    C.play('Idle_A');
    return C;
  }
  return { make, clips, R, ready: true };
}
