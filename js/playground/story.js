// Stepping in and out of a work: the storyboards, played on the camera. See plan.js for the
// house this is part of; it hands over what the story needs to move (the camera, the rooms, the
// state, the drawing's dials) and what it calls back (to fold walls, show the panel, say where).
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

/** The stories for one house. Returns stepIn, arriveFrom (back from a work) and skipStory. */
export function storiesFor(h) {
    const { cam, rooms, roomById, work, state, calm, lids, routeK, paperK, dim, poster, poses: p } = h;
    const { later, clearLater, wake, where, showPanel, hidePanel, fold, leaveRoom, door, foley } = h;   // door, foley: sounds (foley.js)
    const { roomPose, eyePose, cranePose, gardenPose, full, now, around, backOf, SIT, SILL, SIT_BACK } = p;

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

    const STORY = { blink: 350 };

    if (document.documentElement.classList.contains('from-room')) { lids.classList.add('closed'); document.documentElement.classList.remove('from-room'); }

    // You walk the same way out to the veranda, but there's nothing to open: you sit on its
    // edge with your feet over the moss, the plum lets go of its petals and they drift across
    // to you, you lean up into the branch, and the drawing goes to bare paper, the paper the
    // branch is painted on. Coming back, the paper gives way to the branch, the petals fall
    // away under the tree, and you get up and walk back in. Milliseconds, as IN and OUT are.
    const GARDEN_IN = { crane: 1100, edge: 1900, sit: 2800, petals: 2500, lean: 4300, wash: 3700, leave: 4700, route: 1400 };

    const GARDEN_OUT = { clear: 150, sit: 1500, stand: 2400, crane: 3300, room: 4400, route: 1300 };

    const wash = document.getElementById('wash');

    // Back from the garden, it starts as the tree alone on paper, where the research page left it.
    if (document.documentElement.classList.contains('from-garden')) {
        paperK.set(1); lids.classList.remove('closed');
        wash.style.transition = 'none'; document.documentElement.classList.remove('from-garden');
        requestAnimationFrame(() => requestAnimationFrame(() => (wash.style.transition = '')));
    }

    /** Where the tree is on this screen, for the research page to take it up from (as fractions of the screen). */
    function rememberTree() {
        if (!state.treeAt) return;
        const { a, b } = state.treeAt;
        try { sessionStorage.setItem('plum-at', JSON.stringify({ a: [a[0] / cam.w, a[1] / cam.h], b: [b[0] / cam.w, b[1] / cam.h], w: cam.w, h: cam.h })); } catch { /* fine */ }
    }

    // Out along the same way, through the middle room. Standing in it, looking out through its
    // open shoji, the garden between the two posts comes into colour, the way the work sees it;
    // you step out onto the boards, sit down on the cushion, and blink. Coming back, your eyes open sitting there, the
    // colour goes back to drawing, and you get up and go in.
    const VERANDA_IN = { stand: 1900, colour: 2150, sit: 3700, blink: 3750, leave: 4120 };

    const VERANDA_OUT = { open: 120, colour: 750, stand: 1800, crane: 2700, room: 3800, route: 1300 };

    function stepGarden(r, w) {
        state.story = { r, w, way: 'in' };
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
        later(() => { state.petalsAt = performance.now(); state.story.petals = 'toward'; foley('breeze'); }, GARDEN_IN.petals);   // the wind brings them
        later(() => paperK.go(1, GARDEN_IN.leave - GARDEN_IN.wash - 100), GARDEN_IN.wash);
        later(() => { rememberTree(); location.href = w.href; }, GARDEN_IN.leave);
        wake();
    }

    function arriveGarden(r, w) {
        state.story = { r, w, way: 'out', petals: 'away' };
        state.place = 'inside'; routeK.set(1);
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
        ], () => { state.story = null; cam.jump(roomPose(r)); showPanel(r); wake(); });
        later(() => { paperK.go(0, 1100); state.petalsAt = performance.now(); }, GARDEN_OUT.clear);
        later(() => { state.place = 'room'; where(); routeK.go(0, GARDEN_OUT.route); }, GARDEN_OUT.stand);
        later(() => fold(r, true, 0, roomPose(r).yaw), GARDEN_OUT.crane);
        where();
    }

    function stepIn() {
        const r = state.active && roomById(state.active), w = r && r.work && work(r.work);
        if (!w || state.place !== 'room') return;
        window.Links.visit(w.href, () => enter(r, w));
    }

    function enter(r, w) {
        clearLater();
        state.place = 'inside'; where();
        hidePanel();
        try { sessionStorage.setItem('entering', w.id); } catch { /* fine */ }
        // The plan as you left it (panned, zoomed), so coming back out you find it the same.
        try { sessionStorage.setItem('plan-view', JSON.stringify({ ...state.view, w: innerWidth, h: innerHeight })); } catch { /* fine */ }
        if (calm.matches) { document.body.classList.add('leaving'); setTimeout(() => (location.href = w.href), 300); return; }
        if (r.tree) { stepGarden(r, w); return; }
        poster(w);
        state.story = { r, w, way: 'in' };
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
        later(() => { r.open.to = 1; door(); }, IN.open);
        later(() => lids.classList.add('closed'), w.doorway ? DOOR_IN.blink : IN.blink);
        later(() => (location.href = w.href), w.doorway ? DOOR_IN.leave : IN.leave);
        wake();
    }

    /** Coming back out of a work (?from=id): open the eyes inside it, stand, step back out, the door slides shut, and up into the plan. */
    function arriveFrom(id) {
        const r = roomById(id), w = r && r.work && work(r.work);
        history.replaceState(null, '', location.pathname);
        state.T0 = performance.now() - 99000;
        // Back where you'd panned and zoomed the plan to, if the screen is the one you left from.
        try {
            const v = JSON.parse(sessionStorage.getItem('plan-view') || 'null');
            sessionStorage.removeItem('plan-view');
            if (v && v.w === innerWidth && v.h === innerHeight && [v.x, v.y, v.zoom].every(Number.isFinite)) state.view = { x: v.x, y: v.y, zoom: Math.max(0.65, Math.min(3, v.zoom)) };
        } catch { /* fine: the plan as it first lay */ }
        if (!r) { lids.classList.remove('closed'); return; }
        state.active = id; dim.set(1);
        if (!w || calm.matches) { lids.classList.remove('closed'); paperK.set(0); state.place = 'room'; cam.jump(roomPose(r)); fold(r, true); showPanel(r); where(); return; }
        if (r.tree) { arriveGarden(r, w); return; }
        poster(w);
        state.story = { r, w, way: 'out' };
        state.place = 'inside'; r.open.set(1); routeK.set(1);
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
        ], () => { state.story = null; cam.jump(roomPose(r)); showPanel(r); wake(); });
        later(() => lids.classList.remove('closed'), OUT.open);
        later(() => { r.open.to = 0; door(); }, OUT.shut);
        later(() => { state.place = 'room'; where(); routeK.go(0, OUT.route); }, OUT.rise);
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
        ], () => { state.story = null; cam.jump(roomPose(r)); showPanel(r); wake(); });
        later(() => lids.classList.remove('closed'), VERANDA_OUT.open);
        later(() => { r.open.to = 0; }, VERANDA_OUT.colour);
        later(() => { state.place = 'room'; where(); routeK.go(0, VERANDA_OUT.route); }, VERANDA_OUT.stand);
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
        ], () => { state.story = null; cam.jump(roomPose(r)); showPanel(r); wake(); });
        later(() => lids.classList.remove('closed'), DOOR_OUT.open);
        later(() => { r.open.to = 0; door(); }, DOOR_OUT.shut);
        later(() => { state.place = 'room'; where(); routeK.go(0, DOOR_OUT.route); }, DOOR_OUT.rise);
        later(() => fold(r, true, 0, roomPose(r).yaw), DOOR_OUT.crane);
        where();
    }

    /** A click or key during the story skips to its end. */
    function skipStory() {
        if (!state.story) return false;
        const { r, w, way } = state.story;
        clearLater();
        if (way === 'in') {
            if (state.story.going) return true;   // already on its way: a second click waits with it
            state.story.going = true;
            if (r.tree) { paperK.go(1, STORY.blink); setTimeout(() => { rememberTree(); location.href = w.href; }, STORY.blink + 30); wake(); return true; }
            lids.classList.add('closed'); setTimeout(() => (location.href = w.href), STORY.blink); return true;
        }
        lids.classList.remove('closed'); paperK.set(0);
        r.open.set(0); routeK.set(0);
        cam.stop(); cam.jump(roomPose(r)); fold(r, true);
        state.story = null; state.place = 'room'; where(); showPanel(r);
        wake();
        return true;
    }

    addEventListener('pageshow', e => {
        if (!e.persisted) return;
        try { sessionStorage.removeItem('plan-view'); } catch { /* fine */ }
        document.body.classList.remove('leaving');
        lids.classList.remove('closed'); paperK.set(0);
        state.story = null;
        if (state.active) { const r = roomById(state.active); r.open.set(0); routeK.set(0); cam.stop(); cam.jump(roomPose(r)); state.place = 'room'; leaveRoom(); }
    });

    return { stepIn, arriveFrom, skipStory };
}
