import { readFile, realpath } from 'node:fs/promises';
import { extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = await realpath(fileURLToPath(new URL('..', import.meta.url)));
const types = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
    '.json': 'application/json', '.webmanifest': 'application/manifest+json',
    '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon'
};
const siteFiles = [
    /^\/(?:index\.html|site\.webmanifest|favicon\.ico|icon\.svg|apple-touch-icon\.png|(?:icon(?:-maskable)?|favicon)-\d+\.png)$/,
    /^\/(?:research|experience|room|station)\/index\.html$/,
    /^\/data\/record(?:\.schema)?\.json$/,
    /^\/js\/(?:[\w-]+\/)*[\w-]+\.js$/, /^\/css\/[\w-]+\.css$/,
    /^\/studio\/[\w-]+\.html$/, /^\/works\/[\w-]+\/[\w-]+\.(?:png|webp)$/,
    /^\/docs\/images\/[\w-]+\.png$/
];

async function readAsset(path) {
    const file = join(root, path);
    const canonical = await realpath(file);
    if (relative(file, canonical) !== '') throw new Error('Linked asset');
    return readFile(canonical);
}

// Only a generated atlas and its accompanying PNG are available on a local studio preview.
async function atlasAsset(path) {
    const stem = path.slice(0, -extname(path).length);
    const json = await readAsset(stem + '.json');
    const manifest = JSON.parse(json);
    if (manifest.version !== 1 || !Array.isArray(manifest.layers) || !manifest.recipe?.bounds ||
        manifest.image !== stem.split('/').at(-1) + '.png') throw new Error('Unknown atlas');
    return path.endsWith('.json') ? json : readAsset(path);
}

export function previewFiles({ generated = new Map(), localAtlases = false } = {}) {
    return async (req, res) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') {
            res.writeHead(405, { Allow: 'GET, HEAD' }).end();
            return;
        }
        try {
            let path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
            if (path.endsWith('/')) path += 'index.html';
            let body;
            if (generated.has(path)) body = generated.get(path);
            else if (siteFiles.some(pattern => pattern.test(path))) body = await readAsset(path);
            else if (localAtlases && /^\/renders\/bake\/[\w-]+\.(?:json|png)$/.test(path)) body = await atlasAsset(path);
            else { res.writeHead(404).end(); return; }
            res.writeHead(200, { 'Content-Type': types[extname(path)], 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
            res.end(req.method === 'HEAD' ? undefined : body);
        } catch {
            res.writeHead(404).end();
        }
    };
}
