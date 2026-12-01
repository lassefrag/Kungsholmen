import asyncio, subprocess, time
from playwright.async_api import async_playwright
OUT='/home/claude/kgame/test/'
async def main():
    srv = subprocess.Popen(['python3','-m','http.server','8779','-d','/home/claude/kgame/site'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':900,'height':560})
        await pg.goto('http://localhost:8779/index.html')
        for _ in range(400):
            if await pg.evaluate("!document.getElementById('go').disabled"): break
            await pg.wait_for_timeout(500)
        await pg.click('#go'); await pg.wait_for_timeout(800)
        await pg.evaluate("__k.teleport(1170,-370); __k.setTime(12)")
        for i,(lk,y) in enumerate([("{kon:2,har:0,harf:1,mossa:0,jacka:0}","front"),("{kon:0,har:1,harf:2,mossa:1,jacka:3}","front"),("{kon:1,har:2,harf:0,mossa:0,jacka:5}","front"),("{kon:1,har:3,harf:3,mossa:2,jacka:2}","side")]):
            yaw = {'back':'-0.5','front':'Math.PI-0.5','side':'Math.PI/2-0.5'}[y]
            await pg.evaluate(f"window.__ctx.setLook({lk}); window.__ctx.setHeading(0.5); __k.view({yaw},.12,2.6)"); await pg.wait_for_timeout(900)
            await pg.screenshot(path=OUT+f'av{i}_{y}.png', clip={'x':300,'y':120,'width':300,'height':330})
        await b.close()
    srv.terminate()
asyncio.run(main())
