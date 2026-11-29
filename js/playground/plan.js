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
import { HOUSE, U, WALL_H, gardenWorks, verandaWorks } from './house.js?v=20261129-1129';
import { buildDrawing, doorOf as doorAt } from './geometry.js?v=20261129-1129';
import { Camera, Spring, Glide, FAR } from './camera.js?v=20261129-1129';
import { drawPlan, drawSun, drawCompass, drawStanding, drawTree, drawCrosshair, drawHot, drawRoute, drawDoorway, drawPetals, sunNow } from './draw.js?v=20261129-1129';
import { palette } from './style.js?v=20261129-1129';
import { drawLabels } from './labels.js?v=20261129-1129';
import { extentOf, layOut, isTall, zoneGrid, zoneLabels, zoneName } from './sheet.js?v=20261129-1129';
import { WORKS } from './works.js?v=20261129-1129';
import { blossoms as bloomsOf, itemsOf } from '../plum.js?v=20261129-1129';

// How long things take, in one place. Slow enough to follow, never sluggish.
const MOTION = { glide: 1200, foldAfter: 450, foldEach: 160, unfoldEach: 110, backAfter: 520, door: 600, through: 1700, develop: 900, fill: 800, popDwell: 110 };

const canvas = document.getElementById('plan'), g = canvas.getContext('2d');
const panel = document.getElementById('room-panel'), here = document.getElementById('here');
const query = new URLSearchParams(location.search);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const art = buildDrawing();
const cam = new Camera();
const work = id => WORKS.find(w => w.id === id);
// The places you can go: the rooms, the places on the veranda, and the works that grow in the garden (chosen by the box around their crown).
const places = [...HOUSE.rooms, ...verandaWorks().map(s => ({ ...s, spot: true })),
    ...gardenWorks().map(g => ({ ...g, x: g.x - g.r, y: g.y - g.r, w: g.r * 2, h: g.r * 2, tree: { x: g.x, y: g.y, r: g.r } }))];
const rooms = places.map(r => ({ ...r, n: r.rev.charCodeAt(0) - 64, open: new Spring(0, 40, 12), hinge: [0, 1, 2, 3].map(() => new Spring(0, 70, 10)) }));
const roomById = id => rooms.find(r => r.id === id);
let col = palette(), place = 'house', active = null, hot = null, hotK = new Spring(0, 160, 22), dim = new Spring(0, 50, 14);
let view = { x: 5, y: 3.4, zoom: 1 }, ptr = null, snap = null, raf = 0, last = 0, sun = sunNow();
let drawnBefore = false;
try { drawnBefore = !!localStorage.getItem('plan-drawn'); localStorage.setItem('plan-drawn', '1'); } catch { /* fine */ }
// The house draws itself in on the first visit; after that it's simply there.
let T0 = performance.now() + (drawnBefore ? -99000 : 250);

// ── Fitting the drawing to the screen (sheet.js) ────────────────────────
const EXTENT = extentOf(art, HOUSE.compass);
const tall = () => isTall(innerWidth, innerHeight);
// Where the drawing's middle sits on the screen, as shares across and down.
let middle = { cx: 0.5, cy: 0.5 }, home = { x: 0, y: 0, zoom: 1 };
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
    const tb = document.querySelector('#sheet-1 .titleblock')?.getBoundingClientRect();
    const laid = layOut(EXTENT, W, H, { inset: cam.inset, titleLeft: tb && tb.width ? tb.left : null });
    cam.ppu = laid.ppu; middle = laid.middle; home = laid.view; view = { ...home };
    cam.cx = middle.cx;
    cam.jump(place === 'house' || !active ? housePose() : roomPose(roomById(active)));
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

// ── Where the camera stands for each place ──────────────────────────────
// On a tall screen the plan sits high, above the title block; eye-level shots are centred.
const planCy = () => middle.cy;
const housePose = () => ({ x: view.x, y: view.y, zoom: view.zoom, pitch: 0, yaw: 0, cy: planCy() });
function roomPose(r) {
    // The room fills a good part of the screen, tipped up so its walls read, the house still around it.
    const span = tall() ? r.h : r.w, z = Math.min(2, (cam.w * (tall() ? 0.55 : 0.27)) / (span * cam.ppu));
    return { cy: planCy(), x: r.x + r.w / 2, y: r.y + r.h * 0.4, zoom: z, pitch: calm.matches ? 0 : 0.6, yaw: calm.matches ? 0 : -0.08 };
}
function doorwayPose(r) {
    // Down low on the veranda, at the open side, looking in.
    const p = roomPose(r);
    return { x: r.x + r.w / 2, y: r.y + r.h * 0.8, zoom: p.zoom * 2.6, pitch: 1.18, yaw: 0 };
}

/**
 * How standing walls are drawn. With the camera flat (the house), a room pops up
 * in its own slight angle, like a pop-up book, and the page doesn't move. As the
 * camera tips toward a room, that angle hands over to the camera's own.
 */
