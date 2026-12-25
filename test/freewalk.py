"""Free walk: click Fri promenad, hold W, check that the player moved."""
import asyncio, subprocess, time, os, sys
from playwright.async_api import async_playwright
SITE = os.path.join(os.path.dirname(__file__), '..', 'site')
async def main():
    srv = subprocess.Popen(['python3', '-m', 'http.server', '8795', '-d', SITE], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    ok = False
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 360, 'height': 240})
        await pg.add_init_script("localStorage.setItem('khr_settings', JSON.stringify({quality:'låg'}))")
        err = []; pg.on('pageerror', lambda e: err.append(str(e))); pg.on('console', lambda m: m.type == 'error' and err.append(m.text)); pg.on('response', lambda r: r.status == 404 and err.append('404 ' + r.url))
        await pg.goto('http://localhost:8795/index.html')
        for _ in range(400):
            if await pg.evaluate("!document.getElementById('go').disabled && /Fri/.test(document.getElementById('go').textContent)"): break
            await pg.wait_for_timeout(500)
        await pg.evaluate("document.getElementById('go').click()"); await pg.wait_for_timeout(3000)
        await pg.screenshot(path=os.path.join(os.path.dirname(__file__), 'out', 'free0.png'))
        a = await pg.evaluate("[__k.pos.x, __k.pos.y]")
        await pg.mouse.click(500, 300)
        f0 = await pg.evaluate("new Promise(r => { let n = 0; const t = performance.now(); const f = () => { n++; if (performance.now() - t < 2000) requestAnimationFrame(f); else r(n / 2); }; requestAnimationFrame(f); })")
        print('fps', f0, 'MOD', await pg.evaluate("JSON.stringify(window.__rdbg.MOD && window.__rdbg.MOD())"))
        await pg.keyboard.down('w'); await pg.wait_for_timeout(6000); await pg.keyboard.up('w')
        c = await pg.evaluate("[__k.pos.x, __k.pos.y]")
        await pg.screenshot(path=os.path.join(os.path.dirname(__file__), 'out', 'free1.png'))
        dbg = await pg.evaluate("JSON.stringify({modal: window.__modalOpen, run: window.__run && {frozen: window.__run.frozen, lock: window.__run.lock}, big: document.querySelector('#big') && document.querySelector('#big').className, keys: Object.keys(__ctx.keys).filter(k => __ctx.keys[k]), rbox: document.querySelector('#rbox') && getComputedStyle(document.querySelector('#rbox')).display})")
        print('from', a, 'to', c, 'dbg', dbg[:300]); print('errors', err[:5])
        ok = abs(a[0] - c[0]) + abs(a[1] - c[1]) > 1  # headless runs at 1-3 fps, so the distance is small
        await b.close()
    srv.terminate(); print('moved', ok); sys.exit(0 if ok else 1)
asyncio.run(main())
