#!/usr/bin/env node
/*
 * Stamps a version onto every script and stylesheet address, so phones fetch new code right
 * after a deploy instead of using what they cached, and keep what they cached when it hasn't
 * changed. Run it before pushing script changes.
 *
 *   npm run stamp              # each file's own version, from what it holds
 *   npm run stamp -- 42        # one version of your choosing on everything
 *
 * A file's version is a short hash of it and of everything it reaches (its imports, theirs, and
 * so on), so a change anywhere below a file changes its address too, and a file whose code and
 * imports are all as they were keeps its address: after a deploy, a returning visitor fetches
 * only what changed. Every file reaching a given file asks for it by the same address, so it is
 * never fetched twice.
 *
 * It rewrites `?v=…` on the pages' <script src> and <link href> (.js and .css), and in the
 * scripts on every relative './' or '../' address to a .js file written as a string: imports,
 * and the few scripts that load others by name (js/wayfinding.js, js/main.js).
 */
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join, resolve, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const fixed = process.argv[2];
if (fixed && !/^[\w.-]+$/.test(fixed)) throw new Error(`not a version: ${fixed}`);

// The pages, and every script folder (each one by name: no walking the tree).
const PAGES = ['index.html', join('room', 'index.html'), join('research', 'index.html'), join('experience', 'index.html'), join('station', 'index.html'),
    ...['pixel', 'room', 'world', 'cloud', 'stack'].map(name => join('studio', name + '.html'))];
const DIRS = ['js', join('js', 'playground'), join('js', 'research'), join('js', 'experience'), join('js', 'station'), join('js', 'manga'), join('js', 'studio'),
    join('js', 'scenes'), join('js', 'scenes', 'tatami-pixel'), join('js', 'scenes', 'tatami'), join('js', 'scenes', 'futon')];
const scripts = DIRS.filter(d => existsSync(join(root, d))).flatMap(d => readdirSync(join(root, d)).filter(f => f.endsWith('.js')).map(f => join(d, f)));

// Where addresses are, in a page and in a script. Group 1 runs up to the file's name, group 2 is the
// path itself (to find the file), and any `?v=…` after it is replaced.
const PAGE_REFS = [/(<script\b[^>]*\bsrc="([^"?:]+\.js))(?:\?v=[\w.-]*)?"/g, /(<link\b[^>]*\bhref="([^"?:]+\.(?:css|js)))(?:\?v=[\w.-]*)?"/g];
const SCRIPT_REFS = [/('((?:\.\.?\/)+[\w\/.-]+\.js))(?:\?v=[\w.-]*)?'/g];
const refsOf = f => (f.endsWith('.html') ? PAGE_REFS : SCRIPT_REFS);
const close = f => (f.endsWith('.html') ? '"' : "'");

const text = new Map(), seen = f => text.get(f) ?? (text.set(f, readFileSync(join(root, f), 'utf8')), text.get(f));
// What a file says with every version taken off: what it is, whatever it was last stamped with.
const bare = f => refsOf(f).reduce((s, re) => s.replace(re, (_, head) => head + close(f)), seen(f));
// The files a file points at, as paths from the root (only ones that exist here).
function targets(f) {
    const out = [];
    for (const re of refsOf(f)) for (const m of seen(f).matchAll(re)) {
        const to = relative(root, resolve(root, dirname(f), m[2]));
        if (existsSync(join(root, to))) out.push(to);
    }
    return out;
}

// Everything a file reaches, itself included (cycles are fine: each file is visited once).
function reach(f) {
    const all = new Set([f]), todo = [f];
    while (todo.length) for (const t of targets(todo.pop())) if (!all.has(t)) { all.add(t); todo.push(t); }
    return [...all].sort();
}
const versions = new Map();
const versionOf = f => {
    if (fixed) return fixed;
    if (!versions.has(f)) {
        const h = createHash('sha256');
        for (const g of reach(f)) h.update(g).update('\0').update(bare(g)).update('\0');
        versions.set(f, h.digest('hex').slice(0, 10));
    }
    return versions.get(f);
};

// A page's modules import others, and those others, a level at a time: left to find them as it
// goes, a phone waits a round trip per level. So each page's head names every module its own
// modules import, all at once (between the two comments below, written here, never by hand).
const MARK = ['<!-- Modules, fetched together (written by scripts/stamp.mjs) -->', '<!-- /Modules -->'];
const staticImports = f => [...seen(f).matchAll(/(?:\bfrom|^\s*import)\s+'((?:\.\.?\/)+[\w\/.-]+\.js)(?:\?v=[\w.-]*)?'/gm)]
    .map(m => relative(root, resolve(root, dirname(f), m[1]))).filter(t => existsSync(join(root, t)));
function preloads(page) {
    const entries = [...seen(page).matchAll(/<script\b[^>]*type="module"[^>]*\bsrc="([^"?:]+\.js)/g)].map(m => relative(root, resolve(root, dirname(page), m[1])));
    const all = new Set(), todo = [...entries];
    while (todo.length) for (const t of staticImports(todo.pop())) if (!all.has(t)) { all.add(t); todo.push(t); }
    for (const e of entries) all.delete(e);   // the page's own <script> tags are found early anyway
    return [...all].sort().map(t => `<link rel="modulepreload" href="${relative(dirname(join(root, page)), join(root, t)).split('\\').join('/')}">`);
}
for (const page of PAGES) {
    const now = seen(page), list = preloads(page);
    const block = list.length ? `${MARK[0]}\n${list.join('\n')}\n${MARK[1]}\n` : '';
    const at = now.indexOf(MARK[0]), end = now.indexOf(MARK[1]);
    text.set(page, at >= 0 ? now.slice(0, at) + block + now.slice(end + MARK[1].length + 1) : now.replace('</head>', `${block}</head>`));
}

let changed = 0;
for (const f of [...PAGES, ...scripts]) {
    const before = readFileSync(join(root, f), 'utf8');
    const after = refsOf(f).reduce((s, re) => s.replace(re, (all, head, path) => {
        const to = relative(root, resolve(root, dirname(f), path));
        return existsSync(join(root, to)) ? `${head}?v=${versionOf(to)}${close(f)}` : all;
    }), seen(f));
    if (after !== before) { writeFileSync(join(root, f), after); changed++; }
}
console.log(`stamped ${changed} files${fixed ? ` with ${fixed}` : ' with their own versions'}`);
