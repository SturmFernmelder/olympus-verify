// A vote describes repeating local wall-clock hours. Only the organizer view
// projects them onto actual instants. No vote or roster data goes into storage.
import {weekMonday, weekShift, weeklyMap, weeklyRanges} from "./weekly-time394.js";

const days = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
const sizes = [40,20,10], blank = "0".repeat(168);
const hours = Array.from({length:24}, (_,i)=>i);
const hour = n => (n%12 || 12) + (n < 12 ? " am" : " pm");
const showZone = zone => zone.startsWith("Etc/GMT") && zone.length>7 ?
  "UTC"+(zone[7]==="+"?"-":"+")+zone.slice(8)+" ("+zone+")" : zone.replaceAll("_"," ");
const normalize = text => text.toLowerCase().replace(/[^a-z0-9+-]/g,"");
const aliases = {
  "America/Chicago":"central cst cdt dallas", "America/New_York":"eastern est edt",
  "America/Denver":"mountain mst mdt", "America/Los_Angeles":"pacific pst pdt seattle",
  "Asia/Calcutta":"kolkata india", "Asia/Kolkata":"calcutta india",
  "Europe/Kiev":"kyiv", "Europe/Kyiv":"kiev", "Asia/Katmandu":"kathmandu",
  "Asia/Kathmandu":"katmandu", "UTC":"gmt"
};
const zoneOK = zone => {
  try { return !!zone && !!new Intl.DateTimeFormat("en",{timeZone:zone}); }
  catch { return false; }
};
const formatter = (timeZone, options) => {
  const fmt = new Intl.DateTimeFormat("en-US",{timeZone,...options});
  return seconds => fmt.format(seconds*1000);
};
const serverDate394 = new Intl.DateTimeFormat("en-US",{timeZone:"America/Chicago",weekday:"short",month:"short",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"short"});
const local = (timeZone,start,duration) => {
  const first = formatter(timeZone,{weekday:"short",hour:"numeric",minute:"2-digit",timeZoneName:"short"});
  return first(start)+" – "+first(start+duration*3600);
};

// Monday first. Two compact tables put all 168 hours within reach on a laptop.
function weekTables(h,makeCell,caption) {
  return h("div",{class:"wa-tables"},[0,12].map(first=>h("table",{class:"wa-grid","aria-label":caption+(first?" PM":" AM")},
    h("thead",null,h("tr",null,["Hour",...days].map(t=>h("th",{scope:"col",text:t})))),
    h("tbody",null,hours.slice(first,first+12).map(t=>h("tr",null,
      h("th",{scope:"row",text:hour(t)}),days.map((d,i)=>h("td",null,makeCell(i,t)))))))));
}

function picker(h,title,options,value,changed) {
  const select=h("select",{"aria-label":title,onchange:()=>changed(select.value)},options.map(([v,text])=>
    h("option",{value:v,text,selected:v===value})));
  return h("label",{class:"wa-control"},title,select);
}

function zonePicker(h,title,zones,zone,change) {
  const search=h("input",{type:"search",placeholder:"City or region",autocomplete:"off","aria-label":"Find "+title.toLowerCase()});
  const select=h("select",{"aria-label":title,onchange:()=>{
    if(!select.value) return;
    zone=select.value;
    search.value="";
    render();
    change(zone);
  }});
  const status=h("small",{role:"status",class:"muted"});
  const render=()=>{
    const q=normalize(search.value);
    const matches=q?zones.filter(z=>normalize(showZone(z)+" "+(aliases[z]||"")).includes(q)):zones;
    select.replaceChildren(h("option",{value:"",text:matches.length?"Choose a time zone":"No matches",disabled:true,selected:!!q||!zone}),
      ...matches.map(z=>h("option",{value:z,text:showZone(z),selected:!q&&z===zone})));
    status.textContent=q ? matches.length+" matches · Still using "+showZone(zone) : "";
  };
  search.addEventListener("input",render);
  render();
  return h("div",{class:"wa-control"},title,h("div",{class:"wa-zone"},search,select),status);
}

