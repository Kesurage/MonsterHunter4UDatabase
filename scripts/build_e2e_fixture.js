/* Build the e2e fixture: a synthetic but realistic port folder + encrypted
   user1, exactly like the 4u-native port keeps it. Run under node:
     node scripts/build_e2e_fixture.js
   Writes /tmp/e2e/fixture.json consumed by the browser harness shim. */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var WWW = '/home/z/my-project/MonsterHunter4UDatabase/app/src/main/assets/www';

var vm = require('vm');
function loadJS(f) { vm.runInThisContext(fs.readFileSync(path.join(WWW, 'js', f), 'utf8'), { filename: f }); }
loadJS('bf_tables.js');
loadJS('mh4u_save.js');
var items = JSON.parse(fs.readFileSync(path.join(WWW, 'data', 'items.json'), 'utf8'));
var saveItems = JSON.parse(fs.readFileSync(path.join(WWW, 'data', 'save_item_map.json'), 'utf8'));

/* ---- a realistic endgame hunter ---- */
var SZ = MH4U.SZ - 8;   /* the 81400-byte payload */
var d = new Uint8Array(SZ);
function u16(o, v) { d[o] = v & 255; d[o + 1] = (v >> 8) & 255; }
function u32(o, v) { u16(o, v & 65535); u16(o + 2, (v >>> 16) & 65535); }
function utf16(o, s) { for (var c = 0; c < s.length && c < 12; c++) u16(o + c * 2, s.charCodeAt(c)); }

utf16(0x00, 'E2E Hunter');
u32(0x2C, 126); u32(0x30, 615220); u32(0x34, 42103699);
u32(0x38, 401 * 3600 + 22 * 60); u32(0x3C, 50 * 3600);
u32(0xE8A0, 88400);                    /* caravan points */

/* equipment box: a few records */
var EQ = 0x173E;
d[EQ + 5 * 28 + 0] = 7; u16(EQ + 5 * 28 + 2, 40); d[EQ + 5 * 28 + 19] = 64; u16(EQ + 5 * 28 + 6, 12);
d[EQ + 9 * 28 + 0] = 1; u16(EQ + 9 * 28 + 2, 10);
d[EQ + 20 * 28 + 0] = 6; d[EQ + 20 * 28 + 1] = 2;
u16(EQ + 20 * 28 + 0xC, 30); u16(EQ + 20 * 28 + 0xE, 7);
u16(EQ + 20 * 28 + 0x10, 44); u16(EQ + 20 * 28 + 0x12, 0xFFFD);
u16(0x104, 5); u16(0x104 + 2, 9); u16(0x104 + 12, 20);
for (var wi = 2; wi < 7; wi++) if (wi !== 6) u16(0x104 + wi * 2, 0xFFFF);

/* item box: ~700 owned kinds like a real endgame save — real enum ids in
   box order with plausible counts */
var nKinds = 0;
for (var id = 1; id < 1937 && nKinds < 700; id++) {
  if (!saveItems[id]) continue;
  u16(0x15E + nKinds * 4, id);
  u16(0x15E + nKinds * 4 + 2, (id % 13 === 0) ? 99 : 1 + (id % 9));
  nKinds++;
}
/* pouch + gunner pouch */
u16(0xCB14, 35); u16(0xCB14 + 2, 5);
u16(0xCB34, 100); u16(0xCB34 + 2, 2);
u16(0xCAF4, 150); u16(0xCAF4 + 2, 30);

/* guild quests: 10 registered like a G-rank hunter */
var GQ = 0xDCA8;
var monPairs = [[41, 12], [43, 0], [45, 47], [12, 41], [0, 43], [47, 45], [21, 22], [30, 31], [11, 41], [43, 45]];
for (var g = 0; g < 10; g++) {
  d[GQ + g * 304 + 0x129] = 60 + ((g * 7) % 40);
  d[GQ + g * 304 + 0x25] = g % 6;
  d[GQ + g * 304 + 0x28] = monPairs[g][0];
  d[GQ + g * 304 + 0x50] = monPairs[g][1];
}

/* card + counters + records: enough to exercise every panel */
u16(0x12606, 126); utf16(0x12608, 'E2E Hunter');
u16(0x12620, 31); u16(0x12622, 52); u16(0x12624, 61); u16(0x12626, 5);
u16(0x12628, 2); u16(0x1262A, 44); u16(0x1262C, 9);
u32(0x126F4, 66); u32(0x126F8, 130);
u32(0x127F8, 401 * 3600 + 22 * 60);
for (var wu = 0; wu < 14; wu++) u16(0x12796 + 32 + wu * 2, (wu + 3) * 11);
d[0x12E3C] = 0x2F; d[0x12E3C + 1] = 0x11;
for (var ar = 0; ar < 8; ar++) u16(0x131A4 + ar * 20, 380 + ar * 9);
for (var ml = 0; ml < 83; ml++) if (ml % 2 === 0) {
  u16(0x12E5C + ml * 10, 3 + (ml % 7)); u16(0x12E5C + ml * 10 + 2, (ml % 5));
  d[0x12E5C + ml * 10 + 8] = (ml % 3);
}

