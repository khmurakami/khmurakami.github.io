// Sheet 02 of the set: the overview. Who lives in this house, at a glance, as one card lying on
// the sheet, cut into tiles. Each tile is a material from the house's world, and each one counts
// something from the record (js/resume.js, overview()), so it never goes stale:
//   papers   sheets dropping onto a stack, on indigo-dyed cloth; the one I led edged in vermilion
//   years    hinoki end grain, one ring laid down for each year since my first job
//   roles    lacquer steps, one for each job, the one I'm in now in red
//   patent   its figure, drawn line by line as a patent drawing is
// beside the seal stamped on washi, a profile typed out a fact at a time, the rooms, and where to write.
//
// It lies under the plan. "Sheet 02" in the title block turns the plan aside: the sheet lifts off
// the table and slides away to the left, and the card is there underneath, and plays. "Sheet 01"
// slides the plan back over it; so does the browser's Back, and a room on the card turns the plan
// back and walks you to that room. A link to #overview opens straight onto it. Printing prints the
// resume, plainly, with the same words as the PDF (never a phone number: that's only on the PDF).
import { resumeHead, resumeSections, overview, esc } from '../resume.js?v=20261129-2233';

const body = document.body, plan = document.getElementById('sheet-1'), under = document.getElementById('sheet-2');
const spec = document.getElementById('specification'), card = document.getElementById('ov');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const TURN = 800;   // ms for a sheet to slide aside or back, as in css/playground.css
let on = 1, timer = 0, O = null, turns = 0;

// ── Little tools ─────────────────────────────────────────────────────────
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const out = k => 1 - Math.pow(1 - clamp(k), 3);
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const DPR = () => Math.min(devicePixelRatio || 1, 2);
const tile = name => card.querySelector(`canvas[data-tile="${name}"]`);
const num = name => card.querySelector(`[data-n="${name}"]`);
function surface(c) {
    const r = c.getBoundingClientRect(), d = DPR();
    if (c.width !== Math.round(r.width * d) || c.height !== Math.round(r.height * d)) { c.width = Math.round(r.width * d); c.height = Math.round(r.height * d); }
    const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0);
    return { g, w: r.width, h: r.height };
}

// ── The tiles ────────────────────────────────────────────────────────────
function washi() {
    const { g, w, h } = surface(tile('washi'));
    g.fillStyle = '#f2ecdf'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) {
        const x = hash(i) * w, y = hash(i + 99) * h, a = hash(i + 7) * Math.PI, l = 4 + hash(i + 3) * 14;
        g.strokeStyle = `rgba(150, 125, 85, ${0.1 + hash(i + 5) * 0.18})`; g.lineWidth = 0.6;
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 2, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
}
function sheets(t) {
    const { g, w, h } = surface(tile('sheets')), n = O.papers.count;
    g.clearRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255, 255, 255, 0.04)'; g.lineWidth = 1;            // the cloth's weave
    for (let y = 3; y < h; y += 4) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    const th = Math.min(7, (h - 70) / n - 2), base = h - 16, sw = w * 0.62, x0 = w * 0.3;
    let landed = 0;
    for (let i = 0; i < n; i++) {
        const k = clamp((t - 0.9 - i * 0.22) / 0.42);
        if (k <= 0) continue;
        const rest = base - (i + 1) * (th + 2), y = -20 + (rest + 20) * out(k);
        const skew = (hash(i * 3) - 0.5) * 6 * (1 - out(k)) + (hash(i * 5) - 0.5) * 3, dx = (hash(i * 11) - 0.5) * 8;
        g.save(); g.translate(x0 + dx + sw / 2, y + th / 2); g.rotate(skew * Math.PI / 180);
        g.fillStyle = '#f4f0e6'; g.fillRect(-sw / 2, -th / 2, sw, th);
        g.fillStyle = 'rgba(31, 51, 96, 0.25)'; g.fillRect(-sw / 2, th / 2 - 1.5, sw, 1.5);
        if (O.papers.led.includes(i)) { g.fillStyle = '#c63a1f'; g.fillRect(-sw / 2, -th / 2, 4, th); }
        g.restore();
        if (k >= 1) landed++;
    }
    num('papers').textContent = landed;
}
function rings(t) {
    const { g, w, h } = surface(tile('rings')), n = O.years.count;
    g.clearRect(0, 0, w, h);
    const cx = w * 0.78, cy = h * 1.02, step = Math.min(13, (Math.hypot(w, h) * 0.95 - 14) / Math.max(1, n)), grown = clamp((t - 1.0) / 2.2) * n, full = Math.floor(grown);
    for (let i = 0; i <= Math.min(n - 1, full); i++) {
        const k = i < full ? 1 : out(grown - full), r = (14 + i * step) * (0.25 + 0.75 * k);
        g.beginPath();
        for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.08) { const rr = r + Math.sin(a * 3 + i) * 1.6 + Math.sin(a * 7 + i * 2) * 0.8; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.92); }
        g.strokeStyle = `rgba(140, 92, 40, ${0.35 + 0.3 * k})`; g.lineWidth = i === n - 1 ? 2.4 : 1.3; g.stroke();
    }
    // This year's ring, still growing: a touch of red.
    if (full >= n && n) { g.beginPath(); g.arc(cx, cy, 14 + (n - 1) * step + 3, Math.PI * 1.05, Math.PI * 1.5); g.strokeStyle = 'rgba(198, 58, 31, 0.7)'; g.lineWidth = 1.5; g.stroke(); }
    num('years').textContent = Math.min(n, full);
}
function steps(t) {
    const { g, w, h } = surface(tile('steps')), n = O.roles.count;
    g.clearRect(0, 0, w, h);
    const sw = (w * 0.68) / Math.max(1, n), sh = (h * 0.52) / Math.max(1, n), x0 = w * 0.18, base = h - 12;
    let up = 0;
    for (let i = 0; i < n; i++) {
        const k = out((t - 1.3 - i * 0.35) / 0.4);
        if (k <= 0) continue;
        const hh = sh * (i + 1) * k, x = x0 + i * sw;
        g.fillStyle = i === n - 1 ? '#c63a1f' : '#3a2c26'; g.fillRect(x, base - hh, sw - 2, hh);
        g.strokeStyle = '#d6b35a'; g.lineWidth = 1; g.strokeRect(x + 0.5, base - hh + 0.5, sw - 3, hh - 1);
        if (k >= 1) up++;
    }
    num('roles').textContent = up;
}
const FIG = [[[0.3, 0.55], [0.82, 0.55]], [[0.82, 0.55], [0.82, 0.86]], [[0.82, 0.86], [0.3, 0.86]], [[0.3, 0.86], [0.3, 0.55]],
    [[0.3, 0.55], [0.42, 0.44]], [[0.82, 0.55], [0.92, 0.44]], [[0.42, 0.44], [0.92, 0.44]], [[0.92, 0.44], [0.92, 0.74]], [[0.92, 0.74], [0.82, 0.86]],
    [[0.46, 0.66], [0.66, 0.66]], [[0.46, 0.74], [0.6, 0.74]], [[0.66, 0.7], [0.97, 0.3]]];