export function myWeek(h,data,zones,device,submit,standalone=true) {
  const mine=data.mine, selected=new Set(mine?.sizes||[]);
  let zone=mine?.zone||device, mask=(mine?.hours||blank).split(""), previous=null;
  const cells=[], totals=h("strong",{"aria-live":"polite"}), message=h("p",{role:"status"});
  const button=(text,onclick,cls="btn small")=>h("button",{type:"button",class:cls,text,onclick});
  const undo=button("Undo",()=>{if(previous){mask=previous;previous=null;paint();}});
  const save=button(mine?"Update my hours":"Save my hours",()=>send(false),"btn");
  const decline=button("No regular availability",()=>send(true));
  const confirmation=h("div",{class:"btn-row",hidden:true});
  function confirm(prompt,yes,run) {
    confirmation.replaceChildren(h("strong",{text:prompt}),
      button(yes,run),button("Cancel",()=>{confirmation.hidden=true;}));
    confirmation.hidden=false;
  }
  function send(empty) {
    if(!selected.size){message.textContent="Choose at least one raid size.";return;}
    if(!zoneOK(zone)){message.textContent="Choose a supported time zone.";return;}
    if(!empty&&!mask.includes("1")) {message.textContent="Mark at least one hour, or choose No regular availability.";return;}
    const perform=()=>submit("save",{hours:empty?blank:mask.join(""),zone,sizes:sizes.filter(s=>selected.has(s))});
    if(empty&&mask.includes("1"))confirm("Replace your hours with no availability?","Save none",perform);
    else perform();
  }
  const preview=h("details",null,h("summary",{text:"My hours in server time this week"}));
  const converted=h("ul");
  preview.append(converted);
  function showServer(){
    converted.replaceChildren();
    if(!preview.open)return;
    const central="America/Chicago";
    const ranges=weeklyRanges({zone,hours:mask.join("")},central,weekMonday(central));
    converted.append(...(ranges.length?ranges.map(r=>h("li",{text:serverDate394.format(r.start*1000)+" – "+serverDate394.format(r.end*1000)})):
      [h("li",{text:"Select some hours to see the Chicago dates and times."})]));
  }
  preview.addEventListener("toggle",showServer);
  const paint=()=>{
    showServer();
    let total=0;
    mask.forEach((bit,i)=>{
      cells[i].setAttribute("aria-pressed",String(bit==="1"));
      cells[i].textContent=bit==="1"?"✓":"";
      total+=Number(bit);
    });
    undo.disabled=!previous;
    totals.textContent=total+" h / week";
    confirmation.hidden=true;
    message.textContent="";
  };
  function apply(indexes,on) {
    previous=mask.slice();
    for(const i of indexes)mask[i]=on?"1":"0";
    paint();
  }
  const grid=weekTables(h,(d,t)=>{
    const i=d*24+t, label=days[d]+" "+hour(t)+" to "+hour((t+1)%24);
    cells[i]=h("button",{type:"button","aria-label":label,title:label,
      onclick:()=>apply([i],mask[i]==="0")});
    return cells[i];
  },"My weekly hours");
  paint();
  let day="weekend",start=20,end=0;
  function range(on){
    const indexes=[];
    days.forEach((_,d)=>{
      if(day!=="all" && !(day==="weekend"&&d>=5) && !(day==="work"&&d<5) && day!==String(d))return;
      const length=(end+24-start)%24||24;
      for(let i=0;i<length;i++)indexes.push((d*24+start+i)%168);
    });
    apply(indexes,on);
  }
  const clockOptions=hours.map(t=>[t,hour(t)]);
  const panel=h("div",{class:"wa-stack"},
    h("div",{class:"wa-controls"},
      zonePicker(h,"My time zone",zones,zone,v=>{zone=v;showServer();confirmation.hidden=true;message.textContent="Your selected hours now use "+showZone(v)+".";}),
      standalone&&h("fieldset",{class:"wa-sizes"},h("legend",{text:"Which raids would you join?"}),sizes.map(s=>
        h("label",null,h("input",{type:"checkbox",checked:selected.has(s),onchange:e=>{
          if(e.target.checked)selected.add(s);else selected.delete(s);
          confirmation.hidden=true;
        }}),s+" players")))),
    h("p",{text:"Mark each hour you can play in a typical week. These hours apply to every size you select. A range ending earlier continues into the next day. Equal start and end times mark 24 hours."}),
    h("div",{class:"wa-controls wa-range"},
      picker(h,"Days",[["weekend","Sat & Sun"],["work","Mon – Fri"],["all","Every day"],...days.map((d,i)=>[String(i),d])],day,v=>{day=v;}),
      picker(h,"From",clockOptions,start,v=>{start=Number(v);}),
      picker(h,"Until",clockOptions,end,v=>{end=Number(v);}),
      button("Add hours",()=>range(true)),button("Remove hours",()=>range(false))),
    h("div",{class:"wa-key"},totals,h("span",{text:"✓ Available"}),undo,button("Clear",()=>apply(mask.keys(),false))),
    grid,preview,
    standalone&&h("p",{class:"muted",text:"Only raid organizers and officers can see your name, time zone, hours and raid sizes. Your answer lasts one year. Update or withdraw it anytime. Sign up for each raid separately."}),
    standalone&&h("div",{class:"btn-row"},save,decline,mine&&button("Withdraw answer",()=>confirm("Remove your entire weekly answer?","Withdraw",()=>submit("withdraw")))),
    confirmation,message);
  return standalone?panel:{panel,read:()=>({zone,hours:mask.join("")})};
}

