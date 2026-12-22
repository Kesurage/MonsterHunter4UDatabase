#!/usr/bin/env python3
"""Items list -> shared Filters (multi-select categories + rarity, sort)."""
import io, sys

path = '/home/z/my-project/MonsterHunter4UDatabase/app/src/main/assets/www/js/views_items.js'
s = io.open(path, encoding='utf-8').read()
fail = []

old = """    var filter = { sub: 'All', q: '' };
    var h = itemsTabs('items') +
      '<div class="searchbar">' + icon('search') + '<input id="it-search" placeholder="Search items…"></div>' +
      '<div class="chip-row" id="i-subs">' +
      '<span class="chip active" data-s="All">All (' + list.length + ')</span>';
    for (var k = 0; k < subs.length; k++) {
      h += '<span class="chip" data-s="' + esc(subs[k]) + '">' + esc(subs[k]) + '</span>';
    }
    h += '</div><div id="i-list"></div>';
    view.innerHTML = h;

    var listEl = document.getElementById('i-list');
    function render() {
      var out = '';
      var count = 0;
      for (var i = 0; i < list.length; i++) {
        var it = list[i];
        var s2 = it.sub || 'Other';
        if (filter.sub !== 'All' && s2 !== filter.sub) continue;
        if (filter.q && it.name.toLowerCase().indexOf(filter.q) === -1) continue;
        count++;
        if (count > 400) break;
        out += Views._itemRow(it);
      }
      listEl.innerHTML = '<ul class="row-list">' + (out || '<div class="card"><div class="hint">No matches.</div></div>') + '</ul>' +
        (count > 400 ? '<div class="card hint">Showing first 400 — keep typing to narrow down.</div>' : '');
      MH.bindFavButtons(listEl);
    }

    document.getElementById('i-subs').onclick = function (e) {
      var t = e.target;
      if (!t.getAttribute || !t.getAttribute('data-s')) return;
      filter.sub = t.getAttribute('data-s');
      var cs = this.querySelectorAll('.chip');
      for (var i = 0; i < cs.length; i++) cs[i].classList.remove('active');
      t.classList.add('active');
      render();
    };
    document.getElementById('it-search').oninput = debounce(function () { filter.q = this.value.trim().toLowerCase(); render(); }, 110);
    render();"""
new = """    var filter = { q: '' };
    var subOpts = subs.map(function (k) {
      return { v: k, label: k.toUpperCase(), n: subCount[k] || 0 };
    });
    var rarOpts = [];
    for (var rk = 1; rk <= 8; rk++) {
      var rn = list.filter(function (it) { return (it.rar || 1) === rk; }).length;
      if (rn) rarOpts.push({ v: String(rk), label: 'RARITY ' + rk, n: rn });
    }
    var itCfg = {
      id: 'it',
      groups: [
        { key: 'sub', label: 'CATEGORY', options: subOpts },
        { key: 'rar', label: 'RARITY', options: rarOpts }
      ],
      sort: [
        { v: 'name', label: 'Sort: Name' },
        { v: 'rarity', label: 'Sort: Rarity' },
        { v: 'value', label: 'Sort: Sell value' }
      ]
    };
    var h = itemsTabs('items') +
      '<div class="searchbar">' + icon('search') + '<input id="it-search" placeholder="Search items…"></div>' +
      '<div id="i-filters"></div><div id="i-list"></div>';
    view.innerHTML = h;
    document.getElementById('i-filters').innerHTML = Filters.bar(itCfg);
    var fi = Filters.bind(view, itCfg, function () { render(); });

    var listEl = document.getElementById('i-list');
    function render() {
      var q = filter.q;
      var rows = [];
      for (var i = 0; i < list.length; i++) {
        var it = list[i];
        if (!fi.match('sub', it.sub || 'Other')) continue;
        if (!fi.match('rar', String(it.rar || 1))) continue;
        if (q && it.name.toLowerCase().indexOf(q) === -1) continue;
        rows.push(it);
      }
      var st = fi.state;
      if (st.sort === 'rarity') rows.sort(function (a, b) { return (b.rar || 1) - (a.rar || 1) || a.name.localeCompare(b.name); });
      else if (st.sort === 'value') rows.sort(function (a, b) { return (b.sell || 0) - (a.sell || 0) || a.name.localeCompare(b.name); });
      else rows.sort(function (a, b) { return a.name.localeCompare(b.name); });
      var out = '';
      for (var r = 0; r < rows.length && r < 400; r++) out += Views._itemRow(rows[r]);
      listEl.innerHTML = '<ul class="row-list">' + (out || '<div class="card"><div class="hint">No matches.</div></div>') + '</ul>' +
        (rows.length > 400 ? '<div class="card hint">Showing first 400 — keep typing to narrow down.</div>' : '');
      fi.count(Math.min(rows.length, 400), list.length);
      MH.bindFavButtons(listEl);
    }

    document.getElementById('it-search').oninput = debounce(function () { filter.q = this.value.trim().toLowerCase(); render(); }, 110);
    render();"""
if old in s:
    s = s.replace(old, new)
else:
    fail.append('items list')

if fail:
    print('FAILED to locate:', fail)
    sys.exit(1)
io.open(path, 'w', encoding='utf-8').write(s)
print('items on the shared filters')
