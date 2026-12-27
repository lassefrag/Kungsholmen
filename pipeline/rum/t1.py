import sys;sys.path.insert(0,'/home/claude/rooms')
from lib import *
import time
s=Scene(1)
s.quad('paint',(-3,3,0),(3,3,0),(3,3,3),(-3,3,3),'#e8e4da');s.quad('paint',(-3,-1,0),(3,-1,0),(3,3,0),(-3,3,0),'#b8a890')
s.person('Female_Adult_14',-2,1.5);s.person('Male_Adult_05',-1.2,1.5,rz=.6,clip='talk');s.person('Female_Adult_09',-.2,1.3,clip='sit',rz=.9);s.person('Female_Adult_01',.7,1.3,mann='#e8e6e2');s.person('Male_Adult_03',1.5,1.3,mann='#555555',clip='idle2');s.person('Female_Adult_13',2.3,1.3,tint='#2f5a4a',clip='talk',t=.5)
s.box('wood',0,1,0,.5,.5,.4,'#a87848',b=.02);s.soft('fabric',.0,.6,.0,.6,.5,.2,.08,'#6a7a80',puff=.4);s.lathe('ceramic',2.8,1,0,[(0,0),(.1,0),(.15,.2),(.05,.4),(.07,.45)],'#aa5533')
s.flush();s.world();s.light('AREA',0,-1,3.5,150,size=3,rot=(.6,0,0));s.setup(960,400,32);s.cam_ortho(6,2.5);t=time.time();s.render('/home/claude/rooms/test/t1.png');print('T',time.time()-t)
