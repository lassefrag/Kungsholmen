"""Screenshots of known places in free walk. Usage: python3 test/views.py name x y yaw pitch dist [...]"""
import asyncio, subprocess, time, sys, os, json
from playwright.async_api import async_playwright
SITE = os.path.join(os.path.dirname(__file__), '..', 'site'); OUT = os.path.join(os.path.dirname(__file__), 'out'); os.makedirs(OUT, exist_ok=True)
V = json.loads(sys.argv[1])
async def main():
    srv = subprocess.Popen(['python3', '-m', 'http.server', '8794', '-d', SITE], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 1000, 'height': 620})
        err = []; pg.on('pageerror', lambda e: err.append(str(e)))
        await pg.goto('http://localhost:8794/index.html')
        for _ in range(400):
            if await pg.evaluate("!document.getElementById('go').disabled"): break
            await pg.wait_for_timeout(500)
        await pg.evaluate("localStorage.setItem('khr_intro','true')")
        await pg.click('#go'); await pg.wait_for_timeout(800)
        await pg.evaluate("document.querySelectorAll('#menuext button, #card button').forEach(b=>{ if(/Fri promenad/.test(b.textContent)) b.click(); })"); await pg.wait_for_timeout(2500)
        await pg.evaluate("__k.setTime(13)")
        for v in V:
            if len(v) > 7: await pg.evaluate(f"__ctx.clock.t = {v[7]}; __ctx.applyTime()")
            if len(v) > 6: await pg.evaluate(f"window.__ctx.setSeason('{v[6]}')"); await pg.wait_for_timeout(800)
            await pg.evaluate(f"__k.teleport({v[1]},{v[2]})"); await pg.wait_for_timeout(600)
            await pg.evaluate(f"__k.view({v[3]},{v[4]},{v[5]})")
            await pg.evaluate(f"(() => {{ let now = performance.now() / 1000; for (let i = 0; i < 1800; i++) {{ now += 1 / 30; window.__buses(1 / 30, {v[1]}, {v[2]}); window.__traffic(1 / 30, {v[1]}, {v[2]}, now, window.__busList); }} }})()")
            await pg.wait_for_timeout(2500)
            await pg.screenshot(path=os.path.join(OUT, 'v_' + v[0] + '.png'))
        print('errors', err[:3]); await b.close()
    srv.terminate()
asyncio.run(main())
