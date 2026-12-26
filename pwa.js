/* Makes the site installable as an app and keeps the pages usable on a weak connection. */
(function () {
  'use strict';
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () { });
  var ask = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    var b = document.getElementById('install'); if (!b) return;
    e.preventDefault(); ask = e; b.hidden = false;
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#install'); if (!b || !ask) return;
    ask.prompt(); ask = null; b.hidden = true;
  });
})();
