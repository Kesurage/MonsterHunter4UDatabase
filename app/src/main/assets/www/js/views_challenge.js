/* MH4U Database 3.0 — Challenge Board v3: G-rank target rolls and random
   hunt contracts. Each full challenge now requisitions ARMOR too — from a
   free choice to a complete matching set, low-rank-only gear, ragtag or
   slotless builds — always legal for the drawn weapon (gunner weapons only
   get gunner-wearable sets). Difficulty weighs the armor requisition and
   the weapon matchup, rule pulls cool down between rolls, and Time Attack
   never lands twice in a row. */
'use strict';

/* ---------------------------------------------------------- rule pool */
var CHAL_RULES = [
  { id: 'time',    icon: 'clock',  name: 'Time Attack',    text: 'Clear the contract within 15 minutes.',        w: 1 },
  { id: 'nocart',  icon: 'heart',  name: 'Zero Carts',     text: 'No faints allowed — one cart fails the run.',   w: 2 },
  { id: 'capture', icon: 'lock',   name: 'Capture Only',   text: 'End it with a trap and Tranq Bombs — no kill.', w: 2 },
  { id: 'break',   icon: 'target', name: 'Break {P}',      text: 'Break the {P} before the hunt ends.',            w: 2, dyn: 'part' },
  { id: 'tail',    icon: 'sword', name: 'Tail Cut',       text: 'Sever the tail before the hunt ends.',          w: 2, dyn: 'tail' },
  { id: 'solo',    icon: 'claw',   name: 'True Solo',      text: 'No Palicoes on this hunt.',                     w: 2 },
  { id: 'notrap',  icon: 'x',      name: 'No Traps',      text: 'Pitfall and Shock Traps are banned.',           w: 1 },
  { id: 'noflash', icon: 'eye',    name: 'No Flash',      text: 'Flash and Dung Bombs are banned.',              w: 1 },
  { id: 'supply',  icon: 'bag',    name: 'Supply Run',    text: 'Supply-box items only — bring nothing else.',   w: 1 },
  { id: 'fashion', icon: 'shield',name: 'Fashion Hunt',  text: 'No armor skills — the set is pure fashion.',    w: 1 }
];

/* armor requisitions: from free choice to deliberately punishing builds */
var CHAL_ARMOR = [
  { id: 'free',    icon: 'shield', sev: 0, w: 34, name: 'Free Choice',
    text: 'Any armor you like — wear whatever gets it done.' },
  { id: 'fullset', icon: 'anvil',  sev: 1, w: 18, name: 'Full Set',
    text: 'Wear the complete matching set — all five pieces, no mixing.' },
  { id: 'lowgear', icon: 'claw',   sev: 3, w: 8,  name: 'Low Rank Gear',
    text: 'Every armor piece must be rarity 3 or lower — starter gear, whatever the target is.' },
  { id: 'ragtag',  icon: 'dice',   sev: 1, w: 10, name: 'Ragtag',
    text: 'Each of the five pieces must come from a different armor family.' },
  { id: 'samerar', icon: 'gear',   sev: 1, w: 8,  name: 'Uniform Rarity',
    text: 'All five pieces must share the same rarity.' },
  { id: 'noslots', icon: 'x',      sev: 2, w: 7,  name: 'Slotless',
    text: 'Every piece must have 0 decoration slots — no jewels anywhere.' },
  { id: 'notal',   icon: 'lock',   sev: 1, w: 8,  name: 'No Talisman',
    text: 'No talisman allowed — armor and weapon only.' }
];

var CHAL_TAGS = ['Wycademy Request', 'Caravaneer\u2019s Trial', 'Guild Contract', 'Everwood Rumor',
  'Trophy Hunt', 'Arena Wager', 'Dundorma Notice', 'Prowler\u2019s Pick', 'Master\u2019s Test'];

var CHAL_RANKS = [['auto', 'AUTO'], ['LR', 'LOW RANK'], ['HR', 'HIGH RANK'], ['G', 'G RANK']];
var CHAL_BANDS = [['any', 'ANY'], ['easy', 'EASY \u22645'], ['hard', 'HARD \u22657']];
var CHAL_TARGETS = [['any', 'ANY'], ['elder', 'ELDER DRAGONS']];
var CHAL_INTENSITY = [0, 1, 2, 3];

var CHAL_GUNNER_CLASSES = ['Bow', 'Light Bowgun', 'Heavy Bowgun'];

function chalPick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

/* ---------------------------------------------------------- stat reads */

