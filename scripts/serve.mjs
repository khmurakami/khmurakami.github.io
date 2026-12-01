#!/usr/bin/env node
/*
 * Serves the site from the repository root, uncached, for looking at the room
 * locally (on this machine, or a phone on the same network with --host).
 * The room's scripts are ES modules, which browsers won't load from file://,
 * so open it through this. No packages.
 *
 *   node scripts/serve.mjs [port] [--host]     # default 4173
 *
 * Other scripts start it in-process: `const { url, close } = await serve();`
 */
import { createServer } from 'node:http';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { previewFiles } from './preview-files.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Start serving; resolves to { url, port, close }. Port 0 picks a free one. */
export function serve({ port = 0, host = '127.0.0.1', generated = new Map() } = {}) {
    const server = createServer(previewFiles({ generated, localAtlases: host === '127.0.0.1' }));
    return new Promise((done, reject) => server.once('error', reject).listen(port, host, () => {
        const p = server.address().port;
        done({ url: `http://${host === '0.0.0.0' ? '127.0.0.1' : host}:${p}`, port: p, close: () => new Promise(r => server.close(r)) });
    }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const args = process.argv.slice(2);
    const host = args.includes('--host') ? '0.0.0.0' : '127.0.0.1';
    const { port } = await serve({ port: Number(args.find(a => /^\d+$/.test(a)) || process.env.PORT || 4173), host });
    console.log(`serving ${root} at http://${host === '0.0.0.0' ? '<this machine>' : '127.0.0.1'}:${port}`);
}
