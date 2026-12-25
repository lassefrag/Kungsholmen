import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
OUT='/home/claude/kgame/test/'
async def main():
    srv = subprocess.Popen(['python3','-m','http.server','8775','-d','/home/claude/kgame/site'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1100,'height':660})
        logs=[]; pg.on('pageerror', lambda e: logs.append('ERR '+str(e))); pg.on('console', lambda m: logs.append(m.text) if m.type in ('error','warning') else None)
        await pg.goto('http://localhost:8775/index.html')
        for _ in range(400):
            if await pg.evaluate("!document.getElementById('go').disabled"): break
            await pg.wait_for_timeout(500)
        await pg.screenshot(path=OUT+'r0_title.png')
        await pg.click('#runbtn'); await pg.wait_for_timeout(2500)
        await pg.click('#rsetup .seg[data-k=har] button[data-v="2"]'); await pg.click('#rsetup .seg[data-k=mossa] button[data-v="2"]'); await pg.wait_for_timeout(1500)
        await pg.screenshot(path=OUT+'r1_setup.png')
        await pg.fill('#rname','Testare'); await pg.click('#rstart'); await pg.wait_for_timeout(3500)
        await pg.screenshot(path=OUT+'r2_start.png')
        # walk a bit forward
        await pg.keyboard.down('KeyW'); await pg.keyboard.down('ShiftLeft'); await pg.wait_for_timeout(2500); await pg.keyboard.up('ShiftLeft'); await pg.keyboard.up('KeyW')
        await pg.screenshot(path=OUT+'r3_walk.png')
        print(await pg.evaluate("JSON.stringify({t:__rdbg.S.t, money:__rdbg.S.money, zones:__rdbg.zones.length, sc:__rdbg.scooters.length, bridge:__rdbg.bridge})"))
        # flowers at the stall
        fp = await pg.evaluate("__rdbg.M.targets.flowers.p"); await pg.evaluate(f"__k.teleport({fp[0]},{fp[1]}+3)"); await pg.wait_for_timeout(1200)
        await pg.screenshot(path=OUT+'r4_stall.png')
        print('act', await pg.evaluate("document.getElementById('ract').style.display+' '+document.getElementById('ract').textContent"))
        await pg.keyboard.press('Space'); await pg.wait_for_timeout(500); await pg.screenshot(path=OUT+'r5_flowers.png')
        await pg.keyboard.press('Digit1'); await pg.wait_for_timeout(800)
        print(await pg.evaluate("JSON.stringify({done:__rdbg.S.done, have:__rdbg.S.have, money:__rdbg.S.money})"))
        # ICA
        ip = await pg.evaluate("__rdbg.M.targets.ica.p"); await pg.evaluate(f"__k.teleport({ip[0]},{ip[1]})"); await pg.wait_for_timeout(1200)
        print('act', await pg.evaluate("document.getElementById('ract').textContent"))
        await pg.keyboard.press('Space'); await pg.wait_for_timeout(800); await pg.screenshot(path=OUT+'r6_ica_list.png')
        items = await pg.evaluate("[...document.querySelectorAll('#rbox .list')].map(e=>e.innerText)")
        await pg.wait_for_timeout(4000); await pg.screenshot(path=OUT+'r7_ica_grid.png')
        want = items[0].split('\n') if items else []
        for w in want: await pg.click(f"#rbox .opt:has-text('{w.strip()}')"); await pg.wait_for_timeout(200)
        await pg.wait_for_timeout(600)
        print(await pg.evaluate("JSON.stringify({done:__rdbg.S.done, money:__rdbg.S.money})"))
        await pg.screenshot(path=OUT+'r8_after_ica.png')
        print('\n'.join(logs[:12])); await b.close()
    srv.terminate()
asyncio.run(main())
