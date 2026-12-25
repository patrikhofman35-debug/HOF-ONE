#!/usr/bin/env python3
# Nový terén Broumova z DMR 5G (LIDAR) do herní mapy: fiktivní místa (hora, rally, bahno, trial, letiště) si drží původní terén,
# areály (hala, parkovací dům, dílna, autosalon, dům tvůrce) původní tvar posunutý na skutečnou výšku, domy výšky z DMP 1G.
import numpy as np, json, base64, sys
from scipy import ndimage
from matplotlib.path import Path

SRC = '/tmp/wt/broumov_orig.json'
D = json.load(open(SRC))
g = D['hgrid']; NXg, NZg, X0, Z0, CS = g['nx'], g['nz'], g['x0'], g['z0'], g['cell']
q = np.frombuffer(base64.b64decode(g['b64']), dtype='<u2').astype(np.float64)
O = (g['hmin'] + q / 10).reshape(NZg, NXg)
N = np.load('/tmp/wt/new_hgrid_raw.npy')
assert N.shape == O.shape
XS = X0 + CS * np.arange(NXg); ZS = Z0 + CS * np.arange(NZg)
GX, GZ = np.meshgrid(XS, ZS)
sm = lambda t: (lambda c: c * c * (3 - 2 * c))(np.clip(t, 0, 1))

def bil(A, x, z):
    fx = np.clip((np.asarray(x, float) - X0) / CS, 0, NXg - 1.001); fz = np.clip((np.asarray(z, float) - Z0) / CS, 0, NZg - 1.001)
    i = fx.astype(int); j = fz.astype(int); tx = fx - i; tz = fz - j
    return (A[j, i] * (1 - tx) + A[j, i + 1] * tx) * (1 - tz) + (A[j + 1, i] * (1 - tx) + A[j + 1, i + 1] * tx) * tz

def polyline_dist(P, closed=False):
    """vzdálenost uzlů mřížky k lomené čáře (jen v okolí, jinak velká)"""
    P = np.asarray(P, float); d = np.full(GX.shape, 1e9)
    segs = list(zip(P[:-1], P[1:])) + ([(P[-1], P[0])] if closed else [])
    for a, b in segs:
        x0, x1 = min(a[0], b[0]) - 150, max(a[0], b[0]) + 150; z0, z1 = min(a[1], b[1]) - 150, max(a[1], b[1]) + 150
        i0, i1 = max(0, int((x0 - X0) / CS)), min(NXg, int((x1 - X0) / CS) + 2); j0, j1 = max(0, int((z0 - Z0) / CS)), min(NZg, int((z1 - Z0) / CS) + 2)
        if i0 >= i1 or j0 >= j1: continue
        gx = GX[j0:j1, i0:i1]; gz = GZ[j0:j1, i0:i1]; ab = b - a; L2 = (ab ** 2).sum() or 1e-9
        t = np.clip(((gx - a[0]) * ab[0] + (gz - a[1]) * ab[1]) / L2, 0, 1)
        dd = np.hypot(gx - a[0] - ab[0] * t, gz - a[1] - ab[1] * t)
        d[j0:j1, i0:i1] = np.minimum(d[j0:j1, i0:i1], dd)
    return d

# ---------------------------------------------------------------- 1) fiktivní místa: váha původního terénu
r_m = np.hypot(GX + 1500, GZ - 1050)
w_mount = 1 - sm((r_m - 520) / 120)
T = D['tracks']
d_rally = polyline_dist([p[:2] for p in T['rally']], closed=True)
d_mud = polyline_dist([p[:2] for p in T['mud']], closed=True)
d_trial = polyline_dist([p[:2] for p in T['trial']])
w_tr = np.maximum.reduce([1 - sm((d_rally - 22) / 50), 1 - sm((d_mud - 20) / 45), 1 - sm((d_trial - 16) / 45)])
air_m = (np.abs(O - 420.48) < 0.06) & (GX > 800)
air_m = ndimage.binary_opening(air_m, iterations=1)
d_air = ndimage.distance_transform_edt(~air_m) * CS
w_air = 1 - sm((d_air - 10) / 60)
wF = np.maximum.reduce([w_mount, w_tr, w_air])
H = N + wF * (O - N)
print('fiktivní: hora %.0f%%, trasy %.0f%%, letiště %.0f%% plochy' % (100 * (w_mount > .5).mean(), 100 * (w_tr > .5).mean(), 100 * (w_air > .5).mean()))

