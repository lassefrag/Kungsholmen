const K = __ctx, P = __parked, out = {};
const pc = P.near(1470, -265, 60); K.teleport(pc[0] + 2, pc[1]); await new Promise(r => setTimeout(r, 400));
__voiKey(); const c = __ow.car.on; out.start = [K.pos.x, K.pos.y, c.h, c.L, c.W];
const q = { x: K.pos.x, y: K.pos.y }; K.collide(q, .9); out.pushC = [q.x - K.pos.x, q.y - K.pos.y];
const q2 = { x: K.pos.x, y: K.pos.y }; K.pushOutOfVehicles(q2, .9); out.pushV = [q2.x - K.pos.x, q2.y - K.pos.y];
// list edges near
const es = []; for (const e of K.near(K.grid, K.pos.x, K.pos.y)) { if (e.gap) continue; es.push(e); }
out.nEdges = es.length; out.sample = es.slice(0, 3).map(e => JSON.stringify(e).slice(0, 200));
let t = 0; out.trace = [];
for (let i = 0; i < 20; i++) { __owStep(1/30, 0, 1, false, t += 33); out.trace.push([+K.pos.x.toFixed(2), +K.pos.y.toFixed(2), +c.v.toFixed(2)]); }
const [fx, fy] = [Math.sin(c.h), Math.cos(c.h)]; const fxp = K.pos.x + fx * 1.5, fyp = K.pos.y + fy * 1.5; out.front = [fxp, fyp];
const segd = (e) => { const ex = e[2]-e[0], ey = e[3]-e[1], l2 = ex*ex+ey*ey||1, t = Math.max(0, Math.min(1, ((fxp-e[0])*ex+(fyp-e[1])*ey)/l2)); return Math.hypot(fxp-e[0]-ex*t, fyp-e[1]-ey*t); };
out.hits = K.near(K.grid, fxp, fyp).filter(e => !e.gap && segd(e) < 1.2).map(e => [JSON.stringify(e).slice(0,120), segd(e).toFixed(2), Object.keys(e).filter(k=>isNaN(+k)).join(',')]);
out.lil = (K.D.lilacs||[]).filter(l => Math.hypot(l[0]-fxp, l[1]-fyp) < 4);
return out;
