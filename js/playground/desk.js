// The sheet on the desk. Coming in, the plan is a sheet of paper laid down on a desk: it arrives
// a little tilted and lifted, its shadow on the desk, and settles flat; then it is just the page.
// After that, the paper lies under a lamp: a faint sheen across the washi follows the visitor's
// hand, as light moves on a real sheet when you lean over it. The sheet itself is never left
// transformed (a transformed canvas draws soft), so the drawing stays crisp.
//
// Full length on the first visit, a brief settle after; still for reduced motion.

const root = document.documentElement, sheet = document.getElementById('sheet-1');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** How the sheet comes to rest, and how the lamp moves. */
export const DESK = {
    // Where it starts (as in playground.css, which places it before the first paint) and how long it takes.
    first: { ms: 1500, lift: 0.93, tilt: 7, turn: -1.4, drop: '2.5%' },   // first visit: lifted, tilted, settling
    again: { ms: 650, lift: 0.985, tilt: 2, turn: -0.3, drop: '0.6%' },   // later visits: a brief settle
    ease: 'cubic-bezier(0.2, 0.9, 0.25, 1)',
    lamp: { follow: 0.08, tilt: 60 }                                      // how quickly the sheen follows the hand; degrees of tilt across the sheet
};

function settle() {
    const kind = root.dataset.desk;
    if (!root.classList.contains('on-desk') || !kind || !sheet || !sheet.animate) { root.classList.remove('on-desk'); return; }
    const k = DESK[kind];
    // From where early.js and the stylesheet put it, flat: the end state is the page as it always is.
    const from = { scale: String(k.lift), rotate: `1 0 0 ${k.tilt}deg`, translate: `0 ${k.drop}`, transform: `rotateZ(${k.turn}deg)` };
    const to = { scale: '1', rotate: '1 0 0 0deg', translate: '0 0', transform: 'rotateZ(0deg)', boxShadow: '0 0 0 0 rgba(20, 14, 6, 0)' };
    const a = sheet.animate([from, to], { duration: k.ms, easing: DESK.ease, fill: 'forwards' });
    // A click or a key sets it straight down.
    const skip = () => a.finish();
    const done = () => {
        root.classList.remove('on-desk'); delete root.dataset.desk; a.cancel();
        removeEventListener('pointerdown', skip, true); removeEventListener('keydown', skip, true);
    };
    a.finished.then(done, done);
    addEventListener('pointerdown', skip, true); addEventListener('keydown', skip, true);
}

// The lamp: a sheen on the paper where the hand is, eased so it drifts rather than jumps.
function lamp() {
    const fine = matchMedia('(pointer: fine)').matches;
    // On a phone or tablet, tilting it moves the light instead, as tilting a sheet under a lamp
    // does. Only where the tilt is given freely: where a browser would ask the visitor first
    // (iOS), the lamp just stays put rather than interrupt with a question.
    const tilt = !fine && 'DeviceOrientationEvent' in window && typeof DeviceOrientationEvent.requestPermission !== 'function';
    if (calm || (!fine && !tilt)) return;
    const sheen = Object.assign(document.createElement('div'), { id: 'sheen' });
    sheen.setAttribute('aria-hidden', 'true');
    sheet.append(sheen);
    let tx = 0.5, ty = 0.4, x = tx, y = ty, raf = 0;
    const step = () => {
        x += (tx - x) * DESK.lamp.follow; y += (ty - y) * DESK.lamp.follow;
        sheen.style.setProperty('--lx', `${(x * 100).toFixed(2)}%`); sheen.style.setProperty('--ly', `${(y * 100).toFixed(2)}%`);
        raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.001 ? requestAnimationFrame(step) : 0;
    };
    const go = () => { if (!raf) raf = requestAnimationFrame(step); };
    if (fine) addEventListener('pointermove', e => { tx = e.clientX / innerWidth; ty = e.clientY / innerHeight; go(); }, { passive: true });
    else addEventListener('deviceorientation', e => {
        if (e.beta === null) return;
        // Held as it's usually held (tipped back about 40°): the light sits a little above the middle.
        const clamp = v => Math.max(0.05, Math.min(0.95, v));
        tx = clamp(0.5 + (e.gamma || 0) / DESK.lamp.tilt); ty = clamp(0.4 + ((e.beta || 0) - 40) / DESK.lamp.tilt); go();
    });
    step();
}

settle();
lamp();
