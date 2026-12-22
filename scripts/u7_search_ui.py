#!/usr/bin/env python3
"""Update 7 part 5: the search overlay — ranked results (prefix beats
substring), type filter chips, higher per-group caps, an empty state that
says what is searchable, and recent searches."""
import io, sys

p = '/home/z/my-project/MonsterHunter4UDatabase/app/src/main/assets/www/js/app.js'
s = io.open(p, encoding='utf-8').read()
fail = []

old = s[s.index('function openSearch() {'):s.index('function closeSearch() {')]
assert 'search-results' in old

new = """function openSearch() {
  var ov = document.getElementById('search-ov');
  var input = document.getElementById('search-input');
  var res = document.getElementById('search-results');
  ov.classList.remove('hidden');
  document.body.classList.add('scroll-lock');
  input.value = '';
  var scope = 'all';   /* which type chip is on: 'all' or m/w/a/i/d/s/q/l */
  renderHint();
  setTimeout(function () { input.focus(); }, 30);

  function types() {
    return [
      ['m', 'Monsters'], ['w', 'Weapons'], ['a', 'Armor'], ['i', 'Items'],
      ['d', 'Decorations'], ['s', 'Skills'], ['q', 'Quests'], ['l', 'Locations']
    ];
  }
  function renderHint() {
    res.innerHTML = '<div class="hint" style="padding:20px;text-align:center">Type to search everything: ' +
      types().map(function (tp) { return tp[1]; }).join(', ') + '.</div>' +
      (recents().length ? recentsHTML() : '');
  }
  function recents() { return (MH.state.searchRecents || []); }
  function recentsHTML() {
    var h = '<div class="search-group"><div class="sg-h">RECENT</div><ul class="row-list">';
    var r = recents();
    for (var i = 0; i < r.length; i++) {
      h += '<li class="row" data-sq="' + esc(r[i]) + '"><div class="r-main"><div class="r-name">' + esc(r[i]) +
        '</div><div class="r-sub">search again</div></div><span class="r-arrow">\\u25B6</span></li>';
    }
    return h + '</ul></div>';
  }

  var handler = function () {
    var q = input.value.trim().toLowerCase();
    if (q.length < 2) { renderHint(); return; }
    DB.load('search').then(function (index) {
      var groups = { m: [], w: [], a: [], i: [], d: [], s: [], q: [], l: [] };
      var names = { m: 'Monsters', w: 'Weapons', a: 'Armor', i: 'Items', d: 'Decorations', s: 'Skills', q: 'Quests', l: 'Locations' };
      var limit = { m: 10, w: 14, a: 14, i: 16, d: 8, s: 8, q: 8, l: 6 };
      for (var i = 0; i < index.length; i++) {
        var e = index[i];
        if (scope !== 'all' && e.t !== scope) continue;
        var hay = e.f || e.n.toLowerCase();
        var at = hay.indexOf(q);
        if (at === -1) continue;
        /* rank: name starts with the query (0), word starts with it (1),
           substring deeper in the name (2) */
        var rank = at === 0 ? 0 : (hay.charAt(at - 1) === ' ' ? 1 : 2);
        if (groups[e.t].length < limit[e.t] + 8) {
          groups[e.t].push({ e: e, rank: rank });
        } else if (rank < 2) {
          /* a prefix match always outranks a deep substring: replace it */
          for (var k2 = groups[e.t].length - 1; k2 >= 0; k2--) {
            if (groups[e.t][k2].rank === 2) { groups[e.t][k2] = { e: e, rank: rank }; break; }
          }
        }
      }
      var h = '';
      var counts = {};
      var any = false;
      for (var k in groups) {
        if (!groups[k].length) continue;
        groups[k].sort(function (x, y) { return x.rank - y.rank || (x.e.n < y.e.n ? -1 : x.e.n > y.e.n ? 1 : 0); });
        counts[k] = groups[k].length;
        if (scope !== 'all' && scope === k) { /* scoped: show them all */ }
        any = true;
        h += '<div class="search-group"><div class="sg-h">' + names[k] +
          ' <span class="muted small">' + groups[k].length + '</span></div><ul class="row-list">';
        var show = scope === k ? groups[k].slice(0, 40) : groups[k].slice(0, limit[k]);
        for (var j = 0; j < show.length; j++) {
          var r = show[j].e;
          var go = { m: '#/monster/', w: '#/weapon/', a: '#/armor-piece/', i: '#/item/', d: '#/item/', s: '#/skill/', q: '#/quest/', l: '#/location/' }[r.t] + r.id;
          h += '<li class="row" data-go="' + go + '"><div class="r-main"><div class="r-name">' + esc(r.n) + '</div>' +
            '<div class="r-sub">' + esc(r.s || '') + '</div></div><span class="r-arrow">\\u25B6</span></li>';
        }
        h += '</ul></div>';
      }
      /* the type chips: filter to one group; counts show how many matched
         there even when the all-view cuts them */
      h = '<div class="chip-row" id="sq-chips"><span class="chip small' + (scope === 'all' ? ' active' : '') + '" data-sc="all">ALL</span>' +
        types().map(function (tp) {
          var n = counts[tp[0]] ? counts[tp[0]] : (scope === 'all' ? '' : 0);
          return '<span class="chip small' + (scope === tp[0] ? ' active' : '') + '" data-sc="' + tp[0] + '">' + tp[1].toUpperCase() + (n !== '' && n !== undefined ? ' <b>' + n + '</b>' : '') + '</span>';
        }).join('') + '</div>' + h;
      res.innerHTML = any ? h : '<div class="hint" style="padding:20px;text-align:center">No results for \\u201C' + esc(input.value) + '\\u201D' +
        (scope !== 'all' ? ' in ' + names[scope] : '') + '.</div>';
    });
  };
  input.oninput = debounce(handler, 110);
  res.onclick = function (e) {
    var t = e.target;
    while (t && t !== res && !(t.getAttribute && (t.getAttribute('data-sc') || t.getAttribute('data-sq')))) t = t.parentNode;
    if (!t || !t.getAttribute) return;
    var sc = t.getAttribute('data-sc');
    if (sc !== null && sc !== undefined) {
      scope = sc;
      handler();
      return;
    }
    var sq = t.getAttribute('data-sq');
    if (sq) {
      input.value = sq;
      handler();
    }
  };
  /* remember what was opened from a result (the delegated data-go handler
     fires too; we just add the query to recents when a result is tapped) */
  res.addEventListener('click', function (e) {
    var t = e.target;
    while (t && t !== res && !(t.getAttribute && t.getAttribute('data-go'))) t = t.parentNode;
    if (t && t.getAttribute && t.getAttribute('data-go') && input.value.trim().length >= 2) {
      var q = input.value.trim();
      var rc = MH.state.searchRecents = MH.state.searchRecents || [];
      var ix = rc.indexOf(q);
      if (ix !== -1) rc.splice(ix, 1);
      rc.unshift(q);
      if (rc.length > 5) rc.length = 5;
    }
  });
}
"""

if old in s:
    s = s.replace(old, new)
else:
    fail.append('search overlay')

if fail:
    print('FAILED:', fail); sys.exit(1)
io.open(p, 'w', encoding='utf-8').write(s)
print('search overlay rewritten')