function popView() {
    const k = Math.max(0, 1 - cam.pitch.v / 0.6), s = cam.ppu * cam.zoom.v;
    const project = (x, y, z = 0) => { const q = cam.project(x, y, z); return q && [q[0] + z * k * s * 0.16, q[1] - z * k * s * 0.5]; };
    return { project, depth: (x, y, z = 0) => cam.depth(x, y, z), near: cam.near, R: cam.R };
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
let popTimer = 0, popped = null;
function pop(id) {
    clearTimeout(popTimer);
    popTimer = setTimeout(() => {
        if (place !== 'house' || id === popped) return;
        if (popped) fold(roomById(popped), false);
        popped = id;
        if (id && !calm.matches) fold(roomById(id), true);
        wake();
    }, id ? MOTION.popDwell : MOTION.popDwell * 2);
}

/** Go to a room: glide there, then its walls stand and the panel says what it is. */
function visit(id) {
    const r = roomById(id);
    if (!r || place === 'inside') return;
    clearLater(); clearTimeout(popTimer);
    for (const o of rooms) if (o.id !== id && o.hinge.some(h => h.to > 0)) fold(o, false);
    popped = null; active = id; place = 'room'; hot = null; hotK.to = 0;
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
    if (place !== 'room') return;
    clearLater();
    const r = roomById(active);
    hidePanel();
    r.open.to = 0;
    cam.stop();
    cam.glide(housePose(), calm.matches ? 1 : MOTION.glide);
    dim.to = 0;
    fold(r, false, calm.matches ? 0 : MOTION.glide * 0.45);
    place = 'leaving'; where('house');
    later(() => { active = null; place = 'house'; where(); canvas.focus({ preventScroll: true }); }, calm.matches ? 0 : MOTION.glide);
    wake();
}

/** Step in: the door slides, the camera goes through the doorway, the work develops inside the room, then fills the screen. */
// ── Stepping in: the storyboard ─────────────────────────────────────────
// 1. The route: a dashed line draws from ENTRY along the corridor to the room's
//    door, footsteps along it; the camera follows, swinging round to face south.
// 2. At the door: down to standing height in the corridor, real perspective,
//    facing the closed sliding door. A beat of stillness.
// 3. The door slides: through the gap, the room in colour, the way its own
//    picture sees it (through the room, out to the paddies); warm light spills out.
// 4. Through: the camera steps through the doorway and the colour fills the screen.
// 5. Sit: down to sitting height, and the eyes close; the room opens them again.
// Coming back out plays the same story backwards. A click or key skips to the end.
// A room that walks you in itself (a work with `doorway`) takes over at step 4: you
// blink on the threshold, and its own page opens your eyes there, on the picture
// the door showed, and walks you to your seat. Leaving, it walks you back to the
// doorway, and the house opens your eyes on that threshold.
// Walking in, in milliseconds from pressing Step in. The camera passes through
// these marks on one continuous curve; it only rests at the door.
const IN = { crane: 1100, door: 1900, open: 2150, go: 2900, through: 3700, sit: 4200, blink: 4000, leave: 4380, route: 1400 };
// Walking out, from the moment the eyes open.
const OUT = { open: 120, stand: 500, back: 1300, shut: 1350, rise: 2000, crane: 2800, room: 3900, route: 1300 };
// Through a room's own doorway: in, you blink as you cross the threshold; out, your eyes open on it.
const DOOR_IN = { through: 3450, blink: 3250, leave: 3640 };
const DOOR_OUT = { open: 120, back: 1150, shut: 1150, rise: 1800, crane: 2600, room: 3700, route: 1300 };
const SILL = 0.12;              // a step past the door's track: the doorway's picture fills the eyes
const STORY = { blink: 350 };
const EYE = 1.6, SIT = 0.95;    // eye height standing and sitting, in u (1.45 m, 0.86 m)
const BACK = 3.3;               // how far back from the door you stand to see it framed in its wall
const backOf = r => doorAt(r).back ?? BACK;   // a view from the veranda is seen from close to its edge
const routeK = new Glide(0);
let story = null;
const lids = document.getElementById('lids');
if (document.documentElement.classList.contains('from-room')) { lids.classList.add('closed'); document.documentElement.classList.remove('from-room'); }
const posters = {};
// The work's picture as it'll look on this screen: wide, or tall on a phone.
const poster = w => posters[w.id] || (posters[w.id] = Object.assign(new Image(), { src: tall() && w.posterTall ? w.posterTall : w.poster, decoding: 'async' }));
// A door's half-width and height; a view is the whole opening between two veranda posts, up to the eaves.
const doorOf = r => ({ ...doorAt(r), ...(r.view ? { half: 1.18, h: WALL_H * 0.88, fade: !!r.spot } : { half: 0.92, h: WALL_H }) });
/**
 * The way to a room's door, as you'd walk it: in at the entry and along the corridor.
 * A room whose door opens off a neighbour is reached through the neighbour: in by its
 * door, along its north side and down its far side, clear of what's on its floor.
 */
function routeOf(r) {
    const d = doorAt(r), start = [HOUSE.entry.x - 0.6, HOUSE.entry.y];
    if (d.side === 'n') return [start, [d.x, HOUSE.entry.y], [d.x, r.y - 0.05]];
    if (d.side === 'view') {
        // Out to the veranda: in by the door of the lived-in room the view lies beyond, straight through it,
        // out through its shoji, then along the veranda to the opening.
        const via = rooms.find(o => !o.tree && !o.spot && doorAt(o).side === 'n' && o.x <= d.x && d.x <= o.x + o.w), n = doorAt(via), lane = n.x + 0.02;
        return [start, [n.x, HOUSE.entry.y], [lane, n.y + 0.1], [lane, HOUSE.engawa.y + 0.55], [d.x, HOUSE.engawa.y + 0.55], [d.x, d.y - 0.05]];
    }
    const via = rooms.find(o => o !== r && !o.spot && !o.tree && o.x + o.w === r.x && o.y <= d.y && o.y + o.h >= d.y), n = doorAt(via), lane = n.y + 0.6;
    return [start, [n.x, HOUSE.entry.y], [n.x, lane], [r.x - 0.45, lane], [r.x - 0.45, d.y], [r.x - 0.05, d.y]];
}
/** The camera's heading to face along `dir` on the plan (a north door is faced looking south). */
const facing = ([dx, dy]) => { let a = Math.atan2(-dx, -dy) - cam.base; while (a > Math.PI) a -= Math.PI * 2; while (a <= -Math.PI) a += Math.PI * 2; return a; };
const focal = () => 0.62 * Math.min(cam.w, cam.h * 1.45);

/** Standing (or sitting) before a room's door, looking in through it; `ahead` moves the eye forward. */
function eyePose(r, ahead = 0, eye = EYE) {
    const el = 0.1, D = backOf(r), d = doorAt(r), [dx, dy] = d.dir, x = d.x - dx * (D - ahead), y = d.y - dy * (D - ahead);
    return { cy: 0.5, x: x + dx * Math.cos(el) * D, y: y + dy * Math.cos(el) * D, z: eye - Math.sin(el) * D, pitch: Math.PI / 2 - el, yaw: facing(d.dir), dist: Math.log(D), zoom: focal() / (cam.ppu * D) };
}
/** High over the house, part way round toward the door: on the way from the room view to standing at the door. */
function cranePose(r, from) {
    const p = roomPose(r), e = eyePose(r);
    // Most of the turn happens up here, so the way down to the door is a calm, nearly straight approach.
    return { x: (p.x + e.x * 2) / 3, y: (p.y + e.y * 2) / 3, z: e.z * 0.45, pitch: (p.pitch * 2 + e.pitch) / 3, dist: Math.log(16),
        zoom: Math.sqrt(p.zoom * e.zoom), yaw: from + (around(from, e.yaw) - from) * 0.88, cy: 0.5 };
}
/** Every camera value, so a pose can be a keyframe. */
const POSE = ['x', 'y', 'z', 'zoom', 'pitch', 'yaw', 'dist', 'cy'];
const full = p => Object.fromEntries(POSE.map(k => [k, p[k] ?? { z: 0, dist: FAR, yaw: 0, pitch: 0, cy: planCy() }[k]]));
const now = () => full(Object.fromEntries(POSE.map(k => [k, cam[k].v])));
/** The shortest way round to a heading, from where the camera faces now. */
const around = (from, to) => { let d = to - from; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return from + d; };

// ── The garden: a tree has no door ──────────────────────────────────────
// You walk the same way out to the veranda, but there's nothing to open: you sit on its
// edge with your feet over the moss, the plum lets go of its petals and they drift across
// to you, you lean up into the branch, and the drawing goes to bare paper, the paper the
// branch is painted on. Coming back, the paper gives way to the branch, the petals fall
// away under the tree, and you get up and walk back in. Milliseconds, as IN and OUT are.
const GARDEN_IN = { crane: 1100, edge: 1900, sit: 2800, petals: 2500, lean: 4300, wash: 3700, leave: 4700, route: 1400 };
const GARDEN_OUT = { clear: 150, sit: 1500, stand: 2400, crane: 3300, room: 4400, route: 1300 };
const wash = document.getElementById('wash');
// The paper the drawing goes to, everything but the tree: 0 is the house, 1 is the tree alone on bare paper.
const paperK = new Glide(0);
// Back from the garden, it starts as the tree alone on paper, where the research page left it.
if (document.documentElement.classList.contains('from-garden')) {
    paperK.set(1); lids.classList.remove('closed');
    wash.style.transition = 'none'; document.documentElement.classList.remove('from-garden');
    requestAnimationFrame(() => requestAnimationFrame(() => (wash.style.transition = '')));
}
// The blossoms are my papers, from the record; until it comes, the tree has the five it always had.
let blooms = null, treeAt = null;
fetch(new URL('data/record.json', location.href)).then(r => (r.ok ? r.json() : null)).then(rec => { if (rec) { blooms = bloomsOf(itemsOf(rec)); wake(); } }).catch(() => {});
/** Where the tree is on this screen, for the research page to take it up from (as fractions of the screen). */
function rememberTree() {
    if (!treeAt) return;
    const { a, b } = treeAt;
    try { sessionStorage.setItem('plum-at', JSON.stringify({ a: [a[0] / cam.w, a[1] / cam.h], b: [b[0] / cam.w, b[1] / cam.h], w: cam.w, h: cam.h })); } catch { /* fine */ }
}
/** Looking from `eye` at `at`, both [x, y, z] in u: a camera pose. */
function lookPose(eye, at) {
    const dx = at[0] - eye[0], dy = at[1] - eye[1], dz = at[2] - eye[2], D = Math.hypot(dx, dy, dz), flat = Math.hypot(dx, dy) || 1;
    return { cy: 0.5, x: at[0], y: at[1], z: at[2], pitch: Math.PI / 2 + Math.asin(dz / D), yaw: facing([dx / flat, dy / flat]), dist: Math.log(D), zoom: focal() / (cam.ppu * D) };
}
/** Sitting on the veranda's edge before the tree (`lean` 0), or leaning up into its branch (1). */
function gardenPose(r, lean) {
    const d = doorAt(r), t = r.tree, sit = [d.x, d.y - 0.2, SIT];
    const eye = sit.map((v, i) => v + ([t.x, t.y - t.r * 0.9, t.r * 2.2][i] - v) * lean * 0.55);
    // A tall screen has more above and below than across: look at the middle of the tree, and in
    // closer, so it fills the height; a wide one looks at the crown.
    const p = lookPose(eye, [t.x + t.r * 0.12 * lean, t.y, t.r * ((tall() ? 1.25 : 1.75) + 0.55 * lean)]);
    if (tall()) p.zoom *= 1.5;
    return p;
}
let petalsAt = 0;

// ── The veranda: a place you sit down to ────────────────────────────────
// Out along the same way, through the middle room. Standing in it, looking out through its
// open shoji, the garden between the two posts comes into colour, the way the work sees it;
// you step out onto the boards, sit down on the cushion, and blink. Coming back, your eyes open sitting there, the
// colour goes back to drawing, and you get up and go in.
const VERANDA_IN = { stand: 1900, colour: 2150, sit: 3700, blink: 3750, leave: 4120 };
const VERANDA_OUT = { open: 120, colour: 750, stand: 1800, crane: 2700, room: 3800, route: 1300 };
const SIT_BACK = 0.42;                       // how far back from the edge you sit, on the cushion

function stepGarden(r, w) {
    story = { r, w, way: 'in' };
    r.hinge.forEach(h => (h.to = 1));   // the tree stands up off the paper
    const start = now(), stand = eyePose(r);
    stand.yaw = around(start.yaw, stand.yaw);
    const sit = gardenPose(r, 0), lean = gardenPose(r, 1);
    sit.yaw = around(stand.yaw, sit.yaw); lean.yaw = around(sit.yaw, lean.yaw);
    cam.play([
        { t: 0, pose: start },
        { t: GARDEN_IN.crane, pose: full(cranePose(r, start.yaw)) },
        { t: GARDEN_IN.edge, pose: full(stand) },              // at the edge of the veranda, between its posts
        { t: GARDEN_IN.sit, pose: full(sit) },                 // and down onto it, the tree before you
        { t: GARDEN_IN.lean, pose: full(lean) }
    ]);
    routeK.go(1, GARDEN_IN.route);
    later(() => { petalsAt = performance.now(); story.petals = 'toward'; }, GARDEN_IN.petals);
    later(() => paperK.go(1, GARDEN_IN.leave - GARDEN_IN.wash - 100), GARDEN_IN.wash);
    later(() => { rememberTree(); location.href = w.href; }, GARDEN_IN.leave);
    wake();
}

function arriveGarden(r, w) {
    story = { r, w, way: 'out', petals: 'away' };
    place = 'inside'; routeK.set(1);
    r.hinge.forEach(h => h.set(1));
    lids.classList.remove('closed'); paperK.set(1);
    const room = roomPose(r), stand = eyePose(r), sit = gardenPose(r, 0), lean = gardenPose(r, 1);
    sit.yaw = around(lean.yaw, sit.yaw); stand.yaw = around(sit.yaw, stand.yaw); room.yaw = around(stand.yaw, room.yaw);
    cam.jump(lean);
    cam.play([
        { t: 0, pose: full(lean) },
        { t: GARDEN_OUT.clear + 500, pose: full(lean) },
        { t: GARDEN_OUT.sit, pose: full(sit) },
        { t: GARDEN_OUT.stand, pose: full(stand) },
        { t: GARDEN_OUT.crane, pose: full(cranePose(r, room.yaw)) },
        { t: GARDEN_OUT.room, pose: full(room) }
    ], () => { story = null; cam.jump(roomPose(r)); showPanel(r); wake(); });
    later(() => { paperK.go(0, 1100); petalsAt = performance.now(); }, GARDEN_OUT.clear);
    later(() => { place = 'room'; where(); routeK.go(0, GARDEN_OUT.route); }, GARDEN_OUT.stand);
    later(() => fold(r, true, 0, roomPose(r).yaw), GARDEN_OUT.crane);
    where();
}

function stepIn() {
    const r = active && roomById(active), w = r && r.work && work(r.work);
    if (!w || place !== 'room') return;
    clearLater();
    place = 'inside'; where();
    hidePanel();
    try { sessionStorage.setItem('entering', w.id); } catch { /* fine */ }
    if (calm.matches) { document.body.classList.add('leaving'); setTimeout(() => (location.href = w.href), 300); return; }
    if (r.tree) { stepGarden(r, w); return; }
    poster(w);
    story = { r, w, way: 'in' };
    if (r.spot) { stepVeranda(r, w); return; }
    // The room's walls all stand: the one with the door is the one we walk up to.
    r.hinge.forEach(h => (h.to = 1));
    const start = now(), eye = eyePose(r);
    eye.yaw = around(start.yaw, eye.yaw);
    const at = (ahead, high) => ({ ...eyePose(r, ahead, high), yaw: eye.yaw });
    // Into the room and down to sit; or, through a room's own doorway, onto its threshold and no further.
    const inside = w.doorway
        ? [{ t: DOOR_IN.through, pose: full(at(backOf(r) + SILL)) }]
        : [{ t: IN.through, pose: full(at(backOf(r) + 0.62)) }, { t: IN.sit, pose: full(at(backOf(r) + 0.92, SIT)) }];
    cam.play([
        { t: 0, pose: start },
        { t: IN.crane, pose: full(cranePose(r, start.yaw)) },
        { t: IN.door, pose: full(at(0)) },
        { t: IN.go, pose: full(at(0)) },                       // a beat at the closed door, then it slides
        ...inside
    ]);
    routeK.go(1, IN.route);
    later(() => { r.open.to = 1; }, IN.open);
    later(() => lids.classList.add('closed'), w.doorway ? DOOR_IN.blink : IN.blink);
    later(() => (location.href = w.href), w.doorway ? DOOR_IN.leave : IN.leave);
    wake();
}

/** Coming back out of a work (?from=id): open the eyes inside it, stand, step back out, the door slides shut, and up into the plan. */
function arriveFrom(id) {
    const r = roomById(id), w = r && r.work && work(r.work);
    history.replaceState(null, '', location.pathname);
    T0 = performance.now() - 99000;
    if (!r) { lids.classList.remove('closed'); return; }
    active = id; dim.set(1);
    if (!w || calm.matches) { lids.classList.remove('closed'); paperK.set(0); place = 'room'; cam.jump(roomPose(r)); fold(r, true); showPanel(r); where(); return; }
    if (r.tree) { arriveGarden(r, w); return; }
    poster(w);
    story = { r, w, way: 'out' };
    place = 'inside'; r.open.set(1); routeK.set(1);
    r.hinge.forEach(h => h.set(1));
    const room = roomPose(r), eye = eyePose(r), at = (ahead, high) => ({ ...eyePose(r, ahead, high), yaw: eye.yaw });
    room.yaw = around(eye.yaw, room.yaw);
    if (r.spot) { arriveVeranda(r, at, room); return; }
    if (w.doorway) { arriveDoorway(r, at, room); return; }
    cam.jump(at(backOf(r) + 0.92, SIT));
    cam.play([
        { t: 0, pose: full(at(backOf(r) + 0.92, SIT)) },
        { t: OUT.open + 150, pose: full(at(backOf(r) + 0.92, SIT)) },
        { t: OUT.stand, pose: full(at(backOf(r) + 0.62)) },
        { t: OUT.back, pose: full(at(0)) },
        { t: OUT.rise, pose: full(at(0)) },                     // the door slides shut before you turn away
        { t: OUT.crane, pose: full(cranePose(r, room.yaw)) },
        { t: OUT.room, pose: full(room) }
    ], () => { story = null; cam.jump(roomPose(r)); showPanel(r); wake(); });
    later(() => lids.classList.remove('closed'), OUT.open);
    later(() => { r.open.to = 0; }, OUT.shut);
    later(() => { place = 'room'; where(); routeK.go(0, OUT.route); }, OUT.rise);
    later(() => fold(r, true, 0, roomPose(r).yaw), OUT.crane);
    where();
}

/** Out to a place on the veranda: stand behind its cushion, the garden comes into colour between the posts, sit, blink. */
function stepVeranda(r, w) {
    const start = now(), eye = eyePose(r);
    eye.yaw = around(start.yaw, eye.yaw);
    const at = (ahead, high) => ({ ...eyePose(r, ahead, high), yaw: eye.yaw }), back = backOf(r);
    cam.play([
        { t: 0, pose: start },
        { t: IN.crane, pose: full(cranePose(r, start.yaw)) },
        { t: VERANDA_IN.stand, pose: full(at(0)) },                      // in the middle room, looking out between the posts
        { t: VERANDA_IN.colour + 550, pose: full(at(0)) },               // a beat, as the colour comes
        { t: VERANDA_IN.sit, pose: full(at(back - SIT_BACK, SIT)) }
    ]);
    routeK.go(1, IN.route);
    later(() => { r.open.to = 1; }, VERANDA_IN.colour);
    later(() => lids.classList.add('closed'), VERANDA_IN.blink);
    later(() => (location.href = w.href), VERANDA_IN.leave);
    wake();
}

/** Back from a place on the veranda: the eyes open sitting there, the colour goes, you get up and go back in. */
function arriveVeranda(r, at, room) {
    const back = backOf(r), sit = at(back - SIT_BACK, SIT), stand = at(0);
    cam.jump(sit);
    cam.play([
        { t: 0, pose: full(sit) },
        { t: VERANDA_OUT.colour + 300, pose: full(sit) },
        { t: VERANDA_OUT.stand, pose: full(stand) },
        { t: VERANDA_OUT.crane, pose: full(cranePose(r, room.yaw)) },
        { t: VERANDA_OUT.room, pose: full(room) }
    ], () => { story = null; cam.jump(roomPose(r)); showPanel(r); wake(); });
    later(() => lids.classList.remove('closed'), VERANDA_OUT.open);
    later(() => { r.open.to = 0; }, VERANDA_OUT.colour);
    later(() => { place = 'room'; where(); routeK.go(0, VERANDA_OUT.route); }, VERANDA_OUT.stand);
    where();
}

/** Out of a room that walked you back to its doorway: the eyes open on the threshold, you step back, the door slides shut. */
function arriveDoorway(r, at, room) {
    const sill = at(backOf(r) + SILL);
    cam.jump(sill);
    cam.play([
        { t: 0, pose: full(sill) },
        { t: DOOR_OUT.open + 250, pose: full(sill) },
        { t: DOOR_OUT.back, pose: full(at(0)) },
        { t: DOOR_OUT.rise, pose: full(at(0)) },               // the door slides shut before you turn away
        { t: DOOR_OUT.crane, pose: full(cranePose(r, room.yaw)) },
        { t: DOOR_OUT.room, pose: full(room) }
    ], () => { story = null; cam.jump(roomPose(r)); showPanel(r); wake(); });
    later(() => lids.classList.remove('closed'), DOOR_OUT.open);
    later(() => { r.open.to = 0; }, DOOR_OUT.shut);
    later(() => { place = 'room'; where(); routeK.go(0, DOOR_OUT.route); }, DOOR_OUT.rise);
    later(() => fold(r, true, 0, roomPose(r).yaw), DOOR_OUT.crane);
    where();
}

/** A click or key during the story skips to its end. */
function skipStory() {
    if (!story) return false;
    const { r, w, way } = story;
    clearLater();
    if (way === 'in') {
        if (r.tree) { paperK.go(1, STORY.blink); setTimeout(() => { rememberTree(); location.href = w.href; }, STORY.blink + 30); wake(); return true; }
        lids.classList.add('closed'); setTimeout(() => (location.href = w.href), STORY.blink); return true;
    }
    lids.classList.remove('closed'); paperK.set(0);
    r.open.set(0); routeK.set(0);
    cam.stop(); cam.jump(roomPose(r)); fold(r, true);
    story = null; place = 'room'; where(); showPanel(r);
    wake();
    return true;
}

addEventListener('pageshow', e => {
    if (!e.persisted) return;
    document.body.classList.remove('leaving');
    lids.classList.remove('closed'); paperK.set(0);
    story = null;
    if (active) { const r = roomById(active); r.open.set(0); routeK.set(0); cam.stop(); cam.jump(roomPose(r)); place = 'room'; leaveRoom(); }
});

// ── Saying where you are ────────────────────────────────────────────────
function where(override) {
    const r = active && roomById(active), name = r ? (r.work ? work(r.work).title : `Room ${r.rev}, planned`) : '';
    const p = override || place;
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
        : `${r.mats}畳 · ${(r.mats * 1.62).toFixed(1)} m²${w ? ` · ${w.tags.join(' · ')}` : ''}`;
    const img = panel.querySelector('img'), go = panel.querySelector('.in');
    img.hidden = !w; go.hidden = !w;
    go.firstChild.nodeValue = r.tree ? 'Sit by the tree ' : r.spot ? 'Sit down ' : 'Step in ';   // a tree, or a place on the veranda, has no door to step through
    if (w) img.src = w.poster;
    panel.hidden = false;
    requestAnimationFrame(() => panel.classList.add('open'));
    (w ? go : panel.querySelector('.back')).focus({ preventScroll: true });
}
function hidePanel() { panel.classList.remove('open'); panel.hidden = true; }
panel.querySelector('.in').addEventListener('click', stepIn);
panel.querySelector('.back').addEventListener('click', leaveRoom);

// ── Pointer ─────────────────────────────────────────────────────────────
const roomAt = ([x, y]) => rooms.find(r => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
let drag = null, pinchStart = null;
const touches = new Map();
canvas.addEventListener('pointerdown', e => {
    if (skipStory()) return;
    canvas.setPointerCapture(e.pointerId);
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, vx: 0, vy: 0, t: e.timeStamp, moved: false };
});
canvas.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') { ptr = { x: e.clientX, y: e.clientY }; hover(); }
    if (touches.has(e.pointerId)) touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (touches.size === 2 && place === 'house') return pinchMove();
    if (!drag || drag.id !== e.pointerId || place !== 'house') return wake();
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 6) return;
    drag.moved = true; canvas.classList.add('panning');
    const [ax, ay] = cam.unproject(drag.x, drag.y), [bx, by] = cam.unproject(e.clientX, e.clientY), dt = Math.max(1, e.timeStamp - drag.t);
    view.x -= bx - ax; view.y -= by - ay;
    drag.vx = (ax - bx) / dt; drag.vy = (ay - by) / dt;
    drag.x = e.clientX; drag.y = e.clientY; drag.t = e.timeStamp;
    clampView(); cam.jump({ x: view.x, y: view.y });
    wake();
});
canvas.addEventListener('pointerup', e => {
    touches.delete(e.pointerId); pinchStart = null;
    canvas.classList.remove('panning');
    const d = drag; drag = null;
    if (!d || d.id !== e.pointerId) return;
    if (d.moved) {
        // Let go while moving and the paper glides on, slowing to a stop.
        if (e.timeStamp - d.t < 80) { view.x += d.vx * 220; view.y += d.vy * 220; clampView(); cam.glide({ x: view.x, y: view.y }, 700, t => 1 - Math.pow(1 - t, 3)); }
        return wake();
    }
    const r = roomAt(cam.unproject(e.clientX, e.clientY));
    if (place === 'house') { if (r) visit(r.id); }
    else if (place === 'room') { if (!r) leaveRoom(); else if (r.id !== active) visit(r.id); }
});
canvas.addEventListener('pointercancel', e => { touches.delete(e.pointerId); drag = null; pinchStart = null; });
canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { ptr = null; snap = null; hot = null; hotK.to = 0; pop(null); wake(); } });
canvas.addEventListener('dblclick', () => { if (place !== 'house') return; view = { ...home }; cam.glide(housePose(), 700); wake(); });

