// The instance reader reuses Olympus encounter notes rather than forking mechanics
// per publisher, language or patch. Reader labels expose these as shared plans.
// December 2026 snapshot. Data sources and relationship limits are in the facts module.
import {guideInstances358} from "../guide-instances358.js";
import {expeditionNotes359} from "../guide-expeditions359.js";
import {chainIds, questLeads, wingData, raidSets} from "./handbook-instances360-facts.js";
import {chainFacts,mapFacts,realOffers} from "./handbook-instances361-data.js";
import {chainTables,mapSections,prisonAccess,realShop} from "./handbook-instances361-routes.js";
import {castChapter,timingSource} from "./handbook-timings362.js";

const section = (title, ...steps) => ({title, steps});
const byName = new Map(guideInstances358.map(g => [g.title, g]));
const dungeonGuides = guideInstances358.filter(g => g.category === "Dungeons");
const slug = s => s.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g,"");
const keyFor = g => g.title.replace(/’/g, "'").replace(" · ", ": ").replace(" side", "");
const atlas = "Forever Atlas 1.36.1 · AtlasQuestIndex · Forever QuestieDB 1.1.6";
const journal = "DungeonJournal 3.0.8 · interface 16001 · entrance, quest and raid files";
const plans = "Olympus Forever walkthroughs · 13 December 2026 · practice suggestions";
const status = "Compare these planning references with the quest log on the character you intend to bring. Available branches can change by faction, class and phase. The level beside a quest is its recorded minimum. It cannot predict whether the group can clear the dungeon.";
const complete = (title, sections, basis, gap) => ({
  title, sections, basis, ...(gap ? {partial:true, gap} : {})
});
const chunks = (title, steps, size = 8) => {
  const result = [];
  for (let first = 0; first < steps.length; first += size) {
    const high = Math.min(steps.length, first + size);
    result.push(section(title + (steps.length > size ? " · " + (first+1) + "–" + high : ""), ...steps.slice(first,high)));
  }
  return result;
};

function questLine(id) {
  const [name,level,limit,start,end,targets] = questLeads[id];
  const note = [name, "#" + id, level > 1 ? "Level " + level + "+" : "",limit].filter(Boolean).join(" · ");
  const actions = [];
  if (start) actions.push("Start at " + start + ".");
  if (targets) actions.push("Look for " + targets + ".");
  if (end) actions.push(end === start ? "Return to the same contact." : "Finish at " + end + ".");
  if (!actions.length) actions.push("Check the active quest log for the location.");
  return note + " — " + actions.join(" ");
}

const chainIntro = section("Read the route before setting off",
  status,
  "Match a name and number first. Repeated titles with different numbers can mean consecutive deliveries or different class versions. Use the sender and destination to identify your step. You can skip a breadcrumb if its destination already offers you the next quest.",
  "Locations are sample spawns in zone coordinates. Read 56.3, 47.5 as a little east of the map center and slightly north. A moving contact can be farther along the path. Each item may have more sources than the two examples shown. Get the precise count from the tracker before returning.");
const wingChains = [
  ["red-silk-bandanas","The Deadmines"],
  ["an-audience-with-the-king","The Stockade"],
  ["leaders-of-the-fang","Wailing Caverns"],
  ["hidden-enemies","Ragefire Chasm"],
  ["in-the-name-of-the-light","Scarlet Monastery · Cathedral"],
  ["mages-wand","Scarlet Monastery · Library"],
  ["the-green-drake|a-better-ingredient|blood-of-morphaz|destroy-morphaz|the-azure-key|voodoo-feathers|into-the-depths|into-the-temple-of-atalhakkar|in-eranikus-own-words","Sunken Temple"],
  ["gnome-improvement|gnomer-gooooone|noggs-ring-redo|more-sparklematic-action|more-sparklematic-action-gnomeregan|the-only-cure-is-more-green-glow","Gnomeregan"],
  ["replacement-phial|restoring-the-necklace|necklace-recovery-take-3|the-lost-tablets-of-will|a-future-task|badlands-reagent-run-ii|celestial-power","Uldaman"],
  ["saving-sharpbeak","Zul’Farrak"],
  ["dawns-gambit|the-lich-ras-frostwhisper|judgment-and-redemption","Scholomance"],
  ["dreadsteed-of-xoroth|libram-of-focus","Dire Maul · West"],
  ["a-taste-of-flame|operation-death-to-angerforge|the-rise-of-the-machines|the-princess-saved|the-princesss-surprise","Blackrock Depths"],
  ["bijous-reconnaissance-report|maxwells-mission","Lower Blackrock Spire"],
  ["delivery-to-ridgewell|breastplate-of-the-chromatic-flight","Upper Blackrock Spire"],
  ["ramstein|the-argent-hold","Stratholme · Undead side"],
];
const splitKey = "saving-the-best-for-last";
const allyKey = "the-journey-has-just-begun";
const hordeKey = allyKey + "-blackrock-spire";
const oldChain = /^(atiesh-|glacial-cloak|bang-a-gong|love-song-for-narain|a-heros-reward|rise-thunderfury|ramaladnis-|the-only-song-|kezans-|pristine-enchanted-|the-all-seeing-|the-heros-brand|the-jewel-of-|the-maelstroms-|the-rage-of-|the-unmarred-|zandalarian-)/;
function questGuide(key, g) {
  const ids = chainIds[key];
  const name = key === splitKey ? "Dungeon Set 2 · Tier 0.5" : g.title.split(/: [^:]*quest chain/i)[0];
  const wing = wingChains.find(([matches]) => matches.split("|").includes(key));
  const sections = [];
  const basis = [atlas, "ForeverDB · related quest IDs from the linked chain"];
  const chain = chainFacts[key];
  const gap = oldChain.test(key) ? "This chain includes legacy content. A current Forever unlock has not been confirmed." : "";
  if (chain) {
    sections.push(...chainTables(key,chain));
    basis.push("https://foreverdb.net/guides/dungeon-quest-chains/"+key);
  }
  if (key === splitKey) {
    sections.push(section("Sort your set pieces by turn-in",
      "Start in Ironforge with Deliana or in Orgrimmar with Mokvar. Match An Earnest Proposition to your faction and class, then check for the correct original wrist item. Keep the other pieces in your bank. The class versions below share names, so avoid farming a second set for every row.",
      "Group the upgrade work into bracers, belt and gloves, then boots, legs and shoulders, then head and chest. Before paying for materials, check both the slot and the version requested. Equipping the upgrade may break an existing set bonus until the next exchange.",
      "Bundle the Gadgetzan trip with the Ectoplasmic Distiller materials. Before beginning a timed Stratholme attempt, line up your objective with the rest of the party. Check your summon items again before a later Upper Blackrock Spire run. A completed hand-in on a party member does not establish your own stage."));
  }
  const starts = [...new Set(ids.map(i=>questLeads[i][3]).filter(Boolean))];
  const examples = ids.filter(i=>questLeads[i][5]);
  const hints = [];
  if (starts.length) hints.push("Before travelling, look for " + questLeads[ids.find(i=>questLeads[i][3])][0] + " in your log. The first recorded starting options include " + starts[0] + ". If that step is complete, find the next matching pickup below.");
  if (examples.length) {
    const [n,,,,,targets] = questLeads[examples.at(-1)];
    hints.push("For “" + n + "”, check the objective names against your bags and tracker. The local record lists " + targets + ". If your task requires a quest item, make sure each eligible member takes their copy before resetting.");
  }
  if (starts.length>1) hints.push("Before leaving an area, compare the turn-in with the next pickup. When they coincide, finish the conversation and reopen the quest window. Keep a travel option in reserve for " + starts.at(-1) + ".");
  if (hints.length) sections.push(section("Trace the next handoff", ...hints));
  sections.push(chainIntro, ...chunks("Related quests and return points", ids.map(questLine)));
  if (wing) {
    const d = byName.get(wing[1]);
    sections.push(section("Plan the dungeon leg · " + d.title,d.summary,...d.sections.flatMap(s=>s.steps)),...expeditionNotes359[d.title]);
    basis.push(plans,journal);
  } else if ([allyKey,hordeKey,"the-forging-of-quelserrar"].includes(key)) {
    const ony = byName.get("Onyxia’s Lair");
    sections.push(...ony.sections.filter((s,i)=>i>=2||key==="the-forging-of-quelserrar"||i===(key===allyKey?0:1)));
    basis.push(plans);
  }
  sections.push(section("Troubleshoot missing credit",
    "If a quest is absent, check for a previous turn-in still marked complete and a required class or faction branch. A handoff to a second NPC may change the quest number without changing the name.",
    "When the objective mentions a named item, inspect it for a use action and look for a separate turn-in marker. If several players need credit, compare each counter while the area is still accessible. Keep quest items until the turn-in succeeds."));
  return complete(name + " · quest route", sections, basis, gap);
}

