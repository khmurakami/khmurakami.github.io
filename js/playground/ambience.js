// The house's own sound, under everything: the garden as it is where the visitor is, by their own
// clock and calendar, and now and then a local train going by down the path, past the station,
// its crossing's bell first. Made live in Web Audio (no recordings), quiet, through the same sound
// as the drawing's foley (foley.js), so the sound dial on the plan turns it all up, down or off.
// Nothing sounds until the visitor's first click, tap or key.
//
//   spring   small birds and the bush warbler by day; frogs at night
//   summer   cicadas by day, and the wind chime on the veranda in the gusts; higurashi at dusk;
//            bell crickets and frogs at night
//   autumn   small birds by day; bell crickets and pine crickets from dusk
//   winter   a harder wind; crows by day; a temple's bell far off at night
//   always   the air moving, in gusts; a train down the path every few minutes
//
// ?date=2026-07-05 and ?hour=21 hear another day and hour.

import { audio, noise, filter, env, ring, whistle, SOUNDS } from './foley.js?v=9ce03ea828';

/** How loud, and how often (seconds between, at random within): by season and the part of the day. */
export const AMBIENCE = {
    bus: 1.4,                                                      // the garden, under the foley
    air: { day: 0.05, night: 0.035, winter: 1.45, cut: 520, gust: [3, 7] },
    cicada: 0.018,
    heard: {
        spring: { day: { chirp: [5, 14], uguisu: [50, 120] }, dusk: { chirp: [14, 30] }, night: { frog: [7, 16] } },
        summer: { day: { cicada: true, furin: true, chirp: [20, 40] }, dusk: { higurashi: [10, 22], furin: true }, night: { suzumushi: [1.5, 4], frog: [5, 12] } },
        autumn: { day: { chirp: [8, 18] }, dusk: { suzumushi: [2, 5], chirp: [20, 40] }, night: { suzumushi: [2, 5], matsumushi: [5, 11] } },
        winter: { day: { crow: [30, 70], chirp: [25, 50] }, dusk: { crow: [25, 50] }, night: { bell: [90, 200] } }
    },
    train: [150, 300], firstTrain: [35, 80]
};

const query = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
const rnd = (lo, hi) => lo + Math.random() * (hi - lo);

/** The season and the part of the day (day, dusk, night) where the visitor is. */
export function when(d = new Date()) {
    const date = query.has('date') ? new Date(`${query.get('date')}T12:00`) : d;
    const hour = query.has('hour') ? Number(query.get('hour')) : d.getHours() + d.getMinutes() / 60;
    const m = date.getMonth();
    const season = m === 11 || m < 2 ? 'winter' : m < 5 ? 'spring' : m < 8 ? 'summer' : 'autumn';
    const dusk = season === 'summer' ? [18, 19.75] : season === 'winter' ? [16.25, 17.5] : [17, 18.5];
    const part = hour >= 5 && hour < dusk[0] ? 'day' : hour >= dusk[0] && hour < dusk[1] ? 'dusk' : 'night';
    return { season, part };
}

/** The wind chime (fūrin) on the veranda, stirred by a gust: a glass bell, one to three strikes. */
function furin(a, to, at) {
    const n = 1 + Math.floor(Math.random() * 3), f = 2600 + Math.random() * 250;
    for (let i = 0; i < n; i++) {
        const t = at + i * (0.09 + Math.random() * 0.16), v = 0.022 * (1 - i * 0.25);
        ring(a, to, t, f, 1.3, v); ring(a, to, t, f * 2.27, 0.6, v * 0.4); ring(a, to, t, f * 3.6, 0.25, v * 0.2);
    }
}

