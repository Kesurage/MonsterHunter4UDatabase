/* Fuzz the save parser and the Save Status render with adversarial data:
   all-0xFF regions, random bytes, max values, zeros — a real save must never
   crash the render into the error card. Runs every scenario on BOTH game
   layouts: the international MH4U 81400-byte block and the Japanese MH4G
   81328-byte block (whose card fields sit 0x48 lower from the greeting on).
   Run: node scripts/fuzz_save.js */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var WWW = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'www');
global.window = global;
function load(f) { vm.runInThisContext(fs.readFileSync(path.join(WWW, 'js', f), 'utf8'), { filename: f }); }
global.atob = function (s) { return Buffer.from(s, 'base64').toString('binary'); };
global.btoa = function (s) { return Buffer.from(s, 'binary').toString('base64'); };
global.toast = function () {};
global.document = {
  getElementById: function () { return { onclick: null, style: {} }; },
  querySelector: function () { return null; }, querySelectorAll: function () { return []; },
  body: { classList: { add: function () {} } }
};
load('util.js'); load('bf_tables.js'); load('mh4u_save.js');
var MH = global.MH;
MH.itemLink = function () { return '[i]'; }; MH.locName = function () {};
MH.pbar = function (p) { return p + '%'; };
MH.locLink = function (id) { return 'L' + id; };
MH.bindFavButtons = function () {}; MH.favBtn = function () { return ''; };
MH.state = {}; MH.save = function () {};
MH.go = function () {}; MH.route = function () {};
var Views = global.Views = {};
var DB = global.DB = { _vals: {}, _byId: {}, byId: function (n, id) { return (this._byId[n] || {})[id] || null; } };
global.getJSON = function (p) { return Promise.resolve(JSON.parse(fs.readFileSync(path.join(WWW, p), 'utf8'))); };
DB.load = function (n) {
  if (this._vals[n]) return Promise.resolve(this._vals[n]);
  var self = this;
  return getJSON('data/' + n + '.json').then(function (rows) {
    self._vals[n] = rows;
    var m = {}; rows.forEach(function (r) { m[r.id] = r; });
    self._byId[n] = m; return rows;
  });
};
DB.ensure = function (ns) { return Promise.all(ns.map(function (n) { return DB.load(n); })); };
load('views_gear.js'); load('views_items.js'); load('views_palico.js'); load('views_glaive.js'); load('views_saves.js'); load('views_asb.js');
var MH4U = global.MH4U, MHSave = global.MHSave;

/* both block layouts: MH4U 81400 and MH4G 81328 (card shifted -0x48 from
   the greeting's end on) */
var LAYOUTS = [
  { name: 'mh4u', size: 81400, shift: 0 },
  { name: 'mh4g', size: 81328, shift: -0x48 }
];
var CARD = { hr: 0x12606, counters: 0x12620, unity: 0x126F4, use: 0x12796, play: 0x127F8, awards: 0x12E3C, records: 0x12E5C, arena: 0x131A4 };
function cardOf(L, field) {
  return CARD[field] + (CARD[field] >= 0x126FC + 0x36 ? L.shift : 0);
}

/* the deterministic part of a valid hunter (so panels have real content),
   with every card-region offset already corrected for the layout */
