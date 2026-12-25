// Cinematic intro for Kungsholmen-rundan: drone shots over the island in golden light, a big title, "klicka för att börja".
// playIntro(K, done) takes over the camera through window.__cine and calls done() when the player clicks.
const SHOTS = [ // game metres: [x east, y north, height], camera from -> to, looking from -> to
  { name: 'Riddarfjärden', p0: [1560, -905, 34], p1: [1700, -880, 46], l0: [1760, -560, 34], l1: [1800, -555, 36], fov: 42 },
  { name: 'Kungsholms kyrka', p0: [1630, -505, 48], p1: [1600, -470, 78], l0: [1495, -380, 26], l1: [1490, -372, 22], fov: 50 },
  { name: 'Norr Mälarstrand', p0: [560, -690, 14], p1: [830, -680, 18], l0: [760, -540, 14], l1: [1030, -530, 14], fov: 50 },
  { name: 'Hantverkargatan', p0: [1120, -405, 58], p1: [1380, -440, 64], l0: [1760, -540, 22], l1: [1810, -545, 40], fov: 48 },
];
const DUR = 9, XF = 2.2;
const CSS = `
#kintro{position:fixed;inset:0;z-index:60;cursor:pointer;overflow:hidden;user-select:none;-webkit-user-select:none;color:#fff;font-family:Anton,Impact,'Arial Narrow',sans-serif}
#kintro *{box-sizing:border-box}
#kintro .grade{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 46%,rgba(0,0,0,0) 30%,rgba(6,8,14,.62) 100%),linear-gradient(180deg,rgba(255,140,60,.16),rgba(0,0,0,0) 38%,rgba(0,0,0,0) 62%,rgba(8,16,34,.4))}
#kintro .grain{position:absolute;inset:-50%;opacity:.09;mix-blend-mode:overlay;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");animation:kgrain .5s steps(4) infinite}
@keyframes kgrain{0%{transform:translate(0,0)}25%{transform:translate(-3%,2%)}50%{transform:translate(2%,-3%)}75%{transform:translate(-2%,-1%)}100%{transform:translate(1%,3%)}}
#kintro .bar{position:absolute;left:0;right:0;height:11vh;background:#05070b;transition:transform 1.4s cubic-bezier(.7,0,.2,1)}
#kintro .bar.t{top:0;transform:translateY(-100%)}#kintro .bar.b{bottom:0;transform:translateY(100%)}
#kintro.on .bar{transform:none}
#kintro .cap{position:absolute;left:4.5vw;bottom:calc(11vh + 18px);font:500 13px/1 Fredoka,sans-serif;letter-spacing:.32em;text-transform:uppercase;opacity:0;transition:opacity .6s;display:flex;align-items:center;gap:12px;text-shadow:0 1px 8px rgba(0,0,0,.6)}
#kintro .cap b{font:400 13px/1 Anton,Impact,sans-serif;letter-spacing:.12em;color:#f3c76e}
#kintro .cap i{display:block;width:34px;height:1px;background:rgba(255,255,255,.7)}
#kintro .cap.on{opacity:.92}
#kintro .mid{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding-bottom:2vh;text-align:center;pointer-events:none}
#kintro .kick{font:500 clamp(11px,1.15vw,15px)/1 Fredoka,sans-serif;letter-spacing:.6em;text-transform:uppercase;opacity:0;margin:0 0 2.2vh .6em;text-shadow:0 1px 10px rgba(0,0,0,.6)}
#kintro.k1 .kick{animation:kkick 1.6s cubic-bezier(.2,.7,.2,1) forwards}
@keyframes kkick{from{opacity:0;letter-spacing:1.2em}to{opacity:.85;letter-spacing:.6em}}
#kintro .ttl{position:relative;font-size:clamp(64px,13.5vw,230px);line-height:.86;letter-spacing:.015em;white-space:nowrap}
#kintro .ttl .ch{display:inline-block;opacity:0;text-shadow:0 0 60px rgba(255,180,100,.32),0 10px 40px rgba(0,0,0,.5)}
#kintro.k2 .ttl .ch{animation:kslam .9s cubic-bezier(.16,1,.3,1) forwards;animation-delay:calc(var(--i)*45ms)}
@keyframes kslam{0%{opacity:0;transform:translateY(.12em) scale(1.7);filter:blur(14px)}60%{opacity:1;filter:blur(0)}100%{opacity:1;transform:none;filter:blur(0)}}
#kintro .ttl .shine{position:absolute;inset:0;color:transparent;background:linear-gradient(105deg,transparent 0 42%,rgba(255,241,205,.95) 48%,rgba(255,255,255,1) 50%,rgba(255,226,160,.9) 52%,transparent 58% 100%);background-size:280% 100%;background-position:120% 0;-webkit-background-clip:text;background-clip:text;opacity:0}
#kintro.k3 .ttl .shine{opacity:1;animation:kshine 5.5s cubic-bezier(.45,0,.2,1) infinite}
@keyframes kshine{0%{background-position:120% 0}38%,100%{background-position:-20% 0}}
#kintro .sub{display:flex;align-items:center;gap:1.4vw;margin-top:2.2vh;font-size:clamp(20px,3.1vw,50px);letter-spacing:.55em;color:#f3c76e;padding-left:.55em;opacity:0;text-shadow:0 2px 20px rgba(0,0,0,.5)}
#kintro .sub i{display:block;height:2px;width:0;background:linear-gradient(90deg,rgba(243,199,110,0),#f3c76e);transition:width 1.1s cubic-bezier(.2,.8,.2,1)}
#kintro .sub i:last-child{background:linear-gradient(270deg,rgba(243,199,110,0),#f3c76e)}
#kintro.k3 .sub{animation:kfade 1s ease forwards}#kintro.k3 .sub i{width:min(12vw,170px)}
@keyframes kfade{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
#kintro .go{position:absolute;left:0;right:0;bottom:calc(11vh + 6.5vh);text-align:center;font:italic 400 clamp(13px,1.3vw,17px)/1 Fredoka,sans-serif;letter-spacing:.14em;opacity:0;text-shadow:0 1px 10px rgba(0,0,0,.7)}
#kintro.k4 .go{animation:kpulse 2.4s ease-in-out infinite}
@keyframes kpulse{0%,100%{opacity:.4}50%{opacity:.95}}
#kintro .xf{position:absolute;inset:0;width:100%;height:100%;opacity:0;pointer-events:none}
#kintro .dip{position:absolute;inset:0;background:#000;opacity:1;pointer-events:none}
#kintro .flash{position:absolute;inset:0;background:radial-gradient(circle at 50% 45%,#fff4dc,rgba(255,236,200,.5) 60%,rgba(255,236,200,0));opacity:0;pointer-events:none}
#kintro .flash.f{animation:kflash .9s ease-out}
@keyframes kflash{0%{opacity:.75}100%{opacity:0}}
#kintro.out .mid{transition:transform 1s cubic-bezier(.5,0,.8,.3),opacity .8s;transform:scale(1.25);opacity:0}
#kintro.out .go,#kintro.out .cap{transition:opacity .3s;opacity:0!important;animation:none}
@media (orientation:portrait){#kintro .ttl{font-size:16.5vw}#kintro .sub{font-size:6vw}#kintro .bar{height:8vh}#kintro .cap{bottom:calc(8vh + 14px)}#kintro .go{bottom:calc(8vh + 5vh)}}
`;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

