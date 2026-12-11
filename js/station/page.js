// The station: out of the house's front door, down the path to the line. The page plays the
// shots (shots.js) one after another, cut together as a film is, over the inked world
// (world.js, ink.js): out of the door and up over the roof, down onto the platform as the
// crossing rings, the train head on, sliding in, the doors parting. Aboard, the map of the
// line over the far door: choose a stop, ride the cab there, and the nameboard says where
// you are; through the open doors, the piece. The pieces are still to come (line.js).
// Home is a stop too: the train pulls out and the camera takes you back up the path to the
// front door, where the house opens your eyes. A click on Skip, or a key, goes to the end of a shot.
//
//   ?shot=crane&t=0    one frame of one shot, held (for posters and checks)
import { camera, draw, at2, P } from './ink.js?v=47a2b6c11d';
import { boardFace } from './world.js?v=ea72b09816';
import * as SHOTS from './shots.js?v=a98d72c332';
import { STOPS, stopById, besides } from './line.js?v=31c1f06711';
import { SOUND } from './sound.js?v=283d402d48';
import { mountDial } from '../sound-dial.js?v=c39c64620f';

// How loud the site is: the sound dial, under the small plan of the house in the corner.
mountDial();

const canvas = document.getElementById('film'), g = canvas.getContext('2d');
const say = document.getElementById('say'), skipButton = document.getElementById('skip'), boardButton = document.getElementById('board');
const mapPanel = document.getElementById('map'), piece = document.getElementById('piece');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const query = new URLSearchParams(location.search);

// ── Inks, from the page's own colours (light or dark) ──
let inks = {};
function readInks() {
    // Each colour as the page resolves it (light-dark() and all), by asking an element to wear it.
    const probe = document.createElement('i');
    probe.hidden = true; document.body.append(probe);
    const v = n => { probe.style.color = `var(${n})`; return getComputedStyle(probe).color; };
    inks = { paper: v('--paper'), ink: v('--ink'), soft: v('--soft'), faint: v('--faint'), accent: v('--accent'), glass: v('--glass'), wash: v('--wash-ink'), dark: v('--dark') };
    probe.remove();
}
const colour = name => inks[name] || name;

// ── The frame ──
let W = 0, H = 0, dpr = 1;
function fit() {
    dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
    if (shown) paint(shown.frame);
}

// ── Painting one frame ──
let shown = null;
function paint(f) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = colour('paper'); g.fillRect(0, 0, W, H);
    const cam = camera(f.cam.C, f.cam.T, f.cam.fov, W, H, f.cam.roll || 0), weight = Math.max(0.75, Math.min(W, H * 1.6) / 640);
    draw(g, f.scenes, cam, colour, { weight, far: f.cab ? 260 : 420 });
    over(f, cam, weight);
    shown = { frame: f, cam };
}

/** What's drawn over the world, in pencil and red: light, speed, sound, the lettering, the cab's windows. */
function over(f, cam, weight) {
    g.save();
    const pencil = (w = 1) => { g.strokeStyle = colour('soft'); g.lineWidth = w * weight; g.setLineDash([4 * weight, 3 * weight]); };
    // The headlamps' light, in pencil, along the rails toward you.
    if (f.lamps !== undefined) {
        pencil(0.9);
        for (const z of [-1, 1]) {
            const p = at2(cam, P(f.lamps, 1.55, z));
            if (!p) continue;
            const r = Math.max(20, 26 * weight * (cam.F / 900));
            for (const [dx, dy] of [[3.2, -0.5], [3.6, 0.35], [2.8, 1.2]]) { g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0] + dx * r * (z < 0 ? -0.6 : 1), p[1] + dy * r); g.stroke(); }
        }
    }
    // Speed: lines left behind, while the train is moving.
    if (f.speed > 0.15 && !f.cab) {
        pencil(0.9); g.globalAlpha = Math.min(1, f.speed * 1.5);
        for (let i = 0; i < 4; i++) { const y = H * (0.42 + i * 0.09); g.beginPath(); g.moveTo(W * 0.02 + i * 14, y); g.lineTo(W * (0.3 - i * 0.03), y); g.stroke(); }
        g.globalAlpha = 1;
    }
    g.setLineDash([]);
    // The crossing's bell, written in red beside its lamps.
    if (f.ringing) {
        const p = at2(cam, P(-85.4, 2.9, 2.6));
        if (p) { g.fillStyle = colour('accent'); g.font = `${Math.round(12 * weight)}px var(--mono), monospace`; g.fillText('カンカン · kan kan', p[0] + 14 * weight, p[1] - 10 * weight); }
    }
    if (f.board && current) letterBoard(cam, stopById(current));
    if (f.map) mapPlate(cam, f.map);
    if (f.cab) cabWindows(weight);
    g.restore();
}

