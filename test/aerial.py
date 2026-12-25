import asyncio, subprocess, time
from playwright.async_api import async_playwright
async def main():
    srv = subprocess.Popen(['python3','-m','http.server','8765','-d','/home/claude/kgame/site'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1100,'height':680})
        await pg.goto('http://localhost:8765/index.html')
        await pg.wait_for_function("!document.getElementById('go').disabled", timeout=120000)
        await pg.click('#go')
        for i,(x,y,yaw,pit,d) in enumerate([(1170,-386,2.4,1.0,180),(-300,-450,0.3,0.45,60),(1750,-560,2.2,0.25,70),(600,100,1.0,0.7,120)]):
            await pg.evaluate(f"__k.pos.x={x};__k.pos.y={y};__k.view({yaw},{pit},{d})")
            await pg.wait_for_timeout(2500)
            await pg.screenshot(path=f'/home/claude/kgame/test/a{i}.png')
        await b.close()
    srv.terminate()
asyncio.run(main())
