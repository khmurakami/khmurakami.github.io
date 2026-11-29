// The sheet: how the plan is laid on the screen, and the zones round its border.
//
// The drawing's extent is measured from the drawing itself (every line, every word's anchor,
// the north point), so nothing here knows how big the house is. On a wide screen the drawing
// takes the sheet inside its border and left of the title block, as large as fits with room
// for its words, centred there. On a tall screen (a phone) the plan is laid on its side above
// the title block, which runs along the bottom. Plain geometry: no page, so it can be tested.
import { LABEL, textUp } from './style.js?v=20261129-1115';

export const SHEET = {
    tall: 1.1,                       // a screen is tall when it's more than this times as high as wide
    // A tall screen: the share of its width and height the plan may take, where its middle sits,
    // and how far (in u) the plan is lifted toward the top.
    phone: { fill: [0.92, 0.66], middle: { cx: 0.5, cy: 0.38 }, lift: 0.3 },
    gap: 12,                         // clear paper (px) between the drawing and the sheet's border
    titleGap: 10,                    // and between the drawing and the title block
    // Room for a word beyond its anchor, in the small words' size: across (a note set to one
    // side of its point, like ENTRY) and down (a name with a line under it).
    wordRoom: { x: 4.5, y: 2.2 },
    zones: { wide: { cols: 8, rows: 6 }, tall: { cols: 4, rows: 8 } }
};

export const isTall = (w, h) => h > w * SHEET.tall;

/** How far the drawing reaches, in u: its lines, its words' anchors, and the north point's ring. */
export function extentOf(art, compass) {
    const e = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
    const take = (x, y) => { e.x0 = Math.min(e.x0, x); e.x1 = Math.max(e.x1, x); e.y0 = Math.min(e.y0, y); e.y1 = Math.max(e.y1, y); };
    for (const p of art.paths) for (const [x, y] of p.pts) take(x, y);
    for (const l of art.labels) take(l.x, l.y);
    if (compass) { const R = compass.r * compass.reach; take(compass.x - R, compass.y - R); take(compass.x + R, compass.y + R); }
    return e;
}

/**
 * Lays a drawing of extent `e` on a screen `w` × `h` px. `inset` is where the sheet's inner
 * border line is, in px from each edge; `titleLeft` is the title block's left edge on a wide
 * screen. Returns { ppu (px per u), middle (the drawing's middle, as shares of the screen),
 * view (the point in u at that middle) }.
 */
export function layOut(e, w, h, { inset = 0, titleLeft = null } = {}) {
    const bw = e.x1 - e.x0, bh = e.y1 - e.y0, cx = (e.x0 + e.x1) / 2, cy = (e.y0 + e.y1) / 2;
    if (isTall(w, h)) {
        // On its side: the plan's length runs down the screen.
        const ppu = Math.min((w * SHEET.phone.fill[0]) / bh, (h * SHEET.phone.fill[1]) / bw);
        return { ppu, middle: { ...SHEET.phone.middle }, view: { x: cx, y: cy - SHEET.phone.lift, zoom: 1 } };
    }
    const left = inset + SHEET.gap, top = inset + SHEET.gap, bottom = h - inset - SHEET.gap;
    const right = (titleLeft ?? w - inset) - SHEET.titleGap;
    // Room for the words beyond their anchors, at the size they'll be set at this scale.
    const room = ppu => { const px = LABEL.sizes.small[0] * textUp(ppu); return { x: px * SHEET.wordRoom.x, y: px * SHEET.wordRoom.y }; };
    let ppu = Math.min((right - left) / bw, (bottom - top) / bh);
    for (let i = 0; i < 3; i++) { const r = room(ppu); ppu = Math.min((right - left - 2 * r.x) / bw, (bottom - top - 2 * r.y) / bh); }
    return { ppu, middle: { cx: (left + right) / 2 / w, cy: (top + bottom) / 2 / h }, view: { x: cx, y: cy, zoom: 1 } };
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
