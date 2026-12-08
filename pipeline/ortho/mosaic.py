"""Lantmäteriet orthophotos (0.16 m, reduced to 0.32 m jpg on Lars's machine) -> one RGB array at 0.32 m in SWEREF99 TM."""
import numpy as np, glob, os, re
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
SRC = '/mnt/user-data/uploads/Downloads/kungsholmen-spelet'
E0, N1, PX = 670000, 6582500, 2500 / 7813
M = np.zeros((15626, 15626, 3), np.uint8)
for f in glob.glob(SRC + '/o*_032.jpg'):
    n, e = re.findall(r'o(\d+)_(\d+)_', os.path.basename(f))[0]; n0, e0 = int(n) * 100, int(e) * 100   # lower-left corner
    a = np.asarray(Image.open(f).convert('RGB')); r0 = round((N1 - (n0 + 2500)) / PX); c0 = round((e0 - E0) / PX)
    M[r0:r0 + a.shape[0], c0:c0 + a.shape[1]] = a[:15626 - r0, :15626 - c0]
np.save('/home/claude/kgame/ortho/mosaic.npy', M); print(M.shape)
