import asyncio, subprocess, time
from playwright.async_api import async_playwright
JS = """
(() => { const {scene, CAR_TYPES, THREE, carBodyMat, carDetMat, hAt, col} = __k.dbg; const x0 = 1180, y0 = -372;
CAR_TYPES.forEach((t, i) => { const g = new THREE.Group(); const b = new THREE.Mesh(t.m.body, carBodyMat.clone()); b.material.vertexColors = true; b.material.color = col(t.cols[i % t.cols.length]); const d = new THREE.Mesh(t.m.det, carDetMat); g.add(b, d); g.position.set(x0 + i * 2.6, hAt(x0, y0) + .02, -(y0)); g.rotation.y = -0.6; scene.add(g); });
__k.teleport(x0 + 8, y0 - 6); __k.view(0.15, 0.22, 11); })()
"""
async def main():
    srv = subprocess.Popen(['python3','-m','http.server','8769','-d','/home/claude/kgame/site'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1200,'height':700})
        logs=[]; pg.on('pageerror', lambda e: logs.append(str(e)))
        await pg.goto('http://localhost:8769/index.html')
        for _ in range(360):
            if await pg.evaluate("!document.getElementById('go').disabled"): break
            await pg.wait_for_timeout(500)
        await pg.click('#go'); await pg.evaluate("__k.setTime(13)")
        await pg.evaluate(JS); await pg.wait_for_timeout(3000)
        await pg.screenshot(path='/home/claude/kgame/test/cars.png'); print(logs)
        await b.close()
    srv.terminate()
asyncio.run(main())
