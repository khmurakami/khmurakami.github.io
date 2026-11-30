// Nib: the stroke engine. Every line in a drawing is pulled through here, the way a manga is
// inked with dip pens:
//   gpen   the G-pen: swells with pressure, lifts off in a long taper. Contours, hair, life.
//   maru   the maru pen: fine and even. Details, eyes, ruled lines.
//   brush  a brush pen: wide and soft, for laying in blacks.
//
// The rules professionals ink by, each built in:
//   入り・抜き    a stroke comes down into its line and lifts off out of it ('taper', 'sweep');
//                 or starts and stops firm ('stop'), or hooks back ('flick').
//   角は太く      a line thickens where it turns a corner and thins where it runs long and straight.
//   光と影        a line thins, even breaks, on the side the light falls on, and thickens on the
//                 side in shadow (pass `light`, the direction the light comes from).
//   墨溜まり      where two lines meet at a sharp angle the ink pools and fills the corner black
//                 (`pools`).
//   ツヤベタ      black hair isn't filled flat: it's laid in with brush strokes from the crown
//                 and from the tips, and the shine is the white the strokes leave between them
//                 (`gloss`).
//   手            no hand pulls a line exactly where it's aimed: a slow drift (`hand`).
// Line weights come in classes (WEIGHT): a thick outer silhouette, thin lines inside it.
//
//   const line = ink(ctx, 'M 0 0 C 20 -30 60 -30 80 0', { pen: 'gpen', width: WEIGHT.contour, end: 'sweep' });
import { parse, flatten, resample } from './path.js?v=58b490adaf';

export const PENS = {
    // inW, outW: how long the nib takes to come down and lift off, in widths of the line.
    // hair: the line a closed nib leaves, as a share of the full width: a split nib only opens
    //   when it's pulled toward the hand, so a stroke drawn sideways or pushed stays this fine.
    // wave: how much the pressure rises and falls along a long pull.
    // rag: how ragged the edges are, where the ink bleeds into the paper.
    // corner: how much a corner thickens the line. light: how much the light thins it.
    gpen: { inW: 3, outW: 9, min: 0.04, hair: 0.16, wave: 0.14, rag: 0.07, corner: 0.6, light: 0.6, swell: 0.05 },
    maru: { inW: 0.8, outW: 1.4, min: 0.4, hair: 0.7, wave: 0.05, rag: 0.05, corner: 0.2, light: 0.3, swell: 0.03 },
    brush: { inW: 2, outW: 6, min: 0.12, hair: 0.5, wave: 0.1, rag: 0.1, corner: 0.4, light: 0.5, swell: 0.1 }
};
/** The way a right hand pulls a pen: down the page and a little to the right. */
export const PULL = [0.26, 0.97];

// Smooth seeded noise along a line, -1 to 1: the slow rise and fall of a hand's pressure, or
// (at a short period) the fine raggedness of ink in paper.
const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
export function noise(t) { const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f); return hash(i) * (1 - u) + hash(i + 1) * u; }

/**
 * How far a split nib opens, 0 to 1, moving in direction (tx, ty) under pressure `press`: fully
 * when pulled straight toward the hand along `pull`, hardly at all moving across it or away.
 */
export function opening(tx, ty, press = 1, pull = PULL) {
    const d = Math.hypot(pull[0], pull[1]) || 1, along = Math.max(0, (tx * pull[0] + ty * pull[1]) / d);
    return press * Math.pow(along, 1.4);
}
/** The line weights of one page, in px at print size: the silhouette, lines inside it, details, hair strands. */
export const WEIGHT = { contour: 3.2, inner: 1.6, detail: 1, hair: 0.8, frame: 2.6 };

const smooth = k => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));

/**
 * How hard the pen presses at arc length `s` of a stroke `L` px long, 0 to 1. The nib comes
 * down over `inLen` px and lifts away over `outLen`; a firm start or stop doesn't taper.
 */
