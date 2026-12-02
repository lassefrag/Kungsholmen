"""Game coordinates <-> SWEREF99 TM, and sampling of the 1 m rasters at game positions."""
import json, math, numpy as np
from pyproj import Transformer
D0 = json.load(open('/home/claude/kgame/site/kungsholmen.json'))
LON0, LAT0 = D0['origin']; KX = 111320 * math.cos(math.radians(LAT0)); KY = 110574
_to = Transformer.from_crs('EPSG:4326', 'EPSG:3006', always_xy=True)
_from = Transformer.from_crs('EPSG:3006', 'EPSG:4326', always_xy=True)
R = np.load('/home/claude/kgame/lm/rasters.npz'); X0, Y0, X1, Y1 = R['box']
WATER = 0.7  # Mälaren in RH 2000; the game's water plane is at 0
def game_to_sweref(x, y):
    lon = np.asarray(x) / KX + LON0; lat = np.asarray(y) / KY + LAT0
    return _to.transform(lon, lat)
def sweref_to_game(e, n):
    lon, lat = _from.transform(e, n); return (np.asarray(lon) - LON0) * KX, (np.asarray(lat) - LAT0) * KY
def sample(a, x, y, nearest=False):
    """bilinear sample of a 1 m raster (row 0 = north edge Y1) at game positions"""
    e, n = game_to_sweref(x, y); c = np.asarray(e) - X0 - .5; r = Y1 - np.asarray(n) - .5
    if nearest:
        ri = np.clip(np.round(r).astype(int), 0, a.shape[0] - 1); ci = np.clip(np.round(c).astype(int), 0, a.shape[1] - 1); return a[ri, ci]
    r0 = np.clip(np.floor(r).astype(int), 0, a.shape[0] - 2); c0 = np.clip(np.floor(c).astype(int), 0, a.shape[1] - 2); fr = np.clip(r - r0, 0, 1); fc = np.clip(c - c0, 0, 1)
    return (a[r0, c0] * (1 - fc) + a[r0, c0 + 1] * fc) * (1 - fr) + (a[r0 + 1, c0] * (1 - fc) + a[r0 + 1, c0 + 1] * fc) * fr
_BRM = None
def deck_height(x, y):
    """height of a bridge deck above the ground below it (bridge class 17 in the scan), 0 where there is no bridge"""
    global _BRM
    if _BRM is None:
        from scipy import ndimage
        _BRM = ndimage.maximum_filter(R['br'], size=5)
    b = sample(_BRM, x, y, nearest=True); g = sample(np.nan_to_num(R['dtm'], nan=WATER), x, y)
    return np.where((b > -999) & (b - g > 1.5), b - g, 0.0)