const wingMatch = [
  [/hall-of-thanes/, "Hall of Thanes"],
  [/rage-?fire-chasm/, "Ragefire Chasm"],
  [/ruins-of-lord(?:ae|e)ron/, "Ruins of Lordaeron"],
  [/deadmines/, "The Deadmines"],
  [/wailing-caverns/, "Wailing Caverns"],
  [/shadow-?fang-keep/, "Shadowfang Keep"],
  [/black-?fathom-deeps/, "Blackfathom Deeps"],
  [/excavation-site-wetlands/, "Excavation Site · Wetlands"],
  [/stockades?/, "The Stockade"],
  [/city-of-dalaran|dalaran-secret-boss/, "City of Dalaran"],
  [/gnomeregan/, "Gnomeregan"],
  [/raz[eo]rfen-kraul/, "Razorfen Kraul"],
  [/scarlet-monastery/, "Scarlet Monastery"],
  [/drowned-city/, "The Drowned City"],
  [/razorfen-downs/, "Razorfen Downs"],
  [/uldaman/, "Uldaman"],
  [/krol-?dok-stronghold/, "Krol’dok Stronghold"],
  [/zul-?far{1,2}ak/, "Zul’Farrak"],
  [/maraudon/, "Maraudon"],
  [/alcaz-(?:island|prison)/, "Alcaz Prison"],
  [/sunken-temple|temple-of-atalhakkar/, "Sunken Temple"],
  [/blackrock-depths/, "Blackrock Depths"],
  [/blackmaw-hold/, "Blackmaw Hold"],
  [/blackrock-spire/, "Blackrock Spire"],
  [/dire-maul/, "Dire Maul"],
  [/scholomance/, "Scholomance"],
  [/shaper-?s-terrace/, "Shaper’s Terrace"],
  [/stratholme/, "Stratholme"]
];
function resolveWings(path) {
  const name = wingMatch.find(([re])=>re.test(path))?.[1];
  if (!name) return [];
  const choices = dungeonGuides.filter(d=>d.title.includes(name));
  if (choices.length<2) return choices;
  const words = path.split("-");
  const specific = choices.filter(d=>{
    const wing = d.title.split(" · ").at(-1).split(" ")[0].toLowerCase();
    return words.includes(wing) || (wing === "living" && words.includes("live"));
  });
  return specific.length ? specific : choices;
}

