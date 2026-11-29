// Drawing the plan: lines drawn in as if by a pen, the sun across the mats,
// rooms standing up as paper walls, the crosshair, the compass.
import { WALL_H } from './house.js?v=20261129-0110';
import { wallsOf } from './geometry.js?v=20261129-0110';
import { RUNS, STROKE, PETAL, CROWN, blossoms as bloomsOf, petals, nearestWood } from '../plum.js?v=20261129-0110';

// Line weights. `world` weights are in u (cut walls have real thickness);
// the rest are in pixels, thickening a little as you zoom in.
const STYLE = {
    outer: { world: 0.15, ink: 'ink' }, inner: { world: 0.085, ink: 'ink' },
    door: { px: 1.3, ink: 'ink' }, shoji: { px: 0.9, ink: 'ink' }, edge: { px: 1, ink: 'soft' },
    post: { px: 1, ink: 'ink', fill: true }, board: { px: 0.5, ink: 'faint' },
    mat: { px: 0.8, ink: 'soft' }, 'mat-planned': { px: 0.7, ink: 'faint' }, heri: { px: 1.6, ink: 'ink', alpha: 0.5 },
    hatch: { px: 0.5, ink: 'faint' }, hidden: { px: 0.8, ink: 'soft' },
    thing: { px: 1.1, ink: 'ink' }, 'thing-fine': { px: 0.7, ink: 'ink' }, cat: { px: 1.2, ink: 'ink' },
    garden: { px: 0.9, ink: 'soft' }, 'garden-fine': { px: 0.6, ink: 'faint' },
    'plum-red': { px: 1, ink: 'accent', fill: true },   // the red plum blossom: work I led, as in the painting
    dim: { px: 0.7, ink: 'soft' }, arrow: { px: 1.1, ink: 'ink' }
};
const ease = t => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

export function palette() {
    const css = getComputedStyle(document.documentElement), v = n => css.getPropertyValue(n).trim();
    return { paper: v('--paper'), ink: v('--ink'), soft: v('--soft'), faint: v('--faint'), accent: v('--accent'), wash: v('--wash') };
}

/** Draw part of a path: the first fraction f of its length. */
function partial(g, cam, p, f, z = 0) {
    const pts = p.closed ? [...p.pts, p.pts[0]] : p.pts;
    let left = p.len * f;
    g.beginPath();
    let pen = false;
    const to = q => { if (!q) { pen = false; return; } if (pen) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); pen = true; };
    to(cam.project(pts[0][0], pts[0][1], z));
    for (let i = 1; i < pts.length && left > 0; i++) {
        const [ax, ay] = pts[i - 1], [bx, by] = pts[i], L = Math.hypot(bx - ax, by - ay), k = Math.min(1, left / L);
        // Long lines are cut into pieces close up, so a line passing beside the camera bends with the view.
        // Only lines close to the camera need it; far ones stay one piece, which keeps the frame cheap.
        const close = cam.near > 0.05 && Math.min(-cam.depth(ax, ay, z), -cam.depth(bx, by, z)) < 6;
        const n = close ? Math.max(1, Math.ceil(L * k / 0.25)) : 1;
        for (let j = 1; j <= n; j++) { const t = (k * j) / n; to(cam.project(ax + (bx - ax) * t, ay + (by - ay) * t, z)); }
        left -= L;
    }
}
const ok = (...qs) => qs.every(Boolean);
/** Fill a floor polygon, if all of it is in front of the camera. */
function floor(g, cam, pts) {
    const q = pts.map(([x, y, z]) => cam.project(x, y, z || 0));
    if (!ok(...q)) return false;
    g.beginPath(); q.forEach(([x, y]) => g.lineTo(x, y)); g.closePath();
    return true;
}

