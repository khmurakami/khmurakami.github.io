// The title block, written in on the first visit, on the drawing's own clock (plan.js calls
// writeTitle every frame while the drawing comes in). Once the house is drawn, the red seal
// comes down on the block with a thunk, its ink spreading a hair as it lands; then the block's
// words are typed in, section by section, top to bottom.
//
// Until then (from before the first paint: early.js sets `tb-unwritten`) the block's words and
// seal are hidden. The words not yet typed keep their place (set in clear ink), so nothing moves.
// Later visits, reduced motion and any moment past the end leave the block exactly as written.

import './today.js?v=20261129-2124';   // the date is in the block before it's written
import { keyLit } from './style.js?v=20261129-2124';

/** When, on the drawing's clock (seconds), and how long. */
export const TITLE = {
    seal: { at: 1.9, ms: 0.32, from: 1.5, spread: 1.6 },   // stamped: from this scale, its ink spreading this many px
    type: { at: 1.97, each: 0.07, dur: 0.45 }               // each section starts `each` after the last, typed in `dur`
};
export const TITLE_END = TITLE.type.at + 7 * TITLE.type.each + TITLE.type.dur;

const root = document.documentElement;
const block = document.querySelector('.titleblock:not(.tb-2)');
const keyRows = block ? [...block.querySelectorAll('.revs tr:not(.planned)')] : [];
let parts = null, done = !root.classList.contains('tb-unwritten') || !block;

// Every word in a section, split into what's typed and what's still to come.
function prepare() {
    parts = [...block.children].map(section => {
        const runs = [], walk = document.createTreeWalker(section, NodeFilter.SHOW_TEXT);
        for (let n = walk.nextNode(); n; n = walk.nextNode()) if (n.data.trim()) runs.push(n);
        return {
            size: runs.reduce((m, n) => m + n.data.length, 0),
            // Each run is held in one span while it's typed, so a grid or flex row still sees one item.
            runs: runs.map(n => {
                const full = n.data, hold = document.createElement('span'), typed = document.createTextNode('');
                const rest = Object.assign(document.createElement('span'), { className: 'untyped', textContent: full });
                n.replaceWith(hold); hold.append(typed, rest);
                return { n, hold, typed, rest, full };
            })
        };
    });
    root.classList.remove('tb-unwritten');
}

function stamp(seal, T) {
    const S = TITLE.seal, k = (T - S.at) / S.ms;
    if (k <= 0) { seal.style.opacity = '0'; return; }
    // Coming down quicker and quicker, it presses in a touch as it lands, then rests.
    const s = k < 0.4 ? S.from + (0.95 - S.from) * Math.pow(k / 0.4, 2) : 1 - 0.05 * Math.pow(1 - Math.min(1, (k - 0.4) / 0.6), 2);
    seal.style.opacity = String(Math.min(1, k / 0.3));
    seal.style.transform = `scale(${s.toFixed(4)})`;
    // The ink spreads a hair at the moment it lands, and soaks in.
    const wet = k < 0.4 ? 0 : Math.max(0, 1 - (k - 0.4) / 1.2);
    seal.style.boxShadow = wet > 0 ? `0 0 0 ${(S.spread * Math.min(1, (k - 0.4) * 4)).toFixed(2)}px color-mix(in oklab, var(--accent) ${Math.round(wet * 60)}%, transparent)` : '';
}

/** Writes the title block as it is at `T` seconds on the drawing's clock. */
export function writeTitle(T) {
    if (done) return;
    if (!parts && T >= TITLE_END && keyLit('C', T) >= 1) { root.classList.remove('tb-unwritten'); done = true; return; }
    if (!parts) prepare();
    const seal = block.querySelector('.seal');
    if (seal) stamp(seal, T);
    const Y = TITLE.type;
    parts.forEach((p, i) => {
        let left = Math.round(p.size * Math.max(0, Math.min(1, (T - Y.at - i * Y.each) / Y.dur)));
        for (const r of p.runs) {
            const c = Math.max(0, Math.min(r.full.length, left)); left -= c;
            if (r.typed.data.length !== c) { r.typed.data = r.full.slice(0, c); r.rest.textContent = r.full.slice(c); }
        }
    });
    // The revisions' keys light with the plan's (`--lit`, in playground.css).
    keyRows.forEach((tr, i) => tr.style.setProperty('--lit', keyLit('ABC'[i], T).toFixed(3)));
    if (T < TITLE_END || keyLit('C', T) < 1) return;
    // Written: the block is left as plain as it began.
    keyRows.forEach(tr => tr.style.removeProperty('--lit'));
    for (const p of parts) for (const r of p.runs) if (r.hold.isConnected) r.hold.replaceWith(r.n);
    if (seal) seal.removeAttribute('style');
    done = true;
}
