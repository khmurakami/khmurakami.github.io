// Foley: the drawing's sounds, made live in Web Audio, never recordings. A brush on washi, a pen
// scratching, paper standing up, wood sliding on its track and stopping with a clack, the seal's
// thunk. And each thing as it gets up off the plan, in its turn (popups.js, risesOf): a room's
// walls locking upright, the mahjong table and its tiles, the paper crane and the cat's bell, the
// plum stirring and a bush warbler in it, the train's pantograph meeting the wire; things folding
// back down, and the wind as a petal lets go. All quiet, all under the picture.
//
// Nothing sounds until the visitor's first click, tap or key (browsers ask for that, and it's
// only polite): from then on the drawing's cues are heard as they come. On the first visit,
// the entrance's cues (plan.js calls `cue` every frame with the drawing's clock) are heard if
// that gesture comes while it's still drawing; later, a room's paper and its sliding door are.

import { soundLevel, loudness, onSoundLevel } from '../sound-level.js?v=9249fddfb8';
export { soundLevel, setSoundLevel, toggleSound } from '../sound-level.js?v=9249fddfb8';

const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
let ac = null, out = null, last = null, doorTap = 0;

// How loud the house is, all of it (foley and the garden's sound, ambience.js): the site's one
// level (sound-level.js), as the sound dial on the plan, or on any work's page, sets it.
onSoundLevel(v => { if (out) out.gain.setTargetAtTime(FOLEY.volume * loudness(v), ac.currentTime, 0.06); });

/** How loud, overall and each sound. */
export const FOLEY = {
    step: 0.5, bump: 0.6, volume: 0.5, brush: 0.5, pen: 0.16, paper: 0.35, slide: 0.3, clack: 0.4, seal: 0.6,
    crease: 0.28, tile: 0.34, origami: 0.3, suzu: 0.07, rustle: 0.2, uguisu: 0.09, pantograph: 0.3, settle: 0.22, breeze: 0.26,
    leaf: 0.3, petal: 0.05
};
/** The least time between two of a sound (ms): a bird that sang a moment ago doesn't sing again yet. */
export const RESTS = { uguisu: 45000, breeze: 4000, petal: 160 };

function wake() {
    if (!AC) return;
    if (!ac) { ac = new AC(); out = ac.createGain(); out.gain.value = FOLEY.volume * loudness(); out.connect(ac.destination); }
    if (ac.state === 'suspended') ac.resume();
}
if (typeof window !== 'undefined') {
    // Every gesture, not just the first: a context the browser suspended again (the page kept for
    // Back, a phone call, a locked screen) is woken by the next one. Cheap when it's running.
    const again = () => { if (!ac || ac.state !== 'running') wake(); };
    addEventListener('pointerdown', again, true); addEventListener('keydown', again, true);
}
const ready = () => ac && ac.state === 'running' && soundLevel() > 0;
/** The house's sound, once the visitor has let the page make it and while it isn't turned off: its context and where to send it. */
export const audio = () => (ready() ? { ac, out } : null);

