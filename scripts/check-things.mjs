#!/usr/bin/env node
/*
 * Taps every thing in the pixel room in headless Chrome and checks that each
 * one answers: hover shows its label, a click changes its state.
 *
 *   node scripts/check-things.mjs            # desktop, 1440x900
 *   node scripts/check-things.mjs 390x844    # a phone (touch taps)
 *   node scripts/check-things.mjs "--query=hour=21&date=2026-07-05"   # pin the room's clock
 *
 * Check one part at a time with --only (comma-separated): pointer, usagi, things,
 * sound, terminal, or a thing's id to tap just that thing.
 *   node scripts/check-things.mjs --only=terminal
 *   node scripts/check-things.mjs --only=lantern,cat
 * --timeout=seconds (default 90) ends a stuck run as a failure instead of hanging.
 *
 * Talks to Chrome over the DevTools protocol with Node's own WebSocket; no packages.
 */
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, realpath, rm } from 'node:fs/promises';
import { join, resolve, dirname } from 'node:path';
import os from 'node:os';
import { findBrowser } from './find-browser.mjs';
import { killTree, sandboxArgs } from './headless-profile.mjs';
import { serve } from './serve.mjs';
import { checkAccessibility } from './check-accessibility.mjs';
import { checkResources } from './check-resources.mjs';
import { checkResponsive } from './check-responsive.mjs';

const size = process.argv.find(a => /^\d+x\d+$/.test(a)) || '1440x900';
const [W, H] = size.split('x').map(Number);
const phone = Math.min(W, H) < 768;

// The repo, served over HTTP as Pages would.
const extra = [(process.argv.find(a => a.startsWith('--query=')) || '--query=').slice(8)].filter(Boolean).join('&');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const PARTS = ['pointer', 'usagi', 'things', 'sound', 'terminal'];
const onlyArg = process.argv.find(a => a.startsWith('--only='));
const only = onlyArg ? onlyArg.slice(7).split(',').filter(Boolean) : null;
const onlyThings = only ? only.filter(p => !PARTS.includes(p)) : [];
const want = part => !only || only.includes(part) || (part === 'things' && onlyThings.length > 0);
const limit = Number((process.argv.find(a => a.startsWith('--timeout=')) || '--timeout=90').slice(10));
const temp = await realpath(os.tmpdir());
const profile = await mkdtemp(join(temp, 'things-'));
let site, chrome, closed, ws, cleanupPromise;
function cleanup() {
    return cleanupPromise ??= (async () => {
        ws?.close();
        killTree(chrome);
        await closed;
        try {
            if (dirname(profile) !== temp || await realpath(profile) !== profile) throw new Error('Profile path changed');
            await rm(profile, { recursive: true, maxRetries: 10, retryDelay: 150 });
        } finally { await site?.close(); }
    })();
}
try {
    site = await serve();
    chrome = spawn(findBrowser(), ['--headless=new', ...sandboxArgs(), '--no-first-run',
        `--user-data-dir=${profile}`, '--remote-debugging-port=0', `--window-size=${W},${H}`, 'about:blank'],
        { stdio: 'ignore', windowsHide: true });
    let launchError;
    chrome.once('error', e => { launchError = e; });
    closed = new Promise(done => chrome.once('close', done));
    for (const [signal, code] of [['SIGINT', 130], ['SIGTERM', 143]]) {
        process.once(signal, () => { cleanup().then(() => process.exit(code)).catch(e => { console.error(e); process.exit(1); }); });
    }
    let port, page;
    // Up to 30 s: a cold browser on a shared CI runner can take a while to open its first page.
    for (let i = 0; i < 150 && !page; i++) {
        if (launchError) throw launchError;
        if (chrome.exitCode !== null || chrome.signalCode !== null) throw new Error('Test browser exited before connecting');
        await sleep(200);
        try {
            port = Number((await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]);
            const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
            page = targets.find(t => t.type === 'page');
        } catch { /* Chrome may still be writing its port file. */ }
    }
    if (!page) throw new Error('Test browser did not expose a page');
    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((ok, fail) => {
        ws.addEventListener('open', ok, { once: true });
        ws.addEventListener('error', fail, { once: true });
    });
    let timer;
    const timedOut = new Promise((_, fail) => { timer = setTimeout(() => fail(new Error(`check-things took over ${limit}s; stopped`)), limit * 1000); });
    const run = check(site.url, port, ws);
    run.catch(() => {});   // after a timeout the browser is gone and the abandoned run may throw
    try { process.exitCode = await Promise.race([run, timedOut]); }
    catch (e) { console.log('FAIL ' + e.message); process.exitCode = 1; }
    finally { clearTimeout(timer); }
} finally { await cleanup(); }

