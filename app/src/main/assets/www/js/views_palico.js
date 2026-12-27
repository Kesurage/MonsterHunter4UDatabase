/* MH4U Database 3.0 — Palicoes: hub, weapon / head / body armour lists with
   full stats, the skill list, a Palico equipment builder and the ranch guide.
   Forte descriptions follow the in-game Monster Hunter 4 Ultimate texts. */
'use strict';

var PALICO_KINDS = {
  weapons: { title: 'Palico Weapons', data: 'palico_weapons', route: 'weapon', icon: 'sword' },
  heads: { title: 'Palico Head Armour', data: 'palico_heads', route: 'head', icon: 'claw' },
  bodies: { title: 'Palico Body Armour', data: 'palico_bodies', route: 'body', icon: 'claw' }
};
var PALICO_TARGETS = ['Large Monsters First', 'Large Monsters Only', 'Small Monsters First', 'Small Monsters Only', 'Balanced'];
var PALICO_ELEMS = ['Fire', 'Water', 'Thunder', 'Ice', 'Dragon'];

/* forte reference used by the ranch guide */
var PALICO_FORTES = {
  'Leadership': { desc: 'Focuses on commanding the team: a Leadership main palico learns extra moves from 1st Stringers who share its forte, and it keeps the whole team fighting together.', role: 'Commander — the only forte that grows from team composition.', use: 'Best as the MAIN palico of a themed team: the more 1st Stringers match its forte, the more it can do.' },
  'Fighting': { desc: 'Attacks monsters aggressively and keeps the pressure on, staying in the fight even when the target turns on it.', role: 'Straight damage — the simplest, most reliable attacker.', use: 'Stack 2-3 Fighting stringers when you want the monster stunned and locked down while you sharpen or heal.' },
  'Protection': { desc: 'Draws the monster’s attention with taunts so it takes the hits instead of the hunter, and uses defense-boosting moves.', role: 'Tank — pulls aggro away from you.', use: 'Lifesaver against relentless attackers like Deviljho or Rajang; pair with a Healing stringer to keep it standing.' },
  'Support': { desc: 'Uses traps, flash and sonic bombs to control the fight, and can paralyze or put monsters to sleep with its attacks.', role: 'Crowd control and status — traps and sleeps set up free damage windows.', use: 'One Support palico turns hard captures into easy ones: sleep + trap placement is the classic capture setup.' },
  'Healing': { desc: 'Heals the hunter with herb horns and restores the team’s health when the fight goes badly.', role: 'Medic — free healing over the course of a hunt.', use: 'The default pick for newer hunters or long G-rank fights; combined with Protection it makes many hunts much safer.' },
  'Bombing': { desc: 'Throws bombs from range, attacking monsters from a distance with explosive damage that also breaks parts.', role: 'Ranged part-breaker — never has to stand next to the monster.', use: 'Great against tail cuts and mounts-free part breaks; bombs stagger well, making it a decent hybrid with Fighting.' },
  'Stealing': { desc: 'Uses boomerang attacks and steals materials directly from monsters, sometimes bringing back extra loot.', role: 'Loot — snatches materials mid-hunt.', use: 'Bring one on material farming runs; every stolen item is one less carve you depend on.' },
  'Treasure': { desc: 'Sniffs out shiny drops and hidden treasure during the hunt, finding extra pickups you would otherwise miss.', role: 'Scavenger — finds shinies and extra loot.', use: 'Low combat value, but on gathering and charm runs it pays for itself with extra pickups.' },
  'Launching': { desc: 'Launches the hunter into the air with its attacks, setting up free mounts on the monster.', role: 'Mount support — aerial assists on demand.', use: 'With an Insect Glaive or any mounting run, a Launcher turns a bad position into a free mount attempt.' },
  'Stamina': { desc: 'Cooks well-done steak and hands it out mid-hunt, keeping your stamina bar topped up.', role: 'Quartermaster — stamina upkeep.', use: 'Underrated for Dual Blades and Long Sword hunters; steady steak means you almost never sheathe to eat.' }
};

