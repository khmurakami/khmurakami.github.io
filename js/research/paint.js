// Painting the plum branch (laid out by branch.js) into an <svg>, and animating it the
// way it would be painted: the brush moves from 2018 to today, each blossom opens as the
// brush passes its year, and the seal is pressed last.
//
// Colours come from CSS classes (research.css), so the painting follows the paper and
// ink of the rest of the site, day and night. Each blossom is a link to its paper.

const NS = 'http://www.w3.org/2000/svg';

function add(parent, tag, attrs = {}, cls) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (cls) e.setAttribute('class', cls);
    parent.appendChild(e);
    return e;
}

const ease = k => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);

/**
 * Paints layout `L` into `svg`. `onPoint(blossom | null)` is called when a blossom is
 * pointed at, focused or tapped, so the page can show its caption. With `animate`, it
 * is painted stroke by stroke; without, it appears finished.
 */
export function paint(svg, L, { onPoint = () => {}, animate = true } = {}) {
    svg.replaceChildren();
    svg.setAttribute('viewBox', `0 0 ${L.w} ${L.h}`);
    const steps = [];
    const at = (t0, d, f) => steps.push({ t0, d, f });

    // The wood: short runs, each its own width, painted in order.
    const wood = add(svg, 'g', {}, 'wood');
    for (const s of L.wood) {
        const e = add(wood, 'line', { x1: s.x1, y1: s.y1, x2: s.x2, y2: s.y2, 'stroke-width': s.w });
        const len = Math.hypot(s.x2 - s.x1, s.y2 - s.y1) + 1;
        e.setAttribute('stroke-dasharray', len);
        at(s.t, s.d + 0.02, k => e.setAttribute('stroke-dashoffset', len * (1 - k)));
    }
    for (const s of L.twigs) {
        const e = add(wood, 'line', { x1: s.x1, y1: s.y1, x2: s.x2, y2: s.y2, 'stroke-width': s.w });
        const len = Math.hypot(s.x2 - s.x1, s.y2 - s.y1) + 1;
        e.setAttribute('stroke-dasharray', len);
        at(s.t, 0.45, k => e.setAttribute('stroke-dashoffset', len * (1 - k)));
    }
    for (const d of L.dots) {
        const e = add(svg, 'ellipse', { cx: d.x, cy: d.y, rx: d.rx, ry: d.ry, transform: `rotate(${d.spin} ${d.x} ${d.y})` }, 'moss');
        at(d.t, 0.25, k => e.setAttribute('opacity', k));
    }

    // The blossoms, each a link to its paper.
    let held = null;
    const links = L.blossoms.map((b, i) => {
        const a = add(svg, 'a', { href: b.item.link, target: '_blank', rel: 'noopener noreferrer', 'aria-label': `${b.item.title}, ${b.item.venue || b.item.number}` }, `blossom ${b.kind}`);
        add(a, 'circle', { cx: b.x, cy: b.y, r: b.r + 6 }, 'hit');
        const stem = add(a, 'line', { x1: b.stem.x1, y1: b.stem.y1, x2: b.stem.x2, y2: b.stem.y2 }, 'stem');
        at(b.t - 0.15, 0.2, k => stem.setAttribute('opacity', k));
        const flower = add(a, 'g', {}, 'flower');
        if (b.kind === 'bud') {
            const angle = Math.atan2(b.y - b.stem.y1, b.x - b.stem.x1) * 180 / Math.PI + 90;
            add(flower, 'ellipse', { cx: b.x, cy: b.y, rx: b.r * 0.58, ry: b.r * 0.8, transform: `rotate(${angle} ${b.x} ${b.y})` }, 'petal');
        } else {
            const open = b.opening ? 0.8 : 1;
            for (let k = 0; k < 5; k++) {
                const a5 = (b.spin + k * 72) * Math.PI / 180;
                add(flower, 'circle', { cx: b.x + Math.cos(a5) * b.r * 0.54 * open, cy: b.y + Math.sin(a5) * b.r * 0.54 * open, r: b.r * (0.46 + 0.02 * ((i + k) % 4)) * open }, 'petal');
            }
            for (let k = 0; k < 9; k++) {
                const a9 = (k / 9) * Math.PI * 2 + b.spin, l = b.r * (0.4 + 0.04 * ((i + k) % 5));
                add(flower, 'line', { x1: b.x, y1: b.y, x2: b.x + Math.cos(a9) * l, y2: b.y + Math.sin(a9) * l }, 'stamen');
                add(flower, 'circle', { cx: b.x + Math.cos(a9) * l, cy: b.y + Math.sin(a9) * l, r: 1.2 }, 'anther');
            }
            add(flower, 'circle', { cx: b.x, cy: b.y, r: b.r * 0.14 }, 'heart');
        }
        at(b.t, 0.7, k => {
            flower.setAttribute('opacity', Math.min(1, k * 1.4));
            flower.setAttribute('transform', `translate(${b.x} ${b.y}) scale(${0.3 + 0.7 * k}) rotate(${(1 - k) * -36}) translate(${-b.x} ${-b.y})`);
        });
        const point = () => { links.forEach(l => l.classList.remove('on')); a.classList.add('on'); onPoint(b); };
        a.addEventListener('pointerenter', point);
        a.addEventListener('focus', point);
        // On a touch screen the first tap reads the caption; a second tap opens the paper.
        a.addEventListener('click', e => { if (held !== a && matchMedia('(hover: none)').matches) { e.preventDefault(); held = a; point(); } });
        return a;
    });
    svg.addEventListener('pointerleave', () => { links.forEach(l => l.classList.remove('on')); onPoint(null); });

    // Where it starts and where it is now.
    // "2018" and "TODAY", where the layout left clear paper for them.
    const { start: s0, today: s1 } = L.labels;
    const startText = add(svg, 'text', { x: s0.x, y: s0.y, 'text-anchor': s0.anchor }, 'note');
    startText.textContent = '2018';
    at(0.4, 0.5, k => startText.setAttribute('opacity', k));
    const nowText = add(svg, 'text', { x: s1.x, y: s1.y, 'text-anchor': s1.anchor }, 'note now');
    nowText.textContent = 'TODAY';
    at(3.4, 0.5, k => nowText.setAttribute('opacity', k));

    // The seal, pressed last, with the name beside it, as a painter signs.
    const s = L.seal, cx = s.x + s.size / 2, cy = s.y + s.size / 2;
    const name = add(svg, 'text', { x: cx, y: s.y - 14, transform: `rotate(-90 ${cx} ${s.y - 14})` }, 'note signature');
    name.textContent = 'KALANI MURAKAMI';
    at(4.2, 0.8, k => name.setAttribute('opacity', k));
    const seal = add(svg, 'g', {}, 'seal-mark');
    add(seal, 'rect', { x: s.x, y: s.y, width: s.size, height: s.size, rx: 3 });
    const k1 = add(seal, 'text', { x: cx, y: s.y + s.size * 0.44 }); k1.textContent = '村';
    const k2 = add(seal, 'text', { x: cx, y: s.y + s.size * 0.86 }); k2.textContent = '上';
    at(4.7, 0.35, k => {
        seal.setAttribute('opacity', Math.min(1, k * 1.6));
        seal.setAttribute('transform', `translate(${cx} ${cy}) scale(${1.8 - 0.8 * k}) rotate(${-6 + 4 * k}) translate(${-cx} ${-cy})`);
    });

    // Paint it: stroke by stroke, or all at once for anyone who has asked for less motion.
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
