// Olympus workshop, 13 December 2026. The game can list a spell before a
// trainer sells it. Keep recipe inputs and difficulty separate from access.
import { fishingCostumes } from "./handbook-collect360.js";
import { formulas, products, gear, rankStops, changes } from "./handbook-craft360-data.js";

const section = (title, ...steps) => ({ title, steps });
const name = key => key.split("-").map(w => w[0].toUpperCase() + w.slice(1)).join(" ");
const books = Object.keys(formulas);
const source = "Olympus profession courses and Forever Atlas 1.36.1. RecipeLedger game snapshot 1.60.1.71091 with English names from 1.60.1.71037. Material changes for 185 named recipes use the December 8 update reported by Mobalytics. Check other requirements and any later hotfixes in your profession window.";
const rankBasis = "TrainingData • ClassicDB location leads against the Forever maps. NPCs and rank offers can change in Forever.";
const campBasis = "Forever Atlas UtilityConvenience • 1.60.1.70959 camping records with possible blueprint sources. Drop chances are unknown.";
const favorBasis = "Forever Atlas RecipeFavorData • matching Alliance and Horde trade camp prices at the time of the survey.";
const mapBasis = "Forever Atlas GatheringData and MaterialFarmData • Classic scouting leads mapped against Forever. Terrain, spawns and yields may differ.";
const make = (title, sections, basis = [], gap) => ({
  title, sections, basis: [source, ...basis], ...(gap ? { partial: true, gap } : {})
});

const lessons = {
  alchemy: [
    "Choose a repeat order before you buy herbs. Mana users can use your early potions. A tailor may buy your dyes even while potion prices are low. Reserve Sungrass and Golden Sansam for a First Aid partner making the ordinary Superior and Major Healing Potions.",
    "Pick Silverleaf and Peacebloom on the same loop. For ten Minor Defense brews, set aside ten of each and ten Empty Vials. When only one herb runs short, price that ingredient against a switch to Minor Mana Potion before gathering another stack.",
    "Keep oils separate from potions in the bank. Blackmouth Oil can become a Swim Speed Potion. Price the two stages separately before consuming your whole stock. At higher skill, check whether a tailor has a Magenta or Cerulean Dye order before refining scarce herbs.",
    "Pair your first lab visit with a flask order. One Flask of the Titans craft requires 30 Gromsblood, 10 Stonescale Oil, a Black Lotus and a Crystal Vial in the snapshot. A group placing the lab can split the kit cost, but each flask still needs its own ingredients.",
    "Lilyssia Nightbreeze in Stormwind (56,86) and Yelmak in Orgrimmar (57,33) are early leads. For higher ranks try Ainethil in Darnassus, then Kylanna Windwhisper in Feralas. On Horde check Rogvar in Swamp of Sorrows.",
    [7183,2331,2334,3171,3173,3177,3452,11449,11448,11465,11478,17555,17571,17573,17574]
  ],
  blacksmithing: [
    "Start by separating stone from metal. Sharpening stones are useful while leveling. Grinding stones feed other crafts. Keep enough copper for a rod if your enchanter needs one, then work down the armor orders.",
    "Ten Rough Grinding Stones take twenty Rough Stone before any bonuses. Compare that with making twenty Rough Sharpening Stones from the same pile. The second choice only makes sense if it can still advance your skill or somebody plans to use the stones.",
    "Buy bronze in finished bars only after checking the price of smelting. Save Coarse Grinding Stones for camp equipment. Before switching to steel, price Coal with the Iron Bar and leave enough money to train.",
    "Ask which plate slots people still need before committing Thorium. For specialization, compare the actual bind and branch requirement on your chosen plan. Armorsmith is the armor route. The traditional Weaponsmith route branches into axe, hammer and sword work. Confirm the available quest chain in Forever before committing.",
    "Therum Deepforge in Stormwind (64,37) or Saru Steelfury in Orgrimmar (82,23) can be your first stop. Check Brikk Keencraft in Booty Bay (29,76 on the Stranglethorn map) for advanced training.",
    [2660,3320,2661,3323,2666,2668,2672,9985,3506,3501,3508,9916,9931,9935,9961,16647,16649,16652,16657,16663,16730]
  ],
  leatherworking: [
    "Keep scraps, ordinary leather, hides and Pristine materials in distinct stacks. Hides enable different recipes. Treat an upgrade from lower leather as a purchase paid for with usable stock.",
    "Five pairs of Handstitched Leather Boots require ten Light Leather and five Coarse Thread before bonuses. If the boots will sit unsold, switch to an armor kit or make a requested reagent bag. Check the bag slot and binding before advertising it.",
    "Price a Heavy Leather against five Medium Leather. A conversion consumes the same five Medium Leather needed for a Tanning Rack. Set aside the rack materials first. Compare kits with Nightscape pieces once Thick Leather becomes available.",
    "Match a specialty to orders. Check Dragonscale first for scaled mail, Tribal for Devilsaur requests and Elemental for elemental materials. Confirm each pattern in your profession pane, including its specialization, before buying hides. A bound personal piece cannot fill a trade order.",
    "Start near Simon Tanner in Stormwind (72,63) or Karolek in Orgrimmar (63,44). Try Telonis in Darnassus or Una in Thunder Bluff for Expert. For Artisan, Alliance players can visit Drakk Stonehand in Wildhammer Keep in the Hinterlands. Horde players can visit Hahrana Ironhide at Camp Mojache in Feralas. Save the trip to Caryssia Moonhunter for Tribal Leatherworking.",
    [2149,3753,2160,2161,9065,3763,9068,2168,3766,3764,3780,3774,7151,9201,7156,10487,10507,10511,14930,10558,19052,19071,19083,19092,19098]
  ],
  tailoring: [
    "Decide whether the next order needs raw cloth or bolts. Bandages use cloth directly, and a bolt cannot be split back into cloth. Set aside your First Aid supply first. Price colored dyes separately from ordinary thread.",
    "A ten-belt teaching run takes ten Linen Bolts and ten Coarse Thread. If your bolt recipe produces one each, start with twenty Linen Cloth. Stop at a skill transition and use any spare bolts for shirts, gloves or bags.",
    "Keep Silk Cloth for the Spinning Wheel and move up to Mageweave when a learned recipe still has enough room for skill gains. Your next bag may need a different dye supplier. Confirm the entire bill before trading away your Mageweave Bag stock.",
    "For a Runecloth Bag gather five Runecloth Bolts, two Rugged Leather and one Rune Thread. The December 8 update removed the four Magenta Dye and two Cerulean Dye from this bag. At one bolt per cast that is 25 raw Runecloth. For Mooncloth, bring two Felcloth and check the conversion cooldown before travelling. The pool at the Temple of the Moon in Darnassus is near 39.2, 85.6.",
    "Sellandus in Stormwind (52,83) or Magar in Orgrimmar (64,50) are early leads. Look for Georgio Bolero in Stormwind for Expert. Check Timothy Worthington in Dustwallow Marsh or Daryl Stack in Hillsbrad Foothills for advanced work.",
    [2963,8776,3840,2397,2964,3757,3843,3850,3855,8758,3813,8764,8766,3861,8799,12048,12053,18405,12065,18418,18438,18444,18445,18449,18453]
  ],
  engineering: [
    "Separate work for other players from personal gadgets. Inspect the use requirement and binding first. A SAF-T order may suit a non-engineer, while a self-only device cannot be delivered to a buyer.",
    "Reserve one Handful of Copper Bolts and one Copper Tube for a Reagent Bot. Make reusable parts before finished gadgets. When a component turns gray, craft only the number required by the next design.",
    "Plan the Repair Bot as two Whirring Bronze Gizmos, a Bronze Tube and a Heavy Leather. Compare the price of premade parts with your material cost. Bring the component stack to an anvil before forming the party.",
    "Compare Gnomish devices such as the Net-o-Matic with Goblin utility before committing to a branch. Classic travel options point to Gadgetzan for Gnomish engineering and Everlook for Goblin engineering. Check the Forever specialization trainer and the actual schematic. A teammate knowing a schematic does not waive your own use requirements.",
    "Lilliam Sparkspindle in Stormwind (62,30) or Roxxik in Orgrimmar (76,25) are early leads. Check Buzzek Bracketswing in Gadgetzan (52,28 on the Tanaris map) before carrying a full bag of late materials.",
    [3918,3922,3924,3926,3932,3934,3938,3942,3953,3956,3958,3961,3965,12589,12594,12599,12618,12622,19791,19794,19825]
  ],
  enchanting: [
    "Bring a spare item of the right slot for practice. Each new enchant may replace the old one. Get the owner's agreement on the precise effect and target before applying a paid enchant.",
    "Bracer training starts cheaply if you have Motes of Magic. Five Inferior Stamina applications need five motes. Inspect the next dust recipe before converting the rest. A wand can be a better use of materials when a leveling caster wants one.",
    "Disenchant only an expendable item. Remove upgrades and shared gear from the working bag. Sort spare pieces by item level, quality and armor or weapon, then record the material and count per result. Measure several from the same group before paying for another batch.",
    "At high skill, compare the cost of shard-heavy enchants against repeat oil orders. Check trade camp standing before promising a necklace enchant. A two-handed enchant needs a matching target. Inspect the rod requirement before buying a formula.",
    "Try Lucan Cordell in Stormwind (53,75) or Godan in Orgrimmar (54,39), then Kitta Firewind in Elwynn or Hgarth in Stonetalon. The Classic Artisan lead is Annora in Uldaman. Verify access before building a trip around it.",
    [7418,7420,7426,7457,7771,7779,13421,13501,13622,13640,13648,13661,13663,13746,13836,13887,20020,20014,25128,20015,20028]
  ],
  cooking: [
    "Pick a menu by what the group lacks. Check Sage's Tea for healing, Grilled Squid for critical strikes or Nightfin Soup for spell damage. Test the Well Fed effect on yourself before planning a complete raid order.",
    "If you are just starting, keep Stringy Wolf Meat, Chunk of Boar Meat and Small Eggs in separate stacks. Learn one dish you can make with your actual drops. Test it at a fire and eat long enough for the buff to appear.",
    "Turn spare fish into skill by learning the matching recipe first. A Raw Bristle Whisker Catfish and a Raw Mithril Head Trout serve different recipes. Once you have a market, price a stack of meals against the catch plus spices and fire cost.",
    "Twenty Nightfin Soup crafts use twenty Raw Nightfin Snapper and twenty Refreshing Spring Water. Confirm your recipe and workstation before promising dinner. Save the fish for the next camp if the Iron Oven slot is already committed.",
    "Start with Stephen Ryback in Stormwind (78,53) or Zamja in Orgrimmar (57,54). Check Shandrina in Ashenvale or Wulan in Desolace for the Expert Cookbook. At higher skill, check Dirge Quikcleave in Gadgetzan for Clamlette Surprise.",
    [2538,2540,2541,2544,2546,6500,3399,4094,21175,18238,18243,22480]
  ],
  "first-aid": [
    "Put bandages, healing potions and remedies in separate groups on your bars. A bandage needs an uninterrupted channel. For a bleed or disease, wait until combat ends before using the appropriate tourniquet or poultice. Check the shared remedy cooldown before using a second one.",
    "Start with ten Linen Cloth, which allows ten ordinary or five Heavy Linen Bandage casts. Check your current bandage skill and the next recipe before handing extra cloth to a tailor. Save three ordinary bandages and water for a First Aid Kit.",
    "Buy the manuals before gathering for potions. At 215 the Superior version uses Sungrass. At 275 the Major version uses Golden Sansam. Ten Major Healing Potion crafts require ten Crystal Vials, thirty Soothing Spices and ten Golden Sansam.",
    "At character level 35 and skill 225, check Triage. Clear bag space and find the quest bandages before starting. Place yourself with sight of the beds, prioritize the most seriously injured patient and let each channel complete. Check back with the doctor for later cloth recipes.",
    "Start with Shaina Fuller in Stormwind (53,45) or Arnok in Orgrimmar (34,85). Check Deneb Walker in Arathi or Balai Lok’Wein in Dustwallow for Expert First Aid. The Alliance Triage lead is Doctor Gustaf VanHowzen in Dustwallow (68,49), the Horde lead Doctor Gregory Victor in Arathi (73,37).",
    [3275,3276,3277,3278,7928,1244434,7929,10840,1244435,1259349,1244436]
  ]
};

