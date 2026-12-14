// Original Olympus routes and decisions. Game relationships come from the offline projection.
// A map pin is a scouting lead. Quest offers, current tooltips and party credit win in game.
import {enrich} from "./handbook-field360.js";
const clean = s => (s || "").toLowerCase().replace(/['’]/g,"").replace(/[^a-z0-9]+/g," ").trim();
const section = (title,...steps) => ({title,steps});
const table = (title,steps,columns,rows) => ({title,steps,columns,rows});
const uniq = a => [...new Set(a.filter(Boolean))];
const hero = {Warrior:1,Paladin:2,Hunter:4,Rogue:8,Priest:16,Shaman:64,Mage:128,Warlock:256,Druid:1024};
const races = [
  ["Night Elf","Teldrassil","Shadowglen","When you take a break from the road, test Shadowmeld away from roaming enemies. It rewards picking a safe position before the next pull. Compare how often it saves a drinking break with the benefit of a direct combat racial."],
  ["Human","Elwynn Forest","Northshire Valley","Try Perception on a predictable approach and hold Will to Survive until a stun could cost you a cast. The Human Spirit affects Spirit. Look at your current hit and critical chance instead of equipping a weapon for a historical Human skill bonus."],
  ["Gnome","Dun Morogh","Coldridge Valley","Put Escape Artist somewhere reachable while moving. Practise removing a root, stepping beyond melee reach and only then starting a cast. When a teammate can already dispel it, save the escape for the next snare."],
  ["Dwarf","Dun Morogh","Coldridge Valley","Set your frames to show removable bleeds, poisons and diseases. Stoneform is strongest when the effect would outlast the current fight or a healer cannot reach you. A Dwarf Shaman also opens an Alliance route to totems. Check your hit on the character sheet before replacing any hit gear."],
  ["Undead","Tirisfal Glades","Deathknell","Map Will of the Forsaken to a key you can reach during a fear. Reserve it for loss of control that would put you in danger. After a fight, check whether a nearby corpse permits Cannibalize and whether a patrol will interrupt it before using your last food."],
  ["Tauren","Mulgore","Camp Narache","Use War Stomp to buy time for a heal, a short escape or a cast. Start close enough to catch both enemies, turn away from the next pack and move as soon as the stun lands. On a longer uninterrupted road try Plainsrunning before spending money on travel."],
  ["Orc","Durotar","Valley of Trials","Line Blood Fury up with a window in which you can stay on the target. For a pet class, make sure the pet has arrived before you commit. Compare a second pull where you save the cooldown for an add. Keep Shatter Curse available when your party lacks a curse removal."],
  ["Troll","Durotar","Valley of Trials","Practise using Berserking at the start of a safe attack or casting window. A movement mechanic in the middle spends its benefit. For Rapid Regeneration, first get out of ongoing damage and off the patrol line, then stand still and let the channel finish."],
  ["Skyborne","Zephras Isle","Zephras Isle","Choose High Order for Alliance or Windshaper for Horde. Test Walk On Air from a small drop into clear ground before trying a long descent. Compare the landing point with the walking route and check whether your group can follow. The two factions leave the island for different destinations."]
];
const compareRace = table("Choose a starting route",[
  "Decide who you want to level with first. Check the faction and class pairing at character creation, then compare starter zones below. Two characters starting together can share an early travel route even when they play different roles.",
  "Try each active racial in a repeatable situation before deciding on its value. Count pulls where it changes the outcome, not just the number of activations. A control break that saves one boss attempt can matter more to your group than a small improvement on easy enemies."
],["Race","First area","A practical test"],races.map(([race,zone,start,step])=>[race,start+" · "+zone,step]));
const firstPlaces = {"Coldridge Valley":"Dun Morogh","Camp Narache":"Mulgore","Valley of Trials":"Durotar",Deathknell:"Tirisfal Glades",Shadowglen:"Teldrassil","Northshire Valley":"Elwynn Forest"};
const tier = table("Choose a role by its hardest pull",[
  "For an Olympus shortlist, run the same route on the same patch with the same support. Record the level, spec, role, talents and relevant gear. Keep boss, trash and solo results separate. A large pack rewards tools that will never trigger on a lone boss.",
  "Pick a target outcome before comparing damage. For a leveling duo try experience per half hour including recovery. For progression compare deaths and missed interrupts before damage. For a tight timer compare elapsed time from the first pull to the next ready check."
],["Choice","Try this","Watch for"],[
  ["Druid","Switch from a safe opening to a form change that covers a teammate.","Resource cost, time out of role and whether the rescue actually prevented a death."],
  ["Hunter","Send the pet through a doorway, recall it and repeat after a drop.","Unexpected pathing, minimum range and time to regain control."],
  ["Mage","Control one target, slow a group and switch to a single priority enemy.","Which controls break on damage and how soon you need a drink."],
  ["Paladin","Assign a blessing, cover a threatened ally and recover your target.","Whether a defensive effect changes threat or delays a heal."],
  ["Priest","Plan a heal before a damage spike and a recovery cast after it.","How much lands as overhealing, and whether there was time for a dispel."],
  ["Rogue","Stop the first dangerous cast and reserve energy to stop the next.","Time spent waiting on energy and positioning during target swaps."],
  ["Shaman","Place totems for a moving group and interrupt from your normal position.","Who moves out of range and how much it costs to replace the totems."],
  ["Warlock","Repeat a short pull with fewer long effects, then a long pull with all of them.","Expired targets, pet control and the health cost of sustaining mana."],
  ["Warrior","Start with little rage and keep a second enemy off the healer.","How quickly you cover both enemies without losing your defensive answer."]
]);
const routeNote = "Locations are map percentages, east first and south second. An arrow points from an objective item to a possible source. A source may patrol, require another quest or belong to another faction. Check the yellow marker and the objective count in your own log.";
function questTable(title,ids,db) {
  const qs = db.quests;
  return table(title,[
    routeNote,
    "Use the quest ID to distinguish multiple steps with the same name. Follow the prerequisite that matches your faction and character. When two branches end at the same contact, speak to them again after turning in. Blank requirements mean the index lacks a value. Special offers can depend on skills, reputation or an event."
  ],["Quest","Accept and check","Objective and route","Finish"],ids.map(id=>{
    const q=qs[id], who=q.side==="A"?"Alliance":q.side==="H"?"Horde":"";
    const before=(q.prior || []).map(p=>(qs[p]?.name || "Quest")+" #"+p);
    const classes = Object.keys(hero).filter(k=>q.classes & hero[k]);
    return [[q.name,"#"+id,q.min>0?"Minimum "+q.min:"",q.level>0?"Quest level "+q.level:"",who,classes.join(" / "),q.restricted?"Restricted offer":""].filter(Boolean).join(" · "),
      [q.start || q.zone, before.length?"Earlier steps — "+before.join(q.group?" and ":" or "):""].filter(Boolean).join(". ") || "See quest log",
      q.objectives?.join(" • ") || "Follow the current objective text",
      [q.end || q.zone || "See quest log", q.next && qs[q.next]?"Check next — "+qs[q.next].name+" #"+q.next:""].filter(Boolean).join(". ")];
  }));
}
function routeByLevel(ids,db) {
  const q=db.quests, order=ids.slice().sort((a,b)=>(q[a].min||0)-(q[b].min||0)||(q[a].level||0)-(q[b].level||0));
  const found=new Set(), out=[];
  function add(id) {
    if(found.has(id))return;
    found.add(id);
    for(const p of q[id].prior || []) if(order.includes(String(p)))add(String(p));
    out.push(id);
  }
  order.forEach(add);
  return out;
}
function areaSections(area,db,focus) {
  const entries = Object.entries(db.quests).filter(([,q])=>q.zone===area && (q.start || q.end));
  const flights = db.flights[area]||[];
  const services = Object.values(db.roles).filter(([,loc])=>loc.includes(" · "+area+" ("));
  const result=[], rares=db.rares[area]||[];
  const starts = new Map();
  for (const [id,q] of entries) if(q.start?.includes(" · "+area+" (") && !q.restricted && !q.prior?.length) {
    if(!starts.has(q.start))starts.set(q.start,[]);
    starts.get(q.start).push([id,q]);
  }
  const first = [...starts].sort((a,b)=>(a[1][0][1].min||1)-(b[1][0][1].min||1)||b[1].length-a[1].length);
  const plan=section("Your first circuit in "+area,
    "Start with a hand-in and a nearby flight stop, then collect the offers that share a destination. If your first task takes you across a zone border, look for another quest that returns to this hub. Save a bag slot for a pickup that starts the next leg.");
  if (focus && focus!==area) plan.steps.unshift("Begin in "+focus+". Stay in the starter pocket until the introductory chain sends you to a second settlement. The area directory below also covers later stops in "+area+".");
  if (flights.length) plan.steps.push("Mark the flight contacts for your faction before leaving town. "+flights.map(([n,f,x,y])=>n+" ("+f+") at "+x+", "+y).join(" • ")+". Speak to each one to check which connections you have learned.");
  if(first.length) {
    const [,pair]=first[0], [,q]=pair[0];
    plan.steps.push("One early offer to look for is "+q.name+" at "+q.start+". "+(q.objectives?"Work toward "+q.objectives.join(" and ")+". ":"")+(q.end?"Finish at "+q.end+". ":"")+"If that opening belongs to a different faction, filter the route below by yours.");
  }
  result.push(plan);
  if(first.length)result.push(table("Plan by pickup point",["Look for several tasks from the same contact. Active phases can hide an offer. If the contact has nothing for you, check the minimum level and earlier steps before crossing the zone again."],["Contact","Check for these offers"],first.map(([place,qs])=>[place,qs.map(([,q])=>q.name+(q.side?" ("+q.side+")":"")).join(" · ")])));
  if(services.length)result.push(table("Training and supplies in "+area,["Use a stop near your next turn-in. The listed coordinates are a starting point for finding a service, and some vendors patrol."],["Service","Location"],services));
  if(rares.length)result.push(rareTable(rares));
  if(entries.length)result.push(questTable(area+" quest routes",routeByLevel(entries.map(([id])=>id),db),db));
  return result;
}
function rareTable(rows) {
  return table("Rare patrols",["Check the surrounding path before engaging. Compare the level to your party and clear an escape path. A pin is one possible sighting, with no guarantee of a spawn or a specific drop."],["NPC","Search area","Minimum recorded level"],rows.map(([k,n,l])=>["#"+k,n,l]));
}
function itemsTable(title,ids,db) {
  return table(title,[
    "Use the requirement to see what you can equip now. Item level describes the item budget. It does not determine whether the stats suit you. Compare both by inspecting the actual tooltip.",
    "For a drop, check that you are entering the wing with the named enemy. For a reward, search your log for the quest title and check the available choices. Vendors can require reputation, tokens or a limited supply. Entries below show possible sources, never guaranteed awards."
  ],["Item","Requirement","Where to look"],ids.map(i=>{
    const t=db.items[i];
    const places = [["drop","Defeat"],["vendor","Visit"],["find","Search"],["reward","Finish"]].filter(([k])=>t[k]).map(([k,v])=>v+" "+t[k].join(" or "));
    return [t.name+" #"+i,[t.min?"Level "+t.min:"",t.level?"Item level "+t.level:""].filter(Boolean).join(" · ") || "Check tooltip",places.join(" • ") || "Source unconfirmed"];
  }));
}


const citations = {
  sleeping:"https://www.icy-veins.com/wow-forever/sleeping-bag",
  races:"https://www.method.gg/wow-forever/all-new-racial-abilities-in-world-of-warcraft-forever",
  pvp:"https://www.icy-veins.com/wow-forever/pvp-rank-system",
  banner:"https://www.wowhead.com/forever/guide/collections/scarlet-banner-puzzle-locations",
  dawn:"https://www.wowhead.com/forever/guide/dawn-waker-secret-walkthrough",
  alcaz:"https://www.wowhead.com/forever/guide/alcaz-operative-disguise-toy-secret-walkthrough",
  river:"https://www.wowhead.com/forever/guide/riverglades-zone-overview"
};
function treasure(s,db) {
  const lead = "The coordinates below use the zone map. If an object is missing, check the floor above you, your quest log and the items actually in your bags before you travel to another map.";
  if (/scarlet banner|xuese qizhi/.test(s)) return {title:"Scarlet Banner • a four-stop collecting route",basis:[citations.banner],sections:[
    section("Plan the two monastery wings","Reserve four free spaces and plan for both Graveyard and Library. A Library-only group will miss the last outdoor prerequisite if you have not run Graveyard yet. Write the four names in chat for your party before you start. Each collector should check their own inventory.",lead),
    table("Gather the echoes",["This order finishes at the monastery. Swap the first three stops to suit your hearthstone and learned flights. Keep the last stop ahead of the Library."],["Where","What to do","Keep for"],[
      ["Dustwallow Marsh","Check the grave around Theramore at 63.7, 42.5. Watch the nearby guards on a hostile character.","Theramore → Paladin"],
      ["Swamp of Sorrows","Look at the western end of the zone near 16.8, 53.8. Confirm you received the Swamp Echo.","Swamp → Warrior"],
      ["Arathi Highlands","Use Go’shek Farm as your landmark. Look around 62, 54 for the grave.","Arathi → Mage"],
      ["Scarlet Monastery","Enter Graveyard. Follow the graves to the fenced patch on your left, roughly midway along the line.","Graveyard → Priest"]
    ]),
    section("Solve the Library", "Clear the area around the statues first so combat cannot interrupt the sequence. Designate one reader to call each pair and one player to operate their set.",
      "Start at the Warrior with the Swamp Echo. Move to the Mage with Arathi, then the Paladin with Theramore. End at the Priest with Graveyard. Match the statue to the echo in your bag before activating each one.",
      "Look for the banner after the fourth activation. Loot it before leaving the instance and test the new decoration in camp. The local item entry is #278030, associated with object #424373. Do not infer a character bonus from its item level.")
  ]};
  if (/alcaz operative|insignia toy/.test(s)) return {title:"Free Mason Connery and assemble the Defias disguise",basis:[citations.alcaz],sections:[
    section("Brief the party before the first boss","The route depends on leaving The Questioner alive until you have spoken to the prisoner. Arrange a bypass with the tank before the first pull. If someone already killed him, check whether the quest is available before committing the rest of your time to this particular run.",
      "Play through Alcaz Prison and speak to Mason Connery near the end. Accept The Man in the Iron Chains (#96335), return to The Questioner and obtain the Ornate Shackle Key. Everyone seeking the toy should verify their own quest credit before your group returns to Connery."),
    section("Get the box out intact","Pick up More Valuable Than Gold (#96337). Leave one bag space open and head to Moonbrook, Westfall. The local record puts Connery’s Trunk at 43.42, 67.89. Go upstairs in the inn and examine the floorboards. Keep the Document Box apart from vendor trash. Selling it sacrifices your hand-in.",
      "The quest index records a minimum of 48 for this leg. Your party’s highest-level player may see the next task while you cannot. Check your own journal before following them to a city."),
    section("Turn in once and pool fragments","Use Old Town in Stormwind for the Alliance contact Renzik, or Grommash Hold in Orgrimmar for Nazgrel. Either side can check Rix Xizzix near the Booty Bay auction house. These are alternate destinations. Bring the box to one contact and complete State Secrets.",
      "You need six Fractured Insignias for item #279471. The quest yields one fragment. For a party of five completing it once each, pooling all five still leaves one short for a single toy. Agree who will keep it before trading. Check the market price per fragment against the total cost of the missing pieces."),
    questTable("Contacts and alternate hand-ins",["96335","96337",...Object.keys(db.quests).filter(k=>db.quests[k].name==="State Secrets")],db)
  ]};
  if (/dawn waker/.test(s))return {title:"Dawn Waker • forge the second blade",basis:[citations.dawn],sections:[
    section("Pack for a chain across several continents","Start with space for a ring, hilt, books, globe and two blades. Keep all the quest pieces together. Some prompts depend on your equipment, others on items in your bags. This is a multi-session route that ends with a coordinated raid. Set your stopping point before forming a party.",
      "Get a Night Watchman’s Torch in Duskwood by completing An Unfortunate End at a fallen guard. Check Raven Hill Cemetery near 21, 33. On Zephras Isle, Skyborne can speak to Ailee Farheart at 42.83, 23.45 and turn Coming of Age in to Rorian. For another way to get the Ancient Heirloom, check the upper floor near 41.7, 23.4."),
    section("Keep the first blade","Equip the heirloom, take the torch to 58.13, 24.06 in the ruins and reveal the Ancient Hilt. Bring the find to Ealaane Nimbuswalker near 66, 74.3. Start the blade search before leaving.",
      "Check the Ancient Sword near 47.6, 71.9. Other search points include 48.94, 72.68 and 59.9, 82.2. Return to Ealaane for Eluvi’ana. Keep it through the last encounter even when the weapon is far below your level."),
    section("Obtain your faction’s globe","Alliance can collect twenty fragments from naga near Mathystra in Darkshore. Assemble the amulet, then use it near the water structure at 58.9, 22.6 and defeat Baron Marinous. Head to Onu at 43.6, 76.4.",
      "Horde can instead defeat Baron Aquanis in Blackfathom Deeps and bring the Strange Water Globe to Je’neu near 11.6, 34.2 in Ashenvale. On either path, talk to the contact again after the hand-in. Check for the Befouled Water Globe before you depart."),
    section("Read the spirit’s clue","At Zoram Strand (15.68, 19.33) wear the ring and carry the globe. Talk to the Highborne Spirit. Climb the Tower of Althalaxx in Darkshore, defeat Narassin near 56.4, 26.5 and use his key on the nearby lockbox. Take the tome back to the spirit.",
      "Go to Mordent Evenshade in Shen’dralas (35.05, 46.49). Pack the tome, globe, hilt and blade together. Complete the dialogue before going after the three ritual components."),
    table("Divide the collection work",["The four switches are the main scheduling constraint. Before the team travels, ask all four players to equip their rings and check each switch is visible."],["Component","Where","Execution"],[
      ["Star of Elune","Feralas • 58.5, 71.6","Place one player upstairs at 58.5, 71 and three more at 57.3, 71.7, 59.7, 72 and 61.1, 73.6. Count down, operate together and check the vault downstairs."],
      ["Abyssal Mote","Azshara • 66, 54.1","Complete the chain through The Name of the Beast. Check your breath supply before diving for the Abyssal Chest. Surface if you need time to inspect the interaction."],
      ["20 Tears of Anguish","Winterspring • 53.6, 43.2","Work around Lake Kel’theril on Anguished and Suffering Highborne. Check each player’s total rather than the group kill count."]
    ]),
    section("Cleanse the globe and bind the hilt","Return to Mordent with the components. At the Shrine of Coalescence in Mount Hyjal (72.7, 37.2), use the globe from your bags. Look for the cleansed version before talking to Mordent again.",
      "For the Dire Maul library leg, prepare a Libram of Binding, one Pristine Black Diamond, two Large Brilliant Shards and an Arcane Crystal. Complete Elven Legends for library progression. Confirm the current exchange with Lorekeeper Lydros before buying any missing materials.",
      "Apply the resulting Arcanum of Binding to the hilt. Consult Prince Tortheldrin and keep the Scrawled Note if offered. Reports differ about which conversations are mandatory. Check for the bound hilt itself at the ready check."),
    section("Coordinate Altairus","Return to the original hilt site on Zephras Isle (58.13, 24.06). Arrange a tank, healing and two separate channelers. One brings Eluvi’ana and one brings the completed Quel’Serrar. Check that everyone expecting a blade has their own bound hilt.",
      "Place the hilt in front of Altairus before engaging. Line the breath up over the hilt, keep bystanders clear and start both channels so they overlap the breath. Avoid moving the boss mid-channel. You may have only one breath before he retreats.",
      "Check the ground for Eluvi’tor before dispersing. Leave bag space for the Shen’dorei Wisp. If the forge fails, identify the missing condition before reorganizing the raid. Verify the hilt’s state, channel overlap and breath placement independently.")
  ]};
  if (/night watchman/.test(s))return {title:"Find the fallen guard in Duskwood",basis:["https://www.wowhead.com/forever/guide/night-watchmans-torch-guide-quest-location"],sections:[
    section("Walk the western circuit","Leave Darkshire with an empty bag slot. The Atlas index ties item #280612 to An Unfortunate End and records level 25 guards. A low quest minimum does not make the nearby cemetery safe. Bring an escort if the ghouls are above your level.",lead),
    table("Search one cluster at a time",["Look for a fallen Night Watch Guard. The marker may belong to a different spawn. Clear your immediate path before trying to interact."],["Cluster","Coordinates"],[["Raven Hill Cemetery","20.9, 34.4 • 23.7, 33.4"],["Western road","17, 54.75 • 21.8, 72.6 inside the house"],["Southern path","30, 67.4 • 45.58, 79.16 • 47.8, 59.4"],["Eastern return","66.1, 34 • 68.8, 69.7"]]),
    section("Collect and use the torch","Take An Unfortunate End and speak to the guard again without travelling to another hub. The local index has two IDs with the same name. Check the actual reward window before leaving the body.","Keep the torch for the Ancient Hilt in the Dawn Waker chain. On Zephras Isle, use it at the ruins near 58.13, 24.06 with the Ancient Heirloom equipped. Take the new quest to Ealaane and hold on to the blade you receive.")
  ]};
  if (/sleeping bag|shuidai/.test(s))return {title:"Cozy Sleeping Bag • a route for either faction",basis:[citations.sleeping],sections:[
    section("Decide when the travel pays off","Both starts in the quest index have a level 14 minimum. Later steps pass through higher-level territory. Save a trip by pairing the chain with your first cross-continent errands. A party can use the same bag, so agree who will carry it before taking a long detour.",
      "Mark the remains in Westfall (37.4, 50.7) and the southern Barrens (46.4, 73.9). Alliance starts in Westfall, Horde in the Barrens. Visit the opposite pile, then look for the plank in the Barrens. Do not leave for Stonetalon until Stepping Stones is active."),
    questTable("Two openers, one shared route",["79008","79007","79192","79980","79974","79975","79976"],db),
    section("Navigate the last jump","In Stonetalon look for Pocket Litter and then the mound on the slope. The next hand-in takes you across to the Loch Modan dam. Approach Thoradin’s Wall from Hillsbrad. Start the climb on the damaged cart and jump onto the debris. The final two contacts are almost on top of each other on the map but inside the structure.",
      "Turn in at the hanging bag, then interact with the rolled satchel. Check for item #211527. If you can see only the messenger bag, confirm the final quest is active before trying the jumps again."),
    section("Use it during an actual break","Wait in the bag until you gain a stack, then check the buff once per minute. Three stacks give 3% extra experience for two hours in this edition. The item itself has a one-hour cooldown. A three-minute wait spent doing nothing consumes most of the benefit of a short session, so combine it with planning or a food break.")
  ]};
  return null;
}


const raceTools = [
  ["Night Elf","Shadowmeld to hide while stationary, Elune’s Light for a burst window","Quickness affects movement and avoidance. Wisp Spirit helps with the run back."],
  ["Human","Perception to search for stealth, Will to Survive to break a stun","Ruthless affects critical chance. The Human Spirit changes Spirit."],
  ["Gnome","Escape Artist for roots and slows, Eureka for direct abilities","Expansive Mind increases your resource pool. Engineering Specialization helps with devices."],
  ["Dwarf","Stoneform to clear harmful physical effects, Find Treasure while exploring","Artisan’s Precision improves hit. Big Game Hunter helps against beasts."],
  ["Undead","Will of the Forsaken for fear, sleep or charm, Cannibalize for recovery","Underwater Breathing extends dives. Touch of the Grave can drain health."],
  ["Tauren","War Stomp for nearby enemies, Cultivation to grow a harvestable herb","Endurance helps with health. Plainsrunning rewards continuous movement."],
  ["Orc","Blood Fury for burst, Shatter Curse against hostile magic","Hardiness shortens stuns. Command improves Hunter and Warlock pet damage."],
  ["Troll","Berserking for increased speed, Rapid Regeneration for a safe recovery window","Beast Slaying improves damage against beasts. Regeneration continues in part through combat."],
  ["Skyborne","Walk On Air for a controlled descent. High Order uses Read Ley Line for recovery and Windshaper uses Skysight for movement.","Wind Blessed affects haste. Elemental Insight helps against elementals."]
];
const bg = [
  ["Warsong Gulch","Split the escort","Choose one carrier, one player who slows the enemy return and one who scouts the exit. If both flags are out, send a named recovery team instead of sending the carrier into midfield.","Give the carrier’s route and next turn. On recovery, call the flag return immediately so the capture team can move."],
  ["Arathi Basin","Hold a connected triangle","Defend the flag itself. Set a responder between two owned bases and leave a scout watching the approach. Chase only after checking that no second player is starting the capture.","Report the base, enemy count and number defending. Ask for a specific number of reinforcements and release them after the defense."],
  ["Alterac Valley","Protect the route forward","Name an assault group and a smaller team to secure the objectives behind it. Check the nearest available graveyard before opening another fight. A capture that stretches the run back can cost the push.","Call the objective and its state, then the route a defender is taking. Distinguish a contested objective from a completed capture."],
  ["World PvP","Keep a route out","Turn the camera toward high ground before starting a long cast. Leave one control ability ready to peel a pursuer. If an objective is camped, switch to the second circuit and come back with your group.","Give the map position, direction and whether enemies are fighting or riding. Avoid leading pursuit into a teammate recovering out of sight."]
];
const groupPlan = [
  section("Build a leveling route for the party you have","Pick a zone with at least two quests all players can start and a short return to an inn. Compare prerequisite names before summoning. If one member cannot accept a shared quest, do their missing hand-in first or choose an objective that gives the whole party credit.",
    "Do a short circuit with ordinary enemies, a pickup and one named target. Watch each person’s objective counters. If you need five personal drops for each of five players you may need twenty-five drops. Set a time limit before committing the group.",
    "Keep the player with the slowest recovery in view. Start moving toward the next objective during looting, leave a marker at forks and wait for the last member before starting escorts. Count the return, training and supply stops in the elapsed time."),
  table("Pick the next stretch",["These are route suggestions. Your quest log, faction and current level decide whether a stop fits. Save your hearthstone for the longest return leg."],["Stage","Alliance options","Horde options","Reason to move on"],[
    ["First levels","Elwynn, Dun Morogh, Teldrassil or Zephras Isle","Durotar, Mulgore, Tirisfal Glades or Zephras Isle","Your opening chain points to a larger town. Train and buy bags before leaving."],
    ["First long circuit","Westfall, Loch Modan or Darkshore","The Barrens or Silverpine Forest","The next pickups are scattered or too high. Learn a flight before switching regions."],
    ["Building a group","Redridge, Duskwood or Wetlands","Southern Barrens, Stonetalon or Hillsbrad","You have several dungeon quests in common and an instance group can form now."],
    ["Midgame","Stranglethorn, Desolace, Farholde Keep","Stranglethorn, Desolace, Rog’mar","Turn in completed chains and open the travel route to the next continent."],
    ["Final stretch","Tanaris, Feralas, Un’Goro and the Plaguelands","Tanaris, Feralas, Un’Goro and the Plaguelands","Start collecting endgame prerequisites while leveling. Save a second trip by checking exits."]
  ])
];
function flightList(db,limit) {
  return table("Find a connecting flight",["Visit the contact on foot to learn the stop. A destination appearing here does not establish a direct link between two points. Check your in-game route before paying. For cross-continent travel, learn the stop on each side of the port."],["Map","Stop","Access","Map position"],
    Object.entries(db.flights).filter(([a])=>!limit||limit.includes(a)).flatMap(([a,ls])=>ls.map(([n,f,x,y])=>[a,n,f,x+", "+y])));
}
function services(db,test) {
  const rows=Object.values(db.roles).filter(([r])=>test.test(r)).sort(([a],[b])=>a.localeCompare(b));
  return rows.length ? table("Where to ask",["Look for the service name below the NPC’s name. If a city is hostile, filter for your home city first. Some services have race, class or reputation requirements."],["Service","Contact and coordinates"],rows) : null;
}
function cleanPath(g){return clean(g.url.split("/").slice(3).join(" "));}
function worldGuide(g,db) {
  const s=cleanPath(g);
  const special=treasure(s,db);
  if(special)return special;
  const primary = (title,...sections)=>({title,sections:sections.filter(Boolean),basis:[]});
  const index = Object.entries(db.quests), byName = re=>index.filter(([,q])=>re.test(q.name)).map(([id])=>id);
  if(/library book|shuji|book locations/.test(s))return primary("A librarian’s route through Azeroth",
    section("Plan a collection run","Start with the books on the map you already occupy. Sort the pins into a loop from your inn to your next flight. Carry a list of item IDs already handed in. Similar titles can refer to different pickups, and some books have more than one candidate location.",
      "The last two numbers in each entry are map percentages. At a house, check upstairs, behind the stairs and on desks before ruling a spot out. Interact with the object and check your bag for the item rather than relying on the reading window.",
      "Look for a quest from the book itself. Check the reward preview and retain a Library Scrip until you have chosen a destination. Donyal Tovald in Stormwind is a lead for the library exchange. A librarian title alone does not establish that the NPC accepts every book."),
    table("Book circuit",["These are community sightings in Forever Atlas. Use the search box to group them by zone and keep a second spot as a fallback."],["Book","Item","Places to check"],db.books.map(([n,i,l])=>[n,"#"+i,l.map(([a,x,y])=>a+" ("+x+", "+y+")").join(" • ")])),
    services(db,/Librarian/),questTable("Library follow-ups",byName(/of the Library|Stormwind Library/),db));
  if(/bags|inventory|bank alt|bag space|storage/.test(s))return primary("More bag space without wasting gold",
    section("Recover slots before shopping","Empty one working bag into the bank and put back only what you use during a normal circuit. Keep current quest items in a separate bag. Bank older materials that already have a use and compare vendor value with sale proceeds before listing small stacks.",
      "Compare upgrades by the extra slots they buy. Replacing an eight-slot bag with a ten-slot bag for 40 silver costs 20 silver per extra slot. A twelve-slot bag for 60 silver costs 15 silver per extra slot in that same bag position.",
      "Check whether an old bag can move to a bank slot before selling it. For a bank alt, test the trip from mailbox to bank to auctioneer with one ordinary item. Record transfer delays, deposits and return mail before relying on that route for raid supplies."),
    itemsTable("Find a bag by source",Object.keys(db.items).filter(k=>{const i=db.items[k];return i.bag && (i.drop||i.vendor||i.reward||i.find);}),db),
    services(db,/Auctioneer/));
  if(/rare elite|xiyou|rare spawns/.test(s))return primary("Scout rare enemies by map",
    section("Keep the search short","Pick two sightings near a hand-in. Walk the outer edge of the patrol first and look for a safe pull that will not cross the next pack. Use a marker so the last person to arrive can see the target.",
      "For a rare elite, decide who can interrupt and who will collect an add before you tag it. If the target is missing, finish the quest circuit and check once on the return. A recorded position gives no evidence of a fixed respawn time."),
    rareTable(Object.values(db.rares).flat()));
  if(/legacy|explore azeroth|completionist/.test(s))return primary("Plan a Legacy run by milestone",
    section("Choose a milestone you can finish","Open the Legacy panel and identify the next unfinished milestone on the character doing the work. Keep earned credit separate from points available to spend. A milestone already earned on the account is a poor reason to repeat an expensive profession grind.",
      "For a fresh character, compare the benefit over the next ten levels. A travel improvement pays only on a route you actually repeat. To compare two point choices, time the same journey or pack with the same equipment. Record recovery time, missed pulls and repair costs.",
      "For exploration, clear the remaining fog a region at a time. The useful checkpoint is the achievement entry changing. Passing through a zone on a flight is not proof that each area counted. Pair the return through an uncleared border with a flight stop."),
    table("Milestones in the client catalog",["The milestones below are examples in Forever Atlas LegacyData, build 1.60.1.70959. Point values, purchase costs and current availability must come from your character’s panel."],["Objective","Milestone","Suggested pairing"],[
      ["Class progression","45, then 60 on a class","Combine the last stretch with attunement and training errands."],
      ["Crafting professions","150, 225 and 300 in the listed trades","Estimate the cost of the final skill points before committing. Save reliable orange crafts for the expensive stretch."],
      ["Explorer","Explore Azeroth","Start in your home continent. Work one adjacent pair at a time."],
      ["Lord Valthalak","An Earnest Proposition through Saving the Best for Last","Check every party member’s current stage before arranging the run."],
      ["Season journey","Field of Honor weeks 4, 7 and 10","Use the season panel to verify which week is available."]
    ]), flightList(db));
  const race = races.find(([name])=>(" "+s+" ").includes(" "+name.toLowerCase()+" "));
  const start = Object.keys(firstPlaces).find(n=>s.includes(clean(n)));
  // A guide can be retitled without changing its original slug. Choose a named survival
  // route from the current listing when it points to a real area in this client.
  const survival=clean(g.title).match(/^(.+?) (?:hardcore )?survival guide\b/);
  const current=survival&&index.find(([,q])=>q.zone&&clean(q.zone)===survival[1])?.[1].zone;
  const area = current||Object.keys(db.flights).concat(["Zephras Isle","Shen'dralas","Mount Hyjal","Deadwind Pass","Moonglade","Silithus","Azshara","Teldrassil","Durotar","Dun Morogh","Tirisfal Glades","Elwynn Forest","Mulgore","Loch Modan","The Barrens","Stormwind City","Un'Goro Crater","The Hinterlands","Westfall","Winterspring","Felwood","Badlands","Riverglades","Darnassus"]).find(n=>(" "+s+" ").includes(" "+clean(n)+" "));
  if (/how to get to|travel|flight points|zones and maps|zone map level|zeppelins/.test(s) && !s.includes("riverglades")) return travelBook(s,db);
  if (/riverglades/.test(s) && !/race|profession/.test(s))return {title:"Riverglades • choose an approach",basis:[citations.river],sections:[
    section("Arrive with a return route","For the 36–44 stretch, take the north road out of Redridge or head south from the Badlands. From Kalimdor, ride east of Gadgetzan to Steamwheedle Port near 68.6, 23 and board the ship to Powderfuse Port. Check the destination before stepping aboard.",
      "Alliance can set up at Farholde Keep to the south. Horde can use Rog’mar near the center. Pick up your flight connection before grouping for Krol’dok Stronghold. Check for the Blood Master’s Ring chain when several people are free and plan a second circuit if the arena is contested."),...areaSections("Riverglades",db)]};
  if(current || start || area && /(?:^| )(quests|leveling|map|zone|walkthrough|hardcore|guide zephras isle)(?: |$)/.test(s) && !/dungeon|raid|reputation|profession/.test(s)) {
    const zone=start?firstPlaces[start]:area;
    const survivalPlan=/hardcore/.test(s)||survival ?
      section("Plan the retreat before the pull",
        "Find a clear road, a friendly contact and a way back from the first objective in "+zone+". Turn the camera toward the route you intend to use if a patrol appears. Check behind you after each pull. A safe entrance can fill with returning enemies while you fight inside.",
        zone==="Duskwood"?"Set your return in Darkshire if it is friendly to you. Check the road for Stitches before travelling west. At Raven Hill, work from the outer graves toward your objective. Avoid relying on an empty road, and keep an alternate exit in sight if another group moves a pack toward you.":
        zone==="Desolace"?"Scout your route from Stonetalon before heading for the coast. Check Gelkis and Magram standing separately and verify the camp you plan to visit is friendly. Leave submerged, cave and escort objectives for a group if your escape would depend on an unavailable cooldown.":
        "Keep the first circuit close to friendly territory. Use your trainer stop to replenish supplies and test an escape on an ordinary enemy. Read the target level in the field before committing to a camp. A low quest minimum does not make the last enemy safe.",
        "Skip an interior objective if you cannot get back out past fresh enemies. Wait for your recovery tool before the next pull and break off early if your connection becomes unreliable. The quest and rare lists include later targets, including ones too strong for a new arrival.") : null;
    const result=primary(zone+" • questing circuit",survivalPlan,...areaSections(zone,db,start),groupPlan[1]);
    if(current && !s.includes(clean(current)) && !s.endsWith("my guide"))result.basis.push("The current reference title says "+current+". The original address still names an earlier route. This guide follows the title.");
    return result;
  }
  if(race && !/raid|dungeon|reputation|quest chain/.test(s) || /race|racial|skyborne|character creation/.test(s) && !g.character_class) {
    const [name,zone,first,advice]=race||[];
    return {title:name?name+" • first steps and racial tools":"Choose your race and starting area",basis:[citations.races],sections:[
      ...(name?[section(name+" in the field",advice,"Use "+first+" as your first landmark. Before leaving "+zone+", learn your first upgrades and keep a return route to the trainer. Meet friends at an accessible town if your opening quests differ.")]:[]),
      table("Racial toolkit",["Choose one defensive use and one offensive or travel use to practise. Passive values and cooldowns are patch dependent. Check the spellbook before planning a sequence around exact numbers."],["Character","Active tools","Passive effects"],raceTools.filter(([r])=>!name||r===name)),compareRace,...(zone?areaSections(zone,db,first):[])]};
  }
  return null;
}


const transport = [
  ["Stormwind • Ironforge","Take the Deeprun Tram between Stormwind’s Dwarven District and Tinker Town. Follow your destination sign and wait on the platform. Exiting the far station puts you in the city."],
  ["Stormwind • Darnassus","Take the ship from Stormwind Harbor to Auberdine. Change there for Rut’theran Village, then follow the path to the city portal. Learn the coastal flight before taking the last connection."],
  ["Auberdine • Menethil • Southshore","This is a loop. From Southshore, stay aboard to Auberdine. From Menethil to Auberdine expect an intermediate stop. Make sure you boarded the loop rather than the Theramore line."],
  ["Theramore • Menethil","Use this crossing for the Wetlands or Dustwallow. If travelling inland to Ironforge, learn the Menethil flight first and follow the eastern road toward the mountain pass."],
  ["Zephras Isle • Ironforge","High Order Skyborne can sail from Valanaar to Dalaran. Use the Skyborne portal to Stormwind and take the Deeprun Tram. Windshapers should use their own dock toward Skywatcher Plateau."],
  ["Orgrimmar • Undercity","Check the platform outside the Orgrimmar gate for the Tirisfal zeppelin. Land north of the city and follow the road into the ruins. The Grom’gol service goes to a different part of the continent."],
  ["Orgrimmar • Thunder Bluff","Take the road west via Razor Hill to the Barrens. Use the Crossroads as a checkpoint and follow the south road toward Camp Taurajo. Turn west into Mulgore. Continue to Thunder Bluff and use a lift. Take care at the lift edge."],
  ["Grom’gol • Horde capitals","Choose the Orgrimmar or Undercity zeppelin using the platform destination. Learn the flight before boarding, especially if you plan to return to northern Stranglethorn."],
  ["Booty Bay • Ratchet","A cross-continent crossing for either faction. The ship arrives on the opposite coast without a city portal. Check the arrival road before heading north from Booty Bay on a low-level character."],
  ["Riverglades • Tanaris","Use Powderfuse Port or Steamwheedle Port. From Tanaris the dock is east of Gadgetzan. Pick up your own faction’s flight connection on landing."],
  ["Feathermoon • Forgotten Coast","Use the local Feralas crossing for the island. Before committing to the shore road, check which objective actually lies on the island."]
];
function travelBook(s,db) {
  const route=transport.find(([key])=>clean(key)===("zephras isle ironforge") && /ironforge.*zephras/.test(s)) ||
    transport.find(([key])=>key.split(" • ").every(part=>s.includes(clean(part))));
  const title=route?route[0]:"Plan a cross-continent journey";
  return {title,basis:["https://www.method.gg/wow-forever/all-travel-routes-in-wow-forever-boats-zeppelins"],sections:[
    section("Choose the first connection",route?route[1]:"Start with your arrival continent. Work backward from the nearest safe flight stop to a port or capital. Compare a direct sailing with the total wait for two transfers before leaving your inn.",
      "Make the first trip with your hearthstone available. At a port, read the destination at the dock. When two boats share a harbor, wait for the right one even if the other arrives first. On landing, learn the new flight before running inland.",
      "For a split party, choose a meeting place on the same side of the transfer. A player who misses a ship should wait at the dock. Move the rest of the group to the flight master or inn instead of boarding the next boat back."),
    table("Crossings and transfers",["Reverse a direct crossing for the return trip. Check the order on a circular route."],["Connection","Directions"],transport.filter(t=>t!==route)),
    flightList(db)
  ]};
}
function pvpBook(s,db) {
  const first=bg.find(([name])=>s.includes(clean(name)));
  const sections=[
    section("Plan the next queue",first?first[2]:"Choose one job before the gates open. A flag carrier needs a way out, a base defender needs sight of the capture point, and a healer needs someone to interrupt the enemy approaching from behind. Agree on the first fallback location.",
      first?first[3]:"Call the objective first, then the number and direction of incoming opponents. Say how many defenders remain and whether a specific person should respond. Update the call when enemies turn away.",
      "After a loss, look at the last uncontested objective before the fight. If you arrived after the capture, an earlier call or a nearer staging point matters more than the damage meter. If you arrived in time but lost control, assign the first interrupt and the first friendly dispel before rejoining."),
    table("Adjust to the map",["Use these as practice plans. A coordinated group should designate the caller and update roles when someone leaves."],["Map","Priority","Opening","Call"],bg),
    section("Separate rank progress from purchases","Forever uses fourteen ranks. Rank Points move you toward the next unlock. Honor is a currency to spend. A purchase can be unaffordable even when you meet the rank, and more Honor alone will not unlock a higher rank.",
      "Read the season limit and your current points before a long session. If your target is 1,200 points away but the current limit leaves 450 available, this week’s rank gain is at most 450. Decide whether the remaining games are useful for Honor, reputation or practice.",
      "At the vendor, check your faction, current rank and the price on your character. Compare the piece you would replace, the set bonus you would lose and any extra cost to enchant the new item. Buy the piece that addresses a repeated failure first."),
    services(db,/Battlemaster/)
  ];
  if(/tier|class|duel|which healer|best spec/.test(s))sections.push(
    table("Pick a specialization for your assignment",[
      "Test your shortlist at your actual level. Check the spellbook and selected talents before planning around a particular control spell. If an older level-30 build lacks a tool you use at maximum level, repeat the exercise without it.",
      "Run each matchup twice. On the first attempt, use the escape as soon as you are slowed. On the second, try saving it for the return trip. Compare time on the objective, successful stops and how often your healer had to abandon cover."
    ],["Job","Try","First move","If the opponent answers"],[
      ["Carry a flag","Feral Druid","Check the route to midfield for a friendly healer. Move through cover and change forms for mobility or durability.","If the healer falls behind, turn toward them. Call a target for crowd control before crossing open ground."],
      ["Disrupt an escort","Frost Mage","Slow the escort at a choke point while your group pressures the carrier.","After the first dispel, root the pursuers once they commit. Keep Blink for the gap that opens behind them."],
      ["Defend a capture point","Beast Mastery Hunter","Keep the point in sight. Place a trap on the likely approach and watch the pet’s target.","Call out a second attacker immediately. Recall the pet if it chases a decoy away from the flag."],
      ["Contest an isolated point","Subtlety Rogue","Scout the defender count from stealth and report it before opening.","When a defender uses their escape, choose a second control window or retreat. Avoid spending the entire assault chasing one opponent."],
      ["Keep a moving carrier alive","Restoration Druid","Apply periodic heals before the carrier turns a corner. Call out when the path separates you.","If enemies repeatedly remove your effects, move into range for a direct heal while an escort controls the nearest interrupt."],
      ["Stabilize a clustered defense","Restoration Shaman","Choose a Chain Heal target near the other injured defenders and stay within reach of cover.","Switch to a direct heal if allies scatter. Ask one defender to protect the casting lane before attempting another long cast."],
      ["Duel a mobile opponent","Affliction Warlock","Apply persistent damage during the approach and keep a route to cover.","When an opponent breaks control, reposition before channeling. Track which effects were removed before refreshing them."]
    ]),tier);
  return {title:(first?first[0]:"PvP")+" • objectives, rank and rewards",basis:[citations.pvp],sections:sections.filter(Boolean)};
}
function reputation(s,db) {
  const watchers=/the watchers/.test(s);
  const keys=["Argent Dawn","Cenarion Circle","Timbermaw Hold","Shen'dralar","Kirin Tor","Nightclaw Druids","Earthen Ring","Brotherhood of the Horse","Gelkis Clan Centaur","Magram Clan Centaur","Darkmoon Faire","Guardians of Hyjal"];
  const match=keys.filter(key=>s.includes(clean(key).split(" ")[0]));
  if(s.includes("gelkis")||s.includes("magram"))match.splice(0,match.length,"Gelkis Clan Centaur","Magram Clan Centaur");
  if(/arathi basin/.test(s))match.push("The League of Arathor","The Defilers");
  if(/warsong gulch/.test(s))match.push("Silverwing Sentinels","Warsong Outriders");
  if(/alterac valley/.test(s))match.push("Stormpike Guard","Frostwolf Clan");
  if(/darkspear islands/.test(s))match.push("Darkspear Raiders","Theramore Expeditionary Force");
  const title=watchers?"The Watchers":match.length?match.join(" and "):"Reputation";
  const intro=["Check your current standing and open the reward preview before collecting anything. Choose the item or access step you want, record the required standing and compare it to your current points. Leave room for alternate quest choices and faction restrictions.",
    "Separate one-time turn-ins from work you can repeat. Do one small hand-in first and read the change in your reputation pane. For example, with 2,000 points left and a verified 250 points per repeat, you need eight more repeats. Recalculate as soon as the reward or your standing changes.",
    "If the turn-in is unavailable, check the previous step, faction and inventory before farming more. A quest in the index can be mutually exclusive with another on the list. The entries below are leads, not a promise that every character can complete all of them."];
  const out={title:title+" • reputation routes",sections:[],basis:[]};
  if(watchers){
    out.basis.push("https://www.method.gg/wow-forever/the-watchers-reputation-guide-and-all-reputation-rewards-in-wow-forever");
    out.sections.push(section("Open the faction in Winterspring","Go west from Everlook and look for Nelanna Keeneye at the ruins near Lake Kel’Theril, 52.9, 40.4. Speak to her and check your reputation panel. Review the ring and the next upgrade before a Barrow Deeps run.",
      "Check standing on entry and again after the first trash pack. Ordinary kills are reported to stop granting reputation at Friendly. Preserve any Unsullied Owl Statuette until you can verify its hand-in. Plan later gains around boss kills rather than repeatedly clearing the entrance.",
      "Keep the previous ring for the next exchange. Ask the group to check individual access and the raid’s actual progression before moving to a later boss. Do not promise a pull solely because one player has standing."));
  }
  if(/gelkis|magram/.test(s))out.sections.push(section("Pick a side before fighting","Read both standing bars in Desolace before killing a centaur. Check which clan offers the item or quest line you want. Start with a single opposing target and verify the gain and any loss. Leave opposing hand-ins out of a shared route until everyone agrees which faction they are pursuing."));
  if(/darkmoon/.test(s))out.sections.push(section("Bundle your visits to the Faire","Look for the current fairground before mailing materials. Set aside a reward target and count the tickets you already hold. Sort turn-ins by profession and calculate the cost per ticket from one actual exchange. Check the next offer before crafting a second batch.",
    "For a deck, check off the individual cards and compare the cost of missing ranks with the price of the complete deck. Verify the resulting reward on your character before trading. Keep cards and ticket materials in separate bags so neither goes into a vendor sale."));
  out.sections.push(section("Set a stopping point",...intro));
  for (const key of match) {
    const ids=Object.keys(db.quests).filter(i=>db.quests[i].rep?.includes(key));
    if(ids.length)out.sections.push(questTable(key+" • reputation leads",routeByLevel(ids,db),db));
  }
  if(!match.length && !watchers)out.sections.push(services(db,/Quartermaster/));
  return out;
}
function supplement(g,detail,db,book,kind) {
  const s=cleanPath(g), game=detail.games||[], refs=t=>uniq(game.filter(x=>x[0]===t).map(x=>String(x[1])));
  if(kind==="world")book=enrich(s,book,db,{routeByLevel,questTable,races,flightList,services});
  const rows=book.sections.slice(), names=Object.keys(db.quests);
  if (kind==="class" && /\/guide\/(?:high-order-|windshaper-)?(?:human|undead|dwarf|tauren|troll|gnome|night-elf|orc|skyborne)-/.test(g.url)){
    const local=worldGuide(g,db);
    if(local){rows.push(...local.sections.filter(x=>x!==compareRace)); book={...book,basis:[...(book.basis||[]),citations.races]};}
  }
  if(kind!=="instance") {
    let qs=refs("quest").filter(k=>db.quests[k]);
    if (/quest chain/.test(s)) {
      const chain=clean(g.url.split("/").pop());
      qs=uniq(qs.concat(names.filter(id=>clean(db.quests[id].name)===chain)));
      const found=new Set(qs);
      for (const id of found) {
        const q=db.quests[id];
        for(const x of [...(q.prior||[]),q.next]) if(db.quests[x]&&(!db.quests[x].classes||(db.quests[x].classes&hero[g.character_class])))found.add(String(x));
      }
      qs=[...found];
    } else if (/class quests|all class quest/.test(s)) {
      qs=uniq(qs.concat(names.filter(id=>g.character_class?db.quests[id].classes & hero[g.character_class]:db.quests[id].classes)));
    }
    if(qs.length && !rows.some(x=>x.columns?.[0]==="Quest"))rows.push(questTable("Follow the quest chain",routeByLevel(qs,db),db));
    const contacts=refs("npc").filter(i=>db.npcs[i]?.includes(" · ")).map(i=>["#"+i,db.npcs[i]]);
    if(contacts.length)rows.push(table("Find the named contacts",["Look up the listed NPCs before setting out. Check whether the contact moves or is hostile to your faction."],["ID","Recorded location"],contacts));
  }
  const items=refs("item").filter(i=>db.items[i]&&["vendor","drop","find","reward"].some(k=>db.items[i][k]));
  if(items.length && !rows.some(x=>x.columns?.[0]==="Item"))rows.push(itemsTable("Look up gear and supplies",items,db));
  const more=rows.length>book.sections.length;
  const basis=uniq([...(book.basis||[]),...(more||kind==="world"?["Forever Atlas 1.36.1 · QuestieDB 1.1.6, Quest Completist Forever 114.9 and map data from client 1.60.1.70959. Coordinates are leads from those editions."]:[])]);
  return {...book,sections:rows,basis,kind};
}
export function assemble(g,detail,db,experts) {
  const s=cleanPath(g);
  const pick=(kind,book)=>supplement(g,detail,db,book,kind);
  if(/comprehension|lockpicking|class professions|gold farming/.test(s)){
    const field=experts.craftGuide(g,detail,db);
    if(field)return pick("craft",field);
  }
  const cls=experts.classGuide(g,detail);
  if(cls)return pick("class",cls);
  const instance=experts.instanceGuide(g,detail,db);
  if(instance)return pick("instance",instance);
  const equip=experts.equipmentGuide?.(g,detail);
  if(equip)return pick("equipment",equip);
  const craft=experts.craftGuide(g,detail,db);
  if(craft)return pick("craft",craft);
  const collect=experts.collectGuide?.(g,detail,db);
  if(collect)return pick("collection",collect);
  const launch=experts.launchGuide?.(g,detail,db);
  if(launch)return pick("launch",launch);
  const settings=experts.settingsGuide?.(g,detail);
  if(settings)return pick("settings",settings);
  const world=worldGuide(g,db);
  if(world)return pick("world",world);
  const rep=/reputation|darkmoon/.test(s);
  if(/pvp|battleground|junxian|warsong gulch|alterac valley|arathi basin/.test(s)) {
    const p=pvpBook(s,db);
    if(rep)p.sections.push(...reputation(s,db).sections);
    return pick("world",p);
  }
  if(rep)return pick("world",reputation(s,db));
  const b=experts.practiceGuide?.(g,detail,db,{tier,groupPlan,services,flightList,questTable,routeByLevel,compareRace,section,table,clean});
  return b?pick("world",b):null;
}