function palicoIcon() { return slotImg('icons_monster/MH4U-Felyne_Icon.png', '', 'claw'); }
function palicoRes(res) {
  if (!res) return '';
  var h = '<div class="chip-row">';
  ['fire', 'water', 'thu', 'ice', 'dra'].forEach(function (k, i) { h += elemChip(k, res[i]); });
  return h + '</div>';
}
function palicoTarget(t) { return t ? '<span class="badge">' + esc(t) + '</span>' : ''; }

/* ============================================================ hub */

Views.palicoes = function (view) {
  var h = '<div class="card"><div class="card-title">' + icon('claw') + 'Palicoes</div>' +
    '<div class="hint" style="margin-bottom:8px">Your Palicoes fight beside you, run the ranch and go on Meownster Hunter trips. Every one is defined by its <span class="gold">forte</span> (its role), <span class="gold">enthusiasm</span> (how hard it tries) and the experience it earns on hunts — and it can equip a <span class="gold">weapon, a head piece and a body piece</span> of its own.</div>' +
    '<div class="chip-row" id="pal-jump">' +
    '<span class="chip small active" data-goto="#/palico/builder">EQUIPMENT BUILDER</span>' +
    '<span class="chip small" data-goto="#/palico/weapons">WEAPONS</span>' +
    '<span class="chip small" data-goto="#/palico/heads">HEAD ARMOUR</span>' +
    '<span class="chip small" data-goto="#/palico/bodies">BODY ARMOUR</span>' +
    '<span class="chip small" data-goto="#/palico/skills">SKILLS</span></div></div>';
  DB.ensure(['palico_weapons', 'palico_heads', 'palico_bodies', 'palico_skills']).then(function (r) {
    var counts = [r[0].length, r[1].length, r[2].length, r[3].length];
    var tiles = [['weapons', 'Palico Weapons', counts[0] + ' weapons — melee, ranged, affinity, element, defence bonus'], ['heads', 'Palico Head Armour', counts[1] + ' helmets — defence, resistances, health bonus, target tendency'], ['bodies', 'Palico Body Armour', counts[2] + ' suits — defence, resistances, health bonus'], ['builder', 'Palico Builder', 'put weapon + head + body together and read the totals'], ['skills', 'Palico Skills', counts[3] + ' skills — forte, Meownster Hunter, passive, team and trade-off skills']];
    h += '<div class="section-h">' + icon('claw') + 'Palico Equipment<span class="section-h-line"></span></div><div class="home-grid">';
    tiles.forEach(function (t) {
      h += '<a class="home-tile" href="#/palico/' + t[0] + '"><div class="tile-slot slot-ic lg">' + palicoIcon() + '</div><span>' + esc(t[1]).toUpperCase() + '</span><div class="m-cls" style="margin-top:3px">' + esc(t[2]) + '</div></a>';
    });
    h += '</div>';
    finish();
  });
  function finish() {
    /* the ten fortes */
    h += '<div class="card"><div class="card-title">' + icon('star') + 'The Ten Fortes</div><ul class="row-list">';
    for (var fname in PALICO_FORTES) {
      var F = PALICO_FORTES[fname];
      h += '<li class="row pal-forte" data-f="' + esc(fname) + '" style="cursor:pointer;padding:10px 12px">' + palicoIcon() +
        '<div class="r-main"><div class="r-name">' + esc(fname) + '</div><div class="r-sub">' + esc(F.role) + '</div></div><span class="r-arrow">▶</span></li>' +
        '<li class="pal-forte-detail" data-fd="' + esc(fname) + '" style="display:none;padding:2px 12px 12px;border-bottom:1px solid var(--line)">' +
        '<div class="r-sub" style="margin-bottom:4px">' + esc(F.desc) + '</div><div class="r-sub gold">Use it: ' + esc(F.use) + '</div></li>';
    }
    h += '</ul><div class="hint" style="margin-top:6px">Tap a forte to expand its role and when to bring it.</div></div>';
    h += '<div class="card"><div class="card-title">' + icon('star') + 'The 1st Stringer System</div>' +
      '<div class="kv"><div class="k">Slots</div><div class="v">Five 1st Stringers stand behind your main palico at the ranch. They don’t join the hunt — they make the main palico better at it.</div></div>' +
      '<div class="kv"><div class="k">Matching</div><div class="v">A 1st Stringer whose forte matches the main palico’s forte teaches it extra moves of that forte. A team built from one or two fortes turns a generic cat into a specialist.</div></div>' +
      '<div class="kv"><div class="k">Leadership</div><div class="v">A Leadership main palico is the team player’s pick: it benefits most from a full bench of matching stringers and adapts its whole kit to the bench.</div></div>' +
      '<div class="kv"><div class="k">Enthusiasm</div><div class="v">1-5. Palicoes lose enthusiasm when deployed hunt after hunt and regain it while resting at the ranch. Below 5 they perform worse — rotate your team and let cats rest.</div></div>' +
      '<div class="kv"><div class="k">Level</div><div class="v">Palicoes earn experience on every quest (the main palico and deployed stringers alike) and grow stronger with it — up to level 30.</div></div></div>';
    h += '<div class="card"><div class="card-title">' + icon('pin') + 'The Ranch & Recruiting</div>' +
      '<div class="kv"><div class="k">Recruiting</div><div class="v">New Palicoes join from <span class="gold">Palico Rally</span> (rally the wild Felynes you meet on single-player maps — bring a stamina-heavy weapon and grab them), StreetPass tags, and by sending your main palico out to rally for you.</div></div>' +
      '<div class="kv"><div class="k">Meownster Hunter</div><div class="v">Reserve palicoes (everyone past the main + five stringers) go on Meownster Hunter trips from the ranch board — free materials on a timer. Forte mix decides what they can beat, so keep a spread of fighting fortes among the reserves.</div></div>' +
      '<div class="kv"><div class="k">Training & rest</div><div class="v">Assign reserves to train or rest from the ranch menu. Training sharpens a cat for Meownster Hunter; resting restores enthusiasm.</div></div>' +
      '<div class="kv"><div class="k">Gear</div><div class="v">Palico weapons and armour are crafted from small-monster materials at the ranch’s equipment screen — they add attack and defence the same way hunter gear does. Use the <span class="inline-link" data-goto="#/palico/builder">Palico Builder</span> to total a set.</div></div></div>';
    h += '<div class="card"><div class="card-title">' + icon('spark') + 'Team Recipes</div><ul class="row-list">' +
      '<li class="row">' + palicoIcon() + '<div class="r-main"><div class="r-name">The Bodyguard</div><div class="r-sub">Protection main + 2 Healing + 2 Fighting stringers — for learning G rank: the monster looks elsewhere while you learn its moves.</div></div></li>' +
      '<li class="row">' + palicoIcon() + '<div class="r-main"><div class="r-name">The Capture Crew</div><div class="r-sub">Support main + Stealing and Bombing stringers — sleep, trap, steal, done. The capture quest machine.</div></div></li>' +
      '<li class="row">' + palicoIcon() + '<div class="r-main"><div class="r-name">The Farmhand</div><div class="r-sub">Treasure main + Stealing stringers — every hunting run doubles as a material run.</div></div></li>' +
      '<li class="row">' + palicoIcon() + '<div class="r-main"><div class="r-name">The Pressure Team</div><div class="r-sub">Fighting main + 3 Fighting + 1 Launching — maximum stagger and free mounts for blade masters.</div></div></li>' +
      '</ul><div class="hint" style="margin-top:6px">Recipes are advice, not gospel — every forte works; match the team to the hunt.</div></div>';
    view.innerHTML = h;
    var list = view.querySelector('.row-list');
    if (list) list.onclick = function (e) {
      var t = e.target;
      while (t && t !== list && !(t.classList && t.classList.contains('pal-forte'))) t = t.parentNode;
      if (!t || !t.classList || !t.classList.contains('pal-forte')) return;
      var det = view.querySelector('[data-fd="' + t.getAttribute('data-f') + '"]');
      if (det) det.style.display = det.style.display === 'none' ? 'block' : 'none';
    };
  }
  view.innerHTML = h;
};

