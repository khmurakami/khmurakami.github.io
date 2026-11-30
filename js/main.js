// Starts the scene named in `?scene=`, or the pixel tatami room.
//
// The pixel room is all most visitors ever see, so only it (and the engine it stands on) comes
// with the page. The older painted rooms, and the style shader and painted layers they need, are
// fetched only when one is asked for by name, in order, before it starts.
(function () {
    const name = new URLSearchParams(location.search).get('scene') || 'tatami-pixel';
    if (name === 'tatami-pixel') { window.Stage.run(name); return; }
    // Each address is stamped with its version (scripts/stamp.mjs), relative to this file.
    const PAINTED = ['./painter-clouds.js?v=35e19ebc08', './painter-bands.js?v=6a199e9785', './look.js?v=06617942d8', './layers.js?v=6f193e3be3', './layers-paint.js?v=8ce331bd56',
        './scenes/tatami/room.js?v=416f78ef81', './scenes/tatami/air.js?v=b4fcd366d9', './scenes/tatami.js?v=5cdc559cc6',
        './scenes/futon/room.js?v=65ab3a2ae8', './scenes/futon/air.js?v=a3219f5065', './scenes/futon.js?v=ec599923a9'];
    const here = document.currentScript ? document.currentScript.src : location.href;
    const load = src => new Promise((done, fail) => {
        const s = Object.assign(document.createElement('script'), { src: new URL(src, here).href });
        s.onload = done; s.onerror = () => fail(new Error(src)); document.body.append(s);
    });
    PAINTED.reduce((p, src) => p.then(() => load(src)), Promise.resolve())
        .then(() => window.Stage.run(name), e => { console.warn('[scene]', e); window.Stage.run('tatami-pixel'); });
})();
