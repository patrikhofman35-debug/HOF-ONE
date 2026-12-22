# Broumov – dodatečné úpravy herních dat (spouští se po export_game.py):
#  1) domy mimo centrum a sídliště: skutečné rozměry (půdorys z mapy z17 je nafouklý obrysem), výšky podle počtu pater, střechy se skutečným sklonem
#  2) silniční síť: odstranění úlomků, napojení konců na sousední silnice, vyhlazené šířky, rovnoměrné body po 2 m
#  3) výškový profil všech silnic a polňaček najednou: hladký podélně (bez zlomů), v křižovatkách všechny silnice ve stejné výšce
import json, math, base64, sys
import numpy as np, cv2
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
from scipy.spatial import cKDTree

IN = (-680, 104, -540, 320)          # oblast z19 (přesné půdorysy domů)


def inrect(x, z, r=IN):
    return r[0] < x < r[1] and r[2] < z < r[3]


def cent(P):
    xs = P[0::2]; zs = P[1::2]
    return sum(xs) / len(xs), sum(zs) / len(zs)


def parea(P):
    a = 0.0; n = len(P) // 2
    for i in range(n):
        j = (i + 1) % n
        a += P[2 * i] * P[2 * j + 1] - P[2 * j] * P[2 * i + 1]
    return a / 2


def hsh(*a):
    h = 0
    for v in a:
        h = (h * 1000003 + int(v * 10)) & 0xffffffff
    return h


class Grid:
    def __init__(s, D):
        g = D['hgrid']; s.x0, s.z0, s.c, s.nx, s.nz = g['x0'], g['z0'], g['cell'], g['nx'], g['nz']
        q = np.frombuffer(base64.b64decode(g['b64']), np.uint16).astype(np.float64)
        s.H = (g['hmin'] + q / 10).reshape(s.nz, s.nx)

    def __call__(s, x, z):
        fx = np.clip((np.asarray(x, float) - s.x0) / s.c, 0, s.nx - 1.001); fz = np.clip((np.asarray(z, float) - s.z0) / s.c, 0, s.nz - 1.001)
        i = fx.astype(int); j = fz.astype(int); tx = fx - i; tz = fz - j; H = s.H
        return (H[j, i] * (1 - tx) + H[j, i + 1] * tx) * (1 - tz) + (H[j + 1, i] * (1 - tx) + H[j + 1, i + 1] * tx) * tz


