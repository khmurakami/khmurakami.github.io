// A sample manga page drawn with the engine (studio/manga.html?show=page): "Chapter 404 ·
// Wrong Room", five panels on one B4 manuscript page, printed and cut to trim.
//   1  Night. A tatami room in moonlight, a futon lump, Z's.
//   2  ガラッ: the sliding door is thrown open, light cuts across the dark.
//   3  The futon jolts, its tuft of hair on end: focus lines, a shout.
//   4  The clock, in a beta flash: 4:04.
//   5  A deadpan face over the quilt, one arm out, pointing: "404号室は、あっち。"
import { ink, fill, clipTo } from './nib.js?v=0a079f43a9';
import { tone } from './tone.js?v=be42b964cd';
import { focusLines, speedLines, betaFlash, drawFocusLines, drawSpeedLines, drawBetaFlash, hairShine } from './effects.js?v=d70273f9a6';
import { balloon, burst, vertical, fit, drawOutline, drawVertical } from './balloon.js?v=bf5235f146';
import { sheet, layout, box, clipPanel, drawBorder } from './panels.js?v=98a41bc945';

const INK = '#111111', WHITE = '#ffffff';
const SFX = '"Hiragino Kaku Gothic StdN", "Hiragino Kaku Gothic ProN", "Yu Gothic", "Meiryo", sans-serif';

