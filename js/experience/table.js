// The Experience room, first person: you walk in through the door, sit down at the
// mahjong table, and play. It's built in CSS 3D, every surface a drawn element: the
// tatami floor and shoji walls, a round window onto the plum tree in the garden, the
// hanging scroll, the paper lantern over the table, the table itself, the three plushes
// from the crane game in their seats, and the tiles, which have depth: your own stand
// facing you, the others' show you their backs, discards lie face up, and when you win
// your hand tips forward to lie open, as real players show a hand.
//
// Move the pointer to turn your head a little; drag (or swipe) to look all the way round.
//
//   const t = new Table(stage); await t.walkIn(); await t.play(hand); t.look(0, 0)

import { add, face } from './tiles.js?v=3443562524';
import { plush, mood } from './pets.js?v=17aa29d8b1';
import * as sound from './sound.js?v=1c4773cfeb';
import { RUNS, blossoms as bloomsOf } from '../plum.js?v=be462d8a49';

const CANCEL = Symbol('cancel');
const R = 1500, FLOOR = 470, CEIL = -1150;      // the room: half its width, the floor and ceiling heights
const TABLE = 340;                              // half the table's width
const TILE = { w: 40, h: 54, d: 28 };           // a tile in hand
const LIE = { w: 30, h: 40, d: 20 };            // a discard, lying on the table
const HAND_Z = 250;

// Where you are: at the door as you come in, then sitting at the table. Wide screens and tall ones frame it differently.
const VIEWS = {
    wide: { w: 1072, h: 640, p: 640, door: { x: 0, y: -560, z: 1380, yaw: 0, pitch: 9 }, seat: { x: 0, y: -380, z: 720, yaw: 0, pitch: 27 } },
    tall: { w: 640, h: 760, p: 500, door: { x: 0, y: -560, z: 1380, yaw: 0, pitch: 12 }, seat: { x: 0, y: -470, z: 640, yaw: 0, pitch: 40 } }
};

// ── Little helpers for the 3D scene ─────────────────────────────────────
function div(parent, cls, w, h) {
    const e = document.createElement('div');
    e.className = cls;
    if (w != null) { e.style.width = `${w}px`; e.style.height = `${h}px`; e._w = w; e._h = h; }
    parent.appendChild(e);
    return e;
}
/** Puts an element with its middle at x, y, z, turned ry about the vertical, then rx about its width, then rz. */
function place(e, p) {
    const q = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1, o: 1, ...(e._p || {}), ...p };
    e._p = q;
    e.style.transform = `translate3d(${q.x - (e._w || 0) / 2}px, ${q.y - (e._h || 0) / 2}px, ${q.z}px) rotateY(${q.ry}deg) rotateX(${q.rx}deg) rotateZ(${q.rz}deg) scale(${q.s})`;
    e.style.opacity = q.o;
}
const ease = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const outBack = k => 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);
/** Moves an element to `to` over `ms`, arcing up by `lift` on the way. */
function tween(e, to, ms, { bounce = false, lift = 0 } = {}) {
    const from = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1, o: 1, ...(e._p || {}) }, end = { ...from, ...to };
    if (ms <= 0 || tween.instant) { place(e, end); return Promise.resolve(); }
    return new Promise(done => {
        let t0;
        const step = now => {
            t0 ??= now;
            const k = Math.min(1, (now - t0) / ms), f = bounce ? outBack(k) : ease(k);
            const p = {};
            for (const key in end) p[key] = from[key] + (end[key] - from[key]) * (key === 'o' ? ease(k) : f);
            p.y -= lift * Math.sin(Math.PI * k);
            place(e, p);
            if (k < 1) requestAnimationFrame(step); else done();
        };
        requestAnimationFrame(step);
    });
}
/** A box: its faces, each a drawn element, about its middle. */
function box(parent, cls, w, h, d, { faces = ['front', 'back', 'top', 'left', 'right'] } = {}) {
    const g = div(parent, `box ${cls}`, w, h);
    const f = {};
    const at = { front: [w, h, `translateZ(${d / 2}px)`], back: [w, h, `rotateY(180deg) translateZ(${d / 2}px)`],
        top: [w, d, `rotateX(90deg) translateZ(${h / 2}px)`], bottom: [w, d, `rotateX(-90deg) translateZ(${h / 2}px)`],
        left: [d, h, `rotateY(-90deg) translateZ(${w / 2}px)`], right: [d, h, `rotateY(90deg) translateZ(${w / 2}px)`] };
    for (const name of faces) {
        const [a, b, t] = at[name], e = div(g, `side ${name}`, a, b);
        e.style.left = `${(w - a) / 2}px`; e.style.top = `${(h - b) / 2}px`; e.style.transform = t;
        f[name] = e;
    }
    g.faces = f;
    return g;
}
const NS = 'http://www.w3.org/2000/svg';
function svgIn(parent, viewBox) {
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', viewBox);
    s.setAttribute('aria-hidden', 'true');
    parent.appendChild(s);
    return s;
}

