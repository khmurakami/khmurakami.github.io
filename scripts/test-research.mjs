#!/usr/bin/env node
/*
 * Tests for the plum branch on the research page (js/research/branch.js): every paper
 * and patent is a blossom, nothing overlaps, everything is on the scroll, and red means
 * what it should. Geometry only: no browser.
 *
 *   node --test scripts/test-research.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { layout, toSegment, width, yearOf } from '../js/research/branch.js';
import { ME, shown } from '../js/record.js';

const record = JSON.parse(readFileSync(new URL('../data/record.json', import.meta.url), 'utf8'));
const DAY = new Date(2026, 10, 28);
const cases = [];
for (const hang of ['wide', 'tall']) for (const date of [DAY, new Date(2028, 5, 1)]) cases.push({ hang, date, name: `${hang}, ${date.toISOString().slice(0, 7)}` });

// The same record with more papers, as it will grow: three more a year for two years.
const grown = structuredClone(record);
for (const y of [2027, 2027, 2027, 2028, 2028, 2028])
    grown.publications.unshift({ title: `A paper of ${y} #${grown.publications.length}`, kind: 'paper', venue: 'Venue', year: y, authors: ['Someone', ME], link: 'https://example.com' });

function checkLayout(L, rec) {
    const ready = shown(rec);
    assert.equal(L.blossoms.length, ready.publications.length + ready.patents.length, 'a paper or patent has no blossom');
    for (const b of L.blossoms) {
        const name = b.item.title;
        assert.ok(b.fits, `"${name}" found no clear spot`);
        assert.ok(b.x - b.r >= 0 && b.x + b.r <= L.w && b.y - b.r >= 0 && b.y + b.r <= L.h, `"${name}" is off the scroll`);
        for (const s of L.wood) assert.ok(toSegment(b.x, b.y, s.x1, s.y1, s.x2, s.y2) >= s.w / 2 + b.r, `"${name}" sits on the wood`);
        for (const c of L.blossoms) if (c !== b) assert.ok(Math.hypot(c.x - b.x, c.y - b.y) >= b.r + c.r, `"${name}" overlaps "${c.item.title}"`);
        const s = L.seal;
        assert.ok(!(b.x + b.r > s.x && b.x - b.r < s.x + s.size && b.y + b.r > s.y && b.y - b.r < s.y + s.size), `"${name}" covers the seal`);
        for (const [which, l] of Object.entries(L.labels)) {
            const x = l.box;
            assert.ok(b.x + b.r < x.x || b.x - b.r > x.x + x.w || b.y + b.r < x.y || b.y - b.r > x.y + x.h, `"${name}" covers the ${which} label`);
        }
    }
}

for (const c of cases) {
    test(`every paper is a blossom, in a clear spot of its own (${c.name})`, () => checkLayout(layout(record, c), record));
    test(`it still holds with six more papers (${c.name})`, () => checkLayout(layout(grown, { ...c, date: new Date(2029, 0, 1) }), grown));
}

test('red is for what I led, and a patent application is a red bud', () => {
    const L = layout(record, { date: DAY });
    for (const b of L.blossoms) {
        if (b.item.inventors) assert.equal(b.kind, b.item.status === 'application' ? 'bud' : 'red', b.item.title);
        else assert.equal(b.kind, b.role === 'first author' ? 'red' : 'white', b.item.title);
    }
    assert.ok(L.blossoms.some(b => b.kind === 'red' && b.item.title.startsWith('CANViz')));
    assert.ok(L.blossoms.some(b => b.kind === 'bud'));
});

test('a paper from the last year is still opening', () => {
    const L = layout(record, { date: DAY });
    for (const b of L.blossoms) if (b.kind !== 'bud') assert.equal(b.opening, yearOf(DAY) - (b.item.year + 0.5) < 1.5 && b.opening, b.opening);
    assert.ok(L.blossoms.some(b => b.opening), 'nothing is opening, though there are 2026 papers');
});

test('the branch always ends at today, with old wood thicker than new', () => {
    for (const date of [DAY, new Date(2027, 5, 1), new Date(2030, 0, 1)]) {
        const L = layout(record, { date });
        assert.equal(L.today, yearOf(date));
        assert.equal(L.tip.x, L.wood.at(-1).x2);
        assert.ok(L.wood.at(-1).year < L.today && L.wood.at(-1).year > L.today - 0.5, 'the wood stops short of today');
    }
    assert.ok(width(2018) > width(2023) && width(2023) > width(2026), 'old wood is thicker than new');
});

test('it is painted in order: wood by year, each blossom after the wood under it', () => {
    const L = layout(record, { date: DAY });
    L.wood.forEach((s, i) => i && assert.ok(s.t >= L.wood[i - 1].t, 'wood out of order'));
    for (const b of L.blossoms) assert.ok(b.t > L.wood[0].t && b.t <= 4, b.item.title);
});

test('the tall scroll is the wide one turned: it grows upward', () => {
    const L = layout(record, { date: DAY, hang: 'tall' });
    assert.ok(L.start.y > L.tip.y, 'the tall branch should grow from the bottom up');
    assert.ok(L.w < L.h);
});

test('the same day paints the same picture', () => {
    assert.deepEqual(layout(record, { date: DAY }), layout(record, { date: DAY }));
});
