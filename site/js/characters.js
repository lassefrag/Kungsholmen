// Characters: chibi people on KayKit's CC0 "Rig_Medium" skeleton, animated with KayKit's CC0 clips.
// The body (hoodie, trousers, sneakers) is generated here and skinned by copying weights from KayKit's
// CC0 mannequin; the head, face, hair and hats are our own and ride on the head bone.
export async function initCharacters(THREE, GLTFLoader, SkeletonUtils, base, mergeGeometries) {
  // The artifact host blocks fetch() of data: URIs, which is how these .gltf files carry their binary buffer.
  // So read the JSON ourselves, decode the buffer and hand GLTFLoader a binary .glb built in memory.
  const loader = new GLTFLoader();
  const load = async u => {
    const j = await (await fetch(base + u)).json();
    const buf = j.buffers[0], b64 = buf.uri.slice(buf.uri.indexOf(',') + 1), raw = atob(b64), bin = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bin[i] = raw.charCodeAt(i);
    delete buf.uri; buf.byteLength = bin.length;
    // we only borrow skeletons, weights and clips: drop the mannequin's texture (its blob: fetch is blocked too)
    delete j.images; delete j.textures; delete j.samplers;
    for (const m of j.materials || []) if (m.pbrMetallicRoughness) delete m.pbrMetallicRoughness.baseColorTexture;
    const js = new TextEncoder().encode(JSON.stringify(j)), jl = (js.length + 3) & ~3, bl = (bin.length + 3) & ~3;
    const glb = new Uint8Array(12 + 8 + jl + 8 + bl), dv = new DataView(glb.buffer);
    dv.setUint32(0, 0x46546C67, true); dv.setUint32(4, 2, true); dv.setUint32(8, glb.length, true);
    dv.setUint32(12, jl, true); dv.setUint32(16, 0x4E4F534A, true); glb.set(js, 20); glb.fill(0x20, 20 + js.length, 20 + jl);
    dv.setUint32(20 + jl, bl, true); dv.setUint32(24 + jl, 0x004E4942, true); glb.set(bin, 28 + jl);
    return new Promise((a, b) => loader.parse(glb.buffer, '', a, b));
  };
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
  // ---------- hand-made skin weights by body region, so loose clothes bend as one piece instead of copying
  // whatever mannequin vertex happens to be nearest (that tore the hem and let the trousers poke through)
  const sm0 = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const BI = {}; for (const n of ['hips', 'spine', 'chest', 'head', 'upperleg.l', 'lowerleg.l', 'foot.l', 'upperleg.r', 'lowerleg.r', 'foot.r', 'upperarm.l', 'lowerarm.l', 'hand.l', 'upperarm.r', 'lowerarm.r', 'hand.r']) BI[n] = boneIndex(n.replace('.', '')); // three.js drops the dots from node names
  function rigWeights(rig, x, y, z) {
    const side = x >= 0 ? '.l' : '.r', ax = Math.abs(x), w = {};
    const put = (b, v) => { if (v > 1e-4) w[b] = (w[b] || 0) + v; };
    if (rig === 'top') { // hips -> spine -> chest up the body, a touch of the arm at the shoulder, a touch of the head at the collar
      const hipsW = sm0(.74, .58, y), chestW = sm0(.84, 1.0, y), headW = sm0(1.2, 1.32, y) * .2, armW = sm0(.24, .33, ax) * sm0(.98, 1.1, y) * .35;
      const rest = 1 - headW - armW; put('hips', rest * hipsW); put('chest', rest * chestW * (1 - hipsW)); put('spine', rest * Math.max(0, 1 - hipsW - chestW * (1 - hipsW))); put('head', headW); put('upperarm' + side, armW);
    } else if (rig === 'arm') { // chest at the shoulder, upper arm, lower arm past the elbow, hand at the end
      const chestW = sm0(.29, .19, ax) * .6, lowW = sm0(.41, .5, ax), handW = sm0(.7, .77, ax), r = 1 - chestW;
      put('chest', chestW); put('upperarm' + side, r * (1 - lowW)); put('lowerarm' + side, r * lowW * (1 - handW)); put('hand' + side, r * lowW * handW);
    } else if (rig === 'pants') { // the pelvis follows the hips; the legs blend from the hips into thigh and shin
      const legW = sm0(.54, .38, y) * sm0(.02, .1, ax), lowW = sm0(.34, .24, y);
      put('hips', 1 - legW); put('upperleg' + side, legW * (1 - lowW)); put('lowerleg' + side, legW * lowW);
    } else if (rig === 'foot') put('foot' + side, 1);
    const e = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4), tot = e.reduce((t, q) => t + q[1], 0) || 1;
    const idx = [0, 0, 0, 0], wt = [0, 0, 0, 0]; e.forEach(([b, v], i) => { idx[i] = BI[b]; wt[i] = v / tot; }); return [idx, wt];
  }
  // kind 0: hoodie, kind 1: quilted winter jacket with a stand-up collar and a zip
  function bodyGeometry(fem, kind = 0) {
    const parts = Array.from({ length: SLOTS }, () => []);
    const add = (g, slot, donor) => { g = g.index ? g.toNonIndexed() : g; g.userData.donor = donor; parts[slot].push(g); };
    // the top and its details take their skin weights from the body's core, not from the thighs, so the hem doesn't tear when the legs swing
    const core = (x, y, z) => [x * .35, Math.min(.64, Math.max(.56, y)), z * .35], topW = (x, y, z) => y < .7 ? core(x, y, z) : [x * .97, y, z * .9]; // the lower top follows the pelvis, not the thighs or the chest
    // torso: an elliptic loft from the crotch to the neck
    const prof = fem
      ? [[.33, .25, .17], [.42, .26, .17], [.53, .26, .17], [.62, .25, .165], [.78, .255, .17], [.95, .27, .18], [1.06, .275, .175], [1.15, .2, .14], [1.21, .1, .09]]
      : [[.33, .24, .16], [.42, .25, .165], [.53, .255, .17], [.62, .26, .17], [.78, .275, .18], [.95, .3, .19], [1.06, .305, .18], [1.15, .21, .145], [1.21, .1, .09]];
    const loft = (rows, seg) => { const pos = [], idx = []; rows.forEach(([y, a, b]) => { for (let s = 0; s <= seg; s++) { const t = s / seg * Math.PI * 2; pos.push(Math.sin(t) * a, y, Math.cos(t) * b); } }); for (let r = 0; r < rows.length - 1; r++) for (let s = 0; s < seg; s++) { const i = r * (seg + 1) + s, j = i + seg + 1; idx.push(i, i + 1, j, i + 1, j + 1, j); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
    const at = y => { for (let i = 1; i < prof.length; i++) if (y <= prof[i][0]) { const a = prof[i - 1], b = prof[i], f = (y - a[0]) / (b[0] - a[0]); return [y, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; } return prof.at(-1); };
    const grow = (r, d, dz = d) => [r[0], r[1] + d, r[2] + dz];
    // trousers: one pelvis piece, closed underneath, wide enough that the tops of the legs stay inside it when they swing
    const PW = fem ? .272 : .285, PD = fem ? .185 : .195;
    add(loft([[.3, PW * .96, PD * .94], [.36, PW, PD], [.47, PW, PD], [.6, PW - .01, PD - .005], [.66, at(.66)[1] - .01, at(.66)[2] - .01]], 48), 2, 'pants');
    add(new THREE.SphereGeometry(1, 48, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(PW * .96, .004, PD * .94).translate(0, .3, 0), 2, 'pants');
    // the top hangs over the waistband: a ribbed band at the bottom, the body, and a rolled hood or a stand-up collar at the neck
    const puff = kind === 1 ? .03 : 0, hem = kind === 1 ? .44 : .5;
    const tr = y => { const r = at(y); return [y, Math.max(r[1], PW - .01) + .028 + puff, Math.max(r[2], PD - .005) + .026 + puff * .8]; };
    const neck = kind === 0
      ? [[1.13, .27, .215], [1.19, .215, .185], [1.235, .165, .145], [1.245, .13, .115], [1.225, .115, .1]] // hood rolled round the neck
      : [[1.13, .25 + puff * .6, .2 + puff * .5], [1.2, .17, .15], [1.3, .155, .14], [1.31, .135, .12]]; // stand-up collar
    const body = [tr(hem + .035), tr(.6), ...prof.filter(r => r[0] > .62 && r[0] < 1.1).map(r => grow(r, .012 + puff, .012 + puff * .8)), ...neck];
    add(loft(body, 48), 0, 'top');
    const bodyAt = y => { for (let i = 1; i < body.length; i++) if (y <= body[i][0]) { const a = body[i - 1], b = body[i], f = (y - a[0]) / (b[0] - a[0] || 1); return [y, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; } return body.at(-1); }; // the outside of the top at a height
    const b0 = tr(hem);
    add(loft([[hem, b0[1] - .002, b0[2] - .002], [hem + .012, b0[1] + .01, b0[2] + .01], [hem + .05, b0[1] + .01, b0[2] + .01], [hem + .064, b0[1] - .004, b0[2] - .004]], 48), 1, 'top'); // ribbed band
    add(loft([[hem + .002, b0[1] - .004, b0[2] - .004], [hem + .02, PW - .012, PD - .008]], 48), 1, 'top'); // underside, turning in to the waist
    if (kind === 0) {
      // kangaroo pocket: a patch that follows the curve of the front; drawstrings on the chest
      const arc = (rows, a0, a1, seg) => { const pos = [], idx = []; rows.forEach(([y, a, b]) => { for (let k = 0; k <= seg; k++) { const t = a0 + (a1 - a0) * k / seg; pos.push(Math.sin(t) * a, y, Math.cos(t) * b); } }); for (let r = 0; r < rows.length - 1; r++) for (let k = 0; k < seg; k++) { const i = r * (seg + 1) + k, j = i + seg + 1; idx.push(i, i + 1, j, i + 1, j + 1, j); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
      const pk = y => { const r = tr(y); return [y, r[1] + .008, r[2] + .008]; };
      add(arc([pk(.6), pk(.67), pk(.74)], -.6, .6, 16), 1, 'top');
      for (const sx of [-1, 1]) { const g = new THREE.CylinderGeometry(.011, .011, .17, 8).translate(sx * .05, 1.03, 0); const p = g.attributes.position; for (let q = 0; q < p.count; q++) p.setZ(q, p.getZ(q) + at(p.getY(q))[2] + .016); add(g, 6, 'top'); }
    } else {
      // zip in short pieces that bend with the body; two quilting seams
      for (let y = hem + .04; y < 1.28; y += .05) { const r = bodyAt(y + .025); add(new THREE.BoxGeometry(.02, .052, .012).translate(0, y + .025, r[2] + .004), 6, 'top'); }
      for (const y of [.66, .82]) { const r = bodyAt(y); add(loft([[y - .007, r[1] + .005, r[2] + .005], [y + .007, r[1] + .005, r[2] + .005]], 48), 1, 'top'); }
    }
    // arms: sleeves from shoulder to wrist, cuffs, round hands
    const sl = kind === 1 ? .012 : 0;
    for (const s of [-1, 1]) {
      add(new THREE.CylinderGeometry(.08 + sl, (fem ? .088 : .095) + sl, .5, 24, 6, true).rotateZ(-s * Math.PI / 2).translate(s * .44, 1.107, 0), 0, 'arm');
      add(new THREE.SphereGeometry((fem ? .088 : .095) + sl, 14, 10).translate(s * .19, 1.107, 0), 0, 'arm');
      add(new THREE.CylinderGeometry(.086 + sl, .086 + sl, .05, 16, 1, false).rotateZ(-s * Math.PI / 2).translate(s * .71, 1.107, 0), 1, 'arm');
      add(new THREE.SphereGeometry(.082, 14, 10).scale(1.15, .9, 1).translate(s * .8, 1.107, 0), 3, 'arm');
      add(new THREE.SphereGeometry(.035, 8, 6).translate(s * .77, 1.11, .065), 3, 'arm');
      // legs, shoes
      add(new THREE.CylinderGeometry(fem ? .1 : .108, fem ? .11 : .118, .46, 24, 6, true).translate(s * .155, .37, 0), 2, 'pants');
      add(new THREE.CylinderGeometry(.09, fem ? .1 : .108, .06, 24, 1, true).translate(s * .155, .14, 0), 2, 'pants');
      add(new THREE.SphereGeometry(.1, 20, 12).scale(1, .75, 1.65).translate(s * .155, .085, .045), 4, 'foot');
      add(new THREE.CylinderGeometry(.105, .105, .03, 24).scale(1, 1, 1.62).translate(s * .155, .018, .045), 5, 'foot');
    }
    // merge into one geometry with groups and copied skin weights
    const pos = [], nor = [], si = [], sw = [], groups = []; let start = 0;
    for (let slot = 0; slot < SLOTS; slot++) {
      let n = 0;
      for (const g of parts[slot]) {
        const p = g.attributes.position, nn = g.attributes.normal || (g.computeVertexNormals(), g.attributes.normal);
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i), y = p.getY(i), z = p.getZ(i); pos.push(x, y, z); nor.push(nn.getX(i), nn.getY(i), nn.getZ(i));
          if (typeof g.userData.donor === 'string') { const [a, b] = rigWeights(g.userData.donor, x, y, z); si.push(...a); sw.push(...b); n++; continue; }
          const q = g.userData.donor ? g.userData.donor(x, y, z) : [x, y, z]; const d = nearestDonor(q[0], q[1], q[2]); si.push(...d[3]); sw.push(...d[4]); n++;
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
  const BODY = { 0: bodyGeometry(false), 1: bodyGeometry(true), 2: bodyGeometry(false, 1), 3: bodyGeometry(true, 1) };

  // ---------- head: face drawn on a texture, ears and nose in 3D; hair and hats with "under a hat" versions
  const R = .48, HC = .43; // head radius and centre above the head bone
  const faceCache = new Map();
  // flat cartoon face in the style Lars sent: solid black oval eyes, thick brows, a small smile, a stubble beard as a darker shape
  function faceTex(o, closed) {
    const key = [o.skin, o.hairColour, o.beard, o.fem, closed, o.smile].join('|'); if (faceCache.has(key)) return faceCache.get(key);
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d');
    x.fillStyle = o.skin; x.fillRect(0, 0, 1024, 512);
    const fx = 256, fy = 262; // front of a three.js sphere is u = .25
    const hair = new THREE.Color(o.hairColour || '#8a5a34'), skin = new THREE.Color(o.skin);
    const rgba = (c, a) => `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${a})`;
    if (o.beard) { // short beard: a band along the jaw that widens at the chin, plus a moustache; flat and a bit see-through like stubble
      const bc = hair.clone().lerp(skin, .6); x.fillStyle = rgba(bc, .62);
      // one shape: from the sideburns down the cheeks, up around the mouth corners, under the chin
      x.beginPath(); x.moveTo(fx - 182, fy - 14); x.lineTo(fx - 150, fy - 14);
      x.quadraticCurveTo(fx - 128, fy + 36, fx - 76, fy + 50); x.quadraticCurveTo(fx, fy + 30, fx + 76, fy + 50);
      x.quadraticCurveTo(fx + 128, fy + 36, fx + 150, fy - 14); x.lineTo(fx + 182, fy - 14);
      x.quadraticCurveTo(fx + 176, fy + 160, fx, fy + 184); x.quadraticCurveTo(fx - 176, fy + 160, fx - 182, fy - 14); x.closePath(); x.fill();
      x.fillStyle = o.skin; x.beginPath(); x.ellipse(fx, fy + 78, 30, 10, 0, 0, 7); x.fill(); // lips stay clear
    }
    for (const s of [-1, 1]) {
      const ex = fx + s * 66, ey = fy - 2;
      if (closed) { x.strokeStyle = '#17181c'; x.lineWidth = 8; x.lineCap = 'round'; x.beginPath(); x.moveTo(ex - 16, ey + 2); x.quadraticCurveTo(ex, ey + 10, ex + 16, ey + 2); x.stroke(); }
      else { x.fillStyle = '#17181c'; x.beginPath(); x.ellipse(ex, ey, 18, 27, 0, 0, 7); x.fill(); }
      // brows: thick, flat, slightly tilted, in a darker shade of the hair
      const bw = hair.clone().multiplyScalar(.6); x.fillStyle = rgba(bw, 1);
      x.save(); x.translate(ex + s * 2, ey - 56); x.rotate(s * -.08); x.beginPath(); x.roundRect(-30, -9, 60, o.fem ? 13 : 18, 9); x.fill(); x.restore();
      if (o.fem && !closed) { x.strokeStyle = '#17181c'; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.moveTo(ex + s * 15, ey - 20); x.lineTo(ex + s * 25, ey - 28); x.stroke(); }
    }
    if (o.fem) { x.fillStyle = 'rgba(235,120,110,.22)'; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(fx + s * 100, fy + 40, 22, 12, 0, 0, 7); x.fill(); } }
    // mouth: a small closed smile, a little wider when happy
    x.strokeStyle = '#6a3424'; x.lineWidth = 6; x.lineCap = 'round'; x.beginPath();
    const mw = o.smile ? 30 : 22; x.moveTo(fx - mw, fy + 70); x.quadraticCurveTo(fx, fy + (o.smile ? 92 : 84), fx + mw, fy + 70); x.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; faceCache.set(key, t); return t;
  }
  const geoCache = new Map(), cg = (k, f) => geoCache.get(k) || geoCache.set(k, f()).get(k);
  // head: a soft rounded box rather than a ball, so there are no puffy cheeks; the jaw narrows a little
  const sq = a => Math.sign(a) * Math.pow(Math.abs(a), .78);
  const deform = (n, out) => { // unit-sphere direction -> point on the rounded-box head
    let X = sq(n.x), Y = n.y, Z = sq(n.z);
    if (Y > 0) Y = Math.pow(Y, .9);
    const jaw = Y < 0 ? 1 - .13 * Math.pow(-Y, 1.4) : 1;
    X *= jaw * 1.1; Z *= (Z > 0 ? .9 : 1) * (Y < 0 ? 1 - .06 * -Y : 1); Y *= .98;
    return out.set(X * R, Y * R, Z * R);
  };
  const HEAD_G = () => cg('head', () => {
    const g = new THREE.SphereGeometry(R, 48, 32), p = g.attributes.position, v = new THREE.Vector3(), o = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).divideScalar(R); deform(v, o); p.setXYZ(i, o.x, o.y, o.z); }
    g.computeVertexNormals(); return g;
  });
  // hair: one smooth sculpted surface per style (no loose pieces), grown out of the head shape.
  // line(n): hairline height for a direction; thick(n): how far the hair stands out; shift/drop sweep it sideways or let it fall.
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const hl = (side, front, back) => n => n.z > 0 ? side + (front - side) * Math.min(1, n.z / .7) : side + (back - side) * Math.min(1, -n.z / .7);
  const QD = new THREE.Vector3(.12, .8, .58).normalize(), TOPD = new THREE.Vector3(0, .75, .66).normalize();
  const WAVE = n => Math.pow(Math.abs(Math.sin((n.x * 1.25 - n.z * .55 + .3) * 6.5)), .55); // rounded ridges, one per lock
  const STYLES = [
    { line: hl(.2, .47, -.45), band: .1, thick: n => { const q = sm(.38, .97, n.dot(QD)); return .05 + .03 * Math.max(0, n.y) + .5 * q + .12 * WAVE(n) * sm(.15, .7, q); }, shift: n => .2 * sm(.4, .97, n.dot(QD)), fwd: n => .12 * sm(.6, .98, n.dot(QD)), ridge: n => WAVE(n) * sm(.15, .7, sm(.38, .97, n.dot(QD))), ears: true }, // the swept quiff: soft rounded locks sweeping to one side
    { line: hl(.24, .6, -.42), band: .1, thick: n => .05 + .04 * Math.max(0, n.y) + .08 * sm(.5, 1, n.dot(TOPD)), ears: true }, // short and neat
    { line: hl(.02, .6, -.2), band: .1, thick: n => .08 + .05 * Math.max(0, n.y) + .06 * sm(.55, .95, n.dot(TOPD)), drop: n => Math.max(0, .3 - n.y) * 2.4 * (1 - Math.max(0, n.z) * 1.1) }, // long
    { line: hl(.2, .55, -.3), band: .09, thick: n => .06 + .04 * Math.max(0, n.y), ears: true, tail: true }, // ponytail
    { line: hl(.06, .56, -.25), band: .07, thick: n => .1 + .04 * Math.max(0, n.y), drop: n => Math.max(0, .22 - n.y) * 1.25 * (1 - Math.max(0, n.z) * 1.2) }, // bob
  ];
  function sculptHair(style, under, colour) {
    // a grid laid out from the hairline up to the crown, so the hairline edge is one clean smooth curve
    const cfg = STYLES[style] || STYLES[0], A = 96, S = 34, base = new THREE.Color(colour);
    const lineAt = phi => { const c = Math.cos(phi), sn = Math.abs(Math.sin(phi)); let t = cfg.line(new THREE.Vector3(Math.sin(phi), 0, c));
      if (cfg.ears) t = Math.max(t, t + (.38 - t) * sm(.72, .93, sn) * (c > -.45 ? 1 : sm(-.75, -.45, c))); return t; };
    const pos = [], col = [], idx = [], n = new THREE.Vector3(), o = new THREE.Vector3(), d = new THREE.Vector3();
    for (let a = 0; a <= A; a++) {
      const phi = a / A * Math.PI * 2, t = lineAt(phi);
      for (let r = 0; r <= S; r++) {
        const f = r / S, y = t + (1 - t) * (1 - Math.cos(f * Math.PI / 2)) * .9999, h = Math.sqrt(Math.max(0, 1 - y * y));
        n.set(Math.sin(phi) * h, y, Math.cos(phi) * h);
        let th = cfg.thick(n) * sm(0, cfg.band, y - t);
        if (under && n.y > .28) th = Math.min(th, .04);
        deform(n, o); d.copy(o).normalize(); o.addScaledVector(d, (.03 + th) * R);
        if (cfg.shift && !under) o.x += cfg.shift(n) * R * sm(0, cfg.band, y - t);
        if (cfg.fwd && !under) o.z += cfg.fwd(n) * R * sm(0, cfg.band, y - t);
        if (cfg.drop) o.y -= cfg.drop(n) * R;
        pos.push(o.x, o.y, o.z);
        const comb = Math.sin((n.x * 1.1 - n.z * .45 + n.y * .3) * 15), sheen = sm(.55, .95, n.dot(TOPD)), rg = cfg.ridge && !under ? cfg.ridge(n) : 0, k = .88 + .05 * comb * Math.max(.3, n.y) * (1 - rg) + .12 * sheen + .2 * rg - .06 * (cfg.ridge && !under ? sm(.3, .8, sm(.38, .97, n.dot(QD))) : 0);
        col.push(Math.min(1, base.r * k), Math.min(1, base.g * k), Math.min(1, base.b * k));
      }
    }
    for (let a = 0; a < A; a++) for (let r = 0; r < S; r++) { const i0 = a * (S + 1) + r, i1 = (a + 1) * (S + 1) + r; idx.push(i0, i1, i0 + 1, i0 + 1, i1, i1 + 1); }
    const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); out.setIndex(idx); out.computeVertexNormals();
    // the seam at a = 0 / a = A: give both columns the same normals
    { const nr = out.attributes.normal; for (let r = 0; r <= S; r++) { const i0 = r, i1 = A * (S + 1) + r; const x = (nr.getX(i0) + nr.getX(i1)) / 2, y = (nr.getY(i0) + nr.getY(i1)) / 2, z = (nr.getZ(i0) + nr.getZ(i1)) / 2; nr.setXYZ(i0, x, y, z); nr.setXYZ(i1, x, y, z); } }
    const parts = [out];
    if (cfg.tail) { // a smooth tapered ponytail with a band
      const curve = new THREE.CatmullRomCurve3([[0, .48, -1.0], [0, .2, -1.28], [0, -.4, -1.34], [0, -1.0, -1.12]].map(q => new THREE.Vector3(q[0] * R, q[1] * R, q[2] * R)));
      const TS = 24, RS = 18, tg = new THREE.TubeGeometry(curve, TS, .3 * R, RS, false), tp = tg.attributes.position, v = new THREE.Vector3();
      for (let a = 0; a <= TS; a++) { const tt = a / TS, cc = curve.getPointAt(tt), k = (tt < .1 ? .7 + tt * 3 : 1) * (1 - Math.pow(tt, 2) * .75); for (let b = 0; b <= RS; b++) { const id = a * (RS + 1) + b; v.fromBufferAttribute(tp, id).sub(cc).multiplyScalar(k).add(cc); tp.setXYZ(id, v.x, v.y, v.z); } }
      tg.deleteAttribute('uv'); tg.computeVertexNormals();
      const tc = new Float32Array(tp.count * 3); for (let q = 0; q < tp.count; q++) tc.set([base.r * .95, base.g * .95, base.b * .95], q * 3);
      tg.setAttribute('color', new THREE.BufferAttribute(tc, 3)); parts.push(tg);
      const band = new THREE.TorusGeometry(.2 * R, .07 * R, 10, 20).translate(0, .45 * R, -1.02 * R); band.deleteAttribute('uv');
      const bc = new Float32Array(band.attributes.position.count * 3).fill(.15); band.setAttribute('color', new THREE.BufferAttribute(bc, 3)); parts.push(band);
    }
    return parts.length > 1 ? mergeGeometries(parts.map(q => q.index ? q.toNonIndexed() : q)) : out;
  }
  function hatPieces(kind, colour) {
    if (kind === 1) return [[new THREE.SphereGeometry(R * 1.13, 36, 16, 0, Math.PI * 2, 0, Math.PI * .52).scale(1.07, 1.05, 1).translate(0, R * .02, 0), colour], [new THREE.CylinderGeometry(R * 1.16, R * 1.16, R * .2, 36, 1, true).scale(1.07, 1, 1).translate(0, R * .02, 0), colour, .85], [new THREE.SphereGeometry(R * .22, 14, 10).translate(0, R * 1.2, 0), '#fbf6ea']];
    if (kind === 2) return [[new THREE.SphereGeometry(R * 1.12, 36, 16, 0, Math.PI * 2, 0, Math.PI * .5).scale(1.07, .95, 1).translate(0, R * .05, 0), colour], [new THREE.CylinderGeometry(R * .9, R * .9, R * .05, 24, 1, false, -Math.PI / 2, Math.PI).scale(1, 1, 1.6).translate(0, R * .12, R * .75), colour, .85], [new THREE.SphereGeometry(R * .08, 8, 6).translate(0, R * 1.1, 0), colour, .85]];
    if (kind === 3) return [[new THREE.CylinderGeometry(R * 1.0, R * 1.12, R * .7, 36, 1, false).scale(1.07, 1, 1).translate(0, R * .6, 0), colour], [new THREE.CylinderGeometry(R * 1.42, R * 1.38, R * .06, 36).translate(0, R * .26, 0), colour, .9]];
    return [];
  }
  // flat, cel-shaded look: three hard light steps instead of smooth shading
  const GRAD = (() => { const d = new Uint8Array([196, 196, 196, 255, 218, 218, 218, 255, 240, 240, 240, 255, 255, 255, 255, 255]); const t = new THREE.DataTexture(d, 4, 1); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })(); // soft, low-contrast shading: flat look without hard bands
  const toon = (opt) => new THREE.MeshToonMaterial({ gradientMap: GRAD, ...opt });
  const HAIRM = toon({ vertexColors: true, side: THREE.DoubleSide });
  const LAMB = new Map(), lam = (c, extra) => { const k = c + (extra || ''); return LAMB.get(k) || LAMB.set(k, toon({ color: c })).get(k); };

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
    const dark = new THREE.Color(o.top).multiplyScalar(o.jacket ? .82 : .88).getStyle();
    const pal = [o.top, dark, o.trousers, o.skin, o.shoes, '#c4c8cc', o.jacket ? '#d4d7da' : o.top === '#efe9dc' ? '#c9b48a' : '#f2f2ee'].map(c => new THREE.Color(c));
    const bk = (o.fem ? 1 : 0) + (o.jacket ? 2 : 0), bg = BODY[bk].clone(), sl = BODY[bk].userData.slot, cols = new Float32Array(sl.length * 3);
    for (let i = 0; i < sl.length; i++) { const c = pal[sl[i]]; cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
    bg.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const body = new THREE.SkinnedMesh(bg, ghost || toon({ vertexColors: true }));
    body.bind(skeleton, new THREE.Matrix4()); body.castShadow = !ghost; body.frustumCulled = true; body.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.6);
    root.add(body);
    const headBone = root.getObjectByName('head');
    const PX = .9, PY = 1.06, HK = .54; // build: slimmer and longer-legged than the rig, with a head about 3.4 to the body length; the head itself keeps its own proportions
    const head = new THREE.Group(); head.position.y = HC * .5; head.scale.set(HK / PX, HK / PY, HK / PX); headBone.add(head);
    const faceOpen = ghost ? null : faceTex(o, false), faceShut = ghost ? null : faceTex(o, true);
    const faceMat = ghost || toon({ map: faceOpen });
    const hm = new THREE.Mesh(HEAD_G(), faceMat); hm.castShadow = !ghost; head.add(hm);
    const skinM = ghost || lam(o.skin);
    const ears = cg('ears', () => mergeGeometries([-1, 1].map(s => new THREE.SphereGeometry(R * .31, 16, 12).scale(.42, 1, .8).rotateY(s * -.4).translate(s * R * 1.16, -R * .04, -R * .02))));
    head.add(new THREE.Mesh(ears, skinM));
    const noseM = ghost || lam('#' + new THREE.Color(o.skin).lerp(new THREE.Color('#e06a4c'), .32).getHexString());
    head.add(new THREE.Mesh(cg('nose', () => new THREE.SphereGeometry(R * .12, 14, 10).scale(1.05, .9, .8).translate(0, -R * .1, R * .9)), noseM));
    // hair: strands in two or three tones of the chosen colour; only the "under a hat" pieces when a hat is on
    const hairGeo = cg('hair' + o.hair + (o.hat ? 'h' : '') + o.hairColour, () => sculptHair(o.hair, !!o.hat, o.hairColour));
    if (hairGeo) { const m = new THREE.Mesh(hairGeo, ghost || HAIRM); m.castShadow = !ghost; head.add(m); }
    for (const [g, c, k] of hatPieces(o.hat, o.hatColour)) { const m = new THREE.Mesh(g, ghost || lam(k ? new THREE.Color(c).multiplyScalar(k).getStyle() : c)); m.scale.set(1.1, 1.05, 1.1); m.position.y = R * [0, .3, .2, .16][o.hat]; m.castShadow = !ghost; head.add(m); } // sized for the wider, squarer head
    const neck = new THREE.Mesh(cg('neck', () => new THREE.CylinderGeometry(.085, .095, .2, 20, 1, true)), skinM); neck.position.y = -.02; headBone.add(neck);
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
    const S = opts.scale || 1;
    const wrap = new THREE.Group(); wrap.add(root); root.scale.set(PX * S, PY * S, PX * S);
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
