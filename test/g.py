import asyncio,subprocess,time,sys,json,os
from playwright.async_api import async_playwright
class G:
    async def __aenter__(s):
        port=str(8900+os.getpid()%90); s.srv=subprocess.Popen(['python3','-m','http.server',port,'-d','/home/claude/kungsholmen/site'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1); s.p=await async_playwright().start()
        s.b=await s.p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); s.pg=await s.b.new_page(viewport=getattr(s,'vp',{'width':760,'height':480})); s.pg.set_default_timeout(300000)
        s.pg.on('pageerror',lambda e:print('ERR',str(e)[:400],flush=True)); s.pg.on('console',lambda m:m.type in('error','warning') and not any(w in m.text for w in('Failed to load','GL Driver','GPU stall')) and print('CON',m.text[:300],flush=True))
        await s.pg.goto(f'http://localhost:{port}/index.html'); await s.pg.wait_for_function("!document.getElementById('go').disabled",timeout=300000,polling=500); await s.pg.evaluate("localStorage.setItem('khr_intro','true')"); s.ev=s.pg.evaluate; return s
    async def free(s):
        await s.ev("document.getElementById('go').click()"); await s.pg.wait_for_timeout(1500); await s.ev("__k.setSeason('sommar');__k.setTime(13)")
    async def run(s):
        await s.ev("__rdbg.openSetup()"); await s.pg.wait_for_timeout(1500); await s.ev("document.getElementById('rstart').click()"); await s.pg.wait_for_function("__rdbg.S&&!__rdbg.S.counting")
    async def norender(s): await s.ev("(()=>{const r=__ctx.renderer; r.__r=r.render; r.render=()=>{}; r.shadowMap.autoUpdate=false;})()")
    async def __aexit__(s,*a): await s.b.close(); await s.p.stop(); s.srv.terminate()
