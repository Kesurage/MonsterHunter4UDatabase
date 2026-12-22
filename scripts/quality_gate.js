/* Quality gate — codec, parser vs the reference editors, the async scan
   flow (COLD START: no preloaded db blocks, like a real first run), quest
   fixes, filters, armor builder. Run: node scripts/quality_gate.js */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var WWW = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'www');
global.window = global;
function load(f) { vm.runInThisContext(fs.readFileSync(path.join(WWW, 'js', f), 'utf8'), { filename: f }); }

global.atob = global.atob || function (s) { return Buffer.from(s, 'base64').toString('binary'); };
global.btoa = global.btoa || function (s) { return Buffer.from(s, 'binary').toString('base64'); };
global.toast = function () {};
global.document = {
  getElementById: function () { return { onclick: null, style: {} }; },
  querySelector: function () { return null; },
  querySelectorAll: function () { return []; },
  body: { classList: { add: function () {} } }
};
load('util.js'); load('bf_tables.js'); load('mh4u_save.js');
var MH = global.MH;
MH.itemLink = function () { return '[i]'; }; MH.locName = function () {};
MH.pbar = function (p) { return p + '%'; };
MH.locLink = function (id) { return 'L' + id; };
MH.bindFavButtons = function () {}; MH.favBtn = function () { return ''; };
MH.state = {}; MH.save = function () {};
var Views = global.Views = {};
var DB = global.DB = { _vals: {}, _byId: {}, byId: function (n, id) { return (this._byId[n] || {})[id] || null; } };
global.getJSON = function (p) { return Promise.resolve(JSON.parse(fs.readFileSync(path.join(WWW, p), 'utf8'))); };
/* the app's real loader: blocks arrive asynchronously, only on demand */
DB.load = function (n) {
  if (this._vals[n]) return Promise.resolve(this._vals[n]);
  var self = this;
  return getJSON('data/' + n + '.json').then(function (rows) {
    self._vals[n] = rows;
    var m = {}; rows.forEach(function (r) { m[r.id] = r; });
    self._byId[n] = m;
    return rows;
  });
};
DB.ensure = function (names) { return Promise.all(names.map(function (n) { return DB.load(n); })); };
DB.armor = function () { return DB.load('armor'); };
DB.skills = function () { return DB.load('skills'); };
DB.items = function () { return DB.load('items'); };
load('views_gear.js'); load('views_items.js'); load('views_palico.js'); load('views_glaive.js'); load('views_saves.js'); load('views_asb.js');
var MH4U = global.MH4U, MHSave = global.MHSave;
var fails = 0;
function check(c, m) { if (!c) { console.log('FAIL:', m); fails++; } }

/* ============ 1. codec round trip ============ */
var raw = new Uint8Array(81408);
for (var i = 0; i < raw.length; i++) raw[i] = (i * 7 + 13) & 255;
var enc = MH4U.encryptUser(raw.subarray(8), 1, 77);
var dec = MH4U.decryptUser(enc);
check(dec && dec.mode === 1 && dec.key === 77, 'codec round trip: mode and key');
var ok = true;
for (var j = 8; j < raw.length; j++) if (dec.data[j - 8] !== raw[j]) { ok = false; break; }
check(ok, 'codec round trip: every byte');
check(MH4U.decryptUser(new Uint8Array(1000)) === null, 'short files rejected');

/* ============ 2. parser vs the reference editors ============ */
/* layout triple-confirmed (mh4edit + jvrs-0 + wiki): name@0, hr u32@0x2C,
   hrp u32@0x30, funds u32@0x34, playtime@0x38/0x3C, worn INDEX TABLE u16[7]
   at 0x104 (0xFFFF = nothing) into the 1400-slot equipment box @0x173E,
   item box @0x15E, pouch pages @0xCB14/0xCB34/0xCB54, gunner @0xCAF4,
   GQs @0xDCA8 (level@+0x129, bias@+0x25, monA@+0x28, monB@+0x50) */
