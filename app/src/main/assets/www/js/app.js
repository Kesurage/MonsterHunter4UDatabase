/* MH4U Database 2.0 — app shell: router, state, search */
'use strict';

/* ============================================================ state */

MH.state = {
  fav: store.get('fav', { m: [], w: [], a: [], i: [] }),
  asb: store.get('asb', null),
  asbSets: store.get('asbSets', []),
  kinsect: store.get('kinsect', { feeds: [] }),
  settings: store.get('settings', { theme: 'classic', animations: true }),
  chalPreset: store.get('chalPreset', { rank: 'auto', wc: 'auto', rcnt: 2 }),
  lastChal: store.get('lastChal', null)
};
MH.save = function () {
  store.set('fav', MH.state.fav);
  store.set('asb', MH.state.asb);
  store.set('asbSets', MH.state.asbSets);
  store.set('kinsect', MH.state.kinsect);
  store.set('settings', MH.state.settings);
  store.set('chalPreset', MH.state.chalPreset);
  store.set('lastChal', MH.state.lastChal);
};

/* ============================================================ settings: theme, motion */

MH.applySettings = function () {
  var s = MH.state.settings;
  if (s.theme && s.theme !== 'classic') document.body.setAttribute('data-theme', s.theme);
  else document.body.removeAttribute('data-theme');
  document.body.classList.toggle('no-anim', s.animations === false);
};




/* ============================================================ favorites */

MH.favBtn = function (type, id) {
  var on = MH.state.fav[type].indexOf(id) !== -1;
  return '<button class="fav-btn' + (on ? ' on' : '') + '" data-fav="' + type + ':' + id + '">' +
    icon(on ? 'starf' : 'star') + '</button>';
};

MH.bindFavButtons = function (root) {
  var btns = root.querySelectorAll('[data-fav]');
  for (var i = 0; i < btns.length; i++) {
    btns[i].onclick = function (e) {
      e.stopPropagation();
      var parts = this.getAttribute('data-fav').split(':');
      var type = parts[0], id = parseInt(parts[1], 10);
      var arr = MH.state.fav[type];
      var idx = arr.indexOf(id);
      if (idx === -1) { arr.push(id); toast('Added to favorites'); }
      else { arr.splice(idx, 1); toast('Removed from favorites'); }
      MH.save();
      this.classList.toggle('on');
      this.innerHTML = icon(idx === -1 ? 'starf' : 'star');
    };
  }
};

/* ============================================================ link helpers */

MH.itemLink = function (id) {
  return '<span class="inline-link" data-goto="#/item/' + id + '">' + esc(DB.itemName(id)) + '</span>';
};
MH.monsterLink = function (id) {
  var m = DB.byId('monsters', id);
  return '<span class="inline-link" data-goto="#/monster/' + id + '">' + esc(m ? m.name : 'Monster ' + id) + '</span>';
};
MH.questLink = function (id) {
  var q = DB.byId('quests', id);
  return '<span class="inline-link" data-goto="#/quest/' + id + '">' + esc(q && q.name ? q.name : 'Quest ' + id) + '</span>';
};
MH.locLink = function (id) {
  var l = DB.byId('locations', id);
  return '<span class="inline-link" data-goto="#/location/' + id + '">' + esc(l ? l.name : '—') + '</span>';
};
MH.locName = function (id) {
  var l = DB.byId('locations', id);
  return esc(l ? l.name : '—');
};
MH.skillTreeLinkByName = function (name) {
  var skills = DB._vals.skills;
  if (skills) {
    for (var i = 0; i < skills.length; i++) {
      if (skills[i].name === name) return '<span class="inline-link" data-goto="#/skill/' + skills[i].id + '">' + esc(name) + '</span>';
    }
  }
  return esc(name);
};
MH.weaponLink = function (id) {
  var w = DB.byId('weapons', id);
  return '<span class="inline-link" data-goto="#/weapon/' + id + '">' + esc(w ? w.name : 'Weapon ' + id) + '</span>';
};

/* probability bar helper — scaleX fill (compositor-only animation) */
MH.pbar = function (p) {
  var v = Math.max(0, Math.min(p, 100));
  return '<span class="pbar"><span class="pb-track"><span class="pb-fill" data-w="' + v +
    '" style="display:block;-webkit-transform:scaleX(' + (v / 100) + ');transform:scaleX(' + (v / 100) + ')"></span></span>' + p + '%</span>';
};

/* one delegated click handler drives every data-go / data-goto element,
   including anything rendered later (lists, search results, home menu) */