function chalWeakElems(m) {
  var out = [];
  if (m.wk && m.wk.length) {
    var w0 = m.wk[0];
    var keys = ['fire', 'water', 'thu', 'ice', 'dra'];
    for (var i = 0; i < keys.length; i++) {
      if (w0[keys[i]] && w0[keys[i]] >= 2) out.push({ key: keys[i], stars: w0[keys[i]] });
    }
    out.sort(function (a, b) { return b.stars - a.stars; });
  }
  return out;
}

function chalBestHitzone(m) {
  if (!m.dmg || !m.dmg.length) return null;
  var best = null, bestV = -1;
  for (var i = 0; i < m.dmg.length; i++) {
    var v = Math.max(m.dmg[i].cut || 0, m.dmg[i].imp || 0, m.dmg[i].shot || 0);
    if (v > bestV) { bestV = v; best = m.dmg[i]; }
  }
  return best ? { part: best.part, val: bestV } : null;
}

function chalBosses(rank) {
  var mons = DB._vals.monsters || [];
  var out = [];
  for (var i = 0; i < mons.length; i++) {
    if (mons[i].cls !== 'Boss') continue;
    var rew = mons[i].rew || [];
    for (var r = 0; r < rew.length; r++) {
      if (rew[r].rank === rank) { out.push(mons[i]); break; }
    }
  }
  if (!out.length) out = mons.filter(function (m) { return m.cls === 'Boss'; });
  return out;
}

function chalQuests(m, rank) {
  var lo = rank === 'G' ? 8 : rank === 'HR' ? 4 : 1;
  var hi = rank === 'G' ? 10 : rank === 'HR' ? 7 : 3;
  var out = [];
  var ids = m.quests || [];
  for (var i = 0; i < ids.length; i++) {
    var q = DB.byId('quests', ids[i]);
    if (!q || q.stars < lo || q.stars > hi) continue;
    if (q.hub === 'Guild' || q.hub === 'Event') out.push(q);
  }
  out.sort(function (a, b) { return a.stars - b.stars; });
  return out;
}

/* weapon class -> armor the hunter can legally wear with it */
function chalWeaponHT(cls) {
  return CHAL_GUNNER_CLASSES.indexOf(cls) !== -1 ? 'Gunner' : 'Blade';
}

/* ---------------------------------------------------------- armor sets */

/* strip the slot word from an armor name: "Kecha Cap S" -> "Kecha S" */
var CHAL_SLOT_WORDS = {
  Cap: 1, Helm: 1, Hood: 1, Mask: 1, Hat: 1, Circlet: 1, Turban: 1, Bandana: 1, Feather: 1,
  Visor: 1, Face: 1, Tricorne: 1, Tiara: 1,
  Mail: 1, Vest: 1, Robe: 1, Shirt: 1, Suit: 1, Garb: 1, Jacket: 1, Duster: 1, Plate: 1,
  Suspenders: 1, Chestplate: 1, Coat: 1,
  Braces: 1, Guards: 1, Vambraces: 1, Gauntlets: 1, Gloves: 1, Armlets: 1, Cuffs: 1,
  Belt: 1, Tassets: 1, Faulds: 1, Kilt: 1, Pouch: 1, Wrap: 1, Skirt: 1,
  Greaves: 1, Leggings: 1, Boots: 1, Pants: 1, Trousers: 1, Hakama: 1, Socks: 1,
  Sandals: 1, Feet: 1, Cuisses: 1, Jammers: 1
};

function chalArmorSetKey(name) {
  var out = [];
  var parts = name.split(' ');
  for (var i = 0; i < parts.length; i++) {
    if (!CHAL_SLOT_WORDS[parts[i]]) out.push(parts[i]);
  }
  var key = out.join(' ').trim();
  return key || name;
}

/* all complete 5-piece sets, keyed by set name; each entry covers
   Head..Legs. Filtered to pieces a given hunter type can legally wear
   with the drawn weapon, and unisex pieces so any hunter can equip it. */
var CHAL_SETS_CACHE = {};
function chalFullSets(ht) {
  var ck = ht || 'All';
  if (CHAL_SETS_CACHE[ck]) return CHAL_SETS_CACHE[ck];
  var armor = DB._vals.armor || [];
  var bySet = {};
  for (var i = 0; i < armor.length; i++) {
    var a = armor[i];
    if (ht && a.ht !== 'Both' && a.ht !== ht) continue;
    if (a.gender && a.gender !== 'Both') continue;
    var key = chalArmorSetKey(a.name);
    if (!bySet[key]) bySet[key] = {};
    bySet[key][a.slot] = a;
  }
  var sets = [];
  for (var k in bySet) {
    var g = bySet[k];
    if (g.Head && g.Body && g.Arms && g.Waist && g.Legs) {
      sets.push({ name: k, pieces: [g.Head, g.Body, g.Arms, g.Waist, g.Legs] });
    }
  }
  sets.sort(function (a, b) { return a.pieces[0].rar - b.pieces[0].rar; });
  CHAL_SETS_CACHE[ck] = sets;
  return sets;
}