/* ============================================================ lists */

Views.palicoList = function (view, kind) {
  var K = PALICO_KINDS[kind];
  view.innerHTML = loading();
  DB.load(K.data).then(function (all) {
    var isW = kind === 'weapons';
    var groups = [];
    if (isW) {
      var sys = {}; all.forEach(function (w) { sys[w.sys || 'None'] = (sys[w.sys || 'None'] || 0) + 1; });
      groups.push({ key: 'sys', label: 'ATTACK SYSTEM', options: Object.keys(sys).sort().map(function (k) { return { v: k, label: k, n: sys[k] }; }) });
      var els = {}; all.forEach(function (w) { if (w.el) els[w.el] = (els[w.el] || 0) + 1; });
      groups.push({ key: 'el', label: 'ELEMENT', options: PALICO_ELEMS.filter(function (e) { return els[e]; }).map(function (e) { return { v: e, label: e, n: els[e] }; }) });
    }
    if (kind === 'heads') {
      var tg = {}; all.forEach(function (p) { if (p.target) tg[p.target] = (tg[p.target] || 0) + 1; });
      groups.push({ key: 'tg', label: 'TARGET', options: PALICO_TARGETS.filter(function (t) { return tg[t]; }).map(function (t) { return { v: t, label: t.replace(' Monsters', ''), n: tg[t] }; }) });
    }
    var rs = {}; all.forEach(function (p) { rs[p.rar] = (rs[p.rar] || 0) + 1; });
    groups.push({ key: 'rar', label: 'RARITY', options: Object.keys(rs).map(Number).sort(function (a, b) { return b - a; }).map(function (r) { return { v: String(r), label: 'R' + r, n: rs[r] }; }) });
    var sortOpt = isW ? [{ v: 'melee', label: 'Melee attack' }, { v: 'ranged', label: 'Ranged attack' }, { v: 'def', label: 'Defence bonus' }, { v: 'rar', label: 'Rarity' }] : [{ v: 'def', label: 'Defence' }, { v: 'hp', label: 'Health bonus' }, { v: 'rar', label: 'Rarity' }];
    var cfg = { id: 'pw' + kind, groups: groups, sort: sortOpt };
    view.innerHTML = '<div class="searchbar">' + icon('search') + '<input id="pal-search" placeholder="Search ' + K.title.toLowerCase() + '…"></div>' + Filters.bar(cfg) + '<ul class="row-list card" id="pal-list"></ul>';
    var F = Filters.bind(view, cfg, apply);
    var q = '';
    var input = view.querySelector('#pal-search');
    input.oninput = debounce(function () { q = this.value.toLowerCase(); apply(F.state); }, 120);
    function apply(st) {
      var list = all.filter(function (p) {
        if (q && p.name.toLowerCase().indexOf(q) < 0) return false;
        if (!F.match('sys', p.sys || 'None') || !F.match('el', p.el) || !F.match('tg', p.target) || !F.match('rar', String(p.rar))) return false;
        return true;
      });
      var s = st.sort;
      list.sort(function (a, b) {
        if (s === 'rar') return b.rar - a.rar || (b.def || 0) - (a.def || 0);
        if (s === 'hp') return (b.hp || 0) - (a.hp || 0);
        if (s === 'melee') return (b.melee || 0) - (a.melee || 0);
        if (s === 'ranged') return (b.ranged || 0) - (a.ranged || 0);
        return (b.def || 0) - (a.def || 0) || b.rar - a.rar;
      });
      var h = '';
      list.forEach(function (p) {
        var sub = [];
        if (p.nostats) sub.push('<span class="badge">stats not listed</span>');
        else if (isW) sub.push(p.sys + ' · Melee ' + p.melee + ' · Ranged ' + p.ranged + (p.aff ? ' · ' + (p.aff > 0 ? '+' : '') + p.aff + '%' : '') + (p.el ? ' · ' + p.el + ' ' + p.elv : ''));
        else { sub.push('Def ' + p.def + (p.hp ? ' · Health +' + p.hp : '')); }
        h += '<li class="row" data-goto="#/palico/' + K.route + '/' + p.id + '">' + palicoIcon() + '<div class="r-main"><div class="r-name">' + esc(p.name) + '</div><div class="r-sub">' + sub.join('') + '</div></div><div class="r-side">' + rarityPips(p.rar) + (isW && !p.nostats ? '<div class="hint" style="margin-top:3px">' + (p.def ? '+' + p.def : '—') + '</div>' : '') + '</div></li>';
      });
      view.querySelector('#pal-list').innerHTML = h || '<li class="row"><div class="r-main r-sub">Nothing matches.</div></li>';
      F.count(list.length, all.length);
    }
    apply(F.state);
  });
};

