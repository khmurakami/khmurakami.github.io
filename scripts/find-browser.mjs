/*
 * Finds Chromium for the render, picture and studio scripts. CHROME is an
 * explicit override. On Windows, machine installations have the permissions
 * the Chromium sandbox needs to start its network service.
 */
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import os from 'node:os';

export function findBrowser() {
    if (process.env.CHROME && existsSync(process.env.CHROME)) return process.env.CHROME;
    const candidates = [];
    if (process.platform === 'win32') {
        const programFiles = process.env.ProgramFiles || 'C:/Program Files';
        const programFiles32 = process.env['ProgramFiles(x86)'] || 'C:/Program Files (x86)';
        for (const dir of [programFiles, programFiles32]) candidates.push(join(dir, 'Google/Chrome/Application/chrome.exe'));
        for (const dir of [programFiles32, programFiles]) candidates.push(join(dir, 'Microsoft/Edge/Application/msedge.exe'));
    }
    const cached = [
        process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'ms-playwright'),
        join(os.homedir(), '.cache', 'ms-playwright'),
        join(os.homedir(), 'Library', 'Caches', 'ms-playwright'),
        '/opt/pw-browsers'
    ].filter(Boolean);
    for (const dir of cached) {
        if (!existsSync(dir)) continue;
        for (const name of readdirSync(dir).filter(n => /^chromium-\d+$/.test(n)).sort().reverse()) {
            candidates.push(
                join(dir, name, 'chrome-win64', 'chrome.exe'),
                join(dir, name, 'chrome-win', 'chrome.exe'),
                join(dir, name, 'chrome-linux', 'chrome'),
                join(dir, name, 'chrome-linux64', 'chrome'),
                join(dir, name, 'chrome-mac', 'Chromium.app', 'Contents', 'MacOS', 'Chromium')
            );
        }
    }
    candidates.push(
        '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
        '/usr/bin/chromium', '/usr/bin/google-chrome'
    );
    return candidates.find(p => existsSync(p)) || null;
}
