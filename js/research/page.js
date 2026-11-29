// The research page: reads the record, paints the plum branch, and writes the list of
// papers under it as plain linked text.

import { ME, shown, shortList } from '../record.js?v=20261128-1947';
import { layout } from './branch.js?v=20261128-1947';
import { paint } from './paint.js?v=20261128-1947';

const svg = document.getElementById('branch'), caption = document.getElementById('caption'), list = document.getElementById('papers');
const legend = caption.innerHTML;
// A tall screen hangs the painting as a hanging scroll; a wide one as a handscroll.
const tall = matchMedia('(max-aspect-ratio: 4/5)');

const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
const roleText = b => (b.role === 'first author' || b.role === 'first inventor' ? b.role : '');

/** The caption under the painting: the blossom pointed at, or the legend. */
function show(b) {
    if (!b) { caption.innerHTML = legend; return; }
    const it = b.item, where = it.number ? `${it.number}, patent ${it.status}` : `${it.venue}, ${it.year}`;
    caption.replaceChildren(el('strong', it.title), el('span', ` · ${where}`), ...(roleText(b) ? [el('span', ` · ${roleText(b)}`, 'led')] : []));
}

/** The papers and the patent, newest first, as text: what the painting shows, readably. */
function writeList(record) {
    const r = shown(record);
    const items = [...r.publications.map(p => ({ ...p, when: p.year })), ...r.patents.map(p => ({ ...p, when: Number(p.filed.slice(0, 4)), patent: true }))]
        .sort((a, b) => b.when - a.when);
    list.replaceChildren(...items.map(p => {
        const li = el('li');
        const a = el('a', p.title); a.href = p.link; a.rel = 'noopener noreferrer'; a.target = '_blank';
        const who = el('span', '', 'who');
        shortList(p.authors || p.inventors).forEach((n, i) => {
            if (i) who.append(', ');
            who.append(n === ME ? el('b', n) : n);
        });
        const where = el('span', p.patent ? `${p.number}, patent ${p.status}, filed ${p.when}` : `${p.venue}${/'\d\d\b/.test(p.venue) ? '' : `, ${p.year}`}`, 'where');
        li.append(a, who, where);
        if (p.role === 'first author' || p.role === 'first inventor') li.append(el('span', p.role, 'led mono'));
        return li;
    }));
}

let record, L;
function draw(animate) { L = layout(record, { hang: tall.matches ? 'tall' : 'wide' }); return paint(svg, L, { onPoint: show, animate }); }

// ── The tree handed over from the house ─────────────────────────────────
// Leaning into the plum tree in the garden, the house went to bare paper around it and
// noted where the tree stood on the screen. The page starts there: the same tree, in the
// same place, which then glides to where it hangs here as the page comes up around it.
// Going back, it glides back to that place before the house takes it up again.
const root = document.documentElement;
function houseHadIt() {
    try {
        const at = JSON.parse(sessionStorage.getItem('plum-at'));
        // Only on the same screen: turned or resized, the house would have it elsewhere.
        return at && Math.abs(at.w - innerWidth) < 3 && Math.abs(at.h - innerHeight) < 3 ? at : null;
    } catch { return null; }
}
/**
 * The part of the painting to show so its tree sits where the house had it on screen:
 * a viewBox, lining up the two points across the crown. Zooming the view (rather than
 * scaling the picture) keeps every line the house's width on screen.
 */
function houseView(at) {
    const box = svg.getBoundingClientRect(), k0 = box.width / L.w;
    const [pa, pb] = L.crown, ha = [at.a[0] * innerWidth, at.a[1] * innerHeight], hb = [at.b[0] * innerWidth, at.b[1] * innerHeight];
    const k = Math.hypot(hb[0] - ha[0], hb[1] - ha[1]) / Math.hypot(pb[0] - pa[0], pb[1] - pa[1]);   // screen px per unit
    const mid = [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2], hm = [(ha[0] + hb[0]) / 2, (ha[1] + hb[1]) / 2];
    return [mid[0] - (hm[0] - box.left) / k, mid[1] - (hm[1] - box.top) / k, box.width / k, box.height / k].map((v, i) => (k0 ? v : [0, 0, L.w, L.h][i]));
}
const ease = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
/** Moves the painting's view from one viewBox to another over `ms`. */
function glide(from, to, ms) {
    return new Promise(done => {
        let t0;
        const step = now => {
            t0 ??= now;
            const k = ease(Math.min(1, (now - t0) / ms));
            svg.setAttribute('viewBox', from.map((v, i) => v + (to[i] - v) * k).join(' '));
            if (k < 1) requestAnimationFrame(step); else done();
        };
        requestAnimationFrame(step);
    });
}
function arriveFromGarden() {
    const at = houseHadIt();
    if (!at) { window.Wayfinding.reveal(); draw(true); return; }
    draw(false);
    const whole = [0, 0, L.w, L.h], there = houseView(at);
    svg.setAttribute('viewBox', there.join(' '));
    root.classList.add('paper-hold'); window.Wayfinding.reveal();
    // A breath where the house left it, then it glides to where it hangs, and the page comes up around it.
    setTimeout(() => glide(there, whole, 1300), 160);
    setTimeout(() => root.classList.remove('paper-hold'), 900);
}
if (window.Wayfinding) window.Wayfinding.beforeLeave = () => {
    const at = L && houseHadIt();
    if (!at) { svg.style.transition = 'opacity 0.4s'; svg.style.opacity = '0'; return 650; }
    root.classList.add('paper-hold');
    glide([0, 0, L.w, L.h], houseView(at), 1100);
    return 1250;
};
// ?poster: the painting alone, finished, for the picture of this work the house shows.
const posterView = new URLSearchParams(location.search).has('poster');
if (posterView) document.documentElement.classList.add('poster');
// Coming in from the garden, the page starts as bare paper with the tree on it (above).
const eyes = window.Wayfinding ? window.Wayfinding.open() : Promise.resolve();

Promise.all([fetch('../data/record.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }), eyes])
    .then(([data]) => {
        record = data;
        writeList(record);
        if (root.classList.contains('paper-first')) arriveFromGarden(); else draw(!posterView);
        // Turning the phone re-hangs the scroll, finished, without painting it again.
        tall.addEventListener('change', () => draw(false));
    })
    .catch(() => { if (window.Wayfinding) window.Wayfinding.reveal(); caption.textContent = 'The painting could not be loaded. The papers are on Google Scholar.'; });