/* ============================================================ piece detail */

function palicoPartner(p, kind) {
  if (!p.jp) return null;
  var other = kind === 'heads' ? 'bodies' : 'heads';
  var list = DB._vals[PALICO_KINDS[other].data] || [];
  for (var i = 0; i < list.length; i++) if (list[i].jp && p.jp && list[i].jp.slice(0, 4) === p.jp.slice(0, 4) && list[i].id !== p.id) return list[i];
  return null;
}

Views.palicoPiece = function (view, kind, id) {
  var K = PALICO_KINDS[kind];
  view.innerHTML = loading();
  DB.ensure([K.data, kind === 'weapons' ? 'palico_heads' : 'palico_bodies']).then(function () {
    var p = DB.byId(K.data, id);
    if (!p) { view.innerHTML = '<div class="card hint">Not found.</div>'; return; }
    var h = '<div class="card"><div class="card-title">' + icon(K.icon) + esc(p.name) + '</div>';
    h += '<div style="display:-webkit-flex;display:flex;-webkit-align-items:center;align-items:center;gap:10px">' + palicoIcon() +
      '<div><div class="gold">' + rarityPips(p.rar) + '</div>' + (p.nostats ? '<span class="badge">stats not listed</span>' : '') + '</div></div>';
    h += '<div class="hint" style="margin:8px 0">' + esc(p.desc || '') + '</div>';
    if (p.nostats) {
      h += '<div class="hint">This downloadable-content piece is not in the Japanese database this app uses for Palico stats, so its numbers are not listed. It is still wearable in game.</div>';
    } else if (kind === 'weapons') {
      h += '<div class="statline">' + stat('Melee', p.melee) + stat('Ranged', p.ranged) + stat('Affinity', (p.aff > 0 ? '+' : '') + p.aff + '%') + stat('Defence', p.def ? '+' + p.def : '—') + '</div>';
      if (p.el) h += '<div class="kv"><div class="k">Element</div><div class="v">' + elemChip(p.el === 'Thunder' ? 'thu' : p.el === 'Dragon' ? 'dra' : p.el.toLowerCase(), p.elv) + '</div></div>';
      h += '<div class="kv"><div class="k">Attack system</div><div class="v">' + esc(p.sys) + ' — ' + (p.sys === 'Cut' ? 'severs tails' : 'stuns and exhausts') + '</div></div>';
    } else {
      h += '<div class="statline">' + stat('Defence', p.def) + stat('Health', p.hp ? '+' + p.hp : '—') + '</div>';
      h += '<div class="section-h">Resistances<span class="section-h-line"></span></div>' + palicoRes(p.res);
      if (kind === 'heads') h += '<div class="kv" style="margin-top:8px"><div class="k">Target</div><div class="v">' + palicoTarget(p.target) + (p.nohelm ? ' <span class="hint">(this head piece hides the helmet look)</span>' : '') + '</div></div>';
    }
    if (!p.nostats) {
      var o = palicoPartner(p, kind);
      if (o) h += '<div class="kv" style="margin-top:8px"><div class="k">Pairs with</div><div class="v"><span class="inline-link" data-goto="#/palico/' + PALICO_KINDS[kind === 'heads' ? 'bodies' : 'heads'].route + '/' + o.id + '">' + esc(o.name) + '</span>' + (o.def != null ? ' — set defence ' + (p.def + o.def) : '') + '</div></div>';
      h += '<div style="margin-top:10px"><span class="btn ghost" data-goto="#/palico/builder?add=' + K.route + ':' + p.id + '">USE IN PALICO BUILDER</span></div>';
    }
    h += '</div>';
    view.innerHTML = h;
  });
  function stat(l, v) { return '<div class="stat"><div class="s-v">' + esc(v) + '</div><div class="s-l">' + esc(l) + '</div></div>'; }
};

