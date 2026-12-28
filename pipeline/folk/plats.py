"""One place module by itself, fast: python3 plats.py module out.jpg "x,y,h,hd,pitch,fov,night" ..."""
import sys,threading,http.server,functools,cv2,numpy as np
from playwright.sync_api import sync_playwright
class H(http.server.SimpleHTTPRequestHandler):
    def translate_path(s,p): return '/home/claude/kreal/folk/p.html' if p.startswith('/_p') else super().translate_path(p)
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory='/home/claude/kreal/site')); threading.Thread(target=srv.serve_forever,daemon=True).start()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); pg=b.new_page(viewport={'width':900,'height':640}); pg.on('console',lambda m:'GPU stall' not in m.text and '404' not in m.text and print(m.text[:500])); pg.on('pageerror',lambda e:print('ERR',e))
    pg.goto(f'http://127.0.0.1:{srv.server_port}/_p?m={sys.argv[1]}'); pg.wait_for_function('window.ok',timeout=90000); L=[]
    for a in sys.argv[3:]: print(pg.evaluate(f'cam({a})')); L.append(cv2.imdecode(np.frombuffer(pg.screenshot(),'u1'),1))
    while len(L)%2: L.append(L[-1]*0)
    cv2.imwrite(sys.argv[2],np.vstack([np.hstack(L[i:i+2]) for i in range(0,len(L),2)]),[1,88]); b.close()
