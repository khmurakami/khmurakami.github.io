// How loud the whole site is: one level, 0 (off) to 1, set with the sound dial (the house draws
// it beside its compass, every work's page beside the small plan in its corner: sound-dial.js),
// kept in this browser, and heard by every page and every tab of it. Each page's sounds are made
// for the normal level (0.7); turned up or down, they all go up or down together.
//
// Pages without modules (the Engawa's stage.js) keep to the same: the level is in localStorage
// under 'house-sound', and a change is told on window as a 'sound' event, its detail the level.

const KEY = 'house-sound';
/** The level a visitor starts at, and each page's sounds are made to be heard at. */
export const NORMAL = 0.7;

const read = () => {
    try { const v = localStorage.getItem(KEY); if (v !== null && v !== '' && !Number.isNaN(Number(v))) return Math.max(0, Math.min(1, Number(v))); } catch { /* fine: the normal level */ }
    return NORMAL;
};
let level = typeof localStorage !== 'undefined' ? read() : NORMAL, last = level || NORMAL;

/** How loud it is now, 0 (off) to 1. */
export const soundLevel = () => level;
/** How much louder (or quieter) than as made: what a page multiplies its own mix by. */
export const loudness = (v = level) => v / NORMAL;

const heard = [];
function now(v) { level = v; if (v > 0) last = v; for (const fn of heard) fn(v); }

/** Sets the level, keeps it, and tells everything listening (on this page; others hear it from storage). */
export function setSoundLevel(v) {
    v = Math.max(0, Math.min(1, Math.round(v * 100) / 100));
    if (v === level) return;
    try { localStorage.setItem(KEY, String(v)); } catch { /* fine: just not kept */ }
    now(v);
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('sound', { detail: v }));
}
/** Sound off, or back on as loud as it last was. */
export const toggleSound = () => setSoundLevel(level > 0 ? 0 : last);
/** Back on, if it was off (the Engawa's radio turned on, say). */
export const soundOn = () => { if (!level) setSoundLevel(last); };

/** Calls `fn(level)` whenever it changes, here or in another tab. */
export function onSoundLevel(fn) { heard.push(fn); }
if (typeof window !== 'undefined') {
    // Set in another tab of this site.
    addEventListener('storage', e => { if (e.key === KEY) { const v = read(); if (v !== level) now(v); } });
    // Set by a page without modules (stage.js), which tells it on window.
    addEventListener('sound', e => { if (typeof e.detail === 'number' && e.detail !== level) now(e.detail); });
}
