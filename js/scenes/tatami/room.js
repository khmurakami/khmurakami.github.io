/*
 * tatami/room.js — the tatami room's own parts, shared by its scenes (js/scenes/tatami.js and
 * js/scenes/tatami-world.js): the room in metres and its colours, a few drawing helpers, and the
 * painters for the room and what's in it (the mats, the shoji, the futon and its fan, the guitar,
 * the radio, the mosquito-coil pig, the tray of watermelon), and for the far view's ridges and
 * farmhouse.
 *
 * Plain script. It defines `TatamiRoom`; js/scenes/tatami/air.js adds what moves. A scene makes
 * its painters with TatamiRoom.things(), then hands them its layers, camera and state as it
 * bakes them: things.use(L, cam, S).
 */
(function () {
    'use strict';
    const P = window.Painter;
    const { TAU, lerp, clamp } = P;

    // The room, in metres. x is across, y is up from the tatami, z is away from you.
    const R = {
        half: 2.7,        // room half-width
        zT: 3.6,          // the threshold, where the shoji run
        beam: 2.2,        // underside of the lintel
        ceil: 2.5,
        shoji: 1.95,      // the shoji are slid back to here on each side
        engawaZ: 4.7,     // outer edge of the veranda
        eaveZ: 5.0, eaveH: 2.18,
        ground: -0.45     // the garden sits below the veranda
    };

    const C = {
        skyTop: '#1542c4', skyMid: '#2a69ea', skyLow: '#72a5f7', haze: '#bcd5ff',
        mtnFar: '#8aa8e6', mtnNear: '#6488d4',
        wall: '#17245a', wallDeep: '#0b1236',
        ceiling: '#0d1640', ceilingLit: '#1f306c',
        wood: '#141f50', woodLit: '#4561b2',
        engawaShade: '#22377a', engawaSun: '#7193dc',
        tatamiNear: '#1f3569', tatamiFar: '#4d73b2', heri: '#0c1640'
    };

    function makeCamera(W, H) {
        const portrait = H > W * 1.05;
        const f = portrait ? H * 0.75 : Math.max(W * 0.55, H * 0.88);
        const ye = H * (portrait ? 0.4 : 0.5);
        const cx = W / 2;
        const camH = 0.9;
        const p = (x, y, z) => ({ x: cx + (x * f) / z, y: ye - ((y - camH) * f) / z });
        return { f, ye, cx, camH, portrait, p };
    }

    function quad(g, pts) {
        g.beginPath();
        pts.forEach((q, i) => (i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)));
        g.closePath();
    }

    function paste(g, c) { g.drawImage(c.canvas, c.x, c.y, c.w, c.h); }

    function lerpColor(a, b, t) {
        const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
        const ch = s => [(s >> 16) & 255, (s >> 8) & 255, s & 255];
        const A = ch(pa), B = ch(pb);
        return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`;
    }

    /** The painters of the room and its things, for one scene: they draw with what `use` hands them. */
    function things() {
        let L = null, cam = null, S = null;
        function use(l, c, s) { L = l; cam = c; S = s; }

        function ridge(g, n, y0, height, color, seed, freq) {
            const { W } = L;
            g.beginPath();
            g.moveTo(-10, y0 + 2);
            for (let x = -10; x <= W + 10; x += 4) {
                const v = n(x * freq + seed, seed, 4);
                g.lineTo(x, y0 - height * (0.25 + v * 1.1));
            }
            g.lineTo(W + 10, y0 + 2);
            g.closePath();
            g.fillStyle = color;
            g.fill();
        }

        function farmhouse(g, x, z) {
            const { p } = cam;
            const gy = R.ground;
            const a = p(x - 6, gy, z), b = p(x + 6, gy, z);
            const wallTop = p(x, gy + 3, z).y;
            const ridgeY = p(x, gy + 7.5, z).y;
            g.fillStyle = '#2b4a98';
            g.fillRect(a.x, wallTop, b.x - a.x, a.y - wallTop);
            g.fillStyle = 'rgba(190,210,255,0.25)';
            g.fillRect(a.x + (b.x - a.x) * 0.2, wallTop + (a.y - wallTop) * 0.3, (b.x - a.x) * 0.15, (a.y - wallTop) * 0.4);
            // Hipped roof.
            g.beginPath();
            g.moveTo(a.x - (b.x - a.x) * 0.12, wallTop);
            g.lineTo(b.x + (b.x - a.x) * 0.12, wallTop);
            g.lineTo(b.x - (b.x - a.x) * 0.22, ridgeY);
            g.lineTo(a.x + (b.x - a.x) * 0.22, ridgeY);
            g.closePath();
            g.fillStyle = '#1d3474';
            g.fill();
            g.fillStyle = 'rgba(150,180,250,0.3)';
            g.beginPath();
            g.moveTo(a.x - (b.x - a.x) * 0.12, wallTop);
            g.lineTo(a.x + (b.x - a.x) * 0.22, ridgeY);
            g.lineTo(a.x + (b.x - a.x) * 0.35, ridgeY);
            g.lineTo(a.x + (b.x - a.x) * 0.1, wallTop);
            g.closePath();
            g.fill();
        }

        function bakeRoom(r) {
            const { W, H, dpr, u, tex } = L;
            const K = P.layer(W, H, dpr);
            const g = K.g;
            const { p, f, cx, ye } = cam;
            const zN = 0.45;

            // Everything starts as wall in shadow.
            g.fillStyle = C.wall;
            g.fillRect(0, 0, W, H);

            // Ceiling boards running away from you, lighter toward the opening.
            const yCeil = p(0, R.ceil, R.zT).y;
            const cg = g.createLinearGradient(0, 0, 0, yCeil);
            cg.addColorStop(0, C.wallDeep);
            cg.addColorStop(1, C.ceilingLit);
            g.fillStyle = cg;
            g.fillRect(0, 0, W, yCeil);
            g.strokeStyle = 'rgba(0,0,20,0.45)';
            g.lineWidth = 1;
            for (let x = -R.half; x <= R.half + 0.01; x += 0.36) {
                const a = p(x, R.ceil, R.zT), b = p(x, R.ceil, zN);
                g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
            }

            // Side walls.
            for (const side of [-1, 1]) {
                const x = side * R.half;
                quad(g, [p(x, 0, R.zT), p(x, R.ceil, R.zT), p(x, R.ceil, zN), p(x, 0, zN)]);
                const a = p(x, 1.2, R.zT), b = p(x, 1.2, 1.2);
                const wg = g.createLinearGradient(a.x, 0, b.x, 0);
                wg.addColorStop(0, '#1f2f6a');
                wg.addColorStop(1, C.wallDeep);
                g.fillStyle = wg;
                g.fill();
                // The lintel line carried round the walls.
                g.strokeStyle = '#0a1134';
                g.lineWidth = Math.max(2, u * 0.5);
                const l0 = p(x, R.beam, R.zT), l1 = p(x, R.beam, zN);
                g.beginPath(); g.moveTo(l0.x, l0.y); g.lineTo(l1.x, l1.y); g.stroke();
            }

            // Tatami.
            tatami(g, r);

            // Veranda boards beyond the threshold.
            const eL = -R.half - 2, eR = R.half + 2;
            quad(g, [p(eL, 0, R.zT), p(eR, 0, R.zT), p(eR, 0, R.engawaZ), p(eL, 0, R.engawaZ)]);
            g.fillStyle = C.engawaShade;
            g.fill();
            const zSun = 4.12;
            quad(g, [p(eL, 0, zSun), p(eR, 0, zSun), p(eR, 0, R.engawaZ), p(eL, 0, R.engawaZ)]);
            const sg = g.createLinearGradient(0, p(0, 0, zSun).y, 0, S.yEngawa);
            sg.addColorStop(0, '#5f82d2');
            sg.addColorStop(1, C.engawaSun);
            g.fillStyle = sg;
            g.fill();
            g.strokeStyle = 'rgba(0,0,30,0.3)';
            g.lineWidth = 1;
            for (let z = R.zT + 0.13; z < R.engawaZ; z += 0.13) {
                const a = p(eL, 0, z), b = p(eR, 0, z);
                g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
            }
            g.fillStyle = 'rgba(225,236,255,0.6)';
            g.fillRect(0, S.yEngawa - 1, W, Math.max(1.5, u * 0.2));

            // Watermelon and a bottle of ramune, on a tray in the sun.
            tray(g, cam.portrait ? 0.7 : 1.15, 4.3);

            // Eave soffit and its rafters, between the lintel and the eave's edge.
            g.fillStyle = '#0f1946';
            g.fillRect(0, S.yBeam, W, S.yEave - S.yBeam + 1);
            g.strokeStyle = 'rgba(120,150,230,0.25)';
            g.lineWidth = Math.max(1, u * 0.25);
            for (let x = -6; x <= 6; x += 0.45) {
                const a = p(x, 2.32, R.zT), b = p(x, R.eaveH + 0.02, R.eaveZ);
                g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
            }
            const fasciaTop = p(0, R.eaveH + 0.07, R.eaveZ).y;
            g.fillStyle = '#16225a';
            g.fillRect(0, fasciaTop, W, S.yEave - fasciaTop);
            g.fillStyle = 'rgba(150,180,250,0.45)';
            g.fillRect(0, S.yEave - 1, W, 1);

            // A veranda post holding the eave up.
            {
                const x = cam.portrait ? 1.9 : 2.45, z = R.eaveZ - 0.05;
                const a = p(x - 0.06, 0, z), b = p(x + 0.06, R.eaveH, z);
                g.fillStyle = '#121d4e';
                g.fillRect(a.x, b.y, b.x - a.x, a.y - b.y);
                g.fillStyle = 'rgba(140,170,245,0.5)';
                g.fillRect(a.x, b.y, Math.max(1, (b.x - a.x) * 0.25), a.y - b.y);
            }

            // Cut the window to the outside: everything between the shoji, the
            // eave and the veranda's edge is sky and garden.
            g.clearRect(S.xL - 2, S.yEave, S.xR - S.xL + 4, S.yEngawa - S.yEave);

            // Lintel (kamoi), the transom above it, and the threshold rail.
            const beamA = p(-R.half, R.beam + 0.07, R.zT), beamB = p(R.half, R.beam, R.zT);
            g.fillStyle = C.wood;
            g.fillRect(beamA.x, beamA.y, beamB.x - beamA.x, beamB.y - beamA.y);
            g.fillStyle = C.woodLit;
            g.fillRect(beamA.x, beamB.y - 1.5, beamB.x - beamA.x, 1.5);
            const trTop = p(0, R.ceil - 0.05, R.zT).y;
            g.fillStyle = '#5a7bcc';
            g.fillRect(beamA.x, trTop, beamB.x - beamA.x, beamA.y - trTop);
            g.fillStyle = C.wood;
            const bars = 60;
            for (let i = 0; i <= bars; i++) {
                const x = lerp(beamA.x, beamB.x, i / bars);
                g.fillRect(x - 1, trTop, Math.max(2, u * 0.35), beamA.y - trTop);
            }
            g.fillRect(beamA.x, (trTop + beamA.y) / 2 - 1, beamB.x - beamA.x, 2);
            g.fillRect(beamA.x, trTop - u * 0.6, beamB.x - beamA.x, u * 0.6);

            const sillA = p(-R.half, 0.035, R.zT), sillB = p(R.half, 0, R.zT);
            g.fillStyle = '#1a2763';
            g.fillRect(sillA.x, sillA.y, sillB.x - sillA.x, sillB.y - sillA.y + 1);
            g.fillStyle = 'rgba(180,205,255,0.5)';
            g.fillRect(sillA.x, sillA.y, sillB.x - sillA.x, 1);

            // Shoji, slid back to either side, glowing.
            shoji(g, -R.half + 0.06, -R.shoji);
            shoji(g, R.shoji, R.half - 0.06);

            // Corner posts.
            for (const side of [-1, 1]) {
                const x0 = side < 0 ? -R.half : R.half - 0.13, x1 = x0 + 0.13;
                const a = p(x0, 0, R.zT), b = p(x1, R.ceil, R.zT);
                g.fillStyle = C.wood;
                g.fillRect(a.x, b.y, b.x - a.x, a.y - b.y);
                g.fillStyle = 'rgba(120,150,235,0.4)';
                const lit = side < 0 ? b.x - 2 : a.x;
                g.fillRect(lit, b.y, 2, a.y - b.y);
            }

            // Things on the floor.
            guitar(g);
            radio(g, cam.portrait ? 1.45 : 2.05, 3.15);
            futon(g, r);
            mosquitoPig(g, cam.portrait ? -0.5 : -0.9, 3.05);

            if (tex) P.grain(g, tex, W, H, { alpha: 0.22, mode: 'soft-light', scale: 1.6 });
            return K.canvas;
        }

        function tatami(g, r) {
            const { p, f } = cam;
            const { u } = L;
            const zMin = 0.45;
            const mats = [];
            const across = [[-2.7, -0.9], [-0.9, 0.9], [0.9, 2.7]];
            for (const [x0, x1] of across) mats.push({ x0, x1, z0: 2.7, z1: R.zT, along: 'x' });
            for (let x = -2.7; x < 2.69; x += 0.9) mats.push({ x0: x, x1: x + 0.9, z0: 0.9, z1: 2.7, along: 'z' });
            for (const [x0, x1] of across) mats.push({ x0, x1, z0: -0.9, z1: 0.9, along: 'x' });

            for (const m of mats) {
                const z0 = Math.max(zMin, m.z0);
                if (z0 >= m.z1) continue;
                const pts = [p(m.x0, 0, z0), p(m.x1, 0, z0), p(m.x1, 0, m.z1), p(m.x0, 0, m.z1)];
                const t = clamp((m.z1 - 1) / (R.zT - 1), 0, 1);
                quad(g, pts);
                const tg = g.createLinearGradient(0, pts[0].y, 0, pts[2].y);
                tg.addColorStop(0, C.tatamiNear);
                tg.addColorStop(1, lerpColor(C.tatamiNear, C.tatamiFar, 0.4 + t * 0.6));
                g.fillStyle = tg;
                g.fill();

                // The weave, along the mat's length.
                g.save();
                quad(g, pts);
                g.clip();
                g.lineWidth = 1;
                if (m.along === 'z') {
                    for (let x = m.x0 + 0.02; x < m.x1; x += 0.022) {
                        const a = p(x, 0, z0), b = p(x, 0, m.z1);
                        g.strokeStyle = (Math.round(x / 0.022) % 2) ? 'rgba(170,200,255,0.07)' : 'rgba(0,0,25,0.1)';
                        g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
                    }
                } else {
                    let lastY = Infinity;
                    for (let z = z0 + 0.02; z < m.z1; z += 0.022) {
                        const y = p(0, 0, z).y;
                        if (lastY - y < 1.6) continue;
                        lastY = y;
                        g.strokeStyle = (Math.round(z / 0.022) % 2) ? 'rgba(170,200,255,0.07)' : 'rgba(0,0,25,0.1)';
                        g.beginPath(); g.moveTo(p(m.x0, 0, z).x, y); g.lineTo(p(m.x1, 0, z).x, y); g.stroke();
                    }
                }
                g.restore();

                // Cloth borders on the long sides.
                const hw = 0.035;
                g.fillStyle = C.heri;
                if (m.along === 'z') {
                    quad(g, [p(m.x0, 0, z0), p(m.x0 + hw, 0, z0), p(m.x0 + hw, 0, m.z1), p(m.x0, 0, m.z1)]); g.fill();
                    quad(g, [p(m.x1 - hw, 0, z0), p(m.x1, 0, z0), p(m.x1, 0, m.z1), p(m.x1 - hw, 0, m.z1)]); g.fill();
                } else {
                    quad(g, [p(m.x0, 0, z0), p(m.x1, 0, z0), p(m.x1, 0, z0 + hw), p(m.x0, 0, z0 + hw)]); g.fill();
                    quad(g, [p(m.x0, 0, m.z1 - hw), p(m.x1, 0, m.z1 - hw), p(m.x1, 0, m.z1), p(m.x0, 0, m.z1)]); g.fill();
                }
            }
        }

        function shoji(g, x0, x1) {
            const { p } = cam;
            const { u } = L;
            const z = R.zT - 0.05;
            const a = p(x0, 0.03, z), b = p(x1, R.beam, z);
            const w = b.x - a.x, h = a.y - b.y;
            // Paper, lit from outside.
            const pg = g.createLinearGradient(0, b.y, 0, a.y);
            pg.addColorStop(0, 'rgba(226,236,255,0.95)');
            pg.addColorStop(1, 'rgba(176,196,244,0.92)');
            g.fillStyle = pg;
            g.fillRect(a.x, b.y, w, h);
            // Lattice.
            g.fillStyle = '#1b2864';
            const bar = Math.max(1, u * 0.18);
            for (let i = 1; i < 4; i++) g.fillRect(a.x + (w * i) / 4 - bar / 2, b.y, bar, h);
            for (let j = 1; j < 7; j++) g.fillRect(a.x, b.y + (h * 0.82 * j) / 7 - bar / 2, w, bar);
            // Frame and kick panel.
            const fr = Math.max(2, u * 0.55);
            g.fillRect(a.x, b.y, fr, h);
            g.fillRect(b.x - fr, b.y, fr, h);
            g.fillRect(a.x, b.y, w, fr);
            g.fillStyle = '#16225a';
            g.fillRect(a.x, b.y + h * 0.82, w, h * 0.18);
            g.fillStyle = 'rgba(150,180,250,0.35)';
            g.fillRect(a.x, b.y + h * 0.82, w, 1);
        }

        function futon(g, r) {
            const { p, f } = cam;
            const { dpr, u } = L;
            const { x0, x1 } = S.futon;
            const z0 = 0.5, z1 = 2.95, top = 0.08;

            // Its side, where you can see one.
            if (x1 < 0) { quad(g, [p(x1, 0, z0), p(x1, top, z0), p(x1, top, z1), p(x1, 0, z1)]); g.fillStyle = '#5d76bd'; g.fill(); }
            if (x0 > 0) { quad(g, [p(x0, 0, z0), p(x0, top, z0), p(x0, top, z1), p(x0, 0, z1)]); g.fillStyle = '#5d76bd'; g.fill(); }
            // Mattress, catching the light toward the far end.
            const pts = [p(x0, top, z0), p(x1, top, z0), p(x1, top, z1), p(x0, top, z1)];
            quad(g, pts);
            const mg = g.createLinearGradient(0, pts[0].y, 0, pts[2].y);
            mg.addColorStop(0, '#5f78bd');
            mg.addColorStop(1, '#a5b9e8');
            g.fillStyle = mg;
            g.fill();
            // Piping along the edges.
            g.strokeStyle = 'rgba(60,90,170,0.6)';
            g.lineWidth = Math.max(1, u * 0.2);
            quad(g, [p(x0 + 0.04, top, z0), p(x1 - 0.04, top, z0), p(x1 - 0.04, top, z1 - 0.04), p(x0 + 0.04, top, z1 - 0.04)]);
            g.stroke();

            // Pillow at the far end: a firm, slightly bulging block.
            {
                const pz0 = 2.5, pz1 = 2.85, ph = 0.13;
                const px0 = lerp(x0, x1, 0.18), px1 = lerp(x0, x1, 0.82);
                const fa = p(px0, top, pz0), fb = p(px1, top + ph, pz0);
                const tb = p(px1, top + ph, pz1);
                const w = fb.x - fa.x, hFront = fa.y - fb.y, depth = fb.y - tb.y;
                g.fillStyle = 'rgba(0,0,30,0.3)';
                g.beginPath(); g.ellipse(fa.x + w / 2, fa.y + 2, w * 0.56, hFront * 0.35, 0, 0, TAU); g.fill();
                // Top.
                g.beginPath();
                g.roundRect(fa.x + w * 0.02, tb.y, w * 0.96, depth + hFront * 0.4, Math.min(depth, w) * 0.35);
                g.fillStyle = '#dbe5fb';
                g.fill();
                // Front, bulging.
                g.beginPath();
                g.moveTo(fa.x, fb.y);
                g.quadraticCurveTo(fa.x + w / 2, fb.y - hFront * 0.18, fa.x + w, fb.y);
                g.quadraticCurveTo(fa.x + w * 1.03, (fb.y + fa.y) / 2, fa.x + w, fa.y);
                g.quadraticCurveTo(fa.x + w / 2, fa.y + hFront * 0.15, fa.x, fa.y);
                g.quadraticCurveTo(fa.x - w * 0.03, (fb.y + fa.y) / 2, fa.x, fb.y);
                const pg = g.createLinearGradient(0, fb.y, 0, fa.y);
                pg.addColorStop(0, '#c4d3f6');
                pg.addColorStop(1, '#7f97d4');
                g.fillStyle = pg;
                g.fill();
                g.strokeStyle = 'rgba(90,115,190,0.6)';
                g.lineWidth = 1;
                g.beginPath(); g.moveTo(fa.x + w * 0.04, fb.y + 1); g.quadraticCurveTo(fa.x + w / 2, fb.y - hFront * 0.14, fa.x + w * 0.96, fb.y + 1); g.stroke();
            }

            // The summer blanket, kicked down to the foot and rumpled.
            {
                const zf = 1.95;
                const near0 = p(x0 - 0.05, top + 0.02, 0.5), near1 = p(x1 + 0.05, top + 0.02, 0.5);
                const far1 = p(x1 + 0.04, top + 0.03, zf), far0 = p(x0 - 0.04, top + 0.03, zf);
                g.beginPath();
                g.moveTo(near0.x, near0.y);
                g.lineTo(near1.x, near1.y);
                g.lineTo(far1.x, far1.y);
                // Far edge: a soft, uneven roll.
                const steps = 7;
                for (let i = 1; i <= steps; i++) {
                    const k = i / steps;
                    const x = lerp(far1.x, far0.x, k);
                    const y = lerp(far1.y, far0.y, k) + Math.sin(k * 9.3 + 1) * u * 0.9;
                    const mx = lerp(far1.x, far0.x, k - 0.5 / steps);
                    g.quadraticCurveTo(mx, y - u * 1.6, x, y);
                }
                g.closePath();
                const bg = g.createLinearGradient(0, far0.y, 0, near0.y);
                bg.addColorStop(0, '#8fb4ec');
                bg.addColorStop(1, '#3d64b4');
                g.fillStyle = bg;
                g.fill();
                g.save();
                g.clip();
                // Stripes woven into the towel.
                g.strokeStyle = 'rgba(230,240,255,0.22)';
                g.lineWidth = Math.max(2, u * 0.7);
                for (let k = 0.12; k < 1; k += 0.22) {
                    const pa = p(lerp(x0, x1, k), top, zf), pb = p(lerp(x0, x1, k), top, 0.5);
                    g.beginPath(); g.moveTo(pa.x, pa.y); g.lineTo(pb.x, pb.y); g.stroke();
                }
                // Folds running down from the roll.
                for (let i = 0; i < 6; i++) {
                    const k = 0.1 + i * 0.16 + (r() - 0.5) * 0.05;
                    const pa = p(lerp(x0, x1, k), top, zf - 0.02), pb = p(lerp(x0, x1, k + (r() - 0.5) * 0.2), top, 1.1);
                    g.strokeStyle = 'rgba(10,25,80,0.35)';
                    g.lineWidth = Math.max(1.5, u * 0.5);
                    g.beginPath(); g.moveTo(pa.x, pa.y); g.quadraticCurveTo((pa.x + pb.x) / 2 + u * 2, (pa.y + pb.y) / 2, pb.x, pb.y); g.stroke();
                    g.strokeStyle = 'rgba(220,235,255,0.25)';
                    g.lineWidth = Math.max(1, u * 0.25);
                    g.beginPath(); g.moveTo(pa.x + u * 0.6, pa.y); g.quadraticCurveTo((pa.x + pb.x) / 2 + u * 2.6, (pa.y + pb.y) / 2, pb.x + u * 0.6, pb.y); g.stroke();
                }
                g.restore();
                // The rolled edge catching light.
                g.strokeStyle = 'rgba(225,236,255,0.7)';
                g.lineWidth = Math.max(1.5, u * 0.35);
                g.beginPath();
                g.moveTo(far1.x, far1.y);
                for (let i = 1; i <= steps; i++) {
                    const k = i / steps;
                    const x = lerp(far1.x, far0.x, k);
                    const y = lerp(far1.y, far0.y, k) + Math.sin(k * 9.3 + 1) * u * 0.9;
                    const mx = lerp(far1.x, far0.x, k - 0.5 / steps);
                    g.quadraticCurveTo(mx, y - u * 1.6, x, y);
                }
                g.stroke();
            }

            // A paper fan left by the pillow.
            uchiwa(g, x0 + 0.28, top + 0.01, 2.25);
        }

        function uchiwa(g, x, y, z) {
            const { p, f } = cam;
            const c = p(x, y, z);
            const s = (0.13 * f) / z;
            g.save();
            g.translate(c.x, c.y);
            g.scale(1, 0.45);
            g.rotate(-0.6);
            g.fillStyle = '#16225a';
            g.fillRect(-s * 0.08, s * 0.7, s * 0.16, s * 1.1);
            g.fillStyle = '#d4e0fb';
            g.beginPath(); g.arc(0, 0, s, 0, TAU); g.fill();
            g.strokeStyle = 'rgba(70,100,190,0.5)';
            g.lineWidth = 1;
            for (let k = -4; k <= 4; k++) { g.beginPath(); g.moveTo(0, s * 0.7); g.lineTo(Math.sin(k * 0.3) * s, -Math.cos(k * 0.3) * s); g.stroke(); }
            g.fillStyle = '#3657b4';
            g.beginPath(); g.arc(s * 0.25, -s * 0.2, s * 0.32, 0, TAU); g.fill();
            g.restore();
        }

        function guitar(g) {
            const { p, f } = cam;
            const { u } = L;
            const base = p(cam.portrait ? -1.55 : -2.2, 0.02, 3.3);
            const top = p(cam.portrait ? -1.4 : -2.02, 1.02, 3.38);
            const len = Math.hypot(top.x - base.x, top.y - base.y);
            const ang = Math.atan2(top.x - base.x, base.y - top.y);
            const s = len;
            g.save();
            g.translate(base.x, base.y);
            g.rotate(ang);
            // Body: lower and upper bouts.
            g.fillStyle = '#1d2d6e';
            g.beginPath();
            g.ellipse(0, -s * 0.19, s * 0.2, s * 0.19, 0, 0, TAU);
            g.ellipse(0, -s * 0.42, s * 0.155, s * 0.14, 0, 0, TAU);
            g.fill();
            g.fillRect(-s * 0.13, -s * 0.44, s * 0.26, s * 0.2);
            // Light from the window along its edge.
            g.strokeStyle = 'rgba(150,180,250,0.55)';
            g.lineWidth = Math.max(1, u * 0.25);
            g.beginPath(); g.ellipse(0, -s * 0.19, s * 0.2, s * 0.19, 0, -1.2, 0.6); g.stroke();
            g.fillStyle = '#0a1234';
            g.beginPath(); g.arc(0, -s * 0.36, s * 0.055, 0, TAU); g.fill();
            g.fillRect(-s * 0.06, -s * 0.13, s * 0.12, s * 0.025);
            // Neck and head.
            g.fillStyle = '#121c4c';
            g.fillRect(-s * 0.025, -s * 0.92, s * 0.05, s * 0.4);
            g.fillRect(-s * 0.04, -s * 1.02, s * 0.08, s * 0.11);
            g.strokeStyle = 'rgba(200,215,255,0.35)';
            g.lineWidth = 0.6;
            for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(k * s * 0.008, -s * 0.13); g.lineTo(k * s * 0.008, -s * 0.92); g.stroke(); }
            g.restore();
        }

        function radio(g, x, z) {
            const { p, f } = cam;
            const { u } = L;
            const a = p(x - 0.17, 0, z), b = p(x + 0.17, 0.2, z);
            const back = p(x - 0.17, 0.2, z + 0.1);
            // Top.
            quad(g, [p(x - 0.17, 0.2, z), p(x + 0.17, 0.2, z), p(x + 0.17, 0.2, z + 0.1), p(x - 0.17, 0.2, z + 0.1)]);
            g.fillStyle = '#3b55a6';
            g.fill();
            g.fillStyle = '#22357c';
            g.fillRect(a.x, b.y, b.x - a.x, a.y - b.y);
            const w = b.x - a.x, h = a.y - b.y;
            g.fillStyle = '#121c4c';
            g.beginPath(); g.arc(a.x + w * 0.3, b.y + h * 0.55, h * 0.32, 0, TAU); g.fill();
            g.fillStyle = 'rgba(160,190,250,0.4)';
            for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
                if (i * i + j * j > 5) continue;
                g.fillRect(a.x + w * 0.3 + i * h * 0.11, b.y + h * 0.55 + j * h * 0.11, 1, 1);
            }
            g.fillStyle = '#9fb8f0';
            g.fillRect(a.x + w * 0.58, b.y + h * 0.3, w * 0.32, h * 0.18);
            g.fillStyle = '#121c4c';
            g.beginPath(); g.arc(a.x + w * 0.74, b.y + h * 0.72, h * 0.1, 0, TAU); g.fill();
            // Aerial.
            g.strokeStyle = '#8ea6e4';
            g.lineWidth = Math.max(1, u * 0.12);
            g.beginPath(); g.moveTo(b.x - w * 0.1, b.y); g.lineTo(b.x + w * 0.5, b.y - h * 1.9); g.stroke();
        }

        /** The mosquito coil in its pig, snout toward the room. */
        function mosquitoPig(g, x, z) {
            const { p, f } = cam;
            const c = p(x, 0.09, z);
            const s = (0.13 * f) / z;
            S.smokeFrom = { x: c.x - s * 1.25, y: c.y - s * 0.05, s };
            g.save();
            g.translate(c.x, c.y);
            g.fillStyle = 'rgba(0,0,20,0.35)';
            g.beginPath(); g.ellipse(0, s * 0.9, s * 1.3, s * 0.25, 0, 0, TAU); g.fill();
            g.fillStyle = '#4862aa';
            for (const lx of [-0.6, -0.15, 0.3, 0.7]) g.fillRect(lx * s - s * 0.1, s * 0.5, s * 0.22, s * 0.38);
            g.beginPath(); g.ellipse(0, 0, s * 1.05, s * 0.78, 0, 0, TAU); g.fill();
            g.beginPath(); g.moveTo(-s * 0.55, -s * 0.55); g.lineTo(-s * 0.4, -s * 1.0); g.lineTo(-s * 0.15, -s * 0.66); g.fill();
            // Snout: the open mouth the coil burns inside.
            g.fillStyle = '#5a75bd';
            g.beginPath(); g.ellipse(-s * 1.05, -s * 0.05, s * 0.3, s * 0.5, 0, 0, TAU); g.fill();
            g.fillStyle = '#0a1234';
            g.beginPath(); g.ellipse(-s * 1.12, -s * 0.05, s * 0.18, s * 0.36, 0, 0, TAU); g.fill();
            g.fillStyle = '#ffb27a';
            g.beginPath(); g.arc(-s * 1.12, s * 0.05, s * 0.05, 0, TAU); g.fill();   // the ember
            // Glaze.
            g.fillStyle = 'rgba(220,232,255,0.45)';
            g.beginPath(); g.ellipse(-s * 0.2, -s * 0.45, s * 0.45, s * 0.14, -0.2, 0, TAU); g.fill();
            g.fillStyle = '#0a1234';
            g.beginPath(); g.arc(-s * 0.55, -s * 0.2, s * 0.06, 0, TAU); g.fill();
            g.restore();
        }

        function tray(g, x, z) {
            const { p, f } = cam;
            const { u } = L;
            const c = p(x, 0, z);
            const s = (0.2 * f) / z;
            g.fillStyle = 'rgba(0,0,30,0.3)';
            g.beginPath(); g.ellipse(c.x + s * 0.2, c.y + s * 0.05, s * 1.5, s * 0.28, 0, 0, TAU); g.fill();
            g.fillStyle = '#2a3e86';
            g.beginPath(); g.ellipse(c.x, c.y - s * 0.02, s * 1.4, s * 0.26, 0, 0, TAU); g.fill();
            g.fillStyle = 'rgba(190,210,255,0.4)';
            g.beginPath(); g.ellipse(c.x, c.y - s * 0.06, s * 1.3, s * 0.2, 0, Math.PI, TAU); g.fill();

            // A wedge of watermelon, standing on its rind.
            const wx = c.x - s * 0.5, wy = c.y - s * 0.08;
            g.fillStyle = '#1d4e78';
            g.beginPath(); g.arc(wx, wy - s * 0.02, s * 0.62, Math.PI, TAU); g.closePath(); g.fill();
            g.fillStyle = '#e9f0ff';
            g.beginPath(); g.arc(wx, wy - s * 0.04, s * 0.56, Math.PI, TAU); g.closePath(); g.fill();
            g.fillStyle = '#e46f86';
            g.beginPath(); g.arc(wx, wy - s * 0.05, s * 0.52, Math.PI, TAU); g.closePath(); g.fill();
            g.fillStyle = 'rgba(255,220,230,0.35)';
            g.beginPath(); g.arc(wx - s * 0.1, wy - s * 0.05, s * 0.36, Math.PI * 1.05, Math.PI * 1.5); g.lineTo(wx - s * 0.1, wy - s * 0.05); g.fill();
            g.fillStyle = '#10142e';
            for (const [dx, dy] of [[-0.25, -0.18], [0.05, -0.28], [0.28, -0.15], [-0.05, -0.12], [0.15, -0.38]]) {
                g.beginPath(); g.ellipse(wx + dx * s, wy + dy * s, s * 0.025, s * 0.04, 0.3, 0, TAU); g.fill();
            }

            // Ramune: the glass bottle with the marble in its neck.
            const bx = c.x + s * 0.65, by = c.y - s * 0.06, bh = s * 1.25, bw = s * 0.3;
            g.save();
            g.beginPath();
            g.moveTo(bx - bw / 2, by);
            g.lineTo(bx - bw / 2, by - bh * 0.55);
            g.quadraticCurveTo(bx - bw / 2, by - bh * 0.68, bx - bw * 0.22, by - bh * 0.72);
            g.lineTo(bx - bw * 0.28, by - bh * 0.82);
            g.lineTo(bx - bw * 0.16, by - bh * 0.92);
            g.lineTo(bx - bw * 0.16, by - bh);
            g.lineTo(bx + bw * 0.16, by - bh);
            g.lineTo(bx + bw * 0.16, by - bh * 0.92);
            g.lineTo(bx + bw * 0.28, by - bh * 0.82);
            g.lineTo(bx + bw * 0.22, by - bh * 0.72);
            g.quadraticCurveTo(bx + bw / 2, by - bh * 0.68, bx + bw / 2, by - bh * 0.55);
            g.lineTo(bx + bw / 2, by);
            g.closePath();
            g.fillStyle = 'rgba(140,210,240,0.55)';
            g.fill();
            g.strokeStyle = 'rgba(230,245,255,0.8)';
            g.lineWidth = Math.max(1, u * 0.1);
            g.stroke();
            g.fillStyle = 'rgba(255,255,255,0.85)';
            g.fillRect(bx - bw * 0.32, by - bh * 0.5, Math.max(1, bw * 0.12), bh * 0.42);
            g.fillStyle = 'rgba(220,245,255,0.9)';
            g.beginPath(); g.arc(bx, by - bh * 0.78, bw * 0.17, 0, TAU); g.fill();
            g.fillStyle = '#2f5fc0';
            g.fillRect(bx - bw * 0.18, by - bh * 1.04, bw * 0.36, bh * 0.06);
            g.restore();
        }

        return { use, ridge, farmhouse, bakeRoom, tatami, shoji, futon, uchiwa, guitar, radio, mosquitoPig, tray };
    }

    window.TatamiRoom = { R, C, makeCamera, quad, paste, lerpColor, things };
})();
