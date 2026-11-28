#!/usr/bin/env node
/*
 * Builds the resume from the record (data/record.json), so the resume and the site
 * never disagree. Contact details come from data/contact.local.json, which git ignores:
 * they go on the PDF you send, never into the public repo.
 *
 *   node scripts/resume.mjs          # renders/resume.html
 *   node scripts/resume.mjs --pdf    # and renders/resume.pdf (one headless Chrome run)
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, unlinkSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ME, shown } from '../js/record.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const month = m => (m === 'present' ? 'Present' : `${MONTHS[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`);
const bare = url => url.replace(/^https:\/\//, '').replace(/\/$/, '');

/**
 * A long author list, cut down so it still shows who led it and where you are:
 * the first three, you, and the last, with … for the gaps.
 */
export function authorLine(names, keep = 6) {
    const me = n => (n === ME ? `<b>${esc(n)}</b>` : esc(n));
    if (names.length <= keep) return names.map(me).join(', ');
    const at = names.indexOf(ME), last = names.length - 1;
    const picks = [...new Set([0, 1, 2, at, last])].filter(i => i >= 0).sort((a, b) => a - b);
    const out = [];
    picks.forEach((i, k) => { if (k && i - picks[k - 1] > 1) out.push('…'); out.push(me(names[i])); });
    return out.join(', ');
}

