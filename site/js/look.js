// The game's surface look: facade textures with masks, and small shader additions for walls, roofs, sky, water, ground and leaves.
// Every window texture comes with a mask: R = keep the texture's own colour (not tinted by the wall), G = glass, B = window sash (takes the house's sash colour).
import * as THREE from 'three';

export const U = { // shared by all materials
  night: { value: 0 }, wet: { value: 0 }, winter: { value: 0 }, hz: { value: new THREE.Color('#dbeaf0') }, zn: { value: new THREE.Color('#4f93cf') },
  sunC: { value: new THREE.Color(1, 1, 1) }, sunD: { value: new THREE.Vector3(0, 1, 0) }, time: { value: 0 }, day: { value: 1 },
  lamp: { value: null }, lampR: { value: new THREE.Vector4(0, 0, 1, 1) } };
U.lamp.value = (() => { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); t.needsUpdate = true; return t; })();

const N = 256, HR = 2; // drawn in 256 units, painted at twice that
export const NOISE = `
float h21(vec2 p){ uvec2 v = floatBitsToUint(p + 0.5) * 1664525u + 1013904223u; v.x += v.y * 1664525u; v.y += v.x * 1664525u; v ^= v >> 16u; v.x += v.y * 1664525u; v.y += v.x * 1664525u; v ^= v >> 16u; return float(v.x >> 8) / 16777216.; }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
`;