function fig(t) {
    const { g, w, h } = surface(tile('fig'));
    g.clearRect(0, 0, w, h);
    const k = clamp((t - 1.6) / 1.6), n = FIG.length * k;
    g.strokeStyle = '#151412'; g.lineWidth = 1.1; g.lineCap = 'round';
    FIG.forEach(([a, b], i) => {
        const p = clamp(n - i); if (p <= 0) return;
        g.beginPath(); g.moveTo(a[0] * w, a[1] * h); g.lineTo((a[0] + (b[0] - a[0]) * p) * w, (a[1] + (b[1] - a[1]) * p) * h); g.stroke();
    });
    if (k > 0.75) {
        g.save(); g.beginPath(); g.rect(0.3 * w, 0.55 * h, 0.52 * w, 0.31 * h); g.clip();
        g.globalAlpha = (k - 0.75) / 0.25; g.lineWidth = 0.6;
        for (let x = -h; x < w; x += 6) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h, 0); g.stroke(); }
        g.restore();
        g.font = '500 9px ui-monospace, Menlo, Consolas, monospace'; g.fillStyle = '#151412';
        g.fillText('10', 0.97 * w - 14, 0.3 * h - 4); g.fillText('FIG. 1', 0.3 * w, 0.96 * h);
    }
    num('patents').textContent = k >= 1 ? O.patents.count : 0;
}

// The profile, typed out a fact at a time; it pages on by itself, or with its arrows.
const factLabel = card.querySelector('[data-l="fact"]'), factValue = card.querySelector('.ov-value'), pageLabel = card.querySelector('[data-l="page"]');
let fi = 0, typed = 0, lastType = 0, held = 0;
function profile(now, t) {
    const [label, value] = O.facts[fi];
    pageLabel.textContent = `${fi + 1} / ${O.facts.length}`; factLabel.textContent = label;
    if (calm.matches) typed = value.length;
    else if (now - lastType > 34 && typed < value.length && t > 0.6) { typed++; lastType = now; held = now; }
    factValue.innerHTML = `${esc(value.slice(0, typed))}<span class="ov-caret"></span>`;
    if (!calm.matches && typed >= value.length && now - held > 2600 && t > 4.5) page(1);
}
function page(d) { fi = (fi + d + O.facts.length) % O.facts.length; typed = 0; held = performance.now(); }
card.querySelectorAll('[data-page]').forEach(b => b.addEventListener('click', () => page(Number(b.dataset.page))));

// ── Playing it: from the moment the sheet is turned to, and only while it's up ──
let t0 = 0, raf = 0, stampTimer = 0;
const stamp = card.querySelector('.ov-stamp');
function play() {
    if (!O) return;
    t0 = performance.now(); fi = 0; typed = 0;
    stamp.classList.remove('on', 'done'); void stamp.offsetWidth;
    clearTimeout(stampTimer);
    if (calm.matches) stamp.classList.add('done'); else stampTimer = setTimeout(() => stamp.classList.add('on'), 380);
    cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
}
function frame(now) {
    if (on !== 2) { raf = 0; return; }
    const t = calm.matches ? 99 : (now - t0) / 1000;
    sheets(t); rings(t); steps(t); fig(t); profile(now, t);
    raf = requestAnimationFrame(frame);
}
under.querySelector('.replay').addEventListener('click', play);

