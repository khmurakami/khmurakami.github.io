// Mahjong tiles, drawn in SVG: ivory tiles in ink, with the red the site uses where a real
// set has red (the 萬 under a number, the red fives, the 中). Every face is drawn here:
// circles and bamboo as shapes, the characters in the system's own serif.
//
// A tile is a <g> centred on 0,0; place it with move(). Faces are laid out in a 40 × 54
// box and scaled to the tile's size.

const NS = 'http://www.w3.org/2000/svg';
export function add(parent, tag, attrs = {}, cls) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (cls) e.setAttribute('class', cls);
    parent.appendChild(e);
    return e;
}

const NUM = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
const HON = ['', '東', '南', '西', '北', '白', '發', '中'];

// Where the circles go, [x, y] in the 40 × 54 box about its middle, and their radius.
const PIN = {
    1: [[[0, 0]], 13], 2: [[[0, -12], [0, 12]], 7.5], 3: [[[-10, -15], [0, 0], [10, 15]], 6.5],
    4: [[[-8, -11], [8, -11], [-8, 11], [8, 11]], 6.5], 5: [[[-9, -13], [9, -13], [0, 0], [-9, 13], [9, 13]], 5.5],
    6: [[[-8, -15], [8, -15], [-8, 1], [8, 1], [-8, 16], [8, 16]], 5.5],
    7: [[[-11, -19], [0, -14], [11, -9], [-8, 4], [8, 4], [-8, 17], [8, 17]], 4.6],
    8: [[[-8, -18], [8, -18], [-8, -6], [8, -6], [-8, 6], [8, 6], [-8, 18], [8, 18]], 4.6],
    9: [[[-11, -16], [0, -16], [11, -16], [-11, 0], [0, 0], [11, 0], [-11, 16], [0, 16], [11, 16]], 4.6]
};
// Which circles are red, as in a real set.
const PIN_RED = { 1: [0], 3: [1], 5: [2], 6: [2, 3, 4, 5], 7: [0, 1, 2], 9: [3, 4, 5] };
// Where the bamboo sticks go, and how tall they are.
const SOU = {
    2: [[[0, -10], [0, 10]], 15], 3: [[[0, -10], [-8, 10], [8, 10]], 15], 4: [[[-7, -10], [7, -10], [-7, 10], [7, 10]], 15],
    5: [[[-9, -10], [9, -10], [0, 0], [-9, 10], [9, 10]], 14], 6: [[[-10, -10], [0, -10], [10, -10], [-10, 10], [0, 10], [10, 10]], 15],
    7: [[[0, -17], [-10, 0], [0, 0], [10, 0], [-10, 16], [0, 16], [10, 16]], 12],
    8: [[[-12, -10], [-4, -10], [4, -10], [12, -10], [-12, 10], [-4, 10], [4, 10], [12, 10]], 15],
    9: [[[-10, -16], [0, -16], [10, -16], [-10, 0], [0, 0], [10, 0], [-10, 16], [0, 16], [10, 16]], 12]
};
const SOU_RED = { 5: [2], 7: [0], 9: [1, 4, 7] };

