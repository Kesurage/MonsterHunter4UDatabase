/* MH4U Database 3.0 — core views: home, more, settings, favorites */
'use strict';

var Views = {};

/* Game menu list builder — every row carries an icon in a uniform slot */
function menuList(title, items) {
  var h = '<div class="menu"><div class="menu-head">' + esc(title) + '</div>';
  for (var i = 0; i < items.length; i++) {
    var it = items[i];
    h += '<div class="menu-item" data-go="#/' + it[0] + '">' +
      slotImg(it[4] || null, '', it[3] || 'claw') +
      '<div class="m-main"><div class="m-name">' + esc(it[1]) + '</div>' +
      '<div class="m-sub">' + esc(it[2]) + '</div></div>' +
      '<span class="r-arrow">\u25B6</span></div>';
  }
  h += '</div>';
  return h;
}

/* ============================================================ HOME */

Views.home = function (view) {
  var h = '';

  /* Challenge Board — quick rolls; the full system lives in its own section */
  h += '<div class="card roulette"><div class="card-title">' + icon('dice') + 'Challenge Board — Tonight\u2019s Hunt</div>' +
    '<div class="roulette-card" id="roulette-card">' +
    '<div class="r-sub">Roll a G-rank target or a full random contract</div>' +
    '</div>' +
    '<div style="display:-webkit-flex;display:flex;gap:8px">' +
    '<button class="btn" id="roll-g" style="-webkit-flex:1;flex:1">' + icon('dice') + ' G-RANK TARGET</button>' +
    '<button class="btn gold" id="roll-full" style="-webkit-flex:1;flex:1">' + icon('spark') + ' FULL CHALLENGE</button></div>' +
    '<div class="hint" style="margin-top:9px">Presets, rules and full stats on the <span class="inline-link" data-goto="#/challenge">Challenge Board</span>.</div></div>';

  /* Main menu — organized like the game's own menus */
  h += menuList('Hunter\u2019s Tools', [
    ['challenge', 'Challenge Board', 'G-rank rolls and randomized hunt contracts', 'dice', 'icons_items/Ticket-Red.png'],
    ['monsters', 'Monster Compendium', 'All 106 monsters by class and family', 'claw', 'icons_monster/MH4U-Rathalos_Icon.png'],
    ['weapons', 'Weapon Forge', '14 classes with full upgrade trees', 'sword', 'icons_weapons/icons_great_sword/great_sword9.png'],
    ['armor', 'Armory', 'Every armor piece with skills and crafting', 'shield', 'icons_armor/icons_head/head9.png'],
    ['asb', 'Armor Builder', 'Search sets, mix pieces, tally skills, save builds', 'anvil', 'icons_armor/icons_body/body9.png'],
    ['items', 'Items & Combining', 'Materials, source tracing and recipes', 'bag', 'icons_items/Liquid-Green.png'],
    ['combining', 'Item Combining Book', 'Every recipe with success rates', 'craft', 'icons_items/Book-Blue.png'],
    ['quests', 'Quests', 'Caravan, Guild Hall, Events and Arena by rank', 'scroll', 'icons_items/Ticket-Gold.png'],
    ['saves', 'Save Monitor', 'Track your real save: progress, box and records', 'book', 'icons_items/Book-White.png']
  ]);

  h += menuList('World', [
    ['locations', 'Locations', 'Maps, gathering spots and habitats', 'pin', 'icons_items/Map-Icon-White.png'],
    ['skills', 'Skills', 'Skill trees with armor and jewel sources', 'spark', 'icons_items/Jewel-Red.png'],
    ['kitchen', 'Felyne Kitchen', 'Food combos and ingredient unlocks', 'pot', 'icons_items/BBQSpit-Red.png'],
    ['palicoes', 'Palicoes', 'Forte guide, stringer system and team recipes', 'claw', 'icons_monster/MH4U-Felyne_Icon.png'],
    ['horns', 'Horn Songbook', 'All hunting horn melodies', 'horn', 'icons_weapons/icons_hunting_horn/hunting_horn9.png'],
    ['wyporium', 'Wyporium', 'Trade resources with unlock quests', 'swap', 'icons_items/Charm-Stone-Red.png'],
    ['veggie', 'Veggie Elder', 'Trades by location', 'carrot', 'icons_items/Sac-Red.png']
  ]);

  view.innerHTML = h;

  /* quick rolls hand off to the Challenge Board section, which owns the system */
  document.getElementById('roll-g').onclick = function () {
    MH.state.chalQuick = 'g';
    MH.go('#/challenge');
  };
  document.getElementById('roll-full').onclick = function () {
    MH.state.chalQuick = 'full';
    MH.go('#/challenge');
  };
};