// ── The sounds, each written onto any audio context `a` from `to`, starting at `at` ──
// (The makings are shared with the garden's sound, ambience.js.)
export const noise = (a, len) => {
    const n = Math.max(1, Math.ceil(a.sampleRate * len)), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = a.createBufferSource(); s.buffer = buf; return s;
};
export const filter = (a, type, f, q = 0.7) => { const b = a.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
export const env = (a, at, pts) => { const g = a.createGain(); g.gain.value = 0.0001; g.gain.setValueAtTime(0.0001, at); for (const [t, v] of pts) g.gain.linearRampToValueAtTime(v, at + t); return g; };
/** A struck tone of `f` Hz ringing away over `d` s, as metal and resin ring: straight up, then dying away exponentially. */
export const ring = (a, to, at, f, d, v, type = 'sine') => {
    const o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.value = 0.0001; g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(Math.max(v, 0.0002), at + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, at + d);
    o.connect(g).connect(to); o.start(at); o.stop(at + d + 0.02);
};
/** A whistled note: its pitch through `pitch` ([s, Hz]…) and its loudness through `loud` ([s, gain]…). */
export const whistle = (a, to, at, pitch, loud) => {
    const o = a.createOscillator(), g = a.createGain(), len = loud[loud.length - 1][0];
    o.type = 'sine'; o.frequency.setValueAtTime(pitch[0][1], at);
    for (const [t, f] of pitch.slice(1)) o.frequency.linearRampToValueAtTime(f, at + t);
    g.gain.value = 0.0001; g.gain.setValueAtTime(0.0001, at); for (const [t, v] of loud) g.gain.linearRampToValueAtTime(Math.max(v, 0.0001), at + t);
    o.connect(g).connect(to); o.start(at); o.stop(at + len + 0.02);
};

export const SOUNDS = {
    /** A loaded brush pulled across washi: a soft, breathy swish that swells and lifts away. */
    brush(a, to, at, len = 0.09) {
        const s = noise(a, len + 0.08), bp = filter(a, 'bandpass', 900, 0.6), lp = filter(a, 'lowpass', 2600);
        bp.frequency.setValueAtTime(700, at); bp.frequency.linearRampToValueAtTime(1500, at + len);
        const g = env(a, at, [[0.015, FOLEY.brush], [len * 0.7, FOLEY.brush * 0.8], [len + 0.07, 0.0001]]);
        s.connect(bp).connect(lp).connect(g).connect(to); s.start(at); s.stop(at + len + 0.08);
    },
    /** A pen on paper: a fine, grainy scratch, the nib catching the fibres now and then. */
    pen(a, to, at, len = 0.3) {
        const s = noise(a, len + 0.03), d = s.buffer.getChannelData(0), hp = filter(a, 'highpass', 2800), bp = filter(a, 'bandpass', 5200, 1.2);
        // The grain: the nib drags and catches at uneven moments, so the scratch comes in little runs.
        for (let i = 0, k = 1; i < d.length; i++) { if (Math.random() < 1 / (a.sampleRate * 0.012)) k = 0.25 + Math.random() * 0.75; d[i] *= k; }
        s.connect(hp).connect(bp).connect(env(a, at, [[0.02, FOLEY.pen], [len, FOLEY.pen * 0.7], [len + 0.03, 0.0001]])).connect(to);
        s.start(at); s.stop(at + len + 0.03);
    },
    /** Paper folding up: a few dry crackles and a soft whoosh of the sheet moving. */
    paper(a, to, at) {
        const s = noise(a, 0.3), bp = filter(a, 'bandpass', 2200, 0.8);
        s.connect(bp).connect(env(a, at, [[0.05, FOLEY.paper * 0.35], [0.28, 0.0001]])).connect(to); s.start(at);
        for (let k = 0; k < 4; k++) {
            const t = at + 0.02 + k * 0.05 + Math.random() * 0.03, c = noise(a, 0.02), hp = filter(a, 'bandpass', 3000 + Math.random() * 2500, 1.5);
            c.connect(hp).connect(env(a, t, [[0.002, FOLEY.paper * (0.5 + Math.random() * 0.5)], [0.018, 0.0001]])).connect(to); c.start(t);
        }
    },
    /** Wood sliding on a wooden track: a low, dry rub, slowing as it goes. */
    slide(a, to, at, len = 0.4, band = 1, loud = 1) {
        const s = noise(a, len + 0.02), bp = filter(a, 'bandpass', 420 * band, 1.1), lp = filter(a, 'lowpass', 1100 * band);
        bp.frequency.setValueAtTime(520 * band, at); bp.frequency.linearRampToValueAtTime(300 * band, at + len);
        s.connect(bp).connect(lp).connect(env(a, at, [[0.04, FOLEY.slide * loud], [len * 0.8, FOLEY.slide * 0.6 * loud], [len, 0.0001]])).connect(to);
        s.start(at); s.stop(at + len + 0.02);
    },
    /** The frame meeting the post: a short, hollow knock of wood on wood. */
    clack(a, to, at) {
        for (const [f, v, d] of [[820, 1, 0.05], [1330, 0.5, 0.035], [2100, 0.25, 0.02]]) {
            const o = a.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
            o.connect(env(a, at, [[0.002, FOLEY.clack * v], [d, 0.0001]])).connect(to); o.start(at); o.stop(at + d + 0.02);
        }
        const c = noise(a, 0.015), hp = filter(a, 'bandpass', 2500, 0.9);
        c.connect(hp).connect(env(a, at, [[0.001, FOLEY.clack * 0.6], [0.012, 0.0001]])).connect(to); c.start(at);
    },
    /** A stockinged foot on tatami: a soft, dry pat of rush, a little different each time. */
    step(a, to, at) {
        const n = noise(a, 0.07), lp = filter(a, 'lowpass', 700 + Math.random() * 300), bp = filter(a, 'bandpass', 1800 + Math.random() * 600, 0.7);
        n.connect(lp).connect(env(a, at, [[0.006, FOLEY.step], [0.06, 0.0001]])).connect(to); n.start(at);
        const r = noise(a, 0.04);
        r.connect(bp).connect(env(a, at + 0.012, [[0.004, FOLEY.step * 0.25], [0.035, 0.0001]])).connect(to); r.start(at + 0.012);
    },
    /** A fusuma meeting its post: the frame's knock, muffled by the paper over it. */
    pad(a, to, at) {
        const o = a.createOscillator(); o.type = 'triangle'; o.frequency.value = 430;
        o.connect(env(a, at, [[0.003, FOLEY.clack * 0.55], [0.06, 0.0001]])).connect(to); o.start(at); o.stop(at + 0.08);
        const n = noise(a, 0.04), lp = filter(a, 'lowpass', 900);
        n.connect(lp).connect(env(a, at, [[0.002, FOLEY.clack * 0.4], [0.03, 0.0001]])).connect(to); n.start(at);
    },
    /** Walking into a wall: a dull, padded knock of a shoulder on a plastered wall. */
    bump(a, to, at) {
        const o = a.createOscillator(); o.type = 'sine';
        o.frequency.setValueAtTime(95, at); o.frequency.exponentialRampToValueAtTime(60, at + 0.09);
        o.connect(env(a, at, [[0.004, FOLEY.bump], [0.1, 0.0001]])).connect(to); o.start(at); o.stop(at + 0.12);
        const n = noise(a, 0.05), lp = filter(a, 'lowpass', 260);
        n.connect(lp).connect(env(a, at, [[0.003, FOLEY.bump * 0.6], [0.045, 0.0001]])).connect(to); n.start(at);
    },
    /** The seal pressed down: a deep, padded thunk through the paper into the desk, and the paper's tick. */
    seal(a, to, at) {
        const o = a.createOscillator(); o.type = 'sine';
        o.frequency.setValueAtTime(110, at); o.frequency.exponentialRampToValueAtTime(55, at + 0.1);
        o.connect(env(a, at, [[0.004, FOLEY.seal], [0.11, 0.0001]])).connect(to); o.start(at); o.stop(at + 0.13);
        const n = noise(a, 0.08), lp = filter(a, 'lowpass', 380);
        n.connect(lp).connect(env(a, at, [[0.003, FOLEY.seal * 0.7], [0.07, 0.0001]])).connect(to); n.start(at);
        const t = noise(a, 0.01), hp = filter(a, 'bandpass', 3600, 1);
        t.connect(hp).connect(env(a, at, [[0.001, FOLEY.seal * 0.15], [0.008, 0.0001]])).connect(to); t.start(at);
    },
    /** A pop-up's page locking upright, as a room's walls stand: the crease's crisp tick, and the card's light tock. */
    crease(a, to, at) {
        const v = FOLEY.crease, c = noise(a, 0.015), bp = filter(a, 'bandpass', 3800, 1.4);
        c.connect(bp).connect(env(a, at, [[0.001, v], [0.012, 0.0001]])).connect(to); c.start(at);
        ring(a, to, at, 520, 0.05, v * 0.35, 'triangle');
    },
    /** A mahjong tile stood on the table: the hard click of resin, its ring, and the table's knock under it. The red five rings a touch brighter. */
    tile(a, to, at, red = false) {
        const v = FOLEY.tile, f = (red ? 1.12 : 1) * (0.96 + Math.random() * 0.08);
        const c = noise(a, 0.012), bp = filter(a, 'bandpass', 4200 * f, 2.5);
        c.connect(bp).connect(env(a, at, [[0.0015, v], [0.01, 0.0001]])).connect(to); c.start(at);
        ring(a, to, at, 2450 * f, 0.035, v * 0.45, 'triangle'); ring(a, to, at, 3900 * f, 0.02, v * 0.2, 'triangle');
        ring(a, to, at, 360, 0.04, v * 0.3);
    },
    /** The paper crane folding itself up: three quick, crisp creases, then two soft beats of its wings. */
    origami(a, to, at) {
        const v = FOLEY.origami;
        [0, 0.07, 0.15].forEach((dt, k) => {
            const t = at + dt + Math.random() * 0.015, c = noise(a, 0.02), bp = filter(a, 'bandpass', 3200 + k * 700, 1.8);
            c.connect(bp).connect(env(a, t, [[0.0015, v * (0.7 + 0.3 * Math.random())], [0.016, 0.0001]])).connect(to); c.start(t);
        });
        const t = at + 0.22, w = noise(a, 0.32), bp = filter(a, 'bandpass', 1300, 0.8);
        w.connect(bp).connect(env(a, t, [[0.05, v * 0.3], [0.11, v * 0.06], [0.16, v * 0.24], [0.3, 0.0001]])).connect(to); w.start(t);
    },
    /** The little bell (suzu) on the cat's collar as it gets up: the pellet rattling in the brass, a few quick rings. */
    suzu(a, to, at) {
        const v = FOLEY.suzu, base = 3000 + Math.random() * 250;
        [[0, 1], [0.045, 0.55], [0.085, 0.75], [0.15, 0.4]].forEach(([dt, k]) => {
            const t = at + dt + Math.random() * 0.015;
            for (const [r, d, w] of [[1, 0.5, 1], [1.53, 0.32, 0.45], [2.41, 0.2, 0.3], [3.17, 0.12, 0.18]]) ring(a, to, t, base * r * (1 + (Math.random() - 0.5) * 0.008), d, v * k * w);
        });
    },
    /** Twigs and blossom stirring as the plum stands: a light rustle that comes in little uneven gusts. */
    rustle(a, to, at, len = 0.7, loud = 1) {
        const s = noise(a, len), d = s.buffer.getChannelData(0), step = Math.floor(a.sampleRate * 0.03);
        for (let i = 0, k = 0, aim = 0; i < d.length; i++) { if (i % step === 0) aim = Math.random() ** 2; k += (aim - k) * 0.002; d[i] *= k; }
        const hp = filter(a, 'highpass', 2200), bp = filter(a, 'bandpass', 5000, 0.6), v = FOLEY.rustle * loud;
        s.connect(hp).connect(bp).connect(env(a, at, [[0.15, v], [len * 0.6, v * 0.7], [len, 0.0001]])).connect(to); s.start(at);
    },
    /** A bush warbler (uguisu) in the plum, the old pairing of the two: a long, low "hoo", rising, then "ho-ke-kyo". */
    uguisu(a, to, at) {
        const v = FOLEY.uguisu;
        whistle(a, to, at, [[0, 1000], [0.65, 1180], [0.85, 1120]], [[0.12, v * 0.35], [0.65, v], [0.85, 0.0001]]);
        const t = at + 1.0;
        whistle(a, to, t, [[0, 2150], [0.08, 1850]], [[0.01, v], [0.07, v * 0.8], [0.09, 0.0001]]);
        whistle(a, to, t + 0.13, [[0, 2900], [0.05, 2750]], [[0.008, v * 0.85], [0.045, v * 0.7], [0.06, 0.0001]]);
        whistle(a, to, t + 0.23, [[0, 3250], [0.07, 3450], [0.3, 2250]], [[0.01, v], [0.2, v * 0.8], [0.32, 0.0001]]);
    },
    /**
     * The train's pantograph going up to the wire: its air cylinder's breath, the shoe meeting the
     * wire with a ringing clank, a crackle of spark, and the low hum of the power coming on.
     */
    pantograph(a, to, at) {
        const v = FOLEY.pantograph, s = noise(a, 0.35), bp = filter(a, 'bandpass', 4500, 0.9);
        bp.frequency.setValueAtTime(5200, at); bp.frequency.linearRampToValueAtTime(3000, at + 0.3);
        s.connect(bp).connect(env(a, at, [[0.03, v * 0.3], [0.3, 0.0001]])).connect(to); s.start(at);
        const t = at + 0.12;
        for (const [f, d, w] of [[640, 0.5, 0.55], [1480, 0.35, 0.35], [2310, 0.22, 0.25], [3720, 0.12, 0.12]]) ring(a, to, t, f, d, v * w);
        for (let k = 0; k < 5; k++) {
            const tk = t + 0.01 + Math.random() * 0.12, c = noise(a, 0.006), hp = filter(a, 'highpass', 3500);
            c.connect(hp).connect(env(a, tk, [[0.0008, v * (0.15 + Math.random() * 0.25)], [0.005, 0.0001]])).connect(to); c.start(tk);
        }
        const o = a.createOscillator(), lp = filter(a, 'lowpass', 420);
        o.type = 'sawtooth'; o.frequency.value = 120;
        o.connect(lp).connect(env(a, t + 0.05, [[0.15, v * 0.12], [0.5, v * 0.06], [0.9, 0.0001]])).connect(to); o.start(t + 0.05); o.stop(t + 1.1);   // started with its envelope, never before it
    },
    /** A thing folding back down flat: the sheet's soft fall through the air, and its pat on the paper below. */
    settle(a, to, at) {
        const v = FOLEY.settle, s = noise(a, 0.22), lp = filter(a, 'lowpass', 1400);
        lp.frequency.setValueAtTime(1800, at); lp.frequency.linearRampToValueAtTime(600, at + 0.2);
        s.connect(lp).connect(env(a, at, [[0.06, v * 0.45], [0.2, 0.0001]])).connect(to); s.start(at);
        const p = noise(a, 0.03), low = filter(a, 'lowpass', 500);
        p.connect(low).connect(env(a, at + 0.2, [[0.003, v], [0.03, 0.0001]])).connect(to); p.start(at + 0.2);
    },
    /** A breath of wind through the garden as a petal lets go: a low, soft swell, and the blossom stirring in it. */
    /**
     * The whole sheet slid aside across the table, or back over: lifted with a little crackle, a long
     * airy hush of paper over paper (rising as it gets going, falling as it slows), and laid down
     * with a soft pat of air. `len` is how long it slides (s).
     */
    leaf(a, to, at, len = 0.8) {
        const v = FOLEY.leaf, s = noise(a, len + 0.1), bp = filter(a, 'bandpass', 1400, 0.5), lp = filter(a, 'lowpass', 5200);
        bp.frequency.setValueAtTime(900, at); bp.frequency.linearRampToValueAtTime(2300, at + len * 0.35); bp.frequency.linearRampToValueAtTime(1000, at + len);
        s.connect(bp).connect(lp).connect(env(a, at, [[len * 0.25, v * 0.5], [len * 0.7, v * 0.35], [len, 0.0001]])).connect(to); s.start(at); s.stop(at + len + 0.1);
        for (let k = 0; k < 3; k++) {
            const t = at + k * 0.035 + Math.random() * 0.02, c = noise(a, 0.02), bc = filter(a, 'bandpass', 2800 + Math.random() * 2400, 1.5);
            c.connect(bc).connect(env(a, t, [[0.002, v * (0.35 + Math.random() * 0.3)], [0.018, 0.0001]])).connect(to); c.start(t);
        }
        const p = noise(a, 0.09), plp = filter(a, 'lowpass', 520);
        p.connect(plp).connect(env(a, at + len, [[0.008, v * 0.9], [0.08, 0.0001]])).connect(to); p.start(at + len);
    },
    /** A blossom touched on the research page's branch: the smallest whisper of air, a petal stirring. */
    petal(a, to, at) {
        const s = noise(a, 0.26), hp = filter(a, 'highpass', 2600), bp = filter(a, 'bandpass', 5600 + Math.random() * 1400, 0.7);
        s.connect(hp).connect(bp).connect(env(a, at, [[0.04, FOLEY.petal], [0.24, 0.0001]])).connect(to); s.start(at);
    },
    breeze(a, to, at, len = 2.6) {
        const v = FOLEY.breeze, s = noise(a, len), bp = filter(a, 'bandpass', 380, 0.5);
        bp.frequency.setValueAtTime(300, at); bp.frequency.linearRampToValueAtTime(620, at + len * 0.45); bp.frequency.linearRampToValueAtTime(340, at + len);
        s.connect(bp).connect(env(a, at, [[len * 0.4, v], [len, 0.0001]])).connect(to); s.start(at);
        SOUNDS.rustle(a, to, at + len * 0.3, len * 0.5, 0.5);
    }
};

// On a phone, the knocks are felt too: a short tap of the motor, where the phone has one to give.
const TAPS = { clack: 6, seal: 14, bump: 18, pantograph: 10 };
const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
export const tap = ms => { if (touch && navigator.vibrate) try { navigator.vibrate(ms); } catch { /* fine */ } };

/** Plays a sound now, if the visitor has let the page make sounds. */
const lastPlayed = {};
export function play(name, ...args) {
    if (!ready()) return;
    const now = performance.now();
    if (RESTS[name] && now - (lastPlayed[name] ?? -Infinity) < RESTS[name]) return;
    lastPlayed[name] = now;
    if (TAPS[name]) tap(TAPS[name]);
    SOUNDS[name](ac, out, ac.currentTime + 0.005, ...args);
}

/**
 * How each kind of sliding door sounds: its run along the track (the band of the rub, and how
 * loud) and how it stops. Shoji are light lattice and paper, and stop with a crisp clack; fusuma
 * are paper over a frame, and stop with a muffled tap. The rooms' doors are fusuma.
 */
export const DOORS = {
    shoji: { band: 1, loud: 1, stop: 'clack' },
    fusuma: { band: 0.8, loud: 0.7, stop: 'pad' }
};

/** A sliding door of `kind` (DOORS): it runs along its track, and stops. */
export function door(len = 0.45, kind = 'fusuma') {
    if (!ready()) return;
    const D = DOORS[kind] || DOORS.fusuma, t = ac.currentTime + 0.005;
    SOUNDS.slide(ac, out, t, len, D.band, D.loud); SOUNDS[D.stop](ac, out, t + len);
    clearTimeout(doorTap); doorTap = setTimeout(() => tap(TAPS.clack), len * 1000);
}

/**
 * The entrance's cues: [time on the drawing's clock, sound, its length]. Each is heard as the
 * clock passes it (never late: a cue already well past, say after the tab was away, is let go).
 */
export function cueList(art, brush, B, title, later) {
    const cues = [];
    if (brush) {
        // Brush times are on the page's clock (`clock`); the rest of the drawing waits `later` behind it.
        brush.strokes.forEach(s => cues.push([B.paint.from + s.i * B.paint.each - later, 'brush', B.paint.each]));
        cues.push([brush.painted + B.hold - later, 'pen', B.morph]);          // the strokes sliding into walls
    }
    for (const p of art.paths) if (p.slide) cues.push([p.t, 'slide', p.d * 0.9], [p.t + p.d, 'clack']);
    cues.push([title.seal.at + title.seal.ms * 0.4, 'seal']);
    return cues.sort((x, y) => x[0] - y[0]);
}

/** Called every frame with the drawing's clock `T`: plays the cues it has just passed. */
export function cue(cues, T) {
    const from = last; last = T;
    if (!ready() || from === null) return;
    for (const [at, name, len] of cues) if (at > from && at <= T && T - at < 0.15) play(name, len);
}