// A route decision an officer or a pickup group can make before the next pull.
// These are practice calls, not guild policy or additional access requirements.
const calls = {
  "Hall of Thanes": "Call the final vault check before anyone takes a port. Count Dwarven Heirlooms first, then look at the tablet and compare the name of each quest that now points to Ironforge. If the tank still needs the patrol, backtrack together rather than sending a single player through an uncleared hall.",
  "Ragefire Chasm": "Use Taragaman to test positioning. If a player is knocked toward lava, rotate the tank until the next knockback lands on the path back to the group. Set the ranged marker on that side too, outside the nova, so the healer can reach both positions without moving forward.",
  "Ruins of Lordaeron": "Mark a stopping point before the fireplace. Ask who still needs the Baron and who needs the waves. Resolve any wandering group first. If the healer has to stand in the fireplace corridor to see the tank, pull the encounter toward the cleared ground instead of pushing deeper.",
  "The Deadmines": "Give one ranged player the gangplank and another the cabin side. During VanCleef, the first player to see a guard calls a direction. Run toward the tank if you draw attention. Chasing a loose target down a different level can pull the group apart faster than the extra damage.",
  "Wailing Caverns": "Check off each of the four names at the body while quest holders check for their items. At the entrance, separate a missing boss from a missed pickup before retracing the entire circuit. Save the Disciple conversation until the returning player and their pet have reached the party.",
  "Shadowfang Keep": "Let the tank choose a corner in Arugal’s room and ask the healer to check line of sight from both ends. When the teleport happens, the tank returns to that corner first. If the healer must step into the open, shorten the retreat on the next cast.",
  "Blackfathom Deeps": "Have the lighter announce which brazier they are standing beside. Everyone else moves off the interaction point. After each wave, count lit braziers and remaining enemies separately. A new enemy at the edge of the room can interrupt a drink even when the center looks clear.",
  "Excavation Site: Wetlands": "Use the cleared den for a short check after the two hunters die. Did the tank have Rend and a healing reduction together? If so, spend your control on separating the hunters from the next dangerous window. Avoid pulling the Guardian while the healer is still recovering from that overlap.",
  "The Stockade": "Track named targets and ordinary prisoners separately. If the quest needs only a few more prisoners, work the rooms around Ward before committing to the other corridor. That way a fear during the last pull sends allies into empty cells and the extra clears serve two purposes.",
  "City of Dalaran": "Ask the Tome holder to stand beside the sewer runes before the click. Let the healer point out a place where the party can stack the skeletons within reach. If both the skeleton pickup and an interrupt fail during the volley, move those jobs onto different players.",
  "Gnomeregan": "For the last room, split the dispensers into two named sectors using the entrance as a landmark. Have one caller announce the side and another report any bomb still walking. Switch sides between attempts if the operator cannot reach a far control without crossing the tank.",
  "Razorfen Kraul": "Mark Jargba’s helpers before the tank engages. During control call the ally’s name and stop cleave. If that player was handling an enemy caster, the spare interrupt switches to it immediately. Agree on a separate signal to resume area attacks when the ally returns.",
  "Scarlet Monastery: Graveyard": "Give the outdoor sweep a clear end. If the group reaches the crypt without finding the desired rare, take the guaranteed route to Thalnos. Keep the last corner free so a caster can retreat from his nova without stepping through the next group.",
  "Scarlet Monastery: Library": "If your next destination is a locked wing, inspect the chest before leaving Doan. Confirm which player will open the next door and give the book collectors time to catch up. A player finishing their last Library quest may be about to leave the party with the key.",
  "Scarlet Monastery: Armory": "Use each Whirlwind to move to the same side of the arena. Check that the healer can still see the tank from there. After the final spin save one area ability until the trainees reach the tank, even if Herod has only a sliver of health left.",
  "Scarlet Monastery: Cathedral": "Choose two separate jobs for the wake-up. The first player secures Mograine and the second watches Whitemane’s cast bar. Save a short interrupt even when the first health bar is nearly gone. Check mana before opening the optional side room after the main fight.",
  "The Drowned City": "Agree on a return point above water. If any player reaches their breathing limit, the group calls off the next underwater objective. When approaching Dreadrise, check that the bubble rescuer and the interrupt player have different jobs so a trapped healer does not cost both responses.",
  "Razorfen Downs": "Pick a player on each side of Amnennar to spot specters. They call the side where the first one appears and bring it toward the tank. A rooted scout asks for help immediately. The healer can then keep sight of the tank instead of following the add.",
  "Uldaman": "Give both staff pieces to the same eligible carrier when possible and verify the assembled item before approaching the model. If the party only needs Ironaya, decide there whether to continue. A group that can handle her may still struggle with the last wave at Archaedas.",
  "Krol'dok Stronghold": "Ask for a final ready call before either Centurion takes damage. A caster who starts drinking after that point risks missing the start of the push. Keep one tank cooldown for Toof rather than spending every defensive on the bridge, and call reduced healing as soon as it lands.",
  "Zul'Farrak": "Separate the pyramid rescue from the later prisoner fight. Confirm that Weegli has done his job before another conversation. At the pool ask the mallet carrier to wait while the tank tests the line back to the water. Place the healer where both landing points are visible.",
  "Maraudon": "Pause at the last point before the drop. Have each quest holder say which wing they still need and whether they can see its objective in the log. If the party is splitting after Princess, keep the players needed for Rotgrip together until everyone reaches the water.",
  "Alcaz Prison": "Appoint a player to check the quest log after Blazeroar. If The Questioner is needed afterward, leave that room untouched and mark the stairway back. Check that everyone who needs the follow-up can actually see it before going up a floor.",
  "Sunken Temple": "Give each branch a caller. Write down the last defender defeated there and have the caller check the return path for surviving dragonkin. For the Avatar, count extinguished flames instead of Bloodkeepers killed. The two counts diverge if a runner misses the loot.",
  "Blackrock Depths": "Use the Ring of Law as a decision point. Key seekers need the statue and Ironfel. Windsor groups should compare actual steps before committing to an escort. For an emperor run, name a torch carrier and a backup for each side before the Lyceum starts consuming mana.",
  "Blackmaw Hold": "Count four ritualists aloud and confirm the barrier has fallen before spending burst. At Varrox, mark where the first pool ended and where the tank will go next. If a fear sends someone through old ground, widen the gap between consecutive pools.",
  "Lower Blackrock Spire": "Ask each prospective key holder to list missing gems beside Omokk, Voone and Wyrmthalak. Keep those lists separate. If the party only wants a particular gem, agree whether a miss ends the run or whether you will continue for the other holders.",
  "Dire Maul: East": "Confirm the key holder after Pusillin, then use the sacrifice table to choose the healer’s position for Zevrim. Once Old Ironbark has opened the path, keep a player facing the wall during Alzzin so the first loose imps go to the tank instead of the healer.",
  "Dire Maul: West": "Have the pylon counter name each location before the group leaves it. If the prison remains closed, check the last uncertain location first and look for a surviving elemental. After Immol’thar, reset the group’s positions before entering the prince’s line of sight.",
  "Dire Maul: North": "Before choosing tribute, have the trap builder link both materials and the speaker confirm the suit. If either is missing, discuss a normal clear before risking a patrol. A tribute group should also remove stray cleave from the plan for the final pull.",
  "Scholomance": "After the Viewing Room, use one mark per cleared side chamber. When Gandling teleports someone, mark which player left and hand their job to a backup. If the healer disappears, make the tank’s first call the defensive they are using and keep the remaining group in range.",
  "Shaper's Terrace": "Name one caller for the crystal colors. On each summon, that player states the response once and the group rehearses it. During Nanaya the same call should trigger the same movement. If players confuse blue and yellow, practice spreading and avoiding the silencing crystals separately.",
  "Stratholme: Living": "Count spare cannonballs before committing the backup operator. After Willey, verify which objectives require the Scarlet side before approaching the last room. Treat the first health bar there as a test of how much mana you can preserve for the transformation.",
  "Stratholme: Undead": "Ask a different player to confirm the inside of each ziggurat after the guardian dies. If a gate stays closed, use those reports to find the uncleared room. At Rivendare, assign a fast area attack to the skeletons and keep another available if the first misses an edge.",
  "Upper Blackrock Spire": "Ask the raid to distinguish Rend credit from the General’s blood before the arena. At the last pull, split guard duty from the backup tank’s job. When Conflagrate lands, call the affected player and the new boss target before anybody changes focus."
};
function wingSections(d, questFirst) {
  const key = keyFor(d);
  const [items, ids] = wingData[key];
  const [gather,check] = expeditionNotes359[d.title];
  const [pull,roles,end] = d.sections;
  const quests = [
    section("Quest stops · " + d.title, status,
      "These contacts and objectives come from a mix of faction and class paths. Look for a named stop before moving to the next wing. A coordinate marks one possible location. Where several enemies can drop an item, the first two are examples."),
    ...chunks("Pickups and hand-ins", ids.map(questLine))
  ];
  return [
    section(d.title + " · where to begin", d.summary, ...pull.steps), gather,
    ...(questFirst ? quests : []), roles, check, end,
    section("A decision to make together", calls[key]),
    ...(!questFirst ? quests : []),
    section("Choose a target for your next run",
      "Look up the slot of your weakest equipped piece, then find a matching entry below. Some targets are optional, rare or summoned. Agree before entering whether the group will wait for one or continue if it is absent.",
      "These are selected equipment leads. Compare the item’s current requirements, attributes and set effects with your equipped piece before rolling. A journal entry cannot guarantee a drop. Follow the loot rules in Olympus channels."),
    ...chunks("Encounter and slot examples", items.map(([boss,gear])=>boss + " — " + gear.join(" · ")))
  ];
}
function dungeonBook(wings, questFirst) {
  const sections = [];
  const shared = new Set();
  for (const d of wings) for (const s of wingSections(d,questFirst)) {
    const title = wings.length>1 && !s.title.includes(d.title) ? d.title + " · " + s.title : s.title;
    const steps = s.steps.filter(line=>!shared.has(line));
    if (steps.length) sections.push(section(title,...steps));
    for (const step of steps) shared.add(step);
  }
  const title = wings.length>1 ? wings.map(d=>d.title).join(" / ") : wings[0].title;
  return complete(title + (questFirst ? " · quest circuit" : " · route and rewards"), sections,
    [plans,journal,atlas,"Forever Atlas · AtlasInstanceData · selected encounter associations"]);
}

