#!/usr/bin/env python3
"""Wire the shared Filters component into the weapons list mode."""
import io, sys

path = '/home/z/my-project/MonsterHunter4UDatabase/app/src/main/assets/www/js/views_gear.js'
s = io.open(path, encoding='utf-8').read()
fail = []

# 1. the list-wrap HTML: the hand-rolled chip rows become Filters.bar
old = """      '<div id="w-list-wrap" class="hidden">' +
      '<div class="card"><div class="card-title">' + icon('bag') + esc(cls) + ' — Every Weapon</div>' +
      '<div class="chip-row" id="w-el"><span class="chip small active" data-e="all">ALL ELEMENTS</span>' +
      ['Fire', 'Water', 'Thunder', 'Ice', 'Dragon', 'Poison', 'Sleep', 'Paralysis', 'Blastblight', 'None'].map(function (e) {
        return '<span class="chip small" data-e="' + e + '">' + (e === 'Blastblight' ? 'BLAST' : e === 'None' ? 'NO ELEMENT' : e.toUpperCase()) + '</span>';
      }).join('') + '</div>' +
      '<div class="chip-row" id="w-rank"><span class="chip small active" data-r="all">ALL RANKS</span>' +
      '<span class="chip small" data-r="lr">LOW RANK</span><span class="chip small" data-r="hr">HIGH RANK</span><span class="chip small" data-r="g">G-RANK</span></div>' +
      '<div class="chip-row" id="w-x"><span class="chip small active" data-x="all">ALL FORMS</span>' +
      '<span class="chip small" data-x="final">FINAL FORMS ONLY</span>' +
      '<span class="chip small" data-x="s1">1+ SLOT</span><span class="chip small" data-x="s2">2+ SLOTS</span><span class="chip small" data-x="s3">3 SLOTS</span></div>' +
      '<div class="hint" style="margin-bottom:10px" id="w-count"></div>' +
      '<ul class="row-list" id="w-list"></ul></div></div>' +"""
new = """      '<div id="w-list-wrap" class="hidden">' +
      '<div class="card"><div class="card-title">' + icon('bag') + esc(cls) + ' — Every Weapon</div>' +
      '<div id="w-filters"></div>' +
      '<ul class="row-list" id="w-list"></ul></div></div>' +"""
if old in s:
    s = s.replace(old, new)
# else: already applied by the slice patcher

# 2. the flat-list logic: multi-select element/rank, form toggles, sort, counts
old = """    /* flat list of every weapon in the class, with element / rank / form filters */
    var sorted = list.slice(0).sort(function (a, b) { return b.atk - a.atk || a.name.localeCompare(b.name); });
    var listEl = document.getElementById('w-list');
    var wFilter = { el: 'all', rank: 'all', x: 'all' };
    function wRankOf(rar) { return rar <= 3 ? 'lr' : (rar <= 6 ? 'hr' : 'g'); }
    function bindChips(id, key) {
      var row = document.getElementById(id);
      row.onclick = function (e) {
        var t = e.target;
        if (!t.getAttribute || !t.getAttribute('data-' + (key === 'el' ? 'e' : key === 'rank' ? 'r' : 'x'))) return;
        wFilter[key] = t.getAttribute('data-' + (key === 'el' ? 'e' : key === 'rank' ? 'r' : 'x'));
        var cs = row.querySelectorAll('.chip');
        for (var i = 0; i < cs.length; i++) cs[i].classList.toggle('active', cs[i] === t);
        renderFlat(search.value.trim().toLowerCase());
      };
    }
    bindChips('w-el', 'el'); bindChips('w-rank', 'rank'); bindChips('w-x', 'x');
    function renderFlat(q) {
      var out = '', shown = 0;
      for (var i = 0; i < sorted.length; i++) {
        var w = sorted[i];
        if (wFilter.el !== 'all' && (w.el || 'None') !== wFilter.el) continue;
        if (wFilter.rank !== 'all' && wRankOf(w.rar) !== wFilter.rank) continue;
        if (wFilter.x === 'final' && !w.final) continue;
        if (wFilter.x === 's1' && (w.slots || 0) < 1) continue;
        if (wFilter.x === 's2' && (w.slots || 0) < 2) continue;
        if (wFilter.x === 's3' && (w.slots || 0) < 3) continue;
        if (q && w.name.toLowerCase().indexOf(q) === -1) continue;
        out += Views._weaponRow(w);
        shown++;
      }
      listEl.innerHTML = out || '<li class="row"><div class="r-main"><div class="r-name">No weapons match.</div></div></li>';
      var cnt = document.getElementById('w-count');
      if (cnt) cnt.textContent = shown + ' of ' + sorted.length + ' ' + esc(cls.toLowerCase()) + 's — sorted by attack.';
      MH.bindFavButtons(listEl);
    }
    renderFlat('');"""
