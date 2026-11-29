#!/usr/bin/env node
/*
 * Every script the site loads parses: a slip like declaring the same name twice
 * stops a whole page before anything is drawn. node --check finds it without a
 * browser, in a moment.
 *
 *   node --test scripts/test-parse.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const scripts = [];
(function walk(dir) {
    for (const f of readdirSync(join(root, dir))) {
        const p = join(dir, f);
        if (statSync(join(root, p)).isDirectory()) walk(p);
        else if (/\.(m?js)$/.test(f)) scripts.push(p);
    }
})('js');

test('every script the site loads parses', () => {
    assert.ok(scripts.length > 20, `only found ${scripts.length} scripts`);
    const broken = [];
    for (const p of scripts) {
        // The site's scripts are ES modules (or plain scripts that parse as modules too).
        const r = spawnSync(process.execPath, ['--input-type=module', '--check'], { input: readFileSync(join(root, p), 'utf8'), encoding: 'utf8' });
        if (r.status !== 0) broken.push(`${p}: ${(r.stderr.match(/SyntaxError[^\n]*/) || [r.stderr.trim()])[0]}`);
    }
    assert.deepEqual(broken, [], '\n  ' + broken.join('\n  '));
});

