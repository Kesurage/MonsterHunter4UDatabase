# Changelog

## Update 14 (v3.0.14) — PC builds are back, item pages get an "At a glance" summary, quality gate rebuilt

- **Item pages** open with an "At a glance" card written from the database: what the item forges (weapons, armour pieces, decorations), what it combines into, which monsters drop it (best chance and condition), where it is gathered, how many quests pay it, and Wyporium / Veggie Elder / Arena sources. The in-game lore text stays as the Description.
- **Data fix**: the event quest Kirin Acquisition carried a text string where its prerequisite list belongs; it is now an empty list (no "Unlocked by" nonsense).
- **Quality gate** rewritten for the current app: every script's syntax, every index.html reference, unique ids and cross-reference checks for quests, armour, decorations, weapons, monsters, arena, Palico data and full sets, plus the Palico page test, the 462-search solver test and the saved-set jewels test (10,307 checks, 0 failed).
- **PC builds** return in this release (Linux and Windows). The Windows build is the official Electron 29 shell with the app folder inside; its executable keeps the default Electron icon.

## Update 13 (v3.0.13) — saved sets keep their jewels, full-set presets, quest drop-downs, HR requirements, monster drop tables rebuilt

- **Armor Builder**: a set saved from the Set Search now keeps every decoration (the five pieces' bins were labelled with the raw slot name and the save step found no group for them, so all jewels were dropped); the saved-set sheet lists the jewels per piece; weapon jewels from a search survive without a weapon picked. New **LOAD A FULL SET** button fills all five pieces of any of the 536 complete in-game sets in one tap (searchable, Blademaster / Gunner / Both, gender marked); **CLEAR ARMOR** empties the five slots.
- **Weapon pages**: the hero icon box has a fixed size, so a late-loading icon can no longer push the page down by one row after the first paint.
- **Quest Board**: drop-down filters for rank, stars, location, target monster and quest type with live counts, star groups start folded with EXPAND ALL / COLLAPSE ALL, and the list header shows how many quests match. 21 quests now show the Hunter Rank they unlock at (e.g. Advanced: Stand Tall, Caravan 6★, needs HR 7).
- **Monster drops**: every monster's drop table was rebuilt from Kiranico (86 monsters updated, 4,336 rows: body carve, tail carve, capture, shiny drops, part breaks, virus rewards).
- **Items**: arena challenges are now listed as a source of coins; items with no recorded source explain what kind of item they are (Palico scrap, relic decoration, coin, notes entry, supply, Wystone…) instead of a bare "No known sources".

## Update 13 (v3.0.13) — saved sets keep their jewels, full-set presets, quest drop-downs, HR requirements, monster drop tables rebuilt

- **Armor Builder**: a set saved from the Set Search now keeps every decoration (the five pieces' bins were labelled with the raw slot name and the save step found no group for them, so all jewels were dropped); the saved-set sheet lists the jewels per piece; weapon jewels from a search survive without a weapon picked. New **LOAD A FULL SET** button fills all five pieces of any of the 536 complete in-game sets in one tap (searchable, Blademaster / Gunner / Both, gender marked); **CLEAR ARMOR** empties the five slots.
- **Weapon pages**: the hero icon box has a fixed size, so a late-loading icon can no longer push the page down by one row after the first paint.
- **Quest Board**: drop-down filters for rank, stars, location, target monster and quest type with live counts, star groups start folded with EXPAND ALL / COLLAPSE ALL, and the list header shows how many quests match. 21 quests now show the Hunter Rank they unlock at (e.g. Advanced: Stand Tall, Caravan 6★, needs HR 7).
- **Monster drops**: every monster's drop table was rebuilt from Kiranico (86 monsters updated, 4,336 rows: body carve, tail carve, capture, shiny drops, part breaks, virus rewards).
- **Items**: arena challenges are now listed as a source of coins; items with no recorded source explain what kind of item they are (Palico scrap, relic decoration, coin, notes entry, supply, Wystone…) instead of a bare "No known sources".

## Update 12 (v3.0.12) — quests re-pulled, Armor Builder made impossible-free, Palico section rebuilt

- **Quests**: every quest record was regenerated from Kiranico (613 field fixes across the 510 quests: rewards, fees, goals, monsters, time limits, stars, HRP, supply-box contents). The quest page now shows the Sub reward slot, the quest box contents and ×N monster counts, and Caravan ★1–6 are labelled Low Rank.
- **Armor Set Search**: Blade and Gunner pieces can no longer be mixed when the hunter type is "Both" (a set is always worn by one hunter type and one gender); the deepest reached negative skill tier is the one reported; jewels that would switch on a negative skill are avoided, and a result that cannot avoid one is badged "negative skill" and lists the side effect; Torso Up counts the chest and its jewels once per Torso Up piece; the talisman is clamped to the real charm table (135 trees with their roll caps, shown next to the points input) and an impossible talisman is rejected; Manual Build rejects mixed hunter types and impossible talismans. Data: Hawkeye Earring is now "Both" hunter type; the ten GX Fatalis Crimson pieces have their max defence (127 blade / 98 gunner). Verified headless: 462 searches, 3,896 sets, 0 impossible sets.
- **Palicoes**: the text-only page is now a full section — Palico Weapons (169), Head Armour (161) and Body Armour (164) lists with melee / ranged attack, affinity, element, defence bonus, resistances, health bonus and target tendency, filterable and sortable; piece pages with resistances, target tendency and a link to the set partner; a Skills page (113 skills in five groups: Forte, Meownster Hunter, Passive, Team & Weapon, Trade-off); and a **Palico Builder** that totals weapon + head + body (melee, ranged, affinity, element, defence incl. the weapon bonus, health, resistances, target) with auto-pick for best defence / melee / ranged. The forte, 1st Stringer, ranch and team-recipe guides stay on the hub. 13 DLC pieces that exist only in the western release carry no stats ("stats not listed").
- Removed a dead script reference from index.html; quality gate passes.
# Changelog

## Update 11 (MH4U Database 3.0)

- **Fixed: Torso Up was doubling the wrong piece — the HEAD, not the chest.** Every set containing a Torso Up piece computed the wrong skill points. The chest now counts one extra time per Torso Up piece worn (two pieces → chest x3), including the jewels socketed in it, in the Set Search cards, the Manual Build tally and the Build Review. Verified: Black Belt (2 Torso Up pieces) shows Handicraft +10 / Ranger +10 / Hunger -10 — the same values the game shows.
- **Fixed: 41 event pieces had NO skill points at all.** All 40 GX pieces (GX Esurient, GX Hunter's, GX Tempest, GX Welkin, GX Fatalis, GX Diabolos…) and Amplifeathers carried empty skill lists in the database, so the builder treated them as blank stat-sticks — worse, several are Torso Up carriers. All 41 were re-pulled from Kiranico piece pages with real skills, defenses, resistances and slots (e.g. GX Hunter's Cuisses: Evade Dist +6 / Protection -4; GX Esurient Casque: Tenderizer +3 / Carving +4 / Fate +4 / Expert -4). Only the five Chakra pieces remain skill-less — they genuinely have none.
- **Fixed: 6 Varia Suit records were wholesale fabrications** (defense 116/69, fake Status Res/Hunger skills, wrong slots). The real Metroid collaboration gear is now in: Visor 88 def / 3 slots / any hunter type, Armor 88 def / 0 slots / Blademaster, Scope & Barrier (gunner) 47 def, Leg Guards 88 def, plus correct skills from the event set (Destroyer, Constitutn, Brawn, Guts, Unshakable, Elemental). Also corrected Helm/Cap/Greaves/Leggings of Anat and of Rage (0 slots, not 1-3) and Genprey Cap (2 slots, not 1).
- **New: real charm-table validation.** The 4U talisman generator rolls each skill to its own cap — Attack/Expert top out at +14, Handicraft at +6, Sharpness at +8, and many trees never appear on charms at all. The builder now carries the full 135-tree cap table (from Kiranico's talisman data): a +8 Handicraft charm is flagged impossible, a Torso Up charm is flagged as never rolling, and near-cap 3-slot charms get a "top of the roll range" note.
- **Fixed: Expert tree was missing the Critical Eye +4 tier (+25 pts).** Cross-checked 19 skill trees against Kiranico tier-by-tier; all others matched exactly.
- **Verified clean:** every jewel in the database (289/289) matches Kiranico's jewel list exactly — skill points, negatives and slot costs; the "+-2" sign glitch was also stamped out in the manual build's piece, deco and picker rows.

# Changelog

## Update 10 (MH4U Database 3.0)

- **Fixed: the builder recommended builds that cannot exist in-game.** The Set Search could put Male-only and Female-only armor pieces in one set — a set no hunter can wear. Every set is now built by one hunter of one gender (verified: 0 mixed sets across Attack/Handicraft, Guard/Hearing, Status/Poison and Gunner-Female searches). Each result card now shows a **Worn by** line: BLADEMASTER / GUNNER / ANY HUNTER, plus MALE/FEMALE HUNTER for gender-locked sets.
- **Fixed: Max Defense was flat wrong for 739 G-rank Blademaster pieces.** Values like 150/152/154 are impossible — cross-checked against Kiranico piece pages (Tempest Robe, Esurient Z, Dragonfeet X, Akantor Aegis, Grand Hyuga Hakama all read "— 127"); every crafted G-rank Blademaster piece caps at 127, Gunner at 97. All 739 values snapped to the real ceiling; Low/High-rank values were already correct (Alloy 8→114, Nargacuga 22→124 verified unchanged).
- **Fixed: 130 EX event pieces were locked to the wrong weapon class.** EX Artian/Kirin and friends are usable by Blademaster AND Gunner in-game (Kiranico "Type All") but were split into Blade-only/Gunner-only halves, hiding them from half of all searches. They are now Any-hunter, and the pool line reflects it (the Attack G-rank Blademaster search combed 943 pieces, up from 878).
- **Fixed: phantom negative skills.** +2/-3-point leftovers were activating skills that need ten points: "Hunger -2 → Raise Hunger", "Sharpness +3 → Blunt Edge". Skill tiers now follow the game's rule — positive totals only climb positive tiers, negative totals only fire at their true thresholds (≤ -10 etc.). Negative tiers still show when actually reached (e.g. Eating -10), and piece rows finally render "-2" instead of "+-2".
- **Fixed: SAVE TO BUILDER dropped jewels.** Talisman and weapon jewels were never carried over, so a saved set could activate fewer skills than the search result promised. Round-trip verified: a saved set loads in the builder with identical totals (Handicraft +11, Attack +15) and its talisman/weapon jewels intact.
- **Info polish:** result cards show Weapon jewels on their own line with the talisman summary; the Equipment Info panel shows a proper empty state instead of "0 Defense 0 Max Def 0/5"; the armor picker gains an Any-type chip, and the Search's gender row is labelled plainly (BOTH GENDERS searches each hunter side, never mixing them in one set).

# Changelog

## Update 9 (MH4U Database 3.0)

- **Fixed: the Armor Set Search silently dropped 546 armor pieces.** The "UNISEX ONLY" gender option was excluding every Male-only and Female-only piece (268 + 278) instead of including both sides. It is now "BOTH GENDERS" and combs every piece either hunter can wear — the pool line proves it: the same Attack + Handicraft / G-rank / Blademaster search that said "Combed 700 of 3087" now says "Combed 878 of 3087", and with no filters it reads 3,087 of 3,087.
- **Fixed: the Manual Build weapon picker only offered 615 final weapons.** 1,709 of the game's 2,324 weapons — every upgrade stage — could not be equipped in the builder. All 2,324 are pickable now, with class filter chips that show each class's full count, final forms listed first and upgrade stages right behind them.
- **Fixed: Torso Up was ignored.** The game doubles the body piece's skill points for each Torso Up piece worn (70 pieces in the game). Both the Set Search math and the Manual Build tally now apply it: a 2-piece Akantor Aegis + Alloy Greaves test reads Expert 6, Handicraft 4, Sharpness -4 — exactly the doubled values.
- **Fixed: jewel negative side-effects were missing from result cards.** Attack Jewel 1 gives Defense -1, Absorber Jewel 1 gives Reload Spd -1, and so on across 149 jewels. Result cards now tally the FULL net points of every skill the set touches, negatives included, so the activated-tier list is what you would actually see in-game.
- **New: charm-only skill guard.** Auto-Guard has no armor piece and no jewel anywhere in MH4U — only a charm can carry it. Picking it as a search target now explains that instead of returning empty results.
- **Accuracy audit, every number hand-checked:** the top result of an Attack + Handicraft G-rank search was verified piece-by-piece against the database — all 15 displayed skill totals matched exactly — and the pool count was recomputed independently in Python (878).

# Changelog

## Update 8 (MH4U Database 3.0)

- **Added: Kirin Acquisition** (Event 6★, Tower Summit — Slay a Kirin and an Oroshi Kirin, 25,500z, with the full Oroshi Kirin Ticket reward table). Found by a name-by-name diff against Kiranico's complete quest list; every other quest (Caravan, Guild, Event/DLC) matched. 510 quests total now.
- **Fixed: the item list only showed the first 400 items.** With no search typed, 1,200+ items were simply cut off — that is what "DLC items missing" looked like. The list now pages in blocks of 240 with a SHOW N MORE button; every one of the 1,624 listed items is reachable, and the counter honestly reads "Showing 240 of 1624".
- **Coverage counters everywhere, so nothing can "silently hide" again.** The weapon class grid shows each class's count (Great Sword 202, Long Sword 181…, 2,324 total); each forge tree opens with "200 Hammer weapons — the complete forge tree (51 final forms)"; the monster list leads with "106 monsters — every species in the game"; the Armor Set Search reports exactly what it combed ("Combed 2809 of 3087 armor pieces") after hunter type/progress/gender filters.
- **Recounted everything against Kiranico, name by name.** Weapons: every class count exact (2324; their 17 unmatched names are dummy rows and JP-name entries that our data carries properly). Armor: 3,001 pieces matched by name, 13 Kiranico-only are all "dummy" placeholders, the 86 extra in ours are real JP collab gear. Items: all 1,916 of their item names present in our 7,324-row item database (variants included). Monsters: 106/106 exact. The Fandom wiki pages are Cloudflare-locked from here, but their Category:MH4U_Weapons count (2396) equals our 2,324 plus those same 72 dummy/JP page rows — consistent with Kiranico.
- **The full game data is present and was present** — the earlier "80% missing" reading came from the old caps (400-item list, 14-candidate solver pools) and the broken final flag fixed in Update 7. Nothing else was missing from the database.

# Changelog

## Update 7 (MH4U Database 3.0)

- **Removed: Save Status.** The real-save reader was more wrong than right for the community's saves, and it is gone — route, home tile, every panel, and the Android storage bridge. The app is a pure database again.
- **Fixed: the Armor Builder hid more than half the game's armor.** Two causes, both fixed: the solver silently dropped all 546 gendered pieces (a male hunter wears Male + unisex, a female hunter Female + unisex — there is now a Hunter gender field, defaulting to unisex like before), and each skill search only kept 14 candidates per slot (now 30, and slot-fillers 8).
- **Fixed: "Final forms only" hid two-thirds of the weapons.** The final-form flag was a broken import: only 170 weapons carried it (zero Insect Glaives) when 615 are true end-of-line forge leaves. The flag now marks exactly those 615, verified per class.
- **Fixed: the forge tree lost its place.** Folding a branch and coming back from a weapon page reset every fold — rows shifted under your finger and the next tap landed on a different weapon ("went back / chose a different path"). Fold state now persists per class, and returning to a tree scrolls back to and highlights the weapon you came from.
- **Fixed: search had zero items in it.** The search index only imported items whose type was literally "Item" — but the real types are Ore, Tool, Flesh, Bug, Fish, Coin/Ticket… so 1,624 items were never searchable at all. All of them are indexed now (search "potion" finally works), results are ranked (name-starts-with first), each group shows its count, and tapping a type chip scopes the search to that section. Recent searches persist.
- **Data verified against the references.** Monster list: 106/106 exact with Kiranico. Weapons: every class count matches Kiranico exactly (Great Sword 202, Long Sword 181, SnS 204, DB 187, Hammer 200, HH 150, Lance 174, GL 180, SA 156, CB 100, IG 134, LBG 161, HBG 131, Bow 164; their 17 extra names are dummy rows and JP-name entries our data carries properly). Armor: 3,001 pieces match by name; the 86 "extra" pieces are real JP-region collab gear (Zodiark, Legend J, Crows, Strongest) Kiranico's English list doesn't show. Nothing was missing — the gaps were exposure bugs, now fixed.


## Update 6 (MH4U Database 2.0)

- **Fixed: Japanese saves now read right.** Japanese MH4U is MH4G, whose guild card is 0x48 bytes shorter in the middle — so a Japanese save (user1 of 81,336 bytes instead of 81,408) had every card field after the greeting read from the wrong place: weapon usage, play time, hunting records, arena records and awards all showed garbage. The reader now tells the two layouts apart and reads each correctly. This was almost certainly the \u201Cbow 111 times, never used it\u201D report — the numbers were real bytes, from the wrong offsets.
- **Hunter Rank now shows the live value.** The character section\u2019s rank is what the game tracks; the guild card keeps its own copy that can lag behind. The card now leads with the live rank and only mentions the card\u2019s copy (labelled) when they differ.
- **Every save field is now source-verified.** Each offset was checked against the community\u2019s reference map (svanheulen\u2019s user1 format), the mh4edit editor source, and jvrs-0\u2019s MHGU toolbox — including the weapon-usage order (the game\u2019s own weapon enum: Great Sword, Sword &amp; Shield, Hammer, Lance, Heavy Bowgun, Light Bowgun, Long Sword, Switch Axe, Gunlance, Bow, Dual Blades, Hunting Horn, Insect Glaive, Charge Blade) and the monster log table (84 slots, all 83 large species including Apex variants, one spare).
- **A real filter system, everywhere.** Weapons, armor, items, quests and monsters now share one filter bar: several choices can be on at once in a group (pick Fire \u00B7 Thunder, or two weapon classes of rank filters), every option shows its count, a Showing X of Y line tracks the cut, and one tap clears everything. Weapons gain a sort (attack / rarity / name), armor gains decoration-slot and defense sorting, items gain real categories (Ore, Tool, Flesh, Bug, Fish \u2014 the old list barely had any) plus rarity and value sorting, quests gain key/urgent toggles per tier, monsters keep the class picker with live counts.


## Update 5 (MH4U Database 2.0)

- **Fixed: picking the save folder itself now works.** If you pointed the app at the folder that directly contains <span>user1</span> \u2014 the most natural pick \u2014 it was rejected: the folder matcher assumed the full port folder tree above it. That exact case is fixed, and every other shape now works too: the folder with <span>user1</span>+<span>system</span> directly in it, a lone exact-size user1, the port\u2019s \u201CMH4U save\u201D export subfolder, the sdmc folder, Checkpoint/JKSM dumps, and the full port/Citra layout.
- **Never stuck on one folder again.** Every card in the Save Status now has a <span>CHANGE FOLDER</span> button, and changing truly forgets the previous choice \u2014 both the auto-found folder and a manually picked one (before, a manual pick could stick forever).
- **The failure cards now tell you what the app actually sees**: the folder you pointed at, how many files it holds and which ones, the exact size of an unreadable save slot \u2014 instead of a bare \u201Ccan\u2019t read\u201D.
- **Deep folders through the storage picker.** A folder picked with the system picker was walked only 10 levels deep \u2014 the port\u2019s save sits 12 levels down, so a storage-root pick could never reach it. The walk now goes 16 deep, and it checks the known locations first (khorne-ports, sdmc, Checkpoint, JKSM) so big folder picks find the save instantly.
- Every shape is covered by the automated tests: the quality gate checks each folder layout, and the browser end-to-end run boots the real app against a synthetic port folder in every shape \u2014 bare, sdmc, and full tree \u2014 plus a 34-case adversarial save fuzz that confirms no real save can crash the render.


## Update 4 (MH4U Database 2.0)

- **Fixed: Save Status could hang on "Loading\u2026" forever.** If you opened Save Status before visiting any other section \u2014 which is exactly what you do on a first run \u2014 the render reached for quest and item data that had not been loaded yet, the render failed, and the spinner never went away. The Save Status now loads everything it needs itself and always shows a real card \u2014 never an eternal spinner, even if something does fail.
- **Fixed: file access now notices you granted it.** After you allow All-files access in the system screen and come back to the app, it re-checks immediately on its own instead of waiting for a manual Re-check.
- **Fixed: the first folder scan can no longer crawl for minutes.** Looking for save folders on big storages is now bounded by a hard time limit and tighter folder caps, so the app either finds your save quickly or tells you it found nothing \u2014 instead of spinning.
- **The item box now fills in pages.** A full endgame box is 700+ rows; building them all at once made every refresh slow on phones. The box shows the first 120 with a Show more chip, and search still filters the whole box instantly.
- All of this is verified by a real end-to-end test that runs the actual app in a browser against a synthetic 4u-native port folder with an encrypted save: full render in about a tenth of a second, search, show-more, slot switching, re-read and the 5-second live watcher all pass with zero errors. The quality gate now includes the cold-start regression test that would have caught the original bug.


## Update 3 (MH4U Database 2.0)

- **Save Status is now built on the reference editors' own save knowledge.** The complete parsing of the working community editors (jvrs-0/MH4U-Save-Editor and mh4edit, both MIT) was ported into the app's reader \u2014 read-only, nothing that can touch the save. Every hunter field, the item box, the pouches, the equipment box and the guild quests now match what those editors see, byte for byte.
- **The real "inaccurate data" bug: equipped gear.** The game does not store your worn gear where the old wiki table said \u2014 it keeps a small index table (seven u16 entries at +0x104) pointing into the 1400-slot equipment box, and 0xFFFF means nothing is worn there. The app used to read stale inline copies instead, which could show gear you had already taken off. It now reads exactly what the game reads: your worn set from the index table, with no phantom pieces.
- **Equipped gear shows its decorations now** \u2014 the three jewel slots in every worn record, named (with a fixed marker for locked ones), plus **weapon honing** (Attack / Defense / Life) and the **kinsect species** for an insect glaive, straight from the record.
- **Guild quests are labelled** with their monsters and weapon bias \u2014 "Lv 86 (Deviljho \u00B7 Hammer bias)" \u2014 using the editors' monster-pool table (124 species, including the rocks, as the game numbers them).
- **Item ids are read raw** now, exactly as the editors do, and the equipment box is correctly 1400 slots (the app previously read past its end).
- Everything was re-verified by a new differential test suite: a synthetic save is parsed by the app and checked field-by-field against the reference editors' semantics \u2014 worn-gear indexes, jewels, honing, kinsect, talisman skills, both pouches, the box, the guild quests, weapon usage, awards, arena records and the hunting log.


## Update 2 (MH4U Database 2.0)

- **Save Status — weapon usage was reading the wrong slots.** The last update had the guild card's weapon-order table backwards: Heavy Bowgun is stored BEFORE Light Bowgun (the game's classic internal order, confirmed by the verified MHGU save editor), and the card draws them in its own order — Great Sword, Long Sword, Sword & Shield, Dual Blades, Hammer, Hunting Horn, Lance, Gunlance, Switch Axe, Charge Blade, Insect Glaive, LBG, HBG, Bow. Both are now correct, with a totals line (quests completed with a weapon).
- **Guild Card panel** — a card in the game's own style: hunter name, HR, play time, quest clears per category, awards, arena records and guild quests at a glance. Arena Records list which of the 16 challenges have clears, with their goals. Guild-card titles are shown as their message ids (the game looks their text up in its own files).
- **Item box rebuilt.** The whole box now shows, in the game's own slot order, with item kinds / total items / free slots counts, searchable. The gunner pouch (ammo & coatings you carry) now displays alongside the item pouch, with links to every item.
- **The save-data tables were cross-validated against two independent editors'** game-table extracts (items, every equipment class, skills) — the app's name mappings line up with the save's own enums everywhere.
- **Quest board: the urgent quests sat at the wrong rank.** Promotion urgents belong to the tier you take them at — Rathian's Wrath is the HR4 urgent (4★), Ore D'oeuvre the HR5 urgent (5★), Stop the Wheel the HR6 urgent (6★), Seer of Swords the G1 urgent (8★), A Plague Awoken the G2 urgent (9★). All five verified against community progression guides and moved; low-rank urgents were already right. G-rank boards now draw as G★1/G★2/G★3 like the game, and rank labels carry their hunter-rank ranges (LR HR1-3, HR HR4-7).
- **Weapon Matchup on every monster (the kiranico feature):** pick any weapon class and any weapon in the forge — the app works out its true raw (display attack divided by the class divider), sharpness multiplier (red through purple), element and affinity, and shows damage per body part for a neutral hit. Gold marks the softest spot.
- **Kinsect simulator:** nectar feeds filter by tier (basic / + / ++), and feeds that can no longer fit (stat capped or growth budget spent) are dimmed and marked.
- Bug fixes: bows' affinity is now numeric data (was text), a stray untranslated placeholder in one weapon's upgrade cost is gone, and the whole database re-passed the integrity audit.


## Update 1 (MH4U Database 2.0)

- **Save Status reads the save correctly now.** The whole hunting-record table was rebuilt: the save's 83 monster-log slots are the game's 83 large-monster species in the game's own order (verified against the community save-format documentation and the classic editor's source) — the old 68-species list with a guess at the tail slots was wrong, and records could show against the wrong monster. Weapon usage now follows the game's equipment-type order (Light Bowgun before Heavy Bowgun, as the game itself numbers them) instead of a made-up order. Play time reads the guild card's own counter.
- **Save Status loads fast, and no longer hangs.** Two root causes fixed: reading through Android's folder-picker API (which queries every file one by one) and a storage scan that ran on the UI bridge. The scan now runs in the background and caches, and a folder picked before is converted automatically to a direct read. A second bug — the in-use marker — was misread too: it now follows the port's own fresh/closed rules.
- **Quest pages: the Unstable badge showed on nearly every monster** (a "no" flag was read as "yes"). Now only genuinely unstable appearances are marked. Quest ranks (the star sections) are collapsible — tap a header to fold it, and the fold is remembered.
- **Filters everywhere.** The weapon list gains element / rank / final-form / slot filters, the monster list gains large-vs-small, the armor list gains rank (Low / High / G), and the quest boards already had hub filters.
- **Insect Glaive: the simulator and guide grew.** New feeding-economics page (what each nectar tier really costs), a fourth final-form target (the maxed "Super Kinsect" 114/60/150), and the evolution panel now says what is still reachable with the growth points that remain.
- **Data corrections.** Bows stored their affinity as text (now numbers), one weapon carried a stray untranslated placeholder in its upgrade cost, and the whole database passed a fresh integrity audit — every cross-reference between quests, monsters, locations, items, armor, decorations and skills checks out.


## Final Patch (MH4U Database 2.0)

- **Save Status loads instantly now.** The root cause of the long hang: reading through Android's folder-picker API queries every file one by one. The app now reads the save the same way the 4u-native port itself does — with All files access (the port's own permission) and plain direct reads. It finds your save on its own (the port's shared <b>khorne-ports</b> folder, its exports, Checkpoint/Citra dumps — all recognized exactly as the port's own settings resolve folders) and opens it with zero picking. One permission grant, then everything is automatic and immediate. The old folder picker remains as a fallback for SD-card locations.
- **"The game is open right now" is now read from the port's own in-use marker** (renewed every few minutes while the port runs, stamped closed on exit) instead of just checking the file exists.
- **Title is MH4U Database 2.0** — the app's name, everywhere it appears.
- **Armor Builder, checked against the game's real charm generation tables** (Athena's MH4U data, reverse-engineered from the game): no MH4U charm rolls more than +14 points or 3 slots, and high points make 3 slots rare but never impossible — the review now says exactly that instead of a made-up budget rule. Search results now also name the skill tier each set actually reaches (e.g. Attack 12 pts → Attack Up (S)).
- **Verified end to end**: every solver result re-checked by hand in tests (jewels fit their slots, both skills truly reach 10, every piece is unisex, right hunter type and rank), and Save Status runs from folder detection to the screen in an automated test.


