import asyncio, subprocess, time
from playwright.async_api import async_playwright
OUT='/home/claude/kgame/test/mn/'
import os; os.makedirs(OUT, exist_ok=True)
async def main():
    srv = subprocess.Popen(['python3','-m','http.server','8792','-d','/home/claude/kgame/site'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1100,'height':660})
        logs=[]; pg.on('pageerror', lambda e: logs.append('ERR '+str(e))); pg.on('console', lambda m: logs.append(m.text) if m.type=='error' else None)
        await pg.goto('http://localhost:8792/index.html')
        for _ in range(400):
            if await pg.evaluate("!document.getElementById('go').disabled"): break
            await pg.wait_for_timeout(500)
        await pg.wait_for_timeout(800); await pg.screenshot(path=OUT+'0_title.png')
        await pg.click('#runbtn'); await pg.wait_for_timeout(1500)
        await pg.fill('#rname','Lasse'); await pg.click('#rsetup .seg[data-k=har] button[data-v="1"]'); await pg.wait_for_timeout(700)
        print('name after attr', await pg.evaluate("document.querySelector('#rname').value"))
        await pg.screenshot(path=OUT+'1_setup.png')
        await pg.click('#rstart'); await pg.wait_for_timeout(800); await pg.screenshot(path=OUT+'2_intro.png')
        await pg.keyboard.press('Space'); await pg.wait_for_timeout(3200); await pg.screenshot(path=OUT+'3_start.png')
        # food: checkout belt
        st = await pg.evaluate("(()=>{let b=null,bd=1e9; for(const s of __rdbg.STORES){const d=Math.hypot(s.p[0]-__k.pos.x,s.p[1]-__k.pos.y); if(d<bd){bd=d;b=s}} return b.p})()")
        await pg.evaluate(f"__k.teleport({st[0]},{st[1]})"); await pg.wait_for_timeout(900); await pg.keyboard.press('Space'); await pg.wait_for_timeout(2500); await pg.screenshot(path=OUT+'4_belt.png')
        # play the belt: click my items when they appear
        for i in range(120):
            done = await pg.evaluate("""(()=>{ const m=__rdbg.MOD; if(!m) return 'closed'; const note=document.querySelector('#rbox .note'); if(!note) return 'x'; const want=[...note.childNodes].map(n=>n.textContent).join('').replace('📝','').split('·').map(s=>s.trim()).filter(s=>s && !note.innerHTML.includes('<s>'+s)); for (const el of document.querySelectorAll('#rbox .bitem:not(.got)')) { const n=el.querySelector('small').textContent; if (want.includes(n)) { el.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})); return 'grab '+n; } } return 'wait'; })()""")
            if done == 'closed': break
            await pg.wait_for_timeout(150)
        await pg.wait_for_timeout(800)
        print('food', await pg.evaluate("JSON.stringify({done:__rdbg.S.done, money:__rdbg.S.money})"))
        fp = await pg.evaluate("__rdbg.M.targets.mamma.p"); await pg.evaluate(f"__k.teleport({fp[0]},{fp[1]}); __k.view(0.4,.25,9)"); await pg.wait_for_timeout(1500); await pg.screenshot(path=OUT+'5_fia.png')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500); await pg.screenshot(path=OUT+'6_pause.png'); await pg.keyboard.press('Escape')
        br = await pg.evaluate("__rdbg.bridge")
        await pg.evaluate("(()=>{const S=__rdbg.S; for (const k of ['flowers','food','mamma','run','preem','box']) { S.done[k]=true; S.splits.push([k, S.t]); } __k.ride.carry.box=true;})()")
        await pg.evaluate(f"__k.pos.x={br['x']+br['dx']*58}; __k.pos.y={br['y']+br['dy']*58}"); await pg.wait_for_timeout(4500); await pg.screenshot(path=OUT+'7_finish.png')
        print('\n'.join(logs[:10])); await b.close()
    srv.terminate()
asyncio.run(main())
