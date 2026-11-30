// The manga engine's specimen sheet (studio/manga.html): each pen at each weight, the same
// curves in each pen, closed shapes, and the screentones from light to dark, so the engine can
// be judged by eye before anything is drawn with it.
import { ink, fill, clipTo } from './nib.js?v=871c47ecfd';
import { tone } from './tone.js?v=be42b964cd';

const cv = document.getElementById('sheet'), g = cv.getContext('2d');
const show = new URLSearchParams(location.search).get('show');
if (show && show !== 'sheet') cv.hidden = true;
const W = 900, H = 1180, D = Math.min(devicePixelRatio || 1, 2);
cv.width = W * D; cv.height = H * D; cv.style.width = `${W}px`;
g.setTransform(D, 0, 0, D, 0, 0);
const INK = '#111111', PAPER = '#f7f5ef', NOTE = '#6a665e', BLUE = 'rgba(96, 156, 220, 0.5)';
const JP = '"Hiragino Kaku Gothic ProN", "Yu Gothic", "Meiryo", ui-sans-serif, sans-serif';

g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
// Manuscript paper: the blue frame.
g.strokeStyle = BLUE; g.lineWidth = 1; g.strokeRect(30, 30, W - 60, H - 60);
const label = (text, x, y, size = 13, color = NOTE, weight = 600) => { g.font = `${weight} ${size}px ${JP}`; g.fillStyle = color; g.fillText(text, x, y); };
const head = (n, text, y) => { label(n, 60, y, 13, '#b5b0a5', 800); label(text, 92, y, 15, INK, 800); g.strokeStyle = 'rgba(17,17,17,0.15)'; g.beginPath(); g.moveTo(60, y + 10); g.lineTo(W - 60, y + 10); g.stroke(); };

label('マンガ · engine specimen', 60, 82, 28, INK, 900);
label('js/manga · paths, pens, screentone · drawn here, nothing else', 62, 106);

// ── 01 Pens at each weight: a long stroke, as the hand pulls it ──
head('01', 'Pens · the same stroke at four weights', 150);
['gpen', 'maru', 'brush'].forEach((pen, row) => {
    const y = 190 + row * 70;
    label(pen === 'gpen' ? 'G-pen' : pen === 'maru' ? 'maru pen' : 'brush pen', 60, y + 4, 13, INK);
    [1.4, 2.4, 3.6, 6].forEach((w, i) => {
        const x = 160 + i * 175;
        ink(g, `M ${x} ${y + 14} C ${x + 40} ${y - 18} ${x + 100} ${y + 30} ${x + 150} ${y - 6}`, { pen, width: pen === 'brush' ? w * 1.8 : w, seed: row * 4 + i });
        if (row === 0) label(`${w}`, x, y - 22, 11);
    });
});

// ── 02 Curves: hatching, a spiral, a hair clump, the same in each pen ──
head('02', 'Curves · hatching, a spiral, hair, in the G-pen', 420);
for (let i = 0; i < 9; i++) ink(g, `M ${70 + i * 12} 520 C ${76 + i * 12} 496 ${84 + i * 12} 476 ${94 + i * 12} 458`, { width: 1.6, seed: i });
label('hatching', 70, 548, 11);
// A spiral, in one pull.
{
    let d = 'M 330 496'; for (let a = 0.05; a < Math.PI * 5; a += 0.08) { const r = 3 + a * 2.6; d += ` L ${330 + Math.cos(a) * r} ${496 + Math.sin(a) * r}`; }
    ink(g, d, { width: 2.6, seed: 3 }); label('one pull', 296, 548, 11);
}
// A clump of hair: the mass in brush black, its edge in G-pen, fine strands back out in white.
{
    const clump = 'M 520 446 C 560 440 600 460 612 500 C 600 488 590 484 584 486 C 590 500 590 512 584 526 C 576 504 562 494 548 492 C 552 506 550 518 542 530 C 534 506 520 490 500 482 C 498 466 504 452 520 446 Z';
    fill(g, clump, INK);
    ink(g, 'M 520 452 C 556 448 586 466 596 490', { width: 1.2, color: PAPER, seed: 5 });
    ink(g, 'M 512 466 C 534 470 548 484 552 500', { width: 1, color: PAPER, seed: 6 });
    label('hair clump', 520, 548, 11);
}
// The same S in each pen, side by side.
['gpen', 'maru', 'brush'].forEach((pen, i) => ink(g, `M ${700 + i * 50} 530 C ${690 + i * 50} 490 ${740 + i * 50} 480 ${730 + i * 50} 450`, { pen, width: pen === 'brush' ? 7 : 3, seed: 9 + i }));
label('G · maru · brush', 690, 548, 11);