document.addEventListener('click', function (e) {
  var t = e.target;
  while (t && t !== document && !(t.getAttribute && (t.getAttribute('data-goto') || t.getAttribute('data-go')))) t = t.parentNode;
  if (t && t.getAttribute && t !== document) {
    var target = t.getAttribute('data-goto') || t.getAttribute('data-go');
    if (target) MH.go(target);
  }
});

/* ============================================================ modal */

MH.openModal = function (title, fill) {
  var ov = document.getElementById('modal-ov');
  var box = document.getElementById('modal-box');
  box.innerHTML = '<div class="modal-head"><h2>' + esc(title) + '</h2>' +
    '<button class="tb-btn" id="modal-x">' + icon('x') + '</button></div>';
  var body = document.createElement('div');
  body.className = 'modal-body';
  box.appendChild(body);
  ov.classList.remove('hidden');
  document.body.classList.add('scroll-lock');
  var close = function () { ov.classList.add('hidden'); box.innerHTML = ''; document.body.classList.remove('scroll-lock'); };
  MH.closeModal = close;
  document.getElementById('modal-x').onclick = close;
  ov.onclick = function (e) { if (e.target === ov) close(); };
  fill(body, close);
};
MH.closeModal = function () {
  var ov = document.getElementById('modal-ov');
  if (ov && !ov.classList.contains('hidden')) {
    ov.classList.add('hidden');
    document.getElementById('modal-box').innerHTML = '';
    document.body.classList.remove('scroll-lock');
  }
};

/* ============================================================ search overlay */

function openSearch() {
  var ov = document.getElementById('search-ov');
  var input = document.getElementById('search-input');
  var res = document.getElementById('search-results');
  ov.classList.remove('hidden');
  document.body.classList.add('scroll-lock');
  input.value = '';
  res.innerHTML = '<div class="hint" style="padding:20px;text-align:center">Type to search monsters, weapons, armor, items, quests, skills and locations.</div>';
  setTimeout(function () { input.focus(); }, 30);
  var handler = function () {
    var q = input.value.trim().toLowerCase();
    if (q.length < 2) {
      res.innerHTML = '<div class="hint" style="padding:20px;text-align:center">Keep typing…</div>';
      return;
    }
    DB.load('search').then(function (index) {
      var groups = { m: [], w: [], a: [], i: [], d: [], s: [], q: [], l: [] };
      var names = { m: 'Monsters', w: 'Weapons', a: 'Armor', i: 'Items', d: 'Decorations', s: 'Skills', q: 'Quests', l: 'Locations' };
      var limit = { m: 8, w: 10, a: 8, i: 12, d: 5, s: 6, q: 6, l: 4 };
      for (var i = 0; i < index.length; i++) {
        var e = index[i];
        if (e.n.toLowerCase().indexOf(q) === -1) continue;
        if (groups[e.t].length >= limit[e.t]) continue;
        groups[e.t].push(e);
      }
      var h = '';
      var any = false;
      for (var k in groups) {
        if (!groups[k].length) continue;
        any = true;
        h += '<div class="search-group"><div class="sg-h">' + names[k] + '</div><ul class="row-list">';
        for (var j = 0; j < groups[k].length; j++) {
          var r = groups[k][j];
          var go = { m: '#/monster/', w: '#/weapon/', a: '#/armor-piece/', i: '#/item/', d: '#/item/', s: '#/skill/', q: '#/quest/', l: '#/location/' }[r.t] + r.id;
          h += '<li class="row" data-go="' + go + '"><div class="r-main"><div class="r-name">' + esc(r.n) + '</div>' +
            '<div class="r-sub">' + esc(r.s || '') + '</div></div><span class="r-arrow">\u25B6</span></li>';
        }
        h += '</ul></div>';
      }
      res.innerHTML = any ? h : '<div class="hint" style="padding:20px;text-align:center">No results for “' + esc(input.value) + '”.</div>';
    });
  };
  input.oninput = debounce(handler, 110);
}
function closeSearch() {
  document.getElementById('search-ov').classList.add('hidden');
  document.body.classList.remove('scroll-lock');
}
document.getElementById('search-close').onclick = closeSearch;

/* ============================================================ router */

