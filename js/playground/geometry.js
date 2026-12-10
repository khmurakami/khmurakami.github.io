// Turns the house into a drawing: paths with line weights, labels, and when
// each one is drawn in. Times are seconds from the moment the page appears,
// in the order an architect would draw: walls, then partitions, then mats,
// then what's in the rooms, then the words.
import { HOUSE, U, matsOf } from './house.js?v=52cfbd8d5b';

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

    // The garden: stepping stones, a stone lantern, trees.
    HOUSE.garden.forEach((g, i) => {
        const t = 1.35 + i * 0.06;
        if (g.kind === 'stone') loop(circle(g.x, g.y, g.r, 16, 0.18, i), 'garden', t, 0.2);
        if (g.kind === 'lantern') { loop(rect(g.x - g.r, g.y - g.r, g.r * 2, g.r * 2), 'garden', t, 0.15); path([[g.x - g.r, g.y - g.r], [g.x + g.r, g.y + g.r]], 'garden-fine', t + 0.1, 0.1); path([[g.x + g.r, g.y - g.r], [g.x - g.r, g.y + g.r]], 'garden-fine', t + 0.15, 0.1); }
        if (g.kind === 'tree') { loop(circle(g.x, g.y, g.r, 44, 0.12, i), 'garden', t, 0.5); loop(circle(g.x, g.y, g.r * 0.55, 30, 0.2, i + 3), 'garden-fine', t + 0.2, 0.3); }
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
    // And the way out: the path from the front door turns north and leaves the sheet, to the station.
    HOUSE.gate.filter(s => s.work).forEach((s, i) => {
        const x = s.x + s.w / 2, t = 1.9 + i * 0.1, box = { x: s.x, y: s.y, w: s.w, h: s.h };
        path([[-1.1, 0.38], [-1.5, 0.38], [-1.5, s.y + s.h + 0.05]], 'hidden', 1.75, 0.35, { dash: [4, 4] });
        path([[-1.62, s.y + s.h + 0.22], [-1.5, s.y + s.h + 0.05], [-1.38, s.y + s.h + 0.22]], 'arrow', 2.05, 0.12);
        labels.push({ x, y: s.y + s.h * 0.45, dy: -8, text: s.name, kind: 'room', key: s.rev, t, room: s.id, box });
        labels.push({ x, y: s.y + s.h * 0.45, dy: 9, text: '駅 · out the front door', kind: 'sub', t: t + 0.08, room: s.id, box, fits: ['駅'] });
    });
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
 * The plum tree, seen from above as a plan draws a tree, but a plum: its crown is
 * angular, because plum wood grows in straight runs that turn at a joint; a trunk;
 * branches out to the crown; and blossoms along them.
 */
/** The plan's plum tree: its five branches, each out from the trunk with one turn, a blossom at its end. */
export const plumBranches = g => [0.4, 1.7, 2.9, 4.3, 5.4].map((a, k) => {
    const l = g.r * 0.72, mid = [g.x + Math.cos(a) * l * 0.5, g.y + Math.sin(a) * l * 0.5];
    return { mid, end: [mid[0] + Math.cos(a + 0.5) * l * 0.5, mid[1] + Math.sin(a + 0.5) * l * 0.5], red: k === 1 };
});

export function plumTree(g, t, more) {
    const out = [], n = 9;
    const crown = Array.from({ length: n }, (_, k) => {
        const a = (k / n) * Math.PI * 2 + 0.3, rr = g.r * (0.78 + 0.22 * Math.abs(Math.sin(k * 2.3)));
        return [g.x + Math.cos(a) * rr, g.y + Math.sin(a) * rr * 0.9];
    });
    out.push({ pts: crown, kind: 'garden', t, d: 0.5, closed: true, more });
    out.push({ pts: circle(g.x, g.y, 0.06, 10), kind: 'garden', t: t + 0.15, d: 0.1, closed: true, more });
    // Branches: straight runs out from the trunk, each with one turn.
    plumBranches(g).forEach(({ mid, end }, k) => {
        out.push({ pts: [[g.x, g.y], mid, end], kind: 'garden-fine', t: t + 0.2 + k * 0.04, d: 0.15, more });
        // One blossom red, as in the painting: the work I led.
        out.push({ pts: circle(end[0], end[1], k === 1 ? 0.08 : 0.06, 8), kind: k === 1 ? 'plum-red' : 'garden-fine', t: t + 0.4 + k * 0.05, d: 0.08, closed: true, more });
    });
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
