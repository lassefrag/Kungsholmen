const K = __ctx, out = {};
K.setSeason('vinter'); K.clock.t = 16.5; K.applyTime();
K.teleport(1491.9 + 44, -378.1);
for (let i = 0; i < 20; i++) __owStep(1/30, 0, 0, false, performance.now());
let n = 0, ps = []; K.scene.traverse(o => { if (o.type === 'Group' && o.children.some(c => c.isMesh && c.geometry.type === 'SphereGeometry')) {} });
out.people = __ow.people.map(p => [p.season, p.av.g.visible, Math.round(p.av.g.position.x), Math.round(-p.av.g.position.z)]); out.pos = [K.pos.x, K.pos.y];
__shots = [['lucia', `__ctx.teleport(1489, -338); __ctx.setPitch(.3); __ctx.setDist(9); __ctx.setYaw(3.14)`], ['fw', `__ow.fireworks(); for (let i = 0; i < 100; i++) __owStep(0.05, 0, 0, false, performance.now())`], ['fw2', `for (let i = 0; i < 30; i++) __owStep(0.05, 0, 0, false, performance.now())`]];
return out;
