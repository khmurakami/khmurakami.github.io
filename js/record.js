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

/**
 * A long author list cut down so it still shows who led it and where you are: the first
 * three, you, and the last, with '…' for each gap. Short lists come back whole.
 */
export function shortList(names, keep = 6) {
    if (names.length <= keep) return [...names];
    const at = names.indexOf(ME), last = names.length - 1;
    const picks = [...new Set([0, 1, 2, at, last])].filter(i => i >= 0).sort((a, b) => a - b);
    const out = [];
    picks.forEach((i, k) => { if (k && i - picks[k - 1] > 1) out.push('…'); out.push(names[i]); });
    return out;
}

/** A `[blank]` still to be filled in, like "[N teams]". */
const BLANK = /\[[^\]]*\]/;

/** Every blank still to fill in, with where it is: [{ at: 'experience[0].highlights[1]', blank: '[N]' }]. */
export function blanks(record) {
    const found = [];
    record.experience.forEach((e, i) => e.highlights.forEach((h, j) => {
        for (const m of h.matchAll(new RegExp(BLANK, 'g'))) found.push({ at: `experience[${i}].highlights[${j}]`, job: `${e.title}, ${e.org}`, blank: m[0] });
    }));
    return found;
}

/** A line to show, or null while it still has a [blank] in it. */
export const lineFor = h => (BLANK.test(h) ? null : h);

/**
 * What can be shown publicly: no drafts anywhere, no project whose repo is still private,
 * and no line with a blank still in it. The record itself is left as it is.
 */
export function publicRecord(record) {
    const ready = list => list.filter(item => !item.draft);
    return {
        ...record,
        experience: ready(record.experience).map(e => ({ ...e, highlights: e.highlights.map(lineFor).filter(Boolean) })),
        education: ready(record.education),
        publications: ready(record.publications),
        patents: ready(record.patents),
        hackathons: ready(record.hackathons),
        projects: ready(record.projects).filter(p => p.public === true)
    };
}

export function shown(record) {
    const visible = publicRecord(record);
    return {
        ...visible,
        publications: visible.publications.map(p => ({ ...p, role: roleIn(p.authors) })),
        patents: visible.patents.map(p => ({ ...p, role: roleIn(p.inventors, { patent: true }) }))
    };
}

/**
 * The record itself, fetched once per page however many parts of it ask (`href` is relative to
 * the page). Each asker gets the same promise.
 */
const loading = new Map();
export function loadRecord(href = 'data/record.json') {
    const url = new URL(href, location.href).href;
    if (!loading.has(url)) loading.set(url, fetch(url).then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))));
    return loading.get(url);
}
