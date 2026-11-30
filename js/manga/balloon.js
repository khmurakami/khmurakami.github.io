// Speech balloons (フキダシ, fukidashi) and their lettering for the manga engine.
//
//   balloon   the plain speech balloon: an ellipse a little taller than wide, to hold vertical
//             lines, drawn freehand (never a perfect ellipse), its tail one curved wedge that
//             grows out of the outline with no line across its root.
//   burst     the shout (トゲフキ): sharp, uneven spikes round an ellipse, the valleys between
//             them curving in.
//   cloud     the thought (もくもく): a ring of rounded puffs, and a trail of bubbles.
//   vertical  lettering set top to bottom in columns read right to left, as a manga is
//             lettered: kana in a Mincho, kanji in a Gothic (the アンチック mix), the small
//             kana and punctuation set where vertical type sets them.
//
// The shapes are plain point lists, so the tests can check them without a browser.
import { rng } from './effects.js?v=d70273f9a6';

const TAU = Math.PI * 2;

/** A point on an ellipse at angle `a`, with a slow, seeded freehand wobble of `wobble` of its size. */
function edge(cx, cy, rx, ry, a, wobble, seed) {
    const k = 1 + wobble * (Math.sin(a * 2 + seed) * 0.6 + Math.sin(a * 3 + seed * 2.3) * 0.4);
    return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k];
}

/**
 * A speech balloon's outline: an ellipse rx × ry round (cx, cy), and if `tail` is given, a curved
 * tail { to: [x, y], width, bend } whose root sits on the outline facing `to`. `bend` curves the
 * tail sideways (as a fraction of its length; the sign picks the side). Returns { points, tip }.
 */
export function balloon({ cx, cy, rx, ry, tail = null, wobble = 0.012, seed = 1, step = 0.05 }) {
    const pts = [];
    if (!tail) { for (let a = 0; a < TAU - 1e-9; a += step) pts.push(edge(cx, cy, rx, ry, a, wobble, seed)); return { points: pts, tip: null }; }
    const [tx, ty] = tail.to, ta = Math.atan2((ty - cy) / ry, (tx - cx) / rx);
    // How wide the root is, as an angle round the ellipse at that point.
    const rAt = Math.hypot(Math.cos(ta) * rx, Math.sin(ta) * ry), half = (tail.width || 16) / 2 / rAt;
    const a0 = ta + half, a1 = ta - half + TAU;
    for (let a = a0; a <= a1 + 1e-9; a += step) pts.push(edge(cx, cy, rx, ry, Math.min(a, a1), wobble, seed));
    // The tail: out from one side of the root to the tip, back in to the other, both sides bent
    // the same way so it reads as one curved wedge.
    const A = edge(cx, cy, rx, ry, a1, wobble, seed), B = edge(cx, cy, rx, ry, a0, wobble, seed), tip = [tx, ty];
    const mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], L = Math.hypot(tx - mid[0], ty - mid[1]) || 1;
    const nx = -(ty - mid[1]) / L, ny = (tx - mid[0]) / L, bend = (tail.bend ?? 0.25) * L;
    const side = (P, n) => {
        const out = [], c = [(P[0] + tip[0]) / 2 + nx * bend, (P[1] + tip[1]) / 2 + ny * bend];
        for (let i = 1; i < n; i++) { const t = i / n, u = 1 - t; out.push([u * u * P[0] + 2 * u * t * c[0] + t * t * tip[0], u * u * P[1] + 2 * u * t * c[1] + t * t * tip[1]]); }
        return out;
    };
    pts.push(...side(A, 10), tip, ...side(B, 10).reverse());
    return { points: pts, tip };
}

/**
 * A shout balloon: `spikes` points round an ellipse rx × ry, each reaching out to between
 * 1 + depth/2 and 1 + depth of the radius, the valleys between at 1 − depth/3, unevenly spaced.
 * Returns { points, peaks, valleys } (points is the whole outline, valleys curved in).
 */
