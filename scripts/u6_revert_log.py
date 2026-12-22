#!/usr/bin/env python3
"""Revert the wrong 82-slot monster-log change: the block is 84 slots
(0x12E5C + 840 = 0x131A4, double-anchored by the arena end at 0x132E4),
holding the 83 large species (Apex included) plus one spare slot."""

def patch(path, pairs):
    s = open(path, encoding='utf-8').read()
    for old, new in pairs:
        assert old in s, (path, old[:60])
        s = s.replace(old, new)
    open(path, 'w', encoding='utf-8').write(s)
    print('patched', path)

# 1. parser: 84 slots, comment documents the arithmetic
patch('/home/z/my-project/MonsterHunter4UDatabase/app/src/main/assets/www/js/mh4u_save.js', [(
"""    /* monster log: 82 slots of 10 bytes — the arena block follows the 82nd
       slot exactly, so the table holds 82; the book does not give Apex
       variants their own pages, so entry m is the m-th large species with
       the 8 Apex entries skipped (the app maps that onto its monster ids in
       views_saves). Entry: kills u16, captures u16, largest u16, smallest
       u16, big-crown u8 (1 silver, 2 gold), small-crown u8 (1 mini); the
       slots past the 75 book species stay zero. */
    for (var m = 0; m < 82; m++) {""",
"""    /* monster log: 84 slots of 10 bytes — the arena block starts exactly
       840 bytes on (0x12E5C + 84*10 = 0x131A4, anchored again by the
       arena end 0x132E4 the wiki lists), and the game has 83 large species
       incl. the Apex variants, so the table holds all of them in the game's
       own order plus one spare. Entry: kills u16, captures u16, largest
       u16, smallest u16, big-crown u8 (1 silver, 2 gold), small-crown u8
       (1 mini). The app maps entry m onto its monster ids in views_saves. */
    for (var m = 0; m < 84; m++) {"""
)])

# 2. render: keep the full 83-species mapping, guard the spare slot
patch('/home/z/my-project/MonsterHunter4UDatabase/app/src/main/assets/www/js/views_saves.js', [(
"""    var large = (DB._vals.monsters || []).filter(function (m) {
      /* the save's monster log table holds 82 slots and the book does not
         give Apex variants pages of their own — their hunts log under the
         base species — so the mapping skips them (75 book species) */
      return m.id >= 24 && m.name.indexOf('Apex ') !== 0;
    });""",
"""    var large = (DB._vals.monsters || []).filter(function (m) { return m.id >= 24; });"""
)])
print('done')
