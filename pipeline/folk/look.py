"""python3 look.py mode -> contact sheets of the character maker (heads x hair colours, bodies)."""
import sys,base64,threading,http.server,functools,re,json
from playwright.sync_api import sync_playwright
w=open('../site/js/world.js').read(); G=lambda n:re.search(r'(?:const|,) *'+n+r' = (\[\[.*?\]\])[;,]',w,re.S).group(1)
class H(http.server.SimpleHTTPRequestHandler):
    def translate_path(s,p): return '/home/claude/kreal/folk/t.html' if p.startswith('/_t') else super().translate_path(p)
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory='/home/claude/kreal/site')); threading.Thread(target=srv.serve_forever,daemon=True).start()
import cv2,numpy as np
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); pg=b.new_page(viewport={'width':1600,'height':400}); pg.on('console',lambda m:m.type in('error','warning') and print(m.text[:400])); pg.on('pageerror',lambda e:print(e))
    pg.goto(f'http://127.0.0.1:{srv.server_port}/_t.html'); pg.wait_for_function('window.ok',timeout=120000)
    pg.evaluate('()=>{window.MH=%s;window.MB=%s;window.HR=%s;window.SK=%s;window.mk=(k,f,h,s,b)=>({fem:!!k,mix:{head:MH[k][f],body:MB[k][b],hair:HR[h],skin:SK[s]}})}'%tuple(G(n) for n in('MIX_HEAD','MIX_BODY','MIX_HAIR','MIX_SKIN')))
    def shot(js,w,h,cam,fov,bg=''):
        u=pg.evaluate('async([js,w,h,cam,fov,bg])=>shot(eval(js),w,h,cam,fov,bg)',[js,w,h,cam,fov,bg]); return cv2.imdecode(np.frombuffer(base64.b64decode(u.split(',')[1]),'u1'),1)
    m=sys.argv[1]
    if m=='heads':
        for k in(0,1):
            cam=[[.45,1.66-.09*k,1.1],[0,1.62-.09*k,0]]; R=[shot(f'[0,1,2,3,4].map(f=>mk({k},f,{hc},{sk},(f+{hc})%5))',250,250,cam,26) for hc,sk in((0,0),(1,1),(2,2),(3,0),(4,3))]; cv2.imwrite(f'/tmp/h{k}.jpg',np.vstack(R))
    if m=='body':
        cv2.imwrite('/tmp/b.jpg',np.vstack([shot(f'[0,1,2,3,4].map(b=>mk({k},(b+1)%5,b,b,b))',260,520,[[.9,1.2,3.1],[0,.9,0]],35) for k in(0,1)]))
    if m=='thumbs':
        S='/home/claude/kreal/site/assets/people/'; T=[]
        for k in(0,1):
            T.append(shot(f'[0,1,2,3,4].map(f=>mk({k},f,1,1,0))',150,150,[[.42,1.69-.09*k,1.05],[0,1.655-.09*k,0]],21,'#c9d3d6'))
        for k in(0,1):
            T.append(shot(f'[0,1,2,3,4].map(b=>mk({k},0,1,1,b))',150,150,[[.5,1.3,1.6],[0,1.16,0]],27,'#c9d3d6'))
        cv2.imwrite(S+'choices.jpg',np.vstack(T),[1,86])
    b.close()
