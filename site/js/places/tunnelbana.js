// The outside of every metro entrance and underground garage entrance on Kungsholmen. Nobody goes in.
// Positions: OSM indoor footways / stairs / pavilion outlines (metro) and tunnel mouths (garages), snapped to the map's facades.
export function build(K) {
  const { THREE, scene, hAt, col, solid, LOOK } = K;

  // ---------- sign atlas (one canvas for every sign)
  const cv = document.createElement('canvas'); cv.width = cv.height = 1024; const cx = cv.getContext('2d');
  const UV = {}; const cell = (name, x, y, w, h, draw) => { cx.save(); cx.translate(x, y); cx.beginPath(); cx.rect(0, 0, w, h); cx.clip(); draw(w, h); cx.restore(); UV[name] = [(x + 1) / 1024, 1 - (y + h - 1) / 1024, (x + w - 1) / 1024, 1 - (y + 1) / 1024]; };
  const disc = (r, c) => { cx.fillStyle = c; cx.beginPath(); cx.arc(128, 128, r, 0, 7); cx.fill(); };
  cell('T', 0, 0, 256, 256, () => { disc(127, '#1b4fa0'); disc(114, '#f7f7f2'); cx.fillStyle = '#1b4fa0'; cx.fillRect(52, 56, 152, 40); cx.fillRect(108, 56, 40, 150); });
  cell('P', 256, 0, 256, 256, () => { cx.fillStyle = '#1553a8'; cx.fillRect(0, 0, 256, 256); cx.strokeStyle = '#fff'; cx.lineWidth = 9; cx.strokeRect(12, 12, 232, 232); cx.fillStyle = '#fff'; cx.font = 'bold 200px Arial, sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('P', 132, 140); });
  cell('MAX', 512, 0, 512, 64, (w, h) => { cx.fillStyle = '#f2c417'; cx.fillRect(0, 0, w, h); cx.fillStyle = '#161616'; for (const x0 of [0, 390]) for (let x = x0; x < x0 + 120; x += 44) { cx.beginPath(); cx.moveTo(x, h); cx.lineTo(x + 22, h); cx.lineTo(x + 54, 0); cx.lineTo(x + 32, 0); cx.fill(); } cx.fillRect(150, 6, 212, 52); cx.fillStyle = '#f2c417'; cx.font = 'bold 40px Arial, sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('MAX 2,1 m', 256, 34); });
  // coloured pixel tiles, as on the walls at Thorildsplan (own motifs)
  cell('PIX', 512, 64, 192, 192, () => { cx.fillStyle = '#7fc4ee'; cx.fillRect(0, 0, 192, 192); const px = (i, j, c) => { cx.fillStyle = c; cx.fillRect(i * 12, j * 12, 12, 12); };
    ['................', '...ww...........', '..wwww......ww..', '.wwwwww....wwww.', '................', '......yyyy......', '.....yooooy.....', '.....yo..oy.....', '.....yooooy.....', '......yyyy......', '...........gg...', '..g.......gggg..', '.ggg.....gggggg.', 'bbbbbbbbbbbbbbbb', 'brbbbrbbbrbbbrbb', 'bbbbbbbbbbbbbbbb'].forEach((r, j) => [...r].forEach((c, i) => c !== '.' && px(i, j, { w: '#fff', y: '#f4c430', o: '#d9731a', g: '#3c9b45', b: '#a5542a', r: '#6d341a' }[c])));
    cx.strokeStyle = 'rgba(0,0,0,.18)'; for (let i = 0; i <= 192; i += 12) { cx.beginPath(); cx.moveTo(i, 0); cx.lineTo(i, 192); cx.moveTo(0, i); cx.lineTo(192, i); cx.stroke(); } });
  const NAMES = ['RÅDHUSET', 'FRIDHEMSPLAN', 'STADSHAGEN', 'THORILDSPLAN', 'KRISTINEBERG', 'RÅDHUSGARAGET', 'P-HUS FLEMINGGATAN', 'FLEMINGG./S:T ERIKSG.', 'SYSSLOMANSGARAGET', 'FRIDHEMSPLAN GARAGE', 'FLEMINGGATAN 3', 'PIPERSGARAGET', 'DN-HUSET PARKERING', 'LINDHAGEN PARKERING', 'PARKERING', 'PARKERINGSHUS', 'VÄSTERMALMSGARAGET', 'IGELDAMMSGARAGET', 'LINDHAGENSGARAGET', 'GARAGE 12', 'P-SNURRAN', 'AMBULANSINFART', 'AMBULANSUTFART', 'PRIVAT GARAGE'];
  NAMES.forEach((n, i) => cell(n, (i % 2) * 512, 256 + Math.floor(i / 2) * 64, 512, 64, (w, h) => { const metro = i < 5, amb = n.startsWith('AMB'); cx.fillStyle = metro ? '#14336b' : amb ? '#b3201c' : '#22262b'; cx.fillRect(0, 0, w, h); cx.fillStyle = '#f5f5ef'; cx.font = 'bold 42px Arial, sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(n, w / 2, h / 2 + 2, w - 24); }));
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;

  // ---------- geometry
  class Geo {
    constructor() { this.p = []; this.n = []; this.c = []; this.u = []; }
    quad(a, b, c, d, k, nor, uv) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
      let P = [a, b, c, d], T = uv;
      if (nor && x * nor[0] + y * nor[1] + z * nor[2] < 0) { P = [a, d, c, b]; if (T) T = [T[0], T[3], T[2], T[1]]; x = -x; y = -y; z = -z; }
      for (const i of [0, 1, 2, 0, 2, 3]) { this.p.push(...P[i]); this.n.push(x, y, z); this.c.push(k.r, k.g, k.b); if (T) this.u.push(...T[i]); }
    }
    mesh(mat, cast) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); if (this.u.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; scene.add(m); return m; }
  }
  const S = new Geo(), GL = new Geo(), WM = new Geo(), SG = new Geo(); // solid, glass, lamps / lit interiors, signs

  const CONC = col('#b7b3a9'), CONCD = col('#8e8b83'), STONE = col('#a8a49b'), JOINT = col('#77746d'), BLUE = col('#14336b'), STEEL = col('#b9bfc2'), DSTEEL = col('#4a5256'), FRAME = col('#2e363b'), GLASS = col('#52768a'), DARK = col('#17191b'), DOORM = col('#8d979c'), DOORS = col('#6b757b'), LAMP = col('#ffe3ae'), INNER = col('#4d4438'), WHITE = col('#eceae2'), YEL = col('#e8bd1c'), RAIL = col('#7d7570'), SLEEP = col('#4c4038'), BALL = col('#77706a'), TILE = col('#d5d0c4');

  // a local frame on a wall: u to the right seen from outside, v = absolute height, w out from the wall
  const frame = (x, y, nx, ny) => { const l = Math.hypot(nx, ny); nx /= l; ny /= l; const tx = -ny, ty = nx;
    const xy = (u, w) => [x + tx * u + nx * w, y + ty * u + ny * w];
    const P = (u, v, w) => { const q = xy(u, w); return [q[0], v, -q[1]]; };
    const N = [nx, 0, -ny], T = [tx, 0, -ty], nT = [-tx, 0, ty], nN = [-nx, 0, ny], UP = [0, 1, 0], DN = [0, -1, 0];
    const F = {
      P, xy, N, T, nT, nN,
      h: (u, w) => hAt(...xy(u, w)),
      face: (u0, u1, v0, v1, w, k, g = S) => g.quad(P(u0, v0, w), P(u1, v0, w), P(u1, v1, w), P(u0, v1, w), k, N),
      flat: (u0, u1, w0, w1, v, k, g = S, up = true) => g.quad(P(u0, v, w0), P(u1, v, w0), P(u1, v, w1), P(u0, v, w1), k, up ? UP : DN),
      box: (u0, u1, v0, v1, w0, w1, k, g = S) => { F.face(u0, u1, v0, v1, w1, k, g); g.quad(P(u0, v0, w0), P(u1, v0, w0), P(u1, v1, w0), P(u0, v1, w0), k, nN); g.quad(P(u0, v0, w0), P(u0, v0, w1), P(u0, v1, w1), P(u0, v1, w0), k, nT); g.quad(P(u1, v0, w0), P(u1, v0, w1), P(u1, v1, w1), P(u1, v1, w0), k, T); F.flat(u0, u1, w0, w1, v1, k, g, true); F.flat(u0, u1, w0, w1, v0, k, g, false); },
      // sign facing out (+w)
      sign: (name, u0, u1, v0, v1, w) => { const [a, b, c, d] = UV[name]; SG.quad(P(u0, v0, w), P(u1, v0, w), P(u1, v1, w), P(u0, v1, w), WHITE, N, [[a, b], [c, b], [c, d], [a, d]]); },
      // two-sided flag sign sticking out of the wall, seen along the street
      flag: (name, u, v, w, s) => { const [a, b, c, d] = UV[name]; F.box(u - .025, u + .025, v + s / 2 - .04, v + s / 2 + .04, w - .1, w + .03, DSTEEL); F.box(u - .03, u + .03, v - .03, v + .03, .02, w, DSTEEL);
        for (const sd of [-1, 1]) { const uu = u + sd * .04, l = sd > 0 ? w + s : w, r = sd > 0 ? w : w + s; SG.quad(P(uu, v - s / 2, l), P(uu, v - s / 2, r), P(uu, v + s / 2, r), P(uu, v + s / 2, l), WHITE, sd > 0 ? T : nT, [[a, b], [c, b], [c, d], [a, d]]); } },
      solid: (u0, w0, u1, w1) => solid(...xy(u0, w0), ...xy(u1, w1)),
    };
    return F;
  };

  // ---------- free-standing T sign on a pole
  function pole(x, y, nx, ny) { // the disc faces +-(nx, ny)
    const F = frame(x, y, nx, ny), g = hAt(x, y);
    F.box(-.05, .05, g - .2, g + 3.02, -.05, .05, DSTEEL); F.box(-.12, .12, g - .1, g + .12, -.12, .12, CONCD);
    for (const sd of [1, -1]) { const G = frame(x, y, sd * nx, sd * ny); G.sign('T', -.45, .45, g + 3.0, g + 3.9, .035); }
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, c = (i + 1) / 16 * Math.PI * 2, q = (t, w) => F.P(Math.cos(t) * .445, g + 3.45 + Math.sin(t) * .445, w); S.quad(q(a, -.035), q(c, -.035), q(c, .035), q(a, .035), BLUE); S.quad(q(a, .035), q(c, .035), q(c, -.035), q(a, -.035), BLUE); }
    solid(x - .12, y, x + .12, y);
  }

  // ---------- a metro entrance in a building's ground floor
  function metro(x, y, nx, ny, W, name) {
    const F = frame(x, y, nx, ny), h = W / 2;
    const gs = [-h, 0, h].map(u => F.h(u, .3)), g0 = Math.min(...gs), g1 = Math.max(...gs), fl = g1 + .03, base = g0 - .5, H = 2.75, top = fl + H;
    // stone jambs with joints
    for (const s of [-1, 1]) { const a = s < 0 ? -h : h - .34; F.box(a, a + .34, base, top, .02, .36, STONE); for (let v = fl + .5; v < top - .2; v += .55) F.face(a, a + .34, v, v + .025, .366, JOINT); }
    F.box(-h, h, top, top + .66, .02, .42, BLUE); F.box(-h - .06, h + .06, top + .66, top + .76, .02, .5, STEEL);
    const sw = Math.min(W - 1.3, 3.6); F.sign(name, -sw / 2 + .2, sw / 2 + .2, top + .18, top + .18 + sw / 8, .428);
    F.sign('T', -h + .1, -h + .62, top + .08, top + .6, .43);
    // canopy with lamps underneath
    F.box(-h - .12, h + .12, top - .08, top + .03, .42, .98, DSTEEL); F.box(-h - .14, h + .14, top - .1, top + .05, .98, 1.02, STEEL);
    for (let u = -h + .7; u < h - .4; u += 1.3) F.flat(u - .25, u + .25, .55, .82, top - .086, LAMP, WM, false);
    // glazed doors in front of a lit hall
    const a = -h + .34, b = h - .34, n = Math.max(2, Math.floor((b - a) / 1.05)), d = (b - a) / n;
    F.face(a, b, fl - .02, top, .04, INNER, WM);
    for (let i = 0; i < n; i++) {
      const u0 = a + i * d, u1 = u0 + d;
      F.face(u0 + .06, u1 - .06, fl + .3, fl + 2.2, .12, GLASS, GL); F.face(u0 + .06, u1 - .06, fl + 2.32, top - .06, .12, GLASS, GL);
      F.face(u0 + .12, u0 + .3, fl + .35, fl + 2.15, .125, GLASS.clone().multiplyScalar(1.35), GL); F.box(u0, u0 + .06, fl, top, .08, .18, FRAME); F.box(u1 - .06, u1, fl, top, .08, .18, FRAME);
      F.box(u0 + .06, u1 - .06, fl, fl + .3, .08, .17, STEEL); F.box(u0 + .06, u1 - .06, fl + 1.02, fl + 1.08, .1, .16, FRAME);
      F.box(u0 + .06, u1 - .06, fl + 2.2, fl + 2.32, .08, .19, FRAME); F.box(u0 + .06, u1 - .06, top - .06, top, .08, .18, FRAME);
      const hu = i % 2 ? u0 + .16 : u1 - .16; F.box(hu - .02, hu + .02, fl + .85, fl + 1.45, .22, .26, STEEL); for (const v of [.9, 1.38]) F.box(hu - .015, hu + .015, fl + v, fl + v + .03, .17, .22, STEEL);
    }
    F.box(-h, h, base, fl, .02, .55, CONCD); F.box(-.6, .6, fl - .04, fl + .012, .5, .78, DSTEEL); // threshold and grating
    F.flag('T', h - .2, top + 1.3, .25, .85);
    F.solid(-h, .45, h, .45); F.solid(-h, 0, -h, .45); F.solid(h, 0, h, .45);
  }

  // ---------- the door of a garage: concrete surround, sectional door, height bar, P sign
  function garageFront(F, W, name, fl, base, open, o = {}) {
    const h = W / 2, H = 2.55, top = fl + H, J = .42;
    for (const s of [-1, 1]) { const a = s < 0 ? -h - J : h; F.box(a, a + J, base, top, .02, .42, CONC); F.face(a, a + J, fl + 1.25, fl + 1.28, .426, JOINT);
      for (let i = 0; i < 6; i++) F.face(s < 0 ? -h - .12 : h + .02, s < 0 ? -h - .02 : h + .12, fl + i * .2, fl + i * .2 + .2, .43, i % 2 ? DARK : YEL); }
    F.box(-h - J, h + J, top, top + .6, .02, .46, CONC); F.box(-h - J - .05, h + J + .05, top + .6, top + .68, .02, .52, CONCD);
    const sw = Math.min(W + .4, 3.8); F.sign(name, -sw / 2, sw / 2, top + .06, top + .06 + sw / 8, .47);
    // inside: dark throat, lit ceiling strip, driveway stripes
    F.face(-h, h, base, top, .03, DARK);
    const down = open ? 1.15 : H; // how far the door hangs
    if (open) { F.face(-h + .25, h - .25, fl + .02, fl + 1.3, .036, col('#2b2a27'), WM); F.face(-h + .5, h - .5, fl + .3, fl + 1.2, .042, col('#4a4236'), WM); for (const u of [-h * .5, h * .5]) F.face(u - .4, u + .4, fl + 1.28, fl + 1.34, .05, LAMP, WM); F.face(-.05, .05, fl + .05, fl + .5, .048, col('#9a8a50'), WM); }
    const n = Math.round(down / .42), dv = down / n;
    for (let i = 0; i < n; i++) { const v1 = top - i * dv, v0 = v1 - dv; F.box(-h + .04, h - .04, v0 + .025, v1, .06, .13, i % 2 ? DOORM : DOORM.clone().multiplyScalar(.93)); F.face(-h + .04, h - .04, v0, v0 + .025, .09, DOORS);
      if (i === 1) for (let u = -h + .35; u < h - .5; u += .75) F.face(u, u + .42, v0 + .09, v1 - .09, .136, GLASS, GL); }
    F.box(-h + .04, h - .04, top - down - .06, top - down + .03, .06, .16, DARK);
    for (const s of [-1, 1]) F.box(s * h - .06, s * h + .06, fl, top, .04, .2, DSTEEL); // guide rails
    if (open) { F.box(-.14, .14, fl + H - down - .02, fl + H - down + .04, .14, .18, STEEL); }
    // height bar on chains
    for (const u of [-h + .2, h - .2]) F.box(u - .012, u + .012, fl + 2.34, top + .02, .6, .624, DSTEEL);
    F.box(-h + .1, h - .1, top - .03, top + .03, .44, .66, DSTEEL);
    const bw = Math.min(W - .2, 3.4); F.sign('MAX', -bw / 2, bw / 2, fl + 2.12, fl + 2.12 + bw / 8, .62); F.face(-bw / 2, bw / 2, fl + 2.12, fl + 2.12 + bw / 8, .6, YEL);
    // lamp over the door and the P sign
    F.box(-.3, .3, top + .68, top + .76, .02, .3, DSTEEL); F.flat(-.25, .25, .1, .26, top + .678, LAMP, WM, false);
    if (!o.noP) { if (name.startsWith('AMB')) F.sign(name, h + .5, h + 2.1, fl + 2, fl + 2.2, .06); else F.flag('P', h + J - .1, top + .25 + .75, .2, .72); }
    F.box(-h - J, h + J, fl - .5, fl - .005, .02, .5, CONCD); // sill
    F.solid(-h - J, .45, h + J, .45);
  }
  function garage(x, y, nx, ny, W, name, open) {
    const F = frame(x, y, nx, ny), h = W / 2;
    const gs = [-h, 0, h].map(u => F.h(u, .5)), g0 = Math.min(...gs), g1 = Math.max(...gs);
    const front = Math.max(...[-h, 0, h].map(u => F.h(u, 1.5)));
    garageFront(F, W, name, Math.max(g0 + (g1 - g0) * .7 + .02, Math.min(front, g1 + .6)), g0 - .5, open);
    F.sign('P', -h - 1.15, -h - .55, g1 + 1.7, g1 + 2.3, .07);
    F.solid(-h - .42, 0, -h - .42, .45); F.solid(h + .42, 0, h + .42, .45);
  }
  // a garage mouth that stands free: side walls, a roof slab and the door at the far end
  function ramp(x, y, nx, ny, W, name, open, len, depth = .9) {
    const F = frame(x, y, nx, ny), h = W / 2, J = .42;
    const gs = [-h, 0, h].map(u => F.h(u, .5)), fl = Math.min(...gs) + .03;
    garageFront(F, W, name, fl, fl - .6, open);
    // a concrete box behind the door
    F.box(-h - J, h + J, fl - .6, fl + 3.15, -depth, .0, CONC); F.box(-h - J - .1, h + J + .1, fl + 3.15, fl + 3.28, -depth - .1, .1, CONCD);
    F.solid(-h - J, -depth, h + J, -depth); F.solid(-h - J, -depth, -h - J, .45); F.solid(h + J, -depth, h + J, .45);
    for (const s of [-1, 1]) {
      const a = s < 0 ? -h - J : h + J - .28, n = Math.ceil(len / 1.5);
      for (let i = 0; i < n; i++) { const w0 = .42 + i * len / n, w1 = w0 + len / n, um = a + .14, g = [F.h(um, w0), F.h(um, w1), F.h(um + s * .6, (w0 + w1) / 2)];
        const top = Math.max(Math.max(...g) + .35, fl + 1.5 * (1 - i / n) + .7), bot = Math.min(...g) - .4;
        F.box(a, a + .28, bot, top, w0, w1 - .02, CONC); F.box(a - .04, a + .32, top, top + .08, w0, w1 - .02, CONCD);
      }
      F.solid(a + .14, .42, a + .14, .42 + len);
    }
  }

  // ---------- a stair going down, seen from above: the ground is not cut, the dark steps give the depth
  function stairs(x, y, nx, ny, name) { // (x, y) = the top step, (nx, ny) points back to where one walks in from
    const F = frame(x, y, nx, ny), W = 2.6, h = W / 2, L = 5.2;
    const at = (u, w) => F.h(u, w);
    for (let i = 0; i < 13; i++) { const w1 = -i * L / 13, w0 = w1 - L / 13, k = Math.pow(1 - i / 13, 1.6);
      const q = (u, w) => F.P(u, at(u, w) + .09, w);
      for (const [wa, wb, c] of [[w1 - .09, w1, col('#9d9a92').multiplyScalar(.15 + .85 * k)], [w0, w1 - .09, col('#6b6963').multiplyScalar(.08 + .7 * k)]])
        for (let j = 0; j < 3; j++) { const u0 = -h + j * W / 3, u1 = u0 + W / 3; S.quad(q(u0, wa), q(u1, wa), q(u1, wb), q(u0, wb), c, [0, 1, 0]); } }
    const seg = 4, d = L / seg;
    for (const s of [-1, 1]) for (let i = 0; i < seg; i++) { const w1 = -i * d + .1, w0 = w1 - d, a = s < 0 ? -h - .26 : h, g = [at(a, w0), at(a, w1)], top = Math.max(...g) + 1.02;
      F.box(a, a + .26, Math.min(...g) - .35, top, w0, w1, CONC); F.box(a - .03, a + .29, top, top + .06, w0, w1, STEEL);
      F.face(a, a + .26, top - .5, top - .47, w1 + .004, JOINT);
      F.box(s < 0 ? -h + .06 : h - .1, s < 0 ? -h + .1 : h - .06, at(0, w1) + .9, at(0, w1) + .95, w0, w1, STEEL); }
    const gb = Math.max(at(-h, -L), at(h, -L)), gm = Math.min(at(-h, -L), at(h, -L));
    F.box(-h - .26, h + .26, gm - .35, gb + 1.08, -L - .2, -L + .1, CONC); F.box(-h - .29, h + .29, gb + 1.08, gb + 1.14, -L - .23, -L + .13, STEEL);
    // portal frame over the back wall with the name
    for (const s of [-1, 1]) F.box(s * (h + .13) - .05, s * (h + .13) + .05, gb + 1.1, gb + 2.55, -L - .1, -L, DSTEEL);
    F.box(-h - .2, h + .2, gb + 2.5, gb + 2.95, -L - .14, -L + .04, BLUE); F.sign(name, -1.4, 1.4, gb + 2.55, gb + 2.9, -L + .074); { const G = frame(...F.xy(0, -L - .14), -nx, -ny); G.sign(name, -1.4, 1.4, gb + 2.55, gb + 2.9, .034); }
    F.flat(-.5, .5, -L - .08, -L, gb + 2.49, LAMP, WM, false); F.face(-h + .2, h - .2, gb + .86, gb + .92, -L + .106, LAMP, WM);
    F.solid(-h - .13, .1, -h - .13, -L); F.solid(h + .13, .1, h + .13, -L); F.solid(-h - .13, -L, h + .13, -L); F.solid(-h, -.6, h, -.6);
  }

  // ---------- rails on the ground
  function track(ax, ay, bx, by) {
    const L = Math.hypot(bx - ax, by - ay), F = frame(ax, ay, (by - ay) / L, -(bx - ax) / L); // u runs from a to b
    const n = Math.ceil(L / 6);
    for (let i = 0; i < n; i++) { const u0 = L * i / n, u1 = L * (i + 1) / n, g0 = F.h(u0, 0), g1 = F.h(u1, 0);
      const q = (u, w, dv) => F.P(u, (u === u0 ? g0 : g1) + dv, w);
      S.quad(q(u0, -1.5, .05), q(u1, -1.5, .05), q(u1, 1.5, .05), q(u0, 1.5, .05), BALL, [0, 1, 0]);
      for (const w of [-.72, .72]) { for (const s of [-.035, .035]) S.quad(q(u0, w + s, .09), q(u1, w + s, .09), q(u1, w + s, .22), q(u0, w + s, .22), RAIL, s < 0 ? F.nN : F.N); S.quad(q(u0, w - .035, .22), q(u1, w - .035, .22), q(u1, w + .035, .22), q(u0, w + .035, .22), STEEL, [0, 1, 0]); } }
    for (let u = .4; u < L; u += .9) { const g = F.h(u, 0); F.box(u - .12, u + .12, g, g + .1, -1.2, 1.2, SLEEP); }
  }
  // a platform from a to b, `high` above the ground, width w
  function platform(ax, ay, bx, by, w, high) {
    const L = Math.hypot(bx - ax, by - ay), F = frame(ax, ay, (by - ay) / L, -(bx - ax) / L), n = Math.ceil(L / 4), gm = F.h(L / 2, 0), top = gm + high;
    for (let i = 0; i < n; i++) { const u0 = L * i / n, u1 = L * (i + 1) / n, bot = Math.min(F.h(u0, 0), F.h(u1, 0)) - .3;
      F.box(u0, u1, bot, top, -w / 2, w / 2, CONC); for (const s of [-1, 1]) { F.flat(u0, u1, s * (w / 2 - .45) - .06, s * (w / 2 - .45) + .06, top + .008, YEL); F.flat(u0, u1, s * w / 2 - .12, s * w / 2 + .12, top + .012, WHITE); } }
    for (const s of [-1, 1]) F.solid(0, s * w / 2, L, s * w / 2); F.solid(0, -w / 2, 0, w / 2); F.solid(L, -w / 2, L, w / 2);
    return { F, L, top };
  }
  const bench = (F, u, top) => { F.box(u - .9, u + .9, top + .4, top + .46, -.25, .2, col('#7a5232')); F.box(u - .9, u + .9, top + .5, top + .85, -.05, .0, col('#7a5232')); for (const s of [-.75, .75]) F.box(u + s - .04, u + s + .04, top, top + .42, -.2, .15, DSTEEL); };

  // ================= THE ENTRANCES =================
  // Rådhuset (blue line)
  metro(1055.45, -218.81, -.970, .243, 4, 'RÅDHUSET');          // pavilion in Kronobergsparken, west face
  metro(1110.57, -225.73, -.255, -.967, 3.6, 'RÅDHUSET');       // stair house north side of Kungsholmsgatan
  metro(1100.23, -262.50, .263, .965, 3.6, 'RÅDHUSET');         // stair house south side
  metro(1333.43, -121.19, .260, .966, 4.5, 'RÅDHUSET');         // Kungsholmsgatan / Scheelegatan
  metro(1385.39, -233.04, .970, -.243, 4, 'RÅDHUSET');          // pavilion at Kungsklippan
  // Fridhemsplan (green and blue)
  metro(389.34, -6.93, .087, -.996, 5, 'FRIDHEMSPLAN');         // Drottningholmsvägen
  metro(372.69, 14.09, -.900, .437, 4.5, 'FRIDHEMSPLAN');       // S:t Eriksgatan
  metro(441.58, 118.45, .259, .966, 4.5, 'FRIDHEMSPLAN');       // Fleminggatan
  metro(87.73, -12.02, -.997, -.081, 4, 'FRIDHEMSPLAN');        // Mariebergsgatan
  // Stadshagen (blue)
  metro(-324.98, 491.43, .035, -.999, 4.5, 'STADSHAGEN');
  metro(-320.12, 495.00, .999, .034, 3.4, 'STADSHAGEN');
  metro(-473.07, 673.53, -.663, -.749, 4.5, 'STADSHAGEN');
  // Thorildsplan (green)
  metro(-369.01, -58.88, .062, -.998, 5, 'THORILDSPLAN');
  stairs(-367, -151, -.11, -1, 'THORILDSPLAN');
  stairs(-383, -138, -1, -.09, 'THORILDSPLAN');
  { // platform between the two tracks in the cutting, with the modular white roof and the pixel tiles
    track(-457, -89.3, -352, -90.6); track(-457, -98.7, -352, -98.2);
    const { F, L, top } = platform(-449, -94, -390, -94, 5.4, .95);
    for (let u = 2; u < 46; u += 4.4) {
      F.box(u - .09, u + .09, top, top + 3, -.09, .09, DSTEEL);
      for (const s of [-1.5, 1.5]) { const c = [F.P(u - 2.1, top + 3, s - 1.45), F.P(u + 2.1, top + 3, s - 1.45), F.P(u + 2.1, top + 3, s + 1.45), F.P(u - 2.1, top + 3, s + 1.45)], a = F.P(u, top + 3.55, s);
        for (let i = 0; i < 4; i++) S.quad(c[i], c[(i + 1) % 4], a, a, WHITE, [0, 1, 0]); F.flat(u - 2.1, u + 2.1, s - 1.45, s + 1.45, top + 2.99, STEEL, S, false); F.flat(u - .6, u + .6, s - .08, s + .08, top + 2.97, LAMP, WM, false); }
    }
    for (const u of [9, 27]) bench(F, u, top);
    for (const u of [13.2, 35.2]) for (const s of [-1, 1]) { const G = frame(...F.xy(u, -s * .2), 0, s); G.box(-1.6, 1.6, top + 2.3, top + 2.75, -.1, -.03, BLUE); G.sign('THORILDSPLAN', -1.55, 1.55, top + 2.33, top + 2.72, 0); }
    // the small ticket hall at the east end
    F.box(48, L, top, top + 3, -2.3, 2.3, TILE); F.box(47.8, L + .2, top + 3, top + 3.18, -2.5, 2.5, DSTEEL);
    for (const s of [-1, 1]) { const G = frame(...F.xy((48 + L) / 2, s * 2.3), 0, s); for (let u = -4.8; u < 4; u += 1.9) G.sign('PIX', u, u + 1.8, top + .4, top + 2.2, .04); G.sign('THORILDSPLAN', -1.6, 1.6, top + 2.4, top + 2.8, .045); G.sign('T', 4.3, 4.9, top + 2.3, top + 2.9, .045); }
    { const G = frame(...F.xy(48, 0), -1, 0); for (const u of [-1.1, .05]) { G.face(u + .05, u + 1, top + .1, top + 2.2, .04, GLASS, GL); G.box(u, u + .05, top, top + 2.3, .02, .1, FRAME); G.box(u + 1, u + 1.05, top, top + 2.3, .02, .1, FRAME); G.box(u, u + 1.05, top + 2.2, top + 2.3, .02, .11, FRAME); G.box(u + .8, u + .84, top + .9, top + 1.4, .1, .14, STEEL); } }
  }
  // Kristineberg (green): the station house below the track, the platform up on the bank
  metro(-1109.96, 56.73, .329, .944, 4.5, 'KRISTINEBERG');
  { const a = [-1092, 37.4], b = [-1058, 24.2], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
    const { F, top } = platform(...a, ...b, 4, .9);
    for (let u = 3; u < L - 2; u += 6) { F.box(u - .07, u + .07, top, top + 2.8, -.07, .07, DSTEEL); F.box(u - .05, u + .05, top + 2.72, top + 2.82, -1.6, 1.6, DSTEEL); }
    F.box(1, L - 1, top + 2.82, top + 2.96, -1.8, 1.8, col('#8b9296')); for (const s of [-1.8, 1.8]) F.box(1, L - 1, top + 2.8, top + 3, s - .04, s + .04, DSTEEL);
    for (let u = 4; u < L - 2; u += 5) F.flat(u - .6, u + .6, -.1, .1, top + 2.81, LAMP, WM, false);
    bench(F, 12, top); bench(F, 24, top);
    for (const s of [-1, 1]) { const G = frame(...F.xy(L / 2, -s * .25), s * nx, s * ny); G.box(-1.6, 1.6, top + 2.2, top + 2.65, -.1, -.03, BLUE); G.sign('KRISTINEBERG', -1.55, 1.55, top + 2.23, top + 2.62, 0); }
  }

  // T poles on the pavement by the entrances
  for (const [x, y, nx, ny] of [[1051.6, -221.6, .24, .97], [1114.2, -228.4, .97, -.26], [1096.8, -259.8, .97, -.26], [1336.8, -119.8, .97, -.26], [1386.6, -229.6, .24, .97], [393.6, -10.2, 1, .09], [446.2, 119.6, .97, -.26], [85.8, -15.6, .08, -1], [-321.6, 488.6, 1, .03], [-477.4, 674.4, -.75, .66], [-365.2, -61.6, 1, .06], [-364.6, -148.6, -.11, -1], [-386.4, -135.6, -1, -.09], [-1100, 53.2, .94, -.33]]) pole(x, y, nx, ny);
  { const F = frame(372.69, 14.09, -.900, .437); F.flag('T', -2.45, F.h(0, .5) + 3.4, .5, .85); } // S:t Eriksgatan: no room for a pole

  // ================= GARAGES =================
  ramp(1138.7, -99.9, .27, .963, 4.2, 'RÅDHUSGARAGET', true, 7);
  garage(1188.05, 115.24, .970, -.243, 3.6, 'P-HUS FLEMINGGATAN', false);
  garage(660.92, 166.88, .961, -.276, 3.6, 'FLEMINGG./S:T ERIKSG.', true);
  garage(184.99, -121.02, -.371, -.929, 3.8, 'SYSSLOMANSGARAGET', false);
  garage(685.68, 266.09, .961, -.277, 3.6, 'FRIDHEMSPLAN GARAGE', true);
  garage(1478.76, -7.96, .243, .970, 3.6, 'FLEMINGGATAN 3', false);
  garage(1326.98, -153.99, .965, -.262, 3.6, 'PIPERSGARAGET', true);
  garage(-457.93, -597.88, .998, -.060, 3.6, 'DN-HUSET PARKERING', true);
  garage(-681.64, 549.97, .996, -.086, 3.8, 'LINDHAGEN PARKERING', true);
  garage(-552.73, 636.97, -.995, .099, 3.6, 'PRIVAT GARAGE', false);
  garage(-647.82, 497.98, .996, -.086, 3.6, 'PARKERINGSHUS', true);
  garage(-654.98, 571.32, -.059, -.998, 3.6, 'PARKERING', false);
  garage(566.08, 349.26, .299, .954, 3.6, 'VÄSTERMALMSGARAGET', true);
  garage(88.09, 2.17, -.958, .288, 3.4, 'GARAGE 12', false);
  garage(-286.83, 251.47, .698, .717, 3.6, 'LINDHAGENSGARAGET', true);
  ramp(20, 638, .707, .707, 4.6, 'IGELDAMMSGARAGET', true, 1.6, 2.5);   // straight into the rock
  garage(32.16, 222.96, .967, -.256, 3.8, 'AMBULANSINFART', true);
  garage(-27.71, 244.72, .264, .965, 3.8, 'AMBULANSUTFART', false);
  { // P-Snurran: the round garage with its spiral
    const x = 308.2, y = 940.3, R = 7.7, g = hAt(x, y), n = 28;
    for (let i = 0; i < n; i++) { const a = (i + .5) / n * Math.PI * 2, F = frame(x + Math.cos(a) * R, y + Math.sin(a) * R, Math.cos(a), Math.sin(a)), h = R * Math.tan(Math.PI / n);
      F.box(-h, h, g - .4, g + .5, -.25, .02, CONCD);
      for (let j = 0; j < 3; j++) { const v = g + .5 + j * 2.7; F.box(-h - .03, h + .03, v + 1.35, v + 2.7, -.3, .03, j % 2 ? CONC : CONC.clone().multiplyScalar(.95)); F.face(-h, h, v, v + 1.35, -.6, DARK); F.face(-h + .2, h - .2, v + 1.2, v + 1.27, -.55, LAMP, WM); F.box(-.08, .08, v, v + 1.35, -.2, -.02, CONCD); }
      F.box(-h - .04, h + .04, g + 8.6, g + 8.75, -.34, .09, CONCD);
      F.solid(-h, 0, h, 0); }
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, p = t => [x + Math.cos(t) * R, g + 8.62, -(y + Math.sin(t) * R)]; S.quad([x, g + 8.62, -y], p(a), p(b), [x, g + 8.62, -y], col('#5d554f'), [0, 1, 0]); }
    ramp(316.6, 942.1, .976, .217, 3.6, 'P-SNURRAN', true, 1.5, 1.2);
  }

  // ================= materials =================
  const lit = (m, key, glsl) => { m.onBeforeCompile = sh => { sh.uniforms.uNt = LOOK.U.night; sh.fragmentShader = 'uniform float uNt;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', glsl + '\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'tbana_' + key; return m; };
  const solidM = new THREE.MeshLambertMaterial({ vertexColors: true }); if (LOOK.detail) LOOK.detail(solidM);
  S.mesh(solidM, true);
  GL.mesh(lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .18, metalness: .3 }), 'glass', 'outgoingLight += vec3(1., .72, .42) * uNt * .27;'), false);
  WM.mesh(lit(new THREE.MeshLambertMaterial({ vertexColors: true }), 'warm', 'outgoingLight += diffuseColor.rgb * vec3(1.5, 1.25, .95) * uNt;'), false);
  SG.mesh(lit(new THREE.MeshLambertMaterial({ map: tex, alphaTest: .5 }), 'sign', 'outgoingLight += diffuseColor.rgb * uNt * .75;'), false);
}
