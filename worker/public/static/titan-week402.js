import {weekMonday,weekShift,weeklyIntervals402} from "./weekly-time394.js";

const days = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
const hours = Array.from({length:24},(_,i)=>i);
const hour = n => (n%12||12)+(n<12?" am":" pm");
const central = "America/Chicago";

// Keep exact zones for each device and stored answer. Abbreviations and
// cities are labels only. For example, Phoenix and Denver diverge in summer.
const common = {
  "America/Chicago":"Central · Chicago, Dallas (server)",
  "America/New_York":"Eastern · New York, Miami",
  "America/Denver":"Mountain · Denver",
  "America/Phoenix":"Arizona · Phoenix",
  "America/Los_Angeles":"Pacific · Los Angeles, Seattle",
  "America/Anchorage":"Alaska · Anchorage",
  "Pacific/Honolulu":"Hawaii · Honolulu",
  "America/Halifax":"Atlantic · Halifax",
  "America/Mexico_City":"Central Mexico · Mexico City",
  "America/Sao_Paulo":"Brasília · São Paulo",
  "UTC":"UTC · Universal time",
  "Europe/London":"UK · London",
  "Europe/Paris":"Central Europe · Paris, Berlin",
  "Europe/Helsinki":"Eastern Europe · Helsinki, Athens",
  "Europe/Istanbul":"Türkiye · Istanbul",
  "Asia/Dubai":"Gulf · Dubai",
  "Asia/Kolkata":"India · Delhi, Mumbai",
  "Asia/Bangkok":"Indochina · Bangkok",
  "Asia/Singapore":"Singapore · Singapore",
  "Asia/Tokyo":"Japan · Tokyo",
  "Australia/Perth":"Western Australia · Perth",
  "Australia/Adelaide":"Central Australia · Adelaide",
  "Australia/Sydney":"Eastern Australia · Sydney",
  "Pacific/Auckland":"New Zealand · Auckland"
};
const supported = zone => {
  try { return !!zone && !!new Intl.DateTimeFormat("en",{timeZone:zone}); }
  catch { return false; }
};
const nameOf = z => common[z] || (z==="Asia/Calcutta"?common["Asia/Kolkata"]:
  z.startsWith("Etc/GMT")&&z.length>7?"UTC"+(z[7]==="+"?"-":"+")+z.slice(8):z.replaceAll("_"," "));
const display = (timeZone,opts) => {
  const fmt=new Intl.DateTimeFormat("en-US",{timeZone,...opts});
  return seconds=>fmt.format(seconds*1000);
};
const date = display("UTC",{month:"short",day:"numeric"});
// Format both clocks from the same instant. A zone abbreviation can
// change within a day, even when one endpoint is next week's midnight.
export function titanClock407(zone) {
  const formatter=new Intl.DateTimeFormat("en-US",{timeZone:zone,weekday:"short",month:"short",day:"numeric",
    hour:"numeric",minute:"2-digit",timeZoneName:"short"});
  // The short zone name depends on the formatter's locale. Keep dates in
  // one format, but prefer familiar regional abbreviations when available.
  const canonical=formatter.resolvedOptions().timeZone;
  const locale={
    "Europe/Dublin":"en-IE","Pacific/Auckland":"en-NZ","Pacific/Chatham":"en-NZ",
    "Asia/Calcutta":"en-IN","Asia/Kolkata":"en-IN","Asia/Singapore":"en-SG","Asia/Tokyo":"ja-JP",
    "Asia/Dubai":"en-GB","Africa/Johannesburg":"en-ZA","America/Sao_Paulo":"pt-BR"
  }[canonical]||(canonical.startsWith("Europe/")?"en-GB":canonical.startsWith("Australia/")?"en-AU":null);
  const regional=locale&&new Intl.DateTimeFormat(locale,{timeZone:zone,timeZoneName:"short"});
  function at(seconds){
    const p=Object.fromEntries(formatter.formatToParts(seconds*1000).map(part=>[part.type,part.value]));
    const abbr=regional&&/^GMT[+-]/.test(p.timeZoneName)?
      regional.formatToParts(seconds*1000).find(part=>part.type==="timeZoneName")?.value:p.timeZoneName;
    return {day:p.weekday,date:p.weekday+" "+p.month+" "+p.day,abbr:/^[A-Z]{2,8}$/.test(abbr)?abbr:p.timeZoneName,
      time:p.hour+(p.minute==="00"?"":":"+p.minute)+" "+p.dayPeriod.toLowerCase()};
  }
  function range({start,end}){
    const a=at(start),b=at(end);
    return a.date+" · "+a.time+(a.abbr===b.abbr?"":" "+a.abbr)+" – "+
      (a.date===b.date?"":b.date+" · ")+b.time+" "+b.abbr;
  }
  function badge(seconds,localDay){
    const t=at(seconds);
    return (t.day===days[localDay].slice(0,3)?"":t.day+" ")+t.time.replace(" ","")+" "+t.abbr;
  }
  // A transition day can have two abbreviations. Never reuse today's
  // offset for a different week or deduce a region from a UTC offset.
  const abbreviations=spans=>[...new Set(spans.map(t=>at(t.start).abbr))].join(" / ");
  return {at,range,badge,abbreviations};
}
const chicago=titanClock407(central);
export const chicagoRange407=chicago.range;
const zoneLabel=z=>z.includes("/")&&!z.startsWith("Etc/")?z.split("/").at(-1).replaceAll("_"," "):nameOf(z);