function hover() {
    const at = cam.unproject(ptr.x, ptr.y), r = roomAt(at);
    snap = place === 'house' ? snapTo(ptr) : null;
    const info = [`ZONE ${zoneAt(ptr.x, ptr.y)} · X ${(at[0] * U).toFixed(2)}  Y ${(at[1] * U).toFixed(2)} M`];
    if (r) info.push(r.tree ? `${r.name.toUpperCase()} · 梅 PLUM TREE` : r.spot ? `${r.name.toUpperCase()} · 縁側 ON THE VERANDA` : `${r.work ? r.name.toUpperCase() : `ROOM ${r.rev} · PLANNED`} · ${r.mats}畳`);
    if (r && place === 'house') info.push(r.work ? 'CLICK TO VISIT' : 'CLICK TO LOOK');
    ptr.info = info;
    // In the house the room under the pointer pops up; in a room, others are only outlined.
    const next = place === 'house' && r ? r.id : place === 'room' && r && r.id !== active ? r.id : null;
    if (next !== hot) { hot = next; hotK.set(0); }
    hotK.to = hot ? 1 : 0;
    if (place === 'house') pop(r ? r.id : null);
    canvas.style.cursor = r && (place === 'house' || r.id !== active) ? 'pointer' : drag ? 'grabbing' : 'crosshair';
}

