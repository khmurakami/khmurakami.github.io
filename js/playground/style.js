// The drawing's style, in one place: its line weights, its inks (from paper.css), its fonts, and
// how its words are set. draw.js draws the lines, labels.js sets the words; both take their
// measures from here, so nothing about how the plan looks is decided anywhere else.

// Line weights. `world` weights are in u (cut walls have real thickness); the rest are in
// pixels, thickening a little as you zoom in. `alpha` lets a kind of line step back.
export const STYLE = {
    outer: { world: 0.15, ink: 'ink' }, inner: { world: 0.085, ink: 'ink' },
    door: { px: 1.3, ink: 'ink' }, shoji: { px: 0.9, ink: 'ink' }, edge: { px: 1, ink: 'soft' },
    post: { px: 1, ink: 'ink', fill: true }, board: { px: 0.5, ink: 'faint' },
    // A planned room's mats and hatching step back, so the rooms that are works stand out.
    mat: { px: 0.8, ink: 'soft' }, 'mat-planned': { px: 0.7, ink: 'faint', alpha: 0.75 }, heri: { px: 1.6, ink: 'ink', alpha: 0.5 },
    hatch: { px: 0.5, ink: 'faint', alpha: 0.65 }, hidden: { px: 0.8, ink: 'soft' },
    thing: { px: 1.1, ink: 'ink' }, 'thing-fine': { px: 0.7, ink: 'ink' }, cat: { px: 1.2, ink: 'ink' },
    garden: { px: 0.9, ink: 'soft' }, 'garden-fine': { px: 0.6, ink: 'faint' },
    'plum-red': { px: 1, ink: 'accent', fill: true },
    // The plum's branches, the blossom at each branch's end, and its other blossoms, which only
    // show drawn large enough to tell apart (`from`, in px per u: a phone's plan is smaller).
    'plum-wood': { px: 1.1, ink: 'ink' }, 'blossom-end': { px: 0.8, ink: 'ink' }, blossom: { px: 0.7, ink: 'ink', from: 30 },   // the red plum blossom: work I led, as in the painting
    dim: { px: 0.7, ink: 'soft' }, arrow: { px: 1.1, ink: 'ink' },
    // The station: its rails, the sleepers under them, the platform's edge and its tactile line.
    rail: { px: 1.2, ink: 'ink' }, sleeper: { px: 0.6, ink: 'faint' }, platform: { px: 1, ink: 'ink' }, tactile: { px: 1.4, ink: 'soft' },
    'post-red': { px: 1, ink: 'accent', fill: true }   // the post box, red, as they are
};

/** How the drawing's words are set. Sizes are in px for a drawing at its usual size. */
export const LABEL = {
    // A work's name, then smaller sizes to try when it doesn't fit its room; the small words likewise.
    sizes: { name: [16, 14, 12], small: [10, 9] },
    margin: 6,                    // clean paper between a label and a wall
    edge: 30,                     // nearest a label comes to the screen's edge, if the sheet doesn't say
    // At a small scale a drawing keeps only its main words: below these scales (px per u), drop the rest.
    keep: { notes: 35, other: 32 },
    // Drawn large, the words are set larger, as on a bigger print: from this scale (a phone's is
    // below it, so a phone keeps the sizes above), up to this much.
    grow: { from: 60, most: 1.5 },
    // A work's name carries its revision letter in a red circle: its width and the letter, as shares of the name's size.
    key: { width: 1.3, gap: 5, radius: 0.62, letter: 0.68 },
    planned: 1,                   // how present a planned room's words are (set in soft ink already; any fainter and they don't read)
    paper: { x: 8, y: 3 },        // the patch of clean paper behind a word, beyond the word itself
    weight: { name: 600, small: 400 }
};
/** How much larger the drawing's words are set at a scale of `s` px per u. */
export const textUp = s => Math.min(LABEL.grow.most, Math.max(1, s / LABEL.grow.from));

/**
 * When the works' keys light, on the drawing's clock: A, then B, then C, each on the plan and in
 * the title block's revisions together, once the block is written. `keyLit` says how far (0 to 1).
 */
export const KEYS = { order: 'ABC', at: 2.55, each: 0.17, dur: 0.2 };
export const keyLit = (letter, T) => {
    const i = KEYS.order.indexOf(letter);
    return i < 0 ? 1 : Math.min(1, Math.max(0, (T - KEYS.at - i * KEYS.each) / KEYS.dur));
};

/** Eases a fraction in, quickly then slowly. */
export const ease = t => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

/**
 * The inks, read from the page (paper.css), so the drawing follows the lights. Each ink is a
 * pair (day, night) there, so it's read through a probe that the page resolves to one colour.
 */
export function palette() {
    const probe = document.createElement('i');
    probe.hidden = true; document.body.append(probe);
    const v = n => { probe.style.color = `var(${n})`; return getComputedStyle(probe).color; };
    const col = { paper: v('--paper'), ink: v('--ink'), soft: v('--soft'), faint: v('--faint'), accent: v('--accent'), wash: v('--wash'), glass: v('--glass') };
    probe.remove();
    return col;
}

// The page's own font stacks (--sans, --mono in paper.css): the reader's fonts, nothing downloaded.
const fontVar = (name, fallback) => (typeof document === 'undefined' ? fallback : getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback);
export const SANS = fontVar('--sans', 'ui-sans-serif, system-ui, sans-serif');
export const MONO = fontVar('--mono', 'ui-monospace, monospace');
/** The font for a work's name (`big`) or the drawing's small words, at `size` px. */
export const font = (big, size) => (big ? `${LABEL.weight.name} ${size}px ${SANS}` : `${LABEL.weight.small} ${size}px ${MONO}`);
