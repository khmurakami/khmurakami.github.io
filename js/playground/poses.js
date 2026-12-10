// Where the camera stands, for each place in the house: over the whole plan, over a room,
// before a door (standing or sitting), high on the way there, by the plum tree, on the veranda;
// and the way you walk to a door. The house and the camera are handed in; nothing is drawn here.
import { HOUSE, WALL_H } from './house.js?v=52cfbd8d5b';
import { doorOf as doorAt } from './geometry.js?v=83229123cd';
import { FAR } from './camera.js?v=61b0026945';

/**
 * The poses for one house: `cam` the camera, `rooms` its places, `state` where things stand
 * (its view and middle are read), `calm` the reduced-motion query, `tall()` whether the screen is tall.
 */
export function posesFor({ cam, rooms, state, calm, tall }) {
    // On a tall screen the plan sits high, above the title block; eye-level shots are centred.
    const planCy = () => state.middle.cy;

    const housePose = () => ({ x: state.view.x, y: state.view.y, zoom: state.view.zoom, pitch: 0, yaw: 0, cy: planCy() });

    function roomPose(r) {
        // The room fills a good part of the screen, tipped up so its walls read, the house still around it.
        const span = tall() ? r.h : r.w, z = Math.min(2, (cam.w * (tall() ? 0.55 : 0.27)) / (span * cam.ppu));
        return { cy: planCy(), x: r.x + r.w / 2, y: r.y + r.h * 0.4, zoom: z, pitch: calm.matches ? 0 : 0.6, yaw: calm.matches ? 0 : -0.08 };
    }

    const SILL = 0.12;              // a step past the door's track: the doorway's picture fills the eyes

    const EYE = 1.6, SIT = 0.95;    // eye height standing and sitting, in u (1.45 m, 0.86 m)

    const BACK = 3.3;               // how far back from the door you stand to see it framed in its wall

    const backOf = r => doorAt(r).back ?? BACK;   // a view from the veranda is seen from close to its edge

    // A door's half-width and height; a view is the whole opening between two veranda posts, up to the eaves.
    const doorOf = r => ({ ...doorAt(r), ...(r.view ? { half: 1.18, h: WALL_H * 0.88, fade: !!r.spot } : { half: 0.92, h: WALL_H }) });

    /**
     * The way to a room's door, as you'd walk it: in at the entry and along the corridor.
     * A room whose door opens off a neighbour is reached through the neighbour: in by its
     * door, along its north side and down its far side, clear of what's on its floor.
     */
    function routeOf(r) {
        const d = doorAt(r), start = [HOUSE.entry.x - 0.6, HOUSE.entry.y];
        // Out of the house: from the middle of the corridor, back along it to the front door.
        if (d.side === 'gate') return [[HOUSE.w * 0.3, HOUSE.entry.y], [d.x + 0.05, d.y]];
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

    const SIT_BACK = 0.42;                       // how far back from the edge you sit, on the cushion

    return { planCy, housePose, roomPose, backOf, doorOf, routeOf, eyePose, cranePose, full, now, around, lookPose, gardenPose, EYE, SIT, SILL, SIT_BACK };
}