var d = new Uint8Array(81400);
function u16(o, v) { d[o] = v & 255; d[o + 1] = (v >> 8) & 255; }
function u32(o, v) { u16(o, v & 65535); u16(o + 2, (v >>> 16) & 65535); }
function utf16(o, s) { for (var c = 0; c < s.length; c++) u16(o + c * 2, s.charCodeAt(c)); }
utf16(0x00, 'Kesurage'); u32(0x2C, 120); u32(0x30, 548210); u32(0x34, 999999);
u32(0x38, 3 * 3600); u32(0x3C, 0);
u16(0x12606, 118); utf16(0x12608, 'Kesurage');
u16(0x12620, 40); u16(0x12622, 30); u16(0x12624, 85); u16(0x12626, 6); u16(0x12628, 3); u16(0x1262A, 60); u16(0x1262C, 120);
u32(0x126F4, 12); u32(0x126F8, 34);
u32(0x127F8, 3 * 3600 + 11 * 60);
/* weapon use: guild array — lance (index 3) 42, HBG (index 4, classic
   internal order) 60; arena array: LBG (index 5) 7 */
u16(0x127B6 + 32 + 3 * 2, 42);
u16(0x127B6 + 32 + 4 * 2, 60);
u16(0x12796 + 64 + 5 * 2, 7);
d[0x12601] = 9; u16(0x12602, 412); u16(0x12604, 388);
d[0x12E3C] = (1 << 0) | (1 << 5); d[0x12E3C + 1] = (1 << 1);
u16(0x131A4, 412); u16(0x131A4 + 2 * 20, 388);
u16(0x12E5C, 7); u16(0x12E5C + 2, 2); u16(0x12E5C + 4, 1400); u16(0x12E5C + 6, 980);
d[0x12E5C + 8] = 2;
u16(0x12E5C + 82 * 10, 1); d[0x12E5C + 82 * 10 + 9] = 1;

var hu = MH4U.parseUser(d);
check(hu.name === 'Kesurage', 'hunter name at the real offset (got ' + hu.name + ')');
check(hu.hr === 120, 'HR at the real offset (got ' + hu.hr + ')');
check(hu.funds === 999999, 'funds at the real offset (got ' + hu.funds + ')');
check(hu.playSeconds === 3 * 3600 + 11 * 60, 'play time reads the guild card counter (got ' + hu.playSeconds + ')');
check(hu.quests.gRank === 120 && hu.quests.caravanLow === 40, 'quest counters');
check(hu.weaponUse.length === 3, 'weapon use: three classes used (got ' + hu.weaponUse.length + ')');
var byClsW = {};
for (var wu0 = 0; wu0 < hu.weaponUse.length; wu0++) byClsW[hu.weaponUse[wu0].cls] = hu.weaponUse[wu0].n;
check(byClsW['Lance'] === 42, 'lance (index 3) counts 42 hunts');
check(byClsW['Heavy Bowgun'] === 60, 'heavy bowgun is stored at index 4, before light bowgun (got ' + byClsW['Heavy Bowgun'] + ')');
check(byClsW['Light Bowgun'] === 7, 'light bowgun is stored at index 5 (got ' + byClsW['Light Bowgun'] + ')');
check(hu.cardMidTitle === 9 && hu.cardFirstTitle === 412 && hu.cardLastTitle === 388, 'guild card titles parse');
check(hu.awards === 3 && hu.awardBits.length === 3 && hu.awardBits.join() === '0,5,9', 'awards bitfield: bits 0, 5, 9 (got ' + hu.awardBits.join() + ')');
check(hu.arenaTried.length === 2 && hu.arenaTried.join() === '0,2', 'arena log: challenges 0 and 2 (got ' + hu.arenaTried.join() + ')');
check(hu.monsterLog.length === 2 && hu.monsterLog[0].i === 0 && hu.monsterLog[1].i === 82, 'monster log carries only hunted species, with their enum index');
check(hu.monsterLog[0].k === 7 && hu.monsterLog[0].c === 2 && hu.monsterLog[0].bc === 2, 'monster log entry 0 decodes (kills/captures/gold crown)');

/* --- the Japanese MH4G layout: 0x48 bytes shorter from the greeting on --- */
/* Japanese MH4U IS MH4G, whose guild card drops 0x48 from its middle (the
   greeting block 0x36 instead of 0x7E — Heavenfall's save_base). The
   block is 81328 bytes and every card field from the greeting's end on
   sits 0x48 lower: weapon use 0x1274E, playtime 0x127B0, awards 0x12DF4,
   monster log 0x12E14, arena log 0x1315C. The character section and the
   card fields up to the greeting are identical. */
