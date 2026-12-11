// The station's world, in metres, as flat inked shapes (ink.js): the line, the platform under its
// canopy, the poles that carry the wire, the level crossing, the nameboard, the little station
// building, the house up the path; and the train, two cars of a plain local train. The track runs
// along x, the platform is on its +z side, and the house stands back from it, up the path.
import { P, Scene } from './ink.js?v=47a2b6c11d';
import { TRAIN, panes } from '../train.js?v=c7043a730d';

/** Where things are. The house is up the path from the platform's west end; the crossing is down the line, west. */
export const SITE = {
    platform: { x0: -70, x1: 70, z0: 1.62, z1: 7.5, h: 1.1 },
    crossing: -90,
    house: { x: -40, z: 46 },
    board: { x: 6, z: 6.2 },          // the nameboard, beside where the doors stop
    stop: 30                           // where the head car stops
};

/** The line: rails, sleepers on their ballast, between x0 and x1. */
function track(S, x0, x1) {
    for (let x = x0; x < x1; x += 20) {
        for (const z of [-0.53, 0.53]) S.line(P(x, 0.16, z), P(x + 20, 0.16, z), { ground: true, w: 1.3 });
        S.line(P(x, 0, -1.7), P(x + 20, 0, -1.7), { ground: true, stroke: 'soft', w: 0.8 });
    }
    for (let x = x0; x < x1; x += 0.62) S.poly([P(x, 0.05, -1.05), P(x + 0.22, 0.05, -1.05), P(x + 0.22, 0.05, 1.05), P(x, 0.05, 1.05)], { ground: true, fill: 'wash', stroke: 'soft', w: 0.5 });
}

/** The platform, its edge's line of raised dots, and the canopy on its posts. */
function platform(S) {
    const { x0, x1, z0, z1, h } = SITE.platform;
    const f = S.box(x0, x1, 0, h, z0, z1, {}, 14);
    for (let x = x0; x < x1; x += 10) S.decal(f, '+y', x, x + 10, z0 + 0.6, z0 + 0.78, { fill: 'glass', stroke: 'none' });
    for (let x = -30; x <= 30; x += 10) S.box(x - 0.12, x + 0.12, h, 3.9, 5.4, 5.64, {});
    S.box(-35, 35, 3.9, 4.08, 3.0, 7.4, { under: true, '-y': { fill: 'wash' } }, 7);
    // a bench under the canopy, and the steps down off the platform's west end, to the path
    S.box(-12, -9, h, h + 0.45, 6.2, 6.7, {});
    for (let i = 0; i < 5; i++) S.box(x0 - 1.2 - i * 0.5, x0 - 0.7 - i * 0.5, 0, h - i * 0.22, z0 + 2, z1 - 1, {});
}

/** The poles beside the line, and the wire the train draws its power from. */
function poles(S, x0, x1) {
    const side = -2.6;
    for (let x = Math.ceil(x0 / 25) * 25; x <= x1; x += 25) {
        S.box(x - 0.15, x + 0.15, 0, 7, side - 0.15, side + 0.15, {});
        S.line(P(x, 6.6, side), P(x, 6.6, 0.4), { w: 1.2 });
    }
    for (let x = x0; x < x1; x += 25) {
        S.line(P(x, 5.6, 0), P(x + 25, 5.6, 0), { top: true, w: 0.9 });
        S.line(P(x, 6.4, 0), P(x + 25, 6.4, 0), { top: true, w: 0.6, stroke: 'soft' });
    }
}

