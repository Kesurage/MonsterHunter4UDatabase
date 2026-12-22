#!/usr/bin/env python3
"""Monsters -> shared Filters: multi-select size + species class, counts."""
import io, sys

path = '/home/z/my-project/MonsterHunter4UDatabase/app/src/main/assets/www/js/views_monsters.js'
s = io.open(path, encoding='utf-8').read()
fail = []

# 1. html: the two chip rows become the filter bar
old = """    var h = '<div class="searchbar">' + icon('search') + '<input id="m-search" type="text" placeholder="Search monsters…"></div>' +
      '<div class="chip-row" id="m-size">' +
      '<span class="chip small active" data-sz="all">ALL</span>' +
      '<span class="chip small" data-sz="large">LARGE MONSTERS</span>' +
      '<span class="chip small" data-sz="small">SMALL MONSTERS</span></div>' +
      '<div class="chip-row" id="m-chips">' +
      '<span class="chip active" data-f="All">All</span>';
    for (var t = 0; t < TYPES.length; t++) {
      h += '<span class="chip" data-f="' + esc(TYPES[t]) + '">' + esc(TYPES[t]) + '</span>';
    }
    h += '</div><div id="m-body"></div>';
    view.innerHTML = h;"""
new = """    var nLarge = mons.filter(function (m) { return m.id >= 24; }).length;
    var mCfg = {
      id: 'm',
      groups: [
        { key: 'size', label: 'SIZE', options: [
          { v: 'large', label: 'LARGE MONSTERS', n: nLarge },
          { v: 'small', label: 'SMALL MONSTERS', n: mons.length - nLarge }
        ] },
        { key: 'type', label: 'SPECIES CLASS', options: TYPES.map(function (t) {
          return { v: t, label: t.toUpperCase(), n: mons.filter(function (m) { return m.type === t; }).length };
        }) }
      ]
    };
    var h = '<div class="searchbar">' + icon('search') + '<input id="m-search" type="text" placeholder="Search monsters…"></div>' +
      '<div id="m-filters"></div><div id="m-body"></div>';
    view.innerHTML = h;
    document.getElementById('m-filters').innerHTML = Filters.bar(mCfg);
    var fm = Filters.bind(view, mCfg, function () { render(); });"""
if old in s:
    s = s.replace(old, new)
else:
    fail.append('monsters html')

# 2. render: multi size + type through the shared state
old = """    function render() {
      /* group by class, then family — one row per family, full detail on tap */
      var byType = {};
      for (var i = 0; i < mons.length; i++) {
        var m = mons[i];
        if (filter.size === 'large' && m.id < 24) continue;
        if (filter.size === 'small' && m.id >= 24) continue;
        if (filter.type !== 'All' && m.type !== filter.type) continue;"""
new = """    var total = mons.length;
    function render() {
      /* group by class, then family — one row per family, full detail on tap */
      var byType = {}, shown = 0;
      for (var i = 0; i < mons.length; i++) {
        var m = mons[i];
        if (!fm.match('size', m.id >= 24 ? 'large' : 'small')) continue;
        if (!fm.match('type', m.type)) continue;"""
if old in s:
    s = s.replace(old, new)
else:
    fail.append('monsters render head')

# 3. count the shown species + the summary line
old = """        if (!byType[m.type]) byType[m.type] = {};
        if (!byType[m.type][m.fam]) byType[m.type][m.fam] = [];
        byType[m.type][m.fam].push(m);
      }"""
new = """        if (!byType[m.type]) byType[m.type] = {};
        if (!byType[m.type][m.fam]) byType[m.type][m.fam] = [];
        byType[m.type][m.fam].push(m);
        shown++;
      }
      fm.count(shown, total);"""
if old in s:
    s = s.replace(old, new)
else:
    fail.append('monsters count')

# 4. the grouped walk: every selected class, not just one
old = """      var types = filter.type === 'All' ? TYPES : [filter.type];"""
new = """      var types = TYPES.filter(function (t) { return fm.match('type', t); });"""
if old in s:
    s = s.replace(old, new)
else:
    fail.append('monsters types walk')

# 5. drop the old handlers
old = """    chips.onclick = function (e) {
      var t = e.target;
      if (!t.getAttribute || !t.getAttribute('data-f')) return;
      filter.type = t.getAttribute('data-f');
      var cs = chips.querySelectorAll('.chip');
      for (var i = 0; i < cs.length; i++) cs[i].classList.remove('active');
      t.classList.add('active');
      render();
    };
"""
if old in s:
    s = s.replace(old, "")
else:
    fail.append('monsters type handler')

old = """    var body = document.getElementById('m-body');
    var chips = document.getElementById('m-chips');
    var input = document.getElementById('m-search');
    filter.size = 'all';
    var sizeRow = document.getElementById('m-size');
    sizeRow.onclick = function (e) {
      var t = e.target;
      if (!t.getAttribute || !t.getAttribute('data-sz')) return;
      filter.size = t.getAttribute('data-sz');
      var cs = sizeRow.querySelectorAll('.chip');
      for (var i = 0; i < cs.length; i++) cs[i].classList.toggle('active', cs[i] === t);
      render();
    };"""
new = """    var body = document.getElementById('m-body');
    var input = document.getElementById('m-search');"""
if old in s:
    s = s.replace(old, new)
else:
    fail.append('monsters size handler')

if fail:
    print('FAILED to locate:', fail)
    sys.exit(1)
io.open(path, 'w', encoding='utf-8').write(s)
print('monsters on the shared filters')
