// The Experience room's drawing: where I have worked, drawn as a house built in phases,
// the way a construction drawing records each phase with a revision mark and a note.
// Geometry only, no drawing, so it can be tested without a browser.
//
//   foundation   school: what everything else stands on
//   post         a first job: one post raised, braced
//   wing         something I founded: a small building of its own, beside the main one
//   frame        the main job: the posts, sill and beams of the main house
//   roof         the job I'm in now: the roof, still going up, scaffolding still on
//
// Each part is drawn in the order it happened, numbered like revisions (Δ1, Δ2, …).
// The roof is kept on real time: the longer I'm in the job, the more of it is built;
// what isn't built yet is drawn dashed, as a drawing shows work still to come.

import { shown } from '../record.js?v=20261128-1900';

/** The drawing's size, in its own units: notes beside the building when wide, under it when tall. */
export const SIZE = { wide: { w: 1000, h: 600 }, tall: { w: 680, h: 1060 } };
const GROUND = 500;

export const yearOf = date => date.getFullYear() + (date.getMonth() + (date.getDate() - 1) / 31) / 12;
const monthYear = m => (m === 'present' ? null : Number(m.slice(0, 4)) + (Number(m.slice(5, 7)) - 1) / 12);
const fmt = m => (m === 'present' ? 'now' : m.replace('-', '.'));

/** How much of the roof is up: it rises with every year in the job, and is never quite finished while I'm in it. */
export function roofBuilt(start, today) { return Math.max(0.2, Math.min(0.92, 0.35 + (today - start) * 0.15)); }

const L = (x1, y1, x2, y2, style = 'ink', w = 1.6) => ({ x1, y1, x2, y2, style, w });
const stone = (x, part) => ({ x, y: GROUND - 14, w: 26, h: 14, part });

/** The members of each part of the house, as lines (and the foundation's stones). */
function members(part, built = 1) {
    if (part === 'foundation') {
        const hatch = [];
        for (let x = 225; x < 625; x += 12) hatch.push(L(x, GROUND + 20, x + 12, GROUND + 2, 'soft', 0.8));
        return { lines: hatch, stones: [240, 330, 420, 510, 600].map(x => stone(x)), anchor: [372, GROUND + 6] };
    }
    if (part === 'post') return { lines: [L(253, GROUND - 14, 253, 300, 'ink', 3.2), L(253, 340, 300, GROUND - 14, 'ink', 1.4)], stones: [], anchor: [253, 380] };
    if (part === 'wing') {
        return {
            stones: [stone(95), stone(175)],
            lines: [L(108, GROUND - 14, 108, 382, 'ink', 2.6), L(188, GROUND - 14, 188, 382, 'ink', 2.6), L(98, 382, 198, 382, 'ink', 2.4),
                L(84, 384, 148, 340, 'ink', 2), L(148, 340, 212, 384, 'ink', 2), L(120, 430, 176, 430, 'soft', 1), L(120, 455, 176, 455, 'soft', 1)],
            anchor: [148, 420]
        };
    }
    if (part === 'frame') {
        const lines = [343, 433, 523, 613].map(x => L(x, GROUND - 14, x, 300, 'ink', 3.2));
        lines.push(L(244, GROUND - 16, 622, GROUND - 16, 'ink', 2.4), L(244, 440, 622, 440, 'ink', 2.2), L(236, 300, 630, 300, 'ink', 3));
        for (const y of [335, 405]) lines.push(L(253, y, 613, y, 'soft', 1));
        for (let x = 275; x < 613; x += 22.5) if (![343, 433, 523].some(p => Math.abs(p - x) < 6)) lines.push(L(x, 312, x, 432, 'soft', 0.6));
        return { lines, stones: [], anchor: [478, 370] };
    }
    if (part === 'roof') {
        // Built from the left eave over the ridge and down the right; the rest still to come, dashed.
        const eaveL = [214, 304], ridge = [433, 188], eaveR = [652, 304], k = built;
        const lines = [], half = k <= 0.5;
        const upTo = half ? [eaveL[0] + (ridge[0] - eaveL[0]) * k * 2, eaveL[1] + (ridge[1] - eaveL[1]) * k * 2] : ridge;
        lines.push(L(...eaveL, ...upTo, 'ink', 2.6));
        if (half) lines.push(L(...upTo, ...ridge, 'planned', 1.2), L(...ridge, ...eaveR, 'planned', 1.2));
        else {
            const down = [ridge[0] + (eaveR[0] - ridge[0]) * (k - 0.5) * 2, ridge[1] + (eaveR[1] - ridge[1]) * (k - 0.5) * 2];
            lines.push(L(...ridge, ...down, 'ink', 2.6), L(...down, ...eaveR, 'planned', 1.2));
        }
        // Rafters under the built part, every 36 along the eaves.
        for (let x = 240; x < 640; x += 36) {
            const y = x < ridge[0] ? eaveL[1] + (ridge[1] - eaveL[1]) * (x - eaveL[0]) / (ridge[0] - eaveL[0]) : ridge[1] + (eaveR[1] - ridge[1]) * (x - ridge[0]) / (eaveR[0] - ridge[0]);
            const done = (x - eaveL[0]) / (eaveR[0] - eaveL[0]) <= k;
            lines.push(L(x, 300, x, y + 4, done ? 'soft' : 'planned', 0.8));
        }
        // Scaffolding up the side still being built.
        lines.push(L(668, GROUND, 668, 250, 'scaffold', 1), L(700, GROUND, 700, 250, 'scaffold', 1), L(660, 300, 708, 300, 'scaffold', 1), L(660, 380, 708, 380, 'scaffold', 1), L(668, 380, 700, 300, 'scaffold', 1));
        return { lines, stones: [], anchor: [433, 236], cloud: { x: 196, y: 166, w: 474, h: 148 } };
    }
    throw new Error(`no such part of the house: ${part}`);
}

