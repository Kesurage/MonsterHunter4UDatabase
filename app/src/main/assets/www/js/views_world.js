/* MH4U Database — world views: skills, locations, kitchen, horns, trades */
'use strict';

/* ============================================================ SKILLS */

Views.skills = function (view) {
  view.innerHTML = loading();
  DB.skills().then(function (skills) {
    var h = '<div class="searchbar">' + icon('search') + '<input id="sk-search" placeholder="Search skills…"></div><div id="sk-list"></div>';
    view.innerHTML = h;
    var listEl = document.getElementById('sk-list');
    function render(q) {
      var out = '<ul class="row-list">';
      for (var i = 0; i < skills.length; i++) {
        if (q) {
          var hay = skills[i].name.toLowerCase();
          for (var s = 0; s < skills[i].sk.length; s++) hay += ' ' + skills[i].sk[s].name.toLowerCase();
          if (hay.indexOf(q) === -1) continue;
        }
        var active = skills[i].sk[skills[i].sk.length - 1];
        out += '<li class="row" data-go="#/skill/' + skills[i].id + '">' +
          '<div class="r-ic">' + icon('spark') + '</div>' +
          '<div class="r-main"><div class="r-name">' + esc(skills[i].name) + '</div>' +
          '<div class="r-sub">' + esc(active ? active.name : '') + '</div></div><span class="r-arrow">\u25B6</span></li>';
      }
      out += '</ul>';
      listEl.innerHTML = out;
      bindRows(listEl);
    }
    document.getElementById('sk-search').oninput = debounce(function () { render(this.value.trim().toLowerCase()); });
    render('');
  });
};

Views.skill = function (view, id) {
  id = parseInt(id, 10);
  var t = DB.byId('skills', id);
  if (!t) { view.innerHTML = '<div class="card">Skill tree not found.</div>'; return; }
  var h = '<div class="card" style="margin-top:2px"><h1 style="font-size:22px;color:#f1dfb2;font-weight:800">' + esc(t.name) + '</h1></div>';

  h += '<div class="card"><div class="card-title">' + icon('spark') + 'Activation Thresholds</div>' +
    '<div class="tbl-wrap"><table class="tbl"><tr><th class="num">Pts</th><th>Skill</th><th>Effect</th></tr>';
  for (var i = 0; i < t.sk.length; i++) {
    h += '<tr><td class="num"><b class="gold">' + t.sk[i].pts + '</b></td><td>' + esc(t.sk[i].name) + '</td><td class="small">' + esc(t.sk[i].desc || '') + '</td></tr>';
  }
  h += '</table></div></div>';

  /* armor + decoration sources */
  view.innerHTML = h + '<div id="sk-src">' + loading() + '</div>';
  all([DB.armor(), DB.load('decorations')]).then(function () {
    var armor = DB._vals.armor, decos = DB._vals.decorations;
    var aOut = '', dOut = '';
    var aCount = 0, dCount = 0;
    for (var a = 0; a < armor.length; a++) {
      for (var s = 0; s < armor[a].skills.length; s++) {
        if (armor[a].skills[s].tree === t.name) {
          aCount++;
          aOut += '<li class="row" data-go="#/armor-piece/' + armor[a].id + '">' +
            '<div class="r-ic"><img loading="lazy" decoding="async" src="' + armorIcon(armor[a]) + '"></div>' +
            '<div class="r-main"><div class="r-name">' + esc(armor[a].name) + '</div><div class="r-sub">' + armor[a].slot + ' &middot; R' + armor[a].rar + '</div></div>' +
            '<div class="r-side gold">+' + armor[a].skills[s].pts + '</div></li>';
        }
      }
    }
    for (var d = 0; d < decos.length; d++) {
      for (var s2 = 0; s2 < decos[d].skills.length; s2++) {
        if (decos[d].skills[s2].tree === t.name) {
          dCount++;
          dOut += '<li class="row" data-go="#/item/' + decos[d].id + '">' +
            '<div class="r-ic">' + icon('craft') + '</div>' +
            '<div class="r-main"><div class="r-name">' + esc(decos[d].name) + '</div><div class="r-sub">' + slotsDots(decos[d].slots) + '</div></div>' +
            '<div class="r-side gold">+' + decos[d].skills[s2].pts + '</div></li>';
        }
      }
    }
    var box = document.getElementById('sk-src');
    var out = '';
    if (aCount) out += '<div class="card"><div class="card-title">' + icon('shield') + 'Found on ' + aCount + ' Armor Pieces</div><ul class="row-list">' + aOut + '</ul></div>';
    if (dCount) out += '<div class="card"><div class="card-title">' + icon('craft') + 'Decorations</div><ul class="row-list">' + dOut + '</ul></div>';
    if (!out) out = '<div class="card"><div class="hint">No gear sources — likely a food or support skill.</div></div>';
    box.innerHTML = out;
    bindRows(box);
  });
};

/* ============================================================ LOCATIONS */

