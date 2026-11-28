// Reading the record (data/record.json): the one source of truth for the resume and the site.
// Plain functions on plain data, so the site and the tests share them.

export const ME = 'Kalani Murakami';

/** Your part in a paper or patent, from where you are in the list printed on it. */
export function roleIn(names, { patent = false } = {}) {
    const i = names.indexOf(ME);
    if (i < 0) return null;
    if (names.length === 1) return patent ? 'inventor' : 'author';
    if (i === 0) return patent ? 'first inventor' : 'first author';
    return patent ? 'co-inventor' : 'co-author';
}

/** A `[blank]` still to be filled in, like "[N teams]". */
const BLANK = /\[[^\]]*\]/;

/** Every blank still to fill in, with where it is: [{ at: 'experience[0].highlights[1]', blank: '[N]' }]. */
export function blanks(record) {
    const found = [];
    record.experience.forEach((e, i) => e.highlights.forEach((h, j) => {
        const line = typeof h === 'string' ? h : h.line;
        for (const m of line.matchAll(new RegExp(BLANK, 'g'))) found.push({ at: `experience[${i}].highlights[${j}]`, job: `${e.title}, ${e.org}`, blank: m[0] });
    }));
    return found;
}

/**
 * The line to show for a highlight: the full line once its blanks are filled, the
 * `now` version until then, or nothing.
 */
export function lineFor(h) {
    if (typeof h === 'string') return BLANK.test(h) ? null : h;
    return !BLANK.test(h.line) ? h.line : h.now && !BLANK.test(h.now) ? h.now : null;
}

/**
 * What can be shown publicly: no drafts anywhere, no project whose repo is still private,
 * and no line with a blank still in it. The record itself is left as it is.
 */
export function shown(record) {
    const ready = list => list.filter(item => !item.draft);
    return {
        ...record,
        experience: ready(record.experience).map(e => ({ ...e, highlights: e.highlights.map(lineFor).filter(Boolean) })),
        education: ready(record.education),
        publications: ready(record.publications).map(p => ({ ...p, role: roleIn(p.authors) })),
        patents: ready(record.patents).map(p => ({ ...p, role: roleIn(p.inventors, { patent: true }) })),
        hackathons: ready(record.hackathons),
        projects: ready(record.projects).filter(p => p.public)
    };
}
