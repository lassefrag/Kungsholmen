// Background music: a quiet, playful loop made in the browser (no recordings, no rights to clear).
// Soft marimba chords, a plucked bass, brushed hi-hat and a little glockenspiel melody that wanders.
export function createMusic(audio) {
  let ctx = null, out = null, timer = null, step = 0, nextT = 0, on = false, vol = .5, seed = 7;
  const BPM = 94, SPB = 60 / BPM / 2; // eighth notes
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const midi = n => 440 * Math.pow(2, (n - 69) / 12);
  // Fmaj7 - Dm7 - Bbmaj7 - C6, two bars each, a little bossa-ish but calm
  const CHORDS = [[53, 57, 60, 64], [50, 53, 57, 60], [46, 50, 53, 57], [48, 52, 55, 57]];
  const SCALE = [65, 67, 69, 72, 74, 76, 77, 79]; // F major pentatonic-ish for the melody
  let mel = 3;
  function ensure() {
    if (ctx) return true;
    if (!audio.ctx) return false;
    ctx = audio.ctx; out = ctx.createGain(); out.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -24; comp.ratio.value = 3;
    out.connect(lp).connect(comp).connect(audio.master || ctx.destination);
    return true;
  }
  const noiseBuf = () => { const b = ctx.createBuffer(1, ctx.sampleRate * .2, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
  let nb = null;
  function marimba(f, t, v, dur = .5) {
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f * 4.01;
    const g2 = ctx.createGain(); g2.gain.value = .12;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); o2.connect(g2).connect(g); g.connect(out); o.start(t); o2.start(t); o.stop(t + dur + .05); o2.stop(t + dur + .05);
  }
  function pluck(f, t, v) {
    const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter(); o.type = 'triangle'; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = 700;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + .45);
    o.connect(lp).connect(g).connect(out); o.start(t); o.stop(t + .5);
  }
  function brush(t, v) {
    nb = nb || noiseBuf(); const s = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = nb; hp.type = 'highpass'; hp.frequency.value = 6500;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + .09); s.connect(hp).connect(g).connect(out); s.start(t); s.stop(t + .1);
  }
  function glock(f, t, v) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f * 2;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + .9);
    o.connect(g).connect(out); o.start(t); o.stop(t + 1);
  }
  function schedule() {
    if (!ctx) return;
    while (nextT < ctx.currentTime + .25) {
      const bar = Math.floor(step / 8), beat = step % 8, ch = CHORDS[Math.floor(bar / 2) % CHORDS.length], t = nextT;
      // chords on 1 and the "and" of 2 and 3, gently
      if (beat === 0 || beat === 3 || beat === 5) ch.forEach((n, i) => marimba(midi(n + 12), t + i * .012, .035, beat === 0 ? .9 : .5));
      // bass on 1 and 5, a passing note on 7
      if (beat === 0) pluck(midi(ch[0] - 12), t, .16); if (beat === 4) pluck(midi(ch[2] - 12), t, .12); if (beat === 7 && bar % 2) pluck(midi(ch[0] - 10), t, .08);
      // brushes on the off-beats
      if (beat % 2 === 1) brush(t, beat === 3 || beat === 7 ? .05 : .03);
      // a wandering melody, not on every bar
      if (bar % 4 !== 3 && (beat === 0 || beat === 2 || beat === 5 || (beat === 6 && rnd() < .5))) { if (rnd() < .7) { mel = Math.max(0, Math.min(SCALE.length - 1, mel + Math.floor(rnd() * 3) - 1)); glock(midi(SCALE[mel]), t, .03); } }
      nextT += SPB; step++;
    }
  }
  return {
    start() { if (!ensure()) return; if (on) return; on = true; nextT = ctx.currentTime + .1; out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setTargetAtTime(vol, ctx.currentTime, .8); timer = setInterval(schedule, 90); },
    stop() { if (!ctx || !on) return; on = false; out.gain.setTargetAtTime(0, ctx.currentTime, .4); setTimeout(() => { if (!on) clearInterval(timer); }, 1500); },
    volume(v) { vol = v; if (ctx && on) out.gain.setTargetAtTime(vol, ctx.currentTime, .3); },
    get playing() { return on; },
  };
}
