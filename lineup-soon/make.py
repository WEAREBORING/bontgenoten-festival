# Traces the coming-soon silhouettes (480 x 600 cards, black on creme) from sheets of black figures on a light background
# (generated in Figma, file Up7Soh8HOGa2c1eVe38aRd, nodes 648:156 and 648:157). Needs ffmpeg; no other dependencies.
# Usage: python3 make.py OUT_DIR sheet1.png sheet2.png ...  -> OUT_DIR/01.svg, 02.svg, ... (figures left to right, sheet by sheet)
import subprocess, sys, os

INK, BG = '#0C0C0C', '#F4EAE1'
W, H, TOP = 480, 600, 0.11      # card size; space above the head as a share of the card
UP, BLUR, ISO, EPS, MIN_AREA = 3, 1.6, 128, 0.9, 90  # upscale, blur (px, smooths jaggies), threshold, simplify tolerance (px), smallest loop

def gray(path, vf=''):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-vf', (vf + ',' if vf else '') + 'format=gray', '-f', 'image2pipe',
                          '-vcodec', 'pgm', '-'], capture_output=True, check=True).stdout
    parts = raw.split(b'\n', 3)                    # P5 / width height / 255 / data
    w, h = map(int, parts[1].split())
    return w, h, parts[3]

def figures(path):
    w, h, px = gray(path)
    ink_col = [sum(px[y * w + x] < ISO for y in range(h)) > 6 for x in range(w)]   # a few stray hairs do not join two figures
    spans, start = [], None
    for x, on in enumerate(ink_col + [False]):
        if on and start is None: start = x
        if not on and start is not None:
            if x - start > 40: spans.append((start, x))   # ignore specks
            start = None
    out = []
    for x0, x1 in spans:
        rows = [y for y in range(h) if any(px[y * w + x] < ISO for x in range(x0, x1))]
        out.append((x0, rows[0], x1, rows[-1] + 1))
    return out

def trace(w, h, px):
    # marching squares on a padded grid, edge points interpolated at the threshold; returns closed loops
    val = lambda x, y: 255 if x < 0 or y < 0 or x >= w or y >= h else px[y * w + x]
    nbr = {}
    def pt(a, b):  # point on the edge between grid points a and b
        va, vb = val(*a), val(*b)
        t = (ISO - va) / (vb - va)
        return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t), (min(a, b), max(a, b))
    pts = {}
    def link(e1, e2):
        for p, k in (e1, e2): pts[k] = p
        nbr.setdefault(e1[1], []).append(e2[1]); nbr.setdefault(e2[1], []).append(e1[1])
    for y in range(-1, h):
        for x in range(-1, w):
            tl, tr, br, bl = (x, y), (x + 1, y), (x + 1, y + 1), (x, y + 1)
            c = [val(*q) < ISO for q in (tl, tr, br, bl)]
            if all(c) or not any(c): continue
            T, R, B, L = (tl, tr), (tr, br), (bl, br), (tl, bl)
            edges = [e for e, (p, q) in zip((T, R, B, L), ((0, 1), (1, 2), (3, 2), (0, 3))) if c[p] != c[q]]
            if len(edges) == 2: link(pt(*edges[0]), pt(*edges[1]))
            else:  # saddle: keep ink diagonal joined
                if c[0]: link(pt(*T), pt(*R)); link(pt(*B), pt(*L))
                else: link(pt(*T), pt(*L)); link(pt(*B), pt(*R))
    loops, seen = [], set()
    for k0 in nbr:
        if k0 in seen: continue
        loop, prev, k = [], None, k0
        while k not in seen:
            seen.add(k); loop.append(pts[k])
            nxt = [n for n in nbr[k] if n != prev and n not in seen]
            if not nxt: break
            prev, k = k, nxt[0]
        if len(loop) > 2: loops.append(loop)
    return loops

def rdp(p, eps):
    if len(p) < 3: return p
    (x0, y0), (x1, y1) = p[0], p[-1]
    dx, dy = x1 - x0, y1 - y0; n = (dx * dx + dy * dy) ** 0.5 or 1
    i, d = max(((i, abs(dy * (x - x0) - dx * (y - y0)) / n) for i, (x, y) in enumerate(p)), key=lambda t: t[1])
    return rdp(p[:i + 1], eps)[:-1] + rdp(p[i:], eps) if d > eps else [p[0], p[-1]]

def curve(p):
    # closed Catmull-Rom spline through the points, written as cubic Beziers: smooth edges instead of straight steps
    n, f = len(p), lambda v: f'{v:.1f}'
    out = f'M{f(p[0][0])} {f(p[0][1])}'
    for i in range(n):
        a, b, c, e = p[i - 1], p[i], p[(i + 1) % n], p[(i + 2) % n]
        out += (f'C{f(b[0] + (c[0] - a[0]) / 6)} {f(b[1] + (c[1] - a[1]) / 6)} '
                f'{f(c[0] - (e[0] - b[0]) / 6)} {f(c[1] - (e[1] - b[1]) / 6)} {f(c[0])} {f(c[1])}')
    return out + 'Z'

def area(p): return abs(sum(p[i][0] * p[i - 1][1] - p[i - 1][0] * p[i][1] for i in range(len(p)))) / 2

def svg(path, box):
    x0, y0, x1, y1 = box
    w, h, px = gray(path, f'crop={x1 - x0}:{y1 - y0}:{x0}:{y0},scale=iw*{UP}:ih*{UP}:flags=lanczos,gblur=sigma={BLUR}')
    s = min(H * (1 - TOP) / h, W * 0.96 / w)      # head at TOP (or narrower if the figure is wide), the chest cut on the bottom edge
    ox, oy = (W - w * s) / 2, H - h * s
    d = []
    for loop in trace(w, h, px):
        loop = loop[::3] if len(loop) > 60 else loop   # thin the dense marching-squares points before simplifying
        i = max(range(len(loop)), key=lambda j: (loop[j][0] - loop[0][0]) ** 2 + (loop[j][1] - loop[0][1]) ** 2)
        q = rdp(loop[:i + 1], EPS)[:-1] + rdp(loop[i:] + [loop[0]], EPS)[:-1]   # split at the far point: a closed loop has no chord
        if len(q) < 3 or area(q) < MIN_AREA: continue
        d.append(curve([(ox + x * s, oy + y * s) for x, y in q]))
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}"><rect width="{W}" height="{H}" fill="{BG}"/>'
            f'<path fill="{INK}" fill-rule="evenodd" d="{"".join(d)}"/></svg>\n')

if __name__ == '__main__':
    out, n = sys.argv[1], 0
    for sheet in sys.argv[2:]:
        for box in figures(sheet):
            n += 1
            data = svg(sheet, box)
            open(os.path.join(out, f'{n:02d}.svg'), 'w').write(data)
            print(f'{n:02d}.svg', box, len(data), 'bytes')
