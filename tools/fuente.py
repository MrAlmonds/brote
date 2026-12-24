"""Dibuja la letra de rótulo de NOSO y la guarda en src/assets/fuente/noso.woff2.

Es una letra original, hecha por código como el resto del arte: cada signo es un esqueleto de rectas y arcos al que se le
da grosor. El carácter es el de un rótulo técnico: cortes rectos, vértices en ángulo y curvas algo cuadradas, sin puntas
redondas ni aire de letra a mano. Se usa en títulos, cifras y rótulos; el texto corrido sigue con la letra del sistema.

Uso: pip install fonttools brotli shapely && python3 tools/fuente.py
"""

import json
import math
import sys
import unicodedata
from pathlib import Path

from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from shapely import affinity
from shapely.geometry import LineString, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'src/assets/fuente/noso.woff2'

W = 118  # grosor del trazo
R = W / 2
XH, CH, AH, DH = 520, 710, 740, -190  # altura de la x, de las mayúsculas, de las astas y de los descendentes
B, X, C, D = R, XH - R, CH - R, DH + R  # las mismas alturas, medidas en el eje del trazo
SQ = 2.5  # exponente de la superelipse: 2 es un círculo


def arc(cx, cy, rx, ry, a0, a1, n=40):
    pts = []
    for i in range(n + 1):
        a = math.radians(a0 + (a1 - a0) * i / n)
        c, s = math.cos(a), math.sin(a)
        pts.append(
            (cx + rx * math.copysign(abs(c) ** (2 / SQ), c), cy + ry * math.copysign(abs(s) ** (2 / SQ), s))
        )
    return pts


def clean(pts):
    """Sin puntos casi repetidos (donde una recta se une a un arco): el vértice en ángulo haría un pico."""
    out = [pts[0]]
    for p in pts[1:]:
        if math.dist(p, out[-1]) > 1.5:
            out.append(p)
    return out


def ink(*parts, w=W):
    """Une trazos de corte recto (listas de puntos) y piezas ya hechas."""
    return unary_union(
        [
            p if hasattr(p, 'geom_type')
            else LineString(clean(p)).buffer(w / 2, cap_style='flat', join_style='mitre', mitre_limit=12)
            for p in parts
        ]
    )


def ring(cx, cy, rx, ry, w=W):
    """Anillo cerrado: por fuera menos por dentro, sin costura."""
    outer, inner = arc(cx, cy, rx + w / 2, ry + w / 2, 0, 360, 96), arc(cx, cy, rx - w / 2, ry - w / 2, 0, 360, 96)
    return Polygon(outer, [inner]).buffer(0)


def diag(lo, hi, *lines, w=W):
    """Diagonales: se alargan por las puntas y se cortan a ras de la línea, como en un rótulo recortado."""
    out = []
    for pts in lines:
        (ax, ay), (bx_, by) = pts[0], pts[1]
        (cx, cy), (dx, dy) = pts[-2], pts[-1]
        a, d = math.hypot(bx_ - ax, by - ay), math.hypot(dx - cx, dy - cy)
        first = (ax - (bx_ - ax) / a * 160, ay - (by - ay) / a * 160)
        last = (dx + (dx - cx) / d * 160, dy + (dy - cy) / d * 160)
        out.append([first, *pts[1:-1], last])
    return ink(*out, w=w).intersection(box(-999, lo, 2999, hi))


def dot(x, y, r=R * 1.12):
    return box(x - r, y - r, x + r, y + r)


def ess(cx, top, bot, rx, a=24):
    """Las dos curvas de la s: la de arriba abre a la derecha y la de abajo, a la izquierda."""
    r = (top - bot) / 4
    return arc(cx, top - r, rx * 0.95, r, a, 270) + arc(cx, bot + r, rx, r, 90, -180 + a)[1:]


# Cada signo: (dibujo, margen izquierdo, margen derecho). Recto 58, redondo 38, diagonal 12.
S, O, V = 58, 38, 12
G = {}


def put(ch, shape, left=S, right=S):
    G[ch] = (shape, left, right)


