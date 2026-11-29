// The plum branch on the research page: where the wood, the twigs and the blossoms go.
// Geometry only, no drawing, so it can be tested without a browser.
//
// One branch grows from 2018 to today. Each paper is a blossom at its year: white plum
// for a paper, red plum where I led it, and a red bud for a patent still at the
// application stage. Old wood is thick; the senior years are a straight young shoot.
//
// Wide screens read it as a handscroll, left to right. Tall screens turn it a quarter
// turn into a hanging scroll that grows from the bottom up, as the house plan turns.

import { ME, roleIn, shown } from '../record.js?v=20261128-1617';

/** The drawing's size, in its own units, for each way of hanging it. */
export const SIZE = { wide: { w: 1000, h: 560 }, tall: { w: 560, h: 1000 } };

// The branch's joints, drawn on the wide scroll: [year, x, y]. Plum wood grows in
// straight runs that turn at a joint; the last joint is today, wherever that falls.
const JOINTS = [[2017.3, 14, 544], [2018.6, 174, 453], [2019.8, 250, 424], [2020.6, 315, 344], [2021.6, 441, 320],
    [2022.7, 512, 261], [2023.7, 615, 227], [2024.6, 665, 160], [2025.27, 765, 139]];
const TIP = [926, 74];   // where today is: near the corner, with room around it for new blossoms
// Short twigs off the wood: [year, angle, length, width], on the wide scroll.
const TWIGS = [[2019.05, -2.0, 52, 3.4], [2020.25, -0.45, 44, 3.1], [2021.9, 1.2, 44, 2.6], [2023.0, -1.95, 58, 2.6], [2024.95, -2.25, 38, 1.9], [2025.9, 0.4, 32, 1.6]];

/** How thick the wood is in a given year: thick old wood, thinning to a fine new shoot. */
export function width(yr) {
    if (yr < 2021.6) return 22 - (yr - 2017.3) * 2.6;
    if (yr < 2025.27) return 10.8 - (yr - 2021.6) * 1.5;
    return Math.max(1.6, 5 - (yr - 2025.27) * 2.2);
}

/** A repeatable pseudo-random number in 0..1, so the painting is the same on every visit. */
const rnd = s => { const x = Math.sin(s * 999.7) * 1e4; return x - Math.floor(x); };

/** The distance from a point to a line segment. */
export function toSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1, t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(px - x1 - dx * t, py - y1 - dy * t);
}

/** The year as a fraction: 2026-11-28 is about 2026.9. */
export const yearOf = date => date.getFullYear() + (date.getMonth() + (date.getDate() - 1) / 31) / 12;

/**
 * Everything to paint, for the record as it stands on `date`, hung `wide` or `tall`.
 * Times (`t`, in seconds) say when the brush reaches each part, so the painting can be
 * drawn in order; `t` runs from 0 to about 3.5.
 */
