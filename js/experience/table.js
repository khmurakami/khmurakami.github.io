// The mahjong table in the Experience room, seen from my seat: the square table with its
// wall and the round in the middle, the three plushes across and either side, the ponds
// of discards, and my hand along the front.
//
// A hand plays out step by step: the tiles come over from the wall in fours and turn up,
// everyone discards in turn, riichi if the hand calls it, then the winning tile and the
// call (ツモ or ロン), and the hand lays down as its four sets and a pair, each set
// numbered for the thing I did there. The hand still being played stops at riichi, with
// the tiles it's waiting on shown beside it. A click on the table skips to the end.

import { add, tile, move, glide, flip } from './tiles.js?v=20261128-2020';
import { plush, mood } from './pets.js?v=20261128-2020';
import * as sound from './sound.js?v=20261128-2020';
import { plain } from './hands.js?v=20261128-2020';

export const SIZE = { w: 760, h: 780 };
const C = 380;                                  // the middle of the table
const T = { x: 130, y: 140, s: 500 };           // the table
const HAND = { y: 694, w: 48, h: 66, step: 50 };
const POND = { w: 25, h: 33, step: 27, row: 36, per: 6 };
const CANCEL = Symbol('cancel');

// Who sits where: me at the front, then round the table the way play goes.
const SEATS = [
    { kind: 'me' },
    { kind: 'daruma', x: 696, y: 368, size: 0.92, rot: -90, pond: (i) => [494 + Math.floor(i / POND.per) * POND.row, 448 - (i % POND.per) * POND.step], row: { x: 612, y: 380, r: -90 } },
    { kind: 'usagi', x: 380, y: 94, size: 0.95, rot: 180, pond: (i) => [448 - (i % POND.per) * POND.step, 266 - Math.floor(i / POND.per) * POND.row], row: { x: 380, y: 160, r: 0 } },
    { kind: 'neko', x: 64, y: 368, size: 0.92, rot: 90, pond: (i) => [266 - Math.floor(i / POND.per) * POND.row, 312 + (i % POND.per) * POND.step], row: { x: 148, y: 380, r: 90 } }
];
const myPond = i => [312 + (i % POND.per) * POND.step, 494 + Math.floor(i / POND.per) * POND.row];

// What everyone throws away before the hand is won: tiles no one here is collecting.
const THROWS = [['z4', 'm9', 'p1'], ['z2', 'p9', 's9'], ['s1', 'z6', 'm1'], ['m1', 'z7', 'p9']];

export class Table {
    constructor(svg, { onSkip = () => {} } = {}) {
        this.svg = svg; this.token = 0; this.onSkip = onSkip;
        svg.setAttribute('viewBox', `0 0 ${SIZE.w} ${SIZE.h}`);
        svg.replaceChildren();
        // The table: a square of mat, its edge drawn twice, as the house draws a room.
        add(svg, 'rect', { x: T.x, y: T.y, width: T.s, height: T.s, rx: 14 }, 'mat');
        add(svg, 'rect', { x: T.x + 8, y: T.y + 8, width: T.s - 16, height: T.s - 16, rx: 9 }, 'mat-line');
        // The wall, round the middle, with the dora tile in it.
        const wall = add(svg, 'g', {}, 'wall');
        for (let k = 0; k < 9; k++) {
            const d = -64 + k * 16;
            add(wall, 'rect', { x: C + d - 7, y: C - 84, width: 14, height: 19, rx: 3 });
            add(wall, 'rect', { x: C + d - 7, y: C + 65, width: 14, height: 19, rx: 3 });
            add(wall, 'rect', { x: C - 84, y: C + d - 7, width: 19, height: 14, rx: 3 });
            add(wall, 'rect', { x: C + 65, y: C + d - 7, width: 19, height: 14, rx: 3 });
        }
        // The middle: the round, the bonus sticks, the riichi sticks.
        add(svg, 'rect', { x: C - 56, y: C - 56, width: 112, height: 112, rx: 10 }, 'centre');
        this.roundJp = add(svg, 'text', { x: C, y: C - 4 }, 'round-jp');
        this.roundEn = add(svg, 'text', { x: C, y: C + 18 }, 'round-en');
        this.sticks = add(svg, 'g', {}, 'sticks');
        // The others' hands, face down in front of them, and the plushes themselves.
        this.pets = {};
        for (const s of SEATS.slice(1)) {
            const row = add(svg, 'g', { transform: `translate(${s.row.x} ${s.row.y}) rotate(${s.row.r})` }, 'their-hand');
            for (let k = 0; k < 13; k++) add(row, 'rect', { x: -123 + k * 19, y: -9, width: 17, height: 18, rx: 3 });
            this.pets[s.kind] = plush(svg, s.kind, s.x, s.y, s.size);
        }
        // The dora tile, face down in the wall: turn it over for a little bonus.
        this.dora = tile(svg, 'z1', 22, 30, { back: true, cls: 'dora' });
        move(this.dora, { x: C + 48, y: C - 75 });
        this.dora.setAttribute('role', 'button'); this.dora.setAttribute('tabindex', '0');
        this.dora.setAttribute('aria-label', 'The dora tile: turn it over');
        add(this.dora, 'circle', { cx: 13, cy: -17, r: 3 }, 'sparkle');
        this.layer = add(svg, 'g', {}, 'play');
        this.stamp = add(svg, 'g', { transform: `translate(${C} ${C})` }, 'stamp');
        this.stampText = add(this.stamp, 'text', { x: 0, y: 22 });
        move(this.stamp, { x: C, y: C, s: 0.2, o: 0 });
        svg.addEventListener('click', e => { if (this.playing && !e.target.closest('.dora')) this.skip(); });
    }