/** The whole plan. `room(id)` says how present a room's own lines are (dimmed when another stands up). */
export function drawPlan(g, cam, art, T, col, room) {
    const z = cam.zoom.v;
    g.lineCap = 'square'; g.lineJoin = 'miter';
    for (const p of art.paths) {
        const f = ease((T - p.t) / p.d);
        if (f <= 0) continue;
        const st = STYLE[p.kind];
        g.globalAlpha = (st.alpha ?? 1) * (p.room ? room(p.room) : room(null));
        g.strokeStyle = g.fillStyle = col[st.ink];
        g.lineWidth = st.world ? Math.min(st.world * cam.ppu * z, cam.near > 0.2 ? 3 : 1e9) : st.px * Math.min(1.8, Math.sqrt(z));
        g.setLineDash(p.dash ? p.dash.map(d => d * Math.min(1.6, Math.sqrt(z))) : []);
        partial(g, cam, p, f);
        if (st.fill && f >= 1 && cam.near < 0.2) { g.closePath(); g.fill(); } else g.stroke();
    }
    g.setLineDash([]);
    g.globalAlpha = 1;
}

/**
 * The way to say a label that fits in `room` pixels: the full text at its own size first,
 * then the same text a little smaller, then each shorter version. Null if nothing fits.
 * `measure(text, size)` gives the width in pixels.
 */
export function fitLabel(texts, sizes, room, measure) {
    for (const text of texts) for (const size of sizes) if (measure(text, size) <= room) return { text, size };
    return null;
}

/** Where a room's walls are across the screen, [left, right], whichever way the plan is turned. */
function wallsAcross(cam, box) {
    const xs = [[box.x, box.y], [box.x + box.w, box.y], [box.x, box.y + box.h], [box.x + box.w, box.y + box.h]]
        .map(([u, v]) => cam.project(u, v)).filter(Boolean).map(q => q[0]);
    return xs.length < 4 ? null : [Math.min(...xs), Math.max(...xs)];
}
const MARGIN = 6;   // clean paper between a label and the wall

/** An angle for text, turned by half a turn if needed so it never reads upside down. */
export function upright(a) {
    a = Math.atan2(Math.sin(a), Math.cos(a));   // into -π..π
    return a > Math.PI / 2 + 1e-9 ? a - Math.PI : a < -Math.PI / 2 - 1e-9 ? a + Math.PI : a;
}

// The page's own font stacks (--sans, --mono in paper.css): the reader's fonts, nothing downloaded.
const fontVar = (name, fallback) => (typeof document === 'undefined' ? fallback : getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback);
const SANS = fontVar('--sans', 'ui-sans-serif, system-ui, sans-serif'), MONO = fontVar('--mono', 'ui-monospace, monospace');
const FONT = { room: [500, SANS], mono: [400, MONO] };
const font = (big, size) => `${big ? FONT.room[0] : FONT.mono[0]} ${size}px ${big ? FONT.room[1] : FONT.mono[1]}`;

