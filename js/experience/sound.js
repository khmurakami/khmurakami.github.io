// The table's sounds, made here with Web Audio: no recordings. A tile set down is a
// short knock of filtered noise over a low thud; the riichi stick is a woody tock; a
// call (ツモ, ロン) is two bright notes going up. A browser only lets a page make sound
// once you've touched it, so the first deal may be silent; after that it's all there.
// As loud as the site's sound dial says (sound-level.js; the dial is under the small plan in the corner).

import { soundLevel, loudness, onSoundLevel } from '../sound-level.js?v=9249fddfb8';

let ctx = null, master = null;

/** Wakes the sound up on the first touch or key, as browsers require. */
function wake() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = loudness(); master.connect(ctx.destination);
}
onSoundLevel(v => { if (master) master.gain.setTargetAtTime(loudness(v), ctx.currentTime, 0.06); });
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, wake, { passive: true });

const ready = () => soundLevel() > 0 && ctx && ctx.state === 'running';

function noise(seconds) {
    const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource(); s.buffer = b; return s;
}
function env(gain, at, peak, decay) {
    gain.gain.value = 0.0001; gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(peak, at + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + decay);
}

/** A tile set down on the table; `soft` for the others' tiles, further away. */
export function clack(soft = false) {
    if (!ready()) return;
    const t = ctx.currentTime + Math.random() * 0.01, out = ctx.createGain();
    out.gain.value = soft ? 0.35 : 0.7; out.connect(master);
    const n = noise(0.08), band = ctx.createBiquadFilter(), g1 = ctx.createGain();
    band.type = 'bandpass'; band.frequency.value = 2600 + Math.random() * 900; band.Q.value = 3.5;
    env(g1, t, 0.9, 0.05); n.connect(band).connect(g1).connect(out); n.start(t); n.stop(t + 0.08);
    const o = ctx.createOscillator(), g2 = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(240, t); o.frequency.exponentialRampToValueAtTime(120, t + 0.05);
    env(g2, t, 0.5, 0.07); o.connect(g2).connect(out); o.start(t); o.stop(t + 0.08);
}

/** The riichi stick put down: a hollow, woody tock. */
export function knock() {
    if (!ready()) return;
    const t = ctx.currentTime;
    for (const [f, peak] of [[520, 0.5], [1310, 0.18]]) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = f; env(g, t, peak, 0.12);
        o.connect(g).connect(master); o.start(t); o.stop(t + 0.14);
    }
}

/** A call: two bright notes going up, a little sparkle on top. */
export function call() {
    if (!ready()) return;
    const t = ctx.currentTime;
    [[659, 0], [988, 0.09], [1319, 0.18]].forEach(([f, d], i) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = i === 2 ? 'sine' : 'triangle'; o.frequency.value = f; env(g, t + d, i === 2 ? 0.12 : 0.3, 0.45);
        o.connect(g).connect(master); o.start(t + d); o.stop(t + d + 0.5);
    });
}

/** A soft pop, for a plush's little reaction. */
export function pop() {
    if (!ready()) return;
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(420, t); o.frequency.exponentialRampToValueAtTime(880, t + 0.08);
    env(g, t, 0.18, 0.12); o.connect(g).connect(master); o.start(t); o.stop(t + 0.14);
}

