/* MH4U Database 2.0 — Monster Compendium (organized by class and family) */
'use strict';

/* Sections follow the game's compendium: every species appears where the game
   first introduces it — small monsters and early species (Jaggi, Seltas…)
   first, elders and ??? at the very end. Order comes straight from the data's
   in-game IDs, so it can never drift out of sequence. */
function monsterTypeOrder(mons) {
  var first = {};
  var order = [];
  for (var i = 0; i < mons.length; i++) {
    var t = mons[i].type;
    if (first[t] === undefined) { first[t] = mons[i].id; order.push(t); }
    else if (mons[i].id < first[t]) first[t] = mons[i].id;
  }
  order.sort(function (a, b) { return first[a] - first[b]; });
  return order;
}

/* Row renderer shared by favorites */
Views._monsterRow = function (m) {
  var img = monsterIcon(m);
  return '<li class="row" data-go="#/monster/' + m.id + '">' +
    slotImg(img, '', 'claw') +
    '<div class="r-main"><div class="r-name">' + esc(m.name) + '</div>' +
    '<div class="r-sub">' + esc(m.type) + '</div></div>' +
    (MH.favBtn('m', m.id)) + '</li>';
};

Views.monsters = function (view, params) {
  view.innerHTML = loading();
  DB.monsters().then(function (mons) {
    var filter = { type: 'All', q: '' };
    var TYPES = monsterTypeOrder(mons);

    var h = '<div class="searchbar">' + icon('search') + '<input id="m-search" type="text" placeholder="Search monsters…"></div>' +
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
    view.innerHTML = h;

    var body = document.getElementById('m-body');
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
    };

    function render() {
      /* group by class, then family — one row per family, full detail on tap */
      var byType = {};
      for (var i = 0; i < mons.length; i++) {
        var m = mons[i];
        if (filter.size === 'large' && m.id < 24) continue;
        if (filter.size === 'small' && m.id >= 24) continue;
        if (filter.type !== 'All' && m.type !== filter.type) continue;
        if (filter.q) {
          var hay = m.name.toLowerCase() + ' ' + m.fam.toLowerCase() + ' ' + m.type.toLowerCase();
          if (hay.indexOf(filter.q) === -1) continue;
        }
        if (!byType[m.type]) byType[m.type] = {};
        if (!byType[m.type][m.fam]) byType[m.type][m.fam] = [];
        byType[m.type][m.fam].push(m);
      }

      var h2 = '';
      var types = filter.type === 'All' ? TYPES : [filter.type];
      for (var ty = 0; ty < types.length; ty++) {
        var fams = byType[types[ty]];
        if (!fams) continue;
        h2 += '<div class="section-h">' + icon('claw') + esc(types[ty]) + '<span class="section-h-line"></span></div>';

        /* families in encounter order */
        var famNames = [];
        for (var fk in fams) {
          var minId = 9999;
          for (var fi = 0; fi < fams[fk].length; fi++) minId = Math.min(minId, fams[fk][fi].id);
          famNames.push([minId, fk]);
        }
        famNames.sort(function (a, b) { return a[0] - b[0]; });

        for (var f = 0; f < famNames.length; f++) {
          var members = fams[famNames[f][1]].slice(0).sort(function (a, b) { return a.sub - b.sub || a.id - b.id; });
          var base = members[0];
          var multi = members.length > 1;
          /* one row per family — the banner opens the full detail page,
             where the family tree explains every form and the lore */
          h2 += '<div class="row" data-go="#/monster/' + base.id + '">' +
            slotImg(monsterIcon(base), '', 'claw') +
            '<div class="r-main"><div class="r-name">' + esc(base.name) + (multi ? ' Family' : '') + '</div>' +
            '<div class="r-sub">' + (multi
              ? members.length + ' forms — ' + members.slice(0, 3).map(function (x) { return esc(x.name); }).join(', ') + (members.length > 3 ? '…' : '')
              : esc(base.type)) + '</div></div>' +
            '<span class="r-arrow">\u25B6</span></div>';
        }
      }
      if (!h2) h2 = '<div class="card" style="text-align:center"><div class="hint">No monsters match.</div></div>';
      body.innerHTML = h2;
    }

    chips.onclick = function (e) {
      var t = e.target;
      if (!t.getAttribute || !t.getAttribute('data-f')) return;
      filter.type = t.getAttribute('data-f');
      var cs = chips.querySelectorAll('.chip');
      for (var i = 0; i < cs.length; i++) cs[i].classList.remove('active');
      t.classList.add('active');
      render();
    };
    input.oninput = debounce(function () { filter.q = this.value.trim().toLowerCase(); render(); }, 110);
    render();
  });
};