/* roll the armor requisition; always legal for the weapon type */
function chalRollArmor(rank, weaponClass) {
  var ht = weaponClass ? chalWeaponHT(weaponClass) : null;
  var pool = [];
  for (var p = 0; p < CHAL_ARMOR.length; p++) {
    if (CHAL_ARMOR[p].id === 'fullset' && !chalFullSets(ht).length) continue;
    pool.push(CHAL_ARMOR[p]);
  }
  var total = 0;
  for (var w = 0; w < pool.length; w++) total += pool[w].w;
  var roll = Math.random() * total;
  var chosen = pool[pool.length - 1];
  for (var c = 0; c < pool.length; c++) {
    roll -= pool[c].w;
    if (roll <= 0) { chosen = pool[c]; break; }
  }

  var out = { id: chosen.id, sev: chosen.sev, set: null, pieces: null, low: 0 };
  if (chosen.id === 'fullset') {
    var sets = chalFullSets(ht);
    var set = chalPick(sets);
    /* the severest flavour: sometimes force a low-rank set against anything */
    if (rank !== 'LR' && Math.random() < 0.3) {
      var low = sets.filter(function (s) { return s.pieces[0].rar <= 4; });
      if (low.length) set = chalPick(low);
    }
    out.set = set.name;
    out.pieces = set.pieces.map(function (p) { return p.id; });
    out.sev = set.pieces[0].rar <= 3 ? 3 : (set.pieces[0].rar <= 6 ? 2 : 1);
    if (rank === 'G' && set.pieces[0].rar <= 6) out.sev += 1;
    out.low = set.pieces[0].rar;
  }
  if (chosen.id === 'lowgear' && rank === 'G') out.sev = 4;
  return out;
}

/* ---------------------------------------------------------- difficulty */

function chalDifficulty(m, rank, ruleCount, armor, weapon) {
  var d = rank === 'G' ? 7 : rank === 'HR' ? 4 : 2;
  if (m.type === 'Elder Dragon') d += 2;
  if (/^(Apex|Raging|Savage|Furious|Chaotic|Berserk)\s/.test(m.name)) d += 1;
  var weak = chalWeakElems(m);
  if (!weak.length) d += 1;
  d += Math.max(0, ruleCount - 1);
  if (rank === 'G' && ruleCount >= 3) d += 1;
  /* the requisition bites */
  if (armor) d += armor.sev || 0;
  /* the weapon matchup: under-ranked steel hurts */
  if (weapon) {
    if (rank === 'G' && weapon.rar <= 3) d += 2;
    else if (rank === 'G' && weapon.rar <= 5) d += 1;
    else if (rank === 'HR' && weapon.rar <= 2) d += 1;
    if (weapon.el && weak.length) {
      var elMap = { fire: 'Fire', water: 'Water', thu: 'Thunder', ice: 'Ice', dra: 'Dragon' };
      if (weapon.el === elMap[weak[0].key]) d -= 1;   /* elemental edge */
    }
  }
  return Math.max(1, Math.min(10, d));
}

function chalDifficultyLabel(d) {
  if (d <= 2) return 'ROOKIE';
  if (d <= 4) return 'SEASONED';
  if (d <= 6) return 'VETERAN';
  if (d <= 8) return 'MASTER';
  return 'LEGEND';
}

function chalReward(stars, rank) {
  var mult = rank === 'G' ? 3 : rank === 'HR' ? 2 : 1;
  var z = (250 + 450 * stars) * mult;
  return Math.round(z / 10) * 10;
}

/* ---------------------------------------------------------- weapon roll */

/* draw a real weapon of the class, usually matching the target's weakness */
function chalRollWeapon(cls, rank, m) {
  var bands = { LR: [1, 3], HR: [4, 6], G: [7, 10] };
  var b = bands[rank] || [1, 10];
  var all = DB._vals.weapons || [];
  var pool = [], fallback = [];
  for (var i = 0; i < all.length; i++) {
    if (all[i].type !== cls) continue;
    fallback.push(all[i]);
    if (all[i].final && all[i].rar >= b[0] && all[i].rar <= b[1]) pool.push(all[i]);
  }
  if (!pool.length) pool = fallback;
  if (!pool.length) return null;

  var weak = chalWeakElems(m);
  var elMap = { fire: 'Fire', water: 'Water', thu: 'Thunder', ice: 'Ice', dra: 'Dragon' };
  var elName = weak.length ? elMap[weak[0].key] : null;
  var matching = [];
  if (elName) {
    for (var k = 0; k < pool.length; k++) if (pool[k].el === elName) matching.push(pool[k]);
  }
  if (matching.length && Math.random() < 0.6) return chalPick(matching);
  return chalPick(pool);
}

