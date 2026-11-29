#!/usr/bin/env node
/*
 * Tests for the Experience room's game of mahjong (js/experience/hands.js): every job is
 * a hand, in the order it happened; every hand but the job I'm in now is a real winning
 * hand, won on its last tile; the job I'm in now is in riichi and waiting; the rounds
 * count the way real ones do (a promotion is a renchan); every thing I did lands on a set;
 * and it all still holds as the record grows. The dora facts are never drafts.
 * Rules only: no browser.
 *
 *   node --test scripts/test-experience.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { game, tilesFor, isWinning, waitsOf, plain, YAKU, doraFacts } from '../js/experience/hands.js';
import { shown } from '../js/record.js';

const record = JSON.parse(readFileSync(new URL('../data/record.json', import.meta.url), 'utf8'));
const DAY = new Date(2026, 10, 28);

/** The record with more jobs: the job now ends, and new ones follow, one of them a promotion. */
function grown(n) {
    const r = structuredClone(record);
    const now = r.experience.find(e => e.end === 'present');
    now.end = '2027-03';
    let y = 2027;
    for (let k = 0; k < n; k++) {
        const promoted = k % 3 === 1, org = promoted ? r.experience[0].org : `Company ${k}`;
        r.experience.unshift({ title: promoted ? 'Staff Engineer' : `Engineer ${k}`, org, start: `${y}-04`, end: k === n - 1 ? 'present' : `${y + 1}-03`, highlights: ['Built a thing.', 'Shipped another.'] });
        y++;
    }
    return r;
}

for (const [name, rec] of [['the record', record], ['with three more jobs', grown(3)], ['with eleven more jobs', grown(11)]]) {
    const G = game(rec, { date: DAY });

    test(`every job is a hand, oldest first, and the seat draw is where I studied (${name})`, () => {
        const jobs = shown(rec).experience;
        assert.equal(G.hands.length, jobs.length);
        G.hands.forEach((h, i) => i && assert.ok(h.job.start >= G.hands[i - 1].job.start, `${h.job.title} is out of order`));
        assert.equal(G.seat.school.school, shown(rec).education[0].school);
    });

    test(`every hand but the last is won on its last tile; the last is in riichi and waiting (${name})`, () => {
        G.hands.forEach((h, i) => {
            const all = [...h.sets.flat(), ...h.pair];
            const counts = {};
            for (const t of all) counts[plain(t)] = (counts[plain(t)] || 0) + 1;
            assert.ok(Object.values(counts).every(c => c <= 4), `${h.job.title}: more than four of a tile`);
            if (i === G.hands.length - 1) {
                assert.ok(h.present && h.kind === 'waiting', 'the last hand is the job I am in now, still being played');
                assert.equal(all.length, 13);
                assert.deepEqual(h.waits, waitsOf(all));
                assert.ok(h.waits.length >= 2, 'it waits on a two-sided wait at least');
            } else {
                assert.ok(!h.present);
                assert.ok(isWinning(all), `${h.job.title}: not a winning hand`);
                assert.ok(all.includes(h.win), `${h.job.title}: the winning tile isn't in the hand`);
                const before = [...all]; before.splice(before.indexOf(h.win), 1);
                assert.ok(waitsOf(before).includes(plain(h.win)), `${h.job.title}: it couldn't have won on that tile`);
                assert.ok(waitsOf(before).length >= 2, `${h.job.title}: won on a single wait`);
            }
        });
    });

    test(`the rounds count as real ones do: a new company is the next hand, a promotion a renchan (${name})`, () => {
        let kyoku = -1, honba = 0;
        G.hands.forEach((h, i) => {
            const same = i > 0 && G.hands[i - 1].job.org === h.job.org;
            if (same) honba++; else { kyoku++; honba = 0; }
            assert.equal(h.round.honba, honba, h.job.title);
            assert.equal(h.round.wind * 4 + h.round.number - 1, kyoku % 16, h.job.title);
            assert.match(h.round.jp, /^[東南西北][1-4]局( \d+本場)?$/);
        });
    });

    test(`every thing I did lands on one of the hand's sets (${name})`, () => {
        for (const h of G.hands) {
            assert.equal(h.did.length, h.job.highlights.length);
            for (const d of h.did) assert.ok(d.set >= 0 && d.set <= 4, `${h.job.title}: "${d.text}" has no set`);
        }
    });
}

test('each kind of hand is a real winning hand, in every suit', () => {
    for (const kind of Object.keys(YAKU)) for (let n = 0; n < 3; n++) {
        const t = tilesFor(kind, n), all = [...t.sets.flat(), ...t.pair];
        if (kind === 'waiting') assert.ok(waitsOf(all).length >= 2, `${kind} ${n}`);
        else assert.ok(isWinning(all) && all.includes(t.win), `${kind} ${n}`);
    }
});

test('the hands fit the jobs: a first job plays quiet, a company I founded bets the stick', () => {
    const G = game(record, { date: DAY });
    assert.equal(G.hands[0].kind, 'tanyao-pinfu');
    assert.ok(G.hands.some(h => /found/i.test(h.job.title) && h.kind === 'riichi-ippatsu'));
    assert.ok(G.hands.some(h => h.round.honba > 0), 'the promotion at Toyota is a renchan');
    // A hand named in the record is the one it plays.
    const r = structuredClone(record);
    r.experience.at(-1).hand = 'sanshoku';
    assert.equal(game(r, { date: DAY }).hands[0].kind, 'sanshoku');
});

test('the dora facts come from the record, and never from a draft', () => {
    const facts = doraFacts(record);
    assert.ok(facts.length >= 4);
    for (const h of record.hackathons.filter(h => h.draft)) assert.ok(!facts.some(f => f.includes(h.event)), `a draft shows: ${h.event}`);
});

test('the same day deals the same game', () => {
    assert.deepEqual(game(record, { date: DAY }), game(record, { date: DAY }));
});
