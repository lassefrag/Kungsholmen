const K = __ctx, out = {};
// courier
const r = K.D.signsAll.find(q => q[3] === 'amenity:restaurant' && Math.hypot(q[0] - 1200, q[1] + 300) < 300);
K.teleport(r[0], r[1]); await new Promise(res => setTimeout(res, 300));
for (let i = 0; i < 10; i++) __owStep(1/30, 0, 0, false, performance.now() + i * 300);
out.d = Math.hypot(K.pos.x - r[0], K.pos.y - r[1]); out.playing = K.isPlaying(); out.act = document.getElementById('owact').textContent; out.acts = __ow.dbgActs(); out.busy = [__ui.isModal(), !!__ctx.ride.bus, !!__ctx.ride.taxi, __ui.RUN.active];
dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
out.job = __ow.job && __ow.job.name; out.steps = __ow.job && __ow.job.steps.map(s => s.label);
if (!__ow.job) return out;
const s0 = __ow.job.steps[0]; K.pos.x = s0.x + 1; K.pos.y = s0.y; __owStep(1/30, 0, 0, false, performance.now());
out.afterJob = __ow.job; out.money = __ow.save.money; out.jobs = __ow.save.jobs;
// newspapers
const m = __owMenu(); out.menu = m.map(x => x.label);
m.find(x => /tidningar/.test(x.label)).pick();
out.paper = __ow.job && __ow.job.steps.map(s => s.label);
for (const s of __ow.job.steps.slice()) { K.pos.x = s.x; K.pos.y = s.y; __owStep(1/30, 0, 0, false, performance.now()); }
out.paperDone = !__ow.job; out.money2 = __ow.save.money;
// taxi
const pc = __parked.list.find(c => !c.hidden && Math.hypot(c[0] - 1100, c[1] + 150) < 300); K.teleport(pc[0] + 2, pc[1]); __voiKey();
__owMenu().find(x => /Kör taxi/.test(x.label)).pick();
out.taxi = __ow.job && __ow.job.steps.map(s => s.label);
const t0 = __ow.job.steps[0];
__shots = [['taxi', `__ctx.pos.x = ${t0.x} + 9; __ctx.pos.y = ${t0.y}; __ow.car.on.v = 0; __ctx.setYaw(Math.atan2(-(${t0.x} - __ctx.pos.x), ${t0.y} - __ctx.pos.y) ); __owStep(1/30,0,0,false,performance.now())`]];
return out;
