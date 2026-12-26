// The game's surface look: facade textures with masks, and small shader additions for walls, roofs, sky, water, ground and leaves.
// Every window texture comes with a mask: R = keep the texture's own colour (not tinted by the wall), G = glass, B = window sash (takes the house's sash colour).
import * as THREE from 'three';

export const U = { // shared by all materials
  night: { value: 0 }, winter: { value: 0 }, hz: { value: new THREE.Color('#dbeaf0') }, zn: { value: new THREE.Color('#4f93cf') },
  sunC: { value: new THREE.Color(1, 1, 1) }, sunD: { value: new THREE.Vector3(0, 1, 0) }, time: { value: 0 }, day: { value: 1 },
  lamp: { value: null }, lampR: { value: new THREE.Vector4(0, 0, 1, 1) } };
U.lamp.value = (() => { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); t.needsUpdate = true; return t; })();

const N = 256;
const NOISE = `
float h21(vec2 p){ uvec2 v = floatBitsToUint(p + 0.5) * 1664525u + 1013904223u; v.x += v.y * 1664525u; v.y += v.x * 1664525u; v ^= v >> 16u; v.x += v.y * 1664525u; v.y += v.x * 1664525u; v ^= v >> 16u; return float(v.x >> 8) / 16777216.; }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
`;

