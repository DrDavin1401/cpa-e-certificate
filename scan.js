/* Door staff: scan a printed badge (phone camera opens scan.html?b=TOKEN), or find a person by name. Staff key = check-in only. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id), esc = CPA.esc, bi = CPA.bi;
  let KEY = CPA.store('cpa_staff_key') || '', EV = CPA.store('cpa_staff_ev') || '', EVS = [], busy = false;
  const MSG = { key: ['Wrong staff key.', 'លេខសម្ងាត់បុគ្គលិកមិនត្រឹមត្រូវ។'], locked: ['Too many wrong tries. Wait 10 minutes.', 'ខុសច្រើនដងពេក។ សូមរង់ចាំ ១០នាទី។'], badge: ['This badge is not valid.', 'ប័ណ្ណនេះមិនត្រឹមត្រូវទេ។'], person: ['Person not found.', 'រកមិនឃើញអ្នកនេះទេ។'],
    rejected: ['This person was rejected by the organisers. Call the admin.', 'អ្នកនេះត្រូវបានអ្នករៀបចំបដិសេធ។ សូមហៅអ្នកគ្រប់គ្រង។'], noevent: ['Choose the session first.', 'សូមជ្រើសរើសវគ្គជាមុន។'], blocked: ['This person is blocked by the organisers. Call the admin.', 'អ្នកនេះត្រូវបានអ្នករៀបចំរារាំង។ សូមហៅអ្នកគ្រប់គ្រង។'], net: ['No connection. Check the internet.', 'គ្មានអ៊ីនធឺណិត។ សូមពិនិត្យ។'], noapi: ['The scanner is not set up yet.', 'ម៉ាស៊ីនស្កេនមិនទាន់រួចរាល់ទេ។'], bad: ['Something went wrong.', 'មានបញ្ហា។'] };
  const msg = k => { const m = MSG[k] || MSG.bad; return bi(m[0], m[1]); };
  let ac = null;
  function beep(kind) {
    try { if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(kind === 'ok' ? 120 : [120, 80, 120]); ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), g = ac.createGain(); o.connect(g); g.connect(ac.destination);
      o.frequency.value = kind === 'ok' ? 880 : kind === 'dup' ? 520 : 200; g.gain.value = .15; o.start(); o.stop(ac.currentTime + (kind === 'bad' ? .5 : .18)); } catch (e) { }
  }
  const recent = () => { try { return JSON.parse(sessionStorage.getItem('cpa_staff_recent') || '[]'); } catch (e) { return []; } };
  function addRecent(t, text) { const l = recent(); l.unshift([t, text]); try { sessionStorage.setItem('cpa_staff_recent', JSON.stringify(l.slice(0, 15))); } catch (e) { } renderRecent(); }
  function renderRecent() { $('recent').innerHTML = recent().map(r => '<div><span>' + esc(r[1]) + '</span><span class="x">' + esc(r[0]) + '</span></div>').join('') || '<div class="x">—</div>'; }

  const api = (a, body) => CPA.api(Object.assign({ a }, body || {}), KEY).then(r => { if (r && (r.error === 'key')) { KEY = ''; CPA.store('cpa_staff_key', ''); show(); $('smsg').innerHTML = '<div class="msg err">' + msg('key') + '</div>'; } return r; });
  function show() { $('setup').hidden = !!KEY; $('app').hidden = !KEY; }

  function start() {
    // staff setup QR puts the key in the address after # (never sent to the server); keep it, then hide it
    const h = location.hash.match(/k=([A-Za-z0-9-]+)/); if (h) { KEY = h[1]; CPA.store('cpa_staff_key', KEY); history.replaceState(null, '', location.pathname + location.search); }
    show(); if (!KEY) return;
    api('staff-ping').then(r => {
      if (!r || !r.ok) { if (r && r.error !== 'key') $('out').innerHTML = '<div class="msg err">' + msg(r && r.error) + '</div>'; return; }
      EVS = r.events; const want = EV && EVS.some(e => e.id === EV) ? EV : ((EVS.filter(e => e.state === 'open')[0] || EVS[0] || {}).id || ''); EV = want; CPA.store('cpa_staff_ev', EV);
      $('ev').innerHTML = EVS.map(e => '<option value="' + esc(e.id) + '"' + (e.id === EV ? ' selected' : '') + '>' + esc(e.titleEn || e.id) + ' · ' + esc(e.date) + '</option>').join('');
      renderRecent(); if ('BarcodeDetector' in window && navigator.mediaDevices) $('cam').hidden = false;
      const b = CPA.q.get('b'); if (b) { history.replaceState(null, '', location.pathname); scan({ b }); }
    });
  }
  $('ev').onchange = () => { EV = $('ev').value; CPA.store('cpa_staff_ev', EV); };
  $('enter').onclick = () => { KEY = $('key').value.trim(); if (!KEY) return; CPA.store('cpa_staff_key', KEY); start(); };
  $('key').addEventListener('keydown', e => { if (e.key === 'Enter') $('enter').click(); });
  $('keyShow').onchange = () => $('key').classList.toggle('shown', $('keyShow').checked);
  $('forget').onclick = () => { KEY = ''; CPA.store('cpa_staff_key', ''); stopCam(); show(); };

  function card(kind, big, title, r) {
    const p = r && r.person;
    $('out').innerHTML = '<div class="res ' + kind + '"><div class="big">' + big + '</div><h2>' + title + '</h2>' + (p ? '<div class="nm">' + esc((p.dr === false ? '' : 'Dr. ') + p.en) + '</div><div class="km">' + esc(p.km) + '</div>' : '') +
      (r && r.time ? '<div class="sm">' + esc(CPA.hm(r.time)) + ' · ' + esc((EVS.filter(e => e.id === EV)[0] || {}).titleEn || EV) + '</div>' : '') + '</div>';
  }
  function scan(body) {
    if (busy) return; busy = true;
    if (!EV) { busy = false; card('bad', '!', msg('noevent'), null); return; }
    $('out').innerHTML = '<div class="msg info"><span class="spin"></span>…</div>';
    api('staff-scan', Object.assign({ e: EV }, body)).then(r => {
      busy = false;
      if (r && r.ok && !r.already) { beep('ok'); card('ok', '✓', bi('Checked in', 'បានចុះឈ្មោះ'), r); addRecent(CPA.hm(r.time), (r.person.en || '') + ' ✓'); }
      else if (r && r.ok) { beep('dup'); card('dup', '!', bi('Already checked in', 'បានចុះឈ្មោះរួចហើយ'), r); addRecent(CPA.hm(r.time), (r.person.en || '') + ' (again)'); }
      else { beep('bad'); card('bad', '✕', r && MSG[r.error] ? msg(r.error) : msg('bad'), r); if (r && r.person) addRecent('', r.person.en + ' ✕'); }
    });
  }

  /* find by name */
  let qt = null;
  $('q').addEventListener('input', () => { clearTimeout(qt); qt = setTimeout(find, 350); });
  function find() {
    const q = $('q').value.trim(); if (q.length < 2) { $('found').innerHTML = ''; return; }
    api('staff-find', { e: EV, q }).then(r => {
      if (!r || !r.ok) { $('found').innerHTML = '<div class="msg err">' + msg(r && r.error) + '</div>'; return; }
      $('found').innerHTML = r.matches.map(p => '<div class="who"><div><b>' + esc((p.dr === false ? '' : 'Dr. ') + p.en) + '</b><span class="km">' + esc(p.km) + ' · ' + esc(p.id) + '</span>' + (p.checked ? '<span class="chip ok" style="margin-top:4px">In at ' + esc(CPA.hm(p.checked)) + '</span>' : '') + (p.blocked ? '<span class="chip" style="margin-top:4px">Blocked · បានរារាំង</span>' : '') + '</div>' + (p.checked || p.blocked ? '' : '<button type="button" class="btn-ok small" data-pid="' + esc(p.id) + '" style="width:auto;margin:0">Check in</button>') + '</div>').join('') || '<div class="hint">No match.<span class="km">រកមិនឃើញ។</span></div>';
    });
  }
  $('found').onclick = ev => { const b = ev.target.closest('button[data-pid]'); if (!b) return; scan({ pid: b.getAttribute('data-pid') }); setTimeout(find, 800); };

  /* in-page camera (Chrome / Android; iPhone staff use the normal Camera app) */
  let stream = null, timer = null, lastTok = '', lastAt = 0;
  function tokenFrom(raw) { try { const u = new URL(raw); return u.searchParams.get('b') || ''; } catch (e) { return /^[A-Za-z0-9]{1,8}\.[0-9a-f]{10}$/.test(raw) ? raw : ''; } }
  function stopCam() { clearInterval(timer); timer = null; if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; $('vid').hidden = true; $('cam').textContent = 'Scan with this page\'s camera'; }
  $('cam').onclick = async () => {
    if (stream) return stopCam();
    try {
      const det = new BarcodeDetector({ formats: ['qr_code'] });
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); const v = $('vid'); v.srcObject = stream; v.hidden = false; await v.play(); $('cam').textContent = 'Stop camera · បិទកាមេរ៉ា';
      timer = setInterval(async () => {
        if (busy) return; let codes = []; try { codes = await det.detect(v); } catch (e) { return; }
        for (const c of codes) { const t = tokenFrom(c.rawValue); if (t && (t !== lastTok || Date.now() - lastAt > 4000)) { lastTok = t; lastAt = Date.now(); scan({ b: t }); break; } }
      }, 300);
    } catch (e) { stopCam(); $('out').innerHTML = '<div class="msg warn">' + bi('Camera is not available. Use your phone\'s normal camera app to scan badges.', 'មិនអាចប្រើកាមេរ៉ាបានទេ។ សូមប្រើកម្មវិធីកាមេរ៉ាធម្មតារបស់ទូរស័ព្ទ។') + '</div>'; }
  };

  start();
})();
