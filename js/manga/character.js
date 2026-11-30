// The character (studio/manga.html?show=character), drawn as ink on paper. For now, only the
// hair: black hair inked the way an inker lays it in, every strand a pen stroke.
//
// The head is a rounded form turned a little to our left. Strands grow from the crown and run
// over it, gathering into locks that come to points; the bangs stop above the brows, the sides
// fall past the ears, the back to the nape. Where the light catches the curve of the head the
// pen lifts: strokes from the crown stop short of the shine, strokes from the tips run up into
// it, each at its own place, so the white left between them is the gloss.
import { sheet, pull, show } from './ink.js?v=b6c329ddce';

function rng(seed) {
    let a = (seed * 2654435761) >>> 0;
    return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const smooth = k => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const DEG = Math.PI / 180;

function draw(cv) {
    const W = 600, H = 700, D = Math.min(devicePixelRatio || 1, 2);
    cv.width = W * D; cv.height = H * D; cv.style.width = `${W}px`;
    const g = cv.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, cv.width, cv.height);
    const paper = sheet(W, H, D, 7), r = rng(11);

    // The head: a round form, x right, y down, z toward us. The face looks to our left; the
    // crown sits back from the top.
    const cx = 300, cy = 290, R = 128, yaw = -0.5, tilt = 0.32;
    const F = [Math.sin(yaw), 0, Math.cos(yaw)];
    const K = norm([-F[0] * Math.sin(tilt), -Math.cos(tilt), -F[2] * Math.sin(tilt)]);
    const Fp = norm(F.map((f, i) => f - K[i] * dot(F, K))), S = cross(K, Fp);
    const at = (phi, v) => { const c = Math.cos(v), s = Math.sin(v); return [0, 1, 2].map(i => K[i] * c + (Fp[i] * Math.cos(phi) + S[i] * Math.sin(phi)) * s); };
    const LIGHT = norm([-0.55, -0.85, 0.55]);
    // Which way round the head is our left, so the bangs can be swept that way.
    const leftward = S[0] > 0 ? -1 : 1;

    // How far down each part of the hair reaches, from the crown: the bangs to just above the
    // brows, the sides past the ears, the back to the nape.
    const reach = phi => {
        const a = Math.abs(Math.atan2(Math.sin(phi), Math.cos(phi)));
        return (a < 1.25 ? 92 + 30 * smooth(a / 1.25) : 122 + 14 * smooth((a - 1.25) / 1.9)) * DEG;
    };
    const FALL = 102 * DEG;   // past here the hair leaves the head and hangs

    const N = 34, strands = 18;
    for (let k = 0; k < N; k++) {
        const phiK = (k / N) * Math.PI * 2 + (r() - 0.5) * 0.12, hw = (Math.PI / N) * 2.1;
        const front = Math.abs(Math.atan2(Math.sin(phiK), Math.cos(phiK))) < 1.1;
        const tipV = reach(phiK) * (1 + (r() - 0.5) * 0.12), sweep = leftward * (front ? 0.2 : 0.05) + (r() - 0.5) * 0.08;
        for (let m = 0; m < strands; m++) {
            const o = hw * ((2 * (m + 0.5)) / strands - 1) + (r() - 0.5) * hw * 0.12;
            const vEnd = tipV * (1 - 0.1 * (o / hw) ** 2 - 0.03 * r());
            // The strand, crown to tip: drawn over the head, then hanging.
            const pts = [];
            let fallPt = null;
            for (let v = 0.02; v <= vEnd + 1e-9; v += 0.012) {
                const u = v / vEnd, phi = phiK + o * (1 - 0.9 * u ** 2.4) + sweep * u * u;
                if (v <= FALL) { const p = at(phi, v); pts.push({ v, p, x: cx + R * p[0], y: cy + R * p[1] }); fallPt = pts[pts.length - 1]; }
                else { const p = at(phi, FALL), dv = v - FALL; pts.push({ v, p: fallPt.p, x: cx + R * p[0] + (cx - (cx + R * p[0])) * 0.08 * dv, y: fallPt.y + R * dv * 1.1 }); }
            }
            // The shine: a band round the head where it faces the light, wider where it faces it more.
            const vb = 52 * DEG, lit = smooth((dot(at(phiK, vb), LIGHT) - 0.05) / 0.5), bw = 6.5 * DEG * lit;
            const v1 = vb - bw * (0.25 + 0.75 * r()), v2 = vb + bw * (0.25 + 0.75 * r());
            // Draw each run of the strand that faces us, as its own strokes either side of the shine.
            const strokes = bw > 1.2 * DEG ? [pts.filter(q => q.v < v1), pts.filter(q => q.v > v2).reverse()] : [pts];
            strokes.forEach((run, si) => {
                let cur = [];
                const flush = (hiddenEnd) => {
                    if (cur.length > 2) {
                        const isTip = si === 1 || strokes.length === 1;
                        const intoShine = strokes.length === 2;
                        pull(paper, cur.map(q => [q.x, q.y]), {
                            width: 3.6 + r() * 1.2,
                            inLen: si === 1 ? 22 + r() * 10 : 0,
                            outLen: hiddenEnd ? 0 : si === 0 && intoShine ? 10 + r() * 12 : si === 1 ? 8 + r() * 10 : isTip ? 24 + r() * 10 : 0
                        });
                    }
                    cur = [];
                };
                for (const q of run) { if (q.p[2] > -0.06) cur.push(q); else flush(true); }
                flush(false);
            });
        }
    }
    show(g, paper);
}

const show_ = new URLSearchParams(location.search).get('show');
const cv = document.getElementById('character');
if (cv) { if (show_ && show_ !== 'character') cv.hidden = true; else draw(cv); }
