#!/usr/bin/env python3
"""Wire the shared Filters component into the armory list."""
import io, sys

path = '/home/z/my-project/MonsterHunter4UDatabase/app/src/main/assets/www/js/views_gear.js'
s = io.open(path, encoding='utf-8').read()
fail = []

# 1. HTML: keep the slot row (a view selector), replace ht/rank rows with the filter bar
old = """    var h = '<div class="card"><div class="hint">Armor comes in five slots, and every piece belongs to a <span class="gold">Blade</span> (melee) or <span class="gold">Gunner</span> set. Pieces carry skill points — collect enough across a set and its skills activate. The <span class="inline-link" data-goto="#/asb">Armor Builder</span> searches full sets and mixes pieces from any set to plan builds.</div></div>' +
      '<div class="searchbar">' + icon('search') + '<input id="a-search" placeholder="Search armor…"></div>' +
      '<div class="chip-row" id="a-slots">' +
      slots.map(function (s) { return '<span class="chip' + (s === 'Head' ? ' active' : '') + '" data-s="' + s + '">' + s + '</span>'; }).join('') +
      '</div><div class="chip-row" id="a-ht">' +
      '<span class="chip active" data-h="All">All Types</span><span class="chip" data-h="Blade">Blade</span><span class="chip" data-h="Gunner">Gunner</span>' +
      '</div><div class="chip-row" id="a-rank">' +
      '<span class="chip small active" data-rk="all">ALL RANKS</span>' +
      '<span class="chip small" data-rk="lr">LOW RANK</span><span class="chip small" data-rk="hr">HIGH RANK</span><span class="chip small" data-rk="g">G-RANK</span>' +
      '</div><div id="a-list"></div>' +
      '<div style="margin-top:14px"><a class="btn gold" href="#/asb">' + icon('anvil') + ' OPEN ARMOR BUILDER</a></div>';
    view.innerHTML = h;"""
new = """    var h = '<div class="card"><div class="hint">Armor comes in five slots, and every piece belongs to a <span class="gold">Blade</span> (melee) or <span class="gold">Gunner</span> set. Pieces carry skill points — collect enough across a set and its skills activate. The <span class="inline-link" data-goto="#/asb">Armor Builder</span> searches full sets and mixes pieces from any set to plan builds.</div></div>' +
      '<div class="searchbar">' + icon('search') + '<input id="a-search" placeholder="Search armor…"></div>' +
      '<div class="chip-row" id="a-slots">' +
      slots.map(function (s) { return '<span class="chip' + (s === 'Head' ? ' active' : '') + '" data-s="' + s + '">' + s + '</span>'; }).join('') +
      '</div><div id="a-filters"></div>' +
      '<div id="a-list"></div>' +
      '<div style="margin-top:14px"><a class="btn gold" href="#/asb">' + icon('anvil') + ' OPEN ARMOR BUILDER</a></div>';
    view.innerHTML = h;"""
if old in s:
    s = s.replace(old, new)
else:
    fail.append('armor html')

# 2. logic: counts, multi groups, sort, the summary line
old = """    var listEl = document.getElementById('a-list');

    function render() {
      var out = '';
      var shown = 0;
      for (var i = 0; i < sorted.length; i++) {
        var a = sorted[i];
        if (a.slot !== filter.slot) continue;
        if (filter.ht !== 'All' && a.ht !== 'Both' && a.ht !== filter.ht) continue;
        if (filter.rank === 'lr' && a.rar > 3) continue;
        if (filter.rank === 'hr' && (a.rar < 4 || a.rar > 6)) continue;
        if (filter.rank === 'g' && a.rar < 7) continue;
        if (filter.q && a.name.toLowerCase().indexOf(filter.q) === -1) continue;
        shown++;
        var skills = [];
        for (var s = 0; s < a.skills.length && s < 3; s++) skills.push(a.skills[s].tree + ' +' + a.skills[s].pts);
        out += '<li class="row" data-go="#/armor-piece/' + a.id + '">' +
          '<div class="r-ic"><img loading="lazy" decoding="async" src="' + armorIcon(a) + '"></div>' +
          '<div class="r-main"><div class="r-name">' + esc(a.name) + '</div>' +
          '<div class="r-sub">' + esc(skills.join(' &middot; ') || 'No skills') + '</div></div>' +
          '<div class="r-side">Def ' + a.def + '<br>' + slotsDots(a.slots) + '</div>' + MH.favBtn('a', a.id) + '</li>';
      }
      listEl.innerHTML = '<ul class="row-list">' + (out || '<div class="card"><div class="hint">No matches.</div></div>') + '</ul>';
      MH.bindFavButtons(listEl);
    }"""
