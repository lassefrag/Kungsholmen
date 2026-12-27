"""Poses the game's own characters in the browser and writes the posed meshes, for decimate.py"""
import asyncio,subprocess,time,json,base64
from playwright.async_api import async_playwright
JS="""(async()=>{const K=window.__ctx,T=K.THREE,out=[];const A=[0,2,3,4,5,7,8,9,10,13];
for(const f of A){for(const P of ['w0','w1','w2','w3','stand','sit','bike']){const c=K.CH.make(K.charLook({fig:f}));const s=new T.Scene();s.add(c.group);
 const o=P[0]==='w'?{speed:1.1,npc:true}:P==='sit'?{sit:true,npc:true}:P==='bike'?{bike:true,walkT:1}:{};
 K.poseAvatar({char:c},{...o,dt:.001});let n=40;if(P[0]==='w'){n=1;K.poseAvatar({char:c},{...o,dt:.5});}
 for(let i=0;i<n;i++)K.poseAvatar({char:c},{...o,dt:.03});if(P[0]==='w'){const k=+P[1];for(let i=0;i<k*8;i++)K.poseAvatar({char:c},{...o,dt:(PERIOD/4/8)});}
 s.updateMatrixWorld(true);const v=new T.Vector3();
 c.group.traverse(m=>{if(!m.isSkinnedMesh)return;const g=m.geometry,N=g.attributes.position.count,p=new Float32Array(N*3);m.skeleton.update();for(let i=0;i<N;i++){v.fromBufferAttribute(g.attributes.position,i);m.applyBoneTransform(i,v);v.applyMatrix4(m.matrixWorld);p.set([v.x,v.y,v.z],i*3)}
  const b=a=>{let s='';const u=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s)};
  out.push({fig:f,pose:P,av:K.charLook({fig:f}).avatar,p:b(p),uv:b(g.attributes.uv.array.slice()),ix:b(g.index.array.slice()),gr:g.groups})})}}return out})()"""
async def main():
    srv=subprocess.Popen(['python3','-m','http.server','8895','-d','/home/claude/kreal/site'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg=await b.new_page(viewport={'width':300,'height':200}); await pg.goto('http://localhost:8895/index.html')
        for _ in range(600):
            if await pg.evaluate("!!document.getElementById('go') && !document.getElementById('go').disabled"): break
            await pg.wait_for_timeout(300)
        import glob
        cl=json.load(open('/home/claude/kreal/site/assets/people/clips.json'))['clips']; print({k:(c['d'],c['f']) for k,c in cl.items()}); per=cl['m_walk']['d']
        r=await pg.evaluate(JS.replace('PERIOD',str(per))); json.dump(r,open('/tmp/posed.json','w')); print(len(r)); await b.close()
    srv.terminate()
asyncio.run(main())
