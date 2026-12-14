// A player chooses a destination once. The same guide covers its entrances,
// bosses and associated quest chains, regardless of the source language.
// Keep the index independent of the large item and quest tables.
import {guideInstances358} from "../guide-instances358.js";

const key = name => name.toLowerCase().replace(/['’]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const wings = new Map([
  ["Scarlet Monastery", "Suggested level 30–46 · Tirisfal Glades. Decide among Graveyard, Library, Armory and Cathedral by quest, level and access to the Scarlet Key."],
  ["Blackrock Spire", "Suggested level 57–60 · Blackrock Mountain. Collect the Seal pieces in Lower Spire or take a key holder to the Rookery, arena and General in Upper Spire."],
  ["Dire Maul", "Suggested level 58–60 · Feralas. Chase Pusillin in East, break the prison seal in West or plan a North tribute run."],
  ["Stratholme", "Suggested level 58–60 · Eastern Plaguelands. Match your gate to the Living or Undead route before you summon the party."]
]);
const encounters = {
  "Hyjal Summit": ["Bandalar","Old Gloomlurker","Gharalis the Abyssal","Kathris the Haunted","Anara Chillwind","Elder Minderel","Tracker Stillwind","Ancient of Decay","Time-Lost Battalion","Sylvestris Dusksong","Council of Thorns","Nythus the Dreambound","The Wild King"],
  "The Barrow Deeps": ["Chillhowl","Amethrax","Elder Tangleclaw","Khalith the Dreadspinner","Well of Sorrow","Ravus and Darlissa","Del’lynar Songwood","Sonya Darkhallow"],
  "Onyxia’s Lair": ["Onyxia"]
};
const extras = {
  "Hyjal Summit":["Stormwraith","Ala’ro","Taldramir","Reeking Miasma","Soul Rip"],
  "The Barrow Deeps":["Vord’anaar Prison","Broodweaver Arrax","Corrupted Gemstone"],
  "Blackrock Spire":["Blackrock Spire Lower","Blackrock Spire Upper","Kibler","Worg Pup"],
  "The Stockade":["Bazil Thredd","Hamhock","Dextren Ward"],
  "Wailing Caverns":["Druid of the Fang","Slumber","Pythas"],
  "Scarlet Monastery":["SM","SM Graveyard","SM Library","SM Armory","SM Cathedral"]
};
const topics = new Map();
const byWalk = new Map();
const byEncounter = new Map();
for (const walk of guideInstances358) {
  const title = [...wings.keys()].find(name=>walk.title.includes(name)) || walk.title;
  const category = walk.category==="Raids" ? "raid" : "dungeon";
  const slug = category+"/"+key(title);
  if (!topics.has(slug)) {
    const bosses = encounters[title] || [];
    topics.set(slug,{slug,title,summary:wings.get(title)||walk.summary,keywords:[...bosses,...(extras[title]||[])],walks:[]});
    for (const boss of bosses) byEncounter.set(key(boss).replace(/^the-/,""),slug);
  }
  const topic = topics.get(slug);
  topic.walks.push(key(walk.title));
  topic.keywords = [...new Set([...topic.keywords,walk.title,...walk.tags])];
  byWalk.set(walk.title,slug);
}
export const instanceTopics = [...topics.values()];

