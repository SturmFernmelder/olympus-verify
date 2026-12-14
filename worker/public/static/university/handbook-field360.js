// Cross-specialization comparisons use the same Olympus lessons as individual profiles.
import {guideClasses358} from "../guide-classes358.js";
import {specNotes359} from "../guide-specs359.js";

const part=(title,...steps)=>({title,steps});
const grid=(title,steps,columns,rows)=>({title,steps,columns,rows});
const response={
  Druid:["Test the time it takes to cross a gap, change forms and save a teammate. A cast that succeeds too late should count as a missed rescue.","Force a shift, then apply pressure while the Druid changes jobs. Keep an interrupt for the cast after the shift."],
  Hunter:["Defend a wide approach and recall the pet before a target draws it behind enemy lines. Keep one slowing tool available for a runner.","Use a corner to break the firing line. Move away from the obvious trap path and check whether the pet is still pressing your healer."],
  Mage:["Keep an approach clear with slows. Save a control for the player about to reach your back line. Call the controlled target so splash damage does not release them.","Spread before rounding a corner. Interrupt a meaningful cast and save a movement option until the first slow lands."],
  Paladin:["Pick a teammate whose escape you can protect. Time how long you can keep them moving under pressure without abandoning the capture point.","Switch pressure during an immunity. Look for the next exposed target and check which allies can still receive support."],
  Priest:["Cover a runner before crossing open ground. Watch for a chance to remove a dangerous effect. Keep enough resources to recover after the other side switches targets.","Separate the Priest from the player receiving support. Attack from two angles and avoid grouping for one fear."],
  Rogue:["Choose a defender away from incoming reinforcements. Stop the capture, call the response, then decide whether to commit or reset with your escape available.","Stay within sight of another defender. Communicate the opener and stagger control breaks so the next stun cannot waste two answers."],
  Shaman:["Place your totems where the skirmish will be fought. Track which teammates drift out of range. Save a ranged interruption for a critical heal or control.","Pull the fight away from stationary support. Identify the one totem affecting your plan before spending time on all of them."],
  Warlock:["Apply sustained pressure to targets that will stay within sight. Keep damage off a target your team plans to control, and position your pet before moving up.","Use cover when several long effects need refreshing. Watch the pet and coordinate a dispel with the teammate under pressure."],
  Warrior:["Agree on a target with your healer before closing. Look back after every change of direction and break off before you lose support. Save a way back to a threatened ally.","Force a long approach, then slow the pursuit. Maintain distance without backing into an uncleared group."]
};
function comparisons(s){
  const pvp=/pvp/.test(s),heals=/heal/.test(s),tanks=/tank/.test(s),damage=/dps/.test(s);
  const profiles=guideClasses358.filter(x=>x.title in specNotes359).filter(x=>heals?x.tags.includes("Healer"):tanks?x.tags.includes("Tank"):damage?x.tags.some(t=>t.includes("DPS")):true);
  const sections=[grid("Shortlist a specialization",[
    "Compare the action you want to repeat with the hardest moment of the encounter. Use the chapters below to practise that moment before investing in a different build.",
    pvp?"Choose a job your team lacks. A flag return, a defended node and a healer protected through a control chain all count as results. Practise the core rotation separately so you can recognize when to abandon it.":"A recommendation for one group can fail in another. Decide how the group will handle control, recovery and movement before comparing throughput."
  ],["Specialization","Play pattern","First test"],profiles.map(p=>[p.title,p.summary,specNotes359[p.title][0].title]))];
  for(const p of profiles){
    const cls=Object.keys(response).find(k=>p.title.includes(k));
    const notes=specNotes359[p.title], [first,pull,gear]=p.sections;
    const brief=heals?"Keep a teammate alive through a position change. Count lost casts, mana left and the first moment you could safely move again.":tanks?"Track the first enemy to leave you, the next large hit and how long it takes to establish control on a second target.":damage?"Compare one long target, one forced switch and a short movement window. Track useful damage on the assigned enemy separately from overflow.":"Choose one technique from the trial and try it on the next quest circuit.";
    sections.push(part(p.title+" • "+notes[0].title,
      ...(pvp?["Your side • "+response[cls][0],"Against this class • "+response[cls][1]]:[]),
      ...first.steps,...pull.steps,...notes.flatMap(n=>n.steps),...gear.steps));
    if(profiles.length<=6)sections.push(part(p.title+" • pressure test",brief,
      pvp?response[cls][1]:response[cls][0],
      "Afterwards, repeat the same test with one change. If a different target or a new teammate made the second attempt easier, run both versions again with that change in place."));
  }
  return sections;
}
const points=[750,1650,2700,3900,5250,6750,8400,10200,12150,14250,16600,19100,21750,24750];
const unlock=["Tabard","Insignia","Cloak","Neck","Potions","Elite tabard","Standard","Wrist and waist","Feet","Hands","Mounts","Legs and shoulders","Chest and head","Weapon choices"];
const ranks=[
  grid("Budget your next rank",["Read your current total before using the table. For a partial bar, add progress since the previous rank only if the client shows that progress separately. Icy Veins’ season estimates underpin these calculations. Confirm any time gate against your actual season.","At 6,200 total points, rank six needs another 550. Reaching the next rank after that takes another 1,650. A goal of rank seven therefore needs 2,200 from this starting point. Compare the gap with your remaining season allowance before planning extra queues."],
    ["Rank","Step","Total","Earliest estimated week","Check at vendor"],
    points.map((n,i)=>[String(i+1),String(n-(points[i-1]||0)),String(n),String(1+[3,5,6,7,8,9,11,12,13,14].findIndex(v=>v>i)),unlock[i]])),
  grid("Diagnose a stalled objective",["Ask one player to watch the objective while a second tracks reinforcements. Review the point that changed hands first, even if your group won the fight elsewhere."],["Observation","Try next","Evidence of improvement"],[
    ["First contact ends in a wipe","Stop short of the usual meeting place. Let two late players catch up and confirm both healers have sight of the lead.","The first player survives long enough for support to arrive."],
    ["Defenders chase a runner","Assign one named player to remain at the flag. Call the new direction and let the mobile group chase.","No free capture during a chase."],
    ["Carrier gets isolated","Pick one meeting point before the pickup. Have support call if the route is blocked before you reach the fork.","Count how many friendly players are present when the carrier exits."],
    ["A capture keeps resetting","Locate the last source of interruption. One player channels while a second controls that enemy and a third watches the next approach.","Finish the interaction before the defeated defenders return."],
    ["Repeated losses at the same crossing","Use the opposite approach with a small team while the rest hold existing ground. Regroup if the split costs a defended objective.","Track time until defenders rotate and the number drawn away."],
    ["High damage, no progress","Choose a single exposed support or objective target. Synchronize pressure with an interrupt rather than continuing a broad fight.","Record when your caller can move the group forward."],
    ["Your team disperses on respawn","Call a nearby friendly landmark. Collect the next wave before re-entering instead of feeding one player at a time.","Two or more players arrive together with movement tools available."],
    ["A defender is silenced or controlled","Arrange a sight line between two players so one can still interrupt the capture. Rotate control breaks rather than using both on one attack.","The team still has an answer to the second control."]
  ]),
  part("Compare queues without confusing currencies","Write a start and finish total for Rank Points, Honor, target faction standing and time. Subtract any amount spent during the session from the purchase ledger separately. If you started at 800 Honor, bought something for 500 and ended on 700, the matches earned 400 Honor.",
    "Include the time waiting to enter. Three games paying 120 each over 90 minutes give four points a minute. Two games paying 150 each over 60 minutes give five. Use the same currency and a similar time of day in both tests. Do not project past a cap from the uncapped rate.",
    "Before buying, put the new piece beside what you will actually wear in PvP. Check its defensive value, set threshold and effect on your role. An extra trinket can sit unused if it shares a cooldown with your planned escape. Keep enough currency for the first unlock that changes your play.")
];
function milestones(db){
  const track={Raids:"Check the raid achievement after each boss. Match Deeps to Barrow Deeps, Wilds to Hyjal Summit and Lair to Onyxia.",Dungeons:"Compare the active list against each completed instance before arranging another full run.",Adventure:"Open its individual criteria. Finish the listed quest chain or missing exploration areas on the character earning credit.",Ranks:"Read your current rank in the PvP pane after leaving the queue.",Reputations:"Check the battleground faction’s standing after the match. The target here is Exalted.","Season Journey":"Read the week’s objectives and check for a time gate before committing to a grind."};
  return [
    grid("Plan a Legacy milestone by name",["Filter by your class or profession. Two IDs on a row describe catalog variants. Treat them as one planning target until the client shows otherwise. The chart tracks progression thresholds. It cannot give current points per achievement."],["Milestone","Track","What to do","Catalog IDs"],
      db.legacy.map(([n,k,target,a,b])=>[n,k,track[k]||(target<=60?"Reach level "+target+" as a "+k+". Verify credit on the character screen before continuing.":"Reach "+target+" in "+k+". Confirm your skill after training, then check the account milestone."),a+" / "+b])),
    part("Choose your next spend","Compare the next character you plan to level with the character earning points today. For a new alt, inspect Well Rested and Talented in the Legacy tree. The reported early build spends five in each to bring talents forward by five levels. This shifts access earlier without adding five talent points at level 60. Confirm prerequisites and the active ranks before spending.",
    "When recovery between pulls is the bottleneck, compare Thrill of Adventure on a route with frequent ordinary kills. Measure the time you spend eating or drinking before and after the change. If you already finish every pull near full, a recovery investment may have little effect.",
    "For a short session, buy nothing until you know where the time goes. An extra minute saved on a twelve-minute circuit gives time for a thirteenth circuit every twelve repeats. A benefit that works only while rested should be evaluated over the actual rested portion of the run."),
    part("Stack goals on the same trip","On a character approaching level 25, 45 or 60, check the class milestone before training. Use a quest chain near an undiscovered area to combine a level with exploration. If your party forms, check which dungeon you still need before agreeing to a second run of one you have completed.",
    "For crafting, count materials up to the next threshold, add a margin for recipes that can fail to grant skill, then compare the total with your budget. Craft in small batches near the target. Move surplus materials to the next recipe only once you have seen the skill change.")
  ];
}
export function enrich(s,book,db,{routeByLevel,questTable,races,flightList,services}){
  const chapters=[],basis=[...(book.basis||[])];
  const addRoute=(title,match,limit)=>{
    const ids=routeByLevel(Object.keys(db.quests).filter(k=>match(db.quests[k])),db);
    if(ids.length)chapters.push(questTable(title,limit?ids.slice(0,limit):ids,db));
  };
  const pvp=/pvp|battleground|junxian/.test(s);
  const compare=/tier ?list|pve ranking|class quiz|classes quiz|choosing your main|best class|which class|which healer|healing for beginners|all class guides|(?:^| )classes$/.test(s)&&!/racial|race/.test(s);
  if(compare)chapters.push(...comparisons(s));
  if(pvp){
    chapters.push(...ranks);
    if(!compare)chapters.push(grid("Counterplay by class",["Pick the row for your own class and the row for the opponent stopping you. Decide which tools you need to hold until the next objective."],["Class","Your side","Against them"],Object.entries(response).map(([k,v])=>[k,...v])));
    addRoute("Battleground errands",q=>/Alterac Valley|Warsong Gulch|Arathi Basin/.test(q.zone)||q.rep?.some(r=>/Frostwolf Clan|Stormpike Guard|Warsong Outriders|Silverwing Sentinels|Defilers|League of Arathor/.test(r)));
  }
  if(/legacy|explore azeroth|completionist/.test(s)){
    chapters.push(part("Track a character change","Before logging into a second character, record which class and crafting milestones are already marked. Open the panel again after changing characters. Separate the character’s current skill from the account’s completed milestone. When both characters have the same trade, use the one closest to the next unearned threshold.",
      "If a reward seems missing, confirm the milestone variant and check whether points were already spent on another visit. Log a discrepancy with the client build, character class, skill level and milestone name. Keep account identifiers out of any public report."));
    chapters.push(...milestones(db));
    basis.push("https://www.method.gg/wow-forever/the-best-way-to-spend-your-legacy-points-in-wow-forever-best-legacy-talent-builds");
  }
  if(/library book|shuji|book locations/.test(s)){
    const handoffs=[];
    const stops=Object.values(db.quests).filter(q=>q.end&&!/Library/.test(q.name));
    for(const [book,id,pins] of db.books){
      for(const [zone,x,y] of pins){
        const seen=new Set();
        const choices=[];
        for(const q of stops){
          if(!q.end.includes(" · "+zone+" ("))continue;
          const xy=q.end.match(/\(([\d.]+), ([\d.]+)\)$/);
          if(!xy) continue;
          choices.push({q,distance:Math.hypot(x-Number(xy[1]),y-Number(xy[2]))});
        }
        for(const {q,distance} of choices.sort((a,b)=>a.distance-b.distance)){
          if(distance>24 || seen.size===3)break;
          if(seen.has(q.end))continue;
          seen.add(q.end);
          handoffs.push([zone+" • "+book+" ("+x+", "+y+")",q.end,q.name,
            [q.side==="A"?"Alliance":q.side==="H"?"Horde":"Check faction",q.min?"minimum "+q.min:"",q.restricted?"restricted":"",q.start?"Accept at "+q.start:""].filter(Boolean).join(" • ")]);
        }
      }
    }
    if(handoffs.length)chapters.push(grid("Pair a book with a nearby hand-in",["Search for a book title to see up to three other stops near each of its pins. These are separate quests. Use the contact only if the offer or hand-in already fits your character. The walking route can be much longer than the map distance if a cliff, camp or instance separates two points.",
      "Start with the destination of a completed quest in your log. Compare the coordinates with the book’s location. If the book is on the far side of a town, plan to enter on the side nearest the pickup and leave through the exit toward the next hand-in. For a group, wait for the last collector before turning in an escort."],["Book location","Nearby destination","Optional quest","Conditions"],handoffs));
    const books=new Set(db.books.map(([n])=>n));
    addRoute("Match finds to the library desk",q=>books.has(q.name)||/Friend of the Library/.test(q.name));
  }
  if(/scarlet banner|xuese qizhi/.test(s)){
    chapters.push(part("Keep a recovery route","For a missing strand, compare the grave you visited with the name on your actual pickup. A full bag, a recently looted grave and a missed prerequisite can all look the same on the map. Walk the interaction area and check inventory before taking a long return flight.",
      "Before entering the last wing, split the checklist by player. Have each collector read their items aloud or mark them privately. If someone is missing the Graveyard step, return together before proceeding. After assembling the banner, test it in an open area and check its use restrictions before carrying it to a group event."));
    addRoute("Pair the trip with monastery errands",q=>/Into The Scarlet Monastery|In the Name of the Light|Rituals of Power|Mythology of the Titans|Hearts of Zeal|Compendium of the Fallen|Vorrel’s Revenge|Vorrel's Revenge/.test(q.name));
  }
  if(/night watchman/.test(s)){
    addRoute("Follow the torch and nearby Night Watch cases",q=>/An Unfortunate End|The Night Watch|Raven Hill|Watchful Eye/.test(q.name));
  }
  if(/sleeping bag|shuidai/.test(s)){
    chapters.push(grid("Choose your next crossing",["Plan for travel after your starting heap. The pickups are on different continents and the final climb is in the Eastern Kingdoms. Pick your route by faction and what you have already learned."],["Journey","If you have a connection","If you must walk"],[
      ["Westfall to the Barrens","Use the route to Booty Bay if learned, then take the ship to Ratchet. Check the southern road before leaving town.","Avoid walking through Stranglethorn alone at a low level. Ask for an escort or postpone the crossing until you have a safe way to Booty Bay."],
      ["The Barrens to Westfall","From Ratchet take the Booty Bay ship. Check whether you have access to a friendly flight toward the north.","Hostile settlements on the road can be as dangerous as enemies in the field. Approach the heap away from the town and preserve a return route."],
      ["Back to Kalimdor","Use an available hearthstone or retrace the ship route. Check that both heaps have credited before continuing.","Plan the plank pickup and your Stonetalon climb together. Visit a friendly hub to repair before leaving the road."],
      ["Dam and wall","Choose your nearest safe approach to Loch Modan and keep a later Hillsbrad connection available.","Prepare for a long walk between regions. Leave time for the platform jumps rather than trying them with a group already waiting."]
    ]));
    chapters.push(part("Decide when to make the crossing","The first faction detour costs the most on a character without flight paths. Start the chain when another errand takes you across the sea. Before boarding, check the opposite-continent pickup in the table. A player following a friend from the other faction may be on a different first step.",
      "For Stonetalon, bring supplies for a climb and look at the elevation of the next object before following the map arrow. At the dam and wall, position the camera so you can see the ledge before you jump. Avoid blind drops, especially if your ruleset makes death permanent.",
      "If the next object will not interact, check the previous container again, then look in your bags for an item that starts a quest. Compare the last quest ID completed with the two starting variants. The same quest name can cover two different journeys."),
      part("Budget the break","At a constant 30,000 eligible experience an hour, a full 3% bonus would add 900 per hour. Three minutes spent away from a circuit at that rate cost 1,500. Over two hours the full bonus would be 1,800 before interruptions. This is a planning example. Check which activities actually receive the bonus in your client.",
      "Place the bag away from patrols while your party is already paused for food or repairs. Wait for the last player to see the final stack. After a death or a session change, inspect the actual buff before deciding whether to use the bag again."),flightList(db));
  }
  if(/starting zones/.test(s)||book.title==="Choose your race and starting area"){
    for(const zone of new Set(races.map(x=>x[1])))addRoute(zone+" • try the opening quests",q=>q.zone===zone&&q.min<=4&&q.level>0&&q.level<=6&&!q.classes&&!q.restricted,8);
  }
  if(/watchers reputation/.test(s))addRoute("Winterspring tasks near the approach",q=>q.zone==="Winterspring"&&q.min>=50&&!q.classes,12);
  if(/warchiefs blessing|might of stormwind/.test(s))addRoute("Upper Blackrock Spire errands to collect together",q=>/Blackhand's Command|General Drakkisath|The Matron Protectorate|The Final Tablets/.test(q.name));
  if(book.title==="Choose your race and starting area"||/starting zones/.test(s)){
    basis.push("https://www.method.gg/wow-forever/all-class-and-race-combinations-in-world-of-warcraft-forever");
    chapters.push(grid("Which classes can I start?",["Filter by class for your faction choices. Skyborne share a starting land, but check the allegiance selector before committing to a class. In particular, check High Order for Mage and Windshaper for Shaman. The character creation screen has the final list."],["Race","Allegiance","Classes to check"],[
      ["Dwarf","Alliance","Hunter, Paladin, Priest, Rogue, Shaman, Warrior"],
      ["Gnome","Alliance","Mage, Priest, Rogue, Warlock, Warrior"],
      ["Human","Alliance","Hunter, Mage, Paladin, Priest, Rogue, Warlock, Warrior"],
      ["Night Elf","Alliance","Druid, Hunter, Priest, Rogue, Warrior"],
      ["Orc","Horde","Hunter, Mage, Rogue, Shaman, Warlock, Warrior"],
      ["Tauren","Horde","Druid, Hunter, Shaman, Warrior"],
      ["Troll","Horde","Hunter, Mage, Priest, Rogue, Shaman, Warlock, Warrior"],
      ["Undead","Horde","Mage, Paladin, Priest, Rogue, Warlock, Warrior"],
      ["Skyborne","Check the chosen side","Druid, Hunter, Mage, Rogue, Shaman, Warrior"]
    ]));
  }
  if(/how does hit chance/.test(s)){
    chapters.push(grid("Troubleshoot a failed ability",["Use a fresh combat log segment for each test. Group by ability, then by result. Keep direct attacks separate from damage ticks and ignore an interrupted cast when counting the attempts that reached the target."],["Observed result","Next test","Change to consider"],[
      ["Spell misses a boss","Check the selected school, target level and whether you rely on a party effect that was missing.","Compare a second set with more spell accuracy on the same target."],
      ["Only the off-hand misses repeatedly","Compare its normal swings to your special attacks in the same interval.","Evaluate an off-hand talent separately from a general hit upgrade."],
      ["Aimed at the wrong enemy","Watch your target frame while the group moves around a corner.","Fix the targeting sequence before pricing equipment."],
      ["Ability never appears in the combat log","Check whether the input landed during movement, a cooldown or a change of stance.","Try the action standing still. Verify resources and reach."],
      ["Large swings between short tests","Count the actual number of eligible attacks. Two misses in twenty can happen even when a longer test looks reasonable.","Use longer, equal windows. Repeat with the same party effects."]
    ]));
    addRoute("An accuracy lead in Arathi",q=>q.name==="Ground to Keep");
  }
  if(compare&&!pvp){
    chapters.push(grid("Plan the encounter comparison",["Pick a representative pull before ordering your choices. Include the mechanic most likely to cause a wipe. Keep an alternative for a second type of encounter."],["Encounter","Test on a second attempt","What changes the recommendation"],[
      ["Frequent movement","Save an instant action for the run. Start the next cast from the final safe spot.","A saved proc may do more useful work than a larger cast you cannot finish."],
      ["Two enemies far apart","Assign a primary target and switch once on the same call. Time the first effective action after switching.","Travel, pet pathing and lost effects can erase a gain measured on one target."],
      ["One injured ally away from the group","Use a direct rescue and measure when you regain your usual position.","A build dependent on a cluster may need a second player assigned to distant allies."],
      ["Repeated damage phases","Hold an important cooldown for the second wave and compare survival.","If the first wave becomes lethal, arrange a second person to alternate cooldowns."],
      ["Dangerous trash ability","Rotate stops and count successful interrupts as well as kills.","A short interrupt cooldown may be worth more than additional damage."],
      ["Long fight","Finish an entire attempt and record the point at which resources become scarce.","An opener that wins a short comparison may leave the last phase uncovered."]
    ]));
    if(/dps/.test(s))chapters.push(grid("Which damage pattern suits a switch?",["Choose the row matching your main source of damage, then choose another for the target that gives you trouble. Try both on a practice pull before committing to a new specialization."],["Pattern","Before the switch","Afterwards"],[
      ["Pet and owner","Start the pet moving while your last available ranged attack finishes on the old target.","Check the pet reached its destination before using its cooldown. Recall it if the path crosses a hazard."],
      ["Long effects","Estimate the new enemy’s remaining life against the time to the next tick.","Use a shorter opener when the target will die before the effect repays the cast."],
      ["Melee with a stored resource","Approach the near side of the current target. Save enough for an immediate attack.","Spend on the assigned enemy before committing a movement cooldown that you might need to return."],
      ["Cast-time damage","Check whether the head start is long enough to finish the cast. Plan your next position.","Move on an instant action. Avoid clipping the next cast by continuing to hold the movement key."],
      ["Area damage","Check whether the next enemy can be moved safely into the pack.","Separate the result on the required enemy from the total. Keep controlled enemies outside the effect."],
      ["Short burst windows","Check the remaining time to the next vulnerability before committing a long cooldown.","Compare the number of complete uses across the encounter rather than the first peak."]
    ]));
  }
  if(/legacy|completionist/.test(s)){
    chapters.push(part("Follow the Valthalak milestone","Ask about An Earnest Proposition on the character whose set you are upgrading. The quest directory has multiple versions, including different armor pieces and faction contacts. Filter by class and compare your exact quest item before planning a farming trip. The Valthalak search below collects key checkpoints across the chain. Use your log for the steps in between.",
    "For a group pursuing different pieces, compare the named amulet objectives. Check that each person actually has credit for the previous piece, confirm who can start the encounter and plan one instance at a time. Keep set pieces and summoning items until the active exchange completes."));
    addRoute("Valthalak • class and encounter checkpoints",q=>/An Earnest Proposition|Valthalak|Saving the Best for Last/.test(q.name));
  }
  if(/valley of trials/.test(s)){
    chapters.push(part("Loop past Gornek before entering the cave","Head to Gornek at 42.1, 68.3 in Durotar. For Cutting Teeth, work east toward the Mottled Boars and return along the same track. Spend a moment comparing your new abilities with the next objective before leaving for the scorpids. Reserve two bag slots for a quest item and any incidental loot.",
    "Check Sting of the Scorpid, then head northwest to Hana’zua around 40.6, 62.6. Take Sarkoth if the offer is available and turn south to the named scorpid near 40.5, 66.8. Ordinary tails and the mangled claw advance different objectives. Check the claw before heading back and speak to Hana’zua again after turning it in. Take the return leg to Gornek.",
    "For Burning Blade Medallion, see Zureetha Fargaze near 42.9, 69.2. Move north in short pulls. Yarrog’s pin marks a target, not a safe route through the cave. Clear behind you, allow space for respawns and check the medallion in your bag before returning. Finish your class trainer visit and choose the next village from your current handoffs."));
  }
  if(/coldridge valley/.test(s)){
    chapters.push(part("Turn a training run into a mail delivery","Start at Sten Stoutarm with Dwarven Outfitters. Bring back Tough Wolf Meat from the ragged wolves in the valley. In a party, check both inventories after each pull. Finish this close to Sten so you can turn in, train and pick up the next trip together.",
    "Look for Balir Frosthammer before crossing toward the troggs. A New Threat advances on Rockjaw Troggs. Test the nearest one before fighting your way up a slope. If you are already carrying mail for Talin Keeneye, leave room for the next delivery rather than filling every slot with vendor drops.",
    "Follow the addressee on Coldridge Valley Mail Delivery carefully. The first trip ends at Talin. The next identically named step goes from Talin to Grelin Whitebeard. Check the name on the newly accepted quest before travelling back toward Sten. If a party member missed Talin, wait and regroup there.",
    "At Grelin, take The Troll Cave before entering. Work from the entrance inward and check Frostmane Troll Whelp credit as you go. If The Stolen Journal is offered, read its objective separately. Finish the trip with an empty quest slot for the task that points you out of the valley. Check training and supplies before leaving for Kharanos. At the first major fork, regroup and compare the name of the next contact. A class errand can take one player back to a trainer while the rest follow the road. Agree on a meeting place at the inn before splitting up."));
  }
  if(/how does hit chance/.test(s))chapters.push(part("Price the final percentage point","Suppose two pieces give 1% each, but swapping both would cost a useful set effect. Try the cheaper single swap first. Over 200 otherwise comparable eligible rolls, one percentage point of extra hit corresponds to about two fewer expected misses while you remain below the relevant threshold. Random variation can easily mask that difference.",
    "Check what the alternative piece contributes on every landed action. If a particular spell is critical, ask a teammate to cover a miss as well. A second interrupt assigned to the same dangerous cast can matter much more than a small theoretical improvement across a whole fight."));
  if(/pve tier list dps/.test(s))chapters.push(part("Read a failed damage check","Separate the attempt into time attacking the boss, time assigned to adds and time spent moving. A player doing fewer total attacks may have been responsible for every distant switch. Check the time from each add appearing until its defeat. Record whether the player arrived with enough resources for the first important ability.",
    "For a concrete comparison, imagine a 180-second pull with four switches. Saving two seconds on each crossing gives eight more seconds to attack. Compare that gain against a build that does slightly more damage while stationary but takes longer to reconnect. If the boss stayed alive because an add completed a cast, compare stops and burst on the add first.",
    "Repeat with the same duty and roughly the same kill time. A very short win may fit an extra cooldown into one profile’s best interval. If your normal progression pull runs longer, keep the longer comparison alongside it."));
  if(/sleeping bag|shuidai/.test(s)){
    chapters.push(part("Combine a break with camp errands","The sleeping bag chain and Camping profession introductions have separate objectives. You can finish the bag without pursuing the trade. For a party already setting up camp, use the stop to check available introductions. Search by your own profession before packing supplies for the next trip.",
      "Decide which bonuses you expect from the camp and which come from the bag. Check the buff icons before and after each interaction to see what was applied. If a party member is missing the experience bonus, have them inspect the bag interaction directly rather than assuming sitting near a fire was enough."));
    addRoute("Optional camp lessons for the rest stop",q=>/Camping 101|The Great Outdoors/.test(q.name));
  }
  if(/library book|shuji|book locations/.test(s)){
    chapters.push(part("Sort a collection by travel cost","Begin with a city and its surrounding map. Open the table, type the map name and note which pickups share a building or a path to the next hub. Compare book names with the hand-in table. A pin in a hostile building, a tavern you already pass through and a rare spawn at the far end of a map have very different costs.",
      "Record the book ID as soon as you loot it. When you return to the desk, compare that ID with the name of the offered errand, then check your balance after handing in. If the desk offers a repeatable exchange, try one copy before mailing more from another character. Save duplicate books until you can verify whether the second contributes."),
      grid("Group books by map",["The same item can have more than one sighting. Pick one location at a time. Match these book IDs with the hand-in list before mailing or selling a duplicate."],["Map","Search point","Volume","Item ID"],db.books.flatMap(([n,i,pins])=>pins.map(([zone,x,y])=>[zone,x+", "+y,n,"#"+i])).sort((a,b)=>a[0].localeCompare(b[0]))),
      flightList(db));
  }
  if(/darkmoon/.test(s)){
    addRoute("Fairground exchanges and repeat offers",q=>q.category===-364);
  }
  if(/nightclaw/.test(s)){
    chapters.push(part("Compare both approaches to the first hand-in","Visit Vayn Moongaze near 63.8, 35.9 on Zephras Isle. Mercy Falls on Deaf Ears has two earlier quest IDs in the local records. Look up your current branch before farming. Check the objective for Al’Aketh Cultist’s Ears and work between the Stormchasers and Footsoldiers west of the contact.",
      "Record your standing before turning in and compare the new value after the conversation. Check the follow-up and note whether the offer is repeatable at this standing. A single gain does not establish that the same activity works to Exalted."));
    addRoute("Zephras Isle • plan the connecting errands",q=>q.zone==="Zephras Isle"&&q.min>=8&&q.min<=12&&!q.rep?.includes("Nightclaw Druids"),10);
  }
  if(/inventory|bank alt|bag space/.test(s)){
    chapters.push(part("Work out your real cost per slot","Price the bag after subtracting any recovery from selling the old one. For bound bags, ask whether you can still use the old bag in a bank slot. Count the net improvement across both places if you intend to move materials to the bank. Reserve a free bag before trying to empty the old one.",
      "Put quest objects, consumables and trade goods in separate groups. At each inn, send only materials you already know another character can use. If you need a bigger temporary buffer, look for the mountaintop mail chain below. The bag and clasp are different rewards."),services(db,/Innkeeper/));
    const offers=new Set(Object.values(db.items).filter(x=>x.bag).flatMap(x=>x.reward||[]));
    addRoute("Check bag rewards before shopping",q=>offers.has(q.name));
    addRoute("Earn a larger travel bag",q=>/Mending Communications|Top of the Post/.test(q.name));
  }
  if(!chapters.length)return book;
  const out={...book,sections:book.sections.concat(chapters),basis,talents:compare||book.talents};
  if(compare&&pvp&&/tier|ranking/.test(s)&&!book.gap){
    out.partial=true;
    out.gap="These matchup exercises cover specialization choices. Ranked match data would be needed for a measured tier order.";
  }
  return out;
}