const field = {
  mining: [
    "Learn Mining, acquire a pick and turn on Find Minerals. A starter quest item, Mining for Dummies, is another lead if you have it. Decide before leaving whether you need ore, stone or bars. A blacksmith who still needs Rough Stone may care more about early veins than smelting skill.",
    "Check Gelman Stonehand in Stormwind (59,38) or Makaru in Orgrimmar (73,26). A further lead is Pikkle in Gadgetzan. Keep raw ore until you have checked which smelts the trainer actually offers.",
    "Copper from 1 • Follow the lower hills in Elwynn or the rocky edges of Durotar, then reverse along the opposite side of a valley. Recheck the slope above a minimap dot before entering a cave. Keep every Rough Stone and split off copper for a Lodestone.",
    "Tin around 65, Silver around 75 • Try the slopes around Redridge or the Barrens. Check a second hill after two crowded nodes. Keep copper bars for bronze. A Bronze smelt takes one Copper Bar and one Tin Bar, so 14 copper and nine tin bars support nine casts with five copper left.",
    "Iron around 125, Gold around 155 • Loop the outer cliffs of Arathi or Badlands, cutting inward at a ridge instead of crossing open ground. Use Iron Ore for smelting only after saving one for the Rock Garden. Steel also takes Coal, so check a vendor before converting the whole stack.",
    "Mithril around 175 • Cross the Badlands along the foot of its hills, prioritizing the cliff edges you can reach without dismounting to fight. On a congested route try the Blasted Lands. Check for Truesilver around 230 and keep one bar for your Foundry.",
    "Small Thorium around 245, Rich Thorium around 275 • Try Burning Steppes for both. Test a second circuit in the Plaguelands if the first is heavily contested. Dark Iron uses eight ore per smelt in these files. Confirm the special forge is accessible before treating it as ready cash.",
    "Check the Heavy Thorium recipe separately at the Molten Foundry. One craft lists one Heavy Thorium Ore. A regular Thorium Bar cannot substitute. Separate scarce Pitchblende for Azerothium. One craft uses two Pitchblende and a Coal."
  ],
  herbalism: [
    "Train Herbalism or investigate Wild Harvest if you have the opening book. Turn on Find Herbs. Pair one long objective such as a dye order with a common local pickup. A run can still pay for itself if the scarce herb never appears.",
    "Start near Tannysa in Stormwind (54,84) or Jandi in Orgrimmar (56,40). Flora Silverwind in Booty Bay is a neutral lead. Check your next cap before setting off on a long coastal trip.",
    "Skill 1–49 • Start on a woodland edge in Elwynn or a short Durotar circuit. Alternate open ground for Peacebloom with a tree line for Silverleaf. Probe slopes for Earthroot around 15. Save one each of Peacebloom and Silverleaf for an Incense Candle.",
    "50–114 • Use Loch Modan or the Barrens to look for Mageroyal and, around 70, Briarthorn. Keep the Swiftthistle you find. One goes into a Fermenter. Check for Bruiseweed around 100. If you are after Stranglekelp, treat it as a separate shore run with time to surface.",
    "115–184 • Try Duskwood or Hillsbrad for Wild Steelbloom and Kingsblood. Follow the water in Hillsbrad when Liferoot opens around 150, then climb away from the bank to compare Fadeleaf and Goldthorn opportunities.",
    "185–249 • Compare the herb mix in the Hinterlands against a separate dry-country loop in Badlands. Khadgar’s Whisker starts near 185, Firebloom near 205 and Purple Lotus near 210 in the reference. Put one Purple Lotus aside with an Arthas’ Tears for your Greenhouse.",
    "250–300 • Test Felwood for Gromsblood, Golden Sansam, Dreamfoil and Mountain Silversage as you pass 250, 260, 270 and 280. At 290 try Winterspring for Icecap. Black Lotus at 300 is a bonus target. Set your route by the common herbs.",
    "Separate Frilled Lichen, Rosecap and Stranglevine from regular herbs. Ask an alchemist which dye is short before committing scarce stock. For seed work, check the current Greenhouse and Seed Hybridizer tooltips for the accepted seed combination and number consumed. Test one combination, then label seed stacks by the harvest you actually got."
  ],
  skinning: [
    "Train Skinning, or inspect Pelt Collecting for Beginners if it drops. Carry your skinning tool and leave room for hides, scraps and scales. Clear loot from the corpse first. If a party is sharing kills, agree who skins which group.",
    "Check Maris Granger in Stormwind (72,62) or Thuwd in Orgrimmar (63,45). Inspect your skill cap before crossing to another zone. An additional level in the target creature can change whether you can skin it.",
    "Light Leather • Begin with Prowlers and Rockhide Boars in Elwynn, Crag Boars in Dun Morogh or Duskbats in Tirisfal. Choose a short path with a vendor at the end. Set aside five Light Leather for a Camp Tent or three for a Camp Chair.",
    "Medium Leather • Compare Goretusks in Westfall with Black Bear Patriarchs in Loch Modan. When both are poor for skill, try the Young Wetlands Crocolisks around 110. Five Medium Leather can become one Heavy Leather if you know that conversion. The same five can fund the leather in a Tanning Rack.",
    "Heavy Leather • Around 155 try Scorpashi Snappers in Desolace. Add Drywallow Crocolisks or Bloodfen Raptors in Dustwallow from about 180. Count hides and leather separately and check a small sample before committing to a long run. Keep four Heavy Leather if a Trapper’s Workbench is next.",
    "Thick Leather • Try Ironfur Bears in Feralas around 210 or Blisterpaw Hyenas in Tanaris from 225. Stop after ten successful skins to compare the mix. Five Thick Leather plus two Silken Thread go into one Nightscape Headband.",
    "Rugged Leather • Start with Diemetradons in Un’Goro near 260, then compare Plaguebats in the Eastern Plaguelands around 275 with Shardtooth Maulers in Winterspring around 280. Keep five Rugged Leather for a Sewing Machine. If your targets are too high, return to the previous area instead of paying for repairs.",
    "Price Pristine materials independently. A tailor may need Pristine Hide for the Bottomless Reagent Bag. Do not commit those drops to an ordinary leather order. Include the time to kill, loot and skin when comparing a contested zone with a quieter circuit."
  ],
  fishing: [
    "Train Fishing and bring a pole, a lure, several free slots and the cooking recipes for your target catch. Equip the pole, face open water, cast Fishing from your spellbook and watch your own float. Interact as it splashes. Recast if the channel ends. Re-equip your combat gear before moving off.",
    "Try Arnold Leland in Stormwind (55,70) or Lumak in Orgrimmar (70,29). For Expert check Old Man Heming in Booty Bay for The Bass and You. For Artisan at level 35, check Nat Pagle on the Dustwallow coast (59,60) and read the quest targets before travelling.",
    "Skill 1–75 • Start at a safe freshwater bank near town. Set aside one Raw Brilliant Smallfish and an Empty Vial for a Fish Bowl. Cook the rest if you have the recipe. A Shiny Bauble gives +25 for ten minutes in the gear snapshot. Use that interval to compare catches.",
    "75–150 • Compare two inland banks using ten casts each. Longjaw Mud Snapper and Bristle Whisker Catfish have simple one-fish recipes. At 50 skill, Nightcrawlers offer +50 for ten minutes. At 100 skill and level 25, a Big Iron Fishing Pole offers +20 if you have one.",
    "150–225 • Keep two Raw Mithril Head Trout for the Fishing Rack. Cook the surplus as Mithril Headed Trout. If fish escape frequently, try a fresh lure or drop back to easier water. A temporary bonus does not prove the permanent base skill needed for training.",
    "225–300 • Separate pool fishing from open-water fishing in your notes. Shift routes by what the cook can turn into meals. For twenty Nightfin Soup casts set aside twenty Raw Nightfin Snapper and twenty Refreshing Spring Water. Save one serving of Seasonal Fish Steaks for the Fishing Hut kit if your group needs it.",
    "For a Stranglethorn contest, bind your return near Booty Bay if practical and check the posted start and finish times for this realm. Scout two short stretches of coast and plan your turn-in before the event begins. Look for contest schools, cast into the ripples and leave a depleted pool immediately. Keep rare fish separate and check the reward NPC before cooking or selling them."
  ]
};

const drops = {
  1263005: "Rath’mael in the Ruins of Lordaeron", 1263041: "Gilnid in the Deadmines",
  1283400: "Lord Serpentis in Wailing Caverns", 1263034: "Sneed in the Deadmines",
  1263031: "Razorclaw the Butcher in Shadowfang Keep", 1262975: "the Relic Guardian at the Wetlands Excavation Site",
  1262985: "Lady Anacondra in Wailing Caverns", 1263032: "the Unstable Sentinel in Dalaran",
  1291341: "Slavecrusher Grox", 1262978: "Cookie in the Deadmines", 1263056: "Rath’mael (reports differ)",
  1262996: "Commander Springvale in Shadowfang Keep", 1262980: "Shadetooth at the Wetlands Excavation Site",
  1262982: "Houndmaster Loksey or The Beast", 1263078: "Ras Frostwhisper", 1263073: "Golem Lord Argelmach",
  1263067: "Quartermaster Zigris", 1263082: "Nanaya", 1263083: "Ezra Grimm", 1263001: "Doctor Theolen Krastinov",
  1262998: "Jammal’an the Prophet", 1263070: "Tendris Warpwood", 1263079: "Vectus", 1263071: "Ambassador Flamelash",
  1263080: "Baroness Anastari", 1262990: "Gelihast in Blackfathom Deeps"
};
const campRules = section("Set up a camp with room to work",
  "Complete the opening camping quest, then put a fire kit and the separate profession kits in your bags. Pick a safe outdoor stop outside a major city. Cooking supplies the fire. Each player should reserve a different job before anybody places a feature.",
  "The basic camp has three slots. A compact team could use a Tanning Rack, a Spinning Wheel and a third feature for repairs. The larger kits raise the budget to five or ten. Allow one feature per contributor. Check the shared cooldown before using a slot for a duplicate buff.",
  "Test a single recipe beside the station. If the button stays disabled, check the tool, exact station and recipe requirements before moving the camp. A Spinning Wheel and a Loom are different facilities. A work order also needs the materials for the finished items.",
  "Sit or craft near the fire for about a minute and inspect your buffs. For a group already carrying Arcane Intellect, prioritize a missing benefit over the Incense Candle. A Fish Bowl competes with Blessing of Kings and a First Aid Kit with Fortitude.");
const rankNotes = "Plan for caps of 75, 150, 225 and 300. For primary crafts check the next trainer around skill 50, 125 and 200, usually at level 10, 20 and 35. Gathering, quests, books and secondary skills can use different gates. The live trainer decides.";
const campRows = p => formulas[p].filter(x => x[7] === "Camping" && x[0] !== 1263425);
function kit(p, [id, title, required, , , book, bill]) {
  const level = required === 1 && title !== "Basic Campfire" ? 20 : required;
  return name(p) + " " + level + " · " + title + " — " + bill + "." +
    (book ? " Blueprint #" + book + "." : "") + (drops[id] ? " Possible source — " + drops[id] + "." : "");
}
function campList(p) {
  return section(name(p) + " camp kits", ...campRows(p).sort((a,b) => a[2]-b[2]).map(r => kit(p,r)));
}
const campIndex = books.map(campList);
const rep = ["","","","","","Friendly","Honored","Revered","Exalted"];
function bill([id, title, min, yellow, gray, book, cost, , price, rank]) {
  const difficulty = yellow && gray >= yellow ? " · yellow " + yellow + ", gray " + gray : "";
  const learn = book ? " · item #" + book : "";
  const offer = price ? " · " + price + " Favor" + (rep[rank] ? ", " + rep[rank] : "") : "";
  return title + (min > 1 ? " · skill " + min : "") + difficulty + learn + offer + ". " + cost + ".";
}
function appendix(p, rows) {
  const groups = new Map();
  for (const r of rows) {
    if (!groups.has(r[7])) groups.set(r[7], []);
    groups.get(r[7]).push(bill(r));
  }
  return [...groups].map(([category, steps]) => section(name(p) + " · " + category, ...steps));
}
const usage = section("Read the recipe list",
  "Each bill covers one cast. The skill field appears where the game lists a minimum above one. Yellow and gray indicate difficulty changes. A missing minimum does not imply starter access. Check training, specialization, tools, reputation and the station before buying. Some recipes in the files may be unavailable.",
  "Look up the numbered teaching item if one is listed. For a five-cast test, multiply each quantity by five, subtract your stock and compare that shopping list with the next option. At yellow, reassess after every few casts. At gray, stop for skill gains. A craft can still fill an order.");
const receive = section("Check the trade camp before spending",
  "For Alliance, visit the Azeroth Commerce Authority near Three Corners in western Redridge, around 10,73. On Horde check Durotar Supply and Logistics in the Barrens around 50,30. Inspect the recipe first. Its price in Merchant’s Favor is separate from its standing requirement.",
  "Read a Waylaid Crate’s full request before buying anything. Compare the price of a filled order with what you would earn selling the same materials. If the crate is on the Auction House, add its price to the input cost. Fill it, seal it and hand the completed crate to the matching faction. On Alliance, check Marcy Baker.",
  "A Craftsman’s Writ can help with standing. Read the named customer, exact item and quantity before committing. Carry the writ and the requested items to that customer. Recheck standing after the turn-in instead of assuming it also paid the recipe currency.",
  "For example, the Grizzly elixir needs 300 Alchemy, Honored and 240 Favor in the recorded offers. If you have 180, you need 60 more. An order paying 15 would take four repeats at that rate. Check the actual reward before comparing it with an order that covers the same gap in fewer trips.");


const intro = {
  alchemy: [97915,"Alchemist Mallory","Elwynn",40,48],
  blacksmithing: [97916,"Smith Argus","Elwynn",42,66],
  enchanting: [97917,"Betty Quin","Stormwind",53,74],
  engineering: [97918,"Sprite Jumpsprocket","Stormwind",62,31],
  "first-aid": [97919,"Michelle Belle","Elwynn",43,66],
  fishing: [97920,"Lee Brown","Elwynn",48,62],
  herbalism: [97921,"Herbalist Pomeroy","Elwynn",40,48],
  leatherworking: [97922,"Adele Fielder","Elwynn",46,62],
  mining: [97923,"Gelman Stonehand","Stormwind",59,38],
  skinning: [97924,"Helene Peltskinner","Elwynn",46,62],
  tailoring: [97925,"Eldrin","Elwynn",79,69],
  cooking: [96626,"Tomas","Elwynn",44,66]
};
const starter = p => {
  const [id,teacher,zone,x,y] = intro[p];
  return section("Camping 101 for " + name(p),
    "Start with your region’s version of The Great Outdoors. Look for the " + name(p) + " follow-up after training the profession. The regional quests are alternatives. Check the quest log first if an instructor has no offer.",
    "One Alliance route uses quest #" + id + ". Check " + teacher + " in " + zone + " near " + x + "," + y + " on the map. If you started elsewhere, follow your own objective marker. The instructor can differ even when the skill reward is the same.",
    "Look in your learned recipes for " + campRows(p)[0][1] + ". Check the ingredient list below and make one kit before buying any higher blueprint. Learning a recipe and placing the object are separate actions.");
};
const smith = section("Branch and plan costs to check in person",
  "On Alliance, talk to Myolor before shopping for the specialization hand-in. The Armorsmith lead calls for four Ornate Mithril Helms, two Ornate Mithril Boots and an Ornate Mithril Breastplate. Compare the Mithril Order path with commissioning the pieces.",
  "For Weaponsmith, check the alternative basket of four Moonsteel Broadswords, four Massive Iron Axes, two Heavy Mithril Axes and two Big Black Maces. Review your quest objectives before picking a branch. Faction and quest variants exist.",
  "For Imperial Plate plans check Derotain in Gadgetzan. The reference exchanges cost 20 Thorium Bars apiece for belt, shoulders and bracers, 40 for boots, 50 for helm and 60 each for chest and legs. Those bars buy access. Budget the metal for the finished piece separately.");
const stationNames = {
  "alchemy-laboratory":"alchemy", "anarchists-workbench":"engineering", "arcane-forge":"enchanting",
  "fermenter":"alchemy", "iron-oven":"cooking", "loom":"tailoring", "master-forge":"blacksmithing",
  "molten-foundry":"mining", "sewing-machine":"leatherworking", "spinning-wheel":"tailoring", "tanning-rack":"leatherworking"
};
const stationTasks = {
  "alchemy-laboratory": "Bring the flask recipe and a separate pile for each brew. Use the Titans example below to count the oil and herbs for the order. The materials for the Laboratory stay in a separate bag.",
  "anarchists-workbench": "Put two Thorium Widgets aside before filling any gadget order. Verify that your engineer knows the plans and has the rare Essence of Anarchy in hand before using a place at the fire.",
  "arcane-forge": "Reserve the two shards and four essences for the forge before offering enchants. If an enchant also needs those materials, double-check the trade target and the quantity left over.",
  "fermenter": "Keep a Swiftthistle aside instead of selling the full stack. Take the Kingsblood and Leaded Vial too, then check which brews in your own pane request this station.",
  "iron-oven": "Check the oven requirement on the menu, especially Grilled Squid or Mightfish Steak. The oven consumes its own flour, water and spices. Do not count those toward the meal order.",
  "loom": "Set aside four Runecloth Bolts for the kit. At five cloth per bolt and one bolt per cast, hold back twenty cloth. This budget is separate from the bags or robes you plan to sew.",
  "master-forge": "Bring five Thorium Bars and two Rugged Leather for the station in addition to the Golem Heart. A normal Anvil is a separate kit and may be another requirement for your plan.",
  "molten-foundry": "Reserve the five regular Thorium Bars and bring Heavy Thorium Ore for the smelting test. Check the smelt is learned. One Foundry kit does not supply the ore you plan to process.",
  "sewing-machine": "Mark the Undeath Engine as reserved and keep five Rugged Leather plus a Rune Thread aside for the machine. Confirm which work orders actually require it before calling the group.",
  "spinning-wheel": "Prepare the Silk Bolts first. Recount the Fine Thread after making other garments. A crafter who has already placed a banner should ask another contributor to provide the wheel.",
  "tanning-rack": "Use the revised 125 skill requirement. Save the five Medium Leather instead of combining them into Heavy Leather. Bring two Simple Wood beyond whatever is needed to start the fire."
};
const pairKits = section("Plan one stop for both trades",
  "The Tanning Rack and Spinning Wheel together take four Simple Wood, six Fine Thread, five Medium Leather and five Bolts of Silk Cloth. Add one Simple Wood for a Basic Campfire. You need two eligible contributors to place both features.",
  "The rack moved to Leatherworking 125 in the November 6 hotfix. The wheel is a Tailoring 140 lead. Check the patterns before you travel. Stand by the correct station and inspect the missing requirement on one target recipe before making a batch.");