async function check(SITE, port, ws) {
    let id = 0;
    const waiting = new Map();
    ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); } });
    const send = (method, params = {}) => new Promise(r => { const n = ++id; waiting.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
    const evalJS = async expr => (await send('Runtime.evaluate', { expression: expr, returnByValue: true })).result.result.value;

    // --debug: print the page's uncaught errors.
    if (process.argv.includes('--debug')) {
        ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.method === 'Runtime.exceptionThrown') console.log('page error:', m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); });
        await send('Runtime.enable');
    }
    // --dpr=3: a phone's sharper screen; --cpu=4: a CPU that many times slower, as on a phone.
    const opt = name => { const a = process.argv.find(x => x.startsWith(`--${name}=`)); return a ? Number(a.split('=')[1]) : null; };
    await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: opt('dpr') || 1, mobile: phone });
    if (onlyArg === '--only=resources') return checkResources(send, SITE);
    if (onlyArg === '--only=responsive') return checkResponsive(send, SITE);
    if (opt('cpu')) await send('Emulation.setCPUThrottlingRate', { rate: opt('cpu') });
    // --calm: as for a visitor who asks for reduced motion.
    const accessibility = onlyArg === '--only=accessibility';
    if (accessibility || process.argv.includes('--calm')) await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    if (phone) await send('Emulation.setTouchEmulationEnabled', { enabled: true });
    const defaultPage = accessibility ? '--page=room/' : '--page=studio/pixel.html';
    const query = extra || (accessibility ? 'hour=22' : '');
    const pageUrl = `${SITE}/${(process.argv.find(a => a.startsWith('--page=')) || defaultPage).slice(7)}${query ? '?' + query : ''}`;
    // --profile=4: where the page's first 4 seconds of script go, the functions that take longest
    // themselves (not counting what they call), then stop.
    const profile = opt('profile');
    if (profile) { await send('Profiler.enable'); await send('Profiler.setSamplingInterval', { interval: 200 }); await send('Profiler.start'); }
    await send('Page.navigate', { url: pageUrl });
    if (accessibility) return checkAccessibility(send, evalJS);
    if (profile) {
        await sleep(profile * 1000);
        const { nodes, samples, timeDeltas } = (await send('Profiler.stop')).result.profile;
        const self = new Map(), byId = new Map(nodes.map(n => [n.id, n]));
        samples.forEach((id, i) => { const f = byId.get(id).callFrame, key = `${f.functionName || '(anonymous)'} ${f.url.split('/').pop().split('?')[0]}:${f.lineNumber + 1}`; self.set(key, (self.get(key) || 0) + (timeDeltas[i] || 0) / 1000); });
        const top = [...self].filter(([k]) => !/^\((idle|program|garbage collector)\)/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 25);
        for (const [k, ms] of top) console.log(`${ms.toFixed(0).padStart(6)} ms  ${k}`);
        console.log(`${(self.get('(garbage collector)  :0') || 0).toFixed(0).padStart(6)} ms  (garbage collector)`);
        return 0;
    }
    // Ready when the room has its things, or the house (the playground) has started.
    for (let i = 0; i < 40; i++) { await sleep(250); if ((await evalJS('window.Playground ? 1 : window.TatamiPixel && TatamiPixel.things().length')) > 0) break; }
    // The page opens like eyes opening: shut as it loads, then open, before any tapping.
    const shutAtLoad = await evalJS('window.TatamiPixel ? TatamiPixel.state().napping : true');
    // --frames=path: a strip of screenshots of the waking, then stop.
    const frames = process.argv.find(a => a.startsWith('--frames='));
    if (frames) {
        const { writeFileSync } = await import('node:fs');
        for (let i = 0; i < 8; i++) { writeFileSync(resolve(frames.slice(9).replace('.png', `-${i}.png`)), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')); await sleep(140); }
        return 0;
    }
    if (process.argv.includes('--waking')) await sleep(200);
    let opened = false;
    // Only the room has eyes to open; other pages (the house) skip the wait.
    const hasEyes = await evalJS('!!window.TatamiPixel');
    if (!hasEyes) opened = true;
    for (let i = 0; i < 25 && !opened; i++) { await sleep(200); opened = !(await evalJS('TatamiPixel.state().napping')); }
    let failedWake = !(shutAtLoad && opened);
    if (!process.argv.some(a => a.startsWith('--look='))) console.log(`${failedWake ? 'FAIL' : 'ok  '} wake    the eyes open as the page loads`);

    // --look=path: just a screenshot of the room as it loads, no taps.
    const look = process.argv.find(a => a.startsWith('--look='));
    if (look) {
        await sleep(400);
        // --type=cmd1;cmd2: open the laptop's terminal and type these first.
        const typed = process.argv.find(a => a.startsWith('--type='));
        // --nap: lie down first, and take the picture with the eyes closing.
        if (process.argv.includes('--nap')) { await evalJS('TatamiPixel.nap()'); await sleep(700); }
        if (process.argv.includes('--usagi')) { await evalJS('TatamiPixel.usagi()'); await sleep(2600); }
        if (typed) { await evalJS('Terminal.open()'); for (const c of typed.slice(7).split(';')) { await evalJS(`Terminal.run(${JSON.stringify(c)})`); await sleep(900); } }
        // --film=id,frames,ms,size: touch a thing and save a strip of close-ups of what it does.
        const film = process.argv.find(a => a.startsWith('--film='));
        if (film) {
            const [fid, n = 10, ms = 80, size = 120] = film.slice(7).split(',');
            const spot = (await evalJS('TatamiPixel.things()')).find(u => u.id === fid);
            const { writeFileSync } = await import('node:fs');
            const box = { x: Math.max(0, spot.x - size / 2), y: Math.max(0, spot.y - size * 0.6), width: +size, height: +size, scale: 1 };
            await evalJS(`TatamiPixel.touch(${JSON.stringify(fid)})`);
            for (let i = 0; i < +n; i++) {
                writeFileSync(resolve(look.slice(7).replace('.png', `-${i}.png`)), Buffer.from((await send('Page.captureScreenshot', { format: 'png', clip: box })).result.data, 'base64'));
                await sleep(+ms);
            }
            return 0;
        }
        const ev = process.argv.find(a => a.startsWith('--eval='));
        if (ev) console.log(JSON.stringify((await send('Runtime.evaluate', { expression: ev.slice(7), awaitPromise: true, returnByValue: true })).result.result.value));
        const wait = process.argv.find(a => a.startsWith('--wait='));
        if (wait) await sleep(+wait.slice(7));
        // --map: tint every spot by what a finger there would tap.
        if (process.argv.includes('--map')) await evalJS(`(() => {
            const c = document.createElement('canvas'); c.width = innerWidth; c.height = innerHeight;
            Object.assign(c.style, { position: 'fixed', inset: 0, zIndex: 9, pointerEvents: 'none' });
            const g = c.getContext('2d'), col = {}, hue = id => col[id] ?? (col[id] = (Object.keys(col).length * 67) % 360);
            for (let y = 0; y < innerHeight; y += 4) for (let x = 0; x < innerWidth; x += 4) {
                const id = TatamiPixel.pickAt(x, y);
                if (id) { g.fillStyle = 'hsla(' + hue(id) + ', 90%, 55%, 0.45)'; g.fillRect(x, y, 4, 4); }
            }
            g.font = 'bold 11px sans-serif'; g.fillStyle = '#fff';
            for (const t of TatamiPixel.things()) g.fillText(t.id, t.x - 12, t.y);
            Object.entries(col).forEach(([id, h], i) => { g.fillStyle = 'hsl(' + h + ', 90%, 55%)'; g.fillRect(8, 8 + i * 14, 10, 10); g.fillStyle = '#fff'; g.fillText(id, 22, 17 + i * 14); });
            document.body.appendChild(c);
        })()`);
        const { writeFileSync } = await import('node:fs');
        writeFileSync(resolve(look.slice(7)), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
        return 0;
    }
    if (process.argv.includes("--debug")) console.log(await evalJS("(()=>{try{TatamiPixel.things();return 'fine'}catch(e){return e.stack}})()"));
    const things = (await evalJS('TatamiPixel.things()')).filter((t, i, all) => all.findIndex(u => u.id === t.id) === i);
    const state = () => evalJS('TatamiPixel.state()');
    const tabs = async () => (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).filter(t => t.type === 'page').length;
    const mouse = (type, x, y) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    async function tap(x, y) {
        if (phone) {
            await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
            await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        } else {
            await mouse('mouseMoved', x, y); await sleep(80);
            await mouse('mousePressed', x, y); await mouse('mouseReleased', x, y);
        }
        await sleep(250);
    }

    const expect = {
        melon: (a, b) => b.bites === (a.bites + 1) % 4,
        cat: (a, b) => b.catAwake && !a.catAwake,
        radio: (a, b) => b.station !== a.station,
        moon: (a, b) => b.moonTaps > a.moonTaps,
        paddy: (a, b) => b.ripples > a.ripples,
        books: (a, b) => b.shelf,
        crane: (a, b) => b.crane,
        scroll: (a, b) => b.season !== a.season,
        pig: (a, b) => b.puffing,
        chime: (a, b) => b.rung && !a.rung,
        blind: (a, b) => b.blind !== a.blind,
        bamboo: (a, b) => b.rustle,
        lantern: (a, b) => b.lantern !== a.lantern,
        futon: (a, b) => b.napping,
        laptop: (a, b) => b.terminal
    };
    // The nap takes a few seconds and moves the clock on: wait it out, and check it did.
    const after = { books: () => evalJS('Shelf.close()'), crane: () => evalJS('Crane.close()'), scroll: () => sleep(2600), laptop: () => evalJS('Terminal.close()'), futon: async () => { await sleep(4300); const s = await state(); if (s.napping) { failed++; console.log('FAIL nap     never woke'); } } };
    let failed = failedWake ? 1 : 0;
    // On a phone: a drag leaves the room where it is (only the mouse and the tilt look around).
    if (want('pointer') && phone) {
        const tilt = (beta, gamma) => evalJS(`dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: ${beta}, gamma: ${gamma} }))`);
        for (let i = 0; i < 5; i++) { await tilt(50, 5); await sleep(30); }
        const before = (await state()).look;
        const x0 = Math.round(W * 0.5), y0 = Math.round(H * 0.3);
        await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
        for (let i = 1; i <= 8; i++) { await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 - i * 12, y: y0 }] }); await sleep(16); }
        await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        const dragged = (await state()).look;
        for (let i = 0; i < 10; i++) { await tilt(50, 5); await sleep(30); }
        const held = (await state()).look;
        const ok = Math.abs(dragged[0] - before[0]) < 0.05 && Math.abs(held[0] - dragged[0]) < 0.05;
        console.log(`${ok ? 'ok  ' : 'FAIL'} drag    leaves the room still under the finger (${before[0]} → ${dragged[0]} → ${held[0]})`);
        if (!ok) failed++;
        // A real flick: fast, and let go while still moving.
        const fy = Math.round(H * 0.35), fx = Math.round(W * 0.2);
        // Stamped 8 ms apart, so the flick is quick however slow the machine running the check is.
        const t0 = Date.now() / 1000;
        await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: fx, y: fy }], timestamp: t0 });
        for (let i = 1; i <= 5; i++) await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: fx + i * Math.round(W * 0.12), y: fy }], timestamp: t0 + i * 0.008 });
        await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [], timestamp: t0 + 0.05 });
        await sleep(100);
        const blew = (await state()).gusts > 0;
        console.log(`${blew ? 'ok  ' : 'FAIL'} flick   a quick drag sends a gust`);
        if (!blew) failed++;
        // A tap right after a flick only stops it (browsers swallow that tap), so stop it on the empty ceiling.
        await evalJS('TatamiPixel.look(0, 0)'); await sleep(300);
        await tap(Math.round(W / 2), 6); await sleep(200);
    } else if (want('pointer')) {
        // A quick sweep of the mouse sends a gust; resting over the room carries the light.
        const y = Math.round(H * 0.45);
        // Stamped 12 ms apart, so the sweep is quick however slow the machine running the check is.
        const t0 = Date.now() / 1000;
        for (let i = 0; i <= 6; i++) await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: Math.round(W * (0.15 + i * 0.1)), y, timestamp: t0 + i * 0.012 });
        await sleep(200);
        const s1 = await state();
        console.log(`${s1.gusts > 0 ? 'ok  ' : 'FAIL'} gust    a quick sweep of the mouse sends a gust`);
        if (!(s1.gusts > 0)) failed++;
        console.log(`${s1.glow > 0.5 ? 'ok  ' : 'FAIL'} glow    the pointer carries the light (${s1.glow})`);
        if (!(s1.glow > 0.5)) failed++;
        await evalJS('true'); await sleep(300);
    }
    // At night, five taps on the moon bring the rabbit (before the nap below turns night to morning).
    if (want('usagi')) {
        const moon = things.find(t => t.id === 'moon');
        if (moon) {
            if (!phone) { await mouse('mouseMoved', moon.x, moon.y); await sleep(700); Object.assign(moon, (await evalJS('TatamiPixel.things()')).find(u => u.id === 'moon')); }
            if (process.argv.includes("--why")) console.log("   moon", JSON.stringify(moon), await evalJS(`TatamiPixel.pickAt(${moon.x},${moon.y})`), JSON.stringify((await evalJS("TatamiPixel.things()")).find(u => u.id === "moon")), JSON.stringify(await state()));
            for (let i = 0; i < 5; i++) await tap(moon.x, moon.y);
            const ok = (await state()).usagi;
            console.log(`${ok ? 'ok  ' : 'FAIL'} usagi   five taps on the moon bring the rabbit`);
            if (!ok) failed++;
            await sleep(8000);   // let it go back
        }
    }
    const tapping = !want('things') ? [] : onlyThings.length ? things.filter(t => onlyThings.includes(t.id)) : things;
    for (const id of onlyThings) if (!things.some(t => t.id === id)) { console.log(`FAIL ${id.padEnd(7)} no such thing here (have: ${things.map(t => t.id).join(', ')})`); failed++; }
    if (want('things')) console.log(`${size}: ${tapping.length} of ${things.length} things`);
    for (const t of tapping) {
        // Looking follows the pointer, and near things shift as it settles: point, let it settle, find the thing again.
        const where = async () => { const u = (await evalJS('TatamiPixel.things()')).find(u => u.id === t.id); if (u) Object.assign(t, u); };
        if (!phone) { await mouse('mouseMoved', t.x, t.y); await sleep(700); await where(); await mouse('mouseMoved', t.x, t.y); await sleep(120); }
        else await where();
        const hover = phone ? null : await evalJS('TatamiPixel.state().hover');
        const label = phone ? '' : await evalJS("(document.getElementById('thing-tip') || {}).textContent || ''");
        const before = await state(), tabsBefore = await tabs();
        await tap(t.x, t.y);
        // The laptop's screen wakes before the terminal opens.
        if (t.id === 'laptop' || t.id === 'books' || t.id === 'crane') await sleep(400);
        const after_ = await state();
        const ok = expect[t.id](before, after_);
        if (after[t.id]) await after[t.id]();
        const hoverOk = phone || hover === t.id;
        if (!ok || !hoverOk) failed++;
        if (!ok && process.argv.includes('--why')) console.log('   before', JSON.stringify(before), '/ after', JSON.stringify(after_));
        console.log(`${ok && hoverOk ? 'ok  ' : 'FAIL'} ${t.id.padEnd(7)} at ${Math.round(t.x)},${Math.round(t.y)}${phone ? '' : `  hover=${hover} "${label}"`}`);
    }
    // Sound: turn it on, play every voice of every season at every hour, and every station, and hear no errors.
    if (process.argv.includes('--sound') || only?.includes('sound')) {
        let errors = 0;
        ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.method === 'Runtime.exceptionThrown') { errors++; console.log('page error:', m.params.exceptionDetails.exception?.description); } });
        await send('Runtime.enable');
        if (!(await evalJS('Stage.Sound.on'))) await evalJS("document.getElementById('sound').click()");
        for (const season of ['spring', 'summer', 'autumn', 'winter']) for (const hour of [5.5, 12, 16.5, 18.5, 23]) {
            await evalJS(`(() => { const s = Stage.Sound.scape; s.season = '${season}'; s.hour = ${hour}; for (const k in s.next) s.next[k] = 0; })()`);
            await sleep(250);
        }
        const heard = [];
        for (let i = 0; i < 4; i++) { heard.push(await evalJS('Stage.Sound.scape.tune()')); await sleep(1200); }
        for (let i = 0; i < 3; i++) { await evalJS('Stage.Sound.ring(1)'); await evalJS('Stage.Sound.scape.thump()'); }
        const ok = !errors && heard.join(',') === ['lo-fi', 'baseball', 'festival', ''].join(',') || (!errors && heard.join(',') === ['baseball', 'festival', '', 'lo-fi'].join(','));
        console.log(`${ok ? 'ok  ' : 'FAIL'} sound   every voice and station plays (${heard.map(h => h || 'off').join(' → ')}, ${errors} errors)`);
        if (!ok) failed++;
    }
    // The terminal answers: help lists commands, ls the files, cat reads one, a typo says so, and nap naps.
    if (want('terminal')) {
        await evalJS('Terminal.open()');
        const said = async cmd => { await evalJS(`Terminal.run(${JSON.stringify(cmd)})`); await sleep(150); return evalJS("document.querySelector('#term .log').textContent"); };
        const checks = [['help', /projects\s+what I have made/], ['ls', /about\.txt\s+links\.txt\s+projects\//], ['cat about.txt', /Kalani Murakami/], ['date', /(morning|afternoon|night|dawn|midday|golden hour|sunset|blue hour)/], ['frobnicate', /frobnicate: command not found/], ['season winter', /(the scroll turns|the season stays)/]];
        for (const [cmd, want] of checks) {
            const ok = want.test(await said(cmd));
            console.log(`${ok ? 'ok  ' : 'FAIL'} $ ${cmd}`);
            if (!ok) failed++;
        }
        await said('lantern');
        const lit = (await state()).lantern;
        await said('lantern');
        const ok = (await state()).lantern !== lit;
        console.log(`${ok ? 'ok  ' : 'FAIL'} $ lantern toggles it`);
        if (!ok) failed++;
        await evalJS("Terminal.run('books')"); await sleep(300);
        const shelf = (await state()).shelf;
        console.log(`${shelf ? 'ok  ' : 'FAIL'} $ books opens the shelf`);
        if (!shelf) failed++;
        await evalJS("Shelf.pick('pystocktwits')"); await sleep(900);
        const opened = await evalJS("(document.querySelector('#shelf .page h2') || {}).textContent");
        console.log(`${opened === 'pystocktwits' ? 'ok  ' : 'FAIL'} shelf   a book opens to its page (${opened})`);
        if (opened !== 'pystocktwits') failed++;
        await evalJS('Shelf.close()');
        await evalJS("Terminal.run('crane')"); await sleep(300);
        const crane = (await state()).crane;
        console.log(`${crane ? 'ok  ' : 'FAIL'} $ crane opens the crane game`);
        if (!crane) failed++;
        // A go at the crane, aimed at a prize: it runs to the end and says how it went.
        const go = await send('Runtime.evaluate', { expression: "Crane.auto(70, 0.5, 6)", awaitPromise: true, returnByValue: true });
        const how = go.result.result && go.result.result.value;
        const played = ['won', 'slipped', 'missed'].includes(how) && (await evalJS('Crane.state')) !== 'm1';
        console.log(`${played ? 'ok  ' : 'FAIL'} crane   one go, start to finish (${how})`);
        if (!played) failed++;
        await evalJS('Crane.close()');
        await evalJS('Terminal.close()');
    }
    // --shot=path: a screenshot after every tap, the room in its tapped state.
    const shot = process.argv.find(a => a.startsWith('--shot='));
    if (shot) {
        await send('Page.bringToFront');
        await mouse('mouseMoved', things.find(t => t.id === 'laptop').x, things.find(t => t.id === 'laptop').y);
        await sleep(1200);
        const { writeFileSync } = await import('node:fs');
        writeFileSync(resolve(shot.slice(7)), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
    }
    return failed ? 1 : 0;
}