/* ---------------------------------------------------------- rendering */

function chalHitzoneLine(m) {
  var hz = chalBestHitzone(m);
  if (!hz) return '';
  return '<div class="kv"><div class="k">Softest spot</div><div class="v">' + esc(hz.part) +
    ' <span class="gold">&times;' + hz.val + '</span></div></div>';
}

function chalWeakChips(m) {
  var weak = chalWeakElems(m);
  if (!weak.length) return '<span class="muted small">No real elemental opening — bring raw damage.</span>';
  var h = '';
  for (var i = 0; i < weak.length; i++) h += elemChip(weak[i].key, starStr(weak[i].stars).replace(/<[^>]*>/g, ''));
  return h;
}

function chalQuestRows(m, rank) {
  var qs = chalQuests(m, rank);
  if (!qs.length) {
    return '<div class="hint">No fixed ' + (rank === 'G' ? 'G' : RANK_LABEL[rank]) +
      ' board on file — check its monster page for events and expeditions.</div>';
  }
  var h = '<ul class="row-list">';
  for (var i = 0; i < qs.length && i < 4; i++) {
    var badge = qs[i].hub === 'Event' ? '<span class="badge urgent">EVENT</span>' : '<span class="badge g">' + qs[i].stars + '\u2605</span>';
    h += '<li class="row" data-go="#/quest/' + qs[i].id + '"><div class="r-main"><div class="r-name">' +
      esc(qs[i].name) + '</div><div class="r-sub">' + esc(qs[i].goal || qs[i].hub) + '</div></div>' +
      badge + '<span class="r-arrow">\u25B6</span></li>';
  }
  h += '</ul>';
  if (qs.length > 4) h += '<div class="hint" style="margin-top:5px">+ ' + (qs.length - 4) + ' more on its monster page.</div>';
  return h;
}

function chalCarveRows(m, rank) {
  var out = '';
  if (m.rew && m.rew.length) {
    var shown = 0;
    for (var i = 0; i < m.rew.length && shown < 4; i++) {
      if (m.rew[i].rank !== rank) continue;
      out += '<div class="kv"><div class="k">' + esc(m.rew[i].cond) + '</div><div class="v">' +
        MH.itemLink(m.rew[i].item) + ' <span class="muted small">' + m.rew[i].perc + '%</span></div></div>';
      shown++;
    }
  }
  return out;
}

/* the drawn weapon: icon, name, attack, element ("enchantments"), affinity */
function chalWeaponHTML(spec) {
  if (!spec.wid) return '';
  var w = DB.byId('weapons', spec.wid);
  if (!w) return '';
  var sub = [];
  if (w.el) sub.push(w.el + (w.elatk ? ' <span class="gold">' + w.elatk + '</span>' : ''));
  else if (w.awk) sub.push(w.awk + (w.awkat ? ' <span class="gold">' + w.awkat + '</span>' : ''));
  sub.push((w.aff > 0 ? '+' : '') + (w.aff || 0) + '% aff');
  sub.push(slotsDots(w.slots || 0));
  return '<div class="row" data-go="#/weapon/' + w.id + '">' +
    slotImg(weaponIcon(w), '', 'sword') +
    '<div class="r-main"><div class="r-name">' + esc(w.name) + '</div>' +
    '<div class="r-sub">Atk ' + w.atk + ' &middot; ' + sub.join(' &middot; ') + '</div></div>' +
    '<div class="r-side small">R' + w.rar + '</div><span class="r-arrow">\u25B6</span></div>';
}