// The card tilts toward the pointer a little, as a card on a table would.
spec.addEventListener('pointermove', e => {
    if (calm.matches || e.pointerType !== 'mouse') return;
    const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    card.style.transform = `rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 6).toFixed(2)}deg)`;
});
spec.addEventListener('pointerleave', () => { card.style.transform = ''; });

// ── Reading the record: the card's counts, and the resume behind it for printing ──
fetch(new URL('data/record.json', location.href)).then(r => (r.ok ? r.json() : Promise.reject(r.status))).then(record => {
    O = overview(record);
    washi();
    const yearsLabel = card.querySelector('[data-l="years"]'), papersLabel = card.querySelector('[data-l="papers"]');
    yearsLabel.textContent = `years · since ${O.years.from}`;
    papersLabel.textContent = `papers · ${O.papers.from}–${String(O.papers.to).slice(2)}`;
    if (O.email) { const w = card.querySelector('.ov-write'); w.href = `mailto:${O.email}`; w.querySelector('b').textContent = O.email; }
    // The resume, for printing.
    const p = resumeHead(record), L = record.profile.links, print = spec.querySelector('.spec-print');
    print.querySelector('.spec-name').textContent = p.name;
    print.querySelector('.spec-title').textContent = `${p.title} · ${p.location}`;
    print.querySelector('.spec-summary').textContent = p.summary;
    const link = (href, text) => Object.assign(document.createElement('a'), { href, textContent: text });
    print.querySelector('.spec-links').replaceChildren(...[p.email && link(`mailto:${p.email}`, p.email), L.github && link(L.github, 'GitHub'),
        L.scholar && link(L.scholar, 'Google Scholar'), L.orcid && link(L.orcid, 'ORCID')].filter(Boolean));
    print.querySelector('.spec-body').innerHTML = resumeSections(record).map(s => `<section><h3>${esc(s.title)}</h3>${s.html}</section>`).join('');
    if (on === 2) play();
}).catch(() => { card.setAttribute('aria-busy', 'false'); });

// ── Turning the sheets ──────────────────────────────────────────────────
/** Shows sheet `to` (1, the plan; 2, the overview): the plan slides aside, or back over. */
function turn(to, { instant = false, then } = {}) {
    if (to === on) { if (then) then(); return; }
    on = to;
    clearTimeout(timer);
    const mine = ++turns;
    const quick = instant || calm.matches;
    if (to === 2) {
        under.hidden = false;
        body.dataset.sheet = '2';
        plan.inert = true;
        plan.classList.toggle('quick', quick);
        plan.classList.add('aside');
        // It plays as the plan clears it, and once the plan is off the table it's put away.
        play();
        timer = setTimeout(() => { plan.style.visibility = 'hidden'; spec.focus({ preventScroll: true }); }, quick ? 0 : TURN);
    } else {
        plan.style.visibility = '';
        plan.classList.toggle('quick', quick);
        requestAnimationFrame(() => requestAnimationFrame(() => { if (mine === turns) plan.classList.remove('aside'); }));
        timer = setTimeout(() => {
            under.hidden = true;
            body.dataset.sheet = '1';
            plan.inert = false;
            document.getElementById('plan').focus({ preventScroll: true });
            if (then) then();
        }, quick ? 30 : TURN + 40);
    }
}

const want = () => (location.hash === '#overview' || location.hash === '#specification' ? 2 : 1);
/** Back to the plan: by going back, if turning here was a step forward, so Back and this agree. */
function toPlan(then) {
    if (history.state && history.state.sheet === 2) { pending = then; history.back(); }
    else { history.replaceState(null, '', location.pathname + location.search); turn(1, { then }); }
}
let pending = null;
for (const a of document.querySelectorAll('a.turn')) a.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    if (Number(a.dataset.to) === 2) { history.pushState({ sheet: 2 }, '', '#overview'); turn(2); }
    else toPlan();
});
addEventListener('popstate', () => { const then = pending; pending = null; turn(want(), { then }); });
addEventListener('hashchange', () => turn(want()));
addEventListener('keydown', e => { if (on === 2 && e.key === 'Escape') toPlan(); });
under.querySelector('button.print').addEventListener('click', () => print());

// A room on the card: the plan slides back over, and the house takes you to that room.
card.querySelectorAll('.ov-index a').forEach(a => a.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button || !window.Playground) return;
    e.preventDefault();
    toPlan(() => window.Playground.visit(a.dataset.room));
}));

// On a tall screen the title block runs along the bottom; the card stops above it.
const tb = under.querySelector('.titleblock');
new ResizeObserver(() => under.style.setProperty('--tb-h', `${tb.offsetHeight}px`)).observe(tb);
addEventListener('resize', () => { if (O) washi(); });

body.dataset.sheet = '1';
if (want() === 2) turn(2, { instant: true });
