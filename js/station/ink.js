// A small ink projector: the station is drawn in perspective, but as a drawing, never shaded.
// Every face is a flat fill of paper (or wash, or glass, or ink) outlined in ink; things are
// put in order back to front (a painter's order), long things cut into pieces along the line so
// the order holds along them. Metres throughout: the track runs along x, up is y, and the
// platform is on the +z side.

export const P = (x, y, z) => ({ x, y, z });
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const norm = a => { const l = Math.hypot(a.x, a.y, a.z) || 1; return { x: a.x / l, y: a.y / l, z: a.z / l }; };
export const lerp = (a, b, t) => a + (b - a) * t;
export const lerpP = (a, b, t) => P(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t));

/** The ink names a face can be filled or drawn with; the page turns them into colours (light or dark). */
export const INKS = ['paper', 'ink', 'soft', 'faint', 'accent', 'glass', 'wash', 'dark', 'none'];

/**
 * A camera at `C`, looking at `T`, with a horizontal field of view `fov` (degrees), on a
 * frame `W` × `H` px. `roll` tips the picture (radians), for the sway of a moving train.
 */
export function camera(C, T, fov, W, H, roll = 0) {
    const f = norm(sub(T, C));
    let r = norm(cross(f, P(0, 1, 0)));
    let u = cross(r, f);
    if (roll) { const c = Math.cos(roll), s = Math.sin(roll); [r, u] = [P(r.x * c + u.x * s, r.y * c + u.y * s, r.z * c + u.z * s), P(u.x * c - r.x * s, u.y * c - r.y * s, u.z * c - r.z * s)]; }
    // The field of view is across a frame as wide as 16:10 at this height, at the least; a tall
    // phone's frame is taken as nearly square, so it loses some of the sides but keeps the middle.
    const F = (Math.max(W, H * (W >= H ? 1.6 : 0.95)) / 2) / Math.tan((fov * Math.PI) / 360);
    return {
        C, W, H, F,
        view: p => { const d = sub(p, C); return { x: dot(d, r), y: dot(d, u), z: dot(d, f) }; },
        to2: v => [W / 2 + (v.x / v.z) * F, H / 2 - (v.y / v.z) * F]
    };
}
export const NEAR = 0.12;
/** Where a world point lands on the frame, or null if it's behind the camera. */
export const at2 = (cam, p) => { const v = cam.view(p); return v.z > NEAR ? cam.to2(v) : null; };

function clip(vs) {
    const out = [];
    for (let i = 0; i < vs.length; i++) {
        const a = vs[i], b = vs[(i + 1) % vs.length], ai = a.z >= NEAR, bi = b.z >= NEAR;
        if (ai) out.push(a);
        if (ai !== bi) { const t = (NEAR - a.z) / (b.z - a.z); out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: NEAR }); }
    }
    return out;
}
const centre = ps => { let x = 0, y = 0, z = 0; for (const p of ps) { x += p.x; y += p.y; z += p.z; } return P(x / ps.length, y / ps.length, z / ps.length); };

/**
 * A scene: polygons (filled and inked) and lines. A face with `n` (its outward normal) is
 * only drawn from the front. `ground` things are drawn before everything else, `top` ones after.
 */