export function drawLabels(g, cam, art, T, col, room) {
    g.textBaseline = 'middle';
    // At a small scale a drawing keeps only its main words, as a printed plan would.
    // A room's own name is a main word; whether it shows is up to whether it fits.
    const s = cam.ppu * cam.zoom.v, keep = l => (l.kind === 'room' || l.kind === 'room-planned' ? true : l.kind === 'tiny' || l.kind === 'dim' ? s >= 46 : s >= 38);
    const fadeOut = 1 - Math.min(1, cam.near * 3);
    if (fadeOut <= 0) return;
    for (const l of art.labels) {
        if (!keep(l)) continue;
        const f = ease((T - l.t) / 0.35);
        if (f <= 0) continue;
        const big = l.kind === 'room';
        if ('letterSpacing' in g) g.letterSpacing = big ? '-0.01em' : '0.08em';
        const q = cam.project(l.x, l.y);
        if (!q) continue;
        let [x, y0] = q, y = y0 + (l.dy || 0);
        let full = l.text, size = big ? 15 : 10;
        const walls = l.box && wallsAcross(cam, l.box);
        if (walls) {
            // Said the shortest way needed to fit between the walls, then slid off a wall it would cross.
            const measure = (t, px) => { g.font = font(big, px); return g.measureText(t).width; };
            const fit = fitLabel([l.text, ...(l.fits || [])], big ? [15, 13, 12] : [10, 9], walls[1] - walls[0] - 2 * MARGIN, measure);
            if (!fit) continue;
            ({ text: full, size } = fit);
            const half = measure(full, size) / 2;
            x = Math.min(Math.max(x, walls[0] + MARGIN + half), walls[1] - MARGIN - half);
            // And never past the sheet's border, whose inner line is about 24 px in from each side.
            if (cam.w > 0) x = Math.min(Math.max(x, 30 + half), cam.w - 30 - half);
        }
        const text = full.slice(0, Math.ceil(full.length * f));
        g.font = font(big, size);
        g.fillStyle = l.kind === 'room-planned' || l.kind === 'tiny' || l.kind === 'dim' ? col.soft : l.kind === 'sub' ? col.soft : col.ink;
        g.globalAlpha = (l.room ? room(l.room) : room(null)) * fadeOut;
        g.textAlign = l.align || 'center';
        // Words sit on a patch of clean paper, as on a real drawing, so lines never run through them.
        if (l.kind !== 'dim' || !l.turn) {
            const m = g.measureText(text), w = m.width + 8, h = size + 3, a = g.textAlign;
            const x0 = a === 'right' ? x - w + 4 : a === 'left' ? x - 4 : x - w / 2;
            const keep = g.fillStyle;
            g.fillStyle = col.paper; g.fillRect(x0, y - h / 2, w, h); g.fillStyle = keep;
        }
        if (l.turn) { g.save(); g.translate(x, y); g.rotate(upright(-Math.PI / 2 + cam.base)); g.fillText(text, 0, 0); g.restore(); }
        else g.fillText(text, x, y);
    }
    if ('letterSpacing' in g) g.letterSpacing = '0px';
    g.globalAlpha = 1;
}

/** Where the sun is now, roughly, for wherever the visitor is: azimuth from north, and height. */
export function sunNow(date = new Date()) {
    const h = date.getHours() + date.getMinutes() / 60;
    if (h < 6 || h > 18.5) return null;
    const k = (h - 6) / 12.5;
    return { az: (90 + k * 180) * Math.PI / 180, alt: Math.max(0.12, Math.sin(Math.PI * k)) * 1.05 };
}

/** Sunlight through the shoji along the south, falling across the mats, with the lattice's shadow in it. */
export function drawSun(g, cam, sun, col, fade) {
    fade *= 1 - Math.min(1, cam.near * 2);
    if (!sun || fade <= 0) return;
    const into = [-Math.sin(sun.az), Math.cos(sun.az)];     // the way the light travels across the floor
    if (into[1] >= -0.05) return;                           // the sun is behind the house
    const L = Math.min(4, 2 / Math.tan(sun.alt)), d = [into[0] * L, into[1] * L];
    const poly = [[0, 5], [10, 5], [10 + d[0], 5 + d[1]], [0 + d[0], 5 + d[1]]];
    if (!ok(...poly.map(([x, y]) => cam.project(x, y)), ...[[0, 1], [10, 1]].map(([x, y]) => cam.project(x, y)))) return;
    g.save();
    // Only the rooms take the light; the corridor wall stops it.
    g.beginPath();
    for (const [x, y] of [[0, 1], [10, 1], [10, 5], [0, 5]].map(([x, y]) => cam.project(x, y))) g.lineTo(x, y);
    g.closePath(); g.clip();
    g.beginPath();
    for (const [x, y] of poly.map(([x, y]) => cam.project(x, y))) g.lineTo(x, y);
    g.closePath();
    g.globalAlpha = 0.14 * fade; g.fillStyle = col.wash; g.fill();
    // The shoji's bars, as lines of shadow running with the light.
    g.globalAlpha = 0.22 * fade; g.strokeStyle = col.accent; g.lineWidth = 0.6;
    for (let x = 0.45; x < 10; x += 0.45) {
        const [ax, ay] = cam.project(x, 5), [bx, by] = cam.project(x + d[0], 5 + d[1]);
        g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
    }
    for (let v = 0.25; v < 1; v += 0.25) {
        const [ax, ay] = cam.project(d[0] * v, 5 + d[1] * v), [bx, by] = cam.project(10 + d[0] * v, 5 + d[1] * v);
        g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
    }
    g.restore();
}

