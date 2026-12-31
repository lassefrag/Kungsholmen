import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from g import *
async def main():
    g=G()
    async def shot(path):
        await g.ev('void(__ctx.renderer.render=__ctx.renderer.__r)'); await g.pg.wait_for_timeout(1500); await g.pg.screenshot(path=path); await g.ev('void(__ctx.renderer.render=()=>{})')
    g.vp={'width':900,'height':560}
    async with g:
        pg=g.pg; ev=g.ev; await g.run(); await g.norender(); await ev("(()=>{const S=__rdbg.S;S.events.mamma=0;S.events.granne=0;for(const k of ['flowers','food','mamma','run'])S.done[k]=true;S.cp=4;})()"); await ev("__ctx.pos.x=622;__ctx.pos.y=-505;__ctx.setLvl(null,null)"); await pg.wait_for_timeout(500)
        st="(()=>{const T=__rdbg.taxi,K=__ctx;return [T.state,!!K.ride.taxi,+K.pos.x.toFixed(0),+K.pos.y.toFixed(0),K.getH()&&+K.getH().toFixed(1),__rdbg.S.money,document.getElementById('rtaxi').textContent+'|'+document.getElementById('rtaxi').style.display,document.getElementById('ract').textContent+'|'+document.getElementById('ract').style.display]})()"
        await ev("__rdbg.S.money=20;__rdbg.callTaxi()"); print('poor',await ev(st)); 
        for part in ('tidigt','hela'):
            await ev("__rdbg.S.money=200"); 
            for _ in range(40):
                if not await ev("__rdbg.taxi.state"): break
                await pg.wait_for_timeout(1000)
            await ev("__rdbg.taxi.state=null;__rdbg.callTaxi()"); 
            await ev("(()=>{const T=__rdbg.taxi;T.wait=0;})()"); await pg.wait_for_timeout(600); await ev("(()=>{const T=__rdbg.taxi;if(T.c)T.s=T.c.at(-1)-6;})()"); await pg.wait_for_function("__rdbg.taxi.state==='waiting'"); await ev("(()=>{const T=__rdbg.taxi;__ctx.pos.x=T.x-T.hy*.9;__ctx.pos.y=T.y+T.hx*.9;})()"); await pg.wait_for_timeout(3000); print(part,await ev(st)); await pg.keyboard.press('Space'); await pg.wait_for_timeout(1500); print([b for b in await ev("__rdbg.MOD?__rdbg.MOD.btns.map(b=>b.textContent):[]")]); await ev("__rdbg.MOD.btns[0].click()"); await pg.wait_for_timeout(3500); print(' i taxin',await ev(st)); await shot(path=f'/tmp/tx_{part}.png'); await pg.keyboard.press('Space'); await pg.wait_for_timeout(1500); print(' efter space',await ev("!!__rdbg.MOD"))
            if part=='tidigt': await ev("__rdbg.taxi.s=200"); await pg.wait_for_timeout(300); await pg.keyboard.press('KeyF'); await pg.wait_for_timeout(2500); print(' ur',await ev(st)); await shot(path='/tmp/tx_ur.png')
            else: await ev("__rdbg.taxi.s=__rdbg.taxi.c.at(-1)-5"); await pg.wait_for_function("!__ctx.ride.taxi"); await pg.wait_for_timeout(2500); print(' framme',await ev(st),await ev("[__rdbg.VAN.back,__ctx.getLvl()&&1]")); await shot(path='/tmp/tx_fram.png')
        await ev("__ctx.ride.carry.box=true"); await pg.keyboard.press('KeyX'); await pg.wait_for_timeout(300); print('låda',await ev(st))
        # voi
        await ev("__ctx.ride.carry.box=false;__rdbg.S.voiPass=true;(()=>{const s=__rdbg.scooters.find(s=>!s.hidden&&Math.abs(s.x-600)<900);__ctx.pos.x=s.x;__ctx.pos.y=s.y;__ctx.setLvl(null,null);})()"); await pg.wait_for_timeout(400); await pg.keyboard.press('KeyF'); await pg.wait_for_timeout(400); print('voi',await ev("!!__ctx.ride.voi")); await ev("__ctx.keys.KeyW=true"); await pg.wait_for_timeout(1500); a=await ev("[__ctx.getHeading(),__ctx.getSpeed()]"); await ev("__ctx.setYaw(-(__ctx.getHeading()+1.6))"); await pg.wait_for_timeout(500); await shot(path='/tmp/tx_voi.png'); print(a,await ev("[__ctx.getHeading(),__ctx.getSpeed(),__ctx.player.rotation.z]"))
    from PIL import Image
    S=Image.new('RGB',(1800,1120)); [S.paste(Image.open(f'/tmp/tx_{n}.png').convert('RGB'),(i%2*900,i//2*560)) for i,n in enumerate(('tidigt','ur','fram','voi'))]; S.save('/tmp/tx.jpg',quality=88)
asyncio.run(main())
