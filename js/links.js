/* Confirm departures from a page, including the animated doors and terminal commands. */
(function () {
    'use strict';

    function resolve(url) {
        try {
            return new URL(String(url), document.baseURI);
        } catch {
            return null;
        }
    }

    function safe(url) {
        const u = resolve(url);
        return u && (u.protocol === 'https:' || u.protocol === 'http:') ? u.href : null;
    }

    function anchor(url, text) {
        const href = safe(url);
        if (!href) return document.createTextNode(text || String(url));
        const a = document.createElement('a');
        a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer';
        a.textContent = text || href;
        return a;
    }

    let dialog, heading, address, next, opener, onContinue;

    function fitVisibleViewport() {
        const view = window.visualViewport;
        const fit = view && (view.scale > 1.01 || view.height < document.documentElement.clientHeight - 1);
        dialog.toggleAttribute('data-visual', !!fit);
        if (!fit) return;
        const left = view.offsetLeft, top = view.offsetTop, right = left + view.width, bottom = top + view.height;
        let box = { left, top, right, bottom };
        const panes = window.viewport?.segments;
        if (panes?.length > 1) {
            let largest = 0;
            for (const pane of panes) {
                const l = Math.max(left, pane.left), t = Math.max(top, pane.top);
                const r = Math.min(right, pane.right), b = Math.min(bottom, pane.bottom);
                const area = Math.max(0, r - l) * Math.max(0, b - t);
                if (area > largest) { largest = area; box = { left: l, top: t, right: r, bottom: b }; }
            }
        }
        dialog.style.setProperty('--prompt-x', (box.left + box.right) / 2 + 'px');
        dialog.style.setProperty('--prompt-y', (box.top + box.bottom) / 2 + 'px');
        dialog.style.setProperty('--prompt-width', box.right - box.left + 'px');
        dialog.style.setProperty('--prompt-height', box.bottom - box.top + 'px');
    }

    function dismiss() {
        window.visualViewport?.removeEventListener('resize', fitVisibleViewport);
        window.visualViewport?.removeEventListener('scroll', fitVisibleViewport);
        dialog.close();
        if (opener?.isConnected) opener.focus({ preventScroll: true });
        opener = onContinue = null;
    }

    function buildDialog() {
        dialog = document.createElement('dialog');
        dialog.id = 'link-prompt';
        dialog.setAttribute('aria-labelledby', 'link-heading');
        dialog.setAttribute('aria-describedby', 'link-address');
        dialog.innerHTML = '<h2 id="link-heading"></h2><p id="link-address" dir="ltr"></p>' +
            '<div class="link-choices"><button type="button" autofocus>Stay here</button><a>Continue</a></div>';
        heading = dialog.querySelector('h2');
        address = dialog.querySelector('#link-address');
        next = dialog.querySelector('a');
        dialog.querySelector('button').addEventListener('click', dismiss);
        next.addEventListener('click', event => {
            const follow = !modified(event) && onContinue;
            if (follow) event.preventDefault();
            dismiss();
            if (follow) follow();
        });
        dialog.addEventListener('cancel', event => { event.preventDefault(); dismiss(); });
        // Keys and taps in this modal belong to it, including when a paper or the terminal is open.
        for (const type of ['keydown', 'pointerdown', 'click', 'auxclick']) {
            dialog.addEventListener(type, event => event.stopPropagation());
        }
        document.body.append(dialog);
    }

    function question(url, newTab) {
        if (url.protocol === 'mailto:') return 'Open your email app?';
        if (url.origin !== location.origin) return newTab ? 'Open an external site in a new tab?' : 'Leave this site?';
        return newTab ? 'Open another page in a new tab?' : 'Leave this page?';
    }

    const destination = url => url.protocol === 'mailto:' ? url.href.slice(7) : url.href;
    const modified = event => event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button === 1;

    function prompt(url, { target = '', rel = '', referrerPolicy = '', trigger = document.activeElement, follow = null } = {}) {
        if (!dialog) buildDialog();
        if (dialog.open) return false;
        heading.textContent = question(url, target === '_blank');
        address.textContent = destination(url);
        next.href = url.href;
        next.target = target;
        next.rel = rel;
        if (target === '_blank') next.relList.add('noopener', 'noreferrer');
        next.referrerPolicy = referrerPolicy;
        opener = trigger;
        onContinue = follow;
        fitVisibleViewport();
        window.visualViewport?.addEventListener('resize', fitVisibleViewport);
        window.visualViewport?.addEventListener('scroll', fitVisibleViewport);
        dialog.showModal();
        return true;
    }

    function intercept(event) {
        if (event.defaultPrevented || (event.type === 'auxclick' ? event.button !== 1 : event.button !== 0)) return;
        const link = event.target.closest?.('a[href]');
        if (!link || link.hasAttribute('download')) return;
        const url = resolve(link.getAttribute('href'));
        if (!url || !['http:', 'https:', 'mailto:'].includes(url.protocol)) return;
        if (url.href.includes('#') && url.origin === location.origin && url.pathname === location.pathname && url.search === location.search &&
            link.target !== '_blank' && !modified(event)) return;
        if (modified(event)) {
            // Keep the browser's original new-tab, new-window or save gesture after approval.
            if (!window.confirm(`Open this link?\n\n${destination(url)}`)) event.preventDefault();
            return;
        }
        event.preventDefault();
        prompt(url, { target: link.target, rel: link.rel, referrerPolicy: link.referrerPolicy, trigger: link });
    }

    function open(url) {
        const href = safe(url);
        return !!href && prompt(new URL(href), { target: '_blank' });
    }
    function visit(url, follow, trigger) {
        const href = safe(url);
        return !!href && prompt(new URL(href), { follow, trigger });
    }

    document.addEventListener('click', intercept);
    document.addEventListener('auxclick', intercept);
    window.Links = { safe, open, anchor, visit };
})();
