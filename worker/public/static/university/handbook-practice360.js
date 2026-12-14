// Cross-class play, routes and recurring quest families. Only local, structured game facts enter a table.
export function practiceGuide(g,detail,db,tools){
  const {tier,groupPlan,services,flightList,questTable,routeByLevel,compareRace,section:part,table,clean}=tools;
  const s=clean(g.url.split("/").slice(3).join(" "));
  const qs=Object.entries(db.quests);
  const route=(title,match)=>{
    const ids=qs.filter(([id,q])=>match(q,id)).map(([id])=>id);
    return ids.length?questTable(title,routeByLevel(ids,db),db):null;
  };
  const make=(title,...parts)=>({title,sections:parts.filter(Boolean),basis:["Forever Atlas 1.36.1 • client 1.60.1.70959 and local quest and service records. Route order and exercises are Olympus suggestions."]});
  const limited=(book,gap)=>({...book,partial:true,gap});
  const trainers=()=>services(db,/^(Hunter|Druid|Mage|Paladin|Priest|Rogue|Shaman|Warlock|Warrior) Trainer$/);
  if(/how does hit chance/.test(s))return {...make("Plan hit by attack type",
    part("Separate three kinds of rolls","Choose the encounter and the action you cannot afford to miss. Auto-attacks while dual wielding, special attacks and spells can have very different requirements. Check which table your crucial boss interrupt uses before equipping another accuracy item.",
    "Record temporary effects separately. Write down the value on your character sheet and check the exact wording of any hit talent. If the value already changed when you took the talent, avoid adding it twice. A school-specific bonus applies only to the spells named in its tooltip."),
    table("Build a first estimate",["These are Method’s reported benchmarks. The authors flag residual misses as uncertain. For a higher-level outdoor enemy or dungeon target, check that enemy separately."],["Roll","Same level","Raid boss","Example"],[
      ["Spell","4%","17%","With 6% applicable talent bonus and 4% from gear, a 17% goal leaves 7 percentage points."],
      ["Ordinary attack or special","5%","8%","At 6% against a boss, seek another 2 points for attacks using this table."],
      ["Dual-wield swings","24%","29%","At 8% you may have reliable specials and still miss auto-attacks. Compare the cost of further hit with damage stats."]]),
    table("Hit improvements at maximum talent rank",["Values are from the Olympus Talents Forever archive. Use the active tooltip where it differs. The boss benchmarks assume full weapon skill. Keep a separate calculation for each hand and school. No benchmark rules out immunity, avoidance or a residual miss."],["Class","Tree and talent","Applicable gain","What to compare"],[
      ["Druid","Balance · Nature’s Reach","4% at 2 ranks","The extra range names offensive Balance spells. Check the hit total separately after changing form."],
      ["Hunter","Survival · Surefooted and Survival Tactics","3% general or 10% specifically for Trap and Feign Death from Survival Tactics","A trap bonus cannot close a shot deficit."],
      ["Mage","Frost · Precision","6% for spells","Compare two schools. The bonus applies to both."],
      ["Paladin","Protection · Precision and Holy · Divine Precision","3% general and up to 8% Holy respectively","Method reports 12% Holy. The archived Holy talent has two ranks of four. Check the live rank before allocating gear."],
      ["Priest","Discipline · Holy Precision and Shadow · Shadow Focus","18% Holy or 5% Shadow","A mixed build can still need hit for Shadow after reaching the Holy goal."],
      ["Rogue","Combat · Precision","3%","At this rank a boss special still needs five percentage points of hit from other sources."],
      ["Shaman","Restoration · Tidal Focus","5%","Account for the Mana saving separately from attack accuracy."],
      ["Warlock","Affliction · Suppression","5%","The threat reduction changes how early you can open. Keep that benefit separate."],
      ["Warrior","Fury · Furious Precision","4%, 7% or 10% for the off hand alone","The main hand retains the original deficit."]
    ]),
    part("Find the half point that matters",
      "On Alliance, check Ground to Keep #92867 at level 32 or later. Groundskeeper Lomar is at 27, 57.2 in Arathi Highlands. Inspect the Stromgarde Hood #278567 reward before committing. Method reports 0.5% hit. At 7.5% with full weapon skill that would meet the 8% boss special benchmark if the replaced slot contributes no hit.",
      "For a dual-wielding Warrior at 8% general hit, look at white swings separately. The stated 29% benchmark leaves 21 points on the main hand. With three ranks of Furious Precision the off hand instead needs 11 points. Do not stack another 21 points solely to fix a special attack that already meets its benchmark."),
    part("Check combat results","Use the same target, facing and attack for each run. Record the number of attempts as well as misses. A dodge, parry, full immunity or out-of-range failure needs a different response. Compare sets after swapping a single item. If you gain hit but lose a set bonus, compare the full encounter result before making the change permanent.")),talents:true,basis:["Method • hit thresholds and Stromgarde Hood. Olympus talent archive • talent revision 02e1e101d1a5."]};
  if (/enticing offer/.test(s))return make("An Enticing Offer • a loop from Goldshire",
    part("Meet Remy","Alliance characters can check this chain from level 4. The offer is rated level 7, so a new character may want a partner for the western leg. Follow the chain below through Jason Mathers to Remy “Two Times”. Confirm both blood and petals appear in your objectives before hunting.",
    "Take the short southeastern detour to the Stonetusk Boars first. Kill one, loot and look for progress toward a Vial of Animal Blood. Continue here if it counts. If the pigs are crowded, work toward the Young Forest Bears in the west and approach the flower patch from that side."),
    part("Circle back through the fields","Look for Overgrown Duskweed around 32, 85 in southern Elwynn. Clear patrols before picking so you can finish interacting. The object and the petal have different names. If you are travelling together, confirm each player got credit before heading back.",
    "Return to Remy in Goldshire and accept Baited for Success before leaving. If Jason has nothing for you, check whether that follow-up is in your log. The next hand-in is at Jason, not where you picked the flowers."),
    route("The Elwynn handoffs",(_,i)=>["99128","99129","99130","99131"].includes(i)));
  if(/warchiefs blessing|might of stormwind/.test(s))return make("Time the Rend hand-in for your faction",
    part("Decide if you need the bonus","Might of Stormwind and Warchief’s Blessing help with outdoor leveling and ordinary dungeon pulls. The reported hour gives 300 health, 15% haste and 10 mana per five seconds. Check the aura on arrival. Raid content suppresses this benefit, so keep it out of raid throughput estimates.",
    "If you just want the buff, wait in Stormwind or Orgrimmar when a player is ready to turn in. A low-level character does not need to kill Rend. Finish training and repairs before the hand-in so the timer goes toward actual pulls."),
    part("If you carry the head","Check that the right quest is in your log before starting Upper Blackrock Spire. Alliance players want End of the Dark Horde from Master Mathias Shaw. Horde players follow the chain to Thrall’s For the Horde! Compare current credit before and after the Rend encounter. Check your quest inventory before leaving the instance.",
    "Return to the listed contact. If you are coordinating a group, wait for the last person to reach the city before turning in. Verify one player has the aura, note its expiry and use the nearest flight to your next objective. If the aura disappears at a raid entrance, check it again outside."),
    route("Faction routes",(_,i)=>["4941","4974","84377"].includes(i)));
  if(/quests (ahnqiraj war|epic|invasion|legendary|lunar festival|midsummer|seasonal|special|treasure map)|winter veil/.test(s)){
    const families=[
      ["treasure map","Cuergo’s Gold",null,"Get Cuergo’s Treasure Map and activate the quest before travelling to the southern Tanaris coast. The recorded minimum is 40 and the objective is rated 45. Approach 50.7, 90.8 with space to fight and enough inventory for a key.","Look for the pirate treasure interaction. Deal with the Treasure Hunting Pirates and Swashbucklers, then check for Cuergo’s Key before trying to complete the chest. If another party triggered it first, wait for the spot to reset. The other treasure hunts below begin in different regions.",/Cuergo|Hidden Treasure|Cortello|Rackmore/],
      ["ahnqiraj war","Ahn’Qiraj war supplies",-365,"Find the quartermaster requesting your particular resource. Sort by faction first, then search the table for the material in your bags. The first delivery and repeat delivery can have similar titles. Compare them before you divide inventory into stacks.","Confirm that your realm is accepting supplies. Deliver one batch, inspect the change in your inventory and check the next request. Leave the rest banked if the objective closed. If you have commendations, search the second table for the exchange."],
      ["winter veil","Winter Veil errands",-22,"Start near Greatfather Winter in your faction capital. Check the day’s offers, the mail and your recipe list before buying ingredients. Separate the cooking errand, the missing shipment and any gift collection into different tasks.","Bring the requested cookies and milk when the hand-in is open. For a field trip to recover supplies, collect the lead before you leave town, and check who actually needs the encounter. Go back for the follow-up and check your mailbox on the next visit.",/Winter|Metzen|Stolen Treats|Reindeer|Smokywood|Grinch|Gingerbread/i],
      ["lunar festival","Visit the elders",-366,"Pick a capital with easy connections to the surrounding zones. Follow the introductory errands first and check your Coins of Ancestry. Mark elders already visited on this character before beginning a second continent.","Prioritize elders near your flight path. Save hostile cities and instance stops for a group. Before entering a dungeon, confirm the entrance and whether the elder is inside or outside. Check the currency after each visit and plan your return to Moonglade."],
      ["midsummer","Plan a flame circuit",-369,"Start at the local festival hub and accept the continent errands. Separate friendly fires from trips into enemy territory. Read the PvP warning before approaching an opposing capital. An extra objective is rarely worth interrupting a whole party’s circuit.","After each flame, compare the checklist with your map. Mark what credited on interaction and what requires a return to the hub. Hand in one continent before crossing to the next if the travel time and your hearthstone allow."],
      ["invasion","Trace the Scourge invasion",-368,"Check the current world map and an Argent Dawn contact before leaving town. If an invasion is active, form a group, choose one active site, and agree who is collecting the quest items before spreading out.","Follow progress at one crystal, and keep dropped currency until you know whether the next objective or a vendor needs it. If the site has cleared, check your objectives before chasing another map icon. Exchange only what is left after your hand-ins."],
      ["special","Children’s Week and special assignments",-284,"Check the introductory contact in your faction capital and keep the orphan’s whistle accessible. For a sightseeing task, read whether you need the companion present, summon it at a safe distance and approach the landmark together.","Wait for credit before leaving. If you used transport, check whether the companion needs resummoning. Before returning the whistle, finish any optional stops and compare the reward choices on the character that did the tour."],
      ["seasonal","Holiday route planner",-22,"Check the dates in your client first. Start with a capital contact, then group errands by destination. For Hallow’s End, separate the faction objectives in Hillsbrad from city visits. For Winter Veil, check the cooking errand before buying a stack.","Do the capital hand-ins in one visit. Keep seasonal quest objects separate from crafting materials. On returning from a field objective, revisit the contact even if the next step arrived by mail. Keep the final day free for rewards with an opening window."],
      ["legendary","Atiesh and other long chains",-344,"For Atiesh, confirm your character’s staff variant and the preceding frame and staff stages. Keep all components until the current step requests them. Multiple entries share a name. Compare the offered quest ID and reward with your class before proceeding.","At the appropriate stage, visit Anachronos in Tanaris. Arrange a Stratholme group, find the Consecrated Earth and clear the immediate area before using the staff. Resolve the encounter and check your progress before returning to Anachronos. Thunderaan is a separate path.",/Atiesh/],
      ["epic","Epic quest expeditions",-1,"Start with the chain in your own log. For the nightmare line, inspect the first item and check your current conversation in Moonglade before assembling friends. Save an image of the reward choice and compare it against the gear you use on your hardest pulls.","Check progress on the character that had the original item. For a different project, keep the Windseeker steps separate from the nightmare chain. Group-only stages should wait until you can confirm the event and a viable party on your realm.",/Thunderaan|Thunderfury/]
    ];
    const [key,title,category,a,b,extra]=families.find(([k])=>s.includes(k));
    return limited(make(title,part("Start with the right offer",a,b),
      route("Contacts and objectives",q=>(category!=null&&q.category===category&&key!=="winter veil")||extra?.test(q.name)),
      key==="ahnqiraj war"&&route("Turn in commendations",q=>q.category===-367),
      part("Check your route before committing","Use the name of the destination to short-list your tasks. Check the first pickup and last return separately. If the first contact has no marker, compare faction, prior steps, current phase and your completed quests before you travel further."),
      flightList(db)),"This is a planning reference. A quest in game data can be seasonal, historical or unavailable in the current phase.");
  }
  if(/progress guides my guide/.test(s))return make("Build a roster from raid signups",
    part("How a separate OXM team prepares a week",
      "Progress’s November 25 OXM guide describes a separate Discord-connected planner. These steps are for an organizer evaluating it on a server they manage. Existing Olympus signups stay in the Olympus planner. Never publish two signup posts for one date.",
      "An owner or authorized server manager registers the guild with Discord, reviews the bot access and selects channels for signups, raids and notices. Choose open access or map existing Discord roles to the intended ranks. Check one ordinary account’s view before granting a leader access to a single split. Keep recruiting decisions and administrative powers separate from seating.",
      "Set a weekly date and choose either Generate Week or scheduled publication. Inspect that date before generating again. Compare tentative and bench responses with the absence calendar. A public pickup group and an internal recruitment listing serve different audiences. Keep the roster private while evaluating the setup."),
    part("Check split teams and transfer the results",
      "Draft the groups yourself or review Auto-Split. Count characters controlled by the same player across simultaneous runs. Verify lockouts, roles, dispels and a backup for each boss duty before posting assignments. Finalize the soft reserve sheet before exporting it for Gargul.",
      "For gear, compare the active specialization and phase on each best-in-slot list against a recent WoWSimsExporter snapshot. After the raid reconcile the attendance roster against one loot history import from Gargul, RCLootCouncil or Nota Loot. Check the first award and final count before considering another import. These integrations belong to OXM and require separate setup."),
    part("Open a date in the Olympus planner","Agree on the date, local start and finish time, and instance before collecting names. Specify the raid team and that instance’s lockout. Check the Forever calendar for an existing signup. If there is one, share its link so players reply in the same place.",
    "Distinguish the player, their character and the job they can do. Two replies from one account can describe alternate characters. Put one on the proposed roster and keep the second as a substitution option."),
    table("Make an assignment sheet",["Build from encounter needs outward. For each row write a named primary and backup, then ask each to check their own assignment."],["Need","Question","Fallback"],[
      ["Tanks","Who takes the first target, and where does the next one go?","Reserve a geared off-tank who can cover a disconnect."],
      ["Healing","Which player watches each tank while the raid is moving?","Move one assignment before pulling if a healer changes group."],
      ["Utility","Who covers the first stop, dispel or decurse?","Write the next name in the sequence and a call for missed turns."],
      ["Standby","Who is present and can enter this save?","Confirm availability and lockout before offering a seat."]]),
    part("Close the loop","Compare accepted seats and standby with the original replies before closing signups. Ask a returning player to confirm their own imported RSVP. Keep a slot under review if identity or eligibility is uncertain. Confirm late changes in the existing thread. After the raid, reconcile actual attendance with the plan before assigning points."));
  if(/lore rp guide/.test(s))return make("Roleplay a first meeting in Azeroth",
    part("Start with a small premise","Choose an occupation, a place you know and one thing your character needs. A courier asking for a route is easy to answer. An entire family history in a tavern greeting leaves the other player little to do. Choose a name that fits the realm’s visible naming rules. Ask the other players how they mark out-of-character messages.",
    "Use local speech in a public setting and emotes for actions other players can observe. Leave the result of an attempted exchange to the other player. For example, offer a sealed letter and wait for a response before describing what happens next."),
    part("Keep languages and locations in view","Check the language menu before addressing a mixed party. If a reply looks garbled, agree on a mutually known language or switch to simple gestures. On RP-PvP realms, hostile characters can interrupt a meeting. Agree on an escape route and a friendly fallback inn before crossing a border.",
    "End the scene with a clear choice such as a meeting time or a delivery. Ask before recording dialogue or turning another player’s character into part of your backstory. Use the starting lands below for your first destination and give a recognizable landmark instead of only map coordinates."),compareRace,flightList(db));
  if(/dual specialization/.test(s))return make("Switch jobs without rebuilding your bars",
    part("Unlock at your class trainer","At level 40, plan for 50 gold and visit a trainer for your class. Check the quoted price and the unlock button in your client before paying. A talent reset is a separate purchase. Write down your current talents and bindings first and set aside money for training, travel and repairs.",
    "Decide which jobs need separate builds. For a solo healer, for example, reserve one for frequent short damage pulls and the other for a long mana-limited boss. For a tank, a damage setup can speed up questing, but check that you still own and can equip everything needed to tank."),
    part("Test a full round trip","Move to a safe place outside combat. Switch to the second setup and read the active specialization label. Allocate the first defining talent before spending the rest. Check spell ranks, stance or form bars, pet actions and equipment. Bind your emergency spell to the same physical key in both setups.",
    "Practise a routine pull, recover, switch back and verify your original talents and bars. Compare your equipped gear and resources again. Before joining a party, say which role is active. If the switch fails, inspect combat status, cast restrictions and the trainer unlock before paying for another service."),trainers(),tier);
  if(/class quests|class trainers/.test(s))return make("Find your trainer and follow your class chain",
    part("Start at a friendly hub","Filter the service directory for your class, then the city. A pet or profession trainer may share the building. Speak to the class trainer and compare the spells you can learn now with those that require another level or an earlier rank. Prioritize a missing role tool before an incremental damage upgrade.",
    "Look through the class quests below for your class and faction. Read across a row for the level and first contact, then search for the prerequisite name. A raid or dungeon target is a reason to collect the lead in town before your group travels. Some class tasks change with the client build, including the rewards."),
    trainers(),route("Class errand directory",q=>!!q.classes),
    part("Return ready to use the reward","Check your spellbook before selling an old item or assuming the reward is missing. Put any new utility on your bars and use it on a safe target. A form change, pet ability or weapon swap can change the available actions. Return to your trainer after a level if the new rank was locked."),tier);
  const heal=/healer|healing/.test(s),tank=/tank/.test(s),duo=/duo|group leveling/.test(s),damage=/dps/.test(s);
  if(/tier ?list|pve ranking|class quiz|classes quiz|choose|choosing your main|best class|which class|which healer|healing for beginners|all class guides|(?:^| )classes$/.test(s)){
    const healing=table("Choose how you recover from damage",["On a calm pull, watch how far health falls during the cast of your efficient heal. Start earlier on harder pulls. When a second person drops, ask who will take the next hit before spending your quickest heal. Call for a stop before the next pull if you need to drink."],["Try","Best practice pull","Problem to solve"],[
      ["Priest","Shield when the cast would finish too late. Follow with a measured direct heal.","Compare shield cost with the time it bought. Save the fast response for the next spike."],
      ["Druid","Place a heal over time before a run across the room. Refresh once useful healing ends.","Watch overhealing on short pulls and keep mana for a direct heal on arrival."],
      ["Paladin","Use a short direct heal to stabilize, then commit a bigger cast in the gap.","Test line of sight near a corner and agree which blessings the group expects."],
      ["Shaman","Set up near the group and compare targeted healing with Chain Heal on clustered damage.","When the party spreads, check who actually received a jump before spending again."]]);
    const tanking=table("Compare opening control",["Run a single-target test and a three-enemy test separately. Mark the first kill, turn the pack away from the group and check who is attacking your healer after the first heal. Plan an escape and a defensive cooldown before trying a larger pack."],["Candidate","First pull","Failure drill"],[
      ["Warrior","Build enough rage for the opening threat sequence. Save a response to an enemy leaving the pack.","Practise gaining control from an empty rage bar before anyone deals area damage."],
      ["Druid","Enter bear form early. Tag the first target, then turn attention to the next enemy.","Reacquire a loose enemy without turning frontal damage into the group."],
      ["Paladin","Arrange a stationary pull where enemies remain in your area effect.","Repeat on a moving pull and include drinking time in the comparison."]]);
    const pairs=table("Test complementary jobs",["Pick a partner with the same play window and reachable starting area. Trade the lead after the first loop. A strong partnership should survive a bad pull even when one player has just spent their longest cooldown."],["Pair","First job","Second job"],[
      ["Warrior and Priest","Set the pace with short pulls and keep attention off the healer.","Stay at range, cover the next hit, contribute damage only after the group is stable."],
      ["Mage and Mage","Control the approach and call the first slow.","Hold a second control for enemies that arrive late. Stagger resource breaks."],
      ["Hunter and Druid","Use a predictable pet target to gather one enemy at a time.","Finish the current target, cover the pet, then practise a retreat if a patrol arrives."],
      ["Warlock and Paladin","Commit long effects to enemies that will live long enough.","Keep the target in reach, watch your partner’s health and reserve an escape for a second pull."]]);
    const dps=part("Break damage down by job","Use a durable single enemy to check whether your main effect stays active while you move. Try a pack with one dangerous caster next. Compare damage on that caster, the time of the first interrupt and whether you finished with resources for the next group.",
      "For a short-lived target favor actions that pay off immediately. On a long boss, compare the number of complete cooldown uses, including movement. A player who can finish a cast before moving may gain more from a positioning change than a new talent.",
      "For melee, test how quickly you can reconnect after leaving a hazard. For ranged, practise taking one step between casts. For a pet build, repeat after a target switch and watch the travel time. Include utility and failed mechanics beside total damage.");
    const main=heal?"Pick a healer by recovery pattern":tank?"Pick a tank by pull type":duo?"Build a leveling pair":damage?"Compare damage roles across encounters":"Choose a class you will still want at 60";
    const guide=make(main,...classDecisions(s,g,table,part,compareRace),heal?healing:tank?tanking:duo?pairs:damage?dps:part("Make your shortlist","Start with the action you want to do most often. For frequent target control at range, start with Mage or Hunter. For managing a second unit and maintaining effects, try Warlock. If you enjoy planning an opening around position and energy, try Rogue. For changing jobs between pulls, compare Druid and the support options your faction offers.",
      "If you want to set the pace, test the tanks below. If you would rather watch the party, try two healing approaches. For solo leveling, repeat a quest circuit with nobody healing you. Time travel and recovery as well as combat."),tier,
      !heal&&healing,!tank&&tanking,!damage&&dps,!duo&&pairs,
      part("Score your own shortlist","Run three comparable pulls per choice. Award one point each for staying alive, finishing your assigned job, reaching the next pull on time and recovering from one mistake. Treat missing a mandatory group job as a reason to practise before comparing totals.",
      "Write down the build, specialization, level and content alongside your results. A low-level test with no area spell cannot predict a raid encounter. Repeat when your defining ability unlocks or your regular party changes."));
    guide.basis.push("https://www.method.gg/wow-forever/all-class-and-race-combinations-in-world-of-warcraft-forever");
    return /tier|ranking/.test(s)?limited(guide,"Olympus recommends by task and group needs. A current performance ranking across players requires comparable live logs."):guide;
  }
  if(/level|sanshi|experience|hardcore|graysfordays guides my guide|zones maps locations/.test(s)){
    const hardcore=/hardcore|graysfordays/.test(s),sixty=/level 60/.test(s),mid=/level 30|sanshi/.test(s),horde=/horde/.test(s),alliance=/alliance/.test(s);
    const stretch=hardcore?["Desolace"]:sixty?["Winterspring","Western Plaguelands","Eastern Plaguelands"]:mid?["Stranglethorn Vale","Desolace","Hillsbrad Foothills"]:horde?["The Barrens","Silverpine Forest","Stonetalon Mountains"]:alliance?["Westfall","Darkshore","Redridge Mountains"]:["Westfall","The Barrens","Desolace","Tanaris","Un'Goro Crater","Eastern Plaguelands"];
    const header=hardcore?"Survival and retreat in Desolace":mid?"Level 30 • rebuild your route":sixty?"Your first week at 60":horde?"Horde • a connected leveling route":alliance?"Alliance • a connected leveling route":heal?"Level while learning to tank or heal":"Level efficiently from your first hub to 60";
    const phases=table("Checkpoints on the road to 60",["Aim to finish clusters, even if a single outlier remains. Work the next area only after the first few enemies are safe and your opening quests are available. Use the directory below to find a compatible objective."],["Level band","Try","Return with"],[
      ["1–10","Stay near the start and pick up the inexpensive core ranks. Try a second enemy only with an exit.","A repeatable opener, one emergency key and enough room for a circuit of drops."],
      ["10–20","Combine a class errand with your first long trip. Check your route to the next trainer and learn the flight on arrival.","A hearthstone near the active hub and a second region if the first is crowded."],
      ["20–30","Stack the outdoor steps of a dungeon chain. Form a group while finishing the nearby errands.","A shared destination, accessible entrance and a plan to turn in without another crossing."],
      ["30–40","Ride the road between midlevel hubs. Unlock contacts before committing to a cave. Start reserving funds for level 40 options.","A second equipment set only if your group role needs it. Train the spells you actually use."],
      ["40–50","Try the desert circuit out of Gadgetzan or cross to Feralas. Use short objectives to check enemy strength.","A return flight, cleared bags and enough consumables for a dungeon."],
      ["50–60","Compare dungeon prerequisites with outdoor quests in the Plaguelands. Pick chains leading toward your first goal at 60.","Any keys and prerequisite items still in your bags, plus the next contact for unfinished chains."]]);
    const choices=sixty?table("Twenty-five jobs for a new level 60",["Work across one row at a time. Check off the five actions when you return to town. Start with the row that will remove your biggest obstacle in your next group."],["Session","Before setting out","In the field","Back in town"],[
      ["Character","Train your core ranks. Audit your talent choices.","Test your opener on a durable target. Bind an emergency action on your active bars.","Repair your role set."],
      ["Travel","Pick your first dungeon. Collect the lead quest.","Find the actual portal. Learn the nearest flight.","Move your hearthstone to shorten the return."],
      ["Equipment","Compare your two weakest slots. Inspect the available quest rewards.","Practise the boss job for your chosen drop. Save a useful alternate piece.","Recheck your stats before enchanting."],
      ["Economy","Choose one repeatable supply run. Price the materials.","Time one lap. Record what actually sold.","Reserve a repair and consumable budget."],
      ["Raid readiness","Confirm your lockout. Check the signup date.","Test your communication setup. Practise one assigned utility action.","Confirm your own response with the organizer."]]):null;
    return make(header,hardcore&&part("Do a dry run of the escape","Enter Desolace from Stonetalon with an open route back. Set your flight and hearth at a friendly outpost. Before attacking a centaur, check your standing with both Gelkis and Magram. Look for patrols as well as stationary packs. Walk your exit on foot before pulling anything.",
      "Fight from the cleared side. If a runner turns toward a camp, let it go unless you can safely stop it. Skip submerged treasure, caves and long escorts if your escape depends on an unavailable cooldown. A map pin does not certify a safe pull. Leave the area if you lose a stable connection."),
      choices,mid&&part("Take stock before choosing the next ten levels","Compare your active talents with the next row and read every newly available rank at the trainer. Put one new ability in reach and try it on familiar enemies before changing regions. If you plan to heal or tank a dungeon, confirm you have a functioning equipment set and a resource recovery plan.",
      "Start with Hillsbrad or the northern approach into Stranglethorn if your faction offers several errands. If your friends are already in Desolace, learn the travel point first. For dungeon plans, check your group’s level and prerequisite quests for Scarlet Monastery before crossing the continent."),
      heal&&part("Alternate solo work and group practice","Queue up nearby errands before looking for a party. Solo, spend enough resources to finish one pull and start another safely. In a group, begin with a single pack. The tank should mark the opening target and move enemies away from the healer. The healer should call for a stop before the tank starts moving again.",
      "After the first boss, ask what forced emergency casts or broke control. Adjust the next pull before changing talents. Compare the run including formation, travel and hand-ins with the same time spent outdoors."),
      ...groupPlan,!sixty&&!hardcore&&phases,
      part("Measure one circuit","Start your timer at the inn. Run a set of nearby objectives, turn them in, sell and return to the same spot. Divide experience gained by the full time away. For example, 9,000 experience in 18 minutes is 500 per minute. Compare with another route on the same character and note any rested bonus.",
      "When a quest needs a rare drop or a named enemy, set a limit before starting. Once your other errands are done, check whether waiting would cost more than a different objective. A quest that unlocks your next chain may be worth a second visit even when a one-off reward would be too slow."),
      ...stretch.map(zone=>route(zone+" • quest options",q=>q.zone===zone&&(!horde||q.side!=="A")&&(!alliance||q.side!=="H")&&(!mid||q.min<=40))),
      mid&&trainers(), flightList(db));
  }
  return null;
}

