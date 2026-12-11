// Turns the house into a drawing: paths with line weights, labels, and when
// each one is drawn in. Times are seconds from the moment the page appears,
// in the order an architect would draw: walls, then partitions, then mats,
// then what's in the rooms, then the words.
import { TRAIN } from '../train.js?v=c7043a730d';
import { HOUSE, U, matsOf, gateWorks } from './house.js?v=14460c6a01';

const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const circle = (cx, cy, r, n = 28, wobble = 0, seed = 1) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2, k = 1 + wobble * Math.sin(a * 3 + seed) * Math.cos(a * 5 + seed * 2);
    return [cx + Math.cos(a) * r * k, cy + Math.sin(a) * r * k];
});
const fmt = m => `${m.toFixed(2)} m`;

export function buildDrawing() {
    const paths = [], labels = [];
    const path = (pts, kind, t, d, more = {}) => paths.push({ pts, kind, t, d, closed: false, ...more });
    const loop = (pts, kind, t, d, more = {}) => paths.push({ pts, kind, t, d, closed: true, ...more });
    const { w: W, h: H } = HOUSE;

    // Outer walls: north, east and west, cut through, the heaviest line.
    path([[0, 1], [0, 0], [W, 0], [W, 5]], 'outer', 0.05, 0.7);
    path([[0, 5], [0, 1.0]], 'outer', 0.35, 0.25);
    // The corridor's west end is the way in.
    path([[0, 0], [0, 0.12]], 'outer', 0.05, 0.1);

    // Partitions between rooms, and between the rooms and the corridor, with the
    // sliding doors (fusuma) drawn on their tracks.
    const rooms = HOUSE.rooms;
    rooms.forEach((r, i) => {
        const t = 0.5 + i * 0.08;
        const door0 = r.x + r.w / 2 - 0.75, door1 = r.x + r.w / 2 + 0.75;
        if (r.y === 1) {
            path([[r.x, r.y], [door0, r.y]], 'inner', t, 0.25, { room: r.id });
            path([[door1, r.y], [r.x + r.w, r.y]], 'inner', t + 0.1, 0.2, { room: r.id });
            // Two door panels, overlapping on their tracks.
            path([[door0, r.y - 0.04], [r.x + r.w / 2 + 0.05, r.y - 0.04]], 'door', t + 0.25, 0.2, { room: r.id, door: true });
            path([[r.x + r.w / 2 - 0.05, r.y + 0.04], [door1, r.y + 0.04]], 'door', t + 0.3, 0.2, { room: r.id, door: true });
        } else {
            // A room behind the cupboard is reached from its neighbour, through a door in its west wall.
            path([[r.x, r.y], [r.x + r.w, r.y]], 'inner', t, 0.3, { room: r.id });
        }
        if (r.x > 0 && doorOf(r).side === 'w') {
            // The west wall with a door in it, its two panels on their tracks, as on the corridor side.
            const d = doorOf(r), y0 = d.y - 0.75, y1 = d.y + 0.75;
            path([[r.x, r.y], [r.x, y0]], 'inner', t + 0.05, 0.15, { room: r.id });
            path([[r.x, y1], [r.x, r.y + r.h]], 'inner', t + 0.12, 0.15, { room: r.id });
            path([[r.x - 0.04, y0], [r.x - 0.04, d.y + 0.05]], 'door', t + 0.25, 0.2, { room: r.id, door: true });
            path([[r.x + 0.04, d.y - 0.05], [r.x + 0.04, y1]], 'door', t + 0.3, 0.2, { room: r.id, door: true });
        } else if (r.x > 0) path([[r.x, r.y], [r.x, r.y + r.h]], 'inner', t + 0.05, 0.3, { room: r.id });
    });
    const c = HOUSE.closet;
    path([[c.x, c.y], [c.x, c.y + c.h]], 'inner', 0.75, 0.15);
    path([[c.x, c.y], [c.x + c.w, c.y]], 'inner', 0.7, 0.25);
    path([[c.x + 0.1, c.y + 0.5], [c.x + c.w - 0.1, c.y + 0.5]], 'hidden', 1.4, 0.3, { dash: [4, 4] });

    // The shoji along the south: a panel to each mat's width, on two tracks. The outer ones are
    // drawn in place; each inner one starts stacked behind its neighbour and slides shut, west to
    // east, stopping against the next with a clack (`slide`, drawn in draw.js).
    for (let i = 0; i < W; i++) {
        const outer = i % 2 === 0, y = outer ? 5.06 : 5;
        if (outer) path([[i - 0.02, y], [i + 1.02, y]], 'shoji', 0.8 + i * 0.02, 0.12);
        else path([[i - 0.02, y], [i + 1.02, y]], 'shoji', 1.05 + (i >> 1) * 0.1, 0.42, { slide: -0.96 });
    }
    path([[0, 6], [W, 6]], 'edge', 0.95, 0.4);
    for (let x = 0; x <= W; x += 2.5) loop(rect(x - 0.07, 5.93, 0.14, 0.14), 'post', 1.05 + x * 0.01, 0.1);
    // Floorboards: the veranda's run along it, the corridor's too.
    for (let y = 5.25; y < 6; y += 0.25) path([[0.05, y], [W - 0.05, y]], 'board', 1.15 + (y - 5) * 0.2, 0.5);
    for (let y = 0.25; y < 1; y += 0.25) path([[0.2, y], [W - 0.05, y]], 'board', 1.2 + y * 0.2, 0.5);

    // Mats, laid in a ripple running out from the middle of the house: each one set down whole
    // (`lay`, drawn in draw.js), its cloth borders with it.
    rooms.forEach((r, i) => {
        matsOf(r).forEach(([x, y, w, h]) => {
            const lay = { x: x + w / 2, y: y + h / 2 }, t = 0.95 + Math.hypot(lay.x - W / 2, lay.y - 3) * 0.1;
            loop(rect(x + 0.02, y + 0.02, w - 0.04, h - 0.04), r.work ? 'mat' : 'mat-planned', t, 0.32, { room: r.id, dash: r.work ? null : [3, 4], lay });
            // The cloth border (heri) on a mat's long sides.
            if (r.work) {
                const long = w > h ? [[[x + 0.06, y + 0.06], [x + w - 0.06, y + 0.06]], [[x + 0.06, y + h - 0.06], [x + w - 0.06, y + h - 0.06]]]
                    : [[[x + 0.06, y + 0.06], [x + 0.06, y + h - 0.06]], [[x + w - 0.06, y + 0.06], [x + w - 0.06, y + h - 0.06]]];
                long.forEach(seg => path(seg, 'heri', t, 0.32, { room: r.id, lay }));
            }
        });
        // A planned room is hatched, like ground still to be built on.
        if (!r.work) for (let k = -r.h; k < r.w; k += 0.5) {
            const a = [r.x + Math.max(0, k), r.y + Math.max(0, -k)], len = Math.min(r.w - a[0] + r.x, r.h - a[1] + r.y);
            path([a, [a[0] + len, a[1] + len]], 'hatch', 1.3 + i * 0.1 + (k + r.h) * 0.01, 0.2, { room: r.id });
        }
    });

    // What's in each lived-in room, as plan symbols.
    [...rooms, ...HOUSE.veranda].filter(r => r.work && r.things).forEach(lived => lived.things.forEach((o, i) => {
        const t = 1.55 + i * 0.07, m = { room: lived.id };
        if (o.kind === 'tokonoma') {
            // The alcove, a step up from the mats: its outline, and the edge board along its front.
            loop(rect(o.x, o.y, o.w, o.h), 'thing', t, 0.3, m);
            path([[o.x + o.w - 0.06, o.y], [o.x + o.w - 0.06, o.y + o.h]], 'thing-fine', t + 0.2, 0.2, m);
        } else if (o.kind === 'scroll') {
            // The hanging scroll against the alcove's back wall, with its rod at each end.
            loop(rect(o.x, o.y, o.w, o.h), 'thing', t, 0.2, m);
            path([[o.x - 0.04, o.y], [o.x + o.w + 0.04, o.y]], 'thing', t + 0.1, 0.05, m);
            path([[o.x - 0.04, o.y + o.h], [o.x + o.w + 0.04, o.y + o.h]], 'thing', t + 0.12, 0.05, m);
        } else if (o.kind === 'vase') {
            loop(circle(o.x, o.y, o.r, 18), 'thing', t, 0.15, m);
            path([[o.x, o.y], [o.x + o.r * 1.6, o.y - o.r * 2.2]], 'thing-fine', t + 0.1, 0.1, m);   // a plum branch in it
        } else if (o.kind === 'cushion') {
            loop(rect(o.x, o.y, o.w, o.h), 'thing', t, 0.2, m);
            loop(rect(o.x + o.w * 0.2, o.y + o.h * 0.2, o.w * 0.6, o.h * 0.6), 'thing-fine', t + 0.15, 0.15, m);
        } else if (o.kind === 'drafting') {
            // The drafting table: its board, tilted toward you (a second line along its low edge), and the T-square across it.
            loop(rect(o.x, o.y, o.w, o.h), 'thing', t, 0.3, m);
            path([[o.x + 0.1, o.y], [o.x + 0.1, o.y + o.h]], 'thing-fine', t + 0.15, 0.15, m);
            path([[o.x - 0.06, o.y + o.h * 0.58], [o.x + o.w * 0.85, o.y + o.h * 0.58]], 'thing', t + 0.25, 0.15, m);
        } else if (o.kind === 'stool') {
            loop(circle(o.x, o.y, o.r, 18), 'thing', t, 0.15, m);
        } else if (o.kind === 'rolls') {
            // A box of drawings, rolled: their ends, seen from above.
            loop(rect(o.x, o.y, o.w, o.h), 'thing', t, 0.15, m);
            for (let k = 0; k < 3; k++) loop(circle(o.x + o.w * (0.2 + k * 0.3), o.y + o.h / 2, 0.07, 12), 'thing-fine', t + 0.1 + k * 0.04, 0.08, m);
        } else if (o.kind === 'futon') {
            loop(rect(o.x, o.y, o.w, o.h), 'thing', t, 0.3, m);
            path([[o.x, o.y + 0.45], [o.x + o.w, o.y + 0.45]], 'thing-fine', t + 0.2, 0.15, m);           // the pillow
            path([[o.x + 0.15, o.y + o.h * 0.62], [o.x + o.w - 0.1, o.y + o.h * 0.55]], 'thing-fine', t + 0.25, 0.15, m); // the fold
        } else if (o.kind === 'laptop') {
            loop(rect(o.x, o.y, o.w, o.h), 'thing', t, 0.15, m);
            path([[o.x, o.y + 0.12], [o.x + o.w, o.y + 0.12]], 'thing-fine', t + 0.1, 0.1, m);
        } else if (o.kind === 'tray') {
            loop(circle(o.x + o.w / 2, o.y + o.h / 2, o.w / 2, 24).map(([x, y]) => [x, o.y + o.h / 2 + (y - o.y - o.h / 2) * (o.h / o.w)]), 'thing', t, 0.2, m);
            loop(circle(o.x + o.w * 0.35, o.y + o.h * 0.45, 0.09, 12), 'thing-fine', t + 0.15, 0.1, m);
        } else if (o.kind === 'radio') {
            loop(rect(o.x, o.y, o.w, o.h), 'thing', t, 0.15, m);
            loop(circle(o.x + o.w * 0.3, o.y + o.h / 2, 0.08, 12), 'thing-fine', t + 0.1, 0.1, m);
        } else if (o.kind === 'books') {
            for (let k = 0; k < 3; k++) loop(rect(o.x + (k % 2) * 0.04, o.y + k * 0.18, o.w, 0.16), 'thing', t + k * 0.04, 0.1, m);
        } else if (o.kind === 'crane') {
            loop(rect(o.x, o.y, o.w, o.h), 'thing', t, 0.15, m);
            path([[o.x + o.w / 2, o.y], [o.x + o.w / 2, o.y + o.h * 0.55]], 'thing-fine', t + 0.1, 0.1, m);
        } else if (o.kind === 'cat') {
            // Curled up asleep, seen from above: a spiral, and the tail's tip.
            const pts = Array.from({ length: 40 }, (_, k) => { const a = k * 0.32, rr = o.r * (1 - k / 52); return [o.x + Math.cos(a) * rr, o.y + Math.sin(a) * rr * 0.8]; });
            path(pts, 'cat', t, 0.5, { ...m, cat: true });
        }
    }));

    // The garden: stepping stones, a stone lantern, trees, the water clacker (its bamboo is drawn as it tips: draw.js).
    HOUSE.garden.forEach((g, i) => {
        const t = 1.35 + i * 0.06;
        if (g.kind === 'stone') loop(circle(g.x, g.y, g.r, 16, 0.18, i), 'garden', t, 0.2);
        if (g.kind === 'lantern') { loop(rect(g.x - g.r, g.y - g.r, g.r * 2, g.r * 2), 'garden', t, 0.15); path([[g.x - g.r, g.y - g.r], [g.x + g.r, g.y + g.r]], 'garden-fine', t + 0.1, 0.1); path([[g.x + g.r, g.y - g.r], [g.x - g.r, g.y + g.r]], 'garden-fine', t + 0.15, 0.1); }
        if (g.kind === 'tree') { loop(circle(g.x, g.y, g.r, 44, 0.12, i), 'garden', t, 0.5); loop(circle(g.x, g.y, g.r * 0.55, 30, 0.2, i + 3), 'garden-fine', t + 0.2, 0.3); }
        if (g.kind === 'shishi') {
            const [bx, by, br] = g.basin, P = ([dx, dy], oy = 0) => [g.x + dx, g.y + dy + oy];
            loop(circle(g.x + bx, g.y + by, br, 20, 0.15, i), 'garden', t, 0.2);                          // the basin's stone
            loop(circle(g.x + bx, g.y + by, br * 0.55, 16, 0.05, i + 1), 'garden-fine', t + 0.1, 0.15);   // the water in it
            loop(circle(g.x - g.tail, g.y, g.knock, 10, 0.15, i + 2), 'garden', t + 0.12, 0.1);            // the stone it knocks on
            for (const s of [-1, 1]) loop(rect(g.x - 0.035, g.y + s * 0.1 - 0.03, 0.07, 0.06), 'garden', t + 0.15, 0.05);   // the pivot's posts
            loop(circle(...P(g.pipe[0]), 0.055, 10, 0.05, i + 3), 'garden', t + 0.18, 0.05);             // the pipe's bamboo post
            for (const oy of [-0.025, 0.025]) path(g.pipe.map(p => P(p, oy)), 'garden', t + 0.2, 0.2);   // the pipe that fills it
        }
        if (g.kind === 'plum') plumTree(g, t, { room: g.id }).forEach(p => (p.closed ? loop : path)(p.pts, p.kind, p.t, p.d, p.more));
    });

    // Dimensions: the whole house, north side and west side.
    path([[0, -0.75], [W, -0.75]], 'dim', 1.25, 0.5);
    path([[0, -0.9], [0, -0.6]], 'dim', 1.25, 0.05); path([[W, -0.9], [W, -0.6]], 'dim', 1.7, 0.05);
    path([[-0.75, 0], [-0.75, H]], 'dim', 1.3, 0.45);
    path([[-0.9, 0], [-0.6, 0]], 'dim', 1.3, 0.05); path([[-0.9, H], [-0.6, H]], 'dim', 1.7, 0.05);
    labels.push({ x: W / 2, y: -0.92, text: fmt(W * U), kind: 'dim', t: 1.6 });
    labels.push({ x: -0.92, y: H / 2, text: fmt(H * U), kind: 'dim', t: 1.65, turn: true });

    // The way in.
    path([[-1.1, 0.5], [-0.25, 0.5]], 'arrow', 1.4, 0.3);
    path([[-0.45, 0.35], [-0.25, 0.5], [-0.45, 0.65]], 'arrow', 1.65, 0.15);
    labels.push({ x: -1.15, y: 0.5, text: 'ENTRY', kind: 'tiny', t: 1.75, align: 'right' });
    // And the way out: the path from the front door, west to the station.
    if (gateWorks().length) station(path, loop, labels);
    labels.push({ x: W / 2, y: 0.5, text: 'CORRIDOR', kind: 'tiny', t: 1.8 });
    labels.push({ x: 8.75, y: 5.5, text: 'ENGAWA · VERANDA', kind: 'tiny', t: 1.85 });
    labels.push({ x: c.x + c.w / 2, y: c.y + c.h / 2, text: 'OSHIIRE', kind: 'tiny', t: 1.85 });

    // Room names, with their size in mats and metres.
    rooms.forEach((r, i) => {
        const cx = r.x + r.w / 2, cy = r.y + r.h / 2, t = 1.7 + i * 0.1;
        // Name over size, stacked on the screen (not along the drawing), so they hold together when the plan turns.
        const at = r.work ? { x: r.x + r.w * 0.45, y: r.y + r.h * 0.3 } : { x: cx, y: cy };
        // Each label stays inside its room: `box` is the room, `fits` the shorter ways to say it.
        const box = { x: r.x, y: r.y, w: r.w, h: r.h }, mats = `${r.mats}畳`, area = `${(r.mats * 1.62).toFixed(1)} m²`;
        labels.push({ ...at, dy: -9, text: r.work ? r.name : 'Planned', kind: r.work ? 'room' : 'room-planned', key: r.work ? r.rev : null, t, room: r.id, box });
        labels.push({ ...at, dy: 9, kind: 'sub', planned: !r.work, t: t + 0.08, room: r.id, box,
            text: r.work ? `${mats} · ${area}` : `${mats} · ${area} · rev ${r.rev}`,
            fits: r.work ? [mats] : [`${mats} · rev ${r.rev}`, mats] });
    });

    // A place on the veranda is named just past its edge, on the garden's paper, so its things stay clear.
    HOUSE.veranda.filter(s => s.work).forEach((s, i) => {
        const box = { x: s.x - 0.35, y: s.y + s.h + 0.02, w: s.w + 0.7, h: 2.7 }, t = 1.95 + i * 0.1, x = s.x + s.w / 2, y = s.y + s.h + 0.42;
        labels.push({ x, y, dy: -8, text: s.name, kind: 'room', key: s.rev, t, room: s.id, box });
        labels.push({ x, y, dy: 9, text: '縁側 · on the veranda', kind: 'sub', t: t + 0.08, room: s.id, box, fits: ['縁側'] });
    });

    // A work in the garden is named beside it, on the paper, kept inside a box clear of the house.
    HOUSE.garden.filter(g => g.work).forEach((g, i) => {
        // Under the crown, so the tree can stand up off the paper without hiding its name.
        // The name sits under the crown. Its box is square and centred on the tree, so the name fits
        // whichever way the plan is turned: on a phone (across the screen is along the plan) it slides
        // back over the tree rather than off the edge of the screen.
        const box = { x: g.x - 1.25, y: g.y - 1.25, w: 2.5, h: 2.5 }, t = 2.0 + i * 0.1, y = g.y + g.r * 0.95 + 0.4;
        labels.push({ x: g.x, y, dy: -8, text: g.name, kind: 'room', key: g.rev, t, room: g.id, box });
        labels.push({ x: g.x, y, dy: 9, text: '梅 · plum tree', kind: 'sub', t: t + 0.08, room: g.id, box, fits: ['梅'] });
    });

    return { paths: paths.map(p => ({ ...p, len: lengthOf(p) })), labels };
}

