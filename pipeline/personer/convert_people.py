"""Microsoft Rocketbox avatars (MIT) -> compact skinned meshes for the game. Mesh and clips as base64 in JSON, textures as jpg/png."""
import asyncio, subprocess, time, base64, json, os, glob
from PIL import Image
from playwright.async_api import async_playwright
SRC='/home/claude/assets/rb/Assets'; OUT='/home/claude/kreal/people'
AV=['Male_Adult_02','Male_Adult_03','Male_Adult_05','Male_Adult_07','Male_Adult_08','Male_Adult_10','Male_Adult_12','Male_Adult_13','Female_Adult_01','Female_Adult_04','Female_Adult_05','Female_Adult_09','Female_Adult_13','Female_Adult_14','Female_Adult_15']
CL={'walk':'walk_neutral_01','run':'run_neutral_01','idle':'idle_neutral_01','idle2':'idle_neutral_03','sit':'sit_chair_idle_neutral_01','talk':'gestic_talk_neutral_01'}
JS_MESH="""async u=>{const o=await FBX(u);o.updateMatrixWorld(true);let m;o.traverse(x=>{if(x.isSkinnedMesh)m=x});
 const bones=m.skeleton.bones,face=n=>/_(M(Jaw|Bottom|Tongue|Upper|Nose|Middle)|[LR](Mouth|Masseter|Eye|Caninus|Upperlip|Cheek|Inner|Outer))/.test(n);
 const keep=[];bones.forEach((b,i)=>{if(!face(b.name)&&!/Nub/.test(b.name))keep.push(i)});const head=bones.findIndex(b=>b.name==='Bip01_Head'),map=bones.map((b,i)=>face(b.name)?keep.indexOf(head):keep.indexOf(i));
 let g=m.geometry;const mats=Array.isArray(m.material)?m.material:[m.material];g=g.index?g.toNonIndexed():g;const n=g.attributes.position.count;const A=g.attributes,P=new THREE.Vector3(),Nn=new THREE.Vector3(),nm=new THREE.Matrix3().getNormalMatrix(m.matrixWorld);
 // material per triangle
 const mt=new Uint8Array(n/3);for(const q of g.groups.length?g.groups:[{start:0,count:n,materialIndex:0}])for(let i=q.start/3;i<(q.start+q.count)/3;i++)mt[i]=q.materialIndex;
 const kinds=mats.map(x=>/opacity/.test(x.name)?2:/head/.test(x.name)?1:0);
 const V=new Map(),pos=[],nor=[],uv=[],si=[],sw=[],idx=[[],[],[]];
 for(let i=0;i<n;i++){P.fromBufferAttribute(A.position,i).applyMatrix4(m.matrixWorld).multiplyScalar(.01);Nn.fromBufferAttribute(A.normal,i).applyMatrix3(nm).normalize();
  const w={};for(let k=0;k<4;k++){const b=map[A.skinIndex.getComponent(i,k)],v=A.skinWeight.getComponent(i,k);if(v>0)w[b]=(w[b]||0)+v}let e=Object.entries(w).sort((a,b)=>b[1]-a[1]).slice(0,4);const s=e.reduce((a,b)=>a+b[1],0)||1;let q=e.map(x=>Math.round(x[1]/s*255));if(q.length){q[0]+=255-q.reduce((a,b)=>a+b,0)}while(e.length<4){e.push([0,0]);q.push(0)}
  const key=[P.x.toFixed(4),P.y.toFixed(4),P.z.toFixed(4),Nn.x.toFixed(2),Nn.y.toFixed(2),Nn.z.toFixed(2),A.uv.getX(i).toFixed(4),A.uv.getY(i).toFixed(4)].join();let id=V.get(key);
  if(id===undefined){id=V.size;V.set(key,id);pos.push(P.x,P.y,P.z);nor.push(Nn.x,Nn.y,Nn.z);uv.push(A.uv.getX(i),A.uv.getY(i));si.push(...e.map(x=>+x[0]));sw.push(...q)}
  idx[kinds[mt[i/3|0]]].push(id)}
 const B=keep.map(i=>{const b=bones[i];let p=b.parent;while(p&&!(p.isBone&&keep.includes(bones.indexOf(p))))p=p.parent;const pm=p?p.matrixWorld:new THREE.Matrix4();const L=new THREE.Matrix4().copy(pm).invert().multiply(b.matrixWorld),t=new THREE.Vector3(),q=new THREE.Quaternion(),s=new THREE.Vector3();L.decompose(t,q,s);return{n:b.name,p:p?keep.indexOf(bones.indexOf(p)):-1,t:t.multiplyScalar(.01).toArray().map(v=>+v.toFixed(5)),q:q.toArray().map(v=>+v.toFixed(5))}});
 const nv=V.size,buf=new ArrayBuffer(nv*(12+4+8+4+4)+idx.reduce((a,b)=>a+b.length,0)*2);let off=0;new Float32Array(buf,0,nv*3).set(pos);off=nv*12;const nb=new Int8Array(buf,off,nv*4);for(let i=0;i<nv;i++)for(let k=0;k<3;k++)nb[i*4+k]=Math.round(nor[i*3+k]*127);off+=nv*4;new Float32Array(buf,off,nv*2).set(uv);off+=nv*8;new Uint8Array(buf,off,nv*4).set(si);off+=nv*4;new Uint8Array(buf,off,nv*4).set(sw);off+=nv*4;for(const q of idx){new Uint16Array(buf,off,q.length).set(q);off+=q.length*2}
 let s='';const u8=new Uint8Array(buf);for(let i=0;i<u8.length;i+=8192)s+=String.fromCharCode(...u8.subarray(i,i+8192));return JSON.stringify({nv,idx:idx.map(q=>q.length),bones:B,bin:btoa(s)})}"""
