#!/usr/bin/env python3
"""Export the MH4U SQLite database into JSON bundles for the web UI. (v2)

Usage: python3 export_data.py <db_path> <output_dir>

v2 changes: monster taxonomy (type/family/subspecies) for the monster
compendium, kinsect bundle built from the nectar items, spoiler flags removed.
"""
import json
import os
import re
import sqlite3
import sys

DB = sys.argv[1] if len(sys.argv) > 1 else '/tmp/dbcheck/mh4u.db'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'out'

con = sqlite3.connect(DB)
con.row_factory = sqlite3.Row


def rows(sql, args=()):
    return [dict(r) for r in con.execute(sql, args)]


def clean(v):
    if v == '' or v is None:
        return None
    return v


def sharpness(s):
    if not s:
        return None
    out = []
    for row in s.split(' '):
        out.append([int(x) for x in row.split('.')])
    return out


# ---------------------------------------------------------------------------
# Monster taxonomy: id -> (classification, family, subspecies)
# Classification uses the in-game Monster List categories.
TAXO = {
    1: ('Lynian', 'Felyne', 0), 2: ('Lynian', 'Felyne', 0),
    3: ('Neopteron', 'Altaroth', 0), 4: ('Neopteron', 'Konchu', 0),
    5: ('Neopteron', 'Bnahabra', 0), 6: ('Piscine Wyvern', 'Delex', 0),
    7: ('Piscine Wyvern', 'Cephadrome', 0),
    8: ('Herbivore', 'Kelbi', 0), 9: ('Herbivore', 'Aptonoth', 0),
    10: ('Herbivore', 'Rhenoplos', 0), 11: ('Herbivore', 'Slagtoth', 0),
    12: ('Herbivore', 'Popo', 0), 13: ('Herbivore', 'Apceros', 0),
    14: ('Herbivore', 'Gargwa', 0),
    15: ('Bird Wyvern', 'Jaggi', 0), 16: ('Bird Wyvern', 'Jaggi', 0),
    17: ('Bird Wyvern', 'Velociprey', 0), 18: ('Bird Wyvern', 'Genprey', 0),
    19: ('Bird Wyvern', 'Ioprey', 0),
    20: ('Carapaceon', 'Hermitaur', 0), 21: ('Fanged Beast', 'Conga', 0),
    22: ('Amphibian', 'Zamtrios', 0), 23: ('Snake Wyvern', 'Remobra', 0),
    24: ('Neopteron', 'Seltas', 0), 25: ('Neopteron', 'Seltas', 1),
    26: ('Neopteron', 'Seltas Queen', 0), 27: ('Neopteron', 'Seltas Queen', 1),
    28: ('Temnoceran', 'Nerscylla', 0), 29: ('Temnoceran', 'Nerscylla', 1),
    30: ('Piscine Wyvern', 'Cephadrome', 1),
    31: ('Bird Wyvern', 'Jaggi', 0), 32: ('Bird Wyvern', 'Velociprey', 1),
    33: ('Bird Wyvern', 'Genprey', 1), 34: ('Bird Wyvern', 'Ioprey', 1),
    35: ('Bird Wyvern', 'Yian Kut-Ku', 0), 36: ('Bird Wyvern', 'Yian Kut-Ku', 1),
    37: ('Bird Wyvern', 'Gypceros', 0), 38: ('Bird Wyvern', 'Gypceros', 1),
    39: ('Bird Wyvern', 'Yian Garuga', 0),
    40: ('Carapaceon', 'Hermitaur', 1), 41: ('Carapaceon', 'Hermitaur', 1),
    42: ('Fanged Beast', 'Kecha Wacha', 0), 43: ('Fanged Beast', 'Kecha Wacha', 1),
    44: ('Fanged Beast', 'Lagombi', 0), 45: ('Fanged Beast', 'Conga', 1),
    46: ('Fanged Beast', 'Conga', 1), 47: ('Fanged Beast', 'Rajang', 0),
    48: ('Fanged Beast', 'Rajang', 1), 49: ('Fanged Beast', 'Rajang', 1),
    50: ('Amphibian', 'Tetsucabra', 0), 51: ('Amphibian', 'Tetsucabra', 1),
    52: ('Amphibian', 'Zamtrios', 0), 53: ('Amphibian', 'Zamtrios', 1),
    54: ('Snake Wyvern', 'Najarala', 0), 55: ('Snake Wyvern', 'Najarala', 1),
    56: ('Snake Wyvern', 'Najarala', 1),
    57: ('Brute Wyvern', 'Brachydios', 0), 58: ('Brute Wyvern', 'Brachydios', 1),
    59: ('Brute Wyvern', 'Deviljho', 0), 60: ('Brute Wyvern', 'Deviljho', 1),
    61: ('Brute Wyvern', 'Deviljho', 1),
    62: ('Flying Wyvern', 'Khezu', 0), 63: ('Flying Wyvern', 'Khezu', 1),
    64: ('Flying Wyvern', 'Basarios', 0), 65: ('Flying Wyvern', 'Basarios', 1),
    66: ('Flying Wyvern', 'Gravios', 0), 67: ('Flying Wyvern', 'Gravios', 1),
    68: ('Flying Wyvern', 'Gravios', 1),
    69: ('Flying Wyvern', 'Rathian', 0), 70: ('Flying Wyvern', 'Rathian', 1),
    71: ('Flying Wyvern', 'Rathian', 1),
    72: ('Flying Wyvern', 'Rathalos', 0), 73: ('Flying Wyvern', 'Rathalos', 1),
    74: ('Flying Wyvern', 'Rathalos', 1),
    75: ('Flying Wyvern', 'Tigrex', 0), 76: ('Flying Wyvern', 'Tigrex', 1),
    77: ('Flying Wyvern', 'Tigrex', 1), 78: ('Flying Wyvern', 'Tigrex', 1),
    79: ('Flying Wyvern', 'Diablos', 0), 80: ('Flying Wyvern', 'Diablos', 1),
    81: ('Flying Wyvern', 'Diablos', 1),
    82: ('Flying Wyvern', 'Monoblos', 0), 83: ('Flying Wyvern', 'Monoblos', 1),
    84: ('Flying Wyvern', 'Seregios', 0), 85: ('Flying Wyvern', 'Seregios', 1),
    86: ('\uff1f\uff1f\uff1f', 'Magala', 0), 87: ('\uff1f\uff1f\uff1f', 'Magala', 1),
    88: ('Flying Wyvern', 'Akantor', 0), 89: ('Flying Wyvern', 'Ukanlos', 0),
    90: ('Fanged Wyvern', 'Zinogre', 0), 91: ('Fanged Wyvern', 'Zinogre', 1),
    92: ('Fanged Wyvern', 'Zinogre', 1),
    93: ('Elder Dragon', 'Kirin', 0), 94: ('Elder Dragon', 'Kirin', 1),
    95: ('Elder Dragon', 'Magala', 1), 96: ('Elder Dragon', "Dah'ren Mohran", 0),
    97: ('Elder Dragon', 'Kushala Daora', 0), 98: ('Elder Dragon', 'Kushala Daora', 1),
    99: ('Elder Dragon', 'Teostra', 0), 100: ('Elder Dragon', 'Chameleos', 0),
    101: ('Elder Dragon', 'Dalamadur', 0), 102: ('Elder Dragon', 'Dalamadur', 1),
    103: ('Elder Dragon', 'Gogmazios', 0), 104: ('Elder Dragon', 'Fatalis', 0),
    105: ('Elder Dragon', 'Fatalis', 1), 106: ('Elder Dragon', 'Fatalis', 1),
}

