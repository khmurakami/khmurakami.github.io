#!/usr/bin/env node
/*
 * Tests for the front page's room labels (js/playground/draw.js): each one is
 * said in a way that fits inside its room, at any size and turned either way.
 * A stand-in canvas records what is written, so no browser is needed.
 *
 *   node --test scripts/test-labels.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitLabel, drawLabels, upright } from '../js/playground/labels.js';
import { textUp } from '../js/playground/style.js';
import { buildDrawing } from '../js/playground/geometry.js';
import { HOUSE } from '../js/playground/house.js';

// Text is about 0.6 of its font size wide per character, near enough for a system sans.
const width = (text, px) => text.length * px * 0.6;

test('fitLabel keeps the full text when it fits, then shrinks, then shortens', () => {
    const texts = ['4.5畳 · 7.3 m² · rev C', '4.5畳 · rev C', '4.5畳'];
    assert.deepEqual(fitLabel(texts, [10, 9], 1000, width), { text: texts[0], size: 10 });
    assert.deepEqual(fitLabel(texts, [10, 9], width(texts[0], 9), width), { text: texts[0], size: 9 });
    assert.deepEqual(fitLabel(texts, [10, 9], width(texts[1], 10), width), { text: texts[1], size: 10 });
    assert.deepEqual(fitLabel(texts, [10, 9], width(texts[2], 9), width), { text: texts[2], size: 9 });
    assert.equal(fitLabel(texts, [10, 9], 5, width), null);
});

// A camera looking straight down at `ppu` pixels per unit; `turned` lays the plan on its side, as on a phone.
function camera(ppu, turned = false) {
    return {
        ppu, zoom: { v: 1 }, near: 0, base: turned ? Math.PI / 2 : 0,
        project: (x, y) => turned ? [(HOUSE.h - y) * ppu, x * ppu] : [x * ppu, y * ppu]
    };
}

// A canvas that writes nothing, but keeps what would have been written and where.
function canvas() {
    let size = 10;
    const written = [];
    return {
        written, textBaseline: '', textAlign: 'center', fillStyle: '', globalAlpha: 1, letterSpacing: '0px',
        set font(f) { size = Number(/(\d+)px/.exec(f)[1]); }, get font() { return `${size}px`; },
        measureText: t => ({ width: width(t, size) }),
        fillRect() {}, beginPath() {}, arc() {}, fill() {}, stroke() {}, save() {}, restore() {}, translate() {}, rotate() {},
        fillText(text, x, y) { written.push({ text, x, y, size, w: width(text, size) }); }
    };
}

function draw(cam) {
    const art = buildDrawing(), g = canvas();
    const targets = drawLabels(g, cam, art, 99, { soft: '#999', ink: '#000', paper: '#fff', accent: '#d43' }, () => 1);
    const rooms = art.labels.filter(l => l.box);
    return { g, rooms, targets };
}

// Every room label that was written sits inside its room's walls on screen.
function insideRooms({ g, rooms }, cam) {
    for (const w of g.written) {
        // Which room's label this is: the one whose anchor shares its line on screen (labels may slide across, not up).
        // Two rooms side by side can say the same word ("Planned") on the same line: it's the nearer one's.
        const l = rooms.filter(l => (l.text === w.text || (l.fits || []).includes(w.text)) && Math.abs(cam.project(l.x, l.y)[1] + l.dy * textUp(cam.ppu) - w.y) < 0.5)
            .sort((a, b) => Math.abs(cam.project(a.x, a.y)[0] - w.x) - Math.abs(cam.project(b.x, b.y)[0] - w.x))[0];
        if (!l) { assert.ok(!rooms.some(r => r.text === w.text || (r.fits || []).includes(w.text)), `"${w.text}" is not under its room`); continue; }
        const xs = [[l.box.x, l.box.y], [l.box.x + l.box.w, l.box.y + l.box.h]].map(([u, v]) => cam.project(u, v)[0]);
        assert.ok(w.x - w.w / 2 >= Math.min(...xs) && w.x + w.w / 2 <= Math.max(...xs), `"${w.text}" runs out of its room`);
    }
}

for (const [name, cam] of [['a wide window', camera(80)], ['a small window', camera(48)], ['a phone, turned', camera(36, true)], ['a tiny phone, turned', camera(28, true)]]) {
    test(`on ${name}, every room label stays inside its room`, () => insideRooms(draw(cam), cam));
}

test('on a phone, the planned rooms still say they are planned', () => {
    const { g } = draw(camera(36, true));
    assert.equal(g.written.filter(w => w.text === 'Planned').length, HOUSE.rooms.filter(r => !r.work).length);
    assert.ok(g.written.some(w => w.text === 'Engawa'));
});

test('on a wide window, nothing is shortened', () => {
    const { g, rooms } = draw(camera(80));
    for (const l of rooms) assert.ok(g.written.some(w => w.text === l.text), `"${l.text}" was shortened`);
});

test('each work keeps a clickable letter even when its shortest name cannot fit', () => {
    for (const ppu of [8, 80]) {
        const { g, targets } = draw(camera(ppu));
        for (const [letter, id] of [['A', 'engawa'], ['B', 'research'], ['C', 'experience']]) {
            const mark = g.written.find(w => w.text === letter), target = targets.find(t => t.id === id);
            assert.ok(mark && target, `missing letter or target for ${id}`);
            assert.ok(target.halfWidth >= 12 && target.halfHeight >= 12);
            assert.ok(Math.abs(mark.x - target.x) <= target.halfWidth && Math.abs(mark.y - target.y) <= target.halfHeight);
        }
        if (ppu === 8) assert.ok(!g.written.some(w => w.text === 'Engawa'));
    }
});

test('turned text never reads upside down, however the plan is turned', () => {
    const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);
    near(upright(-Math.PI / 2), -Math.PI / 2);          // a wide screen: the side dimension reads bottom to top
    near(upright(-Math.PI), 0);                          // a tall screen (base -π/2): flat, not upside down
    near(upright(0), 0);
    for (let a = -7; a <= 7; a += 0.1) assert.ok(Math.abs(upright(a)) <= Math.PI / 2 + 1e-9, `upright(${a}) = ${upright(a)}`);
});
