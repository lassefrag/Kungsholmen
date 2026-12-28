import asyncio,subprocess,time,json,sys
from playwright.async_api import async_playwright
async def main():
    srv=subprocess.Popen(['python3','-m','http.server','8797','-d','/home/claude/kreal/site'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); pg=await b.new_page(viewport={'width':400,'height':300})
        pg.on('pageerror',lambda e:print('ERR',str(e)[:300],flush=True))
        await pg.goto('http://localhost:8797/index.html'); await pg.wait_for_function("!document.getElementById('go').disabled",timeout=300000)
        await pg.evaluate("localStorage.setItem('khr_intro','true')"); await pg.evaluate("document.getElementById('go').click()"); await pg.wait_for_timeout(1500)
        for x,y in ((700,-490),(690,-440),(1000,-590),(575,-60),(1130,-90)):
            r=await pg.evaluate("""([x,y])=>{ const K=window.__ctx; K.teleport(x,y); const px=K.pos.x,py=K.pos.y; let T=window.__T||1e5; const S=[]; const st=new Map(); for(let i=0;i<1800;i++){ T+=.1; __walkers(.1,px,py); __traffic(.1,px,py,T,window.__busList); const A=K.traffic.agents; for(const a of A) st.set(a,a.v<.3?(st.get(a)||0)+.1:0); if(i%200===199) S.push(A.filter(a=>a.v<.3).length+'/'+A.length); }
              window.__T=T; const L=K.traffic.agents.filter(a=>st.get(a)>15).map(a=>[a.x|0,a.y|0,st.get(a)|0,a.phase,+(a.path.c.at(-1)-a.s).toFixed(0)]); return {me:[px|0,py|0,K.asphAt(px,py)],S,L:L.length,ex:L.slice(0,14)}; }""",[x,y]); print(json.dumps(r),flush=True)
        await b.close()
    srv.terminate()
asyncio.run(main())
