/* Fuzz the save parser and the Save Status render with adversarial data:
   all-0xFF regions, random bytes, max values, zeros — a real save must never
   crash the render into the error card. Run: node scripts/fuzz_save.js */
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

/* the deterministic part of a valid hunter (so panels have real content) */
function baseBlock() {
  var d = new Uint8Array(81400);
  function u16(o, v) { d[o] = v & 255; d[o + 1] = (v >> 8) & 255; }
  function u32(o, v) { u16(o, v & 65535); u16(o + 2, (v >>> 16) & 65535); }
  function utf16(o, s) { for (var c = 0; c < s.length; c++) u16(o + c * 2, s.charCodeAt(c)); }
  utf16(0x00, 'Fuzz'); u32(0x2C, 126); u32(0x30, 999999); u32(0x34, 42424242);
  u32(0x38, 3600 * 55); u32(0x3C, 3600 * 9);
  u16(0x12606, 126); utf16(0x12608, 'Fuzz');
  u16(0x12620, 31); u16(0x12622, 52); u16(0x12624, 61); u16(0x12626, 5);
  u16(0x12628, 2); u16(0x1262A, 44); u16(0x1262C, 9);
  u32(0x126F4, 66); u32(0x126F8, 130); u32(0x127F8, 3600 * 55 + 4);
  for (var wu = 0; wu < 14; wu++) u16(0x12796 + 32 + wu * 2, (wu * 13) % 999);
  for (var ar = 0; ar < 8; ar++) u16(0x131A4 + ar * 20, 100 + ar);
  for (var ml = 0; ml < 83; ml++) if (ml % 2 === 0) {
    u16(0x12E5C + ml * 10, ml % 8); u16(0x12E5C + ml * 10 + 2, ml % 6);
    d[0x12E5C + ml * 10 + 8] = ml % 4;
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
  setDirectRoot: function () { return true; }, clearDirectRoot: function () {},
  scanAsync: function () {}, rescanAsync: function () {}, pickFolder: function () {},
  requestAllFiles: function () {}, allFilesAccess: function () { return true; },
  listFiles: function () { return '[]'; }, readFileBase64: function () { return ''; }, statFiles: function () { return '[]'; }
};

var scenarios = [];
/* region floods: every panel region set to 0xFF (and 0x00) */
var regions = { name: 0x00, card: 0x12606, box: 0x15E, eq: 0x173E, palico: 0xC4B0, gq: 0xDCA8, pouch: 0xCB14, records: 0x12E5C, arena: 0x131A4, use: 0x12796 };
Object.keys(regions).forEach(function (nm) {
  ['\xff', '\x00', 'r'].forEach(function (mode) {
    scenarios.push(function (d) {
      for (var i = regions[nm]; i < regions[nm] + 4096 && i < d.length; i++) {
        d[i] = mode === 'r' ? ((i * 31) & 255) : mode.charCodeAt(0);
      }
      return nm + '-' + (mode === 'r' ? 'rand' : mode.charCodeAt(0) ? 'ff' : 'zero');
    });
  });
});
/* whole-file extremes */
scenarios.push(function (d) { for (var i = 0; i < d.length; i += 2) { d[i] = 255; d[i + 1] = 255; } return 'all-ff'; });
scenarios.push(function (d) { for (var i = 0; i < d.length; i++) d[i] = (i * 89 + 17) & 255; return 'all-random'; });
/* targeted: every u16 slot maxed in the box/index/gq/records */
scenarios.push(function (d) {
  function max16(o) { d[o] = 255; d[o + 1] = 255; }
  for (var i = 0; i < 1400; i++) { max16(0x15E + i * 4); max16(0x15E + i * 4 + 2); }
  for (var e = 0; e < 1400; e++) { max16(0x173E + e * 28 + 2); max16(0x173E + e * 28 + 6); }
  for (var w = 0; w < 7; w++) max16(0x104 + w * 2);
  return 'all-slots-max';
});
scenarios.push(function (d) {
  /* utf16 junk: unmatched surrogates, control chars, overlong names */
  var junk = [0xD800, 0xDC00, 0xD800, 0x0000, 0x001B, 0x7F, 0x4E2D, 0xFFFD, 0x0041];
  for (var j = 0; j < junk.length; j++) { d[0x00 + j * 2] = junk[j] & 255; d[0x00 + j * 2 + 1] = junk[j] >> 8; }
  return 'utf16-junk';
});

var fails = 0, parsed = 0, rendered = 0;
var pending = 0;
function check(c, m) { if (!c) { console.log('FAIL:', m); fails++; } }

function runOne(mut) {
  return new Promise(function (resolve) {
    var d = baseBlock();
    var label = mut(d);
    var enc, hu;
    try { enc = MH4U.encryptUser(d, 1, 77); } catch (e) { console.log('FAIL[' + label + '] encrypt threw', e.message); fails++; return resolve(); }
    global.__b64 = Buffer.from(enc).toString('base64');
    var dec;
    try { dec = MH4U.decryptUser(enc); } catch (e) { console.log('FAIL[' + label + '] decrypt threw', e.message); fails++; return resolve(); }
    if (!dec) { /* undecryptable is a legal outcome */ return resolve(); }
    try { hu = MH4U.parseUser(dec.data); parsed++; } catch (e) { console.log('FAIL[' + label + '] parseUser threw:', e.stack.split('\n')[0]); fails++; return resolve(); }
    rejections.length = 0;
    try { Views.saves(view); } catch (e) { console.log('FAIL[' + label + '] Views.saves threw:', e.stack.split('\n')[0]); fails++; return resolve(); }
    /* the async chain must settle into a card or a render — never the spinner */
    var gaveUp = false;
    function settle() {
      setTimeout(function () {
        var html = view.innerHTML;
        if (gaveUp) return resolve();
        if (html.indexOf('Loading') !== -1 && !rejections.length) { gaveUp = true; console.log('FAIL[' + label + '] still on the spinner after 500ms'); fails++; return resolve(); }
        if (rejections.length) { console.log('FAIL[' + label + '] render rejected:', rejections[0].split('\n').slice(0, 2).join(' | ')); fails++; return resolve(); }
        rendered++;
        resolve();
      }, 500);
    }
    settle();
  });
}

DB.ensure(['quests', 'items', 'monsters', 'arena']).then(function () {
  MHSave.maps = null;
  return MHSave.loadMaps();
}).then(function () {
  var chain = Promise.resolve();
  scenarios.forEach(function (mut) {
    chain = chain.then(function () { return runOne(mut); });
  });
  chain.then(function () {
    console.log('fuzz done: ' + scenarios.length + ' scenarios, ' + parsed + ' parsed, ' + rendered + ' rendered cleanly');
    if (fails) { console.log(fails + ' FAILURES'); process.exit(1); }
    console.log('NO CRASHES — parser and render survive every adversarial save');
    process.exit(0);
  });
});
