// Paths for the manga engine: read SVG-style path data, flatten its curves into points,
// and lay those points out evenly along the line, so a pen can follow them at a steady pace.
// Plain geometry, no drawing: the tests (scripts/test-manga.mjs) run it without a browser.
//
//   const subpaths = parse('M 0 0 C 10 -20 30 -20 40 0');
//   const line = resample(flatten(subpaths[0]), 2);   // a point every 2 px, each with its tangent

/** Reads path data (M L H V C S Q Z, absolute or relative) into subpaths of cubic segments. */
export function parse(d) {
    const tokens = String(d).match(/[MmLlHhVvCcSsQqZz]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) || [];
    const subpaths = [];
    let i = 0, cmd = '', cur = [0, 0], start = [0, 0], prevCtrl = null, sub = null;
    const num = () => Number(tokens[i++]);
    const isCmd = t => /^[A-Za-z]$/.test(t);
    const add = (a, b, c) => { sub.segs.push([cur, a, b, c]); cur = c; };
    const line = to => add(lerp(cur, to, 1 / 3), lerp(cur, to, 2 / 3), to);
    while (i < tokens.length) {
        if (isCmd(tokens[i])) cmd = tokens[i++];
        const rel = cmd === cmd.toLowerCase(), o = rel ? cur : [0, 0], C = cmd.toUpperCase();
        const pt = () => { const x = num(), y = num(); return [o[0] + x, o[1] + y]; };
        if (C === 'M') { cur = pt(); start = cur; sub = { segs: [], closed: false }; subpaths.push(sub); cmd = rel ? 'l' : 'L'; prevCtrl = null; continue; }
        if (!sub) { sub = { segs: [], closed: false }; subpaths.push(sub); }
        if (C === 'Z') { if (dist(cur, start) > 1e-9) line(start); sub.closed = true; cur = start; prevCtrl = null; sub = null; continue; }
        if (C === 'L') { line(pt()); prevCtrl = null; }
        else if (C === 'H') { const x = num(); line([rel ? cur[0] + x : x, cur[1]]); prevCtrl = null; }
        else if (C === 'V') { const y = num(); line([cur[0], rel ? cur[1] + y : y]); prevCtrl = null; }
        else if (C === 'C') { const a = pt(), b = pt(), c = pt(); add(a, b, c); prevCtrl = b; }
        else if (C === 'S') { const a = prevCtrl ? [2 * cur[0] - prevCtrl[0], 2 * cur[1] - prevCtrl[1]] : cur, b = pt(), c = pt(); add(a, b, c); prevCtrl = b; }
        else if (C === 'Q') { const q = pt(), c = pt(); add(lerp(cur, q, 2 / 3), lerp(c, q, 2 / 3), c); prevCtrl = null; }
        else throw new Error(`path command ${cmd} isn't supported`);
    }
    return subpaths.filter(s => s.segs.length);
}

export const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** A point on a cubic segment at t. */
export function cubic([p0, p1, p2, p3], t) {
    const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
    return [a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]];
}

/** Flattens a subpath into points, splitting each curve until it lies within `tol` px of its chord. */
export function flatten({ segs, closed }, tol = 0.15) {
    const out = [segs[0][0]];
    const flat = s => {
        // How far the control points stray from the straight line between the ends.
        const [p0, p1, p2, p3] = s, dx = p3[0] - p0[0], dy = p3[1] - p0[1], L = Math.hypot(dx, dy) || 1e-9;
        const off = p => Math.abs((p[0] - p0[0]) * dy - (p[1] - p0[1]) * dx) / L;
        return Math.max(off(p1), off(p2)) <= tol;
    };
    const split = (s, depth) => {
        if (depth > 16 || flat(s)) { out.push(s[3]); return; }
        const [p0, p1, p2, p3] = s, a = lerp(p0, p1, 0.5), b = lerp(p1, p2, 0.5), c = lerp(p2, p3, 0.5), ab = lerp(a, b, 0.5), bc = lerp(b, c, 0.5), m = lerp(ab, bc, 0.5);
        split([p0, a, ab, m], depth + 1); split([m, bc, c, p3], depth + 1);
    };
    for (const s of segs) split(s, 0);
    out.closed = !!closed;
    return out;
}

/** The length of a run of points. */
export function length(pts) { let L = 0; for (let i = 1; i < pts.length; i++) L += dist(pts[i - 1], pts[i]); return L; }

/**
 * Lays points out every `step` px along the line, each with its tangent (tx, ty) and how far
 * along the line it is (u, 0 to 1). The ends are kept exactly.
 */
export function resample(pts, step = 1.5) {
    const L = length(pts), n = Math.max(2, Math.round(L / step) + 1), out = [];
    let seg = 1, walked = 0;
    for (let k = 0; k < n; k++) {
        const target = (k / (n - 1)) * L;
        while (seg < pts.length - 1 && walked + dist(pts[seg - 1], pts[seg]) < target) { walked += dist(pts[seg - 1], pts[seg]); seg++; }
        const a = pts[seg - 1], b = pts[seg], d = dist(a, b) || 1e-9, t = Math.min(1, Math.max(0, (target - walked) / d));
        out.push({ x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, u: L ? target / L : 0 });
    }
    // Tangents from the neighbours: smooth along the line, wrapped round on a closed one.
    const closed = !!pts.closed && n > 2;
    for (let k = 0; k < n; k++) {
        const prev = out[k > 0 ? k - 1 : closed ? n - 2 : 0], next = out[k < n - 1 ? k + 1 : closed ? 1 : n - 1];
        let tx = next.x - prev.x, ty = next.y - prev.y; const d = Math.hypot(tx, ty) || 1; tx /= d; ty /= d;
        out[k].tx = tx; out[k].ty = ty;
    }
    out.length = n; out.closed = closed; out.total = L;
    return out;
}
