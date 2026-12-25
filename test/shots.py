import asyncio, subprocess, time, sys, json
from playwright.async_api import async_playwright
# usage: shots.py prefix '[["name", place_or_[x,y], [yaw,pitch,dist]], ...]'
prefix = sys.argv[1]; SHOTS = json.loads(sys.argv[2])
async def main():
    srv = subprocess.Popen(['python3','-m','http.server','8765','-d','/home/claude/kgame/site'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1100,'height':680})
        logs=[]; pg.on('console', lambda m: logs.append(f'{m.type}: {m.text}')); pg.on('pageerror', lambda e: logs.append(f'PAGEERROR: {e}'))
        t0=time.time()
        await pg.goto('http://localhost:8765/index.html')
        try:
            for _ in range(360):
                if await pg.evaluate("!document.getElementById('go').disabled"): break
                if any('PAGEERROR' in l for l in logs): raise Exception('page error')
                await pg.wait_for_timeout(500)
        except Exception as e:
            print('\n'.join(logs)); raise
        print('load s', round(time.time()-t0,1))
        await pg.click('#go')
        for name, where, view in SHOTS:
            if isinstance(where,str):
                await pg.evaluate("n=>{for(const b of document.querySelectorAll('#chips button')) if(b.textContent===n){document.getElementById('big').classList.add('on');b.click();}}", where)
            elif where:
                await pg.evaluate(f"__k.teleport({where[0]},{where[1]})")
            await pg.evaluate(f"__k.view({view[0]},{view[1]},{view[2]})")
            await pg.wait_for_timeout(2500)
            await pg.screenshot(path=f'/home/claude/kgame/test/{prefix}_{name}.png')
        print('\n'.join(l for l in logs if 'GPU stall' not in l and '404' not in l)[-3000:])
        await b.close()
    srv.terminate()
asyncio.run(main())
