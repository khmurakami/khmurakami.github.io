// The shots: each one a camera move over the world (world.js) and what moves in it, in
// seconds from the shot's start. A shot is { dur, at(t) → frame, cues: [[t, name]] }, and a
// frame is the camera ({ C, T, fov, roll }), the scenes to draw, and what the page lays over
// them (the nameboard's lettering, the cab's windows, the map). Shots are cut together the way
// a film is: each has its own angle, and coming home plays them back the other way.
import { P, lerp, lerpP, ease, easeOut, easeIn } from './ink.js?v=47a2b6c11d';
import { station, crossing, train, aboard, doorAt, SITE, CAR } from './world.js?v=ea72b09816';

const world = station();
const still = { down: 0, lamp: -1 };
const cross = ({ down, lamp } = still) => crossing(down, lamp);
const k = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
/** The crossing ringing: lamps turn about, arms down over a second and a half from `from`. */
const ringing = (t, from = 0, up = Infinity) => ({ lamp: Math.floor(t / 0.43) % 2, down: ease(k(t, from + 0.6, from + 2.1)) * (1 - ease(k(t, up, up + 1.5))) });

// Where you stand, out of the house's front door, looking down the path to the line.
const DOORSTEP = { C: P(-40, 1.6, 40.2), T: P(-41.5, 0.9, 8), fov: 64 };
// High over the site, behind the house: the house below, the station and the line beyond it.
const HIGH = { C: P(-82, 58, 104), T: P(-16, 0, 14), fov: 48 };
const move = (a, b, t, e = ease) => { const s = e(t); return { C: lerpP(a.C, b.C, s), T: lerpP(a.T, b.T, s), fov: lerp(a.fov, b.fov, s) }; };

/** 1. Out of the front door, and the camera cranes up over the roof; the site inks in below, a train far off. */
export const crane = {
    dur: 4.6, name: 'crane',
    say: 'Out of the front door: the camera cranes up over the roof. The path, the street, the line and the station lie below, and a train is coming, far off.',
    at: t => ({ cam: move(DOORSTEP, HIGH, k(t, 0.5, 4.6)), scenes: [world, cross(), train(-380 + t * 14)] })
};

/** 2. Down onto the platform at eye height, looking down the line: the crossing rings, its arms come down. */
export const line = {
    dur: 4, name: 'line',
    say: 'On the platform, looking down the line. The crossing rings, its lamps swinging red, and its arms come down.',
    cues: [[0.2, 'bell']],
    at: t => ({ cam: { C: P(26 - t * 0.6, 2.65, 3.1), T: P(-100, 2.2, -0.3 + t * 0.05), fov: 48 - t * 2 }, scenes: [world, cross(ringing(t))] })
};

/** 3. Head on: a long lens, low by the platform edge, the train coming straight on. */
export const headOn = {
    dur: 3.2, name: 'head-on',
    say: 'The train comes out of the distance straight at you: two big cab windows, the destination blind, the stripe, the headlamps lit.',
    cues: [[0, 'rumble']],
    at: t => {
        const head = lerp(-170, -48, easeOut(k(t, 0, 3.4)));
        return { cam: { C: P(18, 1.5, 2.6), T: P(head - 4, 2.5, 0), fov: lerp(15, 22, ease(t / 3.2)) }, scenes: [world, cross(ringing(t + 4)), train(head)], lamps: head };
    }
};

/** 4. Sliding in: low along the platform edge as the cars run past and stop at the mark. */
export const slideIn = {
    dur: 4, name: 'slide-in',
    say: 'Low at the platform edge, the cars slide past, the brakes let out their breath, and the train stops at its mark.',
    cues: [[1.6, 'hiss'], [2.8, 'quiet']],
    at: t => {
        const s = easeOut(k(t, 0, 3.6)), head = lerp(-40, SITE.stop, s);
        return { cam: { C: P(36, 1.75, 3.4), T: P(lerp(-8, 4, s), 2.4, 0.2), fov: 64 }, scenes: [world, cross(ringing(t + 7.2, 0, 2.8)), train(head)], speed: 1 - s };
    }
};

/** 5. In close at the middle door: its leaves slide apart, the chime sounds. Then it waits for you. */
export const doors = {
    dur: 2.2, name: 'doors',
    say: 'In close on the middle door: its two leaves slide apart, and a chime sounds. Step aboard.',
    cues: [[0.5, 'doors']],
    at: t => {
        const c = doorAt(SITE.stop), open = easeOut(k(t, 0.5, 1.3));
        return { cam: { C: P(c + 2.6 - t * 0.2, 2.6, 6.2 - t * 0.3), T: P(c - 0.4, 2.2, 0), fov: 50 }, scenes: [world, cross(), train(SITE.stop, { open })], door: c };
    }
};