WEAPON_SLUG = {
    'Great Sword': 'great_sword', 'Long Sword': 'long_sword',
    'Sword and Shield': 'sword_and_shield', 'Dual Blades': 'dual_blades',
    'Hammer': 'hammer', 'Hunting Horn': 'hunting_horn', 'Lance': 'lance',
    'Gunlance': 'gunlance', 'Switch Axe': 'switch_axe',
    'Charge Blade': 'charge_blade', 'Insect Glaive': 'insect_glaive',
    'Light Bowgun': 'light_bowgun', 'Heavy Bowgun': 'heavy_bowgun', 'Bow': 'bow',
}

# ---------------------------------------------------------------------------
# Monsters
monsters = []
for m in rows("SELECT * FROM monsters"):
    mid = m['_id']
    typ, fam, sub = TAXO.get(mid, ('Unknown', m['name'], 0))
    dmg = rows("SELECT * FROM monster_damage WHERE monster_id=?", (mid,))
    weak = rows("SELECT * FROM monster_weakness WHERE monster_id=?", (mid,))
    stat = rows("SELECT * FROM monster_status WHERE monster_id=?", (mid,))
    hab = rows("SELECT * FROM monster_habitat WHERE monster_id=?", (mid,))
    rew = rows("SELECT * FROM hunting_rewards WHERE monster_id=?", (mid,))
    ail = [r['ailment'] for r in rows(
        "SELECT ailment FROM monster_ailment WHERE monster_id=?", (mid,))]
    quests = [r['quest_id'] for r in rows(
        "SELECT quest_id FROM monster_to_quest WHERE monster_id=?", (mid,))]
    monsters.append({
        'id': mid,
        'name': m['name'],
        'cls': m['class'],
        'type': typ,
        'fam': fam,
        'sub': sub,
        'trait': clean(m['trait']),
        'sign': clean(m['signature_move']),
        'icon': clean(m['icon_name']),
        'ail': ail,
        'dmg': [{
            'part': d['body_part'], 'cut': d['cut'], 'imp': d['impact'],
            'shot': d['shot'], 'fire': d['fire'], 'water': d['water'],
            'ice': d['ice'], 'thu': d['thunder'], 'dra': d['dragon'], 'ko': d['ko'],
        } for d in dmg],
        'wk': [{
            'state': w['state'], 'fire': w['fire'], 'water': w['water'],
            'thu': w['thunder'], 'ice': w['ice'], 'dra': w['dragon'],
            'poi': w['poison'], 'par': w['paralysis'], 'sle': w['sleep'],
            'pit': w['pitfall_trap'], 'shk': w['shock_trap'],
            'fla': w['flash_bomb'], 'son': w['sonic_bomb'],
            'dun': w['dung_bomb'], 'mea': w['meat'],
        } for w in weak],
        'st': [{
            'status': s['status'], 'init': s['initial'], 'inc': s['increase'],
            'max': s['max'], 'dur': s['duration'], 'dmg': s['damage'],
        } for s in stat],
        'hab': [{
            'lid': h['location_id'], 'start': h['start_area'],
            'move': clean(h['move_area']), 'rest': h['rest_area'],
        } for h in hab],
        'rew': [{
            'rank': r['rank'], 'cond': r['condition'], 'stack': r['stack_size'],
            'perc': r['percentage'], 'item': r['item_id'],
        } for r in rew],
        'quests': quests,
    })