const overview = {
  druid: "For a form-focused character, Skinning and Leatherworking turn beast kills into armor kits and gear. For frequent healing runs, compare Herbalism and Alchemy against the cost of mana supplies.",
  hunter: "Skinning and Leatherworking let you work toward quivers, ammo pouches and later mail. If your real limit is a supply of parts and scopes, try Mining and Engineering instead.",
  mage: "Tailoring and Enchanting pair cloth drops with wands and gear turnover. Keep one stack for First Aid, and compare the market value of spare cloth pieces against their disenchant value.",
  paladin: "Check Mining and Blacksmithing if making your own armor is the goal. If you heal most nights, budget mana potions and elixirs against that occasional plate upgrade before committing.",
  priest: "Tailoring and Enchanting use cloth, support a leveling wand and give you a route for spare crafted gear. Choose Herbalism and Alchemy if recurring consumable supply is the harder problem.",
  rogue: "Skinning and Leatherworking suit a steady supply of leather armor. Compare Mining and Engineering if you want gadgets instead. Track poison ingredients separately when estimating the cost of a gathering trip.",
  shaman: "Skinning and Leatherworking are a route toward mail. Check the use and binding on the desired pieces. Herbalism and Alchemy can make more sense when one stock of herbs supplies both solo play and healing nights.",
  warlock: "Tailoring and Enchanting turn cloth into equipment and bags. Check specialty bag restrictions before committing Felcloth. If you need elixirs more often than upgrades, compare the cost of buying dyes with gathering your own herbs.",
  warrior: "Mining and Blacksmithing turn ore and stone into gear and upkeep supplies. If another smith already makes your armor, compare the same ore budget with an Engineering run for repair and utility items."
};
const regions = {
  dwarf: "Try Dun Morogh. Compare copper along the rock faces with a Skinning run on Crag Boars near your route.",
  gnome: "Try Dun Morogh for copper. Engineering’s Gnome benefit concerns device failures in Forever. It does not supply 15 extra skill points. Plan the same training stops as another race.",
  human: "Try Elwynn. The herb and alchemy leads are almost together around 40,48, while the Skinning and Leatherworking leads lie near 46,62.",
  "night-elf": "In Teldrassil, test a short herb loop before relying on ore. A Darnassus stop lets you scout future training with Ainethil and Telonis.",
  "high-order-skyborne": "On the Alliance side, compare a mainland herb circuit with collecting cloth while questing. If travelling to Elwynn, visit the two instructors near 40,48 on one stop.",
  orc: "Scout Durotar for copper and compare it with a Peacebloom and Silverleaf loop. Orgrimmar supports either Mining and Engineering or Herbalism and Alchemy.",
  troll: "Try a Durotar herb circuit first. Check Jandi and Yelmak in Orgrimmar on the same visit before spending the proceeds.",
  tauren: "Compare copper on the rocky fringe of Mulgore with low-skill herbs nearer your quest route. Visit Thunder Bluff to check training before a long circuit.",
  undead: "In Tirisfal compare gathering Silverleaf with skinning Duskbats. Keep cloth drops separate until you have trained First Aid.",
  "windshaper-skyborne": "For a Horde mainland route, compare Durotar herbs and ore before settling on a craft. Jandi and Yelmak are a short walk apart in Orgrimmar."
};
const comparisons = [
  section("Pick a pair by the order you want to fill",
    "For consumables, combine Herbalism with Alchemy. For gadgets, try Mining and Engineering. For plate, try Mining and Blacksmithing. For leather and later mail, Skinning and Leatherworking share materials. For bags and enchants, Tailoring can supply extra equipment to disenchant.",
    "If saving gold is the priority, test Skinning plus one map-tracked gathering skill. Kill and skin along a quest route while tracking herbs or minerals. Put your first sale toward training and bags before buying plans. For two map-tracked skills, check whether changing tracking repeatedly slows your circuit.",
    "Keep Cooking, Fishing and First Aid in the secondary budget. A healer may still want First Aid for the Superior and Major Healing Potion crafts. Fishing and Cooking can turn one outing into food for several nights."),
  section("Check the cost of changing course",
    "Inspect the two primary slots first. Removing a profession can erase learned skill and recipes. Price the replacement materials, rare patterns and travel before making that decision. Try buying the finished result from a guildmate for one week first.",
    "List the items you want and separate those you can buy from those bound to the crafter. A single personal recipe you will use for months can justify training. A tradable piece you replace tomorrow usually cannot.",
    "After a few sessions compare your own spend per raid and the value of completed sales. A recipe that gives steady skill gains may still have no buyers. Reserve scarce or time-limited inputs for confirmed demand.")
];
function pairs(path) {
  const last = path.split("/").pop();
  const key = Object.hasOwn(overview,last) || Object.hasOwn(regions,last) ? last : path.endsWith("/druid-professions") ? "druid" : "";
  const focus = key ? name(key) : "Your first profession pair";
  const sections = key ? [section(focus + " · first choices", overview[key] || regions[key],
    "Test the pairing on a short outing. Save enough for one five-cast batch and list the things you still had to buy. A scarce second input can matter more than the amount you gathered.")] : [];
  if(/best-professions-for-every-class/.test(path))sections.push(
    section("Price a job before spending a profession slot",
      "For Mage, Priest or Warlock compare Tailoring for permanent storage with Alchemy for repeat purchases. Two Runecloth Bags take ten bolts, four Rugged Leather and two Rune Thread. Five Major Mana Potion crafts take fifteen Dreamfoil, ten Icecap and five Crystal Vials. Compare the one-time bag cost against several nights of potion use.",
      "For Warrior or Paladin compare a smith’s plate order against Engineering supplies. Truesilver Breastplate needs four Black Pearls as well as bars. If mining covers the metal but pearls are scarce, compare commissioning the chest and spending your own skill points on devices.",
      "For Druid, Rogue, Hunter or Shaman, compare the cost of a leather or mail upgrade with supplies for the job you actually play. A single Devilsaur glove order uses as much Rugged Leather as six Rugged Armor Kit crafts. A Hunter using ammunition should also price Thorium Shells. A healer should compare repeated potion purchases before investing in a rare armor pattern."),
    batchSheet("Price alternative class orders",craftRows.filter(([,r])=>[18405,17580,9974,19791,19084,19058,19800,19085,17574].includes(r[0])),5));
  sections.push(...comparisons, section("Class options", ...Object.entries(overview).filter(([id])=>id!==key).map(([id,v])=>name(id)+" — "+v)),
    section("Where to start",rankNotes, ...books.map(p=>name(p)+" — "+(field[p]?.[1] || lessons[p]?.[4]))));
  if(!key) {
    sections.push(section("A first trip for each gathering skill", ...Object.keys(field).map(p=>name(p)+" · "+field[p][0])),campRules,packCamp,campProvision,
      batchSheet("Compare a small order before choosing a trade",firstCrafts,3));
  }
  if(!key && path.endsWith("/professions"))sections.push(linkage.pairs);
  return make(focus + (key ? " profession choices" : ""), sections, [rankBasis,mapBasis]);
}
const ledger = section("Decide what belongs on the Auction House",
  "Sort your bags into committed materials, items to sell today and stock you can wait on. Ask the vendor for a floor price, then look up the same quality and stack size at auction. Divide the whole listing price by its quantity before comparing.",
  "For a batch, subtract the expected cut, any lost deposits, travel and purchased inputs from the sale. Value gathered inputs at what you could have sold them for. Compare that remainder with selling materials directly. Do not count a deposit returned on sale as income.",
  "For example, 20 cloth at 3 silver each is a 60 silver alternative. A finished item using all that cloth plus 10 silver of other inputs needs more than 70 silver after fees to beat it. Selling at 80 silver and losing 12 to charges leaves only 68. The cloth wins.",
  "Post a small sample at the quantity a buyer can actually use. Record the net mail receipt or expiry. If you sell two of five stacks, use two sales in the next forecast. A high asking price on the remaining three is not income.");
const cloth = section("Choose a cloth run",
  "Use short Classic scouting loops and inspect the actual drops. For Wool try the lower camps of humanoids in Hillsbrad. For Silk compare the higher camps in Arathi with Scarlet Monastery if you already have a group. Solo players should include all travel and recovery time.",
  "For Mageweave, scout the pirate camps on the eastern Tanaris coast. Compare Runecloth from higher-level humanoids in the Plaguelands. Change areas if the first few groups drop the wrong cloth. Keep valuable greens apart so one lucky drop does not skew the comparison.",
  "Count only the cloth left after replacing bandages and meeting orders. For example, ten Silk Bandage casts use ten Silk Cloth, while ten Heavy Silk casts need twenty. Convert cloth to bolts only after setting aside that reserve.");
const timing = section("Compare two runs fairly",
  "Empty a working bag and mark a starting landmark. Walk a ten-minute loop, include time spent fighting and return to that landmark. Write down exactly what you gained, what you spent and which stretches were empty.",
  "Repeat once on a different route. If a 12-minute trip produces 18 useful materials and a 20-minute trip produces 25, the shorter circuit wins at 90 per hour against 75 before travel. Check a second lap to see whether the first was unusually rich.",
  "Recalculate after deducting the time to reach a vendor, trainer or bank. If one circuit is crowded, reversing direction or changing your start time costs less than crossing a continent for a small difference.");



// Join by spell ID so a recipe with a similar label never inherits another
// recipe’s facility. WoW-Professions Forever, station pages, 13 Dec 2026.
// The foundry page lists the one smelt inline. Atlas supplies its spell ID.
const stationSpells = {
  "alchemy-laboratory":[17632,17638,17636,1293559,1293560,1293561,1293562,17634,17637,17635],
  "anarchists-workbench":[1308180,1308179,1308178,1308184,1308186,1308183,1308185,1266930,1266932,1266942,1266931,1266933,1266941,1266943,1306546,1293849,1293850],
  "arcane-forge":[1248650,1249128,1249152,1249154],
  "fermenter":[3449,3454,11456,1249632,11473],
  "iron-oven":[18240,18242,18244,18247,1250144,1250147,1250158,1250146,18245,18246,1250152,1250145,1250143,1250148,1294014,1250149,24801],
  "loom":[18457,18458,18456,24902,24903,24901,1297123,1297120,23665,23663,1297124,1297121,22866,18454,1297125,1297122,18455,1257495,1306545],
  "master-forge":[1252344,1252346,1252345,1252368,16990,16994,1252367,16992,16988,16995,16993,27830,27832,1252366,1297141,1297138,1297142,1297139,16724,1297143,1297140,1252350,1252347,16745,16742,16744,23633,16729,1252349,1252348,16741,27829],
  "molten-foundry":[1306126],
  "sewing-machine":[19094,19107,24654,19054,22923,23629,1254968,1254969,1254967,1254970,1255017,19097,22921,19095,22922,26279,23706,23704,1255015,1255012,1255016,1255014,1255013,22926,22927,22928,1306532],
  "spinning-wheel":[1257421,1257428,1257438,1257446,1257452,1257458,1257468,1257475,1257481,1257420,1257427,1257437,1257445,1257451,1257457,1257467,1257474,1257480,1257423,1257430,1257440,1257448,1257454,1257460,1257470,1257477,1257483,1257422,1257429,1257439,1257447,1257453,1257459,1257469,1257476,1257482,1257424,1257431,1257441,1257449,1257455,1257461,1257471,1257478,1257484,1257419,1257426,1257444,1257450,1257456,1257466,1257473,1257479,8770,1257436,3862,12067,12070,12092,18422,19435,18440,18436,23664,23662,18447,22902,18448,22870,22867,22868,18452,22869],
  "tanning-rack":[1255087,1255081,1255080,1255071,1255070,1255064,1255063,1255085,1255078,1255068,1255062,1255086,1255079,1255069,1255011,1255007,1255003,1255084,1255077,1255067,1255009,1255005,1255001,1255083,1255076,1255066,1255061,1255010,1255006,1255002,1255082,1255075,1255065,1255060,1255008,1255004,1255000,23399,3778,22711,10619,10621,10630,19047,10647,10632,10650,19050]
};
function stationPlan(key, db) {
  const p = stationNames[key];
  const recipes = formulas[p].filter(r=>stationSpells[key].includes(r[0]));
  const label = name(key).replace("Anarchists","Anarchist’s");
  const kit = campRows(p).find(r=>r[1].replace("'","’")===label);
  const required = kit ? " You need "+name(p)+" "+kit[2]+" to deploy your own kit." : "";
  return grid("What to make at the "+label,
    "Plan around a 15-minute station at a campfire."+required+" If you know a recipe before you can deploy its facility, ask a qualified crafter to put one down. Check the required station turns green before spending ingredients. The shared one-hour placement cooldown makes a failed setup expensive. Each row gives one craft, separate from kit materials. Search by spell number, output, source or ingredient.",
    ["Recipe","Access","One craft","Teaching item leads"],recipes.map(r=>{
      const item=db.items[r[5]];
      const leads = origin(item);
      return [r[1]+" · spell #"+r[0],skill(r)+" · "+access(r),r[6],leads||"Check your trainer or a recipe link before buying supplies"];
    }));
}
function origin(item){
  return [["vendor","Seller"],["reward","Quest"],["drop","Loot"],["find","Object"]]
    .map(([k,label])=>item?.[k]?.length?label+" · "+item[k].join(" / "):"").filter(Boolean).join(" • ");
}

const tradeIds = {alchemy:171,blacksmithing:164,cooking:185,engineering:202,"first-aid":129,fishing:356,
  herbalism:182,leatherworking:165,tailoring:197,enchanting:333,mining:186,skinning:393};
const tradeCategories = {alchemy:-181,blacksmithing:-121,cooking:-304,engineering:-201,"first-aid":-324,
  fishing:-101,herbalism:-24,leatherworking:-182,tailoring:-264};

function tradeRoutes(p,db){
  const all=Object.entries(db.quests);
  const category=tradeCategories[p], index=tradeIds[p];
  const camp=all.filter(([,q])=>q.category===-666 && q.name==="Camping 101: "+name(p));
  const starts=all.filter(([,q])=>q.name==="The Great Outdoors");
  const rows=all.filter(([,q])=>q.category!==-666 && (q.trade?.[0]===index || (category && q.category===category)));
  const out=[];
  if(camp.length)out.push(grid("Pick your local Camping 101 route",
    "At level 4 or later, find the local instructor and complete The Great Outdoors at a campfire nearby. Learn "+name(p)+" before asking for the follow-up. Take just the local variant of Camping 101. If a second name appears at the same location, follow the quest number in your log. You do not need to tour all seven starting regions.",
    ["Region","First assignment","Camping 101","Report to"],camp.map(([id,q])=>{
      const entry=starts.find(([i,a])=>a.start===q.start && q.prior?.includes(Number(i)));
      const place=q.start?.split(" · ")[1]?.split(" (")[0]||(q.start==="Eric Brighthammer"?"Dun Morogh":"Check quest region");
      return [place+" · "+(q.side==="A"?"Alliance":q.side==="H"?"Horde":"Check faction"),
        entry?entry[1].start+" · #"+entry[0]:q.start||"Check local instructor",
        "#"+id+" · "+name(p)+" "+(q.trade?.[1]||1),q.end||"Follow the instructor’s marker"];
    })));
  if(rows.length)out.push(grid(name(p)+" quests by skill and faction",
    "Start with your faction and your current profession skill. A quest can ask for a character level as well. Look up each earlier number first. Some chains begin outside this trade or offer more than one starting point. When an ingredient has several sources, the arrow gives a lead. Count what your own log requests before traveling.",
    ["Assignment","Pickup and requirements","Objective leads","Handoff"],rows.sort((a,b)=>(a[1].trade?.[1]||0)-(b[1].trade?.[1]||0)||a[0]-b[0]).map(([id,q])=>{
      const before=(q.prior||[]).map(n=>(db.quests[n]?.name||"Earlier quest")+" #"+n).join(q.group?" and ":" or ");
      return [q.name+" #"+id+" · "+(q.side==="A"?"Alliance":q.side==="H"?"Horde":"Check faction"),
        [q.start||q.zone||"See log",q.min && "Level "+q.min,q.trade?.[1] && name(p)+" "+q.trade[1],before && "After "+before].filter(Boolean).join(" · "),
        q.objectives?.join(" • ")||"Read the active assignment",q.end||q.zone||"See your map"];
    })));
  return out;
}

