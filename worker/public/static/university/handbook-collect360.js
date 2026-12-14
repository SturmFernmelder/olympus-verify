// Olympus field notes. Numeric keys identify game objects, quests, NPCs or
// items as labelled. The enclosing guide page carries each record's URL.
const part = (title,...steps)=>({title,steps});
const source = "Forever Atlas 1.36.1 • AtlasQuestIndex game references. Check the current quest log if requirements change.";
const collect = (title,sections,credit,gap)=>({title,sections,basis:[source,credit],...(gap?{partial:true,gap}:{})});
const route = "Method Forever • route cross-check. This is an Olympus walkthrough.";
const rides = [
  part("Budget for the speed you want",
    "Check the mount collection first. If you already know a compatible mount, take that information to the riding trainer before buying another color. Leave enough gold for your next ability rank and a repair bill.",
    "At level 40, plan for Apprentice Riding at 100 gold and a mount at 20. That makes 120 gold for +60% ground speed. A 10% discount on both quotes brings the total to 108. Inspect each price at the vendor before committing.",
    "At level 60, the corresponding Journeyman budget is 1,000 for training and 200 for the fast mount at +100%. With both prices reduced by 10% you need 1,080 gold. Saving 120 gold can make the reputation detour worthwhile here even if the 12 gold at level 40 did not.",
    "Paladins and Warlocks should visit their class trainers before paying for either tier. Check the Warhorse or Felsteed path at 40, then the Charger or Dreadsteed path at 60. Compare the cost of materials and time with your ordinary riding options."),
  part("Alliance trainer and seller stops",
    "Human · Start at the Eastvale stables in Elwynn Forest near 84,65. Check Brown Horse Bridle #5656 and Chestnut Mare Bridle #5655 for a familiar model. Inspect the required riding skill on your chosen color.",
    "Dwarf · Look near the ram pens at Amberstill Ranch in Dun Morogh around 64,50. Compare Gray Ram #5864 with Brown Ram #5872. Look for Yarlyn Amberstill on the same visit if collecting companion rabbits.",
    "Gnome · Try the mechanostrider yard in Dun Morogh near 49,48. The gnome and dwarf stops are close enough to scout in one outing. Check Gnomeregan Exiles standing before buying a mechanostrider on a dwarf.",
    "Night elf · In Darnassus go to 38,17 for training. Check the saber vendor just to the north near 39,16. Striped Frostsaber #8631 and Spotted Frostsaber #8632 have distinct item entries.",
    "Skyborne · Check the Windshapers’ training and sales at 54,81 on Zephras Isle for a Galestrider. On your return, stop at the frogs around 51,72 and try /sing to look for a companion."),
  part("Horde trainer and seller stops",
    "Orc · Follow the wolf pens to 69,13 in Orgrimmar. After training, inspect the nearby vendor for Horn of the Timber Wolf #1132 and Horn of the Dire Wolf #5665.",
    "Troll · Use the Durotar raptor stop near 55,76. Whistle of the Emerald Raptor #8588 is a useful search term. Check the Darkspear line on your reputation panel if buying for another race.",
    "Tauren · Head to Bloodhoof Village in Mulgore and look near 48,59 for the kodo trainer and merchant. Check the price there before starting the separate trade camp grind for the Pack Kodo.",
    "Undead · In Tirisfal Glades check the Brill stables near 60,53 for skeletal horses. If you also want an Undercity companion, finish the canal visit before leaving the zone."),
  part("Learn, summon and compare",
    "Look for Honored with your home faction for the usual reduced price. A different race’s stock may require Exalted with that race’s faction as well as a compatible character. Inspect that vendor on the buyer before grinding reputation.",
    "Train first and confirm the skill changed. Check the purchased item’s binding and use instructions, learn it if needed and move the resulting summon to your action bar. Test outdoors in a clear area after leaving combat.",
    "On an uninterrupted trip taking 16 minutes on foot, a speed multiplier of 1.6 brings travel to ten minutes. At double running speed that becomes eight. A route dominated by boats, indoor stops and flights will save less."),
  part("Collections beyond the first mount",
    "Trade camps · Look for Reins of the Pack Kodo at the trade camp in Redridge or at the Crossroads. The reported price is 6,000 Merchant’s Favor. If your last five filled crates earned 125 total, your observed average is 25. At that rate the entire price would take 240 deliveries. Deduct any currency already saved and reserve the cost of important recipes.",
    "Un’Goro · Check Mor’vek and your Ravasaur Trainers reputation before planning the Venomhide Ravasaur. Start with the provisions circuit. Check back for silithid work and then the elite stegodons as the available repeatables change. At 50 standing per turn-in, 1,250 remaining takes 25 successful turn-ins without bonuses.",
    "Stratholme · If the Deathcharger is your target, confirm that your group plans the undead side and Baron Rivendare before assembling. Decide how a rare mount would be rolled before the first pull. One failed run says little about the next drop.")
];
const slime = [
  part("Shop before you dance",
    "In Undercity, find Boyle, NPC #4612, at about 56.2,64.6. Buy one Nutritious Slime Sludge (#278265) on the character collecting the pet. Keep the food in your regular bags and leave an empty slot for the reward.",
    "Walk the green canal beside Boyle. The creature you want patrols instead of waiting beside the shop. Look for Excitable Slime, NPC #269452. If someone already has a pet out with this name, check that you targeted the local creature."),
  part("Unlock WRIGGLE.",
    "Face the slime and type /dance. Let the emote finish and watch its reaction. Stay in range as it moves. If it keeps patrolling, target it again and repeat the emote. Look for the quest interaction after it tires.",
    "Accept quest #97583, WRIGGLE. The same creature starts and finishes it. Check the food objective, then speak to that slime again. If it has wandered off, follow the canal and get its attention with another dance."),
  part("Check the companion",
    "Look for reward #275682 in your bag. Use it according to its tooltip, clear any collection filters and summon Excitable Slime away from the canal. Dismiss it once to confirm which slime belongs to you.",
    "If the food counted but the reward seems missing, check the quest log and bag space first. A completed hand-in and a learned companion are separate checkpoints. Buying more sludge will not teach a pet already in your bags.")
];
const pets = [
  part("Choose a pet by how you want to play",
    "A summoned companion follows your character. A Hunter’s combat pet takes a stable slot and uses the taming system. For a social companion, start with a vendor or a quest so a long stretch of unlucky drops cannot derail the outing.",
    "Search the companion collection with learned and unlearned filters visible. Use the creature name as well as the whistle, box or egg name. A spare cage or carrier in the bank can save a second purchase."),
  part("Group stops by city",
    "For an Alliance shopping trip, check Shylenai in Darnassus for an Eagle Owl, then Yarlyn Amberstill in Dun Morogh for an Arctic Rabbit. Time the ranch stop with riding training.",
    "In Orgrimmar check Xan’tish for a Jungle Boa and Mayhoa Skyhoof for a Prairie Wolf Pup. In Thunder Bluff visit Halpa for the brown squirrel whistle. In Undercity check Jeremiah Payson for a Plagued Cockroach and finish the slime errand below."),
  part("Pet hunts with other objectives",
    "A Skyborne trip can include the Musical Gustjumper. Find a frog near 51,72 on Zephras Isle, target it, type /sing, then interact with the newly appearing frog. In Swamp of Sorrows check My Little Friends for Weevil K. Neevil.",
    "Scout Lord Condar in southeast Loch Modan for Shaking Egg and Strider Clutchmother toward the south of Darkshore for Tallstrider Hatchling. Keep both as optional detours. Neither drop is guaranteed.",
    "Follow the Stormwind canals for Sewer Beast and a chance at Baby Crocolisk. In Felwood look for Immolatus for Minfernal. For a Tiny Azure Whelpling in Winterspring try Cobalt Whelps, Spell Eaters and Cobalt Broodlings.",
    "For Mechanical Chicken, keep each OOX distress beacon until you can escort the corresponding robot in Tanaris, Feralas and the Hinterlands. Check all three completions before seeking An OOX of Your Own. Keep the robot in sight during escort ambushes."),
  ...slime
];
const symbols = [
  part("Locate the landing before moving",
    "Take a Blackrock Depths group willing to stop for a side trip. At the Ring, find the bridge on its east side heading north over lava. Stand at the near end facing north. Look over the left rail for a friendly dwarf below, on a stone support.",
    "Clear the nearby patrol and bridge enemies first. Place the camera above your character so you can see your feet, the rock wall and the next surface. Agree on a regroup point for anyone who misses the jump."),
  part("Descend in two stages",
    "At the small brazier on the left, get onto the railing. Jump forward toward the platform tucked against the rock. Stop on that surface and reset your view. A jump straight at the dwarf skips the intermediate landing.",
    "Follow the platform to the inside corner. Turn so the rock is at your left shoulder and edge forward against it until you slip down onto the shelf underneath. Let one person locate the lower footing before the rest follow."),
  part("Claim the sign and choose your exit",
    "Check the occupants of the hidden shelf for Ever After and inspect the rewards for Traveler’s Symbols #221315. Also look for the uniform and Student Fodder before leaving. The legacy quest index includes an older entry for Ever After. Verify the toy by its item number.",
    "Try the sign in a quiet spot. Select the symbol or preset message you need and check the facing from the approach. Others can see the sign for about an hour. A temporary marker is useful for a return route during a long clear.",
    "The door beyond the occupants leads to a ledge above Lord Incendius. Treat this as a one-way trip. Finish the shelf interactions first and check that everyone wants to continue there before walking through.")
];
const hunters = [
  part("Bring an empty stable slot to Hyjal",
    "Ta’shkal is a Hunter tame. The local creature record #268231 places the cat between levels 57 and 58. Come at 58 or later to cover both values. Check your Tame Beast spell and stable your current companion before climbing the mountain.",
    "Decide how you will protect the tame. Leave damage shields off, clear nearby enemies and ask companions to keep attacks and pet abilities off the summoned cat. Bring suitable food for after the channel."),
  part("Search for the figurine",
    "Search southern Mount Hyjal for object #660432. Start near 43.2,75.0. Walk east along the first cluster past 44.4,75.9 to 47.5,74.5. Sweep south through 47.5,77.3 and 48.3,78.1.",
    "Loop back by 48.3,82.0 and 44,83.2, then 44,82.0. These are observed positions and may be empty. Check behind objects from a second camera angle. Confirm the Corrupted Cat Figurine #276909 reached your bags before leaving."),
  part("Summon and tame",
    "Locate the Lonely Lantern (#660408) near 26.5,64.9. Clear space next to it. Use the lantern while carrying the figurine. Look for Ta’shkal with the Escaped Experiment subtitle close to 26.5,65.2.",
    "Check the level and start Tame Beast when you can hold position for the full channel. Avoid moving to follow the cat mid-cast. After success, check the pet frame, feed as needed and verify that dismissal and recall bring back the same animal.",
    "If no cat appears, inspect the figurine, current target and lantern interaction before making another circuit. A summon in progress for someone else is a reason to wait nearby.")
];
const horn = [
  part("Open both Hyjal branches",
    "Find Velician near 36.6,78.6 on Mount Hyjal for The Dying God #96321. Visit 48.2,85.8 and follow the old stone lead to 73.2,81.8. Keep several quest slots open. This journey through Moonglade opens two paths that eventually meet.",
    "In Moonglade follow Aid from Moonglade to 56.2,30.6, then head to Orokai near 41.8,43.6. Complete Stolen Power before making the return trip. At 73.2,81.8 in Hyjal finish The Pact #93773.",
    "Accept both Taking to New Heights #92171 and The Capricious Corvid #96930. Visit 48.2,85.8 again and take Heading Up the Mountain #96931 to 41.6,45.6. Check Jereman’s three assignments before leaving."),
  part("Collect three returns for Ketharas",
    "East · Follow A Clever Creature to the fox near 60,49.2. For Ashes of the Legion Ascent #92335, search near 49.4,34.5 for Azgalor’s Ashes. Keep that hand-in for the end of the circuit.",
    "West · Violent Venison leads to Kala’th near 28.6,43.2. Complete Prey and Predator #93617 by defeating six Predatory Hyjal Stags around the Cradle of Tranquility. Resolve this branch with Kala’th.",
    "Southwest · Look for Marrosis around 27,50.2. In Mourning’s Rest gather twenty Sun-Bleached Bones while fighting the Scourge for Drop of Stolen Life #272973. Check that Stolen Life #92317 shows complete before leaving.",
    "Southeast · Find Skylord Omnuron near 54.2,63.8. For A Bit of the Sky #92500 pick up the Jewel of the Horizon near 47,59. If using Highfeather Maverick’s slow fall, check its remaining time and your landing before stepping off. Walking back is an option."),
  part("Use the staff before attacking",
    "Turn in #92317, #92335 and #92500. All three are indexed prerequisites for The Staff of the Mountain #90647. Speak to Ketharas #256222, then find Tiala Whitemane #40833 near 68.8,50.6 at the Summit of Eternity.",
    "Keep Staff of the Mountain #267079 accessible. For Paying Back the Pact #92169, target a warded Blackthorne enemy, use the staff and verify credit. Repeat until the counter reaches ten. Save the staff for Ve’han’s Fall #92833.",
    "Let Jereman assist. Use the staff on Ve’han Talongrasp and check that the protection breaks before committing to combat. Report the result to Tiala, then return to Ketharas for Work Well Done #93848. Inspect Horn of Ve’han #275736 among the reward options before accepting.")
];
const mail = [
  part("Prepare an 18-slot upgrade",
    "Plan the trip around level 56. Compare your smallest general bag with the 18-slot reward. Replacing a 12-slot bag gains six ordinary slots. Allow free space for letters, quest drops and the final rewards before leaving town.",
    "Start on Mount Hyjal at the summit inn near 70.8,51.4. Speak to Sebelia for Mending Communications #93197. Check the mail is in your possession. Record the flight points you know and consider setting your hearth at the summit if convenient."),
  part("Return the missing mail",
    "Find Innkeeper Vizzie in Everlook, Winterspring, near 61.4,38.8. Deliver the first parcel and pick up Unfrozen Deliveries #93406 before heading into the hills. Earlier kills will not fill the objective.",
    "Scout north of Everlook near 58,33.2 for Ice Thistle Yetis. Check each loot window for Missing Mail #258323. Collect four or follow the current quest counter if it differs. Take the letters back to Vizzie.",
    "Pick up Top of the Post #93269 before using your hearth or flight. Return to the summit inn. Check for Hyjal Postal Satchel #260307 and Hyjal Postal Clasp #260308. The satchel is the bag, the clasp is separate gear."),
  part("Install the bag",
    "Move the contents of the old bag into the backpack and other bags. Equip the satchel in the empty bag’s slot. Count free spaces before selling anything. A bag with a specialty restriction can be worth keeping for another loadout.",
    "If you received no satchel, check whether you stopped after handing the yeti mail to Vizzie. The last delivery ends back on the mountain. Look for the final quest and the reward in your bags before repeating the trip.")
];
const root = [
  part("Choose your character before farming",
    "Malignant Root #282283 has a level-one requirement in the item index and combines Stamina with offensive stats. The reported exchange uses an Alliance-friendly NPC. Check access on the intended wearer before buying ingredients on a Horde character.",
    "Search for Rotheap Innards #279537 at the Auction House first. The intermediate item can be traded. The finished ring binds, so send the innards to the character who will wear it. Compare the quote with the travel time to the Wetlands."),
  part("Search the swamp",
    "From Ironforge head through Dun Morogh and Loch Modan toward the Wetlands. From Menethil Harbor work east along the marsh. Target Nightveiled Rotheap (#270589) periodically as you move between water channels toward the dam. A stationary camp can miss a patrol.",
    "Bring help for a level 31–32 elite. Clear a retreat path before pulling and slow it if needed. Have each group member check the corpse for their own innards. Make sure the item reached your bags before the group leaves."),
  part("Exchange with Rethiel",
    "Find Rethiel the Greenwarden #1244 around 56.4,40.5 in the Wetlands. Check the conversation options about your discovery even if there is no visible quest marker. Accept the exchange on the intended wearer.",
    "If the dialogue is missing, check faction, exact item number and whether the item is in the bank or mail. Once the ring appears, compare it with both current rings before replacing either.")
];
const shard = [
  part("Open the Barrens exchange",
    "For a Horde outing, combine Bristleback quests around 53,55 in the Barrens with collecting Blood Shard #5075. Keep each shard in a regular bag. Check nearby copper and tin if mining. Save at least one for the introduction.",
    "At Camp Taurajo find Mangletooth #3430 in the cage near 44.6,59.2. Complete Blood Shards of Agamaggan #5052. Level guidance differs between the local quest index and published routes. If it is unavailable, check the NPC again after leveling."),
  part("Buy time you can use",
    "Each of the three long stat choices costs four shards. Strength and Agility each add ten to the corresponding stat and Wisdom grants ten Intellect. Rising Spirit costs another four for 25 Spirit. These effects last about half an hour.",
    "Razorhide costs four for ten minutes of 25% extra armor and nine damage returned to attackers. Spirit of the Wind costs ten for five minutes at +30% movement speed. Buy the short effect last, just before leaving camp.",
    "For an example melee outing, reserve 12 shards after unlocking the exchange. Spend four on Strength and four on Agility, then add Razorhide near departure. A caster with eight might take Wisdom and Rising Spirit. Check active auras before buying a repeat because duplicate copies do not stack.")
];
const buck = [
  part("Check the actual gate",
    "Look for Gates Dirty Gear around 28.2,74.8 at Booty Bay in Stranglethorn Vale. Inspect Booty Bay Bruiser’s Buckshot #274748. It is a ranged gear item despite its name. The local item record requires level 30. The 1.60.1.71346 reference shows Honored and a price near 3 gold 10 silver 88 copper.",
    "Confirm that your character can equip the item. Compare 18 damage per second, 3 Stamina and 9 Attack Power with the item you use today. If your expected replacement is close, budget the reputation work as well as the price."),
  part("Build a reputation route",
    "Use Booty Bay standing on the character making the purchase. At Neutral 500 of 3,000, you need another 2,500 to Friendly and then 6,000 more for Honored. If you are already Friendly at 2,100, your gap is only 3,900.",
    "Start with Ratchet work from Gazlowe. Check for Passage to Booty Bay with Wharfmaster Dizzywig from 25. After the boat trip check Drizzlik for Supply and Demand and Krazek for Investigate the Camp. At 30 check Kebok and Crank Fizzlebub before leaving town.",
    "Some Steamwheedle jobs also increase Booty Bay standing at a reduced rate. Record the change on the Booty Bay line after one turn-in. Do not halve a figure already shown as spillover. The reported level-30 quest total of about 2,730 leaves roughly 5,770 of the initial 8,500.",
    "Avoid assuming that a quest offered at level 30 is safe to finish at 30. Continue higher-level town work as you level. For a repeatable route measure the change after several eligible kills. If standing stays flat, check for a cap or a different target before grinding.")
];
const offer = [
  part("Find the prerequisite",
    "On the Alliance side of Elwynn Forest, speak to Remy in Goldshire (#241). If An Enticing Offer #99130 is missing, check A Man About a Murloc #99129 first. Verify that both collection counters appear before setting out.",
    "Head south toward Fargodeep Mine and the neighboring farms. Start at Stonefield Farm. Look near the cart, crops and watermelons for Overgrown Duskweed #694855. Gather fifteen Duskweed Petals #286214. Move to Maclure Vineyards if the first farm is crowded."),
  part("Combine the objectives",
    "Check nearby boars and bears for the quest tooltip. Gather six Vials of Animal Blood #286215 while walking between plants. If the petals finish first, follow the boars around the fields instead of waiting for each plant to respawn.",
    "Read the two counters separately before returning to Goldshire. Leave the materials in your bags. Report to Remy and check Baited for Success #99131 for the next leg. If you are in a group, confirm both totals on each character before leaving the farms.")
];
const dust = [
  part("Check the date first",
    "Pouch of Violet Dust #289439 belonged to the Forever launch celebration. The published viewing period ended on 13 November 2026 at 00:30 GMT. Watching streams now will not count toward that campaign. The toy was also scheduled to leave collections in early December.",
    "To audit a historical claim, look at the campaign in your Drops inventory. The original reward required four eligible viewing hours, an explicit claim and a connected Battle.net account. Check the region used after claiming before looking for a missing award. Do not unlink an account to troubleshoot an expired event."),
  part("What the group received",
    "During the celebration one person could use the pouch on a shared campsite before the group collected benefits. Check an ordinary camp aura. A one-hour duration became two hours. The attribute value stayed the same.",
    "The original report did not establish an equivalent rested-experience bonus. For current raid preparation, plan around the remaining time shown by each character’s own aura. If the timer is shorter than the run, save another camp opportunity for a break.")
];
const ogre = [
  part("Plan five equipment slots",
    "Krol’dok Battlegear uses five Warplate pieces. Check your character’s armor proficiency and each item’s required level before spending gold. All five slots must be worn together. A collected appearance in the wardrobe will not trigger the bonus.",
    "Check for the bind-on-equip pieces in your bags, bank or Auction House first. Search specifically for the gauntlets #287012, legplates #287013 and pauldrons #287014. They can also drop from ordinary enemies inside the stronghold.",
    "Reserve the dungeon run for the chest #275005 and helmet #275006. Both are reported bind-on-pickup drops from Nar’gurk. Confirm the destination with your party before starting and check for both pieces after the encounter."),
  part("Find the instance",
    "In the Riverglades, aim near 37.5,38.1. Take the dirt path around the left side as you approach the stronghold gates. Look for the meeting stone before turning the corner to the entrance.",
    "After the run, equip the two available pieces to check the armor bonus. Three add defense. Four can trigger healing on a block. The stamina effect needs the full five, so check the active set count before testing it."),
  part("Watch the stamina counter",
    "During ordinary combat against manageable enemies, watch for the stamina effect when you take damage. Each trigger adds one for about 30 seconds and has a reported three-second internal cooldown. The cosmetic change occurs at twenty stacks.",
    "Even perfect timing needs nineteen gaps after the first stack, about 57 seconds. Watch the remaining duration refresh. If the effect falls off, the counter starts again. Test the costume during a suitable pull without changing the group’s pull size for it.")
];
const potion = [
  part("Follow the faction route",
    "Satchel of Potions #280766 is a trinket with a level 24 requirement. Plan for Excavation Site in the Wetlands. Leave a free bag slot and check the appropriate quest before entering the dungeon.",
    "Horde · Visit Borstan #3368 in Orgrimmar for Changing Tastes #95697 before traveling. Keep the objective tracked in the dungeon and check that you have all requested items before heading back to him.",
    "Alliance · Speak to Caitlin Grassman #1480 in the Wetlands for quest #95647. Inside the excavation find Ardin Grassman #262681. Pick up Heartwoven #95809 there. Check that the return quest is in your log before leaving, then report to Caitlin."),
  part("Decide when to use it",
    "The random effect can resemble a Greater Healing Potion, Mana Potion or Swiftness Potion. Another result deals about 216 fire damage to the wearer. Keep a dependable recovery item on a separate button. A character already near death should leave this trinket alone.",
    "For a first trial, equip it outside combat with full health and ample room to move. Record the aura, resource changes and cooldown after one use. The reported cooldown is ten minutes. A short sample cannot tell you that all four outcomes have equal odds.")
];
export const fishingCostumes = [
  part("Choose a costume and a cooking route",
    "For a human pirate or ninja, cook Savory Deviate Delight. For an orc pirate or ninja, choose Savory Whimsyfin Delight. The food determines the model family. The pirate or ninja outcome can vary between servings. Older beta reports of ogres and murlocs describe a different version.",
    "Both cooking spells require 85 in the Forever Atlas recipe snapshot. They turn yellow at 125 and gray at 165. For a costume alone, compare the cost of one cooked serving with buying the pattern. For repeated parties the pattern may be worth learning."),
  part("Fish and cook",
    "Deviate route · Look for recipe #6661 from Barrens drops or the Auction House. Try the inland pools and schools in the Barrens or water near the entrance of Wailing Caverns. Combine a Deviate Fish with one Mild Spices using spell #8238. The cooked item is #6657.",
    "Whimsyfin route · Look for recipe #251526 from Redridge drops or the Auction House. Search for Whimsyfin schools around the small eastern lake near the murlocs. Prioritize marked schools over open water. Combine one fish and one Mild Spices with spell #1252566 to make #251525.",
    "For a five-person group with one spare serving per player, bring ten fish and ten Mild Spices to a Cooking Fire. If two want human costumes and three want orcs, split the fish four Deviate and six Whimsyfin."),
  part("Keep the appearance",
    "Eat on the character you want changed and check the resulting model before spending a second serving. A second helping can repeat the same look. Keep spare portions until everyone has received one.",
    "Plan for roughly an hour of appearance time. Combat can preserve the effect, while death and changes of form may end it. For a group portrait, finish any necessary shapeshifting first and eat just before the photo.")
];
function mountLedger(db){
  const rows = db.mounts.map(([mount,item,label])=>{
    const record=db.items[item];
    const directions=[["vendor","Seller"],["reward","Quest"],["drop","Loot"],["find","Object"]]
      .filter(([k])=>record?.[k]?.length)
      .map(([k,type])=>type+" · "+record[k].join(" / "));
    return [label+" · item #"+item,"Mount #"+mount,record?.min?"Level "+record.min:"Check tooltip",directions.join(" • ")];
  });
  const active=rows.filter(r=>r[3]);
  const uncertain=rows.filter(r=>!r[3]);
  return [{
    title:"Trace a mount to a seller, quest or encounter",
    steps:["Search by item, mount number, NPC or zone. The same mount number can have several associated items. Count it once when planning a collection. The listed character level is an item requirement. Confirm the riding skill, faction, reputation and currency before traveling.",
      "For a horse, search Brown Horse Bridle and compare the nearest seller against your next quest stop. If an item has only a raid drop, check your lockout before traveling. For a quest reward, look up the prerequisite chain before leaving the city."],
    columns:["Summoning item","Mount ID","Minimum","Acquisition leads"],rows:active
  },{
    title:"Check availability before farming",
    steps:["These "+uncertain.length+" additional item links appear in the 1.60.1.70959 mount data without a direct seller, drop, object or quest in this index. Some can be retired, promotional or restricted. Check the corresponding journal entry and its source line first. A matching name in chat is insufficient to establish how to earn it."],
    columns:["Summoning item","Mount ID","Minimum"],rows:uncertain.map(r=>r.slice(0,3))
  }];
}
export function collectGuide(g,detail,db) {
  const path = new URL(g.url).pathname.toLowerCase().replace(/\/+$/,"");
  const atlas = "Forever Atlas MountData • 1.60.1.70959. Wowhead Forever and Mobalytics riding references. Check current pricing at the trainer.";
  const companion = "Wowhead Forever pet listings and Mobalytics’ slime walkthrough. Availability varies by faction and release.";
  if (/how-to-get-a-mount|mounts-riding-skill|new-mounts|riding-skill|\/riding$|mounts-locations-appearances/.test(path))
    return collect("Riding training, vendors and mount routes",[...rides,...mountLedger(db)],atlas+" Forever Atlas MountData • mount-to-item associations from 1.60.1.70959.",/new-mounts|mounts-locations-appearances/.test(path)?"All 117 Atlas mount-item links are listed. Forty-three lack an acquisition lead. Live availability and appearance previews remain unconfirmed.":null);
  if (path.endsWith("pets-locations-sources")) return collect("Companions by city and travel route",pets,companion,"This covers a selection of obtainable pets. Event rewards and the full companion catalog remain open.");
  if (path.endsWith("/yincang")) return collect("Working with partially revealed equipment",reveals,"WCLBox Forever • beta survey displayed alongside build 1.60.1.71346. Counts are a historical snapshot.","A complete item-by-item register of server discoveries is unavailable.");
  if (path.endsWith("biomes-overview-guide")) return collect("Choose equipment for the terrain",biomes,"Wowhead Forever • biome survey for 1.60.1. Item and encounter leads use Forever Atlas records.","Representative zones and equipment are included. The Volcanic tag and the complete subzone map remain unconfirmed.");
  if (path.includes("biggest-secrets-wow-forever")) return collect("Dungeon equipment with hidden connections",[...secrets,...ogre,...symbols],"Mobalytics • early discoveries. Wowhead • Traveler’s Symbols. Method • Krol’dok effects. Item and quest IDs from Forever Atlas.","The second ring’s source and the interaction of individual talents with the saber require confirmation.");
  if (/lotr-a-collectors-guide|collectible-items/.test(path)) {
    return collect("A collector’s tour of Azeroth",[...rides,...mountLedger(db),...pets,...symbols,...fishingCostumes,...ogre,...dust],atlas+" "+companion+" Wowhead’s Traveler’s Symbols report and Method’s costume and campaign references.","Selected mount, pet, toy and costume routes. This is not an inventory of every collectible or secret.");
  }
  if (path.includes("excitable-slime")) return collect("A dancing slime in Undercity",slime,companion);
  if (path.includes("tashkal")) return collect("Tame Ta’shkal in Mount Hyjal",stableLeads(db),"Forever Atlas creature and object spawn records with Warcraft Tavern and Wowhead’s Hunter findings.");
  if (path.includes("travelers-symbols")) return collect("Traveler’s Symbols in Blackrock Depths",symbols,"Wowhead Forever • ledge route credited to SeventeenUncles.");
  if (path.includes("hyjal-postal-satchel") || path.includes("18-slot-bag-and-running-speed-trinket")) return collect("Carry the mountain mail for an 18-slot bag",mail,"The Forever Era • build 70959 route and Forever Wiki mail objectives.");
  if (path.includes("horn-of-vehan")) return collect("Horn of Ve’han and the mountain staff",horn,route);
  if (path.includes("malignant-root")) return collect("The Wetlands ring exchange",root,route);
  if (path.includes("blood-shards")) return collect("Blood Shards at Camp Taurajo",shard,route);
  if (path.endsWith("/huoqiang")) return collect("Booty Bay’s Honored reward",buck,"WCLBox Forever • item reference 1.60.1.71346 and Steamwheedle standing calculations.");
  if (path.includes("enticing-offer")) return collect("An Enticing Offer in Elwynn",offer,"Mobalytics Forever • Elwynn gathering locations.");
  if (path.includes("pouch-of-violet-dust")) return collect("Violet Dust and the launch celebration",dust,route);
  if (path.includes("kroldok-battlegear-set")) return collect("Trigger the Krol’dok ogre appearance",ogre,route);
  if (path.includes("satchel-of-potions")) return collect("The excavation’s unpredictable trinket",potion,route);
  if (/whimsyfin/.test(path)) return collect("Two fish, four costumes",fishingCostumes,"Forever Atlas RecipeLedger 1.60.1.71091 and Method’s fishing and costume observations.");
  return null;
}
const secrets = [
  part("The Silverlaine combination",
    "Ask a Mage who is working through Comprehension to check their deciphered scrolls for Scroll of the Saber #277490. Confirm who can use it and whether the materials bind before making a dungeon plan.",
    "Run Shadowfang Keep and check Baron Silverlaine #3887 for Blade of Silverlaine #273637. The same boss has a separate ring, Silverlaine’s Family Seal #6321. Keep the blade in a regular bag and read the scroll’s target instructions before using it.",
    "Check the resulting Coldflame Saber #276631 and its level 21 requirement. Mobalytics reported a 2-second swing and 98 bonus Fire damage on a frozen target. To evaluate the conditional effect, compare ordinary hits with hits against a genuinely frozen creature. Keep target level and your other gear constant. Look for a separate Fire entry in the combat log.",
    "Test a talent that treats an opponent as frozen separately from a physical freeze. A spell receiving its talent bonus does not establish that every equipment effect uses the same condition. Save the log and avoid budgeting that extra damage for immune bosses."),
  part("Keep the Deadmines ring",
    "Mr. Smite #646 can drop First Mate Band #284715. Inspect its set text before selling or disenchanting the ring. It can be worn from level 17, but its counterpart Band of the Better Half #284716 requires 60.",
    "Put the first piece in your bank with a note about its partner. The second ring’s source is absent from the local item record. A raid as its source is speculation. Avoid planning a group farm until the loot can be tied to an actual encounter.",
    "When comparing both rings, add the pair’s static stats and set bonus once. Then compare against both slots you would otherwise equip. For a temporary bonus of 50 Strength active for ten seconds in a 100-second sample, average contribution is five Strength over that sample."),
  part("Five pieces for a Druid’s viper",
    "In Wailing Caverns, check Druids of the Fang #3840 for Gloves of the Fang #10413. Check this before leaving the cave because a boss-only run can miss the gloves.",
    "Track each remaining slot by encounter. Lady Anacondra supplies the belt #10412. Look for leggings #10410 from Lord Cobrahn, chest #6473 from Lord Pythas and footpads #10411 from Lord Serpentis. Check the actual set tooltip if any item differs on your build.",
    "Equip the five together on your Druid, inspect Dream Venom and check the available form actions. Try the viper appearance in a clear area. Compare movement in and out of Prowl. For the brief stun, check the combat log against a susceptible target rather than inferring a proc from the animation.")
];
const biomes = [
  part("Pick the test before picking the gear",
    "Read an item’s location clause. Some apply a baseline bonus anywhere and improve it in matching terrain. Others list particular zones. Write down the ordinary effect and the special effect separately. If a tooltip names a place, check that exact place first.",
    "Use the zone map to identify both the outdoor map and the instance. One destination can satisfy several tags. A mountain entrance, an underground dungeon, and a city inside the same mountain may produce different outcomes.",
    "Keep a normal alternative for your slot. For example, a hypothetical trinket granting 12 power everywhere and an additional 12 on matching terrain ties a flat 18 at half of your combat time there. Weight by time fighting rather than the number of rooms."),
  part("Outdoor circuits",
    "Forest and Grassland · Test in Elwynn or Ashenvale. For mobility inspect Predaceous Band #287043, indexed to Ravasaur Hunter and Ravasaur Matriarch. For a caster, look at Wisdom of Ursol #279892 from The Twin Bears #92066. Guidance of Ursoc #279891 shares that quest reference. Compare the offered rewards before turning it in.",
    "Marsh and Swamp · Try the Wetlands and Dustwallow Marsh. Casters can inspect Briarwood Reed #12930 from Jed Runewatcher #10509. Swamp Roamer’s Band #285089 has a narrower geographic clause. Check its movement benefit in Dustwallow and Swamp of Sorrows before counting on it in another wetland.",
    "Wasteland · Look for the tag in Desolace or Burning Steppes. For Wastewanderer Rations #277950, compare the timer on identical meals. Check the effect upon eating and again after crossing a zone boundary.",
    "Desert · Try Tanaris or Silithus. Look for The Desert Rose #274648 from Sergeant Bly for mounted travel. Winds of Tanaris #286556 is tied to Soul of Tanaris #8206. Test its slow on the same kind of enemy on each side of a boundary.",
    "Snowy · Start in Winterspring. For Frozen Heart of the Mountain #249469, the local index links formula #249519 to Mor Grayhoof. Compare the appropriate spell school during the active aura and outside it. For Everlook Delivery Bot #274760, record the trigger separately from its resulting damage.",
    "Mountainous · Try Redridge Mountains and Loch Modan. Check Second Wind #11819 from Golem Lord Argelmach #8983. Spend enough Mana to allow the entire restoration to land and account for normal regeneration. A full Mana bar hides the difference."),
  part("Dungeons and overlap",
    "Haunted · In Duskwood, check the forest and haunted conditions separately. In Scholomance, test haunted and stronghold effects. For Uther’s Strength #11302, inspect shield triggers across comparable pulls. A single missed trigger tells you very little.",
    "Cavernous or Underground · Start with the Deadmines or Blackrock Depths for an overlap with Stronghold or City. Compare with Molten Core or Onyxia’s Lair for an underground setting without that second reported tag.",
    "Stronghold or City · Compare Stormwind or Orgrimmar with an instance such as the Stockade. Black Horn Necklace #279863 is indexed to Kroog. For Darkmoon Card of Heroism #19287, distinguish a heal that triggers at full health from no trigger at all.",
    "Volcanic · Molten Heart of the Mountain #249470 refers to this tag. The local index ties its formula #249520 to Pyroguard Emberseer. Lava on screen cannot establish the tag and the reported biome survey did not confirm a working location."),
  part("Keep a useful result",
    "At a quiet boundary, dismiss temporary buffs, equip the test item and wait out any swap cooldown. Take two observations inside the proposed area and one just outside. Repeat in reverse. If an effect is applied when cast, repeat the cast after crossing.",
    "For movement use the same stretch of road in each direction, with identical mount and speed modifiers. For an attack or healing effect, record the spell rank, target and whether a result crit. Keep class, specialization, map, item ID and build alongside the result.",
    "Keep location-bound speed pieces for the relevant route. For instance, compare Staff of Westfall #2042 in Westfall and Silverlaine’s Family Seal #6321 in Silverpine Forest. A zone-specific result should not be generalized to all woodland areas.")
];
const reveals = [
  part("Read an incomplete item record",
    "Start with the game build and exact item ID. A reference may display an icon, an equipment slot or a set association while the server-supplied name, level and effects are absent. An empty field is unknown. Treating it as zero can make the wrong item win a comparison.",
    "Separate three questions. Does a client record exist? Has someone observed a current tooltip? Is there a confirmed source on the live realm? Those questions can have three different answers for one item. Older Classic and seasonal records can overlap with Forever IDs.",
    "WCLBox’s beta survey grouped 2,500 new items and reported 1,579 with details available. That leaves 921 unresolved in that sample. Its separate Classic comparison and seasonal carryovers have different denominators. The dated figures describe the survey, not today’s drop pool."),
  part("Work through an example",
    "Take First Mate Band #284715 and Band of the Better Half #284716. The local index names both and places their minimum levels at 17 and 60. It links the first to Mr. Smite. It provides no comparable drop source for the second. A visible partner in the set panel does not tell a party where to farm it.",
    "Compare Mirage Mirror #277844 and #278744. Both carry the same display name and required level in this snapshot. One has quest #97821 as a lead. The other points to creature #269756. Keep their records separate until you have compared actual tooltips.",
    "For a dungeon piece, record the instance, encounter and actual item link from the loot window. A link in chat can confirm what someone saw but usually lacks the encounter. For a quest reward, record the offered alternatives before choosing."),
  part("Update a gear plan without guessing",
    "Keep unavailable candidates out of your current best-set calculation. Make a second comparison once a tooltip establishes the effect. Record whether the bonus is permanent, triggered, conditional on a biome or dependent on multiple pieces.",
    "On the next patch, compare the same item ID and variant in the same location. Check base damage, secondary stats and set breakpoints separately. An older tooltip and a new source report can both be accurate for different builds.",
    "For a useful correction send the item link, patch or build, content tested, class and specialization, source and one observed difference. Leave private chat, member names and unrelated character information out of screenshots.")
];