export function burst({ cx, cy, rx, ry, spikes = 16, depth = 0.35, seed = 1 }) {
    const g = rng(seed), peaks = [], valleys = [], points = [];
    let a = g() * TAU;
    const steps = []; for (let i = 0; i < spikes; i++) steps.push(0.6 + g() * 0.8);
    const sum = steps.reduce((s, v) => s + v, 0);
    for (let i = 0; i < spikes; i++) {
        const da = (steps[i] / sum) * TAU, reach = 1 + depth * (0.5 + 0.5 * g());
        peaks.push([cx + Math.cos(a) * rx * reach, cy + Math.sin(a) * ry * reach]);
        const v = a + da * (0.4 + g() * 0.2), dip = 1 - depth / 3 * (0.6 + 0.4 * g());
        valleys.push([cx + Math.cos(v) * rx * dip, cy + Math.sin(v) * ry * dip]);
        a += da;
    }
    // Each side of a spike curves in toward the middle, so the spikes are sharp and the valleys round.
    for (let i = 0; i < spikes; i++) {
        const P = peaks[i], V = valleys[i], N = peaks[(i + 1) % spikes];
        const curve = (from, to, n) => { const c = [(from[0] + to[0]) / 2 * 0.8 + cx * 0.2, (from[1] + to[1]) / 2 * 0.8 + cy * 0.2]; for (let k = 1; k <= n; k++) { const t = k / n, u = 1 - t; points.push([u * u * from[0] + 2 * u * t * c[0] + t * t * to[0], u * u * from[1] + 2 * u * t * c[1] + t * t * to[1]]); } };
        points.push(P); curve(P, V, 5); curve(V, N, 5); points.pop();
    }
    return { points, peaks, valleys };
}

/**
 * A thought balloon: `puffs` rounded bulges round an ellipse, each an arc out past it, and a
 * trail of shrinking bubbles toward `to`. Returns { points, bubbles: [{ cx, cy, r }] }.
 */
export function cloud({ cx, cy, rx, ry, puffs = 11, to = null, seed = 1 }) {
    const g = rng(seed), points = [], k = [];
    for (let i = 0; i < puffs; i++) k.push(0.7 + g() * 0.6);
    const sum = k.reduce((s, v) => s + v, 0);
    let a = g() * TAU;
    for (let i = 0; i < puffs; i++) {
        const da = (k[i] / sum) * TAU;
        for (let j = 0; j <= 8; j++) {
            const t = j / 8, b = a + da * t, bulge = 1 + 0.16 * k[i] * Math.sin(Math.PI * t);
            points.push([cx + Math.cos(b) * rx * bulge, cy + Math.sin(b) * ry * bulge]);
        }
        a += da;
    }
    const bubbles = [];
    if (to) {
        const ang = Math.atan2(to[1] - cy, to[0] - cx), start = [cx + Math.cos(ang) * rx * 1.18, cy + Math.sin(ang) * ry * 1.18];
        for (let i = 0; i < 3; i++) { const t = (i + 0.6) / 3; bubbles.push({ cx: start[0] + (to[0] - start[0]) * t, cy: start[1] + (to[1] - start[1]) * t, r: Math.min(rx, ry) * (0.2 - i * 0.055) }); }
    }
    return { points, bubbles };
}

/** Whether a point lies inside a polygon (even-odd). */
export function inside(points, [x, y]) {
    let c = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [xi, yi] = points[i], [xj, yj] = points[j];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
}

// ── Lettering ────────────────────────────────────────────────────────────────────────────────

