#!/usr/bin/env python3
"""Update 7 part 4: rebuild the search index — every searchable thing, with
sort keys for ranking. The old index had ZERO items: the exporter kept only
type=='Item' but the real types are Ore/Tool/Fish/…, so 7,324 items (plus
combining results) were never searchable."""
import json, os, re, unicodedata

W = '/home/z/my-project/MonsterHunter4UDatabase/app/src/main/assets/www'
D = os.path.join(W, 'data')

def load(n):
    return json.load(open(os.path.join(D, n + '.json'), encoding='utf-8'))

monsters = load('monsters'); weapons = load('weapons'); armor = load('armor')
items = load('items'); decos = load('decorations'); skills = load('skills')
quests = load('quests'); locations = load('locations')

def fold(n):
    """lowercase, strip diacritics, collapse spaces — Rathalos and RATHALOS
    and räthalos all match 'rathalos'"""
    n = unicodedata.normalize('NFD', str(n))
    n = ''.join(c for c in n if unicodedata.category(c) != 'Mn')
    return re.sub(r'\s+', ' ', n).strip().lower()

search = []
for m in monsters:
    search.append({'t': 'm', 'id': m['id'], 'n': m['name'], 'f': fold(m['name']), 's': m['type']})
for w in weapons:
    search.append({'t': 'w', 'id': w['id'], 'n': w['name'], 'f': fold(w['name']), 's': w['type']})
for a in armor:
    search.append({'t': 'a', 'id': a['id'], 'n': a['name'], 'f': fold(a['name']), 's': a['slot'] + ' Armor'})
# EVERY item — all 25 real types (Ore, Tool, Flesh, Fish, Coin/Ticket, …),
# equipment excluded only where its own section covers it better
for i in items:
    if i.get('type') in ('Weapon', 'Armor', 'Decoration'):
        continue
    search.append({'t': 'i', 'id': i['id'], 'n': i['name'], 'f': fold(i['name']), 's': i.get('type') or 'Item'})
for d in decos:
    search.append({'t': 'd', 'id': d['id'], 'n': d['name'], 'f': fold(d['name']), 's': 'Decoration'})
for t in skills:
    search.append({'t': 's', 'id': t['id'], 'n': t['name'], 'f': fold(t['name']), 's': 'Skill Tree'})
for q in quests:
    if not q.get('name'): continue
    search.append({'t': 'q', 'id': q['id'], 'n': q['name'], 'f': fold(q['name']), 's': q['hub'] + ' ' + '\u2605' * (q.get('stars') or 1)})
for l in locations:
    search.append({'t': 'l', 'id': l['id'], 'n': l['name'], 'f': fold(l['name']), 's': 'Location'})

json.dump(search, open(os.path.join(D, 'search.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))

import collections
c = collections.Counter(e['t'] for e in search)
print('new index:', dict(c), '| total', len(search))