// The four prison entries describe a proposed response to published spell
// information. No trial or definitive encounter count is implied.
const prison = {
  "Ravus and Darlissa": [
    "Call the split before either side reaches seven",
    "Track Ravus Reverer and Darlissa Devotee by name, with one caller per effect. Decide before combat how those callers will report a player changing sides. Allow for forced movement during Primal Attraction. Leave the center clear and give pairs space to start apart.",
    "Both bosses draw on the same health pool. Favor whichever target a player can reach safely. If the counts become uneven, announce the larger total and check what changed before an enrage. A count of six leaves little room for error. Keep a defensive available for the tank on that side.",
    "Afterward, compare the moment a pair met with changes to the two counts. Find out which effects the party could actually interrupt or remove before asking a healer to change dispel timing."
  ],
  "Del’lynar Songwood": [
    "Rotate the Arcane Orb intercepts",
    "Mark an interception lane and assign three healthy players without Arcane Vulnerability. The orb has four charges and can lose three on the way to its target. Take turns along that lane. Anyone with Runic Tempest stays more than five yards from allies and calls a replacement if needed.",
    "Watch the vulnerability timer on the target and each interceptor. Reserve another group for a second orb within thirty seconds. Keep healing available for the eventual blast even after a clean interception.",
    "When Inexorable Advance starts, give the mage and each image room. Move beyond the ten-yard bursts and wait for the pools to clear before reusing the lane. Avoid committing attacks to immune images. Review the last safe position before Time Stop if people die while stunned."
  ],
  "Sonya Darkhallow": [
    "Protect the next clear landing",
    "Use the first Fan of Knives to decide which players need follow-up healing. The initial hit and later ticks can overlap the next source of damage. Keep a healer free to move when Enveloping Shadows begins.",
    "Pick a direction around the perimeter and call where the last ambush landed. Keep one gap open toward the center so an isolated target can rejoin without taking the rest of the group through the barrage.",
    "Treat a leftover shadow pool as occupied ground until it visibly clears. If two people die at the same location, compare their route with the last ambush before changing the healing plan. Record what Shadow Wave actually does on your build before scheduling a specific counter."
  ],
  "Umbrinoth": [
    "Separate the marks before dispelling",
    "Name two dispellers and one backup. The Doom target moves clear of allies by more than three yards and calls for removal immediately. The listed duration is ten seconds and letting Doom expire can kill the target. The Chaos target takes the other path so flame drops do not cover the exit.",
    "Leave room to collect an infernal if Chaos expires. Keep a player near each Nether Tear to call incoming imps and direct them away from the dispellers. Call a sidestep when Rain of Chaos lands.",
    "Infernal Slash divides damage in front of the boss and increases damage from the next slash. Agree who shares each hit, check their debuffs and replace marked players before the next one. After a wipe, look first for an expired mark, a failed split or a missed imp pickup."
  ]
};
const routes = [
  ["Bandalar",1,"A rooted melee player with Heaven’s Wrath has two problems at once. The dispeller calls the name and the nearest allies immediately widen the gap. A second player collects treants while the target moves. Review how much floor remained behind melee when the mark expired."],
  ["Old Gloomlurker",2,"Use directions from one fixed marker so the add team and tank see the same picture. If the add healer loses line of sight, shorten the route to the marker and bring damage back into view. Keep one healer standing with the main tank until the Horror dies."],
  ["Gharalis the Abyssal",3,"Track unused shoreline beside the open water lane. If acid cuts off that lane, the tank shifts the next landing early. Send only the affected players into the water. When the apparition appears, the group on land should have a short burst ready without waiting for anyone to return."],
  ["Kathris the Haunted",4,"Give the first interrupter a second job only if the backup is already in position. When a copy appears near the boss, the closest free player controls it immediately. Give the player handling the far copies permission to call for help before the next tank handoff."],
  ["Anara Chillwind",5,"Assign one caller per side. Each counts marks still in the group before the healers dispel. Keep the central pull area free of planned meeting points. If a marked player has to cross Starfall, switch to a different empty spot rather than racing across a landing indicator."],
  ["Elder Minderel",6,"Give Ala’ro a dedicated healing group and one caller for the current health bar. Tell the remaining healers which tank each is covering. If the friendly target is full and damage still stalls, check the shield and look for an unhandled archer before using another cooldown."],
  ["Tracker Stillwind",6,"Have someone at the back report ice that has become unusable. When Howling Wind begins, call the open side from the group’s point of view. If players slide away in different directions, rehearse the route from the furthest trap back toward the center."],
  ["Ancient of Decay",7,"Keep a marker behind the party for the next mushroom. The disease remover waits for the affected player to call clear. When the tank advances, move the marker too. A mushroom dropped where ranged players will stand next forces everybody to travel farther during Putrefaction."],
  ["Time-Lost Battalion",8,"Mark the commander already active and keep the incoming one on a different symbol. Assign one ranged pair to remaining archers so the main group can change focus cleanly. During the dragon overlap, call where the bomb is going before telling melee where to turn."],
  ["Sylvestris Dusksong",8,"Have a ranged player compare hits on the rider and mount after each change. The caller names a single target for damage. Spread in a shallow arc and keep both curse removers within reach of either end. Move the arc only after the next clear lane is identified."],
  ["Council of Thorns",9,"Give each handler room to move away from Hurricane without dragging their target through another group. If the assigned interrupt has to move, the backup takes the next Tranquility. Keep attacking a reachable target while checking whether the heal was interrupted."],
  ["Nythus the Dreambound",10,"Assign two ranged players to free allies before the burst window. Protect the active tank while armor is reduced. If the lightning group is taking extra hits, move the closest neighbors first so a healer remains in range. Call the opening for damage only after checking the brambles."],
  ["The Wild King",11,"Choose a different caller for approaching wisps so the form caller can concentrate on the next move. During the rhino form leave a clear charge path. On spider, say which marker to collapse on. After the pull, compare any missed spirit with the form change immediately before it."]
];
const cave = [
  ["Chillhowl",1,"Give the two tanks different exits so the incoming tank can cross clean ground. As the pull begins, call which lane is still usable. If the active tank cannot build distance before the smash, check where the last patch of ice forced the turn."],
  ["Amethrax",2,"Decide which way to rotate by looking at the clean space behind the group. The second tank watches the knockback. If a crystal blocks the preferred route, call the next clear wall before the pulse rather than splitting the party around it."],
  ["Elder Tangleclaw",3,"Choose a second rescuer who can reach the farthest ranged position. If a healer is trapped, have one player confirm that the prison itself is gone before both return to the totem. A clean first set should leave enough abilities available for the four-totem overlap."],
  ["Khalith the Dreadspinner",4,"Use the outside lane for the chased player and leave an inside lane for rescuers. If the slow falls off, the backup names the target before casting. Ask the healer to compare remaining poison ticks with the next tank hit before spending a defensive."],
  ["Well of Sorrow",5,"Mark a lane for each Tear. If two are about to die together, hold damage on one and move its target point before finishing it. Call the owner of every pool in advance. Keep a melee player in reach when a tank has to step away to cleanse."],
];
const lateNames = Object.keys(prison);
const partition = new Map();
for (const [book, entries] of [["Hyjal Summit",routes],["The Barrow Deeps",cave]]) {
  for (const [boss,index,advice] of entries) partition.set(slug(boss), {boss,index,book,advice});
}
for (const boss of lateNames) partition.set(slug(boss),{boss,book:"The Barrow Deeps"});
partition.set("onyxia",{boss:"Onyxia",book:"Onyxia’s Lair"});

const extraBasis = [
  "Icy Veins · encounter spell listings · 12 December 2026",
  ...lateNames.map(boss=>"https://www.icy-veins.com/wow-forever/"+slug(boss)+"-boss-guide")
];
const provisional = "Blizzard announced eight encounters. The five shard encounters and three expected prison objectives account for those eight. Umbrinoth has a separate spell listing. Its place in the route and late loot remain unconfirmed.";
function prisonPlan(name) {
  const [label,...steps] = prison[name];
  return section(name + " · " + label, ...steps);
}
function itemList(name, heading = name + " · gear by material") {
  const set = raidSets[name];
  return section(heading, ...Object.entries(set).map(([slot,items])=>slot + " — " + items.join(" · ")));
}
const gearNotes = section("Compare raid pieces",
  "Pick two alternatives that fit your armor and weapon proficiencies, then inspect their current tooltips. Compare the complete loadout with each one equipped, including any set bonus you would break and whether a new weapon displaces an off-hand item.",
  "These are recorded equipment examples. Item balance and slot information can change. The list does not predict a drop, a personal upgrade or a right to loot. Olympus channels contain the group’s actual loot rules and role assignments.");
