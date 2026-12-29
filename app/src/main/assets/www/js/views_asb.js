/* MH4U Database 3.0 — Armor Builder: a real set search (pick the skills,
   the solver finds the sets) plus a manual builder with the in-game
   equipment info: weapon with its stats, defense and max defense, all five
   elemental resistances, decoration slots per piece (and on the weapon),
   and the live skill tally. Relic-only jewels stay filtered out of the
   search by default — only craftable decorations are used. */
'use strict';

/* ============================================================ shared */

var ASB_SLOTS = [['head', 'Head'], ['body', 'Body'], ['arms', 'Arms'], ['waist', 'Waist'], ['legs', 'Legs']];
var ASB_SLOT_NAME = { head: 'Head', body: 'Body', arms: 'Arms', waist: 'Waist', legs: 'Legs' };

/* 'Torso Up' on Head/Arms/Waist/Legs gems the body piece's skill points
   one extra time each — global, used by the solver and the manual tally */
function torsoUpOf(p) {
  for (var s = 0; s < p.skills.length; s++) if (p.skills[s].tree === 'Torso Up') return p.skills[s].pts;
  return 0;
}

/* the tier a total actually activates, with the game's rule: positive
   points only climb the positive tiers, negative points only fall to the
   negative ones — +3 Sharpness is NOTHING, never Blunt Edge */
/* the 4U charm table: max positive roll per tree (Kiranico talisman wiki);
   trees not listed never roll on any charm */
var ASB_CHARM_CAPS = {"Amplify":4,"Anti-Theft":10,"Arcana":4,"Artillery":14,"Attack":14,"Avarice":6,"Blast C+":6,"Blast S+":6,"Blight Res":8,"Bomb Boost":10,"Brawn":4,"Brutality":4,"C.Range C+":8,"Carnivore":5,"Carving":7,"Charmer":7,"Clust S+":6,"Cold Res":10,"Combo Plus":8,"Combo Rate":10,"Constitutn":8,"Covert":4,"Crag S+":6,"Crit Draw":7,"CritElemnt":7,"CritStatus":7,"Dead Eye":5,"Def Lock":7,"Defense":10,"Destroyer":8,"Dragon Atk":8,"Dragon Res":6,"Eating":6,"Edge Lore":4,"Edgemaster":4,"Elemental":6,"Evade Dist":8,"Evasion":9,"Exhaust C+":8,"Expert":14,"FastCharge":6,"Fate":7,"Fencing":6,"Ferocity":4,"Fire Atk":8,"Fire Res":6,"Flame Aura":10,"FreeElemnt":6,"Frenzy Res":7,"Fury":4,"Gathering":10,"Gloves Off":8,"Gluttony":10,"Guard":8,"Guard Up":8,"Guts":6,"Handicraft":6,"Health":11,"Hearing":8,"Heat Res":10,"Hoarding":6,"Honey":3,"Hunger":8,"Ice Atk":8,"Ice Res":6,"KO":8,"LastingPwr":8,"LightEater":8,"Loading":6,"Maestro":10,"Mounting":10,"Mud/Snow":7,"Mycology":8,"Nimbleness":4,"Normal S+":6,"Normal Up":8,"Para C+":7,"Paralysis":5,"Pellet S+":6,"Pellet Up":8,"Perception":8,"Pierce S+":6,"Pierce Up":8,"Poison":5,"Poison C+":8,"Potential":8,"Power C+":7,"Prayer":6,"Precision":6,"Protection":9,"Prudence":4,"Psychic":8,"PunishDraw":7,"Ranger":8,"Rapid Fire":6,"Readiness":4,"Rec Level":8,"Rec Speed":7,"Recoil":6,"Reload Spd":8,"Resilience":4,"Sense":8,"Sharpener":8,"Sharpness":8,"Sheathing":8,"Sleep":5,"Sleep C+":8,"Slicing S+":6,"Spd Gather":8,"SpeedSetup":10,"Spirit":5,"Stalwart":4,"Stam Drain":8,"Stam Recov":8,"Stamina":8,"Status":8,"Status Res":4,"SteadyHand":4,"Stun":8,"Survivor":6,"TeamLeader":10,"TeamPlayer":10,"Tenderizer":6,"ThunderAtk":8,"ThunderRes":6,"Tranquilzr":7,"Transportr":8,"Tremor Res":7,"Unscathed":6,"Unshakable":4,"Water Atk":8,"Water Res":6,"Whim":10,"Wide-Range":10,"Wind Res":6};
var ASB_TREES = null;
function tierFor(treeName, total) {
  if (total >= 0) {
    var best = null;
    ASB_TREES = ASB_TREES || (function () { var m = {}, t = DB._vals.skills; for (var i = 0; i < t.length; i++) m[t[i].name] = t[i]; return m; })();
    var tr = ASB_TREES[treeName];
    if (!tr) return null;
    for (var i = 0; i < tr.sk.length; i++) {
      if (tr.sk[i].pts > 0 && total >= tr.sk[i].pts) best = tr.sk[i];
    }
    return best;
  }
  return negTierFor(treeName, total);
}
function negTierFor(treeName, total) {
  ASB_TREES = ASB_TREES || (function () { var m = {}, t = DB._vals.skills; for (var i = 0; i < t.length; i++) m[t[i].name] = t[i]; return m; })();
  var tr = ASB_TREES[treeName];
  if (!tr) return null;
  /* a negative tier fires when the total falls TO its points (total <= p);
     when several are reached the game shows the deepest one (Attack -15 is
     Attack Down (M), not (S)) — the tiers are stored most-negative first */
  var worst = null;
  for (var i = 0; i < tr.sk.length; i++) {
    if (tr.sk[i].pts < 0 && total <= tr.sk[i].pts) { worst = tr.sk[i]; break; }
  }
  return worst;
}
/* '+3' / '-2' with the sign in the right place, never '+-2' */
function ptsLabel(v) { return (v > 0 ? '+' : '') + v + ' pts'; }

function asbTabs(active) {
  return '<div class="chip-row" style="margin-bottom:11px">' +
    '<span class="chip' + (active === 'search' ? ' active' : '') + '" data-goto="#/asb" style="-webkit-flex:1;flex:1;text-align:center;padding:10px;font-size:13px">SET SEARCH</span>' +
    '<span class="chip' + (active === 'manual' ? ' active' : '') + '" data-goto="#/asb/manual" style="-webkit-flex:1;flex:1;text-align:center;padding:10px;font-size:13px">MANUAL BUILD</span>' +
    '</div>';
}

/* a jewel is craftable (legal) if the combining book has a recipe for it */
function asbCraftableDecoIds() {
  var comps = DB._vals.components || [];
  var set = {};
  for (var i = 0; i < comps.length; i++) set[comps[i].c] = 1;
  return set;
}

/* ============================================================ SET SEARCH */