Views.locations = function (view) {
  DB.locations().then(function (locs) {
    var h = '<div class="section-h">' + icon('pin') + 'Locations</div><div class="m-grid">';
    for (var i = 0; i < locs.length; i++) {
      h += '<div class="m-card" style="max-width:50%" data-go="#/location/' + locs[i].id + '">' +
        (locs[i].map ? '<img loading="lazy" decoding="async" class="m-ic" src="icons_location/' + locs[i].map.replace('.png', '_mini.png') + '" style="object-fit:cover;border-radius:8px">' : icon('pin')) +
        '<div class="m-name" style="margin-top:8px">' + esc(locs[i].name) + '</div></div>';
    }
    h += '</div>';
    view.innerHTML = h;
    var cards = view.querySelectorAll('.m-card');
    for (var c = 0; c < cards.length; c++) {
      cards[c].onclick = function () { MH.go('#/location/' + this.getAttribute('data-go').split('/')[2]); };
    }
  });
};

Views.location = function (view, id) {
  view.innerHTML = loading();
  DB.ensure(['locations', 'items', 'monsters']).then(function () {
  id = parseInt(id, 10);
  var l = DB.byId('locations', id);
  if (!l) { view.innerHTML = '<div class="card">Location not found.</div>'; return; }
  var h = '<div class="card map-box" style="margin-top:2px"><h1 style="font-size:22px;color:#f1dfb2;font-weight:800;margin-bottom:12px">' + esc(l.name) + '</h1>' +
    (l.map ? '<img loading="lazy" decoding="async" src="icons_location/' + l.map + '">' : '') + '</div>';

  if (l.hab.length) {
    h += '<div class="card"><div class="card-title">' + icon('claw') + 'Monsters Here</div><ul class="row-list">';
    var sorted = l.hab.slice(0).sort(function (a, b) {
      var ma = DB.byId('monsters', a.m), mb = DB.byId('monsters', b.m);
      if (!ma || !mb) return 0;
      return ma.cls === mb.cls ? ma.name.localeCompare(mb.name) : (ma.cls === 'Boss' ? -1 : 1);
    });
    for (var i = 0; i < sorted.length; i++) {
      var m = DB.byId('monsters', sorted[i].m);
      if (!m) continue;
      h += '<li class="row" data-go="#/monster/' + m.id + '">' +
        '<div class="r-ic">' + (monsterIcon(m) ? '<img loading="lazy" decoding="async" src="' + monsterIcon(m) + '">' : icon('claw')) + '</div>' +
        '<div class="r-main"><div class="r-name">' + esc(m.name) + '</div>' +
        '<div class="r-sub">' + esc(m.type) + ' &middot; Starts ' + sorted[i].start + ' &middot; Rests ' + sorted[i].rest + '</div></div><span class="r-arrow">\u25B6</span></li>';
    }
    h += '</ul></div>';
  }

  if (l.gath.length) {
    h += '<div class="card"><div class="card-title">' + icon('bag') + 'Gathering</div><div class="tbl-wrap">' +
      '<table class="tbl"><tr><th>Area</th><th>Site</th><th>Rank</th><th>Item</th><th class="num">%</th></tr>';
    for (var g = 0; g < l.gath.length; g++) {
      var gg = l.gath[g];
      h += '<tr><td>' + esc(gg.area) + '</td><td>' + esc(gg.site) + '</td><td>' + rankBadge(gg.rank) + '</td>' +
        '<td>' + MH.itemLink(gg.item) + '</td><td class="num">' + gg.p + '%</td></tr>';
    }
    h += '</table></div></div>';
  }

  view.innerHTML = h;
  bindRows(view);
  });
};

/* ============================================================ KITCHEN */

Views.kitchen = function (view) {
  view.innerHTML = loading();
  all([DB.load('food'), DB.skills()]).then(function () {
    var food = DB._vals.food;
    var h = '<div class="searchbar">' + icon('search') + '<input id="fd-search" placeholder="Search combos, dishes or skills…"></div>' +
      '<div class="hint" style="margin-bottom:10px">Fresh ingredients stack food effects. Combine two ingredient types to cook the listed skills.</div>' +
      '<div id="fd-list"></div>';
    view.innerHTML = h;
    var listEl = document.getElementById('fd-list');
    function render(q) {
      var out = '<div class="card"><div class="tbl-wrap"><table class="tbl"><tr><th>Ingredient A</th><th>Ingredient B</th><th>Dish</th><th>Skills</th></tr>';
      for (var i = 0; i < food.combos.length; i++) {
        var c = food.combos[i];
        if (q) {
          var hay = (c.a + ' ' + c.b + ' ' + c.cooked + ' ' + (c.bonus || '') + ' ' + c.skills.join(' ')).toLowerCase();
          if (hay.indexOf(q) === -1) continue;
        }
        out += '<tr><td>' + esc(c.a) + '</td><td>' + esc(c.b) + '</td><td>' + esc(c.cooked) +
          (c.bonus ? ' <span class="badge g">' + esc(c.bonus) + '</span>' : '') + '</td>' +
          '<td class="small">' + esc(c.skills.join(', ')) + '</td></tr>';
      }
      out += '</table></div></div>';
      listEl.innerHTML = out;
    }
    document.getElementById('fd-search').oninput = debounce(function () { render(this.value.trim().toLowerCase()); });
    render('');

    /* ingredients unlock table */
    var ings = food.ingredients;
    var lv = {};
    for (var g = 0; g < ings.length; g++) {
      var L = ings[g].lvl;
      (lv[L] = lv[L] || []).push(ings[g]);
    }
    var levels = [];
    for (var k in lv) levels.push(parseInt(k, 10));
    levels.sort(function (a, b) { return b - a; });
    var out2 = '<div class="card"><div class="card-title">' + icon('pot') + 'Ingredient Unlocks</div>';
    for (var li = 0; li < levels.length; li++) {
      out2 += '<div class="section-h" style="margin:10px 0 6px">LEVEL ' + levels[li] + '</div>';
      for (var ii = 0; ii < lv[levels[li]].length; ii++) {
        var ing = lv[levels[li]][ii];
        out2 += '<div class="kv"><div class="k">' + esc(ing.cat) + '</div><div class="v">' + esc(ing.name) + '</div></div>';
      }
    }
    out2 += '</div>';
    listEl.innerHTML = listEl.innerHTML + out2;
  });
};