export function Scene() {
    const items = [];
    const S = {
        items,
        poly(ps, st = {}) { const it = { ps, ...st }; items.push(it); return it; },
        line(a, b, st = {}) { const it = { ps: [a, b], line: true, ...st }; items.push(it); return it; },
        /** A box from x0..x1, y0..y1, z0..z1, cut into `seg` pieces along x. `st['+z']` styles one side. */
        box(x0, x1, y0, y1, z0, z1, st = {}, seg = 1) {
            const faces = { '+z': [], '-z': [], '+y': [], '-y': [], '+x': [], '-x': [] };
            for (let i = 0; i < seg; i++) {
                const a = x0 + ((x1 - x0) * i) / seg, b = x0 + ((x1 - x0) * (i + 1)) / seg;
                const f = (k, ps, n) => faces[k].push(S.poly(ps, { n, ...st, ...(st[k] || {}) }));
                f('+z', [P(a, y0, z1), P(b, y0, z1), P(b, y1, z1), P(a, y1, z1)], P(0, 0, 1));
                f('-z', [P(a, y0, z0), P(a, y1, z0), P(b, y1, z0), P(b, y0, z0)], P(0, 0, -1));
                f('+y', [P(a, y1, z0), P(a, y1, z1), P(b, y1, z1), P(b, y1, z0)], P(0, 1, 0));
                if (st.under) f('-y', [P(a, y0, z0), P(b, y0, z0), P(b, y0, z1), P(a, y0, z1)], P(0, -1, 0));
                if (i === 0) f('-x', [P(a, y0, z0), P(a, y0, z1), P(a, y1, z1), P(a, y1, z0)], P(-1, 0, 0));
                if (i === seg - 1) f('+x', [P(b, y0, z0), P(b, y1, z0), P(b, y1, z1), P(b, y0, z1)], P(1, 0, 0));
            }
            return faces;
        },
        /**
         * A flat mark on one side of a box (a window, a door, the stripe): drawn just after the
         * piece of that side it lies on. u runs along the side (x, or z on an end), v is up (or z on top).
         */
        decal(faces, side, u0, u1, v0, v1, st = {}, order = 1) {
            const list = faces[side], along = side === '+z' || side === '-z' || side === '+y';
            const cu = (u0 + u1) / 2;
            const base = along ? list.find(f => { let lo = Infinity, hi = -Infinity; for (const p of f.ps) { lo = Math.min(lo, p.x); hi = Math.max(hi, p.x); } return cu >= lo - 1e-6 && cu <= hi + 1e-6; }) : list[0];
            if (!base) return null;
            const at = base.ps[0];
            const q = side === '+z' || side === '-z' ? (u, v) => P(u, v, at.z) : side === '+y' ? (u, v) => P(u, at.y, v) : (u, v) => P(at.x, v, u);
            const ps = side === '-z' || side === '+x' ? [q(u0, v0), q(u0, v1), q(u1, v1), q(u1, v0)] : [q(u0, v0), q(u1, v0), q(u1, v1), q(u0, v1)];
            return S.poly(ps, { on: base, order, n: base.n, ...st });
        }
    };
    return S;
}

/**
 * Draws scenes on a 2D context, as seen by `cam`, back to front. `colour(name)` turns an ink's
 * name into a colour; `weight` scales every line (a phone's frame is smaller than a desk's).
 * `far` leaves out what's further than that (in metres), so a long line costs only what's seen.
 */
export function draw(g, scenes, cam, colour, { weight = 1, far = 400 } = {}) {
    const out = [], byItem = new Map();
    for (const scene of scenes) for (const it of scene.items) {
        const c = it.c || (it.c = centre(it.ps));
        if (it.n && dot(it.n, sub(c, cam.C)) >= 0) continue;
        const vc = cam.view(c);
        if (vc.z > far || vc.z < -40) continue;
        const v = it.ps.map(cam.view);
        let pts;
        if (it.line) {
            const [a, b] = v;
            if (a.z < NEAR && b.z < NEAR) continue;
            if (a.z < NEAR || b.z < NEAR) {
                const t = (NEAR - a.z) / (b.z - a.z), m = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: NEAR };
                pts = (a.z < NEAR ? [m, b] : [a, m]).map(cam.to2);
            } else pts = v.map(cam.to2);
        } else {
            const cv = clip(v);
            if (cv.length < 3) continue;
            pts = cv.map(cam.to2);
        }
        const p = { it, pts, depth: vc.z };
        byItem.set(it, p); out.push(p);
    }
    for (const p of out) if (p.it.on) { const b = byItem.get(p.it.on); p.depth = b ? b.depth : -1; if (!b) p.skip = true; }
    const layer = it => (it.ground ? 0 : it.top ? 2 : 1);
    out.sort((a, b) => layer(a.it) - layer(b.it) || b.depth - a.depth || (a.it.order || 0) - (b.it.order || 0));
    g.lineJoin = 'round'; g.lineCap = 'round';
    for (const { it, pts, skip, depth } of out) {
        if (skip) continue;
        g.beginPath();
        g.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
        const stroke = it.stroke === undefined ? 'ink' : it.stroke;
        g.setLineDash(it.dash ? it.dash.map(d => d * weight) : []);
        if (!it.line) {
            g.closePath();
            const fill = it.fill || 'paper';
            if (fill !== 'none') { g.fillStyle = colour(fill); g.fill(); }
        }
        // A dot with a `size` (in metres) is as big as that at its distance, between `min` and `w` px.
        const lw = it.size ? Math.min(it.w ?? 9, Math.max(it.min ?? 1, (it.size * cam.F) / Math.max(depth, NEAR))) : it.w ?? 1;
        if (stroke && stroke !== 'none') { g.strokeStyle = colour(stroke); g.lineWidth = lw * weight; g.stroke(); }
    }
    g.setLineDash([]);
}

/** Eases: in and out, and out only (an arrival). */
export const ease = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
export const easeOut = t => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - (1 - t) ** 3);
export const easeIn = t => (t <= 0 ? 0 : t >= 1 ? 1 : t ** 2);
