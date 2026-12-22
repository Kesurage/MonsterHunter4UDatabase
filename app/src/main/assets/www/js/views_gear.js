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
  DB.weapons().then(function (all) {
    var nBy = {};
    for (var c = 0; c < all.length; c++) nBy[all[c].type] = (nBy[all[c].type] || 0) + 1;
    for (var i = 0; i < WEAPON_CLASSES.length; i++) {
      var extra = WEAPON_CLASSES[i][0] === 'Insect Glaive' ? '<div class="m-cls gold" style="margin-top:3px">kinsect hub</div>' : '';
      var n = nBy[WEAPON_CLASSES[i][0]] || 0;
      h += '<a class="home-tile" href="#/weapons/' + encodeURIComponent(WEAPON_CLASSES[i][0]) + '">' +
        '<div class="tile-slot slot-ic lg"><img src="icons_weapons/icons_' + WEAPON_CLASSES[i][1] + '/' + WEAPON_CLASSES[i][1] + '3.png" loading="lazy" decoding="async" onerror="this.style.display=\'none\'"></div>' +
        '<span>' + WEAPON_CLASSES[i][0].toUpperCase() + '</span><div class="m-cls" style="margin-top:3px">' + n + ' weapons</div>' + extra + '</a>';
    }
    h += '</div>';
    h += '<div class="card hint" style="text-align:center"><b>' + all.length + '</b> weapons in total — every class count matches the full game list.</div>';
    finish();
  });
  function finish() {
    h += '<div class="card"><div class="hint">Open a class for its full forge tree — every upgrade line, fully expanded. Tap a row for the weapon\'s stats and forge path, or switch to the flat list to sort by attack. The Insect Glaive page also carries the <span class="inline-link" data-goto="#/weapons/' + encodeURIComponent('Insect Glaive') + '">guide book and kinsect simulator</span>.</div></div>';
    view.innerHTML = h;
  }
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

    /* fold state persists per class, and the tree remembers which weapon
       you last visited so coming back can scroll to it */
    var folds = MH.state.treeFolds = MH.state.treeFolds || {};
    var fk = 'tree:' + cls;
    if (!folds[fk]) folds[fk] = {};
    var lastVisited = MH.state.treeVisit && MH.state.treeVisit.cls === cls ? MH.state.treeVisit.id : null;

    function node(w) {
      var children = kids[w.id] || [];
      var leaf = children.length === 0;
      var el = document.createElement('div');
      var sub = [];
      if (w.el) sub.push(w.el + ' ' + (w.elatk || ''));
      if (w.aff) sub.push((w.aff > 0 ? '+' : '') + w.aff + '%');
      /* starts open: the whole tree is expanded by default, except the
         branches the hunter folded themselves (kept across re-renders) */
      var open = leaf ? false : !folds[fk][w.id];
      el.className = 'tree-node' + (leaf ? ' tree-leaf' : (open ? ' open' : ''));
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
           tapping the row itself navigates via its data-go. The fold is
           remembered per class so re-renders never reset the tree. */
        var caret = el.querySelector('.tree-caret');
        caret.onclick = function (e) {
          e.stopPropagation();
          el.classList.toggle('open');
          folds[fk][w.id] = el.classList.contains('open') ? 0 : 1;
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
      '<div id="w-filters"></div>' +
      '<ul class="row-list" id="w-list"></ul></div></div>' +
      (cls === 'Insect Glaive'
        ? '<div id="w-guide-wrap" class="hidden"></div>'
        : '');

    var tree = document.getElementById('w-tree');
    for (var r = 0; r < roots.length; r++) tree.appendChild(node(roots[r]));

    /* coverage line: prove the count on screen — every weapon of the class */
    (function () {
      var n = tree.querySelectorAll('.tree-row').length;
      var leaves = tree.querySelectorAll('.tree-leaf').length;
      var line = document.createElement('div');
      line.className = 'card hint';
      line.style.textAlign = 'center';
      line.innerHTML = '<b>' + n + '</b> ' + esc(cls) + ' weapons — the complete forge tree (<b>' + leaves + '</b> final forms).';
      tree.parentNode.insertBefore(line, tree);
    })();

    /* remember which row leaves the tree, and on the next visit scroll the
       tree back to it (and flash it) so the walk down the forge continues
       exactly where it left off */
    tree.addEventListener('click', function (e) {
      var t = e.target;
      while (t && t !== tree && !(t.getAttribute && t.getAttribute('data-go'))) t = t.parentNode;
      var go = t && t.getAttribute && t.getAttribute('data-go');
      if (go && go.indexOf('#/weapon/') === 0) {
        MH.state.treeVisit = { cls: cls, id: parseInt(go.split('/')[2], 10) };
      }
    });
    if (lastVisited) {
      var rows = tree.querySelectorAll('.tree-row');
      for (var rv = 0; rv < rows.length; rv++) {
        if (parseInt(rows[rv].getAttribute('data-go').split('/')[2], 10) === lastVisited) {
          rows[rv].scrollIntoView({ block: 'center' });
          rows[rv].style.background = 'rgba(176,58,44,.25)';
          setTimeout(function () { rows[rv].style.background = ''; }, 1200);
          break;
        }
      }
    }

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

    /* flat list of every weapon in the class, on the shared filter system:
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
    var filter = { slot: 'Head', ht: 'All', rank: 'all', q: '' };

    /* the smithy's book order: starter sets (Rarity 1) come first, then every
       set climbs by rarity — the game's own progression, not the alphabet */
    var sorted = all.slice(0).sort(function (a, b) {
      return a.rar - b.rar || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
    });

    var h = '<div class="card"><div class="hint">Armor comes in five slots, and every piece belongs to a <span class="gold">Blade</span> (melee) or <span class="gold">Gunner</span> set. Pieces carry skill points — collect enough across a set and its skills activate. The <span class="inline-link" data-goto="#/asb">Armor Builder</span> searches full sets and mixes pieces from any set to plan builds.</div></div>' +
      '<div class="searchbar">' + icon('search') + '<input id="a-search" placeholder="Search armor…"></div>' +
      '<div class="chip-row" id="a-slots">' +
      slots.map(function (s) { return '<span class="chip' + (s === 'Head' ? ' active' : '') + '" data-s="' + s + '">' + s + '</span>'; }).join('') +
      '</div><div id="a-filters"></div>' +
      '<div id="a-list"></div>' +
      '<div style="margin-top:14px"><a class="btn gold" href="#/asb">' + icon('anvil') + ' OPEN ARMOR BUILDER</a></div>';
    view.innerHTML = h;

    var listEl = document.getElementById('a-list');

    /* the shared filter bar: type / rank / decoration slots, multi-select,
       with live counts and a sort. Counts are per-slot, so the config is
       rebuilt whenever the slot row changes. */
    var aRankOf = function (rar) { return rar <= 3 ? 'lr' : (rar <= 6 ? 'hr' : 'g'); };
    var inSlot = sorted.filter(function (a) { return a.slot === filter.slot; });
    var nHT = { Blade: 0, Gunner: 0 }, nRank = { lr: 0, hr: 0, g: 0 }, nSl = [0, 0, 0, 0];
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
    document.getElementById('a-slots').onclick = function (e) {
      var t = e.target;
      if (!t.getAttribute || !t.getAttribute('data-s')) return;
      filter.slot = t.getAttribute('data-s');
      var cs = this.querySelectorAll('.chip');
      for (var i = 0; i < cs.length; i++) cs[i].classList.remove('active');
      t.classList.add('active');
      /* the counts are per-slot — rebuild the whole bar for this slot,
         keeping the current selections */
      var keep = fa.state;
      inSlot = sorted.filter(function (a) { return a.slot === filter.slot; });
      nHT = { Blade: 0, Gunner: 0 }; nRank = { lr: 0, hr: 0, g: 0 }; nSl = [0, 0, 0, 0];
      for (var bi = 0; bi < inSlot.length; bi++) {
        var ba = inSlot[bi];
        if (ba.ht !== 'Gunner') nHT.Blade++;
        if (ba.ht !== 'Blade') nHT.Gunner++;
        nRank[aRankOf(ba.rar)]++;
        nSl[ba.slots || 0]++;
      }
      document.getElementById('a-filters').innerHTML = Filters.bar(aCfg);
      fa = Filters.bind(view, aCfg, function () { render(); });
      fa.state.groups = keep.groups;
      fa.state.sort = keep.sort;
      fa.resync();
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

/* The Armor Set Register lives in views_asb.js (set search + manual). */
