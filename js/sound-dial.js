// The sound dial: how loud the whole site is (sound-level.js), drawn as the house draws its compass.
// A ring; a scale of nine ticks round its top, each a little longer, from quiet to loud; an ink
// needle on the level; outside the ring, dashed in vermilion as the compass has the sun's path,
// the arc from quiet up to the level; and at its foot, in the gap of the scale, its word, 音.
// Turned right down, the needle rests on its stop, the arc goes, and the word goes pale.
//
// The house draws it on its plan, beside the compass (playground/draw.js, with paintDial below).
// Every work's page has it under the small plan of the house in its corner (mountDial below),
// in a box of the same paper, ink and type as that plan's. Pressed, the sound goes off, or back
// on; dragged round, it's turned up or down; from the keyboard it's a slider, and M, anywhere on
// the page, turns the sound off or back on.

import { soundLevel, setSoundLevel, toggleSound, onSoundLevel, loudness } from './sound-level.js?v=9249fddfb8';

/** Where the needle points for a level `k` (0 to 1): from its stop, 135° left of up, round through up to 135° right. */
export const dialAngle = k => (-0.75 + 1.5 * k) * Math.PI;

/** The level a point at angle `a` round from up (clockwise) turns it to; in the gap at the foot, the nearer end of the scale to `now`. */
export function levelAt(a, now) {
    const k = (a / Math.PI + 0.75) / 1.5;
    return k < 0 || k > 1 ? (now > 0.5 ? 1 : 0) : Math.round(k * 20) / 20;
}

/**
 * Paints the dial. `at(a, d)` is where on the screen a point is at angle `a` round from the
 * screen's up (clockwise) and distance `d` from the centre, in the same units as `r`; `side`
 * is the needle's half-width. `col` has ink, soft and accent; `font` sets its word.
 */
export function paintDial(g, at, { r, k, on, focus = false, col, font, side = r * 0.19 }) {
    const pts = n => Array.from({ length: n + 1 }, (_, i) => i / n);
    g.strokeStyle = col.soft; g.lineWidth = 0.8;
    g.beginPath(); for (const t of pts(48)) g.lineTo(...at(t * Math.PI * 2, r)); g.stroke();
    for (const t of pts(8)) {
        const a = dialAngle(t), len = r * (0.1 + 0.2 * t);
        g.beginPath(); g.moveTo(...at(a, r * 0.92 - len)); g.lineTo(...at(a, r * 0.92)); g.stroke();
    }
    if (on && k > 0.005) {
        g.setLineDash([2, 3]); g.strokeStyle = col.accent; g.beginPath();
        for (const t of pts(24)) g.lineTo(...at(dialAngle(t * k), r * 1.35));
        g.stroke(); g.setLineDash([]);
    }
    const a = dialAngle(Math.max(0, Math.min(1, k))), tip = at(a, r * 1.15), tail = at(a + Math.PI, r * 0.5);
    const left = at(a - Math.PI / 2, side), right = at(a + Math.PI / 2, side);
    g.fillStyle = col.ink; g.beginPath(); g.moveTo(...tip); g.lineTo(...right); g.lineTo(...tail); g.lineTo(...left); g.closePath(); g.fill();
    if (font) {
        const [tx, ty] = at(Math.PI, r * 1.65);
        g.fillStyle = on ? col.ink : col.soft; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('音', tx, ty);
    }
    // Focused from the keyboard: a vermilion ring round it, open at its foot for its word.
    if (focus) {
        g.strokeStyle = col.accent; g.lineWidth = 1.2; g.beginPath();
        for (const t of pts(48)) g.lineTo(...at(Math.PI + 0.42 + t * (Math.PI * 2 - 0.84), r * 1.6));
        g.stroke();
    }
}

/** Is this M, for the sound off or back on: anywhere but where words are typed. */
export const isMuteKey = e => (e.key === 'm' || e.key === 'M') && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat
    && !(e.target && e.target.closest && e.target.closest('input, textarea, select, [contenteditable]'));

/** A tick as the needle passes each mark: a fold of paper, as on the house. */
let ac = null;
function tick() {
    const v = 0.05 * loudness(); if (!v) return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    if (!ac) ac = new AC();
    if (ac.state === 'suspended') ac.resume();
    const t = ac.currentTime + 0.005, n = Math.ceil(ac.sampleRate * 0.03), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 4);
    const s = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = buf; bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 1.2; g.gain.value = v;
    s.connect(bp).connect(g).connect(ac.destination); s.start(t);
}

/**
 * Puts the dial on a work's page, under the small plan of the house in its corner (wayfinding.js),
 * in a box drawn like that plan's: its paper, its ink, its type, its edge.
 */
