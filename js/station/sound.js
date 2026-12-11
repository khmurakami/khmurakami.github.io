// The station's sounds, made live in Web Audio, never recordings: the crossing's bell (kan kan),
// the train's rumble coming on, the brakes letting out their breath, the door chime and the doors
// sliding, the joints of the rails going by under the car. Quiet, under the picture. Nothing
// sounds until the visitor's first click, tap or key, and all of it is as loud as the site's sound
// dial says (sound-level.js; the dial is under the small plan in the corner).

import { loudness, soundLevel, onSoundLevel } from '../sound-level.js?v=9249fddfb8';

const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
let ac = null, out = null;
const LOUD = { volume: 0.45, bell: 0.16, rumble: 0.5, hiss: 0.22, chime: 0.18, doors: 0.3, joint: 0.35 };

function wake() {
    if (!AC) return;
    if (!ac) { ac = new AC(); out = ac.createGain(); out.gain.value = LOUD.volume * loudness(); out.connect(ac.destination); }
    if (ac.state === 'suspended') ac.resume();
}
if (typeof window !== 'undefined') {
    const again = () => { if (!ac || ac.state !== 'running') wake(); };
    addEventListener('pointerdown', again, true); addEventListener('keydown', again, true);
}
const ready = () => ac && ac.state === 'running' && soundLevel() > 0;
onSoundLevel(v => { if (out) out.gain.setTargetAtTime(LOUD.volume * loudness(v), ac.currentTime, 0.06); });

const noise = len => {
    const n = Math.max(1, Math.ceil(ac.sampleRate * len)), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = ac.createBufferSource(); s.buffer = buf; return s;
};
const filter = (type, f, q = 0.7) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
const env = (at, pts) => { const g = ac.createGain(); g.gain.value = 0.0001; g.gain.setValueAtTime(0.0001, at); for (const [t, v] of pts) g.gain.linearRampToValueAtTime(v, at + t); return g; };
function tone(f, at, len, v, type = 'sine') {
    const o = ac.createOscillator(); o.type = type; o.frequency.value = f;
    o.connect(env(at, [[0.005, v], [len, 0.0001]])).connect(out); o.start(at); o.stop(at + len + 0.02);
}

let bell = 0;
export const SOUND = {
    /** The crossing's bell: two struck notes, over and over, until `stop`. */
    bell(on) {
        clearInterval(bell); bell = 0;
        if (!on) return;
        const ring = () => { if (!ready()) return; const t = ac.currentTime; tone(740, t, 0.32, LOUD.bell, 'triangle'); tone(1480, t, 0.12, LOUD.bell * 0.3); };
        ring(); bell = setInterval(ring, 430);
    },
    /** The train coming on: a low roar swelling over `len` seconds, then (if `away`) falling away. */
    rumble(len = 3, away = false) {
        if (!ready()) return;
        const t = ac.currentTime, s = noise(len + 0.2), lp = filter('lowpass', 180, 0.9);
        lp.frequency.setValueAtTime(away ? 420 : 140, t); lp.frequency.linearRampToValueAtTime(away ? 120 : 460, t + len);
        const g = away ? env(t, [[0.1, LOUD.rumble], [len, 0.0001]]) : env(t, [[len * 0.9, LOUD.rumble], [len + 0.15, 0.0001]]);
        s.connect(lp).connect(g).connect(out); s.start(t); s.stop(t + len + 0.2);
    },
    /** The brakes: a long falling hiss, and the last sigh of air as the train stands. */
    hiss(len = 1.6) {
        if (!ready()) return;
        const t = ac.currentTime, s = noise(len + 0.6), hp = filter('bandpass', 3400, 0.8);
        hp.frequency.setValueAtTime(4200, t); hp.frequency.linearRampToValueAtTime(2200, t + len);
        s.connect(hp).connect(env(t, [[0.2, LOUD.hiss * 0.6], [len, LOUD.hiss], [len + 0.5, 0.0001]])).connect(out); s.start(t); s.stop(t + len + 0.6);
    },
    /** The door chime, two notes, and the doors sliding (`open`, or shut). */
    doors(open = true) {
        if (!ready()) return;
        const t = ac.currentTime;
        if (open) { tone(988, t, 0.7, LOUD.chime); tone(784, t + 0.42, 0.9, LOUD.chime); }
        const at = t + (open ? 0.1 : 0), s = noise(0.8), bp = filter('bandpass', 600, 1.2);
        bp.frequency.setValueAtTime(800, at); bp.frequency.linearRampToValueAtTime(380, at + 0.7);
        s.connect(bp).connect(env(at, [[0.05, LOUD.doors], [0.55, LOUD.doors * 0.5], [0.75, 0.0001]])).connect(out); s.start(at); s.stop(at + 0.8);
        tone(140, at + 0.72, 0.12, LOUD.doors * 0.8, 'triangle');   // and the thump as they meet the frame
    },
    /** A rail joint going under a wheel and then its pair: ta-tan. */
    joint() {
        if (!ready()) return;
        const t = ac.currentTime;
        for (const dt of [0, 0.11]) {
            const s = noise(0.08), lp = filter('lowpass', 260, 1.5);
            s.connect(lp).connect(env(t + dt, [[0.004, LOUD.joint], [0.07, 0.0001]])).connect(out); s.start(t + dt);
        }
    },
    stop() { SOUND.bell(false); }
};
