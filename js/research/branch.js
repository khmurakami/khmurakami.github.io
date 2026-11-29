// The plum tree on the research page: where its wood and its blossoms go on the page.
// It is the tree in the garden (js/plum.js), the same one you sat in front of in the
// house, hung as a painting: the trunk is 2018, the top is today, and each paper is a
// blossom at its year, white plum for a paper, red where I led it, a red bud for a patent
// still being applied for. Geometry only, no drawing, so it can be tested without a browser.

import { ME } from '../record.js?v=20261129-0110';
import { RUNS, STROKE, PETAL, REACH, HEIGHT, SPAN, CROWN, blossoms as bloomsOf, itemsOf, nearestWood } from '../plum.js?v=20261129-0110';

/** The painting's size, in its own units, for each way of hanging it. */
export const SIZE = { wide: { w: 1000, h: 560 }, tall: { w: 560, h: 1000 } };

/** The year as a fraction: 2026-11-28 is about 2026.9. */
export const yearOf = date => date.getFullYear() + (date.getMonth() + (date.getDate() - 1) / 31) / 12;

/**
 * Everything to paint, for the record as it stands on `date`, hung `wide` or `tall`.
 * Each part has `v`, how far up the tree it is: the brush paints from the ground up,
 * so a part is painted when the brush reaches its height.
 */
export function layout(record, { date = new Date(), hang = 'wide' } = {}) {
    const today = yearOf(date), { w, h } = SIZE[hang];
    // How big the tree is and where it stands: as tall as the painting allows, a little left
    // of centre on a wide one (the seal and the name are on the right), centred on a tall one.
    const across = SPAN.right - SPAN.left;
    const S = hang === 'wide' ? (h - 24) / HEIGHT : Math.min((w - 40) / across, (h - 110) / HEIGHT);
    const fx = (hang === 'wide' ? w * 0.45 : w / 2) - (SPAN.left + SPAN.right) / 2 * S, fy = hang === 'wide' ? h - 12 : h - 70;
    const at = (u, v) => [fx + u * S, fy - v * S];

    const runs = RUNS.map((run, i) => {
        const pts = run.map(([u, v]) => at(u, v));
        let len = 0;
        for (let k = 1; k < run.length; k++) len += Math.hypot(run[k][0] - run[k - 1][0], run[k][1] - run[k - 1][1]);
        return { pts, w: i ? STROKE.branch : STROKE.trunk, v: run[0][1], len };
    });

    const items = itemsOf(record);
    const blossoms = bloomsOf(items).map(b => {
        const [x, y] = at(b.u, b.v), wood = nearestWood(b.u, b.v);
        return {
            x, y, r: PETAL * S, reach: REACH * S, kind: b.kind, item: b.item, role: b.role, spin: b.spin, v: b.v,
            stem: wood.d > 0.02 ? { x1: at(...wood.at)[0], y1: at(...wood.at)[1], x2: x, y2: y } : null,
            opening: b.kind !== 'bud' && today - b.year < 1
        };
    });

    // "2018" by the foot of the trunk and "TODAY" beside the highest blossom, on clear paper.
    const foot = at(0, 0), high = blossoms.reduce((m, b) => (b.v > m.v ? b : m), { v: -1 }), crown = [high.x - high.reach - 10, high.y + 5];
    const labels = {
        start: { x: foot[0] + 14, y: foot[1] - 4, anchor: 'start' },
        today: { x: crown[0], y: crown[1], anchor: 'end' }
    };
    for (const l of Object.values(labels)) l.box = { x: l.anchor === 'end' ? l.x - 72 : l.x, y: l.y - 16, w: 72, h: 20 };
    const seal = hang === 'wide' ? { x: w - 58, y: h - 62, size: 40 } : { x: 18, y: h - 62, size: 40 };

    return { hang, w, h, today, scale: S, runs, blossoms, labels, seal, foot: { x: foot[0], y: foot[1] }, top: { x: at(0, 2.05)[0], y: at(0, 2.05)[1] }, crown: CROWN.map(([u, v]) => at(u, v)), height: HEIGHT, me: ME };
}
