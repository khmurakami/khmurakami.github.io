/*
 * painter.js — a small kit for painting anime-style backgrounds on a canvas.
 *
 * Every scene on the site is built from these pieces. It paints at the
 * screen's full resolution, never pixel art, and leans on the tricks
 * background painters use:
 *
 *   - clouds built from billows, each shaded in tones (shadow, body, light,
 *     highlight) with slightly ragged, brushed edges rather than perfect
 *     circles
 *   - paper and brush grain, so flat fills read as paint, not vector
 *   - bloom: bright sky spilling light over whatever frames it
 *   - soft light shafts and drifting dust
 *
 * Plain script, no build step. It defines one global, `Painter`; its clouds are in
 * painter-clouds.js and painter-bands.js, loaded after it, which add to it.
 */
(function () {
    'use strict';

    const TAU = Math.PI * 2;

    // ── Randomness ───────────────────────────────────────────────────────

    /** Seeded PRNG (mulberry32). Same seed, same painting. */
    function rng(seed) {
        let s = seed >>> 0;
        return function () {
            s = (s + 0x6D2B79F5) >>> 0;
            let t = s;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    /** 2D value noise with fractal octaves. Returns fbm(x, y) in roughly 0..1. */
    function noise2D(seed) {
        const r = rng(seed);
        const SIZE = 256;
        const perm = new Uint8Array(SIZE * 2);
        const vals = new Float32Array(SIZE);
        for (let i = 0; i < SIZE; i++) { perm[i] = i; vals[i] = r(); }
        for (let i = SIZE - 1; i > 0; i--) {
            const j = Math.floor(r() * (i + 1));
            const t = perm[i]; perm[i] = perm[j]; perm[j] = t;
        }
        for (let i = 0; i < SIZE; i++) perm[i + SIZE] = perm[i];

        const smooth = t => t * t * (3 - 2 * t);
        function v(x, y) {
            const xi = Math.floor(x), yi = Math.floor(y);
            const xf = x - xi, yf = y - yi;
            const X = xi & 255, Y = yi & 255;
            const a = vals[perm[X + perm[Y]]];
            const b = vals[perm[X + 1 + perm[Y]]];
            const c = vals[perm[X + perm[Y + 1]]];
            const d = vals[perm[X + 1 + perm[Y + 1]]];
            const u = smooth(xf), w = smooth(yf);
            return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w;
        }
        return function fbm(x, y, octaves = 4) {
            let sum = 0, amp = 0.5, freq = 1, norm = 0;
            for (let o = 0; o < octaves; o++) {
                sum += v(x * freq, y * freq) * amp;
                norm += amp; amp *= 0.5; freq *= 2.03;
            }
            return sum / norm;
        };
    }

    // ── Canvases ─────────────────────────────────────────────────────────

    /** An offscreen canvas in CSS pixels, backed at `dpr`. */
    function layer(w, h, dpr = 1) {
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.ceil(w * dpr));
        c.height = Math.max(1, Math.ceil(h * dpr));
        const g = c.getContext('2d');
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        return { canvas: c, g, w, h, dpr };
    }

    /**
     * A blurred copy of a canvas, made by stepping it down in size and back
     * up. Works in every browser, unlike `ctx.filter`, and is cheap enough to
     * run on resize.
     */
    function blur(src, radius) {
        const steps = Math.max(1, Math.round(Math.log2(Math.max(2, radius))));
        let cur = src;
        let w = src.width, h = src.height;
        for (let i = 0; i < steps; i++) {
            w = Math.max(1, w >> 1); h = Math.max(1, h >> 1);
            const c = document.createElement('canvas');
            c.width = w; c.height = h;
            const g = c.getContext('2d');
            g.imageSmoothingQuality = 'high';
            g.drawImage(cur, 0, 0, w, h);
            cur = c;
        }
        const out = document.createElement('canvas');
        out.width = src.width; out.height = src.height;
        const g = out.getContext('2d');
        g.imageSmoothingQuality = 'high';
        g.drawImage(cur, 0, 0, src.width, src.height);
        return out;
    }

    // ── Texture ──────────────────────────────────────────────────────────

    /**
     * A tileable paper/brush grain: soft blotches plus fine tooth, as a
     * grey-on-transparent canvas meant for `overlay` or `soft-light`.
     */
    function paper(size = 256, seed = 7) {
        const c = document.createElement('canvas');
        c.width = c.height = size;
        const g = c.getContext('2d');
        const img = g.createImageData(size, size);
        const n = noise2D(seed);
        const r = rng(seed + 1);
        const f = 6 / size;
        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                // Tileable by blending four samples across the seam.
                const fx = x / size, fy = y / size;
                const s =
                    n(x * f, y * f, 4) * (1 - fx) * (1 - fy) +
                    n((x - size) * f, y * f, 4) * fx * (1 - fy) +
                    n(x * f, (y - size) * f, 4) * (1 - fx) * fy +
                    n((x - size) * f, (y - size) * f, 4) * fx * fy;
                const tooth = (r() - 0.5) * 0.22;
                const v = Math.max(0, Math.min(1, 0.5 + (s - 0.5) * 1.6 + tooth));
                const i = (y * size + x) * 4;
                img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.round(v * 255);
                img.data[i + 3] = 255;
            }
        }
        g.putImageData(img, 0, 0);
        return c;
    }

    /** Lays a tiled texture over everything already painted in `g`. */
    function grain(g, tex, w, h, { alpha = 0.12, mode = 'soft-light', scale = 1, ox = 0, oy = 0, keepAlpha = true } = {}) {
        const pat = g.createPattern(tex, 'repeat');
        if (!pat) return;
        // Blend modes paint into transparent pixels too, which would lay a
        // grey veil over everything behind a layer with holes in it. Keep a
        // copy of the layer's coverage and cut the grain back to it.
        let copy = null;
        if (keepAlpha && g.canvas) {
            copy = document.createElement('canvas');
            copy.width = g.canvas.width; copy.height = g.canvas.height;
            copy.getContext('2d').drawImage(g.canvas, 0, 0);
        }
        g.save();
        g.globalAlpha = alpha;
        g.globalCompositeOperation = mode;
        g.translate(ox, oy);
        g.scale(scale, scale);
        g.fillStyle = pat;
        g.fillRect(-ox / scale, -oy / scale, w / scale + tex.width, h / scale + tex.height);
        g.restore();
        if (copy) {
            g.save();
            g.setTransform(1, 0, 0, 1, 0, 0);
            g.globalCompositeOperation = 'destination-in';
            g.drawImage(copy, 0, 0);
            g.restore();
        }
    }

    // ── Shapes ───────────────────────────────────────────────────────────

    /**
     * A circle whose edge is pushed in and out by noise, the way a brush
     * never quite follows a compass. `amp` is a fraction of the radius.
     */
    function wobblyCircle(g, x, y, r, n, amp = 0.06, seed = 0, freq = 3) {
        const pts = Math.max(28, Math.min(160, Math.round(r * 0.9)));
        g.moveTo(x + r, y);
        for (let i = 0; i <= pts; i++) {
            const a = (i / pts) * TAU;
            const k = 1 + (n(Math.cos(a) * freq + seed, Math.sin(a) * freq + seed * 1.7, 3) - 0.5) * 2 * amp;
            g.lineTo(x + Math.cos(a) * r * k, y + Math.sin(a) * r * k);
        }
        g.closePath();
    }

    function lerp(a, b, t) { return a + (b - a) * t; }
    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

    // ── Light ────────────────────────────────────────────────────────────

    /**
     * Light spilling off a bright region onto its surroundings: the blurred
     * source, screened on top. `clip` (a function that builds a path) limits
     * where the glow lands.
     */
    function bloom(g, src, { radius = 40, alpha = 0.5, mode = 'screen', clip = null, w, h } = {}) {
        const b = blur(src, radius);
        g.save();
        if (clip) { g.beginPath(); clip(g); g.clip('evenodd'); }
        g.globalAlpha = alpha;
        g.globalCompositeOperation = mode;
        g.drawImage(b, 0, 0, w, h);
        g.restore();
    }

    /** A soft-edged light shaft: a quad filled with a fading gradient. */
    function shaft(g, quad, { color = '180,210,255', alpha = 0.12, mode = 'screen' } = {}) {
        const [a, b, c, d] = quad; // a,b at the source; c,d at the far end
        const gr = g.createLinearGradient((a.x + b.x) / 2, (a.y + b.y) / 2, (c.x + d.x) / 2, (c.y + d.y) / 2);
        gr.addColorStop(0, `rgba(${color},${alpha})`);
        gr.addColorStop(1, `rgba(${color},0)`);
        g.save();
        g.globalCompositeOperation = mode;
        g.fillStyle = gr;
        g.beginPath();
        g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y); g.lineTo(d.x, d.y);
        g.closePath();
        g.fill();
        g.restore();
    }

    /** Darkens the corners, like the falloff of a lens. */
    function vignette(g, w, h, { strength = 0.5, color = '6,10,34' } = {}) {
        const vg = g.createRadialGradient(w / 2, h * 0.46, Math.min(w, h) * 0.3, w / 2, h / 2, Math.hypot(w, h) * 0.62);
        vg.addColorStop(0, `rgba(${color},0)`);
        vg.addColorStop(1, `rgba(${color},${strength})`);
        g.fillStyle = vg;
        g.fillRect(0, 0, w, h);
    }

    // The clouds are in painter-clouds.js (lit billows) and painter-bands.js (banded, painted as
    // shapes); each adds itself to Painter, so load them after this file.
    window.Painter = {
        TAU, rng, noise2D, layer, blur, paper, grain, wobblyCircle, lerp, clamp,
        bloom, shaft, vignette
    };
})();
