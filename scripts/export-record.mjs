// Export the public portfolio from an author's private JSON file.
import { readFile, writeFile, rename, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { publicRecord } from '../js/record.js';
import { check, schema } from './record-schema.mjs';

if (!process.argv[2]) throw new Error('Usage: node scripts/export-record.mjs <private-record.json>');
const source = resolve(process.argv[2]);
const output = fileURLToPath(new URL('../data/record.json', import.meta.url));
if (source === output) throw new Error('Choose the private authoring file as the source.');
const data = publicRecord(JSON.parse(await readFile(source, 'utf8')));
const issues = check(data, schema);
if (issues.length) throw new Error('Public fields do not match the record schema. Export cancelled.');
const json = JSON.stringify(data, null, 2) + '\n';
if (/\(?\b\d{3}\)?[-.\s]*\d{3}[-.\s]\d{4}\b/.test(json) ||
    (json.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) || []).some(email => email !== data.profile.email))
    throw new Error('The export includes contact details outside the public profile.');
const temporary = join(dirname(output), `.record-${randomUUID()}.tmp`);
try {
    await writeFile(temporary, json, { flag: 'wx' });
    await rename(temporary, output);
} finally {
    await rm(temporary, { force: true });
}
