// Runs before anything is drawn. Coming back out of a work (?from=id), the
// page starts with its eyes closed: the story of walking back out begins with
// them opening, inside the room (plan.js takes it from there).
(function () {
    var from = new URLSearchParams(location.search).get('from');
    // Back from the garden, it starts as bare paper instead (the work says so as it leaves).
    var by = '';
    try { by = sessionStorage.getItem('leaving-by') || ''; sessionStorage.removeItem('leaving-by'); } catch (e) { /* fine */ }
    if (from && /^[a-z0-9-]+$/.test(from)) document.documentElement.classList.add(by === 'paper' ? 'from-garden' : 'from-room');
})();