Views.asb = function (view, params) {
  if (params && params[1] === '/manual') { Views.asbManual(view); return; }
  view.innerHTML = loading();
  all([DB.armor(), DB.load('decorations'), DB.skills(), DB.load('components')]).then(function () {
    var st = MH.state.asbSearch || (MH.state.asbSearch = {
      s1: '', s2: '', ht: 'Both', gate: 'any', wslots: 0, legal: true,
      gender: 'Both', talSkill: '', talPts: 0, talSlots: 0
    });
    var trees = DB._vals.skills;

    var h = asbTabs('search');

    h += '<div class="card"><div class="card-title">' + icon('anvil') + 'Armor Set Search</div>' +
      '<p style="font-size:12.5px;line-height:1.65;color:#d9cbb2">Pick the skills you want and the solver combs every armor piece in the game — like the online Armor Set Search, but offline: it chooses the five pieces, adds a talisman if you set one, and slots legal jewels where they fit. Results show exactly which jewel goes on which piece. Build by hand on the <span class="inline-link" data-goto="#/asb/manual">Manual Build</span> tab.</p></div>';

    h += '<div class="card"><div class="card-title">' + icon('spark') + 'Target Skills</div>';
    function skillSelect(id, label, cur) {
      var opt = '<option value="">— none —</option>';
      for (var i = 0; i < trees.length; i++) {
        opt += '<option value="' + esc(trees[i].name) + '"' + (trees[i].name === cur ? ' selected' : '') + '>' + esc(trees[i].name) + '</option>';
      }
      return '<div class="kv"><div class="k">' + label + '</div><div class="v"><select id="' + id + '" style="width:100%;background:#191209;color:#e6d9c3;border:2px solid #4a3722;border-radius:2px;padding:8px">' + opt + '</select></div></div>';
    }
    h += skillSelect('as-s1', 'Skill 1', st.s1);
    h += skillSelect('as-s2', 'Skill 2 (optional)', st.s2);

    h += '<div class="kv" style="margin-bottom:6px"><div class="k">Hunter type</div></div><div class="chip-row" id="as-ht">' +
      '<span class="chip small' + (st.ht === 'Both' ? ' active' : '') + '" data-v="Both">BOTH</span>' +
      '<span class="chip small' + (st.ht === 'Blade' ? ' active' : '') + '" data-v="Blade">BLADEMASTER</span>' +
      '<span class="chip small' + (st.ht === 'Gunner' ? ' active' : '') + '" data-v="Gunner">GUNNER</span></div>';
    h += '<div class="kv" style="margin-bottom:6px"><div class="k">Hunter gender</div></div><div class="chip-row" id="as-gen">' +
      '<span class="chip small' + (st.gender === 'Both' ? ' active' : '') + '" data-v="Both">BOTH GENDERS</span>' +
      '<span class="chip small' + (st.gender === 'Male' ? ' active' : '') + '" data-v="Male">MALE HUNTER</span>' +
      '<span class="chip small' + (st.gender === 'Female' ? ' active' : '') + '" data-v="Female">FEMALE HUNTER</span></div>' +
      '<div class="hint" style="margin-top:5px">The game makes gendered armor for both sides — a male hunter can never wear Female-only pieces and vice versa. BOTH GENDERS searches each hunter separately, so Male-only and Female-only sets all appear (never mixed in one set). Pick your own hunter\'s gender to see only what you can actually wear.</div>' +
    '</div><div class="card"><div class="card-title">' + icon('shield') + 'Search Scope</div>' +
      '<div class="kv" style="margin-bottom:6px"><div class="k">Progress</div></div><div class="chip-row" id="as-gate">' +
      '<span class="chip small' + (st.gate === 'any' ? ' active' : '') + '" data-v="any">EVERYTHING</span>' +
      '<span class="chip small' + (st.gate === 'hr' ? ' active' : '') + '" data-v="hr">UP TO HIGH RANK</span>' +
      '<span class="chip small' + (st.gate === 'g' ? ' active' : '') + '" data-v="g">G-RANK</span></div>';
    h += '<div class="kv" style="margin-bottom:6px"><div class="k">Weapon slots</div></div><div class="chip-row" id="as-ws">' +
      '<span class="chip small' + (st.wslots === 0 ? ' active' : '') + '" data-v="0">0</span>' +
      '<span class="chip small' + (st.wslots === 1 ? ' active' : '') + '" data-v="1">1</span>' +
      '<span class="chip small' + (st.wslots === 2 ? ' active' : '') + '" data-v="2">2</span>' +
      '<span class="chip small' + (st.wslots === 3 ? ' active' : '') + '" data-v="3">3</span></div>';
    h += '<div class="kv" style="margin-bottom:6px"><div class="k">Talisman</div></div><div style="display:-webkit-flex;display:flex;gap:6px">' +
      '<select id="as-tsk" style="-webkit-flex:2;flex:2;background:#191209;color:#e6d9c3;border:2px solid #4a3722;border-radius:2px;padding:8px"><option value="">— none —</option>' +
      (function () { var o = ''; for (var i = 0; i < trees.length; i++) o += '<option value="' + esc(trees[i].name) + '"' + (trees[i].name === st.talSkill ? ' selected' : '') + '>' + esc(trees[i].name) + '</option>'; return o; })() + '</select>' +
      '<input id="as-tp" type="number" min="0" max="14" value="' + st.talPts + '" style="-webkit-flex:1;flex:1;background:#191209;color:#e6d9c3;border:2px solid #4a3722;border-radius:2px;padding:8px" title="points">' +
      '<input id="as-tsl" type="number" min="0" max="3" value="' + st.talSlots + '" style="-webkit-flex:1;flex:1;background:#191209;color:#e6d9c3;border:2px solid #4a3722;border-radius:2px;padding:8px" title="slots"></div>' +
      '<div class="hint" id="as-tcap" style="margin-top:4px"></div>';
    h += '<div class="kv" style="margin-top:8px"><div class="k">Jewel filter</div><div class="v">' +
      '<span class="chip small' + (st.legal ? ' active' : '') + '" id="as-legal">' + (st.legal ? 'LEGAL ONLY (craftable)' : 'ALL JEWELS (incl. relic-only)') + '</span></div></div>';
    h += '<div class="hint" style="margin-top:6px">Legal = craftable jewels only. Relic-only jewels (Honed, Cutting, Calm, Avid\u2026 87 in all) exist on Guild Quest relic gear and can never be crafted or removed — they stay excluded unless you flip the filter.</div></div>';

    h += '<div class="card"><button class="btn gold" id="as-run" style="width:100%">' + icon('search') + ' SEARCH SETS</button></div>';
    h += '<div id="as-out"><div class="card"><div class="hint">Pick skill 1 (and optionally skill 2), then SEARCH. Hand-picked builds live on the Manual Build tab.</div></div></div>';
    view.innerHTML = h;

    function chipRow(id, key, num) {
      var row = document.getElementById(id);
      row.onclick = function (e) {
        var t = e.target;
        if (!t.getAttribute || t.getAttribute('data-v') === null) return;
        st[key] = num ? parseInt(t.getAttribute('data-v'), 10) : t.getAttribute('data-v');
        MH.save();
        var cs = row.querySelectorAll('.chip');
        for (var i = 0; i < cs.length; i++) cs[i].classList.remove('active');
        t.classList.add('active');
      };
    }
    chipRow('as-ht', 'ht');
    chipRow('as-gen', 'gender');
    chipRow('as-gate', 'gate');
    chipRow('as-ws', 'wslots', true);
    document.getElementById('as-legal').onclick = function () {
      st.legal = !st.legal;
      MH.save();
      this.classList.toggle('active', st.legal);
      this.textContent = st.legal ? 'LEGAL ONLY (craftable)' : 'ALL JEWELS (incl. relic-only)';
    };
    document.getElementById('as-s1').onchange = function () { st.s1 = this.value; MH.save(); };
    document.getElementById('as-s2').onchange = function () { st.s2 = this.value; MH.save(); };
    function talCapUI() {
      var sel = document.getElementById('as-tsk'), inp = document.getElementById('as-tp'), note = document.getElementById('as-tcap');
      var cap = sel.value ? ASB_CHARM_CAPS[sel.value] : undefined;
      if (sel.value && cap === undefined) note.textContent = sel.value + ' never rolls on a 4U talisman.';
      else if (cap !== undefined) note.textContent = 'Charm table: ' + sel.value + ' rolls up to +' + cap + '.';
      else note.textContent = 'Max roll depends on the skill (Attack and Expert reach +14, Handicraft +6).';
      inp.max = cap === undefined ? 14 : cap;
      if (cap !== undefined && parseInt(inp.value, 10) > cap) inp.value = cap;
    }
    document.getElementById('as-tsk').onchange = function () { st.talSkill = this.value; if (st.talPts > (ASB_CHARM_CAPS[st.talSkill] || 14)) st.talPts = ASB_CHARM_CAPS[st.talSkill] || 14; MH.save(); talCapUI(); };
    talCapUI();
    document.getElementById('as-tp').onchange = function () { st.talPts = parseInt(this.value, 10) || 0; MH.save(); };
    document.getElementById('as-tsl').onchange = function () { st.talSlots = parseInt(this.value, 10) || 0; MH.save(); };

    /* a skill with no armor piece and no jewel at all (Auto-Guard is the one
       in MH4U) can only come from a charm — say so instead of empty results */
    function charmOnlySkill(name) {
      var armorTrees = {}, decoTrees = {};
      var ar = DB._vals.armor || [], dc = DB._vals.decorations || [];
      for (var ai = 0; ai < ar.length; ai++) for (var as2 = 0; as2 < ar[ai].skills.length; as2++) armorTrees[ar[ai].skills[as2].tree] = 1;
      for (var di = 0; di < dc.length; di++) for (var ds2 = 0; ds2 < dc[di].skills.length; ds2++) decoTrees[dc[di].skills[ds2].tree] = 1;
      return name && !armorTrees[name] && !decoTrees[name];
    }

    document.getElementById('as-run').onclick = function () {
      if (!st.s1) { toast('Pick skill 1 first'); return; }
      var warnTxt = '';
      if (charmOnlySkill(st.s1) || charmOnlySkill(st.s2)) {
        warnTxt = (charmOnlySkill(st.s1) ? st.s1 : st.s2) + ' has no armor piece and no jewel in the whole game — only a charm can activate it.';
        if (!st.talSkill || (st.talSkill !== st.s1 && st.talSkill !== st.s2)) {
          document.getElementById('as-out').innerHTML = '<div class="card"><div class="hint">' + warnTxt + ' Set the talisman below to that skill to search for it.</div></div>';
          return;
        }
      }
      var t0 = Date.now();
      /* a talisman above its tree's roll cap cannot exist, so the solver must
         not build sets around one — search with the cap instead and say so */
      var talNote = '';
      if (st.talSkill && (st.talPts || 0) > 0) {
        var cap = ASB_CHARM_CAPS[st.talSkill];
        if (cap === undefined) {
          document.getElementById('as-out').innerHTML = '<div class="card"><div class="hint">' + esc(st.talSkill) + ' never rolls on any 4U talisman, so no real charm carries it. Pick a skill from the charm table or clear the talisman.</div></div>';
          return;
        }
        if (st.talPts > cap) {
          talNote = '<div class="card hint">No 4U talisman rolls ' + esc(st.talSkill) + ' above +' + cap + ' — the search used +' + cap + '.</div>';
        }
      }
      var search = {};
      for (var sk5 in st) search[sk5] = st[sk5];
      if (search.talSkill && ASB_CHARM_CAPS[search.talSkill] !== undefined) search.talPts = Math.min(search.talPts, ASB_CHARM_CAPS[search.talSkill]);
      var res = asbSearchSolve(search);
      var ms = Date.now() - t0;
      var out = document.getElementById('as-out');
      /* pool line: which slice of the armory the solver actually combed */
      var pool = 0;
      var armor = DB._vals.armor || [];
      var gateMax = st.gate === 'hr' ? 6 : 10, gateMin = st.gate === 'g' ? 7 : 1;
      for (var pi = 0; pi < armor.length; pi++) {
        var pa = armor[pi];
        if (pa.ht !== 'Both' && pa.ht !== null && st.ht !== 'Both' && pa.ht !== st.ht) continue;
        if (pa.rar < gateMin || pa.rar > gateMax) continue;
        /* gender=Both means "either hunter works" — the piece enters if EITHER side can wear it */
        if (pa.gender && pa.gender !== 'Both' && st.gender !== 'Both' && pa.gender !== st.gender) continue;
        pool++;
      }
      var poolLine = '<div class="card hint" style="text-align:center">Combed <b>' + pool + '</b> of ' + armor.length + ' armor pieces (hunter type, progress and gender applied).</div>';
      if (!res.length) {
        out.innerHTML = poolLine + talNote + '<div class="card"><div class="hint">No set reaches those skills with these options in ' + ms + ' ms. Loosen the progress gate or the talisman, or try a different skill pair.</div></div>';
        return;
      }
      var h2 = poolLine + talNote + '<div class="section-h">' + icon('trophy') + res.length + ' Sets Found (' + ms + ' ms)<span class="section-h-line"></span></div>';
      for (var i = 0; i < res.length; i++) h2 += asbResultHTML(res[i], i, search);
      out.innerHTML = h2;
      var saves = out.querySelectorAll('[data-saveres]');
      for (var s = 0; s < saves.length; s++) {
        saves[s].onclick = function () {
          var idx = parseInt(this.getAttribute('data-saveres'), 10);
          asbSaveResult(res[idx]);
          toast('Set saved to the builder');
        };
      }
    };
  });
};

