// Drawing the Experience room's sheet (laid out by build.js) into an <svg>, the way a
// drafter would: the ground line, then each phase of the house in the order it happened,
// its members inked in, its revision mark (Δ), its note typed and pointed at it; last,
// the revision cloud around the roof still going up.
//
// Colours come from CSS classes (experience.css), so it follows the house's paper and ink.

const NS = 'http://www.w3.org/2000/svg';
const add = (parent, tag, attrs = {}, cls) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (cls) e.setAttribute('class', cls);
    parent.appendChild(e);
    return e;
};
const ease = k => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);

/** A revision cloud: scallops all round a box, as drawings ring what changed. */
function cloudPath({ x, y, w, h }, r = 11) {
    let d = `M${x},${y}`;
    const side = (x0, y0, x1, y1) => {
        const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / (r * 2)));
        for (let i = 1; i <= n; i++) d += ` A${r},${r} 0 0 1 ${(x0 + (x1 - x0) * i / n).toFixed(1)},${(y0 + (y1 - y0) * i / n).toFixed(1)}`;
    };
    side(x, y, x + w, y); side(x + w, y, x + w, y + h); side(x + w, y + h, x, y + h); side(x, y + h, x, y);
    return d;
}

/**
 * Draws layout `L` into `svg`. `onPoint(phase | null)` is called when a phase (its note
 * or its part of the house) is pointed at, focused or tapped. With `animate`, it is
 * drawn in order; without, it appears finished.
 */
export function paint(svg, L, { onPoint = () => {}, animate = true } = {}) {
    svg.replaceChildren();
    svg.setAttribute('viewBox', `0 0 ${L.w} ${L.h}`);
    svg.classList.toggle('tall', L.hang === 'tall');   // a phone shows it small: the schedule's type is set larger
    const steps = [], at = (t0, d, f) => steps.push({ t0, d, f });
    const ink = (e, t0, d) => {
        const len = Math.hypot(e.x2.baseVal.value - e.x1.baseVal.value, e.y2.baseVal.value - e.y1.baseVal.value) + 1;
        if (e.classList.contains('planned') || e.classList.contains('scaffold')) { at(t0, d, k => e.setAttribute('opacity', k)); return; }
        e.setAttribute('stroke-dasharray', len);
        at(t0, d, k => e.setAttribute('stroke-dashoffset', len * (1 - k)));
    };
    const type = (e, text, t0, d) => at(t0, d, k => { e.textContent = text.slice(0, Math.ceil(text.length * k)); });

    // The ground, and the site's name for it.
    const g0 = add(svg, 'line', { x1: L.ground.x1, y1: L.ground.y, x2: L.ground.x2, y2: L.ground.y, 'stroke-width': 2 }, 'ink ground');
    ink(g0, 0, 0.5);
    const gl = add(svg, 'text', { x: L.ground.x1, y: L.ground.y - 8 }, 'mark');
    type(gl, 'GL', 0.3, 0.3);

    const groups = L.phases.map(p => {
        const g = add(svg, 'g', { tabindex: 0, role: 'button', 'aria-label': `${p.title}, ${p.org}, ${p.when}` }, `phase ${p.part}`);
        const body = add(g, 'g', {}, 'body');
        // The members, inked in one after another.
        p.lines.forEach((l, i) => ink(add(body, 'line', { x1: l.x1, y1: l.y1, x2: l.x2, y2: l.y2, 'stroke-width': l.w }, l.style), p.t + i * 0.035, 0.3));
        p.stones.forEach((s, i) => {
            const e = add(body, 'rect', { x: s.x, y: s.y, width: s.w, height: s.h }, 'stone');
            at(p.t + i * 0.05, 0.2, k => e.setAttribute('opacity', k));
        });
        const done = p.t + p.lines.length * 0.035 + 0.3;
        // Its revision mark: a triangle with the phase's number, on the part.
        const { x: tx, y: ty } = p.tag;
        const tag = add(g, 'g', {}, 'tag');
        add(tag, 'path', { d: `M${tx},${ty - 11} L${tx + 11},${ty + 8} L${tx - 11},${ty + 8} Z` });
        const tn = add(tag, 'text', { x: tx, y: ty + 5 }); tn.textContent = p.n;
        at(done, 0.25, k => tag.setAttribute('opacity', k));
        // Its line in the revision schedule, typed.
        const n = p.note, note = add(g, 'g', {}, 'note');
        add(note, 'rect', { x: n.x, y: n.y, width: n.w, height: n.h }, 'note-box');
        const line = k => n.y + n.h * k, pad = n.h * 0.14;
        const head = add(note, 'text', { x: n.x + pad, y: line(0.26) }, 'mark'), title = add(note, 'text', { x: n.x + pad, y: line(0.53) }, 'title'), org = add(note, 'text', { x: n.x + pad, y: line(0.78) }, 'org');
        type(head, `Δ${p.n}  ${p.when}`, done + 0.05, 0.35);
        type(title, p.title, done + 0.15, 0.45);
        type(org, p.org, done + 0.25, 0.35);
        at(done, 0.2, k => note.querySelector('rect').setAttribute('opacity', k));
        if (p.cloud) {
            const c = add(g, 'path', { d: cloudPath(p.cloud) }, 'cloud');
            const len = 2 * (p.cloud.w + p.cloud.h) * 1.6;
            c.setAttribute('stroke-dasharray', len);
            at(L.end - 0.4, 0.8, k => c.setAttribute('stroke-dashoffset', len * (1 - k)));
        }
        const point = () => { groups.forEach(x => x.classList.remove('on')); g.classList.add('on'); onPoint(p); };
        g.addEventListener('pointerenter', point);
        g.addEventListener('focus', point);
        g.addEventListener('click', point);
        return g;
    });
    svg.addEventListener('pointerleave', () => { groups.forEach(x => x.classList.remove('on')); onPoint(null); });

    if (!animate || matchMedia('(prefers-reduced-motion: reduce)').matches) { steps.forEach(s => s.f(1)); return; }
    steps.forEach(s => s.f(0));
    let start;
    const frame = now => {
        start ??= now;
        const t = (now - start) / 1000;
        let busy = false;
        for (const s of steps) { const k = Math.max(0, Math.min(1, (t - s.t0) / s.d)); s.f(ease(k)); if (k < 1) busy = true; }
        if (busy) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
}
