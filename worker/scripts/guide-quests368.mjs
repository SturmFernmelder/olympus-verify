import assert from "node:assert/strict";

// The live client distinguishes text stubs, explicitly unused records and
// failed lookups. A map or prerequisite reference alone cannot supply a title.
const references=[
  [1156,"<NYI> <TXT> speak to alchemist pestlezugg",
    "Alchemist Pestlezugg (not implemented)","Scarlet Monastery",
    "The client marks this as unfinished quest text. Skip this stop when planning Test of Lore.",
    "For the library step, check your log for The Beginnings of the Undead Threat."],
  [2868,"<TXT> The Shriveled Heart",
    "The Shriveled Heart (text record)","Sunken Temple",
    "The map lists this text entry without a confirmed quest giver or turn-in. Check your quest log before routing the group."],
  [2955,null,
    "Unconfirmed Sparklematic prerequisite","Gnomeregan",
    "More Sparklematic Action (#4604) lists this as one possible prerequisite. The client files contain no separate quest record for it.",
    "Check the Sparklematic 5200 for the two named alternatives, both called The Sparklematic 5200! (#4605) (#4606)"],
  [2971,"<UNUSED>",
    "Unused Gnomeregan entry","Gnomeregan",
    "The client marks this entry as unused and supplies no quest name. Skip it when counting pickups for the dungeon."],
  [4299,"<NYI> <TXT>The Tomb of the Seven",
    "The Tomb of the Seven (not implemented)","Blackrock Depths",
    "The client marks this quest text as unfinished. You can plan the encounter without looking for this pickup."],
  [6201,"<UNUSED> The Legacy of the Ashbringer",
    "The Legacy of the Ashbringer (unused)","Stratholme",
    "The client marks this entry as unused. Leave it off your Stratholme quest and reward checklist."],
  [80131,null,
    "Unconfirmed Gnomeregan ring reference","Gnomeregan",
    "Both ring routes list this reference. There is no confirmed pickup or reward for it.",
    "For Return of the Ring, Alliance players visit Talvash del Kissel in Ironforge (#2947). Horde players visit Nogg in Orgrimmar (#2949)."]
];

export function applyQuestEvidence(quests,observed){
  // If a later build makes any of these playable, stop before applying stale
  // advice. An unanswered request is different from a failed client lookup.
  for(const [id,title] of references){
    const q=quests.get(id),row=observed?.[id];
    assert(q?.kind==="quest"&&q.id===id,"Missing quest record "+id);
    assert(row?.success===(title!==null)&&(row.title??null)===title,"Review client quest evidence for "+id);
  }
  for(const [id,title,name,subtitle,...advice] of references){
    const lines=[title?"Client title · "+observed[id].title:"The client returned no quest title.",...advice];
    Object.assign(quests.get(id),{name,subtitle,lines,numberOnly:true});
  }
  // Two current alternatives share a title. Keep both IDs for inspection
  // without presenting the failed lookup as a third playable quest.
  const next=quests.get(4604);
  if(next)next.lines=next.lines.flatMap(line=>{
    if(!line.startsWith("Earlier · ")||!/#2955\b/.test(line))return [line];
    if(!/#4605\b/.test(line)||!/#4606\b/.test(line)||/#(?!2955\b|4605\b|4606\b)\d/.test(line))return [line];
    return ["Earlier · The Sparklematic 5200! (#4605) (#4606)","One other prerequisite is unconfirmed (#2955)."];
  });
  // A related quest may live only in another guide. Preserve its name before
  // the per-guide dictionary is pruned. 1653 is the hand-in at Jordan Stilwell
  // in the installed ForeverAtlas QuestFiltersData and QuestText records.
  for(const [id,prior] of [[6628,1160],[9051,9052],[1654,1653],[6601,6585]]){
    const card=quests.get(id);
    if(!card)continue;
    const label=quests.get(prior)?.name||(prior===1653?"The Test of Righteousness":null);
    assert(label&&!/^Quest #?\d+$/.test(label),"Missing prior quest "+prior);
    card.lines=card.lines.map(line=>["Previous · #"+prior,"Earlier · #"+prior].includes(line)
      ?line.replace("#"+prior,label+" (#"+prior+")"):line);
  }
  return quests;
}
