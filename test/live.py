import asyncio, subprocess, time, sys, json
from playwright.async_api import async_playwright
SHOTS = json.loads(sys.argv[2]); prefix = sys.argv[1]
async def main():
    srv = subprocess.Popen(['python3','-m','http.server','8767','-d','/home/claude/kgame/site'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width':1100,'height':680})
        logs=[]; pg.on('pageerror', lambda e: logs.append(f'PAGEERROR: {e}')); pg.on('console', lambda m: logs.append(m.text) if m.type=='error' else None)
        await pg.add_init_script("window.STYLE='ts1'")
        await pg.goto('http://localhost:8767/index.html')
        for _ in range(360):
            if await pg.evaluate("!document.getElementById('go').disabled"): break
            if any('PAGEERROR' in l for l in logs): print(logs); return
            await pg.wait_for_timeout(500)
        await pg.click('#go')
        for name, x, y, view, hour in SHOTS:
            await pg.evaluate(f"__k.setTime({hour}); __k.teleport({x},{y}); __k.view({view[0]},{view[1]},{view[2]})")
            await pg.wait_for_timeout(3500)
            await pg.screenshot(path=f'/home/claude/kgame/test/{prefix}_{name}.png')
            print(name, await pg.evaluate("document.getElementById('street').textContent + ' | ' + document.getElementById('place').textContent"))
        print([l for l in logs if '404' not in l][:10])
        await b.close()
    srv.terminate()
asyncio.run(main())
