// The plum tree in the garden: one tree, drawn in two places. The house stands it up
// off the plan as a cut-out you can sit in front of; the research page hangs it as a
// painting. Both draw it from here, so it's the same tree in both, blossom for blossom,
// and walking from one to the other you never see it change.
//
// The tree is in its own units: `u` across (right is +), `v` up from the ground, the
// trunk 2.05 tall. Each paper is a blossom, in order of year from the bottom up: white
// plum for a paper, red where I led it, a red bud for a patent still being applied for.
// Geometry only, no drawing.

import { roleIn, shown } from './record.js?v=20261128-1928';

/** The wood: the trunk first, then its branches and twigs, each a run that turns at joints. */
export const RUNS = [
    [[0, 0], [0.06, 0.55], [-0.08, 1.0], [0.1, 1.45], [0.02, 1.7]],   // the trunk
    [[-0.08, 1.0], [-0.5, 1.25], [-0.62, 1.6]],
    [[0.1, 1.45], [0.55, 1.6], [0.7, 1.95]],
    [[0.06, 0.55], [0.42, 0.8]],
    [[0.02, 1.7], [-0.25, 2.05]],
    [[0.03, 0.35], [-0.26, 0.5]],
    [[-0.5, 1.25], [-0.74, 1.16]],
    [[0.55, 1.6], [0.64, 1.36]],
    [[0.0, 1.2], [0.26, 1.12]],
    [[0.02, 1.7], [0.3, 1.95]]
];
/** How thick each run is drawn, in screen pixels: the trunk heavier than the rest. */
export const STROKE = { trunk: 3, branch: 1.4 };
/** A blossom's petal radius, in tree units; five petals sit round its heart. */
export const PETAL = 0.045;
/** How far a blossom reaches from its heart, in tree units. */
export const REACH = PETAL * 2.1;
/** The tree's height, to the top of its highest blossom. */
export const HEIGHT = 2.05 + REACH;
/** Its width: from the left of the leftmost blossom to the right of the rightmost. */
export const SPAN = { left: -0.74 - REACH, right: 0.7 + REACH };

// Where blossoms can open, best first: the ends of the twigs, then beside the wood.
// The first five are the ones the house always showed.
const SLOTS = [
    [0.42, 0.8], [-0.62, 1.6], [0.7, 1.95], [-0.25, 2.05], [0.3, 1.52],
    [-0.74, 1.16], [0.64, 1.36], [0.26, 1.12], [-0.26, 0.5], [0.3, 1.95],
    [-0.32, 1.3], [0.48, 1.8], [-0.14, 1.48], [0.27, 0.56], [-0.74, 1.42], [-0.26, 1.8], [-0.2, 0.85], [0.14, 0.95]
];

/** The papers and patents to show, each with its kind, oldest first. */
export function itemsOf(record) {
    const ready = shown(record);
    return [
        ...ready.publications.map(p => ({ kind: p.role === 'first author' ? 'red' : 'white', year: p.year + 0.5, item: p, role: roleIn(p.authors) })),
        ...ready.patents.map(p => ({ kind: p.status === 'application' ? 'bud' : 'red', year: Number(p.filed.slice(0, 4)) + (Number(p.filed.slice(5, 7)) - 1) / 12, item: p, role: roleIn(p.inventors, { patent: true }) }))
    ].sort((a, b) => a.year - b.year);
}

/**
 * The blossoms on the tree for these items (oldest first): each takes a place, the
 * oldest lowest, and `spin` turns its petals so no two look stamped. With no items
 * (the house before the record has come), the five it always showed, one red.
 */
export function blossoms(items) {
    if (!items) items = [0, 1, 2, 3, 4].map(i => ({ kind: i === 2 ? 'red' : 'white' }));
    const n = Math.min(items.length, SLOTS.length);
    const places = SLOTS.slice(0, n).map((p, i) => ({ u: p[0], v: p[1], spin: i })).sort((a, b) => a.v - b.v || a.u - b.u);
    return items.slice(0, n).map((it, i) => ({ ...places[i], ...it }));
}

/** The five petals of a blossom at (x, y) in some drawing, with petal radius `r`: [cx, cy] each. */
export const petals = (x, y, r, spin) => [0, 1, 2, 3, 4].map(k => {
    const a = (k / 5) * Math.PI * 2 + spin;
    return [x + Math.cos(a) * r * 1.1, y + Math.sin(a) * r * 1.1];
});

/** Two points across the crown, for lining the tree up from one drawing to the other. */
export const CROWN = [[-0.62, 1.6], [0.7, 1.95]];

/** The point on the wood nearest (u, v), for a blossom's stem. */
export function nearestWood(u, v) {
    let best = [0, 0], d = Infinity;
    for (const run of RUNS) for (let i = 1; i < run.length; i++) {
        const [a, b] = [run[i - 1], run[i]], dx = b[0] - a[0], dy = b[1] - a[1];
        const t = Math.max(0, Math.min(1, ((u - a[0]) * dx + (v - a[1]) * dy) / (dx * dx + dy * dy)));
        const p = [a[0] + dx * t, a[1] + dy * t], e = Math.hypot(u - p[0], v - p[1]);
        if (e < d) { d = e; best = p; }
    }
    return { at: best, d };
}
