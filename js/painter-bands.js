/*
 * painter-bands.js — Painter's banded clouds: grown as convection builds a cumulus, then painted
 * as a background painter paints one, tone by tone, each band a copy of the outline, shifted.
 *
 * Part of js/painter.js: load it after that file. It adds its pieces to `Painter`.
 */
(function () {
    'use strict';
    const { rng, noise2D, layer, blur, grain, wobblyCircle, lerp, clamp } = window.Painter;

    // ── Banded clouds: painted as shapes, not lit ───────────────────────
    //
    // A background painter does not light a cloud; they paint it. The outline
    // goes down first, then each tone as a shape that follows that outline,
    // shifted away from the sun. So here: a cloud is a set of lobes, each a
    // bumpy outline, and every tone of a lobe is a copy of its outline,
    // offset. The bands come out parallel and scalloped, crisp, and never
    // blotchy, because nothing is thresholded.

    /**
     * Grows a cumulus the way convection builds one. Big lobes sit along the
     * base; from the middle ones a stem of lobes climbs, leaning, each a little
     * smaller than the one below; side lobes bud off the stem; the top spreads.
     * Every lobe is then covered in billows on its upper surface, and those in
     * smaller ones: bumps on bumps.
     *
     * @returns {Array} lobes, back to front: { x, y, r, bumps: [{x, y, r}] }
     */
    function growCloud(r, {
        cx, baseY, width, height,
        lean = 0.12, baseLobes = 5, stems = 2, branch = 0.7,
        bumps = 8, subBumps = 4, minR = 3
    }) {
        const lobes = [];
        const top = baseY - height;
        // The base: a row of broad lobes, biggest in the middle.
        const base = [];
        for (let i = 0; i < baseLobes; i++) {
            const s = baseLobes === 1 ? 0.5 : i / (baseLobes - 1);
            const R = width * (0.16 + r() * 0.07) * (1 - Math.abs(s - 0.5) * 0.55);
            base.push({ x: cx + (s - 0.5) * width * 0.8 + (r() - 0.5) * width * 0.06, y: baseY - R * 0.75, r: R, stem: false });
        }
        lobes.push(...base);
        // Stems climb from the middle of the base.
        const order = base.slice().sort((a, b) => Math.abs(a.x - cx) - Math.abs(b.x - cx));
        for (let k = 0; k < stems; k++) {
            let L = order[k % order.length];
            let ang = -Math.PI / 2 + lean * (k ? -0.8 : 1) + (r() - 0.5) * 0.3;
            const stop = k === 0 ? top : baseY - height * (0.4 + r() * 0.2);
            const aim = -Math.PI / 2 + lean * (k ? -0.6 : 0.5);
            while (L.y - L.r > stop && L.r > minR * 4) {
                ang = ang * 0.55 + aim * 0.45 + (r() - 0.5) * 0.45;
                // Big, uneven steps: a few heavy masses, not a stack of matching tiers.
                const R = L.r * (0.84 + r() * 0.26);
                const d = L.r * (0.72 + r() * 0.3);
                const c = { x: L.x + Math.cos(ang) * d, y: L.y + Math.sin(ang) * d, r: R, stem: true };
                lobes.push(c);
                // Side lobes bud off the stem.
                if (r() < branch) {
                    const side = r() < 0.5 ? -1 : 1;
                    const br = R * (0.6 + r() * 0.3);
                    lobes.push({ x: c.x + side * (R * (0.8 + r() * 0.25)), y: c.y + R * (0.1 + r() * 0.3), r: br, stem: false });
                }
                L = c;
            }
            // The crown spreads sideways at the top.
            const crown = 2 + Math.floor(r() * 2);
            for (let j = 0; j < crown; j++) {
                const side = j % 2 ? 1 : -1;
                lobes.push({ x: L.x + side * L.r * (0.75 + r() * 0.45), y: L.y + L.r * (0.05 + r() * 0.3), r: L.r * (0.7 + r() * 0.35), stem: false });
            }
        }
        // Billows over each lobe's upper surface, and smaller billows on those.
        for (const L of lobes) {
            L.bumps = [];
            const n = Math.round(bumps * (0.7 + r() * 0.6));
            for (let i = 0; i < n; i++) {
                const a = -Math.PI * (-0.12 + 1.24 * ((i + r() * 0.8) / n));
                const br = L.r * (0.2 + r() * 0.16);
                const d = L.r * (0.8 + r() * 0.1);
                const b = { x: L.x + Math.cos(a) * d, y: L.y + Math.sin(a) * d, r: br };
                L.bumps.push(b);
                if (br < minR * 3) continue;
                const m = Math.round(subBumps * (0.6 + r() * 0.8));
                for (let j = 0; j < m; j++) {
                    const a2 = a + (r() - 0.5) * 2.2;
                    if (Math.sin(a2) > 0.35) continue;          // only on the top side
                    L.bumps.push({ x: b.x + Math.cos(a2) * br * 0.85, y: b.y + Math.sin(a2) * br * 0.85, r: br * (0.3 + r() * 0.2) });
                }
            }
        }
        // Back to front: higher lobes are further away, lower ones overlap them.
        lobes.sort((a, b) => (a.y + a.r * 0.3) - (b.y + b.r * 0.3));
        return lobes;
    }

    /** One lobe's outline as a Path2D: its circle and all its billows. */
    function lobePath(L, n, wobble, seed) {
        const path = new Path2D();
        wobblyCircle(path, L.x, L.y, L.r, n, wobble, seed, 2.2);
        L.bumps.forEach((b, i) => wobblyCircle(path, b.x, b.y, b.r, n, wobble * 1.5, seed + i * 1.3, 3));
        return path;
    }

    /**
     * Paints a grown cloud.
     *
     * style:
     *   tones      light to dark, e.g. ['#fff', '#d8e6fb', '#a9c8f5', '#7aa9ef', '#4f8de8']
     *   offsets    how far each darker tone's copy of the outline is shifted, as
     *              a fraction of the lobe's radius (one fewer than tones)
     *   shift      direction the bands move: away from the sun, e.g. [0.35, 1]
     *   jitter     per-lobe randomness in the offsets (0..1)
     *   haze       optional { color, amount }: higher (farther) lobes fade toward
     *              this colour, up to `amount`, so every lobe has its own shade
     *   bounce     optional { tone, offset }: light reflected up into the deepest
     *              part of each shadow, as one more band past the last offset
     *   light      how strongly one sun shapes the whole cloud: lobes toward
     *              it and higher up keep wider light bands (0 = every lobe alike)
     *   wobble     how far outlines stray from true circles (fraction of radius)
     *   cast       optional drop shadow each lobe throws on those behind it:
     *              { color, blur, x, y } (blur and offsets in px)
     *   ink        optional outline: { color, width } (width as fraction of radius)
     *   bandInk    optional thin line along each band edge: { color, width }
     *   flatBase   y below which nothing is painted (the cloud's base), with a
     *              gentle wave
     *   texture    optional canvas laid over the cloud with 'overlay'
     *   textureAlpha
     *   soften     optional blur radius (px) mixed in at softenMix, for
     *              painted rather than cut edges
     *
     * @returns {{canvas, x, y, w, h}}
     */
    function paintCloud(lobes, style, { dpr = 1, seed = 1 } = {}) {
        const {
            tones, offsets, shift = [0.35, 1], jitter = 0.4, wobble = 0.03, light = 0.55,
            haze = null, bounce = null,
            cast = null, ink = null, bandInk = null, flatBase = null,
            texture = null, textureAlpha = 0.5, soften = 0, softenMix = 0.5
        } = style;
        const n = noise2D(seed);
        const rnd = rng(seed * 13 + 7);
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (const L of lobes) {
            for (const c of [L, ...L.bumps]) {
                minX = Math.min(minX, c.x - c.r); maxX = Math.max(maxX, c.x + c.r);
                minY = Math.min(minY, c.y - c.r); maxY = Math.max(maxY, c.y + c.r);
            }
        }
        if (flatBase != null) maxY = Math.min(maxY, flatBase + 4);
        const pad = 12 + (cast ? cast.blur * 2 : 0);
        const K = layer(maxX - minX + pad * 2, maxY - minY + pad * 2, dpr);
        const g = K.g;
        g.translate(pad - minX, pad - minY);
        if (flatBase != null) {
            g.beginPath();
            g.moveTo(minX - pad, minY - pad);
            g.lineTo(maxX + pad, minY - pad);
            for (let i = 32; i >= 0; i--) {
                const x = lerp(minX - pad, maxX + pad, i / 32);
                g.lineTo(x, flatBase + (n(x * 0.02, 5, 2) - 0.5) * 6);
            }
            g.closePath();
            g.clip();
        }
        let scratch = null;
        function silhouette(path, color, width, dx = 0, dy = 0, clipTo = null) {
            if (!scratch) scratch = layer(K.w, K.h, dpr);
            const sg = scratch.g;
            sg.setTransform(1, 0, 0, 1, 0, 0);
            sg.clearRect(0, 0, scratch.canvas.width, scratch.canvas.height);
            sg.setTransform(dpr, 0, 0, dpr, 0, 0);
            sg.translate(pad - minX + dx, pad - minY + dy);
            sg.lineJoin = 'round';
            sg.strokeStyle = color;
            sg.lineWidth = width * 2;
            sg.stroke(path);
            sg.globalCompositeOperation = 'destination-out';
            sg.fill(path);
            sg.globalCompositeOperation = 'source-over';
            g.save();
            if (clipTo) g.clip(clipTo);
            g.setTransform(1, 0, 0, 1, 0, 0);
            g.drawImage(scratch.canvas, 0, 0);
            g.restore();
        }
        const sl = Math.hypot(shift[0], shift[1]);
        const sx = shift[0] / sl, sy = shift[1] / sl;
        const ccx = (minX + maxX) / 2, ccy = (minY + maxY) / 2;
        const hw = (maxX - minX) / 2, hh = (maxY - minY) / 2;
        function sunlit(L) {
            const toward = -((L.x - ccx) / hw) * sx * light;          // the side the sun is on
            const up = ((ccy - L.y) / hh) * light * 0.8;               // tops catch more of it
            return clamp(1 + toward + up, 0.45, 1.9);
        }

        const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
        const mix = (a, b, t) => '#' + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');

        lobes.forEach((L, li) => {
            const path = lobePath(L, n, wobble, seed * 7 + li * 3.1);
            // Distance haze: the higher a lobe, the further away, the more it
            // takes on the colour of the air.
            const far = clamp((maxY - L.y) / Math.max(1, maxY - minY), 0, 1);
            const hz = haze ? haze.amount * Math.pow(far, 1.3) : 0;
            const T = hz ? tones.map(c => mix(c, haze.color, hz)) : tones;
            if (cast) {
                g.save();
                g.shadowColor = cast.color;
                g.shadowBlur = cast.blur * dpr;
                g.shadowOffsetX = cast.x * dpr;
                g.shadowOffsetY = cast.y * dpr;
                g.fillStyle = tones[tones.length - 1];
                g.fill(path);
                g.restore();
            }
            g.save();
            g.clip(path);
            g.fillStyle = T[0];
            g.fill(path);
            const jit = (1 + (rnd() - 0.5) * 2 * jitter) * sunlit(L);
            offsets.forEach((o, i) => {
                const d = o * L.r * jit;
                g.save();
                g.translate(sx * d, sy * d);
                g.fillStyle = T[i + 1];
                g.fill(path);
                g.restore();
            });
            if (bounce) {
                const d = bounce.offset * L.r * jit;
                g.save();
                g.translate(sx * d, sy * d);
                g.fillStyle = hz ? mix(bounce.tone, haze.color, hz) : bounce.tone;
                g.fill(path);
                g.restore();
            }
            g.restore();
            if (bandInk) {
                offsets.forEach(o => {
                    const d = o * L.r * jit;
                    silhouette(path, bandInk.color, bandInk.width, sx * d, sy * d, path);
                });
            }
            if (ink) silhouette(path, ink.color, Math.max(0.8, ink.width * Math.sqrt(L.r)));
        });

        if (soften > 0) {
            const b = blur(K.canvas, soften * dpr);
            g.save();
            g.setTransform(1, 0, 0, 1, 0, 0);
            g.globalAlpha = softenMix;
            g.globalCompositeOperation = 'source-atop';
            g.drawImage(b, 0, 0);
            g.restore();
        }
        if (texture) {
            g.setTransform(1, 0, 0, 1, 0, 0);
            grain(g, texture, K.canvas.width, K.canvas.height, { alpha: textureAlpha, mode: 'overlay' });
        }
        return { canvas: K.canvas, x: minX - pad, y: minY - pad, w: K.w, h: K.h };
    }

    Object.assign(window.Painter, { growCloud, paintCloud });
})();
