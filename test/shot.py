import asyncio, sys, subprocess, time
from playwright.async_api import async_playwright
async def main():
    srv = subprocess.Popen(['python3','-m','http.server','8765','-d','/home/claude/kgame/site'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':1100,'height':680})
        logs=[]
        pg.on('console', lambda m: logs.append(f'{m.type}: {m.text}'))
        pg.on('pageerror', lambda e: logs.append(f'PAGEERROR: {e}'))
        await pg.goto('http://localhost:8765/index.html')
        await pg.wait_for_function("!document.getElementById('go').disabled", timeout=120000)
        await pg.wait_for_timeout(1500)
        await pg.screenshot(path='/home/claude/kgame/test/0_title.png')
        await pg.click('#go'); await pg.wait_for_timeout(1500)
        await pg.screenshot(path='/home/claude/kgame/test/1_spawn.png')
        steps = sys.argv[1:] or ['KeyW:2500']
        for i,s in enumerate(steps):
            k,ms = s.split(':')
            if k=='wheel':
                await pg.mouse.move(550,340)
                for _ in range(int(ms)): await pg.mouse.wheel(0,100); await pg.wait_for_timeout(50)
            elif k=='drag':
                await pg.mouse.move(550,340); await pg.mouse.down(); await pg.mouse.move(550+int(ms),340, steps=10); await pg.mouse.up()
            else:
                await pg.keyboard.down(k); await pg.wait_for_timeout(int(ms)); await pg.keyboard.up(k)
            await pg.wait_for_timeout(600)
            await pg.screenshot(path=f'/home/claude/kgame/test/{i+2}_{k}.png')
        fps = await pg.evaluate("new Promise(r=>{let n=0,t=performance.now();function f(){n++;if(performance.now()-t<2000)requestAnimationFrame(f);else r(n/2)}requestAnimationFrame(f)})")
        print('fps(swiftshader)', fps)
        print('\n'.join(logs[-20:]))
        await b.close()
    srv.terminate()
asyncio.run(main())
