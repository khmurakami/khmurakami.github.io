#!/usr/bin/env node
/*
 * Tests for data/record.json, the one source of truth for the resume and the site:
 * it matches its schema, and what it says holds together (you are on every paper
 * listed, newest first, nothing private shown).
 *
 *   node --test scripts/test-record.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ME, roleIn, shown, blanks, lineFor } from '../js/record.js';

const read = name => JSON.parse(readFileSync(new URL(`../data/${name}`, import.meta.url), 'utf8'));
const schema = read('record.schema.json');
const record = read('record.json');

/**
 * Checks a value against the part of JSON Schema the record uses, and lists every
 * problem with where it is, e.g. `publications[2].year: should be an integer`.
 */
export function check(value, rule, at = 'record', problems = []) {
    if (rule.$ref) rule = rule.$ref.split('/').slice(1).reduce((r, k) => r[k], schema);
    if (rule.anyOf) {
        if (!rule.anyOf.some(r => check(value, r, at, []).length === 0)) problems.push(`${at}: ${JSON.stringify(value)} is not allowed here`);
        return problems;
    }
    if ('const' in rule && value !== rule.const) problems.push(`${at}: should be ${JSON.stringify(rule.const)}`);
    if (rule.enum && !rule.enum.includes(value)) problems.push(`${at}: "${value}" should be one of: ${rule.enum.join(', ')}`);
    const type = Array.isArray(value) ? 'array' : Number.isInteger(value) ? 'integer' : typeof value;
    if (rule.type && !(rule.type === type || (rule.type === 'number' && type === 'integer'))) {
        problems.push(`${at}: should be ${rule.type === 'integer' ? 'an integer' : `a${/^[aeiou]/.test(rule.type) ? 'n' : ''} ${rule.type}`}, not ${type}`);
        return problems;
    }
    if (type === 'string' && rule.pattern && !new RegExp(rule.pattern).test(value)) problems.push(`${at}: "${value}" is not in the right form${rule.description ? ` (${rule.description})` : ''}`);
    if (type === 'integer' && rule.minimum !== undefined && value < rule.minimum) problems.push(`${at}: ${value} is too small`);
    if (type === 'integer' && rule.maximum !== undefined && value > rule.maximum) problems.push(`${at}: ${value} is too large`);
    if (type === 'array') {
        if (rule.minItems && value.length < rule.minItems) problems.push(`${at}: needs at least ${rule.minItems}`);
        if (rule.items) value.forEach((v, i) => check(v, rule.items, `${at}[${i}]`, problems));
    }
    if (type === 'object') {
        for (const key of rule.required || []) if (!(key in value)) problems.push(`${at}: missing ${key}`);
        for (const [key, v] of Object.entries(value)) {
            if (rule.properties?.[key]) check(v, rule.properties[key], `${at}.${key}`, problems);
            else if (rule.additionalProperties === false) problems.push(`${at}: unknown field "${key}" (known: ${Object.keys(rule.properties || {}).join(', ')})`);
        }
    }
    return problems;
}

test('the record matches its schema', () => {
    const problems = check(record, schema);
    assert.deepEqual(problems, [], '\n  ' + problems.join('\n  '));
});

test('the checker itself catches mistakes, and says where', () => {
    const broken = structuredClone(record);
    broken.publications[0].year = '2026';
    broken.publications[1].kind = 'full paper';
    delete broken.patents[0].link;
    broken.projects[0].stars = 3;
    const problems = check(broken, schema).join('\n');
    assert.match(problems, /publications\[0\]\.year: should be an integer/);
    assert.match(problems, /publications\[1\]\.kind: "full paper" should be one of/);
    assert.match(problems, /patents\[0\]: missing link/);
    assert.match(problems, /projects\[0\]: unknown field "stars"/);
});

test('you are an author of every paper and an inventor on every patent listed', () => {
    for (const p of record.publications) assert.ok(p.authors.includes(ME), `"${p.title}": ${ME} is not in its authors`);
    for (const p of record.patents) assert.ok(p.inventors.includes(ME), `"${p.title}": ${ME} is not in its inventors`);
});