function baseBlock(L) {
  var d = new Uint8Array(L.size);
  function u16(o, v) { d[o] = v & 255; d[o + 1] = (v >> 8) & 255; }
  function u32(o, v) { u16(o, v & 65535); u16(o + 2, (v >>> 16) & 65535); }
  function utf16(o, s) { for (var c = 0; c < s.length; c++) u16(o + c * 2, s.charCodeAt(c)); }
  utf16(0x00, 'Fuzz'); u32(0x2C, 126); u32(0x30, 999999); u32(0x34, 42424242);
  u32(0x38, 3600 * 55); u32(0x3C, 3600 * 9);
  u16(cardOf(L, 'hr'), 126); utf16(cardOf(L, 'hr') + 2, 'Fuzz');
  u16(cardOf(L, 'counters'), 31); u16(cardOf(L, 'counters') + 2, 52);
  u16(cardOf(L, 'counters') + 4, 61); u16(cardOf(L, 'counters') + 6, 5);
  u16(cardOf(L, 'counters') + 8, 2); u16(cardOf(L, 'counters') + 10, 44);
  u16(cardOf(L, 'counters') + 12, 9);
  u32(cardOf(L, 'unity'), 66); u32(cardOf(L, 'unity') + 4, 130);
  u32(cardOf(L, 'play'), 3600 * 55 + 4);
  for (var wu = 0; wu < 14; wu++) u16(cardOf(L, 'use') + 32 + wu * 2, (wu * 13) % 999);
  for (var ar = 0; ar < 16; ar++) u16(cardOf(L, 'arena') + ar * 20, 100 + ar);
  for (var ml = 0; ml < 84; ml++) if (ml % 2 === 0) {
    u16(cardOf(L, 'records') + ml * 10, ml % 8); u16(cardOf(L, 'records') + ml * 10 + 2, ml % 6);
    d[cardOf(L, 'records') + ml * 10 + 8] = ml % 4;
  }
  utf16(0xC4B0, 'FuzzCat');
  var EQ = 0x173E;
  for (var s = 0; s < 60; s++) {
    d[EQ + s * 28 + 0] = (s % 18) + 1;
    u16(EQ + s * 28 + 2, (s * 37) % 800);
    u16(EQ + s * 28 + 6, (s * 7) % 290);
    d[EQ + s * 28 + 19] = (s * 11) % 3;
  }
  u16(0x104, 5); u16(0x104 + 2, 9); u16(0x104 + 12, 20);
  for (var wi = 2; wi < 7; wi++) if (wi !== 6) u16(0x104 + wi * 2, 0xFFFF);
  for (var ib = 0; ib < 700; ib++) { u16(0x15E + ib * 4, (ib * 11) % 1937); u16(0x15E + ib * 4 + 2, ib % 100); }
  u16(0xCB14, 35); u16(0xCB14 + 2, 9);
  u16(0xCAF4, 150); u16(0xCAF4 + 2, 30);
  for (var g = 0; g < 10; g++) {
    d[0xDCA8 + g * 304 + 0x129] = 60 + ((g * 7) % 40);
    d[0xDCA8 + g * 304 + 0x25] = g % 6;
    d[0xDCA8 + g * 304 + 0x28] = (g * 5) % 47;
    d[0xDCA8 + g * 304 + 0x50] = (g * 3) % 47;
  }
  return d;
}

/* one layout's panel regions, for the flood mutations */
function regionMap(L) {
  return {
    name: 0x00, box: 0x15E, eq: 0x173E, palico: 0xC4B0, gq: 0xDCA8, pouch: 0xCB14,
    card: cardOf(L, 'hr'), records: cardOf(L, 'records'), arena: cardOf(L, 'arena'), use: cardOf(L, 'use')
  };
}

/* render one decrypted payload through the full view like a real device */
var rejections = [];
process.on('unhandledRejection', function (e) { rejections.push(String(e && e.stack ? e.stack : e)); });
var view = {
  _html: '', set innerHTML(v) { this._html = v; }, get innerHTML() { return this._html; },
  querySelector: function () { return null; }, querySelectorAll: function () { return []; }
};
var SAVE_REL = 'sdmc/Nintendo 3DS/00000000000000000000000000000000/00000000000000000000000000000000/title/00040000/00126300/data/00000001/user1';
var fileEntry = { p: SAVE_REL, s: 81408, m: 1 };
global.MHNative = {
  getSaveMode: function () { return JSON.stringify({ mode: 'direct', granted: true, root: '/r' }); },
  listFilesDirect: function () { return JSON.stringify([fileEntry]); },
  readFileBase64Direct: function (r, p) { return p === SAVE_REL ? global.__b64 : ''; },
  statFilesDirect: function (r, pj) { return JSON.stringify(JSON.parse(pj).map(function () { return fileEntry; })); },
  setDirectRoot: function () { return true; }, clearDirectRoot: function () {}, forgetFolder: function () {},
  scanAsync: function () {}, rescanAsync: function () {},
  requestAllFiles: function () {}, allFilesAccess: function () { return true; },
  listFiles: function () { return '[]'; }, readFileBase64: function () { return ''; }, statFiles: function () { return '[]'; }
};

