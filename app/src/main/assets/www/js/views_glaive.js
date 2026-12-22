/* MH4U Database 2.0 — Insect Glaive & Kinsect section.
   The simulator follows the game's own kinsect system as documented by the
   community (GameFAQs "Kinsect Evolution" FAQ and the r/MonsterHunter kinsect
   guides): stats start at 60 and cap at 150, elements cap at 72, the bug has
   12 levels fed with nectars, and growth totals 180 points. */
'use strict';

/* real effect model, derived from the nectar names */
var KS_BASE = { pow: 60, spd: 60, sta: 60 };
var KS_CAP = 150;
var KS_ECAP = 72;
var KS_LEVELS = 12;
var KS_GAUGE = 15;          /* growth points per level, 12 x 15 = 180 */
var KS_OPPOSITE = { fire: 'water', water: 'fire', thu: 'ice', ice: 'thu', dra: null };
var KS_ELEM_LABEL = { fire: 'Fire', water: 'Water', thu: 'Thunder', ice: 'Ice', dra: 'Dragon' };

/* documented final-form requirements (Effect Extender pair and kin) */
var KS_TARGETS = [
  { name: 'Effect Extender — minimum (Pow 96 / Spd 96 / Sta 60)', req: { pow: 96, spd: 96 } },
  { name: 'Effect Extender — maxed “Super Kinsect” (Pow 114 / Sta 60 / Spd 150)', req: { pow: 114, sta: 60, spd: 150 } },
  { name: 'Balanced final (Pow 96 / Sta 84 / Spd 72)', req: { pow: 96, sta: 84, spd: 72 } },
  { name: 'Speed final — essence on demand (Spd 114 / Pow 96 / Sta 96)', req: { spd: 114, pow: 96, sta: 96 } }
];

/* nectar stat names -> state keys */
var KS_SK = { power: 'pow', speed: 'spd', stamina: 'sta' };

function ksClassify(nectar) {
  /* tier from the STAT word, not the element suffix */
  var m = nectar.name.match(/^(Power|Spd|Speed|Stam|Stamina)(\+{0,2})\s/);
  var statOnly = nectar.name.indexOf('Nectar:') === 0;
  var tier = m ? m[2].length : 0;
  var elemPlus = 0;
  var em = nectar.name.match(/:(\s*)(Fire|Water|Thunder|Ice|Dragon)(\+{0,2})$/);
  if (em) elemPlus = em[3].length;
  return { tier: tier, statOnly: statOnly, elemPlus: elemPlus };
}

function ksEffects(nectar) {
  /* returns { stat gains/losses, element gains/losses, growth points } */
  var c = ksClassify(nectar);
  var eff = { stats: {}, elems: {}, growth: 0 };
  if (c.statOnly) {
    /* pure element feed: Nectar: Fire+ / Nectar: Fire++ */
    eff.elems[nectar.elem] = 1 + c.elemPlus;
    eff.growth = 1 + c.elemPlus;
    return eff;
  }
  if (c.tier === 0) {
    /* basic: stat +1, its element +1, opposite element -2 (/-3, /-4 by element tier) */
    eff.stats[KS_SK[nectar.stat]] = 1;
    if (nectar.elem) {
      eff.elems[nectar.elem] = 1;
      var opp = KS_OPPOSITE[nectar.elem];
      if (opp) eff.elems[opp] = -(2 + c.elemPlus);
    }
    eff.growth = 1 + (nectar.elem ? 1 : 0);
  } else if (c.tier === 1) {
    /* plus: main stat +2, one other stat -1, element -1 when elemental */
    eff.stats[KS_SK[nectar.stat]] = 2;
    var other = { power: 'spd', speed: 'sta', stamina: 'pow' }[nectar.stat] || 'spd';
    eff.stats[other] = -1;
    if (nectar.elem) eff.elems[nectar.elem] = -1;
    eff.growth = 2;
  } else {
    /* plusplus: main stat +3 */
    eff.stats[KS_SK[nectar.stat]] = 3;
    eff.growth = 3;
  }
  return eff;
}

