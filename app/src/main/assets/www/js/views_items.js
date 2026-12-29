/* MH4U Database 2.0 — item, combining, quest & arena views */
'use strict';

Views._itemRow = function (it) {
  var img = itemIcon(it);
  return '<li class="row" data-go="#/item/' + it.id + '">' +
    slotImg(img, '', 'bag') +
    '<div class="r-main"><div class="r-name">' + esc(it.name) + '</div>' +
    '<div class="r-sub">' + esc(it.sub || it.type) + '</div></div>' +
    '<div class="r-side small">R' + it.rar + '</div>' + MH.favBtn('i', it.id) + '</li>';
};

/* shared section switcher: Materials | Combining Book */
function itemsTabs(active) {
  return '<div class="chip-row" style="margin-bottom:11px">' +
    '<span class="chip' + (active === 'items' ? ' active' : '') + '" data-goto="#/items" style="-webkit-flex:1;flex:1;text-align:center;padding:10px;font-size:13px">MATERIALS</span>' +
    '<span class="chip' + (active === 'combining' ? ' active' : '') + '" data-goto="#/combining" style="-webkit-flex:1;flex:1;text-align:center;padding:10px;font-size:13px">COMBINING BOOK</span>' +
    '</div>';
};

/* ============================================================ ITEMS */

Views.items = function (view) {
  view.innerHTML = loading();
  DB.items().then(function (all) {
    /* non-equipment items only; weapons/armor/decos have their own sections */
    var list = [];
    for (var i = 0; i < all.length; i++) {
      if (all[i].type === 'Weapon' || all[i].type === 'Armor' || all[i].type === 'Decoration') continue;
      list.push(all[i]);
    }
    /* the real categories live in the item's type: Ore, Tool, Flesh, Bug,
       Fish, Coin/Ticket … — the sub field is mostly empty */
    var subs = [];
    var subCount = {};
    for (var j = 0; j < list.length; j++) {
      var s = list[j].type || 'Other';
      subCount[s] = (subCount[s] || 0) + 1;
      if (subs.indexOf(s) === -1) subs.push(s);
    }
    subs.sort();

    var filter = { q: '' };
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
        if (!fi.match('sub', it.type || 'Other')) continue;
        if (!fi.match('rar', String(it.rar || 1))) continue;
        if (q && it.name.toLowerCase().indexOf(q) === -1) continue;
        rows.push(it);
      }
      var st = fi.state;
      if (st.sort === 'rarity') rows.sort(function (a, b) { return (b.rar || 1) - (a.rar || 1) || a.name.localeCompare(b.name); });
      else if (st.sort === 'value') rows.sort(function (a, b) { return (b.sell || 0) - (a.sell || 0) || a.name.localeCompare(b.name); });
      else rows.sort(function (a, b) { return a.name.localeCompare(b.name); });
      /* page in blocks so every one of the 7,324 items is reachable:
         240 to start, then Show more keeps appending — nothing is hidden */
      var shown = st.shown || (st.shown = 240);
      var out = '';
      for (var r = 0; r < rows.length && r < shown; r++) out += Views._itemRow(rows[r]);
      var more = rows.length - Math.min(rows.length, shown);
      listEl.innerHTML = '<ul class="row-list">' + (out || '<div class="card"><div class="hint">No matches.</div></div>') + '</ul>' +
        (more > 0 ? '<div class="card hint" id="i-more" style="text-align:center;cursor:pointer;font-weight:700;color:var(--gold)">SHOW ' + Math.min(more, 240) + ' MORE — ' + more + ' item(s) left</div>' : '');
      var moreEl = listEl.querySelector('#i-more');
      if (moreEl) moreEl.onclick = function () { st.shown = shown + 240; render(); };
      fi.count(Math.min(rows.length, shown), list.length);
      MH.bindFavButtons(listEl);
    }

    document.getElementById('it-search').oninput = debounce(function () {
      filter.q = this.value.trim().toLowerCase();
      fi.state.shown = 240;   /* a new query starts a fresh page */
      render();
    }, 110);
    render();
  });
};

/* ---------------------------------------------------------- item detail (Item Trace) */