/** The resume as one HTML page, ready to print. */
export function resumeHTML(record, contact = {}) {
    const r = shown(record), p = r.profile;
    const links = [contact.email, contact.phone, p.links.site && bare(p.links.site), p.links.github && bare(p.links.github), p.links.scholar && 'Google Scholar'].filter(Boolean);
    // "MobileHCI '25 Adjunct" already says when; only add the year to a venue that doesn't.
    const when = (venue, year) => (/'\d\d\b/.test(venue) ? '' : `, ${year}`);
    const tag = t => ` <span class="tag">${t}</span>`;
    const section = (title, body) => body ? `<section><h2>${title}</h2>${body}</section>` : '';
    const jobs = r.experience.map(e => `
        <div class="item"><div class="row"><span><b>${esc(e.title)}</b>, ${esc(e.org)}</span><span class="when">${month(e.start)} – ${month(e.end)}</span></div>
        <ul>${e.highlights.map(h => `<li>${esc(h)}</li>`).join('')}</ul></div>`).join('');
    const papers = r.publications.map(x => `
        <li><a href="${esc(x.link)}">${esc(x.title)}</a>. ${authorLine(x.authors)}. <i>${esc(x.venue)}</i>${when(x.venue, x.year)}${(x.also || []).map(a => `; also <i>${esc(a.venue)}</i>${when(a.venue, a.year)}`).join('')}.${x.role === 'first author' ? tag('first author') : ''}</li>`).join('');
    const patents = r.patents.map(x => `
        <li><a href="${esc(x.link)}">${esc(x.title)}</a>. ${authorLine(x.inventors)}. ${esc(x.number)}, patent ${x.status}, filed ${x.filed.slice(0, 4)}.${x.role === 'first inventor' ? tag('first inventor') : ''}</li>`).join('');
    const projects = r.projects.map(x => `<li><b>${esc(x.name)}</b>: ${esc(x.line)} <a href="${esc(x.site || x.repo)}">${esc(bare(x.site || x.repo))}</a></li>`).join('');
    const skills = [['Languages', r.skills.languages], ['ML and AI', r.skills.ml], ['Data', r.skills.data], ['Cloud', r.skills.cloud], ['Tools', r.skills.tools]]
        .filter(([, v]) => v.length).map(([k, v]) => `<li><b>${k}:</b> ${v.map(esc).join(', ')}</li>`).join('');
    const school = r.education.map(e => `<div class="row"><span><b>${esc(e.school)}</b>, ${esc(e.degree)}</span><span class="when">${e.year}</span></div>`).join('');

    return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${esc(p.name)}: Resume</title>
<style>
  @page { size: letter; margin: 0.5in 0.6in; }
  * { box-sizing: border-box; }
  body { margin: 0; color: #1a1a1a; font: 9.6pt/1.38 "Helvetica Neue", Helvetica, Arial, sans-serif; max-width: 7.3in; margin-inline: auto; }
  header { text-align: center; margin-bottom: 8pt; }
  h1 { font-size: 19pt; font-weight: 600; letter-spacing: 0.01em; margin: 0; }
  .title { font-size: 10.5pt; color: #444; margin: 1pt 0 3pt; }
  .links { color: #444; font-size: 9pt; }
  .links span + span::before { content: "  ·  "; color: #aaa; }
  .summary { margin: 6pt 0 2pt; }
  h2 { font-size: 9pt; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #b3342b;
       border-bottom: 0.75pt solid #d9d9d9; padding-bottom: 2pt; margin: 11pt 0 5pt; }
  .item { margin-bottom: 6pt; break-inside: avoid; }
  .row { display: flex; justify-content: space-between; gap: 12pt; }
  .when { color: #555; white-space: nowrap; }
  ul { margin: 2pt 0 0; padding-left: 13pt; }
  li { margin: 1.5pt 0; }
  ol.refs { padding-left: 15pt; } ol.refs li { margin: 2.5pt 0; break-inside: avoid; }
  a { color: inherit; text-decoration: none; }
  .refs a { font-weight: 600; }
  .tag { font-size: 7.5pt; letter-spacing: 0.04em; text-transform: uppercase; color: #b3342b; border: 0.6pt solid #e2b3ae; border-radius: 2pt; padding: 0 2.5pt; white-space: nowrap; }
  .plain { list-style: none; padding-left: 0; }
</style></head>
<body>
<header>
  <h1>${esc(p.name)}</h1>
  <div class="title">${esc(p.title)} · ${esc(p.location)}</div>
  <div class="links">${links.map(l => `<span>${esc(l)}</span>`).join('')}</div>
  ${p.summary ? `<p class="summary">${esc(p.summary)}</p>` : ''}
</header>
${section('Experience', jobs)}
${section('Publications', papers && `<ol class="refs">${papers}</ol>`)}
${section('Patents', patents && `<ol class="refs">${patents}</ol>`)}
${section('Projects', projects && `<ul>${projects}</ul>`)}
${section('Skills', `<ul class="plain">${skills}</ul>`)}
${section('Education', school)}
</body></html>
`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const record = JSON.parse(readFileSync(join(root, 'data/record.json'), 'utf8'));
    const local = join(root, 'data/contact.local.json');
    const contact = existsSync(local) ? JSON.parse(readFileSync(local, 'utf8')) : {};
    if (!existsSync(local)) console.error('no data/contact.local.json: the resume has no email or phone');
    mkdirSync(join(root, 'renders'), { recursive: true });
    const html = join(root, 'renders/resume.html');
    writeFileSync(html, resumeHTML(record, contact));
    console.log(html);
    if (process.argv.includes('--pdf')) {
        const { findBrowser } = await import('./find-browser.mjs');
        const { launchBrowser, stopBrowser } = await import('./headless-profile.mjs');
        const pdf = join(root, 'renders/resume.pdf');
        if (existsSync(pdf)) unlinkSync(pdf);
        const child = launchBrowser(findBrowser(), ['--headless=new', '--no-sandbox', '--no-pdf-header-footer', `--print-to-pdf=${pdf}`, pathToFileURL(html).href]);
        child.stdout.resume(); child.stderr.resume();
        const timer = setTimeout(() => stopBrowser(child), 30000);
        await new Promise(done => child.on('close', done));
        clearTimeout(timer);
        if (!existsSync(pdf)) { console.error('PDF not made'); process.exit(1); }
        console.log(pdf);
    }
}