JS_CLIP="""async ([u,names])=>{const o=await FBX(u);const a=o.animations[0],mx=new THREE.AnimationMixer(o);mx.clipAction(a).play();const by={};o.traverse(b=>{if(!by[b.name])by[b.name]=b});const F=Math.max(2,Math.round(a.duration*30)+1),step=a.duration/(F-1),R={d:+a.duration.toFixed(4),f:F,q:{},root:[]};
 for(const n of names)R.q[n]=[];const pv=new THREE.Vector3();for(let f=0;f<F;f++){mx.setTime(Math.min(a.duration-1e-4,f*step));o.updateMatrixWorld(true);for(const n of names){const b=by[n];if(!b)continue;let L;if(!window.PAR[n]){L=b.matrixWorld}else{const p=by[window.PAR[n]]||b.parent;(window.MISS=window.MISS||{})[n+'<'+window.PAR[n]]=by[window.PAR[n]]?undefined:1;L=new THREE.Matrix4().copy(p.matrixWorld).invert().multiply(b.matrixWorld)}const q=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(L));R.q[n].push(...q.toArray().map(v=>Math.round(v*32767)))}pv.setFromMatrixPosition(by.Bip01_Pelvis.matrixWorld);R.root.push(+(pv.x*.01).toFixed(4),+(pv.y*.01).toFixed(4),+(pv.z*.01).toFixed(4))}
 for(const n of names)if(!R.q[n].length)delete R.q[n];return JSON.stringify(R)}"""