/**
 * The station, out of the front door and down the path: drawn after the house, as one more
 * place on the sheet. The path to the station house; the station house, its office and ticket
 * window, the ticket machine, a bench and the gates in its west door; its forecourt, with the
 * bicycles under their roof, the drinks machines and the post box; the two tracks on their
 * sleepers, broken off where they leave the sheet, a signal at the end of each, and the train in
 * at platform 1; the two platforms with their tactile lines, the canopy over platform 1, the
 * waiting room on platform 2; and the footbridge between them, overhead, with its stairs.
 * Anything above the cut (the canopy, the bridge, the bicycles' roof) is dashed.
 */
function station(path, loop, labels) {
    const S = HOUSE.station, s = gateWorks()[0], b = S.house, c = S.canopy, d = S.door, tr = S.train;
    const m = { room: s.id }, T = 2.0, R = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
    const bx1 = b.x + b.w, by1 = b.y + b.h, [p1, p2] = S.platforms, br = S.bridge;

    // The path: a walk of beaten earth from the front door to the station house, its two edges.
    path([[-0.25, d.y0 + 0.05], [bx1, d.y0 + 0.05]], 'garden-fine', 1.8, 0.35);
    path([[-0.25, d.y1 - 0.05], [bx1, d.y1 - 0.05]], 'garden-fine', 1.82, 0.35);

    // The tracks first, as the ground: sleepers, then the rails over them, hidden where the train stands.
    const ty0 = tr.cars[0][0], ty1 = tr.cars[tr.cars.length - 1][1];
    S.tracks.forEach((rails, j) => {
        const under = y => j === 0 && y > ty0 && y < ty1;
        for (let y = S.line.y0 + 0.2, k = 0; y < S.line.y1 - 0.1; y += 0.46, k++)
            if (!under(y)) path([[rails[0] - 0.38, y], [rails[1] + 0.38, y]], 'sleeper', T + k * 0.012, 0.06, m);
        rails.forEach((x, i) => {
            if (j === 0) { path([[x, S.line.y0], [x, ty0]], 'rail', T + 0.1 + i * 0.05, 0.1, m); if (ty1 < S.line.y1) path([[x, ty1], [x, S.line.y1]], 'rail', T + 0.15 + i * 0.05, 0.1, m); }
            else path([[x, S.line.y0], [x, S.line.y1]], 'rail', T + 0.1 + i * 0.05, 0.4, m);
        });
        // A starting signal at the north end of each, on the platform side: its post, its arm, its lamp.
        const sx = j === 0 ? rails[1] + 0.48 : rails[0] - 0.48, sy = S.line.y0 + 0.35, out = j === 0 ? -0.3 : 0.3;
        loop(rectAt(sx, sy, 0.1), 'post', T + 0.6, 0.04, m);
        path([[sx, sy], [sx + out, sy]], 'thing', T + 0.62, 0.04, m);
        loop(circleAt(sx + out, sy, 0.09), 'thing', T + 0.64, 0.04, m);
    });
    // Broken off at each end, as a drawing breaks a thing that goes on past the sheet.
    const lx0 = S.tracks[1][0] - 0.6, lx1 = S.tracks[0][1] + 0.5;
    for (const y of [S.line.y0, S.line.y1]) {
        const brk = x => [[x - 0.22, y], [x - 0.08, y - 0.18], [x + 0.08, y + 0.18], [x + 0.22, y]];
        path([[lx0, y], ...brk((S.tracks[1][0] + S.tracks[1][1]) / 2), ...brk((S.tracks[0][0] + S.tracks[0][1]) / 2), [lx1, y]], 'dim', T + 0.45, 0.2, m);
    }
    train(path, loop, tr, T + 0.25, m);
    // Overhead, dashed: the contact wire along each track, which the pantograph rides, and the
    // poles between the tracks with their arms out over both.
    const mid = S.tracks.map(([a, b]) => (a + b) / 2), mast = (S.tracks[0][0] + S.tracks[1][1]) / 2;
    mid.forEach((x, j) => path([[x, S.line.y0], [x, S.line.y1]], 'hidden', T + 0.9 + j * 0.05, 0.4, { ...m, dash: [7, 3, 1, 3] }));
    for (const y of [-0.3, 2.85, 6.0]) {
        loop(rectAt(mast, y, 0.16), 'post', T + 0.85, 0.04, m);
        path([[mid[1] - 0.25, y], [mid[0] + 0.25, y]], 'hidden', T + 0.88, 0.08, { ...m, dash: [3, 2] });
    }

    // The platforms: each one's edge, the tactile line a little in from it, and the fence at its back.
    for (const p of S.platforms) {
        const t = T + 0.2 + p.n * 0.05, inward = p.edge < p.back ? 1 : -1, py1 = p.y + p.h;
        loop(R(p.x, p.y, p.w, p.h), 'platform', t, 0.45, m);
        path([[p.edge + inward * 0.38, p.y + 0.1], [p.edge + inward * 0.38, py1 - 0.1]], 'tactile', t + 0.2, 0.3, { ...m, dash: [2, 3] });
        const from = p.n === 1 ? by1 + 0.4 : p.y + 0.3;
        for (let y = from; y < py1; y += 0.5) path([[p.back, y], [p.back + inward * 0.12, y]], 'garden-fine', t + 0.3, 0.04, m);
    }
    // Platform 1: the canopy overhead on a row of posts, benches against the fence, the nameboard on two legs.
    loop(R(c.x, c.y, c.w, c.h), 'hidden', T + 0.5, 0.35, { ...m, dash: [5, 4] });
    for (const y of [0.1, 1.6, 3.1]) loop(rectAt(c.x + 0.6, y, 0.14), 'post', T + 0.55, 0.06, m);
    for (const y of [2.3, 3.5]) loop(R(p1.back - 0.32, y, 0.24, 0.8), 'thing', T + 0.6, 0.1, m);
    const board = (x, y0, y1, t) => { path([[x, y0], [x, y1]], 'thing', t, 0.1, m); for (const y of [y0, y1]) loop(rectAt(x, y, 0.09), 'post', t + 0.05, 0.04, m); };
    board(p1.x + 0.55, 4.3, 5.2, T + 0.65);
    // Platform 2: its waiting room, a bench inside, its open front facing the track; and its nameboard.
    const sh = S.shelter;
    path([[sh.x + sh.w, sh.y], [sh.x, sh.y], [sh.x, sh.y + sh.h], [sh.x + sh.w, sh.y + sh.h]], 'inner', T + 0.55, 0.2, m);
    loop(R(sh.x + 0.08, sh.y + 0.25, 0.22, sh.h - 0.5), 'thing', T + 0.6, 0.08, m);
    board(p2.edge - 0.5, 4.3, 5.2, T + 0.7);

    // The footbridge, overhead from platform to platform, and its stairs: treads, and the arrow up.
    loop(R(p2.x + 0.15, br.y, p1.x + 1.2 - p2.x, br.h), 'hidden', T + 0.75, 0.35, { ...m, dash: [5, 4] });
    for (const x0 of [p1.x + 0.6, p2.x + 0.15]) {
        const x1 = x0 + 0.65, y0 = br.y - br.stairs;
        path([[x0, y0], [x0, br.y]], 'thing', T + 0.8, 0.08, m); path([[x1, y0], [x1, br.y]], 'thing', T + 0.8, 0.08, m);
        for (let y = y0; y <= br.y + 0.01; y += 0.19) path([[x0, y], [x1, y]], 'thing-fine', T + 0.82, 0.03, m);
        const ax = (x0 + x1) / 2;
        path([[ax, y0 + 0.1], [ax, br.y - 0.1]], 'arrow', T + 0.85, 0.08, m);
        path([[ax - 0.1, br.y - 0.25], [ax, br.y - 0.1], [ax + 0.1, br.y - 0.25]], 'arrow', T + 0.88, 0.04, m);
    }

    // The station house: its walls, cut, with a door each side, east off the path and west through the gates.
    path([[bx1, d.y0], [bx1, b.y], [b.x, b.y], [b.x, d.y0]], 'inner', T + 0.1, 0.35, m);
    path([[bx1, d.y1], [bx1, by1], [b.x, by1], [b.x, d.y1]], 'inner', T + 0.15, 0.35, m);
    // Its eaves, overhead, a little past the walls.
    loop(R(b.x - 0.2, b.y - 0.2, b.w + 0.45, b.h + 0.4), 'hidden', T + 0.2, 0.3, { ...m, dash: [5, 4] });
    // The office at the north end, its wall with the ticket window, a counter under it, and a desk.
    path([[b.x, S.office], [b.x + 0.7, S.office]], 'inner', T + 0.3, 0.1, m);
    path([[b.x + 1.3, S.office], [bx1, S.office]], 'inner', T + 0.32, 0.1, m);
    path([[b.x + 0.7, S.office - 0.04], [b.x + 1.3, S.office - 0.04]], 'thing-fine', T + 0.4, 0.06, m);
    loop(R(b.x + 1.2, b.y + 0.15, b.w - 1.32, 0.35), 'thing', T + 0.45, 0.1, m);
    // The ticket machine by the east door, a bench along the south wall, the gates in the west door.
    loop(R(bx1 - 0.32, d.y1 + 0.2, 0.24, 0.4), 'thing', T + 0.5, 0.1, m);
    loop(R(b.x + 0.25, by1 - 0.32, 1.0, 0.24), 'thing', T + 0.52, 0.1, m);
    for (const y of [d.y0, (d.y0 + d.y1) / 2, d.y1]) loop(R(b.x - 0.28, y - 0.05, 0.56, 0.1), 'thing', T + 0.6, 0.08, m);

    // The forecourt: the bicycles in a row under their roof, two drinks machines against the
    // station house, a street lamp, and the post box, red, by the path.
    const f = S.forecourt, bike = (x, y, t) => {
        path([[x + 0.1, y], [x + 0.6, y]], 'thing-fine', t, 0.04, m);
        for (const wx of [x + 0.1, x + 0.6]) loop(circleAt(wx, y, 0.09), 'thing-fine', t + 0.02, 0.03, m);
        path([[x + 0.5, y - 0.12], [x + 0.5, y + 0.12]], 'thing-fine', t + 0.03, 0.02, m);   // the handlebars
    };
    loop(R(f.x, f.y + 3.9, 1.05, f.h - 3.9), 'hidden', T + 0.7, 0.3, { ...m, dash: [5, 4] });
    for (let y = f.y + 4.15, k = 0; y < f.y + f.h - 0.1; y += 0.3, k++) bike(f.x + 0.12, y, T + 0.72 + k * 0.02);
    for (const x of [b.x + 1.05, b.x + 1.45]) loop(R(x, by1 + 0.05, 0.34, 0.3), 'thing', T + 0.75, 0.06, m);
    const lamp = [bx1 + 0.4, d.y0 - 0.45];   // the lamp by the station house's door, lighting the path
    loop(circleAt(lamp[0], lamp[1], 0.12), 'thing-fine', T + 0.78, 0.04, m);
    path([[lamp[0] - 0.15, lamp[1]], [lamp[0] + 0.15, lamp[1]]], 'thing-fine', T + 0.8, 0.02, m);
    path([[lamp[0], lamp[1] - 0.15], [lamp[0], lamp[1] + 0.15]], 'thing-fine', T + 0.8, 0.02, m);
    loop(rectAt(bx1 + 0.35, d.y1 + 0.45, 0.24), 'post-red', T + 0.82, 0.04, m);

    // Its name, in the forecourt, and the small words: the gates, the platforms' numbers, the nameboards, the way up.
    const box = { x: s.x, y: s.y, w: s.w, h: s.h }, x = -2.1, y = 4.2, t = T + 0.3;
    labels.push({ x, y, dy: -8, text: s.name, kind: 'room', key: s.rev, t, room: s.id, box });
    labels.push({ x, y, dy: 9, text: '駅 · out the front door', kind: 'sub', t: t + 0.08, room: s.id, box, fits: ['駅'] });
    labels.push({ x: b.x + 0.8, y: 1.3, text: 'KAISATSU', kind: 'tiny', t: T + 0.7 });
    labels.push({ x: p1.x + 0.85, y: 0.85, text: '1番線', kind: 'tiny', t: T + 0.75 });
    labels.push({ x: p2.x + p2.w / 2, y: 0.4, text: '2番線', kind: 'tiny', t: T + 0.75 });
    labels.push({ x: p1.x + 1.3, y: 5.6, text: 'いえ · HOME', kind: 'tiny', t: T + 0.8 });
}