/** The little station building behind the platform, and the house up the path with the street between. */
function town(S) {
    S.box(12, 26, 1.1, 4.2, 8, 12, {});
    S.poly([P(11.4, 4.2, 7.6), P(26.6, 4.2, 7.6), P(26.6, 5.4, 10), P(11.4, 5.4, 10)], { fill: 'wash', n: P(0, 0.9, -0.4) });
    S.poly([P(11.4, 5.4, 10), P(26.6, 5.4, 10), P(26.6, 4.2, 12.4), P(11.4, 4.2, 12.4)], { fill: 'wash', n: P(0, 0.9, 0.4) });
    // the street, and the path from the platform's steps up to the house's gate
    S.poly([P(-200, 0.02, 20), P(200, 0.02, 20), P(200, 0.02, 27), P(-200, 0.02, 27)], { ground: true });
    S.poly([P(-75, 0.03, 4), P(-73, 0.03, 4), P(-38, 0.03, 20), P(-42, 0.03, 20)], { ground: true, w: 0.8 });
    S.poly([P(-42, 0.03, 27), P(-38, 0.03, 27), P(-38.6, 0.03, 40.4), P(-41.4, 0.03, 40.4)], { ground: true, w: 0.8 });
    const { x, z } = SITE.house;
    S.box(x - 9, x + 9, 0, 3, z - 5, z + 5, {});
    S.poly([P(x - 9.6, 3, z - 5.6), P(x + 9.6, 3, z - 5.6), P(x + 9.6, 5, z), P(x - 9.6, 5, z)], { fill: 'wash', n: P(0, 0.9, -0.5) });
    S.poly([P(x - 9.6, 5, z), P(x + 9.6, 5, z), P(x + 9.6, 3, z + 5.6), P(x - 9.6, 3, z + 5.6)], { fill: 'wash', n: P(0, 0.9, 0.5) });
    S.poly([P(x - 9, 3, z - 5), P(x - 9, 5, z), P(x - 9, 3, z + 5)], { n: P(-1, 0, 0) });
    S.poly([P(x + 9, 3, z + 5), P(x + 9, 5, z), P(x + 9, 3, z - 5)], { n: P(1, 0, 0) });
    // the garden's hedge along the front, and the gate in it: two posts and a little roof over the path
    S.box(x - 16, x - 1.9, 0, 1.1, z - 9.4, z - 8.6, {}, 3); S.box(x + 1.9, x + 16, 0, 1.1, z - 9.4, z - 8.6, {}, 3);
    for (const px of [x - 1.8, x + 1.6]) S.box(px, px + 0.2, 0, 2.3, z - 9.1, z - 8.9, {});
    S.box(x - 2.1, x + 2.1, 2.3, 2.42, z - 9.5, z - 8.5, { fill: 'wash' });
    // a lamp by the street, and the station's sign beyond, on its post
    S.box(-46.1, -45.9, 0, 4.2, 27.6, 27.8, {}); S.box(-46.4, -45.6, 4.2, 4.45, 27.4, 28, { fill: 'glass' });
    // the plum tree in the garden, inside the hedge by the gate, leaning over the path
    plum(S, x + 3.8, z - 6.6);
    // its front door, facing the path
    S.poly([P(x - 1, 0, z - 5.01), P(x - 1, 2, z - 5.01), P(x + 1, 2, z - 5.01), P(x + 1, 0, z - 5.01)], { n: P(0, 0, -1), w: 1.1 });
}

/**
 * The plum tree (ume), as it stands in the house's garden on the plan: a short trunk, and wood
 * that grows in straight runs, turning at each joint, thinning as it goes, with blossoms along it,
 * white, and a few red, as in the painting. A blossom is a dot, an inked ring with paper inside,
 * its size its own at any distance.
 */
function plum(S, x, z) {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const blossom = (p, red) => {
        const q = P(p.x + 0.001, p.y, p.z);
        S.line(p, q, { size: 0.2, w: 8, min: 2.2, order: 0 });
        S.line(p, q, { size: 0.13, w: 5.4, min: 1.2, stroke: red ? 'accent' : 'paper', order: 1 });
    };
    // The trunk: a stout foot, then a bend, as old plum trunks have.
    S.box(x - 0.2, x + 0.2, 0, 0.9, z - 0.2, z + 0.2, {});
    const knee = P(x + 0.35, 2.1, z - 0.15);
    S.line(P(x, 0.9, z), knee, { w: 6 });
    // Six limbs out from the bend, each four straight runs that turn at a joint and thin as they go,
    // with twigs off them; the second limb leans out over the gate.
    let reds = 0;
    [0.2, 1.3, 2.3, 3.3, 4.3, 5.4].forEach((a, k) => {
        let at = knee, dir = a, rise = 0.75, w = 3.6;
        for (let run = 0; run < 4; run++) {
            const len = 1.25 - run * 0.2 + rnd() * 0.35, out = len * (k === 1 ? 1.25 : 0.95);
            const next = P(at.x + Math.cos(dir) * out, at.y + len * rise, at.z + Math.sin(dir) * out);
            S.line(at, next, { w });
            // A twig off the joint, a blossom at its tip.
            if (run > 0) {
                const td = dir + (rnd() < 0.5 ? 1 : -1) * (0.7 + rnd() * 0.5), tl = 0.45 + rnd() * 0.3;
                const tip = P(at.x + Math.cos(td) * tl, at.y + tl * 0.6, at.z + Math.sin(td) * tl);
                S.line(at, tip, { w: Math.max(0.8, w * 0.5) });
                blossom(tip, false);
            }
            // Blossoms along the run; now and then a red one, as in the painting.
            for (let b = 0; b < 3 + run; b++) {
                const f = 0.25 + rnd() * 0.75, side = (rnd() - 0.5) * 0.4;
                const red = run >= 2 && reds < 3 && rnd() < 0.12;
                if (red) reds++;
                blossom(P(at.x + (next.x - at.x) * f + side, at.y + (next.y - at.y) * f + 0.1, at.z + (next.z - at.z) * f - side), red);
            }
            at = next; dir += (rnd() - 0.5) * 1.0; rise *= 0.72; w *= 0.66;
        }
        blossom(at, false);
    });
}