# ---------------------------------------------------------------- 2) areály: původní tvar + posun na skutečnou výšku
def rect_frame(cx, cz, ux, uz, L, W):
    nx, nz = -uz, ux
    u = (GX - cx) * ux + (GZ - cz) * uz; v = (GX - cx) * nx + (GZ - cz) * nz
    return np.hypot(np.maximum(0, np.abs(u) - L / 2), np.maximum(0, np.abs(v) - W / 2))
def rect_aa(x0, x1, z0, z1):
    return np.hypot(np.maximum(0, np.maximum(x0 - GX, GX - x1)), np.maximum(0, np.maximum(z0 - GZ, GZ - z1)))
hub, prk, ga, home = D['hub'], D['prk'], D['ga'], D['home']
drv = {b['id']: b for b in D['drv']}
lot = lambda b: rect_aa(b['lot']['x0'], b['lot']['x1'], b['lot']['z0'], b['lot']['z1'])
hu = (GX - home['ox']) * home['dx'] + (GZ - home['oz']) * home['dz']; hv = (GX - home['ox']) * home['nx'] + (GZ - home['oz']) * home['nz']
d_home = np.hypot(np.maximum(0, np.abs(hu) - 27.5), np.maximum(0, np.maximum(-0.5 - hv, hv - 48.5)))
CL = {
    'hub': np.minimum(rect_frame(hub['cx'], hub['cz'], hub['ux'], hub['uz'], hub['L'], hub['W']), lot(drv['hub'])),
    'ga': np.minimum(rect_aa(ga['x'] - 3, ga['x'] + 74, ga['z'] - 3, ga['z'] + 37), rect_frame(prk['cx'], prk['cz'], prk['ux'], prk['uz'], prk['L'], prk['W'])),
    'ws': lot(drv['ws']), 'shop': lot(drv['shop']), 'home': d_home}
DLT = {}
for k, d in CL.items():
    m = d < 0.01; dl = float(np.mean((N - O)[m])) if m.any() else float(bil(N - O, *np.argwhere(d == d.min())[0][::-1]))
    DLT[k] = round(dl, 2); w = 1 - sm((d - 4) / 30)
    H = H + w * ((O + dl) - H)
    print('areál %-5s posun %+.2f m (%d uzlů)' % (k, dl, m.sum()))

# ---------------------------------------------------------------- 2b) Penny a Lidl: půdorys a parkoviště (ZABAGED), rovná podlaha, parkoviště v rovině
SG = json.load(open('/tmp/wt/shops_game.json'))
SHOP_DEF = {
  'penny': dict(n='PENNY', O=(-425.0, 92.9), u=(0.671, 0.741), vs=-1, h0=6.9, h1=6.9,
     Pl=[[64.2,0],[0,0],[0,23],[13.5,23],[13.4,17.8],[64.1,17.8]],
     roof=[[64.4,-0.3],[-0.3,-0.3],[-0.3,23.3],[13.8,23.3],[13.8,23.0],[64.4,23.0]],
     door=[4, 2.0, 6.6], glass=[[4, 0.3, 14.5], [3, 0.4, 4.8]], sign=[[4, 24.0, 14.0], [2, 6.75, 10.0]],
     inner=[[54.0, 0.4, 54.0, 17.4]], cols=[[u, 22.6] for u in (19.6, 26.4, 33.2, 40.0, 46.8, 53.6, 60.4)],
     shelves=[[u - .65, u + .65, 1.8, 12.0, 1.9] for u in (34.0, 38.8, 43.6, 48.4)] + [[14.0, 52.8, .35, 1.25, 2.2], [1.0, 12.5, .35, 1.25, 2.2]],
     fr=[[52.6, 53.6, 1.6, 16.8], [1.2, 11.5, 21.4, 22.4]], till=[[u - .45, u + .45, 8.6, 13.0] for u in (22.6, 25.8, 29.0)],
     crate=[[u, v] for u in (15.6, 18.6) for v in (4.0, 7.2, 10.4)] + [[3.5, 8.0], [3.5, 12.0], [7.5, 8.0], [7.5, 12.0]],
     corral=[60.0, 21.2, 0.0], park=[[24.5, 62, 23.6, 33.0, 1, 0], [68, 116, -9, 8, 0, 1], [68, 103, 12, 30, 0, 0]], rmroads=True),
  'lidl': dict(n='LIDL', O=(-638.8, -500.0), u=(0.859, 0.512), vs=1, h0=5.3, h1=7.6,
     Pl=[[56.6,24.8],[56.6,29.2],[51.8,29.2],[51.8,30.4],[9.5,30.4],[9.4,24.8],[4.9,24.8],[4.8,8.2],[0.1,8.2],[0,0],[57,0],[57.1,24.8]],
     roof=[[57.4,-0.3],[57.4,30.7],[-0.3,30.7],[-0.3,-0.3]],
     door=[4, 0.6, 5.0], glass=[[3, 24.0, 42.3], [5, 0.3, 4.3]], sign=[[3, 30.0, 13.0], [0, 2.2, 4.0]],
     inner=[[9.4, 0.4, 9.4, 24.8]], cols=[[0.2, 30.4], [4.9, 30.4]],
     shelves=[[u - .65, u + .65, 2.0, 19.5, 1.9] for u in (24.0, 28.8, 33.6, 38.4, 43.2, 48.0)] + [[10.2, 55.4, .35, 1.25, 2.2]],
     fr=[[55.4, 56.4, 2.0, 23.0]], till=[[u - .45, u + .45, 16.8, 21.4] for u in (12.6, 15.8, 19.0)],
     crate=[[u, v] for u in (11.8, 15.0, 18.2) for v in (4.0, 7.4, 10.8)],
     corral=[11.6, 33.0, 0.0], park=[[14, 50, 31.0, 39.2, 0, 0], [16, 29, 41.2, 49.4, 1, 0], [45.5, 52.5, 41.2, 49.4, 1, 0], [32, 53, 56.4, 64.6, 1, 0]], rmroads=False)}
