// Deep links load the borders before the 546 KB relief; js/app.js sets this href later
// (_releaseDeferredLoads). Everywhere else the relief starts loading right here.
(function (img) {
  if (!document.documentElement.classList.contains('deeplink-boot') && !window.__ATLAS_GUARD_BLOCKED) {
    img.onload = img.onerror = function () { img.dataset.loaded = '1'; };
    var mob = window.innerWidth > 0 && window.innerWidth <= 900 && img.getAttribute('data-href-mobile');
    img.setAttribute('href', mob || img.getAttribute('data-href'));
  }
})(document.getElementById('terrain-relief-img'));
// Activate deferred webfont stylesheets without inline onload handlers (strict script-src 'self')
(function () {
  var links = document.querySelectorAll('link[data-font-href][media="print"]');
  for (var i = 0; i < links.length; i++) {
    (function (lnk) {
      if (lnk.sheet) {
        lnk.media = 'all';
      } else {
        lnk.addEventListener('load', function () {
          lnk.media = 'all';
        }, { once: true });
      }
    })(links[i]);
  }
})();
