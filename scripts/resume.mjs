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
import { resumeHead, resumeSections, authorLine, esc } from '../js/resume.js';

export { authorLine };

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** The resume as one HTML page, ready to print: the same words as the house's second sheet (js/resume.js). */
export function resumeHTML(record, contact = {}) {
    const p = resumeHead(record, contact), links = p.links;
    const sections = resumeSections(record).map(s => `<section><h2>${s.title}</h2>${s.html}</section>`).join('\n');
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
${sections}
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