/**
 * The local train, seen from above, as a station drawing shows one standing in: the station
 * film's own train (train.js), so it is the same train here. The head car's flat cab front with
 * its coupler; the raised roof and the air-conditioning on it; the pantograph up to the wire; the doors, marked outside the body
 * each side where the film has them; and the car behind, running on off the sheet, broken off
 * where the track is.
 */
/**
 * How the station's train lies on the plan (train.js measures, in metres): `k` u a metre along it,
 * `kw` u a metre across it (and up, when it stands), and for each car where a point `d` m from its
 * rear falls, its front, its rear (the sheet's edge, for the car that runs off it), and the
 * stretch of it, in m from its rear, that is on the sheet. The head car's front is its north end;
 * the car behind is coupled by its front and runs off the sheet. The plan draws it flat from
 * this; hovered, it stands up from this (popups.js), so the two are the same train in the same place.
 */
export function trainOnPlan(tr) {
    const k = (tr.cars[0][1] - tr.cars[0][0]) / TRAIN.length, kw = (tr.w / 2) / TRAIN.halfWidth, last = tr.cars.length - 1;
    return { k, kw, xl: tr.x, xr: tr.x + tr.w, cx: tr.x + tr.w / 2, cars: tr.cars.map(([ya, yb], i) => {
        const head = i === 0, at = d => (head ? yb - d * k : ya + (TRAIN.length - d) * k), rear = Math.min(at(0), yb);
        return { head, off: i === last, at, front: ya, rear, span: [head ? 0 : TRAIN.length - (rear - ya) / k, TRAIN.length] };
    }) };
}

