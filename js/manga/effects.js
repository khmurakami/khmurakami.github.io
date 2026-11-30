// Effect lines for the manga engine: the ruled, pen-drawn effects that carry a page's motion
// and feeling, and the hatching and white that model its shadows.
//
//   focusLines  集中線 (shūchūsen): lines ruled in toward one point, leaving a clear middle.
//               Drawn from outside in, each with its own taper; they come in bundles, so the
//               ring of inner ends is ragged, never a clean circle.
//   speedLines  流線 (ryūsen): parallel ruled lines along the motion, tapered at both ends,
//               of uneven length and spacing, with gaps where the eye can rest.
//   betaFlash   ベタフラ: spikes of solid black that run in from the panel's edge and merge into
//               black there, so a white burst blooms in the middle. For shock and revelation.
//   hatch       crosshatching: layers of parallel tapered strokes, a new layer at a new angle for
//               each step darker. Never at right angles to the last layer, which reads as a grid.
//   highlights  white on black (ホワイト): hair's ring of light, a glint, a sparkle.
//
// The geometry (where every line goes) is plain data, so the tests run it without a browser;
// the draw functions ink that data with the pens.
import { ink } from './nib.js?v=871c47ecfd';

/** A small seeded random number generator (mulberry32): the same seed always draws the same. */
export function rng(seed = 1) {
    let a = (seed * 2654435761) >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const TAU = Math.PI * 2;
const line = (a, b) => `M ${a[0].toFixed(2)} ${a[1].toFixed(2)} L ${b[0].toFixed(2)} ${b[1].toFixed(2)}`;

/**
 * Focus lines: `count` lines toward (cx, cy). Each starts at `reach` px out (past the panel's
 * edge, to be clipped) and stops near the clear ellipse rx × ry. Lines come in bundles of a few
 * close together, and a bundle stops at its own depth, so the inner edge is ragged.
 * Returns [{ outer: [x, y], inner: [x, y], width }], inner ends never inside the clear ellipse.
 */
export function focusLines({ cx, cy, rx, ry, reach = 900, count = 180, width = 1.4, ragged = 0.35, seed = 1 }) {
    const r = rng(seed), out = [];
    let a = r() * TAU, bundleDepth = 0, left = 0;
    for (let i = 0; i < count; i++) {
        if (left <= 0) { left = 2 + Math.floor(r() * 5); bundleDepth = r(); }
        left--;
        // Mostly even round the circle, a bundle's lines bunched, and now and then a wider gap.
        a += (TAU / count) * (0.55 + r() * 0.6 + (left === 0 && r() < 0.3 ? 1.4 : 0));
        const dx = Math.cos(a), dy = Math.sin(a);
        // How far out the clear ellipse lies along this direction.
        const e = 1 / Math.hypot(dx / rx, dy / ry);
        const depth = e * (1 + ragged * (0.6 * bundleDepth + 0.4 * r()) * (0.5 + 0.5 * r()));
        out.push({ outer: [cx + dx * reach, cy + dy * reach], inner: [cx + dx * depth, cy + dy * depth], width: width * (0.6 + r() * 0.8) });
    }
    return out;
}

/**
 * Speed lines across a rectangle, along `angle` (degrees). Lines are spaced about `spacing` px
 * apart, each covers part of the run (never the whole), and `clear` leaves a band free across the
 * middle where the moving thing sits (0 for none). Returns [{ a: [x, y], b: [x, y], width }].
 */
export function speedLines({ x, y, w, h, angle = 0, spacing = 5, width = 1.2, clear = 0, seed = 1 }) {
    const r = rng(seed), out = [], t = angle * Math.PI / 180, ux = Math.cos(t), uy = Math.sin(t), nx = -uy, ny = ux;
    const cx = x + w / 2, cy = y + h / 2, half = Math.hypot(w, h) / 2;
    // March across the run, one line at a time, the spacing uneven; some lines left out for air.
    for (let s = -half; s <= half; s += spacing * (0.5 + r())) {
        if (r() < 0.12) continue;
        // Where this line crosses the rectangle: the run along u at offset s.
        const span = clipLine(cx + nx * s, cy + ny * s, ux, uy, x, y, w, h);
        if (!span) continue;
        const [t0, t1] = span, L = t1 - t0;
        const len = L * (0.35 + r() * 0.6), start = t0 + r() * (L - len);
        const p = k => [cx + nx * s + ux * k, cy + ny * s + uy * k];
        const piece = (from, to) => { if (to - from > 6) out.push({ a: p(from), b: p(to), width: width * (0.5 + r() * 0.9) }); };
        if (clear > 0 && start < clear / 2 && start + len > -clear / 2) {
            // The clear band across the middle: the line breaks where the subject is.
            piece(start, -clear / 2 - r() * clear * 0.2); piece(clear / 2 + r() * clear * 0.2, start + len);
        } else piece(start, start + len);
    }
    return out;
}

/** Where the line (px, py) + k·(ux, uy) lies inside the rectangle: [k0, k1], or null. */
export function clipLine(px, py, ux, uy, x, y, w, h) {
    let k0 = -Infinity, k1 = Infinity;
    for (const [p, u, lo, hi] of [[px, ux, x, x + w], [py, uy, y, y + h]]) {
        if (Math.abs(u) < 1e-12) { if (p < lo || p > hi) return null; continue; }
        let a = (lo - p) / u, b = (hi - p) / u; if (a > b) [a, b] = [b, a];
        k0 = Math.max(k0, a); k1 = Math.min(k1, b);
    }
    return k1 > k0 ? [k0, k1] : null;
}

/**
 * Beta flash: spikes of black, wide at the panel's edge and needle-fine at their tips, every tip
 * at least `r` from the middle and the black solid beyond `R`. `count` spikes, lengths uneven,
 * every few a long one that reaches in nearly to `r`. Returns [{ base: [x, y], tip: [x, y], width }],
 * where `width` is the spike's width at radius R: wide enough that neighbours meet and merge.
 */
export function betaFlash({ cx, cy, r, R, reach = 900, count = 150, aspect = 1, seed = 1 }) {
    const g = rng(seed), out = [];
    let a = g() * TAU;
    for (let i = 0; i < count; i++) {
        a += (TAU / count) * (0.6 + g() * 0.8);
        // Tips lie between the ellipses r and R (each `aspect` times as tall as wide).
        const dx = Math.cos(a), dy = Math.sin(a) * aspect, n = Math.hypot(dx, dy);
        const long = g() < 0.18, k = long ? 0.04 + g() * 0.22 : 0.3 + g() * 0.62;
        const depth = r + (R - r) * k;
        out.push({ base: [cx + (dx / n) * reach, cy + (dy / n) * reach], tip: [cx + dx * depth, cy + dy * depth], width: (TAU * R / count) * (1.3 + g() * 0.9) });
    }
    return out;
}

/**
 * Hatching strokes over a rectangle, where the value at a point (0 white to 1 black) calls for
 * them. Layer k (of `layers`) is laid only where the value passes (k + 0.5) / (layers + 0.5),
 * each layer turned `turn` degrees from the last. Strokes break where the value drops, and are
 * a few spacings long at most, as a hand lays hatching in short pulls.
 * Returns [{ a: [x, y], b: [x, y], width, layer }].
 */
export function hatchLines({ x, y, w, h }, value, { angle = 60, turn = 50, spacing = 3.2, width = 0.9, layers = 3, pull = 40, seed = 1 } = {}) {
    const g = rng(seed), out = [], at = typeof value === 'function' ? value : () => value;
    const cx = x + w / 2, cy = y + h / 2, half = Math.hypot(w, h) / 2;
    for (let k = 0; k < layers; k++) {
        const t = (angle + k * turn) * Math.PI / 180, ux = Math.cos(t), uy = Math.sin(t), nx = -uy, ny = ux;
        const need = (k + 0.5) / (layers + 0.5), sp = spacing * (1 + k * 0.08);
        for (let s = -half + g() * sp; s <= half; s += sp * (0.85 + g() * 0.3)) {
            const span = clipLine(cx + nx * s, cy + ny * s, ux, uy, x, y, w, h);
            if (!span) continue;
            // Walk the line, opening a stroke where it's dark enough, closing it where it isn't
            // or where the pull runs out; each stroke starts a little early or late, as by hand.
            let open = null;
            const P = q => [cx + nx * s + ux * q, cy + ny * s + uy * q];
            const close = q => { if (open !== null && q - open > 3) out.push({ a: P(open), b: P(q), width: width * (0.75 + g() * 0.5), layer: k }); open = null; };
            const limit = pull * (0.7 + g() * 0.6);
            for (let q = span[0]; q <= span[1]; q += 1) {
                const [px, py] = P(q), dark = at(px, py) >= need;
                if (dark && open === null) open = q + g() * 2;
                else if (!dark) close(q);
                else if (q - open > limit) { close(q); open = q + 1.5 + g() * 2; }
            }
            close(span[1]);
        }
    }
    return out;
}

// ── Drawing ──────────────────────────────────────────────────────────────────────────────────

/** Inks focus lines: each pulled in from outside, pressing at the edge and lifting off at its tip. */
export function drawFocusLines(ctx, lines, { color = '#111' } = {}) {
    lines.forEach((l, i) => ink(ctx, line(l.outer, l.inner), { pen: 'gpen', width: l.width, color, start: 'stop', end: 'sweep', speed: 0.8, seed: i }));
}

/** Inks speed lines: fast, fine, tapered both ends. */
export function drawSpeedLines(ctx, lines, { color = '#111' } = {}) {
    lines.forEach((l, i) => ink(ctx, line(l.a, l.b), { pen: 'gpen', width: l.width, color, start: 'taper', end: 'sweep', speed: 1, seed: i }));
}

/**
 * Inks a beta flash inside the current clip: solid black beyond R (as an ellipse, `aspect` its
 * height over width), then each spike as a wedge from there to its fine tip.
 */
export function drawBetaFlash(ctx, spikes, { cx, cy, R, aspect = 1, color = '#111', rect }) {
    ctx.save();
    ctx.beginPath(); ctx.rect(rect.x, rect.y, rect.w, rect.h); ctx.ellipse(cx, cy, R, R * aspect, 0, 0, TAU, true);
    ctx.fillStyle = color; ctx.fill('evenodd');
    ctx.restore();
    ctx.fillStyle = color;
    for (const s of spikes) {
        const dx = s.tip[0] - s.base[0], dy = s.tip[1] - s.base[1], L = Math.hypot(dx, dy) || 1;
        const ux = dx / L, uy = dy / L, nx = -uy, ny = ux, hw = s.width / 2;
        // Where the spike leaves the solid black: on the ellipse of radius R along its line.
        const ex = -ux, ey = -uy, e = 1 / Math.hypot(ex / R, ey / (R * aspect));
        const px = cx + ex * e, py = cy + ey * e;
        // From there the sides curve in to the tip, hollowed like a pulled pen stroke: a needle,
        // never a straight-sided triangle.
        const mx = (px + s.tip[0]) / 2, my = (py + s.tip[1]) / 2, bow = hw * 0.18;
        ctx.beginPath();
        ctx.moveTo(px + ex * 4 + nx * hw, py + ey * 4 + ny * hw);
        ctx.quadraticCurveTo(mx + nx * bow, my + ny * bow, s.tip[0], s.tip[1]);
        ctx.quadraticCurveTo(mx - nx * bow, my - ny * bow, px + ex * 4 - nx * hw, py + ey * 4 - ny * hw);
        ctx.closePath(); ctx.fill();
    }
}

/** Inks hatching strokes: short pulls of the maru pen, tapered at both ends. */
export function drawHatch(ctx, strokes, { color = '#111' } = {}) {
    strokes.forEach((l, i) => ink(ctx, line(l.a, l.b), { pen: 'gpen', width: l.width, color, start: 'taper', end: 'taper', speed: 0.6, seed: i }));
}

/**
 * The ring of light on black hair (天使の輪): short white strokes across a band along a curve,
 * each tapered both ends, longest in the middle of the band. `along` is a list of points the
 * band follows; strokes cross it at `tilt` degrees from its normal.
 */
export function hairShine(ctx, along, { length = 14, gap = 4, color = '#f7f5ef', width = 1.4, tilt = 15, seed = 1 } = {}) {
    const g = rng(seed);
    for (let i = 1; i < along.length; i++) {
        const [x0, y0] = along[i - 1], [x1, y1] = along[i], L = Math.hypot(x1 - x0, y1 - y0) || 1;
        const tx = (x1 - x0) / L, ty = (y1 - y0) / L, a = tilt * Math.PI / 180;
        const nx = -ty * Math.cos(a) + tx * Math.sin(a), ny = tx * Math.cos(a) + ty * Math.sin(a);
        for (let s = g() * gap; s < L; s += gap * (0.7 + g() * 0.6)) {
            const u = (i - 1 + s / L) / (along.length - 1), len = length * (0.4 + 0.6 * Math.sin(Math.PI * u)) * (0.6 + g() * 0.6);
            const px = x0 + tx * s, py = y0 + ty * s, off = (g() - 0.5) * len * 0.4;
            ink(ctx, line([px - nx * (len / 2 - off), py - ny * (len / 2 - off)], [px + nx * (len / 2 + off), py + ny * (len / 2 + off)]), { pen: 'gpen', width: width * (0.6 + g() * 0.6), color, speed: 0.7, seed: i * 31 + s });
        }
    }
}

/** A sparkle (キラ): a four-pointed star of tapered strokes, the long pair upright. */
export function sparkle(ctx, x, y, size, { color = '#f7f5ef', width = 1.6, seed = 1 } = {}) {
    for (const [dx, dy, k] of [[0, 1, 1], [1, 0, 0.6], [0.7, 0.7, 0.28], [0.7, -0.7, 0.28]]) {
        const s = size * k;
        ink(ctx, line([x - dx * s, y - dy * s], [x, y]), { width: width * (k > 0.5 ? 1 : 0.6), color, start: 'taper', end: 'stop', seed });
        ink(ctx, line([x, y], [x + dx * s, y + dy * s]), { width: width * (k > 0.5 ? 1 : 0.6), color, start: 'stop', end: 'taper', seed: seed + 1 });
    }
}