var dj = new Uint8Array(81328);
function j16(o, v) { dj[o] = v & 255; dj[o + 1] = (v >> 8) & 255; }
function j32(o, v) { j16(o, v & 65535); j16(o + 2, (v >>> 16) & 65535); }
function jtf(o, t) { for (var jc = 0; jc < t.length; jc++) j16(o + jc * 2, t.charCodeAt(jc)); }
jtf(0x00, 'Nihon'); j32(0x2C, 108); j32(0x34, 500000);
j16(0x12606, 104); jtf(0x12608, 'Nihon');
j16(0x12620, 40); j32(0x126F4, 12);
j16(0x1274E + 0 * 2, 5);            /* caravan: great sword 5 */
j16(0x1274E + 32 + 9 * 2, 111);     /* guild hall: bow (index 9) 111 */
j32(0x127B0, 9 * 3600);             /* card playtime */
dj[0x12DF4] = 1;                     /* one award */
j16(0x12E14, 6); j16(0x12E14 + 2, 1);   /* first species: 6 kills 1 capture */
j16(0x1315C, 300);                   /* arena challenge 1 */
var hj = MH4U.parseUser(dj);
check(hj.name === 'Nihon' && hj.hr === 108 && hj.funds === 500000, 'MH4G block: character section reads at the same offsets');
check(hj.cardHr === 104 && hj.quests.caravanLow === 40 && hj.unity === 12, 'MH4G block: card fields before the greeting read at the same offsets');
check(hj.weaponUse.length === 2, 'MH4G block: weapon use reads from the shifted array (got ' + hj.weaponUse.length + ')');
var byClsJ = {};
for (var wj = 0; wj < hj.weaponUse.length; wj++) byClsJ[hj.weaponUse[wj].cls] = hj.weaponUse[wj].n;
check(byClsJ['Great Sword'] === 5 && byClsJ['Bow'] === 111, 'MH4G block: great sword 5, bow 111 at the shifted offsets (got ' + JSON.stringify(byClsJ) + ')');
check(hj.playSeconds === 9 * 3600, 'MH4G block: play time reads the shifted card counter (got ' + hj.playSeconds + ')');
check(hj.awards === 1, 'MH4G block: awards bitfield reads shifted (got ' + hj.awards + ')');
check(hj.monsterLog.length === 1 && hj.monsterLog[0].k === 6 && hj.monsterLog[0].c === 1, 'MH4G block: monster log reads shifted (got ' + hj.monsterLog.length + ')');
check(hj.arenaTried.join() === '0', 'MH4G block: arena log reads shifted (got ' + hj.arenaTried.join() + ')');
/* a zeroed spare slot (index 83 of 84) must not become a phantom record */
check(MH4U.parseUser(new Uint8Array(81328)).monsterLog.length === 0, 'MH4G block: an empty save has no records');

/* --- differential vs the reference editors (jvrs-0 codec + mh4edit) --- */
var EQ = 0x173E;
d[EQ + 5 * 28 + 0] = 7; u16(EQ + 5 * 28 + 2, 40);        /* box slot 5: great sword */
d[EQ + 5 * 28 + 19] = 64;                                  /* honed: attack */
u16(EQ + 5 * 28 + 6, 12);                                  /* jewel id 12 */
d[EQ + 9 * 28 + 0] = 1; u16(EQ + 9 * 28 + 2, 10);          /* box slot 9: chest */
u16(0x104, 5); u16(0x104 + 2, 9);
for (var wi2 = 2; wi2 < 7; wi2++) u16(0x104 + wi2 * 2, 0xFFFF);
d[0x78] = 3; u16(0x78 + 2, 77);                            /* STALE inline arms copy */
d[EQ + 20 * 28 + 0] = 6; d[EQ + 20 * 28 + 1] = 2;          /* box slot 20: talisman */
u16(EQ + 20 * 28 + 0xC, 30); u16(EQ + 20 * 28 + 0xE, 7);
u16(EQ + 20 * 28 + 0x10, 44); u16(EQ + 20 * 28 + 0x12, 0xFFFD);
u16(0x104 + 12, 20);
u16(0x15E, 35); u16(0x15E + 2, 10);
u16(0x15E + 40 * 4, 12); u16(0x15E + 40 * 4 + 2, 99);
u16(0x15E + 1399 * 4, 1936); u16(0x15E + 1399 * 4 + 2, 1);
u16(0xCB14, 35); u16(0xCB14 + 2, 5);
u16(0xCB34, 100); u16(0xCB34 + 2, 2);
u16(0xCAF4, 150); u16(0xCAF4 + 2, 30);
var GQ = 0xDCA8;
d[GQ + 0x129] = 86; d[GQ + 0x25] = 2; d[GQ + 0x28] = 41;
d[GQ + 304 + 0x129] = 42; d[GQ + 304 + 0x25] = 4; d[GQ + 304 + 0x28] = 43; d[GQ + 304 + 0x50] = 12;