function branchPlan(p,path){
  if(p==="engineering")return [
    section("Choose the device you will actually use",
      "At level 30 and Engineering 200, decide where your travel device should take you. Gadgetzan favors Gnomish Engineering. Everlook favors Goblin. A crafted item can be tradable while the recipe is restricted, so compare the use requirement as well as the recipe. For example, a Gnomish Battle Chicken binds to the maker. A Goblin Sapper Charge can change hands.",
      "Choose carefully before signing The Pledge of Secrecy. Switching can cost an entire profession rebuild and rare schematics. Leaving before Show Your Work is complete can leave the original commitment in force. Check the active quest and your recipe book before making any irreversible change."),
    grid("From referral to Show Your Work",
      "Accept the referral at your end of the route. Visit the specialist, accept the pledge, use the document from your bags and return it. Count finished products for Show Your Work. A cast can create more than one unit. Save spare tubes and check Mazk Snipeshot in Booty Bay for the Accurate Scope schematic.",
      ["Choice","Start","Pledge and delivery","Finished goods"],[
        ["Gnomish · Alliance","Springspindle Fizzlegear in Ironforge · #3632","Tinkmaster Overspark · #3640 then #3641","6 Mithril Tubes, 1 Accurate Scope, 2 Advanced Target Dummies"],
        ["Gnomish · Horde","Tinkerwiz in Ratchet · #3637, then take the boat to Booty Bay","Oglethorpe Obnoticus · #3642 then #3643","6 Mithril Tubes, 1 Accurate Scope, 2 Advanced Target Dummies"],
        ["Goblin · both","Tinkerwiz in Ratchet · #3633, then travel south to Gadgetzan","Nixx Sprocketspring · #3638 then #3639","20 Big Iron Bombs, 20 Solid Dynamite, 5 Explosive Sheep"]
      ])];
  if(p==="blacksmithing")return [smith,section("Choose a specialist at level 40 with Blacksmithing 200",
    "In Ironforge ask Myolor for the branch you want. Find Grumnus Steelshaper for armor or Ironus Coldsteel for weapons. In Orgrimmar check with Krathok Moltenfist, then speak to Okothos Ironrager for armor or Borgosh Corebender for weapons. Make that choice before placing orders.",
    "For armor on a budget, price the seven finished pieces against the cost of your missing plans. To make your own, trace The Mithril Order through Galvan to Trenton in Gadgetzan. The three assignments numbered 2771–2773 lead to the ornate pieces. Do the prerequisite work before spending materials on the final set.",
    "For weapons, check Zarena Cromwind in Booty Bay for Moonsteel Broadsword plans, Jaquilina Dramet at Nesingwary’s camp for Massive Iron Axe plans and Brikk Keencraft in Booty Bay for training. Once specialized, compare the three level 50 routes in Everlook. Look up Sweet Serenity for hammers, Snakestone of the Shadow Huntress for axes or Corruption for swords before assembling your dungeon party.")];
  if(p!=="leatherworking")return [];
  const choices=[
    ["dragonscale","Dragonscale · prepare four pieces and ten scales",
      "Pick up patterns #8395 and #8398 for the Tough Scorpid Breastplate and Gloves. The Wastewander Bandit and Thief in Tanaris are leads in that order. Make two pairs of gloves and two breastplates. Bring ten Worn Dragonscales separately. Keep those apart from the Scorpid Scales used in crafting.",
      "Alliance players take #5141 to Peter Galen in Azshara. Horde players take #5145 to Thorkaf Dragoneye in the Badlands."],
    ["elemental","Elemental · assemble four matching pairs",
      "Collect two each of Heart of Fire, Globe of Water, Core of Earth and Breath of Wind. Trade surplus drops for the missing pair before crossing continents. The quest table below lists places to look for all four.",
      "Alliance players take #5144 from Sarah Tanner in Searing Gorge. Horde players take #5146 from Brumn Winterhoof in Arathi Highlands."],
    ["tribal","Tribal · finish the Wild Leather chain first",
      "Begin in Feralas with Pratt McGrubben for Alliance or Jangdor Swiftstrider for Horde. Bring Thick Leather to open the shoulders, vest and helmet tasks. Complete all three before the boots and leggings. Keep Wildvine for the exchanges and save the patterns you earn.",
      "Finish Master of the Wild Leather (#2853 or #2860). Make the Wild Leather Vest and Helmet for the final delivery. Bring one of each to Caryssia Moonhunter in Feralas for Alliance #5143 or Se’Jib in Stranglethorn for Horde #5148."]
  ];
  return [section("Decide before the final hand-in","Plan for level 40 and Leatherworking 225. Your choice locks out the other two paths. Compare the recipes you intend to wear or sell first, then make only the goods on your chosen branch."),
    ...choices.sort((a,b)=>Number(path.includes(b[0]))-Number(path.includes(a[0]))).map(([,heading,...steps])=>section(heading,...steps))];
}
const moonwellGuide = () => [
  section("Pick up the pattern and make one bolt",
    "Train Artisan Tailoring and reach 230. Buy Pattern #14526 from Qia in Everlook, Winterspring at 61.2, 37.2. Allow 1 gold 80 silver for the quoted price before checking your own discount. Learn it, confirm you have two Felcloth and inspect the cooldown before leaving town.",
    "Move into a moonwell with your recipe window open. If Mooncloth still shows a missing facility, step farther into the water. Craft once and read the new cooldown before scheduling a second pair of Felcloth. Put the Mooncloth aside for an order or compare its sale price against the cost of replacing both Felcloth."),
  grid("Moonwells by travel route",
    "The first number is east, the second south. Use the zone map named in the first column. Positions are rounded. If hostile guards block a well, choose an outdoor alternative before committing to a city trip.",
    ["Map","Coordinates","Approach"],[
      ["Stormwind City","35.4, 65.4","Alliance · use the Park. Step into the pool."],
      ["Darnassus","39.2, 85.6","Alliance · Temple of the Moon, close to the south end of the city."],
      ["Ashenvale","60.2, 72.9","From Orgrimmar use the road south of Raynewood and look south of the road."],
      ["Ashenvale","59.3, 60.0 or 53.6, 46.1","Avoid Raynewood guards on a Horde character."],
      ["Darkshore","37.8, 44.0","Use the stop when passing Auberdine."],
      ["Moonglade","46.2, 45.4 or 52.5, 41.5 or 48.6, 33.0","Try the nearest of the three around Nighthaven."],
      ["Feralas","58.1, 44.1 or 60.2, 46.3","Use the mainland wells near Dire Maul."],
      ["Feralas","32.6, 43.9","Alliance · Feathermoon island has guards."],
      ["Duskwood","49.2, 33.3","Approach the center of the zone from the south."],
      ["Thousand Needles","7.9, 18.6","Thalanaar, near an Alliance flight point."],
      ["Silithus","49.0, 37.7","Check during a Cenarion Hold stop."],
      ["Desolace","67.7, 9.8","North of the main quest circuit."],
      ["Stonetalon Mountains","36.8, 7.9","Allow time to travel to the northwestern edge."],
      ["Felwood","32.3, 66.6 or 35.1, 59.7","Corrupted pools on a Felcloth run. Check whether the recipe activates here. Ashenvale is a backup."]
    ]),
  batchSheet("Spend one Mooncloth cooldown wisely",formulas.tailoring.filter(r=>r[6].includes("× Mooncloth")).map(r=>["tailoring",r]),1)
];
const lockSteps = () => grid("Choose a lock for your current skill",
  "Multiply character level by five for the skill ceiling, up to 300. At level 16 you can reach 80, at 20 you can reach 100 and at 45 you can reach 225. The skill in the table is a starting point for that part of the route. Same-name boxes can have different requirements.",
  ["Skill","Location","Pick this lock","When to switch"],[
    ["1–100","Redridge · Alther’s Mill or the ship south of Ratchet","Start on the practice containers for your faction.","Stop at 80 if still level 16. Keep the poison-chain objective separate."],
    ["100–150","Ashenvale · Zoram Strand","Waterlogged Footlockers along the shore.","From 110 add submerged boxes. Stay on dry land if competition is low."],
    ["100–150","Hillsbrad · Durnholde or the Wetlands shore north of Menethil","Battered Footlockers away from patrols.","Come back at 110 for the harder version of the same name."],
    ["150–225","Badlands · Angor Fortress","Work upstairs on Battered Footlockers first.","From 175 head down to the Dented ones. Check for gains after 215."],
    ["150–225","Desolace · northwest coast","Waterlogged, then Mossy farther north at 175.","At 175 the lake outside Sunken Temple is another Mossy route. Allow for air and fish."],
    ["200–225","Searing Gorge · Slag Pit","Dented Footlockers on the lower tier.","Change floors when they turn gray."],
    ["225–300","Slag Pit upper tier or Lost Rigger Cove in eastern Tanaris","Dented Footlockers on the upper route or around the pirate camp.","The last ten points may take many more attempts. Check for a level cap before changing zones."]
  ]);
const garden = () => section("From seed bag to harvest",
  "Bank Commonplace, Uncommon, Unusual and Scarce seeds separately as you gather. Take a single stack to the first trial. At Herbalism 140 look for Greenhouse blueprint #273106 from Shadetooth in the Wetlands excavation. The recipe needs two Simple Wood, one Purple Lotus and one Arthas’ Tears. If you cannot yet gather those herbs yourself, price the kit before commissioning the two herbs.",
  "Start the fire outdoors. Place the Greenhouse and aim one seed at the planter. Watch for a harvestable herb and gather it before the 15-minute camp expires. Keep the time until harvest separate from your travel time. Compare the herbs recovered against a normal gathering lap of the same length.",
  "At 300, investigate Tendris Warpwood in Dire Maul for blueprint #273120. The Seed Hybridizer costs four Mountain Silversage, two Runecloth and one Crystal Vial. Try seeds from the same grade and count how many remain, how many return at the original grade and how many upgrade. The beta observations did not establish the odds for each result. No seed promises a specific harvest.");
const contest = () => [
  section("Get to Booty Bay before the starting call",
    "Plan for Sunday at 14:00 server time. Check the realm clock, train Expert Fishing and reach 150 base skill. Add a pole and lure to aim for 225 effective skill. Test a normal cast, set your Hearthstone to Booty Bay and leave the return available.",
    "At the zone announcement, fish in a coastal School of Tastyfish. Recast when the bobber lands outside. Continue to the next pool immediately when it vanishes. Count Speckled Tastyfish separately from rare rewards. Hearth at 40 and turn in to Riggle Bassbait. Past events had up to 250 winners and some schools ended early. Check the event call before assuming there is still a prize."),
  grid("Spend the right catch", "Decide on your goal before trading a single fish. Keep the 40 for Riggle intact while prizes remain. Exchange the catch before leaving. Tournament fish expire after four hours of real time. The standard winner package includes the weekly Master Angler title, Arcanite Fishing Pole (+35) and one Extravagant Extravaganza Coin.",
    ["Offer","Turn-in","Decision"],[
      ["One winner coin","Tournament rewards","Choose swimming and underwater travel with Hook of the Master Angler or water walking with Surfer Shoes."],
      ["One winner coin","Collection rewards","Choose the Fishing Hat (+5), Empty Fish Bucket or Bitter Baitling. Five wins cover all five choices if the prices stay the same."],
      ["1, 5 or 10 spare Tastyfish","Jang","Compare the offered coin bags. The beta bottle exchange may be absent."],
      ["Brownell’s Blue Striped Racer","Fishbot 5000","Nat Pagle’s boots add 5 skill."],
      ["Dezian Queenfish","Fishbot 5000","Save the permanent +5 line for a pole you will keep."],
      ["Keefer’s Angelfish","Fishbot 5000","Compare the Lucky Fishing Hat to your current head slot."]
    ])
];

