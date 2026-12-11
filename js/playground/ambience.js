// The house's own sound, under everything: the garden as it is where the visitor is, by their own
// clock and calendar, and now and then a local train going by down the path, past the station,
// its crossing's bell first. Made live in Web Audio (no recordings), quiet, through the same sound
// as the drawing's foley (foley.js), so the sound dial turns it all up, down or off. Nothing
// sounds until the visitor's first click, tap or key.
//
//   dawn     sparrows chattering at first light (and higurashi at a summer's dawn)
//   spring   small birds and the bush warbler by day; frogs at night
//   summer   cicadas by day, and the wind chime on the veranda in the gusts; higurashi at dusk;
//            bell crickets and frogs at night
//   autumn   small birds by day; bell crickets and pine crickets from dusk
//   winter   a harder wind; crows by day; a temple's bell far off at night
//   always   the air moving, in gusts; the water trickling into the shishi-odoshi by the stepping
//            stones, and its bamboo knocking on its stone as it tips; a train down the path every
//            few minutes, but not between the last train (about 0:40) and the first (about 5)
//   the town's evening chime from its loudspeakers, at five (half past four in winter)
//   New Year's Eve: the temple's bell rung for the old year, from eleven to past midnight
//   Obon (13 to 16 August): the festival's drums far off, in the evening
//
// ?date=2026-07-05 and ?hour=21 hear another day and hour.

import { audio, noise, filter, env, ring, whistle, SOUNDS } from './foley.js?v=69e2fa1a5c';

/** How loud, and how often (seconds between, at random within): by season and the part of the day. */
export const AMBIENCE = {
    bus: 1.4,                                                      // the garden, under the foley
    air: { day: 0.05, night: 0.035, winter: 1.45, cut: 520, gust: [3, 7] },
    cicada: 0.018, trickle: 0.012,
    heard: {
        spring: { dawn: { suzume: [3, 8], chirp: [8, 16] }, day: { chirp: [5, 14], uguisu: [50, 120] }, dusk: { chirp: [14, 30] }, night: { frog: [7, 16] } },
        summer: { dawn: { suzume: [3, 8], higurashi: [15, 30] }, day: { cicada: true, furin: true, chirp: [20, 40] }, dusk: { higurashi: [10, 22], furin: true }, night: { suzumushi: [1.5, 4], frog: [5, 12] } },
        autumn: { dawn: { suzume: [4, 9], suzumushi: [4, 9] }, day: { chirp: [8, 18] }, dusk: { suzumushi: [2, 5], chirp: [20, 40] }, night: { suzumushi: [2, 5], matsumushi: [5, 11] } },
        winter: { dawn: { suzume: [6, 14], crow: [30, 60] }, day: { crow: [30, 70], chirp: [25, 50] }, dusk: { crow: [25, 50] }, night: { bell: [90, 200] } }
    },
    eve: [35, 55],              // the old year's bell
    obon: [18, 40],             // the festival's drums
    shishi: [21, 23],           // the bamboo filling and tipping: nearly the same each time
    train: [150, 300], firstTrain: [35, 80]
};

const query = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
const rnd = (lo, hi) => lo + Math.random() * (hi - lo);

/** The season, the part of the day (dawn, day, dusk, night), and what else the day has, where the visitor is. */
export function when(d = new Date()) {
    const date = query.has('date') ? new Date(`${query.get('date')}T12:00`) : d;
    const hour = query.has('hour') ? Number(query.get('hour')) : d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
    const m = date.getMonth(), day = date.getDate();
    const season = m === 11 || m < 2 ? 'winter' : m < 5 ? 'spring' : m < 8 ? 'summer' : 'autumn';
    const dawn = season === 'summer' ? [4.5, 6] : season === 'winter' ? [6.25, 7.25] : [5.25, 6.5];
    const dusk = season === 'summer' ? [18, 19.75] : season === 'winter' ? [16.25, 17.5] : [17, 18.5];
    const part = hour >= dawn[0] && hour < dawn[1] ? 'dawn' : hour >= dawn[1] && hour < dusk[0] ? 'day' : hour >= dusk[0] && hour < dusk[1] ? 'dusk' : 'night';
    const chimeAt = m >= 3 && m <= 8 ? 17 : 16.5;
    return {
        season, part,
        eve: (m === 11 && day === 31 && hour >= 23) || (m === 0 && day === 1 && hour < 0.75),
        obon: m === 7 && day >= 13 && day <= 16 && hour >= 18.5 && hour < 21.5,
        chime: hour >= chimeAt && hour < chimeAt + 0.03,
        closed: hour >= 0.67 && hour < 5
    };
}