// ---------- window textures
export function windowTextures(aniso) {
  const OUT = {};
  const make = (name, draw) => {
    const c = document.createElement('canvas'), m = document.createElement('canvas'); c.width = c.height = m.width = m.height = N;
    const x = c.getContext('2d'), y = m.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, N, N); y.fillStyle = '#000'; y.fillRect(0, 0, N, N);
    const shape = (g, s) => { g.beginPath();
      if (s.arch) { const [a, b, w, h, r] = s.arch; const k = r == null ? w / 2 : r; g.moveTo(a, b + h); g.lineTo(a, b + k); if (r == null) g.arc(a + w / 2, b + k, w / 2, Math.PI, 0); else g.quadraticCurveTo(a + w / 2, b - k * .75, a + w, b + k); g.lineTo(a + w, b + h); }
      else if (s.poly) s.poly.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]));
      else g.rect(...s.rect);
      g.closePath(); g.fill(); };
    const put = (s, col, mask) => { x.fillStyle = col; shape(x, s); if (mask) { y.fillStyle = mask; shape(y, s); } };
    const T = {
      trim: (s, col = '#f3eee2', keep = 190) => put(s, col, `rgb(${keep},0,0)`), // stone or plaster surround
      sash: s => put(s, '#ffffff', 'rgb(255,0,255)'), glass: s => put(s, '#26343d', 'rgb(255,255,0)'),
      keep: (s, col) => put(s, col, 'rgb(255,0,0)'), shade: (s, a, col = '40,30,25') => { x.fillStyle = `rgba(${col},${a})`; shape(x, s); },
      light: (s, a) => { x.fillStyle = `rgba(255,255,255,${a})`; shape(x, s); }, x, y };
    draw(T);
    const t = new THREE.CanvasTexture(c), k = new THREE.CanvasTexture(m);
    for (const q of [t, k]) { q.wrapS = q.wrapT = THREE.RepeatWrapping; q.anisotropy = aniso; }
    t.colorSpace = THREE.SRGBColorSpace; t.userData = { mask: k }; OUT[name] = t;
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
  const courses = (T, y0, y1, d, a, blocks) => { let r = 0; for (let v = y0; v < y1; v += d, r++) { T.shade({ rect: [0, v, N, 3] }, a); T.light({ rect: [0, v + 3, N, 1.6] }, .22); if (blocks) for (let u = (r % 2) * 32; u < N; u += 64) T.shade({ rect: [u, v, 2.6, d] }, a * .8); } };
  const base = (T, y) => { T.shade({ rect: [0, y, N, N - y] }, .34, '48,48,52'); T.light({ rect: [0, y, N, 4] }, .3); for (let u = 20; u < N; u += 78) T.shade({ rect: [u, y + 4, 2.4, N - y] }, .22); };
  make('plinth', T => { courses(T, 12, 206, 27, .2, true); T.light({ rect: [0, 0, N, 8] }, .3); T.shade({ rect: [0, 8, N, 5] }, .25); T.shade({ arch: [62, 36, 132, 172] }, .1); casement(T, 76, 50, 104, 150, { arch: 1, transom: .36 }); sill(T, 66, 198, 124); base(T, 210); });
  make('granite', T => { courses(T, 30, 206, 44, .1, false); casement(T, 74, 58, 108, 126, { transom: .3 }); sill(T, 70, 184, 116); base(T, 208); });
  make('classicBase', T => { courses(T, 12, 246, 30, .15, false); casement(T, 84, 64, 88, 116, { bars: [.5] }); sill(T, 78, 180, 100); base(T, 214); });
  make('shop', T => { T.keep({ rect: [0, 0, N, N] }, '#d8d3c8'); T.sash({ rect: [0, 10, N, 48] }); T.shade({ rect: [0, 54, N, 5] }, .4); T.shade({ rect: [0, 59, N, 9] }, .3); T.keep({ rect: [0, 214, N, 42] }, '#6e6c69'); T.keep({ rect: [0, 212, N, 5] }, '#99968f');
    for (const [a, w] of [[12, 112], [132, 112]]) { T.sash({ rect: [a, 64, w, 150] }); T.glass({ rect: [a + 5, 69, w - 10, 140] }); T.sash({ rect: [a, 96, w, 4] }); } });
  make('office', T => { T.shade({ rect: [0, 54, N, 6] }, .2); T.glass({ rect: [0, 60, N, 124] }); for (const u of [0, 64, 128, 192]) T.keep({ rect: [u - 3, 60, 6, 124] }, '#aeb6bb'); T.keep({ rect: [0, 57, N, 5] }, '#aeb6bb'); T.keep({ rect: [0, 182, N, 6] }, '#c3c9cc'); T.shade({ rect: [0, 188, N, 6] }, .14); for (const u of [126]) T.shade({ rect: [u, 0, 2.5, 54] }, .12), T.shade({ rect: [u, 194, 2.5, 62] }, .12); });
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
  return OUT;
}
// flower boxes, advent stars and candle bridges: one shared picture, placed by the shader in some windows only
function extras() {
  const c = document.createElement('canvas'); c.width = 768; c.height = 256; const x = c.getContext('2d'); let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  x.fillStyle = '#7a5442'; x.fillRect(82, 186, 92, 18); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(82, 199, 92, 5);
  for (let i = 0; i < 70; i++) { x.fillStyle = ['#5f8f4a', '#76a657', '#4f7d42'][i % 3]; x.beginPath(); x.arc(84 + R() * 88, 178 + R() * 14, 4 + R() * 3, 0, 7); x.fill(); }
  for (let i = 0; i < 26; i++) { x.fillStyle = ['#e2566b', '#f3efe8', '#e98a4e', '#d94a56'][i % 4]; x.beginPath(); x.arc(86 + R() * 84, 174 + R() * 14, 3.6, 0, 7); x.fill(); }
  { const g = x.createRadialGradient(384, 120, 4, 384, 120, 40); g.addColorStop(0, 'rgba(255,190,100,.6)'); g.addColorStop(1, 'rgba(255,170,80,0)'); x.fillStyle = g; x.fillRect(340, 76, 88, 88); x.fillStyle = '#ffc766'; x.beginPath(); for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2 - Math.PI / 2, r = k % 2 ? 11 : 27; x.lineTo(384 + Math.cos(a) * r, 120 + Math.sin(a) * r); } x.fill(); }
  { const o = 640; x.fillStyle = '#e8d5b0'; x.fillRect(o - 30, 188, 60, 5); for (let k = -3; k <= 3; k++) { const h = (4 - Math.abs(k)) * 7; x.fillRect(o + k * 9 - 1.5, 188 - h, 3, h); const g = x.createRadialGradient(o + k * 9, 180 - h, 0, o + k * 9, 180 - h, 9); g.addColorStop(0, 'rgba(255,240,190,1)'); g.addColorStop(.3, 'rgba(255,205,110,.9)'); g.addColorStop(1, 'rgba(255,170,70,0)'); x.fillStyle = g; x.fillRect(o + k * 9 - 9, 171 - h, 18, 18); x.fillStyle = '#e8d5b0'; } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
let EX = null;

const chain = (m, key, f) => { const prev = m.onBeforeCompile, pk = m.customProgramCacheKey(); m.onBeforeCompile = (sh, r) => { if (prev) prev.call(m, sh, r); f(sh); }; m.customProgramCacheKey = () => key + '|' + (pk.length > 60 ? 'x' : pk); m.needsUpdate = true; return m; };
const SHARE = 'uniform float uNight, uWinter, uDay, uTime; uniform vec3 uHz, uZn, uSunC, uSunD; uniform sampler2D uLamp; uniform vec4 uLampR;\nfloat lampAt(vec3 p){ return texture2D(uLamp, vec2((p.x - uLampR.x) / uLampR.z, (-p.z - uLampR.y) / uLampR.w)).r; }\nconst vec3 LAMPC = vec3(1., .69, .36);\n';
const share = sh => Object.assign(sh.uniforms, { uNight: U.night, uWinter: U.winter, uDay: U.day, uTime: U.time, uHz: U.hz, uZn: U.zn, uSunC: U.sunC, uSunD: U.sunD, uLamp: U.lamp, uLampR: U.lampR });
const WPV = sh => { if (!sh.vertexShader.includes('vLW')) sh.vertexShader = 'varying vec3 vLW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 q0 = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nq0 = instanceMatrix * q0;\n#endif\nvLW = (modelMatrix * q0).xyz; }'); };

