"""Where the game parks its cars -> /tmp/cars.json ([x, y, heading, type, row]); the lanes are laid beside them (filer.py)."""
import asyncio,subprocess,time,json,sys
from playwright.async_api import async_playwright
S=sys.argv[1] if len(sys.argv)>1 else '/home/claude/kreal/site'
async def main():
    srv=subprocess.Popen(['python3','-m','http.server','8796','-d',S],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); pg=await b.new_page(viewport={'width':200,'height':150})
        await pg.goto('http://localhost:8796/index.html'); await pg.wait_for_function('window.__parked',timeout=300000,polling=500)
        c=await pg.evaluate('__parked.list.map(c=>[+c[0].toFixed(2),+c[1].toFixed(2),+c[2].toFixed(3),c[4],c.row||0])'); json.dump(c,open('/tmp/cars.json','w')); print(len(c)); await b.close()
    srv.terminate()
asyncio.run(main())
