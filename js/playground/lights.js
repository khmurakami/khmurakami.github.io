// The light switch on the house's wall: a rocker switch in the title block. Lights on is the
// day's inks, lights off the night's (paper.css); the choice is kept in this browser
// (js/theme.js applies it before the next page is drawn). With none made, the switch shows the
// system's own: lights off at night.
//
// Pressing it: the rocker tips with a click, made here in Web Audio (no recordings): the
// switch's snap, the thump of its body, then the lights. On, the tube ticks and hums as it
// starts, and the room flickers into light; off, the room drops into the dark and the eyes take
// a moment. Like a Japanese wall switch, its little pilot lamp glows when the lights are off, so
// it can be found in the dark. With reduced motion, it changes without the flicker.

const KEY = 'lights';
const root = document.documentElement;
const night = matchMedia('(prefers-color-scheme: dark)');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// How the change is played: the dark's opacity over time (ms), as the lights cut out or come on.
export const PLAY = {
    off: { cut: 90, settle: 520, dark: 0.82 },
    // A tube starting: dark, a few uneven flashes, then steady.
    on: { flicker: [[0, 0.82], [70, 0.15], [120, 0.7], [200, 0.05], [250, 0.45], [330, 0]], total: 420 },
    volume: 0.22
};

/** Are the lights on now: the visitor's choice, else the system's. */
export const lightsOn = () => (root.dataset.theme ? root.dataset.theme === 'light' : !night.matches);

function remember(on) { try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* fine: it just won't be kept */ } }

// ── Sound ───────────────────────────────────────────────────────────────
let ac = null;
function audio() {
    if (!ac) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ac = new AC(); }
    if (ac.state === 'suspended') ac.resume();
    return ac;
}
/** A short burst of noise through a band, for the snap of plastic. */
function snap(a, at, freq, len, gain) {
    const n = Math.ceil(a.sampleRate * len), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 6);
    const src = a.createBufferSource(), bp = a.createBiquadFilter(), g = a.createGain();
    src.buffer = buf; bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 2.2; g.gain.value = gain;
    src.connect(bp).connect(g).connect(a.destination); src.start(at);
}
/** A tone that falls away: the switch's body, a tube's tick. */
function tone(a, at, freq, len, gain, type = 'sine', to = freq) {
    const o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, at); o.frequency.exponentialRampToValueAtTime(to, at + len);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(gain, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g).connect(a.destination); o.start(at); o.stop(at + len + 0.02);
}
/** How loud the house is, as its sound dial is set (foley.js keeps it): 0 is off, and the switch is silent too. */
function loud() {
    try { const v = localStorage.getItem('house-sound'); if (v !== null && v !== '' && !Number.isNaN(Number(v))) return Math.max(0, Math.min(1, Number(v))); } catch { /* fine: the default */ }
    return 0.7;
}
function click(on) {
    const v = PLAY.volume * loud(); if (!v) return;
    const a = audio(); if (!a) return;
    const t = a.currentTime + 0.01;
    // The rocker: a snap, and the thump of the plate under the finger (a little higher going on).
    snap(a, t, on ? 3200 : 2600, 0.03, v);
    tone(a, t, on ? 190 : 150, 0.06, v * 0.9, 'sine', on ? 120 : 90);
    if (on) {
        // The tube starting: ticks as it strikes, then its hum, quiet, settling.
        for (const [dt, f] of [[0.07, 5200], [0.12, 4700], [0.2, 5600], [0.25, 4900]]) tone(a, t + dt, f, 0.025, v * 0.18, 'triangle');
        tone(a, t + 0.3, 100, 0.9, v * 0.12, 'sawtooth', 100);
    } else {
        // The room going quiet: a soft drop.
        tone(a, t + 0.02, 70, 0.25, v * 0.5, 'sine', 40);
    }
}

// ── Light ───────────────────────────────────────────────────────────────
const veil = Object.assign(document.createElement('div'), { id: 'veil' });
veil.setAttribute('aria-hidden', 'true');
document.body.append(veil);

/** Sets the lights, and tells the page (the plan redraws in the new inks). */
function set(on) {
    root.dataset.theme = on ? 'light' : 'dark';
    // The browser's own bar takes the paper's colour too.
    const paper = getComputedStyle(document.body).backgroundColor;
    document.querySelectorAll('meta[name="theme-color"]').forEach(m => { m.media = ''; m.content = paper; });
    show();
    dispatchEvent(new CustomEvent('lights', { detail: { on } }));
}
function play(on) {
    if (calm.matches) { set(on); return; }
    veil.getAnimations().forEach(a => a.cancel());
    if (!on) {
        // Off: the dark comes in at once, the night's inks take over under it, then the eyes adjust.
        veil.animate([{ opacity: 0 }, { opacity: PLAY.off.dark }], { duration: PLAY.off.cut, fill: 'forwards' }).finished.then(() => {
            set(false);
            veil.animate([{ opacity: PLAY.off.dark }, { opacity: 0 }], { duration: PLAY.off.settle, easing: 'ease-out', fill: 'forwards' });
        });
    } else {
        // On: the day's inks at once, seen through a tube's flicker.
        set(true);
        veil.animate(PLAY.on.flicker.map(([t, o]) => ({ opacity: o, offset: t / PLAY.on.total })).concat([{ opacity: 0, offset: 1 }]), { duration: PLAY.on.total, easing: 'steps(1, end)', fill: 'forwards' });
    }
}

// ── The switch ──────────────────────────────────────────────────────────
const switches = [...document.querySelectorAll('.lights')];
function show() {
    const on = lightsOn();
    for (const b of switches) { b.setAttribute('aria-checked', String(on)); b.title = on ? 'Lights off' : 'Lights on'; }
}
for (const b of switches) b.addEventListener('click', () => { const on = !lightsOn(); click(on); remember(on); play(on); });
// With no choice made, the switch follows the system as it changes.
night.addEventListener('change', () => { if (!root.dataset.theme) { show(); dispatchEvent(new CustomEvent('lights', { detail: { on: lightsOn() } })); } });
show();