/**
 * Everything to draw for the record as it stands on `date`, hung `wide` (notes beside)
 * or `tall` (notes under). Times (`t`, seconds) say when each phase is drawn.
 */
export function layout(record, { date = new Date(), hang = 'wide' } = {}) {
    const today = yearOf(date), { w, h } = SIZE[hang], r = shown(record);
    const phases = [
        ...r.education.map(e => ({ part: 'foundation', title: e.degree, org: e.school, when: String(e.year), start: e.year, lines: [] })),
        ...r.experience.filter(e => e.part).map(e => ({ part: e.part, title: e.title, org: e.org, when: `${fmt(e.start)} – ${fmt(e.end)}`, start: monthYear(e.start), highlights: e.highlights, now: e.end === 'present' }))
    ].sort((a, b) => a.start - b.start || (a.part === 'foundation' ? -1 : 1));
    // Tall screens draw the same building a little smaller, centred, with the notes beneath.
    const scale = hang === 'tall' ? 0.92 : 1, ox = hang === 'tall' ? (w - 720 * scale) / 2 : 0, oy = hang === 'tall' ? -128 : 0;
    const at = ([x, y]) => [ox + x * scale, oy + y * scale];
    const move = l => { const [x1, y1] = at([l.x1, l.y1]), [x2, y2] = at([l.x2, l.y2]); return { ...l, x1, y1, x2, y2, w: l.w * scale }; };

    let t = 0.4;
    const built = phases.map((p, i) => {
        const m = members(p.part, p.now ? roofBuilt(p.start, today) : 1);
        const out = {
            ...p, n: i + 1, t, built: p.now ? roofBuilt(p.start, today) : 1,
            lines: m.lines.map(move),
            stones: m.stones.map(s => { const [x, y] = at([s.x, s.y]); return { x, y, w: s.w * scale, h: s.h * scale }; }),
            anchor: at(m.anchor),
            cloud: m.cloud && (([x, y]) => ({ x, y, w: m.cloud.w * scale, h: m.cloud.h * scale }))(at([m.cloud.x, m.cloud.y]))
        };
        t += 0.35 + out.lines.length * 0.035 + out.stones.length * 0.05;
        return out;
    });

    // The notes are the drawing's revision schedule: each phase's Δ number is marked on its part
    // of the house, and listed here, newest at the top, as a drawing lists its revisions.
    const order = [...built].sort((a, b) => b.n - a.n);
    const note = hang === 'wide' ? { x: 726, y0: 52, gap: 104, w: 262, h: 88 } : { x: 40, y0: 388, gap: 132, w: 600, h: 120 };
    order.forEach((p, i) => { p.note = { x: note.x, y: note.y0 + i * note.gap, w: note.w, h: note.h }; });
    // Where each Δ sits: just above and right of its part's anchor.
    for (const p of built) p.tag = { x: p.anchor[0] + 16 * scale, y: p.anchor[1] - 16 * scale };
    const ground = { x1: at([30, GROUND])[0], x2: at([hang === 'wide' ? 712 : 720, GROUND])[0], y: at([0, GROUND])[1] };
    return { hang, w, h, today, phases: built, ground, end: t + 0.6 };
}
