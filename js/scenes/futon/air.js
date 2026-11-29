/*
 * futon/air.js — what moves in the futon room: the laundry on the balcony pole, the sunlight,
 * the wind chime, the curtain breathing in and out, the mosquito coil's smoke, birds crossing.
 *
 * Part of js/scenes/futon/room.js: load it after that file. The scene makes these with
 * FutonRoom.air(chime), and hands them its layers, camera and state: air.use(L, cam, S).
 */
(function () {
    'use strict';
    const P = window.Painter;
    const { TAU, lerp, clamp } = P;
    const { R, quad } = window.FutonRoom;

    /** What moves, with the scene's own wind chime. */
    function air(chime) {
        let L = null, cam = null, S = null;
        function use(l, c, s) { L = l; cam = c; S = s; }

        /** A towel and a T-shirt on the pole, filling and flapping with each gust. */
        function drawLaundry(ctx, t, w) {
            const { p, f } = cam;
            const { u } = L;
            const s = f / R.poleZ;
            const pole = p(0, R.poleH, R.poleZ);

            // Towel, folded over the pole.
            {
                const x0 = p(cam.portrait ? -0.75 : -1.25, 0, R.poleZ).x, x1 = x0 + 0.62 * s;
                const hgt = 0.55 * s;
                const lift = w * 0.25 * hgt;
                const flap = Math.sin(t * 2.4) * (0.02 + w * 0.06) * hgt;
                ctx.beginPath();
                ctx.moveTo(x0, pole.y);
                ctx.lineTo(x1, pole.y);
                const steps = 6;
                const bx1 = x1 + lift * 0.5 + flap, by1 = pole.y + hgt - lift;
                ctx.quadraticCurveTo(x1 + lift * 0.3, pole.y + hgt * 0.5, bx1, by1);
                for (let i = 1; i <= steps; i++) {
                    const k = i / steps;
                    const x = lerp(bx1, x0 + lift * 0.5 + flap * 0.6, k);
                    const y = by1 + Math.sin(t * 3 + k * 6) * u * 0.5 * (0.3 + w);
                    ctx.lineTo(x, y);
                }
                ctx.quadraticCurveTo(x0 + lift * 0.2, pole.y + hgt * 0.5, x0, pole.y);
                ctx.closePath();
                const tg = ctx.createLinearGradient(x0, 0, x1, 0);
                tg.addColorStop(0, '#c9d7f7');
                tg.addColorStop(1, '#9fb4e8');
                ctx.fillStyle = tg;
                ctx.fill();
                ctx.save(); ctx.clip();
                ctx.fillStyle = 'rgba(40,80,190,0.55)';
                ctx.fillRect(x0 - 10, pole.y + hgt * 0.62, x1 - x0 + 40, hgt * 0.07);
                ctx.fillRect(x0 - 10, pole.y + hgt * 0.74, x1 - x0 + 40, hgt * 0.03);
                ctx.fillStyle = 'rgba(20,40,110,0.25)';
                ctx.fillRect(x0 - 10, pole.y, x1 - x0 + 40, hgt * 0.12);
                ctx.restore();
            }

            // T-shirt on a hanger, turning on its hook.
            {
                const hx = p(cam.portrait ? 0.35 : 0.55, 0, R.poleZ).x;
                const sw = 0.5 * s, sh = 0.62 * s;
                const th = (w - 0.45) * 0.35 + Math.sin(t * 1.7) * 0.06 * (0.4 + w);
                ctx.save();
                ctx.translate(hx, pole.y);
                ctx.rotate(th);
                ctx.strokeStyle = '#1b2b6a';
                ctx.lineWidth = Math.max(1, u * 0.18);
                ctx.beginPath(); ctx.arc(0, -u * 0.2, u * 0.6, Math.PI, TAU * 0.95); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(0, u * 0.3); ctx.lineTo(0, sh * 0.08); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(-sw * 0.5, sh * 0.16); ctx.lineTo(0, sh * 0.08); ctx.lineTo(sw * 0.5, sh * 0.16); ctx.stroke();
                const billow = Math.sin(t * 2.1 + 1) * w * sw * 0.08;
                ctx.beginPath();
                ctx.moveTo(-sw * 0.16, sh * 0.12);
                ctx.quadraticCurveTo(0, sh * 0.2, sw * 0.16, sh * 0.12);
                ctx.lineTo(sw * 0.5, sh * 0.17);
                ctx.lineTo(sw * 0.68 + billow, sh * 0.38);
                ctx.lineTo(sw * 0.48 + billow, sh * 0.44);
                ctx.lineTo(sw * 0.42 + billow, sh * 0.36);
                ctx.lineTo(sw * 0.44 + billow * 1.4, sh);
                ctx.lineTo(-sw * 0.44 + billow * 1.4, sh);
                ctx.lineTo(-sw * 0.42 + billow, sh * 0.36);
                ctx.lineTo(-sw * 0.48 + billow, sh * 0.44);
                ctx.lineTo(-sw * 0.68 + billow, sh * 0.38);
                ctx.lineTo(-sw * 0.5, sh * 0.17);
                ctx.closePath();
                const sg = ctx.createLinearGradient(-sw / 2, 0, sw / 2, 0);
                sg.addColorStop(0, '#2c4596');
                sg.addColorStop(1, '#1d3076');
                ctx.fillStyle = sg;
                ctx.fill();
                ctx.strokeStyle = 'rgba(170,200,255,0.5)';
                ctx.lineWidth = 1;
                ctx.stroke();
                ctx.restore();
            }
        }

        function drawSun(ctx, t) {
            const { p } = cam;
            const { u } = L;
            const k = 0.88 + 0.12 * Math.sin(t * 0.06);
            // The window, laid on the tatami by the sun.
            ctx.save();
            ctx.globalCompositeOperation = 'screen';
            quad(ctx, [p(-R.win, 0, R.zW), p(R.win, 0, R.zW), p(R.win + 0.5, 0, 2.35), p(-R.win + 0.5, 0, 2.35)]);
            const sg = ctx.createLinearGradient(0, p(0, 0, R.zW).y, 0, p(0, 0, 2.35).y);
            sg.addColorStop(0, `rgba(130,170,250,${0.32 * k})`);
            sg.addColorStop(1, `rgba(130,170,250,${0.1 * k})`);
            ctx.fillStyle = sg;
            ctx.fill();
            // Faint shafts.
            for (const [a, b, i] of [[-1.6, -0.7, 0], [-0.2, 0.5, 1], [0.9, 1.5, 2]]) {
                const pulse = 0.04 + 0.03 * Math.sin(t * 0.25 + i * 1.9);
                P.shaft(ctx, [p(a, 1.6, R.zW), p(b, 1.6, R.zW), p(b + 0.5, 0, 2.4), p(a + 0.5, 0, 2.4)], { alpha: pulse * k });
            }
            ctx.restore();

            // Dust.
            ctx.save();
            ctx.globalCompositeOperation = 'screen';
            const y0 = S.top, y1 = p(0, 0, 2.4).y;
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

        function drawChime(ctx, t) {
            const { u } = L;
            const hookX = lerp(S.xL, S.xR, cam.portrait ? 0.3 : 0.24);
            const scale = cam.f / R.zW;
            const R0 = 0.05 * scale;
            const str = 0.1 * scale;
            const bellTh = chime.th * 0.35, stripTh = chime.th;
            ctx.save();
            ctx.translate(hookX, S.top);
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
            ctx.strokeStyle = 'rgba(40,90,210,0.8)';
            ctx.lineWidth = Math.max(1, R0 * 0.12);
            for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.arc(k * R0 * 0.5, by - R0 * 0.05, R0 * 0.24, Math.PI * 1.1, Math.PI * 1.95); ctx.stroke(); }
            ctx.fillStyle = 'rgba(255,255,255,0.9)';
            ctx.beginPath(); ctx.ellipse(-R0 * 0.5, by - R0 * 0.6, R0 * 0.14, R0 * 0.28, -0.6, 0, TAU); ctx.fill();
            ctx.translate(0, by);
            ctx.rotate(stripTh - bellTh);
            ctx.strokeStyle = 'rgba(16,28,72,0.9)';
            ctx.lineWidth = Math.max(1, u * 0.1);
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, R0 * 1.9); ctx.stroke();
            const sw = R0 * 0.95, sh = R0 * 4.4;
            ctx.translate(0, R0 * 1.9);
            ctx.transform(1, 0, Math.sin(t * 3.1) * 0.08, 1, 0, 0);
            const pg = ctx.createLinearGradient(-sw / 2, 0, sw / 2, 0);
            pg.addColorStop(0, '#f2f6ff');
            pg.addColorStop(1, '#b7c9f2');
            ctx.fillStyle = pg;
            ctx.fillRect(-sw / 2, 0, sw, sh);
            ctx.restore();
        }

        /** A sheer curtain on the right, its free edge lifting into the room. */
        function drawCurtain(ctx, t, w) {
            const { p } = cam;
            const { u, W } = L;
            const top = S.top - u * 1.5;
            const bottom = p(0, 0.05, R.zW).y;
            const Hc = bottom - top;
            const x1 = Math.min(W + u * 2, S.xR + u * (cam.portrait ? 4 : 9));    // fixed edge, against the wall
            const x0 = S.xR - (S.xR - S.xL) * (cam.portrait ? 0.2 : 0.18);       // free edge
            const b = Hc * (0.05 + w * 0.15) + Math.sin(t * 1.1) * Hc * 0.012;
            const lift = Hc * w * 0.07;
            const wave = t * 1.6;
            function path(c) {
                c.beginPath();
                c.moveTo(x1, top);
                const gathers = 9;
                for (let i = 1; i <= gathers; i++) {
                    const x = lerp(x1, x0, i / gathers);
                    c.quadraticCurveTo(x + (x1 - x0) / gathers / 2, top + u * 0.9, x, top);
                }
                c.bezierCurveTo(x0 - b * 0.25, top + Hc * 0.35, x0 - b * 1.05, top + Hc * 0.72, x0 - b * 0.85, bottom - lift);
                const steps = 6;
                for (let i = 1; i <= steps; i++) {
                    const s = i / steps;
                    const x = lerp(x0 - b * 0.85, x1 - b * 0.12, s);
                    const y = lerp(bottom - lift, bottom, s) + Math.sin(wave + s * 5) * u * 0.8 * (0.4 + w);
                    const pxm = lerp(x0 - b * 0.85, x1 - b * 0.12, s - 0.5 / steps);
                    c.quadraticCurveTo(pxm, y + u * 1.2 * Math.sin(wave + s * 7), x, y);
                }
                c.bezierCurveTo(x1 - b * 0.1, top + Hc * 0.66, x1, top + Hc * 0.3, x1, top);
                c.closePath();
            }
            path(ctx);
            const cg = ctx.createLinearGradient(0, top, 0, bottom);
            cg.addColorStop(0, 'rgba(214,226,255,0.55)');
            cg.addColorStop(1, 'rgba(214,226,255,0.4)');
            ctx.fillStyle = cg;
            ctx.fill();
            ctx.save();
            ctx.beginPath(); ctx.rect(S.xL, S.top, S.xR - S.xL, S.bottom - S.top); ctx.clip();
            path(ctx);
            ctx.fillStyle = 'rgba(240,246,255,0.32)';
            ctx.fill();
            ctx.restore();
            ctx.save();
            path(ctx);
            ctx.clip();
            for (let i = 0; i <= 8; i++) {
                const s = i / 8;
                const xt = lerp(x1, x0, s), xb = lerp(x1 - b * 0.12, x0 - b * 0.85, s);
                const c1 = lerp(x1, x0 - b * 0.25, s), c2 = lerp(x1 - b * 0.1, x0 - b * 1.05, s);
                ctx.beginPath();
                ctx.moveTo(xt, top);
                ctx.bezierCurveTo(c1, top + Hc * 0.35, c2, top + Hc * 0.72, xb, bottom);
                ctx.strokeStyle = i % 2 ? 'rgba(96,128,210,0.3)' : 'rgba(255,255,255,0.2)';
                ctx.lineWidth = i % 2 ? u * 0.9 : u * 0.45;
                ctx.stroke();
            }
            ctx.restore();
            ctx.fillStyle = '#0d163c';
            ctx.fillRect(x0 - u * 2, top - u * 0.7, x1 - x0 + u * 4, u * 0.8);
        }

        function drawSmoke(ctx, t, w) {
            const o = S.smokeFrom;
            if (!o) return;
            const { u } = L;
            const n = 34, rise = o.s * 0.1;
            ctx.save();
            ctx.lineCap = 'round';
            for (let strand = 0; strand < 2; strand++) {
                let px = o.x, py = o.y;
                for (let i = 1; i < n; i++) {
                    const k = i / n;
                    const curl = Math.sin(t * 1.2 - i * 0.32 + strand * 2) * i * 0.35 + Math.sin(t * 0.55 - i * 0.18) * i * 0.5;
                    const x = o.x - i * o.s * 0.03 + curl * (o.s * 0.04) + w * i * i * 0.0012 * o.s * (strand ? 1.3 : 1);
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
                const y = S.top + (cam.ye - S.top) * (0.15 + r() * 0.4);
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

        return { use, drawLaundry, drawSun, drawChime, drawCurtain, drawSmoke, drawBirds };
    }

    window.FutonRoom.air = air;
})();