/** The nameboard's face, lettered in perspective: the stop's name, its reading, the stops either side. */
function letterBoard(cam, stop) {
    const { tl, tr, bl } = boardFace(), a = at2(cam, tl), b = at2(cam, tr), c = at2(cam, bl);
    if (!a || !b || !c) return;
    const bw = 340, bh = 95;
    g.save();
    g.setTransform(dpr * (b[0] - a[0]) / bw, dpr * (b[1] - a[1]) / bw, dpr * (c[0] - a[0]) / bh, dpr * (c[1] - a[1]) / bh, dpr * a[0], dpr * a[1]);
    const mincho = '"Yu Mincho", "Hiragino Mincho ProN", serif', mono = getComputedStyle(document.documentElement).getPropertyValue('--mono');
    g.textAlign = 'center'; g.fillStyle = colour('soft'); g.font = `9px ${mono}`; g.fillText(stop.kana, 170, 18);
    g.fillStyle = colour('ink'); g.font = `30px ${mincho}`; g.fillText(stop.jp, 170, 50);
    g.font = `11px ${mono}`; g.fillText(stop.name.toUpperCase(), 170, 66);
    const [prev, next] = besides(stop.id);
    g.font = `9px ${mono}`;
    if (prev) { g.textAlign = 'left'; g.fillText(`← ${prev.n === '家' ? '家 HOME' : prev.n}`, 12, 88); }
    if (next) { g.textAlign = 'right'; g.fillText(`${next.n} →`, 328, 88); }
    g.restore();
}

/** The map over the far door, as it's seen down the car: the line, Home lit. */
function mapPlate(cam, { a, b }) {
    const p = at2(cam, a), q = at2(cam, b);
    if (!p || !q) return;
    g.strokeStyle = colour('ink'); g.lineWidth = Math.max(1.5, (q[0] - p[0]) / 90); g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.stroke();
    STOPS.forEach((s, i) => {
        const t = i / (STOPS.length - 1), x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t, r = Math.max(2, (q[0] - p[0]) / 50);
        g.beginPath(); g.arc(x, y, s.id === current ? r * 1.3 : r, 0, Math.PI * 2);
        g.fillStyle = colour(s.id === current ? 'accent' : 'paper'); g.fill();
        if (s.id !== current) { g.strokeStyle = colour(s.soon ? 'soft' : 'ink'); g.lineWidth = 1; g.stroke(); }
    });
}

/** Out through the cab's two front windows: the frame of the cab around them. */
function cabWindows(weight) {
    const m = Math.max(18, W * 0.04), top = H * 0.09, bottom = H * 0.8, split = W * 0.36;
    g.beginPath();
    g.rect(0, 0, W, H);
    g.rect(m, top, split - m - 5 * weight, bottom - top);
    g.rect(split + 5 * weight, top, W - m - split - 5 * weight, bottom - top);
    g.fillStyle = colour('paper'); g.fill('evenodd');
    g.strokeStyle = colour('ink'); g.lineWidth = 1.4 * weight; g.stroke();
    // the dashboard's edge, and the wiper resting on the glass
    g.beginPath(); g.moveTo(0, H * 0.86); g.lineTo(W, H * 0.86); g.lineWidth = weight; g.stroke();
    g.beginPath(); g.moveTo(split + 30 * weight, bottom - 6 * weight); g.lineTo(split + W * 0.2, bottom - H * 0.12); g.lineWidth = 2 * weight; g.stroke();
}

