/*
 * futon/room.js — the futon room's own parts (js/scenes/futon.js): the room in metres, its
 * camera and a few drawing helpers, and the painters of the room and what's in it: the shelf, the
 * guitar, the mosquito-coil pig, the futon.
 *
 * Plain script. It defines `FutonRoom`; js/scenes/futon/air.js adds what moves. The scene makes
 * its painters with FutonRoom.things(), then hands them its layers, camera and state as it bakes
 * them: things.use(L, cam, S).
 */
(function () {
    'use strict';
    const P = window.Painter;
    const { TAU, lerp, clamp } = P;

    const R = {
        half: 2.9, zW: 3.2,          // the back wall
        win: 1.9,                    // half-width of the window
        sill: 0.32, head: 2.1, ceil: 2.4,
        balconyZ: 4.15, railH: 0.6, poleH: 1.95, poleZ: 3.95
    };

    function makeCamera(W, H) {
        const portrait = H > W * 1.05;
        const f = portrait ? H * 0.72 : Math.max(W * 0.58, H * 0.9);
        const ye = H * (portrait ? 0.48 : 0.62);
        const cx = W / 2;
        const camH = 0.55;
        const p = (x, y, z) => ({ x: cx + (x * f) / z, y: ye - ((y - camH) * f) / z });
        return { f, ye, cx, camH, portrait, p };
    }

    function quad(g, pts) {
        g.beginPath();
        pts.forEach((q, i) => (i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)));
        g.closePath();
    }

    function paste(g, c, alpha = 1) { g.globalAlpha = alpha; g.drawImage(c.canvas, c.x, c.y, c.w, c.h); g.globalAlpha = 1; }

    /** The painters of the room and its things: they draw with what `use` hands them. */
    function things() {
        let L = null, cam = null, S = null;
        function use(l, c, s) { L = l; cam = c; S = s; }

        function bakeRoom(r) {
            const { W, H, dpr, u, tex } = L;
            const K = P.layer(W, H, dpr);
            const g = K.g;
            const { p, f, cx, ye } = cam;
            const zN = 0.5;

            // Back wall in shadow, lighter where the window throws light on it.
            g.fillStyle = '#121c4c';
            g.fillRect(0, 0, W, H);
            const glow = P.layer(W, H, dpr);
            glow.g.fillStyle = '#8fb6ff';
            glow.g.fillRect(S.xL, S.top, S.xR - S.xL, S.bottom - S.top);
            P.bloom(g, glow.canvas, {
                radius: u * 26, alpha: 0.3, w: W, h: H,
                clip: c => { c.rect(0, 0, W, H); c.rect(S.xL, S.top, S.xR - S.xL, S.bottom - S.top); }
            });
            if (tex) P.grain(g, tex, W, H, { alpha: 0.3, mode: 'soft-light', scale: 2 });

            // Ceiling and lintel.
            const yC = p(0, R.ceil, R.zW).y;
            const cg = g.createLinearGradient(0, 0, 0, yC);
            cg.addColorStop(0, '#080e2e');
            cg.addColorStop(1, '#17245c');
            g.fillStyle = cg;
            g.fillRect(0, 0, W, yC);
            g.strokeStyle = 'rgba(0,0,15,0.5)';
            g.lineWidth = 1;
            for (let x = -R.half; x <= R.half; x += 0.4) {
                const a = p(x, R.ceil, R.zW), b = p(x, R.ceil, zN);
                g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
            }
            g.fillStyle = '#0c1438';
            g.fillRect(0, yC, W, Math.max(3, u * 0.7));

            // Floor: tatami at a shallow angle.
            const yF = p(0, 0, R.zW).y;
            g.fillStyle = '#26407c';
            g.fillRect(0, yF, W, H - yF);
            const rows = [[2.3, R.zW], [1.4, 2.3], [0.5, 1.4]];
            rows.forEach(([z0, z1], i) => {
                const off = i % 2 ? 0.9 : 0;
                for (let x = -6 + off; x < 6; x += 1.8) {
                    const pts = [p(x, 0, z0), p(x + 1.8, 0, z0), p(x + 1.8, 0, z1), p(x, 0, z1)];
                    quad(g, pts);
                    const tg = g.createLinearGradient(0, pts[0].y, 0, pts[2].y);
                    tg.addColorStop(0, '#1b3068');
                    tg.addColorStop(1, '#3d5f9e');
                    g.fillStyle = tg;
                    g.fill();
                    g.save(); quad(g, pts); g.clip();
                    let last = Infinity;
                    for (let z = z0 + 0.02; z < z1; z += 0.02) {
                        const y = p(0, 0, z).y;
                        if (last - y < 1.8) continue;
                        last = y;
                        g.strokeStyle = Math.round(z * 50) % 2 ? 'rgba(170,200,255,0.06)' : 'rgba(0,0,25,0.1)';
                        g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
                    }
                    g.restore();
                    g.fillStyle = '#0b1440';
                    quad(g, [p(x, 0, z0), p(x + 1.8, 0, z0), p(x + 1.8, 0, z0 + 0.035), p(x, 0, z0 + 0.035)]); g.fill();
                    quad(g, [p(x, 0, z1 - 0.035), p(x + 1.8, 0, z1 - 0.035), p(x + 1.8, 0, z1), p(x, 0, z1)]); g.fill();
                    g.strokeStyle = 'rgba(0,0,20,0.5)';
                    g.beginPath(); g.moveTo(pts[0].x, pts[0].y); g.lineTo(pts[3].x, pts[3].y); g.stroke();
                }
            });
            // Skirting where wall meets floor.
            g.fillStyle = '#0a1236';
            g.fillRect(0, yF - u * 0.6, W, u * 0.6);

            // The window: cut through to the view, then framed.
            g.clearRect(S.xL, S.top, S.xR - S.xL, S.bottom - S.top);
            const fr = Math.max(4, (0.06 * f) / R.zW);
            g.fillStyle = '#1a275f';
            g.fillRect(S.xL - fr, S.top - fr, S.xR - S.xL + fr * 2, fr);
            g.fillRect(S.xL - fr, S.top, fr, S.bottom - S.top);
            g.fillRect(S.xR, S.top, fr, S.bottom - S.top);
            // Sill and tracks.
            g.fillStyle = '#2a3f86';
            g.fillRect(S.xL - fr * 1.5, S.bottom, S.xR - S.xL + fr * 3, (yF - S.bottom) * 0.35);
            g.fillStyle = 'rgba(200,220,255,0.6)';
            g.fillRect(S.xL - fr * 1.5, S.bottom, S.xR - S.xL + fr * 3, 1.5);
            g.fillStyle = '#16225a';
            g.fillRect(S.xL - fr * 1.5, S.bottom + (yF - S.bottom) * 0.35, S.xR - S.xL + fr * 3, (yF - S.bottom) * 0.65);
            // Light along the inner edges.
            g.fillStyle = 'rgba(160,190,255,0.6)';
            g.fillRect(S.xL - 1, S.top, 1.5, S.bottom - S.top);
            g.fillRect(S.xL, S.top - 1, S.xR - S.xL, 1.5);

            // The glass doors, slid back to the right.
            const gx0 = p(R.win - 1.25, 0, R.zW).x;
            g.fillStyle = 'rgba(170,200,255,0.1)';
            g.fillRect(gx0, S.top, S.xR - gx0, S.bottom - S.top);
            g.save();
            g.beginPath(); g.rect(gx0, S.top, S.xR - gx0, S.bottom - S.top); g.clip();
            for (const [o, w0, a] of [[0.1, 0.08, 0.14], [0.34, 0.03, 0.1], [0.62, 0.06, 0.08]]) {
                const x0 = gx0 + (S.xR - gx0) * o, ww = (S.xR - gx0) * w0 * 2;
                const sh = (S.bottom - S.top) * 0.3;
                const rg = g.createLinearGradient(x0, 0, x0 + ww, 0);
                rg.addColorStop(0, 'rgba(235,243,255,0)');
                rg.addColorStop(0.5, `rgba(235,243,255,${a})`);
                rg.addColorStop(1, 'rgba(235,243,255,0)');
                g.fillStyle = rg;
                quad(g, [{ x: x0, y: S.bottom }, { x: x0 + ww, y: S.bottom }, { x: x0 + ww + sh, y: S.top }, { x: x0 + sh, y: S.top }]);
                g.fill();
            }
            g.restore();
            g.fillStyle = '#1a275f';
            g.fillRect(gx0 - fr * 0.4, S.top, fr * 0.8, S.bottom - S.top);
            g.fillRect(gx0 + (S.xR - gx0) * 0.5 - fr * 0.3, S.top, fr * 0.6, S.bottom - S.top);
            g.fillStyle = 'rgba(160,190,255,0.5)';
            g.fillRect(gx0 - fr * 0.4, S.top, 1, S.bottom - S.top);

            // On the left wall: a shelf with a speaker and a plant, a guitar below.
            if (S.xL > W * 0.12) {
                shelf(g, S.xL * 0.5, p(0, 1.45, R.zW).y, S.xL * 0.62, u);
            }
            guitar(g, cam.portrait ? -1.3 : -2.45, 3.0);
            pig(g, cam.portrait ? -0.75 : -1.25, 2.75);
            futon(g, r);

            if (tex) P.grain(g, tex, W, H, { alpha: 0.18, mode: 'soft-light', scale: 1.6 });
            if (!S.brush) S.brush = P.brushTexture(512, 7);
            P.grain(g, S.brush, W, H, { alpha: 0.65, mode: 'overlay' });
            return K.canvas;
        }

        function shelf(g, cx, y, w, u) {
            g.fillStyle = '#0b1338';
            g.fillRect(cx - w / 2, y, w, u * 0.9);
            g.fillStyle = 'rgba(150,180,250,0.3)';
            g.fillRect(cx - w / 2, y, w, 1);
            // A small speaker.
            const sw = w * 0.26, sh = sw * 1.5;
            g.fillStyle = '#1c2a68';
            g.fillRect(cx - w * 0.36, y - sh, sw, sh);
            g.fillStyle = '#0a1234';
            g.beginPath(); g.arc(cx - w * 0.36 + sw / 2, y - sh * 0.36, sw * 0.3, 0, TAU); g.fill();
            g.beginPath(); g.arc(cx - w * 0.36 + sw / 2, y - sh * 0.78, sw * 0.14, 0, TAU); g.fill();
            g.fillStyle = 'rgba(150,180,250,0.35)';
            g.fillRect(cx - w * 0.36 + sw - 1, y - sh, 1, sh);
            // Records leaning.
            for (let i = 0; i < 4; i++) {
                g.fillStyle = ['#22357a', '#2c438f', '#1b2b68', '#34509f'][i];
                g.save(); g.translate(cx + w * 0.02 + i * u * 0.5, y); g.rotate(-0.08 * i);
                g.fillRect(0, -sw * 1.2, u * 0.4, sw * 1.2); g.restore();
            }
            // Plant.
            const px = cx + w * 0.32;
            g.fillStyle = '#2a3f88';
            g.beginPath(); g.moveTo(px - sw * 0.35, y - sw * 0.6); g.lineTo(px + sw * 0.35, y - sw * 0.6); g.lineTo(px + sw * 0.25, y); g.lineTo(px - sw * 0.25, y); g.fill();
            g.strokeStyle = '#2b55a6';
            g.lineWidth = Math.max(2, u * 0.45);
            g.lineCap = 'round';
            for (const a of [-0.9, -0.4, 0.1, 0.6, 1.0]) {
                g.beginPath();
                g.moveTo(px, y - sw * 0.6);
                g.quadraticCurveTo(px + Math.sin(a) * sw * 0.6, y - sw * 1.4, px + Math.sin(a) * sw * 1.1, y - sw * (0.9 + Math.cos(a) * 0.5));
                g.stroke();
            }
        }

        function guitar(g, x, z) {
            const { p } = cam;
            const { u } = L;
            const base = p(x, 0.02, z), top = p(x + 0.2, 1.02, z + 0.06);
            const s = Math.hypot(top.x - base.x, top.y - base.y);
            const ang = Math.atan2(top.x - base.x, base.y - top.y);
            g.save();
            g.translate(base.x, base.y);
            g.rotate(ang);
            g.fillStyle = '#1b2a6a';
            g.beginPath();
            g.ellipse(0, -s * 0.19, s * 0.2, s * 0.19, 0, 0, TAU);
            g.ellipse(0, -s * 0.42, s * 0.155, s * 0.14, 0, 0, TAU);
            g.fill();
            g.fillRect(-s * 0.13, -s * 0.44, s * 0.26, s * 0.2);
            g.strokeStyle = 'rgba(150,180,250,0.55)';
            g.lineWidth = Math.max(1, u * 0.25);
            g.beginPath(); g.ellipse(0, -s * 0.19, s * 0.2, s * 0.19, 0, -1.2, 0.6); g.stroke();
            g.fillStyle = '#0a1234';
            g.beginPath(); g.arc(0, -s * 0.36, s * 0.055, 0, TAU); g.fill();
            g.fillStyle = '#121c4c';
            g.fillRect(-s * 0.025, -s * 0.92, s * 0.05, s * 0.4);
            g.fillRect(-s * 0.04, -s * 1.02, s * 0.08, s * 0.11);
            g.restore();
        }

        function pig(g, x, z) {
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
            g.fillStyle = '#5a75bd';
            g.beginPath(); g.ellipse(-s * 1.05, -s * 0.05, s * 0.3, s * 0.5, 0, 0, TAU); g.fill();
            g.fillStyle = '#0a1234';
            g.beginPath(); g.ellipse(-s * 1.12, -s * 0.05, s * 0.18, s * 0.36, 0, 0, TAU); g.fill();
            g.fillStyle = '#ffb27a';
            g.beginPath(); g.arc(-s * 1.12, s * 0.05, s * 0.05, 0, TAU); g.fill();
            g.fillStyle = 'rgba(220,232,255,0.45)';
            g.beginPath(); g.ellipse(-s * 0.2, -s * 0.45, s * 0.45, s * 0.14, -0.2, 0, TAU); g.fill();
            g.fillStyle = '#0a1234';
            g.beginPath(); g.arc(-s * 0.55, -s * 0.2, s * 0.06, 0, TAU); g.fill();
            g.restore();
        }

        /**
         * The futon, laid across the room at a slight angle: mattress, a pillow at
         * the window end, the blanket shoved off to the other.
         */
        function futon(g, r) {
            const { p, f } = cam;
            const { u, dpr } = L;
            const ang = cam.portrait ? 0.12 : 0.18;
            const cxw = cam.portrait ? 0.15 : 0.35, czw = 1.75;
            const len = 2.0, wid = 1.0, top = 0.08;
            const corner = (a, b, y) => {
                const ca = Math.cos(ang), sa = Math.sin(ang);
                const x = cxw + a * ca - b * sa, z = czw + a * sa + b * ca;
                return p(x, y, z);
            };
            const A = corner(-len / 2, -wid / 2, top), B = corner(len / 2, -wid / 2, top);
            const Cc = corner(len / 2, wid / 2, top), D = corner(-len / 2, wid / 2, top);
            // Front side of the mattress.
            quad(g, [corner(-len / 2, -wid / 2, 0), corner(len / 2, -wid / 2, 0), B, A]);
            g.fillStyle = '#4f68b0';
            g.fill();
            // Top.
            quad(g, [A, B, Cc, D]);
            const mg = g.createLinearGradient(0, A.y, 0, D.y);
            mg.addColorStop(0, '#7088c8');
            mg.addColorStop(1, '#b3c5ee');
            g.fillStyle = mg;
            g.fill();
            g.strokeStyle = 'rgba(60,90,170,0.55)';
            g.lineWidth = Math.max(1, u * 0.2);
            quad(g, [corner(-len / 2 + 0.04, -wid / 2 + 0.04, top), corner(len / 2 - 0.04, -wid / 2 + 0.04, top), corner(len / 2 - 0.04, wid / 2 - 0.04, top), corner(-len / 2 + 0.04, wid / 2 - 0.04, top)]);
            g.stroke();

            // Pillow, at the right-hand end.
            {
                const pa = corner(len / 2 - 0.42, -0.28, top), pb = corner(len / 2 - 0.08, 0.28, top + 0.13);
                const cxp = (pa.x + pb.x) / 2, w = (0.55 * f) / (czw + 0.4), h = (0.08 * f) / czw;
                const yb = pa.y;
                g.fillStyle = 'rgba(0,0,30,0.3)';
                g.beginPath(); g.ellipse(cxp, yb + 2, w * 0.55, h * 0.35, 0, 0, TAU); g.fill();
                g.beginPath();
                g.roundRect(cxp - w / 2, yb - h * 1.5, w, h * 1.5, h * 0.6);
                const pg = g.createLinearGradient(0, yb - h * 1.5, 0, yb);
                pg.addColorStop(0, '#dfe8fc');
                pg.addColorStop(1, '#8aa0da');
                g.fillStyle = pg;
                g.fill();
                g.strokeStyle = 'rgba(90,115,190,0.5)';
                g.lineWidth = 1;
                g.beginPath(); g.moveTo(cxp - w * 0.42, yb - h * 0.75); g.quadraticCurveTo(cxp, yb - h * 0.9, cxp + w * 0.42, yb - h * 0.75); g.stroke();
            }

            // The blanket, pushed down over the left end and rumpled.
            {
                const a0 = -len / 2 - 0.06, a1 = -len / 2 + 0.85;
                const b0 = -wid / 2 - 0.07, b1 = wid / 2 + 0.07;
                const y = top + 0.03;
                const steps = 8;
                const edge = [];
                for (let i = 0; i <= steps; i++) {
                    const k = i / steps;
                    const q = corner(a1 + Math.sin(k * 7.1 + 0.6) * 0.06, lerp(b0, b1, k), y + 0.02);
                    edge.push(q);
                }
                g.beginPath();
                const s0 = corner(a0, b0, y);
                g.moveTo(s0.x, s0.y);
                g.lineTo(edge[0].x, edge[0].y);
                for (let i = 1; i <= steps; i++) {
                    const m = { x: (edge[i - 1].x + edge[i].x) / 2, y: (edge[i - 1].y + edge[i].y) / 2 - u * 1.2 };
                    g.quadraticCurveTo(m.x, m.y, edge[i].x, edge[i].y);
                }
                const s1 = corner(a0, b1, y);
                g.lineTo(s1.x, s1.y);
                g.closePath();
                const bgr = g.createLinearGradient(edge[steps].x, 0, s0.x, 0);
                bgr.addColorStop(0, '#9dbdf0');
                bgr.addColorStop(1, '#4068b8');
                g.fillStyle = bgr;
                g.fill();
                g.save();
                g.clip();
                g.strokeStyle = 'rgba(230,240,255,0.22)';
                g.lineWidth = Math.max(2, u * 0.7);
                for (let k = 0.12; k < 1; k += 0.22) {
                    const pa = corner(a0, lerp(b0, b1, k), y), pb = corner(a1, lerp(b0, b1, k), y);
                    g.beginPath(); g.moveTo(pa.x, pa.y); g.lineTo(pb.x, pb.y); g.stroke();
                }
                for (let i = 0; i < 6; i++) {
                    const k = 0.08 + i * 0.17 + (r() - 0.5) * 0.04;
                    const pa = corner(a1 - 0.02, lerp(b0, b1, k), y), pb = corner(a0, lerp(b0, b1, k + (r() - 0.5) * 0.25), y);
                    g.strokeStyle = 'rgba(10,25,80,0.35)';
                    g.lineWidth = Math.max(1.5, u * 0.5);
                    g.beginPath(); g.moveTo(pa.x, pa.y); g.quadraticCurveTo((pa.x + pb.x) / 2, (pa.y + pb.y) / 2 + u * 1.5, pb.x, pb.y); g.stroke();
                    g.strokeStyle = 'rgba(220,235,255,0.25)';
                    g.lineWidth = Math.max(1, u * 0.25);
                    g.beginPath(); g.moveTo(pa.x, pa.y - u * 0.6); g.quadraticCurveTo((pa.x + pb.x) / 2, (pa.y + pb.y) / 2 + u * 0.9, pb.x, pb.y - u * 0.6); g.stroke();
                }
                g.restore();
                g.strokeStyle = 'rgba(225,236,255,0.7)';
                g.lineWidth = Math.max(1.5, u * 0.35);
                g.beginPath();
                g.moveTo(edge[0].x, edge[0].y);
                for (let i = 1; i <= steps; i++) {
                    const m = { x: (edge[i - 1].x + edge[i].x) / 2, y: (edge[i - 1].y + edge[i].y) / 2 - u * 1.2 };
                    g.quadraticCurveTo(m.x, m.y, edge[i].x, edge[i].y);
                }
                g.stroke();
            }

            // A manga left open, face down, and a phone.
            {
                const m = corner(0.25, -0.15, top + 0.01);
                const s = (0.14 * f) / czw;
                g.save(); g.translate(m.x, m.y); g.scale(1, 0.4); g.rotate(0.3);
                g.fillStyle = '#e1e9fb';
                g.beginPath(); g.moveTo(-s, -s * 0.7); g.lineTo(0, -s * 0.5); g.lineTo(s, -s * 0.7); g.lineTo(s, s * 0.7); g.lineTo(0, s * 0.9); g.lineTo(-s, s * 0.7); g.closePath(); g.fill();
                g.fillStyle = '#2c4aa0';
                g.fillRect(-s * 0.8, -s * 0.3, s * 0.5, s * 0.4);
                g.strokeStyle = 'rgba(30,50,120,0.6)';
                g.lineWidth = 2;
                g.beginPath(); g.moveTo(0, -s * 0.5); g.lineTo(0, s * 0.9); g.stroke();
                g.restore();
                const ph = corner(0.6, 0.22, top + 0.01);
                g.save(); g.translate(ph.x, ph.y); g.scale(1, 0.4); g.rotate(-0.4);
                g.fillStyle = '#0d1640';
                g.beginPath(); g.roundRect(-s * 0.3, -s * 0.6, s * 0.6, s * 1.2, s * 0.1); g.fill();
                g.restore();
            }
        }

        return { use, bakeRoom, shelf, guitar, pig, futon };
    }

    window.FutonRoom = { R, makeCamera, quad, paste, things };
})();
