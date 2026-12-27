import sys;sys.path.insert(0,'/home/claude/rooms')
from props import *
import time
s=Scene(1);s.quad('paint',(-9,5,0),(9,5,0),(9,5,6),(-9,5,6),'#e8e4da');s.quad('paint',(-9,-1,0),(9,-1,0),(9,5,0),(-9,5,0),'#b8a890')
s.quad('paint',(-9,4,3),(9,4,3),(9,5,3),(-9,5,3),'#b8a890')
y=1
for i,k in enumerate(['ficus','monstera','palm','snake','olive','banana']):plant(s,k,-8.2+i*1.15,2)
for i,k in enumerate(['fern','pothos','pelargonium','succulent','herb','orchid']):plant(s,k,-8+i*.7,.2,.7 if k=='pothos' else .1)
sofa(s,0,2,cush=['#b5653f','#d8d2c6']);armchair(s,1.8,2,.5);bike(s,3.4,2);bike(s,5,2,kind='race',col='#a63d2f');bed(s,7.4,3)
for i,k in enumerate(['bent','shell','uph','wood']):chair(s,-3+i*.7,.2,.6,k)
rack(s,.6,.1);bookcase(s,2.2,.8);espresso(s,3.3,.2,.5);fridge(s,4.3,.8);[bucket(s,5+i*.35,.2,0,i) for i in range(7)];tablelamp(s,7.7,0,.3);guitar(s,8.4,0,0)
with s.at(0,4.5,3):
    cabinets(s,-6,0,3,oven=2,hood=2,sink=1,shaker=True,open_shelf=1);kakelugn(s,-3.5,-.3,2.7);piano(s,-1.9,0);drape(s,'cloth',-.8,.2,-.2,0,2.5,'#c9a24b');dresser(s,1,0);vitrine(s,2.6,-.2);officechair(s,4,-.2);monitor(s,4.8,-.3,.7);crate(s,5.6,-.3,.6,tilt=.3);wardrobe(s,7,0);chandelier(s,8.3,-.5,2.6)
s.flush();s.world(k=.6);s.light('AREA',-3,-6,8,1500,size=5,target=(0,2,1));s.setup(1536,512,24);s.cam_ortho(18,6);t=time.time();s.render('/home/claude/rooms/test/t2.png');print('T',time.time()-t)
