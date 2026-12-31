import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from g import *
JS="""(()=>{const K=__ctx,D=K.D,out=[];const names=D.names||[]; const seen=new Set(); let km=0;
 const go=(path,kind,nm)=>{ // walk with a little sideways sliding like a player holding W
   K.pos.x=path[0][0];K.pos.y=path[0][1]; if(!K.pip(K.shore,K.pos.x,K.pos.y)||K.inBuildingQ(K.pos.x,K.pos.y)) return; {const q=K.LV.surf(K.pos.x,K.pos.y,K.hGo(K.pos.x,K.pos.y,Math.atan2(path[1][0]-path[0][0],path[1][1]-path[0][1]))+.4);K.setLvl(q.d,q.z);} let st=0;
   for(let i=1;i<path.length;i++){ if(K.inBuildingQ(path[i][0],path[i][1])) return; let guard=0; while(Math.hypot(path[i][0]-K.pos.x,path[i][1]-K.pos.y)>.7&&guard++<900){ const dx=path[i][0]-K.pos.x,dy=path[i][1]-K.pos.y,l=Math.hypot(dx,dy),x0=K.pos.x,y0=K.pos.y,h0=K.getH(); K.pos.x+=dx/l*.21;K.pos.y+=dy/l*.21; const wx=K.pos.x,wy=K.pos.y; K.collide(K.pos,.38); let hit=null; if(Math.hypot(K.pos.x-wx,K.pos.y-wy)>.02){ let bd=.45; for(const e of K.near(K.grid,wx,wy)){ if(e.gap||(e.lv&&e.lv!==K.getLvl())) continue; const ex=e[2]-e[0],ey=e[3]-e[1],t=Math.max(0,Math.min(1,((wx-e[0])*ex+(wy-e[1])*ey)/(ex*ex+ey*ey||1))),dd=Math.hypot(wx-e[0]-ex*t,wy-e[1]-ey*t); if(dd<bd){bd=dd;hit=e;} } } const c=Math.hypot(K.pos.x-wx,K.pos.y-wy)>.02; K.tryStep(x0,y0,false); km+=.21; const m=((K.pos.x-x0)*dx+(K.pos.y-y0)*dy)/l; if(m<.05) st++; else st=Math.max(0,st-1);
       if(st>12){ const q=K.LV.surf(x0+dx/l*.21,y0+dy/l*.21,h0); out.push([kind,nm,+K.pos.x.toFixed(1),+K.pos.y.toFixed(1),!c?'step':!hit?'edge?':hit.car?'car':hit.lv?'rail':hit.shore?'shore':hit.tree?'tree':'wall',+(q.z-h0).toFixed(2),hit?hit.slice(0,4).map(v=>+v.toFixed(1)):0]); K.pos.x=path[i][0];K.pos.y=path[i][1]; const w=K.LV.surf(K.pos.x,K.pos.y,h0+1);K.setLvl(w.d,w.z); st=0; break; } } } };
 for(const r of D.roads){ if(r.b||r.t) continue; const p=[]; for(let i=0;i<r.p.length;i+=2) p.push([r.p[i]/10,r.p[i+1]/10]); if(p.length<2) continue; const nm=(D.roadNames&&D.roadNames[r.n])||r.n; const W=(r.w||40)/10>40?6:(r.w||6);
   go(p,'mitt'+r.k,nm); if(r.k===0){ const w=W>3&&W<40?W:6; for(const o of [w*.25,-w*.25]) go(p.map((q,i)=>{const a=p[Math.max(0,i-1)],b=p[Math.min(p.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [q[0]-(b[1]-a[1])/l*o,q[1]+(b[0]-a[0])/l*o];}),'fil',nm);
     for(let i=0;i<p.length-1;i++){const a=p[i],b=p[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<6) continue; for(let t=4;t<l;t+=14){const x=a[0]+(b[0]-a[0])*t/l,y=a[1]+(b[1]-a[1])*t/l,nx=-(b[1]-a[1])/l,ny=(b[0]-a[0])/l,h=w/2+1.4; for(const s of [1,-1]) go([[x,y],[x+nx*h*s,y+ny*h*s]],'ut',nm),go([[x+nx*h*s,y+ny*h*s],[x,y]],'in',nm);}} } }
 __k.teleport(1100,-300); return {km:km/1000,out};})()"""
async def main():
    async with G() as g:
        await g.free(); print(await g.ev("[Object.keys(__ctx.D).join(),JSON.stringify(__ctx.D.roads[5]).slice(0,200)]")); r=await g.ev(JS); json.dump(r['out'],open('/tmp/walk.json','w')); from collections import Counter
        print('km',r['km'],len(r['out']),Counter((q[0],q[4]) for q in r['out']))
        for k in ('mitt0','mitt1','mitt2','fil'):
            L=[q for q in r['out'] if q[0]==k and q[4]!='car']; print(k,len(L)); [print('  ',q) for q in L]
        L=[q for q in r['out'] if q[0] in('ut','in') and q[4] in('wall','tree','rail','edge?')]; print('kors',len(L)); print(L[:400:8])
asyncio.run(main())
