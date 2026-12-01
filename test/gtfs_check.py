import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
async def main():
    srv = subprocess.Popen(['python3','-m','http.server','8773','-d','/home/claude/kgame/site'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':900,'height':560})
        logs=[]; pg.on('pageerror', lambda e: logs.append(str(e)))
        await pg.goto('http://localhost:8773/index.html')
        for _ in range(360):
            if await pg.evaluate("!document.getElementById('go').disabled"): break
            await pg.wait_for_timeout(500)
        await pg.click('#go')
        for h in [8, 13, 1.5]:
            await pg.evaluate(f"__k.setTime({h})"); await pg.wait_for_timeout(3000)
            r = await pg.evaluate("""(()=>{const S=__signs; const noServe=S.filter(s=>s.lines&&s.lines.length&&!s.serve.length).map(s=>s.name);
              const rows=S.filter(s=>s.serve.length).slice(0,6).map(s=>s.name+(s.plat?' '+s.plat:'')+': '+__busNext(s).map(([l,w])=>l.ref+' '+Math.round(w)+'s').join(', '));
              return JSON.stringify({noServe, rows, signs:S.length})})()""")
            print(h, r)
        # sample bus visibility around Fridhemsplan
        await pg.evaluate("__k.setTime(8.2); __k.teleport(376,38)"); await pg.wait_for_timeout(6000)
        print(await pg.evaluate("__busList.map(e=>e.l.ref+(e.dwell>=0?'@'+e.l.st[e.dwell][1]:'')).join(' ')"))
        await pg.evaluate("__k.view(2.4,.5,30)"); await pg.wait_for_timeout(1500)
        await pg.screenshot(path='/home/claude/kgame/test/g_fridhem.png')
        print(logs[:5]); await b.close()
    srv.terminate()
asyncio.run(main())