Views.item = function (view, id) {
  view.innerHTML = loading();
  DB.ensure(['items', 'weapons', 'armor', 'decorations', 'monsters', 'quests', 'locations', 'arena']).then(function () {
  id = parseInt(id, 10);
  var it = DB.byId('items', id);
  if (!it) { view.innerHTML = '<div class="card">Item not found.</div>'; return; }
  var img = itemIcon(it);

  var h = '<div class="detail-hero"><div class="dh-ic">' + (img ? '<img decoding="async" src="' + img + '">' : icon('bag')) + '</div>' +
    '<div class="dh-main"><h1>' + esc(it.name) + '</h1>' +
    '<div class="dh-sub">' + esc(it.sub || it.type) + ' &middot; ' + rarityPips(it.rar) + '</div>' +
    '<div style="margin-top:9px">' + MH.favBtn('i', it.id) + '</div></div></div>';

  var kv = '';
  if (it.carry) kv += '<div class="kv"><div class="k">Carries</div><div class="v">' + it.carry + '</div></div>';
  if (it.buy) kv += '<div class="kv"><div class="k">Buy</div><div class="v">' + it.buy + 'z</div></div>';
  if (it.sell) kv += '<div class="kv"><div class="k">Sell</div><div class="v">' + it.sell + 'z</div></div>';
  if (kv) h += '<div class="card">' + kv + '</div>';

  if (it.desc) h += '<div class="card"><div class="card-title">' + icon('info') + 'Description</div><div class="v" style="font-size:13px;line-height:1.6">' + esc(it.desc) + '</div></div>';

  /* Item Trace: where it comes from and everything it builds into */
  h += '<div class="section-h">' + icon('craft') + 'Item Trace<span class="section-h-line"></span></div>';
  h += '<div id="i-src">' + loading() + '</div>';
  view.innerHTML = h;
  MH.bindFavButtons(view);

  DB.itemSources(id).then(function (src) {
    var out = '';
    /* plain-language summary first: what the item is for, in one or two lines */
    var sum = [];
    var makes = src.builtInto.length;
    if (makes) {
      var kinds = { w: 0, a: 0, d: 0 };
      for (var mk = 0; mk < src.builtInto.length; mk++) {
        var o = src.builtInto[mk].out;
        if (DB.byId('weapons', o)) kinds.w++; else if (DB.byId('armor', o)) kinds.a++; else kinds.d++;
      }
      var bits = [];
      if (kinds.w) bits.push(kinds.w + ' weapon' + (kinds.w > 1 ? 's' : ''));
      if (kinds.a) bits.push(kinds.a + ' armor piece' + (kinds.a > 1 ? 's' : ''));
      if (kinds.d) bits.push(kinds.d + ' decoration' + (kinds.d > 1 ? 's' : ''));
      sum.push('A crafting material: used to make ' + (bits.join(', ') || makes + ' items') + ' (listed below under Built Into).');
    }
    if (src.combos.makes.length) sum.push('Combines into ' + src.combos.makes.slice(0, 3).map(function (c) { return DB.itemName(c.out); }).join(', ') + (src.combos.makes.length > 3 ? ' and ' + (src.combos.makes.length - 3) + ' more' : '') + '.');
    if (src.combos.uses.length) sum.push('Used as an ingredient in ' + src.combos.uses.length + ' combination' + (src.combos.uses.length > 1 ? 's' : '') + '.');
    if (src.monster.length) {
      var best = src.monster.slice(0).sort(function (a, b) { return b.p - a.p; })[0];
      var mnames = [];
      for (var mm2 = 0; mm2 < src.monster.length && mnames.length < 3; mm2++) {
        var mn = DB.byId('monsters', src.monster[mm2].m);
        if (mn && mnames.indexOf(mn.name) === -1) mnames.push(mn.name);
      }
      sum.push('Drops from ' + mnames.join(', ') + ' (best: ' + best.p + '% on ' + best.cond + ', ' + best.rank + ').');
    }
    if (src.gather.length) {
      var gl = [];
      for (var g3 = 0; g3 < src.gather.length; g3++) if (gl.indexOf(src.gather[g3].loc) === -1) gl.push(src.gather[g3].loc);
      sum.push('Gathered in ' + gl.slice(0, 3).join(', ') + (gl.length > 3 ? ' and ' + (gl.length - 3) + ' more locations' : '') + '.');
    }
    if (src.quest.length) sum.push('Quest reward from ' + src.quest.length + ' quest' + (src.quest.length > 1 ? 's' : '') + '.');
    if (src.arena && src.arena.length) sum.push('Arena challenge reward (' + src.arena.length + ' challenges).');
    if (src.wypo.length) sum.push('Traded at the Wyporium.');
    if (src.veggie.length) sum.push('Traded by the Veggie Elder.');
    if (it.type === 'Armor' || it.type === 'Weapon') sum.unshift('This is a piece of equipment: its stats are in the ' + (it.type === 'Armor' ? 'Armory' : 'Weapon Forge') + ', this page lists its sources and uses.');
    if (sum.length) {
      html = '<div class="card"><div class="card-title">' + icon('info') + 'At a glance</div><div class="v" style="font-size:13px;line-height:1.6">' + sum.map(esc).join(' ') + '</div></div>' + html;
    }

    if (src.gather.length) {
      out += '<div class="card"><div class="card-title">' + icon('pin') + 'Where to Gather</div>' +
        '<div class="tbl-wrap"><table class="tbl"><tr><th>Location</th><th>Area</th><th>Site</th><th>Rank</th><th class="num">%</th></tr>';
      for (var g = 0; g < src.gather.length; g++) {
        var gg = src.gather[g];
        out += '<tr><td>' + esc(gg.loc) + '</td><td>' + esc(gg.area) + '</td><td>' + esc(gg.site) + '</td><td>' + rankBadge(gg.rank) + '</td><td class="num">' + MH.pbar(gg.p) + '</td></tr>';
      }
      out += '</table></div></div>';
    }

    if (src.monster.length) {
      out += '<div class="card"><div class="card-title">' + icon('claw') + 'Monster Drops</div><div class="tbl-wrap"><table class="tbl"><tr><th>Monster</th><th>Condition</th><th>Rank</th><th class="num">%</th></tr>';
      var sorted = src.monster.slice(0).sort(function (a, b) { return b.p - a.p; });
      for (var m = 0; m < sorted.length && m < 60; m++) {
        var mm = sorted[m];
        out += '<tr><td>' + MH.monsterLink(mm.m) + '</td><td>' + esc(mm.cond) + '</td><td>' + rankBadge(mm.rank) + '</td><td class="num">' + MH.pbar(mm.p) + '</td></tr>';
      }
      out += '</table></div>' + (src.monster.length > 60 ? '<div class="hint">Top 60 shown by chance.</div>' : '') + '</div>';
    }

    if (src.quest.length) {
      out += '<div class="card"><div class="card-title">' + icon('scroll') + 'Quest Rewards</div><div class="tbl-wrap"><table class="tbl"><tr><th>Quest</th><th>Slot</th><th class="num">%</th></tr>';
      for (var q = 0; q < src.quest.length && q < 40; q++) {
        var qq = src.quest[q];
        out += '<tr><td>' + MH.questLink(qq.q) + '</td><td>' + esc(qq.slot) + '</td><td class="num">' + MH.pbar(qq.p) + '</td></tr>';
      }
      out += '</table></div></div>';
    }

    if (src.arena && src.arena.length) {
      out += '<div class="card"><div class="card-title">' + icon('trophy') + 'Arena Challenges</div><div class="tbl-wrap"><table class="tbl"><tr><th>Challenge</th><th class="num">%</th><th class="num">Stack</th></tr>';
      for (var ar = 0; ar < src.arena.length; ar++) out += '<tr><td><span class="inline-link" data-goto="#/arena/' + src.arena[ar].q + '">' + esc(src.arena[ar].name) + '</span></td><td class="num">' + MH.pbar(src.arena[ar].p) + '</td><td class="num">&times;' + src.arena[ar].stack + '</td></tr>';
      out += '</table></div></div>';
    }
    
    if (src.combos.makes.length || src.combos.uses.length) {
      out += '<div class="card"><div class="card-title">' + icon('craft') + 'Combining</div>';
      for (var c = 0; c < src.combos.makes.length; c++) {
        var cm = src.combos.makes[c];
        out += '<div class="kv"><div class="k">Recipe</div><div class="v">' + MH.itemLink(cm.a) + ' + ' + MH.itemLink(cm.b) +
          ' &rarr; <span class="gold">&times;' + (cm.mn === cm.mx ? cm.mn : cm.mn + '\u2013' + cm.mx) + '</span> <span class="muted small">' + cm.p + '%</span></div></div>';
      }
      for (var u = 0; u < src.combos.uses.length && u < 12; u++) {
        var cu = src.combos.uses[u];
        out += '<div class="kv"><div class="k">Used in</div><div class="v">' + MH.itemLink(cu.a) + ' + ' + MH.itemLink(cu.b) + ' &rarr; ' + MH.itemLink(cu.out) + '</div></div>';
      }
      out += '</div>';
    }

    if (src.wypo.length) {
      out += '<div class="card"><div class="card-title">' + icon('swap') + 'Wyporium Trade</div>';
      for (var w = 0; w < src.wypo.length; w++) {
        out += '<div class="kv"><div class="k">Trade in</div><div class="v">' + MH.itemLink(src.wypo[w].in) + ' &rarr; this <span class="muted small">(quest unlock)</span></div></div>';
      }
      out += '</div>';
    }

    if (src.veggie.length) {
      out += '<div class="card"><div class="card-title">' + icon('carrot') + 'Veggie Elder Trade</div>';
      for (var v = 0; v < src.veggie.length; v++) {
        out += '<div class="kv"><div class="k">Offer</div><div class="v">' + MH.itemLink(src.veggie[v].offer) + ' &rarr; this &middot; ' + MH.locName(src.veggie[v].loc) + '</div></div>';
      }
      out += '</div>';
    }

    /* what this item builds into */
    DB.builtInto(id).then(function (uses) {
      var equipment = [], mats = [];
      for (var i = 0; i < uses.length; i++) {
        var u = uses[i];
        var w = DB.byId('weapons', u.out);
        var a = DB.byId('armor', u.out);
        var d = null, decos = DB._vals.decorations || [];
        for (var dd = 0; dd < decos.length; dd++) if (decos[dd].id === u.out) d = decos[dd];
        if (w) equipment.push({ name: w.name, go: '#/weapon/' + w.id, q: u.q, t: u.t });
        else if (a) equipment.push({ name: a.name, go: '#/armor-piece/' + a.id, q: u.q, t: u.t });
        else if (d) equipment.push({ name: d.name, go: '#/item/' + d.id, q: u.q, t: u.t });
        else mats.push(u);
      }
      var html = '';
      if (equipment.length) {
        html += '<div class="card"><div class="card-title">' + icon('anvil') + 'Used to Craft</div><ul class="row-list">';
        for (var e = 0; e < equipment.length && e < 30; e++) {
          html += '<li class="row" data-go="' + equipment[e].go + '"><div class="r-main"><div class="r-name">' + esc(equipment[e].name) + '</div>' +
            '<div class="r-sub">' + (equipment[e].t === 'Improve' ? 'Upgrade' : 'Create') + ' &middot; needs &times;' + equipment[e].q + '</div></div><span class="r-arrow">\u25B6</span></li>';
        }
        html += '</ul>' + (equipment.length > 30 ? '<div class="hint">30 of ' + equipment.length + ' shown.</div>' : '') + '</div>';
      }
      var box = document.getElementById('i-src');
      if (!html && !out) {
        var HINT = {
          'Flesh': 'No monster in MH4U drops this material. It is left over from the game data (the monster it is named after is not in this game) or belongs to a downloadable quest.',
          'Scrap': 'Palico scrap. Made at the Palico ranch by handing monster materials to the scrap trader; used to forge Palico weapons and armour.',
          'Decoration': 'A decoration that is neither crafted nor sold. Relic decorations come already socketed in Guild Quest relic gear and cannot be removed.',
          'Coin/Ticket': 'A coin or ticket handed out by specific event, arena or downloadable quests.',
          'Book': 'A Hunter\u2019s Notes entry: filled in by hunting that monster, not something you carry.',
          'Armor': 'An armour piece. The Armory shows the piece with its defence, resistances and skills.',
          'Supply': 'A supply item: it appears in the quest box of specific quests.',
          'Wystone': 'Wystones are issued by the Artefact Messenger in Dundorma once the Frenzy investigation begins.',
          'Tool': 'A tool or device used by quest scripts and facilities.',
          'Ore': 'Mined ore with no recorded gathering spot in this database; check the mining points of high-rank and G-rank areas.',
          'Fish': 'Fish with no recorded spot in this database; try fishing points at the locations the name suggests.'
        };
        out = '<div class="card"><div class="card-title">' + icon('info') + 'How to get it</div><div class="v" style="font-size:13px;line-height:1.6">' +
          (HINT[it.type] || 'No recorded source in this database: it may be a supply, account or downloadable item.') + '</div></div>';
      }
      box.innerHTML = html + out;
      
    });
  });
  });
};

