// Bridges and tunnels: surfaces above (or below) the ground that you can walk, ride and drive on, measured from the laser scan (nivaer/prep_decks.py).
import * as THREE from 'three';
import * as LOOK from './look.js?v=65';
const col = c => new THREE.Color(c);
// ---------- where the surfaces are
export function lookup(list, gAt, inside) {
  const CELL = 24, G = new Map(), D = list.map((d, id) => { const p = d.p, s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const K0 = LOOKS[d.t] || LOOKS.conc, w = d.w / 2, wk = Math.min(K0.walk, w * .3); return { ...d, id, s, L: s[s.length - 1], road: wk && d.t !== 'tunnel' ? w - wk - .25 : 1e9 }; });
  for (const d of D) for (let i = 0; i < d.p.length - 1; i++) { const a = d.p[i], b = d.p[i + 1], w = d.w / 2 + 1; for (let x = Math.floor((Math.min(a[0], b[0]) - w) / CELL); x <= Math.floor((Math.max(a[0], b[0]) + w) / CELL); x++) for (let y = Math.floor((Math.min(a[1], b[1]) - w) / CELL); y <= Math.floor((Math.max(a[1], b[1]) + w) / CELL); y++) { const k = x + ',' + y; (G.get(k) || G.set(k, []).get(k)).push([d, i]); } }
  // where the street meets the bridge: a plate from the end of the deck to the first solid ground, so there is no gap to fall into
  const X = [], XG = new Map(); if (gAt) for (const d of D) { if (d.t === 'tunnel' || d.t === 'metro' || d.t === 'alvik') continue; const n = d.p.length; for (const e of [0, 1]) { if ((d.shut || []).includes(e)) continue; const a = d.p[e ? n - 1 : 0], b = d.p[e ? n - 2 : 1], l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, ux = (a[0] - b[0]) / l, uy = (a[1] - b[1]) / l, sl = Math.max(-.08, Math.min(.08, (a[2] - b[2]) / l)); if (!inside(a[0] + ux * 5, a[1] + uy * 5)) continue;
      let best = null; for (let t = 1; t <= 18; t += .5) { const z = a[2] + sl * t; let bad = 0, sum = 0; const N = 5; for (let k = 0; k < N; k++) { const o = (k / (N - 1) - .5) * d.w * .8, g = gAt(a[0] + ux * t - uy * o, a[1] + uy * t + ux * o); bad += Math.min(1.5, Math.abs(g - z)) + (inside(a[0] + ux * (t + 1) - uy * o, a[1] + uy * (t + 1) + ux * o) ? 0 : 2); sum += Math.max(z - .4, Math.min(z + .4, g)); } if (!best || bad < best.bad - .12) best = { bad, t, z: sum / N }; if (bad < .5) break; }
      const hh = f => { let u = 0, k = 0; for (const o of f) { const g = gAt(a[0] + ux * (best.t + .3) - uy * o * d.w, a[1] + uy * (best.t + .3) + ux * o * d.w); if (Math.abs(g - best.z) < .7) { u += g; k++; } } return k ? u / k : best.z; }, zr = hh([-.2, -.1, 0, .1, .2]), zw = [hh([-.42, -.46]), hh([.42, .46])];
      const q = { zw, d, ax: a[0], ay: a[1], z0: a[2], ux, uy, len: best.t, z1: zr - .02, e }; X.push(q); const r = best.t + d.w / 2 + 2; for (let x = Math.floor((a[0] - r) / CELL); x <= Math.floor((a[0] + r) / CELL); x++) for (let y = Math.floor((a[1] - r) / CELL); y <= Math.floor((a[1] + r) / CELL); y++) { const k = x + ',' + y; (XG.get(k) || XG.set(k, []).get(k)).push(q); } } }
  // every surface over or under (x, y): [{ d, z, l along, o across, ux, uy }]
  const at = (x, y, pad = 0) => { const key = Math.floor(x / CELL) + ',' + Math.floor(y / CELL), c = G.get(key), xc = XG.get(key); if (!c && !xc) return null; let out = null;
    if (c) for (const [d, i] of c) { const a = d.p[i], b = d.p[i + 1], ex = b[0] - a[0], ey = b[1] - a[1], L = Math.hypot(ex, ey) || 1, ux = ex / L, uy = ey / L, t = (x - a[0]) * ux + (y - a[1]) * uy, o = (x - a[0]) * -uy + (y - a[1]) * ux, sl = i ? .8 : 0; if (t < -sl - pad || t > L + (i < d.p.length - 2 ? .8 : 0) + pad || Math.abs(o) > d.w / 2 + pad) continue;
      if (out && out.some(q => q.d === d)) continue; const f = Math.max(0, Math.min(1, t / L)); (out = out || []).push({ d, z: a[2] + (b[2] - a[2]) * f, l: d.s[i] + t, o, ux, uy }); }
    if (xc) for (const q of xc) { const t = (x - q.ax) * q.ux + (y - q.ay) * q.uy, o = (x - q.ax) * -q.uy + (y - q.ay) * q.ux; if (t < -.4 || t > q.len || Math.abs(o) > q.d.w / 2 || (out && out.some(k => k.d === q.d))) continue; (out = out || []).push({ d: q.d, z: q.z0 + (q.z1 - q.z0) * Math.max(0, t) / q.len, zw: q.z0 + .13 + (q.zw[o > 0 ? 1 : 0] - q.z0 - .13) * Math.max(0, t) / q.len, l: q.e ? q.d.L + t : -t, o, ux: q.ux, uy: q.uy }); }
    return out; };
  return { D, at, X };
}
// ---------- the surface you stand on, given how high up you are; and the one a vehicle travelling (dx, dy) is on
export function levels(gAt, L) {
  const zs = q => Math.abs(q.o) > q.d.road ? (q.zw !== undefined ? q.zw + .02 : q.z + .13 + .02) : q.z + .03; // carriageway or raised pavement
  const surf = (x, y, cur) => { const g = gAt(x, y), c = L.at(x, y); if (!c) return { z: g, d: null }; let z = g <= cur + 1.3 ? g : -1e9, d = null; for (const q of c) { const v = zs(q); if (v <= cur + 1.0 && v > z) { z = v; d = q.d; } } return z < -1e8 ? { z: g, d: null } : { z, d }; };
  const along = (x, y, dx, dy) => { const g = gAt(x, y), c = L.at(x, y); if (!c) return g; let z = g; for (const q of c) if (Math.abs(q.ux * dx + q.uy * dy) > .75) { if (q.d.t === 'tunnel') return q.z + .06; z = Math.max(z, q.z + .06); } return z; };
  const roof = (x, y, cur) => { let r = 1e9; const c = L.at(x, y); if (c) for (const q of c) { if (q.d.t === 'tunnel' && Math.abs(q.z - cur) < 2) r = Math.min(r, q.z + 5.2); else if (q.z > cur + 2.2) r = Math.min(r, q.z - (q.d.dep || 1.4)); } return r; };
  return { surf, along, roof };
}
class G3 { constructor() { this.p = []; this.c = []; }
  tri(a, b, c, k) { this.p.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) this.c.push(k.r, k.g, k.b); }
  quad(a, b, c, d, k) { this.tri(a, b, c, k); this.tri(a, c, d, k); }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeVertexNormals(); return g; } }