# ── Minúsculas ──
xm, xr, bx = XH / 2, XH / 2 - R, 146
stem = lambda x, a, b: [(x, a), (x, b)]
arch = lambda x, w: arc(x + w / 2, X - xr * 0.9, w / 2, xr * 0.9, 180, 0) + [(x + w, 0)]
bowl = ring(bx, xm, bx, xr)
put('o', ring(154, xm, 154, xr), O, O)
put('a', ink([(262, 0), (262, X - 140)] + arc(134, X - 140, 128, 140, 0, 152),
             [(262, 290), (116, 290)] + arc(116, (290 + B) / 2, 116, (290 - B) / 2, 90, 270)
             + arc(116, (290 + B) / 2, 146, (290 - B) / 2, 270, 350)), O - 4, S)
put('b', ink(bowl, stem(0, 0, AH)), S, O)
put('d', ink(bowl, stem(2 * bx, 0, AH)), O, S)
put('p', ink(bowl, stem(0, DH, XH)), S, O)
put('q', ink(bowl, stem(2 * bx, DH, XH)), O, S)
put('g', ink(bowl, [(2 * bx, XH), (2 * bx, D + 112)] + arc(bx, D + 112, bx, 112, 0, -148)), O, S)
put('c', ink(arc(150, xm, 150, xr, 36, 324)), O, 22)
put('e', ink([(10, xm), (304, xm)], arc(150, xm, 150, xr, -4, 318)), O, 30)
put('n', ink(stem(0, 0, XH), arch(0, 262)))
put('h', ink(stem(0, 0, AH), arch(0, 262)))
put('m', ink(stem(0, 0, XH), arch(0, 222), arch(222, 222)))
put('u', affinity.rotate(ink(stem(0, 0, XH), arch(0, 262)), 180, origin=(131, xm)))
put('r', ink(stem(0, 0, XH), arc(150, X - 160, 150, 160, 180, 82)), S, 8)
put('i', ink(stem(0, 0, XH), dot(0, 674)))
put('ı', ink(stem(0, 0, XH)))
put('j', ink([(110, XH), (110, D + 104)] + arc(0, D + 104, 110, 104, 0, -90), dot(110, 674)), -10, S)
put('l', ink([(0, AH), (0, B + 110)] + arc(96, B + 110, 96, 110, 180, 270)), S, 14)
put('t', ink([(0, 672), (0, B + 116)] + arc(112, B + 116, 112, 116, 180, 270) + [(140, B)], [(-104, X), (146, X)]), 14, 18)
put('f', ink([(0, 0), (0, AH - R - 116)] + arc(112, AH - R - 116, 112, 116, 180, 90) + [(142, AH - R)],
             [(-100, X), (140, X)]), 14, 4)
put('k', ink(stem(0, 0, AH), diag(0, XH, [(258, X), (28, 206)]).intersection(box(0, 0, 999, XH)),
             diag(0, XH, [(110, 290), (274, B)]).intersection(box(0, 0, 999, 330))), S, V)
put('s', ink(ess(130, X, B, 130)), 30, 30)
put('v', diag(0, XH, [(0, X), (146, B - 40), (292, X)]), V, V)
put('w', diag(0, XH, [(0, X), (118, B - 40), (236, X + 40), (354, B - 40), (472, X)]), V, V)
put('x', diag(0, XH, [(0, X), (272, B)], [(272, X), (0, B)]), V, V)
put('y', ink(diag(0, XH, [(0, X), (146, B - 40), (292, X)]), diag(DH, XH, [(292, X), (82, D)])), V, V)
put('z', ink([(-R + 4, X), (258 + 4, X)], [(-R, B), (268, B)],
             diag(0, XH, [(232, X), (-18, B)]).intersection(box(-R, 0, 262, XH))), 28, 28)

# ── Mayúsculas ──
cm, cr = CH / 2, CH / 2 - R
put('A', ink(diag(0, CH, [(0, B), (206, C + 40), (412, B)]), [(90, 212), (322, 212)]), V, V)
hb = (C - B) / 4
put('B', ink([(0, C), (156, C)] + arc(156, C - hb, 128, hb, 90, -90) + [(0, cm)],
             [(0, cm), (176, cm)] + arc(176, B + hb, 148, hb, 90, -90) + [(0, B)], stem(0, 0, CH)), S, O)