function ksNewState() {
  return {
    level: 1,
    stats: { pow: KS_BASE.pow, spd: KS_BASE.spd, sta: KS_BASE.sta },
    elems: { fire: 0, water: 0, thu: 0, ice: 0, dra: 0 },
    used: 0,            /* growth used this level */
    totalGrowth: 0,      /* growth used overall */
    feeds: []            /* [{ name, effects }] */
  };
}

function ksApply(state, nectar) {
  var eff = ksEffects(nectar);
  if (state.totalGrowth + eff.growth > KS_LEVELS * KS_GAUGE) return 'budget';
  if (state.used + eff.growth > KS_GAUGE) return 'gauge';
  var k;
  for (k in eff.stats) {
    state.stats[k] = Math.max(KS_BASE[k] || 0, Math.min(KS_CAP, state.stats[k] + eff.stats[k]));
  }
  for (k in eff.elems) {
    state.elems[k] = Math.max(0, Math.min(KS_ECAP, state.elems[k] + eff.elems[k]));
  }
  state.used += eff.growth;
  state.totalGrowth += eff.growth;
  state.feeds.push({ name: nectar.name, effects: eff });
  return null;
}

/* Insect Glaive guide + kinsect simulator.
   Lives inside the weapon section: MH.glaiveExtras(host) renders it into
   the Insect Glaive class page (and used to be a standalone section). */
