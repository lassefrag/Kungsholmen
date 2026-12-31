import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from g import *
async def main():
    async with G() as g:
        ev=g.ev; await g.free()
        print('ext',await ev("__ctx.traffic.lanes.filter(l=>l.exit).map(l=>[l.p.at(-1).map(v=>v|0),l.exit.L|0,l.exit.h[0].toFixed(1),l.exit.h.at(-1).toFixed(1)])"),'in',await ev("__ctx.traffic.inlets.map(l=>[l.p[0].map(v=>v|0),l.p.at(-1).map(v=>v|0),l.L|0])"))
        await ev("__k.teleport(700,440)"); 
        r=await ev("""(()=>{const K=__ctx;let T=1e5;const seen={};let far=0,ext=0;for(let i=0;i<2400;i++){T+=.1;__walkers(.1,700,440);__traffic(.1,700,440,T,window.__busList);if(i%100==99){const A=K.traffic.agents;ext=Math.max(ext,A.filter(a=>a.lane.ext).length);far=Math.max(far,A.filter(a=>a.lane.out).length);} } return {n:K.traffic.agents.length,ext,far,z:K.traffic.agents.filter(a=>a.lane.ext||a.lane.out).map(a=>[a.x|0,a.y|0,a.z&&+a.z.toFixed(1)])}})()"""); print(r)
        # walk every bridge
        r=await ev("""(()=>{const K=__ctx,out=[];for(const d of K.DK.D){ if(!d.k) continue; const p=d.p,n=p.length; for(const off of [0,.25,-.25,.42,-.42,.47,-.47]) for(const dir of [1,-1]){ const pt=i=>{const a=p[Math.max(0,i-1)],b=p[Math.min(n-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [p[i][0]-(b[1]-a[1])/l*off*d.w,p[i][1]+(b[0]-a[0])/l*off*d.w];};
          const ends=(e)=>{const a=pt(e?n-1:0),b=pt(e?n-2:1),l=Math.hypot(a[0]-b[0],a[1]-b[1])||1;return [a[0]+(a[0]-b[0])/l*25,a[1]+(a[1]-b[1])/l*25];};
          const idx=[...Array(n).keys()]; if(dir<0) idx.reverse(); const path=idx.map(pt); const shut=d.shut||[]; const s=dir>0?0:1; if(!shut.includes(s)) path.unshift(ends(s)); if(!shut.includes(1-s)) path.push(ends(1-s));
          K.pos.x=path[0][0];K.pos.y=path[0][1]; const q=K.LV.surf(K.pos.x,K.pos.y,shut.includes(s)?p[s?n-1:0][2]+.5:60); K.setLvl(q.d,q.z); let last=q.z,bad=null,stuck=0;
          for(let i=1;i<path.length&&!bad;i++){ let guard=0; while(Math.hypot(path[i][0]-K.pos.x,path[i][1]-K.pos.y)>.6&&guard++<2000){ const dx=path[i][0]-K.pos.x,dy=path[i][1]-K.pos.y,l=Math.hypot(dx,dy),x0=K.pos.x,y0=K.pos.y; K.pos.x+=dx/l*.2;K.pos.y+=dy/l*.2; K.collide(K.pos,.38); K.tryStep(x0,y0,false); const h=K.getH(); if(last-h>1.2){bad=['FALL',K.pos.x|0,K.pos.y|0,+last.toFixed(1),+h.toFixed(1)];break;} last=h; if(Math.hypot(K.pos.x-x0,K.pos.y-y0)<.03) stuck++; else stuck=Math.max(0,stuck-.2); if(stuck>15){bad=['STUCK',K.pos.x|0,K.pos.y|0,+h.toFixed(1)];break;} } }
          if(bad) out.push([d.n,off,dir,...bad]); } } __k.teleport(700,440); return out;})()"""); print('bridges'); [print('  ',x) for x in r]
asyncio.run(main())
