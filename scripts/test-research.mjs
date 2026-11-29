#!/usr/bin/env node
/*
 * Tests for the plum tree on the research page (js/research/branch.js) and the tree it
 * shares with the house (js/plum.js): every paper and patent is a blossom, nothing
 * overlaps, everything is on the painting, red means what it should, the years climb
 * the tree, and the house and the page draw the same tree. Geometry only: no browser.
 *
 *   node --test scripts/test-research.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { layout, yearOf } from '../js/research/branch.js';
import { RUNS, REACH, blossoms, itemsOf, nearestWood } from '../js/plum.js';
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
        assert.ok(b.x - b.reach >= 0 && b.x + b.reach <= L.w && b.y - b.reach >= 0 && b.y + b.reach <= L.h, `"${name}" is off the painting`);
        for (const c of L.blossoms) if (c !== b) assert.ok(Math.hypot(c.x - b.x, c.y - b.y) >= b.reach + c.reach - 0.5, `"${name}" overlaps "${c.item.title}"`);
        const s = L.seal;
        assert.ok(!(b.x + b.reach > s.x && b.x - b.reach < s.x + s.size && b.y + b.reach > s.y && b.y - b.reach < s.y + s.size), `"${name}" covers the seal`);
        for (const [which, l] of Object.entries(L.labels)) {
            const x = l.box;
            assert.ok(b.x + b.reach < x.x || b.x - b.reach > x.x + x.w || b.y + b.reach < x.y || b.y - b.reach > x.y + x.h, `"${name}" covers the ${which} label`);
        }
    }
    for (const l of Object.values(L.labels)) assert.ok(l.box.x >= 0 && l.box.x + l.box.w <= L.w && l.box.y >= 0, 'a label is off the painting');
}

for (const c of cases) {
    test(`every paper is a blossom, in a clear spot of its own (${c.name})`, () => checkLayout(layout(record, c), record));
    test(`it still holds with six more papers (${c.name})`, () => checkLayout(layout(grown, { ...c, date: new Date(2029, 0, 1) }), grown));
}

test('every place a blossom can open is clear of the others, and on or beside the wood', () => {
    const all = blossoms(Array.from({ length: 30 }, () => ({ kind: 'white' })));
    assert.ok(all.length >= 16, 'room for at least sixteen papers');
    for (const a of all) {
        for (const b of all) if (a !== b) assert.ok(Math.hypot(a.u - b.u, a.v - b.v) >= 2 * REACH, `${a.u},${a.v} overlaps ${b.u},${b.v}`);
        const w = nearestWood(a.u, a.v);
        assert.ok(w.d < 0.005 || w.d >= REACH, `${a.u},${a.v} sits on the wood`);
        assert.ok(w.d < REACH * 2.6, `${a.u},${a.v} is too far from the wood to hang from it`);
    }
});

test('red is for what I led, and a patent application is a red bud', () => {
    const L = layout(record, { date: DAY });
    for (const b of L.blossoms) {
        if (b.item.inventors) assert.equal(b.kind, b.item.status === 'application' ? 'bud' : 'red', b.item.title);
        else assert.equal(b.kind, b.role === 'first author' ? 'red' : 'white', b.item.title);
    }
    assert.ok(L.blossoms.some(b => b.kind === 'red' && b.item.title.startsWith('CANViz')));
    assert.ok(L.blossoms.some(b => b.kind === 'bud'));
});

test('the years climb the tree: an older paper is never higher than a newer one', () => {
    const L = layout(record, { date: DAY });
    const byYear = [...L.blossoms].sort((a, b) => itemsOf(record).findIndex(i => i.item === a.item) - itemsOf(record).findIndex(i => i.item === b.item));
    byYear.forEach((b, i) => i && assert.ok(b.v >= byYear[i - 1].v, `${b.item.title} is lower than an older paper`));
});

test('a paper from the last year is still opening', () => {
    const L = layout(record, { date: DAY });
    assert.ok(L.blossoms.some(b => b.opening), 'nothing is opening, though there are 2026 papers');
    for (const b of L.blossoms) if (b.opening) assert.ok(yearOf(DAY) - (b.item.year + 0.5) < 1, b.item.title);
});

test('the house and the page draw the same tree', () => {
    const L = layout(record, { date: DAY });
    assert.equal(L.runs.length, RUNS.length);
    // Each run on the page is the run in plum.js, scaled and stood on its foot.
    L.runs.forEach((r, i) => RUNS[i].forEach(([u, v], k) => {
        assert.ok(Math.abs(r.pts[k][0] - (L.foot.x + u * L.scale)) < 1e-6 && Math.abs(r.pts[k][1] - (L.foot.y - v * L.scale)) < 1e-6);
    }));
    // The house reads the same draw.js tree: plum.js is what both import.
    const draw = readFileSync(new URL('../js/playground/draw.js', import.meta.url), 'utf8');
    assert.match(draw, /from '\.\.\/plum\.js/);
    assert.match(readFileSync(new URL('../js/playground/plan.js', import.meta.url), 'utf8'), /bloomsOf\(itemsOf\(rec\)\)/);
});

test('the tree stands upright on its foot, the top of the trunk straight above it', () => {
    for (const hang of ['wide', 'tall']) {
        const L = layout(record, { date: DAY, hang });
        assert.ok(L.top.y < L.foot.y && Math.abs(L.top.x - L.foot.x) < 1e-9);
    }
});

test('the same day paints the same picture', () => {
    assert.deepEqual(layout(record, { date: DAY }), layout(record, { date: DAY }));
});