/** A tile with depth: its face (or its back, face down) toward +z when standing. */
function tile3(parent, t, size = TILE, { down = false, cls = '', faces } = {}) {
    const g = box(parent, `tile3 ${cls}`, size.w, size.h, size.d, faces ? { faces } : undefined);
    const art = g.faces.front ? svgIn(g.faces.front, '-22 -29 44 58') : null;
    g.setFace = f => {
        if (!art) return;
        art.replaceChildren();
        g.classList.toggle('down', !f);
        g.dataset.t = f || '';
        if (f) face(add(art, 'g'), f);
    };
    g.setFace(down ? null : t);
    g.dataset.real = t;
    return g;
}

export class Table {
    constructor(stage) {
        this.stage = stage; this.token = 0; this.playing = false;
        // How much smaller the room's big surfaces are drawn: much smaller on a phone, whose
        // screen is sharper and whose browser has far less memory to give a page.
        this.k = matchMedia('(pointer: coarse)').matches || innerWidth < 760 ? 6 : 2;
        this.portrait = matchMedia('(max-aspect-ratio: 20/21), (horizontal-viewport-segments: 2)');
        this.view = div(stage, 'view');
        this.world = div(this.view, 'world');
        this.cam = { ...VIEWS.wide.seat };
        this.lookAt = { yaw: 0, pitch: 0 };        // where you've turned your head, on top of where you sit
        this.peek = { yaw: 0, pitch: 0 };          // and a little more, toward the pointer
        this.fit();
        addEventListener('resize', () => this.fit());
        this.portrait.addEventListener('change', () => this.fit());
        this.room();
        this.furniture();
        this.overlays();
        this.controls();
        this.render();
    }