    // ── Pieces ────────────────────────────────────────────────────────────
    clear() { this.layer.replaceChildren(); this.sticks.replaceChildren(); move(this.stamp, { x: C, y: C, s: 0.2, o: 0 }); this.mine = []; this.drawn = null; this.badges = []; }
    setRound(round, sticks = {}) {
        this.roundJp.textContent = round.jp.replace(/ .*/, '');
        this.roundEn.textContent = round.honba ? `${round.honba}本場` : round.en;
        this.sticks.replaceChildren();
        const n = (sticks.honba || 0) + (sticks.riichi ? 1 : 0);
        for (let k = 0; k < n; k++) {
            const riichi = sticks.riichi && k === n - 1, y = C + 34 + k * 7 - (n - 1) * 3.5;
            const g = add(this.sticks, 'g', {}, `stick${riichi ? ' riichi' : ''}`);
            add(g, 'rect', { x: C - 30, y: y - 2, width: 60, height: 4, rx: 2 });
            if (riichi) add(g, 'circle', { cx: C, cy: y, r: 1.6 }, 'dot');
            else for (const d of [-20, -14, 14, 20]) add(g, 'circle', { cx: C + d, cy: y, r: 0.9 }, 'dot');
        }
    }
    handSlot(i, n = 13) { return { x: C - ((n - 1) * HAND.step) / 2 - 8 + i * HAND.step, y: HAND.y }; }
    async wait(ms, token) { await new Promise(r => setTimeout(r, this.instant ? 0 : ms)); if (token !== this.token) throw CANCEL; }

    /** Puts a discard into a pond: from the seat, set down with a clack. */
    async discard(seat, t, i, token, { sideways = false } = {}) {
        const s = SEATS[seat], [x, y] = seat ? s.pond(i) : myPond(i);
        const g = tile(this.layer, t, POND.w, POND.h, { cls: 'pond' });
        const from = seat ? { x: s.x, y: s.y, s: 0.6, o: 0, r: s.rot } : { x: C, y: HAND.y - 20, s: 1.4, o: 0 };
        move(g, from);
        if (seat) mood(this.pets[s.kind], 'tap', 500);
        await glide(g, { x, y, s: 1, o: 1, r: (seat ? s.rot : 0) + (sideways ? 90 : 0) }, this.instant ? 0 : 260);
        sound.clack(seat > 0);
        await this.wait(120, token);
        return g;
    }

    // ── A hand ────────────────────────────────────────────────────────────
    /** Plays hand `h` from the deal to the end; resolves when it's done (or when skipped). */
    async play(h, { instant = false } = {}) {
        const token = ++this.token;
        this.instant = instant; this.playing = !instant; this.hand = h;
        glide.instant = instant;
        try { await this.run(h, token); } catch (e) { if (e !== CANCEL) throw e; return; }
        finally { if (token === this.token) { this.playing = false; glide.instant = false; } }
    }
    /** Skips whatever is playing to its end. */
    skip() { if (!this.playing || !this.hand) return; this.onSkip(); this.play(this.hand, { instant: true }).then(() => this.done && this.done(this.hand)); }

