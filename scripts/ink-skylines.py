#!/usr/bin/env python3
"""
Trace the skyline of each photograph: the first real edge met coming down from the sky,
found as the cheapest path across the columns (dynamic programming), then thinned with
Douglas-Peucker. Run by hand when a photograph is added or changed, then look at the result:

  python3 scripts/ink-skylines.py        (needs numpy and Pillow)

Writes components/ink/skylines.module.css (the cut) and content/hiking-skylines.json (the line).

`box` is a hint for hard columns (cloud, snow against cloud): (x0, x1, y0, y1) as fractions.
`even` smooths a range of columns, `ruled` draws a straight line where the ridge is lost in cloud.
"""
import json, os
import numpy as np
from PIL import Image, ImageFilter
REPO = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
ROOT = os.path.join(REPO, 'public')
JOBS = {
  'alta-via-last-light': ('/hiking/reels/alta-via-last-light-1536.webp', dict(thr=.09, y1=.4, box=[(0, .03, 0, .1), (.03, .042, .05, .16), (.042, .064, .1, .18), (.064, .13, .115, .24), (.13, .2, .215, .31), (.2, .27, .235, .33), (.27, .47, .235, .36), (.47, .66, .272, .36), (.66, .84, .28, .37), (.84, 1, .25, .36)])),
  'larapinta-red-ridge-dawn': ('/hiking/reels/larapinta-red-ridge-dawn-1536.webp', dict(y0=.36)),
  'overland-ronny-creek': ('/hiking/photos/overland-ronny-creek-1200.webp', dict(y1=.6, thr=.12, y0=.2, even=[(0, .33, 13), (.494, .5485, 13), (.65, 1, 9)], ruled=[((.4944, .343), (.509, .3204))], box=[(.33, .3595, .34, .4), (.471, .5, .3, .4)])),
  'haute-route-louvie': ('/hiking/photos/haute-route-louvie-1200.webp', dict(y1=.52, thr=.08, box=[(.28, .5, .39, .5), (.5, .56, .34, .5)])),
}
CONTOUR = {
  # dark curls on bright cloud need a much stricter threshold than the blue rucksack
  'overland-ronny-creek': dict(x0=.347, x1=.494, y0=.2, y1=.47, sky=lambda r, g, b, lum, x: np.where(x >= .41, b >= 84, (b >= 178) | ((lum >= 108) & (r >= 88)))),
  'alta-via-last-light': dict(x0=0, x1=.2275, y0=0, y1=.36, T=.46, sky=lambda r, g, b, lum, x: lum > np.where(x < .08, 150, 138)),
  'haute-route-louvie': dict(x0=.246, x1=.505, y0=.3, y1=.5, T=.5, sky=lambda r, g, b, lum, x: (b - r > 62) & (b > 232)),
}
def trace(path, W=1536, lam=.02, step=40, y0=.006, y1=.8, thr=.055, box=(), even=(), ruled=()):
    im = Image.open(path).convert('RGB'); H = round(im.size[1] * W / im.size[0])
    if im.size != (W, H): im = im.resize((W, H), Image.LANCZOS)
    a = np.asarray(im.filter(ImageFilter.GaussianBlur(.9))).astype(float) / 255
    k, ys = 5, np.arange(H); c = np.cumsum(np.concatenate([np.zeros((1, W, 3)), a]), 0)
    u, d = np.maximum(0, ys - k), np.minimum(H, ys + k)
    up = (c[ys] - c[u]) / np.maximum(1, ys - u)[:, None, None]; dn = (c[d] - c[ys]) / np.maximum(1, d - ys)[:, None, None]
    e = np.sqrt(((up - dn) ** 2).sum(2)); e[:k + 2] = 0
    e *= 1 + .6 * np.clip((up.mean(2) - dn.mean(2)) * 6, -.8, 1)          # bright above, dark below
    over = np.cumsum(np.clip(e - thr, 0, None), 0); over = np.vstack([np.zeros((6, W)), over[:-6]])
    cost = over * .9 - np.clip(e, 0, .45) * 3.2                              # an edge here, no edge above
    cost[:int(H * y0)] += 80; cost[int(H * y1):] += 80
    for a0, a1, b0, b1 in box: cost[:int(b0 * H), int(a0 * W):int(a1 * W)] += 80; cost[int(b1 * H):, int(a0 * W):int(a1 * W)] += 80
    D, B = cost[:, 0].copy(), np.zeros((H, W), np.int16)
    for x in range(1, W):
        best, bi = np.full(H, 1e9), np.zeros(H, np.int16)
        for s in range(-step, step + 1):
            sh = np.full(H, 1e9)
            if s > 0: sh[s:] = D[:H - s]
            elif s < 0: sh[:s] = D[-s:]
            else: sh = D
            v = sh + lam * abs(s); m = v < best; best[m] = v[m]; bi[m] = -s
        D = best + cost[:, x]; B[:, x] = bi
    y = int(np.argmin(D)); p = [y]
    for x in range(W - 1, 0, -1): y += int(B[y, x]); p.append(y)
    p = np.array(p[::-1], float)
    # The path moves in whole pixels and prefers level runs. Settle each column on the edge itself, then ease out
    # the steps, but leave real jumps (a tree, a rucksack, a sign) alone.
    q = p.copy()
    for x in range(W):
        a0, a1 = max(0, int(p[x]) - 4), min(H, int(p[x]) + 5); w = np.clip(e[a0:a1, x], 0, None) ** 3
        if w.sum() > 0: q[x] = (np.arange(a0, a1) * w).sum() / w.sum()
    for a0, a1, n in even:                                                    # snow against cloud: running median
        i, j = int(a0 * W), int(a1 * W); r = np.pad(q[i:j], n // 2, mode='edge'); q[i:j] = [np.median(r[k:k + n]) for k in range(j - i)]
    g = np.exp(-np.arange(-4, 5) ** 2 / (2 * 1.6 ** 2)); g /= g.sum()
    sm = np.convolve(np.pad(q, 4, mode='edge'), g, 'valid'); return W, H, np.where(np.abs(sm - q) < 2.2, sm, q)
def contour(path, x0, x1, y0, y1, sky, up=4, T=.42):
    """
    Where a skyline is not enough (Ben in front of the sky, snow peaks against blue) the outline is a real contour
    (marching squares) round everything that is not sky, found by flooding down from the top of the box.
    sky(r, g, b, luminance, x) says which pixels may be sky.
    """
    im = Image.open(path).convert('RGB'); w, h = im.size
    bx = [int(x0 * w), int(y0 * h), int(x1 * w), int(y1 * h)]; c = im.crop(bx); cw, ch = c.size
    a = np.asarray(c.resize((cw * up, ch * up), Image.LANCZOS)).astype(float); r, b = a[..., 0], a[..., 2]; lum = a @ [.299, .587, .114]
    sky = sky(r, a[..., 1], b, lum, np.broadcast_to((bx[0] + np.arange(cw * up) / up) / w, r.shape))
    fill = np.zeros_like(sky); fill[0] = sky[0]
    while True:                                                              # flood from the top edge
        g = fill.copy(); g[1:] |= fill[:-1]; g[:-1] |= fill[1:]; g[:, 1:] |= fill[:, :-1]; g[:, :-1] |= fill[:, 1:]; g &= sky
        if (g == fill).all(): break
        fill = g
    f = np.asarray(Image.fromarray((fill * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(up * .75))).astype(float) / 255
    H, W = f.shape; seg = {}
    def cut(p, q): t = (T - f[p[1], p[0]]) / (f[q[1], q[0]] - f[p[1], p[0]]); return (round(p[0] + (q[0] - p[0]) * t, 3), round(p[1] + (q[1] - p[1]) * t, 3))
    for y in range(H - 1):
        row = f[y:y + 2] >= T
        for x in np.nonzero((row[0, :-1] != row[0, 1:]) | (row[1, :-1] != row[1, 1:]) | (row[0, :-1] != row[1, :-1]))[0]:
            q = [(x, y), (x + 1, y), (x + 1, y + 1), (x, y + 1)]; v = [f[j, i] >= T for i, j in q]
            e = [cut(q[i], q[(i + 1) % 4]) for i in range(4) if v[i] != v[(i + 1) % 4]]
            for i in range(0, len(e) - 1, 2): seg.setdefault(e[i], []).append(e[i + 1]); seg.setdefault(e[i + 1], []).append(e[i])
    left = [k for k in seg if k[0] <= .001]; roof = [k for k in seg if k[1] <= .001]      # it comes in by the left side, or by the top where rock fills the corner
    start = min(left, key=lambda k: k[1]) if left else min(roof); path_, seen, cur = [] if left else [(0, 0)], set(), start
    while cur is not None:
        path_.append(cur); seen.add(cur); cur = next((n for n in seg[cur] if n not in seen), None)
    return [((bx[0] + (px + .5) / up) / w * 1535, (bx[1] + (py + .5) / up) / w * 1536) for px, py in path_]
def thin(P, tol):
    P = np.array(P, float); n = len(P); keep = np.zeros(n, bool); keep[[0, -1]] = True; st = [(0, n - 1)]
    while st:
        i, j = st.pop()
        if j <= i + 1: continue
        d = P[j] - P[i]; q = P[i + 1:j] - P[i]; dist = np.abs(q[:, 0] * d[1] - q[:, 1] * d[0]) / (np.hypot(*d) or 1); k = int(dist.argmax())
        if dist[k] > tol: k += i + 1; keep[k] = True; st += [(i, k), (k, j)]
    return P[keep]
out, css = {}, ['/* Generated by scripts/ink-skylines.py. The sky of each photograph is cut away along its own skyline. */']
for name, (src, opt) in JOBS.items():
    W, H, y = trace(ROOT + src, **opt)
    for (a0, b0), (a1, b1) in opt.get('ruled', ()):                           # a slope lost in cloud, drawn by eye
        i, j = int(a0 * W), int(a1 * W); y[i:j] = np.linspace(b0 * H, b1 * H, j - i)
    edge = [(x, v + 1.7) for x, v in enumerate(y)]                            # 1.7 px into the land: no sky fringe
    if name in CONTOUR:
        o = contour(ROOT + src, **CONTOUR[name])
        if o[0][0] < 2 and o[0][1] < 2: o = [(0, 66), (5, 47), (9, 44), (13, 25), (19, 19), (24, 6)] + [p for p in o if p[0] > 27]   # rock runs out of the frame: trim the corner, or the photograph's own top edge shows
        edge = [p for p in edge if p[0] < o[0][0]] + o + [p for p in edge if p[0] > o[-1][0]]
    P = thin(edge, .55)
    pts = [[round(float(a) / (W - 1) * 100, 2), round(float(b) / H * 100, 2)] for a, b in P]
    out[name] = {'w': W, 'h': H, 'line': pts}
    css.append('.cut-%s{clip-path:polygon(%s,100%% 100%%,0 100%%)}' % (name, ','.join('%g%% %g%%' % (a, b) for a, b in pts)))
    line = thin(edge, 2.2); out[name]['rough'] = [[round(float(a) / (W - 1), 4), round(float(b) / W, 4)] for a, b in line]   # the same skyline for the drawn index, in units of the width
    print(name, len(pts), 'points', len(line), 'rough')
with open(os.path.join(REPO, 'content/hiking-skylines.json'), 'w') as f:
    f.write('{\n' + ',\n'.join('%s:%s' % (json.dumps(k), json.dumps(v['rough'], separators=(',', ':'))) for k, v in out.items()) + '\n}\n')
with open(os.path.join(REPO, 'components/ink/skylines.module.css'), 'w') as f:
    f.write('\n'.join(css) + '\n')
