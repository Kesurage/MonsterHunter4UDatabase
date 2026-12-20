# Changelog

## 3.0 Patch 2

- **Icons**: every section on Home now uses real in-game MH4U art — the Rathalos icon for the Monster Compendium and the app title, weapon and armor icons straight from the forge for Weapon Forge / Armory / Armor Builder, the game's own ticket, book, jewel, potion, map and charm icons for Quests, the Combining Book, Skills, Items, Locations and the Wyporium, and the Felyne icon for the kitchen. The Android launcher icon is now the Rathalos emblem on a gold-bordered plaque, and loading screens wear it too.
- **Save Monitor, rebuilt for accuracy**: item names are translated through the game's real item enum (the old box displayed wrong items — ids never matched), hunting records follow the 83-entry in-game monster book order, and equipped gear now reads the actual seven equipment structures — weapon, five armor pieces and the talisman with its real skills. New: the item pouch, weapon usage per class, Palico first stringers, guild quest levels, rank tier (LR/HR/G), playtime, zenny, caravan points and HR points, all from the documented offsets (svanheulen's MH4U user1 format + mh4edit).
- **Armor Builder — Build Review**: every manual build is now checked like a real loadout. Illegal builds are tagged BUILD NOT VIABLE with each issue listed: gunner armor on a blademaster weapon (and vice versa), mixed gender-locked pieces, jewels that don't fit their piece, impossible talismans (real charm tables trade points against slots). Warnings cover single-gender sets, negative skills that fire, thin defense for the weapon's rank and unfinished builds.
- **Armor Builder — decorations by piece**: jewels are grouped under the piece they're set in — piece name, icon and slot dots first, then that piece's jewels and empty slots; the weapon and the talisman get their own groups, and talisman slots can now hold jewels too.
- Version text updated to 3.0 throughout; stability pass on the Save Monitor rendering.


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