/** Each call, written onto any audio context `a` from `to`, starting at `at`. */
export const CALLS = {
    /** A small bird (a white-eye, a tit) in the garden: two to four quick, bright notes, each falling. */
    chirp(a, to, at) {
        const n = 2 + Math.floor(Math.random() * 3), f = 3400 + Math.random() * 1400, v = 0.035;
        for (let i = 0; i < n; i++) {
            const t = at + i * (0.07 + Math.random() * 0.05), f0 = f * (1 + (Math.random() - 0.5) * 0.12);
            whistle(a, to, t, [[0, f0], [0.05, f0 * 0.75]], [[0.006, v], [0.04, v * 0.6], [0.055, 0.0001]]);
        }
    },
    /** The bush warbler in the plum (foley.js has its song), a little further off than when the tree stands up. */
    uguisu(a, to, at) { const g = a.createGain(); g.gain.value = 0.5; g.connect(to); SOUNDS.uguisu(a, g, at); },
    /** Frogs in a paddy down the lane, far off: a few croaks, "kero kero". */
    frog(a, to, at) {
        const n = 2 + Math.floor(Math.random() * 4), f = 240 + Math.random() * 90, lp = filter(a, 'lowpass', 1400);
        lp.connect(to);
        for (let i = 0; i < n; i++) for (const [dt, k] of [[0, 1], [0.075, 0.8]]) {
            const t = at + i * 0.2 + dt, o = a.createOscillator(), bp = filter(a, 'bandpass', 850, 3);
            o.type = 'sawtooth'; o.frequency.setValueAtTime(f * k * 1.08, t); o.frequency.linearRampToValueAtTime(f * k, t + 0.05);
            o.connect(bp).connect(env(a, t, [[0.004, 0.05], [0.05, 0.0001]])).connect(lp); o.start(t); o.stop(t + 0.07);
        }
    },
    /** A higurashi at dusk: "kana-kana-kana", a run of clear pulses falling away in pitch and loudness. */
    higurashi(a, to, at) {
        const o = a.createOscillator(), g = a.createGain(), n = 14 + Math.floor(Math.random() * 8), rate = 8.5, f = 4300 + Math.random() * 300;
        o.type = 'sine'; o.frequency.setValueAtTime(f, at); o.frequency.linearRampToValueAtTime(f * 0.86, at + n / rate);
        g.gain.setValueAtTime(0.0001, at);
        for (let i = 0; i < n; i++) {
            const t = at + i / rate, v = 0.03 * (i < 3 ? (i + 1) / 3 : 1 - ((i - 3) / n) * 0.8);
            g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
        }
        o.connect(g).connect(to); o.start(at); o.stop(at + n / rate + 0.15);
    },
    /** A bell cricket (suzumushi) in the grass: "riiin", a quick buzz of a high note, two or three times. */
    suzumushi(a, to, at) {
        const f = 4400 + Math.random() * 300, reps = 2 + Math.floor(Math.random() * 2);
        for (let r = 0; r < reps; r++) {
            const t0 = at + r * (0.55 + Math.random() * 0.2), len = 0.32 + Math.random() * 0.12, o = a.createOscillator(), g = a.createGain();
            o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t0);
            for (let t = t0; t < t0 + len; t += 1 / 38) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.014, t + 0.006); g.gain.linearRampToValueAtTime(0.0001, t + 0.022); }
            o.connect(g).connect(to); o.start(t0); o.stop(t0 + len + 0.05);
        }
    },
    /** A pine cricket (matsumushi): "chin-chirorin", two bright ticks and a little rolling trill. */
    matsumushi(a, to, at) {
        const f = 4700 + Math.random() * 300;
        ring(a, to, at, f, 0.06, 0.014); ring(a, to, at + 0.13, f, 0.06, 0.012);
        for (let i = 0; i < 5; i++) ring(a, to, at + 0.32 + i * 0.045, i % 2 ? f * 0.9 : f, 0.04, 0.011);
    },
    /** A crow on a wire, far off: two or three hoarse caws. */
    crow(a, to, at) {
        const n = 2 + Math.floor(Math.random() * 2), lp = filter(a, 'lowpass', 2400);
        lp.connect(to);
        for (let i = 0; i < n; i++) {
            const t = at + i * (0.42 + Math.random() * 0.1), o = a.createOscillator(), bp = filter(a, 'bandpass', 1300, 1.6);
            o.type = 'sawtooth'; o.frequency.setValueAtTime(560, t); o.frequency.linearRampToValueAtTime(470, t + 0.26);
            o.connect(bp).connect(env(a, t, [[0.03, 0.05], [0.18, 0.035], [0.27, 0.0001]])).connect(lp); o.start(t); o.stop(t + 0.3);
        }
    },
    /** A temple's bell far off on a winter's night: one deep stroke, humming a long time. */
    bell(a, to, at) {
        const lp = filter(a, 'lowpass', 900);
        lp.connect(to);
        for (const [f, d, v] of [[118, 9, 0.032], [196, 7, 0.019], [262, 5, 0.013], [377, 3.5, 0.008], [529, 2.2, 0.005]]) ring(a, lp, at, f, d, v);
        const n = noise(a, 0.1), low = filter(a, 'lowpass', 220);
        n.connect(low).connect(env(a, at, [[0.005, 0.03], [0.09, 0.0001]])).connect(lp); n.start(at);
    },
    /**
     * A local train going by down the path, past the station, far off: the crossing's bell first
     * (the station film's own two notes), then the rumble coming up with the rail joints under it,
     * ta-tan, ta-tan, and going away, and the bell stopping.
     */
    train(a, to, at) {
        const far = filter(a, 'lowpass', 1600);
        far.connect(to);
        for (let t = at; t < at + 9; t += 0.43) { ring(a, far, t, 740, 0.3, 0.022, 'triangle'); ring(a, far, t, 1480, 0.1, 0.007); }
        const pass = at + 3, len = 5.5, r = noise(a, len + 1), lp = filter(a, 'lowpass', 200, 0.8);
        lp.frequency.setValueAtTime(140, pass); lp.frequency.linearRampToValueAtTime(320, pass + len * 0.5); lp.frequency.linearRampToValueAtTime(150, pass + len);
        r.connect(lp).connect(env(a, pass, [[len * 0.45, 0.13], [len * 0.6, 0.11], [len, 0.0001]])).connect(far); r.start(pass); r.stop(pass + len + 1);
        for (let t = pass + 1.2; t < pass + len - 0.6; t += 0.62) for (const dt of [0, 0.11]) {
            const j = noise(a, 0.07), jl = filter(a, 'lowpass', 280, 1.4), k = Math.sin((Math.PI * (t - pass)) / len);
            j.connect(jl).connect(env(a, t + dt, [[0.004, 0.07 * k], [0.06, 0.0001]])).connect(far); j.start(t + dt);
        }
    }
};