// The week is an explicit reference for offset changes, including folds and gaps.
function manager(h,answers,zones,device) {
  let zone=device, monday=weekMonday(zone), size=40, duration=4, chosen=null;
  const overview=h("div",{class:"wa-summaries"}), heat=h("div"), detail=h("div",{class:"wa-list"}),
    top=h("div",{class:"wa-top"}), status=h("p",{role:"status"}), all=h("div",{class:"wa-stack"});
  const date=h("input",{type:"date","aria-label":"Week containing",value:monday});
  const button=(text,run)=>h("button",{type:"button",class:"btn small",text,onclick:run});
  const search=h("input",{type:"search",autocomplete:"off",placeholder:"Find a player", "aria-label":"Find a player"});
  function week(next) {
    monday=next;
    date.value=monday;
    refresh();
  }
  date.addEventListener("change",()=>{
    if(!date.value || !date.validity.valid || !/^\d{4}-\d\d-\d\d$/.test(date.value) || date.value<"2000-01-01" || date.value>"2099-12-31"){
      date.value=monday;return;
    }
    week(weekMonday("UTC",Date.parse(date.value+"T12:00Z")/1000));
  });
  function showAll(){
    const query=search.value.trim().toLowerCase();
    const result=answers.filter(p=>p.name.toLowerCase().includes(query)).sort((a,b)=>
      Number(b.history.includes(size))-Number(a.history.includes(size))||a.name.localeCompare(b.name));
    all.replaceChildren(h("p",{text:result.length+" of "+answers.length+" answers · Times in "+showZone(zone)}));
    let from=0;
    function page(){
      const list=result.slice(from,from+30);
      from+=list.length;
      for(const person of list){
        const content=h("p",{class:"muted"});
        const row=h("details",null,h("summary",null,
          h("strong",{text:person.name})," · "+person.sizes.join(" / ")+(person.history.length?" · ★ "+person.history.join(" / "):"")),content);
        row.addEventListener("toggle",()=>{
          if(!row.open||content.hasChildNodes())return;
          let ranges;
          try {ranges=weeklyRanges(person,zone,monday);}
          catch {content.textContent="Time zone unavailable.";return;}
          const fmt=formatter(zone,{weekday:"short",hour:"numeric",minute:"2-digit",timeZoneName:"short"});
          content.append(h("span",{text:showZone(person.zone)+" · Updated "+formatter(zone,{dateStyle:"medium"})(person.updated)}),
            h("ul",null,ranges.length?ranges.map(r=>h("li",{text:fmt(r.start)+" – "+fmt(r.end)})):
              h("li",{text:person.hours.includes("1")?"No matching hours this week.":"No regular availability."})));
        });
        all.append(row);
      }
      if(from<result.length){
        const more=button("Show more",()=>{more.remove();page();});
        all.append(more);
      }
    }
    page();
  }
  search.addEventListener("input",showAll);
  function select(slot){
    chosen=slot.start;
    for(const item of [...heat.querySelectorAll("[data-start]"),...top.querySelectorAll("[data-start]")])
      item.setAttribute("aria-pressed",String(Number(item.dataset.start)===chosen));
    const shortage=Math.max(size-slot.count,0);
    detail.replaceChildren(h("h3",{text:local(zone,slot.start,duration)}),
      h("p",{text:"Server · "+serverDate394.format(slot.start*1000)+" – "+serverDate394.format((slot.start+duration*3600)*1000)}),
      h("p",null,h("strong",{text:slot.count+" available"})," · "+slot.prior+" returning · "+
        (shortage?shortage+" short of "+size:"Enough for "+size)),
      slot.count?h("ol",null,slot.people.map(p=>h("li",null,
        h("span",null,h("strong",{text:p.name}),p.history.includes(size)&&h("span",{class:"wa-prior",text:" ★ "+size+" returning"})),
        h("span",{class:"muted",text:local(p.zone,slot.start,duration)+" · "+showZone(p.zone)})))):
        h("p",{class:"muted",text:"Nobody marked this full window."}));
  }
  function refresh(){
    const maps=sizes.map(n=>{
      const map=weeklyMap(answers,zone,monday,n,duration);
      return {...map,size:n,ranked:map.slots.sort((a,b)=>b.count-a.count||b.prior-a.prior||a.minute-b.minute||a.start-b.start)};
    });
    const fmt=formatter(zone,{weekday:"short",hour:"numeric",minute:"2-digit",timeZoneName:"short"});
    const label=s=>fmt(s.start)+" · "+s.count+" available · "+s.prior+" returning";
    const map=maps.find(m=>m.size===size);
    const {cells,ranked:slots}=map;
    const population=answers.filter(p=>p.sizes.includes(size));
    overview.replaceChildren(...maps.map(m=>{
      const best=m.ranked[0];
      return h("button",{type:"button","aria-pressed":String(m.size===size),onclick:()=>{
        size=m.size; chosen=null; refresh();
      }},h("span",{text:m.size+" players"}),h("strong",{text:best.count+" / "+m.size}),
      h("small",{text:best.count?fmt(best.start):"No full window"}));
    }));
    status.textContent=population.length+" interested in "+size+" players · "+answers.length+" answers total · Week of "+monday+
      " · "+showZone(zone)+(map.skipped?" · "+map.skipped+" time zones unavailable in this browser.":"");
    const best=slots[0].count;
    const buttonFor=(s,compact)=>h("button",{type:"button",title:label(s),"aria-label":label(s),"data-start":s.start,
      class:compact?"wa-heat"+(s.count?Math.ceil(s.count/best*4):0):"btn small",
      text:compact?s.count:label(s),onclick:()=>{
        select(s);
        if (compact && detail.getBoundingClientRect().bottom<0) detail.scrollIntoView({block:"nearest"});
      }});
    top.replaceChildren(...slots.filter(s=>s.count).slice(0,3).map(s=>buttonFor(s,false)));
    heat.replaceChildren(weekTables(h,(i,t)=>cells[i][t].length?
      cells[i][t].map(s=>buttonFor(s,true)):h("span",{text:"—",title:"Clock skips this hour"}),"Raid starts"));
    select(slots.find(s=>s.start===chosen)||slots[0]);
    showAll();
  }
  function reset(){chosen=null;refresh();}
  refresh();
  return h("div",{class:"wa-stack"},
    h("div",{class:"wa-controls"},zonePicker(h,"Display time zone",zones.filter(zoneOK),zone,v=>{zone=v;reset();}),
      picker(h,"Full raid length",[1,2,3,4,5,6].map(n=>[n,n+(n===1?" hour":" hours")]),duration,v=>{duration=Number(v);reset();})),
    h("div",{class:"wa-controls"},button("Previous week",()=>week(weekShift(monday,-1))),h("label",{class:"wa-control"},"Week containing",date),
      button("This week",()=>week(weekMonday(zone))),button("Next week",()=>week(weekShift(monday,1)))),
    h("h3",{text:"Best turnout by raid size"}),overview,status,
    h("p",{text:"Choose a size and start time. Recommendations check every 15 minutes for people free through the end of the run. The grid shows hourly starts. Brighter squares mean more players. Two counts in a cell mark a repeated hour."}),
    top,detail,heat,
    h("p",{class:"muted",text:"★ Returning raiders appear first when you can see a record of their attendance at that size. Older or private history may be unavailable. Leaders still choose every seat."}),
    h("details",null,h("summary",{text:"All weekly answers ("+answers.length+")"}),search,all));
}

