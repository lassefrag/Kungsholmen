import asyncio, subprocess, time
from playwright.async_api import async_playwright
async def main():
    srv = subprocess.Popen(['python3','-m','http.server','8772','-d','/home/claude/kgame/site'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':900,'height':560})
        logs=[]; pg.on('pageerror', lambda e: logs.append(str(e)))
        await pg.goto('http://localhost:8772/index.html')
        for _ in range(360):
            if await pg.evaluate("!document.getElementById('go').disabled"): break
            await pg.wait_for_timeout(500)
        await pg.click('#go'); await pg.evaluate("__k.setTime(12)")
        await pg.evaluate("const s=[...document.querySelectorAll('#chips button')];")
        print(await pg.evaluate("(()=>{const d=__k.soon(); __k.teleport(d[0],d[1]); return JSON.stringify(d)})()"))
        boarded=False
        for i in range(70):
            await pg.wait_for_timeout(2000)
            txt = await pg.evaluate("[...document.querySelectorAll('button.chip')].filter(b=>b.style.display==='block'&&b.textContent.startsWith('Kliv på')).map(b=>b.textContent).join('|')")
            if txt:
                print('offer', txt); await pg.keyboard.press('KeyG'); boarded=True; break
        if boarded:
            for i in range(4):
                await pg.wait_for_timeout(5000)
                print(await pg.evaluate("document.getElementById('street').textContent + ' | ' + document.getElementById('place').textContent"))
            await pg.screenshot(path='/home/claude/kgame/test/board.png')
        print(logs[:5])
        await b.close()
    srv.terminate()
asyncio.run(main())
