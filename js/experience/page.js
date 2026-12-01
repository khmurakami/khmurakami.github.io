// The Experience room: my jobs as a game of riichi mahjong, played first person at a table
// with three plushes from the crane game: you walk in, sit down, and look around. The seat draw is where I studied; then each job is a hand,
// oldest first, and the job I'm in now is still being played. The jobs are listed again
// under the table as plain text.

import { shown } from '../record.js?v=0c10b60b89';
import { game, doraFacts } from './hands.js?v=d3298bca44';
import { Table } from './table.js?v=8f5fc894d8';
import * as sound from './sound.js?v=21bddaf891';

const stage = document.getElementById('stage'), card = document.getElementById('card'), nav = document.getElementById('rounds');
const list = document.getElementById('jobs'), note = document.getElementById('dora-note'), soundBtn = document.getElementById('sound');
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
const month = m => (m === 'present' ? 'now' : m.replace('-', '.'));

/** The jobs and the school, newest first, as text: what the table shows, readably. */
function writeList(record) {
    const r = shown(record);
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

let G, table, at = -1, facts = [], factAt = 0, sequence = 0;
const scenes = () => [G.seat ? { seat: true, ...G.seat } : null, ...G.hands].filter(Boolean);

/** The chips along the top: one per hand, to jump to it. */
function writeNav() {
    nav.replaceChildren(...scenes().map((s, i) => {
        const b = el('button', s.round.short, 'chip');
        b.type = 'button';
        b.setAttribute('aria-label', s.seat ? 'The seat draw' : `${s.round.en}: ${s.job.title}, ${s.job.org}`);
        if (s.present) b.classList.add('live');
        b.addEventListener('click', () => go(i));
        return b;
    }));
}

/** The card beside the table: while a hand plays, just its round and the job; once it's done, the rest. */
function writeCard(s, done) {
    const head = [el('p', s.seat ? `${s.round.jp} · ${s.round.en}` : `${s.round.jp} · ${s.round.en}`, 'card-round mono')];
    if (s.seat) {
        head.push(el('h2', s.school.degree), el('p', `${s.school.school} · ${s.school.year}`, 'card-org'));
    } else {
        head.push(el('h2', s.job.title), el('p', `${s.job.org} · ${month(s.job.start)} – ${month(s.job.end)}`, 'card-org'));
    }
    card.replaceChildren(...head);
    card.classList.toggle('pending', !done);
    if (!done) {
        const skip = el('button', 'Skip to result', 'sound');
        skip.type = 'button'; skip.addEventListener('click', () => table.skip());
        card.append(skip); return;
    }
    if (s.seat) {
        card.append(el('p', 'Where I sat down at the table. I drew 東, east, so I deal first.', 'story'));
    } else {
        const yaku = el('ul', '', 'yaku');
        for (const [jp, ro, en] of s.yaku.names) {
            const li = el('li');
            li.append(el('span', jp, 'kanji'), el('span', ro, 'romaji'), el('span', en, 'gloss'));
            yaku.append(li);
        }
        card.append(yaku, el('p', s.yaku.story, 'story'));
        if (s.round.honba) card.append(el('p', `Same seat, one more stick: a renchan. Promoted at ${s.job.org}.`, 'renchan'));
        card.append(el('h3', s.present ? 'What I’m doing' : 'What I did', 'mono'));
        const did = el('ol', '', 'did');
        for (const d of s.did) {
            const li = el('li');
            li.dataset.set = d.set;
            li.append(el('span', String(d.set + 1), 'num'), el('span', d.text));
            li.addEventListener('pointerenter', () => table.light(d.set));
            li.addEventListener('pointerleave', () => table.light(-1));
            did.append(li);
        }
        card.append(did);
    }
    const row = el('div', '', 'card-nav');
    const again = el('button', '↺ Again', 'again'); again.type = 'button'; again.addEventListener('click', () => go(at));
    row.append(again);
    if (at < scenes().length - 1) {
        const next = el('button', at === 0 && G.seat ? 'First hand →' : 'Next hand →', 'next'); next.type = 'button';
        next.addEventListener('click', () => go(at + 1));
        row.append(next);
    }
    card.append(row);
    card.classList.remove('in'); void card.offsetWidth; card.classList.add('in');
}

/** Plays scene `i`: the seat draw or a hand. */
async function go(i, instant = matchMedia('(prefers-reduced-motion: reduce)').matches) {
    if (!G) return;
    const all = scenes();
    at = Math.max(0, Math.min(all.length - 1, i));
    [...nav.children].forEach((b, k) => b.setAttribute('aria-current', k === at ? 'step' : 'false'));
    const s = all[at], mine = ++sequence;
    const fromCard = card.contains(document.activeElement);
    writeCard(s, false);
    if (fromCard) card.querySelector('button').focus({ preventScroll: true });
    if (s.seat) await table.seat({ instant }); else await table.play(s, { instant });
    if (mine === sequence) {
        const restore = card.contains(document.activeElement);
        writeCard(s, true);
        if (restore) card.querySelector('.again').focus({ preventScroll: true });
    }
}

// ── The dora tile: turn it over for a little fact ────────────────────────
const DORA = ['z5', 'z6', 'z7', 'p0', 's0', 'm0', 's1', 'z1'];
async function turnDora(event) {
    if (!facts.length) return;
    const button = event.currentTarget === document.getElementById('turn-dora');
    const fact = facts[factAt % facts.length], t = DORA[factAt % DORA.length];
    factAt++;
    await table.turnDora(t);
    (button ? document.querySelector('.table-controls') : stage.parentElement).append(note);
    note.textContent = fact;
    note.hidden = false;
    const d = table.dora.getBoundingClientRect(), box = stage.parentElement.getBoundingClientRect();
    note.style.left = `${Math.max(0, Math.min(box.width - note.offsetWidth, d.left - box.left - 100))}px`;
    note.style.top = `${d.bottom - box.top + 10}px`;
    note.classList.remove('in'); void note.offsetWidth; note.classList.add('in');
    // It folds away again after a while, so the table can be seen.
    clearTimeout(turnDora.later);
    turnDora.later = setTimeout(() => { note.hidden = true; }, 5000);
}

// ── Sound on and off ─────────────────────────────────────────────────────
const showSound = () => { soundBtn.textContent = sound.isOn() ? '♪ sound on' : '♪ sound off'; soundBtn.setAttribute('aria-pressed', String(sound.isOn())); };
soundBtn.addEventListener('click', () => { sound.setOn(!sound.isOn()); showSound(); });
showSound();

addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('input, textarea')) return;
    if (e.key === 'ArrowRight') go(at + 1);
    else if (e.key === 'ArrowLeft') go(at - 1);
});