const hordeOrAlliance = [
  ["Alliance",allyKey,0],["Horde",hordeKey,1]
];
function attune(path) {
  const d = byName.get("Onyxia’s Lair");
  const variant = path.endsWith("-horde") ? "Horde" : path.endsWith("-alliance") ? "Alliance" : "";
  const sections = [section("Before you look for a raid group",d.summary,...expeditionNotes359[d.title][0].steps),chainIntro];
  for (const [faction,k,i] of hordeOrAlliance) {
    if (variant && variant !== faction) continue;
    sections.push(d.sections[i],...chunks(faction+" · amulet contacts",chainIds[k].map(questLine)));
  }
  const spire = byName.get("Upper Blackrock Spire");
  sections.push(section("Upper Spire · verify the last item",...spire.sections.flatMap(s=>s.steps)),
    section("Before leaving the bank","Check the bag of the character entering the lair. Handing in the blood closes the last access step. If the item is missing, check the bank and confirm the hand-in before organizing another Drakkisath run."));
  return complete((variant ? variant+" · " : "")+"Drakefire Amulet",sections,[atlas,plans,journal]);
}
function raidBook(book, focus, lootFirst, leader) {
  const d = byName.get(book);
  const hyjal = book==="Hyjal Summit", barrow = book==="The Barrow Deeps";
  const entries = hyjal ? routes : barrow ? cave : [["Onyxia"]];
  const late = focus && Object.hasOwn(prison,focus.boss);
  const basis = [plans,journal,atlas];
  const sections = [section("Make a plan for " + book,
    barrow ? "Level 60 · 10 players. Pick a common entrance. Collect the five opening shards before investigating the prison. Check each player’s saved raid before zoning in." : d.summary,
    "These are suggested assignments. Use Olympus channels for your actual jobs and loot rules. Before the pull, say who takes over if the assigned player is moved, trapped or defeated.")];
  function addTiming(boss) {
    const chapter=castChapter(boss);
    if(!chapter)return;
    sections.push(chapter);
    if(!basis.includes(timingSource))basis.push(timingSource);
  }
  if (leader) sections.push(section("Leader’s first ready check",
    "Ask for the last completed encounter in each player’s saved instance. State the intended endpoint for this session and agree when to stop for a replacement. Give each tank, healer and interrupt team a named backup and an audible handoff.",
    hyjal ? "Name the first branch and confirm two jobs before moving. The lake needs pearl runners. The snow route needs both dispel timing and friendly-target healing. Decay needs a direction of travel and a safe side for mushrooms." :
      barrow ? "Ask the collector to report the five shard names. Since the pieces bind on pickup, count one inventory at a time. Agree which remaining shards that character needs before deciding whether to schedule the prison." :
        "Confirm forty bag checks, including substitutes. Show where each whelp team will stand. Have the flight caller practice a lane call from each side of the room."));
  if (barrow) {
    sections.push(...prisonAccess());
    basis.push("https://worldofwarcraft.blizzard.com/en-us/news/24303009","https://www.zockify.com/forever/raids/barrow-deeps/");
  }
  if (late) {
    sections.push(prisonPlan(focus.boss),section("Evidence for this pull",provisional));
    basis.push(extraBasis[0],extraBasis[lateNames.indexOf(focus.boss)+1]);
  } else if (focus?.index) {
    sections.push(d.sections[focus.index],section(focus.boss+" · make the next call",focus.advice));
    addTiming(focus.boss);
  }
  const rating = focus?.boss || book;
  const items = entries.filter(([name])=>!focus||name===focus.boss).map(([name])=>itemList(name));
  if (items.length) items.unshift(gearNotes);
  if (lootFirst) sections.push(...items);
  if (barrow && !focus) {
    sections.push(section("Later encounters · scope",provisional));
    basis.push(...extraBasis);
  }
  for (const [i,s] of d.sections.entries()) {
    if (focus?.index===i) continue;
    if (focus && (hyjal||barrow) && i!==0 && i!==d.sections.length-1) continue;
    const matches = !focus ? entries.filter(([,ix])=>ix===i) : [];
    sections.push(section(s.title, ...s.steps, ...matches.map(([,ix,advice])=>advice)));
    for (const [boss] of matches) addTiming(boss);
  }
  if (book==="Onyxia’s Lair") addTiming("Onyxia");
  if(hyjal && (!focus || focus.boss==="Bandalar")){
    sections.push(section("Bandalar · rehearse the first two waves",
      "Place the boss facing away from the room with a free approach for the second tank. Use 15 seconds as an early readiness call for the pickup team. Watch for Force of Nature before committing a pickup. Prepare for the next wave about a minute later and act on the live cast. If the wave runs toward a healer, bring it along the flank into cleave range. Keep that path outside Wild Slash.",
      "Space the starting positions roughly ten yards apart. When the Wrath target is rooted, the nearest players should move before waiting for the dispel. Put one healer on the pickup and another on the boss tank for the overlap. If reflected damage spikes while clearing adds, stop incidental attacks until the healers regain ground."));
    basis.push("https://www.method.gg/wow-forever/raids/hyjal-summit/bandalar");
  }
  if(hyjal && (!focus || focus.boss==="Gharalis the Abyssal")){
    sections.push(section("Gharalis · hold the shoreline through each return",
      "Assign one diver to each of the four Pearls of Elune. Use Aquatic Form or arrange breathing support before leaving the platform. Keep clear of Underdusk Frenzy packs and wait for an opening instead of attempting a pull. Count the fourth pickup before watching the center of the platform.",
      "Leave a clear route to the lake for Reeking Miasma. The other tank takes over on each Viscous Bite or if the current tank must enter the water. Rotate away from Rotting Spit before the puddles cut off that exit.",
      "Call the moment Gharalis falls. Plan roughly thirty seconds of damage on the apparition, keeping the next pickup close to the corpse. If Kathris remains above 40%, expect another cycle. Rebuild tank coverage before resuming damage on Gharalis."));
    basis.push("https://www.method.gg/wow-forever/raids/hyjal-summit/gharalis-the-abyssal");
  }
  if (barrow && !focus) sections.push(...lateNames.map(prisonPlan));
  sections.push(...expeditionNotes359[book]);
  if (!lootFirst) sections.push(...items);
  if (!hyjal && !barrow && !focus) {
    for (const [faction,key] of hordeOrAlliance) sections.push(...chunks(faction+" · attunement stops",chainIds[key].map(questLine)));
  }
  return complete(rating + (leader ? " · raid leader plan" : lootFirst ? " · equipment and encounters" : " · encounter plan"), sections, basis, late || (barrow && !focus) ? provisional : "");
}

// Related topics use separate routes because a destination can also be a
// quest hub, faction or currency source without requiring a raid clear.
const mailBasis = "https://theforeverera.com/en/guides/hyjal-postal-satchel/";
const guardianBasis = "https://www.method.gg/wow-forever/guardians-of-hyjal-reputation-guide-and-all-item-rewards-in-wow-forever";
const realBasis = "https://www.method.gg/wow-forever/tarnished-undermine-reals-in-wow-forever-how-to-farm-them-and-all-items";

function postalRun() {
  return complete("Hyjal Postal Satchel · a round trip from the Summit",[
    section("Choose your starting point",
      "An 18-slot bag is the reward for closing the mail route between the Summit of Eternity and Everlook. Do the errands in order. Starting with the yetis can leave you hunting a quest item you cannot collect.",
      "The item and quest names are documented for Forever build 70959. The exact minimum character level is unconfirmed. Prepare for level 60 travel in Mount Hyjal. Check the map for the zone name before using a coordinate. The numbers here use the local zone map.",
      "Before setting out, leave a few ordinary bag slots empty. If you have a way back to the Summit, check its cooldown now. Save the return trip for the last letter."),
    section("First letter · Mending Communications",
      "Start in Mount Hyjal. Approach the innkeeper at the Summit of Eternity, around 70.8, 51.4. Pick up Mending Communications. Read the destination in your log while still at the inn. If there is no offer, look for the next two quest names before deciding the chain is missing.",
      "Go to Everlook in Winterspring and find Innkeeper Vizzie. The old Classic waypoint of 61.4, 38.8 is only an orientation aid. Follow the inn sign or your current quest marker if it places her elsewhere. Deliver this first letter and talk to her again."),
    section("Lost delivery · Unfrozen Deliveries",
      "Take Unfrozen Deliveries from Vizzie and track it before heading uphill. Aim northwest of town toward 58, 33.2 in Winterspring. Pull a yeti back downhill toward cleared ground, loot it and check the Missing Mail objective. Move to the next yeti only if the objective is still incomplete.",
      "When travelling with friends, compare each player’s quest tracker before heading back. A single person finding the mail does not prove everyone has credit. If you see no progress, check your active quest and inventory before changing hunting grounds."),
    section("Return receipt · Top of the Post",
      "Turn the recovered mail in to Vizzie in Everlook. Accept Top of the Post here. If your log still shows Unfrozen Deliveries, stay in town until you resolve that step. Travelling back to Mount Hyjal without the return quest costs another round trip.",
      "Return to the Summit innkeeper and inspect the reward panel for Hyjal Postal Satchel. Complete the quest with free inventory space. Empty your smallest general bag into the other bags before replacing it. Replacing a 14-slot bag gains four slots. Keep a larger specialty bag if you still use its extra capacity for materials.")
  ],[mailBasis]);
}