// ---------- window textures
export function windowTextures(aniso) {
  const OUT = {};
  const make = (name, draw) => {
    const c = document.createElement('canvas'), m = document.createElement('canvas'), hc = document.createElement('canvas'), rects = []; c.width = c.height = m.width = m.height = hc.width = hc.height = N * HR;
    const x = c.getContext('2d'), y = m.getContext('2d', { willReadFrequently: true }), z = hc.getContext('2d', { willReadFrequently: true }); for (const q of [x, y, z]) q.scale(HR, HR); x.fillStyle = '#fff'; x.fillRect(0, 0, N, N); y.fillStyle = '#000'; y.fillRect(0, 0, N, N); z.fillStyle = 'rgb(96,96,96)'; z.fillRect(0, 0, N, N); // z: how far each part stands out from the wall
    const lift = (s, v) => { z.fillStyle = `rgb(${v},${v},${v})`; shape(z, s); };
    const shape = (g, s) => { g.beginPath();
      if (s.arch) { const [a, b, w, h, r] = s.arch; const k = r == null ? w / 2 : r; g.moveTo(a, b + h); g.lineTo(a, b + k); if (r == null) g.arc(a + w / 2, b + k, w / 2, Math.PI, 0); else g.quadraticCurveTo(a + w / 2, b - k * .75, a + w, b + k); g.lineTo(a + w, b + h); }
      else if (s.poly) s.poly.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]));
      else g.rect(...s.rect);
      g.closePath(); g.fill(); };
    const put = (s, col, mask, v) => { x.fillStyle = col; shape(x, s); if (v != null) lift(s, v); if (mask) { y.fillStyle = mask; shape(y, s); } };
    const T = {
      trim: (s, col = '#f3eee2', keep = 190) => put(s, col, `rgb(${keep},0,0)`, s.lift || 190), // stone or plaster surround
      sash: s => put(s, '#ffffff', 'rgb(255,0,255)', 90), glass: s => { put(s, '#26343d', 'rgb(255,255,0)', 40); const q = s.rect || s.arch; if (q) rects.push([q[0] / N, 1 - (q[1] + q[3]) / N, (q[0] + q[2]) / N, 1 - q[1] / N]); }, lift, rects,
      keep: (s, col) => put(s, col, 'rgb(255,0,0)'), shade: (s, a, col = '40,30,25') => { x.fillStyle = `rgba(${col},${a})`; shape(x, s); },
      light: (s, a) => { x.fillStyle = `rgba(255,255,255,${a})`; shape(x, s); }, x, y };
    draw(T);
    const W = N * HR, a = y.getImageData(0, 0, W, W).data, b = z.getImageData(0, 0, W, W).data, d = new Uint8Array(W * W * 4); for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const o = (j * W + i) * 4, q = ((W - 1 - j) * W + i) * 4; d[q] = a[o]; d[q + 1] = a[o + 1]; d[q + 2] = a[o + 2]; d[q + 3] = b[o]; }
    const t = new THREE.CanvasTexture(c), k = new THREE.DataTexture(d, W, W, THREE.RGBAFormat); k.generateMipmaps = true; k.minFilter = THREE.LinearMipmapLinearFilter; k.magFilter = THREE.LinearFilter; k.needsUpdate = true;
    for (const q of [t, k]) { q.wrapS = q.wrapT = THREE.RepeatWrapping; q.anisotropy = aniso; }
    t.colorSpace = THREE.SRGBColorSpace; t.userData = { mask: k, rects }; OUT[name] = t;
  };
  // a casement window: sash, two or more lights, a transom, a shadow under the head and reveal
  const casement = (T, a, b, w, h, o = {}) => {
    const S = q => o.arch ? { arch: q } : { rect: q }, f = o.f || 7;
    T.shade(S([a - 5, b - 4, w + 12, h + 8]), .13);
    T.sash(S([a, b, w, h])); T.glass(S([a + f, b + f, w - 2 * f, h - 2 * f]));
    const cols = o.cols || 2; for (let i = 1; i < cols; i++) T.sash({ rect: [a + w * i / cols - 3.5, b + (o.arch ? 3 : 0), 7, h - (o.arch ? 3 : 0)] });
    if (o.transom) T.sash({ rect: [a, b + h * o.transom - 3.5, w, 7] });
    for (const q of o.bars || []) T.sash({ rect: [a, b + h * q - 1.8, w, 3.6] });
    T.shade(o.arch ? { arch: [a, b, w, f + 9, null] } : { rect: [a, b, w, f + 5] }, .28, '20,20,25'); T.shade({ rect: [a, b + (o.arch ? w / 2 : 0), 5, h - (o.arch ? w / 2 : 0)] }, .2, '20,20,25');
  };
  const sill = (T, a, b, w) => { T.shade({ rect: [a - 2, b + 9, w + 4, 9] }, .15); T.trim({ rect: [a - 5, b, w + 10, 9] }, '#e4ddcf', 200); T.shade({ rect: [a + 4, b + 18, w - 8, 22] }, .035); };
  // jugend: arched head with a plaster surround
  make('townA', T => { T.trim({ arch: [70, 28, 116, 180] }, '#f7f2e8', 120); T.shade({ arch: [78, 36, 100, 172] }, .12); casement(T, 84, 42, 88, 158, { arch: 1, transom: .34 }); sill(T, 74, 200, 108); });
  // 1880s: straight window with a small pediment, keystones and a panel under the sill
  make('townB', T => { T.shade({ poly: [[62, 52], [128, 20], [194, 52], [194, 58], [62, 58]] }, .16); T.trim({ poly: [[62, 48], [128, 16], [194, 48]] }); T.shade({ poly: [[84, 44], [128, 24], [172, 44]] }, .14); T.trim({ rect: [66, 48, 124, 9] });
    T.trim({ rect: [72, 57, 112, 146] }, '#f3eee2', 170); T.shade({ rect: [78, 57, 100, 7] }, .18); casement(T, 84, 64, 88, 136, { transom: .33 }); sill(T, 72, 200, 112); for (const q of [80, 160]) T.trim({ rect: [q, 209, 14, 14] }, '#e4ddcf', 170); });
  // 1920s classicism and funkis: plain openings straight in the plaster
  make('funkis', T => { casement(T, 66, 70, 124, 122, { cols: 3 }); sill(T, 64, 192, 128); });
  make('funkisT', T => { casement(T, 40, 66, 176, 122, { cols: 3 }); sill(T, 38, 188, 180); });
  make('french', T => { T.trim({ rect: [76, 22, 104, 216] }, '#f7f2e8', 150); casement(T, 84, 30, 88, 206, { transom: .27, bars: [.62] }); T.keep({ rect: [74, 158, 108, 6] }, '#23272a'); for (let k = 78; k < 180; k += 10) T.keep({ rect: [k, 158, 3.4, 74] }, '#23272a'); T.keep({ rect: [74, 226, 108, 6] }, '#23272a'); });
  make('classic', T => { T.trim({ rect: [64, 26, 128, 10] }); T.shade({ rect: [68, 36, 120, 6] }, .16); T.trim({ rect: [74, 36, 108, 172] }, '#f7f2e8', 200); casement(T, 84, 46, 88, 154, { bars: [.33, .66] }); sill(T, 72, 206, 112); });
  // ground floors
  const courses = (T, y0, y1, d, a, blocks) => { let r = 0; for (let v = y0; v < y1; v += d, r++) { T.lift({ rect: [0, v, N, 3] }, 30); if (blocks) for (let u = (r % 2) * 32; u < N; u += 64) T.lift({ rect: [u, v, 2.6, d] }, 30); T.shade({ rect: [0, v, N, 3] }, a); T.light({ rect: [0, v + 3, N, 1.6] }, .22); if (blocks) for (let u = (r % 2) * 32; u < N; u += 64) T.shade({ rect: [u, v, 2.6, d] }, a * .8); } };
  const base = (T, y) => { T.shade({ rect: [0, y, N, N - y] }, .34, '48,48,52'); T.light({ rect: [0, y, N, 4] }, .3); for (let u = 20; u < N; u += 78) T.shade({ rect: [u, y + 4, 2.4, N - y] }, .22); };
  make('plinth', T => { courses(T, 12, 206, 27, .2, true); T.light({ rect: [0, 0, N, 8] }, .3); T.shade({ rect: [0, 8, N, 5] }, .25); T.shade({ arch: [62, 36, 132, 172] }, .1); casement(T, 76, 50, 104, 150, { arch: 1, transom: .36 }); sill(T, 66, 198, 124); base(T, 210); });
  make('granite', T => { courses(T, 30, 206, 44, .1, false); casement(T, 74, 58, 108, 126, { transom: .3 }); sill(T, 70, 184, 116); base(T, 208); });
  make('classicBase', T => { courses(T, 12, 246, 30, .15, false); casement(T, 84, 64, 88, 116, { bars: [.5] }); sill(T, 78, 180, 100); base(T, 214); });
  make('shop', T => { T.keep({ rect: [0, 0, N, N] }, '#d8d3c8'); T.sash({ rect: [0, 10, N, 48] }); T.shade({ rect: [0, 54, N, 5] }, .4); T.shade({ rect: [0, 59, N, 9] }, .3); T.keep({ rect: [0, 214, N, 42] }, '#6e6c69'); T.keep({ rect: [0, 212, N, 5] }, '#99968f');
    for (const [a, w] of [[12, 112], [132, 112]]) { T.sash({ rect: [a, 64, w, 150] }); T.glass({ rect: [a + 5, 69, w - 10, 140] }); T.sash({ rect: [a, 96, w, 4] }); } });
  make('office', T => { T.shade({ rect: [0, 54, N, 6] }, .2); T.glass({ rect: [0, 60, N, 124] }); T.rects.length = 0; for (const u of [0, 64, 128, 192]) T.rects.push([u / N, 1 - 184 / N, (u + 64) / N, 1 - 60 / N]); for (const u of [0, 64, 128, 192]) T.keep({ rect: [u - 3, 60, 6, 124] }, '#aeb6bb'); T.keep({ rect: [0, 57, N, 5] }, '#aeb6bb'); T.keep({ rect: [0, 182, N, 6] }, '#c3c9cc'); T.shade({ rect: [0, 188, N, 6] }, .14); for (const u of [126]) T.shade({ rect: [u, 0, 2.5, 54] }, .12), T.shade({ rect: [u, 194, 2.5, 62] }, .12); });
  make('hut', T => { for (let u = 0; u < N; u += 16) T.shade({ rect: [u, 0, 2.5, N] }, .16); T.trim({ rect: [82, 72, 92, 96] }, '#fbf8ef', 255); casement(T, 90, 80, 76, 80, { bars: [.5] }); });
  // houses from the 2000s: tall windows cut straight into the wall, in an uneven rhythm; and office grids with deep piers
  const slot = (T, a, b, w, h, cols = 1) => { T.shade({ rect: [a - 3, b - 3, w + 6, h + 6] }, .2, '25,25,30'); T.sash({ rect: [a, b, w, h] }); T.glass({ rect: [a + 5, b + 5, w - 10, h - 10] }); for (let i = 1; i < cols; i++) T.sash({ rect: [a + w * i / cols - 2.5, b, 5, h] }); T.shade({ rect: [a, b, w, 9] }, .3, '20,20,25'); T.trim({ rect: [a - 2, b + h, w + 4, 4] }, '#b9bcbd', 230); };
  const joints = T => { T.shade({ rect: [0, 252, N, 2.5] }, .1); };
  make('modA', T => { joints(T); slot(T, 22, 50, 58, 166); slot(T, 142, 74, 92, 104, 2); });
  make('modB', T => { joints(T); slot(T, 26, 78, 84, 100, 2); slot(T, 152, 44, 74, 176, 2); });
  make('grid', T => { T.shade({ rect: [0, 224, N, 4] }, .16); for (const u of [10, 95, 180]) { T.shade({ rect: [u - 3, 26, 72, 196] }, .22, '25,25,30'); T.keep({ rect: [u, 28, 66, 192] }, '#3b4247'); T.glass({ rect: [u + 4, 32, 58, 140] }); T.keep({ rect: [u + 4, 176, 58, 40] }, '#59646b'); T.shade({ rect: [u, 28, 66, 12] }, .3, '20,20,25'); T.shade({ rect: [u, 28, 8, 192] }, .22, '20,20,25'); } });
  // shop fronts under vaults: round-headed openings in a rusticated ground floor
  make('shopV', T => { courses(T, 12, 224, 27, .16, true); T.light({ rect: [0, 0, N, 8] }, .3); T.shade({ rect: [0, 8, N, 5] }, .25); for (const a of [14, 142]) { T.trim({ arch: [a - 7, 42, 114, 180] }, '#d9d2c4', 60); T.shade({ arch: [a - 2, 47, 104, 175] }, .3); T.sash({ arch: [a, 50, 100, 172] }); T.glass({ arch: [a + 6, 56, 88, 160] }); T.sash({ rect: [a, 98, 100, 7] }); T.sash({ rect: [a + 46.5, 104, 6, 116] }); T.shade({ arch: [a, 50, 100, 16, 50] }, .2, '20,20,25'); } base(T, 226); });
  const bricks = T => { const r = i => { const v = Math.sin(i * 91.7) * 4375.5; return v - Math.floor(v); }; let i = 0; for (let v = 0, k = 0; v < N; v += 8, k++) for (let u = (k % 2) * -8; u < N; u += 16, i++) { const q = r(((u + N) % N) / 8 + k * 37); T.shade({ rect: [u, v, 16, 8] }, q * .16, '60,25,15'); } for (let v = 0; v < N; v += 8) T.light({ rect: [0, v, N, 1.3] }, .3); for (let v = 0, k = 0; v < N; v += 8, k++) for (let u = (k % 2) * 8; u < N; u += 16) T.light({ rect: [u, v, 1.3, 8] }, .26); };
  make('tbrick', T => { bricks(T); T.shade({ rect: [72, 46, 112, 14] }, .22, '70,25,15'); casement(T, 78, 58, 100, 138, { transom: .33 }); sill(T, 74, 196, 108); });
  make('tbrickA', T => { bricks(T); T.shade({ arch: [68, 30, 120, 60] }, .24, '70,25,15'); casement(T, 78, 40, 100, 158, { arch: 1, transom: .36 }); sill(T, 74, 198, 108); });
  make('tbrickM', T => { bricks(T); slot(T, 26, 72, 80, 110, 2); slot(T, 150, 46, 66, 172); });
  // Stadshuset: dark, hand-made brick, tall slender windows in white stone, a frieze of small arched ones under the eaves (one 4 m bay, 26 m high)
  const munk = T => { const r = i => { const v = Math.sin(i * 91.7) * 4375.5; return v - Math.floor(v); }; T.x.fillStyle = '#93503b'; T.x.fillRect(0, 0, N, N); let i = 0; for (let v = 0; v < N; v += .8) for (let u = -8 + (Math.round(v / .8) % 2) * 9; u < N; u += 18, i++) { const q = r(i); T.shade({ rect: [u, v, 17.4, .8] }, q * .30, q > .5 ? '40,14,10' : '150,80,50'); } T.shade({ rect: [0, 240, N, 16] }, .75, '120,116,108'); T.shade({ rect: [0, 239, N, .8] }, .4); T.lift({ rect: [0, 240, N, 16] }, 150); };
  const lancet = (T, a, b, w, h) => { T.trim({ rect: [a - 9, b, w + 18, h] }, '#d9d0bf', 255); T.trim({ poly: [[a - 16, b], [a + w / 2, b - 11], [a + w + 16, b]] }, '#d9d0bf', 255); T.glass({ rect: [a, b + 1.5, w, h - 2.5] }); T.keep({ rect: [a + w / 2 - 3, b + 1.5, 6, h - 2.5] }, '#cfc6b5'); for (let k = 1; k < 7; k++) T.keep({ rect: [a, b + h * k / 7, w, .7] }, '#cfc6b5'); };
  const frieze = T => { for (const c of [64, 192]) { T.trim({ rect: [c - 27, 49, 54, 27] }, '#d9d0bf', 255); T.trim({ rect: [c - 20, 46, 40, 4] }, '#d9d0bf', 255); T.glass({ rect: [c - 17, 50, 34, 24] }); T.keep({ rect: [c - 2, 50, 4, 24] }, '#cfc6b5'); } T.shade({ rect: [0, 28, N, 1.4] }, .35); T.light({ rect: [0, 25, N, 3] }, .2); T.light({ rect: [0, 90, N, 1.2] }, .2); };
  make('stadshus', T => { munk(T); lancet(T, 100, 113, 56, 102); frieze(T); });
  make('stadshusS', T => { munk(T); T.keep({ rect: [0, 205, N, 35] }, '#1b1512'); T.keep({ rect: [0, 203, N, 3] }, '#d2c9b8'); T.keep({ rect: [0, 205, 22, 35] }, '#cfc5b3'); T.keep({ rect: [234, 205, 22, 35] }, '#cfc5b3'); lancet(T, 100, 113, 56, 66); frieze(T); });
  return OUT;
}
// flower boxes, advent stars and candle bridges: one shared picture, placed by the shader in some windows only
function extras() {
  const c = document.createElement('canvas'); c.width = 1536; c.height = 512; const x = c.getContext('2d'); x.scale(2, 2); let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  { const g = x.createLinearGradient(0, 186, 0, 206); g.addColorStop(0, '#5d4030'); g.addColorStop(.15, '#7a5a44'); g.addColorStop(1, '#46301f'); x.fillStyle = g; x.fillRect(82, 187, 92, 18);
    for (let i = 0; i < 900; i++) { const a = 80 + R() * 96, d = R(), b = 192 - d * 26 * (.6 + .4 * Math.sin(a * .21)) + (R() < .16 ? R() * 16 : 0), v = 38 + R() * 60 * (.4 + d); x.fillStyle = `rgb(${v * .72 | 0},${v * 1.15 | 0},${v * .42 | 0})`; x.save(); x.translate(a, b); x.rotate(R() * 6.3); x.beginPath(); x.ellipse(0, 0, 2.5, 1.2, 0, 0, 7); x.fill(); x.restore(); }
    for (let i = 0; i < 74; i++) { const a = 82 + R() * 92, b = 190 - R() * 28, c0 = ['190,34,48', '214,70,92', '236,228,222', '200,44,40'][Math.floor(a / 23) % 4], k = 5 + R() * 5 | 0; for (let q = 0; q < k; q++) { const l = .75 + R() * .35; x.fillStyle = `rgb(${c0.split(',').map(v => Math.min(255, v * l) | 0)})`; x.beginPath(); x.arc(a + (R() - .5) * 5, b + (R() - .5) * 4, .9 + R() * .8, 0, 7); x.fill(); } } }
  { const g = x.createRadialGradient(384, 120, 4, 384, 120, 40); g.addColorStop(0, 'rgba(255,190,100,.6)'); g.addColorStop(1, 'rgba(255,170,80,0)'); x.fillStyle = g; x.fillRect(340, 76, 88, 88); x.fillStyle = '#ffc766'; x.beginPath(); for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2 - Math.PI / 2, r = k % 2 ? 11 : 27; x.lineTo(384 + Math.cos(a) * r, 120 + Math.sin(a) * r); } x.fill(); }
  { const o = 640; x.fillStyle = '#e8d5b0'; x.fillRect(o - 30, 188, 60, 5); for (let k = -3; k <= 3; k++) { const h = (4 - Math.abs(k)) * 7; x.fillRect(o + k * 9 - 1.5, 188 - h, 3, h); const g = x.createRadialGradient(o + k * 9, 180 - h, 0, o + k * 9, 180 - h, 9); g.addColorStop(0, 'rgba(255,240,190,1)'); g.addColorStop(.3, 'rgba(255,205,110,.9)'); g.addColorStop(1, 'rgba(255,170,70,0)'); x.fillStyle = g; x.fillRect(o + k * 9 - 9, 171 - h, 18, 18); x.fillStyle = '#e8d5b0'; } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
let EX = null;
let LOW = false; export const setLow = v => { LOW = v; };
const blank = (c = [90, 84, 76, 0]) => { const t = new THREE.DataTexture(new Uint8Array(c), 1, 1); t.needsUpdate = true; return t; };
export const ROOMS = { splate: { value: blank() }, hplate: { value: blank() }, shop: { value: blank() }, front: { value: blank() }, day: { value: blank() }, eve: { value: blank() }, deco: { value: blank() }, sdep: { value: blank([255, 255, 255, 255]) }, hdep: { value: blank([255, 255, 255, 255]) } };
export function loadRooms(aniso) { // interiors rendered beforehand with real light, see rooms/README in the repository
  const L = new THREE.TextureLoader(); return Promise.all([['shop', 'shops_room.jpg'], ['front', 'shops_front.webp'], ['day', 'homes_day.jpg'], ['eve', 'homes_eve.jpg'], ['deco', 'homes_front.webp'], ['splate', 'shops_empty.jpg'], ['hplate', 'homes_empty.jpg'], ['sdep', 'shops_depth.png'], ['hdep', 'homes_depth.png']].map(([k, f]) => L.loadAsync('assets/rooms/' + f).then(t => { if (/depth/.test(f)) { t.generateMipmaps = false; t.colorSpace = THREE.NoColorSpace; t.minFilter = t.magFilter = THREE.NearestFilter; ROOMS[k].value = t; return; } t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(4, aniso); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; ROOMS[k].value = t; }).catch(e => console.warn('room', f))));
}

const chain = (m, key, f) => { const prev = m.onBeforeCompile, pk = m.customProgramCacheKey(); m.onBeforeCompile = (sh, r) => { if (prev) prev.call(m, sh, r); f(sh); }; m.customProgramCacheKey = () => key + '|' + (pk.length > 60 ? 'x' : pk); m.needsUpdate = true; return m; };
const SHARE = 'uniform float uNight, uWinter, uDay, uTime, uWet; uniform vec3 uHz, uZn, uSunC, uSunD; uniform sampler2D uLamp; uniform vec4 uLampR;\nfloat lampAt(vec3 p){ float l = texture2D(uLamp, vec2((p.x - uLampR.x) / uLampR.z, (-p.z - uLampR.y) / uLampR.w)).r; return l * l * 1.3; }\nconst vec3 LAMPC = vec3(1., .69, .36);\n';
const share = sh => Object.assign(sh.uniforms, { uNight: U.night, uWet: U.wet, uWinter: U.winter, uDay: U.day, uTime: U.time, uHz: U.hz, uZn: U.zn, uSunC: U.sunC, uSunD: U.sunD, uLamp: U.lamp, uLampR: U.lampR });
const WPV = sh => { if (!sh.vertexShader.includes('vLW')) sh.vertexShader = 'varying vec3 vLW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 q0 = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nq0 = instanceMatrix * q0;\n#endif\nvLW = (modelMatrix * q0).xyz; }'); };

