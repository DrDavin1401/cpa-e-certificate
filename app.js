/* Shared helpers for the check-in page, the admin page and the poster */
(function () {
  'use strict';
  var local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  var q = new URLSearchParams(location.search);
  // ?api=... is honoured only on a local test server (never on the public site, so nobody can send people to a fake service)
  var API = (local && q.get('api')) || window.CPA_API || '';

  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { } return null; }
  function rand(n) { var a = new Uint8Array(n || 12); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach(function (_, i) { a[i] = Math.random() * 256; }); return Array.prototype.map.call(a, function (b) { return b.toString(16).padStart(2, '0'); }).join(''); }
  var dev = store('cpa_dev'); if (!dev) { dev = rand(12); store('cpa_dev', dev); }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function bi(en, km) { return esc(en) + (km ? '<span class="km">' + esc(km) + '</span>' : ''); }

  function api(body, key) {
    if (!API) return Promise.resolve({ ok: false, error: 'noapi' });
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, timer = setTimeout(function () { if (ctl) ctl.abort(); }, 30000);
    var payload = Object.assign({ dev: dev }, body); if (key) payload.k = key;
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload), signal: ctl ? ctl.signal : undefined, redirect: 'follow' })
      .then(function (r) { return r.json(); })
      .catch(function () { return { ok: false, error: 'net' }; })
      .then(function (r) { clearTimeout(timer); return r; });
  }

  // best position within a few seconds (watch until the accuracy is good or time runs out)
  function locate(onUpdate, maxMs) {
    return new Promise(function (resolve, reject) {
      if (!navigator.geolocation) return reject({ code: 'unsupported' });
      var best = null, done = false, id = null, timer;
      function finish(err) {
        if (done) return; done = true; if (id !== null) navigator.geolocation.clearWatch(id); clearTimeout(timer);
        if (err) reject(err); else if (best) resolve(best); else reject({ code: 'timeout' });
      }
      id = navigator.geolocation.watchPosition(function (p) {
        var c = p.coords, cur = { lat: c.latitude, lng: c.longitude, acc: c.accuracy, ts: Date.now() };
        if (!best || cur.acc <= best.acc) best = cur;
        if (onUpdate) onUpdate(best);
        if (best.acc <= 25) finish();
      }, function (e) { if (e && e.code === 1) finish({ code: 'denied' }); }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
      timer = setTimeout(function () { finish(); }, maxMs || 15000);
    });
  }

  function hm(iso) { return iso ? String(iso).slice(11, 16) : ''; }
  function ymd(iso) { return iso ? String(iso).slice(0, 10) : ''; }
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function niceDate(d) { var m = String(d || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? (+m[3]) + ' ' + MONTHS[+m[2] - 1] + ' ' + m[1] : (d || ''); }
  function csvCell(v) { var s = String(v == null ? '' : v); if (/^[=@]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  function download(name, blob) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000); }
  function safeName(s) { return String(s || '').replace(/[^\w\- .]+/g, '').trim().replace(/\s+/g, ' ').slice(0, 60) || 'certificate'; }

  window.CPA = { API: API, api: api, locate: locate, store: store, dev: dev, esc: esc, bi: bi, hm: hm, ymd: ymd, niceDate: niceDate, csvCell: csvCell, download: download, safeName: safeName, q: q, local: local };
})();