import {formulas as patterns} from "./handbook-craft360-data.js";

// Vendor relationships from ForeverAtlas 1.36.1 AtlasQuestIndex. Join the
// teaching item (never a finished piece) against the RecipeLedger snapshot.
function patternList(title, select, explanation) {
  const rows=Object.entries(patterns).flatMap(([p,recipes])=>recipes
    .filter(r=>select(r[5]))
    .map(([id,name,min,,,item,materials])=>[
      name+" · #"+item, p[0].toUpperCase()+p.slice(1)+" "+min, "Spell #"+id, materials
    ]));
  return {title,steps:[explanation,
    "The first number identifies the teaching item. Match that number before buying a similarly named plan. The skill belongs to the craft. Check your reputation and actual offer separately. Materials cover one attempt using RecipeLedger 1.60.1.71091 with the December 8 revisions."],
    columns:["Design and teaching item","Trade and skill","Recipe","Materials"],rows};
}
export function nightclawRewards(){
  return [
    section("Visit Vayn before leaving Zephras Isle",
      "At 63.81, 35.93 look for Vayn Moongaze #254151. The local vendor index links him to Shadowgale Squirrel #280347 and Nightclaw Mantle #280363. The mantle lists character level 15. Check both offers for the current standing and price before deciding how many extra turn-ins to do.",
      "Nightclaw Gloves #263306 come from the reward list for Mercy Falls on Deaf Ears #93165 at Vayn. Check that quest before looking through his shop. Find Al’Aketh Cultist’s Ear #258771 in your bags and check the counter before returning. The next assignment, More Al’Aketh Ears #93459, uses the same item.",
      "The local reputation records for faction #2758 give 1,000 for the initial delivery and 200 for the follow-up. If the second offer remains available at that rate, four additional deliveries would take an 800-point shortfall to zero. Confirm the first gain before farming for repeats. Child of Nature #94911 and #94912 are separate Druid variants worth 100 each. Count only the one your character receives."),
    patternList("Cloudy equipment to check before shopping",
      n=>[276929,276930,276931,276933,276935,276936,276937,276939,276941,276942].includes(n),
      "These design IDs appear in the Nightclaw reference. Their local records do not establish a seller, cost or standing. Check the teaching item on the vendor before gathering materials. Compare the bracers and belt first at skill 50, then check the glove and footwear requirements at 55.")
  ];
}

function hyjalRewards(){
  return [
    section("Find the right quartermaster",
      "For the level 60 Rousing Seed Pod #274379 or the Guardians of Hyjal Tabard #274025, start with Rhylin Stonethorn #255151 near 70.66, 51.25. To buy both at the listed prices, reserve 35 gold. Wait for Exalted before budgeting a single shopping trip for both.",
      "For the patterns, speak with Aisarra Nightmeadow #264797 at 70.97, 51.18. Look for your leg design first at Friendly. The reported requirements for other slots are incomplete. Do not order all four slots until you have checked the hand, foot and shoulder offers separately.",
      "The Gods of the Summit is reported at 200. If you have all 650 points from the other named turn-ins and 3,025 from eleven kills, that would leave 5,125 to reach Honored from Neutral before any ordinary enemies or bonuses. Check reputation at 3,000, 9,000, 21,000 and 42,000 cumulative gains for Friendly through Exalted."),
    patternList("Aisarra’s designs by trade",
      n=>(n>=273952&&n<=274019)||(n>=276542&&n<=276545),
      "All 72 teaching items below are linked to Aisarra in the local vendor index. Filter by your profession, an ingredient or a family such as Grovekeeper. Compare the full name against your chosen set, especially for Justice and Spiritcaller variants that share a slot.")
  ];
}

function guardians() {
  return complete("Guardians of Hyjal · where to spend your next raid night",[
    section("Start with a purchase",
      "If you plan to wear a second crafted tier piece, check the Rousing Seed Pod first. The December 10 reference puts it at Revered for 10 gold. Decide which two pieces you want together, then compare the set effect and displaced gear before committing to both crafts. If you only want the tabard, the target is Exalted and 25 gold.",
      "At the Summit of Eternity in Mount Hyjal, look near 70.85, 51.22 for Rhylin Stonethorn and Aisarra Nightmeadow. Inspect both inventories. Check your profession, recipe requirement and current faction bar separately. A character who can wear an item might need a different character to craft it."),
    ...hyjalRewards(),
    section("Combine quest credit with travel",
      "Look for Return to Jereman after The Capricious Corvid. In the Dying God storyline, follow The Staff of the Mountain into Paying Back the Pact, then Ve’han’s Fall. Check for Work Well Done and Challenger of the Gods after the fall. The four larger turn-ins together are reported at 600 base reputation and Challenger adds 50.",
      "After the group kills its first Hyjal Summit boss, check Jereman for The Gods of the Summit. Plan the stop before everyone leaves the area. Track your own credit. A player joining a saved run may be at a different point in the chain."),
    section("What to measure in the raid",
      "Record reputation before entering and after the first ordinary pack. Regular enemies reportedly stop paying at Friendly. Check that in your own log before organizing a repeat clear. After that point, a group capable of finishing bosses is a better bet.",
      "A working estimate for the eleven documented kills through Council of Thorns is 275 each. That yields 3,025 if you receive credit for all eleven at the base rate. Leave Nythus and the Wild King out of the estimate until you record their values. Do not add them as zeroes when calculating an observed average.",
      "If your bar needs 1,100 more, four 275-point kills would reach the next threshold. Compare this with your saved encounters and any unfinished quest credit. If the numbers differ, check bonuses and the combat log before deciding whether another session is needed."),
    section("Use the route your group can finish", ...expeditionNotes359["Hyjal Summit"][0].steps)
  ],[guardianBasis,atlas,plans],"Current vendor inventories and the last two boss awards still need confirmation.");
}

