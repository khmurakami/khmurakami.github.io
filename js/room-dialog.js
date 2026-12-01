// The room overlays share the browser's modal focus and background-inert behavior.
window.createRoomDialog = function (id, label, cancel) {
    const dialog = document.createElement('dialog');
    dialog.id = id;
    dialog.className = 'room-dialog';
    dialog.hidden = true;
    dialog.setAttribute('aria-label', label);
    dialog.addEventListener('cancel', event => { event.preventDefault(); cancel(); });
    dialog.addEventListener('keydown', event => {
        if (event.key !== 'Tab' || event.defaultPrevented) return;
        const controls = [...dialog.querySelectorAll('button:enabled, input:enabled, a[href]')]
            .filter(item => item.getClientRects().length);
        const first = controls[0], last = controls.at(-1);
        const target = event.shiftKey ? last : first;
        if (target && document.activeElement === (event.shiftKey ? first : last)) {
            event.preventDefault();
            target.focus();
        }
    });
    return dialog;
};
