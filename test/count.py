import asyncio, subprocess, time
from playwright.async_api import async_playwright
async def main():
    srv = subprocess.Popen(['python3','-m','http.server','8765','-d','/home/claude/kgame/site'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':390,'height':780}, has_touch=True, is_mobile=True)
        await pg.goto('http://localhost:8765/index.html')
        await pg.wait_for_function("!document.getElementById('go').disabled", timeout=120000)
        await pg.screenshot(path='/home/claude/kgame/test/m0.png')
        await pg.tap('#go'); await pg.wait_for_timeout(2000)
        await pg.screenshot(path='/home/claude/kgame/test/m1.png')
        await b.close()
    srv.terminate()
asyncio.run(main())
