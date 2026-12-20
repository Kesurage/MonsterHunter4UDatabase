/* MH4U Database 2.0 — gear views: weapons, armory, armor set register */
'use strict';

var WEAPON_CLASSES = [
  ['Great Sword', 'great_sword'], ['Long Sword', 'long_sword'], ['Sword and Shield', 'sword_and_shield'],
  ['Dual Blades', 'dual_blades'], ['Hammer', 'hammer'], ['Hunting Horn', 'hunting_horn'],
  ['Lance', 'lance'], ['Gunlance', 'gunlance'], ['Switch Axe', 'switch_axe'],
  ['Charge Blade', 'charge_blade'], ['Insect Glaive', 'insect_glaive'],
  ['Light Bowgun', 'light_bowgun'], ['Heavy Bowgun', 'heavy_bowgun'], ['Bow', 'bow']
];

Views._weaponRow = function (w) {
  return '<li class="row" data-go="#/weapon/' + w.id + '">' +
    slotImg(weaponIcon(w), '', 'sword') +
    '<div class="r-main"><div class="r-name">' + esc(w.name) + '</div>' +
    '<div class="r-sub">' + (w.el ? w.el + ' ' + (w.elatk || '') + ' &middot; ' : '') + 'Atk ' + w.atk + '</div></div>' +
    '<div class="r-side">' + slotsDots(w.slots) + '</div>' + MH.favBtn('w', w.id) + '</li>';
};

Views._armorRow = function (a) {
  return '<li class="row" data-go="#/armor-piece/' + a.id + '">' +
    slotImg(armorIcon(a), '', 'shield') +
    '<div class="r-main"><div class="r-name">' + esc(a.name) + '</div>' +
    '<div class="r-sub">Def ' + a.def + ' &middot; ' + slotsDots(a.slots) + '</div></div>' +
    '<div class="r-side small">R' + a.rar + '</div>' + MH.favBtn('a', a.id) + '</li>';
};

/* ============================================================ WEAPONS */

Views.weapons = function (view) {
  var h = '<div class="section-h">' + icon('sword') + 'Weapon Classes<span class="section-h-line"></span></div><div class="home-grid">';
  for (var i = 0; i < WEAPON_CLASSES.length; i++) {
    var extra = WEAPON_CLASSES[i][0] === 'Insect Glaive' ? '<div class="m-cls gold" style="margin-top:3px">kinsect hub</div>' : '';
    h += '<a class="home-tile" href="#/weapons/' + encodeURIComponent(WEAPON_CLASSES[i][0]) + '">' +
      '<div class="tile-slot slot-ic lg"><img src="icons_weapons/icons_' + WEAPON_CLASSES[i][1] + '/' + WEAPON_CLASSES[i][1] + '3.png" loading="lazy" decoding="async" onerror="this.style.display=\'none\'"></div>' +
      '<span>' + WEAPON_CLASSES[i][0].toUpperCase() + '</span>' + extra + '</a>';
  }
  h += '</div>';
  h += '<div class="card"><div class="hint">Open a class for its full forge tree — every upgrade line, fully expanded. Tap a row for the weapon\u2019s stats and forge path, or switch to the flat list to sort by attack. The Insect Glaive page also carries the <span class="inline-link" data-goto="#/weapons/' + encodeURIComponent('Insect Glaive') + '">guide book and kinsect simulator</span>.</div></div>';
  view.innerHTML = h;
};

