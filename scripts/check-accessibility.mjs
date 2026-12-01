import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';

// Uses the production room and native keyboard events in the existing Chromium runner.
export async function checkAccessibility(send, read) {
    async function until(expression) {
        for (let i = 0; i < 100; i++) {
            if (await read(expression)) return;
            await wait(60);
        }
        throw new Error(`Room did not reach: ${expression}`);
    }
    async function key(name, shift = false) {
        const code = { Enter: 13, Escape: 27, Tab: 9 }[name];
        const event = { key: name, code: name, windowsVirtualKeyCode: code, modifiers: shift ? 8 : 0 };
        const down = name === 'Enter' ? { type: 'keyDown', text: '\r' } : { type: 'rawKeyDown' };
        await send('Input.dispatchKeyEvent', { ...down, ...event });
        await send('Input.dispatchKeyEvent', { type: 'keyUp', ...event });
    }
    function button(label) {
        return `[...document.querySelectorAll('#things button')].find(b => b.textContent.startsWith(${JSON.stringify(label)}))`;
    }
    const paint = () => send('Runtime.evaluate', {
        expression: 'new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))', awaitPromise: true
    });
    const pixels = () => read("document.querySelector('#room').toDataURL()");
    await until("window.TatamiPixel?.state() && document.querySelector('#things button')");
    assert.equal(await read("matchMedia('(prefers-reduced-motion: reduce)').matches"), true);
    await read("document.querySelector('#room-objects summary').focus()");
    await key('Enter');
    assert.ok(await read("document.getElementById('room-objects').open"), 'keyboard opens the room objects');
    await read(button('lantern') + '.focus()');
    await paint();
    const before = await pixels(), lit = await read('TatamiPixel.state().lantern');
    await key('Enter');
    await paint();
    const after = await pixels();
    assert.equal(await read('TatamiPixel.state().lantern'), !lit, 'Enter switches the lantern');
    assert.ok(before !== after, 'lantern state must repaint the canvas');
    await wait(150);
    assert.ok(after === await pixels(), 'the reduced-motion scene must stay still between actions');

    for (const [id, label] of [['shelf', 'books'], ['crane', 'crane game'], ['term', 'laptop']]) {
        const dialog = `document.getElementById('${id}')`;
        await read(button(label) + '.focus()');
        await key('Enter');
        await until(`${dialog}?.matches(':modal')`);
        if (id === 'shelf') await until(`${dialog}.querySelector('.hit')`);
        assert.ok(await read(`${dialog}.contains(document.activeElement)`), `initial focus in ${id}`);
        if (id === 'term') {
            await send('Input.insertText', { text: 'he' });
            await key('Tab', true);
            assert.equal(await read(`${dialog}.querySelector('input').value`), 'he');
            assert.ok(await read(`document.activeElement === ${dialog}.querySelector('.bar button')`));
            await key('Tab');
            await key('Tab');
            assert.equal(await read(`${dialog}.querySelector('input').value`), 'help ');
            await read(`${dialog}.querySelector('input').value = ''`);
        }
        for (const shift of [false, true]) for (let i = 0; i < 7; i++) {
            await key('Tab', shift);
            assert.ok(await read(`${dialog}.contains(document.activeElement)`), `focus left ${id}`);
        }
        await key('Escape');
        await until(`!${dialog}.open`);
        assert.ok(await read(`document.activeElement === ${button(label)}`), `restore ${id} opener`);
    }
    console.log('ok  reduced-motion pixels, focus in all three dialogs, reverse Tab and command completion');
    return 0;
}
