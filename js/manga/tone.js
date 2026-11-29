// Screentone for the manga engine: the printed dot sheets a manga artist cuts and lays over
// the ink for grey. A tone is named by its coverage, how much of the paper the ink covers
// (10% is a light grey, 50% a mid grey), at a ruling (lines per inch of the sheet) and an
// angle (45° as standard, so the dots don't line up with the panel's edges).
//
// The dots are grown as a printer's screen grows them, from a spot function: each cell has a
// "height" that is highest at its middle, and the ink covers everything higher than a
// threshold. As the coverage rises the dots swell, touch at their corners at half (a
// checkerboard), and go on into white holes in black, with no seam anywhere. The threshold
// for each coverage is measured from the spot function itself, so a tone prints exactly
// the coverage it says. It's rendered per pixel at the canvas's own sharpness.
//
//   tone(ctx, { x: 0, y: 0, w: 200, h: 100 }, 0.3);                // a flat 30%
//   tone(ctx, rect, (x, y) => y / 100);                             // a gradation, top to bottom

/** A ruling in lines per inch, as tone sheets are sold, to the pitch between dots in px at 96 px/in. */
export const pitch = lpi => 96 / lpi;

/** The spot function: a cell's height at (x, y), each from -1 to 1 across the cell; 1 at its middle. */
export const spot = (x, y) => (Math.cos(Math.PI * x) + Math.cos(Math.PI * y)) / 2;

// The threshold for each coverage, measured once: the spot heights across a fine grid, sorted.
const LUT = (() => {
    const n = 256, hs = new Float64Array(n * n);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) hs[i * n + j] = spot(((i + 0.5) / n) * 2 - 1, ((j + 0.5) / n) * 2 - 1);
    hs.sort();
    return hs;
})();
/** The height above which the ink lies, so that it covers `c` (0 to 1) of the cell. */
export function threshold(c) {
    if (c <= 0) return Infinity;
    if (c >= 1) return -Infinity;
    return LUT[Math.min(LUT.length - 1, Math.floor((1 - c) * LUT.length))];
}

/**
 * How much ink lies on one pixel at (x, y) in px, for coverage `c`: 0 to 1, soft across the
 * edge by about one pixel (`px` is a screen pixel's size in px). Plain geometry, for the tests.
 */
export function inkAt(x, y, c, { lpi = 42, angle = 45, px = 0.5 } = {}) {
    if (c <= 0) return 0;
    if (c >= 1) return 1;
    const p = pitch(lpi), a = angle * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
    // Into the screen's own grid, then to where in its cell this pixel lies.
    const u = (x * ca + y * sa) / p, v = (-x * sa + y * ca) / p;
    const fu = (u - Math.round(u)) * 2, fv = (v - Math.round(v)) * 2;
    const h = spot(fu, fv), t = threshold(c);
    // The height changes by at most π/2 per half cell: one pixel's worth of it is the edge's width.
    const edge = (Math.PI * px) / p + 1e-6;
    return Math.min(1, Math.max(0, (h - t) / edge + 0.5));
}

/** Lays a tone over a rectangle, in ink, at the canvas's own sharpness (clip first to lay it inside a shape). */
export function tone(ctx, rect, coverage, { lpi = 42, angle = 45, color = '#111111' } = {}) {
    const m = ctx.getTransform(), s = Math.hypot(m.a, m.b) || 1;
    const w = Math.max(1, Math.ceil(rect.w * s)), h = Math.max(1, Math.ceil(rect.h * s));
    const at = typeof coverage === 'function' ? coverage : () => coverage;
    const off = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
    const o = off.getContext('2d'), img = o.createImageData(w, h), d = img.data;
    const [r, g, b] = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
    const opts = { lpi, angle, px: 1 / s };
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const x = rect.x + (i + 0.5) / s, y = rect.y + (j + 0.5) / s;
        const k = inkAt(x, y, at(x, y), opts);
        if (k <= 0) continue;
        const q = (j * w + i) * 4; d[q] = r; d[q + 1] = g; d[q + 2] = b; d[q + 3] = Math.round(k * 255);
    }
    o.putImageData(img, 0, 0);
    ctx.drawImage(off, rect.x, rect.y, w / s, h / s);
}
