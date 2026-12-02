const K = __ctx, P = __parked, out = {};
// teleport near a parked car on Kungsklippan and get in
const pc = P.near(1470, -265, 60); K.teleport(pc[0] + 2, pc[1]); await new Promise(r => setTimeout(r, 400));
out.near = !!P.near(K.pos.x, K.pos.y, 3.6);
out.entered = __voiKey(); out.on = !!__ow.car.on;
const x0 = K.pos.x, y0 = K.pos.y;
let t = 0; for (let i = 0; i < 160; i++) { __owStep(1/30, 0, 1, false, t += 33); }
out.speed = __ow.car.on.v; out.moved = Math.hypot(K.pos.x - x0, K.pos.y - y0);
for (let i = 0; i < 60; i++) __owStep(1/30, 1, 1, false, t += 33);
for (let i = 0; i < 200; i++) __owStep(1/30, 0, -1, false, t += 33);
out.v2 = __ow.car.on.v;
for (let i = 0; i < 90; i++) __owStep(1/30, 0, 1, false, t += 33);
for (let i = 0; i < 120; i++) __owStep(1/30, 0, -1, false, t += 33);
out.vstop = __ow.car.on.v;
// stop fully, then leave
for (let i = 0; i < 30; i++) __owStep(1/30, 0, 0, false, t += 33);
__ow.car.on.v = 0;
out.pos = [K.pos.x, K.pos.y];
__shots = [['drive', "__voiKey(); __voiKey()"]];
out.exited = __voiKey(); out.off = !__ow.car.on; out.after = [K.pos.x, K.pos.y]; out.visible = K.player.visible;
// get back in and drive into a wall to check we stay out of buildings
__voiKey(); for (let i = 0; i < 400; i++) __owStep(1/30, .3, 1, true, t += 33);
out.inBuilding = K.inBuildingQ ? K.inBuildingQ(K.pos.x, K.pos.y) : null; out.final = [K.pos.x, K.pos.y];
return out;
