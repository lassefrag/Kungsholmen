import asyncio, subprocess, time, sys
from playwright.async_api import async_playwright
async def main():
    srv = subprocess.Popen(['python3','-m','http.server','8765','-d','/home/claude/kgame/site'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':800,'height':500})
        logs=[]; pg.on('pageerror', lambda e: logs.append(f'PAGEERROR: {e}'))
        await pg.goto('http://localhost:8765/index.html')
        for _ in range(240):
            if await pg.evaluate("!document.getElementById('go').disabled"): break
            if logs: print(logs); break
            await pg.wait_for_timeout(500)
        for expr in sys.argv[1:]: print(expr, '=>', await pg.evaluate(expr))
        await b.close()
    srv.terminate()
asyncio.run(main())