/* ============================================================ skills */

Views.palicoSkills = function (view) {
  view.innerHTML = loading();
  DB.load('palico_skills').then(function (all) {
    var order = ['Forte Skills', 'Meownster Hunter Skills', 'Passive Skills', 'Team & Weapon Skills', 'Trade-off Skills'];
    var by = {};
    all.forEach(function (s) { (by[s.cat] = by[s.cat] || []).push(s); });
    var h = '<div class="card"><div class="card-title">' + icon('spark') + 'Palico Skills</div><div class="hint">Every skill a Palico can learn, grouped by where it comes from. Forte skills are the moves that come with the ten fortes; Meownster Hunter skills are learned on ranch trips; passive skills raise stats; team and weapon skills change how the cat fights with you; trade-off skills raise one thing and lower another.</div></div>';
    order.forEach(function (cat) {
      var list = by[cat] || [];
      if (!list.length) return;
      h += '<div class="card"><div class="card-title">' + icon('star') + esc(cat) + ' <span class="hint">(' + list.length + ')</span></div><ul class="row-list">';
      list.forEach(function (s) { h += '<li class="row" style="-webkit-align-items:flex-start;align-items:flex-start">' + palicoIcon() + '<div class="r-main"><div class="r-name">' + esc(s.name) + '</div><div class="r-sub">' + esc(s.desc || '') + '</div></div></li>'; });
      h += '</ul></div>';
    });
    view.innerHTML = h;
  });
};

