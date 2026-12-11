// Drawing the plan: lines drawn in as if by a pen, the sun across the mats,
// rooms standing up as paper walls, the crosshair, the compass. Its measures are in
// style.js; its words are set by labels.js.
import { WALL_H, HOUSE } from './house.js?v=963db3e4c2';
import { STYLE, ease, textUp, MONO } from './style.js?v=f41f4be3a1';
import { wallsOf } from './geometry.js?v=b23209b225';
import { RUNS, STROKE, PETAL, CROWN, blossoms as bloomsOf, petals, nearestWood } from '../plum.js?v=be462d8a49';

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

/**
 * The whole plan. `room(id)` says how present a room's own lines are (dimmed when another stands up).
 * `handover`, during the first visit's brushwork (brush.js): the walls the brush becomes are left
 * to it until it's done (`handover.done`), and then drawn whole.
 */
export function drawPlan(g, cam, art, T, col, room, handover = null) {
    const z = cam.zoom.v;
    g.lineCap = 'square'; g.lineJoin = 'miter';
    for (const p of art.paths) {
        if (p.morph && handover && !handover.done) continue;
        const v = (T - p.t) / p.d;
        let f = p.morph && handover ? 1 : ease(v), q = p, a = 1;
        if (f <= 0) continue;
        if ((p.lay || p.slide) && v < 1.3) [q, a, f] = [settling(p, v), Math.min(1, v * 3), 1];
        const st = STYLE[p.kind];
        if (st.from && cam.ppu * z < st.from) continue;   // a detail drawn only from this scale up (px per u)
        g.globalAlpha = (st.alpha ?? 1) * a * (p.room ? room(p.room) : room(null));
        g.strokeStyle = g.fillStyle = col[st.ink];
        g.lineWidth = st.world ? Math.min(st.world * cam.ppu * z, cam.near > 0.2 ? 3 : 1e9) : st.px * Math.min(1.8, Math.sqrt(z));
        g.setLineDash(p.dash ? p.dash.map(d => d * Math.min(1.6, Math.sqrt(z))) : []);
        partial(g, cam, q, f);
        if (st.fill && f >= 1 && cam.near < 0.2) { g.closePath(); g.fill(); } else g.stroke();
    }
    g.setLineDash([]);
    g.globalAlpha = 1;
}

/**
 * A path on its way into place, `v` of the way through its time (1.3 once settled).
 * A mat (`lay`) is set down from a little above: it comes in larger and settles to its size.
 * A shoji panel (`slide`) runs along its track, slowing with the friction but still moving when
 * it meets the stop, so it knocks and gives back a hair before it rests.
 */
