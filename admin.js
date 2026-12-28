/* Admin page: sessions (place + code rules), stage screen (rotating code + QR), attendance, people list. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id), esc = CPA.esc;
  let KEY = ''; try { KEY = sessionStorage.getItem('cpa_admin') || ''; } catch (e) { }
  let EVS = [], cur = '', PEOPLE = null, ROWS = [], stageEv = null, stageT = [], attT = null, serverNow = '';
  const A = (a, body) => CPA.api(Object.assign({ a }, body || {}), KEY).then(r => { if (r && r.error === 'key') logout('Wrong admin key.'); return r; });
  const sameChars = s => String(s == null ? '' : s);
  const ERR = { key: 'Wrong admin key.', locked: 'Too many wrong tries. Wait 10 minutes.', noapi: 'The backend link is missing in config.js.', net: 'No connection to the backend. Check the internet and the link in config.js.',
    id: 'The ID must be 2–20 letters, digits or dashes (a–z, 0–9, -).', date: 'Please choose the date.', place: 'The latitude/longitude are not valid.', nologin: 'Make a login for this person first.', hascheckins: 'This session already has check-ins, so it cannot be deleted. Set its mode to “off” instead.',
    already: 'This person is already checked in for this session.', none: 'Not found.', empty: 'Nothing to import.', bad: 'Something went wrong.', slow: 'Too many requests. Wait a minute.', blocked: 'This person is blocked. Unblock them in the People tab first.',
    price: 'Type a price above 0.',
    user: 'User name: 3–30 characters, using a–z, 0–9, dot, dash or _ (no spaces).', taken: 'That user name is already used by someone else.', short: 'The password needs at least 6 characters.' };
  const err = r => ERR[r && r.error] || ('Error: ' + ((r && (r.error || r.detail)) || 'unknown'));
  const note = (el, kind, html) => { el.innerHTML = html ? '<div class="msg ' + kind + '">' + html + '</div>' : ''; };

  /* ---------------- login ---------------- */
  function showLogin(msgText) { $('app').hidden = true; $('login').hidden = false; note($('lmsg'), 'err', msgText ? esc(msgText) : ''); }
  function logout(msgText) { KEY = ''; try { sessionStorage.removeItem('cpa_admin'); } catch (e) { } closeStage(); showLogin(msgText); }
  $('enter').onclick = () => { KEY = $('key').value.trim(); if (!KEY) return; $('enter').disabled = true; A('admin-ping').then(r => { $('enter').disabled = false; if (r && r.ok) { try { sessionStorage.setItem('cpa_admin', KEY); } catch (e) { } $('key').value = ''; start(r); } else if (!r || r.error !== 'key') { KEY = ''; note($('lmsg'), 'err', esc(err(r))); } }); };
  $('key').addEventListener('keydown', e => { if (e.key === 'Enter') $('enter').click(); });
  $('keyShow').onchange = () => $('key').classList.toggle('shown', $('keyShow').checked);
  $('out').onclick = () => logout('');
  function boot() {
    if (!CPA.API) { $('login').hidden = false; note($('lmsg'), 'err', esc(ERR.noapi)); return; }
    if (!KEY) return showLogin();
    A('admin-ping').then(r => { if (r && r.ok) start(r); else if (r && r.error === 'key') { } else { KEY = ''; showLogin(err(r)); } });
  }
  function start(r) {
    $('login').hidden = true; $('app').hidden = false; serverNow = r && r.now || ''; $('who').textContent = serverNow ? 'Server time ' + CPA.hm(serverNow) + ' (Phnom Penh)' : '';
    loadEvents().then(() => tab('events'));
  }

  /* ---------------- tabs ---------------- */
  function tab(t) {
    document.querySelectorAll('#nav button').forEach(b => b.className = b.getAttribute('data-t') === t ? 'on' : '');
    ['events', 'stage', 'att', 'program', 'badges', 'certs', 'people', 'orgs', 'help'].forEach(n => $('p-' + n).hidden = n !== t);
    clearInterval(attT); attT = null;
    if (t === 'program') loadProgram();
    if (t === 'badges') loadBadges();
    if (t === 'certs') CPACertMaker.open({ A, err, events: () => EVS, wording: Object.assign({}, WORDING, dateLines('2026-12-19')) });
    if (t === 'att') { loadAtt(); attT = setInterval(() => { if (!document.hidden && !$('p-att').hidden) loadAtt(true); }, 15000); }
    if (t === 'people') loadPeople();
    if (t === 'orgs') loadOrgs();
    if (t === 'stage') renderStageInfo();
  }
  document.querySelectorAll('#nav button').forEach(b => b.onclick = () => tab(b.getAttribute('data-t')));
  $('sheet').onclick = () => { const w = window.open('', '_blank'); A('admin-sheet').then(r => { if (r && r.ok && w) w.location = r.url; else { if (w) w.close(); alert(err(r)); } }); };

  /* ---------------- sessions ---------------- */
  const MON_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const MON_KM = ['មករា', 'កុម្ភៈ', 'មីនា', 'មេសា', 'ឧសភា', 'មិថុនា', 'កក្កដា', 'សីហា', 'កញ្ញា', 'តុលា', 'វិច្ឆិកា', 'ធ្នូ'];
  const kd = n => String(n).replace(/\d/g, d => String.fromCharCode(0x17E0 + +d));
  function dateLines(ymd) {
    const m = String(ymd || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); if (!m) return { date2Km: '', dateEn: '' };
    return { date2Km: 'រាជធានីភ្នំពេញ ថ្ងៃទី' + kd(+m[3]) + ' ខែ' + MON_KM[+m[2] - 1] + ' ឆ្នាំ' + kd(m[1]), dateEn: 'Phnom Penh, ' + MON_EN[+m[2] - 1] + ' ' + (+m[3]) + ', ' + m[1] };
  }
  const WORDING = {
    body1Km: 'ដែលបានចូលរួមក្នុងសន្និសីទលើកទី៨',
    themeKm: 'ទស្សនវិស័យថ្មីក្នុងការគ្រប់គ្រងជំងឺផ្លូវដង្ហើម៖ ការធ្វើរោគវិនិច្ឆ័យ ការព្យាបាល និងការបង្ការ',
    date1Km: 'ថ្ងៃសៅរ៍ ១០កើត ខែមិគសិរ ឆ្នាំមមី អដ្ឋស័ក ពុទ្ធសករាជ ២៥៧០',
    body1En: 'In recognition of participation in the 8th Conference',
    themeEn: 'New Perspective in Respiratory Care: Diagnosis, Treatment and Prevention'
  };
  const TXTF = ['body1Km', 'themeKm', 'date1Km', 'date2Km', 'body1En', 'themeEn', 'dateEn'];
  const TXTL = { body1Km: 'Khmer line 1 (what they attended)', themeKm: 'Khmer theme line', date1Km: 'Khmer date line 1 (lunar date — check it for this day!)', date2Km: 'Khmer date line 2 (place and date)', body1En: 'English line 1', themeEn: 'English theme line', dateEn: 'English place and date' };
  const stateChip = s => '<span class="chip ' + esc(s) + '">' + esc({ open: 'Open now', soon: 'Not open yet', closed: 'Closed' }[s] || s) + '</span>';
  const linkFor = id => new URL('checkin.html?e=' + encodeURIComponent(id), location.href).href;

  const own = () => EVS.filter(e => !e.owner); // the association's sessions (organisers' paid events are kept apart)
  function loadEvents() {
    return A('admin-events').then(r => {
      if (!r || !r.ok) { note($('evlist'), 'err', esc(err(r))); return; }
      EVS = (r.events || []).slice().sort((a, b) => (a.date + a.start) < (b.date + b.start) ? -1 : 1); serverNow = r.now || serverNow;
      $('who').textContent = serverNow ? 'Server time ' + CPA.hm(serverNow) + ' (Phnom Penh)' : '';
      if (!cur || !EVS.some(e => e.id === cur)) { const m = own(), o = m.filter(e => e.state === 'open')[0] || m[m.length - 1] || EVS[0]; cur = o ? o.id : ''; }
      const opts = EVS.map(e => '<option value="' + esc(e.id) + '"' + (e.id === cur ? ' selected' : '') + '>' + esc(e.titleEn || e.id) + ' · ' + esc(e.date) + '</option>').join('');
      $('stSel').innerHTML = opts; $('atSel').innerHTML = opts;
      renderEvents();
    });
  }
  function renderEvents() {
    $('evform').hidden = true; $('evlist').hidden = false; $('newEv').hidden = false;
    if (!EVS.length) { $('evlist').innerHTML = '<div class="msg info">No sessions yet. Press “+ New session” to make the first one (for example Day 2).</div>'; return; }
    $('evlist').innerHTML = EVS.map(e => {
      const place = e.lat && e.lng && +e.radius > 0 ? e.lat + ', ' + e.lng + ' · ' + e.radius + ' m' : '<b style="color:var(--red)">no place set — location rule OFF</b>';
      return '<div class="evcard" data-id="' + esc(e.id) + '"><div class="bar2" style="margin:0"><h3>' + esc(e.titleEn || e.titleKm || e.id) + '</h3>' + stateChip(e.state) + (e.owner ? '<span class="chip soon">Organiser: ' + esc(e.owner) + '</span>' : '') + '</div>' +
        (e.titleKm ? '<div class="sub">' + esc(e.titleKm) + '</div>' : '') +
        '<div class="sub">' + esc(CPA.niceDate(e.date)) + ' · ' + esc(e.start) + '–' + esc(e.end) + (e.mode !== 'auto' ? ' · mode: <b>' + esc(e.mode) + '</b>' : '') + '</div>' +
        '<div class="sub">Place: ' + place + ' · code: ' + esc(e.codeMode === 'rotating' ? 'rotating (' + e.rotateMin + ' min)' : e.codeMode === 'fixed' ? 'fixed' : 'none') + ' · points: ' + esc(e.points || '0') + ' · certificate: ' + (e.cert === '1' ? 'yes' : 'no') + '</div>' +
        '<div class="sub">Checked in: <b>' + esc(e.count.ok) + '</b>' + (e.count.pending ? ' · waiting for approval: <b style="color:#7a5a08">' + esc(e.count.pending) + '</b>' : '') + ' · ID: <code>' + esc(e.id) + '</code></div>' +
        '<div class="acts"><button type="button" class="btn-main" data-a="stage">Stage screen</button><button type="button" class="btn-sec" data-a="att">Attendance</button><button type="button" class="btn-sec" data-a="edit">Edit</button><button type="button" class="btn-sec" data-a="dup">Duplicate for another day</button><button type="button" class="btn-sec" data-a="copy">Copy check-in link</button></div></div>';
    }).join('');
  }
  $('evlist').onclick = ev => {
    const b = ev.target.closest('button[data-a]'); if (!b) return; const id = b.closest('.evcard').getAttribute('data-id'), e = EVS.filter(x => x.id === id)[0], a = b.getAttribute('data-a');
    cur = id; $('stSel').value = id; $('atSel').value = id;
    if (a === 'stage') { tab('stage'); } else if (a === 'att') tab('att'); else if (a === 'edit') form(e, false); else if (a === 'dup') form(e, true);
    else if (a === 'copy') copyText(linkFor(id), b);
  };
  function copyText(t, btn) {
    const done = () => { if (btn) { const o = btn.innerHTML; btn.textContent = 'Copied ✓'; setTimeout(() => btn.innerHTML = o, 1600); } };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, () => prompt('Copy this link:', t)); else prompt('Copy this link:', t);
  }
  $('newEv').onclick = () => form(null, false);

  function blank() {
    const mine = own(), last = mine[mine.length - 1];
    let d = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
    if (last && last.date) d = new Date(Date.parse(last.date + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10); // the day after the last session
    const e = Object.assign({ id: '', titleEn: '', titleKm: '', date: d, start: '07:00', end: '17:00', mode: 'auto', lat: '', lng: '', radius: '100', codeMode: 'rotating', fixedCode: '', rotateMin: '5', points: '', cert: '1', walkins: 'approve', note: '' }, WORDING, dateLines(d));
    e.date1Km = ''; // the lunar date is different every day: the admin types it (an empty line is better than a wrong date)
    if (last) {
      ['lat', 'lng', 'radius', 'codeMode', 'rotateMin', 'cert', 'walkins', 'start', 'end'].forEach(k => e[k] = last[k]);
      ['body1Km', 'themeKm', 'body1En', 'themeEn'].forEach(k => { if (last[k]) e[k] = last[k]; });
      e.id = 'day' + (mine.length + 1); e.titleEn = '8th Conference · Day ' + (mine.length + 1); e.titleKm = 'សន្និសីទលើកទី៨ ថ្ងៃទី' + kd(mine.length + 1);
    }
    return e;
  }
  let MAP = null; // the map in the session form
  function form(e, dup) {
    if (MAP) { MAP.remove(); MAP = null; }
    const isNew = !e || dup, v = isNew ? Object.assign(blank(), dup ? e : {}) : e;
    if (dup) { const n = own().length + 1; v.id = 'day' + n; v.titleEn = (e.titleEn || '').replace(/\d+\s*$/, '') + n; v.titleKm = (e.titleKm || '').replace(/[\u17E0-\u17E9\d]+\s*$/, '') + kd(n); v.state = ''; const dt = new Date(Date.parse(e.date + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10); v.date = dt; Object.assign(v, dateLines(dt)); v.date1Km = ''; v.note = ''; }
    const f = (k, label, type, extra) => '<div><label for="f_' + k + '">' + label + '</label><input type="' + (type || 'text') + '" id="f_' + k + '" value="' + esc(sameChars(v[k])) + '" ' + (extra || '') + '></div>';
    const sel = (k, label, opts) => '<div><label for="f_' + k + '">' + label + '</label><select id="f_' + k + '">' + opts.map(o => '<option value="' + o[0] + '"' + (String(v[k]) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></div>';
    $('evlist').hidden = true; $('newEv').hidden = true; const fm = $('evform'); fm.hidden = false;
    fm.innerHTML = '<h2>' + (isNew ? 'New session' : 'Edit session') + '</h2><div class="row">' +
      f('id', 'ID (used in the link)', 'text', (isNew ? '' : 'readonly ') + 'maxlength="20" placeholder="day2"') + f('titleEn', 'Title (English)') + f('titleKm', 'Title (Khmer)') + f('date', 'Date', 'date') + f('start', 'Opens at', 'time') + f('end', 'Closes at', 'time') +
      sel('mode', 'Check-in mode', [['auto', 'Automatic (by date and times)'], ['on', 'Force open'], ['off', 'Force closed']]) + f('points', 'Points on the certificate (0 = no seal)', 'number', 'min="0" max="99"') +
      sel('cert', 'Certificate after check-in', [['1', 'Yes'], ['0', 'No']]) + sel('walkins', 'People not on the list', [['approve', 'Can check in; I approve them'], ['off', 'Not allowed']]) + '</div>' +
      '<h3 style="margin:18px 0 0;font-size:17px">Place and distance<span class="km">ទីតាំង និងចម្ងាយ</span></h3>' +
      '<div class="hint">Stand in the hall near the stage, press the button and wait until the accuracy is below 20 m. Or paste a map link / coordinates.</div>' +
      '<div class="row">' + f('lat', 'Latitude', 'text', 'inputmode="decimal" placeholder="11.556400"') + f('lng', 'Longitude', 'text', 'inputmode="decimal" placeholder="104.928200"') + f('radius', 'Allowed distance (metres)', 'number', 'min="0" max="2000"') + '</div>' +
      '<div class="bar2"><button type="button" class="btn-sec small" id="fHere">Use my current location</button><span class="mini" id="fHereMsg"></span></div>' +
      '<div class="bar2"><input type="text" id="f_map" placeholder="Paste a Google Maps / OpenStreetMap link, or “11.5564, 104.9282”" style="min-width:min(520px,100%);flex:1"><span class="mini" id="fMapMsg"></span></div>' +
      '<div class="bar2"><label for="f_rr" style="margin:0">Distance</label><input type="range" id="f_rr" min="30" max="500" step="10" style="flex:1;min-width:180px;padding:0"><b id="fRadTxt"></b></div>' +
      '<div id="fMapBox" class="mapbox"></div><div class="mini">Tap the map or drag the pin to the hall. · ចុចលើផែនទី ឬអូសម្ជុលទៅសាល។</div>' +
      '<div class="mini" id="fPlaceInfo"></div>' +
      '<h3 style="margin:18px 0 0;font-size:17px">Code on the stage screen<span class="km">លេខកូដលើអេក្រង់</span></h3><div class="row">' +
      sel('codeMode', 'Code type', [['rotating', 'Rotating (recommended)'], ['fixed', 'Fixed code'], ['none', 'No code (location only)']]) + f('rotateMin', 'Rotating: new code every (minutes)', 'number', 'min="1" max="60"') + f('fixedCode', 'Fixed code (digits, e.g. 4829)', 'text', 'inputmode="numeric" maxlength="12"') + '</div>' +
      '<h3 style="margin:18px 0 0;font-size:17px">Wording on the certificate<span class="km">អត្ថបទលើវិញ្ញាបនបត្រ</span></h3><div class="bar2"><button type="button" class="btn-sec small" id="fWord">Fill the 8th Conference wording</button><button type="button" class="btn-sec small" id="fDates">Update the Gregorian date lines from the date</button></div>' +
      TXTF.map(k => '<div><label for="f_' + k + '">' + TXTL[k] + '</label><textarea class="t" id="f_' + k + '"' + (k === 'date1Km' ? ' placeholder="' + esc(WORDING.date1Km) + '"' : '') + '>' + esc(sameChars(v[k])) + '</textarea></div>').join('') +
      '<div>' + '<label for="f_note">Private note (not shown to anyone)</label><input type="text" id="f_note" value="' + esc(sameChars(v.note)) + '"></div>' +
      '<div id="fmsg"></div><div class="bar2" style="margin-top:14px"><button type="button" class="btn-main" id="fSave" style="margin:0;width:auto">Save session</button><button type="button" class="btn-sec" id="fCancel">Cancel</button>' + (isNew ? '' : '<button type="button" class="btn-warn" id="fDel" style="margin-left:auto">Delete session</button>') + '</div>';
    const upd = move => { // move: bring the map to the point (typed or found, not tapped)
      const m = $('f_codeMode').value; $('f_fixedCode').parentNode.hidden = m !== 'fixed'; $('f_rotateMin').parentNode.hidden = m !== 'rotating';
      const la = $('f_lat').value.trim(), lo = $('f_lng').value.trim(), r = parseFloat($('f_radius').value);
      $('fPlaceInfo').innerHTML = la && lo ? (r > 0 ? 'Rule ON: people must be within <b>' + esc(r) + ' m</b> of this point. <a target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat=' + encodeURIComponent(la) + '&mlon=' + encodeURIComponent(lo) + '#map=18/' + encodeURIComponent(la) + '/' + encodeURIComponent(lo) + '">Check it on the map</a>' : 'Distance 0 = location rule OFF.') :
        '<b style="color:var(--red)">No place set: the location rule is OFF, anyone with the code can check in from anywhere.</b>';
      if (r > 0) $('f_rr').value = r; $('fRadTxt').textContent = r > 0 ? r + ' m' : 'off';
      if (MAP) MAP.set(la, lo, r, move === true);
    };
    ['f_codeMode', 'f_radius'].forEach(id => $(id).addEventListener('input', () => upd()));
    ['f_lat', 'f_lng'].forEach(id => $(id).addEventListener('input', () => upd(true)));
    $('f_rr').addEventListener('input', () => { $('f_radius').value = $('f_rr').value; upd(); });
    upd();
    const box = $('fMapBox');
    CPAMap.create(box, (la, lo) => { $('f_lat').value = la.toFixed(6); $('f_lng').value = lo.toFixed(6); upd(); }).then(m => { if (!m) return; if (!box.isConnected) return m.remove(); MAP = m; upd(true); });
    $('fCancel').onclick = renderEvents;
    $('fHere').onclick = () => {
      $('fHere').disabled = true; $('fHereMsg').innerHTML = '<span class="spin"></span>Locating…';
      CPA.locate(b => { $('fHereMsg').innerHTML = '<span class="spin"></span>accuracy ±' + Math.round(b.acc) + ' m…'; }, 25000).then(b => {
        $('f_lat').value = b.lat.toFixed(6); $('f_lng').value = b.lng.toFixed(6); upd(true); $('fHere').disabled = false;
        $('fHereMsg').innerHTML = b.acc <= 20 ? '✓ accuracy ±' + Math.round(b.acc) + ' m — good' : '⚠ accuracy only ±' + Math.round(b.acc) + ' m. Go nearer a window or outside and press again.';
      }).catch(e => { $('fHere').disabled = false; $('fHereMsg').textContent = e && e.code === 'denied' ? 'Location is blocked for this page. Allow it in the browser.' : 'Could not get the location. Paste coordinates instead.'; });
    };
    $('f_map').addEventListener('input', () => { const p = parseMap($('f_map').value); if (p) { $('f_lat').value = p[0]; $('f_lng').value = p[1]; $('fMapMsg').textContent = '✓ ' + p[0] + ', ' + p[1]; upd(true); } else $('fMapMsg').textContent = $('f_map').value.trim() ? 'No coordinates found (short links like maps.app.goo.gl do not contain them).' : ''; });
    $('fWord').onclick = () => { Object.keys(WORDING).filter(k => k !== 'date1Km').forEach(k => $('f_' + k).value = WORDING[k]); fillDates(); };
    $('fDates').onclick = fillDates;
    function fillDates() { const d = dateLines($('f_date').value); $('f_date2Km').value = d.date2Km; $('f_dateEn').value = d.dateEn; }
    // when the date is changed and the two Gregorian date lines were still the automatic ones, keep them in step
    let prevDate = $('f_date').value;
    $('f_date').addEventListener('change', () => { const p = dateLines(prevDate); if ((!$('f_date2Km').value || $('f_date2Km').value === p.date2Km) && (!$('f_dateEn').value || $('f_dateEn').value === p.dateEn)) fillDates(); prevDate = $('f_date').value; });
    $('fSave').onclick = () => save(isNew);
    if ($('fDel')) { let armed = 0; $('fDel').onclick = () => { if (!armed) { armed = 1; $('fDel').textContent = 'Click again to delete'; setTimeout(() => { armed = 0; $('fDel').textContent = 'Delete session'; }, 4000); return; } A('admin-delete-event', { e: v.id }).then(r => { if (r && r.ok) loadEvents(); else note($('fmsg'), 'err', esc(err(r))); }); }; }
    window.scrollTo(0, 0);
  }
  function parseMap(s) {
    s = String(s || '').trim(); let m;
    const ok = (a, b) => { a = parseFloat(a); b = parseFloat(b); return isFinite(a) && isFinite(b) && Math.abs(a) <= 90 && Math.abs(b) <= 180 ? [a.toFixed(6), b.toFixed(6)] : null; };
    if ((m = s.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/))) return ok(m[1], m[2]);
    if ((m = s.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/))) return ok(m[1], m[2]);
    if ((m = s.match(/[?&]mlat=(-?\d+\.\d+)&mlon=(-?\d+\.\d+)/))) return ok(m[1], m[2]);
    if ((m = s.match(/#map=\d+\/(-?\d+\.\d+)\/(-?\d+\.\d+)/))) return ok(m[1], m[2]);
    if ((m = s.match(/[?&](?:q|ll|query)=(-?\d+\.\d+)(?:,|%2C)\s*(-?\d+\.\d+)/))) return ok(m[1], m[2]);
    if ((m = s.match(/^(-?\d{1,2}\.\d+)\s*[, ]\s*(-?\d{1,3}\.\d+)$/))) return ok(m[1], m[2]);
    return null;
  }
  function save(isNew) {
    const g = k => $('f_' + k).value.trim(), o = {};
    ['id', 'titleEn', 'titleKm', 'date', 'start', 'end', 'mode', 'lat', 'lng', 'radius', 'codeMode', 'fixedCode', 'rotateMin', 'points', 'cert', 'walkins', 'note'].concat(TXTF).forEach(k => o[k] = g(k));
    o.id = o.id.toLowerCase();
    if (!/^[a-z0-9-]{2,20}$/.test(o.id)) return note($('fmsg'), 'err', esc(ERR.id));
    if (!o.date) return note($('fmsg'), 'err', esc(ERR.date));
    if (!!o.lat !== !!o.lng) return note($('fmsg'), 'err', 'Fill both latitude and longitude, or leave both empty.');
    if (o.lat && (!isFinite(+o.lat) || !isFinite(+o.lng))) return note($('fmsg'), 'err', esc(ERR.place));
    if (o.codeMode === 'fixed' && !o.fixedCode) return note($('fmsg'), 'err', 'Type the fixed code, or choose another code type.');
    if (isNew && EVS.some(e => e.id === o.id)) return note($('fmsg'), 'err', 'A session with this ID already exists.');
    $('fSave').disabled = true;
    A('admin-save-event', { event: o }).then(r => { $('fSave').disabled = false; if (r && r.ok) { cur = o.id; loadEvents(); } else note($('fmsg'), 'err', esc(err(r))); });
  }

  /* ---------------- stage screen ---------------- */
  $('stSel').onchange = () => { cur = $('stSel').value; $('atSel').value = cur; renderStageInfo(); };
  function evCur() { return EVS.filter(e => e.id === cur)[0]; }
  function renderStageInfo() {
    const e = evCur(); if (!e) { $('stInfo').innerHTML = '<div class="msg info">Make a session first.</div>'; return; }
    $('stInfo').innerHTML = '<div class="msg info">' + esc(e.titleEn || e.id) + ' · ' + stateChip(e.state) + '<br>Check-in link: <code>' + esc(linkFor(e.id)) + '</code></div>';
  }
  $('stCopy').onclick = () => { const e = evCur(); if (e) copyText(linkFor(e.id), $('stCopy')); };
  $('stGo').onclick = () => { const e = evCur(); if (e) openStage(e); };
  $('stPoster').onclick = () => { const e = evCur(); if (e) poster(e); };
  function openStage(e) {
    stageEv = e; const box = $('stage'); box.hidden = false; document.body.style.overflow = 'hidden';
    const link = linkFor(e.id), hasR = e.lat && e.lng && +e.radius > 0;
    box.innerHTML = '<button type="button" class="x" id="stX">Close ✕</button><div class="ttl">' + esc(e.titleEn || e.id) + (e.titleKm ? '<div class="km">' + esc(e.titleKm) + '</div>' : '') + '</div>' +
      '<div class="body"><div class="qrbox"><canvas id="stQr"></canvas></div><div class="codebox"><div class="lbl" id="stLbl">Type this code · វាយលេខកូដនេះ</div><div class="code" id="stCode">······</div><div class="cd" id="stCdBox"><i id="stBar"></i></div><div class="lbl" id="stLeft">&nbsp;</div></div></div>' +
      '<div class="foot">1. Scan the QR code with your phone camera · ស្កេនកូដ QR ដោយកាមេរ៉ាទូរស័ព្ទ<br>2. Choose your name and type the code · ជ្រើសឈ្មោះ ហើយវាយលេខកូដ' + (hasR ? '<br>You must be inside the hall (within ' + esc(e.radius) + ' m) · ត្រូវនៅក្នុងសាល (ក្នុងចម្ងាយ ' + esc(e.radius) + ' ម៉ែត្រ)' : '') + '</div>' +
      '<div class="link">' + esc(link) + '</div><div class="count" id="stCount"></div><div id="stState"></div>';
    try { CPAQR.draw($('stQr'), link, 480); } catch (x) { $('stQr').parentNode.innerHTML = '<div style="color:#13235b;padding:20px;max-width:300px;word-break:break-all">Link too long for the QR maker:<br>' + esc(link) + '</div>'; }
    $('stX').onclick = closeStage;
    if (box.requestFullscreen) box.requestFullscreen().catch(() => { });
    let endAt = 0, total = 300, fetching = 0;
    const pull = () => {
      if (fetching) return; fetching = 1;
      A('admin-code', { e: e.id }).then(r => {
        fetching = 0; if (!stageEv || !r) return;
        if (!r.ok) { $('stCode').textContent = '?'; $('stLeft').textContent = err(r); return; }
        total = Math.max(60, r.rotateMin * 60); $('stState').innerHTML = r.state === 'open' ? '' : '<span class="state">' + (r.state === 'soon' ? 'Check-in is not open yet' : 'Check-in is closed') + '</span>';
        if (r.mode === 'rotating') { const c = String(r.code); $('stCode').textContent = c.length === 6 ? c.slice(0, 3) + ' ' + c.slice(3) : c; endAt = Date.now() + r.secondsLeft * 1000; $('stCdBox').hidden = false; }
        else if (r.mode === 'fixed') { $('stCode').textContent = r.code; $('stLeft').textContent = ''; $('stCdBox').hidden = true; endAt = 0; }
        else { $('stCode').textContent = '✓'; $('stLbl').innerHTML = 'No code needed — just scan · មិនបាច់មានលេខកូដ'; $('stLeft').textContent = ''; $('stCdBox').hidden = true; endAt = 0; }
      });
    };
    const cnt = () => A('admin-events').then(r => { if (!stageEv || !r || !r.ok) return; const x = r.events.filter(y => y.id === e.id)[0]; if (x) $('stCount').textContent = 'Checked in · បានចុះឈ្មោះ: ' + x.count.ok; });
    pull(); cnt();
    stageT = [setInterval(pull, 4000), setInterval(cnt, 10000), setInterval(() => {
      if (!endAt) return; const left = Math.max(0, Math.round((endAt - Date.now()) / 1000));
      $('stLeft').textContent = 'New code in · លេខកូដថ្មីក្នុង ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0'); $('stBar').style.width = Math.min(100, left / total * 100) + '%'; if (left <= 0) pull();
    }, 500)];
    document.addEventListener('keydown', escClose);
  }
  const escClose = e => { if (e.key === 'Escape') closeStage(); };
  function closeStage() {
    stageT.forEach(clearInterval); stageT = []; stageEv = null; $('stage').hidden = true; $('stage').innerHTML = ''; document.body.style.overflow = '';
    document.removeEventListener('keydown', escClose); if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => { });
  }
  function poster(e) {
    const link = linkFor(e.id); let q = ''; try { q = CPAQR.svg(link, 420); } catch (x) { q = '<p>' + esc(link) + '</p>'; }
    $('poster').innerHTML = '<img class="logo" src="assets/logo_cpa.png" alt=""><h1>' + esc(e.titleEn || '') + '<span class="km">' + esc(e.titleKm || '') + '</span></h1><h2>Scan to check in<span class="km">ស្កេនដើម្បីចុះឈ្មោះចូលរួម</span></h2>' +
      '<div class="qr">' + q + '</div><p>Then type the code shown on the stage screen.<span class="km">បន្ទាប់មកវាយលេខកូដដែលបង្ហាញលើអេក្រង់ក្នុងសាល។</span></p>' + ((e.lat && e.lng && +e.radius > 0) ? '<p>Check-in works only inside the hall (within ' + esc(e.radius) + ' m).<span class="km">ការចុះឈ្មោះអាចធ្វើបានតែនៅក្នុងសាលប៉ុណ្ណោះ (ក្នុងចម្ងាយ ' + esc(e.radius) + ' ម៉ែត្រ)។</span></p>' : '') + '<p class="lnk">' + esc(link) + '</p>';
    printArea('pp-poster');
  }
  function printArea(cls) { // show only the poster or the badges while the browser prints
    document.body.classList.add(cls);
    const off = () => { document.body.classList.remove(cls); window.removeEventListener('afterprint', off); };
    window.addEventListener('afterprint', off);
    setTimeout(() => window.print(), 250);
  }

  /* ---------------- attendance ---------------- */
  $('atSel').onchange = () => { cur = $('atSel').value; $('stSel').value = cur; loadAtt(); };
  $('atFil').onchange = renderAtt; $('atQ').oninput = renderAtt; $('atRef').onclick = () => loadAtt();
  function loadAtt(quiet) {
    if (!cur) { $('atBody').innerHTML = ''; return Promise.resolve(); }
    return A('admin-checkins', { e: cur }).then(r => { if (!r || !r.ok) { if (!quiet) note($('atSum'), 'err', esc(err(r))); return; } ROWS = r.rows || []; renderAtt(); });
  }
  const chipFor = s => '<span class="chip ' + esc(s) + '">' + esc({ ok: 'Checked in', pending: 'Waiting', rejected: 'Rejected' }[s] || s) + '</span>';
  function renderAtt() {
    const f = $('atFil').value, q = $('atQ').value.trim().toLowerCase();
    const n = { ok: 0, pending: 0, rejected: 0, flag: 0 }; ROWS.forEach(r => { n[r.status] = (n[r.status] || 0) + 1; if (r.flag && r.flag !== 'manual') n.flag++; });
    $('atSum').innerHTML = 'Total ' + ROWS.length + ' · checked in <b>' + n.ok + '</b> · waiting <b>' + n.pending + '</b> · rejected ' + n.rejected + ' · flagged ' + n.flag;
    const list = ROWS.filter(r => (!f || (f === 'flag' ? r.flag && r.flag !== 'manual' : r.status === f)) && (!q || (r.printed + ' ' + r.typed + ' ' + r.km + ' ' + r.pid).toLowerCase().includes(q)));
    $('atBody').innerHTML = list.map(r => '<tr data-pid="' + esc(r.pid) + '"><td>' + esc(CPA.hm(r.time)) + '</td><td><b>' + esc(r.printed || r.typed) + '</b><div class="mini">' + esc(r.km) + (r.phone ? ' · ' + esc(r.phone) : '') + '</div></td><td>' + esc(r.pid) + '</td><td>' + chipFor(r.status) + '</td><td>' + (r.distance ? esc(r.distance) + ' m' : '') + (r.accuracy ? '<div class="mini">±' + esc(r.accuracy) + ' m</div>' : '') + '</td><td>' + (r.flag ? '<span class="flag">' + esc(r.flag) + '</span>' : '') + '</td>' +
      '<td style="white-space:nowrap">' + (r.status !== 'ok' ? '<button type="button" class="btn-ok small" data-a="ok">Approve</button> ' : '') + (r.status !== 'rejected' ? '<button type="button" class="btn-sec small" data-a="rejected">Reject</button> ' : '') + '<button type="button" class="btn-sec small" data-a="edit">Edit</button> <button type="button" class="btn-warn small" data-a="delete">Delete</button></td></tr>').join('') || '<tr><td colspan="7" class="mini">Nothing here yet.</td></tr>';
  }
  $('atBody').onclick = ev => {
    const b = ev.target.closest('button[data-a]'); if (!b) return; const tr = b.closest('tr'), pid = tr.getAttribute('data-pid'), row = ROWS.filter(r => r.pid === pid)[0], a = b.getAttribute('data-a');
    if (a === 'edit') return editName(row);
    if (a === 'delete') { if (b.getAttribute('data-armed') !== '1') { b.setAttribute('data-armed', '1'); b.textContent = 'Sure?'; setTimeout(() => { b.removeAttribute('data-armed'); b.textContent = 'Delete'; }, 3000); return; } }
    b.disabled = true; A('admin-status', { e: cur, pid, status: a }).then(r => { if (r && r.ok) { loadAtt(); loadEvents(); } else { b.disabled = false; note($('atSum'), 'err', esc(err(r))); } });
  };
  function modal(html) {
    const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;z-index:60;background:rgba(10,15,50,.55);display:flex;align-items:flex-start;justify-content:center;padding:16px;overflow:auto';
    d.innerHTML = '<div class="card" style="width:min(560px,100%);margin:auto">' + html + '</div>'; document.body.appendChild(d); return d;
  }
  const field = (id, label, val, extra) => '<label for="' + id + '">' + label + '</label><input type="text" id="' + id + '" value="' + esc(sameChars(val)) + '" ' + (extra || '') + '>';
  function editName(row) { // every part of one check-in can be changed
    const d = modal('<h2>Edit check-in · ID ' + esc(row.pid) + '</h2>' +
      '<label for="e_st">Status</label><select id="e_st">' + [['ok', 'Checked in'], ['pending', 'Waiting for approval'], ['rejected', 'Rejected']].map(o => '<option value="' + o[0] + '"' + (row.status === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select>' +
      field('e_en', 'English name as printed on the certificate', row.printed || row.typed) + field('e_km', 'Khmer name', row.km) + field('e_ty', 'English name as typed / searched', row.typed) +
      '<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="e_dr" style="width:auto"' + (row.dr !== '0' ? ' checked' : '') + '> Print “Dr.” / វេជ្ជបណ្ឌិត</label>' +
      field('e_ph', 'Phone', row.phone, 'inputmode="tel"') + '<label for="e_tm">Time of check-in (Phnom Penh)</label><input type="datetime-local" id="e_tm" value="' + esc(String(row.time || '').slice(0, 16)) + '">' + field('e_fl', 'Note (shown in the table)', row.flag) +
      '<div id="e_msg"></div><div class="bar2"><button type="button" class="btn-main" id="e_ok" style="margin:0;width:auto">Save</button><button type="button" class="btn-sec" id="e_no">Cancel</button></div>');
    $('e_no').onclick = () => d.remove();
    $('e_ok').onclick = () => { $('e_ok').disabled = true; A('admin-status', { e: cur, pid: row.pid, status: $('e_st').value, km: $('e_km').value, printed: $('e_en').value, typed: $('e_ty').value, dr: $('e_dr').checked, phone: $('e_ph').value, flag: $('e_fl').value, time: $('e_tm').value || row.time }).then(r => { $('e_ok').disabled = false; if (r && r.ok) { d.remove(); loadAtt(); loadEvents(); } else note($('e_msg'), 'err', esc(err(r))); }); };
  }
  $('atCsv').onclick = () => {
    const head = ['Time', 'Session', 'ID', 'Status', 'Name (English)', 'Name (Khmer)', 'Printed name', 'Dr', 'Phone', 'Distance (m)', 'Accuracy (m)', 'Notes', 'Device'];
    const lines = [head].concat(ROWS.slice().reverse().map(r => [r.time, r.event, r.pid, r.status, r.typed, r.km, r.printed, r.dr === '0' ? 'no' : 'yes', r.phone, r.distance, r.accuracy, r.flag, r.device]));
    CPA.download('attendance-' + cur + '-' + (serverNow || '').slice(0, 10) + '.csv', new Blob(['\ufeff' + lines.map(l => l.map(CPA.csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  };
  // by hand
  $('mQ').oninput = () => {
    const q = $('mQ').value.trim().toLowerCase(); if (q.length < 2) { $('mList').innerHTML = ''; return; }
    const go = () => {
      const hits = PEOPLE.filter(p => (p.id + ' ' + p.en + ' ' + p.printed + ' ' + p.km).toLowerCase().includes(q)).slice(0, 8);
      $('mList').innerHTML = hits.map(p => '<div class="who"><div><b>' + esc(p.printed || p.en) + '</b><span class="km">' + esc(p.km) + ' · ID ' + esc(p.id) + '</span></div><button type="button" class="btn-ok small" data-pid="' + esc(p.id) + '">Check in</button></div>').join('') || '<div class="mini">No match.</div>';
    };
    if (PEOPLE) go(); else A('admin-people').then(r => { if (r && r.ok) { PEOPLE = r.people; go(); } });
  };
  $('mList').onclick = ev => { const b = ev.target.closest('button[data-pid]'); if (!b) return; b.disabled = true; A('admin-manual', { e: cur, pid: b.getAttribute('data-pid') }).then(r => { if (r && r.ok) { b.textContent = '✓ Done'; loadAtt(); loadEvents(); } else { b.disabled = false; note($('atSum'), 'err', esc(err(r))); } }); };

  /* ---------------- people ---------------- */
  let toImport = null;
  let WALK = [];
  const users = () => (PEOPLE || []).concat(WALK);
  const isWalk = p => p.id.charAt(0) === 'W';
  const came = p => (p.days || []).filter(d => d.status === 'ok').length;
  const waiting = p => (p.days || []).filter(d => d.status === 'pending').length;
  function loadPeople() {
    return A('admin-people').then(r => {
      if (!r || !r.ok) { note($('pInfo'), 'err', esc(err(r))); return; }
      PEOPLE = r.people; WALK = r.walkins || [];
      const blocked = users().filter(p => p.blocked).length;
      $('pInfo').innerHTML = '<div class="mini"><b>' + PEOPLE.length + '</b> people in the list · <b>' + WALK.length + '</b> walk-ins · <b>' + users().filter(came).length + '</b> attended · <b>' + blocked + '</b> blocked · <b>' + users().filter(p => p.user).length + '</b> with a login' +(PEOPLE.length ? '' : '. Import the “_names used.csv” file below, or add people one by one.') + '</div>'; renderPeople();
    });
  }
  function renderPeople() {
    const q = $('pSearch').value.trim().toLowerCase(), show = $('pShow').value;
    const all = users().filter(p => (!q || (p.id + ' ' + p.en + ' ' + p.printed + ' ' + p.km + ' ' + (p.user || '')).toLowerCase().includes(q)) &&
      (show === 'all' || (show === 'in' && came(p)) || (show === 'out' && !came(p)) || (show === 'walk' && isWalk(p)) || (show === 'blocked' && p.blocked)));
    all.sort((a, b) => (isWalk(a) - isWalk(b)) || a.id.localeCompare(b.id, 'en', { numeric: true })); // by ID, walk-ins last
    const l = all.slice(0, 300);
    $('pBody').innerHTML = l.map(p => {
      const n = came(p), w = waiting(p), att = (p.days || []).length ? '<button type="button" class="btn-sec small" data-a="info">' + (n ? '✓ ' + n + (n > 1 ? ' sessions' : ' session') : w ? 'waiting' : 'refused') + (n && w ? ' · ' + w + ' waiting' : '') + '</button>' : '<span class="mini">—</span>';
      return '<tr data-id="' + esc(p.id) + '"><td>' + esc(p.id) + '</td><td>' + esc(p.printed || p.en) + (p.blocked ? ' <span class="flag">BLOCKED</span>' : '') + (isWalk(p) ? ' <span class="flag">walk-in</span>' : '') + (p.dr === '0' ? ' <span class="flag">no Dr.</span>' : '') + '<br><span class="mini">' + esc(p.km) + (p.user ? ' · 👤 ' + esc(p.user) : '') + (p.place ? ' · can set the map' : '') + '</span></td><td>' + att + '</td><td class="ctl">' +
        '<button type="button" class="' + (p.user ? 'btn-sec' : 'btn-ok') + ' small" data-a="login">' + (p.user ? 'Login ✓' : '+ Login') + '</button> ' +
        (isWalk(p) ? '' : '<button type="button" class="btn-sec small" data-a="edit">Edit</button> ') +
        '<button type="button" class="' + (p.blocked ? 'btn-ok' : 'btn-sec') + ' small" data-a="block">' + (p.blocked ? 'Unblock' : 'Block') + '</button> <button type="button" class="btn-warn small" data-a="del">Delete</button></td></tr>';
    }).join('') + (all.length > l.length ? '<tr><td colspan="4" class="mini">Showing the first ' + l.length + ' of ' + all.length + '. Type a name or ID to find the others.</td></tr>' : '') || '<tr><td colspan="4" class="mini">No one here.</td></tr>';
  }
  $('pSearch').oninput = renderPeople;
  $('pShow').onchange = renderPeople;
  function historyDialog(id) { // every session this person was at, with approve / remove
    const p = users().filter(x => x.id === id)[0]; if (!p) return;
    const title = e => { const ev = EVS.filter(x => x.id === e)[0]; return ev ? (ev.titleEn || ev.id) : e; };
    const d = modal('<h2>' + esc(p.printed || p.en) + '<span class="km">' + esc(p.km) + ' · ID ' + esc(p.id) + '</span></h2>' + ((p.days || []).map(x => '<div class="who" data-e="' + esc(x.e) + '"><div><b>' + esc(title(x.e)) + '</b><span class="km">' + esc(String(x.time).slice(0, 10)) + ' ' + esc(CPA.hm(x.time)) + ' · ' + esc(x.status === 'ok' ? 'checked in' : x.status === 'pending' ? 'waiting for approval' : 'refused') +
      (x.distance !== '' ? ' · ' + esc(x.distance) + ' m' : '') + (x.flag ? ' · ' + esc(x.flag) : '') + (x.phone ? ' · ' + esc(x.phone) : '') + '</span></div>' + (x.status !== 'ok' && !p.blocked ? '<button type="button" class="btn-ok small" data-s="ok">Approve</button> ' : '') + '<button type="button" class="btn-warn small" data-s="delete">Remove</button></div>').join('') || '<div class="mini">No check-ins.</div>') + '<div id="ph_msg"></div><div class="bar2"><button type="button" class="btn-sec" id="ph_no">Close</button></div>');
    $('ph_no').onclick = () => d.remove();
    d.onclick = ev => {
      const b = ev.target.closest('button[data-s]'); if (!b) return; const s = b.getAttribute('data-s');
      if (s === 'delete' && !armed(b, 'Remove')) return;
      b.disabled = true;
      A('admin-status', { e: b.closest('[data-e]').getAttribute('data-e'), pid: id, status: s }).then(r => { if (r && r.ok) loadPeople().then(() => { d.remove(); historyDialog(id); loadEvents(); }); else { b.disabled = false; note($('ph_msg'), 'err', esc(err(r))); } });
    };
  }
  const signInUrl = () => new URL('account.html', location.href).href.split('?')[0];
  function loginDialog(id) { // make, rename, reset or remove one person's user name and password
    const p = users().filter(x => x.id === id)[0]; if (!p) return;
    const d = modal('<h2>Login for ' + esc(p.printed || p.en) + '<span class="km">' + esc(p.km) + ' · ID ' + esc(p.id) + '</span></h2>' +
      field('al_user', 'User name', p.user, 'autocapitalize="none" spellcheck="false" placeholder="cpa' + esc(p.id.toLowerCase()) + '"') +
      field('al_pass', p.user ? 'New password (leave empty to keep the old one)' : 'Password (leave empty and one is made for you)', '', 'autocapitalize="none" spellcheck="false" autocomplete="off"') +
      '<label class="showkey"><input type="checkbox" id="al_place"' + (p.place ? ' checked' : '') + '> Can set the check-in map (place and distance)</label>' +
      '<div id="al_msg"></div><div class="bar2"><button type="button" class="btn-main" id="al_ok" style="margin:0;width:auto">' + (p.user ? 'Save' : 'Create login') + '</button>' +
      (p.bound ? '<button type="button" class="btn-sec" id="al_dev">Move to a new phone</button>' : '') +
      (p.user ? '<button type="button" class="btn-sec" id="al_reset">Make a new password</button><button type="button" class="btn-warn" id="al_del">Remove login</button>' : '') +
      '<button type="button" class="btn-sec" id="al_no">Close</button></div>');
    $('al_no').onclick = () => d.remove();
    const save = reset => {
      $('al_ok').disabled = true;
      const want = $('al_place').checked;
      A('admin-account-save', { id, user: $('al_user').value.trim(), pass: reset ? '' : $('al_pass').value.trim(), reset }).then(r => {
        $('al_ok').disabled = false;
        if (!r || !r.ok) return note($('al_msg'), 'err', esc(err(r)));
        const shown = () => {
        loadPeople(); $('al_user').value = r.user; $('al_pass').value = ''; $('al_ok').textContent = 'Save';
        if (!r.pass) return note($('al_msg'), 'ok', 'Saved. The password did not change.');
        const text = 'CPA Conference\n' + signInUrl() + '\nUser name: ' + r.user + '\nPassword: ' + r.pass;
        $('al_msg').innerHTML = '<div class="msg ok">Give these to ' + esc(p.printed || p.en) + '. The password is shown <b>only now</b>.<br>User name: <b>' + esc(r.user) + '</b><br>Password: <b style="font-family:monospace;font-size:18px">' + esc(r.pass) + '</b></div><button type="button" class="btn-sec small" id="al_copy">Copy both</button>';
        $('al_copy').onclick = () => navigator.clipboard.writeText(text).then(() => { $('al_copy').textContent = 'Copied ✓'; }, () => { $('al_copy').textContent = 'Copy did not work; write them down'; });
        };
        if (want === !!p.place) return shown();
        A('admin-account-place', { id, on: want }).then(q => { if (q && q.ok) p.place = want; shown(); if (!q || !q.ok) $('al_msg').insertAdjacentHTML('beforeend', '<div class="msg err">' + esc(err(q)) + '</div>'); });
      });
    };
    $('al_ok').onclick = () => save(false);
    if (p.bound) $('al_dev').onclick = () => { if (!armed($('al_dev'), 'Move to a new phone')) return; A('admin-account-device', { id }).then(r => { if (r && r.ok) { $('al_dev').hidden = true; note($('al_msg'), 'ok', 'Done. The next phone that signs in keeps this account.'); loadPeople(); } else note($('al_msg'), 'err', esc(err(r))); }); };
    if (p.user) {
      $('al_reset').onclick = () => { if (armed($('al_reset'), 'Make a new password')) { $('al_reset').textContent = 'Make a new password'; save(true); } };
      $('al_del').onclick = () => { if (armed($('al_del'), 'Remove login')) A('admin-account-delete', { id }).then(r => { if (r && r.ok) { d.remove(); loadPeople(); } else note($('al_msg'), 'err', esc(err(r))); }); };
    }
  }
  $('pMake').onclick = () => {
    const b = $('pMake'); if (!armed(b, 'Create logins for everyone')) return;
    b.textContent = 'Creating…'; b.disabled = true; note($('pLogins'), 'info', 'Creating logins. This can take a minute…');
    A('admin-accounts-create').then(r => {
      b.disabled = false; b.textContent = 'Create logins for everyone';
      if (!r || !r.ok) return note($('pLogins'), 'err', esc(err(r)));
      if (!r.made.length) return note($('pLogins'), 'info', 'Everyone on the list already has a login.');
      const csv = '\ufeff' + [['ID', 'English name', 'Khmer name', 'User name', 'Password', 'Sign-in page']].concat(r.made.map(m => [m.id, m.en, m.km, m.user, m.pass, signInUrl()])).map(row => row.map(CPA.csvCell).join(',')).join('\r\n');
      $('pLogins').innerHTML = '<div class="msg warn"><b>' + r.made.length + ' logins made.</b> Download the list <b>now</b>: passwords are shown only this once. Keep the file private and give each person only their own line.</div><button type="button" class="btn-main" id="pCsv" style="margin-bottom:8px">Download the logins (CSV for Excel)</button>';
      $('pCsv').onclick = () => CPA.download('CPA logins (private).csv', new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      loadPeople();
    });
  };
  // first press asks “Sure?”, second press within a few seconds does it
  function armed(b, label) {
    if (b.getAttribute('data-armed') === '1') { b.removeAttribute('data-armed'); return true; }
    b.setAttribute('data-armed', '1'); b.textContent = 'Sure?'; setTimeout(() => { if (b.getAttribute('data-armed') === '1') { b.removeAttribute('data-armed'); b.textContent = label; } }, 3500); return false;
  }
  function personDialog(p) { // p = existing person, or null to add a new one
    const nextId = String(Math.max(0, ...(PEOPLE || []).map(x => parseInt(x.id, 10) || 0)) + 1).padStart(3, '0');
    const d = modal('<h2>' + (p ? 'Edit person' : 'Add a person') + '</h2>' + field('pe_id', 'ID (3 digits; cannot be changed later)', p ? p.id : nextId, (p ? 'readonly ' : '') + 'inputmode="numeric" maxlength="8"') + field('pe_km', 'Khmer name', p && p.km) + field('pe_en', 'English name (as in the list)', p && p.en) + field('pe_pr', 'English name as printed (e.g. FAMILY Given)', p && p.printed) +
      '<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="pe_dr" style="width:auto"' + (!p || p.dr !== '0' ? ' checked' : '') + '> Print “Dr.” / វេជ្ជបណ្ឌិត</label><div id="pe_msg"></div><div class="bar2"><button type="button" class="btn-main" id="pe_ok" style="margin:0;width:auto">Save</button><button type="button" class="btn-sec" id="pe_no">Cancel</button></div>');
    $('pe_no').onclick = () => d.remove();
    $('pe_ok').onclick = () => { $('pe_ok').disabled = true; A('admin-person-save', { update: !!p, person: { id: $('pe_id').value, km: $('pe_km').value, en: $('pe_en').value || $('pe_pr').value, printed: $('pe_pr').value || $('pe_en').value, dr: $('pe_dr').checked } }).then(r => { $('pe_ok').disabled = false; if (r && r.ok) { d.remove(); loadPeople(); } else note($('pe_msg'), 'err', esc(r && r.error === 'exists' ? 'That ID is already used. Choose another ID.' : r && r.error === 'name' ? 'Type at least one name.' : err(r))); }); };
  }
  $('pAdd').onclick = () => personDialog(null);
  $('pBody').onclick = ev => {
    const b = ev.target.closest('button[data-a]'); if (!b) return; const id = b.closest('tr').getAttribute('data-id'), p = users().filter(x => x.id === id)[0], a = b.getAttribute('data-a');
    if (a === 'edit') return personDialog(p);
    if (a === 'info') return historyDialog(id);
    if (a === 'login') return loginDialog(id);
    note($('pMsg'), 'info', null);
    if (a === 'block') {
      if (!p.blocked && !armed(b, 'Block')) return;
      b.disabled = true;
      return A('admin-person-block', { id, blocked: !p.blocked }).then(r => { if (r && r.ok) return loadPeople(); b.disabled = false; note($('pMsg'), 'err', esc(err(r))); });
    }
    const label = b.getAttribute('data-force') === '1' ? 'Delete anyway' : 'Delete';
    if (!armed(b, label)) return;
    b.disabled = true;
    A('admin-person-delete', { id, force: b.getAttribute('data-force') === '1' }).then(r => {
      b.disabled = false;
      if (r && r.ok) return loadPeople();
      b.textContent = label;
      if (r && r.error === 'hascheckins') { b.setAttribute('data-force', '1'); b.textContent = 'Delete anyway'; note($('pMsg'), 'warn', esc(p.printed || p.en) + ' already has ' + r.count + ' check-in(s). If you delete the person, they cannot get a certificate. Press “Delete anyway” twice to confirm.'); }
      else note($('pMsg'), 'err', esc(err(r)));
    });
  };
  function parseCsv(t) {
    t = t.replace(/^\ufeff/, ''); const sep = (t.split('\n')[0].match(/;/g) || []).length > (t.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
    const out = []; let row = [], cell = '', q = false;
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true; else if (c === sep) { row.push(cell); cell = ''; } else if (c === '\n') { row.push(cell); out.push(row); row = []; cell = ''; } else if (c !== '\r') cell += c;
    }
    if (cell || row.length) { row.push(cell); out.push(row); } return out.filter(r => r.some(x => x.trim()));
  }
  function mapRows(tbl) {
    const norm = s => s.toLowerCase().replace(/[^a-z]/g, ''), h = tbl[0].map(norm), has = h.indexOf('id') >= 0; let ix = { id: 0, km: 1, en: 2, pr: 3, dr: 4 }, body = tbl;
    if (has) { const f = names => { for (const n of names) { const i = h.indexOf(n); if (i >= 0) return i; } return -1; }; ix = { id: h.indexOf('id'), km: f(['khmer', 'km', 'namekhmer']), en: f(['englishlist', 'english', 'en']), pr: f(['englishprinted', 'printed']), dr: f(['dr', 'doctor']) }; body = tbl.slice(1); }
    return body.map(r => { const g = i => i >= 0 && r[i] != null ? r[i].trim() : ''; const en = g(ix.en), pr = g(ix.pr) || en; return [g(ix.id), g(ix.km), en || pr, pr, ix.dr >= 0 && /^(0|no|false)$/i.test(g(ix.dr)) ? '0' : '1']; }).filter(r => /\d/.test(r[0]) && (r[1] || r[2]));
  }
  $('pFile').onchange = () => {
    const f = $('pFile').files[0]; if (!f) return; const rd = new FileReader();
    rd.onload = () => {
      try { toImport = mapRows(parseCsv(String(rd.result))); } catch (e) { toImport = null; }
      if (!toImport || !toImport.length) return note($('pPrev'), 'err', 'No people found in that file. It needs the columns ID, Khmer, EnglishList, EnglishPrinted.');
      const s = toImport.slice(0, 3).map(r => esc(r[0] + ' · ' + r[3] + ' · ' + r[1])).join('<br>');
      $('pPrev').innerHTML = '<div class="msg info"><b>' + toImport.length + '</b> people found. First rows:<br>' + s + '</div><button type="button" class="btn-main" id="pGo">Replace the list on the server with these ' + toImport.length + ' people</button>';
      $('pGo').onclick = () => { $('pGo').disabled = true; A('admin-people-import', { rows: toImport }).then(r => { if (r && r.ok) { note($('pPrev'), 'ok', 'Imported ' + r.count + ' people.'); $('pFile').value = ''; loadPeople(); } else note($('pPrev'), 'err', esc(err(r))); }); };
    };
    rd.readAsText(f, 'utf-8');
  };

  /* ---------------- program and speakers ---------------- */
  Object.assign(ERR, { title: 'Type a title (English or Khmer).', time: 'Check the times: the start is needed and the end must be after it.', noevent: 'Choose a day.', name: 'Type a name.' });
  const PTYPES = [['talk', 'Talk · ការបង្ហាញ'], ['panel', 'Panel · ការពិភាក្សា'], ['workshop', 'Workshop · សិក្ខាសាលា'], ['break', 'Break · សម្រាក'], ['meal', 'Meal · អាហារ'], ['ceremony', 'Ceremony · ពិធី'], ['other', 'Other · ផ្សេងៗ']];
  let PRG = null, prDay = '';
  const newId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const programUrl = () => new URL('program.html', location.href).href;
  function loadProgram() {
    return A('admin-program').then(r => {
      if (!r || !r.ok) { note($('prMsg'), 'err', esc(err(r))); return; }
      PRG = { items: r.items, speakers: r.speakers }; if (!prDay || !own().some(e => e.id === prDay)) prDay = own().some(e => e.id === cur) ? cur : (own()[0] || {}).id || '';
      $('prLink').textContent = programUrl(); renderProgram();
    });
  }
  const spkName = id => { const s = (PRG.speakers.filter(x => x.id === id)[0]); return s ? (s.nameEn || s.nameKm) : ''; };
  function renderProgram() {
    $('prDay').innerHTML = own().map(e => '<option value="' + esc(e.id) + '"' + (e.id === prDay ? ' selected' : '') + '>' + esc(e.titleEn || e.id) + ' · ' + esc(e.date) + '</option>').join('');
    const items = PRG.items.filter(i => i.event === prDay).sort((a, b) => a.start < b.start ? -1 : a.start > b.start ? 1 : 0);
    $('prBody').innerHTML = items.map(i => '<tr data-id="' + esc(i.id) + '"><td style="white-space:nowrap">' + esc(i.start) + (i.end ? '–' + esc(i.end) : '') + '<div class="mini">' + esc(i.type) + '</div></td><td><b>' + esc(i.titleEn || i.titleKm) + '</b>' + (i.titleEn && i.titleKm ? '<div class="mini">' + esc(i.titleKm) + '</div>' : '') + '</td><td>' + esc(i.roomEn || i.roomKm) + '</td><td>' + esc(i.speakers.split(',').filter(Boolean).map(spkName).join(', ')) + '</td><td style="white-space:nowrap"><button type="button" class="btn-sec small" data-a="edit">Edit</button> <button type="button" class="btn-warn small" data-a="del">Delete</button></td></tr>').join('') || '<tr><td colspan="5" class="mini">No program for this day yet. Press “+ Add talk / break”.</td></tr>';
    $('spBody').innerHTML = PRG.speakers.slice().sort((a, b) => (a.nameEn || a.nameKm) < (b.nameEn || b.nameKm) ? -1 : 1).map(s => '<tr data-id="' + esc(s.id) + '"><td><b>' + esc(s.nameEn || s.nameKm) + '</b>' + (s.nameEn && s.nameKm ? '<div class="mini">' + esc(s.nameKm) + '</div>' : '') + '</td><td>' + esc(s.roleEn || s.roleKm) + '</td><td>' + PRG.items.filter(i => (',' + i.speakers + ',').includes(',' + s.id + ',')).length + '</td><td style="white-space:nowrap"><button type="button" class="btn-sec small" data-a="edit">Edit</button> <button type="button" class="btn-warn small" data-a="del">Delete</button></td></tr>').join('') || '<tr><td colspan="4" class="mini">No speakers yet.</td></tr>';
  }
  $('prDay').onchange = () => { prDay = $('prDay').value; renderProgram(); };
  $('prCopy').onclick = () => copyText(programUrl() + (prDay ? '?e=' + encodeURIComponent(prDay) : ''), $('prCopy'));
  const armDelete = (b, run) => { if (b.getAttribute('data-armed') !== '1') { b.setAttribute('data-armed', '1'); b.textContent = 'Sure?'; setTimeout(() => { b.removeAttribute('data-armed'); b.textContent = 'Delete'; }, 3000); return; } run(); };
  $('prBody').onclick = ev => {
    const b = ev.target.closest('button[data-a]'); if (!b) return; const id = b.closest('tr').getAttribute('data-id'), it = PRG.items.filter(i => i.id === id)[0];
    if (b.getAttribute('data-a') === 'edit') return itemDialog(it);
    armDelete(b, () => A('admin-item-delete', { id }).then(r => { if (r && r.ok) loadProgram(); else note($('prMsg'), 'err', esc(err(r))); }));
  };
  $('spBody').onclick = ev => {
    const b = ev.target.closest('button[data-a]'); if (!b) return; const id = b.closest('tr').getAttribute('data-id'), s = PRG.speakers.filter(x => x.id === id)[0];
    if (b.getAttribute('data-a') === 'edit') return speakerDialog(s);
    armDelete(b, () => A('admin-speaker-delete', { id }).then(r => { if (r && r.ok) loadProgram(); else note($('prMsg'), 'err', esc(err(r))); }));
  };
  $('prAdd').onclick = () => itemDialog(null); $('spAdd').onclick = () => speakerDialog(null);
  const area = (id, label, val) => '<label for="' + id + '">' + label + '</label><textarea class="t" id="' + id + '">' + esc(sameChars(val)) + '</textarea>';
  function itemDialog(it) {
    const v = it || { id: '', event: prDay, start: '', end: '', type: 'talk', titleEn: '', titleKm: '', roomEn: '', roomKm: '', speakers: '', descEn: '', descKm: '' }, picked = (',' + v.speakers + ',');
    const d = modal('<h2>' + (it ? 'Edit' : 'Add') + ' talk / break</h2><div class="row"><div><label for="i_ev">Day</label><select id="i_ev">' + own().map(e => '<option value="' + esc(e.id) + '"' + (e.id === v.event ? ' selected' : '') + '>' + esc(e.titleEn || e.id) + ' · ' + esc(e.date) + '</option>').join('') + '</select></div>' +
      '<div><label for="i_ty">Type</label><select id="i_ty">' + PTYPES.map(t => '<option value="' + t[0] + '"' + (v.type === t[0] ? ' selected' : '') + '>' + t[1] + '</option>').join('') + '</select></div>' +
      '<div><label for="i_st">Starts</label><input type="time" id="i_st" value="' + esc(v.start) + '"></div><div><label for="i_en">Ends</label><input type="time" id="i_en" value="' + esc(v.end) + '"></div></div>' +
      field('i_te', 'Title (English)', v.titleEn) + field('i_tk', 'Title (Khmer)', v.titleKm) + '<div class="row">' + '<div>' + field('i_re', 'Room (English)', v.roomEn) + '</div><div>' + field('i_rk', 'Room (Khmer)', v.roomKm) + '</div></div>' +
      '<label>Speakers</label><div id="i_sp" style="max-height:150px;overflow:auto;border:1px solid var(--line);border-radius:10px;padding:6px 10px">' + (PRG.speakers.map(s => '<label style="display:flex;gap:8px;align-items:center;font-weight:500;margin:4px 0"><input type="checkbox" style="width:auto" value="' + esc(s.id) + '"' + (picked.includes(',' + s.id + ',') ? ' checked' : '') + '> ' + esc(s.nameEn || s.nameKm) + '</label>').join('') || '<span class="mini">Add speakers first (below the table).</span>') + '</div>' +
      area('i_de', 'Description (English, optional)', v.descEn) + area('i_dk', 'Description (Khmer, optional)', v.descKm) + '<div id="i_msg"></div><div class="bar2"><button type="button" class="btn-main" id="i_ok" style="margin:0;width:auto">Save</button><button type="button" class="btn-sec" id="i_no">Cancel</button></div>');
    $('i_no').onclick = () => d.remove();
    $('i_ok').onclick = () => {
      const sp = [...$('i_sp').querySelectorAll('input:checked')].map(x => x.value).join(',');
      $('i_ok').disabled = true;
      A('admin-item-save', { item: { id: v.id || newId('i'), event: $('i_ev').value, type: $('i_ty').value, start: $('i_st').value, end: $('i_en').value, titleEn: $('i_te').value, titleKm: $('i_tk').value, roomEn: $('i_re').value, roomKm: $('i_rk').value, speakers: sp, descEn: $('i_de').value, descKm: $('i_dk').value } })
        .then(r => { $('i_ok').disabled = false; if (r && r.ok) { prDay = $('i_ev').value; d.remove(); loadProgram(); } else note($('i_msg'), 'err', esc(err(r))); });
    };
  }
  function speakerDialog(s) {
    const v = s || { id: '', nameEn: '', nameKm: '', roleEn: '', roleKm: '', bioEn: '', bioKm: '', photo: '' };
    const d = modal('<h2>' + (s ? 'Edit' : 'Add') + ' speaker</h2>' + field('s_ne', 'Name (English)', v.nameEn) + field('s_nk', 'Name (Khmer)', v.nameKm) + field('s_re', 'Role / hospital (English)', v.roleEn) + field('s_rk', 'Role / hospital (Khmer)', v.roleKm) + area('s_be', 'Short bio (English)', v.bioEn) + area('s_bk', 'Short bio (Khmer)', v.bioKm) +
      field('s_ph', 'Photo link (optional, must start with https://)', v.photo, 'placeholder="https://…"') + '<div id="s_msg"></div><div class="bar2"><button type="button" class="btn-main" id="s_ok" style="margin:0;width:auto">Save</button><button type="button" class="btn-sec" id="s_no">Cancel</button></div>');
    $('s_no').onclick = () => d.remove();
    $('s_ok').onclick = () => { $('s_ok').disabled = true; A('admin-speaker-save', { speaker: { id: v.id || newId('s'), nameEn: $('s_ne').value, nameKm: $('s_nk').value, roleEn: $('s_re').value, roleKm: $('s_rk').value, bioEn: $('s_be').value, bioKm: $('s_bk').value, photo: $('s_ph').value } }).then(r => { $('s_ok').disabled = false; if (r && r.ok) { d.remove(); loadProgram(); } else note($('s_msg'), 'err', esc(err(r))); }); };
  }

  /* ---------------- badges and door staff ---------------- */
  let BADGES = null, STAFF = '', stfShown = false;
  const scanUrl = () => new URL('scan.html', location.href).href;
  function loadBadges() {
    A('admin-badges').then(r => { if (r && r.ok) { BADGES = r.people; renderBadgeCount(); } else note($('bMsg'), 'err', esc(err(r))); });
    A('admin-staff-key').then(r => { if (r && r.ok) { STAFF = r.key; renderStaff(); } });
  }
  function renderStaff() {
    const link = scanUrl();
    $('stfBox').innerHTML = '<div class="row"><div><label>Staff key</label><div class="who" style="margin-top:4px"><b style="font-size:20px;letter-spacing:.08em">' + (stfShown ? esc(STAFF) : '••••-••••-••••') + '</b><div><button type="button" class="btn-sec small" id="stfShow">' + (stfShown ? 'Hide' : 'Show') + '</button> <button type="button" class="btn-sec small" id="stfCopy">Copy</button></div></div></div>' +
      '<div><label>Scanner page for staff phones</label><div class="who" style="margin-top:4px"><code style="word-break:break-all">' + esc(link) + '</code><button type="button" class="btn-sec small" id="stfLink">Copy</button></div></div></div>' +
      '<div class="bar2"><button type="button" class="btn-sec small" id="stfQr">Show staff setup QR</button><button type="button" class="btn-warn small" id="stfNew">New staff key</button><span class="mini">A new key stops the old one at once.</span></div><div id="stfQrBox"></div>';
    $('stfShow').onclick = () => { stfShown = !stfShown; renderStaff(); };
    $('stfCopy').onclick = () => copyText(STAFF, $('stfCopy')); $('stfLink').onclick = () => copyText(link, $('stfLink'));
    $('stfQr').onclick = () => { let q; try { q = CPAQR.svg(link + '#k=' + STAFF, 260); } catch (e) { q = '<p>QR too long for this address.</p>'; } $('stfQrBox').innerHTML = '<div class="msg warn">This QR contains the staff key. Only show it to your helpers, once, so they can scan it with their phone camera and start working. Then close this tab.</div><div style="background:#fff;display:inline-block;padding:8px;border:1px solid var(--line);border-radius:12px">' + q + '</div>'; };
    let armed = 0; $('stfNew').onclick = () => { if (!armed) { armed = 1; $('stfNew').textContent = 'Click again — old key stops'; setTimeout(() => { armed = 0; if ($('stfNew')) $('stfNew').textContent = 'New staff key'; }, 4000); return; } A('admin-staff-key', { renew: true }).then(r => { if (r && r.ok) { STAFF = r.key; stfShown = true; renderStaff(); } }); };
  }
  function badgeList() {
    if (!BADGES) return [];
    const q = $('bQ').value.trim().toLowerCase(), a = parseInt($('bFrom').value, 10), z = parseInt($('bTo').value, 10);
    return BADGES.filter(p => (!q || (p.id + ' ' + p.en + ' ' + p.printed + ' ' + p.km).toLowerCase().includes(q)) && (isNaN(a) || (parseInt(p.id, 10) || 0) >= a) && (isNaN(z) || (parseInt(p.id, 10) || 0) <= z));
  }
  function renderBadgeCount() { $('bCount').textContent = BADGES ? badgeList().length + ' of ' + BADGES.length + ' people' : ''; }
  ['bQ', 'bFrom', 'bTo'].forEach(id => $(id).addEventListener('input', renderBadgeCount));
  function badgeHtml(p) {
    let q; try { q = CPAQR.svg(new URL('scan.html?b=' + encodeURIComponent(p.tok), location.href).href, 200, 1); } catch (e) { q = ''; }
    return '<div class="bcard"><div class="hd"><img src="assets/logo_cpa.png" alt=""><div><b>' + esc($('bTe').value) + '</b><span>' + esc($('bTk').value) + '</span></div></div><div class="nm"><div class="k">' + esc(p.km) + '</div><div class="e">' + (p.dr ? 'Dr. ' : '') + esc(p.printed) + '</div><div class="i">ID ' + esc(p.id) + '</div></div><div class="qr">' + q + '<span>Scan at the door · ស្កេនពេលចូល</span></div></div>';
  }
  function printBadges(list) {
    if (!list.length) return note($('bMsg'), 'warn', 'No one matches. Change the filter.');
    note($('bMsg'), 'info', 'Preparing ' + list.length + ' badge(s)… The print window opens next. Choose A4, margins “Default”, and turn off “Headers and footers”.');
    $('badges').innerHTML = list.map(badgeHtml).join('');
    $('bPrev').innerHTML = '<div class="hint">Preview of the first badge:</div><div style="transform-origin:top left">' + badgeHtml(list[0]) + '</div>';
    printArea('pp-badges');
  }
  $('bPrint').onclick = () => printBadges(badgeList());
  $('bOne').onclick = () => printBadges(badgeList().slice(0, 1));

  /* ---------------- organisers (paid events) ---------------- */
  let ORGS = null, botKey = '';
  function loadOrgs() {
    return A('admin-orgs').then(r => {
      if (!r || !r.ok) { note($('oMsg'), 'err', esc(err(r))); return; }
      ORGS = r; if (document.activeElement !== $('oPrice')) $('oPrice').value = r.price;
      $('oSum').innerHTML = r.orgs.length + ' organiser(s) · collected <b>$' + esc(r.total) + '</b>';
      renderOrgs(); renderBot();
    });
  }
  function renderOrgs() {
    $('oList').innerHTML = ORGS.orgs.slice().reverse().map(o => '<div class="evcard" data-u="' + esc(o.user) + '"><div class="bar2" style="margin:0"><h3>' + esc(o.name) + '</h3>' + (o.off ? '<span class="chip rejected">Blocked</span>' : '') + '</div>' +
      '<div class="sub">User name: <code>' + esc(o.user) + '</code>' + (o.contact ? ' · ' + esc(o.contact) : '') + ' · paid <b>$' + esc(o.paid) + '</b> · ' + (o.bound ? 'locked to one phone' : 'not signed in yet') + '</div>' +
      o.events.map(e => '<div class="sub" data-e="' + esc(e.id) + '" style="margin-top:6px">• <b>' + esc(e.titleEn || e.titleKm || e.id) + '</b> · ' + (e.date ? esc(CPA.niceDate(e.date)) : 'no date yet') + ' · ' + esc(e.count) + ' checked in <button type="button" class="btn-sec small" data-a="ev">Edit event</button></div>').join('') +
      '<div class="acts"><button type="button" class="btn-sec" data-a="more">+ Another event</button><button type="button" class="btn-sec" data-a="pass">New password</button>' + (o.bound ? '<button type="button" class="btn-sec" data-a="device">Move to a new phone</button>' : '') +
      '<button type="button" class="' + (o.off ? 'btn-ok' : 'btn-sec') + '" data-a="block">' + (o.off ? 'Unblock' : 'Block') + '</button><button type="button" class="btn-warn" data-a="del">Remove</button></div></div>').join('') || '<div class="mini">No organisers yet. They appear here when someone pays through the bot, or add one with the button above.</div>';
  }
  function credsHtml(name, user, pass) {
    return '<div class="msg ok">Give these to ' + esc(name) + '. The password is shown <b>only now</b>.<br>User name: <b>' + esc(user) + '</b><br>Password: <b style="font-family:monospace;font-size:18px">' + esc(pass) + '</b></div><button type="button" class="btn-sec small" id="oCopy">Copy both</button>';
  }
  function wireCreds(user, pass) { $('oCopy').onclick = () => copyText('CPA Conference\n' + signInUrl() + '\nUser name: ' + user + '\nPassword: ' + pass, $('oCopy')); }
  $('oList').onclick = ev => {
    const b = ev.target.closest('button[data-a]'); if (!b) return;
    const u = b.closest('[data-u]').getAttribute('data-u'), o = ORGS.orgs.filter(x => x.user === u)[0], a = b.getAttribute('data-a');
    note($('oMsg'), 'info', null);
    if (a === 'ev') { const id = b.closest('[data-e]').getAttribute('data-e'); return loadEvents().then(() => { tab('events'); form(EVS.filter(x => x.id === id)[0], false); }); }
    if (a === 'more') return orgEventDialog(o);
    const send = (action, body, done) => { b.disabled = true; A(action, Object.assign({ user: u }, body)).then(r => { if (r && r.ok) return done(r); b.disabled = false; note($('oMsg'), 'err', esc(err(r))); }); };
    if (a === 'pass') { if (!armed(b, 'New password')) return; return send('admin-org-password', {}, r => { b.disabled = false; b.textContent = 'New password'; $('oMsg').innerHTML = credsHtml(o.name, u, r.pass); wireCreds(u, r.pass); $('oMsg').scrollIntoView({ block: 'nearest' }); }); }
    if (a === 'device') { if (!armed(b, 'Move to a new phone')) return; return send('admin-org-device', {}, () => loadOrgs().then(() => note($('oMsg'), 'ok', 'Done. The next phone that signs in as ' + esc(u) + ' keeps the account.'))); }
    if (a === 'block') { if (!o.off && !armed(b, 'Block')) return; return send('admin-org-block', { on: !o.off }, loadOrgs); }
    if (a === 'del') { if (!armed(b, 'Remove')) return; return send('admin-org-delete', {}, () => loadOrgs().then(loadEvents)); }
  };
  function orgEventDialog(o) {
    const d = modal('<h2>Another event for ' + esc(o.name) + '</h2>' + field('oe_amt', 'Money received (US$, 0 = free)', ORGS.price, 'inputmode="decimal"') + '<div id="oe_msg"></div><div class="bar2"><button type="button" class="btn-main" id="oe_ok" style="margin:0;width:auto">Add the event</button><button type="button" class="btn-sec" id="oe_no">Cancel</button></div>');
    $('oe_no').onclick = () => d.remove();
    $('oe_ok').onclick = () => { $('oe_ok').disabled = true; A('admin-org-event', { user: o.user, amount: $('oe_amt').value }).then(r => { if (r && r.ok) { d.remove(); loadOrgs(); loadEvents(); } else { $('oe_ok').disabled = false; note($('oe_msg'), 'err', esc(err(r))); } }); };
  }
  $('oAdd').onclick = () => {
    if (!ORGS) return;
    const d = modal('<h2>New organiser</h2>' + field('on_name', 'Name', '') + field('on_contact', 'Phone or Telegram (optional)', '') + field('on_amt', 'Money received (US$, 0 = free)', ORGS.price, 'inputmode="decimal"') +
      '<div id="on_msg"></div><div class="bar2"><button type="button" class="btn-main" id="on_ok" style="margin:0;width:auto">Create</button><button type="button" class="btn-sec" id="on_no">Close</button></div>');
    $('on_no').onclick = () => d.remove();
    $('on_ok').onclick = () => { $('on_ok').disabled = true; A('admin-org-add', { name: $('on_name').value, contact: $('on_contact').value, amount: $('on_amt').value }).then(r => {
      if (!r || !r.ok) { $('on_ok').disabled = false; return note($('on_msg'), 'err', esc(err(r))); }
      $('on_msg').innerHTML = credsHtml($('on_name').value, r.user, r.pass); wireCreds(r.user, r.pass); $('on_ok').hidden = true; loadOrgs(); loadEvents(); }); };
  };
  $('oRef').onclick = () => loadOrgs();
  $('oPriceSave').onclick = () => { $('oPriceSave').disabled = true; A('admin-price', { price: $('oPrice').value }).then(r => { $('oPriceSave').disabled = false; if (r && r.ok) { loadOrgs(); note($('oMsg'), 'ok', 'Price saved: $' + esc(r.price) + ' per event. The bot uses it for the next QR.'); } else note($('oMsg'), 'err', esc(err(r))); }); };
  function renderBot() {
    $('oBot').innerHTML = '<div class="bar2"><button type="button" class="btn-main small" id="obShow" style="margin:0 !important">' + (botKey ? 'Hide bot key' : 'Show bot key') + '</button>' +
      (botKey ? '<code style="word-break:break-all">' + esc(botKey) + '</code><button type="button" class="btn-sec small" id="obCopy">Copy</button><button type="button" class="btn-warn small" id="obNew">New key</button>' : '') + '</div>';
    $('obShow').onclick = () => { if (botKey) { botKey = ''; return renderBot(); } A('admin-bot-key').then(r => { if (r && r.ok) { botKey = r.key; renderBot(); } else note($('oMsg'), 'err', esc(err(r))); }); };
    if (botKey) {
      $('obCopy').onclick = () => copyText(botKey, $('obCopy'));
      $('obNew').onclick = () => { if (!armed($('obNew'), 'New key')) return; A('admin-bot-key', { renew: true }).then(r => { if (r && r.ok) { botKey = r.key; renderBot(); note($('oMsg'), 'warn', 'New key made. Copy it into the bot again: the old one has stopped.'); } }); };
    }
  }

  boot();
})();
