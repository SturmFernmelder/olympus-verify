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
const server = display(central,{weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"short"});
const compact = display(central,{hour:"numeric",minute:"2-digit"});
const serverDay = display(central,{weekday:"short"});
const serverRange = ({start,end})=>server(start)+" – "+server(end);
const weekday = key => days[Number(key)].slice(0,3);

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
  const usual={label:"Usual week",dates:"Repeats in local time",mask:data.mine?.hours||blank};
  const holidays=publicPoll?holidays404.map(w=>({...w,mask:data.mine?.holidays?.[w.monday]})):[];
  const schedules=[usual,...holidays];
  let current=usual,intervals,weekIndex=0;
  const button=(text,onclick)=>h("button",{type:"button",class:"btn small",text,onclick});
  const field=(label,control)=>h("label",{class:"wa-control"},label,control);
  const options=(list,value)=>list.map(([v,text])=>h("option",{text,value:v,selected:v===value}));
  const picker=(label,entries,value)=>h("select",{"aria-label":label},options(entries,value));
  const zoneSelect=picker("My time zone",[]);
  const all=h("input",{type:"checkbox"});
  const zoneNotice=h("small",{role:"status",class:"tv-alert"});
  const preview=picker("Preview week",[]),previewField=field("Preview week",preview);
  const totals=h("strong",{"aria-live":"polite"});
  const undo=button("Undo",()=>{
    if(!Object.hasOwn(current,"previous"))return;
    current.mask=current.previous;
    delete current.previous;
    paint();
  });
  const special=h("div",{class:"wa-key"},
    button("Copy usual hours",()=>replace(usual.mask)),
    button("Unavailable all week",()=>replace(blank)),
    button("Skip this week",()=>replace(undefined)));
  const rangeHelp=h("small",{class:"muted"});
  const heading=h("strong");
  function switchTo(w){
    current=w;
    updateTimes();
  }
  function weekNav(below){
    return h("div",{class:"tva400"},h("div",{class:"tva-raids",role:"group","aria-label":"Choose a week to edit"},
      schedules.map(w=>{
        const count=h("small");
        const tab=h("button",{type:"button",class:"tva-day","aria-label":(below?"Review ":"Edit ")+w.label,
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
    if(mask===current.mask)return;
    current.previous=current.mask;
    current.mask=mask;
    paint();
  }
  function apply(indexes,on) {
    if(!current.mask&&!on)return;
    const mask=(current.mask||blank).split("");
    for(const i of indexes)mask[i]=on?"1":"0";
    replace(mask.join(""));
  }
  const rows=days.map((day,d)=>{
    const buttons=hours.map(t=>{
      const i=d*24+t;
      return h("button",{type:"button",onclick:()=>apply([i],current.mask?.[i]!=="1")},
        h("span",{text:hour(t)}),h("small"));
    });
    const title=h("strong"),summary=h("div",{class:"tv-server"}),clear=button("Clear day",()=>apply(hours.map(t=>d*24+t),false));
    clear.setAttribute("aria-label","Clear "+day);
    const row=h("section",{class:"tv-day","aria-label":day},
      h("div",{class:"tv-date"},title,clear),h("div",{class:"wa-grid tv-hours"},...buttons),summary);
    return {row,buttons,title,summary,clear};
  });
  function updateTimes(){
    const thisMonday=weekMonday(zone);
    const weeks=Array.from({length:9},(_,i)=>weekShift(thisMonday,i))
      .filter(date=>!holidays.some(w=>w.monday===date))
      .map((date,i)=>[i,date+(date===thisMonday?" · This week":date===weekShift(thisMonday,1)?" · Next week":"")]);
    if(weekIndex>=weeks.length)weekIndex=0;
    preview.replaceChildren(...options(weeks,weekIndex));
    const monday=current.monday||weeks[weekIndex][1].slice(0,10);
    previewField.hidden=current!==usual;
    special.hidden=current===usual;
    heading.textContent=current.label+" · "+current.dates;
    rangeHelp.textContent="An earlier end continues into the next day. Matching times select 24 hours."+
      (current.monday?" Sunday stops at midnight. Set Monday hours separately.":"");
    const midnight=Date.parse(monday+"T00:00:00Z")/1000;
    intervals=weeklyIntervals402(zone,monday);
    rows.forEach(({title,buttons},d)=>{
      title.textContent=days[d]+" · "+date(midnight+86400*d)+(current.days?.[d]?" · "+current.days[d]:"");
      buttons.forEach((cell,t)=>{
        const times=intervals[d*24+t];
        const names=times.map(serverRange).join(" and ")||"Clocks skip this hour in the preview week";
        const text=days[d]+" "+hour(t)+" to "+hour((t+1)%24)+" · Server · "+names;
        cell.title=text;
        cell.setAttribute("aria-label",text);
        const first=times[0]?.start;
        const otherDay=times.length&&serverDay(first)!==weekday(d);
        cell.lastElementChild.textContent=times.length
          ? (otherDay?serverDay(first)+" ":"")+compact(first).replace(":00","").replace(" ","").toLowerCase()+(times.length>1?" ×2":"")
          : "Skipped";
      });
    });
    paint();
  }
  function paint(){
    for(const w of schedules)for(const {tab,count} of w.tabs||[]){
      tab.setAttribute("aria-pressed",String(w===current));
      count.textContent=hours404(w.mask)+(w===current?" · Editing":"");
    }
    rows.forEach(({buttons,summary,clear},d)=>{
      const ranges=[];
      let count=0,skipped=false;
      buttons.forEach((cell,t)=>{
        const i=d*24+t,marked=current.mask?.[i]==="1";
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
      clear.disabled=!count;
      summary.replaceChildren(...ranges.map(r=>h("div",null,h("strong",{text:"Server · "}),serverRange(r))));
      if(skipped)summary.append(h("small",{text:"A selected hour is skipped this week. The choice still applies in other weeks."}));
      if(!count)summary.append("No hours selected");
    });
    totals.textContent=current===usual?(current.mask.split("1").length-1)+" h / week":hours404(current.mask);
    undo.disabled=!Object.hasOwn(current,"previous");
  }
  listZones();
  updateTimes();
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
    zone=zoneSelect.value;
    zoneNotice.textContent="";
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
  const panel=h("div",{class:"wa-stack"},
    h("div",{class:"wa-controls"},field("My time zone",zoneSelect),previewField),
    h("label",null,all," Show all time zones"),zoneNotice,
    publicPoll&&h("p",{text:"Choose a week below, then mark the hours you can play. Your local time is on top and Chicago server time is below. One time zone applies to all three weeks."}),
    tabs,
    publicPoll&&heading,
    publicPoll&&special,
    h("p",{text:publicPoll?"Each holiday week starts blank. Copy your usual hours or choose different ones. Skip a week to leave it unanswered.":"Pick your usual hours separately for each day. The top time is yours. The time below is Chicago server time (CST or CDT). Change the preview week to check daylight saving. Your schedule repeats in local time."}),
    h("div",{class:"wa-controls wa-range"},field("Days",dayChoice),field("From",from),field("Until",until),
      button("Add hours",()=>range(true)),button("Remove hours",()=>range(false)),
      rangeHelp),
    h("div",{class:"wa-key"},totals,undo,button("Clear week",()=>{if(current.mask)replace(blank);})),
    ...rows.map(({row})=>row),publicPoll&&h("strong",{text:"Review your weeks before saving"}),recap);
  return {panel,read:()=>({zone,hours:usual.mask,...(publicPoll?{holidays:Object.fromEntries(
    holidays.filter(w=>w.mask).map(w=>[w.monday,w.mask]))}:{})})};
}