// windows sit a hand's breadth inside the wall: the opening is looked up along the view ray, and its side shows as a reveal
const PAR = `
vec2 uvP = mUV(), gdx = dFdx(uvP), gdy = dFdy(uvP); vec3 rayU = vec3(0., 0., 1.); vec4 mk = textureGrad(uMask, uvP, gdx, gdy);
{ vec3 pp = -vViewPosition, pa = dFdx(pp), pb = dFdy(pp), W = normalize(pp); vec2 a = dFdx(vMapUv), b = dFdy(vMapUv); float dt = a.x * b.y - a.y * b.x;
  if (abs(dt) > 1e-14) { vec3 T = (pa * b.y - pb * a.y) / dt, B = (pb * a.x - pa * b.x) / dt; float lt = length(T), lb = length(B); vec3 n = normalize(cross(T, B)); gT = T / max(lt, 1e-5); gB = B / max(lb, 1e-5); float dz = max(abs(dot(W, n)), .06); rayU = vec3(dot(W, T) / (lt * lt), dot(W, B) / (lb * lb), 1.) / vec3(dz, dz, 1.); }
  float dist = length(pp), dp = PDEPTH * smoothstep(90., 55., dist);
  if (mk.g + mk.b > .5 && dp > .004) { vec2 u2 = uvP + rayU.xy * dp; vec4 m2 = textureGrad(uMask, u2, gdx, gdy); if (m2.g + m2.b < .4 || floor(u2.x) != floor(uvP.x)) gRev = 1.; else { uvP = u2; mk = m2; } } }
{ float cd = length(vViewPosition), bs = smoothstep(60., 25., cd);
#ifdef LOWQ
bs = 0.;
#endif
if (bs > .01) { vec2 e = max(vec2(1. / 512.), .7 * (abs(gdx) + abs(gdy))); float hx = textureGrad(uMask, uvP + vec2(e.x, 0.), gdx, gdy).a - textureGrad(uMask, uvP - vec2(e.x, 0.), gdx, gdy).a, hy = textureGrad(uMask, uvP + vec2(0., e.y), gdx, gdy).a - textureGrad(uMask, uvP - vec2(0., e.y), gdx, gdy).a; gBump = -(gT * hx + gB * hy) * 1.5 * bs * step(mk.g, .5); } }
diffuseColor *= textureGrad(map, uvP, gdx, gdy);
if (gRev > .5) { diffuseColor.rgb = vec3(.80); mk = vec4(0.); }
`;
// follows the ray through the room and stops where the depth picture says something stands
const MARCH = `
#define PJ(T, CAMD) (.5 + (q0 + rd * (T) - .5) * CAMD / (CAMD + (T)))
#define DZ(PP, DEEP) (textureLod(uDep, (cc0 + clamp(PP, .004, .996)) * cs, 0.).r * DEEP)
#define MARCH(CAMD, DEEP) if (camD < 40.) { float a0 = 0., hit = 0., N0 = clamp(floor(length(rd.xy) * th * mix(75., 14., smoothstep(5., 22., camD))), 16., 72.); for (int i = 1; i <= 72; i++) { float t = th * float(i) / N0; if (t > th + 1e-3) break; float z = DZ(PJ(t, CAMD), DEEP); if (t > z + .02 && z > a0 - .30) { float b0 = t; for (int k = 0; k < 4; k++) { float m = (a0 + b0) * .5; if (m > DZ(PJ(m, CAMD), DEEP) + .02) b0 = m; else a0 = m; } if (b0 - DZ(PJ(b0, CAMD), DEEP) < .24) { hit = 1.; sp = PJ(b0, CAMD); break; } a0 = t; } else a0 = t; } if (hit < .5) emp = smoothstep(.10, .22, th - max(DZ(sp, DEEP), DZ(sp + (.5 - sp) * .035, DEEP))); }
`;
// ---------- walls. aE = height above the ground, distance below the eaves, house seed, 1 where a storey band runs along the bottom
export function facade(m, kind) {
  EX = EX || extras(); const mask = m.map && m.map.userData && m.map.userData.mask, flowers = /^town|^funkis$|^tbrickA?$/.test(kind), shop = kind === 'shop' || kind === 'shopV';
  return chain(m, 'fac' + (mask ? 'M' : '') + (flowers ? 'F' : '') + (shop ? 'S' : '') + (/^(plinth|granite|classicBase|shopV?)$/.test(kind) ? 'G' : ''), sh => {
    share(sh); if (mask) { sh.uniforms.uMask = { value: mask }; sh.uniforms.uEx = { value: EX }; sh.uniforms.uRoom = ROOMS[shop ? 'shop' : 'day']; sh.uniforms.uEve = ROOMS.eve; sh.uniforms.uPlate = ROOMS[shop ? 'splate' : 'hplate']; sh.uniforms.uDep = ROOMS[shop ? 'sdep' : 'hdep']; sh.uniforms.uDeco = ROOMS[shop ? 'front' : 'deco']; sh.uniforms.uRc = { value: Array.from({ length: 4 }, (_, i) => new THREE.Vector4(...(m.map.userData.rects[i] || [9, 9, 9, 9]))) }; }
    WPV(sh);
    sh.vertexShader = 'attribute vec4 aE; varying vec4 vE; flat varying float vS;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvE = aE; vS = aE.z;');
    if (/^(plinth|granite|classicBase|shopV?)$/.test(kind)) sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', PAR);
    else sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', mask ? PAR : '#include <map_fragment>');
    sh.fragmentShader = (LOW ? '#define LOWQ\n' : '') + '#define PDEPTH ' + (LOW ? '.0' : shop ? '.22' : /^(mod|grid)/.test(kind) ? '.24' : '.15') + '\nvarying vec3 vLW; varying vec4 vE; flat varying float vS;\n' + (mask ? 'uniform sampler2D uMask, uEx, uRoom, uEve, uDeco, uDep, uPlate; uniform vec4 uRc[4]; vec3 gT = vec3(0.), gB = vec3(0.), gBump = vec3(0.), gEveC = vec3(0.);\n' : '') + SHARE + NOISE + MARCH + 'float gGlass = 0., gLit = 0.; vec3 gEx = vec3(0.), gRoom = vec3(0.); float gH = 0., gRev = 0.;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `
      float camD = distance(vLW, cameraPosition);
      vec3 wallC = vColor;
      { // plaster is never one flat tone: slow drifts, faint streaks from the eaves, a little grain close up
        vec2 wp = vec2(vLW.x * .8 + vLW.z * .8, vLW.y);
        float drift = vn(wp * vec2(.22, .3)) * .6 + vn(wp * vec2(.9, .7) + 7.) * .4;
        float streak = vn(vec2(wp.x * 2.6, wp.y * .12 + vS * 40.)) * smoothstep(6., .3, vE.y);
        wallC *= 1. + (drift - .5) * .13 - streak * .07 + (vn(wp * 14.) - .5) * .05 * smoothstep(38., 8., camD);
        if (vE.w > .5) { float bv = vMapUvSafe().y; wallC *= bv < .055 ? 1.14 : 1. - .16 * smoothstep(.085, .055, bv); }
      }
      ` + (mask ? `
      vec2 cell = floor(vMapUv), cu = fract(uvP); gH = h21(cell + vS * 57.); float h2 = h21(cell * 1.7 + 11.3 + vS * 31.);
      float hs = fract(vS * 7.31); vec3 sashC = ` + (shop ? `hs < .16 ? vec3(.045, .09, .07) : hs < .3 ? vec3(.62, .57, .47) : hs < .42 ? vec3(.05, .07, .13) : hs < .54 ? vec3(.19, .035, .035) : hs < .66 ? vec3(.36, .37, .36) : hs < .78 ? vec3(.21, .10, .05) : hs < .9 ? vec3(.25, .32, .27) : vec3(.05, .05, .055)` : `hs < .42 ? vec3(.86, .83, .76) : hs < .58 ? vec3(.17, .075, .04) : hs < .7 ? vec3(.06, .11, .08) : hs < .8 ? vec3(.24, .06, .045) : hs < .9 ? vec3(.42, .42, .4) : vec3(.62, .5, .33)`) + `;
      vec3 texC = diffuseColor.rgb; float keep = mk.r;
      texC = mix(texC, texC * sashC, mk.b);
      gGlass = mk.g;
      float near = smoothstep(.09, .03, fwidth(vMapUv.x));
      if (gGlass > .01) { // a real room behind the glass: the ray is followed into a box, and the spot it hits is looked up in a picture of a furnished room
        ` + (shop ? `
        float g3 = floor(vMapUv.x / 3.), kd = vE.w < -1.5 ? floor(-vE.w - 1.5) : floor(h21(vec2(g3, vS * 91.)) * 11.99); vec2 q0 = vec2(vMapUv.x / 3. - g3 + rayU.x * 0., (cu.y - .16) / .64), rd = vec2(rayU.x / 3., rayU.y / .64); q0.x += (uvP.x - vMapUv.x) / 3.;
        vec2 tb = (step(0., rd) - q0) / (rd + vec2(1e-5) * (step(0., rd) * 2. - 1.)); float th = clamp(min(6., min(tb.x, tb.y)), 0., 6.); vec2 hp = q0 + rd * th, sp = .5 + (hp - .5) * 6. / (6. + th);
        vec2 cs = vec2(.5, 1. / 6.), cc0 = vec2(mod(kd, 2.), 5. - floor(kd / 2.)), gx = dFdx(vMapUv) * vec2(1. / 3., 1.56), gy = dFdy(vMapUv) * vec2(1. / 3., 1.56); float sq = min(1., .30 / max(max(length(gx), length(gy)), 1e-6)); gx *= cs; gy *= cs;
        float emp = 0.; MARCH(6., 6.)
        vec3 room = textureGrad(uRoom, (cc0 + clamp(sp, .004, .996)) * cs, gx * .8, gy * .8).rgb; if (emp > .0) room = mix(room, textureGrad(uPlate, (cc0 + clamp(sp, .004, .996)) * cs, gx * .8, gy * .8).rgb, emp);
        { vec2 h1 = q0 + rd * .75; if (h1.x > .002 && h1.x < .998 && h1.y > .002 && h1.y < .998) { vec4 it = textureGrad(uDeco, (cc0 + h1) * cs, gx * .8, gy * .8); room = mix(room, it.rgb, it.a); } }
        gRoom = room * mix(.95, .62, uNight); gEveC = room;` : `
        vec4 rc = uRc[0]; float best = 9., oi = 0.; for (int i = 0; i < 4; i++) { vec4 q = uRc[i]; float d = max(max(q.x - cu.x, cu.x - q.z), max(q.y - cu.y, cu.y - q.w)); if (d < best) { best = d; rc = q; oi = float(i); } }
        float r1 = h21(cell * 1.31 + oi * 3.7 + vS * 77.), r2 = h21(cell * 2.17 + oi * 5.1 + vS * 19. + 3.), pub = step(vS, 0.);
        float fl = step(.5, fract(r1 * 7.7)) * 2. - 1.; vec2 ws = vec2(rc.z - rc.x, rc.w - rc.y), mid = vec2((rc.x + rc.z) * .5, .5);
        vec2 q0 = vec2(.5 + (cu.x - mid.x) * fl, (cu.y - .06) / .86), rd = vec2(rayU.x * fl, rayU.y / .86);
        vec2 tb = (step(0., rd) - q0) / (rd + vec2(1e-5) * (step(0., rd) * 2. - 1.)); float th = clamp(min(4.2, min(tb.x, tb.y)), 0., 4.2); vec2 hp = q0 + rd * th, sp = .5 + (hp - .5) * 4. / (4. + th);
        float kd = ` + (/^(office|grid|stadshusS?)$/.test(kind) ? `20. + floor(r1 * 3.99)` : `pub > .5 ? 20. + floor(r1 * 3.99) : floor(r1 * 19.99)`) + `; vec2 cs = vec2(1. / 6., .25), cc0 = vec2(mod(kd, 6.), 3. - floor(kd / 6.)), gx = dFdx(vMapUv) * cs, gy = dFdy(vMapUv) * cs, su; float emp = 0.; { MARCH(4., 4.2) } su = (cc0 + clamp(sp, .008, .992)) * cs;
        vec3 room = textureGrad(uRoom, su, gx * .8, gy * .8).rgb; gEveC = uNight > .02 ? textureGrad(uEve, su, gx * .8, gy * .8).rgb : room; if (emp > .0) { vec2 pg = vec2(.8, .4); room = mix(room, textureGrad(uPlate, vec2(su.x, .5 + su.y * .5), gx * pg, gy * pg).rgb, emp); gEveC = uNight > .02 ? mix(gEveC, textureGrad(uPlate, vec2(su.x, su.y * .5), gx * pg, gy * pg).rgb, emp) : room; } gRoom = room * mix(.62, .34, smoothstep(.0, 4.2, th));
        float dk = r2 < .14 ? 0. : 1. + floor((r2 - .14) / .86 * 22.99); ` + (/^(office|grid|stadshusS?)$/.test(kind) ? `dk = r2 < .55 ? 0. : r2 < .75 ? 8. : r2 < .9 ? 10. : 9.;` : `if (pub > .5) dk = r2 < .5 ? 0. : r2 < .7 ? 8. : r2 < .85 ? 10. : 13.;`) + `
        vec2 h1 = (cu - rc.xy) / ws + rayU.xy / ws * .10; if (dk > 12.5 && dk < 23.5 && abs(dk - 19.) > .5 && abs(dk - 22.) > .5) { float asp = ws.y * 3.1 / (ws.x * 3.4); if (asp > 1.) h1.y *= asp; else h1.x = .5 + (h1.x - .5) / asp; } if (dk > .5 && h1.x > .003 && h1.x < .997 && h1.y > .003 && h1.y < .997) { vec2 dc = vec2(mod(dk, 6.), 3. - floor(dk / 6.)); if (fl < 0.) h1.x = 1. - h1.x; vec4 it = textureGrad(uDeco, (dc + clamp(h1, .004, .996)) * cs, gx / ws.x * .8, gy / ws.y * .8); gRoom = mix(gRoom, it.rgb * .78, it.a); gEveC = mix(gEveC, it.rgb * vec3(.80, .58, .36), it.a * .9); }`) + `
        texC = mix(texC, gRoom, gGlass);
      }
      diffuseColor.rgb = mix(diffuseColor.rgb * wallC, texC, keep);
      ` + (flowers ? `
      { vec2 dx = dFdx(vMapUv) * vec2(.3333, 1.), dy = dFdy(vMapUv) * vec2(.3333, 1.);
        if (uWinter < .5) { if (gH > .85 && vS > 0.) { vec4 e = textureGrad(uEx, vec2(cu.x / 3., cu.y), dx, dy); diffuseColor.rgb = mix(diffuseColor.rgb, e.rgb, e.a); gGlass *= 1. - e.a; } }
        else if (gH > .72) { float o = gH > .87 ? 1. : 2.; vec4 e = textureGrad(uEx, vec2((cu.x + o) / 3., cu.y), dx, dy); gEx = e.rgb * e.a * gGlass; } }` : '') + `
      gLit = gGlass * step(h21(cell * 2.3 + 5.1 + vS * 13.), ` + (shop ? '.85' : '.42') + `);
      ` : 'diffuseColor.rgb *= wallC;') + `
      ` + (mask && !/^(stadshus|mod|grid|office|shop)/.test(kind) ? `{ // rainwater pipes, one every seventh bay
        float pb = mod(floor(vMapUv.x + .5) + floor(vS * 91.), 7.), pw = max(length(dFdx(vMapUv)), 1e-5), pu = (fract(vMapUv.x + .5) - .5) / .017;
        if (pb < .5 && camD < 160.) { float cyl = sqrt(max(0., 1. - pu * pu)), on = smoothstep(1.08, .92, abs(pu)); diffuseColor.rgb = mix(diffuseColor.rgb * (1. - .3 * smoothstep(2.4, 1., pu) * step(0., pu)), mix(wallC * .62, vec3(.16, .17, .17), step(.5, fract(vS * 3.7))) * (.45 + .75 * cyl), on); gGlass *= 1. - on; } }` : '') + `
      { vec2 wq = vec2(vLW.x * .8 + vLW.z * .8, vLW.y); float dirt = smoothstep(1.3, .0, vE.x) * (.35 + .65 * vn(wq * vec2(1.7, 3.))) + smoothstep(.62, .9, vn(wq * vec2(1.3, .5) + vS)) * .25; diffuseColor.rgb *= mix(vec3(1.), vec3(.66, .62, .56), dirt * .6 * (1. - gGlass)); }
      if (gRev > .5) diffuseColor.rgb *= .72;
      diffuseColor.rgb *= mix(.66, 1., smoothstep(-.1, 1.7, vE.x)) * mix(.74, 1., smoothstep(.0, 1.1, vE.y)); // contact shade at the pavement and under the eaves
      `)
      .replace('void main() {', (mask ? 'vec2 vMapUvSafe(){ return vMapUv; }\nvec2 mUV(){ return ' + (/^(plinth|granite|classicBase|shopV?)$/.test(kind) ? 'vec2(vMapUv.x, max(vMapUv.y, .03))' : 'vMapUv') + '; }' : 'vec2 vMapUvSafe(){ return vec2(.5); }') + '\nvoid main() {')
      .replace('#include <opaque_fragment>', (mask ? `
      { vec3 wn = inverseTransformDirection(normal, viewMatrix), V = normalize(vLW - cameraPosition);
        vec3 rr = reflect(V, normalize(wn + vec3(gH - .5, (h21(cell + 3.) - .5) * .8, fract(gH * 9.) - .5) * .07));
        float bl = smoothstep(.10, .34, rr.y + (vn(vec2(rr.x, rr.z) * 5.) - .5) * .12); // the houses across the street, then the sky above them
        vec3 skyC = mix(uHz, uZn, smoothstep(.05, .75, rr.y)); float cl = smoothstep(.45, .75, vn(rr.xz / (rr.y + .25) * 2.2 + uTime * .01)); skyC = mix(skyC, uHz * 1.08, cl * .6);
        vec3 refl = mix(uHz * vec3(.30, .25, .21), skyC, bl);
        float fr = .13 + .72 * pow(1. - abs(dot(V, wn)), 3.); float glint = pow(max(dot(rr, uSunD), 0.), 420.) * uDay;
        outgoingLight = mix(outgoingLight, gRoom * mix(.035, 1., uDay * (1. - uNight)), gGlass); outgoingLight = mix(outgoingLight, refl, fr * gGlass) + uSunC * glint * 3. * gGlass;
        vec3 warm = mix(vec3(1., .60, .26), vec3(1., .78, .52), fract(gH * 5.7));
        outgoingLight += mix(vec3(1.), warm, .35) * gLit * uNight * (.75 + .5 * h2) * gEveC * ` + (shop ? '1.5' : '1.35') + `;
        outgoingLight += diffuseColor.rgb * LAMPC * lampAt(vLW + wn * 1.2) * uNight * 1.15 * smoothstep(9., 1., vE.x) * (1. - gGlass);
        outgoingLight += gEx * (.35 + 1.0 * uNight); }
      ` : '') + '#include <opaque_fragment>');
    if (mask) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + gBump);');
  });
}
// ---------- roofs: standing seams on sheet metal, courses on red tiles
export function roof(m) {
  return chain(m, 'roof', sh => { WPV(sh);
    sh.vertexShader = 'varying vec3 vRN;\n' + sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvRN = objectNormal;');
    sh.fragmentShader = 'varying vec3 vLW; varying vec3 vRN;\n' + NOISE + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    { vec3 rn = normalize(vRN); rn *= sign(rn.y + 1e-5); vec2 hd = rn.xz; float sl = length(hd), dC = distance(vLW, cameraPosition);
      vec2 t = sl > .05 ? vec2(-hd.y, hd.x) / sl : vec2(.966, .259); float s = dot(vLW.xz, t), fw = fwidth(s);
      float red = smoothstep(.10, .22, diffuseColor.r - diffuseColor.b);
      float seam = smoothstep(.05 + fw, .02, abs(fract(s / .62) - .5) * .62), row = sl > .05 ? smoothstep(.5, .95, fract(vLW.y / max(sl, .2) / .36)) : 0., wave = .5 + .5 * sin(s * 25.);
      float fade = smoothstep(.45, .1, fw);
      diffuseColor.rgb *= 1. + (vn(vLW.xz * .35) - .5) * .16 + (vn(vLW.xz * 2.1) - .5) * .08;
      diffuseColor.rgb *= 1. - fade * mix(seam * .22, (row * .22 + wave * .10), red); }`); });
}
const LAMPG = 'outgoingLight += diffuseColor.rgb * LAMPC * lampAt(vLW) * uNight * 1.45;\n#include <opaque_fragment>';
export function street(m) { return chain(m, 'street', sh => { share(sh); WPV(sh); sh.fragmentShader = 'varying vec3 vLW;\n' + SHARE + sh.fragmentShader.replace('#include <opaque_fragment>', LAMPG); }); }
// ---------- ground: asphalt grain, paving slabs along the street grid, blades in the grass
export function ground(m, hook = '#include <map_fragment>', as = null) { // as: the map of asphalt; cut = everything but the streets
  return chain(m, 'ground' + (as ? as.cut ? 'C' : 'S' : ''), sh => { share(sh); WPV(sh); if (as) { sh.uniforms.uAs = { value: as.tex }; sh.uniforms.uAsR = { value: as.r }; }
    sh.fragmentShader = 'varying vec3 vLW;\nfloat gWet = 0., gPud = 0.;\n' + (as ? 'uniform sampler2D uAs; uniform vec4 uAsR;\n' : '') + SHARE + NOISE + `
    float ridge(vec2 p){ p += (vec2(vn(p * 1.9), vn(p * 1.9 + 31.)) - .5) * 1.1; return abs(vn(p) - .5); }
    ` + sh.fragmentShader.replace(hook, hook + (as ? `
    { float as_ = texture2D(uAs, vec2((vLW.x - uAsR.x) / uAsR.z, (-vLW.z - uAsR.y) / uAsR.w)).r; ${as.cut ? 'if (as_ > .5) discard;' : 'if (uWinter < .5) { vec3 c0 = diffuseColor.rgb; float s1 = max(c0.r, max(c0.g, c0.b)) - min(c0.r, min(c0.g, c0.b)); if (as_ < .97 || (s1 < .10 && dot(c0, vec3(.33)) > .24)) diffuseColor.rgb = vec3(.181, .202, .231); }'} }` : '') + `
    { vec3 g = diffuseColor.rgb; { float L0 = dot(g, vec3(.33)), s0 = max(g.r, max(g.g, g.b)) - min(g.r, min(g.g, g.b)), nz = smoothstep(.16, .08, s0) * (1. - uWinter); if (L0 > .20 && L0 < .62 && g.g - max(g.r, g.b) < .0) g = mix(g, L0 < .40 ? g * (.19 / L0) : g * (.62 / L0), nz); } // the painted ground is soft at the seams: snap it to one side
      vec2 p = vLW.xz; float dC = distance(vLW, cameraPosition), c1 = smoothstep(45., 6., dC), c2 = smoothstep(14., 2.5, dC), L = dot(g, vec3(.33)), green = smoothstep(.03, .12, g.g - max(g.r, g.b) + .02);
      float sat = max(g.r, max(g.g, g.b)) - min(g.r, min(g.g, g.b)), pave = smoothstep(.40, .5, L) * smoothstep(.16, .08, sat) * (1. - uWinter);
      vec2 s0 = mat2(.9659, .2588, -.2588, .9659) * p, q = s0, fw = fwidth(q); q.x += .175 * mod(floor(q.y / .35), 2.);
      vec2 e = abs(fract(q / .35) - .5) * .35, id = floor(q / .35); float jf = smoothstep(.12, .02, max(fw.x, fw.y)), joint = max(smoothstep(.170 - fw.x, .1735, e.x), smoothstep(.170 - fw.y, .1735, e.y)), slab = h21(id);
      float stain = smoothstep(.52, .8, vn(p * .8) * .65 + vn(p * 3.1) * .35), gum = 0.;
      { vec2 gc = floor(p * 2.6), gf = fract(p * 2.6) - .5 - (vec2(h21(gc), h21(gc + 9.)) - .5) * .7; gum = step(.62, h21(gc + 3.)) * smoothstep(.075, .05, length(gf)) * smoothstep(25., 8., dC); }
      vec3 pc = g * vec3(.80, .785, .76) * (1. + (slab - .5) * .20 * smoothstep(70., 15., dC)) * (1. - step(.965, slab) * .16) * (1. + (h21(floor(p * 90.)) - .5) * .16 * c2) * (1. - .30 * stain) * (1. - .34 * gum) * (1. - joint * .46 * jf);
      g = mix(g, pc, pave);
      float asph = smoothstep(.36, .26, L) * smoothstep(.13, .07, sat);
      if (asph > .01) { vec3 a = vec3(dot(g, vec3(.33))) * vec3(1.02, 1., .97) * .80;
        a *= 1. + (vn(p * .16) - .5) * .34 + (vn(p * vec2(.75, .6)) - .5) * .16; // sun-bleached and worn in broad, soft areas
        float gr = h21(floor(p * 70.)), g2 = vn(p * 38.); a *= 1. + ((gr - .5) * mix(.55, .25, uNight) * c2 + (g2 - .5) * .35 * c1); a += .10 * step(.965, gr) * c2 * (1. - .8 * uNight);
        vec2 pq = s0 / vec2(7.5, 4.6), pi = floor(pq), pf = fract(pq) * vec2(7.5, 4.6); float ph = h21(pi + 2.);
        if (ph > .84) { vec2 lo = vec2(h21(pi + 5.) * 3., h21(pi + 6.) * 1.6) + .4, hi = lo + vec2(1.2 + h21(pi + 7.) * 2.4, .7 + h21(pi + 8.) * 1.4); vec2 dd = max(lo - pf, pf - hi); float sd = max(dd.x, dd.y) + (vn(p * 7.) - .5) * .05; a *= mix(1., ph > .92 ? .80 : 1.12, smoothstep(.02, -.02, sd)); a *= 1. - .5 * smoothstep(.05, .015, abs(sd)) * c1; } // where the street was dug up and filled in
        float cm = smoothstep(.46, .62, vn(p * .11 + 40.)), cr = 0.55 * smoothstep(.008 + fwidth(p.x) * .3, .002, ridge(p * .55)) + .7 * smoothstep(.012 + fwidth(p.x), .003, ridge(p * 1.6 + 9.)) * smoothstep(.5, .7, vn(p * .3 + 70.)); a *= 1. - .30 * min(cr, 1.) * cm * smoothstep(40., 10., dC);
        vec2 mc = floor(s0 / 11.), mf = (fract(s0 / 11.) - .5) * 11. - (vec2(h21(mc + 1.), h21(mc + 4.)) - .5) * 7.; float mr = length(mf); if (h21(mc + 12.) > .66 && mr < .42) { float st = step(.5, fract(mf.x * 9.)) * step(.5, fract(mf.y * 9.)); vec3 iron = vec3(.075, .07, .066) * (1. + st * .8 * c1); a = mr < .33 ? iron : mr < .355 ? vec3(.02) : a * .7; gWet = .25 * step(mr, .33); } // manhole covers
        float oil = smoothstep(.70, .86, vn(p * .62 + 13.)) * smoothstep(.35, .7, vn(p * 2.7)); a *= 1. - .17 * oil;
        if (uWet > .01) { float pu = smoothstep(.58 - .10 * uWet, .72 - .06 * uWet, vn(p * .33 + 60.) * .7 + vn(p * 1.3) * .3) * uWet; gPud = pu * asph; a *= mix(1., .56, uWet * (.65 + .35 * vn(p * .8 + 7.))); a = mix(a, a * .55, pu); gWet += asph * uWet * 1.1; }
        g = mix(g, a, asph); gWet += asph * .5; }
      if (uWet > .01) { g *= 1. - .22 * uWet * pave; gWet += pave * uWet * .5; }
      float bl = vn(p * vec2(9., 7.)) * .6 + vn(p * vec2(23., 19.)) * .4, b3 = vn(p * vec2(61., 53.)); vec3 gg = g * mix(vec3(1.), vec3(.44, .40, .35), green * (1. - uWinter)); gg *= 1. + ((bl - .5) * .55 * c1 + (b3 - .5) * .5 * c2 + (vn(p * .4) - .5) * .30); gg = mix(gg, gg * vec3(1.25, 1.08, .8), smoothstep(.55, .8, vn(p * .23 + 5.)) * .6); g = mix(g, gg, green);
      float warm = smoothstep(.06, .14, diffuseColor.r - diffuseColor.b) * (1. - green) * smoothstep(-.02, .02, diffuseColor.r - diffuseColor.g); if (warm > .01 && uWinter < .5) { float g1 = h21(floor(p * 46.)), g2 = vn(p * 21.), g3 = vn(p * 2.3); vec3 sc = g * vec3(.70, .68, .66) * (1. + (g1 - .5) * .55 * c2 + (g2 - .5) * .35 * c1 + (g3 - .5) * .22 + (vn(p * .27) - .5) * .25); sc *= 1. - .22 * smoothstep(.6, .8, vn(p * vec2(1.1, .5) + 20.)); g = mix(g, sc, warm); }
      { vec3 wn = inverseTransformDirection(normalize(vNormal), viewMatrix); float sl = 1. - abs(wn.y), rk = smoothstep(.075, .15, sl + (vn(p * .6) - .5) * .05) * (1. - green * smoothstep(.45, .25, sl)) * (1. - asph * smoothstep(.4, .2, sl)) * (1. - uWinter * smoothstep(.5, .3, sl)), mw = smoothstep(.30, .42, sl); // bare rock where the ground is too steep to pave
        if (rk > .01) { vec3 q3 = vLW; float r1 = vn(q3.xz * .7 + q3.y * .5), r2 = vn(q3.xz * 3.1 + q3.y * 2.), r3 = vn(q3.xz * 13. + q3.y * 9.), cr = smoothstep(.03, .0, abs(vn(q3.xz * .8 + q3.y * 1.4 + 5.) - .5)); vec3 rc = mix(vec3(.23, .205, .19), vec3(.40, .36, .34), r1 * .5 + r2 * .35 + r3 * .15); rc = mix(rc, vec3(.17, .19, .10), smoothstep(.58, .78, vn(q3.xz * .9 + 31.)) * .75); rc *= 1. - .45 * cr; rc *= .85 + .3 * r3; if (mw > .0) { float u = abs(wn.x) > abs(wn.z) ? q3.z : q3.x, row = floor(q3.y / .42), bu = u / .95 + fract(row * .5) + h21(vec2(row, 3.)) * .3; vec2 bf = vec2(fract(bu), fract(q3.y / .42)); vec2 bw = vec2(fwidth(bu), fwidth(q3.y / .42)); float jt = max(smoothstep(.485 - bw.x, .49, abs(bf.x - .5)), smoothstep(.455 - bw.y, .47, abs(bf.y - .5))) * smoothstep(.5, .1, max(bw.x, bw.y)); vec3 st = mix(vec3(.25, .235, .22), vec3(.36, .335, .31), h21(vec2(floor(bu), row))) * (.8 + .4 * vn(vec2(u, q3.y) * 7.)) * (.88 + .24 * vn(vec2(u, q3.y) * 31.)); st *= 1. - .5 * jt; st *= mix(1., .75, smoothstep(.45, .8, vn(vec2(u * 1.6, q3.y * .25)))); rc = mix(rc, st, mw); } // retaining walls: coursed granite
          g = mix(g, rc, rk); } }
      if (uWinter > .5) { float sn = smoothstep(.5, .7, L); g *= 1. + sn * ((vn(p * 1.7) - .5) * .10 + (vn(p * 7.) - .5) * .09 * c1 + (vn(p * 31.) - .5) * .10 * c2); g = mix(g, g * vec3(.93, .97, 1.04), sn); g += sn * step(.9975, h21(floor(p * 60.))) * .35 * c2; }
      diffuseColor.rgb = g; }`).replace('#include <opaque_fragment>', `{ vec3 V = normalize(vLW - cameraPosition), r = reflect(V, vec3(0., 1., 0.)); if (uNight > .05) { vec2 dv = normalize(V.xz); float sh = lampAt(vLW + vec3(dv.x, 0., dv.y) * 5.) + .8 * lampAt(vLW + vec3(dv.x, 0., dv.y) * 11.) + .6 * lampAt(vLW + vec3(dv.x, 0., dv.y) * 19.); outgoingLight += LAMPC * sh * pow(1. - max(-V.y, 0.), 6.) * uNight * (.02 + .13 * gWet + .30 * gPud) * (.55 + .9 * vn(vLW.xz * 1.9)); } float fr = pow(1. - max(-V.y, 0.), 5.) * .30 * gWet; outgoingLight = mix(outgoingLight, mix(uHz, uZn, .25) * mix(.25, .9, uDay), fr); if (uWet > .01) { float f2 = clamp((.10 + .90 * pow(1. - max(-V.y, 0.), 4.)) * gPud * .75 + pow(1. - max(-V.y, 0.), 4.) * .22 * uWet * step(.4, gWet), 0., .85), rip = vn(vLW.xz * 9. + uTime * 1.7) * .5 + vn(vLW.xz * 3. - uTime * .8) * .5; vec3 sk = mix(uHz, uZn, clamp(-V.y * 1.4 + (rip - .5) * .25, 0., 1.)) * mix(.16, .80, uDay); sk *= mix(.55, 1., smoothstep(.03, .35, -V.y + (rip - .5) * .12)); outgoingLight = mix(outgoingLight, sk, f2); outgoingLight += uSunC * .02 * pow(max(dot(r, uSunD), 0.), 60.) * gPud; } }\n` + LAMPG); });
}
// ---------- painted lines: worn by tyres until the asphalt shows through
export function marking(m) {
  return chain(m, 'mark', sh => { share(sh); WPV(sh);
    sh.fragmentShader = 'varying vec3 vLW;\n' + SHARE + NOISE + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    { vec2 p = vLW.xz; float w = vn(p * 1.3) * .45 + vn(p * 9.) * .3 + vn(p * 34.) * .25, k = smoothstep(.44, .74, w); diffuseColor.rgb = mix(diffuseColor.rgb * vec3(.80, .79, .75), vec3(.075), k * .62); diffuseColor.rgb *= .92 + .16 * vn(p * 60.); }`).replace('#include <opaque_fragment>', LAMPG); });
}
// ---------- everything else that is one flat colour: grain, soiling and a little unevenness, in the object's own space
export function detail(m) {
  return chain(m, 'det', sh => { sh.vertexShader = 'varying vec3 vOP; varying vec3 vON;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position; vON = normal;');
    sh.fragmentShader = 'varying vec3 vOP; varying vec3 vON;\n' + NOISE + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    { vec3 an = abs(vON); vec2 q = an.y > .7 ? vOP.xz : an.x > an.z ? vOP.zy : vOP.xy; float fw = max(fwidth(q.x), fwidth(q.y)); float a = vn(q * .7), b = vn(q * 3.3 + 7.), c = vn(q * vec2(17., 11.)), e = h21(floor(q * 120.)); float st = an.y > .7 ? 0. : vn(vec2(q.x * 5., q.y * .35)); diffuseColor.rgb *= 1. + (a - .5) * .16 + (b - .5) * .14 * smoothstep(.25, .05, fw) + (c - .5) * .12 * smoothstep(.06, .01, fw) + (e - .5) * .07 * smoothstep(.008, .002, fw) - st * .08;
      float gc = smoothstep(.02, .06, diffuseColor.g - diffuseColor.r) * smoothstep(.0, .05, diffuseColor.b - diffuseColor.r + .02) * smoothstep(.10, .2, diffuseColor.g); if (gc > .01) { vec2 hd = vON.xz; float sl = length(hd), s = sl > .05 ? dot(vOP.xz, vec2(-hd.y, hd.x) / sl) : vOP.x, f2 = fwidth(s), sm = smoothstep(.04 + f2, .012, abs(fract(s / .6) - .5) * .6) * smoothstep(.4, .1, f2); vec3 cu = mix(vec3(.20, .36, .29), vec3(.30, .46, .38), vn(vec2(s * 1.7, vOP.y * .25))); cu = mix(cu, vec3(.12, .13, .10), smoothstep(.55, .85, vn(vec2(s * 4., vOP.y * .5) + 3.)) * .6); diffuseColor.rgb = mix(diffuseColor.rgb, cu * (1. - sm * .35), gc * .75); } }`); });
}
export function planks(m, ang = 0) { // weathered decking
  return chain(m, 'plank', sh => { sh.vertexShader = 'varying vec3 vOP; varying vec3 vON;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position; vON = normal;');
    sh.fragmentShader = 'varying vec3 vOP; varying vec3 vON;\n' + NOISE + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    { vec2 q = mat2(${Math.cos(ang).toFixed(4)}, ${Math.sin(ang).toFixed(4)}, ${(-Math.sin(ang)).toFixed(4)}, ${Math.cos(ang).toFixed(4)}) * (abs(vON.y) > .5 ? vOP.xz : vec2(vOP.x + vOP.z, vOP.y)); float w = .145, id = floor(q.x / w), f = abs(fract(q.x / w) - .5) * w, fw = fwidth(q.x), n = h21(vec2(id, 3.)), en = floor(q.y / 3.6 + n), g = vn(vec2(q.x * 60., q.y * 2.5 + n * 40.)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.36, .33, .29), .45) * (.80 + .34 * h21(vec2(id, en))) * (1. + (g - .5) * .22 * smoothstep(.02, .004, fw)); diffuseColor.rgb *= 1. - .6 * smoothstep(w * .5 - .008 - fw, w * .5 - .002, f) * smoothstep(.12, .02, fw); }`); });
}
// ---------- tree crowns: dappled leaves on the round shapes
export function leaves(m) {
  return chain(m, 'leaf', sh => { WPV(sh);
    sh.fragmentShader = 'varying vec3 vLW;\n' + NOISE + `float n3(vec3 p){ return (vn(p.xy + p.z * .37) + vn(p.yz + p.x * .41) + vn(p.zx + p.y * .29)) / 3.; }\n` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    { float dC = distance(vLW, cameraPosition), a = n3(vLW * 1.9), b = n3(vLW * 6.5); diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.3, .6, .1))), diffuseColor.rgb, .84); diffuseColor.rgb *= 1. + (a - .5) * .75 + (b - .5) * .85 * smoothstep(70., 12., dC); }`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n{ vec3 j = vec3(n3(vLW * 4.3), n3(vLW * 4.3 + 9.), n3(vLW * 4.3 + 17.)) - .5; normal = normalize(normal + j * 1.5); }'); });
}
// ---------- water: ripples that mirror the sky and glitter towards the sun
export function waterLook(m) {
  return chain(m, 'water', sh => { share(sh); WPV(sh);
    sh.fragmentShader = 'varying vec3 vLW;\n' + SHARE + NOISE + `
    float wv(vec2 p){ float t = uTime; return vn(p * .35 + vec2(t * .22, t * .13)) * .5 + vn(p * .95 - vec2(t * .31, -t * .24)) * .3 + vn(p * 2.6 + vec2(t * .5, -t * .42)) * .2; }\n` + sh.fragmentShader.replace('#include <opaque_fragment>', `
    { float dC = distance(vLW, cameraPosition), k = 1. / (1. + dC * .012); vec2 p = vLW.xz; float e = .12 + dC * .004, h0 = wv(p); vec2 gd = vec2(wv(p + vec2(e, 0.)) - h0, wv(p + vec2(0., e)) - h0) / e;
      vec3 n = normalize(vec3(-gd.x * .34 * k, 1., -gd.y * .34 * k)), V = normalize(vLW - cameraPosition), r = reflect(V, n); r.y = abs(r.y);
      vec3 s = mix(uHz, uZn, smoothstep(0., .55, r.y)); float cl = smoothstep(.45, .8, vn(r.xz / (r.y + .2) * 1.6 + uTime * .01)); s = mix(s, uHz * 1.05, cl * .5);
      float fr = .06 + .82 * pow(1. - max(dot(-V, n), 0.), 4.);
      outgoingLight *= vec3(.36, .40, .38) * (.85 + .3 * (h0 - .5));
      outgoingLight = mix(outgoingLight, s, fr);
      outgoingLight += uSunC * uDay * (pow(max(dot(r, uSunD), 0.), 220.) * 2.2 + pow(max(dot(r, uSunD), 0.), 24.) * .12);
       }
    #include <opaque_fragment>`); });
}
// ---------- sky: soft drifting clouds, a sun with a halo, stars at night
export const skyShader = {
  vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'uniform vec3 h, z;\nvarying vec3 v;\n' + SHARE + NOISE + `
  float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }
  vec3 srgb(vec3 c){ return pow(max(c, 0.), vec3(1. / 2.2)); }
  void main(){ vec3 d = normalize(v); float y = max(d.y, 0.), t = smoothstep(0., .5, y);
    vec3 H = srgb(h), Z = mix(z, srgb(z), .30), c = mix(H, Z, pow(t, .8)), S = srgb(uSunC);
    float sd = max(dot(d, uSunD), 0.); c += S * uDay * (pow(sd, 9.) * .16 + pow(sd, 90.) * .22); c = mix(c, vec3(1., .985, .94), uDay * smoothstep(.99955, .9998, sd));
    if (d.y > .015) { vec2 p = d.xz / (d.y + .16) * 1.25 + vec2(uTime * .0045, uTime * .0016);
      vec2 w = p + .35 * fbm(p * 1.7); float f = fbm(w), cov = smoothstep(.50, .74, f), lit = smoothstep(-.05, .16, f - fbm(w + uSunD.xz * .13) + .05);
      vec3 cc = mix(mix(H, Z, .32) * .93, mix(H, S, .55) * 1.05, lit); cc = mix(mix(H, Z, .55) * .8, cc, uDay);
      c = mix(c, min(cc, vec3(1.)), cov * smoothstep(.015, .2, d.y) * .88);
      if (uNight > .6) { vec2 g = d.xz / (d.y + .3) * 90.; float st = step(.9965, h21(floor(g))) * smoothstep(.5, .1, length(fract(g) - .5)); c += st * (1. - cov) * (uNight - .6) * 1.6; } }
    c = pow(max(c, 0.), vec3(2.2)); c *= mix(.95, 1.25, uDay); gl_FragColor = vec4(c + S * uDay * smoothstep(.9994, .9998, sd) * 9., 1.); }` };

// a glow around lamps that is strongest in the middle and has no rim
export function halo() { return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { uNight: U.night },
  vertexShader: 'varying vec3 n, w; void main(){ mat4 m = modelViewMatrix;\n#ifdef USE_INSTANCING\nm = m * instanceMatrix;\n#endif\nvec4 p = m * vec4(position, 1.); n = mat3(m) * normal; w = p.xyz; gl_Position = projectionMatrix * p; }',
  fragmentShader: 'varying vec3 n, w; uniform float uNight; void main(){ float k = max(dot(normalize(n), normalize(-w)), 0.); gl_FragColor = vec4(vec3(1., .78, .48) * (pow(k, 5.) * .55 + pow(k, 24.) * .5) * uNight, 1.); }' }); }
// tone curve: colours stay as painted up to .8, highlights roll off softly instead of clipping
export function tone(T) { T.ShaderChunk.tonemapping_pars_fragment = T.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `vec3 CustomToneMapping( vec3 color ) { color *= toneMappingExposure; float pk = max(color.r, max(color.g, color.b)); if (pk < .72) return color; float d = .28, np = 1. - d * d / (pk + d - .72); color *= np / pk; return mix(color, vec3(np), 1. - 1. / (.12 * (pk - np) + 1.)); }`); }