put('C', ink(arc(214, cm, 214, cr, 38, 322)), O, 22)
put('D', ink([(0, C), (130, C)] + arc(130, cm, 232, cr, 90, -90) + [(0, B)], stem(0, 0, CH)), S, O)
put('E', ink(stem(0, 0, CH), [(0, C), (322, C)], [(0, B), (322, B)], [(0, cm), (288, cm)]), S, 28)
put('F', ink(stem(0, 0, CH), [(0, C), (318, C)], [(0, cm - 14), (276, cm - 14)]), S, 18)
put('G', ink(arc(214, cm, 214, cr, 40, 360 - 8), [(262, cm - 20), (428 + R, cm - 20)]), O, S - 14)
put('H', ink(stem(0, 0, CH), stem(350, 0, CH), [(0, cm), (350, cm)]))
put('I', ink(stem(0, 0, CH)))
put('J', ink([(216, CH), (216, B + 150)] + arc(108, B + 150, 108, 150, 0, -160)), 18, S)
put('K', ink(stem(0, 0, CH), diag(0, CH, [(320, C), (20, 270)]).intersection(box(0, 0, 999, CH)),
             diag(0, CH, [(130, 390), (340, B)]).intersection(box(0, 0, 999, 440))), S, V)
put('L', ink(stem(0, 0, CH), [(0, B), (304, B)]), S, 18)
put('M', ink(stem(0, 0, CH), stem(452, 0, CH),
             diag(0, CH, [(-14, C + 30), (226, 200), (466, C + 30)]).intersection(box(-R, 0, 452 + R, CH))))
put('N', ink(stem(0, 0, CH), stem(362, 0, CH),
             diag(0, CH, [(4, C), (358, B)]).intersection(box(-R, 0, 362 + R, CH))))
put('O', ring(232, cm, 232, cr), O, O)
pb = (C - B) * 0.285
leg = [(0, C), (166, C)] + arc(166, C - pb, 152, pb, 90, -90) + [(0, C - 2 * pb)]
put('P', ink(stem(0, 0, CH), leg), S, 24)
put('Q', ink(ring(232, cm, 232, cr), [(284, 214), (468, 10)]), O, 24)
put('R', ink(stem(0, 0, CH), leg, diag(0, CH, [(160, C - 2 * pb), (318, B)]).intersection(box(0, 0, 999, C - 2 * pb))), S, 16)
put('S', ink(ess(180, C, B, 180, 28)), 32, 32)
put('T', ink([(-R, C), (384 + R, C)], stem(192, 0, CH)), 18, 18)
put('U', ink([(0, CH), (0, B + 216)] + arc(176, B + 216, 176, 216, 180, 360) + [(352, CH)]))
put('V', diag(0, CH, [(0, C), (202, B - 40), (404, C)]), V, V)
put('W', diag(0, CH, [(0, C), (154, B - 40), (308, C + 40), (462, B - 40), (616, C)]), V, V)
put('X', diag(0, CH, [(0, C), (358, B)], [(358, C), (0, B)]), V, V)
put('Y', ink(diag(0, CH, [(0, C), (190, cm - 40), (380, C)]), stem(190, 0, cm - 10)), V, V)
put('Z', ink([(-R + 4, C), (356, C)], [(-R, B), (366, B)],
             diag(0, CH, [(322, C), (-14, B)]).intersection(box(-R, 0, 356, CH))), 28, 28)

# ── Cifras: todas igual de anchas, para que los marcadores no bailen ──
DIGIT = 556
q = (C - B) / 4
nums = {
    '0': ring(176, cm, 176, cr),
    '1': ink(stem(150, 0, CH), diag(0, CH, [(150, C + 20), (0, C - 112)]).intersection(box(-60, 0, 160, CH))),
    '2': ink(arc(166, C - 166, 162, 166, 170, -8), [(-R + 20, B), (350, B)],
             diag(0, CH, [(306, C - 214), (18, B)]).intersection(box(-R + 20, 0, 400, C - 176))),
    '3': ink(arc(146, C - q, 146, q, 150, -90), arc(146, B + q, 170, q, 90, -150)),
    '4': ink(stem(262, 0, 400), [(-20, 186), (384, 186)],
             diag(0, CH, [(196, C), (14, 186)]).intersection(box(-99, 127, 400, CH))),
    '5': ink([(330, C), (34, C), (22, cm + 20)], arc(152, B + 196, 176, 196, 128, -148)),
    '6': ink(ring(170, B + 188, 170, 188), diag(0, CH, [(228, C), (24, B + 262)]).intersection(box(-R, 300, 999, CH))),
    '7': ink([(-R + 20, C), (370, C)], diag(0, CH, [(306, C), (100, B)]).intersection(box(-99, 0, 370, CH))),
    '8': ink(ring(170, C - 138, 142, 138), ring(170, B + 158, 168, 158)),
}
nums['9'] = affinity.rotate(nums['6'], 180, origin=(170, cm))
for ch, g in nums.items():
    x0, _, x1, _ = g.bounds
    side = (DIGIT - (x1 - x0)) / 2
    put(ch, g, side, side)