/* the armor requisition: full sets list their five pieces */
function chalArmorHTML(spec) {
  if (!spec.armor) return '';
  var a = spec.armor;
  var def = null;
  for (var i = 0; i < CHAL_ARMOR.length; i++) if (CHAL_ARMOR[i].id === a.id) def = CHAL_ARMOR[i];
  if (!def) return '';
  var h = '<div class="section-h" style="margin:12px 0 6px">Armor Requisition<span class="section-h-line"></span></div>';
  if (a.id === 'fullset' && a.pieces) {
    h += '<div class="kv" style="margin-bottom:6px"><div class="k">' + icon(def.icon) + ' ' + esc(def.name) + '</div>' +
      '<div class="v">The complete <span class="gold">' + esc(a.set) + '</span> set — all five pieces' +
      (a.low && a.low <= 6 ? ' (rarity ' + a.low + ')' : '') + '</div></div><ul class="row-list">';
    for (var p = 0; p < a.pieces.length; p++) {
      var piece = DB.byId('armor', a.pieces[p]);
      if (!piece) continue;
      h += '<li class="row" data-go="#/armor-piece/' + piece.id + '">' + slotImg(armorIcon(piece), '', 'shield') +
        '<div class="r-main"><div class="r-name">' + esc(piece.name) + '</div>' +
        '<div class="r-sub">' + piece.skills.map(function (s) { return esc(s.tree) + ' +' + s.pts; }).join(' \u00B7 ') + '</div></div>' +
        '<div class="r-side small">Def ' + piece.def + '<br>' + slotsDots(piece.slots) + '</div><span class="r-arrow">\u25B6</span></li>';
    }
    h += '</ul>';
  } else {
    h += '<div class="kv"><div class="k">' + icon(def.icon) + ' ' + esc(def.name) + '</div><div class="v">' + esc(def.text) + '</div></div>';
  }
  if (spec.wid) {
    var w = DB.byId('weapons', spec.wid);
    if (w) {
      h += '<div class="hint" style="margin-top:6px">The requisition is legal for the drawn weapon — ' +
        (chalWeaponHT(w.type) === 'Gunner' ? 'gunner-wearable' : 'blademaster-wearable') + ' pieces only.</div>';
    }
  }
  return h;
}

/* one shared renderer — both rolls write a compact, persistable spec */
function chalCardHTML(spec) {
  var m = DB.byId('monsters', spec.mid);
  if (!m) return '<div class="card"><div class="hint">This contract\u2019s target is no longer in the database.</div></div>';
  var img = monsterIcon(m);
  var weak = chalWeakElems(m);
  var hz = chalBestHitzone(m);
  var topWeak = weak.length ? weak[0] : null;
  var loc = spec.loc ? DB.byId('locations', spec.loc) : null;

  var h = '<div class="card chal-card"><div class="card-title">' + icon(spec.k === 'g' ? 'dice' : 'trophy') +
    (spec.k === 'g' ? 'Tonight\u2019s G-Rank Target' : 'Hunt Contract') +
    ' <span class="badge ' + (spec.rank === 'G' ? 'g' : spec.rank === 'HR' ? 'hr' : 'lr') + '">' +
    RANK_LABEL[spec.rank] + '</span></div>';
  h += '<div class="hint" style="margin-bottom:9px">' + esc(spec.tag) + '</div>';

  h += '<div class="row" data-go="#/monster/' + m.id + '" style="padding:4px 0 8px">' +
    '<div class="slot-ic xl">' + (img ? '<img loading="lazy" decoding="async" src="' + img + '">' : icon('claw')) + '</div>' +
    '<div class="r-main"><div class="r-name" style="font-size:16px">' + esc(m.name) + '</div>' +
    '<div class="r-sub">' + esc(m.type) + ' \u25C6 ' + esc(m.fam) + ' family</div>' +
    '<div class="r-sub">Open the monster page \u25B6</div></div>' +
    MH.favBtn('m', m.id) + '</div>';

  h += '<div class="statline">' +
    '<div class="stat"><div class="s-v">' + spec.stars + '<span style="font-size:12px;color:var(--text-dim)">/10</span></div><div class="s-l">' + chalDifficultyLabel(spec.stars) + '</div></div>' +
    '<div class="stat"><div class="s-v">' + (topWeak ? ELEM_LABEL[topWeak.key] : 'Raw') + '</div><div class="s-l">Best Element</div></div>' +
    (hz ? '<div class="stat"><div class="s-v">' + hz.val + '</div><div class="s-l">' + esc(hz.part) + '</div></div>' : '') +
    '<div class="stat"><div class="s-v">' + spec.z.toLocaleString() + 'z</div><div class="s-l">Contract Fee</div></div></div>';

  h += '<div style="margin-top:10px"><div class="chip-row" style="margin-bottom:6px">' + chalWeakChips(m) + '</div>';
  if (m.ail && m.ail.length) {
    h += '<div class="kv"><div class="k">Watch out</div><div class="v">' + esc(m.ail.join(', ')) + '</div></div>';
  }
  h += chalHitzoneLine(m);
  h += '</div>';

  if (spec.k === 'f') {
    if (spec.rules && spec.rules.length) {
      h += '<div class="section-h" style="margin:12px 0 6px">Rules of the Contract<span class="section-h-line"></span></div>';
      for (var r = 0; r < spec.rules.length; r++) {
        var rule = null;
        for (var ri = 0; ri < CHAL_RULES.length; ri++) if (CHAL_RULES[ri].id === spec.rules[r].id) rule = CHAL_RULES[ri];
        if (!rule) continue;
        var name = rule.name.replace('{P}', spec.rules[r].part || '');
        var text = rule.text.replace('{P}', spec.rules[r].part || '');
        h += '<div class="kv"><div class="k">' + icon(rule.icon) + ' ' + esc(name) + '</div><div class="v">' + esc(text) + '</div></div>';
      }
    } else {
      h += '<div class="section-h" style="margin:12px 0 6px">Rules of the Contract<span class="section-h-line"></span></div>' +
        '<div class="hint">A clean hunt — no extra rules.</div>';
    }
    h += '<div class="section-h" style="margin:12px 0 6px">The Weapon<span class="section-h-line"></span></div>';
    h += chalWeaponHTML(spec) || '<div class="hint">Any weapon you like.</div>';
    h += chalArmorHTML(spec);
    h += '<div class="kv" style="margin-top:8px"><div class="k">' + icon('pin') + ' Grounds</div><div class="v">' +
      (loc ? esc(loc.name) : 'Anywhere it roams') + '</div></div>';
  }

  h += '<div class="section-h" style="margin:12px 0 6px">Where to Fight It<span class="section-h-line"></span></div>' + chalQuestRows(m, spec.rank);
  var carves = chalCarveRows(m, spec.rank);
  if (carves) h += '<div class="section-h" style="margin:12px 0 6px">' + RANK_LABEL[spec.rank] + ' Carves<span class="section-h-line"></span></div>' + carves;

  h += '<div style="display:-webkit-flex;display:flex;gap:8px;margin-top:12px">' +
    '<button class="btn" id="chal-reroll" style="-webkit-flex:1;flex:1">' + icon('dice') + ' ROLL AGAIN</button>' +
    '<button class="btn gold" id="chal-open" style="-webkit-flex:1;flex:1">' + icon('right') + ' MONSTER PAGE</button></div>';
  h += '</div>';
  return h;
}

