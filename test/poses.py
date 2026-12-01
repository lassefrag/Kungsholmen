import asyncio, subprocess, time
from playwright.async_api import async_playwright
OUT='/home/claude/kgame/test/po/'
import os; os.makedirs(OUT, exist_ok=True)
async def main():
    srv = subprocess.Popen(['python3','-m','http.server','8791','-d','/home/claude/kgame/site'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':800,'height':500})
        logs=[]; pg.on('pageerror', lambda e: logs.append('ERR '+str(e))); pg.on('console', lambda m: logs.append(m.text) if m.type=='error' else None)
        await pg.goto('http://localhost:8791/index.html')
        for _ in range(400):
            if await pg.evaluate("!document.getElementById('go').disabled"): break
            await pg.wait_for_timeout(500)
        await pg.click('#go'); await pg.wait_for_timeout(500)
        await pg.evaluate("__k.setTime(12); __k.setSeason('sommar'); __k.teleport(1170,-370)"); await pg.wait_for_timeout(1500)
        async def side(name, setup, ms=900):
            await pg.evaluate(setup); await pg.wait_for_timeout(ms)
            await pg.evaluate("window.__ctx.setHeading(0); __k.view(Math.PI/2 + 0.35, .15, 4.2)"); await pg.wait_for_timeout(500)
            await pg.screenshot(path=OUT+name)
        await side('1_idle.png', "0")
        await pg.keyboard.down('KeyW'); await side('2_run.png', "0", 700); await pg.keyboard.up('KeyW')
        await pg.keyboard.down('KeyW'); await pg.keyboard.down('ShiftLeft'); await side('2b_sprint.png', "0", 700); await pg.keyboard.up('ShiftLeft'); await pg.keyboard.up('KeyW')
        nb = await pg.evaluate("(()=>{const b=__k.nearBike(); return [b.x,b.y]})()"); await pg.evaluate(f"__k.pos.x={nb[0]}; __k.pos.y={nb[1]}"); await pg.wait_for_timeout(300); await pg.keyboard.press('KeyF'); await pg.wait_for_timeout(300)
        await pg.keyboard.down('KeyW'); await side('3_bike.png', "0", 600); await pg.keyboard.up('KeyW'); await pg.keyboard.press('KeyF')
        await pg.keyboard.down('KeyW'); await side('4_box.png', "__k.ride.carry.box=true", 700); await pg.keyboard.up('KeyW')
        await side('5_bag.png', "__k.ride.carry.box=false; __k.ride.carry.bag=true; __k.ride.carry.flowers=true", 700)
        print('\n'.join(logs[:8])); await b.close()
    srv.terminate()
asyncio.run(main())