function train(path, loop, tr, T, m) {
    // The train of the station film, seen from above, laid out on the plan by trainOnPlan.
    const R0 = TRAIN, L = trainOnPlan(tr), { xl, xr, cx, k, kw } = L;
    const R = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    L.cars.forEach(({ head, off, at, front, rear }, i) => {
        const t = T + i * 0.15;
        // The body: down one side, across the front, up the other, and across the rear unless it runs off the sheet.
        path([[xl, rear], [xl, front], [xr, front], [xr, rear], ...(off ? [] : [[xl, rear]])], 'thing', t, 0.45, m);
        if (off) {
            const y = rear, zig = [[xl - 0.1, y], [cx - 0.2, y], [cx - 0.07, y - 0.16], [cx + 0.07, y + 0.16], [cx + 0.2, y], [xr + 0.1, y]];
            path(zig, 'dim', t + 0.4, 0.1, m);
        }
        // The raised roof, in from the ends and the sides.
        const rs = (R0.halfWidth - R0.roof.side) * kw, r0 = front + R0.roof.inset * k, r1 = off ? rear : rear - R0.roof.inset * k;
        path([[cx - rs, r1], [cx - rs, r0], [cx + rs, r0], [cx + rs, r1], ...(off ? [] : [[cx - rs, r1]])], 'thing-fine', t + 0.1, 0.3, m);
        // The air-conditioning down the middle of the roof, finned across, where it is on the film's train.
        const A = R0.units, aw = A.halfWidth * kw, onSheet = y => Math.min(rear, Math.max(front, y));
        for (const [a, b] of A.runs) {
            const ya = onSheet(Math.min(at(a), at(b))), yb = onSheet(Math.max(at(a), at(b)));
            if (yb - ya < 0.05) continue;
            loop(R(cx - aw, ya, cx + aw, yb), 'thing', t + 0.2, 0.08, m);
            for (let d = a + A.fins; d < b - 0.1; d += A.fins) { const y = at(d); if (y > ya && y < yb) path([[cx - aw + 0.06, y], [cx + aw - 0.06, y]], 'thing-fine', t + 0.24, 0.02, m); }
        }
        // The doors, three pairs a side, as bars just outside the body, where they are on the film's train.
        for (const d of R0.doors) {
            const y = at(d), h = R0.door.half * k;
            if (y - h < front || y + h > rear) continue;
            for (const x of [xl - 0.06, xr + 0.06]) path([[x, y - h], [x, y + h]], 'door', t + 0.32, 0.04, m);
        }
        if (!head) return;
        // The cab's front: its coupler, and the skirt below it, just ahead of the body.
        const cp = R0.coupler.reach * k, sk = R0.skirt.reach * k;
        path([[xl + 0.08, front - sk], [xr - 0.08, front - sk]], 'thing-fine', t + 0.15, 0.06, m);
        loop(R(cx - 0.25 * kw, front - cp, cx + 0.25 * kw, front), 'thing', t + 0.18, 0.03, m);
        // The pantograph, raised to the wire: its frame on the roof, the arms running forward, the bar across that rides the wire.
        const Pn = R0.pantograph, c = at(Pn.at), top = at(Pn.at + Pn.reach), back = at(Pn.at - 1);
        loop(R(cx - 0.6 * kw, at(Pn.at + Pn.half), cx + 0.6 * kw, at(Pn.at - Pn.half)), 'thing', t + 0.22, 0.08, m);
        for (const z of [-0.5, 0.5]) path([[cx + z * kw, back], [cx + z * kw, c], [cx + z * kw, top]], 'thing', t + 0.26, 0.06, m);
        path([[cx - 0.8 * kw, top], [cx + 0.8 * kw, top]], 'rail', t + 0.3, 0.06, m);
    });
}