new = """    var listEl = document.getElementById('a-list');

    /* the shared filter bar: type / rank / decoration slots, multi-select,
       with live counts and a sort */
    var inSlot = sorted.filter(function (a) { return a.slot === filter.slot; });
    var nHT = { Blade: 0, Gunner: 0 }, nRank = { lr: 0, hr: 0, g: 0 }, nSl = [0, 0, 0, 0];
    function aRankOf(rar) { return rar <= 3 ? 'lr' : (rar <= 6 ? 'hr' : 'g'); }
    for (var ai = 0; ai < inSlot.length; ai++) {
      var aa = inSlot[ai];
      if (aa.ht !== 'Gunner') nHT.Blade++;
      if (aa.ht !== 'Blade') nHT.Gunner++;
      nRank[aRankOf(aa.rar)]++;
      nSl[aa.slots || 0]++;
    }
    var aCfg = {
      id: 'a',
      groups: [
        { key: 'ht', label: 'TYPE', options: [
          { v: 'Blade', label: 'BLADE', n: nHT.Blade },
          { v: 'Gunner', label: 'GUNNER', n: nHT.Gunner }
        ] },
        { key: 'rank', label: 'RANK', options: [
          { v: 'lr', label: 'LOW RANK', n: nRank.lr },
          { v: 'hr', label: 'HIGH RANK', n: nRank.hr },
          { v: 'g', label: 'G-RANK', n: nRank.g }
        ] },
        { key: 'sl', label: 'DECORATION SLOTS', options: [
          { v: '0', label: 'NO SLOTS', n: nSl[0] },
          { v: '1', label: '1 SLOT', n: nSl[1] },
          { v: '2', label: '2 SLOTS', n: nSl[2] },
          { v: '3', label: '3 SLOTS', n: nSl[3] }
        ] }
      ],
      sort: [
        { v: 'def', label: 'Sort: Defense' },
        { v: 'rarity', label: 'Sort: Rarity' },
        { v: 'name', label: 'Sort: Name' }
      ]
    };
    document.getElementById('a-filters').innerHTML = Filters.bar(aCfg);
    var fa = Filters.bind(view, aCfg, function () { render(); });

    function render() {
      var st = fa.state;
      var rows = [];
      for (var i = 0; i < sorted.length; i++) {
        var a = sorted[i];
        if (a.slot !== filter.slot) continue;
        /* a Both piece matches whichever of Blade/Gunner is on (or none selected) */
        var types = a.ht === 'Both' ? ['Blade', 'Gunner'] : [a.ht];
        var anyType = false;
        for (var ti = 0; ti < types.length; ti++) if (fa.match('ht', types[ti])) { anyType = true; break; }
        if (!anyType) continue;
        if (!fa.match('rank', aRankOf(a.rar))) continue;
        if (!fa.match('sl', String(a.slots || 0))) continue;
        if (filter.q && a.name.toLowerCase().indexOf(filter.q) === -1) continue;
        rows.push(a);
      }
      rows = rows.slice(0).sort(function (x, y) {
        if (st.sort === 'rarity') return y.rar - x.rar || (x.name < y.name ? -1 : x.name > y.name ? 1 : 0);
        if (st.sort === 'name') return x.name < y.name ? -1 : x.name > y.name ? 1 : 0;
        return y.def - x.def || (x.name < y.name ? -1 : x.name > y.name ? 1 : 0);
      });
      var out = '';
      for (var r = 0; r < rows.length; r++) {
        var a2 = rows[r];
        var skills = [];
        for (var s2 = 0; s2 < a2.skills.length && s2 < 3; s2++) skills.push(a2.skills[s2].tree + ' +' + a2.skills[s2].pts);
        out += '<li class="row" data-go="#/armor-piece/' + a2.id + '">' +
          '<div class="r-ic"><img loading="lazy" decoding="async" src="' + armorIcon(a2) + '"></div>' +
          '<div class="r-main"><div class="r-name">' + esc(a2.name) + '</div>' +
          '<div class="r-sub">' + esc(skills.join(' &middot; ') || 'No skills') + '</div></div>' +
          '<div class="r-side">Def ' + a2.def + '<br>' + slotsDots(a2.slots) + '</div>' + MH.favBtn('a', a2.id) + '</li>';
      }
      listEl.innerHTML = '<ul class="row-list">' + (out || '<div class="card"><div class="hint">No matches.</div></div>') + '</ul>';
      fa.count(rows.length, inSlot.length);
      MH.bindFavButtons(listEl);
    }"""
if old in s:
    s = s.replace(old, new)
else:
    fail.append('armor render')

# 3. drop the old ht/rank handlers (the bar owns them now)
old = """    document.getElementById('a-ht').onclick = function (e) {
      var t = e.target;
      if (!t.getAttribute || !t.getAttribute('data-h')) return;
      filter.ht = t.getAttribute('data-h');
      var cs = this.querySelectorAll('.chip');
      for (var i = 0; i < cs.length; i++) cs[i].classList.remove('active');
      t.classList.add('active');
      render();
    };
    document.getElementById('a-rank').onclick = function (e) {
      var t = e.target;
      if (!t.getAttribute || !t.getAttribute('data-rk')) return;
      filter.rank = t.getAttribute('data-rk');
      var cs = this.querySelectorAll('.chip');
      for (var i = 0; i < cs.length; i++) cs[i].classList.toggle('active', cs[i] === t);
      render();
    };
"""
new = """    document.getElementById('a-slots').onclick = function (e) {
      var t = e.target;
      if (!t.getAttribute || !t.getAttribute('data-s')) return;
      filter.slot = t.getAttribute('data-s');
      var cs = this.querySelectorAll('.chip');
      for (var i = 0; i < cs.length; i++) cs[i].classList.remove('active');
      t.classList.add('active');
      /* the counts are per-slot — rebuild the whole bar for this slot,
         keeping the current selections */
      var keep = fa.state;
      document.getElementById('a-filters').innerHTML = Filters.bar(aCfg);
      fa = Filters.bind(view, aCfg, function () { render(); });
      fa.state.groups = keep.groups;
      fa.state.sort = keep.sort;
      render();
    };
"""
if old in s:
    s = s.replace(old, new)
else:
    fail.append('armor handlers')

# the old slot handler above stays but is dead: the new assignment below
# (which rebuilds the bar for the chosen slot) overwrites onclick entirely
if fail:
    print('FAILED to locate:', fail)
    sys.exit(1)
io.open(path, 'w', encoding='utf-8').write(s)
print('armory on the shared filters')