Views.weaponTree = function (view, cls) {
  view.innerHTML = loading();
  DB.weapons().then(function (all) {
    var list = [];
    for (var k = 0; k < all.length; k++) if (all[k].type === cls) list.push(all[k]);

    var kids = {};
    var roots = [];
    for (var i = 0; i < list.length; i++) {
      var w = list[i];
      if (w.parent && DB.byId('weapons', w.parent)) {
        (kids[w.parent] = kids[w.parent] || []).push(w);
      } else {
        roots.push(w);
      }
    }

    /* forge order: the smithy's book starts at the beginning of the game —
       starter lines (Iron, Bone) first, then every branch climbs by rarity
       and attack, so the tree always reads from fresh-hunter gear upward */
    function forgeOrder(a, b) {
      return a.rar - b.rar || a.atk - b.atk || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
    }
    roots.sort(forgeOrder);
    for (var kp in kids) if (kids[kp].length > 1) kids[kp].sort(forgeOrder);

    function node(w) {
      var children = kids[w.id] || [];
      var leaf = children.length === 0;
      var el = document.createElement('div');
      var sub = [];
      if (w.el) sub.push(w.el + ' ' + (w.elatk || ''));
      if (w.aff) sub.push((w.aff > 0 ? '+' : '') + w.aff + '%');
      /* starts open: the whole tree is expanded by default */
      el.className = 'tree-node' + (leaf ? ' tree-leaf' : ' open');
      el.innerHTML = '<div class="tree-row" data-go="#/weapon/' + w.id + '">' +
        '<span class="tree-caret">' + (leaf ? '' : icon('right')) + '</span>' +
        slotImg(weaponIcon(w), '', 'sword').replace('class="slot-ic"', 'class="slot-ic t-slot"') +
        '<div class="t-main"><div class="t-name">' + esc(w.name) + (w.final ? ' <span class="t-final">\u2726</span>' : '') + '</div>' +
        '<div class="t-sub">' + sub.join(' &middot; ') + '</div></div>' +
        '<div class="t-atk">Atk ' + w.atk + (w.slots ? '<br>' + slotsDots(w.slots) : '') + '</div>' +
        '</div>';
      if (!leaf) {
        var kk = document.createElement('div');
        kk.className = 'tree-kids';
        for (var c = 0; c < children.length; c++) kk.appendChild(node(children[c]));
        el.appendChild(kk);
        /* the caret folds its branch instantly (CSS handles show/hide);
           tapping the row itself navigates via its data-go */
        el.firstChild.firstChild.onclick = function (e) {
          e.stopPropagation();
          el.classList.toggle('open');
        };
      }
      return el;
    }

    view.innerHTML = '<div class="chip-row" style="margin-bottom:11px">' +
      '<span class="chip active" data-tmode="tree" style="-webkit-flex:1;flex:1;text-align:center;padding:10px;font-size:13px">FORGE TREE</span>' +
      '<span class="chip" data-tmode="list" style="-webkit-flex:1;flex:1;text-align:center;padding:10px;font-size:13px">ALL ' + list.length + '</span>' +
      (cls === 'Insect Glaive'
        ? '<span class="chip" data-tmode="guide" style="-webkit-flex:1;flex:1;text-align:center;padding:10px;font-size:13px">GUIDE &amp; KINSECT</span>'
        : '') +
      '</div>' +
      '<div class="searchbar">' + icon('search') + '<input id="w-tree-search" placeholder="Jump to a weapon in this tree…"></div>' +
      '<div id="w-tree-wrap">' +
      '<div class="card"><div class="card-title">' + icon('sword') + esc(cls) + ' — Forge Tree</div>' +
      '<div class="hint" style="margin-bottom:10px">Fully expanded — tap a row to open the weapon. <span class="gold">\u2726</span> marks a final form.</div>' +
      '<div class="tree" id="w-tree"></div></div></div>' +
      '<div id="w-list-wrap" class="hidden">' +
      '<div class="card"><div class="card-title">' + icon('bag') + esc(cls) + ' — Every Weapon</div>' +
      '<div class="hint" style="margin-bottom:10px">All ' + list.length + ' ' + esc(cls.toLowerCase()) + 's in one list, sorted by attack.</div>' +
      '<ul class="row-list" id="w-list"></ul></div></div>' +
      (cls === 'Insect Glaive'
        ? '<div id="w-guide-wrap" class="hidden"></div>'
        : '');

    var tree = document.getElementById('w-tree');
    for (var r = 0; r < roots.length; r++) tree.appendChild(node(roots[r]));

    /* view mode toggle */
    var treeWrap = document.getElementById('w-tree-wrap');
    var listWrap = document.getElementById('w-list-wrap');
    var guideWrap = document.getElementById('w-guide-wrap');
    var guideBuilt = false;
    var modeChips = view.querySelectorAll('[data-tmode]');
    for (var mc = 0; mc < modeChips.length; mc++) {
      modeChips[mc].onclick = function () {
        var mode = this.getAttribute('data-tmode');
        var chips = view.querySelectorAll('[data-tmode]');
        for (var c = 0; c < chips.length; c++) {
          chips[c].classList.toggle('active', chips[c] === this);
        }
        treeWrap.classList.toggle('hidden', mode !== 'tree');
        listWrap.classList.toggle('hidden', mode !== 'list');
        if (guideWrap) {
          guideWrap.classList.toggle('hidden', mode !== 'guide');
          if (mode === 'guide' && !guideBuilt) {
            guideBuilt = true;
            MH.glaiveExtras(guideWrap);   /* guide + plans + kinsect simulator */
          }
        }
        document.getElementById('w-tree-search').placeholder = mode === 'list'
          ? 'Search all ' + list.length + ' weapons…' : 'Jump to a weapon in this tree…';
      };
    }

    /* flat list of every weapon in the class */
    var sorted = list.slice(0).sort(function (a, b) { return b.atk - a.atk || a.name.localeCompare(b.name); });
    var listEl = document.getElementById('w-list');
    function renderFlat(q) {
      var out = '';
      for (var i = 0; i < sorted.length; i++) {
        var w = sorted[i];
        if (q && w.name.toLowerCase().indexOf(q) === -1) continue;
        out += Views._weaponRow(w);
      }
      listEl.innerHTML = out || '<li class="row"><div class="r-main"><div class="r-name">No weapons match.</div></div></li>';
      MH.bindFavButtons(listEl);
    }
    renderFlat('');

    /* search drives whichever mode is on screen */
    var search = document.getElementById('w-tree-search');
    search.oninput = debounce(function () {
      var q = this.value.trim().toLowerCase();
      if (!listWrap.classList.contains('hidden')) { renderFlat(q); return; }
      /* tree mode: everything is already open — highlight matches and jump to the first */
      var hit = null;
      var rows = tree.querySelectorAll('.tree-row');
      for (var i = 0; i < rows.length; i++) {
        var name = rows[i].textContent.toLowerCase();
        var on = q && name.indexOf(q) !== -1;
        rows[i].classList.toggle('tree-hit', on);
        if (on && !hit) hit = rows[i];
      }
      if (hit) hit.scrollIntoView({ block: 'center' });
    });
  });
};

