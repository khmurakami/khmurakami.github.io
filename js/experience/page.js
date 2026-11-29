// The Experience room: reads the record, draws the house built in phases, and lists the
// same jobs under it as plain text.

import { shown } from '../record.js?v=20261128-1637';
import { layout } from './build.js?v=20261128-1637';
import { paint } from './paint.js?v=20261128-1637';

const svg = document.getElementById('sheet'), caption = document.getElementById('caption'), list = document.getElementById('jobs');
const key = caption.innerHTML;
// A tall screen puts the notes under the building; a wide one beside it.
const tall = matchMedia('(max-aspect-ratio: 4/5)');
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };

/** The caption under the drawing: the phase pointed at, with what I did there, or the key. */
function show(p) {
    if (!p) { caption.innerHTML = key; return; }
    const head = el('p');
    head.append(el('strong', p.title), ` · ${p.org} · ${p.when}`);
    const did = el('ul');
    for (const h of p.highlights || []) did.append(el('li', h));
    caption.replaceChildren(head, did);
}

/** The jobs and the school, newest first, as text: what the drawing shows, readably. */
function writeList(record) {
    const r = shown(record), month = m => (m === 'present' ? 'now' : m.replace('-', '.'));
    const items = [
        ...r.experience.map(e => ({ title: e.title, org: e.org, when: `${month(e.start)} – ${month(e.end)}`, highlights: e.highlights })),
        ...r.education.map(e => ({ title: e.degree, org: e.school, when: String(e.year), highlights: [] }))
    ];
    list.replaceChildren(...items.map(j => {
        const li = el('li');
        const head = el('p', '', 'job');
        head.append(el('strong', j.title), el('span', ` · ${j.org}`, 'org'), el('span', j.when, 'when mono'));
        li.append(head);
        if (j.highlights.length) { const ul = el('ul'); j.highlights.forEach(h => ul.append(el('li', h))); li.append(ul); }
        return li;
    }));
}

let record;
function draw(animate) { paint(svg, layout(record, { hang: tall.matches ? 'tall' : 'wide' }), { onPoint: show, animate }); }

// ?poster: the drawing alone, finished, for the picture the house shows through the door.
const posterView = new URLSearchParams(location.search).has('poster');
if (posterView) document.documentElement.classList.add('poster');
// Coming in from the house you sat down at the drafting table with your eyes shut:
// they open on the blank sheet, and then the house is drawn.
const eyes = window.Wayfinding ? window.Wayfinding.open() : Promise.resolve();

Promise.all([fetch('../data/record.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }), eyes])
    .then(([data]) => {
        record = data;
        writeList(record);
        draw(!posterView);
        tall.addEventListener('change', () => draw(false));
    })
    .catch(() => { caption.textContent = 'The drawing could not be loaded.'; });
