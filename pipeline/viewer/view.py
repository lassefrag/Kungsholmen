"""python3 view.py '<query, e.g. m=stadshuset&x=1880&y=-560>' '[[camx,camy,camz, lookx,looky,lookz, fov],...]' out.jpg   (game metres, z = height above the water; at most 6 pictures, 2 per row)"""
import asyncio,sys,json,http.server,threading,os,functools
from playwright.async_api import async_playwright
from PIL import Image
SITE='/home/claude/kreal/site'
class H(http.server.SimpleHTTPRequestHandler):
    def translate_path(s,p): return '/home/claude/kreal/viewer/index.html' if p.split('?')[0]=='/view' else super().translate_path(p)
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=SITE)); threading.Thread(target=srv.serve_forever,daemon=True).start()
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); pg=await b.new_page(viewport={'width':1100,'height':700}); err=[]
        pg.on('pageerror',lambda e:err.append(str(e)[:600])); pg.on('console',lambda m:m.type=='error' and err.append(m.text[:900]))
        await pg.goto(f'http://127.0.0.1:{srv.server_port}/view?'+sys.argv[1]); 
        for _ in range(240):
            if await pg.evaluate('!!window.ready') or any('rror:' in e for e in err): break
            await pg.wait_for_timeout(250)
        ims=[]
        for s in json.loads(sys.argv[2]):
            print(await pg.evaluate(f'shot({",".join(map(str,s))})')); await pg.screenshot(path='/tmp/_v%d.png'%os.getpid(),timeout=90000); ims.append(Image.open('/tmp/_v%d.png'%os.getpid()).convert('RGB').resize((880,560),3))
        S=Image.new('RGB',(880*min(2,len(ims)),560*((len(ims)+1)//2))); [S.paste(i,(k%2*880,k//2*560)) for k,i in enumerate(ims)]; S.save(sys.argv[3],quality=88); print('errors',err[:4]); await b.close()
asyncio.run(main())