    // ── The camera ───────────────────────────────────────────────────────
    fit() {
        this.kind = this.portrait.matches ? 'tall' : 'wide';
        const v = VIEWS[this.kind], W = this.stage.clientWidth;
        this.view.style.width = `${v.w}px`; this.view.style.height = `${v.h}px`;
        this.view.style.perspective = `${v.p}px`;
        this.render();
        if (document.documentElement.classList.contains('poster')) {
            // The picture the house shows through the door fills the screen, as the doorway does.
            const H = innerHeight, k = Math.max(W / v.w, H / v.h);
            this.view.style.transform = `translate(${(W - v.w * k) / 2}px, ${(H - v.h * k) / 2}px) scale(${k})`;
            this.stage.style.height = `${H}px`;
            return;
        }
        const k = W / v.w;
        this.view.style.transform = `scale(${k})`;
        this.stage.style.height = `${v.h * k}px`;
    }
    render() {
        const c = this.cam, v = VIEWS[this.kind], wide = VIEWS.wide;
        // Keep walks in one coordinate system. Reframe their current position when the device turns.
        const progress = Math.max(0, Math.min(1, (c.z - wide.door.z) / (wide.seat.z - wide.door.z)));
        const framed = key => c[key] + (v.door[key] - wide.door[key]) * (1 - progress) + (v.seat[key] - wide.seat[key]) * progress;
        const yaw = c.yaw + this.lookAt.yaw + this.peek.yaw, pitch = Math.max(-60, Math.min(70, framed('pitch') + this.lookAt.pitch + this.peek.pitch));
        this.world.style.transform = `translateZ(${v.p}px) rotateX(${-pitch}deg) rotateY(${yaw}deg) translate3d(${-c.x}px, ${-framed('y')}px, ${-framed('z')}px)`;
    }
    /** Moves the camera to a pose over `ms`; `bob` makes it walk. */
    move(to, ms, { bob = 0 } = {}) {
        const from = { ...this.cam };
        // A newer move takes the camera: this one stops where it is, and never finishes (so what
        // was waiting on it, a walk in cut short by walking out, doesn't carry on afterwards).
        const mine = this.moving = (this.moving || 0) + 1;
        if (ms <= 0) { Object.assign(this.cam, to); this.render(); return Promise.resolve(); }
        return new Promise(done => {
            let t0;
            const step = now => {
                if (mine !== this.moving) return;
                t0 ??= now;
                const k = Math.min(1, (now - t0) / ms), e = ease(k);
                for (const key in to) this.cam[key] = from[key] + (to[key] - from[key]) * e;
                this.cam.y += bob * Math.abs(Math.sin(k * Math.PI * 4)) * (1 - k);
                this.render();
                if (k < 1) requestAnimationFrame(step); else done();
            };
            requestAnimationFrame(step);
        });
    }
    /** Turns your head to look `yaw` right and `pitch` down, from facing the table. */
    look(yaw, pitch, ms = 600) {
        const from = { ...this.lookAt }, mine = this.looking = (this.looking || 0) + 1;
        return new Promise(done => {
            let t0;
            const step = now => {
                if (mine !== this.looking) return done();   // a newer turn of the head has it
                t0 ??= now;
                const k = ms ? Math.min(1, (now - t0) / ms) : 1, e = ease(k);
                this.lookAt.yaw = from.yaw + (yaw - from.yaw) * e; this.lookAt.pitch = from.pitch + (pitch - from.pitch) * e;
                this.render(); this.turned();
                if (k < 1) requestAnimationFrame(step); else done();
            };
            requestAnimationFrame(step);
        });
    }
    /** Standing in the doorway, facing the table: where the house left you, and the picture it shows through the door. */
    atDoor() {
        this.lookAt = { yaw: 0, pitch: 0 }; this.peek = { yaw: 0, pitch: 0 };
        Object.assign(this.cam, VIEWS.wide.door); this.render();
    }
    /** Walking in: from the doorway, where your eyes opened, you cross to the table and sit down. */
    async walkIn({ instant = false } = {}) {
        const v = VIEWS.wide;
        if (instant) { Object.assign(this.cam, v.seat); this.render(); return; }
        this.atDoor();
        await new Promise(r => setTimeout(r, 350));
        await this.move({ z: v.seat.z + 140, y: v.door.y + 10, pitch: v.door.pitch + 6 }, 1900, { bob: 9 });
        mood(this.pets.usagi, 'cheer', 900); sound.pop();
        await this.move({ ...v.seat }, 900);
    }
    /**
     * Leaving: you get up from the table and step back to the doorway, still facing the room,
     * so the house can open your eyes there and slide the door shut. Returns how long it takes.
     */
    walkOut() {
        const v = VIEWS.wide;
        this.look(0, 0, 500);
        this.peek = { yaw: 0, pitch: 0 };
        this.move({ x: 0, yaw: 0, y: v.door.y + 10, z: v.seat.z + 140, pitch: v.door.pitch + 6 }, 650)
            .then(() => this.move({ ...v.door }, 1250, { bob: 9 }));
        return 1950;
    }