/* ---------------------------------------------------------- the solver */

/* jewel pools per skill: [deco, pts, slots] sorted best value first */
function asbJewelPools(skills, legalOnly) {
  var legal = asbCraftableDecoIds();
  var decos = DB._vals.decorations;
  var pools = {};
  for (var s = 0; s < skills.length; s++) pools[skills[s]] = [];
  for (var i = 0; i < decos.length; i++) {
    if (legalOnly && !legal[decos[i].id]) continue;
    for (var k = 0; k < decos[i].skills.length; k++) {
      var sk = decos[i].skills[k];
      if (pools[sk.tree] && sk.pts > 0) {
        pools[sk.tree].push({ d: decos[i], pts: sk.pts, slots: decos[i].slots });
      }
    }
  }
  for (var p in pools) {
    pools[p].sort(function (a, b) { return b.pts / b.slots - a.pts / a.slots || b.pts - a.pts; });
  }
  return pools;
}

/* the set's skill points from its five pieces alone, with every Torso Up piece
   counting the chest one extra time (shared by the solver and the result card) */
function asbPieceTotals(set) {
  var totals = {};
  var torsoUps = 0;
  for (var q = 0; q < set.pieces.length; q++) {
    if (q !== 1 && torsoUpOf(set.pieces[q]) > 0) torsoUps++;
  }
  for (var p = 0; p < set.pieces.length; p++) {
    var piece = set.pieces[p];
    var times = (p === 1 ? 1 + torsoUps : 1);
    for (var s = 0; s < piece.skills.length; s++) {
      totals[piece.skills[s].tree] = (totals[piece.skills[s].tree] || 0) + piece.skills[s].pts * times;
    }
  }
  return totals;
}

/* greedy jewel fill: returns per-location jewel assignment or null if the
   deficit can't be covered. baseTotals are the points the set already has;
   jewels that would switch on a negative skill are skipped unless nothing
   else covers the deficit (lenient). bins[i].mult is 2+ for a chest that
   Torso Up doubles, so the fill knows the real value of a chest jewel. */
function asbFillJewels(deficits, bins, pools, baseTotals, lenient) {
  var free = bins.map(function (b) { return b.cap; });
  var assign = bins.map(function () { return {}; });
  var totals = {};
  for (var k in (baseTotals || {})) totals[k] = baseTotals[k];
  function harms(jewel, mult) {
    if (lenient) return false;
    for (var s = 0; s < jewel.d.skills.length; s++) {
      var tr = jewel.d.skills[s].tree, p = jewel.d.skills[s].pts * mult;
      if (p >= 0) continue;
      var before = totals[tr] || 0;
      if (!negTierFor(tr, before) && negTierFor(tr, before + p)) return true;
    }
    return false;
  }
  function add(jewel, mult) {
    for (var s = 0; s < jewel.d.skills.length; s++) {
      var tr2 = jewel.d.skills[s].tree, p2 = jewel.d.skills[s].pts * mult;
      totals[tr2] = (totals[tr2] || 0) + p2;
      /* a jewel's side effect on the OTHER target counts too: a Handicraft
         jewel that costs Sharpness -1 must not leave Sharpness at +9 */
      if (deficits[tr2] !== undefined && p2 < 0) deficits[tr2] -= p2;
    }
  }
  for (var guard = 0; guard < 60; guard++) {
    var worst = -1, worstVal = 0;
    for (var d in deficits) {
      if (deficits[d] > worstVal) { worstVal = deficits[d]; worst = d; }
    }
    if (worst === -1) break;
    var pool = pools[worst];
    var placed = false;
    if (pool) {
      for (var j = 0; j < pool.length && !placed; j++) {
        var jewel = pool[j];
        for (var b = 0; b < bins.length; b++) {
          var mult = bins[b].mult || 1;
          if (free[b] >= jewel.slots && !harms(jewel, mult)) {
            free[b] -= jewel.slots;
            var key = jewel.d.id;
            assign[b][key] = (assign[b][key] || 0) + 1;
            deficits[worst] -= jewel.pts * mult;
            add(jewel, mult);
            if (deficits[worst] < 0) deficits[worst] = 0;
            placed = true;
            break;
          }
        }
      }
    }
    if (!placed) return null;
  }
  for (var d2 in deficits) if (deficits[d2] > 0) return null;
  return { assign: assign };
}

function asbSearchSolve(st) {
  var skills = [];
  if (st.s1) skills.push(st.s1);
  if (st.s2) skills.push(st.s2);
  var pools = asbJewelPools(skills, st.legal !== false);
  var armor = DB._vals.armor;
  var gateMax = st.gate === 'hr' ? 6 : 10;
  var gateMin = st.gate === 'g' ? 7 : 1;

  var cands = { Head: [], Body: [], Arms: [], Waist: [], Legs: [] };
  for (var i = 0; i < armor.length; i++) {
    var a = armor[i];
    if (a.ht !== 'Both' && a.ht !== null && st.ht !== 'Both' && a.ht !== st.ht) continue;
    if (a.rar < gateMin || a.rar > gateMax) continue;
    /* gender: the hunter's own gender wears unisex + that side's gear;
       'Both' = either hunter works, so any piece is a candidate */
    if (a.gender && a.gender !== 'Both' && st.gender !== 'Both' && a.gender !== st.gender) continue;
    cands[a.slot].push(a);
  }

  function bySkill(list, skill) {
    var out = list.filter(function (p) {
      for (var s = 0; s < p.skills.length; s++) if (p.skills[s].tree === skill) return true;
      return false;
    });
    out.sort(function (x, y) {
      return skillPts(y, skill) - skillPts(x, skill) || y.def - x.def || (y.slots || 0) - (x.slots || 0);
    });
    return out.slice(0, 30);
  }
  function bySlots(list) {
    var out = list.slice(0).sort(function (x, y) { return (y.slots || 0) - (x.slots || 0) || y.def - x.def; });
    return out.slice(0, 8);
  }
  function skillPts(p, skill) {
    for (var s = 0; s < p.skills.length; s++) if (p.skills[s].tree === skill) return p.skills[s].pts;
    return 0;
  }

  var slots = ['Head', 'Body', 'Arms', 'Waist', 'Legs'];
  var lists = [];
  for (var sl = 0; sl < slots.length; sl++) {
    var pool = [];
    var seen = {};
    var parts = [bySkill(cands[slots[sl]], st.s1)];
    if (st.s2) parts.push(bySkill(cands[slots[sl]], st.s2));
    parts.push(bySlots(cands[slots[sl]]));
    for (var pp = 0; pp < parts.length; pp++) {
      for (var q = 0; q < parts[pp].length; q++) {
        if (!seen[parts[pp][q].id]) { seen[parts[pp][q].id] = 1; pool.push(parts[pp][q]); }
      }
    }
    if (!pool.length) return [];
    lists.push(pool);
  }

  var beam = [{ pieces: [], pts: {}, torsoMult: 1, gender: null, ht: null, def: 0 }];
  for (var lv = 0; lv < 5; lv++) {
    var next = [];
    for (var b = 0; b < beam.length; b++) {
      for (var c = 0; c < lists[lv].length; c++) {
        var piece = lists[lv][c];
        /* one set, one hunter: never mix gender-locked pieces from both
           sides — a real hunter cannot wear Male-only AND Female-only gear */
        var pg = piece.gender === 'Male' || piece.gender === 'Female' ? piece.gender : null;
        if (pg && beam[b].gender && beam[b].gender !== pg) continue;
        /* same rule for the hunter type: with BOTH selected a set is built
           either from Blade-only or from Gunner-only pieces, never both — a
           hunter is one or the other, whatever weapon they end up holding */
        var ph = piece.ht === 'Blade' || piece.ht === 'Gunner' ? piece.ht : null;
        if (ph && beam[b].ht && beam[b].ht !== ph) continue;
        var pts = {};
        for (var sk = 0; sk < skills.length; sk++) {
          pts[skills[sk]] = (beam[b].pts[skills[sk]] || 0) + skillPts(piece, skills[sk]);
        }
        /* the slots are ordered Head, Body, Arms, Waist, Legs — lv 1 is the
           BODY piece, the one Torso Up doubles */
        /* Torso Up stacks additively: N torso-up pieces → chest counted N+1 times */
        next.push({ pieces: beam[b].pieces.concat([piece]), pts: pts, body: beam[b].body || (lv === 1 ? piece : null), torsoMult: beam[b].torsoMult + (torsoUpOf(piece) > 0 ? 1 : 0), gender: beam[b].gender || pg, ht: beam[b].ht || ph, def: beam[b].def + piece.def });
      }
    }
    next.sort(function (x, y) {
      var sx = 0, sy = 0;
      for (var s2 = 0; s2 < skills.length; s2++) {
        sx += Math.min(x.pts[skills[s2]], 15); sy += Math.min(y.pts[skills[s2]], 15);
      }
      return sy - sx || y.def - x.def;
    });
    beam = next.slice(0, 240);
  }

  var results = [];
  var fallback = [];
  var seenKey = {};
  for (var r = 0; r < beam.length && results.length < 40; r++) {
    var set = beam[r];
    var deficits = {};
    for (var s3 = 0; s3 < skills.length; s3++) {
      var have = set.pts[skills[s3]] || 0;
      /* Torso Up pieces double the body's contribution to every skill */
      if (set.body) have += (set.torsoMult - 1) * skillPts(set.body, skills[s3]);
      var need = 10 - have;
      if (st.talSkill === skills[s3]) need -= st.talPts;
      deficits[skills[s3]] = need;
    }
    var anyNeed = false;
    for (var s4 in deficits) if (deficits[s4] > 0) anyNeed = true;
    var bins = [];
    for (var s5 = 0; s5 < set.pieces.length; s5++) {
      /* jewels in a chest that Torso Up doubles are worth double too */
      bins.push({ label: ASB_SLOT_NAME[String(set.pieces[s5].slot).toLowerCase()], cap: set.pieces[s5].slots || 0, mult: s5 === 1 ? set.torsoMult : 1 });
    }
    if (st.talSlots) bins.push({ label: 'Talisman', cap: st.talSlots, mult: 1 });
    if (st.wslots) bins.push({ label: 'Weapon', cap: st.wslots, mult: 1 });
    var base = asbPieceTotals(set);
    if (st.talSkill && st.talPts) base[st.talSkill] = (base[st.talSkill] || 0) + st.talPts;
    var fill = null;
    if (anyNeed) {
      /* the fill works on its own copy: a failed strict attempt leaves the
         deficits partly paid and must not shrink the fallback attempt */
      var needCopy = {}, dk = 0;
      for (dk in deficits) needCopy[dk] = deficits[dk];
      fill = asbFillJewels(needCopy, bins, pools, base, false);
      if (!fill) {
        /* nothing covers the deficit without switching on a negative skill:
           keep this set as a fallback — it is only shown when too few clean
           sets exist, and its card lists every negative it switches on */
        var loose = asbFillJewels(deficits, bins, pools, base, true);
        if (loose && fallback.length < 40) fallback.push({ pieces: set.pieces, def: set.def, fill: loose, bins: bins, skills: skills, tal: st });
        continue;
      }
    } else fill = { assign: bins.map(function () { return {}; }) };

    var key = set.pieces.map(function (p) { return p.id; }).join('-');
    if (seenKey[key]) continue;
    seenKey[key] = 1;
    /* carry the torso-doubled totals into the result card */
    var ptsOut = {};
    for (var so = 0; so < skills.length; so++) {
      ptsOut[skills[so]] = (set.pts[skills[so]] || 0) + (set.body ? (set.torsoMult - 1) * skillPts(set.body, skills[so]) : 0);
    }
    results.push({ pieces: set.pieces, def: set.def, fill: fill, bins: bins, skills: skills, pts: ptsOut, tal: st });
  }
  results.sort(function (x, y) { return y.def - x.def; });
  if (results.length < 12 && fallback.length) {
    for (var f = 0; f < fallback.length && results.length < 12; f++) {
      var fk = fallback[f].pieces.map(function (p) { return p.id; }).join('-');
      if (seenKey[fk]) continue;
      seenKey[fk] = 1;
      var ft = fallback[f].tal, fpts = {};
      for (var fs = 0; fs < fallback[f].skills.length; fs++) {
        fpts[fallback[f].skills[fs]] = (asbPieceTotals(fallback[f])[fallback[f].skills[fs]] || 0) + (ft.talSkill === fallback[f].skills[fs] ? ft.talPts : 0);
      }
      fallback[f].pts = fpts;
      fallback[f].loose = 1;
      results.push(fallback[f]);
    }
  }
  results.sort(function (x, y) { return (x.loose || 0) - (y.loose || 0) || y.def - x.def; });
  return results.slice(0, 12);
}

