// The resume, written from the record (data/record.json): its heading and its sections as HTML.
// Plain functions on plain data, so the printed resume (scripts/resume.mjs) and the house's
// second sheet, the specification (js/playground/spec.js), are the same words and can never disagree.
// Contact details are only ever handed in by scripts/resume.mjs, from a file git ignores.

import { ME, shown, shortList } from './record.js?v=20261129-1150';

export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const month = m => (m === 'present' ? 'Present' : `${MONTHS[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`);
export const bare = url => url.replace(/^https:\/\//, '').replace(/\/$/, '');

/**
 * A long author list, cut down so it still shows who led it and where you are:
 * the first three, you, and the last, with … for the gaps.
 */
export const authorLine = (names, keep = 6) => shortList(names, keep).map(n => (n === ME ? `<b>${esc(n)}</b>` : esc(n))).join(', ');

/** Who it is: name, title and place, the lines under them (email and, if handed in, phone first), and the summary. */
export function resumeHead(record, contact = {}) {
    const p = shown(record).profile;
    const links = [contact.email || p.email, contact.phone, p.links.site && bare(p.links.site), p.links.github && bare(p.links.github), p.links.scholar && 'Google Scholar'].filter(Boolean);
    return { name: p.name, title: p.title, location: p.location, email: contact.email || p.email || '', links, summary: p.summary || '' };
}

/** The sections, in order, each { title, html }; an empty one is left out. */
export function resumeSections(record) {
    const r = shown(record);
    // "MobileHCI '25 Adjunct" already says when; only add the year to a venue that doesn't.
    const when = (venue, year) => (/'\d\d\b/.test(venue) ? '' : `, ${year}`);
    const tag = t => ` <span class="tag">${t}</span>`;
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
    return [
        { title: 'Experience', html: jobs },
        { title: 'Publications', html: papers && `<ol class="refs">${papers}</ol>` },
        { title: 'Patents', html: patents && `<ol class="refs">${patents}</ol>` },
        { title: 'Projects', html: projects && `<ul>${projects}</ul>` },
        { title: 'Skills', html: skills && `<ul class="plain">${skills}</ul>` },
        { title: 'Education', html: school }
    ].filter(s => s.html);
}

/**
 * The overview at a glance, for the house's second sheet: what each tile of its card counts,
 * worked out from the record so it never goes stale. `now` is a Date (today, unless a test says).
 */
export function overview(record, now = new Date()) {
    const r = shown(record), p = r.profile;
    // Papers, oldest first, as they stack: where the one I led sits in the pile.
    const papers = [...r.publications].sort((a, b) => a.year - b.year);
    const years = papers.map(x => x.year);
    const starts = r.experience.map(e => e.start).sort();
    const first = starts[0] || `${now.getFullYear()}-01`;
    const [fy, fm] = first.split('-').map(Number);
    const since = Math.floor((now.getFullYear() * 12 + now.getMonth() - (fy * 12 + fm - 1)) / 12);
    const current = r.experience.find(e => e.end === 'present') || r.experience[0];
    return {
        name: p.name,
        papers: { count: papers.length, from: Math.min(...years), to: Math.max(...years), led: papers.map((x, i) => (x.role === 'first author' ? i : -1)).filter(i => i >= 0) },
        years: { count: since, from: fy },
        roles: { count: r.experience.length },
        patents: { count: r.patents.length },
        facts: [
            ['role', p.title],
            p.field && ['field', p.field],
            current && ['at', current.org],
            ['based', `${p.location} · since ${fy}`]
        ].filter(Boolean),
        email: p.email || ''
    };
}