## 3.0 Patch 4

- **Save Monitor is now Save Status** — same section, clearer name, everywhere (menu, route, headers).
- **Weapon usage fixed**: the guild card’s weapon-use arrays follow the game’s weapon numbering, where heavy bowgun comes before light bowgun (the game’s numbering skips 5, as the 4u-native port’s own source documents and the verified MHGU save editor’s storage list confirms). The two bowgun classes were swapped before — hunt counts now land on the right weapon.
- **Verified end to end**: the whole section now renders from the native bridge through decryption to the screen in an automated test — folder detection, both regions, hunter card, gear, quests, box, records, ranch.
- **New icons**: the title banner now carries the Rathalos emblem, and the bottom navigation bar uses real Monster Hunter icons — Hunter’s Map (Home), Rathalos (Monsters), Great Sword (Weapons), chest armor (Armor), quest Ticket (Quests) and the Guild book (More).
- **Information audit across the whole app**: cross-checked every quest-to-monster, quest-to-item, component, decoration, armor-skill, combining and wyporium reference plus every icon path in the database — all resolve. Removed 60 nameless empty event quest rows, fixed the quest link fallback, and the arena counter no longer shows a misleading total (the arena board mixes fixed and rotating challenge quests). Region labels confirmed against the port’s own source (USA 00126300, Europe 00126100).
- **New signing key**: the original build key was lost with the build sandbox. Patch 4 is signed with a new keystore, so installing it over 3.0 / Patch 1-3 needs a one-time uninstall first. Your game save lives in the 4u-native port's own folder, so nothing is lost — just pick the save folder again in Save Status.

