"""Plays Kungsholmen-rundan from start to finish in headless Chrome and saves screenshots.
Usage: python3 test/playthrough.py [site_dir]   (prints the state after every stop; exits 1 on errors)"""
import asyncio, subprocess, time, sys, os
from playwright.async_api import async_playwright
SITE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', 'site')
OUT = os.path.join(os.path.dirname(__file__), 'out'); os.makedirs(OUT, exist_ok=True)
async def main():
    srv = subprocess.Popen(['python3', '-m', 'http.server', '8793', '-d', SITE], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    errors = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 1100, 'height': 660})
        pg.on('pageerror', lambda e: errors.append(str(e)))
        await pg.goto('http://localhost:8793/index.html')
        for _ in range(400):
            if await pg.evaluate("!document.getElementById('go').disabled"): break
            await pg.wait_for_timeout(500)
        shot = lambda n: pg.screenshot(path=os.path.join(OUT, n + '.png'))
        await shot('00_title')
        await pg.evaluate("localStorage.setItem('khr_intro', 'true')")
        await pg.evaluate("document.getElementById('runbtn').click()"); await pg.wait_for_selector('#kintro', timeout=90000); await pg.wait_for_timeout(3000); await pg.mouse.click(300, 300); await pg.wait_for_function('window.__run.setupOpen', timeout=90000); await pg.wait_for_timeout(2500); await pg.fill('#rname', 'Test'); await shot('01_setup')
        await pg.evaluate("document.getElementById('rstart').click()"); await pg.wait_for_timeout(3300)
        S = lambda: pg.evaluate("JSON.stringify({done: Object.keys(__rdbg.S.done), money: __rdbg.S.money, t: +__rdbg.S.t.toFixed(1)})")
        async def at(expr):
            p_ = await pg.evaluate(expr); await pg.evaluate(f"__k.teleport({p_[0]},{p_[1]})"); await pg.wait_for_timeout(2200)
            return await pg.evaluate("document.getElementById('ract').style.display==='block' ? document.getElementById('ract').textContent : '-'")
        async def modal_closed(maxs=20):
            for _ in range(maxs * 5):
                if not await pg.evaluate("!!__rdbg.MOD"): return True
                await pg.wait_for_timeout(200)
            return False
        print('flowers', await at("__rdbg.M.targets.flowers.p")); await pg.keyboard.press('Space'); await pg.wait_for_timeout(400); await shot('02_flowers'); await pg.keyboard.press('Space'); await modal_closed(); print(await S())
        print('food', await at("(()=>{let b=null,bd=1e9; for(const s of __rdbg.STORES){const d=Math.hypot(s.p[0]-__k.pos.x,s.p[1]-__k.pos.y); if(d<bd){bd=d;b=s}} return b.p})()"))
        await pg.keyboard.press('Space'); await pg.wait_for_timeout(1500); await shot('03_belt')
        for _ in range(150):
            r = await pg.evaluate("""(()=>{ if(!__rdbg.MOD) return 'closed'; const note=document.querySelector('#rbox .note'); if(!note) return 'x';
              const want=note.textContent.replace('📝','').split('·').map(s=>s.trim()).filter(s=>s && ![...note.querySelectorAll('s')].some(e=>e.textContent===s));
              for (const el of document.querySelectorAll('#rbox .bitem:not(.got)')) { const n=el.querySelector('small').textContent; if (want.includes(n)) { el.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})); return 'grab'; } } return 'wait'; })()""")
            if r == 'closed': break
            await pg.wait_for_timeout(150)
        await modal_closed(); print(await S())
        print('mamma', await at("__rdbg.M.targets.mamma.p")); await pg.keyboard.press('Space'); await pg.wait_for_timeout(400); await shot('04_whisk')
        for _ in range(12): await pg.keyboard.press('ArrowLeft'); await pg.wait_for_timeout(50); await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(50)
        await modal_closed(); print(await S())
        print('preem', await at("__rdbg.M.targets.preem.p")); await pg.keyboard.press('Space'); await pg.wait_for_timeout(400); await pg.keyboard.press('Digit1'); await modal_closed()
        print('bench', await at("__rdbg.M.bench")); await pg.keyboard.press('Space'); await pg.wait_for_timeout(2500); print(await S())
        cps = await pg.evaluate("__rdbg.RUNCPS")
        for c in cps: await pg.evaluate(f"__k.pos.x={c[0]}; __k.pos.y={c[1]}"); await pg.wait_for_timeout(800)
        await shot('05_gates'); print('run', await S())
        print('van', await at("__rdbg.VAN.back"), await pg.evaluate("JSON.stringify({back: __rdbg.VAN.back, pos: [__k.pos.x, __k.pos.y], lock: __rdbg.byId.box.lock(), frozen: __rdbg.S.frozen, mod: !!__rdbg.MOD, ride: [!!__k.ride.on, !!__k.ride.voi, !!__k.ride.bus, !!__k.ride.taxi]})")); await pg.keyboard.press('Space'); await pg.wait_for_timeout(500); await shot('06_box')
        br = await pg.evaluate("__rdbg.bridge")
        await pg.evaluate("(()=>{const K=window.__ctx,b=__rdbg.bridge,q=K.DK.at(b.x+b.dx*90,b.y+b.dy*90).find(e=>e.d===b.d);__k.pos.x=b.x+b.dx*90;__k.pos.y=b.y+b.dy*90;K.setLvl(q.d,q.z+.06);K.setYaw(Math.atan2(-b.dx,b.dy))})()"); await pg.keyboard.down("KeyW"); await pg.wait_for_timeout(60000); await pg.keyboard.up('KeyW'); await pg.wait_for_timeout(3500)
        await shot('07_finish'); fin = await pg.evaluate("!!(__rdbg.S && __rdbg.S.finished)"); print('finished', fin, await S())
        await b.close()
    srv.terminate()
    if errors: print('ERRORS', errors[:5])
    sys.exit(0 if fin and not errors else 1)
asyncio.run(main())