/** The nameboard on its two legs: returns its face, for the page to letter. */
function nameboard(S) {
    const { x, z } = SITE.board;
    S.box(x - 1.6, x - 1.5, 0, 2.6, z - 0.05, z + 0.05, {}); S.box(x + 1.5, x + 1.6, 0, 2.6, z - 0.05, z + 0.05, {});
    const f = S.box(x - 1.7, x + 1.7, 1.65, 2.6, z - 0.04, z + 0.04, {});
    for (const side of ['+z', '-z']) S.decal(f, side, x - 1.7, x + 1.7, 1.78, 1.86, { fill: 'accent', stroke: 'none' });
}
/** The nameboard's face, toward the camera on the platform: its top left, top right and bottom left corners. */
export function boardFace() {
    const { x, z } = SITE.board;
    return { tl: P(x - 1.7, 2.6, z + 0.05), tr: P(x + 1.7, 2.6, z + 0.05), bl: P(x - 1.7, 1.65, z + 0.05) };
}

/** The station and everything around it that never moves: built once. */
export function station({ x0 = -420, x1 = 300 } = {}) {
    const S = Scene();
    track(S, x0, x1); platform(S); poles(S, x0, x1); town(S); nameboard(S);
    // the road over the crossing
    const c = SITE.crossing;
    S.poly([P(c - 4, 0.17, -12), P(c + 4, 0.17, -12), P(c + 4, 0.17, 20), P(c - 4, 0.17, 20)], { ground: true });
    return S;
}

/**
 * The crossing's moving parts: its lamps (`lamp` which one is lit, or -1 for none) and its arms
 * (`down` 0 up to 1 across the road). Built each frame.
 */
export function crossing(down, lamp) {
    const S = Scene(), x = SITE.crossing;
    for (const [px, pz, s] of [[x - 4.6, 2.6, 1], [x + 4.6, -2.6, -1]]) {
        S.box(px - 0.1, px + 0.1, 0, 3.4, pz - 0.1, pz + 0.1, {});
        S.line(P(px, 3.0, pz - 0.6), P(px, 3.6, pz + 0.6), { w: 2.4 }); S.line(P(px, 3.6, pz - 0.6), P(px, 3.0, pz + 0.6), { w: 2.4 });
        for (const [k, dz] of [[0, -0.32], [1, 0.32]]) S.box(px - 0.05, px + 0.05, 2.35, 2.62, pz + dz - 0.13, pz + dz + 0.13, { fill: lamp === k ? 'accent' : 'paper' });
        // the arm, striped, swinging down from upright
        const len = 7, a = down * Math.PI / 2, ex = px - s * Math.sin(a) * len, ey = 1.05 + Math.cos(a) * len;
        S.line(P(px, 1.05, pz), P(ex, ey, pz), { w: 3.2 });
        S.line(P(px, 1.05, pz), P(ex, ey, pz), { w: 2, stroke: 'paper', dash: [3, 5] });
    }
    return S;
}

/** Where the doors are along a car, from its rear end (m): the train's own measures (train.js). */
export const DOORS = TRAIN.doors;
export const CAR = TRAIN.length, GAP = TRAIN.gap;