export const holidays404 = [
  {monday:"2026-12-21",label:"Christmas week",dates:"Dec 21–27, 2026",days:{3:"Christmas Eve",4:"Christmas Day"}},
  {monday:"2026-12-28",label:"New Year’s week",dates:"Dec 28, 2026 – Jan 3, 2027",days:{3:"New Year’s Eve",4:"New Year’s Day"}}
];
export function hours404(mask) {
  if (!mask) return "Unanswered";
  const n=mask.split("1").length-1;
  return n ? n+" h" : "Unavailable";
}

// All three schedules use local wall time. A dated week starts unanswered,
// never with implied availability. Copying usual hours takes a snapshot.
export function titanWeek402(h,data,publicPoll=false) {
  const device=Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC";
  const saved=data.mine?.zone;
  let zone=saved&&supported(saved)?saved:device;
  const blank="0".repeat(168);
  // .408: only a deliberate negative can set an empty public grid to zero.
  // Previously saved usual zeros carried no confirmation, so ask on every edit.
  const savedHours=data.mine?.hours||blank;
  const usual={label:"Usual week",dates:"Repeats in local time",mask:publicPoll&&savedHours===blank?undefined:savedHours};
  const holidays=publicPoll?holidays404.map(w=>({...w,mask:data.mine?.holidays?.[w.monday]})):[];
  const schedules=[usual,...holidays];
  let current=usual,intervals,local,thisMonday,weekIndex=0;
  const maskFor=w=>w.ended?data.mine?.holidays?.[w.monday]:w.mask;
  const button=(text,onclick)=>h("button",{type:"button",class:"btn small",text,onclick});
  const field=(label,control)=>h("label",{class:"wa-control"},label,control);
  const options=(list,value)=>list.map(([v,text])=>h("option",{text,value:v,selected:v===value}));
  const picker=(label,entries,value)=>h("select",{"aria-label":label},options(entries,value));
  const zoneSelect=picker("My time zone",[]);
  const all=h("input",{type:"checkbox"});
  const zoneNotice=h("small",{role:"status",class:"tv-alert"});
  const showServer=h("input",{type:"checkbox",autocomplete:"off"});
  const compareLabel=h("span");
  const localCue=h("strong");
  const zoneHint=h("span");
  const rangeCue=h("strong",{class:"tv-range-zone"});
  const preview=picker("Preview week",[]),previewField=field("Preview week",preview);
  const totals=h("strong",{"aria-live":"polite"});
  const undo=button("Undo",()=>{
    if(!Object.hasOwn(current,"previous"))return;
    current.mask=current.previous;
    delete current.previous;
    paint();
  });
  const copy=button("Copy usual hours",()=>replace(usual.mask));
  const negative=button("",()=>replace(blank));
  const special=h("div",{class:"wa-key"},copy,negative);
  const instructions=h("p");
  const missing=h("p",{class:"tv-alert",role:"alert"});
  const rangeHelp=h("small",{class:"muted"});
  const heading=h("strong");
  function switchTo(w){
    current=w;
    updateTimes();
  }
  function weekNav(below){
    return h("div",{class:"tva400"},h("div",{class:"tva-raids",role:"group","aria-label":"Choose a week to edit"},
      schedules.map((w,i)=>{
        const count=h("small",{id:"tv-week-"+(below?"review-":"edit-")+i});
        const tab=h("button",{type:"button",class:"tva-day","aria-label":(below?"Review ":"Edit ")+w.label,
          "aria-describedby":count.id,
          onclick:()=>{
            switchTo(w);
            if(below)w.top.focus();
          }},h("strong",{text:w.label}),h("small",{text:w.dates}),count);
        if(!below)w.top=tab;
        w.tabs??=[];
        w.tabs.push({tab,count});
        return tab;
      })));
  }
  const tabs=publicPoll&&weekNav(false),recap=publicPoll&&weekNav(true);
  const localNames=Object.keys(common).map(z=>z==="Asia/Kolkata"&&!data.zones.includes(z)?"Asia/Calcutta":z)
    .filter(z=>data.zones.includes(z)&&supported(z));
  function listZones(){
    const zones=[...new Set([device,zone,...localNames,...(all.checked?data.zones:[])])];
    zoneSelect.replaceChildren(...options(zones.map(z=>[z,nameOf(z)+(z===device?" · My device":"")]),zone));
  }
  function replace(mask) {
    if(current.ended||mask===current.mask)return;
    current.previous=current.mask;
    current.mask=mask;
    paint();
  }
  function apply(indexes,on) {
    if(!on&&!current.mask?.includes("1"))return;
    const mask=(current.mask||blank).split("");
    for(const i of indexes)mask[i]=on?"1":"0";
    replace(publicPoll&&!mask.includes("1")?undefined:mask.join(""));
  }
  const rows=days.map((day,d)=>{
    const buttons=hours.map(t=>{
      const i=d*24+t;
      return h("button",{type:"button",onclick:()=>apply([i],current.mask?.[i]!=="1")},
        h("span",{text:hour(t)}),h("small",{hidden:true,"aria-hidden":"true"}));
    });
    const title=h("strong"),summary=h("div",{class:"tv-server"}),clear=button("Clear day",()=>apply(hours.map(t=>d*24+t),false));
    clear.setAttribute("aria-label","Clear "+day);
    const clock=h("span",{class:"tv-clock"});
    const serverClock=h("span",{class:"tv-clock tv-remote",hidden:true});
    const row=h("section",{class:"tv-day","aria-label":day},
      h("div",{class:"tv-date"},title,clock,serverClock,clear),h("div",{class:"wa-grid tv-hours"},...buttons),summary);
    return {row,buttons,title,clock,serverClock,summary,clear};
  });
  // This checkbox changes presentation only, never the hour mask or time zone.
  showServer.addEventListener("change",()=>{
    for(const {buttons,serverClock} of rows){
      serverClock.hidden=!showServer.checked;
      for(const cell of buttons)cell.lastElementChild.hidden=!showServer.checked;
    }
  });
  function updateTimes(){
    thisMonday=weekMonday(zone);
    for(const w of holidays)w.ended=w.monday<thisMonday;
    const weeks=Array.from({length:9},(_,i)=>weekShift(thisMonday,i))
      .filter(date=>!holidays.some(w=>w.monday===date))
      .map((date,i)=>[i,date+(date===thisMonday?" · This week":date===weekShift(thisMonday,1)?" · Next week":"")]);
    if(weekIndex>=weeks.length)weekIndex=0;
    preview.replaceChildren(...options(weeks,weekIndex));
    const monday=current.monday||weeks[weekIndex][1].slice(0,10);
    previewField.hidden=current!==usual;
    special.hidden=!!current.ended;
    copy.hidden=current===usual;
    copy.disabled=!usual.mask?.includes("1");
    negative.textContent=current===usual?"No regular hours":"Unavailable all week";
    instructions.textContent=current.ended?"This week has ended. Its saved answer will stay unchanged.":
      current===usual?"Choose your usual hours or select No regular hours. Use the same time zone for every week.":
      "Choose hours, copy your usual hours or select Unavailable all week. Leave individual days blank when you can’t raid.";
    rangeCue.hidden=rangeControls.hidden=edits.hidden=!!current.ended;
    heading.textContent=current.label+" · "+current.dates;
    rangeHelp.textContent="An earlier end continues into the next day. Matching times select 24 hours."+
      (current.monday?" Sunday stops at midnight. Set Monday hours separately.":"");
    const midnight=Date.parse(monday+"T00:00:00Z")/1000;
    intervals=weeklyIntervals402(zone,monday);
    local=titanClock407(zone);
    const week=intervals.flat();
    const localLabel=spans=>{
      const city=zoneLabel(zone),abbr=local.abbreviations(spans);
      return city+(abbr&&abbr!==city?" · "+abbr:"");
    };
    localCue.textContent="Choose hours in your local time · "+localLabel(week);
    rangeCue.textContent="Add or remove hours in local time · "+localLabel(week);
    compareLabel.textContent="Show server time (Chicago · "+chicago.abbreviations(week)+") below each local hour";
    const differs=zone!==device&&new Intl.DateTimeFormat("en",{timeZone:zone}).resolvedOptions().timeZone!==device;
    zoneHint.textContent=(differs?"Your device uses "+zoneLabel(device)+". ":"")+
      "Olympus converts your selections to Chicago server time automatically.";
    rows.forEach(({title,buttons,clock,serverClock},d)=>{
      title.textContent=days[d]+" · "+date(midnight+86400*d)+(current.days?.[d]?" · "+current.days[d]:"");
      const day=intervals.slice(d*24,d*24+24).flat();
      clock.textContent="Local time · "+localLabel(day);
      serverClock.textContent="Server time below · Chicago · "+chicago.abbreviations(day);
      buttons.forEach((cell,t)=>{
        const times=intervals[d*24+t];
        const names=times.map(chicago.range).join(" and ");
        const text=days[d]+" "+hour(t)+" · Local time ("+zone+") · "+
          (names?times.map(local.range).join(" and ")+" · Chicago server time · "+names:
            "Clocks skip this hour in the preview week");
        cell.title=text;
        cell.setAttribute("aria-label",text);
        cell.firstElementChild.textContent=hour(t)+(times.length>1?" ×2":times.length?"":" · Skipped");
        cell.lastElementChild.hidden=!showServer.checked;
        cell.lastElementChild.textContent=times.map(t=>chicago.badge(t.start,d)).join(" / ");
      });
    });
    paint();
  }
  function paint(){
    missing.textContent="";
    const mask=maskFor(current);
    negative.setAttribute("aria-pressed",String(mask===blank));
    for(const w of schedules)for(const {tab,count} of w.tabs||[]){
      const answer=maskFor(w);
      tab.setAttribute("aria-pressed",String(w===current));
      count.className=w.ended?"":answer?"tv-complete":"tv-required";
      count.textContent=(w.ended?"Ended · ":answer?"Answered · ":"Required · ")+
        (w===usual&&answer===blank?"No regular hours":hours404(answer))+(w===current&&!w.ended?" · Editing":"");
    }
    rows.forEach(({buttons,summary,clear},d)=>{
      const ranges=[];
      let count=0,skipped=false;
      buttons.forEach((cell,t)=>{
        const i=d*24+t,marked=mask?.[i]==="1";
        cell.disabled=!!current.ended;
        cell.setAttribute("aria-pressed",String(marked));
        if(!marked)return;
        count++;
        const spans=intervals[i];
        if(!spans.length)skipped=true;
        for(const {start,end} of spans){
          const previous=ranges.at(-1);
          if(previous?.end===start)previous.end=end;
          else ranges.push({start,end});
        }
      });
      clear.disabled=!!current.ended||!count;
      summary.replaceChildren(...ranges.map(r=>h("div",{class:"tv-pair"},
        h("div",null,h("strong",{text:"Local time · "}),local.range(r)),
        h("div",null,h("strong",{text:"Server time · Chicago · "}),chicago.range(r)))));
      if(skipped)summary.append(h("small",{text:"A selected hour is skipped this week. The choice still applies in other weeks."}));
      if(!count)summary.append("No hours selected");
    });
    totals.textContent=!publicPoll?(mask.split("1").length-1)+" h / week":
      current===usual&&mask===blank?"No regular hours":hours404(mask);
    undo.disabled=!Object.hasOwn(current,"previous");
  }
  listZones();
  if(saved&&!supported(saved)){
    zoneSelect.prepend(h("option",{text:"Choose a supported time zone",value:"",selected:true}));
    zoneSelect.required=true;
    zoneNotice.textContent="This browser can’t display your saved zone. Choose a replacement before saving.";
  }
  all.addEventListener("change",()=>{
    const missing=zoneSelect.value==="";
    listZones();
    if(missing)zoneSelect.prepend(h("option",{text:"Choose a supported time zone",value:"",selected:true}));
  });
  zoneSelect.addEventListener("change",()=>{
    if(!supported(zoneSelect.value)){
      zoneNotice.textContent="This browser can’t display that time zone. Choose a different one.";
      zoneSelect.value=zoneSelect.required?"":zone;
      return;
    }
    const changed=zone!==zoneSelect.value&&schedules.some(w=>w.mask?.includes("1"));
    zone=zoneSelect.value;
    zoneNotice.textContent=changed?"Changing zones keeps the same clock hours selected. Review "+
      (publicPoll?"all three weeks":"the week")+" before saving.":"";
    updateTimes();
  });
  preview.addEventListener("change",()=>{weekIndex=Number(preview.value);updateTimes();});
  const dayChoice=picker("Days",[...days.map((day,i)=>[i,day]),["weekend","Sat & Sun"],["work","Mon – Fri"],["all","Every day"]],"weekend");
  const times=hours.map(t=>[t,hour(t)]);
  const from=picker("From",times,20),until=picker("Until",times,0);
  function range(on) {
    const start=Number(from.value),end=Number(until.value),choice=dayChoice.value,indexes=[];
    days.forEach((_,d)=>{
      if(choice!=="all"&&!(choice==="weekend"&&d>=5)&&!(choice==="work"&&d<5)&&choice!==String(d))return;
      const length=(end+24-start)%24||24;
      for(let i=0;i<length;i++){
        const at=d*24+start+i;
        if(at>=168&&current.monday)break;
        indexes.push(at%168);
      }
    });
    apply(indexes,on);
  }
  const rangeControls=h("div",{class:"wa-controls wa-range"},field("Days",dayChoice),field("From",from),field("Until",until),
    button("Add hours",()=>range(true)),button("Remove hours",()=>range(false)),rangeHelp);
  const edits=h("div",{class:"wa-key"},totals,undo,button("Clear week",()=>replace(publicPoll?undefined:blank)));
  updateTimes();
  const panel=h("div",{class:"wa-stack"},
    h("div",{class:"wa-controls"},field("My time zone",zoneSelect),previewField),
    h("label",null,all," Show all time zones"),zoneNotice,
    h("div",{class:"tv-local-cue"},localCue,zoneHint),
    tabs,
    publicPoll&&heading,
    publicPoll&&missing,
    publicPoll?instructions:h("p",{text:"Pick your usual hours for each day. Your schedule repeats in local time. Change the preview week to check daylight saving."}),
    publicPoll&&special,
    rangeCue,rangeControls,edits,
    h("label",{class:"tv-compare"},showServer,compareLabel),
    ...rows.map(({row})=>row),publicPoll&&h("strong",{text:"Review your weeks before saving"}),recap);
  function read(){
    if(!publicPoll)return {zone,hours:usual.mask};
    if(weekMonday(zone)!==thisMonday)updateTimes();
    const unanswered=schedules.find(w=>!w.ended&&!w.mask);
    if(unanswered){
      switchTo(unanswered);
      missing.textContent=current.label+" needs an answer. Choose hours or select "+negative.textContent+".";
      current.top.focus();
      return null;
    }
    return {zone,hours:usual.mask,noRegularHours:usual.mask===blank,
      holidays:Object.fromEntries(holidays.filter(maskFor).map(w=>[w.monday,maskFor(w)]))};
  }
  return {panel,read};
}