from matplotlib.path import Path as _P
shops = []; parks = []; shop_objs = []
rng = np.random.RandomState(77)
for sid, S in SHOP_DEF.items():
    Oo = np.array(S['O']); uu = np.array(S['u']); uu = uu / np.linalg.norm(uu); vv = S['vs'] * np.array([-uu[1], uu[0]])
    Wl = lambda a, b: Oo + uu * a + vv * b
    Pw = np.array([Wl(a, b) for a, b in S['Pl']])
    dpt = Wl(*(lambda e, t: (np.array(S['Pl'][e]) + (np.array(S['Pl'][(e + 1) % len(S['Pl'])]) - np.array(S['Pl'][e])) * t / np.hypot(*(np.array(S['Pl'][(e + 1) % len(S['Pl'])]) - np.array(S['Pl'][e])))))(S['door'][0], (S['door'][1] + S['door'][2]) / 2))
    ins = _P(Pw).contains_points(np.c_[GX.ravel(), GZ.ravel()], radius=-7).reshape(GX.shape) | _P(Pw).contains_points(np.c_[GX.ravel(), GZ.ravel()], radius=7).reshape(GX.shape)
    ys = float(np.round(np.median(N[ins]), 2))
    # parkoviště: rovina proložená DMR, v místě dveří ve výšce podlahy, sklon nejvýš 3 %
    PP = np.array(SG[sid]['park']); pin = _P(PP).contains_points(np.c_[GX.ravel(), GZ.ravel()]).reshape(GX.shape)
    A_ = np.c_[GX[pin] - dpt[0], GZ[pin] - dpt[1], np.ones(pin.sum())]; cf = np.linalg.lstsq(A_, N[pin], rcond=None)[0]
    gx, gz = cf[0], cf[1]; gal = gx * uu[0] + gz * uu[1]; gx -= gal * uu[0]; gz -= gal * uu[1]; gm = np.hypot(gx, gz)   # podél výlohy bez sklonu (podlaha = parkoviště po celé délce)
    if gm > .012: gx *= .012 / gm; gz *= .012 / gm
    plane = ys + gx * (GX - dpt[0]) + gz * (GZ - dpt[1])
    dpk = np.full(GX.shape, 1e9); pk = _P(PP)
    mpk = pk.contains_points(np.c_[GX.ravel(), GZ.ravel()], radius=3).reshape(GX.shape) | pk.contains_points(np.c_[GX.ravel(), GZ.ravel()], radius=-3).reshape(GX.shape)
    dpk = ndimage.distance_transform_edt(~mpk) * CS
    wp = 1 - sm((dpk - 1.5) / 10); H = H + wp * (plane - H)
    dst = ndimage.distance_transform_edt(~ins) * CS; ws_ = 1 - sm((dst - 1.0) / 8); H = H + ws_ * (ys - H)
    print('obchod %s: podlaha %.2f m, parkoviště sklon %.1f %% (DMR medián v půdorysu %.2f)' % (sid, ys, 100 * np.hypot(gx, gz), np.median(N[ins])))
    # parkoviště v editoru/hře: obdélníky [cx, cz, úhel, délka, šířka, stání, lampy]
    ang = float(np.arctan2(uu[1], uu[0]))   # v_park pro úhel osy u
    for u0, u1, v0, v1, row_big_v, lamps in S['park']:
        c = Wl((u0 + u1) / 2, (v0 + v1) / 2)
        # MB.parkLay: řada stání je na straně −v_park, v_park = otočení osy o +90°; v obchodu = vs · (otočená osa u)
        a = ang if ((S['vs'] == 1) != bool(row_big_v)) else ang + np.pi
        parks.append([round(float(c[0]), 1), round(float(c[1]), 1), round(float(np.arctan2(np.sin(a), np.cos(a))), 4), float(u1 - u0), float(v1 - v0), 0, int(lamps)])
    shops.append({'id': sid, 'n': S['n'], 'y': ys, 'O': np.round(Oo, 2).tolist(), 'u': np.round(uu, 4).tolist(), 'v': np.round(vv, 4).tolist(), 'h0': S['h0'], 'h1': S['h1'],
                  'Pl': S['Pl'], 'roof': S['roof'], 'door': S['door'], 'glass': S['glass'], 'sign': S['sign'], 'inner': S['inner'], 'cols': S['cols'],
                  'shelves': S['shelves'], 'fr': S['fr'], 'till': S['till'], 'crate': S['crate'], 'corral': S['corral']})
    # vozíky: řada v obchodě u vchodu a pár na parkovišti
    for k in range(5): q = Wl(14.2 + k * .38, 15.6) if sid == 'penny' else Wl(10.2 + k * .38, 22.8); shop_objs.append(['cart', round(float(q[0]), 2), round(float(q[1]), 2), round(float(-ang), 3), 1])
    # odstranit domy a stromy v půdorysu, silnice uvnitř parkoviště (Penny: nenapojené uličky)
    keepb = []
    for b in D['b']:
        Q = np.array(b[9]).reshape(-1, 2)
        if _P(Pw).contains_point(Q.mean(0)) or _P(Pw).contains_points(Q).mean() > .5: print('  dům pryč (půdorys obchodu)', Q.mean(0).round(1)); continue
        keepb.append(b)
    D['b'] = keepb
    fp = _P(Pw); D['f'] = [t for t in D['f'] if not fp.contains_point(t[:2], radius=2) and not fp.contains_point(t[:2], radius=-2)]
    D['obj'] = [o for o in D['obj'] if not (fp.contains_point(o[1:3], radius=2) or fp.contains_point(o[1:3], radius=-2))]
    if S['rmroads']:
        n0 = len(D['roads']); pk2 = _P(PP)
        def inside_all(r):
            Q = np.array(r[3]).reshape(-1, 3)[:, :2]; return (pk2.contains_points(Q, radius=4) | pk2.contains_points(Q, radius=-4)).all()
        kill = [r for r in D['roads'] if inside_all(r)]   # příjezd z ulice má konec mimo parkoviště a zůstává
        D['roads'] = [r for r in D['roads'] if r not in kill]; print('  silnice uvnitř parkoviště pryč:', n0 - len(D['roads']))
