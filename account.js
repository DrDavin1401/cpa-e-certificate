/* My account: sign in with the user name and password the admin made, see your sessions, get your certificates. */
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
    nocert: ['There is no certificate for this session.', 'គ្មានវិញ្ញាបនបត្រសម្រាប់វគ្គនេះទេ។'],
    drawfail: ['The certificate could not be drawn on this phone. Try Chrome or Safari.', 'មិនអាចគូរវិញ្ញាបនបត្រលើទូរស័ព្ទនេះបានទេ។ សូមសាកល្បង Chrome ឬ Safari។'],
    net: ['No connection. Check your internet and try again.', 'គ្មានអ៊ីនធឺណិត។ សូមពិនិត្យ ហើយព្យាយាមម្តងទៀត។'],
    noapi: ['Sign-in is not set up yet.', 'ការចូលគណនីមិនទាន់រួចរាល់ទេ។'],
    bad: ['Something went wrong. Please try again.', 'មានបញ្ហា។ សូមព្យាយាមម្តងទៀត។']
  };
  const say = (el, kind, key) => { const m = key && (MSG[key] || MSG.bad); el.innerHTML = m ? '<div class="msg ' + kind + '">' + bi(m[0], m[1]) + '</div>' : ''; };
  let token = CPA.store('cpa_session') || '', me = null;

  function view(which) { $('loading').hidden = which !== 'loading'; $('login').hidden = which !== 'login'; $('mine').hidden = which !== 'mine'; }
  function forget() { token = ''; me = null; CPA.store('cpa_session', ''); CPA.store('cpa_user', ''); $('cOut').hidden = true; $('cOut').innerHTML = ''; say($('cmsg'), '', null); say($('pmsg'), '', null); }

  function render(r) {
    me = r;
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
  }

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

  load();
})();
