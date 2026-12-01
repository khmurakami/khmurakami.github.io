#!/usr/bin/env node
/*
 * The site is only my own work, under the MIT licence: no one else's fonts, code, images
 * or data. Every page loads only the site's own files; the code talks to no outside
 * service at all and sends nothing about a visit anywhere (no analytics, no beacons);
 * no stylesheet downloads a font; nothing carries anyone else's copyright. Files only.
 *
 *   node --test scripts/test-licence.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const tracked = execFileSync('git', ['ls-files'], { encoding: 'utf8' }).split('\n').filter(Boolean);
const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const pages = tracked.filter(f => f.endsWith('.html') && !f.startsWith('coverage/'));
const code = tracked.filter(f => /^(js|css)\/.*\.(js|css)$/.test(f));
// Outside services the site may talk to: none. A visitor's browser asks only this site.
const SERVICES = [];

test('the licence is MIT, and mine', () => {
    const licence = read('LICENSE');
    assert.match(licence, /^MIT License/);
    assert.match(licence, /Copyright \(c\) \d{4} Kalani Murakami/);
});

test('every page loads only the site\'s own files: no outside scripts, styles or fonts', () => {
    for (const p of pages) {
        const s = read(p);
        for (const [, tag, url] of s.matchAll(/<(script|link|img|iframe|source|audio|video)\b[^>]*\b(?:src|href)="(https?:[^"]+)"/g)) {
            // A plain link to another site (rel="noopener", an <a>) isn't loading anything; a <link> to a stylesheet, font or preconnect is.
            assert.fail(`${p} loads ${url} in a <${tag}>`);
        }
        const csp = (s.match(/Content-Security-Policy" content="([^"]+)"/) || [, ''])[1];
        for (const host of csp.match(/https?:\/\/[^\s;]+/g) || []) assert.ok(SERVICES.includes(host), `${p}: its policy allows ${host}`);
    }
});

test('the code talks to no outside service, and no stylesheet downloads a font', () => {
    for (const f of code) {
        const s = read(f);
        // The host alone: up to the first character that can't be in one (a slash, a quote, a `${`).
        for (const [, url] of s.matchAll(/fetch\(\s*[`'"](https?:\/\/[a-zA-Z0-9.:-]+)/g)) assert.ok(SERVICES.includes(url), `${f} fetches from ${url}`);
        for (const [, url] of s.matchAll(/new URL\(\s*['"`](https?:\/\/[a-zA-Z0-9.:-]+)/g)) assert.ok(SERVICES.includes(url), `${f} builds an address on ${url}`);
        if (f.endsWith('.css')) {
            assert.doesNotMatch(s, /@font-face|@import\s+url\(\s*['"]?https?:/i, `${f} brings in an outside font or stylesheet`);
            assert.doesNotMatch(s, /url\(\s*['"]?https?:/i, `${f} uses an outside file`);
        }
    }
});

test('no file carries anyone else\'s copyright or licence', () => {
    for (const f of [...code, ...pages]) {
        const s = read(f);
        // A notice is the word, the © sign, or (c) with a year after it: not code like `(c) {`.
        for (const m of s.matchAll(/(?:copyright|©|\(c\)(?=\s*\d{4}))\s*(?:\d{4}[\s,-]*)*([^\n*]{0,60})/gi))
            assert.match(m[1] || '', /Kalani Murakami|khmurakami|^\s*$/, `${f} carries "${m[0].trim()}"`);
        assert.doesNotMatch(s, /\b(SIL Open Font|Apache License|GNU (?:Lesser )?General Public|Creative Commons|CC BY)/i, `${f} carries another licence`);
    }
});

test('nothing about a visit is sent anywhere: no analytics, beacons, sockets or trackers', () => {
    for (const f of [...code, ...pages]) {
        const s = read(f);
        assert.doesNotMatch(s, /navigator\.sendBeacon|new WebSocket|new EventSource|XMLHttpRequest|importScripts|navigator\.geolocation/, `${f} can send or ask for something outside the page`);
        assert.doesNotMatch(s, /google-analytics|googletagmanager|gtag\(|plausible\.io|umami|matomo|segment\.(?:io|com)|mixpanel|hotjar|clarity\.ms|sentry|posthog|cloudflareinsights|doubleclick|facebook\.net/i, `${f} names a tracker`);
    }
    // Every fetch is of a file on this site: a relative path, or an address built on this page's own.
    for (const f of code) for (const [, arg] of read(f).matchAll(/fetch\(\s*([^,)]{0,80})/g))
        assert.doesNotMatch(arg, /^['"`]https?:|^['"`]\/\//, `${f} fetches ${arg}`);
});

test('every page\'s policy lets it connect only to itself', () => {
    for (const p of pages) {
        const csp = (read(p).match(/Content-Security-Policy" content="([^"]+)"/) || [, ''])[1];
        const connect = (csp.match(/connect-src ([^;]+)/) || [, null])[1];
        assert.equal(connect?.trim(), "'self'", `${p} must restrict connections to this site`);
        assert.match(csp, /(?:^|; )script-src 'self'(?:;|$)/, `${p} must restrict executable scripts to this site`);
        assert.match(csp, /(?:^|; )img-src 'self'(?: (?:data|blob):)*(?:;|$)/, `${p} must restrict network images to this site`);
        assert.doesNotMatch(read(p), /<script\b(?![^>]*\bsrc=)[^>]*>\s*\S/i, `${p} contains an inline script`);
    }
});
