import { spawn } from 'node:child_process';
import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(import.meta.url);

export const sandboxArgs = () => process.env.PORTFOLIO_CHROME_NO_SANDBOX === '1' ? ['--no-sandbox'] : [];

// A separate owner can finish cleanup even if the renderer is forcibly terminated.
export function launchBrowser(browser, args) {
    return spawn(process.execPath, [script, browser, ...sandboxArgs(), ...args], {
        detached: true, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe', 'ipc']
    });
}

export function stopBrowser(owner) {
    if (owner.connected) owner.send('stop', () => {});
}

// Ends a browser and its helper processes; on Windows a plain kill leaves the helpers holding the profile open.
export function killTree(child) {
    if (!child?.pid || child.exitCode !== null || child.signalCode !== null) return;
    if (process.platform === 'win32') {
        const killer = spawn(join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'taskkill.exe'),
            ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
        killer.once('error', () => child.kill());
    } else child.kill();
}

async function supervise(browser, args) {
    let child;
    let stopping = !process.connected;
    function stop() {
        stopping = true;
        killTree(child);
    }
    // If the caller dies, its end of our output pipes is gone; a write there must not crash us before cleanup.
    for (const out of [process.stdout, process.stderr]) out.on('error', () => {});
    process.once('disconnect', () => {
        child?.stdout.unpipe(process.stdout); child?.stderr.unpipe(process.stderr);
        child?.stdout.resume(); child?.stderr.resume();
        stop();
    });
    process.on('message', message => { if (message === 'stop') stop(); });
    const temp = await realpath(tmpdir());
    const profile = await mkdtemp(join(temp, 'portfolio-headless-'));
    try {
        if (stopping) return 1;
        // Headless Chrome makes its own throwaway profile in the temp folder, and leaves it behind
        // when killed. Point its temp folder at ours so everything it leaves goes when we do.
        // (Passing --user-data-dir instead makes --screenshot hang and never exit.)
        const env = { ...process.env, TEMP: profile, TMP: profile, TMPDIR: profile };
        child = spawn(browser, args, { env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
        child.stdout.pipe(process.stdout, { end: false });
        child.stderr.pipe(process.stderr, { end: false });
        // A browser helper can outlive the main process with its pipe handles open.
        child.once('exit', () => {
            const drain = setTimeout(() => { child.stdout.destroy(); child.stderr.destroy(); }, 200);
            drain.unref();
            child.once('close', () => clearTimeout(drain));
        });
        return await new Promise((resolve, reject) => {
            child.once('error', reject);
            child.once('close', code => resolve(code ?? 1));
        });
    } finally {
        try {
            if (dirname(profile) !== temp || await realpath(profile) !== profile) throw new Error('Browser profile path changed');
            await rm(profile, { recursive: true, maxRetries: 10, retryDelay: 150 });
        } finally {
            if (process.connected) process.disconnect();
        }
    }
}

if (process.argv[1] === script) process.exitCode = await supervise(process.argv[2], process.argv.slice(3));