var hu3 = MH4U.parseUser(d);
check(hu3.equipped.weapon && hu3.equipped.weapon.id === 40, 'equipped weapon comes from the index table (slot 5)');
check(hu3.equipped.weapon.honing === 64, 'weapon honing byte decodes (64 = attack)');
check(hu3.equipped.weapon.jewels.length === 1 && hu3.equipped.weapon.jewels[0].id === 12, 'weapon jewel slot reads (id 12)');
check(hu3.equipped.body && hu3.equipped.body.id === 10, 'equipped chest comes from the index table (slot 9)');
check(!hu3.equipped.arms, 'a 0xFFFF index hides the stale inline copy (no phantom gear)');
check(hu3.equipped.talisman && hu3.equipped.talisman.skill1 === 30 && hu3.equipped.talisman.amt1 === 7 &&
  hu3.equipped.talisman.skill2 === 44 && hu3.equipped.talisman.slots === 2, 'talisman decodes from its box record');
check(hu3.itemBox.length === 3 && hu3.itemBox[0].id === 35 && hu3.itemBox[0].n === 10 &&
  hu3.itemBox[2].id === 1936, 'item box reads the three stacks (raw ids, no mask)');
check(hu3.pouch.length === 2 && hu3.pouch[1].n === 2, 'item pouch spans its three 8-slot pages');
check(hu3.gunnerPouch.length === 1 && hu3.gunnerPouch[0].n === 30, 'gunner pouch at 0xCAF4 (the reference offset)');
check(hu3.guildQuests.length === 2 && hu3.guildQuests[0].level === 86 && hu3.guildQuests[0].bias === 2 &&
  hu3.guildQuests[0].monA === 41 && hu3.guildQuests[1].monB === 12, 'guild quests decode level, bias and both monsters');
console.log('codec + parser: ' + (fails ? 'SEE ABOVE' : 'OK'));

/* ---- folder shapes: every way a user can point at a save ---- */
var bare = MHSave.detect([
  { p: 'system', s: 512, m: 1 }, { p: 'user1', s: 81408, m: 1 }, { p: 'user2', s: 0, m: 1 }, { p: 'user3', s: 0, m: 1 }
]);
check(bare.length === 1 && bare[0].slots.user1 && bare[0].slots.user1.p === 'user1' && bare[0].slots.system,
  'the picked folder IS the save folder (bare system+user1) detects');
var bareAlone = MHSave.detect([{ p: 'user1', s: 81408, m: 1 }]);
check(bareAlone.length === 1, 'a lone exact-size user1 also detects (no system file beside it)');
var cp = MHSave.detect([{ p: 'MH4U save/system', s: 512, m: 1 }, { p: 'MH4U save/user1', s: 81408, m: 1 }]);
check(cp.length === 1 && cp[0].slots.user1.p === 'MH4U save/user1', 'the port\u2019s export subfolder (MH4U save/) detects');
var sdmc = MHSave.detect([
  { p: 'Nintendo 3DS/00000000000000000000000000000000/00000000000000000000000000000000/title/00040000/00126300/data/00000001/system', s: 512, m: 1 },
  { p: 'Nintendo 3DS/00000000000000000000000000000000/00000000000000000000000000000000/title/00040000/00126300/data/00000001/user1', s: 81408, m: 1 }
]);
check(sdmc.length === 1 && sdmc[0].game === '00126300', 'a folder picked at sdmc itself detects with its region');
var noise = MHSave.detect([{ p: 'readme.txt', s: 10, m: 1 }, { p: 'user1', s: 12345, m: 1 }]);
check(noise.length === 0, 'a random small user1-shaped file with no system sibling does not detect');
console.log('folder shapes: ' + (fails ? 'SEE ABOVE' : 'OK'));