// Use the dungeon leg actually in the quest chain, not the zone of its
// final hand-in. Some quest names are reused by other kinds of records.
// Forever Atlas quest IDs cross-checked against wingData and chainIds.
const questStops = new Map();
for (const [wing,quests] of [
  ["The Deadmines","red-silk-bandanas"],
  ["The Stockade","an-audience-with-the-king"],
  ["Wailing Caverns","leaders-of-the-fang"],
  ["Ragefire Chasm","hidden-enemies"],
  ["Scarlet Monastery · Cathedral","in-the-name-of-the-light"],
  ["Scarlet Monastery · Library","mages-wand final-passage"],
  ["Sunken Temple","the-green-drake a-better-ingredient blood-of-morphaz destroy-morphaz the-azure-key voodoo-feathers into-the-depths into-the-temple-of-atalhakkar in-eranikus-own-words"],
  ["Gnomeregan","gnome-improvement gnomer-gooooone noggs-ring-redo more-sparklematic-action more-sparklematic-action-gnomeregan the-only-cure-is-more-green-glow"],
  ["Uldaman","replacement-phial restoring-the-necklace necklace-recovery-take-3 the-lost-tablets-of-will a-future-task badlands-reagent-run-ii celestial-power agmonds-fate forbidden-knowledge"],
  ["Zul’Farrak","saving-sharpbeak venom-to-the-undercity"],
  ["Scholomance","dawns-gambit the-lich-ras-frostwhisper judgment-and-redemption"],
  ["Dire Maul · West","dreadsteed-of-xoroth libram-of-focus manna-enriched-horse-feed"],
  ["Blackrock Depths","a-taste-of-flame operation-death-to-angerforge the-rise-of-the-machines the-princess-saved the-princesss-surprise"],
  ["Lower Blackrock Spire","bijous-reconnaissance-report maxwells-mission"],
  ["Upper Blackrock Spire","delivery-to-ridgewell breastplate-of-the-chromatic-flight"],
  ["Stratholme · Undead side","ramstein the-argent-hold"],
  ["Stratholme · Living side","in-dreams"]
]) {
  for (const quest of quests.split(" ")) questStops.set(quest,wing);
}
export function questWing363(quest) {
  return questStops.get(quest);
}