new = """    /* flat list of every weapon in the class, on the shared filter system:
       multi-select element and rank, form toggles, and a sort */
    function wRankOf(rar) { return rar <= 3 ? 'lr' : (rar <= 6 ? 'hr' : 'g'); }
    var listEl = document.getElementById('w-list');
    var byEl = {}, byRank = {}, byFinal = 0, byS1 = 0, byS2 = 0, byS3 = 0;
    for (var ci = 0; ci < list.length; ci++) {
      var cw = list[ci];
      byEl[cw.el || 'None'] = (byEl[cw.el || 'None'] || 0) + 1;
      byRank[wRankOf(cw.rar)] = (byRank[wRankOf(cw.rar)] || 0) + 1;
      if (cw.final) byFinal++;
      if ((cw.slots || 0) >= 1) byS1++;
      if ((cw.slots || 0) >= 2) byS2++;
      if ((cw.slots || 0) >= 3) byS3++;
    }
    var wCfg = {
      id: 'w',
      groups: [
        { key: 'el', label: 'ELEMENT', options: ['Fire', 'Water', 'Thunder', 'Ice', 'Dragon', 'Poison', 'Sleep', 'Paralysis', 'Blastblight', 'None'].map(function (e) {
          return { v: e, label: e === 'Blastblight' ? 'BLAST' : e === 'None' ? 'NO ELEMENT' : e.toUpperCase(), n: byEl[e] || 0 };
        }) },
        { key: 'rank', label: 'RANK', options: [
          { v: 'lr', label: 'LOW RANK', n: byRank.lr || 0 },
          { v: 'hr', label: 'HIGH RANK', n: byRank.hr || 0 },
          { v: 'g', label: 'G-RANK', n: byRank.g || 0 }
        ] },
        { key: 'x', label: 'FORMS & SLOTS', options: [
          { v: 'final', label: 'FINAL FORMS ONLY', n: byFinal },
          { v: 's1', label: '1+ SLOT', n: byS1 },
          { v: 's2', label: '2+ SLOTS', n: byS2 },
          { v: 's3', label: '3 SLOTS', n: byS3 }
        ] }
      ],
      sort: [
        { v: 'atk', label: 'Sort: Attack' },
        { v: 'rarity', label: 'Sort: Rarity' },
        { v: 'name', label: 'Sort: Name' }
      ]
    };
    document.getElementById('w-filters').innerHTML = Filters.bar(wCfg);
    function wSorted(rows, by) {
      var out = rows.slice(0);
      if (by === 'rarity') out.sort(function (a, b) { return b.rar - a.rar || a.name.localeCompare(b.name); });
      else if (by === 'name') out.sort(function (a, b) { return a.name.localeCompare(b.name); });
      else out.sort(function (a, b) { return b.atk - a.atk || a.name.localeCompare(b.name); });
      return out;
    }
    function renderFlat(q) {
      var st = fw.state;
      var rows = [], out = '';
      for (var i = 0; i < list.length; i++) {
        var w = list[i];
        if (!fw.match('el', w.el || 'None')) continue;
        if (!fw.match('rank', wRankOf(w.rar))) continue;
        if (st.groups.x.final && !w.final) continue;
        if (st.groups.x.s1 && (w.slots || 0) < 1) continue;
        if (st.groups.x.s2 && (w.slots || 0) < 2) continue;
        if (st.groups.x.s3 && (w.slots || 0) < 3) continue;
        if (q && w.name.toLowerCase().indexOf(q) === -1) continue;
        rows.push(w);
      }
      var sorted = wSorted(rows, st.sort);
      for (var r2 = 0; r2 < sorted.length; r2++) out += Views._weaponRow(sorted[r2]);
      listEl.innerHTML = out || '<li class="row"><div class="r-main"><div class="r-name">No weapons match.</div></div></li>';
      fw.count(sorted.length, list.length);
      MH.bindFavButtons(listEl);
    }
    var fw = Filters.bind(view, wCfg, function (st) { renderFlat(search.value.trim().toLowerCase()); });
    renderFlat('');"""
if old in s:
    s = s.replace(old, new)
else:
    fail.append('flat list logic')

if fail:
    print('FAILED to locate:', fail)
    sys.exit(1)
io.open(path, 'w', encoding='utf-8').write(s)
print('weapons list on the shared filters')
