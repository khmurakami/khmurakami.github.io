// What stands up when you hover a work, as the plum tree does: a paper cut-out of the work's own
// thing, rising off the plan with the room's lift and turned to face you. Experience is a game of
// riichi mahjong, so a low table rises with a hand of tiles stood on it; the Engawa is things on
// the veranda, so its paper crane and its cat get up; and the Station's own train rises off its
// rails, in place. Drawn in the plan's ink on paper, with the one vermilion. A room asks for its
// cut-out by name, `pop` in house.js.

import { TRAIN, panes } from '../train.js?v=c7043a730d';
import { HOUSE } from './house.js?v=ac1182790a';
import { trainOnPlan } from './geometry.js?v=63fa7911b2';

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
    turns: { table: [0, 0.6], tiles: [0.35, 0.3, 0.07], crane: [0, 0.75], cat: [0.22, 0.78], train: { pantograph: [0.6, 0.4] } },
    shadow: { alpha: 0.1, depth: 0.16, off: [0.05, 0.07] }   // the soft shadow each casts on the floor, in u
};

/**
 * What's heard as a place's thing gets up (foley.js): [the lift it's heard at, the sound, what
 * it's given]. Timed off the same turns as the drawing, so each sound comes as its part stands:
 * the table's knock, then each tile's click in turn; the crane's folds, then the cat's bell; the
 * train's pantograph as it meets the wire; the plum stirring, and the warbler once it's up; a
 * room's walls locking upright. Never past 0.97, so the last is heard though the lift only nears 1.
 */
export function risesOf(r) {
    const W = POP.turns, at = (from, span, f = 0.85) => Math.min(0.97, from + span * f);
    if (r.pop === 'mahjong') {
        const M = POP.mahjong;
        return [[at(...W.table, 0.7), 'pad'], ...Array.from({ length: M.hand }, (_, i) => [at(W.tiles[0] + i * W.tiles[2], W.tiles[1]), 'tile', i === M.red])];
    }
    if (r.pop === 'things') return [[at(...W.crane, 0.25), 'origami'], [at(...W.cat, 0.8), 'suzu']];
    if (r.pop === 'train') return [[at(...W.train.pantograph, 0.6), 'pantograph']];
    if (r.tree) return [[0.08, 'rustle'], [0.95, 'uguisu']];
    if (!r.spot && !r.gate) return [[0.95, 'crease']];
    return [];
}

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

// ── The station's train, standing up ───────────────────────────────────
// Not a cut-out: the plan's own train (trainOnPlan) rises straight up off its rails, in place and
// full length, as a paper model, the way a room's walls stand up. Each car is a box; only the
// faces turned to you are drawn, so it reads solid from any turn of the plan. Its measures are
// the station film's (train.js): heights are true to the train's width as drawn, and stand as
// drawn, as the cut-outs do (POP.stand).

/** The faces of a box in u, each wound the same way seen from outside: which side it is, and its corners. */
function boxFaces(x0, x1, y0, y1, z0, z1) {
    return [
        { side: 'top', pts: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]] },
        { side: 'e', pts: [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]] },
        { side: 'w', pts: [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]] },
        { side: 's', pts: [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]] },
        { side: 'n', pts: [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]] }
    ];
}
const area = q => q.reduce((a, p, i) => { const n = q[(i + 1) % q.length]; return a + p[0] * n[1] - n[0] * p[1]; }, 0);

