import { launchBrowser, stopBrowser } from './headless-profile.mjs';
import { mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { previewFiles } from './preview-files.mjs';
import { findBrowser } from './find-browser.mjs';

// Shared timed headless runner. No desktop automation or package dependencies.
export async function studioBrowser(code, generated = new Map()) {
    const browser = findBrowser();
    if (!browser) throw new Error('Set CHROME to a Chromium executable');
    mkdirSync('renders/bake', { recursive: true });
    generated.set('/studio-run.html', `<!doctype html><pre id="result"></pre><script>
    async function openStudio(query) {
        const frame = document.createElement('iframe'); frame.width=640; frame.height=480;
        frame.style.border='0'; frame.src='/studio/stack.html?'+query;
        document.body.append(frame);
        await new Promise((resolve,reject) => {
            const started=Date.now(); const timer=setInterval(()=>{
                const doc=frame.contentDocument;
                if(doc?.documentElement.dataset.error){clearInterval(timer);reject(new Error(doc.documentElement.dataset.error));}
                else if(frame.contentWindow.stackStudio){clearInterval(timer);resolve();}
                else if(Date.now()-started>120000){clearInterval(timer);reject(new Error('Studio readiness timeout'));}
            },20);
        });
        return frame;
    }
    (async()=>{try{const value=await(async()=>{${code}})();await fetch('/result', {method:'POST', body:JSON.stringify({value})});}
    catch(e){await fetch('/result', {method:'POST', body:JSON.stringify({error:e.stack})});}})();</script>`);
    const started = performance.now();
    let child, timer, finish, fail;
    const completed = new Promise((resolve, reject) => { finish = resolve; fail = reject; });
    const assets = previewFiles({ generated, localAtlases: true });
    const server = createServer(async (req, res) => {
        if (req.method === 'POST' && req.url === '/result') {
            let body = '';
            for await (const chunk of req) body += chunk;
            res.end('ok');
            try { finish(JSON.parse(body)); } catch (error) { fail(error); }
            return;
        }
        return assets(req, res);
    });
    try {
        await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
        child = launchBrowser(browser, ['--headless=new', '--no-first-run', '--disable-gpu',
            '--force-device-scale-factor=1', `http://127.0.0.1:${server.address().port}/studio-run.html`]);
        let stderr = '';
        child.stdout.resume(); child.stderr.on('data', d => { stderr = (stderr + d).slice(-2000); });
        child.on('error', fail);
        child.on('close', code => fail(new Error(`Browser exited before completion (${code}): ${stderr.slice(-2000)}`)));
        timer = setTimeout(() => fail(new Error(`Browser timeout after 180 seconds. ${stderr.trim()}`)), 180000);
        const result = await completed;
        if (result.error) throw new Error(result.error);
        return result.value;
    } finally {
        clearTimeout(timer);
        if (child && child.exitCode === null) {
            const closed = new Promise(resolve => child.once('close', resolve));
            stopBrowser(child); await closed;
        }
        server.closeAllConnections();
        await new Promise(resolve => server.close(resolve));
        console.error(`headless studio elapsed: ${(performance.now() - started).toFixed(0)} ms`);
    }
}