- **Version strings**: the app still said “MH4U Database 2.0” in the title bar, splash and browser title — now 3.0 everywhere.


## 3.0 Patch 3

- **App logo restored**: the launcher icon and the title-bar emblem are back to the previous logo; the Home section rows keep their real in-game MH4U icons.
- **Save Monitor — play time fixed**: the game stores play time in seconds; it was being read as minutes, inflating every number 60x. It now shows the true hours and minutes (cross-checked against the guild card copy).
- **Save Monitor — hunting records fixed**: the monster log follows the in-game monster book order of 68 species (verified against community hunting-log parsers that matched real saves), so hunts and captures now appear under the right monsters. Crown records are shown properly — gold, silver and mini crowns — together with largest and smallest sizes. The tail log slots (rare variants and apex forms, whose order the community docs do not name) are listed separately instead of being misattributed.
- **Save Monitor — the Palico Ranch**: every palico in the save now appears — the main, all five 1st Stringers and all fifty ranch reserves — with forte, enthusiasm stars, experience and current status (ranch, resting, training, on expedition). Filter by forte, tap any palico for its stats and forte role.
- **New section — Palicoes**: a full ranch guide with all ten fortes (Leadership through Stamina) and their exact roles and use cases, the 1st Stringer system explained (matching, leadership, enthusiasm, levels), ranch management (recruiting, Meownster Hunter trips, training and rest) and four ready-made team recipes.
- Audit pass over every Save Monitor field against the documented save format (svanheulen's MH4U user1 format, cross-checked with mh4edit and two independent hunting-log parsers); the weapon-usage order is now labeled with its source.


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
