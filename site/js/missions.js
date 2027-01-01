import * as TREES from './trees.js?v=72';
// Kungsholmen-rundan: a party speedrun through Lasse's years on Kungsholmen.
// Loaded by index.html with a context object holding the pieces of the world it needs.
export async function init(K) {
  const { THREE, scene, camera, D, pos, player, ride, keys, hAt, findFree, col, merged, hash, nearestRoad, lanePath, cumOf, pathAt, audio, clock,
    near, grid, gridAdd, edges, inBuildingQ, BRIDGES, CAR_TYPES, carDetMat, buildAvatar, setLook, poseAvatar, $, pad, isTouch } = K;
  const M = await (await fetch('missions.json')).json();
  const { createMusic } = await import('./music.js');
  const RUN = window.__run = { active: false, frozen: false, tick: () => { } };
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };
  // the same round for everybody: coins, scooters, the shopping list and the phone call come out alike every time, so times can be compared
  let seed = 7; const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const SET = Object.assign({ volume: .8, music: true, musicVol: .5, quality: K.QUALITY || 'mellan' }, store.get('khr_settings', {}));
  const saveSet = () => store.set('khr_settings', SET);
  const music = createMusic(audio);
  const applySound = () => { if (audio.master && audio.ctx) audio.master.gain.setTargetAtTime(audio.on ? SET.volume : 0, audio.ctx.currentTime, .1); music.volume(SET.musicVol); if (SET.music && audio.on) music.start(); else music.stop(); };
  const fmt = t => { const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`; };
  const kr = v => `${Math.round(v)} kr`;

  // ---------------------------------------------------------------- styles and HUD
  const css = document.createElement('style');
  css.textContent = `
  .rh{position:fixed;z-index:6;pointer-events:none}
  #rtime{top:max(14px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);padding:6px 16px 7px;font:600 26px/1.1 Fredoka,sans-serif;font-variant-numeric:tabular-nums;display:none;text-align:center}
  #rtime small{display:block;font:500 12px Fredoka,sans-serif;color:#5b6670}
  #rlist{left:14px;top:max(14px,env(safe-area-inset-top));padding:10px 12px;font-size:14px;display:none;width:300px}
  #rlist .row{display:flex;gap:8px;align-items:center;padding:2px 0;color:#1f2a33}
  #rlist .row.done{color:#8d98a1;text-decoration:line-through}
  #rlist .row.lock{color:#a3acb3}
  #rlist .row i{font-style:normal;width:22px;text-align:center}
  #rlist .row em{font-style:normal;margin-left:auto;font-size:12px;color:#c8553d}
  #rlist .money{display:flex;justify-content:space-between;margin-top:6px;padding-top:6px;border-top:1px dashed rgba(31,42,51,.14);font-weight:600}
  #rkeys{left:14px;bottom:max(18px,env(safe-area-inset-bottom));padding:6px 10px;font-size:12px;color:#4a5560;display:none}
  #rstam{left:50%;bottom:calc(max(18px,env(safe-area-inset-bottom)) + 70px);transform:translateX(-50%);width:120px;height:8px;border-radius:8px;background:rgba(31,42,51,.18);overflow:hidden;display:none}
  #rstam i{display:block;height:100%;background:#e3a63b;border-radius:8px}
  #rspill{left:50%;bottom:calc(max(18px,env(safe-area-inset-bottom)) + 84px);transform:translateX(-50%);padding:6px 12px;display:none;font-size:13px;text-align:center}
  #rspill b{display:block;height:8px;width:140px;border-radius:8px;background:rgba(31,42,51,.15);margin-top:4px;overflow:hidden}
  #rspill b i{display:block;height:100%;background:#7a4a2a}
  #rtoast{top:calc(max(14px,env(safe-area-inset-top)) + 64px);left:50%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:6px}
  #rtoast div{padding:7px 14px;font-size:15px;animation:rt 3.2s forwards;white-space:nowrap}
  @keyframes rt{0%{opacity:0;transform:translateY(-6px)}8%{opacity:1;transform:none}85%{opacity:1}100%{opacity:0}}
  #ract{right:14px;bottom:calc(max(18px,env(safe-area-inset-bottom)) + 104px);pointer-events:auto;display:none;font:600 16px Fredoka,sans-serif;padding:10px 16px;border:0;cursor:pointer;color:#1f2a33}
  #rtaxi{right:14px;bottom:calc(max(18px,env(safe-area-inset-bottom)) + 156px);pointer-events:auto;display:none;font:500 14px Fredoka,sans-serif;padding:8px 14px;border:0;cursor:pointer;color:#1f2a33}
  #rvoi{right:200px;bottom:max(18px,env(safe-area-inset-bottom));pointer-events:auto;display:none;font:500 15px Fredoka,sans-serif;padding:10px 14px;border:0;cursor:pointer;color:#1f2a33;min-height:44px}
  #rmemo{left:50%;bottom:calc(max(18px,env(safe-area-inset-bottom)) + 70px);transform:translateX(-50%) rotate(-1.5deg);background:#fff;padding:12px 16px 14px;border-radius:6px;box-shadow:0 10px 30px rgba(31,42,51,.25);display:none;text-align:center;max-width:min(420px,90vw)}
  #rmemo .ic{font-size:40px;line-height:1.1}
  #rmemo b{display:block;font-size:18px;margin-top:2px}
  #rmemo span{display:block;font-size:15px;color:#4a5560;margin-top:2px}
  #rmodal{position:fixed;inset:0;z-index:30;display:none;align-items:center;justify-content:center;background:rgba(20,40,55,.35);padding:16px}
  #rmodal.on{display:flex}
  #rbox{width:min(460px,100%);padding:20px 20px 16px;max-height:100%;overflow:auto}
  #rbox h2{margin:0 0 4px;font-size:24px;font-weight:600}
  #rbox p{margin:0 0 12px;color:#4a5560}
  #rbox .opts{display:flex;flex-direction:column;gap:8px}
  #rbox .opt{appearance:none;border:2px solid rgba(31,42,51,.14);background:#fff;border-radius:12px;font:500 16px Fredoka,sans-serif;color:#1f2a33;padding:10px 14px;text-align:left;cursor:pointer;display:flex;gap:10px;align-items:center;min-height:48px}
  #rbox .opt small{margin-left:auto;color:#5b6670;font-size:14px}
  #rbox .opt.sel,#rbox .opt:focus-visible{border-color:#e3a63b;outline:none;background:#fff8e8}
  #rbox .opt:disabled{opacity:.45;cursor:default}
  #rbox .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
  #rbox .grid .opt{justify-content:center;text-align:center;font-size:15px}
  #rbox .opt.ok{background:#dff1e3;border-color:#3f6e4f}
  #rbox .note{background:#fff8c9;padding:8px 12px;border-radius:4px;box-shadow:0 3px 8px rgba(0,0,0,.12);font-size:15px;margin:0 0 10px;transform:rotate(-.6deg)}
  #rbox .belt{position:relative;height:104px;border-radius:12px;overflow:hidden;margin:0 0 12px;background:repeating-linear-gradient(90deg,#3b4045 0 22px,#30343a 22px 44px);box-shadow:inset 0 6px 0 #565c62,inset 0 -6px 0 #24272b}
  #rbox .scan{position:absolute;left:50%;top:6px;bottom:6px;width:96px;margin-left:-48px;border:4px dashed #e3a63b;border-radius:12px;display:flex;align-items:flex-start;justify-content:center;font-size:18px;padding-top:2px;pointer-events:none}
  #rbox .bitem{position:absolute;left:0;top:18px;width:64px;text-align:center;font-size:40px;line-height:1;cursor:pointer;user-select:none;transition:opacity .25s}
  #rbox .bitem small{display:block;font-size:11px;color:#fbf6ea;margin-top:3px}
  #rbox .bitem.got{opacity:0}
  #rbox .bitem.bad{animation:shake .3s}
  #rbox .grid .opt{flex-direction:column;justify-content:center;gap:2px;text-align:center}
  #rbox .grid .opt span{white-space:nowrap}
  #rbox .shelf{background:linear-gradient(#fff 0 0) padding-box;gap:0;border:6px solid #b98a5b;border-radius:8px;clear:both}
  #rbox .shelf .opt{border-radius:0;border:0;border-bottom:7px solid #c79a63;background:#f6f1e7;min-height:78px;padding:6px 2px}
  #rbox .shelf .opt.sel{background:#fff3d6;outline:3px solid #e3a63b;outline-offset:-3px}
  #rbox .shelf .opt.ok{background:#dff1e3;opacity:.55}
  #rbox{width:min(520px,100%)}
  #rbox .opt.bad{animation:shake .3s}
  @keyframes shake{25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}
  #rbox .bar{height:14px;border-radius:10px;background:rgba(31,42,51,.12);position:relative;overflow:hidden;margin:8px 0 12px}
  #rbox .bar i{position:absolute;top:0;bottom:0;background:#e3a63b;border-radius:10px}
  #rbox .bar u{position:absolute;top:0;bottom:0;background:#7bb39b}
  #rbox .bar s{position:absolute;top:-3px;bottom:-3px;width:6px;margin-left:-3px;background:#1f2a33;border-radius:3px}
  #rbox .list{font-size:22px;text-align:center;line-height:1.5;margin:6px 0 10px}
  #rbox .hint{font-size:13px;color:#7a848c;margin-top:10px}
  #rbox table{width:100%;border-collapse:collapse;font-size:15px;margin:4px 0 12px}
  #rbox td{padding:4px 6px;border-top:1px dashed rgba(31,42,51,.14)}
  #rbox td:first-child{width:28px;color:#7a848c}
  #rbox td.t{text-align:right;font-variant-numeric:tabular-nums;font-weight:600}
  #rbox tr.me td{background:#fff3d6}
  #rdelta{position:fixed;left:50%;top:calc(max(14px,env(safe-area-inset-top)) + 74px);transform:translateX(-50%);z-index:23;display:none;font:700 30px Fredoka,sans-serif;padding:6px 18px;border-radius:14px;color:#fff;font-variant-numeric:tabular-nums;pointer-events:none}
  #rdelta.good{background:#2f8f5b}#rdelta.bad{background:#c8453d}#rdelta.in{animation:rdin .28s ease-out}
  @keyframes rdin{from{transform:translateX(-50%) translateY(-14px) scale(.8);opacity:0}}
  #rboost{position:fixed;inset:0;z-index:19;display:none;pointer-events:none;background:radial-gradient(ellipse at center,transparent 58%,rgba(255,190,70,.38) 100%)}
  #rsetup{position:fixed;left:14px;top:max(14px,env(safe-area-inset-top));bottom:14px;width:min(380px,calc(100vw - 28px));z-index:25;display:none;flex-direction:column;padding:16px;overflow:auto}
  #rsetup.on{display:flex}
  body.khr-setup #mini,body.khr-setup #sign,body.khr-setup #chips,body.khr-setup .rh,body.khr-setup #owwal,body.khr-setup #owhud,body.khr-setup #owact,body.khr-setup #owjob,body.khr-setup #bbtn,body.khr-setup #bikebtn,body.khr-setup .hb,body.khr-setup #stick{display:none!important}
  #rsetup .head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}
  #rsetup .head .btn{background:#fff;color:#1f2a33;border:2px solid rgba(31,42,51,.14);min-height:36px;padding:4px 12px;font-size:14px}
  #rsetup .body{flex:1;min-height:0;overflow:auto;margin:0 -8px;padding:0 8px 6px}
  #rsetup label b{font-weight:500;color:#1f2a33;margin-left:8px}
  #rsetup .seg.pics{display:grid;grid-template-columns:repeat(5,1fr)}
  #rsetup .seg button.pic{aspect-ratio:1;min-height:0;width:100%;padding:0;border-radius:12px;border:3px solid transparent;transition:transform .12s}
  #rsetup .seg button.pic.on{border-color:#e0a030}
  #rsetup .seg.two button{flex:1}
  #rsetup .seg button.sw{height:36px}
  #rsetup #rstart{background:#c8553d;flex:1.6}
  #rsetup details summary{cursor:pointer;font-weight:600;padding:4px 0}
  #rsetup h2{margin:0;font-size:26px}
  #rsetup p{margin:2px 0 10px;color:#4a5560;font-size:14px}
  #rsetup label{display:block;font-size:13px;color:#5b6670;margin:8px 0 4px}
  #rsetup input{width:100%;font:500 17px Fredoka,sans-serif;padding:8px 12px;border-radius:10px;border:2px solid rgba(31,42,51,.14);background:#fff}
  #rsetup .seg{display:flex;flex-wrap:wrap;gap:6px;padding:3px;border-radius:12px}
  #rsetup .seg.f{outline:3px solid #e3a63b}
  #rsetup .seg button{appearance:none;border:2px solid rgba(31,42,51,.14);background:#fff;border-radius:999px;font:500 14px Fredoka,sans-serif;padding:5px 11px;cursor:pointer;color:#1f2a33;min-height:36px}
  #rsetup .seg button.on{border-color:#1f2a33;background:#1f2a33;color:#fbf6ea}
  #rsetup .seg button.sw{width:36px;padding:0}
  #rsetup .seg button.sw.on{outline:3px solid #e3a63b;outline-offset:1px;border-color:#fff}
  #rsetup .row2{display:flex;gap:8px;margin-top:10px}
  #rsetup .row2 .btn{flex:1}
  #rsetup .top{font-size:13px;margin-top:12px}
  #rsetup .top td{padding:2px 4px}
  #rcount{position:fixed;inset:0;z-index:28;display:none;align-items:center;justify-content:center;font:600 120px Fredoka,sans-serif;color:#fbf6ea;text-shadow:0 6px 30px rgba(31,42,51,.45);pointer-events:none}
  #runbtn{width:100%;margin-top:8px;font-size:17px;font-weight:600;padding:12px 22px;min-height:48px;background:#c8553d}
  `;
  css.textContent += '@media (orientation:portrait) and (max-width:700px){#rsetup{top:auto;opacity:.999;max-height:52vh;bottom:max(8px,env(safe-area-inset-bottom));padding:12px 14px}#rsetup h2{font-size:20px}#rsetup .head{margin-bottom:6px}#rsetup .row2{margin-top:8px}#rsetup label{margin:5px 0 3px}}';
  // fingers instead of keys: one line of list, big buttons by the right thumb, no key hints
  css.textContent += `.touch #rkeys{display:none!important}.touch #mini{width:98px;height:98px;border-width:4px}
  .touch #rlist{width:auto;max-width:calc(100vw - 134px);padding:9px 12px;pointer-events:auto;font-size:15px}
  .touch #rlist:not(.open) .row{display:none}.touch #rlist:not(.open) .row.cur{display:flex;font-weight:600}.touch #rlist:not(.open) .money{margin-top:3px;padding-top:3px;border:0;font-size:13px;font-weight:500;color:#5b6670}
  .touch #ract,.touch #owact{right:14px;bottom:calc(max(18px,env(safe-area-inset-bottom)) + 66px);min-height:60px;padding:12px 20px;font-size:18px;border-radius:20px;background:#c8553d;color:#fff;max-width:62vw}
  .touch #bikebtn{min-height:54px;padding:10px 18px;font-size:16px;border-radius:18px}
  .touch #rtaxi{bottom:calc(max(18px,env(safe-area-inset-bottom)) + 138px);min-height:48px;padding:8px 16px;font-size:15px}
  .touch #rvoi{right:14px;bottom:calc(max(18px,env(safe-area-inset-bottom)) + 196px);min-height:50px;font-size:16px}
  .touch #rpause{min-height:44px}.touch #rtoast div{white-space:normal;max-width:78vw;text-align:center}
  .touch #sign{bottom:calc(max(18px,env(safe-area-inset-bottom)) - 6px);left:14px;transform:none;padding:5px 12px}.touch #sign b{font-size:15px}.touch #sign span{display:none}
  .touch #rbox .opt{min-height:56px;font-size:17px}
  .touch.running #hud{display:none}.touch #rtime{left:14px;transform:none;font-size:24px;padding:7px 14px 8px;min-width:104px}.touch #rtime small{font-size:11px}
  .touch #rlist{top:calc(max(14px,env(safe-area-inset-top)) + 66px)}.touch #rdelta{top:calc(max(14px,env(safe-area-inset-top)) + 150px);font-size:27px}
  .touch #rpause#rpause{left:132px;top:max(14px,env(safe-area-inset-top));font-size:16px;min-width:48px}.touch #rmenu#rmenu{right:14px;top:calc(max(14px,env(safe-area-inset-top)) + 110px);min-height:44px;font-size:15px}
  .touch #rtoast{top:calc(max(14px,env(safe-area-inset-top)) + 200px)}
  .touch #hud .hb{min-height:40px}#rbox .bq{display:block;font-size:46px;line-height:1.1}@media(max-width:600px){#rbox .bq{font-size:27px;letter-spacing:-5px}#rbox .grid .opt{padding:10px 4px}}`;
  document.head.appendChild(css);
  const el = (tag, id, cls, html) => { const e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; if (html != null) e.innerHTML = html; document.body.appendChild(e); return e; };
  const hDelta = el('div', 'rdelta', 'rh'), hBoost = el('div', 'rboost', 'rh'), hTime = el('div', 'rtime', 'rh chip'), hList = el('div', 'rlist', 'rh chip'), hKeys = el('div', 'rkeys', 'rh chip'), hStam = el('div', 'rstam', 'rh', '<i></i>'), hSpill = el('div', 'rspill', 'rh chip', 'Kaffet<b><i></i></b>');
  const hVoi = el('button', 'rvoi', 'rh chip');
  const hToast = el('div', 'rtoast', 'rh'), hAct = el('button', 'ract', 'rh chip'), hTaxi = el('button', 'rtaxi', 'rh chip', '🚕 Taxi (X)'), hMemo = el('div', 'rmemo', 'rh');
  const modal = el('div', 'rmodal', '', '<div id="rbox" class="chip"></div>'), box = modal.firstElementChild;
  if (isTouch) { hList.addEventListener('click', () => hList.classList.toggle('open')); setTimeout(() => { for (const id of ['ract', 'rtaxi', 'rvoi', 'owact', 'bikebtn', 'bbtn']) { const e = document.getElementById(id); if (!e) continue; const strip = () => { const t = e.textContent, n = t.replace(/ \((Space|F|X|G|M|R)\)/g, ''); if (n !== t) e.textContent = n; }; new MutationObserver(strip).observe(e, { childList: true, characterData: true, subtree: true }); strip(); } }, 0); }
  const setup = el('div', 'rsetup', 'chip'), countEl = el('div', 'rcount');
  const toast = (msg, ms) => { const d = document.createElement('div'); d.className = 'chip'; d.textContent = msg; if (ms) d.style.animationDuration = ms + 'ms'; hToast.appendChild(d); setTimeout(() => d.remove(), ms || 3200); while (hToast.children.length > 3) hToast.firstChild.remove(); };
  window.__toast = toast;

  // ---------------------------------------------------------------- sounds
  const tone = (f, t0, d, type = 'sine', v = .08) => { const a = audio.ctx; if (!a || !audio.on) return; const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + t0; o.type = type; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(audio.master); o.start(t); o.stop(t + d + .05); };
  const sfx = {
    ok: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .08, .25, 'triangle', .07)),
    coin: () => { tone(1319, 0, .12, 'square', .03); tone(1760, .08, .25, 'square', .03); },
    bad: () => { tone(180, 0, .25, 'sawtooth', .05); tone(150, .1, .3, 'sawtooth', .05); },
    tick: () => tone(880, 0, .08, 'triangle', .05),
    go: () => tone(1175, 0, .5, 'triangle', .08),
    ring: () => { for (let i = 0; i < 4; i++) { tone(1320, i * .22, .1, 'square', .025); tone(1180, i * .22 + .1, .1, 'square', .025); } },
    pay: () => { tone(988, 0, .08, 'triangle', .05); tone(1319, .07, .15, 'triangle', .05); },
    win: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, i * .11, .35, 'triangle', .08)),
  };

  // ---------------------------------------------------------------- world pieces: markers, stall, bridge, voi zones, checkpoints
  const iconTex = new Map();
  const iconOf = (emo, bg) => {
    const k = emo + bg; if (iconTex.has(k)) return iconTex.get(k);
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    x.fillStyle = 'rgba(31,42,51,.25)'; x.beginPath(); x.arc(64, 68, 54, 0, 7); x.fill();
    x.fillStyle = bg || '#fbf6ea'; x.beginPath(); x.arc(64, 62, 54, 0, 7); x.fill(); x.lineWidth = 6; x.strokeStyle = '#e3a63b'; x.stroke();
    x.font = '64px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(emo, 64, 66);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; iconTex.set(k, t); return t;
  };
  const beacon = (emo) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: iconOf(emo), depthTest: false, sizeAttenuation: false, transparent: true })); s.scale.set(.075, .075, 1); s.renderOrder = 999; s.visible = false; scene.add(s); return s; };
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xe3a63b, transparent: true, opacity: .55, depthWrite: false, side: THREE.DoubleSide });
  const groundRing = r => { const m = new THREE.Mesh(new THREE.RingGeometry(r - .35, r, 40).rotateX(-Math.PI / 2), ringMat); m.visible = false; m.renderOrder = 2; scene.add(m); return m; };

  // torghandel: a little market stall with flowers on Kungsholms torg
  const stallP = (() => { const t = M.targets.flowers.p; let best = null, bd = 1e9; for (let r = 0; r < 40; r += 2) for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283, x = t[0] + Math.cos(a) * r, y = t[1] + Math.sin(a) * r; const nr = nearestRoad(x, y, [0]); if (inBuildingQ(x, y) || (nr && nr.d < nr.w / 2 + 2.5)) continue; const nr1 = nearestRoad(x, y, [1]); const d = r + (nr1 ? nr1.d * .5 : 5); if (d < bd) { bd = d; best = [x, y]; } } return best || findFree(t[0], t[1]); })();
  M.targets.flowers.p = stallP;
  {
    const [x, y] = stallP, g = hAt(x, y), parts = [];
    for (const sx of [-1.3, 1.3]) for (const sz of [-.8, .8]) parts.push([new THREE.CylinderGeometry(.05, .05, 2.3, 6).translate(sx, 1.15, sz), () => col('#6b4f3a')]);
    parts.push([new THREE.BoxGeometry(2.8, .1, 1.7).translate(0, .85, 0), () => col('#b98a5b')]);
    parts.push([new THREE.BoxGeometry(2.8, .75, .06).translate(0, .45, .82), () => col('#8f6a46')]);
    for (let i = 0; i < 6; i++) { const ax = -1.2 + i * .48; parts.push([new THREE.BoxGeometry(.48, .06, 2.1).translate(ax, 2.35 - (i % 2) * .02, 0).rotateX(0), () => col(i % 2 ? '#f4efe3' : '#c8553d')]); }
    const bunch = [], FL = ['#e85d75', '#f2c230', '#f4f1ea', '#c8553d', '#b07ad9', '#f39bb0'];
    for (let i = 0; i < 12; i++) { const bx = -1.1 + (i % 6) * .44, bz = i < 6 ? -.35 : .35; parts.push([new THREE.CylinderGeometry(.16, .13, .28, 10).translate(bx, 1.04, bz), () => col('#5d7c8a')]); bunch.push([bx, bz, FL[i % FL.length]]); }
    for (let i = 0; i < 6; i++) for (const sz of [-1.05, 1.05]) parts.push([new THREE.BoxGeometry(.48, .22, .02).translate(-1.2 + i * .48, 2.24, sz), () => col(i % 2 ? '#e9e2d2' : '#a8402f')]);
    const c = document.createElement('canvas'); c.width = 512; c.height = 96; const cx = c.getContext('2d'); cx.fillStyle = '#2f5a45'; cx.fillRect(0, 0, 512, 96); cx.fillStyle = '#f7efd9'; cx.font = '600 52px Fredoka, sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('Torghandel · Blommor', 256, 52);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(merged(parts), new THREE.MeshLambertMaterial({ vertexColors: true })); m.castShadow = true;
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .45), new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide })); sg.position.set(0, 2.62, .88);
    const grp = new THREE.Group(); grp.add(m, sg); { const fg = TREES.flower(), lg = TREES.tuft(26, .30, .10, 9), fm = new THREE.InstancedMesh(fg, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), bunch.length * 2), lm = new THREE.InstancedMesh(lg, new THREE.MeshLambertMaterial({ color: 0x55743a, vertexColors: true, side: THREE.DoubleSide }), bunch.length), X = new THREE.Matrix4(); bunch.forEach(([bx, bz, c], i) => { for (const k of [0, 1]) { X.makeRotationY(i + k * 1.3).scale(new THREE.Vector3(1.05, .8, 1.05)).setPosition(bx, 1.06 + k * .05, bz); fm.setMatrixAt(i * 2 + k, X); fm.setColorAt(i * 2 + k, col(c)); } X.makeRotationY(i).setPosition(bx, 1.12, bz); lm.setMatrixAt(i, X); }); grp.add(fm, lm); } grp.position.set(x, g, -y);
    const nr = nearestRoad(x, y, [0, 1]); if (nr) grp.rotation.y = Math.atan2(nr.cx - x, -(nr.cy - y)) * -1 + Math.PI; scene.add(grp);
    const e = [x - 1.5, y, x + 1.5, y]; e.tree = 1; // small obstacle
  }

  // S:t Eriksbron, straight on from S:t Eriksgatan: the bridge itself is drawn by decks.js, here is the finish gate on it
  const DKE = K.DK.D.find(d => d.n === 'Sankt Eriksbron'), E0 = DKE.p[0], E1 = DKE.p[DKE.p.length - 1], BL = Math.hypot(E1[0] - E0[0], E1[1] - E0[1]), bdx = (E1[0] - E0[0]) / BL, bdy = (E1[1] - E0[1]) / BL;
  const bridge = { x: E0[0], y: E0[1], dx: bdx, dy: bdy, len: BL, w: DKE.w, finishL: 16, d: DKE };
  {
    const FL = bridge.finishL, W = 17, g = new THREE.Group(), c0 = K.DK.at(E0[0] + bdx * FL, E0[1] + bdy * FL), hF = (c0 ? c0[0].z : 17) + .02; g.position.set(E0[0], 0, -E0[1]); g.rotation.y = -Math.atan2(bdx, bdy); // local -z runs along the bridge
    const parts = []; for (const sx of [-1, 1]) parts.push([new THREE.BoxGeometry(.4, 4.6, .4).translate(sx * W / 2, hF + 2.3, -FL), () => col('#2f5a45')]); parts.push([new THREE.BoxGeometry(W + .8, .25, .3).translate(0, hF + 4.65, -FL), () => col('#2f5a45')]);
    const m = new THREE.Mesh(merged(parts), new THREE.MeshLambertMaterial({ vertexColors: true })); m.castShadow = m.receiveShadow = true; g.add(m);
    const c = document.createElement('canvas'); c.width = 1024; c.height = 160; const x = c.getContext('2d'); x.fillStyle = '#2f5a45'; x.fillRect(0, 0, 1024, 160); x.fillStyle = '#f7efd9'; x.font = '600 84px Fredoka, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('MÅL', 512, 84);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const banner = new THREE.Mesh(new THREE.PlaneGeometry(W, 1.4), new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide })); banner.position.set(0, hF + 3.9, -FL); g.add(banner);
    const lineC = document.createElement('canvas'); lineC.width = 256; lineC.height = 32; const lx = lineC.getContext('2d'); for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { lx.fillStyle = (i + j) % 2 ? '#1f2a33' : '#fbf6ea'; lx.fillRect(i * 16, j * 16, 16, 16); }
    const line = new THREE.Mesh(new THREE.PlaneGeometry(W - 1, 1).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(lineC) })); line.position.set(0, hF + .07, -FL); g.add(line); scene.add(g);
  }
  const onBridge = (x, y) => { if (K.getLvl && Math.hypot(x - pos.x, y - pos.y) < 1 && K.getLvl() !== DKE) return -99; const qx = x - bridge.x, qy = y - bridge.y; return qx * bdx + qy * bdy; };

  // Voi parking zones next to junctions, and the scooters standing in them
  const zones = [];
  const laneP = []; for (const l of (D.plan && D.plan.surf) || []) for (let i = 2; i < l.length; i += 2) laneP.push([l[i], l[i + 1], l[1] / 2 + 1.4]);
  const onLane = (x, y) => laneP.some(q => Math.abs(q[0] - x) < 4 && Math.hypot(q[0] - x, q[1] - y) < q[2] + .6); // not on the cycle track
  {
    const J = (D.junctions || []).slice().sort((a, b) => hash(Math.round(a[0] * 3 + a[1] * 7)) - hash(Math.round(b[0] * 3 + b[1] * 7)));
    for (const j of J) {
      if (zones.some(z => Math.hypot(z.x - j[0], z.y - j[1]) < 70)) continue;
      const nr = nearestRoad(j[0] + 12, j[1] + 9, [0]); if (!nr) continue;
      const ux = (j[0] + 12 - nr.cx) / (nr.d || 1), uy = (j[1] + 9 - nr.cy) / (nr.d || 1), clear = (x, y) => { const el = Math.hypot(nr.ex, nr.ey) || 1, ex = nr.ex / el, ey = nr.ey / el; for (const u of [-2, 0, 2]) for (const v of [-1, 0, 1]) { const px = x + ex * u - ey * v, py = y + ey * u + ex * v; if (K.asphAt(px, py) || inBuildingQ(px, py) || !K.pip(K.shore, px, py)) return false; } if (onLane(x, y)) return false; let lo = 1e9, hi = -1e9; for (const u of [-2.2, 0, 2.2]) for (const v of [-1.1, 1.1]) { const g = hAt(x + ex * u - ey * v, y + ey * u + ex * v); lo = Math.min(lo, g); hi = Math.max(hi, g); } if (hi - lo > .22) return false; return true; };
      let x, y, ok = false; for (const along of [0, 6, -6, 12, -12, 18, -18]) { const el = Math.hypot(nr.ex, nr.ey) || 1; for (const s of [1, -1]) for (let o = nr.w / 2 - 1; o < nr.w / 2 + 9 && !ok; o += .5) { x = nr.cx + ux * o * s + nr.ex / el * along; y = nr.cy + uy * o * s + nr.ey / el * along; ok = clear(x, y); } if (ok) break; } // on the pavement, never in the street
      if (!ok) continue;
      zones.push({ x, y, a: Math.atan2(nr.ex, -nr.ey) });
    }
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
    x.strokeStyle = '#f26961'; x.lineWidth = 10; x.setLineDash([22, 12]); x.strokeRect(8, 8, 240, 112); x.setLineDash([]); x.fillStyle = 'rgba(242,105,97,.18)'; x.fillRect(8, 8, 240, 112);
    x.fillStyle = '#f26961'; x.font = '700 64px Fredoka, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('P', 128, 66);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const zm = new THREE.InstancedMesh(new THREE.PlaneGeometry(4.4, 2.2).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: t, transparent: true, depthWrite: false }), zones.length);
    zones.forEach((z, i) => { K.M4.compose(K.V3.set(z.x, hAt(z.x, z.y) + .04, -z.y), K.Q4.setFromAxisAngle(K.Y_UP, z.a), K.S3.set(1, 1, 1)); zm.setMatrixAt(i, K.M4); });
    zm.renderOrder = 1; scene.add(zm);
  }
  const VOI_GEO = merged([
    [new THREE.BoxGeometry(.18, .07, .82).translate(0, .12, 0), () => col('#f26961')],
    [new THREE.CylinderGeometry(.12, .12, .07, 12).rotateZ(Math.PI / 2).translate(0, .12, .44), () => col('#2b2f33')],
    [new THREE.CylinderGeometry(.12, .12, .07, 12).rotateZ(Math.PI / 2).translate(0, .12, -.42), () => col('#2b2f33')],
    [new THREE.CylinderGeometry(.03, .03, 1.0, 8).rotateX(-.2).translate(0, .62, .5), () => col('#f26961')],
    [new THREE.BoxGeometry(.5, .04, .04).translate(0, 1.1, .6), () => col('#2b2f33')],
    [new THREE.BoxGeometry(.12, .06, .04).translate(0, .98, .62), () => col('#fff6d8')]]);
  const voiMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const scooters = []; const MAXV = 300;
  const voiIM = new THREE.InstancedMesh(VOI_GEO, voiMat, MAXV); voiIM.castShadow = true; voiIM.count = 0; scene.add(voiIM);
  const refreshVoi = () => { let n = 0; for (const s of scooters) { if (s.hidden) continue; K.M4.compose(K.V3.set(s.x, hAt(s.x, s.y), -s.y), K.Q4.setFromAxisAngle(K.Y_UP, s.a), K.S3.set(1, 1, 1)); voiIM.setMatrixAt(n++, K.M4); } voiIM.count = n; voiIM.instanceMatrix.needsUpdate = true; };
  const placeScooters = () => { scooters.length = 0; for (const z of zones) { const n = rnd() < .25 ? 0 : 1 + Math.floor(rnd() * 2.4); for (let i = 0; i < n && scooters.length < MAXV; i++) { const o = (i - (n - 1) / 2) * .7; scooters.push({ x: z.x + Math.cos(z.a) * o, y: z.y - Math.sin(z.a) * o, a: z.a + Math.PI / 2 + (rnd() - .5) * .3 }); } } refreshVoi(); };
  placeScooters();
  const voiMesh = new THREE.Mesh(VOI_GEO, voiMat); voiMesh.visible = false; voiMesh.position.y = -.17; player.add(voiMesh);

  // run: four big gates along the quay, numbered, the next one glowing
  const RUNCPS = M.runCps; // västerut längs vattnet, sen rakt norrut på S:t Eriksgatan
  // dressed like a real fun run: a portal over the path at the start and where the bike waits, beach flags in between
  const gateTex = (txt, w = 1024, h = 176, bg = '#173f6b') => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = '#f2c230'; x.fillRect(0, h - 14, w, 14); x.fillStyle = '#fff'; x.font = `700 ${Math.round(h * .62)}px Fredoka, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, w / 2, h * .48, w - 30); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const portalGeo = (() => { const p = [], al = () => col('#b9bec2'), tube = (x, y, z, l, ax) => { const g = new THREE.CylinderGeometry(.025, .025, l, 6); if (ax) g.rotateZ(Math.PI / 2); p.push([g.translate(x, y, z), al]); };
    for (const s of [-1, 1]) { for (const u of [-.14, .14]) for (const v of [-.14, .14]) tube(s * 3 + u, 1.85, v, 3.7); for (let h = .2; h < 3.6; h += .34) { p.push([new THREE.BoxGeometry(.3, .022, .022).rotateZ(.75 * (Math.round(h / .34) % 2 ? 1 : -1)).translate(s * 3, h, .14), al], [new THREE.BoxGeometry(.3, .022, .022).rotateZ(.75 * (Math.round(h / .34) % 2 ? -1 : 1)).translate(s * 3, h, -.14), al]); }
      p.push([new THREE.BoxGeometry(.95, .07, .95).translate(s * 3, .05, 0), () => col('#3a3e42')], [new THREE.BoxGeometry(.5, .2, .34).translate(s * 3.05, .18, .3), () => col('#8d8a83')]); }
    for (const v of [-.14, .14]) { tube(0, 3.72, v, 6.28, 1); tube(0, 2.78, v, 6.0, 1); } return merged(p); })();
  const flagGeo = (() => { const p = [], sh = new THREE.Shape(); sh.moveTo(0, .55); sh.lineTo(0, 3.1); sh.bezierCurveTo(.03, 3.75, .55, 3.75, .78, 3.2); sh.bezierCurveTo(.86, 2.6, .74, 1.4, .58, .75); sh.lineTo(0, .55);
    for (const s of [-1, 1]) { const g = new THREE.ShapeGeometry(sh, 10); g.scale(s, 1, 1).translate(s * 2.35, 0, 0); p.push([g, () => col(s < 0 ? '#173f6b' : '#f2c230')], [new THREE.CylinderGeometry(.018, .024, 3.3, 6).translate(s * 2.33, 1.65, 0), () => col('#2b2f33')], [new THREE.CylinderGeometry(.26, .28, .07, 14).translate(s * 2.33, .04, 0), () => col('#2b2f33')]);
      for (const [x, z] of [[1.95, 1.6], [1.95, -1.6]]) p.push([new THREE.ConeGeometry(.13, .46, 12).translate(s * x, .25, z), () => col('#e8641c')], [new THREE.BoxGeometry(.32, .03, .32).translate(s * x, .02, z), () => col('#e8641c')], [new THREE.CylinderGeometry(.058, .08, .1, 12).translate(s * x, .31, z), () => col('#f4f1ea')]); }
    return merged(p.map(([g, c]) => [g.index ? g : g, c])); })();
  const cpMeshes = RUNCPS.map((p, i) => {
    const nx = RUNCPS[Math.min(i + 1, RUNCPS.length - 1)], pv = RUNCPS[Math.max(i - 1, 0)]; let dx = nx[0] - pv[0], dy = nx[1] - pv[1], first = i === 0, last = i === RUNCPS.length - 1;
    { const J = D.jog || []; let bd = 1e9; for (let k = 0; k < J.length - 3; k += 2) { const ax = J[k] / 10, ay = J[k + 1] / 10, ex = J[k + 2] / 10 - ax, ey = J[k + 3] / 10 - ay, l2 = ex * ex + ey * ey || 1, t = Math.max(0, Math.min(1, ((p[0] - ax) * ex + (p[1] - ay) * ey) / l2)), d = Math.hypot(ax + ex * t - p[0], ay + ey * t - p[1]); if (d < bd) { bd = d; const s = ex * dx + ey * dy < 0 ? -1 : 1; if (d < 8 && l2 > .01) { dx = ex * s; dy = ey * s; } } } } // square to the path itself
    const g = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x000000, side: THREE.DoubleSide }), m = new THREE.Mesh(first || last ? portalGeo : flagGeo, mat); m.castShadow = true; g.add(m);
    if (first || last) for (const s of [0, 1]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(6.0, 1.03), new THREE.MeshLambertMaterial({ map: gateTex(first ? 'START' : 'VÄXLING') })); b.position.set(0, 3.25, s ? .17 : -.17); b.rotation.y = s ? 0 : Math.PI; g.add(b); }
    g.position.set(p[0], hAt(p[0], p[1]), -p[1]); g.rotation.y = Math.PI - Math.atan2(dx, dy); g.visible = false; g.userData.mat = mat; scene.add(g); return g;
  });
  const gateBeacon = beacon('🏁');

  // coins on the pavements (20 kr each)
  const coinGeo = new THREE.CylinderGeometry(.32, .32, .07, 18).rotateX(Math.PI / 2), coinMat = new THREE.MeshLambertMaterial({ color: 0xf2c230, emissive: 0x6b4a00 });
  let coins = [];
  const placeCoins = () => { for (const c of coins) scene.remove(c.m); coins = []; const pts = Object.values(M.targets).map(t => t.p).concat([M.home.door]); for (let i = 0; i < 14; i++) { const a = pts[i % pts.length], b = pts[(i * 3 + 1) % pts.length], f = .2 + rnd() * .6; const [x, y] = findFree(a[0] + (b[0] - a[0]) * f + (rnd() - .5) * 80, a[1] + (b[1] - a[1]) * f + (rnd() - .5) * 80); const m = new THREE.Mesh(coinGeo, coinMat); m.position.set(x, hAt(x, y) + .8, -y); m.visible = false; scene.add(m); coins.push({ x, y, m }); } };

  // grocery stores: any of them will do
  const STORES = (D.signsAll || []).filter(q => q[3] === 'shop:supermarket' || (q[3] === 'shop:convenience' && /ica|coop|hemköp|lidl|willys|tempo|matöppet|city gross/i.test(q[2]))).map(q => ({ name: q[2].replace(/\s*[-–,].*$/, ''), p: findFree(q[0], q[1]), sign: [q[0], q[1]] }));
  const storeBeacons = STORES.map(() => beacon('🛒'));
  const nearestStore = (x, y) => { let b = STORES[0], bd = 1e9; for (const s of STORES) { const d = Math.hypot(s.p[0] - x, s.p[1] - y); if (d < bd) { bd = d; b = s; } } return b; };

  // make every target a spot you can actually stand on
  for (const k of ['preem', 'mamma']) M.targets[k].p = findFree(M.targets[k].p[0], M.targets[k].p[1]);
  // the coffee walk: a bench on the quay a short stroll from Preem
  {
    // walk along the shoreline to a spot ~65 m from Preem, step 2.4 m in from the edge, and put a bench there facing the water
    const b0 = M.targets.preem.p, sh = K.shore; let best = null, bd = 1e9;
    for (let i = 0; i < sh.length; i++) { const a = sh[i], b = sh[(i + 1) % sh.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .5) continue;
      for (let t = 0; t < L; t += 1.5) { const x = a[0] + (b[0] - a[0]) * t / L, y = a[1] + (b[1] - a[1]) * t / L, d = Math.hypot(x - b0[0], y - b0[1]); if (d < 45 || d > 95) continue;
        let nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L; if (!K.pip(sh, x + nx * 2.4, y + ny * 2.4)) { nx = -nx; ny = -ny; }
        const bx = x + nx * 2.4, by = y + ny * 2.4; if (!K.pip(sh, bx, by) || inBuildingQ(bx, by)) continue;
        const nr = nearestRoad(bx, by, [0]); if (nr && nr.d < nr.w / 2 + 2) continue;
        const sc = Math.abs(d - 65) + (bx > b0[0] ? 25 : 0); // prefer the promenade westwards, towards the city hall view
        if (sc < bd) { bd = sc; best = { x: bx, y: by, a: Math.atan2(-nx, -ny) }; } } } // heading towards the water
    if (best) {
      M.bench = [best.x, best.y]; M.benchA = best.a;
      const g = merged([[new THREE.BoxGeometry(1.8, .07, .45).translate(0, .45, 0), () => col('#8a6a4a')], [new THREE.BoxGeometry(1.8, .3, .06).translate(0, .78, -.24), () => col('#8a6a4a')], [new THREE.BoxGeometry(.08, .45, .45).translate(-.8, .22, 0), () => col('#33373b')], [new THREE.BoxGeometry(.08, .45, .45).translate(.8, .22, 0), () => col('#33373b')]]);
      const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })); m.position.set(best.x, hAt(best.x, best.y), -best.y); m.rotation.y = Math.PI - best.a; m.castShadow = true; scene.add(m);
    } else M.bench = findFree(b0[0] - 65, b0[1] + 8);
  }

  // the moving van waits on Kungsholms Strand by the bridge; the last box comes out of it
  const VAN = (() => { const want = [bridge.x - bdx * 22 + bdy * 14, bridge.y - bdy * 22 - bdx * 14]; const nr = nearestRoad(want[0], want[1], [0]); if (!nr) return { x: want[0], y: want[1], a: 0 }; const ux = (want[0] - nr.cx) / (nr.d || 1), uy = (want[1] - nr.cy) / (nr.d || 1); return { x: nr.cx + ux * (nr.w / 2 - 1.3), y: nr.cy + uy * (nr.w / 2 - 1.3), a: Math.atan2(nr.ex, -nr.ey), ux, uy }; })();
  {
    const t = CAR_TYPES[6] || CAR_TYPES[0], g = new THREE.Group();
    const b = new THREE.Mesh(t.m.body, new THREE.MeshLambertMaterial({ vertexColors: true, color: 0xf6f3ea })), d = new THREE.Mesh(t.m.det, carDetMat); b.castShadow = true; g.add(b, d);
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#e3a63b'; x.fillRect(0, 0, 512, 128); x.fillStyle = '#1f2a33'; x.font = '700 64px Fredoka, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('FLYTT 📦', 256, 68);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
    for (const sx of [-1, 1]) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(2.2, .55), new THREE.MeshLambertMaterial({ map: tx })); pl.position.set(sx * 1.0, 1.55, -.6); pl.rotation.y = sx * Math.PI / 2; g.add(pl); }
    const boxes = new THREE.Mesh(new THREE.BoxGeometry(.6, .45, .45), new THREE.MeshLambertMaterial({ color: 0xc79a63 })); for (const [bx, by, bz] of [[-.4, .25, -2.9], [.35, .25, -2.95], [0, .7, -2.9]]) { const m = boxes.clone(); m.position.set(bx, by, bz); m.rotation.y = bx; g.add(m); }
    g.position.set(VAN.x, hAt(VAN.x, VAN.y), -VAN.y); g.rotation.y = VAN.a; scene.add(g); K.addBox && K.addBox(VAN.x, VAN.y, VAN.a, 2.6, 1.05);
    const fx = Math.sin(VAN.a), fy = -Math.cos(VAN.a); VAN.back = findFree(VAN.x - fx * 4 + (VAN.ux || 0) * 1.5, VAN.y - fy * 4 + (VAN.uy || 0) * 1.5);
  }

  // ---------------------------------------------------------------- missions
  const LINES = {
    home: 'Kungsklippan 14. Här har jag bott, och här börjar rundan.',
    flowers: 'Blommor från torghandeln på Kungsholms torg. Mamma Fia blir alltid glad.',
    food: 'Veckohandlingen. Oftast på ICA Kvantum vid Scheelegatan.',
    mamma: 'Söndagsmiddag hos Mamma Fia. Alltid efterrätt, alltid för mycket mat.',
    run: 'Löprundan. Västerut längs vattnet på Norr Mälarstrand.',
    box: 'Sista lådan. Tack för alla år, Kungsholmen.',
    bridge: 'Över bron. Nästa kapitel: Vasastan.',
  };
  const FIVE = ['food', 'mamma', 'run'];
  const DEF = [
    { id: 'flowers', icon: '💐', title: 'Blommor från torghandeln', p: () => M.targets.flowers.p, r: 6.5 },
    { id: 'food', icon: '🛒', title: 'Handla mat (valfri butik)', p: () => nearestStore(pos.x, pos.y).p, r: 10, multi: true },
    { id: 'mamma', icon: '🍲', title: 'Söndagsmiddag hos Mamma Fia', p: () => M.targets.mamma.p, r: 7, sub: () => (!S.have.flowers || !S.have.food) ? 'ta med blommor och mat' : (S.cream && !S.have.cream ? 'glöm inte grädden' : '') },
    { id: 'run', icon: '🏃', title: 'Löprundan längs vattnet', p: () => S.cp > 0 && S.cp < RUNCPS.length ? RUNCPS[S.cp] : RUNCPS[0], r: 7, sub: () => S.cp > 0 ? `${S.cp}/${RUNCPS.length}` : '' },
    { id: 'box', icon: '📦', title: 'Sista flyttlådan ur flyttbilen', p: () => VAN.back, r: 8, lock: () => !FIVE.every(k => S.done[k]) },
    { id: 'bridge', icon: '🌉', title: 'Över S:t Eriksbron', p: () => [bridge.x + bdx * bridge.finishL, bridge.y + bdy * bridge.finishL], r: 0, lock: () => !S.done.box },
  ];
  const byId = Object.fromEntries(DEF.map(d => [d.id, d]));
  DEF.forEach(d => { d.beacon = beacon(d.icon); d.ring = groundRing(d.id === 'bridge' ? 7 : 3.2); });

  const needCream = () => S.cream && !S.have.cream && S.done.food && !S.done.mamma;
  const storeWanted = () => !S.done.food || needCream();
  let S = null;
  // every gate in a row gives a burst of speed that grows; standing still or walking loses it
  const boost = i => { S.combo = (S.combo || 0) + 1; S.boost = 1.5 + S.combo * .5; S.boostK = 1.28 + Math.min(3, S.combo) * .1; [0, 1, 2].forEach(k => tone(660 * Math.pow(1.19, S.combo) * (1 + k * .25), k * .06, .22, 'triangle', .07)); if (i > 0) toast(`💨 ${S.combo} i rad! Fart!`); };
  const boostTick = dt => { if (!S || !S.boost) { ride.boost = 1; hBoost.style.display = 'none'; return; } S.boost -= dt; if (K.getSpeed() < 3 && S.boost < 1.2) S.combo = 0; if (S.boost <= 0 || !onFootFree()) S.boost = 0; const k = Math.min(1, S.boost * 1.5); ride.boost = 1 + (S.boostK - 1) * k; hBoost.style.display = 'block'; hBoost.style.opacity = k; };
  const freshState = (name, look) => ({ name, look, t: 0, money: 160, swish: false, done: {}, have: {}, cp: 0, cpT: 0, spill: 0, ticket: false, voiPass: false, cream: false, track: [], trackT: 0, penalty: 0, splits: [], events: { mamma: 12, granne: 95 }, finished: false });
  const avail = d => !S.done[d.id] && !(d.lock && d.lock());
  const onFootFree = () => !ride.on && !ride.voi && !ride.taxi && !ride.bus;
  const memo = (id, extra) => { const d = byId[id] || { icon: '🏠', title: 'Hemma' }; hMemo.innerHTML = `<div class="ic">${d.icon}</div><b>${extra || d.title}</b><span>${LINES[id] || ''}</span>`; hMemo.style.display = 'block'; clearTimeout(memo.t); memo.t = setTimeout(() => hMemo.style.display = 'none', 3600); };
  // plus or minus against the record: the same stop, whatever order it was done in, is compared as "stops done so far"
  const recSplits = () => { const g = store.get('khr_ghost4', null); return g && g.sp && g.sp.length ? g.sp : null; };
  const showDelta = () => { const sp = recSplits(), n = S.splits.length; if (!sp || !sp[n - 1]) return; const d = S.t - sp[n - 1][1], ok = d <= 0; hDelta.textContent = `${ok ? '−' : '+'}${Math.abs(d).toFixed(1).replace('.', ',')} s`; hDelta.className = 'rh ' + (ok ? 'good' : 'bad'); hDelta.style.display = 'block'; void hDelta.offsetWidth; hDelta.classList.add('in'); clearTimeout(showDelta.t); showDelta.t = setTimeout(() => { hDelta.style.display = 'none'; }, 4200); S.delta = d; };
  const complete = id => { S.done[id] = true; S.splits.push([id, S.t]); showDelta(); sfx.ok(); memo(id); renderList(); K.drawMini(); if (charOf()) charOf().smile && (charOf().smile(true), setTimeout(() => charOf() && charOf().smile(false), 2500)); };
  const charOf = () => K.parts && K.parts.char;
  const penalty = (s, why) => { S.t += s; S.penalty += s; sfx.bad(); toast(`+${s} s ${why || ''}`.trim()); };

  // money: pay, or get a swish from mamma (costs time)
  const pay = (amount, what, then) => {
    if (S.money >= amount) { S.money -= amount; sfx.pay(); toast(`${what}: −${kr(amount)}`); renderList(); then && then(); return true; }
    openModal({ title: 'Pengarna räcker inte', text: `${what} kostar ${kr(amount)}, du har ${kr(S.money)}.${S.swish ? ' Leta mynt på trottoarerna, de är värda 20 kr styck.' : ''}`, opts: S.swish ? [{ label: 'Okej', pick: closeModal }] : [
      { label: '📱 Få en swish av Mamma Fia (150 kr)', sub: '+15 s, bara en gång', pick: () => { S.swish = true; S.money += 150; penalty(15, 'Mamma Fia swishade'); closeModal(); pay(amount, what, then); } },
      { label: 'Avbryt', pick: closeModal }] });
    return false;
  };

  // ---------------------------------------------------------------- modal helper (keyboard, gamepad and touch)
  let MOD = null;
  function openModal(o) {
    MOD = o; window.__modalOpen = true; modal.classList.add('on');
    box.innerHTML = `<h2>${o.title || ''}</h2>${o.text ? `<p>${o.text}</p>` : ''}${o.html || ''}<div class="${o.grid ? 'grid' : 'opts'}${o.shelf ? ' shelf' : ''}" style="${o.grid ? `grid-template-columns:repeat(${o.cols || 3},1fr)` : ''}"></div>${o.hint ? `<div class="hint">${o.hint}</div>` : ''}`;
    const wrap = box.querySelector('.grid,.opts'); MOD.btns = [];
    (o.opts || []).forEach((op, i) => { const b = document.createElement('button'); b.className = 'opt'; b.innerHTML = `${op.label}${op.sub ? `<small>${op.sub}</small>` : ''}`; if (op.disabled) b.disabled = true; b.addEventListener('click', () => !b.disabled && op.pick(b, i)); wrap.appendChild(b); MOD.btns.push(b); });
    MOD.sel = MOD.btns.findIndex(b => !b.disabled); hilite();
    if (o.open) o.open(box);
  }
  function hilite() { if (!MOD) return; MOD.btns.forEach((b, i) => b.classList.toggle('sel', i === MOD.sel)); }
  function closeModal() { MOD && MOD.close && MOD.close(); MOD = null; modal.classList.remove('on'); window.__modalOpen = false; }
  addEventListener('keydown', e => {
    if (!MOD) return;
    if (MOD.key && MOD.key(e.code)) { e.preventDefault(); return; }
    const n = MOD.btns.length; if (!n) return;
    const cols = MOD.grid ? (MOD.cols || 3) : 1, mv = d => { let i = MOD.sel; for (let k = 0; k < n; k++) { i = (i + d + n) % n; if (!MOD.btns[i].disabled) break; } MOD.sel = i; hilite(); };
    if (e.code === 'ArrowDown') mv(cols); else if (e.code === 'ArrowUp') mv(-cols); else if (e.code === 'ArrowRight') mv(1); else if (e.code === 'ArrowLeft') mv(-1);
    else if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') { const b = MOD.btns[MOD.sel]; if (b && !b.disabled) b.click(); }
    else if (/^Digit[1-9]$/.test(e.code)) { const b = MOD.btns[+e.code.slice(5) - 1]; if (b && !b.disabled) b.click(); }
    else return;
    e.preventDefault();
  }, true);

  // ---------------------------------------------------------------- the interactions
  const PRODUCTS = [['🥛', 'Mjölk'], ['🥐', 'Kanelbullar'], ['🥒', 'Gurka'], ['☕', 'Kaffe'], ['🌭', 'Falukorv'], ['🥚', 'Ägg'], ['🧈', 'Smör'], ['🍌', 'Bananer'], ['🍝', 'Pasta'], ['🍞', 'Knäckebröd'], ['🧀', 'Ost'], ['🍓', 'Sylt'], ['🍎', 'Äpplen'], ['🐟', 'Lax'], ['🥔', 'Potatis'], ['🍅', 'Tomater'], ['🥕', 'Morötter'], ['🧃', 'Juice']];
  // Mamma Fia's bike waits at the end of the run, for the long straight up to the bridge
  const mammaBike = () => { const L = window.__bikes && window.__bikes.list; if (!L || !L.length) return; const e = RUNCPS[RUNCPS.length - 1], q = RUNCPS[RUNCPS.length - 2], l = Math.hypot(e[0] - q[0], e[1] - q[1]) || 1, m = [e[0] + (e[0] - q[0]) / l * 7, e[1] + (e[1] - q[1]) / l * 7];
    const b = L.filter(q => !q.hidden).sort((p, q) => Math.hypot(p.x - m[0], p.y - m[1]) - Math.hypot(q.x - m[0], q.y - m[1]))[0]; if (!b) return; const f = findFree(m[0], m[1]); b.x = f[0]; b.y = f[1]; b.a = Math.PI - .4; window.__bikes.refresh();
    setTimeout(() => { if (RUN.active) toast(`🚲 Mamma Fias cykel står här. Ta den upp till bron! (${keyName('F')})`, 4200); }, 1400); };
  const ACT = {
    flowers() {
      const B = [['🌷', 'Tulpaner', 79, '#f39bb0'], ['🌼', 'Ranunkler', 99, '#f2c230'], ['🌹', 'Rosor', 129, '#c8553d']];
      openModal({ title: '💐 Torghandeln', text: 'Vilken bukett ska mamma få?', cols: 3, grid: true,
        opts: B.map(([e, n, p, c]) => ({ label: `<span class="bq">${e}${e}${e}</span><span style="display:block">${n}</span><span style="display:block;font-size:13px;color:#5b6670">${kr(p)}</span>`, pick: () => { closeModal(); pay(p, n, () => { S.have.flowers = true; ride.carry.flowers = true; complete('flowers'); }); } })) });
    },
    food(store) {
      // the checkout belt: your things roll past among other people's; grab yours when they pass the bag
      seed = 21; const pool = PRODUCTS.slice().sort(() => rnd() - .5), list = pool.slice(0, 3);
      if (S.cream && !S.have.cream) list.push(['🍶', 'Grädde']);
      const others = pool.slice(4, 10), left = new Set(list.map(q => q[1]));
      let queue = [], items = [], spawnT = 0, raf = 0, last = performance.now(), speed = 230, shift = 0;
      const refill = () => { const mine = list.filter(q => left.has(q[1])); const mix = mine.concat(others.sort(() => rnd() - .5).slice(0, Math.max(2, 5 - mine.length))).sort(() => rnd() - .5); queue.push(...mix); };
      const note = () => `📝 ${list.map(q => left.has(q[1]) ? q[1] : `<s>${q[1]}</s>`).join(' · ')}`;
      const grab = (it) => {
        if (!it) { const z = belt.clientWidth / 2; it = items.filter(i => !i.gone).sort((a, b) => Math.abs(a.x + 30 - z) - Math.abs(b.x + 30 - z))[0]; if (!it || Math.abs(it.x + 30 - z) > 60) { sfx.tick(); return; } }
        if (left.has(it.n)) { left.delete(it.n); it.gone = true; it.el.classList.add('got'); sfx.coin(); box.querySelector('.note').innerHTML = note(); if (!left.size) finish(); }
        else { it.el.classList.remove('bad'); void it.el.offsetWidth; it.el.classList.add('bad'); penalty(2, 'inte din vara'); }
      };
      let belt = null;
      const finish = () => { cancelAnimationFrame(raf); setTimeout(() => { closeModal(); pay(72, 'Matkassen', () => { S.have.food = true; ride.carry.bag = true; if (list.some(q => q[1] === 'Grädde')) S.have.cream = true; complete('food'); }); }, 250); };
      openModal({ title: `🛒 ${store ? store.name : 'Kassan'}`, text: 'Dina varor rullar förbi på bandet bland andras. Ta dina när de passerar påsen!', html: `<div class="note">${note()}</div><div class="belt"><div class="scan">🛍️</div></div>`, hint: pad.on ? 'Tryck ✕ eller A när din vara är vid påsen, eller klicka på varan' : 'Tryck Space när din vara är vid påsen, eller klicka på varan', opts: [{ label: '🛍️ Ta varan!', pick: () => grab() }],
        key: c => { if (c === 'Space' || c === 'Enter') grab(); return true; },
        open: bx => {
          belt = bx.querySelector('.belt'); refill();
          const step = now => {
            const dt = Math.min(.05, (now - last) / 1000); last = now; shift += speed * dt; belt.style.backgroundPosition = `${shift}px 0`;
            if ((spawnT -= dt) < 0) { spawnT = .42; if (!queue.length) refill(); const [e, n] = queue.shift(); const el = document.createElement('div'); el.className = 'bitem'; el.innerHTML = `${e}<small>${n}</small>`; belt.appendChild(el); const it = { e, n, x: -70, el }; el.addEventListener('pointerdown', ev => { ev.preventDefault(); if (!it.gone) grab(it); }); items.push(it); }
            for (const it of items) { it.x += speed * dt; it.el.style.transform = `translateX(${it.x}px)${it.gone ? ' translateY(-30px) scale(.5)' : ''}`; }
            items = items.filter(it => { if (it.x > belt.clientWidth + 10 || (it.gone && it.x > belt.clientWidth / 2 + 80)) { it.el.remove(); return false; } return true; });
            speed = Math.min(290, speed + dt * 8);
            raf = requestAnimationFrame(step);
          };
          raf = requestAnimationFrame(step);
        }, close: () => cancelAnimationFrame(raf) });
    },
    mamma() {
      if (!S.have.flowers || !S.have.food) { openModal({ title: '🍲 Mamma Fia', text: `”Hej älskling! Har du inte med dig ${!S.have.flowers && !S.have.food ? 'blommor och maten' : !S.have.flowers ? 'blommor' : 'maten'}?”`, opts: [{ label: 'Oj, jag fixar det', pick: closeModal }] }); return; }
      if (S.cream && !S.have.cream) { openModal({ title: '🍲 Mamma Fia', text: '”Och grädden då?” Köp grädde i en matbutik först.', opts: [{ label: 'Jag springer!', pick: closeModal }] }); return; }
      // dessert: whisk the cream, alternate left and right
      let n = 0, last = null; const need = 12;
      const step = side => { if (side === last) return; last = side; n++; sfx.tick(); const b = box.querySelector('.bar i'); if (b) b.style.width = Math.min(100, n / need * 100) + '%'; const w = box.querySelector('.whisk'); if (w) w.style.transform = `rotate(${side === 'L' ? -25 : 25}deg)`; if (n >= need) { closeModal(); ride.carry.flowers = ride.carry.bag = false; S.money += 50; toast('”Gud vad gott!” Mamma Fia stoppar en femtiolapp i fickan: +50 kr'); complete('mamma'); } };
      openModal({ title: '🍲 Söndagsmiddag hos Mamma Fia', text: 'Mamma Fia blir glad för blommorna. Nu ska grädden vispas till efterrätten!', html: `<div class="list"><span class="whisk" style="display:inline-block;transition:transform .08s">🥣</span></div><div class="bar"><i style="left:0;width:0%"></i></div>`, hint: isTouch ? 'Tryck växelvis på knapparna så snabbt du kan' : pad.on ? 'Växla vänster och höger på styrkorset' : 'Växla ← och → så snabbt du kan',
        opts: [{ label: '⬅️ Vispa', pick: () => step('L') }, { label: 'Vispa ➡️', pick: () => step('R') }], cols: 2, grid: true,
        key: c => { if (c === 'ArrowLeft' || c === 'KeyA') step('L'); else if (c === 'ArrowRight' || c === 'KeyD') step('R'); return true; } });
    },
    box() { S.have.box = true; ride.carry.box = true; if (ride.on) window.__dropBike(); toast('Bär lådan över S:t Eriksbron! Ingen cykel eller Voi med lådan.'); complete('box'); },
  };

  // ---------------------------------------------------------------- HUD: list, prompt, minimap
  function renderList() {
    if (!S) return;
    let h = '', cur = DEF.find(d => avail(d));
    for (const d of DEF) {
      const lk = d.lock && d.lock(), dn = S.done[d.id], sub = !dn && !lk && d.sub ? d.sub() : '';
      h += `<div class="row${dn ? ' done' : lk ? ' lock' : ''}${d === cur ? ' cur' : ''}"><i>${dn ? '✓' : d.icon}</i>${d.title}${sub ? `<em>${sub}</em>` : ''}</div>`;
      if (d.id === 'mamma' && S.cream && !S.have.cream && !S.done.mamma) h += `<div class="row"><i>🥛</i>Grädde (valfri matbutik)</div>`;
    }
    h += `<div class="money"><span>Plånbok</span><span>${kr(S.money)}</span></div>`;
    hList.innerHTML = h;
  }
  const PADKEY = { Space: 'A', F: 'B', X: 'X', M: 'Y', Esc: 'Start' }, PSKEY = { Space: '✕', F: '○', X: '□', M: '△', Esc: 'Options' };
  const keyName = k => pad.on ? (pad.ps ? PSKEY : PADKEY)[k] || k : k;
  const keysLine = () => pad.on ? `${keyName('Space')} gör · ${keyName('F')} cykel/Voi · ${keyName('X')} taxi · ${keyName('M')} karta · R2 spring · ${keyName('Esc')} paus` : 'Space gör · F cykel/Voi · X taxi · M karta · Shift spring · R börja om · Esc paus';
  let prompt = null;
  hAct.addEventListener('click', () => doAct());
  function doAct() {
    if (!RUN.active || MOD || !prompt) return;
    const p = prompt; prompt = null; hAct.style.display = 'none'; p.go();
  }
  const restart = () => { if (!RUN.active || !S) return; if (performance.now() - (restart.t || 0) > 1600 && !S.finished) { restart.t = performance.now(); toast('Tryck R en gång till för att börja om'); return; } restart.t = 0; nameDraft = S.name; endRun(false); startRun(); };
  addEventListener('keydown', e => { if (e.code === 'KeyR' && RUN.active && !e.repeat && (!MOD || S.finished) && S && !S.counting) { e.preventDefault(); restart(); } });
  addEventListener('keydown', e => { if (e.code === 'Space' && RUN.active && !MOD) { e.preventDefault(); doAct(); } });
  window.__miniExtra = (x, toMap, Rr) => {
    if (!RUN.active || !S) return;
    const dot = (p, emo) => { let [mx, my] = toMap(p[0], p[1]); const d = Math.hypot(mx, my); if (d > Rr) { mx *= Rr / d; my *= Rr / d; } x.fillStyle = '#fbf6ea'; x.beginPath(); x.arc(mx, my, 11, 0, 7); x.fill(); x.strokeStyle = '#e3a63b'; x.lineWidth = 3; x.stroke(); x.font = '13px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(emo, mx, my + 1); };
    for (const d of DEF) if (avail(d) && !d.multi) dot(d.p(), d.icon);
    if (storeWanted()) for (const st of STORES) if (Math.hypot(st.p[0] - pos.x, st.p[1] - pos.y) < 420) dot(st.p, needCream() ? '🥛' : '🛒');
    if (taxi.state && taxi.state !== 'driving' && taxi.x != null) dot([taxi.x, taxi.y], '🚕');
  };
  window.__bigExtra = (x, toMap) => {
    if (!RUN.active || !S) return;
    x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const z of zones) { const [mx, my] = toMap(z.x, z.y); x.fillStyle = 'rgba(242,105,97,.9)'; x.beginPath(); x.roundRect(mx - 11, my - 11, 22, 22, 5); x.fill(); x.fillStyle = '#fff'; x.font = '700 16px Fredoka, sans-serif'; x.fillText('P', mx, my + 1); }
    const pts = DEF.filter(d => avail(d) && !d.multi).map(d => [d.p(), d.icon, d.title]);
    if (storeWanted()) for (const st of STORES) pts.push([st.p, needCream() ? '🥛' : '🛒', '']);
    for (const [p, icon, title] of pts) { const [mx, my] = toMap(p[0], p[1]); x.fillStyle = '#fbf6ea'; x.beginPath(); x.arc(mx, my, 52, 0, 7); x.fill(); x.lineWidth = 9; x.strokeStyle = '#e3a63b'; x.stroke(); x.font = '58px sans-serif'; x.fillStyle = '#1f2a33'; x.fillText(icon, mx, my + 3); x.font = '600 52px Fredoka, sans-serif'; x.lineWidth = 12; x.strokeStyle = 'rgba(251,246,234,.95)'; x.strokeText(title, mx, my - 80); x.fillText(title, mx, my - 80); }
  };

  // ---------------------------------------------------------------- Voi
  let voiCostT = 0;
  const nearScooter = () => { let b = null, bd = 2.4; for (const s of scooters) { if (s.hidden) continue; const d = Math.hypot(s.x - pos.x, s.y - pos.y); if (d < bd) { bd = d; b = s; } } return b; };
  hVoi.addEventListener('click', () => window.__voiKey());
  let voiUiT = 0;
  const voiUI = dt => { if ((voiUiT -= dt) > 0) return; voiUiT = .25; const can = K.isPlaying() && !ride.on && !ride.bus && !ride.taxi && !MOD && (ride.voi || (!ride.carry.box && nearScooter())); hVoi.style.display = can ? 'block' : 'none'; if (can) hVoi.textContent = ride.voi ? '🛴 Parkera Voi (F)' : `🛴 Ta Voi${RUN.active && S && !S.voiPass ? ' (dagspass 49 kr)' : ''} (F)`; };
  window.__voiKey = () => {
    if (ride.taxi) { exitTaxi(); return true; }
    if (MOD || (RUN.active && S && S.frozen)) return true;
    if (ride.voi) { // park
      const z = zones.find(z => Math.hypot(z.x - pos.x, z.y - pos.y) < 7);
      if (!z && !RUN.active) { toast('🛴 Du kan bara parkera i en Voi-zon (röda P)'); sfx.bad(); return true; } // under rundan: var som helst
      const s = ride.voi.s; s.x = pos.x; s.y = pos.y; s.a = Math.PI - K.getHeading(); s.hidden = false; ride.voi = null; voiMesh.visible = false; refreshVoi();
      toast('Voi parkerad');
      return true;
    }
    if (ride.on || ride.bus || ride.taxi) return false;
    const s = nearScooter(); if (!s) return false;
    if (ride.carry.box) { toast('Flyttlådan går inte att ha på en Voi'); return true; }
    const go = () => { s.hidden = true; refreshVoi(); ride.voi = { s, slow: false, t: 0, dieAt: 1e9 }; voiMesh.visible = true; voiCostT = 0; };
    if (RUN.active && !S.voiPass) { if (!pay(49, 'Voi-dagspass', () => { S.voiPass = true; go(); })) return true; } else go();
    return true;
  };

  // ---------------------------------------------------------------- taxi: routes on the road graph
  const G = D.graph, GE = G.e.map((e, i) => { const p = []; for (let k = 0; k < e.p.length; k += 2) p.push([e.p[k], e.p[k + 1]]); const c = cumOf(p); return { i, a: e.a, b: e.b, p, c, L: c[c.length - 1], ow: e.ow }; });
  const egrid = new Map(); GE.forEach(e => { for (let k = 0; k < e.p.length - 1; k++) gridAdd(egrid, e.p[k][0], e.p[k][1], e.p[k + 1][0], e.p[k + 1][1], [e, k]); });
  const adj = G.n.map(() => []); GE.forEach(e => { adj[e.a].push([e, 1]); if (!e.ow) adj[e.b].push([e, -1]); });
  const adjAll = G.n.map(() => []); GE.forEach(e => { adjAll[e.a].push([e, 1]); adjAll[e.b].push([e, -1]); });
  const snapG = (x, y) => {
    let best = null;
    for (let r = 0; r < 4 && !best; r++) {
      const cand = r === 0 ? near(egrid, x, y) : GE.flatMap(e => e.p.slice(0, -1).map((_, k) => [e, k])).filter(([e, k]) => Math.abs(e.p[k][0] - x) < 200 * r && Math.abs(e.p[k][1] - y) < 200 * r);
      for (const [e, k] of cand) { const a = e.p[k], b = e.p[k + 1], ex = b[0] - a[0], ey = b[1] - a[1], l2 = ex * ex + ey * ey || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / l2)); const qx = a[0] + ex * t, qy = a[1] + ey * t, d = Math.hypot(x - qx, y - qy); if (!best || d < best.d) best = { e, s: e.c[k] + Math.sqrt(l2) * t, x: qx, y: qy, d }; }
      if (r === 0 && !cand.length) continue;
    }
    return best;
  };
  const sub = (e, s0, s1) => { const out = []; const rev = s1 < s0; const lo = Math.min(s0, s1), hi = Math.max(s0, s1); out.push(pathAt(e.p, e.c, lo).slice(0, 2)); for (let k = 0; k < e.p.length; k++) if (e.c[k] > lo && e.c[k] < hi) out.push(e.p[k]); out.push(pathAt(e.p, e.c, hi).slice(0, 2)); return rev ? out.reverse() : out; };
  function route(A, B, strict = true) {
    const ad = strict ? adj : adjAll;
    if (A.e === B.e && (B.s >= A.s || !A.e.ow || !strict)) return sub(A.e, A.s, B.s);
    const N = G.n.length, dist = new Float64Array(N).fill(Infinity), prev = new Array(N), done = new Uint8Array(N), heap = [];
    const push = (n, d) => { heap.push([d, n]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    // leave A forwards to b, or backwards to a when two-way
    dist[A.e.b] = A.e.L - A.s; prev[A.e.b] = ['start', 1]; push(A.e.b, dist[A.e.b]);
    if (!A.e.ow || !strict) { if (A.s < dist[A.e.a]) { dist[A.e.a] = A.s; prev[A.e.a] = ['start', -1]; push(A.e.a, A.s); } }
    while (heap.length) { const [d, n] = pop(); if (done[n]) continue; done[n] = 1; for (const [e, dir] of ad[n]) { const m = dir > 0 ? e.b : e.a, nd = d + e.L; if (nd < dist[m]) { dist[m] = nd; prev[m] = [e, dir, n]; push(m, nd); } } }
    // arrive at B from a (forwards) or from b (backwards when two-way)
    const viaA = dist[B.e.a] + B.s, viaB = (!B.e.ow || !strict) ? dist[B.e.b] + (B.e.L - B.s) : Infinity;
    if (!isFinite(viaA) && !isFinite(viaB)) return strict ? route(A, B, false) : null;
    let n = viaA <= viaB ? B.e.a : B.e.b; const tail = viaA <= viaB ? sub(B.e, 0, B.s) : sub(B.e, B.e.L, B.s);
    const segs = [];
    while (prev[n] && prev[n][0] !== 'start') { const [e, dir, from] = prev[n]; segs.push(dir > 0 ? e.p : e.p.slice().reverse()); n = from; }
    const head = prev[n][1] > 0 ? sub(A.e, A.s, A.e.L) : sub(A.e, A.s, 0);
    const pts = head.concat(...segs.reverse(), tail), out = [];
    for (const p of pts) if (!out.length || Math.hypot(p[0] - out[out.length - 1][0], p[1] - out[out.length - 1][1]) > .3) out.push(p);
    return out;
  }
  const routeLen = pts => { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; };
  const fare = L => Math.round(45 + L / 1000 * 20);
  // seconds until the taxi is at the pickup
  const taxiEta = () => { if (taxi.state === 'called') return taxi.wait + 9; if (taxi.state === 'arriving') { const rem = taxi.c[taxi.c.length - 1] - taxi.s; return rem / 20 + 1; } return 0; };
  const taxiType = CAR_TYPES.find((t, i) => i === 5) || CAR_TYPES[0];
  const taxiG = new THREE.Group(); { const b = new THREE.Mesh(taxiType.m.body, new THREE.MeshLambertMaterial({ vertexColors: true, color: 0xf2f2ee })), d = new THREE.Mesh(taxiType.m.det, carDetMat); b.castShadow = true; taxiG.add(b, d); taxiG.visible = false; scene.add(taxiG); }
  const taxi = { state: null };
  const setTaxiPath = pts => { const p = lanePath(pts); taxi.p = p.length > 1 ? p : pts; taxi.c = cumOf(taxi.p); taxi.s = 0; taxi.v = taxi.v || 0; };
  function callTaxi() {
    if (ride.taxi) { exitTaxi(); return; }
    if (taxi.state === 'waiting' && !MOD) { if (Math.hypot(taxi.x - pos.x, taxi.y - pos.y) < 7) enterTaxi(); else toast('🚕 Gå fram till taxin'); return; }
    if (!RUN.active || taxi.state || ride.bus || MOD) return;
    if (ride.carry.box) { toast('📦 Flyttlådan får inte plats i taxin. Bär den över bron!'); sfx.bad(); return; }
    if (S.money < 50) { toast(`Du har inte råd med taxi (från 45 kr). Leta mynt på trottoarerna!`); return; }
    const A = snapG(pos.x, pos.y); if (!A) return;
    taxi.pick = A; taxi.state = 'called'; taxi.wait = 4; taxi.x = null; toast('🚕 Taxi beställd. Den är på väg!'); sfx.tick();
  }
  hTaxi.addEventListener('click', callTaxi);
  addEventListener('keydown', e => { if (e.code === 'KeyX' && !MOD) callTaxi(); });
  function taxiTick(dt) {
    if (!taxi.state) { taxiG.visible = false; return; }
    if (taxi.state === 'called') {
      if ((taxi.wait -= dt) > 0) return;
      // appear 180-320 m away and drive to the pickup
      let tries = 0, pts = null;
      while (tries++ < 20 && !pts) { const n = G.n[Math.floor(rnd() * G.n.length)], d = Math.hypot(n[0] - taxi.pick.x, n[1] - taxi.pick.y); if (d < 120 || d > 260) continue; const A = snapG(n[0], n[1]); if (A) { const r = route(A, taxi.pick); if (r && routeLen(r) < 700) pts = r; } }
      if (!pts) pts = [[taxi.pick.x + 60, taxi.pick.y], [taxi.pick.x, taxi.pick.y]];
      setTaxiPath(pts); taxi.state = 'arriving'; taxi.v = 12; taxiG.visible = true;
    }
    if (taxi.state === 'arriving' || taxi.state === 'driving' || taxi.state === 'leaving') {
      const rem = taxi.c[taxi.c.length - 1] - taxi.s;
      // brake for the end and for sharp bends ahead
      const h0 = pathAt(taxi.p, taxi.c, taxi.s), h1 = pathAt(taxi.p, taxi.c, taxi.s + 14), bend = Math.acos(Math.max(-1, Math.min(1, h0[2] * h1[2] + h0[3] * h1[3])));
      const vmax = taxi.state === 'driving' ? 38 : 24, vt = Math.min(vmax, bend > .5 ? 12 : vmax, Math.sqrt(2 * 9 * Math.max(0, rem - 1)) + .5);
      taxi.v += Math.max(-14 * dt, Math.min(9 * dt, vt - taxi.v)); taxi.s = Math.min(taxi.c[taxi.c.length - 1], taxi.s + taxi.v * dt);
      const f = pathAt(taxi.p, taxi.c, taxi.s + 1.6), r = pathAt(taxi.p, taxi.c, taxi.s - 1.6), x = (f[0] + r[0]) / 2, y = (f[1] + r[1]) / 2, hx = f[0] - r[0], hy = f[1] - r[1];
      taxi.x = x; taxi.y = y; taxi.hx = hx; taxi.hy = hy;
      taxi.z = K.hGo(x, y, Math.atan2(hx, hy)); taxiG.position.set(x, taxi.z, -y); taxiG.rotation.y = Math.PI - Math.atan2(hx, hy); taxiG.visible = true;
      if (taxi.state === 'driving') { pos.x = x; pos.y = y; { const q = K.LV.surf(x, y, taxi.z + .3); K.setLvl(q.d, q.z); } K.setHeading(Math.atan2(hx, hy)); }
      if (rem < .3) {
        if (taxi.state === 'arriving') { taxi.state = 'waiting'; taxi.v = 0; toast('🚕 Taxin är här!'); sfx.tick(); }
        else if (taxi.state === 'driving') { arriveTaxi(); }
        else { taxi.state = null; taxiG.visible = false; }
      }
    }
  }
  function enterTaxi() {
    if (taxi.state !== 'waiting' || ride.taxi || MOD) return;
    if (ride.carry.box) { toast('📦 Flyttlådan får inte plats i taxin. Bär den över bron!'); return; }
    const opts = [];
    const dests = DEF.filter(d => avail(d) && !d.multi).map(d => ({ d, p: d.p() }));
    if (storeWanted()) { const st = nearestStore(pos.x, pos.y); dests.push({ d: { icon: needCream() ? '🥛' : '🛒', title: `${st.name} (närmaste matbutik)` }, p: st.p }); }
    for (const { d, p } of dests) {
      const B = snapG(p[0], p[1]); if (!B) continue;
      const r = route(taxi.pick, B); if (!r) continue; const f = fare(routeLen(r));
      opts.push({ label: `${d.icon} ${d.title}`, sub: f > S.money ? `${kr(f)} · saknas ${kr(f - S.money)}` : kr(f), disabled: f > S.money, pick: () => { closeModal(); prompt = null; hAct.style.display = 'none'; hAct.blur(); taxi.f = f; setTaxiPath(r); taxi.state = 'driving'; taxi.v = 0; ride.taxi = taxi; player.visible = false; if (ride.on) window.__dropBike(); taxi.camWas = [K.getDist()]; K.setDist(34); K.setPitch(.85); toast(`🚕 Kliv ur när du vill: ${keyName('F')}`, 3200); } });
    }
    opts.sort((a, b) => parseInt(a.sub) - parseInt(b.sub));
    opts.push({ label: 'Avbryt, jag går', pick: () => { closeModal(); taxi.state = 'leaving'; const A = snapG(taxi.x, taxi.y); const n = G.n[Math.floor(rnd() * G.n.length)]; const r = route(A, snapG(n[0], n[1])); setTaxiPath(r && routeLen(r) > 60 ? r.slice(0, 40) : [[taxi.x, taxi.y], [taxi.x + taxi.hx * 30, taxi.y + taxi.hy * 30]]); } });
    openModal({ title: '🚕 Vart ska vi?', text: `Startavgift 45 kr + 20 kr/km. Du har ${kr(S.money)}.`, opts });
  }
  function exitTaxi() { // out before the end: you pay for the way you have come
    if (!ride.taxi || taxi.state !== 'driving') return; if (taxi.s < 12) { toast('Vänta tills taxin kommit i väg'); return; }
    taxi.f = Math.min(taxi.f, fare(taxi.s)); arriveTaxi();
  }
  function arriveTaxi() {
    ride.taxi = null; player.visible = true; K.setDist(taxi.camWas ? taxi.camWas[0] : 8.5); K.setPitch(.32);
    const nx = taxi.hy, ny = -taxi.hx, l = Math.hypot(nx, ny) || 1; K.putAt(taxi.x + nx / l * 4, taxi.y + ny / l * 4, taxi.z, { sidewalk: true }); K.snap();
    S.money -= taxi.f; sfx.pay(); toast(`Taxi: −${kr(taxi.f)}`); renderList();
    const n = G.n[Math.floor(rnd() * G.n.length)]; const A = snapG(taxi.x, taxi.y), r = A && route(A, snapG(n[0], n[1]));
    taxi.state = 'leaving'; setTaxiPath(r && r.length > 2 ? r.slice(0, 30) : [[taxi.x, taxi.y], [taxi.x + taxi.hx * 25, taxi.y + taxi.hy * 25]]); taxi.v = 3;
  }

  // ---------------------------------------------------------------- bus ticket
  window.__onBoard = () => {
    if (!RUN.active) return true;
    if (S.ticket) return true;
    if (S.money < 42) { toast('Du har inte råd med en SL-biljett (42 kr)'); return false; }
    S.money -= 42; S.ticket = true; sfx.pay(); toast('SL-biljett: −42 kr (gäller hela rundan)'); renderList(); return true;
  };

  // ---------------------------------------------------------------- events: mamma calls, a neighbour stops you
  let granne = null;
  function eventsTick(dt) {
    if (S.events.mamma && S.t > S.events.mamma && !MOD && !S.frozen) {
      S.events.mamma = 0;
      if (!S.done.mamma) { S.cream = true; sfx.ring(); openModal({ title: '📱 Mamma Fia ringer', text: '”Hej! Kan du ta med grädde till efterrätten också? Puss!”', opts: [{ label: 'Absolut!', pick: () => { closeModal(); renderList(); } }] }); }
    }
    if (S.events.granne && S.t > S.events.granne && !MOD && !S.frozen && onFootFree() && !(S.cp > 0 && !S.done.run)) {
      S.events.granne = 0;
      const look = { fig: Math.floor(rnd() * 15) };
      const av = buildAvatar(look); const h = K.getHeading(); const gx = pos.x + Math.sin(h) * 2.4, gy = pos.y + Math.cos(h) * 2.4; av.g.position.set(gx, hAt(gx, gy), -gy); av.g.rotation.y = Math.PI - (h + Math.PI); scene.add(av.g);
      granne = av; S.frozen = RUN.frozen = true; let n = 0;
      openModal({ title: '👋 En granne!', text: '”Men hej! Är det sant att du ska flytta? Till Vasastan?! Berätta!”', html: '<div class="bar"><i style="left:0;width:0%"></i></div>', hint: `Tryck ${keyName('Space')} snabbt för att vinka hejdå`, opts: [{ label: '👋 Vinka hejdå', pick: () => MOD && MOD.key('Space') }],
        key: c => { if (c === 'Space' || c === 'Enter') { n++; sfx.tick(); box.querySelector('.bar i').style.width = Math.min(100, n / 4 * 100) + '%'; if (n >= 4) done(); } return true; },
        open: () => { MOD.to = setTimeout(done, 3000); }, close: () => { clearTimeout(MOD.to); } });
      function done() { if (!MOD) return; closeModal(); S.frozen = RUN.frozen = false; toast('”Lycka till i Vasastan!”'); setTimeout(() => { scene.remove(av.g); granne = null; }, 2500); }
    }
  }

  // ---------------------------------------------------------------- ghost
  let ghost = null;
  const ghostOn = () => store.get('khr_ghost_on', true);
  function startGhost() {
    if (ghost) { scene.remove(ghost.av.g); ghost = null; }
    const g = store.get('khr_ghost4', null); if (!g || !ghostOn() || !g.tr || g.tr.length < 8) return;
    const av = buildAvatar(g.look, true); scene.add(av.g);
    const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); x.fillStyle = 'rgba(31,42,51,.55)'; x.beginPath(); x.roundRect(0, 8, 256, 48, 24); x.fill(); x.fillStyle = '#fbf6ea'; x.font = '600 30px Fredoka, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('👻 ' + (g.name || 'Rekord'), 128, 33);
    const t = new THREE.CanvasTexture(c); const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false })); sp.scale.set(2.6, .65, 1); sp.position.y = 2.7; sp.renderOrder = 998; av.g.add(sp);
    ghost = { av, tr: g.tr, name: g.name, walkT: 0 };
  }
  function ghostTick(dt) {
    if (!ghost) return;
    const tr = ghost.tr, i = Math.min(tr.length / 4 - 2, Math.floor(S.t / .25)); if (i < 0) return;
    const a = tr.slice(i * 4, i * 4 + 4), b = tr.slice(i * 4 + 4, i * 4 + 8); if (b.length < 4) { ghost.av.g.visible = false; return; }
    const f = Math.min(1, (S.t - i * .25) / .25), x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f;
    const sp = Math.hypot(b[0] - a[0], b[1] - a[1]) / .25; ghost.walkT += dt * Math.min(sp, 7.5) * 1.9;
    ghost.av.g.visible = a[3] !== 3 && Math.hypot(x - pos.x, y - pos.y) > 1.5; ghost.av.g.position.set(x, hAt(x, y) + (a[3] === 2 ? .17 : 0), -y); ghost.av.g.rotation.y = Math.PI - a[2];
    poseAvatar(ghost.av.parts, { walkT: ghost.walkT, speed: sp, bike: a[3] === 1, voi: a[3] === 2, carry: {}, dt, idleT: S.t });
  }

  // ---------------------------------------------------------------- leaderboard
  const top = () => store.get('khr_top4', []);
  const topTable = (hl, n = 10) => { const t = top(); if (!t.length) return '<p>Ingen har sprungit rundan än. Bli först!</p>'; return '<table>' + t.slice(0, n).map((r, i) => `<tr class="${r.id === hl ? 'me' : ''}"><td>${i + 1}</td><td>${esc(r.n)}</td><td class="t">${fmt(r.t)}</td></tr>`).join('') + '</table>'; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ---------------------------------------------------------------- setup screen: name + look (live preview in the world)
  const OPTA = [{ k: 'kon', label: 'Kön', vals: ['Man', 'Kvinna'] }, { k: 'ans', label: 'Ansikte', pic: 4, n: [5, 4], names: [['Ansikte 1', 'Ansikte 2', 'Ansikte 3', 'Ansikte 4', 'Ansikte 5'], ['Ansikte 1', 'Ansikte 2', 'Ansikte 3', 'Ansikte 4']] }, { k: 'hud', label: 'Hudton', sw: ['#efd0b4', '#dcae8c', '#b98862', '#8a5c3f', '#5e3d2b'], names: ['Ljusast', 'Ljus', 'Mellan', 'Mörk', 'Mörkast'] },
    { k: 'fris', label: 'Frisyr', pic: 0, names: [['Kort', 'Halvlångt', 'Lugg', 'Snaggat', 'Bakåtkammat'], ['Kort', 'Page', 'Långt', 'Hästsvans', 'Uppsatt']] }, { k: 'harf', label: 'Hårfärg', sw: ['#1f1b19', '#5a3b26', '#d8b878', '#b5522a', '#a9a7a3'], names: ['Svart', 'Brunt', 'Blont', 'Rött', 'Grått'] }, { k: 'skagg', label: 'Skägg', vals: ['Nej', 'Ja'], men: 1 },
    { k: 'kl', label: 'Kläder', pic: 2, names: [['Skjorta', 'Kofta', 'Träningsjacka', 'Jeansjacka', 'Kavaj'], ['Stickat', 'Kavaj', 'Blus och kjol', 'Skjorta', 'Skinnjacka']] }], optN = o => o.n ? o.n[look.kon] : o.pic != null ? 5 : (o.vals || o.sw).length;
  let OPTS = OPTA; const setOpts = () => { OPTS = OPTA.filter(o => !o.men || !look.kon); for (const o of OPTA) look[o.k] = Math.max(0, Math.min(optN(o) - 1, look[o.k] | 0)); }; // every row changes its own thing and nothing else
  let look = { kon: 0, ans: 0, skagg: 0, fris: 0, harf: 1, hud: 1, kl: 0, ...store.get('khr_look5', {}) }, focusRow = 0, nameDraft = store.get('khr_last', '');
  const homeSpot = () => { const d = M.home.door, nr = nearestRoad(d[0], d[1], [0]); const ux = nr ? (nr.cx - d[0]) / (nr.d || 1) : 0, uy = nr ? (nr.cy - d[1]) / (nr.d || 1) : -1; return { p: findFree(d[0] + ux * 2.2, d[1] + uy * 2.2), face: Math.atan2(ux, uy) }; };
  // the camera of the chooser: whole figure, jacket or face, and you can turn the character round
  const VIEW = { full: [4.1, .92, 34], body: [2.35, 1.22, 34], face: [1.35, 1.58, 34] }, view = { k: 'full', d: 4.1, h: .92, rot: 0, want: 0, base: 0, drag: null, dir: 0 };
  const viewFor = k => view.k = k === 'kl' ? 'body' : /^(fris|harf|hud|ans|skagg)$/.test(k) ? 'face' : 'full';
  const setupTick = dt => { for (const w of window.__walkList || []) if (!w.cr && Math.hypot(w.x - pos.x, w.y - pos.y) < 13) w.s = w.s > w.L / 2 ? 0 : w.L; // nobody walks into the picture
    const [d0, h, fov] = VIEW[view.k], d = d0 * (innerWidth < innerHeight ? { full: 1.62, body: 1.4, face: 1.35 }[view.k] : 1), // on a phone the panel takes the lower half: step back so head and feet both show
      f = Math.min(1, dt * 5); view.d += (d - view.d) * f; view.h += (h - view.h) * f; view.rot += (view.want - view.rot) * Math.min(1, dt * 9); K.setHeading(view.base + view.rot);
    const g = hAt(pos.x, pos.y), c = view.dir, x = pos.x + Math.sin(c) * view.d, y = pos.y + Math.cos(c) * view.d; window.__cine = { p: [x, y, g + view.h + view.d * .07], l: [pos.x, pos.y, g + view.h], fov: innerWidth < innerHeight ? fov * 1.25 : fov, keep: 1 }; };
  { const cv = K.renderer.domElement; cv.addEventListener('pointerdown', e => { if (RUN.setupOpen) view.drag = e.clientX; }); addEventListener('pointermove', e => { if (view.drag === null || !RUN.setupOpen) return; view.want += (e.clientX - view.drag) * -.012; view.drag = e.clientX; }); addEventListener('pointerup', () => { view.drag = null; }); }
  const setLookAll = () => { setOpts(); setLook(look); store.set('khr_look5', look); };
  const randomLook = () => { look.kon = Math.random() < .5 ? 0 : 1; for (const o of OPTA.slice(1)) look[o.k] = Math.floor(Math.random() * optN(o)); view.k = 'full'; view.want += Math.PI * 2; setLookAll(); };
  function renderSetup() {
    const pc = store.get('khr_count', 0) + 1, keep = setup.querySelector('.body') ? setup.querySelector('.body').scrollTop : 0;
    setOpts();
    setup.innerHTML = `<div class="head"><h2>Vem springer?</h2><button class="btn" id="rrand" title="Slumpa utseende">🎲 Slumpa</button></div>
      <div class="body"><input id="rname" maxlength="18" placeholder="Ditt namn (Spelare ${pc})" aria-label="Ditt namn" value="${esc(nameDraft)}">
      ${OPTS.map((o, i) => { const v = look[o.k], nm = j => o.pic != null ? o.names[look.kon][j] : o.vals ? o.vals[j] : o.names[j]; return `<label>${o.label}${o.vals ? '' : `<b>${nm(v)}</b>`}</label><div class="seg${o.pic != null ? ' pics' : ''}${o.vals ? ' two' : ''}${view.kb && i + 1 === focusRow ? ' f' : ''}" data-k="${o.k}">${Array.from({ length: optN(o) }, (_, j) => o.pic != null ? `<button class="pic${v === j ? ' on' : ''}" data-v="${j}" title="${nm(j)}" aria-label="${o.label}: ${nm(j)}" aria-pressed="${v === j}" style="background:url(assets/people/choices.jpg) ${j * 25}% ${(o.pic + look.kon) / 5 * 100}% / 500% 600% border-box"></button>` : o.sw ? `<button class="sw${v === j ? ' on' : ''}" data-v="${j}" style="background:${o.sw[j]}" title="${nm(j)}" aria-label="${o.label}: ${nm(j)}" aria-pressed="${v === j}"></button>` : `<button class="${v === j ? 'on' : ''}" data-v="${j}" aria-pressed="${v === j}">${nm(j)}</button>`).join('')}</div>`; }).join('')}
      <label>Spöke<b>din bästa runda springer bredvid</b></label><div class="seg two${view.kb && focusRow === OPTS.length + 1 ? ' f' : ''}" data-k="ghost"><button class="${ghostOn() ? 'on' : ''}" data-v="1">På</button><button class="${ghostOn() ? '' : 'on'}" data-v="0">Av</button></div>
      <details class="top"><summary>🏆 Topplista</summary>${topTable(null, 5)}<button class="btn" id="rclear" style="background:#8d98a1;min-height:34px;font-size:13px;padding:4px 10px">Rensa topplistan</button></details>
      <details class="top"><summary>🎮 Handkontroll</summary>Vänster spak går, ✕/A gör saker, ○/B cykel och Voi, □/X taxi, △/Y karta, R2 springer. Styrkors och ✕ fungerar här också.</details></div>
      <div class="row2"><button class="btn" id="rback">Tillbaka</button><button class="btn" id="rstart">Starta rundan</button></div>`;
    setup.querySelector('.body').scrollTop = keep;
    setup.querySelectorAll('.seg').forEach(sg => sg.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { const k = sg.dataset.k, v = +b.dataset.v; if (k === 'ghost') store.set('khr_ghost_on', !!v); else { look[k] = v; viewFor(k); setLookAll(); } focusRow = k === 'ghost' ? OPTS.length + 1 : OPTS.findIndex(o => o.k === k) + 1; view.kb = false; renderSetup(); })));
    setup.querySelector('#rrand').addEventListener('click', () => { randomLook(); focusRow = 1; view.kb = false; renderSetup(); });
    setup.querySelector('#rstart').addEventListener('click', startRun);
    setup.querySelector('#rback').addEventListener('click', () => { closeSetup(); if (RUN.season != null) { K.setSeason(RUN.season); RUN.season = null; } $('title').style.display = ''; });
    const cl = setup.querySelector('#rclear'); cl.addEventListener('click', () => { if (cl.dataset.c) { store.set('khr_top4', []); store.set('khr_ghost4', null); renderSetup(); } else { cl.dataset.c = 1; cl.textContent = 'Säker? Klicka igen'; } });
    const nm = setup.querySelector('#rname'); nm.addEventListener('focus', () => { view.k = 'full'; }); nm.addEventListener('input', () => { nameDraft = nm.value; }); nm.addEventListener('keydown', e => { e.stopPropagation(); if (e.code === 'Enter') startRun(); if (e.code === 'ArrowDown') { nm.blur(); focusRow = 1; renderSetup(); } }); nm.addEventListener('keyup', e => e.stopPropagation());
    if (focusRow === 0 && !isTouch) setTimeout(() => { nm.focus(); nm.setSelectionRange(nm.value.length, nm.value.length); }, 0);
    else if (focusRow > 0) { const f = setup.querySelector('.seg.f'); f && f.scrollIntoView && f.scrollIntoView({ block: 'nearest' }); }
  }
  const closeSetup = () => { setup.classList.remove('on'); RUN.setupOpen = false; document.body.classList.remove('khr-setup'); window.__cine = null; const c = K.camera; c.fov = innerWidth < innerHeight ? 68 : 55; c.updateProjectionMatrix(); };
  addEventListener('keydown', e => {
    if (!RUN.setupOpen || MOD) return;
    if (/^Arrow/.test(e.code)) view.kb = true; const rows = OPTS.length + 2; // 0 name, 1..5 looks, 6 ghost
    if (e.code === 'ArrowDown') focusRow = Math.min(rows, focusRow + 1); else if (e.code === 'ArrowUp') focusRow = Math.max(0, focusRow - 1);
    else if ((e.code === 'ArrowLeft' || e.code === 'ArrowRight') && focusRow >= 1 && focusRow <= OPTS.length) { const o = OPTS[focusRow - 1], n = optN(o); look[o.k] = (look[o.k] + (e.code === 'ArrowRight' ? 1 : n - 1)) % n; viewFor(o.k); setLookAll(); }
    else if ((e.code === 'ArrowLeft' || e.code === 'ArrowRight') && focusRow === OPTS.length + 1) store.set('khr_ghost_on', !ghostOn());
    else if ((e.code === 'Space' || e.code === 'Enter') && focusRow > 0) { e.preventDefault(); startRun(); return; }
    else return;
    e.preventDefault(); if (focusRow === rows) focusRow = rows - 1; renderSetup();
  });
  // the chooser stands on the quay of Norr Mälarstrand in the evening sun, with the City Hall behind
  const STAGE = [1563, -631.8], STAGE_CAM = -1.52;
  function openSetup() {
    RUN.setupOpen = true; RUN.setupWidth = () => { const r = setup.getBoundingClientRect(); return r.width < innerWidth * .75 ? Math.round(r.right) : 0; }; $('title').style.display = 'none';
    K.enterWorld(false); $('help').style.display = 'none'; document.body.classList.add('khr-setup');
    if (RUN.season == null) RUN.season = K.getSeason(); K.setSeason('sommar'); clock.t = 16.5; K.applyTime();
    pos.x = STAGE[0]; pos.y = STAGE[1]; K.resetLvl && K.resetLvl(); view.dir = STAGE_CAM; view.base = STAGE_CAM + .32; view.rot = view.want = 0; view.k = 'full'; view.d = 4.6; view.h = .92; K.snap();
    setOpts(); setLook(look); focusRow = 0; renderSetup(); setup.classList.add('on'); RUN.frozen = true; setupTick(.016);
  }
  const runBtn = document.createElement('button'); runBtn.className = 'btn'; runBtn.id = 'runbtn'; runBtn.textContent = '🎉 Spela Kungsholmen-rundan';
  $('go').after(runBtn); runBtn.addEventListener('click', () => { if (!$('go').disabled) openIntro(); });
  let introOn = false;
  async function openIntro() {
    if (introOn) return; introOn = true; $('title').style.display = 'none'; runBtn.blur();
    try { const { playIntro } = await import('./intro.js?v=72'); playIntro(K, () => { introOn = false; openSetup(); }); }
    catch (e) { introOn = false; openSetup(); }
  }
  addEventListener('keydown', e => { if ($('title').style.display === 'none') return; if (e.code === 'ArrowDown' || e.code === 'ArrowUp') { (document.activeElement === runBtn ? $('go') : runBtn).focus(); e.preventDefault(); } });

  // ---------------------------------------------------------------- run lifecycle
  function startRun() {
    const nmEl = setup.querySelector('#rname'), pc = store.get('khr_count', 0) + 1, name = ((nmEl && nmEl.value) || nameDraft || '').trim() || `Spelare ${pc}`; nameDraft = name;
    store.set('khr_last', name); store.set('khr_count', pc);
    closeSetup();
    seed = 7; S = freshState(name, { ...look });
    for (const k in ride.carry) delete ride.carry[k]; if (ride.on) window.__dropBike(); if (ride.voi) window.__voiKey(); ride.stamina = 1;
    placeScooters(); placeCoins(); taxi.state = null; taxiG.visible = false;
    const hs = homeSpot(); pos.x = hs.p[0]; pos.y = hs.p[1]; K.setHeading(hs.face + Math.PI / 2); K.setYaw(-(hs.face + Math.PI / 2)); K.setPitch(.32); K.setDist(isTouch ? 10 : 8.5); K.snap();
    clock.t = 12; K.applyTime(); if (RUN.season == null) RUN.season = K.getSeason(); K.setSeason('sommar'); // bright summer day for the party round
    RUN.active = true; RUN.frozen = true; S.counting = true;
    [hTime, hList, hKeys].forEach(e => e.style.display = 'block'); hTaxi.style.display = 'block'; $('help').style.display = 'none';
    hKeys.textContent = keysLine();
    renderList(); startGhost(); memo('home', 'Kungsklippan 14');
    $('chips').style.display = 'none'; document.querySelector('#bigbox .bh b').textContent = 'Kartan: dina uppdrag'; document.querySelector('#bigbox .hint').firstChild.textContent = 'Orange ringar är uppdrag, röda P är Voi-zoner. ';
    hPause.style.display = 'block'; document.body.classList.add('running'); hMenu.style.display = 'none'; applySound();
    if (!store.get('khr_intro', false)) { store.set('khr_intro', true); openModal({ title: 'Så spelar du', html: introHtml(), opts: [{ label: 'Kör!', pick: () => { closeModal(); countdown(); } }] }); return; }
    countdown();
  }
  function countdown() {
    let n = 3; clearInterval(countdown.iv); countEl.style.display = 'flex'; countEl.textContent = n; sfx.tick();
    const iv = countdown.iv = setInterval(() => { n--; if (n > 0) { countEl.textContent = n; sfx.tick(); } else { clearInterval(iv); countEl.textContent = 'Kör!'; sfx.go(); RUN.frozen = false; S.counting = false; setTimeout(() => countEl.style.display = 'none', 700); } }, 600);
  }
  function endRun(toFree) {
    ride.boost = 1; hBoost.style.display = hDelta.style.display = 'none';
    RUN.active = false; RUN.frozen = false; S = null; closeModal(); window.__cheer = false; crowd.cheer = false; arrow.visible = false; hPause.style.display = 'none'; document.body.classList.remove('running');
    [hTime, hList, hKeys, hStam, hSpill, hTaxi, hAct, hMemo].forEach(e => e.style.display = 'none');
    DEF.forEach(d => { d.beacon.visible = false; d.ring.visible = false; }); storeBeacons.forEach(b => b.visible = false); gateBeacon.visible = false; cpMeshes.forEach(m => m.visible = false); for (const c of coins) c.m.visible = false;
    for (const k in ride.carry) delete ride.carry[k];
    $('chips').style.display = ''; document.querySelector('#bigbox .bh b').textContent = 'Var vill du kliva ut?'; document.querySelector('#bigbox .hint').firstChild.textContent = 'Klicka var som helst på kartan, eller välj ett ställe ovanför.';
    if (ghost) { scene.remove(ghost.av.g); ghost = null; }
    if (ride.taxi) { ride.taxi = null; player.visible = true; } taxi.state = null; taxiG.visible = false;
    if (RUN.season != null && toFree) { K.setSeason(RUN.season); RUN.season = null; }
    if (toFree) { if (!isTouch) $('help').style.display = 'block'; hMenu.style.display = 'block'; } else openSetup();
  }
  const MEDALS = [[185, '🥇', 'Guld'], [225, '🥈', 'Silver'], [270, '🥉', 'Brons']];
  const fmtM = t => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  const medalLine = MEDALS.map(m => `${m[2]} under ${fmtM(m[0])}`).join(' · ');
  const medalOf = t => MEDALS.find(m => t < m[0]) || null;
  const SPLIT_NAME = { flowers: '💐 Blommor', food: '🛒 Handlat', mamma: '🍲 Mamma Fia', run: '🏃 Löprundan', preem: '☕ Kaffet', box: '📦 Flyttlådan', bridge: '🌉 Bron' };
  function finishRun() {
    S.finished = true; RUN.frozen = true; sfx.win(); confetti(); K.setDist(11); K.setPitch(.35); K.setYaw(Math.PI - K.getHeading()); window.__cheer = true; crowd.cheer = true;
    const id = Date.now(), rec = { id, n: S.name, t: S.t, kr: S.money, d: new Date().toISOString().slice(0, 16) };
    const rs = recSplits(); const list = top().concat([rec]).sort((a, b) => a.t - b.t).slice(0, 50); store.set('khr_top4', list);
    const place = list.findIndex(r => r.id === id) + 1, best = place === 1;
    if (best) store.set('khr_ghost4', { name: S.name, look: S.look, t: S.t, tr: S.track, sp: S.splits });
    const md = medalOf(S.t);
    let lost = null, won = null; const leg = (a, i) => a[i][1] - (i ? a[i - 1][1] : 0);
    const rows = S.splits.map(([k, t], i) => { const mine = leg(S.splits, i), d = rs && rs[i] ? t - rs[i][1] : null, dl = rs && rs[i] && rs[i][0] === k ? mine - leg(rs, i) : null; if (dl !== null) { if (!lost || dl > lost[1]) lost = [k, dl]; if (!won || dl < won[1]) won = [k, dl]; }
      return `<tr><td>${SPLIT_NAME[k] || k}</td><td class="t">${fmt(t)}</td><td class="t" style="color:#7a848c;font-weight:400">${fmt(mine)}</td>${rs ? `<td class="t" style="color:${d <= 0 ? '#2f8f5b' : '#c8453d'}">${d === null ? '' : (d <= 0 ? '−' : '+') + Math.abs(d).toFixed(1).replace('.', ',')}</td>` : ''}</tr>`; }).join('');
    const say = rs ? `<p style="margin:6px 0">${won && won[1] < -.5 ? `Du vann mest tid på ${SPLIT_NAME[won[0]]} (−${Math.abs(won[1]).toFixed(1).replace('.', ',')} s). ` : ''}${lost && lost[1] > .5 ? `Där finns tid att hämta: ${SPLIT_NAME[lost[0]]} (+${lost[1].toFixed(1).replace('.', ',')} s).` : ''}</p>` : '';
    const splits = say + '<table class="splits">' + rows + '</table>';
    setTimeout(() => openModal({ title: best ? '🏆 Nytt rekord!' : '🌉 Välkommen till Vasastan!', text: `${esc(S.name)}: <b>${fmt(S.t)}</b>${S.penalty ? ` (varav ${S.penalty} s straff)` : ''} · plats ${place} av ${list.length}`, html: `<div class="medal">${md ? `${md[1]} <b>${md[2]}</b>` : '🙂 Ingen medalj den här gången'}<small>${medalLine}</small></div><details open><summary>${rs ? 'Dina delsträckor mot rekordet' : 'Dina delsträckor'}</summary>${splits}</details>${topTable(id, 8)}`, opts: [
      { label: '🎉 Nästa spelare', pick: () => { closeModal(); endRun(false); } },
      { label: '🔁 Samma spelare igen', pick: () => { closeModal(); nameDraft = S.name; endRun(false); startRun(); } },
      { label: '🚶 Fri promenad', pick: () => { closeModal(); endRun(true); } }] }), 2600);
  }
  // pause (Esc, Options/Start on a pad, or the button on screen)
  function pauseMenu() {
    if (!RUN.active || !S || S.finished) return;
    if (MOD) { if (MOD.pause) closeModal(); return; }
    openModal({ title: '⏸ Paus', text: `${esc(S.name)} · ${fmt(S.t)}`, pause: true, opts: [
      { label: '▶️ Fortsätt', pick: closeModal },
      { label: '🔁 Börja om', pick: () => { closeModal(); nameDraft = S.name; endRun(false); startRun(); } },
      { label: '🏆 Topplista', pick: () => { showTop(() => pauseMenu()); } },
      { label: '⚙️ Inställningar', pick: () => { settingsMenu(() => pauseMenu()); } },
      { label: '🚪 Avsluta rundan', pick: () => { closeModal(); endRun(true); } }] });
  }
  addEventListener('keydown', e => { if (e.code === 'Escape' && RUN.active && !K.bigOpen()) pauseMenu(); });

  // confetti
  const conf = []; const confGeo = new THREE.PlaneGeometry(.18, .28);
  function confetti() { const C = ['#e3a63b', '#c8553d', '#3f7fa6', '#7bb39b', '#f39bb0', '#fbf6ea']; for (let i = 0; i < 160; i++) { const m = new THREE.Mesh(confGeo, new THREE.MeshBasicMaterial({ color: C[i % C.length], side: THREE.DoubleSide })); const a = rnd() * 6.28, r = rnd() * 3; m.position.set(pos.x + Math.cos(a) * r, hAt(pos.x, pos.y) + 3 + rnd() * 2, -(pos.y + Math.sin(a) * r)); m.userData.v = [Math.cos(a) * (1 + rnd() * 3), 5 + rnd() * 5, -Math.sin(a) * (1 + rnd() * 3), rnd() * 8]; scene.add(m); conf.push(m); } }
  function confTick(dt) { for (let i = conf.length - 1; i >= 0; i--) { const m = conf[i], v = m.userData.v; v[1] -= 9 * dt * .5; m.position.x += v[0] * dt; m.position.y += v[1] * dt; m.position.z += v[2] * dt; m.rotation.x += v[3] * dt; m.rotation.y += v[3] * dt * .7; if (m.position.y < hAt(m.position.x, -m.position.z) - 1) { scene.remove(m); conf.splice(i, 1); } } }

  // ---------------------------------------------------------------- menus: title, settings, leaderboard, help
  const introHtml = () => `<table class="keys"><tr><th></th><th>Tangentbord</th><th>Handkontroll</th></tr>
    <tr><td>Gå och spring</td><td>WASD, håll Shift</td><td>Vänster spak, R2</td></tr><tr><td>Gör saker</td><td>Space</td><td>✕ / A</td></tr>
    <tr><td>Cykel och Voi</td><td>F</td><td>○ / B</td></tr><tr><td>Ring taxi</td><td>X</td><td>□ / X</td></tr><tr><td>Karta</td><td>M</td><td>△ / Y</td></tr><tr><td>Paus</td><td>Esc</td><td>Options / Start</td></tr></table>
    <p style="margin-top:10px">Pilen vid dina fötter pekar mot närmaste uppdrag. Bussen kostar 42 kr och gäller hela rundan, Voi har dagspass. Guld under ${fmtM(MEDALS[0][0])}!</p>`;
  function showTop(back) {
    const t = top();
    openModal({ title: '🏆 Topplista', html: t.length ? '<table class="toptab">' + t.slice(0, 15).map((r, i) => { const md = medalOf(r.t); return `<tr><td>${i + 1}</td><td>${md ? md[1] : ''}</td><td>${esc(r.n)}</td><td class="t">${fmt(r.t)}</td></tr>`; }).join('') + '</table>' : '<p>Ingen har sprungit rundan än.</p>', opts: [
      { label: '↩️ Tillbaka', pick: () => { closeModal(); back && back(); } },
      { label: '🗑️ Rensa topplistan', pick: (b) => { if (b.dataset.c) { store.set('khr_top4', []); store.set('khr_ghost4', null); closeModal(); showTop(back); } else { b.dataset.c = 1; b.innerHTML = 'Säker? Tryck igen för att rensa'; } } }] });
  }
  function settingsMenu(back) {
    const Q = ['låg', 'mellan', 'hög'];
    const draw = () => openModal({ title: '⚙️ Inställningar', html: `<div class="sets">
      <label>Ljudvolym <input type="range" min="0" max="100" value="${Math.round(SET.volume * 100)}" data-k="volume"></label>
      <label>Musikvolym <input type="range" min="0" max="100" value="${Math.round(SET.musicVol * 100)}" data-k="musicVol"></label></div>`, opts: [
      { label: `🎵 Musik: ${SET.music ? 'på' : 'av'}`, pick: () => { SET.music = !SET.music; saveSet(); applySound(); draw(); } },
      { label: `👻 Spöke: ${ghostOn() ? 'på' : 'av'}`, pick: () => { store.set('khr_ghost_on', !ghostOn()); draw(); } },
      { label: `🖥️ Grafik: ${SET.quality}`, sub: SET.quality !== (K.QUALITY || 'mellan') ? 'gäller när sidan laddas om' : '', pick: () => { SET.quality = Q[(Q.indexOf(SET.quality) + 1) % 3]; saveSet(); draw(); } },
      { label: '🎮 Kontroller', pick: () => openModal({ title: '🎮 Kontroller', html: introHtml(), opts: [{ label: '↩️ Tillbaka', pick: () => draw() }] }) },
      { label: '↩️ Tillbaka', pick: () => { closeModal(); back && back(); } }],
      open: bx => bx.querySelectorAll('input[type=range]').forEach(r => { r.addEventListener('input', () => { SET[r.dataset.k] = r.value / 100; saveSet(); if (!audio.ctx && K.startAudio) K.startAudio(); applySound(); }); r.addEventListener('keydown', e => e.stopPropagation()); }) });
    draw();
  }
  // title screen: run, free walk, leaderboard, settings
  {
    const ext = $('menuext'), go = $('go');
    go.textContent = go.disabled ? go.textContent : '🚶 Fri promenad';
    const mk = (txt, cls, fn) => { const b = document.createElement('button'); b.className = 'btn ' + (cls || ''); b.innerHTML = txt; b.addEventListener('click', fn); ext.appendChild(b); return b; };
    runBtn.remove(); ext.appendChild(runBtn); runBtn.textContent = '🎉 Kungsholmen-rundan';
    go.parentNode.insertBefore(runBtn, go);
    const row = document.createElement('div'); row.className = 'trow'; ext.appendChild(row);
    const b1 = mk('🏆 Topplista', 'sec', () => showTop()), b2 = mk('⚙️ Inställningar', 'sec', () => settingsMenu()); row.append(b1, b2);
    const tt = document.createElement('div'); tt.className = 'ttop'; ext.appendChild(tt);
    const refreshTop = () => { const t = top().slice(0, 3); tt.innerHTML = t.length ? '<b>Kvällens bästa</b>' + t.map((r, i) => `<span>${['🥇', '🥈', '🥉'][i]} ${esc(r.n)} <i>${fmt(r.t)}</i></span>`).join('') : ''; };
    refreshTop(); RUN.refreshTop = refreshTop;
    const st = document.createElement('style'); st.textContent = `#card .trow{display:flex;gap:8px;margin-top:8px}#card .trow .btn{flex:1}#card .btn.sec{background:#e9e1cf;color:#1f2a33}#card #go{margin-top:8px;background:#2f4a63}
      #card .ttop{margin-top:12px;font-size:14px;display:flex;flex-direction:column;gap:2px}#card .ttop span{display:flex;gap:6px}#card .ttop i{margin-left:auto;font-style:normal;font-variant-numeric:tabular-nums}
      #rbox .medal{font-size:26px;text-align:center;margin:4px 0 10px}#rbox .medal small{display:block;font-size:12px;color:#7a848c}
      #rbox details{margin:0 0 8px;font-size:14px}#rbox summary{cursor:pointer;color:#5b6670}#rbox .keys{width:100%;font-size:14px}#rbox .keys th{text-align:left;color:#7a848c;font-weight:500;padding:3px 6px}#rbox .keys td{padding:4px 6px;border-top:1px dashed rgba(31,42,51,.14)}#rbox .keys td:first-child{width:34%;color:#1f2a33;white-space:nowrap}
      #rbox .toptab td:nth-child(2){width:28px}#rbox .sets label{display:flex;align-items:center;gap:10px;margin:6px 0;font-size:15px}#rbox .sets input{flex:1}
      #rpause,#rmenu{position:fixed;z-index:7;top:max(14px,env(safe-area-inset-top));border:0;cursor:pointer;font:600 16px Fredoka,sans-serif;padding:8px 12px;color:#1f2a33;display:none}
      #rpause{left:calc(50% + 86px);font-size:14px}#rmenu{right:178px}`;
    document.head.appendChild(st);
  }
  const hPause = el('button', 'rpause', 'chip', '❚❚ Paus'); hPause.addEventListener('click', () => pauseMenu());
  const hMenu = el('button', 'rmenu', 'chip', '☰ Meny'); hMenu.addEventListener('click', () => { if (MOD) return; openModal({ title: 'Meny', opts: [
    { label: '🎉 Kungsholmen-rundan', pick: () => { closeModal(); hMenu.style.display = 'none'; openSetup(); } },
    { label: '🏆 Topplista', pick: () => showTop() }, { label: '⚙️ Inställningar', pick: () => settingsMenu() },
    ...(window.__owMenu ? window.__owMenu() : []),
    { label: '🏠 Till startskärmen', pick: () => { location.reload(); } }, { label: '↩️ Tillbaka', pick: closeModal }] }); });
  window.__ui = { openModal, closeModal, toast, sfx, kr, RUN, isModal: () => !!MOD, keyName, keysLine };
  // the free walk shows the menu chip; music follows the settings
  const goBtn = $('go'); goBtn.addEventListener('click', () => { hMenu.style.display = 'block'; setTimeout(applySound, 300); });

  // ---------------------------------------------------------------- arrow at your feet towards the next goal
  const arrow = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, .75), new THREE.Vector2(.5, 0), new THREE.Vector2(.18, .05), new THREE.Vector2(.18, -.55), new THREE.Vector2(-.18, -.55), new THREE.Vector2(-.18, .05), new THREE.Vector2(-.5, 0)])).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xe3a63b, transparent: true, opacity: .85, depthWrite: false }));
  arrow.renderOrder = 3; arrow.visible = false; scene.add(arrow);
  const nextGoal = () => {
    if (S.done.box) return [bridge.x + bdx * bridge.finishL, bridge.y + bdy * bridge.finishL];
    if (!S.done.run && S.cp > 0) return RUNCPS[Math.min(S.cp, RUNCPS.length - 1)];
    const c = []; for (const d of DEF) if (avail(d) && !d.multi && d.id !== 'bridge') c.push(d.p()); if (storeWanted()) c.push(nearestStore(pos.x, pos.y).p);
    if (S.have.food && S.have.flowers && !S.done.mamma && !(S.cream && !S.have.cream)) return M.targets.mamma.p;
    let best = null, bd = 1e9; for (const p of c) { const d = Math.hypot(p[0] - pos.x, p[1] - pos.y); if (d < bd) { bd = d; best = p; } } return best;
  };

  // ---------------------------------------------------------------- Mamma Fia at her door, a cheering crowd by the bridge
  const mkChar = (look) => { const a = K.buildAvatar(look); scene.add(a.g); return a; };
  const nameTag = (txt) => { const c = document.createElement('canvas'); c.width = 320; c.height = 72; const x = c.getContext('2d'); x.fillStyle = 'rgba(251,246,234,.95)'; x.beginPath(); x.roundRect(4, 6, 312, 60, 30); x.fill(); x.fillStyle = '#1f2a33'; x.font = '600 34px Fredoka, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 160, 38); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); sp.scale.set(2.2, .5, 1); sp.renderOrder = 997; return sp; };
  const fia = (() => {
    if (!K.CH) return null;
    const a = mkChar({ fem: true, hair: 4, hairColour: '#c9a066', top: '#d98c9e', trousers: '#2b2f36', shoes: '#f4f4f2', skin: '#f3c7a2' });
    const d = M.targets.mamma.p, nr = nearestRoad(d[0], d[1], [0]); const ux = nr ? (nr.cx - d[0]) / (nr.d || 1) : 0, uy = nr ? (nr.cy - d[1]) / (nr.d || 1) : 1;
    const door = findFree(d[0] - ux * 1.5, d[1] - uy * 1.5); a.g.position.set(door[0], hAt(door[0], door[1]), -door[1]); a.g.rotation.y = Math.PI - Math.atan2(ux, uy);
    const tag = nameTag('Mamma Fia'); tag.position.y = 2.6; a.g.add(tag);
    return a;
  })();
  const crowd = { people: [], cheer: false };
  if (K.CH) for (let i = 0; i < 9; i++) {
    const side = i % 2 ? 1 : -1, l = bridge.finishL + 4 + Math.floor(i / 2) * 2.2, s = side * (bridge.w / 2 - 1.6 - (i % 3) * .5);
    const x = bridge.x + bdx * l + bdy * s, y = bridge.y + bdy * l - bdx * s;
    const a = K.buildAvatar({ fem: i % 3 === 0, beard: i % 4 === 1, hair: [0, 2, 1, 3, 4][i % 5], hairColour: ['#2b2420', '#e9c77b', '#8a5a34', '#b8582f', '#5a3b26'][i % 5], top: ['#2f4a63', '#c8553d', '#3f6e4f', '#e3a63b', '#efe9dc', '#6b4f7a'][i % 6], trousers: ['#c9ab80', '#3d5a80', '#2b2f36'][i % 3], skin: ['#f3c7a2', '#e9b58e', '#a8714c', '#f6d6bd'][i % 4], hat: i === 4 ? 1 : 0 });
    a.g.position.set(x, K.hTop(x, y) + .13, -y); a.g.rotation.y = Math.PI - Math.atan2(-bdy * side, bdx * side) ; scene.add(a.g); crowd.people.push(a);
  }
  let peopleT = 0;
  const peopleTick = dt => {
    if (fia) { const d = Math.hypot(pos.x - fia.g.position.x, pos.y + fia.g.position.z); poseAvatar(fia.parts, { dt, speed: 0, wave: d < 35 && !(S && S.done.mamma) }); }
    if (crowd.people.length) { const d = Math.hypot(pos.x - bridge.x, pos.y - bridge.y); if (d < 160) crowd.people.forEach((a, i) => poseAvatar(a.parts, { dt: dt * (1 + i * .03), speed: 0, cheer: crowd.cheer || (S && S.done.box && d < 70), wave: false })); }
    if (granne) poseAvatar(granne.parts, { dt, speed: 0, wave: true });
  };

  window.__rdbg = { get S() { return S; }, ACT, STORES, VAN, RUNCPS, taxi, callTaxi, M, zones, scooters, byId, enterTaxi, openSetup, startRun, get MOD() { return MOD; }, bridge };
  // ---------------------------------------------------------------- per frame
  let uiT = 0, lastHead = 0;
  RUN.pre = dt => taxiTick(dt); // before the camera, so riding in the taxi is smooth
  RUN.tick = (dt, now) => {
    if (RUN.setupOpen) setupTick(dt);
    confTick(dt); voiUI(dt); peopleTick(dt);
    if (S && RUN.active && !S.finished && !ride.taxi && !ride.bus) { const g = nextGoal(); if (g) { const dx = g[0] - pos.x, dy = g[1] - pos.y, d = Math.hypot(dx, dy); arrow.visible = d > 14; arrow.position.set(pos.x + dx / d * 1.6, hAt(pos.x, pos.y) + .08, -(pos.y + dy / d * 1.6)); arrow.rotation.y = Math.atan2(dx, dy) * -1; arrow.material.opacity = .65 + Math.sin(now * 5) * .2; } else arrow.visible = false; } else arrow.visible = false;
    if (ride.voi) { voiMesh.rotation.y = 0; }
    if (!RUN.active || !S) { if (ride.voi && ride.voi.t != null) ride.voi.t += dt; return; }
    const paused = MOD && MOD.pause;
    clock.t = 12; // always daytime during the run
    if (!S.counting && !S.finished && !paused) S.t += dt;
    hTime.innerHTML = `${fmt(S.t)}<small>${esc(S.name)}</small>`;
    if (S.finished) return;
    // record the track for the ghost (4 per second)
    if ((S.trackT -= dt) <= 0 && !S.counting) { S.trackT += .25; S.track.push(Math.round(pos.x * 10) / 10, Math.round(pos.y * 10) / 10, Math.round(K.getHeading() * 100) / 100, ride.taxi || ride.bus ? 3 : ride.voi ? 2 : ride.on ? 1 : 0); }
    if (!paused) ghostTick(dt);
    // scooter: costs per 10 seconds; the battery might die
    if (ride.voi) { ride.voi.t += dt; if (ride.voi && !ride.voi.slow && ride.voi.t > ride.voi.dieAt) { ride.voi.slow = true; sfx.bad(); toast('🪫 Voi-batteriet tog slut! Den kryper fram.'); } }
    // coffee: running, biking and scooting spill it
    if (S.have.cup) {
      const sp = K.getSpeed(), h = K.getHeading(), turn = Math.abs(Math.atan2(Math.sin(h - lastHead), Math.cos(h - lastHead))) / Math.max(dt, 1e-3);
      if (!ride.bus && !ride.taxi) S.spill += dt * (Math.max(0, sp - 6.4) * .2 + (ride.on ? .25 : 0) + (ride.voi ? .3 : 0) + Math.max(0, turn - 3) * .03 * Math.min(1, sp / 4));
      hSpill.style.display = 'block'; hSpill.querySelector('i').style.width = Math.min(100, S.spill * 100) + '%';
      if (S.spill >= 1) { S.have.cup = false; ride.carry.cup = false; hSpill.style.display = 'none'; sfx.bad(); toast('☕ Kaffet skvimpade ut! Köp ett nytt på Preem.'); renderList(); }
    }
    lastHead = K.getHeading();
    // stamina bar
    hStam.style.display = ride.stamina < .99 && !ride.on && !ride.voi ? 'block' : 'none'; hStam.firstElementChild.style.width = ride.stamina * 100 + '%'; hStam.firstElementChild.style.background = ride.tired ? '#c8553d' : '#e3a63b';
    boostTick(dt); eventsTick(dt);
    // run checkpoints
    if (!S.done.run) {
      const cps = RUNCPS, i = S.cp, p = cps[Math.min(i, cps.length - 1)];
      if (Math.hypot(pos.x - p[0], pos.y - p[1]) < 7.5) {
        if (ride.on || ride.voi || ride.bus || ride.taxi) { if (!S.cpWarn || now - S.cpWarn > 3) { S.cpWarn = now; toast('Löprundan ska springas! Kliv av.'); } }
        else { if (i === 0) { S.cpT = S.t; ride.stamina = 1; ride.tired = false; toast('🏃 Löprundan! Spring längs vattnet, mellan flaggorna.'); } S.cp++; boost(i); if (S.cp >= cps.length) { complete('run'); mammaBike(); toast(`Löprundan: ${fmt(S.t - S.cpT)}`); } renderList(); }
      }
      cpMeshes.forEach((m, k) => { m.visible = k >= S.cp; m.userData.mat.emissive.setHex(k === S.cp ? 0x1c1400 : 0); });
      const np = cps[Math.min(S.cp, cps.length - 1)]; gateBeacon.visible = S.cp > 0; gateBeacon.position.set(np[0], hAt(np[0], np[1]) + 8.5, -np[1]);
    } else { cpMeshes.forEach(m => m.visible = false); gateBeacon.visible = false; }
    // coins
    for (const c of coins) { if (c.taken) continue; const d = Math.hypot(c.x - pos.x, c.y - pos.y); c.m.visible = d < 120; if (c.m.visible) c.m.rotation.y += dt * 3; if (d < 1.7 && !ride.taxi && !ride.bus) { c.taken = true; c.m.visible = false; S.money += 20; sfx.coin(); toast('Du hittade 20 kr!'); renderList(); } }
    // the bridge finish
    if (S.done.box && !ride.taxi && !ride.bus) { const l = onBridge(pos.x, pos.y); if (l > bridge.finishL) { complete('bridge'); finishRun(); return; } }
    // beacons and prompt (throttled)
    const t2 = now * 3;
    for (const d of DEF) {
      const on = avail(d) && d.id !== 'run' || (d.id === 'run' && !S.done.run && S.cp === 0);
      const show = on;
      d.beacon.visible = show; d.ring.visible = show && d.r > 0;
      if (show) { const [x, y] = d.p(); const g = K.hTop(x, y); d.beacon.position.set(x, g + 7 + Math.sin(t2 + x) * .3, -y); d.ring.position.set(x, g + .06, -y); d.ring.scale.setScalar(1 + Math.sin(t2) * .06); }
    }
    // store beacons: the few nearest stores when food or cream is needed
    const sw = storeWanted(), ranked = sw ? STORES.map((st, i) => [Math.hypot(st.p[0] - pos.x, st.p[1] - pos.y), i]).sort((a, b) => a[0] - b[0]).slice(0, 3).map(q => q[1]) : [];
    STORES.forEach((st, i) => { const b = storeBeacons[i], on = ranked.includes(i); b.visible = on; if (on) { b.material.map = iconOf(needCream() ? '🥛' : '🛒'); b.position.set(st.p[0], hAt(st.p[0], st.p[1]) + 7 + Math.sin(t2 + i) * .3, -st.p[1]); } });
    if ((uiT -= dt) > 0) return; uiT = .12;
    let pr = null;
    if (!S.frozen && !MOD) {
      for (const d of DEF) { if (!avail(d) || !d.r || d.id === 'run' || d.id === 'bridge' || d.multi) continue; const [x, y] = d.p(); if (Math.hypot(pos.x - x, pos.y - y) < d.r) { pr = d; break; } }
      if (!pr && storeWanted()) { const st = nearestStore(pos.x, pos.y); if (Math.hypot(pos.x - st.p[0], pos.y - st.p[1]) < 10 || Math.hypot(pos.x - st.sign[0], pos.y - st.sign[1]) < 9) pr = needCream() ? { id: 'cream', icon: '🥛', st } : { id: 'food', icon: '🛒', st }; }
    }
    const T = { flowers: 'Köp blommor', food: `Handla på ${pr && pr.st ? pr.st.name : 'butiken'}`, mamma: 'Knacka på hos Mamma Fia', preem: S.have.cup ? 'Sätt dig på bänken' : 'Köp kaffe', box: 'Ta flyttlådan', cream: 'Köp grädde' };
    if (taxi.state === 'waiting' && !ride.taxi && Math.hypot(taxi.x - pos.x, taxi.y - pos.y) < 7) prompt = { text: `🚕 Kliv in i taxin (${keyName('Space')})`, go: enterTaxi };
    else if (pr && (ride.on || ride.voi)) prompt = { text: `Kliv av först (${keyName('F')})`, go: () => { } };
    else if (pr && onFootFree()) prompt = { text: `${pr.icon} ${T[pr.id]} (${keyName('Space')})`, go: () => pr.id === 'cream' ? pay(19, 'Grädde', () => { S.have.cream = true; toast('Grädden är köpt 🥛'); renderList(); }) : ACT[pr.id](pr.st) };
    else prompt = null;
    window.__runPrompt = !!prompt;
    if (prompt) { hAct.textContent = prompt.text; hAct.style.display = 'block'; } else hAct.style.display = 'none';
    hTaxi.style.display = ride.bus || ride.carry.box || (!ride.taxi && taxi.state === 'leaving') ? 'none' : 'block';
    hTaxi.textContent = ride.taxi ? `🚪 Kliv ur, ${kr(Math.min(taxi.f, fare(taxi.s)))} (${keyName('F')})` : taxi.state === 'called' || taxi.state === 'arriving' ? `🚕 Taxin är här om ${Math.max(1, Math.ceil(taxiEta()))} s` : taxi.state === 'waiting' ? '🚕 Taxin väntar på dig' : `🚕 Taxi (${keyName('X')})`;
  };
}