const circleAt = (cx, cy, r) => Array.from({ length: 12 }, (_, k) => [cx + Math.cos(k * Math.PI / 6) * r, cy + Math.sin(k * Math.PI / 6) * r]);

const rectAt = (cx, cy, r) => [[cx - r / 2, cy - r / 2], [cx + r / 2, cy - r / 2], [cx + r / 2, cy + r / 2], [cx - r / 2, cy + r / 2]];

/**
 * The plum tree, seen from above as a plan draws a tree, but a plum in flower: its crown is
 * angular, because plum wood grows in straight runs that turn at a joint; a trunk; five
 * branches out to the crown, twigs off each, and blossoms all along them, white, but for the
 * one red, as in the painting (the work I led); and petals fallen on the ground around it.
 */
/** The plan's plum tree: its five branches, each out from the trunk with one turn, a blossom at its end. */
export const plumBranches = g => [0.4, 1.7, 2.9, 4.3, 5.4].map((a, k) => {
    const l = g.r * 0.72, mid = [g.x + Math.cos(a) * l * 0.5, g.y + Math.sin(a) * l * 0.5];
    return { mid, end: [mid[0] + Math.cos(a + 0.5) * l * 0.5, mid[1] + Math.sin(a + 0.5) * l * 0.5], red: k === 1, a };
});

