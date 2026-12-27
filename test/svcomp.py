"""Street-level game views to set beside Street View pictures. Usage: python3 test/svcomp.py '[[name,x,y,heading_deg,season?],...]'"""
import asyncio, subprocess, time, sys, os, json, math
from playwright.async_api import async_playwright
SITE = os.path.join(os.path.dirname(__file__), '..', 'site'); OUT = os.path.join(os.path.dirname(__file__), 'out'); os.makedirs(OUT, exist_ok=True)
V = json.loads(sys.argv[1])
async def main():
    srv = subprocess.Popen(['python3', '-m', 'http.server', '8795', '-d', SITE], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': int(os.environ.get('VW', 520)), 'height': int(os.environ.get('VH', 736))})
        err = []; pg.on('pageerror', lambda e: err.append(str(e))); pg.on('console', lambda m: m.type == 'error' and 'Failed to load' not in m.text and err.append(m.text[:1500]))
        pg.on('response', lambda r: r.status == 404 and err.append('404 ' + r.url))
        await pg.goto('http://localhost:8795/index.html')
        for _ in range(400):
            if await pg.evaluate("!document.getElementById('go').disabled"): break
            await pg.wait_for_timeout(500)
        await pg.evaluate("localStorage.setItem('khr_intro','true')")
        await pg.evaluate("document.getElementById('go').click()"); await pg.wait_for_timeout(800)
        await pg.evaluate("document.querySelectorAll('#menuext button, #card button').forEach(b=>{ if(/Fri promenad/.test(b.textContent)) b.click(); })"); await pg.wait_for_timeout(2500)
        if err: print('errors', err[:3]); await b.close(); srv.terminate(); return
        await pg.evaluate("__k.setTime(13); document.body.classList.add('owphoto')")
        for v in V:
            if len(v) > 4 and v[4]: await pg.evaluate(f"window.__ctx.setSeason('{v[4]}')"); await pg.wait_for_timeout(800)
            if len(v) > 8: await pg.evaluate(f"__k.setTime({v[8]})")
            await pg.evaluate(f"__k.teleport({v[1]},{v[2]})"); await pg.wait_for_timeout(500)
            await pg.evaluate(f"window.__fpCam = {{x:{v[1]}, y:{v[2]}, h:{v[5] if len(v)>5 else 2.4}, hd:{math.radians(v[3])}, p:{v[6] if len(v)>6 else 0.1}, fov:{v[7] if len(v)>7 else 100}}}")
            await pg.wait_for_timeout(2500)
            await pg.screenshot(path=os.path.join(OUT, 'c_' + v[0] + '.png'))
        print('errors', err[:3]); await b.close()
    srv.terminate()
asyncio.run(main())