/* ============================================================ COMBINING */

Views.combining = function (view) {
  view.innerHTML = loading();
  all([DB.load('combining'), DB.items()]).then(function () {
    var combos = DB._vals.combining;
    var h = itemsTabs('combining') +
      '<div class="searchbar">' + icon('search') + '<input id="cb-search" placeholder="Search by result or ingredient…"></div>' +
      '<div class="hint" style="margin-bottom:10px">Success rates below are the base chance. Carrying Books of Combos raises them.</div>' +
      '<div id="cb-list"></div>';
    view.innerHTML = h;
    var listEl = document.getElementById('cb-list');
    function render(q) {
      var out = '<div class="card"><div class="tbl-wrap"><table class="tbl"><tr><th>Ingredient A</th><th>Ingredient B</th><th>Result</th><th class="num">Amount</th><th class="num">Success</th></tr>';
      var n = 0;
      for (var i = 0; i < combos.length; i++) {
        var c = combos[i];
        if (q) {
          var names = DB.itemName(c.a).toLowerCase() + ' ' + DB.itemName(c.b).toLowerCase() + ' ' + DB.itemName(c.out).toLowerCase();
          if (names.indexOf(q) === -1) continue;
        }
        n++;
        if (n > 300) break;
        out += '<tr><td>' + MH.itemLink(c.a) + '</td><td>' + MH.itemLink(c.b) + '</td><td>' + MH.itemLink(c.out) + '</td>' +
          '<td class="num">' + (c.mn === c.mx ? c.mn : c.mn + '\u2013' + c.mx) + '</td><td class="num">' + MH.pbar(c.p) + '</td></tr>';
      }
      out += '</table></div></div>';
      if (!n) out = '<div class="card"><div class="hint">No combos match.</div></div>';
      listEl.innerHTML = out;
    }
    document.getElementById('cb-search').oninput = debounce(function () { render(this.value.trim().toLowerCase()); }, 110);
    render('');
  });
};

