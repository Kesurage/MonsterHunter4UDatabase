#!/usr/bin/env python3
"""Extend the e2e fixture builder: emit BOTH game layouts — the
international MH4U save (81408-byte user1, card at the wiki offsets) and a
Japanese MH4G save (81336-byte user1, card fields 0x48 lower from the
greeting on). The browser harness picks with ?layout=port|jp."""
import io, re, sys

path = 'scripts/build_e2e_fixture.js'
s = io.open(path, encoding='utf-8').read()
fail = []

# 1. the fixture builder keeps its MH4U block, then derives the JP twin
old = """/* ---- encrypt like the game does ---- */
var mode = 1, key = 52428;                   /* realistic 16-bit values */
var enc = MH4U.encryptUser(d, mode, key);
if (enc.length !== 81408) throw new Error('bad size ' + enc.length);
var back = MH4U.decryptUser(enc);
if (!back || back.mode !== mode || back.key !== key) throw new Error('round trip failed');
var hu = MH4U.parseUser(back.data);
console.log('fixture hunter:', hu.name, 'HR' + hu.hr, '| box kinds:', hu.itemBox.length,
  '| GQs:', hu.guildQuests.length, '| weaponUse:', hu.weaponUse.length,
  '| records:', hu.monsterLog.length);"""
new = """/* ---- the Japanese twin: the same hunter in the MH4G layout ----
   Japanese MH4U IS MH4G, whose guild card drops 0x48 bytes from its
   middle (greeting 0x36 instead of 0x7E), so the card fields from the
   greeting's end on sit 0x48 lower and the block is 81328 bytes. */
var JS = 81400 - 0x48;
var dj = new Uint8Array(JS);
dj.set(d.subarray(0, 0x126FC + 0x36));              /* everything through MH4G's greeting */
/* card fields after the greeting, shifted into place */
dj.set(d.subarray(0x1277A, 0x12946), 0x1277A - 0x48);   /* card appearance copy + weapon use */
dj.set(d.subarray(0x127F8, 0x12E3C + 0x120), 0x127F8 - 0x48);  /* playtime..records end */
dj.set(d.subarray(0x131A4, 0x131A4 + 320), 0x131A4 - 0x48);    /* arena log */
/* the JPN slot's own title folder */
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
  '| weaponUse:', hj.weaponUse.length, '| records:', hj.monsterLog.length);"""
if old in s:
    s = s.replace(old, new)
else:
    fail.append('encrypt section')

# 2. the slot path: define both titles, files for both
old = """/* ---- the port's folder layout ---- */
var SLOT = 'sdmc/Nintendo 3DS/00000000000000000000000000000000/00000000000000000000000000000000/title/00040000/00126300/data/00000001';"""
new = """/* ---- the port's folder layout ---- */
var SLOT = 'sdmc/Nintendo 3DS/00000000000000000000000000000000/00000000000000000000000000000000/title/00040000/00126300/data/00000001';
var SLOT_JP_TITLE = 'sdmc/Nintendo 3DS/00000000000000000000000000000000/00000000000000000000000000000000/title/00040000/0011d700';"""
if old in s:
    s = s.replace(old, new)
else:
    fail.append('slot path')

old = """var files = [
  { p: 'mh4u-in-use.txt', s: 46, m: now },
  { p: SLOT + '/system', s: 512, m: now - 40 },
  { p: SLOT + '/user1', s: 81408, m: now - 40 },
  { p: SLOT + '/user2', s: 0, m: 0 },
  { p: SLOT + '/user3', s: 0, m: 0 },
  { p: 'config.json', s: 90, m: now - 86400 }
];"""
new = """var files = [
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
];"""
if old in s:
    s = s.replace(old, new)
else:
    fail.append('files list')

# 3. fixture JSON: include the JP payload + a jpRoot marker
old = """var fx = {
  root: '/storage/emulated/0/khorne-ports/MH4U',
  files: files,
  user1: Buffer.from(enc).toString('base64'),
  inUse: 'id=e2e\\nname=MH4U\\ntime=' + now + '\\n',
  system: ''
};"""
new = """var fx = {
  root: '/storage/emulated/0/khorne-ports/MH4U',
  files: files,
  user1: Buffer.from(enc).toString('base64'),
  user1jp: Buffer.from(encJ).toString('base64'),
  jpSlot: SLOT_JP,
  inUse: 'id=e2e\\nname=MH4U\\ntime=' + now + '\\n',
  system: ''
};"""
if old in s:
    s = s.replace(old, new)
else:
    fail.append('fixture json')

if fail:
    print('FAILED to locate:', fail)
    sys.exit(1)

io.open(path, 'w', encoding='utf-8').write(s)
print('fixture builder extended for both layouts')