function railTex(kind) { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 6); x.fillRect(0, 54, 128, 5);
  if (kind === 'cross') { for (let i = 0; i < 128; i += 64) x.fillRect(i, 0, 7, 64); x.strokeStyle = '#fff'; x.lineWidth = 3; for (let i = 0; i < 4; i++) x.fillRect(0, 14 + i * 10, 128, 3); } else { for (let i = 0; i < 128; i += 10.67) x.fillRect(Math.round(i), 0, 3, 64); x.fillRect(0, 0, 8, 64); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t; }
const LOOKS = { // paint, underside, how the roadway is laid out: [pavement width, lanes each way, median]
  vaster: { rail: '#5d6f66', edge: '#5d6f66', under: '#4f625a', walk: 3.4, lanes: 2, med: .3, dep: 2.6, piers: 'steel' },
  traneberg: { rail: '#8d9296', edge: '#d3cec2', under: '#c8c3b7', walk: 3.6, lanes: 3, med: 1.6, dep: 1.8, piers: 'arch' },
  metro: { rail: '#8d9296', edge: '#d3cec2', under: '#c8c3b7', walk: 0, lanes: 0, med: 0, dep: 1.8, piers: 'arch' },
  conc: { rail: '#6c7472', edge: '#c9c4b8', under: '#b4afa4', walk: 3.0, lanes: 2, med: .3, dep: 1.3, piers: 'conc' },
  stone: { rail: '#4a504c', edge: '#b5ada0', under: '#a59d90', walk: 3.0, lanes: 2, med: .3, dep: 1.3, piers: 'stone' },
  steel: { rail: '#3f5a50', edge: '#4d6a60', under: '#48625a', walk: 3.6, lanes: 1, med: .2, dep: 1.8, piers: 'steel' },
  moto: { rail: '#9aa3ad', edge: '#cfcabf', under: '#a4adbd', walk: 0, lanes: 4, med: 1.4, dep: 1.9, piers: 'conc' },
  alvik: { rail: '#8d9296', edge: '#d8d4ca', under: '#c9c4b8', walk: 0, lanes: 0, med: 0, dep: 2.6, piers: 'conc' },
  erik: { rail: '#3f4d49', edge: '#c3bcae', under: '#54635e', walk: 4.2, lanes: 2, med: .3, dep: 1.5, piers: 'steel' },
  thin: { rail: '#4a504c', edge: '#8a8f8c', under: '#7d827f', walk: 0, lanes: 0, med: 0, dep: .6, piers: 'conc' } };
