/* CPA e-certificate drawn in the browser (port of the PC certificate generator).
   CPACert.draw(canvas, { km, en, dr, no, ev }) draws a 3508 x 2480 (A4 landscape, 300 dpi) certificate.
   CPACert.toJpeg(canvas) -> Blob, CPACert.toPdf(jpegBlob, w, h) -> Blob. */
(function () {
  'use strict';
  var W = 3508, H = 2480, CX = W / 2;

  // fonts: the Khmer OS fonts of the printed certificates first (if installed), then the same designs from Google Fonts
  var FAM = {
    muol: "'Khmer OS Muol Pali','Moulpali','Noto Serif Khmer',serif",
    km: "'Khmer OS Battambang','Battambang','Noto Sans Khmer',sans-serif",
    geo: "Georgia,'Gelasio',serif",
    tnr: "'Times New Roman','Tinos',serif",
    perp: "'Perpetua Titling MT','Cinzel',serif",
    pal: "'Palatino Linotype',Palatino,'Gelasio',serif"
  };
  // line box height and baseline per 1 px of font size (measured in WPF, so the layout matches the PC certificates)
  var M = { muol: [2.26417, 1.47387], km: [1.87353, 1.25417], geo: [1.13623, .917], tnr: [1.1499, .91237], perp: [1.1831, .95997], pal: [1.34913, 1.0498] };

  var C = { navy: '#13235b', navy2: '#1e348c', blue: '#182ca0', ink: '#343a4b', gray: '#60687a', goldtxt: '#987220', white: '#ffffff', cream: '#fffdf7', goldlt: '#eccc70' };
  function goldGrad(ctx, x0, y0, x1, y1) {
    var g = ctx.createLinearGradient(x0, y0, x1, y1);
    [[0, '#a8802c'], [.28, '#eccc70'], [.5, '#be943a'], [.75, '#f4da82'], [1, '#a07624']].forEach(function (s) { g.addColorStop(s[0], s[1]); });
    return g;
  }

  // The PC generator never makes Khmer OS Battambang / Muol bold (WPF does not fake it), so Khmer text is always regular weight here too.
  function font(f, size, bold, italic) { var b = bold && f !== 'km' && f !== 'muol'; return (italic ? 'italic ' : '') + (b ? '700 ' : '400 ') + size + 'px ' + FAM[f]; }
  // draw one centred line; (y) is the top of the line box like WPF FormattedText. Returns the line height.
  function put(ctx, text, f, size, color, cx, y, o) {
    o = o || {};
    var m = M[f], h = o.lineH || m[0] * size, base = o.lineH ? o.lineH * (m[1] / m[0]) : m[1] * size;
    var sz = size; ctx.font = font(f, sz, o.bold, o.italic);
    var w = ctx.measureText(text).width, maxW = o.w || 3000;
    while (w > maxW && sz > size * .55) { sz -= 1; ctx.font = font(f, sz, o.bold, o.italic); w = ctx.measureText(text).width; }
    ctx.textAlign = o.align || 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = color;
    ctx.fillText(text, cx, y + base);
    if (o.stroke) { ctx.lineWidth = o.stroke; ctx.lineJoin = 'round'; ctx.strokeStyle = color; ctx.strokeText(text, cx, y + base); }
    return h;
  }
  function putSpaced(ctx, text, f, size, color, cx, y, sp, o) {
    o = o || {}; ctx.font = font(f, size, o.bold, o.italic); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = color;
    var chars = Array.from(text), ws = chars.map(function (c) { return ctx.measureText(c).width; }), tot = 0;
    ws.forEach(function (w) { tot += w + sp; });
    var x = cx - (tot - sp) / 2, base = M[f][1] * size;
    chars.forEach(function (c, i) { ctx.fillText(c, x, y + base); x += ws[i] + sp; });
  }
  function line(ctx, x0, y0, x1, y1, color, w) { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineWidth = w; ctx.strokeStyle = color; ctx.lineCap = 'butt'; ctx.stroke(); }
  function circle(ctx, x, y, r, fill, stroke, sw) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.lineWidth = sw; ctx.strokeStyle = stroke; ctx.stroke(); } }
  function rose(ctx, cx, cy, rad, n, a, phi) {
    ctx.beginPath();
    for (var i = 0; i <= 900; i++) { var t = 2 * Math.PI * i / 900, rr = rad * (1 + a * Math.sin(n * t + phi)); var x = cx + rr * Math.cos(t), y = cy + rr * Math.sin(t); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
    ctx.closePath();
  }
  function star(ctx, cx, cy, r1, r2, n) {
    ctx.beginPath();
    for (var i = 0; i < 2 * n; i++) { var t = Math.PI * i / n - Math.PI / 2, r = i % 2 === 0 ? r1 : r2, x = cx + r * Math.cos(t), y = cy + r * Math.sin(t); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
    ctx.closePath();
  }
  function divider(ctx, cx, y, half) {
    var g = ctx.createLinearGradient(0, 0, W, H); [[0, '#a8802c'], [.28, '#eccc70'], [.5, '#be943a'], [.75, '#f4da82'], [1, '#a07624']].forEach(function (s) { g.addColorStop(s[0], s[1]); });
    line(ctx, cx - half, y, cx - 34, y, g, 4); line(ctx, cx + 34, y, cx + half, y, g, 4);
    ctx.beginPath(); ctx.moveTo(cx, y - 17); ctx.lineTo(cx + 17, y); ctx.lineTo(cx, y + 17); ctx.lineTo(cx - 17, y); ctx.closePath(); ctx.fillStyle = g; ctx.fill();
    circle(ctx, cx - 52, y, 5, g); circle(ctx, cx + 52, y, 5, g);
  }
  function seal(ctx, cx, cy, km, en) {
    star(ctx, cx, cy, 172, 158, 56); ctx.fillStyle = goldGrad(ctx, cx - 170, cy - 170, cx + 170, cy + 170); ctx.fill();
    circle(ctx, cx, cy, 146, C.navy);
    circle(ctx, cx, cy, 134, null, goldGrad(ctx, 0, 0, W, H), 5);
    circle(ctx, cx, cy, 124, null, 'rgba(236,204,112,.78)', 2);
    put(ctx, km, 'km', 78, C.white, cx, cy - 120, { bold: true, w: 280 });
    putSpaced(ctx, en, 'geo', 33, C.goldlt, cx, cy + 38, 5, { bold: true });
    line(ctx, cx - 70, cy + 30, cx + 70, cy + 30, 'rgba(236,204,112,.7)', 2);
  }
  function khDigits(n) { return String(n).replace(/\d/g, function (d) { return String.fromCharCode(0x17E0 + +d); }); }

  var assetCache = {};
  function loadImg(src) {
    if (assetCache[src]) return assetCache[src];
    return (assetCache[src] = new Promise(function (res, rej) { var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { delete assetCache[src]; rej(new Error('image ' + src)); }; im.src = src; }));
  }
  var fontsPromise = null;
  function loadFonts() {
    if (fontsPromise) return fontsPromise;
    if (!document.fonts || !document.fonts.load) return (fontsPromise = Promise.resolve());
    if (!document.getElementById('cpa-gfonts')) {
      var l = document.createElement('link'); l.id = 'cpa-gfonts'; l.rel = 'stylesheet';
      l.href = 'https://fonts.googleapis.com/css2?family=Moulpali&family=Battambang:wght@400;700&family=Gelasio:ital,wght@0,400;0,700;1,700&family=Tinos:wght@700&family=Cinzel:wght@700&display=swap';
      document.head.appendChild(l);
    }
    var kh = 'ក ខ ឃ ញ៉ូច ស្ត្រា';
    var jobs = ["96px 'Khmer OS Muol Pali'", "96px Moulpali", "40px 'Khmer OS Battambang'", "700 40px 'Khmer OS Battambang'", "40px Battambang", "700 40px Battambang",
      "40px Gelasio", "italic 700 40px Gelasio", "700 40px Tinos", "700 40px Cinzel"];
    fontsPromise = Promise.all(jobs.map(function (j) { return document.fonts.load(j, kh + ' Ag').catch(function () { }); }))
      .then(function () { return document.fonts.ready; }).catch(function () { });
    // never wait forever (offline): carry on with whatever fonts exist
    return (fontsPromise = Promise.race([fontsPromise, new Promise(function (r) { setTimeout(r, 6000); })]));
  }

  function defaults(ev) {
    ev = ev || {};
    var t = ev.titleEn || '', k = ev.titleKm || '';
    return {
      body1Km: ev.body1Km || (k ? 'ដែលបានចូលរួមក្នុង' + k : ''), themeKm: ev.themeKm || '', date1Km: ev.date1Km || '', date2Km: ev.date2Km || '',
      body1En: ev.body1En || (t ? 'In recognition of participation in ' + t : ''), themeEn: ev.themeEn || '', dateEn: ev.dateEn || '',
      points: parseInt(ev.points, 10) || 0
    };
  }

  // the two signatories of the printed certificates; the certificate maker can replace them
  var SIGNERS = [
    { nameKm: 'សាស្ត្រាចារ្យ នី ចន្ទី', roleKm: 'ប្រធានសមាគមគ្រូពេទ្យសួតកម្ពុជា', roleEn: 'President of Cambodian Pulmonology Association' },
    { nameKm: 'វេជ្ជបណ្ឌិតឯកទេស តាន់ ប៊ុនលី', roleKm: 'ប្រធានគណៈកម្មការសន្និសីទ', roleEn: 'Organizing Committee' }
  ];
  // which signature picture to print: an uploaded one, else the original only while the name is still the original person
  function signature(s, original, fallback) {
    if (s && s.img) return { img: s.img, own: true };
    if (s && (s.img === null || (s.nameKm !== undefined && s.nameKm !== original.nameKm))) return null;
    return fallback ? { img: fallback, own: false } : null;
  }
  // The official signature pictures are not public files: the backend hands them to a checked-in person or the admin
  // (d.signs). The local files are only a fallback for this computer's copy.
  function loadSign(given, file) { return loadImg(given || file).catch(function () { return null; }); }

  /* d = { km, en, dr (bool), no, ev:{...}, scale, titleKm, titleEn, signs:{sig1,sig2}, signers:[{nameKm,roleKm,roleEn,img}, ...] } */
  function draw(canvas, d, base) {
    base = base || '';
    return Promise.all([loadFonts(), loadImg(base + 'assets/logo_cpa.png'), loadImg(base + 'assets/logo_mc.png'), loadSign(d.signs && d.signs.sig1, base + 'assets/sig_president.png'), loadSign(d.signs && d.signs.sig2, base + 'assets/sig_organizer.png')]).then(function (r) {
      var logoCpa = r[1], logoMc = r[2], sig1 = r[3], sig2 = r[4], sc = d.scale || 1;
      canvas.width = Math.round(W * sc); canvas.height = Math.round(H * sc);
      var ctx = canvas.getContext('2d'); if (!ctx) throw new Error('canvas');
      ctx.scale(sc, sc);
      var T = defaults(d.ev);
      // paper
      var paper = ctx.createLinearGradient(0, 0, W, H); paper.addColorStop(0, '#fffefa'); paper.addColorStop(1, '#faf5e8'); ctx.fillStyle = paper; ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = .07; ctx.drawImage(logoCpa, CX - 720, 1040 - 720 + 330, 1440, 1440); ctx.globalAlpha = 1;
      // simple frame
      ctx.lineWidth = 16; ctx.strokeStyle = C.navy; ctx.strokeRect(100, 100, W - 200, H - 200);
      ctx.lineWidth = 5; ctx.strokeStyle = goldGrad(ctx, 0, 0, W, H); ctx.strokeRect(134, 134, W - 268, H - 268);
      // header
      var h1 = put(ctx, 'ព្រះរាជាណាចក្រកម្ពុជា', 'muol', 76, C.navy, CX, 160, { w: 1800, stroke: 2.8 });
      var h2 = put(ctx, 'ជាតិ សាសនា ព្រះមហាក្សត្រ', 'muol', 64, C.navy, CX, 160 + h1 - 14, { w: 1800, stroke: 2.5 });
      var y = 160 + h1 + h2 - 8;
      divider(ctx, CX, y + 18, 520);
      var o1 = put(ctx, 'សមាគមគ្រូពេទ្យសួតកម្ពុជា', 'muol', 48, C.navy2, CX, y + 46, { w: 1700, stroke: 2.0 });
      putSpaced(ctx, 'CAMBODIAN PULMONOLOGY ASSOCIATION', 'tnr', 40, C.navy, CX, y + 46 + o1 - 6, 7, { bold: true });
      ctx.drawImage(logoMc, 440, 235, 330, 330); ctx.drawImage(logoCpa, W - 440 - 330, 235, 330, 330);
      // title
      var yTitle = y + 46 + o1 + 66;
      var tk = put(ctx, d.titleKm || 'វិញ្ញាបនបត្រនៃការចូលរួម', 'muol', 94, C.navy, CX, yTitle, { stroke: 3.2 });
      putSpaced(ctx, String(d.titleEn || 'CERTIFICATE OF ATTENDANCE').toUpperCase(), 'perp', 54, C.goldtxt, CX, yTitle + tk + 4, 14, { bold: true });
      var yp = yTitle + tk + 4 + 92;
      var pk = put(ctx, 'ជូនចំពោះ', 'km', 40, C.gray, CX, yp, { w: 800 });
      putSpaced(ctx, 'PRESENTED TO', 'geo', 30, C.gray, CX, yp + pk - 6, 7);
      var ym = yp + (pk + 30) / 2, gold = goldGrad(ctx, 0, 0, W, H);
      line(ctx, CX - 1020, ym, CX - 330, ym, gold, 3); line(ctx, CX + 330, ym, CX + 1020, ym, gold, 3);
      var yName = yp + pk + 52, yBody = yName + 352;
      // body: Khmer block, divider, English block
      var bw = 2900, yy = yBody, a = 0, b = 0, c = 0, e = 0;
      if (T.body1Km) a = put(ctx, T.body1Km, 'km', 40, C.ink, CX, yy, { w: bw, lineH: 62 }); else a = 62;
      if (T.themeKm) b = put(ctx, T.themeKm, 'km', 42, C.blue, CX, yy + a + 2, { w: bw, lineH: 64, bold: true }); else b = 64;
      if (T.date1Km) c = put(ctx, T.date1Km, 'km', 36, C.ink, CX, yy + a + b + 10, { w: bw, lineH: 56 }); else c = 56;
      var d2 = 56; if (T.date2Km) put(ctx, T.date2Km, 'km', 36, C.ink, CX, yy + a + b + c + 10, { w: bw, lineH: 56 });
      var ys = yy + a + b + c + d2 + 22;
      divider(ctx, CX, ys, 260);
      var e1 = 54, f1 = 56;
      if (T.body1En) put(ctx, T.body1En, 'geo', 38, C.ink, CX, ys + 26, { w: bw, lineH: 54 });
      if (T.themeEn) put(ctx, T.themeEn, 'geo', 40, C.blue, CX, ys + 26 + e1 + 2, { w: bw, lineH: 56, bold: true, italic: true });
      if (T.dateEn) put(ctx, T.dateEn, 'geo', 36, C.ink, CX, ys + 26 + e1 + f1 + 8, { w: bw });
      // signatures
      var lineY = 2100, sx1 = 820, sx2 = W - 820, k = .62;
      var who = d.signers || [];
      [[sx1, who[0], SIGNERS[0], sig1], [sx2, who[1], SIGNERS[1], sig2]].forEach(function (c) {
        var x = c[0], s = c[1], o = c[2], pic = signature(s, o, c[3]);
        if (pic) {
          var fit = Math.min(600 / pic.img.width, 260 / pic.img.height), f = pic.own ? fit : Math.min(k, fit);
          ctx.drawImage(pic.img, x - pic.img.width * f / 2, lineY - pic.img.height * f + 8, pic.img.width * f, pic.img.height * f);
        }
        var text = function (key) { return s && s[key] !== undefined ? s[key] : o[key]; };
        line(ctx, x - 400, lineY, x + 400, lineY, gold, 4);
        var n = put(ctx, text('nameKm'), 'km', 44, C.navy, x, lineY + 8, { w: 900, bold: true });
        var t = put(ctx, text('roleKm'), 'km', 36, C.ink, x, lineY + 8 + n - 6, { w: 900 });
        put(ctx, text('roleEn'), 'geo', 30, C.gray, x, lineY + 8 + n + t - 10, { w: 900 });
      });
      if (T.points > 0) seal(ctx, CX, 2146, khDigits(T.points) + 'ពិន្ទុ', T.points + (T.points === 1 ? ' POINT' : ' POINTS'));
      // the person
      var withDr = d.dr !== false, KH = d.km || '', size = 96, kw = 0, nameW = 0, drW = 0, gap = 34, dr = 'វេជ្ជបណ្ឌិត';
      if (KH) {
        do {
          ctx.font = font('muol', size); nameW = ctx.measureText(KH).width;
          ctx.font = font('km', size * .62, true); drW = ctx.measureText(dr).width;
          kw = nameW + (withDr ? drW + gap : 0); if (kw > 2700) size -= 4;
        } while (kw > 2700 && size > 50);
        var x0 = CX - kw / 2, base = yName + M.muol[1] * size;
        if (withDr) { ctx.font = font('km', size * .62, true); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = C.goldtxt; ctx.fillText(dr, x0, base); x0 += drW + gap; }
        ctx.font = font('muol', size); ctx.textAlign = 'left'; ctx.fillStyle = C.navy; ctx.fillText(KH, x0, base);
        ctx.lineWidth = 3.2; ctx.lineJoin = 'round'; ctx.strokeStyle = C.navy; ctx.strokeText(KH, x0, base);
      }
      var yE = yName + 176, en = d.en || '', es = 96, pre = withDr ? 'Dr.' : '', rest = (withDr ? ' ' : '') + en, wP = 0, wR = 0;
      do {
        ctx.font = font('pal', es, false); wP = pre ? ctx.measureText(pre).width : 0;
        ctx.font = font('pal', es, true); wR = ctx.measureText(rest).width;
        if (wP + wR > 2700) es -= 4;
      } while (wP + wR > 2700 && es > 50);
      var ex = CX - (wP + wR) / 2, eb = yE + M.pal[1] * es;
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      if (pre) { ctx.font = font('pal', es, false); ctx.fillStyle = C.goldtxt; ctx.fillText(pre, ex, eb); }
      ctx.font = font('pal', es, true); ctx.fillStyle = C.navy; ctx.fillText(rest, ex + wP, eb);
      var yl = yE + 128; line(ctx, CX - 800, yl, CX + 800, yl, gold, 4); circle(ctx, CX, yl, 9, gold);
      if (d.no) { ctx.font = font('geo', 26); ctx.textAlign = 'right'; ctx.fillStyle = C.gray; ctx.fillText('No. ' + d.no, W - 190, 2312); }
      return canvas;
    });
  }

  function toJpeg(canvas, q) { return new Promise(function (res, rej) { canvas.toBlob(function (b) { b ? res(b) : rej(new Error('jpeg')); }, 'image/jpeg', q || .92); }); }

  // one-page A4 landscape PDF that wraps the JPEG
  function toPdf(jpegBlob, w, h) {
    return jpegBlob.arrayBuffer().then(function (buf) {
      var jpg = new Uint8Array(buf), enc = new TextEncoder(), parts = [], offs = [], len = 0;
      function push(x) { var b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; }
      function obj(n, body) { offs[n] = len; push(n + ' 0 obj\n' + body + '\nendobj\n'); }
      push('%PDF-1.4\n');
      obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
      obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
      obj(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 841.89 595.28] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>');
      offs[4] = len; push('4 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + w + ' /Height ' + h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpg.length + ' >>\nstream\n'); push(jpg); push('\nendstream\nendobj\n');
      var cs = 'q 841.89 0 0 595.28 0 0 cm /Im0 Do Q';
      obj(5, '<< /Length ' + cs.length + ' >>\nstream\n' + cs + '\nendstream');
      var xref = len; push('xref\n0 6\n0000000000 65535 f \n');
      for (var i = 1; i <= 5; i++) push(('0000000000' + offs[i]).slice(-10) + ' 00000 n \n');
      push('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF');
      return new Blob(parts, { type: 'application/pdf' });
    });
  }

  window.CPACert = { draw: draw, toJpeg: toJpeg, toPdf: toPdf, W: W, H: H, loadFonts: loadFonts, signers: SIGNERS };
})();
