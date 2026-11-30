// The other three at the table: plushes from the crane game on the Engawa, come to
// play. Neko the cat, Usagi the moon rabbit, and Daruma, who has only one eye filled in:
// a daruma gets its second eye when its wish comes true, and the hand that's still being
// played hasn't come in yet.
//
// They're soft and round, drawn in a few shapes each, and they have moods, set as a class
// on the plush and drawn by CSS (experience.css): idle (a slow breath and a blink), tap
// (a paw on the table, for a discard), wow (eyes wide, a little "!"), pout (ears down, a
// puff of cloud), sleep (eyes shut, z z z) and cheer (a happy hop).

import { add } from './tiles.js?v=20261129-2233';

const eyes = (g, y, open = 'eye', spread = 13) => {
    for (const x of [-spread, spread]) {
        add(g, 'circle', { cx: x, cy: y, r: 3.6 }, `${open} open`);
        add(g, 'circle', { cx: x + 1.2, cy: y - 1.3, r: 1.1 }, 'shine open');
        add(g, 'path', { d: `M${x - 4} ${y} q4 3.5 8 0` }, 'lid shut');
    }
};
const cheeks = (g, y, x = 21) => { for (const s of [-1, 1]) add(g, 'ellipse', { cx: s * x, cy: y, rx: 6, ry: 3.6 }, 'blush'); };
const paws = (g, y, fill) => { for (const s of [-1, 1]) add(g, 'ellipse', { cx: s * 18, cy: y, rx: 9, ry: 6 }, `paw ${fill} ${s < 0 ? 'left' : 'right'}`); };
/** The extras every plush can show: a "!", a puff of cloud, and z z z. */
function extras(g, top) {
    const bang = add(g, 'g', { transform: `translate(30 ${top})` }, 'bang');
    add(bang, 'path', { d: 'M0 -12 v12' }, 'mark');
    add(bang, 'circle', { cx: 0, cy: 6, r: 1.8 }, 'mark-dot');
    const puff = add(g, 'g', { transform: `translate(-34 ${top + 6})` }, 'puff');
    for (const [x, y, r] of [[0, 0, 6], [7, -3, 5], [11, 3, 4.5]]) add(puff, 'circle', { cx: x, cy: y, r });
    const zzz = add(g, 'g', { transform: `translate(26 ${top})` }, 'zzz');
    ['z', 'z', 'Z'].forEach((z, i) => add(zzz, 'text', { x: i * 7, y: -i * 8, style: `--i:${i}` }).textContent = z);
}

const DRAW = {
    neko(g) {
        add(g, 'ellipse', { cx: 0, cy: 34, rx: 34, ry: 22 }, 'fur orange');
        for (const s of [-1, 1]) {
            add(g, 'path', { d: `M${s * 30} -14 L${s * 31} -44 L${s * 8} -30 Z` }, 'fur orange ear');
            add(g, 'path', { d: `M${s * 25} -18 L${s * 27} -37 L${s * 13} -28 Z` }, 'inner');
        }
        add(g, 'ellipse', { cx: 0, cy: 0, rx: 36, ry: 31 }, 'fur orange');
        add(g, 'path', { d: 'M-6 -30 q6 8 12 0' }, 'stripe');
        add(g, 'path', { d: 'M-14 -27 q3 6 6 0 M8 -27 q3 6 6 0' }, 'stripe');
        eyes(g, 2);
        add(g, 'path', { d: 'M-5 10 q2.5 3 5 0 q2.5 3 5 0' }, 'mouth');
        add(g, 'path', { d: 'M-2 6.5 l2 1.6 l2 -1.6 z' }, 'nose');
        cheeks(g, 10);
        for (const s of [-1, 1]) for (const k of [0, 1]) add(g, 'path', { d: `M${s * 28} ${6 + k * 6} l${s * 12} ${k * 3 - 2}` }, 'whisker');
        paws(g, 52, 'orange');
        extras(g, -40);
    },
    usagi(g) {
        add(g, 'ellipse', { cx: 0, cy: 34, rx: 32, ry: 22 }, 'fur white');
        const ears = add(g, 'g', {}, 'ears');
        for (const s of [-1, 1]) {
            const ear = add(ears, 'g', { transform: `rotate(${s * 9} ${s * 12} -22)` }, `ear ${s < 0 ? 'left' : 'right'}`);
            add(ear, 'ellipse', { cx: s * 12, cy: -50, rx: 9.5, ry: 27 }, 'fur white');
            add(ear, 'ellipse', { cx: s * 12, cy: -48, rx: 4.6, ry: 19 }, 'inner');
        }
        add(g, 'ellipse', { cx: 0, cy: 0, rx: 33, ry: 29 }, 'fur white');
        eyes(g, 1, 'eye pink', 12);
        add(g, 'path', { d: 'M0 7 v4 M0 11 q-3.5 3 -6 1 M0 11 q3.5 3 6 1' }, 'mouth');
        add(g, 'path', { d: 'M-2.2 5 l2.2 2 l2.2 -2 z' }, 'nose');
        cheeks(g, 9, 19);
        paws(g, 52, 'white');
        extras(g, -42);
    },
    daruma(g) {
        add(g, 'ellipse', { cx: 0, cy: 12, rx: 40, ry: 44 }, 'fur red');
        add(g, 'ellipse', { cx: 0, cy: 0, rx: 25, ry: 22 }, 'face');
        // Soft brows and a little smile.
        add(g, 'path', { d: 'M-17 -10 q5 -4 10 -1 M17 -10 q-5 -4 -10 -1' }, 'brow');
        add(g, 'path', { d: 'M-4 10 q4 3.5 8 0' }, 'mouth');
        // One eye filled in, one still blank: it's waiting for its wish.
        add(g, 'circle', { cx: -9, cy: 1, r: 3.6 }, 'eye open');
        add(g, 'circle', { cx: -7.8, cy: -0.3, r: 1.1 }, 'shine open');
        add(g, 'path', { d: 'M-13 1 q4 3.5 8 0' }, 'lid shut');
        add(g, 'circle', { cx: 9, cy: 1, r: 3.6 }, 'wish');
        cheeks(g, 8, 18);
        add(g, 'path', { d: 'M-14 34 q14 9 28 0' }, 'gold');
        add(g, 'text', { x: 0, y: 42 }, 'fuku').textContent = '福';
        extras(g, -40);
    }
};

/** A plush at x, y, `size` times its drawn size, in `mood`. Returns its <g>; set its mood with mood(). */
export function plush(parent, kind, x, y, size = 1) {
    const outer = add(parent, 'g', { transform: `translate(${x} ${y}) scale(${size})` }, `seat ${kind}`);
    const g = add(outer, 'g', {}, `plush ${kind} idle`);
    DRAW[kind](g);
    g.dataset.kind = kind;
    // A blink now and then, each on its own clock.
    const blink = () => { if (!g.isConnected) return; g.classList.add('blink'); setTimeout(() => g.classList.remove('blink'), 150); setTimeout(blink, 2400 + Math.random() * 3600); };
    setTimeout(blink, 800 + Math.random() * 2400);
    return g;
}

/** Sets a plush's mood; with `ms`, it goes back to idle after that long. */
export function mood(g, m, ms = 0) {
    g.classList.remove('idle', 'tap', 'wow', 'pout', 'sleep', 'cheer');
    void g.getBoundingClientRect();
    g.classList.add(m);
    clearTimeout(g._back);
    if (ms) g._back = setTimeout(() => mood(g, 'idle'), ms);
}
