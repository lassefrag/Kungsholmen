const K = __ctx, out = {};
out.cards = __ow.cards.length; out.names = __ow.cards.map(c => c.name);
const c = __ow.cards[3]; K.teleport(c.x + 1, c.y); await new Promise(r => setTimeout(r, 300));
__owStep(1/30, 0, 0, false, performance.now());
K.pos.x = c.x; K.pos.y = c.y; __owStep(1/30, 0, 0, false, performance.now());
out.got = __ow.save.cards.slice(); out.money = __ow.save.money;
const c2 = __ow.cards[5]; K.teleport(c2.x + 4, c2.y + 2); K.setYaw(2.2); K.setPitch(.25); K.setDist(7);
__shots = [['card', "0"], ['photo', "__ow.setPhoto(true); dispatchEvent(new KeyboardEvent('keydown', {code: 'Digit2'}))"]];
return out;
