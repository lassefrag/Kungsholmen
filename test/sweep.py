import asyncio, subprocess, time, json, sys
from playwright.async_api import async_playwright
OUT='/home/claude/kgame/test/sw/'
import os; os.makedirs(OUT, exist_ok=True)
async def main():
    srv = subprocess.Popen(['python3','-m','http.server','8780','-d','/home/claude/kgame/site'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('pageerror', lambda e: logs.append('ERR '+str(e))); pg.on('console', lambda m: logs.append(m.text) if m.type=='error' else None)
        await pg.goto('http://localhost:8780/index.html')
        for _ in range(400):
            if await pg.evaluate("!document.getElementById('go').disabled"): break
            await pg.wait_for_timeout(500)
        print(logs[:5])
        await pg.click('#go'); await pg.wait_for_timeout(800)
        print(await pg.evaluate("JSON.stringify({land: window.__landFilter, arches: window.__arches, racks: window.__extraRacks})"))
        await pg.evaluate("__k.setTime(12); __k.setSeason('sommar')")
        pts = json.loads(sys.argv[1]) if len(sys.argv) > 1 else []
        for i,(x,y,yaw,pit,d) in enumerate(pts):
            await pg.evaluate(f"__k.teleport({x},{y}); __k.view({yaw},{pit},{d})"); await pg.wait_for_timeout(1600)
            await pg.screenshot(path=OUT+f's{i:02d}.png')
        print(logs[:8]); await b.close()
    srv.terminate()
asyncio.run(main())
