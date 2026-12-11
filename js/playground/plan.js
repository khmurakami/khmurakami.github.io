// The playground: the plan of a house where each room is a work.
//
// Three places, and you always know which one you're in:
//   the house   the whole plan. Hover a room and it pops up off the paper,
//               like a pop-up book, while everything else stays still.
//   a room      chosen with a click: the camera glides to it, its walls stand,
//               and a panel says what it is, with Step in and Back.
//   inside      Step in: the door slides, the camera goes through the doorway,
//               and the work develops inside the room's outline before it fills
//               the screen. Coming back out plays the same path in reverse.
//               The plum tree in the garden has no door: you sit on the veranda's
//               edge, its petals drift to you, and the drawing goes to bare paper.
//               A place on the veranda has no door either: you walk out onto the
//               boards, the garden between the posts comes into colour, and you sit.
// The camera only moves when the visitor asks; every move can be undone the same way.
import { HOUSE, gardenWorks, verandaWorks, gateWorks } from './house.js?v=14460c6a01';
import { buildDrawing, plumBranches } from './geometry.js?v=83a040303f';
import { Camera, Spring, Glide } from './camera.js?v=61b0026945';
import { drawPlan, drawSun, drawCompass, drawDial, drawShishi, SHISHI, drawStanding, drawTree, drawCrosshair, drawHot, drawFocus, drawSteps, KEYWALK, drawRoute, drawDoorway, drawPetals, drawDrift, DRIFT, drawRipple, RECENTRE, sunNow } from './draw.js?v=085521fcce';
import { palette, font } from './style.js?v=f41f4be3a1';
import { drawLabels } from './labels.js?v=a08c881dc3';
import { extentOf, layOut, isTall, zoneGrid, zoneLabels, zoneName } from './sheet.js?v=0bed2d30a1';
import { posesFor } from './poses.js?v=77f5aab9c4';
import { storiesFor } from './story.js?v=1430acb39f';
import { handsOn } from './input.js?v=3a820bcb68';
import { brushwork, drawBrush, BRUSH } from './brush.js?v=4b8e1a3007';
import { drawPopup, risesOf } from './popups.js?v=24fa24548d';
import { writeTitle, TITLE } from './title.js?v=9545fa7fd1';
import { cueList, cue, door, tap, play as foley } from './foley.js?v=69e2fa1a5c';
import { soundLevel, setSoundLevel, toggleSound as toggleLevel, onSoundLevel } from '../sound-level.js?v=9249fddfb8';
import { startAmbience } from './ambience.js?v=04ccc764f6';
import { WORKS } from './works.js?v=628670fb8e';
import { blossoms as bloomsOf, itemsOf } from '../plum.js?v=be462d8a49';
import { loadRecord } from '../record.js?v=0c10b60b89';

// How long things take, in one place. Slow enough to follow, never sluggish.
const MOTION = { glide: 1200, foldAfter: 450, foldEach: 160, unfoldEach: 110, backAfter: 520, door: 600, through: 1700, develop: 900, fill: 800, popDwell: 110 };

const canvas = document.getElementById('plan'), g = canvas.getContext('2d');
// The drawing's words, set once while nothing is drawn yet, so the first time they appear (the
// Japanese ones from a font of their own) a phone doesn't stall over finding their glyphs.
for (const big of [true, false]) { g.font = font(big, 12); g.measureText('Engawa 縁側 梅 畳 m² · 村上'); }
const panel = document.getElementById('room-panel'), here = document.getElementById('here');
const query = new URLSearchParams(location.search);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const art = buildDrawing();
const cam = new Camera();
const work = id => WORKS.find(w => w.id === id);
// The places you can go: the rooms, the places on the veranda, and the works that grow in the garden (chosen by the box around their crown).
// And out of the front door, the station down the path (`gate`).
const places = [...HOUSE.rooms, ...verandaWorks().map(s => ({ ...s, spot: true })), ...gateWorks().map(s => ({ ...s, gate: true })),
    ...gardenWorks().map(g => ({ ...g, x: g.x - g.r, y: g.y - g.r, w: g.r * 2, h: g.r * 2, tree: { x: g.x, y: g.y, r: g.r } }))];
