// Preserve source distinctions. Repeated quest titles may be faction or class
// variants, and displayed levels can differ from the minimum in Questie.
const note = (title,...steps)=>({title,steps});
const table = (title,steps,columns,rows)=>({title,steps,columns,rows});
const labels = entries=>entries.map(([id,label])=>label+" #"+id).join(" · ")||"—";

const branches = {
  "saving-the-best-for-last": note("Choose your Anthion handoff",
    "Search the reward column for the set you actually wear. The Alliance directory contains two variants missing from the local quest index. Both are called Anthion’s Parting Words. The quest number and reward preview distinguish them. Treat parallel rows as alternatives.",
    "For #84185 check the three Deathmist slots. Expect Sandals #226908, Leggings #226910 and Mantle #226912 in the preview. Confirm that you brought the original boots, legs and shoulders together before travelling back to the handoff.",
    "For #97449 inspect the three role packages. Relief’s bundle is #227375, Eruption’s is #227376 and Impact’s is #227377. Open the choice preview for your intended role and make sure all three slots match. A reward table containing three alternatives does not promise three packages."),
  "the-lich-ras-frostwhisper": note("Check for two versions of the same bag",
    "Eva Sarkhoff starts the chain near 70.2, 73.7 in Western Plaguelands. Once Doctor Theolen Krastinov is down, check the remains of Eva and Lucien separately. Turn in before attempting to secure the bag from Jandice Barov.",
    "The directory also lists #5383 under the same bag title as #5515. The local chain connects #5382 directly through #5515 to #5384. After returning the bag to Eva, check whether she already offers Kirtonos the Herald. If she does, continue there. Do not reset the instance to farm an extra bag based on a duplicate title.",
    "Keep access to the spirit contacts after the Kirtonos handoff. Check for Spectral Essence #13544 before leaving. Keep the keepsake until the Ras Frostwhisper encounter and confirm its objective has updated before the killing blow."),
  "gnome-improvement": note("Resolve the ring by faction",
    "Bring the Grime-Encrusted Ring to the cleaning machine in Gnomeregan. Confirm the cleaned item offers the next quest before leaving the dungeon. The Alliance route continues to Talvash del Kissel near 36.4, 3.6 in Ironforge. Bring a Silver Bar and Moss Agate for #2948 and look for Talvash’s Gold Ring #9538 at the hand-in.",
    "ForeverDB shows #80131 as an unnamed Classic record, including under Horde. It supplies no location or reward there. If the Horde version sends you to Nogg, follow Nogg’s Ring Redo instead. An Alliance completion of #2948 does not require pursuing this placeholder."),
  "final-passage": note("Separate the real handoffs from the placeholder",
    "The Horde directory lists #1156 between two Test of Lore entries. Its only descriptive field is level 58, well beyond the surrounding tasks. Do not assume you must wait until 58. Compare the NPC after #6627 with the start of #1159, then look for the group step #1160 before going to Scarlet Monastery.",
    "Check the target book first. When #1160 is complete, return to finish the conversation and check for #6628 and Final Passage #1394. The final row links the Windstorm Hammer and Dancing Flame, while the directory overview mentions only experience and reputation. Use the turn-in preview to resolve the discrepancy on your character.")
};

export function chainTables(key,chain) {
  const sections=branches[key]?[branches[key]]:[];
  for(const [faction,entries] of Object.entries(chain)){
    const old=entries.filter(r=>r[3]==="C").length;
    const current=entries.filter(r=>r[3]==="F").length;
    const steps=[
      "The directory lists "+current+" Forever client entries and "+old+" Classic entries here. Follow your accepted quest’s next step. Some branches share a name and appear side by side. Completing every row in sequence would send some classes to the wrong turn-in.",
      "A group label indicates an objective flagged for company. The level is the quest’s displayed level. For pickup minimums use the contact list. Experience figures are reference values. A dash means this entry has no listed value. Reward previews may contain a choice."
    ];
    if(old)steps.push("Keep the archive and current quest log separate. An archived entry between two client entries breaks a proposed continuous route. Before gathering materials, confirm that you can obtain the first archived step in your own game. Stop there if it is unavailable.");
    sections.push(table(faction+" · route and reward checks",steps,
      ["Quest","Directory","Level","XP","Reward references"],
      entries.map(([id,name,lvl,era,group,xp,rewards])=>[
        name.startsWith("Quest #")?name:name+" #"+id,
        era==="C"?"Classic archive":era==="F"?"Forever client":"Check edition",
        (lvl||"—")+(group?" · group":""),xp||"—",labels(rewards)
      ])));
  }
  return sections;
}