import {highItems} from "./handbook-craft360-data.js";
const itemIndex = (title,steps,items)=>({
  title,steps,
  columns:["Item","Item level","Required level","Indexed source"],
  rows:items.map(([id,label,il,level,lead])=>[label+" #"+id,String(il),level?String(level):"Check tooltip",lead||"No creature or quest recorded"])
});
const knownHigh=highItems.filter(row=>row[4]);
const missingHigh=highItems.filter(row=>!row[4]);
reveals.push(
  itemIndex("Where the local files identify a source",[
    "These are Forever Atlas equipment records in the 250000–299999 ID range at item level 60 and above. Names and item levels come from the local quest and item index. The catalog includes gear with a required level below 60. Filter the last column by creature, quest or an encounter name to plan where to look.",
    "Start by matching the exact item and source ID against your live encounter or reward. A creature link establishes a lead, without specifying how often the item drops. A quest link can be one choice among several. Confirm your class can select the reward before treating it as a guaranteed upgrade."
  ],knownHigh),
  itemIndex("Names with an unresolved source",[
    "The same search also found "+missingHigh.length+" named records lacking a direct creature or reward entry. An item may be crafted, sold, transformed or drawn from a chest. Others may belong to unreleased content. Blank source data cannot distinguish those cases.",
    "Filter by set name to collect possible partners. Check the actual set panel before counting pieces and compare item IDs when names repeat. The list describes this local game snapshot independently of the WCLBox beta survey. It does not claim any listed item is currently encrypted or obtainable."
  ],missingHigh)
);
rides.splice(1,0,part("Make a route to the purchase",
  "For a level 34 character with 48 gold saved and six levels left before Apprentice, the 120-gold plan leaves 72 to find. Aim to save 12 per level after expenses. If the trainer and seller both confirm a discount, the gap falls to 60, or ten per level. Recalculate after buying important combat skills.",
  "Suppose a side trip takes 45 minutes and increases your standing enough to unlock the 12-gold saving. That is equivalent to 16 gold per hour, before counting any quest rewards. Compare it with what you actually take home from an ordinary 45-minute run. If the price reduction applies to only one quote, use only the saving you can see.",
  "A different-faction mount can require much more than the ordinary discount. Visit that stable first, inspect the red requirements and record the exact faction named. Buying an ordinary mount now can be cheaper than walking through the entire grind. If a stable offers the model you want in several speeds, inspect each entry.",
  "Keep your return route ready in case the vendor and trainer are at different stops. After paying, confirm that the new riding tier survived the map change. Start timing a route at the same point each time and include the summon delay for short trips."));
