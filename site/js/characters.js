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
  // kind 0: hoodie, kind 1: quilted winter jacket with a stand-up collar and a zip
  function bodyGeometry(fem, kind = 0) {
    const parts = Array.from({ length: SLOTS }, () => []);
    const add = (g, slot, donor) => { g = g.index ? g.toNonIndexed() : g; g.userData.donor = donor; parts[slot].push(g); };
    // the top and its details take their skin weights from the body's core, not from the thighs, so the hem doesn't tear when the legs swing
    const core = (x, y, z) => [x * .45, Math.max(y, .64), z * .45], topW = (x, y, z) => y < .7 ? core(x, y, z) : [x * .97, y, z * .9];
    // torso: an elliptic loft from the crotch to the neck
    const prof = fem
      ? [[.33, .25, .17], [.42, .26, .17], [.53, .26, .17], [.62, .25, .165], [.78, .255, .17], [.95, .27, .18], [1.06, .275, .175], [1.15, .2, .14], [1.21, .1, .09]]
      : [[.33, .24, .16], [.42, .25, .165], [.53, .255, .17], [.62, .26, .17], [.78, .275, .18], [.95, .3, .19], [1.06, .305, .18], [1.15, .21, .145], [1.21, .1, .09]];
    const loft = (rows, seg) => { const pos = [], idx = []; rows.forEach(([y, a, b]) => { for (let s = 0; s <= seg; s++) { const t = s / seg * Math.PI * 2; pos.push(Math.sin(t) * a, y, Math.cos(t) * b); } }); for (let r = 0; r < rows.length - 1; r++) for (let s = 0; s < seg; s++) { const i = r * (seg + 1) + s, j = i + seg + 1; idx.push(i, j, i + 1, i + 1, j, j + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
    const at = y => { for (let i = 1; i < prof.length; i++) if (y <= prof[i][0]) { const a = prof[i - 1], b = prof[i], f = (y - a[0]) / (b[0] - a[0]); return [y, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; } return prof.at(-1); };
    const grow = (r, d, dz = d) => [r[0], r[1] + d, r[2] + dz];
    // trousers: the waist goes up under the top, so nothing shows between them
    add(loft([at(.33), at(.42), at(.53), at(.6)], 28), 2);
    add(new THREE.SphereGeometry(.15, 18, 12).scale(1.3, .65, .7).translate(0, .37, -.03), 2, (x, y, z) => [x * .3, Math.max(y, .5), z * .3]); // seat, fills the gap between the legs when running
    // the top hangs over the waistband: a closed bottom edge, a little wider than the trousers
    const puff = kind === 1 ? .03 : 0, hem = kind === 1 ? .44 : .5;
    const top = [[hem, at(hem)[1] + .03 + puff, at(hem)[2] + .03 + puff], grow(at(.58), .028 + puff), ...prof.filter(r => r[0] > .6 && r[0] < 1.12).map(r => grow(r, .012 + puff, .012 + puff * .8)), grow(prof[7], puff * .6), prof[8]];
    add(loft(top, 32), 0, topW);
    add(loft([[hem + .004, top[0][1] - .004, top[0][2] - .004], [hem + .03, at(hem + .03)[1] + .002, at(hem + .03)[2] + .002]], 32), 1, core); // underside of the hem, turning in towards the waist
    add(loft([[hem - .002, top[0][1] + .004, top[0][2] + .004], [hem + .05, top[0][1] + .006, top[0][2] + .006]], 32), 1, core); // ribbed hem band
    if (kind === 0) {
      // hood bunched around the neck, kangaroo pocket, drawstrings
      add(new THREE.TorusGeometry(.17, .075, 10, 24).scale(1, 1.15, .7).rotateX(Math.PI / 2 - .35).translate(0, 1.2, -.06), 0);
      // kangaroo pocket: a patch that follows the curve of the front, not a flat box
      const arc = (rows, a0, a1, seg) => { const pos = [], idx = []; rows.forEach(([y, a, b]) => { for (let k = 0; k <= seg; k++) { const t = a0 + (a1 - a0) * k / seg; pos.push(Math.sin(t) * a, y, Math.cos(t) * b); } }); for (let r = 0; r < rows.length - 1; r++) for (let k = 0; k < seg; k++) { const i = r * (seg + 1) + k, j = i + seg + 1; idx.push(i, j, i + 1, i + 1, j, j + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
      add(arc([grow(at(.6), .02), grow(at(.67), .02), grow(at(.74), .019)], -.62, .62, 12), 1, core);
      for (const s of [-1, 1]) add(new THREE.CylinderGeometry(.01, .01, .2, 6).translate(s * .05, 1.07, .17), 6);
    } else {
      // stand-up collar, zip, quilting seams
      add(new THREE.CylinderGeometry(.13, .155, .13, 24, 1, true).translate(0, 1.22, -.01), 0);
      add(new THREE.TorusGeometry(.13, .012, 6, 24).rotateX(Math.PI / 2).translate(0, 1.285, -.01), 1);
      for (let y = .5; y < 1.2; y += .07) { const r = at(Math.min(1.12, y + .035)); add(new THREE.BoxGeometry(.018, .072, .01).translate(0, y + .035, r[2] + .012 + puff * .8 + .002), 6, topW); } // zip in short pieces so it bends with the body
      for (const y of [.62, .76, .9, 1.03]) { const r = at(y); add(loft([[y - .007, r[1] + .015 + puff, r[2] + .013 + puff * .8], [y + .007, r[1] + .015 + puff, r[2] + .013 + puff * .8]], 32), 1, topW); }
    }
    // arms: sleeves from shoulder to wrist, cuffs, round hands
    const sl = kind === 1 ? .012 : 0;
    for (const s of [-1, 1]) {
      add(new THREE.CylinderGeometry(.08 + sl, (fem ? .088 : .095) + sl, .5, 16, 6, true).rotateZ(-s * Math.PI / 2).translate(s * .44, 1.107, 0), 0);
      add(new THREE.SphereGeometry((fem ? .088 : .095) + sl, 14, 10).translate(s * .19, 1.107, 0), 0);
      if (kind === 1) for (const xo of [.33, .5]) add(new THREE.CylinderGeometry(.097 + sl, .097 + sl, .012, 16, 1, true).rotateZ(-s * Math.PI / 2).translate(s * xo, 1.107, 0), 1);
      add(new THREE.CylinderGeometry(.086 + sl, .086 + sl, .05, 16, 1, false).rotateZ(-s * Math.PI / 2).translate(s * .71, 1.107, 0), 1);
      add(new THREE.SphereGeometry(.082, 14, 10).scale(1.15, .9, 1).translate(s * .8, 1.107, 0), 3);
      add(new THREE.SphereGeometry(.035, 8, 6).translate(s * .77, 1.11, .065), 3);
      // legs, shoes
      add(new THREE.CylinderGeometry(fem ? .1 : .108, fem ? .112 : .12, .44, 16, 6, true).translate(s * .171, .35, 0), 2);
      add(new THREE.CylinderGeometry(.09, fem ? .1 : .108, .06, 16, 1, true).translate(s * .171, .14, 0), 2);
      add(new THREE.SphereGeometry(fem ? .1 : .106, 16, 12).translate(s * .14, .54, 0), 2); // hip, tucked under the top, keeps the trousers whole when running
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
  // hair is built from chunky tapered strands in two tones, like the reference; [geometry, keepUnderHat, tone]
  function strand(pts, r0, tone, under = false, flat = .62) {
    const curve = new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(q[0] * R, q[1] * R, q[2] * R)));
    const TS = 14, RS = 10, g = new THREE.TubeGeometry(curve, TS, r0 * R, RS, false), p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i <= TS; i++) {
      const t = i / TS, c = curve.getPointAt(t), k = (1 - Math.pow(t, 1.6) * .9) * (t < .12 ? .75 + t * 2 : 1);
      const rad = c.clone().normalize(); // squash each strand against the scalp so it reads as a lock of hair, not a sausage
      for (let j = 0; j <= RS; j++) { const id = i * (RS + 1) + j; v.fromBufferAttribute(p, id).sub(c).multiplyScalar(k); const along = v.dot(rad); v.addScaledVector(rad, -along * (1 - flat)); v.add(c); p.setXYZ(id, v.x, v.y, v.z); }
    }
    g.computeVertexNormals(); return [g, under, tone];
  }
  // a layer of hair that follows the head shape: the triangles of the head above a hairline (higher at the front), pushed out a little
  function shell(side, front, back, grow) {
    const src = new THREE.SphereGeometry(1, 64, 40).toNonIndexed(), sp = src.attributes.position, out = [], c = new THREE.Vector3(), n = new THREE.Vector3(), o = new THREE.Vector3();
    const line = n => n.z > 0 ? side + (front - side) * Math.min(1, n.z / .7) : side + (back - side) * Math.min(1, -n.z / .7);
    const keep = n => n.y > line(n) && !(Math.abs(n.x) > .8 && n.y < .35);
    for (let i = 0; i < sp.count; i += 3) {
      c.set(0, 0, 0); for (let k = 0; k < 3; k++) c.add(n.fromBufferAttribute(sp, i + k)); c.normalize();
      if (!keep(c)) continue;
      for (let k = 0; k < 3; k++) {
        n.fromBufferAttribute(sp, i + k);
        const t = line(n); if (n.y < t) { const h = Math.hypot(n.x, n.z) || 1, kk = Math.sqrt(Math.max(0, 1 - t * t)) / h; n.set(n.x * kk, t, n.z * kk); } // a clean hairline, not a zigzag
        deform(n, o); out.push(o.x * grow, o.y * grow + R * .015, o.z * grow);
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); g.computeVertexNormals(); return g;
  }
  function hairPieces(style) {
    const P = [];
    const cap = (th, tilt, s = 1.05, sx = 1.12) => new THREE.SphereGeometry(R * s, 40, 18, 0, Math.PI * 2, 0, th).rotateX(tilt).scale(sx, 1, 1);
    P.push([shell(.22, style === 0 ? .46 : .58, -.4, 1.045), true, .8]); // short back and sides hugging the head, kept under a hat
    if (style === 0) { // the reference: a big swept quiff, rising at the front and sweeping to one side
      const L = [[-.72, 0, 1], [-.46, .08, 1.22], [-.2, .12, .92], [.06, .1, 1.15], [.32, .04, .95]];
      for (const [x0, lift, tone] of L) P.push(strand([[x0, .7, .6], [x0 + .2, 1.06 + lift, .84], [x0 + .6, 1.3 + lift, .5], [x0 + .95, 1.12, .05], [x0 + 1.08, .86, -.3]], .33, tone, false, .75));
      P.push(strand([[-.5, 1.0, -.5], [-.1, 1.22, -.15], [.4, 1.28, .2], [.85, 1.12, .45]], .26, 1.32, false, .75)); // a lighter streak over the top
      P.push(strand([[.5, .7, .78], [.78, 1.02, .66], [1.0, 1.08, .3], [1.06, .9, -.05]], .26, .9, false, .75));
      for (const s of [-1, 1]) P.push([new THREE.SphereGeometry(R * .2, 14, 10).scale(.5, 1.1, .9).translate(s * R * 1.08, R * .3, R * .1), true, .72]); // sideburns
    } else if (style === 1) { // short and neat: small strands combed forward and to the side
      P.push([cap(Math.PI * .42, -.28, 1.055), false, .82]);
      for (let i = 0; i < 6; i++) { const x0 = -.6 + i * .24, tone = [1, 1.18, .92][i % 3]; P.push(strand([[x0 - .1, 1.0, -.35], [x0, 1.08, .15], [x0 + .12, .92, .62], [x0 + .2, .7, .84]], .2, tone)); }
    } else if (style === 2) { // long hair with a side parting, falling past the shoulders
      P.push([cap(Math.PI * .46, -.22, 1.06), false, .82]);
      for (let i = 0; i < 7; i++) { const a = -1.25 + i * .42, x0 = Math.sin(a), z0 = Math.cos(a), tone = [1, 1.18, .9][i % 3];
        P.push(strand([[x0 * .2 - .15, 1.06, z0 * .35], [x0 * .85, .85, z0 * .78], [x0 * 1.08, .2, z0 * .7 - .15], [x0 * 1.02, -.6, z0 * .45 - .35], [x0 * .9, -1.15, z0 * .2 - .45]], .32, tone, true, .55)); }
      P.push(strand([[-.5, .95, .7], [-.1, 1.0, .82], [.4, .85, .86], [.78, .55, .72]], .26, 1.12)); // fringe swept to the side
    } else if (style === 3) { // ponytail
      P.push([cap(Math.PI * .5, -.2, 1.06), false, .82]);
      for (let i = 0; i < 5; i++) { const x0 = -.55 + i * .27, tone = [1, 1.18, .9][i % 3]; P.push(strand([[x0, .62, .9], [x0 * .8, 1.05, .45], [x0 * .5, 1.0, -.3], [0, .55, -.95]], .22, tone)); }
      P.push(strand([[0, .5, -1.0], [0, .15, -1.3], [0, -.5, -1.35], [0, -1.0, -1.15]], .36, 1.05, true, .8));
      P.push([new THREE.SphereGeometry(R * .2, 12, 10).translate(0, R * .52, -R * 1.0), true, .7]);
    } else { // bob with a straight fringe
      P.push([cap(Math.PI * .5, -.15, 1.07), false, .82]);
      for (let i = 0; i < 9; i++) { const a = -1.6 + i * .4, x0 = Math.sin(a), z0 = Math.cos(a), tone = [1, 1.18, .9][i % 3];
        P.push(strand([[x0 * .15, 1.08, z0 * .2], [x0 * .85, .88, z0 * .8], [x0 * 1.1, .2, z0 * .82], [x0 * 1.08, -.32, z0 * .78]], .3, tone, true, .55)); }
      for (let i = 0; i < 5; i++) { const x0 = -.52 + i * .26; P.push(strand([[x0 * .6, 1.05, .3], [x0 * .9, .95, .8], [x0, .55, 1.0]], .2, [1.12, .95][i % 2])); }
    }
    return P;
  }
  function hatPieces(kind, colour) {
    if (kind === 1) return [[new THREE.SphereGeometry(R * 1.13, 36, 16, 0, Math.PI * 2, 0, Math.PI * .52).scale(1.07, 1.05, 1).translate(0, R * .02, 0), colour], [new THREE.CylinderGeometry(R * 1.16, R * 1.16, R * .2, 36, 1, true).scale(1.07, 1, 1).translate(0, R * .02, 0), colour, .85], [new THREE.SphereGeometry(R * .22, 14, 10).translate(0, R * 1.2, 0), '#fbf6ea']];
    if (kind === 2) return [[new THREE.SphereGeometry(R * 1.12, 36, 16, 0, Math.PI * 2, 0, Math.PI * .5).scale(1.07, .95, 1).translate(0, R * .05, 0), colour], [new THREE.CylinderGeometry(R * .9, R * .9, R * .05, 24, 1, false, -Math.PI / 2, Math.PI).scale(1, 1, 1.6).translate(0, R * .12, R * .75), colour, .85], [new THREE.SphereGeometry(R * .08, 8, 6).translate(0, R * 1.1, 0), colour, .85]];
    if (kind === 3) return [[new THREE.CylinderGeometry(R * 1.0, R * 1.12, R * .7, 36, 1, false).scale(1.07, 1, 1).translate(0, R * .6, 0), colour], [new THREE.CylinderGeometry(R * 1.42, R * 1.38, R * .06, 36).translate(0, R * .26, 0), colour, .9]];
    return [];
  }
  // flat, cel-shaded look: three hard light steps instead of smooth shading
  const GRAD = (() => { const d = new Uint8Array([178, 178, 178, 255, 222, 222, 222, 255, 255, 255, 255, 255]); const t = new THREE.DataTexture(d, 3, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
  const toon = (opt) => new THREE.MeshToonMaterial({ gradientMap: GRAD, ...opt });
  const HAIRM = toon({ vertexColors: true });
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
    body.bind(skeleton, new THREE.Matrix4()); body.castShadow = !ghost; body.frustumCulled = false;
    root.add(body);
    const headBone = root.getObjectByName('head');
    const head = new THREE.Group(); head.position.y = HC; headBone.add(head);
    const faceOpen = ghost ? null : faceTex(o, false), faceShut = ghost ? null : faceTex(o, true);
    const faceMat = ghost || toon({ map: faceOpen });
    const hm = new THREE.Mesh(HEAD_G(), faceMat); hm.castShadow = !ghost; head.add(hm);
    const skinM = ghost || lam(o.skin);
    const ears = cg('ears', () => mergeGeometries([-1, 1].map(s => new THREE.SphereGeometry(R * .31, 16, 12).scale(.42, 1, .8).rotateY(s * -.4).translate(s * R * 1.16, -R * .04, -R * .02))));
    head.add(new THREE.Mesh(ears, skinM));
    const noseM = ghost || lam('#' + new THREE.Color(o.skin).lerp(new THREE.Color('#e06a4c'), .32).getHexString());
    head.add(new THREE.Mesh(cg('nose', () => new THREE.SphereGeometry(R * .12, 14, 10).scale(1.05, .9, .8).translate(0, -R * .1, R * .9)), noseM));
    // hair: strands in two or three tones of the chosen colour; only the "under a hat" pieces when a hat is on
    const hairGeo = cg('hair' + o.hair + (o.hat ? 'h' : '') + o.hairColour, () => {
      const base = new THREE.Color(o.hairColour);
      const parts = hairPieces(o.hair).filter(([g, under]) => !o.hat || under).map(([g, , tone]) => {
        let q = (g.index ? g.toNonIndexed() : g.clone()); q.deleteAttribute('uv'); if (q.attributes.normal == null) q.computeVertexNormals();
        const c = base.clone().multiplyScalar(tone || 1), n = q.attributes.position.count, a = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { a[i * 3] = Math.min(1, c.r); a[i * 3 + 1] = Math.min(1, c.g); a[i * 3 + 2] = Math.min(1, c.b); }
        q.setAttribute('color', new THREE.BufferAttribute(a, 3)); return q; });
      return parts.length ? mergeGeometries(parts) : null; });
    if (hairGeo) { const m = new THREE.Mesh(hairGeo, ghost || HAIRM); m.castShadow = !ghost; head.add(m); }
    for (const [g, c, k] of hatPieces(o.hat, o.hatColour)) { const m = new THREE.Mesh(g, ghost || lam(k ? new THREE.Color(c).multiplyScalar(k).getStyle() : c)); m.scale.set(1.1, 1.05, 1.1); m.position.y = R * [0, .3, .2, .16][o.hat]; m.castShadow = !ghost; head.add(m); } // sized for the wider, squarer head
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