Views.weapon = function (view, id) {
  view.innerHTML = loading();
  DB.ensure(['weapons', 'items']).then(function () {
  id = parseInt(id, 10);
  var w = DB.byId('weapons', id);
  if (!w) { view.innerHTML = '<div class="card">Weapon not found.</div>'; return; }
  var h = '';

  /* glaive weapons link to their class guide + kinsect simulator */
  if (w.type === 'Insect Glaive') {
    h += '<div class="card"><div class="card-title">' + icon('bug') + 'Insect Glaive Guide &amp; Kinsect</div>' +
      '<p style="font-size:12.5px;line-height:1.6;color:#d9cbb2;margin-bottom:9px">Every glaive grows a kinsect — feed it nectars and it evolves. The full Hunter’s Guide, recommended builds and the feed simulator live on the Insect Glaive class page.</p>' +
      '<a class="btn" href="#/weapons/' + encodeURIComponent('Insect Glaive') + '">OPEN THE GUIDE ' + icon('right') + '</a></div>';
  }

  h += '<div class="detail-hero">' +
    '<div class="dh-ic"><img loading="lazy" decoding="async" src="' + weaponIcon(w) + '"></div>' +
    '<div class="dh-main"><h1>' + esc(w.name) + '</h1>' +
    '<div class="dh-sub">' + esc(w.type) + ' &middot; ' + rarityPips(w.rar) + '</div>' +
    '<div style="margin-top:9px">' + MH.favBtn('w', w.id) + '</div></div></div>';

  /* core stats */
  h += '<div class="card"><div class="card-title">' + icon('sword') + 'Stats</div><div class="statline">' +
    '<div class="stat"><div class="s-v">' + w.atk + '</div><div class="s-l">Attack</div></div>' +
    (w.aff !== null && w.aff !== undefined ? '<div class="stat"><div class="s-v" style="color:' + (w.aff >= 0 ? '#9fd07a' : '#ff8d7a') + '">' + (w.aff > 0 ? '+' : '') + w.aff + '%</div><div class="s-l">Affinity</div></div>' : '') +
    (w.def ? '<div class="stat"><div class="s-v">+' + w.def + '</div><div class="s-l">Defense</div></div>' : '') +
    '<div class="stat"><div class="s-v">' + (w.slots ? w.slots : '—') + '</div><div class="s-l">Slots</div></div>' +
    '</div>';

  if (w.el || w.el2 || w.awk) {
    h += '<div style="margin-top:8px">';
    if (w.el) h += elemChip(w.el.toLowerCase().indexOf('dragon') !== -1 ? 'dra' : w.el.toLowerCase(), (w.elatk || ''));
    if (w.el2) h += elemChip(w.el2.toLowerCase(), (w.el2atk || ''));
    if (w.awk) h += '<span class="el-chip" style="color:#e9b96a;border-color:#9a7433">Awaken: ' + w.awk + ' ' + (w.awkatk || '') + '</span>';
    h += '</div>';
  }
  h += '</div>';

  h += sharpnessCard(w);

  /* class specifics */
  var spec = '';
  if (w.type === 'Hunting Horn' && w.notes) spec += '<div class="kv"><div class="k">Notes</div><div class="v">' + noteDots(w.notes) + ' &middot; <span class="inline-link" data-goto="#/horns">songbook</span></div></div>';
  if (w.shell) spec += '<div class="kv"><div class="k">Shelling</div><div class="v">' + esc(w.shell) + '</div></div>';
  if (w.phial) spec += '<div class="kv"><div class="k">Phial</div><div class="v">' + esc(w.phial) + '</div></div>';
  if (w.type === 'Insect Glaive') spec += '<div class="kv"><div class="k">Kinsect</div><div class="v">Feeds nectars as it levels — see the <span class="inline-link" data-goto="#/glaive">kinsect feed simulator</span></div></div>';
  if (w.charges) spec += '<div class="kv"><div class="k">Charge Shots</div><div class="v">' + w.charges.map(esc).join(' &rarr; ') + '</div></div>';
  if (w.coat) spec += '<div class="kv"><div class="k">Coatings</div><div class="v">' + w.coat.map(function (c) { return c === '-' ? '<span class="muted">—</span>' : esc(c); }).join(', ') + '</div></div>';
  if (w.recoil) spec += '<div class="kv"><div class="k">Recoil</div><div class="v">' + esc(w.recoil) + '</div></div>';
  if (w.reload) spec += '<div class="kv"><div class="k">Reload</div><div class="v">' + esc(w.reload) + '</div></div>';
  if (w.dev) spec += '<div class="kv"><div class="k">Deviation</div><div class="v">' + esc(w.dev) + '</div></div>';
  if (spec) h += '<div class="card"><div class="card-title">' + icon('spark') + 'Class Details</div>' + spec + '</div>';

  if (w.ammo) {
    h += '<div class="card"><div class="card-title">' + icon('sword') + 'Ammo</div><div class="tbl-wrap"><table class="tbl"><tr><th>Shot</th><th class="num">Capacity</th><th></th></tr>';
    for (var a = 0; a < w.ammo.length; a++) {
      h += '<tr><td>' + esc(w.ammo[a].a) + '</td><td class="num">' + w.ammo[a].n + '</td>' +
        '<td class="num">' + (w.ammo[a].rf ? '<span class="badge g">RF</span>' : '') + '</td></tr>';
    }
    h += '</table></div><div class="hint" style="margin-top:6px">RF = can be rapid-fired.</div></div>';
  }

  /* crafting */
  h += '<div class="card"><div class="card-title">' + icon('anvil') + 'Crafting</div>';
  if (w.cost) h += '<div class="hint" style="margin-bottom:6px">Creation cost: ' + w.cost + 'z</div>';
  if (w.craft && w.craft.length) {
    h += '<div class="section-h" style="margin:6px 0 6px">CREATE<span class="section-h-line"></span></div>';
    for (var c = 0; c < w.craft.length; c++) h += '<div class="kv"><div class="k">&times;' + w.craft[c].qty + '</div><div class="v">' + MH.itemLink(w.craft[c].item) + '</div></div>';
  }
  if (w.up && w.up.length) {
    h += '<div class="section-h" style="margin:12px 0 6px">UPGRADE TO THIS<span class="section-h-line"></span></div>';
    if (w.ucost) h += '<div class="hint" style="margin-bottom:6px">Upgrade cost: ' + w.ucost + 'z</div>';
    for (var u = 0; u < w.up.length; u++) h += '<div class="kv"><div class="k">&times;' + w.up[u].qty + '</div><div class="v">' + MH.itemLink(w.up[u].item) + '</div></div>';
  }
  if (!w.craft.length && !w.up.length) h += '<div class="hint">No crafting chain — direct purchase or DLC.</div>';
  h += '</div>';

  /* upgrade path */
  var parent = w.parent ? DB.byId('weapons', w.parent) : null;
  var kids = [];
  var allW = DB._vals.weapons;
  for (var kk = 0; kk < allW.length; kk++) if (allW[kk].parent === w.id) kids.push(allW[kk]);
  if (parent || kids.length) {
    h += '<div class="card"><div class="card-title">' + icon('craft') + 'Forge Path</div><ul class="row-list">';
    if (parent) h += '<li class="row" data-go="#/weapon/' + parent.id + '">' + slotImg(null, '', 'up') + '<div class="r-main"><div class="r-name">' + esc(parent.name) + '</div><div class="r-sub">Upgrades into this weapon</div></div><span class="r-arrow">\u25B6</span></li>';
    for (var kd = 0; kd < kids.length; kd++) {
      h += '<li class="row" data-go="#/weapon/' + kids[kd].id + '">' + slotImg(null, '', 'down') + '<div class="r-main"><div class="r-name">' + esc(kids[kd].name) + '</div><div class="r-sub">Forged from this weapon</div></div><span class="r-arrow">\u25B6</span></li>';
    }
    h += '</ul></div>';
  }

  view.innerHTML = h;
  MH.bindFavButtons(view);
  });
};

