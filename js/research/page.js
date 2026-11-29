// The research page: reads the record, paints the plum branch, and writes the list of
// papers under it as plain linked text.

import { ME, shown, shortList } from '../record.js?v=20261128-1853';
import { layout } from './branch.js?v=20261128-1853';
import { paint } from './paint.js?v=20261128-1853';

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

let record;
function draw(animate) { paint(svg, layout(record, { hang: tall.matches ? 'tall' : 'wide' }), { onPoint: show, animate }); }

// ?poster: the scroll alone, finished, for the picture the house shows through the door.
const posterView = new URLSearchParams(location.search).has('poster');
if (posterView) document.documentElement.classList.add('poster');
// Coming in from the house you sat down before the scroll with your eyes shut:
// they open on blank paper, and then the brush paints.
const eyes = window.Wayfinding ? window.Wayfinding.open() : Promise.resolve();

Promise.all([fetch('../data/record.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }), eyes])
    .then(([data]) => {
        record = data;
        writeList(record);
        draw(!posterView);
        // Turning the phone re-hangs the scroll, finished, without painting it again.
        tall.addEventListener('change', () => draw(false));
    })
    .catch(() => { caption.textContent = 'The painting could not be loaded. The papers are on Google Scholar.'; });
