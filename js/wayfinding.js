/*
 * Inside a work: you always know which room of the house you're in, and how to
 * get back out. Each work's page loads this with its room:
 *
 *   <script src="../js/wayfinding.js" data-room="research" data-name="Research" data-wake="lids"></script>
 *
 *  - Arriving from the house, you sat down and closed your eyes. A room with its
 *    own waking (the Engawa) opens them itself; with data-wake="lids", this
 *    opens them: the page starts with the eyes shut, and Wayfinding.open() opens them.
 *    A work in the garden (data-wake="paper") has no door and no closing eyes: you
 *    leaned into the tree and the drawing went to bare paper, so the page starts as
 *    bare paper, and the page itself takes the tree up from there (Wayfinding.reveal()
 *    lets the paper go). Leaving goes back to paper. Either way, a page can set
 *    Wayfinding.beforeLeave() to do something first (walk you back to its door),
 *    returning how long it takes.
 *  - A small plan of the house sits in the corner, drawn from the house's own
 *    data, this room marked "you are here". Click it and you leave the way you
 *    came: the eyes close, and the house opens them inside this room, then walks
 *    you back out.
 *
 * Loaded in <head>, so it's ready before the page's first frame.
 */
(function () {
    'use strict';
    var me = document.currentScript, root = document.documentElement;
    var ROOM = me.dataset.room || 'engawa', NAME = me.dataset.name || 'Engawa', HOUSE = '../';
    var arrived = false;
    try { arrived = sessionStorage.getItem('entering') === ROOM; sessionStorage.removeItem('entering'); } catch (e) { /* fine */ }
    var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Stepped in from the house: the eyes are shut as the page appears.
    // From the garden there's no door and no closing your eyes: the page starts as bare paper.
    var paper = me.dataset.wake === 'paper';
    if (arrived && !still && paper) root.classList.add('paper-first');
    if (arrived && !still && me.dataset.wake === 'lids') root.classList.add('eyes-shut');

    var NS = 'http://www.w3.org/2000/svg';
    function plan(HOUSEPLAN) {
        // The house in miniature, in mats: the walls, the corridor, each room, the veranda; this room marked.
        var svg = document.createElementNS(NS, 'svg');
        // Down to the bottom of the garden, if something grows there.
        var deep = HOUSEPLAN.garden.reduce(function (m, g) { return g.work ? Math.max(m, g.y + g.r) : m; }, HOUSEPLAN.h);
        svg.setAttribute('viewBox', '-0.4 -0.4 ' + (HOUSEPLAN.w + 0.8) + ' ' + (deep + 0.8));
        svg.setAttribute('aria-hidden', 'true');
        var shape = function (tag, attrs) { var el = document.createElementNS(NS, tag); for (var k in attrs) el.setAttribute(k, attrs[k]); svg.appendChild(el); return el; };
        shape('rect', { x: 0, y: 0, width: HOUSEPLAN.w, height: HOUSEPLAN.h - 1, class: 'wall' });
        shape('line', { x1: 0, y1: 1, x2: HOUSEPLAN.w, y2: 1, class: 'part' });
        HOUSEPLAN.rooms.forEach(function (r) {
            shape('rect', { x: r.x, y: r.y, width: r.w, height: r.h, class: r.id === ROOM ? 'here' : r.work ? 'lived' : 'planned' });
            if (r.id === ROOM) shape('circle', { cx: r.x + r.w / 2, cy: r.y + r.h / 2, r: 0.42, class: 'dot' });
        });
        shape('line', { x1: 0, y1: HOUSEPLAN.h, x2: HOUSEPLAN.w, y2: HOUSEPLAN.h, class: 'edge' });
        // Places on the veranda: a work you sit down to, out on the boards.
        (HOUSEPLAN.veranda || []).filter(function (s) { return s.work; }).forEach(function (s) {
            shape('rect', { x: s.x + 0.1, y: s.y + 0.1, width: s.w - 0.2, height: s.h - 0.2, class: s.id === ROOM ? 'here' : 'lived' });
            if (s.id === ROOM) shape('circle', { cx: s.x + s.w / 2, cy: s.y + s.h / 2, r: 0.3, class: 'dot' });
        });
        // Out of the front door, the path to the station: when you're there, the door is marked.
        (HOUSEPLAN.gate || []).filter(function (s) { return s.work; }).forEach(function (s) {
            shape('line', { x1: 0, y1: 0.5, x2: -0.4, y2: 0.5, class: 'part' });
            if (s.id === ROOM) shape('circle', { cx: 0, cy: 0.5, r: 0.36, class: 'dot' });
        });
        // Works that grow in the garden, past the veranda: a circle for the tree.
        HOUSEPLAN.garden.filter(function (g) { return g.work; }).forEach(function (g) {
            shape('circle', { cx: g.x, cy: g.y, r: g.r, class: g.id === ROOM ? 'here' : 'lived' });
            if (g.id === ROOM) shape('circle', { cx: g.x, cy: g.y, r: 0.3, class: 'dot' });
        });
        return svg;
    }

    function build() {
        var a = document.createElement('a');
        a.href = HOUSE + '?from=' + ROOM;
        a.className = 'wayfinding';
        a.setAttribute('aria-label', 'You are in ' + NAME + '. Back to the house.');
        var top = document.createElement('span'); top.className = 'where'; top.textContent = 'The house › ' + NAME;
        var bottom = document.createElement('span'); bottom.className = 'back'; bottom.textContent = '← Back to the house';
        a.append(top, bottom);
        a.addEventListener('click', leave);
        document.body.appendChild(a);
        // The plan comes from the house's own data, so it can never disagree with the house.
        import(new URL('./playground/house.js?v=64cdf17e8e', me.src).href)
            .then(function (m) { a.insertBefore(plan(m.HOUSE), bottom); })
            .catch(function () { /* the words still say where you are */ });
        var wash = document.createElement('div'); wash.className = 'wash'; wash.setAttribute('aria-hidden', 'true');
        document.body.appendChild(wash);
        var lids = document.createElement('div'); lids.className = 'lids'; lids.setAttribute('aria-hidden', 'true');
        lids.append(document.createElement('i'), document.createElement('i'));
        document.body.appendChild(lids);
    }

    // Leaving: the eyes close as you stand; the house opens them inside this room and walks you back out.
    function leave(e) {
        if (e && (e.metaKey || e.ctrlKey || e.shiftKey || e.button)) return;
        if (e) e.preventDefault();
        var href = HOUSE + '?from=' + ROOM;
        if (!leaving) window.Links.visit(href, function () { returnToHouse(href); }, e && e.currentTarget);
    }
    function returnToHouse(href) {
        if (leaving) return;
        leaving = true;
        if (still) { location.href = href; return; }
        if (paper) { try { sessionStorage.setItem('leaving-by', 'paper'); } catch (err) { /* fine */ } }
        if (paper) {
            var ms = (window.Wayfinding.beforeLeave && window.Wayfinding.beforeLeave()) || 650;
            root.classList.add('leaving-paper');
            setTimeout(function () { location.href = href; }, ms);
            return;
        }
        // A room can walk you back to its door first (beforeLeave says how long); then the eyes close.
        var walk = (window.Wayfinding.beforeLeave && window.Wayfinding.beforeLeave()) || 0;
        setTimeout(function () {
            root.classList.add('leaving-room');
            setTimeout(function () { location.href = href; }, 420);
        }, walk);
    }
    var leaving = false;

    /** Opens the eyes, if they're shut: resolves once they're open. */
    function open() {
        return new Promise(function (done) {
            // On paper, the page takes it from here (and if it never does, the paper goes anyway).
            if (root.classList.contains('paper-first')) { setTimeout(reveal, 4000); done(); return; }
            if (!root.classList.contains('eyes-shut')) { done(); return; }
            // A beat with the eyes shut, then they open.
            setTimeout(function () { root.classList.remove('eyes-shut'); setTimeout(done, 380); }, 260);
        });
    }

    /** Lets the bare paper give way to the page. */
    function reveal() { root.classList.remove('paper-first'); }

    window.Wayfinding = { room: ROOM, arrived: arrived, open: open, leave: leave, reveal: reveal };

    addEventListener('DOMContentLoaded', function () {
        build();
        // The page's own way back to the house leaves the same way.
        document.querySelectorAll('a[href="../"]').forEach(function (a) { a.addEventListener('click', leave); });
    });
    addEventListener('pageshow', function (e) { if (e.persisted) { leaving = false; root.classList.remove('leaving-room', 'leaving-paper', 'eyes-shut'); } });
})();