var ROUTES = [
  [/^#?\/?$/, function (v) { Views.home(v); }, 'MH4U DATABASE 3.0', false],
  [/^#\/monsters$/, function (v) { Views.monsters(v); }, 'MONSTER COMPENDIUM', true],
  [/^#\/monster\/(\d+)$/, function (v, m) { Views.monster(v, m[1]); }, 'MONSTER', true],
  [/^#\/weapons$/, function (v) { Views.weapons(v); }, 'WEAPON FORGE', true],
  [/^#\/weapons\/(.+)$/, function (v, m) { Views.weaponTree(v, decodeURIComponent(m[1])); }, 'FORGE TREE', true],
  [/^#\/weapon\/(\d+)$/, function (v, m) { Views.weapon(v, m[1]); }, 'WEAPON', true],
  [/^#\/glaive$/, function (v) { Views.weaponTree(v, 'Insect Glaive'); }, 'INSECT GLAIVE', true],
  [/^#\/armor$/, function (v) { Views.armor(v); }, 'ARMORY', true],
  [/^#\/armor-piece\/(\d+)$/, function (v, m) { Views.armorPiece(v, m[1]); }, 'ARMOR PIECE', true],
  [/^#\/asb(\/manual)?$/, function (v, p) { Views.asb(v, p); }, 'ARMOR BUILDER', true],
  [/^#\/items$/, function (v) { Views.items(v); }, 'ITEMS', true],
  [/^#\/item\/(\d+)$/, function (v, m) { Views.item(v, m[1]); }, 'ITEM', true],
  [/^#\/combining$/, function (v) { Views.combining(v); }, 'COMBINING', true],
  [/^#\/quests$/, function (v) { Views.quests(v); }, 'QUESTS', true],
  [/^#\/quest\/(\d+)$/, function (v, m) { Views.quest(v, m[1]); }, 'QUEST', true],
  [/^#\/arena\/(\d+)$/, function (v, m) { Views.arenaQuest(v, m[1]); }, 'ARENA QUEST', true],
  [/^#\/skills$/, function (v) { Views.skills(v); }, 'SKILLS', true],
  [/^#\/skill\/(\d+)$/, function (v, m) { Views.skill(v, m[1]); }, 'SKILL TREE', true],
  [/^#\/locations$/, function (v) { Views.locations(v); }, 'LOCATIONS', true],
  [/^#\/location\/(\d+)$/, function (v, m) { Views.location(v, m[1]); }, 'LOCATION', true],
  [/^#\/kitchen$/, function (v) { Views.kitchen(v); }, 'FELYNE KITCHEN', true],
  [/^#\/horns$/, function (v) { Views.horns(v); }, 'HORN SONGS', true],
  [/^#\/wyporium$/, function (v) { Views.wyporium(v); }, 'WYPORIUM', true],
  [/^#\/veggie$/, function (v) { Views.veggie(v); }, 'VEGGIE ELDER', true],
  [/^#\/favorites$/, function (v) { Views.favorites(v); }, 'FAVORITES', true],
  [/^#\/settings$/, function (v) { Views.settings(v); }, 'SETTINGS', true],
  [/^#\/challenge$/, function (v) { Views.challenge(v); }, 'CHALLENGE BOARD', true],
  [/^#\/saves$/, function (v) { Views.saves(v); }, 'SAVE STATUS', true],
  [/^#\/palicoes$/, function (v) { Views.palicoes(v); }, 'PALICOES', true],
  [/^#\/more$/, function (v) { Views.more(v); }, 'MORE', true]
];

/* bottom-bar highlight: every sub-view points at the tab that owns it */
var NAV_KEYS = { '': 'home', monsters: 'monsters', monster: 'monsters', weapons: 'weapons', weapon: 'weapons', glaive: 'weapons', armor: 'armor', 'armor-piece': 'armor', asb: 'armor', quests: 'quests', quest: 'quests', arena: 'quests', items: 'items', item: 'items', combining: 'items', challenge: 'home', saves: 'home', locations: 'home', location: 'home', skills: 'home', skill: 'home', kitchen: 'home', palicoes: 'home', horns: 'home', wyporium: 'home', veggie: 'home', more: 'more', favorites: 'more', settings: 'more' };

MH.route = function (isBack) {
  var hash = location.hash || '#/';
  var view = document.getElementById('view');

  var navKey = 'more';
  var seg = hash.replace(/^#\//, '').split('/')[0];
  if (NAV_KEYS[seg] !== undefined) navKey = NAV_KEYS[seg];
  var navs = document.querySelectorAll('.nav-item');
  for (var n = 0; n < navs.length; n++) {
    var k = navs[n].getAttribute('data-nav');
    navs[n].classList.toggle('active', k === navKey);
  }

  /* top-bar back arrow: visible on every screen except the home panel itself
     (sub-views like the Challenge Board highlight Home but still stack back) */
  document.getElementById('tb-back').classList.toggle('hidden', /^#?\/?$/.test(hash));

  for (var i = 0; i < ROUTES.length; i++) {
    var m = hash.match(ROUTES[i][0]);
    if (m) {
      document.getElementById('tb-title').textContent = ROUTES[i][2];
      window.scrollTo(0, 0);
      ROUTES[i][1](view, m);
      /* game-style panel slide: forward slides in from the right, back from the left */
      view.classList.remove('screen-in', 'screen-back');
      void view.offsetWidth;
      view.classList.add(isBack ? 'screen-back' : 'screen-in');
      /* big lists skip the per-card stagger (keeps low-end devices smooth) */
      view.classList.remove('heavy');
      if (view.querySelectorAll('.card, .m-card, .home-tile, .menu, .row').length > 40) {
        view.classList.add('heavy');
      }
      /* grow the weakness/probability bars after the panel lands */
      animateBars(view);
      return true;
    }
  }
  return false;
};

/* ============================================================
   Stack navigation.
   Views replace the URL instead of pushing history entries, so the
   hardware back button never walks a chain of hash changes — it pops
   our own stack and exits the app when the stack runs out.

   The six bottom-bar destinations are ROOT views. Switching between
   them never stacks (nothing to "go back to" inside the same level),
   going Home resets the stack, and everything else pushes normally —
   so back always climbs toward Home and exits from there, instead of
   replaying every tab hop the user ever made.
   ============================================================ */

MH.navStack = [];
var ROOT_VIEWS = { '#/': 1, '#/monsters': 1, '#/weapons': 1, '#/armor': 1, '#/quests': 1, '#/more': 1 };

MH.go = function (hash) {
  if (hash.charAt(0) !== '#') hash = '#' + hash;
  if (hash === location.hash) return;
  var from = location.hash || '#/';
  if (hash === '#/') {
    /* Home re-anchors the app: nothing left to unwind */
    MH.navStack.length = 0;
  } else if (ROOT_VIEWS[hash] && ROOT_VIEWS[from]) {
    /* tab-to-tab hop: keep the stack exactly as deep as it was */
  } else if (from !== '#/' || !ROOT_VIEWS[hash]) {
    MH.navStack.push(from);
  }
  history.replaceState(null, '', hash);
  if (!MH.route(false)) {
    /* unknown route: swap back to home without stacking the dead end */
    MH.navStack.length = 0;
    history.replaceState(null, '', '#/');
    MH.route(false);
  }
};

MH.back = function () {
  var prev = MH.navStack.pop();
  if (prev === undefined) return false;
  history.replaceState(null, '', prev);
  MH.route(true);
  return true;
};

/* called from the native layer when the hardware back button fires */
MH.androidBack = function () {
  var sov = document.getElementById('search-ov');
  if (sov && !sov.classList.contains('hidden')) { closeSearch(); return 'handled'; }
  var mov = document.getElementById('modal-ov');
  if (mov && !mov.classList.contains('hidden')) { MH.closeModal(); return 'handled'; }
  if (MH.back()) return 'handled';
  /* stack empty: one back lands on Home, the next one exits */
  if ((location.hash || '#/') !== '#/') { MH.go('#/'); return 'handled'; }
  return 'exit';
};

/* ============================================================ boot */

/* in-page #anchors never enter browser history — route them through the stack */
document.addEventListener('click', function (e) {
  var a = e.target;
  while (a && a.tagName !== 'A') a = a.parentNode;
  if (!a || !a.getAttribute) return;
  var href = a.getAttribute('href');
  if (href && href.charAt(0) === '#' && href !== '#') {
    e.preventDefault();
    MH.go(href);
  }
}, false);

window.addEventListener('hashchange', function () {
  /* only reached by external URL changes (deep link); route without stacking */
  MH.route(false);
});

document.getElementById('tb-search').onclick = openSearch;
document.getElementById('tb-back').onclick = function () {
  if (!MH.back()) MH.go('#/');
};
document.getElementById('tb-brand').onclick = function () { MH.go('#/'); };

/* boot: theme + motion settings first, then route the entry URL (deep links) */
MH.applySettings();
if (!MH.route(false)) {
  history.replaceState(null, '', '#/');
  MH.route(false);
}



/* boot: ember motes in the backdrop, splash fades once the first panel lands */
(function () {
  var splash = document.getElementById('splash');
  if (!splash) return;
  var dismiss = function () {
    splash.classList.add('done');
    setTimeout(function () {
      if (splash.parentNode) splash.parentNode.removeChild(splash);
    }, 400);
  };
  setTimeout(dismiss, 700);
})();
