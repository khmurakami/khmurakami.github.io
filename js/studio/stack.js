function start(q, baked = null) {
const num = v => (v !== '' && !isNaN(v) ? Number(v) : v);
const val = v => (v.includes(',') ? v.split(',').map(num) : num(v));

// ?mask=1 is how scripts/study.mjs asks any study page for its silhouette.
// A layers page draws its own silhouette, so the mask has its noise and all.
const mode = q.has('mask') && !['layers', 'splat'].includes(q.get('mode')) ? 'mask' : (q.get('mode') || 'painted');
const shapeName = q.get('shape') || 'cumulus';
const seed = Number(q.get('seed') || 5);
let theta, phi;
const fit = Number(q.get('fit') || 0.8);
const spin = Number(q.get('spin') || 0);

// Settings the page itself owns; everything else goes to the mode or the shape.
const OWN = new Set(['mode', 'mask', 'shape', 'seed', 'camera', 'theta', 'phi', 'fit', 'still', 'spin', 'time']);
const modeOpts = {}, shapeOpts = {};
for (const [k, v] of q) {
    if (OWN.has(k)) continue;
    if (k.startsWith('shape.')) shapeOpts[k.slice(6)] = val(v);
    else if (k.includes('.')) {
        // palette.sky, noise.amount, paint.Glow.amount: nested settings
        const path = k.split('.');
        let o = modeOpts;
        for (const p of path.slice(0, -1)) o = o[p] = o[p] && typeof o[p] === 'object' ? o[p] : {};
        o[path.at(-1)] = val(v);
    }
    else modeOpts[k] = val(v);
}
if (q.has('mask')) modeOpts.mask = true;
// ?elevation=DEG raises or lowers the style's sun, keeping where it is round the sky.
if (modeOpts.elevation !== undefined && ['layers', 'splat'].includes(mode)) {
    const st = Layers.styles[modeOpts.style || 'afternoon'], s = modeOpts.sun || st.sun;
    const round = Math.atan2(s[2], s[0]), e = modeOpts.elevation * Math.PI / 180;
    modeOpts.sun = [Math.cos(e) * Math.cos(round), Math.sin(e), Math.cos(e) * Math.sin(round)];
}
const clock = Clock.fromQuery(q);
const timed = clock.paused;
if (timed) modeOpts.sun = clock.daylight.sun;
if (mode === 'splat') modeOpts.seed = seed;
const sun = modeOpts.sun || Layers.styles[modeOpts.style || 'afternoon'].sun;
const camera = new LivingSky.CameraPreset(q.get('camera') || 'three-quarter', { sun });
theta = Number(q.get('theta') ?? (q.has('camera') ? camera.theta : 0.35));
phi = Number(q.get('phi') ?? camera.phi);
// Painted/cel/mist accept viewer-relative light; layers keep their world-space sun.
// The sky: physics when asked (?sky=physical, or any sky.* setting), else the style's colours.
const skyOpts = modeOpts.sky || (timed ? 'physical' : null);
// The foundation receives light from the same atmosphere as the backdrop.
if (skyOpts && typeof skyOpts === 'object') modeOpts.atmosphere = skyOpts;
delete modeOpts.sky; delete modeOpts.elevation;

const pile = baked ? { bounds: baked.manifest.recipe.bounds } : Stack.pile(Stack.shapes[shapeName](seed, shapeOpts));
const c = document.getElementById('c');
let W, H, g, dpr;
function resize() {
    W = innerWidth; H = innerHeight;
    dpr = Math.min(devicePixelRatio || 1, 2);
    c.width = W * dpr; c.height = H * dpr;
    g = c.getContext('2d');
}

const GROUNDS = {
    paper: ['#28306e'],
    contour: [Stack.PALETTE.paper],
    mask: ['#000'],
    default: ['#5f93bf', '#9cbdd3', '#e3e6da']
};
function ground() {
    // A painted-layers style brings its own sky.
    const style = ['layers', 'splat'].includes(mode) && !q.has('mask') && window.Layers && Layers.styles[modeOpts.style || 'afternoon'];
    let stops = q.has('mask') ? GROUNDS.mask : (style && style.sky) || GROUNDS[mode] || GROUNDS.default;
    if (skyOpts && !q.has('mask')) {
        const sun = modeOpts.sun || (style && style.sun) || [-0.62, 0.66, -0.42];
        stops = new Sky(typeof skyOpts === 'object' ? skyOpts : {}).gradient(sun, { stops: 6, top: 0.9,
            ...(q.has('camera') ? { azimuth: camera.skyAzimuth(sun, theta) } : {}) });
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (stops.length === 1) { g.fillStyle = stops[0]; g.fillRect(0, 0, c.width, c.height); return; }
    const gr = g.createLinearGradient(0, 0, 0, c.height);
    stops.forEach((s, i) => gr.addColorStop(i / (stops.length - 1), s));
    g.fillStyle = gr;
    g.fillRect(0, 0, c.width, c.height);
}

function frame() {
    const B = pile.bounds;
    // Fit the pile whichever way it is turned: its widest turn, and its height.
    const tall = B.top * Math.cos(phi) + B.radius * 2 * Math.sin(phi);
    const scale = Math.min(W * fit / (B.radius * 2), H * fit / tall) * dpr;
    const oy = (H * dpr + tall * scale) / 2 - B.radius * Math.sin(phi) * scale;
    const cam = q.has('camera') ? camera.frame(B, W * dpr, H * dpr, { theta, phi, fit })
        : Stack.camera({ theta, phi, ox: W * dpr / 2, oy, scale });
    ground();
    if (timed || (camera.name === 'backlit' && !q.has('light'))) modeOpts.light = camera.viewerLight(sun, theta);
    if (baked) baked.view.draw(g, cam);
    else Stack.draw(g, pile, cam, mode, modeOpts);
}

resize();
frame();
window.stackStudio = { pile, frame, view: baked?.view || pile._views?.values().next().value,
    turn(angle) { theta = angle; frame(); },
    query: q.toString(), readyMs: window.performance?.now() };
if (document.documentElement) document.documentElement.dataset.ready = 'true';

globalThis.addEventListener?.('resize', () => { resize(); frame(); });
if (!q.has('still')) {
    let drag = null;
    c.tabIndex = 0;
    c.setAttribute('aria-label', 'Cloud study. Drag or use the arrow keys to turn and tilt the cloud.');
    c.addEventListener('pointerdown', e => {
        if (drag || e.button !== 0) return;
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY, theta, phi };
        c.setPointerCapture(e.pointerId);
    });
    c.addEventListener('pointermove', e => {
        if (drag?.id !== e.pointerId) return;
        theta = drag.theta + (e.clientX - drag.x) * 0.01;
        phi = Math.max(0, Math.min(1.4, drag.phi + (e.clientY - drag.y) * 0.005));
        requestAnimationFrame(frame);
    });
    const end = e => { if (drag?.id === e.pointerId) drag = null; };
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) c.addEventListener(event, end);
    c.addEventListener('keydown', e => {
        const delta = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, -0.08], ArrowDown: [0, 0.08] }[e.key];
        if (!delta) return;
        e.preventDefault();
        theta += delta[0]; phi = Math.max(0, Math.min(1.4, phi + delta[1]));
        frame();
    });
    if (spin) {
        let last = performance.now();
        (function tick(now) {
            if (!drag) { theta += spin * (now - last) / 1000; frame(); }
            last = now;
            requestAnimationFrame(tick);
        })(last);
    }
}
}
const query = new URLSearchParams(location.search);
if (!query.has('baked')) start(query);
else BakedAtlas.load(query.get('baked')).then(baked => {
    const recipe = new URLSearchParams(baked.manifest.recipe.query);
    // Painting is fixed; only camera, framing and motion can change after baking.
    for (const [key, value] of query) {
        if (['camera', 'theta', 'phi', 'fit', 'still', 'spin'].includes(key)) recipe.set(key, value);
        else if (key !== 'baked' && recipe.get(key) !== value) throw new Error(`Rebake to change ${key}`);
    }
    start(recipe, baked);
}).catch(error => {
    document.documentElement.dataset.error = error.message;
    const message = document.createElement('p'); message.textContent = `Bake failed: ${error.message}`;
    document.body.append(message); console.error(error);
});
