/*
 * futon.js — lying on the futon, looking out of a big open window.
 *
 * Low and straight on, from the floor of a tatami room. The sliding glass
 * doors are pushed back, and the opening is nearly all sky: a cumulonimbus
 * climbing out of the top of the frame. On the balcony, a towel and a T-shirt
 * dry on the laundry pole and flap in the wind; past the railing, the town and
 * the hills sit low on the horizon. A sheer curtain breathes on the right.
 */
(function () {
    'use strict';
    const P = window.Painter;
    const Stage = window.Stage;
    const { TAU } = P;

    const FOLIAGE = { deep: [16, 36, 92], shadow: [26, 56, 124], body: [40, 78, 156], light: [66, 108, 190], white: [100, 142, 214] };

    let L = null, cam = null, S = null;
    const chime = Stage.makeChime();

    // The room and what's in it, and what moves, are in js/scenes/futon/.
    const { R, makeCamera, paste } = window.FutonRoom;
    const things = window.FutonRoom.things(), air = window.FutonRoom.air(chime);
    const { bakeRoom } = things;
    const { drawLaundry, drawSun, drawChime, drawCurtain, drawSmoke, drawBirds } = air;

    // ── Bake ─────────────────────────────────────────────────────────────

    function bake(L0) {
        L = L0;
        cam = makeCamera(L.W, L.H);
        const { p } = cam;
        S = {};
        things.use(L, cam, S); air.use(L, cam, S);
        S.top = p(0, R.head, R.zW).y;
        S.bottom = p(0, R.sill, R.zW).y;
        S.xL = p(-R.win, 0, R.zW).x;
        S.xR = p(R.win, 0, R.zW).x;

        S.sky = bakeSky();
        S.clouds = bakeClouds(P.rng(2024));
        S.view = bakeView(P.rng(9));
        S.room = bakeRoom(P.rng(41));
        S.over = P.layer(L.W, L.H, L.dpr);
        P.vignette(S.over.g, L.W, L.H, { strength: 0.5 });

        const r = P.rng(3);
        S.dust = Array.from({ length: 44 }, () => ({ x: r(), y: r(), z: 0.4 + r() * 0.6, ph: r() * TAU, sp: 0.2 + r() * 0.5 }));
        S.birds = null; S.nextBirds = 5;
    }

    function bakeSky() {
        const { W, H, dpr } = L;
        const K = P.layer(W, H, dpr);
        const g = K.g;
        const sg = g.createLinearGradient(0, S.top, 0, cam.ye);
        sg.addColorStop(0, '#0f37b8');
        sg.addColorStop(0.4, '#215fe6');
        sg.addColorStop(0.82, '#5f96f4');
        sg.addColorStop(1, '#b4cefd');
        g.fillStyle = sg;
        g.fillRect(0, 0, W, H);
        return K.canvas;
    }

    function bakeClouds(r) {
        const { dpr } = L;
        const list = [];
        const sky = cam.ye - S.top;
        const open = S.xR - S.xL;
        const k = cam.portrait ? 1.6 : 1;

        // The main tower, far too tall for the window.
        const tw = open * 0.5 * k;
        const tower = P.cloud(P.towerBillows(r, cam.cx - open * 0.04, cam.ye + 6, tw, sky * 1.35), { dpr, seed: 14, flatBase: cam.ye + 4, detail: 2, haze: 0.18 });
        list.push({ ...tower, v: 0.7, alpha: 1 });
        // A second, further back, to the right.
        const t2 = P.cloud(P.towerBillows(r, cam.cx + open * 0.34, cam.ye + 4, tw * 0.5, sky * 0.7), { dpr, seed: 19, flatBase: cam.ye + 2, detail: 2, haze: 0.35 });
        list.unshift({ ...t2, v: 0.5, alpha: 0.85 });
        // A bank of small cumulus along the horizon.
        for (let i = 0; i < 7; i++) {
            const w = open * (0.05 + r() * 0.07);
            const cx = S.xL + open * (i / 6) + (r() - 0.5) * open * 0.08;
            const cy = cam.ye - sky * (0.02 + r() * 0.06);
            const c = P.cloud(P.puffBillows(r, cx, cy, w), { dpr, seed: 60 + i, flatBase: cy + w * 0.06, detail: 1, haze: 0.45 });
            list.unshift({ ...c, v: 1.2 + r(), alpha: 0.8 });
        }
        // Loose puffs up high, closer and quicker.
        for (let i = 0; i < 3; i++) {
            const w = open * (0.06 + r() * 0.05) * k;
            const cx = S.xL + open * (0.12 + i * 0.38);
            const cy = S.top + sky * (0.12 + r() * 0.2);
            const c = P.cloud(P.puffBillows(r, cx, cy, w), { dpr, seed: 80 + i, flatBase: cy + w * 0.07, detail: 2, haze: 0.1 });
            list.push({ ...c, v: 3 + r() * 3, alpha: 1 });
        }
        list.forEach(c => { c.x0 = c.x; c.y0 = c.y; });
        return list;
    }

    /** Past the balcony: hills and town low on the horizon, then the railing. */
    function bakeView(r) {
        const { W, H, dpr, u, tex } = L;
        const K = P.layer(W, H, dpr);
        const g = K.g;
        const { p, ye, f } = cam;
        const n = P.noise2D(5);

        // Far hills.
        g.beginPath();
        g.moveTo(-10, ye + 2);
        for (let x = -10; x <= W + 10; x += 4) g.lineTo(x, ye - f * 0.035 * (0.3 + n(x * 0.004, 2, 4) * 1.1));
        g.lineTo(W + 10, ye + 2);
        g.closePath();
        g.fillStyle = '#7f9fe2';
        g.fill();

        // The town below, roofs packed together, getting darker and nearer.
        g.fillStyle = '#4c72c8';
        g.fillRect(0, ye, W, H - ye);
        for (let row = 0; row < 4; row++) {
            const y = ye + row * f * 0.012;
            const shade = ['#6085d4', '#4f75c8', '#3f63b8', '#3254a6'][row];
            let x = -20 + r() * 30;
            while (x < W + 20) {
                const w = f * (0.02 + r() * 0.025) * (1 + row * 0.35);
                const h = f * (0.008 + r() * 0.008) * (1 + row * 0.3);
                g.fillStyle = shade;
                g.beginPath();
                g.moveTo(x, y + h * 1.4);
                g.lineTo(x + w * 0.2, y);
                g.lineTo(x + w * 0.8, y);
                g.lineTo(x + w, y + h * 1.4);
                g.closePath();
                g.fill();
                g.fillStyle = 'rgba(200,220,255,0.35)';
                g.fillRect(x + w * 0.2, y, w * 0.6, 1);
                x += w * (0.85 + r() * 0.4);
            }
        }
        // Treetops between the houses.
        for (let i = 0; i < 6; i++) {
            const cx = W * r(), cy = ye + f * (0.01 + r() * 0.03);
            const c = P.cloud(P.clumpBillows(r, cx, cy, f * (0.03 + r() * 0.03), f * 0.012, f * 0.006, f * 0.014, 2), { dpr, seed: 120 + i, tones: FOLIAGE, rough: 0.3, blend: 0.12, edgeFreq: 0.1 });
            paste(g, c);
        }
        // Haze over the far side.
        const hz = g.createLinearGradient(0, ye - f * 0.04, 0, ye + f * 0.04);
        hz.addColorStop(0, 'rgba(190,212,255,0)');
        hz.addColorStop(0.5, 'rgba(190,212,255,0.35)');
        hz.addColorStop(1, 'rgba(190,212,255,0)');
        g.fillStyle = hz;
        g.fillRect(0, ye - f * 0.04, W, f * 0.08);

        // Balcony floor.
        const bf0 = p(0, R.sill - 0.02, R.zW).y, bf1 = p(0, R.sill - 0.02, R.balconyZ).y;
        g.fillStyle = '#2e4590';
        g.fillRect(0, bf1, W, H - bf1);
        g.fillStyle = 'rgba(170,200,255,0.4)';
        g.fillRect(0, bf1, W, 1.5);

        // Railing: a top rail, a lower rail, and balusters.
        const top = p(0, R.railH + R.sill, R.balconyZ).y, low = p(0, R.sill + 0.12, R.balconyZ).y;
        const bw = Math.max(1, (0.018 * f) / R.balconyZ);
        g.fillStyle = '#1b2b6a';
        for (let x = -6; x <= 6; x += 0.11) {
            const sx = p(x, 0, R.balconyZ).x;
            g.fillRect(sx - bw / 2, top, bw, bf1 - top);
        }
        g.fillRect(0, top - bw * 1.6, W, bw * 2.6);
        g.fillRect(0, low, W, bw * 1.4);
        g.fillStyle = 'rgba(180,205,255,0.55)';
        g.fillRect(0, top - bw * 1.6, W, 1);

        // The laundry pole and its brackets.
        const pole = p(0, R.poleH, R.poleZ);
        g.fillStyle = '#9cb2e8';
        g.fillRect(0, pole.y - 1.5, W, Math.max(2.5, u * 0.35));
        g.fillStyle = '#1b2b6a';
        for (const x of [-2.3, 2.3]) {
            const a = p(x, R.poleH, R.poleZ), b = p(x, R.head + 0.15, R.zW + 0.1);
            g.fillRect(a.x - 2, b.y, 4, a.y - b.y + 4);
        }

        if (tex) P.grain(g, tex, W, H, { alpha: 0.1, mode: 'soft-light' });
        if (!S.brush) S.brush = P.brushTexture(512, 7);
        P.grain(g, S.brush, W, H, { alpha: 0.6, mode: 'overlay' });
        return K.canvas;
    }

    // ── Frame ────────────────────────────────────────────────────────────

    function frame(ctx, t) {
        const { W, H, u, still, tex } = L;
        const w = Stage.wind(t);

        ctx.drawImage(S.sky, 0, 0, W, H);
        for (const c of S.clouds) {
            const startX = S.xL - c.w - u * 4;
            const span = (S.xR - S.xL) + c.w + u * 8;
            const x = startX + ((((c.x0 - startX) + c.v * t) % span) + span) % span;
            ctx.globalAlpha = c.alpha;
            ctx.drawImage(c.canvas, x, c.y0, c.w, c.h);
        }
        ctx.globalAlpha = 1;
        drawBirds(ctx, t);
        ctx.drawImage(S.view, 0, 0, W, H);
        drawLaundry(ctx, t, w);
        ctx.drawImage(S.room, 0, 0, W, H);

        drawSun(ctx, t);
        drawChime(ctx, t);
        drawCurtain(ctx, t, w);
        drawSmoke(ctx, t, w);

        ctx.drawImage(S.over.canvas, 0, 0, W, H);
        if (tex) {
            const j = still ? 0 : Math.floor(t * 12) % 4;
            P.grain(ctx, tex, W, H, { alpha: 0.06, mode: 'overlay', ox: j * 37, oy: j * 53, keepAlpha: false });
        }
    }

    Stage.register('futon', {
        caption: 'lazy summer days',
        ambience: 'cicadas',
        bake,
        frame,
        step: (t, dt) => chime.step(t, dt)
    });
})();