/* ============================================================ HORNS */

Views.horns = function (view) {
  view.innerHTML = loading();
  DB.load('horns').then(function (horns) {
    var h = '<div class="section-h">' + icon('horn') + 'Hunting Horn Songs</div>' +
      '<div class="hint" style="margin-bottom:10px">All melodies from the note set available to hunting horns. Colors match the notes on the weapon detail page.</div>';
    var colors = {};
    var order = [];
    for (var i = 0; i < horns.length; i++) {
      var c = horns[i].notes;
      if (!colors[c]) { colors[c] = []; order.push(c); }
      colors[c].push(horns[i]);
    }
    order.sort();
    for (var o = 0; o < order.length; o++) {
      var list = colors[order[o]];
      h += '<div class="card"><div class="card-title" style="margin-bottom:4px">' + noteDots(order[o]) + '</div>';
      for (var l = 0; l < list.length; l++) {
        var m = list[l];
        h += '<div style="padding:7px 0;border-bottom:1px solid rgba(217,162,79,0.1)">' +
          '<div style="font-weight:700;color:#eeddc2">' + esc(m.e1) + (m.e2 ? ' &amp; ' + esc(m.e2) : '') + '</div>' +
          '<div class="small muted" style="margin-top:2px">Duration ' + esc(m.dur) + ' &middot; extension ' + esc(m.ext) + '</div></div>';
      }
      h += '</div>';
    }
    view.innerHTML = h;
  });
};

/* ============================================================ WYPORIUM & VEGGIE ELDER */

Views.wyporium = function (view) {
  view.innerHTML = loading();
  all([DB.load('wyporium'), DB.items()]).then(function () {
    var ws = DB._vals.wyporium;
    var h = '<div class="section-h">' + icon('swap') + 'Wyporium Trades</div>' +
      '<div class="hint" style="margin-bottom:10px">Trade resources from Dundorma\'s Wyporium. New trades unlock as you clear quests.</div>' +
      '<div class="card"><div class="tbl-wrap"><table class="tbl"><tr><th>Trade In</th><th>Receive</th><th class="num">Qty</th></tr>';
    for (var i = 0; i < ws.length; i++) {
      h += '<tr><td>' + MH.itemLink(ws[i].in) + '</td><td>' + MH.itemLink(ws[i].out) + '</td><td class="num">&times;' + ws[i].qty + '</td></tr>';
    }
    h += '</table></div></div>';
    view.innerHTML = h;
  });
};

Views.veggie = function (view) {
  view.innerHTML = loading();
  all([DB.load('veggie'), DB.items(), DB.locations()]).then(function () {
    var vs = DB._vals.veggie;
    var byLoc = {};
    var order = [];
    for (var i = 0; i < vs.length; i++) {
      var lid = vs[i].loc;
      if (!byLoc[lid]) { byLoc[lid] = []; order.push(lid); }
      byLoc[lid].push(vs[i]);
    }
    var h = '<div class="section-h">' + icon('carrot') + 'Veggie Elder Trades</div>' +
      '<div class="hint" style="margin-bottom:10px">The Veggie Elder trades rare items depending on where you meet him.</div>';
    for (var o = 0; o < order.length; o++) {
      var loc = DB.byId('locations', order[o]);
      h += '<div class="card"><div class="card-title">' + icon('pin') + esc(loc ? loc.name : 'Location ' + order[o]) + '</div>' +
        '<div class="tbl-wrap"><table class="tbl"><tr><th>Offer</th><th>Receive</th><th class="num">Qty</th></tr>';
      for (var v = 0; v < byLoc[order[o]].length; v++) {
        h += '<tr><td>' + MH.itemLink(byLoc[order[o]][v].offer) + '</td><td>' + MH.itemLink(byLoc[order[o]][v].get) + '</td><td class="num">&times;' + byLoc[order[o]][v].qty + '</td></tr>';
      }
      h += '</table></div></div>';
    }
    view.innerHTML = h;
  });
};