/** The wind chime (fūrin) on the veranda, stirred by a gust: a glass bell, one to three strikes. */
function furin(a, to, at) {
    const n = 1 + Math.floor(Math.random() * 3), f = 2600 + Math.random() * 250;
    for (let i = 0; i < n; i++) {
        const t = at + i * (0.09 + Math.random() * 0.16), v = 0.022 * (1 - i * 0.25);
        ring(a, to, t, f, 1.3, v); ring(a, to, t, f * 2.27, 0.6, v * 0.4); ring(a, to, t, f * 3.6, 0.25, v * 0.2);
    }
}

/** A drum far off: the skin's low boom, falling, and its thud. */
function don(a, to, t, v) {
    const o = a.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(92, t); o.frequency.exponentialRampToValueAtTime(52, t + 0.35);
    o.connect(env(a, t, [[0.006, v], [0.45, 0.0001]])).connect(to); o.start(t); o.stop(t + 0.5);
    const n = noise(a, 0.08), lp = filter(a, 'lowpass', 320);
    n.connect(lp).connect(env(a, t, [[0.003, v * 0.6], [0.07, 0.0001]])).connect(to); n.start(t);
}
/** The drum's rim struck with the stick: a dry, wooden "ka". */
function ka(a, to, t, v) {
    const n = noise(a, 0.04), bp = filter(a, 'bandpass', 2100, 4);
    n.connect(bp).connect(env(a, t, [[0.002, v], [0.035, 0.0001]])).connect(to); n.start(t);
    ring(a, to, t, 930, 0.05, v * 0.4);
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
    /** Sparrows (suzume) on the eaves at first light: "chun, chun", two of them, chattering over each other. */
    suzume(a, to, at) {
        for (const [f, v, start] of [[3300 + Math.random() * 400, 0.03, 0], [3900 + Math.random() * 400, 0.022, 0.08 + Math.random() * 0.2]]) {
            const n = 2 + Math.floor(Math.random() * 4);
            for (let i = 0, t = at + start; i < n; i++, t += 0.16 + Math.random() * 0.22) {
                const f0 = f * (1 + (Math.random() - 0.5) * 0.1);
                whistle(a, to, t, [[0, f0], [0.012, f0 * 1.2], [0.05, f0 * 0.78]], [[0.004, v], [0.03, v * 0.5], [0.055, 0.0001]]);
            }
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
     * The festival's drums far off at Obon: a phrase of big drum and rim, "don, don, don-don, ka-ka,
     * don", played twice or three times, carried over the roofs (low, with its echo off the houses).
     */
    taiko(a, to, at) {
        const far = filter(a, 'lowpass', 1100), echo = a.createDelay(1), back = a.createGain();
        echo.delayTime.value = 0.19; back.gain.value = 0.28;
        far.connect(to); far.connect(echo).connect(back).connect(echo); back.connect(to);
        const beat = 0.3, phrase = [[0, 'don'], [2, 'don'], [4, 'don'], [5, 'don'], [6, 'ka'], [7, 'ka'], [8, 'don']];
        const times = 2 + Math.floor(Math.random() * 2);
        for (let p = 0; p < times; p++) for (const [b, kind] of phrase) {
            const t = at + (p * 10 + b) * beat + (Math.random() - 0.5) * 0.02;
            if (kind === 'don') don(a, far, t, 0.034); else ka(a, far, t, 0.013);
        }
    },
    /**
     * The town's evening chime from its loudspeakers, far off: a slow tune of its own (made for
     * this house), on the horn of a loudspeaker, coming back off the hills after it.
     */
    chime(a, to, at) {
        const horn = filter(a, 'bandpass', 1150, 0.7), far = filter(a, 'lowpass', 2400), echo = a.createDelay(1), back = a.createGain();
        echo.delayTime.value = 0.43; back.gain.value = 0.36;
        horn.connect(far).connect(to); far.connect(echo).connect(back).connect(echo); back.connect(to);
        // In the yo scale, the town's old five notes: a rise, a turn, a fall, and home.
        const N = { D: 587.3, E: 659.3, G: 784, B: 987.8, g: 392, a: 440 };
        const tune = [['g', 1], ['a', 1], ['D', 2], ['E', 1], ['D', 1], ['B', 2], ['a', 1], ['B', 1], ['D', 2], ['E', 1], ['G', 1], ['E', 1], ['D', 1], ['B', 1], ['a', 1], ['g', 3]];
        let t = at;
        for (const [n, beats] of tune) {
            const f = N[n], len = beats * 0.56;
            for (const [type, k] of [['triangle', 1], ['square', 0.18]]) {
                const o = a.createOscillator(), vib = a.createOscillator(), depth = a.createGain();
                o.type = type; o.frequency.value = f; vib.frequency.value = 5.2; depth.gain.value = f * 0.004;
                vib.connect(depth).connect(o.frequency);
                o.connect(env(a, t, [[0.05, 0.028 * k], [len * 0.8, 0.022 * k], [len + 0.05, 0.0001]])).connect(horn);
                o.start(t); o.stop(t + len + 0.1); vib.start(t); vib.stop(t + len + 0.1);
            }
            t += len;
        }
        return t - at;
    },
    /**
     * The shishi-odoshi by the stepping stones: its bamboo, filled, tips and spills into the stone
     * basin, swings back, and its end knocks on its stone, "kon", then once more, smaller, as it settles.
     */
    shishi(a, to, at) {
        const spill = noise(a, 0.35), bp = filter(a, 'bandpass', 1500, 0.9);
        spill.connect(bp).connect(env(a, at, [[0.03, 0.014], [0.12, 0.01], [0.32, 0.0001]])).connect(to); spill.start(at);
        for (const [dt, v] of [[0.38, 0.03], [0.52, 0.009]]) {
            const t = at + dt, o = a.createOscillator();
            o.type = 'sine'; o.frequency.setValueAtTime(560, t); o.frequency.exponentialRampToValueAtTime(470, t + 0.2);
            o.connect(env(a, t, [[0.003, v], [0.22, 0.0001]])).connect(to); o.start(t); o.stop(t + 0.25);
            ring(a, to, t, 1380, 0.07, v * 0.35);
            const c = noise(a, 0.012), cb = filter(a, 'bandpass', 3200, 1.2);
            c.connect(cb).connect(env(a, t, [[0.001, v * 0.6], [0.011, 0.0001]])).connect(to); c.start(t);
        }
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

/** Water trickling into the bamboo: a loop of little drops, each a quick bubble rising in pitch. */
function trickle(a, len = 3) {
    const n = Math.ceil(a.sampleRate * len), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
    for (let k = 0; k < len * 34; k++) {
        const i0 = Math.floor(Math.random() * n), f = 900 + Math.random() * 1500, dur = 0.012 + Math.random() * 0.03, amp = 0.2 + Math.random() * 0.8;
        for (let i = 0, m = Math.floor(dur * a.sampleRate); i < m; i++) {
            const t = i / a.sampleRate, j = (i0 + i) % n;
            d[j] += amp * Math.sin(2 * Math.PI * f * t * (1 + t / dur * 0.6)) * Math.exp(-t / (dur * 0.35)) * Math.min(1, i / 20);
        }
    }
    const s = a.createBufferSource(); s.buffer = buf; s.loop = true; return s;
}

/** What plays all the time: the air (a loop of noise, low, in gusts), the cicadas' sizzle with its flutter, the water. */
function bed(a, to, water) {
    const air = noise(a, 4), lp = filter(a, 'lowpass', AMBIENCE.air.cut, 0.5), g = a.createGain();
    air.loop = true; g.gain.value = 0.0001;
    air.connect(lp).connect(g).connect(to); air.start();
    const sizzle = noise(a, 3), bp = filter(a, 'bandpass', 4600, 3), cg = a.createGain(), lfo = a.createOscillator(), flutter = a.createGain();
    sizzle.loop = true; cg.gain.value = 0; flutter.gain.value = 0; lfo.frequency.value = 7.5;
    lfo.connect(flutter).connect(cg.gain); lfo.start();
    sizzle.connect(bp).connect(cg).connect(to); sizzle.start();
    if (water) {
        const w = trickle(a), wb = filter(a, 'bandpass', 1700, 0.6), wg = a.createGain();
        wg.gain.value = AMBIENCE.trickle; w.connect(wb).connect(wg).connect(to); w.start();
    }
    return { air: g, lp, cicada: cg, flutter };
}

/**
 * The garden on context `a`, into `to`, from time `start`: `ahead(t1, w)` writes what's heard from
 * where it got to up to `t1`, for the day `w` (when()). A gap (the sound was off, or the page away)
 * is let go, never caught up all at once. `o.plum`: heard from beside the plum, its branches in
 * the wind; `o.shishi` (on unless false): the water clacker, and `o.onKnock(t)` told when it tips.
 */
export function garden(a, to, start, o = {}) {
    const water = o.shishi !== false, B = bed(a, to, water), next = { train: start + rnd(...AMBIENCE.firstTrain) };
    if (water) next.shishi = start + rnd(3, 9);
    let until = start, gustAt = start, sizzling = 0, chimed = false;
    const kept = new Set(['train', 'shishi']);
    return {
        ahead(t1, w) {
            const now = a.currentTime;
            if (until < now) { for (const k of Object.keys(next)) if (next[k] < now) next[k] = now + rnd(0, 6); gustAt = Math.max(gustAt, now); until = now; }
            const H = { ...AMBIENCE.heard[w.season][w.part], ...(w.eve ? { bell: AMBIENCE.eve } : {}), ...(w.obon ? { taiko: AMBIENCE.obon } : {}) };
            const A = AMBIENCE.air, base = (w.part === 'day' ? A.day : A.night) * (w.season === 'winter' ? A.winter : 1);
            // The air, in gusts; a strong one sets the chime ringing in summer, and the leaves stirring.
            while (gustAt < t1) {
                const k = 0.55 + Math.random() * 0.9, at = gustAt;
                B.air.gain.setTargetAtTime(base * k, at, 1.4);
                B.lp.frequency.setTargetAtTime(A.cut * (0.7 + k * 0.5) * (w.season === 'winter' ? 1.5 : 1), at, 1.6);
                if (H.furin && k > 1.15) furin(a, to, at + 0.9);
                if (k > (o.plum ? 1.0 : 1.2) && w.season !== 'winter') SOUNDS.rustle(a, to, at + 0.6, 1.2, o.plum ? 0.45 : 0.3);
                gustAt += rnd(...A.gust);
            }
            // The cicadas, on all through a summer's day.
            const on = H.cicada ? AMBIENCE.cicada : 0;
            if (on !== sizzling) { B.cicada.gain.setTargetAtTime(on, until, 2); B.flutter.gain.setTargetAtTime(on * 0.5, until, 2); sizzling = on; }
            // The calls, each now and then; those not heard now are forgotten until they are again.
            for (const k of Object.keys(next)) if (!kept.has(k) && !Array.isArray(H[k])) delete next[k];
            for (const [name, every] of Object.entries(H)) {
                if (!Array.isArray(every)) continue;
                next[name] ??= until + rnd(0, every[1] * 0.6);
                while (next[name] < t1) { CALLS[name](a, to, next[name]); next[name] += rnd(...every); }
            }
            // The water clacker, as steady as the water filling it.
            while (water && next.shishi < t1) { CALLS.shishi(a, to, next.shishi); if (o.onKnock) o.onKnock(next.shishi); next.shishi += rnd(...AMBIENCE.shishi); }
            // The trains, but none between the last and the first.
            while (next.train < t1) { if (!w.closed) CALLS.train(a, to, next.train); next.train += rnd(...AMBIENCE.train); }
            // The evening chime, once, as the clock comes round to it.
            if (w.chime && !chimed) { chimed = true; CALLS.chime(a, to, Math.max(until, now) + 0.5); }
            until = t1;
        }
    };
}

/**
 * Starts the garden's sound on the page (the house; the plum's page with `{ plum: true }`): it
 * begins once the page may make sounds, and rests while the page is away. Each time the water
 * clacker tips, a 'shishi' event on window says so (the plan draws it tipping).
 */
export function startAmbience(o = {}) {
    let G = null, bus = null;
    const tick = () => {
        const s = audio();
        if (!s) return;
        if (!G) {
            bus = s.ac.createGain(); bus.gain.value = 0; bus.connect(s.out);
            G = garden(s.ac, bus, s.ac.currentTime + 0.2, { ...o, onKnock: t => setTimeout(() => dispatchEvent(new CustomEvent('shishi')), Math.max(0, (t - s.ac.currentTime) * 1000)) });
        }
        const t = s.ac.currentTime, away = document.visibilityState !== 'visible';
        bus.gain.setTargetAtTime(away ? 0 : AMBIENCE.bus, t, away ? 0.3 : 1.5);
        if (!away) G.ahead(t + 1.5, when());
    };
    setInterval(tick, 500);
}
