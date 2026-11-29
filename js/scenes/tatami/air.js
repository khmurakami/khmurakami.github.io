/*
 * tatami/air.js — what moves in the tatami room, shared by its scenes: the heat shimmering over
 * the fields, the sunlight on the mats, the bamboo blind and the wind chime in the breeze, the
 * mosquito coil's smoke, birds crossing, flies over the garden.
 *
 * Part of js/scenes/tatami/room.js: load it after that file. A scene makes these with
 * TatamiRoom.air(chime, things), and hands them its layers, camera and state: air.use(L, cam, S).
 */
(function () {
    'use strict';
    const P = window.Painter;
    const { TAU, lerp, clamp } = P;
    const { R, quad } = window.TatamiRoom;

    /** What moves, for one scene: its own wind chime, and its room's `things` (the sun falls on its mats). */
    function air(chime, things) {
        let L = null, cam = null, S = null;
        function use(l, c, s) { L = l; cam = c; S = s; }
        const { tatami } = things;

        /** Shimmer over the hot fields: thin bright lines that come and go. */
        function drawHeat(ctx, t) {
            const { ye } = cam;
            ctx.save();
            ctx.globalCompositeOperation = 'screen';
            for (let i = 0; i < 6; i++) {
                const y = ye + 3 + i * 3;
                const a = 0.05 + 0.05 * Math.sin(t * 1.7 + i * 1.3);
                ctx.fillStyle = `rgba(200,220,255,${a})`;
                ctx.fillRect(S.xL, y + Math.sin(t * 2 + i) * 0.8, S.xR - S.xL, 1);
            }
            ctx.restore();
        }

        function drawSun(ctx, t, w) {
            const { p } = cam;
            const { u, H } = L;
            const k = 0.88 + 0.12 * Math.sin(t * 0.06);

            // Sunlight lying across the tatami by the threshold.
            ctx.save();
            ctx.globalCompositeOperation = 'screen';
            quad(ctx, [p(-1.9, 0, R.zT), p(1.9, 0, R.zT), p(2.6, 0, 2.85), p(-1.2, 0, 2.85)]);
            const sg = ctx.createLinearGradient(0, p(0, 0, R.zT).y, 0, p(0, 0, 2.85).y);
            sg.addColorStop(0, `rgba(130,170,250,${0.26 * k})`);
            sg.addColorStop(1, `rgba(130,170,250,${0.06 * k})`);
            ctx.fillStyle = sg;
            ctx.fill();
            ctx.restore();

            // Leaf shadows moving on the veranda.
            ctx.save();
            quad(ctx, [p(-5, 0, 4.12), p(5, 0, 4.12), p(5, 0, R.engawaZ), p(-5, 0, R.engawaZ)]);
            ctx.clip();
            ctx.fillStyle = 'rgba(10,22,70,0.2)';
            for (const d of S.dapple) {
                const x = lerp(-3.5, 0.5, d.x) + Math.sin(t * 0.9 + d.ph) * 0.05 * (0.5 + w);
                const z = lerp(4.15, 4.68, d.z);
                const c = p(x, 0, z);
                const r = (d.s * cam.f) / z;
                ctx.beginPath(); ctx.ellipse(c.x, c.y, r * 0.8, r * 0.16, 0, 0, TAU); ctx.fill();
            }
            ctx.restore();

            // Dust turning in the light.
            ctx.save();
            ctx.globalCompositeOperation = 'screen';
            const y0 = S.yEave, y1 = p(0, 0, 2.9).y;
            for (const d of S.dust) {
                const x = lerp(S.xL, S.xR, d.x) + Math.sin(t * d.sp + d.ph) * u * 2;
                const span = y1 - y0;
                const y = y0 + (((d.y * span - t * u * 0.5 * d.sp) % span) + span) % span;
                const a = (0.3 + 0.3 * Math.sin(t * 1.3 + d.ph * 3)) * d.z;
                ctx.fillStyle = `rgba(220,235,255,${a})`;
                ctx.beginPath(); ctx.arc(x, y, u * 0.14 * d.z + 0.4, 0, TAU); ctx.fill();
            }
            ctx.restore();
        }

        /** A bamboo blind hanging from the eave, half let down, moving a little. */
        function drawBlind(ctx, t, w) {
            const { p, f } = cam;
            const { u } = L;
            const x0 = cam.portrait ? 0.9 : 1.75, x1 = cam.portrait ? 1.7 : 2.55;
            const a = p(x0, R.eaveH, R.eaveZ), b = p(x1, 1.35, R.eaveZ);
            const sway = Math.sin(t * 0.9) * (1 + w * 3) * u * 0.25;
            const slat = Math.max(2, (0.012 * f) / R.eaveZ);
            ctx.save();
            for (let y = a.y; y < b.y; y += slat * 1.9) {
                const k = (y - a.y) / (b.y - a.y);
                const dx = sway * k * k;
                ctx.fillStyle = 'rgba(150,170,220,0.78)';
                ctx.fillRect(a.x + dx, y, b.x - a.x, slat);
                ctx.fillStyle = 'rgba(230,238,255,0.35)';
                ctx.fillRect(a.x + dx, y, b.x - a.x, Math.max(0.6, slat * 0.3));
            }
            // Bottom rail, ties, and the rolled top.
            ctx.fillStyle = '#26387c';
            ctx.fillRect(a.x + sway, b.y - slat, b.x - a.x, slat * 1.6);
            ctx.fillStyle = '#1a2763';
            ctx.fillRect(a.x - u * 0.3, a.y, b.x - a.x + u * 0.6, slat * 2.2);
            ctx.strokeStyle = 'rgba(16,26,70,0.85)';
            ctx.lineWidth = Math.max(1, u * 0.12);
            for (const k of [0.2, 0.8]) {
                const x = lerp(a.x, b.x, k);
                ctx.beginPath(); ctx.moveTo(x, a.y); ctx.lineTo(x + sway, b.y); ctx.stroke();
            }
            ctx.restore();
        }

        function drawChime(ctx, t) {
            const { p, f } = cam;
            const { u } = L;
            const hook = p(cam.portrait ? -0.35 : -0.75, R.eaveH, R.eaveZ);
            const scale = f / R.eaveZ;
            const R0 = 0.05 * scale;
            const str = 0.12 * scale;
            const bellTh = chime.th * 0.35, stripTh = chime.th;

            ctx.save();
            ctx.translate(hook.x, hook.y);
            ctx.rotate(bellTh);
            ctx.strokeStyle = 'rgba(16,28,72,0.9)';
            ctx.lineWidth = Math.max(1, u * 0.1);
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, str); ctx.stroke();
            const by = str + R0;
            ctx.beginPath();
            ctx.arc(0, by, R0, Math.PI, 0);
            ctx.lineTo(R0 * 1.04, by + R0 * 0.12);
            ctx.lineTo(-R0 * 1.04, by + R0 * 0.12);
            ctx.closePath();
            const bg = ctx.createLinearGradient(-R0, by - R0, R0, by);
            bg.addColorStop(0, 'rgba(240,247,255,0.9)');
            bg.addColorStop(1, 'rgba(170,200,255,0.5)');
            ctx.fillStyle = bg;
            ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,0.85)';
            ctx.stroke();
            // A goldfish painted on the glass: the one warm thing outside.
            ctx.fillStyle = '#e8687c';
            ctx.beginPath(); ctx.ellipse(R0 * 0.1, by - R0 * 0.25, R0 * 0.28, R0 * 0.14, -0.3, 0, TAU); ctx.fill();
            ctx.beginPath(); ctx.moveTo(-R0 * 0.15, by - R0 * 0.2); ctx.lineTo(-R0 * 0.42, by - R0 * 0.38); ctx.lineTo(-R0 * 0.38, by - R0 * 0.02); ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.9)';
            ctx.beginPath(); ctx.ellipse(-R0 * 0.5, by - R0 * 0.6, R0 * 0.14, R0 * 0.28, -0.6, 0, TAU); ctx.fill();

            ctx.translate(0, by);
            ctx.rotate(stripTh - bellTh);
            ctx.strokeStyle = 'rgba(16,28,72,0.9)';
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, R0 * 1.9); ctx.stroke();
            const sw = R0 * 0.95, sh = R0 * 4.4;
            ctx.translate(0, R0 * 1.9);
            ctx.transform(1, 0, Math.sin(t * 3.1) * 0.08, 1, 0, 0);
            const pg = ctx.createLinearGradient(-sw / 2, 0, sw / 2, 0);
            pg.addColorStop(0, '#f2f6ff');
            pg.addColorStop(1, '#b7c9f2');
            ctx.fillStyle = pg;
            ctx.fillRect(-sw / 2, 0, sw, sh);
            ctx.fillStyle = 'rgba(40,80,190,0.55)';
            ctx.fillRect(-sw * 0.06, sh * 0.18, sw * 0.12, sh * 0.5);
            ctx.restore();
        }

        /** Smoke from the coil: a thin ribbon that leans with the breeze and unravels. */
        function drawSmoke(ctx, t, w) {
            const o = S.smokeFrom;
            if (!o) return;
            const { u } = L;
            const n = 34;
            const rise = o.s * 0.1;
            ctx.save();
            ctx.lineCap = 'round';
            for (let strand = 0; strand < 2; strand++) {
                let px = o.x, py = o.y;
                for (let i = 1; i < n; i++) {
                    const k = i / n;
                    const curl = Math.sin(t * 1.2 - i * 0.32 + strand * 2) * i * 0.35 + Math.sin(t * 0.55 - i * 0.18) * i * 0.5;
                    const x = o.x - i * o.s * 0.03 + curl * (o.s * 0.04) + w * i * i * 0.012 * o.s * 0.1 * (strand ? 1.3 : 1);
                    const y = o.y - i * rise;
                    ctx.strokeStyle = `rgba(215,228,255,${(1 - k) * (strand ? 0.18 : 0.32)})`;
                    ctx.lineWidth = Math.max(0.8, u * 0.1 + k * u * 0.9);
                    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();
                    px = x; py = y;
                }
            }
            ctx.restore();
        }

        function drawBirds(ctx, t) {
            const { u } = L;
            if (!S.birds && t > S.nextBirds) {
                const r = Math.random;
                const y = S.yEave + (cam.ye - S.yEave) * (0.2 + r() * 0.4);
                S.birds = { t0: t, v: u * (4 + r() * 3), y, list: Array.from({ length: 2 + Math.floor(r() * 3) }, (_, i) => ({ dx: -i * u * (2 + r() * 2), dy: (r() - 0.5) * u * 3, ph: r() * TAU })) };
            }
            if (!S.birds) return;
            const b = S.birds;
            const x0 = S.xL - u * 4 + (t - b.t0) * b.v;
            if (x0 > S.xR + u * 20) { S.birds = null; S.nextBirds = t + 16 + Math.random() * 18; return; }
            ctx.strokeStyle = 'rgba(20,38,100,0.85)';
            ctx.lineWidth = Math.max(1, u * 0.2);
            ctx.lineCap = 'round';
            for (const bd of b.list) {
                const x = x0 + bd.dx, y = b.y + bd.dy + Math.sin(t * 0.8 + bd.ph) * u * 0.4;
                const flap = Math.sin(t * 9 + bd.ph) * u * 0.5;
                const s = u * 0.8;
                ctx.beginPath();
                ctx.moveTo(x - s, y - flap);
                ctx.quadraticCurveTo(x - s * 0.4, y - s * 0.3, x, y);
                ctx.quadraticCurveTo(x + s * 0.4, y - s * 0.3, x + s, y - flap);
                ctx.stroke();
            }
        }

        /** Dragonflies over the garden: hover, dart, hover. */
        function drawFlies(ctx, t) {
            const { u } = L;
            const y0 = cam.ye, y1 = S.yEngawa;
            for (const d of S.flies) {
                if (t > d.next) {
                    d.tx = lerp(S.xL, S.xR, clamp(d.hx + (Math.random() - 0.5) * 0.4, 0.05, 0.95));
                    d.ty = lerp(y0 + (y1 - y0) * 0.2, y1 - u * 2, clamp(d.hy + (Math.random() - 0.5) * 0.5, 0, 1));
                    if (!d.x) { d.x = d.tx; d.y = d.ty; }
                    d.next = t + 1.5 + Math.random() * 3.5;
                }
                d.x += (d.tx - d.x) * 0.12;
                d.y += (d.ty - d.y) * 0.12;
                const x = d.x + Math.sin(t * 7 + d.ph) * u * 0.15, y = d.y + Math.sin(t * 5.3 + d.ph) * u * 0.15;
                const s = u * 0.55;
                ctx.fillStyle = 'rgba(225,236,255,0.45)';
                const flick = 0.75 + 0.25 * Math.sin(t * 60 + d.ph);
                for (const [ox, oy, rot] of [[-0.2, -0.05, -0.3], [0.2, -0.05, 0.3], [-0.2, 0.1, -0.15], [0.2, 0.1, 0.15]]) {
                    ctx.beginPath();
                    ctx.ellipse(x + ox * s * 2.2, y + oy * s, s * 0.8 * flick, s * 0.18, rot, 0, TAU);
                    ctx.fill();
                }
                ctx.strokeStyle = '#13205a';
                ctx.lineWidth = Math.max(1, u * 0.18);
                ctx.beginPath(); ctx.moveTo(x, y - s * 0.3); ctx.lineTo(x, y + s * 1.3); ctx.stroke();
            }
        }

        return { use, drawHeat, drawSun, drawBlind, drawChime, drawSmoke, drawBirds, drawFlies };
    }

    window.TatamiRoom.air = air;
})();