function settling(p, v) {
    let pts;
    if (p.lay) {
        const s = 1 + 0.08 * Math.pow(1 - Math.min(1, v), 2);
        pts = p.pts.map(([x, y]) => [p.lay.x + (x - p.lay.x) * s, p.lay.y + (y - p.lay.y) * s]);
    } else {
        const k = Math.min(1, v), r = Math.max(0, Math.min(1, (v - 1) / 0.3));
        const off = p.slide * (1 - k) * (1 - 0.7 * k) - p.slide * 0.035 * Math.sin(Math.PI * r) * (1 - r);
        // Kept between the end walls while it's still stacked behind its neighbour.
        pts = p.pts.map(([x, y]) => [Math.max(0, Math.min(HOUSE.w, x + off)), y]);
    }
    return { ...p, pts, len: Infinity };   // drawn whole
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

/** Pressing the compass: how the needle spins, and the ink that rings out from it. */
export const RECENTRE = { turns: 2, spin: 1.15, wobble: 0.32, rings: 3, ringGap: 0.13, ringFor: 1.6, done: 2.4 };

/** The needle's turn (radians) `s` seconds after the press: whirled round, slowing, swinging past north and settling. */
function needleTurn(s) {
    if (s === null || s < 0 || s > RECENTRE.done) return 0;
    const R = RECENTRE, p = Math.min(1, s / R.spin), u = Math.max(0, s - R.spin);
    return R.turns * Math.PI * 2 * (1 - Math.pow(1 - p, 3)) + R.wobble * Math.sin(u * 13) * Math.exp(-u * 4.5);
}

/**
 * Rings of vermilion ink running out from the compass across the whole sheet, `s` seconds after
 * it's pressed, as from a stone dropped in still water: each brushed, a little uneven, thick and
 * wet where it starts and thinning to nothing as it reaches the edges. The first leaves a faint wash.
 */
export function drawRipple(g, cam, s, col) {
    const R = RECENTRE, C = HOUSE.compass, q = cam.project(C.x, C.y);
    if (!q || s < 0 || s > R.ringFor + R.ringGap * R.rings) return;
    const far = Math.hypot(Math.max(q[0], cam.w - q[0]), Math.max(q[1], cam.h - q[1]));
    g.save();
    g.strokeStyle = g.fillStyle = col.accent;
    for (let k = 0; k < R.rings; k++) {
        const p = (s - k * R.ringGap) / R.ringFor;
        if (p <= 0 || p >= 1) continue;
        const e = 1 - Math.pow(1 - p, 2.2), rad = 14 + e * far * (1 - k * 0.12);
        g.beginPath();
        for (let i = 0; i <= 96; i++) {
            const t = (i / 96) * Math.PI * 2, w = 1 + 0.018 * Math.sin(t * 5 + k * 2) + 0.01 * Math.sin(t * 11 + k);
            g.lineTo(q[0] + Math.cos(t) * rad * w, q[1] + Math.sin(t) * rad * w);
        }
        g.closePath();
        if (k === 0) { g.globalAlpha = 0.07 * (1 - p); g.fill(); }
        g.globalAlpha = 0.85 * Math.pow(1 - p, 1.3);
        g.lineWidth = (k === 0 ? 5 : 2.5) * (1 - p) + 0.6;
        g.stroke();
    }
    g.restore();
}

/** A compass at the house's north-east corner, with today's sun path and where the sun is now. */
export function drawCompass(g, cam, sun, col, fade, spin = null) {
    fade *= 1 - Math.min(1, cam.near * 3);
    if (fade <= 0) return;
    const c = [HOUSE.compass.x, HOUSE.compass.y], r = HOUSE.compass.r, R = r * HOUSE.compass.reach;
    // Only when all of it is in front of the camera (on the way down into the house it may not be).
    if (!ok(...[[-R, -R], [R, -R], [R, R], [-R, R]].map(([x, y]) => cam.project(c[0] + x, c[1] + y)))) return;
    g.save(); g.globalAlpha = fade;
    const pts = n => Array.from({ length: n + 1 }, (_, i) => i / n);
    g.strokeStyle = col.soft; g.lineWidth = 0.8;
    g.beginPath(); for (const k of pts(48)) { const [x, y] = cam.project(c[0] + Math.cos(k * Math.PI * 2) * r, c[1] + Math.sin(k * Math.PI * 2) * r); g.lineTo(x, y); } g.stroke();
    // North: a needle, ink, and the letter.
    // Pressed, the needle spins and swings back to north (`spin`: seconds since the press).
    const a = needleTurn(spin), ca = Math.cos(a), sa = Math.sin(a), at = (dx, dy) => cam.project(c[0] + dx * ca - dy * sa, c[1] + dx * sa + dy * ca);
    const [nx, ny] = at(0, -r * 1.25), [sx, sy] = at(0, r * 0.6), [lx, ly] = at(-0.09, 0), [rx, ry] = at(0.09, 0);
    g.fillStyle = col.ink; g.beginPath(); g.moveTo(nx, ny); g.lineTo(rx, ry); g.lineTo(sx, sy); g.lineTo(lx, ly); g.closePath(); g.fill();
    const [tx, ty] = cam.project(c[0], c[1] - r * 1.65);
    g.font = `400 ${Math.round(10 * textUp(cam.ppu * cam.zoom.v))}px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', tx, ty);
    // The sun's path from east to west through the south, and the sun.
    g.setLineDash([2, 3]); g.strokeStyle = col.accent; g.beginPath();
    for (const k of pts(24)) { const a = (90 + k * 180) * Math.PI / 180, [x, y] = cam.project(c[0] + Math.sin(a) * r * 1.35, c[1] - Math.cos(a) * r * 1.35); g.lineTo(x, y); }
    g.stroke(); g.setLineDash([]);
    if (sun) { const [x, y] = cam.project(c[0] + Math.sin(sun.az) * r * 1.35, c[1] - Math.cos(sun.az) * r * 1.35); g.fillStyle = col.accent; g.beginPath(); g.arc(x, y, 3.5, 0, Math.PI * 2); g.fill(); }
    g.restore();
}

/** Where the sound dial's needle points for a level `k` (0 to 1): from its stop, 135° left of north, round through north to 135° right. */
export const dialAngle = k => (-0.75 + 1.5 * k) * Math.PI;

/**
 * The sound dial, below the compass and drawn like it: its ring; a scale of ticks round its top,
 * growing toward loud; an ink needle on how loud the house is; and outside the ring, dashed in
 * vermilion as the compass has the sun's path, the arc from quiet up to that level. Turned right
 * down, the needle rests on its stop, the arc is gone and its word goes pale. `k` is where the
 * needle is now (it swings there, plan.js); `focus` rings it for the keyboard.
 */
export function drawDial(g, cam, col, fade, k, on, focus) {
    fade *= 1 - Math.min(1, cam.near * 3);
    if (fade <= 0) return;
    const D = HOUSE.dial, r = D.r, R = r * D.reach;
    if (!ok(...[[-R, -R], [R, -R], [R, R], [-R, R]].map(([x, y]) => cam.project(D.x + x, D.y + y)))) return;
    // Unlike the compass it isn't turned with the plan (on a tall screen the plan lies turned, plan.js):
    // its scale stays the right way up on the screen. `turn` is how far round the plan's north is.
    const [cx, cy] = cam.project(D.x, D.y), [ux, uy] = cam.project(D.x, D.y - 1), turn = Math.atan2(ux - cx, cy - uy);
    const at = (a, rr) => cam.project(D.x + Math.sin(a - turn) * rr, D.y - Math.cos(a - turn) * rr);   // `a` from the screen's up, clockwise
    const pts = n => Array.from({ length: n + 1 }, (_, i) => i / n);
    g.save(); g.globalAlpha = fade;
    g.strokeStyle = col.soft; g.lineWidth = 0.8;
    g.beginPath(); for (const t of pts(48)) g.lineTo(...at(t * Math.PI * 2, r)); g.stroke();
    // The scale: nine ticks, each a little longer than the last, from quiet to loud.
    for (const t of pts(8)) {
        const a = dialAngle(t), len = r * (0.1 + 0.2 * t);
        g.beginPath(); g.moveTo(...at(a, r * 0.92 - len)); g.lineTo(...at(a, r * 0.92)); g.stroke();
    }
    // How loud: the arc up to it, dashed in vermilion outside the ring.
    if (on && k > 0.005) {
        g.setLineDash([2, 3]); g.strokeStyle = col.accent; g.beginPath();
        for (const t of pts(24)) g.lineTo(...at(dialAngle(t * k), r * 1.35));
        g.stroke(); g.setLineDash([]);
    }
    // The needle, as the compass's: ink, its point out past the ring.
    const a = dialAngle(Math.max(0, Math.min(1, k))) - turn, ca = Math.cos(a), sa = Math.sin(a);
    const P = (dx, dy) => cam.project(D.x + dx * ca - dy * sa, D.y + dx * sa + dy * ca);
    const [nx, ny] = P(0, -r * 1.15), [sx, sy] = P(0, r * 0.5), [lx, ly] = P(-0.08, 0), [rx, ry] = P(0.08, 0);
    g.fillStyle = col.ink; g.beginPath(); g.moveTo(nx, ny); g.lineTo(rx, ry); g.lineTo(sx, sy); g.lineTo(lx, ly); g.closePath(); g.fill();
    // Its word, at its foot, in the gap of the scale: 音, sound.
    const [tx, ty] = at(Math.PI, r * 1.65);
    g.fillStyle = on ? col.ink : col.soft;
    g.font = `400 ${Math.round(10 * textUp(cam.ppu * cam.zoom.v))}px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('音', tx, ty);
    // Focused from the keyboard: a vermilion ring round it, open at its foot for its word.
    if (focus) { g.strokeStyle = col.accent; g.lineWidth = 1.2; g.beginPath(); for (const t of pts(48)) g.lineTo(...at(Math.PI + 0.42 + t * (Math.PI * 2 - 0.84), r * 1.6)); g.stroke(); }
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

/** How a petal drifts off the plum tree now and then (plan.js chooses when). */
export const DRIFT = { every: [14, 28], fly: 5.5, rest: 1.4, wind: [1.15, 0.22], size: 0.05 };

/**
 * One petal drifting off the plum tree on the plan, `s` seconds after it let go of blossom
 * `from` (in u): carried east on the breeze, swaying and turning over as it goes, then lying on
 * the ground a moment before it's gone. Ink outline on paper, flat, like the tree.
 */
export function drawDrift(g, cam, from, s, col, seed = 0) {
    const D = DRIFT, p = Math.min(1, s / D.fly);
    if (s < 0 || s > D.fly + D.rest) return;
    const e = 1 - Math.pow(1 - p, 1.6), sway = Math.sin(p * 10 + seed) * 0.12 * (1 - p);
    const x = from[0] + D.wind[0] * e, y = from[1] + D.wind[1] * e + sway;
    const c = cam.project(x, y), edge = cam.project(x + D.size, y);
    if (!ok(c, edge)) return;
    const r = Math.max(1.6, Math.hypot(edge[0] - c[0], edge[1] - c[1])), turn = p < 1 ? Math.abs(Math.cos(p * 9 + seed)) : 0.7;
    g.save();
    g.globalAlpha = Math.min(1, s * 3, (D.fly + D.rest - s) / 0.6);
    g.beginPath(); g.ellipse(c[0], c[1], r, r * (0.3 + 0.5 * turn), p * 6 + seed, 0, Math.PI * 2);
    g.fillStyle = col.paper; g.fill(); g.strokeStyle = col.soft; g.lineWidth = 0.8; g.stroke();
    g.restore();
}

/** How moving round the house by keyboard feels: the ring's glide, the steps, the bump at a wall. */
export const KEYWALK = { glide: 0.45, steps: 0.6, stepEvery: 0.16, fade: 1.1, bump: 0.32 };

/** The ring's box round a room, in u: a little outside its walls, or round a tree's crown (`round`). */
export const focusBox = r => (r.tree
    ? { x: r.tree.x - r.tree.r * 1.3, y: r.tree.y - r.tree.r * 1.3, w: r.tree.r * 2.6, h: r.tree.r * 2.6, round: 1 }
    : { x: r.x - 0.14, y: r.y - 0.14, w: r.w + 0.28, h: r.h + 0.28, round: 0 });

/**
 * The room reached by keyboard: a red pencil ring drawn round it, over everything (a room standing
 * up included), the focus marked as an architect marks a revision, so it can't be missed.
 * `walk` is the move that brought it here: { from: box | null, s: seconds since } — the ring
 * slides over from the last room, overshooting a touch and settling, its dashes running as it
 * goes. `bump` (seconds since, or null) shakes it when there's no room that way, as against a wall.
 */
export function drawFocus(g, cam, r, k, col, walk = null, bump = null) {
    if (!r || k <= 0.01) return;
    const K = KEYWALK, to = focusBox(r);
    let b = to, run = 0;
    if (walk && walk.from && walk.s < K.glide) {
        const p = walk.s / K.glide, e = 1 + 2.2 * Math.pow(p - 1, 3) + 1.2 * Math.pow(p - 1, 2);   // out, past, and back
        const f = walk.from, m = (a, c) => a + (c - a) * e;
        b = { x: m(f.x, to.x), y: m(f.y, to.y), w: m(f.w, to.w), h: m(f.h, to.h), round: m(f.round, to.round) };
        run = walk.s * 60;
    }
    const q = [[b.x, b.y], [b.x + b.w, b.y + b.h]].map(([x, y]) => cam.project(x, y));
    if (!ok(...q)) return;
    let x0 = Math.min(q[0][0], q[1][0]), y0 = Math.min(q[0][1], q[1][1]);
    const w = Math.abs(q[1][0] - q[0][0]), h = Math.abs(q[1][1] - q[0][1]);
    if (bump !== null && bump < K.bump) { const u = bump / K.bump; x0 += Math.sin(u * 28) * 7 * (1 - u); }
    g.save();
    g.beginPath(); g.roundRect(x0, y0, w, h, (Math.min(w, h) / 2) * Math.max(0, Math.min(1, b.round)));
    g.globalAlpha = Math.min(1, k * 1.5); g.strokeStyle = col.accent; g.lineWidth = 2; g.setLineDash([8, 5]); g.lineDashOffset = -run; g.stroke();
    g.restore();
}

/**
 * Footsteps across the plan from the room you were on to the one you've moved to, as a walk
 * leaves them on a drawing: small inked prints, left and right, set down one after another
 * and fading behind you. `walk.a`, `walk.b`: where from and to (u); `s`: seconds since.
 */
export function drawSteps(g, cam, walk, col) {
    const K = KEYWALK;
    if (!walk || !walk.a || walk.s > K.steps + K.fade) return;
    const [ax, ay] = walk.a, [bx, by] = walk.b, L = Math.hypot(bx - ax, by - ay);
    if (L < 0.5) return;
    const n = Math.max(3, Math.min(9, Math.round(L / 0.55))), ux = (bx - ax) / L, uy = (by - ay) / L;
    g.save(); g.fillStyle = col.ink;
    for (let i = 1; i < n; i++) {
        const born = (i / n) * K.steps, age = walk.s - born;
        if (age < 0) break;
        const side = i % 2 ? 1 : -1, t = i / n;
        const c = cam.project(ax + (bx - ax) * t - uy * 0.09 * side, ay + (by - ay) * t + ux * 0.09 * side), e = cam.project(ax + (bx - ax) * t + ux * 0.07, ay + (by - ay) * t + uy * 0.07);
        if (!ok(c, e)) continue;
        const len = Math.max(2.5, Math.hypot(e[0] - c[0], e[1] - c[1]));
        g.globalAlpha = 0.55 * Math.min(1, age * 8) * Math.max(0, 1 - (age - 0.25) / K.fade);
        g.beginPath(); g.ellipse(c[0], c[1], len, len * 0.45, Math.atan2(e[1] - c[1], e[0] - c[0]), 0, Math.PI * 2); g.fill();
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
