#!/usr/bin/env node
/*
 * Tests that every room of the house is fully built: a room with a work has the work,
 * both posters for the door, a page whose small plan knows which room it is, a row in
 * the title block's revisions, a link for screen readers, and a place in the stamp.
 * A planned room has none of that, and says it's planned. No browser: files only.
 *
 *   node --test scripts/test-house.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { HOUSE, gardenWorks, verandaWorks, gateWorks } from '../js/playground/house.js';
import { WORKS } from '../js/playground/works.js';

const file = path => new URL(`../${path}`, import.meta.url);
const read = path => readFileSync(file(path), 'utf8');
const index = read('index.html');
// Where works are: lived-in rooms, places on the veranda, and things growing in the garden (the plum tree).
const lived = [...HOUSE.rooms.filter(r => r.work), ...verandaWorks(), ...gardenWorks(), ...gateWorks()], planned = HOUSE.rooms.filter(r => !r.work);
/** The opening a view is seen through is between two of the veranda's posts (every 2.5 u). */
const betweenPosts = x => Math.floor(x / 2.5) === Math.floor((x - 1.18) / 2.5) && Math.floor(x / 2.5) === Math.floor((x + 1.18) / 2.5);
const pngSize = path => { const b = readFileSync(file(path)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

test('every work has one place (a room or the garden), and every place has its work', () => {
    for (const r of lived) assert.ok(WORKS.some(w => w.id === r.work), `room ${r.id} names work "${r.work}", which isn't in works.js`);
    for (const w of WORKS) assert.equal(lived.filter(r => r.work === w.id).length, 1, `work ${w.id} should have exactly one room`);
});

for (const w of WORKS) {
    const r = lived.find(r => r.work === w.id);

    test(`${w.title}: both posters for the door are there, at the sizes the door shows`, () => {
        assert.ok(existsSync(file(w.poster)), `missing ${w.poster}`);
        assert.ok(existsSync(file(w.posterTall)), `missing ${w.posterTall}`);
        assert.deepEqual(pngSize(w.poster), [1440, 900], `${w.poster} should be 1440x900`);
        assert.deepEqual(pngSize(w.posterTall), [390, 844], `${w.posterTall} should be 390x844`);
    });

    test(`${w.title}: each poster has its lossless WebP beside it, the size the door shows (scripts/posters.py)`, () => {
        for (const [png, size] of [[w.poster, [1440, 900]], [w.posterTall, [390, 844]]]) {
            const webp = png.replace(/\.png$/, '.webp');
            assert.ok(existsSync(file(webp)), `missing ${webp}: run python scripts/posters.py`);
            const b = readFileSync(file(webp));
            // A lossless WebP is a RIFF holding a VP8L chunk, its size packed 14 bits each after a 0x2f.
            assert.equal(b.toString('ascii', 12, 16), 'VP8L', `${webp} should be lossless`);
            const bits = b.readUInt32LE(21);
            assert.deepEqual([(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1], size, `${webp} should be ${size.join('x')}`);
        }
    });

    test(`${w.title}: its page knows which room it is, so the way back out leads to it`, () => {
        const page = `${w.href}index.html`;
        assert.ok(existsSync(file(page)), `missing ${page}`);
        const tag = read(page).match(/<script[^>]*wayfinding\.js[^>]*>/);
        assert.ok(tag, `${page} has no small plan (wayfinding.js)`);
        assert.match(tag[0], new RegExp(`data-room="${r.id}"`), `${page}: data-room should be "${r.id}"`);
        assert.match(tag[0], new RegExp(`data-name="${w.title}"`), `${page}: data-name should be "${w.title}"`);
    });

    test(`${w.title}: the title block's revisions record it, with a link`, () => {
        const row = index.match(new RegExp(`<tr><td>${r.rev}</td><td>([^<]+)</td><td><a href="${w.href}">${w.title}</a></td></tr>`));
        assert.ok(row, `no revisions row "${r.rev} · ${w.title}" linking to ${w.href}`);
        assert.match(row[1], /^\d{4}\.\d{2}$/, 'a revision needs its date, as 2026.11');
    });

    test(`${w.title}: screen readers can reach it, and the stamp keeps its code fresh`, () => {
        assert.match(index, new RegExp(`<nav class="visually-hidden"[\\s\\S]*href="${w.href}"`), `the hidden nav doesn't list ${w.href}`);
        assert.ok(read('scripts/stamp.mjs').includes(`'${w.href.replace(/\/$/, '')}', 'index.html'`), `scripts/stamp.mjs doesn't stamp ${w.href}index.html`);
    });
}

test('a planned room has no work, and the revisions say it is planned', () => {
    for (const r of planned) assert.match(index, new RegExp(`<tr class="planned"><td>${r.rev}</td><td>—</td><td>Room ${r.rev}, planned</td></tr>`), `room ${r.rev} isn't listed as planned`);
});

test('a work in the garden is clear of the house, the other garden things, and is seen from the veranda', () => {
    for (const g of gardenWorks()) {
        assert.ok(g.y - g.r > HOUSE.h, `${g.id} grows into the house`);
        for (const o of HOUSE.garden) if (o !== g) assert.ok(Math.hypot(o.x - g.x, o.y - g.y) > o.r + g.r, `${g.id} overlaps the garden's ${o.kind}`);
        assert.ok(g.view && g.view.y === HOUSE.h && g.view.x > 0 && g.view.x < HOUSE.w, `${g.id} needs a view from the veranda's edge`);
        assert.ok(betweenPosts(g.view.x), `${g.id}: the view's opening runs into a post`);
    }
});

test('a place on the veranda is on its boards, looks out between two posts, and shares its opening with no other view', () => {
    const views = [...verandaWorks(), ...gardenWorks()].map(p => p.view.x);
    for (const s of verandaWorks()) {
        assert.ok(s.y === HOUSE.engawa.y && s.y + s.h === HOUSE.engawa.y + HOUSE.engawa.h && s.x >= 0 && s.x + s.w <= HOUSE.w, `${s.id} is off the veranda`);
        assert.ok(s.view && s.view.y === HOUSE.h && s.view.x > s.x && s.view.x < s.x + s.w, `${s.id} needs a view out from its own boards`);
        assert.ok(betweenPosts(s.view.x), `${s.id}: the view's opening runs into a post`);
        assert.equal(views.filter(x => Math.floor(x / 2.5) === Math.floor(s.view.x / 2.5)).length, 1, `${s.id} looks out through another work's opening`);
    }
});

test("each room's furniture is something the plan can draw, and sits inside the room", () => {
    const geometry = read('js/playground/geometry.js');
    const known = new Set([...geometry.matchAll(/o\.kind === '([a-z]+)'/g)].map(m => m[1]));
    for (const r of lived.filter(r => !r.r)) for (const o of r.things || []) {
        assert.ok(known.has(o.kind), `${r.id}: the plan can't draw a "${o.kind}"`);
        if (o.kind === 'cat') continue;   // the cat sleeps out on the veranda
        const [x0, y0, x1, y1] = o.r ? [o.x - o.r, o.y - o.r, o.x + o.r, o.y + o.r] : [o.x, o.y, o.x + o.w, o.y + o.h];
        assert.ok(x0 >= r.x && y0 >= r.y && x1 <= r.x + r.w && y1 <= r.y + r.h, `${r.id}: the ${o.kind} is outside the room`);
    }
});

test("the title block names whose house it is, as the record does, and refers to the record's own links", () => {
    const { profile } = JSON.parse(read('data/record.json'));
    const block = index.slice(index.indexOf('<aside class="titleblock">'), index.indexOf('</aside>'));
    assert.match(block, new RegExp(`<h1>${profile.name}</h1>`), 'the title block should name the owner');
    assert.ok(block.replace(/<[^>]+>/g, '').includes(profile.title), `the title block should give the title "${profile.title}"`);
    for (const key of ['github', 'scholar', 'orcid']) assert.ok(block.includes(`href="${profile.links[key]}"`), `the title block's references should include ${key}`);
    // The specification is sheet 02 of the set, on the same page: turned to, not a page of its own.
    assert.match(block, /Sheet<\/dt><dd>01 \/ 02/);
    assert.match(index, /<article id="specification"/);
    // The one public address, to write to; never a phone, never another address.
    assert.ok(block.includes(`href="mailto:${profile.email}"`), 'the title block should give the public email');
    assert.doesNotMatch(index, /tel:/, 'a phone on the front page');
    const emails = [...new Set(index.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) || [])];
    assert.deepEqual(emails, [profile.email], 'an email on the front page other than the public one');
});