// ---------- walls. aE = height above the ground, distance below the eaves, house seed, 1 where a storey band runs along the bottom
export function facade(m, kind) {
  EX = EX || extras(); const mask = m.map && m.map.userData && m.map.userData.mask, flowers = /^town|^funkis$|^tbrickA?$/.test(kind), shop = kind === 'shop' || kind === 'shopV';
  return chain(m, 'fac' + (mask ? 'M' : '') + (flowers ? 'F' : '') + (shop ? 'S' : '') + (/^(plinth|granite|classicBase|shopV?)$/.test(kind) ? 'G' : ''), sh => {
    share(sh); if (mask) { sh.uniforms.uMask = { value: mask }; sh.uniforms.uEx = { value: EX }; }
    WPV(sh);
    sh.vertexShader = 'attribute vec4 aE; varying vec4 vE; flat varying float vS;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvE = aE; vS = aE.z;');
    if (/^(plinth|granite|classicBase|shopV?)$/.test(kind)) sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', 'diffuseColor *= texture2D(map, mUV());');
    else sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', mask ? 'diffuseColor *= texture2D(map, vMapUv);' : '#include <map_fragment>');
    sh.fragmentShader = 'varying vec3 vLW; varying vec4 vE; flat varying float vS;\n' + (mask ? 'uniform sampler2D uMask, uEx;\n' : '') + SHARE + NOISE + 'float gGlass = 0., gLit = 0.; vec3 gEx = vec3(0.); float gH = 0.;\n' + sh.fragmentShader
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
      vec4 mk = texture2D(uMask, mUV()); vec2 cell = floor(vMapUv), cu = fract(vMapUv); gH = h21(cell + vS * 57.); float h2 = h21(cell * 1.7 + 11.3 + vS * 31.);
      float hs = fract(vS * 7.31); vec3 sashC = ` + (shop ? `hs < .16 ? vec3(.045, .09, .07) : hs < .3 ? vec3(.62, .57, .47) : hs < .42 ? vec3(.05, .07, .13) : hs < .54 ? vec3(.19, .035, .035) : hs < .66 ? vec3(.36, .37, .36) : hs < .78 ? vec3(.21, .10, .05) : hs < .9 ? vec3(.25, .32, .27) : vec3(.05, .05, .055)` : `hs < .42 ? vec3(.86, .83, .76) : hs < .58 ? vec3(.17, .075, .04) : hs < .7 ? vec3(.06, .11, .08) : hs < .8 ? vec3(.24, .06, .045) : hs < .9 ? vec3(.42, .42, .4) : vec3(.62, .5, .33)`) + `;
      vec3 texC = diffuseColor.rgb; float keep = mk.r;
      texC = mix(texC, texC * sashC, mk.b);
      gGlass = mk.g;
      float near = smoothstep(.09, .03, fwidth(vMapUv.x));
      { // what stands behind the glass: dark rooms, side curtains, roller blinds, a lamp
        vec3 room = mix(vec3(.018, .026, .034), vec3(.05, .055, .055), h2);
        float cx = abs(cu.x - .5);
        ` + (shop ? `
        vec2 gq = vec2(cu.x * 26. + gH * 7., cu.y * 6.4); float gs = h21(floor(gq) + cell), ga = h21(vec2(floor(gq.x / 5.), floor(gq.y)) + cell + 4.);
        room = mix(vec3(.13, .10, .07), vec3(.34, .27, .18), smoothstep(.22, .8, cu.y)) * (.75 + .5 * h2);
        float it = step(.18, cu.y) * step(cu.y, .62) * step(.3, ga) * step(fract(gq.y), .22 + .5 * gs) * step(.12, fract(gq.x)); vec3 goods = mix(vec3(.10, .07, .05), mix(vec3(.42, .20, .12), vec3(.20, .27, .22), step(.6, gs)), gs) * (.7 + .6 * ga);
        room = mix(room, goods, it * near * .7); room *= 1. - .45 * near * smoothstep(.93, .97, fract(gq.y)) * step(cu.y, .62);
        room += vec3(.9, .65, .38) * near * smoothstep(.022, .010, length(vec2(abs(fract(cu.x * 4.) - .5) * .25, cu.y - .735))); ` : `
        float cur = step(h2, .52) * smoothstep(.105 - .05 * h2, .125 - .05 * h2, cx);
        float blind = step(.86, h2) * step(.45 + gH * .35, cu.y);
        room = mix(room, vec3(.42, .39, .34) * (.8 + .2 * sin(cu.x * 190.)), max(cur * .75, blind) * mix(.45, 1., near)); `) + `
        texC = mix(texC, room, gGlass);
      }
      diffuseColor.rgb = mix(diffuseColor.rgb * wallC, texC, keep);
      ` + (flowers ? `
      { vec2 dx = dFdx(vMapUv) * vec2(.3333, 1.), dy = dFdy(vMapUv) * vec2(.3333, 1.);
        if (uWinter < .5) { if (gH > .85 && vS > 0.) { vec4 e = textureGrad(uEx, vec2(cu.x / 3., cu.y), dx, dy); diffuseColor.rgb = mix(diffuseColor.rgb, e.rgb, e.a); gGlass *= 1. - e.a; } }
        else if (gH > .72) { float o = gH > .87 ? 1. : 2.; vec4 e = textureGrad(uEx, vec2((cu.x + o) / 3., cu.y), dx, dy); gEx = e.rgb * e.a * gGlass; } }` : '') + `
      gLit = gGlass * step(h21(cell * 2.3 + 5.1 + vS * 13.), ` + (shop ? '.85' : '.42') + `);
      ` : 'diffuseColor.rgb *= wallC;') + `
      diffuseColor.rgb *= mix(.66, 1., smoothstep(-.1, 1.7, vE.x)) * mix(.74, 1., smoothstep(.0, 1.1, vE.y)); // contact shade at the pavement and under the eaves
      `)
      .replace('void main() {', (mask ? 'vec2 vMapUvSafe(){ return vMapUv; }\nvec2 mUV(){ return ' + (/^(plinth|granite|classicBase|shopV?)$/.test(kind) ? 'vec2(vMapUv.x, max(vMapUv.y, .03))' : 'vMapUv') + '; }' : 'vec2 vMapUvSafe(){ return vec2(.5); }') + '\nvoid main() {')
      .replace('#include <opaque_fragment>', (mask ? `
      { vec3 wn = inverseTransformDirection(normal, viewMatrix), V = normalize(vLW - cameraPosition);
        vec3 rr = reflect(V, normalize(wn + vec3(gH - .5, (h21(cell + 3.) - .5) * .8, fract(gH * 9.) - .5) * .07));
        float bl = smoothstep(.10, .34, rr.y + (vn(vec2(rr.x, rr.z) * 5.) - .5) * .12); // the houses across the street, then the sky above them
        vec3 skyC = mix(uHz, uZn, smoothstep(.05, .75, rr.y)); float cl = smoothstep(.45, .75, vn(rr.xz / (rr.y + .25) * 2.2 + uTime * .01)); skyC = mix(skyC, uHz * 1.08, cl * .6);
        vec3 refl = mix(uHz * vec3(.30, .25, .21), skyC, bl);
        float fr = .16 + .72 * pow(1. - abs(dot(V, wn)), 3.); float glint = pow(max(dot(rr, uSunD), 0.), 420.) * uDay;
        outgoingLight = mix(outgoingLight, refl, fr * gGlass) + uSunC * glint * 3. * gGlass;
        vec3 warm = mix(vec3(1., .60, .26), vec3(1., .78, .52), fract(gH * 5.7));
        outgoingLight += warm * gLit * uNight * (.55 + .45 * h2) * (.55 + diffuseColor.r * 2.);
        ` + (shop ? `outgoingLight += diffuseColor.rgb * gGlass * .55 * (1. - uNight);` : '') + `
        outgoingLight += diffuseColor.rgb * LAMPC * lampAt(vLW + wn * 1.2) * uNight * 1.15 * smoothstep(9., 1., vE.x) * (1. - gGlass);
        outgoingLight += gEx * (.35 + 1.0 * uNight); }
      ` : '') + '#include <opaque_fragment>');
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
const LAMPG = 'outgoingLight += diffuseColor.rgb * LAMPC * lampAt(vLW) * uNight * 1.7;\n#include <opaque_fragment>';
export function street(m) { return chain(m, 'street', sh => { share(sh); WPV(sh); sh.fragmentShader = 'varying vec3 vLW;\n' + SHARE + sh.fragmentShader.replace('#include <opaque_fragment>', LAMPG); }); }
// ---------- ground: asphalt grain, paving slabs along the street grid, blades in the grass
export function ground(m, hook = '#include <map_fragment>') {
  return chain(m, 'ground', sh => { share(sh); WPV(sh);
    sh.fragmentShader = 'varying vec3 vLW;\n' + SHARE + NOISE + sh.fragmentShader.replace(hook, hook + `
    { vec3 g = diffuseColor.rgb; vec2 p = vLW.xz; float dC = distance(vLW, cameraPosition), c1 = smoothstep(45., 6., dC), L = dot(g, vec3(.33)), green = smoothstep(.03, .12, g.g - max(g.r, g.b) + .02);
      float sat = max(g.r, max(g.g, g.b)) - min(g.r, min(g.g, g.b)), pave = smoothstep(.40, .5, L) * smoothstep(.16, .08, sat) * (1. - uWinter);
      vec2 q = mat2(.9659, .2588, -.2588, .9659) * p, fw = fwidth(q); q.x += .35 * mod(floor(q.y / .35), 2.);
      vec2 e = abs(fract(q / vec2(.7, .35)) - .5) * vec2(.7, .35); float joint = max(smoothstep(.35 - .012 - fw.x, .35 - .004, e.x), smoothstep(.175 - .010 - fw.y, .175 - .003, e.y));
      float slab = h21(floor(q / vec2(.7, .35)));
      g *= 1. - pave * .09; g *= 1. + pave * ((slab - .5) * .09 * smoothstep(60., 15., dC) - joint * .24 * smoothstep(.16, .03, max(fw.x, fw.y)));
      float asph = smoothstep(.36, .26, L) * smoothstep(.1, .05, sat);
      g *= 1. + asph * ((h21(floor(p * 34.)) - .5) * .16 * smoothstep(16., 3., dC) + (vn(p * .55) - .5) * .12 + (vn(p * vec2(3.1, 2.7)) - .5) * .07 * c1);
      float bl = vn(p * vec2(9., 7.)) * .6 + vn(p * vec2(23., 19.)) * .4; g *= 1. + green * ((bl - .5) * .34 * c1 + (vn(p * .4) - .5) * .16);
      diffuseColor.rgb = g; }`).replace('#include <opaque_fragment>', LAMPG); });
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
      outgoingLight *= .85 + .3 * (h0 - .5);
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
    gl_FragColor = vec4(c, 1.); }` };

// a glow around lamps that is strongest in the middle and has no rim
export function halo() { return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { uNight: U.night },
  vertexShader: 'varying vec3 n, w; void main(){ mat4 m = modelViewMatrix;\n#ifdef USE_INSTANCING\nm = m * instanceMatrix;\n#endif\nvec4 p = m * vec4(position, 1.); n = mat3(m) * normal; w = p.xyz; gl_Position = projectionMatrix * p; }',
  fragmentShader: 'varying vec3 n, w; uniform float uNight; void main(){ float k = max(dot(normalize(n), normalize(-w)), 0.); gl_FragColor = vec4(vec3(1., .78, .48) * (pow(k, 5.) * .55 + pow(k, 24.) * .5) * uNight, 1.); }' }); }
// tone curve: colours stay as painted up to .8, highlights roll off softly instead of clipping
export function tone(T) { T.ShaderChunk.tonemapping_pars_fragment = T.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `vec3 CustomToneMapping( vec3 color ) { color *= toneMappingExposure; float pk = max(color.r, max(color.g, color.b)); if (pk < .72) return color; float d = .28, np = 1. - d * d / (pk + d - .72); color *= np / pk; return mix(color, vec3(np), 1. - 1. / (.12 * (pk - np) + 1.)); }`); }