/* one bin's jewels as a compact text list: 'Guard Jewel 1 x2' */
function binList(bin) {
  var out = [];
  for (var id in bin) {
    var d = DB.byId('decorations', parseInt(id, 10));
    out.push((d ? d.name : '?') + ' \u00D7' + bin[id]);
  }
  return out.join(', ');
}

function asbResultHTML(res, idx, st) {
  var h = '<div class="card"><div class="card-title">' + icon('shield') + 'Set ' + (idx + 1) +
    ' <span class="badge hr">Def ' + res.def + '</span>' + (res.loose ? ' <span class="badge urgent">negative skill</span>' : '') + '</div>';

  var decoNames = {};
  for (var b = 0; b < res.fill.assign.length; b++) {
    var bin = res.fill.assign[b];
    for (var id in bin) decoNames[id] = (decoNames[id] || 0) + bin[id];
  }

  /* who can actually wear this set — the hunter type and, when the set is
     gender-locked, which hunter it belongs to */
  var wear = {};
  for (var w0 = 0; w0 < res.pieces.length; w0++) {
    var wp = res.pieces[w0];
    if (wp.ht === 'Blade') wear.blade = 1;
    else if (wp.ht === 'Gunner') wear.gunner = 1;
    if (wp.gender === 'Male') wear.male = 1;
    else if (wp.gender === 'Female') wear.female = 1;
  }
  var wearBits = [];
  if (wear.blade && wear.gunner) wearBits.push('BLADEMASTER OR GUNNER');
  else if (wear.blade) wearBits.push('BLADEMASTER');
  else if (wear.gunner) wearBits.push('GUNNER');
  else if (res.pieces.length) wearBits.push('ANY HUNTER');
  var genBits = wear.male && wear.female ? null : (wear.male ? 'MALE HUNTER' : (wear.female ? 'FEMALE HUNTER' : null));
  if (genBits) wearBits.push(genBits);
  if (wearBits.length) h += '<div class="kv" style="margin-top:6px"><div class="k">Worn by</div><div class="v gold">' + wearBits.join(' \u00B7 ') + '</div></div>';

  for (var p = 0; p < res.pieces.length; p++) {
    var piece = res.pieces[p];
    var jewelLine = '';
    var j = res.fill.assign[p];
    var names = [];
    for (var jid in j) {
      var dec = DB.byId('decorations', parseInt(jid, 10));
      names.push((dec ? dec.name : '?') + ' \u00D7' + j[jid]);
    }
    if (names.length) jewelLine = '<div class="r-sub gold">' + names.join(', ') + '</div>';
    h += '<div class="row" data-go="#/armor-piece/' + piece.id + '">' +
      slotImg(armorIcon(piece), '', 'shield') +
      '<div class="r-main"><div class="r-name">' + esc(piece.name) + '</div>' +
      '<div class="r-sub">' + piece.skills.map(function (s) { return esc(s.tree) + ' ' + (s.pts > 0 ? '+' : '') + s.pts; }).join(' \u00B7 ') + ' \u00B7 ' + slotsDots(piece.slots || 0) + '</div>' +
      jewelLine + '</div><div class="r-side small">R' + piece.rar + '</div></div>';
  }
  /* bins are the five pieces, then Talisman (if slotted), then Weapon (if
     slotted) — show whatever jewels sit on the last bins */
  var nbins = res.bins ? res.bins.length : res.fill.assign.length;
  var talBin = null, wBin = null;
  for (var bi = 5; bi < nbins; bi++) {
    var bl = res.bins && res.bins[bi] ? res.bins[bi].label : null;
    if (bl === 'Talisman') talBin = res.fill.assign[bi];
    else if (bl === 'Weapon') wBin = res.fill.assign[bi];
  }
  if (st.talSkill) h += '<div class="kv"><div class="k">Talisman</div><div class="v">' + esc(st.talSkill) + ' ' + (st.talPts > 0 ? '+' : '') + st.talPts + ' pts \u00B7 ' + st.talSlots + ' slots' + (talBin && Object.keys(talBin).length ? ' \u00B7 ' + binList(talBin) : '') + '</div></div>';
  if (wBin && Object.keys(wBin).length) h += '<div class="kv"><div class="k">Weapon jewels</div><div class="v">' + binList(wBin) + '</div></div>';

  /* full net tally, every tree the set touches — including jewel NEGATIVES:
     e.g. an Attack Jewel 1 costs Defense -1, and the card must show it */
  var totals = asbPieceTotals(res);
  /* the jewels socketed in that chest are doubled as well */
  var torsoUps = 0;
  for (var q2 = 0; q2 < res.pieces.length; q2++) {
    if (q2 !== 1 && torsoUpOf(res.pieces[q2]) > 0) torsoUps++;
  }
  var chestJewels = torsoUps && res.fill.assign.length > 1 ? res.fill.assign[1] : null;
  if (chestJewels) {
    for (var tq = 0; tq < torsoUps; tq++) {
      for (var cj in chestJewels) {
        var cjd = DB.byId('decorations', parseInt(cj, 10));
        if (!cjd) continue;
        for (var cjs = 0; cjs < cjd.skills.length; cjs++) totals[cjd.skills[cjs].tree] = (totals[cjd.skills[cjs].tree] || 0) + cjd.skills[cjs].pts * chestJewels[cj];
      }
    }
  }
  for (var did in decoNames) {
    var dd = DB.byId('decorations', parseInt(did, 10));
    if (!dd) continue;
    for (var ds = 0; ds < dd.skills.length; ds++) totals[dd.skills[ds].tree] = (totals[dd.skills[ds].tree] || 0) + dd.skills[ds].pts * decoNames[did];
  }
  if (st.talSkill) totals[st.talSkill] = (totals[st.talSkill] || 0) + (st.talPts || 0);
  /* the tier actually reached, straight from the skill tree's thresholds */
  var treeByName2 = {};
  var allTrees = DB._vals.skills;
  for (var at = 0; at < allTrees.length; at++) treeByName2[allTrees[at].name] = allTrees[at];
  var act = [], negAct = [];
  for (var tn in totals) {
    var actTier = tierFor(tn, totals[tn]);
    if (totals[tn] < 0 && actTier) negAct.push(esc(actTier.name) + ' (' + esc(tn) + ' ' + totals[tn] + ')');
    act.push(esc(tn) + ' <span class="' + (totals[tn] < 0 ? 'urgent' : 'gold') + '">' + ptsLabel(totals[tn]) + (actTier ? ' \u2192 ' + esc(actTier.name) : '') + '</span>');
  }
  h += '<div class="kv" style="margin-top:8px"><div class="k">Activated</div><div class="v">' + act.join(' \u00B7 ') + '</div></div>';
  if (negAct.length) h += '<div class="kv"><div class="k urgent">' + icon('spark') + '</div><div class="v urgent">Side effect: the jewels on this set switch on ' + negAct.join(', ') + '.</div></div>';
  h += '<button class="btn" data-saveres="' + idx + '" style="width:100%;margin-top:10px">' + icon('star') + ' SAVE TO BUILDER</button></div>';
  return h;
}

/* save a search result into the manual builder's storage — every jewel,
   on every bin: the five pieces, the talisman and the weapon */
