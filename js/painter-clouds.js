/*
 * painter-clouds.js — Painter's lit clouds: cumulus built from billows (a tower, a bank, puffs,
 * clumps, with smaller billows on the larger), each shaded in tones with ragged, brushed edges.
 *
 * Part of js/painter.js: load it after that file. It adds its pieces to `Painter`.
 */
(function () {
    'use strict';
    const { rng, noise2D, layer, lerp, clamp } = window.Painter;

    // ── Clouds ───────────────────────────────────────────────────────────

    const CLOUD_TONES = {
        deep: [70, 124, 226],      // underside, turned away from the sun
        shadow: [112, 160, 240],   // shade: nearly the sky's own blue
        body: [172, 202, 247],     // the turning edge, kept thin
        light: [232, 240, 254],    // sunlit face
        white: [255, 255, 255]     // the very top of each billow
    };

    /**
     * Billows for a towering cumulonimbus rising from `baseY`: heavy at the
     * base, a leaning column, a crown boiling over the top. Big billows sit
     * inside the mass and small ones crowd its edges, which is what makes a
     * cumulus read as cauliflower rather than a pile of balls.
     */
    function towerBillows(r, cx, baseY, width, height) {
        const out = [];
        const half = t => width * (0.5 - 0.24 * t + 0.32 * Math.pow(t, 5));
        const lean = t => width * 0.06 * Math.sin(t * 2.2);
        const count = 90;
        for (let i = 0; i < count; i++) {
            const t = Math.pow(r(), 0.85);
            const hw = half(t);
            const u = r() * 2 - 1;
            const edge = Math.abs(u);
            const rad = width * (0.05 + 0.1 * (1 - edge) * (0.6 + r() * 0.6)) * (1 - 0.25 * t);
            out.push({
                x: cx + lean(t) + u * (hw * 0.94 - rad * 0.7),
                y: baseY - t * height * 0.86 + (r() - 0.5) * rad * 0.4,
                r: rad,
                z: r() * rad * 0.6
            });
        }
        // The crown.
        for (let j = 0; j < 9; j++) {
            const a = j / 8 - 0.5;
            const rad = width * (0.07 + r() * 0.07) * (1 - Math.abs(a) * 0.6);
            out.push({
                x: cx + lean(1) + a * width * 0.78 + (r() - 0.5) * width * 0.04,
                y: baseY - height * 0.86 + Math.pow(Math.abs(a), 1.5) * height * 0.2 - rad * 0.3,
                r: rad, z: r() * rad
            });
        }
        // Small knobs bubbling off the sunny edge.
        for (let j = 0; j < 6; j++) {
            const t = r();
            out.push({
                x: cx + lean(t) - half(t) * (0.92 + r() * 0.1),
                y: baseY - t * height * 0.86,
                r: width * (0.02 + r() * 0.03), z: 0
            });
        }
        return out;
    }

    /**
     * Billows for a great summer cumulus, built the way they are painted: a
     * stack of horizontal shelves, broad at the base, each shelf a row of
     * billows whose lit caps sit over the shaded underside of the shelf above.
     */
    function cumulusBillows(r, cx, baseY, width, height, { layers = 5, lean = 0.08 } = {}) {
        const out = [];
        let drift = 0;
        for (let i = 0; i < layers; i++) {
            const t = i / (layers - 1);
            // Broad and heavy at the base, a slight waist, a rounded crown.
            // Stays broad high up, so the top reads as a heavy, boiling mass.
            const half = width * (0.5 - 0.05 * t - 0.3 * Math.pow(t, 4)) * (0.78 + r() * 0.44);
            drift += (r() - 0.45) * width * 0.11;
            const ccx = cx + drift + lean * width * t;
            const rad = height * (0.2 - 0.05 * t);
            const y = baseY - rad * 0.6 - t * (height - rad * 1.6);
            const n = Math.max(2, Math.round((2 * half) / (rad * 0.85)));
            for (let j = 0; j < n; j++) {
                const sx = n === 1 ? 0.5 : j / (n - 1);
                const arch = Math.sin(sx * Math.PI);
                const ax = 1.02 + r() * 0.3;
                out.push({
                    x: ccx + (sx - 0.5) * 2 * (half - rad * 0.6) + (r() - 0.5) * rad * 0.6,
                    y: y - arch * rad * 0.35 + (r() - 0.5) * rad * 0.75,
                    r: rad * (0.48 + r() * 0.62) * (0.78 + 0.22 * arch),
                    ax, z: 0
                });
            }
        }
        // Loose puffs breaking off the lower flanks.
        for (let k = 0; k < 5; k++) {
            const side = k % 2 ? 1 : -1;
            const t = r() * 0.35;
            out.push({ x: cx + side * width * (0.5 + r() * 0.12), y: baseY - height * (0.05 + t * 0.4), r: height * (0.05 + r() * 0.04), z: 0 });
        }
        return out;
    }

    /** Billows for a fair-weather cumulus: a domed row over a flat base. */
    function puffBillows(r, cx, cy, width) {
        const out = [];
        const n = 9 + Math.floor(r() * 6);
        for (let i = 0; i < n; i++) {
            const s = r();
            const hump = Math.sin(s * Math.PI);
            const rad = width * (0.05 + 0.1 * hump * (0.6 + r() * 0.6));
            out.push({ x: cx + (s - 0.5) * width * 0.86, y: cy - hump * width * 0.12 * r() - rad * 0.2, r: rad, z: r() * rad * 0.5 });
        }
        return out;
    }

    /**
     * Billows filling an ellipse, biggest in the middle: a tree's crown, a
     * shrub. Dense enough to read as one mass, ragged at the rim.
     */
    function clumpBillows(r, cx, cy, rx, ry, rMin, rMax, density = 1.4) {
        const out = [];
        const avg = (rMin + rMax) / 2;
        const n = Math.round(((Math.PI * rx * ry) / (avg * avg)) * density);
        for (let i = 0; i < n; i++) {
            const a = r() * Math.PI * 2, d = Math.sqrt(r());
            const rad = lerp(rMin, rMax, r()) * (1 - d * 0.45);
            out.push({ x: cx + Math.cos(a) * rx * d, y: cy + Math.sin(a) * ry * d, r: rad, z: (1 - d) * rad });
        }
        return out;
    }

    /**
     * Grows smaller billows on the sunlit upper side of each billow, and
     * smaller ones again on those: the cauliflower detail of a real cumulus.
     */
    function detailBillows(billows, r, { levels = 2, count = 9, minR = 3 } = {}) {
        let out = billows.slice();
        let frontier = billows;
        for (let lv = 0; lv < levels; lv++) {
            const next = [];
            for (const b of frontier) {
                if (b.r < minR * 3) continue;
                const n = Math.round(clamp(b.r / (minR * 2.5), 2, count * 2) * (0.6 + r() * 0.8) * (lv ? 0.7 : 1));
                for (let i = 0; i < n; i++) {
                    const a = -Math.PI * (-0.08 + 1.16 * r());
                    const d = b.r * (0.76 + r() * 0.14);
                    next.push({ x: b.x + Math.cos(a) * d * (b.ax || 1), y: b.y + Math.sin(a) * d, r: b.r * (0.16 + r() * 0.2), ax: 1 + ((b.ax || 1) - 1) * 0.4, z: (b.z || 0) + b.r * 0.22 });
                }
            }
            // A billow buried in its neighbours only makes spots; keep the
            // ones that reach the surface of the mass.
            const kept = next.filter(c => !out.some(b => b.r > c.r && b.y > c.y + c.r * 0.2 && Math.hypot((c.x - b.x) / (b.ax || 1), c.y - b.y) < b.r - c.r * 0.35));
            out = out.concat(kept);
            frontier = kept;
        }
        return out;
    }

    /**
     * A tile of short directional brushstrokes, light and dark, to lay over
     * flat paint so walls and cloth read as gouache rather than vector fills.
     */
    function brushTexture(size = 512, seed = 3, { angle = -0.35, spread = 0.7, count = 9000 } = {}) {
        const c = document.createElement('canvas');
        c.width = c.height = size;
        const g = c.getContext('2d');
        const r = rng(seed);
        g.lineCap = 'round';
        for (let i = 0; i < count; i++) {
            const x = r() * size, y = r() * size;
            const a = angle + (r() - 0.5) * spread;
            const len = 4 + r() * 24, w = 1 + r() * 3.5;
            const dark = r() < 0.5;
            g.strokeStyle = dark ? 'rgba(0,0,30,' + (0.03 + r() * 0.06) + ')' : 'rgba(255,255,255,' + (0.03 + r() * 0.06) + ')';
            g.lineWidth = w;
            for (const ox of [0, -size, size]) for (const oy of [0, -size, size]) {
                if ((ox && Math.abs(x + ox - size / 2) > size / 2 + len) || (oy && Math.abs(y + oy - size / 2) > size / 2 + len)) continue;
                g.beginPath();
                g.moveTo(x + ox, y + oy);
                g.lineTo(x + ox + Math.cos(a) * len, y + oy + Math.sin(a) * len);
                g.stroke();
            }
        }
        return c;
    }

    function smooth01(a, b, v) {
        const t = clamp((v - a) / (b - a), 0, 1);
        return t * t * (3 - 2 * t);
    }

    /**
     * Paints a cloud, pixel by pixel.
     *
     * Each billow is a sphere; the cloud's surface is whichever sphere is
     * nearest the viewer at that pixel, so one sun lights the whole mass
     * consistently and billows crease where they meet. The light is then cut
     * into cel bands (deep, shadow, body, light, white) the way a background
     * painter would, with noise in the band edges and the silhouette so
     * nothing is ruled by a compass.
     *
     * @returns {{canvas, x, y, w, h}} position in the caller's coordinates
     */
    function cloud(billows, opts = {}) {
        const {
            dpr = 1, seed = 1, flatBase = null,
            light = [-0.42, -0.8, 0.5],
            tones = CLOUD_TONES, rough = 0.08, grainAmt = 0.05,
            blend = 0.22, shadeBase = 0.34, cuts: cutsOpt = null, edgeFreq = 0.022,
            detail = 0, paint = 0, rim = 0.08, haze = 0, hazeColor = [184, 206, 252],
            brush = 0.2, brushFreq = 0.1, ao = 0.38, aoRadius = 0.45, bounce = 0.1
        } = opts;
        const n = noise2D(seed);
        const rnd = rng(seed * 7 + 3);
        if (detail > 0) billows = detailBillows(billows, rng(seed * 31 + 5), { levels: detail, minR: 2.5 });

        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (const b of billows) {
            const ax = b.ax || 1;
            minX = Math.min(minX, b.x - b.r * ax * 1.15); maxX = Math.max(maxX, b.x + b.r * ax * 1.15);
            minY = Math.min(minY, b.y - b.r * 1.15); maxY = Math.max(maxY, b.y + b.r * 1.15);
        }
        if (flatBase != null) maxY = Math.min(maxY, flatBase + 4);
        const pad = 4;
        const ox = minX - pad, oy = minY - pad;
        const L = layer(maxX - minX + pad * 2, maxY - minY + pad * 2, dpr);
        const cw = L.canvas.width, ch = L.canvas.height;
        const img = L.g.createImageData(cw, ch);
        const data = img.data;

        // Billows in device pixels. Lower billows sit nearer the viewer.
        const B = billows.map(b => ({
            x: (b.x - ox) * dpr, y: (b.y - oy) * dpr, r: b.r * dpr, ax: b.ax || 1,
            z: ((b.y - minY) * 0.45 + (b.z || 0)) * dpr
        }));
        const len = Math.hypot(light[0], light[1], light[2]);
        const lx = light[0] / len, ly = light[1] / len, lz = light[2] / len;
        const flat = flatBase != null ? (flatBase - oy) * dpr : Infinity;
        const nf = edgeFreq / dpr;   // edge noise: 0.022 gives features about 45 CSS px across
        const tf = brushFreq / dpr;   // band noise: fine, like the cut of a brush
        const top = (minY - oy) * dpr, span = Math.max(1, (maxY - minY) * dpr);

        // Each pixel only tests the billows whose cell it falls in.
        const CELL = 24;
        const gw = Math.ceil(cw / CELL), gh = Math.ceil(ch / CELL);
        const grid = Array.from({ length: gw * gh }, () => []);
        B.forEach((b, i) => {
            const reach = b.r * (1 + rough) + 2;
            const x0 = Math.max(0, Math.floor((b.x - reach * b.ax) / CELL)), x1 = Math.min(gw - 1, Math.floor((b.x + reach * b.ax) / CELL));
            const y0 = Math.max(0, Math.floor((b.y - reach) / CELL)), y1 = Math.min(gh - 1, Math.floor((b.y + reach) / CELL));
            for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) grid[gy * gw + gx].push(i);
        });

        const bands = [tones.deep, tones.shadow, tones.body, tones.light, tones.white];
        const cuts = cutsOpt || [0.02, 0.26, 0.48, 0.68];
        const soft = 0.025;

        // Pass 1: the surface height. Each billow is a sphere and the surface
        // is a smooth maximum of them, so neighbouring billows melt into one
        // mass with a soft crease between them instead of reading as balls.
        const avgR = B.reduce((a, b) => a + b.r, 0) / Math.max(1, B.length);
        const kb = Math.max(1.5, avgR * blend);
        const Hf = new Float32Array(cw * ch).fill(NaN);
        const SD = new Float32Array(cw * ch).fill(-9);
        const EX = new Float32Array(cw * ch), EY = new Float32Array(cw * ch);
        const hs = new Float32Array(B.length);
        const ws = new Float32Array(B.length);
        for (let y = 0; y < ch; y++) {
            const rowCell = Math.floor(y / CELL) * gw;
            for (let x = 0; x < cw; x++) {
                const list = grid[rowCell + Math.floor(x / CELL)];
                if (!list.length) continue;
                const e = (n(x * nf, y * nf, 3) - 0.5) * 2;
                let hmax = -Infinity, sd = -Infinity, m = 0, ex = 0, ey = 0;
                for (let k = 0; k < list.length; k++) {
                    const b = B[list[k]];
                    const dx = (x - b.x) / b.ax, dy = y - b.y;
                    const rr = b.r * (1 + rough * e);
                    if (dx > rr + 2 || dx < -rr - 2) continue;
                    const d2 = dx * dx + dy * dy;
                    const d = Math.sqrt(d2);
                    const s = rr - d;
                    if (s > sd) { sd = s; ex = dx / (d || 1); ey = dy / (d || 1); }
                    if (s <= 0) continue;
                    const h = b.z + Math.sqrt(rr * rr - d2);
                    const wgt = clamp(s / (rr * 0.18 + 1), 0, 1);
                    ws[m] = wgt * wgt * (3 - 2 * wgt);
                    hs[m++] = h;
                    if (h > hmax) hmax = h;
                }
                const i = y * cw + x;
                SD[i] = sd; EX[i] = ex; EY[i] = ey;
                if (m) {
                    let S = 0;
                    for (let j = 0; j < m; j++) S += ws[j] * Math.exp((hs[j] - hmax) / kb);
                    Hf[i] = S > 0 ? hmax + kb * Math.log(S) : hmax;
                }
            }
        }

        // The neighbourhood average of the height, from a summed-area table.
        const sat = new Float64Array((cw + 1) * (ch + 1));
        for (let y = 0; y < ch; y++) {
            let row = 0;
            for (let x = 0; x < cw; x++) {
                const h = Hf[y * cw + x];
                row += Number.isNaN(h) ? 0 : h;
                sat[(y + 1) * (cw + 1) + x + 1] = sat[y * (cw + 1) + x + 1] + row;
            }
        }
        const aoR = Math.max(2, Math.round(avgR * aoRadius));
        const aoScale = Math.max(1, avgR * 0.22);
        function around(x, y) {
            const x0 = Math.max(0, x - aoR), x1 = Math.min(cw, x + aoR + 1);
            const y0 = Math.max(0, y - aoR), y1 = Math.min(ch, y + aoR + 1);
            const sum = sat[y1 * (cw + 1) + x1] - sat[y0 * (cw + 1) + x1] - sat[y1 * (cw + 1) + x0] + sat[y0 * (cw + 1) + x0];
            return sum / ((x1 - x0) * (y1 - y0));
        }

        // Pass 2: light the surface and cut it into cel bands.
        const at = (i, fallback) => (Number.isNaN(Hf[i]) ? fallback : Hf[i]);
        for (let y = 0; y < ch; y++) {
            for (let x = 0; x < cw; x++) {
                const i = y * cw + x;
                const sd = SD[i];
                if (sd <= -1) continue;
                let alpha = clamp(sd + 0.5, 0, 1);
                const e = (n(x * nf, y * nf, 3) - 0.5) * 2;
                if (y > flat - 6) alpha *= clamp((flat - y) / 6 + e * 0.35, 0, 1);
                if (alpha <= 0) continue;

                let nx, ny, nz;
                const h = Hf[i];
                if (Number.isNaN(h)) {
                    nx = EX[i]; ny = EY[i]; nz = 0.2;
                } else {
                    const drop = h - 4 * dpr;   // treat the outside as a steep fall-off
                    const hl = x > 0 ? at(i - 1, drop) : drop, hr = x < cw - 1 ? at(i + 1, drop) : drop;
                    const hu = y > 0 ? at(i - cw, drop) : drop, hd = y < ch - 1 ? at(i + cw, drop) : drop;
                    nx = -(hr - hl) / 2; ny = -(hd - hu) / 2; nz = 1;
                    const nl = Math.hypot(nx, ny, nz);
                    nx /= nl; ny /= nl; nz /= nl;
                }

                // Light, a little ambient, and the base sinking into shade.
                const lam = nx * lx + ny * ly + nz * lz;
                const depth = (y - top) / span;
                let v = lam * 0.66 + 0.32 - Math.pow(depth, 1.5) * shadeBase;
                if (ao > 0 && !Number.isNaN(h)) {
                    const crev = (around(x, y) - h) / aoScale;
                    v -= clamp(crev, 0, 1) * ao;
                    v += clamp(-crev, 0, 1) * ao * 0.15;
                }
                // Light thrown back up from below, into the undersides.
                if (bounce > 0 && ny > 0) v += ny * bounce * (1 - smooth01(0.15, 0.55, lam));
                v += (n(x * tf + 40, y * tf + 40, 2) - 0.5) * brush;   // brush-cut band edges
                v += (rnd() - 0.5) * grainAmt * 0.4;                // tooth

                // Edges catch light: the silhouette glows a little.
                if (rim > 0 && sd > 0) v += rim * (1 - clamp(sd / (5 * dpr), 0, 1));

                // Tones: crisp cel bands, softened toward a painted gradient.
                const band = (sw) => {
                    let c0 = bands[0], c1 = bands[0], mix = 0;
                    for (let k = 0; k < cuts.length; k++) {
                        if (v > cuts[k] - sw) { c0 = bands[k]; c1 = bands[k + 1]; mix = smooth01(cuts[k] - sw, cuts[k] + sw, v); }
                    }
                    return [c0[0] + (c1[0] - c0[0]) * mix, c0[1] + (c1[1] - c0[1]) * mix, c0[2] + (c1[2] - c0[2]) * mix];
                };
                let col = band(soft);
                if (paint > 0) {
                    const sm = band(0.11);
                    col = [lerp(col[0], sm[0], paint), lerp(col[1], sm[1], paint), lerp(col[2], sm[2], paint)];
                }
                if (haze > 0) {
                    const hk = haze * Math.pow(depth, 1.4);
                    col = [lerp(col[0], hazeColor[0], hk), lerp(col[1], hazeColor[1], hk), lerp(col[2], hazeColor[2], hk)];
                }
                const p = i * 4;
                data[p] = col[0];
                data[p + 1] = col[1];
                data[p + 2] = col[2];
                data[p + 3] = alpha * 255;
            }
        }
        L.g.putImageData(img, 0, 0);
        return { canvas: L.canvas, x: ox, y: oy, w: L.w, h: L.h };
    }

    Object.assign(window.Painter, { CLOUD_TONES, towerBillows, cumulusBillows, puffBillows, clumpBillows, detailBillows, brushTexture, cloud });
})();