export function pressure(s, L, { pen = PENS.gpen, width = 2, start = 'taper', end = 'taper', speed = 0, closed = false } = {}) {
    if (closed) return 1;
    const fast = 1 + speed;
    const inLen = start === 'taper' ? Math.min(L * 0.45, pen.inW * width * fast) : 0;
    const outLen = end === 'stop' ? 0 : Math.min(L * 0.6, pen.outW * width * fast * (end === 'sweep' ? 2.2 : 1));
    const inn = inLen ? smooth(s / inLen) : 1, out = outLen ? smooth((L - s) / outLen) : 1;
    let p = Math.min(inn, out);
    if (start === 'blob') p *= 1 + 0.35 * Math.max(0, 1 - s / (width * 2.5));      // the pooled ink at a slow start
    if (end === 'stop') p *= 1 + 0.12 * Math.max(0, 1 - (L - s) / (width * 2));     // pressed a touch harder to stop
    const floor = end === 'sweep' && s > L / 2 ? 0 : pen.min;
    return floor + (1 - floor) * p;
}

/**
 * How sharply the line turns at each point, in radians per px, spread over a couple of widths
 * either side so a corner swells the line around it, not at one point.
 */
export function bend(pts, width = 2) {
    const n = pts.length, raw = new Float64Array(n), out = new Float64Array(n), angle = new Float64Array(n);
    for (let k = 0; k < n; k++) {
        const a = pts[pts.closed ? (k - 2 + n - 1) % (n - 1) : Math.max(0, k - 2)], b = pts[pts.closed ? (k + 2) % (n - 1) : Math.min(n - 1, k + 2)];
        const ang = Math.abs(Math.atan2(a.tx * b.ty - a.ty * b.tx, a.tx * b.tx + a.ty * b.ty));
        raw[k] = ang / Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)); angle[k] = ang;
    }
    // The swell builds over a few widths coming into the corner and eases off after it.
    const step = n > 1 ? (pts.total || 1) / (n - 1) : 1, r = Math.max(1, Math.round((width * 5) / step));
    const sharp = new Float64Array(n);
    // The swell's weights, worked out once rather than at every point (the same numbers).
    const weight = new Float64Array(2 * r + 1);
    for (let j = -r; j <= r; j++) weight[j + r] = 0.5 + 0.5 * Math.cos((Math.PI * j) / (r + 1));
    for (let k = 0; k < n; k++) { let m = 0, a = 0; for (let j = -r; j <= r; j++) { const i = pts.closed ? (k + j + (n - 1) * 4) % (n - 1) : k + j; if (i >= 0 && i < n) { m = Math.max(m, raw[i] * weight[j + r]); a = Math.max(a, angle[i]); } } out[k] = m; sharp[k] = a; }
    out.angle = sharp;
    return out;
}

/** Which way is "out" from a closed line: +1 if its left side faces out, -1 if its right does. */
export function outward(pts) {
    let cx = 0, cy = 0; for (const p of pts) { cx += p.x; cy += p.y; } cx /= pts.length; cy /= pts.length;
    let s = 0; for (const p of pts) s += -p.ty * (p.x - cx) + p.tx * (p.y - cy);
    return s >= 0 ? 1 : -1;
}

/**
 * The outline of one stroke along resampled points: its left and right edges, and caps for a
 * firm start or stop. `width` is the line at full pressure. It thickens at corners; with a
 * `light` direction ([x, y], toward the light) it thins on the side facing the light and
 * thickens on the side away, and where the light falls full on it (past `breakAt`) it breaks.
 * `side` says which side of an open stroke is the outside of the form (1 left, -1 right);
 * a closed stroke works it out.
 */