/* ============================================================ QUESTS — organized like the original app */

var QUEST_HUBS = [
  ['Caravan', 'Caravan (Story)'],
  ['Guild', 'Guild Hall'],
  ['Event', 'Event Quests'],
  ['Arena', 'Arena Quests']
];

Views.quests = function (view) {
  view.innerHTML = loading();
  DB.ensure(['quests', 'items', 'monsters', 'locations', 'arena']).then(function () {
    var quests = DB._vals.quests;
    var arena = DB._vals.arena;
    var locs = DB._vals.locations;
    var mons = DB._vals.monsters.filter(function (m) { return m.cls === 'Boss'; });
    var filter = { hub: 'Caravan', q: '', rank: 'all', stars: 'all', loc: 'all', target: 'all', type: 'all' };

    var h = '<div class="searchbar">' + icon('search') + '<input id="q-search" placeholder="Search quests…"></div>' +
      '<div class="chip-row" id="q-hubs">';
    for (var i = 0; i < QUEST_HUBS.length; i++) {
      h += '<span class="chip' + (i === 0 ? ' active' : '') + '" data-h="' + QUEST_HUBS[i][0] + '">' + QUEST_HUBS[i][1] + '</span>';
    }
    h += '</div><div class="q-selects" id="q-selects"></div><div id="q-list"></div>';
    view.innerHTML = h;
    var listEl = document.getElementById('q-list');
    var selEl = document.getElementById('q-selects');

    /* Caravan 1-6 stars are still low rank; the guild hall splits at 3 and 7 */
    function qTier(q) {
      if (q.hub === 'Caravan') return (q.stars || 1) <= 6 ? 'lr' : 'hr';
      if (q.hub === 'Guild') return (q.stars || 1) <= 3 ? 'lr' : ((q.stars || 1) <= 7 ? 'hr' : 'g');
      return 'ev';
    }
    function rankLabel(hub, stars) {
      if (hub === 'Caravan') return stars <= 6 ? 'Low Rank' : 'High Rank';
      if (hub === 'Guild') return stars <= 3 ? 'Low Rank (HR1-3)' : (stars <= 7 ? 'High Rank (HR4-7)' : 'G Rank');
      return 'Event';
    }
    function starTitle(hub, stars) {
      var lbl = rankLabel(hub, stars);
      if (hub === 'Guild' && stars >= 8) return 'G\u2605' + (stars - 7) + ' &nbsp;' + lbl;
      var out = '';
      for (var i = 0; i < stars; i++) out += '\u2605';
      return out + ' &nbsp;' + lbl;
    }
    function sel(id, label, options, value) {
      var o = '<select id="' + id + '" class="qsel"><option value="all">' + label + ': ALL</option>';
      for (var i = 0; i < options.length; i++) o += '<option value="' + esc(options[i].v) + '"' + (String(options[i].v) === String(value) ? ' selected' : '') + '>' + label + ': ' + esc(options[i].label) + (options[i].n != null ? ' (' + options[i].n + ')' : '') + '</option>';
      return o + '</select>';
    }
    function targetsOf(q) {
      var out = [];
      for (var i = 0; i < q.mons.length; i++) if (mons.some(function (m) { return m.id === q.mons[i].id; })) out.push(q.mons[i].id);
      return out;
    }
    /* the drop-downs are rebuilt for the hub, with live counts */
    function buildSelects() {
      var pool = quests.filter(function (q) { return q.hub === filter.hub && q.name; });
      var nRank = { lr: 0, hr: 0, g: 0 }, nStars = {}, nLoc = {}, nTarget = {}, nType = { Key: 0, Urgent: 0, Normal: 0 };
      var i, j;
      for (i = 0; i < pool.length; i++) {
        nRank[qTier(pool[i])]++;
        nStars[pool[i].stars] = (nStars[pool[i].stars] || 0) + 1;
        nLoc[pool[i].loc] = (nLoc[pool[i].loc] || 0) + 1;
        nType[pool[i].type === 'Key' || pool[i].type === 'Urgent' ? pool[i].type : 'Normal']++;
        var tg = targetsOf(pool[i]);
        for (j = 0; j < tg.length; j++) nTarget[tg[j]] = (nTarget[tg[j]] || 0) + 1;
      }
      if (filter.hub === 'Arena') { selEl.innerHTML = ''; return; }
      var stars = Object.keys(nStars).map(Number).sort(function (a, b) { return a - b; });
      var locOpts = [];
      for (i = 0; i < locs.length; i++) if (nLoc[locs[i].id]) locOpts.push({ v: locs[i].id, label: locs[i].name, n: nLoc[locs[i].id] });
      var tgtOpts = mons.filter(function (m) { return nTarget[m.id]; }).map(function (m) { return { v: m.id, label: m.name, n: nTarget[m.id] }; });
      selEl.innerHTML =
        sel('q-rank', 'RANK', [{ v: 'lr', label: 'Low Rank', n: nRank.lr }, { v: 'hr', label: 'High Rank', n: nRank.hr }, { v: 'g', label: 'G Rank', n: nRank.g }], filter.rank) +
        sel('q-stars', 'STARS', stars.map(function (s) { return { v: s, label: starTitle(filter.hub, s).replace(/&nbsp;/g, ' '), n: nStars[s] }; }), filter.stars) +
        sel('q-loc', 'LOCATION', locOpts, filter.loc) +
        sel('q-target', 'TARGET', tgtOpts, filter.target) +
        sel('q-type', 'TYPE', [{ v: 'Key', label: 'Key quests', n: nType.Key }, { v: 'Urgent', label: 'Urgent quests', n: nType.Urgent }, { v: 'Normal', label: 'Normal quests', n: nType.Normal }], filter.type) +
        '<span class="chip small" id="q-expand">EXPAND ALL</span><span class="chip small" id="q-collapse">COLLAPSE ALL</span>';
      ['q-rank', 'q-stars', 'q-loc', 'q-target', 'q-type'].forEach(function (id) {
        document.getElementById(id).onchange = function () {
          filter[id.slice(2)] = this.value;
          render();
        };
      });
      document.getElementById('q-expand').onclick = function () {
        var closed = MH.state.qclosed || (MH.state.qclosed = {});
        for (var k in closed) delete closed[k];
        MH.save(); render();
      };
      document.getElementById('q-collapse').onclick = function () {
        MH.state.qclosed = {};
        for (var i = 0; i < quests.length; i++) if (quests[i].hub === filter.hub) MH.state.qclosed[filter.hub + '-' + quests[i].stars] = 1;
        MH.save(); render();
      };
    }

    function render() {
      if (filter.hub === 'Arena') {
        var out = '<div class="hint" style="margin-bottom:10px">Preset-gear challenges with fixed rewards and completion ranks.</div>';
        for (var a = 0; a < arena.length; a++) {
          var aq = arena[a];
          out += '<div class="card" style="padding:10px" data-go="#/arena/' + aq.id + '">' +
            '<div style="display:-webkit-flex;display:flex;-webkit-align-items:center;align-items:center">' +
            '<div class="r-main"><div class="r-name">' + esc(aq.name) + '</div>' +
            '<div class="r-sub">' + esc(aq.goal || '') + (aq.loc ? ' &middot; ' + esc(aq.loc) : '') + '</div></div>' +
            '<span class="badge hr">' + aq.ppl + 'P</span><span class="r-arrow">\u25B6</span></div></div>';
        }
        listEl.innerHTML = out;
        return;
      }
      var list = [], total = 0, i;
      for (i = 0; i < quests.length; i++) {
        var q0 = quests[i];
        if (q0.hub !== filter.hub || !q0.name) continue;
        total++;
        if (filter.rank !== 'all' && qTier(q0) !== filter.rank) continue;
        if (filter.stars !== 'all' && String(q0.stars) !== String(filter.stars)) continue;
        if (filter.loc !== 'all' && String(q0.loc) !== String(filter.loc)) continue;
        if (filter.type !== 'all' && (q0.type === 'Key' || q0.type === 'Urgent' ? q0.type : 'Normal') !== filter.type) continue;
        if (filter.target !== 'all' && targetsOf(q0).indexOf(parseInt(filter.target, 10)) === -1) continue;
        if (filter.q) {
          var hay = q0.name.toLowerCase() + ' ' + (q0.goal || '').toLowerCase();
          if (hay.indexOf(filter.q) === -1) continue;
        }
        list.push(q0);
      }
      /* group quests under their star rank; groups start folded unless a
         search or filter is active, so the board never becomes one long scroll */
      var byStars = {};
      for (var j = 0; j < list.length; j++) {
        var st = list[j].stars || 1;
        if (!byStars[st]) byStars[st] = [];
        byStars[st].push(list[j]);
      }
      var starKeys = [];
      for (var k in byStars) starKeys.push(parseInt(k, 10));
      starKeys.sort(function (a, b) { return a - b; });
      var filtered = filter.q || filter.rank !== 'all' || filter.stars !== 'all' || filter.loc !== 'all' || filter.target !== 'all' || filter.type !== 'all';
      var closed = MH.state.qclosed || (MH.state.qclosed = {});
      var out2 = '<div class="hint" style="margin:0 0 6px">Showing <b>' + list.length + '</b> of ' + total + ' ' + esc(filter.hub) + ' quests</div>';
      for (var sk = 0; sk < starKeys.length; sk++) {
        var group = byStars[starKeys[sk]];
        var keyCount = 0, urgentCount = 0;
        for (var g2 = 0; g2 < group.length; g2++) {
          if (group[g2].type === 'Key') keyCount++;
          if (group[g2].type === 'Urgent') urgentCount++;
        }
        var gkey = filter.hub + '-' + starKeys[sk];
        var isClosed = filtered ? !!closed[gkey] : (closed[gkey] === undefined ? true : !!closed[gkey]);
        out2 += '<div class="section-h qg-toggle" data-gkey="' + gkey + '" style="margin:14px 0 8px;cursor:pointer">' +
          '<span style="display:inline-block;width:14px;color:#b09a72">' + (isClosed ? '\u25B6' : '\u25BC') + '</span>' +
          starTitle(filter.hub, starKeys[sk]) +
          '<span class="muted small" style="margin-left:6px">' + group.length + '</span>' +
          '<span class="section-h-line"></span></div>';
        if (isClosed) continue;
        out2 += '<ul class="row-list">';
        for (var l = 0; l < group.length; l++) {
          var q = group[l];
          out2 += '<li class="row" data-go="#/quest/' + q.id + '">' +
            '<div class="r-main"><div class="r-name">' + esc(q.name) + '</div>' +
            '<div class="r-sub">' + esc(q.goal || '') + (q.hr ? ' &middot; <span class="gold">needs HR' + q.hr + '</span>' : '') + '</div></div>' +
            '<div class="r-side">' +
            (q.type === 'Key' ? '<span class="badge key">Key</span>' : '') +
            (q.type === 'Urgent' ? '<span class="badge urgent">Urgent</span>' : '') +
            '</div><span class="r-arrow">\u25B6</span></li>';
        }
        out2 += '</ul>';
        if (keyCount + urgentCount > 0) {
          out2 += '<div class="card" style="padding:8px 12px;margin-top:4px"><div class="hint">' + group.length + ' quests &middot; ' +
            keyCount + ' key' + (keyCount === 1 ? '' : 's') + ' &middot; ' + urgentCount + ' urgent</div></div>';
        }
      }
      if (!starKeys.length) out2 = '<div class="card"><div class="hint">No quests match these filters.</div></div>';
      listEl.innerHTML = out2;
      var heads = listEl.querySelectorAll('.qg-toggle');
      for (var h2 = 0; h2 < heads.length; h2++) {
        heads[h2].onclick = function (e) {
          e.stopPropagation();
          var k = this.getAttribute('data-gkey');
          MH.state.qclosed[k] = !MH.state.qclosed[k];
          MH.save();
          render();
        };
      }
    }

    buildSelects();
    render();
    document.getElementById('q-hubs').onclick = function (e) {
      var t = e.target;
      if (!t.getAttribute || !t.getAttribute('data-h')) return;
      filter.hub = t.getAttribute('data-h');
      filter.stars = 'all';
      var cs = this.querySelectorAll('.chip');
      for (var i = 0; i < cs.length; i++) cs[i].classList.remove('active');
      t.classList.add('active');
      buildSelects();
      render();
    };
    document.getElementById('q-search').oninput = debounce(function () { filter.q = this.value.trim().toLowerCase(); render(); }, 110);
  });
};

