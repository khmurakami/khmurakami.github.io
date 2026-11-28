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
 * What can be shown publicly: no drafts anywhere, and no project whose repo is still private.
 * The record itself is left as it is.
 */
export function shown(record) {
    const ready = list => list.filter(item => !item.draft);
    return {
        ...record,
        experience: ready(record.experience),
        education: ready(record.education),
        publications: ready(record.publications).map(p => ({ ...p, role: roleIn(p.authors) })),
        patents: ready(record.patents).map(p => ({ ...p, role: roleIn(p.inventors, { patent: true }) })),
        hackathons: ready(record.hackathons),
        projects: ready(record.projects).filter(p => p.public)
    };
}
