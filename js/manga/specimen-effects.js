// The manga engine's second specimen sheet (studio/manga.html?show=effects): effect lines,
// hatching, balloons and lettering, white on black, and a page's panel guides, each on its own
// so it can be judged by eye before it's used on a page.
import { ink, fill, clipTo } from './nib.js?v=871c47ecfd';
import { tone } from './tone.js?v=be42b964cd';
import { focusLines, speedLines, betaFlash, hatchLines, drawFocusLines, drawSpeedLines, drawBetaFlash, drawHatch, hairShine, sparkle } from './effects.js?v=949bb71d13';
import { balloon, burst, cloud, vertical, fit, drawOutline, drawCloud, drawVertical } from './balloon.js?v=2fb0cab13b';
import { sheet, layout, drawBorder } from './panels.js?v=98a41bc945';

const show = new URLSearchParams(location.search).get('show');
const cv = document.getElementById('effects');
if (show && show !== 'effects') cv.hidden = true;
else draw();

function draw() {
    const g = cv.getContext('2d'), W = 900, H = 1180, D = Math.min(devicePixelRatio || 1, 2);
    cv.width = W * D; cv.height = H * D; cv.style.width = `${W}px`;
    g.setTransform(D, 0, 0, D, 0, 0);
    const INK = '#111111', PAPER = '#f7f5ef', NOTE = '#6a665e', BLUE = 'rgba(96, 156, 220, 0.5)';
    const JP = '"Hiragino Kaku Gothic ProN", "Yu Gothic", "Meiryo", ui-sans-serif, sans-serif';
    g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
    g.strokeStyle = BLUE; g.lineWidth = 1; g.strokeRect(30, 30, W - 60, H - 60);
    const label = (text, x, y, size = 13, color = NOTE, weight = 600) => { g.font = `${weight} ${size}px ${JP}`; g.fillStyle = color; g.fillText(text, x, y); };
    const head = (n, text, y) => { label(n, 60, y, 13, '#b5b0a5', 800); label(text, 92, y, 15, INK, 800); g.strokeStyle = 'rgba(17,17,17,0.15)'; g.beginPath(); g.moveTo(60, y + 10); g.lineTo(W - 60, y + 10); g.stroke(); };
    const frame = r => drawBorder(g, { quad: [[r.x + r.w, r.y], [r.x, r.y], [r.x, r.y + r.h], [r.x + r.w, r.y + r.h]], bleed: [] }, { width: 2.4 });
    const inPanel = (r, fn) => { g.save(); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip(); fill(g, `M ${r.x} ${r.y} h ${r.w} v ${r.h} h ${-r.w} Z`, '#ffffff'); fn(); g.restore(); frame(r); };

    label('マンガ · effects specimen', 60, 82, 28, INK, 900);
    label('js/manga · effect lines, hatching, balloons, white on black, panels', 62, 106);

    // ── 05 Effect lines ──
    head('05', 'Effect lines · 集中線 focus, 流線 speed, ベタフラ beta flash', 150);
    const A = { x: 60, y: 172, w: 250, h: 200 }, B = { x: 325, y: 172, w: 250, h: 200 }, C = { x: 590, y: 172, w: 250, h: 200 };
    inPanel(A, () => drawFocusLines(g, focusLines({ cx: A.x + A.w * 0.5, cy: A.y + A.h * 0.52, rx: 52, ry: 40, reach: 260, count: 230, width: 1.5, seed: 4 })));
    inPanel(B, () => {
        drawSpeedLines(g, speedLines({ ...B, angle: -8, spacing: 4.2, width: 1.3, clear: 0, seed: 7 }));
        // The thing in motion, so the lines have something to carry: a ball, white, its contour firm.
        const ball = `M ${B.x + 170} ${B.y + 100} a 26 26 0 1 0 0.01 0 Z`;
        g.save(); g.beginPath(); g.arc(B.x + 144, B.y + 100, 30, 0, Math.PI * 2); g.fillStyle = '#ffffff'; g.fill(); g.restore();
        ink(g, `M ${B.x + 174} ${B.y + 100} C ${B.x + 174} ${B.y + 117} ${B.x + 161} ${B.y + 130} ${B.x + 144} ${B.y + 130} C ${B.x + 127} ${B.y + 130} ${B.x + 114} ${B.y + 117} ${B.x + 114} ${B.y + 100} C ${B.x + 114} ${B.y + 83} ${B.x + 127} ${B.y + 70} ${B.x + 144} ${B.y + 70} C ${B.x + 161} ${B.y + 70} ${B.x + 174} ${B.y + 83} ${B.x + 174} ${B.y + 100} Z`, { width: 3, seed: 3 });
        void ball;
    });
    inPanel(C, () => {
        const cx = C.x + C.w / 2, cy = C.y + C.h / 2;
        drawBetaFlash(g, betaFlash({ cx, cy, r: 34, R: 118, reach: 300, count: 170, aspect: 0.8, seed: 11 }), { cx, cy, R: 118, aspect: 0.8, rect: C });
    });
    label('focus lines: bundled, a ragged middle', 60, 392, 11);
    label('speed lines: fast, tapered both ends', 325, 392, 11);
    label('beta flash: spikes merging into black', 590, 392, 11);

    // ── 06 Hatching ──
    head('06', 'Hatching · one layer per step darker, each turned 50°', 440);
    [0.3, 0.5, 0.7, 0.92].forEach((v, i) => {
        const r = { x: 60 + i * 118, y: 466, w: 104, h: 104 };
        inPanel(r, () => drawHatch(g, hatchLines(r, v, { layers: 4, spacing: 3.6, width: 1, angle: 62, turn: 50, pull: 34, seed: 20 + i })));
        label(['1 layer', '2 layers', '3 layers', '4 layers'][i], r.x, 590, 11);
    });
    // A ball lit from the upper left: the hatching follows the dark round to the far side.
    {
        const cx = 610, cy = 518, R = 54, circle = `M ${cx + R} ${cy} C ${cx + R} ${cy + R * 0.5523} ${cx + R * 0.5523} ${cy + R} ${cx} ${cy + R} C ${cx - R * 0.5523} ${cy + R} ${cx - R} ${cy + R * 0.5523} ${cx - R} ${cy} C ${cx - R} ${cy - R * 0.5523} ${cx - R * 0.5523} ${cy - R} ${cx} ${cy - R} C ${cx + R * 0.5523} ${cy - R} ${cx + R} ${cy - R * 0.5523} ${cx + R} ${cy} Z`;
        const lit = (x, y) => { const nx = (x - cx) / R, ny = (y - cy) / R, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)); return Math.max(0, Math.min(1, 1 - (( -0.55 * nx - 0.6 * ny + 0.58 * nz) * 0.9 + 0.35))); };
        g.save(); clipTo(g, circle); drawHatch(g, hatchLines({ x: cx - R, y: cy - R, w: 2 * R, h: 2 * R }, lit, { layers: 3, spacing: 3.4, width: 1, angle: 55, turn: 48, pull: 30, seed: 5 })); g.restore();
        // Its cast shadow on the ground, solid black, and the contour over all.
        fill(g, `M ${cx - 30} ${cy + R + 6} C ${cx + 10} ${cy + R + 16} ${cx + 90} ${cy + R + 14} ${cx + 110} ${cy + R + 2} C ${cx + 80} ${cy + R - 6} ${cx + 20} ${cy + R - 4} ${cx - 30} ${cy + R + 6} Z`, INK);
        ink(g, circle, { width: 3.2, seed: 8 });
        label('a lit ball, hatched', 560, 600, 11);
    }

    // ── 07 Balloons and lettering ──
    head('07', 'Balloons · speech, shout, thought, whisper, caption · アンチック lettering', 640);
    {
        const size = 15;
        // Speech: a freehand ellipse, its tail curving down and away to the speaker.
        let set = vertical(['どこ', 'ここ？'], { cx: 130, cy: 740, size });
        let f = fit(set.w, set.h, 6);
        drawOutline(g, balloon({ cx: 130, cy: 740, rx: f.rx, ry: f.ry, tail: { to: [70, 838], width: 16, bend: -0.25 }, seed: 2 }).points, { width: 1.8 });
        drawVertical(g, set, { size });
        // Shout: spikes, the lettering heavier.
        set = vertical(['開けろ！'], { cx: 300, cy: 745, size: size + 3 });
        f = fit(set.w, set.h, 4);
        drawOutline(g, burst({ cx: 300, cy: 745, rx: f.rx * 1.1, ry: f.ry * 0.95, spikes: 15, depth: 0.42, seed: 4 }).points, { width: 1.8, join: 'miter' });
        drawVertical(g, set, { size: size + 3, weight: 800, face: '"Hiragino Kaku Gothic StdN", "Yu Gothic", "Meiryo", sans-serif' });
        // Thought: puffs and bubbles.
        set = vertical(['ねむい', 'なあ'], { cx: 470, cy: 735, size });
        f = fit(set.w, set.h, 4);
        drawCloud(g, cloud({ cx: 470, cy: 735, rx: f.rx * 1.05, ry: f.ry, puffs: 10, to: [520, 840], seed: 6 }), { width: 1.6 });
        drawVertical(g, set, { size });
        // Whisper: the same balloon, its line broken.
        set = vertical(['…だれ？'], { cx: 630, cy: 740, size: size - 2 });
        f = fit(set.w, set.h, 6);
        drawOutline(g, balloon({ cx: 630, cy: 740, rx: f.rx, ry: f.ry, tail: { to: [668, 834], width: 12, bend: 0.2 }, seed: 9 }).points, { width: 1.3, dash: [5, 4] });
        drawVertical(g, set, { size: size - 2, weight: 500 });
        // Caption: narration in a ruled box, no tail.
        set = vertical(['その夜、', '家の奥で──'], { cx: 780, cy: 740, size: size - 1 });
        const bx = { x: 780 - set.w / 2 - 10, y: 740 - set.h / 2 - 10, w: set.w + 20, h: set.h + 20 };
        g.fillStyle = '#ffffff'; g.fillRect(bx.x, bx.y, bx.w, bx.h); g.strokeStyle = INK; g.lineWidth = 1.6; g.strokeRect(bx.x, bx.y, bx.w, bx.h);
        drawVertical(g, set, { size: size - 1, weight: 500 });
        [['speech', 80], ['shout', 270], ['thought', 440], ['whisper', 600], ['caption', 750]].forEach(([t, x]) => label(t, x, 870, 11));
    }

    // ── 08 White on black, 09 panels ──
    head('08', 'White on black · ホワイト   09 Panels · コマ割り guides', 912);
    {
        // A mass of black hair, its ring of light laid in white strokes across the shine.
        const hair = 'M 70 1100 C 66 1010 110 952 190 948 C 270 944 318 1000 318 1080 C 300 1060 292 1056 284 1060 C 286 1076 282 1090 274 1104 C 262 1080 246 1072 232 1074 C 230 1090 224 1100 212 1110 C 200 1084 180 1074 160 1076 C 156 1092 146 1102 130 1108 C 124 1088 108 1078 92 1080 C 88 1092 80 1100 70 1100 Z';
        fill(g, hair, INK);
        hairShine(g, [[96, 1018], [140, 988], [196, 978], [250, 990], [292, 1022]], { length: 22, gap: 3.6, width: 1.5, tilt: 10, seed: 3 });
        ink(g, 'M 104 1060 C 120 1020 150 1000 176 994', { width: 1.1, color: PAPER, seed: 4, speed: 0.8 });
        ink(g, 'M 270 1062 C 262 1030 246 1012 226 1002', { width: 1, color: PAPER, seed: 5, speed: 0.8 });
        ink(g, hair, { width: 2.6, seed: 2 });
        label('hair: the ring of light', 100, 1140, 11);
        // Black ground: a sparkle, and lettering kept legible by its white fringe over tone.
        const r = { x: 350, y: 940, w: 210, h: 170 };
        inPanel(r, () => {
            tone(g, r, (x, y) => 0.25 + 0.55 * ((y - r.y) / r.h), { lpi: 50 });
            fill(g, `M ${r.x} ${r.y + 120} C ${r.x + 60} ${r.y + 100} ${r.x + 140} ${r.y + 130} ${r.x + r.w} ${r.y + 108} L ${r.x + r.w} ${r.y + r.h} L ${r.x} ${r.y + r.h} Z`, INK);
            sparkle(g, r.x + 160, r.y + 40, 22, { width: 1.8, seed: 2 }); sparkle(g, r.x + 120, r.y + 70, 10, { width: 1.2, seed: 3 }); sparkle(g, r.x + 186, r.y + 86, 7, { width: 1, seed: 4 });
            const set = vertical(['シン…'], { cx: r.x + 50, cy: r.y + 76, size: 26 });
            drawVertical(g, set, { size: 26, weight: 900, halo: 6, paper: '#ffffff', face: '"Hiragino Kaku Gothic StdN", "Yu Gothic", "Meiryo", sans-serif' });
        });
        label('sparkle; white fringe over tone', 350, 1140, 11);
        // A page's guides: bleed (red), trim (black), inner frame (blue), and a slanted layout in them.
        const p = sheet(150), ox = 684, oy = 928;
        g.save(); g.translate(ox, oy);
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, p.bleed.w, p.bleed.h);
        const panels = layout(p, [{ h: 0.3, cols: [{ w: 1, bleed: 'top right left' }] }, { h: 0.38, tilt: -10, cols: [{ w: 0.55 }, { w: 0.45 }], lean: [10] }, { h: 0.32, cols: [{ w: 0.4 }, { w: 0.6, bleed: 'bottom left' }] }]);
        panels.forEach(q => drawBorder(g, q, { width: 1.1 }));
        g.lineWidth = 0.8;
        g.strokeStyle = 'rgba(220, 60, 60, 0.8)'; g.strokeRect(p.bleed.x + 0.5, p.bleed.y + 0.5, p.bleed.w - 1, p.bleed.h - 1);
        g.strokeStyle = INK; g.strokeRect(p.trim.x, p.trim.y, p.trim.w, p.trim.h);
        g.strokeStyle = BLUE; g.strokeRect(p.frame.x, p.frame.y, p.frame.w, p.frame.h);
        g.restore();
        label('B4 manuscript', 580, 1000, 11); label('bleed (red)', 580, 1018, 11); label('trim (black)', 580, 1034, 11); label('frame (blue)', 580, 1050, 11); label('gutters 2.5', 580, 1074, 11); label('and 6 mm', 580, 1090, 11);
    }
}