export function draw(scene, L, gAt, pip, shore) {
  const B = new G3(), top = new G3(), mk = new G3(), RP = [], RU = [], RC = [], glow = [], lampP = [], V = (x, y, z) => [x, z, -y];
  const asph = col('#6d737b'), walkC = col('#c9c5bc'), kerb = col('#a9a498'), line = col('#f4f1e8'), rock = col('#8d867b');
  const box = (x, y, z0, z1, ux, uy, l, w, c, l1 = l, w1 = w) => { const q = (hl, hw, z) => [[hl, hw], [hl, -hw], [-hl, -hw], [-hl, hw]].map(([a, b]) => V(x + ux * a - uy * b, y + uy * a + ux * b, z)), A = q(l / 2, w / 2, z0), T = q(l1 / 2, w1 / 2, z1); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; B.quad(A[j], A[i], T[i], T[j], c); } B.quad(T[3], T[2], T[1], T[0], c); B.quad(A[0], A[1], A[2], A[3], c); };
  for (const d of L.D) { if (d.t === 'tunnel') continue; const S = LOOKS[d.t] || LOOKS.conc, n = d.p.length, w = d.w / 2, edge = col(S.edge), under = col(S.under), railC = col(S.rail); d.dep = S.dep;
    const nr = d.p.map((p, i) => { const a = d.p[Math.max(0, i - 1)], b = d.p[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; });
    const at = (i, o, h) => V(d.p[i][0] - nr[i][1] * o, d.p[i][1] + nr[i][0] * o, d.p[i][2] + h), strip = (G, i, o0, o1, h, c) => G.quad(at(i, o1, h), at(i, o0, h), at(i + 1, o0, h), at(i + 1, o1, h), c);
    const wk = Math.min(S.walk, w * .3), road = w - wk - .25, noRail = d.nr || [];
    for (let i = 0; i < n - 1; i++) {
      strip(top, i, -road, road, 0, d.t === 'thin' ? walkC : asph); if (wk) for (const s of [-1, 1]) { const o0 = s > 0 ? road : -w, o1 = s > 0 ? w : -road; strip(top, i, o0, o1, .13, walkC); strip(top, i, s > 0 ? road : -road - .18, s > 0 ? road + .18 : -road, .135, kerb); const k = s * road; if (s > 0) B.quad(at(i, k, 0), at(i, k, .13), at(i + 1, k, .13), at(i + 1, k, 0), kerb); else B.quad(at(i + 1, k, 0), at(i + 1, k, .13), at(i, k, .13), at(i, k, 0), kerb); } else for (const s of [-1, 1]) strip(top, i, s > 0 ? road : -w, s > 0 ? w : -road, .0, walkC);
      for (const s of [-1, 1]) { const o = s * w, a = at(i, o, .16), b = at(i + 1, o, .16), a1 = at(i, o, -.9), b1 = at(i + 1, o, -.9); s > 0 ? B.quad(a, a1, b1, b, edge) : B.quad(a1, a, b, b1, edge);
        const in0 = s * (w * .72), c0 = at(i, in0, -S.dep), c1 = at(i + 1, in0, -S.dep); s > 0 ? B.quad(a1, c0, c1, b1, under) : B.quad(c0, a1, b1, c1, under); // the slab tapers to the girders
        if (!(noRail.some(([s2, l0, l1]) => s2 === s && d.s[i] >= l0 && d.s[i] < l1))) { const ro = s * (w - .16), h = 1.12, p0 = at(i, ro, .1), p1 = at(i + 1, ro, .1), q0 = at(i, ro, .1 + h), q1 = at(i + 1, ro, .1 + h), u0 = d.s[i] / 2, u1 = d.s[i + 1] / 2; RP.push(...p0, ...p1, ...q1, ...p0, ...q1, ...q0); RU.push(u0, 0, u1, 0, u1, 1, u0, 0, u1, 1, u0, 1); for (let k = 0; k < 6; k++) RC.push(railC.r, railC.g, railC.b);
          for (const o2 of [ro]) { const t0 = at(i, o2 - .06, .1 + h), t1 = at(i, o2 + .06, .1 + h), t2 = at(i + 1, o2 + .06, .1 + h), t3 = at(i + 1, o2 - .06, .1 + h); B.quad(t1, t0, t3, t2, railC); } } }
      { const o = w * .72; B.quad(at(i, -o, -S.dep), at(i, o, -S.dep), at(i + 1, o, -S.dep), at(i + 1, -o, -S.dep), under); }
      // painted lines
      if (S.lanes) { const ln = Math.max(1, Math.round((road - S.med / 2) / 3.4)), lw = (road - S.med / 2 - .3) / ln; const put = (o, wd, solid) => { if (!solid && (i % 3)) return; strip(mk, i, o - wd / 2, o + wd / 2, .02, line); };
        if (S.med > 1) { strip(top, i, -S.med / 2, S.med / 2, .16, walkC); for (const s of [-1, 1]) { const k = s * S.med / 2; s > 0 ? B.quad(at(i, k, .16), at(i, k, 0), at(i + 1, k, 0), at(i + 1, k, .16), kerb) : B.quad(at(i, k, 0), at(i, k, .16), at(i + 1, k, .16), at(i + 1, k, 0), kerb); } } else { put(-.16, .1, true); put(.16, .1, true); }
        for (const s of [-1, 1]) { put(s * (road - .25), .1, true); for (let k = 1; k < ln; k++) put(s * (S.med / 2 + k * lw), .12, false); } }
    }
    if (S.lanes) for (let l = 12; l < d.L; l += 32) { const i = Math.max(1, d.s.findIndex(v => v >= l)); for (const s of [-1, 1]) lampP.push([d.p[i][0] - nr[i][1] * s * (w - .5), d.p[i][1] + nr[i][0] * s * (w - .5), d.p[i][2], Math.atan2(nr[i][1] * s, nr[i][0] * s) ]); }
    // what holds it up
    const zAt = l => { let i = 1; while (i < n - 1 && d.s[i] < l) i++; const f = Math.max(0, Math.min(1, (l - d.s[i - 1]) / (d.s[i] - d.s[i - 1] || 1))), a = d.p[i - 1], b = d.p[i]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, nr[i][0], nr[i][1]]; };
    const floor = (x, y) => pip(shore, x, y) ? gAt(x, y) - .3 : -2;
    const arches = d.arch || []; // [from, to, spring height] along the deck
    const inArch = l => arches.some(a => l > a[0] - 3 && l < a[1] + 3);
    for (const [l0, l1, sp] of arches) { const m = 40, ribs = S.piers === 'steel' ? [-.62, -.2, .2, .62] : [-.55, .55], R = [], th = S.piers === 'steel' ? 1.7 : 2.2, cw = S.piers === 'steel' ? .7 : w * .34; const crown = zAt((l0 + l1) / 2)[2] - S.dep - th * .45;
      for (let k = 0; k <= m; k++) { const f = k / m, q = zAt(l0 + (l1 - l0) * f), y = sp + (crown - sp) * (1 - (2 * f - 1) ** 2); R.push([q, y, th * (1 + .5 * Math.abs(2 * f - 1))]); }
      for (const r of ribs) for (let k = 0; k < m; k++) { const [a, ya, ta] = R[k], [b, yb, tb] = R[k + 1], P = (q, o, z) => V(q[0] - q[4] * (r * w + o), q[1] + q[3] * (r * w + o), z), c = under; const A = [P(a, -cw / 2, ya - ta), P(a, cw / 2, ya - ta), P(a, cw / 2, ya), P(a, -cw / 2, ya)], C = [P(b, -cw / 2, yb - tb), P(b, cw / 2, yb - tb), P(b, cw / 2, yb), P(b, -cw / 2, yb)]; for (let e = 0; e < 4; e++) { const g = (e + 1) % 4; B.quad(A[g], A[e], C[e], C[g], c); } }
      const step = S.piers === 'steel' ? 9.5 : 11, N = Math.round((l1 - l0) / step); for (let k = 1; k < N; k++) { const f = k / N, q = zAt(l0 + (l1 - l0) * f), y = sp + (crown - sp) * (1 - (2 * f - 1) ** 2), zt = q[2] - S.dep + .2; if (zt - y < .6) continue; for (const r of ribs) box(q[0] - q[4] * r * w, q[1] + q[3] * r * w, y - .5, zt, q[3], q[4], S.piers === 'steel' ? .5 : .9, S.piers === 'steel' ? .5 : cw, under); if (S.piers === 'steel') for (const zz of [y + 1]) box(q[0], q[1], zz, zz + .35, q[3], q[4], .35, w * 1.24, under); }
      if (S.piers === 'steel') for (let k = 3; k < m; k += 3) { const [q, y, t] = R[k]; box(q[0], q[1], y - t, y - t + .4, q[3], q[4], .4, w * 1.24, under); }
      for (const l of [l0, l1]) { const q = zAt(l); box(q[0], q[1], -2, sp + 1, q[3], q[4], 9, w * 1.75, rock, 6.5, w * 1.6); if (S.piers === 'arch') for (const s of [-1, 1]) box(q[0] - q[4] * s * w * .62, q[1] + q[3] * s * w * .62, sp, q[2] - S.dep, q[3], q[4], 3.2, w * .5, under); else box(q[0], q[1], sp + 1, q[2] - S.dep, q[3], q[4], 2.2, w * 1.3, col('#bdb6a9')); } }
    const gap = d.gap || (S.piers === 'steel' ? 21 : S.piers === 'arch' ? 16 : d.t === 'moto' ? 34 : 24), N = Math.max(1, Math.round(d.L / gap)); for (let k = 0; k <= N; k++) { const l = d.L * k / N, q = zAt(l); if (inArch(l) || (d.clear || []).some(c => l > c[0] && l < c[1])) continue; const g = floor(q[0], q[1]), h = q[2] - S.dep - g; if (h < 2.2) continue; const wet = !pip(shore, q[0], q[1]) && g < 0;
      if (S.piers === 'steel') { for (const r of [-.55, .55]) { box(q[0] - q[4] * r * w, q[1] + q[3] * r * w, g, g + 2.4 + (wet ? 1 : 0), q[3], q[4], 2.6, 2.6, col('#b0a99c'), 1.9, 1.9); box(q[0] - q[4] * r * w, q[1] + q[3] * r * w, g + 2.2, q[2] - S.dep, q[3], q[4], 1.0, 1.0, under); } box(q[0], q[1], q[2] - S.dep - 1.1, q[2] - S.dep + .1, q[3], q[4], .9, w * 1.45, under); }
      else if (S.piers === 'arch') for (const r of [-.55, 0, .55]) box(q[0] - q[4] * r * w, q[1] + q[3] * r * w, g, q[2] - S.dep + .1, q[3], q[4], .95, 1.6, under);
      else if (S.piers === 'stone') box(q[0], q[1], g, q[2] - S.dep + .1, q[3], q[4], 2.6, w * 1.7, col('#a79f92'));
      else for (const r of w > 9 ? [-.5, 0, .5] : w > 4 ? [-.42, .42] : [0]) box(q[0] - q[4] * r * w, q[1] + q[3] * r * w, g, q[2] - S.dep + .1, q[3], q[4], 1.1, 1.6, col('#b9b4a9')); }
    // the ends rest on masonry
    for (const l of [0, d.L]) { if ((d.open || []).includes(l ? 1 : 0)) continue; const q = zAt(l), g = floor(q[0], q[1]); if (q[2] - g > 1) box(q[0], q[1], g - 1, q[2] - .5, q[3], q[4], 1.6, w * 1.9, col('#a79f92')); }
  }
  for (const q of L.X || []) { const d = q.d, S = LOOKS[d.t] || LOOKS.conc, w = d.w / 2, wk = Math.min(S.walk, w * .3), road = w - wk - .25, edge = col(S.edge), P = (t, o, h) => V(q.ax + q.ux * t - q.uy * o, q.ay + q.uy * t + q.ux * o, q.z0 + (q.z1 - q.z0) * t / q.len + h), n = Math.max(1, Math.round(q.len / 1.5));
    for (let k = 0; k < n; k++) { const t0 = q.len * k / n, t1 = q.len * (k + 1) / n, f = (o0, o1, h0, h1, c) => top.quad(P(t0, o1, h0), P(t0, o0, h0), P(t1, o0, h1), P(t1, o1, h1), c), h0 = 0, h1 = 0; f(-road, road, .02, .02, d.t === 'thin' ? walkC : asph); if (road < w - .1) { for (const s of [-1, 1]) { const zz = u => q.z0 + .13 + (q.zw[s > 0 ? 1 : 0] - q.z0 - .13) * u / q.len + .012 - (q.z0 + (q.z1 - q.z0) * u / q.len), a0 = zz(t0), a1 = zz(t1), i = s > 0 ? road : -w, j = s > 0 ? w : -road; f(i, j, a0, a1, walkC); f(s > 0 ? road : -road - .3, s > 0 ? road + .3 : -road, a0 + .006, a1 + .006, kerb); const e = s * road; top.quad(P(t0, e, a0), P(t1, e, a1), P(t1, e, 0), P(t0, e, 0), kerb); } }
      for (const s of [-1, 1]) B.quad(P(t0, s * w, .02), P(t0, s * w, -2.4), P(t1, s * w, -2.4), P(t1, s * w, .02), edge); } }
  const std = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const m1 = new THREE.Mesh(B.build(), LOOK.detail(std)); m1.castShadow = m1.receiveShadow = true;
  const m2 = new THREE.Mesh(top.build(), LOOK.ground(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), '#include <color_fragment>')); m2.receiveShadow = true; m2.castShadow = true;
  const m3 = new THREE.Mesh(mk.build(), LOOK.marking(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }))); m3.receiveShadow = true;
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(RP, 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(RU, 2)); rg.setAttribute('color', new THREE.Float32BufferAttribute(RC, 3)); rg.computeVertexNormals();
  const m4 = new THREE.Mesh(rg, new THREE.MeshLambertMaterial({ vertexColors: true, alphaMap: railTex(), alphaTest: .45, side: THREE.DoubleSide }));
  scene.add(m1, m2, m3, m4);
  return { lamps: lampP };
}
// rails you cannot walk through: [x0, y0, x1, y1, deck]
export function rails(L) { const out = []; for (const d of L.D) { if (!d.k) continue; const n = d.p.length, w = d.w / 2 - .3; const nr = d.p.map((p, i) => { const a = d.p[Math.max(0, i - 1)], b = d.p[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }), at = (i, o) => [d.p[i][0] - nr[i][1] * o, d.p[i][1] + nr[i][0] * o]; for (const s of [-1, 1]) for (let i = 0; i < n - 1; i++) { if ((d.nr || []).some(([s2, l0, l1]) => s2 === s && d.s[i] >= l0 && d.s[i] < l1)) continue; out.push([...at(i, s * w), ...at(i + 1, s * w), d]); } for (const e of d.shut || []) { const i = e ? n - 1 : 0; out.push([...at(i, -w), ...at(i, w), d]); } } return out; }

// ---------- railings on top of drops, and low stone parapets
export function barriers(scene, R, gAt) {
  const RP = [], RU = [], B = new G3(), iron = col('#33393a'), st = col('#9b9388'), cap = col('#b3aba0');
  const run = q => { const o = []; for (let i = 0; i < q.length - 2; i += 2) { const x0 = q[i] / 10, y0 = q[i + 1] / 10, x1 = q[i + 2] / 10, y1 = q[i + 3] / 10, L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(L / 2)); for (let k = 0; k < n; k++) o.push([x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n]); if (i === q.length - 4) o.push([x1, y1]); } return o; };
  const top = p => Math.max(gAt(p[0], p[1]), gAt(p[0] + .7, p[1]), gAt(p[0] - .7, p[1]), gAt(p[0], p[1] + .7), gAt(p[0], p[1] - .7)), sm = a => a.map((v, i) => (a[Math.max(0, i - 1)] + v * 2 + a[Math.min(a.length - 1, i + 1)]) / 4);
  for (const q of R.r) { const p = run(q), z = sm(p.map(top)); let u = 0; for (let i = 0; i < p.length - 1; i++) { const L = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]), a = [p[i][0], z[i], -p[i][1]], b = [p[i + 1][0], z[i + 1], -p[i + 1][1]], up = (v, h) => [v[0], v[1] + h, v[2]]; RP.push(...a, ...b, ...up(b, 1.1), ...a, ...up(b, 1.1), ...up(a, 1.1)); const v = u + L / 2; RU.push(u, 0, v, 0, v, 1, u, 0, v, 1, u, 1); u = v; const dx = -(p[i + 1][1] - p[i][1]) / (L || 1) * .03, dy = (p[i + 1][0] - p[i][0]) / (L || 1) * .03; B.quad([a[0] + dx, a[1] + 1.11, a[2] - dy], [a[0] - dx, a[1] + 1.11, a[2] + dy], [b[0] - dx, b[1] + 1.11, b[2] + dy], [b[0] + dx, b[1] + 1.11, b[2] - dy], iron); } }
  for (const q of R.m) { const p = run(q), z = sm(p.map(top)), n = p.length, N = p.map((v, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }), V = (i, o, h) => [p[i][0] + N[i][0] * o, z[i] + h, -(p[i][1] + N[i][1] * o)];
    for (let i = 0; i < n - 1; i++) { for (const s of [-1, 1]) { B.quad(V(i, s * .22, -1.6), V(i + 1, s * .22, -1.6), V(i + 1, s * .22, .78), V(i, s * .22, .78), st); B.quad(V(i, s * .29, .78), V(i + 1, s * .29, .78), V(i + 1, s * .29, .92), V(i, s * .29, .92), cap); } B.quad(V(i, .29, .92), V(i, -.29, .92), V(i + 1, -.29, .92), V(i + 1, .29, .92), cap); }
    for (const i of [0, n - 1]) B.quad(V(i, -.22, -1.6), V(i, .22, -1.6), V(i, .22, .92), V(i, -.22, .92), st); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(RP, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(RU, 2)); g.computeVertexNormals();
  const a = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0x33393a, alphaMap: railTex(), alphaTest: .45, side: THREE.DoubleSide })), b = new THREE.Mesh(B.build(), LOOK.detail(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }))); a.receiveShadow = b.receiveShadow = b.castShadow = true; scene.add(a, b);
}
// ---------- the inside of the tunnel under Lindhagensplan
export function tunnel(scene, L) { for (const d of L.D) { if (d.t !== 'tunnel') continue; const B = new G3(), F = new G3(), G = new G3(), n = d.p.length, w = d.w / 2, wall = col('#a9a69d'), low = col('#6f706c'), roof = col('#55565a'), asph = col('#5e636a'), line = col('#f4f1e8'), H = 5.1;
  const nr = d.p.map((p, i) => { const a = d.p[Math.max(0, i - 1)], b = d.p[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }), at = (i, o, h) => [d.p[i][0] - nr[i][1] * o, d.p[i][2] + h, -(d.p[i][1] + nr[i][0] * o)];
  for (let i = 0; i < n - 1; i++) { F.quad(at(i, w, .02), at(i, -w, .02), at(i + 1, -w, .02), at(i + 1, w, .02), asph); for (const s of [-1, 1]) { B.quad(at(i, s * w, 0), at(i + 1, s * w, 0), at(i + 1, s * w, 1.2), at(i, s * w, 1.2), low); B.quad(at(i, s * w, 1.2), at(i + 1, s * w, 1.2), at(i + 1, s * w, H), at(i, s * w, H), wall); F.quad(at(i, s * w, .16), at(i, s * (w - 1), .16), at(i + 1, s * (w - 1), .16), at(i + 1, s * w, .16), col('#a9a59b')); F.quad(at(i, s * (w - 1), .16), at(i, s * (w - 1), 0), at(i + 1, s * (w - 1), 0), at(i + 1, s * (w - 1), .16), col('#a9a59b'));
      if (i % 2 === 0) G.quad(at(i, s * 2.4 - .14, H - .06), at(i, s * 2.4 + .14, H - .06), at(i + 1, s * 2.4 + .14, H - .06), at(i + 1, s * 2.4 - .14, H - .06), col('#ffe6b8')); }
    if (i % 3 === 0) F.quad(at(i, .06, .04), at(i, -.06, .04), at(i + 1, -.06, .04), at(i + 1, .06, .04), line); B.quad(at(i, w, H), at(i, -w, H), at(i + 1, -w, H), at(i + 1, w, H), roof); }
  for (const e of [0, n - 1]) { const o = e ? .6 : -.6, V = (a, h, k) => { const v = at(e, a, h); return [v[0] + nr[e][0] * k, v[1], v[2] - nr[e][1] * k]; }, c = col('#c9c4b8'), h1 = e ? H + .9 : H + 1.3; // the concrete frame round the mouth
    const boxq = (a0, a1, z0, z1) => { for (const k of [o, -o * 3]) B.quad(V(a0, z0, k), V(a1, z0, k), V(a1, z1, k), V(a0, z1, k), c); B.quad(V(a0, z1, o), V(a1, z1, o), V(a1, z1, -o * 12), V(a0, z1, -o * 12), c); B.quad(V(a0, z0, o), V(a1, z0, o), V(a1, z0, -o * 3), V(a0, z0, -o * 3), c); for (const a of [a0, a1]) B.quad(V(a, z0, o), V(a, z0, -o * 3), V(a, z1, -o * 3), V(a, z1, o), c); };
    boxq(-w - 1, w + 1, H, h1); for (const s of [-1, 1]) boxq(s * w, s * (w + 1), -1, h1); }
  for (const e of [0, n - 1]) { const o = e ? 3 : -3, V = (a, k) => { const v = at(e, a, .035); return [v[0] + nr[e][0] * k, v[1], v[2] - nr[e][1] * k]; }; F.quad(V(-w - 1, o), V(w + 1, o), V(w + 1, -o * .3), V(-w - 1, -o * .3), asph); } // the roadway carries on past the frame
  const lit = m => { m.emissive = new THREE.Color(.30, .27, .22); m.emissiveIntensity = 1; m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= diffuseColor.rgb * 1.6;'); }; m.customProgramCacheKey = () => 'tunnel'; return m; };
  const a = new THREE.Mesh(B.build(), lit(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }))), b = new THREE.Mesh(F.build(), lit(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }))), c = new THREE.Mesh(G.build(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); a.receiveShadow = b.receiveShadow = true; scene.add(a, b, c); } }
