/* The check-in map: a pin and the circle people must be inside. OpenStreetMap pictures, drawn with Leaflet (loaded only when a map is shown). */
(function () {
  'use strict';
  var BASE = 'https://unpkg.com/leaflet@1.9.4/dist/', START = [11.5564, 104.9282]; // Phnom Penh
  var loading = null;

  function tag(name, attrs) {
    return new Promise(function (ok, no) {
      var el = document.createElement(name);
      Object.keys(attrs).forEach(function (k) { el.setAttribute(k, attrs[k]); });
      el.onload = ok; el.onerror = function () { el.remove(); no(new Error('map')); };
      document.head.appendChild(el);
    });
  }
  function load() {
    if (window.L) return Promise.resolve();
    if (!loading) loading = Promise.all([
      tag('link', { rel: 'stylesheet', href: BASE + 'leaflet.css', integrity: 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=', crossorigin: '' }),
      tag('script', { src: BASE + 'leaflet.js', integrity: 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=', crossorigin: '' })
    ]).catch(function (e) { loading = null; throw e; });
    return loading;
  }

  // el: an empty box. onPick(lat, lng) runs when the person taps the map or drags the pin.
  function create(el, onPick) {
    el.textContent = 'Loading the map… · កំពុងផ្ទុកផែនទី…';
    return load().then(function () {
      var L = window.L; el.textContent = '';
      var map = L.map(el, { scrollWheelZoom: false }).setView(START, 12), pin = null, ring = null, shown = false, me = null, haze = null;
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
      var picked = function (ll) { var w = ll.wrap ? ll.wrap() : ll; if (onPick) onPick(w.lat, w.lng); };
      if (onPick) map.on('click', function (e) { picked(e.latlng); });
      setTimeout(function () { map.invalidateSize(); }, 200);
      return {
        // move = also bring the point to the middle (used when the position was typed or found, not tapped)
        set: function (lat, lng, radius, move) {
          lat = parseFloat(lat); lng = parseFloat(lng); radius = parseFloat(radius);
          if (!isFinite(lat) || !isFinite(lng)) { if (pin) { map.removeLayer(pin); map.removeLayer(ring); pin = ring = null; } return; }
          if (!pin) {
            pin = L.marker([lat, lng], { draggable: !!onPick, keyboard: !!onPick, interactive: !!onPick }).addTo(map);
            pin.on('dragend', function () { picked(pin.getLatLng()); });
            ring = L.circle([lat, lng], { radius: 0, color: '#2436b1', weight: 2, fillOpacity: 0.14, interactive: false }).addTo(map);
          }
          pin.setLatLng([lat, lng]); ring.setLatLng([lat, lng]); ring.setRadius(radius > 0 ? radius : 0);
          if (move || !shown) { map.setView([lat, lng], radius > 250 ? 16 : 17); shown = true; }
        },
        // where the participant is: a red dot, its accuracy, and both it and the circle kept in view
        you: function (lat, lng, acc) {
          if (!me) {
            me = L.circleMarker([lat, lng], { radius: 8, color: '#fff', weight: 3, fillColor: '#e03131', fillOpacity: 1, interactive: false }).addTo(map);
            haze = L.circle([lat, lng], { radius: 0, color: '#e03131', weight: 1, fillOpacity: 0.07, interactive: false }).addTo(map);
          }
          me.setLatLng([lat, lng]); haze.setLatLng([lat, lng]); haze.setRadius(acc > 0 ? acc : 0);
          if (ring) map.fitBounds(ring.getBounds().extend([lat, lng]), { padding: [24, 24], maxZoom: 18 });
        },
        forgetYou: function () { if (me) { map.removeLayer(me); map.removeLayer(haze); me = haze = null; } },
        refresh: function () { map.invalidateSize(); },
        remove: function () { map.remove(); }
      };
    }).catch(function () { el.textContent = 'The map could not load. Use “my current location” or the boxes instead. · មិនអាចផ្ទុកផែនទីបានទេ។'; return null; });
  }

  window.CPAMap = { create: create };
})();