function workshop(p,path,db) {
  const list = formulas[p];
  const body = [];
  const learn = lessons[p];
  const topic = name(p);
  const trainer = path.endsWith("-trainers") && !path.includes("leveling");
  const specialty = /specialization|gnomish-vs|dragonscale|tribal-|elemental-leatherworking/.test(path);
  const recipes = /all-.*recipes|patterns|plans/.test(path);
  const quest = path.includes("/quests/");
  const prefix = path.split("/").pop().split("-")[0];
  const focus = specialty ? name(path.split("/").pop()) :
    quest ? topic + " quest planning" : trainer ? topic + " trainers" : recipes ? topic + " recipe book" :
    path.endsWith("how-to-fish") ? "Learning to fish" :
    path.includes("diy-heirloom") ? "Low-level enchants for a second character" :
    path.includes("disenchanting") ? "Disenchanting and material costs" :
    path.includes("moonwell") ? "Mooncloth and moonwell planning" :
    path.includes("whimsy") || path.endsWith("qixiang-qiyu") ? "Whimsyfin and cooking the catch" :
    path.endsWith("leather-farming") ? name(prefix) + " Leather farming" :
    path.includes("seeds-work") ? "Herb seeds and the Greenhouse" :
    path.includes("extravaganza") ? "Fishing the Stranglethorn contest" :
    path.includes("fishing-and-cooking") ? "Fishing and Cooking together" :
    path.includes("early-bags") ? "Choosing and making early bags" :
    path.includes("leveling") ? topic + " from 1 to 300" : topic + " in Forever";
  const basis = [rankBasis,campBasis,"Forever Atlas AtlasQuestIndex • regional Camping 101 quest IDs."];
  const train = section(topic + " training leads · Classic reference", learn?.[4] || field[p][1],rankNotes);
  if(p==="leatherworking"&&recipes)body.push(
    section("Choose a leather or mail order",
      "For two inexpensive Wicked Leather pieces, compare Gauntlets at 235 and Bracers at 240. Both use eight Rugged Leather, one Black Dye and one Rune Thread. Reserve sixteen leather, two dye and two thread for both. Pattern #15725 teaches the gloves and #15728 the bracers. If one is missing, start with the pattern you own.",
      "For a Tribal order, compare the two Devilsaur pieces. Gloves and leggings together cost 60 Rugged Leather, 22 Devilsaur Leather, one Cured Rugged Hide and two Rune Thread. Eight Devilsaur Leather covers gloves first. Save fourteen for the legs if those replace a weaker piece.",
      "For Dragonscale mail, compare the Black Dragonscale chest and legs. Together they use 80 Rugged Leather, 120 Black Dragonscale, two Cured Rugged Hide and four Rune Thread. The legs also need four Enchanted Leather. Ask about the enchantment cost before committing all your scales."),
    batchSheet("Compare patterns for the same material stock",list.filter(r=>/Wicked Leather|Devilsaur|Black Dragonscale|Wildthorn Mail|Invulnerable Mail|Helm of the Great Chief/.test(r[1])).map(r=>[p,r]),1));
  if (trainer) body.push(train);
  if (quest) body.push(starter(p));
  if (specialty) {
    body.push(...branchPlan(p,path));
    basis.push("WoW-Professions Forever specialization guides • delivery counts and branch restrictions. Compare your actual quest variant before buying.");
  }
  if (quest || specialty) body.push(...tradeRoutes(p,db));
  if (path.includes("seeds-work")) {
    body.push(garden());
    basis.push("Method • Herbalism camp research, with Forever Atlas item drop leads for both blueprints.");
  }
  if (path.includes("extravaganza")) {
    body.push(...contest());
    basis.push("Method • Stranglethorn Fishing Extravaganza observations. Timing, closing conditions and prizes can vary by event.");
  }
  if (path.includes("diy-heirloom")) body.push(section("Give a leveling piece a longer life",
    "Pick a pair of bracers the new character can use right away. Inspect its binding text and check the enchant’s target restrictions. Preview it in the enchanting window. Cancel before spending any dust if the level or slot is rejected. A crafted item with an enchant still follows the normal binding rules.",
    "For survival, budget two Strange Dust for Minor Stamina. For a caster who wants Spirit, price one Lesser Magic Essence for Minor Spirit. If Agility suits your character, compare the price of one Strange Dust and two Lesser Magic Essence for Minor Agility. Choose one effect. Applying another enchant to that slot can replace the first.",
    "Check the tooltip after enchanting and again before sending it to the alt. On the receiving character, compare the equipped stats before and after. Write down what you spent and the level when you replace the piece. Repeat on the next character only if the benefit lasted long enough to justify the cost."));
  if (path.endsWith("how-to-fish")) body.push(section("Land the first catch",
    "Learn Fishing, equip a pole and place the Fishing spell on an action bar. Face open water with room for the bobber. If the game rejects the cast for depth, move along the shore and face toward deeper water.",
    "Cast once. Keep your pointer over the bobber. Listen for the splash and watch the bobber dip. Right-click the bobber on the bite and collect your loot. Casting a second time while waiting starts a new attempt.",
    "If you repeatedly miss the bite, bring the camera closer and move away from other anglers so you can see your own bobber. For frequent escapes, try a lure or move back to easier water. Compare ten casts at each spot before buying another lure."));
  if (path.includes("disenchanting")) body.push(section("Estimate a disenchant before destroying gear",
    "Compare the actual vendor offer with the last few sales of this item. If an upgrade, a quest piece or a trade item is in the bag, move it away from the sample. Start with a spare you own and are happy to lose.",
    "Choose Disenchant in your profession or spell book, select the spare and collect the result. Check that the correct item disappeared. Record material, quantity, item level and quality. Keep weapons and armor in separate samples.",
    "Suppose four comparable items produce six dust worth 2 silver each and one essence worth 8 silver. That is 20 silver total, or 5 per item before selling costs. For a piece vendoring at 6 silver the guaranteed sale beats this small sample. Recheck with more pieces before buying for resale."));
  if (path.includes("moonwell")) {
    body.push(...moonwellGuide());
    basis.push("WoW-Professions Forever and Method • moonwell map pins. Qia’s position and cloth recipe come from the local records.");
  }
  if (path.includes("early-bags")) body.push(section("Spend for the slot you need",
    "Inspect the bag slot first. A reagent-only bag will not hold ordinary quest loot. Compare a vendor bag against the actual cost of making a Linen Bag. Divide by the number of new usable slots after replacing the old bag.",
    "For a reagent slot, compare the Linen Reagent Bag with the Light Leather Reagent Bag. The latter needs eight Light Leather, one Cured Light Hide and three Coarse Thread. Skip a purchase that would delay the training rank you need for a better bag."));
  if (path.endsWith("qixiang-qiyu")) {
    body.push(...fishingCostumes);
    basis.push("Method Forever • costume outcomes and fishing locations in Redridge and the Barrens.");
    const formula = formulas.cooking.find(x=>x[0]===1252566);
    body.push(section("Make one Savory Whimsyfin Delight",bill(formula),
      "Look for teaching item #251526 and make sure Cooking recognizes it before buying more fish. Bring the uncooked Whimsyfin and Mild Spices to a Cooking Fire. Confirm the output is #251525. Test a single helping in a safe area and check the aura for its duration before eating a second one."));
  }
  if (learn) {
    body.push(section("Your first order",learn[0],learn[1]),section("Move into higher skill bands",learn[2],learn[3]));
  } else {
    body.push(section("Pack for the first trip", field[p][0]));
  }
  if (!trainer) body.push(train);
  if (learn) {
    body.push(usage);
    const chosen = learn[5].map(id=>list.find(x=>x[0]===id));
    body.push(section("How to follow the route",
      "Work down the alternatives in order. At each stop, pick a learned recipe whose gray threshold exceeds your skill. Favor a useful recipe that has not turned yellow. Between two yellow choices, compare the material cost of five casts and which finished products you can use.",
      "For example, if the next choice opens eight points from now, make five of your present craft and read your new skill. Three gains leave five to go. Buy for a second short run only after rechecking the color. If the next formula is locked, keep your current one until you find a substitute or it goes gray.",
      "The groups below use the recipe’s yellow point to sort candidates. They are overlapping options, not guaranteed training levels. A listed teaching item can be a costly bottleneck. Check for a trainer alternative first."));
    for (const [low,high] of [[1,75],[76,150],[151,225],[226,400]]) {
      const candidates = chosen.filter(x=>x[3]>=low && x[3]<=high);
      if (candidates.length) body.push(section("Practice options · "+low+"–"+Math.min(high,300)+(high>300?" and final crafts":""),...candidates.map(bill)));
    }
    if (recipes || path.includes("early-bags")) {
      const rows = list.filter(r=>r[7]!=="Camping" && !chosen.includes(r) && (!path.includes("early-bags") || r[7].includes("Bags")));
      body.push(...appendix(p,rows));
    } else {
      const picks = list.filter(r=>r[7]!=="Camping" && !chosen.includes(r) && (
        r[8] || /Reagents|Armor Kits|Bags|Inert Enchanting Rods|Weapon Stones|Healing Potions|Runed Enchanting Rods|Flasks|Parts|Bandages|Draughts/.test(r[7])));
      if (picks.length) body.push(...appendix(p,picks));
    }
    basis.push(favorBasis);
  } else {
    basis.push(mapBasis);
    const route = field[p].slice(2);
    if (path.includes("extravaganza")) route.unshift(route.pop());
    if (path.endsWith("leather-farming") && p==="skinning") {
      const i = route.findIndex(x=>x.toLowerCase().startsWith(prefix+" leather"));
      if (i>0) route.unshift(...route.splice(i,1));
    }
    body.push(section("Scouting route · Classic leads to verify in Forever",...route), timing);
    if (p === "mining") body.push(usage,...appendix(p,list.filter(r=>r[7]==="Smelted Bars")));
    if (p === "fishing") {
      basis.push("Forever Atlas FishingGearData • 1.60.1.70959 pole and lure bonuses.");
      body.push(usage,section("Cooking the catch",...formulas.cooking.filter(r=>r[6].includes("Raw ") || r[0]===1252566 && !path.endsWith("qixiang-qiyu")).map(bill)));
      if (path.includes("fishing-and-cooking")) body.push(section("Keep both skills moving", ...lessons.cooking.slice(0,5)),campList("cooking"));
    }
    if (p === "herbalism") body.push(usage, section("Follow a dye order back to its herbs",...formulas.alchemy.filter(r=>r[1].endsWith("Dye")).map(bill)));
    if (p === "skinning") body.push(usage,...appendix("leatherworking",formulas.leatherworking.filter(r=>["Armor Kits","Reagents"].includes(r[7]))));
  }
  if (p === "blacksmithing") {
    if (!specialty) body.push(smith);
    basis.push("Forever Atlas SmithQuestBranches • Alliance hand-in leads and plan costs.");
  }
  if (!quest) body.push(starter(p));
  body.push(campList(p),campRules);
  if (learn && list.some(r=>r[8])) body.push(receive);
  const gap = path.includes("seeds-work") ? "The greenhouse workflow and same-grade hybridization are documented. Exact outputs and chances per seed are unconfirmed." : null;
  if (learn && (path.endsWith("/"+p) || p==="first-aid" || p==="cooking" && path.includes("leveling"))) body.push(trainingSheet(p));
  if (p==="mining" || p==="herbalism" || p==="skinning") body.push(orders(p));
  if (Object.hasOwn(orderOptions,p) && !quest && !specialty && !path.includes("moonwell") && !path.includes("seeds-work")) body.push(mixedOrders(p));
  if (p==="fishing") body.push(fishingGear,fishCosts);
  if (p==="first-aid") body.push(...triage,bandagePack,trainingMap(r=>r[0]===p,"First Aid from Apprentice through Artisan"));
  if (p==="fishing" && path.includes("leveling")) body.push(trainingMap(r=>r[0]===p,"Where to train while fishing"));
  return make(focus,body,basis,gap);
}
function stations(key,db) {
  const both = key==="zhigejia";
  const ps = both ? ["leatherworking","tailoring"] : [stationNames[key]];
  const study = both ? "Tanning Rack and Spinning Wheel" : name(key).replace("Anarchists","Anarchist’s");
  const body = [both ? pairKits : section("Prepare the "+study, stationTasks[key],
    "Check the blueprint against your current profession before opening it. If the correct profession is short of the required skill, keep the blueprint and finish training first. Carry the kit reagents and check the nearby camp has room before using them.")];
  for (const k of both?["tanning-rack","spinning-wheel"]:[key]) body.push(stationPlan(k,db));
  body.push(...ps.map(campList),campRules);
  if (!both && /tanning-rack|spinning-wheel/.test(key)) body.push(pairKits);
  if (key==="spinning-wheel") body.push(section("Prepare one roll of cloth",
    "Compare the recipe’s station text with the name of your deployed wheel. Check a single bolt first and count the cloth removed from your bags. Reserve enough raw cloth for the group’s bandages before starting a longer batch. If a later pattern requires a Loom, finish the wheel work first and arrange that facility separately."));
  for (const p of ps) {
    body.push(starter(p));
    const r = lessons[p];
    body.push(section("Prepare a "+name(p)+" order", ...(r ? r.slice(2,4) : field[p].slice(-2))));
  }
  body.push(usage);
  for (const p of ps) {
    const materials = formulas[p].filter(r=>r[7]!=="Camping" && /Reagents|Smelted Bars|Flasks|Parts|Bags|Armor Kits|Weapon Stones|Stamina Food|Wizard Oils/.test(r[7]));
    body.push(section(name(p)+" shopping examples", "Use these as ingredient references. For station requirements use the dedicated table above.",...materials.slice(0,18).map(bill)));
  }
  return make(study,body,[campBasis,rankBasis,favorBasis,"WoW-Professions Forever • "+study+" facility requirements, linked by spell ID to local recipe costs. Verify phase access and blueprint availability in game."]);
}
const arrows = [
  section("A first lap with Pick Lock",
    "The Olympus Rogue course places Pick Lock at level 16. Train it, put it on a reachable key and make sure you have the tools the tooltip asks for. Keep empty slots for containers and loot. Test a low-difficulty lock before travelling.",
    "The Alliance lead is Alther’s Mill in Redridge. Horde Rogues can scout the pirate ship south of Ratchet. Check the current quest and try the practice chests. A skill gain can stop before you reach your character’s cap. Change locks if one goes gray.",
    "Aim for 80 before pursuing the poison chain. On Alliance, speak to Master Mathias Shaw, then Agent Kearnen in Westfall. Check the tower objective and arrange help with Klaven Mortwake if needed. Return to Stormwind and check whether Touch of Zanzil still needs treatment."),
  section("Find the next useful lock",
    "For the middle stretch, scout the Zoram Strand and the coastal camps of the Wetlands. Start at the shallow end, surface between dives and check the next lock before leaving a productive stretch. Later Classic leads include the Badlands dig sites and the Scarlet camps of the Eastern Plaguelands.",
    "If your combat level is holding you back, ask friends to keep unopened lockboxes. Agree on one box at a time and keep each item with its owner through the trade window where supported. Do not buy an expensive stock of boxes until you know the skill color and whether the contents are worth the time.")
];
arrows.push(section("Gather a practice kit",
  "An engineer can check the Practice Lock recipe. For one cast gather one Bronze Bar, two Handfuls of Copper Bolts and one Weak Flux. For a trial order of three casts budget three bars, six handfuls and three flux. Try the first lock before asking for the rest.",
  "Keep distinct samples of Ornate Bronze Lockbox (#4632), Heavy Bronze Lockbox (#4633), Iron Lockbox (#4634) and Strong Iron Lockbox (#4636). Check each lock’s actual difficulty. Separate locks you cannot yet open from ones that open without a chance of skill gain.",
  "Agree on ownership before opening another player’s box. Keep one customer’s items in a separate bag and return the opened box to that customer. Record the box type and skill at opening so you know when to seek a harder lock."));
const scrolls = [
  section("Decipher a scroll as a Mage",
    "Find Comprehend Scroll in the General tab of your spellbook. Move a single dropped scroll into an obvious bag slot, take note of your skill and leave room for a result. At a safe stop, use the spell and target the scroll if asked.",
    "Before trying again, check for a changed item, a new effect on your character and a skill increase. Look at the spellbook as well as the bag. Use the item number to distinguish two scrolls that share an icon.",
    "Keep an ordinary combat setup for the experiment. A failed decipher was reported to cause a temporary sheep effect in beta. Test out of combat, away from patrols. Treat that behavior and any reported research unlocks as provisional."),
  section("Build a useful collection",
    "Sort unused scrolls into known results, untried types and copies. Spend duplicate low-value scrolls first when raising skill. Save an unusual drop until you know whether the attempt can consume it.",
    "For each success, record the item, skill, effect, target and duration. For travel effects, also note your starting zone and destination. Bring a return option and test it outside an instance. One outcome from one scroll cannot predict the next one.")
];
arrows.splice(1,0,
  section("Tell the quest boxes apart",
    "Horde · Check Wrenix of Ratchet #2382, then Plundering the Plunderers #2381. Find Wrenix north of Ratchet. Visit the apparatus beside him for Thieves’ Tools #5060 and the E.C.A.C. before walking south to the ship. The strongboxes below deck are for skill practice. Opening the separate treasure by the cannons can bring out a parrot. Use the quest device and check for Southsea Treasure #7968.",
    "Alliance · Follow Redridge Rendezvous #2281 to Lakeshire, then take Alther’s Mill. Check for tools. On the eastern road follow the lower branch to the mill. Work on practice boxes until you reach 25, try Lucius’ lockbox and check for Token of Thievery #7871. Stay for additional skill points after you have the token.",
    "Read your current cap before traveling. At five points per level a level 16 character stops at 80. If the number beside your skill already reads 80 of 80, gain a character level before making another circuit."),
  section("Plan the road to 300",
    "80–110 · Search the Zoram Strand shore and work outward through waterlogged boxes. If you are close to 105 and have a Scarlet Monastery Library group, check Worn Junkboxes #16883 instead.",
    "110–150 · Choose Windshear Crag if already in Stonetalon. Start around the mine entrance. For an Eastern Kingdoms route, run the Bluegill Marsh coast between murloc camps. Test a few boxes before committing to an underwater circuit.",
    "150–200 · Split Angor Fortress in the Badlands into two laps. Try the main floor and stairs, then the lower rooms. Progression can change within the same building. Around 175 bring the Sturdy Junkboxes #16884 collected in Zul’Farrak.",
    "200–275 · Start low in the Slag Pit in Searing Gorge. Around 220 try the upper ledges. If an entire loop gives no progress, check the box difficulty and your skill cap before finding another location.",
    "250–300 · Alternate Tyr’s Hand in Eastern Plaguelands with Heavy Junkboxes #16885 from Dark Iron pockets in Blackrock Depths. At 275 your cap requires level 55. For the last point to 300 plan on reaching level 60."));
scrolls.unshift(section("Two ways to build a scroll supply",
  "Check the Mage trainer at level 6 for Comprehend Scroll. Keep the action on a spare bar and find the matching Comprehension number in your character skills. Sort unread drops into their own bag row. These are the items to spend when the goal is raising skill.",
  "Turn in a first library book to unlock Study. Bring a Light Feather #17056 to the Stormwind or Undercity library. Use Study, check the reported hourly cooldown and open Bundle of Scrolls #277651. The contents arrive ready to use, so they do not provide deciphering practice.",
  "Track skill and level separately. New scroll groups are reported around skill 1, 15, 50 and 175. The resulting item may require level 5, 16, 25 or 46 respectively, with exceptions. If your first success creates something unusable, check the level requirement before trying the same scroll again."));
scrolls.push(section("Spend or bank the result",
  "From skill 1 · Rat Familiar #275069 is an early Intellect option. Compare Lesser Flame #274947 for Fire casts and Chillknife #275067 for a dagger setup. A saved Scroll of Comprehension #215257 is useful when a temporary skill gain will put an existing stack in reach.",
  "From 15 · Frog Familiar #277483 is the next Intellect option. Compare Frost #277485 with Striking #277486 and Baleflame #277487. For a beast encounter check Confuse Beast #277484. Keep the saber scroll apart from ordinary temporary effects.",
  "From 50 · Cat Familiar #277493, Accuracy #277494 and Quickening #277495 support different casting plans. For an elemental check Rebuke Elemental #277491 and its target level limit. Carry Khadgar’s Unlocking #277492 for an eligible low-difficulty lock. Check the tooltip for its limit before promising to open a box.",
  "From 175 · Compare Greater Flame #277500 and Greater Frost #277501 according to the school you actually cast. Check Precision #277502 if you alternate schools. The local index also names Spellbreak #277503. Confirm its current effect before reserving the slot."),
  section("Match the three rare conversions",
    "Skill 15 · Save Scroll of the Saber #277490 for Blade of Silverlaine #273637 from Baron Silverlaine in Shadowfang Keep. Look for Coldflame Saber #276631 in the result preview.",
    "Skill 50 · Scroll of the Blade #217496 pairs with Hypnotic Blade #7714. The expected result is Narpas Sword #217497. Confirm you can equip it before committing an item you use for casting.",
    "Skill 175 · Check Scroll of Wit #277504 against Witchblade #13964 for Wit’s Edge #276632. Decide who will own the result before starting. Inspect the binding rules, keep a spare equipped item and stop if the target or expected output differs."));
