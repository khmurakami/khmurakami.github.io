import { setTimeout as wait } from 'node:timers/promises';

export function browserPage(send, site) {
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
    return { evaluate, until, open };
}
