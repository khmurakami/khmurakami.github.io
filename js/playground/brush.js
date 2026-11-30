// The name becomes the house. On a first visit, before the plan draws itself, a brush paints
// 村上 large across the sheet, stroke by stroke; then each stroke lets go of its shape and slides,
// straightening and thinning, into one of the house's walls, and the walls take over from there.
// Strokes are inked with the brush pen of js/manga/nib.js; their shapes are written here, in a
// unit box per character, and laid over the house in u.
import { ink, PENS } from '../manga/nib.js?v=20261129-1232';

// A round brush: as thick whichever way it's pulled, pooling where it lands.
const ROUND = { ...PENS.brush, hair: 1, wave: 0.06 };

/** The timing (seconds of the drawing's own clock) and the measures of the brushwork. */
export const BRUSH = {
    box: { x: 0.55, y: 0.45, size: 4.1, gap: 0.6 },   // where the two characters sit over the plan, in u
    // On a tall screen the plan lies on its side, and the name is written down the screen, as Japanese is.
    tall: { x: 0.5, y: 3.0, size: 4.0, gap: 0.5 },
    paint: { from: 0.05, each: 0.085 },               // when the first stroke lands, and the time each takes
    hold: 0.18,                                        // a breath with the name painted
    morph: 0.75,                                       // the strokes sliding into the walls
    hook: 0.05,                                        // the flick of a hooked stroke, after its stroke is down
    width: 0.34,                                       // the brush, in u, at full pressure
    points: 48                                         // points along each stroke, as it changes shape
};

// The strokes of 村 and 上, each a run of points in its character's unit box (x right, y down),
// in the order they're written, with how each ends, as a brush ends it: a firm stop (止め), a
// sweep away (払い) or a hook flicked back (はね): the brush pressed down full at the foot, then
// pushed off up and to the left, thinning to a point. Every stroke lands pressed, ink pooling.
const STROKES = [
    [0, 'stop', [[0.06, 0.34], [0.24, 0.335], [0.42, 0.33]]],                    // 村: 木's crossbar
    [0, 'stop', [[0.235, 0.1], [0.24, 0.5], [0.24, 0.96]]],                     // 木's upright
    [0, 'sweep', [[0.225, 0.37], [0.15, 0.55], [0.05, 0.72]]],                  // its left-falling sweep
    [0, 'stop', [[0.28, 0.45], [0.33, 0.51], [0.38, 0.59]]],                    // its right dot
    [0, 'stop', [[0.47, 0.33], [0.72, 0.32], [0.96, 0.31]]],                    // 寸's crossbar
    [0, 'stop', [[0.79, 0.1], [0.8, 0.55], [0.8, 0.92]], [[0.8, 0.9], [0.76, 0.885], [0.71, 0.85], [0.66, 0.8]]],   // its upright, and the hook flicked up-left off its foot
    [0, 'stop', [[0.57, 0.52], [0.62, 0.57], [0.66, 0.64]]],                    // its dot
    [1, 'stop', [[0.44, 0.07], [0.445, 0.5], [0.45, 0.88]]],                    // 上: the upright
    [1, 'stop', [[0.47, 0.45], [0.62, 0.448], [0.78, 0.445]]],                  // its short stroke
    [1, 'stop', [[0.04, 0.9], [0.5, 0.885], [0.97, 0.875]]]                     // its long base
];

const ease = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const lengthOf = pts => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
/** A run of points laid out evenly along a polyline. */
function even(pts, n) {
    const L = lengthOf(pts) || 1, out = [];
    let seg = 1, walked = 0;
    for (let k = 0; k < n; k++) {
        const target = (k / (n - 1)) * L;
        while (seg < pts.length - 1 && walked + Math.hypot(pts[seg][0] - pts[seg - 1][0], pts[seg][1] - pts[seg - 1][1]) < target) { walked += Math.hypot(pts[seg][0] - pts[seg - 1][0], pts[seg][1] - pts[seg - 1][1]); seg++; }
        const a = pts[seg - 1], b = pts[seg], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = Math.min(1, (target - walked) / d);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
    return out;
}
const across = pts => { const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); return Math.max(...xs) - Math.min(...xs) >= Math.max(...ys) - Math.min(...ys); };