/* ============================================================ MORE */

Views.more = function (view) {
  /* personal hub only — every game section lives on Home, no duplicates here */
  var h = menuList('Your Records', [
    ['favorites', 'Favorites', 'Your starred monsters, weapons, armor and items', 'heart'],
    ['settings', 'Settings & About', 'Themes, animations, data reset', 'gear']
  ]);
  h += '<div class="card"><div class="card-title">' + icon('info') + 'About</div>' +
    '<p class="muted" style="font-size:12.5px">MH4U Database 3.0 is an offline companion app for Monster Hunter 4 Ultimate — the community remake of the app originally created by <span class="gold">kamegami13 (DavianCorp)</span>.</p>' +
    '<p class="muted" style="font-size:12.5px;margin-top:8px">Game data compiled by the community and originally sourced from <span class="gold">Kiranico</span>. Monster Hunter is a trademark of Capcom. This is a fan-made, non-commercial reference tool under the MIT license.</p>' +
    '<p class="muted" style="font-size:12.5px;margin-top:8px">Source code: <span class="gold">github.com/Kesurage/MonsterHunter4UDatabase</span></p></div>';
  view.innerHTML = h;
};

/* ============================================================ SETTINGS */

var THEMES = [
  { id: 'classic', name: 'CLASSIC GOLD', dots: ['#6b5433', '#e2b465', '#b03a2c'] },
  { id: 'crimson', name: 'CRIMSON FANG', dots: ['#7a3a2e', '#e2a06a', '#c24838'] },
  { id: 'azure', name: 'AZURE FROST', dots: ['#3d5a78', '#a8c8e8', '#7e3a3a'] },
  { id: 'verdant', name: 'VERDANT WYLD', dots: ['#4a6636', '#cfe08a', '#8c3a2c'] }
];