/* ---------------------------------------------------------- arena quest detail */

Views.arenaQuest = function (view, id) {
  view.innerHTML = loading();
  DB.ensure(['arena', 'items', 'locations']).then(function () {
    id = parseInt(id, 10);
    var arena = DB._vals.arena;
    var a = null;
    for (var i = 0; i < arena.length; i++) if (arena[i].id === id) a = arena[i];
    if (!a) { view.innerHTML = '<div class="card">Arena quest not found.</div>'; return; }
    var h = '<div class="card" style="margin-top:2px"><h1 style="font-family:Georgia,serif;font-size:21px;color:#f1dfb2;font-weight:800">' + esc(a.name) + '</h1></div>';
    h += '<div class="card"><div class="card-title">' + icon('trophy') + 'Challenge</div>';
    if (a.goal) h += '<div class="kv"><div class="k">Goal</div><div class="v">' + esc(a.goal) + '</div></div>';
    if (a.loc) h += '<div class="kv"><div class="k">Location</div><div class="v">' + esc(a.loc) + '</div></div>';
    h += '<div class="kv"><div class="k">Participants</div><div class="v">' + a.ppl + '</div></div>' +
      '<div class="kv"><div class="k">Reward</div><div class="v">' + a.z + 'z</div></div>';
    if (a.t && (a.t.s || a.t.a || a.t.b)) {
      h += '<div class="kv"><div class="k">Target times</div><div class="v">S: ' + esc(a.t.s || '—') + ' &middot; A: ' + esc(a.t.a || '—') + ' &middot; B: ' + esc(a.t.b || '—') + '</div></div>';
    }
    h += '</div>';
    if (a.rew.length) {
      h += '<div class="card"><div class="card-title">' + icon('bag') + 'Rewards</div>' +
        '<div class="tbl-wrap"><table class="tbl"><tr><th>Item</th><th class="num">%</th><th class="num">Stack</th></tr>';
      for (var r = 0; r < a.rew.length; r++) {
        h += '<tr><td>' + MH.itemLink(a.rew[r].item) + '</td><td class="num">' + MH.pbar(a.rew[r].p) + '</td><td class="num">&times;' + a.rew[r].stack + '</td></tr>';
      }
      h += '</table></div></div>';
    }
    view.innerHTML = h;
  });
};

