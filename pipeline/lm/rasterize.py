"""Lantmäteriet laser data (LAZ, SWEREF99 TM) -> 1 m rasters over Kungsholmen.
Writes lm/rasters.npz: dtm (ground, from Markhöjdmodell grid 1+), top (highest return, all real classes),
c1 (highest unclassified return: buildings, trees, poles), br (highest bridge return), n (points per cell)."""
import glob, numpy as np, laspy, rasterio
from rasterio.windows import from_bounds
X0, Y0, X1, Y1 = 670000, 6577500, 675000, 6582500
W, H = X1 - X0, Y1 - Y0
top = np.full((H, W), -999, np.float32); c1 = top.copy(); br = top.copy(); n = np.zeros((H, W), np.uint16)
for f in sorted(glob.glob('/mnt/user-data/uploads/*_copc.laz')):
    with laspy.open(f) as l:
        for pts in l.chunk_iterator(2_000_000):
            x = np.asarray(pts.x); y = np.asarray(pts.y); z = np.asarray(pts.z, np.float32); c = np.asarray(pts.classification)
            ok = (c != 7) & (c != 18) & (x >= X0) & (x < X1) & (y >= Y0) & (y < Y1)
            x, y, z, c = x[ok], y[ok], z[ok], c[ok]
            i = np.minimum(H - 1, np.floor(Y1 - y)).astype(np.int64); j = np.floor(x - X0).astype(np.int64)  # row 0 = north
            np.maximum.at(top, (i, j), z); np.add.at(n, (i, j), 1)
            m = c == 1; np.maximum.at(c1, (i[m], j[m]), z[m])
            m = c == 17; np.maximum.at(br, (i[m], j[m]), z[m])
    print('read', f.split('/')[-1])
dtm = np.full((H, W), np.nan, np.float32)
for f in ['/mnt/user-data/uploads/m657_67.tif', '/mnt/user-data/uploads/m658_67.tif']:
    with rasterio.open(f) as r:
        b = r.bounds; lo, hi = max(Y0, b.bottom), min(Y1, b.top)
        if hi <= lo: continue
        a = r.read(1, window=from_bounds(X0, lo, X1, hi, r.transform)).astype(np.float32); a[a == r.nodata] = np.nan
        dtm[Y1 - int(hi):Y1 - int(lo), :] = a
np.savez_compressed('/home/claude/kgame/lm/rasters.npz', dtm=dtm, top=top, c1=c1, br=br, n=n, box=np.array([X0, Y0, X1, Y1]))
print('dtm', np.nanmin(dtm), np.nanmax(dtm), 'cells with points', (n > 0).mean(), 'bridge cells', (br > -999).sum())
