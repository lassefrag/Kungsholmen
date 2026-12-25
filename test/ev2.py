import asyncio, subprocess, time, sys
from playwright.async_api import async_playwright
async def main():
    srv = subprocess.Popen(['python3','-m','http.server','8770','-d','/home/claude/kgame/site'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':800,'height':500})
        logs=[]; pg.on('pageerror', lambda e: logs.append(str(e)))
        await pg.goto('http://localhost:8770/index.html')
        for _ in range(360):
            if await pg.evaluate("!document.getElementById('go').disabled"): break
            await pg.wait_for_timeout(500)
        await pg.click('#go')
        await pg.evaluate("__k.teleport(1237,-370)")
        for w in range(int(sys.argv[1])):
            await pg.wait_for_timeout(2000)
            print(await pg.evaluate(sys.argv[2]))
        print(logs[:5])
        await b.close()
    srv.terminate()
asyncio.run(main())
