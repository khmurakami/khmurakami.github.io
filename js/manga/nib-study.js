// A study of Nib's strokes (studio/manga.html?show=nib): black hair laid in with gloss, a lock
// of hair in line with its ink pools, a ball lit from the upper left, a fold with sharp corners.
import { ink, fill, gloss, pools, WEIGHT } from './nib.js?v=0a079f43a9';

const INK = '#111111', WHITE = '#ffffff', NOTE = '#8a857b';
const LIGHT = [-1, -1.2];   // the light comes from the upper left

function draw(cv) {
    const W = 900, H = 560, D = Math.min(devicePixelRatio || 1, 2);
    cv.width = W * D; cv.height = H * D; cv.style.width = `${W}px`;
    const g = cv.getContext('2d');
    g.setTransform(D, 0, 0, D, 0, 0);
    g.fillStyle = WHITE; g.fillRect(0, 0, W, H);
    const label = (t, x, y) => { g.font = `500 12px ui-sans-serif, sans-serif`; g.fillStyle = NOTE; g.fillText(t, x, y); };

    // ── Black hair: the mass laid in black, each lock a brush stroke that tapers to its own
    // point, the gloss left white between strokes from the crown and from the tips ──
    {
        ink(g, 'M 140 300 C 142 376 178 430 236 446 C 292 434 330 392 344 300', { width: WEIGHT.contour, light: LIGHT, side: -1, seed: 4 });
        const crown = [236, 112];
        const cap = 'M 122 270 C 108 220 134 158 200 138 C 268 116 346 148 358 226 C 362 248 360 262 354 270 C 300 258 180 258 122 270 Z';
        gloss(g, cap, [[118, 248], [170, 204], [238, 190], [304, 200], [356, 244]], { width: 58, crown, spacing: 3.4, seed: 7 });
        // The locks: from up in the mass, out along the fall of the hair, each to its point.
        const locks = [
            [138, 236, 116, 352, 30], [162, 240, 150, 330, 30], [190, 242, 196, 342, 34], [218, 244, 222, 318, 28],
            [246, 244, 256, 340, 34], [274, 244, 284, 316, 28], [300, 242, 320, 336, 32], [326, 238, 352, 360, 30]
        ];
        locks.forEach(([x0, y0, x1, y1, w], i) => {
            const mx = (x0 + x1) / 2 + (x1 - x0) * 0.3, my = (y0 + y1) / 2;
            ink(g, `M ${x0} ${y0} Q ${mx} ${my} ${x1} ${y1}`, { pen: 'brush', width: w, start: 'stop', end: 'sweep', speed: 0.3, seed: 30 + i, hand: 0.6 });
        });
        // A few loose strands where the locks part, and the parting lines inside the black, in white.
        [[168, 270, 172, 318], [232, 272, 238, 312], [292, 270, 300, 312]].forEach(([x0, y0, x1, y1], i) => ink(g, `M ${x0} ${y0} Q ${x0 + 2} ${(y0 + y1) / 2} ${x1} ${y1}`, { width: 2.2, start: 'stop', end: 'sweep', seed: 50 + i }));
        [[198, 226, 186, 290], [262, 228, 268, 288], [318, 226, 330, 284], [150, 232, 136, 290]].forEach(([x0, y0, x1, y1], i) => ink(g, `M ${x0} ${y0} Q ${(x0 + x1) / 2} ${(y0 + y1) / 2 - 6} ${x1} ${y1}`, { width: 1.2, color: WHITE, speed: 0.6, end: 'sweep', seed: 60 + i }));
        label('black hair, laid in with strokes', 120, 500);
    }

    // ── A lock of hair in line: a heavy outside, fine strands inside, ink pooled where they meet ──
    {
        const lines = [];
        const L = (d, o = {}) => lines.push(...ink(g, d, { width: WEIGHT.hair, seed: lines.length + 20, end: 'sweep', ...o }));
        L('M 432 120 C 418 220 436 330 482 432', { width: WEIGHT.contour, light: LIGHT, side: 1, start: 'stop' });
        L('M 524 120 C 536 214 524 300 506 352 C 520 384 530 404 540 420', { width: WEIGHT.contour, light: LIGHT, side: -1, start: 'stop' });
        L('M 506 352 C 496 380 488 404 482 432', { width: WEIGHT.inner, start: 'stop' });
        L('M 462 128 C 456 220 462 312 482 428', { start: 'stop' });
        L('M 494 128 C 500 214 496 290 486 356 C 484 380 483 404 482 428', { start: 'stop' });
        L('M 512 140 C 518 220 512 300 506 352', { start: 'stop' });
        L('M 446 200 C 446 270 458 340 476 404');
        pools(g, lines);
        label('a lock in line, pooled joins', 400, 500);
    }

    // ── A ball lit from the upper left; a fold with sharp corners ──
    {
        const cx = 720, cy = 210, r = 70, k = 0.5523 * r;
        ink(g, `M ${cx + r} ${cy} C ${cx + r} ${cy + k} ${cx + k} ${cy + r} ${cx} ${cy + r} C ${cx - k} ${cy + r} ${cx - r} ${cy + k} ${cx - r} ${cy} C ${cx - r} ${cy - k} ${cx - k} ${cy - r} ${cx} ${cy - r} C ${cx + k} ${cy - r} ${cx + r} ${cy - k} ${cx + r} ${cy} Z`, { width: WEIGHT.contour, light: LIGHT, seed: 9 });
        fill(g, `M ${cx - 40} ${cy + r + 8} C ${cx} ${cy + r + 20} ${cx + 70} ${cy + r + 16} ${cx + 96} ${cy + r + 4} C ${cx + 60} ${cy + r - 2} ${cx} ${cy + r} ${cx - 40} ${cy + r + 8} Z`, INK);
        ink(g, 'M 640 400 C 672 392 700 380 724 356 L 744 428 C 766 404 790 398 830 402', { width: WEIGHT.contour, seed: 11, light: LIGHT, side: -1 });
        ink(g, 'M 724 356 C 730 380 736 404 744 428', { width: WEIGHT.inner, seed: 12 });
        label('light from the upper left; corners', 640, 500);
    }
}

const show = new URLSearchParams(location.search).get('show');
const cv = document.getElementById('nib');
if (cv) { if (show && show !== 'nib') cv.hidden = true; else draw(cv); }
