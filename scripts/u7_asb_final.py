#!/usr/bin/env python3
"""Update 7 part 1: Armor Builder truth — hunter gender field, wider pools;
weapons final flag recomputed from actual forge-tree leaves."""
import io, sys

# ---------- 1. ASB: gender + pool width ----------
p = '/home/z/my-project/MonsterHunter4UDatabase/app/src/main/assets/www/js/views_asb.js'
s = io.open(p, encoding='utf-8').read()
fail = []

# 1a. state default: add gender
old = """    var st = MH.state.asbSearch || (MH.state.asbSearch = {
      s1: '', s2: '', ht: 'Both', gate: 'any', wslots: 0, legal: true,
      talSkill: '', talPts: 0, talSlots: 0
    });"""
new = """    var st = MH.state.asbSearch || (MH.state.asbSearch = {
      s1: '', s2: '', ht: 'Both', gate: 'any', wslots: 0, legal: true,
      gender: 'Both', talSkill: '', talPts: 0, talSlots: 0
    });"""
if old in s: s = s.replace(old, new)
else: fail.append('asb state')

# 1b. form: gender row after hunter type
old = """    h += '<div class="kv" style="margin-bottom:6px"><div class="k">Progress</div></div><div class="chip-row" id="as-gate">' +"""
new = """    h += '<div class="kv" style="margin-bottom:6px"><div class="k">Hunter gender</div></div><div class="chip-row" id="as-gen">' +
      '<span class="chip small' + (st.gender === 'Both' ? ' active' : '') + '" data-v="Both">UNISEX ONLY</span>' +
      '<span class="chip small' + (st.gender === 'Male' ? ' active' : '') + '" data-v="Male">MALE HUNTER</span>' +
      '<span class="chip small' + (st.gender === 'Female' ? ' active' : '') + '" data-v="Female">FEMALE HUNTER</span></div>' +
      '<div class="hint" style="margin-top:5px">The game makes gendered armor for both sides — a male hunter can never wear Female-only pieces and vice versa. Pick your hunter\'s gender so those sets are included.</div>' +
    '</div><div class="card"><div class="card-title">' + icon('shield') + 'Search Scope</div>' +
      '<div class="kv" style="margin-bottom:6px"><div class="k">Progress</div></div><div class="chip-row" id="as-gate">' +"""
if old in s: s = s.replace(old, new)
else: fail.append('asb gender row')

# 1c. chipRow binding for gender
old = """    chipRow('as-ht', 'ht');"""
new = """    chipRow('as-ht', 'ht');
    chipRow('as-gen', 'gender');"""
if old in s: s = s.replace(old, new)
else: fail.append('asb gender bind')

# 1d. candidate pool: gender-aware instead of unisex-only
old = """    if (a.ht !== 'Both' && a.ht !== null && st.ht !== 'Both' && a.ht !== st.ht) continue;
    if (a.rar < gateMin || a.rar > gateMax) continue;
    if (a.gender && a.gender !== 'Both') continue;   /* keep unisex only */"""
new = """    if (a.ht !== 'Both' && a.ht !== null && st.ht !== 'Both' && a.ht !== st.ht) continue;
    if (a.rar < gateMin || a.rar > gateMax) continue;
    /* gender: the hunter's own gender wears unisex + that side's gear */
    if (a.gender && a.gender !== 'Both' && a.gender !== st.gender) continue;"""
if old in s: s = s.replace(old, new)
else: fail.append('asb pool gender')

# 1e. wider pools: 14 -> 30 skill candidates, slot-fillers 4 -> 8
old = """    return out.slice(0, 14);
  }
  function bySlots(list) {
    var out = list.slice(0).sort(function (x, y) { return (y.slots || 0) - (x.slots || 0) || y.def - x.def; });
    return out.slice(0, 4);"""
new = """    return out.slice(0, 30);
  }
  function bySlots(list) {
    var out = list.slice(0).sort(function (x, y) { return (y.slots || 0) - (x.slots || 0) || y.def - x.def; });
    return out.slice(0, 8);"""
if old in s: s = s.replace(old, new)
else: fail.append('asb pool width')

if fail:
    print('ASB FAILED to locate:', fail); sys.exit(1)
io.open(p, 'w', encoding='utf-8').write(s)
print('ASB patched: gender field + pools 30/8')

# ---------- 2. weapons.json: recompute `final` from real forge-tree leaves ----------
import json, collections
wp = '/home/z/my-project/MonsterHunter4UDatabase/app/src/main/assets/www/data/weapons.json'
w = json.load(open(wp, encoding='utf-8'))
kids = collections.defaultdict(list)
for x in w:
    if x.get('parent'):
        kids[x['parent']].append(x['id'])
# a weapon is a final form when nothing forges from it
for x in w:
    x['final'] = 1 if not kids.get(x['id']) else 0
# also give every weapon an eol-aware 'leaf' name… no, keep schema; final is it
json.dump(w, open(wp, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
n = sum(1 for x in w if x['final'])
print('final flags recomputed:', n, 'of', len(w), 'weapons are true end-of-line forms')