root.push(part("Plan the visit with a low-level alt",
  "First inspect the item link on the intended character. Required level and item level tell you different things. An item with a low equip requirement can still be gated by travel, a hostile NPC or a dangerous encounter. Verify that your character can speak to the Greenwarden before buying an expensive listing.",
  "If you have a higher-level Alliance character, consider scouting the road and hunting the elite there. Confirm that the innards actually show as transferable before making the trip on the alt. Keep them away from the vendor window. If mailing them, check the destination carefully and allow for delivery time.",
  "When escorting a group, agree on a safe meeting point and walk the approach once to check for wandering enemies. Keep the lowest-level players behind the lead character and stop when patrols split the group. A corpse run across the marsh can consume much more time than waiting for a clear path."),
  part("Decide whether to buy the innards",
    "Example prices can go stale quickly. Take the cheapest valid listing you can buy and compare it with a timed search. If the ingredient costs 60 silver and an unrelated route earns three gold an hour after expenses, the purchase represents twelve minutes of earning time. A long hunt may still be worth doing as a group, especially if several characters need the exchange.",
    "Evaluate the resulting ring by your current build. A caster should compare the spell benefit and survival with the old slot. A physical attacker should concentrate on attack and Stamina. If playing a hybrid, compare both of your usual roles. Count a stat only in the activities where it helps.",
    "After equipping the ring, keep the replaced ring until you check both sets. A loss of an old set bonus can change the comparison even when the new ring has a larger individual tooltip."));
