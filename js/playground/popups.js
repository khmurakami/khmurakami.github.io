// What stands up when you hover a work, as the plum tree does: a paper cut-out of the work's own
// thing, rising off the plan with the room's lift and turned to face you. Experience is a game of
// riichi mahjong, so a low table rises with a hand of tiles stood on it; the Engawa is things on
// the veranda, so its paper crane and its cat get up. Drawn in the plan's ink on paper, with the
// one vermilion. A room asks for its cut-out by name, `pop` in house.js.

const ok = (...qs) => qs.every(Boolean);
const ease = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
/** A part's own share of the lift: it starts getting up at `from` and is up by `from + span`. */
const share = (lift, from, span) => ease((lift - from) / span);

/** The measures of each cut-out, in u at full lift. */
export const POP = {
    // How much taller a cut-out stands than the plan's pop-up view draws heights (it halves them), so it stands as drawn.
    stand: 1.8,
    // As tall as the plum tree stands (about 1.6 u), so each reads at a glance.
    mahjong: { table: { w: 2.3, h: 0.55, top: 0.09, leg: 0.16 }, tile: { w: 0.26, h: 0.3, gap: 0.04 }, hand: 7, red: 4, at: 0.8 },
    crane: { h: 1.2 },
    cat: { h: 0.75 },
    // Getting up in turn: the table, then its tiles one after another; the crane, then the cat.
    turns: { table: [0, 0.6], tiles: [0.35, 0.3, 0.07], crane: [0, 0.75], cat: [0.22, 0.78] },
    shadow: { alpha: 0.1, depth: 0.16, off: [0.05, 0.07] }   // the soft shadow each casts on the floor, in u
};

/** A soft shadow on the floor under a cut-out `w` u wide, darkening as it stands (`k`). */
function shadow(g, cam, x, y, w, k, col) {
    if (k <= 0.01) return;
    const S = POP.shadow, R = cam.R || [1, 0, 0], pts = [];
    for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2, u = Math.cos(a) * w * 0.55, d = Math.sin(a) * S.depth;
        const q = cam.project(x + S.off[0] + R[0] * u - R[1] * d, y + S.off[1] + R[1] * u + R[0] * d, 0);
        if (!q) return;
        pts.push(q);
    }
    g.save(); g.globalAlpha = S.alpha * k; g.fillStyle = col.ink;
    g.beginPath(); pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py))); g.closePath(); g.fill(); g.restore();
}
/** Covers a thing's flat symbol on the plan with paper as it gets up: it is the thing standing now. */
function lift0(g, cam, t, k, col) {
    if (k <= 0.01) return;
    const pts = t.r ? Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * Math.PI * 2; return [t.x + Math.cos(a) * t.r * 1.08, t.y + Math.sin(a) * t.r * 1.08]; })
        : [[t.x - 0.02, t.y - 0.02], [t.x + t.w + 0.02, t.y - 0.02], [t.x + t.w + 0.02, t.y + t.h + 0.02], [t.x - 0.02, t.y + t.h + 0.02]];
    const q = pts.map(([x, y]) => cam.project(x, y, 0));
    if (!ok(...q)) return;
    g.save(); g.globalAlpha = Math.min(1, k * 1.2); g.fillStyle = col.paper;
    g.beginPath(); q.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); g.restore();
}

/** A flat card standing at (x, y) in u, facing the camera: a point on it, `u` across and `v` up, in u. */
function card(cam, x, y, lift) {
    const R = cam.R || [1, 0, 0];
    return (u, v) => cam.project(x + R[0] * u, y + R[1] * u, Math.max(0, v) * lift * POP.stand);
}
/** Fills a shape on a card in paper (or `fill`) and inks its outline. */
function shape(g, P, pts, col, { fill = col.paper, line = col.ink, width = 1.2 } = {}) {
    const q = pts.map(([u, v]) => P(u, v));
    if (!ok(...q)) return false;
    g.beginPath(); q.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
    g.fillStyle = fill; g.fill(); g.strokeStyle = line; g.lineWidth = width; g.stroke();
    return true;
}

