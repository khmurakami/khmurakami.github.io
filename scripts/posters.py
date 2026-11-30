#!/usr/bin/env python3
"""
The works' posters (works/<id>/poster.png and poster-tall.png, the pictures seen through a
room's door) written again as lossless WebP beside them: the same pixels, exactly, in about half
the bytes. The house shows the WebP and falls back to the PNG (js/playground/plan.js); the PNGs
stay as the source, and for link previews.

    python scripts/posters.py

Run it whenever a poster is drawn again. scripts/test-house.mjs checks each WebP is there,
lossless, and the poster's size.
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent

for png in sorted((ROOT / 'works').glob('*/poster*.png')):
    webp = png.with_suffix('.webp')
    with Image.open(png) as im:
        im.save(webp, 'WEBP', lossless=True, quality=100, method=6)
        with Image.open(webp) as back:
            assert back.size == im.size and back.convert('RGB').tobytes() == im.convert('RGB').tobytes(), f'{webp} differs from {png}'
    print(f'{png.relative_to(ROOT)}: {png.stat().st_size // 1024} KB -> {webp.name}: {webp.stat().st_size // 1024} KB')