dust.push(part("Check a previous claim",
  "Separate three records. The viewing counter establishes whether the account accumulated enough time, the claim history establishes whether the reward was collected, and the in-game collection establishes whether the character can currently use it. A completed viewing counter alone does not guarantee an item in a particular region.",
  "For a missing historical delivery, compare the campaign name and date against the claim. Then check the region you entered when it was active. Look for the toy by name with source and collected filters cleared. If the campaign has ended, an expired temporary item can disappear even on an account that claimed it successfully.",
  "If you need to investigate a historical discrepancy, keep a private note of the region, client version, claim date and when the toy was last available. Exclude account details from any group screenshot. Check official reward history for the applicable campaign before spending another evening watching streams."),
  part("Schedule a camp without the launch bonus",
    "Take the party’s actual remaining durations after everyone has rested. For a 90-minute outing with a 60-minute buff, schedule the next camp around the halfway stop. If the first leg takes 45 minutes followed by 15 minutes of travel, that stop is already at expiry. Plan for the travel as well as the fighting.",
    "Decide which benefits matter before placing features. A small camp has limited slots. If a character already supplies a comparable stat buff, check the party’s current auras and use a scarce slot on a missing benefit or a station needed for a craft.",
    "Assign the person bringing each feature and let them verify their materials. After setup, have each player check their own buff icons. Sitting out of range for part of the rest can leave one person with less time than the rest of the group. Check the shortest remaining timer before moving on."),
  part("Distinguish duration from strength",
    "For a future event with a similar effect, record one benefit at an ordinary camp and compare it with the same benefit at the event camp. Record both the number on the effect and the expiration time. A longer timer does not establish a larger stat gain, a shorter activation period or a faster rate of gaining rested experience.",
    "For a shared feature, compare two party members who rested for the same interval. If just one receives the effect, check for an existing stronger aura or a character who moved away. Repeat with one variable changed before assuming the feature failed."));
