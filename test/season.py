import asyncio, subprocess, time, sys, json
from playwright.async_api import async_playwright
SH = json.loads(sys.argv[1])
async def main():
    srv = subprocess.Popen(['python3','-m','http.server','8771','-d','/home/claude/kgame/site'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1100,'height':680})
        logs=[]; pg.on('pageerror', lambda e: logs.append(str(e)))
        t0=time.time()
        await pg.goto('http://localhost:8771/index.html')
        for _ in range(360):
            if await pg.evaluate("!document.getElementById('go').disabled"): break
            if logs: print(logs); return
            await pg.wait_for_timeout(500)
        print('load', round(time.time()-t0,1))
        await pg.click('#go')
        for name, seas, hour, x, y, v in SH:
            await pg.evaluate(f"__k.setSeason('{seas}'); __k.setTime({hour}); __k.teleport({x},{y}); __k.view({v[0]},{v[1]},{v[2]})")
            await pg.wait_for_timeout(4000)
            await pg.screenshot(path=f'/home/claude/kgame/test/s_{name}.png')
        print(logs)
        await b.close()
    srv.terminate()
asyncio.run(main())