/** The mahjong table, its top a slab on short legs, and a hand of tiles stood along it one by one, one marked red. */
function mahjong(g, cam, r, lift, col) {
    // Low in the room, clear of its name.
    const M = POP.mahjong, T = M.table, W = POP.turns, cx = r.x + r.w / 2, cy = r.y + r.h * M.at;
    const kt = share(lift, ...W.table), P = card(cam, cx, cy, kt);
    const hw = T.w / 2, top = T.h, s = cam.scale;
    shadow(g, cam, cx, cy, T.w, kt, col);
    if (kt <= 0.01) return;
    // Legs, then the slab of the top.
    for (const x of [-hw + T.leg, hw - T.leg * 2]) shape(g, P, [[x, 0], [x + T.leg, 0], [x + T.leg, top - T.top], [x, top - T.top]], col);
    shape(g, P, [[-hw, top - T.top], [hw, top - T.top], [hw, top], [-hw, top]], col, { width: 1.4 });
    // The hand: each tile stood up on the table in turn, with its mark; the red one is the five that counts double.
    const n = M.hand, tw = M.tile.w, gap = M.tile.gap, x0 = -(n * tw + (n - 1) * gap) / 2;
    for (let i = 0; i < n; i++) {
        const ki = share(lift, W.tiles[0] + i * W.tiles[2], W.tiles[1]), th = M.tile.h * ki;
        if (ki <= 0.01) continue;
        const a = x0 + i * (tw + gap), red = i === M.red;
        if (!shape(g, P, [[a, top], [a + tw, top], [a + tw, top + th], [a, top + th]], col, { width: 1 })) continue;
        if (ki < 0.6) continue;   // its mark shows once it's up
        const c = P(a + tw / 2, top + th / 2), rr = Math.max(1, 0.035 * s * kt);
        if (!c) continue;
        if (red) { g.fillStyle = col.accent; g.beginPath(); g.arc(c[0], c[1], rr * 1.3, 0, Math.PI * 2); g.fill(); }
        else if (i % 3 === 0) { g.strokeStyle = col.ink; g.lineWidth = 0.9; g.beginPath(); g.arc(c[0], c[1], rr, 0, Math.PI * 2); g.stroke(); }
        else { const b = P(a + tw * 0.3, top + th * 0.25), e = P(a + tw * 0.3, top + th * 0.75), b2 = P(a + tw * 0.7, top + th * 0.25), e2 = P(a + tw * 0.7, top + th * 0.75);
            if (ok(b, e, b2, e2)) { g.strokeStyle = col.ink; g.lineWidth = 0.9; g.beginPath(); g.moveTo(...b); g.lineTo(...e); g.moveTo(...b2); g.lineTo(...e2); g.stroke(); } }
    }
}

// A paper crane seen from the side, as folded: the body, the tail raised behind, the one tall wing,
// and the long neck forward with its head bent down.
const CRANE = [[-0.3, 0.25], [0.3, 0.25], [0.62, 0.72], [0.22, 0.4], [0.04, 1.0], [-0.14, 0.4], [-0.52, 0.74], [-0.68, 0.6], [-0.5, 0.64], [-0.3, 0.25]];
// A cat sitting up, from the front: ears, round head, the body widening to its paws, and the tail curled round.
const CAT = [[-0.16, 0.62], [-0.2, 0.78], [-0.08, 0.68], [0.08, 0.68], [0.2, 0.78], [0.16, 0.62], [0.2, 0.48], [0.13, 0.4], [0.26, 0.16], [0.24, 0], [-0.24, 0], [-0.26, 0.16], [-0.13, 0.4], [-0.2, 0.48]];

/** The Engawa's things getting up off the veranda, each from its own place: the paper crane, then the cat. */
function veranda(g, cam, r, lift, col, things) {
    const at = kind => things.find(t => t.kind === kind), W = POP.turns;
    const crane = at('crane'), cat = at('cat');
    if (crane) {
        const k = POP.crane.h, kc = share(lift, ...W.crane), x = crane.x + crane.w / 2, y = crane.y + crane.h / 2, P = card(cam, x, y, kc);
        lift0(g, cam, crane, kc, col); shadow(g, cam, x, y, k * 0.9, kc, col);
        if (kc > 0.01) {
            shape(g, P, CRANE.map(([u, v]) => [u * k, v * k]), col, { fill: col.accent, line: col.accent });
            // Its fold, a crease in paper down the wing.
            const f = [[0.04, 1.0], [0.04, 0.3]].map(([u, v]) => P(u * k, v * k));
            if (ok(...f)) { g.strokeStyle = col.paper; g.lineWidth = 0.8; g.beginPath(); g.moveTo(...f[0]); g.lineTo(...f[1]); g.stroke(); }
        }
    }
    if (cat) {
        const k = POP.cat.h, kc = share(lift, ...W.cat), P = card(cam, cat.x, cat.y, kc), s = cam.scale;
        lift0(g, cam, cat, kc, col); shadow(g, cam, cat.x, cat.y, k * 0.6, kc, col);
        if (kc > 0.01) {
            shape(g, P, CAT.map(([u, v]) => [u * k, v * k]), col, { width: 1.3 });
            // The tail round its paws, and two eyes, closed, content.
            const tail = [[0.24, 0.04], [0.42, 0.06], [0.44, 0.22], [0.34, 0.3]].map(([u, v]) => P(u * k, v * k));
            if (ok(...tail)) { g.strokeStyle = col.ink; g.lineWidth = 1.3; g.beginPath(); g.moveTo(...tail[0]); g.bezierCurveTo(...tail[1], ...tail[2], ...tail[3]); g.stroke(); }
            for (const u of [-0.07, 0.07]) { const e = P(u * k, 0.6 * k), rr = Math.max(1, 0.018 * s * kc); if (e) { g.strokeStyle = col.ink; g.lineWidth = 1; g.beginPath(); g.arc(e[0], e[1], rr, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); } }
        }
    }
}

/** Draws a work's cut-out for room `r` at `lift` (0 flat on the plan, 1 stood up). */
export function drawPopup(g, cam, r, lift, col) {
    if (lift <= 0.002 || !r.pop) return;
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    if (r.pop === 'mahjong') mahjong(g, cam, r, lift, col);
    else if (r.pop === 'things') veranda(g, cam, r, lift, col, r.things || []);
    g.restore();
}