D['shops'] = shops
for sh in shops:
    if sh['id'] == 'lidl':
        c = np.array(sh['O']) + np.array(sh['u']) * 30 + np.array(sh['v']) * 15
        D['poi'] = [p for p in D['poi'] if p[0] != 'Lidl'] + [['Lidl', np.round(c, 1).tolist(), 'Supermarket na Komenského (č. p. 383) – parkoviště, vjezd dovnitř.']]
# stromy a objekty v parkovištích pryč
for p in parks:
    ca, sa = np.cos(p[2]), np.sin(p[2])
    def inpk(x, z, m=1.0):
        dx, dz = x - p[0], z - p[1]; a = dx * ca + dz * sa; b = -dx * sa + dz * ca; return abs(a) < p[3] / 2 + m and abs(b) < p[4] / 2 + m
    D['f'] = [t for t in D['f'] if not inpk(t[0], t[1])]
    D['obj'] = [o for o in D['obj'] if not inpk(o[1], o[2])]
    kb = []
    for b in D['b']:
        Q = np.array(b[9]).reshape(-1, 2)
        if inpk(*Q.mean(0), m=-.5): print('  dům pryč (parkoviště)', Q.mean(0).round(1)); continue
        kb.append(b)
    D['b'] = kb
D['park'] = (D.get('park') or []) + parks
D['obj'] = D['obj'] + shop_objs
SHOP_PARKS = parks
# ---------------------------------------------------------------- 3) Stěnava (ZABAGED, posun jako LIDAR): šířka a hladina z DMR
Dm = np.load('/tmp/wt/dem3g.npy'); dx0, dz0 = -1750, -1300
def bil3(x, z):
    fx = np.clip((np.asarray(x) - dx0) / 3, 0, Dm.shape[1] - 1.001); fz = np.clip((np.asarray(z) - dz0) / 3, 0, Dm.shape[0] - 1.001)
    i = fx.astype(int); j = fz.astype(int); tx = fx - i; tz = fz - j
    return (Dm[j, i] * (1 - tx) + Dm[j, i + 1] * tx) * (1 - tz) + (Dm[j + 1, i] * (1 - tx) + Dm[j + 1, i + 1] * tx) * tz