function realCircuit() {
  return complete("Tarnished Undermine Reals · spending and dungeon circuits",[
    section("Set a budget before leaving Booty Bay",
      "Find Pix Xizzix in Booty Bay around 28.4, 75.8 on the Stranglethorn Vale map. Compare the level 60 belt, cloak, ring, trinket and class relic options with your current equipment. Keep the 165 currency cap in mind. Starting a 13-Real run at 160 leaves space for only five.",
      "Check equip restrictions together with prices. The December 1 reference allows two different Undermine rings and one Undermine trinket at a time. If you have 90 Reals and want a 125-Real trinket, spending 75 on a ring changes your remaining goal from 35 to 110. Compare the improvement today with what you could wear after the next few runs.",
      "Check Pix for a weekly quest while you are here. If you have In Demand – Ancient Elven Curiosities, compare its objectives with the group’s planned dungeon stops before travelling."),
    section("Build the circuit around first kills",
      "Many ordinary bosses around level 55 and up award a Real. Exceptions exist in both directions. A daily boss limit means a fresh instance of the same dungeon may yield nothing from a second kill. Track boss names and actual awards, especially after a partial clear.",
      "For a long session, compare Scholomance at an estimated 13 with Lower Blackrock Spire at 10. The living and undead routes through Stratholme offer separate targets, estimated at eight and seven. Check party access and recent kills before choosing a side. When time is short, agree on the last boss before the pull.",
      "One planning example starts at 90. A 13-point Scholomance run and both Stratholme routes at 15 together would put you at 118. Seven more would reach 125. Leave space for a missed boss or a different award in the current build."),
    ...realShop(realOffers),
    section("Check the route before committing",...expeditionNotes359.Scholomance[0].steps),
    section("Estimate your own hourly return",
      "Time the trip from group formation through the last loot window, including any run back. Divide the observed currency gain by elapsed minutes and multiply by 60. A 40-minute run yielding eight pays 12 per hour. A 75-minute run yielding 13 pays 10.4 per hour. A shorter route may also let the party finish someone’s quest before disbanding.")
  ],[realBasis,plans,"ForeverAtlas 1.36.1 · AtlasInstanceData · currency #226404"],"Per-boss yields vary. The local relic catalog and the December vendor guide disagree on the final totem.");
}

function phaseOne() {
  return complete("Phase one · compare gear across the three raid routes",[
    gearNotes,
    section("Make a shortlist your group can use",
      "Choose the gear slot you want to improve and find two candidates below. Record which boss each comes from. If the group has already cleared one of them, check the other route before planning a new run. For restricted equipment, compare class eligibility before deciding that two pieces compete.",
      "If you want an item early in a route, discuss the endpoint and time commitment before joining. A player leaving at the first kill can force a group to replace a key role. Make an equipment plan for the rest of the raid even if your target never drops.",
      "For a healer, compare the resource cost of an ordinary healing sequence with both sets equipped. For a tank, compare the defensive cost of keeping a bonus against a higher armor alternative. For a damage dealer, check the rest of your accuracy and critical strike gear after swapping one piece."),
    ...Object.keys(raidSets).map(name=>itemList(name,partition.get(slug(name)).book+" · "+name))
  ],[journal,plans],"This is an equipment index for the encounters in the installed journal. Late Barrow Deeps drops and complete drop rates remain unknown.");
}

function taldramir() {
  const d = byName.get("Hyjal Summit");
  const field = name => routes.find(([boss])=>boss===name);
  const pull = name => {
    const [,ix,advice] = field(name);
    return section(name+" · fight plan", ...d.sections[ix].steps, advice);
  };
  const uncertainty = "The final ritual and solo stage are provisional for patch 1.60.1. No completed Olympus run or guaranteed sequence is documented.";
  const stops = [
    ["Alchemy","Blackmaw Hold","Peculiar Fungus"],
    ["Blacksmithing","Blackrock Depths","Incendius’ Fury"],
    ["Enchanting","Scholomance","Scholomance Ritual Candle"],
    ["Engineering","Shaper's Terrace","Radiant Power Crystal"],
    ["Leatherworking","Upper Blackrock Spire","Smoldering Hide of the Beast"],
    ["Tailoring","Sunken Temple","Hexxed Cloth"]
  ];
  return complete("Taldramir, the Whispering Wood · healer expedition",[
    section("Check the character and raid save",
      "The installed DungeonJournal identifies item 266153 as a legendary healing staff for priests, shamans and druids. Bring the level 60 character who can continue the quest. The documented route begins with Twisted Bough of the World Tree from Nythus the Dreambound. Check the group’s loot agreement in Olympus channels before reserving materials around a possible drop.",
      uncertainty,
      "The journal also records a possible charging step at Sylvestris. Treat that as an open question. A character with the branch can check the active quest objective and any usable effect there. Do not delay a pull or divert a healer for an unconfirmed trigger."),
    pull("Nythus the Dreambound"),
    section("Take the branch out of the raid",
      "Equip the branch, then find Noruu by the Mount Hyjal inn. For Saturated Power, plan a dive near 74.4, 36.4 in the lake beneath Nordrassil. Check your breath bar during the descent. Surface for another attempt before it becomes unsafe to return. Confirm your seed objective before leaving.",
      "In the Stormrage Barrow Dens, speak to Elaren Stargrove. During Communing with Dreamers, target a sleeping druid and inspect the staff’s usable effect. If progress stalls, check the selected friendly target, staff slot and remaining objective rather than continuing to use the effect on the same druid.",
      "Check Zavirax’s dialogue. For The Book Thief, inspect the spore effects before trying to interact with the imp. Bring help for a dispel your character cannot provide. Return with the book and check Make a Deal for the ritual notes. Keep a copy of the actual requirements in your group’s planning notes."),
    section("Coordinate six crafts",
      "Check the faction supply camp for profession letters. Start with crafters at skill 300. Record who holds each letter, whether the recipe is learned, which component is missing and where that character must stand to craft. Inspect binding rules before gathering on an alternate character.",
      "The following six pairings are reported reagent leads. Confirm the ingredient in each crafter’s log before forming a group. The tactical notes cover travelling with a group through that dungeon. They make no claim about a particular boss dropping the component."),
    ...stops.map(([job,area,item])=>section(job+" · "+area,"Look for "+item+".",calls[area])),
    section("Before attempting the ritual",
      "If your current quest is Undying Leaves, inspect the active objectives again after completing each craft. Keep any irreplaceable quest item until the next objective explicitly calls for it. Archimonde’s Fall, the vessel placements and the Wild King finish are leads from game data. Their sequence remains unresolved.",
      "For a possible solo challenge, set up friendly targeting, an instant heal and a mana recovery option before entering. Record which friendly unit took damage first, what interrupted your cast and which effect was removable. For the raid return, agree how to keep the quest holder within reach of the group during transitions."),
    pull("The Wild King")
  ],[journal,plans,"https://www.wowhead.com/forever/guide/raids/taldramir-the-whispering-wood-legendary-walkthrough"],uncertainty);
}