# ---------------------------------------------------------------------------
# Weapons
weapons = []
for w in rows("SELECT w.*, i.name AS iname, i.rarity AS rar FROM weapons w "
              "JOIN items i ON i._id = w._id ORDER BY w.wtype, i.name"):
    wid = w['_id']
    comps = rows("SELECT * FROM components WHERE created_item_id=?", (wid,))
    create = [{'item': c['component_item_id'], 'qty': c['quantity']}
              for c in comps if c['type'].startswith('Create')]
    upgrade = [{'item': c['component_item_id'], 'qty': c['quantity']}
               for c in comps if c['type'] == 'Improve']
    ammo = None
    if w['ammo']:
        ammo = []
        for seg in [s for s in w['ammo'].split('|') if s]:
            parts = seg.split(' ')
            ammo.append({'a': parts[0], 'n': parts[1].replace('*', ''), 'rf': '*' in parts[1]})
    weapons.append({
        'id': wid, 'name': w['iname'], 'type': w['wtype'], 'rar': w['rar'],
        'atk': w['attack'], 'aff': clean(w['affinity']), 'def': clean(w['defense']),
        'slots': w['num_slots'], 'parent': w['parent_id'] or 0,
        'depth': w['tree_depth'], 'final': w['final'],
        'cost': clean(w['creation_cost']), 'ucost': clean(w['upgrade_cost']),
        'el': (w['element'] or None), 'elatk': clean(w['element_attack']),
        'el2': (w['element_2'] or None), 'el2atk': clean(w['element_2_attack']),
        'awk': (w['awaken'] or None), 'awkatk': clean(w['awaken_attack']),
        'sharp': sharpness(w['sharpness']),
        'notes': clean(w['horn_notes']), 'shell': clean(w['shelling_type']),
        'phial': clean(w['phial']),
        'charges': w['charges'].split('|') if w['charges'] else None,
        'coat': [c for c in w['coatings'].split('|')] if w['coatings'] else None,
        'recoil': clean(w['recoil']), 'reload': clean(w['reload_speed']),
        'rf': clean(w['rapid_fire']), 'dev': clean(w['deviation']),
        'ammo': ammo, 'sammo': clean(w['special_ammo']),
        'craft': create, 'up': upgrade,
    })

