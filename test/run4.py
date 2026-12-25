import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
OUT='/home/claude/kgame/test/'
async def main():
    srv = subprocess.Popen(['python3','-m','http.server','8778','-d','/home/claude/kgame/site'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1000,'height':620})
        logs=[]; pg.on('pageerror', lambda e: logs.append('ERR '+str(e)))
        await pg.goto('http://localhost:8778/index.html')
        for _ in range(400):
            if await pg.evaluate("!document.getElementById('go').disabled"): break
            await pg.wait_for_timeout(500)
        await pg.click('#runbtn'); await pg.wait_for_timeout(1200)
        await pg.fill('#rname','Lasse'); await pg.click('#rstart'); await pg.wait_for_timeout(3000)
        # walk around a bit so the ghost has a track, then finish
        await pg.keyboard.down('KeyW'); await pg.wait_for_timeout(6000); await pg.keyboard.up('KeyW')
        await pg.evaluate("(()=>{const S=__rdbg.S; for (const k of ['flowers','ica','mamma','run','wilmer','preem','vitec','box']) S.done[k]=true; __k.ride.carry.box=true; S.have.box=true; const br=__rdbg.bridge; __k.pos.x=br.x+br.dx*56; __k.pos.y=br.y+br.dy*56;})()")
        await pg.wait_for_timeout(5000)
        print('fin1', await pg.evaluate("JSON.stringify(JSON.parse(localStorage.getItem('khr_top')).map(r=>[r.n,r.t.toFixed(1)]))"), await pg.evaluate("JSON.parse(localStorage.getItem('khr_ghost')).tr.length"))
        await pg.evaluate("[...document.querySelectorAll('#rbox .opt')][0].click()"); await pg.wait_for_timeout(1500)
        await pg.screenshot(path=OUT+'g_setup2.png')
        await pg.fill('#rname','Gäst'); await pg.click('#rstart'); await pg.wait_for_timeout(3500)
        await pg.wait_for_timeout(3000); await pg.screenshot(path=OUT+'g_ghost.png')
        # free play bike speed check
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300); await pg.evaluate("[...document.querySelectorAll('#rbox .opt')].find(b=>b.innerText.includes('Avsluta')).click()"); await pg.wait_for_timeout(500)
        nb = await pg.evaluate("(()=>{const b=__k.nearBike(); return [b.x,b.y]})()"); await pg.evaluate(f"__k.pos.x={nb[0]}; __k.pos.y={nb[1]}"); await pg.wait_for_timeout(300); await pg.keyboard.press('KeyF'); await pg.wait_for_timeout(300)
        await pg.keyboard.down('KeyW'); await pg.wait_for_timeout(2500); sp = await pg.evaluate("window.__ctx.getSpeed()"); await pg.keyboard.up('KeyW')
        print('bike on', await pg.evaluate("__k.ride.on"), 'speed', sp)
        print('\n'.join(logs[:12])); await b.close()
    srv.terminate()
asyncio.run(main())