function draw() {
    const page = sheet(800), D = Math.min(devicePixelRatio || 1, 2);
    const W = page.trim.w, H = page.trim.h;
    cv.width = Math.round(W * D); cv.height = Math.round(H * D); cv.style.width = `${W}px`;
    const g = cv.getContext('2d');
    // The printed page: drawn on the whole manuscript, then seen cut at trim.
    g.setTransform(D, 0, 0, D, -page.trim.x * D, -page.trim.y * D);
    g.fillStyle = WHITE; g.fillRect(0, 0, page.bleed.w, page.bleed.h);

    const panels = layout(page, [
        { h: 0.31, cols: [{ w: 1, bleed: 'top right left' }] },
        { h: 0.33, tilt: -26, cols: [{ w: 0.58 }, { w: 0.42 }], lean: [22] },
        { h: 0.36, cols: [{ w: 0.42 }, { w: 0.58, bleed: 'bottom left' }] }
    ]);
    const scenes = [night, door, jolt, clock, punchline];
    panels.forEach((p, i) => {
        g.save(); clipPanel(g, p); const b = box(p.quad);
        g.fillStyle = WHITE; g.fillRect(b.x, b.y, b.w, b.h);
        g.translate(b.x, b.y); scenes[i](g, b.w, b.h, p); g.restore();
    });
    panels.forEach(p => drawBorder(g, p, { width: page.border }));
    // The page number (ノンブル), small, outside the frame.
    g.font = `500 11px ${SFX}`; g.fillStyle = INK; g.textAlign = 'center';
    g.fillText('404', page.frame.x + page.frame.w / 2, page.frame.y + page.frame.h + 30);
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────
const poly = pts => `M ${pts.map(p => `${p[0]} ${p[1]}`).join(' L ')} Z`;
const rule = (g, x0, y0, x1, y1, width = 1.2, color = INK) => ink(g, `M ${x0} ${y0} L ${x1} ${y1}`, { pen: 'maru', width, color, start: 'stop', end: 'stop', hand: 0.15 });
const toneIn = (g, d, rect, c, opts) => { g.save(); clipTo(g, d); tone(g, rect, c, opts); g.restore(); };
function letters(g, text, x, y, size, { angle = 0, fillC = INK, edge = WHITE, edgeW = 6, outline = 0, outlineC = INK } = {}) {
    g.save(); g.translate(x, y); g.rotate(angle); g.font = `900 ${size}px ${SFX}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    if (outline) { g.lineWidth = edgeW + outline * 2; g.strokeStyle = outlineC; g.strokeText(text, 0, 0); }
    g.lineWidth = edgeW; g.strokeStyle = edge; g.strokeText(text, 0, 0);
    g.fillStyle = fillC; g.fillText(text, 0, 0); g.restore();
}
function caption(g, lines, cx, cy, size = 15) {
    const set = vertical(lines, { cx, cy, size });
    g.fillStyle = WHITE; g.fillRect(cx - set.w / 2 - 9, cy - set.h / 2 - 9, set.w + 18, set.h + 18);
    g.strokeStyle = INK; g.lineWidth = 1.4; g.strokeRect(cx - set.w / 2 - 9, cy - set.h / 2 - 9, set.w + 18, set.h + 18);
    drawVertical(g, set, { size, weight: 500 });
}
function speech(g, lines, cx, cy, to, { size = 16, bend = 0.25, seed = 1, weight = 600 } = {}) {
    const set = vertical(lines, { cx, cy, size }), f = fit(set.w, set.h, 5);
    drawOutline(g, balloon({ cx, cy, rx: f.rx, ry: f.ry, tail: to ? { to, width: 15, bend } : null, seed }).points, { width: 1.7 });
    drawVertical(g, set, { size, weight });
}

// The futon: the quilt (掛け布団) heaped over a sleeper on the mattress (敷き布団).
// (ox, oy) is the middle of its base, s its scale.
function futon(g, ox, oy, s, { tuft = 'lying', seed = 1, shade = true } = {}) {
    const P = (x, y) => `${ox + x * s} ${oy + y * s}`;
    const mattress = `M ${P(-170, -6)} L ${P(168, -6)} C ${P(178, -4)} ${P(184, 6)} ${P(180, 16)} L ${P(-178, 16)} C ${P(-184, 8)} ${P(-180, -4)} ${P(-170, -6)} Z`;
    const quilt = `M ${P(-150, 2)} C ${P(-160, -30)} ${P(-140, -70)} ${P(-96, -78)} C ${P(-60, -108)} ${P(10, -112)} ${P(52, -92)} C ${P(100, -96)} ${P(150, -62)} ${P(156, 4)} C ${P(80, 12)} ${P(-60, 12)} ${P(-150, 2)} Z`;
    // A cast shadow under it all, and the mattress's edge in shade.
    fill(g, `M ${P(-182, 14)} C ${P(-120, 30)} ${P(120, 30)} ${P(186, 12)} L ${P(186, 20)} C ${P(110, 36)} ${P(-120, 36)} ${P(-186, 20)} Z`, INK);
    fill(g, mattress, WHITE);
    toneIn(g, `M ${P(-180, 8)} L ${P(182, 8)} L ${P(182, 18)} L ${P(-180, 18)} Z`, { x: ox - 190 * s, y: oy + 4 * s, w: 380 * s, h: 18 * s }, 0.4);
    ink(g, mattress, { width: 2.4, seed });
    // The hair, sticking out at the head end.
    const hx = -150, hy = -36;
    if (tuft === 'lying') {
        fill(g, `M ${P(hx + 6, hy - 12)} C ${P(hx - 14, hy - 18)} ${P(hx - 30, hy - 4)} ${P(hx - 28, hy + 14)} C ${P(hx - 34, hy + 22)} ${P(hx - 30, hy + 30)} ${P(hx - 22, hy + 34)} C ${P(hx - 14, hy + 32)} ${P(hx - 6, hy + 32)} ${P(hx + 4, hy + 30)} Z`, INK);
        fill(g, `M ${P(hx - 24, hy - 6)} C ${P(hx - 34, hy - 22)} ${P(hx - 46, hy - 26)} ${P(hx - 58, hy - 24)} C ${P(hx - 46, hy - 18)} ${P(hx - 38, hy - 10)} ${P(hx - 30, hy + 2)} Z`, INK);
        hairShine(g, [[ox + (hx - 22) * s, oy + (hy - 2) * s], [ox + (hx - 10) * s, oy + (hy - 10) * s]], { length: 7 * s, gap: 2.4, width: 0.9, seed });
    } else {
        // On end: three spikes straight up, shocked.
        fill(g, `M ${P(hx + 6, hy - 12)} C ${P(hx - 14, hy - 18)} ${P(hx - 30, hy - 4)} ${P(hx - 28, hy + 14)} C ${P(hx - 30, hy + 26)} ${P(hx - 18, hy + 34)} ${P(hx + 4, hy + 30)} Z`, INK);
        fill(g, `M ${P(hx - 26, hy - 2)} L ${P(hx - 34, hy - 64)} L ${P(hx - 16, hy - 12)} L ${P(hx - 10, hy - 78)} L ${P(hx - 2, hy - 12)} L ${P(hx + 14, hy - 58)} L ${P(hx + 6, hy - 4)} Z`, INK);
    }
    // The quilt: white, its underside shaded with tone, its folds in the inner weight.
    fill(g, quilt, WHITE);
    if (shade) toneIn(g, quilt, { x: ox - 165 * s, y: oy - 115 * s, w: 330 * s, h: 125 * s }, (x, y) => Math.max(0, Math.min(0.5, ((y - oy) / s + 46) / 70)), { lpi: 50 });
    ink(g, quilt, { width: 3, seed: seed + 1 });
    ink(g, `M ${P(-96, -78)} C ${P(-80, -60)} ${P(-70, -40)} ${P(-72, -18)}`, { width: 1.8, seed: seed + 2 });
    ink(g, `M ${P(52, -92)} C ${P(40, -70)} ${P(44, -46)} ${P(58, -30)}`, { width: 1.8, seed: seed + 3 });
    ink(g, `M ${P(-30, -102)} C ${P(-22, -90)} ${P(-20, -78)} ${P(-24, -66)}`, { width: 1.2, seed: seed + 4 });
    ink(g, `M ${P(100, -70)} C ${P(110, -50)} ${P(112, -30)} ${P(104, -10)}`, { width: 1.2, seed: seed + 5 });
}

// ── 1: night ─────────────────────────────────────────────────────────────────────────────────
function night(g, w, h) {
    const vx = w * 0.5, vy = h * 0.36;
    // The back wall, and in it a shoji window lit by the moon.
    const bw = { x0: w * 0.31, x1: w * 0.69, y0: h * 0.12, y1: h * 0.62 };
    const win = { x0: w * 0.4, x1: w * 0.6, y0: h * 0.2, y1: h * 0.5 };
    // Ceiling, walls and floor in tone: the night is grey, darkest overhead.
    toneIn(g, `M 0 0 L ${w} 0 L ${bw.x1} ${bw.y0} L ${bw.x0} ${bw.y0} Z`, { x: 0, y: 0, w, h }, 0.75);
    toneIn(g, `M 0 0 L ${bw.x0} ${bw.y0} L ${bw.x0} ${bw.y1} L 0 ${h} Z`, { x: 0, y: 0, w, h }, 0.62);
    toneIn(g, `M ${w} 0 L ${bw.x1} ${bw.y0} L ${bw.x1} ${bw.y1} L ${w} ${h} Z`, { x: 0, y: 0, w, h }, 0.62);
    toneIn(g, poly([[bw.x0, bw.y0], [bw.x1, bw.y0], [bw.x1, bw.y1], [bw.x0, bw.y1]]), { x: 0, y: 0, w, h }, 0.5);
    toneIn(g, `M 0 ${h} L ${bw.x0} ${bw.y1} L ${bw.x1} ${bw.y1} L ${w} ${h} Z`, { x: 0, y: 0, w, h }, (x, y) => 0.32 + 0.18 * ((y - bw.y1) / (h - bw.y1)));
    // Moonlight on the tatami: the window's shape thrown forward, light tone.
    const moon = [[win.x0 + 6, bw.y1], [win.x1 - 6, bw.y1], [win.x1 + w * 0.08, h * 0.86], [win.x0 - w * 0.06, h * 0.86]];
    fill(g, poly(moon), WHITE); toneIn(g, poly(moon), { x: 0, y: 0, w, h }, 0.08);
    // The window: white panes, the lattice ruled over them.
    fill(g, poly([[win.x0, win.y0], [win.x1, win.y0], [win.x1, win.y1], [win.x0, win.y1]]), WHITE);
    for (let i = 1; i < 4; i++) rule(g, win.x0 + (win.x1 - win.x0) * i / 4, win.y0, win.x0 + (win.x1 - win.x0) * i / 4, win.y1, 1);
    for (let i = 1; i < 5; i++) rule(g, win.x0, win.y0 + (win.y1 - win.y0) * i / 5, win.x1, win.y0 + (win.y1 - win.y0) * i / 5, 1);
    ink(g, poly([[win.x0, win.y0], [win.x1, win.y0], [win.x1, win.y1], [win.x0, win.y1]]), { pen: 'maru', width: 2.6, hand: 0.15 });
    // The room's edges, ruled toward the vanishing point.
    rule(g, bw.x0, bw.y0, bw.x1, bw.y0, 1.8); rule(g, bw.x0, bw.y1, bw.x1, bw.y1, 1.8);
    rule(g, bw.x0, bw.y0, bw.x0, bw.y1, 1.8); rule(g, bw.x1, bw.y0, bw.x1, bw.y1, 1.8);
    rule(g, bw.x0, bw.y0, 0, -vy * 0.2, 1.8); rule(g, bw.x1, bw.y0, w, -vy * 0.2, 1.8);
    rule(g, bw.x0, bw.y1, -w * 0.1, h * 1.1, 1.8); rule(g, bw.x1, bw.y1, w * 1.1, h * 1.1, 1.8);
    // Tatami: the long seams run to the vanishing point, the cross seams level; the borders (縁) black.
    for (const f of [0.25, 0.5, 0.75]) {
        const bx = bw.x0 + (bw.x1 - bw.x0) * f, ex = vx + (bx - vx) * ((h * 1.1 - vy) / (bw.y1 - vy));
        rule(g, bx, bw.y1, ex, h * 1.1, 1.1);
    }
    for (const y of [h * 0.7, h * 0.86]) {
        const t = (y - vy) / (bw.y1 - vy), xl = vx + (bw.x0 - vx) * t, xr = vx + (bw.x1 - vx) * t;
        fill(g, poly([[xl, y - 1.5], [xr, y - 1.5], [xr, y + 2.5], [xl, y + 2.5]]), INK);
    }
    futon(g, w * 0.53, h * 0.93, 0.95, { seed: 3 });
    // Z's, drawn by hand, drifting up from the sleeper.
    [[0.7, 0.62, 13], [0.75, 0.5, 17], [0.8, 0.36, 22]].forEach(([fx, fy, s], i) => {
        const x = w * fx, y = h * fy;
        ink(g, `M ${x - s / 2} ${y - s / 2} L ${x + s / 2} ${y - s / 2} L ${x - s / 2} ${y + s / 2} L ${x + s / 2} ${y + s / 2}`, { width: 2.6 + i * 0.4, color: WHITE, pen: 'maru', start: 'stop', end: 'stop', hand: 0 });
        ink(g, `M ${x - s / 2} ${y - s / 2} L ${x + s / 2} ${y - s / 2} L ${x - s / 2} ${y + s / 2} L ${x + s / 2} ${y + s / 2}`, { width: 1.4 + i * 0.3, pen: 'gpen', start: 'stop', end: 'taper', seed: i });
    });
    caption(g, ['深夜。'], w - 108, 124, 16);
}

// ── 2: the door ──────────────────────────────────────────────────────────────────────────────
function door(g, w, h) {
    fill(g, `M 0 0 L ${w} 0 L ${w} ${h} L 0 ${h} Z`, INK);
    const op = { x0: w * 0.5, x1: w * 0.74, y0: h * 0.08, y1: h * 0.72 };
    // The light from the hall: the doorway white, and its shaft thrown across the floor at us.
    fill(g, poly([[op.x0, op.y0], [op.x1, op.y0], [op.x1, op.y1], [op.x0, op.y1]]), WHITE);
    fill(g, poly([[op.x0, op.y1], [op.x1, op.y1], [w * 1.05, h * 1.02], [w * 0.2, h * 1.02]]), WHITE);
    toneIn(g, poly([[op.x0, op.y1], [op.x1, op.y1], [w * 1.05, h * 1.02], [w * 0.2, h * 1.02]]), { x: 0, y: 0, w, h }, (x, y) => 0.05 + 0.25 * ((y - op.y1) / (h - op.y1)));
    // The shoji, still sliding: backlit grey panes, its lattice dark, speed lines across it.
    const dr = { x0: w * 0.18, x1: op.x0 + 4, y0: op.y0 - 4, y1: op.y1 + 4 };
    const pane = poly([[dr.x0, dr.y0], [dr.x1, dr.y0], [dr.x1, dr.y1], [dr.x0, dr.y1]]);
    fill(g, pane, WHITE); toneIn(g, pane, { x: 0, y: 0, w, h }, 0.3);
    for (let i = 1; i < 3; i++) rule(g, dr.x0 + (dr.x1 - dr.x0) * i / 3, dr.y0, dr.x0 + (dr.x1 - dr.x0) * i / 3, dr.y1, 2);
    for (let i = 1; i < 6; i++) rule(g, dr.x0, dr.y0 + (dr.y1 - dr.y0) * i / 6, dr.x1, dr.y0 + (dr.y1 - dr.y0) * i / 6, 2);
    ink(g, pane, { pen: 'maru', width: 5, hand: 0.1 });
    g.save(); clipTo(g, pane); drawSpeedLines(g, speedLines({ x: dr.x0, y: dr.y0, w: dr.x1 - dr.x0, h: dr.y1 - dr.y0, angle: 0, spacing: 6, width: 1.2, seed: 2 })); g.restore();
    // Its wake, white on the black, trailing back toward where it came from.
    g.save(); g.beginPath(); g.rect(dr.x1 + 2, dr.y0, w * 0.2, dr.y1 - dr.y0); g.rect(0, dr.y0, dr.x0 - 2, dr.y1 - dr.y0); g.clip();
    drawSpeedLines(g, speedLines({ x: 0, y: dr.y0, w, h: dr.y1 - dr.y0, angle: 0, spacing: 5, width: 1.3, seed: 5 }), { color: WHITE });
    g.restore();
    letters(g, 'ガラッ', w * 0.3, h * 0.2, 64, { angle: -0.14, fillC: WHITE, edge: INK, edgeW: 10, outline: 2.5, outlineC: WHITE });
}

// ── 3: the jolt ──────────────────────────────────────────────────────────────────────────────
function jolt(g, w, h) {
    const cx = w * 0.5, cy = h * 0.6;
    drawFocusLines(g, focusLines({ cx, cy, rx: w * 0.42, ry: h * 0.3, reach: 600, count: 220, width: 1.7, seed: 6 }));
    futon(g, cx + 14, cy + 40, 0.62, { tuft: 'up', seed: 7 });
    letters(g, 'ビクッ', w * 0.24, h * 0.16, 30, { angle: 0.12, edgeW: 7 });
    const set = vertical(['！？'], { cx: w * 0.74, cy: h * 0.2, size: 30 }), f = fit(set.w, set.h, 2);
    drawOutline(g, burst({ cx: w * 0.74, cy: h * 0.2, rx: f.rx * 1.15, ry: f.ry, spikes: 13, depth: 0.45, seed: 3 }).points, { width: 1.8 });
    drawVertical(g, set, { size: 30, weight: 900, face: SFX });
}

// ── 4: the clock ─────────────────────────────────────────────────────────────────────────────
function clock(g, w, h) {
    const cx = w * 0.5, cy = h * 0.5;
    drawBetaFlash(g, betaFlash({ cx, cy, r: 92, R: 165, reach: 500, count: 200, aspect: 1.1, seed: 13 }), { cx, cy, R: 165, aspect: 1.1, rect: { x: 0, y: 0, w, h } });
    // A bedside alarm clock, square on, its display black, the digits white.
    const bw = 150, bh = 92, x0 = cx - bw / 2, y0 = cy - bh / 2, r = 16;
    const body = `M ${x0 + r} ${y0} L ${x0 + bw - r} ${y0} C ${x0 + bw - 4} ${y0} ${x0 + bw} ${y0 + 4} ${x0 + bw} ${y0 + r} L ${x0 + bw} ${y0 + bh - r} C ${x0 + bw} ${y0 + bh - 4} ${x0 + bw - 4} ${y0 + bh} ${x0 + bw - r} ${y0 + bh} L ${x0 + r} ${y0 + bh} C ${x0 + 4} ${y0 + bh} ${x0} ${y0 + bh - 4} ${x0} ${y0 + bh - r} L ${x0} ${y0 + r} C ${x0} ${y0 + 4} ${x0 + 4} ${y0} ${x0 + r} ${y0} Z`;
    // Its feet and the snooze bar on top.
    fill(g, poly([[x0 + 20, y0 + bh - 2], [x0 + 34, y0 + bh - 2], [x0 + 32, y0 + bh + 9], [x0 + 22, y0 + bh + 9]]), INK);
    fill(g, poly([[x0 + bw - 34, y0 + bh - 2], [x0 + bw - 20, y0 + bh - 2], [x0 + bw - 22, y0 + bh + 9], [x0 + bw - 32, y0 + bh + 9]]), INK);
    const bar = `M ${x0 + 40} ${y0 + 2} L ${x0 + 44} ${y0 - 9} L ${x0 + bw - 44} ${y0 - 9} L ${x0 + bw - 40} ${y0 + 2} Z`;
    fill(g, bar, WHITE); ink(g, bar, { pen: 'maru', width: 2, hand: 0.2 });
    fill(g, body, WHITE);
    toneIn(g, body, { x: x0, y: y0, w: bw, h: bh }, (x, y) => Math.max(0, (y - y0 - bh * 0.55) / bh) * 0.9, { lpi: 50 });
    ink(g, body, { width: 3.2, seed: 4, hand: 0.3 });
    const dx0 = x0 + 16, dy0 = y0 + 16, dw = bw - 32, dh = bh - 36;
    fill(g, poly([[dx0, dy0], [dx0 + dw, dy0], [dx0 + dw, dy0 + dh], [dx0, dy0 + dh]]), INK);
    // Seven-segment digits, white.
    const seg = { a: [[0, 0], [1, 0]], b: [[1, 0], [1, 1]], c: [[1, 1], [1, 2]], d: [[0, 2], [1, 2]], e: [[0, 1], [0, 2]], f: [[0, 0], [0, 1]], g: [[0, 1], [1, 1]] };
    const digit = (ch, x, y, s) => {
        const on = { 4: 'bcfg', 0: 'abcdef' }[ch];
        for (const k of on) { const [[ax, ay], [bx, by]] = seg[k]; ink(g, `M ${x + ax * s + (ax === bx ? 0 : 3)} ${y + ay * s + (ay === by ? 0 : 3)} L ${x + bx * s - (ax === bx ? 0 : 3)} ${y + by * s - (ay === by ? 0 : 3)}`, { pen: 'maru', width: 4.2, color: WHITE, start: 'stop', end: 'stop', hand: 0 }); }
    };
    const s = 18, top = dy0 + dh / 2 - s;
    digit('4', dx0 + 12, top, s); digit('0', dx0 + 46, top, s); digit('4', dx0 + 76, top, s);
    fill(g, `M ${dx0 + 39} ${top + 10} a 2.4 2.4 0 1 0 0.01 0 Z`, WHITE); fill(g, `M ${dx0 + 39} ${top + 25} a 2.4 2.4 0 1 0 0.01 0 Z`, WHITE);
    // The glint on its case.
    ink(g, `M ${x0 + 8} ${y0 + 26} C ${x0 + 8} ${y0 + 16} ${x0 + 12} ${y0 + 10} ${x0 + 20} ${y0 + 8}`, { width: 2, seed: 9 });
    letters(g, 'ピピピピ', cx, cy + 112, 22, { angle: -0.05, fillC: WHITE, edge: INK, edgeW: 6 });
}

// ── 5: the punchline ─────────────────────────────────────────────────────────────────────────
function punchline(g, w, h) {
    const ox = w - 230, oy = h * 0.48; // the head's middle
    // A light tone behind, graded down: the room still dim.
    tone(g, { x: 0, y: 0, w, h }, (x, y) => 0.14 + 0.16 * (y / h), { lpi: 50 });
    const P = (x, y) => `${ox + x} ${oy + y}`;
    // The face: only the top of it, over the quilt's edge.
    const face = `M ${P(-56, -10)} C ${P(-58, 30)} ${P(-48, 58)} ${P(-40, 70)} L ${P(40, 70)} C ${P(48, 58)} ${P(58, 30)} ${P(56, -10)} Z`;
    fill(g, face, WHITE); ink(g, `M ${P(-56, -10)} C ${P(-58, 30)} ${P(-48, 58)} ${P(-40, 70)}`, { width: 2.6, seed: 2 }); ink(g, `M ${P(56, -10)} C ${P(58, 30)} ${P(48, 58)} ${P(40, 70)}`, { width: 2.6, seed: 3 });
    // Hair: a black mass with bangs, and its ring of light.
    const hair = `M ${P(-64, 22)} C ${P(-76, -40)} ${P(-30, -78)} ${P(4, -78)} C ${P(50, -78)} ${P(80, -40)} ${P(66, 22)} C ${P(60, 8)} ${P(56, 2)} ${P(50, 2)} L ${P(44, 16)} C ${P(38, 0)} ${P(28, -6)} ${P(18, -4)} L ${P(12, 12)} C ${P(4, -4)} ${P(-8, -6)} ${P(-18, -2)} L ${P(-24, 12)} C ${P(-32, -2)} ${P(-44, -4)} ${P(-52, 2)} L ${P(-58, 20)} Z`;
    fill(g, hair, INK);
    fill(g, `M ${P(-2, -76)} C ${P(-6, -100)} ${P(-18, -112)} ${P(-32, -116)} C ${P(-10, -116)} ${P(6, -104)} ${P(8, -76)} Z`, INK);
    hairShine(g, [[ox - 46, oy - 38], [ox - 10, oy - 56], [ox + 30, oy - 50], [ox + 56, oy - 28]], { length: 16, gap: 3.4, width: 1.4, seed: 5 });
    ink(g, hair, { width: 2.4, seed: 6 });
    // Eyes: half-lidded, deadpan. A heavy upper lid, the iris under it, a white catchlight.
    for (const [ex, sd] of [[-26, 1], [26, 2]]) {
        fill(g, `M ${P(ex - 14, 30)} C ${P(ex - 14, 44)} ${P(ex + 14, 44)} ${P(ex + 14, 30)} Z`, INK);
        fill(g, `M ${P(ex + 4, 34)} a 2.6 2.6 0 1 0 0.01 0 Z`, WHITE);
        ink(g, `M ${P(ex - 18, 31)} C ${P(ex - 8, 26)} ${P(ex + 8, 26)} ${P(ex + 19, 30)}`, { width: 4.2, start: 'stop', end: 'taper', seed: sd });
        ink(g, `M ${P(ex - 10, 47)} L ${P(ex + 8, 47)}`, { width: 1.1, pen: 'maru', seed: sd + 5 });
    }
    // A sweat drop.
    const drop = `M ${P(72, -14)} C ${P(64, 4)} ${P(62, 14)} ${P(72, 18)} C ${P(82, 14)} ${P(80, 4)} ${P(72, -14)} Z`;
    fill(g, drop, WHITE); ink(g, drop, { pen: 'maru', width: 1.6 });
    // The quilt pulled up to the nose, its edge a soft heavy fold.
    const qy = oy + 58;
    const quilt = `M -20 ${qy + 6} C ${w * 0.3} ${qy - 10} ${w * 0.6} ${qy + 8} ${ox - 60} ${qy - 2} C ${ox} ${qy - 8} ${ox + 80} ${qy + 4} ${w + 20} ${qy - 4} L ${w + 20} ${h + 20} L -20 ${h + 20} Z`;
    fill(g, quilt, WHITE);
    toneIn(g, quilt, { x: 0, y: qy - 20, w, h: h - qy + 20 }, (x, y) => Math.min(0.45, Math.max(0, (y - qy - 30) / 260)), { lpi: 50 });
    ink(g, `M -20 ${qy + 6} C ${w * 0.3} ${qy - 10} ${w * 0.6} ${qy + 8} ${ox - 60} ${qy - 2} C ${ox} ${qy - 8} ${ox + 80} ${qy + 4} ${w + 20} ${qy - 4}`, { width: 3.4, seed: 8 });
    ink(g, `M ${ox - 120} ${qy + 30} C ${ox - 100} ${qy + 60} ${ox - 104} ${qy + 100} ${ox - 120} ${qy + 140}`, { width: 1.8, seed: 9 });
    ink(g, `M ${ox + 60} ${qy + 24} C ${ox + 80} ${qy + 50} ${ox + 84} ${qy + 90} ${ox + 74} ${qy + 130}`, { width: 1.6, seed: 10 });
    // One arm out from under the quilt, pointing off the page: that way.
    const ax = ox - 70, ay = qy - 2;
    const sleeve = `M ${ax} ${ay + 4} C ${ax - 40} ${ay - 14} ${ax - 80} ${ay - 24} ${ax - 118} ${ay - 26} L ${ax - 120} ${ay + 4} C ${ax - 80} ${ay + 6} ${ax - 40} ${ay + 16} ${ax} ${ay + 30} Z`;
    fill(g, sleeve, WHITE); toneIn(g, sleeve, { x: ax - 130, y: ay - 30, w: 140, h: 64 }, 0.2, { lpi: 50 });
    ink(g, `M ${ax} ${ay + 4} C ${ax - 40} ${ay - 14} ${ax - 80} ${ay - 24} ${ax - 118} ${ay - 26}`, { width: 2.6, seed: 11 });
    ink(g, `M ${ax - 120} ${ay + 4} C ${ax - 80} ${ay + 6} ${ax - 40} ${ay + 16} ${ax} ${ay + 30}`, { width: 2.6, seed: 12 });
    // The hand: a loose fist, the forefinger out.
    const hx = ax - 118, hy = ay - 12;
    const hand = `M ${hx} ${hy - 14} C ${hx - 10} ${hy - 18} ${hx - 22} ${hy - 18} ${hx - 28} ${hy - 13} L ${hx - 62} ${hy - 14} C ${hx - 70} ${hy - 14} ${hx - 70} ${hy - 4} ${hx - 62} ${hy - 4} L ${hx - 30} ${hy - 3} C ${hx - 34} ${hy + 2} ${hx - 34} ${hy + 10} ${hx - 28} ${hy + 14} C ${hx - 20} ${hy + 20} ${hx - 8} ${hy + 20} ${hx} ${hy + 16} Z`;
    fill(g, hand, WHITE); ink(g, hand, { width: 2.4, seed: 13 });
    ink(g, `M ${hx - 28} ${hy + 4} C ${hx - 22} ${hy + 2} ${hx - 14} ${hy + 3} ${hx - 8} ${hy + 6}`, { width: 1.2, seed: 14 });
    ink(g, `M ${hx - 26} ${hy + 11} C ${hx - 20} ${hy + 9} ${hx - 14} ${hy + 10} ${hx - 8} ${hy + 13}`, { width: 1.2, seed: 15 });
    ink(g, `M ${hx - 28} ${hy - 6} C ${hx - 22} ${hy - 8} ${hx - 16} ${hy - 10} ${hx - 12} ${hy - 15}`, { width: 1.1, seed: 16 });
    // The line, flat.
    speech(g, ['４０４号室は、', 'あっち。'], w * 0.36, h * 0.22, [ox - 70, oy - 40], { size: 17, bend: -0.2, seed: 4 });
}

const show = new URLSearchParams(location.search).get('show');
const cv = document.getElementById('page');
if (show && show !== 'page') cv.hidden = true;
else draw();
