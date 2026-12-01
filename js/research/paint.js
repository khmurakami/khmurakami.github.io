// Painting the plum tree (laid out by branch.js) into an <svg>, drawn as the house draws
// it: fine ink wood, and blossoms of five round petals, white or red. Painted, it grows
// from the ground up in one unbroken stroke of time: the wood rises, each blossom opens
// as the growth passes its height, and the seal is pressed last.
//
// Lines keep the house's widths on screen whatever the painting's size (vector-effect),
// so when the house hands the tree over, it doesn't thicken or thin.
// Colours come from CSS classes (research.css), so it follows the paper and ink of the
// rest of the site, day and night. Each blossom is a button that opens its paper's card.

import { petals } from '../plum.js?v=be462d8a49';

const NS = 'http://www.w3.org/2000/svg';

function add(parent, tag, attrs = {}, cls) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (cls) e.setAttribute('class', cls);
    parent.appendChild(e);
    return e;
}

const smooth = k => k * k * (3 - 2 * k);
const outBack = k => 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);   // opens just past round, and settles
const clamp = k => Math.max(0, Math.min(1, k));

/** How the growth rises: from below the ground to past the top in `GROW` seconds. */
const GROW = 2.2;

/**
 * Paints layout `L` into `svg`. `onPoint(blossom | null)` is called when a blossom is
 * pointed at or focused, so the page can show its caption, and `onPick(blossom, element)`
 * when one is clicked, tapped or pressed, to open its card. With `animate`, it grows;
 * without, it appears finished. Returns a promise that settles when it's done, and
 * the blossoms nod once then, to show they can be picked.
 */
