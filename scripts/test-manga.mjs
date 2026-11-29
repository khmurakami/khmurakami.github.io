#!/usr/bin/env node
/*
 * Tests for the manga engine (js/manga/): paths read right and lie evenly along the line,
 * a pen's line swells and tapers as a dip pen's does, and a screentone covers the paper by
 * as much as it says. Geometry only, no browser.
 *
 *   node --test scripts/test-manga.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, flatten, resample, length } from '../js/manga/path.js';
import { PENS, pressure, outline, ink, findPools, glossStrokes } from '../js/manga/nib.js';
import { inkAt, threshold, spot, pitch } from '../js/manga/tone.js';

const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg}: ${a} vs ${b}`);

test('a path reads every command, absolute and relative, into the same shape', () => {
    const abs = parse('M 10 10 L 50 10 L 50 40 Z'), rel = parse('m 10 10 l 40 0 l 0 30 z'), hv = parse('M 10 10 H 50 V 40 Z');
    for (const p of [abs, rel, hv]) {
        assert.equal(p.length, 1); assert.ok(p[0].closed);
        near(length(flatten(p[0])), 40 + 30 + 50, 1e-6, 'a 30-40-50 triangle is 120 round');
    }
    // A smooth curve (S) mirrors the last control point; a quadratic (Q) becomes the cubic it equals.
    const s = parse('M 0 0 C 0 -10 20 -10 20 0 S 40 10 40 0')[0].segs[1];
    assert.deepEqual(s[1], [20, 10]);
    const q = parse('M 0 0 Q 30 30 60 0')[0].segs[0];
    near(q[1][0], 20, 1e-9, 'Q control, x'); near(q[1][1], 20, 1e-9, 'Q control, y');
    assert.equal(parse('M 0 0 L 10 0 M 20 0 L 30 0').length, 2, 'two subpaths');
});

test('a curve flattens close to its true length, and resamples into even steps with tangents', () => {
    // A quarter circle of radius 100, as the usual cubic: its length is 50π.
    const k = 0.5522847498 * 100, pts = flatten(parse(`M 100 0 C 100 ${k} ${k} 100 0 100`)[0], 0.05);
    near(length(pts), 50 * Math.PI, 0.1, 'quarter circle length');
    const r = resample(pts, 2), gaps = r.slice(1).map((p, i) => Math.hypot(p.x - r[i].x, p.y - r[i].y));
    assert.ok(Math.max(...gaps) - Math.min(...gaps) < 0.05, 'steps are even');
    near(r[0].u, 0, 1e-9, 'starts at 0'); near(r[r.length - 1].u, 1, 1e-9, 'ends at 1');
    near(r[0].tx, 0, 0.05, 'heads down at the start'); near(r[0].ty, 1, 0.05, 'heads down at the start');
    for (const p of r) near(Math.hypot(p.tx, p.ty), 1, 1e-9, 'unit tangent');
});

test('a G-pen line comes down, holds, and lifts off; a closed one never lifts', () => {
    const g = PENS.gpen;
    const o200 = { pen: g, width: 4 };
    near(pressure(0, 200, o200), g.min, 1e-9, 'touches down light');
    near(pressure(200, 200, o200), g.min, 1e-9, 'lifts off light');
    near(pressure(100, 200, o200), 1, 1e-9, 'full in the middle');
    assert.ok(pressure(190, 200, o200) < pressure(10, 200, o200), 'the lift-off is the longer taper');
    near(pressure(0, 200, { ...o200, closed: true }), 1, 1e-9, 'a closed line is even all round');
    near(pressure(0, 200, { ...o200, start: 'stop' }), 1, 1e-9, 'a firm start is pressing from the first');
    // Along a straight line, the middle is the full width and the ends come to near nothing.
    const pts = resample(flatten(parse('M 0 0 L 200 0')[0]), 1), o = outline(pts, { width: 4, pen: g, pull: [1, 0] });
    const at = k => Math.hypot(o.left[k][0] - o.right[k][0], o.left[k][1] - o.right[k][1]);
    near(at(Math.floor(pts.length / 2)), 4, 4 * (g.swell + g.wave + g.rag) + 0.3, 'full width in the middle');
    assert.ok(at(0) < 0.5 && at(pts.length - 1) < 0.5, 'tapered ends');
    // The maru pen hardly tapers at all.
    const m = outline(pts, { width: 4, pen: PENS.maru, pull: [1, 0] });
    assert.ok(Math.hypot(m.left[0][0] - m.right[0][0], m.left[0][1] - m.right[0][1]) > 1.5, 'the maru pen starts already inked');
});

test('a line thickens where it turns a corner and thins where it runs long', () => {
    const corner = resample(flatten(parse('M 0 0 L 100 0 L 100 100')[0]), 0.75);
    const o = outline(corner, { width: 4, pen: { ...PENS.gpen, hair: 1, rag: 0 }, start: 'stop', end: 'stop' });
    const k = corner.findIndex(p => p.x > 99.5), straight = Math.floor(k / 2);
    assert.ok(o.widths[k] > o.widths[straight] * 1.3, `corner ${o.widths[k]} vs straight ${o.widths[straight]}`);
    // A smooth wide curve hardly thickens at all.
    const wide = resample(flatten(parse('M 0 0 C 0 -200 200 -200 200 0')[0]), 0.75);
    const ow = outline(wide, { width: 4, pen: { ...PENS.gpen, hair: 1, rag: 0 }, start: 'stop', end: 'stop' });
    assert.ok(ow.widths[Math.floor(wide.length / 2)] < 4 * 1.15);
});

test('a line thins on the side the light falls on and thickens in shadow, breaking where the light is full on', () => {
    // A circle, lit from the upper left: thin at the upper left, thick at the lower right.
    const k = 0.5523 * 50, circle = `M 50 0 C 50 ${k} ${k} 50 0 50 C ${-k} 50 -50 ${k} -50 0 C -50 ${-k} ${-k} -50 0 -50 C ${k} -50 50 ${-k} 50 0 Z`;
    const pts = resample(flatten(parse(circle)[0]), 0.75), light = [-1, -1];
    const o = outline(pts, { width: 3, pen: { ...PENS.gpen, hair: 1, rag: 0 }, light, breakAt: 0.9 });
    const near = (x, y) => o.widths[pts.reduce((b, p, i) => (Math.hypot(p.x - x, p.y - y) < Math.hypot(pts[b].x - x, pts[b].y - y) ? i : b), 0)];
    const lit = near(-35.4, -35.4), dark = near(35.4, 35.4), side = near(35.4, -35.4);
    assert.ok(dark > side && side > lit, `dark ${dark}, side ${side}, lit ${lit}`);
    assert.ok(lit < 0.3, 'the line breaks where the light falls full on it');
    assert.ok(dark > 3 * 1.4, 'and is heavy on the shadow side');
});

test('ink pools where two lines meet at a sharp angle, not where they cross square', () => {
    // Two hair strands meeting in a narrow V, and a line meeting another square on.
    const vee = [...ink(null, 'M 0 0 L 100 20', { width: 2, hand: 0 }), ...ink(null, 'M 0 0 L 100 -20', { width: 2, hand: 0 })];
    const p = findPools(vee);
    assert.ok(p.length >= 1, 'a pool in the V');
    for (const q of p) assert.ok(Math.hypot(q.at[0], q.at[1]) < 3, 'at the point of the V');
    const tee = [...ink(null, 'M 0 0 L 100 0', { width: 2, hand: 0 }), ...ink(null, 'M 50 0 L 50 80', { width: 2, hand: 0 })];
    assert.equal(findPools(tee).length, 0, 'no pool where lines meet square');
    // A strand that branches off another at a sharp angle pools in the narrow side only.
    const branch = [...ink(null, 'M 0 0 L 200 0', { width: 2, hand: 0 }), ...ink(null, 'M 100 0 L 180 30', { width: 2, hand: 0 })];
    const b = findPools(branch);
    assert.equal(b.length, 1); assert.ok(b[0].b[0] > 0, 'on the side the branch runs toward');
});

test('a gloss on black hair is a band that closes at its ends, laid in by strokes from both sides along the fall of the hair', () => {
    const crown = [100, 0], along = [[40, 80], [100, 60], [160, 80]];
    const { band, strokes } = glossStrokes(along, { width: 24, crown, spacing: 2.5, seed: 3 });
    const ends = [band[0], band[band.length - 1]];
    assert.ok(Math.hypot(ends[0][0] - 40, ends[0][1] - 80) < 1 && Math.hypot(ends[1][0] - 40, ends[1][1] - 80) < 1, 'the band closes at its ends');
    assert.ok(strokes.some(s => s.side < 0) && strokes.some(s => s.side > 0), 'strokes from both sides');
    for (const s of strokes) {
        // Each stroke runs along the fall of the hair: straight out from the crown, or back toward it.
        const dx = s.to[0] - s.from[0], dy = s.to[1] - s.from[1], fx = s.from[0] - crown[0], fy = s.from[1] - crown[1];
        const cos = (dx * fx + dy * fy) / (Math.hypot(dx, dy) * Math.hypot(fx, fy));
        assert.ok(Math.abs(Math.abs(cos) - 1) < 0.02, 'along the fall');
        assert.ok(s.side < 0 ? cos > 0 : cos < 0, 'into the band from its own side');
    }
    const lens = strokes.map(s => Math.hypot(s.to[0] - s.from[0], s.to[1] - s.from[1]));
    assert.ok(Math.max(...lens) > 2.5 * Math.min(...lens), 'lengths uneven, so the tips interlock');
});

test('a screentone covers the paper by as much as it says, light or dark', () => {
    // Average the ink over a patch many cells across, as the eye does.
    const mean = (c, opts = {}) => { let sum = 0, n = 0; for (let x = 0; x < 120; x += 0.37) for (let y = 0; y < 120; y += 0.37) { sum += inkAt(x, y, c, { px: 0.05, ...opts }); n++; } return sum / n; };
    for (const c of [0.05, 0.1, 0.2, 0.3, 0.5, 0.7, 0.9]) near(mean(c), c, 0.02, `coverage ${c}`);
    near(mean(0.3, { lpi: 60, angle: 15 }), 0.3, 0.02, 'any ruling and angle');
    assert.equal(inkAt(3, 4, 0), 0); assert.equal(inkAt(3, 4, 1), 1);
    near(pitch(42), 96 / 42, 1e-12, 'a 42-line sheet');
});

test('the dots grow without a seam: the ink only ever spreads as the coverage rises', () => {
    // At every point, more coverage never means less ink: no jump where dots turn to holes.
    for (let x = 0; x < 12; x += 0.53) for (let y = 0; y < 12; y += 0.61) {
        let last = -1;
        for (let c = 0; c <= 1.0001; c += 0.02) { const k = inkAt(x, y, c, { px: 0.05 }); assert.ok(k >= last - 1e-9, `ink shrank at ${x},${y} going to ${c}`); last = k; }
    }
    // Light: a dot sits at the middle of each cell; at half they meet in a checkerboard; dark: a hole at the corners.
    near(spot(0, 0), 1, 1e-12, 'a cell is highest at its middle');
    near(threshold(0.5), 0, 0.02, 'half coverage is the checkerboard');
    assert.ok(threshold(0.1) > threshold(0.9));
});

test("the dots lie on the tone's angle", () => {
    // Along the screen's own axis, the pattern repeats every pitch; across the panel's edge, it doesn't.
    const p = pitch(42), a = Math.PI / 4, k = (x, y) => inkAt(x, y, 0.3, { px: 0.05 });
    for (const t of [0.3, 0.9, 1.7]) near(k(t * Math.cos(a), t * Math.sin(a)), k((t + p) * Math.cos(a), (t + p) * Math.sin(a)), 1e-6, 'repeats along the angle');
    let differs = false; for (const t of [0.3, 0.9, 1.7]) if (Math.abs(k(t, 0) - k(t + p, 0)) > 0.05) differs = true;
    assert.ok(differs, 'not lined up with the edge');
});

// ── Effect lines, hatching, panels and balloons ──────────────────────────────────────────────
import { rng, focusLines, speedLines, betaFlash, hatchLines, clipLine } from '../js/manga/effects.js';
import { sheet, layout, box } from '../js/manga/panels.js';
import { balloon, burst, cloud, inside, vertical, fit } from '../js/manga/balloon.js';

test('the same seed always draws the same lines', () => {
    const a = rng(7), b = rng(7);
    for (let i = 0; i < 20; i++) assert.equal(a(), b());
    assert.deepEqual(focusLines({ cx: 0, cy: 0, rx: 50, ry: 30, seed: 3 }), focusLines({ cx: 0, cy: 0, rx: 50, ry: 30, seed: 3 }));
    assert.notDeepEqual(focusLines({ cx: 0, cy: 0, rx: 50, ry: 30, seed: 3 }), focusLines({ cx: 0, cy: 0, rx: 50, ry: 30, seed: 4 }));
});

test('focus lines all aim at one point and stop short of the clear middle, raggedly', () => {
    const cx = 200, cy = 150, rx = 80, ry = 50, lines = focusLines({ cx, cy, rx, ry, count: 200, seed: 2 });
    assert.equal(lines.length, 200);
    const depths = [];
    for (const l of lines) {
        // Outer, inner and centre lie on one line.
        const cross = (l.outer[0] - cx) * (l.inner[1] - cy) - (l.outer[1] - cy) * (l.inner[0] - cx);
        near(cross / Math.hypot(l.outer[0] - cx, l.outer[1] - cy), 0, 1e-6, 'aimed at the centre');
        const e = ((l.inner[0] - cx) / rx) ** 2 + ((l.inner[1] - cy) / ry) ** 2;
        assert.ok(e >= 1 - 1e-9, 'no line reaches into the clear ellipse'); depths.push(Math.sqrt(e));
    }
    assert.ok(Math.max(...depths) - Math.min(...depths) > 0.15, 'the inner edge is ragged, not a ruled circle');
    // All the way round: no quarter left empty.
    const quarter = l => Math.floor(((Math.atan2(l.inner[1] - cy, l.inner[0] - cx) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 2));
    for (let q = 0; q < 4; q++) assert.ok(lines.some(l => quarter(l) === q), `quarter ${q}`);
});

test('speed lines run parallel along the motion, inside their box, of uneven length, leaving the subject clear', () => {
    const lines = speedLines({ x: 0, y: 0, w: 300, h: 160, angle: 20, spacing: 5, clear: 60, seed: 5 });
    assert.ok(lines.length > 30);
    const t = 20 * Math.PI / 180, lens = [];
    const along = p => (p[0] - 150) * Math.cos(t) + (p[1] - 80) * Math.sin(t);
    for (const l of lines) {
        const dx = l.b[0] - l.a[0], dy = l.b[1] - l.a[1], L = Math.hypot(dx, dy); lens.push(L);
        near(Math.abs((dx / L) * Math.cos(t) + (dy / L) * Math.sin(t)), 1, 1e-9, 'parallel to the motion');
        for (const p of [l.a, l.b]) assert.ok(p[0] >= -1e-6 && p[0] <= 300 + 1e-6 && p[1] >= -1e-6 && p[1] <= 160 + 1e-6, 'inside the box');
        // Nothing crosses the clear band through the middle.
        const [s0, s1] = [along(l.a), along(l.b)].sort((a, b) => a - b);
        assert.ok(!(s0 < -30 && s1 > 30), 'the subject stays clear');
    }
    assert.ok(Math.max(...lens) > 2 * Math.min(...lens), 'lengths vary');
    assert.deepEqual(clipLine(50, 50, 1, 0, 0, 0, 100, 100), [-50, 50]);
    assert.equal(clipLine(50, 150, 1, 0, 0, 0, 100, 100), null);
});

test('a beta flash keeps its tips between the white middle and the solid black, and its spikes meet', () => {
    const r = 40, R = 140, s = betaFlash({ cx: 0, cy: 0, r, R, count: 120, aspect: 0.8, seed: 9 });
    const e = p => Math.hypot(p[0], p[1] / 0.8);
    for (const k of s) assert.ok(e(k.tip) >= r - 1e-6 && e(k.tip) <= R + 1e-6, `tip at ${e(k.tip)}`);
    assert.ok(s.some(k => e(k.tip) < r + 0.3 * (R - r)), 'some long spikes reach in near the white');
    // Side by side round R, the spikes are wider than their spacing: the black closes up.
    assert.ok(s.every(k => k.width > ((2 * Math.PI * R) / 120) * 1.2));
});

test('hatching lays more layers where it is darker, each at its own angle, never square to the last', () => {
    const rect = { x: 0, y: 0, w: 200, h: 100 }, dark = x => x / 200;
    const h = hatchLines(rect, dark, { layers: 3, angle: 60, turn: 50, seed: 1 });
    for (const l of h) {
        // Every stroke lies where its layer is called for (a little slack for the hand's early start).
        const need = (l.layer + 0.5) / 3.5;
        assert.ok(dark(l.a[0]) >= need - 0.03 && dark(l.b[0]) >= need - 0.03, `layer ${l.layer} at ${l.a[0]}`);
    }
    const layer = k => h.filter(l => l.layer === k);
    assert.ok(layer(0).length > layer(1).length && layer(1).length > layer(2).length, 'fewer layers in the light');
    const ang = k => { const l = layer(k)[0]; return (Math.atan2(l.b[1] - l.a[1], l.b[0] - l.a[0]) * 180) / Math.PI; };
    const diff = (((ang(1) - ang(0)) % 180) + 180) % 180;
    near(diff, 50, 1e-6, 'the next layer turns'); assert.ok(Math.abs(diff - 90) > 20, 'not a grid');
    // A flat value lays no stroke longer than a hand's pull.
    for (const l of hatchLines(rect, 0.9, { pull: 30, seed: 2 })) assert.ok(Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1]) <= 30 * 1.3 + 2);
    assert.equal(hatchLines(rect, 0).length, 0, 'white stays white');
});

test("a page keeps a manuscript sheet's proportions, its gutters square and true, and reads right to left", () => {
    const p = sheet(660);
    near(p.frame.w / p.frame.h, 180 / 270, 1e-9, 'inner frame'); near(p.trim.w / p.trim.h, 220 / 307, 1e-9, 'trim');
    assert.ok(p.gutter.down > p.gutter.across * 2, 'rows are parted wider than panels side by side');
    const panels = layout(p, [
        { h: 1, cols: [{ w: 1, bleed: 'top right' }] },
        { h: 1, tilt: -30, cols: [{ w: 0.6 }, { w: 0.4 }], lean: [40] },
        { h: 1, cols: [{ w: 1, bleed: 'bottom left' }] }
    ]);
    assert.equal(panels.length, 4);
    const bx = panels.map(q => box(q.quad));
    assert.ok(bx[1].x > bx[2].x, 'the first panel of a row is the rightmost');
    near(bx[0].y, p.bleed.y, 1e-6, 'top bleed'); near(bx[0].x + bx[0].w, p.bleed.x + p.bleed.w, 1e-6, 'right bleed');
    near(bx[3].y + bx[3].h, p.bleed.y + p.bleed.h, 1e-6, 'bottom bleed');
    near(bx[1].x + bx[1].w, p.frame.x + p.frame.w, 1e-6, 'an unbled side stops at the frame');
    // The distance square across a gutter: from a corner of one panel to the facing edge's line.
    const gap = (P, A, B) => { const dx = B[0] - A[0], dy = B[1] - A[1]; return Math.abs((P[0] - A[0]) * dy - (P[1] - A[1]) * dx) / Math.hypot(dx, dy); };
    near(gap(panels[0].quad[2], panels[1].quad[0], panels[1].quad[1]), p.gutter.down, 1e-6, 'level row gutter');
    near(gap(panels[1].quad[2], panels[3].quad[0], panels[3].quad[1]), p.gutter.down, 1e-6, 'tilted row gutter');
    near(gap(panels[1].quad[1], panels[2].quad[3], panels[2].quad[0]), p.gutter.across, 1e-6, 'leaning gutter, top');
    near(gap(panels[1].quad[2], panels[2].quad[3], panels[2].quad[0]), p.gutter.across, 1e-6, 'leaning gutter, bottom');
    // No two panels overlap anywhere on the page.
    for (let x = 0; x < p.bleed.w; x += 7) for (let y = 0; y < p.bleed.h; y += 7) assert.ok(panels.filter(q => inside(q.quad, [x, y])).length <= 1, `overlap at ${x},${y}`);
});

test('a speech balloon is a freehand ellipse with its tail grown out toward the speaker', () => {
    const b = balloon({ cx: 100, cy: 100, rx: 40, ry: 60, tail: { to: [190, 200], width: 18, bend: 0.3 }, seed: 4 });
    assert.deepEqual(b.tip, [190, 200]); assert.ok(b.points.some(p => p[0] === 190 && p[1] === 200), 'the tip is on the outline');
    assert.ok(inside(b.points, [100, 100]), 'holds its middle');
    // Away from the tail, the outline stays within a hair of the ellipse, but isn't exactly on it.
    const e = ([x, y]) => Math.hypot((x - 100) / 40, (y - 100) / 60);
    const body = b.points.filter(p => e(p) < 1.1);
    assert.ok(body.every(p => Math.abs(e(p) - 1) < 0.03), 'close to the ellipse');
    assert.ok(body.some(p => Math.abs(e(p) - 1) > 0.003), 'drawn freehand');
    // The tail's root, where the outline leaves the ellipse and comes back, is as wide as asked.
    const out = b.points.map(p => e(p) > 1.05), first = out.indexOf(true), last = out.lastIndexOf(true);
    const A = b.points[first - 1], B = b.points[(last + 1) % b.points.length];
    near(Math.hypot(A[0] - B[0], A[1] - B[1]), 18, 6, 'root width');
});

test('a shout balloon spikes out unevenly and a thought balloon puffs', () => {
    const s = burst({ cx: 0, cy: 0, rx: 60, ry: 40, spikes: 14, depth: 0.4, seed: 3 });
    assert.equal(s.peaks.length, 14);
    const e = p => Math.hypot(p[0] / 60, p[1] / 40);
    assert.ok(s.peaks.every(p => e(p) >= 1.2 - 1e-9) && s.valleys.every(p => e(p) < 1), 'spikes out, valleys in');
    assert.ok(Math.max(...s.peaks.map(e)) - Math.min(...s.peaks.map(e)) > 0.05, 'uneven');
    assert.ok(inside(s.points, [0, 0]));
    const c = cloud({ cx: 0, cy: 0, rx: 60, ry: 40, to: [120, 90], seed: 2 });
    assert.ok(c.points.every(p => e(p) >= 1 - 1e-9) && inside(c.points, [0, 0]));
    assert.equal(c.bubbles.length, 3); assert.ok(c.bubbles[0].r > c.bubbles[2].r, 'bubbles shrink toward the thinker');
});

test('lettering sets top to bottom, columns right to left, punctuation where vertical type puts it', () => {
    const set = vertical(['だれ？', 'そこに、いるの'], { cx: 0, cy: 0, size: 20, leading: 1.5 });
    const first = set.glyphs.slice(0, 3), second = set.glyphs.slice(3);
    assert.ok(first[0].x > second[0].x, 'the first line is the right-hand column');
    assert.ok(first[1].y > first[0].y, 'down the column');
    near(first[0].y, second[0].y, 1e-9, 'columns hang from one top line');
    const comma = second.find(g => g.ch === '、'), before = second[second.indexOf(comma) - 1];
    assert.ok(comma.x > before.x, 'a comma sits to the right in its cell');
    assert.equal(vertical(['ー']).glyphs[0].rotate, true, 'a long vowel mark turns upright');
    assert.equal(vertical(['夜']).glyphs[0].face, 'kanji'); assert.equal(vertical(['よ']).glyphs[0].face, 'kana');
    // A balloon fitted to the block holds every corner of it inside its ellipse.
    const { rx, ry } = fit(set.w, set.h, 8);
    assert.ok((set.w / 2 / rx) ** 2 + (set.h / 2 / ry) ** 2 < 1);
});
