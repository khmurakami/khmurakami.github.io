#!/usr/bin/env node
/*
 * Tests for scripts/headless-profile.mjs: the supervisor that runs a headless
 * browser and cleans up after it. A small stand-in plays the browser, so no
 * Chrome is started and the whole file runs in a few seconds.
 *
 *   node --test scripts/test-headless.mjs
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launchBrowser, stopBrowser } from './headless-profile.mjs';

const work = mkdtempSync(join(tmpdir(), 'test-headless-'));
after(() => rmSync(work, { recursive: true, force: true }));

// The stand-in browser: like Chrome, it leaves a profile in its temp folder and
// starts a helper process; it reports where things are as one JSON line.
const fake = join(work, 'fake-browser.mjs');
writeFileSync(fake, `
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const profile = join(tmpdir(), 'HeadlessChrome for Testing');
mkdirSync(profile, { recursive: true });
writeFileSync(join(profile, 'Local State'), '{}');
const helper = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' });
console.log(JSON.stringify({ temp: tmpdir(), pid: process.pid, helper: helper.pid }));
if (process.argv[2] === 'exit') { helper.kill(); process.exit(0); }
// Otherwise keep talking, as Chrome logs to stderr, until stopped.
setInterval(() => process.stderr.write('chatter\\n'), 5);
`);

const alive = pid => { try { process.kill(pid, 0); return true; } catch { return false; } };
const until = async (ok, ms = 5000) => { for (const end = Date.now() + ms; Date.now() < end; await new Promise(r => setTimeout(r, 50))) if (ok()) return true; return ok(); };
const firstLine = stream => new Promise((resolve, reject) => {
    let buf = '';
    stream.on('data', d => { buf += d; const i = buf.indexOf('\n'); if (i >= 0) { stream.removeAllListeners('data'); stream.resume(); resolve(JSON.parse(buf.slice(0, i))); } });
    stream.once('end', () => reject(new Error('no output: ' + buf)));
});
const closed = child => new Promise(r => child.once('close', r));

test('the browser gets a private temp folder, removed when it exits', async () => {
    const owner = launchBrowser(process.execPath, [fake, 'exit']);
    const info = await firstLine(owner.stdout);
    owner.stderr.resume();
    assert.match(info.temp, /portfolio-headless-/);
    assert.equal(await closed(owner), 0);
    assert.ok(!existsSync(info.temp), `left behind: ${info.temp}`);
});

test('stopBrowser ends the browser and its helpers, and removes the folder', async () => {
    const owner = launchBrowser(process.execPath, [fake, 'hang']);
    const info = await firstLine(owner.stdout);
    owner.stderr.resume();
    stopBrowser(owner);
    await closed(owner);
    assert.ok(!existsSync(info.temp), `left behind: ${info.temp}`);
    assert.ok(await until(() => !alive(info.pid)), 'browser still running');
    // Only Windows kills the whole tree; elsewhere helpers follow their parent on their own.
    if (process.platform === 'win32') assert.ok(await until(() => !alive(info.helper)), 'helper still running');
});

test('if the caller is killed mid-run, the folder is still removed', async () => {
    // The caller is its own process, so it can be killed hard, as a stuck run would be.
    // (With real Chrome, about one run in three also wrote to the dead caller's pipe and
    // crashed the supervisor before cleanup; this stand-in doesn't reproduce that race.)
    const caller = join(work, 'caller.mjs');
    writeFileSync(caller, `
import { launchBrowser } from ${JSON.stringify(pathToFileURL(join(import.meta.dirname, 'headless-profile.mjs')).href)};
const owner = launchBrowser(process.execPath, [${JSON.stringify(fake)}, 'hang']);
owner.stdout.pipe(process.stdout); owner.stderr.resume();
setInterval(() => {}, 1000);
`);
    const proc = spawn(process.execPath, [caller], { stdio: ['ignore', 'pipe', 'ignore'] });
    const info = await firstLine(proc.stdout);
    await new Promise(r => setTimeout(r, 200));
    proc.kill('SIGKILL');
    await closed(proc);
    assert.ok(await until(() => !existsSync(info.temp)), `left behind: ${info.temp}`);
    assert.ok(await until(() => !alive(info.pid)), 'browser still running');
});