MH.glaiveExtras = function (view) {
  all([DB.load('kinsect'), DB.items()]).then(function () {
    var nectars = DB._vals.kinsect.nectars;
    var ks = MH.state.kinsect;
    if (!ks || !ks.stats) { ks = MH.state.kinsect = ksNewState(); }

    var h = '';

    /* intro plate */
    h += '<div class="card"><div class="card-title">' + icon('bug') + 'The Insect Glaive &amp; Its Kinsect</div>' +
      '<p style="font-size:13px;line-height:1.65;color:#d9cbb2">The Insect Glaive fights alongside a kinsect — the bug that marks monsters and gathers essence. In MH4U the kinsect grows with the glaive: every forge level lets you feed it nectars, and every feed shapes its stats.</p>' +
      '<div class="kv" style="margin-top:8px"><div class="k">Power</div><div class="v">Raw damage of the bug\u2019s strikes. Starts 60, caps 150.</div></div>' +
      '<div class="kv"><div class="k">Speed</div><div class="v">How fast it flies and marks. Starts 60, caps 150.</div></div>' +
      '<div class="kv"><div class="k">Stamina</div><div class="v">How long it can stay out. Starts 60, caps 150.</div></div>' +
      '<div class="kv"><div class="k">Element</div><div class="v">Elemental nectars charge its element (caps 72).</div></div>' +
      '<div class="kv"><div class="k">Growth</div><div class="v">180 points across 12 levels — 15 per level.</div></div>' +
      '<div class="kv"><div class="k">Evolution</div><div class="v">At the forge milestones the bug evolves down the path of its highest stat; famous finals ask for 96+/96+ stats.</div></div></div>';

    /* ---- Hunter's Guide Book ---- */
    var GUIDE = [
      { t: 'The Glaive', b: '<p>The Insect Glaive is a staff-and-bug weapon built for mobility. It cannot block, but it barely needs to: its pole vault launches you over monsters, and its combos flow freely between ground and air.</p><ul>' +
        '<li><b>Light attack</b> chains into quick slashes — your bread and butter.</li>' +
        '<li><b>Heavy attack</b> is a wide sweep that also launches your kinsect.</li>' +
        '<li><b>Pole vault</b> (aim + attack) is the signature move: it launches you high, and attacking from the air builds mount damage.</li>' +
        '<li>Attacking while moving forward after a vault performs the <b>jumping slash</b> — mounting is the glaive\u2019s speciality.</li></ul>' },
      { t: 'Essence & Marking', b: '<p>The kinsect gathers colored essence from a monster\u2019s body parts. Mark a spot with the pheromone shot, send the bug, and it returns with essence:</p><ul>' +
        '<li><b class="red">Red essence</b> (head/body) — attack up. This is the one you always want.</li>' +
        '<li><b class="gold">White essence</b> (legs/wings) — movement up, vault higher.</li>' +
        '<li><b class="purple">Orange essence</b> (tail/back) — defense up, prevents being knocked off.</li></ul>' +
        '<p><b>Red + White</b> is a strong hunting state; <b>all three</b> gives the full "triple up" — bigger attack, speed and defense multipliers at once. Prioritize red first, then white, then orange.</p><div class="gh-note">Mark low-to-the-ground spots on tall monsters (legs, tail) — the bug flies back faster than it climbs.</div>' },
      { t: 'Mounting', b: '<p>Aerial attacks build invisible mount damage; enough of it topples the monster and starts the mounted minigame. Hold on through its thrash (brace when it roars), and finish the stab when it collapses.</p><ul>' +
        '<li>Mount thresholds rise each time — a monster can be mounted several times a hunt, but each takes longer.</li>' +
        '<li>Low ceilings (caves) and small arenas favor vault mounts.</li>' +
        '<li>Orange essence before mounting makes you far harder to shake off.</li></ul>' },
      { t: 'The Kinsect', b: '<p>Your bug is a real weapon: every stat matters.</p><ul>' +
        '<li><b>Power</b> — raw damage of its strikes. A max-power bug\u2019s charge can break parts on its own.</li>' +
        '<li><b>Speed</b> — how fast it flies to the mark and back. The community\u2019s favorite stat: essence comes home faster.</li>' +
        '<li><b>Stamina</b> — how long it can stay out and gather. Low stamina bugs return early.</li>' +
        '<li><b>Element</b> — elemental nectars charge the bug\u2019s element (caps 72); its strikes then deal that element.</li></ul>' +
        '<div class="gh-note">The glaive and bug upgrade together: each forge level also lets the bug feed, up to level 12. A bug\u2019s essence type (cut or blunt) matches its glaive line.</div>' },
      { t: 'Feeding & Growth', b: '<p>The bug starts at <b>60</b> in every stat and caps at <b>150</b>. Growth is a budget: <b>180 growth points</b> across <b>12 levels</b> — about 15 points per level gauge.</p><ul>' +
        '<li>Every nectar adds growth points equal to its gains; when the gauge fills, level up at the smithy to keep feeding.</li>' +
        '<li><b>Basic</b> nectars: +1 to their stat (and +1 their element, −2 the opposite element).</li>' +
        '<li><b>Plus (+)</b> nectars: +2 to their stat, but −1 to a second stat — efficient for pushing while trading.</li>' +
        '<li><b>Plus-plus (++)</b> nectars: +3 to their stat — the workhorses. 12\u00d7 Power++ takes Power 60\u219296: the classic first-evolve threshold.</li></ul>' },
      { t: 'Evolution', b: '<p>At the forge milestones the bug <b>evolves</b>, taking the path of its highest stat — Power, Speed or Stamina — with separate <b>cut</b> and <b>blunt</b> families per glaive line. Final forms have stat gates:</p>' +
        '<div class="guide-recipe"><span class="gr-step"><b>96 Power + 96 Speed</b> — the Effect Extender finals</span></div>' +
        '<div class="guide-recipe"><span class="gr-step"><b>96 / 84 / 72</b> (Pow/Sta/Spd) — the balanced final</span></div>' +
        '<div class="guide-recipe"><span class="gr-step"><b>114 Speed</b> + 96/96 — the fast-bug final</span></div>' +
        '<p>Plan feeds backwards from the final you want: hit the milestone stats before level 12, because growth points spent cannot come back.</p>' },
      { t: 'Classic Builds', b: '<p>Three famous community recipes (tap LOAD on any card in Recommendations below to pour them into the simulator):</p>' +
        '<div class="guide-recipe"><span class="gr-step"><b>Effect Extender:</b> 12\u00d7 Power++ \u2192 8\u00d7 Stamina++ \u2192 13\u00d7 Speed++ — the guides\u2019 famous extend-buff all-rounder</span></div>' +
        '<div class="guide-recipe"><span class="gr-step"><b>Balanced juice:</b> Power+ to 96 \u2192 Speed+ to 96 \u2192 stamina last — smooth for first glaives</span></div>' +
        '<div class="guide-recipe"><span class="gr-step"><b>Speed demon:</b> Speed++ first to 114, Power++ to 96, Stamina++ to 96 — essence on demand</span></div>' +
        '<div class="gh-note">Take the first upgrade option at every evolve for the Effect Extender path — the guides are unanimous on this.</div>' },
      { t: 'Feeding Economics', b: '<p>Every level holds <b>15 growth points</b>, and the bug\u2019s whole life is <b>180</b>. How each nectar spends them:</p><ul>' +
        '<li><b>++ nectars</b> (Power++ &c.): <b>+3</b> to their stat for <b>3 gp</b>, nothing else touched \u2014 the cleanest growth there is.</li>' +
        '<li><b>+ nectars</b>: <b>+2</b> for <b>2 gp</b>, but <b>\u20131</b> to a second stat \u2014 handy when you want that stat kept low (the Effect Extender bugs live happily at 60 stamina).</li>' +
        '<li><b>Basics</b>: +1 to a stat for 1 gp and nudge elements \u2014 and pure <b>element nectars</b> are the only way to build an element at all.</li></ul>' +
        '<p>What the famous finals actually spend of the 180: the minimum Effect Extender needs just <b>72 gp</b> (Pow 96 = 36 gp over the base, Spd 96 = 36 gp more), which is why the maxed \u201csuper\u201d version can keep going to <b>Pow 114 / Spd 150</b> for 144 gp and still fit the budget. A balanced final (96 / 84 / 72) spends only 54 gp \u2014 the rest is yours for elements or padding.</p>' +
        '<div class="gh-note">Feed with ++ nectars for the stat you are building; keep the + nectars for the stat you want pinned; do elements last \u2014 they eat growth points that stats never give back.</div>' },
      { t: 'Sources & Credits', b: '<p>This guide condenses the community\u2019s classic MH4U insect glaive references:</p><ul>' +
        '<li><b>Kinsect Evolution</b> — the GameFAQs FAQ (stages, stat gates and nectar tables).</li>' +
        '<li><b>Updated: Insect Glaive &amp; Kinsect Upgrade Tutorial</b> — r/MonsterHunter (feeding orders and milestone strategy).</li>' +
        '<li><b>Insect Glaive Tutorial</b> — the famous Imgur albums (essence and combo fundamentals).</li>' +
        '<li>Stat model: base 60, cap 150, element cap 72, 180 growth points, as documented across those guides.</li></ul>' +
        '<p>Monster Hunter is a trademark of Capcom. This is a fan-made, non-commercial reference tool.</p>' }
    ];
    h += '<div class="card"><div class="card-title">' + icon('book') + 'Hunter\u2019s Guide Book — Insect Glaive</div>' +
      '<div id="guide-body"></div>' +
      '<div style="display:-webkit-flex;display:flex;-webkit-align-items:center;align-items:center;-webkit-justify-content:space-between;justify-content:space-between;margin-top:10px">' +
      '<button class="btn ghost small" id="g-prev">' + icon('back') + ' PREV</button>' +
      '<span class="hint" id="g-page"></span>' +
      '<button class="btn ghost small" id="g-next">NEXT ' + icon('right') + '</button></div></div>';

    /* ---- Recommendations ---- */
    h += '<div class="card"><div class="card-title">' + icon('star') + 'Recommended Plans</div>' +
      '<div class="hint" style="margin-bottom:8px">Classic community builds. LOAD pours the whole feed sequence into the simulator — gauge, level-ups and all.</div>' +
      '<div id="ks-recs"></div></div>';

    /* the simulator */
    h += '<div class="card"><div class="card-title">' + icon('spark') + 'Kinsect Feed Simulator</div>' +
      '<div class="hint" style="margin-bottom:10px">Feed the bug exactly like the game: pick nectars, watch the level gauge, level up at the smithy. Values follow the community Kinsect Evolution FAQ.</div>';

    /* level track */
    h += '<div class="ks-level-track" id="ks-track"></div>';

    /* live stats */
    h += '<div class="ks-stat"><div class="wk-row"><div class="wk-l">Power</div><div class="wk-bar"><div class="wk-fill ks-pow" style="width:0%"></div></div><div class="wk-v" id="ks-v-pow">60</div></div></div>';
    h += '<div class="ks-stat"><div class="wk-row"><div class="wk-l">Speed</div><div class="wk-bar"><div class="wk-fill ks-spd" style="width:0%"></div></div><div class="wk-v" id="ks-v-spd">60</div></div></div>';
    h += '<div class="ks-stat"><div class="wk-row"><div class="wk-l">Stamina</div><div class="wk-bar"><div class="wk-fill ks-sta" style="width:0%"></div></div><div class="wk-v" id="ks-v-sta">60</div></div></div>';

    h += '<div class="kv" style="margin-top:6px"><div class="k">Element</div><div class="v" id="ks-elem"></div></div>';
    h += '<div class="kv"><div class="k">Level gauge</div><div class="v" id="ks-gauge"></div></div>';
    h += '<div class="kv"><div class="k">Growth used</div><div class="v" id="ks-total"></div></div>';

    /* evolution status */
    h += '<div id="ks-evolve" style="margin-top:8px"></div>';

    h += '<div style="margin-top:10px">' +
      '<button class="btn gold" id="ks-levelup">' + icon('up') + ' LEVEL UP</button> ' +
      '<button class="btn ghost small" id="ks-undo">' + icon('back') + ' UNDO</button> ' +
      '<button class="btn ghost small" id="ks-reset">RESET</button></div>';
    h += '</div>';

    /* feed picker — grouped by stat, real items with computed effects */
    function groupTitle(stat) {
      return { power: 'Power Feeds', speed: 'Speed Feeds', stamina: 'Stamina Feeds', elem: 'Pure Element Feeds' }[stat];
    }
    var groups = { power: [], speed: [], stamina: [], elem: [] };
    for (var n = 0; n < nectars.length; n++) {
      var ne = nectars[n];
      if (ne.stat) groups[ne.stat].push(ne);
      else groups.elem.push(ne);
    }
    h += '<div class="card"><div class="card-title">' + icon('craft') + 'Pick a Feed</div>' +
      '<div class="chip-row" id="ks-tier">' +
      '<span class="chip small active" data-t="all">ALL</span>' +
      '<span class="chip small" data-t="0">BASIC (+1)</span>' +
      '<span class="chip small" data-t="1">PLUS (+2)</span>' +
      '<span class="chip small" data-t="2">PLUS PLUS (+3)</span></div>' +
      '<div class="hint" style="margin:8px 0">+ nectars trade another stat down; ++ nectars push hard (12\u00d7 Power++ takes Power 60\u219296, the classic first evolve). Feeds that no longer fit the cap or the growth budget are dimmed.</div>';
    var order = ['power', 'speed', 'stamina', 'elem'];
    for (var g = 0; g < order.length; g++) {
      h += '<div class="section-h" style="margin:' + (g ? '12px' : '2px') + ' 0 6px">' + groupTitle(order[g]) + '<span class="section-h-line"></span></div>';
      for (var f = 0; f < groups[order[g]].length; f++) {
        var ne2 = groups[order[g]][f];
        var it = DB.byId('items', ne2.id);
        var icn = it && it.icon ? 'icons_items/' + it.icon : null;
        var eff = ksEffects(ne2);
        var effParts = [];
        for (var ek in eff.stats) {
          effParts.push((ek === 'pow' ? 'Pow' : ek === 'spd' ? 'Spd' : 'Sta') + ' ' + (eff.stats[ek] > 0 ? '+' : '') + eff.stats[ek]);
        }
        for (var ee in eff.elems) {
          if (eff.elems[ee]) effParts.push(KS_ELEM_LABEL[ee] + ' ' + (eff.elems[ee] > 0 ? '+' : '') + eff.elems[ee]);
        }
        var cls2 = ksClassify(ne2);
        var feedTier = cls2.statOnly ? (ne2.name.indexOf('++') !== -1 ? 2 : (ne2.name.indexOf('+') !== -1 ? 1 : 0)) : cls2.tier;
        var unaff = '';
        if (ks.totalGrowth + eff.growth > KS_LEVELS * KS_GAUGE) unaff = ' budget';
        else {
          for (var sk in eff.stats) {
            if (eff.stats[sk] > 0 && ks.stats[sk] >= KS_CAP) unaff = ' capped';
          }
        }
        h += '<div class="ks-feed-row' + unaff + '" data-nid="' + ne2.id + '" data-t="' + feedTier + '">' +
          slotImg(icn, '', 'bug') +
          '<div class="r-main"><div class="r-name" style="font-size:12.5px">' + esc(ne2.name) + '</div>' +
          '<div class="r-sub">' + esc(effParts.join(' \u00b7 ') || '—') + '</div></div>' +
          '<div class="r-side small">' + eff.growth + ' gp</div></div>';
      }
    }
    h += '</div>';

    view.innerHTML = h;

    /* tier filter: show only the chosen nectar tier */
    var tierRow = document.getElementById('ks-tier');
    if (tierRow) {
      tierRow.onclick = function (e) {
        var t = e.target;
        if (!t.getAttribute || t.getAttribute('data-t') === null) return;
        var want = t.getAttribute('data-t');
        var cs = tierRow.querySelectorAll('.chip');
        for (var i = 0; i < cs.length; i++) cs[i].classList.toggle('active', cs[i] === t);
        var rows = view.querySelectorAll('.ks-feed-row');
        for (var r = 0; r < rows.length; r++) {
          rows[r].style.display = (want === 'all' || rows[r].getAttribute('data-t') === want) ? '' : 'none';
        }
      };
    }

    /* ---- simulator logic ---- */
    function starlessGauge(used, max) {
      var h2 = '';
      for (var i = 0; i < max; i++) h2 += i < used ? '\u25AC' : '<span style="color:#453a2b">\u25AC</span>';
      return '<span class="wk-stars">' + h2 + '</span>';
    }

    function renderSim() {
      var t = ks.stats;
      document.getElementById('ks-v-pow').textContent = t.pow;
      document.getElementById('ks-v-spd').textContent = t.spd;
      document.getElementById('ks-v-sta').textContent = t.sta;
      var setBar = function (cls, v) {
        var p = Math.max(0, (v - 60) / (KS_CAP - 60));
        var n = view.querySelector(cls);
        n.style.webkitTransform = 'scaleX(' + p + ')';
        n.style.transform = 'scaleX(' + p + ')';
      };
      setBar('.ks-pow', t.pow);
      setBar('.ks-spd', t.spd);
      setBar('.ks-sta', t.sta);

      /* element: highest accumulated */
      var best = null, bestN = 0, anyEl = false;
      for (var e in ks.elems) {
        if (ks.elems[e] > 0) anyEl = true;
        if (ks.elems[e] > bestN) { best = e; bestN = ks.elems[e]; }
      }
      document.getElementById('ks-elem').innerHTML = anyEl
        ? elemChip(best, bestN + '/72')
        : '<span class="muted">none yet</span>';

      document.getElementById('ks-gauge').innerHTML =
        starlessGauge(ks.used, KS_GAUGE) + ' <span class="muted small">' + ks.used + ' / ' + KS_GAUGE + ' gp this level</span>';
      document.getElementById('ks-total').innerHTML = ks.totalGrowth + ' / ' + (KS_LEVELS * KS_GAUGE) + ' gp total';

      /* level pips */
      var track = '';
      for (var lv = 1; lv <= KS_LEVELS; lv++) {
        var cls = lv < ks.level ? 'done' : (lv === ks.level ? 'cur' : '');
        track += '<div class="ks-lv-pip ' + cls + '" title="Level ' + lv + '"></div>';
      }
      document.getElementById('ks-track').innerHTML = track;

      /* evolution panel: the finals your stats qualify for, and what is
         still reachable with the growth that remains */
      var nextMilestone = ks.level < 4 ? 4 : (ks.level < 8 ? 8 : (ks.level < 12 ? 12 : null));
      var left = KS_LEVELS * KS_GAUGE - ks.totalGrowth;
      var html = '<div class="chip-row">';
      for (var tg = 0; tg < KS_TARGETS.length; tg++) {
        var T = KS_TARGETS[tg];
        var ok = true;
        for (var rk in T.req) if (t[rk] < T.req[rk]) ok = false;
        html += '<span class="chip small' + (ok ? ' active' : '') + '">' + esc(T.name) + '</span>';
      }
      html += '</div>';
      var need = [];
      for (var tg2 = 0; tg2 < KS_TARGETS.length; tg2++) {
        var T2 = KS_TARGETS[tg2];
        var miss = 0, met = true;
        for (var rk2 in T2.req) {
          var d = T2.req[rk2] - t[rk2];
          if (d > 0) { met = false; miss += d; }
        }
        if (!met && miss <= left) need.push(T2.name.split(' (')[0] + ' (' + miss + ' gp short)');
      }
      html += '<div class="hint">At levels <span class="gold">4, 8 and 12</span> the smithy offers the bug its evolutions — you choose from the ones your stats unlock, so shape the stats before the milestone. ' +
        (nextMilestone ? 'Next milestone: <span class="gold">Level ' + nextMilestone + '</span>. ' : 'Fully grown. ') +
        '<span class="gold">' + left + ' growth points</span> remain.' +
        (need.length ? ' Still reachable: ' + need.join(' · ') + '.' : '') + '</div>';
      document.getElementById('ks-evolve').innerHTML = html;
    }

    /* ---- guide book pager ---- */
    var guidePage = 0;
    var guideBody = document.getElementById('guide-body');
    function renderGuide() {
      var g = GUIDE[guidePage];
      guideBody.innerHTML = '<div class="guide-page"><h3>' + esc(g.t) + '</h3>' + g.b + '</div>';
      document.getElementById('g-page').textContent = 'Page ' + (guidePage + 1) + ' of ' + GUIDE.length;
    }
    document.getElementById('g-prev').onclick = function () {
      guidePage = (guidePage + GUIDE.length - 1) % GUIDE.length;
      renderGuide();
    };
    document.getElementById('g-next').onclick = function () {
      guidePage = (guidePage + 1) % GUIDE.length;
      renderGuide();
    };
    renderGuide();

    /* page turning is by PREV/NEXT only — a swipe handler here used to
       flip pages whenever the user scrolled the guide, which read as a glitch */

    /* ---- recommended plans: LOAD pours the whole sequence in ---- */
    var PLANS = [
      { name: 'Effect Extender', sub: '12\u00d7 Power++ \u2192 8\u00d7 Stamina++ \u2192 13\u00d7 Speed++ \u00b7 the extend-buff all-rounder', seq: [].concat(
        rep(279, 12), rep(285, 8), rep(293, 13)) },
      { name: 'Balanced First Bug', sub: 'Power+ to 96, Speed+ to 96, Stamina+ to 96 — smooth for first glaives', seq: [].concat(
        rep(277, 18), rep(291, 18), rep(283, 18)) },
      { name: 'Speed Demon', sub: 'Speed++ to 114, Power++ to 96, Stamina++ to 96 — essence on demand', seq: [].concat(
        rep(293, 18), rep(279, 12), rep(285, 12)) }
    ];
    function rep(id, n) {
      var out = [];
      for (var i = 0; i < n; i++) out.push(id);
      return out;
    }
    var recsEl = document.getElementById('ks-recs');
    var recH = '';
    for (var p = 0; p < PLANS.length; p++) {
      recH += '<div class="row" style="cursor:default"><div class="r-main"><div class="r-name">' + esc(PLANS[p].name) + '</div>' +
        '<div class="r-sub">' + esc(PLANS[p].sub) + '</div></div>' +
        '<button class="btn small" data-plan="' + p + '">LOAD</button></div>';
    }
    recsEl.innerHTML = recH;
    recsEl.onclick = function (e) {
      var b = e.target;
      while (b && b !== this && !(b.getAttribute && b.getAttribute('data-plan') !== null)) b = b.parentNode;
      if (!b.getAttribute || b.getAttribute('data-plan') === null) return;
      var plan = PLANS[parseInt(b.getAttribute('data-plan'), 10)];
      ks = MH.state.kinsect = ksNewState();
      var applied = 0, blocked = false;
      for (var i = 0; i < plan.seq.length && !blocked; i++) {
        var nectar = null;
        for (var n = 0; n < nectars.length; n++) if (nectars[n].id === plan.seq[i]) nectar = nectars[n];
        if (!nectar) continue;
        var err = ksApply(ks, nectar);
        if (err === 'gauge') {
          /* level up at the smithy, then retry this feed */
          if (ks.level < KS_LEVELS) { ks.level++; ks.used = 0; i--; applied--; }
          else blocked = true;
        } else if (err === 'budget') {
          blocked = true;
        }
        applied++;
      }
      MH.save();
      renderSim();
      toast(blocked ? 'Loaded ' + applied + ' feeds (growth budget hit) — plan' : 'Plan loaded: ' + plan.name);
    };

    var feedRows = view.querySelectorAll('.ks-feed-row');
    for (var fr = 0; fr < feedRows.length; fr++) {
      feedRows[fr].onclick = function () {
        var nid = parseInt(this.getAttribute('data-nid'), 10);
        var nectar = null;
        for (var i = 0; i < nectars.length; i++) if (nectars[i].id === nid) nectar = nectars[i];
        if (!nectar) return;
        var err = ksApply(ks, nectar);
        if (err === 'gauge') { toast('Level gauge full — press LEVEL UP'); return; }
        if (err === 'budget') { toast('All 180 growth points spent'); return; }
        MH.save();
        renderSim();
      };
    }
    document.getElementById('ks-levelup').onclick = function () {
      if (ks.used < KS_GAUGE) { toast('Fill the gauge (' + ks.used + '/' + KS_GAUGE + ') first'); return; }
      if (ks.level >= KS_LEVELS) { toast('Already at level 12'); return; }
      ks.level++;
      ks.used = 0;
      MH.save();
      renderSim();
      toast('Kinsect level ' + ks.level);
    };
    document.getElementById('ks-undo').onclick = function () {
      if (!ks.feeds.length) return;
      var last = ks.feeds.pop();
      var eff = last.effects;
      for (var k in eff.stats) ks.stats[k] = Math.max(KS_BASE[k] || 0, Math.min(KS_CAP, ks.stats[k] - eff.stats[k]));
      for (var k2 in eff.elems) ks.elems[k2] = Math.max(0, Math.min(KS_ECAP, ks.elems[k2] - eff.elems[k2]));
      ks.used = Math.max(0, ks.used - eff.growth);
      ks.totalGrowth = Math.max(0, ks.totalGrowth - eff.growth);
      MH.save();
      renderSim();
    };
    document.getElementById('ks-reset').onclick = function () {
      ks = MH.state.kinsect = ksNewState();
      MH.save();
      renderSim();
      toast('Simulator reset');
    };
    renderSim();
  });
};