// ── Playing shots, one after another ──
let reel = null, raf = 0;
const CUES = { bell: () => SOUND.bell(true), rumble: () => SOUND.rumble(3.2), hiss: () => SOUND.hiss(), doors: () => SOUND.doors(true), shut: () => SOUND.doors(false), joint: () => SOUND.joint(), away: () => SOUND.rumble(3.4, true), quiet: () => SOUND.bell(false) };

/** Plays `shots` in turn, then calls `done`. Reduced motion shows each shot's last frame, a moment each. */
function play(shots, done = () => {}) {
    cancelAnimationFrame(raf);
    reel = { shots, i: -1, start: 0, fired: 0, done };
    skipButton.hidden = false;
    next();
}
function next() {
    const r = reel;
    r.i++;
    if (r.i >= r.shots.length) { end(); return; }
    const shot = r.shots[r.i];
    r.start = performance.now(); r.fired = 0;
    say.textContent = shot.say;
    if (shot.name !== 'line' && shot.name !== 'head-on' && shot.name !== 'slide-in') SOUND.bell(false);
    if (calm.matches) { paint(frameOf(shot, shot.dur)); setTimeout(() => reel === r && next(), 1400); return; }
    raf = requestAnimationFrame(tick);
}
/** A shot's frame at `t`; the crossing's bell is written beside it while you're looking down the line. */
function frameOf(shot, t) { const f = shot.at(t); f.ringing = shot.name === 'line'; return f; }
function tick(now) {
    const r = reel; if (!r) return;
    const shot = r.shots[r.i], t = (now - r.start) / 1000;
    const cues = shot.cues || [];
    while (r.fired < cues.length && cues[r.fired][0] <= t) { CUES[cues[r.fired][1]](); r.fired++; }
    paint(frameOf(shot, Math.min(t, shot.dur)));
    if (shot.name === 'ride') { const x = shown.frame.x; if (x !== undefined) { const j = Math.floor(x / 25); if (j !== r.joint) { if (r.joint !== undefined) SOUND.joint(); r.joint = j; } } }
    if (t >= shot.dur) next(); else raf = requestAnimationFrame(tick);
}
function end() {
    const r = reel; reel = null; cancelAnimationFrame(raf);
    skipButton.hidden = true;
    if (r) r.done();
}
/** Skip: straight to the end of what's playing, everything where it would be. */
function skip() {
    if (!reel) return;
    const last = reel.shots[reel.shots.length - 1];
    SOUND.bell(false);
    paint(frameOf(last, last.dur));
    end();
}
skipButton.addEventListener('click', skip);
addEventListener('keydown', e => { if (reel && (e.key === 'Escape' || e.key === ' ')) { e.preventDefault(); skip(); } });

// ── Where you are on the line, and what you can do there ──
let current = 'home';
const hideAll = () => { boardButton.hidden = true; mapPanel.hidden = true; piece.hidden = true; };

/** At the platform, the doors open: a button in the doorway to step aboard. */
function atDoors() {
    hideAll();
    const c = shown && shown.frame.door, p = c !== undefined && at2(shown.cam, P(c, 2.3, 1.46));
    if (p) { boardButton.style.left = `${Math.min(W - 90, Math.max(90, p[0]))}px`; boardButton.style.top = `${Math.min(H - 80, Math.max(80, p[1]))}px`; }
    boardButton.hidden = false;
    say.textContent = 'The doors are open. Step aboard.';
    boardButton.focus({ preventScroll: true });
}
function board() { hideAll(); play([SHOTS.inside], showMap); }
boardButton.addEventListener('click', board);

/** The map of the line, close: choose a stop. */
function showMap() {
    hideAll();
    const list = mapPanel.querySelector('ol');
    list.replaceChildren(...STOPS.map(s => {
        const li = document.createElement('li'), b = document.createElement('button');
        b.type = 'button'; b.className = 'stop' + (s.id === current ? ' here' : '') + (s.soon ? ' soon' : '');
        b.innerHTML = `<i aria-hidden="true"></i><b></b><span></span><small></small>`;
        b.querySelector('b').textContent = s.n;
        b.querySelector('span').textContent = s.id === 'home' ? 'Home' : 'Piece';
        b.querySelector('small').textContent = s.id === current ? 'you are here' : s.soon ? 'to come' : 'the house';
        b.setAttribute('aria-label', `${s.name}${s.soon ? ', to come' : ''}${s.id === current ? ', you are here' : ''}`);
        if (s.id === current) b.setAttribute('aria-current', 'location');
        b.addEventListener('click', () => go(s.id));
        li.append(b); return li;
    }));
    mapPanel.querySelector('.next').textContent = 'Choose a stop';
    mapPanel.hidden = false;
    say.textContent = 'The map of the line. Choose a stop: the pieces still to come are drawn and numbered.';
    (list.querySelector('.stop:not(.here)') || list.querySelector('.stop')).focus({ preventScroll: true });
}