/** 6. Aboard, at one end of the car, looking down it; the train pulls away, and the camera pushes in to the map over the far door. */
export const inside = {
    dur: 3.6, name: 'aboard',
    say: 'Aboard, looking down the car: the long seats, the straps swaying as it pulls away, and over the far door, the map of the line.',
    cues: [[0.3, 'shut'], [1.4, 'joint'], [2.3, 'joint'], [3.1, 'joint']],
    at: t => {
        const go = easeIn(k(t, 0.6, 3.6)), push = ease(k(t, 1.2, 3.6));
        const { S, map } = aboard(Math.sin(t * 2.2) * 0.06 * go + 0.04 * go, t > 0.8 ? (t - 0.8) * (0.4 + go * 1.6) : null);
        return {
            cam: { C: lerpP(P(0.6, 1.55, 0.35), P(16.5, 1.95, 0), push), T: lerpP(P(CAR, 1.6, -0.05), P(CAR, 2.08, 0), push), fov: lerp(74, 52, push), roll: Math.sin(t * 2.2) * 0.006 * go },
            scenes: [S], map
        };
    }
};

/** The cab, between stops: over the driver's shoulder, the line coming at you, braking into the platform. */
export function ride(far = false) {
    // At 40 m/s, and then braking over the last 80 m, to stand with the nose at the stop mark.
    const v = 40, brake = 4, run = far ? 4 : 2.2, stand = SITE.stop - 1.4;
    const start = stand - v * run - (v * brake) / 2;
    const xAt = t => (t < run ? start + v * t : start + v * run + v * (t - run) - (v * (t - run) ** 2) / (2 * brake));
    return {
        dur: run + brake, name: 'ride',
        say: 'In the cab, over the driver\'s shoulder: the rails running to a point, the poles ticking past, the next platform coming up.',
        cues: [[run + 0.4, 'hiss']],
        at: t => {
            const x = xAt(Math.min(t, run + brake)), shake = t < run + brake - 0.3 ? Math.sin(t * 17) * 0.012 : 0;
            return { cam: { C: P(x, 3.2 + shake, -0.45), T: P(x + 60, 2.4, -0.2), fov: 62, roll: shake * 0.3 }, scenes: [world, cross(ringing(t + 2))], cab: true, x, speed: t < run ? 1 : 1 - (t - run) / brake };
        }
    };
}

/** 9. At the stop: the nameboard large in front, the train stood behind it, its doors open on the piece. */
export const stop = {
    dur: 2.6, name: 'stop',
    say: 'The train stands at the stop. The nameboard says where you are; through the open doors, the piece.',
    cues: [[0.4, 'doors']],
    at: t => {
        const open = easeOut(k(t, 0.4, 1.2)), s = ease(k(t, 0, 2.6));
        return { cam: { C: P(lerp(11, 9.5, s), 2.3, lerp(12.5, 11.2, s)), T: P(lerp(6, 4.5, s), 2.1, 1.2), fov: 46 }, scenes: [world, cross(), train(SITE.stop, { open })], board: true, door: doorAt(SITE.stop) };
    }
};

/** 10. Home: the train pulls out behind you; the camera rises off the platform, over the roof, and comes down at the front door. */
export const home = {
    dur: 5.6, name: 'home',
    say: 'Home. The train pulls out, and you walk up the path; the camera rises over the site and comes down at the front door.',
    cues: [[0.2, 'away']],
    at: t => {
        const head = SITE.stop + 160 * easeIn(k(t, 0, 3.2));
        const PLATFORM = { C: P(-20, 2.7, 6.4), T: P(30, 2.4, 0), fov: 54 };
        const AT_DOOR = { C: P(-40, 1.7, 30), T: P(-40, 1.5, 41), fov: 54 };
        const cam = t < 2.4 ? move(PLATFORM, HIGH, k(t, 0.8, 2.4) * 0.5, easeIn) : move(move(PLATFORM, HIGH, 0.5, easeIn), AT_DOOR, k(t, 2.4, 5.6), easeOut);
        return { cam, scenes: [world, cross(), train(head, { open: 0 })] };
    }
};

/** For the corner's Back to the house, from wherever you are: up off the site and down at the front door. */
export const back = {
    dur: 3, name: 'back',
    say: 'Back up the path to the house.',
    at: t => ({ cam: move(HIGH, { C: P(-40, 1.7, 30), T: P(-40, 1.5, 41), fov: 54 }, k(t, 0, 3)), scenes: [world, cross()] })
};

export const ARRIVE = [crane, line, headOn, slideIn, doors];