export function layout(record, { date = new Date(), hang = 'wide' } = {}) {
    const today = yearOf(date), { w, h } = SIZE[hang];
    // Joints up to today; the tip is today. Across the scroll, years are spaced in
    // proportion, so as years go by the old wood moves left to make room for the new,
    // and the branch keeps its shape (each joint keeps its height).
    const first = JOINTS[0][0], span = x => JOINTS[0][1] + (x - first) / (today - first) * (TIP[0] - JOINTS[0][1]);
    const joints = JOINTS.filter(j => j[0] < today - 0.2).map(([yr, , y]) => [yr, span(yr), y]).concat([[today, ...TIP]]);
    // Wide is drawn as is; tall is the same drawing turned a quarter turn, growing upward.
    const turn = hang === 'tall' ? ([x, y]) => [y, SIZE.wide.w - x] : p => p;
    const start = joints[0][0], when = yr => 0.2 + (yr - start) / (today - start) * 3.2;

    // The wood, cut into short runs so each can be its own width and painted in order.
    const wood = [];
    for (let i = 1; i < joints.length; i++) {
        const [ya, xa, ra] = joints[i - 1], [yb, xb, rb] = joints[i];
        for (let s = 0; s < 14; s++) {
            const k0 = s / 14, k1 = (s + 1) / 14, y0 = ya + (yb - ya) * k0, y1 = ya + (yb - ya) * k1;
            const [x1, y1p] = turn([xa + (xb - xa) * k0, ra + (rb - ra) * k0]), [x2, y2p] = turn([xa + (xb - xa) * k1, ra + (rb - ra) * k1]);
            wood.push({ x1, y1: y1p, x2, y2: y2p, w: width(y0), year: y0, t: when(y0), d: Math.max(0.03, when(y1) - when(y0)) });
        }
    }
    /** The point on the wood at a year, and which way is "out" from it. */
    const at = yr => {
        yr = Math.max(start, Math.min(today, yr));
        const i = Math.max(0, wood.findLastIndex(s => s.year <= yr)), s = wood[i];
        const next = wood[i + 1] ? wood[i + 1].year : today, k = Math.min(1, (yr - s.year) / ((next - s.year) || 1));
        const dx = s.x2 - s.x1, dy = s.y2 - s.y1, m = Math.hypot(dx, dy) || 1;
        return { x: s.x1 + dx * k, y: s.y1 + dy * k, nx: -dy / m, ny: dx / m };
    };

    const twigs = TWIGS.filter(([yr]) => yr < today - 0.1).map(([yr, a, l, tw]) => {
        const p = at(yr), [ex, ey] = turn([0, 0]), [dx, dy] = turn([Math.cos(a) * l, Math.sin(a) * l]);
        return { x1: p.x, y1: p.y, x2: p.x + dx - ex, y2: p.y + dy - ey, w: tw, t: when(yr) + 0.1 };
    });

    // The blossoms: one per paper or patent that can be shown.
    const ready = shown(record);
    const items = [
        ...ready.publications.map(p => ({ kind: p.role === 'first author' ? 'red' : 'white', year: p.year + 0.5, item: p })),
        ...ready.patents.map(p => ({ kind: p.status === 'application' ? 'bud' : 'red', year: Number(p.filed.slice(0, 4)) + (Number(p.filed.slice(5, 7)) - 1) / 12, item: p }))
    ].sort((a, b) => a.year - b.year);
    // A paper's month isn't in the record, so it sits mid-year; spread papers of the same year along it.
    const byYear = {};
    for (const b of items) if (b.kind !== 'bud') (byYear[Math.floor(b.year)] ||= []).push(b);
    for (const list of Object.values(byYear)) list.forEach((b, i) => { b.year = Math.floor(b.year) + (i + 1) / (list.length + 1); });

    const seal = hang === 'wide' ? { x: w - 58, y: h - 62, size: 40 } : { x: 18, y: h - 62, size: 40 };
    // "2018" by the base and "TODAY" by the tip, in clear paper; the blossoms keep off them.
    const tipEnd = wood[wood.length - 1], [sx, sy] = turn([JOINTS[0][1], JOINTS[0][2]]);
    const labels = hang === 'wide'
        ? { start: { x: sx + 56, y: h - 8, anchor: 'start' }, today: { x: tipEnd.x2 - 12, y: tipEnd.y2 - 8, anchor: 'end' } }
        : { start: { x: sx - 74, y: sy - 6, anchor: 'start' }, today: { x: tipEnd.x2 + 14, y: tipEnd.y2 + 4, anchor: 'start' } };
    for (const l of Object.values(labels)) l.box = { x: l.anchor === 'end' ? l.x - 72 : l.x, y: l.y - 16, w: 72, h: 20 };
    const clearOf = (c, r, b) => c.x + r < b.x - 4 || c.x - r > b.x + b.w + 4 || c.y + r < b.y - 4 || c.y - r > b.y + b.h + 4;
    const placed = [];
    const blossoms = items.map((b, i) => {
        const r = b.kind === 'bud' ? 13 : 19, side = i % 2 ? 1 : -1;
        const tries = [];
        // Close to its year if it can be, further along the branch only when it's crowded.
        for (const shift of [0, 0.12, -0.12, 0.25, -0.25, 0.4, -0.4, 0.6, -0.6, -0.85, -1.1])
            for (const s of [side, -side])
                for (const extra of [8, 16, 26, 38, 52, 70]) {
                    const yr = Math.max(start + 0.3, Math.min(today - 0.05, b.year + shift)), p = at(yr), off = width(yr) / 2 + r + extra;
                    tries.push({ yr, x: p.x + p.nx * s * off, y: p.y + p.ny * s * off, cost: Math.abs(shift) * 90 + extra + (s === side ? 0 : 8) });
                }
        tries.sort((a, b) => a.cost - b.cost);
        const fits = c => c.x > r + 10 && c.x < w - r - 10 && c.y > r + 10 && c.y < h - r - 10
            && !placed.some(q => Math.hypot(q.x - c.x, q.y - c.y) < q.r + r + 6)
            && !wood.some(s => toSegment(c.x, c.y, s.x1, s.y1, s.x2, s.y2) < s.w / 2 + r + 4)
            && !twigs.some(s => toSegment(c.x, c.y, s.x1, s.y1, s.x2, s.y2) < r + 4)
            && !(c.x > seal.x - r - 30 && c.x < seal.x + seal.size + r + 10 && c.y > seal.y - r - 150 && c.y < seal.y + seal.size + r)
            && Object.values(labels).every(l => clearOf(c, r, l.box));
        const c = tries.find(fits) || tries[0];
        const p = at(c.yr), d = Math.hypot(c.x - p.x, c.y - p.y) || 1;
        const blossom = {
            x: c.x, y: c.y, r, kind: b.kind, item: b.item, fits: fits(c),
            opening: b.kind !== 'bud' && today - b.year < 1,
            role: b.item.authors ? roleIn(b.item.authors) : roleIn(b.item.inventors, { patent: true }),
            stem: { x1: p.x, y1: p.y, x2: c.x - (c.x - p.x) * r * 0.6 / d, y2: c.y - (c.y - p.y) * r * 0.6 / d },
            spin: rnd(i + 1) * 72, t: when(c.yr) + 0.25
        };
        placed.push(blossom);
        return blossom;
    });

    // Moss dots on the old wood, as plum is painted, kept clear of the blossoms.
    const dots = [];
    for (let i = 0; i < 12; i++) {
        const yr = start + 0.6 + i * 0.3, p = at(yr), s = i % 2 ? 1 : -1, off = width(yr) / 2 + 2.5;
        const x = p.x + p.nx * s * off, y = p.y + p.ny * s * off;
        if (yr < today - 0.5 && !placed.some(q => Math.hypot(q.x - x, q.y - y) < q.r + 5))
            dots.push({ x, y, rx: 2.4 + rnd(i) * 2, ry: 1.6 + rnd(i + 3), spin: rnd(i + 9) * 180, t: 3.5 + i * 0.04 });
    }

    return { hang, w, h, today, wood, twigs, blossoms, dots, seal, labels, start: { x: sx, y: sy }, tip: { x: tipEnd.x2, y: tipEnd.y2 }, me: ME };
}