# ---------------------------------------------------------------------------
# Armor & decorations
armor = []
for a in rows("SELECT a.*, i.name AS iname, i.rarity AS rar FROM armor a "
              "JOIN items i ON i._id = a._id ORDER BY i.name"):
    skills = rows("SELECT st.name AS tree, its.point_value AS pts FROM item_to_skill_tree its "
                  "JOIN skill_trees st ON st._id = its.skill_tree_id WHERE its.item_id = ?", (a['_id'],))
    armor.append({
        'id': a['_id'], 'name': a['iname'], 'slot': a['slot'], 'rar': a['rar'],
        'ht': clean(a['hunter_type']), 'gender': clean(a['gender']),
        'def': a['defense'], 'mdef': a['max_defense'],
        'fire': a['fire_res'], 'thu': a['thunder_res'], 'dra': a['dragon_res'],
        'water': a['water_res'], 'ice': a['ice_res'],
        'slots': a['num_slots'],
        'skills': [{'tree': s['tree'], 'pts': s['pts']} for s in skills],
    })

decos = []
for d in rows("SELECT d.*, i.name AS iname, i.rarity AS rar FROM decorations d "
             "JOIN items i ON i._id = d._id ORDER BY i.name"):
    skills = rows("SELECT st.name AS tree, its.point_value AS pts FROM item_to_skill_tree its "
                  "JOIN skill_trees st ON st._id = its.skill_tree_id WHERE its.item_id = ?", (d['_id'],))
    decos.append({
        'id': d['_id'], 'name': d['iname'], 'rar': d['rar'],
        'slots': d['num_slots'],
        'skills': [{'tree': s['tree'], 'pts': s['pts']} for s in skills],
    })

# ---------------------------------------------------------------------------
# Items (materials & consumables; equipment lives in its own bundles)
items = []
for i in rows("SELECT * FROM items ORDER BY name"):
    items.append({
        'id': i['_id'], 'name': i['name'], 'type': i['type'], 'sub': clean(i['sub_type']),
        'rar': i['rarity'], 'carry': clean(i['carry_capacity']),
        'buy': clean(i['buy']), 'sell': clean(i['sell']),
        'desc': clean(i['description']), 'icon': clean(i['icon_name']),
    })