export function paint(svg, L, { onPoint = () => {}, onPick = () => {}, animate = true } = {}) {
    svg.replaceChildren();
    svg.setAttribute('viewBox', `0 0 ${L.w} ${L.h}`);
    // Each part is drawn by `f(k)`, k 0..1, as the growth passes heights v0..v1 (in tree units).
    const parts = [];
    const when = (v0, v1, f) => parts.push({ v0, v1, f, last: 0 });

    const wood = add(svg, 'g', {}, 'wood');
    // Lines keep their width on screen, and so do their dashes: a run's length is measured on screen.
    const onScreen = (svg.getBoundingClientRect().width || L.w) / L.w;
    for (const r of L.runs) {
        const e = add(wood, 'polyline', { points: r.pts.map(p => p.join(',')).join(' '), 'stroke-width': r.w });
        const len = (r.pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - r.pts[i - 1][0], p[1] - r.pts[i - 1][1]) : 0), 0) + 1) * onScreen;
        // Drawn in as the growth passes; once whole, it's a plain line (so zooming the view can't break it).
        when(r.v, r.v + r.len, k => {
            if (k >= 1) { e.removeAttribute('stroke-dasharray'); e.removeAttribute('stroke-dashoffset'); return; }
            e.setAttribute('stroke-dasharray', `${len} ${len}`); e.setAttribute('stroke-dashoffset', len * (1 - k));
        });
    }

    // The blossoms: each is a button that opens its paper's card (onPick). Pointing at one
    // lifts it and rings it; the ring stays on the one whose card is open.
    L.blossoms.forEach((b, i) => {
        const what = b.item.number ? 'patent' : 'paper';
        const g = add(svg, 'g', { role: 'button', tabindex: 0, 'aria-haspopup': 'dialog', 'aria-label': `${b.item.title}: open this ${what}` }, `blossom ${b.kind}`);
        g.dataset.i = i;
        add(g, 'circle', { cx: b.x, cy: b.y, r: b.reach * 1.35 }, 'hit');
        const ring = add(g, 'circle', { cx: b.x, cy: b.y, r: b.reach * 1.3, visibility: 'hidden' }, 'ring');
        if (b.stem) {
            const stem = add(g, 'line', { x1: b.stem.x1, y1: b.stem.y1, x2: b.stem.x2, y2: b.stem.y2 }, 'stem');
            when(b.v - 0.06, b.v, k => stem.setAttribute('opacity', k));
        }
        // The bloom lifts on hover (CSS, about its own middle); the flower inside it opens as it's painted.
        const bloom = add(g, 'g', {}, 'bloom'), flower = add(bloom, 'g', {}, 'flower');
        bloom.style.setProperty('--nod', `${0.2 + i * 0.09}s`);
        if (b.kind === 'bud') add(flower, 'ellipse', { cx: b.x, cy: b.y, rx: b.r * 0.75, ry: b.r * 1.1 }, 'petal');
        else for (const [x, y] of petals(b.x, b.y, b.r * (b.opening ? 0.9 : 1), b.spin)) add(flower, 'circle', { cx: x, cy: y, r: b.r * (b.opening ? 0.9 : 1) }, 'petal');
        when(b.v, b.v + 0.28, k => {
            ring.setAttribute('visibility', k > 0 ? 'visible' : 'hidden');
            flower.setAttribute('opacity', clamp(k * 2));
            const s = 0.25 + 0.75 * outBack(k);
            flower.setAttribute('transform', `translate(${b.x} ${b.y}) scale(${s}) rotate(${(1 - k) * -40}) translate(${-b.x} ${-b.y})`);
        });
        g.addEventListener('pointerenter', () => onPoint(b));
        g.addEventListener('focus', () => onPoint(b));
        g.addEventListener('click', () => onPick(b, g));
        g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(b, g); } });
    });
    svg.onpointerleave = () => onPoint(null);
    // Once it's all painted, the blossoms nod one after another, so you can see they can be picked.
    const beckon = () => {
        if (wood.parentNode !== svg) return;
        svg.classList.remove('beckon'); void svg.getBoundingClientRect(); svg.classList.add('beckon');
    };

    // "2018" at the foot and "TODAY" at the top, where the layout left clear paper for them.
    const { start: s0, today: s1 } = L.labels;
    const startText = add(svg, 'text', { x: s0.x, y: s0.y, 'text-anchor': s0.anchor }, 'note');
    startText.textContent = '2018';
    when(0, 0.3, k => startText.setAttribute('opacity', k));
    const nowText = add(svg, 'text', { x: s1.x, y: s1.y, 'text-anchor': s1.anchor }, 'note now');
    nowText.textContent = 'TODAY';
    when(L.height - 0.1, L.height + 0.2, k => nowText.setAttribute('opacity', k));

    // The seal, pressed last, with the name beside it, as a painter signs.
    const s = L.seal, cx = s.x + s.size / 2, cy = s.y + s.size / 2;
    const name = add(svg, 'text', { x: cx, y: s.y - 14, transform: `rotate(-90 ${cx} ${s.y - 14})` }, 'note signature');
    name.textContent = 'KALANI MURAKAMI';
    when(L.height, L.height + 0.35, k => name.setAttribute('opacity', k));
    const seal = add(svg, 'g', {}, 'seal-mark');
    add(seal, 'rect', { x: s.x, y: s.y, width: s.size, height: s.size, rx: 3 });
    const k1 = add(seal, 'text', { x: cx, y: s.y + s.size * 0.44 }); k1.textContent = '村';
    const k2 = add(seal, 'text', { x: cx, y: s.y + s.size * 0.86 }); k2.textContent = '上';
    when(L.height + 0.25, L.height + 0.45, k => {
        seal.setAttribute('opacity', clamp(k * 1.6));
        seal.setAttribute('transform', `translate(${cx} ${cy}) scale(${1.6 - 0.6 * smooth(k)}) rotate(${-5 + 4 * k}) translate(${-cx} ${-cy})`);
    });

    // Grow it, or show it finished for anyone who has asked for less motion.
    const top = L.height + 0.5;
    if (!animate || matchMedia('(prefers-reduced-motion: reduce)').matches) { parts.forEach(p => p.f(1)); if (animate) beckon(); return Promise.resolve(beckon); }
    parts.forEach(p => p.f(0));
    return new Promise(done => {
        let start;
        const frame = now => {
            if (wood.parentNode !== svg) { done(beckon); return; }
            start ??= now;
            // One growth front, rising smoothly from the ground to past the seal.
            const progress = clamp((now - start) / 1000 / GROW), front = -0.05 + smooth(progress) * (top + 0.05);
            for (const p of parts) {
                const k = clamp((front - p.v0) / (p.v1 - p.v0));
                if (k !== p.last) { p.f(k); p.last = k; }
            }
            if (progress < 1) requestAnimationFrame(frame); else { beckon(); done(beckon); }
        };
        requestAnimationFrame(frame);
    });
}