/* ============================================================ builder */

var PALICO_BUILD = store.get('palicoBuild', null) || { w: null, h: null, b: null };

function palicoBuildSave() { store.set('palicoBuild', PALICO_BUILD); }

function palicoBuildTotals() {
  var w = PALICO_BUILD.w != null ? DB.byId('palico_weapons', PALICO_BUILD.w) : null;
  var hd = PALICO_BUILD.h != null ? DB.byId('palico_heads', PALICO_BUILD.h) : null;
  var bd = PALICO_BUILD.b != null ? DB.byId('palico_bodies', PALICO_BUILD.b) : null;
  var t = { w: w, hd: hd, bd: bd, melee: 0, ranged: 0, aff: 0, def: 0, hp: 0, res: [0, 0, 0, 0, 0], el: '', elv: 0, target: '', nostats: 0 };
  if (w && !w.nostats) { t.melee = w.melee; t.ranged = w.ranged; t.aff = w.aff || 0; t.def += w.def || 0; t.el = w.el; t.elv = w.elv; }
  if (w && w.nostats) t.nostats++;
  [hd, bd].forEach(function (p) {
    if (!p) return;
    if (p.nostats) { t.nostats++; return; }
    t.def += p.def || 0; t.hp += p.hp || 0;
    if (p.res) p.res.forEach(function (v, i) { t.res[i] += v; });
    if (p.target) t.target = p.target;
  });
  return t;
}