/** Off to a stop: the train mark runs along the map, then the cab, then the stop. */
function go(id) {
    if (id === current) return;
    const from = STOPS.findIndex(s => s.id === current), to = STOPS.findIndex(s => s.id === id);
    mapPanel.querySelector('.next').textContent = `Next · ${stopById(id).name}`;
    mapPanel.style.setProperty('--from', from); mapPanel.style.setProperty('--to', to);
    mapPanel.classList.add('going');
    setTimeout(() => {
        mapPanel.classList.remove('going');
        current = id; hideAll();
        play([SHOTS.ride(Math.abs(to - from) > 1), SHOTS.stop], atStop);
    }, calm.matches ? 200 : 1300);
}

/** At a stop: the nameboard, and through the doors, the piece; or, at Home, the way up the path. */
function atStop() {
    const s = stopById(current);
    piece.querySelector('h2').textContent = `${s.jp} · ${s.name}`;
    piece.querySelector('.what').textContent = s.soon ? 'The piece for this stop is to come. Its place is kept: when it is made, the doors will open on it.' : s.line;
    piece.classList.toggle('soon', !!s.soon);
    piece.querySelector('.home').textContent = s.id === 'home' ? 'Walk home ↑' : 'Home ←';
    piece.hidden = false;
    say.textContent = `${s.name}. ${s.soon ? 'The piece is to come.' : ''}`;
    piece.querySelector('.home').focus({ preventScroll: true });
}
piece.querySelector('.again').addEventListener('click', board);
piece.querySelector('.home').addEventListener('click', () => (current === 'home' ? walkHome() : go('home')));

/** Home again: every shot the other way, up the path to the front door; the house opens your eyes there. */
let homeward = false;
function walkHome() {
    hideAll(); homeward = true;
    play([SHOTS.home], () => window.Wayfinding.leave());
}
// The corner's Back to the house: up off the site to the front door first, unless you're already there.
if (window.Wayfinding) window.Wayfinding.beforeLeave = () => {
    if (homeward) return 0;
    homeward = true; hideAll(); SOUND.stop();
    if (calm.matches) return 0;
    play([SHOTS.back]);
    return SHOTS.back.dur * 1000;
};

// ── Start ──
readInks(); fit();
addEventListener('resize', fit);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { readInks(); if (shown) paint(shown.frame); });
const byName = Object.fromEntries(Object.values(SHOTS).filter(s => s && s.at).map(s => [s.name, s]));
// The picture the house's front door shows as it slides open (works/station/poster*.png): the doorstep, alone.
if (query.has('poster')) document.documentElement.classList.add('poster');
if (query.has('shot')) {
    // One frame, held: for posters and checks.
    const shot = query.get('shot') === 'ride' ? SHOTS.ride() : byName[query.get('shot')] || SHOTS.crane;
    if (query.has('stop')) current = query.get('stop');
    paint(frameOf(shot, Math.min(shot.dur, Number(query.get('t')) || 0)));
    say.textContent = shot.say;
    if (query.has('ui')) ({ doors: atDoors, aboard: showMap, stop: atStop })[shot.name]?.();
    document.documentElement.dataset.ready = '1';
} else {
    paint(frameOf(SHOTS.crane, 0));   // the doorstep, as the house's door showed it, while the eyes open
    const begin = () => play(SHOTS.ARRIVE, atDoors);
    if (window.Wayfinding) window.Wayfinding.open().then(begin); else begin();
}
window.Station = { play: name => play([byName[name]]), skip, get current() { return current; }, get playing() { return reel && reel.shots[reel.i]?.name; } };