/** Draws the face of tile `t` into `g`, in the 40 × 54 box. */
export function face(g, t) {
    const suit = t[0], n = t[1] === '0' ? 5 : Number(t[1]), red = t[1] === '0';
    if (suit === 'm') {
        add(g, 'text', { x: 0, y: -4 }, `glyph num${red ? ' red' : ''}`).textContent = NUM[n];
        add(g, 'text', { x: 0, y: 19 }, 'glyph man red').textContent = '萬';
    } else if (suit === 'z') {
        if (n === 5) add(g, 'rect', { x: -12, y: -17, width: 24, height: 34, rx: 2 }, 'haku');
        else add(g, 'text', { x: 0, y: 9 }, `glyph honour${n === 7 ? ' red' : ''}`).textContent = HON[n];
    } else if (suit === 'p') {
        const [at, r] = PIN[n], reds = PIN_RED[n] || [];
        at.forEach(([x, y], i) => {
            const isRed = red || reds.includes(i);
            add(g, 'circle', { cx: x, cy: y, r }, `pin${isRed ? ' red' : ''}`);
            add(g, 'circle', { cx: x, cy: y, r: r * 0.42 }, `pin-in${isRed ? ' red' : ''}`);
            if (n === 1) add(g, 'circle', { cx: x, cy: y, r: r * 0.72 }, 'pin red');
        });
    } else if (n === 1) {
        // One bamboo is a little bird, as on a real set.
        add(g, 'ellipse', { cx: 1, cy: 4, rx: 11, ry: 9 }, 'bird');
        add(g, 'circle', { cx: -7, cy: -8, r: 6.5 }, 'bird');
        add(g, 'path', { d: 'M-13 -9 l-6 2 l6 2 z' }, 'beak');
        add(g, 'circle', { cx: -8.5, cy: -9, r: 1.4 }, 'eye');
        add(g, 'path', { d: 'M10 2 q9 -8 8 -16 M10 6 q11 -3 13 -11' }, 'feather');
        add(g, 'path', { d: 'M-2 13 v7 M4 13 v7' }, 'feather');
        add(g, 'path', { d: 'M-2 2 q5 5 11 0' }, 'feather red');
    } else {
        const [at, h] = SOU[n], reds = SOU_RED[n] || [];
        at.forEach(([x, y], i) => {
            const cls = red || reds.includes(i) ? ' red' : '';
            add(g, 'rect', { x: x - 2.4, y: y - h / 2, width: 4.8, height: h, rx: 2.4 }, `stick${cls}`);
            add(g, 'line', { x1: x - 2.4, y1: y, x2: x + 2.4, y2: y }, `node${cls}`);
        });
    }
}

/**
 * A tile, `w` wide and `h` tall, standing up (its face to you) or face down.
 * Returns its <g>; `setFace(t)` turns it over to show `t` (or `null` for its back).
 */
export function tile(parent, t, w, h, { back = false, cls = '' } = {}) {
    const g = add(parent, 'g', {}, `tile ${cls}`);
    const body = add(g, 'g', {}, 'body');
    // A tile has depth: its coloured back shows as a band along the bottom.
    add(body, 'rect', { x: -w / 2, y: -h / 2 + h * 0.08, width: w, height: h, rx: w * 0.16 }, 'tile-side');
    add(body, 'rect', { x: -w / 2, y: -h / 2, width: w, height: h * 0.94, rx: w * 0.16 }, 'tile-face');
    const art = add(body, 'g', { transform: `translate(0 ${-h * 0.03}) scale(${w / 44} ${h * 0.94 / 58})` }, 'art');
    g.setFace = f => {
        art.replaceChildren();
        g.classList.toggle('down', !f);
        g.dataset.t = f || '';
        if (f) face(art, f);
    };
    g.setFace(back ? null : t);
    g.dataset.real = t || '';
    return g;
}

/** Puts a drawn thing at x, y, turned `r` degrees and scaled `s` (and `sx` across, for a flip). */
export function move(g, { x = 0, y = 0, r = 0, s = 1, sx = 1, o = 1 }) {
    g.setAttribute('transform', `translate(${x} ${y}) rotate(${r}) scale(${s * sx} ${s})`);
    g.style.opacity = o;
    g._at = { x, y, r, s, sx, o };
}

const ease = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const outBack = k => 1 + 2.4 * Math.pow(k - 1, 3) + 1.4 * Math.pow(k - 1, 2);
/** Moves a drawn thing to a new place over `ms`; resolves when it's there. `bounce` overshoots a little and settles. */
export function glide(g, to, ms, { bounce = false } = {}) {
    const from = { x: 0, y: 0, r: 0, s: 1, sx: 1, o: 1, ...(g._at || {}) }, end = { ...from, ...to };
    if (ms <= 0 || glide.instant) { move(g, end); return Promise.resolve(); }
    return new Promise(done => {
        let t0;
        const step = now => {
            t0 ??= now;
            const k = Math.min(1, (now - t0) / ms), e = bounce ? outBack(k) : ease(k);
            move(g, Object.fromEntries(Object.keys(end).map(key => [key, from[key] + (end[key] - from[key]) * (key === 'o' ? Math.min(1, ease(k)) : e)])));
            if (k < 1) requestAnimationFrame(step); else done();
        };
        requestAnimationFrame(step);
    });
}

/** Turns a tile over, edge on and back, to show `t`. */
export async function flip(g, t, ms = 200) {
    const at = g._at || {};
    await glide(g, { sx: 0 }, ms / 2);
    g.setFace(t);
    await glide(g, { sx: 1, s: at.s ?? 1 }, ms / 2);
}