// ?poster: the room from its doorway, for the picture the house shows through the door.
const posterView = new URLSearchParams(location.search).has('poster');
if (posterView) document.documentElement.classList.add('poster');
// The house walked you to the doorway and you blinked: the room is set before your eyes open on it,
// from the same doorway the house's picture showed.
table = new Table(stage);
table.skip = () => { if (table.playing) go(at, true); };
table.dora.addEventListener('click', turnDora);
table.dora.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); turnDora(e); } });
document.getElementById('turn-dora').addEventListener('click', turnDora);
table.atDoor();
const eyes = window.Wayfinding ? window.Wayfinding.open() : Promise.resolve();
// Leaving, you get up and step back to the doorway before you blink; the house opens your eyes there.
// If the room is scrolled out of sight there's nothing to watch, so you just go.
if (window.Wayfinding && !posterView) {
    window.Wayfinding.beforeLeave = () => {
        const r = stage.getBoundingClientRect(), seen = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0);
        return seen > r.height * 0.5 ? table.walkOut() : 0;
    };
}

Promise.all([fetch('../data/record.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }), eyes])
    .then(async ([record]) => {
        writeList(record);
        G = game(record);
        facts = doraFacts(record);
        factAt = Math.floor(Math.random() * facts.length);
        writeNav();
        if (posterView) return;
        const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
        // Across the room from the doorway, and down into your seat; then the seats are drawn.
        await table.walkIn({ instant: calm });
        go(0);
    })
    .catch(e => { card.textContent = 'The table could not be set.'; console.error(e); });
