<p align="center"><img src="docs/icon.png" width="120" alt="MH4U Database"></p>

# MH4U Database 2.0 (Stable v2)

A fully offline companion app for **Monster Hunter 4 Ultimate** — a community remake
of the original Android app by [kamegami13](https://github.com/kamegami13/MonsterHunter4UDatabase),
with the original app logo (recolored) and the look of the game's own 3DS menus.

## Download

Latest APK on the [Releases](https://github.com/Kesurage/MonsterHunter4UDatabase/releases) page.
No permissions, no ads, no network — the database ships inside the app.

- Android 5.0+ (phones and tablets), one universal APK, ~20 MB install

## What's inside

- **Challenge Board** — roll a G-Rank target or a full random hunt contract (target,
  rank, weapon class, grounds, rules) with difficulty worked out from real stats;
  pin presets or let the board deal everything
- **Monsters** — all 106 monsters in compendium order, with their in-game Hunter's
  Notes lore, a family tree on every page, hitzones, weaknesses, statuses, habitats
  and drops
- **Weapons** — every class with its full forge tree starting from the starter
  lines (Iron, Bone); the Insect Glaive page carries the hunter's guide and
  kinsect feed simulator
- **Armor** — all pieces by slot, plus the Set Register for planning mixed sets
- **Quests, items, combining** — every quest, trade sources for every material, all recipes
- **Save Monitor** — point the app at your real save folder (4u-native port, Checkpoint/JKSM, Citra/Azahar) and track your hunter, quest progress, item box and hunting records, live and read-only
- **Extras** — skills, kitchen combos, palico horns, Wyporium, Veggie Elder trades, favorites

## Credits & license

- Original app by **kamegami13 (DavianCorp)** — MIT license, see [LICENSE.txt](LICENSE.txt)
- Game data compiled by the community, originally sourced from
  [Kiranico](https://kiranico.com)
- Monster Hunter is a trademark of Capcom. This is a fan-made, non-commercial
  reference tool.

## Building

```
./gradlew assembleRelease
```

Signing: copy `keystore.properties.example` to `keystore.properties` and point it at
your keystore, or build a debug APK with `assembleDebug`.
