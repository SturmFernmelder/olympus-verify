// Original Olympus planning exercises, 13 December 2026. The route and quest
// references are versioned in docs/guide-expeditions359.md. Map coordinates
// mark approaches, which may cover more than one wing or floor.
const section = (title, ...steps) => ({title, steps});

export const expeditionNotes359 = {
  "Hyjal Summit": [
    section("Plan the handoff between paths",
      "At Nordrassil, ask three people to describe the first job they expect on their path. Listen for the pearl runners at the lake, the five landing spots for Lunar Mark in the snow and the direction of travel through decay.",
      "Before changing paths, erase the previous movement plan. A player trained to spread immediately on Anara may need to wait for a Mycosis drop behind the group. Walk the next safe lane with the dispeller before combat."),
    section("Diagnose the first missed call",
      "After a failed lake pull, check each diver’s route to the platform. Did anyone run out of air or lose sight of the way back? Confirm all four Pearls of Elune were collected and the last diver has returned before regrouping for another attempt.",
      "At Nythus, compare when the last bramble broke with the beginning of the damage window. If several attackers were still trapped, assign the nearest pair to rescue duty early. Check that the lightning group remains in reach after the rescue.")
  ],
  "The Barrow Deeps": [
    section("Write a five-line prison checklist",
      "Make one entry each for Chillhowl, Amethrax, Elder Tangleclaw, the spider pair and the Well. Record the shard actually collected beside each victory. Treat the paired fight as a single checkpoint so the count still works when your route changes.",
      "Before dismissing a collector who needs to leave, check the bag holding the pieces. If several people have different shards, read the item restrictions together before promising a trade or planning a prison pull that night."),
    section("Rehearse a rescue with ten players",
      "At Tangleclaw, ask who can target a water prison from each side. Practice the call with your usual rescue player named as the victim. Have a second attacker demonstrate where they would move for a clear shot.",
      "At the Well, point out where two pools would overlap if both Tears fell now. Redirect damage before either dies. After a wipe, trace the first player forced to cross a teammate’s lane and adjust that pairing first.")
  ],
  "Onyxia’s Lair": [
    section("Sort unfinished amulets into dungeon groups",
      "Ask Alliance players to read the active quest title. A Shred of Hope and Jail Break! both send players into the Depths, but the escort group needs the earlier work finished first. Check for quest progress at Windsor before moving on.",
      "A player carrying the champion’s blood still has a hand-in. Forever Atlas lists Haleh for Drakefire Amulet on Alliance and Rexxar for Blood of the Black Dragon Champion on Horde. Confirm the finished item on the character entering the lair."),
    section("Practice the flight call at the entrance",
      "Face into the room and agree on a fixed left and right. Have the caller point to an imaginary breath lane. Each whelp team should name the route it would take to safety while keeping the eggs clear.",
      "On the landing call, have one player watch the tank and another watch the nearest crack. Resume after both the boss facing and the ground are safe. If the raid scatters, check where the first feared player started.")
  ],
  "Hall of Thanes": [
    section("Three stops above and below the throne",
      "Use Ironforge 43.5, 52.0 as a meeting point. Check the bridge near the vault for Thom Filch before descending. If you accept Important Heirlooms, keep a running count toward eight Dwarven Heirlooms while the group clears the halls.",
      "Alliance players can check Afadra Dunwall near the top of Old Ironforge for The Restless Dead. Go through the first room together and look for the Ghostly Attendant. Accept An Ancient Grudge before the group catches Faldrim on patrol."),
    section("Check the spirits before moving deeper",
      "After Faldrim, compare the apparition and soul counters separately. The journal lists fifteen Enraged Apparitions and ten Tormented Souls for The Restless Dead. A player who has the spirit credit may still need several enemies near the return route.",
      "At Durgen’s room, point out the last safe doorway and the space between it and the golem pickup. Place the healer where a player running back from that doorway comes into range before crossing the tank.")
  ],
  "Ragefire Chasm": [
    section("Build a route from three Horde objectives",
      "Meet in Orgrimmar’s Cleft of Shadow around 52.6, 49.0. If anyone is still in Thunder Bluff, ask them to visit Rahauro on Elder Rise first. Testing an Enemy’s Strength lists separate targets of eight troggs and eight shamans.",
      "Compare those two counts after the Oggleflint area. If only shamans are missing, mark them by name on the return path. Anyone looking for Maur Grimtotem should check the satchel for a quest before moving away from the corpse."),
    section("Make the last ramp count",
      "Players following Thrall’s Hidden Enemies chain should check their current step before the party splits. On the dungeon objective, read back both names after Jergosh. A check beside the Invoker still leaves Bazzalan on the upper route.",
      "Before attacking up the incline, have the healer stand at the last bend and test range to the tank. Draw escorts downhill if the crest breaks sight. Recheck the poison situation before sending anyone back for a missing objective.")
  ],
  "Ruins of Lordaeron": [
    section("Distinguish the Baron objectives",
      "Mark Tirisfal Glades 63.4, 67.4 and wait for the group in the ruins. Alliance players can look just inside for Captain Truman and check whether Abominable Creatures is available before fighting the Baron.",
      "Horde players should check their bags for an Abominable Head and inspect its quest prompt for Unending Torment. If you came from the Sepulcher on A Frightened Request, track the Edward Heartweaver investigation separately from the head turn-in."),
    section("Keep the optional fights separate",
      "At the southwest fireplace, point out who will use the campfire and who will stand between the waves and the healer. Move a marker to the last cleared corridor so a late arrival knows where to wait during the event.",
      "Use the western statue corridor as a second decision point. Ask whether anyone still needs The Abandoned. After the encounter, check that an interrupt is available again before advancing toward Rath’mael. Change the first caller if the usual player is recovering.")
  ],
  "The Deadmines": [
    section("Finish the work outside the portal",
      "Meet in Moonbrook near Westfall 42.5, 71.7. Alliance players with Collecting Memories should compare their Miners’ Union Cards in the tunnels. Wilder Thistlenettle asks for four, and marching straight through the portal can leave the entire group short.",
      "Track Red Silk Bandanas independently once inside. Scout Riell’s objective calls for ten from the Defias. Anyone carrying Extra-Destructive Explosives should inspect the quest prompt and tell the party whether they need a stop at the forge."),
    section("Mark two places aboard the ship",
      "Choose one cleared section of deck where the healer can wait through the weapon changes. Choose another pickup point near the cabin for VanCleef’s guards. Show both to anyone joining the run after the mine tunnels.",
      "As VanCleef approaches half health, ask each damage dealer to identify the guard they will switch to. Hold the next long cast if the opening pair are still alive. Count bandanas again on deck before committing to the exit.")
  ],
  "Wailing Caverns": [
    section("Use the oasis as a gathering point",
      "Rally at Lushwater Oasis around 46.0, 36.4 in the Barrens. Look above the cave entrance for Nalpak before descending. Players on Deviate Hides can compare their count against the twenty requested whenever the group completes a branch.",
      "Ratchet supplies two different reasons to explore. Check with Mebok Mizzyrix for Smart Drinks and Crane Operator Bigglefuzz for Trouble at the Docks. Track six Wailing Essence separately from Mad Magglish’s 99-Year-Old Port so a full counter never hides the other objective."),
    section("Mark the return to Naralex",
      "At each junction, designate a rear player to remember the entrance the group came through. When the last serpent leader falls, have them lead the return while the tank checks for enemies between turns. Keep everyone on the same elevation.",
      "Before starting the ritual, ask who will cover the Disciple if the healer falls asleep. If the group still needs hides or essence, agree on a collection pass before committing everyone to the escort.")
  ],
  "Shadowfang Keep": [
    section("Protect the prison and library stops",
      "Gather north of Pyrewood Village around Silverpine Forest 44.8, 67.8. Horde players can visit High Executor Hadrec at the Sepulcher for Deathstalkers in Shadowfang. Write down Adamant and Vincent separately so finding one never ends the search early.",
      "Check with Keeper Bel’dugur in the Undercity if you need The Book of Ur. Decide who will signal a pause to search for the book. Keep the rest of the party at the cleared doorway while the reader checks the objective."),
    section("Separate the two books",
      "After Arugal, compare the title in the quest log with the item on his platform. The Black Tome used for the Dalaran detour has a different destination from the Book of Ur. Ask each collector to report which they found.",
      "Before heading to Ambermill, write down the last corner that reliably broke Void Bolt’s line of sight. If a teleport caused a death, work out who rounded the corner first and where the healer lost that player.")
  ],
  "Blackfathom Deeps": [
    section("Pack the manuscript and sample quests",
      "Meet on the Zoram Strand near Ashenvale 14.5, 14.2. For Knowledge in the Deeps, Alliance players can start with Gerrig Bonegrip in Ironforge’s Forlorn Cavern. Track the Lorgalis Manuscript as a separate search while planning the swim.",
      "At Auberdine, check with Gershala Nightwhisper for Researching the Corruption. Compare individual counts toward eight Corrupted Brain Stems before leaving the naga area. Players following The Corruption Abroad should check that they have actually picked up the collection step."),
    section("Agree on a signal for air and fire",
      "Pair each swimmer with the person behind them. Have the last pair call when both reach the breathing point. If a swimmer turns back, wait there for the group to reform before starting Sarevess.",
      "After Kelris, number the braziers from the doorway in one direction. The operator announces a number, waits for the healer and lights that one flame. If an unexpected wave reaches the party, hold the count until everyone can see the next unlit brazier.")
  ],
  "Excavation Site · Wetlands": [
    section("Find the right raptor objective",
      "Use Wetlands 47.7, 56.2 as the approach marker. Alliance players can ask James Halloran in Menethil Harbor about Highland Hides. Horde players should check Changing Tastes with Borstan in Orgrimmar before making the trip. Both list four items, but hides and meat are separate objectives.",
      "At the entrance, Horde players can look for the Deathstalker Agent. Open the Maw lists two Dragonmaw Saboteurs, four Warders and a dispatch. Keep the search for the document visible after the last enemy counter fills."),
    section("Decide when to leave the den",
      "Near Shadetooth, mark the two hunters differently and call the first target before combat. Watch whether the tank is still suffering reduced healing when Rend starts. If both overlap, use protection early and give the healer a clear sightline.",
      "Count raptor items before leaving the cleared den. At the Archival Panel, ask the tank to point out the landing space and let everyone finish checking the dispatch before the operator wakes the Guardian.")
  ],
  "The Stockade": [
    section("Collect three separate warrants",
      "At Stormwind 52.4, 70.0, ask Warden Thelwater about Quell the Uprising. If planning a quest circuit before the run, check Guard Berton in Lakeshire for Targorr’s head and Councilman Millstipe in Darkshire for Dextren Ward’s hand.",
      "Write the three prisoner targets in party chat once. The journal lists ten Defias Prisoners, eight Defias Convicts and eight Defias Insurgents. Have the player furthest behind read their remaining counts after the first branch so the next cells serve a purpose."),
    section("Use the corridor as a recovery point",
      "Stand one player beside the last cleared doorway to watch for a returning enemy during Dextren’s fear. Pick a corner the healer can see from both the cell and corridor. Reassemble there before opening another room.",
      "After each named target, check for the correct body part in the intended player’s bag. Before taking the city exit, check the three counters again and plan the Lakeshire and Darkshire returns with anyone sharing those destinations.")
  ],
  "City of Dalaran": [
    section("Make a stop above the sewers",
      "The journal places the sewer approach at Alterac Mountains 8.5, 59.3. Share the route with the key holder. Alliance players with A Green Sample should tell the leader they need a Fel Infused Blossom in the central garden before committing to the Citadel.",
      "Check which step the Image of Archmage Modera offers near Lordamere Lake. Starving Arcane asks for eight each of Seeking Remnants, Saturated Remnants and Mana Echoes. Ask which kind is missing before clearing another stretch for quest credit."),
    section("Check the runes and the portal separately",
      "Have the player holding the Tome of Dalaran mark the runes for Lyn. Assign the skeleton pickup to someone who can still reach the healer during a volley. If the tome is missing, agree whether to continue to the Citadel.",
      "Before using Modera’s portal, ask anyone on Power Overwhelming whether they still need Arcanic Enigma. After zoning, spread along the same side of the room so players dodging moving mana can see a clear return lane.")
  ],
  "Gnomeregan": [
    section("Sort the collection phials in Kharanos",
      "Mark the Dun Morogh approach at 24.3, 39.8 and meet below the elevator. Anyone visiting Ozzie Togglevolt should read their current objective aloud. Gnogaine uses the Empty Leaden Collection Phial on Irradiated Invaders or Pillagers. Wait for the user to signal before finishing the target.",
      "The Only Cure is More Green Glow uses a heavier phial and unstable fallout. Read its time restriction before picking anything up. If someone needs Techbot’s Memory Core for Tinkmaster Overspark, plan that search before the group changes floors."),
    section("Divide Thermaplugg’s room into sectors",
      "Point out the nearest control to each ranged player. Let one person watch for new dispensers while the operator moves. The caller should identify the dispenser relative to the entrance so the operator can find it even after turning around.",
      "If a bomb gets through, have the backup name the side it came from. A second bomb on that side means the operator should check the control again before crossing the room. Confirm where the tank landed after any knockback.")
  ],
  "Razorfen Kraul": [
    section("Bring the gopher and its instructions",
      "In Ratchet, ask Mebok Mizzyrix about Blueleaf Tubers. Check that the player on the quest has both the Crate with Holes and the Command Stick. At the first safe search spot, let them summon the gopher and direct it while the tank watches the corridor.",
      "Meet near the western thorn passage at Barrens 42.9, 90.2. Plan stops for six tubers along the way. If the search takes the party toward Roogug, confirm who needs the encounter and clear space for the elemental before moving up."),
    section("Leave room for Willix",
      "If someone finds Willix the Importer, decide whether everyone wants the escort out. Have the players still looking for Treshala’s Pendant or collecting tubers report what remains. Agree on a return plan before the first player starts the conversation.",
      "Put one damage dealer near Willix and let the tank lead along the cleared path. Anyone scouting the next bend should return at the first sign of trouble. Check that the escort objective completes before the group leaves the Kraul.")
  ],
  "Scarlet Monastery · Graveyard": [
    section("Check the first rooms for Vorrel",
      "Meet on the left side of the monastery near Tirisfal Glades 84.8, 30.4. Horde players should look for Vorrel Sengutz while exploring the area around Vishas. Confirm the wedding ring objective in the log before heading out into the open graveyard.",
      "Vorrel’s Revenge names Nancy Vishas and a hand-in to Monika Sengutz in Tarren Mill. Plan that travel for after the wing. If you also have Hearts of Zeal from Undercity, track the twenty hearts separately and compare progress before leaving Scarlet enemies behind."),
    section("Budget a single rare sweep",
      "Choose a starting landmark and work around the perimeter together. Mark each place you checked once. If Ironspine is present, use a cleared strip as the retreat lane and put the healer far enough along it to keep moving out of poison.",
      "At the crypt stairs, stop the search and decide who interrupts Thalnos first. Let the tank round the last corner before ranged players commit to long casts. Keep a clear route back up the steps if Flame Spike cuts off your position.")
  ],
  "Scarlet Monastery · Library": [
    section("Make a reading list before entering",
      "Use the right portal near Tirisfal Glades 85.4, 32.4. Alliance readers should check with Mae Paledust in Ironforge for Mythology of the Titans or Magus Olvek in Dalaran for Past Due. The second quest asks for The Lost Magic of the Runemasters.",
      "Horde readers can check with Sage Truthseeker in Thunder Bluff for Compendium of the Fallen. Have each player name the volume they need before the party fans out. Check for an updated quest objective after interacting with a book."),
    section("Leave with the key and the houndmaster credit",
      "Before passing the southern room, check who is working through several monastery wings. A Loksey objective missed here can cost another trip after the Cathedral. Give one damage dealer the job of calling when the last hound falls.",
      "At Doan, ask the tank to show a clear route to the wall before the pull. After Detonation and the kill, let key seekers check the chest. Confirm who can open the next wing before the party splits across portals.")
  ],
  "Scarlet Monastery · Armory": [
    section("Use the wing as a progress check",
      "Set a shared rally outside the locked doors near Tirisfal Glades 82.6, 33.8. Have everyone name the Armory before going in. The Cathedral shares the same approach, and a key holder inside the wrong wing can leave the rest of the party outside.",
      "For In the Name of the Light or Into The Scarlet Monastery, compare the Loksey box before descending. Mark Herod as this wing’s target. Plan to check Mograine and Whitemane in the Cathedral afterward, with a Library return if anyone missed Loksey."),
    section("Rehearse leaving the arena center",
      "Have melee choose separate retreat spots around the edge. The healer stands where returning players can pass through range without crossing Herod’s spin. Pick a simple signal from the tank that means it is safe to close again.",
      "Name a player to watch the entrance as Herod weakens. Save one area attack and one way to protect a player caught above. Regroup below after the trainees and have everyone verify the Herod objective before changing wings.")
  ],
  "Scarlet Monastery · Cathedral": [
    section("Check who still needs both leaders",
      "Meet by the locked monastery doors near Tirisfal Glades 82.6, 33.8. Locate the Cathedral entrance together. Alliance players working for Raleigh the Devout and Horde players working for Varimathras can compare their four named objectives before the group starts clearing the chapel.",
      "If Loksey or Herod is missing, mark that wing for later. Keep Mograine and Whitemane visible in the tracker. A player arriving after the first fight should report what the log actually credited before anyone decides to leave."),
    section("Plan the first seconds after sleep",
      "Rehearse three short calls before pulling. The tank calls Mograine secure, the first attacker calls Whitemane targeted and the interrupter calls the first heal stopped. Assign a backup who can cover if the first attacker wakes out of position.",
      "After both leaders fall, count those quest objectives again. If Fairbanks is on the plan, let one player operate the torch and give the healer time to recover first. Keep a clear lane from the small room back into the chapel.")
  ],
  "The Drowned City": [
    section("Mark all four tablets before a dive",
      "Use Stranglethorn Vale 21.4, 27.9 as the underwater approach. Horde players working for Kin’weelay at Grom’gol should check for The Drowned City in their log. Bring the rubbing supplies named in that step and mark four separate Tablets of I’lalai on the route.",
      "The journal associates the second tablet with Var’Taka. Check that rubbing after the priestesses are down and the party has enough air. Confirm the current quest before swimming away. A Tale Spun Around the Fire takes the etchings on a separate trip to Durotar."),
    section("Choose a rescue order",
      "At the pirate encounter, put one bubble breaker near the healer and one near the player stopping Waterbolt Volley. If either is trapped, the free rescuer calls the target so the interrupt team knows whether to switch.",
      "Before Min’loth’s second form, compare remaining breathing time across the party. The shortest clock determines whether a long attempt is realistic. Use an earlier surface stop on the next pull if the same swimmer keeps having to leave during the transition.")
  ],
  "Razorfen Downs": [
    section("Count the enemies in the thorn maze",
      "Meet on the eastern side of the southern Barrens near 50.0, 92.0. Look for Myriam Moonsinger in the thorn maze. A Host of Evil lists eight Battleguards, eight Thornweavers and eight Death’s Head Cultists. Ask which counter is lowest after the early pulls.",
      "If someone wants Extinguishing the Idol, make Belnistrasz a planned stop. Let the group clear a meeting area before triggering the escort. Assign one player to watch the ritual while the tank picks up enemies approaching from the opposite direction."),
    section("Keep a path off the skull pile",
      "For Mordresh, pick a rally below the pile with a clear angle for the first Fireball interrupt. Have a second player watch for anyone pushed out of healing range when the party moves away from the nova.",
      "Before engaging Amnennar, identify where the first specter will be collected. Afterward, Horde players working on Bring the End should check for the skull Andrew Brownell requested. Reconcile the last three kill counters before returning through the maze.")
  ],
  "Uldaman": [
    section("Take the journal to the chamber",
      "Rally near the excavation cave in the Badlands at 44.3, 12.0. Alliance players following Prospector Stormpike’s lead should check for The Lost Dwarves. Find Baelog and look for The Hidden Chamber. Give each player time to read Baelog’s Journal before moving on.",
      "Name the person carrying the shaft and ask them to confirm the medallion when the party reaches the chest. Check whether the staff is assembled before leaving that room. Mark the city model as the next gathering point for anyone returning from a detour."),
    section("Leave the model with exploration credit",
      "When Ironaya’s route is safe, have players on The Hidden Chamber check whether exploration registered. Confirm the planned Ironforge hand-in. If someone also needs Hammertoe Grez for A Sign of Hope, decide on that search before heading deeper.",
      "At Archaedas, put a damage dealer on statue calls and have the tank identify which side they can reach first. Save an emergency heal for the elite wave. If earlier statues remain alive then, shorten the next target switch.")
  ],
  "Krol’dok Stronghold": [
    section("Check the Riverglades chain in town",
      "Meet above Sunnyglade near Riverglades 37.5, 37.3. Horde players should check their progress through Bring Me His Head. The journal places It Is Time, Brother... before both Eye of Mugg and Tome of Twilight. Check Rog’mar for Krom’rosh and Tran’gul before heading uphill.",
      "If you have A Token of Vengeance from Da’grosh, watch your count toward fifteen Cultist Ears during the approach. Before crossing the bridge, ask the tome seeker to verify their objective and report whether the group still needs a search."),
    section("Keep the bridge push together",
      "Set the last mana break on the cleared side of the sentries. Assign one player to keep sight of the healer and another to call Toof’s approach. Have the tank name the defensive reserved for the first healing reduction.",
      "At Mugg, mark a separate recovery spot for each escort handler. After the jump, have each report whether their target is still controlled. At the end, check proof for Krom’rosh and the tome for Tran’gul independently before returning to Rog’mar.")
  ],
  "Zul’Farrak": [
    section("Check the scale and the mallet separately",
      "Mark the northwestern Tanaris entrance near 38.7, 20.0. Ask who visited Wizzle Brassbolts in the Shimmering Flats and needs Gahz’rilla’s Electrified Scale. Then ask who has the mallet in their bags. A quest holder and the person able to start the fight may be different players.",
      "Place a return marker beside the pool and point out the wall the tank intends to use. Have the healer test range from dry ground. After the fight, check each scale objective before heading toward the pyramid."),
    section("Split the staircase into two jobs",
      "Assign a caller to watch the next wave and a second player to stay near Weegli. The tank should hear immediately if enemies have moved past the front line. Avoid having both watchers chase the same straggler down the stairs.",
      "After the waves, confirm whether the party needs the prisoners or wants the opened path first. Have the designated speaker wait for that decision. If fighting Bly, mark Murta, Oro and Raven individually before starting the conversation.")
  ],
  "Maraudon": [
    section("Join the two scepter routes",
      "Meet near Desolace 29.1, 62.5 and follow the Valley of Spears into the cave. Anyone starting Legends of Maraudon should check for Cavindra at the Orange entrance. Keep two boxes for each player collecting pieces, one for the rod and one for the diamond.",
      "Check Noxxion on Orange for the Celebrian Rod and Lord Vyletongue on Purple for the Celebrian Diamond. Have each player verify both pieces before committing to the lower route. Players collecting Shadowshard Fragments can compare progress toward ten on the same pass."),
    section("Give Celebras time to finish",
      "After the fight, look for Celebras the Redeemed. Complete the hand-in, check for The Scepter of Celebras and stay for the ritual. Speak to him again when he finishes. Ask each quest holder to confirm the scepter before moving to the falls.",
      "At the jump toward Rotgrip, identify a landing spot the healer can reach immediately. Have the tank announce the first bite and wait for a response before the rest of the party spends its opening cooldowns.")
  ],
  "Alcaz Prison": [
    section("Meet in the cellar and agree on the return",
      "Aim for Dustwallow Marsh 75.3, 14.1. From the island dock, follow the uphill path toward the northern prison building. Look below the building for the entrance. Leave one player at the cellar stairs until the last swimmer arrives.",
      "Alliance players should check with Archmage Lan’dalock near the Violet Hold in Dalaran for The Dragon’s Journal before travelling. The journal points to Blazeroar for Zarla’s Journal. Ask which players also need The Questioner and plan their return upstairs together."),
    section("Hold the stairs during the prison fights",
      "Mark the last cleared cell while Wrex is out of sight. On his return, have one person watch the remaining doors while the others concentrate on the patrol. Move the marker after each safe pull so a replacement can retrace the route.",
      "At Katerina, have the player with Garrote call when the bleed actually clears. If the healer is still catching up, wait before descending. After Blazeroar, check for the book by its item name before anyone starts climbing back up.")
  ],
  "Sunken Temple": [
    section("Keep a list for each floor",
      "Use Swamp of Sorrows 69.5, 53.5 for the approach. Compare destinations before diving. Players on Into the Depths should report when they locate the Altar of Hakkar. Give the group a gathering spot on that level before anyone takes the next stairs.",
      "Alliance players working for Brohann Caskbelly need ten Atal’ai Tablets. Horde players on Fel’Zerul’s objective should watch for twenty Fetishes of Hakkar. Compare counts during the circuit of the six defenders and mark the starting staircase to avoid repeating a branch."),
    section("Recover a missed flame",
      "Before the Avatar event, draw a route around the room starting at the entrance. Have each corner runner identify the person covering the next flame. If one runner has no blood, call that corner so the next Bloodkeeper can be handled there.",
      "When the last flame goes out, gather at the entrance marker and ask which passages still contain dragons. Sweep them together. Have the substitute tank stand beside the first before Eranikus so the breath stays pointed away during a swap.")
  ],
  "Blackrock Depths": [
    section("Choose the lower path and the right stopping point",
      "Use the Searing Gorge marker at 34.8, 84.0 for Blackrock Mountain. The journal shares that pin with both Spire routes. Take the descending chain toward the lower path and wait for everyone at the Depths portal before discussing the first objective.",
      "For a key run, ask whether each player has the step requesting Ironfel. Set a meeting point at the Shrine of Thaurissan after Fineous. A player still seeking Franclorn needs a different start from someone ready to place the hammer."),
    section("Arrange a mining stop in the tomb",
      "Anyone seeking Smelt Dark Iron should check Mining skill and materials in town. The journal lists 230 Mining, two Star Rubies, twenty Gold Bars and ten Truesilver Bars. Confirm the current requirements with Gloom’rel before committing valuable supplies.",
      "Pause in the Summoners’ Tomb before starting the Seven. Let the miner finish the Spectral Chalice interaction and check the profession book. Only then begin the encounter. Reconfirm whether the next objective is the emperor or an unfinished Windsor step.")
  ],
  "Blackmaw Hold": [
    section("Pair the root search with Bloodmane",
      "Set a meeting pin near Azshara 38.6, 33.2. Check Get to the Roots of It before leaving town. Alliance players can consult Mathrengyl Bearwalker in Darnassus and Horde players can check Nara Wildmane in Thunder Bluff. Compare counts toward ten Nordrassil Root Caps after each cleared stretch.",
      "For Blackmaw Magic, the journal lists Archmage Timear in Dalaran for Alliance and Muln Earthfury in Mulgore for Horde. Ask everyone on that step to check for a Blackmaw Ritual Totem after Elder Shaman Bloodmane."),
    section("Protect the route beyond the ritual",
      "At Bonesnout, have a caller point to each ritualist in turn. After the fourth falls, ask someone targeting the boss to confirm the shield has disappeared. If it remains, inspect the ritual area together before spending damage cooldowns.",
      "At Varrox, designate a fresh area and an abandoned one after each detonation. Keep a lane to the exit clear. Count root caps once more before anyone takes the connection onward or leaves to join a separate Barrow Deeps group.")
  ],
  "Lower Blackrock Spire": [
    section("Keep a gemstone card for each key seeker",
      "Rally at the upper ledge inside Blackrock Mountain. The Searing Gorge approach marker at 34.8, 84.0 also serves the Depths. If someone is heading down the chain, turn them back toward the Spire portal before they descend further.",
      "Start the card with Vaelan and the Unadorned Seal. List Omokk for Spirestone, Voone for Smolderthorn and Wyrmthalak for Bloodaxe. After each fight, mark only the gems the quest holder actually received. One complete party list can hide several incomplete personal sets."),
    section("Group the return errands",
      "Before heading beyond the spiders, verify the head and pike for Urok. Anyone working on Bijou’s Belongings should flag the lower floor search early. Plan the return to Bijou before the last boss if some players intend to leave immediately afterward.",
      "After the Chamber of Battle, compare the gemstone cards. Send complete sets back to Vaelan for the next step. For incomplete sets, name the missing boss when recruiting again so another group can plan a shorter trip.")
  ],
  "Dire Maul · East": [
    section("Turn the chase into two errands",
      "Use Feralas 59.0, 45.0 as the meeting point in the ruins and call East when the group arrives. Check Lariss Pavilion for Azj’Tordin before entering. His objective points to a Book of Incantations from Pusillin, a separate item from the Crescent Key.",
      "Choose a player near the rear to call when everyone reaches the imp at each stop. After the fight, verify book credit and identify the key holder who will stay for West or North. A departing key holder changes the next wing’s plan."),
    section("Keep the sacrifice table in sight",
      "Alliance players working for Latronicus Moonspear at Feathermoon Stronghold should check for Lethtendris’s Web before leaving her area. During the next setup, mark the route the healer can use if they lose sight of Zevrim’s table.",
      "Once Ironbark opens the way, pick a place near the wall where the tank can gather imps. Ask one ranged player to watch the opening. Recheck the web and book objectives while deciding which exit or wing comes next.")
  ],
  "Dire Maul · West": [
    section("Plot the prison circuit",
      "Meet in central Feralas near 59.0, 45.0 and confirm West at the ruins. Seek the Shen’dralar Ancient for The Madness Within. Ask someone to track five separate pylons and another person to watch for mana elementals behind the group.",
      "Give each stop a landmark as you pass it. If a pylon remains active after an apparent clear, check around its base together. The landmark list will save a full circuit if the party reaches the prison with just four confirmed."),
    section("Save time for Elven Legends",
      "Players sent by Sage Korolusk at Camp Mojache or Scholar Runethorn at Feathermoon Stronghold should mention Kariel Winthalus before the group moves past the library area. Compare the quest tracker after investigating and allow a return stop if necessary.",
      "Before Immol’thar, place the eye watcher where a teleport will be easy to spot. When the tank is displaced, have that player call both the new tank position and the next eye. Regroup before approaching the now hostile prince.")
  ],
  "Dire Maul · North": [
    section("Make the suit before freeing Knot",
      "From the shared Feralas marker at 59.0, 45.0, confirm everyone is heading North for tribute. Separate the trap materials from the suit supplies. The journal lists four Bolts of Runecloth, eight Rugged Leather, two Rune Threads and one Ogre Tannin for Knot’s suit quest.",
      "Check the basket on the upper level beyond Knot for tannin. Bring the supplies back, finish any suit work and confirm who will wear it. Only then consider using a Gordok Shackle Key for Free Knot! He can leave after the rescue."),
    section("Protect the tribute plan at the throne",
      "Ask the suit wearer to report when the captain is out of the way. Before approaching the king, have pet owners check targets and damage dealers remove attacks that might cleave into Cho’Rush. Name one player to watch his casts.",
      "If the observer moves near the king, pause uncontrolled area damage and separate them again. Have the healer call when a stun overlaps Mortal Strike. At the end, check which guards survived before describing the result as a tribute clear.")
  ],
  "Scholomance": [
    section("Plan the door and the porch together",
      "Meet at Caer Darrow near Western Plaguelands 69.7, 73.2. Look for the crypt door behind the keep. Alliance players finishing the key chain can check with Alchemist Arbington at Chillwind Camp. Horde players should check Apothecary Dithers at the Bulwark.",
      "Anyone following Eva Sarkhoff’s Kirtonos the Herald quest should check for Blood of Innocents before entering. Mark the porch as an extra stop. Clear a safe fighting area there and wait for the tank before placing blood in the brazier."),
    section("Turn the six rooms into a recovery drill",
      "Choose one doorway as the start of the circuit and count each room only after the group leaves it clear. Ask the last person out to point back toward the central area. That return route matters when Gandling isolates a player.",
      "Run through a healer disappearance before engaging. The tank names their first defensive and another player names the emergency heal or protection they can provide. A returning player calls when back in range so the party can resume normal assignments.")
  ],
  "Shaper’s Terrace": [
    section("Separate the panel crystals from the quest items",
      "Meet above Marshal’s Refuge on the northern edge of Un’Goro Crater near 48.1, 6.1. Take the stairs toward the temple. At the first panel, read the actual requirement together and compare that color with what the group brought.",
      "Horde players on Mayena Earthseeker’s Crystalline Elements should keep a second list for Moist, Charged, Noxious and Fiery Crystals. Check one of each against the quest tracker. Having enough materials to activate a panel says little about a player’s personal quest progress."),
    section("Give every color a short call",
      "After each summon, ask one player to name the response that worked. A compact set of calls for the party is face fire away, move casters from ice, spread for lightning and clear poison. Rehearse the order once at the pillar.",
      "During Nanaya, have the caller name both the new color and the action. Let the tank repeat the safe direction if movement is needed. Before leaving, compare all four quest items and identify the missing color for anyone returning.")
  ],
  "Stratholme · Living side": [
    section("Start at the main gate with two objectives",
      "Mark Eastern Plaguelands 27.7, 10.4 and name the main gate when asking for a summon. The service entrance puts the party on a different route. Check Light’s Hope Chapel for Duke Nicholas Zverenhoff and read the current step of The Archivist.",
      "For Galford’s objective, list the archivist and the archive as separate tasks. After Galford falls, check whether the archive still needs burning. Keep the group in the room until everyone who needs the interaction has seen their tracker advance."),
    section("Coordinate cannon supplies and the final hand-in",
      "At Willey, have one player count available cannonballs and another watch the riflemen. Agree who retrieves the next supply if the operator runs low. When the tank is knocked away, report whether the cannon route is still clear.",
      "After the final transformation and kill, inspect the Head of Balnazzar for The Truth Comes Crashing Down if available. Compare that objective with The Archivist before returning to the Duke. Anyone gathering flesh samples can check their remaining count on the same trip.")
  ],
  "Stratholme · Undead side": [
    section("Use the service gate and a three-stop list",
      "Approach the service entrance near Eastern Plaguelands 41.6, 17.1. At Light’s Hope Chapel, check with Betina Bigglezink for The Active Agent and Leonid Barthalomew for Houses of the Holy. Track Scourge Data separately from the five Holy Water items from supply crates.",
      "Write Anastari, Nerub’enkan and Maleki on a short list. Beside each name, record whether the inside was cleared and whether a data seeker searched there. If the route stays closed, start with the first building missing an interior check."),
    section("Prepare the courtyard before Ramstein",
      "Choose a corner where the healer can see both the tank and the person most likely to pick up a loose enemy after Knockout. Have one player inspect the group’s health and mana as the last abominations go down.",
      "At Rivendare, assign a first and second skeleton caller in case the first loses sight of a wave. After the kill, players on Above and Beyond should check for the Baron’s head before leaving for Duke Nicholas Zverenhoff.")
  ],
  "Upper Blackrock Spire": [
    section("Check three different purposes for this run",
      "Use Searing Gorge 34.8, 84.0 for the mountain approach. Meet at the upper ledge and follow the Seal holder to the locked door. Ask who needs the Rookery, the Rend arena or the General so nobody assumes a shortened run reaches their objective.",
      "For Egg Collection, check with Tinkee Steamboil at Flame Crest first. Bring the Collectronic Module and count eight collected eggs. Use it only after the tank is in position. Stop between attempts if whelps appear and let the group regain control."),
    section("Leave the General’s room with the right credit",
      "Before the throne pull, separate players on the blood step from anyone following Blackhand’s Command. Check the text of the latter in the current client before planning a detour. The journal points to a brand guarded by Drakkisath.",
      "After the guards and General fall, ask each group to verify its own item or objective. A mark and a blood collection are different outcomes. Remind amulet seekers to finish the faction hand-in before joining an Onyxia group.")
  ]
};
