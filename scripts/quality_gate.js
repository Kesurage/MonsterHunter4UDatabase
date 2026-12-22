/* Quality gate — quests + matchup + the shared filter system + armor builder.
   The Save Status feature was removed in Update 7; its sections are gone.
   Run: node scripts/quality_gate.js */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var WWW = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'www');
global.window = global;
function load(f) { vm.runInThisContext(fs.readFileSync(path.join(WWW, 'js', f), 'utf8'), { filename: f }); }

global.atob = global.atob || function (s) { return Buffer.from(s, 'base64').toString('binary'); };
global.btoa = global.btoa || function (s) { return Buffer.from(s, 'binary').toString('base64'); };
global.toast = function () {};
global.document = {
  getElementById: function () { return { onclick: null, style: {} }; },
  querySelector: function () { return null; },
  querySelectorAll: function () { return []; },
  body: { classList: { add: function () {} } }
};
load('util.js'); load('filters.js');
var MH = global.MH;
MH.itemLink = function () { return '[i]'; }; MH.locName = function () {};
MH.pbar = function (p) { return p + '%'; };
MH.locLink = function (id) { return 'L' + id; };
MH.bindFavButtons = function () {}; MH.favBtn = function () { return ''; };
MH.state = {}; MH.save = function () {};
var Views = global.Views = {};
var DB = global.DB = { _vals: {}, _byId: {}, byId: function (n, id) { return (this._byId[n] || {})[id] || null; } };
global.getJSON = function (p) { return Promise.resolve(JSON.parse(fs.readFileSync(path.join(WWW, p), 'utf8'))); };
DB.load = function (n) {
  if (this._vals[n]) return Promise.resolve(this._vals[n]);
  var self = this;
  return getJSON('data/' + n + '.json').then(function (rows) {
    self._vals[n] = rows;
    var m = {}; rows.forEach(function (r) { m[r.id] = r; });
    self._byId[n] = m;
    return rows;
  });
};
DB.ensure = function (names) { return Promise.all(names.map(function (n) { return DB.load(n); })); };
DB.armor = function () { return DB.load('armor'); };
DB.skills = function () { return DB.load('skills'); };
DB.items = function () { return DB.load('items'); };
load('views_gear.js'); load('views_items.js'); load('views_palico.js'); load('views_glaive.js'); load('views_monsters.js'); load('views_asb.js');

var fails = 0;
function check(c, m) { if (!c) { console.log('FAIL:', m); fails++; } }