# ── Puntuación y signos ──
P = R * 1.12
put('.', dot(0, P), 34, 34)
put(',', ink(dot(0, P), [(20, 40), (-28, -104)], w=84), 34, 34)
put(':', ink(dot(0, P), dot(0, XH - P)), 40, 40)
put(';', ink(G[','][0], dot(0, XH - P)), 40, 40)
put('·', dot(0, 290), 34, 34)
put('…', ink(dot(0, P), dot(204, P), dot(408, P)), 34, 34)
put('!', ink([(0, CH), (0, 216)], dot(0, P)), 50, 50)
put('?', ink(arc(146, C - 146, 146, 146, 168, -58) + [(150, 210)], dot(150, P)), 28, 28)
for a, b, x in (('¡', '!', 0), ('¿', '?', 146)):
    put(a, affinity.rotate(G[b][0], 180, origin=(x, 260)), 34, 34)
put('-', ink([(0, 270), (210, 270)], w=108), 32, 32)
put('–', ink([(0, 270), (400, 270)], w=108), 32, 32)
put('/', diag(-60, CH + 40, [(0, 20), (220, CH - 20)], w=96), 6, 6)
put('(', ink(arc(190, 290, 190, 440, 122, 238), w=100), 34, 8)
put(')', ink(arc(0, 290, 190, 440, 58, -58), w=100), 8, 34)
put("'", ink([(0, CH), (0, 480)], w=96), 36, 36)
put('"', ink([(0, CH), (0, 480)], [(160, CH), (160, 480)], w=96), 36, 36)
tick = lambda x: diag(480, CH, [(x + 30, CH - 40), (x - 18, 520)], w=96)
put('’', tick(0), 28, 28)
put('”', ink(tick(0), tick(160)), 28, 28)
put('“', affinity.rotate(G['”'][0], 180, origin=(86, 595)), 28, 28)
chev = lambda x, d: diag(110, 450, [(x + d * 100, 410), (x, 280), (x + d * 100, 150)], w=92)
put('«', ink(chev(0, 1), chev(180, 1)), 28, 28)
put('»', ink(chev(0, -1), chev(180, -1)), 28, 28)
put('+', ink([(0, 300), (380, 300)], [(190, 110), (190, 490)], w=108), 32, 32)
put('×', ink([(0, 130), (310, 440)], [(0, 440), (310, 130)], w=112), 28, 28)
put('<', diag(90, 500, [(260, 450), (0, 295), (260, 140)], w=104), 32, 32)
put('%', ink(ring(94, C - 104, 94, 120, 90), ring(470, B + 104, 94, 120, 90),
             diag(0, CH, [(434, C), (130, B)], w=88)), 28, 28)
put('€', ink(arc(248, cm, 190, cr, 40, 320), ink([(-20, cm + 58), (290, cm + 58)], [(-20, cm - 58), (264, cm - 58)], w=84)),
    16, 20)

# ── Tildes: la misma letra con el signo centrado encima ──
MARK = {
    '\u0301': lambda y: diag(y, y + 130, [(-22, y + 20), (40, y + 110)], w=96),
    '\u0300': lambda y: diag(y, y + 130, [(22, y + 20), (-40, y + 110)], w=96),
    '\u0308': lambda y: ink(dot(-88, y + 58, 52), dot(88, y + 58, 52)),
    '\u0303': lambda y: ink(
        [(-140 + 280 * i / 30, y + 60 + 32 * math.sin(2 * math.pi * i / 30)) for i in range(31)], w=84
    ),
}
for ch in 'áéíóúàèìòùïüñÁÉÍÓÚÀÈÌÒÙÏÜÑ':
    base, mark = unicodedata.normalize('NFD', ch)
    g, left, right = G['ı' if base == 'i' else base]
    x0, _, x1, _ = g.bounds
    m = affinity.translate(MARK[mark](580 if base.islower() else 768), (x0 + x1) / 2, 0)
    shape = ink(g, m)
    # El signo puede asomar por los lados (í, ï): el ancho sigue siendo el de la letra.
    nx0, _, nx1, _ = shape.bounds
    slack = max(0, (x0 - nx0) - left + 12)
    G[ch] = (shape, left - (x0 - nx0) + slack, right - (nx1 - x1) + slack)
