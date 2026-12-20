/* MH4U Database 2.0 — Challenge Board: G-rank target rolls and random hunt
   contracts. Rolls are built from real database stats (rank rewards, weakness
   stars, hitzones, habitats, quests), presets let you pin rank, weapon class
   and rule intensity, and the last contract stays on file. */
'use strict';

/* ---------------------------------------------------------- rule pool */
/* w = weight in the roll; dyn rules only appear when the monster allows it */
var CHAL_RULES = [
  { id: 'time',    icon: 'clock',  name: 'Time Attack',    text: 'Clear the contract within 15 minutes.',        w: 3 },
  { id: 'nocart',  icon: 'heart',  name: 'Zero Carts',     text: 'No faints allowed — one cart fails the run.',   w: 3 },
  { id: 'capture', icon: 'lock',   name: 'Capture Only',   text: 'End it with a trap and Tranq Bombs — no kill.', w: 2 },
  { id: 'break',   icon: 'target', name: 'Break {P}',      text: 'Break the {P} before the hunt ends.',            w: 2, dyn: 'part' },
  { id: 'tail',    icon: 'sword', name: 'Tail Cut',       text: 'Sever the tail before the hunt ends.',          w: 2, dyn: 'tail' },
  { id: 'notrap',  icon: 'x',      name: 'No Traps',      text: 'Pitfall and Shock Traps are banned.',           w: 1 },
  { id: 'supply',  icon: 'bag',    name: 'Supply Run',    text: 'Supply-box items only — bring nothing else.',   w: 1 },
  { id: 'fashion', icon: 'shield', name: 'Fashion Hunt', text: 'No armor skills — the set is pure fashion.',    w: 1 }
];

var CHAL_TAGS = ['Wycademy Request', 'Caravaneer\u2019s Trial', 'Guild Contract', 'Everwood Rumor',
  'Trophy Hunt', 'Arena Wager', 'Dundorma Notice', 'Prowler\u2019s Pick', 'Master\u2019s Test'];

var CHAL_RANKS = [['auto', 'AUTO'], ['LR', 'LOW RANK'], ['HR', 'HIGH RANK'], ['G', 'G RANK']];
var CHAL_INTENSITY = [1, 2, 3];

function chalPick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

/* ---------------------------------------------------------- stat reads */

/* elemental weakness chips: every element rated 2 stars or better */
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

/* the softest spot on the body — the best raw damage multiplier */
function chalBestHitzone(m) {
  if (!m.dmg || !m.dmg.length) return null;
  var best = null, bestV = -1;
  for (var i = 0; i < m.dmg.length; i++) {
    var v = Math.max(m.dmg[i].cut || 0, m.dmg[i].imp || 0, m.dmg[i].shot || 0);
    if (v > bestV) { bestV = v; best = m.dmg[i]; }
  }
  return best ? { part: best.part, val: bestV } : null;
}

/* bosses that actually fight at this rank (rank G = the 81 G-rank species) */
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

/* guild boards where the monster is a target at this rank
   (Guild Hall + Events: LR 1-3★, HR 4-7★, G 8-10★) */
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

/* difficulty: rank base + species threat + rule load, clamped 1-10 */
function chalDifficulty(m, rank, ruleCount) {
  var d = rank === 'G' ? 7 : rank === 'HR' ? 4 : 2;
  if (m.type === 'Elder Dragon') d += 2;
  if (/^(Apex|Raging|Savage|Furious|Chaotic|Berserk)\s/.test(m.name)) d += 1;
  var weak = chalWeakElems(m);
  if (!weak.length) d += 1;          /* no real elemental opening */
  d += Math.max(0, ruleCount - 1);    /* every extra rule tightens the run */
  if (rank === 'G' && ruleCount >= 3) d += 1;
  return Math.max(1, Math.min(10, d));
}

function chalDifficultyLabel(d) {
  if (d <= 2) return 'ROOKIE';
  if (d <= 4) return 'SEASONED';
  if (d <= 6) return 'VETERAN';
  if (d <= 8) return 'MASTER';
  return 'LEGEND';
}

