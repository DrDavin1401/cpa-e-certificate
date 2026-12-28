/* My account: attendees see their sessions and certificates; organisers (organiser.js) run the events they bought. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id), esc = CPA.esc, bi = CPA.bi;
  const MSG = {
    login: ['Wrong user name or password.', 'ឈ្មោះគណនី ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ។'],
    locked: ['Too many wrong tries. Wait 10 minutes.', 'ខុសច្រើនដងពេក។ សូមរង់ចាំ ១០នាទី។'],
    slow: ['Too many tries. Please wait a few minutes.', 'ព្យាយាមច្រើនដងពេក។ សូមរង់ចាំបន្តិច។'],
    blocked: ['This account is blocked. Please see the organisers.', 'គណនីនេះត្រូវបានរារាំង។ សូមទាក់ទងអ្នករៀបចំ។'],
    auth: ['Please sign in again.', 'សូមចូលគណនីម្តងទៀត។'],
    oldpass: ['The current password is not right.', 'ពាក្យសម្ងាត់បច្ចុប្បន្នមិនត្រឹមត្រូវទេ។'],
    short: ['The new password needs at least 6 characters.', 'ពាក្យសម្ងាត់ថ្មីត្រូវមានយ៉ាងតិច ៦តួ។'],
    saved: ['Password changed.', 'បានប្តូរពាក្យសម្ងាត់។'],
    notchecked: ['You have not checked in for this session yet.', 'អ្នកមិនទាន់បានចុះឈ្មោះសម្រាប់វគ្គនេះទេ។'],
    noperm: ['Your account may not set the check-in place. Ask the admin.', 'គណនីរបស់អ្នកមិនអាចកំណត់ទីតាំងបានទេ។ សូមសួរអ្នកគ្រប់គ្រង។'],
    place: ['Tap the map or use your location first.', 'សូមចុចលើផែនទី ឬប្រើទីតាំងរបស់អ្នកជាមុន។'],
    radius: ['Choose a distance from 30 to 500 metres.', 'សូមជ្រើសចម្ងាយពី ៣០ ដល់ ៥០០ ម៉ែត្រ។'],
    noevent: ['That session can no longer be changed.', 'វគ្គនោះមិនអាចកែបានទៀតទេ។'],
    placed: ['Place saved.', 'បានរក្សាទុកទីតាំង។'],
    nocert: ['There is no certificate for this session.', 'គ្មានវិញ្ញាបនបត្រសម្រាប់វគ្គនេះទេ។'],
    drawfail: ['The certificate could not be drawn on this phone. Try Chrome or Safari.', 'មិនអាចគូរវិញ្ញាបនបត្រលើទូរស័ព្ទនេះបានទេ។ សូមសាកល្បង Chrome ឬ Safari។'],
    net: ['No connection. Check your internet and try again.', 'គ្មានអ៊ីនធឺណិត។ សូមពិនិត្យ ហើយព្យាយាមម្តងទៀត។'],
    noapi: ['Sign-in is not set up yet.', 'ការចូលគណនីមិនទាន់រួចរាល់ទេ។'],
    device: ['This account is already used on another phone. Ask the admin to move it to this one.', 'គណនីនេះកំពុងប្រើលើទូរស័ព្ទផ្សេងហើយ។ សូមសួរអ្នកគ្រប់គ្រងឲ្យប្តូរមកទូរស័ព្ទនេះ។'],
    title: ['Type the event name.', 'សូមវាយឈ្មោះព្រឹត្តិការណ៍។'],
    date: ['Choose the date.', 'សូមជ្រើសថ្ងៃ។'],
    past: ['That day has passed. Choose today or later.', 'ថ្ងៃនោះកន្លងផុតហើយ។ សូមជ្រើសថ្ងៃនេះ ឬក្រោយ។'],
    dated: ['People have already checked in, so the date cannot change.', 'មានអ្នកចុះឈ្មោះហើយ ដូច្នេះមិនអាចប្តូរថ្ងៃបានទេ។'],
    time: ['The closing time must be after the opening time.', 'ម៉ោងបិទត្រូវនៅក្រោយម៉ោងបើក។'],
    code: ['The fixed code needs 3 to 12 letters or digits.', 'លេខកូដថេរត្រូវមាន ៣ ដល់ ១២ តួ។'],
    eventsaved: ['Saved.', 'បានរក្សាទុក។'],
    bad: ['Something went wrong. Please try again.', 'មានបញ្ហា។ សូមព្យាយាមម្តងទៀត។']
  };
  const say = (el, kind, key) => { const m = key && (MSG[key] || MSG.bad); el.innerHTML = m ? '<div class="msg ' + kind + '">' + bi(m[0], m[1]) + '</div>' : ''; };
  let token = CPA.store('cpa_session') || '', me = null;

  function view(which) { $('loading').hidden = which !== 'loading'; $('login').hidden = which !== 'login'; $('mine').hidden = which !== 'mine'; }
  function forget() { CPAOrg.hide(); $('placeCard').hidden = true; pl = null; token = ''; me = null; CPA.store('cpa_session', ''); CPA.store('cpa_user', ''); $('cOut').hidden = true; $('cOut').innerHTML = ''; say($('cmsg'), '', null); say($('pmsg'), '', null); }

  function render(r) {
    me = r;
    const org = r.role === 'organiser';
    $('attCard').hidden = org; $('daysCard').hidden = org;
    if (org) { // an organiser: their own events, nothing of the attendee pages
      CPA.store('cpa_user', ''); $('placeCard').hidden = true; $('puser').value = r.user; view('mine');
      CPAOrg.show(r, { token: () => token, say, gone: () => { forget(); view('login'); say($('lmsg'), 'err', 'auth'); } });
      return;
    }
    CPAOrg.hide();
    // the check-in page reads this to fill in the name; it holds no password
    CPA.store('cpa_user', JSON.stringify(r.person));
    $('name').innerHTML = '<b>' + esc((r.person.dr === false ? '' : 'Dr. ') + r.person.en) + '</b><span class="km">' + esc(r.person.km) + '</span><span class="km">' + esc(r.user) + ' · ID ' + esc(r.person.id) + '</span>';
    $('puser').value = r.user;
    $('days').innerHTML = r.days.map(d => '<div class="who"><div><b>' + esc(d.titleEn || d.e) + '</b>' + (d.titleKm ? '<span class="km">' + esc(d.titleKm) + '</span>' : '') +
      '<span class="km">' + esc(CPA.niceDate(d.date)) + ' · ' + esc(CPA.hm(d.time)) + (d.points && d.points !== '0' ? ' · ' + esc(d.points) + ' points' : '') + '</span>' +
      '<span class="chip ' + (d.status === 'ok' ? 'ok' : '') + '" style="margin-top:4px">' + (d.status === 'ok' ? 'Checked in · បានចុះឈ្មោះ' : d.status === 'pending' ? 'Waiting · កំពុងរង់ចាំ' : 'Not accepted · មិនបានទទួល') + '</span></div>' +
      (d.cert ? '<button type="button" class="btn-ok small" data-e="' + esc(d.e) + '" style="width:auto;margin:0">Certificate<small>វិញ្ញាបនបត្រ</small></button>' : '') + '</div>').join('') ||
      '<div class="hint">You have not checked in to a session yet.<span class="km">អ្នកមិនទាន់បានចុះឈ្មោះចូលរួមវគ្គណាមួយទេ។</span></div>';
    view('mine');
    places(r);
  }

  /* ---- check-in place: only for users the admin allows ---- */
  let pl = null, MAP = null, mapWanted = false;
  function places(r) {
    $('placeCard').hidden = !r.canPlace;
    if (!r.canPlace) return;
    const keep = $('plEv').value;
    $('plEv').innerHTML = (r.places || []).map(p => '<option value="' + esc(p.id) + '">' + esc((p.titleEn || p.id) + ' · ' + CPA.niceDate(p.date)) + '</option>').join('') || '<option value="">No session today or later · គ្មានវគ្គ</option>';
    if ((r.places || []).some(p => p.id === keep)) $('plEv').value = keep;
    $('plSave').disabled = !(r.places || []).length;
    pick();
    if (!mapWanted) { mapWanted = true; CPAMap.create($('plMap'), (lat, lng) => { if (!pl) return; pl.lat = lat.toFixed(6); pl.lng = lng.toFixed(6); draw(false); }).then(m => { MAP = m; if (!m) mapWanted = false; draw(true); }); }
  }
  function pick() { // load the chosen session into the form
    const p = ((me && me.places) || []).filter(x => x.id === $('plEv').value)[0];
    pl = p ? { e: p.id, lat: p.lat, lng: p.lng } : null;
    $('plR').value = p && p.radius >= 30 ? Math.min(500, p.radius) : 100;
    $('plHereMsg').textContent = p && !(p.lat && p.lng) ? 'No place set yet · មិនទាន់មានទីតាំង' : '';
    draw(true);
  }
  function draw(move) { $('plRTxt').textContent = $('plR').value + ' m'; if (MAP) MAP.set(pl && pl.lat, pl && pl.lng, $('plR').value, move); }
  $('plEv').onchange = () => { say($('plMsg'), '', null); pick(); };
  $('plR').oninput = () => draw(false);
  $('plHere').onclick = () => {
    if (!pl) return; const b = $('plHere'), m = $('plHereMsg'); b.disabled = true; m.textContent = 'Locating… · កំពុងស្វែងរក…';
    CPA.locate(x => { m.textContent = 'accuracy ±' + Math.round(x.acc) + ' m…'; }, 25000).then(x => {
      b.disabled = false; pl.lat = x.lat.toFixed(6); pl.lng = x.lng.toFixed(6); draw(true);
      m.textContent = x.acc <= 30 ? '✓ accuracy ±' + Math.round(x.acc) + ' m' : '⚠ only ±' + Math.round(x.acc) + ' m: go nearer a window or outside and press again.';
    }).catch(e => { b.disabled = false; m.textContent = e && e.code === 'denied' ? 'Location is blocked. Allow it in the browser. · សូមអនុញ្ញាតទីតាំង' : 'Could not get your location. Tap the map instead. · សូមចុចលើផែនទី'; });
  };
  $('plSave').onclick = () => {
    if (!pl || !pl.lat || !pl.lng) return say($('plMsg'), 'err', 'place');
    $('plSave').disabled = true; say($('plMsg'), '', null);
    CPA.api({ a: 'place-save', token, e: pl.e, lat: pl.lat, lng: pl.lng, radius: $('plR').value }).then(r => {
      $('plSave').disabled = false;
      if (r && r.error === 'auth') { forget(); view('login'); return say($('lmsg'), 'err', 'auth'); }
      if (!r || !r.ok) return say($('plMsg'), 'err', r && r.error);
      me.places = r.places; pick(); say($('plMsg'), 'ok', 'placed');
    });
  };

  function load() {
    if (!token) return view('login');
    view('loading');
    CPA.api({ a: 'me', token }).then(r => {
      if (r && r.ok) return render(r);
      if (r && (r.error === 'auth' || r.error === 'blocked')) forget();
      view('login'); say($('lmsg'), 'err', r && r.error);
    });
  }

  $('lf').onsubmit = e => {
    e.preventDefault(); const user = $('user').value.trim(), pass = $('pass').value;
    if (!user || !pass) return say($('lmsg'), 'err', 'login');
    $('signin').disabled = true; say($('lmsg'), '', null);
    CPA.api({ a: 'login', user, pass }).then(r => {
      $('signin').disabled = false;
      if (!r || !r.ok) return say($('lmsg'), 'err', r && r.error);
      token = r.token; CPA.store('cpa_session', token); $('pass').value = ''; render(r);
    });
  };

  $('days').onclick = ev => {
    const b = ev.target.closest('button[data-e]'); if (!b) return;
    const id = b.getAttribute('data-e'); b.disabled = true; $('cOut').hidden = true; say($('cmsg'), '', null);
    CPA.api({ a: 'cert', e: id, pid: me.person.id }).then(r => {
      if (!r || !r.ok) { b.disabled = false; return say($('cmsg'), 'err', r && r.error); }
      const cv = $('cv'), d = { km: r.person.km, en: r.person.en, dr: r.person.dr, no: r.no, ev: r.ev, signs: r.signs };
      return CPACert.draw(cv, d, '').then(() => CPACert.toJpeg(cv, .92)).then(jpg => {
        b.disabled = false;
        const url = URL.createObjectURL(jpg), base = 'CPA Certificate - ' + CPA.safeName(r.person.en) + ' - ' + id;
        $('cOut').innerHTML = '<img alt="Certificate" src="' + url + '"><div class="btns"><a class="btn btn-main" href="' + url + '" download="' + esc(base) + '.jpg" style="margin-top:0">Download picture (JPG)<small>ទាញយករូបភាព</small></a></div>';
        $('cOut').hidden = false; $('cOut').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    }).catch(() => { b.disabled = false; say($('cmsg'), 'err', 'drawfail'); });
  };

  // the 19 December certificate is found by name on the home page; hand the name over without putting it in the address
  $('old').onclick = () => { try { sessionStorage.setItem('cpa_lookup', me.person.en); } catch (e) { } location.href = 'index.html'; };

  $('pf').onsubmit = e => {
    e.preventDefault(); const old = $('old1').value, pass = $('new1').value.trim();
    if (pass.length < 6) return say($('pmsg'), 'err', 'short');
    $('change').disabled = true;
    CPA.api({ a: 'password', token, old, pass }).then(r => {
      $('change').disabled = false;
      if (r && r.error === 'auth') { forget(); view('login'); return say($('lmsg'), 'err', 'auth'); }
      if (!r || !r.ok) return say($('pmsg'), 'err', r && r.error);
      token = r.token; CPA.store('cpa_session', token); $('old1').value = ''; $('new1').value = ''; say($('pmsg'), 'ok', 'saved');
    });
  };

  $('signout').onclick = () => { forget(); $('user').value = ''; $('pass').value = ''; say($('lmsg'), '', null); view('login'); };

  if (window.CPA_BOT) { $('botLink').href = window.CPA_BOT; $('botHint').hidden = false; }
  load();
})();
