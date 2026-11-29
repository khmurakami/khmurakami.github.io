#!/usr/bin/env node
/*
 * Tests for the resume built from the record (scripts/resume.mjs): it shows what is
 * ready and nothing that isn't, puts your name in bold, and keeps contact details out
 * unless they are handed in. No browser: the HTML is checked as text.
 *
 *   node --test scripts/test-resume.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resumeHTML, authorLine } from './resume.mjs';
import { ME } from '../js/record.js';

const record = JSON.parse(readFileSync(new URL('../data/record.json', import.meta.url), 'utf8'));
const html = resumeHTML(record);
// The resume as a reader sees it: tags gone, entities back to characters.
const text = html.replace(/<[^>]+>/g, ' ').replace(/&(amp|lt|gt|quot|#39);/g, (_, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[e]).replace(/\s+/g, ' ');

test('the resume has every section, in order', () => {
    const order = ['Experience', 'Publications', 'Patents', 'Projects', 'Skills', 'Education'].map(s => html.indexOf(`<h2>${s}</h2>`));
    assert.ok(order.every(i => i > 0), 'a section is missing');
    assert.deepEqual([...order].sort((a, b) => a - b), order, 'sections out of order');
});

test('every job, paper and patent in the record is on it', () => {
    for (const e of record.experience) assert.ok(text.includes(e.org) && text.includes(e.title), `${e.title} at ${e.org}`);
    for (const p of record.publications.filter(p => !p.draft)) assert.ok(html.includes(p.title.replace(/'/g, '&#39;')), p.title);
    for (const p of record.patents) assert.ok(html.includes(p.number), p.number);
});

test('nothing that is not ready is on it: drafts, private repos, [blanks]', () => {
    for (const p of record.projects.filter(p => !p.public)) assert.ok(!text.includes(p.name + ':'), `private project ${p.name} is on the resume`);
    for (const h of record.hackathons.filter(h => h.draft)) assert.ok(!text.includes(h.event), `draft ${h.event} is on the resume`);
    assert.doesNotMatch(text, /\[[^\]]*\]/, 'a [blank] is on the resume');
});

test('your name is bold in every author list, and a first-author paper is marked', () => {
    const lists = html.match(/<li><a [^>]+>[^<]+<\/a>\. [^\n]*?\. <i>/g) || [];
    assert.ok(lists.length >= record.publications.length);
    for (const l of lists) assert.ok(l.includes(`<b>${ME}</b>`), `not bold in: ${l.slice(0, 80)}`);
    assert.match(html, /CANViz[^\n]*first author/);
});

test('a long author list keeps the lead, you and the last author', () => {
    const names = ['A', 'B', 'C', 'D', 'E', 'F', ME, 'H', 'I', 'J'];
    assert.equal(authorLine(names), `A, B, C, …, <b>${ME}</b>, …, J`);
    assert.equal(authorLine(['A', ME]), `A, <b>${ME}</b>`);
    assert.equal(authorLine([ME, 'B', 'C', 'D', 'E', 'F', 'G']), `<b>${ME}</b>, B, C, …, G`);
});

test('only the public email is on it without the contact file; a phone only when handed in; text is escaped', () => {
    const emails = [...new Set(html.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) || [])];
    assert.deepEqual(emails, [record.profile.email], 'an email other than the public one, with no contact file');
    assert.doesNotMatch(text, /\(?\b\d{3}\)?[-.\s]*\d{3}[-.\s]\d{4}\b/, 'a phone number with no contact file');
    const withContact = resumeHTML(record, { email: 'me@example.com', phone: '(555) 010-0000' });
    assert.ok(withContact.includes('me@example.com') && withContact.includes('(555) 010-0000'));
    const tricky = structuredClone(record);
    tricky.experience[0].highlights = ['Used <script> & "quotes"'];
    assert.ok(resumeHTML(tricky).includes('Used &lt;script&gt; &amp; &quot;quotes&quot;'));
});
