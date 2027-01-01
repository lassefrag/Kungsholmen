// Kungsholmen: the world (city, people, traffic, buses, time of day, seasons, input, camera).
// Loaded by index.html; the party run lives in missions.js, characters in characters.js, music in music.js.
import * as THREE from 'three';
import * as LOOK from './look.js?v=72';
import * as POST from './post.js?v=72';
import { initCrowd } from './crowd.js?v=72';
import * as FAR from './far.js?v=72';
import * as DECKS from './decks.js?v=72';
import * as BIKES from './bike.js?v=72';
import * as CARS from './cars.js?v=72';
import * as TREES from './trees.js?v=72';
import * as PERF from './perf.js?v=72';
import { mergeGeometries } from '../utils/BufferGeometryUtils.js';
import { initPeople } from './people.js?v=72';
{
const $ = id => document.getElementById(id);
const go = $('go');
const isTouch = matchMedia('(pointer:coarse)').matches;
if (isTouch) document.body.classList.add('touch');

async function loadJSON(url) {
  const res = await fetch(url);
  const reader = res.body.getReader(); const chunks = []; let got = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); got += value.length; go.textContent = `Laddar kartan… ${(got / 1e6).toFixed(1)} MB`; }
  return JSON.parse(new TextDecoder().decode(await new Blob(chunks).arrayBuffer()));
}
let D; const TICKS = [], klaraP = fetch('klara.json?v=72').then(r => r.json()).catch(() => null), groundP = fetch('ground.json?v=72').then(r => r.json()).catch(() => null), decksP = fetch('decks.json?v=72').then(r => r.json()).catch(() => null), railsP = fetch('rails.json?v=72').then(r => r.json()).catch(() => null);
try { D = await loadJSON('kungsholmen.json'); } catch (e) { go.textContent = 'Kunde inte ladda kartan'; throw e; }
go.textContent = 'Bygger staden…';
// people: KayKit's CC0 skeleton and animations with our own clothes, faces and hair (loads while the city is built)
const CHP = initPeople(THREE, 'assets/people/').catch(e => {
  console.error('characters', e);
  // say so on screen: without this the game quietly falls back to the old figures
  const d = document.createElement('div'); d.style.cssText = 'position:fixed;z-index:20;left:50%;top:12px;transform:translateX(-50%);background:#fbf6ea;color:#8a2c22;font:500 13px sans-serif;padding:8px 14px;border-radius:10px;max-width:90vw;box-shadow:0 2px 8px rgba(0,0,0,.2)';
  d.textContent = 'Nya figurerna kunde inte laddas, visar de gamla. Fel: ' + String(e && (e.message || e)).slice(0, 160); document.body.appendChild(d); setTimeout(() => d.remove(), 30000);
  return null; });
await new Promise(r => setTimeout(r, 30));

// ---------- helpers (data coords: x east, y north; three: x, height, -y)
const P = a => { const o = []; for (let i = 0; i < a.length; i += 2) o.push([a[i] / 10, a[i + 1] / 10]); return o; };
const area2 = r => { let s = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
const ccw = r => area2(r) < 0 ? r.slice().reverse() : r;
const cw = r => area2(r) > 0 ? r.slice().reverse() : r;
const hash = n => { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); return ((n ^ (n >>> 15)) >>> 0) / 4294967296; };
const col = h => new THREE.Color(h);
const STYLE = window.STYLE || 'ts1', TS = STYLE !== 'classic', TOON = STYLE === 'ts2', GOLD = STYLE === 'ts3';
const pick = (arr, s) => arr[Math.floor(hash(s) * arr.length) % arr.length];
function pip(r, x, y) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }

// ground height (bilinear over 20 m grid)
const HG = D.heights;
if (HG.b64) { // Lantmäteriet terrain: int16 decimetres, packed as base64
  const bin = atob(HG.b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  const q = new Int16Array(u8.buffer), v = new Float32Array(q.length); for (let i = 0; i < q.length; i++) v[i] = q[i] / 10; HG.v = v; delete HG.b64;
}
// fine ground: 1 m heights in the 64 m tiles where there are walls, cliffs and embankments (nivaer/prep_fine.py)
const FG = await groundP, FT = FG ? FG.t : 64, FNX = Math.floor((HG.nx - 1) * HG.c / FT), FNY = Math.floor((HG.ny - 1) * HG.c / FT), FMAP = new Int16Array(FNX * FNY).fill(-1); let FV = null;
if (FG) { const bin = atob(FG.b), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); FV = new Int16Array(u8.buffer); FG.b = null; FG.tiles.forEach(([i, j], k) => { FMAP[j * FNX + i] = k; }); }
const BRIDGES = []; // {x, y, dx, dy, len, w, h}: flat decks over water
function gBase(x, y) { // the ground itself, never a bridge, with the pavements' level carried on across the street
  const ux = x - HG.x0, uy = y - HG.y0;
  if (FV && ux >= 0 && uy >= 0) { const ti = Math.floor(ux / FT), tj = Math.floor(uy / FT); if (ti < FNX && tj < FNY) { const k = FMAP[tj * FNX + ti]; if (k >= 0) { const lx = ux - ti * FT, ly = uy - tj * FT, i = Math.floor(lx), j = Math.floor(ly), fx = lx - i, fy = ly - j, n = FT + 1, o = k * n * n + j * n + i; return ((FV[o] * (1 - fx) + FV[o + 1] * fx) * (1 - fy) + (FV[o + n] * (1 - fx) + FV[o + n + 1] * fx) * fy) / 100; } } }
  let gx = ux / HG.c, gy = uy / HG.c;
  gx = Math.max(0, Math.min(HG.nx - 1.001, gx)); gy = Math.max(0, Math.min(HG.ny - 1.001, gy));
  const i = Math.floor(gx), j = Math.floor(gy), fx = gx - i, fy = gy - j, v = HG.v, n = HG.nx;
  return (v[j * n + i] * (1 - fx) + v[j * n + i + 1] * fx) * (1 - fy) + (v[(j + 1) * n + i] * (1 - fx) + v[(j + 1) * n + i + 1] * fx) * fy;
}
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
// graphics quality (settings menu): low = sharpness 1 and no shadows, medium = 1.5, high = full retina
const QUALITY = (() => { try { return (JSON.parse(localStorage.getItem('khr_settings') || '{}').quality) || 'mellan'; } catch (e) { return 'mellan'; } })();
const maxTex = renderer.capabilities.maxTextureSize;
// the streets lie a kerb lower than the pavements. AS: where there is asphalt, 0..255 cover per cell, for the heights and for the ground's shader
const KERB = .15, AS = (() => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const I = D.island.p; for (let i = 0; i < I.length; i += 2) { x0 = Math.min(x0, I[i] / 10); x1 = Math.max(x1, I[i] / 10); y0 = Math.min(y0, I[i + 1] / 10); y1 = Math.max(y1, I[i + 1] / 10); }
  x0 -= 20; y0 -= 20; const S = Math.min(2, (QUALITY === 'låg' || maxTex < 8192 ? 4096 : 8192) / (x1 + 20 - x0)), w = Math.ceil((x1 + 20 - x0) * S / 4) * 4, h = Math.ceil((y1 + 20 - y0) * S), a = new Uint8Array(w * h), T = 1024, c = document.createElement('canvas'); c.width = c.height = T; const x = c.getContext('2d', { willReadFrequently: true });
  const R = []; for (const q of D.asph || []) for (const r of [q.p, ...q.o]) R.push(P(r).map(p => [(p[0] - x0) * S, (p[1] - y0) * S]));
  for (let ty = 0; ty < h; ty += T) for (let tx = 0; tx < w; tx += T) { x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#000'; x.fillRect(0, 0, T, T); x.translate(-tx, -ty); x.fillStyle = '#fff'; x.beginPath(); for (const r of R) { r.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); } x.fill('evenodd');
    const d = x.getImageData(0, 0, T, T).data, W = Math.min(T, w - tx), H = Math.min(T, h - ty); for (let j = 0; j < H; j++) for (let i = 0, o = (ty + j) * w + tx, k = j * T * 4; i < W; i++, k += 4) a[o + i] = d[k]; }
  return { S, w, h, x0, y0, a }; })();
const asphAt = (x, y) => { const i = Math.floor((x - AS.x0) * AS.S), j = Math.floor((y - AS.y0) * AS.S); return i >= 0 && j >= 0 && i < AS.w && j < AS.h && AS.a[j * AS.w + i] > 127; };
const MOUTHS = [[-114, -69], [122.5, -50.5]], drop = (x, y) => { for (const m of MOUTHS) if (Math.abs(x - m[0]) < 30 && Math.abs(y - m[1]) < 30) return KERB * Math.max(0, Math.min(1, (Math.hypot(x - m[0], y - m[1]) - 11) / 12)); return KERB; }; // level with the floor where a tunnel begins
function gAt(x, y) { return asphAt(x, y) ? gBase(x, y) - drop(x, y) : gBase(x, y); }
const hAt = gAt;
// bridges and tunnels: LV.surf(x, y, height now) is the surface you stand on, hGo the one somebody travelling in direction a is on
const islR = []; for (let i = 0; i < D.island.p.length; i += 2) islR.push([D.island.p[i] / 10, D.island.p[i + 1] / 10]);
const DK = DECKS.lookup(await decksP || [], gAt, (x, y) => pip(islR, x, y)), LV = DECKS.levels(gAt, DK), hGo = (x, y, a) => LV.along(x, y, Math.sin(a), Math.cos(a));
const onDeck = (x, y, pad = 1) => { const c = DK.at(x, y, pad); return !!c && c.some(q => q.d.t !== 'tunnel' && q.z - gAt(x, y) > .4); };

class Geo {
  constructor(uv) { this.p = []; this.c = []; this.u = uv ? [] : null; this.e = uv ? [] : null; }
  v(x, y, z, c, u, w) { this.p.push(x, y, z); this.c.push(c.r, c.g, c.b); if (this.u) { this.u.push(u || 0, w || 0); this.e.push(9, 9, 0, 0); } } // e: height above ground, distance below the eaves, house seed, storey band (see look.js)
  tri(a, b, c, ca, cb, cc) { this.v(...a, ca); this.v(...b, cb || ca); this.v(...c, cc || ca); }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (this.u) { g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('aE', new THREE.Float32BufferAttribute(this.e, 4)); }
    g.computeVertexNormals(); return g;
  }
}
function flatPoly(G, outer, holes, y, c) {
  const o = ccw(outer), hs = holes.map(cw);
  const tris = THREE.ShapeUtils.triangulateShape(o.map(p => new THREE.Vector2(p[0], p[1])), hs.map(h => h.map(p => new THREE.Vector2(p[0], p[1]))));
  const all = o.concat(...hs);
  for (const t of tris) {
    let [a, b, d] = t.map(i => all[i]);
    if ((b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]) < 0) [b, d] = [d, b];
    for (const p of [a, b, d]) G.v(p[0], y, -p[1], c, p[0] / 4, p[1] / 4);
  }
}

// ---------- renderer / scene
renderer.setPixelRatio(Math.min(devicePixelRatio, QUALITY === 'låg' ? 1 : QUALITY === 'hög' ? 2 : 1.5));
renderer.shadowMap.enabled = QUALITY !== 'låg'; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
LOOK.tone(THREE); { const k = 'lights_lambert_pars_fragment', a = THREE.ShaderChunk[k]; THREE.ShaderChunk[k] = a.replace('vec3 irradiance = dotNL * directLight.color;', 'vec3 irradiance = dotNL * smoothstep( .0, .22, dotNL ) * directLight.color;'); if (a === THREE.ShaderChunk[k]) console.warn('lambert chunk'); } // light that only grazes a wall fades out, so its shadow edges don't crawl
 renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = 1.04;
const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
const scene = new THREE.Scene();
const SKY_H = col(GOLD ? '#ffd6b3' : TS ? '#dff1f4' : '#cfe4ef'), SKY_Z = col(GOLD ? '#86a9d3' : TS ? '#8fcbe8' : '#7fb3d6');
scene.fog = new THREE.Fog(SKY_H, 160, 4200); const farData = FAR.loadFar();
const camera = new THREE.PerspectiveCamera(55, 1, 0.5, 6000);
const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 24, 12), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: { h: { value: SKY_H }, z: { value: SKY_Z }, uNight: LOOK.U.night, uWinter: LOOK.U.winter, uDay: LOOK.U.day, uTime: LOOK.U.time, uHz: LOOK.U.hz, uZn: LOOK.U.zn, uSunC: LOOK.U.sunC, uSunD: LOOK.U.sunD },
  ...LOOK.skyShader
}));
sky.renderOrder = -1; scene.add(sky);
scene.add(new THREE.HemisphereLight(GOLD ? 0xffe5cc : TS ? 0xf0f6ff : 0xeaf4ff, GOLD ? 0xc9a98a : TS ? 0xe2cfb2 : 0xb59c7a, GOLD ? 1.35 : TS ? 1.6 : 1.25));
const sun = new THREE.DirectionalLight(GOLD ? 0xffc48a : TS ? 0xfff6e6 : 0xfff1dc, GOLD ? 2.1 : TS ? 1.65 : 2.1);
sun.shadow.intensity = 1;
sun.castShadow = true; sun.shadow.mapSize.set(isTouch ? 1024 : 2048, isTouch ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 1, far: 450 });
sun.shadow.bias = -0.0012; sun.shadow.normalBias = 0.2; sun.shadow.radius = 1.6;
const SUN_DIR = (GOLD ? new THREE.Vector3(-0.85, 0.33, 0.25) : new THREE.Vector3(-0.55, 0.62, 0.55)).normalize();
scene.add(sun, sun.target);

// ---------- water, quay walls, terrain with painted ground
const water = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.MeshLambertMaterial({ color: GOLD ? 0x6aa8c4 : TS ? 0x6cc0cf : 0x5e9cc2 }));
LOOK.waterLook(water.material); water.rotation.x = -Math.PI / 2; water.position.y = 0; water.receiveShadow = true; scene.add(water);
const shore = ccw(P(D.island.p));
{
  const WATER = D.areas.filter(a => a.c === 'water').map(a => P(a.p));
  const sd = (x, y) => { let b = 1e9; for (let i = 0; i < shore.length; i++) { const a = shore[i], c = shore[(i + 1) % shore.length]; if (Math.abs(a[0] - x) > 60 && Math.abs(c[0] - x) > 60) continue; const ex = c[0] - a[0], ey = c[1] - a[1], l2 = ex * ex + ey * ey || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / l2)); b = Math.min(b, Math.hypot(x - a[0] - ex * t, y - a[1] - ey * t)); } return b; };
  const land = (x, y, m) => pip(shore, x, y) && !WATER.some(w => pip(w, x, y)) && (!m || sd(x, y) > m);
  const keepPairs = (a, div, m) => { const o = []; for (let i = 0; i < a.length; i += 2) if (land(a[i] / div, a[i + 1] / div, m)) o.push(a[i], a[i + 1]); return o; };
  const before = D.trees.length / 2;
  if (D.tsz) { const t = [], z = []; for (let i = 0; i < D.trees.length; i += 2) if (land(D.trees[i] / 10, D.trees[i + 1] / 10, 1.2)) { t.push(D.trees[i], D.trees[i + 1]); z.push(D.tsz[i], D.tsz[i + 1]); } D.trees = t; D.tsz = z; }
  else D.trees = keepPairs(D.trees, 10, 2.2);
  D.lamps = (D.lamps || []).filter(l => { const c = DK.at(l[0], l[1], .5); return !c || !c.some(q => q.d.t === 'tunnel' && gAt(l[0], l[1]) - q.z < 4); }); // no street lamps inside the tunnel mouths
  { const t = [], z = []; for (let i = 0; i < D.trees.length; i += 2) { const x = D.trees[i] / 10, y = D.trees[i + 1] / 10, c = DK.at(x, y, 2.5); if (c && c.some(q => q.d.t !== 'tunnel' && q.z - gAt(x, y) < 15)) continue; t.push(D.trees[i], D.trees[i + 1]); if (D.tsz) z.push(D.tsz[i], D.tsz[i + 1]); } D.trees = t; if (D.tsz) D.tsz = z; } // no trees through the bridges
  D.shops = keepPairs(D.shops, 10, 0);
  D.xtrees = (D.xtrees || []).filter(t => land(t[0], t[1], 2.2));
  { const g = new Map(), T = D.trees; for (let i = 0; i < T.length; i += 2) { const k = Math.floor(T[i] / 40) + ',' + Math.floor(T[i + 1] / 40); (g.get(k) || g.set(k, []).get(k)).push([T[i], T[i + 1]]); } // a bench standing in a tree moves aside
    for (const b of D.benches) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const t of g.get((Math.floor(b[0] / 40) + i) + ',' + (Math.floor(b[1] / 40) + j)) || []) { const d = Math.hypot(b[0] - t[0], b[1] - t[1]); if (d < 13) { const ux = d > .5 ? (b[0] - t[0]) / d : 1, uy = d > .5 ? (b[1] - t[1]) / d : 0; b[0] = t[0] + ux * 16; b[1] = t[1] + uy * 16; } } }
  D.benches = D.benches.filter(b => land(b[0] / 10, b[1] / 10, .8));
  for (const k of ['lamps', 'bikes', 'seating']) D[k] = (D[k] || []).filter(q => land(q[0], q[1], .5) && !(k !== 'bikes' && onDeck(q[0], q[1], .3)));
  window.__landFilter = [before, D.trees.length / 2];
}
{ // quay walls: from below the water up to the real ground height along the shore
  const G = new Geo(false), stone = col('#a39d92');
  for (let i = 0; i < shore.length; i++) {
    const a = shore[i], b = shore[(i + 1) % shore.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(len / 3));
    for (let k = 0; k < n; k++) {
      const p = [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n], q = [a[0] + (b[0] - a[0]) * (k + 1) / n, a[1] + (b[1] - a[1]) * (k + 1) / n];
      const hp = hAt(p[0], p[1]) - .02, hq = hAt(q[0], q[1]) - .02;
      G.tri([p[0], -2, -p[1]], [q[0], -2, -q[1]], [q[0], hq, -q[1]], stone); G.tri([p[0], -2, -p[1]], [q[0], hq, -q[1]], [p[0], hp, -p[1]], stone);
    }
  }
  const m = new THREE.Mesh(G.build(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.receiveShadow = true; scene.add(m);
}
const W0 = Math.min(...shore.map(p => p[0])) - 60, W1 = Math.max(...shore.map(p => p[0])) + 60, N0 = Math.min(...shore.map(p => p[1])) - 60, N1 = Math.max(...shore.map(p => p[1])) + 60;
function paintGround(x, S, opts) { // draws island ground into a 2D canvas at S px per metre
  const tx = p => (p[0] - W0) * S, ty = p => (N1 - p[1]) * S;
  const path = (r, close = true) => { x.beginPath(); r.forEach((p, i) => i ? x.lineTo(tx(p), ty(p)) : x.moveTo(tx(p), ty(p))); if (close) x.closePath(); };
  const poly = (a) => { x.beginPath(); for (const r of [a.p, ...a.o].map(P)) { r.forEach((p, i) => i ? x.lineTo(tx(p), ty(p)) : x.moveTo(tx(p), ty(p))); x.closePath(); } x.fill('evenodd'); };
  x.fillStyle = opts.paving; path(shore); x.fill();
  for (const a of D.areas) { x.fillStyle = opts.area[a.c]; poly(a); }
  x.fillStyle = opts.plaza; for (const a of D.plazas) poly(a);
  return { tx, ty, path };
}
const GS = Math.min(isTouch ? 1.1 : 1.6, (maxTex >= 8192 ? 8192 : 4096) / Math.max(W1 - W0, N1 - N0));
const SEASON_DEFAULT = (m => m === 11 || m <= 1 ? 'vinter' : m <= 4 ? 'var' : m <= 7 ? 'sommar' : 'host')(new Date().getMonth());
const season = { s: SEASON_DEFAULT };
const GROUND_PAL = {
  sommar: { paving: '#d2cfc8', plaza: '#dcd8cf', asph: '#767c84', park: '#a6d884', pitch: '#8fd06e', gravel: '#a59c8e', sand: '#ecd9a3', rock: '#b9b4aa', water: '#6cc0cf', light: 'rgba(220,240,160,.16)', dark: 'rgba(40,90,30,.13)' },
  var: { paving: '#d0cdc6', plaza: '#dad6cd', asph: '#767c84', park: '#b4df8c', pitch: '#98d474', gravel: '#a59c8e', sand: '#ecd9a3', rock: '#b9b4aa', water: '#6cc0cf', light: 'rgba(240,250,190,.2)', dark: 'rgba(60,110,40,.1)' },
  host: { paving: '#cbc7be', plaza: '#d5d1c7', asph: '#6f757d', park: '#b9c97f', pitch: '#9cc46a', gravel: '#9b9284', sand: '#e5d4a0', rock: '#b4afa6', water: '#68b2c4', light: 'rgba(240,200,110,.2)', dark: 'rgba(90,80,30,.13)' },
  vinter: { paving: '#e9ebec', plaza: '#eef0f1', asph: '#5f656d', park: '#f4f7f9', pitch: '#eef3f6', gravel: '#e4e6e7', sand: '#eef0f0', rock: '#d9dde0', water: '#5f9fb5', light: 'rgba(255,255,255,.35)', dark: 'rgba(150,170,190,.12)' } };
const groundCanvas = document.createElement('canvas'); groundCanvas.width = Math.ceil((W1 - W0) * GS); groundCanvas.height = Math.ceil((N1 - N0) * GS);
const groundTex = new THREE.CanvasTexture(groundCanvas); groundTex.colorSpace = THREE.SRGBColorSpace; groundTex.anisotropy = aniso;
const GMASK = {}; // aerial-photo ground cover masks, loaded after the first paint
if (D.gmask) { let n = 0; for (const k of ['grass', 'hard']) { const im = new Image(); im.onload = () => { GMASK[k] = im; if (++n === 2 && GMASK.ready) drawGround(); }; im.src = 'gmask_' + k + '.png?v=72'; } }
function drawGround() {
  const c = groundCanvas, x = c.getContext('2d'), pal = GROUND_PAL[season.s];
  x.clearRect(0, 0, c.width, c.height);
  const { tx, ty } = paintGround(x, GS, { paving: pal.paving, plaza: pal.plaza, area: { park: pal.park, pitch: pal.pitch, sand: pal.sand, gravel: pal.gravel, rock: pal.rock, water: pal.water } });
  const polyPath = a => { for (const r of [a.p, ...a.o].map(P)) { r.forEach((p, i) => i ? x.lineTo(tx(p), ty(p)) : x.moveTo(tx(p), ty(p))); x.closePath(); } };
  x.save(); x.beginPath();
  for (const a of D.areas) if (a.c === 'park' || a.c === 'pitch') P(a.p).forEach((p, i) => i ? x.lineTo(tx(p), ty(p)) : x.moveTo(tx(p), ty(p)));
  x.clip('nonzero');
  for (let i = 0; i < 9000; i++) {
    const px = hash(i * 3 + 1) * c.width, py = hash(i * 7 + 2) * c.height, r = (4 + hash(i * 11 + 3) * 16) * GS, light = hash(i * 13) < .5;
    const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, light ? pal.light : pal.dark); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2);
  }
  x.restore();
  // ground cover read from the aerial photo: lawns outside the mapped parks (courtyards, verges), and paths and gravel inside parks
  if (GMASK.grass && D.gmask) {
    const g = D.gmask, dx = tx([g.x0, 0]), dy = ty([0, g.y1]), dw = g.w * g.res * GS, dh = g.h * g.res * GS;
    const tint = (img, colr) => { const t = document.createElement('canvas'); t.width = img.width; t.height = img.height; const q = t.getContext('2d'); q.drawImage(img, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = colr; q.fillRect(0, 0, t.width, t.height); return t; };
    x.save(); x.imageSmoothingEnabled = true;
    // hard ground only inside parks
    x.beginPath(); for (const a of D.areas) if (a.c === 'park') polyPath(a); x.clip('evenodd');
    x.globalAlpha = .9; x.drawImage(tint(GMASK.hard, pal.gravel), dx, dy, dw, dh); x.restore();
    // grass everywhere it was seen (the asphalt drawn next covers any that strays onto streets)
    x.save(); x.beginPath(); shore.forEach((p, i) => i ? x.lineTo(tx(p), ty(p)) : x.moveTo(tx(p), ty(p))); x.closePath(); x.clip(); x.globalAlpha = .95; x.drawImage(tint(GMASK.grass, pal.park), dx, dy, dw, dh); x.restore();
  }
  for (const q of D.sites || []) { const r = P(q.p); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; r.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
    const snow = season.s === 'vinter'; x.save(); x.beginPath(); r.forEach((p, i) => i ? x.lineTo(tx(p), ty(p)) : x.moveTo(tx(p), ty(p))); x.closePath(); x.fillStyle = snow ? '#dcd8d0' : '#bba98c'; x.fill(); x.clip();
    for (let i = 0; i < (x1 - x0) * (y1 - y0) / 45; i++) { const px = x0 + hash(i * 5 + x0) * (x1 - x0), py = y0 + hash(i * 9 + y0) * (y1 - y0), q2 = (2 + hash(i * 3) * 9) * GS, g = x.createRadialGradient(tx([px, 0]), ty([0, py]), 0, tx([px, 0]), ty([0, py]), q2), c2 = ['166,146,116', '206,192,166', '146,136,120', '184,160,124'][i % 4]; g.addColorStop(0, `rgba(${c2},.5)`); g.addColorStop(1, `rgba(${c2},0)`); x.fillStyle = g; x.fillRect(tx([px, 0]) - q2, ty([0, py]) - q2, q2 * 2, q2 * 2); }
    x.strokeStyle = 'rgba(120,102,78,.35)'; x.lineWidth = .5 * GS; for (let k = 0; k < 7; k++) for (const o of [0, 1.9]) { x.beginPath(); for (let t = 0; t <= 1.001; t += .1) { const px = x0 + (x1 - x0) * (hash(k * 3) + (hash(k * 7) - hash(k * 3)) * t) + Math.sin(t * 5 + k) * 9 + o, py = y0 + (y1 - y0) * (hash(k * 5) + (hash(k * 11) - hash(k * 5)) * t) + Math.cos(t * 4 + k) * 7; t ? x.lineTo(tx([px, 0]), ty([0, py])) : x.moveTo(tx([px, 0]), ty([0, py])); } x.stroke(); }
    x.restore(); }
  // asphalt, then (autumn) fallen leaves and (winter) snow piled along the kerbs
  x.fillStyle = pal.asph; x.beginPath(); for (const a of D.asph || []) polyPath(a); x.fill('evenodd');
  try { for (const pc of parkedCars) { x.save(); x.translate(tx([pc[0], 0]), ty([0, pc[1]])); x.rotate(-pc[2]); x.fillRect(-1.15 * GS, -2.7 * GS, 2.3 * GS, 5.4 * GS); x.restore(); } } catch (e) { } // parking bays (not laid out yet at the very first paint)
  if (season.s === 'vinter') { x.strokeStyle = 'rgba(244,247,249,.95)'; x.lineWidth = 1.1 * GS; x.lineJoin = 'round'; for (const cb of D.curbs || []) { const q = P(cb); x.beginPath(); q.forEach((p, i) => i ? x.lineTo(tx(p), ty(p)) : x.moveTo(tx(p), ty(p))); x.stroke(); } }
  if (season.s === 'host') {
    const T = P(D.trees); const cols = ['rgba(222,140,40,.75)', 'rgba(240,190,60,.7)', 'rgba(190,80,40,.65)', 'rgba(200,160,70,.6)'];
    for (let i = 0; i < T.length; i++) for (let k = 0; k < 14; k++) { const a = hash(i * 31 + k) * 6.28, d = hash(i * 17 + k * 3) * 4.5; x.fillStyle = cols[(i + k) % 4]; x.beginPath(); x.ellipse(tx([T[i][0] + Math.cos(a) * d, 0]), ty([0, T[i][1] + Math.sin(a) * d]), .32 * GS + 1, .2 * GS + 1, a, 0, 7); x.fill(); }
  }
  const id = x.getImageData(0, 0, c.width, c.height), d = id.data;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3]) { const n = (hash(i) - .5) * 12; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  x.putImageData(id, 0, 0);
  groundTex.needsUpdate = true;
}
const asTex = new THREE.DataTexture(AS.a, AS.w, AS.h, THREE.RedFormat); asTex.magFilter = asTex.minFilter = THREE.LinearFilter; asTex.unpackAlignment = 4; asTex.needsUpdate = true;
const asU = { tex: asTex, r: new THREE.Vector4(AS.x0, AS.y0, AS.w / AS.S, AS.h / AS.S) };
const groundMat = LOOK.ground(new THREE.MeshLambertMaterial({ map: groundTex, alphaTest: .5 }), '#include <map_fragment>', { ...asU, cut: true }); // pavements, yards and parks
const streetMat = LOOK.ground(new THREE.MeshLambertMaterial({ map: groundTex, alphaTest: .5 }), '#include <map_fragment>', { ...asU, cut: false }); // the carriageway, a kerb lower
const asIn = (x0, y0, x1, y1) => { const i0 = Math.max(0, Math.floor((x0 - AS.x0) * AS.S)), i1 = Math.min(AS.w - 1, Math.ceil((x1 - AS.x0) * AS.S)), j0 = Math.max(0, Math.floor((y0 - AS.y0) * AS.S)), j1 = Math.min(AS.h - 1, Math.ceil((y1 - AS.y0) * AS.S)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (AS.a[j * AS.w + i] > 60) return true; return false; };
const TILES = []; // fine ground tiles, each with three levels of detail
{
  const nx = HG.nx, ny = HG.ny, c = HG.c, q = FT / c, uvOf = (x, y) => [(x - W0) / (W1 - W0), 1 - (N1 - y) / (N1 - N0)];
  const pos = new Float32Array(nx * ny * 3), uv = new Float32Array(nx * ny * 2), idx = [], idxS = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = HG.x0 + i * c, y = HG.y0 + j * c, k = j * nx + i, t = uvOf(x, y); pos[k * 3] = x; pos[k * 3 + 1] = HG.v[k]; pos[k * 3 + 2] = -y; uv[k * 2] = t[0]; uv[k * 2 + 1] = t[1];
    if (i < nx - 1 && j < ny - 1) { const ti = Math.floor(i / q), tj = Math.floor(j / q); if (ti < FNX && tj < FNY && FMAP[tj * FNX + ti] >= 0) continue; if (x < W0 - 4 || x > W1 || y < N0 - 4 || y > N1) continue; idx.push(k, k + 1, k + nx, k + 1, k + nx + 1, k + nx); if (asIn(x, y, x + c, y + c)) idxS.push(k, k + 1, k + nx, k + 1, k + nx + 1, k + nx); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, groundMat); m.receiveShadow = true; scene.add(m);
  { const pS = pos.slice(); for (let k = 0; k < nx * ny; k++) pS[k * 3 + 1] -= drop(pS[k * 3], -pS[k * 3 + 2]); const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.BufferAttribute(pS, 3)); g2.setAttribute('uv', g.attributes.uv); g2.setAttribute('normal', g.attributes.normal); g2.setIndex(idxS); const m2 = new THREE.Mesh(g2, streetMat); m2.receiveShadow = true; scene.add(m2); }
  if (FV) { const n = FT + 1, IDX = [1, 2, 4].map(st => { const o = []; for (let j = 0; j < FT; j += st) for (let i = 0; i < FT; i += st) { const a = j * n + i; o.push(a, a + st, a + st * n, a + st, a + st * n + st, a + st * n); }
      const N = n * n; for (let s = 0; s < 4; s++) for (let k = 0; k < FT; k += st) { const e = (s * n + k), at = v => s === 0 ? v : s === 1 ? FT * n + v : s === 2 ? v * n : v * n + FT, a = at(k), b = at(k + st), a2 = N + s * n + k, b2 = a2 + st; if (s === 0 || s === 3) o.push(a, a2, b, b, a2, b2); else o.push(a, b, a2, b, b2, a2); } return new THREE.BufferAttribute(new Uint16Array(o), 1); }); // skirts hide the seams between levels
    const HOLES = [[-107, -75.6, -102.9, -62.4], [114.2, -57.2, 123.5, -44]]; // where the tunnel comes out
    const holed = (ix, li, bx, by) => { const h = HOLES.filter(q => q[0] < bx + FT && q[2] > bx && q[1] < by + FT && q[3] > by); if (!h.length) return ix; const o = [], a = ix.array; for (let i = 0; i < a.length; i += 3) { let cx = 0, cy = 0, sk = false; for (let j = 0; j < 3; j++) { const v = a[i + j]; if (v >= n * n) sk = true; cx += (v % n) / 3; cy += Math.floor(v / n) / 3; } cx += bx; cy += by; if (!sk && h.some(q => cx > q[0] && cx < q[2] && cy > q[1] && cy < q[3])) continue; o.push(a[i], a[i + 1], a[i + 2]); } return new THREE.BufferAttribute(new Uint16Array(o), 1); };
    FG.tiles.forEach(([ti, tj], k) => { const N = n * n, p = new Float32Array((N + 4 * n) * 3), t = new Float32Array((N + 4 * n) * 2), nr = new Float32Array((N + 4 * n) * 3), bx = HG.x0 + ti * FT, by = HG.y0 + tj * FT; let lo = 1e9, hi = -1e9;
      const put = (o, i, j, d) => { const x = bx + i, y = by + j, h = FV[k * N + j * n + i] / 100, u = uvOf(x, y); p[o * 3] = x; p[o * 3 + 1] = h - d; p[o * 3 + 2] = -y; t[o * 2] = u[0]; t[o * 2 + 1] = u[1]; const dx = gBase(x + 1, y) - gBase(x - 1, y), dy = gBase(x, y + 1) - gBase(x, y - 1), l = Math.hypot(dx, dy, 2); nr[o * 3] = -dx / l; nr[o * 3 + 1] = 2 / l; nr[o * 3 + 2] = dy / l; lo = Math.min(lo, h); hi = Math.max(hi, h); };
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) put(j * n + i, i, j, 0); for (let s = 0; s < 4; s++) for (let v = 0; v < n; v++) put(N + s * n + v, s === 2 ? 0 : s === 3 ? FT : v, s === 0 ? 0 : s === 1 ? FT : v, .8);
      const P0 = new THREE.BufferAttribute(p, 3), T0 = new THREE.BufferAttribute(t, 2), N0_ = new THREE.BufferAttribute(nr, 3), sph = new THREE.Sphere(new THREE.Vector3(bx + FT / 2, (lo + hi) / 2, -(by + FT / 2)), Math.hypot(FT * .72, (hi - lo) / 2 + 1));
      const ge = IDX.map((ix, li) => { ix = holed(ix, li, bx, by); const q2 = new THREE.BufferGeometry(); q2.setAttribute('position', P0); q2.setAttribute('uv', T0); q2.setAttribute('normal', N0_); q2.setIndex(ix); q2.boundingSphere = sph; return q2; }); const me = new THREE.Mesh(ge[2], groundMat); me.receiveShadow = true; scene.add(me); let me2 = null, ge2 = null; if (asIn(bx, by, bx + FT, by + FT)) { const pS = p.slice(); for (let q = 0; q < pS.length; q += 3) pS[q + 1] -= drop(pS[q], -pS[q + 2]); const P2 = new THREE.BufferAttribute(pS, 3); ge2 = ge.map(e => { const q2 = new THREE.BufferGeometry(); q2.setAttribute('position', P2); q2.setAttribute('uv', T0); q2.setAttribute('normal', N0_); q2.setIndex(e.index); q2.boundingSphere = sph; return q2; }); me2 = new THREE.Mesh(ge2[2], streetMat); me2.receiveShadow = true; scene.add(me2); }
      TILES.push({ me2, ge2, me, ge, x: bx + FT / 2, y: by + FT / 2, l: 2 }); }); }
}
const tileLOD = (x, y) => { const k = QUALITY === 'låg' ? .5 : 1; for (const t of TILES) { const d = Math.max(Math.abs(t.x - x), Math.abs(t.y - y)), l = d < 130 * k ? 0 : d < 330 * k ? 1 : 2; if (l !== t.l) { t.l = l; t.me.geometry = t.ge[l]; if (t.me2) t.me2.geometry = t.ge2[l]; } } };

// ---------- roads and paths (draped ribbons)
const roadG = new Geo(false);
const ROAD = [col('#6d737b'), col('#d9c8a5'), col('#c7bba7')], DASH = col('#f4f1e8');
function densify(pts, max) {
  const o = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / max);
    for (let k = 1; k <= n; k++) o.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
  }
  return o;
}
const markG = new Geo(false);
// footpaths and cycle paths are not painted where they run inside a street's carriageway: OSM's pavement lines sit inside the widened streets
const CARG = new Map(), CARC = 16;
for (const r of D.roads) if (r.k === 0) { const p = P(r.p); for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1], s = [a[0], a[1], b[0], b[1], r.w / 2];
  for (let gx = Math.floor((Math.min(a[0], b[0]) - s[4]) / CARC); gx <= Math.floor((Math.max(a[0], b[0]) + s[4]) / CARC); gx++) for (let gy = Math.floor((Math.min(a[1], b[1]) - s[4]) / CARC); gy <= Math.floor((Math.max(a[1], b[1]) + s[4]) / CARC); gy++) { const k = gx + ',' + gy; if (!CARG.has(k)) CARG.set(k, []); CARG.get(k).push(s); } } }
const inCarriage = (x, y, m = .3) => { for (const s of CARG.get(Math.floor(x / CARC) + ',' + Math.floor(y / CARC)) || []) { const ex = s[2] - s[0], ey = s[3] - s[1], l2 = ex * ex + ey * ey || 1, t = Math.max(0, Math.min(1, ((x - s[0]) * ex + (y - s[1]) * ey) / l2)); if (Math.hypot(x - s[0] - ex * t, y - s[1] - ey * t) < s[4] - m) return true; } return false; };
const PARK0 = new Map(); // parks and pitches, for the colour of the paths through them
for (const a of D.areas) if (a.c === 'park' || a.c === 'pitch') { const r = P(a.p); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; r.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
  for (let gx = Math.floor(x0 / CARC); gx <= Math.floor(x1 / CARC); gx++) for (let gy = Math.floor(y0 / CARC); gy <= Math.floor(y1 / CARC); gy++) { const k = gx + ',' + gy; if (!PARK0.has(k)) PARK0.set(k, []); PARK0.get(k).push([x0, y0, x1, y1, r]); } }
const inPark0 = (x, y) => (PARK0.get(Math.floor(x / CARC) + ',' + Math.floor(y / CARC)) || []).some(p => x >= p[0] && x <= p[2] && y >= p[1] && y <= p[3] && pip(p[4], x, y));
// paths in parks are gravel; pavements and paths elsewhere are the same grey stone as the ground, and cycle paths are asphalt
const onSurf = (x, y, w) => ((D.plan && D.plan.surf) || []).some(q => { for (let i = 2; i < q.length - 3; i += 2) { const ax = q[i], ay = q[i + 1], ex = q[i + 2] - ax, ey = q[i + 3] - ay, t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1))); if (Math.hypot(x - ax - ex * t, y - ay - ey * t) < q[1] + w * .8) return true; } return false; }); // the street plan lays its own surface here
const PATHC = [null, [col('#c3c0b9'), ROAD[1]], [col('#7f848b'), ROAD[2]]];
const lane0 = r => 1.05 * ((r.pr || 0) - (r.pl || 0)); // centre of the free carriageway, in the road's left-normal coordinate
const onZebra = (() => { const G = new Map(); for (const c of D.xcross || []) { const k = Math.floor(c[0] / 20) + ',' + Math.floor(c[1] / 20); (G.get(k) || G.set(k, []).get(k)).push(c); } return (x, y) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const c of G.get(Math.floor(x / 20) + i + ',' + (Math.floor(y / 20) + j)) || []) { const dx = Math.sin(c[2]), dy = Math.cos(c[2]), u = (x - c[0]) * dx + (y - c[1]) * dy, v = (x - c[0]) * -dy + (y - c[1]) * dx; if (Math.abs(u) < 2.9 && Math.abs(v) < c[3] / 2 + .5) return true; } return false; }; })(); // lane lines stop short of a crossing
for (const r of D.roads) {
  if (r.k === 0) { // centre line on two-way streets, lane lines between lanes in the same direction
    if (r.sv || r.nl) continue; // nl: painted by the street plan
    const raw = P(r.p), o = lane0(r), ln = Math.max(r.ow ? 1 : 2, r.ln || (r.ow ? 1 : 2));
    const pw = (r.po ? 4.6 : 2.1), fw = Math.max(2.8 * ln, r.w - pw * ((r.pl || 0) + (r.pr || 0))), lw = fw / ln;
    const lines = []; // [offset, solid]
    for (let k = 1; k < ln; k++) { const centre = !r.ow && k * 2 === ln; lines.push([o + (k - ln / 2) * lw, centre && r.w >= 13]); }
    if (!lines.length) continue;
    for (let i = 0; i < raw.length - 1; i++) {
      const a = raw[i], b = raw[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < .5 || (r.b && onDeck((a[0] + b[0]) / 2, (a[1] + b[1]) / 2))) continue; const dx = (b[0] - a[0]) / len, dy = (b[1] - a[1]) / len;
      for (const [lo, solid] of lines.flatMap(l => l[1] ? [[l[0] - .15, true], [l[0] + .15, true]] : [l])) {
        const ox = -dy * lo, oy = dx * lo;
        for (let t = solid ? 0 : 1; t < len - (solid ? 0 : 1); t += solid ? 1.5 : 6) {
          const e2 = Math.min(len, t + (solid ? 1.5 : 3)); if (onZebra(a[0] + dx * t + ox, a[1] + dy * t + oy) || onZebra(a[0] + dx * e2 + ox, a[1] + dy * e2 + oy)) continue;
          const s0 = [a[0] + dx * t + ox, a[1] + dy * t + oy], e = [a[0] + dx * e2 + ox, a[1] + dy * e2 + oy], hw_ = solid ? .06 : .075, nx = -dy * hw_, ny = dx * hw_;
          const q = [[s0[0] + nx, s0[1] + ny], [s0[0] - nx, s0[1] - ny], [e[0] - nx, e[1] - ny], [e[0] + nx, e[1] + ny]].map(p => [p[0], hAt(p[0], p[1]) + .05, -p[1]]);
          markG.tri(q[0], q[1], q[2], DASH); markG.tri(q[0], q[2], q[3], DASH);
        }
      }
    }
    continue;
  }
  if (r.nl) continue;
  const pts = densify(P(r.p), 2), w = r.w / 2, off = .12, c = ROAD[r.k];
  const n = pts.length; if (n < 2) continue;
  const L = [], R = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[i], d = pts[Math.min(n - 1, i + 1)];
    let n1 = [-(b[1] - a[1]), b[0] - a[0]], n2 = [-(d[1] - b[1]), d[0] - b[0]];
    const l1 = Math.hypot(...n1) || 1, l2 = Math.hypot(...n2) || 1; n1 = [n1[0] / l1, n1[1] / l1]; n2 = [n2[0] / l2, n2[1] / l2];
    if (i === 0) n1 = n2; if (i === n - 1) n2 = n1;
    let m = [n1[0] + n2[0], n1[1] + n2[1]]; const ml = Math.hypot(...m) || 1; m = [m[0] / ml, m[1] / ml];
    const s = w / Math.max(0.5, m[0] * n1[0] + m[1] * n1[1]);
    L.push([b[0] + m[0] * s, b[1] + m[1] * s]); R.push([b[0] - m[0] * s, b[1] - m[1] * s]);
  }
  const V = p => [p[0], hAt(p[0], p[1]) + off, -p[1]];
  const inC = pts.map(p => inCarriage(p[0], p[1]) || onSurf(p[0], p[1], w) || (r.b && onDeck(p[0], p[1])));
  const cAt = p => PATHC[r.k] ? PATHC[r.k][inPark0(p[0], p[1]) ? 1 : 0] : c;
  for (let i = 0; i < n - 1; i++) { if (inC[i] && inC[i + 1]) continue; const q = [L[i], R[i], R[i + 1], L[i + 1]].map(V), cc = cAt([(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2]); roadG.tri(q[0], q[1], q[2], cc); roadG.tri(q[0], q[2], q[3], cc); }
  for (const e of [pts[0], pts[n - 1]]) { if (inCarriage(e[0], e[1])) continue; const ce = V(e); ce[1] -= .003; for (let k = 0; k < 8; k++) {
    const a1 = k / 8 * Math.PI * 2, a2 = (k + 1) / 8 * Math.PI * 2;
    const p1 = V([e[0] + Math.cos(a1) * w, e[1] + Math.sin(a1) * w]), p2 = V([e[0] + Math.cos(a2) * w, e[1] + Math.sin(a2) * w]); p1[1] -= .003; p2[1] -= .003;
    roadG.tri(ce, p1, p2, cAt(e));
  } }
}
{ const m = new THREE.Mesh(roadG.build(), LOOK.ground(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), '#include <color_fragment>')); m.receiveShadow = true; scene.add(m); }
// pedestrian crossings: zebra bars, or dashed edges at signals
for (const [cx, cy, a, w, kind] of D.xcross || []) { if (onDeck(cx, cy)) continue;
  const dx = Math.sin(a), dy = Math.cos(a), nx = -dy, ny = dx, half = w / 2 - .25;
  const quad = (p0, p1, hw, c) => { const ux = (p1[0] - p0[0]), uy = (p1[1] - p0[1]), l = Math.hypot(ux, uy) || 1, px = -uy / l * hw, py = ux / l * hw; const q = [[p0[0] + px, p0[1] + py], [p0[0] - px, p0[1] - py], [p1[0] - px, p1[1] - py], [p1[0] + px, p1[1] + py]].map(p => [p[0], hAt(p[0], p[1]) + .055, -p[1]]); markG.tri(q[0], q[1], q[2], c); markG.tri(q[0], q[2], q[3], c); };
  if (kind === 2) for (let t = -half; t < half; t += 1) quad([cx + nx * t, cy + ny * t], [cx + nx * (t + .5), cy + ny * (t + .5)], 1.4, DASH);
  else if (kind === 3) for (const sgn of [-1, 1]) for (let t = -half; t < half; t += .9) quad([cx + nx * t + dx * 1.6 * sgn, cy + ny * t + dy * 1.6 * sgn], [cx + nx * (t + .45) + dx * 1.6 * sgn, cy + ny * (t + .45) + dy * 1.6 * sgn], .1, DASH);
}
{ const m = new THREE.Mesh(markG.build(), LOOK.marking(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }))); m.receiveShadow = true; scene.add(m); }
// Essingeleden: a concrete viaduct on pillars above the streets, with ramps down; no traffic, not walkable
const PILLARS = [];
{
  const G = new Geo(false), GA = new Geo(false), A = col('#6d737b'), C = col('#c4c0b7'), Cd = col('#d3cfc6'), W_ = col('#f4f1e8'), CU = col('#a4adbd'), CG = col('#8f98a8');
  for (const m of D.mways || []) {
    const pts = P(m.p), el = m.el, n = pts.length; if (n < 2) continue;
    const hw = m.w / 2, L = [], R = [], Y = [];
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[i], d = pts[Math.min(n - 1, i + 1)];
      let tx = d[0] - a[0], ty = d[1] - a[1]; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
      L.push([b[0] - ty * hw, b[1] + tx * hw]); R.push([b[0] + ty * hw, b[1] - tx * hw]);
      Y.push(m.z ? Math.max(hAt(b[0], b[1]) + .12, m.z[i] + .05) : hAt(b[0], b[1]) + Math.max(.12, el[i]));
    }
    const V = (p, y) => [p[0], y, -p[1]];
    for (let i = 0; i < n - 1; i++) {
      const y0 = Y[i], y1 = Y[i + 1];
      GA.tri(V(L[i], y0), V(R[i], y0), V(R[i + 1], y1), A); GA.tri(V(L[i], y0), V(R[i + 1], y1), V(L[i + 1], y1), A); // deck
      if (Math.max(el[i], el[i + 1]) > .6) for (const [S, sg] of [[L, 1], [R, -1]]) { // fascia below and a parapet on top
        const a = S[i], b = S[i + 1];
        G.tri(V(a, y0 - 1.1), V(b, y1 - 1.1), V(b, y1 + .9), Cd); G.tri(V(a, y0 - 1.1), V(b, y1 + .9), V(a, y0 + .9), Cd);
        G.tri(V(L[i], y0 - 1.1), V(R[i + 1], y1 - 1.1), V(R[i], y0 - 1.1), CU); G.tri(V(L[i], y0 - 1.1), V(L[i + 1], y1 - 1.1), V(R[i + 1], y1 - 1.1), CU);
      }
      if (Math.max(el[i], el[i + 1]) > 3) for (const f of m.w > 9 ? [.2, .5, .8] : [.5]) { // girders under the deck
        const at2 = (j, o) => [L[j][0] + (R[j][0] - L[j][0]) * (f + o / m.w), L[j][1] + (R[j][1] - L[j][1]) * (f + o / m.w)], a1 = at2(i, -.55), a2 = at2(i, .55), b1 = at2(i + 1, -.55), b2 = at2(i + 1, .55), h0 = y0 - 1.1, h1 = y1 - 1.1, d = .75;
        G.tri(V(a1, h0 - d), V(b2, h1 - d), V(a2, h0 - d), CU); G.tri(V(a1, h0 - d), V(b1, h1 - d), V(b2, h1 - d), CU);
        for (const [q0, q1] of [[a1, b1], [a2, b2]]) { G.tri(V(q0, h0 - d), V(q1, h1 - d), V(q1, h1), CG); G.tri(V(q0, h0 - d), V(q1, h1), V(q0, h0), CG); } }
      // lane lines on the deck
      const a = pts[i], b = pts[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < .5) continue; const dx = (b[0] - a[0]) / len, dy = (b[1] - a[1]) / len;
      for (const lo of [-hw + .5, hw - .5]) { const ox = -dy * lo, oy = dx * lo, nx = -dy * .09, ny = dx * .09, s0 = [a[0] + ox, a[1] + oy], e = [b[0] + ox, b[1] + oy]; // solid edge lines
        G.tri(V([s0[0] + nx, s0[1] + ny], y0 + .03), V([s0[0] - nx, s0[1] - ny], y0 + .03), V([e[0] - nx, e[1] - ny], y1 + .03), W_); G.tri(V([s0[0] + nx, s0[1] + ny], y0 + .03), V([e[0] - nx, e[1] - ny], y1 + .03), V([e[0] + nx, e[1] + ny], y1 + .03), W_); }
      for (let k = 1; k < m.ln; k++) { const lo = -hw + .6 + k * (m.w - 1.2) / m.ln, ox = -dy * lo, oy = dx * lo;
        for (let t = 1; t < len - 1; t += 9) { const e2 = Math.min(len, t + 3), f0 = t / len, f1 = e2 / len, ya = y0 + (y1 - y0) * f0 + .03, yb = y0 + (y1 - y0) * f1 + .03;
          const s0 = [a[0] + dx * t + ox, a[1] + dy * t + oy], e = [a[0] + dx * e2 + ox, a[1] + dy * e2 + oy], nx = -dy * .1, ny = dx * .1;
          G.tri(V([s0[0] + nx, s0[1] + ny], ya), V([s0[0] - nx, s0[1] - ny], ya), V([e[0] - nx, e[1] - ny], yb), W_); G.tri(V([s0[0] + nx, s0[1] + ny], ya), V([e[0] - nx, e[1] - ny], yb), V([e[0] + nx, e[1] + ny], yb), W_); } }
    }
    // pillars every ~24 m where the deck is high enough to walk under
    let acc = 12;
    for (let i = 0; i < n - 1; i++) { const a = pts[i], b = pts[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      while (acc < len) { const f = acc / len, x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f, e = el[i] + (el[i + 1] - el[i]) * f;
        if (e > 3 && pip(shore, x, y)) { const dx = (b[0] - a[0]) / len, dy = (b[1] - a[1]) / len, sp = m.w > 9 ? [-m.w / 4, m.w / 4] : [0];
          for (const o of sp) PILLARS.push([x - dy * o, y + dx * o, e - 1.1]); }
        acc += 24; }
      acc -= len; }
  }
  const mesh = new THREE.Mesh(G.build(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh); { const t = new THREE.Mesh(GA.build(), LOOK.ground(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), '#include <color_fragment>')); t.castShadow = t.receiveShadow = true; scene.add(t); }
  for (let k = PILLARS.length - 1; k >= 0; k--) { const [x, y] = PILLARS[k]; if (D.roads.some(r => { if (r.k !== 0 || r.b) return false; for (let i = 0; i < r.p.length - 2; i += 2) { const ax = r.p[i] / 10, ay = r.p[i + 1] / 10, ex = r.p[i + 2] / 10 - ax, ey = r.p[i + 3] / 10 - ay, t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1))); if (Math.hypot(x - ax - ex * t, y - ay - ey * t) < 2.6) return true; } return false; })) PILLARS.splice(k, 1); } // never in a lane
  if (PILLARS.length) {
    const pm = new THREE.InstancedMesh(new THREE.CylinderGeometry(.7, .8, 1, 12).translate(0, .5, 0), new THREE.MeshLambertMaterial({ color: col('#aeaba3') }), PILLARS.length);
    const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3();
    PILLARS.forEach((q, i) => { const g = hAt(q[0], q[1]); m4.compose(v3.set(q[0], g, -q[1]), q4, s3.set(1, q[2] + .2, 1)); pm.setMatrixAt(i, m4); });
    pm.castShadow = true; pm.receiveShadow = true; scene.add(pm);
  }
}
const DKD = DECKS.draw(scene, DK, gAt, pip, shore); DECKS.tunnel(scene, DK);
// granite kerbs all along the edge of the asphalt: a stone's width of top, level with the pavement, and the drop to the street
{
  const g = new Geo(false), top = col('#cfcbc2'), side = col('#a8a49b'), dark = col('#8d8980');
  const open = (x, y) => { const c = DK.at(x, y, 1.2); return !!c && c.some(q => Math.abs(q.z - gBase(x, y)) < 1.6); }; // the street runs on over a bridge
  for (const a of D.asph || []) for (const ring of [a.p, ...a.o]) { let r = P(ring); if (r.length < 3) continue; const d = []; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < .03) continue; const n = Math.max(1, Math.ceil(L / 3)); for (let k = 0; k < n; k++) d.push([p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n]); }
    const n = d.length; if (n < 3) continue; const sg = (ring === a.p ? 1 : -1) * (area2(d) > 0 ? 1 : -1); // which side is pavement
    const N = d.map((p, i) => { const o = d[(i + n - 1) % n], q = d[(i + 1) % n], l0 = Math.hypot(p[0] - o[0], p[1] - o[1]) || 1, l1 = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, n0 = [(p[1] - o[1]) / l0, -(p[0] - o[0]) / l0], n1 = [(q[1] - p[1]) / l1, -(q[0] - p[0]) / l1]; let mx = n0[0] + n1[0], my = n0[1] + n1[1]; const l = Math.hypot(mx, my) || 1; mx /= l; my /= l; const m = Math.min(1.6, 1 / Math.max(.4, mx * n1[0] + my * n1[1])); return [mx * m * sg, my * m * sg]; });
    for (let i = 0; i < n; i++) { const p = d[i], q = d[(i + 1) % n], nx = N[i][0], ny = N[i][1], mx = N[(i + 1) % n][0], my = N[(i + 1) % n][1], cx = (p[0] + q[0]) / 2, cy = (p[1] + q[1]) / 2; if (open(cx + (nx + mx) * .5, cy + (ny + my) * .5)) continue;
      const hp = gBase(p[0], p[1]), hq = gBase(q[0], q[1]), V = (x, y, h) => [x, h, -y], w = .3, e = -.03;
      const A = V(p[0] + nx * e, p[1] + ny * e, hp - drop(p[0], p[1]) - .06), B = V(q[0] + mx * e, q[1] + my * e, hq - drop(q[0], q[1]) - .06), A1 = V(p[0] + nx * .0, p[1] + ny * .0, hp - .005), B1 = V(q[0] + mx * .0, q[1] + my * .0, hq - .005), A2 = V(p[0] + nx * .03, p[1] + ny * .03, hp + .018), B2 = V(q[0] + mx * .03, q[1] + my * .03, hq + .018), A3 = V(p[0] + nx * w, p[1] + ny * w, gBase(p[0] + nx * w, p[1] + ny * w) + .014), B3 = V(q[0] + mx * w, q[1] + my * w, gBase(q[0] + mx * w, q[1] + my * w) + .014);
      const t = i % 3 ? top : top.clone().multiplyScalar(.93), Q = (a1, b1, c1, d1, c) => { if (sg > 0) { g.tri(a1, b1, c1, c); g.tri(a1, c1, d1, c); } else { g.tri(a1, c1, b1, c); g.tri(a1, d1, c1, c); } };
      Q(A, B, B1, A1, i % 3 ? side : dark); Q(A1, B1, B2, A2, t); Q(A2, B2, B3, A3, t); } }
  const m = new THREE.Mesh(g.build(), LOOK.street(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }))); m.receiveShadow = true; scene.add(m); window.__kerbMesh = m;
}

// ---------- facade textures (one cell = one floor x one 3 m bay)
function tex(draw, w = 64, h = 64) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); draw(x);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t;
}
const GLASS = '#56707f', FRAME = '#fffdf6';
const TEX = {
  townA: tex(x => { x.fillStyle = FRAME; x.fillRect(20, 12, 24, 38); x.fillStyle = GLASS; x.fillRect(23, 15, 18, 32); x.fillStyle = FRAME; x.fillRect(31, 15, 2, 32); x.fillRect(23, 27, 18, 2); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(24, 16, 6, 10); x.fillStyle = '#e6dfcf'; x.fillRect(18, 50, 28, 3); x.fillStyle = 'rgba(0,0,0,.05)'; x.fillRect(0, 61, 64, 3); }),
  townB: tex(x => { x.fillStyle = '#f3ede0'; x.beginPath(); x.moveTo(16, 12); x.lineTo(32, 4); x.lineTo(48, 12); x.fill(); x.fillRect(18, 12, 28, 3); x.fillStyle = FRAME; x.fillRect(21, 15, 22, 34); x.fillStyle = GLASS; x.fillRect(24, 18, 16, 28); x.fillStyle = FRAME; x.fillRect(31, 18, 2, 28); x.fillRect(24, 29, 16, 2); x.fillStyle = 'rgba(255,255,255,.3)'; x.fillRect(25, 19, 5, 9); x.fillStyle = '#e6dfcf'; x.fillRect(19, 49, 26, 3); }),
  plinth: tex(x => { x.fillStyle = 'rgba(0,0,0,.09)'; for (let y = 6; y < 64; y += 9) x.fillRect(0, y, 64, 1.5); x.fillStyle = FRAME; x.fillRect(21, 16, 22, 34); x.beginPath(); x.arc(32, 17, 11, Math.PI, 0); x.fill(); x.fillStyle = GLASS; x.fillRect(24, 18, 16, 30); x.beginPath(); x.arc(32, 18, 8, Math.PI, 0); x.fill(); }),
  shop: tex(x => { x.fillStyle = '#3d4a54'; x.fillRect(0, 4, 64, 9); x.fillStyle = FRAME; x.fillRect(3, 15, 58, 49); x.fillStyle = '#4c6574'; x.fillRect(6, 18, 52, 46); x.fillStyle = 'rgba(255,236,190,.55)'; x.fillRect(8, 40, 48, 24); x.fillStyle = 'rgba(255,255,255,.3)'; x.fillRect(9, 20, 14, 16); x.fillStyle = FRAME; x.fillRect(31, 18, 2, 46); }),
  funkis: tex(x => { x.fillStyle = '#f7f5ef'; x.fillRect(15, 17, 34, 30); x.fillStyle = '#5b7584'; x.fillRect(17, 19, 30, 26); x.fillStyle = '#f7f5ef'; x.fillRect(31, 19, 2, 26); x.fillStyle = 'rgba(255,255,255,.3)'; x.fillRect(18, 20, 8, 9); }),
  office: tex(x => { x.fillStyle = '#5f7a8a'; x.fillRect(0, 16, 64, 30); x.fillStyle = '#e9eef1'; x.fillRect(30, 16, 4, 30); x.fillStyle = 'rgba(255,255,255,.3)'; x.fillRect(4, 18, 20, 8); }),
  hut: tex(x => { x.fillStyle = FRAME; x.fillRect(22, 20, 20, 20); x.fillStyle = '#4f6672'; x.fillRect(25, 23, 14, 14); x.fillStyle = FRAME; x.fillRect(31, 23, 2, 14); }),
  brick: tex(x => { x.fillStyle = '#b66d55'; x.fillRect(0, 0, 64, 64); x.fillStyle = 'rgba(70,30,20,.22)'; for (let y = 0; y < 64; y += 4) { x.fillRect(0, y, 64, 1); for (let xx = (y / 4) % 2 ? 0 : 4; xx < 64; xx += 8) x.fillRect(xx, y, 1, 4); } x.fillStyle = '#e9dccb'; x.fillRect(22, 12, 20, 38); x.beginPath(); x.arc(32, 13, 10, Math.PI, 0); x.fill(); x.fillStyle = GLASS; x.fillRect(25, 14, 14, 34); x.beginPath(); x.arc(32, 14, 7, Math.PI, 0); x.fill(); })
};
if (TS) {
  const arch = (x, x0, y0, w, h, r) => { x.beginPath(); x.moveTo(x0, y0 + h); x.lineTo(x0, y0 + r); x.arc(x0 + w / 2, y0 + r, w / 2, Math.PI, 0); x.lineTo(x0 + w, y0 + h); x.closePath(); x.fill(); };
  const win = (x, flowers, round = true) => {
    x.fillStyle = '#ffffff'; round ? arch(x, 17, 8, 30, 46, 15) : x.fillRect(16, 12, 32, 40);
    x.fillStyle = '#35576a'; round ? arch(x, 22, 13, 20, 38, 10) : x.fillRect(21, 17, 22, 30);
    x.fillStyle = '#ffffff'; x.fillRect(31, round ? 13 : 17, 2, round ? 38 : 30); x.fillRect(22, 33, 20, 2);
    x.fillStyle = 'rgba(255,255,255,.28)'; x.fillRect(23, 20, 6, 10);
    x.fillStyle = '#ffffff'; x.fillRect(14, 53, 36, 4);
    if (flowers) { x.fillStyle = '#8a5a44'; x.fillRect(18, 49, 28, 5); for (let k = 0; k < 7; k++) { x.fillStyle = ['#f06b7e', '#ffd166', '#f6f2ea', '#ef8a5a'][k % 4]; x.beginPath(); x.arc(20 + k * 4, 48, 2.6, 0, 7); x.fill(); } }
  };
  TEX.townA = tex(x => win(x, false)); TEX.townB = tex(x => win(x, true)); TEX.funkis = tex(x => win(x, false, false)); TEX.french = tex(x => win(x, false));
  TEX.plinth = tex(x => { x.fillStyle = 'rgba(0,0,0,.06)'; for (let y = 8; y < 50; y += 8) x.fillRect(0, y, 64, 1.2); x.fillStyle = '#ffffff'; arch(x, 16, 10, 32, 54, 16); x.fillStyle = '#2f4d5e'; arch(x, 21, 15, 22, 49, 11); x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(23, 22, 6, 12); x.fillStyle = 'rgba(70,70,72,.32)'; x.fillRect(0, 52, 64, 12); x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(0, 52, 64, 1.5); }); // rusticated joints and a granite base
}
{ // brick: mortar courses over the house's own colour, windows like the town houses (Street View: Kungsholms strand, Norr Mälarstrand)
  const bricks = x => { x.fillStyle = 'rgba(60,40,32,.16)'; for (let y = 0; y < 64; y += 4) { x.fillRect(0, y, 64, 1); for (let xx = (y / 4) % 2 ? 0 : 4; xx < 64; xx += 8) x.fillRect(xx, y, 1, 4); } };
  TEX.tbrick = tex(x => { bricks(x); x.fillStyle = '#f2ece0'; x.fillRect(19, 11, 26, 40); x.fillStyle = GLASS; x.fillRect(22, 14, 20, 34); x.fillStyle = '#f2ece0'; x.fillRect(31, 14, 2, 34); x.fillRect(22, 28, 20, 2); x.fillStyle = 'rgba(255,255,255,.3)'; x.fillRect(23, 15, 6, 10); });
  TEX.tbrickA = tex(x => { bricks(x); x.fillStyle = '#f2ece0'; x.fillRect(18, 22, 28, 32); x.beginPath(); x.arc(32, 23, 14, Math.PI, 0); x.fill(); x.fillStyle = GLASS; x.fillRect(22, 24, 20, 28); x.beginPath(); x.arc(32, 25, 10, Math.PI, 0); x.fill(); x.fillStyle = '#f2ece0'; x.fillRect(31, 16, 2, 36); });
  TEX.granite = tex(x => { x.fillStyle = 'rgba(0,0,0,.05)'; for (let y = 6; y < 64; y += 8) x.fillRect(0, y, 64, 1.2); x.fillStyle = '#ffffff'; x.fillRect(18, 14, 28, 36); x.fillStyle = '#35576a'; x.fillRect(22, 18, 20, 30); x.fillStyle = '#ffffff'; x.fillRect(31, 18, 2, 30); x.fillStyle = 'rgba(60,60,62,.38)'; x.fillRect(0, 52, 64, 12); });
}
Object.assign(TEX, LOOK.windowTextures(aniso)); LOOK.setLow(QUALITY === 'låg'); const roomsReady = LOOK.loadRooms(aniso);
const wallGeo = {}; for (const k of [...Object.keys(TEX), 'plain']) wallGeo[k] = new Geo(true);
// a street within r metres of a point (before the road grid exists): used for which facades face the street
const nearCar = (x, y, r) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const s of CARG.get((Math.floor(x / CARC) + i) + ',' + (Math.floor(y / CARC) + j)) || []) { const ex = s[2] - s[0], ey = s[3] - s[1], l2 = ex * ex + ey * ey || 1, t = Math.max(0, Math.min(1, ((x - s[0]) * ex + (y - s[1]) * ey) / l2)); if (Math.hypot(x - s[0] - ex * t, y - s[1] - ey * t) < s[4] + r) return true; } return false; };
function brickFill(x, w, h, base = '#87432f') {
  x.fillStyle = base; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(60,20,12,.22)';
  for (let y = 0; y < h; y += 3) { x.fillRect(0, y, w, .8); for (let xx = (y / 3) % 2 ? 0 : 3; xx < w; xx += 6) x.fillRect(xx, y, .8, 3); }
}
function stadshusFacade(x, arcade) { // 64 x 256, bottom = ground, one 4 m bay, full 26 m height
  const W = 64, H = 256, Y = f => H - f * H;
  brickFill(x, W, H);
  x.fillStyle = '#8f8a80'; x.fillRect(0, Y(.06), W, .06 * H);
  if (arcade) { // white columns with dark arches
    x.fillStyle = '#2f2622'; x.fillRect(6, Y(.2), 52, .14 * H); x.beginPath(); x.arc(32, Y(.2), 26, Math.PI, 0); x.fill();
    x.fillStyle = '#e7e0d2'; x.fillRect(0, Y(.2), 6, .14 * H); x.fillRect(58, Y(.2), 6, .14 * H); x.fillRect(0, Y(.215), 64, 3);
  }
  // tall slender windows with little gables
  const wy0 = arcade ? .3 : .16, wy1 = .56;
  x.fillStyle = '#efe9dc'; x.fillRect(22, Y(wy1), 20, (wy1 - wy0) * H);
  x.beginPath(); x.moveTo(19, Y(wy1)); x.lineTo(32, Y(wy1 + .045)); x.lineTo(45, Y(wy1)); x.fill();
  x.fillStyle = '#4a5b60'; x.fillRect(25, Y(wy1) + 3, 14, (wy1 - wy0) * H - 6);
  x.fillStyle = '#efe9dc'; for (let k = 1; k < 4; k++) x.fillRect(25, Y(wy1) + 3 + k * ((wy1 - wy0) * H - 6) / 4, 14, 1.5); x.fillRect(31, Y(wy1) + 3, 2, (wy1 - wy0) * H - 6);
  // row of small arched windows near the top
  for (const cx of [16, 48]) { x.fillStyle = '#efe9dc'; x.fillRect(cx - 7, Y(.8), 14, .1 * H); x.beginPath(); x.arc(cx, Y(.8), 7, Math.PI, 0); x.fill(); x.fillStyle = '#4a5b60'; x.fillRect(cx - 5, Y(.8), 10, .1 * H - 2); x.beginPath(); x.arc(cx, Y(.8), 5, Math.PI, 0); x.fill(); }
  x.fillStyle = 'rgba(255,240,220,.25)'; x.fillRect(0, Y(.9), W, 2); x.fillRect(0, Y(.64), W, 2);
}
Object.assign(TEX, {
});


// ---------- palettes
const PAL = {
  0: ['#e0b45a', '#e8c27a', '#f1dc9b', '#f3e6c8', '#e7a98c', '#dc9a8f', '#c9764f', '#dcd5c5', '#c7d3a6', '#dcc39a', '#efc98a', '#e3b9a0'],
  1: ['#f2efe6', '#efe2b8', '#eccdb8', '#d8e0cc', '#cfdbe0', '#f0d9a8', '#e9e4d6'],
  2: ['#eef0f1', '#dde2e6', '#c9d2d9', '#e9e3d7', '#f4f1ea', '#d6dccf', '#c8b9a6'],
  3: ['#b2493a', '#f0d68b', '#b2493a', '#9fc2c9', '#f2ece0'],
  4: ['#fff4ea', '#f6e3d6', '#fbeee0'] };
// Stockholm colours, softened: ochre, pale yellow, apricot, salmon, sand and warm grey plaster on the old stone town;
// cream and pale yellow on 1930s-40s funkis; light concrete and dark brick on modern blocks; real brick where OSM says brick
if (TS && !GOLD) Object.assign(PAL, {
  0: ['#efcd8c', '#f4e3b2', '#f1c9a3', '#e9b39d', '#ebdcc3', '#dcd2c2', '#e8a985', '#f6ebd6', '#dcd3b4', '#efc199', '#d3d5cb', '#e6c7a2'],
  1: ['#f7f0e0', '#f4e4b0', '#efdcbf', '#e9e5d9', '#f2d9a6', '#e1e2d8'],
  2: ['#ece9e2', '#d9d5cd', '#cbc4b8', '#bba792', '#9a948c', '#e8dfd2'],
  4: ['#c9805f', '#dcae74', '#bd7152', '#e2c38c', '#b5654a'] });
const ROOF = { 0: ['#4f5763', '#5b6470', '#5b6470', '#7d3f33', '#3f454d', '#6b5248'], 1: ['#b35a3e', '#a24f39', '#6b7178', '#9a5240', '#5d636b'], 2: ['#8f979e', '#a3a9ae', '#7f878e'], 3: ['#57514c', '#7a3f33', '#4a5560'], 4: ['#5f9a84', '#5f9a84', '#7d3f33'] };
// roofs as in Stockholm: dark grey or black sheet metal, red-brown painted metal, some brown; copper green only on landmarks
if (TS && !GOLD) Object.assign(ROOF, { 0: ['#565b63', '#4b5058', '#62676f', '#a4553f', '#b0614a', '#565b63', '#7a4a3c'], 1: ['#5d626a', '#a85a43', '#6c7077', '#565b63'], 2: ['#8f969c', '#a2a8ad', '#7f868d'], 3: ['#a85a43', '#5d626a'], 4: ['#a85a43', '#5d626a', '#7a4a3c'] });
const roofTag = v => { const m = { black: '#3f444b', grey: '#6c7077', gray: '#6c7077', darkgrey: '#4b5058', red: '#a85a43', darkred: '#8a4434', brown: '#7a4a3c', green: '#6fa08c', silver: '#a2a8ad', white: '#e6e6e2' }; v = (v || '').toLowerCase().trim(); const c = m[v] || (/^#[0-9a-f]{3,6}$/.test(v) ? v : null); return c ? col(c).lerp(col('#ffffff'), .08) : null; };
const AWN = ['#c8553d', '#3f6e4f', '#2f4a63', '#e3a63b', '#7a3f33', '#5d7a8c'].map(col);

// ---------- roof offsets
function offsetRing(r, ds) { // move every edge i of ring r to its left by ds[i] (negative = outwards)
  const n = r.length, o = [], N = [];
  for (let i = 0; i < n; i++) { const a = r[i], b = r[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; N.push([-(b[1] - a[1]) / l, (b[0] - a[0]) / l]); }
  const lim = 4 * Math.max(...ds.map(Math.abs)) + .01;
  for (let i = 0; i < n; i++) {
    const p = r[i], n1 = N[(i - 1 + n) % n], n2 = N[i], d1 = ds[(i - 1 + n) % n], d2 = ds[i];
    const det = n1[0] * n2[1] - n1[1] * n2[0];
    let q;
    if (Math.abs(det) < 0.05) q = [(n1[0] * d1 + n2[0] * d2) / 2 * (Math.abs(n1[0] + n2[0]) + Math.abs(n1[1] + n2[1]) > 1 ? 1 : 0), (n1[1] * d1 + n2[1] * d2) / 2 * (Math.abs(n1[0] + n2[0]) + Math.abs(n1[1] + n2[1]) > 1 ? 1 : 0)];
    else q = [(d1 * n2[1] - d2 * n1[1]) / det, (n1[0] * d2 - n2[0] * d1) / det];
    const ql = Math.hypot(...q); if (ql > lim) q = [q[0] / ql * lim, q[1] / ql * lim];
    o.push([p[0] + q[0], p[1] + q[1]]);
  }
  return o;
}
function selfX(r) {
  const n = r.length;
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1) continue;
    const a = r[i], b = r[(i + 1) % n], c = r[j], d = r[(j + 1) % n];
    const d1 = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), d2 = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
    const d3 = (d[0] - c[0]) * (a[1] - c[1]) - (d[1] - c[1]) * (a[0] - c[0]), d4 = (d[0] - c[0]) * (b[1] - c[1]) - (d[1] - c[1]) * (b[0] - c[0]);
    if (d1 * d2 < -1e-6 && d3 * d4 < -1e-6) return true;
  }
  return false;
}
function insetOK(r, q, hole) {
  const A = area2(r), B = area2(q);
  if (Math.sign(A) !== Math.sign(B)) return false;
  if (!hole && (Math.abs(B) < .3 || Math.abs(B) > Math.abs(A) + .01)) return false;
  if (hole && Math.abs(B) < Math.abs(A) - .01) return false;
  return !selfX(q);
}

// ---------- buildings
const roofG = new Geo(false);
const edges = [], named = [], bpolys = [], facadeE = [];
const dormers = [], balconies = [], awnings = [], rooftop = [];
const shops = P(D.shops || []);
const shopGrid = new Map(); const SC = 25;
shops.forEach(s => { const k = Math.floor(s[0] / SC) * 1e5 + Math.floor(s[1] / SC); (shopGrid.get(k) || shopGrid.set(k, []).get(k)).push(s); });
function shopNear(a, c) {
  const mx = (a[0] + c[0]) / 2, my = (a[1] + c[1]) / 2;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const s of shopGrid.get((Math.floor(mx / SC) + i) * 1e5 + Math.floor(my / SC) + j) || []) {
    const ex = c[0] - a[0], ey = c[1] - a[1], l2 = ex * ex + ey * ey || 1, t = ((s[0] - a[0]) * ex + (s[1] - a[1]) * ey) / l2;
    if (t < -.05 || t > 1.05) continue;
    if (Math.hypot(s[0] - a[0] - ex * t, s[1] - a[1] - ey * t) < 9) return Math.max(0, Math.min(1, t));
  }
  return -1;
}
const KIND = (() => { const g = new Map(), T = [[/cafe|bakery|ice_cream/, 0], [/restaurant|fast_food|pub|bar$|nightclub|food/, 1], [/clothes|second_hand|shoes|bag|jewel|fashion|charity|baby|tailor/, 2], [/outdoor|sports|fishing|hifi|electronics|computer|telecom|watch|shoe_repair|locksmith|doityour/, 3], [/books|stationery|toys|games|music|gift|library/, 4], [/supermarket|convenience|kiosk|deli|butcher|seafood|greengrocer|alcohol|pet|variety|cigarette/, 5], [/hairdresser|beauty|massage|tattoo/, 6], [/pharmacy|optician|dentist|clinic|doctors/, 7], [/florist/, 8], [/furniture|interior|antiques|art$|pawn/, 9], [/office|bank|estate|post|dry_cleaning|craft|driving|insurance|social|funeral/, 10], [/bicycle|gym|car_/, 11]];
  for (const q of D.signsAll || []) { const h = T.find(t => t[0].test(q[3] || '')); if (h) { const k = Math.floor(q[0] / 12) + ',' + Math.floor(q[1] / 12); (g.get(k) || g.set(k, []).get(k)).push([q[0], q[1], h[1]]); } }
  return (x, y) => { let b = -1, d = 12; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const s of g.get((Math.floor(x / 12) + i) + ',' + (Math.floor(y / 12) + j)) || []) { const e = Math.hypot(s[0] - x, s[1] - y); if (e < d) { d = e; b = s[2]; } } return b; }; })();
function shopWall(G, a, c, ya, yc, y1, u0, u1, v0a, v0c, v1, cb, ct, g0, t1, seed) { // one room per three bays, furnished as the shop whose sign hangs there
  const cut = [u0]; for (let u = Math.floor(u0 / 3) * 3 + 3; u < u1; u += 3) cut.push(u); cut.push(u1);
  for (let i = 0; i < cut.length - 1; i++) { const f = (cut[i] - u0) / (u1 - u0), g = (cut[i + 1] - u0) / (u1 - u0), L = (p, q, t) => p + (q - p) * t, A = [L(a[0], c[0], f), L(a[1], c[1], f)], C = [L(a[0], c[0], g), L(a[1], c[1], g)], k = KIND((A[0] + C[0]) / 2, (A[1] + C[1]) / 2);
    wall(G, A, C, L(ya, yc, f), L(ya, yc, g), y1, cut[i], cut[i + 1], L(v0a, v0c, f), L(v0a, v0c, g), v1, cb, ct, g0, t1, seed, k < 0 ? -1 : -2 - k); }
}
function wall(G, a, c, ya, yc, y1, u0, u1, v0a, v0c, v1, cb, ct, g0 = 9, t1 = 9, seed = 0, band = 0) { // a,c data xy; ya/yc bottoms; y1 top
  const A0 = [a[0], ya, -a[1]], B0 = [c[0], yc, -c[1]], B1 = [c[0], y1, -c[1]], A1 = [a[0], y1, -a[1]];
  G.v(...A0, cb, u0, v0a); G.v(...B0, cb, u1, v0c); G.v(...B1, ct, u1, v1);
  G.v(...A0, cb, u0, v0a); G.v(...B1, ct, u1, v1); G.v(...A1, ct, u0, v1);
  if (G.e) { const n = G.e.length - 24, H = [y1 - ya, y1 - yc], g = g0 === 9 ? [9, 9, 9, 9] : [g0, g0, g0 + H[1], g0 + H[0]], t = t1 === 9 ? [9, 9, 9, 9] : [t1 + H[0], t1 + H[1], t1, t1]; [0, 1, 2, 0, 2, 3].forEach((k, i) => { G.e[n + i * 4] = g[k]; G.e[n + i * 4 + 1] = t[k]; G.e[n + i * 4 + 2] = seed; G.e[n + i * 4 + 3] = band; }); }
}
const WHITE = col('#ffffff');
const boxes = []; // generic details: [x, y, dataY, rot, sx, sy, sz, colour]
const landmarkJobs = [];
const NMS_E = TS && !GOLD ? ['#f4a27f', '#f7c58a', '#f2b5a4', '#f5d79a', '#e98f7a', '#f6c2a2'] : ['#d9573f', '#e07b4a', '#f0b25a', '#e89a6a', '#c8463a', '#f2c46d', '#e48a5f', '#d96b4c'];
const NMS_W = ['#f0d48a', '#efe6cf', '#f3dca0', '#ebe3cf', '#f2cf7f'];
const GRUB = ['#e8955a', '#f4f0e8', '#efc56a', '#d9644f', '#e9a77d', '#f1ddb0'];
const tame = (c, hd) => { const q = c.getHSL({}, THREE.SRGBColorSpace), rd = q.h < .06 || q.h > .95, m = hd ? (rd ? .32 : .5) : rd ? .3 : q.h > .16 ? .2 : .44; if (q.h > .9 && q.s > .12) q.h = .995 + (q.h - 1) * .1; if (q.s > m) c.setHSL(q.h, m + (q.s - m) * .12, Math.max(q.l, rd ? .45 : .4), THREE.SRGBColorSpace); else if (q.h > .985) c.setHSL(q.h, q.s, q.l, THREE.SRGBColorSpace); return c; }; // lime plaster never shouts
const fcAt = (fc, a, c) => { const mx = (a[0] + c[0]) / 2, my = (a[1] + c[1]) / 2; for (const f of fc) if (Math.hypot(mx - f[0], my - f[1]) < f[2]) return f.col || (f.col = tame(col(f[3]), true)); return null; }; // facades painted by position, where one footprint holds several houses
const STONE_G = col('#8e8a83');
const solar = [], plant = [], ctDir = [0, 0];
function flatRoof(b, rings, dsR, top, rc, wcAt, A, lv, _, seed) {
  const PH = .75; // parapet: outer face, a metal capping, inner face
  rings.forEach((r, j) => { const q = offsetRing(r, dsR[j].map(v => v * .4)); if (!insetOK(r, q, j > 0)) return;
    for (let i = 0; i < r.length; i++) { if (!dsR[j][i]) continue; const a = r[i], c = r[(i + 1) % r.length], qa = q[i], qc = q[(i + 1) % r.length], w = wcAt(j, i), cap = col('#9aa0a3');
      wall(wallGeo.plain, a, c, top - .02, top - .02, top + PH, 0, 0, 0, 0, 0, w, w, 9, 0, seed); wall(wallGeo.plain, qc, qa, top, top, top + PH, 0, 0, 0, 0, 0, w.clone().multiplyScalar(.7), w.clone().multiplyScalar(.85));
      const t = top + PH; wallGeo.plain.tri([a[0], t, -a[1]], [c[0], t, -c[1]], [qc[0], t, -qc[1]], cap); wallGeo.plain.tri([a[0], t, -a[1]], [qc[0], t, -qc[1]], [qa[0], t, -qa[1]], cap); } });
  // things on the roof follow the longest side
  const o = rings[0]; let bl = 0, ex = 1, ey = 0; for (let i = 0; i < o.length; i++) { const a = o[i], c = o[(i + 1) % o.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (l > bl) { bl = l; ex = (c[0] - a[0]) / l; ey = (c[1] - a[1]) / l; } }
  const rot = Math.atan2(ey, ex), s = b.s, inside = (x, y, m) => [[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]].every(([u, v]) => { const px = x + ex * u - ey * v, py = y + ey * u + ex * v; return pip(o, px, py) && !rings.slice(1).some(h => pip(h, px, py)); });
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; o.forEach(p => { const u = p[0] * ex + p[1] * ey, v = -p[0] * ey + p[1] * ex; x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); });
  const W = (u, v) => [u * ex - v * ey, u * ey + v * ex], used = [];
  const want = Math.min(5, 1 + Math.floor(A / 420)); let n = 0;
  for (let k = 0; k < 40 && n < want; k++) { const [x, y] = W(x0 + hash(s * 3 + k * 7) * (x1 - x0), y0 + hash(s * 5 + k * 11) * (y1 - y0)), big = n === 0 && A > 500, sx = big ? 7 : 2.4 + hash(s + k) * 2.2, sy = big ? 4.4 : 1.8 + hash(s * 2 + k) * 1.2; if (!inside(x, y, sx * .6 + .8) || used.some(q => Math.hypot(q[0] - x, q[1] - y) < q[2] + sx)) continue;
    used.push([x, y, sx]); plant.push([x, top, y, rot, sx, big ? 2.7 : 1.1 + hash(k * 3 + s) * .7, sy, col(big ? '#a7abad' : ['#c3c8ca', '#8d9396', '#b2b6b4'][k % 3])]); n++; }
  if (hash(s * 19) < (b.mod ? .3 : .12) && A > 260) for (let v = y0 + 1.8; v < y1 - 1.5; v += 1.9) for (let u = x0 + 2.2; u < x1 - 2; u += 2.15) { const [x, y] = W(u, v); if (hash(Math.floor(u / 9) * 7 + s) < .25 || !inside(x, y, 1.5) || used.some(q => Math.hypot(q[0] - x, q[1] - y) < q[2] * .7 + 1.3)) continue; solar.push([x, top + .3, y, rot]); }
}
const kkJobs = [], radhusJobs = [], ctwJobs = [];
{ // a wall shared with a neighbour has no windows; one that turned out to stand free gets its windows back
  const BG = new Map(), all = D.buildings.map(b => ({ b, r: P(b.p), o: (b.o || []).map(P) })); for (const q of all) { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of q.r) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } for (let i = Math.floor(x0 / 40); i <= Math.floor(x1 / 40); i++) for (let j = Math.floor(y0 / 40); j <= Math.floor(y1 / 40); j++) { const k = i + ',' + j; (BG.get(k) || BG.set(k, []).get(k)).push(q); } }
  let freed = 0; for (const q of all) { if (!(q.b.pe || []).length || q.b.lm) continue; const rings = [q.r, ...q.o], keep = []; let ei = 0; rings.forEach((r, j) => { for (let i = 0; i < r.length; i++, ei++) { if (!q.b.pe.includes(ei)) continue; const a = r[i], c = r[(i + 1) % r.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, nx = (c[1] - a[1]) / L, ny = -(c[0] - a[0]) / L; let hit = 0; for (const t of [.12, .5, .88]) { let ok = false; for (const e of [1.2, -1.2]) { const x = a[0] + (c[0] - a[0]) * t + nx * e, y = a[1] + (c[1] - a[1]) * t + ny * e; if ((BG.get(Math.floor(x / 40) + ',' + Math.floor(y / 40)) || []).some(z => z !== q && pip(z.r, x, y) && z.b.h > 3)) ok = true; } if (ok) hit++; } if (hit || L < 5) keep.push(ei); else freed++; } }); q.b.pe = keep; }
  window.__freed = freed; }
const pilasters = [];
// the map's plain colour names as Stockholm lime plaster and brick
const PLASTER = { red: '#ab5f4a', firebrick: '#a35a45', darkred: '#8f4f40', maroon: '#8a4d40', brown: '#9d7c5f', orange: '#cd9164', yellow: '#dcc58e', lightyellow: '#e8dcb6', wheat: '#e0cda4', gold: '#d3b277', green: '#a7b092', lightgreen: '#bcc4a6', palegreen: '#b9c4a8', darkgreen: '#7c8a6c', blue: '#9aabb8', lightblue: '#b9c6cd', pink: '#d9b3a0', lightsalmon: '#d8ab8c', darksalmon: '#cf9c80', bisque: '#e2cfb0', beige: '#dccbab', tan: '#cbb08a', white: '#ece8de', grey: '#b9b5ac', gray: '#b9b5ac', lightgrey: '#cfccc4', lightgray: '#cfccc4', black: '#4f4d4b' };
for (const b of D.buildings) {
  const outer = P(b.p), holes = b.o.map(P), rings = [outer, ...holes];
  const party = new Set(b.pe || []), s = b.s, A = Math.abs(area2(outer)), L = b.lm;
  if (L === 'stadshus' || L === 'landsting') continue; // built by hand in js/places
  if (L === 'hand') { for (let i = 0; i < outer.length; i++) { const a = outer[i], c = outer[(i + 1) % outer.length]; edges.push([a[0], a[1], c[0], c[1]]); } continue; } // js/places/nmsfem.js
  if (L === 'kkyrka') { for (let i = 0; i < outer.length; i++) { const a = outer[i], c = outer[(i + 1) % outer.length]; edges.push([a[0], a[1], c[0], c[1]]); } kkJobs.push({ outer }); continue; } // modelled by hand below
  if (b.twr === 'radhus') radhusJobs.push({ outer });
  if (b.ctw) ctwJobs.push({ outer, b });
  let cxB = 0, cyB = 0; outer.forEach(p => { cxB += p[0]; cyB += p[1]; }); cxB /= outer.length; cyB /= outer.length;
  let st = b.st, h = b.h, lv = Math.max(1, b.l), bay = TS ? 4.2 : 3;
  const tower = !L && b.h > 40 && A < 420;
  if (tower) st = 4;
  let wc, rc, upper, splitOK = true, edgeTex = null, edgeCol = null, plansO = null, riseO = null, dormerC = null, flatTall = false, awnC = null, corniceC = null;
  if (b.c) { try { const pn = PLASTER[b.c.toLowerCase()]; wc = b.c[0] === '#' ? col(b.c) : pn ? col(pn) : col(b.c).lerp(WHITE, TS ? .4 : .22); tame(wc, b.svc === 2); } catch (e) { } } // '#' colours are hand-picked from photos: keep them as they are
  if (b.svc === 1 && wc && b.mt !== 'brick') { // colours read off Street View came mostly from facades in shade: give the grey ones their warmth and light back
    const lift = c => { const q = c.getHSL({}, THREE.SRGBColorSpace), g = Math.max(0, 1 - q.s / .2); q.h += ((.095 - q.h + 1.5) % 1 - .5) * g * .8; q.s = Math.max(q.s, .17 * g + q.s * (1 - g)); q.l = Math.min(.93, q.l * (.82 - .22 * g) + .145 + .16 * g); return c.setHSL(q.h, q.s, q.l, THREE.SRGBColorSpace); };
    lift(wc); if (b.fc) for (const f of b.fc) if (!f.col) f.col = lift(col(f[3])); }
  if (b.rc) { try { rc = TS ? roofTag(b.rc) : col(b.rc); } catch (e) { } }
  const nmsEast = L === 'nms' && cxB > 800;
  if (L === 'stadshus') { st = 4; h = 26; lv = 1; bay = 4; wc = col('#ffffff'); rc = col('#5c7e72'); upper = 'stadshus'; splitOK = false; plansO = [[7, .55], [5, .6], [3, 1]];
    edgeTex = (j, nx, ny) => j === 0 && ny < -.6 ? 'stadshusS' : 'stadshus'; }
  else if (L === 'landsting') { st = 0; h = 20; lv = 4; bay = 3.5; wc = col('#f3ecdc'); rc = col('#7f878b'); upper = 'classic'; plansO = [[3.5, 1], [2, 1]]; riseO = 3; dormerC = false; corniceC = col('#fbf7ee'); }
  else if (L === 'grubben') { st = 0; h = 17.5; lv = 5; upper = 'french'; splitOK = false; edgeCol = (len, u) => col(GRUB[Math.floor(u / 15) % GRUB.length]); }
  else if (L === 'klippan' || L === 'funkisY' || L === 'brickY' || (L === 'nms' && !nmsEast)) { st = 5; flatTall = true; upper = 'funkisT'; splitOK = false; wc = col(L === 'klippan' ? '#f1eee6' : L === 'funkisY' || L === 'brickY' || b.svc ? b.c : pick(NMS_W, s)); }
  else if (nmsEast) { st = 0; wc = col(b.svc ? b.c : pick(NMS_E, s * 3)); dormerC = hash(s * 5) < .5 ? col('#6fa08c') : null; awnC = col('#c8463a'); if (!rc) rc = col(pick(TS ? ['#565b63', '#a85a43', '#4b5058', '#7a4a3c'] : ['#3f454d', '#6b3a30', '#4f5763'], s)); }
  const gh = rings.map(r => r.map(p => hAt(p[0], p[1])));
  const base = b.gb != null ? b.gb : gh[0].reduce((s, v) => s + v, 0) / gh[0].length, fh = h / lv, top = base + h;
  const sk = st === 5 ? 1 : st;
  if (!wc) wc = col(pick(PAL[sk], s * 7 + 1));
  if (st === 4 && !L) wc = b.c ? (b.svc ? wc : wc.clone().lerp(WHITE, .3)) : col(pick(PAL[4], s));
  if (!rc) rc = col(pick(ROOF[sk], s * 13 + 5));
  if (!upper) upper = st === 0 ? (hash(s * 3) < .55 ? 'townA' : 'townB') : st === 1 ? 'funkis' : st === 2 ? (b.k === 1 ? 'office' : 'funkis') : st === 3 ? 'hut' : 'brick';
  if (!L && b.up && TEX[b.up] && !(b.up === 'office' && b.mt === 'brick' && b.h < 36)) upper = b.up; // window style read off Street View
  if (!L && b.mt === 'brick' && upper !== 'office') upper = b.up === 'townB' || b.aw2 ? 'tbrickA' : b.mod || upper === 'modA' || upper === 'modB' ? 'tbrickM' : 'tbrick';
  if (upper === 'brick' && !L && !tower) { // old factories and institutions: real brick courses, arched windows, and brick colours instead of the map's flat reds
    upper = 'tbrickA'; const q = wc.getHSL({}, THREE.SRGBColorSpace); if (!b.svc && b.c !== 'white') { wc = col(['#9c553f', '#a8644a', '#8b4a39', '#b0714f'][s % 4]); if (b.c === 'yellow' || b.c === 'beige') wc = col(b.c === 'yellow' ? '#cfa765' : '#cdb491'); else if (q.l > .8) wc = col('#c9a184'); } }
  if (/^tbrick/.test(upper) && wc) wc.lerp(col('#bba690'), .3); // the mortar and the lime in the air take the edge off the red
  if (b.aw) awnC = col(b.aw);
  if (b.rf === 'mansard' && !L && !b.rr) { plansO = [[1.3, 0]]; riseO = 3.2; }
  const plinthTex = L === 'landsting' ? 'classicBase' : b.pl === 1 ? 'granite' : 'plinth';
  let sd0 = .02 + .96 * hash(s * 17 + 3); if (b.fr) { const [f0, f1] = { white: [0, .42], brown: [.42, .58], green: [.58, .7], black: [.42, .58], grey: [.8, .9] }[b.fr] || [0, 1], fw = (sd0 * 7.31) % 1, sg = b.k === 1 ? -1 : 1; sd0 = (Math.floor(sd0 * 6) + (sg < 0 ? 1 - (f0 + (f1 - f0) * (.2 + .6 * fw)) : f0 + (f1 - f0) * (.2 + .6 * fw))) / 7.31; } // sash colour read off Street View, see look.js
  const sd01 = sd0 * (b.k === 1 ? -1 : 1); // negative: public buildings and offices, no flower boxes
  let ei = 0;
  rings.forEach((r, j) => {
    let u = 0;
    for (let i = 0; i < r.length; i++, ei++) {
      const a = r[i], c = r[(i + 1) % r.length], ya = gh[j][i] - .4, yc = gh[j][(i + 1) % r.length] - .4, len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      const nx = (c[1] - a[1]) / len, ny = -(c[0] - a[0]) / len;
      const ew = (b.fc && fcAt(b.fc, a, c)) || (edgeCol ? edgeCol(len, u) : wc), dark = ew.clone().multiplyScalar(.94), plinthC = L === 'landsting' ? ew.clone().multiplyScalar(.8) : b.pc ? col(b.pc) : ew.clone().lerp(STONE_G, .42).multiplyScalar(.86), partyC = ew.clone().multiplyScalar(.93);
      const u0 = Math.round(u / bay), u1 = u0 + Math.max(1, Math.round(len / bay)); u += len;
      edges.push([a[0], a[1], c[0], c[1]]);
      if (party.has(ei) && !(lv >= 12 && b.n !== 'DN-skrapan')) { wall(wallGeo.plain, a, c, ya, yc, top, 0, 0, 0, 0, 0, partyC, partyC, -.4, 0, sd01); continue; }
      if (b.pil && j === 0 && len > 5) { const q = b.pil, n = u1 - u0, ex = (c[0] - a[0]) / len, ey = (c[1] - a[1]) / len; for (let k = 0; k <= n; k += q.e || 1) { const t = Math.max(q.w / 2, Math.min(len - q.w / 2, len * k / n)), x = a[0] + ex * t + nx * q.d / 2, y = a[1] + ey * t + ny * q.d / 2, y0 = ya + (yc - ya) * t / len - .3; pilasters.push([x, y0, y, Math.atan2(ey, ex), q.w, (q.t ? base + fh * q.t : top - .5) - y0, q.d, col(q.c)]); if (q.b) pilasters.push([x + nx * .03, y0, y + ny * .03, Math.atan2(ey, ex), q.w + .08, 1.5, q.d + .06, col(q.b)]); } } // pilasters between the windows
      if (len > 1.6 && (!L || L === 'nms')) facadeE.push([a[0], a[1], c[0], c[1], base, fh, j, st]);
      const tx = edgeTex ? edgeTex(j, nx, ny) : upper;
      let st_ = j === 0 && (st === 0 || st === 2) && lv >= 2 && !L ? shopNear(a, c) : (nmsEast && j === 0 ? shopNear(a, c) : -1);
      if (st_ < 0 && b.gf === 'shops' && j === 0 && len > 4 && lv >= 2 && nearCar((a[0] + c[0]) / 2 + nx * 2, (a[1] + c[1]) / 2 + ny * 2, 9)) st_ = .5; // shop fronts seen on Street View
      const split = ((st === 0 && lv >= 2) && splitOK && b.pl !== 0) || st_ >= 0 || (b.pl >= 1 && lv >= 2 && !L);
      if (split) {
        const gm = (ya + yc) / 2, kx = (base - gm) / fh, kd = Math.max(0, Math.ceil(kx - .7)), g1 = base - kd * fh + fh, bE = kx > -.3 ? gm : base, fE = Math.max(fh * .6, g1 - bE); // on a slope the ground floor steps down with the street
        (st_ >= 0 ? shopWall : wall)(st_ >= 0 ? (b.arc ? wallGeo.shopV : wallGeo.shop) : wallGeo[plinthTex], a, c, ya, yc, g1, u0, u1, (ya - bE) / fE, (yc - bE) / fE, 1, st_ >= 0 && !b.arc ? WHITE : plinthC.clone().multiplyScalar(.95), st_ >= 0 && !b.arc ? WHITE : plinthC, -.4, top - g1, sd01);
        wall(wallGeo[tx], a, c, g1, g1, top, u0, u1, 0, 0, lv - 1 + kd, dark, ew, fh, 0, sd01, 1);
        if (st_ >= 0) {
          const ex = (c[0] - a[0]) / len, ey = (c[1] - a[1]) / len, wdt = Math.min(len - .5, 7), t = Math.max(wdt / 2 / len, Math.min(1 - wdt / 2 / len, st_));
          awnings.push([a[0] + (c[0] - a[0]) * t + ey * .55, g1 - .25, a[1] + (c[1] - a[1]) * t - ex * .55, Math.atan2(ey, ex), wdt, awnC || pick(AWN, s + i)]);
        }
      } else wall(wallGeo[tx], a, c, ya, yc, top, u0, u1, (ya - base) / fh, (yc - base) / fh, (top - base) / fh, st === 4 ? ew : dark, ew, -.4, 0, sd01);
    }
  });
  // roof
  const w = b.w || 10;
  // roof shape and attic height from OSM where tagged: flat roofs stay flat, attic floors make steeper, taller roofs
  const flatTag = b.rs === 'flat' && !L, pitchedTag = ((b.rs && b.rs !== 'flat') || b.rr >= 1) && st === 2 && !L;
  if (pitchedTag) st = 0;
  // measured roof (laser scan): the rise is known, so pick an inset that gives a believable slope
  const scanned = b.rr >= 1 && !L && !plansO && (st === 0 || st === 1 || st === 4);
  const plans = flatTag ? [] : scanned ? [[Math.max(1.2, Math.min(w / 2 - .3, b.rr * .85)), 0], [Math.max(1, Math.min(w / 2 - .3, b.rr * .5)), 0], [1, 0]] : plansO || (st === 0 ? (b.rl >= 1 ? [[2.8, 2.6], [1.6, 1.6]] : [[2.6, 2.4], [1.4, 1.4]]) : st === 1 ? [[Math.max(1, w / 2 - .25), .5], [2.2, .5]] : st === 3 ? [[Math.max(.6, w / 2 - .1), .9], [.8, .9]] : st === 4 ? (tower ? [[Math.max(1, w / 2 - .05), 1.1]] : [[2.2, 1], [1.2, 1]]) : []);
  let done = false;
  ei = 0; const dsR = rings.map(r => { const o = r.map((_, i) => party.has(ei + i) ? 0 : 1); ei += r.length; return o; });
  const wcAt = (j, i) => { if (b.fc) { const r = rings[j], f = fcAt(b.fc, r[i], r[(i + 1) % r.length]); if (f) return f; } if (!edgeCol) return wc; let u = 0; const r = rings[j]; for (let k = 0; k < i; k++) u += Math.hypot(r[(k + 1) % r.length][0] - r[k][0], r[(k + 1) % r.length][1] - r[k][1]); return edgeCol(0, u); };
  for (const [d, k] of plans) {
    if (dsR.every(r => r.every(v => v === 0))) break;
    const rise = scanned ? Math.min(b.rr, d * 2.2) : riseO || (st === 0 ? (b.rl >= 1 ? Math.min(8, 2.6 + b.rl * 2.3) : (TS ? 3.6 : 2.4)) : st === 4 && !tower ? 2 : d * k);
    const ins = rings.map((r, j) => offsetRing(r, dsR[j].map(v => v * d)));
    if (!rings.every((r, j) => insetOK(r, ins[j], j > 0))) continue;
    const rcL = rc.clone().lerp(WHITE, .14);
    rings.forEach((r, j) => {
      const q = ins[j];
      for (let i = 0; i < r.length; i++) {
        const a = r[i], c = r[(i + 1) % r.length], qa = q[i], qc = q[(i + 1) % r.length], pty = dsR[j][i] === 0;
        const pc = wcAt(j, i).clone().multiplyScalar(.93), cc = pty ? pc : rc, cl = pty ? pc : rcL;
        roofG.tri([a[0], top, -a[1]], [c[0], top, -c[1]], [qc[0], top + rise, -qc[1]], cc, cc, cl);
        roofG.tri([a[0], top, -a[1]], [qc[0], top + rise, -qc[1]], [qa[0], top + rise, -qa[1]], cc, cl, cl);
        const len = Math.hypot(c[0] - a[0], c[1] - a[1]), nx = (c[1] - a[1]) / len, ny = -(c[0] - a[0]) / len;
        if ((st === 0 || b.rf === 'mansard') && j === 0 && !pty && (d > 2 || b.rf === 'mansard') && lv >= 3 && dormerC !== false && b.dorm !== false && b.k !== 1) {
          const n = Math.floor((len - 1.5) / 4.2);
          for (let k2 = 0; k2 < n; k2++) { const t = (k2 + .5) / n, px = a[0] + (c[0] - a[0]) * t - nx * d * .5, py = a[1] + (c[1] - a[1]) * t - ny * d * .5; dormers.push([px, top + rise * .2, py, Math.atan2(nx, -ny), dormerC || rcL]); }
        }
        if (L === 'landsting' && j === 0 && !pty && len > 10) { // chimneys
          const n = Math.max(1, Math.floor(len / 16));
          for (let k2 = 0; k2 < n; k2++) { const t = (k2 + .5) / n; boxes.push([a[0] + (c[0] - a[0]) * t - nx * d * .75, top + rise * .55, a[1] + (c[1] - a[1]) * t - ny * d * .75, Math.atan2(nx, -ny), 1.1, 2.6, 1.6, col('#8d8a84')]); }
        }
      }
    });
    flatPoly(roofG, ins[0], ins.slice(1), top + rise, rcL);
    if (st === 0 || (st === 4 && !tower)) {
      const corn = offsetRing(outer, dsR[0].map(v => -.35 * v));
      for (let i = 0; i < outer.length; i++) { if (!dsR[0][i]) continue;
        const ew = wcAt(0, i), cc = corniceC || ew.clone().lerp(WHITE, .25), dk = ew.clone().multiplyScalar(.86);
        const a = outer[i], c = outer[(i + 1) % outer.length], qa = corn[i], qc = corn[(i + 1) % outer.length];
        wallGeo.plain.tri([a[0], top - .6, -a[1]], [c[0], top - .6, -c[1]], [qc[0], top, -qc[1]], dk, dk, cc);
        wallGeo.plain.tri([a[0], top - .6, -a[1]], [qc[0], top, -qc[1]], [qa[0], top, -qa[1]], dk, cc, cc);
        wallGeo.plain.tri([qa[0], top, -qa[1]], [qc[0], top, -qc[1]], [c[0], top + .01, -c[1]], cc);
        wallGeo.plain.tri([qa[0], top, -qa[1]], [c[0], top + .01, -c[1]], [a[0], top + .01, -a[1]], cc);
      }
    }
    done = true; break;
  }
  if (b.tw && !L) { // towers and spires found in the laser scan: a shaft and a pointed cap
    const tr = ccw(P(b.tw.p)), tTop = base + b.tw.h, tA = Math.abs(area2(tr)), glazed = tA > 55 && !/kyrka/i.test(b.n || ''), shaft = Math.max(top + 1, tTop - Math.min(glazed && tA > 110 ? 1.6 : 6, (b.tw.h - h) * .35)), tc = wc.clone().multiplyScalar(.95);
    let tx = 0, ty = 0; tr.forEach(p => { tx += p[0]; ty += p[1]; }); tx /= tr.length; ty /= tr.length;
    for (let i = 0; i < tr.length; i++) { const a = tr[i], c = tr[(i + 1) % tr.length];
      const tl = Math.hypot(c[0] - a[0], c[1] - a[1]), tn = Math.round((shaft - top) / fh); if (glazed && tl > 2.6 && tn > 0) { wall(wallGeo.plain, a, c, top - 3, top - 3, top, 0, 0, 0, 0, 0, tc, tc); wall(wallGeo[wallGeo[upper] ? upper : 'funkis'], a, c, top, top, shaft, 0, Math.max(1, Math.round(tl / bay)), 0, 0, tn, tc, tc, fh, 0, sd01, 1); } else
      wall(wallGeo.plain, a, c, top - .5, top - .5, shaft, 0, 0, 0, 0, 0, tc.clone().multiplyScalar(.88), tc);
      roofG.tri([a[0], shaft, -a[1]], [c[0], shaft, -c[1]], [tx, tTop, -ty], rc, rc, rc.clone().lerp(WHITE, .2)); }
  }
  if (!done) {
    flatPoly(roofG, outer, holes, top, flatTall ? col('#6b7076') : rc);
    if (!flatTall && !L && A > 120 && h > 7) flatRoof(b, rings, dsR, top, rc, wcAt, A, lv, ew => ew, sd01);
  }
  if (flatTall) { // dark roof edge and a set-back top floor
    const corn = offsetRing(outer, dsR[0].map(v => -.3 * v)), dk = col('#3e4448');
    for (let i = 0; i < outer.length; i++) { if (!dsR[0][i]) continue;
      const a = outer[i], c = outer[(i + 1) % outer.length], qa = corn[i], qc = corn[(i + 1) % outer.length];
      wall(wallGeo.plain, qa, qc, top - .45, top - .45, top + .25, 0, 0, 0, 0, 0, dk, dk);
      wallGeo.plain.tri([qa[0], top + .25, -qa[1]], [qc[0], top + .25, -qc[1]], [c[0], top + .25, -c[1]], dk);
      wallGeo.plain.tri([qa[0], top + .25, -qa[1]], [c[0], top + .25, -c[1]], [a[0], top + .25, -a[1]], dk);
    }
    if (lv >= 5 && !holes.length) {
      const pr = offsetRing(outer, outer.map((_, i) => party.has(i) ? 0 : 2.6));
      if (insetOK(outer, pr, false)) {
        let u = 0;
        for (let i = 0; i < pr.length; i++) { const a = pr[i], c = pr[(i + 1) % pr.length], len = Math.hypot(c[0] - a[0], c[1] - a[1]), u0 = Math.round(u / 3); u += len;
          wall(wallGeo.funkisT, a, c, top + .25, top + .25, top + 3.1, u0, u0 + Math.max(1, Math.round(len / 3)), 0, 0, 1, wc.clone().multiplyScalar(.9), wc); }
        flatPoly(roofG, pr, [], top + 3.1, col('#585e64'));
      }
    }
    if (lv >= 4) outer.forEach((a, i) => { // balconies stacked near the corners
      if (party.has(i)) return; const c = outer[(i + 1) % outer.length], len = Math.hypot(c[0] - a[0], c[1] - a[1]); if (len < 6) return;
      const nx = (c[1] - a[1]) / len, ny = -(c[0] - a[0]) / len, ts = len > 14 ? [2.2 / len, 1 - 2.2 / len] : [.5];
      for (let f = 1; f < lv; f++) for (const t of ts) balconies.push([a[0] + (c[0] - a[0]) * t + nx * .6, base + f * fh, a[1] + (c[1] - a[1]) * t + ny * .6, Math.atan2(nx, -ny), L === 'klippan' || L === 'funkisY' ? '#f6f4ef' : L === 'brickY' ? (b.bc || '#6f8fae') : '#f4f1ea', L === 'klippan' ? 1.45 : 1, L === 'klippan' ? 1.5 : 1]); // Kungsklippan's slabs have big cantilevered balconies
    });
  }
  if (b.bal && lv >= 3) outer.forEach((a, i) => { // balconies as seen on photos and Street View: type, colour, which bays, which floors
    if (party.has(i)) return; const c = outer[(i + 1) % outer.length], len = Math.hypot(c[0] - a[0], c[1] - a[1]); if (len < 6) return;
    const nx = (c[1] - a[1]) / len, ny = -(c[0] - a[0]) / len;
    if (b.bt && !nearCar((a[0] + c[0]) / 2 + nx * 2, (a[1] + c[1]) / 2 + ny * 2, 10) && b.bstreet) return; // seen only towards the street
    const ts = b.bw === 'centre' ? [.5] : b.bw === 'corners' ? (len > 12 ? [2.4 / len, 1 - 2.4 / len] : [.5]) : (() => { const n = Math.max(1, Math.floor(len / (b.bw === 'some' ? 9 : 4.6))); return Array.from({ length: n }, (_, k2) => (k2 + .5) / n); })();
    for (let f = 1; f < lv; f++) { if (b.bf === 'some' && f % 2 === 0) continue; for (const t of ts) balconies.push([a[0] + (c[0] - a[0]) * t + nx * .6, base + f * fh, a[1] + (c[1] - a[1]) * t + ny * .6, Math.atan2(nx, -ny), b.bc || '#f4f1ea', 1, 1, b.bt || 'concrete']); }
  });
  else if (st === 1 && lv >= 3) outer.forEach((a, i) => {
    if (party.has(i)) return; const c = outer[(i + 1) % outer.length], len = Math.hypot(c[0] - a[0], c[1] - a[1]); if (len < 9) return;
    const n = Math.floor(len / 6.5), nx = (c[1] - a[1]) / len, ny = -(c[0] - a[0]) / len, bc = pick(['#f4f1ea', '#e8dcc0', '#c96f52', '#6f8f7a', '#e9e4d6'], s);
    for (let f = 1; f < lv; f++) for (let k2 = 0; k2 < n; k2++) { const t = (k2 + .5) / n; balconies.push([a[0] + (c[0] - a[0]) * t + nx * .6, base + f * fh, a[1] + (c[1] - a[1]) * t + ny * .6, Math.atan2(nx, -ny), bc]); }
  });
  if (b.ct && !b.ctw) { // a round corner tower where two streets meet: storeys of windows, a cornice, and a dome, spire or flat top
    const n = outer.length; let bi = -1, bs_ = 0;
    for (let i = 0; i < n; i++) { const p0 = outer[(i + n - 1) % n], p = outer[i], p1 = outer[(i + 1) % n], l0 = Math.hypot(p[0] - p0[0], p[1] - p0[1]), l1 = Math.hypot(p1[0] - p[0], p1[1] - p[1]); if (party.has((i + n - 1) % n) || party.has(i)) continue;
      const cr = ((p[0] - p0[0]) * (p1[1] - p[1]) - (p[1] - p0[1]) * (p1[0] - p[0])) / (l0 * l1 || 1) * Math.sign(area2(outer)); let bx = (p[0] - p0[0]) / (l0 || 1) - (p1[0] - p[0]) / (l1 || 1), by = (p[1] - p0[1]) / (l0 || 1) - (p1[1] - p[1]) / (l1 || 1); const bl = Math.hypot(bx, by) || 1; bx /= bl; by /= bl;
      let j = 0; for (const e of D.junctions || []) if (Math.abs(e[0] - p[0]) < 26 && Math.abs(e[1] - p[1]) < 26) j = Math.max(j, 1 - Math.hypot(e[0] - p[0], e[1] - p[1]) / 30); const sc = Math.max(0, cr) * .6 + j * 1.6 + (nearCar(p[0] + bx * 6, p[1] + by * 6, 10) ? .8 : 0); if (cr > .1 && sc > bs_) { bs_ = sc; bi = i; ctDir[0] = bx; ctDir[1] = by; } }
    if (bi >= 0) { const p = outer[bi], r = 2.9, cx = p[0] - ctDir[0] * 1.7, cy = p[1] - ctDir[1] * 1.7, y0 = base + fh, y1 = top + (b.ct === 'flat' ? 1.4 : fh * .95), S_ = 14, ew = (b.fc && fcAt(b.fc, p, p)) || wc, dk = ew.clone().multiplyScalar(.93), rr2 = b.ctc ? col(b.ctc) : rc, at = (k, q) => { const a = -k / S_ * Math.PI * 2; return [cx + Math.cos(a) * q, cy + Math.sin(a) * q]; };
      for (let k = 0; k < S_; k++) { const a = at(k + 1, r), c = at(k, r); wall(wallGeo[upper] || wallGeo.plain, a, c, y0, y0, y1, k / 3.5, (k + 1) / 3.5, 0, 0, (y1 - y0) / fh, dk, ew, fh, 0, sd01);
        const a2 = at(k + 1, r + .35), c2 = at(k, r + .35), led = ew.clone().lerp(WHITE, .3); wall(wallGeo.plain, a2, c2, y1 - .35, y1 - .35, y1 + .15, 0, 0, 0, 0, 0, led, led); wallGeo.plain.tri([c[0], y1 - .35, -c[1]], [a[0], y1 - .35, -a[1]], [a2[0], y1 - .35, -a2[1]], dk); wallGeo.plain.tri([c[0], y1 - .35, -c[1]], [a2[0], y1 - .35, -a2[1]], [c2[0], y1 - .35, -c2[1]], dk);
        roofG.tri([c[0], y0, -c[1]], [a[0], y0, -a[1]], [cx, y0 - 1.1, -cy], dk); }
      const prof = b.ct === 'dome' ? [[r + .35, .15], [r + .15, 1.1], [r * .82, 2.3], [r * .5, 3.3], [r * .2, 3.9], [.16, 4.3], [.1, 6]] : b.ct === 'spire' ? [[r + .35, .15], [r * .8, 1.4], [r * .42, 3.6], [.18, 7.4], [.06, 9]] : [[r + .35, .15], [.01, .5]];
      for (let q = 0; q < prof.length - 1; q++) for (let k = 0; k < S_; k++) { const a = at(k + 1, prof[q][0]), c = at(k, prof[q][0]), a3 = at(k + 1, prof[q + 1][0]), c3 = at(k, prof[q + 1][0]), h0 = y1 + prof[q][1], h1 = y1 + prof[q + 1][1], cc = rr2.clone().multiplyScalar(.9 + .14 * Math.sin(k / S_ * 6.28)); roofG.tri([a[0], h0, -a[1]], [c[0], h0, -c[1]], [c3[0], h1, -c3[1]], cc); roofG.tri([a[0], h0, -a[1]], [c3[0], h1, -c3[1]], [a3[0], h1, -a3[1]], cc); }
    }
  }
  if (b.bays && lv >= 3 && !L) { // bay windows (burspråk) on the street facades, from the first floor to just under the cornice
    const sides = []; outer.forEach((a, i) => { if (party.has(i)) return; const c = outer[(i + 1) % outer.length], len = Math.hypot(c[0] - a[0], c[1] - a[1]); if (len < 7) return; const nx = (c[1] - a[1]) / len, ny = -(c[0] - a[0]) / len; if (nearCar((a[0] + c[0]) / 2 + nx * 2, (a[1] + c[1]) / 2 + ny * 2, 10)) sides.push([a, c, len, nx, ny]); });
    sides.sort((p, q) => q[2] - p[2]);
    let left = b.bays;
    for (const [a, c, len, nx, ny] of sides) {
      const n = Math.min(left, Math.max(1, Math.floor(len / 7))); left -= n; if (n <= 0) break;
      const ex = (c[0] - a[0]) / len, ey = (c[1] - a[1]) / len, y0 = base + fh * (b.bay0 || 1), y1 = top - fh * .25, ew = (b.fc && fcAt(b.fc, a, c)) || wc, dk = ew.clone().multiplyScalar(.86), sideC = ew.clone().multiplyScalar(.74), D_ = 1.15, Wd = 3;
      for (let k2 = 0; k2 < n; k2++) {
        const t = (k2 + .5) / n, mx = a[0] + (c[0] - a[0]) * t, my = a[1] + (c[1] - a[1]) * t;
        const P0 = [mx - ex * Wd / 2, my - ey * Wd / 2], P3 = [mx + ex * Wd / 2, my + ey * Wd / 2];
        // outline from the wall and back: box, three-sided, or a smooth bow
        const pr = b.bs === 'box' ? [[0, 0], [0, 1], [1, 1], [1, 0]] : b.bs === 'round' ? Array.from({ length: 8 }, (_, q) => { const t2 = Math.PI * (1 - q / 7); return [.5 + Math.cos(t2) * .5, Math.sin(t2) * 1.12]; }) : [[0, 0], [.24, 1], [.76, 1], [1, 0]];
        const pt = pr.map(([u2, v2]) => [P0[0] + ex * Wd * u2 + nx * D_ * v2, P0[1] + ey * Wd * u2 + ny * D_ * v2]), tw = wallGeo[upper] || wallGeo.plain, nf = Math.round((y1 - y0) / fh * 100) / 100;
        for (let q = 0; q < pt.length - 1; q++) { const A0 = pt[q], A1 = pt[q + 1], front = b.bs === 'round' ? q > 0 && q < pt.length - 2 : q === 1, f0 = pr[q][0], f1 = pr[q + 1][0], sh = b.bs === 'round' ? .84 + .16 * Math.sin(Math.PI * (q + .5) / (pt.length - 1)) : 1;
          if (front) wall(tw, A0, A1, y0, y0, y1, b.bs === 'round' ? f0 : 0, b.bs === 'round' ? f1 : 1, 0, 0, nf, dk.clone().multiplyScalar(sh), ew.clone().multiplyScalar(sh), 9, 0, sd01); else wall(wallGeo.plain, A0, A1, y0, y0, y1, 0, 0, 0, 0, 0, sideC.clone().multiplyScalar(.95), sideC.clone().multiplyScalar(1.06)); }
        const capC = rc.clone();
        const md = [mx + nx * .2, my + ny * .2], led = ew.clone().lerp(WHITE, .35);
        for (const [yy, up_] of [[y0, 0], [y1, 1]]) for (let q = 0; q < pt.length - 1; q++) { const a1 = pt[q], c1 = pt[q + 1], g3 = up_ ? roofG : wallGeo.plain, c3 = up_ ? capC : led, tip = [md[0], up_ ? yy + .9 : yy - .5, -md[1]]; if (up_) g3.tri([a1[0], yy, -a1[1]], [c1[0], yy, -c1[1]], tip, c3); else g3.tri([c1[0], yy, -c1[1]], [a1[0], yy, -a1[1]], tip, c3); }
      }
    }
  }
  // stepped gables on the old Norr Mälarstrand houses
  if (nmsEast && b.fe != null && hash(s * 11) < .5) {
    const a = outer[b.fe], c = outer[(b.fe + 1) % outer.length], len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (len >= 12) {
      const nx = (c[1] - a[1]) / len, ny = -(c[0] - a[0]) / len, mx = (a[0] + c[0]) / 2 - nx * .45, my = (a[1] + c[1]) / 2 - ny * .45, rot = Math.atan2(nx, -ny);
      const W = Math.min(len * .45, 11), steps = 4;
      for (let k2 = 0; k2 < steps; k2++) boxes.push([mx, top - .6 + k2 * 1.9, my, rot, W * (1 - k2 / steps * .8), 1.9, .9, wc.clone().multiplyScalar(1 - k2 * .015)]);
      boxes.push([mx, top - .6 + steps * 1.9, my, rot, .5, 1.4, .5, col('#6fa08c')]);
    }
  }
  if (L === 'stadshus' || L === 'landsting') landmarkJobs.push({ L, b, outer, base, top, h, wc });
  if (!L && b.n && /kyrka/i.test(b.n)) landmarkJobs.push({ L: 'church', b, outer, base, top, h, wc, cx: cxB, cy: cyB });
  if (b.n) named.push([cxB, cyB, b.n]);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; outer.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
  bpolys.push([x0, y0, x1, y1, outer]);
}
const toonGrad = (() => { const t = new THREE.DataTexture(new Uint8Array([105, 105, 105, 255, 185, 185, 185, 255, 255, 255, 255, 255]), 3, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const MAT = o => TOON ? new THREE.MeshToonMaterial({ ...o, gradientMap: toonGrad }) : new THREE.MeshLambertMaterial(o);
const outline = m => { if (!TOON) return; const l = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 35), new THREE.LineBasicMaterial({ color: 0x243240 })); scene.add(l); };
const wallMats = {}; for (const k in wallGeo) wallMats[k] = MAT({ ...(GOLD ? { emissive: 0x3a2210 } : {}), vertexColors: true, map: TEX[k] || null, side: k === 'plain' ? THREE.DoubleSide : THREE.FrontSide });
for (const k in wallMats) LOOK.facade(wallMats[k], k);
if (await farData) FAR.near(await farData, shore, { wall, wallGeo, col, pip });
for (const k in wallGeo) { if (!wallGeo[k].p.length) continue; const m = new THREE.Mesh(wallGeo[k].build(), wallMats[k]); m.castShadow = m.receiveShadow = true; scene.add(m); outline(m); }
{ const m = new THREE.Mesh(roofG.build(), addSnow(LOOK.roof(MAT({ vertexColors: true, side: THREE.DoubleSide })))); m.castShadow = m.receiveShadow = true; scene.add(m); outline(m); }

// instanced building details
const M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), S3 = new THREE.Vector3(1, 1, 1), V3 = new THREE.Vector3(), Y_UP = new THREE.Vector3(0, 1, 0);
function instanced(geo, mat, list, place, colour) {
  if (!list.length) return null;
  const m = new THREE.InstancedMesh(geo, mat, list.length);
  list.forEach((it, i) => { place(it); m.setMatrixAt(i, M4); if (colour) m.setColorAt(i, colour(it)); });
  m.castShadow = true; m.receiveShadow = true; scene.add(m); return m;
}
instanced(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), LOOK.detail(new THREE.MeshLambertMaterial({ color: 0xffffff })), pilasters, it => M4.compose(V3.set(it[0], it[1], -it[2]), Q4.setFromAxisAngle(Y_UP, it[3]), S3.set(it[4], it[5], it[6])), it => it[7]);
const placeRot = it => { M4.compose(V3.set(it[0], it[1], -it[2]), Q4.setFromAxisAngle(Y_UP, it[3]), S3.set(it[5] || 1, 1, it[6] || 1)); };
{
  const winT = tex(x => { x.fillStyle = FRAME; x.fillRect(8, 8, 48, 52); x.fillStyle = GLASS; x.fillRect(14, 14, 36, 44); x.fillStyle = FRAME; x.fillRect(30, 14, 4, 44); });
  instanced(new THREE.BoxGeometry(1.4, 1.5, 1.8).translate(0, .75, .2), new THREE.MeshLambertMaterial({ color: 0xffffff }), dormers, placeRot, it => it[4]);
  instanced(new THREE.PlaneGeometry(.9, 1.0).translate(0, .8, 1.11), new THREE.MeshLambertMaterial({ map: winT }), dormers, placeRot);
  const slab = new THREE.BoxGeometry(2.6, .14, 1.2).translate(0, -.05, 0), front = new THREE.BoxGeometry(2.6, .95, .08).translate(0, .45, .58);
  // balconies by the kind seen on Street View: solid fronts, wrought-iron railings, glass fronts, glazed-in
  const bk = t => balconies.filter(it => (it[7] || 'concrete') === t);
  instanced(slab, new THREE.MeshLambertMaterial({ color: 0xf2f0ea }), balconies.filter(it => it[7] !== 'glazed' && it[7] !== 'iron'), placeRot);
  instanced(new THREE.BoxGeometry(2.4, .12, .7).translate(0, -.05, .28), new THREE.MeshLambertMaterial({ color: 0xb9b4aa }), bk('iron'), placeRot); // shallow stone slab under a wrought-iron railing
  instanced(front, new THREE.MeshLambertMaterial({ color: 0xffffff }), bk('concrete'), placeRot, it => col(it[4]));
  { const parts = [[new THREE.BoxGeometry(2.6, .06, .07).translate(0, .95, .58), () => WHITE], [new THREE.BoxGeometry(2.6, .05, .05).translate(0, .12, .58), () => WHITE]];
    for (let k = 0; k < 14; k++) parts.push([new THREE.BoxGeometry(.035, .85, .035).translate(-1.15 + k * 2.3 / 13, .52, .6), () => WHITE]);
    parts.push([new THREE.TorusGeometry(.16, .025, 4, 10).translate(-.65, .5, .58), () => WHITE], [new THREE.TorusGeometry(.16, .025, 4, 10).translate(.65, .5, .58), () => WHITE]);
    instanced(merged(parts), new THREE.MeshLambertMaterial({ vertexColors: true }), bk('iron'), placeRot, it => col(it[4])); }
  instanced(new THREE.BoxGeometry(2.6, .9, .04).translate(0, .5, .58), new THREE.MeshLambertMaterial({ color: 0x9fb6c2, transparent: true, opacity: .45 }), bk('glass'), placeRot);
  instanced(new THREE.BoxGeometry(2.66, .07, .1).translate(0, .97, .58), new THREE.MeshLambertMaterial({ color: 0xffffff }), bk('glass'), placeRot, it => col(it[4]));
  { const t = tex(x => { x.fillStyle = '#ffffff'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#6f8a98'; x.fillRect(4, 30, 56, 30); for (const xx of [4, 22, 40]) x.fillRect(xx, 4, 16, 22); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(6, 6, 6, 8); });
    instanced(new THREE.BoxGeometry(2.6, 2.55, 1.15).translate(0, 1.2, .05), new THREE.MeshLambertMaterial({ map: t }), bk('glazed'), placeRot, it => col(it[4])); }
  const awn = new THREE.BoxGeometry(1, .1, 1.3).rotateX(.35).translate(0, 0, .45);
  instanced(awn, new THREE.MeshLambertMaterial({ color: 0xffffff }), awnings, it => { M4.compose(V3.set(it[0], it[1], -it[2]), Q4.setFromAxisAngle(Y_UP, it[3]), S3.set(it[4], 1, 1)); }, it => it[5]);
  instanced(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), new THREE.MeshLambertMaterial({ color: 0xffffff }), plant, it => M4.compose(V3.set(it[0], it[1], -it[2]), Q4.setFromAxisAngle(Y_UP, it[3]), S3.set(it[4], it[5], it[6])), it => it[7]);
  { const m = instanced(new THREE.BoxGeometry(2.05, .05, 1.1).rotateX(.18), new THREE.MeshLambertMaterial({ color: 0x1d2b40 }), solar, placeRot); if (m) m.castShadow = false; }
  instanced(new THREE.BoxGeometry(3.2, 1.6, 2.2).translate(0, .8, 0), new THREE.MeshLambertMaterial({ color: 0xb9c0c6 }), rooftop, placeRot);
}
// ---------- hand-built landmark pieces
{
  const unit = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0);
  instanced(unit, new THREE.MeshLambertMaterial({ color: 0xffffff }), boxes, it => M4.compose(V3.set(it[0], it[1], -it[2]), Q4.setFromAxisAngle(Y_UP, it[3]), S3.set(it[4], it[5], it[6])), it => it[7]);
  const L = c => new THREE.MeshLambertMaterial({ color: c });
  const gold = new THREE.MeshLambertMaterial({ color: 0xe2b448, emissive: 0x5a4210 });
  const put = (g, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  // churches: a copper cupola on Kungsholms kyrka, a tower with a spire on the others
  for (const job of landmarkJobs) {
    if (job.L !== 'church') continue;
    const o = job.outer, parts = [], copper = () => col('#6fa08c'), wall = () => job.wc.clone().lerp(col('#ffffff'), .1);
    let ax = 0, ay = 0, far = 0; for (const p of o) { const d = Math.hypot(p[0] - job.cx, p[1] - job.cy); if (d > far) { far = d; ax = p[0]; ay = p[1]; } }
    const dome = /kungsholms kyrka/i.test(job.b.n);
    const tx = dome ? job.cx : job.cx + (ax - job.cx) * .55, ty = dome ? job.cy : job.cy + (ay - job.cy) * .55, y0 = job.top + (dome ? 2.5 : 0);
    if (dome) {
      parts.push([new THREE.CylinderGeometry(4.2, 4.6, 5, 8).translate(0, 2.5, 0), wall]);
      parts.push([new THREE.SphereGeometry(4.3, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.25, 1).translate(0, 5, 0), copper]);
      parts.push([new THREE.CylinderGeometry(.9, 1.1, 2.6, 8).translate(0, 11.4, 0), wall], [new THREE.ConeGeometry(1.15, 2.6, 8).translate(0, 14, 0), copper], [new THREE.SphereGeometry(.3, 8, 6).translate(0, 15.5, 0), () => col('#e3c15a')]);
    } else {
      parts.push([new THREE.BoxGeometry(5, 9, 5).translate(0, 4.5, 0), wall], [new THREE.BoxGeometry(5.6, .6, 5.6).translate(0, 9, 0), () => wall().multiplyScalar(.92)], [new THREE.ConeGeometry(3.4, 11, 4).rotateY(Math.PI / 4).translate(0, 14.8, 0), copper], [new THREE.SphereGeometry(.3, 8, 6).translate(0, 20.6, 0), () => col('#e3c15a')]);
    }
    const m = new THREE.Mesh(merged(parts), new THREE.MeshLambertMaterial({ vertexColors: true })); m.position.set(tx, y0 - (dome ? 2.5 : 0), -ty); m.castShadow = true; scene.add(m);
  }
  for (const job of landmarkJobs) {
    if (job.L === 'church') continue;
    if (job.L === 'stadshus') {
      // the tower stands in the south-east corner by the water
      const c = [1903.5, -561], ang = Math.atan2(2, 16), base = hAt(c[0], c[1]);
      const g = new THREE.Group(); g.position.set(c[0], base, -c[1]); g.rotation.y = ang; scene.add(g);
      const tt = tex(x => {
        brickFill(x, 128, 512);
        x.fillStyle = '#8f8a80'; x.fillRect(0, 500, 128, 12);
        for (let y = 120; y < 420; y += 70) { x.fillStyle = '#e9e2d4'; x.fillRect(59, y, 10, 22); x.fillStyle = '#3d4a50'; x.fillRect(61, y + 2, 6, 18); }
        for (const cx of [30, 64, 98]) { x.fillStyle = '#e9e2d4'; x.fillRect(cx - 9, 20, 18, 56); x.beginPath(); x.arc(cx, 20, 9, Math.PI, 0); x.fill(); x.fillStyle = '#2f3a40'; x.fillRect(cx - 7, 21, 14, 54); x.beginPath(); x.arc(cx, 21, 7, Math.PI, 0); x.fill(); }
        x.fillStyle = 'rgba(255,240,220,.3)'; x.fillRect(0, 90, 128, 3);
      }, 128, 512);
      tt.wrapS = tt.wrapT = THREE.ClampToEdgeWrapping;
      put(g, new THREE.BoxGeometry(15.5, 80, 15.5).translate(0, 40, 0), new THREE.MeshLambertMaterial({ map: tt }), 0, 0, 0);
      put(g, new THREE.BoxGeometry(17, 1.2, 17), L(0xc7b49a), 0, 80.6, 0);
      put(g, new THREE.CylinderGeometry(6.2, 11.5, 3, 4).rotateY(Math.PI / 4), L(0x4f6f64), 0, 82.7, 0);
      const green = L(0x86bfa9);
      put(g, new THREE.CylinderGeometry(5.8, 5.8, .5, 16), green, 0, 84.4, 0);
      put(g, new THREE.CylinderGeometry(5.8, 5.8, 1, 16, 1, true), new THREE.MeshLambertMaterial({ color: 0x86bfa9, side: THREE.DoubleSide }), 0, 85.1, 0);
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; put(g, new THREE.CylinderGeometry(.35, .35, 8, 8), green, Math.cos(a) * 4.8, 88.6, Math.sin(a) * 4.8); }
      put(g, new THREE.CylinderGeometry(4.4, 4.4, 7.6, 12), L(0x2c3a3c), 0, 88.6, 0);
      put(g, new THREE.CylinderGeometry(6, 6, 1.1, 16), green, 0, 93.1, 0);
      const prof = [[5.3, 0], [5.1, 1.2], [4.3, 2.7], [3.1, 4], [1.7, 5.2], [.7, 6.4], [.3, 7.6], [0, 8]].map(p => new THREE.Vector2(p[0], p[1]));
      put(g, new THREE.LatheGeometry(prof, 16), gold, 0, 93.6, 0);
      put(g, new THREE.SphereGeometry(.6, 10, 8), gold, 0, 101.8, 0);
      put(g, new THREE.CylinderGeometry(.12, .16, 3.4, 6), gold, 0, 103.6, 0);
      for (let k = 0; k < 3; k++) { // tre kronor
        const a = k / 3 * Math.PI * 2 + .5, cx = Math.cos(a) * 1.1, cz = Math.sin(a) * 1.1;
        put(g, new THREE.CylinderGeometry(.18, .18, 1.6, 6).rotateZ(Math.cos(a) * .35).rotateX(-Math.sin(a) * .35), gold, cx * .5, 105.6, cz * .5);
        put(g, new THREE.CylinderGeometry(.55, .42, .45, 10, 1, true), new THREE.MeshLambertMaterial({ color: 0xe2b448, emissive: 0x5a4210, side: THREE.DoubleSide }), cx, 106.6, cz);
        for (let p = 0; p < 5; p++) { const pa = p / 5 * Math.PI * 2; put(g, new THREE.ConeGeometry(.1, .35, 4), gold, cx + Math.cos(pa) * .5, 107, cz + Math.sin(pa) * .5); }
      }
    }
    if (job.L === 'landsting') { // portico with columns, pediment and clock
      const o = job.outer, tp = job.b.port; let bi = 0, bd = 1e9;
      o.forEach((a, i) => { const c = o[(i + 1) % o.length], d = Math.hypot((a[0] + c[0]) / 2 - tp[0], (a[1] + c[1]) / 2 - tp[1]); if (d < bd) { bd = d; bi = i; } });
      const a = o[bi], c = o[(bi + 1) % o.length], len = Math.hypot(c[0] - a[0], c[1] - a[1]), nx = (c[1] - a[1]) / len, ny = -(c[0] - a[0]) / len;
      const mx = (a[0] + c[0]) / 2, my = (a[1] + c[1]) / 2, base = job.base;
      const g = new THREE.Group(); g.position.set(mx, base, -my); g.rotation.y = Math.atan2(nx, -ny); scene.add(g);
      const cream = L(0xf6efdf), sand = L(0xd9cdb0), W = 14;
      put(g, new THREE.BoxGeometry(W + 2, 1.2, 5.5), L(0xb9b2a5), 0, .6, 2.6);
      for (const xo of [-5.2, -1.75, 1.75, 5.2]) put(g, new THREE.CylinderGeometry(.55, .62, 12.6, 14), sand, xo, 7.5, 3.9);
      put(g, new THREE.BoxGeometry(W, 1.7, 4.6), cream, 0, 14.65, 2.3);
      const tri = new THREE.Shape([new THREE.Vector2(-W / 2 - .3, 0), new THREE.Vector2(W / 2 + .3, 0), new THREE.Vector2(0, 3.9)]);
      put(g, new THREE.ExtrudeGeometry(tri, { depth: 4.6, bevelEnabled: false }), cream, 0, 15.5, 0);
      put(g, new THREE.CylinderGeometry(1, 1, .2, 20).rotateX(Math.PI / 2), L(0x3d4245), 0, 17.1, 4.7);
      put(g, new THREE.CylinderGeometry(.85, .85, .22, 20).rotateX(Math.PI / 2), L(0xf9f6ee), 0, 17.1, 4.72);
      put(g, new THREE.BoxGeometry(.08, .6, .05), L(0x222222), 0, 17.35, 4.85);
      put(g, new THREE.BoxGeometry(.45, .07, .05), L(0x222222), .2, 17.1, 4.85);
      put(g, new THREE.CylinderGeometry(.05, .05, 7, 6), L(0xe9e6df), 0, 22, 2.3);
      const flag = put(g, new THREE.PlaneGeometry(1.6, 1), new THREE.MeshLambertMaterial({ color: 0x3f7fc6, side: THREE.DoubleSide }), .8, 25, 2.3);
      flag.castShadow = false;
    }
  }
}
// ---------- boats by Norr Mälarstrand
{
  const hull = (len, wid, hc, deck) => [new THREE.CylinderGeometry(wid / 2, wid / 2 * .7, 1.4, 12, 1).scale(1, 1, len / wid).translate(0, .3, 0), () => col(hc)];
  const box = (sx, sy, sz, x, y, z, c) => [new THREE.BoxGeometry(sx, sy, sz).translate(x, y + sy / 2, z), () => col(c)];
  const BOATS = [CARS.makeBoat('motor'), CARS.makeBoat('steamer'), CARS.makeBoat('house'), CARS.makeBoat('sail'), CARS.makeBoat('snipa')], boatMat = CARS.carMaterial();
  const byType = [[], [], [], [], []];
  for (const bt of D.boats || []) byType[bt[3]].push(bt);
  byType.flatMap((l, k) => { const g = new Map(); for (const b of l) { const c = Math.floor(b[0] / 90) + ',' + Math.floor(b[1] / 90); (g.get(c) || g.set(c, []).get(c)).push(b); } return [...g.values()].map(q => [q, k]); }).forEach(([list, k]) => instanced(BOATS[k], boatMat, list, it => M4.compose(V3.set(it[0], .05, -it[1]), Q4.setFromAxisAngle(Y_UP, Math.atan2(Math.sin(it[2]), -Math.cos(it[2]))), S3.set(1, 1, 1))));
}

// shore and ponds are walls too
for (let i = 0; i < shore.length; i++) { const a = shore[i], c = shore[(i + 1) % shore.length], e = [a[0], a[1], c[0], c[1]]; e.tree = 1; e.shore = 1; edges.push(e); }
for (const a of D.areas) if (a.c === 'water') { const r = P(a.p); for (let i = 0; i < r.length; i++) { const p = r[i], c = r[(i + 1) % r.length]; edges.push([p[0], p[1], c[0], c[1]]); } }

// ---------- spatial grids
const CELL = 20, key = (i, j) => i * 100000 + j;
function gridAdd(G, x0, y0, x1, y1, item) {
  for (let i = Math.floor(Math.min(x0, x1) / CELL); i <= Math.floor(Math.max(x0, x1) / CELL); i++)
    for (let j = Math.floor(Math.min(y0, y1) / CELL); j <= Math.floor(Math.max(y0, y1) / CELL); j++) { const k = key(i, j); let a = G.get(k); if (!a) G.set(k, a = []); a.push(item); }
}
const near = (G, x, y) => { const out = [], i0 = Math.floor(x / CELL), j0 = Math.floor(y / CELL); for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) { const a = G.get(key(i, j)); if (a) out.push(...a); } return out; };
const grid = new Map(); edges.forEach(e => gridAdd(grid, e[0], e[1], e[2], e[3], e));
const bgrid = new Map(); bpolys.forEach(b => gridAdd(bgrid, b[0], b[1], b[2], b[3], b));
// open a walkable corridor through collision edges (building passages, bridges): crossing edges are cut, the rest stays solid
function openCorridor(x0, y0, x1, y1, half, test = () => true) {
  const L = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / L, uy = (y1 - y0) / L;
  const inside = (x, y) => { const qx = x - x0, qy = y - y0, l = qx * ux + qy * uy, s = Math.abs(qx * uy - qy * ux); return l > -.5 && l < L + .5 && s < half; };
  let n = 0;
  for (const e of near(grid, (x0 + x1) / 2, (y0 + y1) / 2).concat(near(grid, x0, y0), near(grid, x1, y1))) {
    if (e.gap || !test(e)) continue;
    const len = Math.hypot(e[2] - e[0], e[3] - e[1]), m = Math.max(2, Math.ceil(len / .25));
    let hit = false; for (let k = 0; k <= m && !hit; k++) hit = inside(e[0] + (e[2] - e[0]) * k / m, e[1] + (e[3] - e[1]) * k / m);
    if (!hit) continue;
    e.gap = 1; n++;
    let run = null;
    for (let k = 0; k <= m; k++) {
      const x = e[0] + (e[2] - e[0]) * k / m, y = e[1] + (e[3] - e[1]) * k / m, out = !inside(x, y);
      if (out && !run) run = [x, y]; 
      if ((!out || k === m) && run) { const q = out ? [x, y] : [e[0] + (e[2] - e[0]) * (k - 1) / m, e[1] + (e[3] - e[1]) * (k - 1) / m]; if (Math.hypot(q[0] - run[0], q[1] - run[1]) > .1) { const ne = [run[0], run[1], q[0], q[1]]; if (e.tree) ne.tree = 1; if (e.shore) ne.shore = 1; edges.push(ne); gridAdd(grid, ne[0], ne[1], ne[2], ne[3], ne); } run = null; }
    }
  }
  return n;
}
// building passages (portar, genomgångar): walk straight through, with a dark archway on the facades
{
  const arches = [];
  for (const pl of D.passages || []) {
    const pts = []; for (let i = 0; i < pl.length; i += 2) pts.push([pl[i], pl[i + 1]]);
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1], L = Math.hypot(bx - ax, by - ay); if (L < .3) continue;
      const ux = (bx - ax) / L, uy = (by - ay) / L, x0 = ax - ux * 1.5, y0 = ay - uy * 1.5, x1 = bx + ux * 1.5, y1 = by + uy * 1.5;
      // facade crossings for the archway pictures
      for (const e of near(grid, (ax + bx) / 2, (ay + by) / 2)) {
        if (e.gap || e.tree) continue;
        const rx = e[2] - e[0], ry = e[3] - e[1], den = (x1 - x0) * ry - (y1 - y0) * rx; if (Math.abs(den) < 1e-6) continue;
        const t = ((e[0] - x0) * ry - (e[1] - y0) * rx) / den, u = ((e[0] - x0) * (y1 - y0) - (e[1] - y0) * (x1 - x0)) / den;
        if (t < 0 || t > 1 || u < 0 || u > 1) continue;
        const cx = x0 + (x1 - x0) * t, cy = y0 + (y1 - y0) * t, el = Math.hypot(rx, ry); let nx = ry / el, ny = -rx / el; if (near(bgrid, cx + nx * .6, cy + ny * .6).some(q => pip(q[4], cx + nx * .6, cy + ny * .6))) { nx = -nx; ny = -ny; }
        if (!arches.some(a => Math.hypot(a[0] - cx, a[1] - cy) < 1.5)) arches.push([cx + nx * .06, cy + ny * .06, Math.atan2(nx, -ny)]);
      }
      openCorridor(x0, y0, x1, y1, 1.3, e => !e.shore);
    }
  }
  const c = document.createElement('canvas'); c.width = 128; c.height = 160; const x = c.getContext('2d');
  x.fillStyle = '#e9dfcc'; x.beginPath(); x.moveTo(4, 160); x.lineTo(4, 62); x.arc(64, 62, 60, Math.PI, 0); x.lineTo(124, 160); x.fill();
  x.fillStyle = '#2e2a28'; x.beginPath(); x.moveTo(14, 160); x.lineTo(14, 64); x.arc(64, 64, 50, Math.PI, 0); x.lineTo(114, 160); x.fill();
  x.fillStyle = 'rgba(255,214,150,.35)'; x.fillRect(40, 120, 48, 40);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(2.9, 3.6).translate(0, 1.8, 0);
  const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ map: t, alphaTest: .5, transparent: false }), Math.max(1, arches.length));
  arches.forEach((a, i) => { M4.compose(V3.set(a[0], hAt(a[0], a[1]) - .05, -a[1]), Q4.setFromAxisAngle(Y_UP, a[2]), S3.set(1, 1, 1)); m.setMatrixAt(i, M4); });
  m.count = arches.length; scene.add(m); window.__arches = arches.length;
}
const streetGrid = new Map();
for (const r of D.roads) if (r.n >= 0) { const p = P(r.p); for (let i = 0; i < p.length - 1; i++) gridAdd(streetGrid, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1], [p[i][0], p[i][1], p[i + 1][0], p[i + 1][1], r.n, r.w]); }
const roadGrid = new Map();
for (const r of D.roads) { const p = P(r.p); for (let i = 0; i < p.length - 1; i++) gridAdd(roadGrid, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1], [p[i][0], p[i][1], p[i + 1][0], p[i + 1][1], r.w, r.k, r]); }
const nearRoad = (x, y) => near(roadGrid, x, y).some(s => { const ex = s[2] - s[0], ey = s[3] - s[1], l2 = ex * ex + ey * ey || 1, t = Math.max(0, Math.min(1, ((x - s[0]) * ex + (y - s[1]) * ey) / l2)); return Math.hypot(x - s[0] - ex * t, y - s[1] - ey * t) < s[4] / 2 + 4; });
const parks = D.areas.filter(a => a.n).map(a => { const r = P(a.p); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; r.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }); return [x0, y0, x1, y1, r, a.n]; });

for (const r of DECKS.rails(DK)) { const e = [r[0], r[1], r[2], r[3]]; e.tree = 1; e.lv = r[4]; edges.push(e); gridAdd(grid, e[0], e[1], e[2], e[3], e); } // bridge rails only stop you when you are on that bridge
// Sankt Eriksbron ends the walk a little past the gate: crowd barriers across, Vasastan is only a view
{ const d = DK.D.find(q => q.n === 'Sankt Eriksbron'); if (d) { const L = 121, i = Math.max(1, d.s.findIndex(v => v >= L)), a = d.p[i - 1], b = d.p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, w = d.w / 2 - .3, z = b[2], e = [b[0] - uy * w, b[1] + ux * w, b[0] + uy * w, b[1] - ux * w]; e.tree = 1; e.lv = d; edges.push(e); gridAdd(grid, ...e, e);
    const parts = [], st = () => col('#b9bfc2'), n = Math.floor(w * 2 / 2.35), add = (g, x, y, h) => parts.push([g.translate(0, 0, 0).rotateY(Math.atan2(ux, uy) * -1 + Math.PI).translate(x, h, -y), st]);
    for (let k = 0; k < n; k++) { const o = -w + 1.2 + k * 2.35, cx = b[0] - uy * o, cy = b[1] + ux * o; if (Math.abs(o) > 1.2 && Math.abs(o) < (d.road || 0) - .6) continue; const h0 = z + (Math.abs(o) > (d.road || 1e9) ? .13 : 0); for (const h of [.2, 1.08]) add(new THREE.BoxGeometry(2.2, .04, .04), cx, cy, h0 + h); for (let q = 0; q <= 14; q++) { const oo = o - 1.1 + q * 2.2 / 14; add(new THREE.BoxGeometry(q % 14 ? .016 : .04, .9, q % 14 ? .016 : .04), b[0] - uy * oo, b[1] + ux * oo, h0 + .64); } for (const f of [-.8, .8]) add(new THREE.BoxGeometry(.05, .04, .7), b[0] - uy * (o + f), b[1] + ux * (o + f), h0 + .03); }
    const m = new THREE.Mesh(merged(parts), new THREE.MeshLambertMaterial({ vertexColors: true })); m.castShadow = m.receiveShadow = true; scene.add(m); } }
const RLS = await railsP;
{ const RL = RLS; if (RL) { DECKS.barriers(scene, RL, gAt); for (const k of ['r', 'm']) for (const q of RL[k]) for (let i = 0; i < q.length - 2; i += 2) { const e = [q[i] / 10, q[i + 1] / 10, q[i + 2] / 10, q[i + 3] / 10]; e.tree = 1; edges.push(e); gridAdd(grid, e[0], e[1], e[2], e[3], e); } } }
const addBox = (x, y, a, hl, hw) => { // collision rectangle, data coords, a = heading of local +z
  const fx = Math.sin(a), fy = -Math.cos(a), rx = -fy, ry = fx;
  const c = [[hl, hw], [hl, -hw], [-hl, -hw], [-hl, hw]].map(([l, w]) => [x + fx * l + rx * w, y + fy * l + ry * w]);
  const out = []; for (let i = 0; i < 4; i++) { const e = [c[i][0], c[i][1], c[(i + 1) % 4][0], c[(i + 1) % 4][1]]; e.tree = 1; edges.push(e); gridAdd(grid, e[0], e[1], e[2], e[3], e); out.push(e); }
  return out;
};
const ang = (dx, dy) => Math.atan2(dx, -dy); // rotation that points local +z along data direction (dx, dy)
for (const q of PILLARS) addBox(q[0], q[1], 0, .8, .8);
const inBuilding = (x, y) => near(bgrid, x, y).some(q => x >= q[0] && x <= q[2] && y >= q[1] && y <= q[3] && pip(q[4], x, y));
const nearSign = (x, y, r) => (BUS.signs || []).some(s => Math.abs(s[0] - x) < r && Math.abs(s[1] - y) < r);
const inBuildingQ = (x, y) => near(bgrid, x, y).some(q => x >= q[0] && x <= q[2] && y >= q[1] && y <= q[3] && pip(q[4], x, y));
// landmarks modelled by hand, one file each
const treeG = new Map(); for (let i = 0; i < D.trees.length; i += 2) gridAdd(treeG, D.trees[i] / 10, D.trees[i + 1] / 10, D.trees[i] / 10, D.trees[i + 1] / 10, [D.trees[i] / 10, D.trees[i + 1] / 10]);
const treeAt = (x, y, r) => near(treeG, x, y).some(t => Math.hypot(t[0] - x, t[1] - y) < r);
for (const nm of ['stadshuset', 'landsting', 'boulebar', 'utsikt', 'malarstrand', 'tunnelbana', 'klarastrand', 'gatan', 'gatuplan', 'gardar', 'thorildsplan', 'nmsfem', 'strand', 'vader']) try { const M = await import('./places/' + nm + '.js?v=72'); M.build({ season: () => season.s, gBase, D, DK, asphAt, camera, CARS, TICKS, klara: await klaraP, THREE, scene, hAt, merged, col, LOOK, TREES, shore, pip, inB: (x, y) => inBuildingQ(x, y), trees: treeAt, onPath: (() => { const p = D.jog ? P(D.jog) : []; return (x, y) => p.some((a, i) => { const b = p[i + 1]; if (!b || Math.abs(a[0] - x) > 30) return false; const ex = b[0] - a[0], ey = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1))); return Math.hypot(x - a[0] - ex * t, y - a[1] - ey * t) < 3; }); })(), bays: (D.parking || []).filter(q => q.nm), solid: (x0, y0, x1, y1) => { const e = [x0, y0, x1, y1]; edges.push(e); gridAdd(grid, x0, y0, x1, y1, e); } }); } catch (e) { console.error('place', nm, e); }
// ---------- stairs (trappor) drawn as stone treads with handrails, so the shortcuts are easy to spot
{
  const treads = [], rails = [];
  for (const r of D.roads) {
    if (r.k !== 2) continue;
    const p = P(r.p), w = Math.min(r.w || 2.2, 3.2);
    for (let i = 0; i < p.length - 1; i++) {
      const [ax, ay] = p[i], [bx, by] = p[i + 1], L = Math.hypot(bx - ax, by - ay); if (L < .4) continue;
      const a = Math.atan2(bx - ax, -(by - ay)); // local +z along the stairs
      for (let s = .25; s < L; s += .5) { const x = ax + (bx - ax) * s / L, y = ay + (by - ay) * s / L; treads.push([x, y, a, w, Math.floor(s / .5) % 2]); }
      for (const sx of [-1, 1]) { const nx = (by - ay) / L * sx * (w / 2 + .05), ny = -(bx - ax) / L * sx * (w / 2 + .05); rails.push([(ax + bx) / 2 + nx, (ay + by) / 2 + ny, a, L]); }
    }
  }
  instanced(new THREE.BoxGeometry(1, .08, .34).translate(0, .04, 0), new THREE.MeshLambertMaterial({ color: 0xffffff }), treads, t => M4.compose(V3.set(t[0], hAt(t[0], t[1]), -t[1]), Q4.setFromAxisAngle(Y_UP, t[2]), S3.set(t[3], 1, 1)), t => col(t[4] ? '#d8d2c6' : '#c9c2b4'));
  instanced(merged([[new THREE.BoxGeometry(.06, .06, 1).translate(0, .95, 0), () => col('#5a6266')], [new THREE.BoxGeometry(.05, .95, .05).translate(0, .47, 0), () => col('#5a6266')]]), new THREE.MeshLambertMaterial({ vertexColors: true }), rails, t => M4.compose(V3.set(t[0], hAt(t[0], t[1]), -t[1]), Q4.setFromAxisAngle(Y_UP, t[2]), S3.set(1, 1, t[3])));
  window.__stairs = treads.length;
}
// ---------- trees, lamps, benches, park details
const rng = (i, k) => hash(i * 31 + k);
const fade = m => { m.onBeforeCompile = sh => {
  sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wq = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nwq = instanceMatrix * wq;\n#endif\nvWP = (modelMatrix * wq).xyz;');
  sh.fragmentShader = 'varying vec3 vWP;\n' + sh.fragmentShader.replace('void main() {', 'void main() {\nfloat dC = distance(vWP, cameraPosition);\nif (dC < 3.0 || (dC < 7.0 && mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 1.0)) discard;');
}; return m; };
function merged(parts) { // parts: [geometry, (x,y,z) => Color]
  const pos = [], nor = [], colr = [];
  for (const [g0, cf] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0; const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); const c = cf(p.getX(i), p.getY(i), p.getZ(i)); colr.push(c.r, c.g, c.b); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  return g;
}
const grad = (lo, hi, y0, y1) => { const a = col(lo), b = col(hi); return (x, y) => a.clone().lerp(b, Math.max(0, Math.min(1, (y - y0) / (y1 - y0)))); };
const blob = (r, x, y, z, sy = 1) => new THREE.SphereGeometry(r, 9, 6).scale(1, sy, 1).translate(x, y, z);
const TREE_GEO = {
  lind: merged([
    [new THREE.CylinderGeometry(.16, .24, 3.2, 7).translate(0, 1.6, 0), grad('#5d4433', '#7a5a43', 0, 3)],
    [blob(2.1, 0, 4.9, 0, 1.15), grad('#3f7a3c', '#8cc163', 3, 7.2)],
    [blob(1.45, 1.1, 4.1, .5), grad('#3f7a3c', '#7fb85a', 2.8, 5.6)],
    [blob(1.5, -.9, 4.4, -.6), grad('#3f7a3c', '#84bb5e', 3, 6)],
    [blob(1.2, .2, 6.4, -.2), grad('#5f9a4c', '#9ccb6e', 5.2, 7.6)]]),
  bjork: merged([
    [new THREE.CylinderGeometry(.11, .17, 3.4, 6).translate(0, 1.7, 0), (x, y) => (Math.sin(y * 7.3 + x * 20) > .8 ? col('#3b3a37') : col('#fbf8f0'))],
    [blob(1.4, .2, 3.9, .1, 1.25), grad('#5c8f3e', '#b5d77a', 2.4, 5.6)],
    [blob(1.2, -.7, 4.8, .3, 1.25), grad('#5c8f3e', '#b5d77a', 3.4, 6.3)],
    [blob(1.1, .6, 5.4, -.3, 1.25), grad('#5c8f3e', '#b9da7f', 4.2, 6.8)],
    [blob(.9, -.1, 6.4, 0, 1.2), grad('#6a9c48', '#c2df8a', 5.4, 7.4)]]),
  gran: merged([
    [new THREE.CylinderGeometry(.12, .18, 1.4, 6).translate(0, .7, 0), grad('#4b3628', '#5d4433', 0, 1)],
    [new THREE.ConeGeometry(2.0, 2.8, 9).translate(0, 2.4, 0), grad('#24523a', '#3e7a52', 1, 3.8)],
    [new THREE.ConeGeometry(1.55, 2.4, 9).translate(0, 3.9, 0), grad('#28583e', '#468458', 2.7, 5.1)],
    [new THREE.ConeGeometry(1.05, 2.1, 9).translate(0, 5.3, 0), grad('#2c5d42', '#4f8e5f', 4.3, 6.3)]]),
  buske: merged([[blob(1, 0, .55, 0, .75), grad('#356b36', '#6aa451', .1, 1.2)], [blob(.7, .6, .45, .3, .8), grad('#356b36', '#72ab57', .1, 1)]]),
};
// is a point inside a park-like area?
const parkGrid = new Map();
for (const a of D.areas) if (a.c === 'park') { const r = P(a.p); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; r.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }); gridAdd(parkGrid, x0, y0, x1, y1, [x0, y0, x1, y1, r, a]); }
const inPark = (x, y) => near(parkGrid, x, y).find(p => x >= p[0] && x <= p[2] && y >= p[1] && y <= p[3] && pip(p[4], x, y));
function nearestRoad(x, y, kinds) {
  let best = null;
  for (const s of near(roadGrid, x, y)) {
    if (kinds && !kinds.includes(s[5])) continue;
    const ex = s[2] - s[0], ey = s[3] - s[1], l2 = ex * ex + ey * ey || 1, t = Math.max(0, Math.min(1, ((x - s[0]) * ex + (y - s[1]) * ey) / l2));
    const cx = s[0] + ex * t, cy = s[1] + ey * t, d = Math.hypot(x - cx, y - cy);
    if (!best || d - s[4] / 2 < best.d - best.w / 2) best = { d, cx, cy, w: s[4], ex, ey, k: s[5], r: s[6] };
  }
  return best;
}
// instanced meshes split into tiles so the camera and the shadow pass can skip far-away ones
const TILE = 600;
function tiled(geo, mat, items, place, colour, opts = {}) {
  const groups = new Map();
  items.forEach((it, i) => { const k = Math.floor(it[0] / TILE) + ',' + Math.floor(it[1] / TILE); (groups.get(k) || groups.set(k, []).get(k)).push([it, i]); });
  for (const list of groups.values()) {
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach(([it, i], j) => { place(it, i); m.setMatrixAt(j, M4); if (colour) m.setColorAt(j, colour(it, i)); });
    m.castShadow = opts.cast !== false; m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m);
  }
}
function tiledRef(geo, mat, items, place, colour) {
  const groups = new Map(), at = new Array(items.length), meshes = [];
  items.forEach((it, i) => { const k = Math.floor(it[0] / TILE) + ',' + Math.floor(it[1] / TILE); (groups.get(k) || groups.set(k, []).get(k)).push([it, i]); });
  for (const list of groups.values()) {
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach(([it, i], j) => { place(it, i); m.setMatrixAt(j, M4); if (colour) m.setColorAt(j, colour(it, i)); at[i] = { m, j }; });
    m.castShadow = false; m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); meshes.push(m);
  }
  return { at, meshes };
}
const treeMat = fade(TOON ? new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGrad }) : new THREE.MeshLambertMaterial({ vertexColors: true }));
const crownMat = LOOK.leaves(fade(new THREE.MeshLambertMaterial({ vertexColors: true })));
const TINT = new THREE.Color();
const SNOW = { value: 0 };
function addSnow(m) {
  if (m.userData.snowy) return m; m.userData.snowy = true; // once per material, or the shader gets the snow code twice
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.uniforms.snowAmt = SNOW;
    sh.vertexShader = 'varying float vSnowY;\n' + sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvSnowY = normalize(mat3(modelMatrix) * objectNormal).y;');
    sh.fragmentShader = 'uniform float snowAmt;\nvarying float vSnowY;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(.95, .97, 1.), snowAmt * smoothstep(.42, .8, vSnowY));');
  };
  m.customProgramCacheKey = () => 'snow' + (prev ? 'f' : '');
  m.needsUpdate = true; return m;
}
const gray = (y0, y1) => grad('#8a8a8a', '#ffffff', y0, y1);
const CROWN = {
  lind: merged([[blob(2.1, 0, 4.9, 0, 1.15), gray(3, 7.2)], [blob(1.45, 1.1, 4.1, .5), gray(2.8, 5.6)], [blob(1.5, -.9, 4.4, -.6), gray(3, 6)], [blob(1.2, .2, 6.4, -.2), gray(5.2, 7.6)]]),
  bjork: merged([[blob(1.4, .2, 3.9, .1, 1.25), gray(2.4, 5.6)], [blob(1.2, -.7, 4.8, .3, 1.25), gray(3.4, 6.3)], [blob(1.1, .6, 5.4, -.3, 1.25), gray(4.2, 6.8)], [blob(.9, -.1, 6.4, 0, 1.2), gray(5.4, 7.4)]]) };
const TRUNK = {
  lind: merged([[new THREE.CylinderGeometry(.16, .24, 3.2, 7).translate(0, 1.6, 0), grad('#5d4433', '#7a5a43', 0, 3)]]),
  bjork: merged([[new THREE.CylinderGeometry(.11, .17, 3.4, 6).translate(0, 1.7, 0), (x, y) => (Math.sin(y * 7.3 + x * 20) > .8 ? col('#3b3a37') : col('#fbf8f0'))]]) };
const BARE = {};
for (const k of ['lind', 'bjork']) {
  const parts = [], c = k === 'lind' ? '#5d4433' : '#e9e4da';
  parts.push([new THREE.CylinderGeometry(.08, .14, 2.6, 6).translate(0, 4.4, 0), () => col(c)]);
  for (let i = 0; i < 6; i++) {
    const len = 1.7 + (i % 3) * .3, tilt = .55 + (i % 2) * .25, yaw = i * 1.05, y0 = 3 + (i % 3) * .55;
    const g = new THREE.CylinderGeometry(.035, .085, len, 5).translate(0, len / 2, 0).rotateZ(tilt).rotateY(yaw).translate(0, y0, 0);
    parts.push([g, () => col(c)]);
    const g2 = new THREE.CylinderGeometry(.02, .04, len * .6, 4).translate(0, len * .3, 0).rotateZ(tilt * 1.6).rotateY(yaw + .6).translate(-Math.sin(tilt) * len * .7 * Math.cos(yaw), y0 + Math.cos(tilt) * len * .7, Math.sin(tilt) * len * .7 * Math.sin(yaw));
    parts.push([g2, () => col(c)]);
  }
  BARE[k] = merged(parts);
}
const SEASON_CROWN = {
  sommar: ['#5f7d33', '#6b8a3a', '#567030', '#75913f', '#647f38'],
  var: ['#93b354', '#a3bf62', '#87a84c', '#aec56e', '#e6c4cc', '#f0dfe0'],
  host: ['#c98a2c', '#b5682a', '#d3a83c', '#9c4a28', '#a39a44', '#cc9a3a', '#8c9648'],
  vinter: ['#ffffff'],
};
const treeSets = { crowns: [], bare: [], items: {} };
const POLL = { var: '#a7c96e', sommar: '#66843a', host: '#c9a33f', sets: [] };
const LILAC = { var: ['#7b3f7c', '#c99be0', '#fffdf4'], sommar: ['#5b7a38', '#66843f', '#5f7e3a'], host: ['#8d9a47', '#a2a04c', '#7f9142'], sets: [] };
// ---------- Kungsholms kyrka (1688), modelled from Lars's photos: a Greek cross in pale yellow with grey pilasters and
// tall arched windows, hipped copper roofs on the four arms, a square drum with a balustrade, a low octagonal copper dome,
// and on top a dark bronze tower with a copper bell cap, gilded clocks and balls, an open lantern and a spire.
for (const job of kkJobs) {
  const o = job.outer; let cx = 0, cy = 0; o.forEach(p => { cx += p[0]; cy += p[1]; }); cx /= o.length; cy /= o.length;
  let sx = 0, sy = 0; for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length], an = Math.atan2(b[1] - a[1], b[0] - a[0]) * 4; sx += Math.cos(an); sy += Math.sin(an); }
  const th = Math.atan2(sy, sx) / 4, ux = Math.cos(th), uy = Math.sin(th);
  let reach = 0, hw = 0; for (const p of o) { const a = (p[0] - cx) * ux + (p[1] - cy) * uy, b = -(p[0] - cx) * uy + (p[1] - cy) * ux; reach = Math.max(reach, Math.abs(a), Math.abs(b)); }
  for (const p of o) { const a = Math.abs((p[0] - cx) * ux + (p[1] - cy) * uy), b = Math.abs(-(p[0] - cx) * uy + (p[1] - cy) * ux); if (Math.max(a, b) < reach - 3) hw = Math.max(hw, Math.min(a, b)); }
  hw = hw || 8.4; reach = reach || 22;
  const base = Math.min(...o.map(p => hAt(p[0], p[1]))), g = new THREE.Group(); g.position.set(cx, base, -cy); g.rotation.y = th; scene.add(g);
  const E = 12.4, OH = .55, YEL = '#ecd79c', PIL = '#cfccc2', TRIM = '#f4f1e8';
  // facade bay: 5.5 m wide, pilasters, an arched window, plinth and cornice
  const bayT = tex(x => {
    x.fillStyle = YEL; x.fillRect(0, 0, 128, 320);
    x.fillStyle = PIL; x.fillRect(0, 0, 13, 320); x.fillRect(115, 0, 13, 320);
    x.fillStyle = '#bdb8ac'; x.fillRect(0, 282, 128, 38); x.fillStyle = TRIM; x.fillRect(0, 0, 128, 18); x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(0, 18, 128, 4);
    x.fillStyle = '#d9c483'; x.beginPath(); x.moveTo(32, 250); x.lineTo(32, 110); x.arc(64, 110, 32, Math.PI, 0); x.lineTo(96, 250); x.fill();
    x.fillStyle = '#2f3438'; x.beginPath(); x.moveTo(38, 246); x.lineTo(38, 112); x.arc(64, 112, 26, Math.PI, 0); x.lineTo(90, 246); x.fill();
    x.strokeStyle = '#8e9189'; x.lineWidth = 2; for (let y = 130; y < 246; y += 20) { x.beginPath(); x.moveTo(38, y); x.lineTo(90, y); x.stroke(); } x.beginPath(); x.moveTo(64, 90); x.lineTo(64, 246); x.stroke();
  }, 128, 320);
  bayT.wrapT = THREE.ClampToEdgeWrapping;
  const drumT = tex(x => {
    x.fillStyle = YEL; x.fillRect(0, 0, 256, 128); x.fillStyle = PIL; x.fillRect(0, 0, 22, 128); x.fillRect(234, 0, 22, 128);
    x.fillStyle = TRIM; x.fillRect(0, 0, 256, 10);
    for (const ox of [80, 176]) { x.fillStyle = PIL; x.beginPath(); x.arc(ox, 62, 17, 0, 7); x.fill(); x.fillStyle = '#2f3438'; x.beginPath(); x.arc(ox, 62, 12, 0, 7); x.fill(); x.strokeStyle = '#8e9189'; x.lineWidth = 2; x.beginPath(); x.moveTo(ox - 12, 62); x.lineTo(ox + 12, 62); x.moveTo(ox, 50); x.lineTo(ox, 74); x.stroke(); }
  }, 256, 128);
  drumT.wrapS = drumT.wrapT = THREE.ClampToEdgeWrapping;
  const towerT = tex(x => {
    x.fillStyle = '#4e4034'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#6a5848'; x.fillRect(0, 0, 10, 128); x.fillRect(118, 0, 10, 128); x.fillRect(0, 0, 128, 8);
    for (const ox of [38, 90]) { x.fillStyle = '#5f4e3f'; x.beginPath(); x.moveTo(ox - 16, 112); x.lineTo(ox - 16, 46); x.arc(ox, 46, 16, Math.PI, 0); x.lineTo(ox + 16, 112); x.fill(); x.fillStyle = '#1f1a16'; x.beginPath(); x.moveTo(ox - 11, 108); x.lineTo(ox - 11, 48); x.arc(ox, 48, 11, Math.PI, 0); x.lineTo(ox + 11, 108); x.fill(); x.fillStyle = '#c9a24c'; x.fillRect(ox - 11, 76, 22, 2); }
  }, 128, 128);
  const wallM = new THREE.MeshLambertMaterial({ map: bayT }), roofM = addSnow(new THREE.MeshLambertMaterial({ color: col('#6c9d86'), flatShading: true }));
  const copperM = new THREE.MeshLambertMaterial({ color: col('#6c9d86'), flatShading: true }), bronzeM = new THREE.MeshLambertMaterial({ color: col('#3f3730'), flatShading: true });
  const goldM = new THREE.MeshLambertMaterial({ color: 0xe2b448, emissive: 0x4a3608 }), trimM = new THREE.MeshLambertMaterial({ color: col(TRIM) });
  const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  // walls of the cross: one quad per footprint edge, in whole bays
  { const pos = [], uv = [], idx = [];
    for (let i = 0; i < o.length; i++) {
      const a = o[i], b = o[(i + 1) % o.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / 5.5));
      const L = p => { const dx = p[0] - cx, dy = p[1] - cy; return [dx * ux + dy * uy, dx * uy - dy * ux]; }; // local x, local z
      const A = L(a), B = L(b), k = pos.length / 3;
      pos.push(A[0], -3, A[1], B[0], -3, B[1], B[0], E, B[1], A[0], E, A[1]); uv.push(0, -3 / (E + 1), n, -3 / (E + 1), n, 1, 0, 1);
      idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = add(geo, new THREE.MeshLambertMaterial({ map: bayT, side: THREE.DoubleSide })); bayT.wrapT = THREE.ClampToEdgeWrapping; }
  // cornice band round the cross at the eaves
  // hipped copper roofs on the four arms, ridge running in to the drum
  const W2 = hw + OH, RH = E + W2 * .95, R2 = reach + OH;
  for (let k = 0; k < 4; k++) {
    const rg = new THREE.BufferGeometry(), x0 = 0, xr = R2 - W2 * .95;
    const v = [[x0, E, -W2], [R2, E, -W2], [xr, RH, 0], [x0, RH, 0], [x0, E, W2], [R2, E, W2]];
    const P = [...v[0], ...v[1], ...v[2], ...v[0], ...v[2], ...v[3], ...v[4], ...v[3], ...v[2], ...v[4], ...v[2], ...v[5], ...v[1], ...v[5], ...v[2]];
    rg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); rg.computeVertexNormals(); rg.rotateY(k * Math.PI / 2);
    const m = add(rg, new THREE.MeshLambertMaterial({ color: col('#6c9d86'), side: THREE.DoubleSide, flatShading: true })); m.material = addSnow(m.material);
    const c = new THREE.BoxGeometry(R2 - hw + .2, .55, 2 * hw + .7).translate((R2 + hw) / 2 - .1, E - .2, 0).rotateY(k * Math.PI / 2); add(c, trimM); // cornice
  }
  // drum, cornice, balustrade
  const DH = hw + .7, DT = 24.6;
  { const geo = new THREE.BoxGeometry(2 * DH, DT - E, 2 * DH).translate(0, (DT + E) / 2, 0); const mats = [0, 1, 2, 3, 4, 5].map(i => i === 2 || i === 3 ? trimM : new THREE.MeshLambertMaterial({ map: drumT })); const m = new THREE.Mesh(geo, mats); m.castShadow = m.receiveShadow = true; g.add(m); }
  add(new THREE.BoxGeometry(2 * DH + 1, .6, 2 * DH + 1), trimM, 0, DT + .3, 0);
  { const balT = tex(x => { x.clearRect(0, 0, 64, 32); x.fillStyle = '#d9d6cc'; x.fillRect(0, 0, 64, 5); x.fillRect(0, 27, 64, 5); for (let i = 4; i < 64; i += 8) { x.beginPath(); x.ellipse(i, 16, 2.6, 11, 0, 0, 7); x.fill(); } }, 64, 32);
    const bm = new THREE.MeshLambertMaterial({ map: balT, transparent: true, alphaTest: .5, side: THREE.DoubleSide }); balT.repeat.set(2 * DH / 1.2, 1);
    for (let k = 0; k < 4; k++) { const pl = new THREE.PlaneGeometry(2 * DH + .8, 1.1).translate(0, DT + 1.15, DH + .3).rotateY(k * Math.PI / 2); add(pl, bm); } }
  // octagonal copper dome
  const domeP = [[DH - 1.4, 0], [DH - 1.5, 1], [DH - 2.1, 2.3], [DH - 3.3, 3.4], [4.6, 4.2], [4.1, 4.5]].map(p => new THREE.Vector2(p[0] / Math.cos(Math.PI / 8), p[1]));
  add(new THREE.LatheGeometry(domeP, 8).rotateY(Math.PI / 8), roofM, 0, DT + .6, 0);
  // bronze tower with arched openings
  const T0 = DT + 4.8, TH = 7.4, TW = 7.2;
  { const geo = new THREE.BoxGeometry(TW, TH, TW).translate(0, T0 + TH / 2, 0); const tm = new THREE.MeshLambertMaterial({ map: towerT }); add(geo, [tm, tm, bronzeM, bronzeM, tm, tm]); }
  add(new THREE.BoxGeometry(TW + .7, .5, TW + .7), copperM, 0, T0 + TH + .25, 0);
  // copper bell cap (square, curved) with a clock on each side and gilded balls at the corners
  const C0 = T0 + TH + .5, capP = [[4.0, 0], [4.15, .7], [3.9, 1.5], [3.1, 2.5], [2.1, 3.3], [1.7, 3.8]].map(p => new THREE.Vector2(p[0] * Math.SQRT2, p[1]));
  add(new THREE.LatheGeometry(capP, 4).rotateY(Math.PI / 4), copperM, 0, C0, 0);
  const clockT = tex(x => { x.fillStyle = '#e6c56a'; x.beginPath(); x.arc(32, 32, 31, 0, 7); x.fill(); x.strokeStyle = '#3a2c18'; x.lineWidth = 2; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; x.beginPath(); x.moveTo(32 + Math.cos(a) * 24, 32 + Math.sin(a) * 24); x.lineTo(32 + Math.cos(a) * 29, 32 + Math.sin(a) * 29); x.stroke(); } x.lineWidth = 3; x.beginPath(); x.moveTo(32, 32); x.lineTo(32, 13); x.moveTo(32, 32); x.lineTo(45, 38); x.stroke(); }, 64, 64);
  const clockM = new THREE.MeshLambertMaterial({ map: clockT, transparent: true, alphaTest: .4, emissive: 0x3a2c10 });
  clockT.wrapS = clockT.wrapT = THREE.ClampToEdgeWrapping;
  for (let k = 0; k < 4; k++) {
    const fr = new THREE.TorusGeometry(1.3, .18, 6, 20).translate(0, C0 + 1.25, 4.3).rotateY(k * Math.PI / 2); add(fr, copperM);
    const cl = new THREE.CircleGeometry(1.25, 24).translate(0, C0 + 1.25, 4.33).rotateY(k * Math.PI / 2); add(cl, clockM);
    const a = k * Math.PI / 2 + Math.PI / 4; add(new THREE.SphereGeometry(.38, 10, 8), goldM, Math.cos(a) * (TW / 2 + .2) * Math.SQRT2, C0 + .35, Math.sin(a) * (TW / 2 + .2) * Math.SQRT2);
  }
  // open lantern, small dark cupola, gilded ball and spire
  const L0 = C0 + 3.8;
  add(new THREE.CylinderGeometry(1.75, 1.75, .35, 8), bronzeM, 0, L0 + .15, 0);
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + Math.PI / 8; add(new THREE.BoxGeometry(.35, 3.2, .35), bronzeM, Math.cos(a) * 1.45, L0 + 1.9, Math.sin(a) * 1.45); }
  add(new THREE.CylinderGeometry(.9, .9, 3.2, 8), new THREE.MeshLambertMaterial({ color: 0x1d1a17 }), 0, L0 + 1.9, 0);
  add(new THREE.CylinderGeometry(1.85, 1.85, .4, 8), bronzeM, 0, L0 + 3.65, 0);
  add(new THREE.LatheGeometry([[1.75, 0], [1.6, .6], [1.1, 1.2], [.45, 1.6], [.2, 1.8]].map(p => new THREE.Vector2(p[0], p[1])), 8), bronzeM, 0, L0 + 3.85, 0);
  add(new THREE.SphereGeometry(.5, 12, 10), goldM, 0, L0 + 6.1, 0);
  add(new THREE.CylinderGeometry(.05, .08, 2.6, 6), goldM, 0, L0 + 7.8, 0);
  add(new THREE.BoxGeometry(.7, .06, .06), goldM, 0, L0 + 8.3, 0);
}
// ---------- Rådhuset's tower: a square stone shaft with a green copper bulb, lantern and spire, as seen down Kungsklippan
for (const job of radhusJobs) {
  const o = job.outer; let sx = 0, sy = 0; for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length], an = Math.atan2(b[1] - a[1], b[0] - a[0]) * 4, l = Math.hypot(b[0] - a[0], b[1] - a[1]); sx += Math.cos(an) * l; sy += Math.sin(an) * l; }
  const th = Math.atan2(sy, sx) / 4, tx = 1200.5, ty = -173.5, base = hAt(tx, ty), g = new THREE.Group(); g.position.set(tx, base, -ty); g.rotation.y = th; scene.add(g);
  const stoneT = tex(x => { x.fillStyle = '#cfbd9d'; x.fillRect(0, 0, 128, 256); x.fillStyle = 'rgba(120,95,60,.18)'; for (let y = 0; y < 256; y += 9) x.fillRect(0, y, 128, 1);
    x.fillStyle = '#bba886'; x.fillRect(0, 0, 10, 256); x.fillRect(118, 0, 10, 256);
    for (const y of [40, 120]) { x.fillStyle = '#27343c'; x.beginPath(); x.moveTo(52, y + 50); x.lineTo(52, y + 12); x.arc(64, y + 12, 12, Math.PI, 0); x.lineTo(76, y + 50); x.fill(); }
    x.fillStyle = '#e9dfc9'; x.beginPath(); x.arc(64, 214, 18, 0, 7); x.fill(); x.strokeStyle = '#27343c'; x.lineWidth = 3; x.beginPath(); x.moveTo(64, 214); x.lineTo(64, 202); x.moveTo(64, 214); x.lineTo(73, 218); x.stroke(); }, 128, 256);
  const add = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const S = 12.5, H0 = 6, H1 = 50, stoneM = new THREE.MeshLambertMaterial({ map: stoneT }), copper = new THREE.MeshLambertMaterial({ color: col('#6fa48c'), flatShading: true }), gold = new THREE.MeshLambertMaterial({ color: 0xe2b448, emissive: 0x4a3608 });
  stoneT.wrapS = stoneT.wrapT = THREE.ClampToEdgeWrapping;
  add(new THREE.BoxGeometry(S, H1 - H0, S), [stoneM, stoneM, new THREE.MeshLambertMaterial({ color: col('#bba886') }), stoneM, stoneM, stoneM], (H0 + H1) / 2);
  add(new THREE.BoxGeometry(S + 1, .8, S + 1), new THREE.MeshLambertMaterial({ color: col('#bba886') }), H1 + .4);
  add(new THREE.LatheGeometry([[S / 2, 0], [S / 2 + .3, 1.2], [S / 2 - .4, 3.2], [4.2, 5], [2.4, 6.6], [1.4, 7.6], [1.2, 8.4]].map(p => new THREE.Vector2(p[0] / Math.cos(Math.PI / 8), p[1])), 8).rotateY(Math.PI / 8), copper, H1 + .8);
  add(new THREE.CylinderGeometry(1.3, 1.3, 3, 8), new THREE.MeshLambertMaterial({ color: col('#4f7a68') }), H1 + 10.7);
  add(new THREE.ConeGeometry(1.6, 2.6, 8), copper, H1 + 13.5);
  add(new THREE.SphereGeometry(.35, 10, 8), gold, H1 + 15);
  add(new THREE.CylinderGeometry(.05, .07, 2, 6), gold, H1 + 16.1);
}
// ---------- building sites: hoardings, heaps, diggers, site huts, and a concrete frame with a crane where a house is going up
{
  const G = new Geo(false), C0 = col, quadY = (a, c, y0a, y0c, y1a, y1c, cc) => { G.tri([a[0], y0a, -a[1]], [c[0], y0c, -c[1]], [c[0], y1c, -c[1]], cc); G.tri([a[0], y0a, -a[1]], [c[0], y1c, -c[1]], [a[0], y1a, -a[1]], cc); };
  const heaps = [], huts = [], diggers = [], bx = (x, y0, y, rot, sx, sy, sz, c) => boxG.push([x, y0, y, rot, sx, sy, sz, C0(c)]), boxG = [];
  for (const q of D.sites || []) {
    const r = P(q.p), inn = (x, y, m = 5) => pip(r, x, y) && !r.some((a, i) => { const c = r[(i + 1) % r.length], ex = c[0] - a[0], ey = c[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1))); return Math.hypot(x - a[0] - ex * t, y - a[1] - ey * t) < m; });
    let run = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; r.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
    if (!pip(shore, (x0 + x1) / 2, (y0 + y1) / 2)) continue;
    for (let i = 0; i < r.length; i++) { const a = r[i], c = r[(i + 1) % r.length], len = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.max(1, Math.round(len / 2.4));
      if (len > .5) edges.push([a[0], a[1], c[0], c[1]]);
      for (let k = 0; k < n; k++, run++) { const p0 = [a[0] + (c[0] - a[0]) * k / n, a[1] + (c[1] - a[1]) * k / n], p1 = [a[0] + (c[0] - a[0]) * (k + 1) / n, a[1] + (c[1] - a[1]) * (k + 1) / n], g0 = hAt(p0[0], p0[1]), g1 = hAt(p1[0], p1[1]), cc = C0(run % 9 === 4 ? '#3c6e94' : run % 2 ? '#e4e2dc' : '#dad8d1'); quadY(p0, p1, g0 - .3, g1 - .3, g0 + 2.2, g1 + 2.2, cc); quadY(p0, p1, g0 + 2.2, g1 + 2.2, g0 + 2.32, g1 + 2.32, C0('#7d8286')); } }
    const area = (x1 - x0) * (y1 - y0), rnd = k => hash(Math.floor(x0) * 13 + k);
    if (q.k === 'gravel') { for (let k = 0, m = 0; k < 90 && m < Math.min(16, 4 + area / 5000); k++) { const x = x0 + rnd(k * 2) * (x1 - x0), y = y0 + rnd(k * 2 + 1) * (y1 - y0); if (!inn(x, y, 9)) continue; heaps.push([x, y, 2.5 + rnd(k + 50) * 5, k]); m++; }
      for (let k = 0, m = 0; k < 60 && m < (area > 9000 ? 3 : 1); k++) { const x = x0 + rnd(k * 2 + 300) * (x1 - x0), y = y0 + rnd(k * 2 + 301) * (y1 - y0); if (!inn(x, y, 9) || heaps.some(h2 => Math.hypot(h2[0] - x, h2[1] - y) < h2[2] + 5)) continue; diggers.push([x, y, rnd(k + 9) * 6.28]); m++; } }
    { let bl = 0, e = null; for (let i = 0; i < r.length; i++) { const a = r[i], c = r[(i + 1) % r.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (l > bl) { bl = l; e = [a, c, l]; } } // two storeys of site huts along the longest side
      const [a, c, l] = e, ex = (c[0] - a[0]) / l, ey = (c[1] - a[1]) / l; let sx = -ey, sy = ex; if (!pip(r, a[0] + ex * l / 2 + sx * 5, a[1] + ey * l / 2 + sy * 5)) { sx = -sx; sy = -sy; }
      const n = Math.min(6, Math.floor(l / 16)); for (let k = 0; k < n; k++) { const x = a[0] + ex * (l * .3 + k * 6.4) + sx * 4.2, y = a[1] + ey * (l * .3 + k * 6.4) + sy * 4.2; if (!pip(r, x, y)) continue; const g = hAt(x, y); for (let f = 0; f < 2; f++) { const cc = ['#e9e7e0', '#d7dde0', '#c9553f', '#e9e7e0'][(k + f * 2) % 4]; bx(x, g + f * 2.75, y, Math.atan2(ey, ex), 6.1, 2.65, 2.5, cc); for (const u of [-1.6, 1.5]) bx(x + ex * u - sx * 1.27, g + f * 2.75 + 1.1, y + ey * u - sy * 1.27, Math.atan2(ey, ex), 1.2, .95, .06, '#3d4d58'); } } }
    if (q.f) { const f = P(q.f), g = f.reduce((s2, p) => s2 + hAt(p[0], p[1]), 0) / f.length, FL = 6, cC = C0('#b9b6ae'), cD = C0('#9d9a93'); let fx0 = 1e9, fx1 = -1e9, fy0 = 1e9, fy1 = -1e9, l0 = 0, ux = 1, uy = 0; f.forEach((p, i) => { fx0 = Math.min(fx0, p[0]); fx1 = Math.max(fx1, p[0]); fy0 = Math.min(fy0, p[1]); fy1 = Math.max(fy1, p[1]); const c = f[(i + 1) % f.length], l = Math.hypot(c[0] - p[0], c[1] - p[1]); if (l > l0) { l0 = l; ux = (c[0] - p[0]) / l; uy = (c[1] - p[1]) / l; } edges.push([p[0], p[1], c[0], c[1]]); });
      for (let k = 0; k <= FL; k++) { const y = g + k * 3.6; flatPoly(G, f, [], y + .3, cC); f.forEach((p, i) => { const c = f[(i + 1) % f.length]; quadY(p, c, y, y, y + .3, y + .3, cD); }); if (k) flatPoly(G, f, [], y, C0('#8d8a84')); }
      const cx = (fx0 + fx1) / 2, cy = (fy0 + fy1) / 2, M = Math.max(fx1 - fx0, fy1 - fy0); for (let u = -M; u < M; u += 6.5) for (let v = -M; v < M; v += 6.5) { const x = cx + ux * u - uy * v, y = cy + uy * u + ux * v; if (pip(f, x, y)) bx(x, g, y, Math.atan2(uy, ux), .45, FL * 3.6, .45, '#aeaba3'); }
      const tx0 = cx, ty0 = cy, H = FL * 3.6 + 26, Y = '#e8b23a'; bx(tx0, g, ty0, .5, 1.5, H, 1.5, Y); bx(tx0, g + H, ty0, .5, 2, 2.2, 2, '#e4e6e6'); const ca = Math.cos(.5), sa = Math.sin(.5); bx(tx0 + ca * 21, g + H + 2.2, ty0 + sa * 21, .5, 46, 1.1, .9, Y); bx(tx0 - ca * 8, g + H + 2.2, ty0 - sa * 8, .5, 13, 1, .9, Y); bx(tx0 - ca * 12.5, g + H + .4, ty0 - sa * 12.5, .5, 3, 2, 1.4, '#8c8f90'); bx(tx0 + ca * 27, g + H - 16, ty0 + sa * 27, .5, .06, 18.2, .06, '#2b2f33'); }
  }
  heaps.forEach(([x, y, r, k]) => { const g = hAt(x, y), N2 = 11, cc = C0(['#a48f70', '#8f8576', '#b7a27f', '#9a9791'][k % 4]), rings2 = [[1, -.2], [.72, .34], [.36, .56], [0, .66]]; for (let q = 0; q < 3; q++) for (let i = 0; i < N2; i++) { const pt = (i2, z) => { const a = -i2 / N2 * 6.283, j = .82 + .36 * hash((i2 % N2) * 7 + k * 31 + z * 3), rr = r * rings2[z][0] * j; return [x + Math.cos(a) * rr * 1.25, g + r * rings2[z][1] * (z ? j : 1), -(y + Math.sin(a) * rr)]; }; const s2 = cc.clone().multiplyScalar(.9 + .16 * hash(i + k * 5 + q)); G.tri(pt(i + 1, q), pt(i, q), pt(i, q + 1), s2); if (q < 2) G.tri(pt(i + 1, q), pt(i, q + 1), pt(i + 1, q + 1), s2); } });
  if (G.p.length) { const m = new THREE.Mesh(G.build(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; scene.add(m); }
  if (boxG.length) instanced(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), new THREE.MeshLambertMaterial({ color: 0xffffff }), boxG, it => M4.compose(V3.set(it[0], it[1], -it[2]), Q4.setFromAxisAngle(Y_UP, it[3]), S3.set(it[4], it[5], it[6])), it => it[7]);
  if (diggers.length) { const Y = () => C0('#e6a92e'), K = () => C0('#2b2e31'), B2 = (w, h, d, x, y, z, rx = 0) => new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z);
    instanced(merged([[B2(.6, .85, 3.6, -1.05, .43, 0), K], [B2(.6, .85, 3.6, 1.05, .43, 0), K], [B2(2.3, .3, 2.2, 0, .95, 0), K], [B2(2.5, 1.1, 2.7, 0, 1.65, -.5), Y], [B2(1, 1.5, 1.4, -.7, 2.15, .75), Y], [B2(.9, .8, .04, -.7, 2.45, 1.47), () => C0('#5d7482')], [B2(.04, .8, 1.1, -1.22, 2.45, .75), () => C0('#5d7482')], [B2(.4, .5, 3.6, .3, 3.1, 2.1, -.62), Y], [B2(.34, .42, 2.7, .3, 3.2, 4.3, .95), Y], [B2(.95, .75, .8, .3, 1.75, 5), K]]), new THREE.MeshLambertMaterial({ vertexColors: true }), diggers, it => M4.compose(V3.set(it[0], hAt(it[0], it[1]), -it[1]), Q4.setFromAxisAngle(Y_UP, it[2]), S3.set(1, 1, 1))); diggers.forEach(q => { for (const [a, b2, c, d2] of [[-2, -2, 2, -2], [2, -2, 2, 2], [2, 2, -2, 2], [-2, 2, -2, -2]]) edges.push([q[0] + a, q[1] + b2, q[0] + c, q[1] + d2]); }); }
}
// ---------- corner towers on jugend houses (Kungsklippan 7-9): an orange shaft, a black lantern with arched windows and a dark cupola
for (const job of ctwJobs) {
  const o = job.outer, b = job.b; let best = o[0], bv = -1e9; for (const p of o) { const v = -p[0] + p[1]; if (v > bv) { bv = v; best = p; } }
  let cx = 0, cy = 0; o.forEach(p => { cx += p[0]; cy += p[1]; }); cx /= o.length; cy /= o.length;
  const dx = cx - best[0], dy = cy - best[1], dl = Math.hypot(dx, dy) || 1, tx = best[0] + dx / dl * 3.2, ty = best[1] + dy / dl * 3.2;
  const base = hAt(tx, ty), top = b.h + (b.rr || 0), g = new THREE.Group(); g.position.set(tx, base, -ty); scene.add(g);
  const add = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const wallM = new THREE.MeshLambertMaterial({ color: col(b.c || '#e9a46f') }), dark = new THREE.MeshLambertMaterial({ color: col('#2e3236'), flatShading: true });
  add(new THREE.BoxGeometry(5, top + 2.5, 5), wallM, (top + 2.5) / 2);
  add(new THREE.BoxGeometry(5.4, .35, 5.4), new THREE.MeshLambertMaterial({ color: col('#f2ede2') }), top + 2.7);
  const winT = tex(x => { x.fillStyle = '#2e3236'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#f4f1e8'; x.beginPath(); x.moveTo(20, 56); x.lineTo(20, 26); x.arc(32, 26, 12, Math.PI, 0); x.lineTo(44, 56); x.fill(); x.fillStyle = '#41505a'; x.beginPath(); x.moveTo(23, 53); x.lineTo(23, 27); x.arc(32, 27, 9, Math.PI, 0); x.lineTo(41, 53); x.fill(); });
  winT.wrapS = winT.wrapT = THREE.ClampToEdgeWrapping;
  add(new THREE.CylinderGeometry(2.1, 2.3, 3.2, 8, 1).rotateY(Math.PI / 8), [new THREE.MeshLambertMaterial({ map: winT }), dark, dark], top + 4.5);
  add(new THREE.CylinderGeometry(2.6, 2.6, .3, 8).rotateY(Math.PI / 8), dark, top + 6.2);
  add(new THREE.LatheGeometry([[2.4, 0], [2.3, .8], [1.7, 1.6], [.8, 2.2], [.3, 2.6], [.15, 3.0]].map(p => new THREE.Vector2(p[0], p[1])), 8).rotateY(Math.PI / 8), dark, top + 6.35);
  add(new THREE.SphereGeometry(.22, 8, 6), dark, top + 9.5);
}
const streetTrees = [], SPRUCE_M = TREES.needleMaterial(), SPRUCE_W = new THREE.MeshLambertMaterial({ color: 0x4a3828 });
{
  const T = P(D.trees).concat(D.xtrees || []), VARIANTS = { lind: 2, lonn: 1, ek: 1, oxel: 1, kastanj: 1, pil: 1, korsbar: 1, al: 1, bjork: 2 }, kinds = { gran: [] }; for (const k in VARIANTS) kinds[k] = [];
  const shoreG = new Map(); shore.forEach((a, i) => { const b = shore[(i + 1) % shore.length]; gridAdd(shoreG, a[0], a[1], b[0], b[1], [a, b]); });
  const shoreDist = (x, y) => near(shoreG, x, y).reduce((m, [a, b]) => { const ex = b[0] - a[0], ey = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1))); return Math.min(m, Math.hypot(x - a[0] - ex * t, y - a[1] - ey * t)); }, 99);
  const mix = (v, list) => { for (let j = 0; j < list.length; j += 2) if ((v -= list[j + 1]) < 0) return list[j]; return list[0]; };
  // which species: by place (along a street, by the water, park, yard) and by the laser-scanned size
  const speciesOf = (x, y, i, park, nr) => {
    const h = D.tsz && i * 2 < D.tsz.length ? D.tsz[i * 2] / 10 : 10, r = D.tsz && i * 2 < D.tsz.length ? D.tsz[i * 2 + 1] / 10 : 5, v = rng(i, 9), kerb = nr ? nr.d - nr.w / 2 : 99, sd = shoreDist(x, y), small = h < 7.5 || r < 3.6, pil = r >= 5.5 && r >= h * .42 ? 'pil' : 'bjork'; // a willow needs a wide crown, or it turns into a green pillar
    if (kerb > 5 && ((park && park[5].n === 'Norr Mälarstrand') || (sd < 30 && x > 500 && x < 1900 && y < -500))) return small ? mix(v, ['bjork', .6, 'al', .4]) : mix(v, sd < 25 ? ['lind', .52, pil, .2, 'bjork', .2, 'lonn', .08] : ['lind', .68, 'bjork', .2, 'lonn', .12]); // the strip along Norr Mälarstrand: big limes, willows, birches
    if (sd < 14 && kerb > 6) return mix(v, ['al', .36, 'bjork', .34, pil, .16, 'lind', .14]);
    if (kerb < 9) { // a street has one species all along it
      const q = hash([...String(nr.r.n || Math.round(nr.cx / 200) + ',' + Math.round(nr.cy / 200))].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7)), k = mix(q, ['lind', .62, 'oxel', .28, 'lonn', .06, 'kastanj', .04]);
      return h < 6.5 ? 'oxel' : k === 'oxel' && h > 15 ? 'lind' : k;
    }
    if (small) return mix(v, park ? ['oxel', .3, 'korsbar', .3, 'bjork', .25, 'lonn', .15] : ['oxel', .42, 'korsbar', .2, 'bjork', .25, 'lonn', .13]);
    if (!park) return mix(v, ['lind', .34, 'lonn', .24, 'bjork', .24, 'oxel', .12, 'ek', .06]);
    const patch = rng(i, 12) < .45 ? hash(Math.floor(x / 35) * 7349 + Math.floor(y / 35)) : v, k = mix(patch, ['lind', .28, 'lonn', .2, 'bjork', .18, 'ek', .16, 'kastanj', .09, 'al', .03, 'korsbar', .02, 'gran', .04]); // parks are mixed, in small stands of a kind
    return k === 'gran' && kerb < 14 ? 'lind' : k;
  };
  T.forEach((t, i) => {
    const k = (D.pil || []).some(q => Math.hypot(q[0] - t[0], q[1] - t[1]) < .3) ? 'pil' : speciesOf(t[0], t[1], i, inPark(t[0], t[1]), nearestRoad(t[0], t[1], [0]));
    kinds[k].push([t[0], t[1], i, k]);
    if (k !== 'gran') { const nr = nearestRoad(t[0], t[1], [0]); if ((nr && nr.d - nr.w / 2 < 9) || (t[0] > 900 && t[1] < -560)) streetTrees.push([t[0], t[1], i]); }
    const e = [t[0] - .25, t[1], t[0] + .25, t[1]]; e.tree = 1; edges.push(e); gridAdd(grid, e[0], e[1], e[2], e[3], e);
  });
  // real size from the laser scan when we have it: height and crown radius of each tree
  const dims = g => { g.computeBoundingBox(); const b = g.boundingBox; return [b.max.y, Math.max(b.max.x, -b.min.x, b.max.z, -b.min.z)]; };
  const GROW = {}, DIM = { gran: dims(TREE_GEO.gran) }; for (const k in VARIANTS) { GROW[k] = Array.from({ length: VARIANTS[k] }, (_, q) => TREES.grow(k, q + 1)); CROWN[k] = GROW[k][0].leaf; DIM[k] = dims(CROWN[k]); }
  const scaleOf = (k, i) => {
    if (D.tsz && i * 2 < D.tsz.length) { const h = D.tsz[i * 2] / 10, r = D.tsz[i * 2 + 1] / 10, sv = Math.max(.45, Math.min(3.2, h / DIM[k][0])), sh = Math.max(sv * .55, Math.min(sv * 1.45, r / DIM[k][1])); return [sh, sv]; }
    const s = .8 + rng(i, 1) * .5; return [s, s * (.9 + rng(i, 4) * .25)];
  };
  const placeW = thin => (t) => { // thin < 1: trunks and bare branches widen less than the crown, so big trees don't get fat trunks
    const i = t[2], k = t[3] || 'lind', [sh0, sv] = scaleOf(k, i), sh = thin < 1 ? Math.min(sh0, 1 + (Math.min(sh0, sv) - 1) * thin) : sh0;
    M4.compose(V3.set(t[0], hAt(t[0], t[1]) - .1, -t[1]), Q4.setFromAxisAngle(Y_UP, rng(i, 2) * 6.28), S3.set(sh * (.92 + rng(i, 3) * .16), sv, sh * (.92 + rng(i, 5) * .16)));
  };
  const place = placeW(1);
  const SPR = TREES.spruce(), sprPlace = t => { const i = t[2], [sh, sv] = scaleOf('gran', i); M4.compose(V3.set(t[0], hAt(t[0], t[1]) - .1, -t[1]), Q4.setFromAxisAngle(Y_UP, rng(i, 2) * 6.28), S3.set(sh, sv, sh)); }; tiled(SPR.leaf, SPRUCE_M, kinds.gran, sprPlace, t => TINT.setRGB(.9 + rng(t[2], 6) * .2, .9 + rng(t[2], 7) * .2, .9 + rng(t[2], 8) * .15)); tiled(SPR.wood, SPRUCE_W, kinds.gran, sprPlace);
  const trunkMat = addSnow(fade(new THREE.MeshLambertMaterial({ vertexColors: true })));
  const fadeC = m => { const a = m.onBeforeCompile, k = m.customProgramCacheKey(); fade(m); const b = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { a && a.call(m, sh, r); b.call(m, sh, r); }; m.customProgramCacheKey = () => k + 'F'; return m; };
  // one instanced mesh per variant and level of detail for the whole island (the culling picks the instances in view), so more species don't mean more draw calls
  const oneRef = (geo, mat, items, place, colour, r) => { const m = new THREE.InstancedMesh(geo, mat, items.length); items.forEach((t, j) => { place(t); m.setMatrixAt(j, M4); m.setColorAt(j, colour(t)); }); m.castShadow = false; m.receiveShadow = true; m.userData.r = r; m.computeBoundingSphere(); scene.add(m); return { at: items.map((t, j) => ({ m, j })), meshes: [m] }; };
  const green = t => col(TREES.crownColour(t[3], 'sommar', rng(t[2], 11))), leaves = {};
  treeSets.far = [];
  for (const k in VARIANTS) { const bark = fade(TREES.barkMaterial(k)); leaves[k] = [fadeC(TREES.leafMaterial(false, k)), TREES.leafMaterial(true, k)];
    GROW[k].forEach((g, q) => { const L = kinds[k].filter((t, i) => i % GROW[k].length === q); if (!L.length) return;
      oneRef(g.wood, bark, L, place, () => col('#ffffff'), [0, 125]).meshes[0].castShadow = true;
      const a = oneRef(g.leaf, leaves[k][0], L, place, green, [0, 55]), b = oneRef(g.far, leaves[k][1], L, place, green, [55, 125]);
      treeSets.far.push({ k, q, L, place });
      treeSets.crowns.push({ k, ref: a, list: L }, { k, ref: b, list: L }); });
    treeSets.items[k] = kinds[k]; }
  treeSets.crowns.forEach(c => c.ref.meshes.forEach(m => m.castShadow = true));
  { // from 125 m trees are flat pictures of themselves
    const leafF = leaves.lind[1], t0 = performance.now(); while (!(leafF.map.image && leafF.map.image.width) && performance.now() - t0 < 8000) await new Promise(r => setTimeout(r, 30));
    // two atlases: far.js picks its far-away trees from the first by index (0-2 broadleaf, 3-4 birch), the other species go in the second
    const barks = { lind: TREES.barkMaterial('lind'), bjork: TREES.barkMaterial('bjork') }, FIRST = ['lind0', 'lind1', 'lonn0'];
    const A = { lind: [...GROW.lind, GROW.lonn[0]], bjork: GROW.bjork }, rest = ['ek', 'oxel', 'kastanj', 'pil', 'korsbar', 'al'], B = { lind: rest.map(k => GROW[k][0]), bjork: [] };
    const SA = window.__stands = FAR.stands(renderer, A, leaves.lind[0], barks), SB = FAR.stands(renderer, B, leaves.lind[0], barks);
    treeSets.stand = [];
    for (const f of treeSets.far) { const alt = rest.indexOf(f.k), ST = alt < 0 ? SA : SB, v = alt >= 0 ? alt : f.k === 'bjork' ? 3 + f.q : FIRST.indexOf(f.k + f.q);
      treeSets.stand.push({ k: f.k, ref: oneRef(ST.geo(v), ST.mat, f.L, f.place, green, [125, 3000]), list: f.L }); }
  }
}
await farData.then(J => { if (!J) return; for (const d of DK.D) { if (!d.k || d.t === 'pont' || d.t === 'tunnel') continue; const n = d.p.length; for (const e of [0, 1]) { const a = d.p[e ? n - 1 : 0], b = d.p[e ? n - 2 : 1], l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, ux = (a[0] - b[0]) / l, uy = (a[1] - b[1]) / l; if (pip(shore, a[0] + ux * 6, a[1] + uy * 6)) continue; // the street over there starts level with the bridge
    for (const r of J.road) if (!r[0]) for (let i = 2; i < r.length; i += 3) { const x = r[i] - a[0], y = r[i + 1] - a[1], t = x * ux + y * uy, o = Math.abs(-x * uy + y * ux); if (t < -6 || t > 34 || o > d.w / 2 + 2 || Math.abs(r[i + 2] - a[2]) > 3.4) continue; const k = Math.max(0, Math.min(1, t / 34)); r[i + 2] += (a[2] - .3 - r[i + 2]) * (1 - k * k); } } } window.__farRoads = J.road; });
const FARC = await farData.then(J => J && FAR.build(J, scene, window.__stands));
{ // street lamps: mapped poles and bent masts, plus Stockholm's wire-hung lamps over narrow streets
  const poles = [], masts = [], hung = [], wires = [];
  const realLamps = (D.lamps || []).some(l => l[2] === 2); // the city's lighting register, with the wire-hung lamps in it
  const wallsAcross = (x, y, dx, dy, w0) => { let wl = 0, wr = 0; for (let k = w0; k < 18; k += 1) { if (!wl && inBuildingQ(x - dy * k, y + dx * k)) wl = k; if (!wr && inBuildingQ(x + dy * k, y - dx * k)) wr = k; } return [wl, wr]; };
  for (const [x, y, t] of D.lamps || []) {
    const nr = nearestRoad(x, y, [0]); const a = nr ? ang(nr.cx - x, nr.cy - y) : 0;
    if (t === 2 && nr) {
      const l = Math.hypot(nr.ex, nr.ey) || 1, dx = nr.ex / l, dy = nr.ey / l, [wl, wr] = wallsAcross(x, y, dx, dy, 2);
      if (wl && wr) { hung.push([x, y, ang(dx, dy)]); wires.push([x - dy * wl, y + dx * wl, x + dy * wr, y - dx * wr]); continue; }
      // no walls to hang from: a mast at the nearer kerb
      const s = (x - nr.cx) * -dy + (y - nr.cy) * dx >= 0 ? 1 : -1; let kx = nr.cx - dy * s * (nr.w / 2 + .6), ky = nr.cy + dx * s * (nr.w / 2 + .6);
      let ok = !asphAt(kx, ky); for (let q = .5; q < 14 && !ok; q += .5) for (const v of [q, -q - nr.w - 1.2]) { const X = kx - dy * s * v, Y = ky + dx * s * v; if (!asphAt(X, Y)) { kx = X - dy * s * Math.sign(v) * .4; ky = Y + dx * s * Math.sign(v) * .4; ok = true; break; } }
      if (ok && !inBuildingQ(kx, ky) && !masts.some(m => Math.hypot(m[0] - kx, m[1] - ky) < 9)) masts.push([kx, ky, ang(nr.cx - kx, nr.cy - ky)]); continue;
    }
    (t ? masts : poles).push([x, y, a]);
  }
  const lgrid = new Map(); for (const l of D.lamps || []) gridAdd(lgrid, l[0], l[1], l[0], l[1], l);
  if (!realLamps) for (const r of D.roads) if (r.k === 0 && r.car && !r.sv && r.w <= 15) {
    const p = P(r.p); let acc = 12;
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i], b = p[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < .5) continue; const dx = (b[0] - a[0]) / len, dy = (b[1] - a[1]) / len;
      while (acc < len) {
        const x = a[0] + dx * acc, y = a[1] + dy * acc;
        if (!near(lgrid, x, y).some(l => Math.hypot(l[0] - x, l[1] - y) < 25)) {
          // walls on both sides close enough to hang a wire
          let wl = 0, wr = 0;
          for (let k = r.w / 2 + 1; k < 16; k += 1) { if (!wl && inBuildingQ(x - dy * k, y + dx * k)) wl = k; if (!wr && inBuildingQ(x + dy * k, y - dx * k)) wr = k; }
          if (wl && wr) { hung.push([x, y, ang(dx, dy)]); wires.push([x - dy * wl, y + dx * wl, x + dy * wr, y - dx * wr]); }
        }
        acc += 30;
      }
      acc -= len;
    }
  }
  const dark = new THREE.MeshLambertMaterial({ color: 0x2f363c }), bulbM = new THREE.MeshBasicMaterial({ color: 0xfff3cf });
  const placeA = l => M4.compose(V3.set(l[0], hAt(l[0], l[1]), -l[1]), Q4.setFromAxisAngle(Y_UP, l[2]), S3.set(1, 1, 1));
  tiled(merged([[new THREE.CylinderGeometry(.06, .1, 4.4, 6).translate(0, 2.2, 0), () => col('#2f363c')], [new THREE.CylinderGeometry(.22, .14, .5, 6).translate(0, 4.6, 0), () => col('#2f363c')], [new THREE.ConeGeometry(.3, .25, 6).translate(0, 4.98, 0), () => col('#2f363c')]]), new THREE.MeshLambertMaterial({ vertexColors: true }), poles, placeA);
  tiled(new THREE.SphereGeometry(.16, 8, 6).translate(0, 4.62, 0), bulbM, poles, placeA, null, { cast: false });
  tiled(merged([[new THREE.CylinderGeometry(.07, .11, 7.5, 6).translate(0, 3.75, 0), () => col('#5b636a')], [new THREE.TorusGeometry(.9, .05, 5, 10, Math.PI / 2).rotateY(Math.PI / 2).translate(0, 7.5, .9), () => col('#5b636a')], [new THREE.BoxGeometry(.32, .14, .7).translate(0, 8.3, 1.4), () => col('#5b636a')]]), new THREE.MeshLambertMaterial({ vertexColors: true }), masts, placeA);
  tiled(new THREE.BoxGeometry(.26, .05, .55).translate(0, 8.22, 1.4), bulbM, masts, placeA, null, { cast: false });
  { // lamp posts along the bridges
    const L = DKD.lamps.filter(l => Math.hypot(l[0] - 300, l[1]) < 2400), put = (geo, mat, cast) => { const m = new THREE.InstancedMesh(geo, mat, L.length); L.forEach((l, k) => m.setMatrixAt(k, M4.compose(V3.set(l[0], l[2] + .1, -l[1]), Q4.setFromAxisAngle(Y_UP, l[3]), S3.set(1, 1, 1)))); m.castShadow = cast; m.frustumCulled = false; scene.add(m); };
    if (L.length) { put(merged([[new THREE.CylinderGeometry(.07, .11, 7.5, 6).translate(0, 3.75, 0), () => col('#39433f')], [new THREE.TorusGeometry(.9, .05, 5, 10, Math.PI / 2).rotateY(Math.PI / 2).translate(0, 7.5, .9), () => col('#39433f')], [new THREE.BoxGeometry(.32, .14, .7).translate(0, 8.3, 1.4), () => col('#39433f')]]), new THREE.MeshLambertMaterial({ vertexColors: true }), true); put(new THREE.BoxGeometry(.26, .05, .55).translate(0, 8.22, 1.4), bulbM, false); } }
  tiled(merged([[new THREE.ConeGeometry(.45, .32, 8).translate(0, 7.25, 0), () => col('#2f363c')], [new THREE.CylinderGeometry(.03, .03, .4, 4).translate(0, 7.55, 0), () => col('#2f363c')]]), new THREE.MeshLambertMaterial({ vertexColors: true }), hung, placeA);
  tiled(new THREE.SphereGeometry(.2, 8, 6).translate(0, 7.05, 0), bulbM, hung, placeA, null, { cast: false });
  const wg = []; for (const [x1, y1, x2, y2] of wires) { const h1 = hAt(x1, y1) + 7.9, h2 = hAt(x2, y2) + 7.9, mx = (x1 + x2) / 2, my = (y1 + y2) / 2, hm = hAt(mx, my) + 7.7; wg.push(x1, h1, -y1, mx, hm, -my, mx, hm, -my, x2, h2, -y2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(wg, 3));
  scene.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x3a3f44 })));
}
{ // benches: classic green slatted park benches, facing the nearest path
  const parts = [];
  for (let k = 0; k < 3; k++) parts.push([new THREE.BoxGeometry(1.7, .05, .12).translate(0, .45, -.14 + k * .15), () => col('#3f6e4f')]);
  for (let k = 0; k < 2; k++) parts.push([new THREE.BoxGeometry(1.7, .1, .04).rotateX(-.15).translate(0, .66 + k * .17, -.27 - k * .025), () => col('#3f6e4f')]);
  for (const sx of [-.72, .72]) { parts.push([new THREE.BoxGeometry(.06, .45, .06).translate(sx, .22, .12), () => col('#2b2f33')]); parts.push([new THREE.BoxGeometry(.06, .85, .06).rotateX(-.15).translate(sx, .42, -.22), () => col('#2b2f33')]); parts.push([new THREE.BoxGeometry(.06, .05, .45).translate(sx, .62, -.02), () => col('#2b2f33')]); }
  const benchGeo = merged(parts);
  const B = [];
  D.benches.forEach((b, i) => {
    let x = b[0] / 10, y = b[1] / 10, ang;
    const nr = nearestRoad(x, y, [1, 2]) || nearestRoad(x, y);
    if (nr && nr.d < 12) {
      const clear = nr.w / 2 + .75;
      if (nr.d < clear) { // sitting on the path: move it to the edge
        let nx = x - nr.cx, ny = y - nr.cy, l = Math.hypot(nx, ny);
        if (l < .05) { const el = Math.hypot(nr.ex, nr.ey) || 1; nx = -nr.ey / el; ny = nr.ex / el; l = 1; }
        x = nr.cx + nx / l * clear; y = nr.cy + ny / l * clear;
      }
      const fx = nr.cx - x, fy = nr.cy - y; ang = Math.atan2(fx, -fy);
    } else if (b[2] >= 0) { const d = b[2] * Math.PI / 180; ang = Math.atan2(Math.sin(d), -Math.cos(d)); }
    else ang = hash(i * 5) * 6.28;
    B.push([x, y, ang]);
  });
  tiled(benchGeo, new THREE.MeshLambertMaterial({ vertexColors: true }), B, b => M4.compose(V3.set(b[0], hAt(b[0], b[1]), -b[1]), Q4.setFromAxisAngle(Y_UP, b[2]), S3.set(1, 1, 1)));
}
{ // forecourt canopies (Preem on Norr Mälarstrand): slab on columns, pumps underneath, a price sign
  const G = new Geo(false), white = col('#f3f2ee'), band = col('#2f8f4e'), under = col('#d9d8d2'), pumps = [], cols = [];
  for (const c of D.canopies || []) {
    const ring = ccw(P(c.p)), gy = Math.min(...ring.map(q => hAt(q[0], q[1]))), top = gy + c.h, bot = top - .7;
    const tris = THREE.ShapeUtils.triangulateShape(ring.map(q => new THREE.Vector2(q[0], q[1])), []);
    for (const t of tris) { const a = ring[t[0]], b = ring[t[1]], d = ring[t[2]]; G.tri([a[0], top, -a[1]], [b[0], top, -b[1]], [d[0], top, -d[1]], white); G.tri([a[0], bot, -a[1]], [d[0], bot, -d[1]], [b[0], bot, -b[1]], under); }
    for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; G.tri([a[0], top, -a[1]], [a[0], bot, -a[1]], [b[0], bot, -b[1]], band); G.tri([a[0], top, -a[1]], [b[0], bot, -b[1]], [b[0], top, -b[1]], band); }
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; ring.forEach(q => { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); });
    const lx = x1 - x0 > y1 - y0, n = Math.max(1, Math.round((lx ? x1 - x0 : y1 - y0) / 8));
    for (let k = 0; k < n; k++) { const f = (k + .5) / n, x = lx ? x0 + (x1 - x0) * f : (x0 + x1) / 2, y = lx ? (y0 + y1) / 2 : y0 + (y1 - y0) * f;
      if (!pip(ring, x, y)) continue; cols.push([x, y, gy, c.h - .7]); pumps.push([x + (lx ? 0 : 0), y, gy, lx ? 0 : Math.PI / 2]); }
  }
  if (G.p.length) {
    const m = new THREE.Mesh(G.build(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; scene.add(m);
    const lam = new THREE.MeshLambertMaterial({ vertexColors: true });
    instanced(new THREE.BoxGeometry(.35, 1, .35).translate(0, .5, 0), new THREE.MeshLambertMaterial({ color: col('#e9e8e3') }), cols, q => M4.compose(V3.set(q[0], q[2], -q[1]), Q4.identity(), S3.set(1, q[3], 1)));
    const pumpGeo = merged([[new THREE.BoxGeometry(2.6, .2, .9).translate(0, .1, 0), () => col('#c9c7bf')], [new THREE.BoxGeometry(.7, 1.7, .5).translate(-.75, 1.05, 0), () => col('#f4f3ef')], [new THREE.BoxGeometry(.72, .35, .52).translate(-.75, 1.75, 0), () => col('#2f8f4e')], [new THREE.BoxGeometry(.7, 1.7, .5).translate(.75, 1.05, 0), () => col('#f4f3ef')], [new THREE.BoxGeometry(.72, .35, .52).translate(.75, 1.75, 0), () => col('#2f8f4e')]]);
    instanced(pumpGeo, lam, pumps, q => M4.compose(V3.set(q[0], q[2], -q[1]), Q4.setFromAxisAngle(Y_UP, q[3]), S3.set(1, 1, 1)));
    pumps.forEach(q => addBox(q[0], q[1], q[3] + Math.PI / 2, .5, 1.35)); cols.forEach(q => addBox(q[0], q[1], 0, .25, .25));
  }
}
{ // gravestones in the churchyard: three shapes, rows facing south
  const st = c => () => col(c);
  const shapes = [
    merged([[new THREE.BoxGeometry(.55, .6, .12).translate(0, .3, 0), st('#9a978f')], [new THREE.CylinderGeometry(.275, .275, .12, 10, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).translate(0, .6, 0), st('#9a978f')]]),
    merged([[new THREE.BoxGeometry(.5, .9, .14).translate(0, .45, 0), st('#6f6d68')], [new THREE.BoxGeometry(.62, .1, .22).translate(0, .05, 0), st('#6f6d68')]]),
    merged([[new THREE.BoxGeometry(.1, 1, .1).translate(0, .5, 0), st('#3d3b38')], [new THREE.BoxGeometry(.5, .1, .1).translate(0, .72, 0), st('#3d3b38')]]),
  ];
  const G = D.graves || [], mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  shapes.forEach((geo, k) => tiled(geo, mat, G.filter(g => g[2] === k), g => M4.compose(V3.set(g[0], hAt(g[0], g[1]), -g[1]), Q4.setFromAxisAngle(Y_UP, hash(g[0] * 7 + g[1]) * .2 - .1), S3.set(1, 1, 1))));
  G.forEach(g => addBox(g[0], g[1], 0, .12, .32));
}
{ // parks: hedges along busy streets, flower beds and bushes
  const hedges = [], beds = [], flowers = [], bushes = [];
  const T = P(D.trees), tgrid = new Map(); T.forEach(t => gridAdd(tgrid, t[0], t[1], t[0], t[1], t));
  const clearOf = (x, y, r) => !near(tgrid, x, y).some(t => Math.hypot(t[0] - x, t[1] - y) < r);
  const FLW = ['#e35d6a', '#f2c14e', '#f7f3ea', '#b07cc6', '#f08a4b', '#e889b5'].map(col);
  D.areas.forEach((a, ai) => {
    if (a.c !== 'park') return;
    const r = P(a.p), A = Math.abs(area2(r)), sgn = area2(r) > 0 ? 1 : -1;
    const per = r.reduce((t, p, i) => t + Math.hypot(r[(i + 1) % r.length][0] - p[0], r[(i + 1) % r.length][1] - p[1]), 0);
    if (A / per > 6 && A > 600 && !a.hp) for (let i = 0; i < r.length; i++) {
      const p0 = r[i], p1 = r[(i + 1) % r.length], len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); if (len < 3) continue;
      const nx = -(p1[1] - p0[1]) / len * sgn, ny = (p1[0] - p0[0]) / len * sgn; // inward normal
      const n = Math.floor(len / 3.5);
      for (let k = 0; k < n; k++) {
        const t = (k + .5) / n, x = p0[0] + (p1[0] - p0[0]) * t + nx * 1.1, y = p0[1] + (p1[1] - p0[1]) * t + ny * 1.1;
        const car = nearestRoad(x, y, [0]), ped = nearestRoad(x, y, [1, 2]);
        if (!car || car.d - car.w / 2 > 6) continue;
        if (ped && ped.d - ped.w / 2 < 2.2) continue;
        if (!clearOf(x, y, 1.2) || near(bgrid, x, y).some(q => x >= q[0] - 1 && x <= q[2] + 1 && y >= q[1] - 1 && y <= q[3] + 1 && pip(q[4], x, y))) continue;
        if (hedges.some(h => Math.abs(h[0] - x) < 2.6 && Math.abs(h[1] - y) < 2.6)) continue;
        hedges.push([x, y, Math.atan2(p1[0] - p0[0], -(p1[1] - p0[1])) + Math.PI / 2, len / n + .15, ai]);
      }
    }
    if (A > 1500 && !a.hp) {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; r.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
      let want = Math.min(4, Math.floor(A / 3500) + 1), tries = 0;
      while (want > 0 && tries++ < 60) {
        const x = x0 + hash(ai * 977 + tries) * (x1 - x0), y = y0 + hash(ai * 613 + tries * 7) * (y1 - y0), rad = 1.8 + hash(ai + tries * 3) * 1.6;
        if (!pip(r, x, y) || !clearOf(x, y, rad + 2.5)) continue;
        const nr = nearestRoad(x, y); if (nr && nr.d - nr.w / 2 < rad + 1.5) continue;
        if (beds.some(b => Math.hypot(b[0] - x, b[1] - y) < 20)) continue;
        beds.push([x, y, rad]); want--;
        const pal = [FLW[Math.floor(hash(ai * 3 + tries) * 6)], FLW[Math.floor(hash(ai * 5 + tries) * 6)]];
        for (let ring = 0; ring * .45 < rad - .3; ring++) { const rr = ring * .45, m = Math.max(1, Math.round(rr * 2 * Math.PI / .42)); for (let j = 0; j < m; j++) { const an = j / m * 6.28 + ring; flowers.push([x + Math.cos(an) * rr, y + Math.sin(an) * rr, pal[ring % 2]]); } }
      }
      for (let k = 0; k < A / 900; k++) {
        const x = x0 + hash(ai * 131 + k) * (x1 - x0), y = y0 + hash(ai * 197 + k * 5) * (y1 - y0);
        if (!pip(r, x, y) || !clearOf(x, y, 2.5)) continue;
        const nr = nearestRoad(x, y); if (nr && nr.d - nr.w / 2 < 1.8) continue;
        bushes.push([x, y, hash(ai + k)]);
      }
    }
  });
  // the churchyard has a tall dark plank fence with pointed tops, not a hedge
  const isYard = h => /kyrkogård|begravning/i.test(D.areas[h[4]].n || '');
  { // no hedge across a way in, up a retaining wall or on top of a parapet
    const wg = new Map(), sd = (x, y, e) => { const ex = e[2] - e[0], ey = e[3] - e[1], t = Math.max(0, Math.min(1, ((x - e[0]) * ex + (y - e[1]) * ey) / (ex * ex + ey * ey || 1))); return Math.hypot(x - e[0] - ex * t, y - e[1] - ey * t); };
    for (const r of D.roads) if ((r.k === 0 || r.k === 1 || r.k === 2) && !r.b) for (let q = 0; q < r.p.length - 2; q += 2) { const a = r.p[q] / 10, b = r.p[q + 1] / 10, c = r.p[q + 2] / 10, d = r.p[q + 3] / 10; gridAdd(wg, a, b, c, d, [a, b, c, d, r.k === 0 ? 1.7 : 1.1]); }
    if (RLS) for (const f of [RLS.m, RLS.r]) for (const q of f || []) for (let k = 0; k < q.length - 2; k += 2) { const a = q[k] / 10, b = q[k + 1] / 10, c = q[k + 2] / 10, d = q[k + 3] / 10; gridAdd(wg, a, b, c, d, [a, b, c, d, .6]); }
    for (let q = hedges.length - 1; q >= 0; q--) { const h = hedges[q], ux = Math.sin(h[2]), uy = -Math.cos(h[2]), ax = Math.cos(h[2]), ay = Math.sin(h[2]); const pts = [-.45, -.22, 0, .22, .45].map(f => [h[0] + ax * f * h[3], h[1] + ay * f * h[3]]);
      if (pts.some(([x, y]) => near(wg, x, y).some(e => sd(x, y, e) < e[4])) || pts.some(([x, y]) => Math.abs(hAt(x + ux * .8, y + uy * .8) - hAt(x - ux * .8, y - uy * .8)) > 1.3)) hedges.splice(q, 1); } }
  const yard = hedges.filter(isYard); for (let i = hedges.length - 1; i >= 0; i--) if (isYard(hedges[i])) hedges.splice(i, 1);
  const RAIL_ST = /^(Bergsgatan|Parmmätargatan)$/, railed = h => { const nr = nearestRoad(h[0], h[1], [0]); return nr && nr.r && RAIL_ST.test(D.names[nr.r.n] || ''); };
  const rails = yard.filter(railed), fences = yard.filter(h => !railed(h));
  for (const h of yard) addBox(h[0], h[1], h[2], .12, h[3] / 2 + .05);
  if (rails.length) {
    const blk = () => col('#232527'), parts = [[new THREE.BoxGeometry(1, .42, .38).translate(0, .21, 0), () => col('#a7a39b')], [new THREE.BoxGeometry(1, .04, .44).translate(0, .43, 0), () => col('#bdb9b1')], [new THREE.BoxGeometry(1, .04, .03).translate(0, .55, 0), blk], [new THREE.BoxGeometry(1, .04, .03).translate(0, 1.38, 0), blk]];
    for (let k = 0; k < 7; k++) { const x = -.5 + (k + .5) / 7; parts.push([new THREE.BoxGeometry(.022, 1.02, .022).translate(x, .95, 0), blk], [new THREE.ConeGeometry(.03, .1, 4).translate(x, 1.5, 0), blk]); }
    tiled(merged(parts), new THREE.MeshLambertMaterial({ vertexColors: true }), rails, h => M4.compose(V3.set(h[0], hAt(h[0], h[1]) - .05, -h[1]), Q4.setFromAxisAngle(Y_UP, h[2]), S3.set(h[3], 1, 1)));
  }
  if (fences.length) {
    const dk = () => col('#2f2b27'), dk2 = () => col('#3a352f'), parts = [];
    for (let k = 0; k < 8; k++) { const x = -.5 + (k + .5) / 8; parts.push([new THREE.BoxGeometry(.11, 1.55, .04).translate(x, .85, 0), dk], [new THREE.ConeGeometry(.078, .14, 4).rotateY(Math.PI / 4).scale(1, 1, .5).translate(x, 1.69, 0), dk]); }
    parts.push([new THREE.BoxGeometry(1, .07, .05).translate(0, .45, -.04), dk2], [new THREE.BoxGeometry(1, .07, .05).translate(0, 1.3, -.04), dk2], [new THREE.BoxGeometry(1, .12, .14).translate(0, .06, 0), () => col('#d8d4cc')]);
    tiled(merged(parts), new THREE.MeshLambertMaterial({ vertexColors: true }), fences, h => M4.compose(V3.set(h[0], hAt(h[0], h[1]) - .05, -h[1]), Q4.setFromAxisAngle(Y_UP, h[2]), S3.set(h[3], 1, 1)));
  }
  for (const h of hedges) addBox(h[0], h[1], h[2], .5, h[3] / 2 + .05);
  // granite retaining walls with a capstone, and stairs up them (Kungsklippan, from Street View)
  if ((D.walls || []).length) {
    const capC = () => col('#aaa69e'), stepC = () => col('#9d9991'), parts = [];
    for (const w of D.walls) {
      const p = P(w.p.map(v => v * 10));
      for (let i = 0; i < p.length - 1; i++) {
        const a = p[i], b = p[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
        const nx = -(b[1] - a[1]) / len * w.hs, ny = (b[0] - a[0]) / len * w.hs, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
        const hi = Math.max(hAt(a[0] + nx * 3, a[1] + ny * 3), hAt(b[0] + nx * 3, b[1] + ny * 3), hAt(mx + nx * 3, my + ny * 3)), lo = Math.min(hAt(a[0] - nx * 3, a[1] - ny * 3), hAt(b[0] - nx * 3, b[1] - ny * 3), hAt(mx - nx * 3, my - ny * 3));
        const top = w.top != null ? w.top : Math.max(hi + (w.par || .3), lo + Math.min(1.4, w.dh || 1.4)), base = Math.min(lo, hi) - .8, H = top - base, th = w.th || .6, ox = nx * (th - .6) / 2, oy = ny * (th - .6) / 2;
        parts.push([new THREE.BoxGeometry(len + .5, H, th - .04).translate(0, H / 2, 0).rotateY(ang).translate(mx + ox, base, -(my + oy)), () => col('#6e6a64')]); // mortar behind the blocks
        const nb = Math.max(1, Math.round((len + .5) / 1.25)), nc = Math.max(1, Math.round(H / .62)), bw = (len + .5) / nb, bh = H / nc;
        for (let ci = 0; ci < nc; ci++) for (let bi = 0; bi < nb + (ci % 2); bi++) { // rough granite blocks in courses, every other course shifted half a block
          const u0 = Math.max(0, bi * bw - (ci % 2) * bw / 2), u1 = Math.min(len + .5, (bi + 1) * bw - (ci % 2) * bw / 2); if (u1 - u0 < .2) continue;
          const hv = hash(i * 977 + ci * 131 + bi * 17 + w.p[0]), sh = .82 + hv * .3, cc = col('#908b84').multiplyScalar(sh), uc = (u0 + u1) / 2 - (len + .5) / 2;
          parts.push([new THREE.BoxGeometry(u1 - u0 - .05, bh - .05, th + hv * .06).translate(uc, ci * bh + bh / 2, 0).rotateY(ang).translate(mx + ox, base, -(my + oy)), () => cc]); }
        parts.push([new THREE.BoxGeometry(len + .6, .14, th + .18).translate(0, H + .07, 0).rotateY(ang).translate(mx + ox, base, -(my + oy)), capC]);
        addBox(mx + ox, my + oy, ang, Math.max(.35, th / 2 - .1), len / 2 + .2);
      }
      for (const s of w.st || []) { // a flight of steps rising along heading s[2] from (s[0], s[1])
        const dx = Math.cos(s[2]), dy = Math.sin(s[2]), lo = hAt(s[0], s[1]), hi = Math.max(lo + .6, hAt(s[0] + dx * s[3], s[1] + dy * s[3]) + .3), n = Math.max(4, Math.min(18, Math.round((hi - lo) / .17))), run = s[3] / n;
        for (let k = 0; k < n; k++) { const t = (k + .5) * run, x = s[0] + dx * t, y = s[1] + dy * t, h1 = lo + (hi - lo) * (k + 1) / n, b0 = lo - .5;
          parts.push([new THREE.BoxGeometry(run + .02, h1 - b0, s[4]).translate(0, (h1 - b0) / 2, 0).rotateY(s[2]).translate(x, b0, -y), stepC]); }
        for (const sd of [-1, 1]) { const ox = -dy * sd * (s[4] / 2 + .05), oy = dx * sd * (s[4] / 2 + .05); // black handrails
          const p0 = [s[0] + ox, lo + .95, -(s[1] + oy)], p1 = [s[0] + dx * s[3] + ox, hi + .95, -(s[1] + dy * s[3] + oy)], L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
          const m4 = new THREE.Matrix4().lookAt(new THREE.Vector3(...p0), new THREE.Vector3(...p1), new THREE.Vector3(0, 1, 0));
          const gr = new THREE.CylinderGeometry(.03, .03, L, 5).rotateX(Math.PI / 2).applyMatrix4(m4).translate((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2);
          parts.push([gr, () => col('#26282a')]); }
      }
    }
    const m = new THREE.Mesh(merged(parts), new THREE.MeshLambertMaterial({ vertexColors: true })); m.castShadow = m.receiveShadow = true; scene.add(m);
  }
  for (const b of beds) { const n = 10, r = b[2] + .15; for (let i = 0; i < n; i++) { const a0 = i / n * 6.283, a1 = (i + 1) / n * 6.283; const e = [b[0] + Math.cos(a0) * r, b[1] + Math.sin(a0) * r, b[0] + Math.cos(a1) * r, b[1] + Math.sin(a1) * r]; e.tree = 1; edges.push(e); gridAdd(grid, e[0], e[1], e[2], e[3], e); } }
  for (const b of bushes) addBox(b[0], b[1], 0, .7, .7);
  const hedgeP = h => M4.compose(V3.set(h[0], hAt(h[0], h[1]) - .05, -h[1]), Q4.setFromAxisAngle(Y_UP, h[2]), S3.set(h[3] / 3.5, 1, 1)), hedgeM = TREES.leafMaterial(false); hedgeM.color.set('#5f7a3c');
  tiled(new THREE.BoxGeometry(3.5, .92, .78).translate(0, .46, 0), new THREE.MeshLambertMaterial({ color: 0x1c2613 }), hedges, hedgeP);
  tiled(TREES.hedge(3.5), hedgeM, hedges, hedgeP);
  tiled(new THREE.CylinderGeometry(1, 1.06, .32, 20).translate(0, .14, 0), new THREE.MeshLambertMaterial({ color: 0x6a5040 }), beds, b => M4.compose(V3.set(b[0], hAt(b[0], b[1]), -b[1]), Q4.identity(), S3.set(b[2], 1, b[2])), null, { cast: false });
  tiled(new THREE.CylinderGeometry(1.12, 1.12, .2, 20).translate(0, .08, 0), new THREE.MeshLambertMaterial({ color: 0xb9b2a5 }), beds, b => M4.compose(V3.set(b[0], hAt(b[0], b[1]), -b[1]), Q4.identity(), S3.set(b[2], 1, b[2])), null, { cast: false });
  const flP = f => M4.compose(V3.set(f[0], hAt(f[0], f[1]) + .2, -f[1]), Q4.setFromAxisAngle(Y_UP, f[0] * 7 % 6.28), S3.set(1.25, 1.05, 1.25));
  tiled(TREES.flower(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), flowers, flP, f => f[2], { cast: false });
  tiled(TREES.tuft(26, .36, .2, 9).scale(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0x4f6f30, vertexColors: true, side: THREE.DoubleSide }), flowers, flP, null, { cast: false });
  const bushM = TREES.leafMaterial(false); bushM.color.set('#6f8f4a'); tiled(TREES.shrub(), bushM, bushes, b => { const s = .7 + b[2] * .6; M4.compose(V3.set(b[0], hAt(b[0], b[1]) - .05, -b[1]), Q4.setFromAxisAngle(Y_UP, b[2] * 6.28), S3.set(s, s, s)); });
}

{ // lilacs (Kungsklippan's lilac park): multi-stemmed bushes and small tree lilacs; they bloom purple, pale lilac and white in spring
  const L = D.lilacs || []; if (L.length) {
    const brown = grad('#4e3a2c', '#6b5240', 0, 2), gray = (y0, y1) => grad('#b9b9b9', '#ffffff', y0, y1);
    const stems = [], stemsT = [];
    // every stem forks into thinner and thinner twigs, so the bushes look alive in winter too
    const fork = (out, p, d, L, r, lv, seed) => { const e = p.clone().addScaledVector(d, L), g = new THREE.CylinderGeometry(r * .55, r, L, lv > 1 ? 5 : 3, 1).translate(0, L / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y_UP, d)); out.push([g.translate(p.x, p.y, p.z), brown]); if (!lv) return; const n = lv > 1 ? 3 : 3; for (let k = 0; k < n; k++) { const h1 = hash(seed * 31 + k * 7 + lv * 101), h2 = hash(seed * 17 + k * 13 + lv * 57), a = k / n * 6.28 + h1 * 2, t = .3 + h2 * .45, u = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)).cross(d).normalize(), nd = d.clone().applyAxisAngle(u, t); nd.y += .12; nd.normalize(); fork(out, p.clone().addScaledVector(d, L * (k === 0 ? 1 : .55 + h1 * .4)), nd, L * (.55 + h2 * .25), r * .55, lv - 1, seed * 3 + k + 1); } };
    for (let i = 0; i < 6; i++) { const a = i * 1.05, t = .28 + (i % 3) * .08; fork(stems, new THREE.Vector3(0, 0, 0), new THREE.Vector3(Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)), 1.35, .055, 3, i + 2); }
    stemsT.push([new THREE.CylinderGeometry(.11, .16, 2.4, 6).translate(0, 1.2, 0), brown]);
    for (let i = 0; i < 5; i++) { const a = i * 1.26 + .4; fork(stemsT, new THREE.Vector3(0, 2.1, 0), new THREE.Vector3(.55 * Math.cos(a), .83, .55 * Math.sin(a)).normalize(), .95, .05, 3, i + 20); }
    const GEO = [
      { stem: merged(stems), crown: TREES.clumps([[.7, 2.1, .3, 1.25], [-.8, 2.3, -.2, 1.2], [.1, 3.1, .5, 1.05], [-.2, 1.9, -1, 1.1], [.4, 2, 1.1, 1], [-.3, 3.3, -.4, .9]], .8), r: .8 },
      { stem: merged(stemsT), crown: TREES.clumps([[0, 3.4, 0, 1.35], [.8, 3.1, .4, .95], [-.7, 3.2, -.5, .95], [.1, 4.2, -.2, .8]], .8), r: .3 }];
    for (let f = 0; f < 2; f++) {
      const items = L.filter(l => l[3] === f); if (!items.length) continue;
      const place = l => M4.compose(V3.set(l[0], hAt(l[0], l[1]) - .05, -l[1]), Q4.setFromAxisAngle(Y_UP, l[5]), S3.set(l[4], l[4] * (.92 + (l[5] % 1) * .16), l[4]));
      tiled(GEO[f].stem, addSnow(treeMat), items, place);
      const ref = tiledRef(GEO[f].crown, LILAC.m || (LILAC.m = TREES.leafMaterial(false)), items, place, l => col(LILAC.sommar[l[2]]));
      ref.meshes.forEach(m => m.castShadow = true);
      LILAC.sets.push({ ref, items });
      for (const l of items) addBox(l[0], l[1], 0, GEO[f].r * l[4], GEO[f].r * l[4]);
    }
  }
}

{ // pollarded limes: a stout trunk, knobbly arms cut back every year; leaves only from spring to autumn
  const PL = D.pollards || []; if (PL.length) {
    const bark = grad('#4a4038', '#6a5c4f', 0, 3.6), parts = [], crowns = [];
    parts.push([new THREE.CylinderGeometry(.2, .3, 3.1, 8).translate(0, 1.55, 0), bark]);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26 + .3, tilt = .55 + (i % 2) * .2, L = 1.1 + (i % 3) * .2, ex = Math.sin(tilt) * L, ey = Math.cos(tilt) * L;
      parts.push([new THREE.CylinderGeometry(.08, .13, L, 6).translate(0, L / 2, 0).rotateZ(tilt).rotateY(a).translate(0, 2.8, 0), bark]);
      const kx = -ex * Math.cos(a), kz = ex * Math.sin(a), ky = 2.8 + ey;
      parts.push([new THREE.IcosahedronGeometry(.2, 0).scale(1, .8, 1).translate(kx, ky, kz), bark]);
      for (let k = 0; k < 15; k++) { const h1 = hash(i * 97 + k * 7), h2 = hash(i * 31 + k * 19), aa = k * 2.4 + h1, ti = .12 + h2 * .75, Lw = .8 + h1 * .9, d = new THREE.Vector3(Math.sin(ti) * Math.cos(aa) + kx * .12, Math.cos(ti), Math.sin(ti) * Math.sin(aa) + kz * .12).normalize(), g = new THREE.CylinderGeometry(.005, .014, Lw, 3).translate(0, Lw / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y_UP, d)); parts.push([g.translate(kx, ky + .08, kz), bark]); // last year's shoots
        if (k % 2 === 0) { const g2 = new THREE.CylinderGeometry(.003, .008, Lw * .5, 3).translate(0, Lw * .25, 0); g2.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y_UP, d.clone().add(new THREE.Vector3(Math.cos(aa + 2) * .6, 0, Math.sin(aa + 2) * .6)).normalize())); parts.push([g2.translate(kx + d.x * Lw * .5, ky + .08 + d.y * Lw * .5, kz + d.z * Lw * .5), bark]); } }
      crowns.push([kx, ky + .35, kz, .72]);
    }
    crowns.push([0, 3.9, 0, .8]);
    const place = p => M4.compose(V3.set(p[0], hAt(p[0], p[1]) - .05, -p[1]), Q4.setFromAxisAngle(Y_UP, hash(Math.round(p[0] * 10)) * 6.28), S3.set(p[2], p[2], p[2]));
    tiled(merged(parts), addSnow(treeMat), PL, place);
    const ref = tiledRef(TREES.clumps(crowns, .75, 34), (() => { const m = TREES.leafMaterial(false); m.color.set(POLL.sommar); return m; })(), PL, place);
    ref.meshes.forEach(m => m.castShadow = true); POLL.sets.push(ref);
    for (const p of PL) addBox(p[0], p[1], 0, .3, .3);
  }
}
{ // Ivar Hallströms park on Kungsklippan: stone walls round a gravel plateau, a picket fence on the south side,
  // a pergola of granite piers and a timber beam towards the church street, globe lamps, a picnic table and spring riders
  const A = D.areas.find(a => a.ih);
  if (A) {
    const parts = [], glow = [], stone = () => col('#6d6a66'), stone2 = () => col('#7e7a74'), wood = () => col('#5b4a3a'), dark = () => col('#2b2b2b');
    const seg = (x0, y0, x1, y1, h, th, c, z0 = 0, solid = true) => { const L = Math.hypot(x1 - x0, y1 - y0), mx = (x0 + x1) / 2, my = (y0 + y1) / 2, g = hAt(mx, my); parts.push([new THREE.BoxGeometry(L, h, th).rotateY(Math.atan2(y1 - y0, x1 - x0)).translate(mx, g + z0 + h / 2, -my), c]); if (solid) addBox(mx, my, Math.atan2(x1 - x0, -(y1 - y0)) + Math.PI / 2, th / 2 + .05, L / 2); };
    // east: low granite wall along the edge of the cliff, view over the city
    seg(1564, -251.5, 1566.6, -271.5, .85, .55, stone); seg(1566.6, -271.5, 1566.6, -276.6, .85, .55, stone);
    // south: wall with a wooden picket fence on top
    seg(1566.6, -276.6, 1539, -276.6, .9, .6, stone2);
    for (let x = 1539.2; x < 1566.4; x += .16) parts.push([new THREE.BoxGeometry(.07, .95, .03).translate(x, hAt(x, -276.6) + 1.38, 276.6), () => col('#8a7a66')]);
    for (const z of [1.1, 1.65]) seg(1539, -276.6, 1566.6, -276.6, .06, .05, () => col('#8a7a66'), z, false);
    // west: granite piers with a heavy timber beam, low wall between, two openings towards the street
    const W = [[1539, -276.6], [1543, -258.3], [1537.8, -257], [1540, -248]];
    for (let i = 0; i < W.length - 1; i++) {
      const [x0, y0] = W[i], [x1, y1] = W[i + 1], L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(L / 3.2));
      for (let k = 0; k <= n; k++) { const t = k / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t; parts.push([new THREE.BoxGeometry(.75, 2.5, .75).translate(x, hAt(x, y) + 1.25, -y), stone]); addBox(x, y, 0, .4, .4); }
      seg(x0, y0, x1, y1, .3, .45, wood, 2.5, false);
      for (let k = 0; k < n; k++) { if (i === 0 && k === Math.floor(n / 2)) continue; if (i === 2 && k === n - 1) continue; // openings
        const t0 = k / n + .4 / L, t1 = (k + 1) / n - .4 / L; seg(x0 + (x1 - x0) * t0, y0 + (y1 - y0) * t0, x0 + (x1 - x0) * t1, y0 + (y1 - y0) * t1, .9, .5, stone2); }
    }
    // globe lamps
    for (const [x, y] of [[1557.4, -270.8], [1545, -271.5], [1560.5, -258]]) { const g = hAt(x, y); parts.push([new THREE.CylinderGeometry(.06, .08, 3.2, 8).translate(x, g + 1.6, -y), dark]); glow.push([new THREE.SphereGeometry(.28, 12, 10).translate(x, g + 3.45, -y), () => col('#f3efe6')]); addBox(x, y, 0, .1, .1); }
    // picnic table and two spring riders
    { const x = 1545, y = -259, g = hAt(x, y); parts.push([new THREE.BoxGeometry(1.8, .06, .8).translate(x, g + .75, -y), () => col('#c9a77c')]);
      for (const o of [-.65, .65]) parts.push([new THREE.BoxGeometry(1.8, .05, .3).translate(x, g + .45, -(y + o)), () => col('#c9a77c')]);
      for (const ox of [-.7, .7]) parts.push([new THREE.BoxGeometry(.08, .75, 1.7).translate(x + ox, g + .37, -y), () => col('#a8875e')]); addBox(x, y, 0, .9, .9); }
    for (const [x, y, c] of [[1548.5, -257, '#7cbf3a'], [1550.2, -259.5, '#d33a2c']]) { const g = hAt(x, y); parts.push([new THREE.CylinderGeometry(.07, .07, .4, 8).translate(x, g + .2, -y), () => col('#8a8f94')], [new THREE.BoxGeometry(.25, .3, .7).translate(x, g + .55, -y), () => col(c)], [new THREE.BoxGeometry(.2, .3, .15).translate(x, g + .8, -(y + .3)), () => col(c)]); addBox(x, y, 0, .3, .3); }
    const g = new THREE.Group(), m = new THREE.Mesh(merged(parts), new THREE.MeshLambertMaterial({ vertexColors: true })); m.castShadow = m.receiveShadow = true; g.add(m);
    g.add(new THREE.Mesh(merged(glow), new THREE.MeshBasicMaterial({ vertexColors: true }))); scene.add(g);
  }
}

// ---------- the player
const player = new THREE.Group(); const parts = {};
// look: { kon: 0 man / 1 kvinna / 2 man med skägg, har: 0 kort / 1 lockigt / 2 långt / 3 hästsvans / 4 page, harf: 0..4, mossa: 0 ingen / 1 toppluva / 2 keps / 3 bucket, jacka: 0..5 (hoodie) }
const HAIR_C = ['#e9c77b', '#8a5a34', '#2b2420', '#b8582f', '#b9b4ab'], COAT_C = ['#25282d', '#2f4a63', '#c8553d', '#3f6e4f', '#e3a63b', '#efe9dc'];
const DEFAULT_LOOK = { ans: 0, skagg: 0, kon: 0, fris: 0, harf: 1, hud: 1, kl: 0 };
// chibi style: big round head with ears, brows, a little nose and a smile; hoodie, chinos and white sneakers
function buildAvatar(look, ghost) {
  look = { ...DEFAULT_LOOK, ...(look || {}) };
  const g = new THREE.Group(), pr = {};
  const gm = ghost ? new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .32, depthWrite: false }) : null;
  const L = c => gm || new THREE.MeshLambertMaterial({ color: c });
  const fem = look.kon === 1, beard = look.kon === 2;
  const hoodC = COAT_C[look.jacka] || COAT_C[0], hood = L(hoodC), hoodDark = L(col(hoodC).multiplyScalar(.82)), pants = L(fem ? 0x3d5a80 : 0xc9ab80), skin = L(0xf3c7a2), skinD = L(0xe8a982);
  const hairHex = HAIR_C[look.harf] || HAIR_C[1], hairM = L(hairHex), browM = L(col(hairHex).multiplyScalar(.6)), white = L(0xf7f7f4), sole = L(0xc9ccd1), dark = L(0x1d1f24);
  const add = (geo, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = !ghost; parent.add(m); return m; };
  for (const sx of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(.12 * sx, .82, 0); g.add(hip);
    const knee = new THREE.Group(); knee.position.set(0, -.38, 0); hip.add(knee);
    add(new THREE.CapsuleGeometry(.105, .24, 4, 8).translate(0, -.18, 0), pants, 0, 0, 0, hip);
    add(new THREE.CapsuleGeometry(.095, .22, 4, 8).translate(0, -.15, 0), pants, 0, 0, 0, knee);
    add(new THREE.CapsuleGeometry(.1, .14, 4, 8).rotateX(Math.PI / 2).scale(1.05, .8, 1), white, 0, -.37, .06, knee);
    add(new THREE.BoxGeometry(.2, .04, .32), sole, 0, -.43, .06, knee);
    pr[sx < 0 ? 'legL' : 'legR'] = hip; pr[sx < 0 ? 'kneeL' : 'kneeR'] = knee;
    const sh = new THREE.Group(); sh.position.set((fem ? .27 : .3) * sx, 1.36, 0); g.add(sh);
    const el = new THREE.Group(); el.position.set(0, -.27, 0); sh.add(el);
    add(new THREE.CapsuleGeometry(.085, .18, 4, 8).translate(0, -.13, 0), hood, 0, 0, 0, sh);
    add(new THREE.CapsuleGeometry(.08, .16, 4, 8).translate(0, -.12, 0), hood, 0, 0, 0, el);
    add(new THREE.SphereGeometry(.085, 10, 8), skin, 0, -.3, 0, el);
    pr[sx < 0 ? 'armL' : 'armR'] = sh; pr[sx < 0 ? 'elbowL' : 'elbowR'] = el;
  }
  const torso = new THREE.Group(); torso.position.set(0, .82, 0); g.add(torso); pr.torso = torso;
  add(new THREE.CapsuleGeometry(fem ? .24 : .26, .5, 6, 14), hood, 0, .3, 0, torso).scale.set(1, 1, .82);
  add(new THREE.TorusGeometry(.19, .085, 8, 18), hood, 0, .6, -.1, torso).scale.set(1, .7, 1.1); // hood around the neck
  add(new THREE.BoxGeometry(.3, .16, .04), hoodDark, 0, .12, .215, torso); // kangaroo pocket
  for (const sx of [-1, 1]) add(new THREE.CylinderGeometry(.012, .012, .22, 5), white, .06 * sx, .46, .22, torso); // drawstrings
  if (fem) add(new THREE.CylinderGeometry(.25, .3, .2, 14, 1, true), hood, 0, .02, 0, torso);
  const HS = TS ? 1.45 : 1, HY = TS ? .96 : .88;
  const head = new THREE.Group(); head.position.set(0, HY, 0); torso.add(head); pr.head = head;
  const R = .22 * HS;
  add(new THREE.SphereGeometry(R, 22, 16).scale(1.05, .97, 1), skin, 0, 0, 0, head);
  for (const sx of [-1, 1]) {
    add(new THREE.SphereGeometry(R * .2, 10, 8).scale(.55, 1, .8), skin, sx * R * 1.02, -R * .05, 0, head); // ears
    add(new THREE.SphereGeometry(R * .105, 10, 8).scale(1, 1.4, .6), dark, sx * R * .36, R * .02, R * .92, head); // eyes
    add(new THREE.SphereGeometry(R * .035, 6, 5), white, sx * R * .36 + R * .03, R * .08, R * .98, head);
    add(new THREE.BoxGeometry(R * .34, R * .075, R * .08), browM, sx * R * .37, R * .33, R * .9, head).rotation.z = -sx * .12;
    if (TS && !beard) add(new THREE.SphereGeometry(R * .14, 8, 6), L(0xf3a5a0), sx * R * .62, -R * .22, R * .76, head);
  }
  add(new THREE.SphereGeometry(R * .11, 8, 6).scale(1, .85, 1), skinD, 0, -R * .12, R * 1.0, head); // nose
  if (beard) { // short beard along the jaw, like the stubble in the picture
    const bc = col(hairHex).lerp(col('#f3c7a2'), .45);
    add(new THREE.SphereGeometry(R * 1.012, 22, 10, Math.PI / 2 - 1.15, 2.3, Math.PI * .64, Math.PI * .26).scale(1.05, .97, 1), L(bc), 0, 0, 0, head);
    add(new THREE.BoxGeometry(R * .36, R * .07, R * .06), L(col(hairHex).lerp(col('#f3c7a2'), .3)), 0, -R * .28, R * .96, head); // moustache
  }
  add(new THREE.TorusGeometry(R * .16, R * .035, 5, 12, Math.PI).rotateZ(Math.PI), L(0x8a3b35), 0, -R * .44, R * .935, head);
  // hair
  const cap = (th, tilt) => add(new THREE.SphereGeometry(R * 1.06, 20, 10, 0, Math.PI * 2, 0, th).rotateX(tilt || 0).scale(1.05, 1, 1), hairM, 0, .01, -.012, head);
  const tuft = (x, y, z, rx, rz, sx, sy, sz) => { const m = add(new THREE.SphereGeometry(R * .5, 12, 8).scale(sx, sy, sz), hairM, x * R, y * R, z * R, head); m.rotation.set(rx, 0, rz); return m; };
  cap(Math.PI * .45); cap(Math.PI * .62, -1.05);
  if (look.har === 0) { // swept quiff
    tuft(-.35, .82, .38, -.5, .5, .8, .42, 1.05); tuft(.05, .92, .42, -.55, .25, .85, .45, 1.1); tuft(.45, .85, .3, -.45, -.1, .75, .45, 1.0); tuft(.75, .62, .25, -.3, -.6, .5, .4, .9); tuft(-.75, .6, .15, -.2, .8, .45, .4, .8); tuft(0, .7, -.45, .5, 0, 1.4, .5, 1.0);
  } else if (look.har === 1) { for (let i = 0; i < 13; i++) { const a = i / 13 * Math.PI * 2, r = R * .78; add(new THREE.SphereGeometry(R * .3, 8, 6), hairM, Math.cos(a) * r, R * .55 + Math.sin(i * 2.1) * .02, Math.sin(a) * r - .02, head); } add(new THREE.SphereGeometry(R * .35, 8, 6), hairM, 0, R * .9, 0, head); }
  else if (look.har === 2) { tuft(-.2, .85, .4, -.45, .4, .9, .4, 1.0); tuft(.3, .85, .38, -.45, -.3, .9, .4, 1.0); add(new THREE.CapsuleGeometry(R * .8, R * 1.35, 4, 12).scale(1.2, 1, .55), hairM, 0, -R * .8, -R * .55, head); for (const sx of [-1, 1]) add(new THREE.CapsuleGeometry(R * .26, R * 1.0, 4, 8), hairM, sx * R * .95, -R * .55, -R * .05, head); }
  else if (look.har === 3) { tuft(0, .88, .35, -.5, 0, 1.1, .4, 1.0); add(new THREE.SphereGeometry(R * .3, 8, 6), hairM, 0, R * .35, -R * 1.02, head); add(new THREE.CapsuleGeometry(R * .2, R * .9, 4, 8).rotateX(.35), hairM, 0, -R * .25, -R * 1.18, head); }
  else if (look.har === 4) { tuft(-.25, .85, .45, -.55, .5, .95, .4, 1.0); tuft(.3, .85, .42, -.55, -.4, .9, .4, 1.0); for (const sx of [-1, 1]) add(new THREE.CapsuleGeometry(R * .32, R * .6, 4, 8), hairM, sx * R * .92, -R * .35, -R * .1, head); add(new THREE.CapsuleGeometry(R * .55, R * .4, 4, 8).scale(1.4, 1, .6), hairM, 0, -R * .4, -R * .7, head); }
  // headwear
  const hatC = look.jacka === 4 ? 0xc8553d : 0xe3a63b, hat = L(hatC);
  if (look.mossa === 1) {
    add(new THREE.SphereGeometry(R * 1.1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), hat, 0, .05 * HS, 0, head);
    add(new THREE.CylinderGeometry(R * 1.12, R * 1.12, .07 * HS, 20), L(col(hatC).multiplyScalar(.85)), 0, .06 * HS, 0, head);
    add(new THREE.SphereGeometry(.08 * HS, 8, 6), L(0xfbf6ea), 0, .31 * HS, 0, head);
  } else if (look.mossa === 2) {
    add(new THREE.SphereGeometry(R * 1.1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), L(0x2f4a63), 0, .06 * HS, 0, head);
    add(new THREE.CylinderGeometry(R * .95, R * .95, .03, 16, 1, false, -Math.PI / 2, Math.PI).scale(1, 1, 1.35), L(0x2f4a63), 0, .08 * HS, R * .6, head);
  } else if (look.mossa === 3) {
    add(new THREE.CylinderGeometry(R * .97, R * 1.1, R * .55, 20), L(0xe8dcc0), 0, R * .6, 0, head);
    add(new THREE.CylinderGeometry(R * 1.55, R * 1.55, .03, 22), L(0xe8dcc0), 0, R * .35, 0, head);
  }
  // carried things (hidden until needed)
  const it = (geo, c, parent, x, y, z) => { const m = add(geo, L(c), x, y, z, parent); m.visible = false; return m; };
  pr.box = it(new THREE.BoxGeometry(.62, .45, .45), 0xc79a63, g, 0, 1.12, .42);
  if (pr.box) add(new THREE.BoxGeometry(.64, .05, .1), L(0xe8d9b8), 0, .2, 0, pr.box);
  pr.bag = it(new THREE.BoxGeometry(.3, .32, .16), 0xe3000b, pr.elbowR, 0, -.42, 0);
  pr.cup = it(new THREE.CylinderGeometry(.05, .04, .14, 10), 0xf4efe3, pr.elbowL, 0, -.32, .06);
  pr.flowers = it(new THREE.ConeGeometry(.13, .38, 8).rotateX(Math.PI), 0x7bb39b, pr.elbowL, 0, -.3, .05);
  if (pr.flowers) for (let i = 0; i < 5; i++) add(new THREE.SphereGeometry(.05, 6, 5), L([0xe85d75, 0xf2c230, 0xf4f1ea, 0xe85d75, 0xc8553d][i]), Math.cos(i * 1.3) * .06, -.22, Math.sin(i * 1.3) * .06, pr.flowers);
  g.userData.look = look;
  return { g, parts: pr };
}
// the same style for everyone in the street, as shared instanced geometry (tinted per person)
function npcGeos(HS) {
  const R = .118 * HS, HY = 1.62, W = () => col('#ffffff');
  const head = merged([
    [new THREE.SphereGeometry(R, 14, 12).scale(1.05, .97, 1).translate(0, HY, 0), W],
    ...[-1, 1].flatMap(sx => [
      [new THREE.SphereGeometry(R * .2, 6, 5).scale(.55, 1, .8).translate(sx * R * 1.02, HY - R * .05, 0), W],
      [new THREE.SphereGeometry(R * .11, 6, 5).scale(1, 1.4, .6).translate(sx * R * .36, HY + R * .02, R * .92), () => col('#1d1f24')],
      [new THREE.BoxGeometry(R * .34, R * .08, R * .08).translate(sx * R * .37, HY + R * .33, R * .9), () => col('#5a4030')]]),
    [new THREE.SphereGeometry(R * .11, 6, 5).translate(0, HY - R * .12, R * 1.0), () => col('#ecc2a8')],
    [new THREE.TorusGeometry(R * .16, R * .04, 4, 8, Math.PI).rotateZ(Math.PI).translate(0, HY - R * .44, R * .92), () => col('#8a3b35')]]);
  const hair = merged([
    [new THREE.SphereGeometry(R * 1.07, 14, 8, 0, Math.PI * 2, 0, Math.PI * .45).translate(0, HY + .01, -.01), W],
    [new THREE.SphereGeometry(R * 1.06, 14, 8, 0, Math.PI * 2, 0, Math.PI * .62).rotateX(-1.05).translate(0, HY, -.012), W],
    [new THREE.SphereGeometry(R * .5, 10, 6).scale(.85, .45, 1.1).rotateX(-.5).rotateZ(.3).translate(-R * .15, HY + R * .88, R * .38), W],
    [new THREE.SphereGeometry(R * .5, 10, 6).scale(.8, .45, 1.0).rotateX(-.45).rotateZ(-.2).translate(R * .4, HY + R * .82, R * .3), W]]);
  const beanie = merged([
    [new THREE.SphereGeometry(R * 1.12, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, HY + .05 * HS, 0), W],
    [new THREE.CylinderGeometry(R * 1.14, R * 1.14, .07 * HS, 14).translate(0, HY + .06 * HS, 0), () => col('#dddddd')],
    [new THREE.SphereGeometry(.07 * HS, 6, 5).translate(0, HY + .3 * HS, 0), () => col('#ffffff')]]);
  const body = merged([
    [new THREE.CapsuleGeometry(.165, .38, 4, 10).scale(1.18, 1, .72).translate(0, 1.13, 0), W],
    [new THREE.CylinderGeometry(.055, .065, .14, 8).translate(0, 1.5, 0), () => col('#caa084')]]);
  const legs = (sit) => sit ? merged([...[-1, 1].flatMap(sx => [
    [new THREE.CapsuleGeometry(.095, .38, 3, 6).rotateX(Math.PI / 2).translate(sx * .11, .62, .22), W], [new THREE.CapsuleGeometry(.085, .32, 3, 6).translate(sx * .11, .25, .44), W]])])
    : merged([...[-1, 1].map(sx => [new THREE.CapsuleGeometry(.075, .68, 3, 6).translate(sx * .09, .47, 0), W])]);
  const shoes = (sit) => merged([...[-1, 1].flatMap(sx => [[new THREE.CapsuleGeometry(.09, .12, 3, 6).rotateX(Math.PI / 2).scale(1.05, .8, 1).translate(sx * .11, .07, sit ? .5 : .05), () => col('#f7f7f4')], [new THREE.BoxGeometry(.19, .035, .28).translate(sx * .11, .02, sit ? .5 : .05), () => col('#c9ccd1')]])]);
  return { head, hair, beanie, body, legs: legs(false), legsSit: legs(true), shoes: shoes(false), shoesSit: shoes(true) };
}
function npcLook(seed) {
  const h = k => hash(seed * 131 + k * 17), pick = (a, k) => a[Math.floor(h(k) * a.length)];
  const fem = h(1) < .48, hat = h(2) < .22 ? 1 + Math.floor(h(3) * 3) : 0;
  const k = fem ? 1 : 0, mix = h(20) < .72 && typeof MIX_HEAD !== 'undefined' ? { head: pick(MIX_HEAD[k], 21), body: pick(MIX_BODY[k], 22), hair: pick([0, 1, 1, 1, 2, 2, 3, 4].map(q => MIX_HAIR[q]), 23), skin: pick([0, 0, 1, 1, 1, 2, 3, 4].map(q => MIX_SKIN[q]), 24) } : null;
  return { fem, mix, beard: !fem && h(4) < .35, jacket: h(12) < .4, hair: fem ? pick([2, 3, 4, 1, 2], 5) : pick([0, 0, 1, 4], 5), hairColour: pick(['#2b2420', '#5a3b26', '#8a5a34', '#c9a066', '#e9c77b', '#b8582f', '#9a9590', '#1d1d1f'], 6), hat, hatColour: pick(['#e3a63b', '#c8553d', '#2f4a63', '#3f6e4f', '#e8dcc0'], 7),
    top: pick(['#2f4a63', '#c8553d', '#3f6e4f', '#e3a63b', '#6b4f7a', '#25282d', '#8a9aa6', '#efe9dc', '#4f7f9a', '#d98c9e'], 8), trousers: pick(['#c9ab80', '#3d5a80', '#2b2f36', '#6f7780', '#4a5a3f', '#d9cfbf'], 9), shoes: pick(['#f4f4f2', '#f4f4f2', '#2b2f36', '#c8553d'], 10), skin: pick(['#f3c7a2', '#e9b58e', '#d39a72', '#a8714c', '#7a4e33', '#f6d6bd'], 11) };
}
const SKIN_T = ['#f3c7a2', '#e9b58e', '#d39a72', '#a8714c', '#7a4e33', '#f6d6bd'].map(col), NPC_HAIR = ['#2b2420', '#5a3b26', '#8a5a34', '#c9a066', '#e9c77b', '#b8582f', '#9a9590', '#1d1d1f'].map(col), NPC_PANTS = ['#c9ab80', '#3d5a80', '#2b2f36', '#6f7780', '#c9ab80', '#4a5a3f', '#d9cfbf'].map(col);
const CH = await CHP;
if (CH && CH.texReady) await Promise.race([CH.texReady, new Promise(r => setTimeout(r, 9000))]); // no black faces in the character chooser
// setup look (kon, har, harf, mossa, jacka) -> character look
const HAT_C = ['#e3a63b', '#2f4a63', '#e8dcc0'];
const MIX_HEAD = [['Male_Adult_08', 'Male_Adult_02', 'Male_Adult_10', 'Male_Adult_12', 'Male_Adult_05'], ['Female_Adult_13', 'Female_Adult_05', 'Female_Adult_15', 'Female_Adult_01', 'Female_Adult_04']];
const MIX_FACE = [['Male_Adult_08', 'Male_Adult_02', 'Male_Adult_10', 'Male_Adult_12', 'Male_Adult_07'], ['Female_Adult_15', 'Female_Adult_04', 'Female_Adult_01', 'Female_Adult_09']];
const MIX_BODY = [['Male_Adult_08', 'Male_Adult_13', 'Male_Adult_10', 'Male_Adult_12', 'Male_Adult_07'], ['Female_Adult_14', 'Female_Adult_05', 'Female_Adult_15', 'Female_Adult_01', 'Female_Adult_04']];
const MIX_HAIR = [[.007, .006, .006], [.052, .027, .015], [.40, .255, .115], [.20, .05, .016], [.30, .29, .28]], MIX_SKIN = [[.70, .39, .27], [.62, .30, .185], [.46, .215, .115], [.27, .12, .062], [.15, .066, .035]];
function charLook(l) {
  if (!l || l.fig == null) { l = { ...DEFAULT_LOOK, ...(l || {}) }; const k = l.kon === 1 ? 1 : 0, P = (a, i) => a[(i || 0) % a.length]; return { fem: !!k, beard: false, trousers: '#3d5a80', skin: '#f0b088', top: '#8a9aa6', mix: { face: P(MIX_FACE[k], l.ans), beard: !k && !!l.skagg, head: P(MIX_HEAD[k], l.fris), body: P(MIX_BODY[k], l.kl), hair: P(MIX_HAIR, l.harf), skin: P(MIX_SKIN, l.hud) } }; }
  l = { ...DEFAULT_LOOK, ...(l || {}) }; if (l.fig != null) l.kon = l.fig >= 8 ? 1 : 0; const fem = l.kon === 1;
  const AVM = ['Male_Adult_08', 'Male_Adult_13', 'Male_Adult_10', 'Male_Adult_02', 'Male_Adult_05', 'Male_Adult_12', 'Male_Adult_07', 'Male_Adult_03'], AVW = ['Female_Adult_14', 'Female_Adult_13', 'Female_Adult_05', 'Female_Adult_09', 'Female_Adult_15', 'Female_Adult_01', 'Female_Adult_04']; return { avatar: l.fig != null ? [...AVM, ...AVW][l.fig % 15] : fem ? AVW[(l.har || 0) % 7] : AVM[((l.har || 0) + (l.kon === 2 ? 0 : 4)) % 8], fem, beard: l.kon === 2, jacket: l.plagg === 1, hair: l.har, hairColour: HAIR_C[l.harf] || HAIR_C[1], hat: l.mossa, hatColour: l.mossa === 1 ? (l.jacka === 4 ? '#c8553d' : '#e3a63b') : l.mossa === 2 ? '#2f4a63' : '#e8dcc0', top: COAT_C[l.jacka] || COAT_C[0], trousers: fem ? '#3d5a80' : '#c9ab80', skin: l.skin || '#f0b088' };
}
function buildAvatarNew(look, ghost) {
  if (!CH) return buildAvatar(look, ghost);
  const c = CH.make(look && look.fem !== undefined ? look : charLook(look), { ghost: ghost ? new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .32, depthWrite: false }) : null });
  return { g: c.group, parts: { char: c } };
}
function setLook(look) {
  if (player.userData.av) player.remove(player.userData.av);
  const { g, parts: pr } = buildAvatarNew(look); player.add(g); player.userData.av = g;
  for (const k in parts) delete parts[k]; Object.assign(parts, pr);
}
setLook(DEFAULT_LOOK);
scene.add(player);
const spawn = D.spawn || [0, 0];
const pos = new THREE.Vector2(spawn[0], spawn[1]);

// ---------- input
const keys = {};
addEventListener('keydown', e => { keys[e.code] = true; if (e.code === 'KeyM') toggleBig(); if (e.code === 'Escape' && big.classList.contains('on')) toggleBig(); });
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
let camManual = 0;
let yaw = 0.6, pitch = 0.32, dist = isTouch ? 10 : 8.5, playing = false, snapCam = true;
const joy = { id: null, x: 0, y: 0, ox: 0, oy: 0 }, look = { id: null, x: 0, y: 0 };
const stick = $('stick'), knob = stick.firstElementChild;
canvas.addEventListener('pointerdown', e => {
  if (!playing) return;
  canvas.setPointerCapture(e.pointerId);
  if (e.pointerType === 'touch' && e.clientX < innerWidth * .45 && joy.id === null) {
    Object.assign(joy, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 });
    stick.style.display = 'block'; stick.style.left = e.clientX + 'px'; stick.style.top = e.clientY + 'px'; knob.style.transform = '';
  } else if (look.id === null) Object.assign(look, { id: e.pointerId, x: e.clientX, y: e.clientY });
});
canvas.addEventListener('pointermove', e => {
  if (e.pointerId === joy.id) {
    let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy; const l = Math.hypot(dx, dy), m = 55;
    if (l > m) { dx *= m / l; dy *= m / l; }
    joy.x = dx / m; joy.y = dy / m; knob.style.transform = `translate(${dx}px,${dy}px)`;
  } else if (e.pointerId === look.id) {
    yaw -= (e.clientX - look.x) * .0065; pitch = Math.min(1.25, Math.max(.08, pitch + (e.clientY - look.y) * .005)); camManual = performance.now();
    look.x = e.clientX; look.y = e.clientY;
  }
});
const up = e => { if (e.pointerId === joy.id) { joy.id = null; joy.x = joy.y = 0; stick.style.display = 'none'; } if (e.pointerId === look.id) look.id = null; };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', e => { dist = Math.min(60, Math.max(4, dist * (1 + Math.sign(e.deltaY) * .1))); e.preventDefault(); }, { passive: false });

// ---------- collision and free spots
let lvl = null, hNow = null; // the bridge or tunnel you are in, and the height you stand at
function collide(p, r) {
  const mine = p.lv !== undefined ? p.lv : lvl;
  for (let it = 0; it < 3; it++) {
    let moved = false;
    for (const e of near(grid, p.x, p.y)) {
      if (e.gap || (e.lv ? e.lv !== mine : mine && !e.any)) continue;
      const ex = e[2] - e[0], ey = e[3] - e[1], l2 = ex * ex + ey * ey || 1;
      const t = Math.max(0, Math.min(1, ((p.x - e[0]) * ex + (p.y - e[1]) * ey) / l2));
      const cx = e[0] + ex * t, cy = e[1] + ey * t, dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy);
      if (d < r && d > 1e-6) { p.x = cx + dx / d * r; p.y = cy + dy / d * r; moved = true; }
    }
    if (!moved) break;
  }
}
function segHit(ax, ay, bx, by) {
  let best = 1; const seen = new Set(), steps = Math.ceil(Math.hypot(bx - ax, by - ay) / CELL) + 1;
  for (let s = 0; s <= steps; s++) {
    const x = ax + (bx - ax) * s / steps, y = ay + (by - ay) * s / steps;
    for (const e of near(grid, x, y)) {
      if (e.tree || e.lv || seen.has(e)) continue; seen.add(e);
      const rx = bx - ax, ry = by - ay, sx = e[2] - e[0], sy = e[3] - e[1], den = rx * sy - ry * sx;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((e[0] - ax) * sy - (e[1] - ay) * sx) / den, u = ((e[0] - ax) * ry - (e[1] - ay) * rx) / den;
      if (t > 0 && t < best && u >= 0 && u <= 1) best = t;
    }
  }
  return best;
}
const free = (x, y) => pip(shore, x, y) && nearRoad(x, y) && !near(bgrid, x, y).some(b => x >= b[0] - 1 && x <= b[2] + 1 && y >= b[1] - 1 && y <= b[3] + 1 && (pip(b[4], x, y) || pip(b[4], x + .8, y) || pip(b[4], x - .8, y) || pip(b[4], x, y + .8) || pip(b[4], x, y - .8)));
// a spot is clear when no wall, fence, parked car or moving vehicle is within reach
const clearOfEdges = (x, y, r = .75) => !near(grid, x, y).some(e => { if (e.gap || (e.lv ? e.lv !== lvl : lvl)) return false; const ex = e[2] - e[0], ey = e[3] - e[1], l2 = ex * ex + ey * ey || 1, t = Math.max(0, Math.min(1, ((x - e[0]) * ex + (y - e[1]) * ey) / l2)); return Math.hypot(x - e[0] - ex * t, y - e[1] - ey * t) < r; });
const clearOfVehicles = (x, y) => { try { const q = { x, y }; pushOutOfVehicles(q, .9); return Math.hypot(q.x - x, q.y - y) < .01; } catch (e) { return true; } }; // traffic may not exist yet
const offCarriageway = (x, y) => { const nr = nearestRoad(x, y, [0]); return !nr || nr.d > nr.w / 2 + .4; };
const inParked = (x, y, g = .35) => window.__parked && window.__parked.list.some(c => { const dx = x - c[0], dy = y - c[1]; if (Math.abs(dx) > 4 || Math.abs(dy) > 4 || c.hidden) return false; const fx = Math.sin(c[2]), fy = -Math.cos(c[2]); return Math.abs(dx * fx + dy * fy) < 2.4 + g && Math.abs(dx * fy - dy * fx) < 1 + g; });
const wayOut = (x, y) => { // can you walk seven metres away from here? a flood over a half-metre grid
  const S = .5, seen = new Set(['0,0']), q = [[0, 0]]; for (let h = 0; h < q.length && h < 1400; h++) { const [i, j] = q[h]; if (i * i + j * j > 196) return true; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (i + a) + ',' + (j + b); if (seen.has(k)) continue; seen.add(k); const px = x + (i + a) * S, py = y + (j + b) * S; if (clearOfEdges(px, py, .36) && !inParked(px, py, .1) && !inBuildingQ(px, py)) q.push([i + a, j + b]); } } return false; };
function findFree(x, y, opts = {}) {
  const ok = (px, py) => free(px, py) && clearOfEdges(px, py) && clearOfVehicles(px, py) && !inParked(px, py) && wayOut(px, py) && (!opts.sidewalk || offCarriageway(px, py));
  if (ok(x, y)) return [x, y];
  for (let r = 1; r < 200; r += 1) for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; if (ok(px, py)) return [px, py]; }
  return opts.sidewalk ? findFree(x, y) : spawn;
}
// a free spot on the same level as you were: on the bridge if you were on the bridge, never down on the quay below it
function findLevel(x, y, z, opts = {}) {
  const was = lvl; let any = null;
  const test = (px, py) => { const q = LV.surf(px, py, z + .3); if (Math.abs(q.z - z) > 1.3 || inBuildingQ(px, py)) return null; lvl = q.d;
    let ok = q.d ? !!(DK.at(px, py) || []).some(e => e.d === q.d && Math.abs(e.o) < q.d.w / 2 - .9) && clearOfEdges(px, py, .5) : pip(shore, px, py) && clearOfEdges(px, py, .5) && clearOfVehicles(px, py) && !inParked(px, py) && wayOut(px, py);
    if (ok && !q.d) for (const [a, b] of [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]) if (Math.abs(LV.surf(px + a, py + b, z + .3).z - q.z) > 1.3) ok = false; // not on the brink
    lvl = was; return ok ? q : null; };
  for (let r = 0; r < 45; r += r < 8 ? .7 : 1.5) for (let k = 0; k < (r ? 20 : 1); k++) { const a = k / 20 * Math.PI * 2, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r, q = test(px, py); if (!q) continue;
    const road = q.d ? (DK.at(px, py) || []).some(e => e.d === q.d && Math.abs(e.o) < q.d.road) : asphAt(px, py); if (!opts.sidewalk || !road) return [px, py, q]; if (!any) any = [px, py, q]; if (any && r > 16) return any; }
  return any;
}
function putAt(x, y, z, opts) { const f = Number.isFinite(z) ? findLevel(x, y, z, opts) : null; if (f) { pos.x = f[0]; pos.y = f[1]; lvl = f[2].d; hNow = f[2].z; } else { const [fx, fy] = findFree(x, y, opts); pos.x = fx; pos.y = fy; lvl = null; hNow = null; } }
// one small step: follow the surface, stay out of walls you cannot climb and off ledges
function settle() { const s = LV.surf(pos.x, pos.y, hNow === null ? gAt(pos.x, pos.y) : hNow); hNow = s.z; lvl = s.d; return s.z; }
function tryStep(x0, y0, veh) { // after a move from (x0, y0): slide along steep walls instead of walking up them
  if (hNow === null) settle(); const s = LV.surf(pos.x, pos.y, hNow), L = Math.hypot(pos.x - x0, pos.y - y0), up = s.z - hNow, seam = s.d !== lvl, lim = Math.max(seam ? .45 : veh ? .24 : .42, L * 1.7); // a joint between a bridge and the street may be a little uneven
  if (lvl && lvl.t !== 'pont' && !s.d && up < -1.6) { pos.x = x0; pos.y = y0; return false; } // nobody falls off or through a bridge
  if (up > lim || (veh && up < -Math.max(seam ? .55 : .3, L * 2.4))) { const ex = pos.x, ey = pos.y; for (const [ax, ay] of [[ex, y0], [x0, ey]]) { const q = LV.surf(ax, ay, hNow), d = q.z - hNow; if (d <= lim && !(veh && d < -Math.max(.3, L * 2.4))) { pos.x = ax; pos.y = ay; hNow = q.z; lvl = q.d; return false; } } pos.x = x0; pos.y = y0; return false; }
  hNow = s.z; lvl = s.d; return true; }
function teleport(x, y) { lvl = null; hNow = null; const [fx, fy] = findFree(x, y); pos.set(fx, fy); snapCam = true; updateSign(); drawMini(); }

// ---------- street sign
const streetEl = $('street'), placeEl = $('place'), sign = $('sign');
let lastStreet = '', lastPlace = '';
function streetAt(x, y) { // a name for a spot: the park it is in, else the nearest proper street
  for (const p of parks) if (x >= p[0] && x <= p[2] && y >= p[1] && y <= p[3] && pip(p[4], x, y) && p[5]) return p[5];
  let best = 40, nm = -1;
  for (const s of near(streetGrid, x, y)) {
    if (/^Akut/.test(D.names[s[4]] || '')) continue;
    const ex = s[2] - s[0], ey = s[3] - s[1], l2 = ex * ex + ey * ey || 1, t = Math.max(0, Math.min(1, ((x - s[0]) * ex + (y - s[1]) * ey) / l2));
    const d = Math.hypot(x - s[0] - ex * t, y - s[1] - ey * t); if (d < best) { best = d; nm = s[4]; }
  }
  return nm >= 0 ? D.names[nm] : null;
}
function updateSign() {
  let best = 1e9, nm = -1;
  for (const s of near(streetGrid, pos.x, pos.y)) {
    const ex = s[2] - s[0], ey = s[3] - s[1], l2 = ex * ex + ey * ey || 1;
    const t = Math.max(0, Math.min(1, ((pos.x - s[0]) * ex + (pos.y - s[1]) * ey) / l2));
    const d = Math.hypot(pos.x - s[0] - ex * t, pos.y - s[1] - ey * t) - s[5] / 2;
    if (d < best) { best = d; nm = s[4]; }
  }
  let park = '';
  for (const p of parks) if (pos.x >= p[0] && pos.x <= p[2] && pos.y >= p[1] && pos.y <= p[3] && pip(p[4], pos.x, pos.y)) { park = p[5]; break; }
  let street = best < 10 && nm >= 0 ? D.names[nm] : park || (best < 22 && nm >= 0 ? D.names[nm] : 'Kungsholmen');
  let place = '', pb = 40;
  for (const n of named) { const d = Math.hypot(n[0] - pos.x, n[1] - pos.y); if (d < pb) { pb = d; place = n[2]; } }
  if (!place && park && park !== street) place = park;
  const rb = window.__busRideInfo && window.__busRideInfo();
  const stp = !rb && window.__nearStop && window.__nearStop(pos.x, pos.y);
  if (rb) { street = rb[0]; place = rb[1]; }
  if (stp) { street = 'Hållplats ' + (stp.name || ''); const nx = window.__busNext(stp); place = nx.length ? nx.map(([l, w]) => `${l.ref} mot ${(l.to || '').replace(/\s*\(.*\)/, '')}: ${w < 45 ? 'nu' : Math.round(w / 60) + ' min'}`).join(' · ') : 'Linje ' + [...new Set(stp.serve.map(q => q[0].ref))].join(', '); }
  if (street !== lastStreet) { streetEl.textContent = street; lastStreet = street; }
  if (place !== lastPlace) { placeEl.textContent = place; lastPlace = place; }
}

// ---------- maps
const MS = 1.0;
const mapC = document.createElement('canvas'); mapC.width = Math.ceil((W1 - W0) * MS); mapC.height = Math.ceil((N1 - N0) * MS);
{
  const x = mapC.getContext('2d');
  x.fillStyle = '#7fb3d1'; x.fillRect(0, 0, mapC.width, mapC.height);
  const { path } = paintGround(x, MS, { paving: '#efe7d6', plaza: '#f6f0e3', area: { park: '#b3d68f', pitch: '#8ccb79', sand: '#eedca9', gravel: '#b2aa9c', rock: '#c8c3b8', water: '#7fb3d1' } });
  x.lineCap = x.lineJoin = 'round';
  for (const r of D.roads) { x.strokeStyle = r.k === 0 ? '#ffffff' : '#dcc9a4'; x.lineWidth = Math.max(1, r.w * MS * (r.k ? .6 : .9)); path(P(r.p), false); x.stroke(); }
  const BC = ['#e2a66b', '#e9cf9c', '#c9cfd6', '#c98a6e', '#c47a62'];
  for (const b of D.buildings) { x.fillStyle = BC[b.st]; path(P(b.p)); x.fill(); }
}
const mini = $('mini'), mctx = mini.getContext('2d');
function drawMini() {
  const S = mini.width, R = 260;
  mctx.save(); mctx.fillStyle = '#7fb3d1'; mctx.fillRect(0, 0, S, S);
  mctx.translate(S / 2, S / 2); mctx.scale(S / R, S / R);
  mctx.drawImage(mapC, -(pos.x - W0) * MS, -(N1 - pos.y) * MS);
  if (window.__miniExtra) window.__miniExtra(mctx, (x, y) => [(x - pos.x) * MS, (pos.y - y) * MS], R / 2 - 8);
  mctx.rotate(heading);
  mctx.fillStyle = '#c8553d'; mctx.strokeStyle = '#fff'; mctx.lineWidth = 2.5;
  mctx.beginPath(); mctx.moveTo(0, -11); mctx.lineTo(8, 8); mctx.lineTo(0, 4); mctx.lineTo(-8, 8); mctx.closePath(); mctx.fill(); mctx.stroke();
  mctx.restore();
}
const big = $('big'), bigc = $('bigc'), chips = $('chips');
for (const [name, x, y] of D.places || []) {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = name;
  b.addEventListener('click', () => { if (window.__run && window.__run.active) return; teleport(x, y); toggleBig(); }); chips.appendChild(b);
}
function drawBig() {
  bigc.width = mapC.width; bigc.height = mapC.height; const x = bigc.getContext('2d');
  x.drawImage(mapC, 0, 0);
  x.textAlign = 'center'; x.lineJoin = 'round';
  for (const [name, px, py] of D.places || []) {
    const cx = (px - W0) * MS, cy = (N1 - py) * MS;
    x.fillStyle = '#1f2a33'; x.beginPath(); x.arc(cx, cy, 9, 0, 7); x.fill();
    x.font = '500 40px Fredoka, sans-serif'; x.lineWidth = 9; x.strokeStyle = 'rgba(251,246,234,.92)'; x.strokeText(name, cx, cy - 20); x.fillText(name, cx, cy - 20);
  }
  if (window.__bigExtra) window.__bigExtra(x, (X, Y) => [(X - W0) * MS, (N1 - Y) * MS]);
  const px = (pos.x - W0) * MS, py = (N1 - pos.y) * MS;
  x.fillStyle = 'rgba(200,85,61,.25)'; x.beginPath(); x.arc(px, py, 70, 0, 7); x.fill();
  x.fillStyle = '#c8553d'; x.strokeStyle = '#fff'; x.lineWidth = 5; x.beginPath(); x.arc(px, py, 20, 0, 7); x.fill(); x.stroke();
}
function toggleBig() {
  if (!playing) return;
  big.classList.toggle('on');
  if (big.classList.contains('on')) drawBig();
}
bigc.addEventListener('click', e => {
  const r = bigc.getBoundingClientRect();
  // object-fit: contain -> find drawn image box
  const s = Math.min(r.width / bigc.width, r.height / bigc.height), ox = r.left + (r.width - bigc.width * s) / 2, oy = r.top + (r.height - bigc.height * s) / 2;
  const mx = (e.clientX - ox) / s, my = (e.clientY - oy) / s;
  if (mx < 0 || my < 0 || mx > bigc.width || my > bigc.height) return;
  if (window.__run && window.__run.active) return;
  teleport(mx / MS + W0, N1 - my / MS); toggleBig();
});
$('bx').addEventListener('click', toggleBig);
big.addEventListener('click', e => { if (e.target === big) toggleBig(); });
mini.addEventListener('click', toggleBig);

// ---------- time of day
const clock = { t: 13.5, speed: 1 / 60 }; // game hours per real second (1 h per minute)
const nightWin = [];
function glowMap(t0, winter) { // 4x4 cells of the window texture; glass of some cells glows (in winter some hold advent stars and candles)
  const src = t0.image, w = src.width, h = src.height, sx = src.getContext('2d').getImageData(0, 0, w, h).data;
  const c = document.createElement('canvas'); c.width = w * 4; c.height = h * 4; const x = c.getContext('2d'); const id = x.createImageData(c.width, c.height), d = id.data;
  for (let cy = 0; cy < 4; cy++) for (let cx = 0; cx < 4; cx++) {
    const lit = hash(cx * 7 + cy * 13 + w) < .45, warm = hash(cx * 3 + cy * 11) < .7;
    if (!lit) continue;
    for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) {
      const i = (y * w + xx) * 4, r = sx[i], g = sx[i + 1], b = sx[i + 2];
      if (b > r + 6 && r + g + b < 420) { const o = (((cy * h + y) * c.width) + cx * w + xx) * 4; d[o] = 255; d[o + 1] = warm ? 205 : 230; d[o + 2] = warm ? 120 : 190; d[o + 3] = 255; }
    }
  }
  x.putImageData(id, 0, 0);
  if (winter) for (let cy = 0; cy < 4; cy++) for (let cx = 0; cx < 4; cx++) {
    const r = hash(cx * 5 + cy * 17 + w * 3); const ox = cx * w, oy = cy * h;
    if (r < .22) { // advent star
      const sx_ = ox + w * .5, sy_ = oy + h * .45, R = w * .16; x.fillStyle = '#ffcf7a'; x.beginPath();
      for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 - Math.PI / 2, rr = k % 2 ? R * .45 : R; x.lineTo(sx_ + Math.cos(a) * rr, sy_ + Math.sin(a) * rr); } x.fill();
    } else if (r < .42) { // seven-arm candle bridge on the sill
      const bx = ox + w * .5, by = oy + h * .78; x.fillStyle = '#ffd88a';
      for (let k = -3; k <= 3; k++) { const hh = (4 - Math.abs(k)) * h * .03; x.fillRect(bx + k * w * .055 - 1, by - hh - h * .06, 2, h * .06); x.beginPath(); x.arc(bx + k * w * .055, by - hh - h * .075, 1.6, 0, 7); x.fill(); }
      x.fillRect(bx - w * .2, by - h * .02, w * .4, 2);
    }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(.25, .25); t.colorSpace = THREE.SRGBColorSpace; return t;
}
for (const k in wallMats) {
  const m = wallMats[k]; if (!m.map || k === 'brick' || m.map.userData.mask) continue; // masked windows light up in the shader
  m.userData.glow = [glowMap(m.map), glowMap(m.map, true)]; m.emissiveMap = m.userData.glow[0]; m.emissive = new THREE.Color(0xffffff); m.emissiveIntensity = 0; m.needsUpdate = true; nightWin.push(m);
}
const hemi = scene.children.find(o => o.isHemisphereLight);
let KEYS = [ // hour, sky horizon, sky zenith, sun colour, sun intensity, hemi intensity, window glow
  [0, '#1a2440', '#0b1226', '#7d93c9', .25, .35, 1], [5, '#2a3150', '#121a33', '#8fa0cf', .3, .4, 1],
  [6.5, '#f3b58c', '#6f8fc0', '#ffb27a', 1.1, .8, .6], [8.5, '#dbeaf0', '#8fbfe0', '#fff0dc', 1.8, 1.3, 0],
  [15, '#dbeaf0', '#8fbfe0', '#fff2e0', 1.9, 1.35, 0], [16.5, '#ffd6b3', '#86a9d3', '#ffc48a', 1.9, 1.3, .1], [17.8, '#ffc49a', '#7f9fcf', '#ffb070', 1.5, 1.05, .4],
  [19, '#9c7fa6', '#2f3d6b', '#c28fa0', .5, .55, .9], [21, '#1f2a4a', '#0d1530', '#7d93c9', .25, .38, 1], [24, '#1a2440', '#0b1226', '#7d93c9', .25, .35, 1]];
const SUNTIMES = { vinter: [8.6, 14.9], var: [6, 19.2], sommar: [3.8, 22], host: [7.2, 17.4] };
function buildKeys() {
  const [sr, ss] = SUNTIMES[season.s], sum = season.s === 'sommar', N = sum ? ['#41507a', '#26345e', '#9aa9d6', .45, .6, .7] : ['#1a2440', '#131d3a', '#7d93c9', .25, .35, 1];
  const mid = (sr + ss) / 2;
  KEYS = [[0, ...N], [Math.max(.5, sr - 1.6), ...N], [sr, '#f3b58c', '#6f8fc0', '#ffb27a', 1.1, .8, .6], [sr + 1.6, '#dbeaf0', '#8fbfe0', '#fff0dc', 1.8, 1.3, 0], [Math.max(sr + 1.7, ss - 2.3), '#dbeaf0', '#8fbfe0', '#fff2e0', 1.9, 1.35, 0],
    [ss - 1.2, '#ffd6b3', '#86a9d3', '#ffc48a', 1.9, 1.3, .1], [ss - .1, '#ffc49a', '#7f9fcf', '#ffb070', 1.5, 1.05, .4], [Math.min(23.4, ss + 1.1), '#9c7fa6', '#2f3d6b', '#c28fa0', .5, .55, .9], [Math.min(23.7, ss + 2.6), ...N], [24, ...N]];
  if (season.s === 'vinter') KEYS.forEach(k => { if (k[4] > 1) k[4] *= .82; });
  window.__sun = { sr, ss, mid };
}
buildKeys();
const C1 = new THREE.Color(), C2 = new THREE.Color();
function lerpKey(t, i) { let a = KEYS[0], b = KEYS[1]; for (let k = 0; k < KEYS.length - 1; k++) if (t >= KEYS[k][0] && t <= KEYS[k + 1][0]) { a = KEYS[k]; b = KEYS[k + 1]; } const f = (t - a[0]) / ((b[0] - a[0]) || 1); return typeof a[i] === 'string' ? C1.set(a[i]).lerp(C2.set(b[i]), f).clone() : a[i] + (b[i] - a[i]) * f; }
const lampGlow = [];
let nightF = 0, frameN = 0;
function applyTime() {
  const t = clock.t;
  const hz = lerpKey(t, 1), zn = lerpKey(t, 2);
  if (STYLE === 'classic' || !GOLD) { sky.material.uniforms.h.value.copy(hz); sky.material.uniforms.z.value.copy(zn); scene.fog.color.copy(hz); }
  sun.color.copy(lerpKey(t, 3)); sun.intensity = lerpKey(t, 4) * (nightF > .9 ? 1.2 : 2.25) * (season.s === 'host' && LOOK.U.wet.value > .8 ? .45 : 1); hemi.intensity = lerpKey(t, 5) * (.80 + .30 * lerpKey(t, 6)); // the city's own light lifts the nights
  hemi.color.copy(C1.set('#eaf4ff').lerp(C2.set('#6f84c0'), Math.min(1, lerpKey(t, 6))));
  nightF = lerpKey(t, 6);
  for (const m of nightWin) m.emissiveIntensity = nightF * 1.1;
  for (const g of lampGlow) g.visible = nightF > .05;
  for (const g of lampPools) { g.material.opacity = Math.max(0, nightF - .15) * .55; g.visible = nightF > .15; }
  const sr = window.__sun.sr, ss = window.__sun.ss, el = t > sr && t < ss ? Math.sin((t - sr) / (ss - sr) * Math.PI) * (season.s === 'vinter' ? .45 : season.s === 'sommar' ? 1 : .75) : -1; // the moon takes over at night
  const az = (t - 7) / 12 * Math.PI; // rises in the east, stands in the south at one o'clock
  SUN_DIR.set(Math.cos(az), el > 0 ? Math.max(.14, el) : .55, Math.sin(az)).normalize();
  { const U = LOOK.U; U.night.value = nightF; U.winter.value = season.s === 'vinter' ? 1 : 0; U.hz.value.copy(hz); U.zn.value.copy(zn); U.sunC.value.copy(sun.color); U.sunD.value.copy(SUN_DIR); U.day.value = el > 0 ? Math.min(1, el * 4) * (1 - nightF * .8) : 0; }
  POST.P.ao = !isTouch && QUALITY !== 'låg'; POST.P.night.value = nightF; CARS.night.value = nightF; POST.env(renderer, scene, LOOK.U, season.s + Math.round(t * 2)); scene.environmentIntensity = .75;
  if (window.__indoor) { hemi.intensity = 1.55 - .25 * nightF; hemi.color.set(nightF > .5 ? '#ffe2bd' : '#fff1de'); sun.intensity = .55; sun.color.set('#ffe9cf'); scene.environmentIntensity = .5; } // lamps and white walls, whatever the hour outside
  water.material.color.set(C1.set(TS ? '#35697c' : '#5e9cc2').lerp(C2.set('#1c2f4f'), nightF * .85));
}
// ---------- shop signs with real names, entrance doors with house numbers
{
  const fgrid = new Map(); facadeE.forEach(e => gridAdd(fgrid, e[0], e[1], e[2], e[3], e));
  // nearest facade: returns { e, t (metres along), d, nx, ny (outward) }
  const nearestFacade = (x, y, maxD) => {
    let best = null;
    for (const e of near(fgrid, x, y)) {
      const ex = e[2] - e[0], ey = e[3] - e[1], len = Math.hypot(ex, ey), ux = ex / len, uy = ey / len;
      const t = Math.max(0, Math.min(len, (x - e[0]) * ux + (y - e[1]) * uy)), qx = e[0] + ux * t, qy = e[1] + uy * t, d = Math.hypot(x - qx, y - qy);
      if (d < maxD && (!best || d < best.d)) best = { e, t, d, len, ux, uy };
    }
    if (!best) return null;
    let nx = best.uy, ny = -best.ux; const mx = best.e[0] + best.ux * best.t, my = best.e[1] + best.uy * best.t;
    if (inBuildingQ(mx + nx * .8, my + ny * .8)) { nx = -nx; ny = -ny; }
    best.nx = nx; best.ny = ny; return best;
  };
  const occupied = new Map(); // facade -> [[t0, t1]] already used
  const claim = (e, t0, t1) => { const a = occupied.get(e) || []; if (a.some(([p, q]) => t0 < q + .3 && t1 > p - .3)) return false; a.push([t0, t1]); occupied.set(e, a); return true; };
  // a quad on a wall: centre (x, y), height y0..y1 above ground, width w, outward normal, uv rect
  const quad = (P_, UV, N_, x, y, nx, ny, ux, uy, w, z0, z1, off, u0, v0, u1, v1) => {
    const ox = x + nx * off, oy = y + ny * off, ax = ox - ux * w / 2, ay = oy - uy * w / 2, bx = ox + ux * w / 2, by = oy + uy * w / 2;
    // facing outward: left-to-right as seen from the street is along -u when the normal is (uy, -ux)
    const flip = (nx * uy - ny * ux) < 0;
    const L_ = flip ? [bx, by] : [ax, ay], R_ = flip ? [ax, ay] : [bx, by];
    P_.push(L_[0], z0, -L_[1], R_[0], z0, -R_[1], R_[0], z1, -R_[1], L_[0], z0, -L_[1], R_[0], z1, -R_[1], L_[0], z1, -L_[1]);
    UV.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
    for (let k = 0; k < 6; k++) N_.push(nx, 0, -ny);
  };
  // --- shop signs
  const SKIP = /^(office|craft|amenity:(kindergarten|school|parcel_locker|social_facility|hospital|clinic|doctors|driving_school|post_box|recycling|toilets|parking|bicycle_rental|charging_station|fuel|place_of_worship|community_centre|police|townhall|university|college|library|grave_yard))/;
  const BRAND = [[/^ica\b/i, '#e3000b', '#ffffff'], [/^coop\b/i, '#00a142', '#ffffff'], [/^hemköp/i, '#e2001a', '#ffffff'], [/^lidl/i, '#0050aa', '#fff000'], [/^willys/i, '#e30613', '#ffffff'],
    [/systembolaget/i, '#00663a', '#ffffff'], [/^apotek(et)?\b/i, '#00805f', '#ffffff'], [/apotek hjärtat/i, '#e2001a', '#ffffff'], [/kronans apotek/i, '#003b71', '#ffffff'], [/pressbyrån/i, '#16448b', '#f6c900'],
    [/7-eleven/i, '#00704a', '#ffffff'], [/^max\b/i, '#d62300', '#ffffff'], [/mcdonald/i, '#da291c', '#ffc72c'], [/espresso house/i, '#5a1e2b', '#ffffff'], [/^joe & the juice/i, '#e85d9e', '#ffffff'],
    [/burger king/i, '#d62300', '#f5ebdc'], [/^subway/i, '#008c15', '#ffc600'], [/^pizza hut/i, '#c8102e', '#ffffff'], [/^(sushi|.*sushi)/i, '#262b33', '#f6f1e6'], [/handelsbanken/i, '#0060a7', '#ffffff'], [/^seb\b/i, '#41b14c', '#ffffff'], [/swedbank/i, '#ee7023', '#ffffff'], [/^nordea/i, '#0000a0', '#ffffff']];
  const CAT = { 'amenity:restaurant': ['#2f5a45', '#f7efd9'], 'amenity:cafe': ['#f3e6cc', '#5a3b28'], 'amenity:fast_food': ['#d9573f', '#ffffff'], 'amenity:pub': ['#23354a', '#f2c46d'], 'amenity:bar': ['#3a2846', '#f2c46d'],
    'amenity:ice_cream': ['#f6c7d3', '#7a2f46'], 'shop:hairdresser': ['#e7a7b5', '#3b2430'], 'shop:beauty': ['#f2d0d6', '#5a2f3a'], 'shop:bakery': ['#c8873f', '#fff6e3'], 'shop:florist': ['#7bb39b', '#ffffff'],
    'shop:clothes': ['#2b2f36', '#ffffff'], 'shop:books': ['#5d8fa8', '#ffffff'], 'shop:kiosk': ['#16448b', '#f6c900'], 'shop:convenience': ['#3f6e4f', '#ffffff'], 'amenity:pharmacy': ['#00805f', '#ffffff'], 'amenity:dentist': ['#f4f6f8', '#2a5f8a'] };
  const SOFT = [['#f4efe3', '#2b2f36'], ['#2f4a63', '#ffffff'], ['#6b4f7a', '#ffffff'], ['#f0c36d', '#2b2f36'], ['#3f454d', '#f4efe3'], ['#b5473a', '#ffffff']];
  const styleOf = (name, cat, i) => { for (const [re, bg, fg] of BRAND) if (re.test(name)) return [bg, fg, 1]; return [...(CAT[cat] || SOFT[Math.floor(hash(i * 13) * SOFT.length)]), 0]; };
  try { await Promise.race([document.fonts.load('600 40px Fredoka'), new Promise(r => setTimeout(r, 1500))]); } catch (e) { }
  const AW = 2048, CW = 512, RH = 56, COLS = AW / CW, ROWS = Math.floor(AW / RH), PER = COLS * ROWS;
  const atlases = []; const atlasCtx = () => { const c = document.createElement('canvas'); c.width = AW; c.height = AW; const x = c.getContext('2d'); atlases.push({ c, x, P: [], UV: [], N: [] }); return atlases.at(-1); };
  const meas = document.createElement('canvas').getContext('2d');
  const boards = []; let n = 0;
  const list = (D.signsAll || []).filter(q => q[2] && !SKIP.test(q[3] || ''));
  list.forEach((q, i) => {
    const [x, y, name, cat] = q, f = nearestFacade(x, y, 14); if (!f || !f.e[5] || f.e[6] !== 0) return;
    let label = name.replace(/\s*[-–]\s*Stockholm.*$/i, '').replace(/,.*$/, '').trim(); if (label.length > 30) label = label.slice(0, 29) + '…';
    meas.font = '600 40px Fredoka, sans-serif'; const tw = meas.measureText(label).width;
    const h = .5, w = Math.min(Math.max(1.4, (tw + 40) / RH * h), 4.8, f.len - .4);
    let t = Math.max(w / 2 + .2, Math.min(f.len - w / 2 - .2, f.t)); if (!claim(f.e, t - w / 2, t + w / 2)) { const t2 = t + w + .5; if (t2 + w / 2 > f.len - .2 || !claim(f.e, t2 - w / 2, t2 + w / 2)) return; t = t2; }
    const [bg, fg] = styleOf(label, cat, i);
    if (n % PER === 0) atlasCtx(); const A = atlases.at(-1), k = n % PER, cx = (k % COLS) * CW, cy = Math.floor(k / COLS) * RH; n++;
    const pxW = Math.min(CW - 4, Math.round(w / h * RH));
    A.x.fillStyle = bg; A.x.beginPath(); A.x.roundRect(cx + 1, cy + 1, pxW, RH - 2, 10); A.x.fill();
    A.x.strokeStyle = 'rgba(255,255,255,.35)'; A.x.lineWidth = 2; A.x.beginPath(); A.x.roundRect(cx + 5, cy + 5, pxW - 8, RH - 10, 7); A.x.stroke();
    A.x.fillStyle = fg; A.x.textAlign = 'center'; A.x.textBaseline = 'middle'; let fs = 40; do { A.x.font = `600 ${fs}px Fredoka, sans-serif`; fs -= 2; } while (A.x.measureText(label).width > pxW - 24 && fs > 14);
    A.x.fillText(label, cx + 1 + pxW / 2, cy + RH / 2 + 2);
    const e = f.e, mx = e[0] + f.ux * t, my = e[1] + f.uy * t, z0 = e[4] + e[5] + .12;
    quad(A.P, A.UV, A.N, mx, my, f.nx, f.ny, f.ux, f.uy, w, z0, z0 + h, .09, (cx + 1) / AW, 1 - (cy + RH - 1) / AW, (cx + 1 + pxW) / AW, 1 - (cy + 1) / AW);
    boards.push([mx + f.nx * .045, my + f.ny * .045, z0 + h / 2, Math.atan2(f.nx, -f.ny), w + .08, h + .08, bg]);
  });
  for (const A of atlases) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(A.P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(A.UV, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(A.N, 3));
    const t = new THREE.CanvasTexture(A.c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
    const m = new THREE.MeshLambertMaterial({ map: t, emissiveMap: t, emissive: new THREE.Color(0x8a8a8a), emissiveIntensity: 0, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; scene.add(mesh); nightWin.push(m);
  }
  // thin board behind each sign
  instanced(new THREE.BoxGeometry(1, 1, .06), new THREE.MeshLambertMaterial({ color: 0xffffff }), boards, it => { M4.compose(V3.set(it[0], it[2], -it[1]), Q4.setFromAxisAngle(Y_UP, it[3]), S3.set(it[4], it[5], 1)); }, it => col(it[6]).multiplyScalar(.7));
  window.__nShopSigns = n;

  // --- doors and house numbers
  const DOOR_C = ['#2f5a45', '#6b2e2a', '#2f4a63', '#7a5232', '#3b3f45', '#8a6a3a', '#355e6b'].map(col);
  const doors = [], plates = [], numTex = new Map();
  for (const [x, y, type, hn] of D.doors || []) {
    if (type === 3) continue;
    const f = nearestFacade(x, y, 3.5); if (!f) continue;
    const t = Math.max(.8, Math.min(f.len - .8, f.t)); if (!claim(f.e, t - .65, t + .65)) continue;
    const mx = f.e[0] + f.ux * t, my = f.e[1] + f.uy * t, gz = hAt(mx, my);
    doors.push([mx, my, gz, Math.atan2(f.ux, f.uy), f.nx, f.ny, DOOR_C[Math.floor(hash(Math.round(x * 7 + y * 3)) * DOOR_C.length)], type === 2]);
    if (hn && hn.length <= 6) plates.push([mx, my, gz, f, hn]);
  }
  const frameGeo = merged([
    [new THREE.BoxGeometry(1.3, 2.55, .1).translate(0, 1.27, 0), () => col('#efe7d6')],
    [new THREE.BoxGeometry(.95, .32, .1).translate(0, 2.27, .035), () => col('#9fc3d1')],
    [new THREE.BoxGeometry(1.4, .12, .4).translate(0, .06, .15), () => col('#b9b3a8')]]);
  const panelGeo = merged([[new THREE.BoxGeometry(1.05, 2.0, .1).translate(0, 1.04, .04), () => col('#ffffff')], [new THREE.BoxGeometry(.85, .7, .02).translate(0, 1.45, .1), () => col('#e6e6e6')], [new THREE.BoxGeometry(.85, .7, .02).translate(0, .55, .1), () => col('#e6e6e6')]]);
  const knob = merged([[new THREE.BoxGeometry(.07, .22, .07).translate(.38, 1.05, .12), () => col('#d9b45a')]]);
  const placeDoor = it => { M4.compose(V3.set(it[0] + it[4] * .02, it[2] - .02, -(it[1] + it[5] * .02)), Q4.setFromAxisAngle(Y_UP, Math.atan2(it[4], -it[5])), S3.set(1, 1, 1)); };
  instanced(frameGeo, new THREE.MeshLambertMaterial({ vertexColors: true }), doors, placeDoor);
  instanced(panelGeo, new THREE.MeshLambertMaterial({ vertexColors: true }), doors, placeDoor, it => it[6]);
  instanced(knob, new THREE.MeshLambertMaterial({ vertexColors: true }), doors, placeDoor);
  // house number plates: blue enamel with white digits, one shared atlas
  const uniq = [...new Set(plates.map(p => p[4]))], NC = 128, NR = 64, PC = 2048 / NC;
  const nc = document.createElement('canvas'); nc.width = 2048; nc.height = Math.max(64, Math.ceil(uniq.length / PC) * NR); const nx_ = nc.getContext('2d');
  uniq.forEach((hn, i) => { const cx = (i % PC) * NC, cy = Math.floor(i / PC) * NR; nx_.fillStyle = '#1d4f91'; nx_.beginPath(); nx_.roundRect(cx + 2, cy + 2, NC - 4, NR - 4, 12); nx_.fill(); nx_.strokeStyle = '#ffffff'; nx_.lineWidth = 3; nx_.beginPath(); nx_.roundRect(cx + 7, cy + 7, NC - 14, NR - 14, 8); nx_.stroke(); nx_.fillStyle = '#ffffff'; nx_.textAlign = 'center'; nx_.textBaseline = 'middle'; nx_.font = `600 ${hn.length > 3 ? 30 : 40}px Fredoka, sans-serif`; nx_.fillText(hn, cx + NC / 2, cy + NR / 2 + 2); numTex.set(hn, [cx, cy]); });
  const PP = [], PU = [], PN = [];
  for (const [mx, my, gz, f, hn] of plates) { const [cx, cy] = numTex.get(hn); quad(PP, PU, PN, mx + f.ux * 0, my + f.uy * 0, f.nx, f.ny, f.ux, f.uy, .5, gz + 2.7, gz + 2.95, .07, cx / 2048, 1 - (cy + NR) / nc.height, (cx + NC) / 2048, 1 - cy / nc.height); }
  if (PP.length) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(PP, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(PU, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(PN, 3));
    const t = new THREE.CanvasTexture(nc); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
    const m = new THREE.MeshLambertMaterial({ map: t, emissiveMap: t, emissive: new THREE.Color(0x777777), emissiveIntensity: 0, side: THREE.DoubleSide }); scene.add(new THREE.Mesh(g, m)); nightWin.push(m);
  }
  window.__nDoors = [doors.length, plates.length];
}
// lamp halos
{
  const halo = LOOK.halo();
  scene.traverse(o => { if (o.isInstancedMesh && o.material.color && o.material.color.getHex() === 0xfff3cf) {
    o.geometry.computeBoundingBox(); const cc = o.geometry.boundingBox.getCenter(new THREE.Vector3()); const g = new THREE.InstancedMesh(new THREE.SphereGeometry(1.25, 14, 10).translate(cc.x, cc.y, cc.z), halo, o.count);
    for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M4); g.setMatrixAt(i, M4); } g.frustumCulled = o.frustumCulled; g.boundingSphere = o.boundingSphere; lampGlow.push(g);
  } });
  lampGlow.forEach(g => scene.add(g));
}
// pools of warm light on the ground under every street lamp, fading in at dusk
const lampPools = [];
{
  const L = D.lamps || [];
  if (L.length) {
    // one light map over the island: ground, pavements and house walls all read it, so the light has no edges and climbs the facades
    const q = .6, c = document.createElement('canvas'); c.width = Math.ceil((W1 - W0) * q); c.height = Math.ceil((N1 - N0) * q); const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'lighter';
    const dot = document.createElement('canvas'); dot.width = dot.height = 32; { const d = dot.getContext('2d'), gr = d.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(190,190,190,1)'); gr.addColorStop(.25, 'rgba(140,140,140,1)'); gr.addColorStop(.6, 'rgba(48,48,48,1)'); gr.addColorStop(1, 'rgba(0,0,0,1)'); d.fillStyle = gr; d.fillRect(0, 0, 32, 32); }
    L.forEach(l => {
      let [x, y, k] = l;
      if (k === 1) { const nr = nearestRoad(x, y, [0]); if (nr) { const d = Math.hypot(nr.cx - x, nr.cy - y) || 1; x += (nr.cx - x) / d * 2.2; y += (nr.cy - y) / d * 2.2; } } // the head of a bent mast hangs over the street
      const r = (k === 2 ? 17 : 14) * q; g.drawImage(dot, (x - W0) * q - r, (N1 - y) * q - r, r * 2, r * 2);
    });
    for (const l of (D.plan || {}).dl || []) for (const e of [-1, 1]) { const x = l[0] - Math.cos(l[2]) * 2.75 * e, y = l[1] + Math.sin(l[2]) * 2.75 * e, r = 16 * q; g.drawImage(dot, (x - W0) * q - r, (N1 - y) * q - r, r * 2, r * 2); }
    for (const l of DKD.lamps) { const x = l[0] + Math.sin(l[3]) * 2.4, y = l[1] - Math.cos(l[3]) * 2.4, r = 17 * q; g.drawImage(dot, (x - W0) * q - r, (N1 - y) * q - r, r * 2, r * 2); }
    const t = new THREE.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; LOOK.U.lamp.value = t; LOOK.U.lampR.value.set(W0, N0, W1 - W0, N1 - N0);
  }
}

// ---------- seasons: snow, bare trees and christmas lights in winter, blossom in spring, colours in autumn
const weather = { snow: true, t: 150 };
const xmas = [];
{
  // christmas lights in street trees
  const pos = [];
  for (const [x, y, i] of streetTrees) {
    const s = .8 + rng(i, 1) * .5, g = hAt(x, y);
    for (let k = 0; k < 24; k++) { const a = hash(i * 41 + k) * 6.28, h = .2 + hash(i * 7 + k * 3) * .8, r = (1.1 + h * .9) * s; pos.push(x + Math.cos(a) * r * .8, g + (3.4 + h * 2.4) * s, -(y + Math.sin(a) * r * .8)); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const pm = new THREE.PointsMaterial({ color: 0xffd27a, size: .2, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const pts = new THREE.Points(g, pm); pts.frustumCulled = false; scene.add(pts); xmas.push(pts);
  // the christmas tree on Kungsholms torg
  const tx = (D.spawn || [0, 0])[0] + 9, ty = (D.spawn || [0, 0])[1] + 3, tg = hAt(tx, ty);
  const SX = TREES.spruce(8), tree = new THREE.Mesh(SX.leaf, SPRUCE_M); { const tw = new THREE.Mesh(SX.wood, SPRUCE_W); tree.add(tw); } tree.scale.set(2.3, 2.6, 2.3); tree.position.set(tx, tg - .1, -ty); tree.castShadow = true; scene.add(tree); xmas.push(tree);
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(.55, 0), new THREE.MeshBasicMaterial({ color: 0xffd35a })); star.position.set(tx, tg + 17.4, -ty); scene.add(star); xmas.push(star);
  const tp = []; for (let k = 0; k < 260; k++) { const h = hash(k * 3) , a = k * 2.4, r = (1 - h) * 4.6 + .3; tp.push(tx + Math.cos(a) * r, tg + 1.5 + h * 14.5, -(ty + Math.sin(a) * r)); }
  const tgm = new THREE.BufferGeometry(); tgm.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3));
  const tl = new THREE.Points(tgm, pm); tl.frustumCulled = false; scene.add(tl); xmas.push(tl);
  const e = [tx - 2.2, ty, tx + 2.2, ty]; e.tree = 1; e.gap = 1; window.__xmasEdge = e; edges.push(e); gridAdd(grid, e[0], e[1], e[2], e[3], e);
  window.__xmasMat = pm;
}
// falling snow and leaves around the camera
const flakes = (() => {
  const N = isTouch ? 1500 : 3500, p = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { p[i * 3] = (hash(i * 3) - .5) * 70; p[i * 3 + 1] = hash(i * 5) * 34; p[i * 3 + 2] = (hash(i * 7) - .5) * 70; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const dot = document.createElement('canvas'); dot.width = dot.height = 32; { const x = dot.getContext('2d'), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.45, 'rgba(255,255,255,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32); }
  const m = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: .16, map: new THREE.CanvasTexture(dot), transparent: true, opacity: .95, depthWrite: false, alphaTest: .02 })); m.frustumCulled = false; scene.add(m); return m; // soft round flakes, not squares
})();
const leaves = (() => {
  const N = 260, p = new Float32Array(N * 3), c = new Float32Array(N * 3), pal = ['#e8a33a', '#d9782f', '#f0c64a', '#c4552e'].map(col);
  for (let i = 0; i < N; i++) { p[i * 3] = (hash(i * 3 + 1) - .5) * 60; p[i * 3 + 1] = hash(i * 5 + 1) * 12; p[i * 3 + 2] = (hash(i * 7 + 1) - .5) * 60; const q = pal[i % 4]; c[i * 3] = q.r; c[i * 3 + 1] = q.g; c[i * 3 + 2] = q.b; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ size: .24, vertexColors: true, map: (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.translate(32, 32); x.rotate(.6); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(0, -28); x.bezierCurveTo(20, -14, 17, 12, 0, 24); x.bezierCurveTo(-17, 12, -20, -14, 0, -28); x.fill(); x.strokeStyle = '#a98'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, -22); x.lineTo(0, 31); x.stroke(); return new THREE.CanvasTexture(c); })(), alphaTest: .4 })); m.frustumCulled = false; scene.add(m); return m;
})();
window.__weather = (dt, T) => {
  if ((weather.t -= dt) < 0) { weather.t = 90 + Math.random() * 200; weather.snow = Math.random() < .6; }
  const indoors = !!(window.__ow && window.__ow.room);
  flakes.visible = season.s === 'vinter' && weather.snow && !indoors && !window.__cine;
  leaves.visible = season.s === 'host' && !indoors; if (leaves.visible) leaves.material.color.setScalar(1 - .82 * nightF);
  const cam = camera.position;
  if (flakes.visible) { const a = flakes.geometry.attributes.position.array; for (let i = 0; i < a.length; i += 3) { a[i + 1] -= dt * (1 + (i % 7) * .08); a[i] += Math.sin(T + i) * dt * .3; if (a[i + 1] < 0) a[i + 1] += 34; } flakes.geometry.attributes.position.needsUpdate = true; flakes.position.set(Math.round(cam.x / 70) * 70, Math.max(0, cam.y - 18), Math.round(cam.z / 70) * 70); }
  if (leaves.visible) { const a = leaves.geometry.attributes.position.array; for (let i = 0; i < a.length; i += 3) { a[i + 1] -= dt * .7; a[i] += Math.sin(T * 1.3 + i) * dt * .8; a[i + 2] += Math.cos(T + i) * dt * .5; if (a[i + 1] < 0) a[i + 1] += 12; } leaves.geometry.attributes.position.needsUpdate = true; leaves.position.set(cam.x, hAt(pos.x, pos.y), cam.z); }
  if (window.__xmasMat) window.__xmasMat.opacity = .35 + nightF * .65;
};
const SEASON_NAMES = { vinter: 'Vinter', var: 'Vår', sommar: 'Sommar', host: 'Höst' };
function applySeason() {
  buildKeys(); drawGround(); GMASK.ready = true;
  SNOW.value = season.s === 'vinter' ? .95 : 0;
  const winter = season.s === 'vinter', pal = SEASON_CROWN[season.s];
  if (FARC) FARC.season(pal, rng);
  TREES.treeSeason(season.s);
  for (const c of [...treeSets.crowns, ...(treeSets.stand || [])]) { if (!treeSets.stand || !treeSets.stand.includes(c)) c.ref.meshes.forEach(m => m.visible = !winter); c.list.forEach((t, i) => { const a = c.ref.at[i]; a.m.setColorAt(a.j, col(TREES.crownColour(c.k, season.s, rng(t[2], 11)))); }); c.ref.meshes.forEach(m => { if (m.instanceColor) m.instanceColor.needsUpdate = true; }); }
  for (const b of treeSets.bare) b.meshes.forEach(m => m.visible = winter);
  for (const L of POLL.sets) { L.meshes.forEach(m => { m.visible = !winter; if (!winter) m.material.color.set(POLL[season.s]); }); }
  for (const L of LILAC.sets) { L.ref.meshes.forEach(m => m.visible = !winter); if (!winter) { const pal = LILAC[season.s]; L.items.forEach((l, i) => { const a = L.ref.at[i]; a.m.setColorAt(a.j, col(pal[l[2]])); }); L.ref.meshes.forEach(m => { if (m.instanceColor) m.instanceColor.needsUpdate = true; }); } }
  for (const o of xmas) o.visible = winter; if (window.__xmasEdge) window.__xmasEdge.gap = winter ? 0 : 1; // no tree, nothing to walk into
  for (const m of nightWin) if (m.userData.glow) { m.emissiveMap = m.userData.glow[winter ? 1 : 0]; m.needsUpdate = true; }
  applyTime();
  const b = document.getElementById('sea'); if (b) b.textContent = SEASON_NAMES[season.s];
}

// ---------- pedestrians
const CROWD = CH ? await initCrowd(scene, 'assets/people/') : null;
const walkers = window.__walkList = [];
{
  // people keep to the pavements, the park paths and the promenade by the water (lines from nivaer/filer.py), and cross at the zebra crossings
  const routes = D.walk.map(w => { const p = []; for (let i = 0; i < w.p.length; i += 2) p.push([w.p[i], w.p[i + 1]]); return { p, c: cumOf(p), m: w.m, w: w.w, path: w.m.length < 2, x: [] }; });
  for (const e of D.wx || []) { routes[e[0]].x.push([e[1], routes[e[2]], e[3]]); routes[e[2]].x.push([e[3], routes[e[0]], e[1]]); }
  const lens = routes.map(r => r.c.at(-1)), wt = routes.map((r, i) => lens[i] * r.w), total = wt.reduce((a, b) => a + b, 0), N = 700;
  const COATS = ['#2f4a63', '#c8553d', '#3f6e4f', '#e3a63b', '#6b4f7a', '#1f2a33', '#8a9aa6', '#b5473a', '#d9c6a3', '#4f7f9a'].map(col);
  const HATS = ['#e3a63b', '#c8553d', '#f4f1ea', '#2f4a63', '#3f6e4f', '#d7b8e0'].map(col);
  for (let i = 0; i < N; i++) {
    let x = hash(i * 17 + 3) * total, k = 0; while (k < routes.length - 1 && x > wt[k]) x -= wt[k++];
    const r = routes[k]; walkers.push({ r, L: lens[k], s: x / r.w, dir: hash(i * 5) < .5 ? 1 : -1, side: hash(i * 9), v: .9 + hash(i * 29) * .7, coat: COATS[i % COATS.length], hat: HATS[(i * 7) % HATS.length], ph: hash(i) * 6, night: hash(i * 31) < .25, x: 0, y: 0, a: 0 });
  }
  // joggers on the promenade along Norr Mälarstrand, at an easy pace
  if (D.jog) { const p = P(D.jog), c = cumOf(p), L = c.at(-1); for (let i = 0; i < 16; i++) walkers.push({ jog: true, r: { p, c, m: [.95], w: 2, path: true, x: [] }, L, s: L * (i + hash(i * 61) * .8) / 16, dir: i % 2 ? 1 : -1, side: i % 2 ? .1 + hash(i * 3) * .3 : .6 + hash(i * 3) * .3, v: 2.5 + hash(i * 23) * .9, coat: COATS[i % COATS.length], hat: HATS[i % HATS.length], ph: hash(i) * 6, night: false, x: 0, y: 0, a: 0 }); }
  const HS = TS ? 1.16 : 1, NG = npcGeos(HS), VC = () => new THREE.MeshLambertMaterial({ vertexColors: true });
  const body = new THREE.InstancedMesh(NG.body, VC(), walkers.length), legs = new THREE.InstancedMesh(NG.legs, VC(), walkers.length), shoes = new THREE.InstancedMesh(NG.shoes, VC(), walkers.length);
  const head = new THREE.InstancedMesh(NG.head, VC(), walkers.length), hair = new THREE.InstancedMesh(NG.hair, VC(), walkers.length), hat = new THREE.InstancedMesh(NG.beanie, VC(), walkers.length);
  walkers.forEach((w, i) => { w.beanie = hash(i * 41) < .3; body.setColorAt(i, w.coat); hat.setColorAt(i, w.hat); head.setColorAt(i, SKIN_T[Math.floor(hash(i * 43) * SKIN_T.length)]); hair.setColorAt(i, NPC_HAIR[Math.floor(hash(i * 47) * NPC_HAIR.length)]); legs.setColorAt(i, NPC_PANTS[Math.floor(hash(i * 53) * NPC_PANTS.length)]); });
  const parts4 = [body, legs, head, hat, hair, shoes];
  parts4.forEach(m => { m.castShadow = true; m.frustumCulled = false; scene.add(m); });
  const at = w => { const r = w.r, q = pathAt(r.p, r.c, w.s); let o; if (r.path) o = (w.side * 2 - 1) * r.m[0]; else { const f = w.s / (r.c.at(-1) || 1) * (r.m.length - 1), i = Math.min(r.m.length - 2, Math.floor(f)), m = r.m[i] + (r.m[i + 1] - r.m[i]) * (f - i); o = m * (.15 + .8 * w.side); }
    if (w.o === undefined || Math.abs(w.o - o) > 4) w.o = o; w.o += (o - w.o) * .06; return [q[0] - q[3] * w.o, q[1] + q[2] * w.o, Math.atan2(q[2], q[3])]; };
  const hide = new THREE.Matrix4().makeScale(0, 0, 0);
  // the people closest to you are full animated characters, drawn from a pool; the rest stay simple
  const POOL = CH ? (isTouch || QUALITY === 'låg' ? 12 : QUALITY === 'hög' ? 40 : 28) : 0, pool = [];
  for (let k = 0; k < POOL; k++) { const c = CH.make(npcLook(k * 7 + 3)); c.group.visible = false; scene.add(c.group); pool.push({ c, w: null }); }
  const jpool = []; if (POOL && D.jog) for (let k = 0; k < (isTouch ? 3 : 6); k++) { const f = k % 2, P = (a, i) => a[i % a.length]; const c = CH.make({ fem: !!f, mix: { face: P(MIX_FACE[f], k >> 1), beard: k === 2, head: P(MIX_HEAD[f], (k >> 1) + 1), body: f ? 'Female_Adult_01' : 'Male_Adult_10', hair: P(MIX_HAIR, k + 1), skin: P(MIX_SKIN, [1, 0, 2, 1, 0, 3][k]), sport: [[.03, .14, .42], [.75, .09, .16], [.55, .62, .04], [.02, .32, .30], [.42, .43, .45], [.62, .20, .02]][k] } }); c.group.visible = false; scene.add(c.group); jpool.push({ c, w: null }); }
  // people follow you around: those far away are moved to pavements just out of sight, most of them to the bigger streets
  const spots = []; routes.forEach((r, k) => { for (let q = 6; q < lens[k] - 4; q += 12) { const c = pathAt(r.p, r.c, q); spots.push([c[0], c[1], r, lens[k], q, r.w >= 8 ? 1 : r.w === 2 ? .7 : .35]); } });
  let lastX = 1e9, lastY = 1e9;
  const flock = (px, py) => {
    const jump = Math.hypot(px - lastX, py - lastY) > 60; lastX = px; lastY = py; const want = nightF > .7 ? 12 : isTouch ? 26 : 44, far = []; let n = 0;
    for (const w of walkers) { const d = Math.hypot(w.x - px, w.y - py); if (d < 125) { if (nightF < .7 || w.night) n++; } else if (d > 270 && !w.char && !w.jog && (nightF < .7 || w.night)) far.push(w); }
    if (n >= want || !far.length) return; const near = spots.filter(q => { const d = Math.hypot(q[0] - px, q[1] - py); return d < 115 && d > (jump ? 4 : 55); }); if (!near.length) return;
    for (let k = 0, t = 0; k < (jump ? want - n : 3) && t < 400 && far.length; t++) { const q = near[Math.floor(Math.random() * near.length)]; if (Math.random() > q[5]) continue;
      const w = far.pop(); w.r = q[2]; w.L = q[3]; w.s = q[4] + Math.random() * 6; w.side = Math.random(); w.o = undefined; w.cr = null; const c = at(w); w.x = c[0]; w.y = c[1]; k++; }
  };
  let poolT = 0;
  const assign = (px, py) => { flock(px, py);
    const near = []; walkers.forEach(w => { const d = Math.hypot(w.x - px, w.y - py); if (!w.jog && d < 80 && (nightF < .7 || w.night)) near.push([d, w]); });
    near.sort((a, b) => a[0] - b[0]); const want = new Set(near.slice(0, POOL).map(q => q[1]));
    for (const p of pool) if (p.w && !want.has(p.w)) { p.w.char = null; p.w = null; p.c.group.visible = false; }
    for (const w of want) if (!w.char) { const p = pool.find(p => !p.w); if (!p) break; p.w = w; w.char = p.c; p.c.group.visible = true; }
    for (const p of jpool) if (p.w && (Math.hypot(p.w.x - px, p.w.y - py) > 130 || nightF > .7)) { p.w.char = null; p.w = null; p.c.group.visible = false; }
    if (nightF < .7) for (const w of walkers) if (w.jog && !w.char && Math.hypot(w.x - px, w.y - py) < 110) { const p = jpool.find(p => !p.w); if (!p) break; p.w = w; w.char = p.c; p.c.group.visible = true; }
  };
  window.__walkers = (dt, px, py) => {
    if (CROWD) CROWD.begin();
    if (POOL && (poolT -= dt) < 0) { poolT = .4; assign(px, py); }
    walkers.forEach((w, i) => {
      const show = Math.abs(w.x - px) < 260 && Math.abs(w.y - py) < 260 && (nightF < .7 || w.night);
      if (w.cr) { const c = w.cr; c.t += w.v * dt; const f = Math.min(1, c.t / c.l); w.x = c.a[0] + (c.b[0] - c.a[0]) * f; w.y = c.a[1] + (c.b[1] - c.a[1]) * f; w.a = Math.atan2(c.b[0] - c.a[0], c.b[1] - c.a[1]); if (f >= 1) { w.r = c.r; w.L = c.r.c.at(-1); w.s = c.s; w.o = 0; w.dir = Math.random() < .5 ? 1 : -1; w.cr = null; w.rest = w.v * 20; } }
      else { const s0 = w.s; w.s += w.dir * w.v * dt; if (show && w.r.x.length && !((w.rest = (w.rest || 0) - w.v * dt) > 0)) for (const x of w.r.x) if ((s0 - x[0]) * (w.s - x[0]) <= 0) { if (Math.random() < .4) { const b = pathAt(x[1].p, x[1].c, x[2]); w.cr = { a: [w.x, w.y], b: [b[0], b[1]], l: Math.hypot(b[0] - w.x, b[1] - w.y) || 1, t: 0, r: x[1], s: x[2] }; if (w.cr.l > 32) w.cr = null; } break; } }
      if (w.s > w.L) { w.s = w.L; w.dir = -1; } if (w.s < 0) { w.s = 0; w.dir = 1; }
      if (w.dodge) { w.dodge.t -= dt; w.dk = (w.dk || 0) + ((w.dodge.t > 0 ? w.dodge.o : 0) - (w.dk || 0)) * Math.min(1, dt * 4); if (w.dodge.t < -1.5) { w.dodge = null; w.dk = 0; } }
      const q = w.cr ? [w.x, w.y, w.a] : at(w); if (w.dk) { q[0] += Math.cos(q[2]) * -w.dk * 0 + (Math.cos(w.dA ?? (w.dA = heading)) * -w.dk); q[1] += Math.sin(w.dA) * w.dk; } else w.dA = undefined; w.x = q[0]; w.y = q[1]; w.a = q[2] + (w.dir < 0 && !w.cr ? Math.PI : 0); if (w.char && !w.cr) { const c = w.cq || (w.cq = { x: 0, y: 0, lv: null, ox: 0, oy: 0 }); c.x = w.x; c.y = w.y; collide(c, .32); const k = Math.min(1, dt * 5); c.ox += (Math.max(-1.2, Math.min(1.2, c.x - w.x)) - c.ox) * k; c.oy += (Math.max(-1.2, Math.min(1.2, c.y - w.y)) - c.oy) * k; w.x += c.ox; w.y += c.oy; } // step round trunks, bins and signs
      if (Math.hypot(w.x - px, w.y - py) < .9) { w.dir = -w.dir; }
      if (!show) { parts4.forEach(m => m.setMatrixAt(i, hide)); return; }
      if (w.char) { parts4.forEach(m => m.setMatrixAt(i, hide)); const g = w.char.group; g.position.set(w.x, hGo(w.x, w.y, w.a), -w.y); g.rotation.y = Math.PI - w.a; animateChar(w.char, { dt, speed: w.v, npc: !w.jog }); return; }
      if (CROWD) { parts4.forEach(m => m.setMatrixAt(i, hide)); CROWD.add(w.x, hGo(w.x, w.y, w.a), -w.y, Math.PI - w.a, i, 'w' + (Math.floor(((w.dir > 0 ? w.s : w.L - w.s) / 1.3 + w.ph) * 4) & 3)); return; }
      const bob = Math.abs(Math.sin(w.s * 2.6 + w.ph)) * .05;
      M4.compose(V3.set(w.x, hAt(w.x, w.y) + bob, -w.y), Q4.setFromAxisAngle(Y_UP, Math.PI - w.a), S3.set(1, 1, 1));
      body.setMatrixAt(i, M4); head.setMatrixAt(i, M4); hair.setMatrixAt(i, M4); hat.setMatrixAt(i, w.beanie ? M4 : hide);
      M4.compose(V3.set(w.x, hAt(w.x, w.y), -w.y), Q4.setFromAxisAngle(Y_UP, Math.PI - w.a), S3.set(1, .9 + Math.sin(w.s * 2.6 + w.ph) * .1, 1)); legs.setMatrixAt(i, M4); shoes.setMatrixAt(i, M4);
    });
    window.__crossing = walkers.filter(w => w.cr && Math.abs(w.x - px) < 260 && Math.abs(w.y - py) < 260).map(w => ({ x: w.x, y: w.y, len: .8 }));
    parts4.forEach(m => m.instanceMatrix.needsUpdate = true);
  };
}

// ---------- birds: gulls over the water, pigeons on squares, ducks by the shore
const shoreDist = (x, y) => { let best = 1e9; for (let i = 0; i < shore.length; i += 1) { const a = shore[i], c = shore[(i + 1) % shore.length]; if (Math.abs(a[0] - x) > 300 && Math.abs(c[0] - x) > 300) continue; const ex = c[0] - a[0], ey = c[1] - a[1], l2 = ex * ex + ey * ey || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / l2)); best = Math.min(best, Math.hypot(x - a[0] - ex * t, y - a[1] - ey * t)); } return best; };
let gulls, pigeons, ducks;
{ // the birds themselves live in birds.js
  const B = (await import('./birds.js?v=72')).initBirds(THREE, { scene, D, shore, pip, hAt, asphAt, inBuildingQ, inPark, onDeck, P });
  ({ gulls, pigeons, ducks } = B); window.__birdsys = B;
  window.__birds = (dt, px, py, now) => B.update(dt, px, py, now, nightF);
}

// ---------- boats that travel around the island
const movers = [];
{
  const path = D.boatPath || []; let total = 0; const cum = [0];
  for (let i = 1; i <= path.length; i++) { const a = path[i - 1], b = path[i % path.length]; total += Math.hypot(b[0] - a[0], b[1] - a[1]); cum.push(total); }
  const hull = (len, wid, hc) => [new THREE.CylinderGeometry(wid / 2, wid / 2 * .7, 1.4, 12, 1).scale(1, 1, len / wid).translate(0, .3, 0), () => col(hc)];
  const bx = (sx, sy, sz, x, y, z, c) => [new THREE.BoxGeometry(sx, sy, sz).translate(x, y + sy / 2, z), () => col(c)];
  const tour = CARS.makeBoat('tour'), small = CARS.makeBoat('small'), moveMat = CARS.carMaterial();
  const types = [tour, small, tour, small, small];
  if (total > 0) types.forEach((g, i) => {
    const m = new THREE.Mesh(g, moveMat); m.castShadow = true; scene.add(m);
    movers.push({ m, s: total * i / types.length, v: g === tour ? 4 : 6, dir: i % 2 ? -1 : 1 });
  });
  const at = s => { s = ((s % total) + total) % total; let i = 1; while (cum[i] < s) i++; const a = path[i - 1], b = path[i % path.length], f = (s - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; };
  window.__boats = (dt, T) => movers.forEach(b => { b.s += b.v * b.dir * dt; const p = at(b.s), q = at(b.s + b.dir * 3); b.m.position.set(p[0], .05 + Math.sin(T + b.s) * .05, -p[1]); b.m.rotation.y = Math.atan2(q[0] - p[0], -(q[1] - p[1])) + Math.PI; b.m.rotation.z = Math.sin(T * .8 + b.s) * .02; });
}

// ---------- sound (all synthesised, starts on the first click)
const audio = { on: false, ctx: null };
function startAudio() {
  if (audio.ctx) return;
  const ctx = new (window.AudioContext || window.webkitAudioContext)(); audio.ctx = ctx;
  const master = ctx.createGain(); master.gain.value = .9; master.connect(ctx.destination); audio.master = master;
  const noise = (secs, brown) => { const b = ctx.createBuffer(1, ctx.sampleRate * secs, ctx.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; l = brown ? (l + .02 * w) / 1.02 : w; d[i] = brown ? l * 3.5 : w; } return b; };
  const loop = (buf, filt, f, q) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; const fl = ctx.createBiquadFilter(); fl.type = filt; fl.frequency.value = f; fl.Q.value = q || .7; const g = ctx.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(master); s.start(); g.fl = fl; return g; };
  const brown = noise(4, true), white = noise(2, false);
  audio.city = loop(brown, 'lowpass', 500);
  audio.water = loop(white, 'bandpass', 420, .6);
  audio.wind = loop(white, 'highpass', 2500); audio.bike = loop(white, 'bandpass', 700, .8); audio.car = loop(brown, 'lowpass', 500, .5);
  if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); audio.car.disconnect(); audio.car.connect(p).connect(master); audio.car.pan = p; }
  audio.waterLfo = ctx.createOscillator(); const lg = ctx.createGain(); lg.gain.value = 140; audio.waterLfo.frequency.value = .35; audio.waterLfo.connect(lg); audio.waterLfo.start();
  audio.steps = white; audio.on = true;
  ctx.resume();
}
function chirp() {
  const ctx = audio.ctx, t = ctx.currentTime, n = 2 + Math.floor(Math.random() * 4), base = 2600 + Math.random() * 1800;
  for (let i = 0; i < n; i++) { const o = ctx.createOscillator(), g = ctx.createGain(), t0 = t + i * (.09 + Math.random() * .05); o.type = 'sine'; o.frequency.setValueAtTime(base, t0); o.frequency.exponentialRampToValueAtTime(base * (1.3 + Math.random() * .5), t0 + .06); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(.05, t0 + .01); g.gain.exponentialRampToValueAtTime(.0001, t0 + .08); o.connect(g).connect(audio.master); o.start(t0); o.stop(t0 + .1); }
}
function gullCry() {
  const ctx = audio.ctx, t = ctx.currentTime;
  for (let i = 0; i < 3; i++) { const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t0 = t + i * .28; o.type = 'sawtooth'; o.frequency.setValueAtTime(1500, t0); o.frequency.exponentialRampToValueAtTime(900, t0 + .22); f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 3; g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(.035, t0 + .03); g.gain.exponentialRampToValueAtTime(.0001, t0 + .24); o.connect(f).connect(g).connect(audio.master); o.start(t0); o.stop(t0 + .25); }
}
// a footstep: a click and a rustle, tuned for stone, asphalt, grass, gravel, wood or snow
const STEP = { stone: [2100, 1.5, .11, .06, 0], asph: [1300, 1, .09, .07, 0], grass: [700, .7, .075, .13, 0], gravel: [3100, .5, .1, .13, 0], wood: [420, 2.2, .3, .09, 118], snow: [1500, .5, .085, .2, 0] };
const groundKind = () => { if (lvl && (lvl.t === 'pont' || lvl.t === 'thin')) return 'wood'; if (lvl) return 'asph'; if (season.s === 'vinter') return asphAt(pos.x, pos.y) ? 'asph' : 'snow'; if (asphAt(pos.x, pos.y) || onSurf(pos.x, pos.y, 0)) return 'asph'; if (!env.park) return 'stone'; const nr = nearestRoad(pos.x, pos.y, [1, 2]); return nr && nr.d < nr.w / 2 + .3 ? 'gravel' : 'grass'; };
function step() {
  const [f0, q, v, d, thump] = STEP[groundKind()], ctx = audio.ctx, t = ctx.currentTime, run = speedNow > 7 ? 1.3 : 1, hit = (t0, fr, vol, len) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = audio.steps; f.type = 'bandpass'; f.frequency.value = fr * (.88 + Math.random() * .24); f.Q.value = q; g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(.0001, t0 + len); s.connect(f).connect(g).connect(audio.master); s.start(t0, Math.random() * 1.5, len + .05); };
  hit(t, f0, v * run, d); hit(t + .045, f0 * 1.35, v * run * .45, d * .8); // heel, then toe
  if (thump) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(thump * (.9 + Math.random() * .2), t); o.frequency.exponentialRampToValueAtTime(thump * .6, t + .1); g.gain.setValueAtTime(.16 * run, t); g.gain.exponentialRampToValueAtTime(.0001, t + .13); o.connect(g).connect(audio.master); o.start(t); o.stop(t + .15); }
}
let freeT = 0, carT = 0, carV = 0, carP = 0;
function moveSound(dt, set) { // tyres and freewheel of the bike, and the cars that drive past, left or right of you
  const c = audio.ctx, t = c.currentTime, sp = Math.abs(speedNow); set(audio.bike, ride.on ? Math.min(.05, sp * .0035) : 0); audio.bike.fl.frequency.setTargetAtTime(500 + sp * 60, t, .2);
  if (ride.on && sp > 1.5 && !(keys.KeyW || keys.ArrowUp || joy.id !== null || pad.on && Math.abs(pad.y) > .1) && (freeT -= dt) < 0) { freeT = Math.max(.028, .34 / sp); const o = c.createOscillator(), g = c.createGain(); o.type = 'square'; o.frequency.value = 2900; g.gain.setValueAtTime(.018, t); g.gain.exponentialRampToValueAtTime(.0001, t + .012); o.connect(g).connect(audio.master); o.start(t); o.stop(t + .015); }
  if ((carT -= dt) < 0) { carT = .1; let v = 0, p = 0, k = 0; const rx = Math.cos(yaw), ry = Math.sin(yaw); for (const a of traffic.agents.concat(window.__busList || [])) { const dx = a.x - pos.x, dy = a.y - pos.y, d = Math.hypot(dx, dy); if (!(d <= 45)) continue; const q = (1 / (1 + d * d / 60)) * (.25 + Math.min(1, (a.v || 4) / 9)); v += q; p += q * (dx * rx + dy * ry) / Math.max(4, d); k++; } carV = Number.isFinite(v) ? Math.min(1, v) : 0; carP = k && v && Number.isFinite(p) ? p / v : 0; audio.car.gain.setTargetAtTime(carV * .2, t, .15); audio.car.pan && audio.car.pan.pan.setTargetAtTime(Math.max(-.8, Math.min(.8, carP)), t, .15); audio.car.fl.frequency.setTargetAtTime(380 + carV * 900, t, .2); }
}
let birdT = 2, gullT = 6, lastStepPhase = 0, envT = 0, env = { park: false, carD: 99, shoreD: 99 };
function audioTick(dt) {
  if (!audio.on || !audio.ctx) return;
  if ((envT -= dt) < 0) { envT = .5; const nr = nearestRoad(pos.x, pos.y, [0]); env.carD = nr ? Math.max(0, nr.d - nr.w / 2) : 99; env.park = !!inPark(pos.x, pos.y); env.shoreD = shoreDist(pos.x, pos.y); }
  const t = audio.ctx.currentTime, day = 1 - nightF * .7, set = (g, v) => g.gain.setTargetAtTime(v, t, .4);
  set(audio.city, (.04 + .1 * Math.max(0, 1 - env.carD / 60)) * day);
  set(audio.water, .1 * Math.max(0, 1 - env.shoreD / 45) * (.6 + .4 * Math.sin(t * .9)));
  set(audio.wind, (env.park ? .02 : .008));
  if ((birdT -= dt) < 0) { birdT = env.park ? 1 + Math.random() * 3 : 4 + Math.random() * 8; if (nightF < .5) chirp(); }
  if ((gullT -= dt) < 0) { gullT = 7 + Math.random() * 12; if (env.shoreD < 80 && nightF < .6) gullCry(); }
  moveSound(dt, set);
  const ph = Math.floor(walkT / Math.PI); if (ph !== lastStepPhase && speedNow > .8 && !ride.on) { lastStepPhase = ph; if (!ride.voi && !window.__owSwim && !ride.bus && !ride.taxi) step(); }
}



// ---------- lanes: where on a street a vehicle drives
function laneOffset(r, forward) { // offset along the way's left normal
  const pl = r.pl || 0, pr = r.pr || 0, Lw = -r.w / 2 + 2.1 * pr, Rw = r.w / 2 - 2.1 * pl, c0 = (Lw + Rw) / 2, ln = r.ln || 2;
  if (r.ow === 1) return ln >= 2 ? Math.min(c0, Lw + 1.6) : c0;
  if (r.ow === -1) return ln >= 2 ? Math.max(c0, Rw - 1.6) : c0;
  return forward ? (c0 + Lw) / 2 : (c0 + Rw) / 2;
}
function snapToLane(x, y, dx, dy) { // nearest car road aligned with travel direction -> point in the right lane
  let best = null, bs = 1e9;
  for (const sg of near(roadGrid, x, y)) {
    const r = sg[6]; if (!r || r.k !== 0) continue;
    const ex = sg[2] - sg[0], ey = sg[3] - sg[1], l = Math.hypot(ex, ey); if (l < .01) continue;
    const t = Math.max(0, Math.min(1, ((x - sg[0]) * ex + (y - sg[1]) * ey) / (l * l))), cx = sg[0] + ex * t, cy = sg[1] + ey * t, d = Math.hypot(x - cx, y - cy);
    const cs = (ex * dx + ey * dy) / l, score = d + 8 * (1 - Math.abs(cs));
    if (d < 9 && score < bs) { bs = score; best = { r, cx, cy, ux: ex / l, uy: ey / l, fw: cs >= 0 }; }
  }
  if (!best) return null;
  let o = laneOffset(best.r, best.fw);
  if (best.r.lo) { const q = best.r.lp || (best.r.lp = P(best.r.p)); let s = 0, bs2 = 1e9, at = 0; for (let i = 1; i < q.length; i++) { const a = q[i - 1], b = q[i], ex = b[0] - a[0], ey = b[1] - a[1], l = Math.hypot(ex, ey) || 1, t = Math.max(0, Math.min(1, ((best.cx - a[0]) * ex + (best.cy - a[1]) * ey) / (l * l))), d = Math.hypot(best.cx - a[0] - ex * t, best.cy - a[1] - ey * t); if (d < bs2) { bs2 = d; at = s + l * t; } s += l; } const L = best.r.lo[best.fw ? 1 : 2]; o = L[Math.max(0, Math.min(L.length - 1, Math.round(at / best.r.lo[0])))]; }
  return [best.cx - best.uy * o, best.cy + best.ux * o];
}
function resample(pts, step) {
  const out = [pts[0]]; let carry = 0;
  for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let t = step - carry; while (t <= l) { out.push([a[0] + (b[0] - a[0]) * t / l, a[1] + (b[1] - a[1]) * t / l]); t += step; } carry = l - (t - step); }
  out.push(pts[pts.length - 1]); return out;
}
function smoothPath(pts, win, passes) {
  let p = pts;
  for (let k = 0; k < passes; k++) p = p.map((q, i) => { if (i === 0 || i === p.length - 1) return q; let sx = 0, sy = 0, n = 0; for (let j = Math.max(0, i - win); j <= Math.min(p.length - 1, i + win); j++) { sx += p[j][0]; sy += p[j][1]; n++; } return [sx / n, sy / n]; });
  return p;
}
function lanePath(route) {
  const rs = resample(route, 2);
  const lp = rs.map((q, i) => { const a = rs[Math.max(0, i - 1)], b = rs[Math.min(rs.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return snapToLane(q[0], q[1], (b[0] - a[0]) / l, (b[1] - a[1]) / l) || q; });
  return smoothPath(lp, 3, 3);
}
function cumOf(p) { const c = [0]; for (let i = 1; i < p.length; i++) c.push(c[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return c; }
function pathAt(p, c, s) { // position and unit direction at distance s
  s = Math.max(0, Math.min(c[c.length - 1], s)); let lo = 1, hi = p.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (c[m] < s) lo = m + 1; else hi = m; }
  const i = Math.max(1, lo), a = p[i - 1], b = p[i], seg = (c[i] - c[i - 1]) || 1, f = (s - c[i - 1]) / seg;
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, (b[0] - a[0]) / seg, (b[1] - a[1]) / seg];
}

// ---------- SL buses on their real routes
const BUS = await (await fetch('buses.json')).json().catch(() => ({ lines: [], signs: [] }));
{
  const V = 9, DWELL = 9;
  // day type from the real calendar (SL weekday / Saturday / Sunday timetable)
  const dayType = () => { const d = new Date().getDay(); return d === 0 ? 'su' : d === 6 ? 'sa' : 'wd'; };
  // departures per hour in the GTFS timetable -> headway in seconds (game clock runs 60x, buses run in real time)
  const perHour = (l, h) => { const n = l.n ? l.n[dayType()] : null; if (!n) return l.iv ? 60 / l.iv : 4; const a = n[Math.floor(h) % 24], b = n[(Math.floor(h) + 1) % 24], f = h - Math.floor(h); return a + (b - a) * Math.max(0, f - .7) / .3; };
  const headway = (l, h) => { const n = perHour(l, h); return n < .5 ? 0 : Math.min(3600 / n, 720); };
  const busGrid = new Map();
  const lines = BUS.lines.map((l, li) => {
    const p = lanePath(P(l.p.map(v => v * 10))), cum = cumOf(p);
    p.forEach((q, i) => { if (i % 2 === 0) gridAdd(busGrid, q[0], q[1], q[0], q[1], q); });
    // re-project the stops onto the lane path
    for (const st of l.st) { let bi = 0, bd = 1e9; p.forEach((q, i) => { const d = Math.hypot(q[0] - st[2], q[1] - st[3]); if (d < bd) { bd = d; bi = i; } }); st[0] = cum[bi]; }
    l.st.sort((a, b) => a[0] - b[0]);
    // keyframes [time, s]: drive between stops in the scheduled GTFS time minus the dwell, never faster than ~47 km/h
    const K = [[0, 0]]; let t = 0, sPrev = 0, tPrevSched = null;
    for (const st of l.st) {
      // buses run quick between stops (faster than bike and scooter once they roll); the timetable sets how often they come
      const d = st[0] - sPrev;
      t += tPrevSched == null ? d / 24 : d / 26 + 2.5;
      K.push([t, st[0]]); t += DWELL; K.push([t, st[0]]); sPrev = st[0]; tPrevSched = st[4] != null ? st[4] : null;
    }
    const L = cum[cum.length - 1]; t += (L - sPrev) / V; K.push([t, L]);
    return { ...l, p, cum, L, K, dur: t, deps: [], seed: hash(li * 97 + 5), delays: new Map(), backfill: true };
  });
  const sAt = (l, tau) => { const K = l.K; if (tau <= 0) return 0; for (let i = 1; i < K.length; i++) if (tau <= K[i][0]) { const a = K[i - 1], b = K[i]; if (a[1] === b[1]) return a[1]; let f = (tau - a[0]) / (b[0] - a[0]); f = f * f * (3 - 2 * f); return a[1] + (b[1] - a[1]) * f; } return l.L; };
  window.__busNear = (x, y, r) => near(busGrid, x, y).some(q => Math.hypot(q[0] - x, q[1] - y) < r + 1.3);
  const ptAt0 = (l, s) => { const p = l.p, c = l.cum; let i = 1; while (i < p.length - 1 && c[i] < s) i++; const a = p[i - 1], b = p[i], seg = (c[i] - c[i - 1]) || 1, f = Math.max(0, Math.min(1, (s - c[i - 1]) / seg)); const dx = (b[0] - a[0]) / seg, dy = (b[1] - a[1]) / seg; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, dx, dy]; };
  const active = l => l.deps.length > 0 || headway(l, clock.t) > 0;
  // departure list in real seconds; new departures are appended with the headway of the current game hour
  const fill = (l, now) => {
    while (l.deps.length && now - l.deps[0] - (l.delays.get(Math.round(l.deps[0])) || 0) > l.dur + 30) { l.delays.delete(Math.round(l.deps[0])); l.deps.shift(); }
    if (!headway(l, clock.t)) { l.deps = l.deps.filter(d => d < now); return; }  // no service this hour: nothing new leaves
    let last = l.deps.length ? l.deps[l.deps.length - 1] : null;
    for (let guard = 0; guard < 40; guard++) {
      const I = headway(l, clock.t); if (!I) break;
      // first fill (or after a time jump) puts buses along the whole route; a line that starts for the day begins at its end
      if (last == null) { last = l.backfill ? now - l.dur - l.seed * I : now - I * (.2 + .6 * l.seed); l.backfill = false; }
      if (last > now + 1) break;
      last += I * (.9 + .2 * hash(Math.round(last) * 7 + l.ref.length)); l.deps.push(last);
    }
  };
  // bus model
  const signTex = new Map();
  function sign(l, w, h) {
    const key = l.ref + '|' + l.to + w; if (signTex.has(key)) return signTex.get(key);
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    x.fillStyle = '#121416'; x.fillRect(0, 0, w, h); x.fillStyle = '#ffb43a'; x.textBaseline = 'middle';
    x.font = `600 ${h * .75}px Fredoka, sans-serif`; x.fillText(l.ref, h * .2, h * .55);
    const nw = x.measureText(l.ref).width; x.font = `500 ${h * .42}px Fredoka, sans-serif`;
    let to = (l.to || l.name.split(/[-–]/).pop() || '').replace(/\s*\(.*\)/, '').trim(); while (x.measureText(to).width > w - nw - h * .6 && to.length > 3) to = to.slice(0, -2) + '…';
    x.fillText(to, nw + h * .45, h * .55);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; signTex.set(key, t); return t;
  }
  const busGeo = (blue) => merged([
    [new THREE.BoxGeometry(2.55, 2.4, 12).translate(0, 1.65, 0), () => col(blue ? '#1f6fb8' : '#c8303a')],
    [new THREE.BoxGeometry(2.4, .35, 11.4).translate(0, 3, 0), () => col(blue ? '#2a7fc8' : '#d8424a')],
    [new THREE.BoxGeometry(2.6, 1.05, 11.2).translate(0, 2.05, -.2), () => col('#33404a')],
    [new THREE.BoxGeometry(2.3, 1.3, .08).translate(0, 2, 6.0), () => col('#33404a')],
    [new THREE.BoxGeometry(2.6, .25, 12.05).translate(0, .55, 0), () => col('#2b2f33')],
    ...[[-1, 4.1], [1, 4.1], [-1, -3.4], [1, -3.4]].map(([sx, z]) => [new THREE.CylinderGeometry(.5, .5, .35, 14).rotateZ(Math.PI / 2).translate(sx * 1.15, .5, z), () => col('#1d2022')]),
    [new THREE.SphereGeometry(.16, 8, 6).translate(-.85, .95, 6.0), () => col('#fff6d8')], [new THREE.SphereGeometry(.16, 8, 6).translate(.85, .95, 6.0), () => col('#fff6d8')]]);
  const GEO = { true: CARS.makeBus(true), false: CARS.makeBus(false) };
  const bodyMat = CARS.carMaterial();
  const pool = [];
  function getBus(l) {
    let b = pool.find(b => !b.used && b.blue === l.blue);
    if (!b) {
      const g = new THREE.Group(); const m = new THREE.Mesh(GEO[l.blue], bodyMat); m.castShadow = true; m.receiveShadow = true; g.add(m);
      const front = new THREE.Mesh(new THREE.PlaneGeometry(2.1, .42), new THREE.MeshBasicMaterial()); front.position.set(0, 2.74, 6.06); g.add(front);
      const side = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .4), new THREE.MeshBasicMaterial()); side.position.set(1.285, 2.62, 3.1); side.rotation.y = Math.PI / 2; g.add(side);
      scene.add(g); b = { g, front, side, blue: l.blue, used: false, key: '' }; pool.push(b);
    }
    b.used = true; b.g.visible = true; return b;
  }
  // SL shelters: dark green frame, glass, curved roof, red name plate, yellow SL band, display, bench, ad panel
  const signs = (D.stops && D.stops.length ? D.stops.map(s => ({ x: s[0], y: s[1], name: s[2], lines: (s[3] || '').split(/[;,]\s*/).filter(Boolean), shelter: s[4], bench: s[5], ref: s[6] })) : []);
  // SL timetable platforms (GTFS) win over OSM for name, lines and platform letter; OSM keeps the physical shelter info
  if (BUS.signs && BUS.signs.length && BUS.signs[0].length > 4) {
    const used = new Set();
    for (const s of signs) {
      let best = null, bd = 30; BUS.signs.forEach((g, i) => { const d = Math.hypot(g[0] - s.x, g[1] - s.y); if (d < bd && !used.has(i)) { bd = d; best = i; } });
      if (best != null) { const g = BUS.signs[best]; used.add(best); s.name = g[2]; s.lines = g[3]; s.plat = g[4]; }
      else s.lines = [];
    }
    BUS.signs.forEach((g, i) => { if (!used.has(i)) signs.push({ x: g[0], y: g[1], name: g[2], lines: g[3], plat: g[4], shelter: 0, bench: 0 }); });
  }
  const GREEN = '#2f5a45';
  const frame = [], glass = [];
  {
    const F = (sx, sy, sz, x, y, z) => frame.push([new THREE.BoxGeometry(sx, sy, sz).translate(x, y, z), () => col(GREEN)]);
    for (const x of [-2, 2]) for (const z of [-.8, .55]) F(.08, 2.45, .08, x, 1.22, z);
    F(4.1, .1, .08, 0, 2.42, .55); F(4.1, .1, .08, 0, 2.42, -.8); F(4.1, .06, .06, 0, .15, -.8); F(.06, .06, 1.35, -2, .15, -.12);
    frame.push([new THREE.BoxGeometry(1.9, .05, .38).translate(0, .46, -.55), () => col('#b98a5b')]);
    for (const x of [-.8, .8]) F(.05, .44, .05, x, .22, -.55);
    frame.push([new THREE.BoxGeometry(4.0, .07, .02).translate(0, 1.12, -.77), () => col('#f2c230')]);
    frame.push([new THREE.CylinderGeometry(.11, .11, .02, 16).rotateX(Math.PI / 2).translate(0, 1.12, -.755), () => col('#f2c230')]);
    frame.push([new THREE.BoxGeometry(1.1, .32, .12).translate(0, 2.18, .35), () => col('#2b2f33')]);
    frame.push([new THREE.BoxGeometry(.95, .22, .02).translate(0, 2.18, .42), () => col('#d9a23a')]);
    // ad panel as the right-hand end wall, and a bin outside it
    frame.push([new THREE.BoxGeometry(.18, 2.0, 1.25).translate(2.05, 1.12, -.12), () => col(GREEN)]);
    frame.push([new THREE.BoxGeometry(.2, 1.7, 1.05).translate(2.05, 1.12, -.12), () => col('#f4efe3')]);
    frame.push([new THREE.CylinderGeometry(.22, .2, .75, 10).translate(2.6, .38, .4), () => col('#3a3f44')]);
    glass.push([new THREE.BoxGeometry(4, 2.2, .02).translate(0, 1.25, -.8), () => col('#cfe6ee')]);
    glass.push([new THREE.BoxGeometry(.02, 2.2, 1.3).translate(-2, 1.25, -.12), () => col('#cfe6ee')]);
    const roof = new THREE.CylinderGeometry(4.2, 4.2, 4.3, 16, 1, true, -.18, .36).rotateX(-Math.PI / 2).rotateY(Math.PI / 2).translate(0, 2.5 - 4.2 + .05, -.12);
    glass.push([roof, () => col('#dfeff3')]);
    frame.push([new THREE.BoxGeometry(4.3, .14, .1).translate(0, 2.52, .62), () => col(GREEN)]); frame.push([new THREE.BoxGeometry(4.3, .14, .1).translate(0, 2.5, -.86), () => col(GREEN)]);
  }
  const placeS = s => {
    const nr = nearestRoad(s.x, s.y, [0]); let x = s.x, y = s.y, a = 0;
    if (nr) { const ux = (s.x - nr.cx) / (nr.d || 1), uy = (s.y - nr.cy) / (nr.d || 1); const tx = nr.cx + ux * (nr.w / 2 + 1.7), ty = nr.cy + uy * (nr.w / 2 + 1.7); if (!inBuilding(tx, ty)) { x = tx; y = ty; } a = ang(-ux, -uy); }
    s.sx = x; s.sy = y; s.rot = a; M4.compose(V3.set(x, hAt(x, y), -y), Q4.setFromAxisAngle(Y_UP, a), S3.set(1, 1, 1));
  };
  signs.forEach(s => placeS(s));
  const withS = signs.filter(s => s.shelter), poleS = signs.filter(s => !s.shelter);
  instanced(merged(frame), new THREE.MeshLambertMaterial({ vertexColors: true }), withS, placeS);
  instanced(merged(glass), new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .35, depthWrite: false, side: THREE.DoubleSide }), withS, placeS);
  // stops without a shelter: SL pole with the name plate on top
  instanced(merged([[new THREE.CylinderGeometry(.05, .05, 2.6, 8).translate(1.2, 1.3, .3), () => col('#9aa1a7')], [new THREE.CylinderGeometry(.2, .2, .7, 10).translate(2.6, .35, .1), () => col('#3a3f44')]]), new THREE.MeshLambertMaterial({ vertexColors: true }), poleS, placeS);
  withS.forEach(s => { const fx = Math.sin(s.rot), fy = -Math.cos(s.rot), rx = -fy, ry = fx; const e = [s.sx - fx * .8 - rx * 2, s.sy - fy * .8 - ry * 2, s.sx - fx * .8 + rx * 2, s.sy - fy * .8 + ry * 2]; e.tree = 1; edges.push(e); gridAdd(grid, e[0], e[1], e[2], e[3], e); });
  window.__signs = signs;
  // which line stops at which sign: each timetable stop goes to the nearest sign with the same name
  const norm = n => (n || '').toLowerCase().replace(/^sankt /, 's:t ').replace(/\s+/g, ' ').trim();
  for (const s of signs) s.serve = [];
  lines.forEach(l => l.st.forEach(st => {
    let best = null, bd = 40; for (const s of signs) { const d = Math.hypot(s.x - st[2], s.y - st[3]); if (d < bd && (norm(s.name) === norm(st[1]) || d < 18)) { bd = d; best = s; } }
    if (best) best.serve.push([l, st]);
  }));
  // name plates with the real stop name and the lines that stop there
  for (const s of signs) {
    const refs = (s.lines && s.lines.length ? s.lines : [...new Set(s.serve.map(q => q[0].ref))]).slice().sort((a, b) => a.length - b.length || a.localeCompare(b, 'sv', { numeric: true }));
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d');
    x.fillStyle = '#d6343c'; x.fillRect(0, 0, 512, 72); x.fillStyle = '#ffffff'; x.fillRect(0, 72, 512, 56);
    x.beginPath(); x.arc(40, 36, 22, 0, 7); x.fill(); x.fillStyle = '#d6343c'; x.font = '700 20px Fredoka, sans-serif'; x.textAlign = 'center'; x.fillText('SL', 40, 43);
    x.fillStyle = '#ffffff'; x.textAlign = 'left'; x.font = '600 38px Fredoka, sans-serif'; let nm = s.name || 'Hållplats'; while (x.measureText(nm).width > 430 && nm.length > 4) nm = nm.slice(0, -2) + '…'; x.fillText(nm, 74, 50);
    x.fillStyle = '#1f2a33'; let fs = 34; const rt = refs.join('  '); do { x.font = `600 ${fs}px Fredoka, sans-serif`; fs -= 2; } while (x.measureText(rt).width > (s.plat ? 410 : 480) && fs > 16); x.fillText(rt, 20, 112);
    if (s.plat) { x.fillStyle = '#1f2a33'; x.beginPath(); x.roundRect(440, 78, 56, 44, 8); x.fill(); x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.font = '700 32px Fredoka, sans-serif'; x.fillText(s.plat, 468, 112); x.textAlign = 'left'; }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
    const g = new THREE.Mesh(new THREE.PlaneGeometry(2.2, .55), new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide }));
    const fx = Math.sin(s.rot), fy = -Math.cos(s.rot), rx = -fy, ry = fx;
    if (s.shelter) { g.position.set(s.sx - fx * .1, hAt(s.sx, s.sy) + 1.95, -(s.sy - fy * .1)); }
    else { g.scale.setScalar(.55); g.position.set(s.sx + rx * 1.2 + fx * .36, hAt(s.sx, s.sy) + 2.75, -(s.sy + ry * 1.2 + fy * .36)); }
    g.rotation.y = s.rot; scene.add(g);
  }

  const tNow = () => performance.now() / 1000;
  window.__busNext = (sg) => {
    const now = tNow(), out = [];
    for (const [l, st] of sg.serve) {
      if (!active(l)) continue;
      const tStop = l.K.find(k => k[1] === st[0])?.[0]; if (tStop == null) continue;
      let wait = null;
      for (const dep of l.deps) { const w = dep + (l.delays.get(Math.round(dep)) || 0) + tStop - now; if (w > -DWELL) { wait = Math.max(0, w); break; } }
      if (wait == null) { const I = headway(l, clock.t); if (!I) continue; const last = l.deps.at(-1) ?? now; wait = Math.max(0, last + I + tStop - now); }
      out.push([l, wait]);
    }
    return out.sort((a, b) => a[1] - b[1]).slice(0, 2);
  };
  window.__nearStop = (x, y) => signs.find(s => Math.abs(s.x - x) < 12 && Math.abs(s.y - y) < 12 && Math.hypot(s.x - x, s.y - y) < 12);
  window.__busList = [];
  const stopAtS = (l, s) => l.st.findIndex(st => Math.abs(st[0] - s) < .6);
  let lastClock = null;
  window.__buses = (dt, px, py) => {
    const now = tNow(); pool.forEach(b => b.used = false);
    // the clock was set by hand (T key, debug): rebuild the timetable for the new hour
    const expect = lastClock == null ? clock.t : (lastClock + dt * clock.speed) % 24, dj = Math.abs(clock.t - expect);
    const jumped = lastClock != null && Math.min(dj, 24 - dj) > .15; lastClock = clock.t;
    const list = []; let riding = null;
    for (const l of lines) {
      if (!active(l)) continue;
      if (jumped && !(ride.bus && ride.bus.l === l)) { l.deps = []; l.delays.clear(); l.backfill = true; }
      fill(l, now);
      for (const dep of l.deps) {
        const id = Math.round(dep);
        let delay = l.delays.get(id) || 0; const tau = now - dep - delay;
        if (tau < 0 || tau > l.dur + 5) continue;
        const s = sAt(l, tau), f = pathAt(l.p, l.cum, s + 2.6), r = pathAt(l.p, l.cum, s - 2.6), hl = Math.hypot(f[0] - r[0], f[1] - r[1]) || 1;
        const q = [(f[0] + r[0]) / 2, (f[1] + r[1]) / 2, (f[0] - r[0]) / hl, (f[1] - r[1]) / hl], ox = q[3], oy = -q[2];
        const x = q[0], y = q[1];
        const mine = ride.bus && ride.bus.l === l && ride.bus.id === id;
        if (!mine && (Math.abs(x - px) > 380 || Math.abs(y - py) > 380)) continue;
        if (!pip(shore, x, y)) { if (mine) riding = { gone: true }; continue; }
        // dwelling at a stop?
        let dwell = -1; for (let i = 1; i < l.K.length; i++) if (tau <= l.K[i][0]) { if (l.K[i - 1][1] === l.K[i][1] && i > 1) dwell = stopAtS(l, l.K[i][1]); break; }
        const e = { x, y, hx: q[2], hy: q[3], len: 12, l, id, s, dwell };
        list.push(e); if (mine) riding = e;
        // speed follows traffic smoothly (no stop-go every other frame); a bus never waits for cars more than a few seconds
        if (!l.vel) l.vel = new Map(), l.jam = new Map();
        let v = l.vel.has(id) ? l.vel.get(id) : 1, want = 1;
        if (dwell < 0) {
          const fx = px - x, fy = py - y, ahead = fx * q[2] + fy * q[3], lat = Math.abs(fx * ox + fy * oy);
          if (!mine && !ride.bus && ahead > 0 && ahead < 12 && lat < 2) want = Math.max(0, (ahead - 4) / 8);
          const jam = l.jam.get(id) || 0;
          if (jam < 5 && traffic.blocked) { const gap = traffic.blocked(x + q[2] * 2, y + q[3] * 2, q[2], q[3], 14, null); if (gap < 9) { want = Math.min(want, Math.max(0, (gap - 3) / 6)); } }
          l.jam.set(id, want < .3 ? (jam + dt >= 5 ? 9 : jam + dt) : Math.max(0, jam - dt * .5)); // stuck 5 s: drive on for 8 s
        }
        v += (want - v) * Math.min(1, dt * (want < v ? 4 : 1.6)); l.vel.set(id, v);
        if (v < .999) l.delays.set(id, delay + dt * (1 - v));
        const b = getBus(l);
        if (b.key !== l.ref + l.to) { b.key = l.ref + l.to; b.front.material.map = sign(l, 256, 52); b.side.material.map = sign(l, 256, 44); b.front.material.needsUpdate = b.side.material.needsUpdate = true; }
        { const r = Math.atan2(q[2], q[3]) * -1 + Math.PI, h = carTilt(x, y, r, 3, 1); b.g.position.set(x, h, -y); b.g.rotation.copy(QE); }
        if (!mine && !ride.bus) { const fx = px - x, fy = py - y, lx = fx * q[2] + fy * q[3], ly = fx * ox + fy * oy; if (Math.abs(lx) < 6.4 && Math.abs(ly) < 1.7) { const push = (1.7 - Math.abs(ly)) * Math.sign(ly || 1); pos.x += ox * push; pos.y += oy * push; } }
      }
    }
    pool.forEach(b => { if (!b.used) b.g.visible = false; });
    window.__busList = list;
    if (ride.bus) {
      if (!riding || riding.gone) busExit(true);
      else { ride.bus.cur = riding; pos.x = riding.x; pos.y = riding.y; if (ride.bus.exitNext && riding.dwell >= 0 && riding.dwell !== ride.bus.boardStop) busExit(); }
    }
  };
  // getting on and off
  const bbtn = document.createElement('button'); bbtn.className = 'chip hb'; bbtn.id = 'bbtn'; bbtn.style.cssText = 'position:fixed;right:14px;bottom:calc(max(18px,env(safe-area-inset-bottom)) + 52px);display:none;z-index:5'; document.body.appendChild(bbtn);
  let offer = null;
  function busBoard(e) { if (window.__onBoard && !window.__onBoard(e)) return; ride.bus = { l: e.l, id: e.id, cur: e, boardStop: e.dwell, exitNext: false, lastStop: e.l.st[e.dwell] }; player.visible = false; if (ride.on) window.__dropBike && window.__dropBike(); }
  function busExit(lost) {
    const e = ride.bus && ride.bus.cur; ride.bus = null; player.visible = true;
    if (e && !lost) { pos.x = e.x + e.hy * 2.8; pos.y = e.y - e.hx * 2.8; }
    else if (e && e.l) { const st = e.l.st.filter(st => st[0] <= e.s).at(-1) || e.l.st[0]; if (st) { const q = pathAt(e.l.p, e.l.cum, st[0]); pos.x = q[0] + q[3] * 2.8; pos.y = q[1] - q[2] * 2.8; } }
    const f = findFree(pos.x, pos.y); pos.x = f[0]; pos.y = f[1]; snapCam = true;
  }
  const act = () => {
    if (!playing || window.__modalOpen) return;
    if (ride.bus) { const c = ride.bus.cur; if (c && c.dwell >= 0 && c.dwell !== ride.bus.boardStop) busExit(); else ride.bus.exitNext = !ride.bus.exitNext; return; }
    if (offer) busBoard(offer);
  };
  bbtn.addEventListener('click', act); addEventListener('keydown', e => { if (e.code === 'KeyG' || (e.code === 'Space' && !window.__runPrompt && (offer || ride.bus))) act(); });
  let ut = 0;
  window.__busUI = dt => {
    if ((ut -= dt) > 0) return; ut = .2; offer = null;
    if (ride.bus) {
      const c = ride.bus.cur; const nx = c && c.l.st.find(st => st[0] > c.s + 1);
      bbtn.style.display = 'block';
      bbtn.textContent = c && c.dwell >= 0 && c.dwell !== ride.bus.boardStop ? `Kliv av vid ${c.l.st[c.dwell][1]} (G)` : ride.bus.exitNext ? `Stannar vid ${nx ? nx[1] : 'nästa'}` : `Tryck för att kliva av vid ${nx ? nx[1] : 'nästa'} (G)`;
      return;
    }
    const stp = window.__nearStop && window.__nearStop(pos.x, pos.y);
    if (stp && playing) for (const e of window.__busList) if (e.dwell >= 0 && Math.hypot(e.x - pos.x, e.y - pos.y) < 16) { offer = e; break; }
    bbtn.style.display = offer ? 'block' : 'none';
    if (offer) bbtn.textContent = `Kliv på ${offer.l.ref} mot ${(offer.l.to || '').replace(/\s*\(.*\)/, '')} (G)`;
  };
  window.__dbgSoon = () => { for (const s of window.__signs) for (const [l, st] of s.serve) if (l.ref === '3') { const tStop = l.K.find(k => k[1] === st[0])[0]; const dep = tNow() + 20 - tStop; l.deps = l.deps.filter(d => Math.abs(d - dep) > 60); l.deps.push(dep); l.deps.sort((a, b) => a - b); return [s.x, s.y]; } };
  window.__dbgStops = () => { for (const s of window.__signs) for (const [l, st] of s.serve) if (l.ref === '3' || l.ref === '1') { const q = pathAt(l.p, l.cum, st[0]); return [s.x, s.y, s.name, l.ref, Math.hypot(q[0] - s.x, q[1] - s.y).toFixed(1)]; } return null; };
  window.__busRideInfo = () => { if (!ride.bus || !ride.bus.cur) return null; const c = ride.bus.cur, nx = c.l.st.find(st => st[0] > c.s + 1); return [`Buss ${c.l.ref} mot ${(c.l.to || '').replace(/\s*\(.*\)/, '')}`, c.dwell >= 0 ? `Hållplats ${c.l.st[c.dwell][1]}` : nx ? `Nästa: ${nx[1]}` : 'Slutet av sträckan på ön'] ; };

}

// ---------- shared small models
const tube = (x0, y0, z0, x1, y1, z1, r = .016) => { const d = new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0), L = d.length(); return new THREE.CylinderGeometry(r, r, L, 6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); };
const BIKE_GEO = (() => { // a city bike: 28 inch wheels with spokes, diamond frame, fork, mudguards, chain guard, saddle, swept bars and a basket
  const W = () => col('#ffffff'), K = () => col('#24272a'), M = () => col('#b9bec2'), Y = .39, F = .54, B = -.54, bbY = .33, bbZ = -.08, st = [.86, -.24], hd = [.86, .36];
  const wheel = z => [[new THREE.TorusGeometry(.335, .021, 6, 26).rotateY(Math.PI / 2).translate(0, Y, z), K], [new THREE.TorusGeometry(.308, .009, 4, 22).rotateY(Math.PI / 2).translate(0, Y, z), M], [new THREE.CylinderGeometry(.025, .025, .09, 8).rotateZ(Math.PI / 2).translate(0, Y, z), M],
    ...[0, 1, 2, 3, 4].map(k => { const a = k * Math.PI / 5; return [tube(0, Y - Math.cos(a) * .3, z - Math.sin(a) * .3, 0, Y + Math.cos(a) * .3, z + Math.sin(a) * .3, .0035), M]; })];
  const guard = (z, a) => [new THREE.TorusGeometry(.375, .014, 4, 14, 2.1).rotateZ(a).scale(1, 1, 2.2).rotateY(-Math.PI / 2).translate(0, Y, z), K];
  return merged([...wheel(F), ...wheel(B), guard(F, .75), guard(B, .55),
    [tube(0, bbY, bbZ, 0, st[0], st[1], .019), W], [tube(0, bbY, bbZ, 0, .66, .4, .022), W], [tube(0, .8, -.22, 0, hd[0] - .06, .37, .019), W], [tube(0, .64, .405, 0, hd[0] + .06, .345, .024), W],
    ...[-1, 1].flatMap(x => [[tube(x * .045, bbY, bbZ, x * .05, Y, B, .011), W], [tube(x * .03, .78, -.21, x * .05, Y, B, .010), W], [tube(x * .035, .65, .40, x * .05, Y, F, .014), W], [tube(x * .09, bbY - x * .15, bbZ + x * .07, x * .06, bbY, bbZ, .012), M], [new THREE.BoxGeometry(.09, .02, .075).translate(x * .13, bbY - x * .15, bbZ + x * .07), K]]),
    [new THREE.CylinderGeometry(.085, .085, .012, 14).rotateZ(Math.PI / 2).translate(.06, bbY, bbZ), M], [new THREE.BoxGeometry(.02, .075, .5).rotateX(.12).translate(.065, .37, -.3), K],
    [tube(0, st[0], st[1], 0, .95, -.268, .013), M], [new THREE.SphereGeometry(.1, 10, 6).scale(.95, .38, 1.35).translate(0, .975, -.29), K],
    [tube(0, hd[0], .345, 0, 1.04, .315, .013), M], [tube(-.2, 1.07, .27, .2, 1.07, .27, .012), M], ...[-1, 1].flatMap(x => [[tube(x * .2, 1.07, .27, x * .27, 1.05, .12, .012), M], [tube(x * .26, 1.053, .15, x * .28, 1.045, .04, .02), K]]),
    [new THREE.BoxGeometry(.32, .2, .23).translate(0, .88, .58), () => col('#b9935c')], [new THREE.BoxGeometry(.28, .02, .19).translate(0, .981, .58), () => col('#6e5230')], [new THREE.SphereGeometry(.03, 8, 6).translate(0, .72, .47), () => col('#fff6d8')]]);
})();
const BIKE_COLS = ['#2f4a63', '#c8303a', '#f4f1ea', '#3f6e4f', '#e3a63b', '#1f2a33', '#8fc7d9', '#e889b5', '#6b4f7a'].map(col);
const CAR_COLS = ['#f2f2ee', '#c9ced3', '#2b2f36', '#1f3550', '#8f9aa3', '#b5473a', '#f2f2ee', '#3f6e4f', '#e8d9b8', '#2b2f36', '#a9c6d4', '#f0c36d'].map(col);
// ---------- car models: rounded little cars (body is tinted per car, details keep their own colours)
function roundedShape(pts, r) {
  const s = new THREE.Shape(), n = pts.length;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
    const rr = Array.isArray(r) ? r[i] : r;
    const d1 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), d2 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), k = Math.min(rr, d1 / 2.1, d2 / 2.1);
    const a = [p1[0] + (p0[0] - p1[0]) / d1 * k, p1[1] + (p0[1] - p1[1]) / d1 * k], b = [p1[0] + (p2[0] - p1[0]) / d2 * k, p1[1] + (p2[1] - p1[1]) / d2 * k];
    if (i === 0) s.moveTo(a[0], a[1]); else s.lineTo(a[0], a[1]);
    s.quadraticCurveTo(p1[0], p1[1], b[0], b[1]);
  }
  s.closePath(); return s;
}
function extrudeSide(pts, r, width, bevel) { // profile in (length, height), extruded across the car width
  const g = new THREE.ExtrudeGeometry(roundedShape(pts, r), { depth: width - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 3 });
  g.translate(0, 0, -(width - bevel * 2) / 2); g.rotateY(-Math.PI / 2); return g;
}
const CAR_SPECS = {
  kombi: { L: 4.8, W: 1.74, wr: .32, wx: [1.45, -1.55], body: [[-2.4, .26], [2.4, .26], [2.42, .78], [1.25, .93], [-2.4, .96]], br: .14, cab: [[-2.33, .93], [1.2, .93], [.5, 1.5], [-2.3, 1.5]], cr: .08, bp: [-.35, -1.4] },
  halvkombi: { L: 4.15, W: 1.78, wr: .33, wx: [1.3, -1.28], body: [[-2.07, .26], [2.07, .26], [2.07, .78], [1.0, .95], [-2.07, .97]], br: .26, cab: [[-1.98, .95], [.95, .95], [.22, 1.48], [-1.55, 1.48]], cr: .18, bp: [-.55] },
  liten: { L: 3.4, W: 1.66, wr: .31, wx: [1.08, -1.08], body: [[-1.7, .26], [1.7, .26], [1.72, .8], [1.15, .95], [-1.7, .97]], br: .32, cab: [[-1.6, .95], [1.1, .95], [.5, 1.56], [-1.32, 1.58]], cr: .32, bp: [-.4] },
  suv: { L: 4.7, W: 1.92, wr: .38, wx: [1.45, -1.45], body: [[-2.35, .34], [2.35, .34], [2.37, .96], [1.4, 1.1], [-2.35, 1.12]], br: .24, cab: [[-2.25, 1.1], [1.35, 1.1], [.62, 1.76], [-2.1, 1.76]], cr: .18, bp: [-.45, -1.4] },
  sedan: { L: 4.7, W: 1.8, wr: .32, wx: [1.45, -1.4], body: [[-2.35, .26], [2.35, .26], [2.37, .78], [1.25, .93], [-1.55, .96], [-2.35, .88]], br: .2, cab: [[-1.5, .95], [1.2, .93], [.45, 1.46], [-1.05, 1.46]], cr: .14, bp: [-.4] },
  skap: { L: 5.1, W: 1.98, wr: .34, wx: [1.6, -1.6], body: [[-2.55, .3], [2.55, .3], [2.57, .95], [1.85, 1.15], [1.35, 2.1], [-2.55, 2.18]], br: [.12, .2, .2, .3, .2, .14], cab: [[1.3, 1.15], [1.8, 1.15], [1.35, 1.82], [1.0, 1.82]], cr: .06, bp: [] },
};
function makeCar(sp, extra) {
  const { L, W, wr } = sp, body = [], det = [];
  body.push([extrudeSide(sp.body, sp.br, W, .05), () => col('#ffffff')]);
  const cabTop = Math.max(...sp.cab.map(p => p[1]));
  const cabT = sp.cab.filter(p => p[1] >= cabTop - .01).map(p => p[0]);
  det.push([extrudeSide(sp.cab, sp.cr, W - .16, .03), () => col('#5f7d90')]);
  // roof, pillars and side mirrors in body colour
  const rx0 = Math.min(...cabT) - .06, rx1 = Math.max(...cabT) + .06;
  body.push([new THREE.BoxGeometry(W - .12, .08, rx1 - rx0).translate(0, cabTop + .02, (rx0 + rx1) / 2), () => col('#ffffff')]);
  const cb = sp.cab, pill = (a, b) => { const len = Math.hypot(b[0] - a[0], b[1] - a[1]), angX = Math.atan2(b[0] - a[0], b[1] - a[1]); for (const sx of [-1, 1]) body.push([new THREE.BoxGeometry(.06, len, .09).rotateX(angX).translate(sx * (W / 2 - .09), (a[1] + b[1]) / 2, (a[0] + b[0]) / 2), () => col('#ffffff')]); };
  if (sp !== CAR_SPECS.skap) { pill(cb[1], cb[2]); pill(cb[0], cb[cb.length - 1]); for (const x of sp.bp) pill([x, cb[0][1]], [x, cabTop]); }
  for (const sx of [-1, 1]) body.push([new THREE.BoxGeometry(.14, .1, .12).translate(sx * (W / 2 + .04), cb[1][1] + .08, cb[1][0] - .15), () => col('#ffffff')]);
  // wheels
  for (const z of sp.wx) for (const sx of [-1, 1]) {
    det.push([new THREE.CylinderGeometry(wr, wr, .24, 12).rotateZ(Math.PI / 2).translate(sx * (W / 2 - .12), wr, z), () => col('#24272a')]);
    det.push([new THREE.CylinderGeometry(wr * .55, wr * .55, .02, 10).rotateZ(Math.PI / 2).translate(sx * (W / 2 + .005), wr, z), () => col('#d5dadd')]);
  }
  // lights, grille, plates, bumpers
  const fz = L / 2 + .01, hy = sp.body[2][1] - .12;
  for (const sx of [-1, 1]) {
    det.push([new THREE.CylinderGeometry(.11, .11, .04, 10).rotateX(Math.PI / 2).translate(sx * (W / 2 - .3), hy, fz), () => col('#fff6d2')]);
    det.push([new THREE.BoxGeometry(.24, .14, .04).translate(sx * (W / 2 - .22), hy + .02, -fz), () => col('#d8423a')]);
  }
  det.push([new THREE.BoxGeometry(W * .38, .12, .03).translate(0, hy - .02, fz), () => col('#3b4045')]);
  for (const z of [fz + .01, -fz - .01]) { det.push([new THREE.BoxGeometry(.5, .11, .02).translate(0, .45, z), () => col('#f4f4f0')]); det.push([new THREE.BoxGeometry(.06, .11, .025).translate(z > 0 ? -.22 : .22, .45, z), () => col('#2f5fb0')]); }
  for (const z of [fz - .02, -fz + .02]) det.push([new THREE.BoxGeometry(W - .06, .1, .1).translate(0, .32, z), () => col('#4a5056')]);
  if (extra === 'taxi') { det.push([new THREE.BoxGeometry(.62, .17, .24).translate(0, cabTop + .15, (rx0 + rx1) / 2 + .2), () => col('#f2c230')]); det.push([new THREE.BoxGeometry(.64, .05, .26).translate(0, cabTop + .07, (rx0 + rx1) / 2 + .2), () => col('#2b2f33')]); }
  if (extra === 'skap') { for (const sx of [-1, 1]) det.push([new THREE.BoxGeometry(.02, .42, .7).translate(sx * (W / 2 + .01), 1.42, 1.45), () => col('#5f7d90')]); }
  return { body: merged(body), det: merged(det), L, W };
}
const CAR_TYPES = [ // mostly white, black, greys and dark blue, as on any Swedish street
  { m: CARS.makeCar('halvkombi'), w: 5, cols: ['#d9dbda', '#8d9397', '#1a1c1f', '#1d2c42', '#7d1a1c', '#3c4a55', '#b9bdc0', '#24272a'] },
  { m: CARS.makeCar('kombi'), w: 5, cols: ['#d9dbda', '#6f767b', '#1d2738', '#17191b', '#4a5157', '#b4b8ba', '#2c3b34'] },
  { m: CARS.makeCar('liten'), w: 1.5, cols: ['#d9dbda', '#a3222a', '#7f9fb0', '#1c1e21', '#c9c4b4'] },
  { m: CARS.makeCar('suv'), w: 4, cols: ['#17191b', '#d9dbda', '#7c8388', '#2f3a44', '#1f2d40'] },
  { m: CARS.makeCar('sedan'), w: 3, cols: ['#17191b', '#9aa0a4', '#d9dbda', '#27333f', '#4b1518'] },
  { m: CARS.makeCar('sedan', 'taxi'), w: 1, cols: ['#17191b', '#d9dbda'] },
  { m: CARS.makeCar('elbil'), w: 2.6, cols: ['#e6e7e6', '#22262b', '#5f6d78', '#8f1f24', '#274266', '#aeb3b5'] },
  { m: CARS.makeCar('minibuss'), w: 1, cols: ['#d9dbda', '#2b2f33', '#5c6469', '#39506b'] },
  { m: CARS.makeCar('skap', 'skap'), w: 1.2, cols: ['#dcdddb', '#dcdddb', '#cfd1cf', '#1f3f77'] },
];
const CAR_W = CAR_TYPES.reduce((s, t) => s + t.w, 0);
const pickCarType = h => { let x = h * CAR_W; for (let i = 0; i < CAR_TYPES.length; i++) { x -= CAR_TYPES[i].w; if (x <= 0) return i; } return 0; };
const FAR_CAR = CARS.makeCar('halvkombi', null, true);
const carBodyMat = CARS.carMaterial(), carDetMat = CARS.carMaterial();
{ // traffic on Essingeleden and its ramps: cars follow the one-way carriageways piece by piece, at the deck's height
  const PCS = (D.mways || []).map(m => {
    const pts = P(m.p), cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const Y = pts.map((q, i) => m.z ? Math.max(hAt(q[0], q[1]) + .12, m.z[i] + .05) : hAt(q[0], q[1]) + Math.max(.12, m.el[i]));
    return { pts, cum, Y, L: cum[cum.length - 1], ln: m.ln, w: m.w, next: [] };
  }).filter(q => q.L > 5);
  for (const d of DK.D) if (/^(vaster|traneberg|moto)$/.test(d.t)) for (const sg of [1, -1]) { // both ways over the long bridges
    const pts = d.p.map((p, i) => { const a = d.p[Math.max(0, i - 1)], b = d.p[Math.min(d.p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, o = -sg * d.w * (d.t === 'moto' ? .25 : .2); return [p[0] - (b[1] - a[1]) / l * o, p[1] + (b[0] - a[0]) / l * o, p[2] + .07]; }); if (sg < 0) pts.reverse();
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); PCS.push({ pts, cum, Y: pts.map(q => q[2]), L: cum[cum.length - 1], ln: d.t === 'moto' ? 3 : 2, w: d.t === 'moto' ? d.w * .42 : 7.4, next: [], deck: 1 }); }
  PCS.forEach(a => { const e = a.pts[a.pts.length - 1]; PCS.forEach(b => { if (a !== b && Math.hypot(b.pts[0][0] - e[0], b.pts[0][1] - e[1]) < (b.deck || a.deck ? 14 : 4)) { const u = a.pts[a.pts.length - 2], v = b.pts[1]; if ((e[0] - u[0]) * (v[0] - b.pts[0][0]) + (e[1] - u[1]) * (v[1] - b.pts[0][1]) > 0) a.next.push(b); } }); });
  const starts = PCS.filter(q => q.ln >= 2); // spawn on the main carriageways
  if (starts.length) {
    const N = isTouch ? 30 : 74, cars = [];
    const at = (pc, d) => { let i = 1; while (i < pc.cum.length - 1 && pc.cum[i] < d) i++; const f = Math.min(1, Math.max(0, (d - pc.cum[i - 1]) / ((pc.cum[i] - pc.cum[i - 1]) || 1))), a = pc.pts[i - 1], b = pc.pts[i];
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, pc.Y[i - 1] + (pc.Y[i] - pc.Y[i - 1]) * f, b[0] - a[0], b[1] - a[1], (pc.Y[i] - pc.Y[i - 1]) / ((pc.cum[i] - pc.cum[i - 1]) || 1)]; };
    const spawn = c => { c.pc = starts[Math.floor(Math.random() * starts.length)]; c.d = Math.random() * c.pc.L; c.lane = Math.floor(Math.random() * c.pc.ln); };
    for (let i = 0; i < N; i++) { const t = pickCarType(Math.random()), tc = CAR_TYPES[t].cols, c = { t, col: col(tc[Math.floor(Math.random() * tc.length)]), v: 19 + Math.random() * 7 }; spawn(c); cars.push(c); }
    const meshes = CAR_TYPES.map((T, k) => { const n = Math.max(1, cars.filter(c => c.t === k).length), b = new THREE.InstancedMesh(T.m.body, carBodyMat, n), d = new THREE.InstancedMesh(T.m.det, carDetMat, n); [b, d].forEach(m => { m.castShadow = true; m.frustumCulled = false; m.count = 0; m.castShadow = m === b; scene.add(m); }); return { b, d }; }), farM = new THREE.InstancedMesh(FAR_CAR, carBodyMat, N); farM.count = 0; farM.frustumCulled = false; scene.add(farM);
    const q = new THREE.Quaternion(), e3 = new THREE.Euler(0, 0, 0, 'YXZ');
    window.__mwTraffic = dt => {
      meshes.forEach(m => m.b.count = m.d.count = 0); farM.count = 0;
      for (const c of cars) {
        // keep a gap to the car ahead in the same lane of the same piece
        let gap = 1e9; for (const o of cars) if (o !== c && o.pc === c.pc && o.lane === c.lane && o.d > c.d) gap = Math.min(gap, o.d - c.d);
        const v = gap < 14 ? Math.max(0, c.v * (gap - 7) / 7) : c.v;
        c.d += v * dt;
        while (c.d > c.pc.L) { c.d -= c.pc.L; const nx = c.pc.next; if (!nx.length) { spawn(c); break; } const n2 = nx[Math.floor(Math.random() * nx.length)]; c.pc = n2; c.lane = Math.min(c.lane, n2.ln - 1); }
        const [x, y, h, dx, dy, sl] = at(c.pc, c.d), l = Math.hypot(dx, dy) || 1, lo = -c.pc.w / 2 + .6 + (c.lane + .5) * (c.pc.w - 1.2) / c.pc.ln;
        const px = x - dy / l * -lo, py = y + dx / l * -lo;
        e3.set(-Math.atan(sl), Math.PI - Math.atan2(dx, dy), 0); q.setFromEuler(e3);
        M4.compose(V3.set(px, h, -py), q, S3.set(1, 1, 1));
        if (Math.hypot(px - camera.position.x, py + camera.position.z) > 95) { const j = farM.count++; farM.setMatrixAt(j, M4); farM.setColorAt(j, c.col); continue; }
        const m = meshes[c.t], j = m.b.count++; m.d.count++; m.b.setMatrixAt(j, M4); m.d.setMatrixAt(j, M4); m.b.setColorAt(j, c.col);
      }
      farM.instanceMatrix.needsUpdate = true; if (farM.instanceColor) farM.instanceColor.needsUpdate = true;
      meshes.forEach(m => { m.b.instanceMatrix.needsUpdate = m.d.instanceMatrix.needsUpdate = true; if (m.b.instanceColor) m.b.instanceColor.needsUpdate = true; });
    };
  }
}
const snowMats = [];
// ---------- parked cars along streets (OSM parking lanes, else assumed parallel parking); detailed near you, simple far away
// a car stands on its four wheels: pitched and rolled with the street
const QE = new THREE.Euler(0, 0, 0, 'YXZ');
function carTilt(x, y, r, l = 1.4, w = .75) { const s = Math.sin(r), c = Math.cos(r), H = (X, Y) => LV.along(X, Y, s, -c), f = H(x + s * l, y - c * l), b = H(x - s * l, y + c * l), R = H(x + c * w, y + s * w), L = H(x - c * w, y - s * w); QE.set(-Math.max(-.3, Math.min(.3, Math.atan((f - b) / (2 * l)))), r, Math.max(-.2, Math.min(.2, Math.atan((R - L) / (2 * w))))); return (f + b) / 2; }
function carM(x, y, r) { const h = carTilt(x, y, r); return M4.compose(V3.set(x, h, -y), Q4.setFromEuler(QE), S3.set(1, 1, 1)); }
const parkedCars = [];
{
  const jx = D.junctions || [], jgrid = new Map(); jx.forEach(j => gridAdd(jgrid, j[0], j[1], j[0], j[1], j));
  const xg = new Map(); (D.xcross || []).forEach(c => gridAdd(xg, c[0], c[1], c[0], c[1], c));
  const nearJ = (x, y, r) => near(jgrid, x, y).some(j => Math.hypot(j[0] - x, j[1] - y) < r) || near(xg, x, y).some(c => Math.hypot(c[0] - x, c[1] - y) < 5.5);
  // a parked car must stand clear of walls, fences and steps in the ground, and leave a lane you can drive through
  const cg = new Map(), segD = (x, y, e) => { const ex = e[2] - e[0], ey = e[3] - e[1], l2 = ex * ex + ey * ey || 1, t = Math.max(0, Math.min(1, ((x - e[0]) * ex + (y - e[1]) * ey) / l2)); return Math.hypot(x - e[0] - ex * t, y - e[1] - ey * t); };
  const streetMid = new Map(); for (const r of D.roads) if (r.k === 0 && !r.b) { const p = P(r.p), o = 1.05 * ((r.pr || 0) - (r.pl || 0)); for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * o, ny = (b[0] - a[0]) / l * o; gridAdd(streetMid, a[0] + nx, a[1] + ny, b[0] + nx, b[1] + ny, [a[0] + nx, a[1] + ny, b[0] + nx, b[1] + ny, 0]); } }
  const fits = (x, y, h, L, W, row) => { const fx = Math.sin(h), fy = -Math.cos(h), rx = -fy, ry = fx; if (!asphAt(x, y) || inBuildingQ(x, y) || [[.5, .5], [.5, -.5], [-.5, .5], [-.5, -.5]].some(([l, w]) => inBuildingQ(x + fx * l * L + rx * w * W, y + fy * l * L + ry * w * W)) || [[.4, 0], [-.4, 0], [0, .42], [0, -.42]].filter(([l, w]) => !asphAt(x + fx * l * L + rx * w * W, y + fy * l * L + ry * w * W)).length > 1) return false; let lo = 1e9, hi = -1e9; const E = near(grid, x, y).filter(e => !e.gap && !e.car && !e.lv);
    for (const l of [-.5, -.25, 0, .25, .5]) for (const w of [-.5, 0, .5]) { const qx = x + fx * l * L + rx * w * W, qy = y + fy * l * L + ry * w * W, g = hAt(qx, qy); lo = Math.min(lo, g - l * 0); hi = Math.max(hi, g); if (w && E.some(e => segD(qx, qy, e) < .3)) return false; }
    if (E.some(e => { for (const l of [-.5, 0, .5]) { const qx = x + fx * l * L, qy = y + fy * l * L; if (segD(qx, qy, e) < W * .5 + .1) return true; } return false; })) return false;
    if (Math.abs(hAt(x + rx * W * .55, y + ry * W * .55) - hAt(x - rx * W * .55, y - ry * W * .55)) > .45 || hi - lo > L * .22 + .35) return false;
    for (const c of near(cg, x, y)) { const dx = c[0] - x, dy = c[1] - y, a = Math.abs(dx * fx + dy * fy), b = Math.abs(dx * rx + dy * ry); if (!row && !c.row && a < 5.6 && b > 2.4 && b < 5.6) return false; if (a < 2.2 && b < 1.9) return false; }
    if (!row && W < 2.4 && near(streetMid, x, y).some(e => { for (const l of [-.5, 0, .5]) if (segD(x + fx * l * L, y + fy * l * L, e) < W * .5 + 1.15 + e[4]) return true; return false; })) return false;
    return true; };
  (D.parking || []).forEach((pl, li) => {
    const p = P(pl.p.map(v => v * 10)); let acc = 5, total = 0;
    for (let i = 1; i < p.length; i++) total += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    const step = pl.o === 0 ? 5.6 : 2.6; let run = 0;
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1], b = p[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < .3) { continue; } const dx = (b[0] - a[0]) / len, dy = (b[1] - a[1]) / len;
      while (acc < len) {
        const at = run + acc; if (at > total - 4) break;
        const k = li * 131 + Math.floor(at);
        if (hash(k) > (pl.auto ? .4 : .2)) {
          const nx = -dy * pl.s, ny = dx * pl.s, off = pl.o === 0 ? pl.w / 2 - 1.05 : pl.w / 2 - 2.3;
          const x = a[0] + dx * acc + nx * off, y = a[1] + dy * acc + ny * off;
          if (!inBuilding(x, y) && !nearSign(x, y, 16) && pip(shore, x, y) && !nearJ(x, y, pl.w / 2 + 6) && !(window.__busNear && window.__busNear(x, y, .95))) {
            const t = pickCarType(hash(k * 7));
            const fs = (hash(k * 5) < .85 ? -pl.s : pl.s); const head = pl.o === 0 ? ang(dx * fs, dy * fs) : ang(-nx, -ny) + (pl.o === 1 ? .5 * (pl.L || 1) : 0);
            const tc = CAR_TYPES[t].cols;
            if (onDeck(x, y) || !fits(x, y, head, CAR_TYPES[t].m.L, CAR_TYPES[t].m.W, pl.o)) { acc += step; continue; }
            const pc = [x, y, head, col(tc[Math.floor(hash(k * 11) * tc.length)]), t]; pc.row = pl.o; parkedCars.push(pc); gridAdd(cg, x, y, x, y, pc);
            pc.edges = addBox(x, y, head, CAR_TYPES[t].m.L / 2, CAR_TYPES[t].m.W / 2); pc.edges.forEach(e => e.car = 1);
          }
        }
        acc += step;
      }
      acc -= len; run += len;
    }
  });
  const near_ = CAR_TYPES.map(t => { const n = Math.max(1, parkedCars.filter(c => CAR_TYPES[c[4]] === t).length); const b = new THREE.InstancedMesh(t.m.body, carBodyMat, n), d = new THREE.InstancedMesh(t.m.det, carDetMat, n); [b, d].forEach(m => { m.receiveShadow = true; m.castShadow = m === b; m.frustumCulled = false; m.count = 0; scene.add(m); }); return { b, d }; });
  const far = tiledRef(FAR_CAR, carBodyMat, parkedCars, c => carM(c[0], c[1], c[2]), c => c[3]);
  let lx = 1e9, ly = 1e9; const R = isTouch ? 60 : 85, HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
  window.__carLOD = (px, py) => {
    if (Math.hypot(px - lx, py - ly) < 25) return; lx = px; ly = py;
    near_.forEach(n => n.b.count = n.d.count = 0);
    parkedCars.forEach((c, i) => {
      const isNear = Math.abs(c[0] - px) < R && Math.abs(c[1] - py) < R;
      if (c.hidden) { const f = far.at[i]; f.m.setMatrixAt(f.j, HIDE); return; } // someone is driving it
      carM(c[0], c[1], c[2]);
      const f = far.at[i]; f.m.setMatrixAt(f.j, isNear ? HIDE : M4);
      if (isNear) { const n = near_[c[4]], j = n.b.count++; n.d.count++; n.b.setMatrixAt(j, M4); n.d.setMatrixAt(j, M4); n.b.setColorAt(j, c[3]); }
    });
    far.meshes.forEach(m => m.instanceMatrix.needsUpdate = true);
    near_.forEach(n => { n.b.instanceMatrix.needsUpdate = n.d.instanceMatrix.needsUpdate = true; if (n.b.instanceColor) n.b.instanceColor.needsUpdate = true; });
  };
  window.__nCars = parkedCars.length;
  window.__parked = { list: parkedCars, refresh: () => { lx = 1e9; }, near: (x, y, r) => { let b = null, bd = r; for (const c of parkedCars) { if (c.hidden) continue; const d = Math.hypot(c[0] - x, c[1] - y); if (d < bd) { bd = d; b = c; } } return b; } };
}

// ---------- traffic: cars driving on the street graph
const traffic = { agents: [] };
{
  const G = D.graph || { n: [], e: [], sig: [] };
  const nodes = G.n.map((q, i) => ({ x: q[0], y: q[1], sig: G.sig[i], out: [], r: 4, off: hash(i * 13) * 34 }));
  const edges = G.e.map(e => { const p = []; for (let i = 0; i < e.p.length; i += 2) p.push([e.p[i], e.p[i + 1]]); return { ...e, pts: p, L: cumOf(p).at(-1) }; });
  edges.forEach(e => { for (const n of [nodes[e.a], nodes[e.b]]) n.r = Math.min(8, Math.max(n.r, e.w / 2 + 1.2)); });
  const offsetLine = (pts, o) => pts.map((q, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [q[0] - (b[1] - a[1]) / l * o, q[1] + (b[0] - a[0]) / l * o]; });
  const lanes = [];
  edges.forEach(e => {
    for (const dir of [1, -1]) {
      if ((e.ow === 1 && dir < 0) || (e.ow === -1 && dir > 0)) continue;
      const own = dir > 0 ? e.lf : e.lb; // every lane has its own line, measured between the kerbs and the parked cars (nivaer/filer.py)
      for (const q0 of own && own.length ? own : [null]) {
      let pts; if (q0) { pts = []; for (let i = 0; i < q0.length; i += 2) pts.push([q0[i], q0[i + 1]]); } else { pts = offsetLine(e.pts, laneOffset(e, dir > 0)); if (dir < 0) pts = pts.slice().reverse(); }
      if (pts.length < 2) continue;
      const from = dir > 0 ? e.a : e.b, to = dir > 0 ? e.b : e.a;
      const c = cumOf(pts), L = c.at(-1), s0 = Math.min(nodes[from].r, L * .4), s1 = Math.max(L - nodes[to].r, L * .6);
      const trimmed = []; for (let s = s0; s < s1; s += 2) trimmed.push(pathAt(pts, c, s).slice(0, 2)); trimmed.push(pathAt(pts, c, s1).slice(0, 2));
      if (trimmed.length < 2) continue;
      const lane = { e, dir, from, to, p: trimmed, c: cumOf(trimmed), out: e.out, vmax: Math.min(e.v / 3.6, 12.5) * .8 };
      lane.L = lane.c.at(-1);
      const st = pathAt(lane.p, lane.c, 0), en = pathAt(lane.p, lane.c, lane.L); lane.sd = [st[2], st[3]]; lane.ed = [en[2], en[3]];
      lane.mid = pathAt(lane.p, lane.c, lane.L / 2);
      lanes.push(lane); nodes[from].out.push(lane);
      } }
  });
  // the streets on the other side, from the far city's road list: a lane that ends on the far shore goes on there, and cars come in the same way
  const FR = ((window.__farRoads) || []).filter(r => !r[0]).map(r => { const p = []; for (let i = 2; i < r.length; i += 3) p.push([r[i], r[i + 1], r[i + 2]]); return p; });
  const onward = (x, y, dx, dy, need) => { const out = [], used = new Set(); let L = 0; while (L < need) { let best = null; FR.forEach((p, i) => { if (used.has(i) || p.length < 2) return; for (const rev of [0, 1]) { const q = rev ? p.slice().reverse() : p, a = q[0], b = q[Math.min(q.length - 1, 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, d = Math.hypot(a[0] - x, a[1] - y), cs = ((b[0] - a[0]) * dx + (b[1] - a[1]) * dy) / l, ah = (a[0] - x) * dx + (a[1] - y) * dy; if (d > (out.length ? 7 : 17) || cs < .55 || ah < -4) continue; const sc = d * .12 - cs * 2; if (!best || sc < best.sc) best = { sc, i, q }; } });
      if (!best) break; used.add(best.i); for (const v of best.q) { const e = out[out.length - 1]; if (e && Math.hypot(v[0] - e[0], v[1] - e[1]) < 1.5) continue; if (e) L += Math.hypot(v[0] - e[0], v[1] - e[1]); out.push(v); } const a = out[out.length - 2], b = out[out.length - 1]; if (!a) break; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; x = b[0]; y = b[1]; dx = (b[0] - a[0]) / l; dy = (b[1] - a[1]) / l; }
    return L > 60 ? out : null; };
  const extLane = (pts, side) => { const xy = offsetLine(pts, side), c = cumOf(xy), l = { e: { ext: 1 }, dir: 1, p: xy, c, L: c.at(-1), vmax: 11, z: [], ext: 1, h: pts.map(q => q[2] + .3) }, a = pathAt(xy, c, 0), b = pathAt(xy, c, l.L); l.sd = [a[2], a[3]]; l.ed = [b[2], b[3]]; l.mid = pathAt(xy, c, l.L / 2); return l; };
  traffic.inlets = [];
  for (const l of lanes.slice()) { if (!l.out) continue; const en = l.p.at(-1), st = l.p[0];
    if (!nodes[l.to].out.some(o => o.e !== l.e) && !pip(shore, en[0], en[1])) { const w = onward(en[0], en[1], l.ed[0], l.ed[1], 240); if (w) { const x = extLane(w, -2.7); nodes.push({ x: x.p.at(-1)[0], y: x.p.at(-1)[1], out: [], r: 0, off: 0 }); x.to = nodes.length - 1; x.from = l.to; l.exit = x; } }
    if (!lanes.some(o => o.to === l.from && o.e !== l.e) && !pip(shore, st[0], st[1])) { const w = onward(st[0], st[1], -l.sd[0], -l.sd[1], 240); if (w) { const x = extLane(w.slice().reverse(), -2.7); x.to = l.from; x.from = -1; x.into = l; traffic.inlets.push(x); } } }
  traffic.lanes = lanes; traffic.nodes = nodes;
  const farZ = new Map(); for (const p of FR) for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4)); for (let k = 0; k <= n; k++) { const t = k / n, q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; gridAdd(farZ, q[0], q[1], q[0], q[1], q); } }
  const beyondZ = (a, x, y) => { // height of a car that has left the island and its bridges
    const L = a.path; if (L.h) { let i = 0; while (i < L.c.length - 2 && L.c[i + 1] < a.s) i++; const f = Math.max(0, Math.min(1, (a.s - L.c[i]) / ((L.c[i + 1] - L.c[i]) || 1))); return L.h[i] + (L.h[i + 1] - L.h[i]) * f; }
    if (!(a.lane.ext || a.lane.out || (a.next && a.next.ext)) || pip(shore, x, y) || onDeck(x, y, .5)) return null; let b = null, bd = 900; for (const q of near(farZ, x, y)) { const d = (q[0] - x) ** 2 + (q[1] - y) ** 2 + (a.z == null ? 0 : (q[2] + .3 - a.z) ** 2 * 40); if (d < bd) { bd = d; b = q; } } return b ? b[2] + .3 : a.z ?? null; };
  const phaseOf = (node, dx, dy, now) => { const a = ((Math.atan2(dx, dy) % Math.PI) + Math.PI) % Math.PI, g = Math.round(a / (Math.PI / 2)) % 2, t = (now + node.off) % 34; if (g === 0) return t < 14 ? 'g' : t < 17 ? 'y' : 'r'; return t >= 17 && t < 31 ? 'g' : t >= 31 ? 'y' : 'r'; };
  traffic.phaseOf = phaseOf;
  const turnPath = (a, b, node) => { // quadratic bezier from the end of lane a to the start of lane b
    const p0 = a.p.at(-1), p2 = b.p[0], d = Math.hypot(p2[0] - p0[0], p2[1] - p0[1]);
    const c1 = [p0[0] + a.ed[0] * d * .5, p0[1] + a.ed[1] * d * .5], c2 = [p2[0] - b.sd[0] * d * .5, p2[1] - b.sd[1] * d * .5];
    const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10, u = 1 - t; pts.push([u * u * u * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p2[0], u * u * u * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p2[1]]); }
    return { p: pts, c: cumOf(pts) };
  };
  const chooseNext = lane => {
    if (lane.into) return lane.into; if (lane.exit) return lane.exit; const opts = nodes[lane.to].out.filter(l => l.e !== lane.e); if (!opts.length) return null;
    const w = opts.map(l => { const cs = l.sd[0] * lane.ed[0] + l.sd[1] * lane.ed[1], q = lane.p.at(-1), side = Math.abs((l.p[0][0] - q[0]) * -lane.ed[1] + (l.p[0][1] - q[1]) * lane.ed[0]); return (l.out ? .25 : 1) * (cs > .7 ? 2.2 * (side > 2 ? .12 : 1) : cs > -.3 ? 1 : .05); }); // straight on stays in its lane
    let x = Math.random() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < opts.length; i++) { x -= w[i]; if (x <= 0) return opts[i]; } return opts[0];
  };
  // meshes: one instanced pair per car type
  const N = isTouch ? 36 : 75;
  const meshes = CAR_TYPES.map(t => { const b = new THREE.InstancedMesh(t.m.body, carBodyMat, N), d = new THREE.InstancedMesh(t.m.det, carDetMat, N); [b, d].forEach(m => { m.castShadow = m === b; m.frustumCulled = false; m.count = 0; scene.add(m); }); return { b, d }; }), farT = new THREE.InstancedMesh(FAR_CAR, carBodyMat, N); farT.count = 0; farT.frustumCulled = false; scene.add(farT);
  const hgrid = new Map(), HC = 20, hkey = (x, y) => Math.floor(x / HC) * 100000 + Math.floor(y / HC);
  const hadd = o => { const k = hkey(o.x, o.y); let a = hgrid.get(k); if (!a) hgrid.set(k, a = []); a.push(o); };
  const hnear = (x, y) => { const out = [], i0 = Math.floor(x / HC), j0 = Math.floor(y / HC); for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) { const a = hgrid.get(i * 100000 + j); if (a) out.push(...a); } return out; };
  traffic.blocked = (x, y, hx, hy, len, self) => { // gap to the nearest thing ahead in the same lane
    let gap = 99;
    for (const o of hnear(x, y)) {
      if (o === self) continue;
      const dx = o.x - x, dy = o.y - y, ah = dx * hx + dy * hy, lat = Math.abs(-dx * hy + dy * hx);
      if (ah <= 0 || ah > 22 || lat > 1.9) continue;
      if (o.hx !== undefined && (o.hx * hx + o.hy * hy) < -.2) continue; // oncoming
      gap = Math.min(gap, ah - (len + (o.len || 1)) / 2);
    }
    return gap;
  };
  // zebra crossings along each lane: [distance along the lane, crossing]. A crossing is taken while somebody walks on it or steps up to it
  const ZEB = (D.xcross || []).map(c => ({ x: c[0], y: c[1], dx: Math.sin(c[2]), dy: Math.cos(c[2]), w: c[3] / 2, t: 0 })), zg = new Map(); ZEB.forEach(z => gridAdd(zg, z.x, z.y, z.x, z.y, z));
  for (const l of lanes) { l.z = []; const pp = l.p; for (let i = 0; i < pp.length - 1; i++) { const a = pp[i], b = pp[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L; for (let q = 0; q <= L; q += 15) for (const z of near(zg, a[0] + ux * q, a[1] + uy * q)) { if (Math.abs(z.dx * ux + z.dy * uy) < .8 || l.z.some(e => e[1] === z)) continue; const t = (z.x - a[0]) * ux + (z.y - a[1]) * uy, o = Math.abs(-(z.x - a[0]) * uy + (z.y - a[1]) * ux); if (t < 0 || t > L || o > z.w) continue; l.z.push([l.c[i] + t, z]); } } }
  const zebraTick = (px, py, now) => { const mark = (x, y, pad) => { for (const z of near(zg, x, y)) { const ex = x - z.x, ey = y - z.y, u = Math.abs(ex * z.dx + ey * z.dy), v = Math.abs(-ex * z.dy + ey * z.dx); if (u < 2.2 && v < z.w + pad) z.t = now + .5; } }; for (const w of window.__crossing || []) mark(w.x, w.y, .3); if (playing && !ride.bus && !ride.taxi && !(window.__ow && window.__ow.mode)) mark(px, py, 1.5); };
  let spawnT = 0;
  const spawnOne = (px, py) => {
    if (traffic.inlets.length && Math.random() < .3) { const l = traffic.inlets[Math.floor(Math.random() * traffic.inlets.length)], q = pathAt(l.p, l.c, 1), e = l.p.at(-1); if (Math.hypot(e[0] - px, e[1] - py) < 420 && !hnear(q[0], q[1]).some(o => Math.hypot(o.x - q[0], o.y - q[1]) < 16)) { const t = pickCarType(Math.random()), tc = CAR_TYPES[t].cols, a = { lane: l, path: l, phase: 'lane', s: 1, v: 10, t, c: col(tc[Math.floor(Math.random() * tc.length)]), x: q[0], y: q[1], hx: q[2], hy: q[3], len: CAR_TYPES[t].m.L, next: null, wait: 0, z: l.h[0] }; traffic.agents.push(a); hadd(a); return; } }
    for (let tries = 0; tries < 12; tries++) {
      const l = lanes[Math.floor(Math.random() * lanes.length)]; if (l.out) continue;
      const d = Math.hypot(l.mid[0] - px, l.mid[1] - py); if (d < 50 || d > 300) continue;
      const s = Math.random() * l.L, q = pathAt(l.p, l.c, s);
      if (hnear(q[0], q[1]).some(o => Math.hypot(o.x - q[0], o.y - q[1]) < 12)) continue;
      const t = pickCarType(Math.random()), tc = CAR_TYPES[t].cols;
      const a = { lane: l, path: l, phase: 'lane', s, v: l.vmax * .8, t, c: col(tc[Math.floor(Math.random() * tc.length)]), x: q[0], y: q[1], hx: q[2], hy: q[3], len: CAR_TYPES[t].m.L, next: null, wait: 0 };
      traffic.agents.push(a); hadd(a); return;
    }
  };
  window.__traffic = (dt, px, py, now, busList) => {
    // rebuild the hash: cars, buses, the player
    hgrid.clear(); traffic.agents.forEach(hadd); (busList || []).forEach(hadd); for (const w of window.__crossing || []) hadd(w);
    if (!ride.bus) hadd(window.__playerObs ? window.__playerObs(px, py) : { x: px, y: py, len: 1, player: 1 });
    zebraTick(px, py, now);
    const target = Math.round(N * (nightF > .7 ? .35 : 1));
    if (traffic.agents.length < target * .7) for (let k = 0; k < 10; k++) spawnOne(px, py);
    else if ((spawnT -= dt) < 0 && traffic.agents.length < target) { spawnT = .15; spawnOne(px, py); }
    for (let i = traffic.agents.length - 1; i >= 0; i--) {
      const a = traffic.agents[i];
      if (Math.hypot(a.x - px, a.y - py) > (a.lane.ext || a.lane.out ? 720 : 380)) { traffic.agents.splice(i, 1); continue; }
      let tv = a.phase === 'turn' ? 4.5 : a.lane.vmax;
      const rem = a.path.c.at(-1) - a.s;
      if (a.phase === 'lane') {
        if (!a.next && rem < 30) a.next = chooseNext(a.lane) || 'end';
        const node = nodes[a.lane.to];
        if (node.sig && rem < 16) { const ph = phaseOf(node, a.lane.ed[0], a.lane.ed[1], now); if (ph !== 'g' && !(ph === 'y' && rem < 4)) tv = Math.min(tv, Math.max(0, rem - 1.2) * .9); }
        else if (rem < 7 && node.busy && node.busy.a !== a && node.busy.until > now && a.wait < 4) tv = Math.min(tv, Math.max(0, rem - 1) * .8);
      }
      if (a.phase === 'lane' && !(a.ghost > 0)) for (const [zs, z] of a.lane.z) { const g = zs - a.s - a.len / 2 - 2.4; if (g > -1.2 && g < 20 && z.t > now && (g > 0 || a.v < 1.5) && a.v * a.v / 12 < g + 1.5) tv = Math.min(tv, Math.max(0, g) * .85); }
      const gap = a.ghost > 0 ? 99 : traffic.blocked(a.x, a.y, a.hx, a.hy, a.len, a);
      tv = Math.min(tv, Math.max(0, gap - 2.2) * 1.1);
      a.wait = tv < .3 ? a.wait + dt : 0; if (a.wait > 7) { a.ghost = 2; a.wait = 0; } if (a.ghost > 0) a.ghost -= dt;
      a.v += Math.max(-7 * dt, Math.min(2.6 * dt, tv - a.v));
      a.s += a.v * dt;
      if (a.s >= a.path.c.at(-1)) {
        const over = a.s - a.path.c.at(-1);
        if (a.phase === 'lane') {
          if (a.next === 'end' || !a.next) { traffic.agents.splice(i, 1); continue; }
          const tp = turnPath(a.lane, a.next, nodes[a.lane.to]); a.path = tp; a.phase = 'turn'; a.s = over;
          nodes[a.lane.to].busy = { a, until: now + tp.c.at(-1) / 4 + .8 };
        } else {
          a.lane = a.next; a.path = a.next; a.next = null; a.phase = 'lane'; a.s = over;
        }
      }
      const q = pathAt(a.path.p, a.path.c, a.s);
      a.x = q[0]; a.y = q[1];
      const k = Math.min(1, dt * 7); let hx = a.hx + (q[2] - a.hx) * k, hy = a.hy + (q[3] - a.hy) * k; const hl = Math.hypot(hx, hy) || 1; a.hx = hx / hl; a.hy = hy / hl;
    }
    meshes.forEach(m => m.b.count = m.d.count = 0); farT.count = 0;
    for (const a of traffic.agents) {
      carM(a.x, a.y, ang(a.hx, a.hy)); { const z = beyondZ(a, a.x, a.y); if (z !== null) { a.z = a.z == null ? z : a.z + (z - a.z) * .25; M4.compose(V3.set(a.x, a.z, -a.y), Q4.setFromAxisAngle(Y_UP, ang(a.hx, a.hy)), S3.set(1, 1, 1)); } else a.z = V3.y; }
      if (Math.hypot(a.x - camera.position.x, a.y + camera.position.z) > 95 && farT.count < N) { const j = farT.count++; farT.setMatrixAt(j, M4); farT.setColorAt(j, a.c); continue; }
      const m = meshes[a.t]; if (m.b.count >= N) continue; const j = m.b.count++; m.d.count++;
      m.b.setMatrixAt(j, M4); m.d.setMatrixAt(j, M4); m.b.setColorAt(j, a.c);
    }
    farT.instanceMatrix.needsUpdate = true; if (farT.instanceColor) farT.instanceColor.needsUpdate = true;
    meshes.forEach(m => { m.b.instanceMatrix.needsUpdate = m.d.instanceMatrix.needsUpdate = true; if (m.b.instanceColor) m.b.instanceColor.needsUpdate = true; });
  };
  // traffic lights at the mapped signal positions
  const heads = [];
  for (const [x, y, a, w, dirFlag] of D.xsig || []) {
    const dx = Math.sin(a), dy = Math.cos(a);
    for (const sgn of dirFlag ? [dirFlag] : [1, -1]) { // light faces traffic travelling in direction sgn*(dx,dy), standing on its right
      const tx = dx * sgn, ty = dy * sgn; let px_ = x + ty * (w / 2 + .5), py_ = y - tx * (w / 2 + .5); if (asphAt(px_, py_)) for (let q = .5; q < 8; q += .5) { const s = [q, -q].find(v => !asphAt(px_ + ty * v, py_ - tx * v)); if (s !== undefined) { const v = s + Math.sign(s) * .3; px_ += ty * v; py_ -= tx * v; break; } } // on the pavement or a refuge, never in the lane
      if (inBuilding(px_, py_) || asphAt(px_, py_)) continue;
      let node = null, nd = 40; nodes.forEach(n => { const d = Math.hypot(n.x - x, n.y - y); if (n.sig && d < nd) { nd = d; node = n; } });
      heads.push({ x: px_, y: py_, rot: ang(-tx, -ty), node, tx, ty });
    }
  }
  const place = h => M4.compose(V3.set(h.x, hAt(h.x, h.y), -h.y), Q4.setFromAxisAngle(Y_UP, h.rot), S3.set(1, 1, 1));
  instanced(merged([[new THREE.CylinderGeometry(.07, .08, 3.3, 8).translate(0, 1.65, 0), () => col('#3a3f44')], [new THREE.BoxGeometry(.34, 1.0, .26).translate(0, 3.0, .12), () => col('#2b2f33')], [new THREE.BoxGeometry(.3, .5, .1).translate(0, 1.1, .1), () => col('#f2c230')]]), new THREE.MeshLambertMaterial({ vertexColors: true }), heads, place);
  const lampMesh = ['#ff4a3d', '#ffc23a', '#4ade80'].map((c, k) => { const m = new THREE.InstancedMesh(new THREE.CylinderGeometry(.1, .1, .06, 10).rotateX(Math.PI / 2).translate(0, 3.3 - k * .3, .26), new THREE.MeshBasicMaterial({ color: 0xffffff }), Math.max(1, heads.length)); heads.forEach((h, i) => { place(h); m.setMatrixAt(i, M4); }); m.frustumCulled = false; scene.add(m); return { m, on: col(c), off: col(c).multiplyScalar(.18) }; });
  lampMesh.forEach((L, k) => heads.forEach((h, i) => L.m.setColorAt(i, k === 2 ? L.on : L.off)));
  let lt = 0;
  window.__lights = (dt, now) => { if ((lt -= dt) > 0) return; lt = .25; heads.forEach((h, i) => { const ph = h.node ? phaseOf(h.node, h.tx, h.ty, now) : 'g'; lampMesh.forEach((L, k) => L.m.setColorAt(i, (k === 0 && ph === 'r') || (k === 1 && ph === 'y') || (k === 2 && ph === 'g') ? L.on : L.off)); }); lampMesh.forEach(L => { if (L.m.instanceColor) L.m.instanceColor.needsUpdate = true; }); };
}

// ---------- bike racks with real positions, and parked bikes you can borrow
const parkedBikes = [];
{
  const hoops = [];
  // more bikes: small racks outside every third shop, café and restaurant, on the pavement towards the street
  const extraRacks = [];
  const realRacks = (D.bikes || []).some(r => r[3]); // the city's own rack register: no invented racks then
  (D.signsAll || []).forEach((q, i) => {
    if (realRacks || i % 3 || !/^(shop|amenity:(restaurant|cafe|fast_food|pub|bar))/.test(q[3] || '')) return;
    const nr = nearestRoad(q[0], q[1], [0]); if (!nr || nr.d > 25) return;
    const ux = (nr.cx - q[0]) / (nr.d || 1), uy = (nr.cy - q[1]) / (nr.d || 1), x = q[0] + ux * 2.4, y = q[1] + uy * 2.4;
    if (inBuilding(x, y) || Math.hypot(nr.cx - x, nr.cy - y) < nr.w / 2 + 1.2 || extraRacks.some(r => Math.hypot(r[0] - x, r[1] - y) < 25) || (D.bikes || []).some(r => Math.hypot(r[0] - x, r[1] - y) < 25)) return;
    extraRacks.push([x, y, 6]);
  });
  window.__extraRacks = extraRacks.length;
  for (const [x0, y0, cap] of (D.bikes || []).concat(extraRacks)) {
    const nr = nearestRoad(x0, y0); const dx = nr ? nr.ex / (Math.hypot(nr.ex, nr.ey) || 1) : 1, dy = nr ? nr.ey / (Math.hypot(nr.ex, nr.ey) || 1) : 0;
    const n = Math.max(2, Math.min(8, Math.round(cap / 2)));
    for (let i = 0; i < n; i++) {
      const o = (i - (n - 1) / 2) * .8, x = x0 + dx * o, y = y0 + dy * o;
      if (inBuilding(x, y)) continue;
      const a = ang(-dy, dx); hoops.push([x, y, a]);
      if (hash(Math.floor(x * 13) + Math.floor(y * 7)) < .75) parkedBikes.push({ x: x + Math.sin(a) * 0, y, a, c: BIKE_COLS[Math.floor(hash(Math.floor(x * 3 + y)) * BIKE_COLS.length)] });
    }
  }
  const hoopGeo = merged([[new THREE.TorusGeometry(.38, .03, 6, 12, Math.PI).translate(0, .3, 0), () => col('#8f969c')]]);
  instanced(hoopGeo, new THREE.MeshLambertMaterial({ vertexColors: true }), hoops, h => M4.compose(V3.set(h[0], hAt(h[0], h[1]), -h[1]), Q4.setFromAxisAngle(Y_UP, h[2] + Math.PI / 2), S3.set(1, 1, 1)));
  const bm = new THREE.InstancedMesh(BIKE_GEO, new THREE.MeshLambertMaterial({ vertexColors: true }), parkedBikes.length + 1);
  bm.castShadow = true; bm.frustumCulled = false; scene.add(bm);
  const put = (b, i) => { M4.compose(V3.set(b.x, hAt(b.x, b.y), -b.y), Q4.setFromAxisAngle(Y_UP, b.a), S3.set(1, 1, 1)); bm.setMatrixAt(i, b.hidden ? new THREE.Matrix4().makeScale(0, 0, 0) : M4); bm.setColorAt(i, b.c); };
  bm.userData.lim = 170; parkedBikes.forEach(put); bm.count = parkedBikes.length;
  window.__bikes = { list: parkedBikes, refresh: () => { parkedBikes.forEach(put); bm.instanceMatrix.needsUpdate = true; if (bm.instanceColor) bm.instanceColor.needsUpdate = true; } };
}

// ---------- outdoor seating outside cafés and restaurants
const seats = []; // [x, y, angle] chairs people can sit on
{
  const tables = [], chairs = [];
  for (const [x0, y0, cafe, v] of D.seating || []) {
    const nr = nearestRoad(x0, y0, [0]); if (!nr || nr.d > 30) continue;
    const ux = (x0 - nr.cx) / (nr.d || 1), uy = (y0 - nr.cy) / (nr.d || 1), el = Math.hypot(nr.ex, nr.ey) || 1, dx = nr.ex / el, dy = nr.ey / el;
    const n = 2 + (v % 3);
    for (let i = 0; i < n; i++) {
      const o = (i - (n - 1) / 2) * 1.9, x = nr.cx + ux * (nr.w / 2 + 2.3) + dx * o, y = nr.cy + uy * (nr.w / 2 + 2.3) + dy * o;
      if (inBuilding(x, y) || !pip(shore, x, y)) continue;
      tables.push([x, y, cafe]);
      for (const s of [-1, 1]) { const cx = x + dx * .55 * s, cy = y + dy * .55 * s; chairs.push([cx, cy, ang(-dx * s, -dy * s)]); seats.push([cx, cy, ang(-dx * s, -dy * s)]); }
    }
  }
  const BLK = () => col('#1c1e20'), WH = () => col('#ffffff'), bar = (x0, y0, z0, x1, y1, z1, r) => { const p = new THREE.Vector3(x0, y0, z0), q = new THREE.Vector3(x1, y1, z1), d = q.clone().sub(p), g = new THREE.CylinderGeometry(r, r, d.length(), 6).rotateX(Math.PI / 2); g.lookAt(d.clone().normalize()); return g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); };
  const tGeo = merged([[new THREE.CylinderGeometry(.35, .35, .025, 24).translate(0, .735, 0), () => col('#d9d5cc')], [new THREE.CylinderGeometry(.352, .352, .018, 24, 1, true).translate(0, .72, 0), () => col('#8f8c86')], [new THREE.CylinderGeometry(.024, .03, .7, 10).translate(0, .37, 0), BLK], ...[0, 1, 2, 3].map(k => [bar(0, .07, 0, Math.cos(k * 1.571 + .78) * .27, .015, Math.sin(k * 1.571 + .78) * .27, .017), BLK]),
    [new THREE.CylinderGeometry(.036, .03, .07, 10).translate(.12, .78, .06), () => col('#efece4')], [new THREE.CylinderGeometry(.07, .07, .008, 14).translate(.12, .752, .06), () => col('#efece4')], [new THREE.CylinderGeometry(.03, .025, .11, 10).translate(-.1, .8, -.08), () => col('#b9c8c6')]]);
  // bentwood café chair: round seat, splayed legs, a bow for a back
  const cGeo = merged([[new THREE.CylinderGeometry(.2, .19, .03, 18).translate(0, .455, 0), WH], ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => [bar(a * .13, .45, b * .13, a * .19, .0, b * .19, .013), WH]), [new THREE.TorusGeometry(.17, .01, 5, 18).rotateX(Math.PI / 2).translate(0, .22, 0), WH],
    [bar(-.17, .45, -.11, -.19, .78, -.22, .013), WH], [bar(.17, .45, -.11, .19, .78, -.22, .013), WH], [new THREE.TorusGeometry(.19, .013, 6, 14, Math.PI).translate(0, .78, -.22), WH], [new THREE.TorusGeometry(.11, .009, 5, 12, Math.PI).translate(0, .76, -.215), WH], [bar(-.11, .47, -.15, -.11, .76, -.215, .009), WH], [bar(.11, .47, -.15, .11, .76, -.215, .009), WH]]);
  instanced(tGeo, new THREE.MeshLambertMaterial({ vertexColors: true }), tables, t => M4.compose(V3.set(t[0], hAt(t[0], t[1]), -t[1]), Q4.identity(), S3.set(1, 1, 1)));
  instanced(cGeo, new THREE.MeshLambertMaterial({ vertexColors: true }), chairs, c => M4.compose(V3.set(c[0], hAt(c[0], c[1]), -c[1]), Q4.setFromAxisAngle(Y_UP, c[2]), S3.set(1, 1, 1)), (c, i) => col(['#1d1f21', '#5a3a22', '#2c4436', '#7a2a24', '#d9d4c6', '#1d1f21'][Math.floor(hash(Math.floor(c[0] / 9)) * 6)]));
  for (const t of tables) { const e = [t[0] - .3, t[1], t[0] + .3, t[1]]; e.tree = 1; edges.push(e); gridAdd(grid, e[0], e[1], e[2], e[3], e); }
  // floating piers (Mälarpaviljongen): a wooden deck on the water with tables, parasols and planters
  { const G = new Geo(false), wood = col('#b98b5e'), side = col('#7d5a3c'), DY = .5, ptab = [], pch = [], plant = [], para = [];
    for (const pr of D.piers || []) {
      const ring = ccw(P(pr.p)); const tris = THREE.ShapeUtils.triangulateShape(ring.map(q => new THREE.Vector2(q[0], q[1])), []);
      for (const t of tris) G.tri([ring[t[0]][0], DY, -ring[t[0]][1]], [ring[t[1]][0], DY, -ring[t[1]][1]], [ring[t[2]][0], DY, -ring[t[2]][1]], wood);
      for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; G.tri([a[0], DY, -a[1]], [b[0], -.2, -b[1]], [b[0], DY, -b[1]], side); G.tri([a[0], DY, -a[1]], [a[0], -.2, -a[1]], [b[0], -.2, -b[1]], side); }
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; ring.forEach(q => { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); });
      if (pr.s) for (let x = x0 + 2; x < x1 - 1.5; x += 3.2) for (let y = y0 + 2; y < y1 - 1.5; y += 3.2) {
        if (!pip(ring, x, y) || !pip(ring, x + 1.2, y) || !pip(ring, x - 1.2, y) || !pip(ring, x, y + 1.2) || !pip(ring, x, y - 1.2)) continue;
        const k = hash(Math.round(x * 3 + y * 7)); if (k < .18) { plant.push([x, y]); continue; }
        ptab.push([x, y]); if (k > .6) para.push([x, y, Math.floor(k * 6)]);
        for (const sg of [-1, 1]) pch.push([x + .55 * sg, y, ang(-sg, 0)]);
      }
      for (let i = 0; i < ring.length; i += 2) plant.push([ring[i][0] + (ring[(i + 1) % ring.length][0] - ring[i][0]) * .5, ring[i][1] + (ring[(i + 1) % ring.length][1] - ring[i][1]) * .5, 1]);
    }
    if (G.p.length) { const m = new THREE.Mesh(G.build(), LOOK.planks(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), .3)); m.receiveShadow = true; scene.add(m);
      const lam = new THREE.MeshLambertMaterial({ vertexColors: true });
      instanced(tGeo, lam, ptab, t => M4.compose(V3.set(t[0], DY, -t[1]), Q4.identity(), S3.set(1, 1, 1)));
      instanced(cGeo, lam, pch, c => M4.compose(V3.set(c[0], DY, -c[1]), Q4.setFromAxisAngle(Y_UP, c[2]), S3.set(1, 1, 1)), () => col('#f4f1ea'));
      const RB = ['#e8504a', '#f39a3a', '#f4d34a', '#5cb85c', '#3d8fd6', '#8e5cc2']; // the rainbow parasols
      instanced(merged([[new THREE.ConeGeometry(1.25, .55, 10).translate(0, 2.45, 0), () => col('#ffffff')], [new THREE.CylinderGeometry(.03, .03, 2.4, 6).translate(0, 1.2, 0), () => col('#e9e4d8')]]), lam, para, q => M4.compose(V3.set(q[0], DY, -q[1]), Q4.identity(), S3.set(1, 1, 1)), q => col(RB[q[2]]));
      instanced(merged([[new THREE.BoxGeometry(.9, .5, .9).translate(0, .25, 0), () => col('#6f5238')]]), lam, plant, q => M4.compose(V3.set(q[0], DY, -q[1]), Q4.setFromAxisAngle(Y_UP, hash(q[0]) * 6), S3.set(1, 1, 1)));
      { const pm = TREES.leafMaterial(false); pm.color.set('#6d8a45'); instanced(TREES.shrub(4), pm, plant, q => M4.compose(V3.set(q[0], DY + .42, -q[1]), Q4.setFromAxisAngle(Y_UP, hash(q[0]) * 6), S3.set(.6, .75, .6)));
        instanced(TREES.flower(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), plant, q => M4.compose(V3.set(q[0], DY + .7, -q[1]), Q4.setFromAxisAngle(Y_UP, hash(q[1]) * 6), S3.set(2, 1.4, 2)), () => col('#d8577f')); }
    }
  }
}

// ---------- people who stay put: at bus stops, on benches, at café tables
const statics = [];
{
  for (const s of window.__signs || []) { const n = Math.floor(hash(Math.floor(s.x * 3 + s.y)) * 4); const fx = Math.sin(s.rot), fy = -Math.cos(s.rot), rx = -fy, ry = fx;
    for (let i = 0; i < n; i++) { const sit = i === 0; const lo = sit ? -.4 : (i - 1.5) * 1.1, fo = sit ? -.55 : .2 + hash(i * 3 + s.x) * .5; statics.push({ x: s.sx + rx * lo + fx * fo, y: s.sy + ry * lo + fy * fo, a: s.rot + (sit ? 0 : (hash(i + s.x) - .5) * .8), sit, kind: 'stop' }); } }
  D.benches.forEach((b, i) => { if (hash(i * 19) < .33) statics.push({ bench: i, sit: true, kind: 'bench' }); });
  seats.forEach((c, i) => { if (hash(i * 23) < .45) statics.push({ x: c[0], y: c[1], a: c[2], sit: true, kind: 'cafe' }); });
}

// ---------- cyclists on cycle paths and bike lanes
const riders = [];
{
  const routes = (D.cycle || []).map(r => { const p = P(r.p.map(v => v * 10)); let L = 0; for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return { p, L, o: r.o }; }).filter(r => r.L > 40);
  const tot = routes.reduce((s, r) => s + r.L, 0);
  for (let i = 0; i < 110 && routes.length; i++) { let x = hash(i * 37 + 1) * tot, k = 0; while (k < routes.length - 1 && x > routes[k].L) x -= routes[k++].L; const dir = hash(i * 3) < .5 ? 1 : -1; riders.push({ r: routes[k], s: x, dir, v: 4 + hash(i * 7) * 2.5, c: BIKE_COLS[i % BIKE_COLS.length], coat: col(['#2f4a63', '#c8553d', '#3f6e4f', '#e3a63b', '#1f2a33', '#d7b8e0'][i % 6]), x: 0, y: 0, a: 0, ph: hash(i) * 6 }); }
}

// ---------- shared people meshes (walkers are drawn separately; these cover statics and riders)
{
  const HS = TS ? 1.16 : 1, N = statics.length + riders.length;
  const NG = npcGeos(HS), VC = () => new THREE.MeshLambertMaterial({ vertexColors: true });
  const body = new THREE.InstancedMesh(NG.body, VC(), N), head = new THREE.InstancedMesh(NG.head, VC(), N), hat = new THREE.InstancedMesh(NG.hair, VC(), N);
  const legsS = new THREE.InstancedMesh(NG.legs, VC(), N), legsSit = new THREE.InstancedMesh(NG.legsSit, VC(), N);
  const shoesS = new THREE.InstancedMesh(NG.shoes, VC(), N), shoesSit = new THREE.InstancedMesh(NG.shoesSit, VC(), N);
  for (let i = 0; i < N; i++) { head.setColorAt(i, SKIN_T[Math.floor(hash(i * 61) * SKIN_T.length)]); const pc = NPC_PANTS[Math.floor(hash(i * 67) * NPC_PANTS.length)]; legsS.setColorAt(i, pc); legsSit.setColorAt(i, pc); }
  const bikes = new THREE.InstancedMesh(BIKE_GEO, new THREE.MeshLambertMaterial({ vertexColors: true }), riders.length || 1);
  const all = [body, head, hat, legsS, legsSit, shoesS, shoesSit, bikes]; all.forEach(m => { m.castShadow = true; m.frustumCulled = false; scene.add(m); });
  const COATS = ['#2f4a63', '#c8553d', '#3f6e4f', '#e3a63b', '#6b4f7a', '#1f2a33', '#8a9aa6', '#d9c6a3'].map(col), HATS = ['#e3a63b', '#c8553d', '#f4f1ea', '#2f4a63', '#d7b8e0'].map(col);
  for (let i = 0; i < N; i++) { body.setColorAt(i, i < statics.length ? COATS[i % COATS.length] : riders[i - statics.length].coat); hat.setColorAt(i, NPC_HAIR[Math.floor(hash(i * 71) * NPC_HAIR.length)]); }
  riders.forEach((r, i) => bikes.setColorAt(i, r.c));
  const Z = new THREE.Matrix4().makeScale(0, 0, 0);
  // bench positions as stored in the bench block (match its placement rule)
  const benchPos = i => { const b = D.benches[i]; let x = b[0] / 10, y = b[1] / 10, a; const nr = nearestRoad(x, y, [1, 2]) || nearestRoad(x, y); if (nr && nr.d < 12) { const clear = nr.w / 2 + .75; if (nr.d < clear) { let nx = x - nr.cx, ny = y - nr.cy, l = Math.hypot(nx, ny) || 1; x = nr.cx + nx / l * clear; y = nr.cy + ny / l * clear; } a = Math.atan2(nr.cx - x, -(nr.cy - y)); } else a = b[2] >= 0 ? Math.atan2(Math.sin(b[2] * Math.PI / 180), -Math.cos(b[2] * Math.PI / 180)) : hash(i * 5) * 6.28; return [x - Math.sin(a) * .05, y + Math.cos(a) * .05, a]; };
  statics.forEach(s => { if (s.kind === 'bench') { const q = benchPos(s.bench); s.x = q[0]; s.y = q[1]; s.a = q[2]; } });
  const at = (r, s) => { const p = r.p; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (s <= l || i === p.length - 1) { const f = Math.min(1, s / (l || 1)), dx = (b[0] - a[0]) / (l || 1), dy = (b[1] - a[1]) / (l || 1); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, dx, dy]; } s -= l; } return [p[0][0], p[0][1], 1, 0]; };
  let staticT = 0;
  // nearby people sitting or waiting are animated characters too
  const SPOOL = CH ? (isTouch || QUALITY === 'låg' ? 6 : 12) : 0, spool = [];
  for (let k = 0; k < SPOOL; k++) { const c = CH.make(npcLook(k * 13 + 101)); c.group.visible = false; scene.add(c.group); spool.push({ c, s: null }); }
  const RPOOL = CH ? (isTouch || QUALITY === 'låg' ? 2 : 5) : 0, rpool = []; for (let k = 0; k < RPOOL; k++) { const c = CH.make(npcLook(k * 17 + 61)); c.group.visible = false; scene.add(c.group); const bk = BIKES.makeBike(merged); bk.g.visible = false; scene.add(bk.g); rpool.push({ c, r: null, bk }); }
  window.__people = (dt, px, py, T) => {
    const day = nightF < .6;
    if (CROWD) statics.forEach((s, i) => { if (!s.char && Math.abs(s.x - px) < 260 && Math.abs(s.y - py) < 260 && (day || s.kind === 'stop')) CROWD.add(s.x, hAt(s.x, s.y) + (s.sit ? -.08 : 0), -s.y, s.a, i * 7 + 3, s.sit ? 'sit' : 'stand'); });
    if ((staticT -= dt) < 0) { staticT = .5;
      if (SPOOL) {
        const near = statics.filter(s => Math.hypot(s.x - px, s.y - py) < 60 && (day || s.kind === 'stop')).sort((a, b) => Math.hypot(a.x - px, a.y - py) - Math.hypot(b.x - px, b.y - py)).slice(0, SPOOL), want = new Set(near);
        for (const p of spool) if (p.s && !want.has(p.s)) { p.s.char = null; p.s = null; p.c.group.visible = false; }
        for (const st of want) if (!st.char) { const p = spool.find(p => !p.s); if (!p) break; p.s = st; st.char = p.c; const g = p.c.group; g.visible = true; g.position.set(st.x, hAt(st.x, st.y) + (st.sit ? -.08 : 0), -st.y); g.rotation.y = st.a + (st.kind === 'bench' ? 0 : 0); }
      }
      statics.forEach((s, i) => {
        const show = Math.abs(s.x - px) < 220 && Math.abs(s.y - py) < 220 && (day || s.kind === 'stop');
        if (CROWD || !show || s.char) { [body, head, hat, legsS, legsSit, shoesS, shoesSit].forEach(m => m.setMatrixAt(i, Z)); return; }
        const y0 = hAt(s.x, s.y) + (s.sit ? -.42 : 0);
        M4.compose(V3.set(s.x, y0, -s.y), Q4.setFromAxisAngle(Y_UP, s.a), S3.set(1, 1, 1));
        body.setMatrixAt(i, M4); head.setMatrixAt(i, M4); hat.setMatrixAt(i, M4);
        (s.sit ? legsSit : legsS).setMatrixAt(i, M4); (s.sit ? legsS : legsSit).setMatrixAt(i, Z); (s.sit ? shoesSit : shoesS).setMatrixAt(i, M4); (s.sit ? shoesS : shoesSit).setMatrixAt(i, Z);
      });
    }
    for (const p of spool) if (p.s) animateChar(p.c, { dt, sit: p.s.sit, npc: true });
    riders.forEach((r, j) => {
      const i = statics.length + j;
      r.s += r.dir * r.v * dt; if (r.s > r.r.L) { r.s = r.r.L; r.dir = -1; } if (r.s < 0) { r.s = 0; r.dir = 1; }
      const q = at(r.r, r.s), dx = q[2] * r.dir, dy = q[3] * r.dir, side = r.r.o ? r.r.o : .7;
      r.x = q[0] + dy * side; r.y = q[1] - dx * side;
      if (Math.abs(r.x - px) > 260 || Math.abs(r.y - py) > 260 || (nightF > .8 && j % 3)) { if (r.char) { r.char.c.group.visible = r.char.bk.g.visible = false; r.char.r = null; r.char = null; } [body, head, hat, legsSit, legsS, shoesS, shoesSit].forEach(m => m.setMatrixAt(i, Z)); bikes.setMatrixAt(j, Z); return; }
      const a = ang(dx, dy), dl = Math.hypot(dx, dy) || 1, g = LV.along(r.x, r.y, dx / dl, dy / dl);
      M4.compose(V3.set(r.x, g + (CROWD ? .03 : 0), -r.y), Q4.setFromAxisAngle(Y_UP, a), S3.set(1, 1, 1)); bikes.setMatrixAt(j, M4);
      if (CROWD) { [body, head, hat, legsSit, legsS, shoesS, shoesSit].forEach(m => m.setMatrixAt(i, Z)); const d = Math.hypot(r.x - px, r.y - py); if (r.char && d > 60) { r.char.c.group.visible = r.char.bk.g.visible = false; r.char.r = null; r.char = null; } else if (!r.char && d < 48) { const p = rpool.find(p => !p.r); if (p) { p.r = r; r.char = p; p.c.group.visible = p.bk.g.visible = true; p.bk.mat.color.setHSL(hash(j * 7) , .35, .3 + hash(j) * .3); } }
        if (r.char) { const c = r.char.c; c.group.position.set(r.x, g, -r.y); c.group.rotation.y = a; const bk = r.char.bk, tr = r.la === undefined ? 0 : Math.atan2(Math.sin(r.la - a), Math.cos(r.la - a)) / Math.max(dt, .001); r.la = a; bikes.setMatrixAt(j, Z); bk.g.position.set(r.x, g + .03, -r.y); bk.update(dt, r.v, true, tr); bk.g.rotation.order = c.group.rotation.order = 'YXZ'; bk.g.rotation.y = a; bk.g.rotation.z = c.group.rotation.z = bk.lean; animateChar(c, { dt, bike: true, bk, npc: true }); } else CROWD.add(r.x, g, -r.y, a, j * 3 + 1, 'bike'); return; }
      M4.compose(V3.set(r.x, g + .25, -r.y), Q4.setFromEuler(new THREE.Euler(.12, a, 0, 'YXZ')), S3.set(1, 1, 1));
      body.setMatrixAt(i, M4); head.setMatrixAt(i, M4); hat.setMatrixAt(i, M4); legsSit.setMatrixAt(i, M4); legsS.setMatrixAt(i, Z); shoesSit.setMatrixAt(i, M4); shoesS.setMatrixAt(i, Z);
    });
    all.forEach(m => m.instanceMatrix.needsUpdate = true); if (CROWD) CROWD.end();
  };
}

// ---------- riding a bike yourself
const ride = window.__ride = { on: false, bike: null, mesh: null, bus: null, voi: null, taxi: null, carry: {}, stamina: 1 };
{
  const bk = BIKES.makeBike(merged), m = bk.g; m.visible = false; player.add(m); player.rotation.order = 'YXZ'; ride.mesh = m; ride.bk = bk;
  const btn = document.createElement('button'); btn.className = 'chip hb'; btn.id = 'bikebtn'; btn.style.cssText = 'position:fixed;right:14px;bottom:max(18px,env(safe-area-inset-bottom));display:none;z-index:5'; document.body.appendChild(btn);
  const nearest = () => { let best = null, bd = 2.6; for (const b of parkedBikes) { if (b.hidden) continue; const d = Math.hypot(b.x - pos.x, b.y - pos.y); if (d < bd) { bd = d; best = b; } } return best; };
  const toggle = () => {
    if (!playing) return;
    if (ride.on) { const b = ride.bike; b.x = pos.x + Math.cos(heading) * .9; b.y = pos.y - Math.sin(heading) * .9; b.a = Math.PI - heading; b.hidden = false; ride.on = false; ride.bike = null; m.visible = false; window.__bikes.refresh(); ring(); return; }
    const b = nearest(); if (!b) return;
    if (ride.voi || ride.taxi || ride.bus) return;
    if (ride.carry.box) { window.__toast && window.__toast('Flyttlådan får inte plats på cykeln'); return; }
    b.hidden = true; ride.on = true; ride.bike = b; bk.mat.color.copy(b.c); m.visible = true; window.__bikes.refresh(); ring();
  };
  const ring = voi => { const a = audio.ctx; if (!a || !audio.on) return; if (a.state === 'suspended') a.resume(); const t = a.currentTime; // a brass bell: two strikes with its own overtones; the scooter has a single softer one
    const hit = (t0, f0, v) => { for (const [k, g0, d] of [[1, 1, 1.5], [2.01, .55, .9], [2.74, .4, .6], [4.1, .22, .35], [5.43, .12, .2]]) { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = f0 * k; g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(v * g0, t0 + .002); g.gain.exponentialRampToValueAtTime(.0001, t0 + d); o.connect(g).connect(audio.master); o.start(t0); o.stop(t0 + d + .05); } };
    if (voi) { hit(t, 1480, .10); hit(t + .13, 1480, .06); } else { hit(t, 1865, .13); hit(t + .15, 1865, .11); hit(t + .17, 1905, .05); } };
  window.__ring = ring;
  window.__dropBike = () => { if (ride.on) toggle(); };
  btn.addEventListener('click', toggle);
  addEventListener('keydown', e => { if (e.code === 'KeyF' && !window.__modalOpen && !(window.__voiKey && window.__voiKey())) toggle(); if (e.code === 'KeyB' && !e.repeat && !window.__modalOpen && (ride.on || ride.voi)) { ring(!!ride.voi); scare(); } });
  // people in front of you step aside when you ring or sound the horn
  const scare = window.__scare = () => { const fx = Math.sin(heading), fy = Math.cos(heading); for (const w of walkers) { const dx = w.x - pos.x, dy = w.y - pos.y, a = dx * fx + dy * fy, b = dx * -fy + dy * fx; if (a > -1 && a < 18 && Math.abs(b) < 2.6 && w.side !== undefined) w.dodge = { t: 2.2, o: (b >= 0 ? 1 : -1) * 1.3 }; } };
  let asideT = 0; const aside = dt => { if ((asideT -= dt) > 0 || speedNow < 3 || !playing || ride.bus) return; asideT = .2; const fx = Math.sin(heading), fy = Math.cos(heading), far = 3 + speedNow * .55; for (const w of walkers) { if (w.dodge || w.cr) continue; const dx = w.x - pos.x, dy = w.y - pos.y; if (Math.abs(dx) > 14 || Math.abs(dy) > 14) continue; const a = dx * fx + dy * fy, b = dx * -fy + dy * fx; if (a > .4 && a < far && Math.abs(b) < 1.05) w.dodge = { t: 1.1, o: (b >= 0 ? 1 : -1) * 1.05 }; } };
  let uiT = 0;
  window.__rideUI = dt => { aside(dt); if ((uiT -= dt) > 0) return; uiT = .25; const can = !ride.bus && !ride.voi && !ride.taxi && !ride.carry.box && (ride.on || !!nearest()); btn.style.display = playing && can ? 'block' : 'none'; btn.textContent = ride.on ? 'Kliv av cykeln (F)' : 'Ta cykeln (F)'; };
}

// ---------- clock and sound chips
{
  const box = document.createElement('div'); box.id = 'hud';
  box.innerHTML = '<button class="chip hb" id="clk" title="Byt tid på dygnet (T)"></button><button class="chip hb" id="sea" title="Byt årstid"></button><button class="chip hb" id="snd" title="Ljud (N)">Ljud: av</button>';
  document.body.appendChild(box);
  const css = document.createElement('style'); css.textContent = '#hud{position:fixed;left:14px;top:max(14px,env(safe-area-inset-top));display:flex;gap:8px;z-index:5}.hb{appearance:none;border:0;font:500 14px Fredoka,sans-serif;color:var(--ink);padding:8px 12px;min-height:40px;cursor:pointer}.hb:focus-visible{outline:3px solid var(--ochre)}#help{top:calc(max(14px,env(safe-area-inset-top)) + 50px)!important}';
  document.head.appendChild(css);
  const clk = $('clk'), snd = $('snd');
  const label = () => { const h = Math.floor(clock.t), m = Math.floor((clock.t % 1) * 60); const part = clock.t < 5 || clock.t >= 21 ? 'Natt' : clock.t < 9 ? 'Morgon' : clock.t < 17 ? 'Dag' : 'Kväll'; clk.textContent = `${part} ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; };
  const jump = () => { if (window.__run && window.__run.active) return; const stops = [7, 12, 17.5, 20, 23]; clock.t = stops.find(s => s > clock.t + .05) ?? stops[0]; applyTime(); label(); };
  clk.addEventListener('click', jump);
  $('sea').addEventListener('click', () => { const o = ['vinter', 'var', 'sommar', 'host']; season.s = o[(o.indexOf(season.s) + 1) % 4]; applySeason(); });
  const toggleSnd = () => { if (!audio.ctx) startAudio(); else { audio.on = !audio.on; audio.master.gain.setTargetAtTime(audio.on ? .9 : 0, audio.ctx.currentTime, .1); } snd.textContent = audio.on ? 'Ljud: på' : 'Ljud: av'; };
  snd.addEventListener('click', toggleSnd);
  addEventListener('keydown', e => { if (e.code === 'KeyT') jump(); if (e.code === 'KeyN') toggleSnd(); });
  window.__hud = { label, toggleSnd };
  label(); applySeason();
}

// ---------- moving cars and buses are solid too
function pushOutOfVehicles(p, r) {
  const push = v => { const w = (v.w || (v.len > 8 ? 2.6 : 1.9)) / 2 + r, l = v.len / 2 + r, dx = p.x - v.x, dy = p.y - v.y; if (Math.abs(dx) > l + 2 || Math.abs(dy) > l + 2) return; const hl = Math.hypot(v.hx, v.hy) || 1, fx = v.hx / hl, fy = v.hy / hl, a = dx * fx + dy * fy, b = dx * fy - dy * fx; if (Math.abs(a) >= l || Math.abs(b) >= w) return; const pa = l - Math.abs(a), pb = w - Math.abs(b); if (pa < pb) { const s = Math.sign(a) || 1; p.x += fx * pa * s; p.y += fy * pa * s; } else { const s = Math.sign(b) || 1; p.x += fy * pb * s; p.y -= fx * pb * s; } };
  if (traffic && traffic.agents) for (const a of traffic.agents) push(a);
  for (const b of window.__busList || []) if (!(ride.bus && ride.bus.cur === b)) push(b);
}
// ---------- avatar poses: walk, run, bike, scooter, carrying
const _fw = new THREE.Vector3(), _v1 = new THREE.Vector3();
function poseAvatar(pr, o) {
  if (pr.char) return animateChar(pr.char, o);
  if (!pr.legL) return;
  const sp = o.speed, k = Math.min(1, sp / 5), runK = Math.max(0, Math.min(1, (sp - 6.5) / 3.5)), w = o.walkT, c = o.carry || {};
  const set = (j, x, z) => { if (j) { j.rotation.x = x; j.rotation.z = z || 0; } };
  if (o.bike) {
    const pd = w * .8;
    set(pr.legL, -1.25 + Math.sin(pd) * .45); set(pr.legR, -1.25 - Math.sin(pd) * .45); set(pr.kneeL, 1.0 + Math.cos(pd) * .4); set(pr.kneeR, 1.0 - Math.cos(pd) * .4);
    set(pr.armL, -1.1); set(pr.armR, -1.1); set(pr.elbowL, -.3); set(pr.elbowR, -.3); set(pr.torso, .25);
  } else if (o.voi) {
    set(pr.legL, -.15); set(pr.legR, .25); set(pr.kneeL, .1); set(pr.kneeR, .15);
    set(pr.armL, -1.0, .1); set(pr.armR, -1.0, -.1); set(pr.elbowL, -.45); set(pr.elbowR, -.45); set(pr.torso, .1);
  } else {
    const amp = .55 + runK * .45, sw = Math.sin(w) * k * amp;
    set(pr.legL, sw); set(pr.legR, -sw);
    set(pr.kneeL, Math.max(0, -Math.cos(w)) * k * (.5 + runK * .7)); set(pr.kneeR, Math.max(0, Math.cos(w)) * k * (.5 + runK * .7));
    set(pr.torso, runK * .22 + (c.box ? -.05 : 0));
    const breathe = Math.sin(o.idleT * 2.2) * .02 * (1 - k);
    if (pr.torso) pr.torso.scale.y = 1 + breathe;
    // arms: free swing, or holding things
    if (c.box) { set(pr.armL, -1.25, .25); set(pr.armR, -1.25, -.25); set(pr.elbowL, -.25); set(pr.elbowR, -.25); }
    else {
      const asw = sw * (.8 + runK * .4);
      if (c.bag) { set(pr.armR, asw * .25, -.12); set(pr.elbowR, 0); } else { set(pr.armR, asw); set(pr.elbowR, -.15 - runK * 1.1); }
      if (c.cup || c.flowers) { set(pr.armL, -.5); set(pr.elbowL, -1.25); } else { set(pr.armL, -asw); set(pr.elbowL, -.15 - runK * 1.1); }
    }
  }
  if (pr.box) pr.box.visible = !!c.box; if (pr.bag) pr.bag.visible = !!c.bag && !c.box; if (pr.cup) pr.cup.visible = !!c.cup && !c.box; if (pr.flowers) pr.flowers.visible = !!c.flowers && !c.cup && !c.box;
}
// animated characters: choose a clip from what the person is doing, then pose arms and legs for carrying, bikes and scooters
const _cb = Array.from({ length: 8 }, () => new THREE.Vector3());
function carryBox(c, fw) { // the box rests against the belly, hands under its lower edges, back leaning a little to carry the weight
  const [up, rt, ch, S, T, E, d, L] = _cb; up.set(0, 1, 0); rt.crossVectors(up, fw).normalize(); // rt points to the character's own left
  c.aim('Bip01_Spine1', 'Bip01_Spine2', d.copy(up).addScaledVector(fw, -.15));
  c.bone('Bip01_Spine1').getWorldPosition(ch); const h = c.root.scale.x, bx = L.copy(ch).addScaledVector(fw, .345 * h).addScaledVector(up, -.035 * h), box = c.items.box;
  c.root.updateWorldMatrix(true, false); box.position.copy(c.root.worldToLocal(T.copy(bx))); box.rotation.set(-.07, 0, 0);
  for (const [s, k] of [['l', 1], ['r', -1]]) { const A = c.bone('upperarm' + s), F = c.bone('lowerarm' + s), H = c.bone('wrist' + s); A.getWorldPosition(S); F.getWorldPosition(E); H.getWorldPosition(d); const a = E.distanceTo(S), b = d.distanceTo(E);
    T.copy(bx).addScaledVector(rt, k * .262 * h).addScaledVector(fw, -.05 * h).addScaledVector(up, -.13 * h); const D = Math.min(a + b - .004, T.distanceTo(S)), n = d.copy(T).sub(S).normalize(), x = (a * a - b * b + D * D) / (2 * D), y = Math.sqrt(Math.max(0, a * a - x * x));
    const pole = E.copy(rt).multiplyScalar(k * .75).addScaledVector(fw, -.8).addScaledVector(up, -.35); pole.addScaledVector(n, -pole.dot(n)).normalize(); const el = pole.multiplyScalar(y).addScaledVector(n, x).add(S);
    c.aim('upperarm' + s, 'lowerarm' + s, _v1.copy(el).sub(S)); F.getWorldPosition(S); c.aim('lowerarm' + s, 'wrist' + s, _v1.copy(T).sub(S)); c.aim('wrist' + s, s === 'l' ? 'Bip01_L_Finger2' : 'Bip01_R_Finger2', _v1.copy(fw).addScaledVector(rt, -k * .55).addScaledVector(up, -.12)); }
}
function animateChar(c, o) {
  const sp = o.speed || 0, carry = o.carry || {};
  let clip = 'Idle_A', ts = 1;
  if (o.cheer) clip = 'Cheering';
  else if (o.wave) clip = 'Waving';
  else if (o.bike || o.sit) clip = 'Sit_Chair_Idle';
  else if (o.voi) clip = 'Idle_B';
  else if (sp > 7.6) { clip = 'Running_A'; ts = Math.min(2.2, sp / 6.2); }
  else if (sp > 4.4 && !carry.box) { clip = 'Running_A'; ts = Math.max(.85, sp / 6.6); }
  else if (sp > .35) { clip = 'Walking_A'; ts = Math.min(2.4, Math.max(.7, sp / (o.npc ? 1.1 : 2.4))); }
  if (c.real) { // stride matched to the ground speed, so feet don't slide
    if (clip === 'Walking_A' || clip === 'Running_A') { if (!o.npc && sp > (carry.box ? 2.7 : 2.1)) clip = 'Running_A'; ts = Math.min(1.75, Math.max(.6, sp / (clip === 'Walking_A' ? c.walkV : c.runV))); } else ts = 1; }
  c.play(clip, { timeScale: ts, fade: .22 }); c.setSpeed(ts);
  c.update(o.dt || 0);
  const it = c.items; if (it) { it.box.visible = !!carry.box; it.bag.visible = !!carry.bag && !carry.box; it.cup.visible = !!carry.cup && !carry.box; it.flowers.visible = !!carry.flowers && !carry.cup && !carry.box; }
  c.group.getWorldDirection(_fw); _fw.y = 0; _fw.normalize();
  c.root.position.y = c.real ? (o.bike ? .46 : o.sit ? (o.sitY ?? .45) - .45 : c.feet && c.look && c.look.mix && c.look.mix.face && !o.swim ? c.feet(o.dt || 0, clip === 'Running_A') : 0) : o.bike ? .59 : o.sit ? (o.sitY ?? .45) : 0; c.root.position.z = o.bike ? -.2 : 0;
  if (c.real) { if (o.swim) { c.sw = 1; BIKES.swimPose(c, o.swim, o.dt || 0); return; } if (c.sw) { c.sw = 0; BIKES.swimEnd(c); } }
  if (o.bike && o.bk && c.real) { BIKES.rideBike(c, o.bk); return; }
  if (carry.box && c.real && !o.voi && !o.bike) { carryBox(c, _fw); return; }
  if (carry.box || o.bike || o.voi) {
    // arms forward: to the box, the handlebars or the scooter stem
    const down = carry.box ? -.15 : o.bike ? -.55 : -.7;
    for (const s of ['l', 'r']) { _v1.copy(_fw).multiplyScalar(1).add(new THREE.Vector3(0, down, 0)); c.aim('upperarm' + s, 'lowerarm' + s, _v1); c.aim('lowerarm' + s, 'wrist' + s, _v1.clone().add(new THREE.Vector3(0, carry.box ? .5 : .1, 0))); }
  }
  if (o.bike) { // pedal
    const ph = (o.walkT || 0) * 1.3;
    for (const [s, k] of [['l', 0], ['r', Math.PI]]) { const a = ph + k; c.aim('upperleg' + s, 'lowerleg' + s, _v1.copy(_fw).multiplyScalar(.62 + Math.sin(a) * .32).add(new THREE.Vector3(0, -.8 + Math.cos(a) * .3, 0))); c.aim('lowerleg' + s, 'foot' + s, _v1.copy(_fw).multiplyScalar(-.12 + Math.sin(a) * .2).add(new THREE.Vector3(0, -1, 0))); }
  }
}
// ---------- gamepad (TV play): left stick walk, right stick camera, A action, B bike/scooter, X taxi, Y map, RT/RB sprint, Start pause
const pad = { on: false, x: 0, y: 0, rx: 0, ry: 0, run: false, prev: [] };
const PAD_KEYS = { 0: 'Space', 1: 'KeyF', 2: 'KeyX', 3: 'KeyM', 4: 'KeyP', 9: 'Escape', 8: 'Escape', 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight' };
function pollPad() {
  const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(g => g && g.connected) : null;
  if (!gp) { pad.on = false; return; }
  pad.on = true; pad.ps = /054c|dualshock|dualsense|wireless controller|playstation/i.test(gp.id || ''); const dz = v => Math.abs(v) < .18 ? 0 : (v - Math.sign(v) * .18) / .82;
  pad.x = dz(gp.axes[0] || 0); pad.y = dz(gp.axes[1] || 0); pad.rx = dz(gp.axes[2] || 0); pad.ry = dz(gp.axes[3] || 0);
  const pressed = i => gp.buttons[i] && (gp.buttons[i].pressed || gp.buttons[i].value > .5);
  pad.run = pressed(7) || pressed(5) || pressed(10);
  for (const [i, code] of Object.entries(PAD_KEYS)) {
    const now = pressed(+i), was = pad.prev[i];
    if (now && !was) { if (!playing && i == 0 && !$('title').hidden && $('title').style.display !== 'none') { document.activeElement && document.activeElement.click && document.activeElement.click(); } else dispatchEvent(new KeyboardEvent('keydown', { code })); }
    if (!now && was) dispatchEvent(new KeyboardEvent('keyup', { code }));
    pad.prev[i] = now;
  }
}
// ---------- loop
let lastHd = 0, turnR = 0; const goodP = [pos.x, pos.y]; let lodT = 0, stuckT = 0, stuckLog = [], viewKey = '';
let todT = 0, heading = 0, walkT = 0, speedNow = 0, last = performance.now(), signT = 0, pY = hAt(pos.x, pos.y);
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 68 : 55; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
const camTarget = new THREE.Vector3();
function frame(now) {
  requestAnimationFrame(frame); // first of all, so one bad picture never stops the game
  const rawMs = now - last, dt = Math.min(.05, rawMs / 1000); last = now;
  let mx = 0, my = 0;
  pollPad(dt);
  if (window.__run && window.__run.pre) window.__run.pre(dt, now / 1000);
  for (const f of TICKS) f(dt, now / 1000);
  if (playing && !big.classList.contains('on') && !ride.bus && !ride.taxi && !window.__modalOpen && !(window.__run && window.__run.frozen)) {
    if (keys.KeyW || keys.ArrowUp) my += 1; if (keys.KeyS || keys.ArrowDown) my -= 1;
    if (keys.KeyD || keys.ArrowRight) mx += 1; if (keys.KeyA || keys.ArrowLeft) mx -= 1;
    if (keys.KeyQ) { yaw += dt * 1.8; camManual = now; } if (keys.KeyE) { yaw -= dt * 1.8; camManual = now; }
    if (joy.id !== null) { mx += joy.x; my -= joy.y; }
    if (pad.on && (Math.abs(pad.rx) > .05 || Math.abs(pad.ry) > .05)) camManual = now;
    if (pad.on) { mx += pad.x; my -= pad.y; yaw -= pad.rx * dt * 2.6; pitch = Math.min(1.25, Math.max(.08, pitch + pad.ry * dt * 1.6)); }
  }
  let ml = Math.hypot(mx, my); if (ml > 1) { mx /= ml; my /= ml; ml = 1; }
  const wantRun = keys.ShiftLeft || keys.ShiftRight || (joy.id !== null && ml > .92) || pad.run;
  // sprint uses stamina on foot; bike pedals harder; a scooter runs at its own pace; a moving box is slow
  const onFoot = !ride.on && !ride.voi, boxed = !!ride.carry.box;
  const limited = !!(window.__run && window.__run.active); // stamina only matters in the timed run; free walk can sprint forever
  if (!limited) { ride.stamina = 1; ride.tired = false; }
  const run = wantRun && onFoot && !boxed && ride.stamina > (ride.tired ? .35 : 0) && ml > .3;
  if (onFoot && limited) { if (run) { ride.stamina = Math.max(0, ride.stamina - dt / 25); if (ride.stamina === 0) ride.tired = true; } else { ride.stamina = Math.min(1, ride.stamina + dt / (ml > .05 ? 6 : 3.5)); if (ride.stamina > .35) ride.tired = false; } }
  // game speeds, quicker than real life so a party round takes minutes
  const base = ride.voi ? 22 : ride.on ? (wantRun ? 23 : 18) : boxed ? 4.8 : (run ? 10.5 : 6) * (onFoot && ride.boost > 1 ? ride.boost : 1);
  const target = ml > .05 ? (ride.voi ? base * Math.max(.4, ml) : base * Math.min(1, ml)) * (ride.voi && ride.voi.slow ? .35 : 1) : 0;
  speedNow += (target - speedNow) * Math.min(1, dt * 8);
  const owMoved = window.__owStep ? window.__owStep(dt, mx, my, wantRun, now) : false; // driving, sledding, skating, swimming and rooms move you themselves
  if (owMoved) stuckT = 0;
  else if (ml > .05) {
    const fx = -Math.sin(yaw), fy = Math.cos(yaw);
    let dx = (fx * my + fy * mx) / ml, dy = (fy * my - fx * mx) / ml;
    let dh = Math.atan2(dx, dy) - heading; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    if (ride.on || ride.voi) { // a bike steers through its turns and rolls where the wheel points, it does not jump sideways
      const vk = ride.voi ? 1.15 : 1, mx_ = (speedNow < 6 ? 3.8 : 2.7) * vk, sharp = Math.max(0, Math.abs(dh) - .55); if (sharp) speedNow *= 1 - Math.min(.9, dt * 4 * sharp); const want = Math.max(-mx_, Math.min(mx_, dh * 4.2 * vk)); ride.w = (ride.w || 0) + (want - (ride.w || 0)) * Math.min(1, dt * 9); heading += Math.abs(ride.w * dt) > Math.abs(dh) && Math.sign(dh) === Math.sign(ride.w) ? dh : ride.w * dt; dx = Math.sin(heading); dy = Math.cos(heading);
    } else heading += dh * Math.min(1, dt * 12);
    const stepLen = speedNow * dt, n = Math.max(1, Math.ceil(stepLen / .22)), rr = ride.on || ride.voi ? .55 : .38;
    const x0 = pos.x, y0 = pos.y;
    for (let k = 0; k < n; k++) { const px = pos.x, py = pos.y; pos.x += dx * stepLen / n; pos.y += dy * stepLen / n; if (!ride.bus) { collide(pos, rr); if (!lvl) pushOutOfVehicles(pos, rr); tryStep(px, py, ride.on || ride.voi); } }
    // something small in the way (a pole, a parked car, the corner of a house): step round it by yourself, on the side that is shortest
    if (!ride.bus && ml > .5 && stepLen > .01 && (pos.x - x0) * dx + (pos.y - y0) * dy < stepLen * .4) {
      const clr = (x, y) => clearOfEdges(x, y, rr * .92) && !inBuildingQ(x, y) && Math.abs(LV.surf(x, y, hNow ?? pY).z - (hNow ?? pY)) < .8 && (() => { const q = { x, y }; pushOutOfVehicles(q, rr * .9); return Math.hypot(q.x - x, q.y - y) < .02; })();
      if (now - (ride.gT || 0) > 700) ride.gS = 0; let best = null;
      for (const sd of ride.gS ? [ride.gS] : [1, -1]) for (let k = .3; k <= 3.4; k += .3) { const x = pos.x - dy * sd * k, y = pos.y + dx * sd * k; if (!clr(x, y)) { if (k > .35) break; continue; } if (clr(x + dx * .5, y + dy * .5) && clr(x + dx * 1.1, y + dy * 1.1)) { if (!best || k < best[1]) best = [sd, k]; break; } }
      if (best) { ride.gS = best[0]; ride.gT = now; const g = Math.min(stepLen, best[1] + .1) * .85, m = Math.max(1, Math.ceil(g / .2)); for (let k = 0; k < m; k++) { const px = pos.x, py = pos.y; pos.x += -dy * best[0] * g / m; pos.y += dx * best[0] * g / m; collide(pos, rr); if (!lvl) pushOutOfVehicles(pos, rr); tryStep(px, py, ride.on || ride.voi); } } }
    // stuck guard: pushing for a second without getting anywhere means we are boxed in; hop to the nearest clear spot
    stuckT = Math.hypot(pos.x - x0, pos.y - y0) < stepLen * .15 && stepLen > .01 ? stuckT + dt : Math.max(0, stuckT - dt * 2);
    if (stuckT > 1.2 && !(window.__ow && window.__ow.mode)) { stuckT = 0; stuckLog.push(now); stuckLog = stuckLog.filter(t => now - t < 8000);
      if (stuckLog.length >= 3 || !clearOfEdges(pos.x, pos.y, rr * .9) || !clearOfVehicles(pos.x, pos.y)) { putAt(pos.x, pos.y, hNow, { sidewalk: !ride.on }); stuckLog = []; } }
  } else stuckT = 0;
  if (!(window.__ow && window.__ow.mode) && !ride.bus && !ride.taxi) { // whatever happens, you never end up in the water or nowhere: back to the last good spot
    if (Number.isFinite(pos.x) && Number.isFinite(pos.y) && (lvl || pip(shore, pos.x, pos.y) || (window.__ow && window.__ow.mode))) { goodP[0] = pos.x; goodP[1] = pos.y; goodP[2] = hNow; }
    else { putAt(goodP[0], goodP[1], goodP[2]); snapCam = true; if (!Number.isFinite(pY)) pY = hAt(pos.x, pos.y); if (!Number.isFinite(heading)) heading = 0; } }
  const gy = window.__owGround ? window.__owGround(pos.x, pos.y) : settle(); pY = snapCam ? gy : pY + (gy - pY) * Math.min(1, dt * 12);
  walkT += dt * (ride.on ? speedNow * .8 : ride.voi ? 0 : Math.min(speedNow, 10.5) * 1.45);
  if (ride.mesh) ride.mesh.position.y = parts.char ? .03 : -.2;
  { let tr = heading - lastHd; tr = Math.atan2(Math.sin(tr), Math.cos(tr)) / Math.max(dt, .001); lastHd = heading; if ((ride.on || ride.voi) && ml <= .05) ride.w = 0; turnR += ((ride.on || ride.voi ? Math.max(-2.6, Math.min(2.6, tr)) : tr) - turnR) * Math.min(1, dt * 6); if (ride.on && ride.bk) { ride.bk.update(dt, speedNow, ml > .05, turnR); player.rotation.z = ride.bk.lean; } else player.rotation.z = ride.voi ? Math.max(-.3, Math.min(.3, turnR * .08)) : 0; }
  player.position.set(pos.x, pY, -pos.y); player.rotation.y = Math.PI - heading;
  poseAvatar(parts, { walkT, speed: speedNow, bike: ride.on, bk: ride.on ? ride.bk : null, swim: window.__owSwim || null, sit: !!window.__owSit, voi: !!ride.voi, carry: ride.carry, dt, idleT: now / 1000, cheer: window.__cheer });
  player.position.set(pos.x, pY + (parts.char ? (ride.voi ? .17 : 0) : (ride.on ? .2 : ride.voi ? .17 : Math.abs(Math.sin(walkT)) * (speedNow > 8 ? .09 : .05) * Math.min(1, speedNow / 5))), -pos.y);
  player.rotation.y = Math.PI - heading;
  // the camera slowly swings in behind you while you move, unless you have just turned it yourself
  if (playing && !ride.bus && ((speedNow > 2.5 && Math.abs(mx) < .35 && my > 0) || ride.taxi) && now - camManual > 1400 && !(window.__run && window.__run.frozen)) { let dy = -heading - yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); yaw += dy * Math.min(1, dt * (ride.taxi ? 2.5 : 1.2)); }
  if (!playing) yaw += dt * .08;
  const cd = playing ? (ride.bus ? Math.max(dist, 16) : dist) : 26, cp = playing ? pitch : .42;
  const hx = pos.x + Math.sin(yaw) * Math.cos(cp) * cd, hy = pos.y - Math.cos(yaw) * Math.cos(cp) * cd;
  const t = playing && cp < .9 ? segHit(pos.x, pos.y, hx, hy) : 1;
  const k = t < 1 ? Math.max(.12, t - .6 / cd) : 1;
  const camX = pos.x + (hx - pos.x) * k, camY = pos.y + (hy - pos.y) * k;
  let camH = pY + 1.6 + Math.sin(cp) * cd * Math.max(k, .5); camH = Math.max(camH, LV.surf(camX, camY, lvl && lvl.t === 'tunnel' ? pY : camH).z + .8); camH = Math.min(camH, LV.roof(camX, camY, pY) - .5, LV.roof(pos.x, pos.y, pY) - .3);
  camTarget.set(camX, camH, -camY);
  if (snapCam || !playing) { camera.position.copy(camTarget); snapCam = false; } else camera.position.lerp(camTarget, 1 - Math.exp(-dt * 11));
  camera.lookAt(pos.x, pY + 1.4, -pos.y);
  { // while you choose a character the picture is shifted so the character stands in the middle of the free space beside the panel
    const open = !!(window.__run && window.__run.setupOpen), w = innerWidth, h = innerHeight, pn = open && w > h && window.__run.setupWidth ? window.__run.setupWidth() : 0, pb = open && w <= h && w <= 700 ? Math.round(h * .5) : 0, key = pn || pb ? w + 'x' + h + ':' + pn + ':' + pb : '';
    if (key !== viewKey) { viewKey = key; if (pn) camera.setViewOffset(w, h, -pn / 2, 0, w, h); else if (pb) camera.setViewOffset(w, h, 0, pb / 2, w, h); else camera.clearViewOffset(); } }
  if (window.__fpCam) { const c = window.__fpCam, g = (c.z !== undefined ? c.z : hAt(c.x, c.y)) + c.h; camera.position.set(c.x, g, -c.y); camera.lookAt(c.x + Math.sin(c.hd) * 10, g + Math.tan(c.p) * 10, -(c.y + Math.cos(c.hd) * 10)); if (camera.fov !== c.fov) { camera.fov = c.fov; camera.updateProjectionMatrix(); } player.visible = false; } // test hook: a street-level camera to compare with Street View
  if (window.__cine) { const c = window.__cine; camera.position.set(c.p[0], c.p[2], -c.p[1]); camera.lookAt(c.l[0], c.l[2], -c.l[1]); if (camera.fov !== c.fov) { camera.fov = c.fov; camera.updateProjectionMatrix(); } player.visible = !!c.keep; } // intro drone camera
  { const sx = window.__cine ? window.__cine.l[0] : pos.x, sy = window.__cine ? window.__cine.l[1] : pos.y, sh = window.__cine ? hAt(sx, sy) : pY;
    PERF.snapSun(sun, SUN_DIR, V3.set(sx, sh, -sy)); }
  sky.position.copy(camera.position); LOOK.U.time.value = performance.now() / 1000 % 3600; TREES.setWind(LOOK.U.time.value);
  clock.t = (clock.t + dt * clock.speed) % 24;
  if ((todT += dt) > 1) { todT = 0; applyTime(); window.__hud.label(); }
  window.__walkers(dt, pos.x, pos.y); window.__birds(dt, pos.x, pos.y, now); window.__boats(dt, now / 1000); window.__buses(dt, pos.x, pos.y); window.__traffic(dt, pos.x, pos.y, now / 1000, window.__busList); if (window.__mwTraffic) window.__mwTraffic(dt); window.__lights(dt, now / 1000); window.__busUI(dt); window.__carLOD(pos.x, pos.y); window.__people(dt, pos.x, pos.y, now / 1000); window.__rideUI(dt); window.__weather(dt, now / 1000); audioTick(dt);
  if ((lodT -= dt) < 0) { lodT = .3; tileLOD(camera.position.x, -camera.position.z); }
  if (window.__run) window.__run.tick(dt, now / 1000);
  if (window.__grass) window.__grass(camera.position.x, -camera.position.z, camera.position.y - hAt(camera.position.x, -camera.position.z) > 12);
  PERF.update(scene, camera, sun.target.position.x, sun.target.position.z); PERF.adapt(renderer, rawMs, resize);
  if (PERF.lite.on) { POST.P.ao = false; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = (frameN++ & 1) === 0; }
  POST.render(renderer, scene, camera, isTouch || QUALITY === 'låg' || PERF.lite.on ? 0 : 4);
  if (window.__cineGrab) { const f = window.__cineGrab; window.__cineGrab = null; try { f(renderer.domElement); } catch (e) { } } // intro: copy the frame for a crossfade
  if ((signT += dt) > .15) { signT = 0; updateSign(); drawMini(); }
}
requestAnimationFrame(frame);

window.__k = { collide, near, grid, edges, tl: () => TILES.map(t => t.l),pos, teleport, lvl: () => lvl && lvl.n, hNow: () => hNow, soon: () => window.__dbgSoon(), dbgStops: () => window.__dbgStops(), setSeason: x => { season.s = x; applySeason(); }, traffic, parkedN: () => window.__nCars, dbg: { scene, CAR_TYPES, THREE, carBodyMat, carDetMat, hAt, col },  nearBike: () => { let b = null, d = 1e9; for (const q of parkedBikes) { const e = Math.hypot(q.x - pos.x, q.y - pos.y); if (e < d) { d = e; b = q; } } return b; }, ride, setTime: h => { clock.t = h; applyTime(); }, clock, nBoxes: () => boxes.length, view: (y, p, d) => { yaw = y; pitch = p; dist = d; } };
function enterWorld(help = true) {
  { const [fx, fy] = findFree(pos.x, pos.y); pos.set(fx, fy); } // never start inside a stall, hedge or car
  playing = true; $('title').style.display = 'none'; sign.style.opacity = 1;
  if (!isTouch && help) $('help').style.display = 'block';
  yaw = 0.6; snapCam = true; updateSign(); drawMini();
  try { if (!audio.on) window.__hud.toggleSnd(); } catch (e) { }
}
go.addEventListener('click', () => enterWorld());
// the party run lives in its own module; it gets the pieces of the world it needs
window.__ctx = { parkedCars, gBase, asphAt, THREE, scene, camera, renderer, D, BUS, pos, player, parts, ride, keys, hAt, gAt, LV, DK, hGo, hTop: (x, y) => LV.surf(x, y, 60).z, settle, tryStep, getLvl: () => lvl, scare: () => window.__scare(), resetLvl: () => { lvl = null; hNow = null; }, setLvl: (d, z) => { lvl = d; hNow = z; }, putAt, getH: () => hNow, findFree, teleport, col, merged, instanced, hash, nearestRoad, lanePath, cumOf, pathAt, audio, startAudio, step, clock, near, grid, gridAdd, edges, inBuildingQ, BRIDGES, CAR_TYPES, carBodyMat, carDetMat,
  buildAvatar: buildAvatarNew, CH, charLook, setLook, poseAvatar, shore, pip, openCorridor, addBox, M4, Q4, V3, S3, Y_UP, aniso, isTouch, $, pad, enterWorld, updateSign, drawMini, toggleBig, applyTime,
  getHeading: () => heading, setHeading: h => { heading = h; }, getYaw: () => yaw, setYaw: v => { yaw = v; }, setPitch: v => { pitch = v; }, getPitch: () => pitch, setDist: v => { dist = v; }, getDist: () => dist, snap: () => { snapCam = true; },
  collide, pushOutOfVehicles, traffic, segHit, streetAt, QUALITY, getSeason: () => season.s, setSeason: x => { season.s = x; applySeason(); }, isPlaying: () => playing, bigOpen: () => big.classList.contains('on'), getSpeed: () => speedNow, setSpeed: v => { speedNow = v; } };
try { const mod = await import('./missions.js?v=72'); await mod.init(window.__ctx); } catch (e) { console.error('missions', e); }
try { const ow = await import('./openworld.js?v=72'); await ow.init(window.__ctx); } catch (e) { console.error('openworld', e); }
{ // blades of grass near the camera, where the painted ground is lawn
  let gd = null, gs = ''; const c = groundCanvas, L = [0, 0, 0], roadHit = (x, y) => (CARG.get(Math.floor(x / CARC) + ',' + Math.floor(y / CARC)) || []).some(s => { const ex = s[2] - s[0], ey = s[3] - s[1], t = Math.max(0, Math.min(1, ((x - s[0]) * ex + (y - s[1]) * ey) / (ex * ex + ey * ey || 1))); return Math.hypot(x - s[0] - ex * t, y - s[1] - ey * t) < s[4] + .2; });
  const lawnAt = (x, y) => { const px = Math.floor((x - W0) * GS), py = Math.floor((N1 - y) * GS); if (px < 2 || py < 2 || px >= c.width - 2 || py >= c.height - 2) return null; const o = (py * c.width + px) * 4, r = gd[o], g = gd[o + 1], b = gd[o + 2]; if (g - Math.max(r, b) < (season.s === 'host' ? 4 : 16) || g - b < 30) return null; if (roadHit(x, y) || pathNear(x, y)) return null; const f = v => Math.pow(v / 255, 2.2); L[0] = f(r) * .60; L[1] = f(g) * .54; L[2] = f(b) * .42; if (season.s === 'host') { L[0] *= 1.35; L[1] *= 1.3; } return L; };
  const PG = new Map(); for (const r of D.roads) if (r.k !== 0) { const p = P(r.p); for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1], w = r.w / 2, s = [a[0], a[1], b[0], b[1], w]; for (let gx = Math.floor((Math.min(a[0], b[0]) - w) / 16); gx <= Math.floor((Math.max(a[0], b[0]) + w) / 16); gx++) for (let gy = Math.floor((Math.min(a[1], b[1]) - w) / 16); gy <= Math.floor((Math.max(a[1], b[1]) + w) / 16); gy++) { const k = gx + ',' + gy; (PG.get(k) || PG.set(k, []).get(k)).push(s); } } }
  const pathNear = (x, y) => (PG.get(Math.floor(x / 16) + ',' + Math.floor(y / 16)) || []).some(s => { const ex = s[2] - s[0], ey = s[3] - s[1], t = Math.max(0, Math.min(1, ((x - s[0]) * ex + (y - s[1]) * ey) / (ex * ex + ey * ey || 1))); return Math.hypot(x - s[0] - ex * t, y - s[1] - ey * t) < s[4] + .1; });
  const field = QUALITY === 'låg' ? null : TREES.grassField(scene, hAt, lawnAt, isTouch ? 3000 : 9000, isTouch ? 14 : 21);
  window.__grass = (x, y, high) => { if (!field) return; const k = season.s + (GMASK.grass ? 1 : 0); if (gs !== k) { gs = k; try { gd = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; } catch (e) { gd = null; } } if (gd) field(x, y, season.s, high); };
  const plain = new Set(), base0 = THREE.Material.prototype.onBeforeCompile; scene.traverse(o => { const m = o.material; for (const q of Array.isArray(m) ? m : [m]) if (q && q.isMeshLambertMaterial && !plain.has(q) && q.onBeforeCompile === base0 && !q.map && !q.transparent && !q.userData.nodetail) { plain.add(q); LOOK.detail(q); } });
}
await roomsReady;
PERF.finalize(scene); PERF.startAdapt(renderer); await PERF.warm(renderer, scene, camera); window.__perf = PERF;
go.disabled = false; go.textContent = '🚶 Fri promenad';
go.focus();
}
