const K = __ctx, P = __parked, out = { runs: [] };
for (const [x, y] of [[1100, -150], [700, -300], [1300, -500], [900, 0]]) {
  const pc = P.list.find(c => !c.hidden && Math.hypot(c[0]-x, c[1]-y) < 120); if (!pc) { out.runs.push('nocar'); continue; } K.teleport(pc[0] + 2, pc[1]); await new Promise(r => setTimeout(r, 200));
  if (!__voiKey()) { out.runs.push('noenter'); continue; }
  const tr = []; let t = 0, maxv = 0, hits = 0;
  for (let i = 0; i < 240; i++) { const v0 = __ow.car.on.v; __owStep(1/30, 0, 1, false, t += 33); if (__ow.car.on.v < v0 - .5) hits++; maxv = Math.max(maxv, __ow.car.on.v); if (i % 40 == 0) tr.push(+__ow.car.on.v.toFixed(1)); }
  out.runs.push({ at: [x, y], maxv: +maxv.toFixed(1), hits, tr, road: K.nearestRoad(K.pos.x, K.pos.y, [0])?.d?.toFixed(1) });
  __ow.car.on.v = 0; __voiKey();
}
const pc = P.list.find(c => !c.hidden && Math.hypot(c[0]-1100, c[1]+150) < 300); K.teleport(pc[0] + 2, pc[1]); __voiKey(); let t = 0; for (let i = 0; i < 40; i++) __owStep(1/30, 0, 1, false, t += 33);
__shots = [['drive', "0"]];
return out;