// Role selection and an observed ranking are different questions. A quiz can
// be answered from game traits. A competitive ranking needs current logs.
function classDecisions(s,g,table,part,compareRace){
  const rows=[
    ["Druid","Tank, heal, ranged or melee","Night Elf, Tauren, Skyborne","Move between Bear, Cat and casting. Plan which role needs the second gear set first."],
    ["Hunter","Ranged or Survival melee","Human, Dwarf, Night Elf, Orc, Tauren, Troll, Skyborne","Direct a pet through terrain. Compare a Survival approach in melee with Marksmanship at range."],
    ["Mage","Ranged","Human, Gnome, Orc, Undead, Troll, High Order Skyborne","Control a group or line up a cast window. A broken slow or an enemy getting close changes the plan."],
    ["Paladin","Tank, heal or melee","Human, Dwarf, Undead","Choose a blessing and a defensive response for an ally. Budget enough mana for the next pack."],
    ["Priest","Heal or ranged","Human, Dwarf, Night Elf, Gnome, Undead, Troll","Choose Discipline to buy time with shields, Holy for direct recovery or Shadow for attacks over time."],
    ["Rogue","Melee","Human, Dwarf, Night Elf, Gnome, Orc, Undead, Troll, Skyborne","Position for the opener, then save energy to interrupt. A forced switch can waste your setup."],
    ["Shaman","Heal, ranged or melee","Dwarf, Orc, Tauren, Troll, Windshaper Skyborne","Place totems where allies can keep using them. Compare Elemental casts with close-range Enhancement."],
    ["Warlock","Ranged","Human, Gnome, Orc, Undead, Troll","Select a demon for the route. Decide whether a target will live long enough for a full set of effects."],
    ["Warrior","Tank or melee","All nine races","Hold a group in place or commit to physical damage. Consider how a new weapon changes the pace."]
  ];
  const quiz=table("Which job would you enjoy for the next fifty pulls?",[
    "Start in the first column. If the description fits, use the second column to choose between the alternatives. Then search this guide for the suggested specialization and read its opening sequence. On a new character, decide whether the early tools sound enjoyable before judging a level 60 build."
  ],["I want to…","The deciding question","First choice","Other option"],[
    ["Lead the pull","Do you like building Rage while moving the pack?","Protection Warrior for stance and target management.","Protection Paladin for a pack that stays in Consecration."],
    ["Cover more than one role","Would you keep a second armor set and change form?","Feral Druid for Bear and Cat. Switch equipment to match the job.","Paladin for shield tanking and a separate Holy setup."],
    ["Heal a moving party","Will allies scatter before damage lands?","Restoration Druid for pre-positioned healing over time.","Restoration Shaman for nearby targets and Chain Heal."],
    ["Protect one player","Do you want to act before the hit?","Discipline Priest for a shield ahead of a dangerous cast.","Holy Paladin for repeated direct heals."],
    ["Solve a dangerous pull","Do you want control before enemies reach the group?","Frost Mage for slows and roots.","Subtlety Rogue for a deliberate opening from stealth."],
    ["Keep attacking at range","Would you manage a second unit?","Beast Mastery Hunter if pet movement sounds enjoyable.","Shadow Priest for maintaining effects without directing a pet."],
    ["Set up sustained damage","Do you want to keep several timers running?","Affliction Warlock for curses, Banes and channel windows.","Destruction Warlock if you prefer planning direct casts."],
    ["Fight in melee","Should your next action depend on pacing or party positioning?","Combat Rogue for energy and control.","Enhancement Shaman for close-range support."]
  ]);
  const options=table("Roles, races and a reason to reconsider",[
    "These are class choices for Forever. High Order and Windshaper have different allegiance choices. A class with several roles still needs the right build, equipment and practice for each. Method’s class and race table and the Olympus talent courses inform these combinations."
  ],["Class","Roles","Eligible races","Trade-off"],rows);
  const heal=part("A first healing run",
    "Before the first pull put the party frames where you can see both health and removable effects. Bind a short heal, your efficient heal, a defensive spell and the appropriate dispel. Target the tank from the frames and verify range before they round a corner. Check which party member can remove a curse or interrupt a caster before assigning yourself both jobs.",
    "Start the efficient cast when it will land just after the next hit. Cancel early if the target recovers. When two allies drop, heal the one facing a lethal swing first. If your Paladin can finish a Flash of Light before the swing, preserve the longer Holy Light for a larger deficit. If your Priest cannot finish a cast, a shield may buy the next cast. Count each overheal and interrupted cast against your remaining Mana.",
    "At a doorway, move before your tank disappears from view. Keep enough distance to avoid a frontal attack. Drink as soon as combat ends and ask the tank to wait if the next pull would exhaust your reserve. After the run, check the first death for a missed dispel, broken line of sight or empty mana bar before replacing gear.");
  const race=/racial/.test(s);
  const bands=table("Choose a first route and a fallback",[
    "These are conditional recommendations for a player choosing by task. The first choice assumes the stated constraint. Switch to the fallback if the test in the last column fails. The relative order can change with talents, equipment and level."
  ],["Situation","Try first","Fallback","When to switch"],[
    ["Solo quests with hard single enemies","Beast Mastery Hunter","Affliction Warlock","Pet pathing costs a pull or you need sustained damage across several durable targets."],
    ["Moving through guarded quest areas","Feral Druid","Subtlety Rogue","You need a controlled opener more often than a heal after combat."],
    ["Crowded kills with fast target changes","Marksmanship Hunter","Frost Mage","You cannot maintain distance and need a second way to stop a pursuer."],
    ["Tank taking repeated spikes","Holy Paladin","Discipline Priest","You need damage prevention before a cast can land."],
    ["Raid crossing a danger zone","Restoration Druid","Holy Priest","The damage lands together just after the crossing and several players need immediate recovery."],
    ["Tightly clustered party damage","Restoration Shaman","Restoration Druid","Players must split before Chain Heal can reach them."],
    ["Stationary pack on a narrow bridge","Protection Paladin","Protection Warrior","The pack keeps leaving the placed effect or you need to reposition often."],
    ["Main tank with a later damage assignment","Feral Druid","Protection Warrior","The encounter needs sustained defensive control and never releases the second tank."],
    ["Sustained boss time with forced movement","Affliction Warlock","Marksmanship Hunter","The fight repeatedly replaces the boss with short-lived adds."],
    ["Interrupt a nearby priority caster","Combat Rogue","Elemental Shaman","Enemy positioning makes the approach longer than the cast you need to stop."],
    ["Group leveling around repeated pulls","Warrior with Priest","Hunter with Druid","Downtime or scattered quest targets cost more time than combat."],
    ["Fast group kills across open ground","Two Frost Mages rotating control","Hunter with Druid","Control breaks early or both players repeatedly have to drink at once."]
  ]);
  const level=/level|speedrun|duo/.test(s)||g.id==="8be26d4f145c";
  const result=[options,quiz];
  if(race)result.unshift(compareRace);
  if(/heal/.test(s))result.unshift(heal);
  if(/tier|ranking/.test(s))result.unshift(bands);
  if(level)result.unshift(part("Compare time to level on the same circuit",
    "Set a start and finish at the same inn. Include trainer detours, deaths, restocking and waiting on a partner. Record the actual XP change over two equal windows. If a solo route earns 7,200 XP in 24 minutes plus six minutes of travel, that is 14,400 XP per hour. A partner who shortens the route to 20 minutes needs to preserve more than 4,800 XP per player to beat that rate.",
    "For a speed run that permits deaths, count each recovery as time on the clock. On a single-life ruleset, reject a route with a lethal failure even if its successful attempt wins the comparison. For a duo, alternate first contact so you can tell who needs recovery and who can keep moving."));
  if(g.id==="6926a926f0ab")result.unshift(part("Choose for fewer simultaneous decisions",
    "Try Marksmanship when you prefer one enemy at range, a regular shot sequence and limited group duties. Try Frost when escaping danger matters more than a simple rotation. If directing a pet is itself the hard part, compare a Mage before spending time on pet training. For melee, test Combat Rogue on open ground with one target. A build with few buttons can still be demanding if it needs precise facing or an uninterrupted approach."));
  if(g.id==="a57a837b7091")result.unshift(part("Choose a Rogue racial by the mistake you need to survive",
    "If a root repeatedly costs you contact, compare Gnome Escape Artist. If bleeds or poison keep ending a retreat, test Dwarf Stoneform. If stealth approaches dominate, compare Human Perception with the ability to survive a stun. On Horde, an Undead control break helps against fear, while an Orc can reserve a damage window for a dangerous enemy. Confirm which race is available for your faction before committing to a route."));
  return result;
}