function overview(path) {
  const entry = /first-dungeon/.test(path);
  const max = /endgame|level-60/.test(path);
  const quest = /quest/.test(path);
  const wantRaids = /raid|endgame|level-60/.test(path);
  const dungeons = !wantRaids || /dungeon|level-60/.test(path);
  const sections = [];
  const selected = dungeonGuides.filter(d=>{
    const low = Number(d.summary.match(/level (\d+)/)?.[1]);
    return entry ? low <=18 : max ? low>=52 : true;
  });
  if (dungeons) {
    sections.push(section("Choose a run for your group",
      "Start with the lowest-level character. Use the suggested bands below to choose a route, then check the specific quests that player can pick up. Some groups can manage the entrance long before they can manage the final boss. Decide in advance where to turn around.",
      "For a first run from Ironforge, gather above the Hall of Thanes and work through the first room as a group. From Orgrimmar, take the near side of Ragefire Chasm slowly and learn to place the tank with solid ground behind them. Both runs reward stopping before a patrol reaches the healer.",
      "A quest run benefits from one player tracking missed items at each branch. A farming run needs a clear reset point. For a long wing, agree whether the group wants the key, a single target or a full clear before anyone travels."));
    if (entry) {
      for (const d of selected) sections.push(...wingSections(d,false).slice(0,6).map(s=>section(d.title+" · "+s.title,...s.steps)));
    }
    sections.push(...chunks("Dungeon choices by suggested starting level",selected.map(d=>d.title+" — "+d.summary+" "+expeditionNotes359[d.title][0].steps[0]),6));
    if (quest) sections.push(...chunks("Quest planning by wing",selected.map(d=>{
      const [,ids] = wingData[keyFor(d)];
      return d.title+" — "+ids.map(i=>questLeads[i][0]+" #"+i).join(" · ");
    }),5));
    if (quest) for(const d of selected){
      const [,ids] = wingData[keyFor(d)];
      if(!ids.length)continue;
      sections.push({
        title:d.title+" · pickups, objectives and returns",
        steps:["Match the quest ID and faction before taking a detour. The level is the recorded pickup minimum. A dash indicates a field absent from the local index. Check the active objective for your character, especially if the same NPC offers several versions."],
        columns:["Quest","Minimum","Faction or class","Start","Objectives","Return"],
        rows:ids.map(id=>{
          const [title,min,limit,start,end,targets]=questLeads[id];
          return [title+" #"+id,min||"—",limit||"—",start||"—",targets||"—",end||"—"];
        })
      });
    }
  }
  if (wantRaids) {
    sections.push(section("Pick a destination",
      "Ten players can work on Barrow Deeps, twenty can tackle Hyjal Summit and forty can take on Onyxia. Decide which problems you want to solve. Barrow groups can start collecting shards before the prison opens. Hyjal needs coordinated movement across three branches. Onyxia needs a completed amulet on every attendee.",
      "Confirm your team and date in Olympus channels. If you are filling in, check your existing raid ID with the organizer before zoning in. Agree who will speak for tank changes, interrupt gaps and healer coverage."));
    for (const title of ["The Barrow Deeps","Hyjal Summit","Onyxia’s Lair"]) {
      const d = byName.get(title);
      sections.push(section(title, ...d.sections[0].steps, ...expeditionNotes359[title][0].steps));
      sections.push(section(title + " · calls to rehearse", ...d.sections.slice(1).map(s=>s.title+" — "+s.steps[0])));
    }
  }
  return complete(entry ? "Your first dungeon" : max ? "Plan a level 60 route" : quest ? "Dungeon quest planner" : wantRaids ? "Raid planning for Forever" : "Choose a dungeon",sections,[journal,atlas,plans]);
}

function legacy(g, id) {
  const name = g.title?.replace(/^WoW Forever /i,"").replace(/ (?:raid|dungeon) guide.*/i,"");
  if (!name) return null;
  const raid = /raid guide/i.test(g.title);
  const plan = overview(raid ? "raids" : "endgame-dungeons");
  const explanation = "Map " + id + " is indexed as " + name + ". A database entry alone does not establish a playable Forever entrance, boss sequence or loot table. Check the current instance list and your own quest phase before assembling a group.";
  return complete(name+" · availability and alternatives",
    [section("Before you organize a group",explanation,
      "If you are looking for a particular item, compare its exact ID and current source with your client’s journal before travelling. Avoid spending materials or using a saved raid on the strength of a map name alone. The following alternatives are different destinations that have documented routes."),...plan.sections],
    plan.basis,explanation);
}

function baseGuide(g, detail) {
  const path = g.url.split(/[?#]/,1)[0].replace(/\/+$/,"").toLowerCase();
  const last = path.split("/").at(-1);
  if (last==="taldramir-the-whispering-wood-legendary-walkthrough") return taldramir();
  if (last==="hyjal-postal-satchel") return postalRun();
  if (last.startsWith("guardians-of-hyjal-")) return guardians();
  if (last.startsWith("tarnished-undermine-real")) return realCircuit();
  if (last.startsWith("all-wow-forever-phase-1-raid-loot-")) return phaseOne();
  if (path.includes("/guides/dungeon-quest-chains/") && Object.hasOwn(chainIds,last)) return questGuide(last,g);
  if (/dungeon-set-2-quests|tier-0-?5-(?:quest-chain|dungeon-set)|dungeon-tier-sets/.test(last)) return questGuide(splitKey,g);
  if (/onyxia.*attunement/.test(last)) return attune(last);
  if (last.includes("seal-of-ascension")) return dungeonBook([byName.get("Lower Blackrock Spire"),byName.get("Upper Blackrock Spire")],true);
  if (/^(?:raid-overview|raids|leader|raids-overview-hub-dates-locations|wow-forever-raids-a-look-at-barrow-deeps-hyjal-summit-and-onyxias-lair|dungeons|dungeons-overview|dungeons-overview-locations-details|every-dungeon-quest-location|dungeon-quests|dungeon-quest-chains|first-dungeon|endgame-dungeons|dungeon-raid-map|wow-forever-dungeons-raids|wow-forever-dungeon-xp-explained-and-all-dungeons-by-level|what-to-do-at-level-60)$/.test(last)) return overview(last);
  if (last.includes("pre-raid") || path.includes("/raids/class/") || /(?:tier-1-set|class-guide)/.test(last)) return null;
  const focus = [...partition].find(([key])=>last===key || last.startsWith(key+"-boss-") ||
    (key==="the-wild-king" && last.startsWith("wild-king-")) ||
    (key==="sylvestris-dusksong" && last.startsWith(key+"-stormwraith-")))?.[1];
  if (focus) return raidBook(focus.book,focus,false,false);
  const leader=path.includes("/raids/leader/");
  const loot=/rewards-loot|and-loot/.test(last);
  const map=path.match(/\/dungeon\/(\d+)-/);
  const slugPart = last.replace(/^\d+-/,"");
  if (/^(?:the-)?barrow-deeps(?:-|$)|unlock-the-final-three-bosses-for-the-barrow-deeps/.test(slugPart) || path.includes("/raids/barrow-deeps/")) return raidBook("The Barrow Deeps",null,loot,leader);
  if (/^hyjal-summit(?:-|$)/.test(slugPart) || path.includes("/raids/hyjal-summit/")) return raidBook("Hyjal Summit",null,loot,leader);
  if (/^onyxias-lair(?:-|$)/.test(slugPart)) return raidBook("Onyxia’s Lair",null,loot,leader);
  const wings = resolveWings(last);
  if (wings.length) return dungeonBook(wings,last.includes("quest"));
  if (map) return legacy(g,map[1]);
  return null;
}


import {supplementInstances} from "./handbook-instances360-lookups.js";
const index360=[
  {name:"Hyjal Summit",entries:routes.map(x=>x[0])},
  {name:"The Barrow Deeps",entries:cave.map(x=>x[0]).concat(lateNames)},
  {name:"Onyxia’s Lair",entries:["Onyxia"]}
];
export function instanceGuide(g,detail,db) {
  const book=baseGuide(g,detail);
  if(!book)return null;
  const last=g.url.split(/[?#]/,1)[0].replace(/\/+$/,"").split("/").at(-1);
  const topic=book.title.split(" · ")[0];
  const focus=[...partition.values()].find(x=>x.boss===topic);
  const raids=index360.filter(x=>x.name===topic||x.name===focus?.book||topic==="Phase one");
  const wings=resolveWings(last);
  const first=dungeonGuides.filter(d=>Number(d.summary.match(/level (\d+)/)?.[1])<=18);
  const nearby=last==="hyjal-postal-satchel"?["Winterspring"]:null;
  if(topic==="Drakefire Amulet")wings.push(byName.get("Upper Blackrock Spire"));
  if(last.startsWith("tarnished-undermine"))wings.push(byName.get("Scholomance"));
  const mapId=last.match(/^(\d+)-/)?.[1];
  if(mapId && Object.hasOwn(mapFacts,mapId) && g.url===mapFacts[mapId].url) {
    const report=mapSections(mapFacts[mapId],mapId,db,book.title.endsWith("availability and alternatives"));
    book.sections.splice(1,0,...report);
    book.basis.push(g.url);
  }
  return supplementInstances(book,g,db,{wings,raids,chain:topic==="Dungeon Set 2"?chainIds[splitKey]:null,first,focus:focus?.boss,nearby,starts:d=>wingData[keyFor(d)][1],connected:{spire:byName.get("Upper Blackrock Spire"),hold:byName.get("Blackmaw Hold")}});
}