    // ── The room ─────────────────────────────────────────────────────────
    room() {
        // The big surfaces (floor, ceiling, walls) are plain paper, straw and wood, so they're drawn
        // small and scaled up: a browser draws every 3D surface as its own picture, at the screen's
        // full sharpness, and drawn full size the room would ask a phone for over a gigabyte.
        // K is how much smaller; --k tells the styles, so a border or a pattern shrinks with them.
        const W = this.world, S = 600, n = Math.ceil((2 * R) / S), K = this.k, F = 1000, nf = Math.ceil((2 * R) / F);
        W.style.setProperty('--k', K);
        // Tatami; the floor is cut in pieces so the part behind you is never drawn in front.
        for (let i = 0; i < nf; i++) for (let j = 0; j < nf; j++) {
            const m = div(W, `floor tatami ${(i + j) % 2 ? 'b' : 'a'}`, F / K, F / K);
            place(m, { x: -R + F / 2 + i * F, y: FLOOR, z: -R + F / 2 + j * F, rx: 90, s: K });
        }
        for (let i = 0; i < nf; i++) for (let j = 0; j < nf; j++) {
            const c = div(W, 'ceiling', F / K, F / K);
            place(c, { x: -R + F / 2 + i * F, y: CEIL, z: -R + F / 2 + j * F, rx: -90, s: K });
        }
        // The walls, in panels of shoji; one has the round window, one the alcove and its scroll, one the door you came in by.
        const H = FLOOR - CEIL, y = (FLOOR + CEIL) / 2;
        const walls = [{ ry: 0, at: (k) => ({ x: -R + S / 2 + k * S, z: -R }) }, { ry: 180, at: (k) => ({ x: R - S / 2 - k * S, z: R }) },
            { ry: 90, at: (k) => ({ x: -R, z: R - S / 2 - k * S }) }, { ry: -90, at: (k) => ({ x: R, z: -R + S / 2 + k * S }) }];
        walls.forEach((wall, wi) => {
            for (let k = 0; k < n; k++) {
                const middle = k === Math.floor(n / 2);
                const kind = middle ? ['window', 'door', 'shoji lit', 'alcove'][wi] : 'shoji';
                const p = div(W, `wall ${kind}`, S / K, H / K);
                place(p, { ...wall.at(k), y, ry: wall.ry, s: K });
                if (kind === 'window') this.windowOnto(p);
                if (kind === 'alcove') this.scroll(p);
                if (kind === 'door') div(p, 'doorway');
            }
        });
        // The paper lantern over the table.
        const lamp = div(W, 'lantern', 150, 190);
        place(lamp, { x: 0, y: -720, z: 0 });
        div(lamp, 'cord');
        this.lamp = lamp;
    }
    /** The round window: the garden outside, and the plum tree in it. */
    windowOnto(panel) {
        const w = div(panel, 'marumado');
        const s = svgIn(w, '-1.3 -2.5 2.6 2.7');
        add(s, 'rect', { x: -1.3, y: -2.5, width: 2.6, height: 2.7 }, 'sky');
        add(s, 'rect', { x: -1.3, y: -0.05, width: 2.6, height: 0.3 }, 'moss');
        for (const run of RUNS) add(s, 'polyline', { points: run.map(([u, v]) => `${u},${-v}`).join(' '), 'stroke-width': run === RUNS[0] ? 0.05 : 0.025 }, 'wood');
        for (const b of bloomsOf()) add(s, 'circle', { cx: b.u, cy: -b.v, r: 0.07 }, b.kind === 'red' ? 'bloom red' : 'bloom');
    }
    /** The alcove's hanging scroll: 和, harmony, and the word for a winning hand. */
    scroll(panel) {
        const s = div(panel, 'kakejiku');
        div(s, 'ji').textContent = '和';
        div(s, 'sub').textContent = 'harmony · a winning hand';
    }

