#!/usr/bin/env python3
"""
The site's icons, all drawn from one source: the red seal (hanko) 村上, as in every
title block and pressed onto the painting as a signature.

The characters are drawn as carved strokes, square-ended as if cut into stone, not
typed in a font, so the icon is the same on every machine and in every size.

    python scripts/icons.py

writes, at the top of the site:
    icon.svg                  the seal, as a vector, for browsers that take one
    favicon-16.png, -32.png   the seal filling the tab
    favicon.ico               16, 32 and 48 in one file
    apple-touch-icon.png      180: the seal on the site's paper
    icon-192.png, icon-512.png            for the web app manifest
    icon-maskable-512.png     the seal small enough to survive a round crop
"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
PAPER = (0xF1, 0xEF, 0xE9)      # --paper
VERMILION = (0xD9, 0x46, 0x2B)  # --accent: the seal

# Each character is strokes in a 100 x 100 box: [x1, y1, x2, y2], drawn square-ended.
# 村 (mura, "village"): the tree radical 木 on the left, 寸 on the right.
MURA = [
    (6, 31, 44, 31),    # 木: the crossbar
    (25, 6, 25, 95),    #     the trunk
    (25, 38, 7, 73),    #     the left sweep
    (27, 42, 43, 60),   #     the right sweep
    (52, 29, 96, 29),   # 寸: the crossbar
    (81, 6, 81, 86),    #     the upright
    (81, 86, 68, 93),   #     its hook
    (61, 48, 69, 63),   #     the dot
]
# 上 (kami, "above"): an upright, a short stroke to its right, the long base.
KAMI = [
    (46, 8, 46, 88),
    (46, 47, 80, 47),
    (8, 90, 92, 90),
]
STROKE = 11   # stroke width, in the 100-box


def seal_strokes(x, y, size, weight=1.0):
    """The two characters' strokes, in pixels, for a seal of `size` at (x, y): 村 above 上, as on the site.
    `weight` thickens them, for the smallest sizes, as type is cut heavier to read small."""
    box = size * 0.37                       # each character's box
    left = x + (size - box) / 2
    tops = [y + size * 0.09, y + size * 0.09 + box + size * 0.08]
    out = []
    for glyph, top in ((MURA, tops[0]), (KAMI, tops[1])):
        k = box / 100
        out += [(left + a * k, top + b * k, left + c * k, top + d * k, STROKE * weight * k) for a, b, c, d in glyph]
    return out


def square_line(draw, x1, y1, x2, y2, w, fill):
    """A stroke with square ends, carried a half-width past each end, as a carved line is."""
    dx, dy = x2 - x1, y2 - y1
    n = (dx * dx + dy * dy) ** 0.5 or 1
    ux, uy, px, py = dx / n, dy / n, -dy / n * w / 2, dx / n * w / 2
    ex, ey = ux * w / 2, uy * w / 2
    draw.polygon([(x1 - ex + px, y1 - ey + py), (x2 + ex + px, y2 + ey + py), (x2 + ex - px, y2 + ey - py), (x1 - ex - px, y1 - ey - py)], fill=fill)


def icon(px, seal, background):
    """An icon `px` wide: a seal `seal` of its width, centred, on `background` (or transparent)."""
    s = 8   # drawn 8x larger, then shrunk, so the edges are clean
    big = Image.new('RGBA', (px * s, px * s), background + (255,) if background else (0, 0, 0, 0))
    d = ImageDraw.Draw(big)
    size = px * s * seal
    x = y = (px * s - size) / 2
    d.rounded_rectangle([x, y, x + size, y + size], radius=size * 0.1, fill=VERMILION)
    # Heavier strokes the smaller the icon: at 16 pixels a hairline would vanish into the red.
    weight = 1.45 if px <= 16 else 1.2 if px <= 32 else 1.0
    for x1, y1, x2, y2, w in seal_strokes(x, y, size, weight):
        square_line(d, x1, y1, x2, y2, w, PAPER)
    return big.resize((px, px), Image.LANCZOS)


def svg():
    """The seal as a vector: the same strokes, for browsers that take an SVG icon."""
    lines = ''.join(
        f'<line x1="{a:.1f}" y1="{b:.1f}" x2="{c:.1f}" y2="{d:.1f}" stroke-width="{w:.1f}"/>'
        for a, b, c, d, w in seal_strokes(0, 0, 100))
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
            f'<rect width="100" height="100" rx="10" fill="#d9462b"/>'
            f'<g stroke="#f1efe9" stroke-linecap="square">{lines}</g></svg>\n')


if __name__ == '__main__':
    (ROOT / 'icon.svg').write_text(svg(), encoding='utf-8')
    # In a tab the seal is the whole icon, so it reads at 16 pixels.
    for px in (16, 32):
        icon(px, 1.0, None).save(ROOT / f'favicon-{px}.png')
    icon(48, 1.0, None).save(ROOT / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])
    # On a home screen, the seal on the site's paper, as on the sheet.
    icon(180, 0.62, PAPER).convert('RGB').save(ROOT / 'apple-touch-icon.png')
    for px in (192, 512):
        icon(px, 0.62, PAPER).convert('RGB').save(ROOT / f'icon-{px}.png')
    # A maskable icon may be cropped to a circle of 80% of its width: keep the seal well inside it.
    icon(512, 0.5, PAPER).convert('RGB').save(ROOT / 'icon-maskable-512.png')
    print('icons written')
