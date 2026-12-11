#!/usr/bin/env node
/*
 * Tests for how the front page lays its plan on the screen (js/playground/sheet.js): the
 * drawing's extent is measured from the drawing, a wide screen gives it the sheet beside the
 * title block with room for its words, a tall one lays it on its side, and the zones are named
 * as a drawing's are. Geometry only, no browser.
 *
 *   node --test scripts/test-sheet.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extentOf, layOut, isTall, zoneGrid, zoneLabels, zoneName } from '../js/playground/sheet.js';
import { buildDrawing } from '../js/playground/geometry.js';
import { HOUSE } from '../js/playground/house.js';

const art = buildDrawing(), e = extentOf(art, [HOUSE.compass, HOUSE.dial]);

test('the extent holds every line, every word and the north point', () => {
    for (const p of art.paths) for (const [x, y] of p.pts) assert.ok(x >= e.x0 && x <= e.x1 && y >= e.y0 && y <= e.y1, `${p.kind} at ${x},${y}`);
    for (const l of art.labels) assert.ok(l.x >= e.x0 && l.x <= e.x1 && l.y >= e.y0 && l.y <= e.y1, l.text);
    const R = HOUSE.compass.r * HOUSE.compass.reach;
    assert.ok(e.x1 >= HOUSE.compass.x + R - 1e-9 && e.y0 <= HOUSE.compass.y - R + 1e-9, 'the north point');
    assert.ok(e.x0 < 0 && e.x1 > HOUSE.w && e.y0 < 0 && e.y1 > HOUSE.h, 'more than the house: the entry, dimensions and garden too');
});

test('on a wide screen the drawing fits beside the title block, with room for its words, centred there', () => {
    for (const [w, h, tb] of [[1920, 1000, 1535], [1440, 900, 1115], [1280, 720, 1000], [2560, 1300, 2094]]) {
        const inset = 24, { ppu, middle, view } = layOut(e, w, h, { inset, titleLeft: tb });
        const px = x => w * middle.cx + (x - view.x) * ppu, py = y => h * middle.cy + (y - view.y) * ppu;
        assert.ok(px(e.x0) > inset && px(e.x1) < tb, `${w}x${h}: across, ${px(e.x0)}..${px(e.x1)}`);
        assert.ok(py(e.y0) > inset && py(e.y1) < h - inset, `${w}x${h}: down, ${py(e.y0)}..${py(e.y1)}`);
        // It's as large as the room allows one way or the other: no more than the words' room left over.
        const spareX = (tb - inset) - (px(e.x1) - px(e.x0)), spareY = (h - 2 * inset) - (py(e.y1) - py(e.y0));
        assert.ok(Math.min(spareX, spareY) < 120, `${w}x${h}: room left over ${spareX}, ${spareY}`);
        // Centred, give or take the room kept for words on one side (ENTRY, set to the left of its arrow).
        const lean = (px(e.x0) - inset) - (tb - px(e.x1));
        assert.ok(lean >= -3 && lean < 90, `centred across the space, leaning ${lean}`);
    }
});

test('a larger screen draws the plan larger', () => {
    const at = (w, h) => layOut(e, w, h, { inset: 24, titleLeft: w - 24 - 360 }).ppu;
    assert.ok(at(2560, 1300) > at(1920, 1000) && at(1920, 1000) > at(1440, 900));
});

test('a tall screen lays the plan on its side, high, above the title block', () => {
    assert.ok(isTall(390, 844) && !isTall(1440, 900));
    const { ppu, middle } = layOut(e, 390, 844, { inset: 18 });
    assert.ok((e.y1 - e.y0) * ppu <= 390 + 1e-6, 'its width across the phone');
    assert.ok(middle.cy < 0.5, 'above the middle');
});

test('the zones are numbered across and lettered down, and a point is named by them', () => {
    const wide = zoneGrid(false), tall = zoneGrid(true);
    assert.ok(wide.cols > wide.rows && tall.rows > tall.cols);
    assert.deepEqual(zoneLabels({ cols: 3, rows: 2 }), { across: ['1', '2', '3'], down: ['A', 'B'] });
    const box = { left: 0, top: 0, width: 820, height: 620 };
    assert.equal(zoneName(15, 15, box, 10, { cols: 8, rows: 6 }), 'A1');
    assert.equal(zoneName(805, 605, box, 10, { cols: 8, rows: 6 }), 'F8');
    assert.equal(zoneName(410, 310, box, 10, { cols: 8, rows: 6 }), 'C4');
});
