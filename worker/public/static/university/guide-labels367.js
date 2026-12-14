// Keep the guide's original citations searchable, but let players read the
// item, spell or quest name without having to hover a database number.
const lexical=/(?:^|\b)Secret Note $/i;
const id=/^(?:#|item )?\d+$/i;
const join=/^(?:\s*(?:[·(,]\s*)?(?:(?:spell|item|quest|talent)\s+)?)$/i;
const suffix=/\s*(?:·\s*)?(?:Unknown Reward|(?:Item|Quest|Spell) \d+)\s*$/i;
const type=/\b(?:spell|quest|item|talent) $/i;
const manual=/\b(blueprint|recipe|pattern|plans|schematic|formula|manual|design) $/i;
const training=/^(?:Class training offers|Level and spell ID|No prerequisite recorded|Earlier rank|Next rank|Prerequisite|Requirements|Final offer|Training check|Earlier listing)$/;
export function label(card){
  if(/^Quest #?\d+$/i.test(card.name))return "Untitled quest";
  if(/^Item #?\d+$/i.test(card.name))return "Unidentified item";
  if(/^Spell #?\d+$/i.test(card.name))return "Unidentified spell";
  return card.name;
}

export function runs(text,ctx,lookup){
  const hits=[];
  lookup(text,(e,from,to)=>hits.push({e,from,to}),ctx);
  if(!hits.length&&!text.includes("#"))return [];
  const parts=[];
  let start=0;
  // NPC, object and map references have no item/quest namespace. Never
  // attach a spell or piece of equipment that shares their number.
  function plain(t){
    let cursor=0;
    if(t.includes("#"))for(const m of t.matchAll(/\s*#(\d+)\b/g)){
      const before=t.slice(0,m.index);
      if(lexical.test(before+" "))continue;
      const bare=!before.trim()||/\b(?:map|npc|object|as|customer)$/i.test(before);
      if(cursor<m.index)parts.push(t.slice(cursor,m.index));
      parts.push({raw:m[0],text:bare?m[0].replace("#",""):""});
      cursor=m.index+m[0].length;
    }
    if(cursor<t.length)parts.push(t.slice(cursor));
  }
  for(let i=0;i<hits.length;i++){
    let {e,from,to}=hits[i];
    if(from<start)continue;
    const token=text.slice(from,to);
    const numeric=!!e.id&&id.test(token);
    const trainer=(e.kind==="spell"||e.kind==="talent")&&
      (training.test(ctx?.col)||ctx?.col==="Spell and ID"&&ctx.first==="Level");
    let talent=false;
    let visible=token;
    if(numeric){
      const prior=text.slice(start,from);
      visible=label(e);
      const heading=prior.match(manual);
      // Raw labels like "Unknown Reward #270027" and "#3127 · name
      // unresolved" predate the client data. Replace both halves as one.
      const stale=prior.match(suffix);
      if(stale)from-=stale[0].trimStart().length;
      else if(heading&&visible.toLowerCase().startsWith(heading[1].toLowerCase()+":")){
        from-=heading[0].length;
      }
      else if(type.test(prior)&&!/\b(?:teaching|recipe|retired|use|the) (?:item|spell|quest) $/i.test(prior)){
        talent=trainer&&/\btalent $/i.test(prior);
        from-=prior.match(type)[0].length;
      }
      const note=text.slice(to).match(/^ · name unresolved\b/i);
      if(note)to+=note[0].length;
      // A first rank can be both the preceding spell and its talent gate.
      // A higher rank and the original talent are distinct tooltips.
      const next=hits[i+1];
      if(trainer&&next&&next.e.id===e.id&&next.e.kind===e.kind&&
         /^, talent $/i.test(text.slice(to,next.from))&&id.test(text.slice(next.from,next.to))){
        to=next.to;
        talent=true;
        i++;
      }
    }else{
      const next=hits[i+1];
      // The matcher preserves separate name and ID spans for the compiler.
      // One reference should have just one icon and one keyboard stop.
      if(next&&next.from>=to&&e.id&&e.id===next.e.id&&e.kind===next.e.kind&&
        id.test(text.slice(next.from,next.to))&&join.test(text.slice(to,next.from))){
        const paren=text.slice(to,next.from).includes("(");
        to=next.to;
        if(paren&&text[to]===")")to++;
        else if(paren&&text.startsWith(", ",to)){
          plain(text.slice(start,from));
          parts.push({e,text:visible,raw:text.slice(from,to)});
          parts.push({text:" (",raw:", "});
          start=to+2;
          i++;
          continue;
        }
        i++;
      }
    }
    if(trainer){
      const rank=e.subtitle?.match(/\bRank \d+(?:\/\d+)?\b/)?.[0];
      if(rank&&!visible.includes(rank))visible+=" "+rank;
      const offer=ctx.col==="Class training offers";
      if(talent)visible+=offer?" talent":" (talent)";
      if(numeric&&offer&&/\([^()#]*,\s*$/.test(text.slice(0,from)))visible="requires "+visible;
    }
    plain(text.slice(start,from));
    parts.push({e,text:visible,raw:text.slice(from,to)});
    start=to;
  }
  plain(text.slice(start));
  return parts;
}