ogre.push(part("Troubleshoot a missing transformation",
  "Count equipped pieces in the set panel and compare each item number with the five required slots. A chest from the same dungeon may share the plate appearance while belonging to a different set. Check the helmet even when its appearance is hidden.",
  "During an ordinary encounter, watch the buff count at several points. If it reaches five and disappears, look at the gap between damaging hits and the remaining duration. An avoidance streak can interrupt progress. More simultaneous attacks cannot skip the internal cooldown. Keep ordinary defensive precautions in place.",
  "If the counter reaches twenty but the appearance stays unchanged, check for an active disguise or shapeshift. Inspect your character outside another visual effect. Keep the five pieces together if you swap back into your normal set. Record the build and aura name if the effect behaves differently in a later patch."));
fishingCostumes.push(part("Keep the fish and dishes apart",
  "For a cooking order, ask for the finished dish by name. A raw fish and a cooked serving are different items. Check the cooking result once before using a whole stack. Separate the two dishes on your bar and save one of each if you want comparison screenshots after the party."));


rides.push(part("Before paying for a second mount",
  "Select the desired mount in the collection on the character who will ride it. Read any missing training or faction requirement and compare it to the vendor’s item. If only the training is missing, learn that skill and reopen the collection before paying for a duplicate."));
buck.push(part("Read the right reputation bar",
  "Open the reputation panel in Ratchet and expand the Steamwheedle entries. Write down Booty Bay’s current rank and progress before accepting a job. Repeat immediately after turning it in. A gain reported for Ratchet can differ from the change to Booty Bay. Use the Booty Bay change in your forecast.",
  "Suppose you are at Friendly with 5,100 of 6,000. The remaining gap is 900. If one nearby quest pays 100 directly and another increases Booty Bay by 50 in addition to its local reward, the gap after both is 750. Measure the actual gains. The same quest cannot fund another 150 tomorrow unless it is repeatable.",
  "If you are hostile to the town, inspect any recovery quest carefully before spending materials. Traitor to the Bloodsail #9259 is a separate reputation decision. Check the impact on other factions before pursuing it. A player preserving Bloodsail standing may prefer to postpone this reward."),
{
  title:"A circuit from Ratchet to Stranglethorn",
  steps:[
    "Use these local quest records as travel leads. The listed level is a minimum to check, and some jobs require earlier steps. Check the offered reputation in your log. A job on the same route can be useful for experience or unlocking a later step even when it awards no direct Booty Bay standing.",
    "Do the local Ratchet work first and take the boat with Passage to Booty Bay ready. Check the town jobs in one walk before traveling north through Stranglethorn. Plan a separate Badlands visit if the camp and power stone errands fit an existing trip. Traveling across the continent for a small gain can be slower than finishing a later local chain."
  ],
  columns:["Quest","Level to check","Start","Finish","Route note"],
  rows:[
    ["Southsea Freebooters #887","9","Gazlowe #3391","Gazlowe #3391","Finish the pirate work before leaving Ratchet."],
    ["The Missing Shipment #890","9","Gazlowe #3391","Wharfmaster Dizzywig #3453","Check in at the docks on the way to the boat."],
    ["The Missing Shipment #892","9","Wharfmaster Dizzywig #3453","Gazlowe #3391","Return to the original contact before sailing."],
    ["Passage to Booty Bay #1040","25","Wharfmaster Dizzywig #3453","Caravaneer Ruzzgot #3945","Keep this delivery active for the crossing."],
    ["Supply and Demand #575","26","Drizzlik #2495","Drizzlik #2495","Inspect the material requirement before buying supplies."],
    ["Investigate the Camp #201","28","Krazek #773","Krazek #773","Combine with a planned trip north."],
    ["Goblin Sponsorship #1178","29","Pozzik #4630","Gazlowe #3391","Check this leg before beginning the dock sequence."],
    ["Goblin Sponsorship #1180","29","Gazlowe #3391","Wharfmaster Lozgil #4631","Read the name closely. This wharfmaster differs from Dizzywig."],
    ["Goblin Sponsorship #1181","29","Wharfmaster Lozgil #4631","Baron Revilgaz #2496","Follow the handoff to the Baron."],
    ["Goblin Sponsorship #1182","29","Baron Revilgaz #2496","Baron Revilgaz #2496","Check the next objective before leaving town."],
    ["Bloodscalp Ears #189","30","Kebok #737","Kebok #737","Finish the counter before returning from the camps."],
    ["Singing Blue Shards #605","30","Crank Fizzlebub #2498","Crank Fizzlebub #2498","Track the exact shard item and remaining quantity."],
    ["Scaring Shaky #606","30","MacKinley #2501","Phillipe #2502","Check for an immediate return quest."],
    ["Return to MacKinley #607","30","Phillipe #2502","MacKinley #2501","Follow up before leaving town for the next circuit."],
    ["Voodoo Dues #609","30","MacKinley #2501","MacKinley #2501","Track each requested item separately."],
    ["Pearl Diving #705","30","Rigglefuzz #2817","Rigglefuzz #2817","Check alongside Power Stones during the Badlands trip."],
    ["Power Stones #2418","30","Rigglefuzz #2817","Rigglefuzz #2817","Arrange the dungeon visit before counting the reward."]
  ]
});


