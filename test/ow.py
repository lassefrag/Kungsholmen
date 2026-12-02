"""Open-world checks: start free walk, run a JS snippet (async, returns JSON), take screenshots it asks for.
usage: python3 test/ow.py test/ow_drive.js"""
import asyncio, subprocess, time, os, sys, json
from playwright.async_api import async_playwright
SITE = os.path.join(os.path.dirname(__file__), '..', 'site'); OUT = os.path.join(os.path.dirname(__file__), 'out')
async def main():
    js = open(sys.argv[1]).read()
    srv = subprocess.Popen(['python3', '-m', 'http.server', '8796', '-d', SITE], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 1000, 'height': 620})
        await pg.add_init_script("localStorage.setItem('khr_settings', JSON.stringify({quality:'låg'}))")
        err = []; pg.on('pageerror', lambda e: err.append(str(e))); pg.on('console', lambda m: m.type in ('error', 'warning') and 'GPU stall' not in m.text and 'Canvas2D' not in m.text and err.append(m.text[:300]))
        await pg.goto('http://localhost:8796/index.html')
        for _ in range(400):
            if await pg.evaluate("!document.getElementById('go').disabled && /Fri/.test(document.getElementById('go').textContent)"): break
            await pg.wait_for_timeout(500)
        await pg.click('#go'); await pg.wait_for_timeout(2500)
        await pg.expose_function('shot', lambda name: None)
        try: res = await pg.evaluate("async () => { const shots = []; window.__shotReq = n => shots.push(n); const r = await (async () => {" + js + "})(); return JSON.stringify({ r, shots }); }")
        except Exception as e: print('EXC', str(e)[:400]); print('errors', err[:6]); await b.close(); srv.terminate(); return
        d = json.loads(res); print('result', json.dumps(d['r'])[:3000])
        for n in d['shots']: pass
        # snippets that want pictures set window.__shots = [[name, jsToRunBefore], ...]
        shots = await pg.evaluate("window.__shots || []")
        for name, pre in shots:
            await pg.evaluate(pre); await pg.wait_for_timeout(1500)
            await pg.screenshot(path=os.path.join(OUT, 'ow_' + name + '.png'))
        print('errors', err[:6])
        await b.close()
    srv.terminate()
asyncio.run(main())
