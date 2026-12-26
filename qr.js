/* Small QR code maker (byte mode, error correction M, versions 1-6 = up to 106 bytes). Port of the PC encoder that was decoded and checked.
   CPAQR.matrix(text) -> array of rows of booleans;  CPAQR.svg(text, px) -> SVG string;  CPAQR.draw(canvas, text, px) */
(function (root) {
  'use strict';
  // EC codewords per block, blocks in group 1, data per block g1, blocks g2, data per block g2
  var EC_M = [null, [10, 1, 16, 0, 0], [16, 1, 28, 0, 0], [26, 1, 44, 0, 0], [18, 2, 32, 0, 0], [24, 2, 43, 0, 0], [16, 4, 27, 0, 0]];
  var ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34]];
  var EXP = [], LOG = [];
  (function () { var x = 1, i; for (i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x >= 256) x ^= 0x11D; } for (i = 255; i < 512; i++) EXP[i] = EXP[i - 255]; })();
  function mul(a, b) { return a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]]; }
  function rsRemainder(data, ecLen) {
    var g = [1], i, j;
    for (i = 0; i < ecLen; i++) { var ng = []; for (j = 0; j <= g.length; j++) ng.push(0); for (j = 0; j < g.length; j++) { ng[j] ^= g[j]; ng[j + 1] ^= mul(g[j], EXP[i]); } g = ng; }
    var rem = []; for (i = 0; i < ecLen; i++) rem.push(0);
    data.forEach(function (b) {
      var factor = b ^ rem[0]; rem.shift(); rem.push(0);
      for (i = 0; i < ecLen; i++) rem[i] ^= mul(g[i + 1], factor);
    });
    return rem;
  }
  function formatBits(ecBits, mask) {
    var data = (ecBits << 3) | mask, rem = data;
    for (var i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >> 9) * 0x537);
    return ((data << 10) | rem) ^ 0x5412;
  }
  function bit(v, i) { return ((v >> i) & 1) !== 0; }
  function setFn(m, fn, x, y, dark) { m[y][x] = dark; fn[y][x] = true; }
  function drawFormat(m, fn, size, mask) {
    var bits = formatBits(0, mask), i; // level M = 00
    for (i = 0; i <= 5; i++) setFn(m, fn, 8, i, bit(bits, i));
    setFn(m, fn, 8, 7, bit(bits, 6)); setFn(m, fn, 8, 8, bit(bits, 7)); setFn(m, fn, 7, 8, bit(bits, 8));
    for (i = 9; i < 15; i++) setFn(m, fn, 14 - i, 8, bit(bits, i));
    for (i = 0; i < 8; i++) setFn(m, fn, size - 1 - i, 8, bit(bits, i));
    for (i = 8; i < 15; i++) setFn(m, fn, 8, size - 15 + i, bit(bits, i));
    setFn(m, fn, 8, size - 8, true);
  }
  function drawFunctionPatterns(m, fn, size, version) {
    var i, j, dx, dy;
    for (i = 0; i < size; i++) { setFn(m, fn, 6, i, i % 2 === 0); setFn(m, fn, i, 6, i % 2 === 0); }
    [[3, 3], [size - 4, 3], [3, size - 4]].forEach(function (c) {
      for (dy = -4; dy <= 4; dy++) for (dx = -4; dx <= 4; dx++) {
        var dist = Math.max(Math.abs(dx), Math.abs(dy)), xx = c[0] + dx, yy = c[1] + dy;
        if (xx >= 0 && xx < size && yy >= 0 && yy < size) setFn(m, fn, xx, yy, dist !== 2 && dist !== 4);
      }
    });
    var pos = ALIGN[version], n = pos.length;
    for (i = 0; i < n; i++) for (j = 0; j < n; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === n - 1) || (i === n - 1 && j === 0)) continue;
      for (dy = -2; dy <= 2; dy++) for (dx = -2; dx <= 2; dx++) setFn(m, fn, pos[i] + dx, pos[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
    drawFormat(m, fn, size, 0);
  }
  function maskBit(mask, r, c) {
    switch (mask) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return (r * c) % 2 + (r * c) % 3 === 0;
      case 6: return ((r * c) % 2 + (r * c) % 3) % 2 === 0;
      default: return ((r + c) % 2 + (r * c) % 3) % 2 === 0;
    }
  }
  function applyMask(m, fn, size, mask) { for (var y = 0; y < size; y++) for (var x = 0; x < size; x++) if (!fn[y][x] && maskBit(mask, y, x)) m[y][x] = !m[y][x]; }
  function penalty(m, size) {
    var result = 0, dir, i, j, run, same, x, y, k;
    for (dir = 0; dir < 2; dir++) for (i = 0; i < size; i++) {
      run = 1;
      for (j = 1; j < size; j++) {
        same = dir === 0 ? m[i][j] === m[i][j - 1] : m[j][i] === m[j - 1][i];
        if (same) { run++; if (run === 5) result += 3; else if (run > 5) result++; } else run = 1;
      }
    }
    for (y = 0; y < size - 1; y++) for (x = 0; x < size - 1; x++) { var c = m[y][x]; if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) result += 3; }
    var p1 = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0], p2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
    for (dir = 0; dir < 2; dir++) for (i = 0; i < size; i++) for (var s = 0; s + 11 <= size; s++) {
      var a = true, b = true;
      for (k = 0; k < 11; k++) { var v = dir === 0 ? m[i][s + k] : m[s + k][i], iv = v ? 1 : 0; if (iv !== p1[k]) a = false; if (iv !== p2[k]) b = false; }
      if (a) result += 40; if (b) result += 40;
    }
    var dark = 0; for (y = 0; y < size; y++) for (x = 0; x < size; x++) if (m[y][x]) dark++;
    var total = size * size, kk = Math.floor((Math.abs(dark * 20 - total * 10) + total - 1) / total) - 1; result += kk * 10;
    return result;
  }
  function encode(text) {
    var bytes = Array.prototype.slice.call(new TextEncoder().encode(text)), version = 0, v, i, j, b;
    for (v = 1; v <= 6; v++) { var e = EC_M[v], cap = e[1] * e[2] + e[3] * e[4]; if (bytes.length * 8 + 12 <= cap * 8) { version = v; break; } }
    if (!version) throw new Error('text too long for this QR maker');
    var ec = EC_M[version], dataCap = ec[1] * ec[2] + ec[3] * ec[4], bits = [];
    function put(val, len) { for (var q = len - 1; q >= 0; q--) bits.push((val >> q) & 1); }
    put(4, 4); put(bytes.length, 8); bytes.forEach(function (x) { put(x, 8); });
    for (i = 0; i < 4 && bits.length < dataCap * 8; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);
    var data = [], nb0 = bits.length / 8;
    for (i = 0; i < nb0; i++) { var val = 0; for (j = 0; j < 8; j++) val = (val << 1) | bits[i * 8 + j]; data.push(val); }
    for (i = nb0; data.length < dataCap; i++) data.push(((i - nb0) % 2 === 0) ? 0xEC : 0x11);
    var nb = ec[1] + ec[3], db = [], eb = [], pos = 0, maxd = 0;
    for (b = 0; b < nb; b++) { var len = b < ec[1] ? ec[2] : ec[4]; db.push(data.slice(pos, pos + len)); pos += len; eb.push(rsRemainder(db[b], ec[0])); if (len > maxd) maxd = len; }
    var all = [];
    for (i = 0; i < maxd; i++) for (b = 0; b < nb; b++) if (i < db[b].length) all.push(db[b][i]);
    for (i = 0; i < ec[0]; i++) for (b = 0; b < nb; b++) all.push(eb[b][i]);
    var size = 17 + 4 * version, m = [], fn = [];
    for (var y = 0; y < size; y++) { m.push(new Array(size).fill(false)); fn.push(new Array(size).fill(false)); }
    drawFunctionPatterns(m, fn, size, version);
    var bi = 0;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < size; vert++) for (j = 0; j < 2; j++) {
        var x = right - j, upward = ((right + 1) & 2) === 0, yy = upward ? size - 1 - vert : vert;
        if (!fn[yy][x] && bi < all.length * 8) { m[yy][x] = ((all[bi >> 3] >> (7 - (bi & 7))) & 1) !== 0; bi++; }
      }
    }
    var best = 0, bestPen = Infinity;
    for (var mk = 0; mk < 8; mk++) { applyMask(m, fn, size, mk); drawFormat(m, fn, size, mk); var p = penalty(m, size); if (p < bestPen) { bestPen = p; best = mk; } applyMask(m, fn, size, mk); }
    applyMask(m, fn, size, best); drawFormat(m, fn, size, best);
    return m;
  }
  function svg(text, px, quiet) {
    var m = encode(text), n = m.length, q = quiet == null ? 4 : quiet, d = '';
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (m[y][x]) d += 'M' + (x + q) + ' ' + (y + q) + 'h1v1h-1z';
    var t = n + 2 * q;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + t + ' ' + t + '" width="' + (px || 320) + '" height="' + (px || 320) + '" shape-rendering="crispEdges"><rect width="' + t + '" height="' + t + '" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
  }
  function draw(canvas, text, px) {
    var m = encode(text), n = m.length, q = 4, t = n + 2 * q, cell = Math.max(1, Math.floor((px || 480) / t)), s = cell * t;
    canvas.width = canvas.height = s; var c = canvas.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, s, s); c.fillStyle = '#000';
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (m[y][x]) c.fillRect((x + q) * cell, (y + q) * cell, cell, cell);
    return canvas;
  }
  var api = { matrix: encode, svg: svg, draw: draw };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CPAQR = api;
})(typeof window !== 'undefined' ? window : this);