// AtlasQuestIndex Quest objectives and equal faction reputation fields.
// Quest, starting writ, requested product, reputation for the relevant faction.
const deliveries = [
  [94004,264011,3391,75],[94212,264012,3383,75],[94213,264013,3385,75],[94214,264014,6048,75],[94215,264015,5634,75],
  [94216,264016,3390,75],[94217,264017,3388,75],[94218,264018,8951,75],[94219,264019,5996,75],[94220,264020,5540,75],
  [94221,264021,11128,75],[94222,264022,5541,75],[94223,264023,15869,75],[94224,264024,3491,75],[94225,264025,2865,75],
  [94226,264026,3485,75],[94227,264027,3848,75],[94228,264028,3484,75],[94229,264029,5507,75],[94230,264030,4384,75],
  [94231,264031,4383,75],[94232,264032,4381,75],[94233,264033,6712,75],[94234,264034,4373,75],[94235,264035,7506,75],
  [94236,264036,4380,75],[94237,264037,8069,75],[94238,264038,18662,75],[94239,264039,5958,75],[94240,264040,7349,75],
  [94241,264041,2317,75],[94242,264042,7358,75],[94243,264043,7371,75],[94244,264044,4252,75],[94245,264045,4254,75],
  [94246,264046,7284,75],[94247,264047,5766,75],[94248,264048,6263,75],[94249,264049,7048,75],[94250,264050,4245,75],
  [94251,264051,4317,75],[94252,264052,4313,75],[94253,264053,10048,75],[94254,264054,6264,75],[94255,264055,4321,75],
  [94256,264056,6050,125],[94257,264057,3823,125],[94258,264058,4623,125],[94259,264059,6052,125],[94260,264060,10592,125],
  [94261,264061,5633,125],[94262,264062,3827,125],[94263,264063,6049,125],[94264,264064,3824,125],[94265,264065,9061,125],
  [94266,264066,8949,125],[94267,264067,9144,125],[94268,264068,7922,125],[94269,264069,9060,125],[94270,264070,6041,125],
  [94271,264071,7928,125],[94272,264072,7942,125],[94273,264073,3853,125],[94274,264074,3837,125],[94275,264075,7964,125],
  [94276,264076,7943,125],[94277,264077,11144,125],[94278,264078,9366,125],[94279,264079,7941,125],[94280,264080,4396,125],
  [94281,264081,4392,125],[94282,264082,4393,125],[94283,264083,4395,125],[94284,264084,10501,125],[94285,264085,10560,125],
  [94286,264086,4852,125],[94287,264087,10500,125],[94288,264088,10514,125],[94289,264089,10498,125],[94290,264090,11590,125],
  [94291,264091,16005,125],[94292,264092,8174,125],[94293,264093,5965,125],[94294,264094,7378,125],[94295,264095,8214,125],
  [94296,264096,8210,125],[94297,264097,8217,125],[94298,264098,7391,125],[94299,264099,8192,125],[94300,264100,8201,125],
  [94301,264101,8200,125],[94302,264102,8189,125],[94303,264103,8218,125],[94304,264104,10050,125],[94305,264105,10023,125],
  [94306,264106,7063,125],[94307,264107,10004,125],[94308,264108,22246,125],[94309,264109,4329,125],[94310,264110,9998,125],
  [94311,264111,10009,125],[94312,264112,10052,125],[94313,264113,10008,125],[94314,264114,10042,125],[94315,264115,7061,125],
  [94316,264116,9224,200],[94317,264117,12190,200],[94318,264118,13457,200],[94319,264119,9233,200],[94320,264120,9088,200],
  [94321,264121,13513,200],[94322,264122,3387,200],[94323,264123,18253,200],[94324,264124,246948,200],[94325,264125,12417,200],
  [94326,264126,12416,200],[94327,264127,7929,200],[94328,264128,7969,200],[94329,264129,12422,200],[94330,264130,20549,200],
  [94331,264131,12775,200],[94332,264132,15872,200],[94333,264133,7947,200],[94334,264134,16023,200],[94335,264135,10504,200],
  [94336,264136,15996,200],[94337,264137,18645,200],[94338,264138,18587,200],[94339,264139,18232,200],[94340,264140,18631,200],
  [94341,264141,10548,200],[94342,264142,21277,200],[94343,264143,15087,200],[94344,264144,18258,200],[94345,264145,15053,200],
  [94346,264146,15094,200],[94347,264147,15084,200],[94348,264148,15075,200],[94349,264149,15080,200],[94350,264150,15092,200],
  [94351,264151,15071,200],[94352,264152,14130,200],[94353,264153,14046,200],[94354,264154,13864,200],[94355,264155,10036,200],
  [94356,264156,14108,200],[94357,264157,22251,200],[94358,264158,10025,200],[94359,264159,14141,200],[94360,264160,21340,200],
];
function writRoutes(db){
  // One requested item can have several recipes, including the Gordok Ogre Suit.
  const byOutput=new Map();
  for(const [trade,row] of craftRows){
    const item=products[row[0]]?.[0];
    if(!item)continue;
    if(!byOutput.has(item))byOutput.set(item,[]);
    byOutput.get(item).push([trade,row]);
  }
  const routes=deliveries.map(([id,writ,item,standing])=>{
    const q=db.quests[id], entries=byOutput.get(item)||[];
    const product=entries.length?products[entries[0][1][0]][2]:q.objectives?.[1]?.split(" ← ")[0]||"Inspect objective";
    const choices=entries.map(([trade,row])=>name(trade)+(entries.length>1?" #"+row[0]:"")+" · "+row[6]+" · "+access(row));
    return [q.name.slice(18)+" · #"+id+" · writ #"+writ,product+" #"+item,
      choices.length>1?"Choose one recipe. "+choices.join(" OR "):choices[0]||"Check the requested item in your quest log",
      q.end||"Check the current destination before accepting",standing+" reputation"];
  });
  return [
    section("Combine deliveries before you leave town",
      "For Arathi Highlands, compare the Golden Rod and Elixir of Wisdom writs. Both list Muggol Breezebeard at 48.7, 55.8. Confirm that you can hold both quests and have each quantity in your bags. The two 75-point hand-ins would cover a 150-point gap with your trade faction. Inspect the reward window for each before counting the gain.",
      "In Stonetalon Mountains, search the table for Ziz Fizziks. Compare Shadow Goggles, Rough Bronze Leggings and Elixir of Lesser Agility before making the trip. Keep each matching writ. A different item in the same equipment slot cannot substitute for the requested ID.",
      "A 350-point reputation gap can take one 200-point and two 75-point writs. Two 200-point writs would cover it with 50 to spare. Choose the smaller number of trips only if the extra ingredients and travel cost less than the time saved. Count a Coin Pouch separately from reputation and Merchant’s Favor."),
    grid("Find a customer or combine writs by zone",
      "Search by quest number, customer or zone. Match the objective item number even when its name differs from the writ title. The bill covers one cast. Your log determines quantity, access and the final destination. The local index can point to a container or mission target. Confirm the marker before travelling. Standing is the indexed amount for your faction. Check the reward preview for the current offer.",
      ["Writ and quest","Requested product","Trade and single cast","Delivery lead","Standing"],routes)
  ];
}
const writs = section("Recognize and fill four different writs",
  "An Elixir of Wisdom writ starts with item #264012. Check for quest #94212 and the customer recorded as #257296. Each cast needs one Mageroyal, two Briarthorn and one Empty Vial. For five casts take five Mageroyal, ten Briarthorn and five vials. Size your batch from the actual request and the number each cast produces.",
  "For the Lesser Mana Potion writ, quest #94213, keep the Mageroyal and Empty Vials. Set the Briarthorn aside. Each potion craft takes one Stranglekelp alongside one Mageroyal and one Empty Vial. Check that you made Lesser Mana Potions before leaving town.",
  "For Golden Rod, quest #94221, reserve one Gold Bar and two Coarse Grinding Stones per cast. Keep the unenchanted rod. Upgrading it to a Runed Golden Rod changes the item.",
  "For Shadow Goggles, quest #94234, set aside four Medium Leather and two Shadowgem per craft. Check that the objective updates before leaving the workshop and keep the goggles in your bags for delivery.");
const favors = books.filter(p=>formulas[p].some(r=>r[8])).map(p=>section(name(p)+" offers",
  ...formulas[p].filter(r=>r[8]).sort((a,b)=>a[8]-b[8] || a[2]-b[2]).map(bill)));
function money(path) {
  const bank = /bank-alt/.test(path);
  const market = /black-market/.test(path);
  const reals = /tarnished-undermine/.test(path);
  const mount = /first-mount/.test(path);
  const opening = bank ? section("A bank character that earns its keep",
    "Choose a city with mail, a bank and auction access close together. Walk the circuit before sending anything. Test one inexpensive, unbound item and verify the recipient before moving valuable stock.",
    "Keep combat supplies on the main. Send excess materials only after subtracting the next training batch. Track the postage and the time you spend changing characters. Cancel the arrangement if the trip costs more than it saves.") :
    market ? section("Set a ceiling for a Black Market purchase",
      "Confirm the seller, item, currency, binding and exact appearance in the live listing. Inspect whether you already own the appearance on another character. Set aside repair and training money before considering a bid.",
      "Write down your maximum once. Check each proposed increase against that number and the visible bid rules. If you lose the auction, verify any return through your mail or balance before committing the same funds again.") :
    reals ? section("Spend Tarnished Undermine Reals deliberately",
      "Inspect the vendor reward and write down its currency cost. Prioritize pieces you can equip and expect to keep. Record your balance before entering a dungeon and compare it after each eligible kill. Check repeat eligibility before planning another run.",
      "If you are 18 short and see six eligible awards of one each on a run, you would need three equally productive runs. A repeat with no balance change invalidates that forecast. Spend only after checking the item’s binding and any duplicate restrictions.") :
    section(mount ? "Fund your first mount" : "Make the first sale",
      "Start with actual prices at your trainer and vendor. Set aside the cost of "+(mount ? "riding training, the mount itself" : "your next ability rank, a repair")+" and the trip home. Subtract that amount before using your balance to buy stock.",
      "Pick a repeated expense you already understand. If you use Silk Cloth, look at the price for an order large enough to buy, then compare farming it with selling other drops. Keep enough cash for deposits and avoid borrowing from your training reserve.");
  const trading = market || reals ? [] : [reserves,batchSheet("Price common first sales before investing",firstCrafts.filter(([,r])=>r[3]<=150),3)];
  if(path.endsWith("/making-money"))trading.push(linkage.market);
  return make(opening.title,[opening,ledger,cloth,timing,...trading,section("When to craft instead",...lessons.tailoring.slice(0,3))],[mapBasis],
    market || reals ? "The currently active vendor inventory, currency limits and eligibility rules need in-game confirmation." : null);
}
export function craftGuide(g,detail,db) {
  const path = new URL(g.url).pathname.toLowerCase().replace(/\/+$/,"");
  const end = path.split("/").pop();
  if (/comprehension/.test(path)) return make("Comprehension for Mages",scrolls,["Olympus Mage course, Forever Atlas item references and Method Comprehension research. Discovery reports include beta observations."]);
  if (/lockpicking/.test(path)) return make("Training Pick Lock",[lockSteps(),...rogueRoute(db)],["Olympus Rogue course and Forever Atlas quest and box IDs. WoW-Professions Forever • skill bands. Mobalytics • alternative routes."]);
  if (Object.hasOwn(stationNames,end) || end==="zhigejia") return stations(end,db);
  if (/waylaid|merchants?-s?-?favo[u]?r|shangren|commerce-authority|durotar-supply|craftsmans-writs/.test(path)) {
    return make("Trade camps, writs and Merchant’s Favor",[receive,...writRoutes(db),writs,favorBudget(),usage,...favors],[favorBasis,"Forever Atlas AtlasQuestIndex • 150 Craftsman’s Writ quests, requested items and reputation values. Nomad records include Coin Pouch #284584 on early orders."]);
  }
  if (/camping|campfire/.test(path)) return make("Camps, upgrades and group buffs",[campRules,pairKits,...campIndex,packCamp,campProvision,trainingMap(r=>r[1]===1,"Learn the profession behind a camp kit")],[campBasis,rankBasis]);
  if (/bank-alt|auction|first-mount|making-money|gold-farming|tarnished-undermine/.test(path)) return money(path);
  if (/cloth-farming/.test(path)) return make("Cloth runs and bolt costs",[cloth,timing,ledger,usage,orders("cloth"),mixedOrders("tailoring"),...appendix("tailoring",formulas.tailoring.filter(r=>r[7]==="Reagents"))],[mapBasis]);
  if (/crafting-cost/.test(path)) return costChanges();
  if (path.includes("races-professions-and-other") || path.endsWith("wow-forever-release-date")) return null;
  if (/disenchant|diy-heirloom/.test(path)) return workshop("enchanting",path,db);
  if (/leather-farming/.test(path)) return workshop("skinning",path,db);
  if (/armorsmith|weaponsmith/.test(path)) return workshop("blacksmithing",path,db);
  if (/moonwell|early-bags/.test(path)) return workshop("tailoring",path,db);
  if (/how-to-fish|qixiang-qiyu|fishing-and-cooking/.test(path)) return workshop("fishing",path,db);
  const profession = books.find(p => path.split(/[/-]/).includes(p) || p==="first-aid" && path.includes("first-aid"));
  if (profession) return workshop(profession,path,db);
  if (path.endsWith("profession-trainers")) return make("Where to train the twelve professions", [section("Training milestones",rankNotes),trainingMap(()=>true,"Trainer, book and quest locations by rank"),
    ...books.map(p=>section(name(p),lessons[p]?.[4] || field[p][1],lessons[p]?.[0] || field[p][0]))],[rankBasis]);
  if (/professions?|profession-pairings/.test(path) || /professions/i.test(g.content_type)) return pairs(path);
  return null;
}

// A single craft bill, a small repeat order and one layer of conversion costs
// answer different questions. Only expand a part if one production rule matches.
const craftRows = Object.entries(formulas).flatMap(([p,rows])=>rows.map(r=>[p,r]));
const inputs = r=>r[6].split(", ").map(line=>{
  const [qty,item]=line.split(" × ");
  return [Number(qty),item];
});
const parts = new Map();
for (const [p,r] of craftRows) {
  const item = products[r[0]]?.[2];
  if (!item || !/Smelted Bars|Parts|Reagents|Grinding|Curing/.test(r[7])) continue;
  parts.set(item,parts.has(item) ? null : [p,r]);
}
function estimate(r,casts) {
  return estimateParts(inputs(r),casts,r);
}
function estimateParts(materials,casts,r) {
  const shop=new Map(), jobs=[];
  const add=(q,n)=>shop.set(n,(shop.get(n)||0)+q);
  for(const [q,item] of materials) {
    const required=q*casts;
    const part=parts.get(item);
    if(!part || part[1]===r) {add(required,item);continue;}
    const [p,recipe]=part;
    const yieldCount=products[recipe[0]][1];
    const count=Math.ceil(required/yieldCount);
    jobs.push(count+" × "+recipe[1]+(yieldCount*count>required?" ("+(yieldCount*count-required)+" spare)":"")+" · "+name(p));
    for(const [n,label] of inputs(recipe))add(n*count,label);
  }
  return [jobs.join(", "),[...shop].map(([n,q])=>q+" × "+n).join(", ")];
}
const grid = (title, intro, columns, rows)=>({title,steps:[intro],columns,rows});
function skill(r){
  const [,,min,yellow,gray]=r;
  const start=min>1?"Skill "+min:"Check trainer";
  return yellow && gray>=yellow ? start+" · yellow "+yellow+" · gray "+gray : start;
}
function access(r) {
  const [, , , , , book, , , price, rank]=r;
  return (book?"Teaching item #"+book:"No teaching item indexed")+(price?" · "+price+" Favor"+(rep[rank]?", "+rep[rank]:""):"");
}
function batchSheet(title,entries,casts) {
  return grid(title,
    "Search by ingredient, result or teaching item. For "+casts+" casts the last column gives the shopping list after making listed parts yourself. It expands one level using the recorded output and rounds part casts up. If the game shows a different yield or an unavailable recipe, buy the finished parts using the one-cast column instead. Quantities exclude tools and station setup.",
    ["Profession and result","Training and access","One cast","Parts to make","Shopping list for "+casts+" casts"],
    entries.map(([p,r])=>{
      const [work,shop]=estimate(r,casts);
      const product=products[r[0]];
      const target = product ? " · "+(product[1]*casts)+" expected · item #"+product[0] : " · spell #"+r[0];
      return [name(p)+" · "+r[1]+target,skill(r)+" · "+access(r),r[6],work||"Buy inputs directly",shop];
    }));
}
const combine = (p, r)=>[p,r];
// For a mixed order pool duplicate ingredients before converting any part.
// Count casts with the recorded yield, never infer one output per recipe.
const orderOptions = {
  tailoring:[
    "Combine general storage with a separate reagent bag",
    "Compare a pair of everyday bags with one matching reagent bag. Check the available slots and permitted contents first. In the silk order both designs need leather. Reserve that as well as the cloth. At Runecloth the two recipes use different bolt counts and only the reagent design needs dye. Price Mooncloth separately if you cannot wait for conversions.",
    [[3755,2,1257013,1],[3757,2,1257017,1],[3813,2,1257412,1],[12065,2,1257443,1],
      [18405,2,1257465,1],[18445,2,1257492,1],[18455,2,1257495,1]]
  ],
  engineering:[
    "Set aside the parts for your next repair or recovery trip",
    "The camp Repair Bot and Field Repair Bot 74A use different parts. Choose by where you can deploy the device. Count any cables you already own before making another set. Reserve the wiring first, then compare the metal tied up in a spare dummy with the cost of keeping a second bot.",
    [[3932,3,1263034,1],[3965,2,9273,1],[1263034,1,9273,1],
     [19814,2,23078,1],[22704,2,23078,1],[22704,1,19814,3]]
  ],
  mining:[
    "Fill a bar order for two tools at once",
    "For the early engineering order, two tubes and three gizmos take ten Bronze Bars. If you smelt all ten, five casts consume five Copper Bars and five Tin Bars. Smelt those first if starting with ore. For the smith’s key orders, reserve the rod metal before turning bars into keys. Count the spare key toward the next order.",
    [[3938,2,3942,3],[3953,2,3942,5],[7818,1,19666,5],[14379,1,19667,5],
     [12589,2,12599,4],[14380,1,19668,5],[19791,4,19795,2]]
  ],
  herbalism:[
    "Choose a herb circuit from two potion orders",
    "Compare the required herbs before leaving town. A caster needing both Major Mana and Greater Fire Protection should collect Dreamfoil for both, then split the remaining work between Icecap and Elemental Fire. If the limiting ingredient is an oil or elemental material, arrange for that supply before extending the herb route.",
    [[3173,5,6624,3],[2335,5,6624,5],[11448,5,17553,5],[17580,6,17574,4],
     [17580,6,17576,4],[17580,6,17575,4],[17577,5,17578,5]]
  ]
};
function mixedOrders(p) {
  const [title,plan,pairs]=orderOptions[p];
  const table=grid(title,
    "Each row is an independent order for finished units. Use the combined bill when buying parts. To make the listed parts, use the final column instead. It expands one production step and rounds each batch up. Subtract spare parts from the bill before converting. Check listed yields, recipe access and cooldowns in game.",
    ["Requested items","Production","Combined bill","Components to make","Shopping list with components made"],
    pairs.map(([a,n,b,m])=>{
      const bill=new Map(),target=[],runs=[];
      for(const [id,count] of [[a,n],[b,m]]){
        const [trade,r]=craftRows.find(([,x])=>x[0]===id);
        const [item,yieldCount,label]=products[id];
        const casts=Math.ceil(count/yieldCount), spare=casts*yieldCount-count;
        target.push(count+" × "+label+" #"+item);
        runs.push(name(trade)+" · "+casts+" × "+r[1]+" #"+id+(spare?" · "+spare+" spare":""));
        for(const [qty,part] of inputs(r))bill.set(part,(bill.get(part)||0)+qty*casts);
      }
      const total=[...bill].map(([part,qty])=>qty+" × "+part).join(", ");
      const [work,shop]=estimateParts([...bill].map(([part,qty])=>[qty,part]),1);
      return [target.join(" + "),runs.join(" • "),total,work||"Use the combined bill",work?shop:"No intermediate recipe selected"];
    }));
  table.steps.unshift(plan);
  return table;
}