/**
 * One car of a local train: a boxy steel body, the vermilion stripe at the waist, three pairs of
 * sliding doors a side, a row of windows, and at the cab end two big windows, the destination
 * blind and two headlamps; the air-conditioning on the roof, a pantograph up to the wire, the
 * bogies dark underneath. `open`
 * slides the platform side's doors (0 shut, 1 open). Its measures are the train's (train.js).
 */
function car(S, x0, { head = false, tail = false, open = 0, pant = false, lit = true } = {}) {
    const T = TRAIN, L = CAR, x1 = x0 + L, zH = T.halfWidth, [y0, y1] = T.body, D = T.door, Rf = T.roof;
    const body = S.box(x0, x1, y0, y1, -zH, zH, { w: 1.4 }, 5);
    S.box(x0 + Rf.inset, x1 - Rf.inset, y1, y1 + Rf.h, -zH + Rf.side, zH - Rf.side, {}, 5);
    // The air-conditioning on the roof, finned across its top.
    const A = T.units, ya = y1 + Rf.h;
    for (const [a, b] of A.runs) {
        const unit = S.box(x0 + a, x0 + b, ya, ya + A.h, -A.halfWidth, A.halfWidth, {});
        for (let x = x0 + a + A.fins; x < x0 + b - 0.1; x += A.fins) S.decal(unit, '+y', x - 0.03, x + 0.03, -A.halfWidth + 0.12, A.halfWidth - 0.12, { fill: 'soft', stroke: 'none' });
    }
    for (const side of ['+z', '-z']) for (let i = 0; i < 5; i++) S.decal(body, side, x0 + i * 4, x0 + (i + 1) * 4, ...T.stripe, { fill: 'accent', stroke: 'none' }, 1);
    for (const side of ['+z', '-z']) {
        const slide = side === '+z' ? open : 0;
        for (const d of DOORS) {
            const c = x0 + d, s = slide * 0.62;
            S.decal(body, side, c - D.half, c + D.half, y0 + 0.08, D.top, { fill: slide > 0.02 ? 'dark' : 'paper', w: 1.1 }, 2);
            for (const k of [-1, 1]) {
                const a = c + (k < 0 ? -D.leaf : 0) + k * s, b = a + D.leaf;
                S.decal(body, side, a, b, y0 + 0.1, D.top - 0.02, { w: 1 }, 3);
                S.decal(body, side, a + 0.14, b - 0.14, ...D.glass, { fill: 'glass', w: 0.8 }, 4);
            }
        }
        for (const [a, b] of panes()) S.decal(body, side, x0 + a, x0 + b, ...T.windows.y, { fill: 'glass', w: 0.9 }, 2);
    }
    if (head || tail) {
        const side = head ? '+x' : '-x', C = T.cab;
        for (const [a, b] of C.windows) S.decal(body, side, a, b, ...C.y, { fill: 'glass', w: 1.1 }, 2);
        S.decal(body, side, ...C.blind, { fill: 'ink' }, 2);
        S.decal(body, side, -zH, zH, ...T.stripe, { fill: 'accent', stroke: 'none' }, 2);
        for (const z of C.lamps) S.decal(body, side, z - 0.18, z + 0.18, ...C.lampY, { fill: head && lit ? 'paper' : 'accent', w: 1.2 }, 3);
        const xf = head ? x1 : x0, dx = head ? 1 : -1, cp = T.coupler, sk = T.skirt;
        S.box(Math.min(xf, xf + dx * cp.reach), Math.max(xf, xf + dx * cp.reach), ...cp.y, -0.25, 0.25, { fill: 'ink' });
        S.box(Math.min(xf, xf + dx * sk.reach), Math.max(xf, xf + dx * sk.reach), ...sk.y, -1.3, 1.3, {});
    }
    const B = T.bogies, U = T.under;
    for (const b of B.at) S.box(x0 + b - B.half, x0 + b + B.half, ...B.y, -B.halfWidth, B.halfWidth, { fill: 'ink' });
    S.box(x0 + U.x[0], x0 + U.x[1], ...U.y, -1.1, 1.1, { fill: 'ink' }, 2);
    if (pant) {
        const Pn = T.pantograph, c = x0 + Pn.at, y = y1 + Rf.h, top = Pn.top;
        for (const z of [-0.5, 0.5]) { S.line(P(c - 1, y, z), P(c, (y + top) / 2, z), { w: 1.3 }); S.line(P(c, (y + top) / 2, z), P(c + Pn.reach, top, z), { w: 1.3 }); }
        S.line(P(c + Pn.reach, top, -0.8), P(c + Pn.reach, top, 0.8), { w: 2 });
        S.box(c - Pn.half, c + Pn.half, y, y + 0.12, -0.6, 0.6, { fill: 'ink' });
    }
}