/* ============================================================ ARMORY */

Views.armor = function (view, params) {
  view.innerHTML = loading();
  DB.armor().then(function (all) {
    var slots = ['Head', 'Body', 'Arms', 'Waist', 'Legs'];
    var filter = { slot: 'Head', ht: 'All', q: '' };

    /* the smithy's book order: starter sets (Rarity 1) come first, then every
       set climbs by rarity — the game's own progression, not the alphabet */
    var sorted = all.slice(0).sort(function (a, b) {
      return a.rar - b.rar || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
    });

    var h = '<div class="card"><div class="hint">Armor comes in five slots, and every piece belongs to a <span class="gold">Blade</span> (melee) or <span class="gold">Gunner</span> set. Pieces carry skill points — collect enough across a set and its skills activate. The <span class="inline-link" data-goto="#/asb">Set Register</span> mixes pieces from any set to plan builds.</div></div>' +
      '<div class="searchbar">' + icon('search') + '<input id="a-search" placeholder="Search armor…"></div>' +
      '<div class="chip-row" id="a-slots">' +
      slots.map(function (s) { return '<span class="chip' + (s === 'Head' ? ' active' : '') + '" data-s="' + s + '">' + s + '</span>'; }).join('') +
      '</div><div class="chip-row" id="a-ht">' +
      '<span class="chip active" data-h="All">All Types</span><span class="chip" data-h="Blade">Blade</span><span class="chip" data-h="Gunner">Gunner</span>' +
      '</div><div id="a-list"></div>' +
      '<div style="margin-top:14px"><a class="btn gold" href="#/asb">' + icon('anvil') + ' OPEN SET REGISTER</a></div>';
    view.innerHTML = h;

    var listEl = document.getElementById('a-list');

    function render() {
      var out = '';
      var shown = 0;
      for (var i = 0; i < sorted.length; i++) {
        var a = sorted[i];
        if (a.slot !== filter.slot) continue;
        if (filter.ht !== 'All' && a.ht !== 'Both' && a.ht !== filter.ht) continue;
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
    }

    document.getElementById('a-slots').onclick = function (e) {
      var t = e.target;
      if (!t.getAttribute || !t.getAttribute('data-s')) return;
      filter.slot = t.getAttribute('data-s');
      var cs = this.querySelectorAll('.chip');
      for (var i = 0; i < cs.length; i++) cs[i].classList.remove('active');
      t.classList.add('active');
      render();
    };
    document.getElementById('a-ht').onclick = function (e) {
      var t = e.target;
      if (!t.getAttribute || !t.getAttribute('data-h')) return;
      filter.ht = t.getAttribute('data-h');
      var cs = this.querySelectorAll('.chip');
      for (var i = 0; i < cs.length; i++) cs[i].classList.remove('active');
      t.classList.add('active');
      render();
    };
    document.getElementById('a-search').oninput = debounce(function () { filter.q = this.value.trim().toLowerCase(); render(); });
    render();
  });
};

Views.armorPiece = function (view, id) {
  view.innerHTML = loading();
  DB.ensure(['armor', 'items', 'skills']).then(function () {
  id = parseInt(id, 10);
  var a = DB.byId('armor', id);
  if (!a) { view.innerHTML = '<div class="card">Armor not found.</div>'; return; }
  var h = '';

  h += '<div class="detail-hero"><div class="dh-ic"><img loading="lazy" decoding="async" src="' + armorIcon(a) + '"></div>' +
    '<div class="dh-main"><h1>' + esc(a.name) + '</h1>' +
    '<div class="dh-sub">' + esc(a.slot) + ' &middot; ' + (a.ht === 'Both' ? 'Blade &amp; Gunner' : esc(a.ht)) +
    (a.gender && a.gender !== 'Both' ? ' &middot; ' + esc(a.gender) + ' only' : '') + ' &middot; ' + rarityPips(a.rar) + '</div>' +
    '<div style="margin-top:9px">' + MH.favBtn('a', a.id) + '</div></div></div>';

  h += '<div class="card"><div class="card-title">' + icon('shield') + 'Defense &amp; Resistance</div><div class="statline">' +
    '<div class="stat"><div class="s-v">' + a.def + '</div><div class="s-l">Base Def</div></div>' +
    '<div class="stat"><div class="s-v">' + a.mdef + '</div><div class="s-l">Max Def</div></div></div>' +
    '<div class="chip-row" style="margin-top:10px">' +
    '<span class="el-chip" style="color:#ff6a3d;border-color:#ff6a3d">Fire ' + (a.fire > 0 ? '+' : '') + a.fire + '</span>' +
    '<span class="el-chip" style="color:#4da6ff;border-color:#4da6ff">Water ' + (a.water > 0 ? '+' : '') + a.water + '</span>' +
    '<span class="el-chip" style="color:#ffd23a;border-color:#ffd23a">Thunder ' + (a.thu > 0 ? '+' : '') + a.thu + '</span>' +
    '<span class="el-chip" style="color:#9fe8ff;border-color:#9fe8ff">Ice ' + (a.ice > 0 ? '+' : '') + a.ice + '</span>' +
    '<span class="el-chip" style="color:#9b7bff;border-color:#9b7bff">Dragon ' + (a.dra > 0 ? '+' : '') + a.dra + '</span>' +
    '</div></div>';

  h += '<div class="card"><div class="card-title">' + icon('spark') + 'Skills</div>';
  for (var s = 0; s < a.skills.length; s++) {
    h += '<div class="kv"><div class="k">' + MH.skillTreeLinkByName(a.skills[s].tree) + '</div><div class="v">+' + a.skills[s].pts + ' pts</div></div>';
  }
  if (!a.skills.length) h += '<div class="hint">No skills.</div>';
  h += '<div class="kv" style="margin-top:6px"><div class="k">Slots</div><div class="v">' + slotsDots(a.slots) + '</div></div></div>';

  /* crafting (components where created == this armor) */
  h += '<div class="card"><div class="card-title">' + icon('anvil') + 'Crafting</div><div id="a-craft">' + loading() + '</div></div>';
  view.innerHTML = h;
  MH.bindFavButtons(view);

  DB.craftedFrom(id).then(function (comps) {
    var box = document.getElementById('a-craft');
    if (!comps.length) { box.innerHTML = '<div class="hint">No crafting chain.</div>'; return; }
    var create = [], improve = [];
    for (var i = 0; i < comps.length; i++) {
      if (comps[i].t === 'Improve') improve.push(comps[i]);
      else create.push(comps[i]);
    }
    var hh = '';
    if (create.length) {
      hh += '<div class="section-h" style="margin:4px 0 6px">CREATE<span class="section-h-line"></span></div>';
      for (var c = 0; c < create.length; c++) hh += '<div class="kv"><div class="k">&times;' + create[c].q + '</div><div class="v">' + MH.itemLink(create[c].i) + '</div></div>';
    }
    if (improve.length) {
      hh += '<div class="section-h" style="margin:12px 0 6px">UPGRADE<span class="section-h-line"></span></div>';
      for (var u = 0; u < improve.length; u++) hh += '<div class="kv"><div class="k">&times;' + improve[u].q + '</div><div class="v">' + MH.itemLink(improve[u].i) + '</div></div>';
    }
    box.innerHTML = hh;
  });
  });
};

/* ============================================================ SET REGISTER
   The in-game armor set register: mix pieces, slot decorations, add a
   talisman, tally live skills, and keep every set on file like the
   blacksmith's register. */

Views.asb = function (view) {
  view.innerHTML = loading();
  all([DB.armor(), DB.load('decorations'), DB.skills()]).then(function () {
    var SLOTS = ['Head', 'Body', 'Arms', 'Waist', 'Legs'];
    var st = MH.state.asb || (MH.state.asb = { head: null, body: null, arms: null, waist: null, legs: null, tal: null, talSkill: null, talPts: 0, talSlots: 0, decos: {} });

    function pickArmor(slot, current, cb) {
      /* same smithy-book order as the Armory — starter sets first */
      var pieces = DB._vals.armor.slice(0).sort(function (a, b) {
        return a.rar - b.rar || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
      });
      MH.openModal('Choose ' + slot + ' Armor', function (box, close) {
        box.innerHTML = '<div class="searchbar">' + icon('search') + '<input id="pm-search" placeholder="Search…"></div>' +
          '<div class="chip-row" id="pm-ht"><span class="chip active" data-h="All">All</span><span class="chip" data-h="Blade">Blade</span><span class="chip" data-h="Gunner">Gunner</span></div>' +
          '<div id="pm-list"></div>';
        var filter = { q: '', ht: 'All' };

        function render() {
          var h = '<ul class="row-list">';
          if (current !== null && current !== undefined) {
            h += '<li class="row" data-clear="1">' + slotImg(null, '', 'x') + '<div class="r-main"><div class="r-name">Clear this slot</div></div></li>';
          }
          for (var i = 0; i < pieces.length; i++) {
            var a = pieces[i];
            if (a.slot !== slot) continue;
            if (filter.ht !== 'All' && a.ht !== 'Both' && a.ht !== filter.ht) continue;
            if (filter.q && a.name.toLowerCase().indexOf(filter.q) === -1) continue;
            h += '<li class="row" data-pid="' + a.id + '"><div class="r-ic"><img loading="lazy" decoding="async" src="' + armorIcon(a) + '"></div>' +
              '<div class="r-main"><div class="r-name">' + esc(a.name) + '</div>' +
              '<div class="r-sub">' + a.skills.map(function (s) { return s.tree + ' +' + s.pts; }).join(' &middot; ') + '</div></div>' +
              '<div class="r-side">Def ' + a.def + '<br>' + slotsDots(a.slots) + '</div></li>';
          }
          h += '</ul>';
          box.querySelector('#pm-list').innerHTML = h;
          var rows = box.querySelectorAll('.row');
          for (var r = 0; r < rows.length; r++) {
            rows[r].onclick = function () {
              if (this.getAttribute('data-clear')) { cb(null); close(); return; }
              cb(DB.byId('armor', parseInt(this.getAttribute('data-pid'), 10)));
              close();
            };
          }
        }
        box.querySelector('#pm-search').oninput = debounce(function () { filter.q = this.value.trim().toLowerCase(); render(); });
        box.querySelector('#pm-ht').onclick = function (e) {
          var t = e.target;
          if (!t.getAttribute || !t.getAttribute('data-h')) return;
          filter.ht = t.getAttribute('data-h');
          var cs = this.querySelectorAll('.chip');
          for (var i = 0; i < cs.length; i++) cs[i].classList.remove('active');
          t.classList.add('active');
          render();
        };
        render();
      });
    }

    function pickDeco(slotKey, maxSlots, cb) {
      var decos = DB._vals.decorations;
      MH.openModal('Slot a Decoration', function (box, close) {
        box.innerHTML = '<div class="searchbar">' + icon('search') + '<input id="pd-search" placeholder="Search decorations…"></div><div id="pd-list"></div>';
        function render(q) {
          var h = '<ul class="row-list"><li class="row" data-clear="1">' + slotImg(null, '', 'x') + '<div class="r-main"><div class="r-name">Remove</div></div></li>';
          for (var i = 0; i < decos.length; i++) {
            var d = decos[i];
            if (d.slots > maxSlots) continue;
            if (q && d.name.toLowerCase().indexOf(q) === -1) continue;
            var icn = (DB.byId('items', d.id) && DB.byId('items', d.id).icon) ? DB.byId('items', d.id).icon : 'Jewel-Purple.png';
            h += '<li class="row" data-did="' + d.id + '"><div class="r-ic"><img loading="lazy" decoding="async" src="icons_items/' + icn + '"></div>' +
              '<div class="r-main"><div class="r-name">' + esc(d.name) + '</div>' +
              '<div class="r-sub">' + d.skills.map(function (s) { return s.tree + ' +' + s.pts; }).join(' &middot; ') + '</div></div>' +
              '<div class="r-side">' + slotsDots(d.slots) + '</div></li>';
          }
          h += '</ul>';
          box.querySelector('#pd-list').innerHTML = h;
          var rows = box.querySelectorAll('.row');
          for (var r = 0; r < rows.length; r++) {
            rows[r].onclick = function () {
              if (this.getAttribute('data-clear')) { cb(null); close(); return; }
              var d = null, decos2 = DB._vals.decorations;
              for (var i = 0; i < decos2.length; i++) if (decos2[i].id === parseInt(this.getAttribute('data-did'), 10)) d = decos2[i];
              cb(d); close();
            };
          }
        }
        box.querySelector('#pd-search').oninput = debounce(function () { render(this.value.trim().toLowerCase()); });
        render('');
      });
    }

    function tally(source) {
      var s = source || st;
      var totals = {};
      var def = 0, res = { fire: 0, water: 0, thu: 0, ice: 0, dra: 0 };
      var slotDef = { head: 'Head', body: 'Body', arms: 'Arms', waist: 'Waist', legs: 'Legs' };
      var pieceCount = 0;
      for (var k in slotDef) {
        var a = s[k];
        if (!a) continue;
        pieceCount++;
        def += a.def;
        res.fire += a.fire; res.water += a.water; res.thu += a.thu; res.ice += a.ice; res.dra += a.dra;
        for (var x = 0; x < a.skills.length; x++) {
          totals[a.skills[x].tree] = (totals[a.skills[x].tree] || 0) + a.skills[x].pts;
        }
      }
      for (var dk in s.decos) {
        var d = s.decos[dk];
        if (!d) continue;
        for (var ds = 0; ds < d.skills.length; ds++) {
          totals[d.skills[ds].tree] = (totals[d.skills[ds].tree] || 0) + d.skills[ds].pts;
        }
      }
      if (s.talSkill) totals[s.talSkill] = (totals[s.talSkill] || 0) + (s.talPts || 0);
      return { totals: totals, def: def, res: res, count: pieceCount };
    }

    function activatedSkills(t) {
      var trees = DB._vals.skills, tb = {}, out = [];
      for (var i = 0; i < trees.length; i++) tb[trees[i].name] = trees[i];
      for (var nm in t.totals) {
        var tree = tb[nm];
        if (!tree) continue;
        for (var s = tree.sk.length - 1; s >= 0; s--) {
          if (t.totals[nm] >= tree.sk[s].pts) { out.push(tree.sk[s].name); break; }
        }
      }
      return out;
    }

    /* saved set detail — the register entry, like the in-game set register */
    function showSetDetail(idx) {
      var saved = MH.state.asbSets[idx];
      if (!saved) return;
      var data = saved.data;
      var t = tally(data);
      var acts = activatedSkills(t);
      MH.openModal('Set: ' + saved.name, function (box, close) {
        var h = '<div class="tbl-wrap"><table class="tbl"><tr><th>Slot</th><th>Piece</th><th class="num">Def</th></tr>';
        var slotDefs = [['head', 'Head'], ['body', 'Body'], ['arms', 'Arms'], ['waist', 'Waist'], ['legs', 'Legs']];
        for (var i = 0; i < slotDefs.length; i++) {
          var a = data[slotDefs[i][0]];
          h += '<tr><td>' + slotDefs[i][1] + '</td><td>' + (a ? esc(a.name) : '<span class="muted">—</span>') + '</td><td class="num">' + (a ? a.def : '—') + '</td></tr>';
        }
        h += '<tr><td>Talisman</td><td>' + (data.talSkill ? esc(data.talSkill) + ' +' + data.talPts : '<span class="muted">—</span>') + '</td><td class="num">—</td></tr>';
        h += '</table></div>';
        h += '<div class="statline" style="margin-top:10px">' +
          '<div class="stat"><div class="s-v">' + t.def + '</div><div class="s-l">Defense</div></div>' +
          '<div class="stat"><div class="s-v" style="color:#ff6a3d">' + t.res.fire + '</div><div class="s-l">Fire</div></div>' +
          '<div class="stat"><div class="s-v" style="color:#4da6ff">' + t.res.water + '</div><div class="s-l">Water</div></div>' +
          '<div class="stat"><div class="s-v" style="color:#ffd23a">' + t.res.thu + '</div><div class="s-l">Thnd</div></div>' +
          '<div class="stat"><div class="s-v" style="color:#9fe8ff">' + t.res.ice + '</div><div class="s-l">Ice</div></div>' +
          '<div class="stat"><div class="s-v" style="color:#9b7bff">' + t.res.dra + '</div><div class="s-l">Drgn</div></div></div>';
        var decosUsed = [];
        for (var dk in data.decos) if (data.decos[dk]) decosUsed.push(data.decos[dk].name);
        if (decosUsed.length) {
          h += '<div class="card-title" style="margin-top:10px">Decorations</div>';
          for (var d = 0; d < decosUsed.length; d++) h += '<div class="kv"><div class="k">Jewel</div><div class="v">' + esc(decosUsed[d]) + '</div></div>';
        }
        h += '<div class="card-title" style="margin-top:10px">Activated Skills</div>';
        if (acts.length) {
          for (var s2 = 0; s2 < acts.length; s2++) h += '<div class="kv"><div class="k">\u2713</div><div class="v gold">' + esc(acts[s2]) + '</div></div>';
        } else {
          h += '<div class="hint">No skills activated.</div>';
        }
        h += '<div style="margin-top:12px">' +
          '<button class="btn" id="sd-load">LOAD INTO BUILDER</button> ' +
          '<button class="btn ghost" id="sd-close">CLOSE</button></div>';
        box.innerHTML = h;
        document.getElementById('sd-close').onclick = close;
        document.getElementById('sd-load').onclick = function () {
          for (var k2 in saved.data) st[k2] = saved.data[k2];
          MH.save(); close(); render();
          toast('Loaded "' + saved.name + '"');
        };
      });
    }

    function render() {
      var t = tally();
      var slotDef = [['head', 'Head'], ['body', 'Body'], ['arms', 'Arms'], ['waist', 'Waist'], ['legs', 'Legs']];
      var h = '<div class="card"><div class="card-title">' + icon('anvil') + 'What is the Armor Set Register?</div>' +
        '<p style="font-size:12.5px;line-height:1.65;color:#d9cbb2">A mixing table for planning armor sets. Choose one piece per body slot — from any set, Blade or Gunner — add a talisman and slot decorations. The register totals every skill point, shows which skills activate (they switch on at their threshold), and lets you save finished builds.</p>' +
        '<div class="kv" style="margin-top:8px"><div class="k">Slots</div><div class="v">Tap a slot to pick a piece; skills add up across all five.</div></div>' +
        '<div class="kv"><div class="k">Decorations</div><div class="v">Jewels that socket into armor slots for extra skill points.</div></div>' +
        '<div class="kv"><div class="k">Talisman</div><div class="v">A charm from the Wyporium or expeditions with free skill points.</div></div></div>' +
        '<div class="card"><div class="card-title">' + icon('anvil') + 'Equipped Pieces</div><div class="asb-slots">';
      for (var i = 0; i < slotDef.length; i++) {
        var key = slotDef[i][0], label = slotDef[i][1];
        var a = st[key];
        h += '<div class="asb-slot"><div class="asb-h"><span class="asb-l">' + label + '</span></div>';
        if (a) {
          h += '<button class="asb-pick" data-slot="' + key + '" style="border-style:solid;color:#eeddc2">' + esc(a.name) + '</button>' +
            '<div class="asb-skill"><span class="sk-t muted">' + a.skills.map(function (s) { return s.tree + ' +' + s.pts; }).join(', ') + '</span><span class="muted small">' + slotsDots(a.slots) + '</span></div>';
        } else {
          h += '<button class="asb-pick" data-slot="' + key + '">' + icon('plus') + ' Choose ' + label + '</button>';
        }
        h += '</div>';
      }

      /* talisman */
      h += '<div class="asb-slot"><div class="asb-h"><span class="asb-l">Talisman</span></div>' +
        '<button class="asb-pick" id="asb-tal">' + (st.talSkill ? st.talSkill + ' +' + st.talPts + ' &middot; ' + st.talSlots + ' slots' : icon('plus') + ' Add talisman (manual)') + '</button></div>';

      h += '</div></div>';

      /* summary */
      h += '<div class="card"><div class="card-title">' + icon('shield') + 'Totals</div>' +
        '<div class="statline"><div class="stat"><div class="s-v">' + t.def + '</div><div class="s-l">Defense</div></div>' +
        '<div class="stat"><div class="s-v" style="color:#ff6a3d">' + t.res.fire + '</div><div class="s-l">Fire</div></div>' +
        '<div class="stat"><div class="s-v" style="color:#4da6ff">' + t.res.water + '</div><div class="s-l">Water</div></div>' +
        '<div class="stat"><div class="s-v" style="color:#ffd23a">' + t.res.thu + '</div><div class="s-l">Thunder</div></div>' +
        '<div class="stat"><div class="s-v" style="color:#9fe8ff">' + t.res.ice + '</div><div class="s-l">Ice</div></div>' +
        '<div class="stat"><div class="s-v" style="color:#9b7bff">' + t.res.dra + '</div><div class="s-l">Dragon</div></div></div>';

      /* skill activation */
      var trees = DB._vals.skills;
      var treeByName = {};
      for (var tr = 0; tr < trees.length; tr++) treeByName[trees[tr].name] = trees[tr];
      h += '<div class="card"><div class="card-title">' + icon('spark') + 'Skill Activation</div>';
      var any = false;
      var names = [];
      for (var name in t.totals) names.push(name);
      names.sort(function (a, b) { return t.totals[b] - t.totals[a]; });
      for (var n = 0; n < names.length; n++) {
        var skName = names[n];
        var pts = t.totals[skName];
        var tree = treeByName[skName];
        if (!tree) continue;
        var active = null;
        for (var s2 = tree.sk.length - 1; s2 >= 0; s2--) {
          if (pts >= tree.sk[s2].pts) { active = tree.sk[s2]; break; }
        }
        h += '<div class="asb-skill' + (active ? ' active' : '') + '">' +
          '<span class="sk-t">' + MH.skillTreeLinkByName(skName) + '</span><span class="muted">' + pts + ' pts' +
          (active ? ' &rarr; <span class="gold">' + esc(active.name) + '</span>' : '') + '</span></div>';
        any = true;
      }
      if (!any) h += '<div class="hint">Equip pieces and slot decorations to build skills.</div>';
      h += '</div>';

      /* decoration slots */
      h += '<div class="card"><div class="card-title">' + icon('gear') + 'Slot Decorations</div>' +
        '<div class="hint" style="margin-bottom:8px">Choose a piece above, then its decoration slots appear here.</div><div id="asb-decos" class="chip-row"></div></div>';

      /* save control */
      h += '<div class="card"><div class="card-title">' + icon('star') + 'Save To Register</div>' +
        '<div style="display:-webkit-flex;display:flex"><input id="asb-name" placeholder="Set name" style="-webkit-flex:1;flex:1;padding:9px 12px;background:#191209;color:#e6d9c3;border:2px solid #4a3722;border-radius:2px;outline:none;font-family:Verdana,Tahoma,Arial,sans-serif">' +
        '<button class="btn" id="asb-save" style="border-radius:2px 0 0 2px">SAVE</button></div></div>';

      /* the register itself */
      var sets = MH.state.asbSets || [];
      h += '<div class="section-h">' + icon('book') + 'Set Register (' + sets.length + ')<span class="section-h-line"></span></div>';
      if (sets.length) {
        h += '<ul class="row-list">';
        for (var ss = 0; ss < sets.length; ss++) {
          h += '<li class="row" data-set="' + ss + '"><div class="r-main"><div class="r-name">' + esc(sets[ss].name) + '</div>' +
            '<div class="r-sub">Def ' + sets[ss].def + ' &middot; ' + (sets[ss].skills || '—') + '</div></div>' +
            '<span class="r-arrow">\u25B6</span>' +
            '<button class="fav-btn" data-delset="' + ss + '">' + icon('x') + '</button></li>';
        }
        h += '</ul><div class="hint" style="margin-top:6px">Tap a set to view its full composition.</div>';
      } else {
        h += '<div class="card"><div class="hint">No sets saved yet — build one and press SAVE. Sets stay on this device, like the blacksmith\u2019s register.</div></div>';
      }

      view.innerHTML = h;

      /* slot pickers */
      var picks = view.querySelectorAll('.asb-pick[data-slot]');
      for (var p = 0; p < picks.length; p++) {
        picks[p].onclick = function () {
          var key = this.getAttribute('data-slot');
          pickArmor(key.charAt(0).toUpperCase() + key.slice(1), st[key], function (piece) {
            if (piece) {
              st[key] = piece;
              if (st.decos[key]) delete st.decos[key];
            } else { st[key] = null; }
            MH.save(); render();
          });
        };
      }

      /* talisman */
      document.getElementById('asb-tal').onclick = function () {
        MH.openModal('Talisman', function (box, close) {
          var trees = DB._vals.skills;
          var opt = '<option value="">— skill —</option>';
          for (var i = 0; i < trees.length; i++) opt += '<option value="' + esc(trees[i].name) + '"' + (trees[i].name === st.talSkill ? ' selected' : '') + '>' + esc(trees[i].name) + '</option>';
          box.innerHTML = '<div class="kv"><div class="k">Skill</div><div class="v"><select id="tal-s" style="width:100%;background:#191209;color:#e6d9c3;border:2px solid #4a3722;border-radius:2px;padding:8px">' + opt + '</select></div></div>' +
            '<div class="kv"><div class="k">Points</div><div class="v"><input id="tal-p" type="number" value="' + (st.talPts || 0) + '" min="0" max="14" style="width:90px;background:#191209;color:#e6d9c3;border:2px solid #4a3722;border-radius:2px;padding:8px"></div></div>' +
            '<div class="kv"><div class="k">Slots</div><div class="v"><input id="tal-sl" type="number" value="' + (st.talSlots || 0) + '" min="0" max="3" style="width:90px;background:#191209;color:#e6d9c3;border:2px solid #4a3722;border-radius:2px;padding:8px"></div></div>' +
            '<div style="margin-top:10px"><button class="btn" id="tal-ok">SAVE</button> <button class="btn ghost" id="tal-clear">CLEAR</button></div>';
          document.getElementById('tal-ok').onclick = function () {
            st.talSkill = document.getElementById('tal-s').value || null;
            st.talPts = parseInt(document.getElementById('tal-p').value, 10) || 0;
            st.talSlots = parseInt(document.getElementById('tal-sl').value, 10) || 0;
            MH.save(); close(); render();
          };
          document.getElementById('tal-clear').onclick = function () {
            st.talSkill = null; st.talPts = 0; st.talSlots = 0;
            MH.save(); close(); render();
          };
        });
      };

      /* decoration slots for equipped pieces */
      var decoBox = document.getElementById('asb-decos');
      var dhtml = '';
      var slotKeys = [['head', 'Head'], ['body', 'Body'], ['arms', 'Arms'], ['waist', 'Waist'], ['legs', 'Legs']];
      for (var dk = 0; dk < slotKeys.length; dk++) {
        var kk = slotKeys[dk][0];
        if (!st[kk] || !st[kk].slots) continue;
        var maxS = st[kk].slots;
        for (var sj = 0; sj < maxS; sj++) {
          var decoKey = kk + '_' + sj;
          var placed = st.decos[decoKey];
          if (placed) {
            dhtml += '<span class="chip small active" data-deco="' + kk + ':' + sj + '">' + esc(placed.name) + '</span>';
          } else {
            var used = 0;
            for (var ux = 0; ux < sj; ux++) {
              var pd = st.decos[kk + '_' + ux];
              if (pd) used += pd.slots || 1;
            }
            if (maxS - used >= 1) {
              dhtml += '<span class="chip small" data-deco="' + kk + ':' + sj + '">' + slotKeys[dk][1] + ' +' + (sj + 1) + ' ' + icon('plus') + '</span>';
            }
          }
        }
      }
      decoBox.innerHTML = dhtml || '<span class="hint">Equip pieces with slots first.</span>';
      decoBox.onclick = function (e) {
        var t = e.target;
        while (t && t !== decoBox && !(t.getAttribute && t.getAttribute('data-deco'))) t = t.parentNode;
        if (!t.getAttribute || !t.getAttribute('data-deco')) return;
        var parts = t.getAttribute('data-deco').split(':');
        var key = parts[0], sj2 = parseInt(parts[1], 10);
        var used = 0;
        for (var ux = 0; ux < sj2; ux++) {
          var pd = st.decos[key + '_' + ux];
          if (pd) used += pd.slots || 1;
        }
        var maxCap = (st[key] && st[key].slots ? st[key].slots : 0) - used;
        pickDeco(key + '_' + sj2, maxCap, function (d) {
          if (d) st.decos[key + '_' + sj2] = d; else delete st.decos[key + '_' + sj2];
          MH.save(); render();
        });
      };

      /* save set */
      document.getElementById('asb-save').onclick = function () {
        var name = document.getElementById('asb-name').value.trim() || 'Unnamed set';
        var t2 = tally();
        MH.state.asbSets = MH.state.asbSets || [];
        MH.state.asbSets.push({ name: name, def: t2.def, skills: activatedSkills(t2).join(', ') || '—', data: JSON.parse(JSON.stringify(st)) });
        MH.save();
        toast('Set saved to register');
        render();
      };

      /* register rows */
      var dels = view.querySelectorAll('[data-delset]');
      for (var d2 = 0; d2 < dels.length; d2++) {
        dels[d2].onclick = function (e) {
          e.stopPropagation();
          MH.state.asbSets.splice(parseInt(this.getAttribute('data-delset'), 10), 1);
          MH.save(); render();
          toast('Set deleted');
        };
      }
      var setsRows = view.querySelectorAll('.row[data-set]');
      for (var sr = 0; sr < setsRows.length; sr++) {
        setsRows[sr].onclick = function () {
          showSetDetail(parseInt(this.getAttribute('data-set'), 10));
        };
      }
    }

    render();
  });
};
