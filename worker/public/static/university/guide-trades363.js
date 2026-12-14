// One destination for every edition of a subject. Paths are stable across
// translations. Matching titles would confuse dungeon wings with playable races.
const professions = ["alchemy", "blacksmithing", "cooking", "enchanting", "engineering", "first-aid",
  "fishing", "herbalism", "leatherworking", "mining", "skinning", "tailoring"];

const specialties = [
  [/^(?:armorsmith-specialization|weaponsmith-specialization|master-forge)$/, "blacksmithing"],
  [/^fermenter$/, "alchemy"],
  [/^(?:disenchanting(?:-guide)?|arcane-forge)$/, "enchanting"],
  [/^anarchists-workbench$/, "engineering"],
  [/^molten-foundry$/, "mining"],
  [/^iron-oven$/, "cooking"],
  [/^(?:tanning-rack|sewing-machine)$/, "leatherworking"],
  [/^(?:spinning-wheel|loom)$|moonwell|early-bags|cloth-farming/, "tailoring"],
  [/leather-farming/, "skinning"],
  [/^(?:how-to-fish|qixiang-qiyu)$/, "fishing"],
  [/^zhigejia$/, "leatherworking", "tailoring"]
];

export function tradeSlugs(g) {
  if (typeof g?.url !== "string") return [];
  const path = g.url.split(/[?#]/, 1)[0].toLowerCase().replace(/\/+$/, "");
  const leaf = path.slice(path.lastIndexOf("/") + 1);
  // Class-first guides, even a named race/class pairing, stay in the class book.
  const race = leaf.match(/^(?:race-|wow-forever-)?(?:high-order-|windshaper-)?(dwarf|human|gnome|night-elf|skyborne|orc|tauren|troll|undead)(?:-race-guide|-race-overview|-racials)?$/);
  if (race) return ["race/" + race[1]];
  if (leaf.startsWith("zephras-isle-")) return ["race/skyborne"];
  if (leaf === "fishing-and-cooking-leveling-guide" || leaf.includes("whimsyfin"))
    return ["profession/fishing", "profession/cooking"];
  const related = specialties.find(([re]) => re.test(leaf));
  if (related) return related.slice(1).map(id => "profession/" + id);
  const topic = path.split("/").slice(-2).join("-");
  return professions.filter(id => ("-" + topic + "-").includes("-" + id + "-")).map(id => "profession/" + id);
}

// The original courses cover the Alliance. The Horde's Windshaper and the
// Alliance's High Order share one Skyborne guide with separate departure routes.
export const additionalRaces = [
  {slug: "race/orc", title: "Orc",
    summary: "Pair a Durotar quest circuit with a plan for Blood Fury, pet damage and curse removal.",
    keywords: ["Horde", "Durotar", "Valley of Trials", "Blood Fury", "Shatter Curse", "Command", "Hardiness"], walks: []},
  {slug: "race/tauren", title: "Tauren",
    summary: "Travel from Camp Narache to Bloodhoof Village and use War Stomp, Plainsrunning and Cultivation.",
    keywords: ["Horde", "Mulgore", "Camp Narache", "War Stomp", "Plainsrunning", "Endurance", "Cultivation"], walks: []},
  {slug: "race/troll", title: "Troll",
    summary: "Reach Sen’jin Village, time Berserking for a full cast window and find a safe place to recover.",
    keywords: ["Horde", "Darkspear", "Durotar", "Valley of Trials", "Sen’jin", "Berserking", "Rapid Regeneration", "Beast Slaying"], walks: []},
  {slug: "race/undead", title: "Undead",
    summary: "Follow the Forsaken from Deathknell to Brill, manage control effects and recover between pulls.",
    keywords: ["Horde", "Forsaken", "Deathknell", "Tirisfal Glades", "Brill", "Cannibalize", "Will of the Forsaken", "Touch of the Grave"], walks: []}
];

const chapter = (title, ...steps) => ({title, steps});

// Batch sizes budget materials, not guaranteed skill gains. Recomputed from
// handbook-craft360-data spell inputs and product yields, including intermediates.
const plans = {
  "profession/alchemy": [
    chapter("From the first vial to a choice at 130",
      "Make Elixir of Minor Defense while Silverleaf and Peacebloom are plentiful. At 50 skill and level 10, stop for Journeyman. When Defense turns yellow at 55, swap Silverleaf for Mageroyal to make Minor Mana Potion. Both recipes use one of each herb and an Empty Vial.",
      "Around 65, check whether you know Elixir of Minor Fortitude. It needs two Earthroot, one Peacebloom and one Empty Vial. Try ten at a time through 80, then judge the last few attempts to 90 by cost. If you lack the recipe, compare the cost of learning it with a few more Minor Mana Potions before buying Earthroot.",
      "At about 90 skill, price ten Elixirs of Wisdom. Ten Mageroyal, twenty Briarthorn and ten Empty Vials cover the batch. A tailor needs one elixir for each pair of Gloves of Meditation. Ask how many pairs they want before selling the rest.",
      "Near 120, Lesser Mana Potion trades the two Briarthorn in each craft for one Stranglekelp. Reserve ten of the kelp if you want ten attempts. At 125 skill and character level 20, visit Ainethil in Darnassus or Doctor Herbert Halsey in Undercity for Expert before the cap at 150.",
      "Around 130, compare another stack of Lesser Mana Potions with making Fire Oil. Twenty oil crafts consume forty Firefin Snapper and twenty Empty Vials. At two oils per craft that leaves forty oils. Fifteen Elixirs of Fire Power around 150 use thirty of them, fifteen Kingsblood and fifteen Leaded Vials. Sell the ten spare oils or set them aside for another five elixirs.",
      "If fish cost too much, skip both parts of the oil route. Lesser Mana Potion turns yellow at 145. Watch the cost per skill point before ordering more kelp. Switch to Mana Potion as soon as you have a suitable order and the recipe. It still uses kelp but now needs Kingsblood and a Leaded Vial."),
    chapter("Plan the last vendor stop before 300",
      "For the 190s, check Glyx Brewright in Stranglethorn or Alchemist Pestlezugg in Tanaris for Recipe #6057 on the alchemist. Inspect its binding before paying. Each Nature Protection Potion takes one Liferoot, one Stranglekelp and one Leaded Vial. If the recipe is missing, compare the cost of a Greater Mana Potion using Khadgar’s Whisker and Goldthorn.",
      "At 200 and level 35, plan an Artisan visit before 225. Head to Kylanna Windwhisper at Feathermoon Stronghold on Alliance or Rogvar at Stonard on Horde. If your Nature Protection recipe still awards points, it can take you toward 230. Compare it with Draught of Detect Undead once you can train it. Each attempt takes one Arthas’ Tears and one Crystal Vial. It turns yellow at 245.",
      "For Superior Mana Potion, check Ulthir in Darnassus near 56, 24 or Algernon in Undercity near 52, 75 for recipe #13477. At 260 each craft needs two Sungrass, two Blindweed and one Crystal Vial. Twelve of each herb will cover just six attempts. Reprice the order when it turns yellow at 275. If you know Greater Arcane Elixir, you can switch at 285 for three Dreamfoil, one Mountain Silversage and one Crystal Vial per craft.",
      "Check the recipe book before buying Dreamfoil. If you know Greater Nature Protection Potion at 290, pair one Dreamfoil with one Elemental Earth and a Crystal Vial per attempt. At 295, five Major Mana Potions take fifteen Dreamfoil, ten Icecap and five Crystal Vials. Keep those stacks separate if the mana order matters more than the protection potions.")
  ],
  "profession/blacksmithing": [
    chapter("Decide whether to buy the seven Armorsmith pieces",
      "Check The Art of the Armorsmith at level 40 with Blacksmithing 200. In Ironforge speak with Grumnus Steelshaper after choosing armor with Myolor. In Orgrimmar start with Krathok Moltenfist and find Okothos Ironrager. Match the quest names carefully. Heavy Mithril pieces will be useful earlier in the chain, but the capital asks for Ornate Mithril.",
      "Get a quote for four Ornate Mithril Helms, two pairs of Ornate Mithril Boots and one Ornate Mithril Breastplate. If the objective allows deliveries from another smith, you can finish with those seven items. The purchase leaves you without the plans. Make the longer journey if you want to sell the same pieces later.",
      "If you already know all three recipes, the final seven pieces alone cost 108 Mithril Bars, 18 Truesilver Bars, seven Solid Grinding Stones, four Black Pearls, two Aquamarine, eight Thick Leather and one Heart of Fire. A supplier who quotes for the finished pieces should leave out the cost of unlocking the plans."),
    chapter("Learn the Ornate Mithril plans in three stages",
      "Plan for level 40 and Blacksmithing 210 for this chain. Some routes suggest starting at 185, but quests #2758 and #2756 list 210. Verify the offer before making the first piece. Alliance smiths can take six Golden Scale Bracers to Hank the Hammer in Stormwind for The Origins of Smithing. Budget 30 Steel Bars and twelve Heavy Grinding Stones. For The Old Ways in Orgrimmar, Aturk the Anvil wants four Steel Breastplates and four Steel Plate Helms. That costs 120 Steel Bars, twelve Heavy Grinding Stones and four Solid Grinding Stones.",
      "Take Hank’s referral or ask Ox in Orgrimmar for Booty Bay or Bust! Find McGavan near 29, 75 on the Stranglethorn map. While in Booty Bay check Brikk Keencraft for the Mithril Coif, Heavy Mithril Boots and Heavy Mithril Breastplate. Plan for skill 210 by the time you reach Gadgetzan.",
      "Go to Galvan the Ancient near 51, 20 in Stranglethorn. Separate three lots of forty Mithril Bars. Add forty Iron Bars for the pants plan, four Citrine for the shoulder plan and five Truesilver Bars for the gloves plan. Check for all three plans before taking Galvan’s Finest Pupil to Tanaris.",
      "At the Gadgetzan forge find Trenton Lighthammer near 51, 29. Give him two Mithril Coifs with one pair of Ornate Mithril Shoulders, two pairs of Heavy Mithril Boots with Ornate Mithril Pants, and two Heavy Mithril Breastplates with Ornate Mithril Gloves. Check the reward for each assignment before leaving.",
      "The Mithril split gives you a quick inventory check. Galvan takes 120 bars, Trenton’s nine items consume 114, and the capital delivery takes 108. Those 342 bars cover the entire route if you make everything yourself. Subtract any pieces you already own before shopping.")
  ],
  "profession/engineering": [
    chapter("Pack tools before spending the last copper",
      "Buy a Blacksmith Hammer before going to the anvil. Around Engineering 50, put six Copper Bars toward one Arclight Spanner and keep it with your tools. If you are level 10, check for Journeyman training on the same visit.",
      "To add a Reagent Bot from raw stock, make one Handful of Copper Bolts from one more bar and a Copper Tube from two bars and a Weak Flux. Nine bars and one flux cover both the Spanner and the bot. Subtract any completed parts first. Spare bolts can go into a Copper Modulator instead of another tool.",
      "For the camping Repair Bot, check blueprint #273092 at 140. Two Whirring Bronze Gizmos and one Bronze Tube together require six Bronze Bars, two Wool Cloth and one Weak Flux. Pack one Heavy Leather for assembly. If you smelt the bronze yourself, three pairs of Copper and Tin Bars give the six bars."),
    chapter("Choose the right bot for the trip",
      "Look for the camp placement requirement on Repair Bot before promising repairs. Field Repair Bot 74A is a separate skill 300 schematic. Check for twelve Thorium Bars, four Rugged Leather, one Fused Wiring and one each of Elemental Earth and Elemental Fire.",
      "Ask where the group expects to repair and who carries the device. If there will be no usable camp at that stop, settle on another repair point before departure. Save the Heavy Leather and bronze parts for the next camp.")
  ],
  "profession/tailoring": [
    chapter("Stretch the wool supply from 55 to 95",
      "Train Journeyman when you reach 50 Tailoring at level 10. Near 55, put up to 135 Wool Cloth toward 45 bolts if you plan to use every bolt. Work in smaller batches if you still need bandages. Bolt of Woolen Cloth turns yellow at 70 and gray at 85.",
      "Read your skill after the bolts. Around 80, each Woolen Cape costs a bolt and one Fine Thread. Make only enough to reach 85. If you already crossed 85, keep the extra bolts. The cape is already yellow at 80, so allow for a missed skill point.",
      "Set aside 22 bolts, eleven Fine Thread and eleven Gray Dye for eleven Gray Woolen Shirts toward 95. The shirts turn yellow at 90. If you made six capes and eleven shirts, seventeen of the original 45 bolts remain. With four Elixirs of Wisdom and twelve Fine Thread, sixteen of those bolts can become four pairs of Gloves of Meditation once you know the recipe.")
  ],
  "profession/enchanting": [
    chapter("Make one trip to Annora count",
      "At level 35 and 200 Enchanting you can ask for Artisan. If the party can wait, taking your skill closer to the 225 cap before the trip reduces how much practice you need inside. Pack training money, spare gloves and a Runed Truesilver Rod. To make the rod, put aside one Truesilver Rod, Black Pearl, Greater Mystic Essence and Vision Dust.",
      "Arrange a party for Uldaman and try the rear entrance in the Badlands near 66, 43. Tell the party before entering that you need the trainer. If Annora is missing, clear her entire area, including the scorpions, then check the room again.",
      "If starting at 225, carry roughly fifty Vision Dust beyond the rod cost as a buffer. Enchant Gloves – Agility costs one per attempt and turns yellow at 230. Reapply it on your own spare gloves in small batches. Check your skill before spending the last of the dust.",
      "Reopen the trainer at 230 for Superior Intellect on chest, 235 for Agility on boots, 240 for Greater Strength on bracers and 245 for Stats on chest. At 250 check for Minor Haste on gloves, Enchanted Leather and Enchanted Thorium. Verify each recipe you need is in your own list before leaving.")
  ],
  "profession/leatherworking": [
    chapter("Keep the hides and belts for the next two orders",
      "When curing Light Hides for practice, keep up to 24 for a possible run of Light Leather Pants. At skill 100 the recipe is already yellow. The full batch would take 240 Light Leather and 24 Fine Thread as well. Buy leather for a few pairs at a time and stop when you reach 115 or the order is filled.",
      "Set aside ten Fine Leather Belts while the recipe still awards skill. From scratch these cost sixty Light Leather and twenty Coarse Thread. Put ten Medium Hides through curing with ten Salt before you leave that skill range. Ordinary Medium Leather will not substitute for the hides.",
      "At 115, combine those ten belts and ten Cured Medium Hides with twenty Fine Thread and ten Gray Dye for ten Dark Leather Belts. At 125 check for Expert. Hides or belts already sitting in the bank reduce this shopping list one for one.")
  ],
  "profession/mining": [
    chapter("Get past the Iron smelting gap",
      "At 125 Mining try Iron Deposits on a circuit through Thousand Needles or the Arathi Highlands. Smelt Iron turns gray at 140. If your next trainable smelt is Gold at 155, budget the fifteen points between those thresholds for mining outside.",
      "Keep gold ore in the bank until you can use it. When the trainer offers Smelt Gold, price a few bars against another Iron circuit. The smelt turns yellow at 170, close to the Mithril transition at 175. If Mithril nodes are still red, finish with iron deposits you can work instead of paying for another stack of gold.")
  ],
  "profession/herbalism": [
    chapter("Gather for two orders on one circuit",
      "Between 70 and 115 check Silverpine Forest or Loch Modan for Mageroyal and Briarthorn. If you plan to deliver ten Elixirs of Wisdom and ten Lesser Mana Potions, the combined herb bill is twenty Mageroyal, twenty Briarthorn and ten Stranglekelp. Wait for skill 85 before spending time underwater for the kelp.",
      "If the shore is busy, finish the two land herbs first. An alchemist can begin the Wisdom order while you work a second shoreline. Keep surplus Stranglekelp separate for Mana Potions once you can collect Kingsblood at 125 in Hillsbrad or Stonetalon. Train Expert before reaching 150, when Liferoot becomes another option.")
  ],
  "profession/skinning": [
    chapter("Pick a camp by the highest creature you can skin",
      "Train Journeyman before leaving the first zone at 75. In the Barrens, look west of Northwatch Hold for level 16 and 17 Sunscale Scytheclaws, then try the level 18 ones at skill 80. In Loch Modan, alternate Elder Mountain Boars with Black Bear Patriarchs and check the shore for Loch Crocolisks.",
      "The skill requirement changes at low levels. For creatures above level 20, use five times their level as a planning rule. At 150 a level 30 Cave Yeti can work, but a level 32 needs 160. Stay outside Foothill Caverns with bears and mountain lions until you can skin the larger yetis too.",
      "Count each grade of leather from the first ten creatures. A leatherworker who needs ten Heavy Leather would spend fifty Medium Leather converting them. Use that exchange rate to decide whether another circuit at the current camp is worth more than travel to the next one.")
  ],
  "profession/cooking": [
    chapter("Save a catch for the far side of 225",
      "On Alliance, stop at Tharynn Bouden in Goldshire for the Brilliant Smallfish and Longjaw Mud Snapper recipes, then fish at Crystal Lake. On Horde try Harn Longcast in Bloodhoof Village and fish Stonebull Lake. Cook the Smallfish first. Hold the raw Snapper for Cooking 50. Each attempt consumes one fish.",
      "Near 225, fish inland in Dustwallow Marsh for Raw Mithril Head Trout. If you keep catching Rockscale Cod, move away from the ocean. Bank what you cannot use at the current cap. Keep twenty Alterac Swiss aside before leaving for Tanaris.",
      "At level 35 and 225 Cooking, find Dirge Quikcleave near 53, 28 in Gadgetzan. For Clamlette Surprise, add twelve Giant Eggs from rocs in Tanaris and ten Zesty Clam Meat from Big-mouth Clams. Open the clams and count the meat itself. Once the Artisan rank is active, cook the reserve trout before going back to the water.")
  ],
  "profession/fishing": [
    chapter("Group the four catches by continent",
      "At level 35 and 225 Fishing, speak to Nat Pagle near 59, 60 in Dustwallow Marsh. Accept Nat Pagle, Angler Extreme before setting out. Keep a free slot for each quest fish and extra lures for the harder waters.",
      "On Kalimdor, look for Feralas Ahi in the Verdantis River just west of the main road bridge. Continue to the coast of Desolace for Sar’theris Striker. If the fish keep escaping, check the lure and effective Fishing skill before trying another spot.",
      "In the Eastern Kingdoms, pair the Savage Coast Blue Sailfin on Stranglethorn’s west coast with Misty Reed Mahi Mahi on the eastern strand of the Swamp of Sorrows. Check all four objective marks before crossing back. You can reverse either leg to suit your flight points.")
  ],
  "profession/first-aid": [
    chapter("Reserve the right cloth for each doctor visit",
      "At 125, look for Expert First Aid – Under Wraps from Deneb Walker in Arathi Highlands on Alliance or Balai Lok’Wein in Dustwallow Marsh on Horde. Check the same vendor for manuals #16112 and #16113. They cover Heavy Silk Bandage at 180 and Mageweave Bandage at 210.",
      "After Triage, a stack of forty Mageweave Cloth offers forty ordinary bandage attempts or twenty heavy ones. Ask the doctor for Heavy Mageweave Bandage at 240. If you arrive at 238, make ordinary bandages one at a time until the option opens. With 36 cloth left you can attempt eighteen heavy bandages.",
      "Check again for Runecloth Bandage at 260. Keep the new cloth separate from any tailoring order. For healing potions check your First Aid recipes before buying cloth. A Major Healing Potion uses Golden Sansam, a Crystal Vial and three Soothing Spices.")
  ],

  // The order and coordinates below come from the same numbered quest records
  // as the reader's searchable tables. Different classes can receive a parallel quest.
  "race/human": [
    chapter("Northshire to Goldshire without a wasted mine trip",
      "At Northshire Abbey take Marshal McBride’s Kobold Camp Cleanup. Check for Kobold Vermin near 49, 36 on the Elwynn map. Return before moving to the Workers near 52, 38 for Investigate Echo Ridge. Only the next assignment, Skirmish at Echo Ridge, asks for Laborers near 48, 32.",
      "Have McBride send you to Marshal Dughan in Goldshire near 42, 66. For a side trip east of the abbey, finish Brotherhood of Thieves with Deputy Willem before looking for Garrick Padfoot. The bounty follows that delivery."),
    chapter("Watch the approach, then save a way out",
      "Use Perception before crossing a doorway where a hidden opponent could interrupt your cast. It gives you twenty seconds to look. Keep Will to Survive available for a stun that would prevent an important heal or interrupt. These buttons solve different problems.",
      "The Human Spirit adds 10% Spirit. A base of 80 therefore gives eight more before other modifiers. Ruthless adds a percentage point of critical chance. When comparing two items on your character sheet, both passives are already part of what you see.")
  ],
  "race/dwarf": [
    chapter("Coldridge Valley and the missing journal",
      "Start with Sten Stoutarm’s Dwarven Outfitters and collect Tough Wolf Meat from the Ragged wolves. Carry the mail to Talin Keeneye, then take the second delivery to Grelin Whitebeard. Check the recipient after each hand-in because the two quests use the same title.",
      "For The Troll Cave, check your Frostmane Troll Whelp count before going deep inside. Return to Grelin to unlock The Stolen Journal, then look for Grik’nir the Cold. Deliver the journal and check for Senir’s Observations before leaving for Mountaineer Thalos."),
    chapter("Scout a chest and time Stoneform",
      "Use Find Treasure alongside your gathering tracker. A chest inside a busy cave may cost more time than the rest of your route. Finish collecting the required quest items before making a special trip for it.",
      "Stoneform clears bleeds, diseases and poisons and cuts physical damage for eight seconds. When the next application is close, use it after the first effect lands so the immunity can cover the second. Check the enemy type before counting the 5% Big Game Hunter bonus. It applies to Beasts. Account for Artisan’s Precision when deciding whether another hit item helps.")
  ],
  "race/gnome": [
    chapter("Finish The Boar Hunter on the Coldridge mail run",
      "Complete Dwarven Outfitters for Sten Stoutarm even on a Gnome. Look for Talin Keeneye on the first mail delivery and pick up The Boar Hunter while you are there. Finish the Small Crag Boars before leaving Talin’s area. The second delivery goes to Grelin Whitebeard.",
      "At Grelin, take The Troll Cave before heading inside and return for The Stolen Journal. If someone in your party is already hunting Grik’nir, compare your logs first. You may need the Whelp objective and a hand-in before you can share the same destination."),
    chapter("Break a snare before spending Eureka!",
      "Choose your next casting position before using Escape Artist. Its three seconds of protection from movement impairment are enough to cross a nearby slow patch if you start near the edge. Save Eureka! until you arrive.",
      "During the eight-second Eureka! window, prioritize direct healing or damage. A qualifying cast costing 100 would cost 90 before other modifiers. Check periodic effects separately. Expansive Mind gives 5% extra maximum primary resource. If you take Engineering, keep a backup for a gadget even with improved reliability.")
  ],
  "race/night-elf": [
    chapter("Read both versions of The Balance of Nature",
      "Find Conservator Ilthalaine near 59, 44 in Shadowglen. Begin with Young Nightsabers and Young Thistle Boars. After handing those in, look farther north near 60, 36 and 55, 37 for Mangy Nightsabers and Thistle Boars. The second task has the same name and different targets.",
      "For the Webwood trip, check with Gilshalan Windwalker near 58, 42. Collect Venom Sacs from spiders and turn them in before going back for the egg near 57, 26. Group up before the second trip if the cave entrance keeps repopulating."),
    chapter("Set up a clean fifteen seconds",
      "Use Quickness to reach the next casting spot, then start Elune’s Light when you can spend the full fifteen seconds attacking or healing. The extra ten percentage points of critical chance matter most when you can keep acting.",
      "Choose cover before using Shadowmeld. You have to stay still, so tell your party where you will wait. Avoid hiding where another player might bring a patrol through you. If returning after death, allow the party time to catch up with your faster Wisp Spirit run.")
  ],
  "race/skyborne": [
    chapter("Choose High Order or Windshaper before choosing a class",
      "Both sides start on Zephras Isle and offer Druid, Hunter, Rogue and Warrior. Choose High Order on Alliance for Mage or Windshaper on Horde for Shaman. The Alliance class list in this course describes High Order. Confirm your desired faction, class and account access at character creation before settling on a route.",
      "Both sides can use Walk on Air. Practise steering on a small drop with an open landing. The descent lasts ten seconds. Keep a walking route for the rest of the party. Check Wind Blessed on your own character sheet. Elemental Insight adds 5% damage against Elementals, so keep those pulls separate when comparing builds."),
    chapter("High Order • follow the Dalaran handoff",
      "After your version of The Fate of Zephras, check for What Comes Next from Talaanis Shadowsong near 66, 77. The Alliance trip takes you to Elaadrin Evengale near 67, 80. Take The Magical City of Dalaran and look for Denaaris Stargale in the Alterac Mountains near 12, 56.",
      "Use Read Ley Line while missing health or mana. The recovery window is fifteen seconds. A visit to a ley line can grant Attuned, but a long buff timer does not mean you regenerate at the active rate for that whole time. Check the buff again on entering a raid."),
    chapter("Windshaper • follow the Earthen Ring handoff",
      "The Horde version of What Comes Next leads from Talaanis Shadowsong to Ayessa Dawnsinger near 59, 80. Take The Earthen Ring and follow the route to Alaana Stormwalker in Mulgore near 33, 23. If your destination says Dalaran, check the faction and quest text before following someone else’s marker.",
      "Keep Skysight for a crossing where you can keep moving. Look for Charged near an elemental convergence and read the duration on the active speed effect itself. Agree on a meeting point before using it in a mixed party. A player following your trail may have neither the speed bonus nor the glide.")
  ],
  "race/orc": [
    chapter("Choose a class around your main source of damage",
      "Orcs can play Hunter, Mage, Rogue, Shaman, Warlock or Warrior. If you are choosing between a pet class and a caster, decide how often you expect a companion to be attacking. Command adds 5% to Hunter and Warlock pet damage. If the pet accounts for one fifth of a fight’s damage, that bonus contributes about 1% to the total before other effects.",
      "A Mage can use the spell power from Blood Fury without a companion. A Warrior or Rogue can use its attack power. For Shaman, compare your actual spells and attacks over the same fifteen seconds. A 10% increase to a power stat does not guarantee 10% more total damage."),
    chapter("Combine the two scorpid errands",
      "In the Valley of Trials take Cutting Teeth from Gornek near 42, 68 on the Durotar map. Mottled Boars are nearby around 45, 70. Return to Gornek for Sting of the Scorpid before following the path north.",
      "Look for Hana’zua near 41, 63 while gathering Scorpid Worker Tails. Accept Sarkoth and look south near 41, 67 for the named scorpid. Check your bags for the claw and the quest log for remaining tails. The claw goes back to Hana’zua first. Pick up his next message for Gornek before heading back to camp.",
      "If your party moves on to Sen’jin Village, visit Zureetha Fargaze before leaving. Her Burning Blade Medallion errand leads to a formal report for Master Gadrin. Warlocks should check Ruzan’s version of Vile Familiars when the expected quest is missing."),
    chapter("Time Blood Fury and Shatter Curse independently",
      "Once your tank has control, check that your target will still be available in fifteen seconds. Move into position or let the pet arrive first, then activate Blood Fury. If a target will vanish or force a retreat in five seconds, reserve the three-minute cooldown for the next one.",
      "Hold Shatter Curse for a curse or bane you actually need to remove. The additional 5% magic damage reduction lasts eight seconds. If an incoming spell will apply a curse, decide whether removing the effect after impact is worth more than reducing the initial damage.",
      "Hardiness shortens stuns by 20%. A five-second stun would last four seconds before any other reductions. Leave the first interrupt to someone else if the cast will end sooner than that.")
  ],
  "race/tauren": [
    chapter("Pick a job and plan for the size of the pull",
      "Tauren can play Druid, Hunter, Shaman or Warrior. Compare Druid and Warrior if you plan to tank. For healing, compare Druid and Shaman. A Hunter can use a close-range stun to create space when a second enemy reaches the back line.",
      "Endurance increases total health by 5%. With 3,000 health before that bonus, the additional 150 can absorb a small hit while a heal lands. Check your health after equipping an upgrade. Do not add the passive twice when comparing character sheet values."),
    chapter("Complete the Hawkwind errands before heading north",
      "In Camp Narache take A Humble Task from Chief Hawkwind near 44, 77 and The Hunt Begins from Grull Hawkwind nearby. Find Greatmother Hawkwind near 49, 81. Pick up the second task and collect the Water Pitcher beside her. Check your log for both Plainstrider Meat and Feathers on the nearby field to the south.",
      "Take the pitcher back to the chief and turn in your hunt to Grull. Follow Rites of the Earthmother south to Seer Graytongue around 43, 90. For Rite of Strength, look east for Bristlebacks near 55, 81. If you also have The Hunt Continues, check Mountain Cougars near 54, 92 on the same outing.",
      "Return the belts to the chief before leaving. His next Rites of the Earthmother sends you to Baine Bloodhoof near 47, 63 in Bloodhoof Village. Check the destination in your log because the earlier quest used the same title."),
    chapter("Buy a short opening with War Stomp",
      "War Stomp takes half a second to cast. Bring the enemies close before using it. Up to five susceptible enemies within eight yards can be stunned for two seconds. A short reposition or a quick heal fits better than a long cast. Call the next interrupt if a dangerous enemy is immune.",
      "Plainsrunning builds on an uninterrupted run, so plan a clear route between groups. If you stop or take damage, expect to rebuild speed. Avoid counting that bonus as an instant escape.",
      "When passing an herb node, use Cultivation before another player gathers it. Watch for the extra plant and gather that one even if you lack Herbalism. The fifteen-minute cooldown makes it worth saving for the herb your crafter needs.")
  ],
  "race/troll": [
    chapter("Plan around attack speed or cast speed",
      "Trolls can play Hunter, Mage, Priest, Rogue, Shaman, Warlock or Warrior. If you plan to heal, compare Priest and Shaman on a pull where several players need help at once. For a caster, check how often you finish repeated casts. A Warlock relying on periodic damage will see a different result from a Mage casting back to back.",
      "Berserking adds 10% attack and casting speed for fifteen seconds. Start after reaching a stable position with enough resources for that window. Wait through a forced move or target change. If the next pack is the priority, remember the three-minute cooldown."),
    chapter("Follow Zureetha to Sen’jin Village",
      "Begin in Durotar’s Valley of Trials with Gornek near 42, 68. Turn in Cutting Teeth before collecting tails for Sting of the Scorpid. When you can take Vile Familiars, visit Zureetha Fargaze at about 43, 69. Warlocks should look nearby for Ruzan, whose version can require heads instead of kill credit.",
      "Check the northern approach near 46, 56 for Familiars. Return for Burning Blade Medallion before searching for Yarrog Baneshadow near 43, 53. Hand the medallion to Zureetha and take Report to Sen’jin Village.",
      "Find Master Gadrin near 56, 75. If you take Minshina’s Skull, check the imprisoned Darkspear objective near 67, 88 on the Echo Isles. Finish any errands in the village and make room for the quest item before crossing."),
    chapter("Recover without wasting the channel",
      "After a pull, check for damage over time, nearby patrols and a safe place to stand. Rapid Regeneration can return half your maximum health in six seconds. Movement, another action or incoming damage will interrupt it. Clear the last ticking effect first and ask the party to pause.",
      "The passive Regeneration works separately. It raises health regeneration by 20% and allows part of it to continue while fighting. It cannot replace a timely heal. When comparing your damage across routes, separate Beast targets from other creature types because Beast Slaying adds 5% against Beasts.")
  ],
  "race/undead": [
    chapter("Choose a class and bind the escape",
      "Undead can play Mage, Paladin, Priest, Rogue, Warlock or Warrior in Forever. For a shield user with the option to heal, compare Paladin with the melee focus of Warrior. For a caster, decide whether you want a pet, direct spell damage or the option to heal.",
      "Keep Will of the Forsaken on a key you can reach while controlled. It clears charm, fear and sleep already on you. It grants no immunity against a second application. If a fear could send you toward another group, remove it quickly and assign someone to stop the next cast. Keep a separate answer for roots and stuns."),
    chapter("Work both sides of Deathknell before leaving",
      "Take Rude Awakening from Undertaker Mordo near 30, 72 in Tirisfal Glades. Find Shadow Priest Sarvis near 31, 66. For The Mindless Ones, check for both Mindless and Wretched Zombies east of the village. From level two, check Novice Elreth nearby for The Damned and gather Scavenger Paws and Duskbat Wings on that side.",
      "Turn in The Damned before looking for Night Web’s Hollow from Executor Arren near 32, 66. Check the two spider counts separately. The young ones are near 28, 57 and the larger spiders farther west near 24, 61. Return to Arren before moving on to the Scarlet camp.",
      "For The Scarlet Crusade, collect armbands near 38, 65. Deliver them for The Red Messenger before looking for Meven Korgal around 37, 69. Take the documents back to Arren, then carry Vital Intelligence to Executor Zygand in Brill near 61, 52."),
    chapter("Budget recovery with and without a body",
      "After a fight, look for a Humanoid or Undead corpse before using Cannibalize. A complete ten-second channel restores five ticks of 7% health and mana. If you start at 45% health, three uninterrupted ticks put you near 66% before other effects. Stop early if a patrol closes in.",
      "Expect to need food or another heal on a beast route with no suitable corpses. Treat the health drain from Touch of the Grave as a bonus because it may not trigger when needed. For underwater objectives, watch the breath bar on your way down. Underwater Breathing extends your time but the group member leading you may have less.")
  ]
};

export function tradePlan(slug) {
  if (!Object.hasOwn(plans, slug)) return [];
  return plans[slug].map(({title, steps}) => ({title, steps: [...steps]}));
}