/**
 * Lays the brushwork over a drawing: each stroke in u, and the wall it becomes (a horizontal
 * stroke a horizontal wall, an upright an upright, the longest strokes the longest walls).
 * Marks those walls (`morph`) so the plan leaves them to the brush until it hands them over.
 * Returns { strokes, end } (end: when the walls take over, on the drawing's clock).
 */
export function brushwork(art, turned = false) {
    const B = BRUSH, n = B.points;
    const walls = art.paths.filter(p => p.kind === 'outer' || p.kind === 'inner').map(p => ({ p, len: lengthOf(p.pts), across: across(p.pts) }))
        .sort((a, b) => b.len - a.len);
    const strokes = STROKES.map(([c, end, pts, hook], i) => {
        // Across the plan; or, turned (the plan's x running down the screen), one under the other, upright.
        const place = run => (turned
            ? run.map(([u, v]) => [B.tall.x + 2 * B.tall.size + B.tall.gap - c * (B.tall.size + B.tall.gap) - v * B.tall.size, B.tall.y - B.tall.size / 2 + u * B.tall.size])
            : run.map(([u, v]) => [B.box.x + c * (B.box.size + B.box.gap) + u * B.box.size, B.box.y + v * B.box.size]));
        const world = place(pts);
        return { i, end, world, hook: hook && place(hook), len: lengthOf(world), across: across(world) };
    });
    // The longest strokes take the longest walls of their own direction; the rest, any left.
    const free = [...walls];
    for (const s of [...strokes].sort((a, b) => b.len - a.len)) {
        let k = free.findIndex(w => w.across === s.across);
        if (k < 0) k = 0;
        const w = free.splice(k, 1)[0];
        // Walked the same way as the stroke, so it doesn't turn inside out on the way.
        const wp = w.p.pts.map(q => [q[0], q[1]]), fwd = Math.hypot(wp[0][0] - s.world[0][0], wp[0][1] - s.world[0][1]) <= Math.hypot(wp[wp.length - 1][0] - s.world[0][0], wp[wp.length - 1][1] - s.world[0][1]);
        s.from = even(s.world, n); s.to = even(fwd ? wp : wp.reverse(), n);
        s.wall = w.p; s.thin = w.p.kind === 'outer' ? 0.15 : 0.085;
        w.p.morph = true;
    }
    const painted = B.paint.from + strokes.length * B.paint.each;
    return { strokes, painted, end: painted + B.hold + B.morph };
}

/** Draws the brushwork at time T (the drawing's own clock): strokes painting in, then sliding into the walls. */
export function drawBrush(g, cam, work, T, col) {
    if (!work || T >= work.end) return;
    const B = BRUSH, s = cam.ppu * cam.zoom.v;
    const m = ease((T - work.painted - B.hold) / B.morph);
    for (const st of work.strokes) {
        const start = B.paint.from + st.i * B.paint.each, f = Math.min(1, (T - start) / B.paint.each);
        if (f <= 0) continue;
        // Painting: the stroke is pulled out as far as the brush has got. Sliding: every point
        // moves toward its place on the wall, the stroke straightening and thinning as it goes.
        const count = Math.max(2, Math.round(B.points * f));
        const pts = st.from.slice(0, count).map((p, k) => [p[0] + (st.to[k][0] - p[0]) * m, p[1] + (st.to[k][1] - p[1]) * m]);
        const screen = pts.map(([x, y]) => cam.project(x, y)).filter(Boolean);
        if (screen.length < 2) continue;
        const width = (B.width + (st.thin - B.width) * m) * s;
        // The hook, flicked off the foot once the stroke is down; drawn back in as the stroke becomes a wall.
        const h = st.hook ? Math.min(1, (T - start - B.paint.each) / B.hook) * (1 - Math.min(1, m * 2.5)) : 0;
        if (h > 0) {
            const run = even(st.hook, 12).slice(0, Math.max(2, Math.round(12 * h))).map(([x, y]) => cam.project(x, y)).filter(Boolean);
            if (run.length > 1) ink(g, `M ${run.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L ')}`, { pen: ROUND, width, color: col.ink, seed: st.i + 7, start: 'stop', end: 'sweep', hand: 0.2 });
        }
        ink(g, `M ${screen.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L ')}`, {
            pen: m > 0.5 ? 'maru' : ROUND, width, color: col.ink, seed: st.i + 3,
            start: m > 0.6 ? 'stop' : 'blob', end: m > 0.6 || f < 1 ? 'stop' : st.end, hand: 0.4 * (1 - m)
        });
    }
}