function favorBudget(){
  const rows=[];
  for(const [p,list]of Object.entries(formulas)){
    const offers=list.filter(r=>r[8]&&rep[r[9]]);
    if(!offers.length)continue;
    for(const rank of new Set(offers.map(r=>r[9]))){
      const atRank=offers.filter(r=>r[9]===rank).sort((a,b)=>a[8]-b[8]||a[0]-b[0]);
      const pick=[...new Set([atRank[0],atRank.at(-1)])];
      const offer=r=>r[1]+" · "+r[8]+" Favor"+(r[5]?" · #"+r[5]:"");
      const total=pick.reduce((sum,r)=>sum+r[8],0);
      rows.push([name(p)+" · "+rep[rank],offer(pick[0]),pick[1]?offer(pick[1]):"One indexed offer",
        total+" Favor",total>180?(total-180)+" more":(180-total)+" left"]);
    }
  }
  return grid("Plan purchases against a 180 Favor balance",
    "Choose your trade and current standing. Each row compares the least and most expensive recorded offers at that standing, with one example at each end when prices tie. The last columns cover buying the displayed patterns together just once. If you already know one, subtract its price before planning more turn-ins. Keep the ingredient budget separate. A sufficient balance cannot unlock a higher reputation tier.",
    ["Trade and standing","First purchase","Second purchase","Combined cost","From 180 Favor"],rows);
}

function trainingSheet(p) {
  return batchSheet(name(p)+" from first recipe to final orders",
    formulas[p].filter(r=>r[7]!=="Camping").map(r=>combine(p,r)),5);
}
const packCamp = grid("Pack a complete camp",
  "Pick one fire and a feature per contributor. The second column is a single kit. Use the last column when preparing for two outings without a restock. Add costs across the rows you choose, then check the bag of the person actually placing each feature.",
  ["Kit","One cast","Teaching source","Two casts"],
  books.flatMap(p=>campRows(p).map(r=>[name(p)+" · "+r[1],r[6],access(r)+(drops[r[0]]?" · "+drops[r[0]]:""),inputs(r).map(([q,item])=>2*q+" × "+item).join(", ")])));
const firstCrafts = books.flatMap(p=>{
  if (!lessons[p])return [];
  const ids=lessons[p][5];
  return [0,.25,.5,.75,1].map(f=>combine(p,formulas[p].find(r=>r[0]===ids[Math.round((ids.length-1)*f)])));
});
const herbNames = new Set("Silverleaf|Peacebloom|Earthroot|Mageroyal|Bruiseweed|Frilled Lichen|Wild Steelbloom|Kingsblood|Swiftthistle|Liferoot|Briarthorn|Khadgar's Whisker|Stranglekelp|Rosecap|Wintersbite|Firebloom|Grave Moss|Fadeleaf|Goldthorn|Arthas' Tears|Purple Lotus|Blindweed|Sungrass|Wildvine|Stranglevine|Mountain Silversage|Ghost Mushroom|Golden Sansam|Gromsblood|Dreamfoil|Plaguebloom|Icecap|Black Lotus|Death Lotus|Demonsage|Marefoil".split("|"));
function orders(p,prefix="") {
  const group=new Map();
  for (const [maker,r] of craftRows) {
    if (r[7]==="Camping" || p===maker)continue;
    const counts=inputs(r).filter(([,n])=>p==="mining" ? / Bar$| Ore$|^(Rough|Coarse|Heavy|Solid|Dense) Stone$/.test(n) :
      p==="herbalism" ? herbNames.has(n) :
      p==="skinning" ? /Leather$|Hide$|Scale$|Scales$/.test(n) :
      p==="cloth" ? / Cloth$|Mageweave$|Runecloth$|Felcloth$|Mooncloth$/.test(n) : false);
    for(const [q,n] of counts){
      if(prefix && !n.toLowerCase().includes(prefix.toLowerCase())) continue;
      if(!group.has(n))group.set(n,[]);
      group.get(n).push([maker,r,q]);
    }
  }
  const rows=[];
  for (const [material,choices] of group) {
    const sorted=choices.sort((a,b)=>a[1][3]-b[1][3]);
    const take=sorted.length<=5 ? sorted : [0,.25,.5,.75,1].map(f=>sorted[Math.round((sorted.length-1)*f)]);
    for(const [maker,r,q] of take){
      const part=parts.get(material);
      const count=part ? Math.ceil(5*q/products[part[1][0]][1]) : 0;
      const buy=part?inputs(part[1]).map(([a,n])=>a*count+" × "+n).join(", "):"Reserve "+5*q+" before selling";
      rows.push([material,name(maker)+" · "+r[1],skill(r),r[6],5*q+" × "+material+" · "+buy]);
    }
  }
  return grid("What to gather for a five-cast order",
    "Filter by the material in your bag to find sample uses across skill levels. A row covers one material in the order. The recipe column lists every input for one cast. The last column scales only the selected material to five casts and gives a conversion where a single part recipe is known. Check the actual color and part yield before processing anything.",
    ["Material","Buyer and recipe","Skill change","Inputs per cast","Five-cast reserve"],rows);
}
const fishingGear = grid("Choose a pole, meal and temporary bonus",
  "Compare bonuses within each type. The requirement columns describe access where the reference supplies one. Check your base skill before relying on a temporary bonus to use a second item. Eat long enough for the food aura to appear. Recheck your effective skill when a lure expires.",
  ["Item","Type","Bonus","Fishing skill","Player level","Duration"],
  gear.map(([id,label,kind,bonus,skill,level,sec])=>[label.replaceAll('\\','')+" #"+id,kind,"+"+bonus,skill?"Skill "+skill:"Check tooltip",level?"Level "+level:"Check tooltip",sec?sec/60+" minutes":"Check item"]));
const fishCosts = batchSheet("Cooking orders from the water",
  craftRows.filter(([p,r])=>p==="cooking"&&/Raw |Fish|Whimsyfin|Eel|Squid|Clam|Lobster|Crab|Mussel|Salmon|Sagefish/.test(r[6])),5);


const reserves = section("Save toward a purchase without draining operating money",
  "Choose a target date and check the actual price on the buying character. Split your money into the purchase itself, the next training trip and an emergency repair. Keep stock for sale in a separate column. Gold tied up in auctions cannot pay a vendor until someone buys the item and you collect the proceeds.",
  "For a first riding trip at level 40, suppose the trainer quotes 100 gold and the mount costs 20. With 68 saved, 8 reserved for training and 5 reserved for repairs, only 55 is available toward riding. That leaves 65. Across five sessions you need to bank 13 each time. If a confirmed discount lowers both prices by 10%, the same plan needs 53 more, or 10 gold and 60 silver per session.",
  "Work backward from the session target. If a measured 30-minute circuit earns four gold after supplies, three circuits are still one gold short of the first example. Combining two circuits with quests worth five gold may be a better use of the evening, especially if you also gain reputation toward the discount.",
  "On a bank character, record the quantities sent from the field and check them against the mail you collect. List one useful stack of a material first. If buyers purchase five units at a time, a stack of twenty may leave four buyers waiting even when the unit price looks attractive. Account for the extra deposit risk of splitting a listing.",
  "Check the next mail cycle. A returned item means that stock is still available for a later sale or your own use. Record the lost deposit once. Compare the new likely net sale against the vendor price and your crafting alternative before posting again. Repeatedly relisting at the same untested price can eat the entire margin.",
  "For a useful comparison, time one outing for raw ingredients and one making finished orders. Include time spent changing characters, arranging a station and traveling back to sell. Count only sales collected, then report the value of unsold stock separately. This keeps a lucky listing or an expensive unsold piece from dominating the next decision.",
  "When you reach the target, collect your mail before heading to the trainer. Check that the character holding the money can make the purchase and that the intended buyer meets every level and reputation condition. If that character is short, move only the amount needed and wait for delivery before making the trip.");
const campProvision = section("A three-person camp rehearsal",
  "Choose the exact kits before leaving town. For a simple crafting visit assign the fire to a cook, the Spinning Wheel to a tailor and the Tanning Rack to a leatherworker. Read the fire’s slot count and the rules on placing a second feature. If you have room for another feature, first identify another eligible contributor.",
  "Use the shopping table to find each kit. Give each person the ingredients for their own casts and keep finished work-order supplies separate. For a second camp, carry another fire kit and a replacement only for the features actually needed on that leg.",
  "At the stop, let the cook establish the camp and check the remaining slots. Place the other kits one at a time. The tailor and leatherworker should open their profession windows at the intended station and run one inexpensive craft. If one fails, verify the facility name and the tool requirement before committing any more kits.",
  "Close the work order with a count of finished goods and materials left. If a party member came only for an aura, have them verify the benefit before leaving. For the next trip, record which feature went unused and replace it with something the party could not obtain this time.");
const bandagePack = grid("A stock check before your next healing run",
  "Check the number of bandages produced by one craft first. Use the quantities below to compare three lengths of trip. The columns count casts and scale the recorded inputs directly. Filter by cloth name to compare the standard and heavy options. Reserve the materials you need for the trip before mailing cloth to your tailor.",
  ["Recipe","Two casts","Ten casts","Twenty casts"],
  formulas["first-aid"].filter(r=>r[7]!=="Camping").map(r=>[r[1],...[2,10,20].map(c=>inputs(r).map(([q,n])=>q*c+" × "+n).join(", "))]));


arrows.push(section("Check the next lock before you change routes",
  "Pack one box from the next difficulty band. Test it at the start of each short circuit and again when your skill rises. If it is still too difficult, the next camp may have the same problem. If you succeed and the old boxes are gray, take the next route while you still have room in your bags.",
  "At 170, for example, check the character level cap before hunting a 175 box. A level 34 Rogue has already reached the expected cap. A level 35 Rogue needs five possible gains. The first should return to questing. The second can finish a short practice loop and then try a saved Sturdy Junkbox.",
  "When practicing with a group, pick a quiet stop between pulls to open boxes. Leave room for their contents and keep the original owner clear for each one. If a character needs a specific quest item, check their objective before moving to the next room."));
scrolls.push(...seekerRecipes());
function seekerRecipes(){
  const scrollRows=[
    ["1","Imbue Lesser Flame #274947","Staff","Compare Fire spell damage at the same rank before and after application."],
    ["1","Imbue Chillknife #275067","Dagger","Look for a chill effect in the combat log and distinguish it from a freeze."],
    ["1","Rat Familiar #275069","Companion","Check the change to Intellect before summoning another familiar."],
    ["1","Comprehension #215257","Study","Record base skill before activating and recheck after the temporary bonus expires."],
    ["15","Frog Familiar #277483","Companion","Compare the new Intellect value with the rat active and then dismissed."],
    ["15","Confuse Beast #277484","Beast","Confirm the target type before spending the scroll."],
    ["15","Imbue Frost #277485","Staff","Compare a Frost cast against the same enemy family after applying."],
    ["15","Imbue Striking #277486","Staff","Check for a separate missile when direct spells deal damage."],
    ["15","Imbue Baleflame #277487","Staff","Compare resisted Fire results across similar enemies."],
    ["15","Imbue Iceknife #277488","Dagger","Check for an actual freeze before testing a frozen-target bonus."],
    ["15","Imbue Spark #277489","Sword","Watch Fire Blast’s cooldown after a melee hit."],
    ["50","Rebuke Elemental #277491","Elemental","Check target level and school before spending a charge."],
    ["50","Khadgar’s Unlocking #277492","Lock","Confirm the stated difficulty fits the container."],
    ["50","Cat Familiar #277493","Companion","Check for a replacement aura when changing companions."],
    ["50","Imbue Accuracy #277494","Staff","Read spell hit separately from critical chance."],
    ["50","Imbue Quickening #277495","Staff","Check wand intervals while the triggered aura is up."],
    ["50","Imbue Balefrost #277496","Staff","Review resistance changes on Frost casts."],
    ["50","Imbue Flame #277497","Staff","Compare with Lesser Flame on an identical spell rank."],
    ["50","Imbue Manablade #277498","Dagger","Spend Mana before evaluating a restoration effect."],
    ["175","Greater Cryoblast #277499","Area","Check nearby neutral targets before testing the radius."],
    ["175","Imbue Greater Flame #277500","Staff","Compare Fire results with a previous rank under the same buffs."],
    ["175","Imbue Greater Frost #277501","Staff","Test on targets that lack Frost immunity."],
    ["175","Imbue Precision #277502","Staff","Inspect the character pane before estimating gains from an encounter."]
  ];
  scrollRows.push(
    ["1","Minor Evocation #213564","Mana","Find a safe four-second window and leave room for 300 Mana."],
    ["15","The Saber #277490","Conversion","Check the target item number before accepting."],
    ["15","Cryoblast #217495","Area","Aim clear of controlled enemies. Check your current level."],
    ["50","The Blade #217496","Conversion","Check whether you can equip a sword before converting your dagger."],
    ["50","Liminal Passage #213548","Travel","Both players must be resting. Check the inn or city indicator."],
    ["175","Wit #277504","Conversion","Confirm the replacement suits your active build."],
    ["Unknown","Imbue Spellbreak #277503","Staff","The item exists in the catalog. Confirm its actual tooltip and source before seeking it."]
  );
  // Item identities and character levels come from AtlasQuestIndex. The
  // reported outcomes are distinct from the odds of rolling one of them.
  const effects={
    274947:"Fire damage up to +4",275067:"Melee attacks can chill",275069:"+2 Intellect",
    215257:"+15 Comprehension for one hour",213564:"300 Mana in 4s, 8 min cooldown",
    277483:"+6 Intellect",277484:"15% less physical damage to you from this beast, 5s cooldown",
    277485:"Frost damage up to +8",277486:"Spell damage can trigger an Arcane Missile",
    277487:"Enemy Fire resistance −2",277488:"Dagger hits can freeze",277489:"Incoming melee hits can reset Fire Blast",
    277490:"Blade of Silverlaine → Coldflame Saber",217495:"Frost in 5 yd, reaches 115–129 at level 25",
    277491:"Your spells deal 15% more for 20s against an Elemental up to level 50, 5s cooldown",
    277492:"Opens a lock up to difficulty 125",277493:"+12 Intellect",277494:"+0.5% spell hit",
    277495:"Spell damage can speed up wand attacks",277496:"Enemy Frost resistance −3",
    277497:"Fire damage up to +12",277498:"Dagger strikes can restore Mana",
    217496:"Hypnotic Blade → Narpas Sword",213548:"Teleport to another party member",
    277499:"448–568 Frost in 5 yd",277500:"Fire damage up to +20",277501:"Frost damage up to +20",
    277502:"+1% critical chance",277504:"Witchblade → Wit’s Edge",277503:"Unconfirmed effect"
  };
  return [grid("Scroll field reference",
    "Compare the skill needed to read an unknown scroll with the character level needed to spend the result. A dash means the item record lists no minimum. This table covers 29 reported outcomes. A separate Spellbreak record has no confirmed discovery route. Familiar and imbue effects generally last one hour. No drop rates are assumed.",
    ["Skill","Scroll","Use level","Target","Effect","Decision"],scrollRows.sort((a,b)=>(Number(a[0])||999)-(Number(b[0])||999)).map(([band,label,target,test])=>{
      const id=label.split("#")[1];
      const level=["Mana","Study","Conversion","Travel"].includes(target)?"—":({"1":"5","15":"16","50":"25","175":"46","Unknown":"46"})[band];
      return [band,label,level,target,effects[id],test];
    }))];
}


