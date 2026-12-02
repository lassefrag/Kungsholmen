"""Screenshot of the character setup screen (the player up close at the door)."""
import asyncio, subprocess, time, os
from playwright.async_api import async_playwright
SITE = os.path.join(os.path.dirname(__file__), '..', 'site'); OUT = os.path.join(os.path.dirname(__file__), 'out')
async def main():
    srv = subprocess.Popen(['python3', '-m', 'http.server', '8798', '-d', SITE], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 1000, 'height': 620}); err = []; pg.on('pageerror', lambda e: err.append(str(e)))
        await pg.goto('http://localhost:8798/index.html')
        for _ in range(400):
            if await pg.evaluate("!document.getElementById('go').disabled && /Fri/.test(document.getElementById('go').textContent)"): break
            await pg.wait_for_timeout(500)
        await pg.click('#runbtn'); await pg.wait_for_timeout(5000)
        await pg.screenshot(path=os.path.join(OUT, 'setup.png')); print('errors', err[:3]); await b.close()
    srv.terminate()
asyncio.run(main())
