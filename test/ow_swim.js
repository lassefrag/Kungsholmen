const K = __ctx, out = {}, B = __ow.BEACH;
K.setSeason('sommar'); K.teleport(B.x - B.nx * 6, B.y - B.ny * 6);
for (let i = 0; i < 10; i++) __owStep(1/30, 0, 0, false, performance.now());
out.acts = __ow.dbgActs().filter(Boolean);
dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
out.mode = __ow.mode && __ow.mode.kind;
await new Promise(r => setTimeout(r, 2500));
out.py = K.player.position.y; out.g = __owGround(K.pos.x, K.pos.y); out.h = K.hAt(K.pos.x, K.pos.y); out.pip = K.pip(K.shore, K.pos.x, K.pos.y);
__shots = [["swim", "__ctx.setDist(8); __ctx.setPitch(.3)"]]; return out;
