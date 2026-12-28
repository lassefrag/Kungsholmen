"""A robot runs the whole round at the game's own speeds along the streets, plays the small games at a human pace, and reports the time. Usage: python3 test/tidtagning.py [bike|foot]"""
import asyncio,subprocess,time,json,sys,math,heapq,os
from playwright.async_api import async_playwright
SITE=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','site'); D=json.load(open(SITE+'/kungsholmen.json')); MODE=sys.argv[1] if len(sys.argv)>1 else 'bike'
N={}; 
def add(a,b):
    d=math.dist(a,b); N.setdefault(a,[]).append((b,d)); N.setdefault(b,[]).append((a,d))
for r in D['roads']:
    if r.get('b') or r.get('t'): pass
    p=[(r['p'][i]/10,r['p'][i+1]/10) for i in range(0,len(r['p']),2)]
    for a,b in zip(p,p[1:]):
        n=max(1,int(math.dist(a,b)//12)); q=[(round(a[0]+(b[0]-a[0])*k/n,1),round(a[1]+(b[1]-a[1])*k/n,1)) for k in range(n+1)]
        for u,v in zip(q,q[1:]):
            if u!=v: add(u,v)
L=list(N); grid={}
for q in L: grid.setdefault((int(q[0]//8),int(q[1]//8)),[]).append(q)
for q in L:
    for i in(-1,0,1):
        for j in(-1,0,1):
            for w in grid.get((int(q[0]//8)+i,int(q[1]//8)+j),[]):
                if w!=q and math.dist(q,w)<5: N[q].append((w,math.dist(q,w)+.5))
K0=set()
for r in D['roads']:
    if r['k']==0:
        p=[(r['p'][i]/10,r['p'][i+1]/10) for i in range(0,len(r['p']),2)]
        for a,b in zip(p,p[1:]):
            n=max(1,int(math.dist(a,b)//12)); K0|={(round(a[0]+(b[0]-a[0])*k/n,1),round(a[1]+(b[1]-a[1])*k/n,1)) for k in range(n+1)}
def path(a,b,road=False):
    L_=[q for q in L if q in K0] if road else L
    s=min(L_,key=lambda q:math.dist(q,a)); e=min(L_,key=lambda q:math.dist(q,b)); h=[(0,s)]; D_={s:0}; P={}
    while h:
        d,u=heapq.heappop(h)
        if u==e: break
        if d>D_[u]: continue
        for v,w in N[u]:
            if road and v not in K0: continue
            if d+w<D_.get(v,1e9): D_[v]=d+w; P[v]=u; heapq.heappush(h,(d+w,v))
    r=[e]
    while r[-1]!=s: r.append(P[r[-1]])
    r=r[::-1]; return [r[i] for i in range(0,len(r),1)]+[tuple(b)]
BOT="""window.__bot=(()=>{ const K=__ctx,B={pts:[],i:0,on:false,mode:'walk',log:[]}; const R=__rdbg; let wait=0,seen=null,stuck=0,lx=0,ly=0,side=0;
 const f=()=>{ requestAnimationFrame(f); const S=R.S; if(!S||S.counting||S.finished) { K.keys.KeyW=false; return; } const now=S.t;
  const M=R.MOD; if(M){ K.keys.KeyW=false; const box=document.getElementById('rbox'); if(M!==seen){ seen=M; wait=now+1.1; }
    if(now<wait) return; const belt=box.querySelector('.belt');
    if(belt){ const z=belt.clientWidth/2, names=[...box.querySelector('.note').childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join(' '); for(const it of box.querySelectorAll('.bitem:not(.got)')){ const m=/translateX\\((-?[\\d.]+)px/.exec(it.style.transform); if(m&&Math.abs(+m[1]+30-z)<16&&names.includes(it.querySelector('small').textContent)){ M.key('Space'); wait=now+.3; return; } } return; }
    if(M.key&&/vispas/.test(box.textContent)){ M.key(B.w?'ArrowLeft':'ArrowRight'); B.w=!B.w; wait=now+.16; return; }
    if(M.key){ M.key('Space'); wait=now+.18; return; } const b=M.btns.find(b=>!b.disabled); wait=now+1; b&&b.click(); return; }
  seen=null; if(S.frozen||!B.on) { K.keys.KeyW=false; return; }
  const t=B.pts[B.i]; if(!t){ K.keys.KeyW=false; return; } const dx=t[0]-K.pos.x,dy=t[1]-K.pos.y,d=Math.hypot(dx,dy); if(d<(B.i===B.pts.length-1?1.6:(K.ride.on?8:3))){ B.i++; return; }
  if(Math.hypot(K.pos.x-lx,K.pos.y-ly)<.05) stuck++; else stuck=0; lx=K.pos.x; ly=K.pos.y; if(stuck>12){ side=now+.7; B.sg=-(B.sg||1); stuck=0; B.st=(B.st||0)+1; } const a=Math.atan2(dx,dy)+(now<side?B.sg*1.2:0); K.setYaw(-a); K.keys.KeyW=true; K.keys.ShiftLeft=true; };
 requestAnimationFrame(f); return B; })()"""
async def main():
    srv=subprocess.Popen(['python3','-m','http.server','8791','-d',SITE],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); pg=await b.new_page(viewport={'width':320,'height':240}); pg.on('pageerror',lambda e:print('ERR',str(e)[:300],flush=True)); ev=pg.evaluate
        await pg.goto('http://localhost:8791/index.html'); await pg.wait_for_function("!document.getElementById('go').disabled",timeout=300000,polling=500); await ev("localStorage.setItem('khr_intro','true')")
        print('boot',flush=True); await ev("__rdbg.openSetup()"); await pg.wait_for_timeout(1500); await ev("document.getElementById('rstart').click()"); await pg.wait_for_timeout(300)
        await ev("(()=>{const r=__ctx.renderer; r.render=()=>{}; r.shadowMap.autoUpdate=false;})()"); await ev(BOT); await ev("window.__mode='%s'"%MODE)
        async def go(pt,why,act=True,lim=150,last=None):
            a=await ev("[__k.pos.x,__k.pos.y]"); r=path(a,pt) if last is None else [tuple(q) for q in last]; await ev(f"(()=>{{__bot.pts={json.dumps(r)};__bot.i=0;__bot.on=true;}})()"); t0=await ev("__rdbg.S.t")
            for it in range(1500):
                if it%80==0: print('  ..',why,await ev("__rdbg.S?[+__rdbg.S.t.toFixed(1),+__k.pos.x.toFixed(),+__k.pos.y.toFixed(),__bot.i,__bot.pts.length,!!__rdbg.MOD,__rdbg.S.counting,!!__rdbg.S.frozen,+__ctx.getSpeed().toFixed(1)]:null"),flush=True)
                await pg.wait_for_timeout(100); q=await ev("__rdbg.S?[__rdbg.S.t,document.getElementById('ract').style.display==='block'?document.getElementById('ract').textContent:'',__bot.i,__bot.pts.length,!!__rdbg.MOD,__rdbg.S.finished,Object.keys(__rdbg.S.done).join()]:[0,'',0,0,false,true,'']")
                if q[5] or why in q[6].split(','): break
                if act and q[1] and not q[4] and 'taxi' not in q[1]:
                    if 'Kliv av' in q[1]: await pg.keyboard.press('KeyF'); await pg.wait_for_timeout(200)
                    await pg.keyboard.press('Space'); await pg.wait_for_timeout(150)
                if q[1] and False: pass
                if q[2]>=q[3] and not act and not q[4]: break
                if q[0]-t0>lim: print('LIMIT',why,q,await ev("[__k.pos.x,__k.pos.y]")); break
            q=await ev("__rdbg.S?[+__rdbg.S.t.toFixed(1),__rdbg.S.money,__bot.st||0,Object.keys(__rdbg.S.done).join()]:null"); print(why,q,flush=True); return q
        T=await ev("__rdbg.M.targets"); SK=len(sys.argv)>2
        if SK: await pg.wait_for_timeout(2500); await ev("(()=>{const S=__rdbg.S,c=__rdbg.RUNCPS;for(const k of ['flowers','food','mamma'])S.done[k]=true;S.cp=c.length-1;S.events.mamma=0;__k.pos.x=c[c.length-1][0]+9;__k.pos.y=c[c.length-1][1]-2;})()")
        else: await go(T['flowers']['p'],'flowers')
        if not SK:
            pos=await ev("[__k.pos.x,__k.pos.y]"); st=await ev("__rdbg.STORES.map(s=>s.p)"); m=T['mamma']['p']; st=min(st,key=lambda q:math.dist(q,pos)+math.dist(q,m)); await go(st,'food')
            if await ev("__rdbg.S.cream&&!__rdbg.S.have.cream"): await go(st,'cream',lim=8)
            await go(m,'mamma')
        cp=await ev("__rdbg.RUNCPS"); m=await ev('[__k.pos.x,__k.pos.y]'); r=[tuple(cp[-1])] if SK else path(m,cp[0])[:-1]+[tuple(cp[0])]
        for q in cp[1:] if not SK else []: r+=path(r[-1],q)
        await go(cp[-1],'run',act=False,last=r); await pg.wait_for_timeout(500)
        if MODE=='bike':
            q=await ev("(()=>{const b=__k.nearBike();return [b.x,b.y]})()"); await go(q,'bike',act=False,last=[q],lim=12); await pg.keyboard.press('KeyF'); await pg.wait_for_timeout(300); print('on bike',await ev("__ctx.ride.on"))
        vb=await ev("__rdbg.VAN.back"); here=await ev("[__k.pos.x,__k.pos.y]"); await go(vb,'box',last=path(here,vb,True)); br=await ev("__rdbg.bridge"); await go(None,'bridge',act=False,last=[[br['x']+br['dx']*k,br['y']+br['dy']*k] for k in range(-6,int(br['finishL'])+8,8)])
        await pg.wait_for_timeout(500); print('FINISH',await ev("__rdbg.S&&[__rdbg.S.t,__rdbg.S.penalty,__rdbg.S.splits]")); await b.close()
    srv.terminate()
asyncio.run(main())