/** The nearest wall line to the pointer, if it's within a few pixels. */
function snapTo(p) {
    let best = null;
    for (const path of art.paths) {
        if (path.kind !== 'outer' && path.kind !== 'inner') continue;
        for (let i = 1; i < path.pts.length; i++) {
            const a = cam.project(...path.pts[i - 1]), b = cam.project(...path.pts[i]);
            const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1;
            const k = Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.y - a[1]) * dy) / L2));
            const q = [a[0] + dx * k, a[1] + dy * k], d = Math.hypot(p.x - q[0], p.y - q[1]);
            if (d < 7 && (!best || d < best.d)) best = { d, at: q };
        }
    }
    return best;
}

// Zooming the paper toward the pointer, in the house only.
function zoomAt(sx, sy, factor) {
    if (place !== 'house') return;
    const before = cam.unproject(sx, sy), z0 = view.zoom;
    view.zoom = Math.max(0.65, Math.min(3, view.zoom * factor));
    const k = z0 / view.zoom;
    view.x = before[0] + (view.x - before[0]) * k; view.y = before[1] + (view.y - before[1]) * k;
    clampView(); cam.glide(housePose(), 220, t => 1 - Math.pow(1 - t, 2)); wake();
}
canvas.addEventListener('wheel', e => { e.preventDefault(); zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016))); }, { passive: false });
function pinchMove() {
    const [a, b] = [...touches.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (pinchStart) zoomAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, d / pinchStart);
    pinchStart = d; drag = null;
}
function clampView() {
    view.x = Math.max(EXTENT.x0, Math.min(EXTENT.x1, view.x));
    view.y = Math.max(EXTENT.y0, Math.min(EXTENT.y1, view.y));
}

