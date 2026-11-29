// Panel layout (コマ割り, koma-wari) for the manga engine, on a manuscript page as a manga is
// drawn: the inner frame (基本枠) the panels sit in, the trim (仕上がり) where the printed page
// is cut, and the bleed (断ち切り) a panel runs out to when it goes off the edge.
//
// The proportions are those of a B4 manuscript sheet for a B5 book: an inner frame of
// 180 × 270 mm on a trim of 220 × 307 mm, with 5 mm of bleed beyond the trim. Between panels
// side by side is a narrow gutter (about 2.5 mm); between rows a wider one (about 6 mm), because
// the eye reads a row right to left and should drop to the next row only at its end.
//
// A page is a list of rows, top to bottom; a row is a list of panels, right to left, the order
// they're read in. A row's bottom edge can tilt and a panel's left edge can lean, for the
// slanted cuts of an action page, and each gutter keeps its width measured square across it.
//
//   const page = sheet(660);                      // a page 660 px across the trim
//   const panels = layout(page, [
//       { h: 0.34, cols: [{ w: 1, bleed: 'top' }] },
//       { h: 0.33, tilt: -24, cols: [{ w: 0.55 }, { w: 0.45 }], lean: [30] },
//       { h: 0.33, cols: [{ w: 1 }] }
//   ]);

/** The page's boxes at a trim width of `trimW` px: { trim, frame, bleed, mm } (rects; mm is px per mm). */
export function sheet(trimW = 660) {
    const mm = trimW / 220;
    const trim = { x: 5 * mm, y: 5 * mm, w: 220 * mm, h: 307 * mm };
    const frame = { x: trim.x + 20 * mm, y: trim.y + 18.5 * mm, w: 180 * mm, h: 270 * mm };
    const bleed = { x: 0, y: 0, w: 230 * mm, h: 317 * mm };
    return { trim, frame, bleed, mm, gutter: { across: 2.5 * mm, down: 6 * mm }, border: 0.8 * mm };
}

// A line as a point and a direction; where two meet; a line moved square to itself.
const meet = (p, u, q, v) => {
    const d = u[0] * v[1] - u[1] * v[0];
    const t = ((q[0] - p[0]) * v[1] - (q[1] - p[1]) * v[0]) / d;
    return [p[0] + u[0] * t, p[1] + u[1] * t];
};
const shift = (p, u, by) => { const L = Math.hypot(u[0], u[1]); return [p[0] - (u[1] / L) * by, p[1] + (u[0] / L) * by]; };

/**
 * Lays rows of panels into the page's inner frame. Returns the panels in reading order (top row
 * first, each row right to left), each { quad: [[x, y] × 4] (top-right, top-left, bottom-left,
 * bottom-right), row, col, bleed: [sides] }. A side in `bleed` ('top', 'bottom', 'left',
 * 'right') runs out past the trim to the bleed's edge instead of stopping at the frame.
 */
