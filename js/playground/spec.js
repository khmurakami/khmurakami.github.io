// Sheet 02 of the set: the specification. A drawing set's second document is its spec; this
// house's is my resume, written from the record (js/resume.js) with the same words as the PDF,
// and never an email or phone number (those only go on the PDF I send).
//
// It lies under the plan. "Sheet 02" in the title block turns the plan aside: the sheet lifts
// off the table and slides away to the left, and the specification is there underneath.
// "Sheet 01" slides the plan back over it. The browser's Back does the same, and a link to
// #specification opens straight onto it. Printing prints the specification alone, plainly.
import { resumeHead, resumeSections, esc } from '../resume.js?v=20261129-0127';

const body = document.body, plan = document.getElementById('sheet-1'), under = document.getElementById('sheet-2');
const spec = document.getElementById('specification'), contents = under.querySelector('.tb-contents ol');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const TURN = 800;   // ms for a sheet to slide aside or back, as in css/playground.css
let on = 1, timer = 0;

// ── Writing the specification ───────────────────────────────────────────
fetch(new URL('data/record.json', location.href)).then(r => (r.ok ? r.json() : Promise.reject(r.status))).then(record => {
    const p = resumeHead(record);
    spec.querySelector('.spec-name').textContent = p.name;
    spec.querySelector('.spec-title').textContent = `${p.title} · ${p.location}`;
    spec.querySelector('.spec-summary').textContent = p.summary;
    const L = record.profile.links, link = (href, text) => Object.assign(document.createElement('a'), { href, textContent: text });
    spec.querySelector('.spec-links').replaceChildren(...[p.email && link(`mailto:${p.email}`, p.email), L.github && link(L.github, 'GitHub'),
        L.scholar && link(L.scholar, 'Google Scholar'), L.orcid && link(L.orcid, 'ORCID')].filter(Boolean));
    // Each section numbered, as a specification's are: 01 Experience, 02 Publications…
    const sections = resumeSections(record), num = i => String(i + 1).padStart(2, '0'), id = s => `spec-${s.title.toLowerCase().replace(/\W+/g, '-')}`;
    spec.querySelector('.spec-body').innerHTML = sections.map((s, i) =>
        `<section id="${id(s)}"><h3><span class="mono num">${num(i)}</span> ${esc(s.title)}</h3>${s.html}</section>`).join('');
    contents.replaceChildren(...sections.map((s, i) => {
        const li = document.createElement('li'), a = document.createElement('a');
        a.href = `#${id(s)}`;
        a.innerHTML = `<span class="mono">${num(i)}</span> ${esc(s.title)}`;
        a.addEventListener('click', e => { e.preventDefault(); spec.querySelector(`#${id(s)}`).scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'start' }); });
        li.append(a);
        return li;
    }));
}).catch(() => { spec.querySelector('.spec-body').textContent = 'The specification could not be read.'; });

// ── Turning the sheets ──────────────────────────────────────────────────
/** Shows sheet `to` (1, the plan; 2, the specification): the plan slides aside or back over. */
function turn(to, { instant = false } = {}) {
    if (to === on) return;
    on = to;
    clearTimeout(timer);
    const quick = instant || calm.matches;
    if (to === 2) {
        under.hidden = false;
        body.dataset.sheet = '2';
        plan.inert = true;
        plan.classList.toggle('quick', quick);
        plan.classList.add('aside');
        // Once it's off the table, it's put away: nothing of it to tab to or draw.
        timer = setTimeout(() => { plan.style.visibility = 'hidden'; spec.focus({ preventScroll: true }); }, quick ? 0 : TURN);
    } else {
        plan.style.visibility = '';
        plan.classList.toggle('quick', quick);
        // A frame to be seen where it was, then back over the specification.
        requestAnimationFrame(() => requestAnimationFrame(() => plan.classList.remove('aside')));
        timer = setTimeout(() => {
            under.hidden = true;
            body.dataset.sheet = '1';
            plan.inert = false;
            document.getElementById('plan').focus({ preventScroll: true });
        }, quick ? 30 : TURN + 40);
    }
}

const want = () => (location.hash === '#specification' ? 2 : 1);
for (const a of document.querySelectorAll('a.turn')) a.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    const to = Number(a.dataset.to);
    if (to === 2) { history.pushState({ sheet: 2 }, '', '#specification'); turn(2); }
    else if (history.state && history.state.sheet === 2) history.back();     // turning back is going back
    else { history.replaceState(null, '', location.pathname + location.search); turn(1); }
});
addEventListener('popstate', () => turn(want()));
addEventListener('hashchange', () => turn(want()));
addEventListener('keydown', e => { if (on === 2 && e.key === 'Escape') under.querySelector('a.turn').click(); });
under.querySelector('button.print').addEventListener('click', () => print());

// On a tall screen the title block runs along the bottom; the specification stops above it.
const tb = under.querySelector('.titleblock');
new ResizeObserver(() => under.style.setProperty('--tb-h', `${tb.offsetHeight}px`)).observe(tb);

body.dataset.sheet = '1';
if (want() === 2) turn(2, { instant: true });
