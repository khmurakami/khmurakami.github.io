#!/usr/bin/env node
/*
 * The site's icons: the red seal, at every size the browsers and home screens ask
 * for, each the size it says it is; the web app manifest pointing only at icons that
 * exist; and every page declaring them. Files only: no browser.
 *
 *   node --test scripts/test-icons.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const file = p => new URL(`../${p.replace(/^\//, '')}`, import.meta.url);
const png = p => { const b = readFileSync(file(p)); assert.equal(b.toString('latin1', 1, 4), 'PNG', `${p} is not a PNG`); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

test('each icon is there, and the size its name says', () => {
    for (const [p, s] of [['favicon-16.png', 16], ['favicon-32.png', 32], ['apple-touch-icon.png', 180], ['icon-192.png', 192], ['icon-512.png', 512], ['icon-maskable-512.png', 512]])
        assert.deepEqual(png(p), [s, s], p);
    const ico = readFileSync(file('favicon.ico'));
    assert.equal(ico.readUInt16LE(2), 1, 'favicon.ico is not an icon file');
    assert.ok(ico.readUInt16LE(4) >= 2, 'favicon.ico should hold several sizes');
    assert.match(readFileSync(file('icon.svg'), 'utf8'), /^<svg[^>]+viewBox="0 0 100 100"/);
});

test('the manifest names the site and points only at icons that exist, one of them maskable', () => {
    const m = JSON.parse(readFileSync(file('site.webmanifest'), 'utf8'));
    assert.ok(m.name && m.short_name && m.start_url, 'the manifest needs a name, a short name and a start');
    assert.match(m.background_color, /^#[0-9a-f]{6}$/i);
    for (const i of m.icons) {
        assert.ok(existsSync(file(i.src)), `missing ${i.src}`);
        if (i.type === 'image/png') assert.deepEqual(png(i.src).map(String), i.sizes.split('x'), `${i.src} isn't ${i.sizes}`);
    }
    assert.ok(m.icons.some(i => i.purpose === 'maskable'), 'a home screen that crops to a circle needs a maskable icon');
    assert.ok(m.icons.some(i => i.sizes === '512x512') && m.icons.some(i => i.sizes === '192x192'));
});

test('every page declares the seal and the manifest', () => {
    for (const [page, up] of [['index.html', ''], ['room/index.html', '../'], ['research/index.html', '../'], ['experience/index.html', '../']]) {
        const s = readFileSync(file(page), 'utf8');
        for (const href of ['icon.svg', 'favicon-32.png', 'favicon-16.png', 'favicon.ico', 'apple-touch-icon.png', 'site.webmanifest'])
            assert.ok(s.includes(`href="${up}${href}"`), `${page} doesn't declare ${href}`);
    }
});