/** A compass at the house's north-east corner, with today's sun path and where the sun is now. */
export function drawCompass(g, cam, sun, col, fade) {
    fade *= 1 - Math.min(1, cam.near * 3);
    if (fade <= 0) return;
    const c = [11.25, -0.55], r = 0.42, R = r * 1.8;
    // Only when all of it is in front of the camera (on the way down into the house it may not be).
    if (!ok(...[[-R, -R], [R, -R], [R, R], [-R, R]].map(([x, y]) => cam.project(c[0] + x, c[1] + y)))) return;
    g.save(); g.globalAlpha = fade;
    const pts = n => Array.from({ length: n + 1 }, (_, i) => i / n);
    g.strokeStyle = col.soft; g.lineWidth = 0.8;
    g.beginPath(); for (const k of pts(48)) { const [x, y] = cam.project(c[0] + Math.cos(k * Math.PI * 2) * r, c[1] + Math.sin(k * Math.PI * 2) * r); g.lineTo(x, y); } g.stroke();
    // North: a needle, ink, and the letter.
    const [nx, ny] = cam.project(c[0], c[1] - r * 1.25), [sx, sy] = cam.project(c[0], c[1] + r * 0.6), [lx, ly] = cam.project(c[0] - 0.09, c[1]), [rx, ry] = cam.project(c[0] + 0.09, c[1]);
    g.fillStyle = col.ink; g.beginPath(); g.moveTo(nx, ny); g.lineTo(rx, ry); g.lineTo(sx, sy); g.lineTo(lx, ly); g.closePath(); g.fill();
    const [tx, ty] = cam.project(c[0], c[1] - r * 1.65);
    g.font = `400 10px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', tx, ty);
    // The sun's path from east to west through the south, and the sun.
    g.setLineDash([2, 3]); g.strokeStyle = col.accent; g.beginPath();
    for (const k of pts(24)) { const a = (90 + k * 180) * Math.PI / 180, [x, y] = cam.project(c[0] + Math.sin(a) * r * 1.35, c[1] - Math.cos(a) * r * 1.35); g.lineTo(x, y); }
    g.stroke(); g.setLineDash([]);
    if (sun) { const [x, y] = cam.project(c[0] + Math.sin(sun.az) * r * 1.35, c[1] - Math.cos(sun.az) * r * 1.35); g.fillStyle = col.accent; g.beginPath(); g.arc(x, y, 3.5, 0, Math.PI * 2); g.fill(); }
    g.restore();
}

/**
 * A room standing up: its four walls hinge up off the paper, one after another,
 * like a box folded up from its net. `hinge[i]` is 0 (flat, folded out) to 1 (upright);
 * `open` slides the doors in the north wall apart.
 */
export function drawStanding(g, cam, r, hinge, open, lift, col) {
    if (lift <= 0.002) return;
    const H = WALL_H;
    const walls = wallsOf(r).map((w, i) => {
        const th = hinge[i] * Math.PI / 2;
        const top = p => [p[0] + w.n[0] * H * Math.cos(th), p[1] + w.n[1] * H * Math.cos(th), H * Math.sin(th)];
        const at = (u, v) => { const bx = w.a[0] + (w.b[0] - w.a[0]) * u, by = w.a[1] + (w.b[1] - w.a[1]) * u; const t = top([bx, by]); return [bx + (t[0] - bx) * v, by + (t[1] - by) * v, t[2] * v]; };
        const mid = at(0.5, 0.5);
        return { w, at, th, depth: cam.depth(...mid) };
    }).sort((a, b) => a.depth - b.depth);
    g.save();
    g.lineJoin = 'round';
    for (const { w, at } of walls) {
        const P = (u, v) => cam.project(...at(u, v));
        const quad = [P(0, 0), P(1, 0), P(1, 1), P(0, 1)];
        if (!ok(...quad)) continue;
        g.globalAlpha = Math.min(1, lift * 1.4);
        g.beginPath(); quad.forEach(([x, y]) => g.lineTo(x, y)); g.closePath();
        g.fillStyle = col.paper;
        if (w.door && open > 0.01) {
            // Paper either side of the open door; the gap is left for what's behind it.
            const len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), gap = (open * 0.92) / len;
            for (const [u0, u1] of [[0, 0.5 - gap], [0.5 + gap, 1]]) {
                const side = [P(u0, 0), P(u1, 0), P(u1, 1), P(u0, 1)];
                if (!ok(...side)) continue;
                g.beginPath(); side.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); g.fill();
            }
            g.beginPath(); quad.forEach(([x, y]) => g.lineTo(x, y)); g.closePath();
        } else g.fill();
        g.strokeStyle = col.ink; g.lineWidth = 1.2; g.stroke();
        const line = (u0, v0, u1, v1, wdt = 0.7, c = col.ink) => { const A = P(u0, v0), B = P(u1, v1); if (!ok(A, B)) return; const [ax, ay] = A, [bx, by] = B; g.strokeStyle = c; g.lineWidth = wdt; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); };
        const len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
        if (w.type === 'shoji') {
            // A paper screen: a grid of light bars over a low wooden kick-board.
            for (let u = 0.45; u < len; u += 0.45) line(u / len, 0.12, u / len, 1, 0.5, col.soft);
            for (let v = 0.12; v < 1; v += 0.17) line(0, v, 1, v, 0.5, col.soft);
            line(0, 0.12, 1, 0.12, 0.9);
        } else if (w.type === 'fusuma') {
            // Sliding panels, each with a round recessed pull; the middle two slide apart in a door.
            const n = Math.max(2, Math.round(len / 0.95)), pw = 1 / n;
            for (let i = 0; i < n; i++) {
                let u0 = i * pw;
                if (w.door && n >= 3) { const mid = (n - 1) / 2; if (i === Math.floor(mid)) u0 -= open * pw * 0.92; if (i === Math.ceil(mid) && n % 2 === 0) u0 += open * pw * 0.92; }
                line(u0, 0, u0, 1, 0.6, col.soft); line(u0 + pw, 0, u0 + pw, 1, 0.6, col.soft);
                const hp = P(u0 + pw * (i % 2 ? 0.15 : 0.85), 0.45);
                if (!hp) continue;
                g.beginPath(); g.arc(hp[0], hp[1], 2.2 + 5 * (cam.near || 0), 0, Math.PI * 2); g.strokeStyle = col.soft; g.lineWidth = 0.6; g.stroke();
            }
            line(0, 0.92, 1, 0.92, 0.5, col.soft);
        } else {
            line(0, 0.07, 1, 0.07, 0.5, col.soft);
        }
    }
    g.restore();
}

/** The drafting crosshair, snapped to a wall when it's close to one, with where you are in metres. */
export function drawCrosshair(g, cam, ptr, snap, col, info) {
    if (!ptr) return;
    const [x, y] = snap ? snap.at : [ptr.x, ptr.y];
    g.save();
    g.strokeStyle = col.ink; g.globalAlpha = 0.16; g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, Math.round(y) + 0.5); g.lineTo(cam.w, Math.round(y) + 0.5); g.moveTo(Math.round(x) + 0.5, 0); g.lineTo(Math.round(x) + 0.5, cam.h); g.stroke();
    g.globalAlpha = 1; g.strokeStyle = snap ? col.accent : col.ink; g.lineWidth = 1;
    g.strokeRect(Math.round(x) - 3.5, Math.round(y) - 3.5, 7, 7);
    g.font = `400 10px ${MONO}`; g.textAlign = 'left'; g.textBaseline = 'top';
    if ('letterSpacing' in g) g.letterSpacing = '0.06em';
    const w = Math.max(...info.map(l => g.measureText(l).width)) + 10;
    g.fillStyle = col.paper; g.globalAlpha = 0.92; g.fillRect(x + 7, y + 6, w, info.length * 13 + 6); g.globalAlpha = 1;
    g.fillStyle = snap ? col.accent : col.soft;
    info.forEach((line, i) => g.fillText(line, x + 12, y + 10 + i * 13));
    g.restore();
}

/**
 * A tree in the garden standing up off the paper, as a pop-up book's cut-out: the plum
 * tree of plum.js in elevation, always facing you, its blossoms the papers (`blooms`,
 * from plum.js; the five it always had until the record comes). `lift` is 0 (flat on
 * the plan) to 1 (standing). Returns where two points across its crown are on screen,
 * so the research page can take the same tree up in the same place.
 */
export function drawTree(g, cam, t, lift, col, blooms) {
    if (lift <= 0.002) return null;
    const H = t.r * 2.6 * lift, R = cam.R || [1, 0, 0];
    const s = H / 2.05;
    // A point on the cut-out, in tree units: `u` across it (facing the camera), `v` up it.
    const P = (u, v) => cam.project(t.x + R[0] * u * s, t.y + R[1] * u * s, v * s * lift);
    g.save(); g.globalAlpha = Math.min(1, lift * 1.4); g.lineCap = 'round'; g.lineJoin = 'round';
    RUNS.forEach((run, i) => {
        const q = run.map(([u, v]) => P(u, v));
        if (!ok(...q)) return;
        g.strokeStyle = col.ink; g.lineWidth = i ? STROKE.branch : STROKE.trunk;
        g.beginPath(); q.forEach(([x, y]) => g.lineTo(x, y)); g.stroke();
    });
    (blooms || bloomsOf()).forEach(b => {
        const c = P(b.u, b.v), e = P(b.u + PETAL, b.v);
        if (!ok(c, e)) return;
        const rr = Math.max(1.2, Math.hypot(e[0] - c[0], e[1] - c[1])), red = b.kind !== 'white';
        // Off the wood, it hangs on a short stem.
        const w = nearestWood(b.u, b.v), foot = w.d > 0.02 && P(...w.at);
        if (foot) { g.strokeStyle = col.ink; g.lineWidth = 1; g.beginPath(); g.moveTo(...foot); g.lineTo(...c); g.stroke(); }
        g.fillStyle = red ? col.accent : col.paper; g.strokeStyle = red ? col.accent : col.ink; g.lineWidth = 0.8;
        if (b.kind === 'bud') { g.beginPath(); g.ellipse(c[0], c[1], rr * 0.75, rr * 1.1, 0, 0, Math.PI * 2); g.fill(); g.stroke(); return; }
        // Five petals round a heart, as in the painting.
        for (const [x, y] of petals(c[0], c[1], rr, b.spin)) { g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill(); g.stroke(); }
    });
    g.restore();
    const [a, b] = CROWN.map(([u, v]) => P(u, v));
    return a && b ? { a, b } : null;
}

/**
 * Plum petals let go of the tree, `k` seconds after they're loosed. Going in (`toward` you)
 * they drift across the gap to where you sit, swelling as they near, so the last ones pass
 * by your face; coming out they fall away from you and settle on the moss under the tree.
 * One is red, like the one red blossom. Each is a flat oval, turning as it falls.
 */
export function drawPetals(g, cam, t, k, col, toward) {
    if (k <= 0) return;
    const C = cam.C, R = cam.R || [1, 0, 0];
    g.save();
    for (let i = 0; i < 14; i++) {
        const h = (n => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1);
        const delay = h(1) * 1.1 + (toward ? 0 : 0.2), dur = 1.5 + h(2) * 0.9, p = (k - delay) / dur;
        if (p <= 0 || p >= 1) continue;
        // Off the crown, somewhere across it and up it.
        const u = (h(3) - 0.5) * t.r * 1.6, v = t.r * (1.55 + h(4) * 0.9);
        const a = [t.x + R[0] * u, t.y + R[1] * u, v];
        // To just beside your eye, or down onto the ground under the tree.
        const side = (h(5) - 0.5) * 0.9, b = toward
            ? [C[0] + (t.x - C[0]) * 0.12 + R[0] * side, C[1] + (t.y - C[1]) * 0.12 + R[1] * side, C[2] - 0.15 + h(6) * 0.3]
            : [t.x + R[0] * (u * 1.4 + side), t.y + R[1] * (u * 1.4 + side) + 0.25, 0];
        const e = toward ? p * p * (3 - 2 * p) : p, sway = Math.sin(p * 9 + i) * 0.12 * (1 - p * 0.5);
        const x = a[0] + (b[0] - a[0]) * e + R[0] * sway, y = a[1] + (b[1] - a[1]) * e + R[1] * sway, z = a[2] + (b[2] - a[2]) * e;
        const c = cam.project(x, y, z), edge = cam.project(x + R[0] * 0.03, y + R[1] * 0.03, z);
        if (!ok(c, edge) || -cam.depth(x, y, z) < 0.12) continue;   // past your face, or behind you
        const rr = Math.hypot(edge[0] - c[0], edge[1] - c[1]);
        if (rr < 0.4 || rr > 400) continue;
        g.globalAlpha = Math.min(1, p * 6, (1 - p) * 5);
        g.beginPath(); g.ellipse(c[0], c[1], rr, rr * (0.35 + 0.35 * Math.abs(Math.cos(p * 7 + i))), p * 5 + i, 0, Math.PI * 2);
        const red = i === 3;
        g.fillStyle = red ? col.accent : col.paper; g.fill();
        g.strokeStyle = red ? col.accent : col.ink; g.lineWidth = Math.min(1.4, 0.6 + rr * 0.02); g.stroke();
    }
    g.restore();
}

/** A room under the pointer: its outline in full ink, and the faintest wash, so you can see what a click would choose. */
export function drawHot(g, cam, r, k, col) {
    if (!r || k <= 0.01) return;
    g.save();
    if (r.tree) {
        // A tree: the circle of its crown.
        const q = Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * Math.PI * 2; return cam.project(r.tree.x + Math.cos(a) * r.tree.r * 1.08, r.tree.y + Math.sin(a) * r.tree.r * 1.08); });
        if (!ok(...q)) { g.restore(); return; }
        g.beginPath(); q.forEach(([x, y]) => g.lineTo(x, y)); g.closePath();
        g.globalAlpha = 0.06 * k; g.fillStyle = col.accent; g.fill();
        g.globalAlpha = k; g.strokeStyle = col.ink; g.lineWidth = 2; g.stroke();
        g.restore(); return;
    }
    if (!floor(g, cam, [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]])) { g.restore(); return; }
    g.globalAlpha = 0.06 * k; g.fillStyle = col.accent; g.fill();
    g.globalAlpha = k; g.strokeStyle = col.ink; g.lineWidth = 2; g.stroke();
    g.restore();
}

/**
 * The way in, drawn as architects draw circulation: a dashed line from the
 * entry along the corridor to a room's door, with footsteps along it.
 * `k` is how far along it is drawn, 0 to 1.
 */
export function drawRoute(g, cam, route, k, col) {
    if (k <= 0) return;
    let total = 0;
    const segs = route.slice(1).map((b, i) => { const a = route[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); total += L; return { a, b, L }; });
    let left = total * k;
    g.save();
    g.strokeStyle = col.accent; g.fillStyle = col.accent; g.lineWidth = 1.4; g.setLineDash([6, 5]);
    g.beginPath();
    let pen = false, walked = 0;
    const to = q => { if (!q) { pen = false; return; } if (pen) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); pen = true; };
    to(cam.project(...route[0]));
    const steps = [];
    for (const { a, b, L } of segs) {
        if (left <= 0) break;
        const t = Math.min(1, left / L), n = Math.max(1, Math.ceil(L * t / 0.2));
        for (let j = 1; j <= n; j++) to(cam.project(a[0] + (b[0] - a[0]) * t * j / n, a[1] + (b[1] - a[1]) * t * j / n));
        // A footstep every 0.42 u, left and right of the line.
        const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
        for (let s = Math.ceil(walked / 0.42) * 0.42 - walked; s <= L * t; s += 0.42) {
            const i = Math.round((walked + s) / 0.42), side = i % 2 ? 1 : -1;
            steps.push([a[0] + ux * s - uy * side * 0.12, a[1] + uy * s + ux * side * 0.12, ux, uy]);
        }
        walked += L; left -= L;
    }
    g.stroke();
    g.setLineDash([]);
    for (const [x, y, ux, uy] of steps) {
        const pts = [[-0.07, -0.035], [0.07, -0.035], [0.07, 0.035], [-0.07, 0.035]].map(([u, v]) => cam.project(x + ux * u - uy * v, y + uy * u + ux * v));
        if (!ok(...pts)) continue;
        g.beginPath(); pts.forEach(([px, py]) => g.lineTo(px, py)); g.closePath(); g.globalAlpha = 0.7; g.fill(); g.globalAlpha = 1;
    }
    g.restore();
}

/**
 * The doorway, once its door slides: the work in colour, seen through the gap,
 * and warm light from it spilling across the corridor floor. Everything around
 * it stays drawing.
 */
export function drawDoorway(g, cam, door, img, open, col) {
    if (open <= 0.01 || !img || !img.complete || !img.naturalWidth) return;
    // A door slides open from the middle; a view between veranda posts has no door, so the picture fades in across all of it.
    const { x, y, half, h } = door, w = door.fade ? half : half * open;
    // `dir` is the way you face going in; along the wall is across it. A north door faces south.
    const [dx, dy] = door.dir || [0, 1], ax = -dy, ay = dx;
    const at = (u, back) => [x + ax * u - dx * back, y + ay * u - dy * back];
    // Light on the floor in front of the door, on the side you come from.
    g.save();
    if (floor(g, cam, [at(-w, 0), at(w, 0), at(w * 1.6, 0.9), at(-w * 1.6, 0.9)])) { g.globalAlpha = 0.16 * open; g.fillStyle = col.wash; g.fill(); }
    g.restore();
    const q = [[...at(-w, 0), 0], [...at(w, 0), 0], [...at(w, 0), h], [...at(-w, 0), h]].map(p => cam.project(...p));
    // What's beyond the door is the work as you'll see it once inside, at full size: the gap only reveals it.
    // In the doorway or through it, it's all there is.
    const through = (cam.C[0] - x) * dx + (cam.C[1] - y) * dy > -0.15 || !ok(...q);
    g.save();
    if (!through) { g.beginPath(); q.forEach(([px, py]) => g.lineTo(px, py)); g.closePath(); g.clip(); }
    if (door.fade) g.globalAlpha = Math.min(1, open);
    g.drawImage(img, ...cover(img, 0, 0, cam.w, cam.h));
    g.restore();
    if (through) return;
    g.strokeStyle = col.ink; g.lineWidth = 1.2;
    g.beginPath(); q.forEach(([px, py]) => g.lineTo(px, py)); g.closePath(); g.stroke();
}

/** Where to draw an image so it covers a box, cropping what spills over. */
function cover(img, x, y, w, h) {
    const s = Math.max(w / img.naturalWidth, h / img.naturalHeight), iw = img.naturalWidth * s, ih = img.naturalHeight * s;
    return [x + (w - iw) / 2, y + (h - ih) / 2, iw, ih];
}
