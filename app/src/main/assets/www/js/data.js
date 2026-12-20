/* MH4U Database — data access layer (lazy loads JSON bundles, builds indexes) */
'use strict';

var DB = {
  _vals: {},   /* bundle name -> resolved array */
  _byId: {},   /* bundle name -> { id: row } */

  load: function (name) {
    var self = this;
    if (this._vals[name]) return Promise.resolve(this._vals[name]);
    return getJSON('data/' + name + '.json').then(function (rows) {
      self._vals[name] = rows;
      if (rows.length && rows[0] && rows[0].id !== undefined) {
        var map = {};
        for (var i = 0; i < rows.length; i++) map[rows[i].id] = rows[i];
        self._byId[name] = map;
      }
      return rows;
    });
  },

  get: function (name) { return this.load(name); },

  byId: function (name, id) {
    var map = this._byId[name];
    return map ? (map[id] || null) : null;
  },

  /* named helpers for hot paths */
  monsters: function () { return this.load('monsters'); },
  weapons: function () { return this.load('weapons'); },
  armor: function () { return this.load('armor'); },
  items: function () { return this.load('items'); },
  quests: function () { return this.load('quests'); },
  skills: function () { return this.load('skills'); },
  locations: function () { return this.load('locations'); },

  /* load several bundles at once */
  ensure: function (names) {
    return all(names.map(function (n) { return DB.load(n); }));
  },

  itemName: function (id) {
    var it = this.byId('items', id);
    return it ? it.name : ('Item #' + id);
  },

  /* ---------------- reverse indexes (built once, on demand) ---------------- */

  _builtFrom: null,  /* component item id -> [{out, q, t}] */
  builtInto: function (itemId) {
    var self = this;
    return this.load('components').then(function (comps) {
      if (!self._builtFrom) {
        self._builtFrom = {};
        for (var i = 0; i < comps.length; i++) {
          var c = comps[i];
          (self._builtFrom[c.i] = self._builtFrom[c.i] || []).push({ out: c.c, q: c.q, t: c.t });
        }
      }
      return self._builtFrom[itemId] || [];
    });
  },

  /* crafted-from: what materials make this item (created_item_id === itemId) */
  _craftedFrom: null,  /* created item id -> [{i, q, t}] */
  craftedFrom: function (itemId) {
    var self = this;
    return this.load('components').then(function (comps) {
      if (!self._craftedFrom) {
        self._craftedFrom = {};
        for (var i = 0; i < comps.length; i++) {
          var c = comps[i];
          (self._craftedFrom[c.c] = self._craftedFrom[c.c] || []).push({ i: c.i, q: c.q, t: c.t });
        }
      }
      return self._craftedFrom[itemId] || [];
    });
  },

  _itemDrops: null,  /* item id -> [{monster, rank, cond, p, stack}] */
  monsterDrops: function (itemId) {
    var self = this;
    return this.load('monsters').then(function (mons) {
      if (!self._itemDrops) {
        self._itemDrops = {};
        for (var i = 0; i < mons.length; i++) {
          var rew = mons[i].rew || [];
          for (var j = 0; j < rew.length; j++) {
            (self._itemDrops[rew[j].item] = self._itemDrops[rew[j].item] || [])
              .push({ m: mons[i].id, rank: rew[j].rank, cond: rew[j].cond, p: rew[j].perc, stack: rew[j].stack });
          }
        }
      }
      return self._itemDrops[itemId] || [];
    });
  },

  _questRewards: null, /* item id -> [{quest, slot, p, stack}] */
  questRewardsFor: function (itemId) {
    var self = this;
    return this.load('quests').then(function (quests) {
      if (!self._questRewards) {
        self._questRewards = {};
        for (var i = 0; i < quests.length; i++) {
          var rw = quests[i].rew || [];
          for (var j = 0; j < rw.length; j++) {
            (self._questRewards[rw[j].item] = self._questRewards[rw[j].item] || [])
              .push({ q: quests[i].id, slot: rw[j].slot, p: rw[j].p, stack: rw[j].stack });
          }
        }
      }
      return self._questRewards[itemId] || [];
    });
  },

  _gatherIdx: null, /* item id -> [{loc, area, site, rank, p}] */
  gatheringFor: function (itemId) {
    var self = this;
    return this.load('locations').then(function (locs) {
      if (!self._gatherIdx) {
        self._gatherIdx = {};
        for (var i = 0; i < locs.length; i++) {
          var g = locs[i].gath || [];
          for (var j = 0; j < g.length; j++) {
            (self._gatherIdx[g[j].item] = self._gatherIdx[g[j].item] || [])
              .push({ loc: locs[i].name, area: g[j].area, site: g[j].site, rank: g[j].rank, p: g[j].p });
          }
        }
      }
      return self._gatherIdx[itemId] || [];
    });
  },

  /* combining results that produce itemId, and combos that consume it */
  combosFor: function (itemId) {
    var self = this;
    return this.load('combining').then(function (combos) {
      var makes = [], uses = [];
      for (var i = 0; i < combos.length; i++) {
        if (combos[i].out === itemId) makes.push(combos[i]);
        if (combos[i].a === itemId || combos[i].b === itemId) uses.push(combos[i]);
      }
      return { makes: makes, uses: uses };
    });
  },

  /* full source summary for one item */
  itemSources: function (itemId) {
    var self = this;
    return all([
      this.gatheringFor(itemId), this.monsterDrops(itemId), this.questRewardsFor(itemId),
      this.combosFor(itemId), this.builtInto(itemId),
      this.load('wyporium'), this.load('veggie')
    ]).then(function (res) {
      var wypo = [], veg = [], i;
      var ws = self._vals.wyporium, vs = self._vals.veggie;
      for (i = 0; i < ws.length; i++) if (ws[i].out === itemId) wypo.push(ws[i]);
      for (i = 0; i < vs.length; i++) if (vs[i].get === itemId) veg.push(vs[i]);
      return {
        gather: res[0], monster: res[1], quest: res[2],
        combos: res[3], builtInto: res[4], wypo: wypo, veggie: veg
      };
    });
  }
};