/* ---------------------------------------------------------- detail */

Views.monster = function (view, id) {
  view.innerHTML = loading();
  DB.ensure(['monsters', 'items', 'quests', 'locations', 'weapons', 'armor', 'decorations']).then(function () {
  id = parseInt(id, 10);
  var m = DB.byId('monsters', id);
  if (!m) { view.innerHTML = '<div class="card">Monster not found.</div>'; return; }

  var h = '';

  /* hero */
  var img = monsterIcon(m);
  h += '<div class="detail-hero">' +
    '<div class="dh-ic slot-ic xl">' + (img ? '<img loading="lazy" decoding="async" src="' + img + '">' : icon('claw')) + '</div>' +
    '<div class="dh-main"><h1>' + esc(m.name) + '</h1>' +
    '<div class="dh-sub"><span>' + esc(m.type) + '</span>' +
    '<span class="sep">\u25C6</span><span>' + esc(m.fam) + ' family</span>' +
    (m.sub ? '<span class="sep">\u25C6</span><span class="gold">Subspecies / Variant</span>' : '') +
    '</div>' +
    '<div style="margin-top:9px">' + MH.favBtn('m', m.id) + '</div>' +
    '</div></div>';

  /* Hunter's Notes — the in-game lore text, ported from Kiranico */
  if (m.desc) {
    h += '<div class="card"><div class="card-title">' + icon('book') + 'Hunter\u2019s Notes</div>' +
      '<p style="font-size:13.5px;line-height:1.7;color:#e0d2b4">' + esc(m.desc) + '</p></div>';
  }

  /* ecology — traits and ailments */
  if (m.trait || m.sign || (m.ail && m.ail.length)) {
    h += '<div class="card"><div class="card-title">' + icon('spark') + 'Ecology</div>';
    if (m.trait) h += '<p style="font-size:13px;line-height:1.6;color:#d9cbb2">' + esc(m.trait) + '</p>';
    if (m.sign) h += '<div class="kv" style="margin-top:6px"><div class="k">Signature</div><div class="v">' + esc(m.sign) + '</div></div>';
    if (m.ail && m.ail.length) h += '<div class="kv" style="margin-top:4px"><div class="k">Ailments</div><div class="v">' + esc(m.ail.join(', ')) + '</div></div>';
    h += '</div>';
  }

  /* family tree — every form of the family, with what it is */
  var forms = [];
  for (var s = 0; s < DB._vals.monsters.length; s++) {
    var x = DB._vals.monsters[s];
    if (x.fam === m.fam) forms.push(x);
  }
  forms.sort(function (a, b) { return a.sub - b.sub || a.id - b.id; });
  if (forms.length > 1) {
    var baseName = forms[0].name;
    var formTag = function (mo) {
      if (!mo.sub) return 'Base form';
      if (/^(Apex|Raging|Savage|Furious|Chaotic|Berserk)\s/.test(mo.name)) return 'Variant \u2014 a boosted individual';
      return mo.name.indexOf(baseName) !== -1 ? 'Subspecies' : 'Related form';
    };
    h += '<div class="card"><div class="card-title">' + icon('claw') + esc(m.fam) + ' Family Tree</div>' +
      '<div class="hint" style="margin-bottom:9px">Every form of the family \u2014 the base monster, its subspecies and variants. Tap one to open its own page.</div>';
    for (var sb = 0; sb < forms.length; sb++) {
      var f2 = forms[sb];
      var here = f2.id === m.id;
      h += '<div class="row' + (here ? ' tree-hit' : '') + '" data-go="#/monster/' + f2.id + '">' +
        slotImg(monsterIcon(f2), '', 'claw') +
        '<div class="r-main"><div class="r-name">' + esc(f2.name) + (here ? ' <span class="gold" style="font-size:11px">\u25C6 THIS MONSTER</span>' : '') + '</div>' +
        '<div class="r-sub">' + formTag(f2) + '</div></div>' +
        '<span class="r-arrow">\u25B6</span></div>';
    }
    h += '</div>';
  }

  /* weakness — star ratings exactly as the game grades them, per state */
  var renderWkBody = null;
  if (m.wk && m.wk.length) {
    var states = [];
    for (var sw = 0; sw < m.wk.length; sw++) {
      if (states.indexOf(m.wk[sw].state) === -1) states.push(m.wk[sw].state);
    }
    h += '<div class="card" id="wk-card"><div class="card-title">' + icon('claw') + 'Weakness &amp; Susceptibility</div>' +
      (states.length > 1 ? '<div class="chip-row" id="wk-states">' + states.map(function (st, i2) {
        return '<span class="chip small' + (i2 === 0 ? ' active' : '') + '" data-st="' + i2 + '">' + esc(st) + '</span>';
      }).join('') + '</div>' : '') +
      '<div id="wk-body"></div></div>';
    renderWkBody = function (idx) {
      var w0 = m.wk[idx];
      var out = '<div class="tbl-wrap"><table class="tbl">' +
        '<tr><th>Element</th><th>Rating</th><th>Ailment</th><th>Rating</th><th>Item</th><th>Rating</th></tr>';
      var rows = [
        ['Fire', 'fire', 'Poison', 'poi', 'Pitfall Trap', 'pit'],
        ['Water', 'water', 'Paralysis', 'par', 'Shock Trap', 'shk'],
        ['Thunder', 'thu', 'Sleep', 'sle', 'Flash Bomb', 'fla'],
        ['Ice', 'ice', '', '', 'Sonic Bomb', 'son'],
        ['Dragon', 'dra', '', '', 'Dung Bomb', 'dun'],
        ['', '', '', '', 'Meat', 'mea']
      ];
      for (var r = 0; r < rows.length; r++) {
        out += '<tr>';
        out += rows[r][0] ? '<td>' + rows[r][0] + '</td><td>' + (w0[rows[r][1]] ? starRow(w0[rows[r][1]], 3) : '<span class="muted small">—</span>') + '</td>'
                          : '<td></td><td></td>';
        out += rows[r][2] ? '<td>' + rows[r][2] + '</td><td>' + (w0[rows[r][3]] ? starRow(w0[rows[r][3]], 2) : '<span class="muted small">—</span>') + '</td>'
                          : '<td></td><td></td>';
        out += rows[r][4] ? '<td>' + rows[r][4] + '</td><td>' + (w0[rows[r][5]] ? starRow(w0[rows[r][5]], 2) : '<span class="muted small">—</span>') + '</td>'
                          : '<td></td><td></td>';
        out += '</tr>';
      }
      out += '</table></div><div class="hint" style="margin-top:8px">Ratings follow the game\u2019s own scale: \u2605\u2605\u2605 for elements, \u2605\u2605 for ailments and items.</div>';
      return out;
    };
  }

  /* hitzones */
  if (m.dmg && m.dmg.length) {
    var hi = {};
    var cols = ['cut', 'imp', 'shot', 'fire', 'water', 'ice', 'thu', 'dra'];
    for (var ci = 0; ci < cols.length; ci++) {
      var best = -1, second = -1;
      for (var di = 0; di < m.dmg.length; di++) {
        var v = m.dmg[di][cols[ci]];
        if (v > best) { second = best; best = v; } else if (v > second) second = v;
      }
      hi[cols[ci]] = { best: best, second: second };
    }
    var hitCell = function (col, val) {
      var cls = '';
      if (val === hi[col].best && val > 0) cls = ' hi';
      else if (val === hi[col].second && val > 0 && hi[col].best !== val) cls = ' hi2';
      return '<td class="num' + cls + '">' + val + '</td>';
    };
    h += '<div class="card"><div class="card-title">' + icon('sword') + 'Damage Hitzones</div>' +
      '<div class="tbl-wrap"><table class="tbl"><tr><th>Body Part</th><th class="num">Cut</th><th class="num">Imp</th><th class="num">Shot</th><th class="num">Fire</th><th class="num">Water</th><th class="num">Ice</th><th class="num">Thnd</th><th class="num">Drgn</th><th class="num">KO</th></tr>';
    for (var d = 0; d < m.dmg.length; d++) {
      var r = m.dmg[d];
      h += '<tr><td>' + esc(r.part) + '</td>' + hitCell('cut', r.cut) + hitCell('imp', r.imp) + hitCell('shot', r.shot) +
        hitCell('fire', r.fire) + hitCell('water', r.water) + hitCell('ice', r.ice) + hitCell('thu', r.thu) + hitCell('dra', r.dra) +
        '<td class="num">' + r.ko + '</td></tr>';
    }
    h += '</table></div><div class="hint" style="margin-top:8px"><span class="gold">Gold</span> = weakest hitzone, <span style="color:#ff9a5e">orange</span> = second weakest. Values are damage multipliers.</div></div>';
  }

  /* statuses */
  if (m.st && m.st.length) {
    h += '<div class="card"><div class="card-title">' + icon('spark') + 'Status Resistances</div>' +
      '<div class="tbl-wrap"><table class="tbl"><tr><th>Ailment</th><th class="num">Initial</th><th class="num">Increase</th><th class="num">Max</th><th class="num">Duration</th><th class="num">Damage</th></tr>';
    for (var s2 = 0; s2 < m.st.length; s2++) {
      var st = m.st[s2];
      h += '<tr><td>' + esc(st.status) + '</td><td class="num">' + st.init + '</td><td class="num">' + st.inc + '</td><td class="num">' + st.max + '</td><td class="num">' + (st.dur || '—') + '</td><td class="num">' + (st.dmg || '—') + '</td></tr>';
    }
    h += '</table></div></div>';
  }

  /* habitats */
  if (m.hab && m.hab.length) {
    h += '<div class="card"><div class="card-title">' + icon('pin') + 'Habitats</div>';
    for (var hb = 0; hb < m.hab.length; hb++) {
      var hh = m.hab[hb];
      h += '<div class="kv"><div class="k">' + MH.locLink(hh.lid) + '</div><div class="v">Starts ' + hh.start +
        ' &middot; Moves ' + esc(hh.move || '?') + ' &middot; Rests ' + hh.rest + '</div></div>';
    }
    h += '</div>';
  }

  /* rewards / carves */
  if (m.rew && m.rew.length) {
    var byRank = { LR: [], HR: [], G: [] };
    for (var rw = 0; rw < m.rew.length; rw++) {
      (byRank[m.rew[rw].rank] = byRank[m.rew[rw].rank] || []).push(m.rew[rw]);
    }
    h += '<div class="card"><div class="card-title">' + icon('bag') + 'Carves &amp; Rewards</div>';
    var ranks = ['LR', 'HR', 'G'];
    for (var ri = 0; ri < ranks.length; ri++) {
      var list = byRank[ranks[ri]];
      if (!list || !list.length) continue;
      h += '<div class="section-h" style="margin:12px 0 8px">' + rankBadge(ranks[ri]) + '<span class="section-h-line"></span></div>';
      var byCond = {};
      var condOrder = [];
      for (var c2 = 0; c2 < list.length; c2++) {
        var cond = list[c2].cond;
        if (!byCond[cond]) { byCond[cond] = []; condOrder.push(cond); }
        byCond[cond].push(list[c2]);
      }
      condOrder.sort();
      for (var co = 0; co < condOrder.length; co++) {
        var items2 = byCond[condOrder[co]];
        h += '<div class="kv"><div class="k" style="width:150px">' + esc(condOrder[co]) + '</div><div class="v">';
        for (var it = 0; it < items2.length; it++) {
          var r2 = items2[it];
          h += MH.itemLink(r2.item) + ' <span class="muted small">' + r2.perc + '%</span>' + (r2.stack > 1 ? ' <span class="muted small">&times;' + r2.stack + '</span>' : '') + '<br>';
        }
        h += '</div></div>';
      }
    }
    h += '</div>';
  }

  /* quests */
  if (m.quests && m.quests.length) {
    h += '<div class="card"><div class="card-title">' + icon('scroll') + 'Appears In ' + m.quests.length + ' Quest' + (m.quests.length > 1 ? 's' : '') + '</div><ul class="row-list">';
    for (var q = 0; q < m.quests.length; q++) {
      var qq = DB.byId('quests', m.quests[q]);
      if (!qq) continue;
      h += '<li class="row" data-go="#/quest/' + qq.id + '"><div class="r-main"><div class="r-name">' + esc(qq.name) + '</div>' +
        '<div class="r-sub">' + qq.hub + ' &middot; ' + starStr(qq.stars) + '</div></div><span class="r-arrow">\u25B6</span></li>';
    }
    h += '</ul></div>';
  }

  view.innerHTML = h;

  /* weakness state tabs + first render */
  var wkBodyEl = document.getElementById('wk-body');
  if (wkBodyEl && renderWkBody) {
    wkBodyEl.innerHTML = renderWkBody(0);
    var stateChips = document.getElementById('wk-states');
    if (stateChips) {
      stateChips.onclick = function (e) {
        var t = e.target;
        if (!t.getAttribute || t.getAttribute('data-st') === null) return;
        var idx = parseInt(t.getAttribute('data-st'), 10);
        var cs = stateChips.querySelectorAll('.chip');
        for (var i = 0; i < cs.length; i++) cs[i].classList.remove('active');
        t.classList.add('active');
        wkBodyEl.innerHTML = renderWkBody(idx);
      };
    }
  }

  MH.bindFavButtons(view);
  });
};