export function outline(pts, { width = 2, pen = PENS.gpen, seed = 1, start = 'taper', end = 'taper', speed = 0, light = null, side = 1, breakAt = 2, press = 1, pull = PULL } = {}) {
    const n = pts.length, left = [], right = [], widths = [], closed = !!pts.closed, L = pts.total || 0;
    const opts = { pen, width, start, end, speed, closed };
    const turn = bend(pts, width), out = closed ? outward(pts) : side;
    let lx = 0, ly = 0; if (light) { const d = Math.hypot(light[0], light[1]) || 1; lx = light[0] / d; ly = light[1] / d; }
    for (let k = 0; k < n; k++) {
        const p = pts[k];
        // A corner swells the line; but a turn back on itself (a cusp, a hair's tip) is where
        // the pen lifts and comes down again, so the line narrows to a point there instead.
        const a = turn.angle[k], cusp = a > 2.2 ? Math.max(0.15, 1 - (a - 2.2) / 0.6) : 1;
        const corner = (1 + pen.corner * Math.min(1, turn[k] * width * 1.5) * (a > 2.2 ? 0 : 1)) * cusp;
        const swell = 1 + pen.swell * (1 - speed) * Math.sin(p.u * 7.3 + seed * 1.7) * Math.sin(p.u * 2.1 + seed);
        // The light: how squarely the outside of the form faces it, -1 (away) to 1 (full on).
        let lit = 1;
        if (light) {
            const facing = (-p.ty * lx + p.tx * ly) * out;
            lit = 1 - pen.light * 0.8 * facing;
            if (facing > breakAt) lit *= Math.max(0, 1 - ((facing - breakAt) / (1 - breakAt)) * 2.5);
        }
        // The nib: closed, a hairline; open as far as the pull and the pressure take it, the
        // pressure rising and falling a little along the way.
        const s = p.u * L, hair = pen.hair ?? 1;
        const open = Math.min(1.25, opening(p.tx, p.ty, press, pull) * (1 + (pen.wave || 0) * (1 - speed * 0.5) * noise(s / 22 + seed * 3.1)));
        const nibW = (hair * (1 + 0.5 * press) + (1 - hair) * open) / (hair * 1.5 + 1 - hair);
        const w = (width / 2) * (1 - 0.35 * speed) * pressure(s, L, opts) * corner * swell * lit * nibW;
        widths.push(w * 2);
        // The edges, each ragged on its own where the ink bleeds into the paper's fibres.
        const rag = pen.rag || 0, wl = Math.max(0, w + (rag * w + 0.12) * noise(s / 1.6 + seed * 7.3) * (w > 0.2 ? 1 : 0)), wr = Math.max(0, w + (rag * w + 0.12) * noise(s / 1.6 + seed * 3.7 + 50) * (w > 0.2 ? 1 : 0));
        left.push([p.x - p.ty * wl, p.y + p.tx * wl]);
        right.push([p.x + p.ty * wr, p.y - p.tx * wr]);
    }
    // A firm end is round, as the ink is where the nib came straight off the paper.
    const arc = (k, from) => { const p = pts[k], w = widths[k] / 2, a0 = Math.atan2(p.ty, p.tx), o = []; for (let i = 1; i < 8; i++) { const a = a0 + from - i * Math.PI / 8; o.push([p.x + Math.cos(a) * w, p.y + Math.sin(a) * w]); } return o; };
    const capStart = !closed && start !== 'taper' ? arc(0, -Math.PI / 2) : [];
    const capEnd = !closed && end === 'stop' ? arc(n - 1, Math.PI / 2) : [];
    // A flick: the line hooks back a little at the end, the way the hand rebounds off the paper.
    const flick = [];
    if (!closed && end === 'flick' && n > 2) {
        const p = pts[n - 1], len = width * 3.2, sd = (seed % 2 ? 1 : -1);
        for (let i = 1; i <= 6; i++) { const t = i / 6, ang = sd * t * 1.9; const dx = p.tx * Math.cos(ang) - p.ty * Math.sin(ang), dy = p.tx * Math.sin(ang) + p.ty * Math.cos(ang); flick.push([p.x + dx * len * t * 0.6, p.y + dy * len * t * 0.6]); }
    }
    return { left, right, closed, widths, capStart, capEnd, flick };
}

/** Draws one prepared outline. */
function paint(ctx, o, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    if (o.closed) {
        o.left.forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
        [...o.right].reverse().forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
        ctx.fill('evenodd'); return;
    }
    [...o.capStart, ...o.left, ...o.capEnd, ...[...o.right].reverse()].forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath(); ctx.fill();
    if (o.flick.length) {
        const Lp = o.left[o.left.length - 1], Rp = o.right[o.right.length - 1], base = [(Lp[0] + Rp[0]) / 2, (Lp[1] + Rp[1]) / 2];
        ctx.beginPath(); ctx.moveTo(Lp[0], Lp[1]);
        o.flick.forEach(([x, y], i) => { const t = (i + 1) / o.flick.length; ctx.lineTo(x + (Lp[0] - base[0]) * (1 - t), y + (Lp[1] - base[1]) * (1 - t)); });
        [...o.flick].reverse().forEach(([x, y], i) => { const t = 1 - i / o.flick.length; ctx.lineTo(x + (Rp[0] - base[0]) * (1 - t), y + (Rp[1] - base[1]) * (1 - t)); });
        ctx.lineTo(Rp[0], Rp[1]); ctx.closePath(); ctx.fill();
    }
}

/**
 * A hand's drift: each point moved square to the line by a slow, seeded wander of up to
 * `amount` px (a few long waves, as the arm moves, never a jitter), held still at the ends
 * where the nib lands and lifts on the point it was aimed at.
 */
