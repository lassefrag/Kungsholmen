import sys,http.server; sys.path.insert(0,'/tmp')
import asyncio,subprocess,time,json
from playwright.async_api import async_playwright
HTML='''<body style="margin:0"><canvas id=c width=1600 height=1200></canvas><script type="importmap">{"imports":{"three":"./three.module.min.js"}}</script><script type=module>
import * as THREE from './three.module.min.js'; window.THREE=THREE; const M=await import('./js/people.js?z=1'); const CH=await M.initPeople(THREE,'assets/people/'); window.CH=CH;
const r=new THREE.WebGLRenderer({canvas:document.getElementById('c'),antialias:true,preserveDrawingBuffer:true}); r.setSize(1600,1200,false); r.outputColorSpace=THREE.SRGBColorSpace; r.setScissorTest(true); window.R=r;
const H=[['Male_Adult_08','Male_Adult_02','Male_Adult_10','Male_Adult_12','Male_Adult_05'],['Female_Adult_13','Female_Adult_05','Female_Adult_15','Female_Adult_01','Female_Adult_04']],B=[['Male_Adult_08','Male_Adult_13','Male_Adult_10','Male_Adult_12','Male_Adult_07'],['Female_Adult_14','Female_Adult_05','Female_Adult_15','Female_Adult_01','Female_Adult_04']],HA=[[.007,.006,.006],[.052,.027,.015],[.40,.255,.115],[.20,.05,.016],[.30,.29,.28]],SK=[[.70,.39,.27],[.62,.30,.185],[.46,.215,.115],[.27,.12,.062],[.15,.066,.035]];
const FA=[['Male_Adult_08','Male_Adult_02','Male_Adult_10','Male_Adult_12','Male_Adult_07'],['Female_Adult_15','Female_Adult_04','Female_Adult_01','Female_Adult_09']];
window.shot=(L,cols,rows,cam)=>{ L.forEach((l,i)=>{ const k=l.kon||0,c=CH.make({fem:!!k,mix:{face:FA[k][l.ans||0],beard:!!l.sk,head:H[k][l.fris||0],body:B[k][l.kl||0],hair:HA[l.harf??1],skin:SK[l.hud??1]}}); const s=new THREE.Scene(); s.background=new THREE.Color('#c9d3d6'); s.add(new THREE.HemisphereLight(0xffffff,0x9a8f80,1.7)); const d=new THREE.DirectionalLight(0xfff2e0,2.4); d.position.set(1.5,2.5,2.5); s.add(d); s.add(c.group); c.group.rotation.y=l.rot??.35; c.play('Idle_A'); for(let q=0;q<4;q++) c.update(.02); if(c.feet){ s.updateMatrixWorld(true); c.root.position.y=c.feet(1,false);} s.updateMatrixWorld(true);
  if(cam.floor){ const f=new THREE.Mesh(new THREE.PlaneGeometry(6,6).rotateX(-Math.PI/2),new THREE.MeshLambertMaterial({color:'#8a8f94'})); s.add(f);} const w=(window.CW||1600)/cols,h=1200/rows,C=new THREE.PerspectiveCamera(cam.fov||20,w/h,.05,50); C.position.set(0,cam.y+(cam.up||0),cam.d); C.lookAt(0,cam.y,0); const x=i%cols*w,y=1200-(Math.floor(i/cols)+(cam.row0||0)+1)*h; r.setViewport(x,y,w,h); r.setScissor(x,y,w,h); r.render(s,C); }); return L.length; }; window.ok=1;
</script>'''
async def main():
    open('/home/claude/kungsholmen/site/_t.html','w').write(HTML)
    srv=subprocess.Popen(['python3','-m','http.server','8777','-d','/home/claude/kungsholmen/site'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); pg=await b.new_page(viewport={'width':1600,'height':1200}); pg.on('pageerror',lambda e:print('ERR',(e.stack or str(e))[:600])); pg.on('console',lambda m:m.type=='error' and print('CON',m.text[:900]))
        await pg.goto('http://localhost:8777/_t.html'); await pg.wait_for_function('window.ok',timeout=90000)
        for a in sys.argv[1:]:
            out,js=a.split('=',1); 
            for _ in range(2): await pg.evaluate(js); await pg.wait_for_timeout(2500)
            await pg.screenshot(path=out)
        await b.close()
    srv.terminate(); import os; os.remove('/home/claude/kungsholmen/site/_t.html')
asyncio.run(main())