const rooms = places.map(r => ({ ...r, n: r.rev.charCodeAt(0) - 64, open: new Spring(0, 40, 12), hinge: [0, 1, 2, 3].map(() => new Spring(0, 70, 10)) }));
const roomById = id => rooms.find(r => r.id === id);
/**
 * Where things stand, shared by the plan's parts (poses.js, story.js, input.js): which place
 * you're in (house, room, inside, leaving) and which room, the room under the pointer and the
 * one popped up, the story being played, the view of the plan, the pointer, and when the
 * drawing began to draw itself in.
 */
const state = {
    place: 'house', active: null, hot: null, popped: null, story: null, labelTargets: [],
    view: { x: 5, y: 3.4, zoom: 1 }, home: { x: 0, y: 0, zoom: 1 }, middle: { cx: 0.5, cy: 0.5 },
    ptr: null, snap: null, drag: null, treeAt: null, petalsAt: 0, T0: 0, drift: null, spunAt: null, walk: null, bumpAt: null, dial: null, dialFocus: false, shishiAt: null
};
let col = palette();
const hotK = new Spring(0, 160, 22), dim = new Spring(0, 50, 14);
// The sound dial's needle: it swings to how loud the house is, a little past and back, as a meter's does.
const soundK = new Spring(soundLevel(), 90, 9);
let raf = 0, last = 0, sun = sunNow();
let drawnBefore = false;
try { drawnBefore = !!localStorage.getItem('plan-drawn'); localStorage.setItem('plan-drawn', '1'); } catch { /* fine */ }
// The first visit plays everything in full (desk.js reads this too).
if (!drawnBefore) document.documentElement.classList.add('first-visit');
// The first time, the name is painted and becomes the house before the rest draws in (brush.js);
// the rest of the drawing waits for it, starting as the walls take over.
const brush = !drawnBefore && !calm.matches && !query.has('at') && !query.has('from') ? brushwork(art, innerHeight > innerWidth * 1.1) : null;
const LATER = brush ? brush.end - 0.9 : 0;
// How long the drawing takes to come in, on its own clock (after the brushwork): the last key is lit by then.
const ENTRANCE = 3.2;
// The entrance's sounds, heard once the visitor has clicked or tapped (foley.js).
const CUES = cueList(art, brush, BRUSH, TITLE, LATER);
// The house draws itself in on the first visit; after that it's simply there.
state.T0 = performance.now() + (drawnBefore ? -99000 : 250);

// ── Fitting the drawing to the screen (sheet.js) ────────────────────────
const EXTENT = extentOf(art, [HOUSE.compass, HOUSE.dial]);
const book = matchMedia('(horizontal-viewport-segments: 2)'), tabletop = matchMedia('(vertical-viewport-segments: 2)');
const tall = () => tabletop.matches || (!book.matches && isTall(innerWidth, innerHeight));
// Where the camera stands for each place, and the way to each door (poses.js).
const poses = posesFor({ cam, rooms, state, calm, tall });
const { housePose, roomPose, doorOf, routeOf, now } = poses;
// Where the drawing's middle sits on the screen, as shares across and down.