var scenarios = [];
Object.keys(regionMap(LAYOUTS[0])).forEach(function (nm) {
  ['\xff', '\x00', 'r'].forEach(function (mode) {
    scenarios.push(function (d, R) {
      for (var i = R[nm]; i < R[nm] + 4096 && i < d.length; i++) {
        d[i] = mode === 'r' ? ((i * 31) & 255) : mode.charCodeAt(0);
      }
      return nm + '-' + (mode === 'r' ? 'rand' : mode.charCodeAt(0) ? 'ff' : 'zero');
    });
  });
});
scenarios.push(function (d, R) { for (var i = 0; i < d.length; i += 2) { d[i] = 255; d[i + 1] = 255; } return 'all-ff'; });
scenarios.push(function (d, R) { for (var i = 0; i < d.length; i++) d[i] = (i * 89 + 17) & 255; return 'all-random'; });
scenarios.push(function (d, R) {
  function max16(o) { d[o] = 255; d[o + 1] = 255; }
  for (var i = 0; i < 1400; i++) { max16(0x15E + i * 4); max16(0x15E + i * 4 + 2); }
  for (var e = 0; e < 1400; e++) { max16(0x173E + e * 28 + 2); max16(0x173E + e * 28 + 6); }
  for (var w = 0; w < 7; w++) max16(0x104 + w * 2);
  for (var wq = 0; wq < 14; wq++) { max16(R.use + wq * 2); max16(R.use + 32 + wq * 2); max16(R.use + 64 + wq * 2); }
  return 'all-slots-max';
});
scenarios.push(function (d, R) {
  var junk = [0xD800, 0xDC00, 0xD800, 0x0000, 0x001B, 0x7F, 0x4E2D, 0xFFFD, 0x0041];
  for (var j = 0; j < junk.length; j++) { d[0x00 + j * 2] = junk[j] & 255; d[0x00 + j * 2 + 1] = junk[j] >> 8; }
  return 'utf16-junk';
});

var fails = 0, parsed = 0, rendered = 0;
function check(c, m) { if (!c) { console.log('FAIL:', m); fails++; } }

function runOne(mut, L) {
  return new Promise(function (resolve) {
    var d = baseBlock(L);
    var label = mut(d, regionMap(L)) + '/' + L.name;
    var hu;
    try { hu = MH4U.parseUser(d); parsed++; } catch (e) { console.log('FAIL[' + label + '] parseUser threw:', e.stack.split('\n')[0]); fails++; return resolve(); }
    global.__b64 = 'fuzzed';
    rejections.length = 0;
    try { Views.saves(view); } catch (e) { console.log('FAIL[' + label + '] Views.saves threw:', e.stack.split('\n')[0]); fails++; return resolve(); }
    setTimeout(function () {
      var html = view.innerHTML;
      if (html.indexOf('Loading') !== -1 && !rejections.length) { console.log('FAIL[' + label + '] still on the spinner after 500ms'); fails++; return resolve(); }
      if (rejections.length) { console.log('FAIL[' + label + '] render rejected:', rejections[0].split('\n').slice(0, 2).join(' | ')); fails++; return resolve(); }
      rendered++;
      resolve();
    }, 500);
  });
}

DB.ensure(['quests', 'items', 'monsters', 'arena']).then(function () {
  MHSave.maps = null;
  return MHSave.loadMaps();
}).then(function () {
  var chain = Promise.resolve();
  LAYOUTS.forEach(function (L) {
    scenarios.forEach(function (mut) {
      chain = chain.then(function () { return runOne(mut, L); });
    });
  });
  chain.then(function () {
    var total = scenarios.length * LAYOUTS.length;
    console.log('fuzz done: ' + total + ' scenarios (' + LAYOUTS.map(function (l) { return l.name; }).join(' + ') + '), ' + parsed + ' parsed, ' + rendered + ' rendered cleanly');
    if (fails) { console.log(fails + ' FAILURES'); process.exit(1); }
    console.log('NO CRASHES — parser and render survive every adversarial save, both layouts');
    process.exit(0);
  });
});