/* ---------------------------------------------------------- rolls */

/* weighted rule draw without replacement; rules from the last roll are
   cooled to half weight so pulls stay varied */
function chalRollRules(m, count, cool) {
  var parts = (m.dmg || []).map(function (d) { return d.part; });
  var hasTail = false;
  for (var p = 0; p < parts.length; p++) if (parts[p].toLowerCase().indexOf('tail') !== -1) hasTail = true;
  var breakParts = [];
  for (var b = 0; b < parts.length; b++) if (parts[b].toLowerCase().indexOf('tail') === -1) breakParts.push(parts[b]);

  var pool = [];
  for (var i = 0; i < CHAL_RULES.length; i++) {
    var rule = CHAL_RULES[i];
    if (rule.id === 'time' && cool.time) continue;  /* never twice in a row */
    if (rule.dyn === 'tail' && !hasTail) continue;
    if (rule.dyn === 'part' && !breakParts.length) continue;
    pool.push(rule);
  }
  var picked = [];
  var n = Math.min(count, pool.length);
  for (var k = 0; k < n; k++) {
    var total = 0;
    for (var w = 0; w < pool.length; w++) {
      total += cool[pool[w].id] ? Math.ceil(pool[w].w / 2) : pool[w].w;
    }
    var roll = Math.random() * total;
    var chosen = pool[pool.length - 1];
    for (var c = 0; c < pool.length; c++) {
      roll -= (cool[pool[c].id] ? Math.ceil(pool[c].w / 2) : pool[c].w);
      if (roll <= 0) { chosen = pool[c]; break; }
    }
    picked.push({ id: chosen.id, part: chosen.dyn === 'part' ? chalPick(breakParts) : '' });
    pool.splice(pool.indexOf(chosen), 1);
  }
  return picked;
}

function chalSpecRaw(kind, preset, cool) {
  var rank = kind === 'g' ? 'G'
    : (preset && preset.rank !== 'auto' ? preset.rank : chalPick(['LR', 'HR', 'G']));
  var pool = chalBosses(rank);
  if (kind === 'f' && preset && preset.tgt === 'elder') {
    var elders = pool.filter(function (m) { return m.type === 'Elder Dragon'; });
    if (elders.length) pool = elders;
  }
  var m = chalPick(pool);
  var wc = null;
  if (kind === 'f') {
    if (preset && preset.wc && preset.wc !== 'auto') wc = preset.wc;
    else {
      var classes = [];
      for (var i = 0; i < WEAPON_CLASSES.length; i++) classes.push(WEAPON_CLASSES[i][0]);
      wc = chalPick(classes);
    }
  }
  var w = (kind === 'f' && wc) ? chalRollWeapon(wc, rank, m) : null;
  var rules = kind === 'f' ? chalRollRules(m, preset && preset.rcnt !== undefined ? preset.rcnt : 2, cool) : [];
  var armor = kind === 'f' ? chalRollArmor(rank, wc) : null;
  var stars = chalDifficulty(m, rank, rules.length, armor, w);
  return {
    k: kind, mid: m.id, rank: rank, wc: wc, wid: w ? w.id : null,
    loc: (m.hab && m.hab.length ? m.hab[0].lid : null),
    rules: rules, armor: armor, tag: chalPick(CHAL_TAGS), stars: stars, z: chalReward(stars, rank)
  };
}

