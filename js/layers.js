/*
 * Painted layers: sprite stacking where the colour lives in the slices.
 *
 * In sprite stacking an object is a pile of flat images, each a little
 * higher than the last; turned together they read as a solid. The look is in
 * the images. Here the images are painted, not drawn by hand:
 *
 *   Volume     the shape: spheres, with a soft union for its surface direction
 *   paints     classes that colour a point of the volume (light, lift, ...),
 *              chained in order: each takes the colour so far and a sample
 *   Slicer     cuts the volume into layers and paints each one once
 *   StackView  draws the painted layers at any turn, every frame
 *
 * Light is baked into the layers in the world's frame, so moving the camera
 * around the pile keeps the lit side where the sun is, for free.
 *
 * This file is the shape (Noise, Volume); js/layers-paint.js, loaded after it, adds the
 * paints, the styles, the Slicer and the StackView. Needs js/stack.js (shapes, camera). The
 * maths has no canvas in it and is tested in scripts/test-layers.mjs.
 */
(function (root) {
    'use strict';
    const S = root.Stack;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const norm = v => { const m = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1; return [v[0] / m, v[1] / m, v[2] / m]; };
    const dist = (x, y, z) => Math.sqrt(x * x + y * y + z * z);      // Math.hypot is several times slower

    // ── Noise ─────────────────────────────────────────────────────────────

    /**
     * Smooth 3D value noise, seeded, summed in octaves (fbm), with its exact
     * gradient. Values lie in [-1, 1]. Fixed in the world, so whatever it
     * roughens belongs to the object and turns with it.
     *
     * `billow` folds each octave, 2|n| - 1: rounded crests with creases
     * between, a cauliflower at every scale, which is how cumulus breaks up.
     * Plain noise pits the surface instead.
     *
     * `lipschitz` bounds how fast it can change per world unit: along x the
     * derivative is fade'(u) times a blend of corner differences, at most
     * 15/8 * 2, so per octave |grad| <= 3.75 * sqrt(3) * frequency (twice
     * that, billowed).
     */
    class Noise {
        constructor({ seed = 1, scale = 20, octaves = 3, gain = 0.5, lacunarity = 2, billow = false } = {}) {
            this.billow = !!billow;
            const r = S.rng(seed * 7919 + 13);
            const p = Array.from({ length: 256 }, (_, i) => i);
            for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t; }
            this.perm = new Uint8Array(512);
            for (let i = 0; i < 512; i++) this.perm[i] = p[i & 255];
            this.vals = new Float64Array(256);
            for (let i = 0; i < 256; i++) this.vals[i] = r() * 2 - 1;
            this.octaves = [];
            let amp = 1, freq = 1 / scale, sum = 0;
            for (let i = 0; i < octaves; i++) { this.octaves.push({ amp, freq, off: i * 31.7 }); sum += amp; amp *= gain; freq *= lacunarity; }
            for (const o of this.octaves) o.amp /= sum;
            this.lipschitz = this.octaves.reduce((a, o) => a + o.amp * o.freq * 3.75 * Math.sqrt(3), 0) * (this.billow ? 2 : 1);
        }
        _v(i, j, k) { const P = this.perm; return this.vals[P[P[P[i & 255] + (j & 255)] + (k & 255)]]; }
        /** One octave at a point (lattice units): [value, d/dx, d/dy, d/dz]. */
        value(x, y, z) {
            const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
            const fx = x - i, fy = y - j, fz = z - k;
            const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), du = 30 * fx * fx * (fx - 1) * (fx - 1);
            const v = fy * fy * fy * (fy * (fy * 6 - 15) + 10), dv = 30 * fy * fy * (fy - 1) * (fy - 1);
            const w = fz * fz * fz * (fz * (fz * 6 - 15) + 10), dw = 30 * fz * fz * (fz - 1) * (fz - 1);
            const a = this._v(i, j, k), b = this._v(i + 1, j, k), c = this._v(i, j + 1, k), d = this._v(i + 1, j + 1, k);
            const e = this._v(i, j, k + 1), f = this._v(i + 1, j, k + 1), g = this._v(i, j + 1, k + 1), h = this._v(i + 1, j + 1, k + 1);
            const k1 = b - a, k2 = c - a, k3 = e - a, k4 = a - b - c + d, k5 = a - c - e + g, k6 = a - b - e + f, k7 = -a + b + c - d + e - f - g + h;
            return [
                a + k1 * u + k2 * v + k3 * w + k4 * u * v + k5 * v * w + k6 * w * u + k7 * u * v * w,
                du * (k1 + k4 * v + k6 * w + k7 * v * w),
                dv * (k2 + k5 * w + k4 * u + k7 * w * u),
                dw * (k3 + k6 * u + k5 * v + k7 * u * v)
            ];
        }
        /** The octaves summed, at a world point: [value, gradient x, y, z] (per world unit). */
        fbm(x, y, z) {
            let s = 0, gx = 0, gy = 0, gz = 0;
            for (const o of this.octaves) {
                const q = this.value(x * o.freq + o.off, y * o.freq + o.off, z * o.freq + o.off);
                if (this.billow) { const sg = q[0] < 0 ? -2 : 2; q[0] = 2 * Math.abs(q[0]) - 1; q[1] *= sg; q[2] *= sg; q[3] *= sg; }
                s += o.amp * q[0]; gx += o.amp * o.freq * q[1]; gy += o.amp * o.freq * q[2]; gz += o.amp * o.freq * q[3];
            }
            return [s, gx, gy, gz];
        }
        /** One octave's value alone, with nothing allocated: the light queries call this millions of times. */
        _scalar(x, y, z) {
            const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
            const fx = x - i, fy = y - j, fz = z - k;
            const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
            const v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
            const w = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
            const P = this.perm, V = this.vals, i0 = i & 255, i1 = (i + 1) & 255, j0 = j & 255, j1 = (j + 1) & 255, k0 = k & 255, k1 = (k + 1) & 255;
            const p0 = P[i0], p1 = P[i1], p00 = P[p0 + j0], p01 = P[p0 + j1], p10 = P[p1 + j0], p11 = P[p1 + j1];
            const x00 = V[P[p00 + k0]] + u * (V[P[p10 + k0]] - V[P[p00 + k0]]);
            const x10 = V[P[p01 + k0]] + u * (V[P[p11 + k0]] - V[P[p01 + k0]]);
            const x01 = V[P[p00 + k1]] + u * (V[P[p10 + k1]] - V[P[p00 + k1]]);
            const x11 = V[P[p01 + k1]] + u * (V[P[p11 + k1]] - V[P[p01 + k1]]);
            const y0 = x00 + v * (x10 - x00), y1 = x01 + v * (x11 - x01);
            return y0 + w * (y1 - y0);
        }
        /** The value alone. */
        at(x, y, z) {
            let s = 0;
            for (const o of this.octaves) {
                const v = this._scalar(x * o.freq + o.off, y * o.freq + o.off, z * o.freq + o.off);
                s += o.amp * (this.billow ? 2 * Math.abs(v) - 1 : v);
            }
            return s;
        }
    }

    // ── Volume ────────────────────────────────────────────────────────────

    /**
     * A shape made of spheres. Inside means inside any sphere (the union), so
     * outlines keep every billow. The surface direction comes from a soft
     * union with blend distance `blend` (world units): 0 lights every sphere
     * on its own, more lets neighbours share one light, as one mass.
     *
     * The soft union is a log-sum-exp minimum of the spheres' distances; its
     * gradient is the weighted average of each sphere's own direction, with
     * weights exp(-(d_i - d_min) / blend).
     *
     * `noise` ({ amount, scale, octaves, seed }) roughens the surface: the
     * signed distance becomes d(p) - amount * fbm(p), pushing the surface out
     * or in by up to `amount`. The outline, the surface direction and every
     * light query below read the same field, so they all agree.
     *
     * The light queries (sunVisibility, occlusion, thickness) walk the
     * signed distance, exact for a union of spheres up to `range`; beyond
     * that they only need to know it is at least `range`.
     */
    class Volume {
        constructor(spheres, { blend = 0, noise = null, range = 24 } = {}) {
            this.spheres = spheres;
            this.blend = blend;
            this.noise = noise && noise.amount ? new Noise(noise) : null;
            this.amount = this.noise ? noise.amount : 0;
            // How fast the signed distance can change per unit: 1, plus the noise's share.
            this.lipschitz = 1 + this.amount * (this.noise ? this.noise.lipschitz : 0);
            this.range = range;
            let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, top = 0, big = 0;
            for (const s of spheres) {
                x0 = Math.min(x0, s.x - s.r); x1 = Math.max(x1, s.x + s.r);
                z0 = Math.min(z0, s.z - s.r); z1 = Math.max(z1, s.z + s.r);
                top = Math.max(top, s.y + s.r); big = Math.max(big, s.r);
            }
            const a = this.amount;
            x0 -= a; x1 += a; z0 -= a; z1 += a; top += a;
            this.bounds = { x0, x1, z0, z1, top, radius: Math.max(Math.hypot(x0, z0), Math.hypot(x1, z1), Math.hypot(x0, z1), Math.hypot(x1, z0)) };
            // Grids, so each point only looks at spheres near it. A sphere is
            // filed under every cell within its radius plus a reach.
            this.reach = blend * 5 + a;      // blend weights past blend*5 are under 1%
            this.cell = Math.max(8, big / 2);
            this.grid = this._file(this.reach);
            this._solid = this._file(a);     // for inside and depth: only spheres that can contain the point
            this._far = null;                // for distances up to `range`: built when first needed
            this._ds = new Float64Array(64);  // scratch for normal()
        }
        _file(reach) {
            const grid = new Map();
            for (const s of this.spheres) {
                const e = s.r + reach;
                const [a0, b0, c0] = this._cellOf(s.x - e, s.y - e, s.z - e), [a1, b1, c1] = this._cellOf(s.x + e, s.y + e, s.z + e);
                for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) for (let c = c0; c <= c1; c++) {
                    const k = this._key(a, b, c);
                    let list = grid.get(k);
                    if (!list) grid.set(k, list = []);
                    list.push(s);
                }
            }
            return grid;
        }
        _cellOf(x, y, z) { return [Math.floor(x / this.cell), Math.floor(y / this.cell), Math.floor(z / this.cell)]; }
        _key(a, b, c) { return (a + 512) * 1048576 + (b + 512) * 1024 + (c + 512); }
        near(x, y, z) { const [a, b, c] = this._cellOf(x, y, z); return this.grid.get(this._key(a, b, c)) || []; }
        _nearSolid(x, y, z) { const [a, b, c] = this._cellOf(x, y, z); return this._solid.get(this._key(a, b, c)) || []; }
        _nearFar(x, y, z) {
            if (!this._far) this._far = this._file(this.range + this.amount);
            const [a, b, c] = this._cellOf(x, y, z);
            return this._far.get(this._key(a, b, c)) || [];
        }

        /** The sphere a point is in, if any (the one it is deepest inside). */
        inside(x, y, z) { return this.depth(x, y, z) > 0 ? this._deepest : null; }

        /**
         * How far inside the volume a point is at least: the depth below the
         * surface of the sphere it is deepest in, plus the noise (0 or less:
         * outside). The true distance to the surface is never less than this.
         */
        depth(x, y, z) {
            let bd = -Infinity, best = null;
            for (const s of this._nearSolid(x, y, z)) {
                const d = s.r - dist(x - s.x, y - s.y, z - s.z);
                if (d > bd) { bd = d; best = s; }
            }
            if (!best) { this._deepest = null; return 0; }
            if (this.noise) bd += this.amount * this.noise.at(x, y, z);
            this._deepest = bd > 0 ? best : null;
            return bd;
        }

        /**
         * Signed distance to the surface (negative inside): exact for the
         * spheres up to `range` and capped there, then roughened by the noise.
         * Step along a ray by distance / lipschitz and you never step through it.
         */
        distance(x, y, z) {
            let d = this.range;
            for (const s of this._nearFar(x, y, z)) {
                const e = dist(x - s.x, y - s.y, z - s.z) - s.r;
                if (e < d) d = e;
            }
            return this.noise ? d - this.amount * this.noise.at(x, y, z) : d;
        }

        /**
         * How far a ray can move from a point without passing through the
         * surface: a lower bound on the distance. The noise moves the surface
         * by at most `amount`, so away from it the spheres' own distance less
         * `amount` is safe, and needs no noise; near it, the distance over
         * its lipschitz bound. Negative only inside.
         */
        _safe(x, y, z) {
            let d = this.range;
            for (const s of this._nearFar(x, y, z)) {
                const e = dist(x - s.x, y - s.y, z - s.z) - s.r;
                if (e < d) d = e;
            }
            if (!this.noise) return d;
            const a = this.amount;
            return d > 2 * a ? d - a : (d - a * this.noise.at(x, y, z)) / this.lipschitz;
        }

        /**
         * Unit surface direction at a point: the gradient of the union's
         * distance, min_i d_i, softened, minus the noise's gradient. The soft
         * minimum's gradient is the average of each sphere's own direction
         * weighted by exp(-(d_i - d_min) / blend); as blend -> 0 it is the
         * deepest sphere's.
         */
        normal(x, y, z) {
            const list = this.near(x, y, z), m = list.length;
            if (!m) return [0, 1, 0];
            // Plain loops, no closures: this runs for every painted texel.
            const ds = this._ds.length >= m ? this._ds : (this._ds = new Float64Array(m * 2));
            let dmin = Infinity, best = list[0];
            for (let i = 0; i < m; i++) {
                const s = list[i], e = dist(x - s.x, y - s.y, z - s.z);
                ds[i] = e;
                if (e - s.r < dmin) { dmin = e - s.r; best = s; }
            }
            let n;
            if (!(this.blend > 0)) n = norm([x - best.x, y - best.y, z - best.z]);
            else {
                let nx = 0, ny = 0, nz = 0;
                for (let i = 0; i < m; i++) {
                    const s = list[i], e = ds[i], w = Math.exp(-(e - s.r - dmin) / this.blend) / (e || 1);
                    nx += w * (x - s.x); ny += w * (y - s.y); nz += w * (z - s.z);
                }
                n = norm([nx, ny, nz]);
            }
            if (!this.noise) return n;
            const g = this.noise.fbm(x, y, z), a = this.amount;
            return norm([n[0] - a * g[1], n[1] - a * g[2], n[2] - a * g[3]]);
        }

        /**
         * How much a point sits where billows meet, at scale k: (d_min -
         * softmin_k) / k = log sum_i exp(-(d_i - d_min) / k). 0 where one
         * sphere alone is near, log(m) at a seam of m equally near ones.
         */
        crease(x, y, z, k) {
            const list = this.near(x, y, z);
            let dmin = Infinity;
            const ds = list.map(s => { const d = dist(x - s.x, y - s.y, z - s.z) - s.r; if (d < dmin) dmin = d; return d; });
            let sum = 0;
            for (const d of ds) sum += Math.exp(-(d - dmin) / k);
            return list.length ? Math.log(sum) : 0;
        }

        /** Outside the box the volume lives in? A straight ray that leaves it never comes back. */
        _gone(x, y, z) {
            const B = this.bounds;
            return y > B.top || y < -1 || x < B.x0 || x > B.x1 || z < B.z0 || z > B.z1;
        }

        /**
         * Cast shadow: how much of the sun reaches a point, 0 (blocked) to 1.
         * From the point, walk out of the volume toward the sun, then go on by
         * sphere tracing: if the ray meets the volume again, something else is
         * in the way. The closest miss on the way sets a soft edge,
         * min(softness * distance / travelled): the penumbra of a sun that is
         * not a point. `bias` skips the surface the ray leaves from.
         */
        sunVisibility(x, y, z, sun, { softness = 8, bias = 2, steps = 96 } = {}) {
            const L = norm(sun), lip = this.lipschitz;
            let t = 0, d = this.distance(x, y, z);
            for (let i = 0; d < 0 && i < 64; i++) {
                t += Math.max(-d / lip, 0.25);
                d = this.distance(x + L[0] * t, y + L[1] * t, z + L[2] * t);
            }
            const t0 = t + bias;
            let res = 1;
            t = t0;
            for (let i = 0; i < steps; i++) {
                const qx = x + L[0] * t, qy = y + L[1] * t, qz = z + L[2] * t;
                if (this._gone(qx, qy, qz)) break;
                // The field controls visibility; its Lipschitz bound controls
                // only travel. Using the smaller safe step as clearance makes
                // rough surfaces falsely dark even when the sun ray is open.
                const h = this.distance(qx, qy, qz);
                if (h < 0.05) return 0;
                res = Math.min(res, softness * h / (t - t0 + bias));
                // h - 2*amount is also safe: the noise at either end can
                // differ by at most 2*amount. It avoids tiny steps far away.
                t += clamp(Math.max(h / lip, h - 2 * this.amount), 0.5, 24);
            }
            const v = clamp(res, 0, 1);
            return v * v * (3 - 2 * v);
        }

        /**
         * Ambient occlusion: how much open sky a point on the surface sees, 0
         * to 1. Step out along the surface direction; wherever the volume is
         * nearer than the distance stepped, something hems the point in:
         * 1 - sum w_i max(0, h_i - d_i) / sum w_i h_i, nearer steps weighted
         * more. Exactly 1 on the open side of a lone sphere.
         */
        occlusion(x, y, z, n, { step = 4, samples = 5, falloff = 0.75 } = {}) {
            const out = Math.max(0, -this.distance(x, y, z));      // from just under the surface, onto it
            const px = x + n[0] * out, py = y + n[1] * out, pz = z + n[2] * out;
            let lost = 0, all = 0, w = 1;
            for (let i = 1; i <= samples; i++) {
                const h = step * i;
                const d = this.distance(px + n[0] * h, py + n[1] * h, pz + n[2] * h);
                lost += w * Math.max(0, h - d); all += w * h; w *= falloff;
            }
            return clamp(1 - lost / all, 0, 1);
        }

        /**
         * How much of the volume lies between a point and a direction (the
         * sun): the length of the ray that is inside, stepping `step` units
         * while inside and skipping empty space by its distance.
         */
        thickness(x, y, z, dir, { step = 2, reach = 160 } = {}) {
            const L = norm(dir), lip = this.lipschitz;
            let t = 0, inside = 0;
            while (t < reach) {
                const qx = x + L[0] * t, qy = y + L[1] * t, qz = z + L[2] * t;
                if (t > 0 && this._gone(qx, qy, qz)) break;
                const d = this._safe(qx, qy, qz);
                if (d < 0) { inside += step; t += step; } else t += Math.max(d, step);
            }
            return inside;
        }
    }

    root.Layers = { Noise, Volume };   // layers-paint.js adds the rest
})(typeof window !== 'undefined' ? window : globalThis);