buck.push(part("Time the purchase",
  "Return to Gates when the standing panel changes to Honored. Open the shop again to refresh the available options. Check the final coin price and remaining level requirement. If a quest reward acquired during the reputation run now fills the same slot, compare both items before spending. Keep enough silver for your trip home and your next repair. Saving the gold is a valid outcome of the comparison."));


function stableLeads(db){
  const rows=Object.entries(db?.roles||{}).filter(([,r])=>r[0]==="Stable Master").map(([id,r])=>[r[1],"NPC #"+id]);
  const chapters=[...hunters,part("Keep your existing pet safe",
    "Before traveling, use a stable master and confirm which pet occupies each slot. Move your current pet into a free slot. Check the portrait and pet name on the stored entry before leaving. If there is no free space, resolve that at the stable. Dismissing a pet and stabling it have different effects. Avoid abandoning a trained pet to make room.",
    "After the tame, bring the cat back to a convenient stable and check its name, level and pet family. If you are comparing pets, make a note of the skills you still need to train before swapping back to your regular companion. Practice the summon and recall away from nearby enemies.")];
  if(rows.length)chapters.push({
    title:"Find a stable on your route",
    steps:["Search for the city or zone nearest your departure point. These service records come from Forever Atlas. Check that the settlement is friendly and that its stable menu opens for your character. A Pet Trainer can teach abilities while a Stable Master stores the animal."],
    columns:["Stable master and location","Game reference"],rows
  });
  return chapters;
}
rides.push(part("Plan for a second character",
  "Check the collection on the new character before sending gold. The model you unlocked on a main and the permission to ride it are separate. In the mount window, clear any faction and usability filters and inspect the exact mount entry. Read the restriction while logged into the intended rider.",
  "Visit the local riding trainer while you are still questing nearby. If training is unavailable, enable the option to display unavailable skills and read the requirements. Check level, prior riding rank and the price in that order. Record the total before mailing funds to a character parked far from a mailbox.",
  "Compare the actual trip you make most often. Suppose a delivery route takes eight minutes on foot, four minutes waiting for transport and another eight minutes on foot. Apprentice speed reduces the moving portion from sixteen minutes to ten. The wait still takes four, giving a fourteen-minute trip. A faster mount helps less on routes dominated by waiting.",
  "When comparing alternatives, treat a rare drop as a separate collection goal. Estimate how many ordinary journeys you will make before the next group run. If you travel three times each night and save six minutes per journey, an ordinary mount saves ninety minutes across five evenings. Decide whether that time matters more than saving for a rarer appearance.",
  "After purchase, learn the mount while you are still beside the seller. Check the collection again and summon outdoors. If you cannot use the mount, read the failure message before buying anything else. Some restrictions come from the current building, combat or an active form. Confirm the speed on clear ground after leaving the settlement."));


rides.push(part("Choose the return route",
  "Try the same short trip back to a flight master with your new mount. If you reach a dock just after the boat departs, compare the next departure with a known flight path. A faster ride to the dock might save an entire wait on the next trip even when the overland distance is small."));
