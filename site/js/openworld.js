// Kungsholmen as a small open world, outside the timed run: drive the parked cars, walk into cafés and shops,
// take photos, hunt for postcards, earn money with small jobs and do what the season offers.
// Everything here stays out of the way while the party run is on.
import * as LOOK from './look.js?v=68';
export async function init(K) {
  const T0 = performance.now();
  const { THREE, scene, camera, pos, player, ride, keys, hAt, col, CAR_TYPES, carDetMat, collide, findFree, audio, M4, Q4, V3, S3, Y_UP } = K;
  const UI = window.__ui, RUN = UI.RUN, P = window.__parked;
  const inRun = () => !!(RUN && RUN.active);
  const busy = () => inRun() || UI.isModal() || ride.bus || ride.taxi;
  const OW = window.__ow = { mode: null, tickers: [], menu: [] };

  // ---------------------------------------------------------------- shared bits: css, a prompt button, a corner HUD
  const css = document.createElement('style');
  css.textContent = `
  #owact{position:fixed;z-index:6;right:14px;bottom:calc(max(18px,env(safe-area-inset-bottom)) + 52px);display:none;border:0;cursor:pointer;font:600 16px Fredoka,sans-serif;padding:10px 16px;color:#1f2a33;min-height:44px}
  #owhud{position:fixed;z-index:6;right:14px;bottom:max(18px,env(safe-area-inset-bottom));display:none;font:500 14px Fredoka,sans-serif;padding:8px 16px;color:#1f2a33;pointer-events:none;text-align:center}
  #owhud b{font:600 30px Fredoka,sans-serif;font-variant-numeric:tabular-nums;display:block;line-height:1.1}
  #owhud small{color:#5b6670}
  #owwal{position:fixed;z-index:6;left:14px;top:calc(max(14px,env(safe-area-inset-top)) + 104px);display:none;font:600 15px Fredoka,sans-serif;padding:6px 12px;color:#1f2a33;pointer-events:none}`;
  document.head.appendChild(css);
  const el = (tag, id, cls, html) => { const e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; if (html != null) e.innerHTML = html; document.body.appendChild(e); return e; };
  const hAct = el('button', 'owact', 'chip'), hHud = el('div', 'owhud', 'chip'), hWal = el('div', 'owwal', 'chip');
  let act = null; // { text, go } what Space or the button does right now
  hAct.addEventListener('click', () => { if (act) act.go(); });
  const actions = []; // providers: () => {text, go} | null, first one wins
  const tone = (f, t0, d, type = 'sine', v = .08) => { const a = audio.ctx; if (!a || !audio.on) return; const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + t0; o.type = type; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(audio.master); o.start(t); o.stop(t + d + .05); };

  // ---------------------------------------------------------------- wallet, kept between visits
  const SAVE_KEY = 'khr_ow';
  const save = (() => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch (e) { return {}; } })();
  save.money ??= 150; save.cards ??= []; save.jobs ??= 0; save.views ??= [];
  const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { } };
  OW.save = save; OW.persist = persist;
  const showWallet = () => { hWal.textContent = `💰 ${save.money} kr`; };
  OW.earn = (n, why) => { save.money += n; persist(); showWallet(); UI.sfx.coin(); if (why) UI.toast(`+${n} kr · ${why}`); };
  OW.spend = (n, why) => { if (save.money < n) { UI.toast(`Du har bara ${save.money} kr`); UI.sfx.bad(); return false; } save.money -= n; persist(); showWallet(); UI.sfx.pay(); if (why) UI.toast(`−${n} kr · ${why}`); return true; };
  showWallet();

  // ================================================================= 1. driving the parked cars
  const car = OW.car = { on: null };
  const nearCar = () => P.near(pos.x, pos.y, 3.6);
  const engine = { o: null, g: null, f: null };
  const engineOn = () => {
    const a = audio.ctx; if (!a || engine.o) return;
    engine.o = a.createOscillator(); engine.o.type = 'sawtooth'; engine.f = a.createBiquadFilter(); engine.f.type = 'lowpass'; engine.f.frequency.value = 420;
    engine.g = a.createGain(); engine.g.gain.value = 0; engine.o.connect(engine.f).connect(engine.g).connect(audio.master); engine.o.start();
  };
  const engineOff = () => { if (!engine.o) return; const a = audio.ctx; engine.g.gain.setTargetAtTime(0, a.currentTime, .08); const o = engine.o; setTimeout(() => { try { o.stop(); } catch (e) { } }, 400); engine.o = null; };
  let hornN = null; // two reeds a third apart through a bell-shaped filter, for as long as you hold the button
  const hornOn = () => { const a = audio.ctx; if (!a || hornN) return; if (a.state === 'suspended') a.resume(); const t = a.currentTime, g = a.createGain(), f = a.createBiquadFilter(), pk = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2600; pk.type = 'peaking'; pk.frequency.value = 1150; pk.gain.value = 9; pk.Q.value = 1.1; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.17, t + .018); f.connect(pk).connect(g).connect(audio.master || a.destination);
    const os = [408, 411, 512, 515].map((q, i) => { const o = a.createOscillator(); o.type = i % 2 ? 'square' : 'sawtooth'; o.frequency.setValueAtTime(q * .97, t); o.frequency.linearRampToValueAtTime(q, t + .03); const og = a.createGain(); og.gain.value = .3; o.connect(og).connect(f); o.start(); return o; }); hornN = { g, os, t0: t }; };
  const hornOff = () => { if (!hornN) return; const a = audio.ctx, h = hornN, t = Math.max(a.currentTime, h.t0 + .16); hornN = null; h.g.gain.setValueAtTime(.17, t); h.g.gain.linearRampToValueAtTime(0, t + .05); h.os.forEach(o => o.stop(t + .08)); };
  OW.horn = ms => { hornOn(); setTimeout(hornOff, ms || 300); };
  const thud = () => { tone(90, 0, .2, 'triangle', .12); tone(60, .02, .25, 'sine', .1); };
  const dirOf = h => [Math.sin(h), Math.cos(h)];

  function enterCar(pc) {
    const T = CAR_TYPES[pc[4]];
    pc.hidden = true; for (const e of pc.edges || []) e.gap = true; P.refresh();
    const g = new THREE.Group(); g.rotation.order = 'YXZ';
    const body = new THREE.Mesh(T.m.body, new THREE.MeshLambertMaterial({ vertexColors: true, color: pc[3] })), det = new THREE.Mesh(T.m.det, carDetMat);
    body.castShadow = det.castShadow = true; g.add(body, det); scene.add(g);
    let h = Math.PI - pc[2], x = pc[0], y = pc[1];
    // pull out of the parking spot into the right-hand lane, facing the way the car was parked
    const nr = K.nearestRoad(x, y, [0]);
    if (nr && nr.d < nr.w / 2 + 6) {
      const l = Math.hypot(nr.ex, nr.ey) || 1; let ux = nr.ex / l, uy = nr.ey / l; const [fx, fy] = dirOf(h);
      if (ux * fx + uy * fy < 0) { ux = -ux; uy = -uy; }
      const hh = Math.atan2(ux, uy), r = T.m.W / 2 * .92;
      const clear = (cx, cy) => [-4, -2, 0, 2, 4, 6, 8, 10].every(o => { const q = { x: cx + ux * o, y: cy + uy * o }; collide(q, r + .15); K.pushOutOfVehicles(q, r + .15); return Math.hypot(q.x - cx - ux * o, q.y - cy - uy * o) < .01; });
      for (const off of [Math.min(nr.w / 4 + .3, 2.2), 1.6, 1.1, .6, 0, -.6, -1.2]) {
        const cx = nr.cx + uy * off, cy = nr.cy - ux * off; if (clear(cx, cy)) { x = cx; y = cy; h = hh; break; }
      }
    }
    car.on = { pc, g, T, h, v: 0, L: T.m.L, W: T.m.W, bump: 0, dist0: K.getDist() };
    pos.x = x; pos.y = y; player.visible = false;
    K.setDist(Math.max(11, T.m.L * 2.6)); K.setPitch(.3); K.setYaw(-h); K.setHeading(h); K.setSpeed(0);
    if (ride.voi) window.__voiKey();
    engineOn(); UI.sfx.tick(); act = null; hAct.style.display = 'none';
    hHud.style.display = 'block';
  }
  function exitCar() {
    const c = car.on; if (!c) return;
    if (Math.abs(c.v) > 4) { UI.toast('Stanna först (S bromsar)'); return; }
    const [fx, fy] = dirOf(c.h), side = c.W / 2 + .9;
    // leave the car where it stands: it becomes a parked car again, with fresh collision edges
    const pc = c.pc; pc[0] = pos.x; pc[1] = pos.y; pc[2] = Math.PI - c.h;
    pc.edges = K.addBox(pc[0], pc[1], pc[2], c.L / 2, c.W / 2); pc.hidden = false; P.refresh();
    scene.remove(c.g); c.g.children[0].material.dispose();
    const [ex, ey] = findFree(pos.x - fy * side, pos.y + fx * side, { sidewalk: false });
    pos.x = ex; pos.y = ey; player.visible = true;
    K.setDist(c.dist0); K.setPitch(.32); K.setHeading(c.h); K.setSpeed(0);
    car.on = null; engineOff(); hHud.style.display = 'none';
  }
  OW.exitCar = exitCar;
  // F: leave the car, or let the scooter and bike code have it, or get into a parked car
  const voiKey0 = window.__voiKey;
  window.__voiKey = () => {
    if (car.on) { exitCar(); return true; }
    if (OW.mode) return true;
    const r = voiKey0 ? voiKey0() : false; if (r) return true;
    if (inRun() || ride.on || ride.voi || ride.bus || ride.taxi || UI.isModal()) return false;
    const pc = nearCar(); if (!pc) return false;
    enterCar(pc); return true;
  };
  addEventListener('keydown', e => { if (e.code === 'KeyB' && car.on && !e.repeat) { hornOn(); K.scare && K.scare(); } });
  addEventListener('keyup', e => { if (e.code === 'KeyB') hornOff(); }); addEventListener('blur', hornOff);

  function driveStep(dt, mx, my, wantRun) {
    const c = car.on, vmax = wantRun ? 26 : 18;
    // throttle, brake, reverse
    if (my > .05) c.v = c.v < -.3 ? Math.min(0, c.v + 20 * dt) : Math.min(vmax * my, c.v + (c.v < vmax * .5 ? 9 : 5) * my * dt);
    else if (my < -.05) c.v = c.v > .3 ? Math.max(0, c.v - 20 * dt) : Math.max(-7, c.v - 6 * -my * dt);
    else c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), (2.2 + .02 * c.v * c.v) * dt);
    if (c.v > vmax) c.v = Math.max(vmax, c.v - 8 * dt);
    // steering: turn rate grows with speed at first, then eases off
    const sp = Math.abs(c.v), grip = (sp > .2 || Math.abs(my) > .05 ? .4 + .6 * Math.min(1, sp / 5) : 0) / (1 + sp / 20);
    c.h += mx * 2.3 * grip * Math.sign(c.v || 1) * dt;
    // move in small steps; the car is three circles along its length, pushed out of walls, trees and other cars
    const dist = c.v * dt, n = Math.max(1, Math.ceil(Math.abs(dist) / .25)), r = c.W / 2 * .92, offs = [-(c.L / 2 - r), 0, c.L / 2 - r];
    let hit = 0;
    for (let k = 0; k < n; k++) {
      const [fx, fy] = dirOf(c.h);
      const px0 = pos.x, py0 = pos.y; pos.x += fx * dist / n; pos.y += fy * dist / n;
      let bx = 0, by = 0, bl = 0;
      for (const o of offs) {
        const q = { x: pos.x + fx * o, y: pos.y + fy * o }, x0 = q.x, y0 = q.y;
        collide(q, r); if (!K.getLvl()) K.pushOutOfVehicles(q, r);
        const dx = q.x - x0, dy = q.y - y0, l = Math.hypot(dx, dy);
        if (l > bl) { bl = l; bx = dx; by = dy; }
      }
      if (bl > .005) {
        pos.x += bx; pos.y += by; hit = Math.max(hit, -(bx * fx + by * fy) / bl * Math.sign(c.v));
      }
      if (!K.tryStep(px0, py0, true)) hit = Math.max(hit, .5);
    }
    if (hit > .45 && sp > 3) { // head-on into something: a soft bounce
      if (sp > 7 && c.bump <= 0) { thud(); c.bump = .5; }
      c.v *= -.25;
    } else if (hit > .1) c.v *= Math.max(0, 1 - 2.5 * dt);
    if (c.bump > 0) c.bump -= dt;
    // the car body: heading plus a tilt that follows the slope
    const [fx, fy] = dirOf(c.h), hc = K.settle(), hf = K.LV.surf(pos.x + fx * c.L * .4, pos.y + fy * c.L * .4, hc + .3).z, hb = K.LV.surf(pos.x - fx * c.L * .4, pos.y - fy * c.L * .4, hc + .3).z;
    c.g.position.set(pos.x, (hf + hb) / 2, -pos.y); c.g.rotation.y = Math.PI - c.h; c.g.rotation.x = -Math.atan2(hf - hb, c.L * .8);
    // camera swings in behind
    let dy = -c.h - K.getYaw(); dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    if (c.v > -1) K.setYaw(K.getYaw() + dy * Math.min(1, dt * (1.6 + sp / 12)));
    K.setHeading(c.h); K.setSpeed(0);
    // engine
    if (engine.o) { const a = audio.ctx, t = a.currentTime; engine.o.frequency.setTargetAtTime(38 + sp * 4.2 + (my > .05 ? 12 : 0), t, .08); engine.g.gain.setTargetAtTime(audio.on ? .035 + Math.min(.04, sp / 600) : 0, t, .1); engine.f.frequency.setTargetAtTime(300 + sp * 25, t, .1); }
    hHud.innerHTML = `<b>${Math.round(sp * 3.6)} km/h</b><small>${c.v < -.3 ? 'Back · ' : ''}F kliv ur · B tuta · Shift gasa</small>`;
    return true;
  }
  // traffic queues behind you and pedestrians step aside
  window.__playerObs = (px, py) => {
    if (!car.on) return { x: px, y: py, len: 1, player: 1 };
    const [fx, fy] = dirOf(car.on.h); return { x: px, y: py, len: car.on.L, w: car.on.W, hx: fx, hy: fy, player: 1 };
  };
  actions.push(() => {
    if (car.on || OW.mode || ride.on || ride.voi || ride.carry.box) return null;
    const pc = nearCar(); if (!pc) return null;
    return { text: '🚗 Kör bilen (F)', go: () => enterCar(pc) };
  });
  // the run takes the car away
  OW.stopAll = () => { if (car.on) { car.on.v = 0; exitCar(); } if (OW.leave) OW.leave(); };

  // ================================================================= 2. cafés, bakeries and the supermarket: rooms you walk into
  // Each kind of shop is one open-topped room that floats far outside the map; walking in moves you there and
  // walking out through the door puts you back on the pavement. All cafés share a room, Wilmer gets its own.
  const FH = 40, ROOMS = {}, ROOM_AT = { cafe: [3200, 2000], wilmer: [3260, 2000], bakery: [3320, 2000], super: [3400, 2000] };
  const vmat = new THREE.MeshLambertMaterial({ vertexColors: true }), glowMat = new THREE.MeshBasicMaterial({ vertexColors: true }), glassMat = new THREE.MeshLambertMaterial({ color: 0xd8eef2, transparent: true, opacity: .32, depthWrite: false });
  const C = c => () => col(c);
  // the shops you can walk into: rooms built in 3D beforehand with their light baked in, fetched when you come near a door
  const WALK = {}, oldLooks = {}; let building = null;
  const raw = q => { const b = atob(q), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
  // what you see through the shop window: a picture taken from the doorstep as you walk in, so the street, the season and the hour are the real ones
  const OUTV = { uSt: { value: null }, uStOn: { value: 0 }, uStK: { value: new THREE.Color(1, 1, 1) }, uNi: { value: 0 } }, HZ0 = new THREE.Color(); let stRT = null;
  const SVT = Math.tan(38 * Math.PI / 180), SVA = 2.2;
  function streetView(m, d) {
    m.onBeforeCompile = s => { Object.assign(s.uniforms, OUTV); s.vertexShader = 'varying vec3 vPL, vCL;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvPL = position; vCL = cameraPosition - modelMatrix[3].xyz;');
      s.fragmentShader = `uniform sampler2D uSt; uniform float uStOn, uNi; uniform vec3 uStK; varying vec3 vPL, vCL;\n` + s.fragmentShader.replace('#include <opaque_fragment>', `
      outgoingLight *= mix(vec3(1.), vec3(.86, .74, .60), uNi);
      if (uStOn > .5 && vPL.z > ${(d / 2 + .12).toFixed(2)} && (vPL.y < .0 || vPL.z > ${(d / 2 + 3).toFixed(2)})) { vec3 dr = vPL - vCL; float t = (${(d / 2 + 14).toFixed(2)} - vCL.z) / max(dr.z, 1e-3); if (dr.y < 0.) t = min(t, vCL.y / -dr.y);
        vec3 q = vCL + dr * t - vec3(0., 1.6, ${(d / 2 - .4).toFixed(2)}); vec2 u = vec2(-q.x / ${(SVT * SVA).toFixed(4)}, q.y / ${SVT.toFixed(4)}) / max(q.z, .2); outgoingLight = texture2D(uSt, clamp(u * .5 + .5, .002, .998), .6).rgb * uStK; }
      #include <opaque_fragment>`); };
    m.customProgramCacheKey = () => 'walk' + d; return m;
  }
  function shootStreet(door) {
    const R = K.renderer, vis = K.player.visible; try {
      let ax = 0, ay = 0; const free = (x, y) => !K.inBuildingQ(x, y); for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, c = Math.cos(a), n = Math.sin(a); for (const r of [2, 4, 7, 11]) if (free(door.x + c * r, door.y + n * r)) { ax += c; ay += n; } else break; }
      if (Math.hypot(ax, ay) < 1) { ax = pos.x - door.x; ay = pos.y - door.y; } const L = Math.hypot(ax, ay) || 1; ax /= L; ay /= L; let x = door.x, y = door.y; for (let i = 0; i < 24 && !free(x, y); i++) { x += ax * .25; y += ay * .25; } x += ax * .7; y += ay * .7;
      if (!stRT) { stRT = new THREE.WebGLRenderTarget(1408, 640, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); OUTV.uSt.value = stRT.texture; }
      const c = new THREE.PerspectiveCamera(76, SVA, .15, 4000), h = K.hAt(x, y) + 1.6; c.position.set(x, h, -y); c.lookAt(x + ax, h, -(y + ay)); c.updateMatrixWorld(); K.player.visible = false; const old = R.getRenderTarget(); R.setRenderTarget(stRT); R.clear(); R.render(scene, c); R.setRenderTarget(old); OUTV.uStOn.value = 1; HZ0.copy(LOOK.U.hz.value); OUTV.uStK.value.setRGB(1, 1, 1);
    } catch (e) { console.warn('walk view', e); OUTV.uStOn.value = 0; } K.player.visible = vis;
  }
  const streetLight = () => { const a = LOOK.U.hz.value, k = (n, o) => Math.max(.12, Math.min(5, (n + .01) / (o + .01))); OUTV.uStK.value.setRGB(k(a.r, HZ0.r), k(a.g, HZ0.g), k(a.b, HZ0.b)); OUTV.uNi.value = LOOK.U.night.value; const W = OW.room && WALK[OW.room.kind]; if (W && W.glass) W.glass.material.opacity = .07 - .045 * LOOK.U.night.value; };
  function loadWalk(kind) {
    if (WALK[kind]) return WALK[kind].p; const W = WALK[kind] = { ready: false };
    W.p = (async () => {
      const [J, tex] = await Promise.all([fetch(`assets/walk/${kind}.json`).then(r => r.json()), new THREE.TextureLoader().loadAsync(`assets/walk/${kind}.jpg`)]);
      tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; const mat = streetView(new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }), J.d), g = new THREE.Group(), [ox, oy] = ROOM_AT[kind]; g.position.set(ox, FH + .1, -oy);
      for (const [nm, m] of Object.entries(J.meshes)) { if (!m || !m.p) continue; const P = new Int16Array(raw(m.p)), ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(P, v => v * .002), 3)); ge.setIndex(new THREE.BufferAttribute(new Uint32Array(raw(m.i)), 1));
        let mt = mat; if (nm === 'glass') { mt = new THREE.MeshBasicMaterial({ color: 0xdfeceb, transparent: true, opacity: .07, depthWrite: false, side: THREE.DoubleSide }); } else ge.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(raw(m.uv)), 2, true));
        const o = new THREE.Mesh(ge, mt); o.name = nm; if (nm === 'glass') o.renderOrder = 2; g.add(o); W[nm] = o; }
      g.visible = false; scene.add(g); W.g = g; W.ready = true; return W;
    })().catch(e => { console.warn('walk', kind, e); W.failed = true; return null; });
    return W.p;
  }
  const blobT = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(.5, 'rgba(0,0,0,.28)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const blob = () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(.95, .95).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blobT, transparent: true, depthWrite: false })); m.renderOrder = 1; m.visible = false; scene.add(m); return m; };
  const myBlob = blob();
  function showWalk(R, on) { // swap the simple room for the real one
    const W = WALK[R.kind]; if (!W || !W.ready) return false; W.g.visible = on; (oldLooks[R.kind] || []).forEach(o => o.visible = false); myBlob.visible = on;
    if (on && !R.blobs) R.blobs = R.npcs.map(n => { const b = blob(); b.visible = true; b.position.set(n.g.position.x, FH + .113, n.g.position.z); return b; }); return true;
  }
  function builder(ox, oy) {
    const parts = [], glow = [], glass = [];
    const B = {
      ox, oy, parts, glow, glass,
      box(x, y, w, d, h, z0, c, to = parts) { to.push([new THREE.BoxGeometry(w, h, d).translate(x, z0 + h / 2, -y), typeof c === 'function' ? c : C(c)]); },
      cyl(x, y, r0, r1, h, z0, c, seg = 14, to = parts) { to.push([new THREE.CylinderGeometry(r0, r1, h, seg).translate(x, z0 + h / 2, -y), C(c)]); },
      ball(x, y, z, r, c, sy = 1, to = parts) { to.push([new THREE.IcosahedronGeometry(r, 1).scale(1, sy, 1).translate(x, z, -y), C(c)]); },
      solid(x, y, w, d) { K.addBox(ox + x, oy + y, 0, d / 2, w / 2); },
      finish() {
        const g = new THREE.Group(); g.position.set(ox, FH, -oy);
        const m = new THREE.Mesh(K.merged(parts), vmat); m.castShadow = m.receiveShadow = true; g.add(m);
        if (glow.length) g.add(new THREE.Mesh(K.merged(glow), glowMat));
        if (glass.length) { const gm = new THREE.Mesh(K.merged(glass), glassMat); gm.renderOrder = 2; g.add(gm); }
        scene.add(g); if (building) (oldLooks[building] = oldLooks[building] || []).push(g); return g;
      },
    };
    return B;
  }
  // walls with a door in the middle of the south wall; the south wall is a low shop window so the camera can look in
  function shell(B, w, d, o) {
    const t = .2, H = 3.2;
    B.box(0, 0, 60, 60, .1, -.12, '#cfc6b4'); // the "table" the dollhouse stands on
    B.box(0, 0, w, d, .12, -.02, o.floor);
    if (o.floor2) for (let i = -w / 2 + .5; i < w / 2; i += 1) B.box(i, 0, .04, d, .005, .1, o.floor2);
    B.box(0, d / 2, w + t * 2, t, H, 0, o.wall); B.solid(0, d / 2, w + t * 2, t);
    for (const s of [-1, 1]) { B.box(s * w / 2, 0, t, d, H, 0, o.wall); B.solid(s * w / 2, 0, t, d); }
    const dw = 1.6, seg = (w - dw) / 2;
    for (const s of [-1, 1]) {
      const cx = s * (dw / 2 + seg / 2);
      B.box(cx, -d / 2, seg, t, .8, 0, o.trim || o.wall); B.box(cx, -d / 2, seg, .06, .06, 2.4, o.trim || '#3b3f44'); B.solid(cx, -d / 2, seg, t);
    }
    B.box(0, -d / 2 - .02, dw + .2, .05, .02, 0, '#8d8676'); // threshold
    if (o.skirting) { B.box(0, d / 2 - .12, w, .04, .12, 0, o.skirting); for (const s of [-1, 1]) B.box(s * (w / 2 - .12), 0, .04, d, .12, 0, o.skirting); }
    return { w, d, H };
  }
  const pendant = (B, x, y, c = '#ffd98f', z = .76) => { B.cyl(x, y, .045, .045, .09, z, '#f4f1ea', 8); B.ball(x, y, z + .13, .035, c, 1.6, B.glow); }; // a candle on the table
  const table = (B, x, y, r = .38, c = '#efe8da') => { B.cyl(x, y, r, r, .04, .72, c); B.cyl(x, y, .04, .04, .72, 0, '#2b2b2b', 6); B.cyl(x, y, .2, .22, .03, 0, '#2b2b2b', 10); B.solid(x, y, r * 1.4, r * 1.4); };
  const chair = (B, x, y, a, c = '#6b4a35') => { // a: direction the sitter faces (heading)
    const fx = Math.sin(a), fy = Math.cos(a);
    B.box(x, y, .42, .42, .05, .43, c); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) B.box(x + i * .17, y + j * .17, .04, .04, .43, 0, c);
    B.parts.push([new THREE.BoxGeometry(.42, .45, .05).translate(0, .7, -.19).rotateY(Math.PI - a).translate(x, 0, -y), C(c)]);
    return { x, y, a, sx: x - fx * .05, sy: y - fy * .05 };
  };
  const sofa = (B, x, y, w, a, c) => { // a = facing heading (0 north)
    const g = new THREE.Group(), parts = [];
    parts.push([new THREE.BoxGeometry(w, .42, .85).translate(0, .21, 0), C(c)], [new THREE.BoxGeometry(w, .5, .22).translate(0, .62, -.33), C(c)], [new THREE.BoxGeometry(.22, .28, .85).translate(-w / 2 + .11, .56, 0), C(c)], [new THREE.BoxGeometry(.22, .28, .85).translate(w / 2 - .11, .56, 0), C(c)]);
    for (let i = 0; i < Math.round(w / .8); i++) parts.push([new THREE.BoxGeometry(w / Math.round(w / .8) - .06, .12, .62).translate(-w / 2 + (i + .5) * w / Math.round(w / .8), .48, .06), () => col(c).multiplyScalar(1.08)]);
    for (const [gg, cf] of parts) B.parts.push([gg.rotateY(Math.PI - a).translate(x, 0, -y), cf]);
    const ax = Math.abs(Math.sin(a)) > .5; B.solid(x, y, ax ? .85 : w, ax ? w : .85);
    const fx = Math.sin(a), fy = Math.cos(a), seats = [];
    for (let i = 0; i < Math.max(1, Math.round(w / .8) - (w > 1.7 ? 1 : 0)); i++) { const o = (i - (Math.max(1, Math.round(w / .8) - (w > 1.7 ? 1 : 0)) - 1) / 2) * .75; seats.push({ x: x + fy * o + fx * .1, y: y - fx * o + fy * .1, sx: x + fy * o + fx * .02, sy: y - fx * o + fy * .02, a, h: .46 }); }
    return seats;
  };
  const plant = (B, x, y, s = 1) => { B.cyl(x, y, .2 * s, .15 * s, .4 * s, 0, '#b0653f', 10); for (let i = 0; i < 5; i++) B.ball(x + Math.cos(i * 1.3) * .14 * s, y + Math.sin(i * 1.3) * .14 * s, (.6 + (i % 3) * .2) * s, .22 * s, i % 2 ? '#4f7f45' : '#3f6d3a'); B.solid(x, y, .4 * s, .4 * s); };
  const lampStand = (B, x, y) => { B.cyl(x, y, .15, .18, .03, 0, '#2b2b2b', 10); B.cyl(x, y, .02, .02, 1.5, 0, '#2b2b2b', 5); B.cyl(x, y, .14, .24, .3, 1.45, '#efe2c0', 12); B.ball(x, y, 1.5, .09, '#fff0c4', 1, B.glow); };
  const rug = (B, x, y, w, d, c1, c2) => { B.box(x, y, w, d, .015, .1, c1); B.box(x, y, w - .3, d - .3, .016, .1, c2); B.box(x, y, w - .7, d - .7, .017, .1, c1); };
  const cakeCase = (B, x, y, w, items) => { // counter-top glass case with cakes
    B.box(x, y, w, .6, .05, 1.05, '#d9d2c4'); B.box(x, y, w, .6, .4, 1.1, '#ffffff', B.glass);
    items.forEach((c, i) => { const cx = x - w / 2 + (i + .5) * w / items.length; B.cyl(cx, y, .14, .14, .1, 1.12, c, 12); B.cyl(cx, y, .15, .15, .02, 1.11, '#ffffff', 12); });
  };
  const counter = (B, x, y, w, c, top = '#3a3634') => { B.box(x, y, w, .7, 1.0, 0, c); B.box(x, y, w + .1, .8, .05, 1.0, top); B.solid(x, y, w, .7); };
  const espresso = (B, x, y) => { B.box(x, y, .7, .45, .45, 1.05, '#c9ccd0'); B.box(x, y + .05, .66, .3, .12, 1.5, '#2b2f33'); B.cyl(x - .15, y - .2, .04, .04, .08, 1.18, '#2b2f33', 6); B.cyl(x + .15, y - .2, .04, .04, .08, 1.18, '#2b2f33', 6); };
  const board = (x, y, w, h, z, lines, bg = '#2d332f', fg = '#f3efe4', rot = 0) => {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = Math.round(512 * h / w); const g = cv.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = fg; g.textBaseline = 'top';
    const lh = cv.height / (lines.length + 1);
    lines.forEach((l, i) => { g.font = `${i === 0 ? 600 : 400} ${Math.round(lh * (i === 0 ? .72 : .5))}px Fredoka, sans-serif`; if (Array.isArray(l)) { g.textAlign = 'left'; g.fillText(l[0], 28, lh * (i + .4)); g.textAlign = 'right'; g.fillText(l[1], cv.width - 28, lh * (i + .4)); } else { g.textAlign = 'center'; g.fillText(l, cv.width / 2, lh * (i + .3)); } });
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t })); m.position.set(x, z, -y); m.rotation.y = rot; return m;
  };
  const npc = (look, x, y, a, o = {}) => { const av = K.buildAvatar(look); av.g.position.set(x, FH, -y); av.g.rotation.y = Math.PI - a; scene.add(av.g); av.o = o; return av; };

  // ---- the shops
  const MENU_CAFE = [['☕ Bryggkaffe', 32, 'cup'], ['🥛 Caffe latte', 45, 'cup'], ['☕ Cappuccino', 42, 'cup'], ['🫖 Te', 30, 'cup'], ['🥐 Kanelbulle', 35], ['🍫 Kärleksmums', 42], ['🍪 Chokladboll', 25]];
  const MENU_WILMER = [['☕ Bryggkaffe', 35, 'cup'], ['🥛 Caffe latte', 48, 'cup'], ['☕ Flat white', 46, 'cup'], ['🍫 Kärleksmums', 45], ['🥐 Cannoli', 45], ['🥐 Kanelbulle', 38], ['🥪 Focaccia med mozzarella', 79]];
  const MENU_BAKERY = () => [['🍞 Surdegsbröd', 65], ['🥐 Kanelbulle', 35], ['🥐 Kardemummabulle', 37], ['🎂 Prinsesstårtbit', 52], ['🥖 Baguette', 39], ...(K.getSeason() === 'vinter' ? [['🌟 Lussekatt', 28]] : []), ...(K.getSeason() === 'var' ? [['🧁 Semla', 52]] : [])];
  const SHELVES = { '🍎 Frukt & grönt': [['Äpplen', 25], ['Bananer', 22], ['Gurka', 15], ['Tomater', 29]], '🥛 Mejeri': [['Mjölk', 18], ['Havredryck', 24], ['Ost', 79], ['Yoghurt', 26]], '🍝 Skafferi': [['Pasta', 19], ['Tacokit', 49], ['Kaffe', 59], ['Krossade tomater', 14]], '🍬 Godis & chips': [['Lösgodis', 39], ['Chips', 29], ['Choklad', 22]], '🥤 Dryck': [['Läsk', 19], ['Mineralvatten', 15], ['Juice', 32]], '🥖 Bröd': [['Rågbröd', 34], ['Knäckebröd', 28], ['Frallor', 30]] };

  function buildCafe(kind) {
    const W = kind === 'wilmer', [ox, oy] = ROOM_AT[kind], B = builder(ox, oy);
    const w = W ? 11 : 9, d = W ? 8 : 7;
    const R = shell(B, w, d, W ? { floor: '#8a5d3b', floor2: '#7a5034', wall: '#41594b', trim: '#2f3d35', skirting: '#2a352e' } : { floor: '#c9b08c', floor2: '#bfa47e', wall: '#efe7d8', trim: '#3b3f44', skirting: '#cbbfa8' });
    const spots = [], seats = [], extra = [];
    // counter along the north wall, cakes, the espresso machine and a menu board
    counter(B, -w / 2 + 2.6, d / 2 - 1.3, 4.2, W ? '#6e4a33' : '#d8cdb8', W ? '#2b2522' : '#3a3634');
    cakeCase(B, -w / 2 + 1.8, d / 2 - 1.3, 2.0, W ? ['#5a3324', '#f2e3c4', '#d9a066', '#5a3324'] : ['#5a3324', '#f7d6de', '#e6c27a', '#8bc28a']);
    espresso(B, -w / 2 + 3.6, d / 2 - 1.25);
    B.box(-w / 2 + 2.6, d / 2 - .25, 3.6, .3, .04, 1.45, W ? '#5b3f2c' : '#b79d7c'); // back shelf with cups
    for (let i = 0; i < 9; i++) B.cyl(-w / 2 + 1.0 + i * .4, d / 2 - .25, .05, .045, .1, 1.49, i % 3 ? '#f4f1ea' : '#9fc2c9', 8);
    const menu = W ? MENU_WILMER : MENU_CAFE;
    const g = B.finish();
    g.add(board(-w / 2 + 2.6, d / 2 - .12, 2.6, 1.0, 2.25, [W ? 'Wilmer' : 'Kafé', ...menu.slice(0, 5).map(m => [m[0].replace(/^\S+\s/, ''), m[1] + ' kr'])], W ? '#1f2a24' : '#2d332f'));
    const baristaLook = W ? { avatar: 'Female_Adult_09', fem: true, hair: 3, hairColour: '#5a3a26', top: '#2f3d35', trousers: '#2b2f36', shoes: '#3a3634', skin: '#e8b58e' } : { avatar: 'Male_Adult_05', fem: false, hair: 1, hairColour: '#2b2522', top: '#8a6a4e', trousers: '#2b2f36', shoes: '#3a3634', skin: '#c98f68' };
    extra.push(npc(baristaLook, ox - w / 2 + 2.6, oy + d / 2 - .65, Math.PI));
    spots.push({ x: -w / 2 + 2.6, y: d / 2 - 2.1, r: 1.6, text: '☕ Beställ (Space)', go: () => order(menu, W ? 'Wilmer' : 'kaféet') });
    const B2 = builder(ox, oy); // furniture in a second pass so the room above stays one mesh per material
    if (W) {
      // Wilmer: a living room. Two sofas round a rug, armchairs, a gallery wall, floor lamps and plants
      rug(B2, 1.8, -.6, 3.6, 2.6, '#a8573f', '#d9b27c');
      seats.push(...sofa(B2, 1.8, .9, 2.4, Math.PI, '#d8c7a6'), ...sofa(B2, 1.8, -2.2, 2.4, 0, '#5d7f74'));
      seats.push(...sofa(B2, w / 2 - .6, -.6, 1.0, -Math.PI / 2, '#b76e4f'));
      B2.box(1.8, -.65, 1.2, .7, .38, 0, '#6e4a33'); B2.solid(1.8, -.65, 1.2, .7); // coffee table
      B2.cyl(1.6, -.6, .05, .04, .1, .38, '#f4f1ea', 8); B2.cyl(2.0, -.7, .05, .04, .1, .38, '#f4f1ea', 8);
      lampStand(B2, w / 2 - .5, d / 2 - .5); lampStand(B2, -.6, -.2); plant(B2, w / 2 - .5, -d / 2 + .6, 1.3); plant(B2, -w / 2 + .5, -d / 2 + .6, 1.1); plant(B2, .4, d / 2 - .5, .9);
      const art = ['#c8553d', '#e3a63b', '#3d5a80', '#8bb174', '#f2e8d5', '#6d597a', '#d98c9e'];
      for (let i = 0; i < 7; i++) { const fw = .45 + (i % 3) * .2, fh = .55 + ((i * 2) % 3) * .15, fx = .5 + (i % 4) * 1.15 + (i > 3 ? .5 : 0), fz = 1.4 + (i > 3 ? .85 : 0); B2.box(fx, d / 2 - .12, fw + .08, .04, fh + .08, fz, '#2a2522'); B2.box(fx, d / 2 - .14, fw, .04, fh, fz + .04, art[i]); }
      B2.box(-w / 2 + .3, 0, .4, 2.4, 2.0, 0, '#5b3f2c'); B2.solid(-w / 2 + .3, 0, .4, 2.4); // bookshelf
      for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) B2.box(-w / 2 + .45, -1.05 + i * .25 + (r % 2) * .05, .18, .16 + (i % 3) * .03, .3, .15 + r * .5, art[(i + r) % 7]);
      for (const [tx, ty] of [[-2.2, -1.8], [-1.1, -.4]]) { table(B2, tx, ty, .34, '#6e4a33'); seats.push(chair(B2, tx, ty - .65, 0, '#2f3d35'), chair(B2, tx, ty + .65, Math.PI, '#2f3d35')); }
      for (const [x, y] of [[-2.2, -1.8], [-1.1, -.4]]) pendant(B2, x, y); pendant(B2, 2.15, -.75, '#ffd98f', .38);
    } else {
      for (const [tx, ty] of [[1.5, 1.4], [2.9, -.6], [.2, -1.6], [-2.4, -1.6]]) { table(B2, tx, ty); seats.push(chair(B2, tx - .65, ty, Math.PI / 2), chair(B2, tx + .65, ty, -Math.PI / 2)); pendant(B2, tx, ty); }
      B2.box(w / 2 - .35, .5, .4, 3, .45, 0, '#8a6a4e'); B2.solid(w / 2 - .35, .5, .4, 3); // window bench
      for (let i = 0; i < 3; i++) seats.push({ x: w / 2 - .45, y: -.4 + i * .9, a: -Math.PI / 2, h: .45 });
      plant(B2, -w / 2 + .5, -d / 2 + .6); plant(B2, w / 2 - .5, d / 2 - .5, 1.2);
    }
    B2.finish();
    // two guests who are already sitting
    const guests = [{ avatar: W ? 'Female_Adult_15' : 'Female_Adult_04', fem: true, hair: 2, hairColour: '#c9a066', top: '#d98c9e', trousers: '#2b2f36', shoes: '#f4f4f2', skin: '#f3c7a2' }, { avatar: W ? 'Male_Adult_10' : 'Male_Adult_07', fem: false, hair: 0, hairColour: '#3b2a20', top: '#3d5a80', trousers: '#c9ab80', shoes: '#3a3634', skin: '#a8714a' }];
    const taken = [seats[seats.length - 2], seats[1]];
    taken.forEach((st, i) => { if (!st) return; st.busy = true; extra.push(npc(guests[i], ox + st.x, oy + st.y, st.a, { sit: true, sitY: st.h || .45 })); });
    return { kind, name: W ? 'Wilmer Kaffebar' : 'Kafé', ox, oy, w, d, spots, seats, npcs: extra };
  }
  function buildBakery() {
    const [ox, oy] = ROOM_AT.bakery, B = builder(ox, oy), w = 8, d = 6;
    shell(B, w, d, { floor: '#d9cfc0', floor2: '#cfc4b2', wall: '#f3e9d6', trim: '#6b4a35', skirting: '#c9b893' });
    counter(B, 0, d / 2 - 1.6, 5, '#b0855c', '#efe5d2');
    cakeCase(B, -1.2, d / 2 - 1.6, 2.2, ['#d9a066', '#f7d6de', '#e6c27a', '#5a3324', '#f2e3c4']);
    // bread shelves on the back wall
    for (let r = 0; r < 4; r++) { B.box(0, d / 2 - .3, 6, .5, .04, .5 + r * .45, '#8a6240'); for (let i = 0; i < 10; i++) B.ball(-2.7 + i * .6, d / 2 - .3, .62 + r * .45, .2, r % 2 ? '#c88a4a' : '#a86a35', .6); }
    B.box(w / 2 - .6, -1, .9, 1.6, .8, 0, '#b0855c'); B.solid(w / 2 - .6, -1, .9, 1.6); // a table of baskets
    for (let i = 0; i < 6; i++) B.ball(w / 2 - .6 + ((i % 2) - .5) * .4, -1.6 + Math.floor(i / 2) * .55, .9, .17, '#d9a066', .7);
    plant(B, -w / 2 + .5, -d / 2 + .6);
    const g = B.finish();
    const menu = MENU_BAKERY();
    g.add(board(1.8, d / 2 - .08, 2.2, .9, 2.4, ['Bageri', ...menu.slice(0, 4).map(m => [m[0].replace(/^\S+\s/, ''), m[1] + ' kr'])], '#6b4a35'));
    const npcs = [npc({ avatar: 'Female_Adult_13', fem: true, hair: 4, hairColour: '#c9a066', top: '#f4f1ea', trousers: '#2b2f36', shoes: '#f4f4f2', skin: '#f0b088' }, ox + .8, oy + d / 2 - .95, Math.PI)];
    return { kind: 'bakery', name: 'Bageriet', ox, oy, w, d, npcs, seats: [], spots: [{ x: .4, y: d / 2 - 2.4, r: 1.6, text: '🥐 Handla (Space)', go: () => order(MENU_BAKERY(), 'bageriet') }] };
  }
  function buildSuper() {
    const [ox, oy] = ROOM_AT.super, B = builder(ox, oy), w = 16, d = 12;
    shell(B, w, d, { floor: '#e4e1da', wall: '#f1efe9', trim: '#c8102e', skirting: '#c8102e' });
    B.box(0, d / 2 - .1, w, .06, .5, 2.6, '#c8102e'); // red band along the back wall
    const spots = [], prod = ['#e63946', '#f1c40f', '#2a9d8f', '#3d5a80', '#f4a261', '#8bc28a', '#ffffff', '#6d597a'];
    const shelf = (x, y, len, name) => {
      B.box(x, y, .9, len, 1.7, 0, '#d9dde1'); B.solid(x, y - .12, .9, len + .28);
      for (let r = 0; r < 4; r++) for (let i = 0; i < Math.floor(len / .3); i++) for (const s of [-1, 1]) B.box(x + s * .5, y - len / 2 + .15 + i * .3, .12, .22, .22 + (i % 2) * .06, .15 + r * .42, prod[(i * 3 + r + (s > 0 ? 2 : 0)) % prod.length]);
      for (let r = 0; r < 4; r++) B.box(x, y, 1.02, len, .03, .12 + r * .42, '#b9bec4');
      for (const s of [-1, 1]) spots.push({ x: x + s * .95, y, r: 1.3, len, text: `🧺 ${name} (Space)`, go: () => pick(name) });
    };
    const names = Object.keys(SHELVES);
    shelf(-3, 1.2, 5, names[2]); shelf(0, 1.2, 5, names[3]); shelf(3, 1.2, 5, names[5]);
    // fridges along the east wall, fruit stand at the front
    B.box(w / 2 - .45, 1, .8, 8, 2, 0, '#bfd6de'); B.solid(w / 2 - .45, 1, .8, 8);
    for (let i = 0; i < 14; i++) for (let r = 0; r < 3; r++) B.box(w / 2 - .92, -2.6 + i * .52, .12, .3, .25, .25 + r * .55, prod[(i + r * 2) % prod.length]);
    spots.push({ x: w / 2 - 1.3, y: 1, r: 1.5, len: 8, text: `🧺 ${names[1]} (Space)`, go: () => pick(names[1]) });
    B.box(-w / 2 + 2.2, -2.6, 2.4, 1.2, .8, 0, '#9b6b43'); B.solid(-w / 2 + 2.2, -2.6, 2.4, 1.2);
    for (let i = 0; i < 18; i++) B.ball(-w / 2 + 1.25 + (i % 6) * .38, -3.0 + Math.floor(i / 6) * .4, .9, .14, ['#e63946', '#f1c40f', '#7cb342', '#f4a261'][Math.floor(i / 6) % 4]);
    spots.push({ x: -w / 2 + 2.2, y: -1.6, r: 1.4, text: `🧺 ${names[0]} (Space)`, go: () => pick(names[0]) });
    spots.push({ x: -w / 2 + 1, y: 2.5, r: 1.4, text: `🧺 ${names[4]} (Space)`, go: () => pick(names[4]) });
    B.box(-w / 2 + .45, 2.5, .8, 4, 1.8, 0, '#d9dde1'); B.solid(-w / 2 + .45, 2.5, .8, 4);
    for (let i = 0; i < 12; i++) for (let r = 0; r < 3; r++) B.cyl(-w / 2 + .92, .7 + i * .3, .07, .07, .28, .2 + r * .55, prod[(i + r) % prod.length], 8);
    // checkouts by the door
    for (const x of [2.2, 4.6]) { B.box(x, -d / 2 + 2, .8, 2.6, .85, 0, '#3a3f44'); B.box(x, -d / 2 + 2, .9, 2.7, .04, .85, '#c9ccd0'); B.solid(x, -d / 2 + 2.18, .8, 2.96); }
    spots.push({ x: 1.4, y: -d / 2 + 2, r: 1.3, text: '💳 Betala (Space)', go: () => checkout() });
    const g = B.finish();
    g.add(board(0, d / 2 - .08, 4, .9, 2.85, ['Kungsholmens livs'], '#c8102e', '#ffffff'));
    const npcs = [npc({ avatar: 'Female_Adult_05', fem: true, hair: 3, hairColour: '#2b2522', top: '#c8102e', trousers: '#2b2f36', shoes: '#3a3634', skin: '#c98f68' }, ox + 3.4, oy - d / 2 + 2.4, -Math.PI / 2)];
    return { kind: 'super', name: 'Kungsholmens livs', ox, oy, w, d, npcs, seats: [], spots };
  }
  const roomOf = kind => { if (ROOMS[kind]) return ROOMS[kind]; building = kind; ROOMS[kind] = kind === 'bakery' ? buildBakery() : kind === 'super' ? buildSuper() : buildCafe(kind); building = null; return ROOMS[kind]; };

  // buying things
  function order(menu, where) {
    UI.openModal({ title: where === 'Wilmer' ? 'Wilmer Kaffebar' : where === 'bageriet' ? 'Bageriet' : 'Beställ', text: `Du har ${save.money} kr.`, opts: [
      ...menu.map(([label, price, kind]) => ({ label, sub: `${price} kr`, disabled: price > save.money, pick: () => {
        UI.closeModal(); if (!OW.spend(price)) return;
        if (kind === 'cup') { ride.carry.cup = true; UI.toast(`${label.split(' ')[0]} Varsågod! Sätt dig gärna en stund.`); }
        else UI.toast(`${label.split(' ')[0]} Mums!`);
        OW.ate = (OW.ate || 0) + 1;
      } })),
      { label: '↩️ Nej tack', pick: () => UI.closeModal() }] });
  }
  const basket = [];
  function pick(shelfName) {
    const items = SHELVES[shelfName];
    UI.openModal({ title: shelfName, text: basket.length ? `I korgen: ${basket.map(b => b[0]).join(', ')}` : 'Korgen är tom.', opts: [
      ...items.map(([n, p]) => ({ label: n, sub: `${p} kr`, pick: () => { basket.push([n, p]); UI.closeModal(); UI.toast(`🧺 ${n} i korgen`); UI.sfx.tick(); } })),
      { label: '↩️ Klar', pick: () => UI.closeModal() }] });
  }
  function checkout() {
    if (!basket.length) { UI.toast('Korgen är tom. Plocka något från hyllorna först.'); return; }
    const sum = basket.reduce((a, b) => a + b[1], 0);
    UI.openModal({ title: 'Kassan', text: `${basket.map(b => `${b[0]} ${b[1]} kr`).join('<br>')}<br><b>Totalt ${sum} kr</b> · du har ${save.money} kr`, opts: [
      { label: '💳 Betala', sub: `${sum} kr`, disabled: sum > save.money, pick: () => { UI.closeModal(); if (OW.spend(sum, 'Kungsholmens livs')) { basket.length = 0; ride.carry.bag = true; UI.toast('Kvitto? Nej tack. Kassen är din.'); } } },
      { label: '🗑️ Lägg tillbaka allt', pick: () => { basket.length = 0; UI.closeModal(); } },
      { label: '↩️ Handla mer', pick: () => UI.closeModal() }] });
  }

  // going in and out
  const ENTER = [[/^amenity:cafe$/, 'cafe', '☕'], [/^shop:bakery$/, 'bakery', '🥐'], [/^shop:(supermarket|convenience)$/, 'super', '🛒']];
  const doors = []; for (const q of K.D.signsAll || []) for (const [re, kind, icon] of ENTER) if (re.test(q[3] || '')) doors.push({ x: q[0], y: q[1], name: q[2] || 'Butiken', kind: /wilmer/i.test(q[2] || '') ? 'wilmer' : kind, icon });
  OW.doors = doors;
  const nearDoor = () => { let b = null, bd = 9; for (const d of doors) { const e = Math.hypot(d.x - pos.x, d.y - pos.y); if (e < bd) { bd = e; b = d; } } return b; };
  const hideMap = on => { for (const id of ['mini', 'sign']) { const e = document.getElementById(id); if (e) e.style.visibility = on ? 'hidden' : ''; } };
  let entering = false;
  function enterRoom(door) {
    if (entering) return; const W = WALK[door.kind]; if (!W || (!W.ready && !W.failed)) { entering = true; Promise.race([loadWalk(door.kind), new Promise(r => setTimeout(r, 6000))]).then(() => { entering = false; if (!OW.mode) goIn(door); }); return; }
    goIn(door);
  }
  function goIn(door) {
    const R = roomOf(door.kind); if (door.x !== undefined) shootStreet(door); else OUTV.uStOn.value = 0; OW.room = R; let real = showWalk(R, true); const W = WALK[door.kind];
    const okP = Number.isFinite(pos.x) && K.pip(K.shore, pos.x, pos.y), bp = okP ? [pos.x, pos.y] : findFree(door.x || 0, door.y || 0); // the spot on the pavement you come back to
    const back = { x: bp[0], y: bp[1], yaw: K.getYaw(), dist: K.getDist() };
    pos.x = R.ox; pos.y = R.oy - R.d / 2 + 1; window.__indoor = true; window.__k.setTime(K.clock.t); K.setHeading(0); K.setYaw(0); K.setPitch(real ? .16 : .78); K.setDist(real ? 3.4 : Math.max(9, R.w * .85)); K.snap();
    hideMap(true); UI.toast(`${door.icon} ${door.kind === 'wilmer' ? 'Välkommen till Wilmer!' : door.name}`);
    const R0 = R; let camWant = 3.4, camSet = K.getDist();
    OW.mode = {
      kind: 'room', R,
      ground: () => FH + .1,
      step: (dt, mx, my) => {
        if (!real && W && W.ready) { real = showWalk(R, true); K.setPitch(.16); K.setDist(3.4); }
        if (real) { streetLight(); const cp = K.camera.position, inside = -cp.z > R.oy - R.d / 2 + .15; if (W.front) W.front.visible = inside; if (W.glass) W.glass.visible = inside; if (W.ceiling) W.ceiling.visible = cp.y < FH + 3.1; { // the camera stays in the room: closer to you when there is a wall or a shelf behind
            if (Math.abs(K.getDist() - camSet) > .01) camWant = Math.max(1.6, Math.min(4.6, K.getDist())); const yw = K.getYaw(), cs = Math.cos(K.getPitch ? K.getPitch() : .2), vx = Math.sin(yw) * cs, vy = -Math.cos(yw) * cs, lx = pos.x - R.ox, ly = pos.y - R.oy; let m = camWant;
            if (vx > .01) m = Math.min(m, (R.w / 2 - .4 - lx) / vx); if (vx < -.01) m = Math.min(m, (-R.w / 2 + .4 - lx) / vx); if (vy > .01) m = Math.min(m, (R.d / 2 - .8 - ly) / vy); if (vy < -.01) m = Math.min(m, Math.max((-R.d / 2 + .3 - ly) / vy, ly < -R.d / 2 + 2.2 ? 3.4 : 0)); camSet = Math.max(1.15, m); K.setDist(camSet); } if (K.getPitch) K.setPitch(Math.min(.42, K.getPitch())); myBlob.position.set(pos.x, FH + .113, -pos.y); }
        if (sit) { if (Math.hypot(mx, my) > .4) standUp(); else { pos.x = R.ox + (sit.sx ?? sit.x); pos.y = R.oy + (sit.sy ?? sit.y); K.setHeading(sit.a); return true; } }
        if (!Number.isFinite(pos.x + pos.y)) { pos.x = R.ox; pos.y = R.oy - R.d / 2 + 1; }
        pos.x = Math.max(R.ox - R.w / 2 + .3, Math.min(R.ox + R.w / 2 - .3, pos.x)); pos.y = Math.min(R.oy + R.d / 2 - .3, pos.y);
        if (pos.y < R.oy - R.d / 2 - .1) { if (Math.abs(pos.x - R.ox) < 1.3) { leave(); return true; } pos.y = R.oy - R.d / 2 + .1; } // out through the door
        return false;
      },
      leave: () => {
        if (sit) standUp(); if (real) showWalk(R, false); window.__indoor = false; window.__k.setTime(K.clock.t); OW.mode = null; OW.room = null; hideMap(false);
        if (basket.length) { basket.length = 0; UI.toast('Du ställde tillbaka korgen'); }
        pos.x = back.x; pos.y = back.y; K.resetLvl(); K.setYaw(back.yaw); K.setPitch(.32); K.setDist(back.dist); K.snap();
      },
    };
    void R0;
  }
  let sit = null;
  const standUp = () => { if (!sit) return; window.__owSit = false; sit.busy = false; const R = OW.room; pos.x = R.ox + sit.x + Math.sin(sit.a) * .7; pos.y = R.oy + sit.y + Math.cos(sit.a) * .7; sit = null; };
  const sitDown = st => { sit = st; st.busy = true; window.__owSit = true; K.setSpeed(0); if (ride.carry.cup) setTimeout(() => { if (sit === st) UI.toast('☕ Mysigt. Här kan man sitta länge.'); }, 4000); };
  function leave() { if (OW.mode && OW.mode.leave) OW.mode.leave(); }
  OW.leave = leave; OW.dbgActs = () => actions.map(f => { try { const a = f(); return a ? a.text : null; } catch (e) { return 'ERR ' + e.message; } });
  actions.push(() => { // inside: counter, shelves, seats, the door
    if (!OW.mode || OW.mode.kind !== 'room') return null;
    const R = OW.room, lx = pos.x - R.ox, ly = pos.y - R.oy;
    if (sit) return { text: '🪑 Res dig (Space)', go: standUp };
    for (const s of R.spots) { const dx = Math.abs(lx - s.x), dy = Math.abs(ly - s.y); if (s.len ? dx < s.r && dy < s.len / 2 + .3 : Math.hypot(lx - s.x, ly - s.y) < s.r) return s; }
    let best = null, bd = 1.3; for (const st of R.seats) { if (st.busy) continue; const e = Math.hypot(lx - st.x, ly - st.y); if (e < bd) { bd = e; best = st; } }
    if (best) return { text: '🪑 Sätt dig (Space)', go: () => sitDown(best) };
    if (ly < -R.d / 2 + 1.4 && Math.abs(lx) < 1.5) return { text: '🚪 Gå ut (Space)', go: leave };
    return null;
  });
  actions.push(() => { // outside: a café, bakery or shop door close by
    if (OW.mode || car.on || ride.on || ride.voi) return null;
    const d = nearDoor(); if (!d) return null; loadWalk(d.kind);
    return { text: `${d.icon} Gå in på ${d.name} (Space)`, go: () => enterRoom(d) };
  });
  // the people inside move a little
  OW.tickers.push(dt => { if (!OW.room) return; for (const a of OW.room.npcs) K.poseAvatar(a.parts, { dt, speed: 0, sit: a.o.sit, sitY: a.o.sitY, idleT: performance.now() / 1000 }); });
  OW.enterRoom = enterRoom; OW.roomOf = roomOf;
  const ready = {}; // everything a room needs, fetched, built and sent to the graphics card before you open the door
  const prepare = async kind => { if (ready[kind]) return; ready[kind] = 1; const W = await loadWalk(kind); await new Promise(r => setTimeout(r, 60)); const R = roomOf(kind); if (!W) return; (oldLooks[kind] || []).forEach(o => o.visible = false); try { K.renderer.initTexture(W.g.children.find(o => o.material.map).material.map); await new Promise(r => setTimeout(r, 60)); W.g.visible = true; await K.renderer.compileAsync(W.g, K.camera, scene); } catch (e) { console.warn('prepare', e); } if (!(OW.room === R)) W.g.visible = false; };
  let prepT = 2.5; const queue = ['cafe', 'bakery', 'wilmer', 'super'];
  OW.tickers.push(dt => { if ((prepT -= dt) > 0 || !queue.length || inRun() && prepT > -30) return; prepT = 2.5; const d = nearDoor(), i = d && queue.includes(d.kind) ? queue.indexOf(d.kind) : 0; prepare(queue.splice(i, 1)[0]); });

  // ================================================================= 3. photo mode, viewpoints and postcards to collect
  const css2 = document.createElement('style');
  css2.textContent = `
  body.owphoto .chip, body.owphoto #mini, body.owphoto .rh, body.owphoto #osm, body.owphoto #stick{visibility:hidden!important}
  #owphoto{position:fixed;z-index:9;left:50%;transform:translateX(-50%);bottom:max(14px,env(safe-area-inset-bottom));display:none;font:500 13px Fredoka,sans-serif;color:#fbf6ea;background:rgba(31,42,51,.55);padding:7px 14px;border-radius:20px;pointer-events:none;white-space:nowrap}
  body.owphoto #owphoto{display:block}
  #owflash{position:fixed;inset:0;z-index:10;background:#fff;opacity:0;pointer-events:none;transition:opacity .35s}
  #owalbum{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin:6px 0 10px}
  #owalbum div{aspect-ratio:3/2;border-radius:6px;background:#e9e1cf;font:500 11px Fredoka,sans-serif;display:flex;align-items:center;justify-content:center;text-align:center;padding:3px;color:#7a848c}
  #owalbum div.got{background:#fbf6ea;color:#1f2a33;box-shadow:inset 0 0 0 2px #e3a63b}`;
  document.head.appendChild(css2);
  const hPhoto = el('div', 'owphoto'), flash = el('div', 'owflash');
  const FILTERS = [['Naturlig', 'none'], ['Gyllene timmen', 'sepia(.28) saturate(1.35) hue-rotate(-8deg) brightness(1.05)'], ['Svartvitt', 'grayscale(1) contrast(1.15)'], ['Vykort', 'saturate(1.45) contrast(1.08)'], ['Gammalt foto', 'sepia(.75) contrast(.95) brightness(1.05)']];
  const photo = OW.photo = { on: false, f: 0, hideMe: false };
  const canvas = K.renderer.domElement;
  const photoBar = () => { hPhoto.textContent = `📸 ${FILTERS[photo.f][0]} · Space ta bild · 1-5 filter · H ${photo.hideMe ? 'visa' : 'göm'} dig · mus/QE vrid · scroll zoom · P avsluta`; };
  function setPhoto(on) {
    if (on && (inRun() || UI.isModal())) return;
    photo.on = on; document.body.classList.toggle('owphoto', on);
    canvas.style.filter = on ? FILTERS[photo.f][1] : '';
    if (!on && photo.hideMe) { photo.hideMe = false; if (!car.on) player.visible = true; }
    if (on) photoBar();
  }
  OW.setPhoto = setPhoto;
  const VIEWS = (K.D.places || []).filter(p => K.pip(K.shore, p[1], p[2]));
  function snap() {
    K.renderer.render(scene, camera);
    const c2 = document.createElement('canvas'); c2.width = canvas.width; c2.height = canvas.height; const g = c2.getContext('2d');
    g.filter = FILTERS[photo.f][1]; g.drawImage(canvas, 0, 0);
    // a small caption in the corner, like a postcard
    g.filter = 'none'; const fs = Math.round(c2.height / 34); g.font = `600 ${fs}px Fredoka, sans-serif`; g.fillStyle = 'rgba(251,246,234,.9)'; g.textAlign = 'right';
    const vp = VIEWS.reduce((b, p) => { const d = Math.hypot(p[1] - pos.x, p[2] - pos.y); return d < b[1] ? [p, d] : b; }, [null, 90])[0];
    g.fillText(`${vp ? vp[0] : (document.getElementById('street') || {}).textContent || 'Kungsholmen'} · ${new Date().toLocaleDateString('sv-SE')}`, c2.width - fs, c2.height - fs);
    c2.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); const t = new Date(); a.download = `kungsholmen-${t.toISOString().slice(0, 16).replace(/[:T]/g, '')}.png`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); }, 'image/png');
    flash.style.transition = 'none'; flash.style.opacity = .85; requestAnimationFrame(() => { flash.style.transition = 'opacity .45s'; flash.style.opacity = 0; });
    tone(2200, 0, .05, 'square', .04); tone(900, .05, .08, 'square', .03);
    if (vp && !save.views.includes(vp[0])) { save.views.push(vp[0]); persist(); setTimeout(() => UI.toast(`🖼️ Ny vy: ${vp[0]} (${save.views.length}/${VIEWS.length})`), 300); OW.earn(15); }
  }
  addEventListener('keydown', e => {
    if (UI.isModal() || !K.isPlaying()) return;
    if (e.code === 'KeyP' && !e.repeat) { setPhoto(!photo.on); return; }
    if (!photo.on) return;
    if (e.code === 'Space') { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) snap(); }
    else if (/^Digit[1-5]$/.test(e.code)) { photo.f = +e.code.slice(5) - 1; canvas.style.filter = FILTERS[photo.f][1]; photoBar(); }
    else if (e.code === 'KeyH') { photo.hideMe = !photo.hideMe; if (!car.on) player.visible = !photo.hideMe; photoBar(); }
    else if (e.code === 'Escape') setPhoto(false);
  }, true);
  OW.tickers.push(() => { if (photo.on && inRun()) setPhoto(false); });

  // postcards: one near every named place and a few favourite spots, spinning slowly until you pick them up
  const cardSpots = [];
  for (const [name, x, y] of VIEWS) cardSpots.push([name, x, y]);
  const extraRe = /^amenity:(fountain|place_of_worship|theatre|ice_cream)$|^shop:books$/;
  const freeOf = (x, y, r) => !cardSpots.some(c => Math.hypot(c[1] - x, c[2] - y) < r);
  for (const q of K.D.signsAll || []) if ((extraRe.test(q[3] || '') || /wilmer/i.test(q[2] || '')) && q[2] && freeOf(q[0], q[1], 110) && cardSpots.length < 24) cardSpots.push([q[2], q[0], q[1]]);
  // fill up with the bigger parks and pocket parks, named after the street they sit on
  const parks = (K.D.areas || []).filter(a => a.c === 'park').map(a => { let sx = 0, sy = 0, n = 0, A = 0; const p = a.p; for (let i = 0; i < p.length; i += 2) { sx += p[i] / 10; sy += p[i + 1] / 10; n++; const j = (i + 2) % p.length; A += p[i] / 10 * p[j + 1] / 10 - p[j] / 10 * p[i + 1] / 10; } return [sx / n, sy / n, Math.abs(A / 2)]; }).filter(q => q[2] > 600 && K.pip(K.shore, q[0], q[1])).sort((a, b) => b[2] - a[2]);
  for (const [x, y] of parks) { if (cardSpots.length >= 30) break; if (!freeOf(x, y, 160)) continue; const st = K.streetAt ? K.streetAt(x, y) : null; let nm = st ? (/park|lund|plan|torg|plats/i.test(st) ? st : `Parken vid ${st}`) : 'Hemlig park'; if (nm === 'Hemlig park') nm += ' ' + (cardSpots.filter(c => /^Hemlig/.test(c[0])).length + 1); if (cardSpots.some(c => c[0] === nm)) continue; cardSpots.push([nm, x, y]); }
  const CARDS = cardSpots.slice(0, 30).map(([name, x, y], i) => { const a = K.hash(i * 7.1) * 6.28, r = 6 + K.hash(i * 3.3) * 9; const [fx, fy] = findFree(x + Math.cos(a) * r, y + Math.sin(a) * r); return { i, name, x: fx, y: fy }; });
  OW.cards = CARDS;
  const cardTex = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 88; const g = c.getContext('2d'); g.fillStyle = '#fbf6ea'; g.fillRect(0, 0, 128, 88); g.fillStyle = '#7fb3d5'; g.fillRect(8, 8, 74, 72); g.fillStyle = '#8bc28a'; g.fillRect(8, 52, 74, 28); g.fillStyle = '#e3a63b'; g.beginPath(); g.arc(30, 30, 10, 0, 7); g.fill(); g.fillStyle = '#c8553d'; g.fillRect(94, 10, 26, 30); g.strokeStyle = '#1f2a33'; g.lineWidth = 2; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(90, 52 + k * 8); g.lineTo(120, 52 + k * 8); g.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const cardMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(.7, .48), new THREE.MeshBasicMaterial({ map: cardTex, side: THREE.DoubleSide }), CARDS.length);
  const glowMesh = new THREE.InstancedMesh(new THREE.RingGeometry(.45, .6, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xe3a63b, transparent: true, opacity: .55, depthWrite: false }), CARDS.length);
  cardMesh.frustumCulled = glowMesh.frustumCulled = false; scene.add(cardMesh, glowMesh);
  const HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
  let cardT = 0;
  OW.tickers.push((dt, now) => {
    const t = now / 1000;
    CARDS.forEach((c, i) => {
      const got = save.cards.includes(c.name), d = Math.hypot(c.x - pos.x, c.y - pos.y);
      if (got || d > 120 || OW.room) { cardMesh.setMatrixAt(i, HIDE); glowMesh.setMatrixAt(i, HIDE); return; }
      const h = hAt(c.x, c.y);
      M4.compose(V3.set(c.x, h + 1.1 + Math.sin(t * 2 + i) * .12, -c.y), Q4.setFromAxisAngle(Y_UP, t * 1.4 + i), S3.set(1, 1, 1)); cardMesh.setMatrixAt(i, M4);
      M4.compose(V3.set(c.x, h + .05, -c.y), Q4.identity(), S3.setScalar(1 + Math.sin(t * 3 + i) * .1)); glowMesh.setMatrixAt(i, M4);
      if (d < (car.on ? 3.2 : 1.6) && !inRun()) {
        save.cards.push(c.name); persist(); UI.sfx.ok();
        UI.toast(`💌 Vykort ${save.cards.length}/${CARDS.length}: ${c.name}`, 4200); OW.earn(10);
        if (save.cards.length === CARDS.length) setTimeout(() => UI.toast('🏆 Alla vykort! Du kan Kungsholmen utan och innan.', 6000), 1500);
      }
    });
    cardMesh.instanceMatrix.needsUpdate = glowMesh.instanceMatrix.needsUpdate = true;
    cardMesh.visible = glowMesh.visible = !inRun();
    void cardT;
  });
  function album() {
    const cells = CARDS.map(c => `<div class="${save.cards.includes(c.name) ? 'got' : ''}">${save.cards.includes(c.name) ? c.name : '?'}</div>`).join('');
    UI.openModal({ title: '📒 Album', html: `<p>Vykort ${save.cards.length}/${CARDS.length} · vyer ${save.views.length}/${VIEWS.length} · ${save.jobs} jobb · ${save.money} kr</p><div id="owalbum">${cells}</div><p style="font-size:13px;color:#5b6670">Vykorten snurrar på marken nära kända platser. Fota en plats i fotoläget (P) för att samla vyn.</p>`, opts: [
      { label: '🧭 Visa närmaste vykort', pick: () => { UI.closeModal(); const left = CARDS.filter(c => !save.cards.includes(c.name)).sort((a, b) => Math.hypot(a.x - pos.x, a.y - pos.y) - Math.hypot(b.x - pos.x, b.y - pos.y))[0]; if (left) { OW.beacon(left.x, left.y, `💌 ${left.name}`); UI.toast(`💌 Närmaste vykort: ${left.name}, ${Math.round(Math.hypot(left.x - pos.x, left.y - pos.y))} m bort`); } } },
      { label: '↩️ Stäng', pick: () => UI.closeModal() }] });
  }
  OW.menu.push(() => ({ label: '📸 Fotoläge (P)', pick: () => { UI.closeModal(); setTimeout(() => setPhoto(true), 50); } }));
  OW.menu.push(() => ({ label: '📒 Album och vykort', sub: `${save.cards.length}/${CARDS.length}`, pick: () => album() }));

  // a tall soft light where you are headed, used by postcards and jobs
  const beaconMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 60, 20, 1, true).translate(0, 30, 0), new THREE.MeshBasicMaterial({ color: 0xe3a63b, transparent: true, opacity: .28, depthWrite: false, side: THREE.DoubleSide }));
  beaconMesh.visible = false; scene.add(beaconMesh);
  const beacon = { x: 0, y: 0, on: false, label: '' };
  OW.beacon = (x, y, label) => { if (x == null) { beacon.on = false; beaconMesh.visible = false; return; } Object.assign(beacon, { x, y, on: true, label }); beaconMesh.position.set(x, hAt(x, y), -y); beaconMesh.visible = true; };
  OW.tickers.push(() => { if (!beacon.on) return; beaconMesh.visible = !OW.room && !inRun(); if (Math.hypot(beacon.x - pos.x, beacon.y - pos.y) < 4 && !OW.job) OW.beacon(null); });
  const mini0 = window.__miniExtra, big0 = window.__bigExtra;
  window.__miniExtra = (x, toMap, Rr) => {
    if (mini0) mini0(x, toMap, Rr); if (!beacon.on || inRun()) return;
    let [mx, my] = toMap(beacon.x, beacon.y); const d = Math.hypot(mx, my); if (d > Rr) { mx *= Rr / d; my *= Rr / d; }
    x.fillStyle = '#e3a63b'; x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.arc(mx, my, 9, 0, 7); x.fill(); x.stroke();
  };
  window.__bigExtra = (x, toMap) => {
    if (big0) big0(x, toMap); if (inRun()) return;
    x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const c of CARDS) if (save.cards.includes(c.name)) { const [mx, my] = toMap(c.x, c.y); x.font = '30px sans-serif'; x.fillText('💌', mx, my); }
    if (beacon.on) { const [mx, my] = toMap(beacon.x, beacon.y); x.fillStyle = '#e3a63b'; x.strokeStyle = '#fff'; x.lineWidth = 6; x.beginPath(); x.arc(mx, my, 18, 0, 7); x.fill(); x.stroke(); }
  };

  // ================================================================= 4. small jobs for pocket money
  const css3 = document.createElement('style');
  css3.textContent = `#owjob{position:fixed;z-index:6;left:50%;transform:translateX(-50%);top:calc(max(14px,env(safe-area-inset-top)) + 52px);display:none;font:500 15px Fredoka,sans-serif;padding:8px 16px;color:#1f2a33;pointer-events:none;white-space:nowrap}
  #owjob b{font-weight:600}`;
  document.head.appendChild(css3);
  const hJob = el('div', 'owjob', 'chip');
  const fmtT = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
  const doorsAll = (K.D.doors || []).filter(d => K.pip(K.shore, d[0], d[1]));
  const address = d => { const st = K.streetAt(d[0], d[1]); return st ? `${st}${d[3] ? ' ' + d[3] : ''}` : 'en port'; };
  const pickDoor = (rmin, rmax) => { for (let k = 0; k < 60; k++) { const d = doorsAll[Math.floor(Math.random() * doorsAll.length)], e = Math.hypot(d[0] - pos.x, d[1] - pos.y); if (e > rmin && e < rmax && K.streetAt(d[0], d[1])) return d; } return null; };
  const clock0 = () => performance.now() / 1000;
  function startJob(j) { j.i = 0; OW.job = j; j.t0 = clock0(); setTarget(); UI.sfx.go(); }
  function setTarget() { const j = OW.job, s = j.steps[j.i]; OW.beacon(s.x, s.y, s.label); if (s.start) s.start(); }
  function endJob(msg, pay) {
    const j = OW.job; if (!j) return; OW.job = null; OW.beacon(null); hJob.style.display = 'none';
    if (j.end) j.end();
    if (pay > 0) { save.jobs++; OW.earn(pay, msg); } else if (msg) UI.toast(msg);
  }
  OW.endJob = endJob;
  OW.tickers.push((dt) => {
    const j = OW.job; if (!j) return;
    if (inRun()) { endJob(null, 0); return; }
    const s = j.steps[j.i], d = Math.hypot(s.x - pos.x, s.y - pos.y), left = j.limit ? j.limit - (clock0() - j.t0) : null;
    hJob.style.display = OW.room || photo.on ? 'none' : 'block';
    hJob.innerHTML = `${j.icon} <b>${s.label}</b> · ${Math.round(d)} m${left != null ? ` · ${fmtT(left)}` : ''}`;
    if (s.tick) s.tick(dt, d);
    const okNow = d < (s.r || 4) && (!s.stop || !car.on || Math.abs(car.on.v) < 2.5) && (!s.car || car.on);
    if (okNow) { if (s.done) s.done(); j.i++; if (j.i >= j.steps.length) { const t = clock0() - j.t0; endJob(j.name, j.pay(t)); } else setTarget(); }
    else if (left != null && left < 0 && !j.late) { j.late = true; UI.toast('⏱️ Sent! Du får lite mindre betalt.'); }
  });
  const jobMenu = () => OW.job ? { label: `❌ Avbryt ${OW.job.name.toLowerCase()}`, pick: () => { UI.closeModal(); endJob('Jobbet avbrutet', 0); } } : null;

  // a) food courier from any restaurant: pick up, ride, deliver before the food gets cold
  const RESTOS = (K.D.signsAll || []).filter(q => /^amenity:(restaurant|fast_food)$/.test(q[3] || '') && q[2]);
  actions.push(() => {
    if (OW.job || OW.mode || car.on || ride.voi) return null;
    let r = null, bd = 10; for (const q of RESTOS) { const e = Math.hypot(q[0] - pos.x, q[1] - pos.y); if (e < bd) { bd = e; r = q; } } if (!r) return null;
    return { text: `🍕 Budjobb från ${r[2]} (Space)`, go: () => {
      const d = pickDoor(220, 700); if (!d) { UI.toast('Inga beställningar just nu'); return; }
      const dist = Math.hypot(d[0] - pos.x, d[1] - pos.y), adr = address(d);
      ride.carry.bag = true;
      startJob({ name: 'Budjobb', icon: '🍕', limit: Math.round(25 + dist / 6), steps: [{ x: d[0], y: d[1], r: 4, label: adr, done: () => { ride.carry.bag = false; } }],
        pay: t => Math.round(35 + dist / 12 + Math.max(0, (25 + dist / 6) - t) * .3), end: () => { ride.carry.bag = false; } });
      UI.toast(`🍕 Leverera till ${adr}. Cykla fort, maten kallnar!`, 4200);
    } };
  });

  // b) taxi driver: needs a car. Pick up the waving person, drive them where they want to go
  let fare = null;
  const fareLooks = [{ fem: true, hair: 2, hairColour: '#c9a066', top: '#3d5a80', trousers: '#2b2f36', shoes: '#f4f4f2', skin: '#f3c7a2' }, { fem: false, hair: 1, hairColour: '#2b2522', top: '#c8553d', trousers: '#c9ab80', shoes: '#3a3634', skin: '#a8714a' }, { fem: true, hair: 3, hairColour: '#5a3a26', top: '#8bb174', trousers: '#3d5a80', shoes: '#3a3634', skin: '#e8b58e' }, { fem: false, hair: 0, hairColour: '#c9a066', top: '#e3a63b', trousers: '#2b2f36', shoes: '#f4f4f2', skin: '#f0b088' }];
  function nextFare() {
    const a = pickDoor(90, 320); if (!a) { endJob('Inga kunder just nu', 0); return; }
    let to = null; for (let k = 0; k < 40 && !to; k++) { const d = doorsAll[Math.floor(Math.random() * doorsAll.length)], e = Math.hypot(d[0] - a[0], d[1] - a[1]); if (e > 350 && e < 1100 && K.streetAt(d[0], d[1])) to = d; }
    if (!to) { endJob('Inga kunder just nu', 0); return; }
    const [px, py] = findFree(a[0], a[1], { sidewalk: true }), av = K.buildAvatar(fareLooks[Math.floor(Math.random() * fareLooks.length)]);
    av.g.position.set(px, hAt(px, py), -py); scene.add(av.g); fare = { av, x: px, y: py };
    const dist = Math.hypot(to[0] - px, to[1] - py), adr = address(to);
    startJob({ name: 'Taxikörning', icon: '🚕', limit: null, taxi: true, steps: [
      { x: px, y: py, r: 7, stop: true, car: true, label: 'Hämta kunden', tick: () => { av.g.rotation.y = Math.atan2(pos.x - px, -(pos.y - py)) + Math.PI; K.poseAvatar(av.parts, { dt: 1 / 60, speed: 0, wave: true }); }, done: () => { scene.remove(av.g); fare = null; UI.toast(`🚕 "Hej! Till ${adr}, tack."`, 3800); tone(660, 0, .1, 'triangle', .05); } },
      { x: to[0], y: to[1], r: 9, stop: true, car: true, label: adr, start: () => { OW.job.t1 = clock0(); } }],
      pay: () => Math.round(55 + dist / 7 + Math.max(0, dist / 9 + 25 - (clock0() - (OW.job ? OW.job.t1 : clock0()))) * .5),
      end: () => { if (fare) { scene.remove(fare.av.g); fare = null; } if (OW.taxiOn && car.on) setTimeout(() => { if (OW.taxiOn && car.on && !OW.job) { UI.toast('🙋 Ny kund väntar!'); nextFare(); } }, 2500); } });
  }
  OW.menu.push(() => car.on && !OW.job ? { label: '🚕 Kör taxi', sub: 'hämta kunder och kör dem dit de ska', pick: () => { UI.closeModal(); OW.taxiOn = true; nextFare(); } } : null);
  OW.menu.push(() => OW.taxiOn ? { label: '🚕 Sluta köra taxi', pick: () => { UI.closeModal(); OW.taxiOn = false; if (OW.job && OW.job.taxi) endJob('Taxin stängd för i dag', 0); } } : null);
  OW.tickers.push(() => { if (OW.taxiOn && !car.on) { OW.taxiOn = false; if (OW.job && OW.job.taxi) endJob('Taxipasset slut när du klev ur', 0); } });

  // c) newspaper round: six doors close by, any order
  OW.menu.push(() => !OW.job && !car.on && !OW.room ? { label: '📰 Dela ut tidningar', sub: 'sex portar i kvarteren runt dig', pick: () => {
    UI.closeModal();
    const left = []; for (let k = 0; k < 200 && left.length < 6; k++) { const d = pickDoor(30, 220); if (d && !left.some(q => Math.hypot(q[0] - d[0], q[1] - d[1]) < 25)) left.push(d); }
    if (left.length < 3) { UI.toast('Hittar inga portar här. Gå närmare husen.'); return; }
    const steps = []; let cx = pos.x, cy = pos.y; const rem = left.slice();
    while (rem.length) { rem.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy)); const d = rem.shift(); steps.push({ x: d[0], y: d[1], r: 3, label: `${address(d)} (${steps.length + 1}/${left.length})`, done: () => { tone(1200, 0, .06, 'triangle', .04); } }); cx = d[0]; cy = d[1]; }
    startJob({ name: 'Tidningsrundan', icon: '📰', limit: steps.length * 35, steps, pay: t => 12 * steps.length + (t < steps.length * 35 ? 25 : 0) });
    UI.toast('📰 Sex tidningar i väskan. Följ ljuset!');
  } } : null);
  OW.menu.push(jobMenu);

  // d) the ice cream kiosk in summer: get the orders right
  const KIOSKS = (K.D.signsAll || []).filter(q => /^amenity:ice_cream$/.test(q[3] || ''));
  const FLAV = ['🍓 Jordgubb', '🍫 Choklad', '🍦 Vanilj', '🍋 Citron', '🥭 Mango', '🍪 Cookie dough', '🌰 Hasselnöt', '🫐 Blåbär'];
  actions.push(() => {
    if (OW.job || OW.mode || car.on) return null;
    let k = null, bd = 10; for (const q of KIOSKS) { const e = Math.hypot(q[0] - pos.x, q[1] - pos.y); if (e < bd) { bd = e; k = q; } } if (!k) return null;
    if (K.getSeason() !== 'sommar') return { text: `🍦 ${k[2] || 'Glassen'} (Space)`, go: () => UI.toast('Glassjobbet finns på sommaren. Byt årstid uppe till vänster.') };
    return { text: `🍦 Jobba på ${k[2] || 'glasskiosken'} (Space)`, go: () => iceGame(k[2] || 'Glasskiosken') };
  });
  function iceGame(name) {
    let n = 0, earned = 0; const N = 6;
    const next = () => {
      if (n >= N) { UI.closeModal(); save.jobs++; if (earned) OW.earn(earned, `${name}: ${earned / 12} av ${N} rätt`); else UI.toast('Inga rätt den här gången. Kunderna fick glass ändå.'); return; }
      const want = FLAV.slice().sort(() => Math.random() - .5).slice(0, 2), opts = [want];
      while (opts.length < 4) { const o = FLAV.slice().sort(() => Math.random() - .5).slice(0, 2); if (!opts.some(p => p.join() === o.join() || (p.includes(o[0]) && p.includes(o[1])))) opts.push(o); }
      opts.sort(() => Math.random() - .5); n++;
      UI.openModal({ title: `🍦 Kund ${n}/${N}`, text: `"Hej! Jag vill ha <b>${want.join(' och ').toLowerCase()}</b>, tack."`, opts: opts.map(o => ({ label: o.join(' + '), pick: () => { const ok = o.includes(want[0]) && o.includes(want[1]); if (ok) { earned += 12; UI.sfx.coin(); } else UI.sfx.bad(); next(); } })) });
    };
    next();
  }

  // ================================================================= 5. the seasons: ice, sledging, Lucia and fireworks in winter,
  // Valborg in spring, swimming and picnics in summer, leaf piles in autumn
  const TR = []; { const t = K.D.trees || []; for (let i = 0; i < t.length; i += 2) TR.push([t[i] / 10, t[i + 1] / 10]); }
  const trGrid = new Map(); TR.forEach(t => K.gridAdd(trGrid, t[0], t[1], t[0], t[1], t));
  const treeNear = (x, y, r) => K.near(trGrid, x, y).some(t => Math.hypot(t[0] - x, t[1] - y) < r);
  const roadNear = (x, y, r) => { const n = K.nearestRoad(x, y, [0]); return n && n.d < n.w / 2 + r; };
  const segD = (e, x, y) => { const ex = e[2] - e[0], ey = e[3] - e[1], l2 = ex * ex + ey * ey || 1, t = Math.max(0, Math.min(1, ((x - e[0]) * ex + (y - e[1]) * ey) / l2)); return Math.hypot(x - e[0] - ex * t, y - e[1] - ey * t); };
  const wallNear = (x, y, r) => K.near(K.grid, x, y).some(e => !e.gap && segD(e, x, y) < r);
  // an open patch of grass near (x0, y0): no trees, houses or car roads inside an ellipse rx by ry
  function openSpot(x0, y0, rx, ry, R = 90) {
    let best = null, bd = 1e9;
    for (let dx = -R; dx <= R; dx += 6) for (let dy = -R; dy <= R; dy += 6) {
      const x = x0 + dx, y = y0 + dy, d = Math.hypot(dx, dy); if (d >= bd) continue;
      let ok = K.pip(K.shore, x, y);
      for (let u = -1; u <= 1.001 && ok; u += 2.5 / rx) for (let v = -1; v <= 1.001 && ok; v += 2.5 / ry) { if (u * u + v * v > 1.05) continue; const px = x + u * (rx + 1), py = y + v * (ry + 1); if (!K.pip(K.shore, px, py) || K.inBuildingQ(px, py) || treeNear(px, py, 2.2) || roadNear(px, py, 1) || wallNear(px, py, 1.5)) ok = false; }
      if (ok && !treeNear(x, y, rx)) { best = [x, y]; bd = d; }
    }
    return best;
  }
  const place = n => { const p = (K.D.places || []).find(q => q[0] === n); return p ? [p[1], p[2]] : null; };
  const RALIS = place('Rålambshovsparken') || [147.7, -410.1], KRONO = place('Kronobergsparken') || [731, -18], KYRKA = place('Kungsholms kyrka') || [1491.9, -378.1];
  const seasonNow = () => K.getSeason();
  const sitMode = (x, y, a, h, kind, msg) => {
    OW.mode = { kind, step: (dt, mx, my) => { if (Math.hypot(mx, my) > .4) { window.__owSit = false; OW.mode = null; return false; } pos.x = x; pos.y = y; K.setHeading(a); return true; }, ground: () => hAt(x, y) + h - .45 };
    window.__owSit = true; K.setSpeed(0); if (msg) UI.toast(msg);
  };
  const groupMesh = (parts, glow) => { const g = new THREE.Group(); const m = new THREE.Mesh(K.merged(parts), vmat); m.castShadow = m.receiveShadow = true; g.add(m); if (glow && glow.length) g.add(new THREE.Mesh(K.merged(glow), glowMat)); scene.add(g); return g; };
  const people = OW.people = []; // seasonal NPCs: { av, season, fn(dt, t) }
  const addPerson = (look, season, fn, hx, hy) => { const av = K.buildAvatar(look); scene.add(av.g); av.g.visible = false; const p = { av, season, fn, hx, hy }; people.push(p); return p; };
  const LOOKS = [{ fem: true, hair: 2, hairColour: '#c9a066', top: '#c8553d', trousers: '#2b2f36', shoes: '#f4f4f2', skin: '#f3c7a2' }, { fem: false, hair: 1, hairColour: '#2b2522', top: '#3d5a80', trousers: '#c9ab80', shoes: '#3a3634', skin: '#a8714a' }, { fem: true, hair: 4, hairColour: '#5a3a26', top: '#8bb174', trousers: '#3d5a80', shoes: '#3a3634', skin: '#e8b58e' }, { fem: false, hair: 0, hairColour: '#c9a066', top: '#e3a63b', trousers: '#2b2f36', shoes: '#f4f4f2', skin: '#f0b088' }, { fem: true, hair: 3, hairColour: '#2b2522', top: '#6d597a', trousers: '#2b2f36', shoes: '#3a3634', skin: '#c98f68' }, { fem: false, hair: 2, hairColour: '#8a5a3a', top: '#2f4a63', trousers: '#2b2f36', shoes: '#3a3634', skin: '#f3c7a2' }];
  const seasonal = []; // { season, objs: [Object3D], near: [x, y] }
  const lazy = []; // builders run the first time you come close in that season
  const addLazy = (season, x, y, build) => lazy.push({ season, x, y, build, done: false });

  // ---- winter: the skating rink on Rålis, with skaters
  const RINK = openSpot(RALIS[0] + 40, RALIS[1] - 60, 17, 10) || [RALIS[0] + 40, RALIS[1] - 60]; OW.RINK = RINK;
  const rinkIn = (x, y, m = 0) => ((x - RINK[0]) / (16 - m)) ** 2 + ((y - RINK[1]) / (9 - m)) ** 2 < 1;
  addLazy('vinter', RINK[0], RINK[1], () => {
    const h = hAt(RINK[0], RINK[1]), parts = [];
    parts.push([new THREE.CircleGeometry(1, 48).scale(16, 9, 1).rotateX(-Math.PI / 2).translate(RINK[0], h + .06, -RINK[1]), C('#d8eef5')]);
    for (let i = 0; i < 64; i++) { const a = i / 64 * 6.283, a2 = (i + 1) / 64 * 6.283, x1 = RINK[0] + Math.cos(a) * 16.3, y1 = RINK[1] + Math.sin(a) * 9.3, x2 = RINK[0] + Math.cos(a2) * 16.3, y2 = RINK[1] + Math.sin(a2) * 9.3, L = Math.hypot(x2 - x1, y2 - y1); if (i % 16 === 0) continue; parts.push([new THREE.BoxGeometry(L + .05, .55, .12).rotateY(Math.atan2(y2 - y1, x2 - x1)).translate((x1 + x2) / 2, hAt(x1, y1) + .28, -(y1 + y2) / 2), C(i % 2 ? '#c8553d' : '#f4f1ea')]); }
    for (const s of [-1, 1]) { parts.push([new THREE.CylinderGeometry(.06, .06, 3.2, 6).translate(RINK[0] + s * 18, h + 1.6, -RINK[1]), C('#3a3f44')]); }
    const g = groupMesh(parts, [[new THREE.SphereGeometry(.25, 10, 8).translate(RINK[0] - 18, h + 3.3, -RINK[1]), C('#fff3c4')], [new THREE.SphereGeometry(.25, 10, 8).translate(RINK[0] + 18, h + 3.3, -RINK[1]), C('#fff3c4')]]);
    seasonal.push({ season: 'vinter', objs: [g] });
    for (let i = 0; i < 6; i++) { const ph = i / 6 * 6.28, sp = .25 + (i % 3) * .06, rr = .55 + (i % 2) * .25; addPerson(LOOKS[i], 'vinter', (av, dt, t) => { const a = ph + t * sp * (i % 2 ? 1 : -1), x = RINK[0] + Math.cos(a) * 16 * rr, y = RINK[1] + Math.sin(a) * 9 * rr; av.g.position.set(x, hAt(x, y) + .06, -y); const dx = -Math.sin(a) * 16 * (i % 2 ? 1 : -1), dy = Math.cos(a) * 9 * (i % 2 ? 1 : -1); av.g.rotation.y = Math.PI - Math.atan2(dx, dy); K.poseAvatar(av.parts, { dt, speed: 3.2, walkT: t * 3, idleT: t }); }, RINK[0], RINK[1]); }
  });
  // skating: step onto the ice in winter and you glide
  const skate = { vx: 0, vy: 0 };
  OW.tickers.push(() => {
    if (seasonNow() !== 'vinter' || OW.mode || car.on || ride.on || ride.voi || inRun()) return;
    if (!rinkIn(pos.x, pos.y, .6)) return;
    skate.vx = skate.vy = 0; UI.toast('⛸️ Skridskor på! Glid med WASD.');
    OW.mode = { kind: 'skate', step: (dt, mx, my) => {
      const yaw = K.getYaw(), fx = -Math.sin(yaw), fy = Math.cos(yaw), ml = Math.hypot(mx, my);
      if (ml > .05) { const dx = (fx * my + fy * mx) / ml, dy = (fy * my - fx * mx) / ml; skate.vx += dx * 6 * dt * Math.min(1, ml); skate.vy += dy * 6 * dt * Math.min(1, ml); }
      const sp = Math.hypot(skate.vx, skate.vy), f = Math.max(0, 1 - .35 * dt); skate.vx *= f; skate.vy *= f; if (sp > 10) { skate.vx *= 10 / sp; skate.vy *= 10 / sp; }
      let nx = pos.x + skate.vx * dt, ny = pos.y + skate.vy * dt;
      const ex = (nx - RINK[0]) / 16, ey = (ny - RINK[1]) / 9, e = Math.hypot(ex, ey);
      if (e > .97) { // bounce off the boards, unless you skate out through a gap towards the path
        const gap = [0, 16, 32, 48].some(k => { const a = k / 64 * 6.283; return Math.hypot(ex / e - Math.cos(a), ey / e - Math.sin(a)) < .12; });
        if (gap) { OW.mode = null; return false; }
        const nxn = ex / e / 16, nyn = ey / e / 9, nl = Math.hypot(nxn, nyn), ux = nxn / nl, uy = nyn / nl, vn = skate.vx * ux + skate.vy * uy;
        if (vn > 0) { skate.vx -= 1.6 * vn * ux; skate.vy -= 1.6 * vn * uy; if (vn > 3) tone(140, 0, .12, 'triangle', .08); }
        nx = RINK[0] + ex / e * .97 * 16; ny = RINK[1] + ey / e * .97 * 9;
      }
      pos.x = nx; pos.y = ny;
      if (sp > .3) K.setHeading(Math.atan2(skate.vx, skate.vy));
      K.setSpeed(Math.min(5, sp * .7)); return true;
    }, ground: (x, y) => hAt(x, y) + .06 };
  });

  // ---- winter: sledging down the hill in Kronobergsparken
  // the start of the best run: a clear line 30 m long with the biggest drop
  const SLED = (() => { let best = null; for (let dx = -80; dx <= 80; dx += 4) for (let dy = -80; dy <= 80; dy += 4) { const x = KRONO[0] + dx, y = KRONO[1] + dy; if (!K.pip(K.shore, x, y) || K.inBuildingQ(x, y) || treeNear(x, y, 2.5) || roadNear(x, y, 2)) continue; const h = hAt(x, y);
    for (let a = 0; a < 6.28; a += .4) { let ok = true; for (let k = 4; k <= 30 && ok; k += 3) { const px = x + Math.sin(a) * k, py = y + Math.cos(a) * k; if (K.inBuildingQ(px, py) || treeNear(px, py, 1.8) || roadNear(px, py, 1)) ok = false; } if (!ok) continue; const drop = h - hAt(x + Math.sin(a) * 30, y + Math.cos(a) * 30); if (!best || drop > best[3]) best = [x, y, h, drop, a]; } } return best; })();
  OW.SLED = SLED;
  const sledMesh = (() => { const p = []; p.push([new THREE.BoxGeometry(.6, .08, 1.2).translate(0, .14, 0), C('#c8553d')], [new THREE.BoxGeometry(.06, .1, 1.3).translate(-.26, .05, .05), C('#3a3f44')], [new THREE.BoxGeometry(.06, .1, 1.3).translate(.26, .05, .05), C('#3a3f44')], [new THREE.BoxGeometry(.6, .25, .06).translate(0, .25, .58), C('#c8553d')]); const m = new THREE.Mesh(K.merged(p), vmat); m.castShadow = true; m.visible = false; scene.add(m); return m; })();
  function sledGo() {
    pos.x = SLED[0]; pos.y = SLED[1]; const sl = { v: 0, h: 0, t: 0 };
    const grad = (x, y) => [(hAt(x + 1.5, y) - hAt(x - 1.5, y)) / 3, (hAt(x, y + 1.5) - hAt(x, y - 1.5)) / 3];
    sl.h = SLED[4]; sl.v = 2;
    K.setYaw(-sl.h); K.setPitch(.35); sledMesh.visible = true; window.__owSit = true; UI.toast('🛷 Håll i dig! A/D styr.');
    OW.mode = { kind: 'sled', step: (dt, mx) => {
      sl.t += dt; const [gx, gy] = grad(pos.x, pos.y), fx = Math.sin(sl.h), fy = Math.cos(sl.h), down = -(gx * fx + gy * fy);
      sl.v = Math.max(0, Math.min(15, sl.v + (down * 9.8 * .85 - .6 - .015 * sl.v * sl.v) * dt));
      sl.h += mx * 1.4 * dt * Math.min(1, sl.v / 3);
      const q = { x: pos.x + fx * sl.v * dt, y: pos.y + fy * sl.v * dt }, x0 = q.x, y0 = q.y; collide(q, .5);
      if (Math.hypot(q.x - x0, q.y - y0) > .02 && sl.v > 4) { tone(110, 0, .2, 'triangle', .1); sl.v *= .3; }
      pos.x = q.x; pos.y = q.y; K.setHeading(sl.h);
      let dy = -sl.h - K.getYaw(); dy = Math.atan2(Math.sin(dy), Math.cos(dy)); K.setYaw(K.getYaw() + dy * Math.min(1, dt * 2));
      const gh = hAt(pos.x, pos.y); sledMesh.position.set(pos.x, gh, -pos.y); sledMesh.rotation.y = Math.PI - sl.h;
      if ((sl.t > 1.5 && sl.v < .3) || sl.t > 40) { sledMesh.visible = false; window.__owSit = false; OW.mode = null; UI.toast(sl.t > 4 ? '🛷 Igen? Gå upp till toppen.' : '🛷 För platt här. Leta upp en brantare backe.'); OW.beacon(SLED[0], SLED[1], '🛷 Pulkabacken'); }
      return true;
    }, ground: (x, y) => hAt(x, y) - .2 };
  }
  actions.push(() => (seasonNow() === 'vinter' && SLED && !OW.mode && !car.on && !ride.on && !ride.voi && Math.hypot(SLED[0] - pos.x, SLED[1] - pos.y) < 9) ? { text: '🛷 Åk pulka (Space)', go: sledGo } : null);
  addLazy('vinter', SLED ? SLED[0] : 0, SLED ? SLED[1] : 0, () => { if (!SLED) return; const p = []; p.push([new THREE.BoxGeometry(.6, .08, 1.2).translate(0, .14, 0), C('#3d5a80')], [new THREE.BoxGeometry(.6, .25, .06).translate(0, .25, .58), C('#3d5a80')]); const g = groupMesh(p.map(([gg, c]) => [gg.rotateY(.6).translate(SLED[0] + 1.5, hAt(SLED[0] + 1.5, SLED[1]), -SLED[1]), c])); seasonal.push({ season: 'vinter', objs: [g] }); });

  // ---- winter: the Lucia procession round Kungsholms kyrka in the afternoon dark
  const luciaLook = (i) => ({ fem: i % 4 !== 3, hair: i % 4 !== 3 ? 2 + (i % 2) : 1, hairColour: ['#c9a066', '#5a3a26', '#2b2522', '#8a5a3a'][i % 4], hat: i === 0 ? 0 : 0, top: '#ffffff', trousers: '#ffffff', shoes: '#f4f4f2', skin: ['#f3c7a2', '#e8b58e', '#c98f68', '#f0b088'][i % 4] });
  const LR = 34, luciaPath = t => { const a = t * .045; return [KYRKA[0] + Math.cos(a) * LR, KYRKA[1] + Math.sin(a) * LR * .8, a]; };
  addLazy('vinter', KYRKA[0], KYRKA[1], () => {
    const candle = new THREE.Mesh(K.merged([[new THREE.CylinderGeometry(.03, .03, .22, 6).translate(0, .11, 0), C('#f4f1ea')]]), vmat), flame = new THREE.Mesh(new THREE.SphereGeometry(.05, 8, 6).scale(1, 1.6, 1), new THREE.MeshBasicMaterial({ color: 0xffd36b }));
    for (let i = 0; i < 9; i++) {
      const p = addPerson(luciaLook(i), 'vinter', (av, dt, t) => {
        const on = K.clock.t > 14.5 && K.clock.t < 19.5; if (!on) { av.g.visible = false; return; }
        const [x, y, a] = luciaPath(t - i * 2.2 / .045 / LR); av.g.position.set(x, hAt(x, y), -y); av.g.rotation.y = Math.PI - Math.atan2(-Math.sin(a), Math.cos(a) * .8);
        K.poseAvatar(av.parts, { dt, speed: 1.1, walkT: t * 1.6 + i, carry: { cup: true }, idleT: t });
      }, KYRKA[0], KYRKA[1]);
      const c = candle.clone(), f = flame.clone(); c.position.set(.18, 1.0, .25); f.position.set(.18, 1.25, .25); p.av.g.add(c, f);
      if (i === 0) { const crown = new THREE.Group(); for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28, cc = candle.clone(), ff = flame.clone(); cc.position.set(Math.cos(a) * .22, 0, Math.sin(a) * .22); ff.position.set(Math.cos(a) * .22, .26, Math.sin(a) * .22); crown.add(cc, ff); } crown.position.y = 1.62; p.av.g.add(crown); }
    }
  });
  let luciaSang = 0;
  OW.tickers.push(dt => { if (seasonNow() !== 'vinter' || !(K.clock.t > 14.5 && K.clock.t < 19.5)) return; const [x, y] = luciaPath(performance.now() / 1000); if (Math.hypot(x - pos.x, y - pos.y) < 30 && (luciaSang -= dt) < 0) { luciaSang = 7; [392, 392, 440, 392, 523, 494].forEach((f, i) => tone(f, i * .42, .5, 'sine', .025)); } });

  // ---- winter: New Year's fireworks over Riddarfjärden, by Stadshuset
  const shoreNear = (X, Y) => { // closest shore point and the direction of the water
    let best = null, bd = 1e9; const sh = K.shore;
    for (let i = 0; i < sh.length; i++) { const a = sh[i], b = sh[(i + 1) % sh.length], ex = b[0] - a[0], ey = b[1] - a[1], l2 = ex * ex + ey * ey || 1, t = Math.max(0, Math.min(1, ((X - a[0]) * ex + (Y - a[1]) * ey) / l2)), x = a[0] + ex * t, y = a[1] + ey * t, d = Math.hypot(x - X, y - Y); if (d < bd) { bd = d; const l = Math.sqrt(l2); let nx = ey / l, ny = -ex / l; if (K.pip(sh, x + nx * 3, y + ny * 3)) { nx = -nx; ny = -ny; } best = { x, y, nx, ny }; } }
    return best;
  };
  const STADS = place('Stadshuset') || [1802, -536];
  const FW = { on: false, t: 0, pts: null, rockets: [] };
  const fwGeo = new THREE.BufferGeometry(), NFW = 2400; fwGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(NFW * 3), 3)); fwGeo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(NFW * 3), 3));
  const fwPts = new THREE.Points(fwGeo, new THREE.PointsMaterial({ size: 3.2, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true })); fwPts.frustumCulled = false; fwPts.visible = false; scene.add(fwPts);
  const sparks = []; // {x,y,z,vx,vy,vz,life,c}
  const FW_AT = (() => { for (let r = 60; r < 400; r += 20) for (let a = 3.6; a < 5.9; a += .25) { const x = STADS[0] + Math.cos(a) * r, y = STADS[1] + Math.sin(a) * r; if (!K.pip(K.shore, x, y)) return [x, y]; } return [STADS[0], STADS[1] - 150]; })();
  function fireworks() {
    UI.closeModal(); if (seasonNow() !== 'vinter') K.setSeason('vinter');
    K.clock.t = 23.9; K.applyTime();
    const v = shoreNear(FW_AT[0] - 190, FW_AT[1] + 40), vx = v.x - v.nx * 5, vy = v.y - v.ny * 5; K.teleport(vx, vy);
    K.setHeading(Math.atan2(FW_AT[0] - pos.x, FW_AT[1] - pos.y)); K.setYaw(-Math.atan2(FW_AT[0] - pos.x, FW_AT[1] - pos.y)); K.setPitch(.1); K.setDist(7);
    FW.on = true; FW.t = 0; fwPts.visible = true; UI.toast('🎆 Gott nytt år! Fem, fyra, tre, två, ett…', 5000);
  }
  OW.fireworks = fireworks;
  const FWC = ['#ff5a5a', '#ffd36b', '#7fd1ff', '#b98cff', '#8bff9b', '#ffffff', '#ff9ad5'];
  OW.tickers.push(dt => {
    if (!FW.on) return;
    FW.t += dt;
    if (FW.t > 3 && FW.t < 50 && Math.random() < dt * 2.2) { // launch
      const c = col(FWC[Math.floor(Math.random() * FWC.length)]), x = FW_AT[0] + (Math.random() - .5) * 140, y = FW_AT[1] + (Math.random() - .5) * 60, z = 38 + Math.random() * 30;
      setTimeout(() => { for (let k = 0; k < 120; k++) { const u = Math.random() * 2 - 1, th = Math.random() * 6.28, s = Math.sqrt(1 - u * u), sp = 16 + Math.random() * 6; sparks.push({ x, y, z, vx: s * Math.cos(th) * sp, vy: s * Math.sin(th) * sp, vz: u * sp, life: 1.6 + Math.random() * .8, c }); } const d = Math.hypot(x - pos.x, y - pos.y); setTimeout(() => { tone(70, 0, .5, 'triangle', .12); tone(1800 + Math.random() * 900, .05, .3, 'square', .008); }, d / 340 * 1000); }, 900);
    }
    const a = fwGeo.attributes.position.array, cc = fwGeo.attributes.color.array; let n = 0;
    for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; s.life -= dt; if (s.life <= 0) { sparks.splice(i, 1); continue; } s.vz -= 6 * dt; s.vx *= 1 - dt * .9; s.vy *= 1 - dt * .9; s.vz *= 1 - dt * .9; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; if (n < NFW) { a[n * 3] = s.x; a[n * 3 + 1] = s.z; a[n * 3 + 2] = -s.y; const k = Math.min(1, s.life); cc[n * 3] = s.c.r * k; cc[n * 3 + 1] = s.c.g * k; cc[n * 3 + 2] = s.c.b * k; n++; } }
    fwGeo.setDrawRange(0, n); fwGeo.attributes.position.needsUpdate = fwGeo.attributes.color.needsUpdate = true;
    if (FW.t > 58 && !sparks.length) { FW.on = false; fwPts.visible = false; }
  });

  // ---- spring: the Valborg bonfire on Rålis, burning in the evening
  const BONFIRE = openSpot(RALIS[0] - 30, RALIS[1] - 40, 6, 6, 70) || [RALIS[0] - 30, RALIS[1] - 40]; OW.BONFIRE = BONFIRE;
  let flames = null;
  addLazy('var', BONFIRE[0], BONFIRE[1], () => {
    const h = hAt(BONFIRE[0], BONFIRE[1]), p = [];
    for (let i = 0; i < 26; i++) { const a = i * 2.4, r = Math.random() * 2.2; p.push([new THREE.CylinderGeometry(.09, .12, 3.2, 5).rotateZ(.5 + Math.random() * .5).rotateY(a).translate(BONFIRE[0] + Math.cos(a) * r, h + .9, -(BONFIRE[1] + Math.sin(a) * r)), C(i % 3 ? '#6b5240' : '#4e3a2c')]); }
    const g = groupMesh(p);
    flames = new THREE.Group(); const fm = [new THREE.MeshBasicMaterial({ color: 0xffb13b, transparent: true, opacity: .9 }), new THREE.MeshBasicMaterial({ color: 0xff6a2b, transparent: true, opacity: .8 })];
    for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.ConeGeometry(.7 + Math.random() * .6, 2.5 + Math.random() * 2.5, 7), fm[i % 2]); const a = i * .7, r = i ? .9 + Math.random() * .8 : 0; m.position.set(BONFIRE[0] + Math.cos(a) * r, h + 1.8, -(BONFIRE[1] + Math.sin(a) * r)); m.userData.ph = Math.random() * 6; flames.add(m); }
    scene.add(flames); seasonal.push({ season: 'var', objs: [g, flames], fire: true });
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28 + .3, r = 7 + (i % 2) * 1.5; addPerson(LOOKS[i % LOOKS.length], 'var', (av, dt, t) => { const x = BONFIRE[0] + Math.cos(a) * r, y = BONFIRE[1] + Math.sin(a) * r; av.g.position.set(x, hAt(x, y), -y); av.g.rotation.y = Math.PI - Math.atan2(BONFIRE[0] - x, BONFIRE[1] - y); K.poseAvatar(av.parts, { dt, speed: 0, idleT: t + i, wave: i % 3 === 0 && Math.sin(t * .5 + i) > .7 }); }, BONFIRE[0], BONFIRE[1]); }
  });
  let crackle = 0;
  OW.tickers.push(dt => {
    if (!flames || seasonNow() !== 'var') return; const t = performance.now() / 1000;
    flames.children.forEach(m => { const s = 1 + Math.sin(t * 7 + m.userData.ph) * .15; m.scale.set(s, 1 + Math.sin(t * 5.3 + m.userData.ph) * .25, s); });
    if (Math.hypot(BONFIRE[0] - pos.x, BONFIRE[1] - pos.y) < 25 && (crackle -= dt) < 0) { crackle = .08 + Math.random() * .25; tone(300 + Math.random() * 900, 0, .03, 'square', .012); }
  });

  // ---- summer: Smedsuddsbadet, swimming; picnics and barbecues on Rålis
  const BEACH = shoreNear(235, -585);
  OW.BEACH = BEACH;
  // swimming: from any quay, beach or rock on the island while it is summer; Smedsudden, the rocks at Fredhäll and Kristineberg are the real bathing places
  const FRED = shoreNear(-985, -520), KRISTB = shoreNear(-1010, 790), BATHS = [['Smedsuddsbadet', BEACH], ['Fredhällsklipporna', FRED], ['Kristinebergs strandbad', KRISTB], ['Hornsbergs strandpark', shoreNear(-895, 916)]].filter(q => q[1]);
  const shoreD = (x, y) => { let b = 1e9, cx = 0, cy = 0; const S = K.shore; for (let i = 0; i < S.length; i++) { const a = S[i], c = S[(i + 1) % S.length]; if (Math.min(a[0], c[0]) - 45 > x || Math.max(a[0], c[0]) + 45 < x || Math.min(a[1], c[1]) - 45 > y || Math.max(a[1], c[1]) + 45 < y) continue; const ex = c[0] - a[0], ey = c[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1))), px = a[0] + ex * t, py = a[1] + ey * t, d = Math.hypot(x - px, y - py); if (d < b) { b = d; cx = px; cy = py; } } return { d: b, x: cx, y: cy }; };
  const ripT = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); for (const [r, w, a] of [[56, 3, .55], [44, 5, .35], [30, 4, .3]]) { x.strokeStyle = `rgba(255,255,255,${a})`; x.lineWidth = w; x.beginPath(); x.arc(64, 64, r, 0, 7); x.stroke(); } return new THREE.CanvasTexture(c); })();
  const RIP = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ripT, transparent: true, depthWrite: false, opacity: 0 })); m.visible = false; m.renderOrder = 3; scene.add(m); return { m, t: 9 }; }); let ripI = 0;
  const ripple = (x, y, s = 1) => { const r = RIP[ripI++ % RIP.length]; r.t = 0; r.s = s; r.m.position.set(x, .09, -y); r.m.visible = true; };
  OW.tickers.push(dt => { for (const r of RIP) if (r.m.visible) { r.t += dt; const k = r.t / 1.8; if (k > 1) { r.m.visible = false; continue; } r.m.scale.setScalar((.7 + k * 3.2) * r.s); r.m.material.opacity = (1 - k) * .7; } });
  const whoosh = (v = .12, d = .5, f0 = 900) => { const a = audio.ctx; if (!a || !audio.on) return; const n = Math.floor(a.sampleRate * d), bf = a.createBuffer(1, n, a.sampleRate), ch = bf.getChannelData(0); for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.2); const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = bf; f.type = 'bandpass'; f.frequency.value = f0; f.Q.value = .7; g.gain.value = v; s.connect(f).connect(g).connect(audio.master); s.start(); };
  let splash = 0;
  function swimGo() {
    const q = shoreD(pos.x, pos.y); let nx = q.x - pos.x, ny = q.y - pos.y; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; const from = { x: pos.x, y: pos.y, h: hAt(pos.x, pos.y) }, pier = K.getLvl(); let ox = q.x + nx * 4, oy = q.y + ny * 4; if (pier) { const a = pier.p[0], b = pier.p[pier.p.length - 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), h = K.getHeading(); nx = -(b[1] - a[1]) / L; ny = (b[0] - a[0]) / L; if (Math.sin(h) * nx + Math.cos(h) * ny < 0) { nx = -nx; ny = -ny; } from.h = .6; ox = pos.x + nx * 6; oy = pos.y + ny * 6; K.resetLvl(); } for (let k = 0; k < 6 && K.pip(K.shore, ox, oy); k++) { ox += nx * 2; oy += ny * 2; }
    K.setHeading(Math.atan2(nx, ny)); let jump = 0; const JT = .55 + Math.min(.6, from.h * .09); let v = 0; UI.toast(from.h > 2.2 ? '🤸 Hoppar i!' : '🏊 Plums i! Simma mot land för att gå upp.');
    OW.mode = { kind: 'swim', leave: () => { OW.mode = null; window.__owSwim = null; }, step: (dt, mx, my) => {
      if (jump < 1) { jump = Math.min(1, jump + dt / JT); pos.x = from.x + (ox - from.x) * jump; pos.y = from.y + (oy - from.y) * jump; window.__owSwim = { k: 0, v: 0, air: 1 - jump }; if (jump >= 1) { ripple(pos.x, pos.y, 2); ripple(pos.x, pos.y, 1.2); whoosh(.3, .9, 700); } K.setSpeed(0); return true; }
      const yaw = K.getYaw(), fx = -Math.sin(yaw), fy = Math.cos(yaw), ml = Math.hypot(mx, my), want = ml > .05 ? 2.6 * Math.min(1, ml) * (K.keys && (K.keys.ShiftLeft || K.keys.ShiftRight) ? 1.6 : 1) : 0; v += (want - v) * Math.min(1, dt * 2.2);
      if (ml > .05) { const a = Math.atan2((fx * my + fy * mx) / ml, (fy * my - fx * mx) / ml); let dh = a - K.getHeading(); dh = Math.atan2(Math.sin(dh), Math.cos(dh)); K.setHeading(K.getHeading() + dh * Math.min(1, dt * 3.5)); }
      const h = K.getHeading(), tx = pos.x + Math.sin(h) * v * dt, ty = pos.y + Math.cos(h) * v * dt, s = shoreD(tx, ty);
      if (K.pip(K.shore, tx, ty)) { const ix = s.x + Math.sin(h) * 2.5, iy = s.y + Math.cos(h) * 2.5; if (hAt(ix, iy) < 2.4 || BATHS.some(b => Math.hypot(b[1].x - tx, b[1].y - ty) < 60)) { climb(ix, iy); return true; } v = 0; }
      else if (s.d < 42) { pos.x = tx; pos.y = ty; } else v *= .5; // no further out than this: there are boats
      window.__owSwim = { k: Math.min(1, v / 1.4), v }; K.setSpeed(0);
      if ((splash -= dt * (v > .3 ? 1 : .35)) < 0) { splash = .55; ripple(pos.x, pos.y, v > .3 ? 1 : .8); if (v > .3) whoosh(.035, .25, 1300); }
      return true;
    }, ground: () => { const z = window.__owSwim; return z && z.air ? from.h * z.air - 1.3 * (1 - z.air) + Math.sin(z.air * Math.PI) * 1.1 : -1.32 + (z ? z.k : 0) * 1.2 + Math.sin(performance.now() / 620) * .04; } };
  }
  const climb = (x, y) => { OW.mode = null; window.__owSwim = null; const [ex, ey] = findFree(x, y); pos.x = ex; pos.y = ey; K.resetLvl(); K.snap(); whoosh(.12, .5, 900); UI.toast('🏖️ Skönt!'); };
  actions.push(() => OW.mode && OW.mode.kind === 'swim' && window.__owSwim && !window.__owSwim.air && shoreD(pos.x, pos.y).d < 5 ? { text: '🪜 Kliv upp (Space)', go: () => { const s = shoreD(pos.x, pos.y), l = Math.hypot(s.x - pos.x, s.y - pos.y) || 1; climb(s.x + (s.x - pos.x) / l * 2.5, s.y + (s.y - pos.y) / l * 2.5); } } : null);
  let bathT = 0, bathOK = null;
  actions.push(() => { if (seasonNow() !== 'sommar' || OW.mode || car.on || ride.on || ride.voi || ride.carry.box || inRun() || (K.getLvl() && K.getLvl().t !== 'pont')) return null; if (K.getLvl()) return { text: '🤸 Hoppa från bryggan (Space)', go: swimGo }; const now = performance.now(); if (now - bathT > 250) { bathT = now; const s = shoreD(pos.x, pos.y), h = hAt(pos.x, pos.y), b = BATHS.find(q => Math.hypot(q[1].x - pos.x, q[1].y - pos.y) < 45); bathOK = s.d < (b ? 9 : 3.2) && h < (b ? 9 : 4) ? { h, b } : null; } return bathOK ? { text: bathOK.h > 2.4 ? '🤸 Hoppa i vattnet (Space)' : '🏊 Bada (Space)', go: swimGo } : null; });
  // others are bathing too, and lie on the rocks
  for (const [name, B] of BATHS) addLazy('sommar', B.x, B.y, () => { const p = [], tx = -B.ny, ty = B.nx;
    for (let i = 0; i < 4; i++) { const c = [B.x + B.nx * (13 + i * 3) + tx * (i - 1.5) * 8, B.y + B.ny * (13 + i * 3) + ty * (i - 1.5) * 8]; addPerson(LOOKS[(i + 1) % LOOKS.length], 'sommar', (av, dt, t) => { const a = t * .16 * (i % 2 ? 1 : -1) + i * 2, sw = i !== 2, r = sw ? 5 : .2; av.g.position.set(c[0] + Math.cos(a) * r, sw ? -.12 : -1.34 + Math.sin(t * 1.7 + i) * .05, -(c[1] + Math.sin(a) * r)); const d = i % 2 ? 1 : -1; av.g.rotation.y = Math.PI - Math.atan2(-Math.sin(a) * d, Math.cos(a) * d); K.poseAvatar(av.parts, { dt, speed: 0, swim: { k: sw ? 1 : 0, v: sw ? 1 : 0 } }); }, c[0], c[1]); }
    if (name === 'Fredhällsklipporna' || name === 'Kristinebergs strandbad') for (let i = 0; i < 7; i++) { const u = (i - 3) * 5 + (i % 2) * 2, w = 6 + (i % 3) * 4, x = B.x - B.nx * w + tx * u, y = B.y - B.ny * w + ty * u; if (!K.pip(K.shore, x, y) || K.inBuildingQ(x, y) || treeNear(x, y, 1)) continue; const h = hAt(x, y), a = Math.atan2(B.nx, B.ny) + (i - 3) * .15; p.push([new THREE.BoxGeometry(.9, .025, 1.9).rotateY(Math.PI - a).translate(x, h + .06, -y), C(['#e63946', '#f1c40f', '#3d5a80', '#2a9d8f', '#f4a261', '#efe9dc', '#6d597a'][i])], [new THREE.BoxGeometry(.4, .3, .25).translate(x + .8, h + .17, -y), C('#3d5a80')]); if (i % 2 === 0) addPerson(LOOKS[(i + 3) % LOOKS.length], 'sommar', (av, dt) => { av.g.position.set(x, hAt(x, y) - .38, -y); av.g.rotation.y = Math.PI - a; K.poseAvatar(av.parts, { dt, speed: 0, sit: true }); }, x, y); }
    if (p.length) seasonal.push({ season: 'sommar', objs: [groupMesh(p)] }); });
  if (BEACH) addLazy('sommar', BEACH.x, BEACH.y, () => {
    const p = [], tx = -BEACH.ny, ty = BEACH.nx;
    for (let i = -2; i <= 2; i++) { const x = BEACH.x - BEACH.nx * 4 + tx * i * 3.2, y = BEACH.y - BEACH.ny * 4 + ty * i * 3.2; if (!K.pip(K.shore, x, y)) continue; p.push([new THREE.BoxGeometry(1.8, .02, .9).rotateY(Math.atan2(tx, ty)).translate(x, hAt(x, y) + .03, -y), C(['#e63946', '#f1c40f', '#3d5a80', '#2a9d8f', '#f4a261'][i + 2])]); if (i % 2 === 0) { p.push([new THREE.CylinderGeometry(.03, .03, 2.2, 5).translate(x + .9, hAt(x, y) + 1.1, -y), C('#f4f1ea')], [new THREE.ConeGeometry(1.2, .5, 10).translate(x + .9, hAt(x, y) + 2.2, -y), C(i ? '#f1c40f' : '#e63946')]); } }
    p.push([new THREE.BoxGeometry(1.2, 2.8, 1.2).translate(BEACH.x - BEACH.nx * 9 + tx * 9, hAt(BEACH.x - BEACH.nx * 9 + tx * 9, BEACH.y - BEACH.ny * 9 + ty * 9) + 1.4, -(BEACH.y - BEACH.ny * 9 + ty * 9)), C('#f4f1ea')]); // lifeguard hut
    seasonal.push({ season: 'sommar', objs: [groupMesh(p)] });
  });
  // picnic blankets and barbecues on Rålis, with people sitting on them
  const PIC = openSpot(RALIS[0] + 40, RALIS[1] - 60, 14, 9) || RINK;
  const blankets = [];
  addLazy('sommar', PIC[0], PIC[1], () => {
    const p = [], glow = [];
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28 + .4, r = 6 + (i % 3) * 3, x = PIC[0] + Math.cos(a) * r, y = PIC[1] + Math.sin(a) * r * .6, h = hAt(x, y); p.push([new THREE.BoxGeometry(2, .03, 1.6).rotateY(a).translate(x, h + .03, -y), C(['#e63946', '#3d5a80', '#f1c40f', '#2a9d8f', '#d98c9e', '#8bb174', '#f4a261'][i])]); blankets.push({ x, y, a: Math.atan2(PIC[0] - x, PIC[1] - y), busy: i % 2 === 0 });
      if (i % 3 === 1) { p.push([new THREE.CylinderGeometry(.28, .2, .2, 10).translate(x + 1.6, h + .6, -y), C('#2b2f33')], [new THREE.CylinderGeometry(.02, .02, .55, 4).translate(x + 1.6, h + .27, -y), C('#2b2f33')]); glow.push([new THREE.CylinderGeometry(.22, .22, .02, 10).translate(x + 1.6, h + .71, -y), C('#ff8a3b')]); }
      p.push([new THREE.BoxGeometry(.4, .25, .3).translate(x + .5, h + .15, -y - .3), C('#b0855c')]); }
    seasonal.push({ season: 'sommar', objs: [groupMesh(p, glow)] });
    blankets.forEach((b, i) => { if (!b.busy) return; addPerson(LOOKS[i % LOOKS.length], 'sommar', (av, dt, t) => { av.g.position.set(b.x, hAt(b.x, b.y) + .03, -b.y); av.g.rotation.y = Math.PI - b.a; K.poseAvatar(av.parts, { dt, speed: 0, sit: true, sitY: .05, idleT: t + i }); }, b.x, b.y); });
  });
  actions.push(() => { if (seasonNow() !== 'sommar' || OW.mode || car.on || ride.on || ride.voi) return null; const b = blankets.find(b => !b.busy && Math.hypot(b.x - pos.x, b.y - pos.y) < 1.8); return b ? { text: '🧺 Ha picknick (Space)', go: () => sitMode(b.x, b.y, b.a, .08, 'picnic', '🧺 Solen värmer. Grillen doftar.') } : null; });

  // ---- autumn: leaf piles in the parks that burst when you run through them
  const PILES = [];
  { let k = 0; for (const a of K.D.areas || []) { if (a.c !== 'park') continue; const ring = []; for (let i = 0; i < a.p.length; i += 2) ring.push([a.p[i] / 10, a.p[i + 1] / 10]); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of ring) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } const A = (x1 - x0) * (y1 - y0); if (A < 400) continue; const n = Math.min(6, Math.floor(A / 1500) + 1); for (let i = 0; i < n * 3 && PILES.length < 160; i++) { const x = x0 + K.hash(k * 3 + 1) * (x1 - x0), y = y0 + K.hash(k * 7 + 2) * (y1 - y0); k++; if (!K.pip(ring, x, y) || !K.pip(K.shore, x, y) || treeNear(x, y, 1.6) || roadNear(x, y, 1.5) || K.inBuildingQ(x, y)) continue; if (PILES.filter(p => Math.hypot(p.x - x, p.y - y) < 12).length) continue; PILES.push({ x, y, t: 0, c: K.hash(k * 11) }); } } }
  OW.PILES = PILES;
  const pileGeo = K.merged([[new THREE.SphereGeometry(1, 10, 6, 0, 6.283, 0, 1.4).scale(1.1, .45, .9), () => col('#ffffff')], [new THREE.SphereGeometry(.6, 8, 5, 0, 6.283, 0, 1.4).scale(1, .5, 1).translate(.5, .1, .3), () => col('#eeeeee')]]);
  const pileMesh = new THREE.InstancedMesh(pileGeo, vmat, Math.max(1, PILES.length)); pileMesh.castShadow = pileMesh.receiveShadow = true; pileMesh.frustumCulled = false; scene.add(pileMesh);
  PILES.forEach((p, i) => pileMesh.setColorAt(i, col(['#c8553d', '#e3a63b', '#b5652b', '#d98c3e'][Math.floor(p.c * 4)])));
  const leafGeo = new THREE.BufferGeometry(), NL = 300; leafGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(NL * 3), 3)); leafGeo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(NL * 3), 3));
  const leafPts = new THREE.Points(leafGeo, new THREE.PointsMaterial({ size: .18, vertexColors: true })); leafPts.frustumCulled = false; scene.add(leafPts);
  const flying = [];
  let pileT = 0;
  OW.tickers.push(dt => {
    const on = seasonNow() === 'host' && !inRun(); pileMesh.visible = on; leafPts.visible = on && flying.length > 0;
    if (!on) return;
    if ((pileT -= dt) < 0) { pileT = .1; PILES.forEach((p, i) => { const s = p.t > 0 ? Math.max(.25, 1 - p.t / 2) : 1; M4.compose(V3.set(p.x, hAt(p.x, p.y), -p.y), Q4.setFromAxisAngle(Y_UP, p.c * 6), S3.set(s, s, s)); pileMesh.setMatrixAt(i, M4); }); pileMesh.instanceMatrix.needsUpdate = true; if (pileMesh.instanceColor) pileMesh.instanceColor.needsUpdate = true; }
    const sp = car.on ? Math.abs(car.on.v) : K.getSpeed();
    for (const p of PILES) { if (p.t > 0) { p.t -= dt; continue; } if (sp > 2 && Math.hypot(p.x - pos.x, p.y - pos.y) < (car.on ? 2.2 : 1.3)) { p.t = 25; for (let k = 0; k < 60; k++) flying.push({ x: p.x, y: p.y, z: hAt(p.x, p.y) + .3, vx: (Math.random() - .5) * 5, vy: (Math.random() - .5) * 5, vz: 2 + Math.random() * 4, life: 2.5 + Math.random(), c: col(['#c8553d', '#e3a63b', '#b5652b'][k % 3]) }); for (let k = 0; k < 6; k++) tone(2000 + Math.random() * 3000, k * .04, .06, 'sawtooth', .006); } }
    const a = leafGeo.attributes.position.array, cc = leafGeo.attributes.color.array; let n = 0;
    for (let i = flying.length - 1; i >= 0; i--) { const f = flying[i]; f.life -= dt; const g = hAt(f.x, f.y); if (f.life <= 0) { flying.splice(i, 1); continue; } f.vz -= 4 * dt; f.vx *= 1 - dt; f.vy *= 1 - dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z = Math.max(g + .05, f.z + f.vz * dt); if (n < NL) { a[n * 3] = f.x + Math.sin(f.life * 5) * .2; a[n * 3 + 1] = f.z; a[n * 3 + 2] = -f.y; cc[n * 3] = f.c.r; cc[n * 3 + 1] = f.c.g; cc[n * 3 + 2] = f.c.b; n++; } }
    leafGeo.setDrawRange(0, n); leafGeo.attributes.position.needsUpdate = leafGeo.attributes.color.needsUpdate = true;
  });

  // seasonal things appear and disappear with the season; NPCs only move when you are close
  OW.tickers.push(dt => {
    const s = seasonNow(), t = performance.now() / 1000, run = inRun();
    for (const L of lazy) if (!L.done && L.season === s && Math.hypot(L.x - pos.x, L.y - pos.y) < 400) { L.done = true; try { L.build(); } catch (e) { console.error('ow season', e); } }
    for (const o of seasonal) for (const m of o.objs) m.visible = o.season === s && !run;
    for (const p of people) { const near = p.season === s && !run && !OW.room && Math.hypot(p.hx - pos.x, p.hy - pos.y) < 260; p.av.g.visible = near; if (near) p.fn(p.av, dt, t); }
  });

  // the season menu: what there is to do right now, and a quick way there
  const goTo = (x, y, msg, extra) => { UI.closeModal(); if (car.on) { car.on.v = 0; exitCar(); } K.teleport(x, y); if (extra) extra(); if (msg) UI.toast(msg, 4200); };
  OW.menu.push(() => ({ label: '🍂 Årstidens aktiviteter', sub: ({ vinter: 'skridskor, pulka, lucia, nyår', var: 'valborgsbål', sommar: 'bad, picknick, glass', host: 'lövhögar' })[seasonNow()], pick: () => {
    const s = seasonNow(), o = [];
    if (s === 'vinter') {
      o.push({ label: '⛸️ Skridskor på Rålis', pick: () => goTo(RINK[0], RINK[1] - 12, '⛸️ Gå ut på isen så får du skridskor') });
      if (SLED) o.push({ label: '🛷 Pulkabacken i Kronobergsparken', pick: () => goTo(SLED[0] + 2, SLED[1], '🛷 Tryck Space vid toppen') });
      o.push({ label: '🕯️ Luciatåget vid Kungsholms kyrka', sub: 'i eftermiddagsmörkret', pick: () => goTo(KYRKA[0] + LR + 6, KYRKA[1], '🕯️ Sankta Lucia, ljusa drottning…', () => { if (K.clock.t < 15 || K.clock.t > 19) { K.clock.t = 16.5; K.applyTime(); } }) });
      o.push({ label: '🎆 Nyårsfyrverkeri vid Stadshuset', pick: fireworks });
    } else if (s === 'var') o.push({ label: '🔥 Valborgsbålet på Rålis', pick: () => goTo(BONFIRE[0] + 12, BONFIRE[1], '🔥 Våren är här!', () => { K.clock.t = 21; K.applyTime(); }) });
    else if (s === 'sommar') {
      for (const [n, B] of BATHS) o.push({ label: '🏊 ' + n, pick: () => goTo(B.x - B.nx * 6, B.y - B.ny * 6, '🏊 Tryck Space vid vattnet för att bada') });
      o.push({ label: '🧺 Picknick på Rålis', pick: () => goTo(PIC[0], PIC[1] - 14, '🧺 Leta upp en ledig filt') });
      if (KIOSKS.length) o.push({ label: '🍦 Jobba i glasskiosken', pick: () => { const k = KIOSKS.reduce((b, q) => Math.hypot(q[0] - pos.x, q[1] - pos.y) < Math.hypot(b[0] - pos.x, b[1] - pos.y) ? q : b); goTo(k[0], k[1]); } });
    } else { const p = PILES.slice().sort((a, b) => Math.hypot(a.x - pos.x, a.y - pos.y) - Math.hypot(b.x - pos.x, b.y - pos.y))[0]; if (p) o.push({ label: '🍂 Närmaste lövhög', sub: 'spring rakt igenom!', pick: () => goTo(p.x + 6, p.y, '🍂 Spring rakt in i högen!') }); }
    o.push({ label: '↩️ Tillbaka', pick: () => UI.closeModal() });
    UI.openModal({ title: { vinter: 'Vinter på Kungsholmen', var: 'Vår på Kungsholmen', sommar: 'Sommar på Kungsholmen', host: 'Höst på Kungsholmen' }[s], text: 'Byt årstid med knappen uppe till vänster.', opts: o });
  } }));

  // ================================================================= the frame hooks
  let uiT = 0;
  window.__owStep = (dt, mx, my, wantRun, now) => {
    if (inRun() && (car.on || OW.mode)) OW.stopAll();
    for (const f of OW.tickers) { try { f(dt, now); } catch (e) { console.error('ow ticker', e); } }
    if (car.on) { if (!K.isPlaying() || K.bigOpen() || UI.isModal()) { mx = my = 0; } return driveStep(dt, mx, my, wantRun); }
    const moved = OW.mode && OW.mode.step ? OW.mode.step(dt, mx, my, wantRun, now) : false;
    if ((uiT -= dt) < 0) {
      uiT = .2; act = null;
      if (K.isPlaying() && !busy()) for (const f of actions) { const a = f(); if (a) { act = a; break; } }
      hAct.style.display = act ? 'block' : 'none'; if (act) hAct.textContent = act.text;
      hWal.style.display = K.isPlaying() && !inRun() ? 'block' : 'none';
    }
    return moved;
  };
  window.__owGround = (x, y) => OW.mode && OW.mode.ground ? OW.mode.ground(x, y) : K.settle();
  addEventListener('keydown', e => {
    if (e.code !== 'Space' || e.defaultPrevented || e.repeat || inRun() || UI.isModal() || !K.isPlaying()) return;
    if (OW.mode && OW.mode.space) { e.preventDefault(); OW.mode.space(); return; }
    if (!busy()) { act = null; for (const f of actions) { const q = f(); if (q) { act = q; break; } } } // what you stand by right now, not a moment ago
    if (act && !car.on) { e.preventDefault(); const a = act; act = null; uiT = 0; a.go(); }
  });
  window.__owMenu = () => (OW.menu || []).map(f => f()).filter(Boolean);
  // the party run takes over: put the car back, leave rooms and activities, close photo mode, drop jobs
  OW.stopAll = () => {
    if (car.on) { car.on.v = 0; exitCar(); }
    if (OW.mode) { if (OW.mode.leave) OW.mode.leave(); OW.mode = null; }
    window.__owSit = false; sledMesh.visible = false; if (OW.job) endJob(null, 0); OW.taxiOn = false; if (photo.on) setPhoto(false);
    act = null; hAct.style.display = 'none';
  };
  OW.initMs = Math.round(performance.now() - T0);
}