# ---------------------------------------------------------------------------
# Kinsect bundle: every nectar, parsed into stat / element / tier
# Nectar names encode the feed effect, e.g. "Power Nectar: Fire+",
# "Spd+ Nectar: Thunder", "Stam++ Nectar: Dragon".
nectars = []
for i in items:
    if 'Nectar' not in i['name']:
        continue
    nm = i['name']
    stat = None
    if nm.startswith('Power'):
        stat = 'power'
    elif re.match(r'Sta?m', nm):
        stat = 'stamina'
    elif re.match(r'Sp[de]', nm):
        stat = 'speed'
    elem = None
    for e in ['Fire', 'Water', 'Thunder', 'Ice', 'Dragon']:
        if e in nm:
            elem = e.lower()
            break
    tier = 2 if '++' in nm else (1 if '+' in nm else 0)
    nectars.append({
        'id': i['id'], 'name': nm, 'rar': i['rar'],
        'stat': stat, 'elem': elem, 'tier': tier,
        'pts': ([1, 2, 3][tier] if stat else 0),
    })

kinsect = {'nectars': nectars}

components = [{'c': c['created_item_id'], 'i': c['component_item_id'],
               'q': c['quantity'], 't': c['type']} for c in rows("SELECT * FROM components")]

combining = [{'out': c['created_item_id'], 'a': c['item_1_id'], 'b': c['item_2_id'],
              'mn': c['amount_made_min'], 'mx': c['amount_made_max'], 'p': c['percentage']}
             for c in rows("SELECT * FROM combining")]

# ---------------------------------------------------------------------------
# Skill trees
skills = []
for t in rows("SELECT * FROM skill_trees ORDER BY name"):
    sk = rows("SELECT * FROM skills WHERE skill_tree_id=? ORDER BY required_skill_tree_points", (t['_id'],))
    skills.append({
        'id': t['_id'], 'name': t['name'],
        'sk': [{'pts': s['required_skill_tree_points'], 'name': s['name'],
                'desc': clean(s['description'])} for s in sk],
    })

# ---------------------------------------------------------------------------
# Quests
quests = []
for q in rows("SELECT * FROM quests ORDER BY _id"):
    qid = q['_id']
    ms = rows("SELECT monster_id, unstable FROM monster_to_quest WHERE quest_id=?", (qid,))
    rw = rows("SELECT * FROM quest_rewards WHERE quest_id=?", (qid,))
    pre = [r['prereq_id'] for r in rows("SELECT prereq_id FROM quest_prereqs WHERE quest_id=?", (qid,))]
    quests.append({
        'id': qid, 'name': q['name'], 'hub': q['hub'], 'type': q['type'],
        'stars': q['stars'], 'goal': clean(q['goal']),
        'sub': clean(q['sub_goal']), 'loc': clean(q['location_id']),
        'time': q['time_limit'], 'fee': q['fee'], 'z': q['reward'], 'hrp': q['hrp'],
        'subz': clean(q['sub_reward']), 'subhrp': clean(q['sub_hrp']),
        'mons': [{'id': m['monster_id'], 'uns': clean(m['unstable'])} for m in ms],
        'rew': [{'slot': r['reward_slot'], 'item': r['item_id'],
                 'p': r['percentage'], 'stack': r['stack_size']} for r in rw],
        'pre': pre,
    })

arena = []
for a in rows("SELECT * FROM arena_quests"):
    rw = rows("SELECT * FROM arena_rewards WHERE arena_id=?", (a['_id'],))
    loc = con.execute("SELECT name FROM locations WHERE _id=?", (a['location_id'],)).fetchone()
    arena.append({
        'id': a['_id'], 'name': a['name'], 'goal': clean(a['goal']),
        'loc': loc['name'] if loc else None, 'z': a['reward'],
        'ppl': a['num_participants'],
        't': {'s': a['time_s'], 'a': a['time_a'], 'b': a['time_b']},
        'rew': [{'item': r['item_id'], 'p': r['percentage'], 'stack': r['stack_size']} for r in rw],
    })

# ---------------------------------------------------------------------------
# Locations
locations = []
for l in rows("SELECT * FROM locations"):
    lid = l['_id']
    gath = rows("SELECT * FROM gathering WHERE location_id=?", (lid,))
    hab = rows("SELECT * FROM monster_habitat WHERE monster_id IN "
               "(SELECT _id FROM monsters) AND location_id=?", (lid,))
    locations.append({
        'id': lid, 'name': l['name'], 'map': clean(l['map']),
        'gath': [{'area': g['area'], 'site': g['site'], 'rank': g['rank'],
                  'qty': g['quantity'], 'p': g['percentage'], 'item': g['item_id']}
                 for g in gath],
        'hab': [{'m': h['monster_id'], 'start': h['start_area'],
                 'move': clean(h['move_area']), 'rest': h['rest_area']} for h in hab],
    })