export function mountDial() {
    if (!document.querySelector('script[data-room]')) return null;   // a page with no small plan of the house (wayfinding.js)
    const box = document.createElement('div'), cv = document.createElement('canvas'), words = document.createElement('span');
    box.className = 'sound-dial'; box.tabIndex = 0;
    for (const [k, v] of Object.entries({ role: 'slider', 'aria-label': 'Sound', 'aria-valuemin': '0', 'aria-valuemax': '10', 'aria-keyshortcuts': 'M' })) box.setAttribute(k, v);
    cv.setAttribute('aria-hidden', 'true'); words.setAttribute('aria-hidden', 'true');
    const name = document.createElement('span'), lvl = document.createElement('span');
    name.textContent = 'Sound'; words.append(name, lvl); box.append(cv, words);
    const S = 54;   // the dial's square, in CSS pixels
    Object.assign(box.style, { outline: 'none', position: 'fixed', zIndex: 6, display: 'none', alignItems: 'center', gap: '8px', boxSizing: 'border-box', padding: '2px 9px 2px 4px', cursor: 'pointer', userSelect: 'none', touchAction: 'none' });
    Object.assign(cv.style, { width: `${S}px`, height: `${S}px`, display: 'block' });
    Object.assign(words.style, { display: 'flex', flexDirection: 'column', gap: '2px', whiteSpace: 'nowrap' });
    document.body.appendChild(box);

    let wf = null, k = soundLevel(), vk = 0, focus = false, raf = 0;
    const probe = document.createElement('i'); probe.style.display = 'none'; box.appendChild(probe);
    const accent = () => { probe.style.color = 'var(--accent, #c33f27)'; return getComputedStyle(probe).color; };

    /** Takes the look of the small plan's box, and sits under it. */
    function place() {
        wf = document.querySelector('.wayfinding');
        const cs = wf && getComputedStyle(wf);
        if (!wf || cs.display === 'none' || cs.visibility === 'hidden') { box.style.display = 'none'; return; }
        const r = wf.getBoundingClientRect(), where = wf.querySelector('.where');
        Object.assign(box.style, {
            display: 'flex', top: `${Math.round(r.bottom + 8)}px`, right: cs.right, width: `${Math.round(r.width)}px`,
            background: cs.backgroundColor, color: cs.color, border: cs.border, boxShadow: cs.boxShadow, opacity: cs.opacity,
            font: cs.font, letterSpacing: cs.letterSpacing, textTransform: cs.textTransform
        });
        name.style.color = where ? getComputedStyle(where).color : cs.color;
        paint();
    }
    function paint() {
        const dpr = Math.min(3, devicePixelRatio || 1);
        if (cv.width !== S * dpr) { cv.width = cv.height = S * dpr; }
        const g = cv.getContext('2d'), cs = getComputedStyle(box);
        g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, S, S);
        const c = [S / 2, S / 2 - 3], at = (a, d) => [c[0] + Math.sin(a) * d, c[1] - Math.cos(a) * d];
        const col = { ink: cs.color, soft: name.style.color || cs.color, accent: accent() };
        paintDial(g, at, { r: 15, k: vk, on: soundLevel() > 0, focus, col, font: `400 9px ${cs.fontFamily}` });
        const n = Math.round(soundLevel() * 10);
        lvl.textContent = n ? `${n} / 10` : 'Off';
        box.setAttribute('aria-valuenow', String(n)); box.setAttribute('aria-valuetext', n ? `${n} of 10` : 'off');
    }
    // The needle swings to the level, and settles.
    function swing() {
        raf = 0;
        vk += (k - vk) * 0.22;
        if (Math.abs(k - vk) < 0.002) vk = k; else raf = requestAnimationFrame(swing);
        paint();
    }
    const go = () => { if (!raf) raf = requestAnimationFrame(swing); };
    vk = k;   // at rest where it was left, as on the house
    // Turned here, a tick as it passes each mark (not when it's turned in another tab).
    const set = v => { const was = soundLevel(); setSoundLevel(v); if (soundLevel() > 0 && Math.round(soundLevel() * 10) !== Math.round(was * 10)) tick(); };
    const toggle = () => { const was = soundLevel(); toggleSound(); if (!was && soundLevel() > 0) tick(); };
    onSoundLevel(v => {
        k = v; if (matchMedia('(prefers-reduced-motion: reduce)').matches) vk = v;
        go(); paint();
    });

    // Pressed, off or back on; dragged round, turned.
    let press = null;
    const angle = e => { const r = cv.getBoundingClientRect(); return Math.atan2(e.clientX - (r.left + S / 2), (r.top + S / 2 - 3) - e.clientY); };
    box.addEventListener('pointerdown', e => { press = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, onDial: e.target === cv }; box.setPointerCapture(e.pointerId); e.preventDefault(); });
    box.addEventListener('pointermove', e => {
        if (!press || press.id !== e.pointerId) return;
        if (!press.moved && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 4) return;
        press.moved = true; set(levelAt(angle(e), soundLevel()));
    });
    box.addEventListener('pointerup', e => { if (press && press.id === e.pointerId && !press.moved) toggle(); press = null; });
    box.addEventListener('pointercancel', () => { press = null; });
    box.addEventListener('keydown', e => {
        const steps = { ArrowUp: 0.1, ArrowRight: 0.1, ArrowDown: -0.1, ArrowLeft: -0.1, PageUp: 0.3, PageDown: -0.3 };
        if (e.key in steps) set(Math.round((soundLevel() + steps[e.key]) * 10) / 10);
        else if (e.key === 'Home') set(0);
        else if (e.key === 'End') set(1);
        else if (e.key === 'Enter' || e.key === ' ') toggle();
        else return;
        e.preventDefault(); e.stopPropagation();
    });
    box.addEventListener('focus', () => { focus = box.matches(':focus-visible'); paint(); });
    box.addEventListener('blur', () => { focus = false; paint(); });
    addEventListener('keydown', e => { if (!e.defaultPrevented && isMuteKey(e)) { e.preventDefault(); toggle(); } });

    // Kept under the small plan, and in its colours as the lights go on and off.
    const watch = () => {
        place();
        if (wf && 'ResizeObserver' in window) new ResizeObserver(place).observe(wf);
        new MutationObserver(place).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });
        matchMedia('(prefers-color-scheme: dark)').addEventListener('change', place);
        addEventListener('resize', place);
        go();
    };
    if (document.querySelector('.wayfinding')) watch(); else addEventListener('DOMContentLoaded', () => requestAnimationFrame(watch));
    return box;
}