export function plumTree(g, t, more) {
    const out = [], n = 13;
    let seed = 11;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const flower = (x, y, r, tt, kind = 'blossom') => out.push({ pts: circle(x, y, r, 8), kind, t: tt, d: 0.05, closed: true, more });
    const crown = Array.from({ length: n }, (_, k) => {
        const a = (k / n) * Math.PI * 2 + 0.3, rr = g.r * (0.8 + 0.2 * Math.abs(Math.sin(k * 2.3)));
        return [g.x + Math.cos(a) * rr, g.y + Math.sin(a) * rr * 0.92];
    });
    out.push({ pts: crown, kind: 'garden', t, d: 0.5, closed: true, more });
    out.push({ pts: circle(g.x, g.y, 0.07, 10), kind: 'garden', t: t + 0.15, d: 0.1, closed: true, more });
    const fl = g.r * 0.075;   // a blossom's radius
    plumBranches(g).forEach(({ mid, end, a }, k) => {
        const tb = t + 0.2 + k * 0.04;
        out.push({ pts: [[g.x, g.y], mid, end], kind: 'plum-wood', t: tb, d: 0.15, more });
        // Twigs: two off the joint and two off the end, each one straight run, a blossom at its tip.
        [[mid, a - 0.8], [mid, a + 1.3], [end, a + 1.2], [end, a - 0.2]].forEach(([from, dir], j) => {
            const len = g.r * (0.2 + rnd() * 0.12), tip = [from[0] + Math.cos(dir) * len, from[1] + Math.sin(dir) * len];
            out.push({ pts: [from, tip], kind: 'garden-fine', t: tb + 0.1 + j * 0.02, d: 0.06, more });
            flower(tip[0], tip[1], fl, tb + 0.3 + j * 0.03, 'blossom-end');
            flower(from[0] + (tip[0] - from[0]) * 0.55, from[1] + (tip[1] - from[1]) * 0.55, fl * 0.8, tb + 0.32 + j * 0.03);
        });
        // Blossoms along the branch itself, close to the wood.
        for (const [p, q] of [[[g.x, g.y], mid], [mid, end]]) for (const f of [0.45, 0.8]) {
            const side = (rnd() - 0.5) * fl * 2;
            flower(p[0] + (q[0] - p[0]) * f + side, p[1] + (q[1] - p[1]) * f - side, fl * 0.85, tb + 0.35);
        }
        // The branch's own blossom at its end: on one branch, the red one.
        flower(end[0], end[1], k === 1 ? fl * 1.5 : fl * 1.1, t + 0.55 + k * 0.05, k === 1 ? 'plum-red' : 'blossom-end');
    });
    // Petals fallen round it, more on the side the wind takes them, toward the veranda.
    for (let i = 0; i < 12; i++) {
        const ang = -Math.PI / 2 + (rnd() - 0.5) * 3.4, rr = g.r * (1.05 + rnd() * 0.45);
        flower(g.x + Math.cos(ang) * rr, g.y + Math.sin(ang) * rr * 0.85, fl * 0.55, t + 0.7 + i * 0.02);
    }
    return out;
}

