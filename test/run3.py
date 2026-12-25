import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
OUT='/home/claude/kgame/test/'
async def main():
    srv = subprocess.Popen(['python3','-m','http.server','8777','-d','/home/claude/kgame/site'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1000,'height':620})
        logs=[]; pg.on('pageerror', lambda e: logs.append('ERR '+str(e)))
        await pg.goto('http://localhost:8777/index.html')
        for _ in range(400):
            if await pg.evaluate("!document.getElementById('go').disabled"): break
            await pg.wait_for_timeout(500)
        await pg.click('#runbtn'); await pg.wait_for_timeout(1200)
        await pg.fill('#rname','Testare'); await pg.click('#rstart'); await pg.wait_for_timeout(3000)
        S = lambda: pg.evaluate("JSON.stringify({done:__rdbg.S.done, have:__rdbg.S.have, money:__rdbg.S.money, t:Math.round(__rdbg.S.t), cream:__rdbg.S.cream, cp:__rdbg.S.cp})")
        async def goto(expr):
            p = await pg.evaluate(expr); await pg.evaluate(f"__k.teleport({p[0]},{p[1]})"); await pg.wait_for_timeout(700)
            return await pg.evaluate("document.getElementById('ract').textContent")
        # mamma without things
        print(await goto("__rdbg.M.targets.mamma.p")); await pg.keyboard.press('Space'); await pg.wait_for_timeout(400); await pg.screenshot(path=OUT+'m_mamma_no.png'); await pg.keyboard.press('Space')
        await pg.evaluate("(()=>{const S=__rdbg.S; S.have.flowers=S.have.food=true; __k.ride.carry.flowers=true; __k.ride.carry.bag=true;})()")
        await pg.wait_for_timeout(500); await pg.screenshot(path=OUT+'m_carry.png')
        await pg.keyboard.press('Space'); await pg.wait_for_timeout(400); await pg.screenshot(path=OUT+'m_mamma_eat.png')
        for i in range(25):
            await pg.wait_for_timeout(500)
            if await pg.evaluate("!!document.querySelector('#rbox .opt')"): break
        await pg.screenshot(path=OUT+'m_mamma_more.png'); await pg.keyboard.press('Digit2'); await pg.wait_for_timeout(500)
        print('mamma', await S())
        # wilmer
        print(await goto("__rdbg.M.targets.wilmer.p")); await pg.keyboard.press('Space')
        for i in range(30):
            await pg.wait_for_timeout(400)
            if await pg.evaluate("!!document.querySelector('#rbox .bar u')"): break
        await pg.screenshot(path=OUT+'m_wilmer.png')
        for i in range(200):
            ok = await pg.evaluate("(()=>{const s=document.querySelector('#rbox .bar s'), u=document.querySelector('#rbox .bar u'); if(!s||!u) return 'gone'; const x=parseFloat(s.style.left), a=parseFloat(u.style.left), w=parseFloat(u.style.width); return x>a+2&&x<a+w-2})()")
            if ok == 'gone': break
            if ok: await pg.keyboard.press('Space'); await pg.wait_for_timeout(300)
            else: await pg.wait_for_timeout(30)
        print('wilmer', await S())
        # preem + bench
        print(await goto("__rdbg.M.targets.preem.p")); await pg.keyboard.press('Space'); await pg.wait_for_timeout(300); await pg.keyboard.press('Digit1'); await pg.wait_for_timeout(500)
        await pg.screenshot(path=OUT+'m_coffee.png')
        print(await goto("__rdbg.M.bench")); await pg.keyboard.press('Space'); await pg.wait_for_timeout(4000)
        print('preem', await S())
        # vitec
        print(await goto("__rdbg.M.targets.vitec.p")); await pg.keyboard.press('Space'); await pg.wait_for_timeout(600); await pg.screenshot(path=OUT+'m_vitec.png'); await pg.wait_for_timeout(2500)
        print('vitec', await S())
        # run checkpoints: teleport through them
        cps = await pg.evaluate("__rdbg.M.runCps")
        for i,c in enumerate(cps):
            await pg.evaluate(f"__k.pos.x={c[0]}; __k.pos.y={c[1]}"); await pg.wait_for_timeout(700)
            if i == 1: await pg.evaluate("__k.view(-Math.atan2(%f,%f),.3,9)" % (cps[2][0]-c[0], cps[2][1]-c[1])); await pg.wait_for_timeout(500); await pg.screenshot(path=OUT+'m_run.png')
        print('run', await S())
        # events: force mamma call + neighbour
        await pg.evaluate("__rdbg.S.done.mamma=false; __rdbg.S.events.mamma=1; __rdbg.S.events.granne=0"); await pg.wait_for_timeout(800); await pg.screenshot(path=OUT+'m_call.png'); await pg.keyboard.press('Space'); await pg.wait_for_timeout(400)
        await pg.evaluate("__rdbg.S.events.granne=1"); await pg.wait_for_timeout(1200); await pg.screenshot(path=OUT+'m_granne.png')
        for i in range(8): await pg.keyboard.press('Space'); await pg.wait_for_timeout(120)
        await pg.wait_for_timeout(400)
        print('events', await S(), await pg.evaluate("!!__rdbg.MOD"))
        await pg.evaluate("__k.view(0.5,.9,40)"); await pg.wait_for_timeout(500); await pg.keyboard.press('KeyM'); await pg.wait_for_timeout(800); await pg.screenshot(path=OUT+'m_map.png'); await pg.keyboard.press('KeyM')
        print('\n'.join(logs[:12])); await b.close()
    srv.terminate()
asyncio.run(main())
