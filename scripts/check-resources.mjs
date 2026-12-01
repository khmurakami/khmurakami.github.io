import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';

// Exercise the public pages in the same sandboxed browser used by the room checks.
export async function checkResources(send, site) {
    async function evaluate(expression) {
        const reply = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
        if (reply.error) throw new Error(reply.error.message);
        if (reply.result.exceptionDetails) throw new Error(reply.result.exceptionDetails.exception?.description || expression);
        return reply.result.result.value;
    }
    async function until(expression) {
        for (let i = 0; i < 150; i++) {
            if (await evaluate(expression)) return;
            await wait(40);
        }
        throw new Error(`Page did not reach ${expression}`);
    }
    async function open(path, ready) {
        const url = site + path;
        await send('Page.navigate', { url });
        await until(`location.href === ${JSON.stringify(url)} && (${ready})`);
    }
    const motion = value => send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value }] });
    const size = (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });

    await motion('reduce');
    await size(1100, 740);
    await open('/#overview', "document.querySelector('.ov-value')?.textContent");
    const idle = await evaluate(`(async () => {
        const next = () => new Promise(requestAnimationFrame);
        await next(); await next();
        const value = document.querySelector('.ov-value'), caret = value.querySelector('.ov-caret');
        const ctx = CanvasRenderingContext2D.prototype, clear = ctx.clearRect;
        let clears = 0, mutations = 0;
        const observer = new MutationObserver(rows => mutations += rows.length);
        observer.observe(value, { childList: true, characterData: true, subtree: true });
        ctx.clearRect = function (...args) {
            if (this.canvas.dataset.tile) clears++;
            return clear.apply(this, args);
        };
        try {
            for (let i = 0; i < 12; i++) await next();
            return { clears, mutations, sameCaret: !!caret && caret === value.querySelector('.ov-caret') };
        } finally { ctx.clearRect = clear; observer.disconnect(); }
    })()`);
    assert.deepEqual(idle, { clears: 0, mutations: 0, sameCaret: true }, 'the finished overview stays idle');
    await evaluate(`document.querySelector('[data-page="1"]').click()`);
    await until("document.querySelector('[data-l=page]').textContent.startsWith('2 /')");

    await open('/research/', "document.querySelector('#branch .blossom')");
    const box = "document.querySelector('#branch').getAttribute('viewBox')";
    for (let i = 0; i < 8; i++) {
        const before = await evaluate(box);
        if (i % 2 === 0) await size(390, 844); else await size(1100, 740);
        await until(`${box} !== ${JSON.stringify(before)}`);
    }
    const branch = await send('Runtime.evaluate', { expression: "document.querySelector('#branch')" });
    const handlers = await send('DOMDebugger.getEventListeners', { objectId: branch.result.result.objectId, depth: 1 });
    assert.equal(handlers.result.listeners.filter(l => l.type === 'pointerleave').length, 1, 'one listener after eight rotations');

    for (const mode of ['reduce', 'still']) {
        await motion(mode === 'reduce' ? 'reduce' : 'no-preference');
        await open('/room/?hour=15&date=2026-07-05' + (mode === 'still' ? '&still' : ''), 'window.TatamiPixel?.state()?.season === "summer"');
        const effects = await evaluate(`(async () => {
            const state = performance.getEntriesByType('resource').find(e => new URL(e.name).pathname.endsWith('/tatami-pixel/state.js'));
            const { S } = await import(state.name);
            let peakCrumbs = 0;
            for (let i = 0; i < 40; i++) {
                TatamiPixel.pet(); TatamiPixel.touch('melon');
                peakCrumbs = Math.max(peakCrumbs, S.bits.length);
            }
            await new Promise(requestAnimationFrame);
            return { hearts: S.hearts.length, crumbs: S.bits.length, peakCrumbs, awake: TatamiPixel.state().catAwake };
        })()`);
        assert.deepEqual(effects, { hearts: 1, crumbs: 0, peakCrumbs: 6, awake: true }, mode + ' keeps only current feedback');
    }
    console.log('ok  settled overview, research rotations, reduced-motion and still room effects');
    return 0;
}
