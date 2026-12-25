import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
OUT='/home/claude/kgame/test/'
async def main():
    srv = subprocess.Popen(['python3','-m','http.server','8776','-d','/home/claude/kgame/site'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1000,'height':620})
        logs=[]; pg.on('pageerror', lambda e: logs.append('ERR '+str(e)))
        await pg.goto('http://localhost:8776/index.html')
        for _ in range(400):
            if await pg.evaluate("!document.getElementById('go').disabled"): break
            await pg.wait_for_timeout(500)
        await pg.click('#runbtn'); await pg.wait_for_timeout(1500)
        await pg.fill('#rname','Testare'); await pg.click('#rstart'); await pg.wait_for_timeout(3200)
        # avatar from behind and front
        await pg.evaluate("__k.view(-__k.dbg.scene.getObjectByProperty?0:0,.3,4)")
        h = await pg.evaluate("__k.pos.x")
        await pg.evaluate("(()=>{const h=0.7; window.__ctx.setHeading(h); __k.view(-h,.25,4)})()"); await pg.wait_for_timeout(800); await pg.screenshot(path=OUT+'a_back.png')
        await pg.evaluate("(()=>{const h=0.7; window.__ctx.setHeading(h); __k.view(Math.PI-h,.25,4)})()"); await pg.wait_for_timeout(800); await pg.screenshot(path=OUT+'a_front.png')
        # voi: go to a zone with a scooter and ride
        z = await pg.evaluate("(()=>{const s=__rdbg.scooters[5]; return [s.x,s.y]})()")
        await pg.evaluate(f"__k.teleport({z[0]},{z[1]})"); await pg.wait_for_timeout(800)
        await pg.keyboard.press('KeyF'); await pg.wait_for_timeout(500)
        print('voi', await pg.evaluate("JSON.stringify({voi:!!__k.ride.voi, money:__rdbg.S.money})"))
        await pg.keyboard.down('KeyW'); await pg.wait_for_timeout(1500); await pg.screenshot(path=OUT+'a_voi.png'); await pg.wait_for_timeout(1500); await pg.keyboard.up('KeyW')
        await pg.keyboard.press('KeyF'); await pg.wait_for_timeout(400)
        print('parked', await pg.evaluate("JSON.stringify({voi:!!__k.ride.voi, money:__rdbg.S.money})"))
        # taxi: call, fast-forward the wait, and ride to Vitec
        await pg.evaluate("__k.teleport(1170,-384)"); await pg.wait_for_timeout(500)
        await pg.keyboard.press('KeyX'); await pg.evaluate("__rdbg.taxi.wait=0.1")
        for i in range(60):
            await pg.wait_for_timeout(1000)
            st = await pg.evaluate("__rdbg.taxi.state")
            if st == 'arriving' and i > 3: await pg.evaluate("__rdbg.taxi.s = Math.max(__rdbg.taxi.s, __rdbg.taxi.c.at(-1) - 25)")
            if st == 'waiting': break
        tx = await pg.evaluate("[__rdbg.taxi.x,__rdbg.taxi.y]"); print('taxi', st, tx, await pg.evaluate("[__k.pos.x,__k.pos.y]"))
        await pg.screenshot(path=OUT+'a_taxi_arrive.png')
        await pg.evaluate(f"__k.teleport({tx[0]},{tx[1]})"); await pg.wait_for_timeout(600)
        await pg.evaluate("__rdbg.enterTaxi()"); await pg.wait_for_timeout(500); await pg.screenshot(path=OUT+'a_taxi_menu.png')
        opts = await pg.evaluate("[...document.querySelectorAll('#rbox .opt')].map(b=>b.innerText.replace(/\\n/g,' '))"); print(opts)
        await pg.evaluate("[...document.querySelectorAll('#rbox .opt')].find(b=>b.innerText.includes('Vitec')).click()"); 
        for i in range(90):
            await pg.wait_for_timeout(1000)
            if i == 4: await pg.screenshot(path=OUT+'a_taxi_ride.png'); await pg.evaluate("__rdbg.taxi.s = Math.max(__rdbg.taxi.s, __rdbg.taxi.c.at(-1) - 40)")
            if not await pg.evaluate("!!__k.ride.taxi"): break
        print('arrived', await pg.evaluate("JSON.stringify({p:[__k.pos.x,__k.pos.y], money:__rdbg.S.money})"))
        await pg.wait_for_timeout(600); await pg.screenshot(path=OUT+'a_vitec.png')
        print('act', await pg.evaluate("document.getElementById('ract').textContent"))
        # finish: mark all done, take the box at home, walk the bridge
        await pg.evaluate("(()=>{const S=__rdbg.S; for (const k of ['flowers','ica','mamma','run','wilmer','preem','vitec']) S.done[k]=true;})()")
        hd = await pg.evaluate("__rdbg.M.home.door"); await pg.evaluate(f"__k.teleport({hd[0]},{hd[1]})"); await pg.wait_for_timeout(800)
        print('act', await pg.evaluate("document.getElementById('ract').textContent"))
        await pg.keyboard.press('Space'); await pg.wait_for_timeout(600); await pg.screenshot(path=OUT+'a_box.png')
        br = await pg.evaluate("__rdbg.bridge")
        await pg.evaluate(f"__k.pos.x={br['x']+br['dx']*46}; __k.pos.y={br['y']+br['dy']*46}; window.__ctx.setHeading(Math.atan2({br['dx']},{br['dy']})); __k.view(-Math.atan2({br['dx']},{br['dy']}),.35,9)"); await pg.wait_for_timeout(800)
        await pg.screenshot(path=OUT+'a_bridge0.png')
        await pg.keyboard.down('KeyW')
        for i in range(30):
            await pg.wait_for_timeout(1000)
            if i == 6: await pg.screenshot(path=OUT+'a_bridge1.png')
            if await pg.evaluate("__rdbg.S && __rdbg.S.finished"): break
        await pg.keyboard.up('KeyW')
        print('pos', await pg.evaluate("[__k.pos.x,__k.pos.y, __rdbg.S && __rdbg.S.finished]"))
        await pg.wait_for_timeout(3500); await pg.screenshot(path=OUT+'a_finish.png')
        print('\n'.join(logs[:12])); await b.close()
    srv.terminate()
asyncio.run(main())