Views.settings = function (view) {
  var s = MH.state.settings;
  var h = '';

  /* Appearance: color themes — frames and banners only, icons keep their art */
  h += '<div class="card"><div class="card-title">' + icon('spark') + 'Appearance</div>' +
    '<div class="set-row"><div class="sr-main"><div class="sr-name">COLOR THEME</div>' +
    '<div class="sr-sub">Retints frames, banners and accents. Icons and monster art keep their own colors.</div></div></div>' +
    '<div class="swatch-row" id="theme-row">';
  for (var t = 0; t < THEMES.length; t++) {
    h += '<div class="swatch' + (s.theme === THEMES[t].id ? ' active' : '') + '" data-theme="' + THEMES[t].id + '">' +
      '<div class="sw-dots">' + THEMES[t].dots.map(function (c) { return '<i style="background:' + c + '"></i>'; }).join('') + '</div>' +
      '<div class="sw-name">' + THEMES[t].name + '</div></div>';
  }
  h += '</div></div>';

  /* Motion */
  h += '<div class="card"><div class="card-title">' + icon('horn') + 'Motion</div>' +
    '<div class="set-row"><div class="sr-main"><div class="sr-name">ANIMATIONS</div>' +
    '<div class="sr-sub">3DS-style panel slides and button presses. Turn off on slower devices for a plain, instant menu.</div></div>' +
    '<div class="tgl' + (s.animations ? ' on' : '') + '" id="tgl-anim"></div></div>' +
    '</div>';

  /* Data & reset */
  h += '<div class="card"><div class="card-title">' + icon('gear') + 'Data & Reset</div>' +
    '<div class="kv"><div class="k">Favorites</div><div class="v">' +
    (MH.state.fav.m.length + MH.state.fav.w.length + MH.state.fav.a.length + MH.state.fav.i.length) + ' starred</div></div>' +
    '<div class="kv"><div class="k">Saved sets</div><div class="v">' + (MH.state.asbSets || []).length + ' armor set(s)</div></div>' +
    '<div class="kv"><div class="k">Kinsect plan</div><div class="v">' + ((MH.state.kinsect && MH.state.kinsect.feeds) || []).length + ' feed(s) planned</div></div>' +
    '<div style="margin-top:10px"><button class="btn ghost small" id="reset-all">Clear favorites, saved sets & kinsect plan</button></div></div>';

  h += '<div class="card"><div class="card-title">' + icon('info') + 'About</div>' +
    '<p class="muted" style="font-size:12.5px">MH4U Database 3.0 is an offline companion app for Monster Hunter 4 Ultimate — the community remake of the app originally created by <span class="gold">kamegami13 (DavianCorp)</span>.</p>' +
    '<p class="muted" style="font-size:12.5px;margin-top:8px">Game data compiled by the community and originally sourced from <span class="gold">Kiranico</span>. Monster Hunter is a trademark of Capcom. This is a fan-made, non-commercial reference tool under the MIT license.</p>' +
    '<p class="muted" style="font-size:12.5px;margin-top:8px">Source code: <span class="gold">github.com/Kesurage/MonsterHunter4UDatabase</span></p></div>';

  view.innerHTML = h;

  /* theme swatches */
  var swatches = document.getElementById('theme-row');
  swatches.onclick = function (e) {
    var sw = e.target;
    while (sw && sw !== this && !(sw.getAttribute && sw.getAttribute('data-theme'))) sw = sw.parentNode;
    if (!sw.getAttribute || !sw.getAttribute('data-theme')) return;
    MH.state.settings.theme = sw.getAttribute('data-theme');
    MH.save();
    MH.applySettings();
    var all = swatches.querySelectorAll('.swatch');
    for (var i = 0; i < all.length; i++) all[i].classList.remove('active');
    sw.classList.add('active');
    toast('Theme applied');
  };

  /* toggles */
  document.getElementById('tgl-anim').onclick = function () {
    MH.state.settings.animations = !MH.state.settings.animations;
    this.classList.toggle('on', MH.state.settings.animations);
    MH.save();
    MH.applySettings();
    toast(MH.state.settings.animations ? 'Animations on' : 'Animations off — maximum speed');
  };

  document.getElementById('reset-all').onclick = function () {
    MH.state.fav = { m: [], w: [], a: [], i: [] };
    MH.state.asbSets = [];
    MH.state.kinsect = { feeds: [] };
    MH.state.asb = null;
    MH.save();
    toast('Cleared. Refreshing…');
    setTimeout(function () { Views.settings(view); }, 250);
  };
};

/* ============================================================ FAVORITES */

Views.favorites = function (view) {
  view.innerHTML = loading();
  var fav = MH.state.fav;
  all([DB.monsters(), DB.weapons(), DB.armor(), DB.items()]).then(function () {
    var h = '<div class="section-h">' + icon('heart') + 'Favorites</div>';

    function section(title, ids, renderer) {
      if (!ids.length) return '';
      var inner = '';
      for (var i = 0; i < ids.length; i++) {
        var row = renderer(ids[i]);
        if (row) inner += row;
      }
      if (!inner) return '';
      return '<div class="card"><div class="card-title">' + icon('star') + title + ' (' + ids.length + ')</div><ul class="row-list">' + inner + '</ul></div>';
    }

    h += section('Monsters', fav.m, function (id) {
      var m = DB.byId('monsters', id);
      if (!m) return null;
      return Views._monsterRow(m);
    });
    h += section('Weapons', fav.w, function (id) {
      var w = DB.byId('weapons', id);
      if (!w) return null;
      return Views._weaponRow(w);
    });
    h += section('Armor', fav.a, function (id) {
      var a = DB.byId('armor', id);
      if (!a) return null;
      return Views._armorRow(a);
    });
    h += section('Items', fav.i, function (id) {
      var it = DB.byId('items', id);
      if (!it) return null;
      return Views._itemRow(it);
    });

    if (!fav.m.length && !fav.w.length && !fav.a.length && !fav.i.length) {
      h += '<div class="card" style="text-align:center"><div class="hint">Nothing starred yet. Tap the star on any monster, weapon, armor or item and it will show up here.</div></div>';
    }
    view.innerHTML = h;
    MH.bindFavButtons(view);
  });
};