// The publisher paths retain the same last segment across locales. Limit
// matching to a single named destination. Multi-raid comparisons, class gear,
// zone guides and legacy map records must not create extra instance editions.
const destinations = new Map(instanceTopics.map(t=>[key(t.title).replace(/^the-/,""),t.slug]));
const aliases = [
  [/^ruins-of-lorderon/,"ruins-of-lordaeron"],
  [/^rage-fire-chasm/,"ragefire-chasm"],
  [/^black-fathom-deeps/,"blackfathom-deeps"],
  [/^shadow-fang-keep/,"shadowfang-keep"],
  [/^stormwind-stockade/,"stockade"],
  [/^razerfen-kraul/,"razorfen-kraul"],
  [/^krol-dok-stronghold/,"kroldok-stronghold"],
  [/^zul-?far{1,2}ak/,"zulfarrak"],
  [/^alcaz-island(?:-prison)?/,"alcaz-prison"],
  [/^temple-of-atalhakkar/,"sunken-temple"],
  [/^(?:lower|upper)-blackrock-spire/,"blackrock-spire"],
  [/^shaper-s-terrace/,"shapers-terrace"]
];
export function instanceSlug(g) {
  const path = g?.url?.split(/[?#]/,1)[0].toLowerCase().replace(/\/+$/,"");
  if (!path) return null;
  const last = path.split("/").at(-1);
  if (path.includes("/guides/dungeon-quest-chains/")) {
    if (/^(the-journey-has-just-begun(-blackrock-spire)?|the-forging-of-quelserrar)$/.test(last)) return "raid/onyxias-lair";
    return byWalk.get(questWing363(last)) || null;
  }
  if (path.includes("/raids/class/") || /pre-?raid|class-guide|tier-1-set/.test(last)) return null;
  if (path.includes("/raids/hyjal-summit/") || last==="taldramir-the-whispering-wood-legendary-walkthrough") return "raid/hyjal-summit";
  if (path.includes("/raids/barrow-deeps/") || last.includes("unlock-the-final-three-bosses-for-the-barrow-deeps")) return "raid/the-barrow-deeps";
  if (last.includes("seal-of-ascension")) return "dungeon/blackrock-spire";
  if (last==="dalaran-secret-boss") return "dungeon/city-of-dalaran";
  if (last==="umbrinoth-boss-guide") return "raid/the-barrow-deeps"; // unconfirmed spell note only
  let name = last.replace(/^\d+-/,"").replace(/^full-quest-guide-for-/,"").replace(/^the-/,"");
  const encounter = byEncounter.get(name.replace(/-boss-guide.*$/,"").replace(/-stormwraith$/,""));
  if (encounter) return encounter;
  if (name==="onyxia-attunement" || name.startsWith("onyxia-attunement-")) return "raid/onyxias-lair";
  for (const [pattern,replacement] of aliases) name = name.replace(pattern,replacement);
  for (const [stem,slug] of destinations) {
    if (name===stem || name.startsWith(stem+"-")) return slug;
  }
  return null;
}

// Decision points checked against the associated Forever articles. Group
// assignments and examples are practice suggestions. Keep the original URLs
// with the corresponding records in the guide credits.
const chapter = (title,...steps) => ({title,steps});
const plans = new Map([
  ["dungeon/wailing-caverns",[
    // Mobalytics · wailing-caverns-dungeon-guide
    chapter("Who stops the Druid of the Fang?",
      "Mark the first Druid of the Fang before the pull. Give one player Druid’s Slumber and another Healing Touch. If there is only one interrupt available, let a manageable Lightning Bolt land. A sleep on the healer can cost up to fifteen seconds of healing.",
      "Keep a second druid controlled away from incidental damage. If the first interrupter falls asleep, the backup takes the next sleep cast. A Shaman can place Tremor Totem within reach of the affected party. Allow time for its pulse before assuming the healer is free.",
      "At Lord Pythas, use the same priority for Sleep and Healing Touch. Keep the backup outside the immediate melee cluster if their interrupt has the range. Check that someone can still stop a heal after Thunder Clap.")
  ]],
  ["dungeon/the-stockade",[
    // Mobalytics · the-stockade-dungeon-guide
    chapter("East corridor · Hamhock and Bazil Thredd",
      "Before entering Hamhock’s room, mark his two prisoners separately. Control one if possible, let the tank secure the pair still moving and focus the loose prisoner. Stand far enough apart to limit Chain Lightning jumps. If Bloodlust starts while both prisoners are active, use a stun to give the healer room to catch up.",
      "Clear the side rooms on the approach to Bazil. Put the healer where they can see the tank without standing beside him. Smoke Bomb can stun nearby players for four seconds. Top up the tank before the stun and watch who Bazil turns toward. A damage dealer who draws him should move along the cleared corridor toward the tank’s reach.",
      "If Smoke Bomb catches the healer every time, change the healer’s starting position before the next pull. If the healer is free and the tank still falls, move a defensive earlier so it covers the stun.")
  ]],
  ["dungeon/blackrock-spire",[
    // Forever Atlas quest records 4729, 4735, 4862 and Mobalytics · upper-blackrock-spire-guide
    chapter("Lower or Upper · check what is in your bag",
      "For Kibler’s Exotic Pets (#4729), visit Kibler near 65.9, 21.9 in the Burning Steppes. Bring the Empty Worg Pup Cage. Tell the party you need Lower Blackrock Spire before everyone follows the Seal holder upstairs. Ask the group to hold area attacks long enough to target a Bloodaxe Worg Pup and use the cage. Confirm a Caged Worg Pup before heading back to Kibler.",
      "Compare the two egg quests at Flame Crest. Tinkee’s Egg Collection (#4735) asks for Rookery Eggs in Upper Spire. Kibler’s En-Ay-Es-Tee-Why (#4862) tracks Spire Spider Eggs. Read the item names in your log before organizing an egg run. One counter moving leaves the other objective open.",
      "For a Drakefire Amulet run, name the character on the blood step before entering Upper Spire. A pet detour, an arena stop for Rend and a run to General Drakkisath all have different endpoints. Agree on the last stop before the first pull.")
  ]],
  ["dungeon/scarlet-monastery",[
    chapter("Pick the next portal",
      "If someone needs Vorrel or a crypt rare, start in Graveyard. A party working on the four leaders can start in Library instead. Confirm Loksey credit, defeat Doan and check the chest for the Scarlet Key while everyone is still in the room.",
      "With the key holder present, take Armory for Herod. Check quest credit after the trainees, then regroup outside for Cathedral. If everyone already has Herod and Loksey, take the key straight to Cathedral for Mograine and Whitemane.",
      "If a player sees only three leaders complete at the end, read the missing name before resetting anything. A missing Loksey takes you back to Library even if that player already owns a key.")
  ]],
  ["dungeon/dire-maul",[
    chapter("Choose a wing before committing supplies",
      "If no one can open the other wings, make East the first stop and follow Pusillin for the Crescent Key. Check which key holder will stay. A player leaving with the only key can change the rest of the evening.",
      "For Immol’thar, take West and keep a five-pylon checklist. For the Gordok tribute chest, take North with the trap parts and a suit plan. Someone farming a guard’s personal loot needs a separate clear if that guard must survive the tribute route.",
      "If the suit is missing, check the group’s materials for Knot before freeing him. If the trap components are missing too, agree to resupply or change to a normal clear before engaging the first guard.")
  ]],
  ["dungeon/stratholme",[
    chapter("Two gates, two different finish lines",
      "A party hunting Balnazzar and working on The Archivist should meet at the main gate for the Living side. For the ziggurats and Baron Rivendare, meet by the service entrance and identify the player who can open it.",
      "Before starting a timed Baron objective, finish the supply check and confirm that the whole group is on the correct step. Keep crate searches off the critical route if time is tight. A party that also needs the Scarlet route should agree on a separate leg so neither objective is abandoned halfway through.")
  ]],
  ["raid/hyjal-summit",[
    // Method · Gharalis and Kathris. Mobalytics · Gharalis, Elder Minderel.
    chapter("Gharalis · keep the water usable",
      "Leave two short gaps between the group and the water. Stand to the sides of the gaps so Rotting Spit lands away from the exits. Its three projectiles can leave acid in place for about forty seconds. If one gap closes, move the next group of runners toward the other before the next cast.",
      "Reeking Miasma slows three players and hurts nearby allies. Take separate paths, dip into the lake and look for the debuff to disappear before crossing back through the group. If the active tank gets it, confirm the swap before stepping into the water.",
      "Boiling Scream can keep ticking every two seconds for thirty seconds. Plan sustained healing through it. During a Miasma overlap, one healer follows the runners while another keeps the previous tank alive through the bleed from the bite. A successful handoff does not stop the bleeding."),
    chapter("Gharalis · decide when to spend burst damage",
      "The apparition in the lake fight and the later Kathris encounter have different jobs. At the lake, a tank catches Kathris near the corpse and everyone else gets roughly thirty seconds to push her to 40%. Keep the center clear as the last part of Gharalis’s health runs out.",
      "If she reaches the corpse first, the boss returns at full health with Unstable Possession. He deals 5% more damage and takes 20% more. Prepare extra protection for the next tank hit and expect a shorter burn through his health. Save long cooldowns that would still be unavailable when Kathris reappears."),
    chapter("Kathris · decide who covers a failed stop",
      "In her own chamber, call the next Shriek interrupter while the tanks exchange Shrouding Bolt. If a tank is on interrupt duty and must move, the backup confirms before the cast. When a missed Shriek is about to silence the healers, use available protection early enough to cover six seconds.",
      "At each Soul Rip wave, have a player call the nearest ghost and a second player watch the outside edge. Stuns buy time here. A slow will not hold the ghosts. Spend the first stun on an early arrival if needed, then use the area stun where the remaining paths meet.",
      "If the first ghost keeps slipping through, inspect where its player was standing five seconds before the spawn. Move that player toward the next drop area earlier. Shortening the run to the drop allows more distance between the new ghost and Kathris."),
    chapter("Elder Minderel · control the phase change",
      "Separate the huntresses by about thirty yards. At half health a huntress begins casting Lunar Rage. Step away from the pulse and transfer damage to the other huntress. Finish the first when it is safe to return. Assign someone to slow and kite the Druid of the Claw clear of the healers while ranged players watch for Druids of the Talon.",
      "Bringing Ala’ro to full triggers the second phase. Keep Ala’ro alive, count healing spells still ticking and let one healer finish only after both huntresses are down. If Minderel wakes early, call which huntress is still active and free a tank to collect the boss.",
      "Watch where Minderel faces for Cyclone. Leave the line open for its return trip. Move the boss off that line after the cast so melee can follow him safely. The tank collecting adds must also be ready to taunt when Faerie Fire cuts the active tank’s armor.",
      "Give Prismatic Affliction to a curse remover. Its ten-second window can overlap Moonfire damage. Keep healing the Moonfire targets while the removal team checks all four curses. Use Ala’ro’s stun window to clear loose enemies if they are reaching healers.")
  ]]
]);

export function instancePlan(slug) {
  return (plans.get(slug)||[]).map(({title,steps})=>({title,steps:[...steps]}));
}
