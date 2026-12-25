import asyncio, subprocess, time, sys, json
from playwright.async_api import async_playwright
# still.py style out.png x y yaw pitch dist [w h]
style, out, x, y, yaw, pit, dist = sys.argv[1], sys.argv[2], *map(float, sys.argv[3:8])
W, H = (int(sys.argv[8]), int(sys.argv[9])) if len(sys.argv) > 9 else (1600, 1000)
async def main():
    srv = subprocess.Popen(['python3','-m','http.server','8766','-d','/home/claude/kgame/site'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':W,'height':H}, device_scale_factor=1)
        logs=[]; pg.on('pageerror', lambda e: logs.append(f'PAGEERROR: {e}'))
        await pg.add_init_script(f"window.STYLE='{style}'")
        await pg.goto('http://localhost:8766/index.html')
        for _ in range(360):
            if await pg.evaluate("!document.getElementById('go').disabled"): break
            if logs: print(logs); return
            await pg.wait_for_timeout(500)
        await pg.click('#go')
        await pg.add_style_tag(content='#sign,#mini,#help,#osm{display:none!important}')
        await pg.evaluate(f"__k.teleport({x},{y})"); await pg.evaluate(f"__k.view({yaw},{pit},{dist})")
        await pg.wait_for_timeout(5000)
        await pg.screenshot(path=out)
        print(logs)
        await b.close()
    srv.terminate()
asyncio.run(main())
