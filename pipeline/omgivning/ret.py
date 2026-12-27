import glob,numpy as np,laspy
X0,Y0,X1,Y1=670000,6577500,675000,6582500
mu=np.zeros((2500,2500),np.uint16); al=mu.copy()
for f in sorted(glob.glob('/mnt/user-data/uploads/*_copc.laz')):
    with laspy.open(f) as l:
        for p in l.chunk_iterator(2_000_000):
            x=np.asarray(p.x);y=np.asarray(p.y);c=np.asarray(p.classification);nr=np.asarray(p.number_of_returns)
            ok=(c==1)&(x>=X0)&(x<X1)&(y>=Y0)&(y<Y1); i=np.minimum(2499,((Y1-y[ok])/2).astype(int)); j=((x[ok]-X0)/2).astype(int)
            np.add.at(al,(i,j),1); m=nr[ok]>1; np.add.at(mu,(i[m],j[m]),1)
np.savez('ret.npz',al=al,mu=mu); print('ok')