function chalSameRules(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  return a.map(function (r) { return r.id; }).sort().join(',') ===
    b.map(function (r) { return r.id; }).sort().join(',');
}

/* public roll: respects the difficulty band preset and avoids repeating the
   last rule set; Time Attack never lands right after itself */
function chalMakeSpec(kind, preset) {
  var band = (preset && preset.band) || 'any';
  var last = (MH.state.lastChal && MH.state.lastChal.k === kind) ? MH.state.lastChal : null;
  var cool = {};
  if (last && last.rules) {
    for (var i = 0; i < last.rules.length; i++) cool[last.rules[i].id] = 1;
    if (cool.time) cool.time = 2;  /* double-cool: no back-to-back Time Attack */
  }
  var spec = null;
  for (var t = 0; t < 40; t++) {
    spec = chalSpecRaw(kind, preset, cool);
    if (kind !== 'f' || t >= 39) break;
    if (band === 'easy' && spec.stars > 5) continue;
    if (band === 'hard' && spec.stars < 7) continue;
    if (last && chalSameRules(spec.rules, last.rules)) continue;
    break;
  }
  return spec;
}

/* ---------------------------------------------------------- the section */

Views.challenge = function (view) {
  view.innerHTML = loading();
  DB.ensure(['monsters', 'quests', 'locations', 'items', 'weapons', 'armor']).then(function () {
    var P = MH.state.chalPreset ||
      (MH.state.chalPreset = { rank: 'auto', wc: 'auto', rcnt: 2, band: 'any', tgt: 'any' });
    if (P.band === undefined) P.band = 'any';
    if (P.tgt === undefined) P.tgt = 'any';
    var rolling = false;

    var h = '';

    h += '<div class="card"><div class="card-title">' + icon('dice') + 'The Challenge Board</div>' +
      '<p style="font-size:12.5px;line-height:1.65;color:#d9cbb2">Roll tonight\u2019s hunt from the database itself. The <span class="gold">G-Rank Target</span> deals one of the 81 G-rank species with its boards and carves; the <span class="gold">Full Challenge</span> draws a whole contract — target, rank, a real weapon with its element, an armor requisition, grounds and rules — with difficulty and fee worked out from the monster\u2019s real stats and how badly the gear matches up.</p></div>';

    h += '<div class="card"><div class="card-title">' + icon('gear') + 'Presets</div>';

    h += '<div class="kv" style="margin-bottom:6px"><div class="k">Rank</div></div><div class="chip-row" id="chal-rank">';
    for (var r = 0; r < CHAL_RANKS.length; r++) {
      h += '<span class="chip small' + (P.rank === CHAL_RANKS[r][0] ? ' active' : '') + '" data-rank="' + CHAL_RANKS[r][0] + '">' + CHAL_RANKS[r][1] + '</span>';
    }
    h += '</div><div class="kv" style="margin-bottom:6px"><div class="k">Weapon class</div></div>' +
      '<div class="chip-row" id="chal-wc">' +
      '<span class="chip small' + (P.wc === 'auto' ? ' active' : '') + '" data-wc="auto">AUTO</span>';
    for (var c = 0; c < WEAPON_CLASSES.length; c++) {
      h += '<span class="chip small' + (P.wc === WEAPON_CLASSES[c][0] ? ' active' : '') + '" data-wc="' + esc(WEAPON_CLASSES[c][0]) + '">' + WEAPON_CLASSES[c][0].toUpperCase() + '</span>';
    }
    h += '</div><div class="kv" style="margin-bottom:6px"><div class="k">Rules</div></div><div class="chip-row" id="chal-rules">';
    var INT_LABEL = { 0: 'PURE HUNT', 1: 'LIGHT \u00B7 1 RULE', 2: 'STANDARD \u00B7 2 RULES', 3: 'BRUTAL \u00B7 3 RULES' };
    for (var n = 0; n < CHAL_INTENSITY.length; n++) {
      var iv = CHAL_INTENSITY[n];
      h += '<span class="chip small' + (P.rcnt === iv ? ' active' : '') + '" data-rcnt="' + iv + '">' + INT_LABEL[iv] + '</span>';
    }
    h += '</div><div class="kv" style="margin-bottom:6px"><div class="k">Difficulty</div></div><div class="chip-row" id="chal-band">';
    for (var bd = 0; bd < CHAL_BANDS.length; bd++) {
      h += '<span class="chip small' + (P.band === CHAL_BANDS[bd][0] ? ' active' : '') + '" data-band="' + CHAL_BANDS[bd][0] + '">' + CHAL_BANDS[bd][1] + '</span>';
    }
    h += '</div><div class="kv" style="margin-bottom:6px"><div class="k">Target</div></div><div class="chip-row" id="chal-tgt">';
    for (var tg = 0; tg < CHAL_TARGETS.length; tg++) {
      h += '<span class="chip small' + (P.tgt === CHAL_TARGETS[tg][0] ? ' active' : '') + '" data-tgt="' + CHAL_TARGETS[tg][0] + '">' + CHAL_TARGETS[tg][1] + '</span>';
    }
    h += '</div></div>';

    h += '<div class="card"><div class="card-title">' + icon('trophy') + 'Roll</div>' +
      '<div style="display:-webkit-flex;display:flex;gap:8px">' +
      '<button class="btn" id="chal-g" style="-webkit-flex:1;flex:1">' + icon('dice') + ' G-RANK TARGET</button>' +
      '<button class="btn gold" id="chal-f" style="-webkit-flex:1;flex:1">' + icon('spark') + ' FULL CHALLENGE</button></div>' +
      '<div class="hint" style="margin-top:8px">The G-Rank Target always deals from the G pool. Full challenges also requisition armor — from free choice to full matching sets, low-rank-only gear, ragtag or slotless builds — always legal for the drawn weapon. Rule pulls cool down between rolls, and Time Attack never lands twice in a row.</div></div>';

    h += '<div id="chal-out"></div>';
    view.innerHTML = h;

    var out = document.getElementById('chal-out');

    function paint(spec) {
      out.innerHTML = chalCardHTML(spec);
      MH.bindFavButtons(out);
      var reroll = document.getElementById('chal-reroll');
      if (reroll) reroll.onclick = function () { roll(spec.k); };
      var open = document.getElementById('chal-open');
      if (open) open.onclick = function () { MH.go('#/monster/' + spec.mid); };
      MH.state.lastChal = spec;
      MH.save();
    }

    function roll(kind) {
      if (rolling) return;
      rolling = true;
      var spec = chalMakeSpec(kind, P);
      var pool = chalBosses(spec.rank);
      out.innerHTML = '<div class="card rolling" style="min-height:150px;display:-webkit-flex;display:flex;' +
        '-webkit-align-items:center;align-items:center;-webkit-justify-content:center;justify-content:center">' +
        '<div style="text-align:center"><div class="slot-ic xl r-ic" style="margin:0 auto 10px">' + icon('dice') + '</div>' +
        '<div class="chal-tick" id="chal-tick">Rolling\u2026</div></div></div>';
      var tick = 0;
      var tickEl = document.getElementById('chal-tick');
      var shuffle = function () {
        tick++;
        if (tickEl && tick < 7) tickEl.textContent = chalPick(pool).name;
        if (tick < 7) { setTimeout(shuffle, 65); }
        else { paint(spec); rolling = false; }
      };
      setTimeout(shuffle, 65);
    }

    function chipGroup(id, key, attr, numeric) {
      var row = document.getElementById(id);
      row.onclick = function (e) {
        var t = e.target;
        if (!t.getAttribute || t.getAttribute(attr) === null) return;
        P[key] = numeric ? parseInt(t.getAttribute(attr), 10) : t.getAttribute(attr);
        MH.save();
        var cs = row.querySelectorAll('.chip');
        for (var i = 0; i < cs.length; i++) cs[i].classList.remove('active');
        t.classList.add('active');
        toast('Preset saved');
      };
    }
    chipGroup('chal-rank', 'rank', 'data-rank');
    chipGroup('chal-wc', 'wc', 'data-wc');
    chipGroup('chal-rules', 'rcnt', 'data-rcnt', true);
    chipGroup('chal-band', 'band', 'data-band');
    chipGroup('chal-tgt', 'tgt', 'data-tgt');

    document.getElementById('chal-g').onclick = function () { roll('g'); };
    document.getElementById('chal-f').onclick = function () { roll('f'); };

    var quick = MH.state.chalQuick;
    if (quick) {
      MH.state.chalQuick = null;
      roll(quick === 'g' ? 'g' : 'f');
      return;
    }

    if (MH.state.lastChal) paint(MH.state.lastChal);
    else out.innerHTML = '<div class="card"><div class="hint">No contract on the board yet — deal one above.</div></div>';
  });
};