export function layout(page, rows, { gutter = page.gutter } = {}) {
    const f = page.frame, b = page.bleed, out = [];
    const total = rows.reduce((s, r) => s + r.h, 0);
    // The row boundaries: a line across the frame for each, tilted by `tilt` px over its width.
    let acc = 0;
    const bounds = rows.slice(0, -1).map(r => { acc += r.h / total; return { p: [f.x, f.y + f.h * acc - (r.tilt || 0) / 2], u: [f.w, r.tilt || 0] }; });
    rows.forEach((row, ri) => {
        // The row's top and bottom: the frame's edge, or a boundary moved half a gutter off it.
        const top = ri === 0 ? { p: [f.x, f.y], u: [1, 0] } : { p: shift(bounds[ri - 1].p, bounds[ri - 1].u, gutter.down / 2), u: bounds[ri - 1].u };
        const bot = ri === rows.length - 1 ? { p: [f.x, f.y + f.h], u: [1, 0] } : { p: shift(bounds[ri].p, bounds[ri].u, -gutter.down / 2), u: bounds[ri].u };
        // The column boundaries, right to left: upright lines, each leaning `lean` px from top to bottom.
        const ctop = meet(top.p, top.u, [f.x, 0], [0, 1])[1], cbot = meet(bot.p, bot.u, [f.x, 0], [0, 1])[1], hgt = cbot - ctop || 1;
        const wsum = row.cols.reduce((s, c) => s + c.w, 0);
        let x = f.x + f.w;
        const cuts = row.cols.slice(0, -1).map((c, ci) => { x -= f.w * c.w / wsum; const lean = (row.lean || [])[ci] || 0; return { p: [x - lean / 2, ctop], u: [lean, hgt] }; });
        row.cols.forEach((col, ci) => {
            const bleed = String(col.bleed || '').split(/\s+/).filter(Boolean);
            const right = ci === 0 ? { p: [f.x + f.w, 0], u: [0, 1] } : { p: shift(cuts[ci - 1].p, cuts[ci - 1].u, gutter.across / 2), u: cuts[ci - 1].u };
            const left = ci === row.cols.length - 1 ? { p: [f.x, 0], u: [0, 1] } : { p: shift(cuts[ci].p, cuts[ci].u, -gutter.across / 2), u: cuts[ci].u };
            // A bleeding side runs out to the bleed box instead of the frame.
            const T = bleed.includes('top') && ri === 0 ? { p: [0, b.y], u: [1, 0] } : top;
            const B = bleed.includes('bottom') && ri === rows.length - 1 ? { p: [0, b.y + b.h], u: [1, 0] } : bot;
            const Rt = bleed.includes('right') && ci === 0 ? { p: [b.x + b.w, 0], u: [0, 1] } : right;
            const Lf = bleed.includes('left') && ci === row.cols.length - 1 ? { p: [b.x, 0], u: [0, 1] } : left;
            const quad = [meet(T.p, T.u, Rt.p, Rt.u), meet(T.p, T.u, Lf.p, Lf.u), meet(B.p, B.u, Lf.p, Lf.u), meet(B.p, B.u, Rt.p, Rt.u)];
            out.push({ quad, row: ri, col: ci, bleed });
        });
    });
    return out;
}

/** A panel's bounding rectangle. */
export function box(quad) {
    const xs = quad.map(p => p[0]), ys = quad.map(p => p[1]);
    const x = Math.min(...xs), y = Math.min(...ys);
    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/** Path data for a panel's shape, for clipping and for its border. */
export const quadPath = q => `M ${q.map(p => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join(' L ')} Z`;

/** Sets the clip to a panel, so what's drawn in it stays inside its border. */
export function clipPanel(ctx, panel) {
    ctx.beginPath(); panel.quad.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.clip();
}

/**
 * Rules a panel's border: one even line, mitred at the corners, as drawn with a ruler and a
 * technical pen. The sides that bleed off the page have no border; they're cut away at trim.
 */
export function drawBorder(ctx, panel, { width = 2.6, color = '#111' } = {}) {
    const q = panel.quad, sides = ['top', 'left', 'bottom', 'right'];
    ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = 'miter'; ctx.lineCap = 'square'; ctx.miterLimit = 10;
    // Walk round, drawing a run of sides that don't bleed as one line so its corners mitre.
    const open = sides.map(s => !panel.bleed.includes(s));
    if (open.every(Boolean)) { ctx.beginPath(); q.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.stroke(); ctx.restore(); return; }
    const startAt = open.findIndex((o, i) => o && !open[(i + 3) % 4]);
    if (startAt >= 0) {
        ctx.beginPath();
        for (let k = 0, pen = false; k < 4; k++) {
            const i = (startAt + k) % 4, a = q[i], b = q[(i + 1) % 4];
            if (!open[i]) { pen = false; continue; }
            if (!pen) ctx.moveTo(a[0], a[1]);
            ctx.lineTo(b[0], b[1]); pen = true;
        }
        ctx.stroke();
    }
    ctx.restore();
}
