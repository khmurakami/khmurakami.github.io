// Interaction rings sit on exposed pixels of the artwork, in screen coordinates.
import { R, Stage } from './base.js?v=06a0a4453c';
import { A, S } from './state.js?v=1d5f1ef3fb';
import { alphaOf, pick } from './things.js?v=82d61786d2';

let visible = true;
try { visible = localStorage.getItem('room-markers') !== 'off'; } catch { /* Storage is optional. */ }
export const markersVisible = () => visible;
export function setMarkersVisible(value) {
    visible = value;
    try { localStorage.setItem('room-markers', value ? 'on' : 'off'); } catch { /* Still applies in this visit. */ }
    Stage.redraw();
}

// Prefer the solid middle. Keep body and edge samples for partly hidden objects,
// including one-pixel details such as the radio aerial.
const samples = new WeakMap();
let layout, panes;
function invalidatePanes() { layout = null; Stage.redraw(); }
for (const axis of ['horizontal', 'vertical']) matchMedia(`(${axis}-viewport-segments: 2)`).addEventListener('change', invalidatePanes);

function spritePoints(sprite) {
    if (samples.has(sprite)) return samples.get(sprite);
    const { w, h } = sprite, alpha = sprite.alpha ||= alphaOf(sprite.canvas), body = [], edge = [];
    let middle;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (!alpha[i]) continue;
        const solid = x > 0 && x < w - 1 && y > 0 && y < h - 1 && alpha[i - 1] && alpha[i + 1] && alpha[i - w] && alpha[i + w];
        const distance = (x - w / 2) ** 2 + (y - h / 2) ** 2;
        if (solid && (!middle || distance < middle.distance)) middle = { x: sprite.x + x, y: sprite.y + y, distance };
        const col = Math.floor(x * 3 / w), row = Math.floor(y * 3 / h), cell = row * 3 + col;
        const nearCell = (x - (col + 0.5) * w / 3) ** 2 + (y - (row + 0.5) * h / 3) ** 2;
        const cells = solid ? body : edge;
        if (!cells[cell] || nearCell < cells[cell].distance) cells[cell] = { x: sprite.x + x, y: sprite.y + y, distance: nearCell };
    }
    const points = [middle, ...body, ...edge].filter(Boolean);
    samples.set(sprite, points);
    return points;
}

function boxPoints(b) {
    const x = (b.x0 + b.x1) / 2, y = (b.y0 + b.y1) / 2;
    return [{ x, y }, { x: (x + b.x0) / 2, y }, { x: (x + b.x1) / 2, y },
        { x, y: (y + b.y0) / 2 }, { x, y: (y + b.y1) / 2 }];
}

function position(thing, foreground, r) {
    const b = thing.box?.(), sprite = thing.plant || thing.sprite?.();
    if (thing.box && !b) return null;
    const shift = S.shift(thing.z), old = thing.marker;
    // The hit geometry changes in whole art pixels. Reuse its result between those changes.
    if (old && old.panes === panes && old.sprite === sprite && old.dx === shift.x && old.dy === shift.y &&
        old.fx === foreground.x && old.fy === foreground.y && old.x0 === b?.x0 && old.x1 === b?.x1 &&
        old.y0 === b?.y0 && old.y1 === b?.y1) return old.point;
    const cache = thing.marker = { sprite, panes, dx: shift.x, dy: shift.y, fx: foreground.x, fy: foreground.y,
        x0: b?.x0, x1: b?.x1, y0: b?.y0, y1: b?.y1, point: null };
    function exposed(p) {
        if (!p) return false;
        const x = (Math.floor(p.x) + shift.x + 0.5) * A.scale, y = (Math.floor(p.y) + shift.y + 0.5) * A.scale;
        if (x < 7 || y < 7 || x > A.L.W - 7 || y > A.L.H - 7 || pick(x, y) !== thing) return false;
        if (panes && !panes.some(b => x - r >= b.left && x + r <= b.right && y - r >= b.top && y + r <= b.bottom)) return false;
        cache.point = { thing, x, y };
        return true;
    }
    const points = sprite ? spritePoints(sprite) : b ? boxPoints(b) : [];
    if (!points.some(exposed) && thing.spot) {
        // Paddies are irregular strips of water. Use the same exposed patch as the ripple action.
        if (!exposed(thing.areaMarker)) { thing.areaMarker = thing.spot(); exposed(thing.areaMarker); }
    }
    return cache.point;
}

function radius() { return Math.max(6, 7 / Math.max(0.67, devicePixelRatio || 1)); }

export function drawMarkers(g) {
    const marks = S.markers ||= [];
    marks.length = 0;
    if (!visible || S.nap || S.trans) return;
    if (layout !== A.L) {
        layout = A.L;
        const segments = window.viewport?.segments;
        panes = segments?.length > 1 ? segments : null;
    }
    const foreground = S.shift(R.zT), r = radius();
    for (const thing of S.thingList) {
        const mark = position(thing, foreground, r);
        if (!mark) continue;
        marks.push(mark);
    }
    g.save();
    for (const { thing, x, y } of marks) {
        const active = S.hover === thing;
        g.beginPath(); g.arc(x, y, active ? r + 3 : r, 0, Math.PI * 2);
        g.lineWidth = active ? 5 : 3.5; g.strokeStyle = '#182044'; g.stroke();
        g.lineWidth = active ? 2.5 : 1.6; g.strokeStyle = active ? '#ffcc70' : '#fff4d6'; g.stroke();
    }
    g.restore();
}

export function markerAt(x, y) {
    if (!visible || !S?.markers) return null;
    let nearest = null, distance = (radius() + 2) ** 2;
    for (const mark of S.markers) {
        const d = (x - mark.x) ** 2 + (y - mark.y) ** 2;
        if (d <= distance) { nearest = mark; distance = d; }
    }
    return nearest;
}
