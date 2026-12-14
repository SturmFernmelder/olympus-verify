# Expedition notes for Olympus Guides

13 December 2026 · Forever · Build .359 website

`worker/public/static/guide-expeditions359.js` adds two preparation or execution sections to each of the 35 dungeon and wing entries and three raids in `guide-instances358.js`. The titles are the join keys. Preserve every original section, source and route when updating the library.

## Evidence and limits

- **DungeonJournal 3.0.8 by Exehn** (Forever interface 16001). The installed addon's `Data/DungeonEntrances.lua` supplies zone approach coordinates. Each of the 35 pairs was checked against its named record to one decimal place. Several wings share the same meeting point. The pin does not specify a floor or guarantee door access.
- `Data/Dungeons.lua` provides quest names, objectives, givers and related items. `Data/QuestUpdates.lua` clarifies the Drowned City tablets, Krol’dok prerequisite chains and other quest locations. These are planning leads. Character level, progression, class, faction and patch can affect availability. Check the current quest log and item descriptions before travelling or spending materials.
- **Forever Atlas 1.36.1** (Forever interface 16001), `AtlasInstanceData.lua`, Onyxia Attunement records 6502 and 6602, supplies the two amulet chains. The encounter exercises use the existing per-guide references and December 10–11 tuning notes. The Barrow Deeps additions stay within the opening fights and collection work.
- Interface 16001 identifies addon compatibility. No game build, playtest result, loot guarantee or personal completion is inferred. The new calls, sequences, recovery drills and divisions of labor are original group suggestions. Olympus channels govern actual assignments and loot.
- Only static reference records were consulted. No character files or addon code ship with these notes.

## Quest cross-checks

The numbers below are journal lookup IDs for editors. They are separate from character progress and guide links.

| Location | Quest references |
|---|---|
| Hall of Thanes · Ragefire · Lordaeron | 96395, 96403, 96394 · 5723, 5724, 5728 · 95250, 97288, 92401 |
| Deadmines · Wailing Caverns · Shadowfang | 214, 168, 92753 · 1486, 1491, 959 · 1098, 1013 |
| Blackfathom · Wetlands · Stockade | 971, 3765, 1275 · 95682, 95697, 98815 · 386, 377, 387 |
| Dalaran · Gnomeregan · Razorfen Kraul | 92456, 92489, 92457 · 2922, 2926, 2962 · 1221, 1144, 1142 |
| Monastery Graveyard · Library · Armory and Cathedral | 1051, 1113 · 1050, 96800, 1049 · 1048, 1053 |
| Drowned City · Razorfen Downs · Uldaman | 95775, 96078 · 3525, 6626, 3341 · 2398, 2240, 721 |
| Krol’dok · Zul’Farrak · Maraudon | 94968, 94972, 94975, 95278 · 2770 · 7044, 7046, 7068, 7070 |
| Alcaz Prison · Sunken Temple · Blackrock Depths | 96772 · 1475, 1445, 3446 · 3802, 4083 |
| Blackmaw · Lower Spire · Upper Spire | 92343, 92344, 97173, 97198 · 4742, 5001, 4982 · 4735, 7761 |
| Dire Maul East · West · North | 7441, 7488 · 7461, 7481, 7482 · 5525, 5518 |
| Scholomance · Shaper’s Terrace | 5505, 5511, 5384 · 95928 |
| Stratholme Living · Undead | 5251, 5262, 5212 · 5263, 5213, 5243 |
