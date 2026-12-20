/* MH4U Database — shared utilities (ES5: runs on Android 5+ WebViews) */
'use strict';

var MH = window.MH = window.MH || {};

/* ---------------------------------------------------------------- DOM */
function el(tag, cls, html) {
  var n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html !== undefined && html !== null) n.innerHTML = html;
  return n;
}
function esc(s) {
  if (s === undefined || s === null) return '';
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function icon(name, cls) {
  return '<svg class="ic ' + (cls || '') + '"><use xlink:href="#i-' + name + '"/></svg>';
}

/* ---------------------------------------------------------------- XHR + cache */

var _dataCache = {};
function getJSON(path) {
  if (_dataCache[path]) return _dataCache[path];
  _dataCache[path] = new Promise(function (resolve, reject) {
    var xhr = new XMLHttpRequest();
    xhr.open('GET', path, true);
    xhr.onload = function () {
      if (xhr.status >= 200 && xhr.status < 300) {
        try { resolve(JSON.parse(xhr.responseText)); }
        catch (e) { reject(e); }
      } else { reject(new Error(xhr.status + ' ' + path)); }
    };
    xhr.onerror = function () { reject(new Error('network ' + path)); };
    xhr.send(null);
  });
  return _dataCache[path];
}

/* Promise helpers kept tiny & old-browser friendly */
function all(promises) {
  return Promise.all(promises);
}
function delay(ms, value) {
  return new Promise(function (r) { setTimeout(function () { r(value); }, ms); });
}

/* ---------------------------------------------------------------- localStorage state */

var store = {
  get: function (key, fallback) {
    try {
      var raw = window.localStorage.getItem('mh4u_' + key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (e) { return fallback; }
  },
  set: function (key, value) {
    try { window.localStorage.setItem('mh4u_' + key, JSON.stringify(value)); } catch (e) {}
  }
};

/* ---------------------------------------------------------------- game data helpers */

var ELEMS = ['fire', 'water', 'thu', 'ice', 'dra', 'poi', 'par', 'sle'];
var ELEM_LABEL = { fire: 'Fire', water: 'Water', thu: 'Thunder', ice: 'Ice', dra: 'Dragon', poi: 'Poison', par: 'Paralysis', sle: 'Sleep' };
var ELEM_COLOR = {
  fire: '#ff6a3d', water: '#4da6ff', thu: '#ffd23a', ice: '#9fe8ff', dra: '#9b7bff',
  poi: '#c86bff', par: '#ffe14a', sle: '#5ad1d1'
};
function elemChip(key, value) {
  var img = { fire: 'Fire', water: 'Water', thu: 'Thunder', ice: 'Ice', dra: 'Dragon', poi: 'Poison', par: 'Paralysis', sle: 'Sleep' }[key];
  return '<span class="el-chip" style="background:' + ELEM_COLOR[key] + '15;color:' + ELEM_COLOR[key] + ';border:1px solid ' + ELEM_COLOR[key] + '55">' +
    '<img src="icons_monster_info/' + img + '.png" onerror="this.style.display=\'none\'">' +
    ELEM_LABEL[key] + (value ? ' ' + value : '') + '</span>';
}

var SHARP_COLORS = ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#f5f5f5', '#8e24aa'];
var SHARP_NAMES = ['Red', 'Orange', 'Yellow', 'Green', 'Blue', 'White', 'Purple'];
function sharpBar(levels) {
  if (!levels) return '';
  var total = 0, i;
  for (i = 0; i < levels.length; i++) total += levels[i];
  if (total === 0) return '';
  var h = '<div class="sharp-bar">';
  for (i = 0; i < levels.length; i++) {
    if (!levels[i]) continue;
    var w = (levels[i] / total * 100);
    h += '<div style="width:' + w + '%;background:' + SHARP_COLORS[i] + '"></div>';
  }
  h += '</div>';
  return h;
}
function sharpnessCard(w) {
  if (!w.sharp) return '';
  var h = '<div class="card"><div class="card-title">' + icon('sword') + 'Sharpness</div>';
  h += '<div class="sharp"><div class="sharp-label">Base</div>' + sharpBar(w.sharp[0]) + '</div>';
  if (w.sharp[1] && w.sharp[1].join('') !== w.sharp[0].join('')) {
    h += '<div class="sharp"><div class="sharp-label">With Sharpness +1</div>' + sharpBar(w.sharp[1]) + '</div>';
  }
  h += '</div>';
  return h;
}

var RARITY_COLORS = ['#9e9e9e', '#b0bec5', '#8bc34a', '#4dd0e1', '#4da6ff', '#7e57c2', '#c86bff', '#ff8c3a', '#d24b3a', '#d9a24f'];
function rarityPips(r) {
  var c = RARITY_COLORS[Math.min(r, 10) - 1] || '#d9a24f';
  var h = '<span class="rarity"><span class="r-pip" style="background:' + c + '"></span>';
  h += '<span class="small muted">Rarity ' + r + '</span></span>';
  return h;
}
function slotsDots(n, filled) {
  var h = '', i;
  if (!n) return '<span class="muted small">—</span>';
  for (i = 0; i < n; i++) h += '<span class="slot-dot' + (filled && i < filled ? ' filled' : '') + '"></span>';
  return h;
}
function starStr(n) {
  var s = '';
  for (var i = 0; i < (n || 1); i++) s += '\u2605';
  return '<span class="stars">' + s + '</span>';
}

var WEAPON_SLUG = {
  'Great Sword': 'great_sword', 'Long Sword': 'long_sword', 'Sword and Shield': 'sword_and_shield',
  'Dual Blades': 'dual_blades', 'Hammer': 'hammer', 'Hunting Horn': 'hunting_horn',
  'Lance': 'lance', 'Gunlance': 'gunlance', 'Switch Axe': 'switch_axe',
  'Charge Blade': 'charge_blade', 'Insect Glaive': 'insect_glaive',
  'Light Bowgun': 'light_bowgun', 'Heavy Bowgun': 'heavy_bowgun', 'Bow': 'bow'
};
function weaponIcon(w) {
  return 'icons_weapons/icons_' + WEAPON_SLUG[w.type] + '/' + WEAPON_SLUG[w.type] + (Math.min(w.rar || 1, 10)) + '.png';
}
function armorIcon(a) {
  var slotMap = { Head: 'head', Body: 'body', Arms: 'arms', Waist: 'waist', Legs: 'legs' };
  return 'icons_armor/icons_' + slotMap[a.slot] + '/' + slotMap[a.slot] + (Math.min(a.rar || 1, 10)) + '.png';
}

function itemIcon(it) {
  if (it.icon) return 'icons_items/' + it.icon;
  return null;
}
function monsterIcon(m) {
  if (m.icon) return 'icons_monster/' + m.icon;
  return null;
}

/* Horn note colors */
var NOTE_COLORS = { W: '#f2ede2', B: '#5a8dd6', R: '#e05d4f', P: '#9b7bff', T: '#54c8c0', G: '#7fae5a', Y: '#e8c94f' };
function noteDots(notes) {
  var h = '';
  for (var i = 0; i < notes.length; i++) {
    var c = NOTE_COLORS[notes.charAt(i)] || '#f2ede2';
    h += '<span class="note-dot" style="background:' + c + '">' + notes.charAt(i) + '</span>';
  }
  return h;
}

/* Rank labels */
var RANK_LABEL = { LR: 'Low Rank', HR: 'High Rank', G: 'G Rank' };
function rankBadge(rank) {
  var cls = rank === 'LR' ? 'lr' : (rank === 'HR' ? 'hr' : 'g');
  return '<span class="badge ' + cls + '">' + RANK_LABEL[rank] + '</span>';
}

/* trap/status icon helpers for weakness rows */
function pctBar(v, color, label) {
  var v2 = Math.max(0, Math.min(v, 100));
  return '<div class="wk-row"><div class="wk-l">' + label + '</div>' +
    '<div class="wk-bar"><div class="wk-fill" data-w="' + v2 + '" style="-webkit-transform:scaleX(' + (v2 / 100) + ');transform:scaleX(' + (v2 / 100) + ');background:' + color + '"></div></div>' +
    '<div class="wk-v">' + v + '</div></div>';
}

/* weakness star rating (0-3 scale, as the game rates them) */
function starRow(v, max) {
  max = max || 3;
  var h = '<span class="wk-stars">';
  for (var i = 0; i < max; i++) h += i < v ? '\u2605' : '<span class="off">\u2605</span>';
  return h + '</span>';
}

/* grow the fill bars in a freshly rendered view — scaleX only, so the
   whole animation runs on the compositor and never touches layout */
function animateBars(root) {
  if (document.body.classList.contains('no-anim')) return;
  var bars = (root || document).querySelectorAll('.wk-fill[data-w], .pb-fill[data-w]');
  if (!bars.length) return;
  for (var i = 0; i < bars.length; i++) {
    bars[i].style.webkitTransform = 'scaleX(0)';
    bars[i].style.transform = 'scaleX(0)';
  }
  /* one forced style commit for the whole page, then set every target */
  void document.getElementById('view').offsetWidth;
  for (var j = 0; j < bars.length; j++) {
    var t = parseFloat(bars[j].getAttribute('data-w')) / 100;
    bars[j].style.webkitTransform = 'scaleX(' + t + ')';
    bars[j].style.transform = 'scaleX(' + t + ')';
  }
}

/* ember motes for the menu backdrop */
/* debounce: keep big list re-renders off the input hot path */
function debounce(fn, ms) {
  var t = 0;
  return function () {
    var self = this, args = arguments;
    clearTimeout(t);
    t = setTimeout(function () { fn.apply(self, args); }, ms || 110);
  };
}


/* uniform icon slot: every icon in the app sits in a game-style slot */
function slotImg(src, size, fallbackIcon) {
  var cls = size === 'lg' ? 'slot-ic lg' : (size === 'xl' ? 'slot-ic xl' : 'slot-ic');
  var inner = src ? '<img src="' + src + '" loading="lazy">' : icon(fallbackIcon || 'claw');
  return '<div class="' + cls + '">' + inner + '</div>';
}

function toast(msg) {
  var t = document.getElementById('toast');
  t.innerHTML = msg;
  t.classList.remove('hidden');
  clearTimeout(toast._t);
  toast._t = setTimeout(function () { t.classList.add('hidden'); }, 1600);
}

function loading() {
  return '<div class="loading"><div class="slot-ic lg"><img src="icons_monster/MH4U-Rathalos_Icon.png"></div><div style="margin-top:10px">Loading…</div></div>';
}