/** The train, its head car's nose at `head` (it runs toward +x). Built each frame. */
export function train(head, opts = {}) {
    const S = Scene();
    car(S, head - CAR, { head: true, pant: true, ...opts });
    car(S, head - CAR * 2 - GAP, { tail: true, ...opts });
    return S;
}
/** The middle door of the head car, on the platform side, when the train's nose is at `head`. */
export const doorAt = (head, i = 1) => head - CAR + DOORS[i];

/**
 * Inside a car, from its end: the floor, the long seats each side, the windows, the grab rails
 * and their straps (swaying by `sway`), the far door and, over it, the map of the line.
 * The car runs from x 0 to 20; returns the scene and the map's corners.
 */
export function aboard(sway = 0, poleAt = null) {
    const S = Scene(), L = CAR, zw = 1.38, yc = 2.3;
    S.poly([P(0, 0, -zw), P(L, 0, -zw), P(L, 0, zw), P(0, 0, zw)], { ground: true, fill: 'wash' });
    S.poly([P(0, yc, -zw), P(0, yc, zw), P(L, yc, zw), P(L, yc, -zw)], {});
    for (const z of [-zw, zw]) {
        S.poly([P(0, 0, z), P(L, 0, z), P(L, yc, z), P(0, yc, z)], {});
        for (let x = 1.2; x < L - 1; x += 2.2) {
            S.poly([P(x, 0.95, z), P(x + 1.8, 0.95, z), P(x + 1.8, 1.85, z), P(x, 1.85, z)], { fill: 'glass', w: 0.9, order: 1 });
            // a pole outside, going by: a stroke of pencil across the glass
            if (poleAt !== null) { const px = x + ((poleAt + (z > 0 ? 0.7 : 0)) % 1) * 1.8; S.line(P(px, 0.98, z * 0.999), P(px, 1.82, z * 0.999), { stroke: 'soft', w: 1.2, dash: [3, 3], order: 2 }); }
        }
    }
    for (const s of [-1, 1]) {
        const z0 = s * zw, z1 = s * (zw - 0.5);
        S.box(0.5, L - 0.5, 0, 0.42, Math.min(z0, z1), Math.max(z0, z1), {}, 8);
        S.line(P(0, 2.05, s * 0.8), P(L, 2.05, s * 0.8), { top: true, w: 1.1 });
        for (let x = 1.5; x < L; x += 0.9) {
            const sw = sway * (0.6 + 0.4 * Math.sin(x * 1.7));
            S.line(P(x, 2.05, s * 0.8), P(x + sw, 1.78, s * 0.8), { top: true, w: 0.9 });
            const c = P(x + sw * 1.1, 1.72, s * 0.8);
            S.poly(Array.from({ length: 10 }, (_, i) => P(c.x + 0.06 * Math.cos((i / 10) * Math.PI * 2), c.y + 0.06 * Math.sin((i / 10) * Math.PI * 2), c.z)), { fill: 'none', w: 1, top: true });
        }
    }
    S.poly([P(L, 0, zw), P(L, 0, -zw), P(L, yc, -zw), P(L, yc, zw)], {});
    S.poly([P(L - 0.01, 0, 0.45), P(L - 0.01, 0, -0.45), P(L - 0.01, 1.85, -0.45), P(L - 0.01, 1.85, 0.45)], { order: 1, w: 1.2 });
    S.poly([P(L - 0.02, 1.0, 0.3), P(L - 0.02, 1.0, -0.3), P(L - 0.02, 1.7, -0.3), P(L - 0.02, 1.7, 0.3)], { fill: 'glass', order: 2 });
    S.poly([P(L - 0.02, 1.92, 1.15), P(L - 0.02, 1.92, -1.15), P(L - 0.02, 2.24, -1.15), P(L - 0.02, 2.24, 1.15)], { w: 1.2, order: 3 });
    return { S, map: { a: P(L - 0.03, 2.08, 1.0), b: P(L - 0.03, 2.08, -1.0) } };
}
