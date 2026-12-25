import asyncio, subprocess, time
from playwright.async_api import async_playwright
async def main():
    srv = subprocess.Popen(['python3','-m','http.server','8768','-d','/home/claude/kgame/site'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1100,'height':680})
        logs=[]; pg.on('pageerror', lambda e: logs.append(f'PAGEERROR: {e}'))
        await pg.goto('http://localhost:8768/index.html')
        for _ in range(360):
            if await pg.evaluate("!document.getElementById('go').disabled"): break
            if logs: print(logs); return
            await pg.wait_for_timeout(500)
        await pg.click('#go')
        await pg.evaluate("__k.teleport(392,-12); const b=__k.nearBike(); __k.pos.x=b.x+1; __k.pos.y=b.y; __k.view(2.0,0.3,9)")
        await pg.wait_for_timeout(1500)
        await pg.screenshot(path='/home/claude/kgame/test/r0.png')
        print('btn', await pg.evaluate("document.getElementById('bikebtn').style.display + ' ' + document.getElementById('bikebtn').textContent"))
        await pg.keyboard.press('KeyF'); await pg.wait_for_timeout(500)
        print('riding', await pg.evaluate("__k.ride.on"))
        await pg.keyboard.down('KeyW'); await pg.wait_for_timeout(1500); await pg.screenshot(path='/home/claude/kgame/test/r1.png'); await pg.keyboard.up('KeyW')
        await pg.wait_for_timeout(500)
        await pg.evaluate("__k.view(0.8,0.2,6)"); await pg.wait_for_timeout(1000); await pg.screenshot(path='/home/claude/kgame/test/r2.png')
        await pg.keyboard.press('KeyF'); await pg.wait_for_timeout(500); print('riding', await pg.evaluate("__k.ride.on"))
        print(logs)
        await b.close()
    srv.terminate()
asyncio.run(main())
