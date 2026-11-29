#!/usr/bin/env node
/*
 * Tests for the Experience room's drawing (js/experience/build.js): every job and the
 * school is a part of the house, drawn in the order it happened, each with a note that
 * fits and doesn't overlap another; the roof is the job I'm in now and keeps rising.
 * Geometry only: no browser.
 *
 *   node --test scripts/test-experience.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { layout, roofBuilt, SIZE } from '../js/experience/build.js';
import { shown } from '../js/record.js';

const record = JSON.parse(readFileSync(new URL('../data/record.json', import.meta.url), 'utf8'));
const DAY = new Date(2026, 10, 28);

for (const hang of ['wide', 'tall']) {
    const L = layout(record, { date: DAY, hang });

    test(`every job and the school is a part of the house, in the order it happened (${hang})`, () => {
        const r = shown(record);
        assert.equal(L.phases.length, r.experience.length + r.education.length);
        L.phases.forEach((p, i) => i && assert.ok(p.start >= L.phases[i - 1].start && p.t > L.phases[i - 1].t, `${p.title} is drawn out of order`));
        assert.equal(L.phases[0].part, 'foundation', 'the foundation goes in first');
        L.phases.forEach((p, i) => assert.equal(p.n, i + 1, 'revisions are numbered in order'));
    });

    test(`every note fits on the sheet and has room of its own (${hang})`, () => {
        for (const p of L.phases) {
            const n = p.note;
            assert.ok(n.x >= 0 && n.y >= 0 && n.x + n.w <= L.w && n.y + n.h <= L.h, `${p.title}: note off the sheet`);
            for (const q of L.phases) if (q !== p) {
                const m = q.note;
                assert.ok(n.x + n.w <= m.x || m.x + m.w <= n.x || n.y + n.h <= m.y || m.y + m.h <= n.y, `${p.title} and ${q.title} notes overlap`);
            }
        }
    });

    test(`the building stays on the sheet, clear of the notes (${hang})`, () => {
        for (const p of L.phases) for (const l of p.lines) for (const [x, y] of [[l.x1, l.y1], [l.x2, l.y2]]) {
            assert.ok(x >= 0 && x <= L.w && y >= 0 && y <= L.h, `${p.part}: a line runs off the sheet`);
            for (const q of L.phases) {
                const n = q.note;
                assert.ok(!(x > n.x && x < n.x + n.w && y > n.y && y < n.y + n.h), `${p.part}: a line runs into the ${q.part} note`);
            }
        }
    });
}

test('each part carries its revision mark on the sheet, and the schedule lists the newest first', () => {
    for (const hang of ['wide', 'tall']) {
        const L = layout(record, { date: DAY, hang });
        for (const p of L.phases) {
            assert.ok(p.tag.x > 12 && p.tag.x < L.w - 12 && p.tag.y > 12 && p.tag.y < L.h - 12, `${p.part}: its mark is off the sheet`);
            for (const q of L.phases) assert.ok(!(p.tag.x > q.note.x - 12 && p.tag.x < q.note.x + q.note.w + 12 && p.tag.y > q.note.y - 12 && p.tag.y < q.note.y + q.note.h + 12), `${p.part}: its mark is on a note`);
        }
        const byHeight = [...L.phases].sort((a, b) => a.note.y - b.note.y).map(p => p.n);
        assert.deepEqual(byHeight, [...byHeight].sort((a, b) => b - a), `${hang}: the schedule should list the newest first`);
    }
});

test('the roof is the job I am in now: it rises year by year and is never quite done', () => {
    const roof = date => layout(record, { date }).phases.find(p => p.part === 'roof');
    assert.ok(roof(DAY).now);
    assert.ok(roof(new Date(2027, 5, 1)).built > roof(DAY).built, 'the roof should rise as time goes by');
    assert.ok(roof(new Date(2040, 0, 1)).built < 1, 'a roof still being built is never finished');
    assert.ok(roofBuilt(2025.27, 2025.3) > 0 && roofBuilt(2025.27, 2050) <= 0.92);
    assert.ok(roof(DAY).lines.some(l => l.style === 'planned'), 'what is not built yet is drawn dashed');
    for (const p of layout(record, { date: DAY }).phases) if (p.part !== 'roof') assert.equal(p.built, 1, `${p.part} should be finished`);
});

test('the tall sheet is narrower than it is long', () => {
    assert.ok(SIZE.tall.w < SIZE.tall.h && SIZE.wide.w > SIZE.wide.h);
});

test('the same day draws the same picture', () => {
    assert.deepEqual(layout(record, { date: DAY }), layout(record, { date: DAY }));
});
