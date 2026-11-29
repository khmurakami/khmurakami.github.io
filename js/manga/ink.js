// Ink on paper. A drawing here is never a filled shape: it's pen marks laid one by one onto a
// sheet of paper, and the ink each leaves is what shows.
//
// The paper has a grain (seeded, made here): ink sits where it's laid thick, and where it's
// laid thin (a fast stroke, a lifting nib, the edge of a line) the grain breaks it up, so edges
// are never ruled and tapering points end in broken ink. Marks laid over each other add up,
// so a mass of strokes closes into solid black, the way an inker fills in black.
//
//   const paper = sheet(600, 700, devicePixelRatio);
//   pull(paper, points, { width: 3, end: 'taper' });   // one pen stroke
//   show(ctx, paper);

const smooth = k => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));

/** A sheet of paper `w` × `h` px, kept at `scale` × 2 resolution, with its grain. */
export function sheet(w, h, scale = 1, seed = 7) {
    const ss = scale * 2, W = Math.ceil(w * ss), H = Math.ceil(h * ss);
    return { w, h, ss, W, H, ink: new Float32Array(W * H), grain: grain(W, H, ss, seed) };
}

// The paper's grain, 0 to 1: fibres a little longer one way than the other, at two sizes.
function grain(W, H, ss, seed) {
    const g = new Float32Array(W * H);
    const hash = (x, y, s) => { const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); };
    const value = (x, y, s) => { const xi = Math.floor(x), yi = Math.floor(y), fx = smooth(x - xi), fy = smooth(y - yi); const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s); return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; };
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const x = i / ss, y = j / ss;
        g[j * W + i] = 0.55 * value(x / 0.9, y / 2.2, seed) + 0.3 * value(x / 3, y / 5, seed + 1) + 0.15 * value(x / 0.45, y / 0.45, seed + 2);
    }
    return g;
}

/**
 * One pen stroke through `points` ([x, y] in px, in the order the hand moves). `width` is the
 * line at full pressure; `widthAt(u)` (0 to 1 along the stroke) can shape it instead. The nib
 * comes down over `inLen` px (0 for a firm start) and lifts off over `outLen` px. The ink laid
 * thins where the stroke tapers, so its tip breaks up on the grain.
 */
export function pull(paper, points, { width = 3, widthAt = null, inLen = 0, outLen = 0, flow = 1 } = {}) {
    const { ss, W, H, ink } = paper;
    // Arc length along the points, then a stamp every third of a (fine) pixel.
    const cum = [0]; for (let i = 1; i < points.length; i++) cum.push(cum[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
    const L = cum[cum.length - 1]; if (L <= 0) return;
    const step = 0.35 / ss;
    let seg = 1;
    for (let s = 0; s <= L; s += step) {
        while (seg < points.length - 1 && cum[seg] < s) seg++;
        const a = points[seg - 1], b = points[seg], t = (s - cum[seg - 1]) / ((cum[seg] - cum[seg - 1]) || 1);
        const x = (a[0] + (b[0] - a[0]) * t) * ss, y = (a[1] + (b[1] - a[1]) * t) * ss;
        const u = s / L, taper = Math.min(inLen ? smooth(s / inLen) : 1, outLen ? smooth((L - s) / outLen) : 1);
        const w = (widthAt ? widthAt(u) : width) * (0.08 + 0.92 * taper);
        const r = (w / 2) * ss, amount = 0.22 * flow * (0.35 + 0.65 * taper);
        if (r <= 0.05) continue;
        const x0 = Math.max(0, Math.floor(x - r - 1)), x1 = Math.min(W - 1, Math.ceil(x + r + 1)), y0 = Math.max(0, Math.floor(y - r - 1)), y1 = Math.min(H - 1, Math.ceil(y + r + 1));
        for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
            const d = Math.hypot(i + 0.5 - x, j + 0.5 - y), c = r + 0.5 - d;
            if (c > 0) ink[j * W + i] += amount * Math.min(1, c);
        }
    }
}

/**
 * Shows the paper on a canvas: where enough ink lies it's black; where it's thin the grain
 * decides, so the edges and the thin ends break up as ink does. `color` is the ink.
 */
export function show(ctx, paper, { color = [17, 17, 17], x = 0, y = 0 } = {}) {
    const { ss, W, H, ink, grain: gr } = paper, w = Math.floor(W / 2), h = Math.floor(H / 2);
    const img = ctx.createImageData(w, h), d = img.data;
    const at = k => { const t = 0.42 + 0.5 * (gr[k] - 0.5); return smooth((ink[k] - t + 0.12) / 0.24); };
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const k = 2 * j * W + 2 * i, c = (at(k) + at(k + 1) + at(k + W) + at(k + W + 1)) / 4;
        if (c <= 0) continue;
        const q = (j * w + i) * 4; d[q] = color[0]; d[q + 1] = color[1]; d[q + 2] = color[2]; d[q + 3] = Math.round(c * 255);
    }
    const off = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
    off.getContext('2d').putImageData(img, 0, 0);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(off, x * ss / 2, y * ss / 2); ctx.restore();
    void ss;
}
