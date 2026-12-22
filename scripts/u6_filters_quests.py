#!/usr/bin/env python3
"""Quests -> shared Filters: multi-select rank tier + quest type, counts."""
import io, sys

path = '/home/z/my-project/MonsterHunter4UDatabase/app/src/main/assets/www/js/views_items.js'
s = io.open(path, encoding='utf-8').read()
fail = []

# 1. html: filter bar between the hub row and the list
old = """    h += '</div><div id="q-list"></div>';
    view.innerHTML = h;
    var listEl = document.getElementById('q-list');"""
new = """    h += '</div><div id="q-filters"></div><div id="q-list"></div>';
    view.innerHTML = h;
    var listEl = document.getElementById('q-list');

    /* the shared filter bar: rank tier + quest type, multi-select, per hub */
    function qTier(q) {
      if (q.hub === 'Caravan') return (q.stars || 1) <= 5 ? 'lr' : 'hr';
      if (q.hub === 'Guild') return (q.stars || 1) <= 3 ? 'lr' : ((q.stars || 1) <= 7 ? 'hr' : 'g');
      return 'ev';
    }
    function buildQCfg(hub) {
      var pool = quests.filter(function (q) { return q.hub === hub && q.name; });
      var nT = { lr: 0, hr: 0, g: 0 }, nTy = { Key: 0, Urgent: 0, Other: 0 };
      for (var i = 0; i < pool.length; i++) {
        nT[qTier(pool[i])] = (nT[qTier(pool[i])] || 0) + 1;
        nTy[pool[i].type === 'Key' || pool[i].type === 'Urgent' ? pool[i].type : 'Other']++;
      }
      var tiers = [];
      if (nT.lr) tiers.push({ v: 'lr', label: 'LOW RANK', n: nT.lr });
      if (nT.hr) tiers.push({ v: 'hr', label: 'HIGH RANK', n: nT.hr });
      if (nT.g) tiers.push({ v: 'g', label: 'G-RANK', n: nT.g });
      return {
        id: 'q',
        groups: [
          { key: 'tier', label: 'TIER', options: tiers },
          { key: 'type', label: 'TYPE', options: [
            { v: 'Key', label: 'KEY QUESTS', n: nTy.Key },
            { v: 'Urgent', label: 'URGENT QUESTS', n: nTy.Urgent }
          ] }
        ]
      };
    }
    var qCfg = buildQCfg(filter.hub);
    document.getElementById('q-filters').innerHTML = Filters.bar(qCfg);
    document.getElementById('q-filters').style.display = filter.hub === 'Arena' ? 'none' : '';
    var fq = Filters.bind(view, qCfg, function () { render(); });"""
if old in s:
    s = s.replace(old, new)
else:
    fail.append('quests html')

# 2. render: apply the filters while grouping
old = """      for (var i = 0; i < quests.length; i++) {
        if (quests[i].hub === filter.hub && quests[i].name) list.push(quests[i]);
      }"""
new = """      var total = 0;
      for (var i = 0; i < quests.length; i++) {
        var q0 = quests[i];
        if (q0.hub !== filter.hub || !q0.name) continue;
        total++;
        if (!fq.match('tier', qTier(q0))) continue;
        if (!fq.match('type', q0.type === 'Key' || q0.type === 'Urgent' ? q0.type : 'Other')) continue;
        list.push(q0);
      }
      fq.count(list.length, total);"""
if old in s:
    s = s.replace(old, new)
else:
    fail.append('quests filter apply')

# 3. hub switch rebuilds the bar with the hub's own tiers
old = """    document.getElementById('q-hubs').onclick = function (e) {
      var t = e.target;
      if (!t.getAttribute || !t.getAttribute('data-h')) return;
      filter.hub = t.getAttribute('data-h');
      var cs = this.querySelectorAll('.chip');
      for (var i = 0; i < cs.length; i++) cs[i].classList.remove('active');
      t.classList.add('active');
      render();
    };"""
new = """    document.getElementById('q-hubs').onclick = function (e) {
      var t = e.target;
      if (!t.getAttribute || !t.getAttribute('data-h')) return;
      filter.hub = t.getAttribute('data-h');
      var cs = this.querySelectorAll('.chip');
      for (var i = 0; i < cs.length; i++) cs[i].classList.remove('active');
      t.classList.add('active');
      /* every hub has its own tiers and counts — rebuild, keeping selections */
      var keep = fq.state;
      qCfg = buildQCfg(filter.hub);
      document.getElementById('q-filters').innerHTML = Filters.bar(qCfg);
      document.getElementById('q-filters').style.display = filter.hub === 'Arena' ? 'none' : '';
      fq = Filters.bind(view, qCfg, function () { render(); });
      fq.state.groups = keep.groups;
      fq.state.sort = keep.sort;
      fq.resync();
      render();
    };"""
if old in s:
    s = s.replace(old, new)
else:
    fail.append('quests hub handler')

if fail:
    print('FAILED to locate:', fail)
    sys.exit(1)
io.open(path, 'w', encoding='utf-8').write(s)
print('quests on the shared filters')
