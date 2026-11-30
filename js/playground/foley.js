// Foley: the drawing's sounds, made live in Web Audio, never recordings. A brush on washi, a pen
// scratching, paper standing up, wood sliding on its track and stopping with a clack, the seal's
// thunk. All quiet, all under the picture.
//
// Nothing sounds until the visitor's first click, tap or key (browsers ask for that, and it's
// only polite): from then on the drawing's cues are heard as they come. On the first visit,
// the entrance's cues (plan.js calls `cue` every frame with the drawing's clock) are heard if
// that gesture comes while it's still drawing; later, a room's paper and its sliding door are.

const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
let ac = null, out = null, last = null, doorTap = 0;

/** How loud, overall and each sound. */
export const FOLEY = { step: 0.5, bump: 0.6, volume: 0.5, brush: 0.5, pen: 0.16, paper: 0.35, slide: 0.3, clack: 0.4, seal: 0.6 };

function wake() {
    if (!AC) return;
    if (!ac) { ac = new AC(); out = ac.createGain(); out.gain.value = FOLEY.volume; out.connect(ac.destination); }
    if (ac.state === 'suspended') ac.resume();
}
if (typeof window !== 'undefined') {
    // Every gesture, not just the first: a context the browser suspended again (the page kept for
    // Back, a phone call, a locked screen) is woken by the next one. Cheap when it's running.
    const again = () => { if (!ac || ac.state !== 'running') wake(); };
    addEventListener('pointerdown', again, true); addEventListener('keydown', again, true);
}
const ready = () => ac && ac.state === 'running';

// ── The sounds, each written onto any audio context `a` from `to`, starting at `at` ──
const noise = (a, len) => {
    const n = Math.max(1, Math.ceil(a.sampleRate * len)), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = a.createBufferSource(); s.buffer = buf; return s;
};
const filter = (a, type, f, q = 0.7) => { const b = a.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
const env = (a, at, pts) => { const g = a.createGain(); g.gain.setValueAtTime(0.0001, at); for (const [t, v] of pts) g.gain.linearRampToValueAtTime(v, at + t); return g; };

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
    }
};

// On a phone, the knocks are felt too: a short tap of the motor, where the phone has one to give.
const TAPS = { clack: 6, seal: 14, bump: 18 };
const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
export const tap = ms => { if (touch && navigator.vibrate) try { navigator.vibrate(ms); } catch { /* fine */ } };

/** Plays a sound now, if the visitor has let the page make sounds. */
export function play(name, ...args) {
    if (!ready()) return;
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