A = np.array(json.load(open('/tmp/wt/zb_game.json'))['p']).reshape(-1, 2)
inb = (A[:, 0] > -1745) & (A[:, 0] < 1745) & (A[:, 1] > -1295) & (A[:, 1] < 1295)
idx = np.where(inb)[0]; A = A[max(0, idx[0] - 1):idx[-1] + 2]
A[:, 0] = np.clip(A[:, 0], -1749, 1749); A[:, 1] = np.clip(A[:, 1], -1299, 1299)
tg = np.gradient(A, axis=0); tg /= np.linalg.norm(tg, axis=1)[:, None]; nr = np.c_[-tg[:, 1], tg[:, 0]]
offs = np.arange(-14, 14.01, 0.5)
prof = np.array([bil3(A[:, 0] + nr[:, 0] * o, A[:, 1] + nr[:, 1] * o) for o in offs]).T   # n × off
c0 = len(offs) // 2
cmin = prof[:, c0 - 8:c0 + 9].min(1)                       # dno / hladina v DMR do ±4 m od osy
hw = []
for i in range(len(A)):
    p = prof[i]; lim = cmin[i] + 0.7; L = R = c0
    while L > 0 and p[L - 1] < lim: L -= 1
    while R < len(p) - 1 and p[R + 1] < lim: R += 1
    hw.append((R - L) * 0.5 / 2)
hw = ndimage.median_filter(np.clip(np.array(hw), 3.5, 9), 9); hw = ndimage.uniform_filter1d(hw, 7)
# šířka nesmí zasahovat do souběžných silnic a domů (osa ZABAGED vs. OSM se liší o pár metrů)
from scipy.spatial import cKDTree
RP = []; RH = []; RT = []
for r in D['roads']:
    P3 = np.array(r[3]).reshape(-1, 3)[:, :2]; HWr = np.array(r[5]) + np.where(np.array(r[6]) > .3, np.array(r[6]), 0)
    t3 = np.gradient(P3, axis=0); t3 /= (np.linalg.norm(t3, axis=1)[:, None] + 1e-9)
    RP.append(P3); RH.append(HWr); RT.append(t3)
RP = np.vstack(RP); RH = np.concatenate(RH); RT = np.vstack(RT); rkd = cKDTree(RP)
BP = []
for b in D['b']:
    Q = np.array(b[9]).reshape(-1, 2)
    for a, c in zip(Q, np.roll(Q, -1, 0)):
        n = max(1, int(np.hypot(*(c - a)) / 1.0))
        for t in range(n): BP.append(a + (c - a) * t / n)
bkd = cKDTree(np.array(BP))
cap = np.full(len(A), 99.0)
for i in range(len(A)):
    for j in rkd.query_ball_point(A[i], 25):
        if abs(np.dot(RT[j], tg[i])) > .6: cap[i] = min(cap[i], np.hypot(*(RP[j] - A[i])) - RH[j] - 2.0)
    db, _ = bkd.query(A[i]); cap[i] = min(cap[i], db - 1.5)
