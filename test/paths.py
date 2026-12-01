import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
async def main():
    srv = subprocess.Popen(['python3','-m','http.server','8781','-d','/home/claude/kgame/site'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':600,'height':400})
        await pg.goto('http://localhost:8781/index.html')
        for _ in range(400):
            if await pg.evaluate("!document.getElementById('go').disabled"): break
            await pg.wait_for_timeout(500)
        D = await pg.evaluate("""(()=>{
          const C=window.__ctx, test=(pts)=>{ const p={x:pts[0][0],y:pts[0][1]}; for(let i=1;i<pts.length;i++){ const [tx,ty]=pts[i]; for(let k=0;k<4000;k++){ const dx=tx-p.x, dy=ty-p.y, d=Math.hypot(dx,dy); if(d<.3) break; p.x+=dx/d*.15; p.y+=dy/d*.15; C.collide(p,.38);} } const e=pts.at(-1); return Math.hypot(p.x-e[0],p.y-e[1]).toFixed(1)+' end '+p.x.toFixed(0)+','+p.y.toFixed(0); };
          return JSON.stringify({ jeppe: test([[1474,-193],[1482,-195],[1506,-199],[1527,-176]]), jeppeRev: test([[1527,-176],[1506,-199],[1482,-195],[1474,-193]]) });
        })()""")
        print(D)
        await b.close()
    srv.terminate()
asyncio.run(main())
