/* Admin > Certificates: make E-certificates for any conference from a list of names. Everything is drawn and saved on this computer. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id), esc = CPA.esc;
  const F = [['titleKm', 'Certificate title (Khmer)', 'វិញ្ញាបនបត្រនៃការចូលរួម'], ['titleEn', 'Certificate title (English)', 'Certificate of Attendance'],
    ['body1Km', 'Line 1 (Khmer)', ''], ['body1En', 'Line 1 (English)', ''], ['themeKm', 'Theme (Khmer)', ''], ['themeEn', 'Theme (English)', ''],
    ['date1Km', 'Lunar date line (Khmer)', ''], ['date2Km', 'Place and date (Khmer)', ''], ['dateEn', 'Place and date (English)', '']];
  const WORDS = ['body1Km', 'themeKm', 'date1Km', 'date2Km', 'body1En', 'themeEn', 'dateEn'];
  let X = null, built = false, list = [], at = 0, imgs = [null, null], signs = { sig1: '', sig2: '' }, busy = false, stop = false, drawing = 0;

  const msg = (kind, html) => { $('cmMsg').innerHTML = html ? '<div class="msg ' + kind + '">' + html + '</div>' : ''; };
  const pad = n => String(n).padStart(3, '0');
  const save = () => { const o = {}; F.concat([['points'], ['prefix'], ['first']]).forEach(f => o[f[0]] = $('cm_' + f[0]).value); [0, 1].forEach(i => ['nameKm', 'roleKm', 'roleEn'].forEach(k => o['s' + i + k] = $('cm_s' + i + k).value)); CPA.store('cpa_certmaker', JSON.stringify(o)); };
  const saved = () => { try { return JSON.parse(CPA.store('cpa_certmaker') || 'null'); } catch (e) { return null; } };

  function build() {
    const field = (id, label, extra) => '<div><label for="cm_' + id + '">' + label + '</label><input type="text" id="cm_' + id + '"' + (extra || '') + '></div>';
    const signer = i => { const s = CPACert.signers[i]; return '<div class="evcard" style="margin:0"><h3>Signatory ' + (i + 1) + (i === 0 ? ' (left)' : ' (right)') + '</h3>' +
      field('s' + i + 'nameKm', 'Name (Khmer)') + field('s' + i + 'roleKm', 'Position (Khmer)') + field('s' + i + 'roleEn', 'Position (English)') +
      '<label for="cm_s' + i + 'sig">Signature</label><select id="cm_s' + i + 'sig"><option value="orig">Original signature (only for ' + esc(s.roleEn) + ' as printed)</option><option value="file">Upload a signature picture…</option><option value="none">No picture (sign by hand)</option></select>' +
      '<input type="file" id="cm_s' + i + 'file" accept="image/png,image/jpeg" hidden style="margin-top:8px"></div>'; };
    $('cmBox').innerHTML =
      '<h3 class="step">1. Wording</h3><label for="cm_from">Start from</label><select id="cm_from"></select>' +
      '<div class="row">' + F.map(f => field(f[0], f[1])).join('') + field('points', 'Points (0 = no seal)', ' inputmode="numeric"') + field('prefix', 'Number prefix', ' placeholder="e.g. CPA9-"') + field('first', 'First number (if the list has no ID)', ' inputmode="numeric"') + '</div>' +
      '<h3 class="step">2. Signatories</h3><div class="msg info">The two official signature pictures are kept privately in your Google Sheet, never on the public website. Upload them once; they are then used here and on attendees’ own certificates.' +
      [0, 1].map(i => '<div class="bar2" style="margin:8px 0 0"><b>Signature ' + (i + 1) + '</b><span id="cm_o' + i + 'state">…</span><input type="file" id="cm_o' + i + '" accept="image/png,image/jpeg" style="max-width:260px"><button type="button" class="btn-warn small" id="cm_o' + i + 'del" hidden>Remove</button></div>').join('') + '</div>' +
      '<div class="grid2">' + signer(0) + signer(1) + '</div>' +
      '<h3 class="step">3. Names</h3><div class="bar2"><select id="cm_src"><option value="paste">Paste a list</option><option value="people">Everyone in the People tab</option><option value="checked">Checked in at a session</option></select><select id="cm_ev" hidden></select><label style="margin:0;display:flex;gap:7px;align-items:center;font-weight:500"><input type="checkbox" id="cm_dr" checked style="width:auto"> Put “Dr.” before names</label></div>' +
      '<textarea id="cm_text" rows="6" placeholder="One person per line, from Excel or typed:&#10;Sok Dara, សុខ ដារ៉ា&#10;Chan Sophea, ចាន់ សុភា&#10;(an ID number in the first column is used as the certificate number)"></textarea>' +
      '<button type="button" class="btn-main small" id="cm_load" style="margin-top:10px !important">Load names</button><div id="cmMsg"></div>' +
      '<div id="cm_out" hidden><h3 class="step">4. Check and download</h3>' +
      '<div class="bar2"><button type="button" class="btn-sec small" id="cm_prev">← Previous</button><b id="cm_pos"></b><button type="button" class="btn-sec small" id="cm_next">Next →</button><input type="search" id="cm_find" placeholder="Find a name in this list"></div>' +
      '<canvas id="cm_cv" style="width:100%;height:auto;border:1px solid var(--line);border-radius:12px;display:block"></canvas>' +
      '<div class="bar2"><button type="button" class="btn-sec small" id="cm_jpg">Download this one (JPG)</button><button type="button" class="btn-sec small" id="cm_pdf">Download this one (PDF)</button></div>' +
      '<div class="bar2"><button type="button" class="btn-main small" id="cm_all" style="margin:0 !important"></button><select id="cm_fmt"><option value="jpg">as JPG pictures</option><option value="pdf">as PDF files</option></select><button type="button" class="btn-warn small" id="cm_stop" hidden>Stop</button></div>' +
      '<div class="loc" id="cm_prog" hidden><span></span><div class="bar"><i></i></div></div></div>';

    $('cm_from').innerHTML = '<option value="std">8th Conference wording</option>' + X.events().map(e => '<option value="' + esc(e.id) + '">Session: ' + esc(e.titleEn || e.id) + '</option>').join('') + '<option value="blank">Empty</option>';
    $('cm_ev').innerHTML = X.events().map(e => '<option value="' + esc(e.id) + '">' + esc(e.titleEn || e.id) + '</option>').join('');
    const s = saved();
    fill(s ? null : 'std');
    if (s) Object.keys(s).forEach(k => { if ($('cm_' + k)) $('cm_' + k).value = s[k]; });

    $('cm_from').onchange = () => { fill($('cm_from').value); refresh(); save(); };
    $('cmBox').addEventListener('input', ev => { if (ev.target.type === 'file' || ev.target.type === 'search' || ev.target.id === 'cm_text') return; save(); refresh(); });
    [0, 1].forEach(i => {
      $('cm_s' + i + 'sig').onchange = () => { $('cm_s' + i + 'file').hidden = $('cm_s' + i + 'sig').value !== 'file'; refresh(); };
      $('cm_s' + i + 'file').onchange = () => {
        const f = $('cm_s' + i + 'file').files[0]; imgs[i] = null; if (!f) return refresh();
        const im = new Image(); im.onload = () => { imgs[i] = im; refresh(); }; im.onerror = () => msg('err', 'That file is not a picture.'); im.src = URL.createObjectURL(f);
      };
    });
    [0, 1].forEach(i => {
      const name = 'sig' + (i + 1);
      const store = data => { $('cm_o' + i + 'state').textContent = 'Saving…'; X.A('admin-sign-save', { name, data }).then(r => { if (!r || !r.ok) msg('err', r && r.error === 'big' ? 'That picture is too large.' : esc(X.err(r))); loadSigns(); }); };
      $('cm_o' + i).onchange = () => { const f = $('cm_o' + i).files[0]; if (f) toDataUrl(f).then(store, () => msg('err', 'That file is not a picture.')); $('cm_o' + i).value = ''; };
      $('cm_o' + i + 'del').onclick = () => store('');
    });
    loadSigns();
    $('cm_src').onchange = () => { const v = $('cm_src').value; $('cm_text').hidden = v !== 'paste'; $('cm_ev').hidden = v !== 'checked'; };
    $('cm_load').onclick = load;
    $('cm_prev').onclick = () => { at = (at - 1 + list.length) % list.length; refresh(); };
    $('cm_next').onclick = () => { at = (at + 1) % list.length; refresh(); };
    $('cm_find').oninput = () => { const q = $('cm_find').value.trim().toLowerCase(); if (!q) return; const i = list.findIndex(p => (p.en + ' ' + p.km + ' ' + p.id).toLowerCase().includes(q)); if (i >= 0) { at = i; refresh(); } };
    $('cm_jpg').onclick = () => one('jpg'); $('cm_pdf').onclick = () => one('pdf');
    $('cm_all').onclick = all; $('cm_stop').onclick = () => { stop = true; };
    built = true;
  }

  function loadSigns() {
    X.A('admin-signs').then(r => {
      if (r && r.ok) signs = r.signs;
      [0, 1].forEach(i => { const has = !!signs['sig' + (i + 1)]; $('cm_o' + i + 'state').textContent = has ? 'saved ✓' : 'not uploaded yet'; $('cm_o' + i + 'del').hidden = !has; });
      refresh();
    });
  }
  // a signature picture as a data URL, made smaller when it is large (PNG keeps the transparent background)
  function toDataUrl(file) {
    return new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => {
        let w = Math.min(im.width, 1000), url = '';
        do { const c = document.createElement('canvas'); c.width = w; c.height = Math.round(im.height * w / im.width); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); url = c.toDataURL('image/png'); w = Math.round(w * .8); } while (url.length > 390000 && w > 200);
        URL.revokeObjectURL(im.src); res(url);
      };
      im.onerror = rej; im.src = URL.createObjectURL(file);
    });
  }

  function fill(from) {
    if (!from) from = 'std';
    let v = {};
    if (from === 'std') v = Object.assign({}, X.wording, { points: '4' });
    else if (from !== 'blank') v = X.events().filter(e => e.id === from)[0] || {};
    WORDS.forEach(k => $('cm_' + k).value = v[k] || '');
    $('cm_titleKm').value = 'វិញ្ញាបនបត្រនៃការចូលរួម'; $('cm_titleEn').value = 'Certificate of Attendance';
    $('cm_points').value = v.points || ''; $('cm_prefix').value = from !== 'std' && from !== 'blank' ? from.toUpperCase() + '-' : ''; $('cm_first').value = '1';
    CPACert.signers.forEach((s, i) => ['nameKm', 'roleKm', 'roleEn'].forEach(k => $('cm_s' + i + k).value = s[k]));
  }

  /* names */
  function parseNames(text, drAll) {
    const out = [];
    text.split(/\r?\n/).map(l => l.trim()).filter(Boolean).forEach((line, n) => {
      const cells = line.replace(/^\ufeff/, '').split(/\t|,|;/).map(c => c.trim().replace(/^"|"$/g, '').trim()).filter(Boolean);
      if (n === 0 && cells.some(c => /^(id|no\.?|name|khmer|english|englishlist|englishprinted|dr)$/i.test(c))) return; // heading row
      let id = '', km = '', en = '', dr = drAll;
      cells.forEach((c, i) => {
        if (i === 0 && /^\d{1,5}$/.test(c)) id = c;
        else if (i > 1 && /^(0|1|yes|no)$/i.test(c)) dr = /^(1|yes)$/i.test(c);
        else if (/[\u1780-\u17FF]/.test(c)) km = c;
        else if (/[A-Za-z]/.test(c)) en = c; // the last English column wins (list name, then printed name)
      });
      if (/^(dr\.?|doctor)\s+/i.test(en)) { en = en.replace(/^(dr\.?|doctor)\s+/i, ''); dr = true; }
      else if (/^(prof\.?|assoc\.?|mr\.?|mrs\.?|ms\.?)\s+/i.test(en)) dr = false;
      if (en || km) out.push({ id, en, km, dr });
    });
    return out;
  }
  function load() {
    const src = $('cm_src').value, drAll = $('cm_dr').checked;
    const done = items => {
      list = items; at = 0; $('cm_out').hidden = !list.length;
      if (!list.length) return msg('warn', 'No names found.');
      const noKm = list.filter(p => !p.km).length, noEn = list.filter(p => !p.en).length;
      msg(noKm || noEn ? 'warn' : 'ok', list.length + ' name(s) ready.' + (noKm ? ' ' + noKm + ' have no Khmer name (that line stays empty).' : '') + (noEn ? ' ' + noEn + ' have no English name.' : ''));
      $('cm_all').textContent = 'Download all ' + list.length + ' (ZIP)'; refresh();
    };
    if (src === 'paste') return done(parseNames($('cm_text').value, drAll));
    msg('info', 'Loading…');
    if (src === 'people') return X.A('admin-people').then(r => { if (!r || !r.ok) return msg('err', esc(X.err(r))); done(r.people.filter(p => !p.blocked).map(p => ({ id: p.id, km: p.km, en: p.printed || p.en, dr: drAll && p.dr !== '0' }))); });
    X.A('admin-checkins', { e: $('cm_ev').value }).then(r => {
      if (!r || !r.ok) return msg('err', esc(X.err(r)));
      const seen = {}, items = [];
      r.rows.forEach(x => { if (x.status !== 'ok' || seen[x.pid]) return; seen[x.pid] = 1; items.push({ id: x.pid, km: x.km, en: x.printed || x.typed, dr: drAll && x.dr !== '0' }); });
      items.sort((a, b) => String(a.id).localeCompare(String(b.id), undefined, { numeric: true }));
      done(items);
    });
  }

  /* drawing */
  const number = (p, i) => $('cm_prefix').value.trim() + (p.id ? (/^\d+$/.test(p.id) ? pad(+p.id) : p.id) : pad((parseInt($('cm_first').value, 10) || 1) + i));
  function data(i, scale) {
    const p = list[i], ev = { points: $('cm_points').value };
    WORDS.forEach(k => ev[k] = $('cm_' + k).value.trim());
    const signers = [0, 1].map(k => { const mode = $('cm_s' + k + 'sig').value; const s = { nameKm: $('cm_s' + k + 'nameKm').value.trim(), roleKm: $('cm_s' + k + 'roleKm').value.trim(), roleEn: $('cm_s' + k + 'roleEn').value.trim() }; if (mode === 'none' || (mode === 'file' && !imgs[k])) s.img = null; else if (mode === 'file') s.img = imgs[k]; return s; });
    return { km: p.km, en: p.en, dr: p.dr, no: number(p, i), ev, titleKm: $('cm_titleKm').value.trim(), titleEn: $('cm_titleEn').value.trim(), signers, signs, scale };
  }
  function refresh() {
    if (!list.length || busy) return;
    $('cm_pos').textContent = (at + 1) + ' of ' + list.length;
    clearTimeout(drawing);
    drawing = setTimeout(() => CPACert.draw($('cm_cv'), data(at, .34)).catch(() => msg('err', 'The certificate could not be drawn. Check the internet connection and try again.')), 120);
  }
  const fileName = (i, ext) => CPA.safeName(number(list[i], i) + ' ' + list[i].en) + '.' + ext;
  function make(canvas, i, fmt) {
    return CPACert.draw(canvas, data(i, 1)).then(() => CPACert.toJpeg(canvas, .9)).then(j => fmt === 'pdf' ? CPACert.toPdf(j, canvas.width, canvas.height) : j);
  }
  function one(fmt) {
    if (!list.length) return;
    make(document.createElement('canvas'), at, fmt).then(b => CPA.download(fileName(at, fmt), b)).catch(() => msg('err', 'Could not make the file.'));
  }
  async function all() {
    if (busy || !list.length) return;
    busy = true; stop = false; const fmt = $('cm_fmt').value, zip = new CPAZip(), canvas = document.createElement('canvas'), used = {};
    const prog = $('cm_prog'); prog.hidden = false; $('cm_stop').hidden = false; $('cm_all').disabled = true;
    try {
      for (let i = 0; i < list.length && !stop; i++) {
        prog.querySelector('span').textContent = 'Making ' + (i + 1) + ' of ' + list.length + '… keep this tab open.';
        prog.querySelector('i').style.width = (100 * i / list.length) + '%';
        let name = fileName(i, fmt); if (used[name]) name = name.replace('.' + fmt, ' (' + (++used[name]) + ').' + fmt); else used[name] = 1;
        await zip.add(name, await make(canvas, i, fmt));
        await new Promise(r => setTimeout(r, 0));
      }
      if (stop) msg('warn', 'Stopped. Nothing was downloaded.');
      else { CPA.download('certificates-' + list.length + '.zip', zip.finish()); msg('ok', 'Done: ' + list.length + ' certificate(s) saved as one ZIP file in your Downloads folder.'); }
    } catch (e) { msg('err', 'Stopped with an error. Try a smaller list.'); }
    busy = false; prog.hidden = true; $('cm_stop').hidden = true; $('cm_all').disabled = false;
  }

  window.CPACertMaker = { open(ctx) { X = ctx; if (!built) build(); }, parseNames };
})();