async def main():
    srv=subprocess.Popen(['python3','-m','http.server','8841','-d','/tmp/conv'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1); info={}
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome'); pg=await b.new_page(); await pg.goto('http://localhost:8841/'); await pg.wait_for_function('window.ok')
        names=None
        for a in AV:
            if os.path.exists(f'{OUT}/{a}.json'): names=names or json.load(open(f'{OUT}/{a}.json'))['bones']; continue
            r=json.loads(await pg.evaluate(JS_MESH,f'/A/Avatars/Adults/{a}/Export/{a}.fbx')); names=names or r['bones']; json.dump(r,open(f'{OUT}/{a}.json','w'),separators=(',',':'))
            T=glob.glob(f'{SRC}/Avatars/Adults/{a}/Textures/*.tga')
            for k,sz in (('body_color',1024),('head_color',1024),('body_normal',512),('head_normal',512)):
                f=[t for t in T if t.endswith(k+'.tga')]
                if f: Image.open(f[0]).convert('RGB').resize((sz,sz),Image.LANCZOS).save(f'{OUT}/{a}_{k}.jpg',quality=84)
            f=[t for t in T if t.endswith('opacity_color.tga')]
            if f: Image.open(f[0]).convert('RGBA').resize((512,512),Image.LANCZOS).save(f'{OUT}/{a}_opacity.png')
            info[a]={'tri':sum(r['idx'])//3,'nv':r['nv'],'nb':len(r['bones']),'opa':bool(f)}; print(a,info[a],os.path.getsize(f'{OUT}/{a}.json')//1024,'KB')
        par={x['n']:(names[x['p']]['n'] if x['p']>=0 else None) for x in names}; await pg.evaluate('p=>{window.PAR=p}',par)
        clips={}
        for s in 'mf':
            for k,n in CL.items():
                f=[g for g in glob.glob(f'{SRC}/Animations/*/{s}_{n}.max.fbx')][0].replace(SRC,'/A'); clips[s+'_'+k]=json.loads(await pg.evaluate(JS_CLIP,[f,[x['n'] for x in names]]))
        f=glob.glob(f'{SRC}/Animations/*/m_cheer_02.max.fbx')[0].replace(SRC,'/A'); clips['m_cheer']=json.loads(await pg.evaluate(JS_CLIP,[f,[x['n'] for x in names]]))
        print('missing',await pg.evaluate('JSON.stringify(window.MISS)'),names[0:3])
        import struct, math
        slim={}
        for k,c in clips.items():
            long=c['d']>3; T=min(c['d'],14) if long else c['d']; F=int(T*10)+1 if long else c['f']; bl=1.0 if c['d']>T else 0; nm=[x['n'] for x in names]; Q=[];R=[]
            def at(n,t):
                x=min(c['f']-1.001,t/c['d']*(c['f']-1)); i=int(x); u=x-i; a=c['q'][n][i*4:i*4+4]; b=c['q'][n][i*4+4:i*4+8]; sg=1 if sum(p*q for p,q in zip(a,b))>=0 else -1; q=[p*(1-u)+r*u*sg for p,r in zip(a,b)]; return q
            def rt(t):
                x=min(c['f']-1.001,t/c['d']*(c['f']-1)); i=int(x); u=x-i; return [c['root'][i*3+j]*(1-u)+c['root'][i*3+3+j]*u for j in range(3)]
            v=[(c['root'][-3+j]-c['root'][j])/c['d'] for j in range(3)]
            for f in range(F):
                t=f*T/(F-1); w=max(0,(t-(T-bl))/bl) if bl else 0
                for n in nm:
                    q=at(n,t)
                    if w: q0=at(n,max(0,t-T+0.0) if False else 0); sg=1 if sum(a*b for a,b in zip(q,q0))>=0 else -1; q=[a*(1-w)+b*w*sg for a,b in zip(q,q0)]
                    l=math.sqrt(sum(a*a for a in q)) or 1; Q+=[max(-32767,min(32767,round(a/l*32767))) for a in q]
                r=rt(t); r=[r[0]-(v[0]*t if not long else 0),r[1],r[2]-(v[2]*t if not long else 0)]
                if w: r0=rt(0); r=[a*(1-w)+b*w for a,b in zip(r,r0)]
                R+=[round(a,4) for a in r]
            slim[k]={'d':T,'f':F,'v':round(math.hypot(v[0],v[2]),3) if not long else 0,'r':R,'q':base64.b64encode(struct.pack('<%dh'%len(Q),*Q)).decode()}
        clips={'bones':[x['n'] for x in names],'clips':slim}
        json.dump(clips,open(f'{OUT}/clips.json','w'),separators=(',',':')); print({k:(v['d'],v['f'],v['v']) for k,v in clips['clips'].items()}, os.path.getsize(f'{OUT}/clips.json')//1024,'KB')
        await b.close()
    srv.terminate()
asyncio.run(main())