for ch, base in (('ç', 'c'), ('Ç', 'C')):
    g, left, right = G[base]
    mid = (g.bounds[0] + g.bounds[2]) / 2
    G[ch] = (ink(g, ink([(mid + 8, 30), (mid + 8, -76), (mid - 70, -140)], w=84)), left, right)


def to_glyph(shape, dx):
    pen = TTGlyphPen(None)
    for poly in getattr(shape, 'geoms', [shape]):
        poly = orient(poly.simplify(0.7), -1)
        for loop in (poly.exterior, *poly.interiors):
            pts = [(round(x + dx), round(y)) for x, y in loop.coords[:-1]]
            pen.moveTo(pts[0])
            for p in pts[1:]:
                pen.lineTo(p)
            pen.closePath()
    return pen.glyph()


def main():
    names = {ch: f'uni{ord(ch):04X}' for ch in G}
    glyphs, metrics = {'.notdef': TTGlyphPen(None).glyph(), 'space': TTGlyphPen(None).glyph()}, {}
    metrics['.notdef'] = metrics['space'] = (230, 0)
    for ch, (shape, left, right) in G.items():
        x0, _, x1, _ = shape.bounds
        glyphs[names[ch]] = to_glyph(shape, left - x0)
        metrics[names[ch]] = (round(x1 - x0 + left + right), round(left))
    fb = FontBuilder(1000, isTTF=True)
    fb.setupGlyphOrder(list(glyphs))
    fb.setupCharacterMap({32: 'space', 160: 'space', **{ord(c): n for c, n in names.items()}})
    fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics(metrics)
    fb.setupHorizontalHeader(ascent=960, descent=-240)
    fb.setupNameTable({'familyName': 'Noso', 'styleName': 'Bold', 'fullName': 'Noso Bold', 'psName': 'Noso-Bold'})
    fb.setupOS2(sTypoAscender=960, sTypoDescender=-240, sTypoLineGap=0, usWinAscent=980, usWinDescent=260,
                sxHeight=520, sCapHeight=710, usWeightClass=700)
    fb.setupPost()
    # Parejas que dejan hueco: T, V, Y, P, F, L, A y la r con las redondas.
    low = 'acdegoqáéóàèòç'
    pairs = [('TVY', low, -46), ('TVY', 'A', -50), ('A', 'TVY', -50), ('L', 'TVY', -56), ('PF', 'aoeA' + 'áàéó', -30),
             ('r', low, -16), ('TVYPF', '.,', -90), ('vy', '.,', -50)]
    cls = lambda s: '[' + ' '.join(names[c] for c in s if c in names) + ']'
    rules = '\n'.join(f'pos {cls(a)} {cls(b)} {v};' for a, b, v in pairs)
    addOpenTypeFeaturesFromString(fb.font, f'feature kern {{\n{rules}\n}} kern;')
    fb.font.flavor = 'woff2'
    # Fecha fija: el mismo guion da siempre el mismo fichero.
    fb.font['head'].created = fb.font['head'].modified = 3_800_000_000
    fb.font.recalcTimestamp = False
    OUT.parent.mkdir(parents=True, exist_ok=True)
    fb.font.save(OUT)

    used = set()
    def walk(o):
        if isinstance(o, dict):
            for v in o.values():
                walk(v)
        elif isinstance(o, str):
            used.update(o)
    for lang in ('ca', 'es', 'en'):
        walk(json.loads((ROOT / f'src/i18n/{lang}.json').read_text()))
    missing = sorted(used - set(G) - set(' \u00a0{|}\n'))
    print(f'{OUT.relative_to(ROOT)}: {len(G)} signos, {OUT.stat().st_size / 1024:.1f} KB; sin dibujar: {"".join(missing) or "ninguno"}')


if __name__ == '__main__':
    sys.exit(main())
