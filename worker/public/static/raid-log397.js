// Parse locally. The officer chooses a single instance, then reviews exact
// character proofs. No chat, combat amounts, names or raw file are uploaded.
const clock=/^(\d\d?)\/(\d\d?)\/(\d{4}) (\d\d):(\d\d):(\d\d)\.\d+([+-]\d{1,2})(?::(\d\d))?  /;
const active=/^(?:SPELL_CAST_SUCCESS|SPELL_DAMAGE|SWING_DAMAGE|SPELL_HEAL|RANGE_DAMAGE),(Player-[1-9][0-9]{0,5}-[A-F0-9]{8}),"[^"]*",0x([0-9a-fA-F]+),/;
const encounter=/^ENCOUNTER_START,(\d+),"([^"\r\n]{1,120})",(\d+),(\d+),(\d+)$/;
const ended=/^ENCOUNTER_END,(\d+),"([^"\r\n]{1,120})",(\d+),(\d+),[01](?:,|$)/;
function seconds(m) {
  const [month,day,year,h,min,s,zone]=m.slice(1,8).map(Number);
  const offset=Number(m[8]||0);
  if(h>23||min>59||s>59||Math.abs(zone)>14||offset>59)return NaN;
  const date=new Date(Date.UTC(year,month-1,day,h,min,s));
  if(date.getUTCMonth()+1!==month||date.getUTCDate()!==day)return NaN;
  return date.valueOf()/1000-zone*3600-(m[7][0]==="-"?-1:1)*offset*60;
}
export async function encounters397(file,{start,end,capacity},current=()=>true) {
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>=end||![10,20,40].includes(capacity)||
    !file.size||file.size>1024**3)throw Error("unsupported");
  const zones=new Map();
  let pull=null,part="";
  function line(raw) {
    if(!pull&&!raw.includes('ENCOUNTER_START,'))return;
    const m=clock.exec(raw);
    if(!m)return;
    const at=seconds(m);
    const event=raw.slice(m[0].length).trimEnd();
    if(!(at>=start&&at<end)||/^(?:ZONE_CHANGE|COMBAT_LOG_VERSION),/.test(event)){pull=null;return;}
    if(event.startsWith("ENCOUNTER_START,")){
      const e=encounter.exec(event);
      pull=e&&Number(e[4])===capacity ? {id:e[1],boss:e[2],difficulty:e[3],map:e[5],at,last:at,people:new Map()} : null;
      return;
    }
    if(!pull)return;
    if(at<pull.last){pull=null;return;}
    pull.last=at;
    if(event.startsWith("ENCOUNTER_END,")){
      const p=pull;pull=null;
      const e=ended.exec(event);
      if(!e||p.id!==e[1]||p.boss!==e[2]||p.difficulty!==e[3]||Number(e[4])!==capacity||at<=p.at)return;
      const key=p.map+" / "+p.difficulty;
      const row=zones.get(key)??{key,bosses:new Set(),guids:new Set(),pulls:0};
      row.bosses.add(p.boss);row.pulls++;
      for(const [id,count] of p.people)if(count>=3)row.guids.add(id);
      if(row.guids.size>100||zones.size>20||row.bosses.size>100)throw Error("size");
      zones.set(key,row);
      return;
    }
    const a=active.exec(event);
    if(!a)return;
    const flags=parseInt(a[2],16);
    if(!(flags&7)||(flags&0x510)!==0x510)return; // mine, party or raid + friendly, player-controlled player
    pull.people.set(a[1],(pull.people.get(a[1])||0)+1);
    if(pull.people.size>capacity)pull=null;
  }
  for await (const chunk of file.stream().pipeThrough(new TextDecoderStream())){
    if(!current())return [];
    const lines=(part+chunk).split("\n");part=lines.pop();
    if(part.length>65536)throw Error("format");
    for(const l of lines)line(l);
  }
  line(part);
  return [...zones.values()].filter(row=>row.guids.size);
}

export function mountLog397({h,host,start,end,capacity,onCsv,onReset}){
  if(![10,20,40].includes(capacity))return;
  const file=h("input",{type:"file",accept:".txt,.log","aria-label":"WoW combat log"});
  const status=h("p",{role:"status",class:"muted small"});
  const rows=h("div",{class:"stack"});
  let generation=0;
  const reset=()=>{generation++;onReset?.();rows.replaceChildren();status.textContent="";};
  file.addEventListener("cancel",reset);
  file.addEventListener("change",async()=>{
    reset();
    const seq=generation,log=file.files?.[0],live=()=>seq===generation&&host.isConnected;
    if(!log)return;
    status.textContent="Checking completed encounters on this device…";
    try{
      const data=await encounters397(log,{start,end,capacity},live);
      if(!live())return;
      status.textContent=data.length?"Check the instance and bosses before preparing attendance.":"No qualifying completed fights for this date and raid size.";
      for(const row of data){
        rows.append(h("div",{class:"card"},
          h("strong",{text:row.guids.size+" active characters · "+row.pulls+" pulls"}),
          h("p",{text:[...row.bosses].join(" · ")}),
          h("small",{text:"Map / difficulty "+row.key}),
          h("div",{class:"btn-row"},h("button",{class:"btn small",type:"button",text:"Use these encounters",onclick:()=>{
            if(!live())return;
            onCsv(["character_guid,state,reason",...[...row.guids].sort().map(id=>id+",present,")].join("\n"));
            status.textContent="Review the matched characters below. No attendance has been saved.";
          }}))));
      }
    }catch{if(live())status.textContent="Choose a Forever combat log with dated encounters, up to 1 GiB.";}
  });
  host.append(h("details",null,h("summary",{text:"Read a WoW combat log on this device"}),
    h("p",{text:"Choose a combat log from the Forever Logs folder. Only completed pulls within this raid’s time and size count. A character needs at least three actions in one pull. Missing players are never marked absent."}),
    h("p",{class:"small muted",text:"The log stays on this device. Preview sends only the selected character IDs and proposed marks to Olympus for verification."}),file,status,rows));
}
