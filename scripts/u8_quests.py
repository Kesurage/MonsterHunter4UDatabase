#!/usr/bin/env python3
"""Update 8 part 1: add the two quests the diff found missing.
Both verified against kiranico's own quest pages (ids 61 and 518 there);
every reward item id resolved against our items.json by name."""
import json, io

P = '/home/z/my-project/MonsterHunter4UDatabase/app/src/main/assets/www/data/quests.json'
q = json.load(open(P, encoding='utf-8'))
have = set(x['name'] for x in q)

# --- Goldenfish Gold Mine (Caravan 4★ gathering; kiranico id 61) ---
# goal "Deliver 3 Goldenfish", sub "Deliver 3 Small Goldenfish", Primal Forest
# fee 200, reward 1500z, hrp 120, 50 min. Prereq: Fish Wish / Meownster Hunter Havoc.
# Unlocks: (caravan 5) — the page lists quest id 79. Location id: Primal Forest.
# find Primal Forest's loc id from an existing quest using it
loc_pf = None
mon = json.load(open(P.replace('quests', 'monsters'), encoding='utf-8'))
for x in q:
    if x['name'] in ('Trouble in the Wash', 'Gone Fishing', 'Fish for a Harvest', 'Forestmaw Guardian'):
        loc_pf = x['loc']; break
if loc_pf is None:
    # primal forest quests by goal text
    for x in q:
        if 'Primal Forest' in (x.get('goal') or ''): loc_pf = x['loc']; break
if loc_pf is None: loc_pf = 3   # kiranico map id 3 — our loc table uses same ids

def rew(slot, item, p, stack): return {'slot': slot, 'item': item, 'p': p, 'stack': stack}

ggm = {
    'id': max(x['id'] for x in q) + 1,
    'name': 'Goldenfish Gold Mine',
    'hub': 'Caravan', 'type': 'Normal', 'stars': 4,
    'goal': 'Deliver 3 Goldenfish', 'sub': 'Deliver 3 Small Goldenfish',
    'loc': loc_pf, 'time': 50, 'fee': 200, 'z': 1500, 'hrp': 120, 'subz': 0, 'subhrp': 0,
    'mons': [],
    'rew': [
        rew('A', 250, 100, 1),   # Blue Cutthroat
        rew('A', 238, 8, 1),     # Sleepyfish
        rew('A', 244, 7, 1),     # Bomb Arowana
        rew('A', 239, 24, 2),    # Pin Tuna
        rew('A', 248, 15, 2),    # Wanchovy
        rew('A', 242, 20, 1),    # Scatterfish
        rew('A', 243, 7, 2),     # Burst Arowana
        rew('A', 138, 26, 3),    # Worm
        rew('B', 188, 20, 1),    # Toadstool
        rew('B', 262, 25, 1),    # Flashbug
        rew('B', 228, 30, 1),    # Armor Sphere
        rew('B', 91, 15, 2),     # Bone Husk
        rew('B', 180, 24, 1),    # Hot Pepper
        rew('B', 265, 12, 1),    # Killer Beetle
        rew('S', 247, 100, 1),   # Small Goldenfish (sub)
        rew('S', 237, 5, 1),     # Sushifish
        rew('S', 236, 25, 2),   # Whetfish
        rew('S', 245, 18, 1),    # Glutton Tuna
        rew('S', 259, 20, 1),    # Snakebee Larva
        rew('S', 139, 15, 1),    # Mega Fishing Fly
        rew('S', 138, 26, 3),    # Worm
    ],
    'pre': 'Fish Wish / Meownster Hunter Havoc',
}

# --- Kirin Acquisition (Event 6★; kiranico id 518) ---
# goal "Slay a Kirin and an Oroshi Kirin", Tower Summit, fee 2600, 25500z, hrp 2400, 50 min.
loc_ts = None
for x in q:
    if x.get('name') == 'Heaven and Earth': loc_ts = x['loc']; break
if loc_ts is None: loc_ts = 15
ka = {
    'id': max(x['id'] for x in q) + 2,
    'name': 'Kirin Acquisition',
    'hub': 'Event', 'type': 'Normal', 'stars': 6,
    'goal': 'Slay a Kirin and an Oroshi Kirin', 'sub': 'None',
    'loc': loc_ts, 'time': 50, 'fee': 2600, 'z': 25500, 'hrp': 2400, 'subz': 0, 'subhrp': 0,
    'mons': [
        # Kirin id + Oroshi Kirin id from our monsters.json
    ],
    'rew': [
        rew('A', 1410, 100, 1),  # Oroshi Kirin Ticket
        rew('A', 934, 18, 1),    # Kirin Hide+
        rew('A', 938, 10, 1),    # Kirin Thundertail
        rew('A', 936, 32, 2),    # Kirin Mane
        rew('A', 933, 25, 2),    # Kirin Hide
        rew('A', 214, 5, 1),     # Novacrystal
        rew('B', 934, 23, 1),    # Kirin Hide+
        rew('B', 944, 20, 1),   # Kirin Frost Tail
        rew('B', 936, 28, 2),    # Kirin Mane
        rew('B', 1440, 1, 1),    # Silver Guild Ticket
        rew('B', 933, 15, 2),    # Kirin Hide
        rew('B', 29, 1, 1),      # Ancient Potion
    ],
    'pre': 'Event quest',
}
# resolve monster ids
mby = {m['name']: m['id'] for m in mon}
ka['mons'] = [{'id': mby['Kirin'], 'uns': 'no'}, {'id': mby['Oroshi Kirin'], 'uns': 'no'}]

for nq in (ggm, ka):
    if nq['name'] in have:
        print('already present:', nq['name']); continue
    q.append(nq); print('added:', nq['name'], 'id', nq['id'])

q.sort(key=lambda x: x['id'])
json.dump(q, open(P, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('quests:', len(q))