cap = ndimage.minimum_filter1d(cap, 5)
ncap = int((hw > cap).sum())
hw = np.maximum(np.minimum(hw, cap), 3.0); hw = ndimage.uniform_filter1d(hw, 3)
print('šířka Stěnavy omezená souběžnou silnicí / domem v %d bodech' % ncap)
lv = ndimage.median_filter(cmin, 15)
for i in range(1, len(lv)): lv[i] = min(lv[i], lv[i - 1])   # po proudu nikdy nestoupá
lv = ndimage.uniform_filter1d(lv, 5) - 0.1
for i in range(1, len(lv)): lv[i] = min(lv[i], lv[i - 1])
# porovnání s dosavadní osou (v centru by mělo sedět)
OP = np.array(D['river']['p']).reshape(-1, 2); ohw = np.array(D['river']['hw']); olv = np.array(D['river']['lv'])
from scipy.spatial import cKDTree
dd, ii = cKDTree(OP).query(A)
near = dd < 6
print('Stěnava: %d bodů, hw %.1f–%.1f (medián %.1f), hladina %.2f → %.2f; u staré osy: hw stará %.1f nová %.1f, hladina stará−nová %+.2f' % (
    len(A), hw.min(), hw.max(), np.median(hw), lv[0], lv[-1], np.median(ohw[ii[near]]), np.median(hw[near]), np.median(olv[ii[near]] - lv[near])))

def dp(P, eps):
    P = np.asarray(P); keep = np.zeros(len(P), bool); keep[0] = keep[-1] = True; st = [(0, len(P) - 1)]
    while st:
        a, b = st.pop();
        if b <= a + 1: continue
        ab = P[b] - P[a]; L = np.hypot(*ab) or 1e-9
        d = np.abs(ab[0] * (P[a + 1:b, 1] - P[a, 1]) - ab[1] * (P[a + 1:b, 0] - P[a, 0])) / L
        k = int(np.argmax(d))
        if d[k] > eps: m = a + 1 + k; keep[m] = True; st += [(a, m), (m, b)]
    return np.where(keep)[0]
