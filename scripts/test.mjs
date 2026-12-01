#!/usr/bin/env node
/*
 * Runs the tests one part at a time, each with a hard time limit, and says how
 * long each part took, so a slow or stuck part shows up by name.
 *
 *   node scripts/test.mjs                 # every fast part (what npm test runs)
 *   node scripts/test.mjs stack sky       # just these parts
 *   node scripts/test.mjs --list          # what parts there are
 *   node scripts/test.mjs room:terminal   # one part of the room in a real browser (slow, opt-in)
 *   node scripts/test.mjs resources       # page redraws, listeners and frozen room effects in Chromium
 *
 * The fast parts need no browser. The room:* parts start headless Chrome and
 * are never run unless named: room:pointer, room:usagi, room:things, room:sound,
 * room:terminal, or room:<thing id> such as room:lantern.
 */
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const node = file => [process.execPath, ['--test', '--test-timeout=20000', join(here, file)]];
// name: [what it covers, command, seconds allowed]
const FAST = {
    analysis: ['studio analysis (python)', ['python', ['-m', 'unittest', 'discover', '-s', 'studio/analysis/tests', '-t', '.']], 60],
    stack: ['geometry and lighting (js/stack.js)', node('test-stack.mjs'), 30],
    layers: ['painted cloud layers (js/layers.js, js/layers-paint.js)', node('test-layers.mjs'), 30],
    sky: ['the physical sky (js/sky.js)', node('test-sky.mjs'), 30],
    world: ['cloud shadows and silhouettes in the scene', node('test-world.mjs'), 30],
    bake: ['studio atlas baking', node('test-bake.mjs'), 30],
    splat: ['splat brush strokes', node('test-splat.mjs'), 30],
    roomtime: ['the room\'s light through the day', node('test-roomtime.mjs'), 30],
    sizes: ['no source file over 1,400 lines', node('test-sizes.mjs'), 30],
    record: ['the record (data/record.json) holds together', node('test-record.mjs'), 30],
    licence: ['only my own work, under MIT: nothing third-party loaded', node('test-licence.mjs'), 30],
    preview: ['the local preview serves only site assets', node('test-preview.mjs'), 30],
    icons: ['the seal at every size, and the web app manifest', node('test-icons.mjs'), 30],
    parse: ['every script the site loads parses', node('test-parse.mjs'), 60],
    house: ['every room of the house is fully built', node('test-house.mjs'), 30],
    experience: ['the game of mahjong in the Experience room', node('test-experience.mjs'), 30],
    research: ['the plum tree on the research page, the same one as in the house', node('test-research.mjs'), 30],
    resume: ['the resume built from the record', node('test-resume.mjs'), 30],
    labels: ['front page room labels fit their rooms', node('test-labels.mjs'), 30],
    sheet: ['the front page plan fits its sheet beside the title block', node('test-sheet.mjs'), 30],
    manga: ['the manga engine: paths, pens, screentone (js/manga/)', node('test-manga.mjs'), 30],
    headless: ['the headless browser supervisor', node('test-headless.mjs'), 30],
};
const room = part => [`the room in a browser: ${part}`, [process.execPath, [join(here, 'check-things.mjs'), `--only=${part}`, '--timeout=90']], 120];
const BROWSER = {
    responsive: ['landscape controls, rotation and folded viewports', [process.execPath, [join(here, 'check-things.mjs'), '--only=responsive', '--timeout=90']], 120],
    resources: ['resource lifetimes across the public pages', [process.execPath, [join(here, 'check-things.mjs'), '--only=resources', '--timeout=90']], 120]
};

const args = process.argv.slice(2);
if (args.includes('--list')) {
    for (const [name, [what, , secs]] of Object.entries(FAST)) console.log(`${name.padEnd(10)} ${what} (limit ${secs}s)`);
    for (const [name, [what, , secs]] of Object.entries(BROWSER)) console.log(`${name.padEnd(10)} ${what} (browser, opt-in, limit ${secs}s)`);
    console.log('room:<part> the room in headless Chrome, opt-in: accessibility, pointer, usagi, things, sound, terminal, or a thing id');
    process.exit(0);
}
const picked = args.length ? args : Object.keys(FAST);
const unknown = picked.filter(p => !FAST[p] && !BROWSER[p] && !p.startsWith('room:'));
if (unknown.length) { console.error(`unknown part: ${unknown.join(', ')} (see --list)`); process.exit(2); }

function runPart(name) {
    const [what, [cmd, argv], secs] = FAST[name] || BROWSER[name] || room(name.slice(5));
    return new Promise(done => {
        const started = Date.now();
        const child = spawn(cmd, argv, { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
        let out = '';
        child.stdout.on('data', d => { out += d; });
        child.stderr.on('data', d => { out += d; });
        let timedOut = false;
        const timer = setTimeout(() => { timedOut = true; child.kill(); }, secs * 1000);
        const finish = code => {
            clearTimeout(timer);
            const took = ((Date.now() - started) / 1000).toFixed(1);
            const ok = code === 0 && !timedOut;
            console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(14)} ${took.padStart(5)}s  ${what}${timedOut ? `  (stopped: over ${secs}s)` : ''}`);
            if (!ok) console.log(out.split('\n').filter(l => /not ok|FAIL|Error|error|assert/i.test(l)).slice(0, 15).map(l => '       ' + l).join('\n') || out.slice(-1500));
            done(ok);
        };
        child.on('close', finish);
        child.on('error', e => { out += String(e); finish(1); });
    });
}

let failed = 0;
for (const name of picked) if (!await runPart(name)) failed++;
if (picked.length > 1) console.log(failed ? `${failed} of ${picked.length} parts failed` : `all ${picked.length} parts passed`);
process.exitCode = failed ? 1 : 0;