// ── 03 Closed shapes: an even ring all round, filled, toned inside ──
head('03', 'Shapes · contour, fill, tone inside', 600);
{
    const circle = (cx, cy, r) => { const k = 0.5523 * r; return `M ${cx + r} ${cy} C ${cx + r} ${cy + k} ${cx + k} ${cy + r} ${cx} ${cy + r} C ${cx - k} ${cy + r} ${cx - r} ${cy + k} ${cx - r} ${cy} C ${cx - r} ${cy - k} ${cx - k} ${cy - r} ${cx} ${cy - r} C ${cx + k} ${cy - r} ${cx + r} ${cy - k} ${cx + r} ${cy} Z`; };
    ink(g, circle(130, 700, 54), { width: 3 }); label('contour', 100, 784, 11);
    fill(g, circle(290, 700, 54), INK); label('spot black', 254, 784, 11);
    // A ball: contour, its shadow side toned, a white highlight left untouched.
    g.save(); clipTo(g, circle(450, 700, 54));
    tone(g, { x: 390, y: 640, w: 130, h: 130 }, (x, y) => Math.max(0, Math.min(0.55, (Math.hypot(x - 430, y - 680) - 22) / 90)), { lpi: 50 });
    g.restore(); ink(g, circle(450, 700, 54), { width: 3, seed: 2 }); label('toned ball', 416, 784, 11);
    // A cast shadow: tone under a box.
    g.save(); clipTo(g, 'M 600 738 L 760 738 L 800 760 L 640 760 Z'); tone(g, { x: 600, y: 730, w: 210, h: 40 }, 0.45, { lpi: 50 }); g.restore();
    fill(g, 'M 620 650 L 740 650 L 740 740 L 620 740 Z', PAPER);
    ink(g, 'M 620 650 L 740 650 L 740 740 L 620 740 Z', { width: 2.6, pen: 'maru' });
    label('cast shadow', 640, 784, 11);
}

// ── 04 Screentone, flat, from light to dark, and as a gradation ──
head('04', 'Screentone · 42-line sheet, 45°', 830);
[0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8].forEach((c, i) => {
    const x = 60 + i * 98;
    tone(g, { x, y: 860, w: 86, h: 86 }, c);
    g.strokeStyle = INK; g.lineWidth = 1; g.strokeRect(x + 0.5, 860.5, 86, 86);
    label(`${Math.round(c * 100)}%`, x, 966, 11);
});
tone(g, { x: 60, y: 990, w: 780, h: 70 }, (x) => (x - 60) / 780 * 0.9);
g.strokeStyle = INK; g.lineWidth = 1; g.strokeRect(60.5, 990.5, 780, 70);
label('gradation 0 → 90%: black dots grow, meet past half, become white dots in black', 60, 1082, 11);
label('60-line, finer', 60, 1112, 11);
tone(g, { x: 170, y: 1098, w: 300, h: 26 }, 0.3, { lpi: 60 });
label('30-line, coarser', 500, 1112, 11);
tone(g, { x: 620, y: 1098, w: 220, h: 26 }, 0.3, { lpi: 30 });