/** Draws the faces of a box that are turned to you, filled and inked; calls `then` with each one drawn. */
function solid(g, cam, faces, col, { fill = col.paper, line = col.ink, width = 1.2, then } = {}) {
    const q = faces.map(f => f.pts.map(p => cam.project(...p)));
    if (!q.every(f => ok(...f))) return;
    const up = Math.sign(area(q[0]));   // the top is always turned to you; a face is if it winds the same way on screen
    faces.forEach((f, i) => {
        if (Math.sign(area(q[i])) !== up) return;
        g.beginPath(); q[i].forEach(([x, y], j) => (j ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
        g.fillStyle = fill; g.fill(); g.strokeStyle = line; g.lineWidth = width; g.stroke();
        if (then) then(f);
    });
}
/** A flat shape on a face, its corners in u, filled and inked. */
function plate(g, cam, pts, col, { fill = col.paper, line = col.ink, width = 0.7 } = {}) {
    const q = pts.map(p => cam.project(...p));
    if (!ok(...q)) return;
    g.beginPath(); q.forEach(([x, y], j) => (j ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
    g.fillStyle = fill; g.fill(); if (line) { g.strokeStyle = line; g.lineWidth = width; g.stroke(); }
}
/** A line between two points in u. */
function line3(g, cam, a, b, col, width = 1, ink = col.ink) {
    const p = cam.project(...a), q = cam.project(...b);
    if (!ok(p, q)) return;
    g.strokeStyle = ink; g.lineWidth = width; g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.stroke();
}

/** The station's train standing up off its rails, rising with the lift; last, the pantograph goes up to the wire. */
function train(g, cam, r, lift, col) {
    const T = TRAIN, L = trainOnPlan(HOUSE.station.train), { xl, xr, cx, kw } = L, kz = kw * lift * POP.stand, kp = share(lift, ...POP.turns.train.pantograph);
    const [y0, y1] = T.body, Z = h => h * kz, X = u => cx + u * kw;
    const glass = { fill: col.glass, width: 0.6 }, dark = { fill: col.ink, line: col.ink, width: 0.6 }, red = { fill: col.accent, line: null };
    const detail = lift > 0.35;   // the windows, doors and stripe come once it has some height to carry them
    // The car farther from you first.
    const cars = [...L.cars].sort((a, b) => cam.depth(cx, (a.front + a.rear) / 2, 0) - cam.depth(cx, (b.front + b.rear) / 2, 0));
    for (const c of cars) {
        const { at, front, rear, span: [d0, d1] } = c, Y = d => Math.min(rear, Math.max(front, at(d)));
        // Underneath: the bogies and the boxes slung under the floor, dark.
        for (const b of T.bogies.at) if (b - T.bogies.half >= d0) solid(g, cam, boxFaces(X(-T.bogies.halfWidth), X(T.bogies.halfWidth), Math.min(Y(b - T.bogies.half), Y(b + T.bogies.half)), Math.max(Y(b - T.bogies.half), Y(b + T.bogies.half)), Z(T.bogies.y[0]), Z(T.bogies.y[1])), col, dark);
        solid(g, cam, boxFaces(X(-1.1), X(1.1), Math.min(Y(T.under.x[0]), Y(T.under.x[1])), Math.max(Y(T.under.x[0]), Y(T.under.x[1])), Z(T.under.y[0]), Z(T.under.y[1])), col, dark);
        // A side: the stripe, the doors with their glass, the windows, each where the film has them.
        const side = x => {
            const on = (a, b, v0, v1, o) => { if (b <= d0 || a >= d1) return; const A = Math.max(a, d0), B = Math.min(b, d1); plate(g, cam, [[x, Y(A), Z(v0)], [x, Y(B), Z(v0)], [x, Y(B), Z(v1)], [x, Y(A), Z(v1)]], col, o); };
            on(0, T.length, ...T.stripe, red);
            for (const d of T.doors) {
                if (d - T.door.half < d0) continue;
                on(d - T.door.half, d + T.door.half, y0 + 0.08, T.door.top, { width: 0.8 });
                line3(g, cam, [x, Y(d), Z(y0 + 0.08)], [x, Y(d), Z(T.door.top)], col, 0.6);
                for (const a of [d - T.door.leaf, d]) on(a + 0.14, a + T.door.leaf - 0.14, ...T.door.glass, glass);
            }
            for (const [a, b] of panes()) if (a >= d0) on(a, b, ...T.windows.y, glass);
        };
        // An end: the cab, on the head car's front; the stripe across where the cars are coupled; nothing on the cut end.
        const end = (y, cab) => {
            const E = (u0, u1, v0, v1, o) => plate(g, cam, [[X(u0), y, Z(v0)], [X(u1), y, Z(v0)], [X(u1), y, Z(v1)], [X(u0), y, Z(v1)]], col, o);
            E(-T.halfWidth, T.halfWidth, ...T.stripe, red);
            if (!cab) return;
            for (const [a, b] of T.cab.windows) E(a, b, ...T.cab.y, glass);
            E(T.cab.blind[0], T.cab.blind[1], T.cab.blind[2], T.cab.blind[3], dark);
            for (const u of T.cab.lamps) E(u - 0.18, u + 0.18, ...T.cab.lampY, { width: 1 });
        };
        solid(g, cam, boxFaces(xl, xr, front, rear, Z(y0), Z(y1)), col, { width: 1.3, then: f => {
            if (!detail) return;
            if (f.side === 'e') side(xr); else if (f.side === 'w') side(xl);
            else if (f.side === 'n') end(front, c.head);
            else if (f.side === 's' && !c.off) end(rear, false);
        } });
        // The raised roof on top.
        const rs = (T.halfWidth - T.roof.side), ri = T.roof.inset * L.k;
        solid(g, cam, boxFaces(X(-rs), X(rs), front + ri, c.off ? rear : rear - ri, Z(y1), Z(y1 + T.roof.h)), col, { width: 0.9 });
        // The air-conditioning on it, finned across its top.
        const A = T.units, ra = y1 + T.roof.h;
        for (const [a, b] of A.runs) {
            if (b <= d0) continue;
            const ya = Y(Math.max(a, d0)), yb = Y(b), lo = Math.min(ya, yb), hi = Math.max(ya, yb);
            solid(g, cam, boxFaces(X(-A.halfWidth), X(A.halfWidth), lo, hi, Z(ra), Z(ra + A.h)), col, { width: 1, then: f => {
                if (f.side !== 'top' || !detail) return;
                for (let d = a + A.fins; d < b - 0.1; d += A.fins) if (d > d0) line3(g, cam, [X(-A.halfWidth + 0.12), Y(d), Z(ra + A.h)], [X(A.halfWidth - 0.12), Y(d), Z(ra + A.h)], col, 0.6, col.soft);
            } });
        }
        if (!c.head || kp <= 0.01) continue;
        // The pantograph: its frame on the roof, two arms up to the knee and on forward, and the bar across that rides the wire.
        const Pn = T.pantograph, base = y1 + T.roof.h, top = base + (Pn.top - base) * kp, knee = base + (top - base) / 2;
        solid(g, cam, boxFaces(X(-0.6), X(0.6), Math.min(Y(Pn.at - Pn.half), Y(Pn.at + Pn.half)), Math.max(Y(Pn.at - Pn.half), Y(Pn.at + Pn.half)), Z(base), Z(base + 0.12)), col, { width: 1 });
        for (const u of [-0.5, 0.5]) {
            line3(g, cam, [X(u), Y(Pn.at - 1), Z(base)], [X(u), Y(Pn.at), Z(knee)], col, 1.4);
            line3(g, cam, [X(u), Y(Pn.at), Z(knee)], [X(u), Y(Pn.at + Pn.reach), Z(top)], col, 1.4);
        }
        line3(g, cam, [X(-0.5), Y(Pn.at), Z(knee)], [X(0.5), Y(Pn.at), Z(knee)], col, 1);
        line3(g, cam, [X(-0.8), Y(Pn.at + Pn.reach), Z(top)], [X(0.8), Y(Pn.at + Pn.reach), Z(top)], col, 2.2);
    }
}

/** Draws a work's cut-out for room `r` at `lift` (0 flat on the plan, 1 stood up). */
export function drawPopup(g, cam, r, lift, col) {
    if (lift <= 0.002 || !r.pop) return;
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    if (r.pop === 'mahjong') mahjong(g, cam, r, lift, col);
    else if (r.pop === 'things') veranda(g, cam, r, lift, col, r.things || []);
    else if (r.pop === 'train') train(g, cam, r, lift, col);
    g.restore();
}