function palicoBuildRow(label, piece, kind, route) {
  var inner = piece ? '<div class="r-name">' + esc(piece.name) + '</div><div class="r-sub">' + (piece.nostats ? 'stats not listed' : kind === 'w' ? 'Melee ' + piece.melee + ' · Ranged ' + piece.ranged + (piece.def ? ' · Def +' + piece.def : '') : 'Def ' + piece.def + (piece.hp ? ' · Health +' + piece.hp : '')) + '</div>' : '<div class="r-sub">Tap to pick</div>';
  return '<div class="asb-slot"><div class="asb-h"><span class="asb-l">' + label + '</span>' + (piece ? '<span class="inline-link" data-clear="' + kind + '" style="font-size:11px">remove</span>' : '') + '</div>' +
    '<div class="asb-pick" data-pick="' + kind + '">' + palicoIcon() + '<div class="r-main">' + inner + '</div><span class="r-arrow">▶</span></div></div>';
}

function palicoPicker(kind) {
  var K = kind === 'w' ? PALICO_KINDS.weapons : kind === 'h' ? PALICO_KINDS.heads : PALICO_KINDS.bodies;
  var title = 'Pick a Palico ' + (kind === 'w' ? 'weapon' : kind === 'h' ? 'head piece' : 'body piece');
  var rows = DB._vals[K.data] || [];
  MH.openModal(title, function (box, close) {
    box.innerHTML = '<div class="searchbar">' + icon('search') + '<input id="pal-pick-q" placeholder="Search…"></div><ul class="row-list" id="pal-pick-list" style="max-height:60vh;overflow:auto"></ul>';
    var list = box.querySelector('#pal-pick-list');
    function draw(q) {
      var scored = rows.filter(function (p) { return !q || p.name.toLowerCase().indexOf(q) >= 0; });
      scored.sort(function (a, b) { return (b.def || 0) - (a.def || 0) || (b.melee || 0) - (a.melee || 0); });
      var h = '';
      scored.forEach(function (p) {
        h += '<li class="row" data-id="' + p.id + '">' + palicoIcon() + '<div class="r-main"><div class="r-name">' + esc(p.name) + '</div><div class="r-sub">' + (p.nostats ? 'stats not listed' : kind === 'w' ? 'Melee ' + p.melee + ' · Ranged ' + p.ranged + (p.aff ? ' · ' + (p.aff > 0 ? '+' : '') + p.aff + '%' : '') + (p.el ? ' · ' + p.el + ' ' + p.elv : '') : 'Def ' + p.def + (p.hp ? ' · Health +' + p.hp : '') + (p.target ? ' · ' + p.target : '')) + ' · ' + rarityPips(p.rar) + '</div></div></li>';
      });
      list.innerHTML = h || '<li class="row"><div class="r-main r-sub">Nothing matches.</div></li>';
    }
    draw('');
    box.querySelector('#pal-pick-q').oninput = debounce(function () { draw(this.value.toLowerCase()); }, 120);
    list.onclick = function (e) {
      var t = e.target;
      while (t && t !== list && !(t.getAttribute && t.getAttribute('data-id'))) t = t.parentNode;
      if (!t || t === list) return;
      PALICO_BUILD[kind] = parseInt(t.getAttribute('data-id'), 10);
      palicoBuildSave();
      close();
      MH.go('#/palico/builder');
    };
  });
}