export function prisonAccess(){
  return [
    note("Count the prison objectives separately",
      "Blizzard’s raid overview lists eight bosses. In the Conqueror of the Deeps checklist, count Ravus and Darlissa as one encounter. Compare the other two prison objectives, Del’lynar Songwood and Sonya Darkhallow, with your current Legacy panel. Treat the Umbrinoth spell entry as contingency planning only. An ability record cannot establish an extra required kill.",
      "Before heading to the inner door, designate the character carrying the assembled gem and confirm they are on the same saved raid. The five component shards are reported to bind on pickup. Compare the collector’s own inventory with the checklist. Finding all five across the raid does not ensure one player can combine them."),
    table("Audit the five shards before leaving",["Search the collector’s bags for the full name. If the item is already present, check the unique restriction before assigning another copy."],
      ["Opening encounter","Bag search"],[
        ["Chillhowl","Corrupted Chillhowl Shard"],["Amethrax","Corrupted Amethrax Shard"],
        ["Elder Tangleclaw","Corrupted Tangleclaw Shard"],["Khalith the Dreadspinner","Corrupted Dreadspinner Shard"],["Well of Sorrow","Corrupted Sorrowful Shard"]
      ]),
    note("Budget the repair before travelling",
      "At level 60 combine the components on one character. Use the Corrupted Gemstone to look for Secret of the Barrow Deeps. At Thera Duskwhisper complete the first handoff, then reopen the conversation. The materials belong to the follow-up of the same name. Check the objective list before buying anything.",
      "Read your Watchers reputation separately from Guardians of Hyjal. The reported Honored threshold requires 9,000 points from Neutral. At 2,400 into Friendly, for example, the remaining gap is 3,600 points. Do not budget any Watchers gain from the initial gemstone handoff.",
      "Allow up to 200 gold before discounts for Intricate Filigree from Nelanna Keeneye. Keep the two Arcanite Bars and one Greater Eternal Essence together. Confirm the reward and use prompt at the door. Record whether the resulting key is reusable before promising future access.")
  ];
}

export function realShop(offers){
  return [
    table("Plan the purchase by cost",[
      "The local collection lists 35 item IDs. Filter by cost or item name. Compare the actual class requirement and replacement on the character carrying the currency. Prices below are in Reals. Currency #226404 has a separate cap from gold.",
      "In particular, the local table associates Totem of Thunder #228176 with the last relic slot. The written guide instead names a Maelstrom totem. Check the vendor’s item link and effect before committing 50."
    ],["Purchase","Price","Type"],offers.map(([id,name,cost])=>[
      name+" #"+id,cost,cost===125?"Trinket":cost===100?"Belt":cost===50?"Relic":id<272410?"Ring":"Cloak"
    ]).sort((a,b)=>a[1]-b[1]||a[0].localeCompare(b[0]))),
    note("Avoid losing the next award",
      "At the 165 cap a trinket and relic together cost ten more than you can hold. Spend 125 first if you value the trinket more. That leaves 40 and a ten-point shortfall, within the estimated output of a full Lower Blackrock Spire circuit if your bosses still pay.",
      "For two different rings and a belt from a zero balance, the total is 250. A 150-point stop buys both rings and resets the remaining target to 100. If the belt fixes an urgent deficiency, spend the first 100 on that slot. Keep track of the next daily reset to avoid counting the same boss twice.")
  ];
}