ks = dp(A, 1.0)
# body S nejvýš po 40 m (šířka se mění plynule)
ks2 = [ks[0]]
for k in ks[1:]:
    a = ks2[-1]; s = np.cumsum(np.r_[0, np.hypot(*np.diff(A[a:k + 1], axis=0).T)])
    n = int(s[-1] // 40)
    for t in range(1, n + 1):
        ks2.append(a + int(np.searchsorted(s, s[-1] * t / (n + 1))))
    ks2.append(k)
ks2 = sorted(set(ks2))
river = {'S': np.round(A[ks2], 1).tolist(), 'W': np.round(hw[ks2], 1).tolist(),
         'R0': {'p': np.round(A, 2).ravel().tolist(), 'lv': np.round(lv, 2).tolist()}}

# ---------------------------------------------------------------- 4) rybníky: hladina z DMR (v původním terénu fiktivních míst zůstávají)
lakes = []
for wi, w in enumerate(D['w']):
    if w[0] != 0: continue
    P = np.array(w[1]).reshape(-1, 2); c = P.mean(0)
    pin = Path(P).contains_points(np.c_[GX.ravel(), GZ.ravel()]).reshape(GX.shape)
    if float(bil(wF, c[0], c[1])) > .5 or pin.sum() < 2:
        lakes.append({'wi': wi, 'keep': 1, 'c': np.round(c, 1).tolist(), 'lv': w[2][0]}); continue
    vals = N[pin]; lvn = float(np.percentile(vals, 25)) - 0.2
    lakes.append({'wi': wi, 'keep': 0, 'c': np.round(c, 1).tolist(), 'lv_old': w[2][0], 'lv': round(lvn, 2)})
print('rybníky', lakes)

# ---------------------------------------------------------------- 5) dopočty výšek: areály, památky, klášter
for k, b in [('hub', drv['hub']), ('ws', drv['ws']), ('shop', drv['shop'])]: b['y'] = round(b['y'] + DLT[k], 2)
hub['y'] = round(hub['y'] + DLT['hub'], 2); hub['y0'] = round(hub['y0'] + DLT['hub'], 2)
prk['y'] = round(prk['y'] + DLT['ga'], 2); prk['y0'] = round(prk['y0'] + DLT['ga'], 2)
ga['y'] = round(ga['y'] + DLT['ga'], 2); home['y'] = round(home['y'] + DLT['home'], 3)
for k, v in D['lm'].items():
    v[2] = round(v[2] + float(bil(H - O, v[0], v[1])), 2)
KLP = [(-383.75, -217.2, 414.7), (-386.0, -272.45, 413.4), (-399.75, -353.0, 411.4)]
kd = [float(bil(H, x, z)) - y for x, z, y in KLP]
D['klDy'] = round(float(np.mean(kd)), 2)
print('klášter posun', [round(v, 2) for v in kd], '→', D['klDy'])

# ---------------------------------------------------------------- 6) domy: základ z nového terénu, výška z LIDARu (DMP 1G − DMR 5G)
HH0 = json.load(open('/tmp/wt/hh.json')); D0b = json.load(open(SRC))['b']
key = lambda b: (round(b[9][0], 1), round(b[9][1], 1), len(b[9]))
HHk = {key(b): h for b, h in zip(D0b, HH0)}
def frame_wd(box):
    P4 = np.array(box).reshape(4, 2); a = np.hypot(*(P4[1] - P4[0])); b = np.hypot(*(P4[2] - P4[1])); return min(a, b)
st = {'lidar': 0, 'keep': 0, 'flat': 0}; dh = []
for k, b in enumerate(D['b']):
    P = np.array(b[9]).reshape(-1, 2)
    go = bil(O, P[:, 0], P[:, 1]); gn = bil(H, P[:, 0], P[:, 1])
    wo = b[3] - go.mean(); rt = b[1]; h = HHk.get(key(b))
    wall = wo
    ar = 0.5 * abs(np.dot(P[:, 0], np.roll(P[:, 1], 1)) - np.dot(P[:, 1], np.roll(P[:, 0], 1)))
    if h and not h.get('bad') and not (h['med'] < 2.5 and wo > 6):
        top, med = h['top'], h['med']
        if rt == 0 or (rt == 2 and not (b[4] > 0)):
            wall = med; st['flat'] += 1
        else:
            # střecha ve hře: výška hřebene nad zdmi (sedlová z b4 a šířky, valbová b4); průměrná výška střechy ≈ medián LIDARu
            Wd = frame_wd(b[8]); cap = min(2 * max(0, top - med) + 1.5, 6.0, 3.5 if ar > 400 else 6.0, max(1.2, med * .6))
            if rt == 1:
                Rg = min((b[4] or 0) + .6, Wd * .45)
                if Rg > cap: b[4] = round(max(0, cap - .6), 1); Rg = min(b[4] + .6, Wd * .45)
            else:
                Rg = b[4] or 0
                if Rg > cap: b[4] = round(max(.6, cap), 1); Rg = b[4]
            wall = max(2.6, med - Rg / 2)
            st['lidar'] += 1
        if (h['n'] < 12 or ar < 60) and wall > wo + 4: wall = wo; st['keep'] += 1
        wall = float(np.clip(wall, 2.4, 60))
    else: st['keep'] += 1
    dh.append(wall - wo)
    b[2] = round(float(gn.min()) - 1.5, 1); b[3] = round(float(gn.mean()) + wall, 1)
dh = np.array(dh)
print('domy', st, 'změna výšky zdí: medián %+.1f, 10–90 %% %+.1f…%+.1f' % (np.median(dh), *np.percentile(dh, [10, 90])))

# ---------------------------------------------------------------- zápis
hmin = float(np.floor(H.min() * 10) / 10 - 0.1)
u = np.clip(np.round((H - hmin) * 10), 0, 65535).astype('<u2')
g['hmin'] = round(hmin, 2); g['b64'] = base64.b64encode(u.tobytes()).decode()
json.dump(D, open('/tmp/wt/D1.json', 'w'))
json.dump({'river': river, 'lakes': lakes, 'dlt': DLT, 'klDy': D['klDy']}, open('/tmp/wt/integ_out.json', 'w'))
np.save('/tmp/wt/H_new.npy', H); np.save('/tmp/wt/wF.npy', wF)
print('hotovo: terén %.1f–%.1f m' % (H.min(), H.max()))