function asbSaveResult(res) {
  var data = { head: null, body: null, arms: null, waist: null, legs: null, weapon: null, tal: null, talSkill: null, talPts: 0, talSlots: 0, wslots: 0, decos: {} };
  for (var p = 0; p < res.pieces.length; p++) {
    data[res.pieces[p].slot.toLowerCase()] = res.pieces[p];
  }
  var st = res.tal || {};
  if (st.talSkill) {
    data.talSkill = st.talSkill;
    data.talPts = st.talPts || 0;
    data.talSlots = st.talSlots || 0;
  }
  /* bin labels are, in order: the five piece names, then Talisman, then Weapon */
  var SLOTKEY = { Head: 'head', Body: 'body', Arms: 'arms', Waist: 'waist', Legs: 'legs' };
  for (var b = 0; b < res.fill.assign.length; b++) {
    var bin = res.fill.assign[b];
    if (!bin) continue;
    var label = res.bins && res.bins[b] && res.bins[b].label ? res.bins[b].label : (b < 5 && res.pieces[b] ? ASB_SLOT_NAME[String(res.pieces[b].slot).toLowerCase()] : null);
    var grp = label === 'Talisman' ? 'talisman' : (label === 'Weapon' ? 'weapon' : (label && SLOTKEY[label] ? SLOTKEY[label] : null));
    if (!grp) continue;
    var dk2 = 0;
    for (var jid in bin) {
      var dec = DB.byId('decorations', parseInt(jid, 10));
      if (!dec) continue;
      for (var c = 0; c < bin[jid]; c++) {
        data.decos[grp + '_' + dk2] = dec;
        dk2++;
      }
    }
    if (grp === 'talisman') data.talSlots = data.talSlots || dk2;
    if (grp === 'weapon') data.wslots = Math.max(data.wslots || 0, dk2);
  }
  MH.state.asbSets = MH.state.asbSets || [];
  MH.state.asbSets.push({ name: 'Search set ' + (MH.state.asbSets.length + 1), def: res.def, skills: res.skills.join(', '), data: data });
  MH.save();
}

/* ============================================================ MANUAL BUILD */

/* weapon class -> the armor it can legally be worn with */
function asbWeaponHT(cls) {
  return (cls === 'Bow' || cls === 'Light Bowgun' || cls === 'Heavy Bowgun') ? 'Gunner' : 'Blade';
}

/* the build review: everything that makes a loadout legal or broken.
   Fatal issues mean the build cannot exist in-game; warnings mean it
   exists but is odd or handicapped. */
function asbValidate(st, t) {
  var fatal = [], warn = [];
  var weapon = t.weapon;

  /* hunter-type legality: gunner weapons only wear gunner armor */
  var need = weapon ? asbWeaponHT(weapon.type) : null;
  var gunnerPieces = 0, bladePieces = 0;
  for (var k in ASB_SLOT_NAME) {
    var a = st[k];
    if (!a) continue;
    var aht = a.ht === 'Gunner' || a.ht === 'Blade' ? a.ht : 'Both';
    if (aht === 'Gunner') gunnerPieces++;
    else if (aht === 'Blade') bladePieces++;
    if (need && aht !== 'Both' && aht !== need) {
      fatal.push({ ic: 'x', txt: esc(a.name) + ' is ' + aht + '-only armor — it cannot be worn with a ' + esc(weapon.type) + '.' });
    }
  }
  /* Blade-only and Gunner-only pieces in one set fit no hunter at all, with
     or without a weapon — the game keeps the two wardrobes apart */
  if (gunnerPieces && bladePieces) {
    fatal.push({ ic: 'x', txt: 'Mixed hunter types: ' + bladePieces + ' Blademaster-only and ' + gunnerPieces + ' Gunner-only piece(s). One hunter wears one type of armor only.' });
  } else if (!need && (gunnerPieces || bladePieces)) {
    warn.push({ ic: 'info', txt: 'No weapon chosen — remember ' + (gunnerPieces ? 'Gunner' : 'Blademaster') + ' armor only pairs with its own weapon class.' });
  }

  /* gender legality: the same hunter cannot wear Male- and Female-only pieces */
  var maleOnly = 0, femaleOnly = 0;
  for (var g in ASB_SLOT_NAME) {
    var p = st[g];
    if (!p) continue;
    if (p.gender === 'Male') maleOnly++;
    else if (p.gender === 'Female') femaleOnly++;
  }
  if (maleOnly && femaleOnly) {
    fatal.push({ ic: 'x', txt: 'Mixed gender-locked pieces: Male-only and Female-only armor cannot be worn by the same hunter.' });
  } else if (maleOnly) {
    warn.push({ ic: 'info', txt: 'This set contains Male-only pieces — a male hunter is required.' });
  } else if (femaleOnly) {
    warn.push({ ic: 'info', txt: 'This set contains Female-only pieces — a female hunter is required.' });
  }

  /* decoration capacity: every jewel must fit on its piece, weapon or talisman */
  var caps = {};
  for (var c in ASB_SLOT_NAME) caps[c] = st[c] ? (st[c].slots || 0) : 0;
  caps.weapon = weapon ? (weapon.slots || 0) : 0;
  caps.talisman = st.talSlots || 0;
  var used = {};
  for (var dk in st.decos) {
    var d = st.decos[dk];
    if (!d) continue;
    var grp = dk.indexOf('_') === -1 ? dk : dk.split('_')[0];
    used[grp] = (used[grp] || 0) + (d.slots || 1);
  }
  for (var ug in used) {
    if (used[ug] > (caps[ug] || 0)) {
      var where = ug === 'weapon' ? 'the weapon' : (ug === 'talisman' ? 'the talisman' : ASB_SLOT_NAME[ug] + ' piece');
      fatal.push({ ic: 'x', txt: 'Too many jewels on ' + where + ': ' + used[ug] + ' jewel slots in ' + (caps[ug] || 0) + ' equipment slots.' });
    }
  }

  /* talisman sanity, from the game's own charm generation tables: no charm
     rolls past +14 points or 3 slots, and higher points make slots harder
     to roll — but a 3-slot high-point charm stays possible, just rare */
  if (st.talSkill) {
    if ((st.talPts || 0) > 14 || (st.talSlots || 0) > 3) {
      fatal.push({ ic: 'x', txt: 'Impossible talisman: no MH4U charm table rolls more than +14 points or more than 3 slots.' });
    } else {
      /* the real charm table: every tree rolls to its own cap (Kiranico's
         talisman table — Attack/Expert reach +14, Handicraft stops at +6);
         trees absent from the table never appear on any charm */
      var c = ASB_CHARM_CAPS[st.talSkill];
      if (c === undefined) {
        fatal.push({ ic: 'x', txt: 'Impossible talisman: ' + esc(st.talSkill) + ' never rolls on any 4U talisman. Pick a skill from the charm table (Attack, Expert, Handicraft…).' });
      } else if ((st.talPts || 0) > c) {
        fatal.push({ ic: 'x', txt: 'Impossible talisman: no 4U talisman rolls ' + esc(st.talSkill) + ' above +' + c + ' — +' + (st.talPts || 0) + ' cannot exist. The charm table caps this skill at +' + c + '.' });
      } else if ((st.talPts || 0) >= Math.max(6, c - 2) && (st.talSlots || 0) >= 3) {
        warn.push({ ic: 'info', txt: 'A +' + (st.talPts || 0) + ' / 3-slot ' + esc(st.talSkill) + ' charm is at the very top of the roll range — real, but expect a long Timeworn-charm grind.' });
      }
    }
  }

  /* negative skill activations — the worst negative tier actually reached */
  for (var nm2 in t.totals) {
    if (t.totals[nm2] >= 0) continue;
    var neg = negTierFor(nm2, t.totals[nm2]);
    if (neg) warn.push({ ic: 'spark', txt: 'Negative skill active: ' + esc(neg.name) + ' (' + nm2 + ' ' + t.totals[nm2] + ').' });
  }

  /* survivability guidance by rank */
  if (t.count === 5) {
    var rank = weapon && weapon.rar >= 7 ? 'G' : (weapon && weapon.rar >= 4 ? 'HR' : 'LR');
    if (rank === 'G' && t.def < 250) warn.push({ ic: 'shield', txt: 'Defense ' + t.def + ' is thin for G-rank hunts — expect heavy damage from most targets.' });
    else if (rank === 'HR' && t.def < 120) warn.push({ ic: 'shield', txt: 'Defense ' + t.def + ' is thin for High Rank hunts.' });
  }
  if (t.count > 0 && t.count < 5) {
    warn.push({ ic: 'info', txt: 'Only ' + t.count + ' of 5 armor pieces equipped — a real hunter always wears all five.' });
  }
  if (!weapon) warn.push({ ic: 'info', txt: 'No weapon chosen — the build review cannot check hunter-type legality.' });

  return { fatal: fatal, warn: warn };
}

function asbReviewHTML(rev) {
  var verdict = rev.fatal.length ? 'BUILD NOT VIABLE' : (rev.warn.length ? 'VIABLE \u2014 WITH NOTES' : 'VIABLE BUILD');
  var cls = rev.fatal.length ? 'badge urgent' : (rev.warn.length ? 'badge hr' : 'badge g');
  var h = '<div class="card"><div class="card-title">' + icon('shield') + 'Build Review <span class="' + cls + '">' + verdict + '</span></div>';
  if (!rev.fatal.length && !rev.warn.length) {
    h += '<div class="hint">This loadout is legal: every piece can be worn with this weapon, all jewels fit, and no negative skills fire.</div></div>';
    return h;
  }
  for (var i = 0; i < rev.fatal.length; i++) {
    h += '<div class="kv"><div class="k urgent">' + icon('x') + '</div><div class="v">' + rev.fatal[i].txt + '</div></div>';
  }
  for (var w = 0; w < rev.warn.length; w++) {
    h += '<div class="kv"><div class="k gold">' + icon(rev.warn[w].ic) + '</div><div class="v">' + rev.warn[w].txt + '</div></div>';
  }
  h += '</div>';
  return h;
}

