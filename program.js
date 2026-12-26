/* Attendee program page: days, talks, speakers and a personal agenda saved on the phone. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id), esc = CPA.esc;
  const PIN = '<svg class="mi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-5.6-7-11a7 7 0 0 1 14 0c0 5.4-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>';
  const MIC = '<svg class="mi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  const TYPES = { talk: ['Talk', 'ការបង្ហាញ'], panel: ['Panel', 'ការពិភាក្សា'], workshop: ['Workshop', 'សិក្ខាសាលា'], break: ['Break', 'សម្រាក'], meal: ['Meal', 'អាហារ'], ceremony: ['Ceremony', 'ពិធី'], other: ['Other', 'ផ្សេងៗ'] };
  let D = null, day = '', skew = 0, spkOpen = '';
  let agenda = []; try { agenda = JSON.parse(CPA.store('cpa_agenda') || '[]'); } catch (e) { agenda = []; }
  const saveAgenda = () => CPA.store('cpa_agenda', JSON.stringify(agenda));
  const spkById = {}; const evById = {};
  const nowMs = () => Date.now() + skew;
  const stamp = (ev, hm) => Date.parse(ev.date + 'T' + hm + ':00+07:00');
  const tm = i => i.start + (i.end ? '–' + i.end : '');
  const two = (en, km, cls) => (en ? '<div class="' + (cls || '') + '">' + esc(en) + '</div>' : '') + (km ? '<span class="km">' + esc(km) + '</span>' : '');
  const speakerNames = i => (i.speakers ? i.speakers.split(',') : []).map(id => spkById[id]).filter(Boolean);

  function load() {
    CPA.api({ a: 'program' }).then(r => {
      $('loading').hidden = true;
      if (!r || !r.ok) { $('loading').hidden = false; $('loading').innerHTML = '<div class="msg err">' + CPA.bi(r && r.error === 'noapi' ? 'The program is not set up yet.' : 'Could not load the program. Check your internet and try again.', 'មិនអាចផ្ទុកកម្មវិធីបានទេ។ សូមពិនិត្យអ៊ីនធឺណិត ហើយព្យាយាមម្តងទៀត។') + '</div><button class="btn-main" onclick="location.reload()">Try again · ព្យាយាមម្តងទៀត</button>'; return; }
      D = r; skew = Date.parse(r.now) - Date.now();
      D.events.forEach(e => evById[e.id] = e); D.speakers.forEach(s => spkById[s.id] = s);
      D.events.sort((a, b) => (a.date + a.start) < (b.date + b.start) ? -1 : 1);
      const withItems = D.events.filter(e => D.items.some(i => i.event === e.id));
      const want = (CPA.q.get('e') || '').toLowerCase(), today = new Date(nowMs() + 7 * 3600000).toISOString().slice(0, 10);
      day = (withItems.filter(e => e.id === want)[0] || withItems.filter(e => e.date === today)[0] || withItems[0] || D.events[0] || {}).id || '';
      const lc = $('lnkCheckin'); if (day) lc.href = 'checkin.html?e=' + encodeURIComponent(day);
      $('main').hidden = false; renderDays(); renderList();
    });
  }

  function renderDays() {
    const evs = D.events.filter(e => D.items.some(i => i.event === e.id));
    $('days').innerHTML = evs.map(e => '<button type="button" data-id="' + esc(e.id) + '" class="' + (e.id === day ? 'on' : '') + '">' + esc(e.titleEn || e.id) + '<small>' + esc(CPA.niceDate(e.date)) + '</small></button>').join('') || '<div class="hint">No program yet.<span class="km">មិនទាន់មានកម្មវិធីទេ។</span></div>';
    $('days').querySelectorAll('button').forEach(b => b.onclick = () => { day = b.getAttribute('data-id'); renderDays(); renderList(); });
  }

  function card(i, ev, opt) {
    opt = opt || {};
    const starred = agenda.indexOf(i.id) >= 0, st = stamp(ev, i.start), en = i.end ? stamp(ev, i.end) : st + 1800000, n = nowMs();
    const isNow = n >= st && n < en, spk = speakerNames(i), room = i.roomEn || i.roomKm;
    const clash = starred && opt.clash && opt.clash[i.id];
    return '<div class="item t-' + esc(i.type) + (isNow ? ' now' : '') + '" data-id="' + esc(i.id) + '">' +
      '<button type="button" class="star' + (starred ? ' on' : '') + '" data-star="' + esc(i.id) + '" aria-label="Add to my agenda">' + (starred ? '★' : '☆') + '</button>' +
      '<div class="tm">' + (opt.showDay ? esc(CPA.niceDate(ev.date)) + ' · ' : '') + esc(tm(i)) + ' ' + (isNow ? '<span class="tag now">Now · ឥឡូវនេះ</span>' : '') + (clash ? '<span class="tag clash">Overlaps · ជាន់ម៉ោង</span>' : '') + '<span class="tag">' + esc(TYPES[i.type] ? TYPES[i.type][0] + ' · ' + TYPES[i.type][1] : i.type) + '</span></div>' +
      '<div class="ti" data-open="1">' + esc(i.titleEn || i.titleKm) + (i.titleEn && i.titleKm ? '<span class="km">' + esc(i.titleKm) + '</span>' : '') + '</div>' +
      '<div class="meta">' + (room ? PIN + esc(i.roomEn) + (i.roomKm ? ' · ' + esc(i.roomKm) : '') : '') + (spk.length ? (room ? '<br>' : '') + MIC + spk.map(s => '<a data-spk="' + esc(s.id) + '">' + esc(s.nameEn || s.nameKm) + '</a>').join(', ') : '') + '</div>' +
      ((i.descEn || i.descKm) ? '<div class="desc">' + esc(i.descEn) + (i.descKm ? '<span class="km">' + esc(i.descKm) + '</span>' : '') + '</div>' : '') + '</div>';
  }
  function clashes() { // starred items that overlap in time
    const list = agenda.map(id => D.items.filter(i => i.id === id)[0]).filter(Boolean), out = {};
    for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) {
      const x = list[a], y = list[b]; if (x.event !== y.event) continue; const ev = evById[x.event]; if (!ev) continue;
      const xs = stamp(ev, x.start), xe = x.end ? stamp(ev, x.end) : xs + 1800000, ys = stamp(ev, y.start), ye = y.end ? stamp(ev, y.end) : ys + 1800000;
      if (xs < ye && ys < xe) { out[x.id] = 1; out[y.id] = 1; }
    }
    return out;
  }
  function renderList() {
    const ev = evById[day], q = $('q').value.trim().toLowerCase(); if (!ev) { $('list').innerHTML = ''; return; }
    const cl = clashes();
    const items = D.items.filter(i => i.event === day).sort((a, b) => a.start < b.start ? -1 : a.start > b.start ? 1 : 0).filter(i => !q || (i.titleEn + ' ' + i.titleKm + ' ' + i.roomEn + ' ' + i.roomKm + ' ' + speakerNames(i).map(s => s.nameEn + ' ' + s.nameKm).join(' ')).toLowerCase().includes(q));
    $('list').innerHTML = items.map(i => card(i, ev, { clash: cl })).join('') || '<div class="hint">Nothing found.<span class="km">រកមិនឃើញ។</span></div>';
  }
  function renderAgenda() {
    const list = agenda.map(id => D.items.filter(i => i.id === id)[0]).filter(Boolean).sort((a, b) => { const ea = evById[a.event], eb = evById[b.event]; return ((ea ? ea.date : '') + a.start) < ((eb ? eb.date : '') + b.start) ? -1 : 1; });
    const cl = clashes();
    $('agenda').innerHTML = list.map(i => evById[i.event] ? card(i, evById[i.event], { clash: cl, showDay: true }) : '').join('') || '<div class="msg info">' + CPA.bi('Your agenda is empty.', 'កាលវិភាគរបស់អ្នកទំនេរ។') + '</div>';
    $('ics').hidden = !list.length;
  }

  function renderSpeakers() {
    if (spkOpen) {
      const s = spkById[spkOpen]; if (!s) { spkOpen = ''; return renderSpeakers(); }
      const talks = D.items.filter(i => (',' + i.speakers + ',').includes(',' + s.id + ',')).sort((a, b) => { const ea = evById[a.event], eb = evById[b.event]; return ((ea ? ea.date : '') + a.start) < ((eb ? eb.date : '') + b.start) ? -1 : 1; });
      $('spkBox').innerHTML = '<button type="button" class="back" id="spkBack">← All speakers · វាគ្មិនទាំងអស់</button><div class="spk" style="margin:0">' + avatar(s) + '<div><b>' + esc(s.nameEn || s.nameKm) + '</b>' + (s.nameEn && s.nameKm ? '<span class="km">' + esc(s.nameKm) + '</span>' : '') + '<div class="mini" style="font-size:13.5px;color:var(--muted)">' + esc(s.roleEn) + (s.roleKm ? '<span class="km">' + esc(s.roleKm) + '</span>' : '') + '</div></div></div>' +
        ((s.bioEn || s.bioKm) ? '<div class="bio">' + esc(s.bioEn) + (s.bioKm ? '<span class="km">' + esc(s.bioKm) + '</span>' : '') + '</div>' : '') +
        (talks.length ? '<h2 style="margin-top:16px">Talks · កម្មវិធី</h2>' + talks.map(i => evById[i.event] ? card(i, evById[i.event], { showDay: true }) : '').join('') : '');
      $('spkBack').onclick = () => { spkOpen = ''; renderSpeakers(); };
      return;
    }
    const list = D.speakers.slice().sort((a, b) => (a.nameEn || a.nameKm) < (b.nameEn || b.nameKm) ? -1 : 1);
    $('spkBox').innerHTML = '<h2>Speakers<span class="km">វាគ្មិន</span></h2>' + (list.map(s => '<button type="button" class="spk" data-spk="' + esc(s.id) + '">' + avatar(s) + '<div><b>' + esc(s.nameEn || s.nameKm) + '</b>' + (s.nameEn && s.nameKm ? '<span class="km">' + esc(s.nameKm) + '</span>' : '') + '<div style="font-size:13.5px;color:var(--muted)">' + esc(s.roleEn || s.roleKm) + '</div></div></button>').join('') || '<div class="hint">No speakers yet.<span class="km">មិនទាន់មានវាគ្មិនទេ។</span></div>');
  }
  const avatar = s => s.photo ? '<img src="' + esc(s.photo) + '" alt="" referrerpolicy="no-referrer" loading="lazy" onerror="this.outerHTML=\'<div class=ph>' + esc((s.nameEn || s.nameKm || '?').replace(/^(Prof\.?|Dr\.?)\s*/i, '').charAt(0).toUpperCase()).replace(/'/g, '') + '</div>\'">' : '<div class="ph">' + esc((s.nameEn || s.nameKm || '?').replace(/^(Prof\.?|Dr\.?)\s*/i, '').charAt(0).toUpperCase()) + '</div>';

  /* ---------- events ---------- */
  function tab(t) {
    $('tProg').className = t === 'prog' ? 'on' : ''; $('tAgenda').className = t === 'agenda' ? 'on' : ''; $('tSpk').className = t === 'spk' ? 'on' : '';
    $('pProg').hidden = t !== 'prog'; $('pAgenda').hidden = t !== 'agenda'; $('pSpk').hidden = t !== 'spk';
    if (t === 'agenda') renderAgenda(); if (t === 'spk') renderSpeakers(); if (t === 'prog') renderList();
  }
  $('tProg').onclick = () => tab('prog'); $('tAgenda').onclick = () => tab('agenda'); $('tSpk').onclick = () => tab('spk');
  $('q').oninput = renderList;
  document.addEventListener('click', ev => {
    const star = ev.target.closest('[data-star]');
    if (star) { const id = star.getAttribute('data-star'), k = agenda.indexOf(id); if (k >= 0) agenda.splice(k, 1); else agenda.push(id); saveAgenda(); if (!$('pAgenda').hidden) renderAgenda(); else if (!$('pSpk').hidden) renderSpeakers(); else renderList(); return; }
    const sp = ev.target.closest('[data-spk]');
    if (sp) { spkOpen = sp.getAttribute('data-spk'); tab('spk'); window.scrollTo(0, 0); return; }
    const it = ev.target.closest('.item'); if (it && ev.target.closest('[data-open]')) it.classList.toggle('open');
  });

  /* ---------- calendar file ---------- */
  const icsEsc = s => String(s || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
  const utc = ms => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  $('ics').onclick = () => {
    const list = agenda.map(id => D.items.filter(i => i.id === id)[0]).filter(i => i && evById[i.event]);
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CPA Conference//Program//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:CPA Conference - my agenda'];
    list.forEach(i => {
      const ev = evById[i.event], s = stamp(ev, i.start), e = i.end ? stamp(ev, i.end) : s + 1800000, spk = speakerNames(i).map(x => x.nameEn || x.nameKm).join(', ');
      L.push('BEGIN:VEVENT', 'UID:' + i.id + '@cpa-conference', 'DTSTAMP:' + utc(Date.now()), 'DTSTART:' + utc(s), 'DTEND:' + utc(e), 'SUMMARY:' + icsEsc(i.titleEn || i.titleKm), 'LOCATION:' + icsEsc(i.roomEn || i.roomKm),
        'DESCRIPTION:' + icsEsc([spk && 'Speakers: ' + spk, i.titleKm && i.titleEn ? i.titleKm : '', i.descEn].filter(Boolean).join('\n')), 'END:VEVENT');
    });
    L.push('END:VCALENDAR');
    CPA.download('my-agenda.ics', new Blob([L.join('\r\n') + '\r\n'], { type: 'text/calendar;charset=utf-8' }));
  };

  load();
})();
