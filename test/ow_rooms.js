const K = __ctx, out = {};
out.doors = __ow.doors.length; out.kinds = [...new Set(__ow.doors.map(d => d.kind))];
const wil = __ow.doors.find(d => d.kind === 'wilmer'); out.wil = !!wil;
K.teleport(wil.x, wil.y); await new Promise(r => setTimeout(r, 300));
out.posNearWil = [K.pos.x - wil.x, K.pos.y - wil.y];
__ow.enterRoom(wil); out.room = __ow.room && __ow.room.name; out.seats = __ow.room.seats.length; out.spots = __ow.room.spots.length;
K.setSeason('host');
__shots = [
  ['wilmer', "__ctx.setPitch(.78)"],
  ['wilmer_sit', "(() => { const R = __ow.room, st = R.seats.find(s => !s.busy); __ctx.pos.x = R.ox + st.x; __ctx.pos.y = R.oy + st.y + 0.6; })()"],
  ['cafe', "__ow.leave(); __ow.enterRoom(__ow.doors.find(d => d.kind === 'cafe'))"],
  ['bakery', "__ow.leave(); __ow.enterRoom(__ow.doors.find(d => d.kind === 'bakery'))"],
  ['super', "__ow.leave(); __ow.enterRoom(__ow.doors.find(d => d.kind === 'super')); __ctx.pos.y += 4"],
  ['out', "__ow.leave()"],
];
return out;