/* the in-game equipment info row: attack, element, affinity, slots */
function asbWeaponLine(w) {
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
    '<div class="r-side small">' + esc(w.type) + '</div><span class="r-arrow">\u25B6</span></div>';
}

Views.asbManual = function (view) {
  view.innerHTML = loading();
  all([DB.armor(), DB.load('decorations'), DB.skills(), DB.load('weapons')]).then(function () {
    var st = MH.state.asb || (MH.state.asb = { head: null, body: null, arms: null, waist: null, legs: null, weapon: null, tal: null, talSkill: null, talPts: 0, talSlots: 0, decos: {} });
    if (!st.decos) st.decos = {};

    function pickArmor(slot, current, cb) {
      var pieces = DB._vals.armor.slice(0).sort(function (a, b) {
        return a.rar - b.rar || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
      });
      MH.openModal('Choose ' + slot + ' Armor', function (box, close) {
        box.innerHTML = '<div class="searchbar">' + icon('search') + '<input id="pm-search" placeholder="Search…"></div>' +
          '<div class="chip-row" id="pm-ht"><span class="chip active" data-h="All">All</span><span class="chip" data-h="Blade">Blade</span><span class="chip" data-h="Gunner">Gunner</span><span class="chip" data-h="Both">Any-type</span></div>' +
          '<div class="hint" style="margin-bottom:6px">Wearing armor the wrong weapon class cannot use? The build review will flag it in red — pick Any-type for pieces that fit everyone.</div>' +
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
            if (filter.ht === 'Both') { if (a.ht !== 'Both') continue; }
            else if (filter.ht !== 'All' && a.ht !== 'Both' && a.ht !== filter.ht) continue;
            if (filter.q && a.name.toLowerCase().indexOf(filter.q) === -1) continue;
            h += '<li class="row" data-pid="' + a.id + '"><div class="r-ic"><img loading="lazy" decoding="async" src="' + armorIcon(a) + '"></div>' +
              '<div class="r-main"><div class="r-name">' + esc(a.name) + '</div>' +
              '<div class="r-sub">' + a.skills.map(function (s) { return s.tree + ' ' + (s.pts > 0 ? '+' : '') + s.pts; }).join(' &middot; ') + '</div></div>' +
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

    function pickWeapon(cb) {
      /* every weapon in the game is pickable — final forms first, upgrade
         stages after, class filter chips with the full per-class counts */
      var weapons = DB._vals.weapons.slice(0);
      weapons.sort(function (a, b) {
        return (b.final ? 1 : 0) - (a.final ? 1 : 0) || (a.type < b.type ? -1 : a.type > b.type ? 1 : 0) || b.rar - a.rar || (a.name < b.name ? -1 : 1);
      });
      MH.openModal('Choose a Weapon', function (box, close) {
        var classes = {};
        for (var wcx = 0; wcx < weapons.length; wcx++) classes[weapons[wcx].type] = (classes[weapons[wcx].type] || 0) + 1;
        var chips = '<span class="chip small active" data-wc="">ALL (' + weapons.length + ')</span>';
        for (var cn in classes) chips += '<span class="chip small" data-wc="' + esc(cn) + '">' + esc(cn) + ' (' + classes[cn] + ')</span>';
        box.innerHTML = '<div class="searchbar">' + icon('search') + '<input id="pw-search" placeholder="Search all ' + weapons.length + ' weapons…"></div>' +
          '<div class="chip-row" style="margin-bottom:8px" id="pw-cls">' + chips + '</div>' +
          '<div id="pw-list"></div>';
        var wq = '', wc = '';
        function render() {
          var h = '<ul class="row-list"><li class="row" data-clear="1">' + slotImg(null, '', 'x') + '<div class="r-main"><div class="r-name">Remove weapon</div></div></li>';
          for (var i = 0; i < weapons.length; i++) {
            var w = weapons[i];
            if (wc && w.type !== wc) continue;
            if (wq && w.name.toLowerCase().indexOf(wq) === -1) continue;
            h += '<li class="row" data-wid="' + w.id + '"><div class="r-ic"><img loading="lazy" decoding="async" src="' + weaponIcon(w) + '"></div>' +
              '<div class="r-main"><div class="r-name">' + esc(w.name) + '</div>' +
              '<div class="r-sub">' + esc(w.type) + ' \u00B7 Atk ' + w.atk +
              (w.el ? ' \u00B7 ' + esc(w.el) : '') + (w.awk ? ' \u00B7 ' + esc(w.awk) : '') +
              ' \u00B7 ' + (w.aff > 0 ? '+' : '') + (w.aff || 0) + '%</div></div>' +
              '<div class="r-side">' + slotsDots(w.slots || 0) + '<br><span class="muted small">R' + w.rar + (w.final ? ' \u00B7 final' : '') + '</span></div></li>';
          }
          h += '</ul>';
          box.querySelector('#pw-list').innerHTML = h;
          var rows = box.querySelectorAll('.row');
          for (var r = 0; r < rows.length; r++) {
            rows[r].onclick = function () {
              if (this.getAttribute('data-clear')) { cb(null); close(); return; }
              cb(DB.byId('weapons', parseInt(this.getAttribute('data-wid'), 10)));
              close();
            };
          }
        }
        box.querySelector('#pw-search').oninput = debounce(function () { wq = this.value.trim().toLowerCase(); render(); });
        box.querySelector('#pw-cls').onclick = function (e) {
          var t = e.target;
          if (!t.getAttribute || t.getAttribute('data-wc') === null) return;
          wc = t.getAttribute('data-wc');
          var cs = this.querySelectorAll('.chip');
          for (var i = 0; i < cs.length; i++) cs[i].classList.remove('active');
          t.classList.add('active');
          render();
        };
        render();
      });
    }

    function pickDeco(maxSlots, cb) {
      var decos = DB._vals.decorations;
      MH.openModal('Slot a Decoration', function (box, close) {
        box.innerHTML = '<div class="searchbar">' + icon('search') + '<input id="pd-search" placeholder="Search decorations…"></div><div id="pd-list"></div>';
        function render(q) {
          var h = '<ul class="row-list"><li class="row" data-clear="1">' + slotImg(null, '', 'x') + '<div class="r-main"><div class="r-name">Remove</div></div></li>';
          for (var i = 0; i < decos.length; i++) {
            var d = decos[i];
            if (d.slots > maxSlots) continue;
            if (q && d.name.toLowerCase().indexOf(q) === -1) continue;
            var it = DB.byId('items', d.id);
            var icn = (it && it.icon) ? it.icon : 'Jewel-Purple.png';
            h += '<li class="row" data-did="' + d.id + '"><div class="r-ic"><img loading="lazy" decoding="async" src="icons_items/' + icn + '"></div>' +
              '<div class="r-main"><div class="r-name">' + esc(d.name) + '</div>' +
              '<div class="r-sub">' + d.skills.map(function (s) { return s.tree + ' ' + (s.pts > 0 ? '+' : '') + s.pts; }).join(' &middot; ') + '</div></div>' +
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

    /* the game's equipment info: def, max def, resistances, skills */
    function tally(source) {
      var s = source || st;
      var totals = {};
      var def = 0, mdef = 0, pieceCount = 0;
      var res = { fire: 0, water: 0, thu: 0, ice: 0, dra: 0 };
      for (var k in ASB_SLOT_NAME) {
        var a = s[k];
        if (!a) continue;
        pieceCount++;
        def += a.def || 0;
        mdef += a.mdef || a.def || 0;
        res.fire += a.fire || 0; res.water += a.water || 0; res.thu += a.thu || 0;
        res.ice += a.ice || 0; res.dra += a.dra || 0;
      for (var x = 0; x < a.skills.length; x++) totals[a.skills[x].tree] = (totals[a.skills[x].tree] || 0) + a.skills[x].pts;
      }
      /* Torso Up: each Torso Up piece worn (Head/Arms/Waist/Legs) makes the
         body count one extra time — its skill points AND the jewels socketed
         in it, exactly like the game doubling torso equipment */
      var body = s.body;
      var torsoUps = 0;
      if (body) {
        if (s.head && torsoUpOf(s.head) > 0) torsoUps++;
        if (s.arms && torsoUpOf(s.arms) > 0) torsoUps++;
        if (s.waist && torsoUpOf(s.waist) > 0) torsoUps++;
        if (s.legs && torsoUpOf(s.legs) > 0) torsoUps++;
      }
      for (var t2 = 0; t2 < torsoUps; t2++) {
        for (var y = 0; y < body.skills.length; y++) totals[body.skills[y].tree] = (totals[body.skills[y].tree] || 0) + body.skills[y].pts;
        for (var bd in s.decos) {
          if (bd.indexOf('body_') !== 0) continue;
          var d0 = s.decos[bd];
          if (!d0) continue;
          for (var ds0 = 0; ds0 < d0.skills.length; ds0++) totals[d0.skills[ds0].tree] = (totals[d0.skills[ds0].tree] || 0) + d0.skills[ds0].pts;
        }
      }
      for (var dk in s.decos) {
        var d = s.decos[dk];
        if (!d) continue;
        for (var ds = 0; ds < d.skills.length; ds++) totals[d.skills[ds].tree] = (totals[d.skills[ds].tree] || 0) + d.skills[ds].pts;
      }
      if (s.talSkill) totals[s.talSkill] = (totals[s.talSkill] || 0) + (s.talPts || 0);
      var w = s.weapon ? DB.byId('weapons', s.weapon) : null;
      return { totals: totals, def: def, mdef: mdef, res: res, count: pieceCount, weapon: w };
    }

    function activatedSkills(t) {
      var out = [];
      for (var nm in t.totals) {
        var tier = tierFor(nm, t.totals[nm]);
        if (tier) out.push(tier.name);
      }
      return out;
    }

    function resChip(key, val) {
      var cls = val > 0 ? 'gold' : (val < 0 ? 'badge urgent' : 'muted');
      var lab = { fire: 'Fire', water: 'Water', thu: 'Thunder', ice: 'Ice', dra: 'Dragon' }[key];
      return '<span class="chip small" style="cursor:default">' + lab + ' <span class="' + cls + '">' + (val > 0 ? '+' : '') + val + '</span></span>';
    }

    function render() {
      var t = tally();
      var rev = asbValidate(st, t);
      var h = asbTabs('manual');

      /* weapon first — the game shows the whole loadout together */
      h += '<div class="card"><div class="card-title">' + icon('sword') + 'Weapon</div>';
      if (t.weapon) h += asbWeaponLine(t.weapon);
      h += '<button class="asb-pick" id="asb-weapon" style="width:100%">' + icon('plus') + ' ' + (t.weapon ? 'Change weapon' : 'Choose weapon') + '</button></div>';

      h += '<div class="card"><div class="card-title">' + icon('anvil') + 'Armor Pieces</div>' +
        '<div class="chip-row" style="margin-bottom:8px"><span class="chip small" id="asb-fullset">' + icon('anvil') + ' LOAD A FULL SET</span>' +
        '<span class="chip small" id="asb-cleararmor">CLEAR ARMOR</span></div><div class="asb-slots">';
      for (var i = 0; i < ASB_SLOTS.length; i++) {
        var key = ASB_SLOTS[i][0], label = ASB_SLOTS[i][1];
        var a = st[key];
        h += '<div class="asb-slot"><div class="asb-h"><span class="asb-l">' + label + '</span></div>';
        if (a) {
          h += '<button class="asb-pick" data-slot="' + key + '" style="border-style:solid;color:#eeddc2">' + esc(a.name) + '</button>' +
            '<div class="asb-skill"><span class="sk-t muted">' + a.skills.map(function (s) { return s.tree + ' ' + (s.pts > 0 ? '+' : '') + s.pts; }).join(', ') + '</span><span class="muted small">' + slotsDots(a.slots) + '</span></div>';
        } else {
          h += '<button class="asb-pick" data-slot="' + key + '">' + icon('plus') + ' Choose ' + label + '</button>';
        }
        h += '</div>';
      }
      h += '<div class="asb-slot"><div class="asb-h"><span class="asb-l">Talisman</span></div>' +
        '<button class="asb-pick" id="asb-tal">' + (st.talSkill ? st.talSkill + ' +' + st.talPts + ' &middot; ' + st.talSlots + ' slots' : icon('plus') + ' Add talisman (manual)') + '</button></div>';
      h += '</div></div>';

      /* equipment info: defense, max defense, resistances — like the game */
      h += '<div class="card"><div class="card-title">' + icon('shield') + 'Equipment Info</div>';
      if (!t.count) {
        h += '<div class="hint">No armor equipped yet — defense, resistances and skill points appear here as you add pieces. The game window shows exactly this panel.</div></div>';
      } else {
        h += '<div class="statline"><div class="stat"><div class="s-v">' + t.def + '</div><div class="s-l">Defense</div></div>' +
          '<div class="stat"><div class="s-v">' + t.mdef + '</div><div class="s-l">Max Def</div></div>' +
          '<div class="stat"><div class="s-v">' + t.count + '/5</div><div class="s-l">Pieces</div></div></div>' +
          '<div class="hint" style="margin-top:6px">Max Def = every piece fully upgraded with Armor Spheres, the in-game ceiling.</div>' +
          '<div class="chip-row" style="margin-top:10px">' +
          resChip('fire', t.res.fire) + resChip('water', t.res.water) + resChip('thu', t.res.thu) +
          resChip('ice', t.res.ice) + resChip('dra', t.res.dra) + '</div></div>';
      }

      /* build review: viable or not, with every issue listed */
      h += asbReviewHTML(rev);

      /* skill tally */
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
        if (!treeByName[skName]) continue;
        var active = tierFor(skName, pts);
        h += '<div class="asb-skill' + (active ? ' active' : '') + '">' +
          '<span class="sk-t">' + MH.skillTreeLinkByName(skName) + '</span><span class="muted">' + ptsLabel(pts) +
          (active ? ' &rarr; <span class="gold">' + esc(active.name) + '</span>' : '') + '</span></div>';
        any = true;
      }
      if (!any) h += '<div class="hint">Equip pieces and slot decorations to build skills.</div>';
      h += '</div>';

      h += '<div class="card"><div class="card-title">' + icon('gear') + 'Decorations by Piece</div>' +
        '<div class="hint" style="margin-bottom:8px">Every equipped piece — and the weapon and talisman — keeps its own jewels here, under its own name. Tap an empty slot to set a jewel.</div><div id="asb-decos"></div></div>';

      h += '<div class="card"><div class="card-title">' + icon('star') + 'Save Build</div>' +
        '<div style="display:-webkit-flex;display:flex"><input id="asb-name" placeholder="Build name" style="-webkit-flex:1;flex:1;padding:9px 12px;background:#191209;color:#e6d9c3;border:2px solid #4a3722;border-radius:2px;outline:none;font-family:Verdana,Tahoma,Arial,sans-serif">' +
        '<button class="btn" id="asb-save" style="border-radius:2px 0 0 2px">SAVE</button></div></div>';

      var sets = MH.state.asbSets || [];
      h += '<div class="section-h">' + icon('book') + 'Saved Builds (' + sets.length + ')<span class="section-h-line"></span></div>';
      if (sets.length) {
        h += '<ul class="row-list">';
        for (var ss = 0; ss < sets.length; ss++) {
          h += '<li class="row" data-set="' + ss + '"><div class="r-main"><div class="r-name">' + esc(sets[ss].name) + '</div>' +
            '<div class="r-sub">Def ' + sets[ss].def + ' &middot; ' + (sets[ss].skills || '—') + '</div></div>' +
            '<span class="r-arrow">\u25B6</span>' +
            '<button class="fav-btn" data-delset="' + ss + '">' + icon('x') + '</button></li>';
        }
        h += '</ul><div class="hint" style="margin-top:6px">Tap a build to view or load it.</div>';
      } else {
        h += '<div class="card"><div class="hint">No builds saved yet — build one here or save one from the Set Search.</div></div>';
      }

      view.innerHTML = h;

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

      document.getElementById('asb-weapon').onclick = function () {
        pickWeapon(function (w) {
          st.weapon = w ? w.id : null;
          if (!w && st.decos.weapon) delete st.decos.weapon;
          MH.save(); render();
        });
      };

      document.getElementById('asb-tal').onclick = function () {
        MH.openModal('Talisman', function (box, close) {
          var opt = '<option value="">— skill —</option>';
          for (var i = 0; i < trees.length; i++) opt += '<option value="' + esc(trees[i].name) + '"' + (trees[i].name === st.talSkill ? ' selected' : '') + '>' + esc(trees[i].name) + '</option>';
          box.innerHTML = '<div class="kv"><div class="k">Skill</div><div class="v"><select id="tal-s" style="width:100%;background:#191209;color:#e6d9c3;border:2px solid #4a3722;border-radius:2px;padding:8px">' + opt + '</select></div></div>' +
            '<div class="kv"><div class="k">Points</div><div class="v"><input id="tal-p" type="number" value="' + (st.talPts || 0) + '" min="0" max="14" style="width:90px;background:#191209;color:#e6d9c3;border:2px solid #4a3722;border-radius:2px;padding:8px"> <span class="hint" id="tal-cap"></span></div></div>' +
            '<div class="kv"><div class="k">Slots</div><div class="v"><input id="tal-sl" type="number" value="' + (st.talSlots || 0) + '" min="0" max="3" style="width:90px;background:#191209;color:#e6d9c3;border:2px solid #4a3722;border-radius:2px;padding:8px"></div></div>' +
            '<div style="margin-top:10px"><button class="btn" id="tal-ok">SAVE</button> <button class="btn ghost" id="tal-clear">CLEAR</button></div>';
          function capUI() {
            var sk = document.getElementById('tal-s').value, cap = ASB_CHARM_CAPS[sk], inp = document.getElementById('tal-p');
            document.getElementById('tal-cap').textContent = sk ? (cap === undefined ? sk + ' never rolls on a 4U talisman.' : 'rolls up to +' + cap + ' on a 4U talisman') : 'Max roll depends on the skill.';
            inp.max = cap === undefined ? 14 : cap;
          }
          document.getElementById('tal-s').onchange = capUI;
          capUI();
          document.getElementById('tal-ok').onclick = function () {
            st.talSkill = document.getElementById('tal-s').value || null;
            st.talPts = parseInt(document.getElementById('tal-p').value, 10) || 0;
            var cap = ASB_CHARM_CAPS[st.talSkill];
            if (st.talSkill && cap !== undefined && st.talPts > cap) { st.talPts = cap; toast('Capped at +' + cap + ' — the charm table stops there'); }
            st.talSlots = parseInt(document.getElementById('tal-sl').value, 10) || 0;
            MH.save(); close(); render();
          };
          document.getElementById('tal-clear').onclick = function () {
            st.talSkill = null; st.talPts = 0; st.talSlots = 0;
            MH.save(); close(); render();
          };
        });
      };

      /* decorations grouped under their own piece — piece name, icon and
         slots are shown, then that piece's jewels and empty slot buttons */
      var decoBox = document.getElementById('asb-decos');
      var dhtml = '';
      var groups = [];
      for (var g = 0; g < ASB_SLOTS.length; g++) {
        var pk = ASB_SLOTS[g][0], pc = st[pk];
        if (pc) groups.push({ key: pk, label: pc.name, icon: armorIcon(pc), cap: pc.slots || 0, sub: ASB_SLOTS[g][1] + ' \u00B7 Def ' + pc.def });
      }
      if (t.weapon || st.wslots) groups.push({ key: 'weapon', label: t.weapon ? t.weapon.name : 'Weapon (not picked)', icon: t.weapon ? weaponIcon(t.weapon) : '', cap: t.weapon ? (t.weapon.slots || 0) : (st.wslots || 0), sub: t.weapon ? t.weapon.type + ' \u00B7 Atk ' + t.weapon.atk : 'Slots from the saved search' });
      if (st.talSkill && st.talSlots) groups.push({ key: 'talisman', label: st.talSkill + ' +' + st.talPts, icon: 'icons_items/Charm-Stone-Red.png', cap: st.talSlots, sub: 'Talisman' });
      for (var gi = 0; gi < groups.length; gi++) {
        var G = groups[gi];
        if (!G.cap) continue;
        dhtml += '<div style="margin-top:9px">' +
          '<div class="row" style="padding:5px 0;border-bottom:1px solid var(--line)">' +
          '<div class="r-ic"><img loading="lazy" decoding="async" src="' + G.icon + '"></div>' +
          '<div class="r-main"><div class="r-name" style="font-size:13px">' + esc(G.label) + '</div>' +
          '<div class="r-sub">' + G.sub + ' \u00B7 ' + slotsDots(G.cap) + '</div></div></div>' +
          '<div class="chip-row" style="margin-top:6px">';
        var used = 0;
        for (var sj = 0; sj < G.cap; sj++) {
          var decoKey = G.key + '_' + sj;
          var placed = st.decos[decoKey];
          if (placed) {
            dhtml += '<span class="chip small active" data-deco="' + G.key + ':' + sj + '">' + esc(placed.name) + '</span>';
            used += placed.slots || 1;
          } else if (G.cap - used >= 1) {
            dhtml += '<span class="chip small" data-deco="' + G.key + ':' + sj + '">Slot ' + (sj + 1) + ' ' + icon('plus') + '</span>';
          }
        }
        dhtml += '</div></div>';
      }
      decoBox.innerHTML = dhtml || '<span class="hint">Equip pieces with slots (or a slotted weapon) first.</span>';
      decoBox.onclick = function (e) {
        var t2 = e.target;
        while (t2 && t2 !== decoBox && !(t2.getAttribute && t2.getAttribute('data-deco'))) t2 = t2.parentNode;
        if (!t2 || !t2.getAttribute || !t2.getAttribute('data-deco')) return;
        var parts = t2.getAttribute('data-deco').split(':');
        var key = parts[0], sj2 = parseInt(parts[1], 10);
        var cap = 0;
        if (key === 'weapon') cap = t.weapon ? (t.weapon.slots || 0) : (st.wslots || 0);
        else if (key === 'talisman') cap = st.talSlots || 0;
        else cap = st[key] ? (st[key].slots || 0) : 0;
        var used = 0;
        for (var ux = 0; ux < sj2; ux++) {
          var pd = st.decos[key + '_' + ux];
          if (pd) used += pd.slots || 1;
        }
        pickDeco(Math.max(0, cap - used), function (d) {
          if (d) st.decos[key + '_' + sj2] = d; else delete st.decos[key + '_' + sj2];
          MH.save(); render();
        });
      };

      /* one tap fills all five slots with a complete in-game set */
      document.getElementById('asb-fullset').onclick = function () {
        DB.load('armor_sets').then(function (sets) {
          var type = 'All', q = '';
          MH.openModal('Load a full armour set', function (box, close) {
            box.innerHTML = '<div class="searchbar">' + icon('search') + '<input id="fs-q" placeholder="Search sets (Jaggi, Kushala X…)"></div>' +
              '<div class="chip-row" id="fs-type"><span class="chip small active" data-t="All">ALL</span><span class="chip small" data-t="Blade">BLADEMASTER</span><span class="chip small" data-t="Gunner">GUNNER</span><span class="chip small" data-t="Both">BOTH</span></div>' +
              '<div class="hint" style="margin:4px 0 6px">Only complete five-piece sets are listed; gender-locked sets are marked.</div><ul class="row-list" id="fs-list" style="max-height:56vh;overflow:auto"></ul>';
            var list = box.querySelector('#fs-list');
            function draw() {
              var out = sets.filter(function (x) { return (type === 'All' || x.ht === type) && (!q || x.name.toLowerCase().indexOf(q) >= 0); });
              out.sort(function (a, b) { return a.rar - b.rar || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0) || (a.ht < b.ht ? -1 : 1); });
              var h2 = '';
              out.forEach(function (x, i) {
                h2 += '<li class="row" data-i="' + sets.indexOf(x) + '"><div class="r-main"><div class="r-name">' + esc(x.name) + '</div><div class="r-sub">' + rarityPips(x.rar) + ' &middot; ' + (x.ht === 'Both' ? 'Blademaster or Gunner' : (x.ht === 'Blade' ? 'Blademaster' : 'Gunner')) + (x.gender === 'Male' ? ' &middot; male' : (x.gender === 'Female' ? ' &middot; female' : '')) + '</div></div><span class="r-arrow">\u25B6</span></li>';
              });
              list.innerHTML = h2 || '<li class="row"><div class="r-main r-sub">No complete set matches.</div></li>';
            }
            draw();
            box.querySelector('#fs-q').oninput = debounce(function () { q = this.value.trim().toLowerCase(); draw(); }, 120);
            box.querySelector('#fs-type').onclick = function (e) {
              var t = e.target;
              if (!t.getAttribute || !t.getAttribute('data-t')) return;
              type = t.getAttribute('data-t');
              var cs = this.querySelectorAll('.chip');
              for (var c = 0; c < cs.length; c++) cs[c].classList.toggle('active', cs[c] === t);
              draw();
            };
            list.onclick = function (e) {
              var li = e.target;
              while (li && li !== list && !(li.getAttribute && li.getAttribute('data-i'))) li = li.parentNode;
              if (!li || li === list) return;
              var x = sets[parseInt(li.getAttribute('data-i'), 10)];
              st.head = DB.byId('armor', x.pieces.head); st.body = DB.byId('armor', x.pieces.body);
              st.arms = DB.byId('armor', x.pieces.arms); st.waist = DB.byId('armor', x.pieces.waist); st.legs = DB.byId('armor', x.pieces.legs);
              /* the old pieces' jewels do not fit the new ones */
              for (var dk in st.decos) if (dk.split('_')[0] !== 'weapon' && dk.split('_')[0] !== 'talisman') delete st.decos[dk];
              MH.save(); close(); render();
              toast('Loaded ' + x.name + ' set');
            };
          });
        });
      };
      document.getElementById('asb-cleararmor').onclick = function () {
        st.head = st.body = st.arms = st.waist = st.legs = null;
        for (var dk in st.decos) if (dk.split('_')[0] !== 'weapon' && dk.split('_')[0] !== 'talisman') delete st.decos[dk];
        MH.save(); render();
      };
      document.getElementById('asb-save').onclick = function () {
        var name = document.getElementById('asb-name').value.trim() || 'Unnamed build';
        var t2 = tally();
        MH.state.asbSets = MH.state.asbSets || [];
        MH.state.asbSets.push({ name: name, def: t2.def, skills: activatedSkills(t2).join(', ') || '—', data: JSON.parse(JSON.stringify(st)) });
        MH.save();
        toast('Build saved');
        render();
      };

      var dels = view.querySelectorAll('[data-delset]');
      for (var d2 = 0; d2 < dels.length; d2++) {
        dels[d2].onclick = function (e) {
          e.stopPropagation();
          MH.state.asbSets.splice(parseInt(this.getAttribute('data-delset'), 10), 1);
          MH.save(); render();
        };
      }
      var rows = view.querySelectorAll('[data-set]');
      for (var r2 = 0; r2 < rows.length; r2++) {
        rows[r2].onclick = function () {
          var saved = MH.state.asbSets[parseInt(this.getAttribute('data-set'), 10)];
          if (!saved) return;
          var data = saved.data;
          var t3 = tally(data);
          MH.openModal('Build: ' + saved.name, function (box, close) {
            var h = '<div class="tbl-wrap"><table class="tbl"><tr><th>Slot</th><th>Piece</th><th class="num">Def</th></tr>';
            for (var i = 0; i < ASB_SLOTS.length; i++) {
              var a = data[ASB_SLOTS[i][0]];
              h += '<tr><td>' + ASB_SLOTS[i][1] + '</td><td>' + (a ? esc(a.name) : '<span class="muted">—</span>') + '</td><td class="num">' + (a ? a.def : '—') + '</td></tr>';
            }
            var sw = data.weapon ? DB.byId('weapons', data.weapon) : null;
            h += '<tr><td>Weapon</td><td>' + (sw ? esc(sw.name) : '<span class="muted">—</span>') + '</td><td class="num">' + (sw ? sw.atk : '—') + '</td></tr>';
            h += '<tr><td>Talisman</td><td>' + (data.talSkill ? esc(data.talSkill) + ' +' + data.talPts : '<span class="muted">—</span>') + '</td><td class="num">—</td></tr>';
            var jw = {};
            for (var jk in (data.decos || {})) { if (!data.decos[jk]) continue; var jp = jk.split('_')[0]; (jw[jp] = jw[jp] || []).push(data.decos[jk].name); }
            for (var jg in jw) h += '<tr><td>' + (ASB_SLOT_NAME[jg] ? ASB_SLOT_NAME[jg] + ' jewels' : (jg === 'talisman' ? 'Talisman jewels' : 'Weapon jewels')) + '</td><td>' + jw[jg].map(esc).join(', ') + '</td><td class="num">' + jw[jg].length + '</td></tr>';
            h += '</table></div>';
            h += '<div class="card-title" style="margin-top:10px">Equipment Info</div>' +
              '<div class="kv"><div class="k">Defense</div><div class="v">' + t3.def + ' (max ' + t3.mdef + ')</div></div>' +
              '<div class="kv"><div class="k">Resistances</div><div class="v small">Fire ' + t3.res.fire + ' \u00B7 Water ' + t3.res.water +
              ' \u00B7 Thunder ' + t3.res.thu + ' \u00B7 Ice ' + t3.res.ice + ' \u00B7 Dragon ' + t3.res.dra + '</div></div>';
            h += '<div class="card-title" style="margin-top:10px">Activated Skills</div>';
            var acts = activatedSkills(t3);
            if (acts.length) {
              for (var s2 = 0; s2 < acts.length; s2++) h += '<div class="kv"><div class="k">\u2713</div><div class="v gold">' + esc(acts[s2]) + '</div></div>';
            } else h += '<div class="hint">No skills activated.</div>';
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
        };
      }
    }

    render();
  });
};
