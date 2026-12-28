/* An organiser's own events (paid per event): name, date and time, place and distance, code, stage screen, who came. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id), esc = CPA.esc;
  let X = null, page = null, open = null, MAP = null, stageT = [];

  const box = () => $('orgBox');
  const card = id => box().querySelector('[data-ev="' + id + '"]');
  const evOf = id => page.events.filter(e => e.id === id)[0];
  const linkFor = id => new URL('checkin.html?e=' + encodeURIComponent(id), location.href).href;
  const title = e => e.titleEn || e.titleKm || 'My event';
  const chip = e => '<span class="chip ' + esc(e.state) + '">' + esc({ open: 'Open now · កំពុងបើក', soon: 'Not open yet · មិនទាន់បើក', closed: 'Closed · បានបិទ' }[e.state] || e.state) + '</span>';
  const today = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);

  // one server call; a lost sign-in sends the organiser back to the sign-in box
  function call(body) {
    return CPA.api(Object.assign({ token: X.token() }, body)).then(r => { if (r && r.error === 'auth') { hide(); X.gone(); return null; } return r || { ok: false, error: 'net' }; });
  }

  function show(r, ctx) { X = ctx; page = r; open = null; box().hidden = false; draw(); }
  function hide() { closeStage(); dropMap(); open = null; page = null; if (box()) { box().hidden = true; box().innerHTML = ''; } }
  function dropMap() { if (MAP) { MAP.remove(); MAP = null; } }

  function draw() {
    dropMap(); open = null;
    box().innerHTML = '<section class="card"><div class="who"><div><b>' + esc(page.name) + '</b><span class="km">' + esc(page.user) + ' · organiser · អ្នករៀបចំ</span></div></div>' +
      '<div class="hint">One payment is one event. To run another event, buy it again in the Telegram bot' + (window.CPA_BOT ? ' (<a href="' + esc(window.CPA_BOT) + '" target="_blank" rel="noopener">open the bot</a>)' : '') + '.<span class="km">បង់ម្តង បានព្រឹត្តិការណ៍មួយ។ បើចង់ធ្វើមួយទៀត សូមទិញម្តងទៀតក្នុង Telegram bot។</span></div></section>' +
      (page.events.map(evCard).join('') || '<section class="card"><div class="hint">No event yet.<span class="km">មិនទាន់មានព្រឹត្តិការណ៍ទេ។</span></div></section>');
  }
  function evCard(e) {
    const place = e.lat && e.lng ? 'within ' + e.radius + ' m' : 'no distance rule';
    return '<section class="card" data-ev="' + esc(e.id) + '"><h2>' + esc(title(e)) + (e.titleKm && e.titleEn ? '<span class="km">' + esc(e.titleKm) + '</span>' : '') + '</h2>' + chip(e) +
      '<div class="hint">' + (e.date ? esc(CPA.niceDate(e.date)) + ' · ' + esc(e.start) + '–' + esc(e.end) + ' · ' + esc(place) + ' · ' : '') + 'checked in: <b>' + esc(e.count) + '</b></div>' +
      (e.date ? '' : '<div class="msg warn">Press “Edit event” and choose the date to open check-in.<span class="km">សូមចុច “កែព្រឹត្តិការណ៍” ហើយជ្រើសថ្ងៃ ដើម្បីបើកការចុះឈ្មោះ។</span></div>') +
      '<div class="btns"><button type="button" class="btn-main" data-a="edit" style="margin-top:0">Edit event<small>កែព្រឹត្តិការណ៍</small></button>' +
      '<button type="button" class="btn-sec" data-a="stage">Stage screen<small>QR + លេខកូដ</small></button>' +
      '<button type="button" class="btn-sec" data-a="copy">Copy check-in link<small>ចម្លងតំណ</small></button>' +
      '<button type="button" class="btn-sec" data-a="list">Who checked in<small>អ្នកបានចូលរួម</small></button></div><div data-x></div></section>';
  }

  /* ---------- edit one event ---------- */
  function edit(e) {
    draw(); open = e.id;
    const x = card(e.id).querySelector('[data-x]');
    const inp = (id, label, km, type, val, extra) => '<label for="' + id + '">' + label + '<span class="km">' + km + '</span></label><input type="' + type + '" id="' + id + '" value="' + esc(val || '') + '" ' + (extra || '') + '>';
    const sel = (id, label, km, opts, val) => '<label for="' + id + '">' + label + '<span class="km">' + km + '</span></label><select id="' + id + '">' + opts.map(o => '<option value="' + o[0] + '"' + (val === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select>';
    x.innerHTML = '<form id="oForm" novalidate style="margin-top:14px;border-top:1px solid var(--line);padding-top:4px">' +
      inp('oEn', 'Event name (English)', 'ឈ្មោះព្រឹត្តិការណ៍ (អង់គ្លេស)', 'text', e.titleEn, 'maxlength="120"') +
      inp('oKm', 'Event name (Khmer)', 'ឈ្មោះព្រឹត្តិការណ៍ (ខ្មែរ)', 'text', e.titleKm, 'maxlength="160"') +
      inp('oDate', 'Date', 'ថ្ងៃ', 'date', e.date || '', e.dateLocked ? 'readonly' : 'min="' + today() + '"') +
      (e.dateLocked ? '<div class="hint">People have checked in, so the date is fixed.<span class="km">មានអ្នកចុះឈ្មោះហើយ ដូច្នេះមិនអាចប្តូរថ្ងៃបានទេ។</span></div>' : '') +
      inp('oStart', 'Check-in opens', 'បើកចុះឈ្មោះ', 'time', e.start) + inp('oEnd', 'Check-in closes', 'បិទចុះឈ្មោះ', 'time', e.end) +
      sel('oMode', 'Check-in', 'ការចុះឈ្មោះ', [['auto', 'Open between these times · បើកតាមម៉ោង'], ['off', 'Closed for now · បិទសិន']], e.mode === 'off' ? 'off' : 'auto') +
      sel('oCode', 'Code to type', 'លេខកូដ', [['rotating', 'Changing code on the stage screen · លេខប្តូរ'], ['fixed', 'One fixed code · លេខថេរ'], ['none', 'No code · គ្មានលេខកូដ']], e.codeMode) +
      '<div id="oFixedRow">' + inp('oFixed', 'Fixed code', 'លេខកូដថេរ', 'text', e.fixedCode, 'maxlength="12" autocomplete="off"') + '</div>' +
      '<div id="oRotRow">' + inp('oRot', 'New code every (minutes)', 'ប្តូរលេខរៀងរាល់ (នាទី)', 'number', e.rotateMin || '5', 'min="1" max="60"') + '</div>' +
      '<label class="showkey" style="margin-top:14px"><input type="checkbox" id="oGeo"' + (!e.date || (e.lat && e.lng) ? ' checked' : '') + '> Only people inside the circle can check in · តែអ្នកនៅក្នុងរង្វង់</label>' +
      '<div id="oPlace"><button type="button" class="btn-sec" id="oHere" style="width:100%;margin-top:10px">Use where I am<small>ទីតាំងរបស់ខ្ញុំ</small></button><div class="hint" id="oHereMsg">Or tap the hall on the map. · ឬចុចលើសាលនៅលើផែនទី។</div>' +
      '<div id="oMap" class="mapbox"></div><label for="oRad">Distance: <b id="oRadTxt"></b><span class="km">ចម្ងាយ</span></label><input type="range" id="oRad" min="30" max="500" step="10" value="' + esc(e.radius >= 30 ? Math.min(500, e.radius) : 100) + '" style="width:100%;padding:0"></div>' +
      '<div id="oMsg"></div><div class="btns"><button type="button" class="btn-sec" id="oCancel">Cancel<small>បោះបង់</small></button><button type="submit" class="btn-main" id="oSave" style="margin-top:0">Save<small>រក្សាទុក</small></button></div></form>';
    let lat = e.lat || '', lng = e.lng || '', asked = false;
    const redraw = move => { $('oRadTxt').textContent = $('oRad').value + ' m'; if (MAP) MAP.set(lat, lng, $('oRad').value, move); };
    const vis = () => {
      $('oFixedRow').hidden = $('oCode').value !== 'fixed'; $('oRotRow').hidden = $('oCode').value !== 'rotating'; $('oPlace').hidden = !$('oGeo').checked;
      if ($('oGeo').checked && !asked) {
        asked = true; const el = $('oMap');
        CPAMap.create(el, (la, lo) => { lat = la.toFixed(6); lng = lo.toFixed(6); redraw(false); }).then(m => { if (!m) return; if (!el.isConnected) return m.remove(); MAP = m; redraw(true); });
      }
      redraw(true);
    };
    $('oCode').onchange = vis; $('oGeo').onchange = vis; $('oRad').oninput = () => redraw(false);
    $('oHere').onclick = () => {
      const b = $('oHere'), m = $('oHereMsg'); b.disabled = true; m.textContent = 'Locating… · កំពុងស្វែងរក…';
      CPA.locate(p => { m.textContent = 'accuracy ±' + Math.round(p.acc) + ' m…'; }, 25000).then(p => {
        b.disabled = false; lat = p.lat.toFixed(6); lng = p.lng.toFixed(6); redraw(true);
        m.textContent = p.acc <= 30 ? '✓ accuracy ±' + Math.round(p.acc) + ' m' : '⚠ only ±' + Math.round(p.acc) + ' m: go nearer a window or outside and press again.';
      }).catch(err => { b.disabled = false; m.textContent = err && err.code === 'denied' ? 'Location is blocked. Allow it in the browser. · សូមអនុញ្ញាតទីតាំង' : 'Could not get your location. Tap the map instead. · សូមចុចលើផែនទី'; });
    };
    $('oCancel').onclick = draw;
    $('oForm').onsubmit = ev => {
      ev.preventDefault();
      const geo = $('oGeo').checked;
      if (geo && !(lat && lng)) return X.say($('oMsg'), 'err', 'place');
      $('oSave').disabled = true; X.say($('oMsg'), '', null);
      call({ a: 'org-event-save', event: { id: e.id, titleEn: $('oEn').value, titleKm: $('oKm').value, date: $('oDate').value, start: $('oStart').value, end: $('oEnd').value, mode: $('oMode').value,
        codeMode: $('oCode').value, fixedCode: $('oFixed').value, rotateMin: $('oRot').value, lat: geo ? lat : '', lng: geo ? lng : '', radius: $('oRad').value } }).then(r => {
        if (!r) return;
        if (!r.ok) { $('oSave').disabled = false; return X.say($('oMsg'), 'err', r.error); }
        page = r; draw(); X.say(card(e.id).querySelector('[data-x]'), 'ok', 'eventsaved'); card(e.id).scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    };
    vis();
    card(e.id).scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ---------- who checked in ---------- */
  function list(e) {
    draw(); open = e.id;
    const x = card(e.id).querySelector('[data-x]');
    x.innerHTML = '<div class="hint"><span class="spin"></span>Loading…</div>';
    call({ a: 'org-list', e: e.id }).then(r => {
      if (!r || open !== e.id) return;
      if (!r.ok) return X.say(x, 'err', r.error);
      const rows = r.rows.slice().reverse();
      x.innerHTML = '<div class="hint">' + rows.length + ' checked in · បានចុះឈ្មោះ ' + rows.length + ' នាក់</div><div class="orglist">' +
        (rows.map(w => '<div class="who"><div><b>' + esc(w.name || w.km) + '</b><span class="km">' + esc((w.name && w.km ? w.km + ' · ' : '') + CPA.hm(w.time) + (w.phone ? ' · ' + w.phone : '') + (w.distance && w.distance !== '0' ? ' · ' + w.distance + ' m' : '')) + '</span></div></div>').join('') || '<div class="hint">Nobody yet.<span class="km">មិនទាន់មានទេ។</span></div>') +
        '</div><div class="btns"><button type="button" class="btn-sec" data-a="list">Refresh<small>ផ្ទុកឡើងវិញ</small></button><button type="button" class="btn-sec" data-csv>Download list (CSV)<small>ទាញយកបញ្ជី</small></button></div>';
      x.querySelector('[data-csv]').onclick = () => {
        const lines = [['Time', 'Name', 'Name (Khmer)', 'Phone', 'Distance (m)']].concat(r.rows.map(w => [w.time, w.name, w.km, w.phone, w.distance]));
        CPA.download(CPA.safeName(title(e)) + ' - attendance.csv', new Blob(['\ufeff' + lines.map(l => l.map(CPA.csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
      };
    });
  }

  /* ---------- stage screen: QR + code, for the projector or for showing people the phone ---------- */
  function closeStage() {
    stageT.forEach(clearInterval); stageT = [];
    const s = $('orgStage'); if (s) s.remove();
    document.body.style.overflow = '';
  }
  function stage(e) {
    closeStage();
    const link = linkFor(e.id), s = document.createElement('div'); s.id = 'orgStage';
    s.innerHTML = '<button type="button" class="x">Close ✕</button><h2>' + esc(title(e)) + (e.titleKm && e.titleEn ? '<span class="km">' + esc(e.titleKm) + '</span>' : '') + '</h2>' +
      '<div class="qrbox"><canvas></canvas></div><div class="lbl" data-lbl>Type this code · វាយលេខកូដនេះ</div><div class="code" data-code>······</div><div class="lbl" data-left></div>' +
      '<div class="foot">Scan the QR code, type your name' + (e.codeMode === 'none' ? '' : ' and the code') + '.<br>ស្កេនកូដ QR វាយឈ្មោះ' + (e.codeMode === 'none' ? '' : ' និងលេខកូដ') + '។</div><div class="link">' + esc(link) + '</div>';
    document.body.appendChild(s); document.body.style.overflow = 'hidden';
    try { CPAQR.draw(s.querySelector('canvas'), link, 480); } catch (x) { s.querySelector('.qrbox').textContent = link; }
    s.querySelector('.x').onclick = closeStage;
    const q = k => s.querySelector('[data-' + k + ']');
    let endAt = 0, busy = false;
    const pull = () => {
      if (busy) return; busy = true;
      call({ a: 'org-code', e: e.id }).then(r => {
        busy = false; if (!r || !s.isConnected) return;
        if (!r.ok) { q('code').textContent = '?'; return; }
        const c = String(r.code || '');
        q('code').textContent = r.mode === 'none' ? '✓' : c.length === 6 ? c.slice(0, 3) + ' ' + c.slice(3) : c;
        q('lbl').textContent = r.mode === 'none' ? 'No code needed · មិនបាច់មានលេខកូដ' : 'Type this code · វាយលេខកូដនេះ';
        endAt = r.mode === 'rotating' ? Date.now() + r.secondsLeft * 1000 : 0;
        if (!endAt) q('left').textContent = r.state === 'open' ? '' : 'Check-in is not open · ការចុះឈ្មោះមិនទាន់បើក';
      });
    };
    pull();
    stageT = [setInterval(pull, 8000), setInterval(() => {
      if (!endAt) return; const left = Math.max(0, Math.round((endAt - Date.now()) / 1000));
      q('left').textContent = 'New code in · លេខកូដថ្មីក្នុង ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0'); if (!left) pull();
    }, 500)];
  }

  function copy(e, b) {
    const t = linkFor(e.id), was = b.innerHTML, done = () => { b.textContent = 'Copied ✓'; setTimeout(() => { b.innerHTML = was; }, 1600); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, () => prompt('Copy this link:', t)); else prompt('Copy this link:', t);
  }

  document.addEventListener('click', ev => {
    const b = ev.target.closest('#orgBox button[data-a]'); if (!b || !page) return;
    const e = evOf(b.closest('[data-ev]').getAttribute('data-ev')), a = b.getAttribute('data-a');
    if (!e) return;
    if (a === 'edit') edit(e); else if (a === 'list') list(e); else if (a === 'stage') stage(e); else if (a === 'copy') copy(e, b);
  });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape') closeStage(); });

  window.CPAOrg = { show: show, hide: hide };
})();
