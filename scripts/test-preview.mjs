import { test } from 'node:test';
import assert from 'node:assert/strict';
import { serve } from './serve.mjs';

test('the preview serves public site assets and keeps private checkout files out', async () => {
    const site = await serve();
    try {
        for (const path of ['/', '/room/', '/data/record.json', '/js/record.js', '/studio/stack.html', '/works/engawa/poster.webp']) {
            const response = await fetch(site.url + path, { method: 'HEAD' });
            assert.equal(response.status, 200, path);
        }
        for (const path of ['/data/contact.local.json', '/renders/resume.html', '/renders/resume.pdf', '/scripts/serve.mjs']) {
            const response = await fetch(site.url + path, { method: 'HEAD' });
            assert.equal(response.status, 404, path);
        }
    } finally { await site.close(); }
});
