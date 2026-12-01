import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
OUT='/home/claude/kgame/test/r5/'
import os; os.makedirs(OUT, exist_ok=True)
async def main():
    srv = subprocess.Popen(['python3','-m','http.server','8782','-d','/home/claude/kgame/site'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1000,'height':620})
        logs=[]; pg.on('pageerror', lambda e: logs.append('ERR '+str(e)))
        await pg.goto('http://localhost:8782/index.html')
        for _ in range(400):
            if await pg.evaluate("!document.getElementById('go').disabled"): break
            await pg.wait_for_timeout(500)
        await pg.click('#runbtn'); await pg.wait_for_timeout(1500); await pg.screenshot(path=OUT+'00_setup.png')
        await pg.fill('#rname','Lasse'); await pg.click('#rstart'); await pg.wait_for_timeout(3200)
        await pg.screenshot(path=OUT+'01_start.png')
        S = lambda: pg.evaluate("JSON.stringify({done:__rdbg.S.done, money:__rdbg.S.money, t:Math.round(__rdbg.S.t)})")
        async def tp(x,y):
            await pg.evaluate(f"__k.teleport({x},{y})"); await pg.wait_for_timeout(900)
            return await pg.evaluate("document.getElementById('ract').style.display==='block' ? document.getElementById('ract').textContent : '-'")
        async def mod(): return await pg.evaluate("!!__rdbg.MOD")
        # flowers
        fp = await pg.evaluate("__rdbg.M.targets.flowers.p"); print('flowers', await tp(*fp))
        await pg.keyboard.press('Space'); await pg.wait_for_timeout(500); await pg.screenshot(path=OUT+'02_flowers.png'); await pg.keyboard.press('Space'); await pg.wait_for_timeout(600)
        # food at the nearest store
        st = await pg.evaluate("(()=>{let b=null,bd=1e9; for(const s of __rdbg.STORES){const d=Math.hypot(s.p[0]-__k.pos.x,s.p[1]-__k.pos.y); if(d<bd){bd=d;b=s}} return [b.p[0],b.p[1],b.name]})()")
        print('store', st, await tp(st[0], st[1]))
        await pg.keyboard.press('Space'); await pg.wait_for_timeout(600); await pg.screenshot(path=OUT+'03_shelf.png')
        names = await pg.evaluate("[...document.querySelectorAll('#rbox [data-note]')].map(e=>e.innerText)")
        want = [w.replace('📝','').strip() for w in (names[0].split('\n') if names else [])]
        print('list', want)
        for w in want:
            await pg.evaluate(f"[...document.querySelectorAll('#rbox .opt')].find(b=>b.innerText.includes('{w}')).click()"); await pg.wait_for_timeout(250)
        await pg.wait_for_timeout(600); print('after food', await S())
        # mamma + whisk
        mp = await pg.evaluate("__rdbg.M.targets.mamma.p"); print('mamma', await tp(*mp))
        await pg.keyboard.press('Space'); await pg.wait_for_timeout(500); await pg.screenshot(path=OUT+'04_whisk.png')
        for i in range(12):
            await pg.keyboard.press('ArrowLeft'); await pg.wait_for_timeout(60); await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(60)
        await pg.wait_for_timeout(500); print('after mamma', await S())
        # preem + bench
        pp = await pg.evaluate("__rdbg.M.targets.preem.p"); print('preem', await tp(*pp))
        await pg.keyboard.press('Space'); await pg.wait_for_timeout(400); await pg.keyboard.press('Space'); await pg.wait_for_timeout(500)
        bp = await pg.evaluate("__rdbg.M.bench"); print('bench', bp, await tp(*bp)); await pg.keyboard.press('Space'); await pg.wait_for_timeout(3000)
        print('after preem', await S())
        # vitec photo: press when flash
        vp = await pg.evaluate("__rdbg.M.targets.vitec.p"); print('vitec', await tp(*vp))
        await pg.keyboard.press('Space'); await pg.wait_for_timeout(300); await pg.screenshot(path=OUT+'05_photo.png')
        for i in range(80):
            fl = await pg.evaluate("(document.querySelector('#rbox .list')||{}).textContent||''")
            if '⚡' in fl: await pg.keyboard.press('Space'); break
            await pg.wait_for_timeout(40)
        await pg.wait_for_timeout(600); print('after vitec', await S())
        # run gates
        cps = await pg.evaluate("__rdbg.RUNCPS")
        await pg.evaluate(f"__k.teleport({cps[0][0]},{cps[0][1]})"); await pg.wait_for_timeout(600)
        await pg.evaluate("__k.view(-Math.atan2(%f,%f),.3,10)" % (cps[1][0]-cps[0][0], cps[1][1]-cps[0][1])); await pg.wait_for_timeout(800); await pg.screenshot(path=OUT+'06_gates.png')
        for c in cps[1:]:
            await pg.evaluate(f"__k.pos.x={c[0]}; __k.pos.y={c[1]}"); await pg.wait_for_timeout(800)
        print('after run', await S())
        # van + bridge
        vb = await pg.evaluate("__rdbg.VAN.back"); print('van', await tp(*vb)); await pg.screenshot(path=OUT+'07_van.png')
        await pg.keyboard.press('Space'); await pg.wait_for_timeout(500)
        br = await pg.evaluate("__rdbg.bridge")
        await pg.evaluate(f"__k.pos.x={br['x']+br['dx']*10}; __k.pos.y={br['y']+br['dy']*10}; window.__ctx.setHeading(Math.atan2({br['dx']},{br['dy']})); __k.view(-Math.atan2({br['dx']},{br['dy']})+0.5,.3,14)"); await pg.wait_for_timeout(1000)
        await pg.screenshot(path=OUT+'08_bridge.png')
        await pg.evaluate(f"__k.pos.x={br['x']+br['dx']*54}; __k.pos.y={br['y']+br['dy']*54};"); await pg.keyboard.down('KeyW'); await pg.wait_for_timeout(3000); await pg.keyboard.up('KeyW')
        await pg.wait_for_timeout(3500); await pg.screenshot(path=OUT+'09_finish.png')
        print('final', await S(), await pg.evaluate("__rdbg.S.finished"))
        print('\n'.join(logs[:10])); await b.close()
    srv.terminate()
asyncio.run(main())