    // ── The table and who's at it ───────────────────────────────────────
    furniture() {
        const W = this.world;
        const top = div(W, 'tabletop', TABLE * 2, TABLE * 2);
        place(top, { y: 0, rx: 90 });
        div(top, 'mat-line');
        div(top, 'lamplight');
        const skirtH = 80;
        for (const [x, z, ry] of [[0, TABLE, 0], [0, -TABLE, 180], [-TABLE, 0, -90], [TABLE, 0, 90]]) {
            const s = div(W, 'skirt', TABLE * 2, skirtH);
            place(s, { x, y: skirtH / 2, z, ry });
        }
        for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) for (const ry of [0, 90]) {
            const leg = div(W, 'leg', 34, FLOOR - skirtH);
            place(leg, { x: x * (TABLE - 30), y: skirtH + (FLOOR - skirtH) / 2, z: z * (TABLE - 30), ry });
        }
        // The middle: the round, the bonus and riichi sticks.
        this.centre = div(W, 'centre', 150, 150);
        place(this.centre, { y: -1, rx: 90 });
        this.roundJp = div(this.centre, 'round-jp');
        this.roundEn = div(this.centre, 'round-en');
        this.sticks = div(this.centre, 'sticks');
        // The wall of tiles round the middle, two high.
        for (const [x, z, ry] of [[0, -112, 0], [0, 112, 0], [-112, 0, 90], [112, 0, 90]]) {
            const b = box(W, 'wall-tiles', 290, 24, 34, { faces: ['front', 'back', 'top'] });
            place(b, { x, y: -12, z, ry });
        }
        // The dora tile, face down on top of the wall: turn it over for a little bonus.
        this.dora = tile3(W, 'z1', { w: 26, h: 34, d: 14 }, { down: true, cls: 'dora' });
        place(this.dora, { x: 70, y: -31, z: -112, rx: -90 });
        this.dora.setAttribute('role', 'button'); this.dora.tabIndex = 0;
        this.dora.setAttribute('aria-label', 'The dora tile: turn it over');
        div(this.dora, 'sparkle');
        // The others: their hands, face down toward you, and the plushes themselves.
        this.pets = {};
        const seats = [{ kind: 'usagi', x: 0, z: -450, hand: { x: 0, z: -265, ry: 180 } },
            { kind: 'daruma', x: 430, z: -20, hand: { x: 265, z: 0, ry: 90 } },
            { kind: 'neko', x: -430, z: -20, hand: { x: -265, z: 0, ry: -90 } }];
        this.seats = {};
        for (const s of seats) {
            for (let k = 0; k < 13; k++) {
                const t = tile3(W, 'z1', { w: 30, h: 40, d: 20 }, { down: true, cls: 'theirs', faces: ['back', 'top'] });
                const off = (k - 6) * 32, rad = s.hand.ry * Math.PI / 180;
                place(t, { x: s.hand.x + off * Math.cos(rad), y: -20, z: s.hand.z - off * Math.sin(rad), ry: s.hand.ry });
            }
            const v = VIEWS[this.kind].seat, ry = Math.atan2(v.x - s.x, v.z - s.z) * 180 / Math.PI;
            const b = div(W, `billboard ${s.kind}`, 190, 210);
            place(b, { x: s.x, y: -95, z: s.z, ry });
            const svg = svgIn(b, '-62 -74 124 136');
            this.pets[s.kind] = plush(svg, s.kind, 0, 0, 1);
            this.seats[s.kind] = s;
        }
        this.layer = div(W, 'play');
    }

    overlays() {
        this.stamp = div(this.stage, 'stamp');
        this.bubble = div(this.stage, 'bubble');
        this.back = document.createElement('button');
        this.back.type = 'button'; this.back.className = 'face-table'; this.back.textContent = '↺ Back to the table';
        this.back.hidden = true;
        this.back.addEventListener('click', () => this.look(0, 0, 700));
        this.stage.appendChild(this.back);
        this.hint = div(this.stage, 'look-hint');
        this.hint.textContent = 'drag to look around';
    }
    turned() { this.back.hidden = Math.abs(this.lookAt.yaw) < 25 && Math.abs(this.lookAt.pitch) < 20; }

    /** The pointer turns your head a little; a drag turns it as far as you like. A click (no drag) skips ahead. */
    controls() {
        const st = this.stage;
        let drag = null;
        st.addEventListener('pointermove', e => {
            const r = st.getBoundingClientRect();
            if (drag) {
                const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
                if (Math.hypot(dx, dy) > 6) drag.moved = true;
                if (drag.moved) {
                    this.lookAt.yaw = drag.yaw - dx * 0.28;
                    this.lookAt.pitch = Math.max(-45, Math.min(35, drag.pitch - dy * 0.22));
                    this.render(); this.turned();
                    this.hint.classList.add('gone');
                }
                return;
            }
            if (e.pointerType !== 'mouse') return;
            this.peek.yaw = ((e.clientX - r.left) / r.width - 0.5) * 10;
            this.peek.pitch = ((e.clientY - r.top) / r.height - 0.5) * 6;
            this.render();
        });
        st.addEventListener('pointerleave', () => { this.peek = { yaw: 0, pitch: 0 }; this.render(); });
        st.addEventListener('pointerdown', e => {
            if (e.target.closest('button, .dora, a')) return;
            drag = { x: e.clientX, y: e.clientY, yaw: this.lookAt.yaw, pitch: this.lookAt.pitch, moved: false };
            st.setPointerCapture(e.pointerId);
        });
        const end = e => {
            if (!drag) return;
            const was = drag; drag = null;
            if (!was.moved && this.playing && !e.target.closest('button, .dora')) this.skip();
        };
        st.addEventListener('pointerup', end);
        st.addEventListener('pointercancel', () => { drag = null; });
        st.style.touchAction = 'pan-y';
    }

    // ── Pieces of play ──────────────────────────────────────────────────
    clear() {
        this.layer.replaceChildren(); this.sticks.replaceChildren();
        this.stamp.classList.remove('on'); this.bubble.classList.remove('on');
        this.mine = []; this.badges = [];
    }
    setRound(round, sticks = {}) {
        this.roundJp.textContent = round.jp.replace(/ .*/, '');
        this.roundEn.textContent = round.honba ? `${round.honba}本場` : round.en;
        this.sticks.replaceChildren();
        const n = (sticks.honba || 0) + (sticks.riichi ? 1 : 0);
        for (let k = 0; k < n; k++) div(this.sticks, `bar${sticks.riichi && k === n - 1 ? ' riichi' : ''}`);
    }
    async wait(ms, token) { await new Promise(r => setTimeout(r, this.instant ? 0 : ms)); if (token !== this.token) throw CANCEL; }
    slot(i, n = 13) { return { x: -((n - 1) * 42) / 2 - 10 + i * 42, y: -TILE.h / 2, z: HAND_Z }; }
    pondAt(seat, i) {
        const k = i % 6, row = Math.floor(i / 6), off = -80 + k * 32, depth = 160 + row * 44;
        if (seat === 'me') return { x: off, z: depth, ry: 0 };
        if (seat === 'usagi') return { x: -off, z: -depth, ry: 180 };
        if (seat === 'daruma') return { x: depth, z: -off, ry: 90 };
        return { x: -depth, z: off, ry: -90 };
    }
    /** A discard: from the seat to its pond, laid down face up with a clack. */
    async discard(seat, t, i, token, { sideways = false } = {}) {
        const g = tile3(this.layer, t, LIE, { cls: 'pond' });
        const p = this.pondAt(seat, i), s = this.seats[seat];
        place(g, seat === 'me' ? { x: 0, y: -60, z: HAND_Z, rx: 20, ry: 0, o: 0 } : { x: s.x * 0.7, y: -60, z: s.z * 0.7, rx: 20, ry: p.ry, o: 0 });
        if (seat !== 'me') mood(this.pets[seat], 'tap', 500);
        await tween(g, { x: p.x, y: -LIE.d / 2, z: p.z, rx: 90, ry: p.ry, rz: sideways ? 90 : 0, o: 1 }, this.instant ? 0 : 300, { lift: 40 });
        sound.clack(seat !== 'me');
        await this.wait(110, token);
        return g;
    }

    // ── A hand ──────────────────────────────────────────────────────────
    async play(h, { instant = false } = {}) {
        const token = ++this.token;
        this.instant = instant; this.playing = !instant;
        tween.instant = instant;
        try { await this.run(h, token); } catch (e) { if (e !== CANCEL) throw e; return; }
        finally { if (token === this.token) { this.playing = false; tween.instant = false; } }
    }

    thirteen(h) {
        const all = [...h.sets.flat(), ...h.pair];
        if (h.present) return all;
        const k = all.indexOf(h.win);
        return all.filter((_, i) => i !== k);
    }

    async run(h, token) {
        this.clear();
        for (const p of Object.values(this.pets)) mood(p, 'idle');
        this.setRound(h.round, { honba: h.round.honba });
        // The deal: tiles come over from the wall in fours, their backs to you, then turn to face you.
        this.thirteen(h).forEach(t => {
            const g = tile3(this.layer, t, TILE, { cls: 'mine' });
            place(g, { x: 0, y: -40, z: 112, ry: 180, s: 0.5, o: 0 });
            this.mine.push(g);
        });
        for (const [a, b] of [[0, 4], [4, 8], [8, 12], [12, 13]]) {
            await Promise.all(this.mine.slice(a, b).map((g, k) => tween(g, { ...this.slot(a + k), s: 1, o: 1 }, this.instant ? 0 : 320, { lift: 50 })));
            sound.clack();
            await this.wait(80, token);
        }
        await Promise.all(this.mine.map((g, i) => new Promise(r => setTimeout(r, this.instant ? 0 : i * 30)).then(() => tween(g, { ry: 0 }, this.instant ? 0 : 260))));
        await this.wait(250, token);
        // Two goes round the table.
        const throws = { me: ['z4', 'm9'], daruma: ['z2', 'p9'], usagi: ['s1', 'z6'], neko: ['m1', 'z7'] }, n = { me: 0, daruma: 0, usagi: 0, neko: 0 };
        for (let round = 0; round < 2; round++) for (const seat of ['me', 'daruma', 'usagi', 'neko']) {
            const riichiNow = h.yaku.riichi && seat === 'me' && round === 1;
            await this.discard(seat, throws[seat][round], n[seat]++, token, { sideways: riichiNow });
            if (riichiNow) await this.riichi(h, token);
            if (round === 0 && seat === 'neko' && h.kind === 'ittsu') mood(this.pets.neko, 'sleep');
        }
        if (h.present) return this.waiting(h, token);
        const ron = h.yaku.call === 'ron';
        let g;
        if (ron) {
            const thrown = await this.discard('usagi', h.win, n.usagi++, token);
            thrown.classList.add('glow');
            await this.wait(420, token);
            g = thrown; g.classList.remove('pond');
            await tween(g, { ...this.slot(13), rx: 0, ry: 0, rz: 0, s: TILE.w / LIE.w }, this.instant ? 0 : 480, { lift: 70 });
        } else {
            g = tile3(this.layer, h.win, TILE, { cls: 'mine glow' });
            place(g, { x: 0, y: -40, z: 112, ry: 180, s: 0.5, o: 0 });
            await tween(g, { ...this.slot(13), s: 1, o: 1 }, this.instant ? 0 : 420, { lift: 60 });
            sound.clack();
            await tween(g, { ry: 0 }, this.instant ? 0 : 260);
        }
        g.classList.add('mine');
        await this.wait(200, token);
        this.call(ron ? 'ロン!' : 'ツモ!');
        mood(this.pets.usagi, ron ? 'pout' : 'wow', ron ? 2600 : 1400);
        mood(this.pets.neko, 'wow', 1400);
        mood(this.pets.daruma, 'cheer', 1600);
        await this.wait(1000, token);
        this.stamp.classList.remove('on');
        await this.layDown(h, token);
    }
    call(text) {
        this.stamp.textContent = text;
        this.stamp.classList.remove('on'); void this.stamp.offsetWidth; this.stamp.classList.add('on');
        sound.call(); sound.pop();
    }
    async riichi(h, token) {
        this.bubble.textContent = 'リーチ!';
        this.bubble.classList.remove('on'); void this.bubble.offsetWidth; this.bubble.classList.add('on');
        sound.knock();
        mood(this.pets.daruma, 'wow', 1300);
        mood(this.pets.usagi, 'wow', 1300);
        this.setRound(h.round, { honba: h.round.honba, riichi: true });
        await this.wait(700, token);
    }

    /** The hand tips forward to lie open (propped back a little, so you can read it), as its four sets and a pair, each set numbered for what I did there. */
    async layDown(h, token) {
        const pool = [...this.layer.querySelectorAll('.mine')].map(g => ({ g, t: g.dataset.t }));
        const groups = [...h.sets, h.pair], gap = 12, step = 42;
        let x = -(14 * step + 4 * gap) / 2 + step / 2;
        const moves = [];
        groups.forEach((grp, gi) => {
            const xs = [];
            for (const t of grp) {
                const k = pool.findIndex(p => p.t === t);
                const p = pool.splice(k < 0 ? 0 : k, 1)[0];
                if (p) {
                    p.g.dataset.set = gi;
                    const at = { x, y: -24, z: HAND_Z + 14, rx: 64, ry: 0, rz: 0, s: 1 }, delay = xs.length * 40 + gi * 60;
                    moves.push(new Promise(r => setTimeout(r, this.instant ? 0 : delay)).then(() => tween(p.g, at, this.instant ? 0 : 360)));
                }
                xs.push(x); x += step;
            }
            x += gap;
            if (gi < 4 && h.did.some(d => d.set === gi)) this.badge(gi, (xs[0] + xs.at(-1)) / 2);
        });
        await Promise.all(moves);
        sound.clack();
        await this.wait(150, token);
    }
    badge(i, x) {
        const b = div(this.layer, 'badge', 26, 26);
        b.dataset.set = i; b.textContent = String(i + 1);
        place(b, { x, y: -1, z: HAND_Z + 62, rx: 90, s: 0.3, o: 0 });
        tween(b, { s: 1, o: 1 }, this.instant ? 0 : 300, { bounce: true });
        this.badges.push(b);
    }
    /** Lights the tiles of set `i` (or none). */
    light(i) {
        for (const g of this.layer.querySelectorAll('.mine')) g.classList.toggle('lit', Number(g.dataset.set) === i);
        for (const b of this.badges) b.classList.toggle('on', Number(b.dataset.set) === i);
    }

    /** The hand still being played: riichi declared, the tiles it waits on shown faintly over it. */
    async waiting(h, token) {
        mood(this.pets.neko, 'sleep');
        const n = h.waits.length;
        h.waits.forEach((t, i) => {
            const g = tile3(this.layer, t, TILE, { cls: 'ghost' });
            place(g, { x: 190 + (i - (n - 1) / 2) * 50, y: -150, z: HAND_Z - 30, s: 0.4, o: 0 });
            tween(g, { s: 0.9, o: 1 }, this.instant ? 0 : 420, { bounce: true });
        });
        const label = div(this.layer, 'waits-label', 220, 24);
        label.textContent = 'TODAY · 待ち · waiting on';
        place(label, { x: 190, y: -205, z: HAND_Z - 30 });
        await this.wait(300, token);
    }

    // ── The seat draw ───────────────────────────────────────────────────
    async seat({ instant = false } = {}) {
        const token = ++this.token;
        this.clear(); this.instant = instant; this.playing = !instant;
        tween.instant = instant;
        this.setRound({ jp: '席', en: 'the seat draw', honba: 0 });
        const winds = ['z1', 'z2', 'z3', 'z4'], to = [{ x: 0, z: 200, ry: 0 }, { x: 200, z: 0, ry: 90 }, { x: 0, z: -200, ry: 180 }, { x: -200, z: 0, ry: -90 }];
        const gs = winds.map((t, i) => {
            const g = tile3(this.layer, t, TILE, { down: true, cls: 'wind' });
            if (instant) {
                g.setFace(t); place(g, { ...to[i], y: -TILE.d / 2, rx: 90 });
                return g;
            }
            place(g, { x: -66 + i * 44, y: -TILE.d / 2, z: 40, rx: -90 });
            return g;
        });
        if (instant) { gs[0].classList.add('glow'); tween.instant = false; return; }
        try {
            await this.wait(400, token);
            for (let i = 0; i < 4; i++) {
                await tween(gs[i], { ...to[i], y: -TILE.d / 2, rx: -90 }, 340, { lift: 30 });
                sound.clack(i > 0);
                gs[i].setFace(winds[i]);
                await tween(gs[i], { rx: 90 }, 300, { lift: 20 });
                if (i) mood(this.pets[['', 'daruma', 'usagi', 'neko'][i]], 'cheer', 900);
                await this.wait(120, token);
            }
            gs[0].classList.add('glow');
        } catch (e) { if (e !== CANCEL) throw e; }
        if (token === this.token) this.playing = false;
    }

    /** Turns the dora tile over: a different tile each time. */
    async turnDora(t) {
        sound.clack();
        mood(this.pets.usagi, 'wow', 900);
        await tween(this.dora, { rx: 0, y: -55 }, 160);
        this.dora.setFace(t);
        await tween(this.dora, { rx: 90, y: -31 }, 200);
        this.dora.classList.add('up');
    }
}