/** System Japanese faces: a Mincho for kana, a Gothic for kanji, together the アンチック look. */
export const FACE = {
    kana: '"Hiragino Mincho ProN", "Yu Mincho", "YuMincho", "MS PMincho", serif',
    kanji: '"Hiragino Kaku Gothic ProN", "Yu Gothic", "YuGothic", "Meiryo", sans-serif',
    shout: '"Hiragino Kaku Gothic StdN", "Hiragino Kaku Gothic ProN", "Yu Gothic", "Meiryo", sans-serif'
};
const ROTATE = new Set([...'ー―…‥〜～（）「」『』【】-—']);
const SMALL = new Set([...'ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ']);
const STOP = new Set([...'、。，．']);
const isKanji = ch => /[一-鿿㐀-䶿々〆]/.test(ch);

/**
 * Sets lines of text vertically: each line a column, read right to left, the block centred on
 * (cx, cy). Returns { glyphs: [{ ch, x, y, rotate, face }], w, h } in px, the glyph positions
 * the middles of their cells.
 */
export function vertical(lines, { cx = 0, cy = 0, size = 16, leading = 1.5 } = {}) {
    const cols = lines.map(l => [...l]), n = cols.length, long = Math.max(...cols.map(c => c.length));
    const w = size * (1 + (n - 1) * leading), h = size * long, glyphs = [];
    cols.forEach((col, c) => {
        const x = cx + w / 2 - size / 2 - c * size * leading;
        // Each column starts at the top of the block, so short lines hang from the same line.
        col.forEach((ch, i) => {
            let y = cy - h / 2 + size * (i + 0.5), gx = x;
            if (STOP.has(ch)) { gx += size * 0.55; y -= size * 0.55; }
            else if (SMALL.has(ch)) { gx += size * 0.1; y -= size * 0.1; }
            glyphs.push({ ch, x: gx, y, rotate: ROTATE.has(ch), face: isKanji(ch) ? 'kanji' : 'kana' });
        });
    });
    return { glyphs, w, h };
}

/** The radii of a balloon that holds a text block w × h with `pad` px clear inside its edge. */
export function fit(w, h, pad = 10) { return { rx: (w / 2 + pad) * Math.SQRT2, ry: (h / 2 + pad) * Math.SQRT2 }; }

// ── Drawing ──────────────────────────────────────────────────────────────────────────────────

const trace = (ctx, pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); };

/** Fills an outline white and draws its line, even and fine, as a balloon is inked. */
export function drawOutline(ctx, pts, { width = 1.8, color = '#111', paper = '#ffffff', dash = null } = {}) {
    ctx.save();
    trace(ctx, pts); ctx.fillStyle = paper; ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = 'round';
    if (dash) ctx.setLineDash(dash);
    ctx.stroke();
    ctx.restore();
}

/** Draws a thought balloon's puffs and bubbles. */
export function drawCloud(ctx, c, opts = {}) {
    drawOutline(ctx, c.points, opts);
    for (const b of c.bubbles) { const pts = []; for (let a = 0; a < TAU; a += 0.2) pts.push([b.cx + Math.cos(a) * b.r, b.cy + Math.sin(a) * b.r * 0.85]); drawOutline(ctx, pts, opts); }
}

/** Letters a vertical block. `weight` is the font weight; `face` overrides the アンチック mix. */
export function drawVertical(ctx, set, { size = 16, color = '#111', weight = 600, face = null, halo = 0, paper = '#ffffff' } = {}) {
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const pass of halo ? ['halo', 'ink'] : ['ink']) {
        for (const gl of set.glyphs) {
            ctx.save(); ctx.translate(gl.x, gl.y); if (gl.rotate) ctx.rotate(Math.PI / 2);
            ctx.font = `${weight} ${SMALL.has(gl.ch) ? size * 0.8 : size}px ${face || FACE[gl.face]}`;
            // A white fringe (白フチ) keeps lettering legible where it crosses black or tone.
            if (pass === 'halo') { ctx.lineWidth = halo; ctx.lineJoin = 'round'; ctx.strokeStyle = paper; ctx.strokeText(gl.ch, 0, 0); }
            else { ctx.fillStyle = color; ctx.fillText(gl.ch, 0, 0); }
            ctx.restore();
        }
    }
    ctx.restore();
}