    async run(h, token) {
        this.clear();
        for (const p of Object.values(this.pets)) mood(p, 'idle');
        this.setRound(h.round, { honba: h.round.honba });
        const hand13 = this.thirteen(h);
        // The deal: tiles come over from the wall in fours, face down, then turn up.
        hand13.forEach((t, i) => {
            const g = tile(this.layer, t, HAND.w, HAND.h, { back: true, cls: 'mine' });
            move(g, { x: C, y: C + 74, s: 0.35, o: 0 });
            this.mine.push(g);
        });
        for (const [a, b] of [[0, 4], [4, 8], [8, 12], [12, 13]]) {
            await Promise.all(this.mine.slice(a, b).map((g, k) => glide(g, { ...this.handSlot(a + k), s: 1, o: 1 }, this.instant ? 0 : 300)));
            sound.clack();
            await this.wait(90, token);
        }
        await Promise.all(this.mine.map((g, i) => new Promise(r => setTimeout(r, this.instant ? 0 : i * 28)).then(() => (this.instant ? g.setFace(g.dataset.real) : flip(g, g.dataset.real, 180)))));
        await this.wait(250, token);
        // Two goes round the table.
        const n = [0, 0, 0, 0];
        for (let round = 0; round < 2; round++) for (let seat = 0; seat < 4; seat++) {
            const riichiNow = h.yaku.riichi && seat === 0 && round === 1;
            const g = await this.discard(seat, THROWS[seat][round], n[seat]++, token, { sideways: riichiNow });
            if (riichiNow) await this.riichi(h, token);
            else if (seat === 0) await this.wait(60, token);
            if (round === 0 && seat === 3 && h.kind === 'ittsu') mood(this.pets.neko, 'sleep');   // a long hand: someone nods off
            void g;
        }
        if (h.present) return this.waiting(h, token);
        // The winning tile: drawn from the wall, or thrown by Usagi.
        const ron = h.yaku.call === 'ron';
        let g;
        if (ron) {
            const thrown = await this.discard(2, h.win, n[2]++, token);
            thrown.classList.add('glow');
            await this.wait(380, token);
            g = thrown; g.classList.remove('pond');
            await glide(g, { ...this.handSlot(13), r: 0, s: HAND.w / POND.w * 0.999 }, this.instant ? 0 : 420);
            this.swapToHandTile(g, h.win);
        } else {
            g = tile(this.layer, h.win, HAND.w, HAND.h, { back: true, cls: 'mine glow' });
            move(g, { x: C, y: C + 74, s: 0.35, o: 0 });
            await glide(g, { ...this.handSlot(13), s: 1, o: 1 }, this.instant ? 0 : 380);
            sound.clack();
            this.instant ? g.setFace(h.win) : await flip(g, h.win, 200);
        }
        this.drawn = this.layer.lastChild;
        await this.wait(220, token);
        // The call.
        this.stampText.textContent = ron ? 'ロン!' : 'ツモ!';
        sound.call();
        glide(this.stamp, { x: C, y: C, s: 1, o: 1 }, this.instant ? 0 : 420, { bounce: true });
        mood(this.pets.usagi, ron ? 'pout' : 'wow', ron ? 2600 : 1400);
        mood(this.pets.neko, 'wow', 1400);
        mood(this.pets.daruma, 'cheer', 1600);
        sound.pop();
        await this.wait(900, token);
        await glide(this.stamp, { x: C, y: C, s: 1.15, o: 0 }, this.instant ? 0 : 300);
        await this.layDown(h, token);
    }

    /** The thirteen tiles in hand before the last one comes: the fourteen less the winning tile. */
    thirteen(h) {
        const all = [...h.sets.flat(), ...h.pair];
        if (h.present) return all;
        const k = all.indexOf(h.win);
        return all.filter((_, i) => i !== k);
    }
    swapToHandTile(g, t) {
        const at = g._at; g.remove();
        const n = tile(this.layer, t, HAND.w, HAND.h, { cls: 'mine glow' });
        move(n, { ...at, s: 1 });
        return n;
    }

    async riichi(h, token) {
        this.say('リーチ!');
        sound.knock();
        mood(this.pets.daruma, 'wow', 1300);
        mood(this.pets.usagi, 'wow', 1300);
        this.setRound(h.round, { honba: h.round.honba, riichi: true });
        await this.wait(650, token);
    }
    /** A small call from my side of the table (リーチ!). */
    say(text) {
        const g = add(this.layer, 'g', {}, 'bubble');
        add(g, 'rect', { x: -44, y: -20, width: 88, height: 34, rx: 17 });
        add(g, 'text', { x: 0, y: 4 }).textContent = text;
        move(g, { x: C + 150, y: HAND.y - 70, s: 0.4, o: 0 });
        glide(g, { s: 1, o: 1 }, this.instant ? 0 : 260, { bounce: true });
        setTimeout(() => glide(g, { o: 0, y: HAND.y - 86 }, this.instant ? 0 : 400), this.instant ? 0 : 1100);
    }