/** Where the sheet's inner border line is, in px from the screen's edge (its margin and zone strip, from playground.css). */
function inset() {
    const css = getComputedStyle(document.documentElement), px = n => parseFloat(css.getPropertyValue(n)) || 0;
    return px('--edge') + px('--strip');
}
function fit() {
    const dpr = Math.min(devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    cam.base = tall() ? -Math.PI / 2 : 0;
    cam.w = W; cam.h = H; cam.inset = inset();
    const tb = document.querySelector('#sheet-1 .titleblock');
    const pane = window.viewport?.segments?.[0];
    const titleLeft = book.matches && pane ? pane.right : tb.offsetLeft;
    const titleTop = tabletop.matches && pane ? pane.bottom : tb.offsetTop;
    const laid = layOut(EXTENT, W, H, { inset: cam.inset, tall: tall(), titleLeft, titleTop });
    cam.ppu = laid.ppu; state.middle = laid.middle; state.home = laid.view; state.view = { ...state.home };
    cam.cx = state.middle.cx;
    cam.jump(state.place === 'house' || !state.active ? housePose() : roomPose(roomById(state.active)));
    zones();
    wake();
}

// ── The sheet's zones ───────────────────────────────────────────────────
// A drawing sheet is divided into zones, numbered along the top and lettered down the side,
// so a place on it can be named ("the plum tree, C5").
const sheet = document.querySelector('.sheet-frame'), frames = [...document.querySelectorAll('.sheet-frame')];
let grid = zoneGrid(false);
function zones() {
    grid = zoneGrid(tall());
    const { across, down } = zoneLabels(grid);
    const fill = (sel, labels) => frames.forEach(f => f.querySelector(sel).replaceChildren(...labels.map(t => Object.assign(document.createElement('span'), { textContent: t }))));
    fill('.across.top', across); fill('.across.bottom', across); fill('.down.left', down); fill('.down.right', down);
}
/** The zone a point on the screen is in, as the sheet names it: "C5". */
const zoneAt = (x, y) => zoneName(x, y, sheet.getBoundingClientRect(), parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--strip')) || 0, grid);

// ── Standing walls ──────────────────────────────────────────────────────
/**
 * How standing walls are drawn. With the camera flat (the house), a room pops up
 * in its own slight angle, like a pop-up book, and the page doesn't move. As the
 * camera tips toward a room, that angle hands over to the camera's own.
 */
function popView() {
    const k = Math.max(0, 1 - cam.pitch.v / 0.6), s = cam.ppu * cam.zoom.v;
    const project = (x, y, z = 0) => { const q = cam.project(x, y, z); return q && [q[0] + z * k * s * 0.16, q[1] - z * k * s * 0.5]; };
    return { project, depth: (x, y, z = 0) => cam.depth(x, y, z), near: cam.near, R: cam.R, scale: s };
}

// ── Moving between places ───────────────────────────────────────────────
const timers = [];
const later = (fn, ms) => timers.push(setTimeout(() => { fn(); wake(); }, ms));
const clearLater = () => timers.splice(0).forEach(clearTimeout);

/** Which of a room's walls (n, e, s, w) faces a viewer turned by `yaw`: it stays folded down, so you look in over it. */
function nearWall(r, yaw = cam.yaw.to) {
    const a = cam.base + yaw, hx = -Math.sin(a), hy = -Math.cos(a), cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    const mids = [[r.x + r.w / 2, r.y], [r.x + r.w, r.y + r.h / 2], [r.x + r.w / 2, r.y + r.h], [r.x, r.y + r.h / 2]];
    return mids.map(([x, y], i) => [(x - cx) * hx + (y - cy) * hy, i]).sort((p, q) => p[0] - q[0])[0][1];
}
function fold(r, up, after = 0, yaw) {
    const near = nearWall(r, yaw), order = [0, 1, 3, 2];
    r.hinge.forEach((h, i) => later(() => { h.to = up ? (i === near ? 0.04 : 1) : 0; },
        after + (calm.matches ? 0 : (up ? order[i] * MOTION.foldEach : (3 - order[i]) * MOTION.unfoldEach))));
}

// Hovering in the house: the room under the pointer pops up; the one before folds back down.
let popTimer = 0;
function pop(id) {
    clearTimeout(popTimer);
    popTimer = setTimeout(() => {
        if (state.place !== 'house' || id === state.popped) return;
        if (state.popped) { fold(roomById(state.popped), false); if (!id && !calm.matches) foley('settle'); }
        state.popped = id;
        if (id && !calm.matches) { fold(roomById(id), true); foley('paper'); }
        wake();
    }, id ? MOTION.popDwell : MOTION.popDwell * 2);
}

/** Go to a room: glide there, then its walls stand and the panel says what it is. */
function visit(id) {
    const r = roomById(id);
    if (!r || state.place === 'inside') return;
    clearLater(); clearTimeout(popTimer);
    // From one room straight to the next: you walk across, the fusuma sliding as you pass through,
    // your footsteps left on the plan behind you.
    const prev = state.place === 'room' && state.active && state.active !== id ? roomById(state.active) : null;
    if (prev && !calm.matches) {
        const mid = o => [o.x + o.w / 2, o.y + o.h / 2];
        state.walk = { at: performance.now(), from: null, a: mid(prev), b: mid(r) };
        door(0.4);
        for (let i = 1; i <= 4; i++) later(() => foley('step'), 120 + i * KEYWALK.steps * 250);
    }
    for (const o of rooms) if (o.id !== id && o.hinge.some(h => h.to > 0)) fold(o, false);
    state.popped = null; state.active = id; state.place = 'room'; state.hot = null; hotK.to = 0;
    dim.to = 1;
    // Start loading what the door will open on (the tall picture on a phone) while the panel is read,
    // so it's there when you step through, not paper walls with nothing beyond them.
    if (r.work && work(r.work)) poster(work(r.work));
    cam.stop();
    cam.glide(roomPose(r), calm.matches ? 1 : MOTION.glide);
    if (!r.hinge.some(h => h.to > 0)) fold(r, true, MOTION.foldAfter);
    later(() => showPanel(r), MOTION.glide * 0.6);
    where();
    wake();
}

/** Back to the house: the camera rises back out, and the room folds down into the paper. */
function leaveRoom() {
    if (state.place !== 'room') return;
    clearLater();
    const r = roomById(state.active);
    hidePanel();
    r.open.to = 0;
    cam.stop();
    cam.glide(housePose(), calm.matches ? 1 : MOTION.glide);
    dim.to = 0;
    fold(r, false, calm.matches ? 0 : MOTION.glide * 0.45);
    state.place = 'leaving'; where('house');
    later(() => { state.active = null; state.place = 'house'; where(); canvas.focus({ preventScroll: true }); }, calm.matches ? 0 : MOTION.glide);
    wake();
}

// ── Stepping in and out of a work (story.js) ────────────────────────────
// The drawing's dials the stories turn: the route drawing itself to the door, and (for the
// garden) the paper the drawing goes to, everything but the tree (0 is the house, 1 the tree alone).
const routeK = new Glide(0);
const lids = document.getElementById('lids');
const posters = {};
// The work's picture as it'll look on this screen: wide, or tall on a phone.
const poster = w => posters[w.id] || (posters[w.id] = picture(new Image(), tall() && w.posterTall ? w.posterTall : w.poster));
/**
 * Shows a poster in `img`: the lossless WebP beside it (the same pixels in about half the bytes:
 * scripts/posters.py), or, where that can't be shown, the PNG itself.
 */
function picture(img, png) {
    img.decoding = 'async';
    img.onerror = () => { img.onerror = null; img.src = png; };
    img.src = png.replace(/\.png$/, '.webp');
    return img;
}
// The panel's picture is hidden on a tall screen (playground.css): there it isn't fetched at all.
const panelPicture = matchMedia('(max-aspect-ratio: 10 / 11)');

const paperK = new Glide(0);
// The blossoms are my papers, from the record; until it comes, the tree has the five it always had.
let blooms = null;
loadRecord().then(rec => { if (rec) { blooms = bloomsOf(itemsOf(rec)); wake(); } }).catch(() => {});
const { stepIn, arriveFrom, skipStory } = storiesFor({ cam, rooms, roomById, work, state, calm, lids, routeK, paperK, dim, poster, poses,
    later, clearLater, wake, where, showPanel, hidePanel, fold, leaveRoom, door, foley });

// ── Saying where you are ────────────────────────────────────────────────
function where(override) {
    const r = state.active && roomById(state.active), name = r ? (r.work ? work(r.work).title : `Room ${r.rev}, planned`) : '';
    const p = override || state.place;
    here.textContent = p === 'house' || !r ? 'The house' : p === 'inside' ? `Inside · ${name}` : `The house › ${name}`;
    document.body.dataset.place = p;
}
function showPanel(r) {
    const w = r.work && work(r.work);
    panel.querySelector('.n').textContent = String(r.n).padStart(2, '0');
    panel.querySelector('.t').textContent = w ? w.title : `Room ${r.rev}`;
    panel.querySelector('.l').textContent = w ? w.line : `A ${r.mats}-mat room, planned for revision ${r.rev}. Nothing here yet.`;
    panel.querySelector('.m').textContent = r.tree ? `梅 · a plum tree in the garden · ${w.tags.join(' · ')}`
        : r.spot ? `縁側 · a place on the veranda · ${w.tags.join(' · ')}`
        : r.gate ? `駅 · out of the front door, down the path · ${w.tags.join(' · ')}`
        : `${r.mats}畳 · ${(r.mats * 1.62).toFixed(1)} m²${w ? ` · ${w.tags.join(' · ')}` : ''}`;
    const img = panel.querySelector('img'), go = panel.querySelector('.in');
    img.hidden = !w; go.hidden = !w;
    go.firstChild.nodeValue = r.tree ? 'Sit by the tree ' : r.spot ? 'Sit down ' : r.gate ? 'Go out ' : 'Step in ';   // a tree, or a place on the veranda, has no door to step through
    if (w && !panelPicture.matches && !img.src.includes(w.poster.replace(/\.png$/, ''))) picture(img, w.poster);
    panel.hidden = false;
    requestAnimationFrame(() => panel.classList.add('open'));
    (w ? go : panel.querySelector('.back')).focus({ preventScroll: true });
}
function hidePanel() { panel.classList.remove('open'); panel.hidden = true; }
panel.querySelector('.in').addEventListener('click', stepIn);
panel.querySelector('.back').addEventListener('click', leaveRoom);

// ── The visitor's hands: pointer and keys (input.js) ───────────────────
/** A click or a key while the house is still drawing itself: straight to the end, everything in place. */
function skipEntrance() {
    if (query.has('at') || (performance.now() - state.T0) / 1000 - LATER >= ENTRANCE) return false;
    state.T0 = performance.now() - (LATER + ENTRANCE) * 1000;
    wake();
    return true;
}

const { tour } = handsOn({ canvas, cam, art, rooms, roomById, state, hotK, extent: EXTENT, zoneAt, housePose, visit, leaveRoom, stepIn, pop, skipStory, skipEntrance, wake, calm, foley, tap, where, setLevel: v => setLevel(v), toggleSound: () => toggleSound(), level: () => soundLevel() });
// The title block's Tour: the house walks you round its works (input.js).
const tourButton = document.querySelector('#sheet-1 .tour');
if (tourButton) tourButton.addEventListener('click', () => tour());

// ── The loop ────────────────────────────────────────────────────────────
function wake() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (query.has('settle')) settleAll();   // for still pictures: every motion at its end
    let moving = cam.step(now);
    moving = dim.step(dt) || moving;
    moving = hotK.step(dt) || moving;
    moving = soundK.step(dt) || moving;
    moving = routeK.step(now) || moving;
    moving = paperK.step(now) || moving;
    for (const r of rooms) { moving = r.open.step(dt) || moving; for (const h of r.hinge) moving = h.step(dt) || moving; hear(r); }
    // ?at=1.2 holds the drawing at that moment of drawing itself in, for looking at the motion frame by frame.
    const T = query.has('at') ? Number(query.get('at')) : calm.matches ? 99 : (now - state.T0) / 1000;
    render(T);
    const drifting = state.drift && (now - state.drift.at) / 1000 < DRIFT.fly + DRIFT.rest;
    const spinning = state.spunAt !== null && (now - state.spunAt) / 1000 < RECENTRE.done;
    const walking = (state.walk && (now - state.walk.at) / 1000 < KEYWALK.steps + KEYWALK.fade) || (state.bumpAt && (now - state.bumpAt) / 1000 < KEYWALK.bump);
    const knocking = state.shishiAt !== null && (now - state.shishiAt) / 1000 < SHISHI.done;
    raf = moving || T - LATER < ENTRANCE || state.story || drifting || spinning || walking || knocking ? requestAnimationFrame(frame) : 0;
}

/**
 * Each thing's sounds as it gets up (popups.js, risesOf): heard as its lift passes each one going
 * up, once a rising; it can be heard again once it's back down flat. A work's thing isn't drawn
 * while a story plays, so it isn't heard then either.
 */
function hear(r) {
    const lift = Math.max(...r.hinge.map(h => h.v)), was = r.heard ?? 0;
    r.heard = lift;
    if (lift < 0.02) { r.fired = 0; return; }
    if (lift <= was || (r.pop && state.story)) return;
    (r.rises ||= risesOf(r)).forEach(([at, name, arg], i) => {
        if (was < at && lift >= at && !(r.fired & (1 << i))) { r.fired |= 1 << i; foley(name, arg); }
    });
}

function settleAll() {
    for (const r of rooms) { r.open.set(r.open.to); r.hinge.forEach(h => h.set(h.to)); }
    dim.set(dim.to); hotK.set(hotK.to); routeK.set(routeK.to); soundK.set(soundK.to);
    for (const part of Object.values(cam.parts())) part.set(part.to);
}

function render(clock) {
    // The drawing's own clock, and the rest of the drawing's, which waits for the brushwork.
    const T = clock - LATER;
    writeTitle(T);
    cue(CUES, T);
    const { w: W, h: H } = cam;
    g.clearRect(0, 0, W, H);
    // A dot every 91 cm, the mat module, faint, under everything.
    g.fillStyle = col.faint; g.globalAlpha = Math.min(1, clock * 3) * 0.55;
    const step = cam.ppu * cam.zoom.v;
    if (step > 9 && cam.pitch.v < 0.05) {
        const [ox, oy] = cam.project(0, 0), x0 = ((ox % step) + step) % step, y0 = ((oy % step) + step) % step;
        for (let y = y0; y < H; y += step) for (let x = x0; x < W; x += step) g.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
    g.globalAlpha = 1;
    const fade = Math.max(0, Math.min(1, (T - 1.8) / 0.8));
    const presence = id => (id && state.active && id !== state.active ? 1 - 0.72 * dim.v : id === null ? 1 - 0.3 * dim.v : 1);
    // At night the rooms that are lived in glow a little.
    if (!sun) for (const lived of rooms.filter(r => r.work && !r.tree && !r.gate)) {
        const q = [[lived.x, lived.y], [lived.x + lived.w, lived.y], [lived.x + lived.w, lived.y + lived.h], [lived.x, lived.y + lived.h]].map(p => cam.project(...p));
        // Walking through the house, part of a room can be behind you: its glow is left out, not half drawn.
        if (!q.every(Boolean)) continue;
        g.beginPath(); q.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); g.globalAlpha = 0.1 * fade; g.fillStyle = col.accent; g.fill(); g.globalAlpha = 1;
    }
    drawSun(g, cam, sun, col, fade * (1 - 0.6 * dim.v));
    drawHot(g, cam, roomById(state.hot), hotK.v, col);
    drawPlan(g, cam, art, T, col, presence, brush && { done: clock >= brush.end });
    state.labelTargets = drawLabels(g, cam, art, T, col, presence);
    drawBrush(g, cam, brush, clock, col);
    drawShishi(g, cam, col, fade * presence(null), state.shishiAt === null ? null : (performance.now() - state.shishiAt) / 1000);
    const spun = state.spunAt === null ? null : (performance.now() - state.spunAt) / 1000;
    if (spun !== null && spun < RECENTRE.done) drawRipple(g, cam, spun, col);
    drawCompass(g, cam, sun, col, fade * (1 - dim.v), spun);
    drawDial(g, cam, col, fade * (1 - dim.v), soundK.v, soundLevel() > 0, state.dialFocus);
    if (state.story || routeK.v > 0) drawRoute(g, cam, routeOf(state.story ? state.story.r : roomById(state.active) || rooms[1]), routeK.v, col);
    const pv = popView();
    for (const r of [...rooms].sort((a, b) => pv.depth(a.x + a.w / 2, a.y + a.h / 2) - pv.depth(b.x + b.w / 2, b.y + b.h / 2))) {
        const lift = Math.max(...r.hinge.map(h => h.v));
        if (r.tree) drawTree(g, pv, r.tree, Math.min(1, lift), col, blooms);   // a tree in the garden stands up as a cut-out
        else if (!r.spot && !r.gate) drawStanding(g, pv, r, r.hinge.map(h => Math.max(0, h.v)), Math.max(0, r.open.v), Math.min(1, lift * 3), col);   // a place on the veranda has no walls
        if (!state.story) drawPopup(g, pv, r, Math.min(1, lift), col);   // a work's own thing stands up with it, as the tree does
        if (state.story && state.story.r === r && !r.tree) drawDoorway(g, cam, doorOf(r), poster(state.story.w), Math.max(0, r.open.v), col);
    }
    if (state.drift && state.place === 'house') drawDrift(g, cam, state.drift.from, (performance.now() - state.drift.at) / 1000, col, state.drift.seed);
    const since = at => (at ? (performance.now() - at) / 1000 : null);
    if ((state.keyed && state.place === 'house') || state.place === 'room') drawSteps(g, cam, state.walk && { ...state.walk, s: since(state.walk.at) }, col);
    if (state.keyed && state.place === 'house') {
        drawFocus(g, cam, roomById(state.hot), hotK.v, col, state.walk && { from: state.walk.from, s: since(state.walk.at) }, since(state.bumpAt));
    }
    if (state.story && state.story.r.tree && state.story.petals) drawPetals(g, cam, state.story.r.tree, (performance.now() - state.petalsAt) / 1000, col, state.story.petals === 'toward');
    // Going to the garden's work: everything but the tree goes to paper, and the tree is left alone on it.
    if (state.story && state.story.r.tree && paperK.v > 0.001) {
        g.globalAlpha = paperK.v; g.fillStyle = col.paper; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
        const r = state.story.r, lift = Math.max(...r.hinge.map(h => h.v));
        state.treeAt = drawTree(g, pv, r.tree, Math.min(1, lift), col, blooms);
    }
    if (state.ptr && !state.drag && state.place !== 'inside') drawCrosshair(g, cam, state.ptr, state.snap, col, state.ptr.info || []);
}

// How to use it, in the title block's notes: hover with a mouse, tap with a finger.
const how = document.getElementById('how');
if (how && matchMedia('(pointer: coarse)').matches) how.textContent = 'Tap · hold · pinch';

// ── Sound ───────────────────────────────────────────────────────────────
// How loud the site is (sound-level.js): the sound dial beside the compass (draw.js, drawDial)
// turns it, by a drag round it, a press (off, or back on), or the keyboard on its slider
// (index.html, #sound-dial). Turned in another tab, or on a work's page, its needle swings here too.
const dialEl = document.getElementById('sound-dial');
function showLevel() {
    const v = soundLevel(), n = Math.round(v * 10);
    if (!dialEl) return;
    dialEl.setAttribute('aria-valuenow', String(n));
    dialEl.setAttribute('aria-valuetext', n ? `${n} of 10` : 'off');
}
onSoundLevel(v => { soundK.to = v; showLevel(); wake(); });
/** Sets how loud it is (0 off to 1); a tick is heard as the needle passes each mark. */
function setLevel(v) {
    const was = soundLevel();
    setSoundLevel(v);
    if (soundLevel() > 0 && Math.round(soundLevel() * 10) !== Math.round(was * 10)) foley('crease');
}
/** Sound off, or back on as loud as it was. */
function toggleSound() { const was = soundLevel(); toggleLevel(); if (!was && soundLevel() > 0) foley('crease'); }
if (dialEl) {
    showLevel();
    dialEl.addEventListener('keydown', e => {
        const steps = { ArrowUp: 0.1, ArrowRight: 0.1, ArrowDown: -0.1, ArrowLeft: -0.1, PageUp: 0.3, PageDown: -0.3 };
        if (e.key in steps) setLevel(Math.round((soundLevel() + steps[e.key]) * 10) / 10);
        else if (e.key === 'Home') setLevel(0);
        else if (e.key === 'End') setLevel(1);
        else if (e.key === 'Enter' || e.key === ' ') toggleSound();
        else return;
        e.preventDefault(); e.stopPropagation();
    });
    dialEl.addEventListener('focus', () => { state.dialFocus = true; wake(); });
    dialEl.addEventListener('blur', () => { state.dialFocus = false; wake(); });
}
startAmbience();
// The water clacker in the garden tips as it's heard knocking (ambience.js): drawn tipping (draw.js), unless motion is unwelcome.
addEventListener('shishi', () => { if (calm.matches || document.hidden) return; state.shishiAt = performance.now(); wake(); });

// For checks and the console.
window.Playground = { tour: () => tour(), drift: (s = 0) => { state.drift = { at: performance.now() - s * 1000, from: plumBranches(plum)[0].end, seed: 1 }; wake(); }, visit, leaveRoom, stepIn, pop, skip: skipStory, cues: CUES, sound: v => (v === undefined ? soundLevel() : setLevel(v)), shishi: (s = 0) => { state.shishiAt = performance.now() - s * 1000; wake(); }, get state() { return { place: state.place, active: state.active, hot: state.hot, popped: state.popped, story: state.story && state.story.way }; },
    get pose() { return { ...now(), base: cam.base, C: cam.C }; },
    get tree() { return state.treeAt && { a: [state.treeAt.a[0] / cam.w, state.treeAt.a[1] / cam.h], b: [state.treeAt.b[0] / cam.w, state.treeAt.b[1] / cam.h], w: cam.w, h: cam.h }; } };

// Now and then, while the house is just being looked at, a petal lets go of the plum tree.
const plum = HOUSE.garden.find(g => g.kind === 'plum');
function driftLater() {
    const [a, b] = DRIFT.every;
    setTimeout(() => {
        const settled = (performance.now() - state.T0) / 1000 - LATER > 4;
        if (plum && settled && !calm.matches && !query.has('at') && state.place === 'house' && !state.story && document.visibilityState === 'visible') {
            const ends = plumBranches(plum).filter(b => !b.red);
            state.drift = { at: performance.now(), from: ends[Math.floor(Math.random() * ends.length)].end, seed: Math.random() * 6 };
            foley('breeze'); wake();
        }
        driftLater();
    }, (a + Math.random() * (b - a)) * 1000);
}
driftLater();

// ── Start ───────────────────────────────────────────────────────────────
addEventListener('resize', fit);
book.addEventListener('change', fit);
tabletop.addEventListener('change', fit);
// The inks change with the system's light, or with the light switch on the wall (lights.js).
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { col = palette(); wake(); });
addEventListener('lights', () => { col = palette(); wake(); });
setInterval(() => { sun = sunNow(); wake(); }, 60000);
document.fonts.ready.then(() => { if (!query.has('t') && !drawnBefore) state.T0 = performance.now() + 120; wake(); });
fit();
where();
if (query.has('t')) state.T0 = performance.now() - Number(query.get('t')) * 1000;
if (query.has('from')) arriveFrom(query.get('from'));
else if (query.has('focus')) setTimeout(() => visit(query.get('focus')), 50);
else if (query.has('pop')) setTimeout(() => { state.hot = query.get('pop'); hotK.to = 1; pop(state.hot); }, 50);