/** What plays all the time: the air (a loop of noise, low, in gusts) and the cicadas' sizzle, its flutter on it. */
function bed(a, to) {
    const air = noise(a, 4), lp = filter(a, 'lowpass', AMBIENCE.air.cut, 0.5), g = a.createGain();
    air.loop = true; g.gain.value = 0.0001;
    air.connect(lp).connect(g).connect(to); air.start();
    const sizzle = noise(a, 3), bp = filter(a, 'bandpass', 4600, 3), cg = a.createGain(), lfo = a.createOscillator(), flutter = a.createGain();
    sizzle.loop = true; cg.gain.value = 0; flutter.gain.value = 0; lfo.frequency.value = 7.5;
    lfo.connect(flutter).connect(cg.gain); lfo.start();
    sizzle.connect(bp).connect(cg).connect(to); sizzle.start();
    return { air: g, lp, cicada: cg, flutter };
}

/**
 * The garden on context `a`, into `to`, from time `start`: `ahead(t1, w)` writes what's heard from
 * where it got to up to `t1`, for the season and part of day `w` (when()). A gap (the sound was off,
 * or the page away) is let go, never caught up all at once.
 */
export function garden(a, to, start) {
    const B = bed(a, to), next = { train: start + rnd(...AMBIENCE.firstTrain) };
    let until = start, gustAt = start, sizzling = 0;
    return {
        ahead(t1, w) {
            const now = a.currentTime;
            if (until < now) { for (const k of Object.keys(next)) if (next[k] < now) next[k] = now + rnd(0, 6); gustAt = Math.max(gustAt, now); until = now; }
            const H = AMBIENCE.heard[w.season][w.part], A = AMBIENCE.air;
            const base = (w.part === 'day' ? A.day : A.night) * (w.season === 'winter' ? A.winter : 1);
            // The air, in gusts; a strong one sets the chime ringing in summer, and the leaves stirring.
            while (gustAt < t1) {
                const k = 0.55 + Math.random() * 0.9, at = gustAt;
                B.air.gain.setTargetAtTime(base * k, at, 1.4);
                B.lp.frequency.setTargetAtTime(A.cut * (0.7 + k * 0.5) * (w.season === 'winter' ? 1.5 : 1), at, 1.6);
                if (H.furin && k > 1.15) furin(a, to, at + 0.9);
                if (k > 1.2 && w.season !== 'winter') SOUNDS.rustle(a, to, at + 0.6, 1.2, 0.3);
                gustAt += rnd(...A.gust);
            }
            // The cicadas, on all through a summer's day.
            const on = H.cicada ? AMBIENCE.cicada : 0;
            if (on !== sizzling) { B.cicada.gain.setTargetAtTime(on, until, 2); B.flutter.gain.setTargetAtTime(on * 0.5, until, 2); sizzling = on; }
            // The calls, each now and then; those not heard now are forgotten until they are again.
            for (const k of Object.keys(next)) if (k !== 'train' && !Array.isArray(H[k])) delete next[k];
            for (const [name, every] of Object.entries(H)) {
                if (!Array.isArray(every)) continue;
                next[name] ??= until + rnd(0, every[1] * 0.6);
                while (next[name] < t1) { CALLS[name](a, to, next[name]); next[name] += rnd(...every); }
            }
            while (next.train < t1) { CALLS.train(a, to, next.train); next.train += rnd(...AMBIENCE.train); }
            until = t1;
        }
    };
}

/** Starts the garden's sound on the house: it begins once the page may make sounds, and rests while the page is away. */
export function startAmbience() {
    let G = null, bus = null;
    const tick = () => {
        const s = audio();
        if (!s) return;
        if (!G) { bus = s.ac.createGain(); bus.gain.value = 0; bus.connect(s.out); G = garden(s.ac, bus, s.ac.currentTime + 0.2); }
        const t = s.ac.currentTime, away = document.visibilityState !== 'visible';
        bus.gain.setTargetAtTime(away ? 0 : AMBIENCE.bus, t, away ? 0.3 : 1.5);
        if (!away) G.ahead(t + 1.5, when());
    };
    setInterval(tick, 500);
}
