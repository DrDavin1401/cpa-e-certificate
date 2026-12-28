/* Attendee page: QR opens checkin.html?e=<event>. Check in (name + code + place within the radius), then get the certificate. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = CPA.esc, bi = CPA.bi;

  // every message: [English, Khmer]; {x} = filled in
  var M = {
    soon: ['Check-in has not opened yet. It opens at {t}.', 'ការចុះឈ្មោះមិនទាន់បើកទេ។ នឹងបើកនៅម៉ោង {t}។'],
    closed: ['Check-in is closed for this session.', 'ការចុះឈ្មោះសម្រាប់វគ្គនេះបានបិទហើយ។'],
    code: ['That code is not right. Look at the big code on the stage screen and try again.', 'លេខកូដមិនត្រឹមត្រូវទេ។ សូមមើលលេខកូដធំលើអេក្រង់ ហើយព្យាយាមម្តងទៀត។'],
    nocode: ['Please type the code shown on the stage screen.', 'សូមវាយលេខកូដដែលបង្ហាញលើអេក្រង់ក្នុងសាល។'],
    locked: ['Too many wrong codes. Please wait 10 minutes or ask the host.', 'ខុសលេខកូដច្រើនដងពេក។ សូមរង់ចាំ ១០នាទី ឬសួរអ្នកគ្រប់គ្រង។'],
    far: ['You are {d} m from the venue. Check-in works only within {r} m of the hall. Please come closer and try again.', 'អ្នកនៅឆ្ងាយពីកន្លែងប្រជុំ {d} ម៉ែត្រ។ ការចុះឈ្មោះអាចធ្វើបានតែក្នុងចម្ងាយ {r} ម៉ែត្រពីសាលប៉ុណ្ណោះ។ សូមចូលមកជិតជាងនេះ ហើយព្យាយាមម្តងទៀត។'],
    lowacc: ['Your phone’s location is too vague (±{a} m). Go near a window or outside, turn on GPS (high accuracy) and try again.', 'ទីតាំងទូរស័ព្ទមិនច្បាស់ (±{a} ម៉ែត្រ)។ សូមទៅជិតបង្អួច ឬខាងក្រៅ បើក GPS ហើយព្យាយាមម្តងទៀត។'],
    denied: ['Location is needed to check in. Allow location for this page in your browser settings, then try again.', 'ត្រូវការទីតាំងដើម្បីចុះឈ្មោះ។ សូមអនុញ្ញាតទីតាំងសម្រាប់ទំព័រនេះក្នុងការកំណត់កម្មវិធីរុករក ហើយព្យាយាមម្តងទៀត។'],
    timeout: ['Could not get your location. Move near a window or outside and try again.', 'មិនអាចទទួលបានទីតាំងរបស់អ្នកទេ។ សូមទៅជិតបង្អួច ឬខាងក្រៅ ហើយព្យាយាមម្តងទៀត។'],
    unsupported: ['This browser cannot give a location. Open this page in Chrome or Safari.', 'កម្មវិធីរុករកនេះមិនអាចផ្តល់ទីតាំងបានទេ។ សូមបើកទំព័រនេះក្នុង Chrome ឬ Safari។'],
    noloc: ['Location is needed to check in. Allow location and try again.', 'ត្រូវការទីតាំងដើម្បីចុះឈ្មោះ។ សូមអនុញ្ញាតទីតាំង ហើយព្យាយាមម្តងទៀត។'],
    slow: ['Too many tries. Please wait a few minutes.', 'ព្យាយាមច្រើនដងពេក។ សូមរង់ចាំបន្តិច។'],
    net: ['No connection to the server. Check your internet and try again.', 'មិនអាចភ្ជាប់ទៅម៉ាស៊ីនមេបានទេ។ សូមពិនិត្យអ៊ីនធឺណិត ហើយព្យាយាមម្តងទៀត។'],
    noapi: ['Check-in is not set up yet. Please tell the host.', 'ប្រព័ន្ធចុះឈ្មោះមិនទាន់រួចរាល់ទេ។ សូមប្រាប់អ្នកគ្រប់គ្រង។'],
    name: ['Please type your full name (first name and family name).', 'សូមវាយឈ្មោះពេញរបស់អ្នក (នាមខ្លួន និងនាមត្រកូល)។'],
    nowalk: ['Only people on the list can check in. Please ask the host.', 'មានតែអ្នកដែលមានឈ្មោះក្នុងបញ្ជីប៉ុណ្ណោះដែលអាចចុះឈ្មោះបាន។ សូមសួរអ្នកគ្រប់គ្រង។'],
    person: ['Please choose your name first.', 'សូមជ្រើសរើសឈ្មោះរបស់អ្នកជាមុនសិន។'],
    notchecked: ['You have not checked in for this session yet.', 'អ្នកមិនទាន់បានចុះឈ្មោះសម្រាប់វគ្គនេះទេ។'],
    nocert: ['There is no certificate for this session.', 'គ្មានវិញ្ញាបនបត្រសម្រាប់វគ្គនេះទេ។'],
    noevent: ['This session was not found. Please scan the QR code again.', 'រកមិនឃើញវគ្គនេះទេ។ សូមស្កេនកូដ QR ម្តងទៀត។'],
    notfound: ['We could not find that name. Check the spelling, or try your name in Khmer or in the other order.', 'រកមិនឃើញឈ្មោះនេះទេ។ សូមពិនិត្យអក្ខរាវិរុទ្ធ ឬសាកល្បងវាយជាអក្សរខ្មែរ ឬប្តូរលំដាប់ឈ្មោះ។'],
    short: ['Please type at least 3 letters.', 'សូមវាយយ៉ាងហោចណាស់ ៣អក្សរ។'],
    pending: ['Thank you. The host will confirm your name shortly, then you can get your certificate here.', 'សូមអរគុណ។ អ្នកគ្រប់គ្រងនឹងបញ្ជាក់ឈ្មោះរបស់អ្នកឆាប់ៗ បន្ទាប់មកអ្នកអាចយកវិញ្ញាបនបត្រនៅទីនេះ។'],
    already: ['You already checked in at {t}.', 'អ្នកបានចុះឈ្មោះរួចហើយនៅម៉ោង {t}។'],
    certwait: ['Your name is waiting for the host to confirm. Please try again later.', 'ឈ្មោះរបស់អ្នកកំពុងរង់ចាំអ្នកគ្រប់គ្រងបញ្ជាក់។ សូមព្យាយាមម្តងទៀតពេលក្រោយ។'],
    blocked: ['This name cannot check in or get a certificate. Please see the organisers.', 'ឈ្មោះនេះមិនអាចចុះឈ្មោះ ឬទទួលវិញ្ញាបនបត្របានទេ។ សូមទាក់ទងអ្នករៀបចំ។'],
    generic: ['Something went wrong. Please try again.', 'មានបញ្ហាអ្វីមួយ។ សូមព្យាយាមម្តងទៀត។'],
    drawfail: ['The certificate could not be drawn on this phone. Try another browser (Chrome or Safari).', 'មិនអាចគូរវិញ្ញាបនបត្រលើទូរស័ព្ទនេះបានទេ។ សូមសាកល្បងកម្មវិធីរុករកផ្សេង (Chrome ឬ Safari)។']
  };
  function fill(s, v) { return s.replace(/\{(\w+)\}/g, function (_, k) { return v && v[k] != null ? v[k] : ''; }); }
  function msg(key, v) { var m = M[key] || M.generic; return bi(fill(m[0], v), fill(m[1], v)); }
  function show(el, kind, key, v) { el.innerHTML = key ? '<div class="msg ' + kind + '">' + msg(key, v) + '</div>' : ''; }
  function errKey(r) { var e = r && r.error; return M[e] ? e : (e === 'net' ? 'net' : 'generic'); }

  var events = [], ev = null, who = null, fix = null, locBusy = false, certReq = 0;

  /* ---------- start ---------- */
  function init() {
    CPA.api({ a: 'events', e: (CPA.q.get('e') || '').toLowerCase() }).then(function (r) {
      $('loading').hidden = true;
      if (!r || !r.ok) { $('picker').hidden = false; $('picker').innerHTML = '<div class="msg err">' + msg(r && r.error === 'noapi' ? 'noapi' : 'net') + '</div><button class="btn-main" id="retry">Try again<small>ព្យាយាមម្តងទៀត</small></button>'; $('retry').onclick = function () { location.reload(); }; return; }
      events = r.events || [];
      var id = (CPA.q.get('e') || '').toLowerCase(), pick = events.filter(function (e) { return e.id === id; })[0];
      if (pick) return choose(pick);
      if (id) { $('picker').hidden = false; $('picker').innerHTML = '<div class="msg err">' + msg('noevent') + '</div>'; return; }
      var open = events.filter(function (e) { return e.state === 'open'; });
      if (open.length === 1 && events.length === 1) return choose(open[0]);
      listEvents();
    });
  }
  function listEvents() {
    var p = $('picker'); p.hidden = false;
    if (!events.length) { p.innerHTML = '<div class="msg info">' + bi('No sessions yet.', 'មិនទាន់មានវគ្គទេ។') + '</div>'; return; }
    events.sort(function (a, b) { return (a.state === 'open' ? 0 : 1) - (b.state === 'open' ? 0 : 1) || (a.date < b.date ? -1 : 1); });
    p.innerHTML = '<h2>Choose your session<span class="km">ជ្រើសរើសវគ្គ</span></h2>' + events.map(function (e) {
      return '<button type="button" class="match" data-id="' + esc(e.id) + '"><b>' + esc(e.titleEn || e.id) + '</b> <span class="chip ' + esc(e.state) + '">' + esc({ open: 'Open', soon: 'Soon', closed: 'Closed' }[e.state] || e.state) + '</span>' +
        (e.titleKm ? '<span class="km">' + esc(e.titleKm) + '</span>' : '') + '<span class="km">' + esc(CPA.niceDate(e.date)) + (e.start ? ' · ' + esc(e.start) + (e.end ? '–' + esc(e.end) : '') : '') + '</span></button>';
    }).join('');
    p.querySelectorAll('button.match').forEach(function (b) { b.onclick = function () { var e = events.filter(function (x) { return x.id === b.getAttribute('data-id'); })[0]; p.hidden = true; history.replaceState(null, '', '?e=' + encodeURIComponent(e.id)); choose(e); }; });
  }
  function choose(e) {
    ev = e; $('picker').hidden = true; $('main').hidden = false;
    var st = { open: ['Open now', 'កំពុងបើក'], soon: ['Opens at ' + (e.start || ''), 'បើកនៅម៉ោង ' + (e.start || '')], closed: ['Closed', 'បានបិទ'] }[e.state] || ['', ''];
    $('evline').innerHTML = '<b>' + esc(e.titleEn || e.id) + '</b>' + (e.titleKm ? '<span class="km">' + esc(e.titleKm) + '</span>' : '') +
      '<div>' + esc(CPA.niceDate(e.date)) + (e.start ? ' · ' + esc(e.start) + (e.end ? '–' + esc(e.end) : '') : '') + ' <span class="chip ' + esc(e.state) + '">' + esc(st[0]) + ' · ' + esc(st[1]) + '</span></div>';
    document.title = (e.titleEn || 'Check-in') + ' · CPA';
    $('codeBox').hidden = !e.needsCode;
    $('notListed').hidden = !e.walkins;
    $('tabCert').hidden = !e.cert; if (!e.cert) $('tabs').style.gridTemplateColumns = '1fr';
    if (e.own) { // an organiser's event: everyone types their own name
      step('sw'); $('wback').hidden = true; $('swTitle').hidden = true; $('swHint').hidden = true; $('swOwn').hidden = false;
    }
    if (e.state === 'soon') show($('s1msg'), 'info', 'soon', { t: e.start });
    else if (e.state === 'closed') show($('s1msg'), 'warn', 'closed');
    var mine = remembered(), user = signedIn(); if ((user || mine) && e.cert) renderMe(user || mine);
    if (user && e.state === 'open' && !e.own) pickPerson(user); // signed in: straight to the code ("Change" picks someone else)
  }
  function signedIn() { try { return CPA.store('cpa_session') ? JSON.parse(CPA.store('cpa_user') || 'null') : null; } catch (e) { return null; } }

  /* ---------- tabs ---------- */
  function tab(which) {
    $('tabCi').className = which === 'ci' ? 'on' : ''; $('tabCert').className = which === 'cert' ? 'on' : '';
    $('paneCi').hidden = which !== 'ci'; $('paneCert').hidden = which !== 'cert';
  }
  $('tabCi').onclick = function () { tab('ci'); };
  $('tabCert').onclick = function () { tab('cert'); };

  /* ---------- finding a name ---------- */
  function remembered() { try { return JSON.parse(CPA.store('cpa_me_' + ev.id) || 'null'); } catch (e) { return null; } }
  function remember(p) { CPA.store('cpa_me_' + ev.id, JSON.stringify({ id: p.id, km: p.km, en: p.en, dr: p.dr })); }
  function nameHtml(p) { return '<b>' + esc((p.dr === false || (ev && ev.own) ? '' : 'Dr. ') + (p.en || '')) + '</b>' + (p.km ? '<span class="km">' + esc(p.km) + '</span>' : ''); } // an organiser's guests are not all doctors

  function search(input, outEl, msgEl, btn, onPick) {
    var q = input.value.trim();
    if (q.length < 3) { show(msgEl, 'warn', 'short'); outEl.innerHTML = ''; return; }
    btn.disabled = true; show(msgEl, 'info', null); outEl.innerHTML = '<div class="hint"><span class="spin"></span>…</div>';
    CPA.api({ a: 'lookup', q: q }).then(function (r) {
      btn.disabled = false; outEl.innerHTML = '';
      if (!r || !r.ok) return show(msgEl, 'err', errKey(r));
      if (!r.matches.length) return show(msgEl, 'warn', 'notfound');
      show(msgEl, 'info', null);
      r.matches.forEach(function (p) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'match';
        b.innerHTML = nameHtml(p) + '<span class="km" style="color:var(--blue)">That’s me · នេះគឺខ្ញុំ</span>';
        b.onclick = function () { onPick(p); }; outEl.appendChild(b);
      });
    });
  }
  $('find').onclick = function () { search($('q'), $('matches'), $('s1msg'), $('find'), pickPerson); };
  $('q').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); $('find').click(); } });
  $('cfind').onclick = function () { search($('cq'), $('cmatches'), $('cmsg'), $('cfind'), function (p) { $('cmatches').innerHTML = ''; getCert(p); }); };
  $('cq').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); $('cfind').click(); } });

  /* ---------- check in ---------- */
  function step(n) { ['s1', 'sw', 's2', 's3'].forEach(function (id) { $(id).hidden = id !== n; }); window.scrollTo(0, 0); }
  function pickPerson(p) { who = { person: p }; fix = null; enterStep2(); }
  $('notListed').onclick = function () { step('sw'); };
  $('wback').onclick = function () { step('s1'); };
  $('wnext').onclick = function () {
    var en = $('wen').value.trim().replace(/\s+/g, ' '), km = $('wkm').value.trim();
    if (en.length < 3 && km.length < 2) return show($('swmsg'), 'warn', 'name');
    if (en && en.split(' ').length < 2 && !km) return show($('swmsg'), 'warn', 'name');
    show($('swmsg'), 'info', null);
    who = { walk: { en: en, km: km, phone: $('wph').value.trim() } }; fix = null; enterStep2();
  };
  $('change').onclick = function () { goReq++; who = null; fix = null; $('go').disabled = false; $('loc').hidden = true; show($('s2msg'), 'info', null); step(ev.own ? 'sw' : 's1'); };

  /* ---- the participant's map: the hall circle, and where they are ---- */
  var MAP = null, mapAsked = false;
  function showMap() {
    var on = !!(ev.hasPlace && ev.lat != null);
    $('ckMap').hidden = !on; $('ckMapNote').hidden = !on;
    if (!on) return;
    if (MAP) { MAP.forgetYou(); MAP.refresh(); MAP.set(ev.lat, ev.lng, ev.radius, true); return; }
    if (mapAsked) return; mapAsked = true;
    CPAMap.create($('ckMap'), null).then(function (m) { MAP = m; if (!m) { mapAsked = false; $('ckMapNote').hidden = true; return; } m.set(ev.lat, ev.lng, ev.radius, true); if (fix) m.you(fix.lat, fix.lng, fix.acc); });
  }
  function metres(a, b, c, d) { var r = Math.PI / 180, x = Math.sin((c - a) * r / 2), y = Math.sin((d - b) * r / 2), h = x * x + Math.cos(a * r) * Math.cos(c * r) * y * y; return 2 * 6371000 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)); }
  function whereLine(b) { // the same allowance the server uses for a vague signal
    if (!ev.hasPlace || ev.lat == null) return '';
    var d = Math.round(metres(b.lat, b.lng, ev.lat, ev.lng)), inside = d <= ev.radius + (b.acc > 30 ? Math.min(b.acc, 50) : 0);
    return '<div style="font-weight:700;margin-top:4px;color:' + (inside ? 'var(--green, #1b7f3b)' : 'var(--red, #c0392b)') + '">' +
      (inside ? bi('You are inside the circle (' + d + ' m)', 'អ្នកនៅក្នុងរង្វង់ (' + d + ' ម៉ែត្រ)') : bi('You are ' + d + ' m away. Come within ' + ev.radius + ' m.', 'អ្នកនៅឆ្ងាយ ' + d + ' ម៉ែត្រ។ សូមចូលក្នុងចម្ងាយ ' + ev.radius + ' ម៉ែត្រ។')) + '</div>';
  }

  function enterStep2() {
    var p = who.person || { en: who.walk.en, km: who.walk.km, dr: true };
    $('who').innerHTML = nameHtml(p); $('code').value = ''; show($('s2msg'), 'info', null);
    $('go').disabled = false; step('s2');
    showMap();
    if (ev.hasPlace && ev.state === 'open') startLocating();
    if (ev.state !== 'open') show($('s2msg'), ev.state === 'soon' ? 'info' : 'warn', ev.state === 'soon' ? 'soon' : 'closed', { t: ev.start });
  }
  function locHtml(text, acc) {
    var w = acc == null ? 8 : acc <= 10 ? 100 : acc <= 25 ? 85 : acc <= 50 ? 60 : acc <= 100 ? 35 : 15;
    $('loc').hidden = false; $('loc').innerHTML = text + '<div class="bar"><i style="width:' + w + '%"></i></div>';
  }
  function locUpdate(b) {
    fix = b;
    var ok = b.acc <= 50;
    locHtml('<span class="spin"></span>' + bi('Your location: accuracy ±' + Math.round(b.acc) + ' m' + (ok ? ' — good' : ' — improving…'), 'ទីតាំង៖ ភាពត្រឹមត្រូវ ±' + Math.round(b.acc) + ' ម៉ែត្រ' + (ok ? ' — ល្អ' : ' — កំពុងកែលម្អ…')) + whereLine(b), b.acc);
    if (MAP) MAP.you(b.lat, b.lng, b.acc);
  }
  function startLocating() {
    if (locBusy) return; locBusy = true; locHtml('<span class="spin"></span>' + bi('Finding your location…', 'កំពុងស្វែងរកទីតាំងរបស់អ្នក…'), null);
    CPA.locate(locUpdate, 12000).then(function (b) { fix = b; locBusy = false; locUpdate(b); $('loc').querySelector('.spin') && $('loc').querySelector('.spin').remove(); })
      .catch(function (e) { locBusy = false; fix = null; var k = e && M[e.code] ? e.code : 'timeout'; $('loc').hidden = true; show($('s2msg'), 'warn', k); });
  }
  function getFix() {
    if (fix && Date.now() - fix.ts < 45000 && fix.acc <= 150) return Promise.resolve(fix);
    locHtml('<span class="spin"></span>' + bi('Finding your location…', 'កំពុងស្វែងរកទីតាំងរបស់អ្នក…'), null);
    return CPA.locate(locUpdate, 15000).then(function (b) { fix = b; return b; });
  }
  $('code').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); $('go').click(); } });
  var goReq = 0;
  $('go').onclick = function () {
    if (!who) return;
    var code = $('code').value.trim(), me = who, my = ++goReq;
    if (ev.needsCode && !code) return show($('s2msg'), 'warn', 'nocode');
    show($('s2msg'), 'info', null); $('go').disabled = true;
    var place = ev.hasPlace ? getFix() : Promise.resolve(null);
    place.then(function (l) {
      if (my !== goReq) return undefined; // the person pressed "Change" meanwhile: send nothing
      var body = { a: 'checkin', e: ev.id, code: code };
      if (me.person) body.pid = me.person.id; else body.walk = me.walk;
      if (l) { body.lat = l.lat; body.lng = l.lng; body.acc = l.acc; }
      return CPA.api(body);
    }, function (e) { if (my === goReq) { $('go').disabled = false; show($('s2msg'), 'err', e && M[e.code] ? e.code : 'timeout'); } return null; }).then(function (r) {
      if (r === null || r === undefined || my !== goReq) return;
      $('go').disabled = false;
      if (!r || !r.ok) { fix = r && (r.error === 'far' || r.error === 'lowacc') ? null : fix; return show($('s2msg'), 'err', errKey(r), r ? { d: r.distance, r: r.radius, a: r.acc, t: r.start } : null); }
      done(r);
    });
  };
  function done(r) {
    var p = r.person; if (r.status === 'ok') remember(p);
    var h = '<div class="big-ok"><div class="tick">✓</div><h2>' + (r.already ? bi('Already checked in', 'បានចុះឈ្មោះរួចហើយ') : bi('You are checked in', 'បានចុះឈ្មោះរួចរាល់')) + '</h2><div class="nm">' + nameHtml(p) + '</div>' +
      '<div class="meta">' + esc(CPA.hm(r.time)) + (r.distance ? ' · ' + esc(r.distance) + ' m' : '') + (ev.points && ev.points !== '0' ? ' · ' + esc(ev.points) + ' points' : '') + '</div></div>';
    if (r.already) h += '<div class="msg info">' + msg('already', { t: CPA.hm(r.time) }) + '</div>';
    if (r.status === 'pending') h += '<div class="msg warn">' + msg('pending') + '</div>';
    if (r.cert) h += '<button type="button" class="btn-main btn-ok" id="toCert">Get my certificate<small>យកវិញ្ញាបនបត្ររបស់ខ្ញុំ</small></button>';
    h += '<button type="button" class="btn-sec" id="again" style="width:100%;margin-top:12px">Check in another person<small>ចុះឈ្មោះអ្នកផ្សេងទៀត</small></button>';
    $('s3').innerHTML = h; step('s3');
    if ($('toCert')) $('toCert').onclick = function () { tab('cert'); getCert(p); };
    $('again').onclick = function () { who = null; fix = null; $('q').value = ''; $('matches').innerHTML = ''; $('wen').value = ''; $('wkm').value = ''; $('wph').value = ''; $('loc').hidden = true; show($('s1msg'), 'info', null); step(ev.own ? 'sw' : 's1'); };
  }

  /* ---------- certificate ---------- */
  function renderMe(p) {
    $('cMe').hidden = false;
    $('cMe').innerHTML = '<div class="who"><div>' + nameHtml(p) + '</div></div><button type="button" class="btn-main btn-ok" id="meGo">Get my certificate<small>យកវិញ្ញាបនបត្ររបស់ខ្ញុំ</small></button>' +
      '<button type="button" class="btn-sec" id="meOther" style="width:100%;margin-top:10px">This is not me<small>នេះមិនមែនខ្ញុំទេ</small></button>';
    $('cFind').hidden = true;
    $('meGo').onclick = function () { getCert(p); };
    $('meOther').onclick = function () { $('cMe').hidden = true; $('cFind').hidden = false; $('cOut').hidden = true; show($('cmsg'), 'info', null); try { localStorage.removeItem('cpa_me_' + ev.id); } catch (e) { } };
  }
  function getCert(p) {
    var my = ++certReq; $('cOut').hidden = true; $('c1').hidden = false;
    $('cmsg').innerHTML = '<div class="msg info"><span class="spin"></span>' + bi('Making your certificate…', 'កំពុងរៀបចំវិញ្ញាបនបត្ររបស់អ្នក…') + '</div>';
    tab('cert');
    CPA.api({ a: 'cert', e: ev.id, pid: p.id }).then(function (r) {
      if (my !== certReq) return;
      if (!r || !r.ok) return show($('cmsg'), r && r.error === 'notchecked' ? 'warn' : 'err', errKey(r));
      var cv = $('cv'), d = { km: r.person.km, en: r.person.en, dr: r.person.dr, no: r.no, ev: r.ev, signs: r.signs };
      return CPACert.draw(cv, d, '').then(function () { return CPACert.toJpeg(cv, .92); }).then(function (jpg) {
        if (my !== certReq) return;
        var url = URL.createObjectURL(jpg), base = 'CPA Certificate - ' + CPA.safeName(r.person.en) + ' - ' + ev.id;
        $('cmsg').innerHTML = ''; $('c1').hidden = true;
        $('cOut').hidden = false;
        $('cOut').innerHTML = '<div class="big-ok" style="padding-bottom:0"><h2>' + bi('Your certificate', 'វិញ្ញាបនបត្ររបស់អ្នក') + '</h2><div class="meta">No. ' + esc(r.no) + '</div></div>' +
          '<img alt="Certificate" src="' + url + '"><div class="btns"><a class="btn btn-main" id="dlJpg" href="' + url + '" download="' + esc(base) + '.jpg" style="margin-top:0">Download picture (JPG)<small>ទាញយករូបភាព</small></a>' +
          '<button type="button" class="btn-sec" id="dlPdf">Download PDF<small>ទាញយក PDF</small></button></div>' +
          '<div class="hint">If the download does not start, press and hold the picture and choose “Save image”.<span class="km">បើមិនអាចទាញយក សូមចុចលើរូបភាពឲ្យយូរ ហើយជ្រើស «រក្សាទុករូបភាព»។</span></div>' +
          '<button type="button" class="btn-sec" id="cBack" style="width:100%;margin-top:6px">Back<small>ត្រឡប់</small></button>';
        $('dlPdf').onclick = function () { CPACert.toPdf(jpg, CPACert.W, CPACert.H).then(function (pdf) { CPA.download(base + '.pdf', pdf); }); };
        $('cBack').onclick = function () { $('cOut').hidden = true; $('c1').hidden = false; var m = remembered(); if (m) renderMe(m); };
      });
    }).catch(function () { if (my === certReq) show($('cmsg'), 'err', 'drawfail'); });
  }

  init();
})();