test('your role is worked out from the author order', () => {
    assert.equal(roleIn([ME, 'A']), 'first author');
    assert.equal(roleIn(['A', ME]), 'co-author');
    assert.equal(roleIn([ME]), 'author');
    assert.equal(roleIn(['A']), null);
    assert.equal(roleIn([ME, 'A'], { patent: true }), 'first inventor');
    const canviz = shown(record).publications.find(p => p.title.startsWith('CANViz'));
    assert.equal(canviz.role, 'first author');
});

test('every list is newest first, and nothing is listed twice', () => {
    const newestFirst = (list, when, name) => list.forEach((x, i) => i && assert.ok(when(list[i - 1]) >= when(x), `${name}: "${x.title || x.event || x.org}" is out of order`));
    newestFirst(record.publications, p => p.year, 'publications');
    newestFirst(record.hackathons, h => h.year, 'hackathons');
    newestFirst(record.experience, e => e.start, 'experience');
    for (const key of ['publications', 'patents', 'projects']) {
        const names = record[key].map(x => (x.title || x.name).toLowerCase());
        assert.equal(new Set(names).size, names.length, `${key}: something is listed twice`);
    }
});

test('each job ends after it starts, and only the newest is still going', () => {
    record.experience.forEach((e, i) => {
        if (e.end === 'present') assert.equal(i, 0, `${e.title} at ${e.org} says present but is not the newest job`);
        else assert.ok(e.end >= e.start, `${e.title} at ${e.org} ends before it starts`);
    });
});

test('only confirmed entries have blanks', () => {
    for (const key of ['experience', 'education', 'publications', 'patents', 'hackathons', 'projects'])
        record[key].filter(x => !x.draft).forEach((x, i) => {
            for (const [field, v] of Object.entries(x)) assert.ok(v !== '', `${key}[${i}].${field} is blank: fill it in, or mark the entry "draft": true`);
        });
});

test('what is shown leaves out drafts and private repos', () => {
    const out = shown(record);
    for (const key of ['experience', 'education', 'publications', 'patents', 'hackathons', 'projects'])
        assert.ok(out[key].every(x => !x.draft), `${key}: a draft is shown`);
    assert.ok(out.projects.every(p => p.public), 'a private project is shown');
    assert.ok(!out.projects.some(p => p.name === 'sumi') || record.projects.find(p => p.name === 'sumi').public);
    // The record itself is untouched.
    assert.ok(record.hackathons.some(h => h.draft));
});

test('nothing private is in the record: no phone numbers or email addresses', () => {
    const text = JSON.stringify(record);
    assert.doesNotMatch(text, /\(?\b\d{3}\)?[-.\s]*\d{3}[-.\s]\d{4}\b/, 'a phone number');
    assert.doesNotMatch(text, /[\w.+-]+@[\w-]+\.[\w.]+/, 'an email address');
});

test('a line with a [blank] in it is never shown, and the blanks left are listed', t => {
    for (const e of shown(record).experience) for (const h of e.highlights) assert.doesNotMatch(h, /\[[^\]]*\]/, `shown with a blank: "${h}"`);
    const left = blanks(record);
    t.diagnostic(left.length ? `${left.length} blanks to fill in:` : 'no blanks left');
    for (const b of left) t.diagnostic(`  ${b.job}: ${b.blank}`);
    // Each job still shows something, even before its blanks are filled.
    for (const e of shown(record).experience) assert.ok(e.highlights.length > 0, `${e.title} at ${e.org} would show no lines at all`);
});

test('a line is shown as written, unless it still has a [blank]', () => {
    assert.equal(lineFor('Built it.'), 'Built it.');
    assert.equal(lineFor('Built it for [N] teams.'), null);
});

test('each job is one part of the house in the Experience room, and only the current job is the roof', () => {
    const jobs = record.experience.filter(e => !e.draft);
    for (const e of jobs) assert.ok(e.part, `${e.title} at ${e.org} has no part of the house`);
    const parts = jobs.map(e => e.part);
    assert.equal(new Set(parts).size, parts.length, 'two jobs are the same part of the house');
    for (const e of jobs) assert.equal(e.part === 'roof', e.end === 'present', `${e.title} at ${e.org}: the roof is the job you're in now`);
});