/* suggested contract fee — flavor zenny scaled by rank and difficulty */
function chalReward(stars, rank) {
  var mult = rank === 'G' ? 3 : rank === 'HR' ? 2 : 1;
  var z = (250 + 450 * stars) * mult;
  return Math.round(z / 10) * 10;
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

/* one shared renderer — both rolls write a compact, persistable spec,
   and the card is always rebuilt from the spec so it stays stable */
function chalCardHTML(spec) {
  var m = DB.byId('monsters', spec.mid);
  if (!m) return '<div class="card"><div class="hint">This contract\u2019s target is no longer in the database.</div></div>';
  var img = monsterIcon(m);
  var weak = chalWeakElems(m);
  var hz = chalBestHitzone(m);
  var topWeak = weak.length ? weak[0] : null;
  var loc = spec.loc ? DB.byId('locations', spec.loc) : null;

  /* header */
  var h = '<div class="card chal-card"><div class="card-title">' + icon(spec.k === 'g' ? 'dice' : 'trophy') +
    (spec.k === 'g' ? 'Tonight\u2019s G-Rank Target' : 'Hunt Contract') +
    ' <span class="badge ' + (spec.rank === 'G' ? 'g' : spec.rank === 'HR' ? 'hr' : 'lr') + '">' +
    RANK_LABEL[spec.rank] + '</span></div>';
  h += '<div class="hint" style="margin-bottom:9px">' + esc(spec.tag) + '</div>';

  /* monster hero — tap to open the full monster page */
  h += '<div class="row" data-go="#/monster/' + m.id + '" style="padding:4px 0 8px">' +
    '<div class="slot-ic xl">' + (img ? '<img loading="lazy" decoding="async" src="' + img + '">' : icon('claw')) + '</div>' +
    '<div class="r-main"><div class="r-name" style="font-size:16px">' + esc(m.name) + '</div>' +
    '<div class="r-sub">' + esc(m.type) + ' \u25C6 ' + esc(m.fam) + ' family</div>' +
    '<div class="r-sub">Open the monster page \u25B6</div></div>' +
    MH.favBtn('m', m.id) + '</div>';

  /* quick stats */
  h += '<div class="statline">' +
    '<div class="stat"><div class="s-v">' + spec.stars + '<span style="font-size:12px;color:var(--text-dim)">/10</span></div><div class="s-l">' + chalDifficultyLabel(spec.stars) + '</div></div>' +
    '<div class="stat"><div class="s-v">' + (topWeak ? ELEM_LABEL[topWeak.key] : 'Raw') + '</div><div class="s-l">Best Element</div></div>' +
    (hz ? '<div class="stat"><div class="s-v">' + hz.val + '</div><div class="s-l">' + esc(hz.part) + '</div></div>' : '') +
    '<div class="stat"><div class="s-v">' + spec.z.toLocaleString() + 'z</div><div class="s-l">Contract Fee</div></div></div>';

  /* weakness + ecology */
  h += '<div style="margin-top:10px"><div class="chip-row" style="margin-bottom:6px">' + chalWeakChips(m) + '</div>';
  if (m.ail && m.ail.length) {
    h += '<div class="kv"><div class="k">Watch out</div><div class="v">' + esc(m.ail.join(', ')) + '</div></div>';
  }
  h += chalHitzoneLine(m);
  h += '</div>';

  /* rules + weapon + location (full contracts only) */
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
    h += '<div class="kv" style="margin-top:8px"><div class="k">' + icon('sword') + ' Weapon</div><div class="v">' +
      (spec.wc ? 'Fight it with a <span class="gold">' + esc(spec.wc) + '</span>' : 'Any weapon class you like') + '</div></div>';
    h += '<div class="kv"><div class="k">' + icon('pin') + ' Grounds</div><div class="v">' +
      (loc ? esc(loc.name) : 'Anywhere it roams') + '</div></div>';
  }

  /* where to fight it + rank carves */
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

/* pick 1..count applicable rules, weighted, without replacement */
function chalRollRules(m, count) {
  var parts = (m.dmg || []).map(function (d) { return d.part; });
  var hasTail = false;
  for (var p = 0; p < parts.length; p++) if (parts[p].toLowerCase().indexOf('tail') !== -1) hasTail = true;
  var breakParts = [];
  for (var b = 0; b < parts.length; b++) if (parts[b].toLowerCase().indexOf('tail') === -1) breakParts.push(parts[b]);

  var pool = [];
  for (var i = 0; i < CHAL_RULES.length; i++) {
    var rule = CHAL_RULES[i];
    if (rule.dyn === 'tail' && !hasTail) continue;
    if (rule.dyn === 'part' && !breakParts.length) continue;
    pool.push(rule);
  }
  var picked = [];
  var n = Math.min(count, pool.length);
  for (var k = 0; k < n; k++) {
    var total = 0;
    for (var w = 0; w < pool.length; w++) total += pool[w].w;
    var roll = Math.random() * total;
    var chosen = pool[pool.length - 1];
    for (var c = 0; c < pool.length; c++) {
      roll -= pool[c].w;
      if (roll <= 0) { chosen = pool[c]; break; }
    }
    picked.push({ id: chosen.id, part: chosen.dyn === 'part' ? chalPick(breakParts) : '' });
    pool.splice(pool.indexOf(chosen), 1);
  }
  return picked;
}

function chalMakeSpec(kind, preset) {
  var rank = kind === 'g' ? 'G'
    : (preset && preset.rank !== 'auto' ? preset.rank : chalPick(['LR', 'HR', 'G']));
  var pool = chalBosses(rank);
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
  var rules = kind === 'f' ? chalRollRules(m, preset && preset.rcnt ? preset.rcnt : 2) : [];
  var stars = chalDifficulty(m, rank, rules.length);
  return {
    k: kind, mid: m.id, rank: rank, wc: wc,
    loc: (m.hab && m.hab.length ? m.hab[0].lid : null),
    rules: rules, tag: chalPick(CHAL_TAGS), stars: stars, z: chalReward(stars, rank)
  };
}

/* ---------------------------------------------------------- the section */

Views.challenge = function (view) {
  view.innerHTML = loading();
  DB.ensure(['monsters', 'quests', 'locations', 'items']).then(function () {
    var P = MH.state.chalPreset || (MH.state.chalPreset = { rank: 'auto', wc: 'auto', rcnt: 2 });
    var rolling = false;

    var h = '';

    /* intro */
    h += '<div class="card"><div class="card-title">' + icon('dice') + 'The Challenge Board</div>' +
      '<p style="font-size:12.5px;line-height:1.65;color:#d9cbb2">Roll tonight\u2019s hunt from the database itself. The <span class="gold">G-Rank Target</span> deals you one of the 81 G-rank species with its boards and carves; the <span class="gold">Full Challenge</span> draws a whole contract — target, rank, weapon class, hunting grounds and rules — with difficulty and fee worked out from the monster\u2019s real stats.</p>' +
      '<div class="kv" style="margin-top:8px"><div class="k">Presets</div><div class="v">Pin rank, weapon class or rule intensity below, or leave everything on AUTO and let the board decide.</div></div></div>';

    /* presets — manual control over the roll */
    h += '<div class="card"><div class="card-title">' + icon('gear') + 'Presets</div>' +
      '<div class="kv" style="margin-bottom:6px"><div class="k">Rank</div></div>' +
      '<div class="chip-row" id="chal-rank">';
    for (var r = 0; r < CHAL_RANKS.length; r++) {
      h += '<span class="chip small' + (P.rank === CHAL_RANKS[r][0] ? ' active' : '') + '" data-rank="' + CHAL_RANKS[r][0] + '">' + CHAL_RANKS[r][1] + '</span>';
    }
    h += '</div><div class="kv" style="margin-bottom:6px"><div class="k">Weapon class</div></div>' +
      '<div class="chip-row" id="chal-wc">' +
      '<span class="chip small' + (P.wc === 'auto' ? ' active' : '') + '" data-wc="auto">AUTO</span>';
    for (var c = 0; c < WEAPON_CLASSES.length; c++) {
      h += '<span class="chip small' + (P.wc === WEAPON_CLASSES[c][0] ? ' active' : '') + '" data-wc="' + esc(WEAPON_CLASSES[c][0]) + '">' + WEAPON_CLASSES[c][0].toUpperCase() + '</span>';
    }
    h += '</div><div class="kv" style="margin-bottom:6px"><div class="k">Rules</div></div>' +
      '<div class="chip-row" id="chal-rules">';
    var INT_LABEL = { 1: 'LIGHT \u00B7 1 RULE', 2: 'STANDARD \u00B7 2 RULES', 3: 'BRUTAL \u00B7 3 RULES' };
    for (var n = 0; n < CHAL_INTENSITY.length; n++) {
      var iv = CHAL_INTENSITY[n];
      h += '<span class="chip small' + (P.rcnt === iv ? ' active' : '') + '" data-rcnt="' + iv + '">' + INT_LABEL[iv] + '</span>';
    }
    h += '</div></div>';

    /* the dice */
    h += '<div class="card"><div class="card-title">' + icon('trophy') + 'Roll</div>' +
      '<div style="display:-webkit-flex;display:flex;gap:8px">' +
      '<button class="btn" id="chal-g" style="-webkit-flex:1;flex:1">' + icon('dice') + ' G-RANK TARGET</button>' +
      '<button class="btn gold" id="chal-f" style="-webkit-flex:1;flex:1">' + icon('spark') + ' FULL CHALLENGE</button></div>' +
      '<div class="hint" style="margin-top:8px">The G-Rank Target ignores the rank preset — it always deals from the G pool.</div></div>';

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
      /* keep the last contract on file, like the guild's notice board */
      MH.state.lastChal = spec;
      MH.save();
    }

    function roll(kind) {
      if (rolling) return;
      rolling = true;
      var spec = chalMakeSpec(kind, P);
      /* short shuffle so the roll lands with weight, then the full card */
      var tick = 0;
      var pool = chalBosses(spec.rank);
      out.innerHTML = '<div class="card rolling" style="min-height:150px;display:-webkit-flex;display:flex;' +
        '-webkit-align-items:center;align-items:center;-webkit-justify-content:center;justify-content:center">' +
        '<div style="text-align:center"><div class="slot-ic xl r-ic" style="margin:0 auto 10px">' + icon('dice') + '</div>' +
        '<div class="chal-tick" id="chal-tick">Rolling\u2026</div></div></div>';
      var tickEl = document.getElementById('chal-tick');
      var shuffle = function () {
        tick++;
        if (tickEl && tick < 7) tickEl.textContent = chalPick(pool).name;
        if (tick < 7) { setTimeout(shuffle, 65); }
        else { paint(spec); rolling = false; }
      };
      setTimeout(shuffle, 65);
    }

    /* preset chips — plain toggles, saved on the spot */
    function chipGroup(id, key, attr) {
      var row = document.getElementById(id);
      row.onclick = function (e) {
        var t = e.target;
        if (!t.getAttribute || t.getAttribute(attr) === null) return;
        P[key] = key === 'rcnt' ? parseInt(t.getAttribute(attr), 10) : t.getAttribute(attr);
        MH.save();
        var cs = row.querySelectorAll('.chip');
        for (var i = 0; i < cs.length; i++) cs[i].classList.remove('active');
        t.classList.add('active');
        toast('Preset saved');
      };
    }
    chipGroup('chal-rank', 'rank', 'data-rank');
    chipGroup('chal-wc', 'wc', 'data-wc');
    chipGroup('chal-rules', 'rcnt', 'data-rcnt');

    document.getElementById('chal-g').onclick = function () { roll('g'); };
    document.getElementById('chal-f').onclick = function () { roll('f'); };

    /* home quick-roll handoff: roll immediately, then forget the flag */
    var quick = MH.state.chalQuick;
    if (quick) {
      MH.state.chalQuick = null;
      roll(quick === 'g' ? 'g' : 'f');
      return;
    }

    /* last contract stays on the board between visits */
    if (MH.state.lastChal) paint(MH.state.lastChal);
    else out.innerHTML = '<div class="card"><div class="hint">No contract on the board yet — deal one above.</div></div>';
  });
};