// ── Keys ────────────────────────────────────────────────────────────────
canvas.tabIndex = 0;
addEventListener('keydown', e => {
    if (document.body.dataset.sheet === '2') return;   // turned to the specification: the plan is face down
    if (story && !['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) { skipStory(); return; }
    if (e.target.closest && e.target.closest('input')) return;
    const onButton = e.target.closest && e.target.closest('a, button');
    const dirs = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (dirs[e.key] && place !== 'inside' && place !== 'leaving') {
        e.preventDefault();
        let [dx, dy] = dirs[e.key];
        if (cam.base) [dx, dy] = [-dy, dx];   // the plan is turned on a tall screen
        const fromId = place === 'room' ? active : hot;
        const from = roomById(fromId) || { x: 4.5, y: 2.5, w: 1, h: 1 }, c0 = [from.x + from.w / 2, from.y + from.h / 2];
        const next = rooms.filter(r => r.id !== fromId).map(r => ({ r, v: [r.x + r.w / 2 - c0[0], r.y + r.h / 2 - c0[1]] }))
            .filter(o => o.v[0] * dx + o.v[1] * dy > 0.1).sort((a, b) => Math.hypot(...a.v) - Math.hypot(...b.v))[0];
        const id = next ? next.r.id : fromId ? null : rooms.find(r => r.work).id;
        if (!id) return;
        if (place === 'room') visit(id); else { hot = id; hotK.set(0); hotK.to = 1; pop(id); wake(); }
    } else if (e.key === 'Enter' && !onButton) {
        if (place === 'house' && hot) visit(hot); else if (place === 'room') stepIn();
    } else if (e.key === 'Escape') leaveRoom();
    else if (e.key === '+' || e.key === '=') zoomAt(innerWidth / 2, innerHeight / 2, 1.25);
    else if (e.key === '-') zoomAt(innerWidth / 2, innerHeight / 2, 0.8);
});

// ── The loop ────────────────────────────────────────────────────────────
function wake() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (query.has('settle')) settleAll();   // for still pictures: every motion at its end
    let moving = cam.step(now);
    moving = dim.step(dt) || moving;
    moving = hotK.step(dt) || moving;
    moving = routeK.step(now) || moving;
    moving = paperK.step(now) || moving;
    for (const r of rooms) { moving = r.open.step(dt) || moving; for (const h of r.hinge) moving = h.step(dt) || moving; }
    // ?at=1.2 holds the drawing at that moment of drawing itself in, for looking at the motion frame by frame.
    const T = query.has('at') ? Number(query.get('at')) : calm.matches ? 99 : (now - T0) / 1000;
    render(T);
    raf = moving || T < 3.2 || story ? requestAnimationFrame(frame) : 0;
}

function settleAll() {
    for (const r of rooms) { r.open.set(r.open.to); r.hinge.forEach(h => h.set(h.to)); }
    dim.set(dim.to); hotK.set(hotK.to); routeK.set(routeK.to);
    for (const part of Object.values(cam.parts())) part.set(part.to);
}

function render(T) {
    const { w: W, h: H } = cam;
    g.clearRect(0, 0, W, H);
    // A dot every 91 cm, the mat module, faint, under everything.
    g.fillStyle = col.faint; g.globalAlpha = Math.min(1, T * 3) * 0.55;
    const step = cam.ppu * cam.zoom.v;
    if (step > 9 && cam.pitch.v < 0.05) {
        const [ox, oy] = cam.project(0, 0), x0 = ((ox % step) + step) % step, y0 = ((oy % step) + step) % step;
        for (let y = y0; y < H; y += step) for (let x = x0; x < W; x += step) g.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
    g.globalAlpha = 1;
    const fade = Math.max(0, Math.min(1, (T - 1.8) / 0.8));
    const presence = id => (id && active && id !== active ? 1 - 0.72 * dim.v : id === null ? 1 - 0.3 * dim.v : 1);
    // At night the rooms that are lived in glow a little.
    if (!sun) for (const lived of rooms.filter(r => r.work && !r.tree)) {
        const q = [[lived.x, lived.y], [lived.x + lived.w, lived.y], [lived.x + lived.w, lived.y + lived.h], [lived.x, lived.y + lived.h]].map(p => cam.project(...p));
        // Walking through the house, part of a room can be behind you: its glow is left out, not half drawn.
        if (!q.every(Boolean)) continue;
        g.beginPath(); q.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); g.globalAlpha = 0.1 * fade; g.fillStyle = col.accent; g.fill(); g.globalAlpha = 1;
    }
    drawSun(g, cam, sun, col, fade * (1 - 0.6 * dim.v));
    drawHot(g, cam, roomById(hot), hotK.v, col);
    drawPlan(g, cam, art, T, col, presence);
    drawLabels(g, cam, art, T, col, presence);
    drawCompass(g, cam, sun, col, fade * (1 - dim.v));
    if (story || routeK.v > 0) drawRoute(g, cam, routeOf(story ? story.r : roomById(active) || rooms[1]), routeK.v, col);
    const pv = popView();
    for (const r of [...rooms].sort((a, b) => pv.depth(a.x + a.w / 2, a.y + a.h / 2) - pv.depth(b.x + b.w / 2, b.y + b.h / 2))) {
        const lift = Math.max(...r.hinge.map(h => h.v));
        if (r.tree) drawTree(g, pv, r.tree, Math.min(1, lift), col, blooms);   // a tree in the garden stands up as a cut-out
        else if (!r.spot) drawStanding(g, pv, r, r.hinge.map(h => Math.max(0, h.v)), Math.max(0, r.open.v), Math.min(1, lift * 3), col);   // a place on the veranda has no walls
        if (story && story.r === r && !r.tree) drawDoorway(g, cam, doorOf(r), poster(story.w), Math.max(0, r.open.v), col);
    }
    if (story && story.r.tree && story.petals) drawPetals(g, cam, story.r.tree, (performance.now() - petalsAt) / 1000, col, story.petals === 'toward');
    // Going to the garden's work: everything but the tree goes to paper, and the tree is left alone on it.
    if (story && story.r.tree && paperK.v > 0.001) {
        g.globalAlpha = paperK.v; g.fillStyle = col.paper; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
        const r = story.r, lift = Math.max(...r.hinge.map(h => h.v));
        treeAt = drawTree(g, pv, r.tree, Math.min(1, lift), col, blooms);
    }
    if (ptr && !drag && place !== 'inside') drawCrosshair(g, cam, ptr, snap, col, ptr.info || []);
}

// How to use it, in the title block's notes: hover with a mouse, tap with a finger.
const how = document.getElementById('how');
if (how && matchMedia('(pointer: coarse)').matches) how.textContent = 'Tap · pinch';

// For checks and the console.
window.Playground = { visit, leaveRoom, stepIn, pop, skip: skipStory, get state() { return { place, active, hot, popped, story: story && story.way }; },
    get pose() { return { ...now(), base: cam.base, C: cam.C }; },
    get tree() { return treeAt && { a: [treeAt.a[0] / cam.w, treeAt.a[1] / cam.h], b: [treeAt.b[0] / cam.w, treeAt.b[1] / cam.h], w: cam.w, h: cam.h }; } };

// ── Start ───────────────────────────────────────────────────────────────
addEventListener('resize', fit);
// The inks change with the system's light, or with the light switch on the wall (lights.js).
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { col = palette(); wake(); });
addEventListener('lights', () => { col = palette(); wake(); });
setInterval(() => { sun = sunNow(); wake(); }, 60000);
document.fonts.ready.then(() => { if (!query.has('t') && !drawnBefore) T0 = performance.now() + 120; wake(); });
fit();
where();
if (query.has('t')) T0 = performance.now() - Number(query.get('t')) * 1000;
if (query.has('from')) arriveFrom(query.get('from'));
else if (query.has('focus')) setTimeout(() => visit(query.get('focus')), 50);
else if (query.has('pop')) setTimeout(() => { hot = query.get('pop'); hotK.to = 1; pop(hot); }, 50);