wyporium = [{'in': w['item_in_id'], 'out': w['item_out_id'], 'q': w['unlock_quest_id']}
            for w in rows("SELECT * FROM wyporium")]
veggie = [{'loc': v['location_id'], 'offer': v['offer_item_id'],
           'get': v['receive_item_id'], 'qty': v['quantity']}
          for v in rows("SELECT * FROM veggie_elder")]

# ---------------------------------------------------------------------------
# Kitchen / food
felyne = {f['_id']: f['skill_name'] for f in rows("SELECT * FROM felyne_skills")}
food = {
    'ingredients': [{'cat': i['ingredient'], 'name': i['name'], 'lvl': i['level'],
                      'quest': i['quest_id'] or 0} for i in rows("SELECT * FROM ingredients")],
    'combos': [{'a': f['ingredient1'], 'b': f['ingredient2'], 'cooked': f['cooked'],
                'bonus': clean(f['bonus']),
                'skills': [felyne[f['skill1_id']], felyne[f['skill2_id']]]
                + ([felyne[f['skill3_id']]] if f['skill3_id'] else [])}
               for f in rows("SELECT * FROM food_combos")],
}
horns = [{'notes': h['notes'], 'song': h['song'], 'e1': h['effect1'],
          'e2': clean(h['effect2']), 'dur': h['duration'], 'ext': h['extension']}
         for h in rows("SELECT * FROM horn_melodies")]

# ---------------------------------------------------------------------------
# Compact search index (type, model id, name, subtitle)
search = []
for m in monsters:
    search.append({'t': 'm', 'id': m['id'], 'n': m['name'], 's': m['type']})
for w in weapons:
    search.append({'t': 'w', 'id': w['id'], 'n': w['name'], 's': w['type']})
for a in armor:
    search.append({'t': 'a', 'id': a['id'], 'n': a['name'], 's': a['slot'] + ' Armor'})
for i in items:
    if i['type'] in ('Item',):
        search.append({'t': 'i', 'id': i['id'], 'n': i['name'],
                       's': i['sub'] or 'Item'})
for d in decos:
    search.append({'t': 'd', 'id': d['id'], 'n': d['name'], 's': 'Decoration'})
for t in skills:
    search.append({'t': 's', 'id': t['id'], 'n': t['name'], 's': 'Skill Tree'})
for q in quests:
    search.append({'t': 'q', 'id': q['id'], 'n': q['name'],
                   's': q['hub'] + ' ' + u'\u2605' * (q['stars'] or 1)})
for l in locations:
    search.append({'t': 'l', 'id': l['id'], 'n': l['name'], 's': 'Location'})

# ---------------------------------------------------------------------------
out = {
    'monsters.json': monsters,
    'weapons.json': weapons,
    'armor.json': armor,
    'decorations.json': decos,
    'items.json': items,
    'components.json': components,
    'combining.json': combining,
    'skills.json': skills,
    'quests.json': quests,
    'arena.json': arena,
    'locations.json': locations,
    'wyporium.json': wyporium,
    'veggie.json': veggie,
    'food.json': food,
    'horns.json': horns,
    'kinsect.json': kinsect,
    'search.json': search,
}

os.makedirs(OUT, exist_ok=True)
total = 0
for name, data in out.items():
    p = os.path.join(OUT, name)
    with open(p, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    sz = os.path.getsize(p)
    total += sz
    print('%-20s %6d rows  %7.1f KB' % (name, len(data), sz / 1024.0))
print('TOTAL: %.1f KB' % (total / 1024.0))

# sanity: every monster has taxonomy
missing = [m['id'] for m in monsters if m['type'] == 'Unknown']
print('taxonomy missing:', missing if missing else 'none')
