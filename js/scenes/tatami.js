/*
 * tatami.js — a summer afternoon in a tatami room.
 *
 * You are lying on the futon, looking out. The shoji are slid open onto the
 * veranda (engawa); past it, a garden of hydrangeas and a tree, then rice
 * fields, mountains, and a cumulonimbus building over them. A wind chime and a
 * bamboo blind hang from the eaves. A mosquito coil smokes in its pig. There
 * is watermelon on the veranda, a guitar by the post, and a radio.
 *
 * Everything is placed in metres and projected through one camera, so the
 * floor, the room and the view all share a vanishing point.
 */
(function () {
    'use strict';
    const P = window.Painter;
    const Stage = window.Stage;
    const { TAU, lerp } = P;

    const FOLIAGE = { deep: [14, 34, 86], shadow: [22, 50, 116], body: [34, 70, 146], light: [58, 100, 180], white: [92, 136, 210] };
    const HYDRANGEA = { deep: [64, 78, 170], shadow: [98, 114, 214], body: [136, 150, 238], light: [172, 182, 248], white: [205, 212, 254] };
    let L = null, cam = null, S = null;
    const chime = Stage.makeChime();

    // The room, what's in it and what moves are shared with the room's other scene (js/scenes/tatami/).
    const { R, C, makeCamera, paste } = window.TatamiRoom;
    const things = window.TatamiRoom.things(), air = window.TatamiRoom.air(chime, things);
    const { ridge, farmhouse, bakeRoom } = things;
    const { drawHeat, drawSun, drawBlind, drawChime, drawSmoke, drawBirds, drawFlies } = air;

    // ── Shapes ───────────────────────────────────────────────────────────

    /** Billows for a bush: a dome of small clumps. */
    function bushBillows(r, cx, baseY, width, height, n, rMin, rMax) {
        const out = [];
        for (let i = 0; i < n; i++) {
            const s = r() * 2 - 1;
            const dome = height * Math.sqrt(Math.max(0, 1 - s * s));
            const rad = lerp(rMin, rMax, r());
            out.push({ x: cx + (s * width) / 2, y: baseY - Math.pow(r(), 0.7) * dome + rad * 0.3, r: rad, z: r() * rad });
        }
        return out;
    }

    // ── Bake ─────────────────────────────────────────────────────────────

    function bake(L0) {
        L = L0;
        cam = makeCamera(L.W, L.H);
        const { W, H } = L;
        const p = cam.p;
        S = {};
        things.use(L, cam, S); air.use(L, cam, S);
        S.yEave = p(0, R.eaveH, R.eaveZ).y;
        S.yBeam = p(0, R.beam, R.zT).y;
        S.yEngawa = p(0, 0, R.engawaZ).y;
        S.yThreshold = p(0, 0, R.zT).y;
        S.xL = p(-R.shoji, 0, R.zT).x;
        S.xR = p(R.shoji, 0, R.zT).x;
        S.futon = cam.portrait ? { x0: -0.35, x1: 0.65 } : { x0: 0.35, x1: 1.4 };

        S.sky = bakeSky();
        S.clouds = bakeClouds(P.rng(808));
        S.far = bakeFar(P.rng(17));
        S.garden = bakeGarden(P.rng(23));
        S.room = bakeRoom(P.rng(31));
        S.over = P.layer(W, H, L.dpr);
        P.vignette(S.over.g, W, H, { strength: 0.45 });

        // Leaf shadows on the veranda.
        const r = P.rng(5);
        S.dapple = Array.from({ length: 16 }, () => ({ x: r(), z: r(), s: 0.06 + r() * 0.12, ph: r() * TAU }));
        S.dust = Array.from({ length: 40 }, () => ({ x: r(), y: r(), z: 0.4 + r() * 0.6, ph: r() * TAU, sp: 0.2 + r() * 0.5 }));
        S.flies = [0, 1].map(i => ({ hx: 0.3 + i * 0.35, hy: 0.55 + i * 0.1, x: 0, y: 0, tx: 0, ty: 0, next: 0, ph: i * 2 }));
        S.birds = null; S.nextBirds = 8;
    }

    function bakeSky() {
        const { W, H, dpr, u, tex } = L;
        const K = P.layer(W, H, dpr);
        const g = K.g;
        const sg = g.createLinearGradient(0, S.yEave, 0, cam.ye);
        sg.addColorStop(0, C.skyTop);
        sg.addColorStop(0.45, C.skyMid);
        sg.addColorStop(0.85, C.skyLow);
        sg.addColorStop(1, C.haze);
        g.fillStyle = sg;
        g.fillRect(0, 0, W, H);
        // A high veil of cirrus.
        g.save();
        g.globalAlpha = 0.16;
        g.fillStyle = '#e4edff';
        const r = P.rng(4);
        for (let i = 0; i < 6; i++) {
            g.beginPath();
            g.ellipse(S.xL + r() * (S.xR - S.xL), S.yEave + (cam.ye - S.yEave) * (0.08 + r() * 0.3), W * (0.04 + r() * 0.08), u * 0.3, -0.03, 0, TAU);
            g.fill();
        }
        g.restore();
        return K.canvas;
    }

    function bakeClouds(r) {
        const { dpr } = L;
        const list = [];
        const sky = cam.ye - S.yEave;
        const open = S.xR - S.xL;
        const scale = cam.portrait ? 1.5 : 1;

        // The tower, its crown cut off by the eave: too big for the frame.
        const tw = open * 0.36 * scale;
        const tower = P.cloud(P.towerBillows(r, cam.cx + open * 0.12, cam.ye + 4, tw, sky * 1.25), { dpr, seed: 6, flatBase: cam.ye + 2 });
        list.push({ ...tower, v: 0.8, alpha: 1 });

        const far = P.cloud(P.towerBillows(r, cam.cx - open * 0.3, cam.ye + 2, tw * 0.55, sky * 0.55), { dpr, seed: 12, flatBase: cam.ye + 1 });
        list.unshift({ ...far, v: 0.5, alpha: 0.8 });

        for (let i = 0; i < 5; i++) {
            const w = open * (0.05 + r() * 0.07);
            const cx = S.xL + open * r();
            const cy = cam.ye - sky * (0.04 + r() * 0.08);
            const c = P.cloud(P.puffBillows(r, cx, cy, w), { dpr, seed: 30 + i, flatBase: cy + w * 0.06 });
            list.unshift({ ...c, v: 1.3 + r(), alpha: 0.85 });
        }
        for (let i = 0; i < 3; i++) {
            const w = open * (0.07 + r() * 0.06) * scale;
            const cx = S.xL + open * (0.1 + i * 0.36 + r() * 0.08);
            const cy = S.yEave + sky * (0.2 + r() * 0.25);
            const c = P.cloud(P.puffBillows(r, cx, cy, w), { dpr, seed: 50 + i, flatBase: cy + w * 0.07 });
            list.push({ ...c, v: 3 + r() * 3, alpha: 1 });
        }
        list.forEach(c => { c.x0 = c.x; c.y0 = c.y; });
        return list;
    }

    function bakeFar(r) {
        const { W, H, dpr, u, tex } = L;
        const K = P.layer(W, H, dpr);
        const g = K.g;
        const { p, ye, f } = cam;
        const n = P.noise2D(91);

        // Mountains: far and pale, then nearer foothills.
        ridge(g, n, ye, f * 0.07, C.mtnFar, 3, 0.004);
        g.save();
        g.globalCompositeOperation = 'source-atop';
        g.fillStyle = 'rgba(210,225,255,0.18)';
        g.fillRect(0, ye - f * 0.1, W * 0.5, f * 0.1);
        g.restore();
        ridge(g, n, ye + 1, f * 0.03, C.mtnNear, 17, 0.009);

        // Fields: paddies in bands, receding to the foot of the hills.
        const ground = R.ground;
        const zs = [7, 8.5, 10.5, 13, 16.5, 21, 28, 38, 55, 85, 140, 260];
        for (let i = 0; i < zs.length; i++) {
            const yNear = p(0, ground, zs[i]).y;
            const yFar = i + 1 < zs.length ? p(0, ground, zs[i + 1]).y : ye + 2;
            const lit = i % 2 === 0;
            const fg = g.createLinearGradient(0, 0, W, 0);
            fg.addColorStop(0, lit ? '#4d80d4' : '#3b6bc2');
            fg.addColorStop(1, lit ? '#3f70c6' : '#3260b2');
            g.fillStyle = fg;
            g.fillRect(0, yFar, W, yNear - yFar + 1);
            // Rows of rice.
            g.strokeStyle = lit ? 'rgba(160,195,255,0.18)' : 'rgba(10,30,90,0.18)';
            g.lineWidth = 1;
            const rows = Math.max(1, Math.floor((yNear - yFar) / 3));
            for (let k = 1; k < rows; k++) {
                const yy = lerp(yFar, yNear, k / rows);
                g.beginPath(); g.moveTo(0, yy); g.lineTo(W, yy); g.stroke();
            }
            // The raised path between paddies.
            g.fillStyle = 'rgba(180,205,255,0.35)';
            g.fillRect(0, yFar, W, Math.max(1, (yNear - yFar) * 0.06));
        }

        // A grove on the far side of the fields, and a farmhouse.
        const groveY = p(0, ground, 120).y;
        const grove = P.cloud(P.clumpBillows(r, cam.cx - W * 0.3, groveY - f * 0.02, W * 0.26, f * 0.03, f * 0.008, f * 0.02, 2.2),
            { dpr, seed: 71, tones: FOLIAGE, rough: 0.28, blend: 0.12, edgeFreq: 0.1, flatBase: groveY });
        paste(g, grove);
        const grove2 = P.cloud(P.clumpBillows(r, cam.cx + W * 0.34, groveY - f * 0.012, W * 0.13, f * 0.02, f * 0.007, f * 0.017, 2.2),
            { dpr, seed: 72, tones: FOLIAGE, rough: 0.28, blend: 0.12, edgeFreq: 0.1, flatBase: groveY + 2 });
        paste(g, grove2);
        farmhouse(g, 24, 130);

        if (tex) P.grain(g, tex, W, H, { alpha: 0.08, mode: 'soft-light' });
        return K.canvas;
    }

    function bakeGarden(r) {
        const { W, H, dpr, u, tex } = L;
        const K = P.layer(W, H, dpr);
        const g = K.g;
        const { p, f } = cam;
        const gy = R.ground;

        // A low hedge along the back of the garden, parted in the middle.
        for (const [x0, x1] of [[-9, -1.4], [2.6, 10]]) {
            const z = 11;
            const a = p(x0, gy, z), b = p(x1, gy, z);
            const top = p(0, gy + 0.75, z).y;
            const hedge = P.cloud(P.clumpBillows(r, (a.x + b.x) / 2, (a.y + top) / 2, (b.x - a.x) / 2, (a.y - top) / 1.6, f * 0.01, f * 0.024, 2.2),
                { dpr, seed: 81 + Math.round(x0), tones: FOLIAGE, rough: 0.3, blend: 0.12, edgeFreq: 0.09, flatBase: a.y });
            paste(g, hedge);
        }

        // The tree on the left, reaching up past the eaves.
        {
            const z = 7.5, x = cam.portrait ? -2.6 : -3.9;
            const base = p(x, gy, z), top = p(x, gy + 2.6, z);
            const tw = (0.22 * f) / z;
            g.fillStyle = '#121d4c';
            g.beginPath();
            g.moveTo(base.x - tw, base.y);
            g.quadraticCurveTo(base.x - tw * 0.4, (base.y + top.y) / 2, top.x - tw * 0.3, top.y);
            g.lineTo(top.x + tw * 0.5, top.y);
            g.quadraticCurveTo(base.x + tw * 0.6, (base.y + top.y) / 2, base.x + tw, base.y);
            g.fill();
            g.fillStyle = 'rgba(120,150,230,0.25)';
            g.fillRect(base.x - tw * 0.6, top.y, tw * 0.3, base.y - top.y);
            const c0 = p(x + 0.5, gy + 3.7, z);
            const crown = P.cloud(
                P.clumpBillows(r, c0.x, c0.y, (1.9 * f) / z, (1.35 * f) / z, (0.22 * f) / z, (0.5 * f) / z, 1.6),
                { dpr, seed: 90, tones: FOLIAGE, rough: 0.3, blend: 0.14, edgeFreq: 0.08, light: [-0.5, -0.75, 0.45] }
            );
            paste(g, crown);
            S.treeCrown = crown;
        }

        // Hydrangeas in front of the veranda.
        for (const [x, z, w, h, seed] of [[-1.25, 6.0, 1.3, 1.0, 1], [1.7, 6.4, 1.5, 0.95, 2], [-2.9, 6.6, 1.0, 0.8, 3]]) {
            const base = p(x, gy, z);
            const wpx = (w * f) / z, hpx = (h * f) / z;
            const leaves = P.cloud(bushBillows(r, base.x, base.y, wpx, hpx, 50, (0.09 * f) / z, (0.18 * f) / z),
                { dpr, seed: 100 + seed, tones: FOLIAGE, rough: 0.3, blend: 0.12, edgeFreq: 0.1, flatBase: base.y });
            paste(g, leaves);
            // Flower heads, each a ball of florets.
            const heads = 5 + Math.floor(r() * 3);
            for (let k = 0; k < heads; k++) {
                const s = r() * 2 - 1;
                const hx = base.x + (s * wpx) / 2.4;
                const hy = base.y - hpx * (0.55 + r() * 0.4) * Math.sqrt(1 - s * s * 0.6);
                const hr = (0.13 * f) / z * (0.8 + r() * 0.4);
                const florets = Array.from({ length: 9 }, () => ({ x: hx + (r() - 0.5) * hr * 1.3, y: hy + (r() - 0.5) * hr, r: hr * (0.35 + r() * 0.25), z: r() * hr * 0.3 }));
                paste(g, P.cloud(florets, { dpr, seed: 200 + seed * 10 + k, tones: HYDRANGEA, rough: 0.35, blend: 0.2, edgeFreq: 0.14 }));
            }
        }

        if (tex) P.grain(g, tex, W, H, { alpha: 0.1, mode: 'soft-light' });
        return K.canvas;
    }

    // ── The room ─────────────────────────────────────────────────────────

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
        ctx.drawImage(S.far, 0, 0, W, H);
        drawHeat(ctx, t);
        ctx.drawImage(S.garden, 0, 0, W, H);
        drawFlies(ctx, t);
        ctx.drawImage(S.room, 0, 0, W, H);

        drawSun(ctx, t, w);
        drawBlind(ctx, t, w);
        drawChime(ctx, t);
        drawSmoke(ctx, t, w);

        ctx.drawImage(S.over.canvas, 0, 0, W, H);
        if (tex) {
            const j = still ? 0 : Math.floor(t * 12) % 4;
            P.grain(ctx, tex, W, H, { alpha: 0.06, mode: 'overlay', ox: j * 37, oy: j * 53 });
        }
    }

    Stage.register('tatami', {
        caption: 'lazy summer days',
        ambience: 'cicadas',
        bake,
        frame,
        step: (t, dt) => chime.step(t, dt)
    });
})();
