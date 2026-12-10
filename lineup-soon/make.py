# Generates the coming-soon silhouettes (480 x 600, black on creme) into site-code/lineup-soon/.
import math, sys, os
OUT = sys.argv[1]
INK, BG = '#0C0C0C', '#F4EAE1'

TORSO = ('<path d="M-20 620L-20 520C10 470 70 445 130 432C170 423 188 410 192 380L192 250L288 250L288 380'
         'C292 410 310 423 350 432C410 445 470 470 500 520L500 620Z"/>')
FRONT = ('<path d="M240 70C300 70 338 115 338 190C338 250 328 290 300 322C282 342 262 354 240 354C218 354 198 342 180 322'
         'C152 290 142 250 142 190C142 115 180 70 240 70Z"/><ellipse cx="141" cy="232" rx="14" ry="28"/><ellipse cx="339" cy="232" rx="14" ry="28"/>')
# profile facing right: skull, face (brow, nose, lips, chin), neck leaning forward
SIDE = ('<ellipse cx="228" cy="185" rx="98" ry="112"/>'
        '<path d="M300 120C330 140 334 170 334 190L352 236C352 244 344 246 336 248C340 256 340 268 332 276'
        'C334 300 324 318 300 326C270 336 240 330 220 300Z"/>')

def curls():
    s = '<ellipse cx="240" cy="150" rx="122" ry="100"/>'
    for i in range(16):
        a = math.radians(160 + i * 220 / 15)
        x, y = 240 + 126 * math.cos(a), 155 + 108 * math.sin(a)
        s += f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{36 + (i % 3) * 6}"/>'
    return s

# name: (head, facing left?, tilt, hair)
FIGURES = {
  'curls':      (FRONT, False, -4, curls()),
  'bob':        (SIDE, True, 3, '<ellipse cx="222" cy="172" rx="108" ry="112"/><path d="M118 180L112 318C150 332 200 332 238 318L240 200Z"/>'),
  'cap':        (SIDE, False, -3, '<ellipse cx="228" cy="150" rx="102" ry="82"/><path d="M300 146C352 136 402 148 414 168C382 180 340 182 296 184Z"/>'),
  'headphones': (FRONT, False, 3, '<ellipse cx="240" cy="185" rx="100" ry="100"/><path d="M128 232C116 -26 364 -26 352 232" fill="none" stroke="' + INK + '" stroke-width="18"/>'
                                  '<rect x="108" y="195" width="50" height="96" rx="22"/><rect x="322" y="195" width="50" height="96" rx="22"/>'),
  'quiff':      (SIDE, True, -2, '<ellipse cx="220" cy="170" rx="100" ry="104"/><path d="M230 90C260 40 350 36 376 72C392 96 372 124 336 128C310 132 300 140 296 160L250 160Z"/>'),
  'ponytail':   (SIDE, False, 4, '<ellipse cx="222" cy="176" rx="102" ry="110"/><path d="M150 120C90 120 60 180 70 250C78 310 60 360 40 400C100 380 120 320 120 270C120 220 140 170 170 140Z"/>'),
  'bucket':     (SIDE, True, 2, '<path d="M140 150L156 78C190 58 280 58 312 78L330 150Z"/><path d="M92 188C120 130 352 130 380 188C350 172 122 172 92 188Z"/>'),
  'space-buns': (FRONT, False, -3, '<ellipse cx="240" cy="178" rx="100" ry="110"/><circle cx="160" cy="84" r="44"/><circle cx="320" cy="84" r="44"/>'),
  'long':       (SIDE, False, -4, '<ellipse cx="222" cy="176" rx="104" ry="112"/><path d="M128 160C100 260 110 360 90 470C150 482 210 470 240 440L250 220Z"/>'),
  'beanie':     (SIDE, True, 4, '<ellipse cx="220" cy="148" rx="108" ry="92"/><rect x="112" y="146" width="220" height="40" rx="14"/><circle cx="138" cy="96" r="42"/>'),
}

os.makedirs(OUT, exist_ok=True)
for i, (name, (head, left, tilt, hair)) in enumerate(FIGURES.items(), 1):
    flip = ' transform="translate(480 0) scale(-1 1)"' if left else ''
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 600"><rect width="480" height="600" fill="{BG}"/>'
           f'<g fill="{INK}">{TORSO}<g{flip}><g transform="rotate({tilt} 240 330)">{head}{hair}</g></g></g></svg>\n')
    open(os.path.join(OUT, f'{i:02d}.svg'), 'w').write(svg)
    print(f'{i:02d}.svg', name, len(svg))
