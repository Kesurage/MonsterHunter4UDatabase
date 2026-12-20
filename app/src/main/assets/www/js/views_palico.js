/* MH4U Database 3.0 — Palicoes: the complete ranch guide. Forte roles,
   the 1st Stringer system, enthusiasm, recruiting and team recipes.
   Forte descriptions follow the in-game Monster Hunter 4 Ultimate texts. */
'use strict';

/* forte reference used by the Save Monitor's ranch roster too */
var PALICO_FORTES = {
  'Leadership': {
    desc: 'Focuses on commanding the team: a Leadership main palico learns extra moves from 1st Stringers who share its forte, and it keeps the whole team fighting together.',
    role: 'Commander \u2014 the only forte that grows from team composition.',
    use: 'Best as the MAIN palico of a themed team: the more 1st Stringers match its forte, the more it can do.'
  },
  'Fighting': {
    desc: 'Attacks monsters aggressively and keeps the pressure on, staying in the fight even when the target turns on it.',
    role: 'Straight damage \u2014 the simplest, most reliable attacker.',
    use: 'Stack 2-3 Fighting stringers when you want the monster stunned and locked down while you sharpen or heal.'
  },
  'Protection': {
    desc: 'Draws the monster\u2019s attention with taunts so it takes the hits instead of the hunter, and uses defense-boosting moves.',
    role: 'Tank \u2014 pulls aggro away from you.',
    use: 'Lifesaver against relentless attackers like Deviljho or Rajang; pair with a Healing stringer to keep it standing.'
  },
  'Support': {
    desc: 'Uses traps, flash and sonic bombs to control the fight, and can paralyze or put monsters to sleep with its attacks.',
    role: 'Crowd control and status \u2014 traps and sleeps set up free damage windows.',
    use: 'One Support palico turns hard captures into easy ones: sleep + trap placement is the classic capture setup.'
  },
  'Healing': {
    desc: 'Heals the hunter with herb horns and restores the team\u2019s health when the fight goes badly.',
    role: 'Medic \u2014 free healing over the course of a hunt.',
    use: 'The default pick for newer hunters or long G-rank fights; combined with Protection it makes many hunts much safer.'
  },
  'Bombing': {
    desc: 'Throws bombs from range, attacking monsters from a distance with explosive damage that also breaks parts.',
    role: 'Ranged part-breaker \u2014 never has to stand next to the monster.',
    use: 'Great against tail cuts and mounts-free part breaks; bombs stagger well, making it a decent hybrid with Fighting.'
  },
  'Stealing': {
    desc: 'Uses boomerang attacks and steals materials directly from monsters, sometimes bringing back extra loot.',
    role: 'Loot \u2014 snatches materials mid-hunt.',
    use: 'Bring one on material farming runs; every stolen item is one less carve you depend on.'
  },
  'Treasure': {
    desc: 'Sniffs out shiny drops and hidden treasure during the hunt, finding extra pickups you would otherwise miss.',
    role: 'Scavenger \u2014 finds shinies and extra loot.',
    use: 'Low combat value, but on gathering and charm runs it pays for itself with extra pickups.'
  },
  'Launching': {
    desc: 'Launches the hunter into the air with its attacks, setting up free mounts on the monster.',
    role: 'Mount support \u2014 aerial assists on demand.',
    use: 'With an Insect Glaive or any mounting run, a Launcher turns a bad position into a free mount attempt.'
  },
  'Stamina': {
    desc: 'Cooks well-done steak and hands it out mid-hunt, keeping your stamina bar topped up.',
    role: 'Quartermaster \u2014 stamina upkeep.',
    use: 'Underrated for Dual Blades and Long Sword hunters; steady steak means you almost never sheathe to eat.'
  }
};