// Cross-trade records are grouped by finished component, with one example per
// buyer profession. Ambiguous outputs with different item IDs are excluded.
function tradeLinks(){
  const byProduct=new Map();
  for(const [p,r] of craftRows) {
    const result=products[r[0]];
    if(!result)continue;
    const key=result[2];
    if(!byProduct.has(key))byProduct.set(key,[]);
    byProduct.get(key).push([p,r]);
  }
  const uses=new Map();
  for(const [buyer,r] of craftRows){
    for(const [qty,key] of inputs(r)){
      const recipes=byProduct.get(key);
      if(!recipes || new Set(recipes.map(([,m])=>products[m[0]][0])).size!==1)continue;
      if(!uses.has(key))uses.set(key,new Map());
      const buyers=uses.get(key);
      if(!buyers.has(buyer))buyers.set(buyer,[]);
      buyers.get(buyer).push([qty,r]);
    }
  }
  const pairs=[],market=[];
  for(const key of [...uses.keys()].sort()){
    const buyers=uses.get(key);
    const options=byProduct.get(key);
    const [p,recipe]=options[0];
    const [id,yieldCount]=products[recipe[0]];
    const material=key+" #"+id;
    const samples=[];
    for(const [buyer,requests] of buyers){
      const [qty,order]=requests[0];
      samples.push(name(buyer)+" · "+qty+" × for "+order[1]);
      const other=options.find(([maker])=>maker!==buyer);
      if(!other)continue;
      const [maker,r]=other;
      const count=products[r[0]][1];
      const need=Math.ceil(qty/count);
      const spare=need*count-qty;
      pairs.push([name(maker)+" → "+name(buyer),material,
        r[1]+" · "+skill(r)+" · "+count+" per cast",
        need+" × "+r[1]+" · "+inputs(r).map(([q,n])=>q*need+" × "+n).join(", "),
        order[1]+" · "+skill(order)+" · "+qty+" needed"+(spare?" · "+spare+" left over":"")]);
    }
    const repeated=inputs(recipe).map(([q,n])=>q*5+" × "+n).join(", ");
    market.push([material,name(p)+" · "+recipe[1]+" · "+skill(recipe),repeated,
      "Divide batch cost by "+yieldCount*5+" units",samples.join(" · ")]);
  }
  return {
    pairs:grid("Choose partners by the materials they share",
      "Search your current skill to see the things you can supply and the trades that supply you. Follow the arrow from producer to buyer. Each example covers enough of one component for a single buyer craft. The supplier’s bill includes whole casts. Confirm other ingredients and any binding restrictions before sending a work order. These are examples from game records. A recipe may be gated or have another source.",
      ["Trades","Shared component","Producer recipe","Order for the producer","Use by the buyer"],pairs),
    market:grid("Price an intermediate material before making a finished item",
      "Use the current price you could actually receive for the ingredients in five casts. Add purchased inputs and travel costs, then divide by the listed output. That is your cost per unit before fees. The last column shows one use per profession and the input units per buyer cast. Test those quantities as small listings. A crafting dependency does not guarantee sales. Verify the result count, access and trade status in game first.",
      ["Component","Producer and skill","Inputs for five casts","Break-even rule","Example buyer orders"],market)
  };
}
const linkage=tradeLinks();
scrolls.push(section("Plan one library visit around a skill threshold",
  "If your base Comprehension is 42, separate the scrolls that require 50 before starting. Reserve those for later. Check whether an easier unread scroll still has a chance to grant a point. Decipher one and inspect your skill. If the difficulty is already gray, stop spending valuable copies on that route.",
  "A temporary boost can help test the next threshold. Inspect both the skill panel and the scroll itself after using it. Try only one item from the higher group. Check whether the restriction tests base skill or effective skill before deciding what else to open. An expired bonus may close access again.",
  "Use Study afterward if you need supplies for a dungeon. Choose the consumable by the equipment you actually brought. A staff effect has little value while using a dagger. Set aside the rare conversion scrolls first. If you want to measure an effect, record the spell rank, equipment and enemy type before spending it. Compare several ordinary results with and without the effect under the same conditions."));
arrows.push(section("Know when to move",
  "A lock that turns gray is still useful to its owner. Finish opening the boxes you agreed to handle, then switch to a harder source for further training. If you encounter a red lock, save its name and location so you can come back once your skill catches up."));


scrolls.push(section("Resting and travel",
  "Before using Liminal Passage, confirm that you and your intended party member both show the rested-area indicator in a city or inn. Check your destination with the group before spending a scroll. Allow for a return trip if you still have books or quests to hand in at the original library."));


function trainingMap(filter,chapter){
  const rows=rankStops.filter(filter).map(([p,rank,id,label,side,map,x,y,type,item,skill,level])=>[
    name(p)+" · "+["","Apprentice","Journeyman","Expert","Artisan"][rank],
    ({A:"Alliance",H:"Horde",AH:"Both factions"})[side]+" · "+map,
    label+" #"+id+" · "+x+", "+y,
    id===7870?"Tribal specialist. For rank training, check Telonis for Expert or Drakk Stonehand for Artisan.":type==="book"?"Look for the book "+item:type==="quest"?"Ask about "+item:"Check trainer offers",
    [skill?"Skill "+skill:"",level?"Character level "+level:""].filter(Boolean).join(" · ")||"Check introductory requirements"
  ]);
  return grid(chapter,
    "Search by profession and rank, then by the town or zone you can reach. These ClassicDB training leads use Forever Atlas TrainingData and WorldData. Each result gives one known position. Inspect the NPC’s own menu for current availability. A listed book or quest requires a separate interaction. Price, eligibility and availability can change by realm and patch.",
    ["Profession and rank","Faction and map","Contact and coordinates","What to check","Training threshold"],rows);
}
function rogueRoute(db){
  const trainers=Object.entries(db?.roles||{}).filter(([,r])=>r[0]==="Rogue Trainer").map(([id,r])=>[r[1],"NPC #"+id]);
  const out=[...arrows,section("Combine your next trainer visit with practice",
    "Visit your Rogue trainer first if Pick Lock is missing from the spellbook. Select the class training option and inspect unavailable skills too. A quest marker on the NPC and an entry in the training window serve different purposes. Check both before making the trip to the practice boxes.",
    "At a trainer near the practice zone, compare your current level, your skill and the cap. At level 20, a Rogue with skill 80 can still earn twenty points before the cap. Training a different ability will not change that number. Plan a circuit with at least one type of box you can open now.",
    "Before a long trip, verify that you have Thieves’ Tools #5060 in the bags the character is carrying. A tool in the bank will make it difficult to tell a missing item from insufficient skill. Test a known easy box before travelling to a higher band.",
    "For a dungeon run, agree on who opens containers and how the group will divide the contents before you enter. Leave quest containers for the character on that step. Try a regular unopened box when the group pauses and wait until your party is ready before opening a door that could expose the next pull.",
    "For underwater practice, identify a shallow approach and a clear return path before looking for a second container. Surface while you still have air in reserve. If enemy density or swimming time is slowing skill gains, switch to the land alternative and compare successful openings per ten minutes.")];
  if(trainers.length)out.push(grid("Rogue training stops","Choose a friendly city on the route. These are named Rogue trainers from the local Forever Atlas service index. They can help you find the starting skill or quest, while higher skill points come from practice. Search the NPC number when the same name appears at more than one stop.",["Trainer and location","Game reference"],trainers));
  return out;
}
const triage = [
  section("Choose a route to the field hospital",
    "Before committing to the trip, compare the First Aid number on the skills panel with your maximum. If the cap is still 150, investigate the Expert book first. Check the correct merchant’s trade inventory. A merchant can sell the book even when the training window has nothing to offer.",
    "Alliance · Ask Nissa Firestone in Ironforge near 55.1,58.3 about Alliance Trauma #6625. The local quest chain points to Doctor Gustaf VanHowzen at Theramore in Dustwallow Marsh, around 67.8,49.0. The hospital assignment on this side is Triage #6624.",
    "Horde · Check Arnok in Orgrimmar near 34.2,84.6 for Horde Trauma #6623. Follow the lead to Doctor Gregory Victor near 73.4,36.9 in Arathi Highlands. At Hammerfall, check for Triage #6622. The two factions use different quest IDs even though the assignment names match.",
    "The local quest records show a minimum character level of 35 and a quest level of 45. Compare both with what the doctor offers. A higher displayed quest level may simply indicate its expected difficulty. The Artisan training reference also calls for First Aid 225. Check this separately before leaving the city."),
  section("Prepare the room before taking Triage",
    "Visit the doctor in a quiet moment. Inspect how the beds are arranged before accepting the timed work. Pick a position from which you can see labels at both ends of the room. Move quest panels away from the middle of the screen. Put the quest item on a temporary action button once you receive it.",
    "Use the supplied quest bandages on the patients. Your ordinary bandages serve a different purpose. Start with the most urgent patient you can reach. Prioritize critically injured patients, then badly injured ones, then ordinary injured patients. Read the actual labels in the room and check that the cast finishes.",
    "While a cast completes, choose the next patient visually. Moving too soon can lose the current cast. After each completion check for progress in the quest tracker. If a bed is empty after the treatment, use the tracker to distinguish a completed rescue from a patient who expired.",
    "When attempts fail, diagnose the lost time. Repeated range errors suggest a different position. A successful cast with no quest progress suggests the wrong item or target. If another player has the room occupied, wait for the current attempt to finish. Ask the doctor how to restart before abandoning any quest."),
  section("Restock after Artisan",
    "After the turn-in, confirm that your skill cap has changed. Check the doctor again for additional recipes at later milestones. Before returning to a city, compare your highest known bandage against the alternatives in the training table. Learn or locate the next recipe before committing the remaining cloth.",
    "Keep your combat reserve separate from leveling stock. For example, with 60 Silk Cloth and 12 pieces set aside for other work, 48 remain for bandages. If your current recipe takes two per cast you can afford 24 casts. Check the actual output and your new skill after five. A gray recipe can still restock the group but will no longer advance the route.",
    "Consider healing potions and curatives separately from bandages. A bandage needs time to finish and a suitable target. A potion has its own cooldown and can use materials that a tailor never needs. Sort the three supplies by the situations you expect instead of counting every item as interchangeable healing.",
    "For an upcoming dungeon, ask each party member what they can use before you distribute crafted items. Check the minimum First Aid skill in the finished item tooltip. Bring a lower-tier alternative for anyone still leveling. Reserve enough for your return trip and record which items came home unused.")
];


triage.push(section("Compare the cost of the next point",
  "At a recipe change, write down the current price of one piece of the old cloth and one piece of the new cloth. Count each recipe’s units per cast. For example, if two pieces of the older cloth cost four silver together and one newer piece costs six silver, crafting the first bandage looks cheaper. That conclusion depends on how often each craft grants a skill point.",
  "Try a short run while making supplies your group can use. Five of the older recipe at four silver each cost twenty silver. If that earns only two points, the observed cost is ten silver per point. Four gains from five of the newer recipe at six silver each would cost seven silver and fifty copper per point. A more expensive bandage can therefore be a cheaper route through the skill band.",
  "Repeat this comparison after a color change. A small batch gives a planning estimate rather than a guaranteed rate. If a trainer stop is only one point away, finish with one cast at a time instead of processing your whole stack. Keep an extra slot open when the finished item changes because the next bandage may start a new stack.",
  "For the trip after Triage, make a short list of the recipes you still lack, the NPC who taught the last one and the cloth you have left. If you travel through another capital, check the local trainer’s unavailable recipes before crossing the continent to see the doctor again. Record the exact skill requirement on any blocked recipe.",
  "In a party, pick a safe moment between encounters to see how long a bandage actually takes to finish. Observe when the first healing appears and how the target’s temporary restriction is displayed. An interrupted application can leave a player with less healing than expected. Check their health again before moving on.",
  "If another character is leveling alongside you, compare your remaining deficits at the end of the run. Trade unused cloth in the grade that still awards progress to its recipient. Leave enough to replace your own used supplies. Next time, split the farm by grade instead of dividing each stack equally."));
arrows.push(section("Confirm the final point",
  "Once the panel reaches 300, put your practice supplies away. A new box can still need a specific quest, key or interaction. Check its tooltip before assuming another training rank is available. Record the exact container type when an otherwise suitable box refuses to open."));


// Display the delta and the actual basket together. A removed input never
// enters the cost estimate, even when making intermediate parts yourself.
function costChanges(){
  const body=[section("Reprice the order before you craft",
    "Use the left number for the earlier quantity and the right number for the December 8 requirement. A zero on the right means the ingredient left the recipe. A zero on the left means it was added. Search for a reagent to see which customers still need it.",
    "For three Runecloth Bags, release twelve Magenta Dye and six Cerulean Dye from the work order. The remaining requirement is fifteen Bolts of Runecloth, six Rugged Leather and three Rune Thread. This applies to the ordinary Runecloth Bag. Check the separate row for a Runecloth Reagent Bag.",
    "One Bottomless Reagent Bag now calls for four Mooncloth where the previous recipe took twelve. Making two saves sixteen Mooncloth. If you make those yourself, that is thirty-two fewer Felcloth to gather. Count the remaining cooldowns before promising delivery.",
    "Price increases separately from savings. One Truesilver Conduit consumes an extra Small Radiant Shard. For a ten-craft order add the price of ten shards. Recheck any outstanding quote that assumed one per cast."),ledger];
  for (const [p,recipes] of Object.entries(formulas)){
    const rows=recipes.filter(r=>changes[r[0]]);
    if(!rows.length)continue;
    body.push(grid(name(p)+" · "+rows.length+" revised recipes",
      "The middle column identifies changes per craft. The last column also includes unchanged inputs. Multiply by casts, taking the recipe yield into account before rounding up. The training and teaching requirements still apply.",
      ["Recipe","Before → December 8","Complete bill per cast"],
      rows.map(r=>[r[1]+" · spell #"+r[0],changes[r[0]],r[6]])));
  }
  body.push(section("Cost a bag",...lessons.tailoring.slice(1,4)), usage,...appendix("tailoring",formulas.tailoring.filter(r=>r[7]==="Bags")));
  return make("December crafting costs by recipe",body,["https://mobalytics.gg/wow-forever/guides/crafting-cost-changes"],
    "The reference counts 101 Tailoring changes, but names 95. All 185 recipes identifiable across the five trades are here. Six further Tailoring entries remain unconfirmed.");
}
