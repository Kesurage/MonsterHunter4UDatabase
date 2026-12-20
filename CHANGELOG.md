# Changelog

## 3.0 Patch 1

- **Armor Builder** (renamed): the manual build tab is fixed — it was unreachable because the route passed the full hash instead of the manual marker. It now has the full in-game equipment info: a weapon picker (attack, element, affinity, slots), defense and max defense, all five elemental resistances, per-piece and weapon decoration slots, and the live skill tally.
- **Challenge Board v3**: full challenges now requisition armor — free choice, complete matching sets (the five pieces listed), low-rank-only gear, ragtag (every piece from a different family), uniform rarity, slotless, or no-talisman — always legal for the drawn weapon (gunner weapons get gunner-wearable sets). Difficulty weighs the armor requisition and the weapon matchup; low-rank gear against G-rank targets is deliberately brutal.
- Stability pass on click handlers.

## 2.0 Stable v2

- New **Save Monitor**: point the app at your save folder (the 4u-native port's folder, a Checkpoint/JKSM dump, or a Citra/Azahar user folder) and it decrypts hunter slots 1-3, tracking the hunter card, quest progress, the item box, hunting records, awards and the main Palico — live, updating within seconds of an in-game save. Read-only.
- **Armor Set Register redesigned**: a real set search — pick the skills and the solver finds the sets, decorating each piece and showing which jewel goes where. Relic-only (unobtainable) jewels are filtered out by default; the manual table remains.
- **Challenge Board v2**: rule pulls cool down between rolls (Time Attack never lands twice in a row), new rules (True Solo, No Flash), new presets (difficulty band, elder-only targets, Pure Hunt), and the contract now names the actual weapon — icon, attack, element, affinity.
- Experimental **PC build** (Windows/Linux, Electron) shipped alongside the Android APK.

## 2.0 Stable v1

The first stable build of the remade MH4U Database — everything from 2.0 Remade
plus the stability patch:

- New **Challenge Board** section: roll a G-Rank target from all 81 G-rank
  species (boards, carves, weaknesses) or deal a full random hunt contract —
  target, rank, weapon class, grounds and rules — with difficulty and contract
  fee computed from the monster's real stats. Presets pin rank, weapon class
  and rule intensity; AUTO rolls everything. The last contract stays on file
- The home banner is gone — the title bar and Settings already carry the name
- Sections now open where the game begins: the Monster Compendium follows the
  in-game list (small monsters and early species first, elders last), every
  forge tree starts at the starter lines (Iron, Bone) and climbs by rarity,
  and the Armory's book starts at Rarity 1 sets
- Bottom-bar highlight fixed for sub-views, and the back arrow shows on every
  stacked screen

## 2.0 Remade — final

The final edition of the remade MH4U Database.

- Original app logo restored (from the original source repo), recolored to the
  remade gold-and-crimson palette and lightly modernized
- Motion rebuilt for smoothness: every fill bar animates on the GPU (scaleX),
  panel entrances are short and unstaggered, big pages render instantly
- Responsive controls: taps land where buttons are, no double-tap zoom,
  instant forge-tree folds, toasts never block taps
- Hardware back button now goes back one view and exits from Home —
  it no longer replays every screen you visited
- Same fully offline database: 106 monsters, all weapon trees, armor, quests, items