export function drift(pts, amount, seed = 1) {
    if (!amount) return pts;
    const L = pts.total || 1, ph = [seed * 1.31, seed * 2.17, seed * 0.73];
    for (const p of pts) {
        const s = p.u * L;
        const k = Math.sin(s / 37 + ph[0]) * 0.5 + Math.sin(s / 83 + ph[1]) * 0.35 + Math.sin(s / 17 + ph[2]) * 0.15;
        const hold = pts.closed ? 1 : Math.min(1, p.u * 8, (1 - p.u) * 8);
        p.x -= p.ty * k * amount * hold; p.y += p.tx * k * amount * hold;
    }
    return pts;
}

/**
 * Inks a stroke (or every subpath of a path). Returns what was drawn, [{ pts, widths }], for
 * `pools` to find where lines meet.
 */
export function ink(ctx, d, { pen = 'gpen', width = 2, color = '#111', seed = 1, step = 0.75, start = 'taper', end = 'taper', speed = 0, hand = 0.5, light = null, side = 1, breakAt = 2, press = 1, pull = PULL } = {}) {
    const P = typeof pen === 'string' ? PENS[pen] : pen;
    return parse(d).map((sub, i) => {
        const pts = drift(resample(flatten(sub), step), hand * (1 - 0.6 * speed), seed + i * 13);
        const o = outline(pts, { width, pen: P, seed: seed + i * 13, start, end, speed, light, side, breakAt, press, pull });
        if (ctx) paint(ctx, o, color);
        return { pts, widths: o.widths, color };
    });
}

/**
 * Where lines drawn with `ink` meet at a sharp angle (one's end on or near the other, the angle
 * between them under `angle` degrees), the ink pools: returns [{ at, a, b, size }], `a` and `b`
 * the directions of the two lines away from the meeting point.
 */
export function findPools(lines, { angle = 50, near = 0.8 } = {}) {
    const out = [], max = (angle * Math.PI) / 180;
    lines.forEach((A, ia) => {
        const n = A.pts.length; if (n < 3) return;
        for (const [k, sgn] of [[0, 1], [n - 1, -1]]) {
            const E = A.pts[k], a = [E.tx * sgn, E.ty * sgn];
            // The line runs on from its end: a little way in, its width is its real width.
            const wA = Math.max(...A.widths.slice(Math.max(0, Math.min(k, n - 6)), Math.max(6, Math.min(n, k + 6))));
            lines.forEach((B, ib) => {
                if (ib === ia) return;
                let best = -1, bd = Infinity;
                B.pts.forEach((q, j) => { const d = Math.hypot(q.x - E.x, q.y - E.y); if (d < bd) { bd = d; best = j; } });
                const wB = B.widths[best] || 0;
                if (best < 0 || bd > Math.max(1.5, (wA + wB) * near)) return;
                const Q = B.pts[best], m = B.pts.length;
                // The other line's arms from the meeting point: on along it, and back, where it has them.
                const arms = [];
                if (best < m - 2) arms.push([Q.tx, Q.ty]);
                if (best > 1) arms.push([-Q.tx, -Q.ty]);
                for (const b of arms) {
                    const t = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1])));
                    if (t > 0.14 && t < max) out.push({ at: [Q.x, Q.y], a, b, size: Math.min(wA, wB) * (1 + 1.2 * (1 - t / max)) });
                }
            });
        }
    });
    return out;
}

/** Fills each pool: the sharp corner between the two lines, run in with ink to a curved edge. */
export function drawPools(ctx, pools, color = '#111') {
    ctx.fillStyle = color;
    for (const { at, a, b, size } of pools) {
        const t = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1]))), reach = Math.min(size * 4, (size / Math.max(0.1, Math.sin(t / 2))) * 0.9);
        const A = [at[0] + a[0] * reach, at[1] + a[1] * reach], B = [at[0] + b[0] * reach, at[1] + b[1] * reach];
        const m = [at[0] + (a[0] + b[0]) * reach * 0.22, at[1] + (a[1] + b[1]) * reach * 0.22];
        ctx.beginPath(); ctx.moveTo(at[0], at[1]); ctx.lineTo(A[0], A[1]); ctx.quadraticCurveTo(m[0], m[1], B[0], B[1]); ctx.closePath(); ctx.fill();
    }
}

