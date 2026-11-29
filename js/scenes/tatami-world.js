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
 *
 * tatami-world: the same room, with the view out of it on the new framework.
 * The sky is js/sky.js's physical model at the clock's hour (?time=HH:MM,
 * afternoon by default); the clouds are js/stack.js volumes painted in flat
 * bands by LivingSky.PaintedCloud (js/scene.js). Keep it a drawing.
 */
(function () {
    'use strict';
    const P = window.Painter;
    const Stage = window.Stage;
    const { Clock, Sky, Stack } = window;
    const { TAU, lerp, clamp } = P;

    let L = null, cam = null, S = null;
    const query = new URLSearchParams(location.search);
    const clock = query.has('time') ? Clock.fromQuery(query) : new Clock({ paused: true, time: ((15 - 6) / 13.5) * 180 });
    const SKY = new Sky({ haze: 0.1, exposure: 11 });
    const LS = window.LivingSky;
    // In the pixel look, plants are Gaussian splats: leaf-shaped dabs (js/splat.js).
    const PIXEL = (query.get('style') || window.STAGE_STYLE) === 'pixel' && !!window.Splat;
    const chime = Stage.makeChime();

    // The room, what's in it and what moves are shared with the room's other scene (js/scenes/tatami/).
    const { R, C, makeCamera, paste } = window.TatamiRoom;
    const things = window.TatamiRoom.things(), air = window.TatamiRoom.air(chime, things);
    const { ridge, farmhouse, bakeRoom } = things;
    const { drawHeat, drawSun, drawBlind, drawChime, drawSmoke, drawBirds, drawFlies } = air;

    /**
     * Where your head is, -1..1 each way: the mouse on a desk, a drag or the
     * phone's tilt on a phone. Near things shift more than far ones, so the
     * room has depth; frame() turns it into a shift per layer.
     */
    const view = { x: 0, y: 0, tx: 0, ty: 0, drag: null, tilt: false };
    addEventListener('pointerdown', e => {
        if (e.pointerType !== 'mouse') view.drag = { x: e.clientX, y: e.clientY, tx: view.tx, ty: view.ty };
    });
    addEventListener('pointermove', e => {
        if (view.drag) {
            const k = 2.5 / Math.min(innerWidth, innerHeight);
            view.tx = clamp(view.drag.tx - (e.clientX - view.drag.x) * k, -1, 1);
            view.ty = clamp(view.drag.ty - (e.clientY - view.drag.y) * k, -1, 1);
        } else if (e.pointerType === 'mouse' && !view.tilt) {
            view.tx = (e.clientX / innerWidth) * 2 - 1;
            view.ty = (e.clientY / innerHeight) * 2 - 1;
        }
    });
    for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => { view.drag = null; });
    addEventListener('deviceorientation', e => {
        if (e.gamma == null || view.drag) return;
        view.tilt = true;
        view.tx = clamp(e.gamma / 25, -1, 1);
        view.ty = clamp((e.beta - 50) / 25, -1, 1);
    });
    // ?look=x,y holds the head still at a place, for renders.
    if (query.has('look')) {
        const [x, y] = query.get('look').split(',').map(Number);
        view.x = view.tx = x || 0; view.y = view.ty = y || 0;
    }
    function stepView(dt) {
        const k = 1 - Math.exp(-dt * 3);
        view.x += (view.tx - view.x) * k;
        view.y += (view.ty - view.y) * k;
    }

    // ── Shapes ───────────────────────────────────────────────────────────

    /**
     * Any Stack shape painted puff by puff in a Layers style, lit like the
     * clouds: `width` px wide, centred on cx, its base on baseY. Paste it.
     */
    function form(shape, cx, baseY, width, { style = 'foliage', parts = {}, fog = 0, sky = [255, 255, 255], max = 1600 } = {}) {
        const b = Stack.bounds(shape);
        const aspect = (b.top + (b.z1 - b.z0) * 0.35) / (b.x1 - b.x0) * 1.2 + 0.08;
        const bw = Math.round(clamp(width * L.dpr * 1.1, 48, max));
        if (PIXEL) return splatForm(shape, cx, baseY, width, bw, Math.max(24, Math.round(bw * aspect)), { style, parts, fog, sky });
        const f = new LS.PaintedCloud(shape, { w: bw, h: Math.max(24, Math.round(bw * aspect)), puffs: true, fit: 0.9 });
        f.paintPuffs(style, f.keyLight(S.elevation), { fog, sky, parts });
        return { canvas: f.canvas, ...f.place(cx, baseY, width) };
    }

    /**
     * The same form as Gaussian splats: each part (leaves, flowers) seeded
     * with dabs over its surface, all framed by one camera so they line up.
     * Dabs are sized on screen (about `dab` CSS px), whatever the form's size.
     */
    function splatForm(shape, cx, baseY, width, w, h, { style, parts, fog, sky, dab = 9 }) {
        const camera = new LS.CameraPreset('front');
        const frame = camera.frame(Stack.bounds(shape), w, h, { fit: 0.9 });
        const sun = LS.PaintedCloud.prototype.keyLight.call({ camera }, S.elevation);
        const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
        const g = canvas.getContext('2d');
        const groups = new Map();
        for (const q of shape) { const k = parts[q.part] ? q.part : ''; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(q); }
        // Leaves first, flowers over them.
        for (const [part, spheres] of [...groups].sort((a, b) => (a[0] ? 1 : 0) - (b[0] ? 1 : 0))) {
            const area = spheres.reduce((a, q) => a + q.r * q.r, 0);
            // A dab is drawn about 7 of splat.js's widths across (a 3-sigma ellipse, 3:1).
            const wd = (dab * L.dpr) / (frame.scale * 7);
            const dabs = Math.round(clamp((4 * Math.PI * area * 0.0324) / (wd * wd), 150, 24000));
            Stack.draw(g, Stack.pile(spheres), frame, 'splat', { style: parts[part] || (style === 'foliage' ? 'foliagePixel' : style), sun, dabs, seed: spheres.length });
        }
        if (fog > 0) {
            g.globalCompositeOperation = 'source-atop'; g.globalAlpha = fog;
            g.fillStyle = `rgb(${sky.map(Math.round).join(',')})`; g.fillRect(0, 0, w, h);
            g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
        }
        const a = g.getImageData(0, 0, w, h).data;
        let x0 = w, x1 = -1, y1 = -1;
        for (let k = 0; k < w * h; k++) if (a[k * 4 + 3] > 128) { const x = k % w, y = (k - x) / w; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y > y1) y1 = y; }
        const s = width / (x1 + 1 - x0);
        return { canvas, x: cx - ((x0 + x1 + 1) / 2) * s, y: baseY - (y1 + 1) * s, w: w * s, h: h * s };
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

        // The clock sets how high the light is; the painter keeps it upper left.
        S.elevation = Math.max(0.15, Math.min(0.75, Math.asin(Math.max(-1, Math.min(1, clock.daylight.sun[1])))));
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

    /** The physical sky at the clock's hour, chroma pushed the way a painter pushes a summer sky. */
    function bakeSky() {
        const { W, H, dpr, u } = L;
        const K = P.layer(W, H, dpr);
        const g = K.g;
        const light = clock.daylight;
        // The physics sets the hour's light; the painter's palette (the room's
        // cobalt, from the tatami style) pulls the hue the way the room is lit.
        const paint = window.Layers.styles.tatami.sky.map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)));
        const tint = i => { const t = i * (paint.length - 1), j = Math.min(paint.length - 2, Math.floor(t));
            return paint[j].map((v, k) => v + (paint[j + 1][k] - v) * (t - j)); };
        const stops = SKY.gradient(light.sun, { stops: 7, top: 1.0, azimuth: Math.PI * 0.6 })
            .map((c, i, all) => {
                const physical = LS.saturate([1, 3, 5].map(k => parseInt(c.slice(k, k + 2), 16)), 2.2);
                return physical.map((v, k) => v + (tint(i / (all.length - 1))[k] - v) * 0.55);
            });
        const sg = g.createLinearGradient(0, S.yEave, 0, cam.ye);
        stops.forEach((c, i) => sg.addColorStop(i / (stops.length - 1), `rgb(${c.map(Math.round).join(',')})`));
        g.fillStyle = sg;
        g.fillRect(0, 0, W, H);
        S.skyAt = y => stops[Math.round(clamp((y - S.yEave) / (cam.ye - S.yEave), 0, 1) * (stops.length - 1))];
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

    /**
     * Stack clouds, placed where the old painted ones were. Each is rendered
     * once at a buffer size matched to its size on screen, then painted under
     * the clock's sun; `fog` melts the far ones into the sky behind them.
     */
    function bakeClouds(r) {
        const { dpr } = L;
        const list = [];
        const sky = cam.ye - S.yEave;
        const open = S.xR - S.xL;
        const scale = cam.portrait ? 1.5 : 1;
        const light = clock.daylight;
        const add = (shape, cx, baseY, width, aspect, fog, v, front) => {
            const bw = Math.round(clamp(width * dpr * 1.15, 120, 720));
            const cloud = new LS.PaintedCloud(shape, { w: bw, h: Math.round(bw * aspect), puffs: true, slices: 260, fit: 0.86 });
            const at = cloud.place(cx, baseY, width);
            cloud.paintPuffs('tatami', cloud.keyLight(S.elevation), { fog, sky: S.skyAt(at.y + at.h * 0.5) });
            const c = { canvas: cloud.canvas, ...at, x0: at.x, y0: at.y, v, alpha: 1 };
            front ? list.push(c) : list.unshift(c);
        };
        const cumulus = (seed, o) => Stack.shapes.cumulus(seed, o);

        // The tower, its crown cut off by the eave: too big for the frame.
        const tw = open * 0.36 * scale;
        add(cumulus(6, { width: 330, depth: 240, height: 600, towers: 5, billows: 6, billowSize: 0.62, subBillows: 1, baseR: 80, lean: 0.2 }),
            cam.cx + open * 0.12, cam.ye + 4, tw * 1.05, 1.5, 0.02, 0.8, true);
        // A second, further back.
        add(cumulus(12, { width: 360, depth: 200, height: 300, towers: 4, billows: 5, billowSize: 0.6, subBillows: 1, lean: 0.2 }),
            cam.cx - open * 0.3, cam.ye + 2, tw * 0.7, 0.95, 0.3, 0.5, false);
        // A bank of small cumulus along the horizon.
        for (let i = 0; i < 5; i++) {
            const w = open * (0.05 + r() * 0.07);
            const cx = S.xL + open * r();
            const cy = cam.ye - sky * (0.04 + r() * 0.08);
            add(cumulus(30 + i, { height: 110, towers: 2, billows: 4, subBillows: 1 }), cx, cy + w * 0.06, w, 0.75, 0.42, 1.3 + r(), false);
        }
        // Loose puffs up high, closer and quicker.
        for (let i = 0; i < 3; i++) {
            const w = open * (0.07 + r() * 0.06) * scale;
            const cx = S.xL + open * (0.1 + i * 0.36 + r() * 0.08);
            const cy = S.yEave + sky * (0.2 + r() * 0.25);
            add(cumulus(50 + i, { height: 130, towers: 2, billows: 5, subBillows: 1 }), cx, cy + w * 0.07, w, 0.8, 0.08, 3 + r() * 3, true);
        }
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
        const far = { fog: 0.18, sky: [96, 138, 214] };
        for (const [cx, wide, tall, seed] of [[cam.cx - W * 0.3, W * 0.52, f * 0.05, 71], [cam.cx + W * 0.34, W * 0.26, f * 0.032, 72]]) {
            const k = 1000 / wide;
            paste(g, form(Stack.shapes.shrub(seed, { width: 1000, depth: 160, height: tall * k, clumps: 90,
                rMin: f * 0.008 * k, rMax: f * 0.018 * k }), cx, groveY, wide, far));
        }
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
            const wide = b.x - a.x, k = 1000 / wide;
            paste(g, form(Stack.shapes.shrub(81 + Math.round(x0), { width: 1000, depth: 140, height: (a.y - top) * k, clumps: 110,
                rMin: f * 0.01 * k, rMax: f * 0.022 * k }), (a.x + b.x) / 2, a.y, wide));
        }

        // The tree's crown and the hydrangeas are kept apart so the wind can move them.
        S.plants = [];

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
            S.plants.push({ ...form(Stack.shapes.crown(90, { width: 380, depth: 300, height: 270, clumps: 50, rMin: 22, rMax: 50 }),
                c0.x, c0.y + (1.25 * f) / z, (3.8 * f) / z), z, amp: 0.025, ph: 0.4 });
        }

        // Hydrangeas in front of the veranda.
        for (const [x, z, w, h, seed] of [[-1.25, 6.0, 1.3, 1.0, 1], [1.7, 6.4, 1.5, 0.95, 2], [-2.9, 6.6, 1.0, 0.8, 3]]) {
            const base = p(x, gy, z);
            const wpx = (w * f) / z, hpx = (h * f) / z;
            const k = 300 / wpx, m = 300 / w;
            S.plants.push({ ...form(Stack.shapes.hydrangea(100 + seed, { width: 300, depth: 220, height: hpx * k, clumps: 50,
                rMin: 0.09 * m, rMax: 0.18 * m, heads: 5 + seed % 3, headR: 0.13 * m }), base.x, base.y, wpx, { parts: { flower: 'hydrangea' } }),
                z, amp: 0.035, ph: seed * 1.7 });
        }
        S.plants.sort((a, b) => b.z - a.z);

        if (tex) P.grain(g, tex, W, H, { alpha: 0.1, mode: 'soft-light' });
        return K.canvas;
    }

    // ── The room ─────────────────────────────────────────────────────────

    // ── Frame ────────────────────────────────────────────────────────────

    function frame(ctx, t) {
        const { W, H, u, still, tex } = L;
        const w = Stage.wind(t);

        // The head: where you are looking from, plus the slow sway of breathing.
        const breathe = still ? 0 : 1;
        const hx = clamp(view.x + breathe * 0.22 * Math.sin(t * 0.11), -1.2, 1.2);
        const hy = clamp(view.y + breathe * 0.14 * Math.sin(t * 0.17 + 1), -1.2, 1.2);
        // The room (at the threshold) moves most; everything else by its distance.
        const reach = Math.min(W, H) * 0.04;
        const shift = z => ({ dx: -hx * reach * R.zT / z, dy: -hy * reach * 0.6 * R.zT / z });
        const at = (z, draw) => { const d = shift(z); ctx.save(); ctx.translate(d.dx, d.dy); draw(); ctx.restore(); };

        ctx.drawImage(S.sky, 0, 0, W, H);
        at(400, () => {
            for (const c of S.clouds) {
                const startX = S.xL - c.w - u * 4;
                const span = (S.xR - S.xL) + c.w + u * 8;
                const x = startX + ((((c.x0 - startX) + c.v * t) % span) + span) % span;
                ctx.globalAlpha = c.alpha;
                ctx.drawImage(c.canvas, x, c.y0, c.w, c.h);
            }
            ctx.globalAlpha = 1;
            drawBirds(ctx, t);
        });
        at(120, () => { ctx.drawImage(S.far, 0, 0, W, H); drawHeat(ctx, t); });
        at(9, () => ctx.drawImage(S.garden, 0, 0, W, H));
        for (const p of S.plants) at(p.z, () => drawPlant(ctx, p, t, w));
        at(6.5, () => drawFlies(ctx, t));

        // The room is nearest, and fills the screen: as it shifts it also grows
        // a little about the vanishing point, so its edges never come into view.
        const d = shift(R.zT);
        const grow = 1 + Math.max(Math.abs(d.dx) / cam.cx, d.dy / cam.ye, -d.dy / (H - cam.ye)) + 0.002;
        ctx.save();
        ctx.translate(cam.cx + d.dx, cam.ye + d.dy);
        ctx.scale(grow, grow);
        ctx.translate(-cam.cx, -cam.ye);
        ctx.drawImage(S.room, 0, 0, W, H);
        drawSun(ctx, t, w);
        drawBlind(ctx, t, w);
        drawChime(ctx, t);
        drawSmoke(ctx, t, w);
        ctx.restore();

        ctx.drawImage(S.over.canvas, 0, 0, W, H);
        if (tex) {
            const j = still ? 0 : Math.floor(t * 12) % 4;
            P.grain(ctx, tex, W, H, { alpha: 0.06, mode: 'overlay', ox: j * 37, oy: j * 53 });
        }
    }

    /** A plant bending from its base in the wind: tops move, roots stay. */
    function drawPlant(ctx, p, t, w) {
        const bend = p.amp * (w * 0.6 + 0.4 * Math.sin(t * 1.3 + p.ph) * (0.3 + w));
        const base = p.y + p.h;
        ctx.save();
        ctx.translate(p.x + p.w / 2, base);
        ctx.transform(1, 0, -bend, 1, 0, 0);
        ctx.drawImage(p.canvas, -p.w / 2, -p.h, p.w, p.h);
        ctx.restore();
    }

    Stage.register('tatami-world', {
        caption: 'lazy summer days',
        ambience: 'cicadas',
        bake,
        frame,
        step: (t, dt) => { chime.step(t, dt); stepView(dt); }
    });
})();
