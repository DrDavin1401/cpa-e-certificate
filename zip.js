/* Tiny ZIP writer (files are stored, not compressed: JPG and PDF are already compressed). */
(function () {
  'use strict';
  var T = new Uint32Array(256);
  for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; T[n] = c >>> 0; }
  function crc32(a) { var c = 0xFFFFFFFF; for (var i = 0; i < a.length; i++) c = T[(c ^ a[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function header(size, fields) { // fields: [value, bytes]
    var b = new Uint8Array(size), v = new DataView(b.buffer), o = 0;
    fields.forEach(function (f) { if (f[1] === 2) v.setUint16(o, f[0], true); else v.setUint32(o, f[0], true); o += f[1]; });
    return b;
  }
  function Zip() {
    var parts = [], central = [], offset = 0, count = 0, enc = new TextEncoder();
    var d = new Date(), time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    this.add = function (name, blob) {
      return blob.arrayBuffer().then(function (buf) {
        var data = new Uint8Array(buf), nm = enc.encode(name), crc = crc32(data);
        var local = header(30, [[0x04034b50, 4], [20, 2], [0x0800, 2], [0, 2], [time, 2], [date, 2], [crc, 4], [data.length, 4], [data.length, 4], [nm.length, 2], [0, 2]]);
        parts.push(local, nm, blob);
        central.push(header(46, [[0x02014b50, 4], [20, 2], [20, 2], [0x0800, 2], [0, 2], [time, 2], [date, 2], [crc, 4], [data.length, 4], [data.length, 4], [nm.length, 2], [0, 2], [0, 2], [0, 2], [0, 2], [0, 4], [offset, 4]]), nm);
        offset += 30 + nm.length + data.length; count++;
      });
    };
    this.finish = function () {
      var size = central.reduce(function (s, x) { return s + x.length; }, 0);
      var end = header(22, [[0x06054b50, 4], [0, 2], [0, 2], [count, 2], [count, 2], [size, 4], [offset, 4], [0, 2]]);
      return new Blob(parts.concat(central, [end]), { type: 'application/zip' });
    };
  }
  window.CPAZip = Zip;
  if (typeof module !== 'undefined' && module.exports) module.exports = Zip;
})();
