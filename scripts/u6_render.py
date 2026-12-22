#!/usr/bin/env python3
"""Update 6: Save Status render fixes — Apex-skipping logIndex, HR display."""
import io, sys

path = '/home/z/my-project/MonsterHunter4UDatabase/app/src/main/assets/www/js/views_saves.js'
s = io.open(path, encoding='utf-8').read()
fail = []

# 1. logIndex: the book does not give Apex variants their own pages
old = """  var LOG_INDEX = null;
  function logIndex() {
    if (LOG_INDEX) return LOG_INDEX;
    var large = (DB._vals.monsters || []).filter(function (m) { return m.id >= 24; });
    large.sort(function (a, b) { return a.id - b.id; });
    LOG_INDEX = large;
    return LOG_INDEX;
  }"""
new = """  var LOG_INDEX = null;
  function logIndex() {
    if (LOG_INDEX) return LOG_INDEX;
    var large = (DB._vals.monsters || []).filter(function (m) {
      /* the save's monster log table holds 82 slots and the book does not
         give Apex variants pages of their own — their hunts log under the
         base species — so the mapping skips them (75 book species) */
      return m.id >= 24 && m.name.indexOf('Apex ') !== 0;
    });
    large.sort(function (a, b) { return a.id - b.id; });
    LOG_INDEX = large;
    return LOG_INDEX;
  }"""
if old in s:
    s = s.replace(old, new)
else:
    fail.append('logIndex')

# 2. hunter card line: the character section's HR is the live rank; the card's own copy lags
old = """        '<div class="r-sub">HR ' + hu.hr + (hu.cardHr && hu.cardHr !== hu.hr ? ' \\u00B7 guild card ' + hu.cardHr : '') + '</div></div></div>' +"""
new = """        '<div class="r-sub">HR ' + hu.hr + (hu.cardHr && hu.cardHr !== hu.hr ? ' \\u00B7 card shows ' + hu.cardHr : '') + '</div></div></div>' +"""
if old in s:
    s = s.replace(old, new)
else:
    fail.append('hunter card HR line')

# 3. hunter list line: never lead with the card's stale copy
old = """        '<div class="r-sub">HR ' + (hu.cardHr || hu.hr) + ' \\u00B7 ' + tier.label + '</div></div>' +"""
new = """        '<div class="r-sub">HR ' + hu.hr + ' \\u00B7 ' + tier.label + '</div></div>' +"""
if old in s:
    s = s.replace(old, new)
else:
    fail.append('hunter list HR line')

if fail:
    print('FAILED to locate:', fail)
    sys.exit(1)

io.open(path, 'w', encoding='utf-8').write(s)
print('render patches applied')