# ---------------------------------------------------------------- domy
def inset_poly(P, holes, d):
    """Zmenší půdorys o d metrů (rastrem 0.1 m). Vrátí (P, holes) nebo None."""
    xs = P[0::2]; zs = P[1::2]; res = 0.1
    X0 = min(xs) - 1; Z0 = min(zs) - 1; W = int((max(xs) - X0 + 1) / res) + 2; Hh = int((max(zs) - Z0 + 1) / res) + 2
    if W * Hh > 6e6:
        return None
    toPix = lambda Q: np.round(np.c_[(np.array(Q[0::2]) - X0) / res, (np.array(Q[1::2]) - Z0) / res]).astype(np.int32)
    m = np.zeros((Hh, W), np.uint8); cv2.fillPoly(m, [toPix(P)], 1)
    for h in holes or []:
        cv2.fillPoly(m, [toPix(h)], 0)
    a0 = m.sum()
    k = int(round(d / res)); m2 = cv2.erode(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * k + 1, 2 * k + 1)))
    if m2.sum() < 0.45 * a0:
        return None
    cs, hier = cv2.findContours(m2, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
    if not cs:
        return None
    hier = hier[0]; outs = [i for i in range(len(cs)) if hier[i][3] < 0]
    oi = max(outs, key=lambda i: cv2.contourArea(cs[i]))
    back = lambda c: [round(float(v), 1) for p in c.reshape(-1, 2) for v in (X0 + p[0] * res, Z0 + p[1] * res)]
    oc = cv2.approxPolyDP(cs[oi], 1.6, True)
    if len(oc) < 3:
        return None
    NP = back(oc)
    if (parea(NP) > 0) != (parea(P) > 0):
        NP = back(oc[::-1])
    NH = []
    for i in range(len(cs)):
        if hier[i][3] == oi and cv2.contourArea(cs[i]) * res * res > 4:
            hc = cv2.approxPolyDP(cs[i], 1.6, True)
            if len(hc) >= 3:
                NH.append(back(hc))
    return NP, NH


def fix_buildings(D, hs):
    POI = {p[0]: p[1] for p in D['poi']}
    mir = D['mir']; mal = D['mal']; kl = POI.get('Benediktinský klášter', [-400, -330])
    st = {'keep_c': 0, 'keep_s': 0, 'mod': 0, 'inset': 0}; out = []
    for b in D['b']:
        t, rt, yb, yt, rh, wc, rc, ins, box, P, holes = b
        cx, cz = cent(P); A0 = abs(parea(P))
        centre = math.hypot(cx - mir[0], cz - mir[1]) < 250 or math.hypot(cx - mal[0], cz - mal[1]) < 90 or (t == 6 and math.hypot(cx - kl[0], cz - kl[1]) < 110)
        z19 = inrect(cx, cz)
        ys = hs(np.array(P[0::2]), np.array(P[1::2])); gm = float(ys.mean())
        hcur = yt - gm
        sid = t not in (6, 7) and A0 >= 650 and (rt == 0 or hcur >= 12.5)
        if centre:
            st['keep_c'] += 1; out.append(b); continue
        if sid:
            st['keep_s'] += 1; out.append(b); continue
        if not z19 and A0 < 4000:
            r = inset_poly(P, holes, 0.45)
            if r:
                P, holes = r; st['inset'] += 1
        A = abs(parea(P)); q = np.array(P, np.float32).reshape(-1, 2)
        (rcx, rcz), (rw, rh_), ang = cv2.minAreaRect(q); short = max(2.0, min(rw, rh_)); box = [round(float(v), 1) for c in cv2.boxPoints(((rcx, rcz), (rw, rh_), ang)) for v in c]
        hh = hsh(cx, cz); r = (hh % 1000) / 1000
        if t == 7:
            wall = 2.6 if A < 40 else 3.0 if A < 110 else 5.5 + 2.5 * r
            rt2, rh2 = (0, 0.0) if A >= 110 or rt == 0 else (2, float(np.clip(short * .3, 1.0, 2.0)))
        elif t == 6:
            wall = min(hcur, 9.5 + 2 * r); rt2 = rt; rh2 = float(np.clip(short * .3, 1.6, 4.5)) if rt else 0.0
        else:
            if A < 30:
                wall = 2.6; rh2 = 1.0
            elif A < 60:
                wall = 3.0; rh2 = float(np.clip(short * .38, 1.4, 2.6))
            elif A < 220:
                wall = 3.6 if r < .42 else 6.2; rh2 = float(np.clip(short * .38, 2.0, 4.2))
            elif A < 650:
                wall = 6.2 if r < .6 else 9.0; rh2 = float(np.clip(short * .34, 2.2, 4.8))
            else:
                wall = min(hcur, 12.0); rh2 = float(np.clip(short * .3, 2.2, 5.0))
            rt2 = rt if rt in (1, 2) else 2
        ins2 = float(np.clip(short * .45, .6, 4.2)) if rt2 == 2 else ins
        ys = hs(np.array(P[0::2]), np.array(P[1::2])); gm = float(ys.mean()); g0 = float(ys.min())
        out.append([t, rt2, round(min(yb, g0 - 1.5), 1), round(gm + wall, 1), round(rh2, 1), wc, rc, round(ins2, 2), box, P, holes])
        st['mod'] += 1
    D['b'] = out
    return st


# ---------------------------------------------------------------- silnice
def resample(P, step):
    P = np.asarray(P, float); d = np.hypot(*np.diff(P, axis=0).T); s = np.r_[0, np.cumsum(d)]; L = s[-1]
    if L < 1e-6:
        return P[:1].copy(), s[:1]
    n = max(1, int(math.ceil(L / step))); ss = np.linspace(0, L, n + 1)
    return np.c_[np.interp(ss, s, P[:, 0]), np.interp(ss, s, P[:, 1])], (s, ss)


def smooth1(v, k):
    v = np.asarray(v, float); n = len(v)
    if n < 3:
        return v
    o = np.empty(n)
    for i in range(n):
        a = max(0, i - k); b = min(n, i + k + 1); o[i] = v[a:b].mean()
    return o


def median1(v, k):
    v = np.asarray(v, float); n = len(v)
    return np.array([np.median(v[max(0, i - k):min(n, i + k + 1)]) for i in range(n)])


class Net:
    """Pomocná prostorová struktura nad osami silnic (hustě po 1 m)."""

    def __init__(s, R):
        pts = []; own = []
        for ri, r in enumerate(R):
            P = r['P']
            for i in range(len(P) - 1):
                a, b = P[i], P[i + 1]; n = max(1, int(math.ceil(np.hypot(*(b - a)) / 1.0)))
                for k in range(n):
                    pts.append(a + (b - a) * k / n); own.append((ri, i))
            pts.append(P[-1]); own.append((ri, len(P) - 2 if len(P) > 1 else 0))
        s.pts = np.array(pts); s.own = own; s.kd = cKDTree(s.pts); s.R = R

    def proj(s, ri, i, p):
        P = s.R[ri]['P']; best = None
        for j in (i - 1, i, i + 1):
            if j < 0 or j >= len(P) - 1:
                continue
            a, b = P[j], P[j + 1]; d = b - a; L2 = d @ d + 1e-12; t = float(np.clip((p - a) @ d / L2, 0, 1)); q = a + d * t; dd = float(np.hypot(*(q - p)))
            if best is None or dd < best[0]:
                best = (dd, j, t, q)
        if best is None:
            return (float(np.hypot(*(P[0] - p))), 0, 0.0, P[0])
        return best

    def near(s, p, r, skip=None):
        """nejbližší bod každé jiné silnice v okruhu r: {ri: (d, j, t, q)}"""
        out = {}
        for k in s.kd.query_ball_point(p, r):
            ri, i = s.own[k]
            if ri == skip:
                continue
            pr = s.proj(ri, i, p)
            if ri not in out or pr[0] < out[ri][0]:
                out[ri] = pr
        return out


def bmask(D):
    res = 0.5; m = np.zeros((int(2600 / res), int(3500 / res)), np.uint8)
    for b in D['b']:
        P = b[9]; q = np.round(np.c_[(np.array(P[0::2]) + 1750) / res, (np.array(P[1::2]) + 1300) / res]).astype(np.int32); cv2.fillPoly(m, [q], 1)
    def hit(x, z):
        i = int((x + 1750) / res); j = int((z + 1300) / res)
        return 0 <= i < m.shape[1] and 0 <= j < m.shape[0] and m[j, i] > 0
    return hit


def fix_roads(D, hs):
    R = []
    for r in D['roads']:
        A = np.array(r[3], float).reshape(-1, 3); P = A[:, :2]
        HW = np.array(r[5], float) if len(r) > 5 and r[5] and len(r[5]) == len(P) else np.full(len(P), r[0] / 2)
        SW = np.array(r[6], float) if len(r) > 6 and r[6] and len(r[6]) == len(P) else np.full(len(P), 2.0 if r[2] else 0.0)
        keep = np.r_[True, np.hypot(*np.diff(P, axis=0).T) > 0.05]
        P, HW, SW = P[keep], HW[keep], SW[keep]
        if len(P) < 2:
            continue
        R.append({'P': P, 'HW': HW, 'SW': SW, 'r': r})
    n0 = len(R)
    L = lambda r: float(np.hypot(*np.diff(r['P'], axis=0).T).sum())

    def conn(R):
        N = Net(R); C = []
        for ri, r in enumerate(R):
            c = []
            for e in (0, -1):
                p = r['P'][e]; nb = N.near(p, 9.0, ri); ok = any(pr[0] < r['HW'][e] * .5 + R[rj]['HW'][min(pr[1], len(R[rj]['HW']) - 1)] + .3 for rj, pr in nb.items())
                c.append(ok)
            C.append(c)
        return N, C
    # 1) úlomky: krátké izolované kusy a výběžky skeletonu z19
    N, C = conn(R); drop = set()
    for ri, r in enumerate(R):
        l = L(r); z19 = len(r['r']) > 4 and r['r'][4] == 2
        if not C[ri][0] and not C[ri][1] and l < 15:
            drop.add(ri)
        elif z19 and (C[ri][0] != C[ri][1]) and l < 10:
            drop.add(ri)
    R = [r for i, r in enumerate(R) if i not in drop]
    # 1b) zdvojené souběžné silnice (skeleton nakreslil stejnou ulici dvakrát): kratší pryč
    N = Net(R); dup = set()
    for ri, r in enumerate(R):
        P = r['P']; l = L(r)
        if l > 60:
            continue
        cnt = {}
        for p in P:
            for rj, pr in N.near(p, 2.0, ri).items():
                if pr[0] < 1.5:
                    cnt[rj] = cnt.get(rj, 0) + 1
        for rj, c in cnt.items():
            if c >= .8 * len(P) and (L(R[rj]) > l or (L(R[rj]) == l and rj < ri)) and rj not in dup:
                dup.add(ri); break
    ends = [(r['P'][0], r['P'][-1]) for r in R]
    for ri, r in enumerate(R):
        if ri in dup or L(r) > 40 or L(r) < 8:
            continue
        a, b = ends[ri]
        for rj in range(len(R)):
            if rj == ri or rj in dup:
                continue
            c, d = ends[rj]
            if ((np.hypot(*(a - c)) < 4 and np.hypot(*(b - d)) < 4) or (np.hypot(*(a - d)) < 4 and np.hypot(*(b - c)) < 4)) and L(r) > .6 * L(R[rj]) and np.hypot(R[rj]['P'][:, 0] - r['P'][len(r['P']) // 2][0], R[rj]['P'][:, 1] - r['P'][len(r['P']) // 2][1]).min() < 2.5 and (L(R[rj]) > L(r) or (abs(L(R[rj]) - L(r)) < 1e-6 and rj < ri)):
                dup.add(ri); break
    R = [r for i, r in enumerate(R) if i not in dup]; drop |= {('d', i) for i in dup}
    # 2) volné konce do 7 m od jiné silnice napojit (prodloužit osu až na osu sousední silnice)
    hit = bmask(D); N, C = conn(R); snapped = 0
    for ri, r in enumerate(R):
        for ei, e in enumerate((0, -1)):
            if C[ri][ei]:
                continue
            P = r['P']; p = P[e]; nb = N.near(p, 12.0, ri)
            if not nb:
                continue
            tan = P[e] - P[1 if e == 0 else -2]; tl = np.hypot(*tan)
            if tl < 1e-6:
                continue
            tan = tan / tl; best = None
            for rj, (d, j, t, q) in nb.items():
                v = q - p; vl = np.hypot(*v)
                if vl < 1e-6:
                    continue
                c = v @ tan / vl
                if (vl <= 7 and (c >= .3 or vl <= 2.5)) or (vl <= 12 and c >= .85):
                    if best is None or vl < best[0]:
                        best = (vl, q, v)
            if best is None:
                continue
            vl, q, v = best
            m = max(1, int(math.ceil(vl / 2))); ext = [p + v * k / m for k in range(1, m + 1)]
            if any(hit(x, z) for x, z in [p + v * k / 10 for k in range(1, 10)]):
                continue
            if e == 0:
                r['P'] = np.r_[np.array(ext[::-1]), P]; r['HW'] = np.r_[np.full(m, r['HW'][0]), r['HW']]; r['SW'] = np.r_[np.full(m, r['SW'][0]), r['SW']]
            else:
                r['P'] = np.r_[P, np.array(ext)]; r['HW'] = np.r_[r['HW'], np.full(m, r['HW'][-1])]; r['SW'] = np.r_[r['SW'], np.full(m, r['SW'][-1])]
            snapped += 1
    # 2b) silnice nesmí zajíždět na vyvýšené pěší plochy náměstí (obrubník): body blíž než pološířka + 0.8 m od plochy pryč
    QS = [q for q in (D.get('mirq'), D.get('malq')) if q]
    def sdist(x, z, Q):
        n = len(Q) // 2; ar = sum(Q[2 * i] * Q[2 * ((i + 1) % n) + 1] - Q[2 * ((i + 1) % n)] * Q[2 * i + 1] for i in range(n)); sg = 1 if ar > 0 else -1; dm = 1e9
        for i in range(n):
            ax, az, bx, bz = Q[2 * i], Q[2 * i + 1], Q[2 * ((i + 1) % n)], Q[2 * ((i + 1) % n) + 1]; L = math.hypot(bx - ax, bz - az)
            dm = min(dm, ((x - ax) * (-(bz - az)) + (z - az) * (bx - ax)) / L * sg)
        return dm   # > 0 uvnitř
    NR2 = []; cut = 0
    for r in R:
        P = r['P']; ok = np.array([all(sdist(x, z, Q) < -(r['HW'][i] + .8) for Q in QS) for i, (x, z) in enumerate(P)])
        if ok.all():
            NR2.append(r); continue
        cut += 1; i = 0
        while i < len(P):
            if not ok[i]:
                i += 1; continue
            j = i
            while j < len(P) and ok[j]:
                j += 1
            if j - i >= 3:
                NR2.append({'P': P[i:j], 'HW': r['HW'][i:j], 'SW': r['SW'][i:j], 'r': r['r']})
            i = j
    R = NR2
    # 3) rovnoměrně po 2 m, vyhlazené šířky; vozovka ani chodník nesmí zasahovat do domů (vzdálenost k nejbližší zdi)
    from scipy.ndimage import distance_transform_edt
    res = 0.5; bm = np.zeros((int(2600 / res), int(3500 / res)), np.uint8)
    for b in D['b']:
        P = b[9]; q = np.round(np.c_[(np.array(P[0::2]) + 1750) / res, (np.array(P[1::2]) + 1300) / res]).astype(np.int32); cv2.fillPoly(bm, [q], 1)
    EDT = distance_transform_edt(bm == 0).astype(np.float32) * res; del bm
    def clr(P):
        i = np.clip(((P[:, 0] + 1750) / res).astype(int), 0, EDT.shape[1] - 1); j = np.clip(((P[:, 1] + 1300) / res).astype(int), 0, EDT.shape[0] - 1)
        return EDT[j, i]
    nclamp = 0
    for r in R:
        P = r['P']; d = np.hypot(*np.diff(P, axis=0).T); s = np.r_[0, np.cumsum(d)]
        n = max(1, int(math.ceil(s[-1] / 2.0))); ss = np.linspace(0, s[-1], n + 1)
        r['P'] = np.c_[np.interp(ss, s, P[:, 0]), np.interp(ss, s, P[:, 1])]
        hw = np.interp(ss, s, r['HW']); sw = np.interp(ss, s, r['SW'])
        # vyrovnání osy: malé vlnky z mapy pryč (posun nejvýš 1.2 m, konce na místě)
        Q = r['P']
        if len(Q) > 6:
            S = Q.copy()
            for _ in range(2):
                S = np.c_[smooth1(S[:, 0], 5), smooth1(S[:, 1], 5)]; S[0] = Q[0]; S[-1] = Q[-1]
            mv = S - Q; ml = np.hypot(*mv.T); f = np.minimum(1, 1.2 / np.maximum(ml, 1e-9)); Qn = Q + mv * f[:, None]
            c0 = clr(Q); c1 = clr(Qn); bad = (c1 < c0) & (c1 < hw + sw + .6); Qn[bad] = Q[bad]
            Qn[0] = r['P'][0]; Qn[-1] = r['P'][-1]; r['P'] = Qn
        hw = smooth1(smooth1(median1(hw, 10), 8), 8); sw = smooth1(smooth1(median1(sw, 10), 8), 8)
        # osa příliš blízko zdi (< 2 m): odsunout od domu (směr největšího volna), posun vyhlazený podél silnice, nejvýš 1.5 m
        P0 = r['P']; P2 = P0.copy()
        for _ in range(4):
            c = clr(P2); need = np.maximum(0, 2.05 - c)
            if need.max() <= 0:
                break
            e = np.array([res, 0.0]); f_ = np.array([0.0, res])
            gx = clr(P2 + e) - clr(P2 - e); gz = clr(P2 + f_) - clr(P2 - f_); gl = np.hypot(gx, gz); ok = gl > 1e-6
            P2[ok] += (np.c_[gx, gz][ok] / gl[ok, None]) * need[ok, None] * .7
        dsp = P2 - P0
        if np.abs(dsp).max() > 0:
            dsp = np.c_[smooth1(dsp[:, 0], 3), smooth1(dsp[:, 1], 3)]; dl = np.hypot(*dsp.T); dsp *= np.minimum(1, 1.5 / np.maximum(dl, 1e-9))[:, None]; dsp[0] = 0; dsp[-1] = 0
            Pn = P0 + dsp; r['P'] = np.where((clr(Pn) >= clr(P0))[:, None], Pn, P0)
        cap = clr(r['P']) - .4; cap = np.minimum(cap, np.array([cap[max(0, i - 2):i + 3].min() for i in range(len(cap))])); capS = smooth1(cap, 2); capS = np.minimum(capS, cap)
        h2 = np.maximum(1.6, np.minimum(hw, capS)); s2 = np.maximum(0, np.minimum(sw, capS - h2)); s2[s2 < .3] = 0
        nclamp += int((h2 < hw - .05).sum() + (s2 < sw - .05).sum()); r['HW'] = h2; r['SW'] = s2
    return R, {'roads': n0, 'dropped': len(drop), 'snapped': snapped, 'cut_sq': cut, 'clamped': nclamp}


def profile(D, hs, R, F, GD=None):
    """Společný výškový profil silnic (R) a polňaček (F): blízko terénu, hladký podélně, stejné výšky tam, kde se plochy překrývají."""
    RV = D['river']; RVP = np.array(RV['p'], float).reshape(-1, 2); RVW = np.array(RV['hw'], float); RVL = np.array(RV['lv'], float); rkd = cKDTree(RVP)
    BR = D['bridges']
    items = [(r, 2401.0, False) for r in R] + [(f, 150.0, True) for f in F] + [(g, 600.0, True) for g in (GD or [])]
    off = []; N = 0
    for it in items:
        off.append(N); N += len(it[0]['P'])
    X = np.concatenate([it[0]['P'] for it in items]); T = hs(X[:, 0], X[:, 1]); wt = np.ones(N)
    dd, ii = rkd.query(X); near = (dd < RVW[ii] + 1.5) & (T < RVL[ii] + 0.6); wt[near] = 0
    for b in BR:
        ax, az, _, bx, bz, _, w = b[:7]; u = np.array([bx - ax, bz - az]); Lb = np.hypot(*u); u /= Lb; v = X - [ax, az]; tt = v @ u; nn = np.abs(v[:, 0] * -u[1] + v[:, 1] * u[0])
        wt[(tt > -3) & (tt < Lb + 3) & (nn < w / 2 + 1.5)] = 0
    rows = []; cols = []; vals = []; rhs = []; row = 0

    def eq(cs, vs, b):
        nonlocal row
        rows.extend([row] * len(cs)); cols.extend(cs); vals.extend(vs); rhs.append(b); row += 1
    for k in range(N):
        w = max(wt[k], 1e-3) ** .5; eq([k], [w], w * T[k])
    for it, o in zip(items, off):
        lam = it[1] ** .5; n = len(it[0]['P'])
        for i in range(1, n - 1):
            eq([o + i - 1, o + i, o + i + 1], [lam, -2 * lam, lam], 0.0)
    # křižovatky: bod silnice A ležící na ploše silnice B má výšku B v místě průmětu
    allR = [it[0] for it in items]; NetA = Net(allR); mu = 300.0 ** .5; nc = 0
    hwOf = lambda it, j: (it[0]['HW'][j] + (it[0]['SW'][j] if it[0]['SW'][j] > .3 else 0)) if not it[2] else (1.7 if it[0]['t'] == 'g' else 2.2 if it[0]['t'] == 'p' else 2.5)
    for ia, (it, o) in enumerate(zip(items, off)):
        P = it[0]['P']
        for i in range(len(P)):
            for ib, (d, j, t, q) in NetA.near(P[i], 9.0, ia).items():
                itb = items[ib]; hb = hwOf(itb, j) * (1 - t) + hwOf(itb, min(j + 1, len(itb[0]['P']) - 1)) * t
                if d < hb + .3:
                    ob = off[ib]; eq([o + i, ob + j, ob + j + 1], [mu, -mu * (1 - t), -mu * t], 0.0); nc += 1
    A = coo_matrix((vals, (rows, cols)), shape=(row, N)).tocsr(); b = np.array(rhs)
    h = spsolve((A.T @ A).tocsc(), A.T @ b)
    for it, o in zip(items, off):
        it[0]['Y'] = h[o:o + len(it[0]['P'])]
    dev = np.abs(h - T)[wt > 0]
    return {'nodes': N, 'junction_eq': nc, 'dev50': round(float(np.median(dev)), 2), 'dev99': round(float(np.percentile(dev, 99)), 2), 'devmax': round(float(dev.max()), 2)}


def run(D):
    hs = Grid(D)
    sb = fix_buildings(D, hs)
    R, sr = fix_roads(D, hs)
    F = []
    for f in D['farm']:
        A = np.array(f[1], float).reshape(-1, 3); P = A[:, :2]
        d = np.hypot(*np.diff(P, axis=0).T); s = np.r_[0, np.cumsum(d)]
        if s[-1] < 2:
            continue
        n = max(1, int(math.ceil(s[-1] / 3.0))); ss = np.linspace(0, s[-1], n + 1)
        F.append({'t': f[0], 'P': np.c_[np.interp(ss, s, P[:, 0]), np.interp(ss, s, P[:, 1])], 'HW': None, 'SW': None})
    GD = []
    for P0 in D.get('garden', []):
        P = np.array(P0, float).reshape(-1, 2); d = np.hypot(*np.diff(P, axis=0).T); s = np.r_[0, np.cumsum(d)]
        if len(P) < 2 or s[-1] < 1:
            continue
        n = max(1, int(math.ceil(s[-1] / 2.0))); ss = np.linspace(0, s[-1], n + 1)
        GD.append({'t': 'g', 'P': np.c_[np.interp(ss, s, P[:, 0]), np.interp(ss, s, P[:, 1])], 'HW': None, 'SW': None})
    sp = profile(D, hs, R, F, GD)
    D['garden'] = [[round(float(v), 1) for p in g['P'] for v in p] for g in GD]; D['gardenY'] = [[round(float(y), 2) for y in g['Y']] for g in GD]
    NR = []
    for r in R:
        o = r['r']; tri = [round(float(v), 2 if k % 3 == 2 else 1) for p, y in zip(r['P'], r['Y']) for k, v in enumerate((p[0], p[1], y))]
        NR.append([o[0], o[1], o[2], tri, o[4] if len(o) > 4 else 0, [round(float(v), 2) for v in r['HW']], [round(float(v), 2) for v in r['SW']]])
    D['roads'] = NR
    RV = D['river']; RVP = np.array(RV['p'], float).reshape(-1, 2); RVW = np.array(RV['hw'], float); RVL = np.array(RV['lv'], float); rkd = cKDTree(RVP); BR = []
    for r in R:
        P = r['P']; Y = r['Y']; n = len(P); dd, ii = rkd.query(P); wet = dd < RVW[ii] + .3; i = 0
        while i < n:
            if not wet[i]:
                i += 1; continue
            j = i
            while j < n and wet[j]:
                j += 1
            a = max(0, i - 1); b = min(n - 1, j)
            if b > a and np.hypot(*(P[b] - P[a])) >= 2:
                w = 2 * float(r['HW'][a:b + 1].max()) + .6
                BR.append([round(float(P[a][0]), 1), round(float(P[a][1]), 1), round(float(Y[a]), 2), round(float(P[b][0]), 1), round(float(P[b][1]), 1), round(float(Y[b]), 2), round(w, 1), int(bool(r['r'][1])), round(float(RVL[ii[i:j]].mean()), 2)])
            i = j
    keep = []
    for b in sorted(BR, key=lambda b: -b[6]):
        if any(min(math.hypot(b[0] - k[0], b[1] - k[1]) + math.hypot(b[3] - k[3], b[4] - k[4]), math.hypot(b[0] - k[3], b[1] - k[4]) + math.hypot(b[3] - k[0], b[4] - k[1])) < 9 for k in keep):
            continue
        keep.append(b)
    BR = keep
    nb0 = len(D['bridges']); D['bridges'] = BR
    D['farm'] = [[f['t'], [round(float(v), 2 if k % 3 == 2 else 1) for p, y in zip(f['P'], f['Y']) for k, v in enumerate((p[0], p[1], y))]] for f in F]
    D['rprof'] = 1
    return {'b': sb, 'r': sr, 'p': sp, 'bridges': [nb0, len(BR)]}


if __name__ == '__main__':
    src = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/bro2/broumov_base.json'
    dst = sys.argv[2] if len(sys.argv) > 2 else '/home/claude/hof-one/maps/broumov.json'
    D = json.load(open(src)); st = run(D); print(json.dumps(st))
    json.dump(D, open(dst, 'w'), separators=(',', ':'))