/* ---------------------------------------------------------- quest detail */

Views.quest = function (view, id) {
  view.innerHTML = loading();
  DB.ensure(['quests', 'items', 'monsters', 'locations']).then(function () {
  id = parseInt(id, 10);
  var q = DB.byId('quests', id);
  if (!q) { view.innerHTML = '<div class="card">Quest not found.</div>'; return; }
  var h = '';

  h += '<div class="card" style="margin-top:2px"><h1 style="font-family:Georgia,serif;font-size:21px;color:#f1dfb2;font-weight:800">' + esc(q.name) + '</h1>' +
    '<div class="dh-sub" style="margin-top:6px">' + q.hub + ' &middot; ' + starStr(q.stars) +
    (q.type !== 'Normal' ? ' &middot; <span class="badge ' + q.type.toLowerCase() + '">' + q.type.toUpperCase() + '</span>' : '') + '</div></div>';

  h += '<div class="card"><div class="card-title">' + icon('scroll') + 'Details</div>';
  if (q.goal) h += '<div class="kv"><div class="k">Goal</div><div class="v">' + esc(q.goal) + '</div></div>';
  if (q.sub) h += '<div class="kv"><div class="k">Sub-goal</div><div class="v">' + esc(q.sub) + '</div></div>';
  if (q.loc) h += '<div class="kv"><div class="k">Location</div><div class="v">' + MH.locLink(q.loc) + '</div></div>';
  h += '<div class="kv"><div class="k">Time / Fee</div><div class="v">' + q.time + ' min &middot; ' + q.fee + 'z</div></div>' +
    '<div class="kv"><div class="k">Reward</div><div class="v">' + q.z + 'z &middot; ' + q.hrp + ' HRP</div></div>';
  if (q.subz) h += '<div class="kv"><div class="k">Sub Reward</div><div class="v">' + q.subz + 'z &middot; ' + q.subhrp + ' HRP</div></div>';
  if (q.hr) h += '<div class="kv"><div class="k">Hunter Rank</div><div class="v gold">This quest only appears once the hunter reaches HR ' + q.hr + '.</div></div>';
  h += '</div>';

  if (q.mons.length) {
    h += '<div class="card"><div class="card-title">' + icon('claw') + 'Monsters</div>' +
      '<div class="hint" style="margin:-4px 0 6px">A number after a name is how many of that monster the quest fields. Unstable monsters are visitors that may or may not show up.</div><ul class="row-list">';
    for (var mm = 0; mm < q.mons.length; mm++) {
      var mst = DB.byId('monsters', q.mons[mm].id);
      if (!mst) continue;
      var many = q.mons[mm].n > 1 ? ' <span class="muted">&times;' + q.mons[mm].n + '</span>' : '';
      h += '<li class="row" data-go="#/monster/' + mst.id + '">' +
        slotImg(monsterIcon(mst), '', 'claw') +
        '<div class="r-main"><div class="r-name">' + esc(mst.name) + many + '</div>' +
        '<div class="r-sub">' + esc(mst.type) + (mst.cls === 'Minion' ? ' &middot; Small' : '') + '</div></div>' +
        (q.mons[mm].uns === 'yes' ? '<span class="badge unstable">Unstable</span>' : '') + '<span class="r-arrow">\u25B6</span></li>';
    }
    h += '</ul></div>';
  }

  if (q.rew.length) {
    h += '<div class="card"><div class="card-title">' + icon('bag') + 'Rewards</div>';
    var slots = {};
    for (var r = 0; r < q.rew.length; r++) {
      var s = q.rew[r].slot;
      if (!slots[s]) slots[s] = [];
      slots[s].push(q.rew[r]);
    }
    var order = ['A', 'B', 'Sub'];
    var slotName = { A: 'Main Rewards \u2014 Slot A', B: 'Main Rewards \u2014 Slot B', Sub: 'Sub-goal Rewards' };
    for (var so = 0; so < order.length; so++) {
      var list = slots[order[so]];
      if (!list) continue;
      h += '<div class="section-h" style="margin:8px 0 6px">' + slotName[order[so]] + '<span class="section-h-line"></span></div>' +
        '<div class="tbl-wrap"><table class="tbl"><tr><th>Item</th><th class="num">%</th><th class="num">Stack</th></tr>';
      list.sort(function (a, b) { return b.p - a.p; });
      for (var l = 0; l < list.length; l++) {
        h += '<tr><td>' + MH.itemLink(list[l].item) + '</td><td class="num">' + MH.pbar(list[l].p) + '</td><td class="num">&times;' + list[l].stack + '</td></tr>';
      }
      h += '</table></div>';
    }
    h += '</div>';
  }

  /* what the supply box hands out at the start of the quest */
  if (q.box && q.box.length) {
    h += '<div class="card"><div class="card-title">' + icon('pot') + 'Quest Box</div>' +
      '<div class="hint" style="margin:-4px 0 6px">Supplies in the box at the start. Each hunter takes their own.</div><ul class="row-list">';
    for (var bx = 0; bx < q.box.length; bx++) {
      var bi = DB.byId('items', q.box[bx].item);
      h += '<li class="row" data-go="#/item/' + q.box[bx].item + '">' + slotImg(bi ? itemIcon(bi) : null, '', 'pot') +
        '<div class="r-main"><div class="r-name">' + (bi ? esc(bi.name) : 'Item ' + q.box[bx].item) + '</div></div>' +
        '<div class="r-side"><span class="badge">&times;' + q.box[bx].qty + '</span></div><span class="r-arrow">\u25B6</span></li>';
    }
    h += '</ul></div>';
  }

  if (q.pre.length) {
    h += '<div class="card"><div class="card-title">' + icon('up') + 'Unlocked By</div><ul class="row-list">';
    for (var p = 0; p < q.pre.length; p++) {
      var pq = DB.byId('quests', q.pre[p]);
      if (!pq) continue;
      h += '<li class="row" data-go="#/quest/' + pq.id + '"><div class="r-main"><div class="r-name">' + esc(pq.name) + '</div>' +
        '<div class="r-sub">' + pq.hub + ' ' + starStr(pq.stars) + '</div></div><span class="r-arrow">\u25B6</span></li>';
    }
    h += '</ul></div>';
  }

  /* who unlocks this */
  var unlockers = [];
  var allQ = DB._vals.quests;
  for (var uq = 0; uq < allQ.length; uq++) {
    if (allQ[uq].pre && allQ[uq].pre.indexOf(q.id) !== -1) unlockers.push(allQ[uq]);
  }
  if (unlockers.length) {
    h += '<div class="card"><div class="card-title">' + icon('down') + 'Unlocks</div><ul class="row-list">';
    for (var uu = 0; uu < unlockers.length; uu++) {
      h += '<li class="row" data-go="#/quest/' + unlockers[uu].id + '"><div class="r-main"><div class="r-name">' + esc(unlockers[uu].name) + '</div>' +
        '<div class="r-sub">' + unlockers[uu].hub + ' ' + starStr(unlockers[uu].stars) + '</div></div><span class="r-arrow">\u25B6</span></li>';
    }
    h += '</ul></div>';
  }

  view.innerHTML = h;
  });
};