export async function mountWeekly394(body,{h,api,live,account}) {
  const status=h("p",{role:"status",tabindex:"-1"}), actions=h("div",{class:"btn-row"}),
    content=h("div",{class:"wa-stack"}), panel=h("section",{class:"frame week394"},
      h("div",{class:"plaque"},h("h2",{text:"Weekly raid availability"}),
        h("a",{class:"btn small",href:"#/community/raid-planner",text:"Raid planner"})),
      h("div",{class:"wa-heading"},h("h3",{text:"When can you raid?"}),
        h("p",{text:"Help Olympus choose start times for 40, 20 and 10 players."})),
      status,actions,content);
  body.append(panel);
  let current=null, busy=false, view="mine";
  const button=(text,run)=>h("button",{class:"btn small",type:"button",text,onclick:run});
  function render(info){
    const device=Intl.DateTimeFormat().resolvedOptions().timeZone;
    const zone=zoneOK(device)&&/^[a-zA-Z]/.test(device)?device:"UTC";
    const zones=[...new Set([zone,...info.zones,info.mine?.zone].filter(Boolean))];
    const editor=myWeek(h,info,zones,zone,request);
    const own=button("My hours",()=>switchTo("mine"));
    const results=button("Organizer results ("+(info.responses?.length||0)+")",()=>switchTo("results"));
    let dashboard;
    const reload=button("Refresh saved answers",()=>request("read"));
    function switchTo(next) {
      if(!live()||busy)return;
      if(next==="results"){
        if(!info.organizer)return;
        dashboard??=manager(h,info.responses,zones,zone);
      }
      view=next;
      own.setAttribute("aria-pressed",String(view==="mine"));
      results.setAttribute("aria-pressed",String(view==="results"));
      content.replaceChildren(view==="results"?dashboard:editor);
    }
    actions.replaceChildren(...(info.organizer?[own,results]:[]),reload,
      h("a",{class:"btn small",href:"#/community/titan-vanguard-poll",text:"Titan Vanguard poll"}),...(info.titanPilot?
      [h("a",{class:"btn small",href:"#/community/titan-vanguard",text:"Titan Vanguard · private pilot"})]:[]));
    if(!info.organizer)view="mine";
    switchTo(view);
  }
  async function request(mode,answer={}) {
    if(!live()||busy)return;
    busy=true;
    panel.setAttribute("aria-busy","true");
    actions.inert=content.inert=true;
    status.textContent=mode==="read"?"Checking saved hours…":"Saving…";
    try {
      const payload=mode==="read"?{}:{viewer:current.viewer,revision:current.revision,...answer};
      const info=await api("POST","/api/community/raid-planning",{action:"weekly394",mode,...payload},{live});
      if(!live())return;
      if(!info?.ok || info.account!==account || !info.viewer || !Number.isSafeInteger(info.revision) ||
        (mode!=="read"&&info.viewer!==current.viewer) || !Array.isArray(info.zones) ||
        (info.organizer&&!Array.isArray(info.responses)))throw Error("Invalid poll response");
      current=info;
      busy=false;
      render(info);
      status.textContent=(mode==="withdraw"?"Answer withdrawn. ":mode==="save"?"Saved. ":"")+
        (info.mine?"Your answer · "+info.mine.sizes.join(" / ")+" players · "+
          (info.mine.hours.includes("1")?info.mine.hours.split("1").length-1+" h / week":"No regular availability")+
        " · "+showZone(info.mine.zone)+" · Updated "+new Date(info.mine.updated*1000).toLocaleString():"No answer saved.")+
        (info.organizer?"":" If you organize raids, refresh to check your access.");
    } catch(e) {
      if(!live())return;
      const retry=button("Read saved answer",()=>request("read"));
      status.textContent=mode==="read"?"Weekly availability couldn’t load. Check your connection and try again.":
        e.status===409?"Your saved answer or this page has changed. Read the saved answer before editing again.":
        "Couldn’t confirm your change. Check the saved answer before trying again.";
      if(e.status===403)status.textContent="Access could not be confirmed. Check your sign-in and refresh.";
      actions.replaceChildren(retry);
      content.replaceChildren();
      current=null;
    } finally {
      busy=false;
      actions.inert=content.inert=false;
      panel.removeAttribute("aria-busy");
      if(live()&&mode!=="read")status.focus();
    }
  }
  await request("read");
}
