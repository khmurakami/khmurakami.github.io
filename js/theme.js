// The lights, before anything is drawn. The switch on the house's wall (js/playground/lights.js)
// turns them on (the day's inks) or off (the night's), and the choice is kept in this browser,
// so every page opens the way the visitor left it. With no choice made, the page follows the
// reader's system (paper.css). Loaded in each page's head, so there's never a flash of the other.
(function () {
    var lights = null;
    try { lights = localStorage.getItem('lights'); } catch (e) { /* no storage: follow the system */ }
    if (lights === 'on') document.documentElement.dataset.theme = 'light';
    else if (lights === 'off') document.documentElement.dataset.theme = 'dark';
})();