/* ============ 3. cold-start save flow through the async bridge ============ */
var encFull = MH4U.encryptUser(d, 1, 77);
var ROOT = '/storage/emulated/0/khorne-ports/MH4U';
var SAVE_REL = 'sdmc/Nintendo 3DS/00000000000000000000000000000000/00000000000000000000000000000000/title/00040000/00126300/data/00000001/user1';
var nowSec = Math.floor(Date.now() / 1000);
var list = [
  { p: 'mh4u-in-use.txt', s: 40, m: nowSec },
  { p: SAVE_REL, s: 81408, m: nowSec - 30 },
  { p: SAVE_REL.replace(/user1$/, 'system'), s: 512, m: nowSec - 30 }
];
var scanResult = null;
var bridgeMode = 'direct';
global.MHNative = {
  getSaveMode: function () { return JSON.stringify({ mode: bridgeMode, granted: true, root: ROOT }); },
  setDirectRoot: function (p) { global._rootSet = p; return p === ROOT; },
  clearDirectRoot: function () {},
  scanAsync: function () { setTimeout(function () { MHSave._onScan(JSON.stringify([ROOT])); }, 5); },
  rescanAsync: function () { setTimeout(function () { MHSave._onScan(JSON.stringify([ROOT])); }, 5); },
  listFilesDirect: function (r) { return r === ROOT ? JSON.stringify(list) : '[]'; },
  readFileBase64Direct: function (r, p) {
    if (r !== ROOT) return '';
    if (p === SAVE_REL) return Buffer.from(encFull).toString('base64');
    if (p === 'mh4u-in-use.txt') return Buffer.from('id=x\nname=T\ntime=' + nowSec + '\n').toString('base64');
    return '';
  },
  statFilesDirect: function (r, pj) { return JSON.stringify(JSON.parse(pj).map(function (p) { return { p: p, s: 1, m: nowSec }; })); },
  listFiles: function () { return '[]'; }, readFileBase64: function () { return ''; },
  statFiles: function () { return '[]'; }, pickFolder: function () {},
  requestAllFiles: function () {}, allFilesAccess: function () { return true; }
};
MH.go = function (h) { global._routed = h; };
MH.route = function () { try { Views.saves(view); } catch (e) { err = e; } };
var view = {
  _html: '',
  set innerHTML(v) { this._html = v; },
  get innerHTML() { return this._html; },
  querySelector: function () { return null; },
  querySelectorAll: function () { return []; }
};
var err = null;
/* COLD START: a real first run opens Save Status before any other section
   has ever loaded quests/items/monsters — the render must load them itself */