function lengthOf(p) {
    let L = 0;
    const pts = p.closed ? [...p.pts, p.pts[0]] : p.pts;
    for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    return L;
}

/**
 * A room's door: which wall it's in (`r.door`, north unless the room says otherwise),
 * the middle of its opening, and `dir`, the way you face going in.
 */
export function doorOf(r) {
    // A work in the garden, or a place on the veranda, has no door: you see it through the opening
    // between two veranda posts. You stand back first (`back`), to see the opening framed,
    // then step out and sit at the edge.
    if (r.view) return { side: 'view', x: r.view.x, y: r.view.y, dir: [0, 1], back: 1.6 };
    // Out of the house: its door is the front door, at the corridor's west end, seen from inside looking out.
    if (r.gate) return { side: 'gate', x: 0, y: HOUSE.entry.y, dir: [-1, 0] };
    const side = r.door || 'n';
    return {
        n: { side, x: r.x + r.w / 2, y: r.y, dir: [0, 1] },
        s: { side, x: r.x + r.w / 2, y: r.y + r.h, dir: [0, -1] },
        w: { side, x: r.x, y: r.y + r.h / 2, dir: [1, 0] },
        e: { side, x: r.x + r.w, y: r.y + r.h / 2, dir: [-1, 0] }
    }[side];
}

/** The four sides of a room, as walls that can stand up: base line, outward normal, and what they're made of. */
export function wallsOf(r) {
    const outer = s => (s === 'w' && r.x === 0) || (s === 'e' && r.x + r.w === HOUSE.w), door = doorOf(r).side;
    return [
        { side: 'n', a: [r.x, r.y], b: [r.x + r.w, r.y], n: [0, -1], type: 'fusuma' },
        { side: 'e', a: [r.x + r.w, r.y], b: [r.x + r.w, r.y + r.h], n: [1, 0], type: outer('e') ? 'wall' : 'fusuma' },
        { side: 's', a: [r.x + r.w, r.y + r.h], b: [r.x, r.y + r.h], n: [0, 1], type: 'shoji' },
        { side: 'w', a: [r.x, r.y + r.h], b: [r.x, r.y], n: [-1, 0], type: outer('w') ? 'wall' : 'fusuma' }
    ].map(w => ({ ...w, door: w.side === door }));
}