    /** The hand lays down as its sets and a pair, each set numbered for what I did there. */
    async layDown(h, token) {
        const tiles = [...this.layer.querySelectorAll('.mine')];
        const groups = [...h.sets, h.pair];
        // Match each tile in hand to its place in a set (the winning tile included).
        const pool = tiles.map(g => ({ g, t: g.dataset.t || g.dataset.real }));
        const gap = 10, width = 14 * HAND.step + 4 * gap;
        let x = C - width / 2 + HAND.w / 2;
        const moves = [];
        groups.forEach((grp, gi) => {
            const xs = [];
            for (const t of grp) {
                const k = pool.findIndex(p => p.t === t || plain(p.t) === plain(t));
                const p = pool.splice(k, 1)[0];
                if (p) moves.push(glide(p.g, { x, y: HAND.y, r: 0, s: 1 }, this.instant ? 0 : 420));
                xs.push(x); x += HAND.step;
            }
            x += gap;
            if (gi < 4 && h.did.some(d => d.set === gi)) this.badge(gi, (xs[0] + xs.at(-1)) / 2);
        });
        sound.clack();
        await Promise.all(moves);
        await this.wait(150, token);
    }
    badge(i, x) {
        const g = add(this.layer, 'g', { 'data-set': i }, 'badge');
        add(g, 'circle', { cx: 0, cy: 0, r: 11 });
        add(g, 'text', { x: 0, y: 4 }).textContent = String(i + 1);
        move(g, { x, y: HAND.y + 50, s: 0.3, o: 0 });
        glide(g, { s: 1, o: 1 }, this.instant ? 0 : 300, { bounce: true });
        this.badges.push(g);
    }
    /** Lights the tiles of set `i` (or none). */
    light(i) {
        for (const b of this.badges) b.classList.toggle('on', Number(b.dataset.set) === i);
    }

    /** The hand still being played: riichi declared, the tiles it waits on shown beside it, faint. */
    async waiting(h, token) {
        mood(this.pets.neko, 'sleep');
        const n = h.waits.length;
        h.waits.forEach((t, i) => {
            const g = tile(this.layer, t, HAND.w * 0.8, HAND.h * 0.8, { cls: 'ghost' });
            move(g, { x: C + 140 - (n - 1) * 22 + i * 44, y: HAND.y - 92, s: 0.6, o: 0 });
            glide(g, { s: 1, o: 1 }, this.instant ? 0 : 400, { bounce: true });
        });
        const label = add(this.layer, 'text', { x: C + 140, y: HAND.y - 132 }, 'waits-label');
        label.textContent = 'TODAY · 待ち · waiting on';
        await this.wait(300, token);
    }

    // ── The seat draw ─────────────────────────────────────────────────────
    /** Before the first hand: the four winds, face down; mine turns up 東, and the others take theirs. */
    async seat(token = ++this.token) {
        this.clear(); this.playing = true; this.hand = null;
        this.setRound({ jp: '席', en: 'the seat draw', honba: 0 });
        const winds = ['z1', 'z2', 'z3', 'z4'], to = [[C, 520], [570, C], [C, 220], [190, C]];
        const gs = winds.map((t, i) => {
            const g = tile(this.layer, t, 34, 46, { back: true, cls: 'wind' });
            move(g, { x: C - 60 + i * 40, y: C - 110, s: 0.9 });
            return g;
        });
        try {
            await this.wait(500, token);
            for (let i = 0; i < 4; i++) {
                await glide(gs[i], { x: to[i][0], y: to[i][1], s: 1 }, 320);
                sound.clack(i > 0);
                await flip(gs[i], winds[i], 220);
                if (i) mood(this.pets[SEATS[i].kind], 'cheer', 900);
                await this.wait(120, token);
            }
            gs[0].classList.add('glow');
        } catch (e) { if (e !== CANCEL) throw e; }
        this.playing = false;
    }

    // ── The dora tile ─────────────────────────────────────────────────────
    /** Turns the dora tile over: a different tile each time, and a little fact to go with it. */
    async turnDora(t) {
        sound.clack();
        mood(this.pets.usagi, 'wow', 900);
        await flip(this.dora, t, 260);
        this.dora.classList.add('up');
    }
}
