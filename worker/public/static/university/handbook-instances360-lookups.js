import {historical,archivedChains,wingGear,rewards,raidGear} from "./handbook-instances360-equipment.js";
const qLabel = ["Poor","Common","Uncommon","Rare","Epic","Legendary"];
const histNames = {309:"Zul'Gurub",409:"Molten Core",469:"Blackwing Lair",509:"Ruins of Ahn'Qiraj",531:"Temple of Ahn'Qiraj",533:"Naxxramas",229:"Blackrock Spire",429:"Dire Maul",329:"Stratholme"};
const keyFor = g => g.title.replace(/’/g, "'").replace(" · ", ": ").replace(" side", "");
const note = (title,...steps)=>({title,steps});
const table = (title,steps,columns,rows)=>({title,steps,columns,rows});

function referenceQuests(db,ids,title) {
  const sides={A:"Alliance",H:"Horde",AH:"Either"};
  const rows=ids.filter(id=>db?.quests[id]).map(id=>{
    const q=db.quests[id];
    const path=[q.prior?.length?"Previous "+q.prior.join(", "):"",q.next?"Next "+q.next:""].filter(Boolean).join(" · ");
    return [q.name+" #"+id,[sides[q.side]||"Check faction",q.min?"Level "+q.min+"+":"",q.restricted?"Restricted":"",q.group?"Group":""].filter(Boolean).join(" · "),
      q.start||"—",q.objectives?.join(" · ")||"—",q.end||"—",path||"—"];
  });
  if (!rows.length) return [];
  return [table(title,["Match quest numbers first. Where there are several earlier links, check each against your quest log. They may be alternative branches. A dash means this snapshot has no lead for that field. Coordinates are examples and can include more than one source for an objective."],["Quest","Requirement","Start","Objectives","Return","Related IDs"],rows)];
}
function gearFor(wing) {
  const key=keyFor(wing);
  const list=wingGear[key]||[];
  const rows=list.map(([name,lvl,item,id,slot,q])=>[item+" #"+id,slot,qLabel[q]||"—",name,lvl||"—"]);
  const bonus=(rewards[key]||[]).map(([name,id,item,i,choice])=>[item+" #"+i,name+" #"+id,choice]);
  const sections=[];
  if(rows.length) sections.push(table(wing.title+" · find an equipment source",[
    "Search a slot, armor type, item number or encounter. A level in the last column belongs to the encounter. Check the tooltip separately for the level to equip the item. A craft pattern may appear under more than one source.",
    "Look for an alternative before the run. If two players want the same slot, compare their alternatives with the next planned stops. These are recorded associations, including possible shared drops. Confirm current availability and the group’s loot procedure."
  ],["Journal gear","Slot or type","Quality","Encounter","Enemy level"],rows));
  if(bonus.length) sections.push(table(wing.title+" · compare quest alternatives",[
    "Before spending currency on an upgrade, check whether the run also finishes a quest that can fill the same slot. Filter on one quest number to compare its candidates. Choice means the records flag alternatives. Listed means a reward appears in the data, with exact conditions to check on the hand-in screen."
  ],["Reward","Quest","Offer"],bonus));
  return sections;
}

function addArchive(sections,id,db) {
  const title=histNames[id]||"Map "+id;
  const list=historical[id];
  if(!list)return;
  sections.push(table("Historical reference · "+title,[
    "Use this separate archive to identify a familiar Classic item. The old map and NPC associations can survive after a redesign. An entry here does not establish a drop or an active encounter in Forever. Use the current journal for a farming trip.",
    "Search for the item number to compare namesakes. A second search for a creature name reveals other historical associations. A large group of sources often indicates a shared table. The number beside each source identifies the NPC. No rate or kill count can be inferred.",
    "For equippable items compare the recorded item level with the minimum level to wear the piece. A dash indicates an absent value. A high item level on a recipe or token says little about the level required to use its result."
  ],["Archived item","Slot or type","Quality","Wear level","Item level","Historical sources"],list.map(([item,i,slot,req,lvl,q,from])=>[item+" #"+i,slot,qLabel[q]||"—",req||"—",lvl||"—",from.join(" · ")])));
  sections.push(...referenceQuests(db,archivedChains[title]||[],"Historical reference · "+title+" quests"));
}

