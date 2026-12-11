// The visitor's hands on the plan: hovering and the drafting crosshair, dragging and flinging
// the paper, zooming with the wheel or a pinch, clicking a room, turning the sound dial, and the
// keys (arrows between rooms, Enter in, Escape out, + and - to zoom, M for sound off or on).
// Part of plan.js, which hands over the house.
import { focusBox, KEYWALK } from './draw.js?v=f1a59e6f90';
import { WORKS } from './works.js?v=628670fb8e';
import { U, HOUSE } from './house.js?v=963db3e4c2';

/** The tour round the works: how long it stays at each (ms). */
export const TOUR = { each: 2800 };

/** How long a finger rests on a room before it stands up (ms). */
export const LONG_PRESS = 450;

export function handsOn(h) {
    const { canvas, cam, art, rooms, roomById, state, hotK, extent: EXTENT, zoneAt, housePose } = h;
    const { visit, leaveRoom, stepIn, pop, skipStory, skipEntrance, wake, calm, foley, tap, where, setLevel, toggleSound, level } = h;

    function roomAt(sx, sy, [x, y] = cam.unproject(sx, sy)) {
        if (state.place === 'house') {
            const label = state.labelTargets.find(t => Math.abs(sx - t.x) <= t.halfWidth && Math.abs(sy - t.y) <= t.halfHeight);
            if (label) return roomById(label.id);
        }
        return rooms.find(r => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
    }
    // The compass, with the sun's path round it: pressing it puts everything back as it was.
    const C = HOUSE.compass, onCompass = ([x, y]) => Math.hypot(x - C.x, y - C.y) < C.r * 1.5;
    // The sound dial below it: pressed, the sound goes off (or back on); dragged round, it's turned
    // up or down. Never smaller to a finger than about 22 px round.
    const DL = HOUSE.dial, onDial = ([x, y]) => Math.hypot(x - DL.x, y - DL.y) < Math.max(DL.r * 1.6, 22 / (cam.ppu * cam.zoom.v));
    /** The level the dial is turned to with the pointer at (sx, sy): its angle round from the stop, on the screen (draw.js keeps the dial upright there); in the gap at its foot, the nearer end. */
    function dialAt(sx, sy) {
        const [cx, cy] = cam.project(DL.x, DL.y), a = Math.atan2(sx - cx, cy - sy), k = (a / Math.PI + 0.75) / 1.5;
        return k < 0 || k > 1 ? (level() > 0.5 ? 1 : 0) : Math.round(k * 20) / 20;
    }

    /** Back to the plan as it first lay: out of any room, the paper unpanned and unzoomed. */
    function recentre(spin = true) {
        // The needle whirls and ink rings out across the sheet as it all comes home (draw.js), with a knock of wood.
        if (spin && !calm.matches) { state.spunAt = performance.now(); foley('clack'); }
        state.view = { ...state.home };
        state.hot = null; hotK.to = 0; pop(null);
        if (state.place === 'room') leaveRoom();
        else if (state.place === 'house') cam.glide(housePose(), 700);
        wake();
    }

    let pinchStart = null;

    const touches = new Map();

    addEventListener('pointerdown', e => { if (!(e.target.closest && e.target.closest('.tour'))) stopTour(); }, true);
    canvas.addEventListener('pointerdown', e => {
        if (skipStory() || skipEntrance()) return;
        canvas.setPointerCapture(e.pointerId);
        if (state.place === 'house' && !touches.size && onDial(cam.unproject(e.clientX, e.clientY))) { state.dial = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false }; return; }
        touches.set(e.pointerId, [e.clientX, e.clientY]);
        state.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, vx: 0, vy: 0, t: e.timeStamp, moved: false };
        // A finger has no hover: held still on a room for a moment, the room stands up as if
        // hovered, and stays up when the finger lifts (a tap elsewhere lets it down).
        if (e.pointerType !== 'mouse' && state.place === 'house') {
            const d = state.drag;
            d.hold = setTimeout(() => {
                if (state.drag !== d || d.moved || touches.size !== 1) return;
                const r = roomAt(d.x, d.y);
                if (!r) return;
                d.held = true; state.hot = r.id; hotK.set(0); hotK.to = 1; pop(r.id); tap(10); wake();
            }, LONG_PRESS);
        }
    });

    canvas.addEventListener('pointermove', e => {
        if (e.pointerType === 'mouse') { state.ptr = { x: e.clientX, y: e.clientY }; state.keyed = false; hover(); }
        const d = state.dial;
        if (d && d.id === e.pointerId) {
            if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
            d.moved = true; setLevel(dialAt(e.clientX, e.clientY)); return;
        }
        if (touches.has(e.pointerId)) touches.set(e.pointerId, [e.clientX, e.clientY]);
        if (touches.size === 2 && state.place === 'house') return pinchMove();
        if (!state.drag || state.drag.id !== e.pointerId || state.place !== 'house') return wake();
        const dx = e.clientX - state.drag.x, dy = e.clientY - state.drag.y;
        if (!state.drag.moved && Math.hypot(dx, dy) < 6) return;
        state.drag.moved = true; clearTimeout(state.drag.hold); canvas.classList.add('panning');
        const [ax, ay] = cam.unproject(state.drag.x, state.drag.y), [bx, by] = cam.unproject(e.clientX, e.clientY), dt = Math.max(1, e.timeStamp - state.drag.t);
        state.view.x -= bx - ax; state.view.y -= by - ay;
        state.drag.vx = (ax - bx) / dt; state.drag.vy = (ay - by) / dt;
        state.drag.x = e.clientX; state.drag.y = e.clientY; state.drag.t = e.timeStamp;
        clampView(); cam.jump({ x: state.view.x, y: state.view.y });
        wake();
    });

    canvas.addEventListener('pointerup', e => {
        if (state.dial && state.dial.id === e.pointerId) { const d = state.dial; state.dial = null; if (!d.moved) toggleSound(); if (e.pointerType === 'mouse' && state.ptr) hover(); return; }
        touches.delete(e.pointerId); pinchStart = null;
        canvas.classList.remove('panning');
        const d = state.drag; state.drag = null;
        if (!d || d.id !== e.pointerId) return;
        clearTimeout(d.hold);
        if (d.held) return wake();
        if (d.moved) {
            // Let go while moving and the paper glides on, slowing to a stop.
            if (e.timeStamp - d.t < 80) { state.view.x += d.vx * 220; state.view.y += d.vy * 220; clampView(); cam.glide({ x: state.view.x, y: state.view.y }, 700, t => 1 - Math.pow(1 - t, 3)); }
            return wake();
        }
        const at = cam.unproject(e.clientX, e.clientY), r = roomAt(e.clientX, e.clientY, at);
        if (!r && onCompass(at)) return recentre();
        if (state.place === 'house') { if (r) visit(r.id); else if (state.hot && e.pointerType !== 'mouse') { state.hot = null; hotK.to = 0; pop(null); wake(); } }
        else if (state.place === 'room') { if (!r) leaveRoom(); else if (r.id !== state.active) visit(r.id); }
    });

    canvas.addEventListener('pointercancel', e => { touches.delete(e.pointerId); if (state.drag) clearTimeout(state.drag.hold); state.drag = null; state.dial = null; pinchStart = null; });

    canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { state.ptr = null; state.snap = null; state.hot = null; hotK.to = 0; pop(null); wake(); } });

    canvas.addEventListener('dblclick', () => { if (state.place === 'house') recentre(false); });

    function hover() {
        const at = cam.unproject(state.ptr.x, state.ptr.y), r = roomAt(state.ptr.x, state.ptr.y, at);
        state.snap = state.place === 'house' ? snapTo(state.ptr) : null;
        const info = [`ZONE ${zoneAt(state.ptr.x, state.ptr.y)} · X ${(at[0] * U).toFixed(2)}  Y ${(at[1] * U).toFixed(2)} M`];
        if (r) info.push(r.tree ? `${r.name.toUpperCase()} · 梅 PLUM TREE` : r.spot ? `${r.name.toUpperCase()} · 縁側 ON THE VERANDA` : r.gate ? `${r.name.toUpperCase()} · 駅 OUT THE FRONT DOOR` : `${r.work ? r.name.toUpperCase() : `ROOM ${r.rev} · PLANNED`} · ${r.mats}畳`);
        if (r && state.place === 'house') info.push(r.work ? 'CLICK TO VISIT' : 'CLICK TO LOOK');
        const dialed = !r && state.place === 'house' && onDial(at);
        if (dialed) info.push(`音 SOUND · ${Math.round(level() * 10) || 'OFF'}`, `CLICK FOR ${level() ? 'OFF' : 'ON'} · DRAG ROUND TO TURN`);
        state.ptr.info = info;
        // In the house the room under the pointer pops up; in a room, others are only outlined.
        const next = state.place === 'house' && r ? r.id : state.place === 'room' && r && r.id !== state.active ? r.id : null;
        if (next !== state.hot) { state.hot = next; hotK.set(0); }
        hotK.to = state.hot ? 1 : 0;
        if (state.place === 'house') pop(r ? r.id : null);
        canvas.style.cursor = (r && (state.place === 'house' || r.id !== state.active)) || (!r && onCompass(at)) || dialed || state.dial ? 'pointer' : state.drag ? 'grabbing' : 'crosshair';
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
        if (state.place !== 'house') return;
        const before = cam.unproject(sx, sy), z0 = state.view.zoom;
        state.view.zoom = Math.max(0.65, Math.min(3, state.view.zoom * factor));
        const k = z0 / state.view.zoom;
        state.view.x = before[0] + (state.view.x - before[0]) * k; state.view.y = before[1] + (state.view.y - before[1]) * k;
        clampView(); cam.glide(housePose(), 220, t => 1 - Math.pow(1 - t, 2)); wake();
    }

    canvas.addEventListener('wheel', e => { e.preventDefault(); zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016))); }, { passive: false });

    function pinchMove() {
        const [a, b] = [...touches.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinchStart) zoomAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, d / pinchStart);
        pinchStart = d; state.drag = null;
    }

    function clampView() {
        state.view.x = Math.max(EXTENT.x0, Math.min(EXTENT.x1, state.view.x));
        state.view.y = Math.max(EXTENT.y0, Math.min(EXTENT.y1, state.view.y));
    }

    canvas.tabIndex = 0;

    /** A move: the ring slides over to the room, footsteps cross the plan behind it, and it stands up. */
    function walkTo(id) {
        const was = roomById(state.hot), to = roomById(id), mid = r => [r.x + r.w / 2, r.y + r.h / 2];
        state.keyed = true;
        state.walk = { at: performance.now(), from: was ? focusBox(was) : null, a: was ? mid(was) : null, b: mid(to) };
        stepSounds(was ? Math.hypot(mid(to)[0] - mid(was)[0], mid(to)[1] - mid(was)[1]) : 0);
        state.hot = id; hotK.set(0); hotK.to = 1; pop(id); say(to); wake();
    }

    // The tour: the house walks you round its works, A, B and C, each standing up in turn with
    // its name in the title block, then lets you go. Any click or key ends it where it is.
    const here = document.getElementById('here');
    let touring = [];
    function stopTour() {
        if (!touring.length) return false;
        touring.forEach(clearTimeout); touring = [];
        document.body.classList.remove('touring');
        where();
        return true;
    }
    function tour() {
        if (state.place !== 'house') return;
        stopTour();
        const stops = rooms.filter(r => r.work).sort((a, b) => a.rev.localeCompare(b.rev));
        document.body.classList.add('touring');
        stops.forEach((r, i) => touring.push(setTimeout(() => {
            if (state.place !== 'house') { stopTour(); return; }
            walkTo(r.id);
            const w = WORKS.find(x => x.id === r.work);
            if (here) here.textContent = `${r.rev} · ${w ? w.title : r.name} · ${i + 1} / ${stops.length}`;
            if (said && w) said.textContent = `${w.title}. ${w.line}`;
        }, 300 + i * TOUR.each)));
        touring.push(setTimeout(() => { if (state.place !== 'house') { stopTour(); return; } state.hot = null; hotK.to = 0; pop(null); state.keyed = false; stopTour(); wake(); }, 300 + stops.length * TOUR.each));
    }

    // Footfalls for a walk of `L` u: one for each print drawn (draw.js), the first one at once.
    let stepTimers = [];
    function stepSounds(L) {
        stepTimers.forEach(clearTimeout);
        const n = L < 0.5 ? 1 : Math.max(3, Math.min(9, Math.round(L / 0.55))) - 1;
        stepTimers = Array.from({ length: n }, (_, i) => setTimeout(() => foley('step'), (n === 1 ? 0 : ((i + 1) / (n + 1)) * KEYWALK.steps * 1000)));
    }

    // Moving through the house by keyboard, the room you're on is said aloud to a screen reader.
    const said = document.getElementById('said');
    function say(r) {
        if (!said || !r) return;
        said.textContent = r.tree ? `${r.name}: the plum tree in the garden, revision ${r.rev}. Enter to go to it.`
            : r.spot ? `${r.name}: on the veranda, revision ${r.rev}. Enter to go to it.`
            : r.gate ? `${r.name}: out of the front door and down the path, revision ${r.rev}. Enter to go to it.`
            : r.work ? `${r.name}: ${r.mats} mats, revision ${r.rev}. Enter to go to it.`
            : `Room ${r.rev}: ${r.mats} mats, planned. Enter to look.`;
    }

    addEventListener('keydown', e => {
        if (document.body.dataset.sheet === '2') return;   // turned to the specification: the plan is face down
        if (state.story && !['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) { skipStory(); return; }
        if (!['Shift', 'Control', 'Alt', 'Meta', 'Tab'].includes(e.key) && skipEntrance()) return;
        if (!['Shift', 'Control', 'Alt', 'Meta', 'Tab', 'Enter', ' '].includes(e.key) && stopTour()) return;
        if (e.target.closest && e.target.closest('input')) return;
        const onButton = e.target.closest && e.target.closest('a, button');
        const dirs = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
        if (dirs[e.key] && state.place !== 'inside' && state.place !== 'leaving') {
            e.preventDefault();
            let [dx, dy] = dirs[e.key];
            if (cam.base) [dx, dy] = [-dy, dx];   // the plan is turned on a tall screen
            const fromId = state.place === 'room' ? state.active : state.hot;
            const from = roomById(fromId) || { x: 4.5, y: 2.5, w: 1, h: 1 }, c0 = [from.x + from.w / 2, from.y + from.h / 2];
            const next = rooms.filter(r => r.id !== fromId).map(r => ({ r, v: [r.x + r.w / 2 - c0[0], r.y + r.h / 2 - c0[1]] }))
                .filter(o => o.v[0] * dx + o.v[1] * dy > 0.1).sort((a, b) => Math.hypot(...a.v) - Math.hypot(...b.v))[0];
            const id = next ? next.r.id : fromId ? null : rooms.find(r => r.work).id;
            state.keyed = true;
            // No room that way: you walk into the wall, and the ring shakes (draw.js).
            if (!id) { state.bumpAt = performance.now(); foley('bump'); wake(); return; }
            if (state.place === 'room') { visit(id); return; }
            walkTo(id);
        } else if (e.key === 'Enter' && !onButton) {
            if (state.place === 'house' && state.hot) visit(state.hot); else if (state.place === 'room') stepIn();
        } else if (e.key === 'Escape') leaveRoom();
        else if ((e.key === 'm' || e.key === 'M') && !e.ctrlKey && !e.metaKey && !e.altKey) toggleSound();   // M, as most games have it: sound off, or back on
        else if (e.key === '+' || e.key === '=') zoomAt(innerWidth / 2, innerHeight / 2, 1.25);
        else if (e.key === '-') zoomAt(innerWidth / 2, innerHeight / 2, 0.8);
    });

    return { tour };
}