Views.palicoBuilder = function (view, params) {
  view.innerHTML = loading();
  /* ?add=weapon:ID from a piece page pre-selects that piece */
  var add = params && params.add ? String(params.add).split(':') : null;
  DB.ensure(['palico_weapons', 'palico_heads', 'palico_bodies']).then(function () {
    if (add && add.length === 2) {
      var kid = { weapon: 'w', head: 'h', body: 'b' }[add[0]];
      if (kid) { PALICO_BUILD[kid] = parseInt(add[1], 10); palicoBuildSave(); }
    }
    var t = palicoBuildTotals();
    var h = '<div class="card"><div class="card-title">' + icon('claw') + 'Palico Builder</div>' +
      '<div class="hint" style="margin-bottom:8px">Put a weapon, a head piece and a body piece on one Palico and read the totals. Defence adds the weapon’s bonus; health bonuses and resistances come from the armour; the target tendency comes from the head piece.</div>' +
      '<div class="chip-row" style="margin-bottom:10px">' +
      '<span class="chip small" data-auto="def">BEST DEFENCE</span><span class="chip small" data-auto="melee">BEST MELEE</span><span class="chip small" data-auto="ranged">BEST RANGED</span><span class="chip small" data-auto="clear">CLEAR</span></div>' +
      '<div class="asb-slots">' + palicoBuildRow('WEAPON', t.w, 'w') + palicoBuildRow('HEAD', t.hd, 'h') + palicoBuildRow('BODY', t.bd, 'b') + '</div>';
    if (t.nostats) h += '<div class="hint urgent" style="margin-top:8px">' + t.nostats + ' selected piece' + (t.nostats > 1 ? 's have' : ' has') + ' no listed stats — totals leave ' + (t.nostats > 1 ? 'them' : 'it') + ' out.</div>';
    h += '<div class="statline" style="margin-top:12px">' +
      '<div class="stat"><div class="s-v">' + t.melee + '</div><div class="s-l">Melee</div></div>' +
      '<div class="stat"><div class="s-v">' + t.ranged + '</div><div class="s-l">Ranged</div></div>' +
      '<div class="stat"><div class="s-v">' + (t.aff > 0 ? '+' : '') + t.aff + '%</div><div class="s-l">Affinity</div></div>' +
      '<div class="stat"><div class="s-v">' + t.def + '</div><div class="s-l">Defence</div></div>' +
      '<div class="stat"><div class="s-v">' + (t.hp ? '+' + t.hp : '—') + '</div><div class="s-l">Health</div></div></div>';
    if (t.el) h += '<div class="kv" style="margin-top:8px"><div class="k">Element</div><div class="v">' + elemChip(t.el === 'Thunder' ? 'thu' : t.el === 'Dragon' ? 'dra' : t.el.toLowerCase(), t.elv) + '</div></div>';
    h += '<div class="section-h" style="margin-top:10px">Resistances<span class="section-h-line"></span></div>' + palicoRes(t.res) +
      '<div class="kv" style="margin-top:8px"><div class="k">Target</div><div class="v">' + (t.target ? palicoTarget(t.target) : '<span class="hint">no head piece selected</span>') + '</div></div></div>';
    view.innerHTML = h;
    view.querySelectorAll('[data-pick]').forEach(function (b) { b.onclick = function () { palicoPicker(b.getAttribute('data-pick')); }; });
    view.querySelectorAll('[data-clear]').forEach(function (b) { b.onclick = function () { PALICO_BUILD[b.getAttribute('data-clear')] = null; palicoBuildSave(); Views.palicoBuilder(view); }; });
    view.querySelectorAll('[data-auto]').forEach(function (b) {
      b.onclick = function () {
        var m = b.getAttribute('data-auto');
        if (m === 'clear') { PALICO_BUILD = { w: null, h: null, b: null }; }
        else {
          var w = DB._vals.palico_weapons.filter(function (p) { return !p.nostats; });
          var hd = DB._vals.palico_heads.filter(function (p) { return !p.nostats; });
          var bd = DB._vals.palico_bodies.filter(function (p) { return !p.nostats; });
          var best = function (l, f) { return l.reduce(function (a, b) { return f(b) > f(a) ? b : a; }); };
          PALICO_BUILD.w = m === 'def' ? best(w, function (p) { return p.def || 0; }).id : best(w, function (p) { return p[m] || 0; }).id;
          PALICO_BUILD.h = best(hd, function (p) { return p.def || 0; }).id;
          PALICO_BUILD.b = best(bd, function (p) { return p.def || 0; }).id;
        }
        palicoBuildSave();
        Views.palicoBuilder(view);
      };
    });
  });
};
