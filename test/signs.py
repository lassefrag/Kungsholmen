import asyncio, subprocess, time
from playwright.async_api import async_playwright
async def main():
    srv = subprocess.Popen(['python3','-m','http.server','8774','-d','/home/claude/kgame/site'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1000,'height':620})
        logs=[]; pg.on('pageerror', lambda e: logs.append(str(e))); pg.on("response", lambda r: logs.append("404 "+r.url) if r.status==404 else None)
        await pg.goto('http://localhost:8774/index.html')
        for _ in range(360):
            if await pg.evaluate("!document.getElementById('go').disabled"): break
            await pg.wait_for_timeout(500)
        await pg.click('#go')
        print(await pg.evaluate("JSON.stringify([window.__nShopSigns, window.__nDoors])"))
        shots = [('sg_torg', 1185, -392, 12, -1.2, .25, 14), ('sg_ica', 1180, -415, 12, 2.6, .22, 12), ('sg_torg_night', 1185, -392, 21, -1.2, .25, 14), ('sg_door', 1149, -352, 12, 0, .2, 9)]
        for name, x, y, t, yaw, pit, d in shots:
            await pg.evaluate(f"__k.setTime({t}); __k.teleport({x},{y}); __k.view({yaw},{pit},{d})"); await pg.wait_for_timeout(2500)
            await pg.screenshot(path=f'/home/claude/kgame/test/{name}.png')
        print(logs[:6]); await b.close()
    srv.terminate()
asyncio.run(main())