export function playIntro(K, done) {
  const { camera, scene, clock, pos, player, hAt, audio, pad, isTouch } = K;
  if (!document.getElementById('kintro-css')) { const st = document.createElement('style'); st.id = 'kintro-css'; st.textContent = CSS; document.head.appendChild(st); }
  const el = document.createElement('div'); el.id = 'kintro';
  const word = 'KUNGSHOLMEN';
  el.innerHTML = `<canvas class="xf"></canvas><div class="grade"></div><div class="grain"></div>
    <div class="mid"><div class="kick">59°20′N · 18°02′E · Stockholm</div>
      <div class="ttl">${[...word].map((c, i) => `<span class="ch" style="--i:${i}">${c}</span>`).join('')}<span class="shine">${word}</span></div>
      <div class="sub"><i></i>RUNDAN<i></i></div></div>
    <div class="go"></div><div class="bar t"></div><div class="bar b"></div><div class="cap"><b>01</b><i></i><span></span></div>
    <div class="flash"></div><div class="dip"></div>`;
  document.body.appendChild(el);
  const q = s => el.querySelector(s), xf = q('.xf'), dip = q('.dip'), cap = q('.cap'), go = q('.go'), flash = q('.flash');
  // hide the game's own chrome while the intro runs
  const hidden = ['mini', 'sign', 'osm', 'help'].map(id => document.getElementById(id)).filter(Boolean).map(e => [e, e.style.visibility]);
  hidden.forEach(([e]) => e.style.visibility = 'hidden');
  const saved = { t: clock.t, speed: clock.speed, fogN: scene.fog.near, fogF: scene.fog.far, far: camera.far };
  const ss = window.__sun ? window.__sun.ss : 19; clock.t = ss - .55; clock.speed = 0; K.applyTime && K.applyTime();
  scene.fog.near = 500; scene.fog.far = 2400; camera.far = 4000; camera.updateProjectionMatrix();
  const portrait = () => innerWidth < innerHeight;

  // ---- sound: a low pad, a swell into the title and an impact when it lands
  let snd = null;
  try {
    if (!audio.ctx && K.startAudio) K.startAudio();
    const ac = audio.ctx, out = audio.master;
    if (ac && out) {
      ac.resume();
      const t = ac.currentTime, bus = ac.createGain(); bus.gain.value = 0; bus.connect(out); bus.gain.setTargetAtTime(.5, t, 1.2);
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = .4; lp.connect(bus);
      const oscs = [55, 55.4, 82.4, 110.3, 164.8].map((f, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = i < 2 ? 'sawtooth' : 'triangle'; o.frequency.value = f; g.gain.value = i < 2 ? .09 : .05; o.connect(g).connect(lp); o.start(t); return o; });
      const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = .07; lg.gain.value = 260; lfo.connect(lg).connect(lp.frequency); lfo.start(t);
      const noiseBuf = (() => { const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();
      const swell = (at, len) => { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; s.loop = true; f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(300, at); f.frequency.exponentialRampToValueAtTime(5000, at + len); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.22, at + len * .92); g.gain.linearRampToValueAtTime(0, at + len); s.connect(f).connect(g).connect(out); s.start(at); s.stop(at + len + .05); };
      const boom = (at, k = 1) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(95, at); o.frequency.exponentialRampToValueAtTime(32, at + 1.4); g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(.9 * k, at + .02); g.gain.exponentialRampToValueAtTime(.0001, at + 2.4); o.connect(g).connect(out); o.start(at); o.stop(at + 2.5);
        const s = ac.createBufferSource(), f = ac.createBiquadFilter(), ng = ac.createGain(); s.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.setValueAtTime(2400, at); f.frequency.exponentialRampToValueAtTime(120, at + .8); ng.gain.setValueAtTime(.35 * k, at); ng.gain.exponentialRampToValueAtTime(.0001, at + 1); s.connect(f).connect(ng).connect(out); s.start(at); s.stop(at + 1.1); };
      snd = { ac, bus, oscs, lfo, swell, boom };
    }
  } catch (e) { snd = null; }

  // ---- timeline
  const t0 = performance.now(), T = () => window.__introT != null ? window.__introT : (performance.now() - t0) / 1000;
  const steps = [[.15, () => el.classList.add('on')], [1.5, () => el.classList.add('k1')], [2.0, () => snd && snd.swell(snd.ac.currentTime, .62)],
    [2.6, () => { el.classList.add('k2'); flash.classList.remove('f'); void flash.offsetWidth; flash.classList.add('f'); snd && snd.boom(snd.ac.currentTime); }],
    [3.5, () => el.classList.add('k3')], [4.4, () => el.classList.add('k4')]];
  let si = 0, shotShown = -1, raf = 0, leaving = false, cur = 0, curT0 = 0, grabbing = false, xfT = -9;
  const glide = u => u * .65 + ease(u) * .35; // keeps moving at the cuts so the crossfade never freezes
  const frame = () => {
    const t = T();
    while (si < steps.length && t >= steps[si][0]) steps[si++][1]();
    let lt = t - curT0;
    if (lt >= DUR && !grabbing && !leaving) { // copy the last frame of this shot, then cut under it and fade the copy away
      grabbing = true;
      window.__cineGrab = cvs => { xf.width = innerWidth; xf.height = innerHeight; xf.getContext('2d').drawImage(cvs, 0, 0, xf.width, xf.height); xf.style.opacity = 1;
        cur++; curT0 = T(); xfT = curT0; grabbing = false; };
    }
    lt = Math.min(DUR, t - curT0);
    const s = SHOTS[cur % SHOTS.length], u = lt / DUR, e = cur === 0 ? ease(u) * .5 + u * .5 : glide(u);
    const fov = s.fov * (portrait() ? 1.35 : 1);
    const l = mix(s.l0, s.l1, e), p = mix(s.p0, s.p1, e);
    if (!grabbing || !window.__cine) { window.__cine = { p, l, fov }; pos.x = l[0]; pos.y = l[1]; }
    if (!leaving) { dip.style.opacity = cur === 0 ? Math.max(0, 1 - lt / 1.6) : 0; const k = (t - xfT) / XF; xf.style.opacity = k >= 1 ? 0 : 1 - k * k * (3 - 2 * k); }
    if (cur !== shotShown) { const n = cur; shotShown = n; cap.classList.remove('on'); setTimeout(() => { cap.querySelector('b').textContent = String(n % SHOTS.length + 1).padStart(2, '0'); cap.querySelector('span').textContent = s.name; if (!leaving) cap.classList.add('on'); }, n === 0 ? 1800 : 900); }
    go.textContent = isTouch ? 'Tryck för att börja' : pad && pad.on ? `Tryck ${pad.ps ? '✕' : 'A'} för att börja` : 'Klicka för att börja';
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  const finish = () => {
    if (leaving) return; leaving = true;
    if (T() < 2.6) { while (si < steps.length) steps[si++][1](); }
    snd && snd.boom(snd.ac.currentTime, .6);
    flash.classList.remove('f'); void flash.offsetWidth; flash.classList.add('f');
    el.classList.add('out');
    dip.style.transition = 'opacity .7s ease .35s'; dip.style.opacity = 1;
    removeEventListener('keydown', onKey, true);
    setTimeout(() => {
      cancelAnimationFrame(raf); window.__cine = null; window.__cineGrab = null; player.visible = true;
      clock.t = saved.t; clock.speed = saved.speed; K.applyTime && K.applyTime();
      scene.fog.near = saved.fogN; scene.fog.far = saved.fogF; camera.far = saved.far; camera.fov = portrait() ? 68 : 55; camera.updateProjectionMatrix();
      hidden.forEach(([e, v]) => e.style.visibility = v);
      if (snd) { const t = snd.ac.currentTime; snd.bus.gain.setTargetAtTime(0, t, .4); setTimeout(() => { snd.oscs.forEach(o => o.stop()); snd.lfo.stop(); snd.bus.disconnect(); }, 2500); }
      done && done();
      dip.style.transition = 'opacity .8s ease'; dip.style.opacity = 0;
      setTimeout(() => el.remove(), 900);
    }, 1150);
  };
  const onKey = e => { if (['Space', 'Enter', 'NumpadEnter', 'Escape'].includes(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); finish(); } };
  addEventListener('keydown', onKey, true);
  el.addEventListener('pointerdown', e => { e.preventDefault(); finish(); });
  return { finish };
}