function raidCompare(sections,raid,focus) {
  const targets=raid.entries.concat(raid.name==="Onyxia’s Lair"?[]:[raid.name.replace(/^The /,"")]);
  const rows=[];
  for(const encounter of targets)for(const [item,id,slot,q] of raidGear[encounter]||[]) {
    rows.push([item+" #"+id,slot,qLabel[q]||"—",encounter,focus===encounter?"This encounter":raid.entries.includes(encounter)?"Named encounter":"Raid only"]);
  }
  if(!rows.length)return;
  rows.sort((a,b)=>Number(b[3]===focus)-Number(a[3]===focus)||a[1].localeCompare(b[1]));
  sections.push(table("Compare slots across "+raid.name,[
    "Start with the equipment type you use. Enter a slot such as wrist, then add an armor type to narrow the results. Two items with similar names can belong to different slots. Use the number beside each item to verify the current tooltip.",
    "A named encounter is a journal association. A raid-only entry has no confirmed encounter in this source. The table includes alternatives from other bosses, so check the source before planning a return trip. It cannot guarantee a drop, unlock or personal assignment."
  ],["Raid gear","Slot","Quality","Source","Scope"],rows));
}

export function supplementInstances(book,g,db,context) {
  if(!book)return null;
  const {wings,raids,chain,first,focus,nearby}=context;
  const sections=[...book.sections];
  const key=g.url.split(/[?#]/,1)[0].replace(/\/+$/,"").split("/").at(-1);
  const map=g.url.match(/\/dungeon\/(\d+)-/)?.[1];
  const archive=map||(wings.length===1?({"Blackrock Depths":"230","Sunken Temple":"109","Maraudon":"349","Scholomance":"289","Zul'Farrak":"209"})[keyFor(wings[0])]:null)||(key==="glacial-cloak"?"533":key==="bang-a-gong"?"469":null);
  const help=key==="first-dungeon"?first:wings;
  for(const d of help)sections.push(...gearFor(d));
  for(const d of wings) sections.push(...detours(d,context.starts(d),db));
  if (archive) addArchive(sections,archive,db);
  if(wings.length && !archive) {
    for(const d of wings) {
      const ids=context.starts(d);
      if(db)sections.push(...referenceQuests(db,ids,d.title+" · prerequisite and faction index"));
    }
  }
  if(key==="first-dungeon") {
    sections.push(note("Five players, one first pull",
      "Ask the tank to mark a single target and point out the nearest patrol. The healer names a place to stand with a clear view of the tank. Damage dealers choose an interrupt order and confirm how they will bring a loose enemy back. If somebody brought a pet, check how to call it back before walking down a narrow passage.",
      "Start with the closest isolated group and wait for everyone to reach the meeting point before pulling. Move behind a corner if an enemy caster refuses to follow the tank. Give the healer a chance to drink. If an enemy runs toward the next pack, stop its movement or finish it before pursuing.",
      "Review the first difficult pull even if nobody died. Was the healer in range at the end? Did two people interrupt the same spell? Did anyone cross an uncleared room to reach a target? Make one adjustment and repeat the same formation before increasing the pace."));
    for(const d of first) {
      const ids=context.starts(d);
      if(db)sections.push(...referenceQuests(db,ids,d.title+" · first visit quest checklist"));
    }
  }
  if(wings.some(d=>d.title==="Alcaz Prison"))sections.push(note("Alcaz Prison · plan your return trip by faction",
    "Alliance. Before crossing the sea, check whether you still need State Secrets from Renzik in Stormwind or The Dragon’s Journal from Lan’dalock in Dalaran. The first uses Document Box as its objective. The second asks you to bring back Zarla’s Journal. Keep these as separate checklist entries even if you intend to finish both in one run.",
    "In Dustwallow, stop near 63.5, 42.3 to check Sully McCleary for A Bit of Wet Work. Mark the same place as a possible return for Somber News. If you reach the prison first, ask the group which upper floor rooms can wait before sending a player all the way back to the mainland.",
    "Horde. Check Nazgrel for your version of State Secrets before leaving Orgrimmar. On the approach, look for Sergeant Ulka near 70.3, 18.9. A Little Payback returns to Ulka. Blood Red Bandanas starts at the same contact but ends with Eitrigg in the capital. Compare your inventory against the required bandana count while the group can still reach chaplains and truthfinders.",
    "In the prison, mark a place to pause before the stairs. Have everyone count the objects they personally need on this floor. If someone still needs a box, send the party together rather than having a lone player run through cells the group skipped. Someone who completed the other faction’s story on an alternate character may be remembering a different contact.",
    "Once Blazeroar is down, have the player with The Dragon’s Journal check both the item and objective credit. If a new objective points upstairs, keep the group together on the way back. Check whether the target is still available before promising that every step can be completed in this instance.",
    "Before using any return ability, compare the active objective with the actual destination. A Horde player heading to Orgrimmar can combine visits to Nazgrel, Eitrigg and Thrall if all relevant quests are ready. An Alliance player may need both Stormwind and Dalaran. If your log lists More Valuable Than Gold, the recorded destination is Connery’s Trunk in Westfall, near 43.4, 67.9. Leave space and time for that separate stop.",
    "If a replacement arrives halfway through, ask one player to meet them at the entrance while the others wait together. Explain which floor is clear, whether The Questioner is still alive and whether the party has already completed the journal step. A player joining after Blazeroar cannot safely assume the item is still available to them. Check the actual loot and objective status before deciding to stay.",
    "Use separate checks for item credit and return credit. A player carrying the Document Box still has a trip back to a capital. A player who has turned in a bandana quest may still have unfinished business with Sergeant Ulka on the island. Read the final instruction on each active quest rather than using a single party marker for every destination.",
    "For your next run, record the last completed hand-in and whether The Questioner was alive when the party returned. If a follow-up is missing, you can distinguish a prerequisite that was never turned in from a boss that was cleared too soon."));
  if(book.title.endsWith("Drakefire Amulet"))sections.push(note("Stop before turning in the blood",
    "Check the character who actually needs access. A party member finishing the attunement on an alternate character must keep that character’s quest progress separate. Open the active quest, compare the required item with your inventory and confirm the return NPC before leaving the instance.",
    "If you are joining a replacement group, ask whether it has already defeated the General and whether anyone else needs blood. A group finishing an earlier encounter may be leaving before your objective. Check the intended end point with the leader before travelling. After turning in, locate the Drakefire Amulet in your own bags. Check the inventory again if you moved raid supplies through the bank. Ask each replacement to do this check before travelling to Dustwallow Marsh. Someone who has completed the chain but left the item in storage can still delay the pull."));
  if(chain)sections.push(...referenceQuests(db,chain,"Set upgrades · class variants and prerequisites"));
  if(nearby&&db) {
    const ids=Object.keys(db.quests).filter(i=>nearby.includes(db.quests[i].zone)).filter(i=>db.quests[i].start||db.quests[i].objectives?.length);
    sections.push(...referenceQuests(db,ids,"Side trips near "+nearby.join(" and ")));
  }
  for(const raid of raids)raidCompare(sections,raid,focus);
  if(raids.length===1 && !focus) {
    const raid=raids[0];
    sections.push(note("Prepare the next attempt in "+raid.name,
      "Record the first moment a player could no longer do their assigned job. A death at the end of the attempt can begin with a missed handoff much earlier. Look back to the last movement, control effect or change of target before that moment.",
      "Before another pull, name one change the group will try and one signal that will show whether it worked. Examples include reaching a marker with time to spare, catching a second interrupt while the first player moves, or keeping the tank in line of sight during a turn.",
      "Keep the rest of the setup stable long enough to compare. After a successful pull, note the exact calls the group used. Give a substitute the first two decisions they must make before explaining exceptions."));
  }
  if(db)approachDetails(sections,wings,db);
  if(raids.length===1&&(!focus||focus==="Onyxia"))connectedRoute(sections,raids[0],db,context.connected);
  const basis=[...book.basis];
  if(wings.some(d=>approach[keyFor(d)]))basis.push("DungeonJournal 3.0.8 · DungeonEntrances and DungeonRoutes · map positions and faction approaches");
  if(sections.length>book.sections.length)basis.push("Forever Atlas 1.36.1 · AtlasInstanceData and AtlasNomadIndex · journal and historical records distinguished by table");
  return {...book,sections,basis};
}

function approachDetails(sections,wings,db) {
  const regions={
    "City of Dalaran":["Alterac Mountains",28,33],
    "The Drowned City":["Stranglethorn Vale",35,40],
    "Krol'dok Stronghold":["Riverglades",40,45],
    "Alcaz Prison":["Dustwallow Marsh",46,53],
    "Blackmaw Hold":["Azshara",55,60],
    "Shaper's Terrace":["Un'Goro Crater",52,60]
  };
  for(const d of wings){
    const cfg=regions[keyFor(d)];
    if(!cfg)continue;
    const [area,low,high]=cfg;
    const quests=Object.keys(db.quests).filter(i=>{
      const q=db.quests[i];
      return q.zone===area&&q.start&&q.level>=low&&q.level<=high;
    }).sort((a,b)=>db.quests[a].start.localeCompare(db.quests[b].start));
    const rows=referenceQuests(db,quests,"While assembling · "+area);
    if(rows.length)rows[0].steps.unshift("Plan an end point for the detour. Count the time to return as part of the trip. Compare the listed return contact with your next destination before moving toward an objective. An immediate hand-in near your meeting point is often better than a more valuable reward across the region. These are optional quests around the dungeon’s region in the recorded quest level range "+low+"–"+high+". Treat them as alternatives while a group assembles. Some start outside the zone. Search the start column for your current hub and avoid travelling past the agreed meeting time. They are separate from the dungeon objectives above.");
    if(rows.length)rows[0].steps.push("Split the list into tasks for this trip and tasks for later. A useful short detour ends near the route you were already taking and leaves room for any dungeon drops. If the objective sends you through a different region, mark its destination for your return journey. Check each party member’s credit before leaving the last hub. When a contact has a follow-up, compare the new minimum level, faction and destination before committing the group. If the group is at the entrance already, save outside quests for another trip.");
    sections.push(...rows);
  }
}
function connectedRoute(sections,raid,db,connected) {
  const onyxia=raid.name==="Onyxia’s Lair";
  const barrow=raid.name==="The Barrow Deeps";
  if(onyxia||barrow){
    const d=connected[onyxia?"spire":"hold"];
    sections.push(note(onyxia?"Drakefire Amulet · help the last raider qualify":"The Blackmaw Hold connection",
      onyxia?"Check the stage of anyone missing access before organizing another dungeon. The following Upper Blackrock Spire route helps characters who have already reached the blood objective. A player still doing the earlier faction quests needs a different group. Compare active objectives before committing the whole raid to wait.":
        "Use this dungeon route if the group agrees to approach through Blackmaw Hold. Confirm who actually needs the dungeon and who can meet directly at one of the outside raid entrances. The group must reach the connection beyond Varrox. These are separate encounters from the raid bosses above.",
      d.summary,...d.sections.flatMap(s=>s.steps)));
    if(onyxia){
      sections.push(note("Plan each handoff before a forty-player pull",
        "At the entrance, check the amulet on each character who will enter. Put an assistant at the meeting point and ask late arrivals to contact that person. A character unable to enter may need to retrieve the item from the bank or finish an earlier quest. Keep the raid leader free to check the save.",
        "Before the first attack, identify the main tank, the player ready to take over, the first healer on each side and the players covering each egg lane. Ask everyone else to point out where they will stand if Onyxia turns. A player who cannot answer can follow one assigned marker.",
        "During flight, give separate people responsibility for spotting the breath line and calling new whelps. Those events can compete for attention. If a player is isolated, call a safe meeting point first. Running a train of whelps across the center can make regrouping harder.",
        "On landing, wait for a tank to confirm control before committing damage. If the boss turns, clear the direction of the head and keep away from the tail. Healers should check both the tank and the players finishing the last whelps before assuming the ground positions are restored.",
        "For a failed pull, write down the first unexpected movement. If whelps appeared early, check where the group crossed the edge. If too many people took breath damage, compare the lane call with their actual position. If a healer died on landing, check when the tank established control and who was still managing the adds."));
      const drops=wingGear["Upper Blackrock Spire"].filter(([name])=>/drakkisath|rend|beast/i.test(name));
      if(drops.length)sections.push(table("The Upper Spire run · targets on the same trip",["These are dungeon drops for companions helping with the final blood quest. They do not replace the amulet. Check the boss name before deciding whether a shorter arena run is sufficient."],["Dungeon reward","Slot","Encounter"],drops.map(([name,,item,id,slot])=>[item+" #"+id,slot,name])));
    }else sections.push(...gearFor(d));
  }
  if(!db)return;
  const areas=onyxia?["Dustwallow Marsh","Burning Steppes"]:barrow?["Azshara","Winterspring","Mount Hyjal"]:["Mount Hyjal","Winterspring","Felwood"];
  const flight=areas.flatMap(area=>(db.flights[area]||[]).map(([point,side,x,y])=>[point,area,side,x+", "+y]));
  if(flight.length)sections.push(table("Regroup outside the instance",["Compare flight stops with the character’s learned routes. Each coordinate describes a travel point. Use the instance directions above for the final approach."],["Flight stop","Area","Faction","Map"],flight));
  if(!onyxia) {
    const ids=Object.keys(db.quests).filter(i=>{
      const q=db.quests[i];
      return q.zone==="Mount Hyjal"&&q.start&&(/Summit|Staff of the Mountain|Watchers|Ritual|Barrow|Jereman|Noruu|Ve.han|Pact/.test([q.name,q.start,q.end].join(" "))||/Mount Hyjal \(7[01]\./.test(q.start));
    });
    sections.push(...referenceQuests(db,ids,"Check your Mount Hyjal progress before the raid"));
    sections.push(note("Rehearse an interruption before moving",
      "Ask one player to describe the next transition from memory. Compare that answer with what the leader expects. If two people give different directions, agree on a fixed landmark everyone can see. Practice the movement with pets recalled and make sure the slowest player can reach the destination without crossing another group. Have the lead caller go silent for one practice transition. The backup should know which marker to move toward, which player has the next responsibility and what cue ends the move. A useful handoff is short enough to fit between two casts. Try it while the group is still gathered outside.",
      "Choose a player near the edge of each group to report missed coverage. If that player leaves healing range during movement, change the receiving position before moving everyone farther apart. Check line of sight in both directions. A tank can see the enemy and still be hidden from a healer behind a rock.",
      "On a wipe, ask the first person who lost control of their character which decision was no longer possible. If a dispeller was trapped, add a backup on the opposite side. If the tank was forced to turn, adjust where the next path opens. If an add reached the healer, trace which pickup overlapped another mechanic.",
      "For a returning group, distinguish a route problem from an encounter problem. A player missing before the first pull needs directions or a save check. A player reaching the room and dying on the first transition needs a visible marker and a practiced movement. Use the regroup time to fix the relevant problem."
    ));
    if(barrow) {
      const errands=Object.keys(db.quests).filter(i=>db.quests[i].zone==="Winterspring"&&db.quests[i].start&&db.quests[i].level>=58);
      const stops=referenceQuests(db,errands,"Winterspring entrance · errands while waiting");
      if(stops.length)stops[0].steps.unshift("For a start near Lake Kel’Theril, check your Winterspring tasks before travelling. These are outdoor alternatives for early arrivals, independent of the prison unlock. Return to the meeting point before the ready check.");
      sections.push(...stops);
    }
  }
}
const approach={
  "Blackrock Depths":["Searing Gorge","34.8, 84.0","Meet at the mountain, then compare which group needs the prison, the key and the emperor. A shared outdoor marker also serves the Spire routes. Say the dungeon name in chat before anyone follows another party."],
  "City of Dalaran":["Alterac Mountains","8.5, 59.3","Regroup at the sewers with a confirmed key holder. Alliance players already inside Dalaran can approach from the city. Compare which side of the locked door each player reached before sending anyone back."],
  "Dire Maul: East":["Feralas","59.0, 45.0","The complex shares an outdoor marker. Choose East for Pusillin and the Crescent Key. Keep the party together until the chase begins."],
  "Dire Maul: West":["Feralas","59.0, 45.0","The courtyard is shared with the other wings. Confirm a key holder before committing to West. If a player has only visited East, wait for them at the shared approach."],
  "Excavation Site: Wetlands":["Wetlands","47.7, 56.2","Check the southern approach near Thelgen Rock and choose a clear retreat line out of the crocodile area. Avoid pulling the next group while someone is still looking for the cave."],
  "Hall of Thanes":["Ironforge","43.5, 52.0","Use the throne room to regroup before the passage into Old Ironforge. The map pin shows the horizontal position. Confirm that newcomers have reached the correct floor."],
  "Lower Blackrock Spire":["Searing Gorge","34.8, 84.0","The marker leads toward the shared mountain. Assign a guide for the descent toward the Lower Spire objectives. Keep the seal collector and the party together at each fork."],
  "Ragefire Chasm":["Orgrimmar","52.6, 49.0","Meet inside the city before the cavern. Give a late arrival someone to follow through the last approach. Keep the opening area clear until everyone has entered."],
  "Shadowfang Keep":["Silverpine Forest","44.8, 67.8","Agree who can lead a returning player back through the keep. Take a moment to point out the level above Rethilgore before the first descent."],
  "Stratholme: Undead":["Eastern Plaguelands","41.6, 17.1","This is the side approach. If someone is at the living entrance around 27.7, 10.4, decide which gate to use before the timed run starts. Check the key first."],
  "Ruins of Lordaeron":["Tirisfal Glades","63.4, 67.4","Meet in the ruins above the Undercity. An arrival below the city can stand close to the same map position while still on a different floor. Agree on the stairs as the final landmark."],
  "Wailing Caverns":["The Barrens","46.0, 36.4","Regroup at the cave approach. The outside cave and the instance are separate parts of the journey. Place a marker on a party member who knows the entrance and keep pets close."]
};
function detours(d,ids,db) {
  const key=keyFor(d), plan=approach[key];
  if(!plan)return [];
  const [place,xy,directions]=plan;
  const out=[note(d.title+" · approach and regroup",
    place+" · "+xy+". "+directions,
    "Use zone coordinates on the named map. A meeting point can lead to several doors or levels. If a friend reports a matching position but cannot see you, compare the last landmark and whether each of you crossed the instance boundary. Confirm the instance name before accepting a summon.")];
  if(!db)return out;
  const linked = new Set(ids);
  for(let pass=0;pass<4;pass++){
    const before=linked.size;
    for(const id of [...linked]){
      const q=db.quests[id];
      for(const other of [...(q?.prior||[]),q?.next]) {
        if(!other||!db.quests[other])continue;
        linked.add(Number(other));
      }
    }
    if(linked.size===before)break;
  }
  const extras=[...linked].filter(x=>!ids.includes(x));
  const table=referenceQuests(db,extras,d.title+" · before and after the dungeon");
  if(table.length)table[0].steps.unshift("Follow a missing pickup back through its earlier quest numbers, or find the next step after a turn-in. This index follows up to four links away from dungeon entries. It includes forks, optional class paths and related outdoor errands. A connected quest is not automatically required for entry.");
  out.push(...table);
  if(key==="Ruins of Lordaeron") {
    out.push(note("Alliance crossing · check every connection",
      "This route passes near an opposing capital. Check the current ruleset and the risk to low-level characters before travelling. A party that wants a shorter, safer first trip can choose a dungeon nearer home. If you do go, agree where to stop if someone misses the ship.",
      "Start at Stormwind Harbor near 22.8, 56.0. Check the destination for Auberdine at the southern dock. At Auberdine, change to the boat serving Menethil. The journal route continues on the same vessel to Southshore. Confirm the next stop before disembarking at Menethil.",
      "Pause at Southshore and count the party. Use the road toward Hillsbrad Fields and continue toward Dalaran. Turn around the city toward Lordamere Lake. If a player has reached the sewer entrance, they have followed the route for a different dungeon.",
      "Cross north toward Tirisfal Glades through the lake area. Check the map when changing zones. Regroup on the shore, then approach the ruins together. Identify the stairs inside the entrance before running farther into hostile territory. Avoid using the capital itself as a waiting room."),
      note("Decide which extra rooms to clear",
      "For a shorter run, decide on the status of the fireplace and statue corridor before sending a scout ahead. If the party wants Viktor the Vile, name the player who may interact with the Grim Campfire and require a ready call first. Position the healer where incoming enemies can be seen early.",
      "Reserve an interrupt for Drain Life when facing The Abandoned. If the first interrupter is slowed or forced away, hand the next cast to the backup by name. At Rath’mael, clear the guards and let all interrupt cooldowns recover. If melee need to leave the target, have a ranged player report the next cast.",
      "On the return trip, report whether the optional encounters were completed and which quest remains open for each player. If the group split during the crossing, confirm everyone has a return plan before the last person with a reliable route leaves."));
  }
  if(key==="Dire Maul: East")out.push(note("Choose between the key run and the full wing",
    "A group here for the key needs to follow Pusillin through his stops. Avoid treating his first movement as a signal to rush past nearby enemies. Wait for the last player before advancing the conversation. After the fight, check the inventory of the person who will open the next wing.",
    "For a longer run, mark the place where the healer can see the sacrifice table at Zevrim. Have one player identify Old Ironbark and wait to speak until everyone has finished looting. At the final wall, keep an area attack available for the imps. If the tank is still gathering them, delay the largest hits until the pack is together."));
  if(key==="Hall of Thanes")out.push(note("Crossing from Horde territory",
    "The journal’s longer Horde route starts with the Undercity zeppelin outside Orgrimmar. Travel south through Silverpine toward Hillsbrad and Tarren Mill. Take the eastern road into Arathi Highlands and follow the route to Thandol Span. Crossing into Wetlands puts a low-level Horde visitor in dangerous territory.",
    "Check the rest of the crossing with the party before leaving Tarren Mill. Travelling to Ironforge is a separate challenge from completing the dungeon. Set an explicit turn-back point if guards or opposing players block the way. A nearby Horde dungeon can be a better use of a short evening."));
  if(key==="Shadowfang Keep")out.push(note("Two books, two destinations",
    "For a group planning Dalaran next, ask who needs the Black Tome before the final staircase. A player on The Book of Ur has a separate objective. Put each title on the checklist with the character who needs it. If someone reports that they already picked up a book, ask them to read the exact title from their bag.",
    "Before engaging Arugal, have the healer and ranged players test which side of the corner lets them keep the tank in sight. A corner that blocks a hostile cast can also prevent a friendly heal. Set a return point within reach of the healer where the tank can regain control after a teleport.",
    "When Arugal changes position, give the tank time to move first. Recheck the direction of incoming casts before stepping out to deal damage. If an ally is separated after the move, call them back toward the chosen corner. Crossing the whole platform to heal one person can leave the rest of the party without support.",
    "After the fight, leave the party together long enough to inspect the table on the platform. If the next stop is Ambermill, check that the player carrying the Black Tome can reach the inn and interact with the leyline focus. Record that result before assembling a group for the Dalaran summon."));
  if(key==="Blackrock Depths")out.push(note("Choose the endpoint before the Ring of Law",
    "A group with three goals can need three different routes. Have the key seekers read the step for Ironfel, the Alliance attunement group name the last conversation with Windsor and the vault group count their coffer keys. Someone who still needs to find Franclorn should say so before the party heads deeper.",
    "Set a checkpoint after the shared objectives. If the group still needs the statue, confirm each player has the required item. Before starting an escort, clear the relevant route and wait for anyone returning from a side room. For an emperor attempt, ask how much time remains and whether the party can reach the Lyceum with enough supplies. A route that ends safely after the key can be resumed on another outing with a clearer objective."));
  if(key==="Hall of Thanes")out.push(note("Keep a second count at the bridge",
    "A player collecting Dwarven Heirlooms should compare their own total with the requested eight before the group leaves the halls. Progress on An Ancient Grudge does not establish that all the heirlooms are in the bag. If part of the party is missing credit, use the cleared route to return as a group.",
    "At the last perimeter, choose an empty space for players recovering from fear. If a golem is still alive, call its position before anyone runs across the room. Let the healer know whether Rend is still active and whether a player outside normal range is returning."));
  if(key==="Dire Maul: East")out.push(note("If the sacrifice goes wrong",
    "Before the pull, rehearse the healer’s route from the starting position to a point with a clear view of the sacrifice table. Give the other players a landmark beyond which they should avoid dragging the boss. If the healer is selected, a player with an emergency heal can cover the gap. Regroup after the effect ends and check whether the remaining enemies force anyone behind a wall."));
  if(key==="Ragefire Chasm"||key==="Wailing Caverns")out.push(note("Before the final pull",
    key==="Ragefire Chasm"?"After Jergosh, stop before taking the ramp. Confirm Bazzalan is still a target the party wants. Ask which player can split the escorts and who will watch for poison. A player drinking behind a corner needs time to reach the tank before combat starts.":
      "Read back the four leader names before starting the Disciple escort. If a player cannot account for one, check that branch before returning to the entrance. Once the escort starts, keep someone close enough to notice new enemies approaching the Disciple while the tank clears the forward path.",
    "Compare the healer’s remaining mana with what the previous pull cost. A player who needed several emergency heals may make the next pull harder than it appears. Use the pause to refresh temporary effects, check pet behavior and tell a returning player where to rejoin the group.",
    "At the last safe stop, have each player identify their remaining objective and the next person they need to see. Share the return route before anyone uses a hearthstone. If a player is missing an item, check the last defeated enemies before resetting the instance."));
  return out;
}
