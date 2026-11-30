// Runs before anything is drawn. Coming back out of a work (?from=id), the
// page starts with its eyes closed: the story of walking back out begins with
// them opening, inside the room (plan.js takes it from there).
(function () {
    var from = new URLSearchParams(location.search).get('from');
    // Back from the garden, it starts as bare paper instead (the work says so as it leaves).
    var by = '';
    try { by = sessionStorage.getItem('leaving-by') || ''; sessionStorage.removeItem('leaving-by'); } catch (e) { /* fine */ }
    if (from && /^[a-z0-9-]+$/.test(from)) document.documentElement.classList.add(by === 'paper' ? 'from-garden' : 'from-room');
    // Arriving at the house (not coming back out of a work), the sheet is being set down on the desk:
    // it starts lifted and tilted, before anything is painted, and desk.js settles it (in full the
    // first time, briefly after).
    if (!from && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        var seen = false;
        try { seen = !!localStorage.getItem('plan-drawn'); } catch (e) { /* fine */ }
        document.documentElement.classList.add('on-desk');
        document.documentElement.dataset.desk = seen ? 'again' : 'first';
        // The first time, the title block is written in once the house is drawn (title.js).
        if (!seen) document.documentElement.classList.add('tb-unwritten');
    }
})();
