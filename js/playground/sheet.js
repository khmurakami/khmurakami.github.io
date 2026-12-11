// The sheet: how the plan is laid on the screen, and the zones round its border.
//
// The drawing's extent is measured from the drawing itself (every line, every word's anchor,
// the north point), so nothing here knows how big the house is. On a wide screen the drawing
// takes the sheet inside its border and left of the title block, as large as fits with room
// for its words, centred there. On a tall screen (a phone) the plan is laid on its side above
// the title block, which runs along the bottom. Plain geometry: no page, so it can be tested.
import { LABEL, textUp } from './style.js?v=f41f4be3a1';

export const SHEET = {
    tall: 1.1,                       // a screen is tall when it's more than this times as high as wide
    // A tall screen: the width the rotated plan may take and how far to lift it in drawing units.
    phone: { width: 0.92, lift: 0.3 },
    gap: 12,                         // clear paper (px) between the drawing and the sheet's border
    titleGap: 10,                    // and between the drawing and the title block
    // Room for a word beyond its anchor, in the small words' size, kept only on a side where a
    // word is the drawing's furthest thing: across (a note set to one side of its point, like
    // ENTRY), up (a name over its anchor) and down (the line under a name).
    wordRoom: { across: 4.5, up: 1.9, down: 1.7 },
    near: 0.3,                       // how near (u) a word's anchor is to the edge to count as there
    zones: { wide: { cols: 8, rows: 6 }, tall: { cols: 4, rows: 8 } }
};

export const isTall = (w, h) => h > w * SHEET.tall;

/**
 * How far the drawing reaches, in u: its lines, its words' anchors, and the rings of the round
 * instruments beside it (`rounds`: the north point and the sound dial).
 * `words` says on which sides a word is (or is about) the furthest thing, so room is kept
 * there for the word itself.
 */
export function extentOf(art, rounds) {
    const box = () => ({ x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity });
    const take = (e, x, y) => { e.x0 = Math.min(e.x0, x); e.x1 = Math.max(e.x1, x); e.y0 = Math.min(e.y0, y); e.y1 = Math.max(e.y1, y); };
    const lines = box(), words = box();
    for (const p of art.paths) for (const [x, y] of p.pts) take(lines, x, y);
    // The round instruments drawn beside the house, the compass and the sound dial, with their words.
    for (const c of [].concat(rounds || [])) { const R = c.r * c.reach; take(lines, c.x - R, c.y - R); take(lines, c.x + R, c.y + R); }
    for (const l of art.labels) take(words, l.x, l.y);
    const e = { x0: Math.min(lines.x0, words.x0), x1: Math.max(lines.x1, words.x1), y0: Math.min(lines.y0, words.y0), y1: Math.max(lines.y1, words.y1) };
    const n = SHEET.near;
    e.words = { left: words.x0 < lines.x0 + n, right: words.x1 > lines.x1 - n, top: words.y0 < lines.y0 + n, bottom: words.y1 > lines.y1 - n };
    return e;
}

/**
 * Lays a drawing of extent `e` on a screen `w` × `h` px. `inset` is where the sheet's inner
 * border line is, in px from each edge; `titleLeft` is the title block's left edge on a wide
 * screen. Returns { ppu (px per u), middle (the drawing's middle, as shares of the screen),
 * view (the point in u at that middle) }.
 */
export function layOut(e, w, h, { inset = 0, titleLeft = null, titleTop = null, tall = isTall(w, h) } = {}) {
    const bw = e.x1 - e.x0, bh = e.y1 - e.y0, cx = (e.x0 + e.x1) / 2, cy = (e.y0 + e.y1) / 2;
    if (tall) {
        // On its side: the plan's length runs down the screen.
        const top = inset + SHEET.gap, bottom = (titleTop ?? h * 0.76) - SHEET.titleGap;
        const ppu = Math.min((w - 2 * inset) * SHEET.phone.width / bh, Math.max(1, bottom - top) / bw);
        return { ppu, middle: { cx: 0.5, cy: (top + bottom) / (2 * h) }, view: { x: cx, y: cy - SHEET.phone.lift, zoom: 1 } };
    }
    const left = inset + SHEET.gap, top = inset + SHEET.gap, bottom = h - inset - SHEET.gap;
    const right = (titleLeft ?? w - inset) - SHEET.titleGap;
    // Room for the words beyond their anchors, on the sides they're on, at the size they'll be set at this scale.
    const on = e.words || { left: true, right: true, top: true, bottom: true };
    const room = ppu => {
        const px = LABEL.sizes.small[0] * textUp(ppu), R = SHEET.wordRoom;
        return { l: on.left ? px * R.across : 0, r: on.right ? px * R.across : 0, t: on.top ? px * R.up : 0, b: on.bottom ? px * R.down : 0 };
    };
    let ppu = Math.min((right - left) / bw, (bottom - top) / bh), r = room(ppu);
    for (let i = 0; i < 4; i++) { r = room(ppu); ppu = Math.min((right - left - r.l - r.r) / bw, (bottom - top - r.t - r.b) / bh); }
    // Centred in what's left once the words have their room.
    const mx = (left + r.l + right - r.r) / 2, my = (top + r.t + bottom - r.b) / 2;
    return { ppu, middle: { cx: mx / w, cy: my / h }, view: { x: cx, y: cy, zoom: 1 } };
}

/** The sheet's zone grid: more columns across a wide screen, more rows down a tall one. */
export const zoneGrid = tall => ({ ...(tall ? SHEET.zones.tall : SHEET.zones.wide) });

/** The labels along the border: numbers across, letters down. */
export const zoneLabels = grid => ({
    across: Array.from({ length: grid.cols }, (_, i) => String(i + 1)),
    down: Array.from({ length: grid.rows }, (_, i) => String.fromCharCode(65 + i))
});

/** The zone a point on the screen is in, as the sheet names it ("C5"), given the sheet's box and its zone strip's width. */
export function zoneName(x, y, box, strip, grid) {
    const c = Math.min(grid.cols, Math.max(1, Math.ceil(((x - box.left - strip) / (box.width - 2 * strip)) * grid.cols)));
    const r = Math.min(grid.rows, Math.max(1, Math.ceil(((y - box.top - strip) / (box.height - 2 * strip)) * grid.rows)));
    return `${String.fromCharCode(64 + r)}${c}`;
}
