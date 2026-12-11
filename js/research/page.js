// The research page: reads the record, paints the plum branch, and writes the list of
// papers under it as plain linked text.

import { ME, shown, shortList } from '../record.js?v=0c10b60b89';
import { layout } from './branch.js?v=3feb80aa7c';
import { paint } from './paint.js?v=dfd5a93c70';
import { mountDial } from '../sound-dial.js?v=c39c64620f';
import { startAmbience } from '../playground/ambience.js?v=04ccc764f6';
import { play as foley } from '../playground/foley.js?v=69e2fa1a5c';

// How loud the site is: the sound dial, under the small plan of the house in the corner.
mountDial();
// The garden's own sound, as the house has it (ambience.js): here you're at the plum, where the wind
// is in the branches. A blossom touched stirs; a paper's card opens like a slip of paper, and is put down.
startAmbience({ plum: true });

const svg = document.getElementById('branch'), caption = document.getElementById('caption'), list = document.getElementById('papers');
const legend = caption.innerHTML;
const tag = document.getElementById('tag'), figure = svg.closest('figure');
// A tall screen hangs the painting as a hanging scroll; a wide one as a handscroll.
const tall = matchMedia('(max-aspect-ratio: 4/5), (horizontal-viewport-segments: 2)');

const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
const roleText = b => (b.role === 'first author' || b.role === 'first inventor' ? b.role : '');

/** The caption under the painting: the blossom pointed at, or the legend. */
let pointed = null;
function show(b) {
    if (b && b !== pointed) foley('petal');
    pointed = b;
    if (!b) { caption.innerHTML = legend; return; }
    const it = b.item, where = it.number ? `${it.number}, patent ${it.status}` : `${it.venue}, ${it.year}`;
    caption.replaceChildren(el('strong', it.title), el('span', ` · ${where}`), ...(roleText(b) ? [el('span', ` · ${roleText(b)}`, 'led')] : []), el('span', ' · pick it to open', 'hint'));
}

// ── A paper's card ──────────────────────────────────────────────────────
// Picking a blossom opens its card beside it, joined by a line of ink: when and where,
// the title, who wrote it, whether I led it, and the way to read it. It closes with ×,
// Escape, a click anywhere else, or picking another blossom.
let picked = null;
function pick(b, at) {
    if (picked && picked.el === at) { closeTag(); return; }
    if (picked) picked.el.classList.remove('picked');
    picked = { b, el: at };
    at.classList.add('picked');
    const it = b.item;
    tag.querySelector('.tag-when').textContent = it.number ? `${it.filed.slice(0, 4)} · patent ${it.status}` : `${it.year} · ${it.venue}`;
    tag.querySelector('h3').textContent = it.title;
    const who = tag.querySelector('.tag-who');
    who.replaceChildren();
    shortList(it.authors || it.inventors).forEach((n, i) => { if (i) who.append(', '); who.append(n === ME ? el('b', n) : n); });
    const led = tag.querySelector('.tag-led');
    led.textContent = roleText(b); led.hidden = !roleText(b);
    const read = tag.querySelector('.tag-read');
    read.href = it.link; read.textContent = it.number ? 'Read the patent ↗' : 'Read the paper ↗';
    tag.hidden = false;
    place(at);
    tag.classList.remove('open'); void tag.offsetWidth; tag.classList.add('open');
    foley('paper');
    read.focus({ preventScroll: true });
}
/** Beside the blossom: to its right if there's room, else its left; under it on a narrow screen. */
function place(at) {
    const f = figure.getBoundingClientRect(), r = at.querySelector('.bloom').getBoundingClientRect();
    const cx = r.left + r.width / 2 - f.left + figure.scrollLeft, cy = r.top + r.height / 2 - f.top + figure.scrollTop, reach = r.width / 2 + 14;
    const w = tag.offsetWidth, h = tag.offsetHeight;
    let side, x, y;
    if (f.width < 560) {
        side = cy + reach + h < f.height + 40 ? 'below' : 'above';
        x = Math.max(0, Math.min(f.width - w, cx - w / 2));
        y = side === 'below' ? cy + reach : cy - reach - h;
    } else {
        side = cx + reach + w <= f.width ? 'right' : 'left';
        x = side === 'right' ? cx + reach : cx - reach - w;
        y = Math.max(0, Math.min(f.height - h, cy - h / 2));
    }
    x = Math.max(0, Math.min(f.width - w, x));
    y = Math.max(0, y);
    tag.dataset.side = side;
    tag.style.left = `${x}px`; tag.style.top = `${y}px`;
    // Where along its edge the line of ink to the blossom meets it.
    tag.style.setProperty('--pin', `${side === 'right' || side === 'left' ? cy - y : cx - x}px`);
}
function closeTag() {
    if (!picked) return;
    foley('settle');
    const at = picked.el;
    at.classList.remove('picked');
    picked = null; tag.hidden = true; tag.classList.remove('open');
    if (document.activeElement === document.body || tag.contains(document.activeElement)) at.focus({ preventScroll: true });
}
tag.querySelector('.tag-close').addEventListener('click', closeTag);
addEventListener('keydown', e => { if (e.key === 'Escape') closeTag(); });
addEventListener('pointerdown', e => { if (picked && !tag.contains(e.target) && !e.target.closest('.blossom')) closeTag(); });
addEventListener('resize', () => { if (picked) place(picked.el); });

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
function draw(animate) { closeTag(); L = layout(record, { hang: tall.matches ? 'tall' : 'wide' }); return paint(svg, L, { onPoint: show, onPick: pick, animate }); }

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
// Each glide is one of a kind: hung again (the phone turned) part way, the old glide lets go.
let glides = 0;
function glide(from, to, ms) {
    const mine = ++glides;
    return new Promise(done => {
        let t0;
        const step = now => {
            if (mine !== glides) return;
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
    const nod = draw(false);
    const whole = [0, 0, L.w, L.h], there = houseView(at);
    svg.setAttribute('viewBox', there.join(' '));
    root.classList.add('paper-hold'); window.Wayfinding.reveal();
    // A breath where the house left it, then it glides to where it hangs, and the page comes up around it.
    setTimeout(() => glide(there, whole, 1300).then(() => nod.then(beckon => beckon())), 160);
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
        tall.addEventListener('change', () => { glides++; draw(false); });
    })
    .catch(() => { if (window.Wayfinding) window.Wayfinding.reveal(); caption.textContent = 'The painting could not be loaded. The papers are on Google Scholar.'; });