/** Pools every sharp meeting of the given lines. */
export function pools(ctx, lines, opts) { const p = findPools(lines.flat(), opts); drawPools(ctx, p, opts?.color); return p; }

/**
 * The strokes of a gloss (ツヤベタ) across black hair: a band of shine running along `along`
 * ([[x, y] …]), `width` across at its widest and closing to nothing at its ends. Strokes come
 * down into it from the crown side and up into it from the tips side, each pointing along the
 * hair's fall (away from `crown`), each tapering to a point inside the band, their lengths
 * uneven so their tips interlock. Returns { band: [[x, y] …], strokes: [{ from, to, width, side }] }.
 */
export function glossStrokes(along, { width = 20, crown, spacing = 2.6, seed = 1 } = {}) {
    let r = (seed * 2654435761) >>> 0;
    const rnd = () => { r = (r + 0x6d2b79f5) >>> 0; let t = r; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    // The band's middle line, evenly spaced, and its half-width at each point.
    const segs = []; let total = 0;
    for (let i = 1; i < along.length; i++) { const l = Math.hypot(along[i][0] - along[i - 1][0], along[i][1] - along[i - 1][1]); segs.push(l); total += l; }
    const at = s => { let i = 0; while (i < segs.length - 1 && s > segs[i]) { s -= segs[i]; i++; } const t = Math.min(1, s / (segs[i] || 1)), A = along[i], B = along[i + 1]; return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]; };
    const half = u => (width / 2) * Math.pow(Math.sin(Math.PI * u), 0.7);
    const fall = P => { const dx = P[0] - crown[0], dy = P[1] - crown[1], d = Math.hypot(dx, dy) || 1; return [dx / d, dy / d]; };
    const top = [], bottom = [], strokes = [];
    for (let s = 0; s <= total + 1e-9; s += Math.max(1, total / 80)) { const u = s / total, P = at(s), f = fall(P), h = half(u); top.push([P[0] - f[0] * h, P[1] - f[1] * h]); bottom.push([P[0] + f[0] * h, P[1] + f[1] * h]); }
    for (const [side, off] of [[-1, 0], [1, 0.5]]) {
        for (let s = spacing * off; s <= total; s += spacing * (0.8 + rnd() * 0.4)) {
            const u = s / total, h = half(u); if (h < 1) continue;
            const P = at(s), f = fall(P), root = [P[0] + side * f[0] * (h + 6), P[1] + side * f[1] * (h + 6)];
            // Mostly short, now and then one that reaches most of the way across.
            // Mostly reaching a third to a half across, some much further; never so short the band's
            // own edge shows between them.
            const k = rnd(), len = 3 + h * 2 * (k < 0.25 ? 0.6 + rnd() * 0.35 : 0.28 + rnd() * 0.3);
            strokes.push({ from: root, to: [root[0] - side * f[0] * len, root[1] - side * f[1] * len], width: spacing * (1.1 + rnd() * 0.6), side });
        }
    }
    return { band: [...top, ...bottom.reverse()], strokes };
}

/**
 * Lays black hair in with gloss: the shape filled black but for the band of shine, and the
 * brush strokes from both sides running into the band. `shape` is path data.
 */
export function gloss(ctx, shape, along, { width = 20, crown, spacing = 2.6, color = '#111', paper = '#ffffff', seed = 1 } = {}) {
    const g = glossStrokes(along, { width, crown, spacing, seed });
    ctx.save(); clipTo(ctx, shape);
    fill(ctx, shape, color);
    ctx.beginPath(); g.band.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fillStyle = paper; ctx.fill();
    g.strokes.forEach((s, i) => ink(ctx, `M ${s.from[0]} ${s.from[1]} L ${s.to[0]} ${s.to[1]}`, { pen: 'brush', width: s.width, color, start: 'stop', end: 'sweep', speed: 0.6, hand: 0.4, seed: seed * 101 + i }));
    ctx.restore();
    return g;
}

/** Fills a path's shape (a black spot, a white highlight), without a line round it. */
export function fill(ctx, d, color = '#111') {
    ctx.beginPath();
    for (const sub of parse(d)) { flatten(sub).forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); }
    ctx.fillStyle = color; ctx.fill('nonzero');
}

/** Sets a path as the clip, for tone or fills that must stay inside a shape. */
export function clipTo(ctx, d) {
    ctx.beginPath();
    for (const sub of parse(d)) { flatten(sub).forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); }
    ctx.clip();
}
