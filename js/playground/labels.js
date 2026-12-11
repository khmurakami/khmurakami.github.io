// The plan's words: room names, sizes, the notes on the drawing. Each is set on a patch of clean
// paper, said in the shortest way needed to fit inside its room, and kept off the sheet's edge.
// A work's name is set in full ink with its revision letter in a red circle (its key, as in the
// title block); everything else steps back. Measures are in style.js (LABEL).
import { LABEL, textUp, ease, font, MONO, keyLit } from './style.js?v=7327d01272';

/**
 * The way to say a label that fits in `room` pixels: the full text at its own size first,
 * then the same text a little smaller, then each shorter version. Null if nothing fits.
 * `measure(text, size)` gives the width in pixels.
 */
export function fitLabel(texts, sizes, room, measure) {
    for (const text of texts) for (const size of sizes) if (measure(text, size) <= room) return { text, size };
    return null;
}

/** Where a room's walls are across the screen, [left, right], whichever way the plan is turned. */
export function wallsAcross(cam, box) {
    const xs = [[box.x, box.y], [box.x + box.w, box.y], [box.x, box.y + box.h], [box.x + box.w, box.y + box.h]]
        .map(([u, v]) => cam.project(u, v)).filter(Boolean).map(q => q[0]);
    return xs.length < 4 ? null : [Math.min(...xs), Math.max(...xs)];
}

/** An angle for text, turned by half a turn if needed so it never reads upside down. */
export function upright(a) {
    a = Math.atan2(Math.sin(a), Math.cos(a));   // into -π..π
    return a > Math.PI / 2 + 1e-9 ? a - Math.PI : a < -Math.PI / 2 - 1e-9 ? a + Math.PI : a;
}

/** Whether a label is said at all at a scale of `s` px per u: at a small scale, only the main words. */
const keeps = (l, s) => (l.kind === 'room' || l.kind === 'room-planned' ? true : l.kind === 'tiny' || l.kind === 'dim' ? s >= LABEL.keep.notes : s >= LABEL.keep.other);

/**
 * How wide `text` is in `g`'s font and letter spacing, measured once and remembered: the labels
 * are fitted every frame, and the words don't change. Forgotten when the browser finishes
 * loading a font, since a word set in a stand-in font measures differently.
 */
const widths = new Map();
if (typeof document !== 'undefined' && document.fonts) document.fonts.addEventListener('loadingdone', () => widths.clear());
function widthOf(g, text) {
    const key = `${g.font}|${g.letterSpacing || ''}|${text}`;
    let w = widths.get(key);
    if (w === undefined) { w = g.measureText(text).width; if (widths.size > 2000) widths.clear(); widths.set(key, w); }
    return w;
}

/** The width a key (the red circled letter) takes beside a name set at `px`. */
const keyWidth = px => Math.round(px * LABEL.key.width) + LABEL.key.gap;