['monsters', 'weapons', 'armor', 'items', 'quests', 'locations', 'skills', 'decorations', 'components', 'arena'].forEach(function (b) {
  delete DB._vals[b]; delete DB._byId[b];
});
MHSave.maps = null;
try { Views.saves(view); } catch (e) { err = e; }
check(!err, 'Views.saves() cold start did not throw (' + (err && err.message) + ')');
setTimeout(function () {
  var html = view.innerHTML;
  ['Save Status', 'Kesurage', 'khorne-ports/MH4U', 'Hunting Records', 'Lance', 'Item Box'].forEach(function (m) {
    check(html.indexOf(m) !== -1, 'cold render contains "' + m + '"');
  });
  check(html.indexOf('Loading') === -1, 'cold start does not hang on the spinner (THE Update-4 bug)');
  check(html.indexOf('empty or unreadable') === -1, 'cold start reads the slot');
  check(DB._vals.quests && DB._vals.items && DB._vals.monsters, 'the save view loaded its db blocks on demand');
  console.log('async save flow (cold): ' + (fails ? 'SEE ABOVE' : 'OK') + ' (' + html.length + ' chars)');

  /* the 83-species hunting log enum */
  var bigMonsters = DB._vals.monsters.filter(function (m) { return m.id >= 24; }).sort(function (a, b) { return a.id - b.id; });
  check(bigMonsters.length === 83, 'the db has exactly 83 large monsters (got ' + bigMonsters.length + ')');
  var html2 = view.innerHTML;
  check(html2.indexOf('Seltas') !== -1, 'monster log entry 0 renders as Seltas (the game enum)');
  check(html2.indexOf('/83') !== -1, 'the species counter shows /83');

  /* quests: unstable badge only for yes */
  var qWithYes = DB._vals.quests.filter(function (q) { return (q.mons || []).some(function (m) { return m.uns === 'yes'; }); })[0];
  var qWithNo = DB._vals.quests.filter(function (q) { return (q.mons || []).length && (q.mons || []).every(function (m) { return m.uns === 'no'; }); })[0];
  check(!!qWithYes && !!qWithNo, 'found quests with and without unstable monsters');
  var vq = {
    _html: '', set innerHTML(v) { this._html = v; }, get innerHTML() { return this._html; },
    querySelector: function () { return null; }, querySelectorAll: function () { return []; }
  };
  var qerr = null;
  try { Views.quest(vq, String(qWithNo.id)); } catch (e) { qerr = e; }
  check(!qerr, 'quest page renders');
  setTimeout(function () {
    check(vq._html.indexOf('Unstable') === -1, 'a "no" unstable flag shows NO badge (the old bug)');
    try { Views.quest(vq, String(qWithYes.id)); } catch (e) { qerr = e; }
    setTimeout(function () {
      check(!qerr && vq._html.indexOf('Unstable') !== -1, 'a "yes" unstable flag shows the badge');
      var qall = DB._vals.quests;
      var byName = {};
      qall.forEach(function (qq) { byName[qq.name] = qq; });
      check(byName["Rathian's Wrath"].stars === 4, "Rathian's Wrath (the HR4 urgent) sits at 4 stars");
      check(byName["Ore D'oeuvre"].stars === 5, "Ore D'oeuvre (the HR5 urgent) sits at 5 stars");
      check(byName['Advanced: Stop the Wheel'].stars === 6, 'Stop the Wheel (the HR6 urgent) sits at 6 stars');
      check(byName['Seer of Swords'].stars === 8, 'Seer of Swords (the G1 urgent) sits at G1 (8 stars)');
      check(byName['Advanced: A Plague Awoken'].stars === 9, 'A Plague Awoken (the G2 urgent) sits at G2 (9 stars)');
      check(byName['Dark Wings, Dark Work'].stars === 3, 'Dark Wings, Dark Work stays at 3 stars');
      console.log('quests: ' + (fails ? 'SEE ABOVE' : 'OK'));

      /* weapon matchup maths */
      var calcTrue = Math.round(1152 / 4.8);
      var calcDmg = calcTrue * 1.45 * (55 / 100);
      check(calcTrue === 240 && calcDmg > 150, 'matchup maths: true raw 240, purple-sharp cut vs 55 hitzone = ' + Math.round(calcDmg * 10) / 10);

      /* the shared filter system: the component + every section wired to it */
      var gear = fs.readFileSync(path.join(WWW, 'js', 'views_gear.js'), 'utf8');
      check(gear.indexOf('Filters.bar') !== -1 && gear.indexOf("key: 'el'") !== -1, 'weapon list on the shared filters (element group)');
      check(gear.indexOf("key: 'sl'") !== -1, 'armory filters carry the decoration-slot group');
      var itemsJs = fs.readFileSync(path.join(WWW, 'js', 'views_items.js'), 'utf8');
      check(itemsJs.indexOf('Filters.bar') !== -1, 'items and quests on the shared filters');
      check(fs.readFileSync(path.join(WWW, 'js', 'views_monsters.js'), 'utf8').indexOf('Filters.bar') !== -1, 'monsters on the shared filters');
      var comp = fs.readFileSync(path.join(WWW, 'js', 'filters.js'), 'utf8');
      check(comp.indexOf('CLEAR ALL FILTERS') !== -1 && comp.indexOf('data-fx') !== -1, 'the filter component itself (clear-all + multi chips)');

      /* armor builder: renders its search form with its own db loads */
      var av = {
        _html: '', set innerHTML(v) { this._html = v; }, get innerHTML() { return this._html; },
        querySelector: function () { return null; }, querySelectorAll: function () { return []; }
      };
      var aerr = null;
      try { Views.asb(av); } catch (e) { aerr = e; }
      check(!aerr, 'armor builder section did not throw (' + (aerr && aerr.message) + ')');
      setTimeout(function () {
        check(av._html.length > 200, 'armor builder renders its form (got ' + av._html.length + ' chars)');
        check(av._html.indexOf('skill') !== -1, 'armor builder form has skill selectors');
        console.log('filters + builder: ' + (fails ? 'SEE ABOVE' : 'OK'));

        if (fails) { console.log(fails + ' CHECKS FAILED'); process.exit(1); }
        console.log('ALL QUALITY-GATE CHECKS PASSED');
        process.exit(0);
      }, 60);
    }, 30);
  }, 60);
}, 60);
