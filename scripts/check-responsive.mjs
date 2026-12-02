import assert from 'node:assert/strict';
import { browserPage } from './browser-page.mjs';

export async function checkResponsive(send, site) {
    const { evaluate, until, open } = browserPage(send, site);
    const size = (width, height, displayFeature) => send('Emulation.setDeviceMetricsOverride', {
        width, height, screenWidth: width, screenHeight: height, deviceScaleFactor: 1, mobile: true,
        ...(displayFeature && { displayFeature, devicePosture: { type: 'folded' } })
    });
    async function touch(type, x, y) {
        await send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    }
    async function tap(selector) {
        const point = await evaluate(`(async () => {
            const el = document.querySelector(${JSON.stringify(selector)});
            el.scrollIntoView({ block: 'center', inline: 'nearest' });
            await new Promise(requestAnimationFrame);
            await new Promise(requestAnimationFrame);
            const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
            const panes = window.viewport?.segments;
            if (panes?.length > 1 && !panes.some(p => x >= p.left && x < p.right && y >= p.top && y < p.bottom)) return null;
            return el.contains(document.elementFromPoint(x, y)) ? [x, y] : null;
        })()`);
        assert.ok(point, `The center of ${selector} must be reachable`);
        await touch('touchStart', ...point);
        await touch('touchEnd');
    }
    await send('Emulation.setTouchEmulationEnabled', { enabled: true });
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await size(640, 320);
    await open('/', 'window.Playground && document.body.dataset.place === "house"');
    const switchState = "document.querySelector('.lights').getAttribute('aria-checked')";
    const before = await evaluate(switchState);
    await tap('.lights');
    await until(`${switchState} !== ${JSON.stringify(before)}`);
    await tap('[data-to="2"]');
    await until("document.body.dataset.sheet === '2' && document.querySelector('.ov-value').textContent");
    const overviewFits = await evaluate(`(() => {
        const el = document.querySelector('.spec'); el.scrollTop = 0;
        return document.getElementById('ov').getBoundingClientRect().top >= el.getBoundingClientRect().top - 1;
    })()`);
    assert.ok(overviewFits, 'the top of the overview must be readable in landscape');
    await tap('[data-page="1"]');
    await until("document.querySelector('[data-l=page]').textContent.startsWith('2 /')");
    await tap('[data-room="engawa"]');
    await until("document.querySelector('#room-panel.open')");
    await tap('#room-panel .in');
    await until("location.pathname === '/room/' && document.querySelector('.wayfinding')");
    await send('Emulation.setPageScaleFactor', { pageScaleFactor: 2 });
    await until('visualViewport.scale > 1.9');
    await evaluate("document.querySelector('.card nav a[href^=\"https:\"]').click()");
    await until("document.querySelector('#link-prompt:modal')");
    assert.equal(await evaluate("document.querySelector('#link-prompt a').hostname"), 'github.com');
    assert.ok(await evaluate(`(() => {
        const r = document.getElementById('link-prompt').getBoundingClientRect(), v = visualViewport;
        return r.left >= v.offsetLeft && r.top >= v.offsetTop && r.right <= v.offsetLeft + v.width + 1 && r.bottom <= v.offsetTop + v.height + 1;
    })()`), 'the link confirmation fits the magnified viewport');
    await evaluate("document.querySelector('#link-prompt button').click()");
    await send('Emulation.setPageScaleFactor', { pageScaleFactor: 1 });
    await tap('.card nav a[href="../"]');
    await until("location.pathname === '/' && document.querySelector('#room-panel.open')");
    await tap('#room-panel .back');
    await until("document.body.dataset.place === 'house'");

    await size(390, 844);
    await open('/experience/', "document.querySelector('#rounds [aria-current=step]')");
    await tap('#rounds button:last-child');
    await until("document.querySelector('#rounds button:last-child').getAttribute('aria-current') === 'step' && !document.querySelector('#card').classList.contains('pending')");
    const ratio = "document.getElementById('stage').clientWidth / document.getElementById('stage').clientHeight";
    assert.ok(await evaluate(ratio) < 1, 'portrait table');
    await size(844, 390);
    await until(`${ratio} > 1.5`);
    assert.ok(await evaluate("document.querySelector('#rounds button:last-child').matches('[aria-current=step]')"));
    await tap('#turn-dora');
    await until("document.querySelector('.table-controls #dora-note:not([hidden])')?.textContent");

    for (const [orientation, axis, width, height] of [['vertical', 'horizontal', 820, 720], ['horizontal', 'vertical', 720, 820], ['horizontal', 'vertical', 700, 720]]) {
        await size(width, height, { orientation, offset: 399, maskLength: 22 });
        await open('/room/', "window.TatamiPixel?.state() && document.querySelector('#room-objects summary')");
        await until(`matchMedia('(${axis}-viewport-segments: 2)').matches`);
        await until("TatamiPixel.markers().length > 0");
        await tap('.card nav a[href^="https:"]');
        await until("document.querySelector('#link-prompt:modal')");
        const promptFits = await evaluate(`(() => {
            const r = document.getElementById('link-prompt').getBoundingClientRect();
            return window.viewport.segments.some(p => r.left >= p.left && r.right <= p.right && r.top >= p.top && r.bottom <= p.bottom);
        })()`);
        assert.ok(promptFits, 'the link confirmation fits on one side of the hinge');
        assert.equal(await evaluate("document.querySelector('#link-prompt a').hostname"), 'github.com');
        await tap('#link-prompt button');
        assert.ok(await evaluate(`TatamiPixel.markers().every(m => window.viewport.segments.some(p =>
            m.x - 6 >= p.left && m.x + 6 <= p.right && m.y - 6 >= p.top && m.y + 6 <= p.bottom))`), 'object markers fit on a visible pane');
        await tap('#room-objects summary');
        await tap('#things [data-object="crane"]');
        await until("document.querySelector('#crane:modal')");
        const fits = await evaluate(`(() => {
            const r = document.querySelector('#crane .win').getBoundingClientRect();
            return window.viewport.segments.some(p => r.left >= p.left && r.right <= p.right && r.top >= p.top && r.bottom <= p.bottom);
        })()`);
        assert.ok(fits, 'the crane machine fits on one side of the hinge');
        const credits = await evaluate('Crane.credits');
        await tap('#crane .five');
        assert.equal(await evaluate('Crane.credits'), credits + 6);
        await tap('#crane .bar button');
        await until("!document.querySelector('#crane').open");
    }
    console.log('ok  landscape navigation, rotating a hand, bonus tile and crane controls on both hinge orientations');
    return 0;
}