Views.palicoes = function (view) {
  var h = '';

  h += '<div class="card"><div class="card-title">' + icon('claw') + 'Palicoes</div>' +
    '<div class="hint" style="margin-bottom:8px">Your Palicoes fight beside you, run the ranch and go on Meownster Hunter trips. Every one is defined by its <span class="gold">forte</span> (its role), <span class="gold">enthusiasm</span> (how hard it tries) and the experience it earns on hunts.</div>' +
    '<div class="chip-row" id="pal-jump"></div></div>';

  /* the ten fortes */
  h += '<div class="card"><div class="card-title">' + icon('claw') + 'The Ten Fortes</div><ul class="row-list">';
  for (var fname in PALICO_FORTES) {
    var F = PALICO_FORTES[fname];
    h += '<li class="row pal-forte" data-f="' + esc(fname) + '" style="cursor:pointer;padding:10px 12px">' +
      slotImg('icons_monster/MH4U-Felyne_Icon.png', '', 'claw') +
      '<div class="r-main"><div class="r-name">' + esc(fname) + '</div>' +
      '<div class="r-sub">' + esc(F.role) + '</div></div><span class="r-arrow">\u25B6</span></li>' +
      '<li class="pal-forte-detail" data-fd="' + esc(fname) + '" style="display:none;padding:2px 12px 12px;border-bottom:1px solid var(--line)">' +
      '<div class="r-sub" style="margin-bottom:4px">' + esc(F.desc) + '</div>' +
      '<div class="r-sub gold">Use it: ' + esc(F.use) + '</div></li>';
  }
  h += '</ul><div class="hint" style="margin-top:6px">Tap a forte to expand its role and when to bring it.</div></div>';

  /* the 1st stringer system */
  h += '<div class="card"><div class="card-title">' + icon('star') + 'The 1st Stringer System</div>' +
    '<div class="kv"><div class="k">Slots</div><div class="v">Five 1st Stringers stand behind your main palico at the ranch. They don\u2019t join the hunt \u2014 they make the main palico better at it.</div></div>' +
    '<div class="kv"><div class="k">Matching</div><div class="v">A 1st Stringer whose forte matches the main palico\u2019s forte teaches it extra moves of that forte. A team built from one or two fortes turns a generic cat into a specialist.</div></div>' +
    '<div class="kv"><div class="k">Leadership</div><div class="v">A Leadership main palico is the team player\u2019s pick: it benefits most from a full bench of matching stringers and adapts its whole kit to the bench.</div></div>' +
    '<div class="kv"><div class="k">Enthusiasm</div><div class="v">1-5. Palicoes lose enthusiasm when deployed hunt after hunt and regain it while resting at the ranch. Below 5 they perform worse \u2014 rotate your team and let cats rest.</div></div>' +
    '<div class="kv"><div class="k">Level</div><div class="v">Palicoes earn experience on every quest (the main palico and deployed stringers alike) and grow stronger with it \u2014 up to level 30.</div></div></div>';

  /* the ranch */
  h += '<div class="card"><div class="card-title">' + icon('pin') + 'The Ranch & Recruiting</div>' +
    '<div class="kv"><div class="k">Recruiting</div><div class="v">New Palicoes join from <span class="gold">Palico Rally</span> (rally the wild Felynes you meet on single-player maps \u2014 bring a stamina-heavy weapon and grab them), StreetPass tags, and by sending your main palico out to rally for you.</div></div>' +
    '<div class="kv"><div class="k">Meownster Hunter</div><div class="v">Reserve palicoes (everyone past the main + five stringers) go on Meownster Hunter trips from the ranch board \u2014 free materials on a timer. Forte mix decides what they can beat, so keep a spread of fighting fortes among the reserves.</div></div>' +
    '<div class="kv"><div class="k">Training & rest</div><div class="v">Assign reserves to train or rest from the ranch menu. Training sharpens a cat for Meownster Hunter; resting restores enthusiasm.</div></div>' +
    '<div class="kv"><div class="k">Gear</div><div class="v">Palico weapons and armor are crafted from small-monster materials at the ranch\u2019s equipment screen \u2014 they add attack and defense the same way hunter gear does.</div></div></div>';

  /* team recipes */
  h += '<div class="card"><div class="card-title">' + icon('spark') + 'Team Recipes</div><ul class="row-list">' +
    '<li class="row"><div class="r-ic"><img loading="lazy" decoding="async" src="icons_monster/MH4U-Felyne_Icon.png"></div><div class="r-main"><div class="r-name">The Bodyguard</div><div class="r-sub">Protection main + 2 Healing + 2 Fighting stringers \u2014 for learning G rank: the monster looks elsewhere while you learn its moves.</div></div></li>' +
    '<li class="row"><div class="r-ic"><img loading="lazy" decoding="async" src="icons_monster/MH4U-Felyne_Icon.png"></div><div class="r-main"><div class="r-name">The Capture Crew</div><div class="r-sub">Support main + Stealing and Bombing stringers \u2014 sleep, trap, steal, done. The capture quest machine.</div></div></li>' +
    '<li class="row"><div class="r-ic"><img loading="lazy" decoding="async" src="icons_monster/MH4U-Felyne_Icon.png"></div><div class="r-main"><div class="r-name">The Farmhand</div><div class="r-sub">Treasure main + Stealing stringers \u2014 every hunting run doubles as a material run.</div></div></li>' +
    '<li class="row"><div class="r-ic"><img loading="lazy" decoding="async" src="icons_monster/MH4U-Felyne_Icon.png"></div><div class="r-main"><div class="r-name">The Pressure Team</div><div class="r-sub">Fighting main + 3 Fighting + 1 Launching \u2014 maximum stagger and free mounts for blade masters.</div></div></li>' +
    '</ul><div class="hint" style="margin-top:6px">Recipes are advice, not gospel \u2014 every forte works; match the team to the hunt.</div></div>';

  /* live roster shortcut */
  h += '<div class="card"><div class="card-title">' + icon('book') + 'Your Ranch</div>' +
    '<div class="hint">The Save Monitor reads your actual save and lists every palico you own \u2014 main, stringers and reserves \u2014 with fortes, enthusiasm, experience and current status. Open it from the Home menu: <span class="inline-link" data-goto="#/saves">Save Monitor</span>.</div></div>';

  view.innerHTML = h;

  var list = view.querySelector('.row-list');
  if (list) list.onclick = function (e) {
    var t = e.target;
    while (t && t !== list && !(t.classList && t.classList.contains('pal-forte'))) t = t.parentNode;
    if (!t || !t.classList || !t.classList.contains('pal-forte')) return;
    var det = view.querySelector('[data-fd="' + t.getAttribute('data-f') + '"]');
    if (det) det.style.display = det.style.display === 'none' ? 'block' : 'none';
  };
};
