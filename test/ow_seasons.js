const K = __ctx, out = {};
out.rink = __ow.RINK; out.sled = __ow.SLED; out.beach = __ow.BEACH; out.bonfire = __ow.BONFIRE; out.piles = __ow.PILES.length;
K.setSeason('vinter');
K.teleport(__ow.RINK[0], __ow.RINK[1] - 14); await new Promise(r => setTimeout(r, 300));
for (let i = 0; i < 5; i++) __owStep(1/30, 0, 0, false, performance.now());
K.pos.x = __ow.RINK[0]; K.pos.y = __ow.RINK[1]; __owStep(1/30, 0, 0, false, performance.now());
out.skate = __ow.mode && __ow.mode.kind;
for (let i = 0; i < 90; i++) __owStep(1/30, 0, 1, false, performance.now());
out.skPos = [K.pos.x - __ow.RINK[0], K.pos.y - __ow.RINK[1]];
// sled
__ow.mode = null; K.teleport(__ow.SLED[0], __ow.SLED[1]);
out.sledAct = __ow.dbgActs().filter(Boolean);
const z0 = K.hAt(__ow.SLED[0], __ow.SLED[1]);
__ow.dbgActs; const acts = __ow.dbgActs();
// trigger sled via Space-like path
for (let i = 0; i < 10; i++) __owStep(1/30, 0, 0, false, performance.now());
dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
out.sledMode = __ow.mode && __ow.mode.kind;
let maxv = 0; for (let i = 0; i < 300 && __ow.mode; i++) { __owStep(1/30, 0, 0, false, performance.now()); }
out.sledEnd = [K.pos.x - __ow.SLED[0], K.pos.y - __ow.SLED[1], z0 - K.hAt(K.pos.x, K.pos.y)];
__shots = [
  ['rink', `__ow.mode = null; __ctx.teleport(${__ow.RINK[0]}, ${__ow.RINK[1]} - 20); __ctx.setYaw(3.14); __ctx.setPitch(.5); __ctx.setDist(22)`],
  ['lucia', `__ctx.clock.t = 16.5; __ctx.applyTime(); __ctx.teleport(${__ow.RINK[0]}, 0); __ctx.teleport(1491.9 + 44, -378.1); __ctx.setPitch(.35); __ctx.setDist(14); __ctx.setYaw(1.57)`],
  ['fw', `__ow.fireworks()`],
  ['fw2', `(() => { for (let i = 0; i < 120; i++) __owStep(0.05, 0, 0, false, performance.now()); })()`],
  ['bonfire', `__ow.FWoff = 1; __ctx.setSeason('var'); __ctx.clock.t = 21; __ctx.applyTime(); __ctx.teleport(${__ow.BONFIRE[0]} + 14, ${__ow.BONFIRE[1]}); __ctx.setYaw(1.57); __ctx.setPitch(.3); __ctx.setDist(10)`],
  ['beach', `__ctx.setSeason('sommar'); __ctx.clock.t = 14; __ctx.applyTime(); __ctx.teleport(${__ow.BEACH.x} - ${__ow.BEACH.nx} * 6, ${__ow.BEACH.y} - ${__ow.BEACH.ny} * 6); __ctx.setYaw(-Math.atan2(${__ow.BEACH.nx}, ${__ow.BEACH.ny})); __ctx.setDist(14)`],
  ['swim', `for (let i = 0; i < 6; i++) __owStep(1/30,0,0,false,performance.now()); dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); __ctx.setDist(9); window.__swimY = __ctx.player.position.y`],
  ['picnic', `__ow.mode = null; __ctx.teleport(${__ow.RINK[0]}, ${__ow.RINK[1]} - 20); __ctx.setYaw(3.14); __ctx.setPitch(.5); __ctx.setDist(22)`],
  ['leaves', `__ctx.setSeason('host'); const p = __ow.PILES[0]; __ctx.teleport(p.x + 5, p.y); __ctx.setYaw(1.57); __ctx.setPitch(.4); __ctx.setDist(9)`],
];
out.lucia = 0; return out;