/* main palico + stringers + one reserve: names so the ranch renders */
utf16(0xC4B0, 'E2E Cat');
for (var ps = 0; ps < 5; ps++) utf16(0xF338 + ps * 232, 'Stringer ' + (ps + 1));
utf16(0xF7C0, 'Reserve 1');

/* ---- the Japanese twin: the same hunter in the MH4G layout ----
   Japanese MH4U IS MH4G, whose guild card drops 0x48 bytes from its
   middle (greeting 0x36 instead of 0x7E), so the card fields from the
   greeting's end on sit 0x48 lower and the block is 81328 bytes. */
var JS = 81400 - 0x48;
var dj = new Uint8Array(JS);
dj.set(d.subarray(0, 0x126FC + 0x36));              /* everything through MH4G's greeting */
/* card fields after the greeting, shifted into place */
dj.set(d.subarray(0x1277A, 0x12946), 0x1277A - 0x48);   /* card appearance copy + weapon use */
dj.set(d.subarray(0x127F8, 0x132E4), 0x127F8 - 0x48);  /* playtime..journals..awards..records..arena, all shifted */
dj.set(d.subarray(0x131A4, 0x131A4 + 320), 0x131A4 - 0x48);    /* arena log */
/* the JPN slot's own title folder */
var SLOT_JP_TITLE = 'sdmc/Nintendo 3DS/00000000000000000000000000000000/00000000000000000000000000000000/title/00040000/0011d700';
var SLOT_JP = SLOT_JP_TITLE + '/data/00000001';

/* ---- encrypt like the game does ---- */
var mode = 1, key = 52428;                   /* realistic 16-bit values */
var enc = MH4U.encryptUser(d, mode, key);
if (enc.length !== 81408) throw new Error('bad size ' + enc.length);
var back = MH4U.decryptUser(enc);
if (!back || back.mode !== mode || back.key !== key) throw new Error('round trip failed');
var hu = MH4U.parseUser(back.data);
console.log('fixture hunter:', hu.name, 'HR' + hu.hr, '| box kinds:', hu.itemBox.length,
  '| GQs:', hu.guildQuests.length, '| weaponUse:', hu.weaponUse.length,
  '| records:', hu.monsterLog.length);

var encJ = MH4U.encryptUser(dj, mode, key);
if (encJ.length !== 81336) throw new Error('jp bad size ' + encJ.length);
var backJ = MH4U.decryptUser(encJ);
if (!backJ) throw new Error('jp round trip failed');
var hj = MH4U.parseUser(backJ.data);
if (hj.name !== hu.name || hj.hr !== hu.hr) throw new Error('jp identity mismatch: ' + hj.name + ' ' + hj.hr);
if (hj.playSeconds !== hu.playSeconds) throw new Error('jp playtime ' + hj.playSeconds + ' vs ' + hu.playSeconds);
if (hj.weaponUse.length !== hu.weaponUse.length) throw new Error('jp weaponUse ' + hj.weaponUse.length + ' vs ' + hu.weaponUse.length);
if (hj.monsterLog.length !== hu.monsterLog.length) throw new Error('jp records ' + hj.monsterLog.length + ' vs ' + hu.monsterLog.length);
console.log('fixture JPN hunter: same stats through the shifted card —', hj.name, 'HR' + hj.hr,
  '| weaponUse:', hj.weaponUse.length, '| records:', hj.monsterLog.length);

/* ---- the port's folder layout ---- */
var SLOT = 'sdmc/Nintendo 3DS/00000000000000000000000000000000/00000000000000000000000000000000/title/00040000/00126300/data/00000001';

var now = Math.floor(Date.now() / 1000);
var files = [
  { p: 'mh4u-in-use.txt', s: 46, m: now },
  { p: SLOT + '/system', s: 512, m: now - 40 },
  { p: SLOT + '/user1', s: 81408, m: now - 40 },
  { p: SLOT + '/user2', s: 0, m: 0 },
  { p: SLOT + '/user3', s: 0, m: 0 },
  { p: SLOT_JP + '/system', s: 512, m: now - 40 },
  { p: SLOT_JP + '/user1', s: 81336, m: now - 40 },
  { p: SLOT_JP + '/user2', s: 0, m: 0 },
  { p: SLOT_JP + '/user3', s: 0, m: 0 },
  { p: 'config.json', s: 90, m: now - 86400 }
];
var fx = {
  root: '/storage/emulated/0/khorne-ports/MH4U',
  files: files,
  user1: Buffer.from(enc).toString('base64'),
  user1jp: Buffer.from(encJ).toString('base64'),
  jpSlot: SLOT_JP,
  inUse: 'id=e2e\nname=MH4U\ntime=' + now + '\n',
  system: ''
};
fs.mkdirSync('/tmp/e2e', { recursive: true });
fs.writeFileSync('/tmp/e2e/fixture.json', JSON.stringify(fx));
console.log('wrote /tmp/e2e/fixture.json (' + fs.statSync('/tmp/e2e/fixture.json').size + ' bytes)');
