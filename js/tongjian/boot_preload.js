// Deep links (?year=, ?place=, …) hide the Warring States placeholder text until js/app.js
// jumps and loads the target dynasty's snapshot chunk. The relief image waits too (see the
// script after #atlas-svg), so the borders arrive first.
(function () {
  if (window.__ATLAS_GUARD_BLOCKED) return;
  if (/[?&]lang=en(?:&|$)/i.test(location.search)) {
    var i18n = document.createElement('link');
    i18n.rel = 'preload';
    i18n.as = 'script';
    i18n.href = 'js/i18n_dict.js?v=7a8e5ca2';
    document.head.appendChild(i18n);
  }
  if (/[?&](?:person|event|journey)=/.test(location.search)) {
    var ps = document.createElement('link');
    ps.rel = 'preload';
    ps.as = 'script';
    ps.href = 'js/atlas_person.js?v=1d7b9c26';
    document.head.appendChild(ps);
  }
  if (/[?&](?:place|lng|trace|polity)=/.test(location.search)) {
    var gs = document.createElement('link');
    gs.rel = 'preload';
    gs.as = 'script';
    gs.href = 'js/atlas_genealogy.js?v=ae969788';
    document.head.appendChild(gs);
  }
  if (/[?&](?:place|lng|hover|route)=/.test(location.search)) {
    var api = document.createElement('link');
    api.rel = 'preload';
    api.as = 'script';
    api.href = 'js/atlas_api.js?v=76b75cfa';
    document.head.appendChild(api);
  }
  if (!/[?&](year|place|lng|person|event|journey|trace|q)=/.test(location.search)) {
    // Not a deep link: start the relief image now, as early as a plain <image href> would.
    var relief = document.createElement('link');
    relief.rel = 'preload';
    relief.as = 'image';
    relief.href = 'assets/terrain_relief.webp';
    if (window.innerWidth > 0 && window.innerWidth <= 900) {
      relief.href = 'assets/terrain_relief_mobile.webp';
    }
    document.head.appendChild(relief);
    return;
  }
  var root = document.documentElement;
  root.classList.add('deeplink-boot');
  setTimeout(function () { root.classList.remove('deeplink-boot'); }, 8000);
})();