export function drawLabels(g, cam, art, T, col, room) {
    const targets = [];
    g.textBaseline = 'middle';
    const s = cam.ppu * cam.zoom.v, up = textUp(s), edge = cam.inset != null ? cam.inset + LABEL.margin : LABEL.edge;
    const fadeOut = 1 - Math.min(1, cam.near * 3);
    if (fadeOut <= 0) return targets;
    for (const l of art.labels) {
        if (!keeps(l, s)) continue;
        const f = ease((T - l.t) / 0.35);
        if (f <= 0) continue;
        const big = l.kind === 'room';
        if ('letterSpacing' in g) g.letterSpacing = big ? '-0.01em' : '0.08em';
        const q = cam.project(l.x, l.y);
        if (!q) continue;
        let [x] = q;
        const y = q[1] + (l.dy || 0) * up;
        let full = l.text, size = Math.round((big ? LABEL.sizes.name[0] : LABEL.sizes.small[0]) * up);
        const key = big && l.key ? l.key : null, keyW = px => (key ? keyWidth(px) : 0);
        const walls = l.box && wallsAcross(cam, l.box);
        // A room whose middle is off the screen (beside the one you're in) says nothing: its name
        // would only be pushed in against the sheet's edge, on top of its neighbour's.
        if (walls && cam.w > 0 && (x < 0 || x > cam.w)) continue;
        if (walls) {
            // Said the shortest way needed to fit between the walls, then slid off a wall it would cross.
            const measure = (t, px) => { g.font = font(big, px); return widthOf(g, t) + keyW(px); };
            const sizes = (big ? LABEL.sizes.name : LABEL.sizes.small).map(n => Math.round(n * up));
            const fit = fitLabel([l.text, ...(l.fits || [])], sizes, walls[1] - walls[0] - 2 * LABEL.margin, measure);
            if (!fit) {
                // The revision letter still identifies the work at the smallest plan scales.
                if (key && f >= 1 && g.arc) {
                    const px = Math.max(16, size), r = Math.round(px * LABEL.key.radius);
                    g.textAlign = 'center';
                    g.globalAlpha = room(l.room) * fadeOut;
                    g.fillStyle = col.paper;
                    g.beginPath(); g.arc(x, y, r + 2, 0, Math.PI * 2); g.fill();
                    drawKey(g, key, x, y, px, col, keyLit(key, T));
                    targets.push({ id: l.room, x, y, halfWidth: Math.max(12, r + 2), halfHeight: Math.max(12, r + 2) });
                }
                continue;
            }
            ({ text: full, size } = fit);
            const half = measure(full, size) / 2;
            x = Math.min(Math.max(x, walls[0] + LABEL.margin + half), walls[1] - LABEL.margin - half);
            // And never past the sheet's border.
            if (cam.w > 0) x = Math.min(Math.max(x, edge + half), cam.w - edge - half);
        }
        const text = full.slice(0, Math.ceil(full.length * f));
        g.font = font(big, size);
        // The works' names in full ink; the rest of the house's words step back, the planned rooms furthest.
        const planned = l.kind === 'room-planned' || l.planned;
        g.fillStyle = big ? col.ink : col.soft;
        g.globalAlpha = (l.room ? room(l.room) : room(null)) * fadeOut * (planned ? LABEL.planned : 1);
        g.textAlign = l.align || 'center';
        // With its key, the name and the key are centred together.
        const kw = keyW(size), tw = widthOf(g, text);
        if (key && f >= 1) targets.push({ id: l.room, x, y, halfWidth: Math.max(12, (tw + kw + LABEL.paper.x) / 2), halfHeight: Math.max(12, size * 0.7) });
        if (kw) x += kw / 2;
        // Words sit on a patch of clean paper, as on a real drawing, so lines never run through them.
        if (l.kind !== 'dim' || !l.turn) {
            const w = tw + LABEL.paper.x + kw, h = Math.max(size + LABEL.paper.y, kw ? kw - LABEL.paper.y : 0), a = g.textAlign;
            const x0 = a === 'right' ? x - w + LABEL.paper.x / 2 : a === 'left' ? x - LABEL.paper.x / 2 : x - tw / 2 - LABEL.paper.x / 2 - kw;
            const keep = g.fillStyle;
            g.fillStyle = col.paper; g.fillRect(x0, y - h / 2, w, h); g.fillStyle = keep;
        }
        if (kw && g.arc && f >= 1) drawKey(g, key, x - tw / 2 - kw + Math.round(size * LABEL.key.radius), y, size, col, keyLit(key, T));
        if (l.turn) { g.save(); g.translate(x, y); g.rotate(upright(-Math.PI / 2 + cam.base)); g.fillText(text, 0, 0); g.restore(); }
        else { g.font = font(big, size); g.fillText(text, x, y); }
    }
    if ('letterSpacing' in g) g.letterSpacing = '0px';
    g.globalAlpha = 1;
    return targets;
}

/**
 * A work's key: its revision letter, in paper, on a red circle, beside a name set at `size` px.
 * Until it's lit (`lit` 0 to 1) it's a ring in pencil; lighting, the red floods it from the
 * middle, spreads a hair past the ring, and draws back to it.
 */
function drawKey(g, letter, cx, cy, size, col, lit = 1) {
    const keep = g.fillStyle, keepA = g.globalAlpha, r = Math.round(size * LABEL.key.radius);
    if (lit < 1) {
        g.globalAlpha = keepA * (1 - lit); g.strokeStyle = col.soft; g.lineWidth = 1;
        g.beginPath(); g.arc(cx, cy, r - 0.5, 0, Math.PI * 2); g.stroke(); g.globalAlpha = keepA;
    }
    if (lit > 0) {
        const rr = r * Math.min(1, lit * 1.5) * (1 + 0.08 * Math.sin(Math.PI * lit));
        g.fillStyle = col.accent; g.beginPath(); g.arc(cx, cy, rr, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = lit > 0.5 ? col.paper : col.soft; g.font = `${LABEL.weight.name} ${Math.round(size * LABEL.key.letter)}px ${MONO}`; g.fillText(letter, cx, cy + 0.5);
    g.fillStyle = keep; g.globalAlpha = keepA;
}