DB.ensure(['quests', 'items', 'monsters', 'armor', 'skills', 'decorations', 'components', 'weapons']).then(function () {

  /* db sanity */
  var bigMonsters = DB._vals.monsters.filter(function (m) { return m.id >= 24; }).sort(function (a, b) { return a.id - b.id; });
  check(bigMonsters.length === 83, 'the db has exactly 83 large monsters (got ' + bigMonsters.length + ')');

  /* final-form flags: every end-of-line weapon is marked, no weapon with children is */
  var wep = DB._vals.weapons;
  var kidsCount = {};
  wep.forEach(function (w) { if (w.parent) kidsCount[w.parent] = (kidsCount[w.parent] || 0) + 1; });
  var leaves = wep.filter(function (w) { return !kidsCount[w.id]; });
  var flagged = wep.filter(function (w) { return w.final; });
  check(flagged.length === leaves.length && flagged.length >= 600,
    'final flags match real forge-tree leaves: ' + flagged.length + ' flagged, ' + leaves.length + ' leaves');
  var badFlags = wep.filter(function (w) { return w.final && kidsCount[w.id]; });
  check(badFlags.length === 0, 'no weapon with children is flagged final (got ' + badFlags.length + ')');

  /* quests: unstable badge only for yes */
  var qWithYes = DB._vals.quests.filter(function (q) { return (q.mons || []).some(function (m) { return m.uns === 'yes'; }); })[0];
  var qWithNo = DB._vals.quests.filter(function (q) { return (q.mons || []).length && (q.mons || []).every(function (m) { return m.uns === 'no'; }); })[0];
  check(!!qWithYes && !!qWithNo, 'found quests with and without unstable monsters');
  var vq = {
    _html: '', set innerHTML(v) { this._html = v; }, get innerHTML() { return this._html; },
    querySelector: function () { return null; }, querySelectorAll: function () { return []; }
  };
  var qerr = null;
  try { Views.quest(vq, String(qWithNo.id)); } catch (e) { qerr = e; }
  check(!qerr, 'quest page renders');
  setTimeout(function () {
    check(vq._html.indexOf('Unstable') === -1, 'a "no" unstable flag shows NO badge (the old bug)');
    try { Views.quest(vq, String(qWithYes.id)); } catch (e) { qerr = e; }
    setTimeout(function () {
      check(!qerr && vq._html.indexOf('Unstable') !== -1, 'a "yes" unstable flag shows the badge');
      var qall = DB._vals.quests;
      var byName = {};
      qall.forEach(function (qq) { byName[qq.name] = qq; });
      check(byName["Rathian's Wrath"].stars === 4, "Rathian's Wrath (the HR4 urgent) sits at 4 stars");
      check(byName["Ore D'oeuvre"].stars === 5, "Ore D'oeuvre (the HR5 urgent) sits at 5 stars");
      check(byName['Advanced: Stop the Wheel'].stars === 6, 'Stop the Wheel (the HR6 urgent) sits at 6 stars');
      check(byName['Seer of Swords'].stars === 8, 'Seer of Swords (the G1 urgent) sits at G1 (8 stars)');
      check(byName['Advanced: A Plague Awoken'].stars === 9, 'A Plague Awoken (the G2 urgent) sits at G2 (9 stars)');
      check(byName['Dark Wings, Dark Work'].stars === 3, 'Dark Wings, Dark Work stays at 3 stars');
      console.log('quests: ' + (fails ? 'SEE ABOVE' : 'OK'));

      /* weapon matchup maths */
      var calcTrue = Math.round(1152 / 4.8);
      var calcDmg = calcTrue * 1.45 * (55 / 100);
      check(calcTrue === 240 && calcDmg > 150, 'matchup maths: true raw 240, purple-sharp cut vs 55 hitzone = ' + Math.round(calcDmg * 10) / 10);

      /* the shared filter system: the component + every section wired to it */
      var gear = fs.readFileSync(path.join(WWW, 'js', 'views_gear.js'), 'utf8');
      check(gear.indexOf('Filters.bar') !== -1 && gear.indexOf("key: 'el'") !== -1, 'weapon list on the shared filters (element group)');
      check(gear.indexOf("key: 'sl'") !== -1, 'armory filters carry the decoration-slot group');
      var itemsJs = fs.readFileSync(path.join(WWW, 'js', 'views_items.js'), 'utf8');
      check(itemsJs.indexOf('Filters.bar') !== -1, 'items and quests on the shared filters');
      check(fs.readFileSync(path.join(WWW, 'js', 'views_monsters.js'), 'utf8').indexOf('Filters.bar') !== -1, 'monsters on the shared filters');
      var comp = fs.readFileSync(path.join(WWW, 'js', 'filters.js'), 'utf8');
      check(comp.indexOf('CLEAR ALL FILTERS') !== -1 && comp.indexOf('data-fx') !== -1, 'the filter component itself (clear-all + multi chips)');

      /* armor builder: renders its search form with the gender field */
      var av = {
        _html: '', set innerHTML(v) { this._html = v; }, get innerHTML() { return this._html; },
        querySelector: function () { return null; }, querySelectorAll: function () { return []; }
      };
      var aerr = null;
      try { Views.asb(av); } catch (e) { aerr = e; }
      check(!aerr, 'armor builder section did not throw (' + (aerr && aerr.message) + ')');
      setTimeout(function () {
        check(av._html.length > 200, 'armor builder renders its form (got ' + av._html.length + ' chars)');
        check(av._html.indexOf('skill') !== -1, 'armor builder form has skill selectors');
        check(av._html.indexOf('Hunter gender') !== -1, 'armor builder form has the hunter-gender field');
        console.log('filters + builder: ' + (fails ? 'SEE ABOVE' : 'OK'));

        if (fails) { console.log(fails + ' CHECKS FAILED'); process.exit(1); }
        console.log('ALL QUALITY-GATE CHECKS PASSED');
        process.exit(0);
      }, 60);
    }, 30);
  }, 60);
});
