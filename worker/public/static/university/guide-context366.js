// Numeric spaces overlap. For example #10 can be a training spell or a quest.
// Keep the column/row evidence from the guide, never infer a type by magnitude.
const rules=new Map();
for(const [kind,list] of Object.entries({
  spell:"Spell and ID|Level and spell ID|Class training offers|No prerequisite recorded|Earlier rank|Next rank|Prerequisite|Final offer|Training check|Earlier listing|Proficiency|Trade and spell|Recipe ID|Recipe|Production",
  item:"Slot and item|Piece|Item and source|Item|Finished item|Learn it|Shared component|Result|Journal gear|Archived item|Raid gear|Reward|Reward references|Dungeon reward|Choices and alternatives|First purchase|Second purchase|Design and teaching item|Requested product|Teaching source|Requirements and materials|Trade and single cast|Training and access|Requested items|Handoff|Return|Scroll|Access",
  quest:"Quest|Assignment|Accept and check|Materials or quest path|First assignment|Camping 101|Pickup and requirements|Pledge and delivery|Start|Related IDs",
  ignore:"ID|Trainer|Contact and coordinates|NPC|Game reference|Historical sources"
}))for(const column of list.split("|"))rules.set(column,kind);
export function cellScope(cols,row,i){
  const col=cols[i], first=cols[0];
  if(col==="Reference"&&cols[1]==="Type")return row[1]==="Item"?"item":row[1]==="Spell"?"spell":"ignore";
  if(col==="ID"&&first==="Token")return "item";
  if(col==="Requirements"&&cols[1]==="Spell and ID")return "spell";
  return rules.get(col)||"";
}
export function cellContext(cols,row,i){
  return {col:cols[i],kind:cellScope(cols,row,i),first:cols[0],row};
}
// Editorial references in walkthrough sentences without an entity prefix.
// Apply only to the numbered inline citations in those sentences, not to
// bare numbers, practice text, table rows or similarly numbered NPCs.
const inlineQuests=new Set([2382,2381,2281,2853,2860,5143,5148,6625,6624,6623,6622,2948,80131,1160,6628,1394,4729,4735,4862,5384]);
const inlineItems=new Set([13359,5060,7968,7871,16883,16884,16885,4632,4633,4634,4636,22005,260212,22080,17056,277651,275069,274947,275067,215257,277483,277485,277486,277487,277484,277493,277494,277495,277491,277492,277500,277501,277502,277503,277490,273637,276631,217496,7714,217497,277504,13964,276632,18727,6473,10410,10411,10412,10413,15728,8398,6657,251525,16113,274379,274025,9538,278030,13544]);
export function numbers(text,ctx={}){
  const found=[];
  if(ctx.kind==="ignore"||ctx.col==="Objective and route")return found;
  const related=ctx.col==="Related IDs";
  // Some token rewards and engineering reagents are printed as "item 280986".
  // Keep the whole phrase as one reference. A repeated number in "Item 7406
  // #7406" already has a typed citation, and spell percentages are not IDs.
  if(!related&&/\bitem \d/i.test(text)){
    for(const m of text.matchAll(/\bitem (\d+)\b(?!\s*#\d|\s*%)/gi)){
      found.push({kind:"item",id:Number(m[1]),from:m.index,to:m.index+m[0].length});
    }
  }
  if(!related&&!text.includes("#"))return found;
  for(const m of text.matchAll(related?/\b(\d+)\b/g:/#(\d+)\b/g)){
    const before=text.slice(0,m.index);
    const explicit=before.match(/\b(item|spell|talent|quests?|writ|npc|creature)\s+$/i)?.[1].toLowerCase();
    let kind=ctx.kind;
    if((ctx.col==="Choices and alternatives"||ctx.col==="Item and source")&&explicit==="spell")kind="spell";
    if(ctx.col==="Trade and single cast"&&!/item $/i.test(before))kind="spell";
    if(ctx.col==="Finish")kind=/• (?:Choice|Reward)/i.test(before)?"item":"quest";
    if(ctx.col==="Writ and quest")kind=before.includes("#")?"item":"quest";
    // A name may end in a word like "Spell". Numeric table columns win.
    if(!kind){
      if(explicit==="npc"||explicit==="creature"||/\b(?:map|object|Aisarra Nightmeadow|customer recorded as)\s+$/i.test(before))continue;
      const after=text.slice(m.index+m[0].length);
      if(/(?:\bblueprint|\bpattern|\bmanuals?|\brecipe|\bpatterns|the output is)\s+$/i.test(before)||/^,\s*compare the price|\)\s*·\s*(?:DungeonJournal|This slot)|,\s*Craft ·/i.test(after))kind="item";
      if(/index lists .+ for \d|at level \d+ the index lists |The 21-point path|at 30 after|after learning|Distinguish Flame Breath|after #7322|The earlier offer|earlier offer is Level/i.test(text)&&!explicit)kind="spell";
      if(/^(?:[^#]{1,75} · )$/.test(before)&&/^ · (?:Alliance|Horde|Rogue|Level)|^ — (?:Start at|Check)/.test(after))kind="quest";
      if(/\b(?:players take|quests? #\d+ and|the group step|chain connects(?: #\d+ directly through)?|through #\d+ to|bag title as|directory (?:also )?lists|alliance completion of|horde directory lists|npc after|start of)\s+$/i.test(before))kind="quest";
      if(explicit)kind=/^quest/.test(explicit)?"quest":/item|writ/.test(explicit)?"item":"spell";
      else if(/(?:earlier offer|next is Level|offer before|offer after|trained at|at level) .{0,24}· $/i.test(before.slice(-54)))kind="spell";
      else if(/^\s*·\s*Level \d+\+/.test(text.slice(m.index+m[0].length)))kind="quest";
    }
    if(!ctx.col&&!kind&&ctx.prose){
      if(inlineQuests.has(+m[1]))kind="quest";
      if(inlineItems.has(+m[1]))kind="item";
    }
    if(kind)found.push({kind,id:Number(m[1]),from:m.index,to:m.index+m[0].length});
  }
  return found.length>1?found.sort((a,b)=>a.from-b.from):found;
}
// Name-only fields have their own namespaces. Avoid turning trainer and
// encounter names into quests, or spell schools into item references.
export function nameScope(ctx,prior,following){
  const c=ctx.col;
  if(c==="Objectives"||c==="Objective and route"||c==="Objective leads"||c==="Where to look"){
    if(c==="Objective leads"&&/(?:^|• )$/.test(prior)&&(!following||following.startsWith(" •")))return "item";
    return /(?:^|• )Collect $/.test(prior)||/^ (?:×|←)/.test(following)?"item":"ignore";
  }
  if(c==="Location"||c==="First assignment"||c==="Target and drop"&&/^ · /.test(following))return "ignore";
  if(ctx.kind==="ignore")return "ignore";
  if(c==="Level 10 leads"||c==="Level 10 and quests"||c==="Levels 2–5"||c==="Levels 6–9"){
    // This suffix describes how the spell is learned, not a quest title.
    return "spell";
  }
  if(/^(?:Talent|Tree and talent|Point order|Hybrid order|Ranks|First outside point)$/.test(c))return "talent";
  if(c==="Check for these offers"||c==="Assignment"||c==="Quest")return "quest";
  if(c==="Active tools"||c==="Passive effects"||c==="When it helps"||c==="A practical test")return "racial";
  if(c==="Ability"&&ctx.first==="Family")return "pet";
  if(c==="Ability"||c==="Class training offers"||c==="Tool"||c==="Changes and links")return "spell";
  if(c==="Result"&&ctx.first==="Levels")return "spell";
  if(c==="Recorded attributes")return /\d+ $/.test(prior)?"ignore":"spell";
  if(c==="Order for the producer")return prior.includes(" · ")?"item":"craft";
  if(c==="Parts to make"||c==="Components to make")return "craft";
  if(c==="Six pieces"||c==="Kit"||c==="Profession and result"||c==="Offer"||/→ $/.test(prior))return "item";
  if(c==="Choices and alternatives"&&/reward from $/i.test(prior))return "quest";
  if(ctx.prose&&/\bLook for $/.test(prior)&&/^ from /.test(following))return "item";
  if(ctx.prose&&/\b(?:Start at|Finish at) $/.test(prior))return "ignore";
  if(/^(?:Recipe|Buyer and recipe|Trade and spell|Producer recipe|Production|Use by the buyer)$/.test(c))return "craft";
  if(/^(?:Material|Materials|Shopping list.*|Inputs per cast|One cast|Five casts|Trade and single cast|Requested items|Earlier choice|New target|Shared component|Choices and alternatives)$/.test(c)||ctx.first==="Slot · options"||/\d+\s*×\s*$/.test(prior))return "item";
  if(/(?:\bquest|check next|earlier steps|after completing)\s*(?:·|—)?\s*$/i.test(prior))return "quest";
  if(ctx.kind==="quest"&&/^(?:Accept and check|Pickup and requirements)$/.test(c))return /(?:Earlier steps|After )/.test(prior)?"quest":"ignore";
  if(c==="Finish"||c==="Return"||c==="Handoff")return /• (?:Choice|Reward)/i.test(prior)?"item":prior.includes("Check next")?"quest":"ignore";
  if(/^(?:Start|NPC|Encounter|Search area|Contact|Boss|Trainer|Directory|Record|Enemy|Quest giver|Destination|Attribute|Tree)$/.test(c))return "ignore";
  if(c==="Source"||c==="Next stop")return /Quest · [^·]*$/.test(prior)?"quest":"ignore";
  if(c==="Token")return "item";
  if(/(?:^|\b)(cast|learn|activate|use your)\s+$/i.test(prior))return "spell";
  return ctx.kind||"";
}