const historicalRoutes={
  309:["Zul’Gurub · track the priests before Hakkar",
    "For the historical route, list Jeklik, Venoxis, Mar’li, Thekal and Arlokk separately. Each living priest can complicate the final encounter. At Thekal mark the three enemies and call their health in turn. Stop attacking a low target if the others still have too much health to finish together.",
    "At Hakkar identify a Son of Hakkar before each drain cycle. In the Classic encounter the group uses its poison to turn the drain against the boss. Agree on the timing before anyone cleanses that effect. Keep this plan separate from any redesigned version."],
  409:["Molten Core · preserve a route to the runes",
    "Use the historical boss list as a checklist. Mark the rune positions and agree who carries the appropriate water before committing to a Majordomo route. The directory’s final entry called The Molten Core should not be counted as an extra scheduled kill.",
    "For Garr, separate controlled Firesworn from enemies the raid will finish. At Baron Geddon choose a clear exit for Living Bomb. At Ragnaros leave room behind each group for knockbacks and agree on control targets before Sons of Flame appear."],
  469:["Blackwing Lair · rehearse the role changes",
    "Separate egg control from defending the orb at Razorgore. Plan who takes over if the controller must move. For Vaelastrasz decide where a player with Burning Adrenaline will finish away from the raid. Discuss the next tank before the active one must leave.",
    "At Firemaw mark a place to break sight while stacks expire. At Chromaggus separate the breath warning from the call for debuff removal. Check historical cloak protection and class calls before relying on a path through Nefarian."],
  509:["Ruins of Ahn’Qiraj · choose the twenty-player entrance",
    "The Temple and Ruins pins nearly overlap. For the historical Ruins route look for Kurinnaxx first. Assign a second tank for healing reduction and keep an exit open when a sand trap forms. Reserve time to recover between the waves leading to Rajaxx.",
    "At Buru, lead the pursuit close to an egg and wait for the caller to confirm the position before breaking it. During Ossirian, send a scout to the next crystal while the group still has cover from the current activation."],
  531:["Temple of Ahn’Qiraj · choose the forty-player entrance",
    "Confirm the group sees Skeram rather than Kurinnaxx. Plan interrupts at each split position. Decide the last target of the Silithid Royalty fight before starting, since historical rewards can depend on kill order. For Viscidus separate frequent frost hits from the later shatter attempt.",
    "At Twin Emperors assign a physical and a magic threat lead to each side. Reacquire after a teleport before resuming damage. For C’Thun spread before entering the room, choose a direction to avoid the sweep and agree on an interior call before damaging the final flesh target."],
  533:["Naxxramas · distinguish the original raid from map 2921",
    "For the Classic raid track each wing’s end separately. Choose a ranged web rescue at Maexxna, rehearse movement across Heigan’s floor, rotate control of the understudies at Razuvious, and confirm which side each charge takes before the next polarity shift at Thaddius.",
    "Before Sapphiron, assign several teams to identify cover as soon as the ice blocks form. Keep the block locations visible until the breath ends. For Kel’Thuzad separate players before the frost blast and reserve an interrupt team for the single-target casts."]
};

export function mapSections(f,id,db,archive){
  const sections=[];
  const details=["Map #"+id, f.size?f.size+" listed player slots":"",f.floors?f.floors+" mapped floors":"",f.entrance?"Indexed entrance at "+f.entrance:"",...f.travel.map((name,i)=>name?(i?"Horde":"Alliance")+" flight connection at "+name:"")].filter(Boolean);
  sections.push(note("Identify this map before travelling",
    details.join(" · ")+".",
    archive?"This is an archive lookup. A player count describes a map template. Single-player templates in particular can represent a scene or a development copy. Check for an active quest or live instance listing before travelling to the area.":"Compare the entrance and instance name with the location in your own quest log. A nearby flight destination may still require a ground route.",
    f.bosses.length?"The index lists "+f.bosses.length+" encounter records. An entry may be an entire council, a variant, or even a container. Use the names for lookup. Follow your instance for the actual sequence.":"The directory supplies no named encounter records for this map. An empty list cannot establish that a visit will be safe or that the location is open."));
  if(archive&&historicalRoutes[id])sections.push(note(...historicalRoutes[id]));
  if(f.bosses.length)sections.push(table("Look up a spell or drop by encounter",[
    "These are directory associations, including historical spells and loot. Search an ID to distinguish namesakes. An item can occur under more than one encounter. A dash indicates no association in this listing. The order is the catalog’s and does not require a particular pull order.",
    "Search a name together with Item or Spell to restrict the records. Some enemies share a large number of uncommon items. Seeing one of those entries under an encounter cannot establish a reliable farming rate."
  ],["Record","Type","Reference"],f.bosses.flatMap(([name,spells,items])=>{
    if(!spells.length&&!items.length)return [[name,"Encounter","—"]];
    return [...spells.map(([i,n])=>[name,"Spell",n+" #"+i]),...items.map(([i,n])=>[name,"Item",n+" #"+i])];
  })));
  if(f.quest.length)sections.push(table("Quest references on this map",[
    "Check the start and destination together. Some quest chains lead through the instance but begin far outside it. Dashes indicate no matching contact in this local Forever snapshot. Check the edition before gathering supplies."
  ],["Quest","Start","Objectives","Return"],f.quest.map(([i,n])=>{
    const q=db?.quests?.[i];
    return [n+" #"+i,q?.start||"—",q?.objectives?.join(" · ")||"—",q?.end||"—"];
  })));
  return sections;
}
