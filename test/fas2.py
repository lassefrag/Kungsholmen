import asyncio, subprocess, time, sys
from playwright.async_api import async_playwright
SHOTS = [
 ('spawn', None, (0.6,0.32,8.5)),
 ('torg_high', None, (2.4,0.75,60)),
 ('fridhemsplan', 'Fridhemsplan', (1.2,0.3,9)),
 ('fredhall', (-800,-380), (0.3,0.5,40)),
 ('stadshuset', 'Stadshuset', (2.6,0.35,30)),
 ('kronoberg', 'Kronobergsparken', (0.8,0.28,10)),
 ('hill', (600,150), (1.9,0.18,20)),
]
async def main():
    srv = subprocess.Popen(['python3','-m','http.server','8765','-d','/home/claude/kgame/site'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1100,'height':680})
        logs=[]; pg.on('console', lambda m: logs.append(f'{m.type}: {m.text}')); pg.on('pageerror', lambda e: logs.append(f'PAGEERROR: {e}'))
        t0=time.time()
        await pg.goto('http://localhost:8765/index.html')
        await pg.wait_for_function("!document.getElementById('go').disabled", timeout=180000)
        print('load s', round(time.time()-t0,1))
        await pg.click('#go')
        places = await pg.evaluate("(()=>{const o={};document.querySelectorAll('#chips button').forEach(b=>o[b.textContent]=1);return Object.keys(o)})()")
        print(places)
        for name, where, (y,pi,d) in SHOTS:
            if isinstance(where,str):
                await pg.evaluate("n=>{for(const b of document.querySelectorAll('#chips button')) if(b.textContent===n){document.getElementById('big').classList.add('on');b.click();}}", where)
            elif where:
                await pg.evaluate(f"__k.teleport({where[0]},{where[1]})")
            await pg.evaluate(f"__k.view({y},{pi},{d})")
            await pg.wait_for_timeout(2500)
            await pg.screenshot(path=f'/home/claude/kgame/test/f2_{name}.png')
        await pg.keyboard.press('KeyM'); await pg.wait_for_timeout(800)
        await pg.screenshot(path='/home/claude/kgame/test/f2_map.png')
        print('\n'.join(l for l in logs if 'GPU stall' not in l)[-3000:])
        await b.close()
    srv.terminate()
asyncio.run(main())
