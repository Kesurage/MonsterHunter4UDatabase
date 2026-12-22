#!/usr/bin/env python3
"""Update 7 part 2: remove the Save Status feature entirely.
Web: route, home tile, script includes, the three save JS files.
Native: the SaveBridge JS interface and its SAF plumbing.
Tests: gate/fuzz sections that exercised the save parser."""
import io, os, re, sys

WWW = '/home/z/my-project/MonsterHunter4UDatabase/app/src/main/assets/www'
fail = []

def patch(path, pairs):
    s = io.open(path, encoding='utf-8').read()
    for old, new in pairs:
        if old in s:
            s = s.replace(old, new)
        else:
            fail.append(os.path.basename(path) + ': ' + old[:50])
    io.open(path, 'w', encoding='utf-8').write(s)

# ---------- web layer ----------
patch(os.path.join(WWW, 'index.html'), [
    ('<script src="js/bf_tables.js"></script>\n', ''),
    ('<script src="js/mh4u_save.js"></script>\n', ''),
    ('<script src="js/views_saves.js"></script>\n', ''),
])

patch(os.path.join(WWW, 'js', 'app.js'), [
    ("""  [/^#\\/saves$/, function (v) { Views.saves(v); }, 'SAVE STATUS', true],\n""", ''),
    ("""saves: 'home', """, ''),
])

# home tile + any Views.saves references in core
patch(os.path.join(WWW, 'js', 'views_core.js'), [
    ("""    ['saves', 'Save Status', 'Track your real save: progress, box and records', 'book', 'icons_items/Book-White.png']\n""", ''),
])

# palico page pointed users at Save Status
patch(os.path.join(WWW, 'js', 'views_palico.js'), [
    ("""  '<div class="hint">The Save Status reads your actual save and lists every palico you own \\u2014 main, stringers and reserves \\u2014 with fortes, enthusiasm, experience and current status. Open it from the Home menu: <span class="inline-link" data-goto="#/saves">Save Status</span>.</div></div>';""",
     """  '<div class="hint">The game\'s ranch holds one main palico, five first stringers and up to fifty reserves; this page is the forte reference for all of them.</div></div>';"""),
])

# delete the three save-only files
for f in ['views_saves.js', 'mh4u_save.js', 'bf_tables.js']:
    p = os.path.join(WWW, 'js', f)
    if os.path.exists(p): os.remove(p)
    else: fail.append('missing ' + f)

if fail:
    print('FAILED to locate:', fail); sys.exit(1)
print('web layer: Save Status removed (route, tile, 3 scripts deleted)')
